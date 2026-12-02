// ════════════ SCORING ════════════
function sAtt(v){v=+v;if(isNaN(v))return 0;return v>=90?25:v>=80?20:v>=70?15:v>=60?10:v>=50?5:1}
function s2PT(v){v=+v;if(isNaN(v))return 0;return v>=70?5:v>=50?4:v>=30?3:v>=10?2:1}
function s3PT(v){v=+v;if(isNaN(v))return 0;return v>=50?5:v>=40?4:v>=30?3:v>=20?2:1}
function sFT(v){v=+v;if(isNaN(v))return 0;return v>=90?5:v>=70?4:v>=50?3:v>=30?2:1}
function sBeep(v){v=+v;if(isNaN(v)||v==='')return 0;return v>=10?10:v>=9?8:v>=8?6:v>=7?4:2}
function sIll(v,g){v=+v;if(isNaN(v)||v==='')return 0;return g==='Putra'?(v<=15.2?5:v<=16.1?4:v<=18.1?3:v<=19.3?2:1):(v<=17.0?5:v<=17.9?4:v<=21.7?3:v<=23.0?2:1)}
function sEff(v){v=+v;if(isNaN(v)||v==='')return 0;return v>=15?25:v>=10?20:v>=5?15:v>=1?10:5}
function sRub(m){return(+m.coach||0)+(+m.hustle||0)+(+m.iq||0)+(+m.leadership||0)}
function scoreMonth(m,g,inR){
  const att=m.att!==''?sAtt(m.att):0;
  const shoot=(m.shoot2!==''||m.shoot3!==''||m.shootFT!=='')?s2PT(m.shoot2)+s3PT(m.shoot3)+sFT(m.shootFT):0;
  const phys=(m.beep!==''||m.illinois!=='')?sBeep(m.beep)+sIll(m.illinois,g):0;
  const scrim=(inR&&m.eff!=='')?sEff(m.eff):0;
  const rubric=inR?sRub(m):0;
  return{att,shoot,phys,scrim,rubric,total:att+shoot+phys+scrim+rubric}
}
function totals(p){
  const months=p.months||[];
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
  const shoot=(s2Avg!==null?s2PT(s2Avg):0)+(s3Avg!==null?s3PT(s3Avg):0)+(ftAvg!==null?sFT(ftAvg):0);

  // 3. Physical (max 15: Beep 10 + Agility 5)
  const beepVals=months.map(m=>m.beep!==''?+m.beep:0).filter(v=>v>0);
  const illVals=months.map(m=>m.illinois!==''?+m.illinois:0).filter(v=>v>5);
  const beepAvg=avg(beepVals), illAvg=avg(illVals);
  const phys=(beepAvg!==null?sBeep(beepAvg):0)+(illAvg!==null?sIll(illAvg,p.gender):0);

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
  const sum=rel.reduce((a,p)=>{const m=p.months.find(x=>x.label===label);return a+(m?scoreMonth(m,p.gender,p.inRoster).total:0)},0);
  return+(sum/rel.length).toFixed(1)
}
function getGroup(team,gender){return players.filter(p=>!p.__absSessions&&p.team===team&&p.gender===gender)}

// ════════════ DUMMY DATA ════════════

