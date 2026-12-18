'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// ════════════ MODAL DOWNLOAD JPG (Assessment & Attendance) ════════════
// Dibuka lewat window.openDownloadJpgModal(config) dari AssessmentView / AbsensiView.
// Membangun tabel report (offscreen) untuk bulan terpilih lalu mengekspor ke JPG
// memakai html2canvas (CDN di app/layout.js). Output: gabung 1 file atau per bulan.
//
// config = {
//   type: 'assessment' | 'attendance',
//   year: <number>,                 // tahun default
//   context: '<label filter>',      // subtitle di header report
//   filters: { cat, gender, age, school, teamFilter } // konteks filter aktif view
// }

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const F = "'Barlow Condensed',sans-serif";
const JPG_QUALITY = 0.92;

let openConfig = null;

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'data';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ── Gaya report (inline <style> supaya konsisten & aman untuk html2canvas) ──
const REPORT_CSS = `
.rpt-wrap{background:#1B070B;padding:26px 30px;width:max-content;color:#FAF0E6;font-family:'Barlow Condensed',sans-serif;}
.rpt-brand{font-family:'Bebas Neue',sans-serif;font-size:22px;letter-spacing:4px;color:#F5C518;line-height:1;}
.rpt-brand-sub{font-size:9px;letter-spacing:3px;color:#EAD7CE;text-transform:uppercase;margin-top:3px;}
.rpt-rule{height:1px;background:rgba(255,255,255,.14);margin:14px 0;}
.rpt-block{margin-bottom:24px;}
.rpt-block:last-child{margin-bottom:0;}
.rpt-hdr{font-size:20px;font-weight:800;letter-spacing:.08em;color:#E8B800;text-transform:uppercase;}
.rpt-sub{font-size:11px;color:#EAD7CE;margin-top:2px;letter-spacing:.04em;}
.rpt-meta{font-size:10px;color:#D8B8BD;margin-top:8px;margin-bottom:10px;}
.rpt-table{border-collapse:collapse;width:max-content;font-size:13px;}
.rpt-table th{background:rgba(18,4,7,.85);color:#EAD7CE;font-size:10px;letter-spacing:.08em;text-transform:uppercase;padding:7px 10px;border:1px solid rgba(255,255,255,.09);white-space:nowrap;text-align:center;}
.rpt-table th.rpt-l{text-align:left;}
.rpt-table td{padding:6px 10px;border:1px solid rgba(255,255,255,.06);white-space:nowrap;text-align:center;vertical-align:middle;}
.rpt-table td.rpt-l{text-align:left;}
.rpt-table tbody tr:nth-child(even) td{background:rgba(255,255,255,.025);}
.rpt-name{font-weight:700;color:#FAF0E6;font-size:14px;}
.rpt-name-sub{font-size:10px;color:#D8B8BD;margin-top:1px;}
.rpt-team-hdr{font-size:16px;font-weight:800;color:#E8B800;letter-spacing:.06em;text-transform:uppercase;}
.rpt-note{font-size:11px;color:#D8B8BD;font-style:italic;padding:8px 0;}
.rpt-badge{display:inline-block;min-width:26px;padding:2px 6px;border-radius:5px;font-weight:800;font-size:12px;text-align:center;}
.rpt-b-H{background:rgba(46,204,113,.2);color:#2ECC71;border:1px solid rgba(46,204,113,.35);}
.rpt-b-S{background:rgba(239,68,68,.18);color:#FCA5A5;border:1px solid rgba(239,68,68,.3);}
.rpt-b-I{background:rgba(245,197,24,.15);color:#E8B800;border:1px solid rgba(245,197,24,.3);}
.rpt-b-A{background:rgba(74,88,153,.25);color:#EAD7CE;border:1px solid rgba(74,88,153,.35);}
.rpt-sum{font-weight:800;font-size:14px;}
.rpt-pct-hi{color:#2ECC71;}.rpt-pct-md{color:#E8B800;}.rpt-pct-lo{color:#E8445A;}
.rpt-empty{font-size:11px;color:#D8B8BD;padding:10px 2px;}
`;

