'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { KPI_TEST_CATALOG } from '@/lib/kpi-engine';

// View Input Pemain dipindahkan dari public/js/features/input-view.js + app/body_markup.html.
// Data, state global (players, curId, curMonth), dan kalkulasi skor tetap di input-view.js
// lewat window.__mapInputBridge; komponen ini mengurus UI React via createPortal ke #view-input.

const RUBRIC_CATS = [
  { key: 'coach', label: 'Coachability' },
  { key: 'hustle', label: 'Hustle' },
  { key: 'iq', label: 'Basketball IQ' },
  { key: 'leadership', label: 'Leadership' },
];

const formFromMonth = (m) => ({
  att: m?.att ?? '',
  shoot2Made: m?.shoot2Made || '',
  shoot2Att: m?.shoot2Att || '',
  shoot3Made: m?.shoot3Made || '',
  shoot3Att: m?.shoot3Att || '',
  ftMade: m?.ftMade || '',
  ftAtt: m?.ftAtt || '',
  beep: m?.beep ?? '',
  shuttle: m?.shuttle || '',
  illinois: m?.illinois ?? '',
  eff: m?.eff ?? '',
  customTests: { ...(m?.customTests || {}) },
});

const EXTRA_PHYS_TESTS = KPI_TEST_CATALOG.filter(
  (t) => t.category !== 'shooting' && t.id !== 'beep_test' && t.id !== 'illinois'
);

const formatPts = (v) => (v !== null && v !== undefined ? `${v}pt` : '—');

