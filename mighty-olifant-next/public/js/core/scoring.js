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
  let att=0,shoot=0,phys=0,scrim=0,rubric=0;
  p.months.forEach(m=>{const s=scoreMonth(m,p.gender,p.inRoster);att+=s.att;shoot+=s.shoot;phys+=s.phys;scrim+=s.scrim;rubric+=s.rubric});
  return{att,shoot,phys,scrim,rubric,total:att+shoot+phys+scrim+rubric}
}
function radarAvg(group){
  if(!group.length)return[0,0,0,0,0];
  let sA=0,sS=0,sP=0,sSc=0,sR=0;
  group.forEach(p=>{const t=totals(p);sA+=t.att;sS+=t.shoot;sP+=t.phys;sSc+=t.scrim;sR+=t.rubric});
  const maxOf=(cat,mx)=>group.reduce((a,p)=>a+p.months.length*mx,0)||1;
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

