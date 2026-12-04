// ════════════ PLAYER CARDS ════════════
function gradeClass(kelas){const k=(kelas||'').toUpperCase();if(k.includes('XII'))return'gXII';if(k.includes('XI'))return'gXI';if(k.includes('IX'))return'gIX';if(k.includes('VIII'))return'gVIII';if(k.includes('VII'))return'gVII';if(k.includes('X'))return'gX';return'gOther'}
function gradeLabel(kelas){const k=(kelas||'').toUpperCase();if(k.includes('XII'))return'XII';if(k.includes('XI'))return'XI';if(k.includes('IX'))return'IX';if(k.includes('VIII'))return'VIII';if(k.includes('VII'))return'VII';if(k.includes('X'))return'X';return k.split(' ')[0]||'?'}
function gradeColorRGB(kelas){const g=gradeClass(kelas);return g==='gXII'?'245,197,24':g==='gXI'?'62,207,237':g==='gX'?'46,204,113':g==='gIX'?'139,92,246':g==='gVIII'?'236,72,153':g==='gVII'?'251,146,60':'148,163,184'}
function colorBar(v,hi,mid){if(!v&&v!==0)return'#333';if(v===0)return'#333';return v>=hi?'#2ECC71':v>=mid?'#E8B800':'#E8445A'}
function statColor(v,hi,mid){if(!v)return'#D4B4B9';return v>=hi?'#2ECC71':v>=mid?'#E8B800':'#E8445A'}
function momDeltaBadge(sortedMonths, getter, unit, lowerIsBetter, decimals){
  const vals = sortedMonths.map(getter).filter(v => v !== null && v !== undefined && !isNaN(v));
  if(vals.length < 2) return '';
  const prev = vals[vals.length - 2], curr = vals[vals.length - 1];
  const rawDiff = curr - prev;
  const diff = decimals ? +rawDiff.toFixed(decimals) : Math.round(rawDiff);
  if(diff === 0) return `<span style="font-size:10px;color:#D4B4B9;margin-left:5px;font-weight:600" title="vs previous month">• 0${unit}</span>`;
  const improved = lowerIsBetter ? diff < 0 : diff > 0;
  const col = improved ? '#2ECC71' : '#E8445A';
  const arrow = improved ? '↑' : '↓';
  const sign = diff > 0 ? '+' : '';
  return `<span style="font-size:10px;color:${col};margin-left:5px;font-weight:700" title="vs previous month">${arrow} ${sign}${diff}${unit}</span>`;
}
function attColor(v){return v>=80?'rgba(46,204,113,0.75)':v>=60?'rgba(245,197,24,0.75)':v>=30?'rgba(232,68,90,0.65)':'rgba(80,80,100,0.4)'}
function attTextColor(v){return '#FFFFFF'}
function perfLabel(v,type){
  if(type==='att'){if(v>=90)return['S','tag-s'];if(v>=80)return['A','tag-a'];if(v>=70)return['B+','tag-b'];if(v>=60)return['B','tag-b'];return['C','tag-c']}
  if(type==='shoot'){if(v>=70)return['S','tag-s'];if(v>=55)return['A','tag-a'];if(v>=45)return['B','tag-b'];if(v>0)return['C','tag-c'];return['—','tag-x']}
  if(type==='vo2'){if(v>=55)return['Elite','tag-s'];if(v>=48)return['Good','tag-a'];if(v>=38)return['Avg','tag-b'];if(v>15)return['Low','tag-c'];return['—','tag-x']}
  return['—','tag-x'];
}

// Kelas / Semester / Umur options per team context
const KELAS_SMA = ['XII','XI','X'];
const KELAS_SMP = ['IX','VIII','VII'];
const KELAS_ALL = ['XII','XI','X','IX','VIII','VII'];
let _cardCat = 'none', _cardGender = 'all', _cardSchool = 'all';

