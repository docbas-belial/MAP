Chart.defaults.color='#7A96C8';
Chart.defaults.font.family="'Barlow Condensed',sans-serif";

// ════════════ DATA ════════════
const LS_KEY='mighty_olifant_players';
let players=[], curId=null, curMonth=null, teamFilter='all';
const cardCharts={};
let kelasFilter='all';
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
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

// ════════════ GOOGLE SHEETS SYNC ════════════

// ── Auto-save indicator helper ─────────────────────────────────────────────
let _autoSaveTimer;
function showAutoSave(state, errMsg){
  const el = document.getElementById('autosave-indicator');
  if(!el) return;
  clearTimeout(el._fadeTimer);
  el.className = 'autosave-' + state; // reset kelas lama
  el.id = 'autosave-indicator'; // tetap id
  el.classList.add(state);

  if(state === 'saving'){
    el.textContent = '● Menyimpan...';
    el.title = 'Sedang menyimpan data ke Google Sheets...';
  } else if(state === 'saved'){
    el.textContent = '✓ Tersimpan';
    el.title = 'Data berhasil disimpan ke Google Sheets';
    // Fade out setelah 2.5 detik
    el._fadeTimer = setTimeout(()=>{ el.style.opacity='0'; el.className=''; }, 2500);
  } else if(state === 'error'){
    el.textContent = '⚠ Gagal tersimpan';
    el.title = errMsg || 'Terjadi kesalahan. Coba lagi atau refresh halaman.';
  }
}

function savePlayers(){
  var _r=sessionStorage.getItem("mo_role");
  if(_r!=="admin" && _r!=="pelatih"){
    // Guru dan pemain tidak bisa menyimpan data
    return;
  }
  showAutoSave('saving');

  google.script.run
    .withSuccessHandler(() => {
      showAutoSave('saved');
    })
    .withFailureHandler((err) => {
      const msg = err.message || '';
      // Terjemahkan pesan error teknis menjadi pesan yang mudah dipahami
      let pesanUser;
      if(msg.includes('permission') || msg.includes('izin') || msg.includes('Admin')){
        pesanUser = '🔒 Kamu tidak punya izin menyimpan data. Hanya Admin yang bisa mengedit.';
      } else if(msg.includes('network') || msg.includes('timeout') || msg.includes('Failed to fetch')){
        pesanUser = '📡 Koneksi internet bermasalah. Cek koneksi lalu coba lagi.';
      } else if(msg.includes('quota') || msg.includes('limit')){
        pesanUser = '⚠ Google Sheets sedang kelebihan beban. Tunggu 1 menit lalu coba lagi.';
      } else if(msg.includes('token') || msg.includes('session') || msg.includes('login')){
        pesanUser = '🔑 Sesi login kamu sudah habis. Silakan Sign Out lalu login ulang.';
      } else {
        pesanUser = '❌ Gagal menyimpan data. Coba lagi — jika terus gagal, hubungi Admin.';
      }
      showAutoSave('error', pesanUser);
      showToast(pesanUser, 'err');
    })
    .savePlayersData(players, sessionStorage.getItem("mo_token"));
}

function loadPlayers(){
  // Tampilkan pesan loading di dashboard awal
  document.getElementById('dash-summary').innerHTML = '<div style="color:#E8B800; padding:20px;">Memuat data dari Google Sheets...</div>';
  
  google.script.run
    .withSuccessHandler((dataFromServer) => {
      hideAppLoading();
      if(dataFromServer && dataFromServer.length > 0){
        players = dataFromServer;
        // Penyesuaian data kosong
        players.forEach(p => p.months.forEach(m => {
          if(m.vo2 === undefined) m.vo2 = '';
          if(m.shuttle === undefined) m.shuttle = '';
          if(m.beep && m.vo2==='') m.vo2 = calcVO2max(m.beep, m.shuttle||'');
        }));
      } else {
        players = [];
        // Tampilkan pesan informatif jika data kosong
        const role = sessionStorage.getItem('mo_role') || 'admin';
        if(role === 'admin'){
          showToast('Belum ada data pemain. Tambah pemain pertama via tombol + New.', 'ok');
        }
      }
      
      // Render ulang seluruh UI SETELAH data berhasil ditarik dari Sheet
      loadAbsSessions();
      renderDashboard();
      renderInputView();
      if(curRankTab) renderRankTable(curRankTab);
      renderRosterView();
      renderCards();
    })
    .withFailureHandler((err) => {
      hideAppLoading();
      const msg = (err && err.message) || '';
      let pesanUser;
      if(msg.includes('token') || msg.includes('session') || msg.includes('login') || msg.includes('sesi')){
        pesanUser = '🔑 Sesi login habis. Silakan Sign Out dan login ulang.';
      } else if(msg.includes('network') || msg.includes('timeout') || msg.includes('fetch')){
        pesanUser = '📡 Gagal terhubung ke server. Periksa koneksi internet lalu refresh halaman.';
      } else if(msg.includes('Sheet') || msg.includes('sheet') || msg.includes('Spreadsheet')){
        pesanUser = '📋 Google Sheets tidak dapat dibuka. Pastikan link Sheet di Code.gs sudah benar.';
      } else if(msg.includes('permission') || msg.includes('access') || msg.includes('403')){
        pesanUser = '🔒 Tidak ada akses ke Google Sheets. Hubungi Admin untuk berbagi akses.';
      } else {
        pesanUser = '❌ Gagal memuat data dari server. Coba refresh halaman. Jika terus gagal, hubungi Admin.';
      }
      document.getElementById('dash-summary').innerHTML =
        '<div style="padding:20px;color:#FCA5A5;font-size:.82rem;line-height:1.6">' +
        '<div style="font-size:1.5rem;margin-bottom:8px">⚠</div>' +
        '<div style="font-weight:700;margin-bottom:6px">Gagal memuat data</div>' +
        '<div>' + pesanUser + '</div>' +
        '<button onclick="loadPlayers()" style="margin-top:12px;padding:7px 16px;border-radius:7px;border:1px solid rgba(255,255,255,0.15);background:rgba(255,255,255,0.06);color:#D4E0F7;font-size:.78rem;cursor:pointer;font-family:Inter,sans-serif">🔄 Coba Lagi</button>' +
        '</div>';
      showToast(pesanUser, 'err');
    })
    .getPlayersData(sessionStorage.getItem("mo_token"));
}

function hideAppLoading() {
  const el = document.getElementById('app-loading');
  if (!el) return;
  el.style.transition = 'opacity .4s ease';
  el.style.opacity = '0';
  setTimeout(() => el.remove(), 420);
}

// ════════════ SCORING ════════════
function sAtt(v){v=+v;if(isNaN(v))return 0;return v>=90?25:v>=80?20:v>=70?15:v>=60?10:v>=50?5:1}
function s2PT(v){v=+v;if(isNaN(v))return 0;return v>=70?5:v>=50?4:v>=30?3:v>=10?2:1}
function s3PT(v){v=+v;if(isNaN(v))return 0;return v>=50?5:v>=40?4:v>=30?3:v>=20?2:1}
function sFT(v){v=+v;if(isNaN(v))return 0;return v>=90?5:v>=70?4:v>=50?3:v>=30?2:1}
function sBeep(v){v=+v;if(isNaN(v)||v==='')return 0;return v>=10?10:v>=9?8:v>=8?6:v>=7?4:2}
function sIll(v,g){v=+v;if(isNaN(v)||v==='')return 0;return g==='Putra'?(v<=15.2?5:v<=16.1?4:v<=18.1?3:v<=19.3?2:1):(v<=17.0?5:v<=17.9?4:v<=21.7?3:v<=23.0?2:1)}
function sEff(v){v=+v;if(isNaN(v)||v==='')return 0;return v>=15?25:v>=10?20:v>=5?15:v>=1?10:5}
function sRub(m){return(+m.coach||0)+(+m.hustle||0)+(+m.iq||0)+(+m.leadership||0)}
function scoreMonth(m,g,inR){
  const att=m.att!==''?sAtt(m.att):0;
  const shoot=(m.shoot2!==''||m.shoot3!==''||m.shootFT!=='')?s2PT(m.shoot2)+s3PT(m.shoot3)+sFT(m.shootFT):0;
  const phys=(m.beep!==''||m.illinois!=='')?sBeep(m.beep)+sIll(m.illinois,g):0;
  const scrim=(inR&&m.eff!=='')?sEff(m.eff):0;
  const rubric=inR?sRub(m):0;
  return{att,shoot,phys,scrim,rubric,total:att+shoot+phys+scrim+rubric}
}
function totals(p){
  let att=0,shoot=0,phys=0,scrim=0,rubric=0;
  p.months.forEach(m=>{const s=scoreMonth(m,p.gender,p.inRoster);att+=s.att;shoot+=s.shoot;phys+=s.phys;scrim+=s.scrim;rubric+=s.rubric});
  return{att,shoot,phys,scrim,rubric,total:att+shoot+phys+scrim+rubric}
}
function radarAvg(group){
  if(!group.length)return[0,0,0,0,0];
  let sA=0,sS=0,sP=0,sSc=0,sR=0;
  group.forEach(p=>{const t=totals(p);sA+=t.att;sS+=t.shoot;sP+=t.phys;sSc+=t.scrim;sR+=t.rubric});
  const maxOf=(cat,mx)=>group.reduce((a,p)=>a+p.months.length*mx,0)||1;
  return[sA/maxOf('att',25),sS/maxOf('s',15),sP/maxOf('p',15),sSc/maxOf('sc',25),sR/maxOf('r',20)].map(v=>Math.min(isNaN(v)?0:v,1))
}
function monthlyAvg(group,label){
  const rel=group.filter(p=>p.months.find(m=>m.label===label));
  if(!rel.length)return null;
  const sum=rel.reduce((a,p)=>{const m=p.months.find(x=>x.label===label);return a+(m?scoreMonth(m,p.gender,p.inRoster).total:0)},0);
  return+(sum/rel.length).toFixed(1)
}
function getGroup(team,gender){return players.filter(p=>!p.__absSessions&&p.team===team&&p.gender===gender)}

// ════════════ DUMMY DATA ════════════

// ════════════ NAV ════════════
const TITLES={dashboard:'📊 Dashboard',rankings:'🏆 Player Rankings',input:'✏️ Input Data',roster:'⭐ Roster 12',cards:'🃏 Player Cards',absensi:'✅ Training Attendance',assessment:'📋 Assessment'};
function toggleAbsAdd(){
  var panel = document.querySelector('.abs-add-session');
  if(!panel) return;
  panel.classList.toggle('mob-open');
}

function switchView(name){
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  document.querySelectorAll('.nb[data-view]').forEach(b=>b.classList.remove('active'));
  document.getElementById('view-'+name).classList.add('active');
  const navKey=(name==='assessment')?'absensi':name;
  const nb=document.querySelector(`.nb[data-view="${navKey}"]`);
  if(nb)nb.classList.add('active');
  document.getElementById('tb-title').textContent=TITLES[name]||name;
  if(name==='dashboard')renderDashboard();
  if(name==='rankings')renderRankings();
  if(name==='input')renderInputView();
  if(name==='roster')renderRosterView();
  if(name==='cards')renderCards();
  if(name==='absensi'){loadAbsSessions();renderAbsensiTable();initAbsYearLabel();}
  if(name==='assessment')renderAssessmentView();
}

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
  const allMSet=new Set();players.forEach(p=>p.months.forEach(m=>allMSet.add(m.label)));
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

