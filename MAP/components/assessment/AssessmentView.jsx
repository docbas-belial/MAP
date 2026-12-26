'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { KPI_TEST_CATALOG } from '@/lib/kpi-engine';
import AssessmentTable from './AssessmentTable';
import {
  CATEGORY_PILLS,
  F,
  MONTH_NAMES,
  getKpiAttDefaults,
  monthToDraft,
  readRole,
} from './assessmentHelpers';

// View Assessment dipindahkan dari public/js/features/assessment.js + app/body_markup.html.
// Data & mutasi tetap di assessment.js lewat window.__mapAssessmentBridge; komponen ini
// hanya mengurus UI/state tampilan dan menempel ke #view-assessment via portal.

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

  const applyTeamRef = useRef((teamKey) => {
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
      if (el) setTarget((prev) => prev || el);
      if (b) setBridge((prev) => prev || b);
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
      setVersion((v) => v + 1);
      setRole(readRole());
    };
    window.__mapAssessmentRefresh = refresh;
    window.addEventListener('map:kpi-loaded', refresh);
    window.__mapAssessmentSetTeam = (team) => {
      if (typeof applyTeamRef.current === 'function') applyTeamRef.current(team);
    };
    window.__mapAssessmentChangeYear = (d) => setYear((y) => y + d);
    window.__mapAssessmentSelectMonth = (m) => setMonth(m);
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
    window.onAsmCatChange = (v) => {
      setCat(v);
      setAge('all');
      setSchool('all');
      setMonth(null);
      if (v !== 'none' && bridge) {
        const t = bridge.getTeams().find((x) => x.team === v && x.gender === gender);
        if (t) setGender(t.gender);
      }
    };
    window.onAsmGenderChange = (g) => {
      setGender(g);
      setMonth(null);
    };
    window.onAsmAgeChange = (a) => setAge(a);
    window.onAsmSchoolChange = (s) => setSchool(s || 'all');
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
      onSchoolChange: 'onAsmSchoolChange',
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
    const currentRole = s.role || readRole();
    if (currentRole !== 'admin' && currentRole !== 'pelatih') return null;
    const grp = s.bridge.teamPlayers(s.cat, s.gender, s.school, s.age) || [];
    if (!grp.length) return null;
    const entries = grp.map((p) => ({
      id: p.id,
      draft: s.drafts[p.id] || monthToDraft(s.bridge.findMonth(p, s.month, s.year)),
    }));
    return s.bridge.saveDrafts(entries, s.month, s.year);
  };

  useEffect(() => { commitRef.current = commitSave; });

  const scheduleAutoSave = () => {
    setSaveInfo({ text: 'Saving...', tone: 'saving' });
    clearTimeout(autoTimer.current);
    autoTimer.current = setTimeout(() => {
      const res = commitRef.current && commitRef.current();
      if (!res) return;
      if (res.saved > 0) {
        setSaveInfo({ text: `Saved (${res.saved} players)`, tone: 'saved' });
        clearTimeout(infoTimer.current);
        infoTimer.current = setTimeout(() => setSaveInfo({ text: '', tone: '' }), 4000);
      } else {
        setSaveInfo({ text: '', tone: '' });
      }
    }, 1500);
  };

  const saveAll = () => {
    const s = latestRef.current;
    if (!s.month) { window.showToast('Select a month first', 'err'); return; }
    const currentRole = s.role || readRole();
    if (currentRole !== 'admin' && currentRole !== 'pelatih') { window.showToast('Read-only account cannot save assessment data', 'err'); return; }
    if (!s.bridge) return;
    const grp = s.bridge.teamPlayers(s.cat, s.gender, s.school, s.age) || [];
    if (!grp.length) { window.showToast('No players found', 'err'); return; }
    const entries = grp.map((p) => ({
      id: p.id,
      draft: s.drafts[p.id] || monthToDraft(s.bridge.findMonth(p, s.month, s.year)),
    }));
    const res = s.bridge.saveDrafts(entries, s.month, s.year);
    res.errors.forEach((e) => window.showToast(e.name + ': ' + e.message, 'err'));
    if (!res.saved) { window.showToast('No data entered, nothing saved', 'err'); return; }
    setVersion((v) => v + 1);
    let msg = res.saved + ' players saved';
    if (res.created) msg += ' (' + res.created + ' new months created)';
    window.showToast(msg);
  };

  useEffect(() => { saveAllRef.current = saveAll; });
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
  const existCount = month ? group.filter((p) => bridge.findMonth(p, month, year)).length : 0;

  const setField = (p, field, value) => {
    setDraftState((prev) => {
      const baseDrafts = prev.key === ctxKey ? prev.drafts : {};
      const base = baseDrafts[p.id] || monthToDraft(bridge.findMonth(p, month, year), getKpiAttDefaults(p));
      return { key: ctxKey, drafts: { ...baseDrafts, [p.id]: { ...base, [field]: value } } };
    });
    if (canEdit) scheduleAutoSave();
  };

  const setCustomField = (p, testId, value) => {
    setDraftState((prev) => {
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
  const activeKpiTests = activeKpiScope?.config?.tests?.filter((t) => t.enabled) || [];
  const hasKpi = Boolean(activeKpiScope);
  const hasTest = (id) => !hasKpi || activeKpiTests.some((t) => t.id === id);
  const has2pt = hasTest('shoot_2pt');
  const has3pt = hasTest('shoot_3pt');
  const hasFt = hasTest('shoot_ft');
  const allPhysTests = KPI_TEST_CATALOG.filter((c) =>
    c.category !== 'shooting' &&
    (hasKpi ? activeKpiTests.some((t) => t.id === c.id) : (c.id === 'beep_test' || c.id === 'illinois'))
  );
  const availableCats = new Set();
  if (has2pt || has3pt || hasFt) availableCats.add('shooting');
  allPhysTests.forEach((c) => availableCats.add(c.category));
  const visiblePills = CATEGORY_PILLS.filter((p) => p.id === 'all' || availableCats.has(p.id));
  const effectiveCategory = activeCategory === 'all' || availableCats.has(activeCategory) ? activeCategory : 'all';

  const show2pt = has2pt && (effectiveCategory === 'all' || effectiveCategory === 'shooting');
  const show3pt = has3pt && (effectiveCategory === 'all' || effectiveCategory === 'shooting');
  const showFt = hasFt && (effectiveCategory === 'all' || effectiveCategory === 'shooting');
  const orderedPhysTests = allPhysTests.filter((c) => effectiveCategory === 'all' || c.category === effectiveCategory);
  const shootColCount = (show2pt ? 1 : 0) + (show3pt ? 1 : 0) + (showFt ? 1 : 0);
  const physColCount = orderedPhysTests.reduce((acc, t) => acc + (t.id === 'beep_test' ? 2 : 1), 0);

  let tableBody = null;
  if (needsSelection) {
    tableBody = <div className="asmt-no-month">Please select a Level or Tim filter above to view assessment.</div>;
  } else if (!month) {
    tableBody = <div className="asmt-no-month">Select a month in the filter bar above</div>;
  } else {
    tableBody = (
      <AssessmentTable
        bridge={bridge}
        group={group}
        month={month}
        year={year}
        monthLabel={monthLabel}
        drafts={drafts}
        readOnly={readOnly}
        show2pt={show2pt}
        show3pt={show3pt}
        showFt={showFt}
        orderedPhysTests={orderedPhysTests}
        shootColCount={shootColCount}
        physColCount={physColCount}
        setField={setField}
        setCustomField={setCustomField}
      />
    );
  }

  return createPortal(
    <>
      <div className="asmt-view-header">
        <div>
          <div className="asmt-view-title">ASSESSMENT</div>
          <div style={{ fontFamily: F, fontSize: '.7rem', letterSpacing: 3, color: '#EAD7CE', textTransform: 'uppercase', marginTop: 2 }}>
            Shooting Test &amp; Physical Test — bulk player data entry
          </div>
        </div>
        <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
          <span
            id="asmt-save-info"
            style={{
              fontSize: '.65rem',
              color: saveInfo.tone === 'saving' ? '#E8B800' : saveInfo.tone === 'saved' ? '#2ECC71' : '#D8B8BD',
            }}
          >{saveInfo.text}</span>
          <button
            className="btn-add"
            id="bulk-month-btn"
            onClick={() => window.openBulkMonthModal()}
            style={{ whiteSpace: 'nowrap', fontSize: '.72rem', display: isAdmin ? '' : 'none' }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: 5 }}>
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            Manage Months
          </button>
          <button
            className="export-btn"
            onClick={saveAll}
            id="asmt-save-btn"
            style={{ display: readOnly ? 'none' : '' }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: 5 }}>
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
              <polyline points="17 21 17 13 7 13 7 21" />
              <polyline points="7 3 7 8 15 8" />
            </svg>
            Save All
          </button>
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
            onChange={(e) => setMonth(e.target.value || null)}
          >
            <option value="">-- Month --</option>
            {MONTH_NAMES.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Category Pill Filter (field-friendly for HP & tablet) */}
      {!needsSelection && month && visiblePills.length > 2 ? (
        <div className="asmt-cat-pills" role="tablist" aria-label="Assessment Category">
          {visiblePills.map((pill) => (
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
        <button className="btn-save" onClick={saveAll} style={{ padding: '9px 20px', fontSize: '.8rem' }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: 5 }}>
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
            <polyline points="17 21 17 13 7 13 7 21" />
            <polyline points="7 3 7 8 15 8" />
          </svg>
          Save Assessment Data
        </button>
        <span style={{ fontSize: '.65rem', color: '#D8B8BD' }} id="asmt-save-count">
          {existCount > 0 ? existCount + ' players already have data this month' : ''}
        </span>
      </div>
    </>,
    target
  );
}
