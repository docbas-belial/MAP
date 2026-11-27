const SHEET_NAME = "DB_Olifant";

// 👇 GANTI TULISAN DI DALAM TANDA KUTIP DENGAN LINK GOOGLE SHEETS ANDA 👇
const SHEET_URL = "https://docs.google.com/spreadsheets/d/1GMiOzKA4koPzkjS88-hnTiSdL7Tg2Y_jIfQ1aY_WaIc/edit?gid=71808038#gid=71808038"; 

// ═══════════════════════════════════════════════════════════
// LOGIN SYSTEM — login gate ada LANGSUNG di dalam Index.html
// (tidak pakai file Login.html / redirect terpisah lagi, supaya
// tidak ada masalah "halaman putih" akibat navigasi lintas domain)
// ═══════════════════════════════════════════════════════════
// Nama sheet tempat menyimpan daftar user (username, password, nama)
const USERS_SHEET_NAME = "Users";

function doGet(e) {
  return HtmlService.createTemplateFromFile('Index')
      .evaluate()
      .setTitle('Mighty Olifant — Basketball Tracker')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Fungsi pembantu untuk memanggil file HTML/CSS/JS terpisah di Apps Script
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// Kolom sheet "Users": A=Username, B=Password, C=Nama, D=Role, E=Tim, F=Nama Pemain
// Role yang valid: admin, pelatih, guru, pemain
//   - admin   : akses penuh, bisa lihat & edit semua data
//   - pelatih : hanya bisa LIHAT, dibatasi ke satu tim saja
//               (kolom E "Tim" diisi salah satu: SMA-Putra / SMA-Putri / SMP)
//   - guru    : hanya bisa lihat halaman Dashboard saja
//   - pemain  : hanya bisa lihat Player Card miliknya sendiri
//               (kolom F "Nama Pemain" diisi PERSIS sama dengan "Nama Pemain" di Input Data)
//               (kolom E "Tim" DIKOSONGKAN saja untuk role pemain)
function verifyLogin(username, password) {
  username = (username || '').toString().trim();
  password = (password || '').toString();

  if (!username || !password) {
    return { success: false, message: 'Username dan password wajib diisi.' };
  }

  const ss = SpreadsheetApp.openByUrl(SHEET_URL);
  let sheet = ss.getSheetByName(USERS_SHEET_NAME);

  if (!sheet) {
    return { success: false, message: 'Sheet "Users" belum dibuat.' };
  }

  const data = sheet.getDataRange().getValues();
  const hashedInput = hashPassword_(password);

  for (let i = 1; i < data.length; i++) {
    const rowUser   = (data[i][0] || '').toString().trim();
    const rowPass   = (data[i][1] || '').toString().trim();
    const rowName   = data[i][2] || rowUser;
    const rowRole   = (data[i][3] || 'admin').toString().trim().toLowerCase();
    const rowTim    = (data[i][4] || '').toString().trim();
    const rowPemain = (data[i][5] || '').toString().trim();

    // Support password lama (plaintext) DAN password baru (hashed)
    // Setelah login pertama, password lama otomatis di-upgrade ke hashed
    const isHashed   = rowPass.length === 64; // SHA-256 = 64 karakter hex
    const passMatch  = isHashed
      ? rowPass === hashedInput
      : rowPass === password;

    if (rowUser === username && passMatch) {
      // Kalau password masih plaintext → upgrade otomatis ke hash
      if (!isHashed) {
        sheet.getRange(i + 1, 2).setValue(hashedInput);
      }

      const token  = Utilities.getUuid();
      const expiry = new Date().getTime() + 12 * 60 * 60 * 1000;
      PropertiesService.getScriptProperties().setProperty(
        'session_' + token,
        JSON.stringify({
          username: rowUser,
          name: rowName,
          role: rowRole,
          tim: rowTim,
          pemain: rowPemain,
          expiry: expiry
        })
      );

      return {
        success: true,
        token: token,
        name: rowName,
        role: rowRole,
        tim: rowTim,
        pemain: rowPemain
      };
    }
  }

  return { success: false, message: 'Username atau password salah.' };
}

// Dipanggil dari form "Daftar" di halaman login untuk membuat akun baru
// data = { username, password, nama, role, tim, pemain }
function registerUser(data) {
  data = data || {};
  const username = (data.username || '').toString().trim();
  const password = (data.password || '').toString();
  const nama     = (data.nama || '').toString().trim();
  let   role     = (data.role || '').toString().trim().toLowerCase();
  const tim      = (data.tim || '').toString().trim();
  const pemain   = (data.pemain || '').toString().trim();

  if (!username || !password || !nama) {
    return { success: false, message: 'Username, Nama, dan Password wajib diisi.' };
  }

  const validRoles = ['admin', 'pelatih', 'guru', 'pemain'];
  if (validRoles.indexOf(role) === -1) {
    return { success: false, message: 'Role tidak valid.' };
  }
  if (role === 'pelatih' && !tim) {
    return { success: false, message: 'Pelatih wajib memilih Tim yang dilatih.' };
  }
  if (role === 'pemain' && !pemain) {
    return { success: false, message: 'Pemain wajib mengisi Nama Pemain.' };
  }

  const ss = SpreadsheetApp.openByUrl(SHEET_URL);
  let sheet = ss.getSheetByName(USERS_SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(USERS_SHEET_NAME);
    sheet.appendRow(['Username', 'Password', 'Nama', 'Role', 'Tim', 'Nama Pemain']);
    sheet.getRange('A1:F1').setFontWeight('bold').setBackground('#f3f3f3');
  }

  const existing = sheet.getDataRange().getValues();

  if (role === 'admin') {
    for (let i = 1; i < existing.length; i++) {
      if ((existing[i][3] || '').toString().trim().toLowerCase() === 'admin') {
        return { success: false, message: 'Sudah ada akun Admin. Pilih Role lain.' };
      }
    }
  }

  for (let i = 1; i < existing.length; i++) {
    if ((existing[i][0] || '').toString().trim().toLowerCase() === username.toLowerCase()) {
      return { success: false, message: 'Username sudah dipakai, coba username lain.' };
    }
  }

  // Simpan password dalam bentuk hash, bukan plaintext
  sheet.appendRow([username, hashPassword_(password), nama, role, tim, pemain]);

  return { success: true, message: 'Akun berhasil dibuat! Silakan login.' };
}

// Dipanggil dari halaman login untuk cek apakah akun Admin sudah ada
// (supaya pilihan "Admin" di form Daftar bisa disembunyikan otomatis)
function checkAdminExists() {
  const ss = SpreadsheetApp.openByUrl(SHEET_URL);
  const sheet = ss.getSheetByName(USERS_SHEET_NAME);
  if (!sheet) return false;

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    const rowRole = (data[i][3] || '').toString().trim().toLowerCase();
    if (rowRole === 'admin') return true;
  }
  return false;
}

