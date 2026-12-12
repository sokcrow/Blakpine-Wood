/* Guardado DnD independiente de character/stats Legacy.
 * La ficha activa usa las reglas 2014. Los antiguos guardados del prototipo
 * de 20 PG/6 PE se migran: la energía ficticia se descarta para siempre.
 */
(function(root,factory){
 'use strict';
 const combat=typeof module==='object'&&module.exports
  ?require('./fh-dnd-combat.js'):root.FHDndCombat;
 const modules=typeof module==='object'&&module.exports
  ?require('./fh-dnd-map-modules.js'):root.FHDndMapModules;
 const api=factory(combat,modules);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FHDndSaveAdapter=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(combat,modules){
 'use strict';
 const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
 const excluded=new Set(['dnd','character','characterId','stats','resources','skills','scores','horror']);
 const copy=v=>JSON.parse(JSON.stringify(v));
 function worldRuntime(value){
  if(!plain(value))throw Error('DND_WORLD_INVALID');
  const result={};
  for(const [key,item] of Object.entries(value)){
   if(excluded.has(key)||key==='__proto__')continue;
   if(item!==undefined)result[key]=copy(item);
  }
  return result;
 }
 const validateWorldState=world=>plain(world)&&Object.keys(world).length===1&&
  plain(world.runtime)&&Object.keys(world.runtime).every(k=>(k==='horror'||!excluded.has(k))&&k!=='__proto__');
 // Lectura de v1: nunca se interpretan "energy"/"energyCost" como regla de DnD.
 function legacyState(state){
  const p=state?.player;
  return plain(state)&&Number.isSafeInteger(state.revision)&&state.revision>=0&&
   Number.isSafeInteger(state.actionSequence)&&state.actionSequence>=0&&
   Number.isFinite(state.lastPlayerMinute)&&plain(p)&&
   Number.isSafeInteger(p.hp)&&p.hp>=0&&
   Number.isSafeInteger(p.maxHp)&&p.maxHp>0&&p.hp<=p.maxHp&&
   Number.isSafeInteger(p.energy)&&p.energy>=0&&
   plain(state.actors)&&Object.entries(state.actors).every(([id,a])=>
    id!==''&&plain(a)&&Number.isSafeInteger(a.hp)&&a.hp>=0&&
    Number.isSafeInteger(a.maxHp)&&a.maxHp>=a.hp);
 }
 const validateRulesetState=data=>combat.validState(data)||legacyState(data);
 function migrate(state,character=null){
  if(combat.validState(state)){
   const next=copy(state);
   for(const id of Object.keys(next.actors))if(id.startsWith('fh-shadow-'))delete next.actors[id];
   if(character){
    // La ficha editada por su dueño es la fuente de clase, atributos y ataques.
    // La partida guardada conserva PG actuales y condiciones del personaje.
    const old=next.player;
    const sameGrant=old.features?.startingEquipment&&character.features?.startingEquipment&&JSON.stringify(old.features.startingEquipment)===JSON.stringify(character.features.startingEquipment);
    next.player={...copy(character),
     hp:Math.min(character.maxHp,old.hp),temporaryHp:old.temporaryHp,
     deathSaves:copy(old.deathSaves),conditions:copy(old.conditions),
     exhaustion:old.exhaustion,...(old.healerTreated===true?{healerTreated:true}:{}),...(old.inspiredByLeader===true?{inspiredByLeader:true}:{}),...(old.webRestraint?{webRestraint:copy(old.webRestraint)}:{}),...(old.abolethDisease?{abolethDisease:copy(old.abolethDisease)}:{}),...(old.creatureEnvironment?{creatureEnvironment:copy(old.creatureEnvironment)}:{}),...(old.mucousCloud?{mucousCloud:copy(old.mucousCloud)}:{}),...(sameGrant&&old.inventory?{inventory:copy(old.inventory),...(character.attacks.some(a=>a.id===old.activeAttackId)?{activeAttackId:old.activeAttackId}:{})}:{})};
    for(const key of ['wishLost','wishFatigue','pendingWish','jarBound','jarDormant','arcanaIsolated','arcanaSeal','imprisonmentImmunity','cloneRebirth','simulacrum','scenePocket','sceneTaskAt','nightmareRest','alteredMemories','safeDescent','reincarnation','scenePlane','ceremonyHistory','corpseWardUntil','alignmentRestored','alignment','recallSanctuary','transitReturn'])if(old[key]!==undefined)next.player[key]=copy(old[key]);
    if(sameGrant&&old.inventory&&Array.isArray(old.hands)&&old.hands.length===2)
     next.player.hands=old.hands.map(id=>typeof id==='string'&&character.attacks.some(a=>a.id===id)?id:null);
    const catalog=typeof module==='object'&&module.exports?require('./fh-dnd-spell-scaling-data.js'):globalThis.FHDndContent2014;
    for(const [id,e]of Object.entries(old.warlockEffects||{})){
     const spell=catalog.spells[id];
     if((id==='wish-stress'||spell?.on_impact?.some(e=>e.deferredDamage||e.periodicSave||e.singleTurnChoice||e.elementalBaneChoice||e.escapeAbility||e.escapeSave)||spell?.arcana||spell?.aura||spell?.light||spell?.weapon_enchantment||spell?.control_spell||spell?.task||spell?.journey||id==='enlarge-reduce'||['friends','sanctuary','true-strike'].includes(id))&&typeof e.owner==='string'&&typeof e.actionId==='string'&&(Number.isFinite(e.expires)||(['bestow-curse','wish'].includes(id)||e.periodicSave)&&e.expires===null&&(e.level===9||e.periodicSave)&&e.concentrating===false)&&Number.isSafeInteger(e.level)&&e.level>=(spell?.level??9)&&e.level<=9&&(e.owner==='player'||Object.hasOwn(next.actors,e.owner)))
      (next.player.warlockEffects||(next.player.warlockEffects={}))[id]=copy(e);
    }
    for(const w of old.attacks.filter(w=>w.spellGenerated))if(next.player.warlockEffects?.[w.spellGenerated]?.generatedAttackId===w.id&&!next.player.attacks.some(a=>a.id===w.id))next.player.attacks.push(copy(w));
    if(next.player.warlockEffects?.['enlarge-reduce'])next.player.size=old.size;
    if(old.attacks.some(w=>w.spellGenerated&&w.id===old.activeAttackId)&&next.player.attacks.some(w=>w.id===old.activeAttackId))next.player.activeAttackId=old.activeAttackId;
    if(Array.isArray(old.hands)&&old.hands.some(id=>old.attacks.some(w=>w.spellGenerated&&w.id===id)))next.player.hands=old.hands.map(id=>next.player.attacks.some(w=>w.id===id)?id:null);
    if(Array.isArray(old.spellEffects))next.player.spellEffects=copy(old.spellEffects);
    if(Number.isFinite(old.reactionUntil)&&old.reactionUntil>=0)next.player.reactionUntil=old.reactionUntil;
    for(const [key,feat] of [['fadeAway','fade-away'],['phlegethos','flames-phlegethos'],['bountifulLock','bountiful-luck']]){
    const effect=old[key];
    if(effect&&(effect.until===null||Number.isFinite(effect.until))&&
     (effect.round===null||Number.isSafeInteger(effect.round)&&effect.round>=1)&&
     character.features?.feats?.some(f=>f.id===feat))next.player[key]={until:effect.until,round:effect.round};
   }
   if(next.creatureTurns&&old.dodging===true&&combat.dodgeEligible(next.player))next.player.dodging=true;
    if(old.classId===next.player.classId&&old.hitDice.sides===next.player.hitDice.sides){
     const available=Math.max(0,next.player.hitDice.total-(old.hitDice.total-old.hitDice.available));
     next.player.hitDice={...next.player.hitDice,available};
    }
    if(old.classId===next.player.classId&&(old.features?.capacityUses||old.spellcasting?.concentration)){const C=typeof module==='object'&&module.exports?require('./fh-dnd-capacities.js'):globalThis.FHDndCapacities;next.player=C.carry(old,next.player);}
    const A=typeof module==='object'&&module.exports?require('./fh-dnd-arms.js'):globalThis.FHDndArms;
    if(A)next.player=A.carryGamePowder(old,next.player);
    const magic=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions;
    magic?.restorePactWeapon(old,next.player);
    const familiar=typeof old.chainFamiliarId==='string'&&Object.hasOwn(next.actors,old.chainFamiliarId)?next.actors[old.chainFamiliarId]:null;
    if(magic&&next.player.classId==='warlock'&&next.player.level>=3&&next.player.features?.class?.choices?.pact==='chain'&&
     familiar?.mapParticipant?.relation==='ally'&&magic.familiarForms.includes(familiar.bestiaryId)&&
     (['voice-of-the-chain-master','gift-of-the-ever-living-ones'].some(id=>magic.knowsInvocation(next.player,id))||
      magic.canInvestFamiliar(next.player)&&familiar.chainBond?.owner==='player'&&familiar.chainBond.invested===true))
     next.player.chainFamiliarId=old.chainFamiliarId;
    for(const [id,actor] of Object.entries(next.actors))if(actor.chainBond?.invested&&!combat.investedFamiliar(next,id)){
     actor.chainBond.invested=false;actor.chainBond.activeMode='walk';delete actor.chainBond.attackOrder;
    }
    if(character.classId==='warlock'&&character.features?.class?.choices?.pact==='talisman'&&
     (old.talismanWearer==='player'||typeof old.talismanWearer==='string'&&Object.hasOwn(next.actors,old.talismanWearer)))
     next.player.talismanWearer=old.talismanWearer;
    if(character.classId==='warlock'&&character.level>=9&&character.features?.class?.choices?.pact==='tome'&&Array.isArray(old.protectorsPage?.ids)&&
     (character.features?.feats?.some(f=>f.invocation==='gift-of-the-protectors')||character.features?.class?.choices?.invocations?.includes('gift-of-the-protectors')))
     next.player.protectorsPage={ids:[...new Set(old.protectorsPage.ids.filter(id=>id==='player'||typeof id==='string'&&Object.hasOwn(next.actors,id)))].slice(0,Math.ceil(character.level/4)+1)};
    if(character.classId==='warlock'&&character.level>=5&&character.features?.class?.choices?.pact==='tome'&&Array.isArray(old.scribePage?.ids)&&
     (character.features?.feats?.some(f=>f.invocation==='far-scribe')||character.features?.class?.choices?.invocations?.includes('far-scribe')))
     next.player.scribePage={ids:[...new Set(old.scribePage.ids.filter(id=>typeof id==='string'&&Object.hasOwn(next.actors,id)))].slice(0,Math.ceil(character.level/4)+1),
      messages:copy((Array.isArray(old.scribePage.messages)?old.scribePage.messages:[]).filter(e=>typeof e?.message==='string'&&e.message.length<=800&&
       Number.isFinite(e.expires)&&Object.hasOwn(next.actors,e.id)).slice(-32))};
    if(old.forcedSleep&&Number.isFinite(old.forcedSleep.expires)&&typeof old.forcedSleep.ownsSleep==='boolean'){
     next.player.forcedSleep=copy(old.forcedSleep);
     if(combat.aspectOfMoon(next.player))combat.endForcedSleep(next.player);
    }
    if(Number.isFinite(old.lastAspectRest))next.player.lastAspectRest=old.lastAspectRest;
    if(old.spellVeil)next.player.spellVeil=copy(old.spellVeil);
    if(character.features?.feats?.some(f=>f.id==='skulker')&&Array.isArray(old.hiddenFrom?.ids)&&Number.isFinite(old.hiddenFrom.score)){
     const ids=old.hiddenFrom.ids.filter(id=>typeof id==='string'&&next.actors[id]?.mapParticipant).slice(0,64);
     if(ids.length)next.player.hiddenFrom={ids,score:old.hiddenFrom.score};
    }
    for(const [spell,level] of [['freedom-of-movement',4],['water-breathing',3]]){
     const e=old.warlockEffects?.[spell];
     if(e&&Number.isFinite(e.expires)&&e.level===level&&typeof e.owner==='string'&&typeof e.actionId==='string'&&
      (e.owner==='player'||next.actors[e.owner])&&e.concentrating===false)next.player.warlockEffects={
       ...next.player.warlockEffects,[spell]:{owner:e.owner,actionId:e.actionId,expires:e.expires,level,concentrating:false}};
    }
    const tomb=old.tombOfLevistus;
    if(tomb&&next.creatureTurns&&Number.isSafeInteger(tomb.endRound)&&
     tomb.endRound>=next.creatureTurns.round&&tomb.endRound<=next.creatureTurns.round+1&&
     typeof tomb.ownsPool==='boolean'&&typeof tomb.hadIncapacitated==='boolean'&&old.conditions.includes('incapacitated'))
     next.player.tombOfLevistus={...tomb};
    else if(tomb&&!next.creatureTurns&&Number.isFinite(tomb.endMinute)&&tomb.endMinute>=0&&
     typeof tomb.ownsPool==='boolean'&&typeof tomb.hadIncapacitated==='boolean'&&old.conditions.includes('incapacitated'))
     next.player.tombOfLevistus={endMinute:tomb.endMinute,ownsPool:tomb.ownsPool,hadIncapacitated:tomb.hadIncapacitated};
    else if(tomb){next.player.tombOfLevistus=tomb;combat.endTomb(next.player);}
    if(old.cloakOfFlies===true&&old.classId===next.player.classId&&
     (character.features?.feats?.some(f=>f.invocation==='cloak-of-flies')||character.features?.class?.choices?.invocations?.includes('cloak-of-flies'))&&
     next.player.hp>0&&!next.player.conditions.some(c=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(c)))next.player.cloakOfFlies=true;
    if(Number.isFinite(old.longstride?.expires))next.player.longstride={expires:old.longstride.expires};
    if(Array.isArray(old.ritualCopies)&&old.features?.feats?.find(f=>f.id==='ritual-caster')?.choices?.magicClass===
     character.features?.feats?.find(f=>f.id==='ritual-caster')?.choices?.magicClass)next.player.ritualCopies=old.ritualCopies.filter(id=>typeof id==='string').slice(0,100);
    const zones=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones;
    zones?.expire(next);
    combat.syncSpellVeil(next);
    const altered=next.player.warlockEffects?.['alter-self'];if(altered?.form==='weapons')for(const w of old.attacks.filter(w=>w.altered&&w.id==='altered-natural-weapon'))if(!next.player.attacks.some(a=>a.id===w.id))next.player.attacks.push(copy(w));
    if(altered&&old.activeAttackId==='altered-natural-weapon')next.player.activeAttackId=old.activeAttackId;
    const form=next.player.warlockEffects?.polymorph;
    if(old.reincarnation)for(const key of ['speciesId','subraceId','abilities','size','speedFt','resistances','conditionImmunities','languages','skillProficiencies','maxHp'])if(old[key]!==undefined)next.player[key]=copy(old[key]);
    if(old.reincarnation&&old.features?.race){next.player.features.race=copy(old.features.race);next.player.hp=Math.min(old.hp,next.player.maxHp);if(old.spellcasting?.spells&&next.player.spellcasting)next.player.spellcasting.spells=next.player.spellcasting.spells.map(g=>{const previous=old.spellcasting.spells.find(p=>p.id===g.id);return previous?{...g,dc:previous.dc,attackBonus:previous.attackBonus}:g;});}
    if(form?.original)for(const key of ['abilities','armorClass','maxHp','hp','speedFt','resistances','immunities','vulnerabilities','conditionImmunities','conditionalDefenses','actions','creatureType','bestiaryId','saveBonuses','attacks','activeAttackId','saveProficiencies','skillProficiencies','expertise'])if(Object.hasOwn(old,key))next.player[key]=copy(old[key]);
    if(old.jarBound)for(const key of ['size','abilities','armorClass','maxHp','hp','speedFt','resistances','immunities','vulnerabilities','conditionImmunities','conditionalDefenses','actions','creatureType','bestiaryId','saveBonuses','attacks','activeAttackId','saveProficiencies','skillProficiencies','expertise'])if(Object.hasOwn(old,key))next.player[key]=copy(old[key]);
    if(next.player.warlockEffects?.feeblemind){next.player.abilities.int=1;next.player.abilities.cha=1;}
    if(next.player.warlockEffects?.['wish-stress'])next.player.abilities.str=Math.min(3,next.player.abilities.str);
    if(!combat.validState(next))throw Error('DND_SAVE_INVALID');
   }
   return next;
  }
  if(!legacyState(state))throw Error('DND_SAVE_INVALID');
  const migrated=combat.initialState(character);
  migrated.revision=state.revision;
  migrated.actionSequence=state.actionSequence;
  migrated.lastPlayerMinute=state.lastPlayerMinute;
  migrated.player.hp=Math.min(migrated.player.maxHp,state.player.hp);
  for(const [id,old] of Object.entries(state.actors)){
   if(id.startsWith('fh-shadow-'))continue;
   migrated.actors[id]=combat.combatant({
    hp:Math.max(1,old.maxHp),armorClass:Math.max(1,old.defense||10),
    damageDie:Math.max(2,old.damageDie||6),attackBonus:old.attackBonus||0,
    damageBonus:old.damageBonus||0
   });
   migrated.actors[id].hp=Math.min(migrated.actors[id].maxHp,old.hp);
  }
  return migrated;
 }
 function configuredPlayer(map){
  const selected=map?.__dndCharacter?.sheet||map?.initialGameState?.dnd?.player||null;
  if(selected===null)return null;
  // La ficha viene del selector DnD, nunca de GameState.character (Legacy).
  const base=combat.initialState(selected);
  return base.player;
 }
 function initial(map){
  const state=worldRuntime(plain(map?.initialGameState)?map.initialGameState:{});
  // El borrador genérico trae equipo Legacy; las partidas D&D no lo heredan.
  modules.applyState(state,map,{starting:true});
  state.dnd=combat.initialState(configuredPlayer(map));
  return state;
 }
 function restore(world,rules,map){
  if(!validateWorldState(world)||!validateRulesetState(rules))throw Error('DND_SAVE_INVALID');
  return modules.applyState({...initial(map),...worldRuntime(world.runtime),
   dnd:migrate(rules,configuredPlayer(map))},map);
 }
 function capture(gameState,map){
  if(!plain(gameState)||!combat.validState(gameState.dnd))throw Error('DND_SAVE_INVALID');
  return {world:{runtime:modules.applyState(worldRuntime(gameState),map)},
   rules:{rulesetId:'dnd',rulesetVersion:1,data:migrate(gameState.dnd)}};
 }
 return Object.freeze({status:'implemented',contract:'blakpine-save-adapter-v1',
  rulesetId:'dnd',validateWorldState,validateRulesetState,initial,restore,capture,migrate});
});
