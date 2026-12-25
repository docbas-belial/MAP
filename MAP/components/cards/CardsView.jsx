'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import PlayerNotesTargetsModal from '@/components/modals/PlayerNotesTargetsModal';

// View Cards dipindahkan dari public/js/features/cards.js + app/body_markup.html.
// Data, filter state, dan rendering kartu tetap di cards.js lewat window.__mapCardsBridge;
// komponen ini hanya mengurus UI React dan menempel ke #view-cards via portal.

const readRole = () => {
  if (typeof window === 'undefined') return 'admin';
  return sessionStorage.getItem('mo_role') || 'admin';
};

const readTeam = () => {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem('mo_tim') || '';
};

function buildCardsModel(bridge) {
  const role = readRole();
  const myTim = readTeam();
  const isPemain = role === 'pemain';
  const isCoach = role === 'pelatih';
  const isGuru = role === 'guru';
  const scoped = isPemain;
  const st = bridge.getState();
  const roleScope = (typeof window !== 'undefined' && typeof window.getRoleFilterScope === 'function')
    ? window.getRoleFilterScope(st.cat, st.school)
    : { isScoped: false, allowedLevels: [], allowedOrgs: [], allowedGenders: [] };
  const myTims = String(myTim || '').split(',').map(s => s.trim()).filter(Boolean);
  const coachLevels = roleScope.isScoped && roleScope.allowedLevels.length
    ? roleScope.allowedLevels
    : [...new Set(myTims.map(t => {
        const lv = t.toUpperCase().split('-')[0];
        return lv === 'KU' ? 'KU' : lv;
      }).filter(Boolean))];

  const teams = bridge.teams();
  const rawCatOptions = bridge.catOptions();
  const catOptions = (isCoach || isGuru) && coachLevels.length
    ? rawCatOptions.filter(c => coachLevels.includes(c.val))
    : rawCatOptions;
  const schools = roleScope.isScoped && roleScope.allowedOrgs.length
    ? roleScope.allowedOrgs
    : bridge.schools(st.cat, st.gender);
  const effectiveGradeCat = ((isCoach || isGuru) && (st.cat === 'none' || st.cat === 'all') && coachLevels.length === 1)
    ? coachLevels[0]
    : st.cat;
  const gradeOptions = roleScope.isScoped && typeof roleScope.getGrades === 'function'
    ? roleScope.getGrades(effectiveGradeCat)
    : bridge.gradeOptions(effectiveGradeCat);
  const gradeAllLabel = bridge.gradeAllLabel(effectiveGradeCat);
  const allowedGenders = roleScope.isScoped ? roleScope.allowedGenders : ['Putra', 'Putri'];

  const filteredPlayers = bridge.getFilteredPlayers();

  // Build class buttons
  const classButtons = {};
  filteredPlayers.forEach(p => {
    const gl = (window.gradeLabel ? window.gradeLabel(p.kelas) : String(p.kelas || '').toUpperCase().replace(/XII/g, 'XII').replace(/XI/g, 'XI').replace(/IX/g, 'IX').replace(/VIII/g, 'VIII').replace(/VII/g, 'VII').replace(/X[^I]/g, 'X'));
    if (!classButtons[gl]) {
      classButtons[gl] = { label: gl, count: 0 };
    }
    classButtons[gl].count++;
  });

  return {
    isPemain,
    isCoach,
    isGuru,
    coachLevels,
    allowedGenders,
    scoped,
    st,
    teams,
    catOptions,
    schools,
    gradeOptions,
    gradeAllLabel,
    filteredPlayers,
    classButtons,
    yearSelectHtml: bridge.yearSelectHtml ? bridge.yearSelectHtml() : (typeof window.renderSeasonYearSelect === 'function' ? window.renderSeasonYearSelect() : ''),
  };
}

const sortMonths = arr => [...arr].sort((a, b) => {
  const ya = a.year || new Date().getFullYear(), yb = b.year || new Date().getFullYear();
  if (ya !== yb) return ya - yb;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return MONTHS.indexOf(a.label) - MONTHS.indexOf(b.label);
});