// Ambil data sesi lengkap (dipakai internal oleh getPlayersData & savePlayersData)
function getSession_(token) {
  if (!token) return null;
  const raw = PropertiesService.getScriptProperties().getProperty('session_' + token);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw);
    if (session.expiry && new Date().getTime() < session.expiry) {
      return session;
    }
  } catch (err) {
    return null;
  }
  return null;
}

// Mengecek apakah token sesi masih valid. Mengembalikan username jika valid, atau null jika tidak.
function checkSession(token) {
  if (!token) return null;

  const raw = PropertiesService.getScriptProperties().getProperty('session_' + token);
  if (!raw) return null;

  try {
    const session = JSON.parse(raw);
    if (session.expiry && new Date().getTime() < session.expiry) {
      return session.username;
    }
  } catch (err) {
    return null;
  }

  return null;
}

// Dipanggil dari halaman utama untuk logout, misalnya lewat tombol "Keluar":
//   google.script.run.logout(token)
function logout(token) {
  if (token) {
    PropertiesService.getScriptProperties().deleteProperty('session_' + token);
  }
  return { success: true };
}

// ═══════════════════════════════════════════════════════════
// KODE ASLI KAMU (tidak diubah, tetap sama seperti sebelumnya)
// ═══════════════════════════════════════════════════════════

