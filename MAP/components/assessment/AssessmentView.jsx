'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { KPI_TEST_CATALOG } from '@/lib/kpi-engine';

// View Assessment dipindahkan dari public/js/features/assessment.js + app/body_markup.html.
// Data & mutasi tetap di assessment.js lewat window.__mapAssessmentBridge; komponen ini
// hanya mengurus UI/state tampilan dan menempel ke #view-assessment via portal.

const F = "'Barlow Condensed',sans-serif";
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const CATEGORY_PILLS = [
  { id: 'all', label: 'All' },
  { id: 'shooting', label: '🎯 Shooting' },
  { id: 'endurance', label: '🫀 Endurance' },
  { id: 'agility', label: '⚡ Agility' },
  { id: 'speed', label: '💨 Speed' },
  { id: 'explosive', label: '💥 Explosive' },
];

const EMPTY_DRAFT = { s2m: '', s2a: '', s3m: '', s3a: '', ftm: '', fta: '', beep: '', shuttle: '', ill: '', customTests: {} };

const monthToDraft = (m, kpiAtt) => m ? {
  s2m: String(m.shoot2Made ?? ''),
  s2a: String(m.shoot2Att || kpiAtt?.s2a || ''),
  s3m: String(m.shoot3Made ?? ''),
  s3a: String(m.shoot3Att || kpiAtt?.s3a || ''),
  ftm: String(m.ftMade ?? ''),
  fta: String(m.ftAtt || kpiAtt?.fta || ''),
  beep: String(m.beep ?? ''),
  shuttle: String(m.shuttle ?? ''),
  ill: String(m.illinois ?? ''),
  customTests: (m.customTests && typeof m.customTests === 'object' && !Array.isArray(m.customTests)) ? { ...m.customTests } : {},
} : {
  ...EMPTY_DRAFT,
  s2a: String(kpiAtt?.s2a ?? ''),
  s3a: String(kpiAtt?.s3a ?? ''),
  fta: String(kpiAtt?.fta ?? ''),
  customTests: {},
};

const getKpiAttDefaults = (p) => {
  if (typeof window === 'undefined' || typeof window.resolveKpiProfile !== 'function' || !p) return null;
  const prof = window.resolveKpiProfile(p);
  const tests = prof?.config?.tests;
  if (!Array.isArray(tests)) return null;
  const pick = (id) => {
    const t = tests.find(x => x.id === id);
    return t && t.enabled && +t.attempts > 0 ? String(t.attempts) : '';
  };
  return { s2a: pick('shoot_2pt'), s3a: pick('shoot_3pt'), fta: pick('shoot_ft') };
};

// Pembagian aman: att kosong/0 -> pakai nilai tersimpan saat input masih kosong,
// selain itu '—'. Tidak pernah menghasilkan NaN/Infinity.
const pctLabel = (made, att, stored) => {
  const a = +att || 0;
  if (a > 0) return Math.round(((+made || 0) / a) * 100) + '%';
  const noInput = String(made ?? '').trim() === '' && String(att ?? '').trim() === '';
  return noInput && stored ? String(stored) + '%' : '—';
};

const readRole = () => {
  if (typeof window === 'undefined') return 'admin';
  return sessionStorage.getItem('mo_role') || 'admin';
};

