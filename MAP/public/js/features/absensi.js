// ════════════ ABSENSI ════════════
// sessions: [{id, month, date, day}]  stored at top level: window.absSessions
// player.attendance: {sessionId: 'H'|'S'|'I'|'A'}
let absSessions = [];
let absTeamFilter = 'SMA-Putra';
let absTableMonth = 'all'; // filter bulan untuk tabel — 'all' atau nama bulan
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

// Migrate: load absSessions from localStorage / google sheet alongside players
// Sessions are stored separately in the players array as players[0].__absSessions for portability
function loadAbsSessions(){
  // We embed sessions into a special sentinel in players array or use a top-level field
  // Strategy: piggyback onto the same data blob via a special player entry
  const sentinel = players.find(x=>x.__absSessions);
  if(sentinel) absSessions = sentinel.__absSessions || [];
  else absSessions = [];
  ensureAttendance();
  updateAbsSessionCount();
  // Auto-sync: buat entri bulan baru & update att% saat data pertama kali di-load
  // Hitung jumlah bulan sebelum sync untuk deteksi apakah ada perubahan
  const totalMonthsBefore = players.filter(p=>!p.__absSessions).reduce((a,p)=>a+p.months.length,0);
  syncAttFromAbsensi();
  const totalMonthsAfter = players.filter(p=>!p.__absSessions).reduce((a,p)=>a+p.months.length,0);
  // Jika ada bulan baru yang dibuat, simpan otomatis ke Sheet
  if(totalMonthsAfter > totalMonthsBefore){
    savePlayers();
  }
}