// Fungsi untuk menarik data dari Sheets ke Aplikasi Web
// token wajib dikirim dari halaman depan supaya data bisa disaring sesuai Role login
function getPlayersData(token) {
  const ss = SpreadsheetApp.openByUrl(SHEET_URL);
  const sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) return [];

  const data = sheet.getDataRange().getValues();
  let players = [];

  for (let i = 1; i < data.length; i++) {
    if (data[i][2]) {
      try {
        players.push(JSON.parse(data[i][2]));
      } catch(e) {}
    }
  }

  const session = getSession_(token);
  if (!session) return []; // tidak login / sesi habis -> tidak ada data dikirim

  if (session.role === 'pelatih' && session.tim) {
    players = players.filter(p => timCocok_(p, session.tim));
  } else if (session.role === 'pemain' && session.pemain) {
    const namaAkun = session.pemain.toString().trim().toLowerCase();
    players = players.filter(p => (p.nama || '').toString().trim().toLowerCase() === namaAkun);
  }
  // admin & guru: lihat semua data (guru dibatasi ke halaman Dashboard saja di sisi tampilan)

  return players;
}

// Mencocokkan satu pemain dengan kode tim seperti "SMA-Putra", "SMA-Putri", atau "SMP"
function timCocok_(p, timKode) {
  const kode = (timKode || '').toString().trim().toLowerCase();
  if (kode === 'smp') return p.team === 'SMP';
  if (kode === 'sma-putra') return p.team === 'SMA' && p.gender === 'Putra';
  if (kode === 'sma-putri') return p.team === 'SMA' && p.gender === 'Putri';
  return false;
}

// Fungsi untuk menyimpan data ke Sheets
// token wajib dikirim, hanya Role "admin" yang diizinkan menyimpan/mengubah data
function savePlayersData(playersArray, token) {
  const session = getSession_(token);
  if (!session || session.role !== 'admin') {
    throw new Error('Kamu tidak punya izin untuk menyimpan/mengubah data. Hanya Admin yang bisa.');
  }

  return savePlayersDataDirect_(playersArray);
}

// ═══════════════════════════════════════════════════════════
// BUG FIX #1 — Fungsi internal untuk menyimpan data langsung ke Sheet
// tanpa memerlukan token (digunakan oleh importDataLama dan savePlayersData)
// ═══════════════════════════════════════════════════════════
function savePlayersDataDirect_(playersArray) {
  const ss = SpreadsheetApp.openByUrl(SHEET_URL);
  let sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  // CATATAN: clearContents() menghapus semua data sebelum menulis ulang.
  // Pastikan playersArray valid dan tidak kosong sebelum memanggil fungsi ini.
  // Jika eksekusi terganggu setelah baris ini, data bisa hilang.
  // Gunakan File > Version History di Google Sheets untuk pemulihan darurat.
  sheet.clearContents();
  sheet.appendRow(["ID Pemain", "Nama Pemain", "Data JSON (Jangan Diedit Manual)"]);
  sheet.getRange("A1:C1").setFontWeight("bold").setBackground("#f3f3f3");

  const rows = [];
  playersArray.forEach(p => {
    rows.push([p.id, p.nama, JSON.stringify(p)]);
  });

  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, 3).setValues(rows);
  }

  return true;
}

