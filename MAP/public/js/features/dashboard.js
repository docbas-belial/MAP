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

function renderDashCatBar() {
  const bar = document.getElementById('dash-cat-bar');
  if (!bar) return;
  const __role = sessionStorage.getItem('mo_role') || 'admin';
  const __scoped = (__role === 'pelatih');
  bar.style.display = 'flex';
  const yearSelect = renderSeasonYearSelect();
  const gradeOpts = getGradeOptionsForCat(_dashCat);
  const gradeSelect = `
    <select class="cat-age-sel" onchange="setDashKu(this.value)">
      <option value="all" ${_dashKu==='all'?'selected':''}>${getGradeAllLabel(_dashCat)}</option>
      ${gradeOpts.map(g => `<option value="${escHtml(g)}" ${_dashKu===g?'selected':''}>${escHtml(g)}</option>`).join('')}
    </select>
  `;
  if (__scoped) {
    bar.innerHTML = `${yearSelect}${gradeSelect}`;
    return;
  }
  const schools = getSchoolList(_dashCat, _dashGender);
  const schoolSelect = `
    <select class="cat-age-sel" style="border-color:rgba(245,197,24,0.35);color:#FAF0E6" onchange="setDashSchool(this.value)">
      <option value="all" ${_dashSchool==='all'?'selected':''}>🏫 All Tim</option>
      ${schools.map(s => `<option value="${escHtml(s)}" ${_dashSchool===s?'selected':''}>${escHtml(s)}</option>`).join('')}
    </select>
  `;
  bar.innerHTML = `
    ${yearSelect}
    <select class="cat-sel" onchange="setDashCat(this.value)">
      <option value="none" ${_dashCat==='none'?'selected':''}>— Select Level —</option>
      <option value="all" ${_dashCat==='all'?'selected':''}>All Levels</option>
      <option value="SEKOLAH" ${_dashCat==='SEKOLAH'?'selected':''}>🏫 School (High & Junior High)</option>
      <option value="UNIV" ${_dashCat==='UNIV'?'selected':''}>🎓 University</option>
      <option value="KU" ${_dashCat==='KU'?'selected':''}>🏆 Club (U12–U18)</option>
    </select>
    ${schoolSelect}
    ${gradeSelect}
    ${(_dashCat !== 'none' || _dashSchool !== 'all') ? `<div class="cat-sub-group">
      <button class="cat-sub-btn ${_dashGender==='all'?'active':''}" onclick="setDashGender('all')">All</button>
      <button class="cat-sub-btn ${_dashGender==='Putra'?'active':''}" onclick="setDashGender('Putra')">Boys</button>
      <button class="cat-sub-btn ${_dashGender==='Putri'?'active':''}" onclick="setDashGender('Putri')">Girls</button>
    </div>` : ''}
  `;
}

function renderDashboard(){
  renderDashCatBar();
  const avgOf=g=>g.length?(g.reduce((a,p)=>a+totals(p).total,0)/g.length).toFixed(1):'—';
  const __role = sessionStorage.getItem("mo_role") || "admin";
  const __myTim = sessionStorage.getItem("mo_tim") || "";
  const __scoped = (__role === "pelatih" && __myTim);

  const lineCard = document.getElementById('line-chart')?.closest('.kard');
  const radarGrid = document.getElementById('radar-grid');
  if (!__scoped && _dashCat === 'none' && _dashSchool === 'all' && _dashKu === 'all') {
    const rbChip = document.getElementById('rb-chip');
    if (rbChip) rbChip.textContent = '';
    const summaryEl = document.getElementById('dash-summary');
    if (summaryEl) {
      summaryEl.innerHTML = `<div class="kard" style="padding:40px;text-align:center;color:#D8B8BD;font-size:.85rem;grid-column:1/-1">Please select a Level or Tim filter above to view dashboard data.</div>`;
    }
    if (lineCard) lineCard.style.display = 'none';
    if (radarGrid) radarGrid.style.display = 'none';
    return;
  }
  if (lineCard) lineCard.style.display = '';
  if (radarGrid) radarGrid.style.display = 'grid';

  const visibleTeams = TEAMS.filter(t => {
    if (__scoped) return t.key === __myTim || (__myTim==='SMP-Putra' && t.key==='SMP');
    return dashTeamMatches(t);
  });
  const __chipParts = [];
  let __cardsHtml = '';
  let __totalRegistered = 0;

  visibleTeams.forEach(t => {
    const grp = getDashGroup(t);
    const rCnt = grp.filter(p => p.inRoster).length;
    __totalRegistered += grp.length;
    __chipParts.push(`${t.short} ${rCnt}/12`);

    const isDefaultVisible = (_dashCat === 'all' && _dashGender === 'all') ? ['SMA-Putra','SMA-Putri','SMP'].includes(t.key) : true;
    if (grp.length > 0 || isDefaultVisible || __scoped) {
      __cardsHtml += `
      <div class="kard" style="padding:13px 15px">
        <div class="stat-lbl">${t.label}</div>
        <div class="stat-num" style="color:${t.color}">${grp.length} <span style="font-size:1rem;color:#EAD7CE">players</span></div>
        <div style="font-size:.63rem;color:#EAD7CE">avg ${avgOf(grp)} pts · roster ${rCnt}/12</div>
      </div>`;
    }
  });

  document.getElementById('rb-chip').textContent = __chipParts.slice(0, 4).join(' · ');
  __cardsHtml += `
    <div class="kard" style="padding:13px 15px">
      <div class="stat-lbl">Total Players</div>
      <div class="stat-num" style="color:#FAF0E6">${__totalRegistered}</div>
      <div style="font-size:.63rem;color:#EAD7CE">registered</div>
    </div>`;

  document.getElementById('dash-summary').innerHTML = __cardsHtml;

  TEAMS.forEach(t => {
    const grp = getDashGroup(t);
    const cntEl = document.getElementById(`r-${t.tab}-cnt`);
    if (cntEl) cntEl.textContent = grp.length + ' players';
    const canvas = document.getElementById(t.radar);
    if (canvas && canvas.closest('.kard')) {
      const teamMatched = __scoped ? (t.key === __myTim || (__myTim==='SMP-Putra' && t.key==='SMP')) : dashTeamMatches(t);
      const isDefaultVisible = (_dashCat === 'all' && _dashGender === 'all') ? ['SMA-Putra','SMA-Putri','SMP'].includes(t.key) : true;
      const showCard = teamMatched && (grp.length > 0 || isDefaultVisible || __scoped);
      canvas.closest('.kard').style.display = showCard ? '' : 'none';
      if (showCard) drawRadar(t.radar, radarAvg(grp), t.color, t.rgba + '0.15)');
    }
  });
  drawLineChart();
}

