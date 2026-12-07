// ════════════ SUPABASE API SYNC & MULTI-SEASON ════════════

let currentSeasonId = null;
let allSeasons = [];

// ── Auto-save indicator helper ─────────────────────────────────────────────
let _autoSaveTimer;
function showAutoSave(state, errMsg){
  const el = document.getElementById('autosave-indicator');
  if(!el) return;
  clearTimeout(el._fadeTimer);
  el.style.opacity = '1';
  el.className = 'autosave-' + state;
  el.id = 'autosave-indicator';
  el.classList.add(state);

  if(state === 'saving'){
    el.textContent = '● Menyimpan...';
    el.title = 'Sedang menyimpan data ke Supabase...';
  } else if(state === 'saved'){
    el.textContent = '✓ Tersimpan';
    el.title = 'Data berhasil disimpan ke Supabase';
    el._fadeTimer = setTimeout(()=>{ el.style.opacity='0'; el.className=''; }, 2500);
  } else if(state === 'error'){
    el.textContent = '⚠ Gagal tersimpan';
    el.title = errMsg || 'Terjadi kesalahan. Coba lagi atau refresh halaman.';
  }
}

// ── Multi-Season UI Selector ────────────────────────────────────────────────
function loadSeasonsUI() {
  const token = sessionStorage.getItem('mo_token') || '';
  const url = token ? '/api/seasons?token=' + encodeURIComponent(token) : '/api/seasons';
  fetch(url)
    .then(r => r.json())
    .then(res => {
      if (res && res.success && res.seasons && res.seasons.length > 0) {
        allSeasons = res.seasons;
        if (!currentSeasonId) {
          const activeS = allSeasons.find(s => s.status === 'active') || allSeasons[0];
          currentSeasonId = activeS.id;
        }
        renderSeasonDropdown();
        refreshAllFilterBars();
      }
    })
    .catch(console.error);
}

function refreshAllFilterBars() {
  if (typeof renderDashCatBar === 'function') renderDashCatBar();
  if (typeof renderRankCatBar === 'function') renderRankCatBar();
  if (typeof renderRosterCatBar === 'function') renderRosterCatBar();
  if (typeof renderCardsCatBar === 'function') renderCardsCatBar();
  if (typeof renderAbsCatBar === 'function') renderAbsCatBar();
  if (typeof renderAsmCatBar === 'function') renderAsmCatBar();
  if (typeof renderAcCatBar === 'function') renderAcCatBar();
  if (typeof renderCompetitionView === 'function' && document.getElementById('view-competitions')?.classList.contains('active')) {
    renderCompetitionView();
  }
}

function renderSeasonDropdown() {
  const container = document.querySelector('.tb-right');
  if (!container) return;

  let existing = document.getElementById('season-select-wrapper');
  if (!existing) {
    existing = document.createElement('div');
    existing.id = 'season-select-wrapper';
    existing.style.display = 'flex';
    existing.style.alignItems = 'center';
    existing.style.gap = '6px';
    container.insertBefore(existing, container.firstChild);
  }

  const role = sessionStorage.getItem('mo_role') || 'admin';
  const activeSeasonObj = allSeasons.find(s => s.id === currentSeasonId);
  const isArchived = activeSeasonObj?.status === 'archived';
  const staticChip = container.querySelector('.season-chip');
  if (staticChip) {
    staticChip.style.display = 'none';
  }

  let html = `
    <select id="season-selector" onchange="switchSeason(this.value)" style="height:30px;background:rgba(245,197,24,0.12);border:1px solid rgba(245,197,24,0.35);color:#E8B800;font-size:.74rem;font-weight:700;padding:0 10px;border-radius:7px;cursor:pointer;outline:none;font-family:'Barlow Condensed',sans-serif;letter-spacing:.8px;text-transform:uppercase">
      ${allSeasons.map(s => `
        <option value="${s.id}" ${s.id === currentSeasonId ? 'selected' : ''} style="background:#1B070B;color:#FAF0E6">
          📅 ${s.year || s.name} ${s.status === 'archived' ? '(Archived)' : '(Active)'}
        </option>
      `).join('')}
    </select>
  `;

  if (role === 'admin') {
    html += `
      <button onclick="openNewSeasonModal()" title="Tambah Tahun Baru (+ Years)" style="height:30px;background:rgba(184,37,56,0.22);border:1px solid rgba(184,37,56,0.5);color:#FDBA74;border-radius:7px;padding:0 10px;font-size:.7rem;font-weight:700;cursor:pointer;font-family:'Inter',sans-serif;white-space:nowrap">+ Years</button>
    `;
    if (allSeasons.length > 1) {
      html += `
        <button onclick="deleteCurrentSeason()" title="Hapus Tahun Ini" style="height:30px;background:rgba(239,68,68,0.14);border:1px solid rgba(239,68,68,0.4);color:#FCA5A5;border-radius:7px;padding:0 9px;font-size:.7rem;font-weight:700;cursor:pointer;font-family:'Inter',sans-serif">🗑</button>
      `;
    }
  }

  if (isArchived) {
    html += `<span style="font-size:.63rem;color:#FCA5A5;font-weight:700;background:rgba(239,68,68,0.16);border:1px solid rgba(239,68,68,0.3);padding:4px 8px;border-radius:6px;white-space:nowrap">READ ONLY</span>`;
  }

  existing.innerHTML = html;
}