// ════════════ INPUT VIEW ════════════
function renderInputView(){
  syncAttFromAbsensi(); // pastikan att% sudah fresh dari data absensi
  const sel=document.getElementById('p-select'),prev=sel.value;
  sel.innerHTML='<option value="">— select player —</option>';
  [['SMA','Putra'],['SMA','Putri'],['SMP','Putra']].forEach(([t,g])=>{
    const gp=getGroup(t,g).filter(p=>!p.__absSessions);if(!gp.length)return;
    const og=document.createElement('optgroup');og.label=`── ${t} ${g} ──`;
    gp.forEach(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.nama+' ('+escHtml(p.kelas)+')';og.appendChild(o)});
    sel.appendChild(og);
  });
  if(prev&&players.find(x=>x.id===prev))sel.value=prev;
}
function loadPlayer(id){document.getElementById('p-select').value=id;onPlayerSelect()}
function onPlayerSelect(){
  curId=document.getElementById('p-select').value||null;
  if(!curId){hideRight();return}
  const p=players.find(x=>x.id===curId);if(!p)return;
  document.getElementById('p-info').style.display='flex';
  document.getElementById('pi-name').textContent=p.nama;
  document.getElementById('pi-class').textContent=p.kelas;
  const gp=document.getElementById('pi-gender');gp.textContent=p.gender;gp.className='pill '+(p.gender==='Putra'?'pill-m':'pill-f');
  const tp=document.getElementById('pi-team');tp.textContent=p.team;tp.className='pill '+(p.team==='SMA'?'pill-sma':'pill-smp');
  const rp=document.getElementById('pi-roster');
  if(p.inRoster){rp.textContent='★ Roster 12';rp.className='pill pill-12';rp.style.display=''}else rp.style.display='none';
  document.getElementById('roster-tog').style.display = sessionStorage.getItem("mo_role")==='pelatih' ? 'none' : 'flex';
  if(sessionStorage.getItem("mo_role") !== 'pelatih') syncToggle(p);
  document.getElementById('total-strip').style.display='block';
  document.getElementById('month-tabs-wrap').style.display='block';
  document.getElementById('no-player-msg').style.display='none';
  if(!curMonth||!p.months.find(m=>m.id===curMonth))curMonth=p.months.length?p.months[p.months.length-1].id:null;
  renderMonthTabs(p);
  if(curMonth){
    renderMonthForm(p,p.months.find(m=>m.id===curMonth));
  } else {
    // Tidak ada bulan sama sekali — tampilkan pesan kosong
    const area=document.getElementById('month-form-area');
    if(area) area.innerHTML='<div style="padding:28px 16px;text-align:center;color:#7A9BC8;font-size:.82rem;line-height:1.8">'
      +'<div style="font-size:2rem;margin-bottom:8px">📅</div>'
      +'<div style="font-weight:600;color:#C4D4EF;margin-bottom:4px">Belum ada data bulan</div>'
      +'<div>Klik <strong style="color:#E8B800">+ Month</strong> di atas untuk mulai menambahkan bulan.</div>'
      +'</div>';
  }
  updateStrip(p);
}
function hideRight(){
  document.getElementById('p-info').style.display='none';
  document.getElementById('roster-tog').style.display='none';
  document.getElementById('total-strip').style.display='none';
  document.getElementById('month-tabs-wrap').style.display='none';
  document.getElementById('no-player-msg').style.display='block';
}
function syncToggle(p){
  const grp=rosterGroupOf(p);
  const n=grp?rosterCountForGroup(grp.key):0;
  const box=document.getElementById('tog-box');
  box.className='tog-box'+(p.inRoster?' on':'');
  const lbl=document.getElementById('tog-label');
  lbl.textContent=p.inRoster?'In Roster 12 ✓':'Add to Roster 12';
  lbl.style.color=p.inRoster?'#E8B800':'#7A96C8';
  document.getElementById('tog-count').textContent=(grp?grp.label+' ':'')+n+'/12';
}
function toggleRoster(){
  if(!curId)return;
  const p=players.find(x=>x.id===curId);if(!p)return;
  if(!p.inRoster){
    const grp=rosterGroupOf(p);
    if(!grp){showToast('Player group not recognized','err');return}
    const n=rosterCountForGroup(grp.key);
    if(n>=12){showToast(`Roster ${grp.label} is full (12/12)`,'err');return}
  }
  p.inRoster=!p.inRoster;syncToggle(p);updateStrip(p);onPlayerSelect();
  savePlayers();
  showToast(p.inRoster?p.nama+' added to roster ✓':p.nama+' removed from roster');
}
function renderMonthTabs(p){
  const wrap=document.getElementById('month-tabs');wrap.innerHTML='';
  // Urutkan bulan Jan–Des, bisa multi-tahun → sort by (year, monthIndex)
  const sorted=[...p.months].sort((a,b)=>{
    const ya=a.year||new Date().getFullYear(), yb=b.year||new Date().getFullYear();
    if(ya!==yb)return ya-yb;
    return MONTHS.indexOf(a.label)-MONTHS.indexOf(b.label);
  });
  sorted.forEach(m=>{
    const hasData=m.att!==''||m.shoot2!==''||m.beep!==''||m.eff!=='';
    const btn=document.createElement('button');
    btn.className='mtab'+(hasData?' has-data':'')+(m.id===curMonth?' active':'');
    // Tampilkan label + tahun jika ada lebih dari satu tahun unik
    const years=[...new Set(p.months.map(x=>x.year||new Date().getFullYear()))];
    btn.textContent=years.length>1?m.label.slice(0,3)+' \''+(String(m.year||new Date().getFullYear()).slice(2)):m.label;
    btn.title=m.label+' '+(m.year||new Date().getFullYear());
    btn.onclick=()=>{curMonth=m.id;renderMonthTabs(p);renderMonthForm(p,m)};
    wrap.appendChild(btn);
  });
  // Sync curMonth ke urutan baru jika perlu
  if(curMonth&&!p.months.find(m=>m.id===curMonth)&&sorted.length){curMonth=sorted[sorted.length-1].id;}
  if(sessionStorage.getItem("mo_role") !== "pelatih"){
    const ab=document.createElement('button');ab.className='add-month-btn';ab.textContent='+ Month';ab.onclick=()=>addMonth(p,ab);wrap.appendChild(ab);
  }
}

// Tahun aktif di picker (state persisten antar buka-tutup)
let _pickerYear = new Date().getFullYear();

