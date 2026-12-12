/* D&D 2014: caminar en Rondas, terreno confirmado y Correr. Distancias en ft. */
(function(root,factory){
 const n=typeof module==='object'&&module.exports;
 const api=factory(n?require('./fh-dnd-combat'):root.FHDndCombat,n?require('./fh-dnd-bestiary'):root.FHDndBestiary);
 if(n)module.exports=api;else root.FHDndMovementFeats=api;
})(globalThis,function(B,E){
 'use strict';
 const ft=.3048,epsilon=1e-7;
 const zones=()=>typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones;
 const has=(p,id)=>p?.features?.feats?.some(f=>f.id===id)===true;
 const enabled=s=>!!s.creatureTurns?.order?.some(id=>s.actors[id]?.mapParticipant)||(s.waterGround?.length||0)>0||B.freedomOfMovement(s.player)||!!s.player.warlockEffects?.jump||has(s.player,'mobile')||has(s.player,'charger')||has(s.player,'athlete')||s.player.conditions?.includes('prone')||(s.climbGround?.length||0)>0||B.maneuvers(s.player).includes('bait-and-switch')||!!s.player.evasiveAC||!!s.player.longstride||!!s.creatureTurns?.tacticalMovement||(s.difficultGround?.length||0)>0||zones()?.hasTerrain(s)===true;
 const turn=s=>s.creatureTurns;
 const own=s=>turn(s)?.active&&turn(s).order[turn(s).at]==='player'&&!turn(s).surprised?.includes('player')&&
  !s.player.conditions?.some(c=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(c));
 const measured=(a,b)=>a?.floor===b?.floor?Math.hypot(a.x-b.x,a.z-b.z)/ft:Infinity;
 const ground=p=>({floor:p.floor,x:Math.floor((p.x+epsilon)/(5*ft)),z:Math.floor((p.z+epsilon)/(5*ft))});
 const same=(a,b)=>a.floor===b.floor&&a.x===b.x&&a.z===b.z;
 const manualRough=(s,p)=>(s.difficultGround||[]).some(tile=>same(tile,ground(p)));
 const rough=(s,p)=>manualRough(s,p)||zones()?.rough(s,p)===true;
 function changeGround(s,at,approved,key='difficultGround'){
  if(!at)throw Error('DND_GROUND');
  const t=ground(at);
  if(!['difficultGround','climbGround','waterGround'].includes(key)||!approved||!Number.isInteger(t.floor)||!Number.isInteger(t.x)||!Number.isInteger(t.z))throw Error('DND_GROUND');
  const n=JSON.parse(JSON.stringify(s)),old=n[key]||[];
  if(old.length>=128&&!old.some(x=>same(x,t)))throw Error('DND_GROUND');
  n[key]=old.some(x=>same(x,t))?old.filter(x=>!same(x,t)):[...old,t];
  n.revision++;return n;
 }
 const movement=s=>turn(s)?.tacticalMovement||{feet:0,roughFeet:0,crawlFeet:0,climbFeet:0,swimFeet:0,escapeFeet:0,standFeet:0,straight:0,run:0};
 const climbing=(s,p)=>(s.climbGround||[]).some(tile=>same(tile,ground(p)));
 const water=(s,p)=>(s.waterGround||[]).some(tile=>same(tile,ground(p)));
 const midpoint=(a,b)=>({floor:a.floor,x:(a.x+b.x)/2,z:(a.z+b.z)/2});
 function budget(s){
  const t=turn(s),m=movement(s),base=B.movementSpeed(s.player),limit=base*(1+(t?.dashAction?1:0)+(t?.bonusDashAction?1:0));
  const used=m.feet+(m.crawlFeet||0)+(m.climbFeet||0)+(m.swimFeet||0)+(m.escapeFeet||0)+(m.standFeet||0)+(t?.dashAction&&has(s.player,'mobile')?0:m.roughFeet)+(m.zoneFeet||0);
  return {limit,used,left:B.turnChoiceAllowed(s,'player','move')?Math.max(0,limit-used):0,feet:m.feet,roughFeet:m.roughFeet,straight:m.straight};
 }
 function dash(s,{bonus=false}={}){
  const effects=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
  if(!enabled(s)||!own(s)||!(bonus?effects?.statusFlag(s.player,'bonusDash')&&B.bonusActionAvailable(s,'player'):E.ownActionAvailable(s,'player'))||B.movementSpeed(s.player)<=0)throw Error('DND_DASH');
  const n=JSON.parse(JSON.stringify(s)),t=turn(n);
  if(bonus){t.bonusActionsUsed=[...(t.bonusActionsUsed||[]),'player'];t.bonusDashAction=true;}else{t.actionsUsed=[...(t.actionsUsed||[]),'player'];t.dashAction=true;}
  if(t.tacticalMovement)t.tacticalMovement.straight=0;
  n.revision++;n.actionSequence++;return n;
 }
 const penalty=(s,a,b)=>{if(B.freedomOfMovement(s.player))return 0;const feet=measured(a,b);return feet>epsilon?Math.max(manualRough(s,midpoint(a,b))?1:0,(zones()?.terrainExtra(s,a,b,'rough')||0)/feet):0;};
 const specialCost=(s,a,b)=>zones()?.terrainExtra(s,a,b,'special')||0;
 const swimPenalty=(s,a,b)=>water(s,midpoint(a,b))&&!B.freedomOfMovement(s.player)&&!B.swimsAtWalkSpeed(s.player)&&!B.walksOnWater(s.player)?1:0;
 function escapeFreedom(s,kind,{nonmagical=false}={}){
  if(!nonmagical||!B.freedomOfMovement(s.player)||!own(s)||!s.player.hp||
   !['table','web','restraint'].includes(kind))throw Error('DND_FREEDOM_ESCAPE');
  const n=JSON.parse(JSON.stringify(s)),p=n.player;
  if(kind==='table'&&p.conditions?.includes('grappled'))p.conditions=p.conditions.filter(c=>c!=='grappled');
  else if(kind==='web'&&p.webRestraint)delete p.webRestraint;
  else if(kind==='restraint'&&p.conditions?.includes('restrained'))p.conditions=p.conditions.filter(c=>c!=='restrained');
  else throw Error('DND_FREEDOM_ESCAPE');
  if(budget(n).left<5-epsilon)throw Error('DND_FREEDOM_ESCAPE');
  const m=movement(n);m.escapeFeet=(m.escapeFeet||0)+5;m.run=m.straight=0;
  n.creatureTurns.tacticalMovement=m;n.revision++;return n;
 }
 function fraction(s,a,b){
  if(!turn(s)||!enabled(s))return 1;
  if(!own(s)||!B.turnChoiceAllowed(s,'player','move'))return 0;
  const distance=measured(a,b),up=climbing(s,midpoint(a,b));
  if(up&&s.player.conditions?.includes('prone'))return 0;
  const factor=1+(s.player.conditions?.includes('prone')?1:0)+(up&&!has(s.player,'athlete')&&!B.climbsAtWalkSpeed(s.player)?1:0)+
   (turn(s).dashAction&&has(s.player,'mobile')?0:penalty(s,a,b))+swimPenalty(s,a,b);
  if(!(distance>epsilon))return 0;
  const left=budget(s).left,base=factor-(turn(s).dashAction&&has(s.player,'mobile')?0:penalty(s,a,b));
  const cost=(p,t)=>distance*t*(base+(turn(s).dashAction&&has(s.player,'mobile')?0:penalty(s,a,p)))+specialCost(s,a,p);
  if(left>=cost(b,1)-epsilon)return 1;
  if(!zones()?.terrainExtra(s,a,b,'rough')&&specialCost(s,a,b)<=epsilon)return Math.min(1,left/distance/factor);
  let low=0,high=1;for(let i=0;i<24;i++){const t=(low+high)/2,p={...a,x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:(a.y||0)+((b.y||0)-(a.y||0))*t};if(cost(p,t)<=left)low=t;else high=t;}return low;
 }
 function record(s,from,to){
  if(!turn(s)||!enabled(s)||!own(s))return false;
  if(!B.turnChoiceAllowed(s,'player','move'))throw Error('DND_SPELL_UNAVAILABLE');
  const dx=to.x-from.x,dz=to.z-from.z,dist=measured(from,to);
  if(!Number.isFinite(dist)||dist<=epsilon)return false;
  const t=turn(s),m=movement(s),u=dx/(dist*ft),v=dz/(dist*ft);
  const continuous=m.last&&measured(m.last,from)<1e-3;
  const aligned=continuous&&u*m.u+v*m.v>.999;
  m.feet+=dist;m.roughFeet+=dist*penalty(s,from,to);const zoneCost=specialCost(s,from,to);if(zoneCost>epsilon)m.zoneFeet=(m.zoneFeet||0)+zoneCost;m.swimFeet=(m.swimFeet||0)+dist*swimPenalty(s,from,to);if(s.player.conditions?.includes('prone'))m.crawlFeet=(m.crawlFeet||0)+dist;
  const up=climbing(s,midpoint(from,to)),prone=s.player.conditions?.includes('prone');
  if(up&&!has(s.player,'athlete')&&!B.climbsAtWalkSpeed(s.player))m.climbFeet=(m.climbFeet||0)+dist;
  m.run=up||prone?0:(aligned?m.run||0:0)+dist;
  m.straight=t.dashAction?(aligned?m.straight:0)+dist:0;
  m.u=u;m.v=v;m.last={floor:to.floor,x:to.x,z:to.z};t.tacticalMovement=m;
  return true;
 }
 function resetStraight(s){const m=turn(s)?.tacticalMovement;if(m){m.straight=0;m.run=0;}}
 function stand(s){
  const speed=B.movementSpeed(s.player),cost=has(s.player,'athlete')?5:speed/2;
  if(!own(s)||!s.player.conditions?.includes('prone')||speed<=0||cost>budget(s).left+epsilon)throw Error('DND_STAND');
  const n=JSON.parse(JSON.stringify(s)),m=movement(n);
  m.standFeet=(m.standFeet||0)+cost;m.run=0;m.straight=0;n.creatureTurns.tacticalMovement=m;
  n.player.conditions=n.player.conditions.filter(x=>x!=='prone');n.revision++;return {state:n,cost};
 }
 function jump(s,{from,kind,dx,dz,feet,clear,occupy,confirmed=false}={}){
  if(!confirmed||!own(s)||!enabled(s)||!['long','high'].includes(kind)||s.player.conditions?.includes('prone')||
   !Number.isFinite(feet)||feet<=0||!from||!Number.isFinite(dx)||!Number.isFinite(dz)||Math.abs(Math.hypot(dx,dz)-1)>epsilon)throw Error('DND_JUMP');
  const m=movement(s),need=has(s.player,'athlete')?5:10,aligned=!!m.last&&measured(m.last,from)<1e-3&&m.u*dx+m.v*dz>.999;
  const running=aligned&&m.run>=need-epsilon,str=s.player.abilities.str;
  const limit=(kind==='long'?str:Math.max(0,3+Math.floor((str-10)/2)))*(running?1:.5)*((typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects)?.jumpMultiplier(s.player)||1);
  if(feet>budget(s).left+epsilon||feet>limit+epsilon)throw Error('Salto de '+(running?'carrera':'parado')+': máximo '+limit+' ft con el movimiento disponible.');
  const to=kind==='long'?{floor:from.floor,x:from.x+dx*feet*ft,z:from.z+dz*feet*ft}:from;
  if(kind==='long'&&(clear?.(from,to)!==true||occupy?.(to)!==true))throw Error('Bloqueo o aterrizaje ocupado.');
  const n=JSON.parse(JSON.stringify(s)),next=movement(n);next.feet+=feet;next.last=to;next.run=0;next.straight=0;
  n.creatureTurns.tacticalMovement=next;n.revision++;return {state:n,to,kind,feet,limit,running};
 }
 function protect(s,id,melee){
  if(!turn(s)||!own(s)||!has(s.player,'mobile')||!melee||!s.actors[id]?.mapParticipant)return;
  const t=turn(s);t.mobileProtected=[...new Set([...(t.mobileProtected||[]),id])];
 }
 function departures(s,from,to,actions,visible,{reaction=false}={}){
  if(!turn(s)||!enabled(s)||!(reaction&&s.player.reactionRetreat?.remaining>0||own(s))||measured(from,to)<=epsilon)return [];
  const t=turn(s),options=[];
  for(const [id,actor] of Object.entries(s.actors)){
   const p=actor.mapParticipant?.position;
   if(!p||p.floor!==from.floor||p.floor!==to.floor||actor.mapParticipant.relation!=='hostile'||
    !reaction&&t.mobileProtected?.includes(id)||!E.canReact(s,id))continue;
   for(const action of actions(actor)){
    const cross=E.reachCrossings(p,from,to,action.reach).find(e=>e.kind==='exit')||
     (measured(p,from)<=action.reach+epsilon&&measured(p,to)>action.reach+epsilon?{t:0,position:from}:null);
    if(cross&&visible(actor,p,cross.position))options.push({id,action,t:cross.t,at:cross.position});
   }
  }
  return options.sort((a,b)=>a.t-b.t);
 }
 return Object.freeze({enabled,own,rough,manualRough,climbing,water,changeGround,stand,escapeFreedom,jump,budget,dash,fraction,record,resetStraight,protect,departures});
});
