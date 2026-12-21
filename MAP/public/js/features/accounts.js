// ════════════ ACCOUNT CENTER (ADMIN ONLY) ════════════
let _accountsCache = [];
let _acRoleFilter = 'all';
let _acCat = 'all', _acGender = 'all', _acAge = 'all', _acSchool = 'all';
let _acSearch = '';
let _acLoading = false;
let _acError = '';
let _acModal = { open: false, account: null, nonce: 0 };

function notifyAccountsView() {
  if (typeof window.__mapAccountsRefresh === 'function') {
    window.__mapAccountsRefresh();
  }
}

function renderAcCatBar() {
  const container = document.getElementById('ac-cat-bar');
  if (!container) return;
  const extraSchools = [...new Set(
    _accountsCache
      .filter(a => {
        if (_acCat === 'all') return true;
        const t = getAccountTeamInfo(a);
        return t.team === _acCat && (_acGender === 'all' || t.gender === _acGender);
      })
      .map(a => (a.school_name || a.club_name || a.players?.school_name || '').trim())
      .filter(Boolean)
  )];
  renderCatFilterBar({
    containerId: 'ac-cat-bar',
    cat: _acCat, gender: _acGender, age: _acAge, school: _acSchool,
    includePlaceholderCat: false, includeAllCat: true, includeAllGender: true, showGradeFilter: true,
    extraSchools,
    onCatChange: 'onAcCatChange', onGenderChange: 'onAcGenderChange', onAgeChange: 'onAcAgeChange', onSchoolChange: 'onAcSchoolChange'
  });
}

window.onAcCatChange = function(v) { _acCat = v || 'all'; _acGender = 'all'; _acAge = 'all'; _acSchool = 'all'; renderAccountsList(); };
window.onAcGenderChange = function(g) { _acGender = g || 'all'; _acSchool = 'all'; renderAccountsList(); };
window.onAcAgeChange = function(a) { _acAge = a || 'all'; renderAccountsList(); };
window.onAcSchoolChange = function(s) { _acSchool = s || 'all'; renderAccountsList(); };

function getAccountTeamInfo(a) {
  if (a.role === 'pemain') {
    return { team: a.players?.team || '', gender: a.players?.gender || '', grade: a.players?.grade || '' };
  }
  if (a.role === 'pelatih') {
    const tObj = TEAMS.find(t => t.key === a.team || (a.team === 'SMP-Putra' && t.key === 'SMP'));
    return { team: tObj ? tObj.team : '', gender: tObj ? tObj.gender : '', grade: a.ku_age && a.ku_age !== 'all' ? a.ku_age : '' };
  }
  return { team: '', gender: '', grade: '' };
}

function accountMatchesSeason(a, curSeason) {
  if (!curSeason || !curSeason.year) return true;
  const sYear = Number(curSeason.year);
  if (a.player_id && Array.isArray(players)) {
    const pMatch = players.find(p => !p.__absSessions && String(p.id) === String(a.player_id));
    if (pMatch && ((pMatch.months && pMatch.months.length > 0) || (pMatch.attendance && Object.keys(pMatch.attendance).length > 0))) {
      return true;
    }
  }
  if (a.created_at) {
    const cYear = new Date(a.created_at).getFullYear();
    if (!Number.isNaN(cYear) && cYear > sYear) return false;
  }
  if (curSeason.status === 'active' && a.players?.status === 'graduated') {
    return false;
  }
  return true;
}

