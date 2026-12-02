// ════════════ GOOGLE SHEETS SYNC ════════════

// ── Auto-save indicator helper ─────────────────────────────────────────────
let _autoSaveTimer;
function showAutoSave(state, errMsg){
  const el = document.getElementById('autosave-indicator');
  if(!el) return;
  clearTimeout(el._fadeTimer);
  el.className = 'autosave-' + state; // reset kelas lama
  el.id = 'autosave-indicator'; // tetap id
  el.classList.add(state);

  if(state === 'saving'){
    el.textContent = '● Menyimpan...';
    el.title = 'Sedang menyimpan data ke Google Sheets...';
  } else if(state === 'saved'){
    el.textContent = '✓ Tersimpan';
    el.title = 'Data berhasil disimpan ke Google Sheets';
    // Fade out setelah 2.5 detik
    el._fadeTimer = setTimeout(()=>{ el.style.opacity='0'; el.className=''; }, 2500);
  } else if(state === 'error'){
    el.textContent = '⚠ Gagal tersimpan';
    el.title = errMsg || 'Terjadi kesalahan. Coba lagi atau refresh halaman.';
  }
}

function savePlayers(){
  var _r=sessionStorage.getItem("mo_role");
  if(_r!=="admin" && _r!=="pelatih"){
    // Guru dan pemain tidak bisa menyimpan data
    return;
  }
  showAutoSave('saving');

  google.script.run
    .withSuccessHandler(() => {
      showAutoSave('saved');
    })
    .withFailureHandler((err) => {
      const msg = err.message || '';
      // Terjemahkan pesan error teknis menjadi pesan yang mudah dipahami
      let pesanUser;
      if(msg.includes('permission') || msg.includes('izin') || msg.includes('Admin')){
        pesanUser = '🔒 Kamu tidak punya izin menyimpan data. Hanya Admin yang bisa mengedit.';
      } else if(msg.includes('network') || msg.includes('timeout') || msg.includes('Failed to fetch')){
        pesanUser = '📡 Koneksi internet bermasalah. Cek koneksi lalu coba lagi.';
      } else if(msg.includes('quota') || msg.includes('limit')){
        pesanUser = '⚠ Google Sheets sedang kelebihan beban. Tunggu 1 menit lalu coba lagi.';
      } else if(msg.includes('token') || msg.includes('session') || msg.includes('login')){
        pesanUser = '🔑 Sesi login kamu sudah habis. Silakan Sign Out lalu login ulang.';
      } else {
        pesanUser = '❌ Gagal menyimpan data. Coba lagi — jika terus gagal, hubungi Admin.';
      }
      showAutoSave('error', pesanUser);
      showToast(pesanUser, 'err');
    })
    .savePlayersData(players, sessionStorage.getItem("mo_token"));
}

function loadPlayers(){
  // Tampilkan pesan loading di dashboard awal
  document.getElementById('dash-summary').innerHTML = '<div style="color:#E8B800; padding:20px;">Memuat data dari Google Sheets...</div>';
  
  google.script.run
    .withSuccessHandler((dataFromServer) => {
      hideAppLoading();
      if(dataFromServer && dataFromServer.length > 0){
        players = dataFromServer;
        // Penyesuaian data kosong
        players.forEach(p => p.months.forEach(m => {
          if(m.vo2 === undefined) m.vo2 = '';
          if(m.shuttle === undefined) m.shuttle = '';
          if(m.beep && m.vo2==='') m.vo2 = calcVO2max(m.beep, m.shuttle||'');
        }));
      } else {
        players = [];
        // Tampilkan pesan informatif jika data kosong
        const role = sessionStorage.getItem('mo_role') || 'admin';
        if(role === 'admin'){
          showToast('Belum ada data pemain. Tambah pemain pertama via tombol + New.', 'ok');
        }
      }
      
      // Render ulang seluruh UI SETELAH data berhasil ditarik dari Sheet
      loadAbsSessions();
      renderDashboard();
      renderInputView();
      if(curRankTab) renderRankTable(curRankTab);
      renderRosterView();
      renderCards();
    })
    .withFailureHandler((err) => {
      hideAppLoading();
      const msg = (err && err.message) || '';
      let pesanUser;
      if(msg.includes('token') || msg.includes('session') || msg.includes('login') || msg.includes('sesi')){
        pesanUser = '🔑 Sesi login habis. Silakan Sign Out dan login ulang.';
      } else if(msg.includes('network') || msg.includes('timeout') || msg.includes('fetch')){
        pesanUser = '📡 Gagal terhubung ke server. Periksa koneksi internet lalu refresh halaman.';
      } else if(msg.includes('Sheet') || msg.includes('sheet') || msg.includes('Spreadsheet')){
        pesanUser = '📋 Google Sheets tidak dapat dibuka. Pastikan link Sheet di Code.gs sudah benar.';
      } else if(msg.includes('permission') || msg.includes('access') || msg.includes('403')){
        pesanUser = '🔒 Tidak ada akses ke Google Sheets. Hubungi Admin untuk berbagi akses.';
      } else {
        pesanUser = '❌ Gagal memuat data dari server. Coba refresh halaman. Jika terus gagal, hubungi Admin.';
      }
      document.getElementById('dash-summary').innerHTML =
        '<div style="padding:20px;color:#FCA5A5;font-size:.82rem;line-height:1.6">' +
        '<div style="font-size:1.5rem;margin-bottom:8px">⚠</div>' +
        '<div style="font-weight:700;margin-bottom:6px">Gagal memuat data</div>' +
        '<div>' + pesanUser + '</div>' +
        '<button onclick="loadPlayers()" style="margin-top:12px;padding:7px 16px;border-radius:7px;border:1px solid rgba(255,255,255,0.15);background:rgba(255,255,255,0.06);color:#D4E0F7;font-size:.78rem;cursor:pointer;font-family:Inter,sans-serif">🔄 Coba Lagi</button>' +
        '</div>';
      showToast(pesanUser, 'err');
    })
    .getPlayersData(sessionStorage.getItem("mo_token"));
}

function hideAppLoading() {
  const el = document.getElementById('app-loading');
  if (!el) return;
  el.style.transition = 'opacity .4s ease';
  el.style.opacity = '0';
  setTimeout(() => el.remove(), 420);
}

