// ════════════ ABSENSI ════════════
// Data layer tetap di sini karena dipakai fitur lain:
// sync.js, nav.js, cards.js, input-view.js, auth.js.
// UI Attendance sekarang dirender oleh components/absensi/AbsensiView.jsx.

// sessions: [{id, month, date, day, year, team}] stored in players sentinel.
let absSessions = [];

const ABS_STATUS_CYCLE = ['H','S','I','A'];
const ABS_LABELS = {H:'Present', S:'Sick', I:'Excused', A:'Absent'};

function absId(){
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// Ensure every player has attendance object
function ensureAttendance(){
  players.forEach(p=>{if(!p.attendance)p.attendance={}});
}

// Migrate: load absSessions from the sentinel player entry.
function loadAbsSessions(){
  const sentinel = players.find(x=>x.__absSessions);
  if(sentinel) absSessions = sentinel.__absSessions || [];
  else absSessions = [];
  ensureAttendance();
  // Auto-sync: buat entri bulan baru & update att% saat data pertama kali di-load
  const totalMonthsBefore = players.filter(p=>!p.__absSessions).reduce((a,p)=>a+p.months.length,0);
  syncAttFromAbsensi();
  const totalMonthsAfter = players.filter(p=>!p.__absSessions).reduce((a,p)=>a+p.months.length,0);
  if(totalMonthsAfter > totalMonthsBefore){
    savePlayers();
  }
  refreshAbsensiView();
}

function showAbsSaveStatus(state){
  if(typeof window.__mapAbsensiSaveStatus==='function'){
    window.__mapAbsensiSaveStatus(state);
    return;
  }
  var el=document.getElementById('abs-save-status');
  if(!el) return;
  clearTimeout(el._fadeTimer);
  if(state==='saving'){
    el.style.display='inline-block';
    el.style.background='rgba(245,197,24,0.15)';
    el.style.border='1px solid rgba(245,197,24,0.35)';
    el.style.color='#E8B800';
    el.textContent='● Saving...';
  } else {
    el.style.display='inline-block';
    el.style.background='rgba(46,204,113,0.15)';
    el.style.border='1px solid rgba(46,204,113,0.35)';
    el.style.color='#2ECC71';
    el.textContent='✓ Saved';
    el._fadeTimer=setTimeout(function(){el.style.display='none';},3500);
  }
}

function saveAbsSessions(){
  // Inject sessions into players array as sentinel, then savePlayers
  let sentinel = players.find(x=>x.__absSessions);
  if(!sentinel){ sentinel={__absSessions:[]}; players.push(sentinel); }
  sentinel.__absSessions = absSessions;
  return savePlayers(true).then(ok => {
    if (ok) showAbsSaveStatus('saved');
    else showAbsSaveStatus('error');
  });
}

// Warna aksen & label per tim (ambil dari TEAMS)
const TEAM_COLOR = Object.fromEntries(TEAMS.map(t => [t.key, t.rgba]));
const TEAM_LABEL = Object.fromEntries(TEAMS.map(t => [t.key, `${t.icon} ${t.label}`]));

const HARI_ID = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const MONTH_NUM = {January:1,February:2,March:3,April:4,May:5,June:6,July:7,August:8,September:9,October:10,November:11,December:12};

function playerTeamKey(p){
  return teamKeyOf(p);
}

function sessionsForTeam(team){
  // Data lama (tanpa field team) dianggap 'legacy' → masuk semua tim (backward compat)
  return absSessions.filter(s=>!s.__absSessions && (!s.team || s.team===team));
}

function absStats(p){
  // Hanya hitung sesi milik tim pemain ini
  const teamKey = playerTeamKey(p);
  const relevantSessions = sessionsForTeam(teamKey);
  let H=0, S=0, I=0, A=0;
  relevantSessions.forEach(s=>{
    const v = (p.attendance||{})[s.id] || '';
    if(v==='H') H++;
    else if(v==='S') S++;
    else if(v==='I') I++;
    else if(v==='A') A++;
  });
  const total = relevantSessions.length;
  // Hanya H (hadir) yang dihitung sebagai kehadiran. Izin, sakit, absen = tidak dapat nilai.
  const pct = total ? Math.round((H/total)*100) : 0;
  return {pct, H, S, I, A, total};
}

// ── Auto-sync: hitung m.att dari data absensi per bulan ──────────────────────
// Untuk setiap pemain, per bulan: hitung H (hadir) / total sesi bulan itu × 100
// Izin (I), sakit (S), dan tidak hadir (A) tidak mendapat nilai kehadiran
// Hanya bulan yang punya minimal 1 sesi yang di-sync; bulan tanpa sesi dibiarkan
function syncAttFromAbsensi(){
  players.forEach(p=>{
    if(p.__absSessions) return; // skip sentinel
    const teamKey = playerTeamKey(p);
    const teamSessions = sessionsForTeam(teamKey);
    if(!teamSessions.length) return;

    // Kelompokkan sesi per bulan+tahun key
    const sessByKey = {};
    teamSessions.forEach(s=>{
      const yr = s.year || new Date().getFullYear();
      const key = s.month + '|' + yr;
      if(!sessByKey[key]) sessByKey[key] = [];
      sessByKey[key].push(s);
    });

    // ── AUTO-CREATE bulan jika ada sesi tapi pemain belum punya entri bulan ──
    Object.keys(sessByKey).forEach(key=>{
      const [monthLabel, yrStr] = key.split('|');
      const yr = parseInt(yrStr, 10);
      const already = p.months.find(m=>m.label===monthLabel && (m.year||new Date().getFullYear())===yr);
      if(!already){
        p.months.push(blankMonth(monthLabel, yr));
        // Urutkan ulang berdasar tahun + urutan bulan di MONTHS array
        p.months.sort((a,b)=>{
          const ya = a.year||new Date().getFullYear(), yb = b.year||new Date().getFullYear();
          if(ya!==yb) return ya-yb;
          return (MONTHS.indexOf(a.label)||0)-(MONTHS.indexOf(b.label)||0);
        });
      }
    });

    p.months.forEach(m=>{
      const yr = m.year || new Date().getFullYear();
      const sesis = sessByKey[m.label + '|' + yr];
      if(!sesis || !sesis.length) return; // bulan ini belum ada sesi → jangan timpa
      let H=0;
      sesis.forEach(s=>{
        const v = (p.attendance||{})[s.id] || '';
        if(v==='H') H++; // hanya H (hadir) yang dihitung
      });
      const pct = Math.round((H / sesis.length) * 100);
      m.att = String(pct);
    });
  });
}

// Kosongkan m.att jika sesi terakhir pada bulan+tahun+tim tersebut baru saja dihapus,
// supaya tidak meninggalkan "angka hantu" di Player Cards.
function clearOrphanAttForSession(removed){
  if(!removed || !removed.month) return;
  const yr = removed.year || new Date().getFullYear();
  players.forEach(p=>{
    if(p.__absSessions) return;
    const teamKey = playerTeamKey(p);
    if(removed.team && removed.team !== teamKey) return;
    const remaining = sessionsForTeam(teamKey).filter(s=>
      s.month===removed.month && (s.year || new Date().getFullYear())===yr
    );
    if(remaining.length > 0) return;
    (p.months || []).forEach(m=>{
      if(m.label===removed.month && (!m.year || m.year===yr)) m.att = '';
    });
  });
}

// ── Mutasi sesi dipakai oleh AbsensiView lewat bridge ───────────────────────
function toggleAbsSession(team, month, date, year){
  if(!month) return false;
  const yr = year || new Date().getFullYear();
  const mn = MONTH_NUM[month];
  const dow = new Date(yr, mn-1, date).getDay();
  const dayName = HARI_ID[dow];

  const existing = absSessions.find(s=>
    s.month===month && s.date===date && (!s.year||s.year===yr) &&
    (!s.team || s.team===team)
  );

  if(existing){
    absSessions = absSessions.filter(s=>s.id!==existing.id);
    players.forEach(p=>{if(p.attendance) delete p.attendance[existing.id]});
    clearOrphanAttForSession(existing);
    syncAttFromAbsensi();
    saveAbsSessions();
    if(typeof renderCards==='function') renderCards();
    if(typeof renderDashboard==='function') renderDashboard();
    showToast(`Session ${TEAM_LABEL[team]} · ${dayName} ${date} ${month} removed`,'err');
    refreshAbsensiView();
    return false;
  }

  absSessions.push({id:absId(), month, date, day:dayName, year:yr, team});
  absSessions.sort((a,b)=>{
    // Sort by team, then year, then month, then date
    const ta = a.team||'', tb = b.team||'';
    if(ta!==tb) return ta.localeCompare(tb);
    if((a.year||2026)!==(b.year||2026)) return (a.year||2026)-(b.year||2026);
    const mi=MONTHS.indexOf(a.month), mj=MONTHS.indexOf(b.month);
    if(mi!==mj) return mi-mj;
    return a.date-b.date;
  });
  saveAbsSessions();
  showToast(`✓ ${TEAM_LABEL[team]} · ${dayName}, ${date} ${month} ${yr}`);
  refreshAbsensiView();
  return true;
}

function deleteAbsSession(sessionId){
  if(!confirm('Delete this session? All attendance data for this session will be lost.')) return;
  const removed = absSessions.find(s=>s.id===sessionId);
  absSessions = absSessions.filter(s=>s.id!==sessionId);
  players.forEach(p=>{if(p.attendance) delete p.attendance[sessionId]});
  clearOrphanAttForSession(removed);
  syncAttFromAbsensi();
  saveAbsSessions();
  if(typeof renderCards==='function') renderCards();
  if(typeof renderDashboard==='function') renderDashboard();
  showToast('Session deleted');
  refreshAbsensiView();
}

function setAbsCell(playerId, sessionId, val){
  const p = players.find(x=>x.id===playerId);
  if(!p) return;
  if(!p.attendance) p.attendance={};
  p.attendance[sessionId] = val;
  // Sync kehadiran ke data bulan & Player Card langsung saat diubah
  syncAttFromAbsensi();
  if(typeof renderCards==='function') renderCards();
  if(typeof renderDashboard==='function') renderDashboard();
  if(typeof curId!=='undefined' && curId && typeof curMonth!=='undefined' && curMonth){
    const _rp=players.find(x=>x.id===curId);
    if(_rp){const _rm=_rp.months.find(x=>x.id===curMonth);if(_rm){renderMonthForm(_rp,_rm);updateStrip(_rp);}}
  }

  // Auto-save cepat (250ms debounce) ke Supabase
  showAutoSave('saving');
  showAbsSaveStatus('saving');
  clearTimeout(window._absSaveTimer);
  window._absSaveTimer = setTimeout(()=>{
    saveAbsSessions();
  }, 250);
  refreshAbsensiView();
}

// ── Bridge & shim untuk pemanggil lama ──────────────────────────────────────
function refreshAbsensiView(){
  if(typeof window.__mapAbsensiRefresh==='function') window.__mapAbsensiRefresh();
}

// Shim: dipanggil sync.js, nav.js, cards.js.
function renderAbsensiTable(){ refreshAbsensiView(); }
function renderAbsCatBar(){ refreshAbsensiView(); }
function initAbsYearLabel(){ refreshAbsensiView(); }
function updateAbsSessionCount(){ refreshAbsensiView(); }

// Shim: auth.js memanggil setAbsTeam saat login pelatih.
function setAbsTeam(team, btn){
  if(typeof window.__mapAbsensiSetTeam==='function'){
    window.__mapAbsensiSetTeam(team);
    return;
  }
  window.__mapAbsensiPendingTeam = team;
}

window.__mapAbsensiBridge = {
  getSessions:()=>absSessions,
  getPlayers:()=>players,
  getTeams:()=>TEAMS,
  getTeamLabel:()=>TEAM_LABEL,
  getTeamColor:()=>TEAM_COLOR,
  getMonths:()=>MONTHS,
  getHari:()=>HARI_ID,
  getMonthNum:()=>MONTH_NUM,
  teamKeyOf:playerTeamKey,
  sessionsForTeam,
  statsFor:absStats,
  toggleSession:toggleAbsSession,
  deleteSession:deleteAbsSession,
  setCell:setAbsCell,
  save:saveAbsSessions
};

// ════════════ EXPORT CSV ════════════
function exportCSV(){
  if(!players.length){showToast('No data yet','err');return}
  const rows=[['ID','Name','Grade','Gender','Team','Roster','Month','Attendance%','2PT%','3PT%','FT%','Beep Lvl','Shuttle','VO2max (ml/kg/min)','Agility s','EFF','Coach','Hustle','IQ','Leadership','Month Score','Total Score']];
  players.filter(p=>!p.__absSessions).forEach(p=>{
    const tot=totals(p).total;
    p.months.forEach(m=>{
      const ms=scoreMonth(m,p.gender,p.inRoster);
      rows.push([p.id,p.nama,p.kelas,p.gender,p.team,p.inRoster?'Yes':'No',m.label,m.att,m.shoot2,m.shoot3,m.shootFT,m.beep,m.shuttle||'',m.vo2||'',m.illinois,p.inRoster?m.eff:'',m.coach,m.hustle,m.iq,m.leadership,ms.total,tot]);
    });
  });
  const csv=rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download='mighty_olifant_'+new Date().toISOString().slice(0,10)+'.csv';a.click();
  URL.revokeObjectURL(url);
  showToast('CSV exported ✓');
}
