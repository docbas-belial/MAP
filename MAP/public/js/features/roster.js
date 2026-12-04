// ════════════ ROSTER ════════════

// Helper: kuota roster per tim (max 12 per tim)
const ROSTER_GROUPS=TEAMS.map(t=>({
  key:t.tab, team:t.team, gender:t.gender, label:`${t.icon} ${t.label}`, color:t.color,
  filter:p=>!p.__absSessions&&p.team===t.team&&p.gender===t.gender
}));
let _rosterCat='none', _rosterGender='all', _rosterAge='all', _rosterSchool='all';

function renderRosterCatBar(){
  const role=sessionStorage.getItem('mo_role')||'admin';
  const myTim=sessionStorage.getItem('mo_tim')||'';
  const scoped=(role==='pelatih'&&myTim);
  renderCatFilterBar({
    containerId:'roster-cat-bar',
    cat:_rosterCat, gender:_rosterGender, age:_rosterAge, school:_rosterSchool,
    includePlaceholderCat:!scoped, includeAllCat:false, includeAllGender:true, showAgeForKU:true,
    scopedTeam:scoped,
    onCatChange:'onRosterCatChange', onGenderChange:'onRosterGenderChange', onAgeChange:'onRosterAgeChange', onSchoolChange:'onRosterSchoolChange'
  });
}
window.onRosterCatChange=function(v){_rosterCat=v;_rosterGender='all';_rosterAge='all';_rosterSchool='all';renderRosterView();};
window.onRosterGenderChange=function(g){_rosterGender=g;renderRosterView();};
window.onRosterAgeChange=function(a){_rosterAge=a;renderRosterView();};
window.onRosterSchoolChange=function(s){_rosterSchool=s||'all';renderRosterView();};

function rosterGroupOf(p){
  return ROSTER_GROUPS.find(g=>g.filter(p))||null;
}
function rosterCountForGroup(groupKey){
  const g=ROSTER_GROUPS.find(x=>x.key===groupKey);
  if(!g)return 0;
  return players.filter(p=>p.inRoster&&g.filter(p)).length;
}

