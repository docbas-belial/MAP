'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// View Attendance dipindahkan dari public/js/features/absensi.js + app/body_markup.html.
// Data & mutasi tetap di absensi.js lewat window.__mapAbsensiBridge; komponen ini
// hanya mengurus UI/state tampilan dan menempel ke #view-absensi via portal.

const F = "'Barlow Condensed',sans-serif";
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const ABS_LABELS = { H: 'Present', S: 'Sick', I: 'Excused', A: 'Absent' };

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
  const [addOpen, setAddOpen] = useState(true);
  const [saveStatus, setSaveStatus] = useState('');
  const catBarRef = useRef(null);

  // Tunggu container #view-absensi dan bridge dari absensi.js siap.
  useEffect(() => {
    let raf;
    let tries = 0;
    const tick = () => {
      const el = document.getElementById('view-absensi');
      const b = window.__mapAbsensiBridge;
      if (el) setTarget(prev => prev || el);
      if (b) setBridge(prev => prev || b);
      tries += 1;
      if ((!el || !b) && tries < 600) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  // Pemanggil lama (sync.js, nav.js, cards.js) tetap lewat shim di absensi.js.
  // Refresh juga menyegarkan role supaya #tracking-asmt-tab & mode read-only
  // tetap sinkron dengan auth.js setelah login / ganti akun.
  useEffect(() => {
    const refresh = () => {
      setVersion(v => v + 1);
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
    window.__mapAbsensiSaveStatus = state => {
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
    window.onAbsCatChange = v => {
      setCat(v);
      setAge('all');
      setSchool('all');
      if (v === 'none') {
        setTeamFilter('none');
        return;
      }
      if (!bridge) return;
      const t = bridge.getTeams().find(x => x.team === v && x.gender === gender);
      if (t) {
        setGender(t.gender);
        setTeamFilter(t.key);
        setPickTeam(t.key);
        setPickMonth('');
      }
    };
    window.onAbsGenderChange = g => {
      setGender(g);
      if (!bridge) return;
      const t = bridge.getTeams().find(x => x.team === cat && x.gender === g);
      if (t) {
        setGender(t.gender);
        setTeamFilter(t.key);
        setPickTeam(t.key);
        setPickMonth('');
      }
    };
    window.onAbsAgeChange = a => setAge(a);
    window.onAbsSchoolChange = s => setSchool(s || 'all');
    return () => {
      delete window.onAbsCatChange;
      delete window.onAbsGenderChange;
      delete window.onAbsAgeChange;
      delete window.onAbsSchoolChange;
    };
  }, [bridge, cat, gender]);

  // auth.js memanggil setAbsTeam(team) saat login pelatih.
  // Pending team dipakai saat absensi.js/auth.js memanggil sebelum bridge siap,
  // atau saat refresh shim menyuntikkan tim milik pelatih.
  useEffect(() => {
    if (!bridge) return;
    const applyTeam = team => {
      const t = bridge.getTeams().find(x => x.key === team);
      if (!t) return;
      setTeamFilter(team);
      setPickTeam(team);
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
      if (r === 'pelatih' && myTim && bridge.getTeams().some(t => t.key === myTim)) applyTeam(myTim);
    }
    return () => {
      if (window.__mapAbsensiSetTeam === applyTeam) delete window.__mapAbsensiSetTeam;
    };
  }, [bridge, version]);

  // Default collapsed di mobile + tahun kalender aktual (hindari new Date saat prerender).
  useEffect(() => {
    setPickYear(new Date().getFullYear());
    if (window.innerWidth <= 640) setAddOpen(false);
  }, []);

  // Filter bar memakai helper lama; container dikelola React.
  useEffect(() => {
    if (!bridge || !catBarRef.current) return;
    const role = sessionStorage.getItem('mo_role') || 'admin';
    const myTim = sessionStorage.getItem('mo_tim') || '';
    const scoped = role === 'pelatih' && !!myTim;
    window.renderCatFilterBar({
      containerId: 'abs-cat-bar',
      cat, gender, age, school,
      includePlaceholderCat: !scoped,
      includeAllCat: false,
      includeAllGender: false,
      showGradeFilter: true,
      scopedTeam: scoped,
      onCatChange: 'onAbsCatChange',
      onGenderChange: 'onAbsGenderChange',
      onAgeChange: 'onAbsAgeChange',
      onSchoolChange: 'onAbsSchoolChange'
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

  const matchSchool = p => window.matchSchool(p, school);
  const matchGrade = kelas => window.matchGradeFilter(kelas, age);

  const sessionsForTeamFiltered = team => {
    const all = sessionsForTeam(team);
    if (tableMonth === 'all') return all;
    return all.filter(s => s.month === tableMonth);
  };

  const getFilteredPlayers = () => players.filter(p => {
    if (p.__absSessions) return false;
    if (!matchSchool(p)) return false;
    if (cat === 'none' || teamFilter === 'none') {
      return (school !== 'all' || age !== 'all') && matchGrade(p.kelas);
    }
    if (teamFilter === 'all') return matchGrade(p.kelas);
    if (teamKeyOf(p) !== teamFilter) return false;
    if (!matchGrade(p.kelas)) return false;
    return true;
  });

  const summaryClass = pct => pct >= 85 ? 'abs-pct-hi' : pct >= 70 ? 'abs-pct-md' : 'abs-pct-lo';

  const statsFrom = (p, source) => {
    let H = 0, S = 0, I = 0, A = 0;
    source.forEach(s => {
      const v = (p.attendance || {})[s.id] || '';
      if (v === 'H') H++;
      else if (v === 'S') S++;
      else if (v === 'I') I++;
      else if (v === 'A') A++;
    });
    const pct = source.length ? Math.round((H / source.length) * 100) : 0;
    return { pct, H, S, I, A };
  };

  const countTeam = teamFilter === 'all' ? null : teamFilter;
  const sessionCount = countTeam
    ? sessionsForTeam(countTeam).length
    : sessions.filter(s => !s.__absSessions).length;

  const renderSessionTh = (s, single) => (
    <th key={s.id} style={{ minWidth: 52, maxWidth: 65, padding: '4px 3px', textAlign: 'center' }}>
      <div style={{ fontSize: single ? '.65rem' : '.63rem', color: '#E8B800', fontWeight: 800 }}>{s.date}</div>
      <div style={{ fontSize: single ? '.55rem' : '.53rem', color: '#EAD7CE' }}>{String(s.month).slice(0, 3)}</div>
      <div style={{ fontSize: single ? '.52rem' : '.5rem', color: '#EAD7CE' }}>{String(s.day).slice(0, 3)}</div>
      {isAdmin ? (
        <button type="button" className="abs-del-btn" style={{ marginTop: single ? 3 : 2 }} onClick={() => bridge.deleteSession(s.id)}>✕</button>
      ) : null}
    </th>
  );

  const renderPlayerRow = (p, cols, statsSource, single) => {
    const { pct, H, S, I, A } = statsFrom(p, statsSource);
    const cls = summaryClass(pct);
    return (
      <tr className="abs-tr" key={p.id}>
        <td className="abs-td-name">
          <div style={{ fontWeight: 600, fontSize: '.78rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 130 }}>{p.nama}</div>
          <div style={{ fontSize: '.57rem', color: '#EAD7CE', whiteSpace: single ? 'nowrap' : 'normal' }}>
            {single ? `${p.kelas} · ${p.team} ${p.gender}` : p.kelas}
          </div>
        </td>
        {cols.map(s => {
          const val = (p.attendance || {})[s.id] || '';
          return (
            <td key={s.id} style={{ padding: '4px 3px', textAlign: 'center' }}>
              {isReadOnly ? (
                val
                  ? <div className={`abs-ro-badge abs-ro-${val}`}>{val}</div>
                  : <span className="abs-ro-empty">—</span>
              ) : (
                <select
                  id={`acell-${p.id}-${s.id}`}
                  className={`abs-sel-cell${val ? ' val-' + val : ''}`}
                  value={val}
                  onChange={e => bridge.setCell(p.id, s.id, e.target.value)}
                >
                  <option value="">—</option>
                  <option value="H">{single ? '✓ Present' : '✓ H'}</option>
                  <option value="S">{single ? 'S Sick' : 'S'}</option>
                  <option value="I">{single ? 'I Excused' : 'I'}</option>
                  <option value="A">{single ? '✕ Absent' : '✕ A'}</option>
                </select>
              )}
            </td>
          );
        })}
        <td style={{ textAlign: 'center', padding: single ? '4px 6px' : undefined }}>
          <span className={`abs-summary-col ${cls}`}>{pct}%</span>
          <div style={{ fontSize: single ? '.55rem' : '.53rem', color: '#EAD7CE', marginTop: 1 }}>{H}H·{S}S·{I}I·{A}A</div>
        </td>
      </tr>
    );
  };

  let tableHead = null;
  let tableBody = null;

  const needsSelection = !isPelatih && cat === 'none' && school === 'all' && age === 'all';

  if (needsSelection) {
    tableBody = (
      <tr>
        <td colSpan={100} style={{ padding: 36, textAlign: 'center', color: '#D8B8BD', fontSize: '.85rem' }}>Please select a Level or Tim filter above to view attendance.</td>
      </tr>
    );
  } else if (teamFilter === 'all') {
    const groups = teams.map(t => ({ key: t.key, label: `${t.icon} ${t.label}`, color: t.color }));
    const rows = [];
    groups.forEach(g => {
      const cols = sessionsForTeamFiltered(g.key);
      const allSessions = sessionsForTeam(g.key);
      const gPlayers = players.filter(p => !p.__absSessions && teamKeyOf(p) === g.key);
      const monthLabel = tableMonth === 'all' ? '' : ` — ${tableMonth}`;
      rows.push(
        <tr key={`gh-${g.key}`}>
          <td colSpan={100} style={{ padding: '10px 12px 6px', background: '#1B070B' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontFamily: F, fontWeight: 800, fontSize: '.9rem', letterSpacing: '.12em', textTransform: 'uppercase', color: g.color }}>{g.label}{monthLabel}</span>
              <span style={{ fontSize: '.6rem', color: '#EAD7CE' }}>{cols.length} sessions · {gPlayers.length} players</span>
            </div>
          </td>
        </tr>
      );
      if (cols.length) {
        rows.push(
          <tr key={`sh-${g.key}`} style={{ background: '#120407' }}>
            <th className="abs-th-name" style={{ position: 'sticky', left: 0, background: '#120407', textAlign: 'left', padding: '5px 12px', fontSize: '.59rem', color: '#EAD7CE', textTransform: 'uppercase', letterSpacing: '.1em' }}>Player</th>
            {cols.map(s => renderSessionTh(s, false))}
            <th style={{ minWidth: 70, textAlign: 'center', fontSize: '.59rem', color: '#EAD7CE', textTransform: 'uppercase', letterSpacing: '.08em' }}>Summary{tableMonth !== 'all' ? ' (bulan ini)' : ' (total)'}</th>
          </tr>
        );
      } else {
        rows.push(
          <tr key={`none-${g.key}`}>
            <td colSpan={100} style={{ padding: '8px 16px', color: '#D8B8BD', fontSize: '.72rem', fontStyle: 'italic' }}>Tidak ada sesi untuk bulan {tableMonth}.</td>
          </tr>
        );
      }
      if (!gPlayers.length) {
        rows.push(
          <tr key={`np-${g.key}`}>
            <td colSpan={100} style={{ padding: '12px 16px', color: '#D8B8BD', fontSize: '.75rem' }}>Belum ada pemain {g.label}.</td>
          </tr>
        );
      } else if (cols.length) {
        const statsSource = tableMonth === 'all' ? allSessions : cols;
        gPlayers.forEach(p => rows.push(renderPlayerRow(p, cols, statsSource, false)));
      }
      rows.push(
        <tr key={`sp-${g.key}`}>
          <td colSpan={100} style={{ height: 10, background: '#1B070B' }}></td>
        </tr>
      );
    });
    tableBody = rows;
  } else {
    const cols = sessionsForTeamFiltered(teamFilter);
    const allSessions = sessionsForTeam(teamFilter);
    const filteredPlayers = getFilteredPlayers();
    const statsSource = tableMonth === 'all' ? allSessions : cols;

    tableHead = (
      <tr>
        <th className="abs-th-name">Player</th>
        {cols.map(s => renderSessionTh(s, true))}
        <th style={{ minWidth: 70 }}>Summary{tableMonth !== 'all' ? ' (bulan ini)' : ' (total)'}</th>
      </tr>
    );

    if (!filteredPlayers.length) {
      tableBody = (
        <tr>
          <td colSpan={cols.length + 2} style={{ textAlign: 'center', padding: 36, color: '#D8B8BD', fontSize: '.85rem' }}>Belum ada pemain untuk tim ini.</td>
        </tr>
      );
    } else if (!cols.length) {
      tableBody = (
        <tr>
          <td colSpan={3} style={{ textAlign: 'center', padding: 36, color: '#D8B8BD', fontSize: '.85rem' }}>Tidak ada sesi untuk bulan {tableMonth}.</td>
        </tr>
      );
    } else {
      tableBody = filteredPlayers.map(p => renderPlayerRow(p, cols, statsSource, true));
    }
  }

  const exportAbsensiCSV = () => {
    const filtered = getFilteredPlayers();
    if (!filtered.length) {
      window.showToast('Belum ada pemain', 'err');
      return;
    }
    const teamsNeeded = teamFilter === 'all' ? teams.map(t => t.key) : [teamFilter];
    const rows = [];
    teamsNeeded.forEach(team => {
      const teamSessions = sessionsForTeam(team);
      const gPlayers = teamFilter === 'all'
        ? players.filter(p => !p.__absSessions && teamKeyOf(p) === team)
        : filtered;
      if (!gPlayers.length && !teamSessions.length) return;
      rows.push([teamLabel[team]]);
      rows.push(['Name', 'Grade', 'Team', 'Gender', 'Summary %', 'Present', 'Sick', 'Excused', 'Absent',
        ...teamSessions.map(s => `${s.day} ${s.date} ${s.month}${s.year ? ' ' + s.year : ''}`)]);
      gPlayers.forEach(p => {
        const { pct, H, S, I, A } = bridge.statsFor(p);
        const cells = teamSessions.map(s => {
          const v = (p.attendance || {})[s.id] || '';
          return v ? ABS_LABELS[v] : '';
        });
        rows.push([p.nama, p.kelas, p.team, p.gender, pct + '%', H, S, I, A, ...cells]);
      });
      rows.push([]);
    });
    if (!rows.length) {
      window.showToast('Belum ada data absensi', 'err');
      return;
    }
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'attendance_olifant_' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
    URL.revokeObjectURL(url);
    window.showToast('Attendance CSV exported ✓');
  };

  let calendar = null;
  if (pickMonth) {
    const mn = monthNum[pickMonth] || 1;
    const daysInMonth = new Date(pickYear, mn, 0).getDate();
    const firstDow = new Date(pickYear, mn - 1, 1).getDay();
    const existing = new Set(
      sessionsForTeam(pickTeam)
        .filter(s => s.month === pickMonth && (!s.year || s.year === pickYear))
        .map(s => s.date)
    );
    const cells = [];
    DAY_NAMES.forEach(d => cells.push(<div className="abs-cal-dow" key={`dow-${d}`}>{d}</div>));
    for (let i = 0; i < firstDow; i++) cells.push(<div className="abs-cal-empty" key={`empty-${i}`}></div>);
    for (let d = 1; d <= daysInMonth; d++) {
      const hasSess = existing.has(d);
      const dow = new Date(pickYear, mn - 1, d).getDay();
      const isWeekend = dow === 0 || dow === 6;
      cells.push(
        <button
          type="button"
          key={`day-${d}`}
          className={`abs-cal-day${hasSess ? ' has-session' : ''}${isWeekend ? ' weekend' : ''}`}
          title={`${hari[dow]}, ${d} ${pickMonth} ${pickYear} · ${teamLabel[pickTeam] || ''}${hasSess ? ' · click to remove' : ' · click to add'}`}
          onClick={() => bridge.toggleSession(pickTeam, pickMonth, d, pickYear)}
        >{d}</button>
      );
    }
    calendar = (
      <div id="abs-cal-wrap" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ fontSize: '.58rem', color: '#EAD7CE', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em' }}>Date — <span id="abs-cal-month-label" style={{ color: '#E8B800' }}>{pickMonth} {pickYear}</span></div>
          <div style={{ fontSize: '.56rem', color: '#D8B8BD', fontStyle: 'italic' }}>click to add/remove</div>
        </div>
        <div id="abs-cal-grid" className="abs-cal-grid">{cells}</div>
      </div>
    );
  }

  const yearBtnStyle = {
    width: 26, height: 26, borderRadius: 6,
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'rgba(255,255,255,0.04)',
    color: '#EAD7CE', fontSize: '.9rem', cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    transition: 'all .15s'
  };

  return createPortal(
    <>
      <div className="accent-line"></div>
      <div className="tab-bar" style={{ marginBottom: 14 }}>
        <button className="tab-btn active" onClick={() => window.switchView('absensi')}>✅ Attendance</button>
        {/* Selalu dirender supaya style.display dari auth.js tetap sinkron saat role berubah. */}
        <button
          id="tracking-asmt-tab"
          className="tab-btn"
          style={{ display: isAdmin ? '' : 'none' }}
          onClick={() => window.switchView('assessment')}
        >📋 Assessment</button>
      </div>

      <div className="abs-header">
        <div>
          <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: '1.7rem', letterSpacing: 4, background: 'linear-gradient(135deg,#fff 30%,#2ECC71)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text', lineHeight: 1 }}>TRAINING ATTENDANCE</div>
          <div style={{ fontFamily: F, fontSize: '.7rem', letterSpacing: 3, color: '#EAD7CE', textTransform: 'uppercase', marginTop: 2 }}>Click player cell to change status · <span id="abs-session-count" style={{ color: '#E8B800' }}>{sessionCount}</span> sessions</div>
        </div>
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}>
          <span
            id="abs-save-status"
            style={saveStatus ? {
              fontSize: '.68rem', fontWeight: 700, padding: '4px 10px', borderRadius: 99, display: 'inline-block', transition: 'opacity .3s',
              background: saveStatus === 'saving' ? 'rgba(245,197,24,0.15)' : 'rgba(46,204,113,0.15)',
              border: saveStatus === 'saving' ? '1px solid rgba(245,197,24,0.35)' : '1px solid rgba(46,204,113,0.35)',
              color: saveStatus === 'saving' ? '#E8B800' : '#2ECC71'
            } : { display: 'none' }}
          >{saveStatus === 'saving' ? '● Saving...' : '✓ Saved'}</span>
          <button className="export-btn" onClick={exportAbsensiCSV}>⬇ Attendance CSV</button>
          <button
            className="export-btn"
            onClick={() => {
              if (typeof window.openDownloadJpgModal !== 'function') { window.showToast('Fitur belum siap', 'err'); return; }
              window.openDownloadJpgModal({
                type: 'attendance',
                year: pickYear || new Date().getFullYear(),
                context: teamFilter === 'all' ? 'Semua Tim' : (teamLabel[teamFilter] || teamFilter),
                filters: { cat, gender, age, school, teamFilter }
              });
            }}
            style={{ whiteSpace: 'nowrap' }}
          >🖼 Download JPG</button>
        </div>
      </div>

      <div className="cat-filter-bar" id="abs-cat-bar" ref={catBarRef}></div>

      {canEdit ? (
        <div className={`abs-add-session${addOpen ? ' mob-open' : ' abs-collapsed'}`}>
          <div onClick={() => setAddOpen(o => !o)} style={{ fontSize: '.63rem', fontWeight: 700, color: '#EAD7CE', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', userSelect: 'none' }}>
            <span>+ Add Training Session · <span id="abs-active-team-label" style={{ color: '#E8B800' }}>{teamLabel[pickTeam] || ''}</span></span>
            <svg id="abs-add-toggle-icon" viewBox="0 0 24 24" style={{ width: 14, height: 14, stroke: '#EAD7CE', fill: 'none', strokeWidth: 2.5, transition: 'transform .2s', flexShrink: 0 }}><polyline points="6 9 12 15 18 9" /></svg>
          </div>
          <div className="abs-add-row" id="abs-add-row-body" style={{ alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: '.58rem', color: '#EAD7CE', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em' }}>Year</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button type="button" onClick={() => setPickYear(y => y - 1)} style={yearBtnStyle}>‹</button>
                <span id="abs-year-label" style={{ fontFamily: F, fontWeight: 800, fontSize: '1rem', color: '#E8B800', minWidth: 44, textAlign: 'center' }}>{pickYear}</span>
                <button type="button" onClick={() => setPickYear(y => y + 1)} style={yearBtnStyle}>›</button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: '.58rem', color: '#EAD7CE', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em' }}>Month</div>
              <div className="abs-month-chips-row" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', maxWidth: 260 }}>
                {MONTH_NAMES.map(m => (
                  <button
                    type="button"
                    key={m}
                    className={`abs-month-chip${pickMonth === m ? ' active' : ''}`}
                    data-m={m}
                    onClick={() => setPickMonth(m)}
                  >{m.slice(0, 3)}</button>
                ))}
              </div>
            </div>

            {calendar}
          </div>
        </div>
      ) : null}

      <div className="abs-legend">
        <div className="abs-leg-item"><div className="abs-leg-dot abs-leg-H"></div>Present</div>
        <div className="abs-leg-item"><div className="abs-leg-dot abs-leg-S"></div>Sick / Injured</div>
        <div className="abs-leg-item"><div className="abs-leg-dot abs-leg-I"></div>Excused (Regional / School)</div>
        <div className="abs-leg-item"><div className="abs-leg-dot abs-leg-A"></div>Absent</div>
        <div style={{ fontSize: '.6rem', color: '#EAD7CE', marginLeft: 'auto' }}>{role === 'guru' ? '👁 View only — guru tidak bisa edit' : 'Select status via dropdown'}</div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        <span style={{ fontSize: '.6rem', fontWeight: 700, color: '#EAD7CE', textTransform: 'uppercase', letterSpacing: '.1em', flexShrink: 0 }}>View Month:</span>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }} id="abs-table-month-chips">
          <button type="button" className={`abs-month-chip${tableMonth === 'all' ? ' active' : ''}`} data-tm="all" onClick={() => setTableMonth('all')}>All</button>
          {MONTH_NAMES.map(m => (
            <button
              type="button"
              key={m}
              className={`abs-month-chip${tableMonth === m ? ' active' : ''}`}
              data-tm={m}
              onClick={() => setTableMonth(m)}
            >{m.slice(0, 3)}</button>
          ))}
        </div>
      </div>

      <div className="kard" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="abs-grid">
          <table className="abs-table" id="abs-main-table">
            {tableHead ? <thead>{tableHead}</thead> : <thead></thead>}
            <tbody>{tableBody}</tbody>
          </table>
        </div>
      </div>
    </>
  , target);
}
