import { formatPts } from './inputHelpers';

export default function InputShootingTab({
  visible,
  activeMonth,
  mYear,
  isCoach,
  form,
  updateField,
  sh2,
  sh3,
  shFT,
  lv2pt,
  lv3pt,
  lvFT,
}) {
  const rows = [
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
  ];

  return (
    <div
      className="asmt-panel"
      id="asmt-shooting"
      style={{ display: visible ? '' : 'none' }}
    >
      <div className="mc-head">
        <span className="mc-title">
          🎯 Shooting Test — {activeMonth.label} {mYear}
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

      {rows.map((row) => (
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
                ...(row.calc.invalid ? { borderColor: 'rgba(239,68,68,0.7)' } : {}),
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
  );
}