function getAccountsModel() {
  const curSeason = (typeof allSeasons !== 'undefined' && Array.isArray(allSeasons))
    ? allSeasons.find(s => s.id === currentSeasonId)
    : null;

  const resetCount = _accountsCache.filter(a => a.reset_requested).length;
  const q = (_acSearch || '').toLowerCase().trim();

  const filtered = _accountsCache.filter(a => {
    if (!accountMatchesSeason(a, curSeason)) return false;
    if (_acRoleFilter === 'reset') { if (!a.reset_requested) return false; }
    else if (_acRoleFilter !== 'all' && a.role !== _acRoleFilter) return false;

    const info = getAccountTeamInfo(a);
    if (_acCat !== 'all') {
      if (info.team !== _acCat) return false;
      if (_acGender !== 'all' && info.gender !== _acGender) return false;
    }
    if (_acSchool !== 'all') {
      const sch = (a.school_name || a.club_name || a.players?.school_name || '').trim().toLowerCase();
      if (sch !== _acSchool.trim().toLowerCase()) return false;
    }
    if (_acAge !== 'all') {
      if (!info.grade || !matchGradeFilter(info.grade, _acAge)) return false;
    }
    if (q) {
      const hay = [a.name, a.username, a.team, a.school_name, a.club_name, a.ku_age, a.players?.name].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return { filtered, resetCount };
}

function loadAccountsCenter() {
  const token = sessionStorage.getItem('mo_token') || '';
  _acLoading = true;
  _acError = '';
  notifyAccountsView();

  fetch('/api/admin/accounts?token=' + encodeURIComponent(token))
    .then(r => r.json())
    .then(res => {
      _acLoading = false;
      if (!res || !res.success) {
        _acError = res?.message || 'Failed to load accounts.';
        notifyAccountsView();
        return;
      }
      _accountsCache = (res.accounts || []).filter(a => a.role !== 'admin');
      renderAccountsList();
    })
    .catch(err => {
      _acLoading = false;
      _acError = 'Error: ' + err.message;
      notifyAccountsView();
    });
}

function setAccountRoleFilter(role) {
  _acRoleFilter = role || 'all';
  renderAccountsList();
}

function renderAccountsList() {
  renderAcCatBar();
  notifyAccountsView();
}

function openAccountModal(accountId) {
  let acc = null;
  if (accountId) {
    acc = _accountsCache.find(a => String(a.id) === String(accountId)) || null;
    if (!acc) return;
  }
  _acModal = { open: true, account: acc, nonce: _acModal.nonce + 1 };
  notifyAccountsView();
}

function closeAccountModal() {
  _acModal = { open: false, account: null, nonce: _acModal.nonce };
  notifyAccountsView();
}

function saveAccountPayload(payload) {
  const token = sessionStorage.getItem('mo_token') || '';
  const body = { ...payload, token };
  return fetch('/api/admin/accounts', {
    method: body.id ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
    .then(r => r.json())
    .then(res => {
      if (!res || !res.success) {
        showToast(res?.message || 'Failed to save account.', 'err');
        return false;
      }
      closeAccountModal();
      showToast(res.message || 'Account saved!');
      loadAccountsCenter();
      if (typeof loadPlayers === 'function') loadPlayers();
      return true;
    })
    .catch(err => {
      showToast('Error: ' + err.message, 'err');
      return false;
    });
}

function deleteAccountItem(id) {
  const acc = _accountsCache.find(a => String(a.id) === String(id));
  if (!acc) return;
  if (!confirm(`Delete account "${acc.name || acc.username}" (${acc.role})?`)) return;

  let deletePlayerRecord = false;
  if (acc.role === 'pemain' && acc.player_id) {
    deletePlayerRecord = confirm('Also delete this player\'s Player Card & stats data?\n\nOK = Delete account + player data\nCancel = Delete login account only');
  }

  const token = sessionStorage.getItem('mo_token') || '';
  fetch('/api/admin/accounts', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, id, deletePlayerRecord })
  })
    .then(r => r.json())
    .then(res => {
      if (!res || !res.success) {
        showToast(res?.message || 'Failed to delete account.', 'err');
        return;
      }
      showToast(res.message || 'Account deleted.');
      loadAccountsCenter();
      if (deletePlayerRecord && typeof loadPlayers === 'function') loadPlayers();
    })
    .catch(err => showToast('Error: ' + err.message, 'err'));
}

function getKnownInstitutions() {
  const byKey = new Map();
  const add = raw => {
    String(raw || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .forEach(val => {
        const key = val.toLowerCase();
        if (!byKey.has(key)) byKey.set(key, val);
      });
  };
  if (typeof players !== 'undefined' && Array.isArray(players)) {
    players.forEach(p => {
      if (p && !p.__absSessions) add(p.school_name);
    });
  }
  if (Array.isArray(_accountsCache)) {
    _accountsCache.forEach(a => {
      if (!a) return;
      add(a.school_name);
      add(a.club_name);
      add(a.players && a.players.school_name);
    });
  }
  return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b));
}

function getKnownPlayers() {
  const byId = new Map();
  const addPlayer = p => {
    if (!p || !p.id || p.__absSessions || byId.has(p.id)) return;
    byId.set(p.id, {
      id: p.id,
      nama: p.nama || p.full_name || p.name || '(Unnamed)',
      team: p.team || '',
      gender: p.gender || '',
      kelas: p.kelas || p.grade || '',
      school_name: p.school_name || ''
    });
  };
  if (typeof players !== 'undefined' && Array.isArray(players)) {
    players.forEach(addPlayer);
  }
  if (Array.isArray(_accountsCache)) {
    _accountsCache.forEach(a => {
      if (a && a.players) addPlayer(a.players);
    });
  }
  return Array.from(byId.values()).sort((a, b) => a.nama.localeCompare(b.nama));
}

window.__mapAccountsBridge = {
  getState: () => ({
    roleFilter: _acRoleFilter,
    cat: _acCat,
    gender: _acGender,
    age: _acAge,
    school: _acSchool,
    search: _acSearch,
    loading: _acLoading,
    error: _acError,
    modal: _acModal
  }),
  getModel: getAccountsModel,
  getKnownInstitutions,
  getKnownPlayers,
  renderCatBar: renderAcCatBar,
  setRoleFilter: setAccountRoleFilter,
  setSearch: val => {
    _acSearch = val || '';
    notifyAccountsView();
  },
  loadAccountsCenter,
  openAccountModal,
  closeAccountModal,
  saveAccount: saveAccountPayload,
  deleteAccountItem,
  startRolePreview: id => {
    if (typeof startRolePreview === 'function') startRolePreview(id);
  },
  openQuickPlayerModal: () => {
    if (typeof openModal === 'function') openModal();
  }
};