function switchSeason(seasonId) {
  if (!seasonId || seasonId === currentSeasonId) return;
  currentSeasonId = seasonId;
  renderSeasonDropdown();
  refreshAllFilterBars();
  loadPlayers(seasonId);
}

// ── Save Players to Supabase (debounced + batch) ───────────────────────────
let _saveDebounceTimer = null;
function _doSavePlayers(){
  return fetch('/api/players', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      players: players,
      season_id: currentSeasonId,
      token: sessionStorage.getItem('mo_token')
    })
  })
  .then(r => r.json())
  .then(res => {
    if (res && res.success) {
      showAutoSave('saved');
      return true;
    } else {
      throw new Error(res.message || 'Gagal menyimpan');
    }
  })
  .catch(err => {
    const msg = err.message || '';
    let pesanUser = '❌ ' + (msg || 'Gagal menyimpan data ke Supabase.');
    showAutoSave('error', pesanUser);
    showToast(pesanUser, 'err');
    return false;
  });
}

function savePlayers(immediate){
  const role = sessionStorage.getItem("mo_role");
  if (role !== "admin" && role !== "pelatih") return Promise.resolve(false);

  const currentS = allSeasons.find(s => s.id === currentSeasonId);
  if (currentS && currentS.status === 'archived' && role !== 'admin') {
    showToast('Season ini telah diarsip (Read-Only).', 'err');
    return Promise.resolve(false);
  }

  showAutoSave('saving');
  clearTimeout(_saveDebounceTimer);
  if (immediate) {
    return _doSavePlayers();
  }
  return new Promise(resolve => {
    _saveDebounceTimer = setTimeout(() => {
      _doSavePlayers().then(resolve);
    }, 300);
  });
}

// ── Load Players from Supabase ──────────────────────────────────────────────
function loadPlayers(targetSeasonId){
  if (targetSeasonId) currentSeasonId = targetSeasonId;
  const token = sessionStorage.getItem("mo_token");

  const dashSummary = document.getElementById('dash-summary');
  if (dashSummary) {
    dashSummary.innerHTML = '<div style="color:#E8B800; padding:20px;">Memuat data dari Supabase...</div>';
  }

  const url = '/api/players?token=' + encodeURIComponent(token || '') + (currentSeasonId ? '&season_id=' + encodeURIComponent(currentSeasonId) : '');

  fetch(url)
    .then(r => r.json())
    .then(data => {
      hideAppLoading();
      if (data && data.success && data.players) {
        if (data.season_id) currentSeasonId = data.season_id;
        players = data.players;

        players.forEach(p => {
          if (p.months) {
            p.months.forEach(m => {
              if (m.vo2 === undefined) m.vo2 = '';
              if (m.shuttle === undefined) m.shuttle = '';
              if (m.beep && m.vo2 === '') m.vo2 = calcVO2max(m.beep, m.shuttle || '');
            });
            p.months.sort((a, b) => {
              const ya = a.year || new Date().getFullYear(), yb = b.year || new Date().getFullYear();
              if (ya !== yb) return ya - yb;
              return MONTHS.indexOf(a.label) - MONTHS.indexOf(b.label);
            });
          }
        });
      } else {
        players = [];
        const role = sessionStorage.getItem('mo_role') || 'admin';
        if (role === 'admin') {
          showToast('Belum ada data pemain untuk season ini.', 'ok');
        }
      }

      loadAbsSessions();
      renderDashboard();
      renderInputView();
      if (typeof renderRankings === 'function') renderRankings();
      else if (typeof curRankTab !== 'undefined' && curRankTab) renderRankTable(curRankTab);
      renderRosterView();
      renderCards();
      if (typeof renderAbsensiTable === 'function') renderAbsensiTable();
      if (typeof renderAssessmentView === 'function') renderAssessmentView();
      if (typeof renderAccountsList === 'function' && document.getElementById('view-accounts')?.classList.contains('active')) {
        renderAccountsList();
      }
      if (typeof renderCompetitionView === 'function' && document.getElementById('view-competitions')?.classList.contains('active')) {
        renderCompetitionView();
      }
    })
    .catch(err => {
      hideAppLoading();
      const pesanUser = '📡 Gagal memuat data dari Supabase: ' + err.message;
      if (dashSummary) {
        dashSummary.innerHTML = `
          <div style="padding:20px;color:#FCA5A5;font-size:.82rem;line-height:1.6">
            <div style="font-size:1.5rem;margin-bottom:8px">⚠</div>
            <div style="font-weight:700;margin-bottom:6px">Gagal memuat data</div>
            <div>${pesanUser}</div>
            <button onclick="loadPlayers()" style="margin-top:12px;padding:7px 16px;border-radius:7px;border:1px solid rgba(255,255,255,0.15);background:rgba(255,255,255,0.06);color:#FAF0E6;font-size:.78rem;cursor:pointer;font-family:Inter,sans-serif">🔄 Coba Lagi</button>
          </div>
        `;
      }
      showToast(pesanUser, 'err');
    });
}

