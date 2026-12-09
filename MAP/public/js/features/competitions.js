// ════════════ STATISTICS COMPETITIONS ════════════
let _compPlayers = [];
let _compSelectedPlayerId = '';
let _compSubTab = 'tim'; // 'tim' | 'player'
let _compDetailYear = 'all';
let _compDetailTeam = 'all';
let _compDetailComp = 'all';
let _compRadarChart = null;
let _pendingRadarMetrics = null;

// Admin token collapsible panel & cascade filters
let _adminTokenPanelOpen = false;
let _adminTokCat = '';
let _adminTokGender = '';
let _adminTokSchool = '';
let _adminTokPlayerId = '';

// Tab TIM cascade filters & Top 5 specific filters
let _timCat = '';
let _timGender = '';
let _timSchool = '';
let _top5Comp = 'all';
let _top5Mode = 'total'; // 'total' | 'per_game'

// Tab PLAYER cascade filters
let _playerCat = '';
let _playerGender = '';
let _playerSchool = '';

function parseMinutesValue(row) {
  if (!row) return 0;
  if (typeof row.minutes === 'number' && !Number.isNaN(row.minutes)) return row.minutes;
  const txt = String(row.minsText || row.minutes || '').trim();
  if (!txt) return 0;
  if (txt.includes(':')) {
    const [m, s] = txt.split(':').map(Number);
    return (Number.isFinite(m) ? m : 0) + ((Number.isFinite(s) ? s : 0) / 60);
  }
  const n = Number(txt);
  return Number.isFinite(n) ? n : 0;
}

function fmtMinutes(totalMins) {
  const m = Math.round(Number(totalMins) || 0);
  return `${m}m`;
}

function fmtNum(val, dec = 1) {
  const n = Number(val);
  return Number.isFinite(n) ? n.toFixed(dec) : '0.0';
}

function computeCompMetrics(playerRec, yearFilter = 'all', teamFilter = 'all', compFilter = 'all') {
  const cache = playerRec?.stats_cache || null;
  const allEntries = Array.isArray(cache?.entries) ? cache.entries : [];

  const filtered = allEntries.filter(e => {
    if (yearFilter !== 'all' && String(e.year || '') !== String(yearFilter)) return false;
    if (teamFilter !== 'all' && String(e.team || '') !== String(teamFilter)) return false;
    if (compFilter !== 'all' && String(e.competition || '') !== String(compFilter)) return false;
    return true;
  });

  if (filtered.length === 0 && yearFilter === 'all' && teamFilter === 'all' && compFilter === 'all' && cache?.summary) {
    const s = cache.summary;
    const t = s.totals || {};
    const gp = Number(s.gp) || 0;
    const fga = Number(t.fga) || 0;
    const fgm = Number(t.fgm) || 0;
    const pa2 = Number(t.pa2) || 0;
    const pm2 = Number(t.pm2) || 0;
    const pa3 = Number(t.pa3) || 0;
    const pm3 = Number(t.pm3) || 0;
    const fta = Number(t.fta) || 0;
    const ftm = Number(t.ftm) || 0;
    const minTotal = parseMinutesValue({ minsText: s.minTotal });
    const minPerGame = parseMinutesValue({ minsText: s.minPerGame }) || (gp ? minTotal / gp : 0);
    return {
      gp,
      competitions: Array.isArray(cache.filters?.competitions) ? cache.filters.competitions : [],
      minTotal,
      minPerGame,
      effTotal: Number(s.effTotal) || 0,
      effAvg: Number(s.effAvg) || (gp ? (Number(s.effTotal) || 0) / gp : 0),
      pts: Number(t.pts) || 0,
      fgm, fga, pm2, pa2, pm3, pa3, ftm, fta,
      orb: Number(t.orb) || 0,
      drb: Number(t.drb) || 0,
      trb: Number(t.trb) || 0,
      ast: Number(t.ast) || 0,
      stl: Number(t.stl) || 0,
      blk: Number(t.blk) || 0,
      tov: Number(t.tov) || 0,
      pf: Number(t.pf) || 0,
      maxTovInSingleComp: Number(t.tov) || 0,
      ppg: Number(s.ppg) || (gp ? (Number(t.pts) || 0) / gp : 0),
      fgPerGame: gp ? fgm / gp : 0,
      fgaPerGame: gp ? fga / gp : 0,
      ftPerGame: gp ? ftm / gp : 0,
      ftaPerGame: gp ? fta / gp : 0,
      rpg: Number(s.rpg) || (gp ? (Number(t.trb) || 0) / gp : 0),
      apg: Number(s.apg) || (gp ? (Number(t.ast) || 0) / gp : 0),
      tovPerGame: gp ? (Number(t.tov) || 0) / gp : 0,
      orbPerGame: gp ? (Number(t.orb) || 0) / gp : 0,
      drbPerGame: gp ? (Number(t.drb) || 0) / gp : 0,
      pa2PerGame: gp ? pa2 / gp : 0,
      pa3PerGame: gp ? pa3 / gp : 0,
      fgPct: fga > 0 ? (fgm / fga) * 100 : 0,
      p2Pct: pa2 > 0 ? (pm2 / pa2) * 100 : 0,
      p3Pct: pa3 > 0 ? (pm3 / pa3) * 100 : 0,
      ftPct: fta > 0 ? (ftm / fta) * 100 : 0,
    };
  }

  let pts = 0, fgm = 0, fga = 0, pm2 = 0, pa2 = 0, pm3 = 0, pa3 = 0, ftm = 0, fta = 0;
  let orb = 0, drb = 0, trb = 0, ast = 0, stl = 0, blk = 0, tov = 0, pf = 0, effTotal = 0, minTotal = 0;
  const compSet = new Set();
  const tovByComp = {};

  filtered.forEach(e => {
    const r = e.row || {};
    const compName = String(e.competition || '').trim();
    if (compName) compSet.add(compName);
    const eTov = Number(r.tov) || 0;
    if (compName) tovByComp[compName] = (tovByComp[compName] || 0) + eTov;

    pts += Number(r.pts) || 0;
    fgm += Number(r.fgm) || 0;
    fga += Number(r.fga) || 0;
    pm2 += Number(r.pm2) || 0;
    pa2 += Number(r.pa2) || 0;
    pm3 += Number(r.pm3) || 0;
    pa3 += Number(r.pa3) || 0;
    ftm += Number(r.ftm) || 0;
    fta += Number(r.fta) || 0;
    orb += Number(r.orb) || 0;
    drb += Number(r.drb) || 0;
    trb += Number(r.trb) || 0;
    ast += Number(r.ast) || 0;
    stl += Number(r.stl) || 0;
    blk += Number(r.blk) || 0;
    tov += eTov;
    pf += Number(r.pf) || 0;
    effTotal += Number(r.eff) || 0;
    minTotal += parseMinutesValue(r);
  });

  const gp = filtered.length;
  const maxTovInSingleComp = Object.values(tovByComp).length
    ? Math.max(...Object.values(tovByComp))
    : tov;

  return {
    gp,
    competitions: [...compSet],
    minTotal,
    minPerGame: gp ? minTotal / gp : 0,
    effTotal,
    effAvg: gp ? effTotal / gp : 0,
    pts, fgm, fga, pm2, pa2, pm3, pa3, ftm, fta,
    orb, drb, trb, ast, stl, blk, tov, pf,
    maxTovInSingleComp,
    ppg: gp ? pts / gp : 0,
    fgPerGame: gp ? fgm / gp : 0,
    fgaPerGame: gp ? fga / gp : 0,
    ftPerGame: gp ? ftm / gp : 0,
    ftaPerGame: gp ? fta / gp : 0,
    rpg: gp ? trb / gp : 0,
    apg: gp ? ast / gp : 0,
    tovPerGame: gp ? tov / gp : 0,
    orbPerGame: gp ? orb / gp : 0,
    drbPerGame: gp ? drb / gp : 0,
    pa2PerGame: gp ? pa2 / gp : 0,
    pa3PerGame: gp ? pa3 / gp : 0,
    fgPct: fga > 0 ? (fgm / fga) * 100 : 0,
    p2Pct: pa2 > 0 ? (pm2 / pa2) * 100 : 0,
    p3Pct: pa3 > 0 ? (pm3 / pa3) * 100 : 0,
    ftPct: fta > 0 ? (ftm / fta) * 100 : 0,
  };
}

