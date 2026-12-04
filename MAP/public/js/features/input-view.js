// ════════════ INPUT VIEW ════════════
function renderInputView(){
  syncAttFromAbsensi(); // pastikan att% sudah fresh dari data absensi
  const sel=document.getElementById('p-select'),prev=sel.value;
  sel.innerHTML='<option value="">— select player —</option>';
  TEAMS.forEach(({team:t,gender:g,label})=>{
    const gp=getGroup(t,g).filter(p=>!p.__absSessions);if(!gp.length)return;
    const og=document.createElement('optgroup');og.label=`── ${label} ──`;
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
    if(area) area.innerHTML='<div style="padding:28px 16px;text-align:center;color:#D8B8BD;font-size:.82rem;line-height:1.8">'
      +'<div style="font-size:2rem;margin-bottom:8px">📅</div>'
      +'<div style="font-weight:600;color:#EAD7CE;margin-bottom:4px">Belum ada data bulan</div>'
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
  lbl.style.color=p.inRoster?'#E8B800':'#D4B4B9';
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
  picker.style.cssText='position:fixed;background:#38101A;border:1px solid rgba(245,197,24,.3);border-radius:12px;padding:12px;z-index:999;box-shadow:0 -4px 32px rgba(0,0,0,.7);min-width:260px';

  function buildPicker(){
    picker.innerHTML='';
    // ── Header tahun ──
    const hdr=document.createElement('div');
    hdr.style.cssText='display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;gap:8px';
    hdr.innerHTML=`
      <span style="font-size:.58rem;font-weight:700;color:#EAD7CE;text-transform:uppercase;letter-spacing:.1em">Select Month</span>
      <div style="display:flex;align-items:center;gap:6px">
        <button id="py-prev" style="width:24px;height:24px;border-radius:5px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.04);color:#EAD7CE;font-size:.85rem;cursor:pointer;display:flex;align-items:center;justify-content:center">‹</button>
        <span id="py-label" style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:1rem;color:#E8B800;min-width:44px;text-align:center">${_pickerYear}</span>
        <button id="py-next" style="width:24px;height:24px;border-radius:5px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.04);color:#EAD7CE;font-size:.85rem;cursor:pointer;display:flex;align-items:center;justify-content:center">›</button>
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
          :'border:1px solid rgba(245,197,24,.28);background:#38101A;color:#E8B800;cursor:pointer;'
      ].join('');
      if(!isUsed){
        btn.onmouseover=()=>btn.style.background='rgba(245,197,24,.18)';
        btn.onmouseout=()=>btn.style.background='#38101A';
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
    info.style.cssText='margin-top:9px;font-size:.59rem;color:#D8B8BD;text-align:center;border-top:1px solid rgba(255,255,255,.06);padding-top:8px';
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
    <div style="font-size:.62rem;color:#D8B8BD;margin-bottom:12px">Masukkan Made dan Attempt. Persentase &amp; skor dihitung otomatis.</div>
    <div class="shoot-grid-hdr">
      <span style="font-size:.59rem;color:#D8B8BD;text-transform:uppercase;letter-spacing:.08em">Shot Type</span>
      <span style="font-size:.59rem;color:#D8B8BD;text-align:center">Made</span>
      <span></span>
      <span style="font-size:.59rem;color:#D8B8BD;text-align:center">Attempt</span>
      <span style="font-size:.59rem;color:#E8B800;text-align:center">%</span>
      <span style="font-size:.59rem;color:#D8B8BD;text-align:right">Score</span>
    </div>
    ${[
      ['2-Point',  'f-2pt', m.shoot2Made||'', m.shoot2Att||'', disp2,  '≥70=5 | 50-69=4 | 30-49=3 | 10-29=2 | &lt;10=1', 'lv-2pt'],
      ['3-Point',  'f-3pt', m.shoot3Made||'', m.shoot3Att||'', disp3,  '≥50=5 | 40-49=4 | 30-39=3 | 20-29=2 | &lt;20=1', 'lv-3pt'],
      ['Free Throw','f-ft', m.ftMade   ||'', m.ftAtt    ||'', dispFT, '≥90=5 | 70-89=4 | 50-69=3 | 30-49=2 | &lt;30=1', 'lv-ft']
    ].map(([lbl,id,made,att,pctDisp,hint,lvId])=>`
    <div class="shoot-grid">
      <span style="font-size:.73rem;font-weight:600;color:#EAD7CE">${lbl}</span>
      <input class="inp-num" id="${id}-made" type="number" min="0" max="999" placeholder="0" value="${made}" oninput="liveUpdate()" style="text-align:center"/>
      <span style="text-align:center;color:#D8B8BD;font-size:.9rem;font-weight:700">/</span>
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
    <div class="inp-row"><span class="inp-label">Agility</span><input class="inp-num" type="number" id="f-ill" min="10" max="40" step="0.1" placeholder="Seconds" value="${m.illinois}" oninput="liveUpdate()"/><span class="inp-unit">s</span><span class="inp-hint">${ilH}</span><span class="inp-pts-live" id="lv-ill">—</span></div>
    <div class="inp-row"><span class="inp-label">VO2max</span><input class="inp-num" type="number" id="f-vo2" min="10" max="80" step="0.1" placeholder="—" value="${m.vo2||''}" readonly style="opacity:.75;cursor:default;background:rgba(245,197,24,0.06);border-color:rgba(245,197,24,0.2);width:72px"/><span style="font-size:.6rem;color:#D8B8BD;flex-shrink:0">ml/kg/min</span><span class="inp-hint" style="color:#5ABFE0">⚡ Auto-kalkulasi (Léger 1988)</span><span class="inp-pts-live" id="lv-vo2" style="color:#F5C518">—</span></div>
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
        return `<div><div style="font-size:.59rem;color:#EAD7CE;font-weight:600;text-transform:uppercase;letter-spacing:.07em;margin-bottom:4px">${lb[ci]}</div>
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
    warn.style.cssText = 'padding:9px 13px;background:rgba(184,37,56,0.08);border:1px dashed rgba(184,37,56,0.3);border-radius:8px;color:#FDBA74;font-size:.75rem;margin-bottom:12px;display:flex;align-items:center;gap:7px';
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
    if(area) area.innerHTML='<div style="padding:28px 16px;text-align:center;color:#D8B8BD;font-size:.82rem;line-height:1.8">'
      +'<div style="font-size:2rem;margin-bottom:8px">📅</div>'
      +'<div style="font-weight:600;color:#EAD7CE;margin-bottom:4px">Belum ada data bulan</div>'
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
  const pct=Math.min(s.total,100);
  bar.style.width=pct+'%';
  bar.style.background=pct>=70?'linear-gradient(90deg,#B8750A,#F5C518)':pct>=45?'linear-gradient(90deg,#8C162A,#B82538)':'#A66D76';
  const mb=document.getElementById('ts-monthly');mb.innerHTML='';
  const sorted=[...p.months].sort((a,b)=>{const ya=a.year||new Date().getFullYear(),yb=b.year||new Date().getFullYear();return ya!==yb?ya-yb:MONTHS.indexOf(a.label)-MONTHS.indexOf(b.label);});
  const mScores=sorted.map(m=>({m,ms:scoreMonth(m,p.gender,p.inRoster)}));
  mScores.forEach(({m,ms},idx)=>{
    let dHtml='';
    if(idx>0){
      const d=ms.total-mScores[idx-1].ms.total;
      if(d!==0) dHtml=` <span style="font-size:.7rem;color:${d>0?'#2ECC71':'#E8445A'};font-weight:700">(${d>0?'↑ +':'↓ '}${d})</span>`;
    }
    const row=document.createElement('div');row.className='mb-row';row.innerHTML=`<span class="mb-month">${m.label}</span><span class="mb-score">${ms.total} pts${dHtml}</span>`;mb.appendChild(row);
  });
}

