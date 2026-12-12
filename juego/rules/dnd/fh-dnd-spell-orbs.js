/* Reservas mágicas que orbitan al lanzador y se consumen por descarga. */
(function(root,factory){const n=typeof module==='object'&&module.exports,api=factory(n?require('./fh-dnd-spell-scaling-data.js'):root.FHDndContent2014,n?require('./fh-dnd-spell-profile.js'):root.FHDndSpellProfile);if(n)module.exports=api;else root.FHDndSpellOrbs=api;})(globalThis,function(D,P){
 'use strict';
 const copy=v=>JSON.parse(JSON.stringify(v)),fail=c=>{throw Error(c);},ft=.3048;
 const dep=(file,key)=>typeof module==='object'&&module.exports?require('./fh-dnd-'+file+'.js'):globalThis[key];
 const actorAt=(s,id)=>id==='player'?s?.player:s?.actors&&Object.hasOwn(s.actors,id)?s.actors[id]:null;
 const position=(s,id,w)=>id==='player'?w.playerPosition():actorAt(s,id)?.mapParticipant?.position;
 const capable=a=>a?.hp>0&&!a.conditions?.some(c=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(c));
 const key=s=>typeof s==='string'&&s.length>0&&s.length<=160;
 const point=p=>p&&Number.isSafeInteger(p.floor)&&p.floor>=0&&['x','z'].every(k=>Number.isFinite(p[k]))&&(p.y===undefined||Number.isFinite(p.y));
 function distance(w,a,b){const p=w.point(a),q=w.point(b);if(!p||!q||!['x','y','z'].every(k=>Number.isFinite(p[k])&&Number.isFinite(q[k])))fail('DND_SPELL_SPATIAL');return Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)/ft;}
 function capacity(actor,id,level){return P.resolve(actor,id,{slotLevel:level}).orbs.count;}
 function valid(s){
  const rows=s?.spellOrbs;if(rows===undefined)return true;
  return Array.isArray(rows)&&rows.length<=100&&new Set(rows.map(o=>o?.id)).size===rows.length&&new Set(rows.map(o=>o?.owner+'|'+o?.spellId)).size===rows.length&&rows.every(o=>{
   const actor=actorAt(s,o?.owner),spell=D.spells[o?.spellId];
   return !!actor&&!!spell?.spell_orbs&&key(o.id)&&key(o.owner)&&Number.isSafeInteger(o.slotLevel)&&o.slotLevel>=spell.level&&o.slotLevel<=9&&['str','dex','con','int','wis','cha'].includes(o.ability)&&Number.isSafeInteger(o.attackBonus)&&Math.abs(o.attackBonus)<=100&&Number.isSafeInteger(o.dc)&&o.dc>=0&&o.dc<=100&&Number.isSafeInteger(o.remaining)&&o.remaining>=1&&o.remaining<=capacity(actor,o.spellId,o.slotLevel)&&(o.castOrigin===undefined||point(o.castOrigin))&&Number.isFinite(o.createdAt)&&Number.isFinite(o.expires)&&o.expires>o.createdAt&&o.expires-o.createdAt<=1440&&Number.isFinite(o.lastUsedAt)&&o.lastUsedAt>=o.createdAt&&o.lastUsedAt<o.expires;
  });
 }
 function active(s,o,now){const actor=actorAt(s,o.owner);return !!actor&&o.remaining>0&&o.expires>now&&(!D.spells[o.spellId].concentration||capable(actor)&&actor.spellcasting?.concentration?.actionId===o.id);}
 function expire(s,now){
  if(!Number.isFinite(now)||!s.spellOrbs)return false;
  const live=[];let changed=false;
  for(const o of s.spellOrbs){if(active(s,o,now))live.push(o);else{const a=actorAt(s,o.owner);if(a?.spellcasting?.concentration?.actionId===o.id)a.spellcasting.concentration=null;changed=true;}}
  if(changed)s.spellOrbs=live;return changed;
 }
 function create(s,request,profile,grant,world=null){
  expire(s,request.now);
  const o={id:request.id,owner:request.actorId,spellId:request.spellId,slotLevel:profile.slotLevel,ability:grant.ability,attackBonus:grant.attackBonus,dc:grant.dc,remaining:profile.orbs.count,...(world?{castOrigin:copy(position(s,request.actorId,world))}:{}),createdAt:request.now,expires:request.now+profile.duration.minutes,lastUsedAt:request.now};
  s.spellOrbs=[...(s.spellOrbs||[]).filter(x=>x.owner!==o.owner||x.spellId!==o.spellId),o];return o;
 }
 function impact(world,from,to){
  if(world.canAffect(from,to)===true)return copy(to);
  if(world.canAffect(from,from)!==true)fail('DND_SPELL_SPATIAL');
  let low=0,high=1;
  const at=t=>({floor:from.floor,x:from.x+(to.x-from.x)*t,z:from.z+(to.z-from.z)*t,y:(from.y||0)+((to.y||0)-(from.y||0))*t});
  for(let i=0;i<28;i++){const middle=(low+high)/2;if(world.canAffect(from,at(middle))===true)low=middle;else high=middle;}
  return at(low);
 }
 function plan(s,request,world,{initial=false,partial=false}={}){
  if(!world||['point','playerPosition','canSee','canAffect'].some(k=>typeof world[k]!=='function'))fail('DND_SPELL_SPATIAL');
  const o=initial?null:s.spellOrbs?.find(o=>o.id===request.orbId&&o.owner===request.actorId),id=initial?request.spellId:o?.spellId,rule=D.spells[id]?.spell_orbs,actor=actorAt(s,request.actorId),from=position(s,request.actorId,world);
  if(!actor||!rule||!initial&&(!o||!active(s,o,request.now)))fail('DND_SPELL_FOLLOWUP');
  if(!point(from)||from.inactive||from.sleeping||from.inElevator)fail('DND_SPELL_SPATIAL');
  distance(world,from,from);
  if(rule.ranged){
   const chosen=request.orbTargets??[];
   if(!Array.isArray(chosen)||chosen.length!==(initial?0:1)||request.orbPoints?.length)fail('DND_SPELL_TARGET');
   const candidates=dep('spell-weapons','FHDndSpellWeapons').targets(s,request.actorId,id,from,world);
   if(chosen.some(id=>!candidates.includes(id)))fail('DND_SPELL_TARGET');
   return {spellId:id,point:copy(from),targets:[...chosen],candidates,volumes:[],areas:[]};
  }
  const points=request.orbPoints??[],profile=P.followup(actor,id,{slotLevel:request.slotLevel??o?.slotLevel}),limit=Math.min(rule.perAction,o?.remaining??capacity(actor,id,request.slotLevel??D.spells[id].level));
  if(!Array.isArray(points)||points.length>limit||!initial&&!partial&&!points.length||request.orbTargets?.length)fail('DND_SPELL_ALLOCATION');
  const G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea;
  const impacts=points.map(to=>{if(!point(to)||to.floor!==from.floor||distance(world,from,to)>profile.range.feet+1e-7)fail('DND_SPELL_SPATIAL');return impact(world,from,to);});
  const areas=impacts.map(p=>({shape:profile.area.shape,origin:world.point(p),size:profile.area.sizeFt*ft}));
  return {spellId:id,point:copy(from),points:impacts,areas,volumes:areas.map(a=>G.create(a)),profile,limit};
 }
 function fire(s,o,plan,options){
  const {world,now,random=Math.random,chooseLuck,chooseTomb,chooseFamiliarResistance,rollSpec}=options,rule=D.spells[o.spellId].spell_orbs,actor=actorAt(s,o.owner),events=[];
  if(rule.ranged){
   events.push(...dep('spell-weapons','FHDndSpellWeapons').strike(s,{...o,point:plan.point},plan.targets,options));o.remaining-=plan.targets.length;
  }else{
   const B=dep('combat','FHDndCombat'),T=dep('creature-traits','FHDndCreatureTraits');
   for(const [index,volume]of plan.volumes.entries()){
    if(!capable(actor)||!active(s,o,now))break;
    const raw=rollSpec(plan.profile.damage[0],random),origin=plan.points[index];o.remaining--;
    for(const id of ['player',...Object.keys(s.actors)]){
     const target=actorAt(s,id),at=position(s,id,world);if(!at||at.floor!==origin.floor||!volume.contains(world.point(at))||world.canAffect(origin,at)!==true||target.creatureTraitState?.dead||!T.acceptsSpell(target,o.slotLevel)||(typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones)?.spellBlocked(s,{spellId:o.spellId,casterId:o.owner,sourcePoint:o.castOrigin,targetPoint:at,world,now:options.now}))continue;
     const cover=world.cover?.(origin,at,id)??'none';if(cover==='full')continue;
     const saved=B.savingThrow(target,'dex',o.dc,{magical:true,bonusModifier:B.coverBonus(cover),random,chooseLuck:id==='player'?chooseLuck:undefined}).success;
     const part=plan.profile.damage[0],amount=Math.floor(raw*T.saveDamage(target,{ability:'dex',halfOnSuccess:true,success:saved,magical:true}));
     const damage=B.resolveTurnDamage(s,id,[{type:part.type,amount,rolledDice:true,ignoreResistance:actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===part.type)}],{sourceActor:actor,magical:true,spell:true,now,random,chooseLuck:id==='player'?chooseLuck:undefined,chooseTomb,chooseFamiliarResistance});
     B.copyDamageResult(target,damage);events.push({targetId:id,meteor:index,saved,damage:damage.damage,damageBreakdown:damage.damageBreakdown});
    }
   }
   if(plan.points.length){const E=dep('spell-effects','FHDndSpellEffects');B.breakFade(actor);B.breakSpellVeil(actor);B.reveal(actor);delete actor.warlockShroud;E.consumeStatusFlag(actor,'sanctuaryWard');}
  }
  expire(s,now);return events;
 }
 function action(state,request,options={}){
  const B=dep('combat','FHDndCombat');if(!B.validState(state)||!request||request.revision!==state.revision||!key(request.id)||(state.spellActions||[]).includes(request.id)||!Number.isFinite(request.now))fail('DND_SPELL_STALE');
  const next=copy(state),o=next.spellOrbs?.find(o=>o.id===request.orbId&&o.owner===request.actorId),actor=actorAt(next,request.actorId);
  if(!o||!active(next,o,request.now))fail('DND_SPELL_FOLLOWUP');
  if(!capable(actor)||(next.creatureTurns?!B.bonusActionAvailable(next,request.actorId):request.now<o.lastUsedAt+.1-1e-8))fail('DND_BONUS_ACTION_UNAVAILABLE');
  const p=plan(next,request,options.world);o.lastUsedAt=request.now;
  const events=fire(next,o,p,{...options,...options.prepare?.(actor,o),now:request.now});
  if(next.creatureTurns)next.creatureTurns.bonusActionsUsed=[...(next.creatureTurns.bonusActionsUsed||[]),request.actorId];
  next.revision++;next.actionSequence++;next.spellActions=[...(next.spellActions||[]),request.id].slice(-200);next.lastSpell={id:request.id,spellId:o.spellId,events,castingTime:'1 bonus action',followup:true,...(p.areas.length?{areas:p.areas}:{})};
  if(!B.validState(next))fail('DND_SPELL_INVALID');return next;
 }
 function visuals(s,world,now){return (s.spellOrbs||[]).filter(o=>active(s,o,now)).flatMap(o=>{const p=position(s,o.owner,world);return p?[{id:o.id,spellId:o.spellId,point:{...p},orbs:o.remaining}]:[];});}
 function lights(s,world,now){return (s.spellOrbs||[]).filter(o=>D.spells[o.spellId].spell_orbs.light&&active(s,o,now)).flatMap(o=>{const p=position(s,o.owner,world);return p?[{id:o.id,point:{...p},brightFt:o.remaining>=4?30:0,dimFt:30}]:[];});}
 return Object.freeze({valid,active,expire,create,capacity,plan,fire,action,visuals,lights});
});