function renderCardsCatBar(){
  const role=sessionStorage.getItem('mo_role')||'admin';
  const myTim=sessionStorage.getItem('mo_tim')||'';
  const scoped=(role==='pelatih'&&myTim);
  renderCatFilterBar({
    containerId:'cards-cat-bar',
    cat:_cardCat, gender:_cardGender, age:'all', school:_cardSchool,
    includePlaceholderCat:!scoped, includeAllCat:false, includeAllGender:true, showAgeForKU:false,
    scopedTeam:scoped,
    onCatChange:'onCardCatChange', onGenderChange:'onCardGenderChange', onAgeChange:'onCardAgeChange', onSchoolChange:'onCardSchoolChange'
  });
}
window.onCardCatChange=function(v){
  _cardCat=v; _cardGender='all'; _cardSchool='all'; kelasFilter='all';
  renderCardsCatBar(); renderCards();
};
window.onCardGenderChange=function(g){
  _cardGender=g; kelasFilter='all';
  renderCardsCatBar(); renderCards();
};
window.onCardAgeChange=function(){};
window.onCardSchoolChange=function(s){
  _cardSchool=s||'all';
  renderCardsCatBar(); renderCards();
};

function renderKelasButtons(){
  const row = document.getElementById('kelas-filter-row');
  if(!row) return;
  let grades, rowLabel = 'Grade:';
  if(_cardCat==='SMA'){ grades = KELAS_SMA; rowLabel = 'Grade:'; }
  else if(_cardCat==='SMP'){ grades = KELAS_SMP; rowLabel = 'Grade:'; }
  else if(_cardCat==='UNIV'){
    rowLabel = 'Semester:';
    const existing = players.filter(p=>!p.__absSessions&&p.team==='UNIV'&&p.kelas).map(p=>p.kelas.trim());
    grades = [...new Set([...SEMESTERS, ...existing])];
  }
  else if(_cardCat==='KU'){
    rowLabel = 'Age Group:';
    grades = KU_AGES;
  }
  else {
    rowLabel = 'Grade:';
    grades = [...new Set([...KELAS_ALL, ...players.filter(p=>!p.__absSessions&&p.kelas).map(p=>p.kelas.trim())])];
  }

  // If current kelasFilter not valid for this team, reset to 'all'
  if(kelasFilter!=='all' && !grades.includes(kelasFilter)) kelasFilter='all';

  let html = `<span class="grade-label" style="min-width:48px">${rowLabel}</span>`;
  html += `<button class="filter-btn ${kelasFilter==='all'?'active':''}" onclick="setKelasFilter('all',this)">All</button>`;
  grades.forEach(g => {
    html += `<button class="filter-btn ${kelasFilter===g?'active':''}" onclick="setKelasFilter('${escHtml(g)}',this)">${escHtml(g)}</button>`;
  });
  row.innerHTML = html;
}

