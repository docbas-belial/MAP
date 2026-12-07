// ════════════ ASSESSMENT VIEW ════════════
var _asmTeam='SMA-Putra',_asmYear=new Date().getFullYear(),_asmMonth=null;
var _asmCat='none',_asmGender='Putra',_asmAge='all',_asmSchool='all';

function renderAsmCatBar(){
  var role=sessionStorage.getItem('mo_role')||'admin';
  var myTim=sessionStorage.getItem('mo_tim')||'';
  var scoped=(role==='pelatih'&&myTim);
  renderCatFilterBar({
    containerId:'asmt-cat-bar',
    cat:_asmCat, gender:_asmGender, age:_asmAge, school:_asmSchool,
    includePlaceholderCat:!scoped, includeAllCat:false, includeAllGender:false, showGradeFilter:true,
    scopedTeam:scoped,
    onCatChange:'onAsmCatChange', onGenderChange:'onAsmGenderChange', onAgeChange:'onAsmAgeChange', onSchoolChange:'onAsmSchoolChange'
  });
}
window.onAsmCatChange=function(v){
  _asmCat=v; _asmAge='all'; _asmSchool='all';
  if(v==='none'){ renderAsmCatBar(); renderAsmTable(); return; }
  var tObj=TEAMS.find(function(t){return t.team===_asmCat&&t.gender===_asmGender;});
  if(tObj) setAsmTeam(tObj.key);
  else renderAsmCatBar();
};
window.onAsmGenderChange=function(g){
  _asmGender=g;
  var tObj=TEAMS.find(function(t){return t.team===_asmCat&&t.gender===_asmGender;});
  if(tObj) setAsmTeam(tObj.key);
  else renderAsmCatBar();
};
window.onAsmAgeChange=function(a){
  _asmAge=a;
  renderAsmTable();
};
window.onAsmSchoolChange=function(s){
  _asmSchool=s||'all';
  renderAsmCatBar();
  renderAsmTable();
};

function renderAssessmentView(){
  renderAsmCatBar();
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
      var tabMap={'SMA-Putra':'SMA-Putra','SMA-Putri':'SMA-Putri','SMP':'SMP','SMP-Putra':'SMP','SMP-Putri':'SMP-Putri','UNIV-Putra':'UNIV-Putra','UNIV-Putri':'UNIV-Putri','KU-Putra':'KU-Putra','KU-Putri':'KU-Putri'};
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
  var tObj=TEAMS.find(function(t){return t.key===team;});
  if(tObj){_asmCat=tObj.team;_asmGender=tObj.gender;}
  renderAsmCatBar();
  // Reset bulan saat ganti kategori — user harus pilih bulan secara eksplisit per kategori
  _asmMonth=null;
  document.querySelectorAll('.asmt-month-chip').forEach(function(b){b.classList.remove('active')});
  var area=document.getElementById('asmt-table-area');
  if(area) area.innerHTML='<div class="asmt-no-month">← Select a month above</div>';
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
  var tim=parts[0],gen=parts[1]||(tim==='SMP'?'Putra':null);
  return players.filter(function(p){
    if(p.__absSessions) return false;
    if(!matchSchool(p, _asmSchool)) return false;
    if(_asmCat === 'none') return (_asmSchool !== 'all' || _asmAge !== 'all') && matchGradeFilter(p.kelas, _asmAge);
    if(p.team!==tim) return false;
    if(gen && p.gender!==gen) return false;
    if(!matchGradeFilter(p.kelas,_asmAge)) return false;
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

  if(role!=='pelatih' && _asmCat==='none' && _asmSchool==='all' && _asmAge==='all'){
    if(saveBar) saveBar.style.display='none';
    area.innerHTML='<div class="asmt-no-month">Please select a Level or Tim filter above to view assessment.</div>';
    return;
  }
  if(!_asmMonth){area.innerHTML='<div class="asmt-no-month">← Select a month above</div>';return;}

  var mLabel=_asmMonth+' '+_asmYear;
  var hdrColStyle='padding:6px 4px;font-size:.6rem;color:#D8B8BD;text-transform:uppercase;letter-spacing:.07em;text-align:center;font-weight:600;border-bottom:1px solid rgba(255,255,255,.06)';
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
      +'<td class="asmt-shot-cell" style="text-align:center;min-width:50px"><span id="asmt-'+p.id+'-vo2disp" style="color:#F5C518;font-family:Barlow Condensed,sans-serif;font-weight:700;font-size:.82rem">'+(m&&m.vo2&&+m.vo2>0?parseFloat(m.vo2).toFixed(1):'—')+'</span></td>'
      +'<td class="asmt-shot-cell"><input class="asmt-phys-inp" id="asmt-'+p.id+'-ill" type="number" min="10" max="40" step="0.1" placeholder="Sec" value="'+ill+'" '+ro+' style="'+(readOnly?'opacity:.5;cursor:not-allowed':'')+'"/></td>'
      +'</tr>';
  }).join('');

  var noData=grp.length===0?'<tr><td colspan="6" style="text-align:center;padding:24px;color:#C29BA2;font-size:.78rem">Tidak ada pemain di kategori ini</td></tr>':'';
  var existCount=grp.filter(function(p){return _asmFindOrNull(p)!==null;}).length;
  if(saveCount) saveCount.textContent=existCount>0?existCount+' pemain sudah punya data bulan ini':'';

  area.innerHTML='<div class="asmt-table-wrap">'
    +'<table class="asmt-tbl">'
    +'<thead>'
    +'<tr>'
    +'<th rowspan="2" style="text-align:left;padding:8px 10px;color:#E8B800;font-size:.65rem;text-transform:uppercase;letter-spacing:.08em;border-right:1px solid rgba(255,255,255,.06)">Player<br><span style="color:#C29BA2;font-weight:400">'+mLabel+'</span></th>'
    +'<th colspan="3" style="'+catHdrStyle+';color:#F5C518">🎯 Shooting Test</th>'
    +'<th colspan="3" style="'+catHdrStyle+';color:#2ECC71;border-left:1px solid rgba(255,255,255,.06)">🏃 Physical Test</th>'
    +'</tr>'
    +'<tr>'
    +'<th style="'+hdrColStyle+'">2-Point<br>Made / Att</th>'
    +'<th style="'+hdrColStyle+'">3-Point<br>Made / Att</th>'
    +'<th style="'+hdrColStyle+'">Free Throw<br>Made / Att</th>'
    +'<th style="'+hdrColStyle+';border-left:1px solid rgba(255,255,255,.06)">Beep Lvl<br>+ Shuttle</th>'
    +'<th style="'+hdrColStyle+';color:#F5C518">VO2max<br><span style=\'font-size:.52rem;opacity:.75\'>ml/kg/min</span></th>'
    +'<th style="'+hdrColStyle+'">Agility<br>Seconds</th>'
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