export default function InputView() {
  const [target, setTarget] = useState(null);
  const [bridge, setBridge] = useState(null);
  const [version, setVersion] = useState(0);

  const [activeTab, setActiveTab] = useState('attendance');
  const [form, setForm] = useState(() => formFromMonth(null));

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(null);
  const [pickerPos, setPickerPos] = useState({ left: 0, top: 0 });
  const addMonthBtnRef = useRef(null);
  const pickerRef = useRef(null);

  // Set tahun awal month picker di client mount (hindari new Date() saat prerender).
  useEffect(() => {
    setPickerYear((prev) => prev ?? new Date().getFullYear());
  }, []);

  // Tunggu container #view-input dan bridge dari input-view.js siap.
  useEffect(() => {
    let raf;
    let tries = 0;
    const tick = () => {
      const el = document.getElementById('view-input');
      const b = window.__mapInputBridge;
      if (el) setTarget((prev) => prev || el);
      if (b) setBridge((prev) => prev || b);
      tries += 1;
      if ((!el || !b) && tries < 600) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  // Daftarkan callback refresh untuk shim global di input-view.js.
  useEffect(() => {
    const refresh = () => setVersion((v) => v + 1);
    window.__mapInputRefresh = refresh;
    return () => {
      if (window.__mapInputRefresh === refresh) window.__mapInputRefresh = null;
    };
  }, []);

  const state = bridge ? bridge.getState() : { curId: null, curMonth: null, role: 'admin' };
  const selectedPlayer = bridge ? bridge.getSelectedPlayer() : null;
  const activeMonth = selectedPlayer && state.curMonth
    ? selectedPlayer.months.find((m) => m.id === state.curMonth) || null
    : null;

  // Sinkronkan form lokal saat pemain, bulan, atau versi data berubah.
  useEffect(() => {
    setForm(formFromMonth(activeMonth));
    if (activeTab === 'scores' && selectedPlayer && !selectedPlayer.inRoster) {
      setActiveTab('attendance');
    }
  }, [state.curId, state.curMonth, version, selectedPlayer?.inRoster]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tutup month picker saat klik di luar popover/tombol trigger.
  useEffect(() => {
    if (!pickerOpen) return;
    const handleOutside = (e) => {
      if (
        pickerRef.current &&
        !pickerRef.current.contains(e.target) &&
        e.target !== addMonthBtnRef.current
      ) {
        setPickerOpen(false);
      }
    };
    const timer = setTimeout(() => {
      document.addEventListener('click', handleOutside);
    }, 0);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', handleOutside);
    };
  }, [pickerOpen]);

  // Hitung posisi month picker di atas tombol + Month.
  useEffect(() => {
    if (!pickerOpen) return;
    const raf = requestAnimationFrame(() => {
      const btn = addMonthBtnRef.current;
      const pk = pickerRef.current;
      if (!btn || !pk) return;
      const rect = btn.getBoundingClientRect();
      const pH = pk.offsetHeight;
      const pW = pk.offsetWidth;
      setPickerPos({
        left: Math.min(rect.left, window.innerWidth - pW - 10),
        top: rect.top - pH - 8,
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [pickerOpen, pickerYear]);

  if (!target || !bridge) return null;

  const isCoach = state.role === 'pelatih';
  const groups = bridge.getGroups();
  const monthsList = bridge.monthsList();

  const sortedMonths = selectedPlayer ? bridge.getMonthsSorted(selectedPlayer) : [];
  const fallbackYear = pickerYear ?? 2026;
  const uniqueYears = selectedPlayer
    ? [...new Set(selectedPlayer.months.map((x) => x.year || fallbackYear))]
    : [];
  const rosterMeta = selectedPlayer ? bridge.getRosterMeta(selectedPlayer) : { label: '', count: 0 };
  const monthMeta = selectedPlayer && activeMonth ? bridge.getMonthMeta(selectedPlayer, activeMonth) : null;

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateCustomTest = (testId, value) => {
    setForm((prev) => ({
      ...prev,
      customTests: { ...(prev.customTests || {}), [testId]: value },
    }));
  };

  // Hitung live preview skor untuk input aktif
  const calcShoot = (madeVal, attVal, legacyPct) => {
    const made = +madeVal || 0;
    const att = +attVal || 0;
    const invalid = att > 0 && made > att;
    const pct = att > 0 ? Math.round((made / att) * 100) : null;
    const disp = pct !== null ? `${pct}%` : (legacyPct ? `${legacyPct}%` : '—');
    return { pct, disp, invalid };
  };

  const sh2 = calcShoot(form.shoot2Made, form.shoot2Att, activeMonth?.shoot2);
  const sh3 = calcShoot(form.shoot3Made, form.shoot3Att, activeMonth?.shoot3);
  const shFT = calcShoot(form.ftMade, form.ftAtt, activeMonth?.shootFT);

  const lvAtt = form.att !== '' ? bridge.sAtt(form.att) : null;
  const lv2pt = sh2.pct !== null ? bridge.s2PT(sh2.pct) : null;
  const lv3pt = sh3.pct !== null ? bridge.s3PT(sh3.pct) : null;
  const lvFT = shFT.pct !== null ? bridge.sFT(shFT.pct) : null;
  const lvBeep = form.beep !== '' ? bridge.sBeep(form.beep) : null;
  const lvIll = form.illinois !== ''
    ? bridge.sIll(form.illinois, selectedPlayer?.gender || 'Putra')
    : null;
  const vo2Val = form.beep !== '' ? bridge.calcVO2max(form.beep, form.shuttle) : '';
  const vo2Label = vo2Val !== ''
    ? (+vo2Val >= 55 ? 'Elite' : +vo2Val >= 48 ? 'Good' : +vo2Val >= 38 ? 'Avg' : 'Low')
    : '—';
  const lvEff = selectedPlayer?.inRoster && form.eff !== '' ? bridge.sEff(form.eff) : null;
  const lvRub = selectedPlayer?.inRoster && activeMonth ? bridge.sRub(activeMonth) : null;

  // Running Total strip
  const stripTotals = selectedPlayer ? bridge.totals(selectedPlayer) : null;
  const stripPct = stripTotals ? Math.min(stripTotals.total, 100) : 0;
  const stripBarBg = stripPct >= 70
    ? 'linear-gradient(90deg,#B8750A,#F5C518)'
    : stripPct >= 45
      ? 'linear-gradient(90deg,#8C162A,#B82538)'
      : '#A66D76';
  const monthScores = selectedPlayer
    ? sortedMonths.map((m) => ({
        m,
        ms: bridge.scoreMonth(m, selectedPlayer.gender, selectedPlayer.inRoster),
      }))
    : [];

  // Month picker data
  const activePickerYear = pickerYear ?? 2026;
  const usedThisYear = selectedPlayer
    ? new Set(
        selectedPlayer.months
          .filter((m) => (m.year || activePickerYear) === activePickerYear)
          .map((m) => m.label)
      )
    : new Set();
  const availCount = monthsList.filter((mn) => !usedThisYear.has(mn)).length;

  const handleTogglePicker = () => {
    setPickerOpen((prev) => !prev);
  };

  const handleSaveMonth = () => {
    bridge.saveMonth({
      ...form,
      hasAbsData: Boolean(monthMeta?.hasAbsData),
    });
  };

  return createPortal(
    <>
      <div className="accent-line"></div>
      <div
        id="input-grid"
        style={{ display: 'grid', gridTemplateColumns: '1fr 250px', gap: 14, alignItems: 'start' }}
      >
        <div>
          <div className="psel-wrap">
            <div className="psel-label">Select Player</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <select
                className="psel"
                id="p-select"
                value={selectedPlayer ? selectedPlayer.id : ''}
                onChange={(e) => {
                  setPickerOpen(false);
                  bridge.selectPlayer(e.target.value);
                }}
              >
                <option value="">— select player —</option>
                {groups.map((gp) => (
                  <optgroup key={`${gp.team}-${gp.gender}`} label={`── ${gp.label} ──`}>
                    {gp.players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama} ({p.kelas})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <button className="btn-add" type="button" onClick={() => bridge.openNewPlayerModal()}>
                + New
              </button>
            </div>

            {selectedPlayer && (
              <>
                <div
                  id="p-info"
                  style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
                >
                  <span id="pi-name" style={{ fontWeight: 600, fontSize: '.85rem' }}>
                    {selectedPlayer.nama}
                  </span>
                  <span id="pi-class" style={{ fontSize: '.7rem', color: '#EAD7CE' }}>
                    {selectedPlayer.kelas}
                  </span>
                  <span
                    id="pi-gender"
                    className={`pill ${selectedPlayer.gender === 'Putra' ? 'pill-m' : 'pill-f'}`}
                  >
                    {selectedPlayer.gender}
                  </span>
                  <span
                    id="pi-team"
                    className={`pill ${selectedPlayer.team === 'SMA' ? 'pill-sma' : 'pill-smp'}`}
                  >
                    {selectedPlayer.team}
                  </span>
                  {selectedPlayer.inRoster && (
                    <span id="pi-roster" className="pill pill-12">
                      ★ Roster 12
                    </span>
                  )}
                </div>

                {!isCoach && (
                  <div
                    className="roster-toggle"
                    id="roster-tog"
                    style={{ display: 'flex' }}
                    onClick={() => bridge.toggleRoster()}
                  >
                    <div className={`tog-box${selectedPlayer.inRoster ? ' on' : ''}`} id="tog-box">
                      <div className="tog-knob"></div>
                    </div>
                    <span
                      className="tog-label"
                      id="tog-label"
                      style={{ color: selectedPlayer.inRoster ? '#E8B800' : '#D4B4B9' }}
                    >
                      {selectedPlayer.inRoster ? 'In Roster 12 ✓' : 'Add to Roster 12'}
                    </span>
                    <span style={{ fontSize: '.61rem', color: '#EAD7CE' }} id="tog-count">
                      {rosterMeta.label ? `${rosterMeta.label} ` : ''}
                      {rosterMeta.count}/12
                    </span>
                  </div>
                )}
              </>
            )}
          </div>

          {selectedPlayer ? (
            <div id="month-tabs-wrap" style={{ display: 'block' }}>
              <div className="month-tabs" id="month-tabs">
                {sortedMonths.map((m) => {
                  const hasData =
                    m.att !== '' || m.shoot2 !== '' || m.beep !== '' || m.eff !== '';
                  const yr = m.year || fallbackYear;
                  const label =
                    uniqueYears.length > 1
                      ? `${m.label.slice(0, 3)} '${String(yr).slice(2)}`
                      : m.label;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className={`mtab${hasData ? ' has-data' : ''}${m.id === state.curMonth ? ' active' : ''}`}
                      title={`${m.label} ${yr}`}
                      onClick={() => bridge.selectMonth(m.id)}
                    >
                      {label}
                    </button>
                  );
                })}
                {!isCoach && (
                  <button
                    ref={addMonthBtnRef}
                    type="button"
                    className="add-month-btn"
                    onClick={handleTogglePicker}
                  >
                    + Month
                  </button>
                )}
              </div>

              <div id="month-form-area">
                {activeMonth && monthMeta ? (
                  <div className="month-card fade-up">
                    {isCoach && (
                      <div
                        style={{
                          padding: '9px 13px',
                          background: 'rgba(184,37,56,0.08)',
                          border: '1px dashed rgba(184,37,56,0.3)',
                          borderRadius: 8,
                          color: '#FDBA74',
                          fontSize: '.75rem',
                          marginBottom: 12,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 7,
                        }}
                      >
                        <span style={{ fontSize: '1rem' }}>🔒</span>
                        Read-only mode — Coaches cannot edit player data.
                      </div>
                    )}

                    {/* Sub-tabs */}
                    <div className="asmt-tabs">
                      <button
                        type="button"
                        className={`asmt-tab${activeTab === 'attendance' ? ' active' : ''}`}
                        onClick={() => setActiveTab('attendance')}
                      >
                        📅 Attendance
                      </button>
                      <button
                        type="button"
                        className={`asmt-tab${activeTab === 'shooting' ? ' active' : ''}`}
                        onClick={() => setActiveTab('shooting')}
                      >
                        🎯 Shooting
                      </button>
                      <button
                        type="button"
                        className={`asmt-tab${activeTab === 'physical' ? ' active' : ''}`}
                        onClick={() => setActiveTab('physical')}
                      >
                        🏃 Physical
                      </button>
                      {selectedPlayer.inRoster && (
                        <button
                          type="button"
                          className={`asmt-tab${activeTab === 'scores' ? ' active' : ''}`}
                          onClick={() => setActiveTab('scores')}
                        >
                          🏆 Scores
                        </button>
                      )}
                    </div>

                    {/* ATTENDANCE */}
                    <div
                      className="asmt-panel"
                      id="asmt-attendance"
                      style={{ display: activeTab === 'attendance' ? '' : 'none' }}
                    >
                      <div className="mc-head">
                        <span className="mc-title">
                          🗓 Attendance — {activeMonth.label} {monthMeta.mYear}
                        </span>
                        <span className="mc-pts">Max 25 pts</span>
                      </div>
                      <div className="inp-row">
                        <span className="inp-label">Attendance %</span>
                        {monthMeta.hasAbsData ? (
                          <>
                            <input
                              className="inp-num"
                              type="number"
                              id="f-att"
                              readOnly
                              disabled={isCoach}
                              style={{ opacity: isCoach ? 0.55 : 0.65, cursor: 'not-allowed' }}
                              value={form.att}
                            />
                            <span className="inp-unit">%</span>
                            <span className="inp-hint" style={{ color: '#2ECC71' }}>
                              🔗 dari absensi · {monthMeta.teamSessionsCount} sesi
                            </span>
                          </>
                        ) : (
                          <>
                            <input
                              className="inp-num"
                              type="number"
                              id="f-att"
                              min="0"
                              max="100"
                              placeholder="0–100"
                              disabled={isCoach}
                              style={isCoach ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                              value={form.att}
                              onChange={(e) => updateField('att', e.target.value)}
                            />
                            <span className="inp-unit">%</span>
                            <span className="inp-hint">
                              ≥90=25 | 80-89=20 | 70-79=15 | 60-69=10 | 50-59=5 | &lt;50=1
                            </span>
                          </>
                        )}
                        <span className="inp-pts-live" id="lv-att">
                          {formatPts(lvAtt)}
                        </span>
                      </div>
                    </div>

                    {/* SHOOTING */}
                    <div
                      className="asmt-panel"
                      id="asmt-shooting"
                      style={{ display: activeTab === 'shooting' ? '' : 'none' }}
                    >
                      <div className="mc-head">
                        <span className="mc-title">
                          🎯 Shooting Test — {activeMonth.label} {monthMeta.mYear}
                        </span>
                        <span className="mc-pts">Max 15 pts</span>
                      </div>
                      <div style={{ fontSize: '.62rem', color: '#D8B8BD', marginBottom: 12 }}>
                        Masukkan Made dan Attempt. Persentase &amp; skor dihitung otomatis.
                      </div>
                      <div className="shoot-grid-hdr">
                        <span
                          style={{
                            fontSize: '.59rem',
                            color: '#D8B8BD',
                            textTransform: 'uppercase',
                            letterSpacing: '.08em',
                          }}
                        >
                          Shot Type
                        </span>
                        <span style={{ fontSize: '.59rem', color: '#D8B8BD', textAlign: 'center' }}>
                          Made
                        </span>
                        <span></span>
                        <span style={{ fontSize: '.59rem', color: '#D8B8BD', textAlign: 'center' }}>
                          Attempt
                        </span>
                        <span style={{ fontSize: '.59rem', color: '#E8B800', textAlign: 'center' }}>
                          %
                        </span>
                        <span style={{ fontSize: '.59rem', color: '#D8B8BD', textAlign: 'right' }}>
                          Score
                        </span>
                      </div>

                      {[
                        {
                          lbl: '2-Point',
                          id: 'f-2pt',
                          madeKey: 'shoot2Made',
                          attKey: 'shoot2Att',
                          calc: sh2,
                          lv: lv2pt,
                          lvId: 'lv-2pt',
                          hint: '≥70=5 | 50-69=4 | 30-49=3 | 10-29=2 | <10=1',
                        },
                        {
                          lbl: '3-Point',
                          id: 'f-3pt',
                          madeKey: 'shoot3Made',
                          attKey: 'shoot3Att',
                          calc: sh3,
                          lv: lv3pt,
                          lvId: 'lv-3pt',
                          hint: '≥50=5 | 40-49=4 | 30-39=3 | 20-29=2 | <20=1',
                        },
                        {
                          lbl: 'Free Throw',
                          id: 'f-ft',
                          madeKey: 'ftMade',
                          attKey: 'ftAtt',
                          calc: shFT,
                          lv: lvFT,
                          lvId: 'lv-ft',
                          hint: '≥90=5 | 70-89=4 | 50-69=3 | 30-49=2 | <30=1',
                        },
                      ].map((row) => (
                        <div key={row.id}>
                          <div className="shoot-grid">
                            <span style={{ fontSize: '.73rem', fontWeight: 600, color: '#EAD7CE' }}>
                              {row.lbl}
                            </span>
                            <input
                              className="inp-num"
                              id={`${row.id}-made`}
                              type="number"
                              min="0"
                              max="999"
                              placeholder="0"
                              disabled={isCoach}
                              value={form[row.madeKey]}
                              onChange={(e) => updateField(row.madeKey, e.target.value)}
                              title={row.calc.invalid ? '⚠ Made tidak boleh melebihi Attempt!' : ''}
                              style={{
                                textAlign: 'center',
                                ...(row.calc.invalid
                                  ? { borderColor: 'rgba(239,68,68,0.7)' }
                                  : {}),
                                ...(isCoach ? { opacity: 0.55, cursor: 'not-allowed' } : {}),
                              }}
                            />
                            <span
                              style={{
                                textAlign: 'center',
                                color: '#D8B8BD',
                                fontSize: '.9rem',
                                fontWeight: 700,
                              }}
                            >
                              /
                            </span>
                            <input
                              className="inp-num"
                              id={`${row.id}-att`}
                              type="number"
                              min="0"
                              max="999"
                              placeholder="0"
                              disabled={isCoach}
                              value={form[row.attKey]}
                              onChange={(e) => updateField(row.attKey, e.target.value)}
                              style={{
                                textAlign: 'center',
                                ...(isCoach ? { opacity: 0.55, cursor: 'not-allowed' } : {}),
                              }}
                            />
                            <span
                              id={`${row.id}-pct`}
                              style={{
                                fontFamily: "'Barlow Condensed',sans-serif",
                                fontWeight: 800,
                                fontSize: '.95rem',
                                color: '#E8B800',
                                textAlign: 'center',
                              }}
                            >
                              {row.calc.disp}
                            </span>
                            <span
                              className="inp-pts-live"
                              id={row.lvId}
                              style={{ textAlign: 'right' }}
                            >
                              {formatPts(row.lv)}
                            </span>
                          </div>
                          <div className="shoot-hint">{row.hint}</div>
                        </div>
                      ))}
                    </div>

                    {/* PHYSICAL */}
                    <div
                      className="asmt-panel"
                      id="asmt-physical"
                      style={{ display: activeTab === 'physical' ? '' : 'none' }}
                    >
                      <div className="mc-head">
                        <span className="mc-title">
                          🏃 Physical Test — {activeMonth.label} {monthMeta.mYear}
                        </span>
                        <span className="mc-pts">Max 15 pts · setiap 2–3 bln</span>
                      </div>
                      <div className="inp-row">
                        <span className="inp-label">Beep Test</span>
                        <input
                          className="inp-num"
                          type="number"
                          id="f-beep"
                          min="1"
                          max="21"
                          placeholder="Level"
                          disabled={isCoach}
                          style={isCoach ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                          value={form.beep}
                          onChange={(e) => updateField('beep', e.target.value)}
                        />
                        <span className="inp-unit">Lvl</span>&nbsp;
                        <input
                          className="inp-num"
                          type="number"
                          id="f-shuttle"
                          min="1"
                          max="20"
                          placeholder="Shuttle"
                          disabled={isCoach}
                          style={{
                            width: 70,
                            ...(isCoach ? { opacity: 0.55, cursor: 'not-allowed' } : {}),
                          }}
                          value={form.shuttle}
                          onChange={(e) => updateField('shuttle', e.target.value)}
                        />
                        <span className="inp-unit">Sht</span>
                        <span className="inp-hint">≥10=10 | 9=8 | 8=6 | 7=4 | &lt;7=2</span>
                        <span className="inp-pts-live" id="lv-beep">
                          {formatPts(lvBeep)}
                        </span>
                      </div>
                      <div className="inp-row">
                        <span className="inp-label">Agility</span>
                        <input
                          className="inp-num"
                          type="number"
                          id="f-ill"
                          min="10"
                          max="40"
                          step="0.1"
                          placeholder="Seconds"
                          disabled={isCoach}
                          style={isCoach ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                          value={form.illinois}
                          onChange={(e) => updateField('illinois', e.target.value)}
                        />
                        <span className="inp-unit">s</span>
                        <span className="inp-hint">{monthMeta.ilH}</span>
                        <span className="inp-pts-live" id="lv-ill">
                          {formatPts(lvIll)}
                        </span>
                      </div>
                      <div className="inp-row">
                        <span className="inp-label">VO2max</span>
                        <input
                          className="inp-num"
                          type="number"
                          id="f-vo2"
                          min="10"
                          max="80"
                          step="0.1"
                          placeholder="—"
                          value={vo2Val}
                          readOnly
                          disabled={isCoach}
                          style={{
                            opacity: isCoach ? 0.55 : 0.75,
                            cursor: isCoach ? 'not-allowed' : 'default',
                            background: 'rgba(245,197,24,0.06)',
                            borderColor: 'rgba(245,197,24,0.2)',
                            width: 72,
                          }}
                        />
                        <span style={{ fontSize: '.6rem', color: '#D8B8BD', flexShrink: 0 }}>
                          ml/kg/min
                        </span>
                        <span className="inp-hint" style={{ color: '#5ABFE0' }}>
                          ⚡ Auto-kalkulasi (Léger 1988)
                        </span>
                        <span className="inp-pts-live" id="lv-vo2" style={{ color: '#F5C518' }}>
                          {vo2Label}
                        </span>
                      </div>

                      {EXTRA_PHYS_TESTS.map((t) => {
                        const rawVal = form.customTests?.[t.id] ?? '';
                        const activeProfile =
                          typeof window !== 'undefined' && typeof window.resolveKpiProfile === 'function' && selectedPlayer
                            ? window.resolveKpiProfile(selectedPlayer)
                            : null;
                        const pts =
                          rawVal !== '' && typeof window !== 'undefined' && typeof window.evalKpiMetric === 'function'
                            ? window.evalKpiMetric(t.id, rawVal, activeProfile)
                            : null;
                        return (
                          <div className="inp-row" key={t.id}>
                            <span className="inp-label">{t.name}</span>
                            <input
                              className="inp-num"
                              type="number"
                              step={t.unit === 'detik' ? '0.01' : '0.1'}
                              min="0"
                              placeholder={t.unit}
                              disabled={isCoach}
                              style={isCoach ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                              value={rawVal}
                              onChange={(e) => updateCustomTest(t.id, e.target.value)}
                            />
                            <span className="inp-unit">{t.unit === 'detik' ? 's' : t.unit}</span>
                            <span className="inp-hint">
                              {t.category === 'endurance'
                                ? 'Endurance'
                                : t.category === 'agility'
                                  ? 'Agility'
                                  : t.category === 'speed'
                                    ? 'Speed'
                                    : 'Explosive Power'}
                            </span>
                            <span className="inp-pts-live">
                              {formatPts(pts)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* SCORES */}
                    <div
                      className="asmt-panel"
                      id="asmt-scores"
                      style={{ display: activeTab === 'scores' ? '' : 'none' }}
                    >
                      {selectedPlayer.inRoster ? (
                        <>
                          <div className="mc-head">
                            <span className="mc-title">
                              🏆 Scrimmage EFF — {activeMonth.label} {monthMeta.mYear}
                            </span>
                            <span className="mc-pts">Max 25 pts</span>
                          </div>
                          <div className="inp-row">
                            <span className="inp-label">EFF Score</span>
                            <input
                              className="inp-num"
                              type="number"
                              id="f-eff"
                              min="0"
                              max="60"
                              step="0.1"
                              placeholder="EFF"
                              disabled={isCoach}
                              style={isCoach ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                              value={form.eff}
                              onChange={(e) => updateField('eff', e.target.value)}
                            />
                            <span className="inp-unit">eff</span>
                            <span className="inp-hint">
                              ≥15=25 | 10-14.9=20 | 5-9.9=15 | 1-4.9=10 | &lt;1=5
                            </span>
                            <span className="inp-pts-live" id="lv-eff">
                              {formatPts(lvEff)}
                            </span>
                          </div>
                          <div className="sec-div"></div>
                          <div className="mc-head">
                            <span className="mc-title">📋 Coach Rubric</span>
                            <span className="mc-pts">Max 20 pts</span>
                          </div>
                          <div className="inp-row" style={{ flexWrap: 'wrap', gap: 14 }}>
                            {RUBRIC_CATS.map(({ key, label }) => (
                              <div key={key}>
                                <div
                                  style={{
                                    fontSize: '.59rem',
                                    color: '#EAD7CE',
                                    fontWeight: 600,
                                    textTransform: 'uppercase',
                                    letterSpacing: '.07em',
                                    marginBottom: 4,
                                  }}
                                >
                                  {label}
                                </div>
                                <div className="rub-stars" id={`rub-${key}`}>
                                  {[1, 2, 3, 4, 5].map((v) => (
                                    <button
                                      key={v}
                                      type="button"
                                      disabled={isCoach}
                                      className={`rub-btn${activeMonth[key] >= v ? ' on' : ''}`}
                                      onClick={() => bridge.setRub(key, v)}
                                    >
                                      {v}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            ))}
                            <span
                              className="inp-pts-live"
                              id="lv-rub"
                              style={{ marginLeft: 'auto', alignSelf: 'flex-end' }}
                            >
                              {formatPts(lvRub)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="locked-msg">
                          🔒 Scrimmage &amp; Rubric hanya untuk Roster 12. Aktifkan toggle di atas.
                        </div>
                      )}
                    </div>

                    {/* Save/Delete */}
                    {!isCoach && (
                      <div
                        style={{
                          display: 'flex',
                          gap: 9,
                          flexWrap: 'wrap',
                          marginTop: 16,
                          paddingTop: 12,
                          borderTop: '1px solid rgba(255,255,255,.06)',
                        }}
                      >
                        <button type="button" className="btn-save" onClick={handleSaveMonth}>
                          💾 Save {activeMonth.label}
                        </button>
                        <button
                          type="button"
                          className="btn-del"
                          onClick={() => bridge.deleteMonth(activeMonth.id)}
                        >
                          Delete Month
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    style={{
                      padding: '28px 16px',
                      textAlign: 'center',
                      color: '#D8B8BD',
                      fontSize: '.82rem',
                      lineHeight: 1.8,
                    }}
                  >
                    <div style={{ fontSize: '2rem', marginBottom: 8 }}>📅</div>
                    <div style={{ fontWeight: 600, color: '#EAD7CE', marginBottom: 4 }}>
                      Belum ada data bulan
                    </div>
                    <div>
                      Klik <strong style={{ color: '#E8B800' }}>+ Month</strong> di atas untuk mulai
                      menambahkan bulan.
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div
              id="no-player-msg"
              style={{ padding: 36, textAlign: 'center', color: '#D8B8BD', fontSize: '.85rem' }}
            >
              ← Select a player to start entering data
            </div>
          )}
        </div>

        {/* Right column: Running Total */}
        <div>
          {selectedPlayer && stripTotals && (
            <div className="total-strip" id="total-strip" style={{ display: 'block' }}>
              <div style={{ marginBottom: 10 }}>
                <div
                  style={{
                    fontSize: '.59rem',
                    fontWeight: 600,
                    color: '#EAD7CE',
                    textTransform: 'uppercase',
                    letterSpacing: '.1em',
                    marginBottom: 1,
                  }}
                >
                  Running Total
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3 }}>
                  <span className="ts-main" id="ts-total">
                    {stripTotals.total}
                  </span>
                  <span
                    style={{
                      fontFamily: "'Barlow Condensed',sans-serif",
                      fontSize: '.95rem',
                      color: '#D8B8BD',
                      paddingBottom: 5,
                    }}
                  >
                    pts
                  </span>
                </div>
                <div
                  style={{
                    height: 4,
                    background: 'rgba(255,255,255,0.06)',
                    borderRadius: 99,
                    overflow: 'hidden',
                    marginTop: 5,
                  }}
                >
                  <div
                    id="ts-bar"
                    style={{
                      height: '100%',
                      borderRadius: 99,
                      background: stripBarBg,
                      transition: 'width .6s ease',
                      width: `${stripPct}%`,
                    }}
                  ></div>
                </div>
              </div>
              <div className="ts-row">
                <span className="ts-cat">🗓 Attendance</span>
                <span className="ts-val" id="ts-att">
                  {stripTotals.att} pts
                </span>
              </div>
              <div className="ts-row">
                <span className="ts-cat">🎯 Shooting</span>
                <span className="ts-val" id="ts-shoot">
                  {stripTotals.shoot} pts
                </span>
              </div>
              <div className="ts-row">
                <span className="ts-cat">🏃 Physical</span>
                <span className="ts-val" id="ts-phys">
                  {stripTotals.phys} pts
                </span>
              </div>
              {selectedPlayer.inRoster && (
                <>
                  <div className="ts-row" id="ts-scrim-row" style={{ display: 'flex' }}>
                    <span className="ts-cat">🏆 Scrimmage</span>
                    <span className="ts-val" id="ts-scrim">
                      {stripTotals.scrim} pts
                    </span>
                  </div>
                  <div className="ts-row" id="ts-rub-row" style={{ display: 'flex' }}>
                    <span className="ts-cat">📋 Rubric</span>
                    <span className="ts-val" id="ts-rub">
                      {stripTotals.rubric} pts
                    </span>
                  </div>
                </>
              )}
              <div
                style={{
                  marginTop: 9,
                  borderTop: '1px solid rgba(255,255,255,0.05)',
                  paddingTop: 8,
                }}
              >
                <div
                  style={{
                    fontSize: '.59rem',
                    fontWeight: 600,
                    color: '#D8B8BD',
                    textTransform: 'uppercase',
                    letterSpacing: '.1em',
                    marginBottom: 5,
                  }}
                >
                  Per Month
                </div>
                <div id="ts-monthly">
                  {monthScores.map(({ m, ms }, idx) => {
                    const prev = idx > 0 ? monthScores[idx - 1].ms.total : null;
                    const delta = prev !== null ? ms.total - prev : 0;
                    return (
                      <div key={m.id} className="mb-row">
                        <span className="mb-month">{m.label}</span>
                        <span className="mb-score">
                          {ms.total} pts
                          {delta !== 0 && (
                            <span
                              style={{
                                fontSize: '.7rem',
                                color: delta > 0 ? '#2ECC71' : '#E8445A',
                                fontWeight: 700,
                              }}
                            >
                              {' '}
                              ({delta > 0 ? '↑ +' : '↓ '}
                              {delta})
                            </span>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div style={{ marginTop: 9 }}>
                <button
                  type="button"
                  className="btn-del"
                  style={{ width: '100%' }}
                  onClick={() => bridge.deleteCurrentPlayer()}
                >
                  Delete Player
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Month Picker Popover */}
      {pickerOpen && selectedPlayer && !isCoach && (
        <div
          ref={pickerRef}
          id="month-picker-wrap"
          style={{
            position: 'fixed',
            left: pickerPos.left,
            top: pickerPos.top,
            background: '#38101A',
            border: '1px solid rgba(245,197,24,.3)',
            borderRadius: 12,
            padding: 12,
            zIndex: 999,
            boxShadow: '0 -4px 32px rgba(0,0,0,.7)',
            minWidth: 260,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 10,
              gap: 8,
            }}
          >
            <span
              style={{
                fontSize: '.58rem',
                fontWeight: 700,
                color: '#EAD7CE',
                textTransform: 'uppercase',
                letterSpacing: '.1em',
              }}
            >
              Select Month
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                id="py-prev"
                onClick={(e) => {
                  e.stopPropagation();
                  setPickerYear((y) => y - 1);
                }}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 5,
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: 'rgba(255,255,255,0.04)',
                  color: '#EAD7CE',
                  fontSize: '.85rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                ‹
              </button>
              <span
                id="py-label"
                style={{
                  fontFamily: "'Barlow Condensed',sans-serif",
                  fontWeight: 800,
                  fontSize: '1rem',
                  color: '#E8B800',
                  minWidth: 44,
                  textAlign: 'center',
                }}
              >
                {pickerYear}
              </span>
              <button
                type="button"
                id="py-next"
                onClick={(e) => {
                  e.stopPropagation();
                  setPickerYear((y) => y + 1);
                }}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 5,
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: 'rgba(255,255,255,0.04)',
                  color: '#EAD7CE',
                  fontSize: '.85rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                ›
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 5 }}>
            {monthsList.map((mn) => {
              const isUsed = usedThisYear.has(mn);
              return (
                <button
                  key={mn}
                  type="button"
                  disabled={isUsed}
                  title={
                    isUsed
                      ? `${mn} ${pickerYear} — sudah ditambahkan`
                      : `${mn} ${pickerYear} — klik untuk tambah`
                  }
                  onClick={() => {
                    setPickerOpen(false);
                    bridge.addMonth(selectedPlayer.id, mn, pickerYear);
                  }}
                  style={{
                    padding: '7px 4px',
                    borderRadius: 7,
                    fontFamily: "'Barlow Condensed',sans-serif",
                    transition: 'background .15s',
                    lineHeight: 1,
                    ...(isUsed
                      ? {
                          border: '1px solid rgba(46,204,113,.15)',
                          background: 'rgba(46,204,113,.06)',
                          color: '#2D6B4A',
                          cursor: 'not-allowed',
                        }
                      : {
                          border: '1px solid rgba(245,197,24,.28)',
                          background: '#38101A',
                          color: '#E8B800',
                          cursor: 'pointer',
                        }),
                  }}
                >
                  <div style={{ fontSize: isUsed ? '.7rem' : '.72rem', fontWeight: 700, letterSpacing: isUsed ? '.03em' : '.04em' }}>
                    {mn.slice(0, 3)}
                  </div>
                  {isUsed && (
                    <div style={{ fontSize: '.58rem', marginTop: 1, opacity: 0.7 }}>✓ ada</div>
                  )}
                </button>
              );
            })}
          </div>

          <div
            style={{
              marginTop: 9,
              fontSize: '.59rem',
              color: '#D8B8BD',
              textAlign: 'center',
              borderTop: '1px solid rgba(255,255,255,.06)',
              paddingTop: 8,
            }}
          >
            {availCount === 0
              ? '✓ Semua bulan sudah ditambahkan untuk tahun ini'
              : `${availCount} bulan tersedia · ${usedThisYear.size} sudah ada`}
          </div>
        </div>
      )}
    </>,
    target
  );
}
