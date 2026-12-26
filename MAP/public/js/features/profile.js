// ════════════ USER PROFILE MODAL ════════════
let _currentProfile = null;
let _pendingPhotoDataUrl = null;

function loadUserProfileChip() {
  const token = sessionStorage.getItem('mo_token');
  if (!token) return;
  fetch('/api/profile?token=' + encodeURIComponent(token))
    .then(r => r.json())
    .then(res => {
      if (res && res.success && res.profile) {
        _currentProfile = res.profile;
        syncTopbarProfileUI(res.profile);
      }
    })
    .catch(() => {});
}

function syncTopbarProfileUI(profile) {
  const nameLabel = document.getElementById('user-name-label');
  const dropdownName = document.getElementById('user-dropdown-name');
  const dropdownRole = document.getElementById('user-dropdown-role');
  const avatarEl = document.getElementById('user-avatar');
  const displayName = (profile.role === 'pemain' && profile.player?.full_name)
    ? profile.player.full_name
    : (profile.name || sessionStorage.getItem('mo_name') || 'User');

  if (nameLabel) nameLabel.textContent = displayName;
  if (dropdownName) dropdownName.textContent = displayName;
  if (dropdownRole) {
    const roleMap = { admin: 'Admin', pelatih: 'Coach', pemain: 'Player', guru: 'Teacher' };
    dropdownRole.textContent = roleMap[profile.role] || profile.role || 'Account';
  }
  sessionStorage.setItem('mo_name', displayName);

  if (avatarEl) {
    if (profile.photo_url) {
      avatarEl.innerHTML = `<img src="${profile.photo_url}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>`;
    } else {
      avatarEl.textContent = displayName.trim().charAt(0).toUpperCase() || 'A';
    }
  }
}

