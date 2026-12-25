// ════════════ SCORING & KPI RESOLVER ════════════
window.__mapKpiProfiles = window.__mapKpiProfiles || [];

function _kpiMapAgeGroup(grade) {
  const m = String(grade || '').match(/(\d{1,2})/);
  if (!m) return 'ALL';
  const n = +m[1];
  if (n <= 10) return 'U8-10';
  if (n <= 12) return 'U11-12';
  if (n <= 14) return 'U13-14';
  if (n <= 16) return 'U15-16';
  return 'U17-18';
}

function _kpiIsMixEligible(ageGroup) {
  return (
    ageGroup === 'U8-10' ||
    ageGroup === 'U11-12' ||
    ageGroup === 'fundamentals' ||
    ageGroup === 'learn_to_train'
  );
}

function resolveKpiProfile(playerOrScope) {
  const list = Array.isArray(window.__mapKpiProfiles) ? window.__mapKpiProfiles : [];
  if (!list.length || !playerOrScope) return null;

  const rawLevel = String(playerOrScope.level || playerOrScope.team || '').trim().toUpperCase();
  const level = rawLevel === 'KU' ? 'CLUB' : rawLevel;
  const gender = String(playerOrScope.gender || '').trim();
  const org = String(playerOrScope.organization || playerOrScope.schoolName || playerOrScope.school_name || '').trim().toLowerCase();
  const ageGroup = level === 'ACADEMY'
    ? String(
        playerOrScope.ltadStage ||
        playerOrScope.ltad_stage ||
        playerOrScope.ageGroup ||
        playerOrScope.age_group ||
        _kpiMapAgeGroup(playerOrScope.grade || playerOrScope.kelas)
      ).trim()
    : level === 'CLUB'
    ? String(playerOrScope.ageGroup || playerOrScope.age_group || _kpiMapAgeGroup(playerOrScope.grade || playerOrScope.kelas)).trim()
    : 'ALL';

  const findMatch = (lvl, age, gdr, o) => list.find(p => {
    const pLvl = String(p.level || '').trim().toUpperCase();
    const pAge = String(p.age_group || 'ALL').trim();
    const pGdr = String(p.gender || '').trim();
    const pOrg = String(p.organization || '').trim().toLowerCase();
    return pLvl === lvl && pAge === age && pGdr === gdr && pOrg === o;
  }) || null;

  const tryScope = (gdr) => {
    if (!gdr) return null;
    if (org) {
      const m1 = findMatch(level, ageGroup, gdr, org);
      if (m1) return m1;
    }
    const m2 = findMatch(level, ageGroup, gdr, '');
    if (m2) return m2;
    if (ageGroup !== 'ALL') {
      if (org) {
        const m3 = findMatch(level, 'ALL', gdr, org);
        if (m3) return m3;
      }
      const m4 = findMatch(level, 'ALL', gdr, '');
      if (m4) return m4;
    }
    return null;
  };

  let hit = tryScope(gender);
  if (!hit && (level === 'CLUB' || level === 'ACADEMY') && _kpiIsMixEligible(ageGroup)) {
    hit = tryScope('Mix');
  }
  return hit;
}

function evalKpiMetric(profile, testId, rawVal, fallbackFn) {
  if (rawVal === '' || rawVal === null || rawVal === undefined) return 0;
  const num = +rawVal;
  if (!isFinite(num)) return 0;

  const tests = profile && profile.config && Array.isArray(profile.config.tests) ? profile.config.tests : null;
  if (!tests) return fallbackFn(num);

  const tc = tests.find(t => t.id === testId);
  if (!tc) return fallbackFn(num);
  if (!tc.enabled) return 0;

  const tiers = Array.isArray(tc.tiers) ? tc.tiers.slice() : [];
  if (!tiers.length) return fallbackFn(num);

  const isLower = testId === 'illinois' || testId === 't_test' || testId === 'lane_agility' || testId === 'sprint_10m' || testId === 'sprint_20m';
  tiers.sort((a, b) => isLower ? (+a.cutoff - +b.cutoff) : (+b.cutoff - +a.cutoff));

  for (let i = 0; i < tiers.length; i++) {
    const cutoff = +tiers[i].cutoff;
    if (!isFinite(cutoff)) continue;
    if (isLower ? (num <= cutoff) : (num >= cutoff)) {
      const pts = +tiers[i].points;
      return isFinite(pts) ? pts : 0;
    }
  }
  return 1;
}