function loadCompetitionStats() {
  const wrap = document.getElementById('comp-root');
  if (!wrap) return;
  wrap.innerHTML = `<div class="comp-empty">Memuat data statistik kompetisi...</div>`;
  const token = sessionStorage.getItem('mo_token') || '';

  fetch('/api/competition-stats', {
    headers: token ? { 'Authorization': 'Bearer ' + token } : {}
  })
    .then(async r => {
      const res = await r.json().catch(() => null);
      if (!r.ok || !res) throw new Error((res && res.message) || 'Gagal memuat data (' + r.status + ').');
      return res;
    })
    .then(res => {
      if (!res || !res.success) {
        wrap.innerHTML = `<div class="comp-empty" style="color:#FCA5A5">${escHtml(res?.message || 'Gagal memuat data.')}</div>`;
        return;
      }
      _compPlayers = res.players || [];
      renderCompetitionView();
    })
    .catch(err => {
      wrap.innerHTML = `<div class="comp-empty" style="color:#FCA5A5">Error: ${escHtml(err.message)}</div>`;
    });
}

function syncCompetitionPlayer(playerId, btnEl) {
  const token = sessionStorage.getItem('mo_token') || '';
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.textContent = 'Syncing...';
  }
  fetch('/api/competition-stats', {
    method: 'POST',
    headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { 'Authorization': 'Bearer ' + token } : {}),
    body: JSON.stringify({ token, action: 'sync', playerId })
  })
    .then(async r => {
      const res = await r.json().catch(() => null);
      if (!r.ok || !res) throw new Error((res && res.message) || 'Sync gagal (' + r.status + ').');
      return res;
    })
    .then(res => {
      if (!res || !res.success) {
        if (typeof showToast === 'function') showToast(res?.message || 'Sync gagal.', 'err');
        return;
      }
      if (playerId === 'all' && Array.isArray(res.players)) {
        res.players.forEach(upd => {
          const idx = _compPlayers.findIndex(p => p.id === upd.id);
          if (idx !== -1) _compPlayers[idx] = upd;
        });
      } else if (res.player) {
        const idx = _compPlayers.findIndex(p => p.id === res.player.id);
        if (idx !== -1) _compPlayers[idx] = res.player;
      }
      if (typeof showToast === 'function') {
        const isErr = res.failed > 0 && res.synced === 0;
        showToast(res.message || 'Data tersinkronisasi!', isErr ? 'err' : undefined);
      }
      renderCompetitionView();
    })
    .catch(err => {
      if (typeof showToast === 'function') showToast('Error: ' + err.message, 'err');
    })
    .finally(() => {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = playerId === 'all' ? '↻ Sync All' : '↻ Sync';
      }
    });
}

function saveAdminPlayerStatsToken() {
  const token = sessionStorage.getItem('mo_token') || '';
  const playerId = (document.getElementById('comp-admin-player-sel') || {}).value || '';
  const inputVal = (document.getElementById('comp-admin-token-input') || {}).value || '';
  if (!playerId) return;

  const btn = document.getElementById('comp-admin-token-save');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }

  fetch('/api/competition-stats', {
    method: 'POST',
    headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { 'Authorization': 'Bearer ' + token } : {}),
    body: JSON.stringify({ token, action: 'save_token', playerId, statsTokenInput: inputVal, syncNow: true })
  })
    .then(async r => {
      const res = await r.json().catch(() => null);
      if (!r.ok || !res) throw new Error((res && res.message) || 'Gagal menyimpan token (' + r.status + ').');
      return res;
    })
    .then(res => {
      if (!res || !res.success) {
        if (typeof showToast === 'function') showToast(res?.message || 'Gagal menyimpan token.', 'err');
        return;
      }
      if (res.player) {
        const idx = _compPlayers.findIndex(p => p.id === res.player.id);
        if (idx !== -1) _compPlayers[idx] = res.player;
        _adminTokPlayerId = res.player.id;
      }
      if (typeof showToast === 'function') {
        const isWarn = String(res.message || '').includes('sync gagal');
        showToast(res.message || 'Token disimpan!', isWarn ? 'err' : undefined);
      }
      renderCompetitionView();
    })
    .catch(err => {
      if (typeof showToast === 'function') showToast('Error: ' + err.message, 'err');
    })
    .finally(() => {
      if (btn) { btn.disabled = false; btn.textContent = 'Save & Sync'; }
    });
}