window.openProfileModal = function() {
  const token = sessionStorage.getItem('mo_token');
  if (!token) return;

  let modal = document.getElementById('profile-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'profile-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(12,3,6,.9);z-index:999;display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
      <div style="background:#38101A;border:1px solid rgba(245,197,24,0.35);border-radius:16px;padding:22px;max-width:420px;width:100%;color:#FAF0E6;box-shadow:0 20px 50px rgba(0,0,0,0.45)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
          <h3 style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:1.25rem;color:#E8B800;text-transform:uppercase;letter-spacing:.08em">User Profile</h3>
          <span id="prof-role-badge" style="font-size:.65rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;padding:3px 9px;border-radius:99px;background:rgba(245,197,24,0.14);border:1px solid rgba(245,197,24,0.35);color:#E8B800"></span>
        </div>

        <div style="display:flex;flex-direction:column;align-items:center;margin-bottom:16px">
          <div id="prof-photo-preview" style="width:88px;height:88px;border-radius:50%;background:linear-gradient(135deg,#8C162A,#5C1120);border:2px solid rgba(245,197,24,0.45);display:flex;align-items:center;justify-content:center;font-family:'Bebas Neue',sans-serif;font-size:2rem;color:#E8B800;overflow:hidden;margin-bottom:8px">A</div>
          <label style="cursor:pointer;font-size:.7rem;font-weight:700;color:#F5C518;background:rgba(245,197,24,0.1);border:1px solid rgba(245,197,24,0.3);padding:4px 12px;border-radius:99px">
            📷 Ganti Foto
            <input type="file" id="prof-photo-input" accept="image/*" style="display:none" onchange="handleProfilePhotoUpload(event)"/>
          </label>
        </div>

        <div id="prof-fields-staff" style="display:none">
          <div style="margin-bottom:11px">
            <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Nama</label>
            <input id="prof-name" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
          </div>
          <div style="margin-bottom:11px">
            <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Email</label>
            <input id="prof-email" type="email" placeholder="nama@email.com" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
          </div>
          <div style="margin-bottom:14px">
            <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Jobdesk</label>
            <input id="prof-jobdesk" placeholder="Misal: Head Coach / Basketball Admin / PE Teacher" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
          </div>
          <div id="prof-admin-password-section" style="display:none;border-top:1px solid rgba(255,255,255,0.12);padding-top:12px;margin-bottom:14px">
            <div style="font-size:.66rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#E8B800;margin-bottom:8px">Ganti Password Admin (Opsional)</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <div>
                <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Password Lama</label>
                <input id="prof-cur-password" type="password" autocomplete="current-password" placeholder="Password saat ini" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);border-radius:7px;color:#FAF0E6;font-size:.82rem"/>
              </div>
              <div>
                <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Password Baru</label>
                <input id="prof-new-password" type="password" autocomplete="new-password" placeholder="Min. 6 karakter" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);border-radius:7px;color:#FAF0E6;font-size:.82rem"/>
              </div>
            </div>
          </div>
        </div>

        <div id="prof-fields-player" style="display:none">
          <div id="prof-p-cat-badge" style="font-size:.68rem;font-weight:700;color:#F5C518;background:rgba(245,197,24,0.1);border:1px solid rgba(245,197,24,0.25);padding:5px 10px;border-radius:7px;margin-bottom:11px;text-align:center"></div>
          <div style="margin-bottom:10px">
            <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Nama Lengkap</label>
            <input id="prof-p-fullname" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
          </div>
          <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:8px;margin-bottom:10px">
            <div>
              <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Asal Sekolah / Univ / Klub</label>
              <input id="prof-p-school" placeholder="e.g. SMA Olifant" style="width:100%;padding:8px 8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);border-radius:7px;color:#FAF0E6;font-size:.82rem"/>
            </div>
            <div>
              <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Tanggal Lahir</label>
              <input id="prof-p-dob" type="date" style="width:100%;padding:8px 8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);border-radius:7px;color:#FAF0E6;font-size:.82rem"/>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:14px">
            <div>
              <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Kelas / Sem / KU</label>
              <input id="prof-p-grade" placeholder="XII / Sem 3 / U16" style="width:100%;padding:8px 8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
            </div>
            <div>
              <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Tinggi (cm)</label>
              <input id="prof-p-height" type="number" placeholder="175" style="width:100%;padding:8px 8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
            </div>
            <div>
              <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Berat (kg)</label>
              <input id="prof-p-weight" type="number" placeholder="68" style="width:100%;padding:8px 8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
            </div>
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button onclick="document.getElementById('profile-modal').style.display='none'" style="padding:8px 14px;border:1px solid rgba(255,255,255,0.15);background:transparent;color:#FAF0E6;border-radius:7px;cursor:pointer;font-size:.78rem">Tutup</button>
          <button id="prof-save-btn" onclick="saveProfileModal()" style="padding:8px 18px;border:none;background:linear-gradient(135deg,#8C162A,#B82538);color:#fff;border-radius:7px;cursor:pointer;font-weight:700;font-size:.78rem">Simpan Profile</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  _pendingPhotoDataUrl = null;
  modal.style.display = 'flex';

  fetch('/api/profile?token=' + encodeURIComponent(token))
    .then(r => r.json())
    .then(res => {
      if (!res || !res.success || !res.profile) {
        showToast((res && res.message) || 'Gagal memuat profile', 'err');
        return;
      }
      const p = res.profile;
      _currentProfile = p;

      const ROLE_LABELS = { admin: 'Admin', pelatih: 'Coach', guru: 'Teacher', pemain: 'Player' };
      document.getElementById('prof-role-badge').textContent = ROLE_LABELS[p.role] || p.role;

      const preview = document.getElementById('prof-photo-preview');
      const dispName = (p.role === 'pemain' && p.player?.full_name) ? p.player.full_name : (p.name || 'U');
      if (p.photo_url) {
        preview.innerHTML = `<img src="${p.photo_url}" style="width:100%;height:100%;object-fit:cover"/>`;
      } else {
        preview.textContent = dispName.trim().charAt(0).toUpperCase() || 'U';
      }

      const staffBox = document.getElementById('prof-fields-staff');
      const playerBox = document.getElementById('prof-fields-player');

      if (p.role === 'pemain') {
        staffBox.style.display = 'none';
        playerBox.style.display = 'block';
        const CAT_NAMES = { SMA: 'Senior High School', SMP: 'Junior High School', UNIV: 'University', KU: 'Kelompok Umur', ACADEMY: 'Academy (LTAD)' };
        const catTxt = CAT_NAMES[p.player?.team] || p.player?.team || '';
        document.getElementById('prof-p-cat-badge').textContent = `${catTxt} · ${p.player?.gender || ''}`;
        document.getElementById('prof-p-fullname').value = p.player?.full_name || p.name || '';
        document.getElementById('prof-p-school').value = p.player?.school_name || '';
        document.getElementById('prof-p-dob').value = p.player?.birth_date || '';
        document.getElementById('prof-p-grade').value = p.player?.grade || '';
        document.getElementById('prof-p-height').value = p.player?.height_cm || '';
        document.getElementById('prof-p-weight').value = p.player?.weight_kg || '';
      } else {
        playerBox.style.display = 'none';
        staffBox.style.display = 'block';
        document.getElementById('prof-name').value = p.name || '';
        document.getElementById('prof-email').value = p.email || '';
        document.getElementById('prof-jobdesk').value = p.jobdesk || '';
        const adminPassBox = document.getElementById('prof-admin-password-section');
        if (adminPassBox) {
          adminPassBox.style.display = p.role === 'admin' ? 'block' : 'none';
          const curEl = document.getElementById('prof-cur-password');
          const newEl = document.getElementById('prof-new-password');
          if (curEl) curEl.value = '';
          if (newEl) newEl.value = '';
        }
      }
    })
    .catch(err => showToast('Error: ' + err.message, 'err'));
};

