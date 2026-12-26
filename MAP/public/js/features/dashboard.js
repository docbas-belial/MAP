// ════════════ DASHBOARD ════════════
let _dashCat = 'none'; // none | all | SEKOLAH | UNIV | KU
let _dashGender = 'all'; // all | Putra | Putri
let _dashKu = 'all'; // all | U12..U18
let _dashSchool = 'all';

function dashMatchKu(kelas, target) {
  if (!target || target === 'all') return true;
  const pk = String(kelas || '').toUpperCase().trim().replace(/^KU-?/, 'U');
  const tg = String(target).toUpperCase().trim().replace(/^KU-?/, 'U');
  return pk === tg || pk === tg.replace(/^U/, '');
}

function getDashGroup(t) {
  let grp = getGroup(t.team, t.gender);
  if (_dashKu !== 'all') {
    grp = grp.filter(p => matchGradeFilter(p.kelas, _dashKu));
  }
  if (_dashSchool !== 'all') {
    grp = grp.filter(p => matchSchool(p, _dashSchool));
  }
  return grp;
}

function dashTeamMatches(t) {
  if (_dashCat === 'SMA' && t.team !== 'SMA') return false;
  if (_dashCat === 'SMP' && t.team !== 'SMP') return false;
  if (_dashCat === 'SEKOLAH' && t.team !== 'SMA' && t.team !== 'SMP') return false;
  if (_dashCat === 'UNIV' && t.team !== 'UNIV') return false;
  if (_dashCat === 'KU' && t.team !== 'KU') return false;
  if (_dashCat === 'ACADEMY' && t.team !== 'ACADEMY') return false;
  if (_dashGender !== 'all' && t.gender !== _dashGender) return false;
  return true;
}

function setDashCat(val) {
  _dashCat = val || 'none';
  _dashKu = 'all';
  if (_dashCat === 'none') _dashGender = 'all';
  _dashSchool = 'all';
  renderDashboard();
}

function setDashGender(g) {
  _dashGender = g || 'all';
  renderDashboard();
}

function setDashKu(ku) {
  _dashKu = ku || 'all';
  renderDashboard();
}

function setDashSchool(s) {
  _dashSchool = s || 'all';
  renderDashboard();
}

// Shim: filter bar kini dirender React (components/dashboard/DashboardView.jsx).
function renderDashCatBar() {
  dashNotify();
}

// ── Shim & helper untuk React (DashboardView.jsx) ───────────────────────────
function dashNotify() {
  if (typeof window.__mapDashboardRefresh === 'function') window.__mapDashboardRefresh();
}

// Rata-rata total yang aman: grup kosong -> '—', nilai non-finite diabaikan.
function dashAvgOf(g) {
  if (!g || !g.length) return '—';
  const sum = g.reduce((a, p) => a + (+(totals(p).total) || 0), 0);
  if (!isFinite(sum)) return '—';
  return (sum / g.length).toFixed(1);
}

function dashMonths() {
  const allMSet = new Set();
  players.filter(p => !p.__absSessions && p.months).forEach(p => p.months.forEach(m => allMSet.add(m.label)));
  return MONTHS.filter(m => allMSet.has(m));
}