function setTeamFilter(t,btn){
  teamFilter=t;
  if(t==='all'){ _cardCat='all'; _cardGender='all'; }
  else {
    const tObj=TEAMS.find(x=>x.key===t);
    if(tObj){ _cardCat=tObj.team; _cardGender=tObj.gender; }
  }
  kelasFilter='all'; // reset kelas when switching team
  renderCardsCatBar();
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
  const role=sessionStorage.getItem('mo_role')||'admin';
  renderCardsCatBar();
  renderKelasButtons();
  const grid=document.getElementById('playerGrid');
  if(!grid)return;
  grid.innerHTML='';
  Object.keys(cardCharts).forEach(k=>{try{cardCharts[k].destroy()}catch(e){}delete cardCharts[k]});
  const q=(document.getElementById('searchInput')||{}).value||'';
  const ql=q.trim().toLowerCase();

  const kRow=document.getElementById('kelas-filter-row');
  if(role!=='pemain' && role!=='pelatih' && _cardCat==='none' && _cardSchool==='all' && !ql){
    if(kRow) kRow.style.display='none';
    const realCount=players.filter(p=>!p.__absSessions).length;
    const cc=document.getElementById('cards-count');if(cc)cc.textContent=realCount;
    grid.innerHTML='<div class="cards-empty">Select a Category, School / Club filter, or search player name to view player cards</div>';
    return;
  }
  if(kRow && role!=='pemain' && role!=='pelatih') kRow.style.display='';

  let shown=0;
  const filtered=players.filter(p=>{
    if(p.__absSessions) return false; // skip sentinel
    if(_cardCat!=='all' && _cardCat!=='none'){
      if(p.team!==_cardCat) return false;
      if(_cardGender!=='all' && p.gender!==_cardGender) return false;
    }
    if(!matchSchool(p,_cardSchool)) return false;
    if(kelasFilter!=='all'){
      const pk=(p.kelas||'').trim();
      if(_cardCat==='KU' || KU_AGES.includes(kelasFilter)){
        if(!matchAgeGrade(pk, kelasFilter)) return false;
      } else if(pk!==kelasFilter && gradeLabel(pk)!==kelasFilter) return false;
    }
    if(ql&&!p.nama.toLowerCase().includes(ql))return false;
    return true;
  });
  const realPlayers=players.filter(p=>!p.__absSessions);
  const cc=document.getElementById('cards-count');if(cc)cc.textContent=realPlayers.length;
  const chipParts = TEAMS.filter(t => ['SMA-Putra','SMA-Putri','SMP'].includes(t.key) || realPlayers.some(p=>p.team===t.team&&p.gender===t.gender))
    .map(t => `${t.short} ${realPlayers.filter(p=>p.inRoster&&p.team===t.team&&p.gender===t.gender).length}/12`);
  document.getElementById('rb-chip').textContent=chipParts.slice(0,4).join(' · ');
  if(!filtered.length){
  var emptyMsg = players.length ? 'No players found' : (role==='pemain' ? 'Your player card was not found. Ask the admin to verify your Player Name matches.' : 'No players yet — add them in Account Center');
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
    const vo2=vo2vals.length?+(vo2vals.reduce((a,b)=>a+b,0)/vo2vals.length).toFixed(1):0;
    const illVals=p.months.map(m=>m.illinois!==''?+m.illinois:0).filter(v=>v>5);
    const illLast=illVals.length?+(illVals.reduce((a,b)=>a+b,0)/illVals.length).toFixed(1):0;
    const beepVals=p.months.map(m=>m.beep!==''?+m.beep:0).filter(v=>v>0);
    const beepLast=beepVals.length?+(beepVals.reduce((a,b)=>a+b,0)/beepVals.length).toFixed(1):0;
    const sortMonths = arr => [...arr].sort((a,b)=>{
      const ya=a.year||new Date().getFullYear(), yb=b.year||new Date().getFullYear();
      if(ya!==yb) return ya-yb;
      return MONTHS.indexOf(a.label)-MONTHS.indexOf(b.label);
    });
    const shootMonths=sortMonths(p.months.filter(m=>m.shoot2!==''||m.shoot3!==''||m.shootFT!==''));
    const physMonths=sortMonths(p.months.filter(m=>(m.beep!==''&&m.beep!==undefined&&m.beep!==null)||(m.vo2!==''&&m.vo2!==undefined&&m.vo2!==null)||(m.illinois!==''&&m.illinois!==undefined&&m.illinois!==null)));
    const scoreTotal=totals(p).total;
    const absentCount=attVals.filter(v=>v<30).length;
    const [aL,aC]=perfLabel(attAvg,'att');
    const [sL,sC]=perfLabel(shootAvg,'shoot');
    const [vL,vC]=perfLabel(vo2,'vo2');
    // Tampilkan semua bulan yang sudah ada data attendance (att !== '')
    const attMonths=sortMonths(p.months.filter(m=>m.att!==''&&m.att!==undefined&&m.att!==null));
    const curRole = sessionStorage.getItem('mo_role');
    const canEditCard = curRole === 'admin' || curRole === 'pelatih';
    const cardHtml=`
<div class="pcard ${gCls}" style="animation-delay:${(shown-1)*0.04}s">
  <div class="pcard-head">
    <div class="pavatar">${initials}</div>
    <div class="pcard-info">
      <div style="display:flex;align-items:center;gap:6px;min-width:0">
        <div class="player-name">${escHtml(p.nama)}</div>
        ${canEditCard ? `<button class="btn-edit-name" title="Edit Player Info & Coach Note" onclick="openEditCardModal('${p.id}')" style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);color:#9FB4DC;border-radius:5px;padding:2px 6px;font-size:.65rem;cursor:pointer;flex-shrink:0;line-height:1.2" onmouseover="this.style.color='#E8B800';this.style.borderColor='rgba(245,197,24,0.4)'" onmouseout="this.style.color='#9FB4DC';this.style.borderColor='rgba(255,255,255,0.12)'">✎</button>` : ''}
      </div>
      <div class="player-meta" style="white-space:normal;line-height:1.35">${escHtml(p.kelas)} &nbsp;·&nbsp; ${p.gender === 'Putri' ? 'Girls' : 'Boys'}${p.school_name ? ' &nbsp;·&nbsp; ' + escHtml(p.school_name) : ''}</div>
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
      :'<div style="font-size:11px;color:#EAD7CE;padding:8px 0;letter-spacing:1px">No data yet</div>'}
    </div>
    <div class="stat-row">
      <div class="stat-label">Avg Attendance</div>
      <div class="stat-bar-wrap">
        <div class="bar-bg"><div class="bar-fill" style="width:${attAvg}%;background:${colorBar(attAvg,80,60)}"></div></div>
        <div class="stat-val" style="color:${colorBar(attAvg,80,60)}">${attAvg?attAvg+'%':'—'}${momDeltaBadge(attMonths, m=>m.att!==''?+m.att:null, '%', false, 0)}</div>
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
          +'<div class="shoot-pill-row"><span class="spl">2PT</span><span class="spv" style="color:'+colorBar(+m.shoot2||0,60,45)+'">'+s2+'</span></div>'
          +'<div class="shoot-pill-row"><span class="spl">3PT</span><span class="spv" style="color:'+colorBar(+m.shoot3||0,40,30)+'">'+s3+'</span></div>'
          +'<div class="shoot-pill-row"><span class="spl">FT</span><span class="spv" style="color:'+colorBar(+m.shootFT||0,80,60)+'">'+ft+'</span></div>'
          +'</div>';
      }).join(''):'<div style="font-size:11px;color:#EAD7CE;padding:8px 0;letter-spacing:1px">No data yet</div>'}
    </div>
    ${[
      ['2PT avg',s2avg,60,45,momDeltaBadge(shootMonths, m=>m.shoot2!==''&&+m.shoot2>0?+m.shoot2:null, '%', false, 0)],
      ['3PT avg',s3avg,40,30,momDeltaBadge(shootMonths, m=>m.shoot3!==''&&+m.shoot3>0?+m.shoot3:null, '%', false, 0)],
      ['FT avg',ftavg,80,60,momDeltaBadge(shootMonths, m=>m.shootFT!==''&&+m.shootFT>0?+m.shootFT:null, '%', false, 0)]
    ].map(([label,val,hi,mid,delta])=>`
    <div class="stat-row">
      <div class="stat-label">${label}</div>
      <div class="stat-bar-wrap">
        <div class="bar-bg"><div class="bar-fill" style="width:${val}%;background:${colorBar(val,hi,mid)}"></div></div>
        <div class="stat-val" style="color:${statColor(val,hi,mid)};white-space:nowrap">${val?val+'%':'—'}${delta}</div>
      </div>
    </div>`).join('')}
    <div class="card-divider"></div>
    <div class="pstat-section">Physical Test</div>
    <div class="att-months" style="margin-bottom:6px">
      ${physMonths.length?physMonths.map(m=>{
        const bp=(m.beep!==''&&m.beep!==undefined&&m.beep!==null)?'Lvl '+m.beep:'—';
        const v2=(m.vo2!==''&&m.vo2!==undefined&&m.vo2!==null)?(+m.vo2).toFixed(1):'—';
        const ag=(m.illinois!==''&&m.illinois!==undefined&&m.illinois!==null)?(+m.illinois).toFixed(1)+'s':'—';
        return '<div class="shoot-pill">'
          +'<div class="shoot-pill-month">'+m.label.slice(0,3)+'</div>'
          +'<div class="shoot-pill-row"><span class="spl">Beep</span><span class="spv" style="color:'+(bp!=='—'?colorBar(+m.beep||0,10,8):'#D4B4B9')+'">'+bp+'</span></div>'
          +'<div class="shoot-pill-row"><span class="spl">VO2</span><span class="spv" style="color:'+(v2!=='—'?colorBar(+m.vo2||0,55,40):'#D4B4B9')+'">'+v2+'</span></div>'
          +'<div class="shoot-pill-row"><span class="spl">Agil</span><span class="spv" style="color:'+(ag!=='—'?colorBar(25-(+m.illinois||0),8,4):'#D4B4B9')+'">'+ag+'</span></div>'
          +'</div>';
      }).join(''):'<div style="font-size:11px;color:#EAD7CE;padding:8px 0;letter-spacing:1px">No data yet</div>'}
    </div>
    <div class="stat-row">
      <div class="stat-label">Beep Test</div>
      <div class="stat-bar-wrap">
        <div class="bar-bg"><div class="bar-fill" style="width:${beepLast>0?Math.min(beepLast/16*100,100):0}%;background:${beepLast>0?colorBar(beepLast,10,8):'#333'}"></div></div>
        <div class="stat-val" style="color:${beepLast>0?statColor(beepLast,10,8):'#D4B4B9'};white-space:nowrap">${beepLast>0?'Lvl '+beepLast:'—'}${momDeltaBadge(physMonths, m=>m.beep!==''&&+m.beep>0?+m.beep:null, '', false, 1)}</div>
      </div>
    </div>
    <div class="stat-row">
      <div class="stat-label">VO2max</div>
      <div class="stat-bar-wrap">
        <div class="bar-bg"><div class="bar-fill" style="width:${Math.min(vo2/65*100,100)}%;background:${colorBar(vo2,55,40)}"></div></div>
        <div class="stat-val" style="color:${statColor(vo2,55,40)};white-space:nowrap">${vo2>15?vo2.toFixed(1):'—'}${momDeltaBadge(physMonths, m=>m.vo2!==''&&+m.vo2>15?+m.vo2:null, '', false, 1)}</div>
      </div>
    </div>
    <div class="stat-row" style="margin-bottom:4px">
      <div class="stat-label">Agility</div>
      <div class="stat-bar-wrap">
        <div class="bar-bg"><div class="bar-fill" style="width:${illLast>0?Math.min((25-illLast)/12*100,100):0}%;background:${illLast>0?colorBar(25-illLast,8,4):'#333'}"></div></div>
        <div class="stat-val" style="color:${illLast>0?statColor(25-illLast,8,4):'#D4B4B9'};white-space:nowrap">${illLast>5?illLast.toFixed(1)+'s':'—'}${momDeltaBadge(physMonths, m=>m.illinois!==''&&+m.illinois>5?+m.illinois:null, 's', true, 1)}</div>
      </div>
    </div>
  </div>
  <div class="pcard-chart">
    <div class="radar-wrap"><canvas id="${canvasId}"></canvas></div>
  </div>
  <div class="ptags">
    <span class="ptag ${aC}">Att: ${aL}</span>
    <span class="ptag ${sC}">Shoot: ${sL}</span>
    <span class="ptag ${vC}">VO2: ${vL}</span>
    ${p.inRoster?'<span class="ptag tag-a">★ Roster</span>':''}
    ${absentCount>=3?'<span class="ptag tag-c">⚠ Frequent Absences</span>':''}
  </div>
  <div class="pcard-footer" style="align-items:flex-end;justify-content:space-between;gap:10px;flex-wrap:wrap">
    ${p.coach_note ? `<div style="flex:1;min-width:150px;padding:7px 10px;border-radius:7px;background:rgba(245,197,24,0.08);border:1px solid rgba(245,197,24,0.24)">
      <div style="font-family:'Barlow Condensed',sans-serif;font-size:.58rem;font-weight:700;letter-spacing:1.8px;color:#F5C518;text-transform:uppercase;margin-bottom:2px">Coach Note</div>
      <div style="font-size:.72rem;color:#FAF0E6;line-height:1.4;white-space:pre-wrap;word-break:break-word">${escHtml(p.coach_note)}</div>
    </div>` : '<div></div>'}
    <button class="btn-download-card" style="flex-shrink:0" data-pid="${p.id}" data-pname="${escHtml(p.nama)}" onclick="downloadCard(this.dataset.pid, this.dataset.pname)">
      <svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
      Download Card
    </button>
  </div>
