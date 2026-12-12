/* Encantamientos de armas: estado temporal, reservas y perfiles compartidos. */
(function(root,factory){const n=typeof module==='object'&&module.exports,api=factory(n?require('./fh-dnd-spell-scaling-data.js'):root.FHDndContent2014,n?require('./fh-dnd-spell-profile.js'):root.FHDndSpellProfile,n?require('./fh-dnd-arms.js'):root.FHDndArms);if(n)module.exports=api;else root.FHDndWeaponSpells=api;})(globalThis,function(D,P,A){
 'use strict';
 const fail=()=>{throw Error('DND_SPELL_WEAPON');},copy=v=>JSON.parse(JSON.stringify(v)),sizes=['tiny','small','medium','large','huge','gargantuan'];
 const at=(s,id)=>id==='player'?s?.player:s?.actors?.[id],held=(a,id)=>A.held(a).includes(id),weapon=(a,id)=>a.attacks?.find(w=>w.id===id);
 const data=id=>D.spells[id]?.weapon_enchantment;
 const generated=id=>'spell-'+id;
 const label=id=>(typeof module==='object'&&module.exports?require('./fh-dnd-spell-strings.js'):globalThis.FH_DND_SPELL_TEXT).weaponNames[id];
 const entry=(a,id)=>a?.warlockEffects?.[id];
 const ammo=w=>['shortbow','longbow'].includes(w?.pactForm??w?.id)?'arrow':['lightCrossbow','handCrossbow','heavyCrossbow'].includes(w?.pactForm??w?.id)?'crossbow-bolt':null;
 function options(actor,spellId){const rule=data(spellId);if(!rule||!actor?.attacks)return [];return actor.attacks.filter(w=>{
  if(w.spellGenerated||w.id==='unarmed'||w.natural||w.improvised)return false;
  if(rule.kind==='shillelagh')return ['club','quarterstaff'].includes(w.id)&&held(actor,w.id);
  if(rule.kind==='ammo')return !!ammo(w)&&actor.inventory?.items?.some(i=>i.id===ammo(w)&&i.quantity>0);
  if(rule.kind==='bonus'){const S=typeof module==='object'&&module.exports?require('./fh-dnd-sheet.js'):globalThis.FHDndSheet;return !S.attack(actor,w.id).magical&&!Object.entries(actor.warlockEffects||{}).some(([key,e])=>data(key)?.kind==='bonus'&&e.weaponId===w.id);}
  return false;
 });}
 function preview(actor,id,slotLevel,ability){const rule=data(id);if(!rule)return null;const context={slotLevel,baseLevel:D.spells[id].level},modifier=Math.floor(((actor.abilities?.[ability]??10)-10)/2),count=rule.dice?P.scalar(rule.dice,context):rule.kind==='stones'?1:0;return {kind:rule.kind,bonus:rule.bonus?P.scalar(rule.bonus,context):null,charges:rule.charges?P.scalar(rule.charges,context):rule.kind==='stones'?3:null,damage:count?P.parseDice(count+'d'+(rule.kind==='shadow'?8:6),0):rule.element?P.parseDice(P.scalar(rule.bonus,context)+'d4',0):null,modifier:rule.kind==='blade'?0:modifier};}
 function plan(state,request,profile,grant){
  const rule=data(request.spellId);if(!rule)return null;
  const source=at(state,request.actorId),target=at(state,request.targets?.[0]);
  if(!target||!Array.isArray(target.attacks)||request.targets.length!==1||!Number.isFinite(request.now))fail();
  if(rule.self&&target!==source)fail();
  const id=request.weaponId??target.activeAttackId,w=weapon(target,id),S=typeof module==='object'&&module.exports?require('./fh-dnd-sheet.js'):globalThis.FHDndSheet;
  if(rule.kind==='bonus'||rule.kind==='shillelagh'){
   if(!w||w.id==='unarmed'||w.natural||w.improvised||w.spellGenerated||rule.kind==='shillelagh'&&(!['club','quarterstaff'].includes(id)||!held(target,id))||rule.kind==='bonus'&&(S.attack(target,id).magical||Object.entries(target.warlockEffects||{}).some(([key,e])=>data(key)?.kind==='bonus'&&e.weaponId===id)))fail();
   return {weaponId:id};
  }
  if(rule.kind==='ammo'){
   const ammoId=ammo(w),available=target.inventory?.items?.find(i=>i.id===ammoId)?.quantity??0,max=P.scalar(rule.charges,{slotLevel:profile.slotLevel,baseLevel:D.spells[request.spellId].level}),count=request.ammoCount??Math.min(max,available);
   if(!ammoId||!Number.isSafeInteger(count)||count<1||count>max||count>available)fail();
   return {ammoId,charges:count};
  }
  const count=rule.kind==='stones'?(request.ammoCount??3):null;
  if(count!==null&&(!Number.isSafeInteger(count)||count<1||count>3))fail();
  const h=A.held(target),existing=generated(request.spellId),hand=h.indexOf(existing)>=0?h.indexOf(existing):h.indexOf(null);
  if(hand<0||hand===1&&target.features?.creation?.input?.shield)fail();
  return {hand,...(count!==null?{charges:count}:{})};
 }
 function apply(state,request,profile,grant,prepared){
  if(!prepared)return;
  const id=request.spellId,rule=data(id),target=at(state,request.targets[0]),source=at(state,request.actorId),E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
  // Volver a lanzar los trucos termina las piedras o el bastón anteriores del mismo lanzador.
  if(['stones','shillelagh'].includes(rule.kind))for(const a of [state.player,...Object.values(state.actors)])if(entry(a,id)?.owner===request.actorId)E.removeStatus(a,id);
  E.removeStatus(target,id);
  const e={owner:request.actorId,actionId:request.id,level:profile.slotLevel,expires:request.now+profile.duration.minutes,concentrating:profile.duration.concentration,weaponSpell:true,ability:grant.ability,modifier:Math.floor((source.abilities[grant.ability]-10)/2),...copy(prepared)};
  if(rule.kind==='bonus'){e.bonus=P.scalar(rule.bonus,{slotLevel:profile.slotLevel,baseLevel:D.spells[id].level});if(rule.element)e.element=request.effectChoice;}
  (target.warlockEffects||(target.warlockEffects={}))[id]=e;
  if(['stones','blade','shadow'].includes(rule.kind)){
   const attackId=generated(id),sides=rule.kind==='blade'?6:rule.kind==='stones'?6:8,count=rule.kind==='stones'?1:P.scalar(rule.dice,{slotLevel:profile.slotLevel,baseLevel:D.spells[id].level});
   e.generatedAttackId=attackId;e.previousAttackId=target.activeAttackId;
   target.attacks.push({id:attackId,name:label(id),ability:rule.kind==='shadow'?'str':grant.ability,proficient:true,damageDie:sides,damageCount:count,damageType:rule.kind==='blade'?'fire':rule.kind==='shadow'?'psychic':'bludgeoning',rangeFt:rule.kind==='stones'?60:5,magical:true,spellGenerated:id,...(rule.kind==='shadow'?{finesse:true,light:true,thrown:true}: {spellAttack:true,noDamageModifier:rule.kind==='blade',...(rule.kind==='stones'?{ranged:true}: {})})});
   if(Array.isArray(target.hands))target.hands[prepared.hand]=attackId;
   target.activeAttackId=attackId;
  }
 }
 function profile(actor,base,weapon,{offHand=false,twoWeapon=false}={}){
  const id=weapon.id,out={...base};
  for(const [spell,e]of Object.entries(actor.warlockEffects||{})){
   const rule=data(spell);if(!rule||e.dormant)continue;
   if(rule.kind==='bonus'&&e.weaponId===id){out.attackBonus+=e.bonus;out.damageBonus+=rule.element?0:e.bonus;out.magical=true;}
   if(rule.kind==='shillelagh'&&e.weaponId===id){const previous=Math.floor((actor.abilities[base.ability]-10)/2),chosen=Math.max(previous,e.modifier);out.attackBonus+=chosen-previous;out.damageBonus+=offHand&&!twoWeapon?Math.min(0,chosen)-Math.min(0,previous):chosen-previous;out.damageDie=8;out.magical=true;out.ability=chosen===e.modifier?e.ability:base.ability;}
  }
  const e=entry(actor,weapon.spellGenerated);
  if(weapon.spellGenerated){
   if(!e||e.dormant||e.charges===0)out.unavailable=true;
   if(weapon.spellAttack&&e){out.attackBonus=e.modifier+2+Math.floor((actor.level-1)/4);out.damageBonus=weapon.noDamageModifier?0:e.modifier;out.spellAttack=true;out.singleAction=true;}
  }
  if(out.damageDie!==base.damageDie||out.damageBonus!==base.damageBonus){const S=typeof module==='object'&&module.exports?require('./fh-dnd-sheet.js'):globalThis.FHDndSheet;out.range=S.damageRange(out);}
  const extra=extraDice(actor,out);if(extra.length){const size=extra.find(d=>d.id==='enlarge-reduce'),others=extra.filter(d=>d.id!=='enlarge-reduce'),minimum=size?.sign<0?1:0,sizeMin=size?(size.sign>0?size.count:-size.count*size.sides):0,sizeMax=size?(size.sign>0?size.count*size.sides:-size.count):0;out.range={min:Math.max(minimum,out.range.min+sizeMin)+others.reduce((n,d)=>n+d.count,0),max:Math.max(minimum,out.range.max+sizeMax)+others.reduce((n,d)=>n+d.count*d.sides,0),dice:out.range.dice+extra.map(d=>(d.sign<0?' − ':' + ')+d.count+'D'+d.sides).join('')};}
  return out;
 }
 function extraDice(actor,profile){
  if(profile.spellAttack)return [];
  const result=[];
  for(const [id,e]of Object.entries(actor.warlockEffects||{})){
   const rule=data(id);if(!rule||e.dormant)continue;
   if(rule.element&&e.weaponId===profile.id)result.push({id,type:e.element,count:e.bonus,sides:4,sign:1});
   if(rule.kind==='ammo'&&e.charges>0&&ammo(weapon(actor,profile.id))===e.ammoId)result.push({id,type:'fire',count:1,sides:6,sign:1});
  }
  const size=entry(actor,'enlarge-reduce');if(size&&profile.id!=='unarmed'&&!weapon(actor,profile.id)?.natural&&!profile.ranged)result.push({id:'enlarge-reduce',type:profile.damageType,count:1,sides:4,sign:size.sizeShift});
  return result;
 }
 function consume(state,actorId,weaponId,{blocked=false,thrown=false}={}){
  if(blocked)return false;const a=at(state,actorId),w=weapon(a,weaponId);let changed=false;
  for(const [id,e]of Object.entries(a.warlockEffects||{})){
   const rule=data(id);if(!rule)continue;
   if(rule.kind==='stones'&&e.generatedAttackId===weaponId||rule.kind==='ammo'&&e.charges>0&&ammo(w)===e.ammoId){if(rule.kind==='ammo'&&(!A.managed(a)||w?.id!=='dnd-pact-weapon'&&['shortbow','longbow'].includes(w?.id))){const row=a.inventory?.items?.find(i=>i.id===e.ammoId);if(row){row.quantity--;if(!row.quantity)a.inventory.items=a.inventory.items.filter(i=>i!==row);}}e.charges--;changed=true;if(!e.charges){const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;E.removeStatus(a,id);if(rule.kind==='ammo'&&at(state,e.owner)?.spellcasting?.concentration?.actionId===e.actionId)at(state,e.owner).spellcasting.concentration=null;}}
   if(rule.kind==='shadow'&&e.generatedAttackId===weaponId&&thrown){e.dormant=true;if(Array.isArray(a.hands))a.hands=a.hands.map(x=>x===weaponId?null:x);a.activeAttackId=e.previousAttackId;changed=true;}
  }
  return changed;
 }
 function sync(state){let changed=false;for(const a of [state.player,...Object.values(state.actors)])for(const [id,e]of Object.entries(a.warlockEffects||{})){
  const rule=data(id);if(!rule)continue;
  if(rule.kind==='shillelagh'&&!held(a,e.weaponId)){const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;E.removeStatus(a,id);changed=true;}
  if(['blade','shadow'].includes(rule.kind)&&!e.dormant&&!held(a,e.generatedAttackId)){e.dormant=true;changed=true;}
 }return changed;}
 function recall(state,request){
  const B=typeof module==='object'&&module.exports?require('./fh-dnd-combat.js'):globalThis.FHDndCombat;
  if(!B.validState(state)||state.revision!==request.revision||!Number.isFinite(request.now)||typeof request.id!=='string'||!request.id||(state.spellActions||[]).includes(request.id))fail();
  const next=copy(state),a=at(next,request.actorId),e=entry(a,request.spellId),rule=data(request.spellId),h=a&&A.held(a),hand=h?.indexOf(null),source=e&&at(next,e.owner);
  if(!e||!['blade','shadow'].includes(rule?.kind)||!e.dormant||e.expires<=request.now||e.concentrating&&source?.spellcasting?.concentration?.actionId!==e.actionId||!a.hp||a.conditions?.some(c=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(c))||hand<0||hand===1&&a.features?.creation?.input?.shield||next.creatureTurns&&!B.bonusActionAvailable(next,request.actorId)||!next.creatureTurns&&request.now<(e.lastRecall??-Infinity)+.1-1e-8)fail();
  e.dormant=false;e.lastRecall=request.now;if(Array.isArray(a.hands))a.hands[hand]=e.generatedAttackId;a.activeAttackId=e.generatedAttackId;
  if(next.creatureTurns)next.creatureTurns.bonusActionsUsed=[...(next.creatureTurns.bonusActionsUsed||[]),request.actorId];
  next.revision++;next.actionSequence++;next.spellActions=[...(next.spellActions||[]),request.id].slice(-200);next.lastSpell={id:request.id,spellId:request.spellId,followup:true,castingTime:'1 bonus action',events:[]};return next;
 }
 function validEffect(state,actor,id,e){
  const rule=data(id),spell=D.spells[id];
  if(!rule||!at(state,e.owner)||typeof e.actionId!=='string'||!e.actionId||!Number.isFinite(e.expires)||e.expires<=0||!Number.isInteger(e.level)||e.level<spell.level||e.level>9||spell.level===0&&e.level!==0||e.concentrating!==spell.concentration||!['str','dex','con','int','wis','cha'].includes(e.ability)||!Number.isInteger(e.modifier)||e.modifier< -5||e.modifier>10||e.dormant!==undefined&&typeof e.dormant!=='boolean')return false;
  const context={slotLevel:e.level,baseLevel:spell.level};
  if(['bonus','shillelagh'].includes(rule.kind)&&(!e.weaponId||!weapon(actor,e.weaponId)||weapon(actor,e.weaponId).spellGenerated))return false;
  if(rule.kind==='bonus'&&(e.bonus!==P.scalar(rule.bonus,context)||rule.element&&!['acid','cold','fire','lightning','thunder'].includes(e.element)))return false;
  if(['ammo','stones'].includes(rule.kind)&&(!Number.isSafeInteger(e.charges)||e.charges<1||e.charges>(rule.kind==='stones'?3:P.scalar(rule.charges,context))))return false;
  if(rule.kind==='ammo'&&!['arrow','crossbow-bolt'].includes(e.ammoId))return false;
  if(['stones','blade','shadow'].includes(rule.kind)){
   const w=weapon(actor,e.generatedAttackId),count=rule.kind==='stones'?1:P.scalar(rule.dice,context),sides=rule.kind==='shadow'?8:6,type=rule.kind==='blade'?'fire':rule.kind==='shadow'?'psychic':'bludgeoning';
   if(e.generatedAttackId!==generated(id)||!w||w.spellGenerated!==id||w.damageCount!==count||w.damageDie!==sides||w.damageType!==type||w.rangeFt!==(rule.kind==='stones'?60:5)||w.magical!==true||w.proficient!==true||w.ability!==(rule.kind==='shadow'?'str':e.ability)||rule.kind==='shadow'&&(!w.finesse||!w.light)||rule.kind!=='shadow'&&(w.spellAttack!==true||w.noDamageModifier!==(rule.kind==='blade')))return false;
  }
  return true;
 }
 function valid(state){return [state?.player,...Object.values(state?.actors||{})].filter(Boolean).every(a=>{
  const effects=Object.entries(a.warlockEffects||{});if(!Array.isArray(a.attacks))return !effects.some(([,e])=>e.weaponSpell);
  const temporary=a.attacks.filter(w=>w.spellGenerated);
  return new Set(temporary.map(w=>w.id)).size===temporary.length&&temporary.every(w=>entry(a,w.spellGenerated)?.weaponSpell===true&&entry(a,w.spellGenerated)?.generatedAttackId===w.id)&&effects.every(([id,e])=>!e.weaponSpell||validEffect(state,a,id,e));
 });}
 return Object.freeze({options,preview,plan,apply,profile,extraDice,consume,sync,recall,valid,ammo,sizes});
});