function hideAppLoading() {
  const el = document.getElementById('app-loading');
  if (!el) return;
  el.style.transition = 'opacity .4s ease';
  el.style.opacity = '0';
  setTimeout(() => el.remove(), 420);
}

// ── Modal Create New Year (+ Years) ────────────────────────────────────────
const _NEXT_GRADE_MAP = {
  'VII': 'VIII', 'VIII': 'IX', 'IX': 'X',
  'X': 'XI', 'XI': 'XII', 'XII': 'graduated',
  'SEM 1': 'Sem 2', 'SEM 2': 'Sem 3', 'SEM 3': 'Sem 4', 'SEM 4': 'Sem 5',
  'SEM 5': 'Sem 6', 'SEM 6': 'Sem 7', 'SEM 7': 'Sem 8', 'SEM 8': 'graduated',
  'U12': 'U13', 'U13': 'U14', 'U14': 'U15', 'U15': 'U16',
  'U16': 'U17', 'U17': 'U18', 'U18': 'graduated'
};

function computeNextGradeForYear(p, targetYear) {
  const curRaw = String(p.kelas || '').trim();
  const curUp = curRaw.toUpperCase().replace(/^KU-?/, 'U');
  if (p.team === 'KU' && p.birth_date && targetYear) {
    const by = parseInt(String(p.birth_date).slice(0, 4), 10);
    const ty = parseInt(String(targetYear), 10);
    if (!Number.isNaN(by) && !Number.isNaN(ty) && by > 1990 && ty >= by) {
      const age = ty - by;
      if (age > 18) return 'graduated';
      if (age >= 12) return 'U' + age;
      return 'U12';
    }
  }
  return _NEXT_GRADE_MAP[curUp] || curRaw;
}