</div>`;
    grid.innerHTML+=cardHtml;
    if(sessionStorage.getItem('mo_role')==='pemain'){
      const s=totals(p);
      const pct=Math.min(s.total,100);
      const barBg=pct>=70?'linear-gradient(90deg,#B8750A,#F5C518)':pct>=45?'linear-gradient(90deg,#8C162A,#B82538)':'#A66D76';
      const sortedM=sortMonths(p.months);
      const mScores=sortedM.map(m=>({m, ms:scoreMonth(m,p.gender,p.inRoster)}));
      let topDeltaHtml='';
      if(mScores.length>=2){
        const prevT=mScores[mScores.length-2].ms.total, currT=mScores[mScores.length-1].ms.total;
        const d=currT-prevT;
        if(d!==0){
          const col=d>0?'#2ECC71':'#E8445A';
          topDeltaHtml=`<span style="margin-left:auto;font-family:'Barlow Condensed',sans-serif;font-size:.82rem;font-weight:700;color:${col};padding-bottom:5px" title="vs previous month">${d>0?'↑ +':'↓ '}${d} pts</span>`;
        }
      }
      const monthlyHtml=mScores.map(({m,ms},idx)=>{
        let mDelta='';
        if(idx>0){
          const d=ms.total-mScores[idx-1].ms.total;
          if(d!==0){
            const col=d>0?'#2ECC71':'#E8445A';
            mDelta=` <span style="font-size:.7rem;color:${col};font-weight:700">(${d>0?'↑ +':'↓ '}${d})</span>`;
          }
        }
        return `<div class="mb-row"><span class="mb-month">${escHtml(m.label)}</span><span class="mb-score">${ms.total} pts${mDelta}</span></div>`;
      }).join('');
      const scoreCardHtml=`