function addMonth(p,triggerBtn){
  const old=document.getElementById('month-picker-wrap');
  if(old){old.remove();return}

  const picker=document.createElement('div');
  picker.id='month-picker-wrap';
  picker.style.cssText='position:fixed;background:#1E3270;border:1px solid rgba(245,197,24,.3);border-radius:12px;padding:12px;z-index:999;box-shadow:0 -4px 32px rgba(0,0,0,.7);min-width:260px';

  function buildPicker(){
    picker.innerHTML='';
    // ── Header tahun ──
    const hdr=document.createElement('div');
    hdr.style.cssText='display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;gap:8px';
    hdr.innerHTML=`
      <span style="font-size:.58rem;font-weight:700;color:#C4D4EF;text-transform:uppercase;letter-spacing:.1em">Select Month</span>
      <div style="display:flex;align-items:center;gap:6px">
        <button id="py-prev" style="width:24px;height:24px;border-radius:5px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.04);color:#C4D4EF;font-size:.85rem;cursor:pointer;display:flex;align-items:center;justify-content:center">‹</button>
        <span id="py-label" style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:1rem;color:#E8B800;min-width:44px;text-align:center">${_pickerYear}</span>
        <button id="py-next" style="width:24px;height:24px;border-radius:5px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.04);color:#C4D4EF;font-size:.85rem;cursor:pointer;display:flex;align-items:center;justify-content:center">›</button>
      </div>`;
    picker.appendChild(hdr);

    // ── Grid 12 bulan ──
    const grid=document.createElement('div');
    grid.style.cssText='display:grid;grid-template-columns:repeat(4,1fr);gap:5px';
    // Bulan yang sudah ada DI TAHUN INI
    const usedThisYear=new Set(p.months.filter(m=>(m.year||new Date().getFullYear())===_pickerYear).map(m=>m.label));
    const availCount=MONTHS.filter(mn=>!usedThisYear.has(mn)).length;
    MONTHS.forEach(mn=>{
      const isUsed=usedThisYear.has(mn);
      const btn=document.createElement('button');
      btn.disabled=isUsed;
      btn.title=isUsed?mn+' '+_pickerYear+' — sudah ditambahkan':mn+' '+_pickerYear+' — klik untuk tambah';
      // Tampilkan: nama bulan singkat + tanda ✓ jika sudah ada
      btn.innerHTML=isUsed
        ?`<div style="font-size:.7rem;font-weight:700;letter-spacing:.03em">${mn.slice(0,3)}</div><div style="font-size:.58rem;margin-top:1px;opacity:.7">✓ ada</div>`
        :`<div style="font-size:.72rem;font-weight:700;letter-spacing:.04em">${mn.slice(0,3)}</div>`;
      btn.style.cssText=[
        'padding:7px 4px;border-radius:7px;font-family:\'Barlow Condensed\',sans-serif;',
        'transition:background .15s;line-height:1;',
        isUsed
          ?'border:1px solid rgba(46,204,113,.15);background:rgba(46,204,113,.06);color:#2D6B4A;cursor:not-allowed;'
          :'border:1px solid rgba(245,197,24,.28);background:#1E3270;color:#E8B800;cursor:pointer;'
      ].join('');
      if(!isUsed){
        btn.onmouseover=()=>btn.style.background='rgba(245,197,24,.18)';
        btn.onmouseout=()=>btn.style.background='#1E3270';
        btn.onclick=()=>{
          picker.remove();
          const m=blankMonth(mn,_pickerYear);p.months.push(m);curMonth=m.id;
          renderMonthTabs(p);renderMonthForm(p,m);savePlayers();
          showToast(`✓ Bulan ${mn} ${_pickerYear} ditambahkan`);
        };
      }
      grid.appendChild(btn);
    });
    picker.appendChild(grid);

    // ── Info: sisa bulan tersedia ──
    const info=document.createElement('div');
    info.style.cssText='margin-top:9px;font-size:.59rem;color:#7A9BC8;text-align:center;border-top:1px solid rgba(255,255,255,.06);padding-top:8px';
    info.textContent=availCount===0
      ?'✓ Semua bulan sudah ditambahkan untuk tahun ini'
      :`${availCount} bulan tersedia · ${usedThisYear.size} sudah ada`;
    picker.appendChild(info);

    // ── Attach year nav ──
    picker.querySelector('#py-prev').onclick=(e)=>{e.stopPropagation();_pickerYear--;buildPicker()};
    picker.querySelector('#py-next').onclick=(e)=>{e.stopPropagation();_pickerYear++;buildPicker()};
  }

  buildPicker();
  document.body.appendChild(picker);

  // Posisikan di atas tombol trigger
  requestAnimationFrame(()=>{
    const rect=triggerBtn.getBoundingClientRect();
    const pH=picker.offsetHeight;
    const pW=picker.offsetWidth;
    picker.style.left=Math.min(rect.left, window.innerWidth-pW-10)+'px';
    picker.style.top=(rect.top - pH - 8)+'px';
  });

  setTimeout(()=>{
    document.addEventListener('click',function handler(e){
      if(!picker.contains(e.target)&&e.target!==triggerBtn){
        picker.remove();document.removeEventListener('click',handler);
      }
    });
  },0);
}
function renderMonthForm(p,m){
  const area=document.getElementById('month-form-area');
  const ilH=p.gender==='Putra'?'Putra: ≤15.2=5 | 15.3-16.1=4 | 16.2-18.1=3 | 18.2-19.3=2 | ≥19.4=1':'Putri: ≤17.0=5 | 17.1-17.9=4 | 18.0-21.7=3 | 21.8-23.0=2 | ≥23.1=1';
  const teamKey=playerTeamKey(p);
  const mYear=m.year||new Date().getFullYear();
  const teamSessions=sessionsForTeam(teamKey).filter(s=>s.month===m.label&&(s.year||new Date().getFullYear())===mYear);
  const hasAbsData=teamSessions.length>0;
  const attField=hasAbsData
    ?`<input class="inp-num" type="number" id="f-att" readonly style="opacity:.65;cursor:not-allowed" value="${m.att}"/><span class="inp-unit">%</span><span class="inp-hint" style="color:#2ECC71">🔗 dari absensi · ${teamSessions.length} sesi</span>`
    :`<input class="inp-num" type="number" id="f-att" min="0" max="100" placeholder="0–100" value="${m.att}" oninput="liveUpdate()"/><span class="inp-unit">%</span><span class="inp-hint">≥90=25 | 80-89=20 | 70-79=15 | 60-69=10 | 50-59=5 | &lt;50=1</span>`;
  const mYearLabel=`${m.label} ${mYear}`;
  // Backward compat: hitung % dari made/att jika tersedia, fallback ke % langsung
  const pct2  =(+m.shoot2Att >0)?Math.round((+m.shoot2Made||0)/(+m.shoot2Att)*100):'';
  const pct3  =(+m.shoot3Att >0)?Math.round((+m.shoot3Made||0)/(+m.shoot3Att)*100):'';
  const pctFT =(+m.ftAtt     >0)?Math.round((+m.ftMade   ||0)/(+m.ftAtt)    *100):'';
  // Tampilkan nilai awal di span pct (dari made/att atau legacy %)
  const disp2 =pct2!==''?pct2+'%':(m.shoot2?m.shoot2+'%':'—');
  const disp3 =pct3!==''?pct3+'%':(m.shoot3?m.shoot3+'%':'—');
  const dispFT=pctFT!==''?pctFT+'%':(m.shootFT?m.shootFT+'%':'—');
  area.innerHTML=`<div class="month-card fade-up">
  <!-- Sub-tabs -->
  <div class="asmt-tabs">
    <button class="asmt-tab active" onclick="switchAsmtTab('attendance',this)">📅 Attendance</button>
    <button class="asmt-tab" onclick="switchAsmtTab('shooting',this)">🎯 Shooting</button>
    <button class="asmt-tab" onclick="switchAsmtTab('physical',this)">🏃 Physical</button>
    ${p.inRoster?`<button class="asmt-tab" onclick="switchAsmtTab('scores',this)">🏆 Scores</button>`:''}
  </div>

  <!-- ── ATTENDANCE ── -->
  <div class="asmt-panel" id="asmt-attendance">
    <div class="mc-head"><span class="mc-title">🗓 Attendance — ${mYearLabel}</span><span class="mc-pts">Max 25 pts</span></div>
    <div class="inp-row"><span class="inp-label">Attendance %</span>${attField}<span class="inp-pts-live" id="lv-att">—</span></div>
  </div>

  <!-- ── SHOOTING ── -->
  <div class="asmt-panel" id="asmt-shooting" style="display:none">
    <div class="mc-head"><span class="mc-title">🎯 Shooting Test — ${mYearLabel}</span><span class="mc-pts">Max 15 pts</span></div>
    <div style="font-size:.62rem;color:#7A9BC8;margin-bottom:12px">Masukkan Made dan Attempt. Persentase &amp; skor dihitung otomatis.</div>
    <div class="shoot-grid-hdr">
      <span style="font-size:.59rem;color:#7A9BC8;text-transform:uppercase;letter-spacing:.08em">Shot Type</span>
      <span style="font-size:.59rem;color:#7A9BC8;text-align:center">Made</span>
      <span></span>
      <span style="font-size:.59rem;color:#7A9BC8;text-align:center">Attempt</span>
      <span style="font-size:.59rem;color:#E8B800;text-align:center">%</span>
      <span style="font-size:.59rem;color:#7A9BC8;text-align:right">Score</span>
    </div>
    ${[
      ['2-Point',  'f-2pt', m.shoot2Made||'', m.shoot2Att||'', disp2,  '≥70=5 | 50-69=4 | 30-49=3 | 10-29=2 | &lt;10=1', 'lv-2pt'],
      ['3-Point',  'f-3pt', m.shoot3Made||'', m.shoot3Att||'', disp3,  '≥50=5 | 40-49=4 | 30-39=3 | 20-29=2 | &lt;20=1', 'lv-3pt'],
      ['Free Throw','f-ft', m.ftMade   ||'', m.ftAtt    ||'', dispFT, '≥90=5 | 70-89=4 | 50-69=3 | 30-49=2 | &lt;30=1', 'lv-ft']
    ].map(([lbl,id,made,att,pctDisp,hint,lvId])=>`
    <div class="shoot-grid">
      <span style="font-size:.73rem;font-weight:600;color:#C4D4EF">${lbl}</span>
      <input class="inp-num" id="${id}-made" type="number" min="0" max="999" placeholder="0" value="${made}" oninput="liveUpdate()" style="text-align:center"/>
      <span style="text-align:center;color:#7A9BC8;font-size:.9rem;font-weight:700">/</span>
      <input class="inp-num" id="${id}-att"  type="number" min="0" max="999" placeholder="0" value="${att}"  oninput="liveUpdate()" style="text-align:center"/>
      <span id="${id}-pct" style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:.95rem;color:#E8B800;text-align:center">${pctDisp}</span>
      <span class="inp-pts-live" id="${lvId}" style="text-align:right">—</span>
    </div>
    <div class="shoot-hint">${hint}</div>`).join('')}
  </div>

  <!-- ── PHYSICAL ── -->
  <div class="asmt-panel" id="asmt-physical" style="display:none">
    <div class="mc-head"><span class="mc-title">🏃 Physical Test — ${mYearLabel}</span><span class="mc-pts">Max 15 pts · setiap 2–3 bln</span></div>
    <div class="inp-row"><span class="inp-label">Beep Test</span><input class="inp-num" type="number" id="f-beep" min="1" max="21" placeholder="Level" value="${m.beep}" oninput="liveUpdate()"/><span class="inp-unit">Lvl</span>&nbsp;<input class="inp-num" type="number" id="f-shuttle" min="1" max="20" placeholder="Shuttle" value="${m.shuttle||''}" oninput="liveUpdate()" style="width:70px"/><span class="inp-unit">Sht</span><span class="inp-hint">≥10=10 | 9=8 | 8=6 | 7=4 | &lt;7=2</span><span class="inp-pts-live" id="lv-beep">—</span></div>
    <div class="inp-row"><span class="inp-label">Illinois</span><input class="inp-num" type="number" id="f-ill" min="10" max="40" step="0.1" placeholder="Seconds" value="${m.illinois}" oninput="liveUpdate()"/><span class="inp-unit">s</span><span class="inp-hint">${ilH}</span><span class="inp-pts-live" id="lv-ill">—</span></div>
    <div class="inp-row"><span class="inp-label">VO2max</span><input class="inp-num" type="number" id="f-vo2" min="10" max="80" step="0.1" placeholder="—" value="${m.vo2||''}" readonly style="opacity:.75;cursor:default;background:rgba(62,207,237,0.06);border-color:rgba(62,207,237,0.2);width:72px"/><span style="font-size:.6rem;color:#7A9BC8;flex-shrink:0">ml/kg/min</span><span class="inp-hint" style="color:#5ABFE0">⚡ Auto-kalkulasi (Léger 1988)</span><span class="inp-pts-live" id="lv-vo2" style="color:#3ECFED">—</span></div>
  </div>

  <!-- ── SCORES ── -->
  <div class="asmt-panel" id="asmt-scores" style="display:none">
    ${p.inRoster?`
    <div class="mc-head"><span class="mc-title">🏆 Scrimmage EFF — ${mYearLabel}</span><span class="mc-pts">Max 25 pts</span></div>
    <div class="inp-row"><span class="inp-label">EFF Score</span><input class="inp-num" type="number" id="f-eff" min="0" max="60" step="0.1" placeholder="EFF" value="${m.eff}" oninput="liveUpdate()"/><span class="inp-unit">eff</span><span class="inp-hint">≥15=25 | 10-14.9=20 | 5-9.9=15 | 1-4.9=10 | &lt;1=5</span><span class="inp-pts-live" id="lv-eff">—</span></div>
    <div class="sec-div"></div>
    <div class="mc-head"><span class="mc-title">📋 Coach Rubric</span><span class="mc-pts">Max 20 pts</span></div>
    <div class="inp-row" style="flex-wrap:wrap;gap:14px">
      ${['coach','hustle','iq','leadership'].map((cat,ci)=>{
        const lb=['Coachability','Hustle','Basketball IQ','Leadership'];
        return `<div><div style="font-size:.59rem;color:#C4D4EF;font-weight:600;text-transform:uppercase;letter-spacing:.07em;margin-bottom:4px">${lb[ci]}</div>
          <div class="rub-stars" id="rub-${cat}">${[1,2,3,4,5].map(v=>`<button class="rub-btn${m[cat]>=v?' on':''}" data-cat="${cat}" data-val="${v}" onclick="setRub('${cat}',${v})">${v}</button>`).join('')}</div></div>`;
      }).join('')}
      <span class="inp-pts-live" id="lv-rub" style="margin-left:auto;align-self:flex-end">—</span>
    </div>`
    :'<div class="locked-msg">🔒 Scrimmage &amp; Rubric hanya untuk Roster 12. Aktifkan toggle di atas.</div>'}
  </div>

  <!-- Save/Delete -->
  <div style="display:flex;gap:9px;flex-wrap:wrap;margin-top:16px;padding-top:12px;border-top:1px solid rgba(255,255,255,.06)">
    <button class="btn-save" onclick="saveMonth()">💾 Save ${m.label}</button>
    <button class="btn-del" onclick="deleteMonth('${m.id}')">Delete Month</button>
  </div>
</div>`;
  // Safety: pelatih tidak bisa edit apapun di Input Data
  if(sessionStorage.getItem("mo_role") === "pelatih"){
    const warn = document.createElement('div');
    warn.style.cssText = 'padding:9px 13px;background:rgba(224,96,48,0.08);border:1px dashed rgba(224,96,48,0.3);border-radius:8px;color:#FDBA74;font-size:.75rem;margin-bottom:12px;display:flex;align-items:center;gap:7px';
    warn.innerHTML = '<span style="font-size:1rem">🔒</span> Read-only mode — Coaches cannot edit player data.';
    area.insertBefore(warn, area.firstChild);
    area.querySelectorAll('input,select,button').forEach(function(el){
      el.disabled = true;
      if(el.tagName !== 'BUTTON'){ el.style.opacity = '0.55'; el.style.cursor = 'not-allowed'; }
      else { el.style.display = 'none'; }
    });
  }
  liveUpdate();
}
function setRub(cat,val){
  if(!curId||!curMonth)return;
  const p=players.find(x=>x.id===curId),m=p.months.find(x=>x.id===curMonth);
  m[cat]=val;
  document.querySelectorAll(`#rub-${cat} .rub-btn`).forEach(b=>b.className='rub-btn'+(+b.dataset.val<=val?' on':''));
  liveUpdate();
}
function switchAsmtTab(tab, btn){
  document.querySelectorAll('.asmt-panel').forEach(p=>p.style.display='none');
  document.querySelectorAll('.asmt-tab').forEach(b=>b.classList.remove('active'));
  const panel=document.getElementById('asmt-'+tab);
  if(panel) panel.style.display='';
  if(btn) btn.classList.add('active');
  liveUpdate();
}
function liveUpdate(){
  const g=(id,def='')=>{const el=document.getElementById(id);return el?el.value:def};
  const p=curId?players.find(x=>x.id===curId):null;
  const m=(p&&curMonth)?p.months.find(x=>x.id===curMonth):null;
  const gender=p?.gender??'Putra',inR=p?.inRoster??false;
  const setLv=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=v!==null?v+'pt':'—'};
  setLv('lv-att',g('f-att')!==''?sAtt(g('f-att')):null);

  // Shooting: hitung % dari made/attempt, update span pct
  const calcShootPct=(madeId,attId,pctSpanId)=>{
    const made=+g(madeId)||0, att=+g(attId)||0;
    // Validasi: made tidak boleh melebihi att
    const mEl=document.getElementById(madeId);
    if(mEl){if(att>0&&made>att){mEl.style.borderColor='rgba(239,68,68,0.7)';mEl.title='⚠ Made tidak boleh melebihi Attempt!';}else{mEl.style.borderColor='';mEl.title='';}}
    const pct=att>0?Math.round(made/att*100):null;
    const el=document.getElementById(pctSpanId);
    if(el) el.textContent=pct!==null?pct+'%':'—';
    return pct;
  };
  const pct2 =calcShootPct('f-2pt-made','f-2pt-att','f-2pt-pct');
  const pct3 =calcShootPct('f-3pt-made','f-3pt-att','f-3pt-pct');
  const pctFT=calcShootPct('f-ft-made', 'f-ft-att', 'f-ft-pct');
  setLv('lv-2pt',  pct2 !==null?s2PT(pct2) :null);
  setLv('lv-3pt',  pct3 !==null?s3PT(pct3) :null);
  setLv('lv-ft',   pctFT!==null?sFT(pctFT) :null);

  setLv('lv-beep',g('f-beep')!==''?sBeep(g('f-beep')):null);
  setLv('lv-ill',g('f-ill')!==''?sIll(g('f-ill'),gender):null);
  // Auto-calculate VO2max from Beep Level + Shuttle (Léger et al. 1988)
  {const bv=g('f-beep'),sv=g('f-shuttle');
   const calc=bv!==''?calcVO2max(bv,sv):'';
   const fvo2=document.getElementById('f-vo2');if(fvo2)fvo2.value=calc;
   const vo2v=calc;const vo2el=document.getElementById('lv-vo2');
   if(vo2el){if(vo2v!==''){const v=+vo2v;vo2el.textContent=v>=55?'Elite':v>=48?'Good':v>=38?'Avg':'Low'}else vo2el.textContent='—'}}

  if(inR){setLv('lv-eff',g('f-eff')!==''?sEff(g('f-eff')):null);setLv('lv-rub',m?sRub(m):null)}
  if(p)updateStrip(p);
}
function saveMonth(){
  if(!curId||!curMonth){showToast('Pilih pemain dan bulan terlebih dahulu','err');return}
  // Validasi Made <= Att
  var _gv=function(id){var el=document.getElementById(id);return el?+el.value||0:0;};
  var _ck=[[_gv('f-2pt-made'),_gv('f-2pt-att'),'2-Point'],[_gv('f-3pt-made'),_gv('f-3pt-att'),'3-Point'],[_gv('f-ft-made'),_gv('f-ft-att'),'Free Throw']];
  for(var _i=0;_i<_ck.length;_i++){if(_ck[_i][1]>0&&_ck[_i][0]>_ck[_i][1]){showToast('⚠ '+_ck[_i][2]+': Made ('+_ck[_i][0]+') tidak boleh melebihi Attempt ('+_ck[_i][1]+')','err');return;}}
  const p=players.find(x=>x.id===curId),m=p.months.find(x=>x.id===curMonth);
  const g=(id)=>{const el=document.getElementById(id);return el?el.value:''};
  // Hanya simpan att dari form jika field tidak readonly (tidak ada data absensi bulan ini)
  const attEl=document.getElementById('f-att');
  if(attEl && !attEl.readOnly) m.att=g('f-att');
  // else: m.att sudah di-sync dari absensi, jangan timpa
  // Shooting: simpan made/att dan hitung % untuk scoring (backward compat)
  const s2m=+(g('f-2pt-made')||0), s2a=+(g('f-2pt-att')||0);
  const s3m=+(g('f-3pt-made')||0), s3a=+(g('f-3pt-att')||0);
  const ftm=+(g('f-ft-made') ||0), fta=+(g('f-ft-att') ||0);
  m.shoot2Made=g('f-2pt-made'); m.shoot2Att=g('f-2pt-att');
  m.shoot3Made=g('f-3pt-made'); m.shoot3Att=g('f-3pt-att');
  m.ftMade    =g('f-ft-made'); m.ftAtt    =g('f-ft-att');
  // % untuk scoring: hitung dari made/att. Jika Att dikosongkan, bersihkan nilai lama.
  m.shoot2  = s2a>0 ? String(Math.round(s2m/s2a*100)) : '';
  m.shoot3  = s3a>0 ? String(Math.round(s3m/s3a*100)) : '';
  m.shootFT = fta>0 ? String(Math.round(ftm/fta*100))  : '';
  m.beep=g('f-beep');m.shuttle=g('f-shuttle')||'';m.illinois=g('f-ill');
  m.vo2=m.beep?calcVO2max(m.beep,m.shuttle):''; // auto-calculated
  if(p.inRoster)m.eff=g('f-eff');
  renderMonthTabs(p);updateStrip(p);
  savePlayers();
  showToast(`✓ ${m.label} data for ${escHtml(p.nama)} saved!`);
}
function deleteMonth(mid){
  if(!curId)return;const p=players.find(x=>x.id===curId);
  if(!confirm('Delete this month\'s data?'))return;
  p.months=p.months.filter(m=>m.id!==mid);
  curMonth=p.months.length?p.months[p.months.length-1].id:null;
  renderMonthTabs(p);
  if(curMonth) renderMonthForm(p,p.months.find(m=>m.id===curMonth));
  else {
    const area=document.getElementById('month-form-area');
    if(area) area.innerHTML='<div style="padding:28px 16px;text-align:center;color:#7A9BC8;font-size:.82rem;line-height:1.8">'
      +'<div style="font-size:2rem;margin-bottom:8px">📅</div>'
      +'<div style="font-weight:600;color:#C4D4EF;margin-bottom:4px">Belum ada data bulan</div>'
      +'<div>Klik <strong style="color:#E8B800">+ Month</strong> di atas untuk mulai menambahkan bulan.</div>'
      +'</div>';
  }
  updateStrip(p);
  savePlayers();showToast('Month deleted');
}
function updateStrip(p){
  const s=totals(p);
  document.getElementById('ts-total').textContent=s.total;
  document.getElementById('ts-att').textContent=s.att+' pts';
  document.getElementById('ts-shoot').textContent=s.shoot+' pts';
  document.getElementById('ts-phys').textContent=s.phys+' pts';
  const scR=document.getElementById('ts-scrim-row'),rbR=document.getElementById('ts-rub-row');
  if(p.inRoster){scR.style.display='flex';rbR.style.display='flex';document.getElementById('ts-scrim').textContent=s.scrim+' pts';document.getElementById('ts-rub').textContent=s.rubric+' pts'}
  else{scR.style.display='none';rbR.style.display='none'}
  const bar=document.getElementById('ts-bar');
  const pct=Math.min((s.total/Math.max(100*p.months.length/3,1))*100,100);
  bar.style.width=pct+'%';
  bar.style.background=pct>=70?'linear-gradient(90deg,#B8750A,#F5C518)':pct>=45?'linear-gradient(90deg,#C04020,#E06030)':'#5E78B8';
  const mb=document.getElementById('ts-monthly');mb.innerHTML='';
  p.months.forEach(m=>{const ms=scoreMonth(m,p.gender,p.inRoster);const row=document.createElement('div');row.className='mb-row';row.innerHTML=`<span class="mb-month">${m.label}</span><span class="mb-score">${ms.total} pts</span>`;mb.appendChild(row)});
}

