/* Zonas D&D persistentes. Usa el volumen neutral y la resolución de daño existente. */
(function(root,factory){const n=typeof module==='object'&&module.exports;if(n)require('./fh-dnd-extra-spell-data.js');const api=factory(n?require('../../core/fh-spatial-area.js'):root.FHSpatialArea,n?require('./fh-dnd-content-2014.js'):root.FHDndContent2014,()=>n?require('./fh-dnd-combat.js'):root.FHDndCombat,n?require('./fh-dnd-creature-traits.js'):root.FHDndCreatureTraits,n?require('./fh-dnd-spell-profile.js'):root.FHDndSpellProfile);if(n)module.exports=api;else root.FHDndSpellZones=api;})(globalThis,function(G,D,combat,T,P){
 'use strict';
 const copy=v=>JSON.parse(JSON.stringify(v)),own=(m,id)=>Object.hasOwn(m,id)?m[id]:null;
 const set=(m,id,v)=>Object.defineProperty(m,id,{value:v,enumerable:true,writable:true,configurable:true});
 const actor=(s,id)=>id==='player'?s.player:own(s.actors,id),ids=s=>['player',...Object.keys(s.actors)];
 const position=(s,id,w)=>id==='player'?w.playerPosition():actor(s,id)?.mapParticipant?.position;
 const point=p=>p&&Number.isSafeInteger(p.floor)&&p.floor>=0&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&(p.y===undefined||Number.isFinite(p.y));
 const previousSize=size=>['tiny','small','medium','large','huge','gargantuan'][['tiny','small','medium','large','huge','gargantuan'].indexOf(size)-1];
 const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const triggers=id=>D.spells[id]?.zone_triggers??(id==='cloud-of-daggers'?['entry','start']:[]);
 const supported=id=>triggers(id).length>0;
 const phaseRule=(spell,phase=1)=>{const keys=Object.keys(spell.zone_phases||{}).map(Number).filter(n=>n<=phase);return keys.length?spell.zone_phases[Math.max(...keys)]:null;};
 const phaseField=(z,field,fallback)=>phaseRule(D.spells[z.spellId],z.phase)?.[field]??fallback;
 const naturalNear=(s,at,world,materials,reach=5)=>!!at&&(s.sceneMagic||[]).some(p=>p.mundane&&p.point&&p.point.floor===at.floor&&materials.includes(p.object?.material)&&G.distance(world.point(p.point),world.point(at))<=(reach+(p.object?.sizeFt||0)/2)*.3048+1e-7);
 const indefinite=Number.MAX_SAFE_INTEGER;
 const persists=(s,z)=>D.spells[z.spellId]?.zone_persistent===true&&(D.spells[z.spellId]?.zone_permanent===true&&!D.spells[z.spellId]?.zone_trigger_burst||!!actor(s,z.owner));
 const maxExpiry=z=>{const d=D.spells[z.spellId];return d.zone_permanent?(d.zone_activation_minutes&&Number.isFinite(z.activatedAt)?z.activatedAt+d.zone_activation_minutes:indefinite):z.createdAt+Math.max(P.resolve({level:1},z.spellId,{slotLevel:z.level,metamagic:'extended'}).duration.minutes,0)+1e-7;};
 const budgetSpent=z=>Number.isFinite(D.spells[z.spellId]?.zone_damage_budget)&&z.damageDealt>=D.spells[z.spellId].zone_damage_budget||Number.isFinite(z.charges)&&z.charges<=0;
 const activeZone=(s,z)=>!budgetSpent(z)&&(persists(s,z)||maintains(actor(s,z.owner))&&actor(s,z.owner)?.spellcasting?.concentration?.actionId===z.id);
 const hostileTo=(s,owner,id)=>{if(owner===id)return false;const relation=x=>x==='player'?'ally':actor(s,x)?.mapParticipant?.relation;return relation(owner)==='ally'&&relation(id)==='hostile'||relation(owner)==='hostile'&&relation(id)==='ally';};
 const exempt=(z,id)=>z.exempt?.includes(id)===true;
 const creatureType=(s,id)=>actor(s,id)?.creatureType??(id==='player'?'humanoid':D.monsters[actor(s,id)?.bestiaryId]?.type);
 const maintains=a=>a?.hp>0&&!a.conditions?.some(k=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(k));
 const live=(s,z,now)=>activeZone(s,z)&&(!Number.isFinite(now)||z.createdAt<=now+1e-8&&z.expires>now);
 const cache=new WeakMap(),volume=z=>{if(!cache.has(z))cache.set(z,G.create(z.area));return cache.get(z);};
 function turnKey(s,now){const t=s.creatureTurns;if(!t)return 'e:'+Math.floor(now*10+1e-7);if(!Number.isSafeInteger(t.zoneEpoch))t.zoneEpoch=s.revision;return 't:'+t.zoneEpoch+':'+t.round+':'+t.at;}
 function valid(zones){
  if(zones===undefined)return true;
  if(!Array.isArray(zones)||zones.length>32||new Set(zones.map(z=>z?.id)).size!==zones.length)return false;
  return zones.every(z=>{
   if(!z||z.plane!==undefined&&(typeof z.plane!=='string'||!z.plane.trim()||z.plane.length>200)||z.version!==1||!supported(z.spellId)||typeof z.id!=='string'||!z.id||z.id.length>160||typeof z.owner!=='string'||!z.owner||!Number.isSafeInteger(z.level)||z.level<D.spells[z.spellId].level||z.level>9||D.spells[z.spellId].level===0&&z.level!==0||!point(z.point)||!Number.isFinite(z.createdAt)||!Number.isFinite(z.expires)||z.expires<=z.createdAt||z.expires>maxExpiry(z)||D.spells[z.spellId].zone_permanent&&z.expires!==maxExpiry(z)||!Number.isFinite(z.nextPulse)||z.nextPulse<z.createdAt+.099999||z.nextPulse>z.expires+.100001||!['rounds','exploration'].includes(z.mode)||typeof z.turnSeen!=='string')return false;
   if(D.spells[z.spellId].zone_phases?(!Number.isSafeInteger(z.phase)||z.phase<1||z.phase>D.spells[z.spellId].zone_phase_max):z.phase!==undefined)return false;
   if(z.castOrigin!==undefined&&!point(z.castOrigin))return false;
   const activation=D.spells[z.spellId].zone_activation_minutes;if(z.activatedAt!==undefined&&(!activation||!Number.isFinite(z.activatedAt)||z.activatedAt<z.createdAt||z.expires!==z.activatedAt+activation))return false;
   if(D.spells[z.spellId].zone_attack?!Number.isSafeInteger(z.attackBonus)||z.attackBonus< -5||z.attackBonus>20:z.attackBonus!==undefined)return false;
   const budget=D.spells[z.spellId].zone_damage_budget;if(budget!==undefined&&(!Number.isFinite(z.damageDealt)||z.damageDealt<0||z.damageDealt>=budget)||budget===undefined&&z.damageDealt!==undefined)return false;
   const chargeRule=D.spells[z.spellId].zone_charges;
   if(chargeRule){if(chargeRule.addModifier?(!Number.isSafeInteger(z.chargeModifier)||z.chargeModifier< -5||z.chargeModifier>10):z.chargeModifier!==undefined)return false;const count=P.resolve({level:1},z.spellId,{slotLevel:z.level,modifier:z.chargeModifier??0}).zone.charges;if(!Number.isSafeInteger(z.charges)||z.charges<1||z.charges>count)return false;}else if(z.charges!==undefined||z.chargeModifier!==undefined)return false;
   if(z.lastActivatedAt!==undefined&&(!D.spells[z.spellId].zone_action||!Number.isFinite(z.lastActivatedAt)||z.lastActivatedAt<z.createdAt||z.lastActivatedAt>=z.expires))return false;
   if(z.lastMovedAt!==undefined&&(!D.spells[z.spellId].zone_moveFt||!Number.isFinite(z.lastMovedAt)||z.lastMovedAt<z.createdAt||z.lastMovedAt>=z.expires))return false;
   if(D.spells[z.spellId].zone_damage_choice&&!D.spells[z.spellId].zone_damage_choice.includes(z.damageType)||z.damageType!==undefined&&!D.spells[z.spellId].zone_damage_choice?.includes(z.damageType))return false;
   if(z.exempt!==undefined&&(!Array.isArray(z.exempt)||z.exempt.length>501||z.exempt.some(id=>typeof id!=='string')||new Set(z.exempt).size!==z.exempt.length)||z.failed!==undefined&&(!plain(z.failed)||Object.keys(z.failed).length>501||Object.values(z.failed).some(v=>v!==true))||z.pathRemainder!==undefined&&(!plain(z.pathRemainder)||Object.keys(z.pathRemainder).length>501||Object.values(z.pathRemainder).some(v=>!Number.isFinite(v)||v<0||v>=D.spells[z.spellId].zone_path_damage?.stepFt)))return false;
   const def=P.resolve({level:1},z.spellId,{slotLevel:z.level}).area,near=(a,b)=>Number.isFinite(a)&&Math.abs(a-b*.3048)<1e-8;
   if(!def||!z.area||z.area.shape!==def.shape||!near(z.area.size,def.sizeFt)||!G.point(z.area.origin)||!G.point(z.area.direction)||(['cube','line','cylinder'].includes(def.shape)&&!near(z.area.height,def.heightFt))||(['cube','line'].includes(def.shape)&&!near(z.area.width,def.widthFt))||z.dc!==undefined&&(!Number.isSafeInteger(z.dc)||z.dc<1||z.dc>100)||D.spells[z.spellId].dc&&z.dc===undefined||z.lastEndEvent!==undefined&&typeof z.lastEndEvent!=='string')return false;
   try{volume(z);}catch{return false;}
   return ['lastEntry','lastStart','positions'].every(k=>plain(z[k])&&Object.keys(z[k]).length<=501&&Object.values(z[k]).every(v=>k==='positions'?point(v):typeof v==='string'&&v.length<=100));
  });
 }
 function expire(s,now){
  if(!s.spellZones?.length)return false;
  const old=s.spellZones;s.spellZones=old.filter(z=>{
   const a=actor(s,z.owner),c=a?.spellcasting?.concentration;
   const held=maintains(a);
   const time=Number.isFinite(now)&&now+1e-8>=z.expires;
   const active=!time&&!budgetSpent(z)&&(persists(s,z)||held&&c?.actionId===z.id&&c.spellId===z.spellId);
   if(!active){if(c?.actionId===z.id&&(!held||time||budgetSpent(z)))a.spellcasting.concentration=null;const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;for(const id of ids(s)){const t=actor(s,id);if(t?.warlockEffects?.[z.spellId]?.actionId===z.id&&t.warlockEffects[z.spellId].zoneBound)E.removeStatus(t,z.spellId);}}
   return active;
  });
  if(!s.spellZones.length)delete s.spellZones;
  return old.length!==(s.spellZones?.length||0);
 }
 function create(s,request,area,world,{dc,modifier=0,random=Math.random,...choices}={}){
  if(!supported(request.spellId)||!area||!world||!Number.isFinite(request.now))throw Error('DND_SPELL_ZONE');
  const a=actor(s,request.actorId),c=a?.spellcasting?.concentration,spell=D.spells[request.spellId],profile=P.resolve(a,spell.id,{slotLevel:request.slotLevel,metamagic:request.metamagic,modifier}),expires=spell.zone_permanent?indefinite:spell.zone_persistent?request.now+profile.duration.minutes:c?.expires;if(!spell.zone_persistent&&c?.actionId!==request.id||!Number.isFinite(expires))throw Error('DND_SPELL_ZONE');
  const castOrigin=position(s,request.actorId,world);
  if(spell.zone_nature&&!naturalNear(s,request.spatial.point,world,['plant','wood','earth','stone'],spell.area_of_effect.size/2))throw Error('DND_SPELL_ZONE');
  if(spell.zone_ground_only&&(Math.abs(request.spatial.point?.y||0)>1e-7||!point(request.spatial.point)))throw Error('DND_SPELL_ZONE');
  const damageType=spell.zone_damage_choice?request.effectChoice:undefined;if(spell.zone_damage_choice&&!spell.zone_damage_choice.includes(damageType))throw Error('DND_SPELL_ZONE');
  const castVolume=G.create(area),initial=spell.zone_initial_exemptions?ids(s).filter(id=>{const p=position(s,id,world);return actor(s,id)?.hp>0&&point(p)&&p.floor===castOrigin.floor&&castVolume.contains(world.point(p));}):null;
  if(initial&&(initial.length>9||initial.some(id=>!['tiny','small','medium'].includes(String(actor(s,id).size??actor(s,id).features?.race?.size??D.monsters[actor(s,id).bestiaryId]?.size??'medium').toLowerCase()))))throw Error('DND_SPELL_ZONE');
  const excluded=initial??(spell.zone_exemptions?[...new Set([request.actorId,...(request.zoneExemptions||[])])]:[]);if(excluded.some(id=>!actor(s,id))||excluded.length>501)throw Error('DND_SPELL_ZONE');
  const ammo=spell.zone_ammunition;if(ammo){
   const rows=a.inventory?.items||[],available=rows.filter(x=>ammo.includes(x.id)).reduce((sum,x)=>sum+x.quantity,0);
   if(available<profile.zone.charges)throw Error('DND_SPELL_COMPONENTS');
   let remaining=profile.zone.charges;for(const id of ammo){for(const row of rows.filter(x=>x.id===id)){const used=Math.min(remaining,row.quantity);row.quantity-=used;remaining-=used;}}
   a.inventory.items=rows.filter(x=>x.quantity>0||!ammo.includes(x.id));
  }
  expire(s,request.now);
  const positions=Object.fromEntries(ids(s).flatMap(id=>{const at=position(s,id,world);return point(at)?[[id,copy(at)]]:[];}));
  const z={version:1,plane:a.scenePlane??'material',id:request.id,spellId:request.spellId,owner:request.actorId,level:request.slotLevel??D.spells[request.spellId].level,point:copy(spell.range==='Self'?castOrigin:request.spatial.point),...(point(castOrigin)?{castOrigin:copy(castOrigin)}:{}),area:copy(area),createdAt:request.now,expires,...(spell.zone_phases?{phase:1}:{}),...(spell.zone_exemptions?{exempt:excluded}:{}),...(spell.zone_damage_budget?{damageDealt:0}:{}),...(spell.zone_attack?{attackBonus:modifier+(a.proficiency??Math.ceil(a.level/4)+1)}:{}),...(profile.zone?{charges:profile.zone.charges,...(spell.zone_charges.addModifier?{chargeModifier:modifier}:{})}:{}),...(damageType?{damageType}:{}),...(spell.zone_repeat_failed===false?{failed:{}}:{}),...(spell.zone_path_damage?{pathRemainder:{}}:{}),nextPulse:request.now+.1,mode:s.creatureTurns?'rounds':'exploration',turnSeen:turnKey(s,request.now),positions,lastEntry:{},lastStart:{},...(D.spells[request.spellId].dc?{dc}:{}),...(s.lastTraitEvent?.id==='end-turn'&&s.traitActions?.length?{lastEndEvent:s.traitActions.at(-1)}:{})};
  const next=[...(s.spellZones||[]),z];if(!valid(next))throw Error('DND_SPELL_ZONE');s.spellZones=next;
  const events=[];
  if(triggers(z.spellId).includes('creation'))for(const id of spell.zone_single_target?ids(s).filter(id=>!exempt(z,id)&&actor(s,id)?.hp&&inside(s,z,id,world)).sort((a,b)=>G.distance(world.point(position(s,a,world)),world.point(z.point))-G.distance(world.point(position(s,b,world)),world.point(z.point))).slice(0,1):ids(s))if(inside(s,z,id,world)){const e=strike(s,z,id,'creation',z.turnSeen,request.now,{random,...choices},world);if(e)events.push(e);}
  expire(s,request.now);return events;
 }
 function inside(s,z,id,world,at=position(s,id,world)){
  return (actor(s,id)?.scenePlane??'material')===(z.plane??'material')&&point(at)&&at.floor===z.point.floor&&volume(z).contains(world.point(at))&&world.canAffect(z.point,at)===true;
 }
 function strike(s,z,id,trigger,key,now,options,world,at=position(s,id,world)){
  const owner=actor(s,z.owner);if(D.spells[z.spellId].zone_activation_minutes&&z.activatedAt===undefined||!activeZone(s,z)||exempt(z,id)&&!D.spells[z.spellId].zone_trigger_burst||D.spells[z.spellId].zone_hostiles_only&&!hostileTo(s,z.owner,id))return null;
  const a=actor(s,id),types=D.spells[z.spellId].zone_creature_types;if(!a||(a.scenePlane??'material')!==(z.plane??'material')||types&&!types.includes(creatureType(s,id))||D.spells[z.spellId].zone_hostiles_only&&a.hp<=0||a.creatureTraitState?.dead||!T.acceptsSpell(a,z.level))return null;
  if(!triggers(z.spellId).includes(trigger))return null;
  const once=D.spells[z.spellId].zone_once_per_turn,marks=trigger==='entry'||once?z.lastEntry:z.lastStart,keyed=once&&trigger==='end'?turnKey(s,now):trigger==='creation'||trigger==='end'?trigger+':'+key:key;if(own(marks,id)===keyed)return null;set(marks,id,keyed);
  const peers=(s.spellZones||[]).filter(other=>other.spellId===z.spellId&&activeZone(s,other)&&(!D.spells[other.spellId].zone_hostiles_only||hostileTo(s,other.owner,id))&&inside(s,other,id,world,at));
  const strongest=peers.reduce((best,item)=>!best||item.level>=best.level?item:best,null);
  if(strongest&&strongest!==z)return null;
  const spell=D.spells[z.spellId],profile=P.resolve(owner,z.spellId,{slotLevel:z.level}),rule={...(spell.zone_rules?.[trigger]||{}),...(phaseRule(spell,z.phase)||{})},B=combat(),E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
  if(E.spellImmune(a,z.spellId)||spellBlocked(s,{spellId:z.spellId,casterId:z.owner,sourcePoint:z.castOrigin,targetPoint:at,world,now,ignoreZoneId:z.id,plane:z.plane??'material'}))return null;
  if(spell.zone_healing){
   if(a.hp>=a.maxHp||a.deathSaves?.failures>=3||['construct','undead'].includes(a.creatureType)||!T.mayHeal(a))return null;
   const accepted=options.chooseZoneHeal?options.chooseZoneHeal({owner:z.owner,targetId:id,spellId:z.spellId,remaining:z.charges,hp:a.hp,maxHp:a.maxHp})===true:!hostileTo(s,z.owner,id);
   if(!accepted)return {zoneId:z.id,spellId:z.spellId,targetId:id,trigger,healing:0,declined:true};
   const healing=Math.min(a.maxHp-a.hp,P.rollDice(profile.healing,t=>B.rollDamage(t.count,t.sides,0,{random:options.random})));
   if(healing>0){a.hp+=healing;if(a.deathSaves)a.deathSaves={successes:0,failures:0};z.charges--;}
   return {zoneId:z.id,spellId:z.spellId,targetId:id,trigger,healing,damage:0};
  }
  const sized={...a,size:a.size??D.monsters?.[a.bestiaryId]?.size};
  if(spell.zone_min_size&&previousSize(spell.zone_min_size)&&E.sizeAllowed(sized,previousSize(spell.zone_min_size))||spell.zone_max_size&&!E.sizeAllowed(sized,spell.zone_max_size)||spell.zone_ground_only&&Math.abs(at?.y||0)>1e-7)return null;
  if(rule.skipPoisonImmune&&(a.immunities?.includes('poison')||E.immunity(a,'poison')))return null;
  if(rule.nearMaterials&&!naturalNear(s,at,world,rule.nearMaterials))return null;
  const ability=rule.save===false?null:rule.saveAbility??spell.dc?.dc_type?.index,held=rule.autoFailIfRestrained&&a.warlockEffects?.[z.spellId]?.actionId===z.id;
  const saved=ability&&!held&&!z.failed?.[id]?B.savingThrow(a,ability,z.dc,{magical:true,conditions:(spell.on_impact||[]).flatMap(e=>e.conditions??(e.condition?[e.condition]:[])),disadvantage:spell.save_disadvantage_shapechangers===true&&(a.shapechanger===true||D.monsters?.[a.bestiaryId]?.traitNames?.includes('Shapechanger')),random:options.random,chooseLuck:id==='player'?options.chooseLuck:undefined}).success:false;
  if(ability&&!saved&&z.failed)set(z.failed,id,true);
  if(rule.concentrationSave&&a.spellcasting?.concentration&&!B.savingThrow(a,'con',rule.concentrationSave,{concentration:true,magical:true,random:options.random}).success)a.spellcasting.concentration=null;
  const attackRoll=spell.zone_attack?B.rollDie(20,options.random):null,hit=attackRoll===null||attackRoll===20||attackRoll!==1&&attackRoll+z.attackBonus>=B.armorClass(a);
  if(!saved&&rule.consumeAction&&s.creatureTurns?.active&&s.creatureTurns.order[s.creatureTurns.at]===id)s.creatureTurns.actionsUsed=[...new Set([...(s.creatureTurns.actionsUsed||[]),id])];
  if(!saved&&rule.condition&&a.hp>0&&!E.conditionImmune(a,rule.condition,owner)){a.conditions=[...new Set([...(a.conditions||[]),rule.condition])];if(!B.dodgeEligible(a))delete a.dodging;}
  const phaseDamage=rule.damage?.map(p=>({...p,known:true,...P.parseDice(p.formula)}));
  const packets=(phaseDamage??profile.damage).filter(p=>hit&&(!rule.damageTypes||rule.damageTypes.includes(p.type))).map(part=>{if(!part.known)throw Error('DND_SPELL_ZONE_DAMAGE');const raw=P.rollDice(part,t=>B.rollDamage(t.count,t.sides,0,{random:options.random})+(attackRoll===20?t.count*t.sides:0));return {type:z.damageType??part.type,amount:ability?Math.floor(raw*T.saveDamage(a,{ability,halfOnSuccess:rule.half??spell.dc.dc_success==='half',success:saved,magical:true})):raw,rolledDice:true};});
  let damage=0,damageBreakdown=[];
  if(packets.length){const result=B.resolveTurnDamage(s,id,packets,{sourceActor:owner,effectPlane:z.plane??'material',magical:true,spell:true,now,random:options.random,chooseTomb:options.chooseTomb,chooseFamiliarResistance:options.chooseFamiliarResistance,chooseLuck:id==='player'?options.chooseLuck:undefined,chooseEndurance:id==='player'?options.chooseEndurance:undefined});B.copyDamageResult(a,result);damage=result.damage;damageBreakdown=result.damageBreakdown;if(spell.zone_damage_budget)z.damageDealt+=damage;}
  if((!saved||spell.zone_follow_owner)&&rule.status!==false&&activeZone(s,z)&&a.hp>0){const A=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions;for(const effect of profile.effects.filter(e=>e.kind==='status')){if(a.warlockEffects?.[z.spellId]?.actionId===z.id)continue;if(A?.applyStatus(s,id,spell,effect,{owner:z.owner,actionId:z.id,level:z.level,effectPlane:z.plane??'material',now,dc:z.dc,duration:{...profile.duration,minutes:Math.min(profile.duration.minutes,z.expires-now)},random:options.random})){const c=owner?.spellcasting?.concentration;if(c?.actionId===z.id)c.targets=[...new Set([...(c.targets||[]),id])];}}}
  if(!saved&&rule.timedStatus&&a.hp>0){const A=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions;A?.applyStatus(s,id,spell,rule.timedStatus,{owner:z.owner,actionId:z.id,level:z.level,effectPlane:z.plane??'material',now,dc:z.dc,duration:{minutes:rule.timedStatus.durationMinutes,concentration:false},random:options.random});}
  let move=null;if(!saved&&spell.zone_pull_ft&&a.hp>0&&id!=='player')move=E.push(s,id,z.point,spell.zone_pull_ft,world,{toward:true,stopWithinFt:2.5});
  if(!saved&&spell.zone_push_ft&&a.hp>0&&id!=='player'){const d=z.area.direction,origin={...at,x:at.x-d.x,z:at.z-d.z};move=E.push(s,id,origin,spell.zone_push_ft,world);}
  if(spell.zone_charges)z.charges--;
  return {zoneId:z.id,spellId:z.spellId,targetId:id,trigger,saved,damage,damageBreakdown,...(attackRoll!==null?{attackRoll,hit}:{}),...(move?{move}:{})};
 }
 function spellBlocked(s,{spellId,casterId,sourcePoint,targetPoint,world,now,ignoreZoneId,plane=actor(s,casterId)?.scenePlane??'material'}={}){
  const spell=D.spells[spellId],from=sourcePoint??(world&&position(s,casterId,world));
  if(!spell||!world||!point(from)||!point(targetPoint))return false;
  const M=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions;if(M?.prismBlocks?.(s,from,targetPoint,world,now,{spell:true}))return true;
  const a=world.point(from),b=world.point(targetPoint);
  if(!G.point(a)||!G.point(b))return false;
  return (s.spellZones||[]).some(z=>{
   const def=D.spells[z.spellId],rule=def?.zone_spell_ward;if((z.plane??'material')!==plane||z.id===ignoreZoneId||!live(s,z,now))return false;
   const v=volume(z),insideA=from.floor===z.point.floor&&v.contains(a),insideB=targetPoint.floor===z.point.floor&&v.contains(b);
   if(def.zone_spell_ward_all&&(insideA||insideB))return true;
   if(def.zone_boundary_ward&&(insideA!==insideB||!insideA&&!insideB&&from.floor===z.point.floor&&targetPoint.floor===z.point.floor&&v.segmentInterval(a,b)))return true;
   if(!rule||targetPoint.floor!==z.point.floor)return false;
   const max=P.scalar(rule,{slotLevel:z.level,baseLevel:def.level,characterLevel:1});
   return spell.level<=max&&insideB&&!insideA;
  });
 }
 function barrierApplies(s,z,id){
  const rule=D.spells[z.spellId]?.zone_entry_barrier,a=actor(s,id),type=creatureType(s,id);
  return !!rule&&!!a?.hp&&(rule.includeOwner||id!==z.owner)&&!exempt(z,id)&&(!rule.types||rule.types.includes(type))&&!rule.excludedTypes?.includes(type);
 }
 function movementFraction(s,id,from,to,world,now){
  if(!world||!point(from)||!point(to)||from.floor!==to.floor)return 1;
  const a=world.point(from),b=world.point(to);if(!G.point(a)||!G.point(b))return 1;
  const distance=G.distance(a,b);if(distance<=1e-7)return 1;
  let fraction=1;
  for(const z of s.spellZones||[]){
   if(!live(s,z,now)||z.point.floor!==from.floor||!barrierApplies(s,z,id))continue;
   const v=volume(z),rule=D.spells[z.spellId].zone_entry_barrier,insideA=v.contains(a),insideB=v.contains(b),hit=v.segmentInterval(a,b);if(!hit)continue;
   if(insideA){if(['both','exit'].includes(rule.direction)&&!insideB)fraction=Math.min(fraction,Math.max(0,hit.hi-.001/distance));continue;}
   if(rule.direction!=='exit'&&hit.hi-hit.lo>1e-9)fraction=Math.min(fraction,Math.max(0,hit.lo-.001/distance));
  }
  return fraction;
 }
 function sweptBarrier(s,z,to,world){
  if(!D.spells[z.spellId]?.zone_entry_barrier||z.point.floor!==to.floor)return false;
  const a=world.point(z.point),b=world.point(to),v=volume(z),delta={x:b.x-a.x,y:b.y-a.y,z:b.z-a.z};
  return ids(s).some(id=>{
   if(!barrierApplies(s,z,id))return false;
   const p=position(s,id,world);if(!point(p)||p.floor!==z.point.floor)return false;
   const q=world.point(p);if(v.contains(q))return false;
   const shifted={x:q.x-delta.x,y:q.y-delta.y,z:q.z-delta.z},hit=v.segmentInterval(q,shifted);
   return !!hit&&hit.hi-hit.lo>1e-9;
  });
 }
 function teleportChecks(s,id,from,to,world,now,{fromPlane=actor(s,id)?.scenePlane??'material',toPlane=fromPlane}={}){
  if(!world||!point(from)||!point(to))return [];
  return (s.spellZones||[]).flatMap(z=>{const rule=D.spells[z.spellId]?.zone_teleport_ward;if(!rule||!live(s,z,now)||rule.types&&!rule.types.includes(creatureType(s,id)))return [];const v=volume(z),a=fromPlane===(z.plane??'material')&&from.floor===z.point.floor&&v.contains(world.point(from)),b=toPlane===(z.plane??'material')&&to.floor===z.point.floor&&v.contains(world.point(to));const affected=rule.direction==='enter'?b&&!a:rule.direction==='exit'?a&&!b:a||b;return affected?[{zoneId:z.id,save:rule.save,dc:z.dc}]:[];});
 }
 function divinationBlocked(s,id,world,now){
  const at=world&&(typeof id==='string'&&id.startsWith('prop:')?s.sceneMagic?.find(e=>e.id===id.slice(5))?.point:position(s,id,world));if(!point(at))return false;
  return (s.spellZones||[]).some(z=>D.spells[z.spellId]?.zone_divination_ward&&live(s,z,now)&&inside(s,z,id,world,at));
 }
 function magicalEffects(s,now){
  return (s.spellZones||[]).filter(z=>(z.plane??'material')===(s.player.scenePlane??'material')&&live(s,z,now)&&!D.spells[z.spellId].zone_nonmagical&&!D.spells[z.spellId].zone_spell_ward_all).map(z=>({id:'zone:'+z.id,name:z.spellId,targetId:'zone:'+z.id,school:D.spells[z.spellId].school,level:z.level,owner:z.owner,actionId:z.id,point:copy(z.point),expires:z.expires,kind:'zone'}));
 }
 function dispelZone(s,id){
  const z=(s.spellZones||[]).find(z=>z.id===id);if(!z||D.spells[z.spellId].zone_nonmagical||D.spells[z.spellId].zone_spell_ward_all)return false;
  const owner=actor(s,z.owner);if(owner?.spellcasting?.concentration?.actionId===z.id)owner.spellcasting.concentration=null;
  for(const who of ids(s)){const a=actor(s,who);if(a?.warlockEffects?.[z.spellId]?.actionId===z.id){const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;E.removeStatus(a,z.spellId);}}
  s.spellZones=s.spellZones.filter(x=>x!==z);if(!s.spellZones.length)delete s.spellZones;return true;
 }
 function pathFeet(z,a,b,world){
  if(!point(a)||!point(b)||a.floor!==z.point.floor||b.floor!==a.floor)return 0;
  const from=world.point(a),to=world.point(b),interval=volume(z).segmentInterval(from,to);
  if(!interval)return 0;
  const t=(interval.lo+interval.hi)/2,mid={floor:a.floor,x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:(a.y||0)+((b.y||0)-(a.y||0))*t};
  return world.canAffect(z.point,mid)===true?G.distance(from,to)*Math.max(0,interval.hi-interval.lo)/.3048:0;
 }
 function obscures(s,from,to,world,viewer,now){
  if(!point(from)||!point(to)||!world)return false;
  const a=world.point(from),b=world.point(to),distance=G.distance(a,b)/.3048;
  if(!Number.isFinite(distance)||distance<=1e-7)return false;
  const B=combat();
  return (s.spellZones||[]).some(z=>{const def=D.spells[z.spellId],type=phaseField(z,'obscurity',def?.zone_obscurity);if(!live(s,z,now)||from.floor!==z.point.floor&&to.floor!==z.point.floor)return false;
   const v=volume(z),insideA=from.floor===z.point.floor&&v.contains(a),insideB=to.floor===z.point.floor&&v.contains(b);
   if(def.zone_obscurity&&ids(s).some(id=>actor(s,id)===viewer&&exempt(z,id)))return false;
   if(def.zone_boundary_obscurity)return insideA!==insideB||!insideA&&!insideB&&!!v.segmentEntry(a,b);
   return !!type&&B.obscuredVision(viewer,[type],distance)&&(v.contains(a)||v.contains(b)||!!v.segmentEntry(a,b));
  });
 }
 const groundPoint=(z,p)=>({x:p.x,y:z.area.origin.y+(p.y||0)-(z.point.y||0),z:p.z});
 const terrainZones=(s,kind)=>(s.spellZones||[]).filter(z=>(z.plane??'material')===(s.player.scenePlane??'material')&&activeZone(s,z)&&(kind==='special'?(D.spells[z.spellId]?.zone_terrain_cost>1||D.spells[z.spellId]?.zone_directional_cost>1):phaseField(z,'rough',D.spells[z.spellId]?.zone_rough)===true));
 const materialTerrain=s=>{const latest=new Map();for(const e of s.sceneMagic||[]){const u=e.utilityEffect;if(u?.mode==='material'&&u.anchor&&e.expires==null&&Number.isFinite(u.changes?.terrainCost))latest.set(u.anchor,u.changes.terrainCost);}const rubble=(s.sceneMagic||[]).filter(e=>e.taskEffect?.mode==='advanced'&&e.taskEffect.kind==='pillars'&&e.taskEffect.plane===(s.player.scenePlane??'material')).flatMap(e=>e.taskEffect.data.pillars.filter(p=>p.rubble&&!p.cleared).map(p=>({cost:2,point:p.point,volume:G.create({shape:'cylinder',origin:{x:p.point.x,y:0,z:p.point.z},size:10*.3048,height:1})})));return rubble.concat([...latest].flatMap(([anchor,cost])=>{if(cost<=1)return [];const p=(s.sceneMagic||[]).find(e=>'prop:'+e.id===anchor);if((p?.object?.plane??'material')!==(s.player.scenePlane??'material')||!point(p?.point)||!Number.isFinite(p.object?.sizeFt)||p.object.sizeFt<=0)return [];const size=p.object.sizeFt*.3048,area={shape:'cube',origin:{x:p.point.x,y:0,z:p.point.z-size/2},direction:{x:0,y:0,z:1},size,width:size,height:1};return [{cost,point:p.point,volume:G.create(area)}];}));};
 const hasTerrain=s=>terrainZones(s,'rough').length>0||terrainZones(s,'special').length>0||materialTerrain(s).length>0;
 const rough=(s,p)=>point(p)&&terrainZones(s,'rough').some(z=>p.floor===z.point.floor&&volume(z).contains(groundPoint(z,p)));
 const terrainMultiplier=(s,p)=>point(p)?Math.max(1,rough(s,p)?2:1,...terrainZones(s,'special').filter(z=>D.spells[z.spellId].zone_terrain_cost&&p.floor===z.point.floor&&volume(z).contains(groundPoint(z,p))).map(z=>D.spells[z.spellId].zone_terrain_cost),...materialTerrain(s).filter(z=>z.point.floor===p.floor&&z.volume.contains({x:p.x,y:0,z:p.z})).map(z=>z.cost)):1;
 function terrainExtra(s,from,to,kind){
  if(!point(from)||!point(to)||from.floor!==to.floor)return 0;
  const spans=terrainZones(s,kind).filter(z=>z.point.floor===from.floor).flatMap(z=>{const def=D.spells[z.spellId],hit=volume(z).segmentInterval(groundPoint(z,from),groundPoint(z,to)),opposes=(to.x-from.x)*z.area.direction.x+(to.z-from.z)*z.area.direction.z<0,cost=def.zone_terrain_cost??(opposes?def.zone_directional_cost:1);return hit?[{...hit,extra:kind==='special'?cost-1:1}]:[];});
  if(kind==='special')for(const z of materialTerrain(s)){if(z.point.floor!==from.floor)continue;const hit=z.volume.segmentInterval({x:from.x,y:0,z:from.z},{x:to.x,y:0,z:to.z});if(hit)spans.push({...hit,extra:z.cost-1});}
  const cuts=[0,1,...spans.flatMap(x=>[x.lo,x.hi])].sort((a,b)=>a-b);let factor=0;
  for(let i=1;i<cuts.length;i++){const mid=(cuts[i]+cuts[i-1])/2;factor+=(cuts[i]-cuts[i-1])*Math.max(0,...spans.filter(x=>x.lo<=mid&&x.hi>=mid).map(x=>x.extra));}
  return factor*Math.hypot(to.x-from.x,to.z-from.z)/.3048;
 }
 function rangedObstruction(s,from,to,world,now){
  if(!point(from)||!point(to)||!world)return false;
  return (s.spellZones||[]).some(z=>(z.plane??'material')===(s.player.scenePlane??'material')&&phaseField(z,'rangedObstruction',D.spells[z.spellId]?.zone_ranged_obstruction)&&activeZone(s,z)&&(!Number.isFinite(now)||z.createdAt<=now&&z.expires>now)&&from.floor===z.point.floor&&to.floor===z.point.floor&&pathFeet(z,from,to,world)>1e-7);
 }
 function enter(s,z,id,key,now,options,world,at){
  const def=D.spells[z.spellId];if(!def.zone_trigger_burst||z.activatedAt!==undefined)return [strike(s,z,id,'entry',key,now,options,world,at)].filter(Boolean);
  if(exempt(z,id)||!actor(s,id)?.hp)return [];
  if(def.zone_activation_minutes){z.activatedAt=now;z.expires=now+def.zone_activation_minutes;z.nextPulse=now+.1;}
  const targets=ids(s).filter(other=>other===id||inside(s,z,other,world)),events=targets.flatMap(other=>[strike(s,z,other,'entry',key,now,options,world,other===id?at:position(s,other,world))].filter(Boolean));
  if(def.zone_consume_on_trigger){s.spellZones=(s.spellZones||[]).filter(x=>x!==z);if(!s.spellZones.length)delete s.spellZones;}
  return events;
 }
 function sync(s,{world,now,route=null,random=Math.random,...choices}={}){
  let changed=expire(s);const events=[];
  if(!s.spellZones?.length)return {changed,events};
  if(!world||!Number.isFinite(now))throw Error('DND_SPELL_ZONE');
  const key=turnKey(s,now),mode=s.creatureTurns?'rounds':'exploration',options={random,...choices};
  for(const z of [...s.spellZones]){
   if(!s.spellZones?.includes(z))continue;
   if(z.mode!==mode){z.mode=mode;z.nextPulse=now+.1;changed=true;}
   if(now+1e-8<z.createdAt)continue;
   const def=D.spells[z.spellId],ownerPoint=route?.id===z.owner?route.to:position(s,z.owner,world);if((def.zone_end_owner_exit&&(!point(ownerPoint)||ownerPoint.floor!==z.point.floor||!volume(z).contains(world.point(ownerPoint))))||(def.zone_end_owner_range&&(!point(ownerPoint)||ownerPoint.floor!==z.point.floor||G.distance(world.point(ownerPoint),world.point(z.point))>def.zone_end_owner_range*.3048))){s.spellZones=s.spellZones.filter(other=>other!==z);if(!s.spellZones.length)delete s.spellZones;changed=true;continue;}let shifted=false;if(def.zone_follow_owner){const p=route?.id===z.owner?route.to:position(s,z.owner,world);if(point(p)&&JSON.stringify(p)!==JSON.stringify(z.point)){if(sweptBarrier(s,z,p,world)){const source=actor(s,z.owner);if(source?.spellcasting?.concentration?.actionId===z.id)source.spellcasting.concentration=null;expire(s,now);changed=true;continue;}z.point=copy(p);z.area={...z.area,origin:world.point(p)};cache.delete(z);changed=true;shifted=true;}}
   const live=now+1e-8<z.expires,start=live&&!!s.creatureTurns?.active&&z.turnSeen!==key;
   const endId=s.lastTraitEvent?.id==='end-turn'&&s.creatureTurns&&!s.creatureTurns.active?s.lastTraitEvent.actorId:null,endEvent=endId?s.traitActions?.at(-1):null;
   if(start&&def.zone_phases&&s.creatureTurns.order[s.creatureTurns.at]===z.owner){z.phase=Math.min(def.zone_phase_max,z.phase+1);changed=true;}
   const pulseTargets=()=>{const candidates=ids(s).filter(id=>actor(s,id)?.hp>0&&inside(s,z,id,world)&&(!def.zone_hostiles_only||hostileTo(s,z.owner,id)));const limit=def.zone_single_target?1:phaseRule(def,z.phase)?.targetLimit;return limit?candidates.sort((a,b)=>G.distance(world.point(position(s,a,world)),world.point(z.point))-G.distance(world.point(position(s,b,world)),world.point(z.point))).slice(0,limit):candidates;};
   if(live&&endEvent&&endEvent!==z.lastEndEvent){z.lastEndEvent=endEvent;changed=true;const targets=def.zone_owner_pulse==='end'?(endId===z.owner?pulseTargets():[]):inside(s,z,endId,world)?[endId]:[];for(const id of targets){const e=strike(s,z,id,'end',endEvent,now,options,world);if(e)events.push(e);}}
   if(start&&def.zone_owner_pulse==='start'&&s.creatureTurns.order[s.creatureTurns.at]===z.owner)for(const id of pulseTargets()){const e=strike(s,z,id,'start',key,now,options,world);if(e)events.push(e);}
   if(start){z.turnSeen=key;changed=true;}
   for(const id of route?[route.id]:ids(s)){
    const at=route?.id===id?route.to:position(s,id,world),before=route?.id===id?route.from:own(z.positions,id);
    if(!point(at))continue;
    if((actor(s,id)?.scenePlane??'material')!==(z.plane??'material'))continue;
    const isInside=inside(s,z,id,world,at),wasInside=before&&inside(s,z,id,world,before);
    if(!isInside&&actor(s,id)?.warlockEffects?.[z.spellId]?.actionId===z.id&&actor(s,id).warlockEffects[z.spellId].zoneBound){const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;E.removeStatus(actor(s,id),z.spellId);changed=true;}
    let crossed=isInside&&!wasInside,entryPoint=at;
    if(!wasInside&&before&&before.floor===at.floor&&at.floor===z.point.floor&&route?.id===id&&route.kind!=='teleport'){
     const hit=volume(z).segmentEntry(world.point(before),world.point(at));
     if(hit){const entry={floor:at.floor,x:hit.x,z:hit.z,y:(before.y||0)+((at.y||0)-(before.y||0))*hit.fraction};crossed=world.canAffect(z.point,entry)===true;entryPoint=entry;}
    }
    const movedInside=def.zone_movement_trigger&&isInside&&wasInside&&point(before)&&G.distance(world.point(before),world.point(at))>1e-7;
    if(live&&(crossed||movedInside)&&(!shifted||route?.id===id&&id!==z.owner)&&(!D.spells[z.spellId].zone_continuous||isInside)){const entered=enter(s,z,id,key,now,options,world,entryPoint);if(entered.length||!s.spellZones?.includes(z)){events.push(...entered);changed=true;}if(!s.spellZones?.includes(z))break;}
    if(live&&def.zone_path_damage&&route?.id===id&&route.kind!=='teleport'&&actor(s,id)?.hp>0&&point(before)&&before.floor===at.floor){const length=pathFeet(z,before,at,world);if(length>1e-8){const step=def.zone_path_damage.stepFt,total=(own(z.pathRemainder,id)||0)+length,n=Math.floor((total+1e-7)/step);set(z.pathRemainder,id,Math.max(0,total-n*step));changed=true;if(n>0){const a=actor(s,id),owner=actor(s,z.owner),B=combat(),profile=P.resolve(owner,z.spellId,{slotLevel:z.level}),packets=profile.damage.map(part=>({type:part.type,amount:P.rollDice(part,t=>B.rollDamage(t.count*n,t.sides,0,{random})),rolledDice:true})),result=B.resolveTurnDamage(s,id,packets,{sourceActor:owner,effectPlane:z.plane??'material',magical:true,spell:true,now,random,...choices});B.copyDamageResult(a,result);events.push({zoneId:z.id,spellId:z.spellId,targetId:id,trigger:'movement',damage:result.damage,damageBreakdown:result.damageBreakdown});}}}
    if(start&&!def.zone_owner_pulse&&s.creatureTurns.order[s.creatureTurns.at]===id&&isInside){const e=strike(s,z,id,'start',key,now,options,world);if(e){events.push(e);changed=true;}}
    if(!before||JSON.stringify(own(z.positions,id))!==JSON.stringify(at)){set(z.positions,id,copy(at));changed=true;}
   }
   if(!s.spellZones?.includes(z))continue;
   if(mode==='exploration'&&now+1e-8>=z.nextPulse&&(!triggers(z.spellId).some(t=>t==='start'||t==='end')||def.zone_activation_minutes&&z.activatedAt===undefined)){z.nextPulse=Math.min(now,z.expires)+.1;changed=true;}
   if(mode==='exploration'&&now+1e-8>=z.nextPulse&&triggers(z.spellId).some(t=>t==='start'||t==='end')){
    const last=Math.min(now,z.expires-1e-7);let count=0;
    while(z.nextPulse<=last+1e-8&&count++<20){
     const pulseKey='e:'+Math.floor(z.nextPulse*10+1e-7);
     if(def.zone_phases)z.phase=Math.min(def.zone_phase_max,z.phase+1);
     for(const id of def.zone_single_target||def.zone_phases?pulseTargets():ids(s))if(inside(s,z,id,world)){const phases=D.spells[z.spellId].zone_rules?.start&&D.spells[z.spellId].zone_rules?.end?['start','end']:[triggers(z.spellId).includes('start')?'start':'end'];for(const phase of phases){const e=strike(s,z,id,phase,pulseKey,z.nextPulse,options,world);if(e)events.push(e);}}
     z.nextPulse+=.1;
    }
    changed=true;
   }
   for(const map of [z.positions,z.lastEntry,z.lastStart])for(const id of Object.keys(map))if(!actor(s,id)){delete map[id];changed=true;}
   if(expire(s,now))changed=true;
  }
  // Efectos ambientales continuos: restablecer de inmediato si se sale de una zona superpuesta.
  for(const id of ids(s)){
   const a=actor(s,id);if(!a||!a.hp)continue;
   const at=route?.id===id?route.to:position(s,id,world),bySpell=new Map();
   for(const [key,e] of Object.entries(a.warlockEffects||{})){const zone=(s.spellZones||[]).find(z=>z.id===e.actionId);if(zone&&D.spells[key]?.zone_follow_owner&&(!inside(s,zone,id,world,at)||exempt(zone,id))){const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;E.removeStatus(a,key);changed=true;}}
   for(const z of s.spellZones||[]){const spell=D.spells[z.spellId];if(!spell.zone_continuous||exempt(z,id)||z.createdAt>now+1e-8||z.expires<=now||!inside(s,z,id,world,at)||spellBlocked(s,{spellId:z.spellId,casterId:z.owner,sourcePoint:z.castOrigin,targetPoint:at,world,now,ignoreZoneId:z.id,plane:z.plane??'material'}))continue;const previous=bySpell.get(z.spellId);if(!previous||z.level>=previous.level)bySpell.set(z.spellId,z);}
   for(const [spellId,z] of bySpell){if(a.warlockEffects?.[spellId]?.actionId===z.id)continue;const A=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions,source=actor(s,z.owner),spell=D.spells[spellId],profile=P.resolve(source,spellId,{slotLevel:z.level});for(const effect of profile.effects.filter(e=>e.kind==='status'))if(A.applyStatus(s,id,spell,effect,{owner:z.owner,actionId:z.id,level:z.level,effectPlane:z.plane??'material',now,dc:z.dc,duration:{...profile.duration,minutes:Math.min(profile.duration.minutes,z.expires-now)},random})){const c=source?.spellcasting?.concentration;if(c?.actionId===z.id)c.targets=[...new Set([...(c.targets||[]),id])];changed=true;}}
  }
  if(events.length)s.lastZoneEvents=events.slice(-100);
  return {changed,events};
 }
 function activate(s,request,world,{random=Math.random}={}){
  const z=(s.spellZones||[]).find(z=>z.id===request.zoneId),id=request.targetId,owner=request.actorId??'player',now=request.now,B=combat();if(request.revision!==s.revision||request.confirmed!==true||!Number.isFinite(now)||!z||!D.spells[z.spellId]?.zone_action||z.owner!==owner||!live(s,z,now)||!maintains(actor(s,owner))||!actor(s,id)?.hp||exempt(z,id)||!inside(s,z,id,world)||s.creatureTurns&&!B.bonusActionAvailable(s,owner)||!s.creatureTurns&&now<(z.lastActivatedAt??z.createdAt)+.1-1e-8)throw Error('DND_SPELL_ZONE');
  const n=copy(s),zone=n.spellZones.find(x=>x.id===z.id),event=strike(n,zone,id,'action',turnKey(n,now),now,{random},world);zone.lastActivatedAt=now;if(n.creatureTurns)n.creatureTurns.bonusActionsUsed=[...new Set([...(n.creatureTurns.bonusActionsUsed||[]),owner])];n.revision++;n.actionSequence=(n.actionSequence||0)+1;n.lastZoneEvents=event?[event]:[];return n;
 }
 function movePlan(s,{zoneId,actorId='player',point:to,now}={},world){
  const z=(s.spellZones||[]).find(z=>z.id===zoneId),spell=D.spells[z?.spellId],a=actor(s,actorId),B=combat();
  if(!z||z.owner!==actorId||!spell?.zone_moveFt||!activeZone(s,z)||!maintains(a)||!Number.isFinite(now)||now<z.createdAt||now>=z.expires||!point(to)||!world||!G.point(world.point(to))||G.distance(world.point(z.point),world.point(to))>spell.zone_moveFt*.3048+1e-7||world.canAffect(z.point,to)!==true||s.creatureTurns&&!B.bonusActionAvailable(s,actorId)||!s.creatureTurns&&now<(z.lastMovedAt??-Infinity)+.1-1e-8)throw Error('DND_SPELL_ZONE');
  const from=world.point(z.point),dest=world.point(to),origin={x:z.area.origin.x+dest.x-from.x,y:z.area.origin.y+dest.y-from.y,z:z.area.origin.z+dest.z-from.z};
  return {area:{...z.area,origin},point:copy(to)};
 }
 function move(s,request,world){
  if(request.revision!==s.revision||request.confirmed!==true)throw Error('DND_SPELL_ZONE');
  const plan=movePlan(s,request,world),n=copy(s),z=n.spellZones.find(z=>z.id===request.zoneId);
  z.point=plan.point;z.area=plan.area;z.lastMovedAt=request.now;z.positions=Object.fromEntries(ids(n).flatMap(id=>{const at=position(n,id,world);return point(at)?[[id,copy(at)]]:[];}));
  if(n.creatureTurns)n.creatureTurns.bonusActionsUsed=[...(n.creatureTurns.bonusActionsUsed||[]),request.actorId??'player'];
  n.revision++;n.actionSequence=(n.actionSequence||0)+1;return n;
 }
 function traps(s,now){
  return (s.spellZones||[]).filter(z=>(z.plane??'material')===(s.player.scenePlane??'material')&&D.spells[z.spellId]?.zone_trap&&activeZone(s,z)&&z.createdAt<=now&&z.expires>now).map(z=>({point:copy(z.point),danger:z.damageType??D.spells[z.spellId].zone_trap}));
 }
 function stop(state,owner='player'){
  const s=copy(state),a=actor(s,owner);if(!a?.spellcasting?.concentration)throw Error('DND_SPELL_CONCENTRATION');
  a.spellcasting.concentration=null;expire(s);s.revision++;return s;
 }
 const visuals=(s,now)=>(s.spellZones||[]).filter(z=>(z.plane??'material')===(s.player.scenePlane??'material')&&(!Number.isFinite(now)||z.expires>now)).map(z=>({id:z.id,spellId:z.spellId,point:z.point,area:z.area}));
 const reactionSafe=(s,from,to,w,now)=>!(s.spellZones||[]).some(z=>live(s,z,now)&&P.resolve(actor(s,z.owner),z.spellId,{slotLevel:z.level}).damage.length&&from.floor===z.point.floor&&!volume(z).contains(w.point(from))&&volume(z).segmentInterval(w.point(from),w.point(to)));
 const possessionBlocked=(s,id,w,now)=>(s.spellZones||[]).some(z=>z.spellId==='magic-circle'&&live(s,z,now)&&inside(s,z,id,w));
 return Object.freeze({reactionSafe,possessionBlocked,phaseRule,naturalNear,supported,valid,create,expire,sync,activate,movePlan,move,traps,spellBlocked,divinationBlocked,magicalEffects,dispelZone,movementFraction,teleportChecks,stop,visuals,rough,hasTerrain,terrainMultiplier,terrainExtra,rangedObstruction,pathFeet,obscures});
});