<div class="total-strip" style="align-self:start;animation:pcFadeUp .35s ease both;animation-delay:.06s">
  <div style="margin-bottom:10px">
    <div style="font-size:.59rem;font-weight:600;color:#EAD7CE;text-transform:uppercase;letter-spacing:.1em;margin-bottom:1px">Player Score · Running Total</div>
    <div style="display:flex;align-items:flex-end;gap:3px">
      <span class="ts-main">${s.total}</span>
      <span style="font-family:'Barlow Condensed',sans-serif;font-size:.95rem;color:#D8B8BD;padding-bottom:5px">pts</span>
      ${topDeltaHtml}
    </div>
    <div style="height:4px;background:rgba(255,255,255,0.06);border-radius:99px;overflow:hidden;margin-top:5px">
      <div style="height:100%;border-radius:99px;background:${barBg};transition:width .6s ease;width:${pct}%"></div>
    </div>
  </div>
  <div class="ts-row"><span class="ts-cat">🗓 Attendance</span><span class="ts-val">${s.att} pts</span></div>
  <div class="ts-row"><span class="ts-cat">🎯 Shooting</span><span class="ts-val">${s.shoot} pts</span></div>
  <div class="ts-row"><span class="ts-cat">🏃 Physical</span><span class="ts-val">${s.phys} pts</span></div>
  ${p.inRoster?`<div class="ts-row"><span class="ts-cat">🏆 Scrimmage</span><span class="ts-val">${s.scrim} pts</span></div><div class="ts-row"><span class="ts-cat">📋 Rubric</span><span class="ts-val">${s.rubric} pts</span></div>`:''}
  <div style="margin-top:9px;border-top:1px solid rgba(255,255,255,0.05);padding-top:8px">
    <div style="font-size:.59rem;font-weight:600;color:#D8B8BD;text-transform:uppercase;letter-spacing:.1em;margin-bottom:5px">Per Month</div>
    <div>${monthlyHtml||'<div class="mb-row"><span class="mb-month" style="color:#D8B8BD">No data yet</span></div>'}</div>
  </div>
