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
  var __myTim = sessionStorage.getItem('mo_tim') || '';
  var teams = __isPelatihChart
    ? __allTeams.filter(function (t) { return t.timKey === __myTim || (__myTim === 'SMP-Putra' && t.timKey === 'SMP'); })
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

function renderRankCatBar(){
  const role=sessionStorage.getItem('mo_role')||'admin';
  const myTim=sessionStorage.getItem('mo_tim')||'';
  const scoped=(role==='pelatih'&&myTim);
  renderCatFilterBar({
    containerId:'rank-cat-bar',
    cat:_rankCat, gender:_rankGender, age:_rankAge, school:_rankSchool,
    includePlaceholderCat:!scoped, includeAllCat:false, includeAllGender:false, showGradeFilter:true,
    scopedTeam:scoped,
    onCatChange:'onRankCatChange', onGenderChange:'onRankGenderChange', onAgeChange:'onRankAgeChange', onSchoolChange:'onRankSchoolChange'
  });
}
window.onRankCatChange=function(v){
  _rankCat=v; _rankAge='all'; _rankSchool='all';
  const tObj=TEAMS.find(t=>t.team===_rankCat&&t.gender===_rankGender);
  if(tObj) curRankTab=tObj.tab;
  renderRankCatBar(); renderRankTable(curRankTab);
};
window.onRankGenderChange=function(g){
  _rankGender=g;
  const tObj=TEAMS.find(t=>t.team===_rankCat&&t.gender===_rankGender);
  if(tObj) curRankTab=tObj.tab;
  renderRankCatBar(); renderRankTable(curRankTab);
};
window.onRankAgeChange=function(a){
  _rankAge=a;
  renderRankTable(curRankTab);
};
window.onRankSchoolChange=function(s){
  _rankSchool=s||'all';
  renderRankCatBar(); renderRankTable(curRankTab);
};

function switchRankTab(tab){
  curRankTab=tab;
  const tObj=TEAMS.find(t=>t.tab===tab);
  if(tObj){_rankCat=tObj.team;_rankGender=tObj.gender;}
  renderRankCatBar();
  renderRankTable(tab);
}
function renderRankings(){
  if(sessionStorage.getItem('mo_role')==='pelatih'){
    var __tm=sessionStorage.getItem('mo_tim')||'';
    var __tObj=TEAMS.find(function(t){return t.key===__tm||(__tm==='SMP-Putra'&&t.key==='SMP');});
    if(__tObj){ curRankTab=__tObj.tab; _rankCat=__tObj.team; _rankGender=__tObj.gender; }
  }
  renderRankCatBar();
  renderRankTable(curRankTab);
}
function renderRankTable(tab){
  const wrap=document.getElementById('rank-table-wrap');
  const role=sessionStorage.getItem('mo_role')||'admin';
  if(role!=='pelatih' && _rankCat==='none' && _rankSchool==='all' && _rankAge==='all'){
    wrap.innerHTML=`<div class="kard" style="padding:40px;text-align:center;color:#D8B8BD;font-size:.85rem">Please select a Level or Tim filter above to view player rankings.</div>`;
    return;
  }
  const tObj=TEAMS.find(t=>t.tab===tab)||TEAMS[0];
  const team=tObj.team, gRaw=tObj.gender;
  let group = (_rankCat==='none')
    ? players.filter(p=>!p.__absSessions && matchSchool(p,_rankSchool))
    : getGroup(team,gRaw).filter(p=>matchSchool(p,_rankSchool));
  if(_rankAge!=='all'){group=group.filter(p=>matchGradeFilter(p.kelas,_rankAge));}
  group=group.map(p=>({p,s:totals(p)})).sort((a,b)=>b.s.total-a.s.total);
  if(!group.length){
    wrap.innerHTML=`<div class="kard" style="padding:40px;text-align:center;color:#D8B8BD;font-size:.85rem">No players found for this filter.</div>`;
    return;
  }
  wrap.innerHTML=`<div class="kard" style="overflow:hidden"><div class="lb-wrap">
    <table class="lb-table" style="padding:0 6px">
      <thead><tr>
        <th style="width:40px">#</th><th>Player</th><th class="hide-sm">Grade</th>
        <th>Att.</th><th>Shoot</th><th class="hide-sm">Physical</th>
        <th>Scrim</th><th>Rubric</th><th>Total</th>
        <th class="hide-sm" style="width:90px">Bar</th><th></th>
      </tr></thead>
      <tbody id="rank-tbody"></tbody>
    </table></div></div>`;
  const tbody=document.getElementById('rank-tbody');
  group.forEach(({p,s},i)=>{
    const rc=i===0?'r1':i===1?'r2':i===2?'r3':'rn';
    const sc=s.total>=80?'sc-hi':s.total>=60?'sc-md':'sc-lo';
    const bc=s.total>=80?'bg-gold':s.total>=60?'bg-orange':'bg-slate';
    const tr=document.createElement('tr');tr.className='lb-row';
    tr.onclick=()=>{switchView('input');setTimeout(()=>loadPlayer(p.id),40)};
    tr.innerHTML=`
      <td><div class="rbadge ${rc}">${i+1}</div></td>
      <td><div style="font-weight:600;font-size:.83rem">${escHtml(p.nama)}</div>${p.inRoster?'<span class="pill pill-12" style="margin-top:2px">★12</span>':''}</td>
      <td class="hide-sm" style="font-size:.72rem;color:#EAD7CE">${escHtml(p.kelas)}</td>
      <td><span style="font-family:'Barlow Condensed',sans-serif;font-weight:700">${s.att}</span></td>
      <td><span style="font-family:'Barlow Condensed',sans-serif;font-weight:700">${s.shoot}</span></td>
      <td class="hide-sm"><span style="font-family:'Barlow Condensed',sans-serif;font-weight:700">${s.phys}</span></td>
      <td><span style="font-family:'Barlow Condensed',sans-serif;font-weight:700;color:${p.inRoster?'#FAF0E6':'#3D558A'}">${p.inRoster?s.scrim:'—'}</span></td>
      <td><span style="font-family:'Barlow Condensed',sans-serif;font-weight:700;color:${p.inRoster?'#FAF0E6':'#3D558A'}">${p.inRoster?s.rubric:'—'}</span></td>
      <td><span class="tscore ${sc}">${s.total}</span></td>
      <td class="hide-sm"><div class="sbar-t"><div class="sbar-f ${bc}" style="width:0" data-w="${Math.min(s.total,100)}%"></div></div></td>
      ${sessionStorage.getItem("mo_role")==="pelatih" ? "" : '<td><span style="font-size:.62rem;color:#B82538;font-weight:600">Edit →</span></td>'}` ;
    tbody.appendChild(tr);
  });
  requestAnimationFrame(()=>document.querySelectorAll('.sbar-f').forEach(b=>b.style.width=b.dataset.w));
}

