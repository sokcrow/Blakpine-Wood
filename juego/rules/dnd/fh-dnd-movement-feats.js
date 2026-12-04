/* D&D 2014: caminar en Rondas, terreno confirmado y Correr. Distancias en ft. */
(function(root,factory){
 const n=typeof module==='object'&&module.exports;
 const api=factory(n?require('./fh-dnd-combat'):root.FHDndCombat,n?require('./fh-dnd-bestiary'):root.FHDndBestiary);
 if(n)module.exports=api;else root.FHDndMovementFeats=api;
})(globalThis,function(B,E){
 'use strict';
 const ft=.3048,epsilon=1e-7;
 const has=(p,id)=>p?.features?.feats?.some(f=>f.id===id)===true;
 const enabled=s=>has(s.player,'mobile')||has(s.player,'charger')||!!s.player.longstride||!!s.creatureTurns?.tacticalMovement||(s.difficultGround?.length||0)>0;
 const turn=s=>s.creatureTurns;
 const own=s=>turn(s)?.active&&turn(s).order[turn(s).at]==='player'&&!turn(s).surprised?.includes('player')&&
  !s.player.conditions?.some(c=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(c));
 const measured=(a,b)=>a?.floor===b?.floor?Math.hypot(a.x-b.x,a.z-b.z)/ft:Infinity;
 const ground=p=>({floor:p.floor,x:Math.floor((p.x+epsilon)/(5*ft)),z:Math.floor((p.z+epsilon)/(5*ft))});
 const same=(a,b)=>a.floor===b.floor&&a.x===b.x&&a.z===b.z;
 const rough=(s,p)=>(s.difficultGround||[]).some(tile=>same(tile,ground(p)));
 function changeGround(s,at,approved){
  if(!at)throw Error('DND_GROUND');
  const t=ground(at);
  if(!approved||!Number.isInteger(t.floor)||!Number.isInteger(t.x)||!Number.isInteger(t.z))throw Error('DND_GROUND');
  const n=JSON.parse(JSON.stringify(s)),old=n.difficultGround||[];
  if(old.length>=128&&!old.some(x=>same(x,t)))throw Error('DND_GROUND');
  n.difficultGround=old.some(x=>same(x,t))?old.filter(x=>!same(x,t)):[...old,t];
  n.revision++;return n;
 }
 const movement=s=>turn(s)?.tacticalMovement||{feet:0,roughFeet:0,crawlFeet:0,straight:0};
 function budget(s){
  const t=turn(s),m=movement(s),base=B.movementSpeed(s.player),limit=base*(t?.dashAction?2:1);
  const used=m.feet+(m.crawlFeet||0)+(t?.dashAction&&has(s.player,'mobile')?0:m.roughFeet);
  return {limit,used,left:Math.max(0,limit-used),feet:m.feet,roughFeet:m.roughFeet,straight:m.straight};
 }
 function dash(s){
  if(!enabled(s)||!own(s)||!E.ownActionAvailable(s,'player')||B.movementSpeed(s.player)<=0)throw Error('DND_DASH');
  const n=JSON.parse(JSON.stringify(s)),t=turn(n);
  t.actionsUsed=[...(t.actionsUsed||[]),'player'];t.dashAction=true;
  if(t.tacticalMovement)t.tacticalMovement.straight=0;
  n.revision++;n.actionSequence++;return n;
 }
 const penalty=(s,a,b)=>rough(s,{floor:a.floor,x:(a.x+b.x)/2,z:(a.z+b.z)/2})?1:0;
 function fraction(s,a,b){
  if(!turn(s)||!enabled(s))return 1;
  if(!own(s))return 0;
  const distance=measured(a,b),factor=1+(s.player.conditions?.includes('prone')?1:0)+(turn(s).dashAction&&has(s.player,'mobile')?0:penalty(s,a,b));
  return distance>epsilon?Math.min(1,budget(s).left/distance/factor):0;
 }
 function record(s,from,to){
  if(!turn(s)||!enabled(s)||!own(s))return false;
  const dx=to.x-from.x,dz=to.z-from.z,dist=measured(from,to);
  if(!Number.isFinite(dist)||dist<=epsilon)return false;
  const t=turn(s),m=movement(s),u=dx/(dist*ft),v=dz/(dist*ft);
  const continuous=m.last&&measured(m.last,from)<1e-3;
  const aligned=continuous&&u*m.u+v*m.v>.999;
  m.feet+=dist;m.roughFeet+=dist*penalty(s,from,to);if(s.player.conditions?.includes('prone'))m.crawlFeet=(m.crawlFeet||0)+dist;
  m.straight=t.dashAction?(aligned?m.straight:0)+dist:0;
  m.u=u;m.v=v;m.last={floor:to.floor,x:to.x,z:to.z};t.tacticalMovement=m;
  return true;
 }
 function resetStraight(s){if(turn(s)?.tacticalMovement)turn(s).tacticalMovement.straight=0;}
 function protect(s,id,melee){
  if(!turn(s)||!own(s)||!has(s.player,'mobile')||!melee||!s.actors[id]?.mapParticipant)return;
  const t=turn(s);t.mobileProtected=[...new Set([...(t.mobileProtected||[]),id])];
 }
 function departures(s,from,to,actions,visible){
  if(!turn(s)||!enabled(s)||!own(s)||measured(from,to)<=epsilon)return [];
  const t=turn(s),options=[];
  for(const [id,actor] of Object.entries(s.actors)){
   const p=actor.mapParticipant?.position;
   if(!p||p.floor!==from.floor||p.floor!==to.floor||actor.mapParticipant.relation!=='hostile'||
    t.mobileProtected?.includes(id)||!E.canReact(s,id))continue;
   for(const action of actions(actor)){
    const cross=E.reachCrossings(p,from,to,action.reach).find(e=>e.kind==='exit')||
     (measured(p,from)<=action.reach+epsilon&&measured(p,to)>action.reach+epsilon?{t:0,position:from}:null);
    if(cross&&visible(actor,p,cross.position))options.push({id,action,t:cross.t,at:cross.position});
   }
  }
  return options.sort((a,b)=>a.t-b.t);
 }
 return Object.freeze({enabled,own,rough,changeGround,budget,dash,fraction,record,resetStraight,protect,departures});
});
