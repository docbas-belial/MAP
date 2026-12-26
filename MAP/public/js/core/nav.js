// ════════════ NAV ════════════
const TITLES={dashboard:'Dashboard',rankings:'Player Rankings',input:'Input Data',roster:'Roster 12',cards:'Player Cards',absensi:'Training Attendance',assessment:'Assessment',competitions:'Statistics Competitions',accounts:'Account Center',kpi:'KPI Standard'};

// Views that can be reached from the URL. "input" has no sidebar button but is
// opened from dashboard rows, so it is allowed wherever the dashboard is.
const VIEWS_PER_ROLE={
  admin:   ["dashboard","rankings","input","roster","cards","absensi","assessment","competitions","accounts","kpi"],
  pelatih: ["dashboard","rankings","input","roster","cards","absensi","assessment","competitions","kpi"],
  guru:    ["dashboard","rankings","input","roster","absensi","assessment"],
  pemain:  ["cards","competitions"]
};

function currentRoleForNav(){
  return sessionStorage.getItem('mo_role') || 'admin';
}
function allowedViewsForRole(role){
  return VIEWS_PER_ROLE[role] || VIEWS_PER_ROLE.admin;
}
function canAccessView(name){
  return allowedViewsForRole(currentRoleForNav()).indexOf(name) !== -1;
}
function defaultViewForRole(){
  return allowedViewsForRole(currentRoleForNav())[0] || 'dashboard';
}
function viewFromHash(){
  return String(location.hash || '').replace(/^#\/?/, '').trim();
}

function toggleAbsAdd(){
  var panel = document.querySelector('.abs-add-session');
  if(!panel) return;
  if(window.innerWidth <= 640){
    panel.classList.toggle('mob-open');
  } else {
    panel.classList.toggle('abs-collapsed');
  }
}

function toggleSidebarRail(){
  var sb=document.getElementById('sidebar');
  var btn=document.getElementById('rail-toggle-btn');
  if(!sb) return;
  var expanded=sb.classList.toggle('rail-expanded');
  if(btn) btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
}

function closeSidebarRail(){
  var sb=document.getElementById('sidebar');
  var btn=document.getElementById('rail-toggle-btn');
  if(!sb || !sb.classList.contains('rail-expanded')) return;
  sb.classList.remove('rail-expanded');
  if(btn) btn.setAttribute('aria-expanded', 'false');
}

function handleTrackingNavClick(){
  var sb=document.getElementById('sidebar');
  var grp=document.getElementById('nav-group-tracking');
  var isExpanded=sb && (sb.classList.contains('rail-expanded') || sb.classList.contains('mob-open'));
  if(isExpanded && grp){
    var willOpen=!grp.classList.contains('open');
    grp.classList.toggle('open', willOpen);
    var trigger=grp.querySelector('.nb-has-sub');
    if(trigger) trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    return;
  }
  switchView('absensi');
}

function toggleMobileSidebar(){
  var sb=document.getElementById('sidebar');
  var bd=document.getElementById('sidebar-backdrop');
  if(!sb) return;
  var willOpen=!sb.classList.contains('mob-open');
  sb.classList.toggle('mob-open', willOpen);
  if(bd) bd.classList.toggle('open', willOpen);
}

function closeMobileSidebar(){
  var sb=document.getElementById('sidebar');
  var bd=document.getElementById('sidebar-backdrop');
  if(sb) sb.classList.remove('mob-open');
  if(bd) bd.classList.remove('open');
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
    if(!e.target.closest('#sidebar')) closeSidebarRail();
  });
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'){
      closeAllTopbarDropdowns();
      closeMobileSidebar();
      closeSidebarRail();
    }
  });
}

function switchView(name, opts){
  opts = opts || {};
  if(!canAccessView(name)){
    const fallback = defaultViewForRole();
    if(!fallback || fallback === name) return;
    return switchView(fallback, { replace: true });
  }
  closeAllTopbarDropdowns();
  closeMobileSidebar();
  closeSidebarRail();
  var yearSec=document.getElementById('dropdown-year-section');
  if(yearSec) yearSec.style.display = (currentRoleForNav()==='admin') ? '' : 'none';
  document.querySelectorAll('#user-profile-dropdown [data-admin-view]').forEach(function(btn){
    var v=btn.getAttribute('data-admin-view');
    btn.style.display = canAccessView(v) ? '' : 'none';
  });
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  document.querySelectorAll('.nb[data-view]').forEach(b=>b.classList.remove('active'));
  document.querySelectorAll('.nb-sub-item[data-sub-view]').forEach(function(b){
    var subView=b.getAttribute('data-sub-view');
    b.style.display=canAccessView(subView)?'':'none';
    b.classList.toggle('active', subView===name);
  });
  document.getElementById('view-'+name).classList.add('active');
  const navKey=(name==='assessment')?'absensi':name;
  const nb=document.querySelector(`.nb[data-view="${navKey}"]`);
  if(nb){
    nb.classList.add('active');
    var pageIcon=document.getElementById('tb-page-icon');
    var nbSvg=nb.querySelector('svg');
    if(pageIcon && nbSvg) pageIcon.innerHTML=nbSvg.outerHTML;
  }
  var trackingGrp=document.getElementById('nav-group-tracking');
  if(trackingGrp && (name==='absensi' || name==='assessment')){
    trackingGrp.classList.add('open');
    var trBtn=trackingGrp.querySelector('.nb-has-sub');
    if(trBtn) trBtn.setAttribute('aria-expanded','true');
  }
  document.getElementById('tb-title').textContent=TITLES[name]||name;
  if(!opts.fromHistory){
    const hash = '#' + name;
    if(opts.replace) history.replaceState({ view: name }, '', hash);
    else if(location.hash !== hash) history.pushState({ view: name }, '', hash);
  }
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
  if(name==='kpi' && typeof window!=='undefined')window.dispatchEvent(new CustomEvent('map:kpi-open'));
}

// Browser back/forward should move between app views instead of leaving the app.
if(typeof window!=='undefined'){
  window.addEventListener('popstate', function(){
    if(!sessionStorage.getItem('mo_token')) return;
    const name = viewFromHash();
    if(!name) return;
    if(!canAccessView(name)){
      switchView(defaultViewForRole(), { replace: true });
      return;
    }
    switchView(name, { fromHistory: true });
  });
}

