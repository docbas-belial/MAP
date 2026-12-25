(function(){
  var staffRegMode = 'closed';
  var authConfigPromise = null;

  function loadAuthConfig(){
    if(!authConfigPromise){
      authConfigPromise = fetch('/api/auth/config')
        .then(function(r){ return r.json(); })
        .then(function(cfg){
          staffRegMode = (cfg && cfg.staffRegistrationMode) || 'closed';
          return staffRegMode;
        })
        .catch(function(){
          staffRegMode = 'closed';
          return staffRegMode;
        });
    }
    return authConfigPromise;
  }

  function updateStaffCodeField(){
    var role = (document.getElementById('rg-role') || {}).value || '';
    var field = document.getElementById('rg-staff-code-field');
    if(!field) return;
    var show = staffRegMode === 'code' && (role === 'pelatih' || role === 'guru');
    field.style.display = show ? '' : 'none';
    if(!show){
      var input = document.getElementById('rg-staff-code');
      if(input) input.value = '';
    }
  }

  function applyStaffRegistrationMode(){
    var roleSel = document.getElementById('rg-role');
    if(!roleSel) return;
    var closed = staffRegMode === 'closed';
    roleSel.querySelectorAll('option[value="pelatih"], option[value="guru"]').forEach(function(opt){
      opt.hidden = closed;
      opt.disabled = closed;
    });
    if(closed && (roleSel.value === 'pelatih' || roleSel.value === 'guru')) roleSel.value = 'pemain';
    var hint = document.getElementById('rg-role-hint');
    if(hint){
      hint.style.display = closed ? 'block' : 'none';
      hint.textContent = 'Akun Coach/Teacher dibuat oleh admin. Hubungi admin MAP.';
    }
    updateStaffCodeField();
  }

  function showGateError(msg){
    var box = document.getElementById("lg-error");
    document.getElementById("lg-error-text").textContent = msg;
    box.classList.add("show");
  }
  function hideGateError(){
    document.getElementById("lg-error").classList.remove("show");
  }
  function setGateLoading(loading){
    var btn = document.getElementById("lg-btn");
    var text = document.getElementById("lg-btn-text");
    var spin = document.getElementById("lg-spinner");
    btn.disabled = loading;
    text.textContent = loading ? "Verifying..." : "Sign In";
    spin.classList.toggle("show", loading);
  }
  function unlockApp(nama){
    document.getElementById("login-gate").classList.add("hidden");
    var hideStyle = document.getElementById("sess-hide-style");
    if (hideStyle) hideStyle.remove();
    document.getElementById("app").classList.add("unlocked");
    var label = nama || "Admin";
    document.getElementById("user-name-label").textContent = label;
    document.getElementById("user-avatar").textContent = label.trim().charAt(0).toUpperCase() || "A";
    if (typeof applyRolePermissions === "function") { try { applyRolePermissions(); } catch(e){} }
    if (typeof loadSeasonsUI === "function") { try { loadSeasonsUI(); } catch(e){} }
    if (typeof loadPlayers === "function") { try { loadPlayers(); } catch(e){} }
    if (typeof loadUserProfileChip === "function") { try { loadUserProfileChip(); } catch(e){} }
  }
  function applyRolePermissions(){
    var role = sessionStorage.getItem("mo_role") || "admin";
    var allowed = VIEWS_PER_ROLE[role] || VIEWS_PER_ROLE.admin;
    document.querySelectorAll(".nb[data-view]").forEach(function(btn){
      var v = btn.getAttribute("data-view");
      btn.style.display = allowed.indexOf(v) === -1 ? "none" : "";
    });
    var addPlayerBtn = document.querySelector(".nb[onclick='openModal()']");
    if(addPlayerBtn) addPlayerBtn.style.display = (role === "admin" || role === "pelatih") ? "" : "none";
    document.querySelectorAll(".export-btn:not(#asmt-save-btn)").forEach(function(btn){
      btn.style.display = (role === "admin") ? "" : "none";
    });
    var seasonChip = document.querySelector(".season-chip");
    if(seasonChip) seasonChip.style.display = (role === "admin") ? "" : "none";
    var rbChip = document.getElementById("rb-chip");
    if(rbChip) rbChip.style.display = (role === "admin") ? "" : "none";

    var RTAB_BY_TIM = {"SMA-Putra":"sma-m","SMA-Putri":"sma-f","SMP":"smp-m","SMP-Putri":"smp-f","UNIV-Putra":"univ-m","UNIV-Putri":"univ-f","KU-Putra":"ku-m","KU-Putri":"ku-f"};
    var RADAR_ID_BY_TIM = {"SMA-Putra":"radar-sma-m","SMA-Putri":"radar-sma-f","SMP":"radar-smp-m","SMP-Putri":"radar-smp-f","UNIV-Putra":"radar-univ-m","UNIV-Putri":"radar-univ-f","KU-Putra":"radar-ku-m","KU-Putri":"radar-ku-f"};
    var myTim = sessionStorage.getItem("mo_tim") || "";
    var myTims = myTim.split(",").map(function(s){ return s.trim(); }).filter(Boolean);
    var isPelatihScoped = (role === "pelatih" && myTims.length > 0);
    var allowedRadars = myTims.map(function(t){ return RADAR_ID_BY_TIM[t]; }).filter(Boolean);
    var allowedRtabs = myTims.map(function(t){ return RTAB_BY_TIM[t]; }).filter(Boolean);

    document.querySelectorAll("#radar-grid > .kard").forEach(function(kard){
      var canvas = kard.querySelector("canvas[id^=radar-]");
      var cid = canvas ? canvas.id : "";
      kard.style.display = (!isPelatihScoped || allowedRadars.indexOf(cid) !== -1) ? "" : "none";
    });
    document.querySelectorAll("#rank-tabs [data-rtab]").forEach(function(btn){
      var rtab = btn.getAttribute("data-rtab");
      btn.style.display = (!isPelatihScoped || allowedRtabs.indexOf(rtab) !== -1) ? "" : "none";
    });
    document.querySelectorAll(".filter-btn-team").forEach(function(btn){
      var t = btn.getAttribute("data-team");
      btn.style.display = (!isPelatihScoped || myTims.indexOf(t) !== -1) ? "" : "none";
    });
    document.querySelectorAll(".abs-team-btn").forEach(function(btn){
      var t = btn.getAttribute("data-absteam");
      btn.style.display = (!isPelatihScoped || myTims.indexOf(t) !== -1) ? "" : "none";
    });

    if(isPelatihScoped){
      var firstTim = myTims[0];
      if(typeof switchRankTab === "function" && RTAB_BY_TIM[firstTim]){
        try { switchRankTab(RTAB_BY_TIM[firstTim]); } catch(e){}
      }
      var teamBtn = document.querySelector('.filter-btn-team[data-team="' + firstTim + '"]');
      if(teamBtn && typeof setTeamFilter === "function"){
        try { setTeamFilter(firstTim, teamBtn); } catch(e){}
      }
      var absBtn = document.querySelector('.abs-team-btn[data-absteam="' + firstTim + '"]');
      if(absBtn && typeof setAbsTeam === "function"){
        try { setAbsTeam(firstTim, absBtn); } catch(e){}
      }
    }

    // Tampilkan sub-tab Assessment untuk role yang punya akses assessment (admin, pelatih, guru)
    var asmTab = document.getElementById('tracking-asmt-tab');
    if(asmTab) asmTab.style.display = (allowed.indexOf('assessment') !== -1) ? '' : 'none';

    // Sembunyikan form "Tambah Sesi" untuk guru & pemain; pelatih boleh input absensi
    var absAddSec = document.querySelector('.abs-add-session');
    if(absAddSec) absAddSec.style.display = (role === 'guru' || role === 'pemain') ? 'none' : '';

    // Update teks hint legend absensi
    var absHint = document.querySelector('#view-absensi .abs-legend div[style*="margin-left"]');
    if(absHint) absHint.textContent = (role === 'guru') ? '👁 View only — guru tidak bisa edit' : 'Select status via dropdown';

    // Sembunyikan tombol + Baru dan Hapus Pemain untuk non-admin
    var hapusPemainBtn = document.querySelector('#total-strip .btn-del');
    if(hapusPemainBtn) hapusPemainBtn.style.display = (role === 'admin') ? '' : 'none';
    var bulkMonthBtn = document.getElementById('bulk-month-btn');
    if(bulkMonthBtn) bulkMonthBtn.style.display = (role === 'admin') ? '' : 'none';

    if(typeof switchView === "function" && allowed.length){
      var hashView = typeof viewFromHash === "function" ? viewFromHash() : "";
      var target = allowed.indexOf(hashView) !== -1 ? hashView : allowed[0];
      try { switchView(target, { replace: true }); } catch(e){}
    }
  }

  window.handleLogoutGate = function(){
    if(!confirm("Are you sure you want to sign out?")) return;
    sessionStorage.removeItem("mo_token");
    sessionStorage.removeItem("mo_name");
    sessionStorage.removeItem("mo_role");
    sessionStorage.removeItem("mo_tim");
    sessionStorage.removeItem("mo_pemain");
    sessionStorage.removeItem("mo_sekolah");
    sessionStorage.removeItem("mo_club");
    sessionStorage.removeItem("mo_ku_age");
    document.getElementById("app").classList.remove("unlocked");
    var hideStyle = document.getElementById("sess-hide-style");
    if (hideStyle) hideStyle.remove();
    document.getElementById("login-gate").classList.remove("hidden");
    document.getElementById("lg-username").value = "";
    document.getElementById("lg-password").value = "";
    hideGateError();
  };

  window.handleLoginGate = function(evt){
    evt.preventDefault();
    hideGateError();
    var username = document.getElementById("lg-username").value.trim();
    var password = document.getElementById("lg-password").value;
    if(!username || !password){
      showGateError("Username and password are required.");
      return false;
    }
    setGateLoading(true);

    fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username, password: password })
    })
    .then(function(res){ return res.json(); })
    .then(function(res){
      setGateLoading(false);
      if(res && res.success){
        sessionStorage.setItem("mo_token", res.token);
        sessionStorage.setItem("mo_name", res.name || username);
        sessionStorage.setItem("mo_role", res.role || "admin");
        sessionStorage.setItem("mo_tim", res.tim || "");
        sessionStorage.setItem("mo_pemain", res.pemain || "");
        sessionStorage.setItem("mo_sekolah", res.schoolName || "");
        sessionStorage.setItem("mo_club", res.clubName || "");
        sessionStorage.setItem("mo_ku_age", res.kuAge || "");
        unlockApp(res.name || username);
      } else {
        showGateError((res && res.message) || "Incorrect username or password.");
      }
    })
    .catch(function(err){
      setGateLoading(false);
      showGateError("Failed to connect to server: " + err.message);
    });

    return false;
  };

  function hideGateSuccess(){
    document.getElementById("lg-success").classList.remove("show");
  }
  function showGateSuccess(msg){
    document.getElementById("lg-success-text").textContent = msg;
    document.getElementById("lg-success").classList.add("show");
  }

  window.switchToRegisterGate = function(){
    hideGateError();
    hideGateSuccess();
    var fg = document.getElementById("lg-form-forgot"); if(fg) fg.style.display = "none";
    var fl = document.getElementById("lg-form-login"); if(fl) fl.style.display = "";
    document.getElementById("login-gate").classList.add("mode-register");
    document.getElementById("lg-switch-to-register").style.display = "none";
    document.getElementById("lg-switch-to-login").style.display = "block";
    applyStaffRegistrationMode();
    handleRoleChangeGate();
    loadAuthConfig().then(function(){
      applyStaffRegistrationMode();
      handleRoleChangeGate();
    });
  };

  window.switchToLoginGate = function(){
    hideGateError();
    hideGateSuccess();
    var fg = document.getElementById("lg-form-forgot"); if(fg) fg.style.display = "none";
    var fl = document.getElementById("lg-form-login"); if(fl) fl.style.display = "";
    document.getElementById("login-gate").classList.remove("mode-register");
    document.getElementById("lg-switch-to-register").style.display = "block";
    document.getElementById("lg-switch-to-login").style.display = "none";
  };

  window.switchToForgotGate = function(){
    hideGateError();
    hideGateSuccess();
    document.getElementById("login-gate").classList.remove("mode-register");
    var fl = document.getElementById("lg-form-login"); if(fl) fl.style.display = "none";
    var fg = document.getElementById("lg-form-forgot"); if(fg) fg.style.display = "block";
    document.getElementById("lg-switch-to-register").style.display = "none";
    document.getElementById("lg-switch-to-login").style.display = "block";
  };

  window.handleForgotPasswordGate = function(evt){
    evt.preventDefault();
    hideGateError();
    hideGateSuccess();
    var username = (document.getElementById("fg-username") || {}).value || "";
    var note = (document.getElementById("fg-note") || {}).value || "";
    var btn = document.getElementById("fg-btn");
    var btnText = document.getElementById("fg-btn-text");
    if(btn) btn.disabled = true;
    if(btnText) btnText.textContent = "Sending...";

    fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.trim(), note: note.trim() })
    })
    .then(function(r){ return r.json(); })
    .then(function(res){
      if(btn) btn.disabled = false;
      if(btnText) btnText.textContent = "Send Reset Request";
      if(res && res.success){
        document.getElementById("lg-form-forgot").reset();
        showGateSuccess(res.message || "Reset request sent!");
        setTimeout(function(){ switchToLoginGate(); }, 1800);
      } else {
        showGateError((res && res.message) || "Failed to send request.");
      }
    })
    .catch(function(err){
      if(btn) btn.disabled = false;
      if(btnText) btnText.textContent = "Send Reset Request";
      showGateError("Server error: " + err.message);
    });
    return false;
  };

  window.handleRoleChangeGate = function(){
    var role = document.getElementById("rg-role").value;
    var field = document.getElementById("rg-tim-field");
    var label = field.querySelector(".lg-label");
    var input = document.getElementById("rg-tim");
    var extra = document.getElementById("rg-pemain-extra");
    if(extra) extra.remove();

    if(role === "pelatih"){
      field.style.display = "block";
      label.textContent = "Coached Team";
      input.outerHTML = '<select id="rg-tim" class="lg-input" onchange="window.updateCoachKuOptions && window.updateCoachKuOptions()"><option value="SMA-Putra">Senior Boys</option><option value="SMA-Putri">Senior Girls</option><option value="SMP">Junior Boys</option><option value="SMP-Putri">Junior Girls</option><option value="UNIV-Putra">Univ Boys</option><option value="UNIV-Putri">Univ Girls</option><option value="KU-Putra">Club Boys (KU)</option><option value="KU-Putri">Club Girls (KU)</option></select>';
      var coachDiv = document.createElement("div");
      coachDiv.id = "rg-pemain-extra";
      coachDiv.style.cssText = "display:flex;flex-direction:column;gap:10px;margin-top:12px";
      coachDiv.innerHTML =
        '<div><label class="lg-label">Club Name</label><input type="text" id="rg-coach-club" class="lg-input" style="padding-left:12px" placeholder="e.g. Olifant Basketball Club"/></div>' +
        '<div><label class="lg-label">School Name</label><input type="text" id="rg-coach-sekolah" class="lg-input" style="padding-left:12px" placeholder="e.g. SMA Olifant"/></div>' +
        '<div id="rg-coach-ku-wrap" style="display:none"><label class="lg-label">Age Group (U12 - U18)</label><select id="rg-coach-ku" class="lg-input">' +
          '<option value="all">All Ages (U12 - U18)</option>' +
          ['U12','U13','U14','U15','U16','U17','U18'].map(function(u){return '<option value="'+u+'">'+u+'</option>';}).join('') +
        '</select></div>';
      field.appendChild(coachDiv);
      window.updateCoachKuOptions();
    } else if(role === "guru"){
      field.style.display = "block";
      label.textContent = "School Name";
      if(input.tagName === "SELECT"){
        input.outerHTML = '<input type="text" id="rg-tim" class="lg-input" placeholder="e.g. SMA Olifant"/>';
      } else {
        input.value = "";
        input.placeholder = "e.g. SMA Olifant";
      }
    } else if(role === "pemain"){
      field.style.display = "block";
      label.textContent = "Player Name (Nickname / Card Name)";
      if(input.tagName === "SELECT"){
        input.outerHTML = '<input type="text" id="rg-tim" class="lg-input" placeholder="e.g. Bagdja"/>';
      } else {
        input.placeholder = "e.g. Bagdja";
      }
      var extraDiv = document.createElement("div");
      extraDiv.id = "rg-pemain-extra";
      extraDiv.style.cssText = "display:flex;flex-direction:column;gap:10px;margin-top:12px";
      extraDiv.innerHTML =
        '<div><label class="lg-label">Tim (School / University / Club)</label><input type="text" id="rg-pemain-sekolah" class="lg-input" style="padding-left:12px" placeholder="e.g. SMA Olifant"/></div>' +
        '<div style="display:grid;grid-template-columns:1.3fr 1fr;gap:8px">' +
          '<div><label class="lg-label">Level</label><select id="rg-pemain-kat" class="lg-input" onchange="window.updateRegGradeOptions && window.updateRegGradeOptions()"><option value="SMA">Senior High School</option><option value="SMP">Junior High School</option><option value="UNIV">University</option><option value="KU">Club / Age Group</option></select></div>' +
          '<div><label class="lg-label">Division</label><select id="rg-pemain-gender" class="lg-input"><option value="Putra">Boys</option><option value="Putri">Girls</option></select></div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' +
          '<div><label class="lg-label" id="rg-kelas-lbl">Grade</label><select id="rg-pemain-kelas" class="lg-input"><option value="XII">XII</option><option value="XI">XI</option><option value="X" selected>X</option></select></div>' +
          '<div><label class="lg-label">Date of Birth</label><input type="date" id="rg-pemain-dob" class="lg-input" style="padding-left:10px"/></div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' +
          '<div><label class="lg-label">Height (cm)</label><input type="number" id="rg-pemain-tinggi" class="lg-input" style="padding-left:12px" placeholder="e.g. 175"/></div>' +
          '<div><label class="lg-label">Weight (kg)</label><input type="number" id="rg-pemain-berat" class="lg-input" style="padding-left:12px" placeholder="e.g. 68"/></div>' +
        '</div>';
      field.appendChild(extraDiv);
    } else {
      field.style.display = "none";
    }
    updateStaffCodeField();
  };

  window.updateCoachKuOptions = function(){
    var tim = (document.getElementById("rg-tim") || {}).value || "";
    var wrap = document.getElementById("rg-coach-ku-wrap");
    if(!wrap) return;
    wrap.style.display = tim.indexOf("KU-") === 0 ? "block" : "none";
  };

  window.updateRegGradeOptions = function(){
    var kat = (document.getElementById("rg-pemain-kat") || {}).value || "SMA";
    var sel = document.getElementById("rg-pemain-kelas");
    var lbl = document.getElementById("rg-kelas-lbl");
    if(!sel) return;
    if(kat === "SMA"){
      if(lbl) lbl.textContent = "Kelas / Grade";
      sel.innerHTML = '<option value="XII">XII</option><option value="XI">XI</option><option value="X" selected>X</option>';
    } else if(kat === "SMP"){
      if(lbl) lbl.textContent = "Kelas / Grade";
      sel.innerHTML = '<option value="IX">IX</option><option value="VIII">VIII</option><option value="VII" selected>VII</option>';
    } else if(kat === "UNIV"){
      if(lbl) lbl.textContent = "Semester";
      sel.innerHTML = [1,2,3,4,5,6,7,8].map(function(n){return '<option value="Sem '+n+'">Sem '+n+'</option>';}).join('');
    } else if(kat === "KU"){
      if(lbl) lbl.textContent = "Kelompok Umur";
      sel.innerHTML = ['U12','U13','U14','U15','U16','U17','U18'].map(function(u){return '<option value="'+u+'">'+u+'</option>';}).join('');
    }
  };

  window.handleRegisterGate = function(evt){
    evt.preventDefault();
    hideGateError();
    hideGateSuccess();
    var nama = document.getElementById("rg-nama").value.trim();
    var username = document.getElementById("rg-username").value.trim();
    var password = document.getElementById("rg-password").value;
    var role = document.getElementById("rg-role").value;
    var timEl = document.getElementById("rg-tim");
    var timVal = timEl ? timEl.value.trim() : "";

    if(!nama || !username || !password){
      showGateError("Name, Username, and Password are required.");
      return false;
    }

    var payload = { nama: nama, username: username, password: password, role: role, tim: "", pemain: "" };
    var staffCodeEl = document.getElementById("rg-staff-code");
    if(staffCodeEl) payload.staffCode = staffCodeEl.value.trim();
    if(role === "pelatih") {
      payload.tim = timVal;
      payload.asalClub = ((document.getElementById("rg-coach-club") || {}).value || "").trim();
      payload.asalSekolah = ((document.getElementById("rg-coach-sekolah") || {}).value || "").trim();
      if(timVal.indexOf("KU-") === 0){
        payload.kuAge = (document.getElementById("rg-coach-ku") || {}).value || "all";
      }
      if(!payload.asalClub && !payload.asalSekolah){
        showGateError("Asal Club atau Asal Sekolah wajib diisi untuk Coach.");
        return false;
      }
    }
    if(role === "guru") {
      payload.asalSekolah = timVal;
      if(!payload.asalSekolah){
        showGateError("Asal Sekolah wajib diisi untuk Teacher.");
        return false;
      }
    }
    if(role === "pemain") {
      payload.pemain = timVal;
      var kat = (document.getElementById("rg-pemain-kat") || {}).value || "SMA";
      var gen = (document.getElementById("rg-pemain-gender") || {}).value || "Putra";
      payload.pemainTim = (kat === "SMP" && gen === "Putra") ? "SMP" : (kat + "-" + gen);
      payload.pemainKelas = (document.getElementById("rg-pemain-kelas") || {}).value || "X";
      payload.asalSekolah = ((document.getElementById("rg-pemain-sekolah") || {}).value || "").trim();
      payload.tanggalLahir = (document.getElementById("rg-pemain-dob") || {}).value || "";
      payload.tinggiBadan = (document.getElementById("rg-pemain-tinggi") || {}).value || "";
      payload.beratBadan = (document.getElementById("rg-pemain-berat") || {}).value || "";
    }

    var btn = document.getElementById("rg-btn");
    var btnText = document.getElementById("rg-btn-text");
    var spinner = document.getElementById("rg-spinner");
    btn.disabled = true;
    btnText.textContent = "Registering...";
    spinner.classList.add("show");

    fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    .then(function(r){ return r.json(); })
    .then(function(res){
      btn.disabled = false;
      btnText.textContent = "Register";
      spinner.classList.remove("show");
      if(res && res.success){
        document.getElementById("lg-form-register").reset();
        showGateSuccess(res.message || "Account created! Please sign in.");
        document.getElementById("lg-username").value = username;
        setTimeout(function(){ switchToLoginGate(); document.getElementById("lg-password").focus(); }, 1200);
      } else {
        showGateError((res && res.message) || "Registration failed, please try again.");
      }
    })
    .catch(function(err){
      btn.disabled = false;
      btnText.textContent = "Register";
      spinner.classList.remove("show");
      showGateError("Failed to connect to server: " + err.message);
    });

    return false;
  };

  // ════════════ AUTO-CHECK SESSION SAAT HALAMAN DIBUKA ════════════
  document.addEventListener('DOMContentLoaded', function(){
    var token = sessionStorage.getItem('mo_token');
    if(!token){
      return;
    }

    fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token })
    })
    .then(function(r){ return r.json(); })
    .then(function(res){
      var hideStyle = document.getElementById('sess-hide-style');
      if(res && res.valid){
        if(res.schoolName !== undefined) sessionStorage.setItem('mo_sekolah', res.schoolName || '');
        if(res.clubName !== undefined) sessionStorage.setItem('mo_club', res.clubName || '');
        if(res.kuAge !== undefined) sessionStorage.setItem('mo_ku_age', res.kuAge || '');
        unlockApp(sessionStorage.getItem('mo_name'));
      } else {
        if(window.MOPreview && window.MOPreview.isActive()){
          if(window.MOPreview.handleInvalid()) return;
        }
        sessionStorage.removeItem('mo_token');
        sessionStorage.removeItem('mo_name');
        sessionStorage.removeItem('mo_role');
        sessionStorage.removeItem('mo_tim');
        sessionStorage.removeItem('mo_pemain');
        sessionStorage.removeItem('mo_sekolah');
        sessionStorage.removeItem('mo_club');
        sessionStorage.removeItem('mo_ku_age');
        if(hideStyle) hideStyle.remove();
      }
    })
    .catch(function(){
      if(window.MOPreview && window.MOPreview.isActive()){
        if(window.MOPreview.handleInvalid()) return;
      }
      var hideStyle = document.getElementById('sess-hide-style');
      if(hideStyle) hideStyle.remove();
    });
  });
})();