// ════════════ ROSTER ════════════

// Helper: kuota roster per tim (max 12 per tim)
const ROSTER_GROUPS=[
  {key:'sma-m', label:'Senior Boys', filter:p=>!p.__absSessions&&p.team==='SMA'&&p.gender==='Putra'},
  {key:'sma-f', label:'Senior Girls', filter:p=>!p.__absSessions&&p.team==='SMA'&&p.gender==='Putri'},
  {key:'smp-m', label:'Junior Boys', filter:p=>!p.__absSessions&&p.team==='SMP'&&p.gender==='Putra'},

];
function rosterGroupOf(p){
  return ROSTER_GROUPS.find(g=>g.filter(p))||null;
}
function rosterCountForGroup(groupKey){
  const g=ROSTER_GROUPS.find(x=>x.key===groupKey);
  if(!g)return 0;
  return players.filter(p=>p.inRoster&&g.filter(p)).length;
}

function renderRosterView(){
  // Update header chip
  const chipParts=ROSTER_GROUPS.map(g=>{
    const n=rosterCountForGroup(g.key);
    return `${g.label.replace(' ','\u00A0')}\u00A0${n}/12`;
  });
  document.getElementById('roster-count-in').textContent=chipParts.join(' · ');

  ROSTER_GROUPS.forEach(({key,filter})=>{
    const inP=players.filter(p=>p.inRoster&&filter(p)).sort((a,b)=>totals(b).total-totals(a).total);
    const outP=players.filter(p=>!p.inRoster&&filter(p)).sort((a,b)=>totals(b).total-totals(a).total);
    const n=inP.length;
    const cnt=document.getElementById('roster-count-'+key);
    if(cnt)cnt.textContent=n+'/12';

    // Dalam Roster list
    const inL=document.getElementById('roster-in-'+key);
    if(!inL)return;
    inL.innerHTML='';
    inP.forEach((p,i)=>{
      const s=totals(p);
      const d=document.createElement('div');d.className='roster-player-row';
      d.innerHTML=`<div style="font-family:'Barlow Condensed',sans-serif;font-weight:900;font-size:.95rem;color:#E8B800;width:18px;text-align:center;flex-shrink:0">${i+1}</div>
        <div style="flex:1;min-width:0">
          <div style="font-weight:600;font-size:.8rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(p.nama)}</div>
          <div style="font-size:.58rem;color:#C4D4EF;margin-top:2px">${escHtml(p.kelas)}</div>
        </div>
        <div style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:1rem;color:#E8B800;flex-shrink:0">${s.total}</div>
        <span class="pill-sel pill" style="font-size:.58rem;padding:2px 6px" onclick="removeFromRoster('${p.id}')">✕</span>`;
      inL.appendChild(d);
    });
    if(!inP.length)inL.innerHTML='<div style="font-size:.72rem;color:#7A9BC8;padding:8px 0;font-style:italic">None yet</div>';

    // Belum Dipilih list
    const outL=document.getElementById('roster-out-'+key);
    if(!outL)return;
    outL.innerHTML='';
    const isFull=n>=12;
    outP.forEach(p=>{
      const s=totals(p);
      const d=document.createElement('div');d.className='roster-player-row';
      d.innerHTML=`<div style="flex:1;min-width:0">
          <div style="font-weight:600;font-size:.78rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(p.nama)}</div>
          <div style="font-size:.58rem;color:#C4D4EF;margin-top:2px">${escHtml(p.kelas)}</div>
        </div>
        <div style="font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:.9rem;color:#C4D4EF;flex-shrink:0">${s.total}</div>
        ${isFull
          ?`<span class="pill" style="font-size:.56rem;padding:2px 5px;background:rgba(239,68,68,.08);color:#FCA5A5;border:1px solid rgba(239,68,68,.2);cursor:default">12/12</span>`
          :`<span class="pill-sel pill" style="font-size:.56rem;padding:2px 5px" onclick="addToRoster('${p.id}')">+</span>`
        }`;
      outL.appendChild(d);
    });
    if(!outP.length)outL.innerHTML='<div style="font-size:.72rem;color:#7A9BC8;padding:8px 0;font-style:italic">All selected</div>';
  });
}

function addToRoster(id){
  const p=players.find(x=>x.id===id);if(!p)return;
  const grp=rosterGroupOf(p);
  if(!grp){showToast('Player group not recognized','err');return}
  const n=rosterCountForGroup(grp.key);
  if(n>=12){showToast(`Roster ${grp.label} is full (12/12)`,'err');return}
  p.inRoster=true;savePlayers();renderRosterView();showToast(`${escHtml(p.nama)} added to roster ✓`);
}
function removeFromRoster(id){
  players.find(x=>x.id===id).inRoster=false;savePlayers();renderRosterView();showToast('Player removed from roster');
}
function autoSelectTop12(){
  // Reset semua roster dulu
  players.filter(p=>!p.__absSessions).forEach(p=>p.inRoster=false);
  // Per grup: ambil top 12 dari masing-masing tim
  ROSTER_GROUPS.forEach(({filter,label})=>{
    const grpPlayers=[...players].filter(p=>filter(p)&&!p.__absSessions)
      .sort((a,b)=>totals(b).total-totals(a).total);
    grpPlayers.slice(0,12).forEach(p=>p.inRoster=true);
  });
  savePlayers();renderRosterView();showToast('Auto-selected top 12 per team ✓');
}
function clearRoster(){
  if(!confirm('Clear all roster selections?'))return;
  players.filter(p=>!p.__absSessions).forEach(p=>p.inRoster=false);
  savePlayers();renderRosterView();showToast('Roster cleared');
}

// ════════════ CRUD ════════════
function openModal(){document.getElementById('m-name').value='';document.getElementById('m-class').value='';document.getElementById('modal-bg').classList.add('open')}
function closeModal(){document.getElementById('modal-bg').classList.remove('open')}
function confirmAdd(){
  const nama=document.getElementById('m-name').value.trim(),kelas=document.getElementById('m-class').value.trim();
  const [team,gender]=(document.getElementById('m-teamgender').value||'SMA|Putra').split('|');
  if(!nama||!kelas){showToast('Name & grade are required','err');return}
  const p={id:pid(),nama,kelas,gender,team,inRoster:false,months:[],attendance:{}};
  players.push(p);savePlayers();closeModal();renderInputView();loadPlayer(p.id);showToast(nama+' added ✓');
}
function deletePlayer(){
  if(!curId)return;const p=players.find(x=>x.id===curId);
  if(!confirm('Delete '+escHtml(p.nama)+'?'))return;
  players=players.filter(x=>x.id!==curId);curId=null;curMonth=null;
  savePlayers();renderInputView();hideRight();showToast('Player deleted');
}

// ════════════ ASSESSMENT VIEW ════════════
var _asmTeam='SMA-Putra',_asmYear=new Date().getFullYear(),_asmMonth=null;

function renderAssessmentView(){
  document.getElementById('asmt-year-label').textContent=_asmYear;
  // Re-activate saved month chip if any
  document.querySelectorAll('.asmt-month-chip').forEach(function(b){
    b.classList.toggle('active',b.dataset.m===_asmMonth);
  });
  if(_asmMonth) renderAsmTable();
  // Role: pelatih tidak bisa save
  var role=sessionStorage.getItem('mo_role')||'admin';
  var myTim=sessionStorage.getItem('mo_tim')||'';
  var saveBar=document.getElementById('asmt-save-bar');
  var saveBtnTop=document.getElementById('asmt-save-btn');
  if(role==='pelatih'){
    if(saveBar) saveBar.style.display='none';
    if(saveBtnTop) saveBtnTop.style.display='none';
    // Scope team tabs if pelatih scoped
    if(myTim){
      var tabMap={'SMA-Putra':'SMA-Putra','SMA-Putri':'SMA-Putri','SMP':'SMP','SMP-Putra':'SMP'};
      var mapped=tabMap[myTim]||myTim;
      setAsmTeam(mapped,document.querySelector('[data-ateam="'+mapped+'"]'));
      document.querySelectorAll('[data-ateam]').forEach(function(b){
        b.style.display=(b.dataset.ateam===mapped)?'':'none';
      });
    }
  }
}

function setAsmTeam(team,btn){
  _asmTeam=team;
  document.querySelectorAll('[data-ateam]').forEach(function(b){b.classList.remove('active')});
  if(btn) btn.classList.add('active');
  // Reset bulan saat ganti kategori — user harus pilih bulan secara eksplisit per kategori
  _asmMonth=null;
  document.querySelectorAll('.asmt-month-chip').forEach(function(b){b.classList.remove('active')});
  var area=document.getElementById('asmt-table-area');
  if(area) area.innerHTML='<div class="asmt-no-month">← Pilih bulan di atas</div>';
}

function changeAsmYear(d){
  _asmYear+=d;
  document.getElementById('asmt-year-label').textContent=_asmYear;
  if(_asmMonth) renderAsmTable();
}

function selectAsmMonth(m,btn){
  _asmMonth=m;
  document.querySelectorAll('.asmt-month-chip').forEach(function(b){b.classList.remove('active')});
  if(btn) btn.classList.add('active');
  renderAsmTable();
}

function _asmTeamPlayers(){
  var parts=_asmTeam.split('-');
  var tim=parts[0],gen=parts[1]||null;
  return players.filter(function(p){
    if(p.__absSessions) return false;
    if(p.team!==tim) return false;
    if(gen && p.gender!==gen) return false;
    return true;
  }).sort(function(a,b){return a.nama.localeCompare(b.nama)});
}

function _asmFindOrNull(p){
  // Find existing month record for current month+year selection
  return p.months.find(function(m){return m.label===_asmMonth&&(m.year||new Date().getFullYear())===_asmYear})||null;
}

function asmLivePct(pid,type){
  var made=+(document.getElementById('asmt-'+pid+'-'+type+'-made')||{value:0}).value||0;
  var att =+(document.getElementById('asmt-'+pid+'-'+type+'-att') ||{value:0}).value||0;
  var pctEl=document.getElementById('asmt-'+pid+'-'+type+'-pct');
  if(!pctEl) return;
  pctEl.textContent=att>0?(Math.round(made/att*100)+'%'):'—';
  asmAutoSave();
}

