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

