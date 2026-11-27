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

