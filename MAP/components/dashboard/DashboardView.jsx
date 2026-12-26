'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// View Dashboard dipindahkan dari public/js/features/dashboard.js + app/body_markup.html.
// Data, filter state, dan gambar canvas tetap di dashboard.js lewat window.__mapDashboardBridge;
// komponen ini hanya mengurus UI React dan menempel ke #view-dashboard via portal.

const readRole = () => {
  if (typeof window === 'undefined') return 'admin';
  return sessionStorage.getItem('mo_role') || 'admin';
};

const readTeam = () => {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem('mo_tim') || '';
};

function buildDashboardModel(bridge) {
  const role = readRole();
  const myTim = readTeam();
  const myTims = String(myTim || '').split(',').map(s => s.trim()).filter(Boolean);
  const st = bridge.getState();
  const roleScope = (typeof window !== 'undefined' && typeof window.getRoleFilterScope === 'function')
    ? window.getRoleFilterScope(st.cat, st.school)
    : { isScoped: false, allowedLevels: [], allowedOrgs: [], allowedGenders: [] };
  const scoped = (role === 'pelatih' && myTims.length > 0) || role === 'guru';
  const coachLevels = roleScope.isScoped && roleScope.allowedLevels.length
    ? roleScope.allowedLevels
    : [...new Set(myTims.map(t => {
        const lv = t.toUpperCase().split('-')[0];
        return lv === 'KU' ? 'KU' : lv;
      }).filter(Boolean))];
  const isMultiCoach = scoped && coachLevels.length > 1;

  const teamMatched = t => {
    if (scoped) {
      const inCoachScope = myTims.some(tm => t.key === tm || (tm === 'SMP-Putra' && t.key === 'SMP'));
      if (!inCoachScope) return false;
      return bridge.matches(t);
    }
    return bridge.matches(t);
  };
  const isDefaultVisible = t =>
    (st.cat === 'all' && st.gender === 'all') ? ['SMA-Putra', 'SMA-Putri', 'SMP'].includes(t.key) : true;

  const needsSelection = !scoped && st.cat === 'none' && st.school === 'all' && st.ku === 'all';

  const teams = bridge.teams();
  const visibleTeams = teams.filter(teamMatched);

  let totalRegistered = 0;
  const chipParts = [];
  const summaryCards = [];

  visibleTeams.forEach(t => {
    const grp = bridge.groupFor(t);
    const rCnt = grp.filter(p => p.inRoster).length;
    totalRegistered += grp.length;
    chipParts.push(`${t.short} ${rCnt}/12`);

    if (grp.length > 0 || isDefaultVisible(t) || scoped) {
      summaryCards.push(
        <div className="kard" key={t.key} style={{ padding: '13px 15px' }}>
          <div className="stat-lbl">{t.label}</div>
          <div className="stat-num" style={{ color: t.color }}>
            {grp.length} <span style={{ fontSize: '1rem', color: '#EAD7CE' }}>players</span>
          </div>
          <div style={{ fontSize: '.63rem', color: '#EAD7CE' }}>avg {bridge.avg(grp)} pts · roster {rCnt}/12</div>
        </div>
      );
    }
  });

  const effectiveGradeCat = (scoped && (st.cat === 'none' || st.cat === 'all') && coachLevels.length === 1)
    ? coachLevels[0]
    : st.cat;
  const scopedGradeOptions = roleScope.isScoped && typeof roleScope.getGrades === 'function'
    ? roleScope.getGrades(effectiveGradeCat)
    : bridge.gradeOptions(effectiveGradeCat);
  const scopedSchools = roleScope.isScoped && roleScope.allowedOrgs.length
    ? roleScope.allowedOrgs
    : bridge.schools(st.cat, st.gender);
  const allowedGenders = roleScope.isScoped ? roleScope.allowedGenders : ['Putra', 'Putri'];

  return {
    scoped,
    isMultiCoach,
    allowedGenders,
    st,
    needsSelection,
    teams,
    teamMatched,
    isDefaultVisible,
    summaryCards,
    totalRegistered,
    chipText: needsSelection ? '' : chipParts.slice(0, 4).join(' · '),
    legend: needsSelection ? [] : bridge.lineTeams(),
    catOptions: (scoped && coachLevels.length)
      ? bridge.catOptions().filter(c => coachLevels.includes(c.val))
      : bridge.catOptions(),
    schools: scopedSchools,
    gradeOptions: scopedGradeOptions
  };
}

