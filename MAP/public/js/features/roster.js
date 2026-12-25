// ════════════ ROSTER ════════════

// Helper: kuota roster per tim (max 12 per tim)
const ROSTER_GROUPS=TEAMS.map(t=>({
  key:t.tab, team:t.team, gender:t.gender, label:`${t.icon} ${t.label}`, color:t.color,
  filter:p=>!p.__absSessions&&p.team===t.team&&p.gender===t.gender
}));

// Bridge untuk komponen React RosterView (components/roster/RosterView.jsx).
// Tidak mengubah config.js/sync.js: React membaca state global lewat getter ini.
window.__mapRosterBridge={
  getPlayers:()=>players,
  getTeams:()=>TEAMS,
  getGroups:()=>ROSTER_GROUPS,
  save:()=>savePlayers()
};

// Shim: pemanggil lama (sync.js, nav.js, cards.js) tetap memicu render React.
function renderRosterView(){
  if(typeof window.__mapRosterRefresh==='function')window.__mapRosterRefresh();
}

function rosterGroupOf(p){
  return ROSTER_GROUPS.find(g=>g.filter(p))||null;
}
function rosterCountForGroup(groupKey){
  const g=ROSTER_GROUPS.find(x=>x.key===groupKey);
  if(!g)return 0;
  return players.filter(p=>p.inRoster&&g.filter(p)).length;
}

// ════════════ CRUD ════════════
let _quickAddState={open:false,nonce:0};
function notifyQuickAddModal(){
  if(typeof window.__mapQuickAddRefresh==='function')window.__mapQuickAddRefresh();
}
function openModal(){
  _quickAddState={open:true,nonce:_quickAddState.nonce+1};
  notifyQuickAddModal();
}
function closeModal(){
  _quickAddState={open:false,nonce:_quickAddState.nonce};
  notifyQuickAddModal();
}
function confirmAdd(formData){
  const data=formData||{
    nama:(document.getElementById('m-name')||{}).value||'',
    kelas:(document.getElementById('m-class')||{}).value||'',
    teamgender:(document.getElementById('m-teamgender')||{}).value||'SMA|Putra',
    school_name:(document.getElementById('m-school')||{}).value||'',
    birth_date:(document.getElementById('m-dob')||{}).value||'',
    height_cm:(document.getElementById('m-height')||{}).value||'',
    weight_kg:(document.getElementById('m-weight')||{}).value||''
  };
  const nama=(data.nama||'').trim();
  const [team,gender]=(data.teamgender||'SMA|Putra').split('|');
  const group_label=(data.group_label||'').trim();
  const ltad_stage=team==='ACADEMY'?(data.ltad_stage||'').trim():'';
  const kelas=(data.kelas||(team==='ACADEMY'?group_label:'')).trim();
  const role=sessionStorage.getItem('mo_role')||'admin';
  const fallbackOrg=((sessionStorage.getItem('mo_sekolah')||sessionStorage.getItem('mo_club')||'').split(',').map(s=>s.trim()).filter(Boolean)[0])||'';
  const school_name=((data.school_name||'').trim())||(role==='pelatih'?fallbackOrg:'');
  const birth_date=data.birth_date||'';
  const height_cm=Number(data.height_cm)||0;
  const weight_kg=Number(data.weight_kg)||0;
  if(!nama||!kelas){showToast(team==='ACADEMY'?'Name & group label are required':'Name & grade are required','err');return}
  if(role==='pelatih'&&!school_name){showToast('Akun coach belum memiliki organisasi/tim terdaftar','err');return}
  const p={id:pid(),nama,kelas,group_label,ltad_stage,gender,team,school_name,birth_date,height_cm,weight_kg,coach_note:'',inRoster:false,months:[],attendance:{}};
  players.push(p);savePlayers();closeModal();renderInputView();loadPlayer(p.id);showToast(nama+' added ✓');
}
window.__mapQuickAddBridge={
  getState:()=>_quickAddState,
  open:openModal,
  close:closeModal,
  confirmAdd
};
function deletePlayer(){
  if(!curId)return;const p=players.find(x=>x.id===curId);
  if(!confirm('Delete '+escHtml(p.nama)+'?'))return;
  players=players.filter(x=>x.id!==curId);curId=null;curMonth=null;
  savePlayers();renderInputView();hideRight();showToast('Player deleted');
}
