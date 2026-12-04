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
          <div style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:.95rem;color:#FAF0E6">${e.label} ${e.year}</div>
          <div style="font-size:.62rem;color:#D8B8BD;margin-top:2px">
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
      (alreadyHave?` <span style="color:#D8B8BD">· ${alreadyHave} pemain sudah punya, dilewati</span>`:'')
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