function showAbsSaveStatus(state){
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


function updateAbsSessionCount(){
  const el=document.getElementById('abs-session-count');
  if(!el) return;
  // Hitung sesi untuk tim yang sedang ditampilkan
  const team = absTeamFilter==='all' ? null : absTeamFilter;
  const cnt = team ? sessionsForTeam(team).length : absSessions.filter(s=>!s.__absSessions).length;
  el.textContent = cnt;
}

let _absCat = 'none', _absGender = 'Putra', _absAge = 'all', _absSchool = 'all';

function renderAbsCatBar(){
  const role=sessionStorage.getItem('mo_role')||'admin';
  const myTim=sessionStorage.getItem('mo_tim')||'';
  const scoped=(role==='pelatih'&&myTim);
  renderCatFilterBar({
    containerId:'abs-cat-bar',
    cat:_absCat, gender:_absGender, age:_absAge, school:_absSchool,
    includePlaceholderCat:!scoped, includeAllCat:false, includeAllGender:false, showGradeFilter:true,
    scopedTeam:scoped,
    onCatChange:'onAbsCatChange', onGenderChange:'onAbsGenderChange', onAgeChange:'onAbsAgeChange', onSchoolChange:'onAbsSchoolChange'
  });
}
window.onAbsCatChange=function(v){
  _absCat=v; _absAge='all'; _absSchool='all';
  if(v==='none'){ absTeamFilter='none'; renderAbsCatBar(); renderAbsensiTable(); return; }
  const tObj=TEAMS.find(t=>t.team===_absCat&&t.gender===_absGender);
  if(tObj) setAbsTeam(tObj.key);
  else renderAbsCatBar();
};
window.onAbsGenderChange=function(g){
  _absGender=g;
  const tObj=TEAMS.find(t=>t.team===_absCat&&t.gender===_absGender);
  if(tObj) setAbsTeam(tObj.key);
  else renderAbsCatBar();
};
window.onAbsAgeChange=function(a){
  _absAge=a;
  renderAbsensiTable();
};
window.onAbsSchoolChange=function(s){
  _absSchool=s||'all';
  renderAbsCatBar();
  renderAbsensiTable();
};

function setAbsTeam(team, btn){
  absTeamFilter = team;
  _absPickTeam  = team; // form tambah sesi ikut tab aktif
  const tObj = TEAMS.find(t=>t.key===team);
  if(tObj){ _absCat=tObj.team; _absGender=tObj.gender; }
  renderAbsCatBar();
  // Update label di form
  const lbl = document.getElementById('abs-active-team-label');
  if(lbl) lbl.textContent = TEAM_LABEL[team]||'';
  // Reset kalender supaya tidak salah bulan (hanya chips di form Add Session)
  _absPickMonth = '';
  document.querySelectorAll('.abs-month-chip:not([data-tm])').forEach(b=>b.classList.remove('active'));
  const calWrap = document.getElementById('abs-cal-wrap');
  if(calWrap) calWrap.style.display = 'none';
  updateAbsSessionCount();
  renderAbsensiTable();
}

// Filter bulan untuk tabel attendance
function setAbsTableMonth(month, btn){
  absTableMonth = month;
  document.querySelectorAll('[data-tm]').forEach(b=>b.classList.toggle('active', b.dataset.tm===month));
  renderAbsensiTable();
}

// Kembalikan sesi yang sudah difilter per bulan (untuk tabel)
function sessionsForTeamFiltered(team){
  const all = sessionsForTeam(team);
  if(absTableMonth === 'all') return all;
  return all.filter(s => s.month === absTableMonth);
}

// Calendar picker state
let _absPickMonth = '';
let _absPickDate  = 0;
let _absPickTeam  = 'SMA-Putra'; // tim yang sedang dipilih di form tambah sesi
const HARI_ID = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

// Warna aksen & label per tim (ambil dari TEAMS)
const TEAM_COLOR = Object.fromEntries(TEAMS.map(t => [t.key, t.rgba]));
const TEAM_LABEL = Object.fromEntries(TEAMS.map(t => [t.key, `${t.icon} ${t.label}`]));

function playerTeamKey(p){
  return teamKeyOf(p);
}

function sessionsForTeam(team){
  // Sesi yang relevan untuk tim ini
  // Data lama (tanpa field team) dianggap 'legacy' → masuk semua tim (backward compat)
  return absSessions.filter(s=>!s.__absSessions && (!s.team || s.team===team));
}

function changeAbsYear(delta){
  _absCalYear += delta;
  const lbl = document.getElementById('abs-year-label');
  if(lbl) lbl.textContent = _absCalYear;
  if(_absPickMonth){
    document.getElementById('abs-cal-month-label').textContent = _absPickMonth + ' ' + _absCalYear;
    renderAbsCal(_absPickMonth);
  }
  _absPickDate = 0;
}

function initAbsYearLabel(){
  const lbl = document.getElementById('abs-year-label');
  if(lbl) lbl.textContent = _absCalYear;
  const tlbl = document.getElementById('abs-active-team-label');
  if(tlbl) tlbl.textContent = TEAM_LABEL[_absPickTeam]||'';
}
// Month → year mapping for calendar (season spans 2 academic years)
// Months Jul-Dec = 2025, Jan-Jun = 2026 (adjust as needed)
const MONTH_NUM = {January:1,February:2,March:3,April:4,May:5,June:6,July:7,August:8,September:9,October:10,November:11,December:12};
// Tahun kalender absensi — diubah via year picker di UI
let _absCalYear = new Date().getFullYear();
function getMonthYear(month){ return _absCalYear; }

function selectAbsMonth(month, btn){
  _absPickMonth = month;
  _absPickDate  = 0;
  // Hanya hapus active dari chip Add Session (yang TIDAK punya data-tm)
  document.querySelectorAll('.abs-month-chip:not([data-tm])').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  const wrap = document.getElementById('abs-cal-wrap');
  wrap.style.display = 'flex';
  document.getElementById('abs-cal-month-label').textContent = month + ' ' + _absCalYear;
  renderAbsCal(month);
}

function renderAbsCal(month){
  const grid = document.getElementById('abs-cal-grid');
  const mn = MONTH_NUM[month];
  const yr = getMonthYear(month);
  const daysInMonth = new Date(yr, mn, 0).getDate();
  const firstDow = new Date(yr, mn-1, 1).getDay(); // 0=Sun

  // Sesi aktif = milik tim yang dipilih, bulan+tahun sesuai
  const teamSess = sessionsForTeam(_absPickTeam);
  const existingDates = new Set(teamSess.filter(s=>s.month===month && (!s.year||s.year===yr)).map(s=>s.date));

  const accentOpen = TEAM_COLOR[_absPickTeam]||'rgba(245,197,24,';

  let html = '';
  ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(d=>{
    html += `<div class="abs-cal-dow">${d}</div>`;
  });
  for(let i=0;i<firstDow;i++) html += `<div class="abs-cal-empty"></div>`;
  for(let d=1;d<=daysInMonth;d++){
    const hasSess = existingDates.has(d);
    const dow = new Date(yr, mn-1, d).getDay();
    const isWeekend = dow===0||dow===6;
    html += `<button class="abs-cal-day${hasSess?' has-session':''}${isWeekend?' weekend':''}"
      title="${HARI_ID[dow]}, ${d} ${month} ${yr} · ${TEAM_LABEL[_absPickTeam]}${hasSess?' · click to remove':' · click to add'}"
      onclick="toggleAbsDate(${d})">${d}</button>`;
  }
  grid.innerHTML = html;
}

function toggleAbsDate(date){
  if(!_absPickMonth) return;
  const month = _absPickMonth;
  const team  = _absPickTeam;
  const yr = getMonthYear(month);
  const mn = MONTH_NUM[month];
  const dow = new Date(yr, mn-1, date).getDay();
  const dayName = HARI_ID[dow];

  // Cek sesi yang sama tim + bulan + tanggal + tahun
  const existing = absSessions.find(s=>
    s.month===month && s.date===date && (!s.year||s.year===yr) &&
    (!s.team || s.team===team)
  );

  if(existing){
    absSessions = absSessions.filter(s=>s.id!==existing.id);
    players.forEach(p=>{if(p.attendance) delete p.attendance[existing.id]});
    updateAbsSessionCount();
    syncAttFromAbsensi();
    saveAbsSessions();
    renderAbsensiTable();
    renderAbsCal(month);
    showToast(`Session ${TEAM_LABEL[team]} · ${dayName} ${date} ${month} removed`,'err');
  } else {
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
    updateAbsSessionCount();
    saveAbsSessions();
    renderAbsensiTable();
    renderAbsCal(month);
    showToast(`✓ ${TEAM_LABEL[team]} · ${dayName}, ${date} ${month} ${yr}`);
  }
}

// Legacy: kept for backward compat
function addAbsSession(){}

function deleteAbsSession(sessionId){
  if(!confirm('Delete this session? All attendance data for this session will be lost.')) return;
  absSessions = absSessions.filter(s=>s.id!==sessionId);
  players.forEach(p=>{if(p.attendance) delete p.attendance[sessionId]});
  updateAbsSessionCount();
  syncAttFromAbsensi();
  saveAbsSessions();
  renderAbsensiTable();
  if(_absPickMonth) renderAbsCal(_absPickMonth);
  showToast('Session deleted');
}

function setAbsCell(playerId, sessionId, val){
  const p = players.find(x=>x.id===playerId);
  if(!p) return;
  if(!p.attendance) p.attendance={};
  p.attendance[sessionId] = val;
  // Update dropdown color class
  const sel = document.getElementById(`acell-${playerId}-${sessionId}`);
  if(sel){
    sel.className = `abs-sel-cell${val?' val-'+val:''}`;
  }
  // Update summary col
  updateAbsSummaryRow(p);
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
}

function updateAbsSummaryRow(p){
  const sumEl = document.getElementById(`asum-${p.id}`);
  if(!sumEl) return;
  const teamSessions = sessionsForTeam(playerTeamKey(p));
  if(!teamSessions.length){sumEl.innerHTML='—';return}
  const {pct, H, S, I, A} = absStats(p);
  const cls = pct>=85?'abs-pct-hi':pct>=70?'abs-pct-md':'abs-pct-lo';
  sumEl.innerHTML=`<span class="abs-summary-col ${cls}">${pct}%</span><div style="font-size:.55rem;color:#EAD7CE;margin-top:1px">${H}H·${S}S·${I}I·${A}A</div>`;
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

function getAbsFilteredPlayers(){
  return players.filter(p => {
    if(p.__absSessions) return false; // skip sentinel
    if(!matchSchool(p, _absSchool)) return false;
    if(_absCat === 'none' || absTeamFilter === 'none') return (_absSchool !== 'all' || _absAge !== 'all') && matchGradeFilter(p.kelas, _absAge);
    if(absTeamFilter === 'all') return matchGradeFilter(p.kelas, _absAge);
    if(playerTeamKey(p) !== absTeamFilter) return false;
    if(!matchGradeFilter(p.kelas, _absAge)) return false;
    return true;
  });
}

function renderAbsensiTable(){
  renderAbsCatBar();
  ensureAttendance();
  const thead = document.getElementById('abs-thead');
  const tbody = document.getElementById('abs-tbody');
  if(!thead || !tbody) return;
  var role = sessionStorage.getItem("mo_role") || "admin";
  var isPelatih = (role === "pelatih");
  var isReadOnly = (role !== "admin" && role !== "pelatih");

  if(!isPelatih && _absCat === 'none' && _absSchool === 'all' && _absAge === 'all'){
    thead.innerHTML = '';
    tbody.innerHTML = `<tr><td colspan="100" style="padding:36px;text-align:center;color:#D8B8BD;font-size:.85rem">Please select a Level or Tim filter above to view attendance.</td></tr>`;
    return;
  }

  if(absTeamFilter === 'all'){
    // Mode "Semua": tampilkan 3 blok tim masing-masing dengan sesinya sendiri
    thead.innerHTML = '';
    let tbHTML = '';
    const groups = TEAMS.map(t => ({key: t.key, label: `${t.icon} ${t.label}`, color: t.color}));
    groups.forEach(g=>{
      // sessions = kolom tabel (filter bulan), allSessions = untuk summary keseluruhan
      const sessions    = sessionsForTeamFiltered(g.key);
      const allSessions = sessionsForTeam(g.key);
      const gPlayers = players.filter(p=>!p.__absSessions && playerTeamKey(p)===g.key);
      const monthLabel = absTableMonth === 'all' ? '' : ` — ${absTableMonth}`;
      // Group header row
      tbHTML += `<tr><td colspan="100" style="padding:10px 12px 6px;background:#1B070B">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <span style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:.9rem;letter-spacing:.12em;text-transform:uppercase;color:${g.color}">${g.label}${monthLabel}</span>
          <span style="font-size:.6rem;color:#EAD7CE">${sessions.length} sessions · ${gPlayers.length} players</span>
        </div>
      </td></tr>`;
      // Sub-header: tanggal sesi
      if(sessions.length){
        tbHTML += `<tr style="background:#120407">
          <th class="abs-th-name" style="position:sticky;left:0;background:#120407;text-align:left;padding:5px 12px;font-size:.59rem;color:#EAD7CE;text-transform:uppercase;letter-spacing:.1em">Player</th>`;
        sessions.forEach(s=>{
          tbHTML += `<th style="min-width:52px;max-width:65px;padding:4px 3px;text-align:center">
            <div style="font-size:.63rem;color:#E8B800;font-weight:800">${s.date}</div>
            <div style="font-size:.53rem;color:#EAD7CE">${s.month.slice(0,3)}</div>
            <div style="font-size:.5rem;color:#EAD7CE">${s.day.slice(0,3)}</div>
            ${role === 'admin' ? `<button class="abs-del-btn" style="margin-top:2px" onclick="deleteAbsSession('${s.id}')">✕</button>` : ''}
          </th>`;
        });
        tbHTML += `<th style="min-width:70px;text-align:center;font-size:.59rem;color:#EAD7CE;text-transform:uppercase;letter-spacing:.08em">Summary${absTableMonth!=='all'?' (bulan ini)':' (total)'}</th></tr>`;
      } else {
        tbHTML += `<tr><td colspan="100" style="padding:8px 16px;color:#D8B8BD;font-size:.72rem;font-style:italic">Tidak ada sesi untuk bulan ${absTableMonth}.</td></tr>`;
      }
      // Player rows
      if(!gPlayers.length){
        tbHTML += `<tr><td colspan="100" style="padding:12px 16px;color:#D8B8BD;font-size:.75rem">Belum ada pemain ${g.label}.</td></tr>`;
      } else if(sessions.length) {
        gPlayers.forEach(p=>{
          // Summary: jika filter bulan aktif, hitung per bulan itu; jika 'all', hitung total
          const statsSource = absTableMonth==='all' ? allSessions : sessions;
          let pH=0, pS=0, pI=0, pA=0;
          statsSource.forEach(s=>{const v=(p.attendance||{})[s.id]||'';if(v==='H')pH++;else if(v==='S')pS++;else if(v==='I')pI++;else if(v==='A')pA++;});
          const pPct = statsSource.length ? Math.round((pH/statsSource.length)*100) : 0;
          const cls = pPct>=85?'abs-pct-hi':pPct>=70?'abs-pct-md':'abs-pct-lo';
          tbHTML += `<tr class="abs-tr">
            <td class="abs-td-name">
              <div style="font-weight:600;font-size:.78rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:130px">${escHtml(p.nama)}</div>
              <div style="font-size:.57rem;color:#EAD7CE">${escHtml(p.kelas)}</div>
            </td>`;
          sessions.forEach(s=>{
            const val = (p.attendance||{})[s.id] || '';
            if(isReadOnly){
              tbHTML += `<td style="padding:4px 3px;text-align:center">${val ? `<div class="abs-ro-badge abs-ro-${val}">${val}</div>` : '<span class="abs-ro-empty">—</span>'}</td>`;
            } else {
              const valCls = val ? ' val-'+val : '';
              tbHTML += `<td style="padding:4px 3px;text-align:center">
                <select id="acell-${p.id}-${s.id}" class="abs-sel-cell${valCls}" onchange="setAbsCell('${p.id}','${s.id}',this.value)">
                  <option value="" ${!val?'selected':''}>—</option>
                  <option value="H" ${val==='H'?'selected':''}>✓ H</option>
                  <option value="S" ${val==='S'?'selected':''}>S</option>
                  <option value="I" ${val==='I'?'selected':''}>I</option>
                  <option value="A" ${val==='A'?'selected':''}>✕ A</option>
                </select>
              </td>`;
            }
          });
          tbHTML += `<td id="asum-${p.id}" style="text-align:center;padding:4px 6px"><span class="abs-summary-col ${cls}">${pPct}%</span><div style="font-size:.53rem;color:#EAD7CE;margin-top:1px">${pH}H·${pS}S·${pI}I·${pA}A</div></td></tr>`;
        });
      }
      // Spacer between groups
      tbHTML += `<tr><td colspan="100" style="height:10px;background:#1B070B"></td></tr>`;
    });
    thead.innerHTML = '';
    tbody.innerHTML = tbHTML;

  } else {
    // Mode single team
    const sessions    = sessionsForTeamFiltered(absTeamFilter); // kolom tabel (filter bulan)
    const allSessions = sessionsForTeam(absTeamFilter);          // untuk summary
    const filteredPlayers = getAbsFilteredPlayers();

    const monthLabel = absTableMonth === 'all' ? '' : ` — ${absTableMonth}`;
    let thHTML = `<tr>
      <th class="abs-th-name">Player</th>`;
    sessions.forEach(s=>{
      thHTML += `<th style="min-width:52px;max-width:65px">
        <div style="font-size:.65rem;color:#E8B800;font-weight:800">${s.date}</div>
        <div style="font-size:.55rem;color:#EAD7CE">${s.month.slice(0,3)}</div>
        <div style="font-size:.52rem;color:#EAD7CE">${s.day.slice(0,3)}</div>
        ${role === 'admin' ? `<button class="abs-del-btn" style="margin-top:3px" onclick="deleteAbsSession('${s.id}')">✕</button>` : ''}
      </th>`;
    });
    thHTML += `<th style="min-width:70px">Summary${absTableMonth!=='all'?' (bulan ini)':' (total)'}</th></tr>`;
    thead.innerHTML = thHTML;

    if(!filteredPlayers.length){
      tbody.innerHTML=`<tr><td colspan="${sessions.length+2}" style="text-align:center;padding:36px;color:#D8B8BD;font-size:.85rem">Belum ada pemain untuk tim ini.</td></tr>`;
      return;
    }
    if(!sessions.length){
      tbody.innerHTML=`<tr><td colspan="3" style="text-align:center;padding:36px;color:#D8B8BD;font-size:.85rem">Tidak ada sesi untuk bulan ${absTableMonth}.</td></tr>`;
      return;
    }
    let tbHTML = '';
    filteredPlayers.forEach(p=>{
      // Summary: jika filter bulan aktif, hitung per bulan itu; jika 'all', hitung total
      const statsSource = absTableMonth==='all' ? allSessions : sessions;
      let pH=0, pS=0, pI=0, pA=0;
      statsSource.forEach(s=>{const v=(p.attendance||{})[s.id]||'';if(v==='H')pH++;else if(v==='S')pS++;else if(v==='I')pI++;else if(v==='A')pA++;});
      const pPct = statsSource.length ? Math.round((pH/statsSource.length)*100) : 0;
      const cls = pPct>=85?'abs-pct-hi':pPct>=70?'abs-pct-md':'abs-pct-lo';
      tbHTML += `<tr class="abs-tr">
        <td class="abs-td-name">
          <div style="font-weight:600;font-size:.78rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:130px">${escHtml(p.nama)}</div>
          <div style="font-size:.57rem;color:#EAD7CE;white-space:nowrap">${escHtml(p.kelas)} · ${p.team} ${p.gender}</div>
        </td>`;
      sessions.forEach(s=>{
        const val = (p.attendance||{})[s.id] || '';
        if(isReadOnly){
          tbHTML += `<td style="padding:4px 3px;text-align:center">${val ? `<div class="abs-ro-badge abs-ro-${val}">${val}</div>` : '<span class="abs-ro-empty">—</span>'}</td>`;
        } else {
          const valCls = val ? ' val-'+val : '';
          tbHTML += `<td style="padding:4px 3px;text-align:center">
            <select id="acell-${p.id}-${s.id}" class="abs-sel-cell${valCls}" onchange="setAbsCell('${p.id}','${s.id}',this.value)">
              <option value="" ${!val?'selected':''}>—</option>
              <option value="H" ${val==='H'?'selected':''}>✓ Present</option>
              <option value="S" ${val==='S'?'selected':''}>S Sick</option>
              <option value="I" ${val==='I'?'selected':''}>I Excused</option>
              <option value="A" ${val==='A'?'selected':''}>✕ Absent</option>
            </select>
          </td>`;
        }
      });
      tbHTML += `<td id="asum-${p.id}" style="text-align:center">
        <span class="abs-summary-col ${cls}">${pPct}%</span><div style="font-size:.55rem;color:#EAD7CE;margin-top:1px">${pH}H·${pS}S·${pI}I·${pA}A</div>
      </td></tr>`;
    });
    tbody.innerHTML = tbHTML;
  }
}

function exportAbsensiCSV(){
  const filtered = getAbsFilteredPlayers();
  if(!filtered.length){showToast('Belum ada pemain','err');return}

  // Kumpulkan semua sesi unik yang relevan
  const teamsNeeded = absTeamFilter==='all'
    ? TEAMS.map(t => t.key)
    : [absTeamFilter];

  const rows = [];
  teamsNeeded.forEach(team=>{
    const sessions = sessionsForTeam(team);
    const gPlayers = absTeamFilter==='all'
      ? players.filter(p=>!p.__absSessions && playerTeamKey(p)===team)
      : filtered;
    if(!gPlayers.length && !sessions.length) return;

    // Header baris tim
    rows.push([TEAM_LABEL[team]]);
    rows.push(['Name','Grade','Team','Gender','Summary %','Present','Sick','Excused','Absent',
      ...sessions.map(s=>`${s.day} ${s.date} ${s.month}${s.year?' '+s.year:''}`)]);
    gPlayers.forEach(p=>{
      const {pct,H,S,I,A} = absStats(p);
      const cells = sessions.map(s=>{const v=(p.attendance||{})[s.id]||'';return v?ABS_LABELS[v]:''});
      rows.push([p.nama,p.kelas,p.team,p.gender,pct+'%',H,S,I,A,...cells]);
    });
    rows.push([]); // spacer
  });

  if(!rows.length){showToast('Belum ada data absensi','err');return}
  const csv = rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href=url; a.download='attendance_olifant_'+new Date().toISOString().slice(0,10)+'.csv'; a.click();
  URL.revokeObjectURL(url);
  showToast('Attendance CSV exported ✓');
}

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

