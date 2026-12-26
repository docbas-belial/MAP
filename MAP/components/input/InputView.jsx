'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formFromMonth, formatPts, calcShoot } from './inputHelpers';
import InputShootingTab from './InputShootingTab';
import InputPhysicalScoresTab from './InputPhysicalScoresTab';
import { InputSummaryStrip, InputMonthPicker } from './InputSummaryAndPicker';

// View Input Pemain dipindahkan dari public/js/features/input-view.js + app/body_markup.html.
// Data, state global (players, curId, curMonth), dan kalkulasi skor tetap di input-view.js
// lewat window.__mapInputBridge; komponen ini mengurus UI React via createPortal ke #view-input.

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

  useEffect(() => {
    setPickerYear((prev) => prev ?? new Date().getFullYear());
  }, []);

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

  useEffect(() => {
    setForm(formFromMonth(activeMonth));
    if (activeTab === 'scores' && selectedPlayer && !selectedPlayer.inRoster) {
      setActiveTab('attendance');
    }
  }, [state.curId, state.curMonth, version, selectedPlayer?.inRoster]); // eslint-disable-line react-hooks/exhaustive-deps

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
    const timer = setTimeout(() => document.addEventListener('click', handleOutside), 0);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', handleOutside);
    };
  }, [pickerOpen]);

  useEffect(() => {
    if (!pickerOpen) return;
    const raf = requestAnimationFrame(() => {
      const btn = addMonthBtnRef.current;
      const pk = pickerRef.current;
      if (!btn || !pk) return;
      const rect = btn.getBoundingClientRect();
      setPickerPos({
        left: Math.min(rect.left, window.innerWidth - pk.offsetWidth - 10),
        top: rect.top - pk.offsetHeight - 8,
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

  const updateField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const updateCustomTest = (testId, value) => {
    setForm((prev) => ({
      ...prev,
      customTests: { ...(prev.customTests || {}), [testId]: value },
    }));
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

  const activePickerYear = pickerYear ?? 2026;
  const usedThisYear = selectedPlayer
    ? new Set(
        selectedPlayer.months
          .filter((m) => (m.year || activePickerYear) === activePickerYear)
          .map((m) => m.label)
      )
    : new Set();
  const availCount = monthsList.filter((mn) => !usedThisYear.has(mn)).length;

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
                      Roster 12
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
                      {selectedPlayer.inRoster ? 'In Roster 12' : 'Add to Roster 12'}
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
                  const hasData = m.att !== '' || m.shoot2 !== '' || m.beep !== '' || m.eff !== '';
                  const yr = m.year || fallbackYear;
                  const label = uniqueYears.length > 1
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
                    onClick={() => setPickerOpen((prev) => !prev)}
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
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                        Read-only mode: Coaches cannot edit player data.
                      </div>
                    )}

                    <div className="asmt-tabs">
                      <button
                        type="button"
                        className={`asmt-tab${activeTab === 'attendance' ? ' active' : ''}`}
                        onClick={() => setActiveTab('attendance')}
                      >
                        Attendance
                      </button>
                      <button
                        type="button"
                        className={`asmt-tab${activeTab === 'shooting' ? ' active' : ''}`}
                        onClick={() => setActiveTab('shooting')}
                      >
                        Shooting
                      </button>
                      <button
                        type="button"
                        className={`asmt-tab${activeTab === 'physical' ? ' active' : ''}`}
                        onClick={() => setActiveTab('physical')}
                      >
                        Physical
                      </button>
                      {selectedPlayer.inRoster && (
                        <button
                          type="button"
                          className={`asmt-tab${activeTab === 'scores' ? ' active' : ''}`}
                          onClick={() => setActiveTab('scores')}
                        >
                          Scores
                        </button>
                      )}
                    </div>

                    <div
                      className="asmt-panel"
                      id="asmt-attendance"
                      style={{ display: activeTab === 'attendance' ? '' : 'none' }}
                    >
                      <div className="mc-head">
                        <span className="mc-title">
                          Attendance · {activeMonth.label} {monthMeta.mYear}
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
                              Synced from attendance · {monthMeta.teamSessionsCount} sessions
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

                    <InputShootingTab
                      visible={activeTab === 'shooting'}
                      activeMonth={activeMonth}
                      mYear={monthMeta.mYear}
                      isCoach={isCoach}
                      form={form}
                      updateField={updateField}
                      sh2={sh2}
                      sh3={sh3}
                      shFT={shFT}
                      lv2pt={lv2pt}
                      lv3pt={lv3pt}
                      lvFT={lvFT}
                    />

                    <InputPhysicalScoresTab
                      activeTab={activeTab}
                      activeMonth={activeMonth}
                      monthMeta={monthMeta}
                      selectedPlayer={selectedPlayer}
                      isCoach={isCoach}
                      form={form}
                      updateField={updateField}
                      updateCustomTest={updateCustomTest}
                      lvBeep={lvBeep}
                      lvIll={lvIll}
                      vo2Val={vo2Val}
                      vo2Label={vo2Label}
                      lvEff={lvEff}
                      lvRub={lvRub}
                      bridge={bridge}
                    />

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
                        <button
                          type="button"
                          className="btn-save"
                          onClick={() => bridge.saveMonth({ ...form, hasAbsData: Boolean(monthMeta?.hasAbsData) })}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: 5 }}>
                            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                            <polyline points="17 21 17 13 7 13 7 21" />
                            <polyline points="7 3 7 8 15 8" />
                          </svg>
                          Save {activeMonth.label}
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
                    <div style={{ fontWeight: 600, color: '#EAD7CE', marginBottom: 4 }}>
                      No monthly data yet
                    </div>
                    <div>
                      Click <strong style={{ color: '#E8B800' }}>+ Month</strong> above to start adding a month.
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

        <div>
          <InputSummaryStrip
            selectedPlayer={selectedPlayer}
            stripTotals={stripTotals}
            stripPct={stripPct}
            stripBarBg={stripBarBg}
            monthScores={monthScores}
            onDeletePlayer={() => bridge.deleteCurrentPlayer()}
          />
        </div>
      </div>

      {pickerOpen && selectedPlayer && !isCoach && (
        <InputMonthPicker
          pickerRef={pickerRef}
          pickerPos={pickerPos}
          pickerYear={pickerYear}
          setPickerYear={setPickerYear}
          monthsList={monthsList}
          usedThisYear={usedThisYear}
          availCount={availCount}
          onSelectMonth={(mn) => {
            setPickerOpen(false);
            bridge.addMonth(selectedPlayer.id, mn, pickerYear);
          }}
        />
      )}
    </>,
    target
  );
}
