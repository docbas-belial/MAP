'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { F, MONTH_NAMES } from './absensiHelpers';
import AbsensiCalendarPopover from './AbsensiCalendarPopover';
import AbsensiTable from './AbsensiTable';

// View Attendance dipindahkan dari public/js/features/absensi.js + app/body_markup.html.
// Data & mutasi tetap di absensi.js lewat window.__mapAbsensiBridge; komponen ini
// hanya mengurus UI/state tampilan dan menempel ke #view-absensi via portal.

export default function AbsensiView() {
  const [target, setTarget] = useState(null);
  const [bridge, setBridge] = useState(null);
  const [version, setVersion] = useState(0);
  const [role, setRole] = useState(() =>
    typeof window === 'undefined' ? 'admin' : (sessionStorage.getItem('mo_role') || 'admin')
  );

  const [cat, setCat] = useState('none');
  const [gender, setGender] = useState('Putra');
  const [age, setAge] = useState('all');
  const [school, setSchool] = useState('all');
  const [teamFilter, setTeamFilter] = useState('SMA-Putra');
  const [tableMonth, setTableMonth] = useState('all');
  const [pickMonth, setPickMonth] = useState('');
  const [pickYear, setPickYear] = useState(0);
  const [pickTeam, setPickTeam] = useState('SMA-Putra');
  const [calOpen, setCalOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const catBarRef = useRef(null);
  const calAnchorRef = useRef(null);

  // Tutup floating calendar saat klik di luar atau tekan Escape.
  useEffect(() => {
    if (!calOpen) return;
    const onDown = (e) => {
      if (calAnchorRef.current && !calAnchorRef.current.contains(e.target)) {
        setCalOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setCalOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [calOpen]);

  // Tahun sesi mengikuti season aktif dari dropdown kiri / #season-selector.
  useEffect(() => {
    const sel = document.querySelector('#season-selector option:checked')
      || document.querySelector('#abs-cat-bar select option:checked');
    const parsed = sel ? parseInt((sel.textContent || '').trim(), 10) : NaN;
    setPickYear(Number.isFinite(parsed) && parsed > 2000 ? parsed : new Date().getFullYear());
  }, [version]);

  // Tunggu container #view-absensi dan bridge dari absensi.js siap.
  useEffect(() => {
    let raf;
    let tries = 0;
    const tick = () => {
      const el = document.getElementById('view-absensi');
      const b = window.__mapAbsensiBridge;
      if (el) setTarget((prev) => prev || el);
      if (b) setBridge((prev) => prev || b);
      tries += 1;
      if ((!el || !b) && tries < 600) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  // Pemanggil lama (sync.js, nav.js, cards.js) tetap lewat shim di absensi.js.
  useEffect(() => {
    const refresh = () => {
      setVersion((v) => v + 1);
      const r = sessionStorage.getItem('mo_role') || 'admin';
      setRole(r);
      if (r === 'pelatih') {
        const myTim = sessionStorage.getItem('mo_tim') || '';
        if (myTim) window.__mapAbsensiPendingTeam = myTim;
      }
    };
    window.__mapAbsensiRefresh = refresh;
    return () => {
      if (window.__mapAbsensiRefresh === refresh) delete window.__mapAbsensiRefresh;
    };
  }, []);

  // Status simpan dari saveAbsSessions/showAbsSaveStatus.
  useEffect(() => {
    let timer;
    window.__mapAbsensiSaveStatus = (state) => {
      setSaveStatus(state || '');
      clearTimeout(timer);
      if (state && state !== 'saving') {
        timer = setTimeout(() => setSaveStatus(''), 3500);
      }
    };
    return () => {
      clearTimeout(timer);
      delete window.__mapAbsensiSaveStatus;
    };
  }, []);

  // Handler nama global yang dipanggil inline oleh renderCatFilterBar.
  useEffect(() => {
    window.onAbsCatChange = (v) => {
      setCat(v);
      setAge('all');
      setSchool('all');
      if (v === 'none') {
        setTeamFilter('none');
        return;
      }
      if (!bridge) return;
      const t = bridge.getTeams().find((x) => x.team === v && x.gender === gender);
      if (t) {
        setGender(t.gender);
        setTeamFilter(t.key);
        setPickTeam(t.key);
        setPickMonth('');
      }
    };
    window.onAbsGenderChange = (g) => {
      setGender(g);
      if (!bridge) return;
      const t = bridge.getTeams().find((x) => x.team === cat && x.gender === g);
      if (t) {
        setGender(t.gender);
        setTeamFilter(t.key);
        setPickTeam(t.key);
        setPickMonth('');
      }
    };
    window.onAbsAgeChange = (a) => setAge(a);
    window.onAbsSchoolChange = (s) => setSchool(s || 'all');
    return () => {
      delete window.onAbsCatChange;
      delete window.onAbsGenderChange;
      delete window.onAbsAgeChange;
      delete window.onAbsSchoolChange;
    };
  }, [bridge, cat, gender]);

  // auth.js memanggil setAbsTeam(team) saat login pelatih.
  useEffect(() => {
    if (!bridge) return;
    const applyTeam = (team) => {
      const firstTeam = String(team || '').split(',')[0].trim();
      const t = bridge.getTeams().find((x) => x.key === firstTeam || (firstTeam === 'SMP-Putra' && x.key === 'SMP'));
      if (!t) return;
      setTeamFilter(t.key);
      setPickTeam(t.key);
      setPickMonth('');
      setCat(t.team);
      setGender(t.gender);
    };
    window.__mapAbsensiSetTeam = applyTeam;
    if (window.__mapAbsensiPendingTeam) {
      const pending = window.__mapAbsensiPendingTeam;
      delete window.__mapAbsensiPendingTeam;
      applyTeam(pending);
    } else if (version === 0) {
      const r = sessionStorage.getItem('mo_role') || 'admin';
      const myTim = sessionStorage.getItem('mo_tim') || '';
      const firstTim = myTim.split(',')[0].trim();
      if (r === 'pelatih' && firstTim && bridge.getTeams().some((t) => t.key === firstTim || (firstTim === 'SMP-Putra' && t.key === 'SMP'))) {
        applyTeam(firstTim);
      }
    }
    return () => {
      if (window.__mapAbsensiSetTeam === applyTeam) delete window.__mapAbsensiSetTeam;
    };
  }, [bridge, version]);

  useEffect(() => {
    setPickYear(new Date().getFullYear());
  }, []);

  // Filter bar memakai helper lama; container dikelola React.
  useEffect(() => {
    if (!bridge || !catBarRef.current) return;
    const r = sessionStorage.getItem('mo_role') || 'admin';
    const myTim = sessionStorage.getItem('mo_tim') || '';
    const scoped = r === 'pelatih' && !!myTim;
    window.renderCatFilterBar({
      containerId: 'abs-cat-bar',
      cat, gender, age, school,
      includePlaceholderCat: !scoped,
      includeAllCat: false,
      includeAllGender: false,
      showGradeFilter: true,
      scopedTeam: scoped ? myTim : '',
      onCatChange: 'onAbsCatChange',
      onGenderChange: 'onAbsGenderChange',
      onAgeChange: 'onAbsAgeChange',
      onSchoolChange: 'onAbsSchoolChange',
    });
  }, [bridge, cat, gender, age, school, version]);

  if (!target || !bridge) return null;

  const isAdmin = role === 'admin';
  const isPelatih = role === 'pelatih';
  const canEdit = isAdmin || isPelatih;
  const isReadOnly = !canEdit;

  const players = bridge.getPlayers() || [];
  const teams = bridge.getTeams() || [];
  const teamLabel = bridge.getTeamLabel() || {};
  const sessions = bridge.getSessions() || [];
  const teamKeyOf = bridge.teamKeyOf;
  const sessionsForTeam = bridge.sessionsForTeam;
  const hari = bridge.getHari() || [];
  const monthNum = bridge.getMonthNum() || {};

  const countTeam = teamFilter === 'all' ? null : teamFilter;
  const sessionCount = countTeam
    ? sessionsForTeam(countTeam).length
    : sessions.filter((s) => !s.__absSessions).length;

  return createPortal(
    <>
      <div className="accent-line"></div>

      <div className="abs-header">
        <div>
          <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: '1.7rem', letterSpacing: 4, background: 'linear-gradient(135deg,#fff 30%,#2ECC71)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text', lineHeight: 1 }}>
            TRAINING ATTENDANCE
          </div>
          <div style={{ fontFamily: F, fontSize: '.7rem', letterSpacing: 3, color: '#EAD7CE', textTransform: 'uppercase', marginTop: 2 }}>
            Click player cell to change status · <span id="abs-session-count" style={{ color: '#E8B800' }}>{sessionCount}</span> sessions
          </div>
        </div>
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}>
          <span
            id="abs-save-status"
            style={saveStatus ? {
              fontSize: '.68rem', fontWeight: 700, padding: '4px 10px', borderRadius: 99, display: 'inline-block', transition: 'opacity .3s',
              background: saveStatus === 'saving' ? 'rgba(245,197,24,0.15)' : 'rgba(46,204,113,0.15)',
              border: saveStatus === 'saving' ? '1px solid rgba(245,197,24,0.35)' : '1px solid rgba(46,204,113,0.35)',
              color: saveStatus === 'saving' ? '#E8B800' : '#2ECC71',
            } : { display: 'none' }}
          >{saveStatus === 'saving' ? '● Saving...' : '✓ Saved'}</span>
        </div>
      </div>

      <div className="cat-filter-bar map-inline-filter-bar">
        <div className="map-inline-cat-slot" id="abs-cat-bar" ref={catBarRef}></div>
        <div className="map-inline-period-group">
          <select
            id="abs-view-month-select"
            className="cat-sel"
            aria-label="View Month"
            value={tableMonth}
            onChange={(e) => setTableMonth(e.target.value)}
          >
            <option value="all">View: All Months</option>
            {MONTH_NAMES.map((m) => (
              <option key={m} value={m}>View: {m.slice(0, 3)}</option>
            ))}
          </select>

          {canEdit ? (
            <AbsensiCalendarPopover
              calAnchorRef={calAnchorRef}
              calOpen={calOpen}
              setCalOpen={setCalOpen}
              pickMonth={pickMonth}
              setPickMonth={setPickMonth}
              pickYear={pickYear}
              pickTeam={pickTeam}
              teamLabel={teamLabel}
              hari={hari}
              monthNum={monthNum}
              sessionsForTeam={sessionsForTeam}
              bridge={bridge}
            />
          ) : null}
        </div>
      </div>

      <div className="abs-legend">
        <div className="abs-leg-item"><div className="abs-leg-dot abs-leg-H"></div>Present</div>
        <div className="abs-leg-item"><div className="abs-leg-dot abs-leg-S"></div>Sick / Injured</div>
        <div className="abs-leg-item"><div className="abs-leg-dot abs-leg-I"></div>Excused (Regional / School)</div>
        <div className="abs-leg-item"><div className="abs-leg-dot abs-leg-A"></div>Absent</div>
        <div style={{ fontSize: '.6rem', color: '#EAD7CE', marginLeft: 'auto' }}>{role === 'guru' ? '👁 View only — guru tidak bisa edit' : 'Select status via dropdown'}</div>
      </div>

      <AbsensiTable
        bridge={bridge}
        players={players}
        teams={teams}
        cat={cat}
        teamFilter={teamFilter}
        tableMonth={tableMonth}
        school={school}
        age={age}
        isAdmin={isAdmin}
        isPelatih={isPelatih}
        isReadOnly={isReadOnly}
        teamKeyOf={teamKeyOf}
        sessionsForTeam={sessionsForTeam}
      />
    </>,
    target
  );
}