function dashLineTeams() {
  const __allTeams = TEAMS
    .filter(t => dashTeamMatches(t))
    .map(t => ({ label: t.label, color: t.color, group: getDashGroup(t), timKey: t.key }))
    .filter(t => t.group.length > 0 || ((_dashCat === 'all' && _dashGender === 'all') && ['SMA-Putra','SMA-Putri','SMP'].includes(t.timKey)) || _dashCat !== 'all');
  var __isPelatihChart = sessionStorage.getItem('mo_role') === 'pelatih';
  var __myTims = String(sessionStorage.getItem('mo_tim') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  var teams = __isPelatihChart && __myTims.length
    ? __allTeams.filter(function (t) {
        return __myTims.some(function (tm) { return t.timKey === tm || (tm === 'SMP-Putra' && t.timKey === 'SMP'); });
      })
    : __allTeams;
  if (!teams.length) teams = __allTeams;
  return teams;
}

// Shim: dipanggil nav.js, sync.js, cards.js, absensi.js.
function renderDashboard() {
  dashNotify();
}

function drawRadar(el, vals, stroke, fill){
  const cvs = typeof el === 'string' ? document.getElementById(el) : el;
  if (!cvs) return;
  const ctx = cvs.getContext('2d');
  if (!ctx) return;
  const W = cvs.width || 200, H = cvs.height || 190;
  const safe = Array.isArray(vals) ? vals : [];
  ctx.clearRect(0,0,W,H);
  const cx=W/2,cy=H/2-2,R=Math.min(cx,cy)-36;
  const labels=['Attend.','Shooting','Physical','Scrim','Rubric'];
  const N=5,angles=labels.map((_,i)=>-Math.PI/2+(2*Math.PI*i/N));
  [.25,.5,.75,1].forEach(r=>{
    ctx.beginPath();
    angles.forEach((a,i)=>{const x=cx+Math.cos(a)*R*r,y=cy+Math.sin(a)*R*r;i===0?ctx.moveTo(x,y):ctx.lineTo(x,y)});
    ctx.closePath();ctx.strokeStyle='rgba(255,255,255,0.06)';ctx.lineWidth=1;ctx.stroke();
  });
  angles.forEach(a=>{ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a)*R,cy+Math.sin(a)*R);ctx.strokeStyle='rgba(255,255,255,0.06)';ctx.lineWidth=1;ctx.stroke()});
  ctx.beginPath();
  angles.forEach((a,i)=>{const v=(+safe[i] || 0),x=cx+Math.cos(a)*R*v,y=cy+Math.sin(a)*R*v;i===0?ctx.moveTo(x,y):ctx.lineTo(x,y)});
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();
  angles.forEach((a,i)=>{
    const v=(+safe[i] || 0),x=cx+Math.cos(a)*R*v,y=cy+Math.sin(a)*R*v;
    ctx.beginPath();ctx.arc(x,y,3.2,0,Math.PI*2);ctx.fillStyle=stroke;ctx.fill();
    const lx=cx+Math.cos(a)*(R+21),ly=cy+Math.sin(a)*(R+21)-2;
    ctx.fillStyle='#EAD7CE';ctx.font='600 9.5px Inter';ctx.textAlign='center';ctx.fillText(labels[i],lx,ly);
    ctx.fillStyle=stroke;ctx.font='700 9.5px Inter';
    ctx.fillText(Math.round(v*100)+'%',lx,ly+11);
  });
}

function drawLineChart(el){
  const cvs = typeof el === 'string' ? document.getElementById(el) : el;
  if (!cvs) return;
  const allM = dashMonths();
  const teams = dashLineTeams();
  const W=cvs.offsetWidth||600,H=180;
  cvs.width=W;cvs.height=H;
  const ctx=cvs.getContext('2d');ctx.clearRect(0,0,W,H);
  if(!allM.length){ctx.fillStyle='#8AABDD';ctx.font='13px Inter';ctx.textAlign='center';ctx.fillText('No data yet',W/2,H/2);return}
  const PAD={top:16,right:16,bottom:32,left:40};
  const cW=W-PAD.left-PAD.right,cH=H-PAD.top-PAD.bottom;
  const series=teams.map(t=>({...t,data:allM.map(m=>monthlyAvg(t.group,m))}));
  const allV=series.flatMap(s=>s.data.filter(v=>v!==null));
  let maxV=allV.length?Math.max(...allV)*1.15:100;
  if(!maxV || !isFinite(maxV)) maxV=100;
  [0,.25,.5,.75,1].forEach(r=>{
    const y=PAD.top+cH*(1-r);
    ctx.beginPath();ctx.moveTo(PAD.left,y);ctx.lineTo(PAD.left+cW,y);
    ctx.strokeStyle='rgba(255,255,255,0.04)';ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle='#8AABDD';ctx.font='600 9px Inter';ctx.textAlign='right';
    ctx.fillText(Math.round(maxV*r),PAD.left-5,y+3);
  });
  const xStep=allM.length>1?cW/(allM.length-1):cW;
  allM.forEach((m,i)=>{
    const x=PAD.left+(allM.length>1?i*xStep:cW/2);
    ctx.fillStyle='#8AABDD';ctx.font='600 9px Inter';ctx.textAlign='center';ctx.fillText(m.slice(0,3),x,H-6);
  });
  series.forEach(s=>{
    const pts=allM.map((m,i)=>{const v=s.data[i];if(v===null)return null;return{x:PAD.left+(allM.length>1?i*xStep:cW/2),y:PAD.top+cH*(1-v/maxV)}});
    ctx.beginPath();ctx.strokeStyle=s.color;ctx.lineWidth=2;let started=false;
    pts.forEach(pt=>{if(!pt){started=false;return}if(!started){ctx.moveTo(pt.x,pt.y);started=true}else ctx.lineTo(pt.x,pt.y)});
    ctx.stroke();
    pts.forEach(pt=>{
      if(!pt)return;
      ctx.beginPath();ctx.arc(pt.x,pt.y,3.5,0,Math.PI*2);ctx.fillStyle=s.color;ctx.fill();
      ctx.beginPath();ctx.arc(pt.x,pt.y,2,0,Math.PI*2);ctx.fillStyle='#1B070B';ctx.fill();
    });
  });
}