const REPORT_HEADER = `
  <div class="rpt-brand">MY ASSESSMENT PERFORMANCE</div>
  <div class="rpt-brand-sub">Mighty Olifant — Basketball Tracker</div>
  <div class="rpt-rule"></div>
`;

// ── Helper nilai ──
const shotCell = (made, att, pct) => {
  const m = String(made ?? '').trim();
  const a = String(att ?? '').trim();
  if (!m && !a) return '—';
  return `${m || '0'}/${a || '0'}${pct ? ' · ' + pct + '%' : ''}`;
};
const dash = v => (v === '' || v == null) ? '—' : String(v);


// ── Builder report ASSESSMENT (HTML string per bulan) ──
function assessmentHTML(month, year, filters, context) {
  const b = window.__mapAssessmentBridge;
  if (!b) return null;
  const cat = filters.cat, gender = filters.gender, school = filters.school, age = filters.age;
  // Sama seperti guard needsSelection di AssessmentView.
  if (cat === 'none' && school === 'all' && age === 'all') return null;

  const group = b.teamPlayers(cat, gender, school, age) || [];
  if (!group.length) return null;

  const rows = group.map(p => {
    const m = b.findMonth(p, month, year);
    const vo2 = (m && m.vo2 !== '' && m.vo2 != null)
      ? m.vo2
      : (m && m.beep ? b.calcVO2(m.beep, m.shuttle) : '');
    return `<tr>
      <td class="rpt-l"><div class="rpt-name">${esc(p.nama)}</div><div class="rpt-name-sub">${esc((p.grade || '') + (p.grade && p.gender ? ' · ' : '') + (p.gender === 'Putra' ? '🔵' : '🟠') + ' ' + (p.team || ''))}</div></td>
      <td>${m ? shotCell(m.shoot2Made, m.shoot2Att, m.shoot2) : '—'}</td>
      <td>${m ? shotCell(m.shoot3Made, m.shoot3Att, m.shoot3) : '—'}</td>
      <td>${m ? shotCell(m.ftMade, m.ftAtt, m.shootFT) : '—'}</td>
      <td>${m && m.beep ? dash(m.beep) + (m.shuttle ? ' / ' + dash(m.shuttle) : '') : '—'}</td>
      <td>${vo2 ? dash(vo2) : '—'}</td>
      <td>${m && m.illinois ? dash(m.illinois) + ' s' : '—'}</td>
    </tr>`;
  }).join('');

  return `
    <div class="rpt-block">
      <div class="rpt-hdr">📋 Assessment — ${esc(month)} ${year}</div>
      <div class="rpt-sub">${esc(context || '')}</div>
      <div class="rpt-meta">${group.length} pemain</div>
      <table class="rpt-table">
        <thead>
          <tr>
            <th class="rpt-l">Player</th>
            <th>2-Point<br>Made / Att</th>
            <th>3-Point<br>Made / Att</th>
            <th>Free Throw<br>Made / Att</th>
            <th>Beep Lvl<br>+ Shuttle</th>
            <th>VO2max<br>ml/kg/min</th>
            <th>Agility<br>Seconds</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

// ── Builder report ATTENDANCE (HTML string per bulan, 1+ tabel tim) ──
function attendanceHTML(month, year, filters, context) {
  const b = window.__mapAbsensiBridge;
  if (!b) return null;
  const cat = filters.cat, school = filters.school, age = filters.age;

  const players = b.getPlayers() || [];
  const teams = b.getTeams() || [];
  const teamKeyOf = b.teamKeyOf;
  const sessionsForTeam = b.sessionsForTeam;
  const teamLabel = b.getTeamLabel() || {};
  const matchSchool = typeof window.matchSchool === 'function' ? window.matchSchool : () => true;
  const matchGrade = typeof window.matchGradeFilter === 'function' ? window.matchGradeFilter : () => true;
  const yearOf = s => s.year || new Date().getFullYear();

  // Sama seperti guard needsSelection di AbsensiView.
  if (cat === 'none' && school === 'all' && age === 'all') return null;

  const teamKeys = (filters.teamFilter && filters.teamFilter !== 'all' && filters.teamFilter !== 'none')
    ? [filters.teamFilter]
    : teams.map(t => t.key);

  let html = '';
  teamKeys.forEach(key => {
    const sesses = sessionsForTeam(key)
      .filter(s => s.month === month && yearOf(s) === year)
      .sort((a, b2) => a.date - b2.date);
    const gPlayers = players.filter(p => !p.__absSessions && teamKeyOf(p) === key && matchSchool(p, school) && matchGrade(p.kelas, age));
    if (!gPlayers.length && !sesses.length) return;

    const statsOf = p => {
      let H = 0, S = 0, I = 0, A = 0;
      sesses.forEach(s => {
        const v = (p.attendance || {})[s.id] || '';
        if (v === 'H') H++; else if (v === 'S') S++; else if (v === 'I') I++; else if (v === 'A') A++;
      });
      const pct = sesses.length ? Math.round((H / sesses.length) * 100) : 0;
      return { pct, H, S, I, A };
    };

    const ths = sesses.map(s =>
      `<th style="min-width:54px">${esc(String(s.date))}<div style="font-weight:600;font-size:9px;color:#D8B8BD;text-transform:capitalize">${esc(String(s.day || ''))}</div></th>`
    ).join('');

    const trs = gPlayers.map(p => {
      const st = statsOf(p);
      const cls = st.pct >= 85 ? 'rpt-pct-hi' : st.pct >= 70 ? 'rpt-pct-md' : 'rpt-pct-lo';
      const cells = sesses.map(s => {
        const v = (p.attendance || {})[s.id] || '';
        return v ? `<td><span class="rpt-badge rpt-b-${v}">${v}</span></td>` : `<td><span style="color:#D8B8BD">—</span></td>`;
      }).join('');
      return `<tr>
        <td class="rpt-l"><div class="rpt-name">${esc(p.nama)}</div><div class="rpt-name-sub">${esc((p.kelas || '') + (p.kelas && p.team ? ' · ' : '') + (p.team || '') + ' ' + (p.gender || ''))}</div></td>
        ${cells}
        <td><span class="rpt-sum ${cls}">${st.pct}%</span><div style="font-size:9px;color:#EAD7CE">${st.H}H·${st.S}S·${st.I}I·${st.A}A</div></td>
      </tr>`;
    }).join('');

    const label = teamLabel[key] || key;
    html += `
      <div class="rpt-block">
        <div class="rpt-team-hdr">✅ ${esc(label)} — ${esc(month)} ${year}</div>
        <div class="rpt-sub">${esc(context || '')}</div>
        <div class="rpt-meta">${sesses.length} sesi · ${gPlayers.length} pemain</div>
        ${sesses.length && gPlayers.length
          ? `<table class="rpt-table"><thead><tr><th class="rpt-l">Player</th>${ths}<th>Summary</th></tr></thead><tbody>${trs}</tbody></table>`
          : `<div class="rpt-empty">Tidak ada data absensi untuk bulan ini.</div>`}
      </div>`;
  });

  return html || null;
}

// ── Bangun kontainer offscreen + capture + download ──
function buildContainer(innerHTML) {
  const div = document.createElement('div');
  div.style.cssText = 'position:absolute;left:-99999px;top:0;width:max-content;';
  div.innerHTML = `<style>${REPORT_CSS}</style>${REPORT_HEADER}${innerHTML}`;
  return div;
}

async function captureNode(node) {
  const h2c = window.html2canvas;
  if (typeof h2c !== 'function') throw new Error('html2canvas belum siap');
  const canvas = await h2c(node, {
    backgroundColor: '#1B070B',
    scale: 2,
    useCORS: true,
    logging: false
  });
  return canvas.toDataURL('image/jpeg', JPG_QUALITY);
}

function triggerDownload(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// ════════════ KOMPONEN ════════════
export default function DownloadJpgModal() {
  const [config, setConfig] = useState(null);
  const [year, setYear] = useState(0);
  const [selected, setSelected] = useState([]);
  const [mode, setMode] = useState('combined');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    window.openDownloadJpgModal = cfg => {
      const c = cfg || null;
      openConfig = c;
      setConfig(c);
      setYear((c && c.year) || new Date().getFullYear());
      setSelected(c ? [MONTHS[new Date().getMonth()]] : []);
      setMode('combined');
      setBusy(false);
      setStatus('');
    };
    return () => { delete window.openDownloadJpgModal; };
  }, []);

  if (!config || typeof document === 'undefined') return null;

  const close = () => { if (!busy) { openConfig = null; setConfig(null); } };

  const doDownload = async () => {
    if (!config || busy) return;
    if (!selected.length) { setStatus('⚠ Pilih minimal 1 bulan.'); return; }

    setBusy(true);
    const type = config.type;
    const filters = config.filters || {};
    const ordered = MONTHS.filter(m => selected.includes(m));
    const baseName = (type === 'assessment' ? 'assessment' : 'attendance') + '_' + slug(config.context || '');

    try {
      if (mode === 'combined') {
        setStatus('⏳ Membuat gambar...');
        const blocks = [];
        for (const m of ordered) {
          const inner = type === 'assessment'
            ? assessmentHTML(m, year, filters, config.context)
            : attendanceHTML(m, year, filters, config.context);
          if (inner) blocks.push(inner);
        }
        if (!blocks.length) { setStatus('⚠ Tidak ada data untuk bulan terpilih.'); return; }
        const node = buildContainer(blocks.join(''));
        document.body.appendChild(node);
        try {
          const dataUrl = await captureNode(node);
          triggerDownload(dataUrl, baseName + '_combined_' + year + '.jpg');
          setStatus('✓ File JPG berhasil diunduh.');
        } finally { node.remove(); }
      } else {
        const done = [];
        for (const m of ordered) {
          const inner = type === 'assessment'
            ? assessmentHTML(m, year, filters, config.context)
            : attendanceHTML(m, year, filters, config.context);
          if (!inner) continue;
          setStatus('⏳ Membuat gambar ' + m + ' ' + year + '...');
          const node = buildContainer(inner);
          document.body.appendChild(node);
          try {
            const dataUrl = await captureNode(node);
            triggerDownload(dataUrl, baseName + '_' + slug(m) + '_' + year + '.jpg');
            done.push(m);
            await sleep(500);
          } finally { node.remove(); }
        }
        setStatus(done.length ? `✓ ${done.length} file JPG diunduh (${done.join(', ')}).` : '⚠ Tidak ada data untuk bulan terpilih.');
      }
    } catch (err) {
      console.error(err);
      setStatus('✕ Gagal membuat JPG: ' + (err && err.message ? err.message : 'error'));
    } finally {
      setBusy(false);
    }
  };

  const yearBtnStyle = {
    width: 26, height: 26, borderRadius: 6,
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'rgba(255,255,255,0.04)',
    color: '#EAD7CE', fontSize: '.9rem', cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    transition: 'all .15s'
  };
return createPortal(
    <div
      style={{
        display: 'flex', position: 'fixed', inset: 0,
        background: 'rgba(12,3,6,.85)', zIndex: 1000,
        alignItems: 'center', justifyContent: 'center',
        backdropFilter: 'blur(4px)', padding: 16
      }}
      onClick={e => { if (e.target === e.currentTarget && !busy) close(); }}
    >
      <div
        style={{
          background: '#111E3C',
          border: '1px solid rgba(245,197,24,.25)',
          borderRadius: 16, padding: 22,
          width: 'min(460px,94vw)', maxHeight: '88vh', overflowY: 'auto',
          boxShadow: '0 8px 48px rgba(0,0,0,.7)'
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <div style={{ fontFamily: F, fontWeight: 900, fontSize: '1.15rem', letterSpacing: '.06em', color: '#E8B800' }}>
              🖼 DOWNLOAD JPG
            </div>
            <div style={{ fontSize: '.66rem', color: '#D8B8BD', marginTop: 2 }}>
              {config.type === 'assessment' ? '📋 Assessment' : '✅ Attendance'} · {config.context || ''}
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            style={{ background: 'none', border: 'none', color: '#D8B8BD', fontSize: '1.4rem', cursor: 'pointer', padding: '4px 8px', lineHeight: 1 }}
          >×</button>
        </div>

        {/* Mode output */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
          <button
            type="button"
            className={mode === 'combined' ? 'btn-add' : 'btn-ghost'}
            onClick={() => { if (!busy) setMode('combined'); }}
            style={{ flex: 1, fontSize: '.72rem' }}
          >📄 Gabung 1 file</button>
          <button
            type="button"
            className={mode === 'separate' ? 'btn-add' : 'btn-ghost'}
            onClick={() => { if (!busy) setMode('separate'); }}
            style={{ flex: 1, fontSize: '.72rem' }}
          >🗂 Per bulan terpisah</button>
        </div>

        {/* Tahun */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <span style={{ fontSize: '.6rem', color: '#EAD7CE', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em' }}>Tahun</span>
          <button type="button" onClick={() => setYear(y => y - 1)} style={yearBtnStyle}>‹</button>
          <span style={{ fontFamily: F, fontWeight: 800, fontSize: '1rem', color: '#E8B800', minWidth: 44, textAlign: 'center' }}>{year || ''}</span>
          <button type="button" onClick={() => setYear(y => y + 1)} style={yearBtnStyle}>›</button>
        </div>

        {/* Bulan multi-select */}
        <div style={{ fontSize: '.6rem', color: '#EAD7CE', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 8 }}>
          Bulan <span style={{ color: '#D8B8BD', fontWeight: 400, textTransform: 'none' }}>(pilih 1 atau lebih)</span>
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
          {MONTHS.map(m => {
            const on = selected.includes(m);
            return (
              <button
                type="button"
                key={m}
                onClick={() => { if (!busy) setSelected(prev => on ? prev.filter(x => x !== m) : [...prev, m]); }}
                style={{
                  padding: '5px 10px', borderRadius: 6,
                  border: on ? '1px solid rgba(245,197,24,.5)' : '1px solid rgba(255,255,255,.09)',
                  background: on ? 'rgba(245,197,24,.15)' : 'rgba(255,255,255,.03)',
                  color: on ? '#E8B800' : '#EAD7CE', fontSize: '.7rem', fontWeight: 700,
                  cursor: 'pointer', fontFamily: F, letterSpacing: '.03em'
                }}
              >{on ? '☑ ' : '☐ '}{m.slice(0, 3)}</button>
            );
          })}
        </div>
        <div style={{ display: 'flex', gap: 6, marginBottom: 14, alignItems: 'center' }}>
          <button type="button" className="btn-ghost" style={{ fontSize: '.66rem' }} disabled={busy} onClick={() => setSelected([...MONTHS])}>✓ Semua</button>
          <button type="button" className="btn-ghost" style={{ fontSize: '.66rem' }} disabled={busy} onClick={() => setSelected([])}>✕ Bersihkan</button>
          <span style={{ fontSize: '.64rem', color: '#D8B8BD', marginLeft: 'auto' }}>{selected.length} bulan dipilih</span>
        </div>

        {/* Status */}
        {status ? (
          <div style={{ fontSize: '.68rem', color: status.indexOf('✓') === 0 ? '#2ECC71' : status.indexOf('✕') === 0 ? '#FCA5A5' : '#E8B800', marginBottom: 10 }}>
            {status}
          </div>
        ) : null}

        {/* Aksi */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn-save"
            style={{ flex: 1, fontSize: '.8rem', padding: '10px 14px' }}
            disabled={busy}
            onClick={doDownload}
          >
            {busy ? '⏳ Memproses...' : '⬇ Download JPG'}
          </button>
          <button type="button" className="btn-ghost" disabled={busy} onClick={close}>Batal</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
