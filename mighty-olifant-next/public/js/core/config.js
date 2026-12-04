Chart.defaults.color='#7A96C8';
Chart.defaults.font.family="'Barlow Condensed',sans-serif";

// ════════════ DATA ════════════
const LS_KEY='mighty_olifant_players';
let players=[], curId=null, curMonth=null, teamFilter='all';
const cardCharts={};
let kelasFilter='all';
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const TEAMS=[
  {key:'SMA-Putra',  team:'SMA',  gender:'Putra', label:'Senior Boys',  short:'SM', color:'#3B82F6', rgba:'rgba(59,130,246,',  tab:'sma-m',  radar:'radar-sma-m',  icon:'🔵', pill:'pill-sma'},
  {key:'SMA-Putri',  team:'SMA',  gender:'Putri', label:'Senior Girls', short:'SF', color:'#E06030', rgba:'rgba(224,96,48,',   tab:'sma-f',  radar:'radar-sma-f',  icon:'🟠', pill:'pill-sma'},
  {key:'SMP',        team:'SMP',  gender:'Putra', label:'Junior Boys',  short:'JM', color:'#8B5CF6', rgba:'rgba(139,92,246,',  tab:'smp-m',  radar:'radar-smp-m',  icon:'🟣', pill:'pill-smp'},
  {key:'SMP-Putri',  team:'SMP',  gender:'Putri', label:'Junior Girls', short:'JF', color:'#EC4899', rgba:'rgba(236,72,153,',  tab:'smp-f',  radar:'radar-smp-f',  icon:'🩷', pill:'pill-smp'},
  {key:'UNIV-Putra', team:'UNIV', gender:'Putra', label:'Univ Putra',   short:'UM', color:'#06B6D4', rgba:'rgba(6,182,212,',   tab:'univ-m', radar:'radar-univ-m', icon:'🔷', pill:'pill-sma'},
  {key:'UNIV-Putri', team:'UNIV', gender:'Putri', label:'Univ Putri',   short:'UF', color:'#F59E0B', rgba:'rgba(245,158,11,',  tab:'univ-f', radar:'radar-univ-f', icon:'🟡', pill:'pill-sma'},
  {key:'KU-Putra',   team:'KU',   gender:'Putra', label:'KU Putra',     short:'KM', color:'#10B981', rgba:'rgba(16,185,129,',  tab:'ku-m',   radar:'radar-ku-m',   icon:'🟢', pill:'pill-smp'},
  {key:'KU-Putri',   team:'KU',   gender:'Putri', label:'KU Putri',     short:'KF', color:'#F43F5E', rgba:'rgba(244,63,94,',   tab:'ku-f',   radar:'radar-ku-f',   icon:'🔴', pill:'pill-smp'},
];
function teamKeyOf(p){
  const t = TEAMS.find(x => x.team === p.team && x.gender === p.gender);
  return t ? t.key : 'SMP';
}
const TEAMS=[
  {key:'SMA-Putra',  team:'SMA',  gender:'Putra', label:'Senior Boys',   short:'SB', color:'#3B82F6', textColor:'#93C5FD', rgba:'rgba(59,130,246,',  tab:'sma-m',  radar:'radar-sma-m',  cnt:'r-smam-cnt',  icon:'🔵'},
  {key:'SMA-Putri',  team:'SMA',  gender:'Putri', label:'Senior Girls',  short:'SG', color:'#E06030', textColor:'#FDBA74', rgba:'rgba(224,96,48,',   tab:'sma-f',  radar:'radar-sma-f',  cnt:'r-smaf-cnt',  icon:'🟠'},
  {key:'SMP',        team:'SMP',  gender:'Putra', label:'Junior Boys',   short:'JB', color:'#8B5CF6', textColor:'#C4B5FD', rgba:'rgba(139,92,246,',  tab:'smp-m',  radar:'radar-smp-m',  cnt:'r-smpm-cnt',  icon:'🟣'},
  {key:'SMP-Putri',  team:'SMP',  gender:'Putri', label:'Junior Girls',  short:'JG', color:'#EC4899', textColor:'#F9A8D4', rgba:'rgba(236,72,153,',  tab:'smp-f',  radar:'radar-smp-f',  cnt:'r-smpf-cnt',  icon:'🩷'},
  {key:'UNIV-Putra', team:'UNIV', gender:'Putra', label:'Univ Putra',    short:'UB', color:'#06B6D4', textColor:'#67E8F9', rgba:'rgba(6,182,212,',   tab:'univ-m', radar:'radar-univ-m', cnt:'r-univm-cnt', icon:'🔷'},
  {key:'UNIV-Putri', team:'UNIV', gender:'Putri', label:'Univ Putri',    short:'UG', color:'#F59E0B', textColor:'#FCD34D', rgba:'rgba(245,158,11,',  tab:'univ-f', radar:'radar-univ-f', cnt:'r-univf-cnt', icon:'🟡'},
  {key:'KU-Putra',   team:'KU',   gender:'Putra', label:'KU Putra',      short:'KB', color:'#10B981', textColor:'#6EE7B7', rgba:'rgba(16,185,129,',  tab:'ku-m',   radar:'radar-ku-m',   cnt:'r-kum-cnt',   icon:'🟢'},
  {key:'KU-Putri',   team:'KU',   gender:'Putri', label:'KU Putri',      short:'KG', color:'#F43F5E', textColor:'#FDA4AF', rgba:'rgba(244,63,94,',   tab:'ku-f',   radar:'radar-ku-f',   cnt:'r-kuf-cnt',   icon:'🔴'}
];
function teamKeyOf(p){
  const t=TEAMS.find(x=>x.team===p.team&&x.gender===p.gender);
  return t?t.key:'SMP';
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

