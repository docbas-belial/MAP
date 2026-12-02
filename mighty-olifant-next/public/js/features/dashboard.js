// ════════════ DASHBOARD ════════════
function renderDashboard(){
  const smam=getGroup('SMA','Putra'),smaf=getGroup('SMA','Putri');
  const smpm=getGroup('SMP','Putra');
  // Roster per tim
  const rCounts={
    'sma-m': players.filter(p=>!p.__absSessions&&p.inRoster&&p.team==='SMA'&&p.gender==='Putra').length,
    'sma-f': players.filter(p=>!p.__absSessions&&p.inRoster&&p.team==='SMA'&&p.gender==='Putri').length,
    'smp-m': players.filter(p=>!p.__absSessions&&p.inRoster&&p.team==='SMP'&&p.gender==='Putra').length,
  };
  const avgOf=g=>g.length?(g.reduce((a,p)=>a+totals(p).total,0)/g.length).toFixed(1):'—';

  var __role = sessionStorage.getItem("mo_role") || "admin";
  var __myTim = sessionStorage.getItem("mo_tim") || "";
  var __scoped = (__role === "pelatih" && __myTim);

  var __chipParts=[];
  if(!__scoped || __myTim==='SMA-Putra') __chipParts.push(`SM ${rCounts['sma-m']}/12`);
  if(!__scoped || __myTim==='SMA-Putri') __chipParts.push(`SF ${rCounts['sma-f']}/12`);
  if(!__scoped || __myTim==='SMP') __chipParts.push(`JM ${rCounts['smp-m']}/12`);
  document.getElementById('rb-chip').textContent=__chipParts.join(' · ');

  var __cardsHtml = '';
  if(!__scoped || __myTim==='SMA-Putra'){
    __cardsHtml += `
    <div class="kard" style="padding:13px 15px">
      <div class="stat-lbl">Senior Boys</div>
      <div class="stat-num" style="color:#93C5FD">${smam.length} <span style="font-size:1rem;color:#C4D4EF">players</span></div>
      <div style="font-size:.63rem;color:#C4D4EF">avg ${avgOf(smam)} pts · roster ${rCounts['sma-m']}/12</div>
    </div>`;
  }
  if(!__scoped || __myTim==='SMA-Putri'){
    __cardsHtml += `
    <div class="kard" style="padding:13px 15px">
      <div class="stat-lbl">Senior Girls</div>
      <div class="stat-num" style="color:#FDBA74">${smaf.length} <span style="font-size:1rem;color:#C4D4EF">players</span></div>
      <div style="font-size:.63rem;color:#C4D4EF">avg ${avgOf(smaf)} pts · roster ${rCounts['sma-f']}/12</div>
    </div>`;
  }
  if(!__scoped || __myTim==='SMP'){
    __cardsHtml += `
    <div class="kard" style="padding:13px 15px">
      <div class="stat-lbl">Junior Boys</div>
      <div class="stat-num" style="color:#C4B5FD">${smpm.length} <span style="font-size:1rem;color:#C4D4EF">players</span></div>
      <div style="font-size:.63rem;color:#C4D4EF">avg ${avgOf(smpm)} pts · roster ${rCounts['smp-m']}/12</div>
    </div>`;
  }
  if(!__scoped){
    __cardsHtml += `
    <div class="kard" style="padding:13px 15px">
      <div class="stat-lbl">Total Players</div>
      <div class="stat-num" style="color:#D4E0F7">${players.filter(p=>!p.__absSessions).length}</div>
      <div style="font-size:.63rem;color:#C4D4EF">registered</div>
    </div>`;
  } else {
    var __myCount = __myTim==='SMA-Putra'?smam.length:(__myTim==='SMA-Putri'?smaf.length:smpm.length);
    __cardsHtml += `
    <div class="kard" style="padding:13px 15px">
      <div class="stat-lbl">Total Players</div>
      <div class="stat-num" style="color:#D4E0F7">${__myCount}</div>
      <div style="font-size:.63rem;color:#C4D4EF">registered</div>
    </div>`;
  }
  document.getElementById('dash-summary').innerHTML = __cardsHtml;
  document.getElementById('r-smam-cnt').textContent=smam.length+' players';
  document.getElementById('r-smaf-cnt').textContent=smaf.length+' players';
  document.getElementById('r-smpm-cnt').textContent=smpm.length+' players';
  drawRadar('radar-sma-m',radarAvg(smam),'#3B82F6','rgba(59,130,246,0.15)');
  drawRadar('radar-sma-f',radarAvg(smaf),'#E06030','rgba(224,96,48,0.15)');
  drawRadar('radar-smp-m',radarAvg(smpm),'#8B5CF6','rgba(139,92,246,0.15)');
  drawLineChart();
}