</div>`;
      grid.innerHTML+=scoreCardHtml;
    }
  });
  requestAnimationFrame(()=>{
    filtered.forEach(p=>{
      const el=document.getElementById('prc_'+p.id);if(!el)return;
      if(cardCharts[p.id])try{cardCharts[p.id].destroy()}catch(e){}
      const illV=p.months.map(m=>m.illinois!==''?+m.illinois:0).filter(v=>v>5);
      const illAvg=illV.length?(illV.reduce((a,b)=>a+b,0)/illV.length):0;
      const agilityNorm=illAvg>5?Math.max(0,Math.min(Math.round((25-illAvg)/12*100),100)):0;
      const s2v=p.months.map(m=>m.shoot2!==''?+m.shoot2:0).filter(v=>v>0);
      const s3v=p.months.map(m=>m.shoot3!==''?+m.shoot3:0).filter(v=>v>0);
      const ftv=p.months.map(m=>m.shootFT!==''?+m.shootFT:0).filter(v=>v>0);
      const s2a=s2v.length?Math.round(s2v.reduce((a,b)=>a+b,0)/s2v.length):0;
      const s3a=s3v.length?Math.round(s3v.reduce((a,b)=>a+b,0)/s3v.length):0;
      const fta=ftv.length?Math.round(ftv.reduce((a,b)=>a+b,0)/ftv.length):0;
      const vo2v=p.months.map(m=>(m.vo2!==''&&m.vo2!==undefined)?+m.vo2:0).filter(v=>v>15);
      const vo2=vo2v.length?+(vo2v.reduce((a,b)=>a+b,0)/vo2v.length).toFixed(1):0;
      const vo2Norm=vo2>15?Math.min(Math.round((vo2-10)/55*100),100):0;

      // Sync radar color with card stat numbers (Green / Yellow / Red)
      const tierOf=(val,hi,mid,hasData)=>{
        if(!hasData) return null;
        return val>=hi?2:val>=mid?1:0;
      };
      const tierRGB=t=>t===2?'46,204,113':t===1?'245,197,24':t===0?'232,68,90':'122,150,200';
      const tAgil=tierOf(25-illAvg,8,4,illAvg>5);
      const t2PT=tierOf(s2a,60,45,s2a>0);
      const t3PT=tierOf(s3a,40,30,s3a>0);
      const tFT=tierOf(fta,80,60,fta>0);
      const tVO2=tierOf(vo2,55,40,vo2>15);
      const pointColors=[tAgil,t2PT,t3PT,tFT,tVO2].map(t=>`rgba(${tierRGB(t)},1)`);
      const validTiers=[tAgil,t2PT,t3PT,tFT,tVO2].filter(t=>t!==null);
      const avgTier=validTiers.length?validTiers.reduce((a,b)=>a+b,0)/validTiers.length:null;
      const radarRGB=avgTier===null?'122,150,200':avgTier>=1.5?'46,204,113':avgTier>=0.75?'245,197,24':'232,68,90';

      cardCharts[p.id]=new Chart(el,{
        type:'radar',
        data:{
          labels:['Agility','2PT','3PT','Free Throw','VO2max'],
          datasets:[{data:[agilityNorm,s2a,s3a,fta,vo2Norm],borderColor:`rgba(${radarRGB},0.9)`,backgroundColor:`rgba(${radarRGB},0.14)`,pointBackgroundColor:pointColors,pointBorderColor:pointColors,borderWidth:1.8,pointRadius:3.5}]
        },
        options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>{const lbs=['Agility (avg)','2PT %','3PT %','FT %','VO2 (norm)'];if(ctx.dataIndex===0&&illAvg>5)return` ${lbs[0]}: ${ctx.raw} (${illAvg.toFixed(1)}s)`;return` ${lbs[ctx.dataIndex]}: ${ctx.raw}`}}}},scales:{r:{min:0,max:100,grid:{color:'rgba(255,255,255,0.07)'},angleLines:{color:'rgba(255,255,255,0.07)'},pointLabels:{color:'#D4B4B9',font:{size:9,family:"'Barlow Condensed',sans-serif"}},ticks:{display:false}}}}
      });
    });
  });
}


// ════════════ DOWNLOAD PLAYER CARD ════════════
function downloadCard(playerId, playerName) {
  const canvasEl = document.getElementById('prc_' + playerId);
  if (!canvasEl) { showToast('Card not found', 'err'); return; }
  const card = canvasEl.closest('.pcard');
  if (!card) { showToast('Card not found', 'err'); return; }

  const footer = card.querySelector('.pcard-footer');
  if (footer) footer.style.visibility = 'hidden';
  const editBtn = card.querySelector('.btn-edit-name');
  if (editBtn) editBtn.style.visibility = 'hidden';

  showToast('Processing image...');

  html2canvas(card, {
    backgroundColor: '#240910',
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
          var eb = clonedCard.querySelector('.btn-edit-name');
          if (eb) eb.style.visibility = 'hidden';
        }
      }
    }
  }).then(function(c) {
    if (footer) footer.style.visibility = '';
    if (editBtn) editBtn.style.visibility = '';
    var link = document.createElement('a');
    var safeName = playerName.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_\-]/g, '');
    link.download = 'Olifant_' + safeName + '.png';
    link.href = c.toDataURL('image/png');
    link.click();
    showToast('Player Card downloaded! ✓');
  }).catch(function(err) {
    if (footer) footer.style.visibility = '';
    if (editBtn) editBtn.style.visibility = '';
    showToast('Failed to download card', 'err');
    console.error(err);
  });
}

// ════════════ ADMIN / COACH EDIT PLAYER CARD MODAL ════════════
window.openEditCardModal = function(playerId) {
  const role = sessionStorage.getItem('mo_role');
  if (role !== 'admin' && role !== 'pelatih') return;
  const p = players.find(x => x.id === playerId);
  if (!p) return;

  let modal = document.getElementById('edit-card-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'edit-card-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(12,3,6,.88);z-index:999;display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow-y:auto;';
    modal.innerHTML = `
      <div style="background:#38101A;border:1px solid rgba(245,197,24,0.35);border-radius:14px;padding:20px;max-width:410px;width:100%;color:#FAF0E6;margin:auto">
        <h3 style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:1.15rem;color:#E8B800;margin-bottom:14px;text-transform:uppercase;letter-spacing:.06em">Edit Player Details &amp; Evaluation</h3>
        <input type="hidden" id="ec-pid"/>
        <div id="ec-admin-fields">
          <div style="margin-bottom:10px">
            <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Player Name</label>
            <input id="ec-nama" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
            <div>
              <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Grade / KU / Sem</label>
              <input id="ec-kelas" placeholder="e.g. XI / Sem 3 / U14" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
            </div>
            <div>
              <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Date of Birth</label>
              <input id="ec-dob" type="date" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
            </div>
          </div>
          <div style="margin-bottom:10px">
            <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">School / University / Club</label>
            <input id="ec-school" placeholder="e.g. SMA Olifant" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
            <div>
              <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Height (cm)</label>
              <input id="ec-height" type="number" placeholder="175" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
            </div>
            <div>
              <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Weight (kg)</label>
              <input id="ec-weight" type="number" placeholder="68" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
            </div>
          </div>
        </div>
        <div style="margin-bottom:16px">
          <label style="font-size:.63rem;text-transform:uppercase;color:#F5C518;display:block;margin-bottom:4px;font-weight:700">Coach Evaluation Note</label>
          <textarea id="ec-note" rows="3" placeholder="e.g. Great perimeter shooting; focus on weak-hand layups & box-out." style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(245,197,24,0.3);border-radius:7px;color:#FAF0E6;font-size:.82rem;font-family:inherit;resize:vertical"></textarea>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button onclick="document.getElementById('edit-card-modal').style.display='none'" style="padding:7px 14px;border:1px solid rgba(255,255,255,0.15);background:transparent;color:#FAF0E6;border-radius:6px;cursor:pointer;font-size:.75rem">Cancel</button>
          <button onclick="saveEditCardName()" style="padding:7px 16px;border:none;background:linear-gradient(135deg,#8C162A,#B82538);color:#fff;border-radius:6px;cursor:pointer;font-weight:700;font-size:.75rem">Save</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  document.getElementById('ec-pid').value = p.id;
  document.getElementById('ec-nama').value = p.nama || '';
  document.getElementById('ec-kelas').value = p.kelas || 'X';
  document.getElementById('ec-school').value = p.school_name || '';
  document.getElementById('ec-dob').value = p.birth_date || '';
  document.getElementById('ec-height').value = p.height_cm || '';
  document.getElementById('ec-weight').value = p.weight_kg || '';
  document.getElementById('ec-note').value = p.coach_note || '';
  const adminFields = document.getElementById('ec-admin-fields');
  if (adminFields) adminFields.style.display = role === 'admin' ? 'block' : 'none';
  modal.style.display = 'flex';
  setTimeout(() => document.getElementById(role === 'admin' ? 'ec-nama' : 'ec-note').focus(), 50);
};

window.saveEditCardName = function() {
  const role = sessionStorage.getItem('mo_role');
  const pid = document.getElementById('ec-pid').value;
  const p = players.find(x => x.id === pid);
  if (!p) return;

  if (role === 'admin') {
    const nama = document.getElementById('ec-nama').value.trim();
    const kelas = document.getElementById('ec-kelas').value.trim();
    if (!nama) {
      showToast('Name cannot be empty', 'err');
      return;
    }
    p.nama = nama;
    p.kelas = kelas;
    p.school_name = document.getElementById('ec-school').value.trim();
    p.birth_date = document.getElementById('ec-dob').value || '';
    p.height_cm = Number(document.getElementById('ec-height').value) || 0;
    p.weight_kg = Number(document.getElementById('ec-weight').value) || 0;
  }
  p.coach_note = document.getElementById('ec-note').value.trim();

  document.getElementById('edit-card-modal').style.display = 'none';
  savePlayers();
  renderCards();
  renderDashboard();
  renderInputView();
  renderRosterView();
  if (typeof renderAbsensiTable === 'function') renderAbsensiTable();
  showToast('Player details updated!', 'ok');
};


