/* Armas mágicas persistentes: posición, vida útil y ataques sin otro lanzamiento. */
(function(root,factory){const n=typeof module==='object'&&module.exports,api=factory(n?require('./fh-dnd-spell-scaling-data.js'):root.FHDndContent2014,n?require('./fh-dnd-spell-profile.js'):root.FHDndSpellProfile);if(n)module.exports=api;else root.FHDndSpellWeapons=api;})(globalThis,function(D,P){
 'use strict';
 const copy=v=>JSON.parse(JSON.stringify(v)),fail=c=>{throw Error(c);},ft=.3048;
 const moduleFor=(file,key)=>typeof module==='object'&&module.exports?require('./fh-dnd-'+file+'.js'):globalThis[key];
 const actorAt=(s,id)=>id==='player'?s?.player:s?.actors&&Object.hasOwn(s.actors,id)?s.actors[id]:null;
 const capable=a=>a?.hp>0&&!a.conditions?.some(c=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(c));
 const point=p=>!!p&&Number.isSafeInteger(p.floor)&&p.floor>=0&&['x','z'].every(k=>Number.isFinite(p[k]))&&(p.y===undefined||Number.isFinite(p.y));
 const key=s=>typeof s==='string'&&s.length>0&&s.length<=160;
 const distance=(w,a,b)=>{const p=w.point(a),q=w.point(b);if(!p||!q||!['x','y','z'].every(k=>Number.isFinite(p[k])&&Number.isFinite(q[k])))fail('DND_SPELL_SPATIAL');return Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)/ft;};
 function valid(state){
  const rows=state?.spellWeapons;if(rows===undefined)return true;
  return Array.isArray(rows)&&rows.length<=100&&new Set(rows.map(w=>w?.id)).size===rows.length&&new Set(rows.map(w=>w?.owner+'|'+w?.spellId)).size===rows.length&&rows.every(w=>w&&key(w.id)&&key(w.owner)&&actorAt(state,w.owner)&&D.spells[w.spellId]?.spell_weapon&&Number.isInteger(w.slotLevel)&&w.slotLevel>=D.spells[w.spellId].level&&w.slotLevel<=9&&['str','dex','con','int','wis','cha'].includes(w.ability)&&Number.isInteger(w.attackBonus)&&Math.abs(w.attackBonus)<=100&&point(w.point)&&(w.castOrigin===undefined||point(w.castOrigin))&&Number.isFinite(w.createdAt)&&Number.isFinite(w.expires)&&w.expires>w.createdAt&&w.expires-w.createdAt<=1440&&Number.isFinite(w.lastUsedAt)&&w.lastUsedAt>=w.createdAt&&w.lastUsedAt<w.expires);
 }
 function active(state,w,now){const a=actorAt(state,w.owner);return a&&w.expires>now&&(!D.spells[w.spellId].concentration||capable(a)&&a.spellcasting?.concentration?.actionId===w.id);}
 function expire(state,now){if(!Number.isFinite(now)||!state.spellWeapons)return false;const live=state.spellWeapons.filter(w=>active(state,w,now));if(live.length===state.spellWeapons.length)return false;state.spellWeapons=live;return true;}
 function targets(state,owner,spellId,where,world){
  const E=moduleFor('spell-effects','FHDndSpellEffects'),source=actorAt(state,owner),rule=D.spells[spellId]?.spell_weapon??D.spells[spellId]?.spell_orbs;
  return ['player',...Object.keys(state.actors)].filter(id=>{const a=actorAt(state,id),p=id==='player'?world.playerPosition():a.mapParticipant?.position;return !!p&&!a.creatureTraitState?.dead&&!E.charmedBy(source,id)&&distance(world,where,p)<=(rule?.rangeFt??5)+1e-7&&world.canAffect(where,p)===true&&(!rule?.ranged||world.cover?.(where,p,id)!=='full');});
 }
 function plan(state,request,world,{initial=false,rangeFt}={}){
  if(!world||['point','playerPosition','canSee','canAffect'].some(k=>typeof world[k]!=='function'))fail('DND_SPELL_SPATIAL');
  const w=initial?null:state.spellWeapons?.find(w=>w.id===request.weaponId&&w.owner===request.actorId),spellId=initial?request.spellId:w?.spellId,rule=D.spells[spellId]?.spell_weapon;
  if(!rule||!initial&&(!w||!active(state,w,request.now)))fail('DND_SPELL_FOLLOWUP');
  const source=actorAt(state,request.actorId),caster=request.actorId==='player'?world.playerPosition():source?.mapParticipant?.position,to=initial?request.spatial?.point:request.destination??w.point,from=initial?caster:w.point;
  const moved=!initial&&distance(world,from,to)>1e-7;
  if(!source||!point(caster)||caster.inactive||caster.sleeping||caster.inElevator||!point(to)||!point(from)||to.inactive||to.sleeping||to.inElevator||distance(world,from,to)>(initial?rangeFt??P.range(D.spells[spellId],source).feet:rule.moveFt)+1e-7||
   (initial&&rule.seeCreation||moved&&rule.seeDestination)&&world.canSee(caster,to)!==true||(initial||!rule.phase)&&world.canAffect(from,to)!==true)fail('DND_SPELL_SPATIAL');
  if(rule.unoccupied&&['player',...Object.keys(state.actors)].some(id=>{const a=actorAt(state,id),p=id==='player'?world.playerPosition():a.mapParticipant?.position;return a.hp>0&&p&&distance(world,p,to)<2-1e-7;}))fail('DND_SPELL_SPATIAL');
  const chosen=request.weaponTargets??request.targets??[],candidates=targets(state,request.actorId,spellId,to,world);
  if(!Array.isArray(chosen)||chosen.length>rule.attacks||chosen.some(id=>!candidates.includes(id)))fail('DND_SPELL_TARGET');
  return {point:copy(to),spellId,targets:[...chosen],candidates,area:{shape:'sphere',origin:world.point(to),size:5*ft}};
 }
 function create(state,request,profile,grant,world=null){
  expire(state,request.now);const rows=(state.spellWeapons||[]).filter(w=>w.owner!==request.actorId||w.spellId!==request.spellId);
  const w={id:request.id,owner:request.actorId,spellId:request.spellId,slotLevel:profile.slotLevel,ability:grant.ability,attackBonus:grant.attackBonus??grant.dc-8,point:copy(request.spatial.point),...(world?{castOrigin:copy(request.actorId==='player'?world.playerPosition():actorAt(state,request.actorId).mapParticipant.position)}:{}),createdAt:request.now,expires:request.now+profile.duration.minutes,lastUsedAt:request.now};
  rows.push(w);state.spellWeapons=rows;return w;
 }
 function strike(state,w,chosen,{world,now,random=Math.random,chooseSanctuary,chooseElven,chooseLuck,chooseTomb,chooseFamiliarResistance,chooseSeeking,canSeek=()=>false,spendSeeking,attackRiders,finishAttackRiders,rollSpec}={}){
  const B=moduleFor('combat','FHDndCombat'),S=moduleFor('sheet','FHDndSheet'),T=moduleFor('creature-traits','FHDndCreatureTraits'),E=moduleFor('spell-effects','FHDndSpellEffects'),actor=actorAt(state,w.owner),rule=D.spells[w.spellId].spell_weapon??D.spells[w.spellId].spell_orbs,profile=(rule.ranged?P.followup:P.resolve)(actor,w.spellId,{slotLevel:w.slotLevel,ability:w.ability}),events=[];
  const caster=w.owner==='player'?world.playerPosition():actor.mapParticipant.position;
  const reveal=()=>{B.breakFade(actor);B.breakSpellVeil(actor);B.reveal(actor);delete actor.warlockShroud;E.consumeStatusFlag(actor,'sanctuaryWard');};
  let attempted=false,seekingUsed=false;
  for(const original of chosen){
   if(!capable(actor)||!active(state,w,now))break;
   if(attempted)reveal();attempted=true;
   const candidates=targets(state,w.owner,w.spellId,w.point,world),id=B.sanctuaryTarget(actor,original,{targetAt:id=>actorAt(state,id),candidates,choose:chooseSanctuary,random});
   if(id===null){events.push({targetId:original,blocked:true,damage:0});continue;}
   const target=actorAt(state,id),at=id==='player'?world.playerPosition():target.mapParticipant.position,range=distance(world,w.point,at),casterRange=distance(world,caster,at);
   if(!T.acceptsSpell(target,w.slotLevel)||moduleFor('spell-zones','FHDndSpellZones')?.spellBlocked(state,{spellId:w.spellId,casterId:w.owner,sourcePoint:w.castOrigin,targetPoint:at,world,now})){events.push({targetId:id,blocked:true,damage:0});continue;}
   const nearHostile=rule.ranged&&['player',...Object.keys(state.actors)].some(id=>{const a=actorAt(state,id),at=id==='player'?world.playerPosition():a.mapParticipant?.position;return id!==w.owner&&capable(a)&&at&&(id==='player'?'ally':a.mapParticipant?.relation)!==(w.owner==='player'?'ally':actor.mapParticipant?.relation)&&(id==='player'?'ally':a.mapParticipant?.relation)!=='neutral'&&distance(world,caster,at)<=5+1e-7&&world.canSee(at,caster)===true&&!a.conditions?.includes('blinded')&&(!B.invisible(actor)||E.statusFlag(a,'seeInvisible'))&&!B.hiddenFrom(actor,id);});
   const flags={attackKind:'spell',ranged:rule.ranged===true,distanceFt:range,sensesDistanceFt:casterRange,targetSeesAttacker:world.canSee(at,caster)===true&&!B.invisible(actor)&&!B.hiddenFrom(actor,id),unseenAttacker:B.hiddenFrom(actor,id),disadvantage:world.canSee(caster,at)!==true||nearHostile&&!B.ignoresNearRangePenalty(actor)};
   const rolled=B.rollAttack(actor,target,{random,ability:w.ability,chooseElven,chooseLuck,...flags});
   if(rolled.guided)flags.advantage=true;if(rolled.disrupted)flags.disadvantage=true;
   let roll=rolled.roll,penalty=roll===20||roll===1?null:B.attackPenalty(actor,k=>B.rollDie(k,random)),rerolled=false;
   const ac=S.effectiveArmorClass(target)+(rule.ranged?B.coverBonus(world.cover?.(caster,at,id)??'none',B.ignoresCover(actor,{ranged:true,spell:true})):0),special=r=>rule.criticalAt!==undefined&&r>=rule.criticalAt;
   const hits=r=>special(r)||B.attackCritical(target,actor,w.owner,r)||r!==1&&r+w.attackBonus-(penalty??0)>ac;
   if(!hits(roll)&&!seekingUsed&&!rolled.lucky&&canSeek(actor)&&typeof chooseSeeking==='function'){
    const pool=Number.isInteger(rolled.elvenIndex)?[rolled.dice[1-rolled.elvenIndex],rolled.dice[2]]:[...rolled.dice],index=chooseSeeking({faces:[...pool],roll,ac,targetId:id});
    if(Number.isInteger(index)&&index>=0&&index<pool.length){Object.assign(actor,spendSeeking(actor));seekingUsed=rerolled=true;pool[index]=B.rollDie(20,random);roll=pool.length===1?pool[0]:B.attackRollFlags(actor,target,flags).advantage?Math.max(...pool):Math.min(...pool);if(roll!==1&&roll!==20&&penalty===null)penalty=B.attackPenalty(actor,k=>B.rollDie(k,random));}
   }
   const eligibility=B.attackDecoy(actor,target,{distanceFt:casterRange,canSee:world.canSee(caster,at)===true,now}),decoy=eligibility?B.decoyResult(B.attackDecoy(actor,target,{distanceFt:casterRange,canSee:world.canSee(caster,at)===true,now,face:B.rollDie(20,random)}),roll,w.attackBonus-(penalty??0)):null;if(decoy)B.consumeDecoy(target,decoy);
   const hit=!decoy&&hits(roll),critical=hit&&(special(roll)||B.attackCritical(target,actor,w.owner,roll)||B.paralyzedCritical(target,hit,range));
   const feint=actor.martialFeint?.targetId===id?actor.martialFeint.face:0;if(feint)delete actor.martialFeint;
   const packets=[];if(hit){for(const part of profile.damage){const raw=critical&&rule.criticalExtraDice?part.max+rollSpec({...part,...P.parseDice(rule.criticalExtraDice+'d'+part.terms[0].sides)},random,false):rollSpec(part,random,critical);packets.push({type:part.type,amount:raw+B.hexbladeDamage(target,actor,w.owner),rolledDice:true});}
    if(B.hexDamageFrom(target,actor,w.owner))packets.push({type:'necrotic',amount:B.rollDie(6,random)+(critical?6:0),magical:true});
    if(B.curseDamageFrom(target,w.owner))packets.push({type:'necrotic',amount:B.rollDie(8,random)+(critical?B.rollDie(8,random):0)});
   }
   if(hit&&feint&&packets.length)packets[0].amount+=feint+(critical?B.rollDie(6,random):0);
   const riders=hit?attackRiders(state,w.owner,id,{weapon:false,melee:!rule.ranged,distanceFt:casterRange,critical,now,random}):null;if(riders)packets.push(...riders.packets);
   const damage=packets.length?B.resolveTurnDamage(state,id,packets,{sourceActor:actor,critical,magical:true,spell:true,now,random,chooseTomb,chooseFamiliarResistance,chooseLuck:id==='player'?chooseLuck:undefined}):{damage:0,damageBreakdown:[]};if(packets.length)B.copyDamageResult(target,damage);
   if(riders)finishAttackRiders(state,w.owner,id,riders,{now,random});events.push({targetId:id,roll,hit,critical,...(rerolled?{seekingUsed:true}:{}),damage:damage.damage,damageBreakdown:damage.damageBreakdown});
  }
  if(attempted)reveal();
  return events;
 }
 function action(state,request,options={}){
  const B=moduleFor('combat','FHDndCombat');if(!B.validState(state)||!request||request.revision!==state.revision||!key(request.id)||(state.spellActions||[]).includes(request.id)||!Number.isFinite(request.now))fail('DND_SPELL_STALE');
  const next=copy(state),w=next.spellWeapons?.find(w=>w.id===request.weaponId&&w.owner===request.actorId),actor=actorAt(next,request.actorId);
  if(!w||!active(next,w,request.now))fail('DND_SPELL_FOLLOWUP');
  if(!capable(actor)||(next.creatureTurns?!B.bonusActionAvailable(next,request.actorId):request.now<w.lastUsedAt+.1-1e-8))fail('DND_BONUS_ACTION_UNAVAILABLE');
  const p=plan(next,request,options.world);w.point=p.point;w.lastUsedAt=request.now;
  const events=strike(next,w,p.targets,{...options,now:request.now});
  if(next.creatureTurns)next.creatureTurns.bonusActionsUsed=[...(next.creatureTurns.bonusActionsUsed||[]),request.actorId];
  next.revision++;next.actionSequence++;next.spellActions=[...(next.spellActions||[]),request.id].slice(-200);next.lastSpell={id:request.id,spellId:w.spellId,events,castingTime:'1 bonus action',followup:true,...(events.some(e=>e.seekingUsed)?{metamagic:'seeking',metamagicCost:2}:{})};expire(next,request.now);
  if(!B.validState(next))fail('DND_SPELL_INVALID');return next;
 }
 function visuals(state,world,now){return (state.spellWeapons||[]).filter(w=>active(state,w,now)).map(w=>({id:w.id,spellId:w.spellId,point:copy(w.point),weapon:true,area:{shape:'sphere',origin:world.point(w.point),size:5*ft}}));}
 return Object.freeze({valid,expire,active,targets,plan,create,strike,action,visuals});
});
