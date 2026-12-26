function applyChartDefaults() {
  if (typeof Chart === 'undefined' || !Chart.defaults) return;
  Chart.defaults.color = '#D4B4B9';
  Chart.defaults.font.family = "'Barlow Condensed',sans-serif";
}
if (typeof Chart !== 'undefined') {
  applyChartDefaults();
} else if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', applyChartDefaults, { once: true });
}

// ════════════ DATA ════════════
const LS_KEY='mighty_olifant_players';
let players=[], curId=null, curMonth=null, teamFilter='all';
const cardCharts={};
let kelasFilter='all';
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const TEAMS=[
  {key:'SMA-Putra',  team:'SMA',  gender:'Putra', label:'Senior Boys',  short:'SM', color:'#3B82F6', rgba:'rgba(59,130,246,',  tab:'sma-m',  radar:'radar-sma-m',  icon:'', pill:'pill-sma'},
  {key:'SMA-Putri',  team:'SMA',  gender:'Putri', label:'Senior Girls', short:'SF', color:'#B82538', rgba:'rgba(184,37,56,',   tab:'sma-f',  radar:'radar-sma-f',  icon:'', pill:'pill-sma'},
  {key:'SMP',        team:'SMP',  gender:'Putra', label:'Junior Boys',  short:'JM', color:'#8B5CF6', rgba:'rgba(139,92,246,',  tab:'smp-m',  radar:'radar-smp-m',  icon:'', pill:'pill-smp'},
  {key:'SMP-Putri',  team:'SMP',  gender:'Putri', label:'Junior Girls', short:'JF', color:'#EC4899', rgba:'rgba(236,72,153,',  tab:'smp-f',  radar:'radar-smp-f',  icon:'', pill:'pill-smp'},
  {key:'UNIV-Putra', team:'UNIV', gender:'Putra', label:'Univ Boys',    short:'UM', color:'#06B6D4', rgba:'rgba(6,182,212,',   tab:'univ-m', radar:'radar-univ-m', icon:'', pill:'pill-sma'},
  {key:'UNIV-Putri', team:'UNIV', gender:'Putri', label:'Univ Girls',   short:'UF', color:'#F59E0B', rgba:'rgba(245,158,11,',  tab:'univ-f', radar:'radar-univ-f', icon:'', pill:'pill-sma'},
  {key:'KU-Putra',      team:'KU',      gender:'Putra', label:'Club Boys',     short:'KM', color:'#10B981', rgba:'rgba(16,185,129,',  tab:'ku-m',      radar:'radar-ku-m',      icon:'', pill:'pill-smp'},
  {key:'KU-Putri',      team:'KU',      gender:'Putri', label:'Club Girls',    short:'KF', color:'#F43F5E', rgba:'rgba(244,63,94,',   tab:'ku-f',      radar:'radar-ku-f',      icon:'', pill:'pill-smp'},
  {key:'ACADEMY-Putra', team:'ACADEMY', gender:'Putra', label:'Academy Boys',  short:'AM', color:'#F5C518', rgba:'rgba(245,197,24,',  tab:'academy-m', radar:'radar-academy-m', icon:'', pill:'pill-sma'},
  {key:'ACADEMY-Putri', team:'ACADEMY', gender:'Putri', label:'Academy Girls', short:'AF', color:'#FB923C', rgba:'rgba(251,146,60,',  tab:'academy-f', radar:'radar-academy-f', icon:'', pill:'pill-sma'},
  {key:'ACADEMY-Mix',   team:'ACADEMY', gender:'Mix',   label:'Academy Mix',   short:'AX', color:'#A78BFA', rgba:'rgba(167,139,250,', tab:'academy-x', radar:'radar-academy-x', icon:'', pill:'pill-sma'},
];
const KU_AGES=['U8','U9','U10','U11','U12','U13','U14','U15','U16','U17','U18'];
const KELAS_SMA=['XII','XI','X'];
const KELAS_SMP=['IX','VIII','VII'];
const KELAS_ALL=[...KELAS_SMA,...KELAS_SMP];
const SEMESTERS=['Sem 1','Sem 2','Sem 3','Sem 4','Sem 5','Sem 6','Sem 7','Sem 8'];
const CAT_OPTIONS=[
  {val:'SMA',     label:'Senior High School'},
  {val:'SMP',     label:'Junior High School'},
  {val:'UNIV',    label:'University'},
  {val:'KU',      label:'Club'},
  {val:'ACADEMY', label:'Academy'},
];
function matchAgeGrade(kelas, age){
  if(!age || age==='all') return true;
  const k=String(kelas||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const num=age.replace(/[^0-9]/g,'');
  return k===age || k==='KU'+num || k.includes('U'+num) || k===num;
}
function normalizeGradeLabel(kelas){
  const raw=String(kelas||'').trim();
  const k=raw.toUpperCase();
  if(k.includes('XII')) return 'XII';
  if(k.includes('XI')) return 'XI';
  if(k.includes('IX')) return 'IX';
  if(k.includes('VIII')) return 'VIII';
  if(k.includes('VII')) return 'VII';
  if(k==='X' || /^X(\s|$|[^I])/.test(k)) return 'X';
  return raw;
}
function matchGradeFilter(kelas, target){
  if(!target || target==='all') return true;
  if(KU_AGES.includes(target)) return matchAgeGrade(kelas, target);
  const raw=String(kelas||'').trim().toLowerCase();
  const tgt=String(target).trim().toLowerCase();
  if(raw===tgt) return true;
  return normalizeGradeLabel(kelas).toLowerCase()===tgt;
}
function getGradeOptionsForCat(cat){
  if(cat==='SMA') return KELAS_SMA;
  if(cat==='SMP') return KELAS_SMP;
  if(cat==='SEKOLAH') return KELAS_ALL;
  if(cat==='UNIV') return SEMESTERS;
  if(cat==='KU') return KU_AGES;
  if(cat==='ACADEMY'){
    if(typeof players==='undefined'||!Array.isArray(players)) return [];
    const set=new Set();
    players.forEach(p=>{
      if(p.__absSessions||p.team!=='ACADEMY') return;
      const g=(p.group_label||p.kelas||'').trim();
      if(g) set.add(g);
    });
    return [...set].sort((a,b)=>a.localeCompare(b));
  }
  return [...KELAS_SMA,...KELAS_SMP,...SEMESTERS,...KU_AGES];
}
function getGradeAllLabel(cat){
  if(cat==='KU') return 'All Ages (U8–U18)';
  if(cat==='ACADEMY') return 'All Groups';
  if(cat==='UNIV') return 'All Semesters';
  if(cat==='SMA'||cat==='SMP'||cat==='SEKOLAH') return 'All Grades';
  return 'All Grade / Sem';
}
function renderSeasonYearSelect(extraClass=''){
  if(typeof allSeasons==='undefined'||!Array.isArray(allSeasons)||!allSeasons.length) return '';
  return `<select class="cat-age-sel season-year-sel ${extraClass}" onchange="switchSeason(this.value)" title="Filter Tahun / Season">`
    + allSeasons.map(s=>`<option value="${s.id}" ${s.id===currentSeasonId?'selected':''}>${escHtml(s.year||s.name)}</option>`).join('')
    + `</select>`;
}
function getSchoolList(catFilter, genderFilter){
  const set = new Set();
  players.forEach(p => {
    if(p.__absSessions) return;
    if(catFilter && catFilter !== 'all' && catFilter !== 'none'){
      if(catFilter === 'SEKOLAH'){ if(p.team !== 'SMA' && p.team !== 'SMP') return; }
      else if(p.team !== catFilter) return;
    }
    if(genderFilter && genderFilter !== 'all' && p.gender !== genderFilter) return;
    const sn = (p.school_name || '').trim();
    if(sn) set.add(sn);
  });
  return [...set].sort((a,b) => a.localeCompare(b));
}
function matchSchool(p, schoolVal){
  if(!schoolVal || schoolVal === 'all') return true;
  return (p.school_name || '').trim().toLowerCase() === schoolVal.trim().toLowerCase();
}
function getRoleFilterScope(catFilter, schoolFilter){
  const role = typeof sessionStorage !== 'undefined' ? (sessionStorage.getItem('mo_role') || '') : '';
  const split = v => String(v || '').split(',').map(s => s.trim()).filter(Boolean);
  if(role === 'pelatih'){
    const teams = split(sessionStorage.getItem('mo_tim'));
    const schools = split(sessionStorage.getItem('mo_sekolah'));
    const clubs = split(sessionStorage.getItem('mo_club'));
    const kuAges = split(sessionStorage.getItem('mo_ku_age'));
    let sIdx = 0, cIdx = 0, kIdx = 0;
    const entries = teams.map(t => {
      const parts = t.split('-');
      const level = (parts[0] || '').toUpperCase();
      const gender = parts[1] || (level === 'ACADEMY' ? 'Mix' : 'Putra');
      const isKu = level === 'KU';
      const org = isKu ? (clubs[cIdx++] || schools[sIdx++] || '') : (schools[sIdx++] || clubs[cIdx++] || '');
      const kuAge = isKu ? (kuAges[kIdx++] || 'all') : 'all';
      return { level, gender, org, kuAge };
    });
    if(!entries.length && (schools.length || clubs.length)){
      [...schools, ...clubs].forEach(org => entries.push({ level: '', gender: '', org, kuAge: 'all' }));
    }
    const norm = s => String(s || '').trim().toLowerCase();
    const matchCat = e => !catFilter || catFilter === 'all' || catFilter === 'none' || !e.level || e.level === catFilter;
    const matchSch = e => !schoolFilter || schoolFilter === 'all' || !e.org || norm(e.org) === norm(schoolFilter);
    const catEntries = entries.filter(matchCat);
    const activeEntries = catEntries.filter(matchSch);
    const allowedLevels = [...new Set(entries.map(e => e.level).filter(Boolean))];
    const allowedOrgs = [...new Set(catEntries.map(e => e.org).filter(Boolean))];
    const allowedGenders = [...new Set(activeEntries.map(e => e.gender).filter(Boolean))];
    const getGrades = cat => {
      if(cat === 'KU'){
        const kuList = activeEntries.filter(e => e.level === 'KU').map(e => e.kuAge).filter(Boolean);
        if(kuList.length && !kuList.some(k => k.toLowerCase() === 'all')){
          return [...new Set(kuList)];
        }
        return KU_AGES;
      }
      if(cat === 'SMA' || cat === 'SMP' || cat === 'UNIV' || cat === 'ACADEMY') return getGradeOptionsForCat(cat);
      const all = [];
      (allowedLevels.length ? allowedLevels : ['SMA']).forEach(lv => {
        if(!lv || lv === cat) return;
        getGrades(lv).forEach(g => { if(!all.includes(g)) all.push(g); });
      });
      return all;
    };
    return { isScoped: true, role, entries, allowedLevels, allowedOrgs, allowedGenders, getGrades };
  }
  if(role === 'guru'){
    const mySchool = (sessionStorage.getItem('mo_sekolah') || '').trim();
    const myPlayers = (typeof players !== 'undefined' && Array.isArray(players))
      ? players.filter(p => !p.__absSessions && (!mySchool || matchSchool(p, mySchool)))
      : [];
    const allowedOrgs = mySchool ? [mySchool] : getSchoolList(catFilter, 'all');
    const allowedLevels = [...new Set(myPlayers.map(p => p.team).filter(Boolean))];
    const catPlayers = (!catFilter || catFilter === 'all' || catFilter === 'none')
      ? myPlayers
      : myPlayers.filter(p => p.team === catFilter);
    const allowedGenders = [...new Set(catPlayers.map(p => p.gender).filter(Boolean))];
    const getGrades = cat => {
      if(cat && cat !== 'all' && cat !== 'none') return getGradeOptionsForCat(cat);
      const lvs = allowedLevels.length ? allowedLevels : ['SMA', 'SMP'];
      const all = [];
      lvs.forEach(lv => { getGradeOptionsForCat(lv).forEach(g => { if(!all.includes(g)) all.push(g); }); });
      return all;
    };
    return { isScoped: true, role, entries: [], allowedLevels, allowedOrgs, allowedGenders, getGrades };
  }
  return { isScoped: false, role, entries: [], allowedLevels: [], allowedOrgs: [], allowedGenders: [], getGrades: getGradeOptionsForCat };
}

function renderCatFilterBar(opts){
  const el=document.getElementById(opts.containerId);
  if(!el) return;
  const {cat, gender, age='all', school='all', includeAllCat, includePlaceholderCat, includeAllGender, showGradeFilter=true, scopedTeam, onSchoolChange, onAgeChange, extraSchools=[]} = opts;

  const roleScope = getRoleFilterScope(cat, school);
  const scopedTeams = scopedTeam
    ? String(scopedTeam).split(',').map(s => s.trim()).filter(Boolean)
    : [];
  const isMultiScoped = roleScope.isScoped
    ? roleScope.allowedLevels.length > 1
    : scopedTeams.length > 1;
  const scopedLevels = roleScope.isScoped && roleScope.allowedLevels.length
    ? roleScope.allowedLevels
    : [...new Set(scopedTeams.map(t => t.toUpperCase().split('-')[0]).filter(Boolean))];

  let html = '';
  html += renderSeasonYearSelect();

  if(!roleScope.isScoped ? (!scopedTeam || isMultiScoped) : isMultiScoped){
    const allowedCats = (isMultiScoped && scopedLevels.length)
      ? CAT_OPTIONS.filter(c => scopedLevels.includes(c.val))
      : CAT_OPTIONS;
    html += `<select class="cat-sel" onchange="${opts.onCatChange}(this.value)">`;
    if(includePlaceholderCat && !isMultiScoped && !roleScope.isScoped) html += `<option value="none" ${cat==='none'?'selected':''}>Select Level</option>`;
    if(includeAllCat || isMultiScoped) html += `<option value="all" ${cat==='all'?'selected':''}>All Levels</option>`;
    allowedCats.forEach(c => {
      html += `<option value="${c.val}" ${cat===c.val?'selected':''}>${c.label}</option>`;
    });
    html += `</select>`;
  }

  if(onSchoolChange){
    const schools = roleScope.isScoped && roleScope.allowedOrgs.length
      ? roleScope.allowedOrgs
      : [...new Set([...getSchoolList(cat, gender), ...extraSchools])].sort((a,b)=>a.localeCompare(b));
    if(!scopedTeam || schools.length > 0){
      html += `<select class="cat-age-sel" style="border-color:rgba(245,197,24,0.35);color:#FAF0E6" onchange="${onSchoolChange}(this.value)">`;
      if(!roleScope.isScoped || schools.length > 1){
        html += `<option value="all" ${school==='all'?'selected':''}>All Teams</option>`;
      }
      schools.forEach(s => {
        html += `<option value="${escHtml(s)}" ${school===s?'selected':''}>${escHtml(s)}</option>`;
      });
      html += `</select>`;
    }
  }

  if(showGradeFilter && onAgeChange){
    const grades = roleScope.isScoped ? roleScope.getGrades(cat) : getGradeOptionsForCat(cat);
    html += `<select class="cat-age-sel" onchange="${onAgeChange}(this.value)">`;
    html += `<option value="all" ${age==='all'?'selected':''}>${getGradeAllLabel(cat)}</option>`;
    grades.forEach(g => {
      html += `<option value="${escHtml(g)}" ${age===g?'selected':''}>${escHtml(g)}</option>`;
    });
    html += `</select>`;
  }

  if(roleScope.isScoped){
    if(roleScope.allowedGenders.length > 1){
      html += `<div class="cat-sub-group">`;
      if(includeAllGender){
        html += `<button class="cat-sub-btn ${gender==='all'?'active':''}" onclick="${opts.onGenderChange}('all')">All</button>`;
      }
      if(roleScope.allowedGenders.includes('Putra')) html += `<button class="cat-sub-btn ${gender==='Putra'?'active':''}" onclick="${opts.onGenderChange}('Putra')">Boys</button>`;
      if(roleScope.allowedGenders.includes('Putri')) html += `<button class="cat-sub-btn ${gender==='Putri'?'active':''}" onclick="${opts.onGenderChange}('Putri')">Girls</button>`;
      if(roleScope.allowedGenders.includes('Mix')) html += `<button class="cat-sub-btn ${gender==='Mix'?'active':''}" onclick="${opts.onGenderChange}('Mix')">Mix</button>`;
      html += `</div>`;
    }
  } else if(cat !== 'all' && cat !== 'none' && !scopedTeam){
    html += `<div class="cat-sub-group">`;
    if(includeAllGender){
      html += `<button class="cat-sub-btn ${gender==='all'?'active':''}" onclick="${opts.onGenderChange}('all')">All</button>`;
    }
    html += `<button class="cat-sub-btn ${gender==='Putra'?'active':''}" onclick="${opts.onGenderChange}('Putra')">Boys</button>`;
    html += `<button class="cat-sub-btn ${gender==='Putri'?'active':''}" onclick="${opts.onGenderChange}('Putri')">Girls</button>`;
    if(cat === 'ACADEMY') html += `<button class="cat-sub-btn ${gender==='Mix'?'active':''}" onclick="${opts.onGenderChange}('Mix')">Mix</button>`;
    html += `</div>`;
  }
  el.innerHTML = html;
}
function teamKeyOf(p){
  const t = TEAMS.find(x => x.team === p.team && x.gender === p.gender);
  return t ? t.key : 'SMP';
}
function pid(){return'p'+Date.now()+Math.random().toString(36).slice(2,5)}
function mid(){return'm'+Date.now()+Math.random().toString(36).slice(2,5)}
function escHtml(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function blankMonth(label,year){return{id:mid(),label,year:year||new Date().getFullYear(),att:'',shoot2:'',shoot2Made:'',shoot2Att:'',shoot3:'',shoot3Made:'',shoot3Att:'',shootFT:'',ftMade:'',ftAtt:'',beep:'',shuttle:'',illinois:'',vo2:'',eff:'',coach:0,hustle:0,iq:0,leadership:0}}

// ── VO2max Calculator (Léger et al. 1988 — 20m MSFT International Standard) ──────────────
// Shuttles per level for standard 20m MSFT protocol
const MSFT_SHUTTLES=[0,7,8,8,9,9,10,10,11,11,11,12,12,13,13,13,14,14,15,15,16,16];
function calcVO2max(level,shuttle){
  const L=+level, S=+shuttle;
  if(!L||isNaN(L)||L<1) return '';
  const total=MSFT_SHUTTLES[Math.min(L,21)]||7;
  const fracLevel = L + Math.max(0,Math.min(S-1,total-1))/total;
  const speedKmh = 8.0 + (0.5 * fracLevel);
  const speedMpm = speedKmh * 1000/60;
  const vo2 = -4.60 + (0.182258*speedMpm) + (0.000193*speedMpm*speedMpm);
  return Math.max(0, vo2).toFixed(1);
}


// ════════════ TOAST ════════════
let _tt;
function showToast(msg, type='ok', duration){
  clearTimeout(_tt);
  const t = document.getElementById('toast');
  t.textContent = msg;
  // Warna berbeda per tipe: error=merah, warn=orange, ok=hijau
  t.style.background = type==='err' ? '#DC2626' : type==='warn' ? '#D97706' : '#16A34A';
  t.style.maxWidth = '380px';
  t.style.textAlign = 'center';
  t.style.lineHeight = '1.4';
  t.style.padding = '10px 20px';
  t.className = 'show';
  // Error pesan lebih lama (4.5 detik), sukses singkat (2.8 detik)
  const dur = duration || (type === 'err' ? 4500 : 2800);
  _tt = setTimeout(() => t.className = '', dur);
}