function drawRadar(id,vals,stroke,fill){
  const cvs=document.getElementById(id);if(!cvs)return;
  const W=cvs.width,H=cvs.height,ctx=cvs.getContext('2d');
  ctx.clearRect(0,0,W,H);
  const cx=W/2,cy=H/2-6,R=Math.min(cx,cy)-28;
  const labels=['Attend.','Shooting','Physical','Scrim','Rubric'];
  const N=5,angles=labels.map((_,i)=>-Math.PI/2+(2*Math.PI*i/N));
  [.25,.5,.75,1].forEach(r=>{
    ctx.beginPath();
    angles.forEach((a,i)=>{const x=cx+Math.cos(a)*R*r,y=cy+Math.sin(a)*R*r;i===0?ctx.moveTo(x,y):ctx.lineTo(x,y)});
    ctx.closePath();ctx.strokeStyle='rgba(255,255,255,0.05)';ctx.lineWidth=1;ctx.stroke();
  });
  angles.forEach(a=>{ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a)*R,cy+Math.sin(a)*R);ctx.strokeStyle='rgba(255,255,255,0.05)';ctx.lineWidth=1;ctx.stroke()});
  ctx.beginPath();
  angles.forEach((a,i)=>{const v=vals[i]||0,x=cx+Math.cos(a)*R*v,y=cy+Math.sin(a)*R*v;i===0?ctx.moveTo(x,y):ctx.lineTo(x,y)});
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();
  angles.forEach((a,i)=>{
    const v=vals[i]||0,x=cx+Math.cos(a)*R*v,y=cy+Math.sin(a)*R*v;
    ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fillStyle=stroke;ctx.fill();
    const lx=cx+Math.cos(a)*(R+15),ly=cy+Math.sin(a)*(R+15)+3;
    ctx.fillStyle='#B8CCE8';ctx.font='600 9px Inter';ctx.textAlign='center';ctx.fillText(labels[i],lx,ly);
    ctx.fillStyle=stroke;ctx.font='700 9px Inter';
    ctx.fillText(Math.round(v*100)+'%',cx+Math.cos(a)*(R*v+9),cy+Math.sin(a)*(R*v+9)+3);
    ctx.font='600 9px Inter';
  });
}

function drawLineChart(){
  const cvs=document.getElementById('line-chart');if(!cvs)return;
  const allMSet=new Set();players.filter(p=>!p.__absSessions&&p.months).forEach(p=>p.months.forEach(m=>allMSet.add(m.label)));
  const allM=MONTHS.filter(m=>allMSet.has(m));
  var __allTeams=[
    {label:'Senior Boys',color:'#3B82F6',group:getGroup('SMA','Putra'),timKey:'SMA-Putra'},
    {label:'Senior Girls',color:'#E06030',group:getGroup('SMA','Putri'),timKey:'SMA-Putri'},
    {label:'Junior Boys',color:'#8B5CF6',group:getGroup('SMP','Putra'),timKey:'SMP'},
  ];
  var __isPelatihChart=sessionStorage.getItem('mo_role')==='pelatih';
  var __myTim=sessionStorage.getItem('mo_tim')||'';
  var teams=__isPelatihChart
    ? __allTeams.filter(function(t){return t.timKey===__myTim||(__myTim==='SMP-Putra'&&t.timKey==='SMP');})
    : __allTeams;
  if(!teams.length) teams=__allTeams;
  document.getElementById('line-legend').innerHTML=teams.map(t=>`<span style="display:flex;align-items:center;gap:4px;font-size:.63rem;color:#C4D4EF"><span style="width:12px;height:3px;background:${t.color};border-radius:2px;display:inline-block"></span>${t.label}</span>`).join('');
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
      ctx.beginPath();ctx.arc(pt.x,pt.y,2,0,Math.PI*2);ctx.fillStyle='#0E1A3A';ctx.fill();
    });
  });
}