function renderAsmTable(){
  var area=document.getElementById('asmt-table-area');
  var saveBar=document.getElementById('asmt-save-bar');
  var saveCount=document.getElementById('asmt-save-count');
  var grp=_asmTeamPlayers();
  var role=sessionStorage.getItem('mo_role')||'admin';
  var readOnly=role==='pelatih';

  if(!_asmMonth){area.innerHTML='<div class="asmt-no-month">← Pilih bulan di atas</div>';return;}

  var mLabel=_asmMonth+' '+_asmYear;
  var hdrColStyle='padding:6px 4px;font-size:.6rem;color:#7A9BC8;text-transform:uppercase;letter-spacing:.07em;text-align:center;font-weight:600;border-bottom:1px solid rgba(255,255,255,.06)';
  var catHdrStyle='text-align:center;padding:6px 4px;font-size:.62rem;font-weight:700;border-bottom:1px solid rgba(255,255,255,.1)';

  var rows=grp.map(function(p){
    var m=_asmFindOrNull(p);
    // Pre-populate from existing data
    var s2m=m?m.shoot2Made||'':'', s2a=m?m.shoot2Att||'':'';
    var s3m=m?m.shoot3Made||'':'', s3a=m?m.shoot3Att||'':'';
    var ftm=m?m.ftMade||'':'',     fta=m?m.ftAtt||'':'';
    var beep=m?m.beep||'':'', ill=m?m.illinois||'':'';
    // Compute stored pct display
    var p2 =(+s2a>0)?Math.round((+s2m||0)/(+s2a)*100)+'%':(m&&m.shoot2?m.shoot2+'%':'—');
    var p3 =(+s3a>0)?Math.round((+s3m||0)/(+s3a)*100)+'%':(m&&m.shoot3?m.shoot3+'%':'—');
    var pft=(+fta>0)?Math.round((+ftm||0)/(+fta)*100)+'%':(m&&m.shootFT?m.shootFT+'%':'—');
    var ro=readOnly?'disabled':'';
    var existsBadge=m?'<span style="font-size:.55rem;color:#2ECC71;margin-left:4px">●</span>':'';
    function shotCell(id,madeV,attV,pctV){
      var dis=ro?'disabled':'';
      var sty=readOnly?'opacity:.5;cursor:not-allowed':'';
      return '<td class="asmt-shot-cell">'
        +'<div class="asmt-shot-row">'
        +'<input class="asmt-inp" id="asmt-'+p.id+'-'+id+'-made" data-pid="'+p.id+'" data-type="'+id+'" type="number" min="0" max="999" placeholder="M" value="'+madeV+'" oninput="asmLivePct(this.dataset.pid,this.dataset.type)" '+dis+' style="'+sty+'"/>'
        +'<span class="asmt-shot-sep">/</span>'
        +'<input class="asmt-inp" id="asmt-'+p.id+'-'+id+'-att" data-pid="'+p.id+'" data-type="'+id+'" type="number" min="0" max="999" placeholder="A" value="'+attV+'" oninput="asmLivePct(this.dataset.pid,this.dataset.type)" '+dis+' style="'+sty+'"/>'
        +'</div>'
        +'<div class="asmt-pct-badge" id="asmt-'+p.id+'-'+id+'-pct">'+pctV+'</div>'
        +'</td>';
    }
    return '<tr>'
      +'<td style="padding:6px 10px;min-width:110px;border-bottom:1px solid rgba(255,255,255,.04)">'
        +'<div class="asmt-player-name">'+p.nama+existsBadge+'</div>'
        +'<div class="asmt-player-cat">'+(p.grade||'')+(p.grade&&p.gender?' · ':'')+((p.gender==='Putra'?'🔵':'🟠'))+' '+(p.team||'')+'</div>'
      +'</td>'
      +shotCell('2pt',s2m,s2a,p2)
      +shotCell('3pt',s3m,s3a,p3)
      +shotCell('ft', ftm,fta,pft)
      +'<td class="asmt-shot-cell" style="white-space:nowrap">'
        +'<input class="asmt-phys-inp" id="asmt-'+p.id+'-beep" data-pid="'+p.id+'" type="number" min="1" max="21" step="1" placeholder="Lvl" value="'+beep+'" '+ro+' style="width:36px;'+(readOnly?'opacity:.5;cursor:not-allowed':'')+';" oninput="asmLiveVO2(this.dataset.pid)"/>'
        +' <input class="asmt-phys-inp" id="asmt-'+p.id+'-shuttle" data-pid="'+p.id+'" type="number" min="1" max="20" step="1" placeholder="Sht" value="'+(m?m.shuttle||'':'')+'" '+ro+' style="width:30px;'+(readOnly?'opacity:.5;cursor:not-allowed':'')+';" oninput="asmLiveVO2(this.dataset.pid)"/>'
        +'</td>'
      +'<td class="asmt-shot-cell" style="text-align:center;min-width:50px"><span id="asmt-'+p.id+'-vo2disp" style="color:#3ECFED;font-family:Barlow Condensed,sans-serif;font-weight:700;font-size:.82rem">'+(m&&m.vo2&&+m.vo2>0?parseFloat(m.vo2).toFixed(1):'—')+'</span></td>'
      +'<td class="asmt-shot-cell"><input class="asmt-phys-inp" id="asmt-'+p.id+'-ill" type="number" min="10" max="40" step="0.1" placeholder="Sec" value="'+ill+'" '+ro+' style="'+(readOnly?'opacity:.5;cursor:not-allowed':'')+'"/></td>'
      +'</tr>';
  }).join('');

  var noData=grp.length===0?'<tr><td colspan="6" style="text-align:center;padding:24px;color:#5A7AA8;font-size:.78rem">Tidak ada pemain di kategori ini</td></tr>':'';
  var existCount=grp.filter(function(p){return _asmFindOrNull(p)!==null;}).length;
  if(saveCount) saveCount.textContent=existCount>0?existCount+' pemain sudah punya data bulan ini':'';

  area.innerHTML='<div class="asmt-table-wrap">'
    +'<table class="asmt-tbl">'
    +'<thead>'
    +'<tr>'
    +'<th rowspan="2" style="text-align:left;padding:8px 10px;color:#E8B800;font-size:.65rem;text-transform:uppercase;letter-spacing:.08em;border-right:1px solid rgba(255,255,255,.06)">Player<br><span style="color:#5A7AA8;font-weight:400">'+mLabel+'</span></th>'
    +'<th colspan="3" style="'+catHdrStyle+';color:#3ECFED">🎯 Shooting Test</th>'
    +'<th colspan="3" style="'+catHdrStyle+';color:#2ECC71;border-left:1px solid rgba(255,255,255,.06)">🏃 Physical Test</th>'
    +'</tr>'
    +'<tr>'
    +'<th style="'+hdrColStyle+'">2-Point<br>Made / Att</th>'
    +'<th style="'+hdrColStyle+'">3-Point<br>Made / Att</th>'
    +'<th style="'+hdrColStyle+'">Free Throw<br>Made / Att</th>'
    +'<th style="'+hdrColStyle+';border-left:1px solid rgba(255,255,255,.06)">Beep Lvl<br>+ Shuttle</th>'
    +'<th style="'+hdrColStyle+';color:#3ECFED">VO2max<br><span style=\'font-size:.52rem;opacity:.75\'>ml/kg/min</span></th>'
    +'<th style="'+hdrColStyle+'">Illinois<br>Seconds</th>'
    +'</tr>'
    +'</thead>'
    +'<tbody>'+rows+noData+'</tbody>'
    +'</table>'
    +'</div>';

  if(saveBar && !readOnly) saveBar.style.display=grp.length>0?'flex':'none';
}

function asmLiveVO2(pid){
  var bel=document.getElementById('asmt-'+pid+'-beep');
  var sel=document.getElementById('asmt-'+pid+'-shuttle');
  var disp=document.getElementById('asmt-'+pid+'-vo2disp');
  if(!bel||!disp) return;
  var vo2=calcVO2max(bel.value,sel?sel.value:'');
  disp.textContent=vo2!==''?parseFloat(vo2).toFixed(1):'—';
  asmAutoSave();
}

// Auto-save assessment: debounce 1.5 detik setelah user selesai mengetik
function asmAutoSave(){
  var role=sessionStorage.getItem('mo_role')||'admin';
  if(role==='pelatih') return; // pelatih tidak bisa save
  var info=document.getElementById('asmt-save-info');
  if(info){info.style.color='#E8B800';info.textContent='● Menyimpan...';}
  clearTimeout(window._asmAutoTimer);
  window._asmAutoTimer=setTimeout(function(){
    if(!_asmMonth) return;
    var grp=_asmTeamPlayers();
    var saved=0;
    grp.forEach(function(p){
      var g=function(sfx){var el=document.getElementById('asmt-'+p.id+'-'+sfx);return el?el.value:'';};
      var s2m=+g('2pt-made')||0,s2a=+g('2pt-att')||0;
      var s3m=+g('3pt-made')||0,s3a=+g('3pt-att')||0;
      var ftm=+g('ft-made')||0,fta=+g('ft-att')||0;
      var beep=g('beep'),shuttle=g('shuttle'),ill=g('ill');
      // Skip invalid Made > Att silently (red border already shown by asmLivePct)
      if(s2a>0&&s2m>s2a) return;
      if(s3a>0&&s3m>s3a) return;
      if(fta>0&&ftm>fta) return;
      // Jika bulan belum ada DAN semua field kosong, jangan buat entri baru
      var mExist=p.months.find(function(x){return x.label===_asmMonth&&(x.year||new Date().getFullYear())===_asmYear;});
      if(!mExist&&!s2m&&!s2a&&!s3m&&!s3a&&!ftm&&!fta&&!beep&&!ill) return;
      var m=mExist||blankMonth(_asmMonth,_asmYear);
      if(!mExist) p.months.push(m);
      // Made/Att: tulis string kosong jika dikosongkan (membersihkan nilai lama)
      m.shoot2Made=String(s2m||'');m.shoot2Att=String(s2a||'');
      m.shoot3Made=String(s3m||'');m.shoot3Att=String(s3a||'');
      m.ftMade=String(ftm||'');m.ftAtt=String(fta||'');
      // Hitung % atau bersihkan jika Att dikosongkan
      m.shoot2  = s2a>0 ? String(Math.round(s2m/s2a*100)) : '';
      m.shoot3  = s3a>0 ? String(Math.round(s3m/s3a*100)) : '';
      m.shootFT = fta>0 ? String(Math.round(ftm/fta*100))  : '';
      // Fisik: tulis kosong jika dikosongkan (membersihkan nilai lama)
      m.beep=beep; m.shuttle=shuttle||''; m.vo2=beep?calcVO2max(beep,shuttle||''):'';
      m.illinois=ill;
      saved++;
    });
    if(saved>0){
      savePlayers();
      if(info){
        info.style.color='#2ECC71';
        info.textContent='✓ Tersimpan ('+saved+' pemain)';
        clearTimeout(info._fadeTimer);
        info._fadeTimer=setTimeout(function(){info.textContent='';},4000);
      }
    } else {
      if(info){info.textContent='';} 
    }
  },1500);
}
function saveAllAssessment(){
  if(!_asmMonth){showToast('Pilih bulan dulu','err');return;}
  var role=sessionStorage.getItem('mo_role')||'admin';
  if(role==='pelatih'){showToast('Pelatih tidak bisa menyimpan data','err');return;}
  var grp=_asmTeamPlayers();
  if(!grp.length){showToast('Tidak ada pemain','err');return;}
  var savedCount=0,newCount=0;
  grp.forEach(function(p){
    var g=function(sfx){var el=document.getElementById('asmt-'+p.id+'-'+sfx);return el?el.value:'';};
    var s2m=+g('2pt-made')||0, s2a=+g('2pt-att')||0;
    var s3m=+g('3pt-made')||0, s3a=+g('3pt-att')||0;
    var ftm=+g('ft-made') ||0, fta=+g('ft-att') ||0;
    var beep=g('beep'), shuttle=g('shuttle'), ill=g('ill');
    // Validasi Made <= Att sebelum simpan
    if(s2a>0&&s2m>s2a){showToast('⚠ '+escHtml(p.nama)+': 2PT Made>'+s2a,'err');return;}
    if(s3a>0&&s3m>s3a){showToast('⚠ '+escHtml(p.nama)+': 3PT Made>'+s3a,'err');return;}
    if(fta>0&&ftm>fta){showToast('⚠ '+escHtml(p.nama)+': FT Made>'+fta,'err');return;}
    // Jika bulan belum ada DAN semua field kosong, jangan buat entri baru
    var mExist=p.months.find(function(x){return x.label===_asmMonth&&(x.year||new Date().getFullYear())===_asmYear;});
    if(!mExist&&!s2m&&!s2a&&!s3m&&!s3a&&!ftm&&!fta&&!beep&&!ill) return;
    // Find or create month
    var isNew=!mExist;
    var m=mExist||blankMonth(_asmMonth,_asmYear);
    if(isNew){p.months.push(m);newCount++;}
    // Made/Att: tulis string kosong jika dikosongkan (membersihkan nilai lama)
    m.shoot2Made=String(s2m||''); m.shoot2Att=String(s2a||'');
    m.shoot3Made=String(s3m||''); m.shoot3Att=String(s3a||'');
    m.ftMade    =String(ftm||''); m.ftAtt    =String(fta||'');
    // Hitung % atau bersihkan jika Att dikosongkan
    m.shoot2  = s2a>0 ? String(Math.round(s2m/s2a*100)) : '';
    m.shoot3  = s3a>0 ? String(Math.round(s3m/s3a*100)) : '';
    m.shootFT = fta>0 ? String(Math.round(ftm/fta*100))  : '';
    // Fisik: tulis kosong jika dikosongkan (membersihkan nilai lama)
    m.beep=beep; m.shuttle=shuttle||''; m.vo2=beep?calcVO2max(beep,shuttle||''):'';
    m.illinois=ill;
    savedCount++;
  });
  if(!savedCount){showToast('Tidak ada data diisi — tidak ada yang disimpan','err');return;}
  savePlayers();
  renderAsmTable();
  var msg='✓ '+savedCount+' pemain disimpan';
  if(newCount) msg+=' ('+newCount+' bulan baru dibuat)';
  showToast(msg);
}

// ════════════ ABSENSI ════════════
// sessions: [{id, month, date, day}]  stored at top level: window.absSessions
// player.attendance: {sessionId: 'H'|'S'|'I'|'A'}
let absSessions = [];
let absTeamFilter = 'SMA-Putra';
let absTableMonth = 'all'; // filter bulan untuk tabel — 'all' atau nama bulan
const ABS_STATUS_CYCLE = ['H','S','I','A'];
const ABS_LABELS = {H:'Present', S:'Sick', I:'Excused', A:'Absent'};

function absId(){return'abs'+Date.now()+Math.random().toString(36).slice(2,4)}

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
    el.textContent='● Menyimpan...';
  } else {
    el.style.display='inline-block';
    el.style.background='rgba(46,204,113,0.15)';
    el.style.border='1px solid rgba(46,204,113,0.35)';
    el.style.color='#2ECC71';
    el.textContent='✓ Tersimpan';
    el._fadeTimer=setTimeout(function(){el.style.display='none';},3500);
  }
}

function saveAbsSessions(){
  // Inject sessions into players array as sentinel, then savePlayers
  let sentinel = players.find(x=>x.__absSessions);
  if(!sentinel){ sentinel={__absSessions:[]}; players.push(sentinel); }
  sentinel.__absSessions = absSessions;
  savePlayers();
  setTimeout(function(){ showAbsSaveStatus('saved'); }, 500);
}


function updateAbsSessionCount(){
  const el=document.getElementById('abs-session-count');
  if(!el) return;
  // Hitung sesi untuk tim yang sedang ditampilkan
  const team = absTeamFilter==='all' ? null : absTeamFilter;
  const cnt = team ? sessionsForTeam(team).length : absSessions.filter(s=>!s.__absSessions).length;
  el.textContent = cnt;
}

