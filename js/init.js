// ════════════ INIT ════════════
document.addEventListener('DOMContentLoaded', () => {
  // loadPlayers() akan dipanggil otomatis oleh unlockApp() setelah login berhasil.
  // Jangan panggil di sini — user belum login, token kosong = data tidak akan dimuat.
  initAbsYearLabel();
  
  window.addEventListener('resize',()=>{if(document.getElementById('view-dashboard').classList.contains('active'))drawLineChart()});
  document.getElementById('modal-bg').addEventListener('click',function(e){if(e.target===this)closeModal()});
});


// ════════════ LOGO SYNC ════════════
  // BUG FIX #6: Salin src logo dari sidebar ke login, sehingga base64 hanya ada 1x di HTML
  (function(){
    var sidebar = document.getElementById('logo-img-sidebar');
    var login   = document.getElementById('logo-img-login');
    if (sidebar && login) {
      login.src = sidebar.src;
    }
  })();
