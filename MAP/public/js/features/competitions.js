// ════════════ STATISTICS COMPETITIONS (Data & Bridge untuk components/competitions/CompetitionsView.jsx) ════════════
window.__mapCompetitionsRefresh = null;

function _refreshCompetitionsView() {
  if (typeof window.__mapCompetitionsRefresh === 'function') window.__mapCompetitionsRefresh();
}

let _compPlayers = [];
let _compLoading = false;
let _compError = '';
let _compSyncingId = '';
let _compSavingToken = false;

let _compSelectedPlayerId = '';
let _compSubTab = 'tim'; // 'tim' | 'player'
let _compDetailYear = 'all';
let _compDetailTeam = 'all';
let _compDetailComp = 'all';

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

function safeNum(val) {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function safeDiv(num, den) {
  const a = safeNum(num);
  const b = safeNum(den);
  if (b <= 0) return 0;
  const res = a / b;
  return Number.isFinite(res) ? res : 0;
}

function parseMinutesValue(row) {
  if (!row) return 0;
  if (typeof row.minutes === 'number' && Number.isFinite(row.minutes)) return row.minutes;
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
  const m = Math.round(safeNum(totalMins));
  return `${m}m`;
}

function fmtNum(val, dec = 1) {
  const n = Number(val);
  return Number.isFinite(n) ? n.toFixed(dec) : (0).toFixed(dec);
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
    const gp = safeNum(s.gp);
    const pts = safeNum(t.pts);
    const fga = safeNum(t.fga);
    const fgm = safeNum(t.fgm);
    const pa2 = safeNum(t.pa2);
    const pm2 = safeNum(t.pm2);
    const pa3 = safeNum(t.pa3);
    const pm3 = safeNum(t.pm3);
    const fta = safeNum(t.fta);
    const ftm = safeNum(t.ftm);
    const orb = safeNum(t.orb);
    const drb = safeNum(t.drb);
    const trb = safeNum(t.trb);
    const ast = safeNum(t.ast);
    const stl = safeNum(t.stl);
    const blk = safeNum(t.blk);
    const tov = safeNum(t.tov);
    const pf = safeNum(t.pf);
    const effTotal = safeNum(s.effTotal);
    const minTotal = parseMinutesValue({ minsText: s.minTotal });
    const minPerGame = parseMinutesValue({ minsText: s.minPerGame }) || safeDiv(minTotal, gp);

    return {
      gp,
      competitions: Array.isArray(cache.filters?.competitions) ? cache.filters.competitions : [],
      minTotal,
      minPerGame,
      effTotal,
      effAvg: safeNum(s.effAvg) || safeDiv(effTotal, gp),
      pts, fgm, fga, pm2, pa2, pm3, pa3, ftm, fta,
      orb, drb, trb, ast, stl, blk, tov, pf,
      maxTovInSingleComp: tov,
      ppg: safeNum(s.ppg) || safeDiv(pts, gp),
      fgPerGame: safeDiv(fgm, gp),
      fgaPerGame: safeDiv(fga, gp),
      ftPerGame: safeDiv(ftm, gp),
      ftaPerGame: safeDiv(fta, gp),
      rpg: safeNum(s.rpg) || safeDiv(trb, gp),
      apg: safeNum(s.apg) || safeDiv(ast, gp),
      tovPerGame: safeDiv(tov, gp),
      orbPerGame: safeDiv(orb, gp),
      drbPerGame: safeDiv(drb, gp),
      pa2PerGame: safeDiv(pa2, gp),
      pa3PerGame: safeDiv(pa3, gp),
      fgPct: safeDiv(fgm, fga) * 100,
      p2Pct: safeDiv(pm2, pa2) * 100,
      p3Pct: safeDiv(pm3, pa3) * 100,
      ftPct: safeDiv(ftm, fta) * 100,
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
    const eTov = safeNum(r.tov);
    if (compName) tovByComp[compName] = (tovByComp[compName] || 0) + eTov;

    pts += safeNum(r.pts);
    fgm += safeNum(r.fgm);
    fga += safeNum(r.fga);
    pm2 += safeNum(r.pm2);
    pa2 += safeNum(r.pa2);
    pm3 += safeNum(r.pm3);
    pa3 += safeNum(r.pa3);
    ftm += safeNum(r.ftm);
    fta += safeNum(r.fta);
    orb += safeNum(r.orb);
    drb += safeNum(r.drb);
    trb += safeNum(r.trb);
    ast += safeNum(r.ast);
    stl += safeNum(r.stl);
    blk += safeNum(r.blk);
    tov += eTov;
    pf += safeNum(r.pf);
    effTotal += safeNum(r.eff);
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
    minPerGame: safeDiv(minTotal, gp),
    effTotal,
    effAvg: safeDiv(effTotal, gp),
    pts, fgm, fga, pm2, pa2, pm3, pa3, ftm, fta,
    orb, drb, trb, ast, stl, blk, tov, pf,
    maxTovInSingleComp,
    ppg: safeDiv(pts, gp),
    fgPerGame: safeDiv(fgm, gp),
    fgaPerGame: safeDiv(fga, gp),
    ftPerGame: safeDiv(ftm, gp),
    ftaPerGame: safeDiv(fta, gp),
    rpg: safeDiv(trb, gp),
    apg: safeDiv(ast, gp),
    tovPerGame: safeDiv(tov, gp),
    orbPerGame: safeDiv(orb, gp),
    drbPerGame: safeDiv(drb, gp),
    pa2PerGame: safeDiv(pa2, gp),
    pa3PerGame: safeDiv(pa3, gp),
    fgPct: safeDiv(fgm, fga) * 100,
    p2Pct: safeDiv(pm2, pa2) * 100,
    p3Pct: safeDiv(pm3, pa3) * 100,
    ftPct: safeDiv(ftm, fta) * 100,
  };
}

function loadCompetitionStats() {
  _compLoading = true;
  _compError = '';
  _refreshCompetitionsView();
  const token = sessionStorage.getItem('mo_token') || '';

  fetch('/api/competition-stats?token=' + encodeURIComponent(token))
    .then(r => r.json())
    .then(res => {
      _compLoading = false;
      if (!res || !res.success) {
        _compError = res?.message || 'Gagal memuat data.';
        _refreshCompetitionsView();
        return;
      }
      _compPlayers = res.players || [];
      _refreshCompetitionsView();
    })
    .catch(err => {
      _compLoading = false;
      _compError = 'Error: ' + err.message;
      _refreshCompetitionsView();
    });
}

function syncCompetitionPlayer(playerId) {
  const token = sessionStorage.getItem('mo_token') || '';
  _compSyncingId = String(playerId || '');
  _refreshCompetitionsView();

  fetch('/api/competition-stats', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, action: 'sync', playerId })
  })
    .then(r => r.json())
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
    })
    .catch(err => {
      if (typeof showToast === 'function') showToast('Error: ' + err.message, 'err');
    })
    .finally(() => {
      _compSyncingId = '';
      _refreshCompetitionsView();
    });
}