window.resolveKpiProfile = resolveKpiProfile;
window.evalKpiMetric = evalKpiMetric;
window.loadKpiProfiles = async function () {
  try {
    if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') return;
    const token = sessionStorage.getItem('mo_token') || '';
    if (!token) return;
    const res = await fetch('/api/kpi?token=' + encodeURIComponent(token));
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.success && Array.isArray(data.profiles)) {
      window.__mapKpiProfiles = data.profiles;
      window.dispatchEvent(new CustomEvent('map:kpi-loaded'));
    }
  } catch (e) {
    // Fallback to default scoring silently
  }
};
if (typeof window !== 'undefined') {
  window.addEventListener('map:kpi-updated', function () { window.loadKpiProfiles(); });
  if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('mo_token')) {
    window.loadKpiProfiles();
  }
}

function sAtt(v){v=+v;if(isNaN(v))return 0;return v>=90?25:v>=80?20:v>=70?15:v>=60?10:v>=50?5:1}
function s2PT(v){v=+v;if(isNaN(v))return 0;return v>=70?5:v>=50?4:v>=30?3:v>=10?2:1}
function s3PT(v){v=+v;if(isNaN(v))return 0;return v>=50?5:v>=40?4:v>=30?3:v>=20?2:1}
function sFT(v){v=+v;if(isNaN(v))return 0;return v>=90?5:v>=70?4:v>=50?3:v>=30?2:1}
function sBeep(v){v=+v;if(isNaN(v)||v==='')return 0;return v>=10?10:v>=9?8:v>=8?6:v>=7?4:2}
function sIll(v,g){v=+v;if(isNaN(v)||v==='')return 0;return g==='Putra'?(v<=15.2?5:v<=16.1?4:v<=18.1?3:v<=19.3?2:1):(v<=17.0?5:v<=17.9?4:v<=21.7?3:v<=23.0?2:1)}
function sEff(v){v=+v;if(isNaN(v)||v==='')return 0;return v>=15?25:v>=10?20:v>=5?15:v>=1?10:5}
function sRub(m){return(+m.coach||0)+(+m.hustle||0)+(+m.iq||0)+(+m.leadership||0)}
const CUSTOM_PHYS_IDS=['yoyo_test','t_test','lane_agility','sprint_10m','sprint_20m','standing_vertical','standing_broad'];
function _zeroFallback(){return 0;}
function _scoreCustomPhysMonth(prof,m){
  const ct=(m&&m.customTests&&typeof m.customTests==='object')?m.customTests:null;
  if(!ct||!prof)return 0;
  let sum=0;
  for(let i=0;i<CUSTOM_PHYS_IDS.length;i++){
    const id=CUSTOM_PHYS_IDS[i];
    const v=ct[id];
    if(v!==''&&v!==null&&v!==undefined)sum+=evalKpiMetric(prof,id,v,_zeroFallback);
  }
  return isFinite(sum)?sum:0;
}
function _scoreCustomPhysTotals(prof,months,avgFn){
  if(!prof||!months||!months.length)return 0;
  let sum=0;
  for(let i=0;i<CUSTOM_PHYS_IDS.length;i++){
    const id=CUSTOM_PHYS_IDS[i];
    const vals=months.map(m=>{
      const ct=(m&&m.customTests&&typeof m.customTests==='object')?m.customTests:null;
      const v=ct?ct[id]:'';
      return(v!==''&&v!==null&&v!==undefined&&isFinite(+v)&&+v>0)?+v:null;
    }).filter(v=>v!==null);
    const a=avgFn(vals);
    if(a!==null)sum+=evalKpiMetric(prof,id,a,_zeroFallback);
  }
  return isFinite(sum)?sum:0;
}
function scoreMonth(m,g,inR,player){
  const prof=player?resolveKpiProfile(player):null;
  const att=m.att!==''?sAtt(m.att):0;
  const shoot=(m.shoot2!==''||m.shoot3!==''||m.shootFT!=='')
    ? evalKpiMetric(prof,'shoot_2pt',m.shoot2,s2PT)
      + evalKpiMetric(prof,'shoot_3pt',m.shoot3,s3PT)
      + evalKpiMetric(prof,'shoot_ft',m.shootFT,sFT)
    : 0;
  const hasCorePhys=(m.beep!==''||m.illinois!=='');
  const corePhys=hasCorePhys
    ? evalKpiMetric(prof,'beep_test',m.beep,sBeep)
      + evalKpiMetric(prof,'illinois',m.illinois,function(v){return sIll(v,g);})
    : 0;
  const phys=corePhys+_scoreCustomPhysMonth(prof,m);
  const scrim=(inR&&m.eff!=='')?sEff(m.eff):0;
  const rubric=inR?sRub(m):0;
  return{att,shoot,phys,scrim,rubric,total:att+shoot+phys+scrim+rubric}
}
function totals(p){
  const months=p.months||[];
  const prof=resolveKpiProfile(p);
  const avg=arr=>arr.length?arr.reduce((a,b)=>a+b,0)/arr.length:null;

  // 1. Attendance (max 25)
  const attVals=months.map(m=>(m.att!==''&&m.att!==undefined&&m.att!==null)?+m.att:null).filter(v=>v!==null&&!isNaN(v));
  const attAvg=avg(attVals);
  const att=attAvg!==null?sAtt(attAvg):0;

  // 2. Shooting (max 15: 2PT 5 + 3PT 5 + FT 5)
  const s2Vals=months.map(m=>m.shoot2!==''?+m.shoot2:0).filter(v=>v>0);
  const s3Vals=months.map(m=>m.shoot3!==''?+m.shoot3:0).filter(v=>v>0);
  const ftVals=months.map(m=>m.shootFT!==''?+m.shootFT:0).filter(v=>v>0);
  const s2Avg=avg(s2Vals), s3Avg=avg(s3Vals), ftAvg=avg(ftVals);
  const shoot=(s2Avg!==null?evalKpiMetric(prof,'shoot_2pt',s2Avg,s2PT):0)
    +(s3Avg!==null?evalKpiMetric(prof,'shoot_3pt',s3Avg,s3PT):0)
    +(ftAvg!==null?evalKpiMetric(prof,'shoot_ft',ftAvg,sFT):0);

  // 3. Physical (Beep + Agility + active KPI custom physical tests)
  const beepVals=months.map(m=>m.beep!==''?+m.beep:0).filter(v=>v>0);
  const illVals=months.map(m=>m.illinois!==''?+m.illinois:0).filter(v=>v>5);
  const beepAvg=avg(beepVals), illAvg=avg(illVals);
  const phys=(beepAvg!==null?evalKpiMetric(prof,'beep_test',beepAvg,sBeep):0)
    +(illAvg!==null?evalKpiMetric(prof,'illinois',illAvg,function(v){return sIll(v,p.gender);}):0)
    +_scoreCustomPhysTotals(prof,months,avg);

  // 4. Scrimmage (max 25, roster only)
  const effVals=p.inRoster?months.map(m=>(m.eff!==''&&m.eff!==undefined&&m.eff!==null)?+m.eff:null).filter(v=>v!==null&&!isNaN(v)):[];
  const effAvg=avg(effVals);
  const scrim=(p.inRoster&&effAvg!==null)?sEff(effAvg):0;

  // 5. Coach Rubric (max 20, roster only)
  const rubVals=p.inRoster?months.map(m=>sRub(m)).filter(v=>v>0):[];
  const rubAvg=avg(rubVals);
  const rubric=(p.inRoster&&rubAvg!==null)?Math.round(rubAvg):0;

  return{att,shoot,phys,scrim,rubric,total:att+shoot+phys+scrim+rubric};
}
function radarAvg(group){
  if(!group.length)return[0,0,0,0,0];
  let sA=0,sS=0,sP=0,sSc=0,sR=0;
  group.forEach(p=>{const t=totals(p);sA+=t.att;sS+=t.shoot;sP+=t.phys;sSc+=t.scrim;sR+=t.rubric});
  const maxOf=(cat,mx)=>group.length*mx||1;
  return[sA/maxOf('att',25),sS/maxOf('s',15),sP/maxOf('p',15),sSc/maxOf('sc',25),sR/maxOf('r',20)].map(v=>Math.min(isNaN(v)?0:v,1))
}
function monthlyAvg(group,label){
  const rel=group.filter(p=>p.months.find(m=>m.label===label));
  if(!rel.length)return null;
  const sum=rel.reduce((a,p)=>{const m=p.months.find(x=>x.label===label);return a+(m?scoreMonth(m,p.gender,p.inRoster,p).total:0)},0);
  return+(sum/rel.length).toFixed(1)
}
function getGroup(team,gender){return players.filter(p=>!p.__absSessions&&p.team===team&&p.gender===gender)}

// ════════════ DUMMY DATA ════════════

