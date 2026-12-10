'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// Modal Bulk Month Manager dipindahkan dari public/js/features/bulk-manager.js + app/body_markup.html.
// State & mutasi data pemain tetap di bulk-manager.js lewat window.__mapBulkMonthBridge;
// komponen ini merender UI modal ke document.body via createPortal.

export default function BulkMonthModal() {
  const [bridge, setBridge] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let raf;
    let tries = 0;
    const tick = () => {
      const b = window.__mapBulkMonthBridge;
      if (b) setBridge(prev => prev || b);
      tries += 1;
      if (!b && tries < 600) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const refresh = () => setVersion(v => v + 1);
    window.__mapBulkMonthRefresh = refresh;
    return () => {
      if (window.__mapBulkMonthRefresh === refresh) delete window.__mapBulkMonthRefresh;
    };
  }, []);

  if (!bridge || typeof document === 'undefined') return null;

  const state = bridge.getState();
  if (!state.open) return null;

  const entries = state.tab === 'del' ? bridge.getDeleteEntries() : [];
  const months = bridge.getMonths();
  const years = bridge.getYearOptions();
  const addPreview = state.tab === 'add' ? bridge.getAddPreview(state.addMonth, state.addYear) : null;

  return createPortal(
    <div
      id="bulk-month-bg"
      style={{
        display: 'flex',
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,.7)',
        zIndex: 900,
        alignItems: 'center',
        justifyContent: 'center',
        backdropFilter: 'blur(4px)'
      }}
      onClick={e => {
        if (e.target === e.currentTarget) bridge.close();
      }}
    >
      <div
        style={{
          background: '#111E3C',
          border: '1px solid rgba(245,197,24,.2)',
          borderRadius: 16,
          padding: 24,
          width: 'min(520px,94vw)',
          maxHeight: '85vh',
          overflowY: 'auto',
          boxShadow: '0 8px 48px rgba(0,0,0,.7)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div>
            <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 900, fontSize: '1.2rem', letterSpacing: '.06em', color: '#E8B800' }}>
              ⚙ KELOLA SEMUA BULAN
            </div>
            <div style={{ fontSize: '.68rem', color: '#D8B8BD', marginTop: 2 }}>
              Hapus atau tambah bulan untuk seluruh pemain sekaligus
            </div>
          </div>
          <button
            type="button"
            onClick={() => bridge.close()}
            style={{ background: 'none', border: 'none', color: '#D8B8BD', fontSize: '1.4rem', cursor: 'pointer', padding: '4px 8px', lineHeight: 1 }}
          >
            ×
          </button>
        </div>

        {/* Tab: Hapus / Tambah */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
          <button
            type="button"
            id="bmt-del"
            className={state.tab === 'del' ? 'btn-add' : 'btn-ghost'}
            onClick={() => bridge.setTab('del')}
            style={{ flex: 1, fontSize: '.75rem' }}
          >
            🗑 Hapus Bulan
          </button>
          <button
            type="button"
            id="bmt-add"
            className={state.tab === 'add' ? 'btn-add' : 'btn-ghost'}
            onClick={() => bridge.setTab('add')}
            style={{ flex: 1, fontSize: '.75rem' }}
          >
            ＋ Tambah Bulan
          </button>
        </div>

        {/* Panel Hapus */}
        {state.tab === 'del' ? (
          <div id="bm-panel-del">
            <div style={{ fontSize: '.68rem', color: '#EAD7CE', marginBottom: 10 }}>
              Daftar bulan yang ada di <strong>minimal 1 pemain</strong>. Klik hapus untuk menghapus bulan tersebut dari <em>semua pemain</em>.
            </div>
            {entries.length ? (
              <div id="bm-month-list" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {entries.map(e => {
                  const hasAtt = e.withAtt > 0;
                  const hasAsm = e.withAsm > 0;
                  return (
                    <div
                      key={`${e.label}|${e.year}`}
                      style={{
                        padding: '10px 14px',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,.03)',
                        border: '1px solid rgba(255,255,255,.07)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 800, fontSize: '.95rem', color: '#FAF0E6' }}>
                            {e.label} {e.year}
                          </div>
                          <div style={{ fontSize: '.62rem', color: '#D8B8BD', marginTop: 2 }}>
                            {e.count} pemain
                            {hasAtt ? (
                              <span style={{ color: '#FDBA74', marginLeft: 6 }}>· ⚠ {e.withAtt} punya absensi</span>
                            ) : (
                              <span style={{ color: '#5A8A5A', marginLeft: 6 }}>· absensi kosong</span>
                            )}
                            {hasAsm ? (
                              <span style={{ color: '#FDBA74', marginLeft: 6 }}>· ⚠ {e.withAsm} punya assessment</span>
                            ) : (
                              <span style={{ color: '#5A8A5A', marginLeft: 6 }}>· assessment kosong</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => bridge.bulkDeleteMonthData(e.label, e.year, 'att')}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 6,
                            border: `1px solid ${hasAtt ? 'rgba(59,130,246,.4)' : 'rgba(59,130,246,.15)'}`,
                            background: hasAtt ? 'rgba(59,130,246,.12)' : 'rgba(59,130,246,.04)',
                            color: hasAtt ? '#93C5FD' : '#6B9FD4',
                            fontSize: '.68rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          📅 Hapus Absensi
                        </button>
                        <button
                          type="button"
                          onClick={() => bridge.bulkDeleteMonthData(e.label, e.year, 'asm')}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 6,
                            border: `1px solid ${hasAsm ? 'rgba(167,139,250,.4)' : 'rgba(167,139,250,.15)'}`,
                            background: hasAsm ? 'rgba(167,139,250,.12)' : 'rgba(167,139,250,.04)',
                            color: hasAsm ? '#C4B5FD' : '#9B8FD4',
                            fontSize: '.68rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          📊 Hapus Assessment
                        </button>
                        <button
                          type="button"
                          onClick={() => bridge.bulkDeleteMonth(e.label, e.year)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 6,
                            border: `1px solid ${(hasAtt || hasAsm) ? 'rgba(239,68,68,.3)' : 'rgba(239,68,68,.15)'}`,
                            background: (hasAtt || hasAsm) ? 'rgba(239,68,68,.1)' : 'rgba(239,68,68,.04)',
                            color: (hasAtt || hasAsm) ? '#FCA5A5' : '#F87171',
                            fontSize: '.68rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          🗑 Hapus Bulan
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div id="bm-empty" style={{ padding: 24, textAlign: 'center', color: '#D8B8BD', fontSize: '.8rem' }}>
                ✓ Tidak ada bulan di data pemain saat ini.
              </div>
            )}
          </div>
        ) : null}

        {/* Panel Tambah */}
        {state.tab === 'add' ? (
          <div id="bm-panel-add">
            <div style={{ fontSize: '.68rem', color: '#EAD7CE', marginBottom: 12 }}>
              Tambah bulan kosong ke <strong>semua pemain</strong> sekaligus. Bulan yang sudah ada di pemain tersebut akan dilewati.
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, alignItems: 'center' }}>
              <select
                id="bm-add-month"
                value={state.addMonth}
                onChange={e => bridge.setAddMonth(e.target.value)}
                style={{
                  flex: 1,
                  background: '#0D1B36',
                  border: '1px solid rgba(255,255,255,.12)',
                  borderRadius: 8,
                  color: '#FAF0E6',
                  padding: '8px 10px',
                  fontSize: '.8rem'
                }}
              >
                <option value="">— pilih bulan —</option>
                {months.map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              <select
                id="bm-add-year"
                value={state.addYear}
                onChange={e => bridge.setAddYear(Number(e.target.value))}
                style={{
                  width: 90,
                  background: '#0D1B36',
                  border: '1px solid rgba(255,255,255,.12)',
                  borderRadius: 8,
                  color: '#FAF0E6',
                  padding: '8px 10px',
                  fontSize: '.8rem'
                }}
              >
                {years.map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <div id="bm-add-preview" style={{ fontSize: '.7rem', color: '#D8B8BD', marginBottom: 12, minHeight: 20 }}>
              {addPreview && state.addMonth ? (
                addPreview.willAdd > 0 ? (
                  <>
                    <span style={{ color: '#2ECC71' }}>＋ {addPreview.willAdd} pemain</span> akan ditambahkan bulan{' '}
                    <strong>{state.addMonth} {state.addYear}</strong>
                    {addPreview.alreadyHave > 0 ? (
                      <span style={{ color: '#D8B8BD' }}> · {addPreview.alreadyHave} pemain sudah punya, dilewati</span>
                    ) : null}
                  </>
                ) : (
                  <span style={{ color: '#FDBA74' }}>
                    ⚠ Semua {addPreview.totalPlayers} pemain sudah punya bulan {state.addMonth} {state.addYear}. Tidak ada yang ditambahkan.
                  </span>
                )
              ) : null}
            </div>
            <button type="button" className="btn-save" style={{ width: '100%' }} onClick={() => bridge.bulkAddMonth()}>
              ＋ Tambah ke Semua Pemain
            </button>
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