export default function CardsView() {
  const [target, setTarget] = useState(null);
  const [bridge, setBridge] = useState(null);
  const [version, setVersion] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [activePemainId, setActivePemainId] = useState('');
  const [notesTargetPlayer, setNotesTargetPlayer] = useState(null);

  const gridRefs = useRef({});
  const chartRefs = useRef({});

  // Tunggu container #view-cards dan bridge dari cards.js siap.
  useEffect(() => {
    let raf;
    let tries = 0;
    const tick = () => {
      const el = document.getElementById('view-cards');
      const b = window.__mapCardsBridge;
      if (el) setTarget(prev => prev || el);
      if (b) setBridge(prev => prev || b);
      tries += 1;
      if ((!el || !b) && tries < 600) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  // Refresh handler (shim)
  useEffect(() => {
    const refresh = () => setVersion(v => v + 1);
    window.__mapCardsRefresh = refresh;
    return () => {
      if (window.__mapCardsRefresh === refresh) delete window.__mapCardsRefresh;
    };
  }, []);

  // Build model when bridge and target ready
  const model = (target && bridge) ? buildCardsModel(bridge) : null;
  const {
    isPemain = false,
    isCoach = false,
    isGuru = false,
    coachLevels = [],
    allowedGenders = ['Putra', 'Putri'],
    scoped,
    st,
    catOptions = [],
    schools = [],
    gradeOptions = [],
    gradeAllLabel = 'All',
    filteredPlayers = [],
    classButtons = {},
    yearSelectHtml = '',
  } = model || {};

  // Apply search filter
  const searchedPlayers = !isPemain && searchTerm
    ? filteredPlayers.filter(p => (p.nama || '').toLowerCase().includes(searchTerm.toLowerCase()))
    : filteredPlayers;

  // Filter by grade kelas button
  const gradeFilteredPlayers = isPemain || !st || st.kelas === 'all' || !st.kelas
    ? searchedPlayers
    : searchedPlayers.filter(p => {
        const kelasUpper = (p.kelas || '').toUpperCase();
        const target_upper = st.kelas.toUpperCase();
        if (target_upper === 'ALL' || target_upper === 'ALL GRADES' || target_upper === 'ALL GRADE / SEM') return true;
        if (target_upper === 'ALL AGES (U12–U18)' || (window.KU_AGES && window.KU_AGES.includes(st.kelas))) {
          return (window.matchGradeFilter || (() => true))(p.kelas, st.kelas);
        }
        return kelasUpper.includes(target_upper) || ((window.matchGradeFilter || (() => true))(p.kelas, st.kelas));
      });

  // Trigger chart redraw on version, search, or profile switch change
  useEffect(() => {
    if (!bridge || !target) return;

    const timeoutId = setTimeout(() => {
      if (typeof bridge.drawCardCharts === 'function') {
        bridge.drawCardCharts();
      }
    }, 50);

    return () => clearTimeout(timeoutId);
  }, [version, bridge, target, searchTerm, activePemainId]);

  if (!target || !bridge) return null;

  const selectedPemainId = (isPemain && gradeFilteredPlayers.length > 1)
    ? (gradeFilteredPlayers.some(p => p.id === activePemainId) ? activePemainId : gradeFilteredPlayers[0].id)
    : '';
  const displayedPlayers = (isPemain && gradeFilteredPlayers.length > 1)
    ? gradeFilteredPlayers.filter(p => p.id === selectedPemainId)
    : gradeFilteredPlayers;

  // Determine if we need to hide the filter UI (loading state)
  const needsSelection = !scoped && !isCoach && !isGuru && st.cat === 'none' && st.school === 'all' && st.kelas === 'all';

  const handleCatChange = (v) => {
    bridge.setState({ cat: v, school: 'all', kelas: 'all' });
  };

  const handleSchoolChange = (s) => {
    bridge.setState({ school: s });
  };

  const handleAgeChange = (a) => {
    bridge.setState({ kelas: a });
  };

  const handleGenderChange = (g) => {
    bridge.setState({ gender: g });
  };

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
  };

  const handleClassBtnClick = (g, btn) => {
    bridge.setState({ kelas: g });
    // Update active class on button
    setTimeout(() => {
      const activeBtn = document.querySelector(`.filter-btn[data-kelas="${g}"]`);
      if (activeBtn) {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        activeBtn.classList.add('active');
      }
    }, 0);
  };

  return createPortal(
    <>
      <div className="accent-line"></div>

      {/* Cards Filter Bar */}
      {(!isPemain || yearSelectHtml) && (
        <div className="cards-controls">
          {yearSelectHtml && <span dangerouslySetInnerHTML={{ __html: yearSelectHtml }} />}

          {!isPemain && !scoped && (!(isCoach || isGuru) || coachLevels.length > 1) && (
            <select className="cat-sel" value={st.cat} onChange={e => handleCatChange(e.target.value)}>
              {!(isCoach || isGuru) && <option value="none">— Select Level —</option>}
              <option value="all">🌐 All Levels</option>
              {catOptions.map(c => (
                <option key={c.val} value={c.val}>{c.label}</option>
              ))}
            </select>
          )}

          {!isPemain && !scoped && (
            <select
              className="cat-age-sel"
              style={{ borderColor: 'rgba(245,197,24,0.35)', color: '#FAF0E6' }}
              value={st.school}
              onChange={e => handleSchoolChange(e.target.value)}
            >
              {(!(isCoach || isGuru) || schools.length > 1) && <option value="all">🏫 All Tim</option>}
              {schools.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          )}

          {!isPemain && (
            <select className="cat-age-sel" value={st.kelas} onChange={e => handleAgeChange(e.target.value)}>
              <option value="all">{gradeAllLabel}</option>
              {gradeOptions.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          )}

          {!isPemain && !scoped && ((isCoach || isGuru) ? allowedGenders.length > 1 : (st.cat !== 'none' || st.school !== 'all')) && (
            <div className="cat-sub-group">
              <button className={`cat-sub-btn ${st.gender === 'all' ? 'active' : ''}`} onClick={() => handleGenderChange('all')}>All</button>
              {allowedGenders.includes('Putra') && (
                <button className={`cat-sub-btn ${st.gender === 'Putra' ? 'active' : ''}`} onClick={() => handleGenderChange('Putra')}>Boys</button>
              )}
              {allowedGenders.includes('Putri') && (
                <button className={`cat-sub-btn ${st.gender === 'Putri' ? 'active' : ''}`} onClick={() => handleGenderChange('Putri')}>Girls</button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Search Box */}
      {!isPemain && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 16 }}>
          <input
            type="text"
            className="search-box"
            placeholder="Search player name..."
            value={searchTerm}
            onChange={handleSearchChange}
          />
          {searchTerm && (
            <button className="btn-ghost" style={{ fontSize: '.75rem', padding: '6px 12px' }} onClick={() => setSearchTerm('')}>
              Clear
            </button>
          )}
        </div>
      )}

      {/* Grade/Kelas Buttons */}
      {!isPemain && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          <button className={`filter-btn ${st.kelas === 'all' ? 'active' : ''}`} data-kelas="all" onClick={e => { bridge.setState({ kelas: 'all' }); }}>
            <span className="grade-label">All</span>
          </button>
          {Object.entries(classButtons).map(([grade, { count }]) => (
            <button
              key={grade}
              className={`filter-btn ${st.kelas === grade ? 'active' : ''}`}
              data-kelas={grade}
              onClick={e => handleClassBtnClick(grade, e.currentTarget)}
            >
              <span className="grade-label">{grade}</span>
              <span style={{ fontSize: '10px', marginLeft: 6, opacity: 0.7 }}>{count}</span>
            </button>
          ))}
        </div>
      )}

      {/* School / Club Switcher for multi-profile players */}
      {isPemain && gradeFilteredPlayers.length > 1 && (
        <div className="cat-sub-group" style={{ marginBottom: 14, display: 'inline-flex', flexWrap: 'wrap', gap: 6 }}>
          {gradeFilteredPlayers.map(prof => {
            const isClub = String(prof.team || '').toUpperCase() === 'KU';
            const icon = isClub ? '🏀' : '🏫';
            const label = `${icon} ${prof.school_name || prof.team} (${prof.team}${prof.kelas ? ` · ${prof.kelas}` : ''})`;
            const active = prof.id === selectedPemainId;
            return (
              <button
                key={prof.id}
                type="button"
                className={`cat-sub-btn ${active ? 'active' : ''}`}
                onClick={() => setActivePemainId(prof.id)}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {/* Player Grid */}
      <div id="playerGrid" className="cards-grid">
        {needsSelection ? (
          <div className="cards-empty">
            Please select a Level or Tim filter above to view player cards.
          </div>
        ) : displayedPlayers.length === 0 ? (
          <div className="cards-empty">
            No players found for this filter.
          </div>
        ) : (
          displayedPlayers.map((p, idx) => {
            // === Helper functions from cards.js (global window.*) ===
            const gCls = window.gradeClass ? window.gradeClass(p.kelas) : 'gOther';
            const initials = (p.nama || '?').slice(0, 2).toUpperCase();
            const canvasId = 'prc_' + p.id;

            const months = Array.isArray(p.months) ? p.months : [];
            const toNum = (v) => {
              if (v === '' || v === undefined || v === null) return null;
              const n = Number(v);
              return Number.isFinite(n) ? n : null;
            };
            const avgOf = (arr, decimals = 0) => {
              if (!arr.length) return 0;
              const res = arr.reduce((a, b) => a + b, 0) / arr.length;
              if (!Number.isFinite(res)) return 0;
              return decimals ? +res.toFixed(decimals) : Math.round(res);
            };

            const attVals = months.map(m => toNum(m.att)).filter(v => v !== null);
            const attAvg = avgOf(attVals);

            const s2vals = months.map(m => toNum(m.shoot2)).filter(v => v !== null && v > 0);
            const s3vals = months.map(m => toNum(m.shoot3)).filter(v => v !== null && v > 0);
            const ftvals = months.map(m => toNum(m.shootFT)).filter(v => v !== null && v > 0);
            const s2avg = avgOf(s2vals);
            const s3avg = avgOf(s3vals);
            const ftavg = avgOf(ftvals);
            const shootParts = [s2avg, s3avg, ftavg].filter(v => v > 0);
            const shootAvg = shootParts.length ? Math.round(shootParts.reduce((a, b) => a + b, 0) / shootParts.length) : 0;

            const kpiProf = typeof window !== 'undefined' && typeof window.resolveKpiProfile === 'function'
              ? window.resolveKpiProfile(p)
              : null;
            const enabledKpiIds = kpiProf?.config?.tests
              ? kpiProf.config.tests.filter(t => t.enabled).map(t => t.id)
              : ['beep_test', 'illinois'];

            const getPhysVal = (m, id) => {
              if (!m) return null;
              if (id === 'beep_test') return toNum(m.beep);
              if (id === 'illinois') return toNum(m.illinois);
              return toNum(m.customTests?.[id]);
            };

            const endTestId = enabledKpiIds.includes('yoyo_test') && !enabledKpiIds.includes('beep_test')
              ? 'yoyo_test'
              : 'beep_test';
            const agilTestId = enabledKpiIds.includes('t_test') && !enabledKpiIds.includes('illinois')
              ? 't_test'
              : enabledKpiIds.includes('lane_agility') && !enabledKpiIds.includes('illinois')
                ? 'lane_agility'
                : 'illinois';
            const speedTestId = enabledKpiIds.includes('sprint_10m')
              ? 'sprint_10m'
              : enabledKpiIds.includes('sprint_20m')
                ? 'sprint_20m'
                : null;
            const expTestId = enabledKpiIds.includes('standing_vertical')
              ? 'standing_vertical'
              : enabledKpiIds.includes('standing_broad')
                ? 'standing_broad'
                : null;

            const endVals = months.map(m => getPhysVal(m, endTestId)).filter(v => v !== null && v > 0);
            const endLast = avgOf(endVals, 1);

            const vo2vals = months.map(m => {
              const direct = toNum(m.vo2);
              if (direct !== null && direct > 15) return direct;
              if (endTestId === 'yoyo_test') {
                const yy = getPhysVal(m, 'yoyo_test');
                if (yy !== null && yy > 0) {
                  const estDist = Math.max(160, (yy - 10) * 200);
                  return Math.min(65, Math.max(36.4, estDist * 0.0084 + 36.4));
                }
              }
              return null;
            }).filter(v => v !== null && v > 15);
            const vo2 = avgOf(vo2vals, 1);

            const agilMin = agilTestId === 'illinois' ? 5 : 3;
            const agilVals = months.map(m => getPhysVal(m, agilTestId)).filter(v => v !== null && v > agilMin);
            const agilLast = avgOf(agilVals, 1);

            const speedVals = speedTestId ? months.map(m => getPhysVal(m, speedTestId)).filter(v => v !== null && v > 0.5) : [];
            const speedLast = avgOf(speedVals, 2);

            const expVals = expTestId ? months.map(m => getPhysVal(m, expTestId)).filter(v => v !== null && v > 5) : [];
            const expLast = avgOf(expVals, 1);

            const attMonths = sortMonths(months.filter(m => m.att !== '' && m.att !== undefined && m.att !== null));
            const shootMonths = sortMonths(months.filter(m => m.shoot2 !== '' || m.shoot3 !== '' || m.shootFT !== ''));
            const physMonths = sortMonths(months.filter(m =>
              getPhysVal(m, endTestId) !== null ||
              (m.vo2 !== '' && m.vo2 !== undefined && m.vo2 !== null) ||
              getPhysVal(m, agilTestId) !== null ||
              (speedTestId && getPhysVal(m, speedTestId) !== null) ||
              (expTestId && getPhysVal(m, expTestId) !== null)
            ));

            const canEditCard = sessionStorage.getItem('mo_role') === 'admin' || sessionStorage.getItem('mo_role') === 'pelatih';
            const perfLbl = window.perfLabel || ((v, type) => ['—', 'tag-x']);
            const deltaBadge = (list, getter, unit, lowerIsBetter = false, decimals = 0) => (
              <span
                dangerouslySetInnerHTML={{
                  __html: (window.momDeltaBadge || (() => ''))(list, getter, unit, lowerIsBetter, decimals),
                }}
              />
            );
            const pillDelta = (list, idx, getter, unit = '', lowerIsBetter = false, decimals = 0, onSolidBg = false) => {
              const curr = getter(list[idx]);
              if (curr === null || curr === undefined || Number.isNaN(curr)) return null;
              let prev = null;
              for (let j = idx - 1; j >= 0; j--) {
                const pv = getter(list[j]);
                if (pv !== null && pv !== undefined && !Number.isNaN(pv)) { prev = pv; break; }
              }
              if (prev === null) return null;
              const rawDiff = curr - prev;
              const diff = decimals ? +rawDiff.toFixed(decimals) : Math.round(rawDiff);
              if (diff === 0) {
                return <span style={{ fontSize: '7.5px', color: onSolidBg ? 'rgba(255,255,255,0.85)' : '#D4B4B9', marginLeft: onSolidBg ? 0 : '3px', fontWeight: 600 }}>•0{unit}</span>;
              }
              const improved = lowerIsBetter ? diff < 0 : diff > 0;
              const col = onSolidBg ? 'rgba(255,255,255,0.95)' : (improved ? '#2ECC71' : '#E8445A');
              const arrow = improved ? '↑' : '↓';
              const sign = diff > 0 ? '+' : '';
              return <span style={{ fontSize: '7.5px', color: col, marginLeft: onSolidBg ? 0 : '3px', fontWeight: 700 }}>{arrow}{sign}{diff}{unit}</span>;
            };
            const [aL, aC] = perfLbl(attAvg, 'att');
            const [sL, sC] = perfLbl(shootAvg, 'shoot');
            const [vL, vC] = perfLbl(vo2, 'vo2');

            // Calculate score for player using window.totals if available
            const s = window.totals ? window.totals(p) : { total: 0, att: 0, shoot: 0, phys: 0, scrim: 0, rubric: 0 };

            const absentCount = attVals.filter(v => v < 30).length;

            return (
              <div
                key={p.id}
                id={`card-${p.id}`}
                className={`pcard ${gCls}`}
                style={{ animationDelay: `${(idx) * 0.04}s` }}
              >
                {/* Card Header */}
                <div className="pcard-head">
                  <div className="pavatar">{initials}</div>
                  <div className="pcard-info">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                      <div className="player-name" title={p.nama}>{p.nama}</div>
                      {canEditCard && (
                        <button
                          className="btn-edit-name"
                          title="Edit Player Info & Coach Note"
                          onClick={() => window.openEditCardModal && window.openEditCardModal(p.id)}
                          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: '#9FB4DC', borderRadius: '5px', padding: '2px 6px', fontSize: '.65rem', cursor: 'pointer', flexShrink: 0, lineHeight: '1.2' }}
                        >
                          ✎
                        </button>
                      )}
                    </div>
                    <div className="player-meta" title={`${p.kelas} • ${p.gender === 'Putri' ? 'Girls' : 'Boys'}${p.school_name ? ' • ' + p.school_name : ''}`}>
                      {p.kelas} {' · '} {p.gender === 'Putri' ? 'Girls' : 'Boys'}{p.school_name ? ` · ${p.school_name}` : ''}
                    </div>
                  </div>
                  <div className="status-dot" style={{ background: attAvg >= 70 ? '#2ECC71' : attAvg >= 50 ? '#E8B800' : '#E8445A', boxShadow: `0 0 8px ${attAvg >= 70 ? '#2ECC71' : attAvg >= 50 ? '#E8B800' : '#E8445A'}55` }}></div>
                </div>

                {/* Card Body */}
                <div className="pcard-body">
                  <div className="pstat-section" style={{ marginTop: '2px' }}>Monthly Attendance</div>

                  <div className="att-months">
                    {attMonths.length ? attMonths.map((m, mIdx) => {
                      const v = +m.att;
                      const bg = window.attColor ? window.attColor(v) : v >= 80 ? 'rgba(46,204,113,0.75)' : v >= 60 ? 'rgba(245,197,24,0.75)' : v >= 30 ? 'rgba(232,68,90,0.65)' : 'rgba(80,80,100,0.4)';
                      const yr = m.year || new Date().getFullYear();
                      const yrShort = "'" + String(yr).slice(2);
                      const attD = pillDelta(attMonths, mIdx, x => x.att !== '' ? +x.att : null, '%', false, 0, true);
                      return (
                        <div className="att-pill" key={m.label} style={{ background: bg, color: '#fff' }} title={`${m.label} ${yr} · ${m.att}%`}>
                          <div style={{ fontSize: '7.5px', opacity: 0.8, marginBottom: '1px', lineHeight: '1.2' }}>
                            {m.label.slice(0, 3)}<span style={{ fontSize: '6.5px', opacity: 0.7 }}> {yrShort}</span>
                          </div>
                          <div style={{ fontSize: '12px', lineHeight: 1 }}>{m.att}%</div>
                          {attD && <div style={{ lineHeight: 1.1, marginTop: '2px' }}>{attD}</div>}
                        </div>
                      );
                    }) :
                      <div style={{ fontSize: '11px', color: '#EAD7CE', padding: '8px 0', letterSpacing: '1px' }}>No data yet</div>
                    }
                  </div>

                  <div className="stat-row">
                    <div className="stat-label">Avg Attendance</div>
                    <div className="stat-bar-wrap">
                      <div className="bar-bg"><div className="bar-fill" style={{ width: `${attAvg}%`, background: window.colorBar(attAvg, 80, 60) }}></div></div>
                      <div className="stat-val" style={{ color: window.colorBar(attAvg, 80, 60) }}>
                        {attAvg ? `${attAvg}%` : '—'}
                        <span
                          dangerouslySetInnerHTML={{
                            __html: (window.momDeltaBadge || (() => ''))(attMonths, m => m.att !== '' ? +m.att : null, '%', false, 0),
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="card-divider"></div>

                  <div className="pstat-section">Shooting Test</div>

                  <div className="att-months" style={{ marginBottom: '6px' }}>
                    {shootMonths.length ? shootMonths.map((m, mIdx) => {
                      const s2 = m.shoot2 !== '' ? m.shoot2 + '%' : '—';
                      const s3 = m.shoot3 !== '' ? m.shoot3 + '%' : '—';
                      const ft = m.shootFT !== '' ? m.shootFT + '%' : '—';
                      return (
                        <div className="shoot-pill" key={m.label}>
                          <div className="shoot-pill-month">{m.label.slice(0, 3)}</div>
                          <div className="shoot-pill-row"><span className="spl">2PT</span><span className="spv" style={{ color: window.colorBar(+m.shoot2 || 0, 60, 45) }}>{s2}{pillDelta(shootMonths, mIdx, x => (x.shoot2 !== '' && +x.shoot2 > 0) ? +x.shoot2 : null, '%', false, 0)}</span></div>
                          <div className="shoot-pill-row"><span className="spl">3PT</span><span className="spv" style={{ color: window.colorBar(+m.shoot3 || 0, 40, 30) }}>{s3}{pillDelta(shootMonths, mIdx, x => (x.shoot3 !== '' && +x.shoot3 > 0) ? +x.shoot3 : null, '%', false, 0)}</span></div>
                          <div className="shoot-pill-row"><span className="spl">FT</span><span className="spv" style={{ color: window.colorBar(+m.shootFT || 0, 80, 60) }}>{ft}{pillDelta(shootMonths, mIdx, x => (x.shootFT !== '' && +x.shootFT > 0) ? +x.shootFT : null, '%', false, 0)}</span></div>
                        </div>
                      );
                    }) :
                      <div style={{ fontSize: '11px', color: '#EAD7CE', padding: '8px 0', letterSpacing: '1px' }}>No data yet</div>
                    }
                  </div>

                  {[
                    ['2PT avg', s2avg, 60, 45, m => (m.shoot2 !== '' && +m.shoot2 > 0) ? +m.shoot2 : null],
                    ['3PT avg', s3avg, 40, 30, m => (m.shoot3 !== '' && +m.shoot3 > 0) ? +m.shoot3 : null],
                    ['FT avg', ftavg, 80, 60, m => (m.shootFT !== '' && +m.shootFT > 0) ? +m.shootFT : null],
                  ].map(([label, val, hi, mid, getter]) => (
                    <div className="stat-row" key={label}>
                      <div className="stat-label">{label}</div>
                      <div className="stat-bar-wrap">
                        <div className="bar-bg"><div className="bar-fill" style={{ width: `${val}%`, background: window.colorBar(val, hi, mid) }}></div></div>
                        <div className="stat-val" style={{ color: window.statColor(val, hi, mid), whiteSpace: 'nowrap' }}>
                          {val ? val + '%' : '—'}
                          {deltaBadge(shootMonths, getter, '%', false, 0)}
                        </div>
                      </div>
                    </div>
                  ))}

                  <div className="card-divider"></div>

                  <div className="pstat-section">Physical Test</div>

                  <div className="att-months" style={{ marginBottom: '6px' }}>
                    {physMonths.length ? physMonths.map((m, mIdx) => {
                      const ev = getPhysVal(m, endTestId);
                      const av = getPhysVal(m, agilTestId);
                      const mv2 = toNum(m.vo2) ?? (endTestId === 'yoyo_test' && ev ? Math.min(65, Math.max(36.4, Math.max(160, (ev - 10) * 200) * 0.0084 + 36.4)) : null);
                      const endHi = endTestId === 'yoyo_test' ? 18 : 10;
                      const endMid = endTestId === 'yoyo_test' ? 15 : 8;
                      const agilBase = agilTestId === 'illinois' ? 25 : 16;
                      const agilHi = agilTestId === 'illinois' ? 8 : 5;
                      const agilMid = agilTestId === 'illinois' ? 4 : 3;
                      return (
                        <div className="shoot-pill" key={m.label}>
                          <div className="shoot-pill-month">{m.label.slice(0, 3)}</div>
                          <div className="shoot-pill-row"><span className="spl">End</span><span className="spv" style={{ color: ev !== null ? window.colorBar(ev, endHi, endMid) : '#D4B4B9' }}>{ev !== null ? 'Lvl ' + ev : '—'}{pillDelta(physMonths, mIdx, x => getPhysVal(x, endTestId), '', false, 1)}</span></div>
                          <div className="shoot-pill-row"><span className="spl">VO2</span><span className="spv" style={{ color: mv2 !== null ? window.colorBar(mv2, 55, 40) : '#D4B4B9' }}>{mv2 !== null ? mv2.toFixed(1) : '—'}{pillDelta(physMonths, mIdx, x => toNum(x.vo2), '', false, 1)}</span></div>
                          <div className="shoot-pill-row"><span className="spl">Agil</span><span className="spv" style={{ color: av !== null ? window.colorBar(agilBase - av, agilHi, agilMid) : '#D4B4B9' }}>{av !== null ? av.toFixed(1) + 's' : '—'}{pillDelta(physMonths, mIdx, x => getPhysVal(x, agilTestId), 's', true, 1)}</span></div>
                          {speedTestId && (() => {
                            const sv = getPhysVal(m, speedTestId);
                            return <div className="shoot-pill-row"><span className="spl">Spd</span><span className="spv" style={{ color: sv !== null ? window.colorBar(6 - sv, 2.5, 1.5) : '#D4B4B9' }}>{sv !== null ? sv.toFixed(2) + 's' : '—'}</span></div>;
                          })()}
                          {expTestId && (() => {
                            const xv = getPhysVal(m, expTestId);
                            const xHi = expTestId === 'standing_vertical' ? 55 : 220;
                            const xMid = expTestId === 'standing_vertical' ? 40 : 185;
                            return <div className="shoot-pill-row"><span className="spl">Pow</span><span className="spv" style={{ color: xv !== null ? window.colorBar(xv, xHi, xMid) : '#D4B4B9' }}>{xv !== null ? xv + 'cm' : '—'}</span></div>;
                          })()}
                        </div>
                      );
                    }) :
                      <div style={{ fontSize: '11px', color: '#EAD7CE', padding: '8px 0', letterSpacing: '1px' }}>No data yet</div>
                    }
                  </div>

                  {(() => {
                    const endHi = endTestId === 'yoyo_test' ? 18 : 10;
                    const endMid = endTestId === 'yoyo_test' ? 15 : 8;
                    const endMax = endTestId === 'yoyo_test' ? 22 : 16;
                    return (
                      <div className="stat-row">
                        <div className="stat-label">Endurance</div>
                        <div className="stat-bar-wrap">
                          <div className="bar-bg"><div className="bar-fill" style={{ width: `${endLast > 0 ? Math.min(endLast / endMax * 100, 100) : 0}%`, background: endLast > 0 ? window.colorBar(endLast, endHi, endMid) : '#333' }}></div></div>
                          <div className="stat-val" style={{ color: endLast > 0 ? window.statColor(endLast, endHi, endMid) : '#D4B4B9', whiteSpace: 'nowrap' }}>
                            {endLast > 0 ? 'Lvl ' + endLast : '—'}
                            {deltaBadge(physMonths, m => getPhysVal(m, endTestId), '', false, 1)}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="stat-row">
                    <div className="stat-label">VO2max</div>
                    <div className="stat-bar-wrap">
                      <div className="bar-bg"><div className="bar-fill" style={{ width: Math.min(vo2 / 65 * 100, 100) + '%', background: window.colorBar(vo2, 55, 40) }}></div></div>
                      <div className="stat-val" style={{ color: window.statColor(vo2, 55, 40), whiteSpace: 'nowrap' }}>
                        {vo2 > 15 ? vo2.toFixed(1) : '—'}
                        {deltaBadge(physMonths, m => (m.vo2 !== '' && m.vo2 !== undefined && m.vo2 !== null && +m.vo2 > 15) ? +m.vo2 : null, '', false, 1)}
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const agilBase = agilTestId === 'illinois' ? 25 : 16;
                    const agilSpan = agilTestId === 'illinois' ? 12 : 8;
                    const agilHi = agilTestId === 'illinois' ? 8 : 5;
                    const agilMid = agilTestId === 'illinois' ? 4 : 3;
                    return (
                      <div className="stat-row" style={{ marginBottom: speedTestId || expTestId ? undefined : '4px' }}>
                        <div className="stat-label">Agility</div>
                        <div className="stat-bar-wrap">
                          <div className="bar-bg"><div className="bar-fill" style={{ width: `${agilLast > agilMin ? Math.max(0, Math.min((agilBase - agilLast) / agilSpan * 100, 100)) : 0}%`, background: agilLast > agilMin ? window.colorBar(agilBase - agilLast, agilHi, agilMid) : '#333' }}></div></div>
                          <div className="stat-val" style={{ color: agilLast > agilMin ? window.statColor(agilBase - agilLast, agilHi, agilMid) : '#D4B4B9', whiteSpace: 'nowrap' }}>
                            {agilLast > agilMin ? agilLast.toFixed(1) + 's' : '—'}
                            {deltaBadge(physMonths, m => getPhysVal(m, agilTestId), 's', true, 1)}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {speedTestId && (() => {
                    const sBase = speedTestId === 'sprint_10m' ? 2.8 : 4.6;
                    const sSpan = speedTestId === 'sprint_10m' ? 1.3 : 1.8;
                    const sHi = speedTestId === 'sprint_10m' ? 0.9 : 1.2;
                    const sMid = speedTestId === 'sprint_10m' ? 0.5 : 0.7;
                    return (
                      <div className="stat-row" style={{ marginBottom: expTestId ? undefined : '4px' }}>
                        <div className="stat-label">Speed</div>
                        <div className="stat-bar-wrap">
                          <div className="bar-bg"><div className="bar-fill" style={{ width: `${speedLast > 0 ? Math.max(0, Math.min((sBase - speedLast) / sSpan * 100, 100)) : 0}%`, background: speedLast > 0 ? window.colorBar(sBase - speedLast, sHi, sMid) : '#333' }}></div></div>
                          <div className="stat-val" style={{ color: speedLast > 0 ? window.statColor(sBase - speedLast, sHi, sMid) : '#D4B4B9', whiteSpace: 'nowrap' }}>
                            {speedLast > 0 ? speedLast.toFixed(2) + 's' : '—'}
                            {deltaBadge(physMonths, m => getPhysVal(m, speedTestId), 's', true, 2)}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {expTestId && (() => {
                    const xHi = expTestId === 'standing_vertical' ? 55 : 220;
                    const xMid = expTestId === 'standing_vertical' ? 40 : 185;
                    const xMax = expTestId === 'standing_vertical' ? 80 : 280;
                    return (
                      <div className="stat-row" style={{ marginBottom: '4px' }}>
                        <div className="stat-label">Explosive</div>
                        <div className="stat-bar-wrap">
                          <div className="bar-bg"><div className="bar-fill" style={{ width: `${expLast > 0 ? Math.min(expLast / xMax * 100, 100) : 0}%`, background: expLast > 0 ? window.colorBar(expLast, xHi, xMid) : '#333' }}></div></div>
                          <div className="stat-val" style={{ color: expLast > 0 ? window.statColor(expLast, xHi, xMid) : '#D4B4B9', whiteSpace: 'nowrap' }}>
                            {expLast > 0 ? expLast + ' cm' : '—'}
                            {deltaBadge(physMonths, m => getPhysVal(m, expTestId), 'cm', false, 1)}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Chart Canvas */}
                <div className="pcard-chart">
                  <div className="radar-wrap"><canvas id={canvasId}></canvas></div>
                </div>

                {/* Tags */}
                <div className="ptags">
                  <span className={`ptag ${aC}`}>Att: {aL}</span>
                  <span className={`ptag ${sC}`}>Shoot: {sL}</span>
                  <span className={`ptag ${vC}`}>VO2: {vL}</span>
                  {p.inRoster && <span className="ptag tag-a">★ Roster</span>}
                  {absentCount >= 3 && <span className="ptag tag-c">⚠ Frequent Absences</span>}
                </div>

                {/* Footer */}
                <div className="pcard-footer" style={{ alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  {p.coach_note ? (
                    <div style={{ flex: 1, minWidth: '150px', padding: '7px 10px', borderRadius: '7px', background: 'rgba(245,197,24,0.08)', border: '1px solid rgba(245,197,24,0.24)' }}>
                      <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontSize: '.58rem', fontWeight: 700, letterSpacing: '1.8px', color: '#F5C518', textTransform: 'uppercase', marginBottom: '2px' }}>
                        Coach Note
                      </div>
                      <div style={{ fontSize: '.72rem', color: '#FAF0E6', lineHeight: 1.4, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        {p.coach_note}
                      </div>
                    </div>
                  ) : <div></div>}

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flexShrink: 0 }}>
                    <button
                      type="button"
                      className="btn-download-card"
                      style={{ flexShrink: 0, borderColor: 'rgba(245,197,24,0.45)', color: '#F5C518' }}
                      onClick={(e) => {
                        e.preventDefault();
                        setNotesTargetPlayer(p);
                      }}
                    >
                      📝 Notes & Targets
                    </button>

                    <button
                      className="btn-download-card"
                      style={{ flexShrink: 0 }}
                      data-pid={p.id}
                      data-pname={p.nama}
                      onClick={(e) => {
                        e.preventDefault();
                        window.downloadCard && window.downloadCard(p.id, p.nama);
                      }}
                    >
                      <svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                      Download Card
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {notesTargetPlayer && (
        <PlayerNotesTargetsModal
          player={notesTargetPlayer}
          onClose={() => setNotesTargetPlayer(null)}
        />
      )}
    </>,
    target
  );
}