// ═══════════════════════════════════════════════════════════
// BUG FIX #2 — importDataLama sekarang pakai SHEET_URL konstanta
// dan savePlayersDataDirect_ (tidak perlu token admin)
// ═══════════════════════════════════════════════════════════
function importDataLama() {
  // SEBELUMNYA: hardcode URL di sini → sekarang pakai konstanta SHEET_URL di atas
  const ss = SpreadsheetApp.openByUrl(SHEET_URL);
  const sheetsToImport = [
    { name: "Score Summary", gender: "Putra", tim: "SMA" },
    { name: "Score Putri", gender: "Putri", tim: "SMA" },
    { name: "Score SMP", gender: "Putra", tim: "SMP" }
  ];
  
  let allPlayers = [];
  
  sheetsToImport.forEach(s => {
    const sheet = ss.getSheetByName(s.name);
    // Jika sheet tidak ditemukan, dia akan lanjut ke sheet berikutnya (tidak error)
    if (!sheet) {
      Logger.log("Sheet tidak ditemukan: " + s.name);
      return;
    }
    
    const data = sheet.getDataRange().getValues();
    // Looping mulai baris ke-3 (indeks 2)
    for(let i = 2; i < data.length; i++) {
      if(data[i][1] && data[i][2]) { 
        allPlayers.push({
          id: 'p' + Date.now() + Math.random().toString(36).slice(2,5) + i,
          nama: String(data[i][1]),
          kelas: String(data[i][2]),
          gender: s.gender,
          team: s.tim,
          inRoster: false,
          months: [{
            id: 'm' + Date.now() + Math.random().toString(36).slice(2,5),
            label: 'Juli', att: '', shoot2: '', shoot3: '', shootFT: '', beep: '', illinois: '', vo2: '', tTest: '', eff: '', coach: 0, hustle: 0, iq: 0, leadership: 0
          }]
        });
      }
    }
  });
  
  if(allPlayers.length > 0) {
    // BUG FIX: sebelumnya savePlayersData(allPlayers) → error karena tidak ada token
    // Sekarang pakai savePlayersDataDirect_ yang tidak perlu token
    savePlayersDataDirect_(allPlayers);
    Logger.log("Berhasil memigrasi " + allPlayers.length + " pemain dari semua tim!");
  } else {
    Logger.log("Tidak ada pemain yang berhasil ditarik.");
  }
}

// ═══════════════════════════════════════════════════════════
// HELPER — Hash password pakai SHA-256
// ═══════════════════════════════════════════════════════════
function hashPassword_(password) {
  const raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    password.toString(),
    Utilities.Charset.UTF_8
  );
  return raw.map(function(b) {
    return ('0' + (b & 0xFF).toString(16)).slice(-2);
  }).join('');
}

// ═══════════════════════════════════════════════════════════
// FIX 2 — Session Cleanup otomatis (hapus sesi expired)
// Jalankan fungsi setupCleanupTrigger() SEKALI dari Apps Script
// Editor untuk aktifkan trigger harian
// ═══════════════════════════════════════════════════════════
function cleanupExpiredSessions() {
  const props = PropertiesService.getScriptProperties().getProperties();
  const now   = new Date().getTime();
  let deleted = 0;

  Object.keys(props).forEach(function(key) {
    if (key.indexOf('session_') !== 0) return;
    try {
      const session = JSON.parse(props[key]);
      if (!session.expiry || now > session.expiry) {
        PropertiesService.getScriptProperties().deleteProperty(key);
        deleted++;
      }
    } catch(e) {
      // Entry corrupt → hapus juga
      PropertiesService.getScriptProperties().deleteProperty(key);
      deleted++;
    }
  });

  Logger.log('Cleaned up ' + deleted + ' expired sessions.');
  return deleted;
}

function setupCleanupTrigger() {
  // Hapus trigger lama dulu supaya tidak duplikat
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'cleanupExpiredSessions') {
      ScriptApp.deleteTrigger(t);
    }
  });
  // Buat trigger baru: jalan tiap hari jam 3 pagi
  ScriptApp.newTrigger('cleanupExpiredSessions')
    .timeBased()
    .everyDays(1)
    .atHour(3)
    .create();
  Logger.log('Cleanup trigger berhasil dibuat.');
}