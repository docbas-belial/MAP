// ════════════ SUPABASE API SYNC & MULTI-SEASON ════════════

let currentSeasonId = null;
let allSeasons = [];

// ── Auto-save indicator helper ─────────────────────────────────────────────
let _autoSaveTimer;
function showAutoSave(state, errMsg){
  const el = document.getElementById('autosave-indicator');
  if(!el) return;
  clearTimeout(el._fadeTimer);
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
  fetch('/api/seasons')
    .then(r => r.json())
    .then(res => {
      if (res && res.success && res.seasons && res.seasons.length > 0) {
        allSeasons = res.seasons;
        if (!currentSeasonId) {
          const activeS = allSeasons.find(s => s.status === 'active') || allSeasons[0];
          currentSeasonId = activeS.id;
        }
        renderSeasonDropdown();
      }
    })
    .catch(console.error);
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
  const isArchived = allSeasons.find(s => s.id === currentSeasonId)?.status === 'archived';

  let html = `
    <select id="season-selector" onchange="switchSeason(this.value)" style="background:rgba(245,197,24,0.12);border:1px solid rgba(245,197,24,0.35);color:#E8B800;font-size:.72rem;font-weight:700;padding:4px 8px;border-radius:7px;cursor:pointer;outline:none;font-family:'Barlow Condensed',sans-serif;letter-spacing:1px;text-transform:uppercase">
      ${allSeasons.map(s => `
        <option value="${s.id}" ${s.id === currentSeasonId ? 'selected' : ''} style="background:#0E1A3A;color:#D4E0F7">
          ${s.name} ${s.status === 'archived' ? '(Arsip)' : '(Aktif)'}
        </option>
      `).join('')}
    </select>
  `;

  if (role === 'admin') {
    html += `
      <button onclick="openNewSeasonModal()" title="Buat Season Baru" style="background:rgba(224,96,48,0.2);border:1px solid rgba(224,96,48,0.5);color:#FDBA74;border-radius:6px;padding:3px 7px;font-size:.68rem;font-weight:700;cursor:pointer;font-family:'Inter',sans-serif">+ Season</button>
    `;
  }

  if (isArchived) {
    html += `<span style="font-size:.62rem;color:#FCA5A5;font-weight:700;background:rgba(239,68,68,0.15);padding:2px 6px;border-radius:4px">READ ONLY</span>`;
  }

  existing.innerHTML = html;
}

function switchSeason(seasonId) {
  if (seasonId === currentSeasonId) return;
  currentSeasonId = seasonId;
  renderSeasonDropdown();
  loadPlayers(seasonId);
}

// ── Save Players to Supabase ────────────────────────────────────────────────
function savePlayers(){
  const role = sessionStorage.getItem("mo_role");
  if (role !== "admin" && role !== "pelatih") return;

  const currentS = allSeasons.find(s => s.id === currentSeasonId);
  if (currentS && currentS.status === 'archived' && role !== 'admin') {
    showToast('Season ini telah diarsip (Read-Only).', 'err');
    return;
  }

  showAutoSave('saving');

  fetch('/api/players', {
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
    } else {
      throw new Error(res.message || 'Gagal menyimpan');
    }
  })
  .catch(err => {
    const msg = err.message || '';
    let pesanUser = '❌ ' + (msg || 'Gagal menyimpan data ke Supabase.');
    showAutoSave('error', pesanUser);
    showToast(pesanUser, 'err');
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
      if (typeof curRankTab !== 'undefined' && curRankTab) renderRankTable(curRankTab);
      renderRosterView();
      renderCards();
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
            <button onclick="loadPlayers()" style="margin-top:12px;padding:7px 16px;border-radius:7px;border:1px solid rgba(255,255,255,0.15);background:rgba(255,255,255,0.06);color:#D4E0F7;font-size:.78rem;cursor:pointer;font-family:Inter,sans-serif">🔄 Coba Lagi</button>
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

// ── Modal Create New Season ────────────────────────────────────────────────
window.openNewSeasonModal = function() {
  let modal = document.getElementById('season-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'season-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(5,10,25,.9);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
    modal.innerHTML = `
      <div style="background:#1E3270;border:1px solid rgba(245,197,24,0.3);border-radius:14px;padding:22px;max-width:380px;width:100%;color:#D4E0F7">
        <h3 style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:1.2rem;color:#E8B800;margin-bottom:14px;text-transform:uppercase">Buat Season Baru</h3>
        <div style="margin-bottom:12px">
          <label style="font-size:.65rem;text-transform:uppercase;color:#8899CC;display:block;margin-bottom:4px">Nama Season</label>
          <input id="ns-name" placeholder="Misal: Season 2026-2027" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.15);border-radius:7px;color:#D4E0F7"/>
        </div>
        <div style="margin-bottom:12px">
          <label style="font-size:.65rem;text-transform:uppercase;color:#8899CC;display:block;margin-bottom:4px">Tahun</label>
          <input id="ns-year" type="number" placeholder="2027" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.15);border-radius:7px;color:#D4E0F7"/>
        </div>
        <div style="margin-bottom:16px;display:flex;align-items:center;gap:8px">
          <input type="checkbox" id="ns-carry" checked style="cursor:pointer"/>
          <label for="ns-carry" style="font-size:.72rem;color:#C4D4EF;cursor:pointer">Lanjutkan pemain aktif & naikkan kelas (Grade)</label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button onclick="closeNewSeasonModal()" style="padding:7px 14px;border:1px solid rgba(255,255,255,0.15);background:transparent;color:#D4E0F7;border-radius:6px;cursor:pointer;font-size:.75rem">Batal</button>
          <button onclick="submitNewSeason()" style="padding:7px 16px;border:none;background:linear-gradient(135deg,#C04020,#E06030);color:#fff;border-radius:6px;cursor:pointer;font-weight:700;font-size:.75rem">Simpan Season</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }
  modal.style.display = 'flex';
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

  fetch('/api/seasons', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      year,
      carryOverPlayers: carry,
      token: sessionStorage.getItem('mo_token')
    })
  })
  .then(r => r.json())
  .then(res => {
    if (res && res.success) {
      showToast('Season baru berhasil dibuat!', 'ok');
      closeNewSeasonModal();
      currentSeasonId = res.season.id;
      loadSeasonsUI();
      loadPlayers(currentSeasonId);
    } else {
      showToast(res.message || 'Gagal membuat season', 'err');
    }
  })
  .catch(err => {
    showToast('Error: ' + err.message, 'err');
  });
};
