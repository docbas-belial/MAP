'use client';

import { getKpiAttDefaults, monthToDraft, pctLabel } from './assessmentHelpers';

const hdrColStyle = {
  padding: '6px 4px',
  fontSize: '.6rem',
  color: '#D8B8BD',
  textTransform: 'uppercase',
  letterSpacing: '.07em',
  textAlign: 'center',
  fontWeight: 600,
  borderBottom: '1px solid rgba(255,255,255,.06)',
};

const catHdrStyle = {
  textAlign: 'center',
  padding: '6px 4px',
  fontSize: '.62rem',
  fontWeight: 700,
  borderBottom: '1px solid rgba(255,255,255,.1)',
};

export default function AssessmentTable({
  bridge,
  group,
  month,
  year,
  monthLabel,
  drafts,
  readOnly,
  show2pt,
  show3pt,
  showFt,
  orderedPhysTests,
  shootColCount,
  physColCount,
  setField,
  setCustomField,
}) {
  const dis = readOnly ? { opacity: 0.5, cursor: 'not-allowed' } : undefined;

  const renderShotCell = (p, draft, m, type, storedKey, madeKey, attKey) => (
    <td className="asmt-shot-cell">
      <div className="asmt-shot-row">
        <input
          className="asmt-inp"
          id={`asmt-${p.id}-${type}-made`}
          type="number" inputMode="numeric" min="0" max="999" placeholder="M"
          value={draft[madeKey]}
          disabled={readOnly}
          style={dis}
          onChange={(e) => setField(p, madeKey, e.target.value)}
        />
        <span className="asmt-shot-sep">/</span>
        <input
          className="asmt-inp"
          id={`asmt-${p.id}-${type}-att`}
          type="number" inputMode="numeric" min="0" max="999" placeholder="A"
          value={draft[attKey]}
          disabled={readOnly}
          style={dis}
          onChange={(e) => setField(p, attKey, e.target.value)}
        />
      </div>
      <div className="asmt-pct-badge" id={`asmt-${p.id}-${type}-pct`}>
        {pctLabel(draft[madeKey], draft[attKey], m ? m[storedKey] : '')}
      </div>
    </td>
  );

  const renderRow = (p) => {
    const m = month ? bridge.findMonth(p, month, year) : null;
    const draft = drafts[p.id] || monthToDraft(m, getKpiAttDefaults(p));
    const vo2 = draft.beep !== '' ? bridge.calcVO2(draft.beep, draft.shuttle) : '';
    const vo2Label = vo2 !== '' && vo2 != null
      ? parseFloat(vo2).toFixed(1)
      : (m && +m.vo2 > 0 ? parseFloat(m.vo2).toFixed(1) : '—');

    return (
      <tr key={p.id}>
        <td
          className="asmt-sticky-col"
          style={{ padding: '6px 10px', minWidth: 110, borderBottom: '1px solid rgba(255,255,255,.04)' }}
        >
          <div className="asmt-player-name">
            {p.nama}
            {m ? <span style={{ fontSize: '.55rem', color: '#2ECC71', marginLeft: 4 }}>●</span> : null}
          </div>
          <div className="asmt-player-cat">
            {(p.grade || '') + (p.grade && p.gender ? ' · ' : '') + (p.gender === 'Putra' ? 'Boys' : 'Girls') + (p.team ? ' · ' + p.team : '')}
          </div>
        </td>
        {show2pt && renderShotCell(p, draft, m, '2pt', 'shoot2', 's2m', 's2a')}
        {show3pt && renderShotCell(p, draft, m, '3pt', 'shoot3', 's3m', 's3a')}
        {showFt && renderShotCell(p, draft, m, 'ft', 'shootFT', 'ftm', 'fta')}
        {orderedPhysTests.map((t) => {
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
                  onChange={(e) => setField(p, 'beep', e.target.value)}
                />
                {' '}
                <input
                  className="asmt-phys-inp"
                  id={`asmt-${p.id}-shuttle`}
                  type="number" inputMode="numeric" min="1" max="20" step="1" placeholder="Sht"
                  value={draft.shuttle}
                  disabled={readOnly}
                  style={{ width: 30, ...(dis || {}) }}
                  onChange={(e) => setField(p, 'shuttle', e.target.value)}
                />
              </td>,
              <td key="vo2max" className="asmt-shot-cell" style={{ textAlign: 'center', minWidth: 50 }}>
                <span
                  id={`asmt-${p.id}-vo2disp`}
                  style={{ color: '#F5C518', fontFamily: 'Barlow Condensed,sans-serif', fontWeight: 700, fontSize: '.82rem' }}
                >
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
                  onChange={(e) => setField(p, 'ill', e.target.value)}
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
                onChange={(e) => setCustomField(p, t.id, e.target.value)}
              />
            </td>
          );
        })}
      </tr>
    );
  };

  return (
    <div className="asmt-table-wrap">
      <table className="asmt-tbl">
        <thead>
          <tr>
            <th
              rowSpan="2"
              className="asmt-sticky-col"
              style={{ textAlign: 'left', padding: '8px 10px', color: '#E8B800', fontSize: '.65rem', textTransform: 'uppercase', letterSpacing: '.08em', borderRight: '1px solid rgba(255,255,255,.06)' }}
            >
              Player<br /><span style={{ color: '#C29BA2', fontWeight: 400 }}>{monthLabel}</span>
            </th>
            {shootColCount > 0 && <th colSpan={shootColCount} style={{ ...catHdrStyle, color: '#F5C518' }}>Shooting Test</th>}
            {physColCount > 0 && <th colSpan={physColCount} style={{ ...catHdrStyle, color: '#2ECC71', borderLeft: '1px solid rgba(255,255,255,.06)' }}>Physical Test</th>}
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
                  <th key="vo2max" style={{ ...hdrColStyle, color: '#F5C518' }}>VO2max<br /><span style={{ fontSize: '.52rem', opacity: 0.75 }}>ml/kg/min</span></th>,
                ];
              }
              return (
                <th key={t.id} style={{ ...hdrColStyle, ...leftBorder }}>
                  {t.label.replace(/\s*\(.*?\)\s*/g, '')}<br />
                  <span style={{ fontSize: '.52rem', opacity: 0.75 }}>{t.unit}</span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {group.length ? group.map(renderRow) : (
            <tr>
              <td colSpan={1 + shootColCount + physColCount} style={{ textAlign: 'center', padding: 24, color: '#C29BA2', fontSize: '.78rem' }}>
                No players match this category filter. Try switching to All or another category.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