export default function AssessmentView() {
  const [target, setTarget] = useState(null);
  const [bridge, setBridge] = useState(null);
  const [version, setVersion] = useState(0);
  const [role, setRole] = useState(readRole);

  const [cat, setCat] = useState('none');
  const [gender, setGender] = useState('Putra');
  const [age, setAge] = useState('all');
  const [school, setSchool] = useState('all');
  const [year, setYear] = useState(0);
  const [month, setMonth] = useState(null);
  const [activeCategory, setActiveCategory] = useState('all');
  const [draftState, setDraftState] = useState({ key: '', drafts: {} });
  const [saveInfo, setSaveInfo] = useState({ text: '', tone: '' });

  // Draft terikat ke konteks tabel: otomatis dianggap kosong saat tim/filter/bulan berubah.
  const ctxKey = [cat, gender, age, school, year, month].join('|');
  const drafts = draftState.key === ctxKey ? draftState.drafts : {};

  const catBarRef = useRef(null);
  const latestRef = useRef({});
  const commitRef = useRef(null);
  const autoTimer = useRef(null);
  const infoTimer = useRef(null);

  const applyTeamRef = useRef(teamKey => {
    if (!teamKey) return;
    const firstTeam = String(teamKey).split(',')[0].trim();
    const parts = firstTeam.split('-');
    setCat(parts[0]);
    setGender(parts[1] || 'Putra');
    setMonth(null);
  });
  const saveAllRef = useRef(null);

  // Tunggu container #view-assessment dan bridge dari assessment.js siap.
  useEffect(() => {
    let raf;
    let tries = 0;
    const tick = () => {
      const el = document.getElementById('view-assessment');
      const b = window.__mapAssessmentBridge;
      if (el) setTarget(prev => prev || el);
      if (b) setBridge(prev => prev || b);
      tries += 1;
      if ((!el || !b) && tries < 600) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  // Tahun mengikuti season aktif dari dropdown kiri / #season-selector.
  useEffect(() => {
    const sel = document.querySelector('#season-selector option:checked')
      || document.querySelector('#asmt-cat-bar select option:checked');
    const parsed = sel ? parseInt((sel.textContent || '').trim(), 10) : NaN;
    setYear(Number.isFinite(parsed) && parsed > 2000 ? parsed : new Date().getFullYear());
  }, [version]);

  // Pemanggil lama (sync.js, nav.js) tetap lewat shim di assessment.js.
  useEffect(() => {
    const refresh = () => {
      setVersion(v => v + 1);
      setRole(readRole());
    };
    window.__mapAssessmentRefresh = refresh;
    window.addEventListener('map:kpi-loaded', refresh);
    window.__mapAssessmentSetTeam = team => {
      if (typeof applyTeamRef.current === 'function') applyTeamRef.current(team);
    };
    window.__mapAssessmentChangeYear = d => setYear(y => y + d);
    window.__mapAssessmentSelectMonth = m => setMonth(m);
    window.__mapAssessmentSaveAll = () => {
      if (typeof saveAllRef.current === 'function') saveAllRef.current();
    };
    return () => {
      window.removeEventListener('map:kpi-loaded', refresh);
      if (window.__mapAssessmentRefresh === refresh) delete window.__mapAssessmentRefresh;
      delete window.__mapAssessmentSetTeam;
      delete window.__mapAssessmentChangeYear;
      delete window.__mapAssessmentSelectMonth;
      delete window.__mapAssessmentSaveAll;
    };
  }, []);

  useEffect(() => {
    latestRef.current = { bridge, role, cat, gender, age, school, year, month, drafts };
  });

  // Handler nama global yang dipanggil inline oleh renderCatFilterBar.
  useEffect(() => {
    window.onAsmCatChange = v => {
      setCat(v);
      setAge('all');
      setSchool('all');
      setMonth(null);
      if (v !== 'none' && bridge) {
        const t = bridge.getTeams().find(x => x.team === v && x.gender === gender);
        if (t) setGender(t.gender);
      }
    };
    window.onAsmGenderChange = g => {
      setGender(g);
      setMonth(null);
    };
    window.onAsmAgeChange = a => setAge(a);
    window.onAsmSchoolChange = s => setSchool(s || 'all');
    return () => {
      delete window.onAsmCatChange;
      delete window.onAsmGenderChange;
      delete window.onAsmAgeChange;
      delete window.onAsmSchoolChange;
    };
  }, [bridge, gender]);

  // Filter bar memakai helper lama; container dikelola React.
  useEffect(() => {
    if (!bridge || !catBarRef.current) return;
    const r = readRole();
    const myTim = sessionStorage.getItem('mo_tim') || '';
    const scoped = r === 'pelatih' && !!myTim;
    window.renderCatFilterBar({
      containerId: 'asmt-cat-bar',
      cat, gender, age, school,
      includePlaceholderCat: !scoped,
      includeAllCat: false,
      includeAllGender: false,
      showGradeFilter: true,
      scopedTeam: scoped ? myTim : '',
      onCatChange: 'onAsmCatChange',
      onGenderChange: 'onAsmGenderChange',
      onAgeChange: 'onAsmAgeChange',
      onSchoolChange: 'onAsmSchoolChange'
    });
  }, [bridge, target, cat, gender, age, school, version]);

  // Pelatih yang ter-scope langsung diarahkan ke timnya.
  useEffect(() => {
    if (!bridge) return;
    const r = readRole();
    if (r !== 'pelatih') return;
    const pending = window.__mapAssessmentPendingTeam;
    if (pending) {
      delete window.__mapAssessmentPendingTeam;
      applyTeamRef.current(pending);
      return;
    }
    const myTim = sessionStorage.getItem('mo_tim') || '';
    if (myTim) applyTeamRef.current(myTim);
  }, [bridge, version]);

  // Simpan draft: data & mutasi tetap di assessment.js.
  const commitSave = () => {
    const s = latestRef.current;
    if (!s.bridge || !s.month) return null;
    if ((s.role || readRole()) === 'pelatih') return null;
    const grp = s.bridge.teamPlayers(s.cat, s.gender, s.school, s.age) || [];
    if (!grp.length) return null;
    const entries = grp.map(p => ({
      id: p.id,
      draft: s.drafts[p.id] || monthToDraft(s.bridge.findMonth(p, s.month, s.year))
    }));
    return s.bridge.saveDrafts(entries, s.month, s.year);
  };

  useEffect(() => {
    commitRef.current = commitSave;
  });

  const scheduleAutoSave = () => {
    setSaveInfo({ text: '● Menyimpan...', tone: 'saving' });
    clearTimeout(autoTimer.current);
    autoTimer.current = setTimeout(() => {
      const res = commitRef.current && commitRef.current();
      if (!res) return;
      if (res.saved > 0) {
        setSaveInfo({ text: `✓ Tersimpan (${res.saved} pemain)`, tone: 'saved' });
        clearTimeout(infoTimer.current);
        infoTimer.current = setTimeout(() => setSaveInfo({ text: '', tone: '' }), 4000);
      } else {
        setSaveInfo({ text: '', tone: '' });
      }
    }, 1500);
  };

  const saveAll = () => {
    const s = latestRef.current;
    if (!s.month) { window.showToast('Pilih bulan dulu', 'err'); return; }
    if ((s.role || readRole()) === 'pelatih') { window.showToast('Pelatih tidak bisa menyimpan data', 'err'); return; }
    if (!s.bridge) return;
    const grp = s.bridge.teamPlayers(s.cat, s.gender, s.school, s.age) || [];
    if (!grp.length) { window.showToast('Tidak ada pemain', 'err'); return; }
    const entries = grp.map(p => ({
      id: p.id,
      draft: s.drafts[p.id] || monthToDraft(s.bridge.findMonth(p, s.month, s.year))
    }));
    const res = s.bridge.saveDrafts(entries, s.month, s.year);
    res.errors.forEach(e => window.showToast('⚠ ' + e.name + ': ' + e.message, 'err'));
    if (!res.saved) { window.showToast('Tidak ada data diisi — tidak ada yang disimpan', 'err'); return; }
    setVersion(v => v + 1);
    let msg = '✓ ' + res.saved + ' pemain disimpan';
    if (res.created) msg += ' (' + res.created + ' bulan baru dibuat)';
    window.showToast(msg);
  };

  useEffect(() => {
    saveAllRef.current = saveAll;
  });

  useEffect(() => () => {
    clearTimeout(autoTimer.current);
    clearTimeout(infoTimer.current);
  }, []);

  if (!target || !bridge) return null;

  const isAdmin = role === 'admin';
  const readOnly = role !== 'admin' && role !== 'pelatih';
  const canEdit = !readOnly;

  const group = bridge.teamPlayers(cat, gender, school, age) || [];
  const needsSelection = isAdmin && cat === 'none' && school === 'all' && age === 'all';
  const monthLabel = month ? `${month} ${year}` : '';
  const existCount = month ? group.filter(p => bridge.findMonth(p, month, year)).length : 0;

  const setField = (p, field, value) => {
    setDraftState(prev => {
      const baseDrafts = prev.key === ctxKey ? prev.drafts : {};
      const base = baseDrafts[p.id] || monthToDraft(bridge.findMonth(p, month, year), getKpiAttDefaults(p));
      return { key: ctxKey, drafts: { ...baseDrafts, [p.id]: { ...base, [field]: value } } };
    });
    if (canEdit) scheduleAutoSave();
  };

  const setCustomField = (p, testId, value) => {
    setDraftState(prev => {
      const baseDrafts = prev.key === ctxKey ? prev.drafts : {};
      const base = baseDrafts[p.id] || monthToDraft(bridge.findMonth(p, month, year), getKpiAttDefaults(p));
      const nextCustom = { ...(base.customTests || {}), [testId]: value };
      return { key: ctxKey, drafts: { ...baseDrafts, [p.id]: { ...base, customTests: nextCustom } } };
    });
    if (canEdit) scheduleAutoSave();
  };

  const activeKpiScope = cat !== 'none' && typeof window !== 'undefined' && typeof window.resolveKpiProfile === 'function'
    ? window.resolveKpiProfile({
        level: cat,
        gender,
        grade: cat === 'CLUB' && age !== 'all' ? age : '',
        organization: school !== 'all' ? school : '',
      })
    : null;
  const activeKpiTests = activeKpiScope?.config?.tests?.filter(t => t.enabled) || [];
  const hasKpi = Boolean(activeKpiScope);
  const hasTest = (id) => !hasKpi || activeKpiTests.some(t => t.id === id);
  const has2pt = hasTest('shoot_2pt');
  const has3pt = hasTest('shoot_3pt');
  const hasFt = hasTest('shoot_ft');
  const allPhysTests = KPI_TEST_CATALOG.filter(c =>
    c.category !== 'shooting' &&
    (hasKpi ? activeKpiTests.some(t => t.id === c.id) : (c.id === 'beep_test' || c.id === 'illinois'))
  );
  const availableCats = new Set();
  if (has2pt || has3pt || hasFt) availableCats.add('shooting');
  allPhysTests.forEach(c => availableCats.add(c.category));
  const visiblePills = CATEGORY_PILLS.filter(p => p.id === 'all' || availableCats.has(p.id));
  const effectiveCategory = activeCategory === 'all' || availableCats.has(activeCategory) ? activeCategory : 'all';

  const show2pt = has2pt && (effectiveCategory === 'all' || effectiveCategory === 'shooting');
  const show3pt = has3pt && (effectiveCategory === 'all' || effectiveCategory === 'shooting');
  const showFt = hasFt && (effectiveCategory === 'all' || effectiveCategory === 'shooting');
  const orderedPhysTests = allPhysTests.filter(c => effectiveCategory === 'all' || c.category === effectiveCategory);
  const shootColCount = (show2pt ? 1 : 0) + (show3pt ? 1 : 0) + (showFt ? 1 : 0);
  const physColCount = orderedPhysTests.reduce((acc, t) => acc + (t.id === 'beep_test' ? 2 : 1), 0);

  const renderShotCell = (p, draft, m, type, storedKey, madeKey, attKey) => {
    const dis = readOnly ? { opacity: .5, cursor: 'not-allowed' } : undefined;
    return (
      <td className="asmt-shot-cell">
        <div className="asmt-shot-row">
          <input
            className="asmt-inp"
            id={`asmt-${p.id}-${type}-made`}
            type="number" inputMode="numeric" min="0" max="999" placeholder="M"
            value={draft[madeKey]}
            disabled={readOnly}
            style={dis}
            onChange={e => setField(p, madeKey, e.target.value)}
          />
          <span className="asmt-shot-sep">/</span>
          <input
            className="asmt-inp"
            id={`asmt-${p.id}-${type}-att`}
            type="number" inputMode="numeric" min="0" max="999" placeholder="A"
            value={draft[attKey]}
            disabled={readOnly}
            style={dis}
            onChange={e => setField(p, attKey, e.target.value)}
          />
        </div>
        <div className="asmt-pct-badge" id={`asmt-${p.id}-${type}-pct`}>
          {pctLabel(draft[madeKey], draft[attKey], m ? m[storedKey] : '')}
        </div>
      </td>
    );
  };

  const renderRow = p => {
    const m = month ? bridge.findMonth(p, month, year) : null;
    const draft = drafts[p.id] || monthToDraft(m, getKpiAttDefaults(p));
    const vo2 = draft.beep !== '' ? bridge.calcVO2(draft.beep, draft.shuttle) : '';
    const vo2Label = vo2 !== '' && vo2 != null
      ? parseFloat(vo2).toFixed(1)
      : (m && +m.vo2 > 0 ? parseFloat(m.vo2).toFixed(1) : '—');
    const dis = readOnly ? { opacity: .5, cursor: 'not-allowed' } : undefined;
    return (
      <tr key={p.id}>
        <td className="asmt-sticky-col" style={{ padding: '6px 10px', minWidth: 110, borderBottom: '1px solid rgba(255,255,255,.04)' }}>
          <div className="asmt-player-name">
            {p.nama}
            {m ? <span style={{ fontSize: '.55rem', color: '#2ECC71', marginLeft: 4 }}>●</span> : null}
          </div>
          <div className="asmt-player-cat">
            {(p.grade || '') + (p.grade && p.gender ? ' · ' : '') + (p.gender === 'Putra' ? '🔵' : '🟠') + ' ' + (p.team || '')}
          </div>
        </td>
        {show2pt && renderShotCell(p, draft, m, '2pt', 'shoot2', 's2m', 's2a')}
        {show3pt && renderShotCell(p, draft, m, '3pt', 'shoot3', 's3m', 's3a')}
        {showFt && renderShotCell(p, draft, m, 'ft', 'shootFT', 'ftm', 'fta')}
        {orderedPhysTests.map(t => {
          if (t.id === 'beep_test') {
            return [
              <td key="beep_test" className="asmt-shot-cell" style={{ whiteSpace: 'nowrap' }}>
                <input
                  className="asmt-phys-inp"
                  id={`asmt-${p.id}-beep`}
                  type="number" inputMode="numeric" min="1" max="21" step="1" placeholder="Lvl"
                  value={draft.beep}
                  disabled={readOnly}
                  style={{ width: 36, ...(dis || {}) }}
                  onChange={e => setField(p, 'beep', e.target.value)}
                />
                {' '}
                <input
                  className="asmt-phys-inp"
                  id={`asmt-${p.id}-shuttle`}
                  type="number" inputMode="numeric" min="1" max="20" step="1" placeholder="Sht"
                  value={draft.shuttle}
                  disabled={readOnly}
                  style={{ width: 30, ...(dis || {}) }}
                  onChange={e => setField(p, 'shuttle', e.target.value)}
                />
              </td>,
              <td key="vo2max" className="asmt-shot-cell" style={{ textAlign: 'center', minWidth: 50 }}>
                <span id={`asmt-${p.id}-vo2disp`} style={{ color: '#F5C518', fontFamily: 'Barlow Condensed,sans-serif', fontWeight: 700, fontSize: '.82rem' }}>
                  {vo2Label}
                </span>
              </td>,
            ];
          }
          if (t.id === 'illinois') {
            return (
              <td key="illinois" className="asmt-shot-cell">
                <input
                  className="asmt-phys-inp"
                  id={`asmt-${p.id}-ill`}
                  type="number" inputMode="decimal" min="10" max="40" step="0.1" placeholder="Sec"
                  value={draft.ill}
                  disabled={readOnly}
                  style={dis}
                  onChange={e => setField(p, 'ill', e.target.value)}
                />
              </td>
            );
          }
          return (
            <td key={t.id} className="asmt-shot-cell">
              <input
                className="asmt-phys-inp"
                id={`asmt-${p.id}-${t.id}`}
                type="number" inputMode="decimal" min="0" max="999" step="0.01" placeholder={t.unit || 'Val'}
                value={(draft.customTests && draft.customTests[t.id]) ?? ''}
                disabled={readOnly}
                style={{ width: 54, ...(dis || {}) }}
                onChange={e => setCustomField(p, t.id, e.target.value)}
              />
            </td>
          );
        })}
      </tr>
    );
  };

  const hdrColStyle = { padding: '6px 4px', fontSize: '.6rem', color: '#D8B8BD', textTransform: 'uppercase', letterSpacing: '.07em', textAlign: 'center', fontWeight: 600, borderBottom: '1px solid rgba(255,255,255,.06)' };
  const catHdrStyle = { textAlign: 'center', padding: '6px 4px', fontSize: '.62rem', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,.1)' };
  const yearBtnStyle = {
    width: 26, height: 26, borderRadius: 6,
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'rgba(255,255,255,0.04)',
    color: '#EAD7CE', fontSize: '.9rem', cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    transition: 'all .15s'
  };

  let tableBody = null;
  if (needsSelection) {
    tableBody = (
      <div className="asmt-no-month">Please select a Level or Tim filter above to view assessment.</div>
    );
  } else if (!month) {
    tableBody = <div className="asmt-no-month">Select a month in the filter bar above</div>;
  } else {
    tableBody = (
      <div className="asmt-table-wrap">
        <table className="asmt-tbl">
          <thead>
            <tr>
              <th rowSpan="2" className="asmt-sticky-col" style={{ textAlign: 'left', padding: '8px 10px', color: '#E8B800', fontSize: '.65rem', textTransform: 'uppercase', letterSpacing: '.08em', borderRight: '1px solid rgba(255,255,255,.06)' }}>
                Player<br /><span style={{ color: '#C29BA2', fontWeight: 400 }}>{monthLabel}</span>
              </th>
              {shootColCount > 0 && <th colSpan={shootColCount} style={{ ...catHdrStyle, color: '#F5C518' }}>🎯 Shooting Test</th>}
              {physColCount > 0 && <th colSpan={physColCount} style={{ ...catHdrStyle, color: '#2ECC71', borderLeft: '1px solid rgba(255,255,255,.06)' }}>🏃 Physical Test</th>}
            </tr>
            <tr>
              {show2pt && <th style={hdrColStyle}>2-Point<br />Made / Att</th>}
              {show3pt && <th style={hdrColStyle}>3-Point<br />Made / Att</th>}
              {showFt && <th style={hdrColStyle}>Free Throw<br />Made / Att</th>}
              {orderedPhysTests.map((t, idx) => {
                const leftBorder = idx === 0 ? { borderLeft: '1px solid rgba(255,255,255,.06)' } : {};
                if (t.id === 'beep_test') {
                  return [
                    <th key="beep_test" style={{ ...hdrColStyle, ...leftBorder }}>Beep Lvl<br />+ Shuttle</th>,
                    <th key="vo2max" style={{ ...hdrColStyle, color: '#F5C518' }}>VO2max<br /><span style={{ fontSize: '.52rem', opacity: .75 }}>ml/kg/min</span></th>,
                  ];
                }
                return (
                  <th key={t.id} style={{ ...hdrColStyle, ...leftBorder }}>
                    {t.label.replace(/\s*\(.*?\)\s*/g, '')}<br />
                    <span style={{ fontSize: '.52rem', opacity: .75 }}>{t.unit}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {group.length ? group.map(renderRow) : (
              <tr>
                <td colSpan={1 + shootColCount + physColCount} style={{ textAlign: 'center', padding: 24, color: '#C29BA2', fontSize: '.78rem' }}>Tidak ada pemain di kategori ini</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  }

  return createPortal(
    <>
      <div className="asmt-view-header">
        <div>
          <div className="asmt-view-title">ASSESSMENT</div>
          <div style={{ fontFamily: F, fontSize: '.7rem', letterSpacing: 3, color: '#EAD7CE', textTransform: 'uppercase', marginTop: 2 }}>Shooting Test &amp; Physical Test — bulk player data entry</div>
        </div>
        <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
          <span
            id="asmt-save-info"
            style={{
              fontSize: '.65rem',
              color: saveInfo.tone === 'saving' ? '#E8B800' : saveInfo.tone === 'saved' ? '#2ECC71' : '#D8B8BD'
            }}
          >{saveInfo.text}</span>
          <button
            className="btn-add"
            id="bulk-month-btn"
            onClick={() => window.openBulkMonthModal()}
            style={{ whiteSpace: 'nowrap', fontSize: '.72rem', display: isAdmin ? '' : 'none' }}
          >⚙ Manage Months</button>
          <button
            className="export-btn"
            onClick={saveAll}
            id="asmt-save-btn"
            style={{ display: readOnly ? 'none' : '' }}
          >💾 Save All</button>
        </div>
      </div>

      {/* Team sub-tabs / filter bar + inline Month dropdown */}
      <div className="cat-filter-bar map-inline-filter-bar">
        <div className="map-inline-cat-slot" id="asmt-cat-bar" ref={catBarRef}></div>
        <div className="map-inline-period-group">
          <select
            id="asmt-month-select"
            className="cat-sel"
            aria-label="Assessment Month"
            value={month || ''}
            onChange={e => setMonth(e.target.value || null)}
          >
            <option value="">-- Month --</option>
            {MONTH_NAMES.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Category Pill Filter (field-friendly for HP & tablet) */}
      {!needsSelection && month && visiblePills.length > 2 ? (
        <div className="asmt-cat-pills" role="tablist" aria-label="Assessment Category">
          {visiblePills.map(pill => (
            <button
              key={pill.id}
              type="button"
              role="tab"
              aria-selected={effectiveCategory === pill.id}
              className={`asmt-cat-pill${effectiveCategory === pill.id ? ' active' : ''}`}
              onClick={() => setActiveCategory(pill.id)}
            >
              {pill.label}
            </button>
          ))}
        </div>
      ) : null}

      {/* Table area */}
      <div id="asmt-table-area">{tableBody}</div>

      {/* Save bar */}
      <div className="asmt-save-bar" id="asmt-save-bar" style={{ display: canEdit && month && group.length > 0 ? 'flex' : 'none' }}>
        <button className="btn-save" onClick={saveAll} style={{ padding: '9px 20px', fontSize: '.8rem' }}>💾 Save Assessment Data</button>
        <span style={{ fontSize: '.65rem', color: '#D8B8BD' }} id="asmt-save-count">
          {existCount > 0 ? existCount + ' pemain sudah punya data bulan ini' : ''}
        </span>
      </div>
    </>
  , target);
}
