export function InputSummaryStrip({
  selectedPlayer,
  stripTotals,
  stripPct,
  stripBarBg,
  monthScores,
  onDeletePlayer,
}) {
  if (!selectedPlayer || !stripTotals) return null;

  return (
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
          onClick={onDeletePlayer}
        >
          Delete Player
        </button>
      </div>
    </div>
  );
}

export function InputMonthPicker({
  pickerRef,
  pickerPos,
  pickerYear,
  setPickerYear,
  monthsList,
  usedThisYear,
  availCount,
  onSelectMonth,
}) {
  return (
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
              onClick={() => onSelectMonth(mn)}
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
  );
}