function renderRosterView(){
  const role=sessionStorage.getItem('mo_role')||'admin';
  if(role==='pelatih'){
    const tm=sessionStorage.getItem('mo_tim')||'';
    const tObj=TEAMS.find(t=>t.key===tm||(tm==='SMP-Putra'&&t.key==='SMP'));
    if(tObj){ _rosterCat=tObj.team; _rosterGender=tObj.gender; }
  }
  renderRosterCatBar();
  const grid=document.getElementById('roster-tables-grid');
  if(role!=='pelatih' && _rosterCat==='none' && _rosterSchool==='all'){
    if(grid) grid.innerHTML=`<div class="kard" style="padding:40px;text-align:center;color:#D8B8BD;font-size:.85rem;grid-column:1/-1">Please select a Category or School / Club filter above to view the roster.</div>`;
    const rci=document.getElementById('roster-count-in');if(rci)rci.textContent='—';
    return;
  }
  const visibleGroups=ROSTER_GROUPS.filter(g=>{
    if(_rosterCat!=='all' && _rosterCat!=='none' && g.team!==_rosterCat) return false;
    if(_rosterCat!=='all' && _rosterCat!=='none' && _rosterGender!=='all' && g.gender!==_rosterGender) return false;
    return true;
  });
  if(grid){
    grid.innerHTML=visibleGroups.map(g=>`
      <div class="kard" style="padding:14px">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
          <div>
            <div style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:.9rem;letter-spacing:.1em;text-transform:uppercase;color:${g.color}">${g.label}</div>
          </div>
          <span id="roster-count-${g.key}" style="font-family:'Barlow Condensed',sans-serif;font-size:.9rem;color:${g.color};font-weight:800">0/12</span>
        </div>
        <div style="font-size:.58rem;font-weight:600;color:#E8B800;text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px;padding-bottom:5px;border-bottom:1px solid rgba(245,197,24,0.12)">✅ In Roster</div>
        <div id="roster-in-${g.key}"></div>
        <div style="font-size:.58rem;font-weight:600;color:#EAD7CE;text-transform:uppercase;letter-spacing:.08em;margin-top:10px;margin-bottom:6px;padding-bottom:5px;border-bottom:1px solid rgba(255,255,255,0.05)">⏳ Not Selected</div>
        <div id="roster-out-${g.key}"></div>
      </div>`).join('');
  }
  // Update header chip
  const chipParts=visibleGroups.map(g=>{
    const n=rosterCountForGroup(g.key);
    return `${g.label.replace(/^[^ ]+ /,'').replace(' ','\u00A0')}\u00A0${n}/12`;
  });
  document.getElementById('roster-count-in').textContent=chipParts.join(' · ');

  visibleGroups.forEach(({key,team,filter})=>{
    const ageFilter=p=>(team==='KU'&&_rosterAge!=='all')?matchAgeGrade(p.kelas,_rosterAge):true;
    const inP=players.filter(p=>p.inRoster&&filter(p)&&ageFilter(p)&&matchSchool(p,_rosterSchool)).sort((a,b)=>totals(b).total-totals(a).total);
    const outP=players.filter(p=>!p.inRoster&&filter(p)&&ageFilter(p)&&matchSchool(p,_rosterSchool)).sort((a,b)=>totals(b).total-totals(a).total);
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
          <div style="font-size:.58rem;color:#EAD7CE;margin-top:2px">${escHtml(p.kelas)}</div>
        </div>
        <div style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:1rem;color:#E8B800;flex-shrink:0">${s.total}</div>
        <span class="pill-sel pill" style="font-size:.58rem;padding:2px 6px" onclick="removeFromRoster('${p.id}')">✕</span>`;
      inL.appendChild(d);
    });
    if(!inP.length)inL.innerHTML='<div style="font-size:.72rem;color:#D8B8BD;padding:8px 0;font-style:italic">None yet</div>';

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
          <div style="font-size:.58rem;color:#EAD7CE;margin-top:2px">${escHtml(p.kelas)}</div>
        </div>
        <div style="font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:.9rem;color:#EAD7CE;flex-shrink:0">${s.total}</div>
        ${isFull
          ?`<span class="pill" style="font-size:.56rem;padding:2px 5px;background:rgba(239,68,68,.08);color:#FCA5A5;border:1px solid rgba(239,68,68,.2);cursor:default">12/12</span>`
          :`<span class="pill-sel pill" style="font-size:.56rem;padding:2px 5px" onclick="addToRoster('${p.id}')">+</span>`
        }`;
      outL.appendChild(d);
    });
    if(!outP.length)outL.innerHTML='<div style="font-size:.72rem;color:#D8B8BD;padding:8px 0;font-style:italic">All selected</div>';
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
function openModal(){
  document.getElementById('m-name').value='';
  document.getElementById('m-class').value='';
  ['m-school','m-dob','m-height','m-weight'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  document.getElementById('modal-bg').classList.add('open');
}
function closeModal(){document.getElementById('modal-bg').classList.remove('open')}
function confirmAdd(){
  const nama=document.getElementById('m-name').value.trim(),kelas=document.getElementById('m-class').value.trim();
  const [team,gender]=(document.getElementById('m-teamgender').value||'SMA|Putra').split('|');
  const school_name=((document.getElementById('m-school')||{}).value||'').trim();
  const birth_date=(document.getElementById('m-dob')||{}).value||'';
  const height_cm=Number((document.getElementById('m-height')||{}).value)||0;
  const weight_kg=Number((document.getElementById('m-weight')||{}).value)||0;
  if(!nama||!kelas){showToast('Name & grade are required','err');return}
  const p={id:pid(),nama,kelas,gender,team,school_name,birth_date,height_cm,weight_kg,coach_note:'',inRoster:false,months:[],attendance:{}};
  players.push(p);savePlayers();closeModal();renderInputView();loadPlayer(p.id);showToast(nama+' added ✓');
}
function deletePlayer(){
  if(!curId)return;const p=players.find(x=>x.id===curId);
  if(!confirm('Delete '+escHtml(p.nama)+'?'))return;
  players=players.filter(x=>x.id!==curId);curId=null;curMonth=null;
  savePlayers();renderInputView();hideRight();showToast('Player deleted');
}