window.handleProfilePhotoUpload = function(evt) {
  const file = evt.target.files && evt.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const size = 240;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
      _pendingPhotoDataUrl = canvas.toDataURL('image/jpeg', 0.8);
      const preview = document.getElementById('prof-photo-preview');
      if (preview) {
        preview.innerHTML = `<img src="${_pendingPhotoDataUrl}" style="width:100%;height:100%;object-fit:cover"/>`;
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
};

window.saveProfileModal = function() {
  const token = sessionStorage.getItem('mo_token');
  if (!token || !_currentProfile) return;

  const btn = document.getElementById('prof-save-btn');
  btn.disabled = true;
  btn.textContent = 'Menyimpan...';

  const payload = { token };
  if (_pendingPhotoDataUrl !== null) payload.photo_url = _pendingPhotoDataUrl;

  if (_currentProfile.role === 'pemain') {
    payload.full_name = document.getElementById('prof-p-fullname').value.trim();
    payload.school_name = document.getElementById('prof-p-school').value.trim();
    payload.birth_date = document.getElementById('prof-p-dob').value;
    payload.grade = document.getElementById('prof-p-grade').value.trim();
    payload.height_cm = document.getElementById('prof-p-height').value;
    payload.weight_kg = document.getElementById('prof-p-weight').value;
  } else {
    payload.name = document.getElementById('prof-name').value.trim();
    payload.email = document.getElementById('prof-email').value.trim();
    payload.jobdesk = document.getElementById('prof-jobdesk').value.trim();
    if (_currentProfile.role === 'admin') {
      const curPass = (document.getElementById('prof-cur-password') || {}).value || '';
      const newPass = (document.getElementById('prof-new-password') || {}).value || '';
      if (curPass || newPass) {
        if (!curPass) {
          btn.disabled = false;
          btn.textContent = 'Simpan Profile';
          showToast('Masukkan password lama terlebih dahulu.', 'err');
          return;
        }
        if (newPass.length < 6) {
          btn.disabled = false;
          btn.textContent = 'Simpan Profile';
          showToast('Password baru minimal 6 karakter.', 'err');
          return;
        }
        payload.current_password = curPass;
        payload.new_password = newPass;
      }
    }
  }

  fetch('/api/profile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  .then(r => r.json())
  .then(res => {
    btn.disabled = false;
    btn.textContent = 'Simpan Profile';
    if (res && res.success) {
      if (_pendingPhotoDataUrl !== null) _currentProfile.photo_url = _pendingPhotoDataUrl;
      if (_currentProfile.role === 'pemain' && _currentProfile.player) {
        _currentProfile.player.full_name = payload.full_name;
        _currentProfile.player.school_name = payload.school_name;
        _currentProfile.player.birth_date = payload.birth_date;
        _currentProfile.player.grade = payload.grade;
        _currentProfile.player.height_cm = payload.height_cm;
        _currentProfile.player.weight_kg = payload.weight_kg;
      } else {
        _currentProfile.name = payload.name;
        _currentProfile.email = payload.email;
        _currentProfile.jobdesk = payload.jobdesk;
      }
      syncTopbarProfileUI(_currentProfile);
      document.getElementById('profile-modal').style.display = 'none';
      showToast('Profile berhasil disimpan!', 'ok');
    } else {
      showToast((res && res.message) || 'Gagal menyimpan profile', 'err');
    }
  })
  .catch(err => {
    btn.disabled = false;
    btn.textContent = 'Simpan Profile';
    showToast('Error: ' + err.message, 'err');
  });
};