window.openNewSeasonModal = function() {
  const maxYear = allSeasons.reduce((mx, s) => Math.max(mx, Number(s.year) || 0), new Date().getFullYear());
  const defaultNextYear = maxYear + 1;
  let modal = document.getElementById('season-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'season-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(12,3,6,.9);z-index:999;display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
      <div style="background:#38101A;border:1px solid rgba(245,197,24,0.3);border-radius:14px;padding:20px;max-width:580px;width:100%;color:#FAF0E6;max-height:90vh;display:flex;flex-direction:column">
        <h3 style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:1.25rem;color:#E8B800;margin-bottom:4px;text-transform:uppercase;letter-spacing:.06em">Tambah Tahun Baru (+ Years)</h3>
        <div style="font-size:.72rem;color:#D8B8BD;margin-bottom:12px;line-height:1.45">
          Data attendance &amp; assessment tahun sebelumnya tetap tersimpan rapi sebagai arsip dan <strong>tidak ditambahkan</strong> ke tahun baru. Kelas, Semester, dan KU Club otomatis naik.
        </div>
        <div style="display:grid;grid-template-columns:1fr 2fr;gap:10px;margin-bottom:12px">
          <div>
            <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Tahun</label>
            <input id="ns-year" type="number" placeholder="2027" value="${defaultNextYear}" oninput="var nm=document.getElementById('ns-name');if(nm&&(!nm.dataset.edited||!nm.value))nm.value='Tahun '+this.value;renderSeasonPlayerList();" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(245,197,24,0.35);border-radius:7px;color:#F5C518;font-weight:700;font-size:.88rem"/>
          </div>
          <div>
            <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Label Tahun</label>
            <input id="ns-name" placeholder="Misal: Tahun ${defaultNextYear}" value="Tahun ${defaultNextYear}" oninput="this.dataset.edited='1'" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.15);border-radius:7px;color:#FAF0E6;font-size:.82rem"/>
          </div>
        </div>
        <div style="margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
          <label style="display:flex;align-items:center;gap:8px;font-size:.75rem;color:#EAD7CE;cursor:pointer">
            <input type="checkbox" id="ns-carry" checked onchange="toggleSeasonPlayerList()" style="cursor:pointer"/>
            Otomatis naikkan Kelas / Semester / KU (Club)
          </label>
          <span id="ns-summary-badge" style="font-size:.68rem;font-weight:700;color:#E8B800"></span>
        </div>
        <div id="ns-player-list-wrap" style="border:1px solid rgba(255,255,255,0.1);border-radius:9px;background:rgba(18,4,7,0.55);overflow-y:auto;max-height:260px;margin-bottom:14px;padding:6px 10px"></div>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button onclick="closeNewSeasonModal()" style="padding:7px 14px;border:1px solid rgba(255,255,255,0.15);background:transparent;color:#FAF0E6;border-radius:6px;cursor:pointer;font-size:.75rem">Batal</button>
          <button onclick="submitNewSeason()" style="padding:7px 16px;border:none;background:linear-gradient(135deg,#8C162A,#B82538);color:#fff;border-radius:6px;cursor:pointer;font-weight:700;font-size:.75rem">Simpan Tahun Baru</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  } else {
    const yrEl = document.getElementById('ns-year');
    const nmEl = document.getElementById('ns-name');
    if (yrEl) yrEl.value = defaultNextYear;
    if (nmEl) { nmEl.value = 'Tahun ' + defaultNextYear; delete nmEl.dataset.edited; }
  }
  renderSeasonPlayerList();
  modal.style.display = 'flex';
};

window.toggleSeasonPlayerList = function() {
  const carry = document.getElementById('ns-carry')?.checked;
  const wrap = document.getElementById('ns-player-list-wrap');
  if (wrap) wrap.style.display = carry ? 'block' : 'none';
};

window.renderSeasonPlayerList = function() {
  const wrap = document.getElementById('ns-player-list-wrap');
  if (!wrap) return;
  const targetYear = (document.getElementById('ns-year') || {}).value || (new Date().getFullYear() + 1);
  const activePlayers = (players || [])
    .filter(p => !p.__absSessions && p.status !== 'graduated')
    .sort((a, b) => (a.team + a.gender + a.kelas + a.nama).localeCompare(b.team + b.gender + b.kelas + b.nama));

  if (!activePlayers.length) {
    wrap.innerHTML = '<div style="padding:16px;text-align:center;color:#D8B8BD;font-size:.75rem">Belum ada pemain aktif.</div>';
    return;
  }

  wrap.innerHTML = activePlayers.map(p => {
    const curG = (p.kelas || '').trim();
    const nxt = computeNextGradeForYear(p, targetYear);
    const isGrad = nxt === 'graduated';
    const defVal = isGrad ? 'graduated' : (nxt && nxt.toUpperCase() !== curG.toUpperCase() ? 'promote:' + nxt : 'stay:' + curG);
    const badgeColor = isGrad ? '#FCA5A5' : '#2ECC71';
    const birthNote = (p.team === 'KU' && p.birth_date) ? ` · Lahir ${String(p.birth_date).slice(0, 4)}` : '';

    return `
      <div class="ns-player-row" data-pid="${p.id}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 4px;border-bottom:1px solid rgba(255,255,255,0.06)">
        <div style="min-width:0;flex:1">
          <div style="font-size:.78rem;font-weight:600;color:#FAF0E6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(p.nama)}</div>
          <div style="font-size:.62rem;color:#D8B8BD">${escHtml(p.team || '')} ${escHtml(p.gender || '')} · ${escHtml(curG || '—')}${escHtml(birthNote)}</div>
        </div>
        <select class="ns-trans-sel" data-pid="${p.id}" onchange="updateSeasonSummary()" style="background:#2A0B12;border:1px solid rgba(255,255,255,0.16);border-radius:6px;padding:4px 8px;color:${badgeColor};font-size:.7rem;font-weight:700;cursor:pointer;outline:none">
          ${!isGrad && nxt && nxt.toUpperCase() !== curG.toUpperCase() ? `<option value="promote:${escHtml(nxt)}" ${defVal === 'promote:' + nxt ? 'selected' : ''} style="color:#2ECC71">⬆️ Naik → ${escHtml(nxt)}</option>` : ''}
          <option value="stay:${escHtml(curG)}" ${defVal === 'stay:' + curG ? 'selected' : ''} style="color:#E8B800">⏸️ Tetap (${escHtml(curG || '—')})</option>
          <option value="graduated" ${defVal === 'graduated' ? 'selected' : ''} style="color:#FCA5A5">🎓 Lulus (Alumni)</option>
        </select>
      </div>
    `;
  }).join('');
  updateSeasonSummary();
};