// ── Bridge untuk DashboardView.jsx (React) ──────────────────────────────────
window.__mapDashboardBridge = {
  getState: () => ({ cat: _dashCat, gender: _dashGender, ku: _dashKu, school: _dashSchool }),
  setCat: setDashCat,
  setGender: setDashGender,
  setKu: setDashKu,
  setSchool: setDashSchool,
  teams: () => TEAMS,
  catOptions: () => CAT_OPTIONS,
  gradeOptions: getGradeOptionsForCat,
  gradeAllLabel: getGradeAllLabel,
  schools: getSchoolList,
  yearSelectHtml: renderSeasonYearSelect,
  groupFor: getDashGroup,
  matches: dashTeamMatches,
  avg: dashAvgOf,
  radarAvg: radarAvg,
  lineTeams: dashLineTeams,
  lineMonths: dashMonths,
  drawRadar: drawRadar,
  drawLineChart: drawLineChart
};

// ════════════ RANKINGS ════════════
let curRankTab='sma-m';
let _rankCat='none', _rankGender='Putra', _rankAge='all', _rankSchool='all';

// Shim: filter bar dan tabel kini dirender React (components/rankings/RankingsView.jsx).
function renderRankCatBar() {
  if (typeof window.__mapRankingsRefresh === 'function') window.__mapRankingsRefresh();
}
function renderRankTable() {
  if (typeof window.__mapRankingsRefresh === 'function') window.__mapRankingsRefresh();
}
function renderRankings() {
  if (typeof window.__mapRankingsRefresh === 'function') window.__mapRankingsRefresh();
}
window.onRankCatChange=function(v){
  _rankCat=v; _rankAge='all'; _rankSchool='all';
  const tObj=TEAMS.find(t=>t.team===_rankCat&&t.gender===_rankGender);
  if(tObj) curRankTab=tObj.tab;
  renderRankCatBar();
};
window.onRankGenderChange=function(g){
  _rankGender=g;
  const tObj=TEAMS.find(t=>t.team===_rankCat&&t.gender===_rankGender);
  if(tObj) curRankTab=tObj.tab;
  renderRankCatBar();
};
window.onRankAgeChange=function(a){
  _rankAge=a;
  renderRankCatBar();
};
window.onRankSchoolChange=function(s){
  _rankSchool=s||'all';
  renderRankCatBar();
};