function drawRadar(id,vals,stroke,fill){
  const cvs=document.getElementById(id);if(!cvs)return;
  const W=cvs.width,H=cvs.height,ctx=cvs.getContext('2d');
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
  angles.forEach((a,i)=>{const v=vals[i]||0,x=cx+Math.cos(a)*R*v,y=cy+Math.sin(a)*R*v;i===0?ctx.moveTo(x,y):ctx.lineTo(x,y)});
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();
  angles.forEach((a,i)=>{
    const v=vals[i]||0,x=cx+Math.cos(a)*R*v,y=cy+Math.sin(a)*R*v;
    ctx.beginPath();ctx.arc(x,y,3.2,0,Math.PI*2);ctx.fillStyle=stroke;ctx.fill();
    const lx=cx+Math.cos(a)*(R+21),ly=cy+Math.sin(a)*(R+21)-2;
    ctx.fillStyle='#EAD7CE';ctx.font='600 9.5px Inter';ctx.textAlign='center';ctx.fillText(labels[i],lx,ly);
    ctx.fillStyle=stroke;ctx.font='700 9.5px Inter';
    ctx.fillText(Math.round(v*100)+'%',lx,ly+11);
  });
}

function drawLineChart(){
  const cvs=document.getElementById('line-chart');if(!cvs)return;
  const allMSet=new Set();players.filter(p=>!p.__absSessions&&p.months).forEach(p=>p.months.forEach(m=>allMSet.add(m.label)));
  const allM=MONTHS.filter(m=>allMSet.has(m));
  const __allTeams = TEAMS
    .filter(t => dashTeamMatches(t))
    .map(t => ({label: t.label, color: t.color, group: getDashGroup(t), timKey: t.key}))
    .filter(t => t.group.length > 0 || ((_dashCat === 'all' && _dashGender === 'all') && ['SMA-Putra','SMA-Putri','SMP'].includes(t.timKey)) || _dashCat !== 'all');
  var __isPelatihChart=sessionStorage.getItem('mo_role')==='pelatih';
  var __myTim=sessionStorage.getItem('mo_tim')||'';
  var teams=__isPelatihChart
    ? __allTeams.filter(function(t){return t.timKey===__myTim||(__myTim==='SMP-Putra'&&t.timKey==='SMP');})
    : __allTeams;
  if(!teams.length) teams=__allTeams;
  document.getElementById('line-legend').innerHTML=teams.map(t=>`<span style="display:flex;align-items:center;gap:4px;font-size:.63rem;color:#EAD7CE"><span style="width:12px;height:3px;background:${t.color};border-radius:2px;display:inline-block"></span>${t.label}</span>`).join('');
  const W=cvs.offsetWidth||600,H=180;
  cvs.width=W;cvs.height=H;
  const ctx=cvs.getContext('2d');ctx.clearRect(0,0,W,H);
  if(!allM.length){ctx.fillStyle='#8AABDD';ctx.font='13px Inter';ctx.textAlign='center';ctx.fillText('No data yet',W/2,H/2);return}
  const PAD={top:16,right:16,bottom:32,left:40};
  const cW=W-PAD.left-PAD.right,cH=H-PAD.top-PAD.bottom;
  const series=teams.map(t=>({...t,data:allM.map(m=>monthlyAvg(t.group,m))}));
  const allV=series.flatMap(s=>s.data.filter(v=>v!==null));
  const maxV=allV.length?Math.max(...allV)*1.15:100;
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