function setAbsTeam(team, btn){
  absTeamFilter = team;
  _absPickTeam  = team; // form tambah sesi ikut tab aktif
  document.querySelectorAll('[data-absteam]').forEach(b=>b.classList.toggle('active', b.dataset.absteam===team));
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

// Warna aksen per tim
const TEAM_COLOR = {
  'SMA-Putra': 'rgba(59,130,246,',
  'SMA-Putri': 'rgba(224,96,48,',
  'SMP':       'rgba(139,92,246,'
};
const TEAM_LABEL = {'SMA-Putra':'🔵 Senior Boys','SMA-Putri':'🟠 Senior Girls','SMP':'🟣 Junior Boys'};

function playerTeamKey(p){
  // Normalisasi player → team key yang sama dengan session.team
  if(p.team==='SMA' && p.gender==='Putra') return 'SMA-Putra';
  if(p.team==='SMA' && p.gender==='Putri') return 'SMA-Putri';
  return 'SMP';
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
  // Auto-save (debounced 1.2 detik) + sync kehadiran ke data bulan
  // Tampilkan indikator "Menyimpan..." segera setelah user mengubah status
  showAutoSave('saving');
  showAbsSaveStatus('saving');
  clearTimeout(window._absSaveTimer);
  window._absSaveTimer = setTimeout(()=>{
    syncAttFromAbsensi();
    saveAbsSessions();
    // Refresh form Input Data jika sedang dibuka, supaya % att langsung tampil berubah
    if(typeof curId!=='undefined' && curId && typeof curMonth!=='undefined' && curMonth){
      const _rp=players.find(x=>x.id===curId);
      if(_rp){const _rm=_rp.months.find(x=>x.id===curMonth);if(_rm){renderMonthForm(_rp,_rm);updateStrip(_rp);}}
    }
  }, 1200);
}

function updateAbsSummaryRow(p){
  const sumEl = document.getElementById(`asum-${p.id}`);
  if(!sumEl) return;
  const teamSessions = sessionsForTeam(playerTeamKey(p));
  if(!teamSessions.length){sumEl.innerHTML='—';return}
  const {pct, H, S, I, A} = absStats(p);
  const cls = pct>=85?'abs-pct-hi':pct>=70?'abs-pct-md':'abs-pct-lo';
  sumEl.innerHTML=`<span class="abs-summary-col ${cls}">${pct}%</span><div style="font-size:.55rem;color:#C4D4EF;margin-top:1px">${H}H·${S}S·${I}I·${A}A</div>`;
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
    if(absTeamFilter === 'all') return true;
    if(absTeamFilter === 'SMA-Putra') return p.team==='SMA' && p.gender==='Putra';
    if(absTeamFilter === 'SMA-Putri') return p.team==='SMA' && p.gender==='Putri';
    if(absTeamFilter === 'SMP') return p.team==='SMP';
    return true;
  });
}

