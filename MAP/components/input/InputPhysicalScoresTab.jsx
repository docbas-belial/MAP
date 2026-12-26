import { EXTRA_PHYS_TESTS, RUBRIC_CATS, formatPts } from './inputHelpers';

export default function InputPhysicalScoresTab({
  activeTab,
  activeMonth,
  monthMeta,
  selectedPlayer,
  isCoach,
  form,
  updateField,
  updateCustomTest,
  lvBeep,
  lvIll,
  vo2Val,
  vo2Label,
  lvEff,
  lvRub,
  bridge,
}) {
  return (
    <>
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
    </>
  );
}
