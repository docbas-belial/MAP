'use client';

import { toPng } from 'html-to-image';
import { sortMonths } from './cardsHelpers';

export default function PlayerCard({ p, idx, onOpenNotesTargets }) {
  const gCls = window.gradeClass ? window.gradeClass(p.kelas) : 'gOther';
  const initials = (p.nama || '?').slice(0, 2).toUpperCase();
  const canvasId = 'prc_' + p.id;

  const months = Array.isArray(p.months) ? p.months : [];
  const toNum = (v) => {
    if (v === '' || v === undefined || v === null) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const avgOf = (arr, decimals = 0) => {
    if (!arr.length) return 0;
    const res = arr.reduce((a, b) => a + b, 0) / arr.length;
    if (!Number.isFinite(res)) return 0;
    return decimals ? +res.toFixed(decimals) : Math.round(res);
  };

  const attVals = months.map(m => toNum(m.att)).filter(v => v !== null);
  const attAvg = avgOf(attVals);

  const s2vals = months.map(m => toNum(m.shoot2)).filter(v => v !== null && v > 0);
  const s3vals = months.map(m => toNum(m.shoot3)).filter(v => v !== null && v > 0);
  const ftvals = months.map(m => toNum(m.shootFT)).filter(v => v !== null && v > 0);
  const s2avg = avgOf(s2vals);
  const s3avg = avgOf(s3vals);
  const ftavg = avgOf(ftvals);
  const shootParts = [s2avg, s3avg, ftavg].filter(v => v > 0);
  const shootAvg = shootParts.length ? Math.round(shootParts.reduce((a, b) => a + b, 0) / shootParts.length) : 0;

  const kpiProf = typeof window !== 'undefined' && typeof window.resolveKpiProfile === 'function'
    ? window.resolveKpiProfile(p)
    : null;
  const enabledKpiIds = kpiProf?.config?.tests
    ? kpiProf.config.tests.filter(t => t.enabled).map(t => t.id)
    : ['beep_test', 'illinois'];

  const getPhysVal = (m, id) => {
    if (!m) return null;
    if (id === 'beep_test') return toNum(m.beep);
    if (id === 'illinois') return toNum(m.illinois);
    return toNum(m.customTests?.[id]);
  };

  const endTestId = enabledKpiIds.includes('yoyo_test') && !enabledKpiIds.includes('beep_test')
    ? 'yoyo_test'
    : 'beep_test';
  const agilTestId = enabledKpiIds.includes('t_test') && !enabledKpiIds.includes('illinois')
    ? 't_test'
    : enabledKpiIds.includes('lane_agility') && !enabledKpiIds.includes('illinois')
      ? 'lane_agility'
      : 'illinois';
  const speedTestId = enabledKpiIds.includes('sprint_10m')
    ? 'sprint_10m'
    : enabledKpiIds.includes('sprint_20m')
      ? 'sprint_20m'
      : null;
  const expTestId = enabledKpiIds.includes('standing_vertical')
    ? 'standing_vertical'
    : enabledKpiIds.includes('standing_broad')
      ? 'standing_broad'
      : null;

  const endVals = months.map(m => getPhysVal(m, endTestId)).filter(v => v !== null && v > 0);
  const endLast = avgOf(endVals, 1);

  const vo2vals = months.map(m => {
    const direct = toNum(m.vo2);
    if (direct !== null && direct > 15) return direct;
    if (endTestId === 'yoyo_test') {
      const yy = getPhysVal(m, 'yoyo_test');
      if (yy !== null && yy > 0) {
        const estDist = Math.max(160, (yy - 10) * 200);
        return Math.min(65, Math.max(36.4, estDist * 0.0084 + 36.4));
      }
    }
    return null;
  }).filter(v => v !== null && v > 15);
  const vo2 = avgOf(vo2vals, 1);

  const agilMin = agilTestId === 'illinois' ? 5 : 3;
  const agilVals = months.map(m => getPhysVal(m, agilTestId)).filter(v => v !== null && v > agilMin);
  const agilLast = avgOf(agilVals, 1);

  const speedVals = speedTestId ? months.map(m => getPhysVal(m, speedTestId)).filter(v => v !== null && v > 0.5) : [];
  const speedLast = avgOf(speedVals, 2);

  const expVals = expTestId ? months.map(m => getPhysVal(m, expTestId)).filter(v => v !== null && v > 5) : [];
  const expLast = avgOf(expVals, 1);

  const attMonths = sortMonths(months.filter(m => m.att !== '' && m.att !== undefined && m.att !== null));
  const shootMonths = sortMonths(months.filter(m => m.shoot2 !== '' || m.shoot3 !== '' || m.shootFT !== ''));
  const physMonths = sortMonths(months.filter(m =>
    getPhysVal(m, endTestId) !== null ||
    (m.vo2 !== '' && m.vo2 !== undefined && m.vo2 !== null) ||
    getPhysVal(m, agilTestId) !== null ||
    (speedTestId && getPhysVal(m, speedTestId) !== null) ||
    (expTestId && getPhysVal(m, expTestId) !== null)
  ));

  const canEditCard = sessionStorage.getItem('mo_role') === 'admin' || sessionStorage.getItem('mo_role') === 'pelatih';
  const perfLbl = window.perfLabel || ((v, type) => ['—', 'tag-x']);
  const deltaBadge = (list, getter, unit, lowerIsBetter = false, decimals = 0) => (
    <span
      dangerouslySetInnerHTML={{
        __html: (window.momDeltaBadge || (() => ''))(list, getter, unit, lowerIsBetter, decimals),
      }}
    />
  );
  const pillDelta = (list, i, getter, unit = '', lowerIsBetter = false, decimals = 0, onSolidBg = false) => {
    const curr = getter(list[i]);
    if (curr === null || curr === undefined || Number.isNaN(curr)) return null;
    let prev = null;
    for (let j = i - 1; j >= 0; j--) {
      const pv = getter(list[j]);
      if (pv !== null && pv !== undefined && !Number.isNaN(pv)) { prev = pv; break; }
    }
    if (prev === null) return null;
    const rawDiff = curr - prev;
    const diff = decimals ? +rawDiff.toFixed(decimals) : Math.round(rawDiff);
    if (diff === 0) {
      return <span style={{ fontSize: '7.5px', color: onSolidBg ? 'rgba(255,255,255,0.85)' : '#D4B4B9', marginLeft: onSolidBg ? 0 : '3px', fontWeight: 600 }}>•0{unit}</span>;
    }
    const improved = lowerIsBetter ? diff < 0 : diff > 0;
    const col = onSolidBg ? 'rgba(255,255,255,0.95)' : (improved ? '#2ECC71' : '#E8445A');
    const arrow = improved ? '↑' : '↓';
    const sign = diff > 0 ? '+' : '';
    return <span style={{ fontSize: '7.5px', color: col, marginLeft: onSolidBg ? 0 : '3px', fontWeight: 700 }}>{arrow}{sign}{diff}{unit}</span>;
  };
  const [aL, aC] = perfLbl(attAvg, 'att');
  const [sL, sC] = perfLbl(shootAvg, 'shoot');
  const [vL, vC] = perfLbl(vo2, 'vo2');
  const absentCount = attVals.filter(v => v < 30).length;

  const handleDownloadCard = async (e) => {
    e.preventDefault();
    const card = e.currentTarget.closest('.pcard');
    if (!card) {
      window.showToast && window.showToast('Card not found', 'err');
      return;
    }

    const prevContentVisibility = card.style.contentVisibility;
    const footer = card.querySelector('.pcard-footer');
    const editBtn = card.querySelector('.btn-edit-name');
    const prevFooterVis = footer ? footer.style.visibility : '';
    const prevEditVis = editBtn ? editBtn.style.visibility : '';

    card.style.contentVisibility = 'visible';
    if (footer) footer.style.visibility = 'hidden';
    if (editBtn) editBtn.style.visibility = 'hidden';

    window.showToast && window.showToast('Processing image...');
    try {
      const dataUrl = await toPng(card, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#240914',
        style: { contentVisibility: 'visible' },
      });
      const link = document.createElement('a');
      const safeName = String(p.nama || 'player').replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_\-]/g, '') || 'player';
      link.download = `Olifant_${safeName}.png`;
      link.href = dataUrl;
      link.click();
      window.showToast && window.showToast('Player Card downloaded!');
    } catch (err) {
      console.error('Download card failed:', err);
      window.showToast && window.showToast('Failed to download card', 'err');
    } finally {
      card.style.contentVisibility = prevContentVisibility;
      if (footer) footer.style.visibility = prevFooterVis;
      if (editBtn) editBtn.style.visibility = prevEditVis;
    }
  };

  return (
    <div
      id={`card-${p.id}`}
      className={`pcard ${gCls}`}
      style={{ animationDelay: `${idx * 0.04}s` }}
    >
      {/* Card Header */}
      <div className="pcard-head">
        <div className="pavatar">{initials}</div>
        <div className="pcard-info">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
            <div className="player-name" title={p.nama}>{p.nama}</div>
            {canEditCard && (
              <button
                className="btn-edit-name"
                title="Edit Player Info & Coach Note"
                aria-label="Edit player info and coach note"
                onClick={() => window.openEditCardModal && window.openEditCardModal(p.id)}
                style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: '#9FB4DC', borderRadius: '5px', padding: '3px 5px', cursor: 'pointer', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
              </button>
            )}
          </div>
          <div className="player-meta" title={`${p.kelas} • ${p.gender === 'Putri' ? 'Girls' : 'Boys'}${p.school_name ? ' • ' + p.school_name : ''}`}>
            {p.kelas} {' · '} {p.gender === 'Putri' ? 'Girls' : 'Boys'}{p.school_name ? ` · ${p.school_name}` : ''}
          </div>
        </div>
        <div className="status-dot" style={{ background: attAvg >= 70 ? '#2ECC71' : attAvg >= 50 ? '#E8B800' : '#E8445A', boxShadow: `0 0 8px ${attAvg >= 70 ? '#2ECC71' : attAvg >= 50 ? '#E8B800' : '#E8445A'}55` }}></div>
      </div>

      {/* Card Body */}
      <div className="pcard-body">
        <div className="pstat-section" style={{ marginTop: '2px' }}>Monthly Attendance</div>

        <div className="att-months">
          {attMonths.length ? attMonths.map((m, mIdx) => {
            const v = +m.att;
            const bg = window.attColor ? window.attColor(v) : v >= 80 ? 'rgba(46,204,113,0.75)' : v >= 60 ? 'rgba(245,197,24,0.75)' : v >= 30 ? 'rgba(232,68,90,0.65)' : 'rgba(80,80,100,0.4)';
            const seasonSel = typeof document !== 'undefined' ? document.querySelector('#season-selector option:checked') : null;
            const parsedSeasonYr = seasonSel ? parseInt((seasonSel.textContent || '').trim(), 10) : NaN;
            const fallbackYr = Number.isFinite(parsedSeasonYr) && parsedSeasonYr > 2000 ? parsedSeasonYr : new Date().getFullYear();
            const yr = m.year || fallbackYr;
            const yrShort = "'" + String(yr).slice(2);
            const attD = pillDelta(attMonths, mIdx, x => x.att !== '' ? +x.att : null, '%', false, 0, true);
            return (
              <div className="att-pill" key={m.label} style={{ background: bg, color: '#fff' }} title={`${m.label} ${yr} · ${m.att}%`}>
                <div style={{ fontSize: '7.5px', opacity: 0.8, marginBottom: '1px', lineHeight: '1.2' }}>
                  {m.label.slice(0, 3)}<span style={{ fontSize: '6.5px', opacity: 0.7 }}> {yrShort}</span>
                </div>
                <div style={{ fontSize: '12px', lineHeight: 1 }}>{m.att}%</div>
                {attD && <div style={{ lineHeight: 1.1, marginTop: '2px' }}>{attD}</div>}
              </div>
            );
          }) :
            <div style={{ fontSize: '11px', color: '#EAD7CE', padding: '8px 0', letterSpacing: '1px' }}>No data yet</div>
          }
        </div>

        <div className="stat-row">
          <div className="stat-label">Avg Attendance</div>
          <div className="stat-bar-wrap">
            <div className="bar-bg"><div className="bar-fill" style={{ width: `${attAvg}%`, background: window.colorBar(attAvg, 80, 60) }}></div></div>
            <div className="stat-val" style={{ color: window.colorBar(attAvg, 80, 60) }}>
              {attAvg ? `${attAvg}%` : '—'}
              <span
                dangerouslySetInnerHTML={{
                  __html: (window.momDeltaBadge || (() => ''))(attMonths, m => m.att !== '' ? +m.att : null, '%', false, 0),
                }}
              />
            </div>
          </div>
        </div>

        <div className="card-divider"></div>

        <div className="pstat-section">Shooting Test</div>

        <div className="att-months" style={{ marginBottom: '6px' }}>
          {shootMonths.length ? shootMonths.map((m, mIdx) => {
            const s2 = m.shoot2 !== '' ? m.shoot2 + '%' : '—';
            const s3 = m.shoot3 !== '' ? m.shoot3 + '%' : '—';
            const ft = m.shootFT !== '' ? m.shootFT + '%' : '—';
            return (
              <div className="shoot-pill" key={m.label}>
                <div className="shoot-pill-month">{m.label.slice(0, 3)}</div>
                <div className="shoot-pill-row"><span className="spl">2PT</span><span className="spv" style={{ color: window.colorBar(+m.shoot2 || 0, 60, 45) }}>{s2}{pillDelta(shootMonths, mIdx, x => (x.shoot2 !== '' && +x.shoot2 > 0) ? +x.shoot2 : null, '%', false, 0)}</span></div>
                <div className="shoot-pill-row"><span className="spl">3PT</span><span className="spv" style={{ color: window.colorBar(+m.shoot3 || 0, 40, 30) }}>{s3}{pillDelta(shootMonths, mIdx, x => (x.shoot3 !== '' && +x.shoot3 > 0) ? +x.shoot3 : null, '%', false, 0)}</span></div>
                <div className="shoot-pill-row"><span className="spl">FT</span><span className="spv" style={{ color: window.colorBar(+m.shootFT || 0, 80, 60) }}>{ft}{pillDelta(shootMonths, mIdx, x => (x.shootFT !== '' && +x.shootFT > 0) ? +x.shootFT : null, '%', false, 0)}</span></div>
              </div>
            );
          }) :
            <div style={{ fontSize: '11px', color: '#EAD7CE', padding: '8px 0', letterSpacing: '1px' }}>No data yet</div>
          }
        </div>

        {[
          ['2PT avg', s2avg, 60, 45, m => (m.shoot2 !== '' && +m.shoot2 > 0) ? +m.shoot2 : null],
          ['3PT avg', s3avg, 40, 30, m => (m.shoot3 !== '' && +m.shoot3 > 0) ? +m.shoot3 : null],
          ['FT avg', ftavg, 80, 60, m => (m.shootFT !== '' && +m.shootFT > 0) ? +m.shootFT : null],
        ].map(([label, val, hi, mid, getter]) => (
          <div className="stat-row" key={label}>
            <div className="stat-label">{label}</div>
            <div className="stat-bar-wrap">
              <div className="bar-bg"><div className="bar-fill" style={{ width: `${val}%`, background: window.colorBar(val, hi, mid) }}></div></div>
              <div className="stat-val" style={{ color: window.statColor(val, hi, mid), whiteSpace: 'nowrap' }}>
                {val ? val + '%' : '—'}
                {deltaBadge(shootMonths, getter, '%', false, 0)}
              </div>
            </div>
          </div>
        ))}

        <div className="card-divider"></div>

        <div className="pstat-section">Physical Test</div>

        <div className="att-months" style={{ marginBottom: '6px' }}>
          {physMonths.length ? physMonths.map((m, mIdx) => {
            const ev = getPhysVal(m, endTestId);
            const av = getPhysVal(m, agilTestId);
            const mv2 = toNum(m.vo2) ?? (endTestId === 'yoyo_test' && ev ? Math.min(65, Math.max(36.4, Math.max(160, (ev - 10) * 200) * 0.0084 + 36.4)) : null);
            const endHi = endTestId === 'yoyo_test' ? 18 : 10;
            const endMid = endTestId === 'yoyo_test' ? 15 : 8;
            const agilBase = agilTestId === 'illinois' ? 25 : 16;
            const agilHi = agilTestId === 'illinois' ? 8 : 5;
            const agilMid = agilTestId === 'illinois' ? 4 : 3;
            return (
              <div className="shoot-pill" key={m.label}>
                <div className="shoot-pill-month">{m.label.slice(0, 3)}</div>
                <div className="shoot-pill-row"><span className="spl">End</span><span className="spv" style={{ color: ev !== null ? window.colorBar(ev, endHi, endMid) : '#D4B4B9' }}>{ev !== null ? 'Lvl ' + ev : '—'}{pillDelta(physMonths, mIdx, x => getPhysVal(x, endTestId), '', false, 1)}</span></div>
                <div className="shoot-pill-row"><span className="spl">VO2</span><span className="spv" style={{ color: mv2 !== null ? window.colorBar(mv2, 55, 40) : '#D4B4B9' }}>{mv2 !== null ? mv2.toFixed(1) : '—'}{pillDelta(physMonths, mIdx, x => toNum(x.vo2), '', false, 1)}</span></div>
                <div className="shoot-pill-row"><span className="spl">Agil</span><span className="spv" style={{ color: av !== null ? window.colorBar(agilBase - av, agilHi, agilMid) : '#D4B4B9' }}>{av !== null ? av.toFixed(1) + 's' : '—'}{pillDelta(physMonths, mIdx, x => getPhysVal(x, agilTestId), 's', true, 1)}</span></div>
                {speedTestId && (() => {
                  const sv = getPhysVal(m, speedTestId);
                  return <div className="shoot-pill-row"><span className="spl">Spd</span><span className="spv" style={{ color: sv !== null ? window.colorBar(6 - sv, 2.5, 1.5) : '#D4B4B9' }}>{sv !== null ? sv.toFixed(2) + 's' : '—'}</span></div>;
                })()}
                {expTestId && (() => {
                  const xv = getPhysVal(m, expTestId);
                  const xHi = expTestId === 'standing_vertical' ? 55 : 220;
                  const xMid = expTestId === 'standing_vertical' ? 40 : 185;
                  return <div className="shoot-pill-row"><span className="spl">Pow</span><span className="spv" style={{ color: xv !== null ? window.colorBar(xv, xHi, xMid) : '#D4B4B9' }}>{xv !== null ? xv + 'cm' : '—'}</span></div>;
                })()}
              </div>
            );
          }) :
            <div style={{ fontSize: '11px', color: '#EAD7CE', padding: '8px 0', letterSpacing: '1px' }}>No data yet</div>
          }
        </div>

        {(() => {
          const endHi = endTestId === 'yoyo_test' ? 18 : 10;
          const endMid = endTestId === 'yoyo_test' ? 15 : 8;
          const endMax = endTestId === 'yoyo_test' ? 22 : 16;
          return (
            <div className="stat-row">
              <div className="stat-label">Endurance</div>
              <div className="stat-bar-wrap">
                <div className="bar-bg"><div className="bar-fill" style={{ width: `${endLast > 0 ? Math.min(endLast / endMax * 100, 100) : 0}%`, background: endLast > 0 ? window.colorBar(endLast, endHi, endMid) : '#333' }}></div></div>
                <div className="stat-val" style={{ color: endLast > 0 ? window.statColor(endLast, endHi, endMid) : '#D4B4B9', whiteSpace: 'nowrap' }}>
                  {endLast > 0 ? 'Lvl ' + endLast : '—'}
                  {deltaBadge(physMonths, m => getPhysVal(m, endTestId), '', false, 1)}
                </div>
              </div>
            </div>
          );
        })()}

        <div className="stat-row">
          <div className="stat-label">VO2max</div>
          <div className="stat-bar-wrap">
            <div className="bar-bg"><div className="bar-fill" style={{ width: Math.min(vo2 / 65 * 100, 100) + '%', background: window.colorBar(vo2, 55, 40) }}></div></div>
            <div className="stat-val" style={{ color: window.statColor(vo2, 55, 40), whiteSpace: 'nowrap' }}>
              {vo2 > 15 ? vo2.toFixed(1) : '—'}
              {deltaBadge(physMonths, m => (m.vo2 !== '' && m.vo2 !== undefined && m.vo2 !== null && +m.vo2 > 15) ? +m.vo2 : null, '', false, 1)}
            </div>
          </div>
        </div>

        {(() => {
          const agilBase = agilTestId === 'illinois' ? 25 : 16;
          const agilSpan = agilTestId === 'illinois' ? 12 : 8;
          const agilHi = agilTestId === 'illinois' ? 8 : 5;
          const agilMid = agilTestId === 'illinois' ? 4 : 3;
          return (
            <div className="stat-row" style={{ marginBottom: speedTestId || expTestId ? undefined : '4px' }}>
              <div className="stat-label">Agility</div>
              <div className="stat-bar-wrap">
                <div className="bar-bg"><div className="bar-fill" style={{ width: `${agilLast > agilMin ? Math.max(0, Math.min((agilBase - agilLast) / agilSpan * 100, 100)) : 0}%`, background: agilLast > agilMin ? window.colorBar(agilBase - agilLast, agilHi, agilMid) : '#333' }}></div></div>
                <div className="stat-val" style={{ color: agilLast > agilMin ? window.statColor(agilBase - agilLast, agilHi, agilMid) : '#D4B4B9', whiteSpace: 'nowrap' }}>
                  {agilLast > agilMin ? agilLast.toFixed(1) + 's' : '—'}
                  {deltaBadge(physMonths, m => getPhysVal(m, agilTestId), 's', true, 1)}
                </div>
              </div>
            </div>
          );
        })()}

        {speedTestId && (() => {
          const sBase = speedTestId === 'sprint_10m' ? 2.8 : 4.6;
          const sSpan = speedTestId === 'sprint_10m' ? 1.3 : 1.8;
          const sHi = speedTestId === 'sprint_10m' ? 0.9 : 1.2;
          const sMid = speedTestId === 'sprint_10m' ? 0.5 : 0.7;
          return (
            <div className="stat-row" style={{ marginBottom: expTestId ? undefined : '4px' }}>
              <div className="stat-label">Speed</div>
              <div className="stat-bar-wrap">
                <div className="bar-bg"><div className="bar-fill" style={{ width: `${speedLast > 0 ? Math.max(0, Math.min((sBase - speedLast) / sSpan * 100, 100)) : 0}%`, background: speedLast > 0 ? window.colorBar(sBase - speedLast, sHi, sMid) : '#333' }}></div></div>
                <div className="stat-val" style={{ color: speedLast > 0 ? window.statColor(sBase - speedLast, sHi, sMid) : '#D4B4B9', whiteSpace: 'nowrap' }}>
                  {speedLast > 0 ? speedLast.toFixed(2) + 's' : '—'}
                  {deltaBadge(physMonths, m => getPhysVal(m, speedTestId), 's', true, 2)}
                </div>
              </div>
            </div>
          );
        })()}

        {expTestId && (() => {
          const xHi = expTestId === 'standing_vertical' ? 55 : 220;
          const xMid = expTestId === 'standing_vertical' ? 40 : 185;
          const xMax = expTestId === 'standing_vertical' ? 80 : 280;
          return (
            <div className="stat-row" style={{ marginBottom: '4px' }}>
              <div className="stat-label">Explosive</div>
              <div className="stat-bar-wrap">
                <div className="bar-bg"><div className="bar-fill" style={{ width: `${expLast > 0 ? Math.min(expLast / xMax * 100, 100) : 0}%`, background: expLast > 0 ? window.colorBar(expLast, xHi, xMid) : '#333' }}></div></div>
                <div className="stat-val" style={{ color: expLast > 0 ? window.statColor(expLast, xHi, xMid) : '#D4B4B9', whiteSpace: 'nowrap' }}>
                  {expLast > 0 ? expLast + ' cm' : '—'}
                  {deltaBadge(physMonths, m => getPhysVal(m, expTestId), 'cm', false, 1)}
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Chart Canvas */}
      <div className="pcard-chart">
        <div className="radar-wrap"><canvas id={canvasId}></canvas></div>
      </div>

      {/* Tags */}
      <div className="ptags">
        <span className={`ptag ${aC}`}>Att: {aL}</span>
        <span className={`ptag ${sC}`}>Shoot: {sL}</span>
        <span className={`ptag ${vC}`}>VO2: {vL}</span>
        {p.inRoster && <span className="ptag tag-a">Roster</span>}
        {absentCount >= 3 && <span className="ptag tag-c">Frequent Absences</span>}
      </div>

      {/* Footer */}
      <div className="pcard-footer" style={{ alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        {p.coach_note ? (
          <div style={{ flex: 1, minWidth: '150px', padding: '7px 10px', borderRadius: '7px', background: 'rgba(245,197,24,0.08)', border: '1px solid rgba(245,197,24,0.24)' }}>
            <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontSize: '.58rem', fontWeight: 700, letterSpacing: '1.8px', color: '#F5C518', textTransform: 'uppercase', marginBottom: '2px' }}>
              Coach Note
            </div>
            <div style={{ fontSize: '.72rem', color: '#FAF0E6', lineHeight: 1.4, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              {p.coach_note}
            </div>
          </div>
        ) : <div></div>}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flexShrink: 0 }}>
          <button
            type="button"
            className="btn-download-card"
            style={{ flexShrink: 0, borderColor: 'rgba(245,197,24,0.45)', color: '#F5C518' }}
            onClick={(e) => {
              e.preventDefault();
              onOpenNotesTargets(p);
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: 5 }}>
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
            Notes &amp; Targets
          </button>

          <button
            className="btn-download-card"
            style={{ flexShrink: 0 }}
            data-pid={p.id}
            data-pname={p.nama}
            onClick={handleDownloadCard}
          >
            <svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download Card
          </button>
        </div>
      </div>
    </div>
  );
}
