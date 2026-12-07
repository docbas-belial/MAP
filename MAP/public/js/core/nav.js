// ════════════ NAV ════════════
const TITLES={dashboard:'📊 Dashboard',rankings:'🏆 Player Rankings',input:'✏️ Input Data',roster:'⭐ Roster 12',cards:'🃏 Player Cards',absensi:'✅ Training Attendance',assessment:'📋 Assessment',competitions:'🏆 Statistics Competitions',accounts:'👥 Account Center'};
function toggleAbsAdd(){
  var panel = document.querySelector('.abs-add-session');
  if(!panel) return;
  if(window.innerWidth <= 640){
    panel.classList.toggle('mob-open');
  } else {
    panel.classList.toggle('abs-collapsed');
  }
}

function closeAllTopbarDropdowns(){
  document.querySelectorAll('.tb-dropdown-wrap.open').forEach(function(w){
    w.classList.remove('open');
    var btn=w.querySelector('[aria-expanded]');
    if(btn) btn.setAttribute('aria-expanded','false');
  });
}

function toggleTopbarDropdown(wrapId, event){
  if(event) event.stopPropagation();
  var wrap=document.getElementById(wrapId);
  if(!wrap) return;
  var willOpen=!wrap.classList.contains('open');
  closeAllTopbarDropdowns();
  if(willOpen){
    wrap.classList.add('open');
    var btn=wrap.querySelector('[aria-expanded]');
    if(btn) btn.setAttribute('aria-expanded','true');
  }
}

if(typeof document!=='undefined'){
  document.addEventListener('click',function(e){
    if(!e.target.closest('.tb-dropdown-wrap')) closeAllTopbarDropdowns();
  });
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape') closeAllTopbarDropdowns();
  });
}

function switchView(name){
  closeAllTopbarDropdowns();
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  document.querySelectorAll('.nb[data-view]').forEach(b=>b.classList.remove('active'));
  document.getElementById('view-'+name).classList.add('active');
  const navKey=(name==='assessment')?'absensi':name;
  const nb=document.querySelector(`.nb[data-view="${navKey}"]`);
  if(nb)nb.classList.add('active');
  document.getElementById('tb-title').textContent=TITLES[name]||name;
  if(typeof renderSeasonDropdown==='function') renderSeasonDropdown();
  if(name==='dashboard')renderDashboard();
  if(name==='rankings')renderRankings();
  if(name==='input')renderInputView();
  if(name==='roster')renderRosterView();
  if(name==='cards')renderCards();
  if(name==='absensi'){loadAbsSessions();renderAbsensiTable();initAbsYearLabel();}
  if(name==='assessment')renderAssessmentView();
  if(name==='competitions' && typeof loadCompetitionStats==='function')loadCompetitionStats();
  if(name==='accounts' && typeof loadAccountsCenter==='function')loadAccountsCenter();
}