export default function DashboardView() {
  const [target, setTarget] = useState(null);
  const [bridge, setBridge] = useState(null);
  const [version, setVersion] = useState(0);

  const radarRefs = useRef({});
  const lineRef = useRef(null);

  // Tunggu container #view-dashboard dan bridge dari dashboard.js siap.
  useEffect(() => {
    let raf;
    let tries = 0;
    const tick = () => {
      const el = document.getElementById('view-dashboard');
      const b = window.__mapDashboardBridge;
      if (el) setTarget(prev => prev || el);
      if (b) setBridge(prev => prev || b);
      tries += 1;
      if ((!el || !b) && tries < 600) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  // Pemanggil lama (nav.js, sync.js, cards.js, absensi.js) tetap lewat shim di dashboard.js.
  useEffect(() => {
    const refresh = () => setVersion(v => v + 1);
    window.__mapDashboardRefresh = refresh;
    return () => {
      if (window.__mapDashboardRefresh === refresh) delete window.__mapDashboardRefresh;
    };
  }, []);

  const model = (target && bridge) ? buildDashboardModel(bridge) : null;
  const chipText = model ? model.chipText : '';

  // Sinkronkan chip roster di header (dikelola cards.js untuk view lain).
  useEffect(() => {
    const el = document.getElementById('rb-chip');
    if (el) el.textContent = chipText;
  }, [chipText, version]);

  // Gambar ulang chart setelah React commit. Skip saat filter belum dipilih,
  // sama seperti renderDashboard lama yang berhenti lebih awal.
  useEffect(() => {
    if (!bridge || !target) return;
    const r = readRole();
    const tim = readTeam();
    const isScoped = r === 'pelatih' && !!tim;
    const s = bridge.getState();
    if (!isScoped && s.cat === 'none' && s.school === 'all' && s.ku === 'all') return;

    const raf = requestAnimationFrame(() => {
      bridge.teams().forEach(t => {
        const cv = radarRefs.current[t.radar];
        if (!cv) return;
        bridge.drawRadar(cv, bridge.radarAvg(bridge.groupFor(t)), t.color, t.rgba + '0.15)');
      });
      if (lineRef.current) bridge.drawLineChart(lineRef.current);
    });
    return () => cancelAnimationFrame(raf);
  }, [bridge, target, version]);

  if (!model) return null;

  const { scoped, isMultiCoach, allowedGenders = ['Putra', 'Putri'], st, needsSelection, teams, teamMatched, isDefaultVisible, summaryCards, totalRegistered, legend, catOptions, schools, gradeOptions } = model;

  return createPortal(
    <>
      <div className="accent-line"></div>

      {/* Dashboard Filter Bar */}
      <div className="cat-filter-bar" id="dash-cat-bar">
        <span dangerouslySetInnerHTML={{ __html: bridge.yearSelectHtml() }} />

        {(!scoped || isMultiCoach) && (
          <select className="cat-sel" value={st.cat} onChange={e => bridge.setCat(e.target.value)}>
            {!scoped && <option value="none">— Select Level —</option>}
            <option value="all">All Levels</option>
            {catOptions.map(c => <option key={c.val} value={c.val}>{c.label}</option>)}
          </select>
        )}

        {(!scoped || schools.length > 0) && (
          <select
            className="cat-age-sel"
            style={{ borderColor: 'rgba(245,197,24,0.35)', color: '#FAF0E6' }}
            value={st.school}
            onChange={e => bridge.setSchool(e.target.value)}
          >
            {(!scoped || schools.length > 1) && <option value="all">All Teams</option>}
            {schools.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        )}

        <select className="cat-age-sel" value={st.ku} onChange={e => bridge.setKu(e.target.value)}>
          <option value="all">{bridge.gradeAllLabel(st.cat)}</option>
          {gradeOptions.map(g => <option key={g} value={g}>{g}</option>)}
        </select>

        {(scoped ? allowedGenders.length > 1 : (st.cat !== 'none' || st.school !== 'all')) && (
          <div className="cat-sub-group">
            <button className={`cat-sub-btn ${st.gender === 'all' ? 'active' : ''}`} onClick={() => bridge.setGender('all')}>All</button>
            {allowedGenders.includes('Putra') && (
              <button className={`cat-sub-btn ${st.gender === 'Putra' ? 'active' : ''}`} onClick={() => bridge.setGender('Putra')}>Boys</button>
            )}
            {allowedGenders.includes('Putri') && (
              <button className={`cat-sub-btn ${st.gender === 'Putri' ? 'active' : ''}`} onClick={() => bridge.setGender('Putri')}>Girls</button>
            )}
            {(scoped ? allowedGenders.includes('Mix') : st.cat === 'ACADEMY') && (
              <button className={`cat-sub-btn ${st.gender === 'Mix' ? 'active' : ''}`} onClick={() => bridge.setGender('Mix')}>Mix</button>
            )}
          </div>
        )}
      </div>

      {/* Node kosong untuk pesan loading legacy dari sync.js (tidak dirender React). */}
      <div id="dash-summary" style={{ display: 'none' }} aria-hidden="true"></div>

      {/* Summary cards */}
      <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', marginBottom: 18 }}>
        {needsSelection ? (
          <div className="kard" style={{ padding: 40, textAlign: 'center', color: '#D8B8BD', fontSize: '.85rem', gridColumn: '1/-1' }}>
            Select a Level or Team filter above to view dashboard data.
          </div>
        ) : (
          <>
            {summaryCards}
            <div className="kard" style={{ padding: '13px 15px' }}>
              <div className="stat-lbl">Total Players</div>
              <div className="stat-num" style={{ color: '#FAF0E6' }}>{totalRegistered}</div>
              <div style={{ fontSize: '.63rem', color: '#EAD7CE' }}>registered</div>
            </div>
          </>
        )}
      </div>

      {/* Line chart */}
      <div className="kard" style={{ marginBottom: 14, display: needsSelection ? 'none' : '' }}>
        <div className="kard-head">
          <span className="kard-title">Team Score Trend (Per Month)</span>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {legend.map(t => (
              <span key={t.label} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '.63rem', color: '#EAD7CE' }}>
                <span style={{ width: 12, height: 3, background: t.color, borderRadius: 2, display: 'inline-block' }}></span>
                {t.label}
              </span>
            ))}
          </div>
        </div>
        <div style={{ padding: '14px 16px', position: 'relative' }}>
          <canvas id="line-chart" ref={lineRef} height="180" style={{ width: '100%', display: 'block' }}></canvas>
        </div>
      </div>

      {/* Radar charts — all teams */}
      <div
        id="radar-grid"
        style={{ display: needsSelection ? 'none' : 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}
      >
        {teams.map(t => {
          const grp = bridge.groupFor(t);
          const showCard = teamMatched(t) && (grp.length > 0 || isDefaultVisible(t) || scoped);
          return (
            <div className="kard" key={t.key} style={{ display: showCard ? '' : 'none' }}>
              <div className="kard-head">
                <span className="kard-title">{t.icon} {t.label}</span>
                <span style={{ fontSize: '.63rem', color: '#EAD7CE' }}>{grp.length} players</span>
              </div>
              <div style={{ padding: 12, display: 'flex', justifyContent: 'center' }}>
                <canvas
                  id={t.radar}
                  ref={el => { radarRefs.current[t.radar] = el; }}
                  width="200"
                  height="190"
                ></canvas>
              </div>
            </div>
          );
        })}
      </div>
    </>
  , target);
}
