'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// View Rankings dipindahkan dari public/js/features/dashboard.js (blok RANKINGS) + app/body_markup.html.
// Data, filter state, dan perhitungan statistik tetap di dashboard.js lewat window.__mapRankingsBridge;
// komponen ini hanya mengurus UI React dan menempel ke #view-rankings via portal.

const readRole = () => {
  if (typeof window === 'undefined') return 'admin';
  return sessionStorage.getItem('mo_role') || 'admin';
};

const readTeam = () => {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem('mo_tim') || '';
};

function buildRankingsModel(bridge) {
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

  const teams = bridge.teams || (() => []);
  const rawCatOptions = (bridge.catOptions || (() => []))();
  const catOptions = (scoped && coachLevels.length)
    ? rawCatOptions.filter(c => coachLevels.includes(c.val))
    : rawCatOptions;
  const schools = roleScope.isScoped && roleScope.allowedOrgs.length
    ? roleScope.allowedOrgs
    : (bridge.schools ? bridge.schools(st.cat, st.gender) : []);
  const effectiveGradeCat = (scoped && (st.cat === 'none' || st.cat === 'all') && coachLevels.length === 1)
    ? coachLevels[0]
    : st.cat;
  const gradeOptionsList = roleScope.isScoped && typeof roleScope.getGrades === 'function'
    ? roleScope.getGrades(effectiveGradeCat)
    : (bridge.gradeOptions ? bridge.gradeOptions(effectiveGradeCat) : []);
  const gradeAllLabel = bridge.gradeAllLabel || (() => 'All');
  const yearSelectHtml = bridge.yearSelectHtml || (() => '');
  const getRankGroup = bridge.getRankGroup || (() => []);
  const allowedGenders = roleScope.isScoped ? roleScope.allowedGenders : ['Putra', 'Putri'];

  const ranked = getRankGroup();

  return {
    scoped,
    isMultiCoach,
    allowedGenders,
    st,
    teams: teams(),
    catOptions,
    schools,
    gradeOptions: gradeOptionsList,
    gradeAllLabel: gradeAllLabel(effectiveGradeCat),
    yearSelectHtml: yearSelectHtml(),
    ranked,
  };
}

