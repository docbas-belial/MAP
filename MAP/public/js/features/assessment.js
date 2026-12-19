// ════════════ ASSESSMENT VIEW ════════════
// Data & mutasi assessment. UI sudah dipindah ke components/assessment/AssessmentView.jsx
// dan menempel ke #view-assessment lewat portal. Fungsi render DOM lama dihapus;
// sisa fungsi di bawah ini adalah bridge + shim agar pemanggil lama tetap berjalan.

function asmTeamPlayers(cat, gender, school, age) {
  return players.filter(function (p) {
    if (p.__absSessions) return false;
    if (!matchSchool(p, school)) return false;
    if (cat === 'none') return (school !== 'all' || age !== 'all') && matchGradeFilter(p.kelas, age);
    if (p.team !== cat) return false;
    if (gender && p.gender !== gender) return false;
    if (!matchGradeFilter(p.kelas, age)) return false;
    return true;
  }).sort(function (a, b) { return a.nama.localeCompare(b.nama); });
}

function asmFindMonth(p, month, year) {
  if (!p || !month) return null;
  return (p.months || []).find(function (m) {
    return m.label === month && (m.year || new Date().getFullYear()) === year;
  }) || null;
}

// Persen aman: att kosong/0 -> '' (tidak pernah NaN/Infinity).
function asmSafePct(made, att) {
  var a = +att || 0;
  if (a <= 0) return '';
  var m = +made || 0;
  return String(Math.round((m / a) * 100));
}

function asmNum(v) {
  var n = +v;
  return isFinite(n) ? n : 0;
}

function asmStr(v) { return v == null ? '' : String(v); }

// Tulis satu draft ke bulan pemain. Validasi Made <= Att tetap dipertahankan.
function asmApplyDraft(p, draft, month, year) {
  var s2m = asmNum(draft.s2m), s2a = asmNum(draft.s2a);
  var s3m = asmNum(draft.s3m), s3a = asmNum(draft.s3a);
  var ftm = asmNum(draft.ftm), fta = asmNum(draft.fta);
  var beep = asmStr(draft.beep).trim();
  var shuttle = asmStr(draft.shuttle).trim();
  var ill = asmStr(draft.ill).trim();
  var rawCustom = (draft.customTests && typeof draft.customTests === 'object') ? draft.customTests : {};
  var cleanCustom = {};
  Object.keys(rawCustom).forEach(function (k) {
    var val = asmStr(rawCustom[k]).trim();
    if (val !== '') cleanCustom[k] = val;
  });
  var hasCustom = Object.keys(cleanCustom).length > 0;

  if (s2a > 0 && s2m > s2a) return { ok: false, message: '2PT Made>' + s2a };
  if (s3a > 0 && s3m > s3a) return { ok: false, message: '3PT Made>' + s3a };
  if (fta > 0 && ftm > fta) return { ok: false, message: 'FT Made>' + fta };

  var mExist = asmFindMonth(p, month, year);
  // Bulan belum ada & semua field kosong -> jangan buat entri baru.
  if (!mExist && !s2m && !s2a && !s3m && !s3a && !ftm && !fta && !beep && !ill && !hasCustom) {
    return { ok: true, skipped: true, created: false };
  }

  var m = mExist || blankMonth(month, year);
  if (!mExist) p.months.push(m);

  m.shoot2Made = String(s2m || ''); m.shoot2Att = String(s2a || '');
  m.shoot3Made = String(s3m || ''); m.shoot3Att = String(s3a || '');
  m.ftMade = String(ftm || ''); m.ftAtt = String(fta || '');
  m.shoot2 = asmSafePct(s2m, s2a);
  m.shoot3 = asmSafePct(s3m, s3a);
  m.shootFT = asmSafePct(ftm, fta);
  m.beep = beep; m.shuttle = shuttle;
  m.vo2 = beep ? calcVO2max(beep, shuttle) : '';
  m.illinois = ill;
  m.customTests = cleanCustom;

  return { ok: true, skipped: false, created: !mExist };
}

// entries: [{ id, draft }] — dipakai autosave & Save All dari komponen React.
function asmSaveDrafts(entries, month, year) {
  var saved = 0, created = 0, errors = [];
  (entries || []).forEach(function (entry) {
    var p = players.find(function (x) { return x.id === entry.id; });
    if (!p) return;
    var res = asmApplyDraft(p, entry.draft || {}, month, year);
    if (!res.ok) { errors.push({ name: p.nama, message: res.message }); return; }
    if (res.skipped) return;
    saved++;
    if (res.created) created++;
  });
  if (saved > 0) savePlayers();
  return { saved: saved, created: created, errors: errors };
}

// ── Bridge & shim untuk pemanggil lama ──────────────────────────────────────
function refreshAssessmentView() {
  if (typeof window.__mapAssessmentRefresh === 'function') window.__mapAssessmentRefresh();
}

// Shim: dipanggil nav.js & sync.js.
function renderAssessmentView() { refreshAssessmentView(); }
function renderAsmCatBar() { refreshAssessmentView(); }

// Shim untuk handler/global lama (markup sudah tidak memakainya).
function changeAsmYear(d) {
  if (typeof window.__mapAssessmentChangeYear === 'function') window.__mapAssessmentChangeYear(d);
}
function selectAsmMonth(m) {
  if (typeof window.__mapAssessmentSelectMonth === 'function') window.__mapAssessmentSelectMonth(m);
}
function setAsmTeam(team) {
  if (typeof window.__mapAssessmentSetTeam === 'function') {
    window.__mapAssessmentSetTeam(team);
    return;
  }
  window.__mapAssessmentPendingTeam = team;
}
function saveAllAssessment() {
  if (typeof window.__mapAssessmentSaveAll === 'function') window.__mapAssessmentSaveAll();
}

window.__mapAssessmentBridge = {
  getPlayers: () => players,
  getTeams: () => TEAMS,
  teamPlayers: asmTeamPlayers,
  findMonth: asmFindMonth,
  safePct: asmSafePct,
  calcVO2: calcVO2max,
  saveDrafts: asmSaveDrafts
};