function renderAbsensiTable(){
  ensureAttendance();
  const thead = document.getElementById('abs-thead');
  const tbody = document.getElementById('abs-tbody');
  if(!thead || !tbody) return;
  var role = sessionStorage.getItem("mo_role") || "admin";
  var isPelatih = (role === "pelatih");
  var isReadOnly = (role !== "admin" && role !== "pelatih");

  if(absTeamFilter === 'all'){
    // Mode "Semua": tampilkan 3 blok tim masing-masing dengan sesinya sendiri
    thead.innerHTML = '';
    let tbHTML = '';
    const groups = [
      {key:'SMA-Putra', label:'🔵 Senior Boys', color:'#93C5FD'},
      {key:'SMA-Putri', label:'🟠 Senior Girls', color:'#FDBA74'},
      {key:'SMP',       label:'🟣 Junior Boys',        color:'#C4B5FD'},
    ];
    groups.forEach(g=>{
      // sessions = kolom tabel (filter bulan), allSessions = untuk summary keseluruhan
      const sessions    = sessionsForTeamFiltered(g.key);
      const allSessions = sessionsForTeam(g.key);
      const gPlayers = players.filter(p=>!p.__absSessions && playerTeamKey(p)===g.key);
      const monthLabel = absTableMonth === 'all' ? '' : ` — ${absTableMonth}`;
      // Group header row
      tbHTML += `<tr><td colspan="100" style="padding:10px 12px 6px;background:#0E1A3A">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <span style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:.9rem;letter-spacing:.12em;text-transform:uppercase;color:${g.color}">${g.label}${monthLabel}</span>
          <span style="font-size:.6rem;color:#C4D4EF">${sessions.length} sessions · ${gPlayers.length} players</span>
        </div>
      </td></tr>`;
      // Sub-header: tanggal sesi
      if(sessions.length){
        tbHTML += `<tr style="background:#09112A">
          <th class="abs-th-name" style="position:sticky;left:0;background:#09112A;text-align:left;padding:5px 12px;font-size:.59rem;color:#C4D4EF;text-transform:uppercase;letter-spacing:.1em">Player</th>`;
        sessions.forEach(s=>{
          tbHTML += `<th style="min-width:52px;max-width:65px;padding:4px 3px;text-align:center">
            <div style="font-size:.63rem;color:#E8B800;font-weight:800">${s.date}</div>
            <div style="font-size:.53rem;color:#C4D4EF">${s.month.slice(0,3)}</div>
            <div style="font-size:.5rem;color:#C4D4EF">${s.day.slice(0,3)}</div>
            ${role === 'admin' ? `<button class="abs-del-btn" style="margin-top:2px" onclick="deleteAbsSession('${s.id}')">✕</button>` : ''}
          </th>`;
        });
        tbHTML += `<th style="min-width:70px;text-align:center;font-size:.59rem;color:#C4D4EF;text-transform:uppercase;letter-spacing:.08em">Summary${absTableMonth!=='all'?' (bulan ini)':' (total)'}</th></tr>`;
      } else {
        tbHTML += `<tr><td colspan="100" style="padding:8px 16px;color:#7A9BC8;font-size:.72rem;font-style:italic">Tidak ada sesi untuk bulan ${absTableMonth}.</td></tr>`;
      }
      // Player rows
      if(!gPlayers.length){
        tbHTML += `<tr><td colspan="100" style="padding:12px 16px;color:#7A9BC8;font-size:.75rem">Belum ada pemain ${g.label}.</td></tr>`;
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
              <div style="font-size:.57rem;color:#C4D4EF">${escHtml(p.kelas)}</div>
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
          tbHTML += `<td id="asum-${p.id}" style="text-align:center;padding:4px 6px"><span class="abs-summary-col ${cls}">${pPct}%</span><div style="font-size:.53rem;color:#C4D4EF;margin-top:1px">${pH}H·${pS}S·${pI}I·${pA}A</div></td></tr>`;
        });
      }
      // Spacer between groups
      tbHTML += `<tr><td colspan="100" style="height:10px;background:#0E1A3A"></td></tr>`;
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
        <div style="font-size:.55rem;color:#C4D4EF">${s.month.slice(0,3)}</div>
        <div style="font-size:.52rem;color:#C4D4EF">${s.day.slice(0,3)}</div>
        ${role === 'admin' ? `<button class="abs-del-btn" style="margin-top:3px" onclick="deleteAbsSession('${s.id}')">✕</button>` : ''}
      </th>`;
    });
    thHTML += `<th style="min-width:70px">Summary${absTableMonth!=='all'?' (bulan ini)':' (total)'}</th></tr>`;
    thead.innerHTML = thHTML;

    if(!filteredPlayers.length){
      tbody.innerHTML=`<tr><td colspan="${sessions.length+2}" style="text-align:center;padding:36px;color:#7A9BC8;font-size:.85rem">Belum ada pemain untuk tim ini.</td></tr>`;
      return;
    }
    if(!sessions.length){
      tbody.innerHTML=`<tr><td colspan="3" style="text-align:center;padding:36px;color:#7A9BC8;font-size:.85rem">Tidak ada sesi untuk bulan ${absTableMonth}.</td></tr>`;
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
          <div style="font-size:.57rem;color:#C4D4EF;white-space:nowrap">${escHtml(p.kelas)} · ${p.team} ${p.gender}</div>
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
        <span class="abs-summary-col ${cls}">${pPct}%</span><div style="font-size:.55rem;color:#C4D4EF;margin-top:1px">${pH}H·${pS}S·${pI}I·${pA}A</div>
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
    ? ['SMA-Putra','SMA-Putri','SMP']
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
  const rows=[['ID','Name','Grade','Gender','Team','Roster','Month','Attendance%','2PT%','3PT%','FT%','Beep Lvl','Shuttle','VO2max (ml/kg/min)','Illinois s','EFF','Coach','Hustle','IQ','Leadership','Month Score','Total Score']];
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

// ════════════ PLAYER CARDS ════════════
function gradeClass(kelas){const k=(kelas||'').toUpperCase();if(k.includes('XII'))return'gXII';if(k.includes('XI'))return'gXI';if(k.includes('IX'))return'gIX';if(k.includes('VIII'))return'gVIII';if(k.includes('VII'))return'gVII';if(k.includes('X'))return'gX';return'gOther'}
function gradeLabel(kelas){const k=(kelas||'').toUpperCase();if(k.includes('XII'))return'XII';if(k.includes('XI'))return'XI';if(k.includes('IX'))return'IX';if(k.includes('VIII'))return'VIII';if(k.includes('VII'))return'VII';if(k.includes('X'))return'X';return k.split(' ')[0]||'?'}
function gradeColorRGB(kelas){const g=gradeClass(kelas);return g==='gXII'?'245,197,24':g==='gXI'?'62,207,237':g==='gX'?'46,204,113':g==='gIX'?'139,92,246':g==='gVIII'?'236,72,153':g==='gVII'?'251,146,60':'148,163,184'}
function colorBar(v,hi,mid){if(!v&&v!==0)return'#333';if(v===0)return'#333';return v>=hi?'#2ECC71':v>=mid?'#E8B800':'#E8445A'}
function statColor(v,hi,mid){if(!v)return'#7A96C8';return v>=hi?'#2ECC71':v>=mid?'#E8B800':'#E8445A'}
function attColor(v){return v>=80?'rgba(46,204,113,0.75)':v>=60?'rgba(245,197,24,0.75)':v>=30?'rgba(232,68,90,0.65)':'rgba(80,80,100,0.4)'}
function attTextColor(v){return '#FFFFFF'}
function perfLabel(v,type){
  if(type==='att'){if(v>=90)return['S','tag-s'];if(v>=80)return['A','tag-a'];if(v>=70)return['B+','tag-b'];if(v>=60)return['B','tag-b'];return['C','tag-c']}
  if(type==='shoot'){if(v>=70)return['S','tag-s'];if(v>=55)return['A','tag-a'];if(v>=45)return['B','tag-b'];if(v>0)return['C','tag-c'];return['—','tag-x']}
  if(type==='vo2'){if(v>=55)return['Elite','tag-s'];if(v>=48)return['Good','tag-a'];if(v>=38)return['Avg','tag-b'];if(v>15)return['Low','tag-c'];return['—','tag-x']}
  return['—','tag-x'];
}

// Kelas options per team context
const KELAS_SMA = ['XII','XI','X'];
const KELAS_SMP = ['IX','VIII','VII'];
const KELAS_ALL = ['XII','XI','X','IX','VIII','VII'];

function renderKelasButtons(){
  const row = document.getElementById('kelas-filter-row');
  if(!row) return;
  let grades;
  if(teamFilter==='SMA-Putra'||teamFilter==='SMA-Putri') grades = KELAS_SMA;
  else if(teamFilter==='SMP') grades = KELAS_SMP;
  else grades = KELAS_ALL;

  // If current kelasFilter not valid for this team, reset to 'all'
  if(kelasFilter!=='all' && !grades.includes(kelasFilter)) kelasFilter='all';

  let html = '<span class="grade-label" style="min-width:32px">Grade:</span>';
  html += `<button class="filter-btn ${kelasFilter==='all'?'active':''}" onclick="setKelasFilter('all',this)">All</button>`;
  grades.forEach(g => {
    html += `<button class="filter-btn ${kelasFilter===g?'active':''}" onclick="setKelasFilter('${g}',this)">${g}</button>`;
  });
  row.innerHTML = html;
}

function setTeamFilter(t,btn){
  teamFilter=t;
  kelasFilter='all'; // reset kelas when switching team
  document.querySelectorAll('.filter-btn-team').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  renderKelasButtons();
  renderCards();
}
function setKelasFilter(g,btn){
  kelasFilter=g;
  document.querySelectorAll('.filter-btn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  renderCards();
}

function renderCards(){
  renderKelasButtons();
  const grid=document.getElementById('playerGrid');
  if(!grid)return;
  grid.innerHTML='';
  Object.keys(cardCharts).forEach(k=>{try{cardCharts[k].destroy()}catch(e){}delete cardCharts[k]});
  const q=(document.getElementById('searchInput')||{}).value||'';
  const ql=q.trim().toLowerCase();
  let shown=0;
  const filtered=players.filter(p=>{
    if(p.__absSessions) return false; // skip sentinel
    if(teamFilter==='SMA-Putra'){if(!(p.team==='SMA'&&p.gender==='Putra'))return false}
    else if(teamFilter==='SMA-Putri'){if(!(p.team==='SMA'&&p.gender==='Putri'))return false}
    else if(teamFilter==='SMP'){if(p.team!=='SMP')return false}
    if(kelasFilter!=='all'){if(gradeLabel(p.kelas)!==kelasFilter)return false}
    if(ql&&!p.nama.toLowerCase().includes(ql))return false;
    return true;
  });
  const realPlayers=players.filter(p=>!p.__absSessions);
  const cc=document.getElementById('cards-count');if(cc)cc.textContent=realPlayers.length;
  const _rSM=realPlayers.filter(p=>p.inRoster&&p.team==='SMA'&&p.gender==='Putra').length;
  const _rSF=realPlayers.filter(p=>p.inRoster&&p.team==='SMA'&&p.gender==='Putri').length;
  const _rJM=realPlayers.filter(p=>p.inRoster&&p.team==='SMP'&&p.gender==='Putra').length;
  document.getElementById('rb-chip').textContent=`SM ${_rSM}/12 · SF ${_rSF}/12 · JM ${_rJM}/12`;
  if(!filtered.length){
    var role=sessionStorage.getItem('mo_role')||'admin';
  var emptyMsg = players.length ? 'No players found' : (role==='pemain' ? 'Your player card was not found. Ask the admin to verify your name in the Users sheet (column F "Player Name") matches exactly with your player name.' : 'No players yet — add them using the + Add Player button');
  grid.innerHTML='<div class="cards-empty">'+emptyMsg+'</div>';
    return;
  }
  filtered.forEach((p,idx)=>{
    shown++;
    const gCls=gradeClass(p.kelas);
    const initials=p.nama.slice(0,2).toUpperCase();
    const canvasId='prc_'+p.id;
    const attVals=p.months.map(m=>m.att!==''?+m.att:null).filter(v=>v!==null);
    const attAvg=attVals.length?Math.round(attVals.reduce((a,b)=>a+b,0)/attVals.length):0;
    const s2vals=p.months.map(m=>m.shoot2!==''?+m.shoot2:0).filter(v=>v>0);
    const s3vals=p.months.map(m=>m.shoot3!==''?+m.shoot3:0).filter(v=>v>0);
    const ftvals=p.months.map(m=>m.shootFT!==''?+m.shootFT:0).filter(v=>v>0);
    const s2avg=s2vals.length?Math.round(s2vals.reduce((a,b)=>a+b,0)/s2vals.length):0;
    const s3avg=s3vals.length?Math.round(s3vals.reduce((a,b)=>a+b,0)/s3vals.length):0;
    const ftavg=ftvals.length?Math.round(ftvals.reduce((a,b)=>a+b,0)/ftvals.length):0;
    const shootAvg=s2avg||s3avg||ftavg?Math.round((s2avg+s3avg+ftavg)/([s2avg,s3avg,ftavg].filter(v=>v>0).length)):0;
    const vo2vals=p.months.map(m=>(m.vo2!==''&&m.vo2!==undefined)?+m.vo2:0).filter(v=>v>15);
    const vo2=vo2vals.length?vo2vals[vo2vals.length-1]:0;
    const illVals=p.months.map(m=>m.illinois!==''?+m.illinois:0).filter(v=>v>5);
    const illLast=illVals.length?illVals[illVals.length-1]:0;
    const beepVals=p.months.map(m=>m.beep!==''?+m.beep:0).filter(v=>v>0);
    const beepLast=beepVals.length?beepVals[beepVals.length-1]:0;
    const shootMonths=p.months.filter(m=>m.shoot2!==''||m.shoot3!==''||m.shootFT!=='');
    const scoreTotal=totals(p).total;
    const absentCount=attVals.filter(v=>v<30).length;
    const [aL,aC]=perfLabel(attAvg,'att');
    const [sL,sC]=perfLabel(shootAvg,'shoot');
    const [vL,vC]=perfLabel(vo2,'vo2');
    // Tampilkan semua bulan yang sudah ada data attendance (att !== '')
    const attMonths=p.months.filter(m=>m.att!==''&&m.att!==undefined&&m.att!==null);
    const cardHtml=`
<div class="pcard ${gCls}" style="animation-delay:${(shown-1)*0.04}s">
  <div class="pcard-head">
    <div class="pavatar">${initials}</div>
    <div class="pcard-info">
      <div class="player-name">${escHtml(p.nama)}</div>
      <div class="player-meta">${escHtml(p.kelas)} &nbsp;·&nbsp; ${p.team} &nbsp;·&nbsp; ${p.gender}</div>
    </div>
    <div class="status-dot" style="background:${attAvg>=70?'#2ECC71':attAvg>=50?'#E8B800':'#E8445A'};box-shadow:0 0 8px ${attAvg>=70?'#2ECC71':attAvg>=50?'#E8B800':'#E8445A'}55"></div>
  </div>
  <div class="pcard-body">
    <div class="pstat-section" style="margin-top:2px">Monthly Attendance</div>
    <div class="att-months">
      ${attMonths.length?attMonths.map(m=>{
        const v=+m.att;
        const bg=attColor(v);
        // Tampilkan bulan + tahun singkat (mis: Jul '25) agar jelas multi-tahun
        const yr=m.year||new Date().getFullYear();
        const yrShort="'"+String(yr).slice(2);
        return `<div class="att-pill" style="background:${bg};color:#fff" title="${m.label} ${yr} · ${m.att}%">
          <div style="font-size:7.5px;opacity:0.8;margin-bottom:1px;line-height:1.2">${m.label.slice(0,3)}<span style="font-size:6.5px;opacity:0.7"> ${yrShort}</span></div>
          <div style="font-size:12px;line-height:1">${m.att}%</div>
        </div>`;
      }).join('')
      :'<div style="font-size:11px;color:#C4D4EF;padding:8px 0;letter-spacing:1px">No data yet</div>'}
    </div>
    <div class="stat-row">
      <div class="stat-label">Avg Attendance</div>
      <div class="stat-bar-wrap">
        <div class="bar-bg"><div class="bar-fill" style="width:${attAvg}%;background:${colorBar(attAvg,80,60)}"></div></div>
        <div class="stat-val" style="color:${colorBar(attAvg,80,60)}">${attAvg?attAvg+'%':'—'}</div>
      </div>
    </div>
    <div class="card-divider"></div>
    <div class="pstat-section">Shooting Test</div>
    <div class="att-months" style="margin-bottom:6px">
      ${shootMonths.length?shootMonths.map(m=>{
        const s2=m.shoot2!==''?m.shoot2+'%':'—';
        const s3=m.shoot3!==''?m.shoot3+'%':'—';
        const ft=m.shootFT!==''?m.shootFT+'%':'—';
        return '<div class="shoot-pill">'
          +'<div class="shoot-pill-month">'+m.label.slice(0,3)+'</div>'
          +'<div class="shoot-pill-row"><span class="spl">2PT</span><span class="spv" style="color:'+colorBar(+m.shoot2||0,70,50)+'">'+s2+'</span></div>'
          +'<div class="shoot-pill-row"><span class="spl">3PT</span><span class="spv" style="color:'+colorBar(+m.shoot3||0,50,35)+'">'+s3+'</span></div>'
          +'<div class="shoot-pill-row"><span class="spl">FT</span><span class="spv" style="color:'+colorBar(+m.shootFT||0,80,65)+'">'+ft+'</span></div>'
          +'</div>';
      }).join(''):'<div style="font-size:11px;color:#C4D4EF;padding:8px 0;letter-spacing:1px">No data yet</div>'}
    </div>
    ${[['2PT avg',s2avg,70,50],['3PT avg',s3avg,55,40],['FT avg',ftavg,80,65]].map(([label,val,hi,mid])=>`
    <div class="stat-row">
      <div class="stat-label">${label}</div>
      <div class="stat-bar-wrap">
        <div class="bar-bg"><div class="bar-fill" style="width:${val}%;background:${colorBar(val,hi,mid)}"></div></div>
        <div class="stat-val" style="color:${statColor(val,hi,mid)}">${val?val+'%':'—'}</div>
      </div>
    </div>`).join('')}
    <div class="card-divider"></div>
    <div class="pstat-section">Physical Test</div>
    <div class="stat-row">
      <div class="stat-label">Beep Test</div>
      <div class="stat-bar-wrap">
        <div class="bar-bg"><div class="bar-fill" style="width:${beepLast>0?Math.min(beepLast/16*100,100):0}%;background:${beepLast>0?colorBar(beepLast,10,8):'#333'}"></div></div>
        <div class="stat-val" style="color:${beepLast>0?statColor(beepLast,10,8):'#7A96C8'}">${beepLast>0?'Lvl '+beepLast:'—'}</div>
      </div>
    </div>
    <div class="stat-row">
      <div class="stat-label">VO2max</div>
      <div class="stat-bar-wrap">
        <div class="bar-bg"><div class="bar-fill" style="width:${Math.min(vo2/65*100,100)}%;background:${colorBar(vo2,55,40)}"></div></div>
        <div class="stat-val" style="color:${statColor(vo2,55,40)}">${vo2>15?vo2.toFixed(1):'—'}</div>
      </div>
    </div>
    <div class="stat-row" style="margin-bottom:4px">
      <div class="stat-label">Illinois</div>
      <div class="stat-bar-wrap">
        <div class="bar-bg"><div class="bar-fill" style="width:${illLast>0?Math.min((25-illLast)/12*100,100):0}%;background:${illLast>0?colorBar(25-illLast,8,4):'#333'}"></div></div>
        <div class="stat-val" style="color:${illLast>0?statColor(25-illLast,8,4):'#7A96C8'}">${illLast>5?illLast.toFixed(1)+'s':'—'}</div>
      </div>
    </div>
  </div>
  <div class="pcard-chart">
    <div class="chart-label">Performance Profile · Total ${scoreTotal} pts${p.inRoster?' · ★ Roster':''}</div>
    <div class="radar-wrap"><canvas id="${canvasId}"></canvas></div>
  </div>
  <div class="ptags">
    <span class="ptag ${aC}">Att: ${aL}</span>
    <span class="ptag ${sC}">Shoot: ${sL}</span>
    <span class="ptag ${vC}">VO2: ${vL}</span>
    ${p.inRoster?'<span class="ptag tag-a">★ Roster</span>':''}
    ${absentCount>=3?'<span class="ptag tag-c">⚠ Frequent Absences</span>':''}
  </div>
  <div class="pcard-footer">
    <button class="btn-download-card" data-pid="${p.id}" data-pname="${escHtml(p.nama)}" onclick="downloadCard(this.dataset.pid, this.dataset.pname)">
      <svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
      Download Card
    </button>
  </div>
</div>`;
    grid.innerHTML+=cardHtml;
  });
  requestAnimationFrame(()=>{
    filtered.forEach(p=>{
      const el=document.getElementById('prc_'+p.id);if(!el)return;
      if(cardCharts[p.id])try{cardCharts[p.id].destroy()}catch(e){}
      const attVals2=p.months.map(m=>m.att!==''?+m.att:0);
      const attAvg2=attVals2.length?Math.round(attVals2.reduce((a,b)=>a+b,0)/attVals2.length):0;
      const s2v=p.months.map(m=>m.shoot2!==''?+m.shoot2:0).filter(v=>v>0);
      const s3v=p.months.map(m=>m.shoot3!==''?+m.shoot3:0).filter(v=>v>0);
      const ftv=p.months.map(m=>m.shootFT!==''?+m.shootFT:0).filter(v=>v>0);
      const s2a=s2v.length?Math.round(s2v.reduce((a,b)=>a+b,0)/s2v.length):0;
      const s3a=s3v.length?Math.round(s3v.reduce((a,b)=>a+b,0)/s3v.length):0;
      const fta=ftv.length?Math.round(ftv.reduce((a,b)=>a+b,0)/ftv.length):0;
      const vo2v=p.months.map(m=>(m.vo2!==''&&m.vo2!==undefined)?+m.vo2:0).filter(v=>v>15);
      const vo2=vo2v.length?vo2v[vo2v.length-1]:0;
      const vo2Norm=vo2>15?Math.min(Math.round((vo2-10)/55*100),100):0;
      const gc=gradeColorRGB(p.kelas);
      cardCharts[p.id]=new Chart(el,{
        type:'radar',
        data:{
          labels:['Attendance','2PT','3PT','Free Throw','VO2max'],
          datasets:[{data:[attAvg2,s2a,s3a,fta,vo2Norm],borderColor:`rgba(${gc},0.9)`,backgroundColor:`rgba(${gc},0.12)`,pointBackgroundColor:`rgba(${gc},1)`,borderWidth:1.5,pointRadius:3}]
        },
        options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>{const lbs=['Attendance','2PT %','3PT %','FT %','VO2 (norm)'];return` ${lbs[ctx.dataIndex]}: ${ctx.raw}`}}}},scales:{r:{min:0,max:100,grid:{color:'rgba(255,255,255,0.07)'},angleLines:{color:'rgba(255,255,255,0.07)'},pointLabels:{color:'#7A96C8',font:{size:9,family:"'Barlow Condensed',sans-serif"}},ticks:{display:false}}}}
      });
    });
  });
}

// ════════════ BULK MONTH MANAGER ════════════
let _bulkTab = 'del';

function openBulkMonthModal(){
  if(sessionStorage.getItem('mo_role') !== 'admin'){
    showToast('Hanya Admin yang bisa menggunakan fitur ini.','err'); return;
  }
  const bg=document.getElementById('bulk-month-bg');
  bg.style.display='flex';
  setBulkTab('del');
  _populateBulkAddSelects();
}
function closeBulkMonthModal(){
  document.getElementById('bulk-month-bg').style.display='none';
}
function setBulkTab(tab){
  _bulkTab = tab;
  document.getElementById('bm-panel-del').style.display = tab==='del'?'':'none';
  document.getElementById('bm-panel-add').style.display = tab==='add'?'':'none';
  const btnDel = document.getElementById('bmt-del');
  const btnAdd = document.getElementById('bmt-add');
  btnDel.className = tab==='del'?'btn-add':'btn-ghost';
  btnAdd.className = tab==='add'?'btn-add':'btn-ghost';
  btnDel.style.cssText='flex:1;font-size:.75rem';
  btnAdd.style.cssText='flex:1;font-size:.75rem';
  if(tab==='del') _renderBulkDeleteList();
  if(tab==='add') _updateBulkAddPreview();
}

function _renderBulkDeleteList(){
  const ASM_FIELDS=['shoot2','shoot2Made','shoot2Att','shoot3','shoot3Made','shoot3Att','shootFT','ftMade','ftAtt','beep','shuttle','illinois','vo2','eff','coach','hustle','iq','leadership'];
  const realPlayers = players.filter(p=>!p.__absSessions);
  const monthMap = {};
  realPlayers.forEach(p=>{
    p.months.forEach(m=>{
      const yr = m.year || new Date().getFullYear();
      const key = m.label+'|'+yr;
      if(!monthMap[key]) monthMap[key]={label:m.label, year:yr, count:0, withAtt:0, withAsm:0};
      monthMap[key].count++;
      if(m.att!=='') monthMap[key].withAtt++;
      if(ASM_FIELDS.some(f=>m[f]!==''&&m[f]!==0)) monthMap[key].withAsm++;
    });
  });

  const list  = document.getElementById('bm-month-list');
  const empty = document.getElementById('bm-empty');
  const entries = Object.values(monthMap).sort((a,b)=>{
    if(a.year!==b.year) return a.year-b.year;
    return MONTHS.indexOf(a.label)-MONTHS.indexOf(b.label);
  });

  if(!entries.length){ list.innerHTML=''; empty.style.display=''; return; }
  empty.style.display='none';

  list.innerHTML = entries.map(e=>{
    const hasAtt = e.withAtt > 0;
    const hasAsm = e.withAsm > 0;
    return `<div style="padding:10px 14px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
        <div style="flex:1;min-width:0">
          <div style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:.95rem;color:#D4E0F7">${e.label} ${e.year}</div>
          <div style="font-size:.62rem;color:#7A9BC8;margin-top:2px">
            ${e.count} pemain
            ${hasAtt?`<span style="color:#FDBA74;margin-left:6px">· ⚠ ${e.withAtt} punya absensi</span>`:'<span style="color:#5A8A5A;margin-left:6px">· absensi kosong</span>'}
            ${hasAsm?`<span style="color:#FDBA74;margin-left:6px">· ⚠ ${e.withAsm} punya assessment</span>`:'<span style="color:#5A8A5A;margin-left:6px">· assessment kosong</span>'}
          </div>
        </div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button onclick="bulkDeleteMonthData('${e.label}',${e.year},'att')"
          style="padding:5px 10px;border-radius:6px;border:1px solid ${hasAtt?'rgba(59,130,246,.4)':'rgba(59,130,246,.15)'};background:${hasAtt?'rgba(59,130,246,.12)':'rgba(59,130,246,.04)'};color:${hasAtt?'#93C5FD':'#6B9FD4'};font-size:.68rem;font-weight:600;cursor:pointer;white-space:nowrap">
          📅 Hapus Absensi
        </button>
        <button onclick="bulkDeleteMonthData('${e.label}',${e.year},'asm')"
          style="padding:5px 10px;border-radius:6px;border:1px solid ${hasAsm?'rgba(167,139,250,.4)':'rgba(167,139,250,.15)'};background:${hasAsm?'rgba(167,139,250,.12)':'rgba(167,139,250,.04)'};color:${hasAsm?'#C4B5FD':'#9B8FD4'};font-size:.68rem;font-weight:600;cursor:pointer;white-space:nowrap">
          📊 Hapus Assessment
        </button>
        <button onclick="bulkDeleteMonth('${e.label}',${e.year})"
          style="padding:5px 10px;border-radius:6px;border:1px solid ${(hasAtt||hasAsm)?'rgba(239,68,68,.3)':'rgba(239,68,68,.15)'};background:${(hasAtt||hasAsm)?'rgba(239,68,68,.1)':'rgba(239,68,68,.04)'};color:${(hasAtt||hasAsm)?'#FCA5A5':'#F87171'};font-size:.68rem;font-weight:600;cursor:pointer;white-space:nowrap">
          🗑 Hapus Bulan
        </button>
      </div>
    </div>`;
  }).join('');
}

function bulkDeleteMonth(label, year){
  const realPlayers = players.filter(p=>!p.__absSessions);
  const affected    = realPlayers.filter(p=>p.months.find(m=>m.label===label&&(m.year||new Date().getFullYear())===year));
  const withData    = affected.filter(p=>{
    const m=p.months.find(x=>x.label===label&&(x.year||new Date().getFullYear())===year);
    return m && (m.att!==''||m.shoot2!==''||m.beep!==''||m.eff!=='');
  });

  const konfirmasi = withData.length
    ? `Hapus bulan "${label} ${year}" dari ${affected.length} pemain?\n\n⚠ PERINGATAN: ${withData.length} pemain punya data yang akan ikut terhapus:\n${withData.slice(0,5).map(p=>'  • '+p.nama).join('\n')}${withData.length>5?'\n  ... dan '+(withData.length-5)+' lainnya':''}\n\nTindakan ini tidak bisa dibatalkan.`
    : `Hapus bulan "${label} ${year}" dari ${affected.length} pemain?\n\nSemua bulan ini masih kosong (tidak ada data).`;

  if(!confirm(konfirmasi)) return;

  // Hapus bulan dari semua pemain
  affected.forEach(p=>{
    p.months = p.months.filter(m=>!(m.label===label&&(m.year||new Date().getFullYear())===year));
    // Jika pemain yg sedang aktif kena hapus, update curMonth
    if(p.id===curId){
      curMonth = p.months.length ? p.months[p.months.length-1].id : null;
    }
  });

  savePlayers();

  // Refresh UI pemain aktif jika perlu
  if(curId){
    const p = players.find(x=>x.id===curId);
    if(p){ renderMonthTabs(p); if(curMonth) renderMonthForm(p,p.months.find(m=>m.id===curMonth)); else onPlayerSelect(); updateStrip(p); }
  }

  _renderBulkDeleteList();
  showToast(`✓ Bulan ${label} ${year} dihapus dari ${affected.length} pemain.`);
}

function bulkDeleteMonthData(label, year, type){
  const ASM_FIELDS=['shoot2','shoot2Made','shoot2Att','shoot3','shoot3Made','shoot3Att','shootFT','ftMade','ftAtt','beep','shuttle','illinois','vo2','eff','coach','hustle','iq','leadership'];
  const ASM_ZERO_FIELDS=['coach','hustle','iq','leadership'];
  const typeLabel = type==='att' ? 'absensi' : 'assessment';

  const realPlayers = players.filter(p=>!p.__absSessions);
  const affected = realPlayers.filter(p=>p.months.find(m=>m.label===label&&(m.year||new Date().getFullYear())===year));

  const withData = affected.filter(p=>{
    const m=p.months.find(x=>x.label===label&&(x.year||new Date().getFullYear())===year);
    if(!m) return false;
    if(type==='att') return m.att!=='';
    return ASM_FIELDS.some(f=>m[f]!==''&&m[f]!==0);
  });

  if(!withData.length){
    showToast('Tidak ada data '+typeLabel+' di bulan '+label+' '+year+'.','err');
    return;
  }

  const konfirmasi = 'Hapus data '+typeLabel+' bulan "'+label+' '+year+'" dari '+affected.length+' pemain?\n\n'
    +'\u26A0 '+withData.length+' pemain punya data '+typeLabel+' yang akan terhapus:'
    +'\n'+withData.slice(0,5).map(p=>'  \u2022 '+p.nama).join('\n')
    +(withData.length>5?'\n  ... dan '+(withData.length-5)+' lainnya':'')
    +'\n\nTindakan ini tidak bisa dibatalkan.';

  if(!confirm(konfirmasi)) return;

  affected.forEach(p=>{
    const m=p.months.find(x=>x.label===label&&(x.year||new Date().getFullYear())===year);
    if(!m) return;
    if(type==='att'){
      m.att='';
    } else {
      ASM_FIELDS.forEach(f=>{ m[f]=ASM_ZERO_FIELDS.includes(f)?0:''; });
    }
  });

  savePlayers();

  // Refresh form pemain aktif jika bulan yg diedit sedang terbuka
  if(curId && curMonth){
    const p=players.find(x=>x.id===curId);
    const m=p&&p.months.find(x=>x.id===curMonth);
    if(p&&m) renderMonthForm(p,m);
  }

  _renderBulkDeleteList();
  showToast('\u2713 Data '+typeLabel+' '+label+' '+year+' dihapus dari '+affected.length+' pemain.');
}


function _populateBulkAddSelects(){
  // Month select
  const mSel = document.getElementById('bm-add-month');
  mSel.innerHTML = '<option value="">— pilih bulan —</option>' +
    MONTHS.map(m=>`<option value="${m}">${m}</option>`).join('');
  mSel.onchange = _updateBulkAddPreview;

  // Year select: tahun ini dan ±1
  const yr = new Date().getFullYear();
  const ySel = document.getElementById('bm-add-year');
  ySel.innerHTML = [yr-1, yr, yr+1].map(y=>`<option value="${y}" ${y===yr?'selected':''}>${y}</option>`).join('');
  ySel.onchange = _updateBulkAddPreview;
}

function _updateBulkAddPreview(){
  const mn   = (document.getElementById('bm-add-month')||{}).value||'';
  const yr   = parseInt((document.getElementById('bm-add-year')||{}).value||new Date().getFullYear());
  const prev = document.getElementById('bm-add-preview');
  if(!mn){ prev.textContent=''; return; }

  const realPlayers = players.filter(p=>!p.__absSessions);
  const alreadyHave = realPlayers.filter(p=>p.months.find(m=>m.label===mn&&(m.year||new Date().getFullYear())===yr)).length;
  const willAdd     = realPlayers.length - alreadyHave;

  prev.innerHTML = willAdd
    ? `<span style="color:#2ECC71">＋ ${willAdd} pemain</span> akan ditambahkan bulan <strong>${mn} ${yr}</strong>`+
      (alreadyHave?` <span style="color:#7A9BC8">· ${alreadyHave} pemain sudah punya, dilewati</span>`:'')
    : `<span style="color:#FDBA74">⚠ Semua ${realPlayers.length} pemain sudah punya bulan ${mn} ${yr}. Tidak ada yang ditambahkan.</span>`;
}

function bulkAddMonth(){
  const mn = document.getElementById('bm-add-month').value;
  const yr = parseInt(document.getElementById('bm-add-year').value);
  if(!mn){ showToast('Pilih bulan terlebih dahulu.','err'); return; }

  const realPlayers = players.filter(p=>!p.__absSessions);
  let added = 0;
  realPlayers.forEach(p=>{
    const alreadyHas = p.months.find(m=>m.label===mn&&(m.year||new Date().getFullYear())===yr);
    if(!alreadyHas){
      const m = blankMonth(mn, yr);
      p.months.push(m);
      // Kalau pemain ini sedang aktif, langsung render
      if(p.id===curId){ curMonth=m.id; }
      added++;
    }
  });

  if(!added){ showToast(`Semua pemain sudah punya bulan ${mn} ${yr}.`,'warn'); return; }

  savePlayers();
  if(curId){
    const p = players.find(x=>x.id===curId);
    if(p){ renderMonthTabs(p); if(curMonth) renderMonthForm(p,p.months.find(m=>m.id===curMonth)); updateStrip(p); }
  }
  _updateBulkAddPreview();
  showToast(`✓ Bulan ${mn} ${yr} ditambahkan ke ${added} pemain.`);
}

// ════════════ TOAST ════════════
let _tt;
function showToast(msg, type='ok'){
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
  // Error pesan lebih lama (4 detik), sukses singkat (2.5 detik)
  const dur = type === 'err' ? 4500 : 2800;
  _tt = setTimeout(() => t.className = '', dur);
}

// ════════════ INIT ════════════
document.addEventListener('DOMContentLoaded', () => {
  // loadPlayers() akan dipanggil otomatis oleh unlockApp() setelah login berhasil.
  // Jangan panggil di sini — user belum login, token kosong = data tidak akan dimuat.
  initAbsYearLabel();
  
  window.addEventListener('resize',()=>{if(document.getElementById('view-dashboard').classList.contains('active'))drawLineChart()});
  document.getElementById('modal-bg').addEventListener('click',function(e){if(e.target===this)closeModal()});
});

// ════════════ DOWNLOAD PLAYER CARD ════════════
function downloadCard(playerId, playerName) {
  const canvasEl = document.getElementById('prc_' + playerId);
  if (!canvasEl) { showToast('Card not found', 'err'); return; }
  const card = canvasEl.closest('.pcard');
  if (!card) { showToast('Card not found', 'err'); return; }

  const footer = card.querySelector('.pcard-footer');
  if (footer) footer.style.visibility = 'hidden';

  showToast('Processing image...');

  html2canvas(card, {
    backgroundColor: '#0C1C36',
    scale: 2,
    useCORS: true,
    logging: false,
    onclone: function(doc) {
      var clonedCanvas = doc.getElementById('prc_' + playerId);
      if (clonedCanvas) {
        var clonedCard = clonedCanvas.closest('.pcard');
        if (clonedCard) {
          var fc = clonedCard.querySelector('.pcard-footer');
          if (fc) fc.style.visibility = 'hidden';
        }
      }
    }
  }).then(function(c) {
    if (footer) footer.style.visibility = '';
    var link = document.createElement('a');
    var safeName = playerName.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_\-]/g, '');
    link.download = 'Olifant_' + safeName + '.png';
    link.href = c.toDataURL('image/png');
    link.click();
    showToast('Player Card downloaded! ✓');
  }).catch(function(err) {
    if (footer) footer.style.visibility = '';
    showToast('Failed to download card', 'err');
    console.error(err);
  });
}


// ════════════ LOGO SYNC ════════════
  // BUG FIX #6: Salin src logo dari sidebar ke login, sehingga base64 hanya ada 1x di HTML
  (function(){
    var sidebar = document.getElementById('logo-img-sidebar');
    var login   = document.getElementById('logo-img-login');
    if (sidebar && login) {
      login.src = sidebar.src;
    }
  })();