function switchRankTab(tab){
  curRankTab=tab;
  const tObj=TEAMS.find(t=>t.tab===tab);
  if(tObj){_rankCat=tObj.team;_rankGender=tObj.gender;}
  renderRankCatBar();
}
function renderRankings(){
  if(sessionStorage.getItem('mo_role')==='pelatih'){
    var __tms=String(sessionStorage.getItem('mo_tim')||'').split(',').map(function(s){return s.trim();}).filter(Boolean);
    if(__tms.length===1 || _rankCat==='none'){
      var __tm=__tms[0]||'';
      var __tObj=TEAMS.find(function(t){return t.key===__tm||(__tm==='SMP-Putra'&&t.key==='SMP');});
      if(__tObj){ curRankTab=__tObj.tab; _rankCat=__tObj.team; _rankGender=__tObj.gender; }
    }
  }
  renderRankCatBar();
}
function renderRankTable(tab) {
  if (typeof window.__mapRankingsRefresh === 'function') window.__mapRankingsRefresh();
}
// ── Bridge untuk RankingsView.jsx (React) ──────────────────────────────────
window.__mapRankingsBridge = {
  getState: () => ({ cat: _rankCat, gender: _rankGender, age: _rankAge, school: _rankSchool }),
  setCat: (v) => { _rankCat = v; _rankGender = 'all'; _rankAge = 'all'; _rankSchool = 'all'; if (typeof window.__mapRankingsRefresh === 'function') window.__mapRankingsRefresh(); },
  setGender: (g) => { _rankGender = g; if (typeof window.__mapRankingsRefresh === 'function') window.__mapRankingsRefresh(); },
  setAge: (a) => { _rankAge = a; if (typeof window.__mapRankingsRefresh === 'function') window.__mapRankingsRefresh(); },
  setSchool: (s) => { _rankSchool = s || 'all'; if (typeof window.__mapRankingsRefresh === 'function') window.__mapRankingsRefresh(); },
  switchTab: (tab) => { switchRankTab(tab); },
  catOptions: () => CAT_OPTIONS,
  gradeOptions: getGradeOptionsForCat,
  gradeAllLabel: getGradeAllLabel,
  schools: getSchoolList,
  yearSelectHtml: renderSeasonYearSelect,
  players: () => (typeof players !== 'undefined' ? players : []),
  getGroup: (team, gender) => (typeof getGroup !== 'undefined' ? getGroup(team, gender) : []),
  matchSchool: (p, s) => (typeof matchSchool !== 'undefined' ? matchSchool(p, s) : true),
  matchGradeFilter: (k, t) => (typeof matchGradeFilter !== 'undefined' ? matchGradeFilter(k, t) : true),
  totals: (p) => {
    const t = (typeof totals !== 'undefined' ? totals(p) : null);
    if (!t) return { total: 0, att: 0, shoot: 0, phys: 0, scrim: 0, rubric: 0 };
    return {
      total: isFinite(t.total) ? t.total : 0,
      att: isFinite(t.att) ? t.att : 0,
      shoot: isFinite(t.shoot) ? t.shoot : 0,
      phys: isFinite(t.phys) ? t.phys : 0,
      scrim: isFinite(t.scrim) ? t.scrim : 0,
      rubric: isFinite(t.rubric) ? t.rubric : 0
    };
  },

  getRankGroup: () => {
    const role = sessionStorage.getItem('mo_role') || 'admin';
    const myTim = sessionStorage.getItem('mo_tim') || '';
    const scoped = role === 'pelatih' && !!myTim;

    let group;
    if (_rankCat === 'none' || _rankCat === 'all') {
      group = (typeof players !== 'undefined' ? players : []).filter(p => !p.__absSessions && matchSchool(p, _rankSchool));
      if (_rankGender && _rankGender !== 'all') {
        group = group.filter(p => p.gender === _rankGender);
      }
    } else {
      const tObj = TEAMS.find(t => t.team === _rankCat && t.gender === _rankGender);
      const team = tObj ? tObj.team : _rankCat;
      const gRaw = tObj ? tObj.gender : _rankGender;
      group = (typeof getGroup !== 'undefined' ? getGroup(team, gRaw) : []).filter(p => matchSchool(p, _rankSchool));
    }
    if (_rankAge !== 'all' && typeof matchGradeFilter !== 'undefined') {
      group = group.filter(p => matchGradeFilter(p.kelas, _rankAge));
    }
    return group
      .map(p => ({ p, s: totals ? totals(p) : { total: 0, att: 0, shoot: 0, phys: 0, scrim: 0, rubric: 0 } }))
      .filter(({ s }) => s && isFinite(s.total))
      .sort((a, b) => (b.s.total || 0) - (a.s.total || 0));
  },
};

// Shim untuk pemanggil lama.
window.__mapRankingsRefresh = null;