window.updateSeasonSummary = function() {
  const sels = document.querySelectorAll('.ns-trans-sel');
  let promote = 0, stay = 0, grad = 0;
  sels.forEach(s => {
    if (s.value.startsWith('promote:')) { promote++; s.style.color = '#2ECC71'; }
    else if (s.value === 'graduated') { grad++; s.style.color = '#FCA5A5'; }
    else { stay++; s.style.color = '#E8B800'; }
  });
  const badge = document.getElementById('ns-summary-badge');
  if (badge) {
    badge.innerHTML = `<span style="color:#2ECC71">⬆️ ${promote} Naik</span> · <span style="color:#FCA5A5">🎓 ${grad} Lulus</span>${stay ? ` · <span style="color:#E8B800">⏸️ ${stay} Tetap</span>` : ''}`;
  }
};

window.closeNewSeasonModal = function() {
  const modal = document.getElementById('season-modal');
  if (modal) modal.style.display = 'none';
};

window.submitNewSeason = function() {
  const name = document.getElementById('ns-name').value.trim();
  const year = document.getElementById('ns-year').value.trim();
  const carry = document.getElementById('ns-carry').checked;

  if (!name || !year) {
    showToast('Nama dan Tahun wajib diisi', 'err');
    return;
  }

  const playerTransitions = [];
  let promoteCnt = 0, gradCnt = 0;
  if (carry) {
    document.querySelectorAll('.ns-trans-sel').forEach(sel => {
      const pid = sel.getAttribute('data-pid');
      const val = sel.value;
      if (val === 'graduated') {
        gradCnt++;
        playerTransitions.push({ id: pid, action: 'graduated' });
      } else if (val.startsWith('promote:')) {
        promoteCnt++;
        playerTransitions.push({ id: pid, action: 'promote', newGrade: val.split(':')[1] });
      }
    });
  }

  const saveBtn = document.querySelector('#season-modal button[onclick="submitNewSeason()"]');
  if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Menyimpan...'; }

  fetch('/api/seasons', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      year,
      carryOverPlayers: carry,
      playerTransitions,
      token: sessionStorage.getItem('mo_token')
    })
  })
  .then(r => r.json())
  .then(res => {
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Simpan Tahun Baru'; }
    if (res && res.success) {
      closeNewSeasonModal();
      currentSeasonId = res.season.id;
      loadSeasonsUI();
      loadPlayers(currentSeasonId);
      const summaryTxt = carry ? ` (${promoteCnt} naik tingkat, ${gradCnt} lulus)` : '';
      showToast(`✅ Tahun ${year} berhasil dibuat!${summaryTxt}`, 'ok', 5000);
    } else {
      showToast((res && res.message) || 'Gagal membuat tahun baru', 'err');
    }
  })
  .catch(err => {
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Simpan Tahun Baru'; }
    showToast('Error: ' + err.message, 'err');
  });
};

window.deleteCurrentSeason = function() {
  const s = allSeasons.find(x => x.id === currentSeasonId);
  if (!s) return;
  if (allSeasons.length <= 1) {
    showToast('Minimal harus ada 1 season yang tersisa.', 'err');
    return;
  }
  if (!confirm(`Yakin ingin menghapus "${s.name}"?\nSemua data nilai & absensi di season ini akan ikut terhapus permanen.`)) {
    return;
  }

  fetch('/api/seasons', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      season_id: s.id,
      token: sessionStorage.getItem('mo_token')
    })
  })
  .then(r => r.json())
  .then(res => {
    if (res && res.success) {
      showToast(`🗑 Season "${s.name}" berhasil dihapus!`, 'ok', 4000);
      currentSeasonId = null;
      loadSeasonsUI();
      loadPlayers();
    } else {
      showToast((res && res.message) || 'Gagal menghapus season', 'err');
    }
  })
  .catch(err => {
    showToast('Error: ' + err.message, 'err');
  });
};