function onAdminTokenPlayerChange(pid) {
  _adminTokPlayerId = pid;
  renderCompetitionView();
}

function getAdminTokenFilteredPlayers() {
  if (!_adminTokCat || !_adminTokGender || !_adminTokSchool) return [];
  return _compPlayers.filter(p => {
    if (p.team !== _adminTokCat) return false;
    if (p.gender !== _adminTokGender) return false;
    if (String(p.school_name || '').trim() !== _adminTokSchool) return false;
    return true;
  });
}

function selectCompPlayer(pid) {
  const p = _compPlayers.find(x => x.id === pid);
  if (p) {
    _playerCat = p.team || '';
    _playerGender = p.gender || '';
    _playerSchool = String(p.school_name || '').trim();
  }
  _compSelectedPlayerId = pid;
  _compSubTab = 'player';
  _compDetailYear = 'all';
  _compDetailTeam = 'all';
  _compDetailComp = 'all';
  renderCompetitionView();
  const detailEl = document.getElementById('comp-detail-section');
  if (detailEl) detailEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderCompetitionView() {
  const wrap = document.getElementById('comp-root');
  if (!wrap) return;
  const role = sessionStorage.getItem('mo_role') || 'admin';
  const isAdmin = role === 'admin';
  const isCoach = role === 'pelatih';
  const isPlayer = role === 'pemain';

  const withStats = _compPlayers.filter(p => p.has_stats_token || p.stats_cache);
  const syncAllBtn = (!isPlayer && withStats.length > 0)
    ? `<button type="button" class="comp-btn-orange" onclick="syncCompetitionPlayer('all', this)">↻ Sync All</button>`
    : '';
  const toggleAdminTokenBtn = isAdmin
    ? `<button type="button" class="comp-btn-dark" aria-expanded="${_adminTokenPanelOpen ? 'true' : 'false'}" onclick="_adminTokenPanelOpen=!_adminTokenPanelOpen;renderCompetitionView()">${_adminTokenPanelOpen ? 'Tutup Input Link ▴' : 'Input Link Pemain ▾'}</button>`
    : '';

  _pendingRadarMetrics = null;
  if (_compRadarChart) {
    try { _compRadarChart.destroy(); } catch {}
    _compRadarChart = null;
  }

  let html = `<div class="comp-shell">`;

  if (isAdmin || isCoach) {
    html += `
    <div class="comp-top-bar">
      <div class="comp-subtabs" role="tablist" aria-label="Navigasi Statistik Kompetisi">
        <button type="button" role="tab" aria-selected="${_compSubTab === 'tim' ? 'true' : 'false'}" class="comp-subtab-btn ${_compSubTab === 'tim' ? 'active' : ''}" onclick="_compSubTab='tim';renderCompetitionView()">Tim</button>
        <button type="button" role="tab" aria-selected="${_compSubTab === 'player' ? 'true' : 'false'}" class="comp-subtab-btn ${_compSubTab === 'player' ? 'active' : ''}" onclick="_compSubTab='player';renderCompetitionView()">Player</button>
      </div>
      <div class="comp-actions">
        ${toggleAdminTokenBtn}
        ${syncAllBtn}
      </div>
    </div>`;
  }

  if (isAdmin && _adminTokenPanelOpen) {
    const levelOpts = ['SMP', 'SMA', 'UNIV', 'KU'];
    const genderOpts = _adminTokCat ? ['Putra', 'Putri'] : [];
    const schoolOpts = (_adminTokCat && _adminTokGender)
      ? [...new Set(
          _compPlayers
            .filter(p => p.team === _adminTokCat && p.gender === _adminTokGender)
            .map(p => String(p.school_name || '').trim())
            .filter(Boolean)
        )].sort()
      : [];

    const filteredAdminPlayers = getAdminTokenFilteredPlayers();
    const selectedAdminPlayer = _adminTokPlayerId
      ? filteredAdminPlayers.find(p => p.id === _adminTokPlayerId) || null
      : null;
    if (!selectedAdminPlayer) _adminTokPlayerId = '';

    html += `
    <div class="comp-admin-token-box">
      <div class="comp-admin-token-head">
        <span style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:.92rem;letter-spacing:.06em;text-transform:uppercase;color:#FF8A3D">Input Link Pemain</span>
        <button type="button" onclick="_adminTokenPanelOpen=false;renderCompetitionView()" style="background:none;border:none;color:#C7B3B8;font-size:.74rem;cursor:pointer">Tutup</button>
      </div>
      <div class="comp-admin-token-row">
        <select class="comp-select" aria-label="Pilih Level" onchange="_adminTokCat=this.value;_adminTokGender='';_adminTokSchool='';_adminTokPlayerId='';renderCompetitionView()">
          <option value="">-- Pilih Level --</option>
          ${levelOpts.map(c => `<option value="${c}" ${_adminTokCat === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
        <select class="comp-select" aria-label="Pilih Gender" ${!_adminTokCat ? 'disabled' : ''} onchange="_adminTokGender=this.value;_adminTokSchool='';_adminTokPlayerId='';renderCompetitionView()">
          <option value="">-- Pilih Gender --</option>
          ${genderOpts.map(g => `<option value="${g}" ${_adminTokGender === g ? 'selected' : ''}>${g}</option>`).join('')}
        </select>
        <select class="comp-select" aria-label="Pilih Tim" ${!_adminTokGender ? 'disabled' : ''} onchange="_adminTokSchool=this.value;_adminTokPlayerId='';renderCompetitionView()">
          <option value="">-- Pilih Tim --</option>
          ${schoolOpts.map(s => `<option value="${escHtml(s)}" ${_adminTokSchool === s ? 'selected' : ''}>${escHtml(s)}</option>`).join('')}
        </select>
        <select class="comp-select" id="comp-admin-player-sel" aria-label="Pilih Nama Pemain" ${!_adminTokSchool ? 'disabled' : ''} onchange="onAdminTokenPlayerChange(this.value)">
          <option value="">${!_adminTokSchool ? '-- Pilih Nama Pemain --' : (filteredAdminPlayers.length ? '-- Pilih Nama Pemain --' : 'Tidak ada pemain')}</option>
          ${filteredAdminPlayers.map(p => `<option value="${p.id}" ${p.id === _adminTokPlayerId ? 'selected' : ''}>${escHtml(p.name)}${p.grade ? ' (' + escHtml(p.grade) + ')' : ''}${p.has_stats_token ? ' ✓' : ''}</option>`).join('')}
        </select>
      </div>
      ${selectedAdminPlayer ? `
      <div class="comp-admin-token-row">
        <input class="comp-input" id="comp-admin-token-input" type="text" style="flex:1;min-width:220px" placeholder="Paste link https://statsyour.vercel.app/api/player-report?token=... atau token" value="${escHtml(selectedAdminPlayer.stats_token || '')}" />
        <button type="button" class="comp-btn-orange" id="comp-admin-token-save" onclick="saveAdminPlayerStatsToken()">Save &amp; Sync</button>
      </div>` : `
      <div style="font-size:.74rem;color:#A8969B">Pilih Level, Gender, Tim, lalu Nama Pemain untuk menampilkan input Link / Token.</div>`}
    </div>`;
  }

  if (isAdmin || isCoach) {
    if (_compSubTab === 'tim') {
      html += renderTimTabSection(withStats);
    } else {
      html += renderPlayerTabSection(withStats);
    }
  } else {
    html += renderPlayerDetailSection(_compPlayers, true);
  }

  html += `</div>`;
  wrap.innerHTML = html;
  if (_pendingRadarMetrics) {
    const metricsForRadar = _pendingRadarMetrics;
    requestAnimationFrame(() => renderCompRadarChart(metricsForRadar));
  }
}

function renderCompRadarChart(m) {
  const cvs = document.getElementById('comp-radar-canvas');
  if (!cvs || typeof Chart === 'undefined') return;
  if (_compRadarChart) {
    try { _compRadarChart.destroy(); } catch {}
    _compRadarChart = null;
  }

  const rawDisplay = [
    `${fmtNum(m.fgPct)}%`,
    `${fmtNum(m.p2Pct)}%`,
    `${fmtNum(m.p3Pct)}%`,
    `${fmtNum(m.ftPct)}%`,
    `${fmtNum(m.rpg)} /g`,
    `${fmtNum(m.apg)} /g`,
    `${fmtNum(m.tovPerGame)} /g`,
  ];

  // Normalize all 7 axes to 0-100 scale for balanced spider radar
  const dataVals = [
    Math.min(m.fgPct, 100),
    Math.min(m.p2Pct, 100),
    Math.min(m.p3Pct, 100),
    Math.min(m.ftPct, 100),
    Math.min((m.rpg / 12) * 100, 100),
    Math.min((m.apg / 8) * 100, 100),
    Math.min((m.tovPerGame / 6) * 100, 100),
  ];

  _compRadarChart = new Chart(cvs.getContext('2d'), {
    type: 'radar',
    data: {
      labels: [
        `FG% (${rawDisplay[0]})`,
        `2PT% (${rawDisplay[1]})`,
        `3PT% (${rawDisplay[2]})`,
        `FT% (${rawDisplay[3]})`,
        `REB (${rawDisplay[4]})`,
        `AST (${rawDisplay[5]})`,
        `TO (${rawDisplay[6]})`,
      ],
      datasets: [{
        label: 'Per Game Profile',
        data: dataVals,
        backgroundColor: 'rgba(255, 107, 26, 0.24)',
        borderColor: '#FF6B1A',
        borderWidth: 2.2,
        pointBackgroundColor: '#FF8A3D',
        pointBorderColor: '#141013',
        pointBorderWidth: 1.5,
        pointRadius: 3.8,
        pointHoverRadius: 5.5,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ` ${rawDisplay[ctx.dataIndex]}`,
          },
        },
      },
      scales: {
        r: {
          min: 0,
          max: 100,
          ticks: {
            display: false,
            stepSize: 25,
          },
          grid: {
            color: 'rgba(255, 255, 255, 0.08)',
          },
          angleLines: {
            color: 'rgba(255, 255, 255, 0.08)',
          },
          pointLabels: {
            color: '#FAF0E6',
            font: {
              family: "'Barlow Condensed', sans-serif",
              size: 11,
              weight: '700',
            },
          },
        },
      },
    },
  });
}

function renderTimTabSection(withStats) {
  const levelOpts = ['SMP', 'SMA', 'UNIV', 'KU'].filter(lvl =>
    withStats.some(p => p.team === lvl)
  );
  const availLevels = levelOpts.length ? levelOpts : ['SMP', 'SMA', 'UNIV', 'KU'];
  const genderOpts = _timCat
    ? ['Putra', 'Putri'].filter(g => withStats.some(p => p.team === _timCat && p.gender === g))
    : [];
  const schoolOpts = (_timCat && _timGender)
    ? [...new Set(
        withStats
          .filter(p => p.team === _timCat && p.gender === _timGender)
          .map(p => String(p.school_name || '').trim())
          .filter(Boolean)
      )].sort()
    : [];

  if (_timCat && !availLevels.includes(_timCat)) { _timCat = ''; _timGender = ''; _timSchool = ''; }
  if (_timGender && !genderOpts.includes(_timGender)) { _timGender = ''; _timSchool = ''; }
  if (_timSchool && !schoolOpts.includes(_timSchool)) { _timSchool = ''; }

  const filterBarHtml = `
    <div class="comp-filter-bar">
      <span class="comp-filter-label">Filter Tim:</span>
      <select class="comp-select" aria-label="Level Tim" onchange="_timCat=this.value;_timGender='';_timSchool='';_top5Comp='all';renderCompetitionView()">
        <option value="">-- Pilih Level --</option>
        ${availLevels.map(c => `<option value="${c}" ${_timCat === c ? 'selected' : ''}>${c}</option>`).join('')}
      </select>
      <select class="comp-select" aria-label="Gender Tim" ${!_timCat ? 'disabled' : ''} onchange="_timGender=this.value;_timSchool='';_top5Comp='all';renderCompetitionView()">
        <option value="">-- Pilih Gender --</option>
        ${genderOpts.map(g => `<option value="${g}" ${_timGender === g ? 'selected' : ''}>${g}</option>`).join('')}
      </select>
      <select class="comp-select" aria-label="Nama Tim" ${!_timGender ? 'disabled' : ''} onchange="_timSchool=this.value;_top5Comp='all';renderCompetitionView()">
        <option value="">-- Pilih Nama Tim --</option>
        ${schoolOpts.map(s => `<option value="${escHtml(s)}" ${_timSchool === s ? 'selected' : ''}>${escHtml(s)}</option>`).join('')}
      </select>
    </div>`;

  if (!_timCat || !_timGender || !_timSchool) {
    const missing = !_timCat
      ? 'Level, Gender, dan Nama Tim'
      : !_timGender
        ? 'Gender dan Nama Tim'
        : 'Nama Tim';
    return filterBarHtml + `
      <div class="comp-empty">
        <div class="comp-empty-title">Pilih Tim Terlebih Dahulu</div>
        <div class="comp-empty-sub">Silakan pilih ${missing} pada filter di atas untuk menampilkan statistik tim dan Top 5 Performance.</div>
      </div>`;
  }

  const teamPlayers = withStats.filter(p =>
    p.team === _timCat &&
    p.gender === _timGender &&
    String(p.school_name || '').trim() === _timSchool
  );

  return filterBarHtml + renderTop5Section(teamPlayers) + renderTimRosterSection(teamPlayers);
}

function renderTimRosterSection(teamPlayers) {
  const filtered = teamPlayers.filter(p => {
    if (_top5Comp === 'all') return true;
    const m = computeCompMetrics(p, 'all', 'all', _top5Comp);
    return m.gp > 0;
  });

  const rowsHtml = filtered.length
    ? filtered.map(p => {
        const m = computeCompMetrics(p, 'all', 'all', _top5Comp);
        const synced = Boolean(p.stats_cache);
        return `
          <tr>
            <td style="font-weight:700">${escHtml(p.full_name || p.name)}</td>
            <td>${escHtml(p.team)} ${escHtml(p.gender)}${p.grade ? ' · ' + escHtml(p.grade) : ''}</td>
            <td>${escHtml(p.school_name || '-')}</td>
            <td>${m.competitions.length ? m.competitions.map(c => `<span class="comp-pill">${escHtml(c)}</span>`).join(' ') : '-'}</td>
            <td style="font-weight:700;color:#FF8A3D">${synced ? m.gp : '-'}</td>
            <td style="font-weight:700;color:#FF8A3D">${synced ? fmtNum(m.ppg) : '-'}</td>
            <td style="font-weight:700;color:#FF8A3D">${synced ? Math.round(m.effTotal) : '-'}</td>
            <td>${synced ? '<span class="comp-status-ok">Synced</span>' : '<span class="comp-status-wait">Belum Sync</span>'}</td>
            <td style="text-align:right">
              <button type="button" class="comp-btn-dark" style="padding:4px 10px;font-size:.72rem" onclick="selectCompPlayer('${p.id}')">Detail</button>
            </td>
          </tr>`;
      }).join('')
    : `<tr><td colspan="9" style="text-align:center;padding:24px;color:#A8969B">Belum ada pemain yang masuk pada filter kompetisi ini.</td></tr>`;

  return `
    <div class="comp-card">
      <div class="comp-card-head">
        <div class="comp-card-title">Daftar Pemain Tim (${escHtml(_timSchool)})</div>
        <span style="font-size:.74rem;color:#C7B3B8">${filtered.length} pemain terdaftar</span>
      </div>
      <div class="comp-table-wrap">
        <table class="comp-team-table">
          <thead>
            <tr>
              <th>Nama Pemain</th>
              <th>Level</th>
              <th>Tim</th>
              <th>Competitions</th>
              <th>GP</th>
              <th>PPG</th>
              <th>EFF</th>
              <th>Status</th>
              <th style="text-align:right">Aksi</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>`;
}

function renderTop5Section(teamPlayers) {
  const compSet = new Set();
  teamPlayers.forEach(p => {
    const entries = p.stats_cache?.entries || [];
    entries.forEach(e => {
      if (e.competition) compSet.add(String(e.competition));
    });
  });

  const compOpts = [...compSet].sort();
  if (_top5Comp !== 'all' && !compOpts.includes(_top5Comp)) _top5Comp = 'all';

  const filteredPlayers = teamPlayers.filter(p => Boolean(p.stats_cache));

  const rows = filteredPlayers.map(p => {
    const m = computeCompMetrics(p, 'all', 'all', _top5Comp);
    return { player: p, m };
  }).filter(x => x.m.gp > 0);

  const isPG = _top5Mode === 'per_game';

  const categories = [
    {
      title: 'PTS',
      rule: isPG ? 'PPG' : 'Total PTS',
      filter: x => true,
      val: x => isPG ? x.m.ppg : x.m.pts,
      fmt: v => isPG ? fmtNum(v, 1) : String(Math.round(v)),
    },
    {
      title: 'Efficiency',
      rule: isPG ? 'EFF / Game' : 'Total EFF',
      filter: x => true,
      val: x => isPG ? x.m.effAvg : x.m.effTotal,
      fmt: v => isPG ? fmtNum(v, 1) : String(Math.round(v)),
    },
    {
      title: 'REB',
      rule: isPG ? 'RPG' : 'Total TRB',
      filter: x => true,
      val: x => isPG ? x.m.rpg : x.m.trb,
      fmt: v => isPG ? fmtNum(v, 1) : String(Math.round(v)),
    },
    {
      title: 'FG%',
      rule: isPG ? 'FIBA: Min. 5.0 FGA/g' : 'FIBA: Min. 15 FGA',
      filter: x => isPG ? x.m.fgaPerGame >= 5 : x.m.fga >= 15,
      val: x => x.m.fgPct,
      fmt: v => fmtNum(v, 1) + '%',
    },
    {
      title: '2PT%',
      rule: isPG ? 'FIBA: Min. 3.5 2PA/g' : 'FIBA: Min. 10 2PA',
      filter: x => isPG ? x.m.pa2PerGame >= 3.5 : x.m.pa2 >= 10,
      val: x => x.m.p2Pct,
      fmt: v => fmtNum(v, 1) + '%',
    },
    {
      title: '3PT%',
      rule: isPG ? 'FIBA: Min. 2.5 3PA/g' : 'FIBA: Min. 10 3PA',
      filter: x => isPG ? x.m.pa3PerGame >= 2.5 : x.m.pa3 >= 10,
      val: x => x.m.p3Pct,
      fmt: v => fmtNum(v, 1) + '%',
    },
    {
      title: 'FT%',
      rule: isPG ? 'FIBA: Min. 2.5 FTA/g' : 'FIBA: Min. 10 FTA',
      filter: x => isPG ? x.m.ftaPerGame >= 2.5 : x.m.fta >= 10,
      val: x => x.m.ftPct,
      fmt: v => fmtNum(v, 1) + '%',
    },
    {
      title: 'Offensive Rebound (ORB)',
      rule: isPG ? 'ORB / Game' : 'Total ORB',
      filter: x => true,
      val: x => isPG ? x.m.orbPerGame : x.m.orb,
      fmt: v => isPG ? fmtNum(v, 1) : String(Math.round(v)),
    },
    {
      title: 'Defensive Rebound (DRB)',
      rule: isPG ? 'DRB / Game' : 'Total DRB',
      filter: x => true,
      val: x => isPG ? x.m.drbPerGame : x.m.drb,
      fmt: v => isPG ? fmtNum(v, 1) : String(Math.round(v)),
    },
    {
      title: 'AST',
      rule: isPG ? 'APG' : 'Total AST',
      filter: x => true,
      val: x => isPG ? x.m.apg : x.m.ast,
      fmt: v => isPG ? fmtNum(v, 1) : String(Math.round(v)),
    },
    {
      title: 'TO (Turnovers)',
      rule: isPG ? 'Terbanyak · Min. 8 min/game' : 'Terbanyak · Min. 10/kompetisi',
      filter: x => isPG ? x.m.minPerGame >= 8 : x.m.maxTovInSingleComp >= 10,
      val: x => isPG ? x.m.tovPerGame : x.m.tov,
      fmt: v => isPG ? fmtNum(v, 1) : String(Math.round(v)),
    },
  ];

  const cardsHtml = categories.map(cat => {
    const top = rows
      .filter(cat.filter)
      .map(x => ({ ...x, score: cat.val(x) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    const listHtml = top.length
      ? top.map((item, idx) => `
        <div class="comp-top5-row" onclick="selectCompPlayer('${item.player.id}')">
          <div class="comp-top5-left">
            <div class="comp-rank-num ${idx === 0 ? 'r1' : idx === 1 ? 'r2' : idx === 2 ? 'r3' : ''}">${idx + 1}</div>
            <div style="min-width:0">
              <div class="comp-top5-name">${escHtml(item.player.name)}</div>
              <div class="comp-top5-meta">${escHtml(item.player.team)} ${escHtml(item.player.gender)} · ${item.m.gp} GP</div>
            </div>
          </div>
          <div class="comp-top5-val">${cat.fmt(item.score)}</div>
        </div>`).join('')
      : `<div style="font-size:.73rem;color:#7F6D73;padding:12px 4px;text-align:center">Belum ada pemain memenuhi syarat</div>`;

    return `
      <div class="comp-top5-card">
        <div class="comp-top5-head">
          <div class="comp-top5-cat">${cat.title}</div>
          <div class="comp-top5-rule">${cat.rule}</div>
        </div>
        ${listHtml}
      </div>`;
  }).join('');

  return `
    <div class="comp-card">
      <div class="comp-card-head">
        <div class="comp-card-title">Top 5 Performance</div>
        <div class="comp-filter-row">
          <select class="comp-select" aria-label="Filter Kompetisi Top 5" onchange="_top5Comp=this.value;renderCompetitionView()">
            <option value="all" ${_top5Comp === 'all' ? 'selected' : ''}>All Competitions</option>
            ${compOpts.map(c => `<option value="${escHtml(c)}" ${_top5Comp === c ? 'selected' : ''}>${escHtml(c)}</option>`).join('')}
          </select>
          <div class="comp-mode-switch" role="group" aria-label="Mode Perhitungan">
            <button type="button" class="comp-mode-btn ${_top5Mode === 'total' ? 'active' : ''}" onclick="_top5Mode='total';renderCompetitionView()">Total</button>
            <button type="button" class="comp-mode-btn ${_top5Mode === 'per_game' ? 'active' : ''}" onclick="_top5Mode='per_game';renderCompetitionView()">Per Game</button>
          </div>
        </div>
      </div>
      <div class="comp-top5-grid">${cardsHtml}</div>
    </div>`;
}

function renderPlayerTabSection(withStats) {
  const levelOpts = ['SMP', 'SMA', 'UNIV', 'KU'].filter(lvl =>
    withStats.some(p => p.team === lvl)
  );
  const availLevels = levelOpts.length ? levelOpts : ['SMP', 'SMA', 'UNIV', 'KU'];
  const genderOpts = _playerCat
    ? ['Putra', 'Putri'].filter(g => withStats.some(p => p.team === _playerCat && p.gender === g))
    : [];
  const schoolOpts = (_playerCat && _playerGender)
    ? [...new Set(
        withStats
          .filter(p => p.team === _playerCat && p.gender === _playerGender)
          .map(p => String(p.school_name || '').trim())
          .filter(Boolean)
      )].sort()
    : [];
  const playerOpts = (_playerCat && _playerGender && _playerSchool)
    ? withStats.filter(p =>
        p.team === _playerCat &&
        p.gender === _playerGender &&
        String(p.school_name || '').trim() === _playerSchool
      )
    : [];

  if (_playerCat && !availLevels.includes(_playerCat)) { _playerCat = ''; _playerGender = ''; _playerSchool = ''; _compSelectedPlayerId = ''; }
  if (_playerGender && !genderOpts.includes(_playerGender)) { _playerGender = ''; _playerSchool = ''; _compSelectedPlayerId = ''; }
  if (_playerSchool && !schoolOpts.includes(_playerSchool)) { _playerSchool = ''; _compSelectedPlayerId = ''; }
  if (_compSelectedPlayerId && !playerOpts.some(p => p.id === _compSelectedPlayerId)) { _compSelectedPlayerId = ''; }

  const filterBarHtml = `
    <div class="comp-filter-bar">
      <span class="comp-filter-label">Filter Player:</span>
      <select class="comp-select" aria-label="Level Pemain" onchange="_playerCat=this.value;_playerGender='';_playerSchool='';_compSelectedPlayerId='';renderCompetitionView()">
        <option value="">-- Pilih Level --</option>
        ${availLevels.map(c => `<option value="${c}" ${_playerCat === c ? 'selected' : ''}>${c}</option>`).join('')}
      </select>
      <select class="comp-select" aria-label="Gender Pemain" ${!_playerCat ? 'disabled' : ''} onchange="_playerGender=this.value;_playerSchool='';_compSelectedPlayerId='';renderCompetitionView()">
        <option value="">-- Pilih Gender --</option>
        ${genderOpts.map(g => `<option value="${g}" ${_playerGender === g ? 'selected' : ''}>${g}</option>`).join('')}
      </select>
      <select class="comp-select" aria-label="Nama Tim Pemain" ${!_playerGender ? 'disabled' : ''} onchange="_playerSchool=this.value;_compSelectedPlayerId='';renderCompetitionView()">
        <option value="">-- Pilih Nama Tim --</option>
        ${schoolOpts.map(s => `<option value="${escHtml(s)}" ${_playerSchool === s ? 'selected' : ''}>${escHtml(s)}</option>`).join('')}
      </select>
      <select class="comp-select" aria-label="Nama Pemain" ${!_playerSchool ? 'disabled' : ''} onchange="_compSelectedPlayerId=this.value;_compDetailYear='all';_compDetailTeam='all';_compDetailComp='all';renderCompetitionView()">
        <option value="">-- Pilih Nama Pemain --</option>
        ${playerOpts.map(p => `<option value="${p.id}" ${p.id === _compSelectedPlayerId ? 'selected' : ''}>${escHtml(p.full_name || p.name)}</option>`).join('')}
      </select>
    </div>`;

  if (!_playerCat || !_playerGender || !_playerSchool || !_compSelectedPlayerId) {
    return filterBarHtml + `
      <div class="comp-empty" id="comp-detail-section">
        <div class="comp-empty-title">Pilih Pemain Terlebih Dahulu</div>
        <div class="comp-empty-sub">Silakan pilih Level, Gender, Nama Tim, dan Nama Pemain pada filter di atas untuk menampilkan statistik detail pemain.</div>
      </div>`;
  }

  return filterBarHtml + renderPlayerDetailSection(playerOpts, false);
}

function renderPlayerDetailSection(pool, isPlayer) {
  if (!pool.length) {
    return `<div class="comp-card" id="comp-detail-section"><div class="comp-empty">${isPlayer ? 'Token statistik kompetisi Anda belum diatur oleh Admin.' : 'Belum ada pemain yang memiliki link/token statsyour.vercel.app.'}</div></div>`;
  }

  const active = pool.find(p => p.id === _compSelectedPlayerId) || pool[0];
  _compSelectedPlayerId = active.id;

  const entries = active.stats_cache?.entries || [];
  const years = [...new Set(entries.map(e => String(e.year || '')).filter(Boolean))].sort().reverse();
  const teams = [...new Set(entries.map(e => String(e.team || '')).filter(Boolean))].sort();
  const comps = [...new Set(entries.map(e => String(e.competition || '')).filter(Boolean))].sort();

  const m = computeCompMetrics(active, _compDetailYear, _compDetailTeam, _compDetailComp);
  const extInfo = active.stats_cache?.player || {};
  const syncedTxt = active.stats_synced_at
    ? 'Last sync: ' + new Date(active.stats_synced_at).toLocaleString('id-ID')
    : 'Belum pernah di-sync';

  const syncBtn = active.has_stats_token
    ? `<button type="button" class="comp-btn-dark" onclick="syncCompetitionPlayer('${active.id}', this)">↻ Sync</button>`
    : '';

  if (active.stats_cache) _pendingRadarMetrics = m;

  const bodyHtml = !active.stats_cache
    ? `<div class="comp-empty">Data statistik belum disinkronkan. ${active.has_stats_token ? 'Klik tombol <b>↻ Sync</b> di atas untuk mengambil data dari statsyour.vercel.app.' : 'Admin perlu mengisi token statsyour.vercel.app terlebih dahulu.'}</div>`
    : `
      <!-- Ringkasan (GP, Minutes Play, Efficiency) + Per Game Radar -->
      <div class="comp-overview-grid">
        <div class="comp-summary-stack">
          <div class="comp-sum-box">
            <div class="comp-sum-lbl">Games Played (GP)</div>
            <div class="comp-sum-big">${m.gp}</div>
            <div class="comp-comp-pills">
              ${m.competitions.length ? m.competitions.map(c => `<span class="comp-pill">${escHtml(c)}</span>`).join('') : '<span class="comp-sum-sub">Belum ada kompetisi</span>'}
            </div>
          </div>
          <div class="comp-sum-box">
            <div class="comp-sum-lbl">Minutes Play</div>
            <div class="comp-sum-big">${fmtMinutes(m.minTotal)}</div>
            <div class="comp-sum-sub">${fmtNum(m.minPerGame, 1)} min / game</div>
          </div>
          <div class="comp-sum-box">
            <div class="comp-sum-lbl">Efficiency</div>
            <div class="comp-sum-big">${Math.round(m.effTotal)}</div>
            <div class="comp-sum-sub">${fmtNum(m.effAvg, 1)} eff / game</div>
          </div>
        </div>
        <div class="comp-radar-card">
          <div class="comp-radar-head">
            <div class="comp-radar-title">Per Game</div>
            <div class="comp-radar-sub">${_compDetailComp === 'all' ? 'Semua Kompetisi' : escHtml(_compDetailComp)}</div>
          </div>
          <div class="comp-radar-canvas-wrap">
            <canvas id="comp-radar-canvas"></canvas>
          </div>
        </div>
      </div>

      <!-- Per Game Averages -->
      <div class="comp-block-title">Per Game Averages</div>
      <div class="comp-stat-grid">
        <div class="comp-stat-box"><div class="comp-stat-lbl">PPG</div><div class="comp-stat-val">${fmtNum(m.ppg)}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">FG / Game</div><div class="comp-stat-val">${fmtNum(m.fgPerGame)}</div><div class="comp-stat-sub">${fmtNum(m.fgaPerGame)} FGA/g</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">FT / Game</div><div class="comp-stat-val">${fmtNum(m.ftPerGame)}</div><div class="comp-stat-sub">${fmtNum(m.ftaPerGame)} FTA/g</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">REB / Game</div><div class="comp-stat-val">${fmtNum(m.rpg)}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">AST / Game</div><div class="comp-stat-val">${fmtNum(m.apg)}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">TO / Game</div><div class="comp-stat-val">${fmtNum(m.tovPerGame)}</div></div>
      </div>

      <!-- Shooting Percentages -->
      <div class="comp-block-title">Shooting Percentages</div>
      <div class="comp-stat-grid">
        <div class="comp-stat-box"><div class="comp-stat-lbl">FG%</div><div class="comp-stat-val">${fmtNum(m.fgPct)}%</div><div class="comp-stat-sub">${m.fgm}/${m.fga}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">2PT%</div><div class="comp-stat-val">${fmtNum(m.p2Pct)}%</div><div class="comp-stat-sub">${m.pm2}/${m.pa2}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">3PT%</div><div class="comp-stat-val">${fmtNum(m.p3Pct)}%</div><div class="comp-stat-sub">${m.pm3}/${m.pa3}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">FT%</div><div class="comp-stat-val">${fmtNum(m.ftPct)}%</div><div class="comp-stat-sub">${m.ftm}/${m.fta}</div></div>
      </div>

      <!-- Total Semua Game -->
      <div class="comp-block-title">Total Semua Game</div>
      <div class="comp-stat-grid">
        <div class="comp-stat-box"><div class="comp-stat-lbl">PTS</div><div class="comp-stat-val">${m.pts}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">FG (FGM/FGA)</div><div class="comp-stat-val">${m.fgm}/${m.fga}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">2PT (2PM/2PA)</div><div class="comp-stat-val">${m.pm2}/${m.pa2}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">3PT (3PM/3PA)</div><div class="comp-stat-val">${m.pm3}/${m.pa3}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">FT (FTM/FTA)</div><div class="comp-stat-val">${m.ftm}/${m.fta}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">Offensive Rebound (ORB)</div><div class="comp-stat-val">${m.orb}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">Defensive Rebound (DRB)</div><div class="comp-stat-val">${m.drb}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">Rebound (TRB)</div><div class="comp-stat-val">${m.trb}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">AST</div><div class="comp-stat-val">${m.ast}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">STL</div><div class="comp-stat-val">${m.stl}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">TO</div><div class="comp-stat-val">${m.tov}</div></div>
        <div class="comp-stat-box"><div class="comp-stat-lbl">BLK</div><div class="comp-stat-val">${m.blk}</div></div>
      </div>`;

  return `
    <div class="comp-card" id="comp-detail-section">
      <div class="comp-player-header">
        <div class="comp-player-ident">
          <div class="comp-player-num">#${escHtml(extInfo.number || '—')}</div>
          <div>
            <div class="comp-player-name">${escHtml(active.full_name || active.name)}</div>
            <div class="comp-player-sub">${escHtml(active.team)} ${escHtml(active.gender)}${extInfo.position ? ' · ' + escHtml(extInfo.position) : ''} · ${escHtml(syncedTxt)}</div>
          </div>
        </div>
        <div class="comp-filter-row">
          <select class="comp-select" onchange="_compDetailYear=this.value;renderCompetitionView()">
            <option value="all" ${_compDetailYear === 'all' ? 'selected' : ''}>All Years</option>
            ${years.map(y => `<option value="${escHtml(y)}" ${_compDetailYear === y ? 'selected' : ''}>${escHtml(y)}</option>`).join('')}
          </select>
          <select class="comp-select" onchange="_compDetailTeam=this.value;renderCompetitionView()">
            <option value="all" ${_compDetailTeam === 'all' ? 'selected' : ''}>All Teams</option>
            ${teams.map(t => `<option value="${escHtml(t)}" ${_compDetailTeam === t ? 'selected' : ''}>${escHtml(t)}</option>`).join('')}
          </select>
          <select class="comp-select" onchange="_compDetailComp=this.value;renderCompetitionView()">
            <option value="all" ${_compDetailComp === 'all' ? 'selected' : ''}>All Competitions</option>
            ${comps.map(c => `<option value="${escHtml(c)}" ${_compDetailComp === c ? 'selected' : ''}>${escHtml(c)}</option>`).join('')}
          </select>
          ${syncBtn}
        </div>
      </div>
      ${bodyHtml}
    </div>`;
}