function saveAdminPlayerStatsToken(playerIdArg, inputValArg) {
  const token = sessionStorage.getItem('mo_token') || '';
  const playerId = playerIdArg !== undefined
    ? playerIdArg
    : ((document.getElementById('comp-admin-player-sel') || {}).value || '');
  const inputVal = inputValArg !== undefined
    ? inputValArg
    : ((document.getElementById('comp-admin-token-input') || {}).value || '');
  if (!playerId) return;

  _compSavingToken = true;
  _refreshCompetitionsView();

  fetch('/api/competition-stats', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, action: 'save_token', playerId, statsTokenInput: inputVal, syncNow: true })
  })
    .then(r => r.json())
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
    })
    .catch(err => {
      if (typeof showToast === 'function') showToast('Error: ' + err.message, 'err');
    })
    .finally(() => {
      _compSavingToken = false;
      _refreshCompetitionsView();
    });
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
  _refreshCompetitionsView();
  requestAnimationFrame(() => {
    const detailEl = document.getElementById('comp-detail-section');
    if (detailEl) detailEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function renderCompetitionView() {
  _refreshCompetitionsView();
}

window.__mapCompetitionsBridge = {
  refresh: _refreshCompetitionsView,
  loadCompetitionStats,
  syncCompetitionPlayer,
  saveAdminPlayerStatsToken,
  selectCompPlayer,
  computeCompMetrics,
  fmtMinutes,
  fmtNum,
  getAdminTokenFilteredPlayers,
  getState: () => ({
    players: _compPlayers,
    loading: _compLoading,
    error: _compError,
    syncingId: _compSyncingId,
    savingToken: _compSavingToken,
    role: sessionStorage.getItem('mo_role') || 'admin',
    subTab: _compSubTab,
    selectedPlayerId: _compSelectedPlayerId,
    detailYear: _compDetailYear,
    detailTeam: _compDetailTeam,
    detailComp: _compDetailComp,
    adminTokenPanelOpen: _adminTokenPanelOpen,
    adminTokCat: _adminTokCat,
    adminTokGender: _adminTokGender,
    adminTokSchool: _adminTokSchool,
    adminTokPlayerId: _adminTokPlayerId,
    timCat: _timCat,
    timGender: _timGender,
    timSchool: _timSchool,
    top5Comp: _top5Comp,
    top5Mode: _top5Mode,
    playerCat: _playerCat,
    playerGender: _playerGender,
    playerSchool: _playerSchool,
  }),
  setSubTab: (tab) => {
    _compSubTab = tab;
    _refreshCompetitionsView();
  },
  setAdminTokenPanelOpen: (open) => {
    _adminTokenPanelOpen = Boolean(open);
    _refreshCompetitionsView();
  },
  setAdminTokCat: (val) => {
    _adminTokCat = val;
    _adminTokGender = '';
    _adminTokSchool = '';
    _adminTokPlayerId = '';
    _refreshCompetitionsView();
  },
  setAdminTokGender: (val) => {
    _adminTokGender = val;
    _adminTokSchool = '';
    _adminTokPlayerId = '';
    _refreshCompetitionsView();
  },
  setAdminTokSchool: (val) => {
    _adminTokSchool = val;
    _adminTokPlayerId = '';
    _refreshCompetitionsView();
  },
  setAdminTokPlayerId: (val) => {
    _adminTokPlayerId = val;
    _refreshCompetitionsView();
  },
  setTimCat: (val) => {
    _timCat = val;
    _timGender = '';
    _timSchool = '';
    _top5Comp = 'all';
    _refreshCompetitionsView();
  },
  setTimGender: (val) => {
    _timGender = val;
    _timSchool = '';
    _top5Comp = 'all';
    _refreshCompetitionsView();
  },
  setTimSchool: (val) => {
    _timSchool = val;
    _top5Comp = 'all';
    _refreshCompetitionsView();
  },
  setTop5Comp: (val) => {
    _top5Comp = val || 'all';
    _refreshCompetitionsView();
  },
  setTop5Mode: (mode) => {
    _top5Mode = mode;
    _refreshCompetitionsView();
  },
  setPlayerCat: (val) => {
    _playerCat = val;
    _playerGender = '';
    _playerSchool = '';
    _compSelectedPlayerId = '';
    _refreshCompetitionsView();
  },
  setPlayerGender: (val) => {
    _playerGender = val;
    _playerSchool = '';
    _compSelectedPlayerId = '';
    _refreshCompetitionsView();
  },
  setPlayerSchool: (val) => {
    _playerSchool = val;
    _compSelectedPlayerId = '';
    _refreshCompetitionsView();
  },
  setSelectedPlayerId: (pid) => {
    _compSelectedPlayerId = pid;
    _compDetailYear = 'all';
    _compDetailTeam = 'all';
    _compDetailComp = 'all';
    _refreshCompetitionsView();
  },
  setDetailYear: (val) => {
    _compDetailYear = val || 'all';
    _refreshCompetitionsView();
  },
  setDetailTeam: (val) => {
    _compDetailTeam = val || 'all';
    _refreshCompetitionsView();
  },
  setDetailComp: (val) => {
    _compDetailComp = val || 'all';
    _refreshCompetitionsView();
  },
};