// ════════════ ADMIN PREVIEW ROLE ════════════
// Open the app as a Coach or Teacher without logging out. The real admin token
// stays under separate sessionStorage keys so exiting the preview restores it.
(function () {
  var PREVIEW_KEY = 'mo_preview';
  var ADMIN_KEYS = {
    token: 'mo_admin_token',
    name: 'mo_admin_name',
    role: 'mo_admin_role',
    tim: 'mo_admin_tim',
    pemain: 'mo_admin_pemain'
  };

  function readPreview() {
    try {
      var raw = sessionStorage.getItem(PREVIEW_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function isActive() {
    return !!readPreview() && !!sessionStorage.getItem('mo_token');
  }

  function clearPreviewKeys() {
    sessionStorage.removeItem(PREVIEW_KEY);
    Object.keys(ADMIN_KEYS).forEach(function (k) {
      sessionStorage.removeItem(ADMIN_KEYS[k]);
    });
  }

  function restoreAdmin() {
    var token = sessionStorage.getItem(ADMIN_KEYS.token);
    if (!token) return false;

    sessionStorage.setItem('mo_token', token);
    sessionStorage.setItem('mo_name', sessionStorage.getItem(ADMIN_KEYS.name) || 'Admin');
    sessionStorage.setItem('mo_role', sessionStorage.getItem(ADMIN_KEYS.role) || 'admin');
    sessionStorage.setItem('mo_tim', sessionStorage.getItem(ADMIN_KEYS.tim) || '');
    sessionStorage.setItem('mo_pemain', sessionStorage.getItem(ADMIN_KEYS.pemain) || '');
    sessionStorage.removeItem('mo_sekolah');
    sessionStorage.removeItem('mo_club');
    sessionStorage.removeItem('mo_ku_age');
    clearPreviewKeys();
    return true;
  }

  function roleLabel(role) {
    if (role === 'pelatih') return 'Coach';
    if (role === 'guru') return 'Teacher';
    if (role === 'pemain') return 'Player';
    return role || 'Account';
  }

  function teamLabel(key) {
    if (typeof TEAMS !== 'undefined' && Array.isArray(TEAMS)) {
      var found = TEAMS.find(function (t) { return t.key === key; });
      if (found) return key + ' · ' + found.label;
    }
    return key;
  }

  function renderBanner(p) {
    var topbar = document.getElementById('topbar');
    if (!topbar || document.getElementById('preview-banner')) return;

    var bits = [];
    if (p.team) bits.push(teamLabel(p.team));
    if (p.schoolName) bits.push('School: ' + p.schoolName);
    else if (p.clubName) bits.push('Club: ' + p.clubName);
    if (p.playerName) bits.push('Card: ' + p.playerName);
    if (!bits.length && p.name) bits.push(p.name);

    var meta = [roleLabel(p.role)].concat(bits).join(' · ');
    var el = document.createElement('div');
    el.id = 'preview-banner';
    el.setAttribute('role', 'status');
    el.innerHTML =
      '<div class="pv-info">' +
        '<span class="pv-eye" aria-hidden="true">👁</span>' +
        '<span class="pv-title">MODE PREVIEW</span>' +
        '<span class="pv-meta">' + escHtml(meta) + '</span>' +
        '<span class="pv-readonly">Hanya baca</span>' +
      '</div>' +
      '<button type="button" class="pv-exit" onclick="exitRolePreview()">Keluar Preview</button>';

    topbar.insertBefore(el, topbar.firstChild);
  }

  // Every edit path in the UI ends in savePlayers(), so replacing it keeps the
  // preview read-only in the browser. The API also rejects preview tokens.
  function lockWrites() {
    if (typeof window.savePlayers === 'function' && !window.savePlayers.__previewLocked) {
      var locked = function () {
        if (typeof showToast === 'function') {
          showToast('Mode preview hanya baca. Keluar preview untuk mengedit.', 'err');
        }
        return Promise.resolve(false);
      };
      locked.__previewLocked = true;
      window.savePlayers = locked;
    }
  }

  window.startRolePreview = function (accountId) {
    var token = sessionStorage.getItem('mo_token') || '';
    if (!token) {
      if (typeof showToast === 'function') showToast('Sesi admin tidak ditemukan.', 'err');
      return;
    }
    if (readPreview()) return;

    if (typeof showToast === 'function') showToast('Membuka preview...', 'ok');

    fetch('/api/admin/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token, accountId: accountId })
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || !res.success) {
          if (typeof showToast === 'function') showToast((res && res.message) || 'Gagal membuka preview.', 'err');
          return;
        }

        sessionStorage.setItem(ADMIN_KEYS.token, token);
        sessionStorage.setItem(ADMIN_KEYS.name, sessionStorage.getItem('mo_name') || 'Admin');
        sessionStorage.setItem(ADMIN_KEYS.role, sessionStorage.getItem('mo_role') || 'admin');
        sessionStorage.setItem(ADMIN_KEYS.tim, sessionStorage.getItem('mo_tim') || '');
        sessionStorage.setItem(ADMIN_KEYS.pemain, sessionStorage.getItem('mo_pemain') || '');

        sessionStorage.setItem(PREVIEW_KEY, JSON.stringify({
          accountId: accountId,
          name: res.name || '',
          role: res.role || '',
          team: res.tim || '',
          schoolName: res.schoolName || '',
          clubName: res.clubName || '',
          playerName: res.pemain || '',
          expiresAt: Date.now() + (Number(res.expiresInMs) || 0)
        }));

        sessionStorage.setItem('mo_token', res.token);
        sessionStorage.setItem('mo_name', res.name || 'Preview');
        sessionStorage.setItem('mo_role', res.role || '');
        sessionStorage.setItem('mo_tim', res.tim || '');
        sessionStorage.setItem('mo_pemain', res.pemain || '');
        sessionStorage.setItem('mo_sekolah', res.schoolName || '');
        sessionStorage.setItem('mo_club', res.clubName || '');
        sessionStorage.setItem('mo_ku_age', res.kuAge || '');

        window.location.reload();
      })
      .catch(function (err) {
        if (typeof showToast === 'function') showToast('Gagal membuka preview: ' + err.message, 'err');
      });
  };

  window.exitRolePreview = function () {
    if (!restoreAdmin()) clearPreviewKeys();
    window.location.reload();
  };

  window.MOPreview = {
    isActive: isActive,
    info: readPreview,
    exit: window.exitRolePreview,
    handleInvalid: function () {
      if (restoreAdmin()) {
        window.location.reload();
        return true;
      }
      clearPreviewKeys();
      return false;
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    var p = readPreview();
    if (!p) return;

    // Expired preview: quietly return to the admin session.
    if (p.expiresAt && Date.now() >= p.expiresAt) {
      if (restoreAdmin()) {
        window.location.reload();
        return;
      }
      clearPreviewKeys();
      return;
    }

    renderBanner(p);
    lockWrites();
  });
})();
