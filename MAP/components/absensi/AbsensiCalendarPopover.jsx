'use client';

import { DAY_NAMES, MONTH_NAMES } from './absensiHelpers';

export default function AbsensiCalendarPopover({
  calAnchorRef,
  calOpen,
  setCalOpen,
  pickMonth,
  setPickMonth,
  pickYear,
  pickTeam,
  teamLabel,
  hari,
  monthNum,
  sessionsForTeam,
  bridge,
}) {
  let calendar = null;
  if (pickMonth) {
    const mn = monthNum[pickMonth] || 1;
    const daysInMonth = new Date(pickYear, mn, 0).getDate();
    const firstDow = new Date(pickYear, mn - 1, 1).getDay();
    const existing = new Set(
      sessionsForTeam(pickTeam)
        .filter((s) => s.month === pickMonth && (!s.year || s.year === pickYear))
        .map((s) => s.date)
    );
    const cells = [];
    DAY_NAMES.forEach((d) => cells.push(<div className="abs-cal-dow" key={`dow-${d}`}>{d}</div>));
    for (let i = 0; i < firstDow; i++) cells.push(<div className="abs-cal-empty" key={`empty-${i}`}></div>);
    for (let d = 1; d <= daysInMonth; d++) {
      const hasSess = existing.has(d);
      const dow = new Date(pickYear, mn - 1, d).getDay();
      const isWeekend = dow === 0 || dow === 6;
      cells.push(
        <button
          type="button"
          key={`day-${d}`}
          className={`abs-cal-day${hasSess ? ' has-session' : ''}${isWeekend ? ' weekend' : ''}`}
          title={`${hari[dow]}, ${d} ${pickMonth} ${pickYear} · ${teamLabel[pickTeam] || ''}${hasSess ? ' · click to remove' : ' · click to add'}`}
          onClick={() => bridge.toggleSession(pickTeam, pickMonth, d, pickYear)}
        >{d}</button>
      );
    }
    calendar = (
      <div id="abs-cal-wrap" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ fontSize: '.58rem', color: '#EAD7CE', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em' }}>
            Date · <span id="abs-cal-month-label" style={{ color: '#E8B800' }}>{pickMonth} {pickYear}</span>
          </div>
          <div style={{ fontSize: '.56rem', color: '#D8B8BD', fontStyle: 'italic' }}>click to add/remove</div>
        </div>
        <div id="abs-cal-grid" className="abs-cal-grid">{cells}</div>
      </div>
    );
  }

  return (
    <div ref={calAnchorRef} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      <button
        type="button"
        className={`cat-sel abs-cal-trigger${calOpen ? ' active' : ''}`}
        onClick={() => {
          if (!pickMonth) setPickMonth(MONTH_NAMES[new Date().getMonth()]);
          setCalOpen((o) => !o);
        }}
        aria-expanded={calOpen}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: 5 }}>
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
        + Session ({pickMonth ? pickMonth.slice(0, 3) : 'Date'})
      </button>

      {calOpen && pickMonth ? (
        <div className="abs-cal-popover" role="dialog" aria-label="Training Session Calendar">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, paddingBottom: 6, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            <span style={{ fontSize: '.64rem', fontWeight: 700, color: '#EAD7CE', textTransform: 'uppercase', letterSpacing: '.08em' }}>
              + Session · <span style={{ color: '#E8B800' }}>{teamLabel[pickTeam] || ''}</span>
            </span>
            <button
              type="button"
              onClick={() => setCalOpen(false)}
              aria-label="Close calendar"
              style={{ background: 'transparent', border: 'none', color: '#C29BA2', cursor: 'pointer', padding: '2px 4px', lineHeight: 1, display: 'inline-flex', alignItems: 'center' }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
          <div style={{ marginBottom: 10 }}>
            <select
              id="abs-month-select"
              className="cat-sel"
              aria-label="Session Month"
              style={{ width: '100%', minHeight: 30, fontSize: '.76rem', padding: '4px 8px' }}
              value={pickMonth || ''}
              onChange={(e) => setPickMonth(e.target.value)}
            >
              {MONTH_NAMES.map((m) => (
                <option key={m} value={m}>{m} {pickYear}</option>
              ))}
            </select>
          </div>
          {calendar}
        </div>
      ) : null}
    </div>
  );
}
