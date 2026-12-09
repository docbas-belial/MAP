// ════════════ ACCOUNT CENTER (ADMIN ONLY) ════════════
let _accountsCache = [];
let _acRoleFilter = 'all';
let _acCat = 'all', _acGender = 'all', _acAge = 'all', _acSchool = 'all';

function renderAcCatBar() {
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

function loadAccountsCenter() {
  const token = sessionStorage.getItem('mo_token') || '';
  const listEl = document.getElementById('accounts-list');
  if (listEl) listEl.innerHTML = '<div style="padding:28px;text-align:center;color:#D8B8BD;font-size:.82rem">Loading accounts...</div>';

  fetch('/api/admin/accounts', {
    headers: token ? { 'Authorization': 'Bearer ' + token } : {}
  })
    .then(r => r.json())
    .then(res => {
      if (!res || !res.success) {
        if (listEl) listEl.innerHTML = `<div style="padding:28px;text-align:center;color:#FCA5A5;font-size:.82rem">${escHtml(res?.message || 'Failed to load accounts.')}</div>`;
        return;
      }
      _accountsCache = (res.accounts || []).filter(a => a.role !== 'admin');
      renderAccountsList();
    })
    .catch(err => {
      if (listEl) listEl.innerHTML = `<div style="padding:28px;text-align:center;color:#FCA5A5;font-size:.82rem">Error: ${escHtml(err.message)}</div>`;
    });
}

function setAccountRoleFilter(role, btn) {
  _acRoleFilter = role;
  document.querySelectorAll('#ac-role-tabs .tab-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderAccountsList();
}

function renderAccountsList() {
  renderAcCatBar();
  const listEl = document.getElementById('accounts-list');
  if (!listEl) return;

  const curSeason = (typeof allSeasons !== 'undefined' && Array.isArray(allSeasons))
    ? allSeasons.find(s => s.id === currentSeasonId)
    : null;

  const resetCount = _accountsCache.filter(a => a.reset_requested).length;
  const resetTab = document.getElementById('ac-reset-tab');
  if (resetTab) resetTab.textContent = resetCount > 0 ? `🔔 Reset Requests (${resetCount})` : '🔔 Reset Requests';

  const q = ((document.getElementById('ac-search') || {}).value || '').toLowerCase().trim();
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

  const cntEl = document.getElementById('ac-total-count');
  if (cntEl) cntEl.textContent = filtered.length + ' accounts';

  if (!filtered.length) {
    listEl.innerHTML = '<div style="padding:36px;text-align:center;color:#D8B8BD;font-size:.82rem">No accounts match the current filter.</div>';
    return;
  }

  const ROLE_BADGE = {
    pemain:  { label: 'Player',  bg: 'rgba(245,197,24,0.16)', color: '#F5C518', border: 'rgba(245,197,24,0.35)' },
    pelatih: { label: 'Coach',   bg: 'rgba(184,37,56,0.28)', color: '#FCA5A5', border: 'rgba(184,37,56,0.5)' },
    guru:    { label: 'Teacher', bg: 'rgba(46,204,113,0.16)', color: '#7EE2A8', border: 'rgba(46,204,113,0.35)' },
  };

  let html = `<div style="overflow-x:auto"><table class="lb-table" style="min-width:680px">
    <thead><tr>
      <th>Full Name</th>
      <th>Username</th>
      <th>Role</th>
      <th>Details (Level / Tim)</th>
      <th style="text-align:right">Actions</th>
    </tr></thead><tbody>`;

  filtered.forEach(a => {
    const rb = ROLE_BADGE[a.role] || ROLE_BADGE.pemain;
    const details = [];
    if (a.role === 'pemain') {
      if (a.players?.name) details.push('Card: ' + a.players.name);
      if (a.players?.team) details.push(a.players.team + ' ' + (a.players.gender || ''));
      if (a.players?.grade) details.push(a.players.grade);
      if (a.school_name || a.players?.school_name) details.push(a.school_name || a.players.school_name);
      if (!a.player_id) details.push('⚠ Belum terhubung ke Player Card');
    } else if (a.role === 'pelatih') {
      if (a.team) details.push('Team: ' + a.team);
      if (a.ku_age && a.ku_age !== 'all') details.push(a.ku_age);
      if (a.club_name) details.push('Club: ' + a.club_name);
      if (a.school_name) details.push('School: ' + a.school_name);
    } else if (a.role === 'guru') {
      if (a.school_name) details.push('School: ' + a.school_name);
    }

    const resetBadge = a.reset_requested
      ? `<div style="margin-top:4px"><span class="pill" style="background:rgba(239,68,68,0.2);color:#FCA5A5;border:1px solid rgba(239,68,68,0.45)">🔔 Reset Requested</span>${a.reset_note ? ` <span style="font-size:.68rem;color:#F5C518">${escHtml(a.reset_note)}</span>` : ''}</div>`
      : '';

    html += `<tr class="lb-row" style="cursor:default">
      <td style="font-weight:700;color:#FAF0E6">${escHtml(a.name || '—')}${resetBadge}</td>
      <td style="color:#EAD7CE;font-family:monospace;font-size:.78rem">${escHtml(a.username)}</td>
      <td><span class="pill" style="background:${rb.bg};color:${rb.color};border:1px solid ${rb.border}">${rb.label}</span></td>
      <td style="font-size:.75rem;color:#EAD7CE;white-space:normal;max-width:300px">${escHtml(details.join(' · ') || '—')}</td>
      <td style="text-align:right;white-space:nowrap">
        ${(a.role === 'pelatih' || a.role === 'guru' || a.role === 'pemain') ? `<button class="btn-ghost" style="padding:5px 10px;font-size:.7rem;margin-right:4px" onclick="startRolePreview('${a.id}')" title="Lihat aplikasi sebagai akun ini (hanya baca)">👁 Preview</button>` : ''}
        <button class="btn-ghost" style="padding:5px 10px;font-size:.7rem;margin-right:4px" onclick="openAccountModal('${a.id}')">✎ Edit / Password</button>
        <button class="btn-del" style="padding:5px 10px;font-size:.7rem" onclick="deleteAccountItem('${a.id}')">🗑 Delete</button>
      </td>
    </tr>`;
  });

  html += '</tbody></table></div>';
  listEl.innerHTML = html;
}

function toggleAcModalRoleFields() {
  const role = (document.getElementById('ac-role') || {}).value || 'pemain';
  const isEdit = !!((document.getElementById('ac-id') || {}).value);
  const playerBox = document.getElementById('ac-fields-pemain');
  const coachBox = document.getElementById('ac-fields-pelatih');
  const schoolWrap = document.getElementById('ac-school-wrap');
  const playerCreateOnly = document.getElementById('ac-pemain-create-only');

  if (playerBox) playerBox.style.display = role === 'pemain' ? 'block' : 'none';
  if (coachBox) coachBox.style.display = role === 'pelatih' ? 'block' : 'none';
  if (schoolWrap) schoolWrap.style.display = 'block';
  if (playerCreateOnly) playerCreateOnly.style.display = (role === 'pemain' && !isEdit) ? 'block' : 'none';
  updateAcCoachKuVisibility();
}

function updateAcCoachKuVisibility() {
  const tim = (document.getElementById('ac-coach-tim') || {}).value || '';
  const wrap = document.getElementById('ac-coach-ku-wrap');
  if (wrap) wrap.style.display = tim.indexOf('KU-') === 0 ? 'block' : 'none';
}

function updateAcPlayerGradeOptions() {
  const kat = (document.getElementById('ac-p-kat') || {}).value || 'SMA';
  const sel = document.getElementById('ac-p-kelas');
  if (!sel) return;
  if (kat === 'SMA') sel.innerHTML = '<option value="XII">XII</option><option value="XI">XI</option><option value="X" selected>X</option>';
  else if (kat === 'SMP') sel.innerHTML = '<option value="IX">IX</option><option value="VIII">VIII</option><option value="VII" selected>VII</option>';
  else if (kat === 'UNIV') sel.innerHTML = [1,2,3,4,5,6,7,8].map(n => `<option value="Sem ${n}">Sem ${n}</option>`).join('');
  else if (kat === 'KU') sel.innerHTML = ['U12','U13','U14','U15','U16','U17','U18'].map(u => `<option value="${u}">${u}</option>`).join('');
}

function openAccountModal(accountId) {
  const bg = document.getElementById('ac-modal-bg');
  const titleEl = document.getElementById('ac-modal-title');
  const idEl = document.getElementById('ac-id');
  const roleEl = document.getElementById('ac-role');
  const passLbl = document.getElementById('ac-pass-lbl');
  const passEl = document.getElementById('ac-password');
  const form = document.getElementById('ac-form');
  if (!bg || !form) return;
  form.reset();

  if (accountId) {
    const acc = _accountsCache.find(a => String(a.id) === String(accountId));
    if (!acc) return;
    idEl.value = acc.id;
    titleEl.textContent = 'Edit Account (' + (acc.name || acc.username) + ')';
    roleEl.value = acc.role;
    roleEl.disabled = true;
    document.getElementById('ac-nama').value = acc.name || '';
    document.getElementById('ac-username').value = acc.username || '';
    passEl.required = false;
    passEl.placeholder = 'Leave blank to keep current password';
    if (passLbl) passLbl.textContent = 'New Password (Optional)';
    document.getElementById('ac-school').value = acc.school_name || acc.players?.school_name || '';
    document.getElementById('ac-p-nick').value = acc.players?.name || '';
    const tokEl = document.getElementById('ac-p-stats-token');
    if (tokEl) tokEl.value = acc.players?.stats_token || '';
    if (acc.role === 'pelatih') {
      document.getElementById('ac-coach-tim').value = acc.team || 'SMA-Putra';
      document.getElementById('ac-coach-club').value = acc.club_name || '';
      document.getElementById('ac-coach-ku').value = acc.ku_age || 'all';
    }
  } else {
    idEl.value = '';
    titleEl.textContent = 'Add New Account';
    roleEl.disabled = false;
    roleEl.value = 'pemain';
    passEl.required = true;
    passEl.placeholder = 'Enter password';
    if (passLbl) passLbl.textContent = 'Password';
  }

  toggleAcModalRoleFields();
  bg.classList.add('open');
}

function closeAccountModal() {
  const bg = document.getElementById('ac-modal-bg');
  if (bg) bg.classList.remove('open');
}

function saveAccountModal(evt) {
  evt.preventDefault();
  const token = sessionStorage.getItem('mo_token') || '';
  const id = (document.getElementById('ac-id') || {}).value || '';
  const role = (document.getElementById('ac-role') || {}).value || 'pemain';
  const nama = document.getElementById('ac-nama').value.trim();
  const username = document.getElementById('ac-username').value.trim();
  const password = document.getElementById('ac-password').value;
  const asalSekolah = document.getElementById('ac-school').value.trim();

  const payload = { id: id || undefined, role, nama, username, password, asalSekolah };

  if (role === 'pemain') {
    payload.pemain = document.getElementById('ac-p-nick').value.trim();
    const tokEl = document.getElementById('ac-p-stats-token');
    if (tokEl) payload.statsToken = tokEl.value.trim();
    if (!id) {
      const kat = document.getElementById('ac-p-kat').value;
      const gen = document.getElementById('ac-p-gender').value;
      payload.pemainTim = (kat === 'SMP' && gen === 'Putra') ? 'SMP' : `${kat}-${gen}`;
      payload.pemainKelas = document.getElementById('ac-p-kelas').value;
      payload.tanggalLahir = document.getElementById('ac-p-dob').value;
      payload.tinggiBadan = document.getElementById('ac-p-tinggi').value;
      payload.beratBadan = document.getElementById('ac-p-berat').value;
    }
  } else if (role === 'pelatih') {
    payload.tim = document.getElementById('ac-coach-tim').value;
    payload.asalClub = document.getElementById('ac-coach-club').value.trim();
    if (payload.tim.indexOf('KU-') === 0) {
      payload.kuAge = document.getElementById('ac-coach-ku').value;
    }
  }

  fetch('/api/admin/accounts', {
    method: id ? 'PATCH' : 'POST',
    headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { 'Authorization': 'Bearer ' + token } : {}),
    body: JSON.stringify(payload)
  })
  .then(r => r.json())
  .then(res => {
    if (!res || !res.success) {
      showToast(res?.message || 'Failed to save account.', 'err');
      return;
    }
    closeAccountModal();
    showToast(res.message || 'Account saved!');
    loadAccountsCenter();
    if (typeof loadPlayers === 'function') loadPlayers();
  })
  .catch(err => showToast('Error: ' + err.message, 'err'));

  return false;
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
    headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { 'Authorization': 'Bearer ' + token } : {}),
    body: JSON.stringify({ id, deletePlayerRecord })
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