// ════════════ RANKINGS ════════════
let curRankTab='sma-m';
function switchRankTab(tab){
  curRankTab=tab;
  document.querySelectorAll('[data-rtab]').forEach(b=>b.classList.toggle('active',b.dataset.rtab===tab));
  renderRankTable(tab);
}
function renderRankings(){
  if(sessionStorage.getItem('mo_role')==='pelatih'){
    var __tm=sessionStorage.getItem('mo_tim')||'';
    var __tabMap={'SMA-Putra':'sma-m','SMA-Putri':'sma-f','SMP':'smp-m','SMP-Putra':'smp-m'};
    if(__tabMap[__tm]) curRankTab=__tabMap[__tm];
    document.querySelectorAll('[data-rtab]').forEach(function(b){b.classList.toggle('active',b.dataset.rtab===curRankTab);});
  }
  renderRankTable(curRankTab);
}
function renderRankTable(tab){
  const map={'sma-m':['SMA','Putra'],'sma-f':['SMA','Putri'],'smp-m':['SMP','Putra']};
  const [team,gRaw]=map[tab]||['SMA','Putra'];
  const group=getGroup(team,gRaw).map(p=>({p,s:totals(p)})).sort((a,b)=>b.s.total-a.s.total);
  const wrap=document.getElementById('rank-table-wrap');
  if(!group.length){
    wrap.innerHTML=`<div class="kard" style="padding:40px;text-align:center;color:#7A9BC8;font-size:.85rem">No players found for ${team} ${gRaw}.<br><br><button class="btn-add" onclick="openModal()">+ Add Player</button></div>`;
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
      <td class="hide-sm" style="font-size:.72rem;color:#C4D4EF">${escHtml(p.kelas)}</td>
      <td><span style="font-family:'Barlow Condensed',sans-serif;font-weight:700">${s.att}</span></td>
      <td><span style="font-family:'Barlow Condensed',sans-serif;font-weight:700">${s.shoot}</span></td>
      <td class="hide-sm"><span style="font-family:'Barlow Condensed',sans-serif;font-weight:700">${s.phys}</span></td>
      <td><span style="font-family:'Barlow Condensed',sans-serif;font-weight:700;color:${p.inRoster?'#D4E0F7':'#3D558A'}">${p.inRoster?s.scrim:'—'}</span></td>
      <td><span style="font-family:'Barlow Condensed',sans-serif;font-weight:700;color:${p.inRoster?'#D4E0F7':'#3D558A'}">${p.inRoster?s.rubric:'—'}</span></td>
      <td><span class="tscore ${sc}">${s.total}</span></td>
      <td class="hide-sm"><div class="sbar-t"><div class="sbar-f ${bc}" style="width:0" data-w="${Math.min(s.total,100)}%"></div></div></td>
      ${sessionStorage.getItem("mo_role")==="pelatih" ? "" : '<td><span style="font-size:.62rem;color:#E06030;font-weight:600">Edit →</span></td>'}` ;
    tbody.appendChild(tr);
  });
  requestAnimationFrame(()=>document.querySelectorAll('.sbar-f').forEach(b=>b.style.width=b.dataset.w));
}