export default function RankingsView() {
  const [target, setTarget] = useState(null);
  const [bridge, setBridge] = useState(null);
  const [version, setVersion] = useState(0);
  const barRefs = useRef([]);

  // Tunggu container #view-rankings dan bridge dari dashboard.js siap.
  useEffect(() => {
    let raf;
    let tries = 0;
    const tick = () => {
      const el = document.getElementById('view-rankings');
      const b = window.__mapRankingsBridge;
      if (el) setTarget(prev => prev || el);
      if (b) setBridge(prev => prev || b);
      tries += 1;
      if ((!el || !b) && tries < 600) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  // Pemanggil lama (nav.js, sync.js) tetap lewat shim di dashboard.js.
  useEffect(() => {
    const refresh = () => setVersion(v => v + 1);
    window.__mapRankingsRefresh = refresh;
    return () => {
      if (window.__mapRankingsRefresh === refresh) delete window.__mapRankingsRefresh;
    };
  }, []);

  // Animasikan bar lebar setelah React commit.
  useEffect(() => {
    if (!target) return;
    const raf = requestAnimationFrame(() => {
      barRefs.current.forEach(({ el, w }) => {
        if (el) el.style.width = w;
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [version, target]);

  if (!target || !bridge) return null;

  const model = buildRankingsModel(bridge);
  const { scoped, isMultiCoach, allowedGenders = ['Putra', 'Putri'], st, teams, catOptions, schools, gradeOptions, gradeAllLabel, yearSelectHtml, ranked } = model;

  const currentTeam = teams.find(t => t.team === st.cat && t.gender === st.gender);

  return createPortal(
    <>
      <div className="accent-line"></div>

      {/* Rankings Filter Bar */}
      <div className="cat-filter-bar" id="rank-cat-bar">
        <span dangerouslySetInnerHTML={{ __html: yearSelectHtml }} />

        {(!scoped || isMultiCoach) && (
          <select className="cat-sel" value={st.cat} onChange={e => bridge.setCat(e.target.value)}>
            {!scoped && <option value="none">Select Level</option>}
            <option value="all">All Levels</option>
            {catOptions.map(c => (
              <option key={c.val} value={c.val}>{c.label}</option>
            ))}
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
            {schools.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        )}

        <select className="cat-age-sel" value={st.age} onChange={e => bridge.setAge(e.target.value)}>
          <option value="all">{gradeAllLabel}</option>
          {gradeOptions.map(g => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>

        {(scoped ? allowedGenders.length > 1 : (st.cat !== 'none' && st.cat !== 'all')) && (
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

      {/* Rankings Table */}
      <div id="rank-table-wrap">
        {(!scoped && st.cat === 'none' && st.school === 'all' && st.age === 'all') ? (
          <div className="kard" style={{ padding: '40px', textAlign: 'center', color: '#D8B8BD', fontSize: '.85rem' }}>
            Please select a Level or Tim filter above to view player rankings.
          </div>
        ) : ranked.length === 0 ? (
          <div className="kard" style={{ padding: '40px', textAlign: 'center', color: '#D8B8BD', fontSize: '.85rem' }}>
            No players found for this filter.
          </div>
        ) : (
          <>
            <div className="kard" style={{ overflow: 'hidden' }}>
              <div className="lb-wrap">
                <table className="lb-table" style={{ padding: '0 6px' }}>
                  <thead>
                    <tr>
                      <th style={{ width: '40px' }}>#</th>
                      <th>Player</th>
                      <th className="hide-sm">Grade</th>
                      <th>Att.</th>
                      <th>Shoot</th>
                      <th className="hide-sm">Physical</th>
                      <th>Scrim</th>
                      <th>Rubric</th>
                      <th>Total</th>
                      <th className="hide-sm" style={{ width: '90px' }}>Bar</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody id="rank-tbody">
                    {ranked.map(({ p, s }, i) => {
                      const rc = i === 0 ? 'r1' : i === 1 ? 'r2' : i === 2 ? 'r3' : 'rn';
                      const total = isFinite(s.total) ? s.total : 0;
                      const sc = total >= 80 ? 'sc-hi' : total >= 60 ? 'sc-md' : 'sc-lo';
                      const bc = total >= 80 ? 'bg-gold' : total >= 60 ? 'bg-orange' : 'bg-slate';
                      const barWidth = Math.min(Math.max(total, 0), 100);
                      const att = isFinite(s.att) ? s.att : 0;
                      const shoot = isFinite(s.shoot) ? s.shoot : 0;
                      const phys = isFinite(s.phys) ? s.phys : 0;
                      const scrim = isFinite(s.scrim) ? s.scrim : '—';
                      const rubric = isFinite(s.rubric) ? s.rubric : '—';
                      const showScrim = p.inRoster ? scrim : '—';
                      const showRubric = p.inRoster ? rubric : '—';
                      const scrimColor = p.inRoster ? '#FAF0E6' : '#3D558A';
                      const rubricColor = p.inRoster ? '#FAF0E6' : '#3D558A';

                      const isCoachRole = sessionStorage.getItem('mo_role') === 'pelatih';

                      return (
                        <tr
                          key={p.id || i}
                          className="lb-row"
                          style={isCoachRole ? { cursor: 'default' } : undefined}
                          onClick={isCoachRole ? undefined : () => {
                            if (typeof window.switchView === 'function') {
                              window.switchView('input');
                              setTimeout(() => {
                                if (typeof window.loadPlayer === 'function') window.loadPlayer(p.id);
                              }, 40);
                            }
                          }}
                        >
                          <td>
                            <div className={`rbadge ${rc}`}>{i + 1}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: '600', fontSize: '.83rem' }}>{p.nama}</div>
                            {p.inRoster && <span className="pill pill-12" style={{ marginTop: '2px' }}>R12</span>}
                          </td>
                          <td className="hide-sm" style={{ fontSize: '.72rem', color: '#EAD7CE' }}>{p.kelas}</td>
                          <td><span style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: '700' }}>{att}</span></td>
                          <td><span style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: '700' }}>{shoot}</span></td>
                          <td className="hide-sm"><span style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: '700' }}>{phys}</span></td>
                          <td><span style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: '700', color: scrimColor }}>{showScrim}</span></td>
                          <td><span style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: '700', color: rubricColor }}>{showRubric}</span></td>
                          <td><span className={`tscore ${sc}`}>{total}</span></td>
                          <td className="hide-sm">
                            <div className="sbar-t">
                              <div
                                ref={el => { barRefs.current = barRefs.current.filter(r => r.el !== el); if (el) barRefs.current.push({ el, w: `${barWidth}%` }); }}
                                className={`sbar-f ${bc}`}
                                style={{ width: '0%' }}
                              ></div>
                            </div>
                          </td>
                          {sessionStorage.getItem('mo_role') !== 'pelatih' && (
                            <td><span style={{ fontSize: '.62rem', color: '#B82538', fontWeight: '600' }}>Edit →</span></td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </>,
    target
  );
}
