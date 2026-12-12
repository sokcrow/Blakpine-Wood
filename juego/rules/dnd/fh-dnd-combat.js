/* D&D 2024 · resolución de ataques con d20, CA, críticos y tipos de daño.
 * Adaptador puro; ninguna reserva general de PE ni fórmulas de Legacy.
 * Reglas SRD 5.2.1, CC BY 4.0: https://www.dndbeyond.com/srd
 */
(function(root,factory){
 'use strict';
 const sheet=typeof module==='object'&&module.exports?require('./fh-dnd-sheet.js'):root.FHDndSheet;
 const rules=typeof module==='object'&&module.exports?require('./fh-dnd-rules.js'):root.FHDndRules;
 const traits=typeof module==='object'&&module.exports?require('./fh-dnd-creature-traits.js'):root.FHDndCreatureTraits;
 const arms=typeof module==='object'&&module.exports?require('./fh-dnd-arms.js'):root.FHDndArms;
 const capacities=typeof module==='object'&&module.exports?require('./fh-dnd-capacities.js'):root.FHDndCapacities;
 const effects=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):root.FHDndSpellEffects;
 const api=factory(sheet,rules,traits,arms,capacities,effects);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FHDndCombat=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(sheet,rules,traits,arms,capacities,effects){
 'use strict';
 const integer=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
 const hasFeat=(actor,id)=>Array.isArray(actor?.features?.feats)&&actor.features.feats.some(feat=>feat?.id===id);
 const nonempty=v=>typeof v==='string'&&v.trim().length>0;
 const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
 const damageTypes=Object.freeze(['acid','bludgeoning','cold','fire','force','lightning','necrotic',
  'piercing','poison','psychic','radiant','slashing','thunder']);
 const styles=actor=>new Set([...(actor?.features?.class?.styles||[]),...(actor?.features?.feats||[]).map(f=>f.style)]);
 const hasStyle=(actor,id)=>styles(actor).has(id);
 const maneuvers=actor=>[...new Set((actor?.features?.feats||[]).flatMap(f=>[...(f.id==='martial-adept'?f.maneuvers||[]:[]),...(f.style==='superior-technique'&&f.maneuver?[f.maneuver]:[])]))];
 function superiority(actor,id){
  if(!maneuvers(actor).includes(id))return [];
  return (capacities?.balances(actor)||[]).filter(r=>r.remaining>0&&['feat:martial-adept','feat:fighting-initiate'].includes(r.key));
 }
 function spendManeuver(actor,id,{choose,random=Math.random}={}){
  const sources=superiority(actor,id),key=sources.length?choose?.({id,sources}):null;
  if(!sources.some(x=>x.key===key))return null;
  actor.features=capacities.spend(actor,key).features;
  return {id,key,face:rollDie(6,random)};
 }
 const skillManeuver=id=>({stealth:'ambush',performance:'commanding-presence',intimidation:'commanding-presence',persuasion:'commanding-presence',
  investigation:'tactical-assessment',history:'tactical-assessment',insight:'tactical-assessment'})[id];
 const damageManeuvers=['disarming-attack','distracting-strike','goading-attack','maneuvering-attack','menacing-attack','pushing-attack','trip-attack','sweeping-attack'];
 const maneuverDC=(actor,ability)=>8+rules.proficiency(actor.level)+rules.modifier(actor.abilities[ability]);
 function hitManeuvers(actor,state,target,profile){
  if(!state.creatureTurns||!target?.mapParticipant)return [];
  return damageManeuvers.filter(id=>id!=='sweeping-attack'||!profile?.ranged&&Object.values(state.actors).some(a=>a.hp>0&&a.mapParticipant?.instanceId!==target.mapParticipant.instanceId&&a.mapParticipant?.position.floor===target.mapParticipant.position.floor&&Math.hypot(a.mapParticipant.position.x-target.mapParticipant.position.x,a.mapParticipant.position.z-target.mapParticipant.position.z)<=1.524+1e-8)).flatMap(id=>superiority(actor,id).map(d=>({id,key:d.key})));
 }
 const weaponReroll=(profile,actor)=>hasStyle(actor,'great-weapon-fighting')&&profile?.twoHanded===true&&!profile.ranged;
 const defaults=Object.freeze({trainingAc:10,damageDie:8,hitDie:20});
 function combatant({hp,hitDice=null,armorClass=10,abilities={str:10,dex:10,con:10,int:10,wis:10,cha:10},
  speedFt=30,attackBonus=0,damageBonus=0,damageDie=6,damageCount=1,
  damageType='bludgeoning',resistances=[],vulnerabilities=[],immunities=[]}={}){
  const computed=hitDice?rules.monsterHitDice({...hitDice,constitution:abilities.con}):null;
  if(computed&&hp!==undefined&&hp!==computed.hp)throw Error('DND_MONSTER_HP_CONFLICT');
  hp=hp??computed?.hp??8;
  const obj={kind:'dnd-monster-v1',hp,maxHp:hp,armorClass,abilities:{...abilities},
   speedFt,attackBonus,damageBonus,damageDie,damageCount,damageType,
   resistances:[...resistances],vulnerabilities:[...vulnerabilities],immunities:[...immunities]};
  if(computed)obj.hitDice={...computed,...(computed.method==='rolled'?{rolls:[...hitDice.rolls]}:{})};
  if(!validCombatant(obj))throw Error('DND_COMBATANT_INVALID');
  return obj;
 }
 function validCombatant(v){
  if(v?.hitDice){try{const d=rules.monsterHitDice({...v.hitDice,constitution:v.abilities?.con});if(d.hp+(effects?.maxHpDelta(v)||0)!==v.maxHp||d.hp!==v.hitDice.hp||d.sides!==v.hitDice.sides||d.constitutionBonus!==v.hitDice.constitutionBonus)return false;}catch{return false;}}
  return plain(v)&&v.kind==='dnd-monster-v1'&&integer(v.hp,0,100000)&&
   integer(v.maxHp,1,100000)&&v.hp<=v.maxHp&&
   integer(v.armorClass,1,100)&&integer(v.speedFt,0,1000)&&
   plain(v.abilities)&&sheet.ABILITIES.every(k=>integer(v.abilities[k],1,30))&&
   integer(v.attackBonus,-100,100)&&integer(v.damageBonus,-100,100)&&
   integer(v.damageDie,2,100)&&integer(v.damageCount,1,20)&&damageTypes.includes(v.damageType)&&
   ['resistances','vulnerabilities','immunities'].every(key=>Array.isArray(v[key])&&
    v[key].every(x=>damageTypes.includes(x)))&&(!traits||traits.valid(v));
 }
 function initialState(player=null){
  const chosen=player===null?sheet.createUnassigned():player;
  if(!sheet.valid(chosen))throw Error('DND_CHARACTER_INVALID');
  return {revision:0,actionSequence:0,lastPlayerMinute:-1,
   player:JSON.parse(JSON.stringify(chosen)),actors:{}};
 }
 function validState(state){
  if(effects?.validSceneTasks(state)===false)return false;
  const ws=typeof module==='object'&&module.exports?require('./fh-dnd-weapon-spells.js'):globalThis.FHDndWeaponSpells;if(ws&&!ws.valid(state))return false;
  const zones=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones;
  if(zones&&!zones.valid(state?.spellZones))return false;
  const weapons=typeof module==='object'&&module.exports?require('./fh-dnd-spell-weapons.js'):globalThis.FHDndSpellWeapons;
  if(weapons&&!weapons.valid(state))return false;
  const orbs=typeof module==='object'&&module.exports?require('./fh-dnd-spell-orbs.js'):globalThis.FHDndSpellOrbs;
  if(orbs&&!orbs.valid(state))return false;
  return plain(state)&&integer(state.revision,0,Number.MAX_SAFE_INTEGER)&&
   integer(state.actionSequence,0,Number.MAX_SAFE_INTEGER)&&
   Number.isFinite(state.lastPlayerMinute)&&sheet.valid(state.player)&&
   plain(state.actors)&&[state.player,...Object.values(state.actors)].every(a=>effects?.validConcentration(a.spellcasting?.concentration)!==false)&&(!traits||traits.validEncounter(state))&&Object.entries(state.actors).every(([id,actor])=>nonempty(id)&&
    (validCombatant(actor)||sheet.valid(actor)));
 }
 function validTrainingTarget(v){
  return plain(v)&&v.type==='training_dummy'&&v.hp===1&&v.maxHp===1&&
   integer(v.armorClass,1,100)&&Array.isArray(v.resistances)&&
   Array.isArray(v.immunities)&&Array.isArray(v.vulnerabilities);
 }
 function rollDie(sides,random=Math.random){
  if(!integer(sides,2,100)||typeof random!=='function')throw Error('DND_DIE_INVALID');
  const v=random();if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>=1)throw Error('DND_RANDOM_INVALID');
  return 1+Math.floor(v*sides);
 }
 // Regla de Blakpine: máximo de los dados base, una tirada extra y un modificador.
 function damageTotal(rolls,sides,bonus,{critical=false,minFace=1}={}){
  const maximum=critical&&rolls.length?rolls.length*sides:0;
  return Math.max(0,rolls.reduce((total,face)=>total+Math.max(minFace,face),maximum+bonus));
 }
 function rollDamage(count,sides,bonus,{random=Math.random,critical=false,minFace=1}={}){
  if(!integer(count,0,100))throw Error('DND_DAMAGE_INVALID');
  const rolls=Array.from({length:count},()=>rollDie(sides,random));
  return damageTotal(rolls,sides,bonus,{critical,minFace});
 }
 const hasWarlockEffect=(a,id)=>!!a?.warlockEffects?.[id];
 // El turno propio siguiente siempre cae en la ronda siguiente, incluso con un solo participante.
 function delayedSpell(state,id){
  const t=state.creatureTurns,x=t?.delayedSpells?.[id];
  return x&&['spell','creature'].includes(x.kind)&&typeof x.spellId==='string'&&t.order.includes(id)&&Number.isSafeInteger(x.round)&&x.round>=t.round?x:null;
 }
 function delaySpell(state,id,identity,roll){
  const t=state.creatureTurns,record={...identity,roll,round:t.round+1};
  t.delayedSpells={...t.delayedSpells,[id]:record};
  return record;
 }
 function clearDelayedSpell(state,id){
  const t=state.creatureTurns;if(!t?.delayedSpells?.[id])return;
  delete t.delayedSpells[id];if(!Object.keys(t.delayedSpells).length)delete t.delayedSpells;
 }
 function completingSpell(state,id,identity){
  const t=state.creatureTurns,x=delayedSpell(state,id);
  return !!(x&&t.active&&t.order[t.at]===id&&x.round===t.round&&Object.entries(identity).every(([k,v])=>x[k]===v));
 }

 const attackPenalty=(actor,roll)=>-(effects?.rollModifier(actor,roll)??(hasWarlockEffect(actor,'bane')?-roll(4):0))||0;
 const curseDamageFrom=(target,id)=>target?.warlockEffects?.['bestow-curse']?.mode==='damage'&&target.warlockEffects['bestow-curse'].owner===id;
 const hexDamageFrom=(target,actor,id)=>{
  const e=target?.warlockEffects?.hex,c=actor?.spellcasting?.concentration;
  return !!(e&&e.owner===id&&actor.hp>0&&c?.spellId==='hex'&&c.actionId===e.actionId);
 };
 const hexblade=(target,actor,id='player')=>actor?.classId==='warlock'&&actor.features?.class?.subclassId==='hexblade'&&actor.hp>0&&
  !actor.conditions?.some(c=>['incapacitated','unconscious','paralyzed','stunned','petrified'].includes(c))&&target?.warlockEffects?.['hexblade-curse']?.owner===id;
 const hexbladeDamage=(target,actor,id)=>hexblade(target,actor,id)?rules.proficiency(actor.level):0;
 const attackCritical=(target,actor,id,roll)=>roll===20||roll===19&&hexblade(target,actor,id);
 const freedomOfMovement=a=>hasWarlockEffect(a,'freedom-of-movement');
 function talismanWearer(state){
  const p=state.player;
  if(p.classId!=='warlock'||p.level<3||p.features?.class?.choices?.pact!=='talisman'||!p.hp)return null;
  const id=Object.hasOwn(p,'talismanWearer')?p.talismanWearer:'player';
  return id==='player'||typeof id==='string'&&Object.hasOwn(state.actors,id)?id:null;
 }
 function talismanRoll(state,id,kind,result,{choose,random=Math.random}={}){
  if(!result||result.success!==false||talismanWearer(state)!==id||!['check','save'].includes(kind)||
   typeof choose!=='function'||!Number.isFinite(result.dc))return result;
  const p=state.player,key=kind==='check'?'class:talisman-checks':'invocation:protection-of-the-talisman';
  const actor=id==='player'?p:state.actors[id];
  if(!actor?.hp||!capacities.balances(p).some(x=>x.key===key&&x.remaining>0))return result;
  const modifier=result.modifier??result.bonus,total=result.total??(result.roll+modifier);
  if(!Number.isFinite(total)||total>=result.dc||choose({id,kind,total,dc:result.dc})!==true)return result;
  const n=capacities.spend(p,key),extra=rollDie(4,random);
  state.player.features=n.features;
  return {...result,total:total+extra,...(result.modifier!=null?{modifier:modifier+extra}:{bonus:modifier+extra}),talisman:extra,success:total+extra>=result.dc};
 }
 const submerged=actor=>actor?.creatureEnvironment?.underwater===true;
 function investedFamiliar(state,id){
  const p=state?.player,a=typeof id==='string'&&state.actors?.[id];
  return !!(id===p?.chainFamiliarId&&a?.hp&&a.chainBond?.invested===true&&a.chainBond.owner==='player'&&
   a.mapParticipant?.relation==='ally'&&p.features?.class?.choices?.pact==='chain'&&p.classId==='warlock'&&
   (p.features.feats?.some(f=>f.invocation==='investment-of-the-chain-master')||p.features.class.choices.invocations?.includes('investment-of-the-chain-master')));
 }
 const waterMelee=new Set(['dagger','javelin','shortsword','spear','trident']);
 const waterRanged=new Set(['lightCrossbow','handCrossbow','heavyCrossbow','net','javelin','spear','trident','dart']);
 function waterWeapon(actor,profile,distance){
  if(!profile||!submerged(actor)||freedomOfMovement(actor))return {disadvantage:false,autoMiss:false};
  const w=actor?.attacks?.find(x=>x.id===profile.id),id=w?.pactForm||profile.id;
  const swimmer=swimsAtWalkSpeed(actor)||actor?.chainBond?.invested===true&&actor.chainBond.medium==='swim'||profile.swims===true;
  return {disadvantage:profile.ranged?!waterRanged.has(id):!swimmer&&!waterMelee.has(id),
   autoMiss:profile.ranged===true&&Number.isFinite(distance)&&Number.isFinite(profile.rangeFt)&&distance>profile.rangeFt+1e-8};
 }
 const aquaticAdaptation=a=>a?.warlockEffects?.['alter-self']?.form==='aquatic';
 const swimsAtWalkSpeed=a=>a?.features?.feats?.some(f=>f.invocation==='gift-of-the-depths')===true||aquaticAdaptation(a);
 const climbsAtWalkSpeed=a=>effects?.statusFlag(a,'climbAtWalkSpeed')===true;
 const walksOnWater=a=>effects?.statusFlag(a,'walkOnWater')===true;
 const breathesUnderwater=a=>swimsAtWalkSpeed(a)||hasWarlockEffect(a,'water-breathing');
 function movementSpeed(actor){
  if(actor?.shellDefense||effects?.statusFlag(actor,'speedZero'))return 0;
  return Math.min(effects?.speedCap(actor)??Infinity,(effects?.speedMultiplier(actor)??1)*(sheet.restrained(actor)||actor?.heldByPlayer===true||actor?.conditions?.some(c=>['grappled','paralyzed','petrified','stunned','unconscious'].includes(c))||actor?.tombOfLevistus||actor?.hp===0?0:Math.max(0,Math.floor(((actor?.chainBond?.invested&&actor.chainBond.activeMode===actor.chainBond.medium&&!(actor.chainBond.medium==='fly'&&effects?.statusFlag(actor,'grounded'))?Math.max(40,actor.chainBond.nativeFt||0):effects?.travelSpeed(actor)??actor?.speedFt??0)+(actor?.longstride?10:0)+(effects?.speedBonus(actor)||0)+(sheet.bladesongActive(actor)?10:0)-(effects?.speedPenalty(actor)||0)-(actor?.slasher?.slow===true?10:0)-(actor?.lanceLethargy&&!freedomOfMovement(actor)?10:0))/(hasWarlockEffect(actor,'slow')&&!freedomOfMovement(actor)?2:1)))));
 }
 const invisible=actor=>!effects?.statusFlag(actor,'revealed')&&!effects?.statusFlag(actor,'seeMark')&&(!!actor?.warlockShroud||!!actor?.fadeAway||!!actor?.spellVeil||actor?.conditions?.includes('invisible')===true);
 const hiddenFrom=(actor,id)=>typeof id==='string'&&Array.isArray(actor?.hiddenFrom?.ids)&&actor.hiddenFrom.ids.includes(id);
 function reveal(actor,{ranged=false,hit=true,targetId=null}={}){
  if(actor?.warlockShroud)delete actor.warlockShroud;
  if(actor?.hiddenFrom&&(!ranged||hit||!hasFeat(actor,'skulker')||!hiddenFrom(actor,targetId)))delete actor.hiddenFrom;
 }
 function breakSpellVeil(actor){if(actor?.spellVeil)delete actor.spellVeil;}
 function eldritchSmite(state,targetId,{weaponId,hit=false,critical=false,size=null,choose,chooseProne,random=Math.random}={}){
  const p=state.player,t=state.creatureTurns,target=state.actors[targetId];
  const known=p.features?.feats?.some(f=>f.invocation==='eldritch-smite')||
   p.features?.class?.choices?.invocations?.includes('eldritch-smite');
  if(!known||p.classId!=='warlock'||p.level<5||p.features?.class?.choices?.pact!=='blade'||
   p.spellcasting?.recovery!=='short-or-long-rest'||!p.pactWeaponId||p.pactWeaponId!==weaponId||
   !hit||!target?.mapParticipant||!target.hp||t&&(t.eldritchSmiteUsed||!t.active))return null;
  const slot=capacities.balances(p).find(b=>b.key.startsWith('class:slot:')&&b.remaining>0);
  if(!slot)return null;
  const level=Number(slot.key.split(':').at(-1)),count=level+1;
  if(choose?.({level,count})!==true)return null;
  p.features=capacities.spend(p,slot.key).features;
  if(t)t.eldritchSmiteUsed=true;
  const outcome=resolveDamage(target,[{type:'force',amount:rollDamage(count,8,0,{random,critical})}],{magical:true,sourceActor:p,random});
  copyDamageResult(target,outcome);
  const prone=target.hp>0&&['tiny','small','medium','large','huge'].includes(String(size).toLowerCase())&&
   !target.conditionImmunities?.includes('prone')&&!target.conditions?.includes('prone')&&chooseProne?.()===true;
  if(prone)target.conditions=[...new Set([...(target.conditions||[]),'prone'])];
  return {level,damage:outcome.damage,temporaryHpDamage:outcome.temporaryHpDamage,hpDamage:outcome.hpDamage,prone,damageBreakdown:outcome.damageBreakdown};
 }
 function syncSpellVeil(s,now){
  const entries=[['player',s.player],...Object.entries(s.actors)];
  if(!entries.some(([,a])=>a.spellVeil||a.spellcasting?.concentration?.spellId==='invisibility'))return false;
  const casters=Object.fromEntries(entries);let changed=false;
  const of=a=>a?.spellcasting?.concentration;
  const valid=a=>{const c=of(a);return ['invisibility','mislead'].includes(c?.spellId)&&typeof c.actionId==='string'&&Array.isArray(c.targets)&&
   Number.isFinite(c.expires)&&(!Number.isFinite(now)||now<c.expires)&&a.hp>0&&
   !a.conditions?.some(x=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(x));};
  for(const [id,a] of entries){
   const v=a.spellVeil;if(!v)continue;
   const caster=Object.hasOwn(casters,v.owner)?casters[v.owner]:null;
   if(!valid(caster)||of(caster).actionId!==v.actionId||!of(caster).targets.includes(id)){
    breakSpellVeil(a);changed=true;
   }
  }
  for(const [id,a] of entries){
   const c=of(a);if(c?.spellId!=='invisibility'||!Number.isFinite(c.expires))continue;
   const left=valid(a)?c.targets.filter(k=>Object.hasOwn(casters,k)&&casters[k].spellVeil?.actionId===c.actionId&&casters[k].spellVeil?.owner===id):[];
   if(!left.length){a.spellcasting.concentration=null;changed=true;}
   else if(left.length!==c.targets.length){c.targets=left;changed=true;}
  }
  return changed;
 }
 function markTimed(s,id,now){
  const t=s.creatureTurns,i=t?.order.indexOf(id)??-1;
  return {until:Number.isFinite(now)?now+.2:null,round:t?.active&&i>=0?t.round+(i<=t.at?1:0):null};
 }
 function breakFade(actor){if(actor?.fadeAway)delete actor.fadeAway;}
 function sanctuaryTarget(actor,targetId,{targetAt,candidates=[],choose,random=Math.random}={}){
  const rejected=new Set();let id=targetId;
  while(id!==null){const target=targetAt(id);if(!target)return null;if(sanctuaryAllows(actor,target,{random}))return id;
   rejected.add(id);const remaining=candidates.filter(key=>!rejected.has(key)&&targetAt(key)?.hp>0&&targetAt(key)!==actor&&!effects?.charmedBy(actor,key));
   const selected=remaining.length&&typeof choose==='function'?choose({blocked:id,candidates:remaining}):null;
   if(!remaining.includes(selected))return null;id=selected;
  }return null;
 }
 function sanctuaryAllows(actor,target,{random=Math.random}={}){if(actor===target)return true;const e=Object.values(target?.warlockEffects||{}).find(e=>e.sanctuaryWard);return !e||savingThrow(actor,'wis',e.dc,{magical:true,random}).success;}
 function reactionAvailable(s,id,{now,exploration=false}={}){
  if(s?.sceneMagic?.some(e=>e.taskEffect?.mode==='journey'&&e.taskEffect.kind==='time'&&e.taskEffect.owner!==id))return false;
  const t=s?.creatureTurns,a=id==='player'?s?.player:s?.actors?.[id];
  if(!a?.hp||effects?.has(a,'no-reactions')||effects?.statusFlag(a,'noReaction')||a.shellDefense||a.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c))||
   hasWarlockEffect(a,'slow')||hasWarlockEffect(a,'confusion'))return false;
  return t?!!t.active&&t.order.includes(id)&&!t.reactionsUsed?.includes(id)&&!t.surprised?.includes(id):
   exploration&&Number.isFinite(now)&&!(Number.isFinite(a.reactionUntil)&&now+1e-8<a.reactionUntil);
 }
 function markReaction(s,id,now){
  const t=s.creatureTurns,a=id==='player'?s.player:s.actors[id];
  if(t)t.reactionsUsed=[...new Set([...(t.reactionsUsed||[]),id])];
  else if(a&&Number.isFinite(now))a.reactionUntil=now+.1;
 }
 function tryFade(s,id,damage,{now,chooseFade}={}){
  const actor=id==='player'?s.player:s.actors[id];
  if(!(damage>0)||!actor?.hp||!hasFeat(actor,'fade-away')||actor.fadeAway||
   !reactionAvailable(s,id,{now,exploration:true})||!capacities?.balances(actor).some(b=>b.key==='feat:fade-away'&&b.remaining>0)||
   chooseFade?.()!==true)return false;
  actor.features=capacities.spend(actor,'feat:fade-away').features;actor.fadeAway=markTimed(s,id,now);
  markReaction(s,id,now);
  return true;
 }
 function flamesActive(actor){return !!actor?.phlegethos&&actor.hp>0;}
 function lightAt(actor,feet){
  return !flamesActive(actor)||!Number.isFinite(feet)||feet<0||feet>60?'none':feet<=30?'bright':'dim';
 }
 function lightFlames(s,id,now){
  const actor=id==='player'?s.player:s.actors[id];
  if(!hasFeat(actor,'flames-phlegethos')||!actor.hp)return false;
  actor.phlegethos=markTimed(s,id,now);return true;
 }
 function expireTimed(actor,{round=null,now=null,hasTurns=false}={}){
  let changed=false;
  for(const key of ['fadeAway','phlegethos','bountifulLock']){
   const r=actor?.[key];
   if(r&&(!actor.hp||Number.isFinite(round)&&Number.isFinite(r.round)&&round>=r.round||
    (!hasTurns||r.round===null)&&Number.isFinite(now)&&Number.isFinite(r.until)&&now+1e-8>=r.until)){
    delete actor[key];changed=true;
   }
  }
  return changed;
 }
 // Las dos dotes comparten esta regla de videojuego, no las reglas de recarga.
 const ignoresNearRangePenalty=a=>hasFeat(a,'crossbow-expert')||hasFeat(a,'gunner');
 function obscuredVision(viewer,types,distance){
  if(!types.length)return false;
  const D=typeof module==='object'&&module.exports?require('./fh-dnd-content-2014.js'):globalThis.FHDndContent2014,senses=D?.monsters?.[viewer?.bestiaryId]?.senses||{},range=k=>Number(String(senses[k]||'').match(/^(\d+) ft/)?.[1])||0;
  if(Number.isFinite(distance)&&distance<=Math.max(range('blindsight'),hasStyle(viewer,'blind-fighting')?10:0)+1e-8)return false;
  const devil=viewer?.features?.class?.choices?.invocations?.includes('devils-sight')||viewer?.features?.feats?.some(f=>f.invocation==='devils-sight');
  return types.some(k=>k==='fog'||!Number.isFinite(distance)||distance>Math.max(range('truesight'),effects?.truesightFt(viewer)||0,devil?120:0)+1e-8);
 }
 function attackRollFlags(actor,target,{advantage=false,disadvantage=false,targetSeesAttacker=false,unseenAttacker=false,fearSourceVisible=false,attackerSeesTarget=target?.attackTargetSeen===true,
  sourceSeen=target?.attackAttackerSeen===true,distanceFt=target?.attackDistance,sensesDistanceFt=distanceFt,attackKind='weapon',ranged=false,ability=null}={}){
  const prone=target?.conditions?.includes('prone')===true;
  const blindSense=hasStyle(actor,'blind-fighting')&&Number.isFinite(sensesDistanceFt)&&sensesDistanceFt<=10+1e-8;
  const D=typeof module==='object'&&module.exports?require('./fh-dnd-content-2014.js'):globalThis.FHDndContent2014,senses=D?.monsters?.[actor?.bestiaryId]?.senses;
  const trueSight=Number.isFinite(sensesDistanceFt)&&sensesDistanceFt<=(effects?.truesightFt(actor)||0)&&effects?.truesightFt(actor)>0;
  const ignoresVisual=blindSense||trueSight||Number.isFinite(sensesDistanceFt)&&['blindsight','truesight'].some(key=>{const range=Number(String(senses?.[key]||'').match(/^(\\d+) ft/)?.[1]);return range>0&&sensesDistanceFt<=range+1e-8;});
  const obscure=(viewer,subject)=>obscuredVision(viewer,['fog-cloud','darkness'].filter(k=>viewer?.warlockEffects?.[k]?.obscured||subject?.warlockEffects?.[k]?.obscured).map(k=>k==='fog-cloud'?'fog':k),sensesDistanceFt);
  return {advantage:effects?.d20Edge(actor)||obscure(target,actor)||attackKind==='weapon'&&actor.attacks?.some(w=>w.id===actor.activeAttackId&&w.spellGenerated==='xge-hoja-sombria')&&['dim','darkness'].includes(target?.visualLight)||effects?.targetedAdvantage(actor,target)||effects?.attackAdvantageAbility(actor,ability)||attackKind==='weapon'&&effects?.statusFlag(actor,'weaponAttackAdvantage')||effects?.statusFlag(actor,'allD20Advantage')||effects?.statusFlag(target,'attacksAgainstAdvantage')||effects?.statusFlag(target,'revealed')&&!actor?.conditions?.includes('blinded')&&!target?.attackCannotSee||effects?.has(target,'next-attack-advantage')||target?.conditions?.some(c=>['paralyzed','blinded','stunned','unconscious','petrified'].includes(c))===true||actor.martialFeint?.targetId===target?.mapParticipant?.instanceId&&!!actor.martialFeint||prone&&Number.isFinite(distanceFt)&&distanceFt<=5+1e-8||advantage===true||target?.attackMountedAdvantage===true||((unseenAttacker===true||hiddenFrom(actor,target?.mapParticipant?.instanceId)||invisible(actor)&&!sourceSeen&&!effects?.statusFlag(target,'seeInvisible'))&&!targetSeesAttacker&&!hasFeat(target,'alert'))||(hasFeat(actor,'grappler')&&typeof actor.grappleLink?.targetId==='string'&&actor.grappleLink.targetId===target?.mapParticipant?.instanceId&&target.heldByPlayer===true)||target?.crusherAdvantage===true||sheet.restrained(target),
   disadvantage:actor?.resurrectionExhausted===true||obscure(actor,target)||disadvantage===true||effects?.duelDisadvantage(actor,target?.mapParticipant?.instanceId??(target?.classId?'player':null))||effects?.statusFlag(actor,'attackDisadvantage')||effects?.attackDisadvantageAbility?.(actor,ability)||ranged&&effects?.statusFlag(target,'rangedAttacksAgainstDisadvantage')||effects?.statusFlag(target,'attacksAgainstDisadvantage')||effects?.wardedAgainst(target,actor)||effects?.statusFlag(target,'visualDisadvantage')&&!ignoresVisual||effects?.attackDisadvantage(actor,attackKind)||effects?.undeadDisadvantage(actor,target)||actor?.warlockEffects?.['bestow-curse']?.mode==='attacks'&&(target?.mapParticipant?.instanceId||target?.classId&&'player')===actor.warlockEffects['bestow-curse'].owner||target?.attackCannotSee===true||invisible(target)&&!attackerSeesTarget&&!blindSense&&!trueSight&&!effects?.statusFlag(actor,'seeInvisible')||actor?.conditions?.includes('blinded')===true&&!blindSense||(actor?.dragonFear||effects?.fearOwners(actor).length)&&fearSourceVisible===true||actor?.conditions?.includes('prone')===true||prone&&Number.isFinite(distanceFt)&&distanceFt>5+1e-8||target?.terrainRangedDisadvantage===true||target?.mapRangedDisadvantage===true&&!ignoresNearRangePenalty(actor)||target?.rangedBeyondNormal===true&&!hasFeat(actor,'sharpshooter')||actor?.slasher?.disadvantage===true||sheet.poisoned(actor)||sheet.restrained(actor)||(targetSeesAttacker===true&&!target?.conditions?.includes('blinded')&&sheet.dodgeActive(target))};
 }
 function attackRollCount(actor,flags,ability){
  if(flags.advantage===flags.disadvantage)return 1;
  return flags.advantage&&['dex','int','wis','cha'].includes(ability)&&hasFeat(actor,'elven-accuracy')?3:2;
 }
 function rollHitDice(count,advantage,roll,chooseElven){
  if(count===3&&typeof chooseElven==='function'){
   const dice=[roll(20),roll(20)];
   const choice=chooseElven(Object.freeze([...dice]));
   if(choice!==0&&choice!==1)return {dice,roll:Math.max(...dice),elvenIndex:null};
   dice.push(roll(20));
   return {dice,roll:Math.max(dice[1-choice],dice[2]),elvenIndex:choice};
  }
  const dice=Array.from({length:count},()=>roll(20));
  return {dice,roll:dice.length===1?dice[0]:advantage?Math.max(...dice):Math.min(...dice)};
 }
 const luckyKey='feat:lucky';
 const luckyRemaining=p=>hasFeat(p,'lucky')?(capacities?.balances(p).find(x=>x.key===luckyKey)?.remaining||0):0;
 const racialLucky=p=>p?.features?.race?.traits?.includes('lucky')===true&&!p.bountifulLock;
 const selectedD20=(dice,advantage)=>dice.length===1?dice[0]:advantage?Math.max(...dice):Math.min(...dice);
 const effectiveDice=r=>Number.isInteger(r.elvenIndex)?[r.dice[1-r.elvenIndex],r.dice[2]]:[...r.dice];
 function usedLuck(p){p.features=capacities.spend(p,luckyKey).features;}
 function rerollOne(r,advantage,random){
  const pool=effectiveDice(r),active=pool.indexOf(1);
  if(active<0||r.oneRerolled)return r;
  const index=Number.isInteger(r.elvenIndex)?(active===0?1-r.elvenIndex:2):active;
  const dice=[...r.dice],from=[...dice];dice[index]=rollDie(20,random);
  const replacement={...r,dice};
  return {...replacement,roll:selectedD20(effectiveDice(replacement),advantage),oneRerolled:{index,from}};
 }
 function ownFortune(actor,r,{advantage=false,choose,kind='ataque',random=Math.random,commit=true}={}){
  if(typeof choose!=='function')return r;
  let result=r;
  if(racialLucky(actor)&&!r.oneRerolled&&effectiveDice(r).includes(1)&&
   choose({phase:'race',kind,dice:effectiveDice(r)})===true)result=rerollOne(r,advantage,random);
  if(!luckyRemaining(actor))return result;
  const dice=effectiveDice(result),base=result.roll;
  if(choose({phase:'offer',kind,dice,original:base})!==true)return result;
  const extra=rollDie(20,random),pool=[...dice,extra],pickChosen=choose({phase:'pick',kind,dice:pool,original:base});
  const pick=integer(pickChosen,0,pool.length-1)?pickChosen:dice.indexOf(base);
  if(commit)usedLuck(actor);
  return {...result,roll:pool[pick],lucky:{extra,pick,original:base}};
 }
 function incomingFortune(target,r,{choose,random=Math.random}={}){
  if(typeof choose!=='function'||!target.hp||!luckyRemaining(target)||
   choose({phase:'offer',kind:'ataque recibido',dice:[r.roll],original:r.roll})!==true)return r;
  const extra=rollDie(20,random),pick=choose({phase:'pick',kind:'ataque recibido',dice:[r.roll,extra],original:r.roll})===1?1:0;
  usedLuck(target);
  return {...r,roll:r.lucky?r.lucky.original:pick===1?extra:r.roll,
   incomingLucky:{extra,pick,original:r.roll,cancelled:!!r.lucky}};
 }
 function tryBountiful(s,id,r,{advantage=false,visible=false,choose,now,random=Math.random,kind='tirada de aliado'}={}){
  const p=s.player,actor=s.actors[id];
  if(!actor?.hp||actor.mapParticipant?.relation!=='ally'||visible!==true||!hasFeat(p,'bountiful-luck')||
   !reactionAvailable(s,'player',{now,exploration:true})||
   r.oneRerolled||!effectiveDice(r).includes(1)||choose?.({phase:'ally',kind,id,dice:effectiveDice(r)})!==true)return r;
  const result=rerollOne(r,advantage,random);p.bountifulLock=markTimed(s,'player',now);
  markReaction(s,'player',now);
  return {...result,bountiful:true};
 }
 function rollAttack(actor,target,{random=Math.random,ability,chooseElven,chooseLuck,allyFortune,...flags}={}){
  const resolved=attackRollFlags(actor,target,{...flags,ability}),count=attackRollCount(actor,resolved,ability);
  const r=rollHitDice(count,resolved.advantage,sides=>rollDie(sides,random),chooseElven);
  const result=ownFortune(actor,allyFortune?.(r,resolved.advantage)||r,{advantage:resolved.advantage,choose:chooseLuck,random});
  effects?.consumeD20Edge(actor);const guided=effects?.consumeAttack(target),targeted=effects?.consumeTargetedAdvantage(actor,target);if(guided||targeted)result.guided=true;
  if(effects?.consumeAttackPenalty(actor,flags.attackKind))result.disrupted=true;
  return result;
 }
 function activeMeleeWeapon(actor){
  const w=actor?.attacks?.find(a=>a.id===actor.activeAttackId);
  return w&&(!arms||arms.canUse(actor,w))&&w.id!=='unarmed'&&!w.spellAttack&&w.natural!==true&&w.ranged!==true&&!w.longRangeFt&&w.rangeFt>0&&w.rangeFt<=10?w:null;
 }
 function canPowerAttack(actor){
  const weapon=activeMeleeWeapon(actor);
  return hasFeat(actor,'great-weapon-master')&&weapon?.heavy===true&&weapon.proficient===true;
 }
 function isGreatWeaponBonus(mode){return mode==='great-weapon-bonus'||mode==='great-weapon-bonus-power';}
 const isHandBonus=mode=>mode==='two-weapon'||mode==='hand-crossbow-bonus'||mode==='throw-offhand';
 function handBonusWeapon(actor,state,mode){
  return bonusActionAvailable(state,'player')?arms?.bonusWeapon(actor,state.creatureTurns,mode):null;
 }
 function canOrcFury(actor,profile){
  const w=actor?.attacks?.find(w=>w.id===profile?.id);
  return !!w&&!w.spellAttack&&w.id!=='unarmed'&&!w.natural&&hasFeat(actor,'orcish-fury')&&
   !!capacities?.balances(actor).find(x=>x.key==='feat:orcish-fury')?.remaining;
 }
 function canOrcReply(s){
  return !!s&&s.orcishReply===s.revision&&hasFeat(s.player,'orcish-fury')&&reactionAvailable(s,'player');
 }
 function chargerReady(actor,s){
  return hasFeat(actor,'charger')&&s?.creatureTurns?.dashAction===true&&bonusActionAvailable(s,'player');
 }
 const chargeRun=s=>(s?.creatureTurns?.tacticalMovement?.straight||0)>=10-1e-6;
 function isBonusWeaponAttack(mode){return mode==='polearm-butt'||mode==='charger-hit'||isGreatWeaponBonus(mode)||isHandBonus(mode);}
 function canGreatWeaponFollowup(actor,state){
  return !!activeMeleeWeapon(actor)&&hasFeat(actor,'great-weapon-master')&&
   bonusActionAvailable(state,'player')&&state.creatureTurns.greatWeaponFollowup===true;
 }
 function grantsGreatWeaponFollowup(actor,state,result){
  return hasFeat(actor,'great-weapon-master')&&!!activeMeleeWeapon(actor)&&
   bonusActionAvailable(state,'player')&&result?.hit===true&&(result.critical===true||result.defeated===true);
 }
 function polearmBonusWeapon(actor){
  if(!hasFeat(actor,'polearm-master'))return null;
  const w=actor.attacks?.find(a=>a.id===actor.activeAttackId);
  if(!w||arms&&!arms.canUse(actor,w)||w.ranged===true||w.natural===true||!['glaive','halberd','quarterstaff','spear'].includes(w.id))return null;
  return w.id;
 }
 function damageTurnKey(state,now){const t=state.creatureTurns;return t?'t:'+t.round+':'+t.at+':'+t.order[t.at]:'e:'+Math.floor((now??state.lastPlayerMinute??0)*10+1e-7);}
 function elementalBaneDamage(target,events,key,random=Math.random,properties={}){const bane=target.warlockEffects?.['xge-perdicion-elemental']?.elementalBane;if(!bane||!key||bane.lastTurn===key||!events.some(e=>e.type===bane.type&&(e.applied??e.amount??0)>0))return null;bane.lastTurn=key;const raw=rollDamage(2,6,0,{random}),applied=mitigateDamage(target,raw,bane.type,{...properties,magical:true,spell:true,attack:false});return {type:bane.type,rolled:raw,applied,healing:0,magical:true,sourceSpell:'xge-perdicion-elemental'};}
 function turnChoiceAllowed(state,id,kind){const t=state?.creatureTurns,a=id==='player'?state?.player:state?.actors?.[id];if(!t?.active||t.order[t.at]!==id||!Object.values(a?.warlockEffects||{}).some(e=>e.singleTurnChoice&&(e.choiceRound===null||t.round>=e.choiceRound)))return true;const moved=id==='player'?Object.entries(t.tacticalMovement||{}).some(([k,v])=>['feet','crawlFeet','climbFeet','swimFeet','escapeFeet','standFeet'].includes(k)&&v>0):(t.practiceMovedFt||0)>0;return kind==='action'?!t.bonusActionsUsed?.includes(id)&&!moved:kind==='bonus'?!t.actionsUsed?.includes(id)&&!moved:!t.actionsUsed?.includes(id)&&!t.bonusActionsUsed?.includes(id);}
 function bonusActionAvailable(state,id,{exitShell=false}={}){
  const t=state?.creatureTurns,actor=id==='player'?state?.player:state?.actors?.[id];
  return !!t?.active&&t.order[t.at]===id&&turnChoiceAllowed(state,id,'bonus')&&(!actor?.shellDefense||exitShell)&&!t.surprised?.includes(id)&&!t.bonusActionsUsed?.includes(id)&&!(hasWarlockEffect(actor,'slow')&&t.actionsUsed?.includes(id))&&actor?.hp>0&&
   !['incapacitated','paralyzed','stunned','unconscious','petrified'].some(c=>actor.conditions?.includes(c));
 }
 function canPolearmFollowup(actor,state){
  const weapon=polearmBonusWeapon(actor),t=state?.creatureTurns;
  return !!weapon&&bonusActionAvailable(state,'player')&&t.actionsUsed?.includes('player')===true&&t.polearmPrimary===weapon;
 }
 function canSharpshoot(actor){
  const weapon=actor?.attacks?.find(w=>w.id===actor.activeAttackId);
  return hasFeat(actor,'sharpshooter')&&sheet.rangedWeapon(weapon)&&weapon.proficient===true;
 }
 function ignoresCover(actor,{ranged=false,spell=false}={}){
  return ranged&&(spell?hasFeat(actor,'spell-sniper'):hasFeat(actor,'sharpshooter'));
 }
 const coverBonus=(cover,ignored=false)=>!ignored&&(cover==='half'||cover==='three-quarters')?(cover==='half'?2:5):0;
 function attackProfile(actor,options={}){
  const base=baseAttackProfile(actor,options);return {...base,ignoresCover:ignoresCover(actor,{ranged:base.ranged})};
 }
 function baseAttackProfile(actor,{attackMode,state}={}){
  if(actor?.activeAttackId==='dragon-claws'&&!sheet.dragonClawsExtended(actor))throw Error('DND_ATTACK_INVALID');
  if(attackMode==='martial-prepared'){
   const prep=actor?.martialPrepared,w=actor?.attacks?.find(x=>x.id===actor.activeAttackId);
   if(!prep||!w||!sheet.valid(actor))throw Error('DND_MANEUVER');
   if(prep.id==='quick-toss'){
    const range=arms?.throwRange(w);
    if(!range||!bonusActionAvailable(state,'player')||arms.canUse(actor,w)===false)throw Error('DND_MANEUVER');
    const shot=sheet.attack(actor);
    return {...shot,ranged:true,rangeFt:range[0],longRangeFt:range[1],damageBonus:shot.damageBonus+(hasStyle(actor,'thrown-weapon-fighting')?2:0)};
   }
   if(!['lunging-attack','brace','riposte'].includes(prep.id)||sheet.rangedAttack(w)||w.natural||w.id==='unarmed')throw Error('DND_MANEUVER');
   const melee=sheet.attack(actor);
   return {...melee,rangeFt:melee.rangeFt+(prep.id==='lunging-attack'?5:0)};
  }
  if(attackMode==='charger-hit'){
   const w=actor.attacks?.find(x=>x.id===actor.activeAttackId);
   if(!sheet.valid(actor)||!chargerReady(actor,state)||!w||sheet.rangedAttack(w)||w.rangeFt>10||
    arms?.canUse(actor,w)===false)throw Error('DND_CHARGER');
   const base=sheet.attack(actor);
   return chargeRun(state)?{...base,damageBonus:base.damageBonus+5}:base;
  }
  if(attackMode==='orcish-reaction'){
   if(!sheet.valid(actor)||!canOrcReply(state))throw Error('DND_REACTION_UNAVAILABLE');
   const w=actor.attacks.find(w=>w.id===actor.activeAttackId);
   if(!w||w.natural||w.id==='unarmed'||arms?.fireAllowed(actor,w)===false)throw Error('DND_REACTION_UNAVAILABLE');
   return sheet.attack(actor);
  }
  if(attackMode==='throw-weapon'){
   const w=actor.attacks?.find(a=>a.id===actor.activeAttackId),range=arms?.throwRange(w);
   if(!sheet.valid(actor)||!arms?.managed(actor)||!range||!arms.canUse(actor,w))throw Error('DND_THROW_UNAVAILABLE');
   const profile=sheet.attack(actor);
   return {...profile,ranged:true,damageBonus:profile.damageBonus+(hasStyle(actor,'thrown-weapon-fighting')?2:0),rangeFt:range[0],longRangeFt:range[1]};
  }
  if(isHandBonus(attackMode)){
   const weapon=handBonusWeapon(actor,state,attackMode);
   if(!sheet.valid(actor)||!weapon)throw Error('DND_BONUS_ACTION_UNAVAILABLE');
   const profile=sheet.attack(actor,weapon.id,{offHand:attackMode!=='hand-crossbow-bonus'});
   const range=attackMode==='throw-offhand'?arms.throwRange(weapon):null;
   return range?{...profile,ranged:true,damageBonus:profile.damageBonus+(hasStyle(actor,'thrown-weapon-fighting')?2:0),rangeFt:range[0],longRangeFt:range[1]}:profile;
  }
  if(attackMode==='polearm-butt'){
   if(!sheet.valid(actor)||!canPolearmFollowup(actor,state))throw Error('DND_BONUS_ACTION_UNAVAILABLE');
   const profile=sheet.attack(actor);
   return {...profile,damageCount:1,damageDie:4,damageType:'bludgeoning',
    range:sheet.damageRange({damageCount:1,damageDie:4,damageBonus:profile.damageBonus})};
  }
  if(isGreatWeaponBonus(attackMode)){
   if(!sheet.valid(actor)||!canGreatWeaponFollowup(actor,state))throw Error('DND_BONUS_ACTION_UNAVAILABLE');
   if(attackMode==='great-weapon-bonus')return sheet.attack(actor);
  }
  if(attackMode==='sharpshooter'){
   if(!sheet.valid(actor)||!canSharpshoot(actor))throw Error('DND_ATTACK_MODE_UNAVAILABLE');
   const profile=sheet.attack(actor);
   return {...profile,attackBonus:profile.attackBonus-5,damageBonus:profile.damageBonus+10};
  }
  if(attackMode!==undefined){
   if(!['great-weapon-master','great-weapon-bonus-power'].includes(attackMode)||!canPowerAttack(actor)||!sheet.valid(actor))throw Error('DND_ATTACK_MODE_UNAVAILABLE');
   const profile=sheet.attack(actor);
   return {...profile,attackBonus:profile.attackBonus-5,damageBonus:profile.damageBonus+10};
  }
  if(sheet.valid(actor))return sheet.attack(actor);
  if(validCombatant(actor))return {hitDie:20,attackBonus:actor.attackBonus,damageBonus:actor.damageBonus,
   damageDie:actor.damageDie,damageCount:actor.damageCount,damageType:actor.damageType};
  throw Error('DND_ACTOR_INVALID');
 }
 function weaponSpellDice(actor,profile){const W=typeof module==='object'&&module.exports?require('./fh-dnd-weapon-spells.js'):globalThis.FHDndWeaponSpells;return W?.extraDice(actor,profile)||[];}
 function armorClass(target){
  if(sheet.valid(target)||validCombatant(target)||validTrainingTarget(target))return sheet.effectiveArmorClass(target);
  throw Error('DND_TARGET_INVALID');
 }
 // Pure HP pool accounting. The caller remains the only writer of the character.
 function absorbDamage(target,amount){
  const temporaryHp=target?.temporaryHp??0;
  if(!integer(target?.hp,0,100000)||!integer(target?.maxHp,1,100000)||target.hp>target.maxHp||!integer(temporaryHp,0,100000))throw Error('DND_HP_INVALID');
  if(!Number.isSafeInteger(amount)||amount<0)throw Error('DND_DAMAGE_INVALID');
  const absorbed=Math.min(temporaryHp,amount),hpDamage=Math.min(target.hp,amount-absorbed);
  return Object.freeze({hp:target.hp-hpDamage,temporaryHp:temporaryHp-absorbed,absorbed,hpDamage});
 }
 function spendHitDie(target,{random=Math.random,dwarvenFortitude=false,maximizeHealingDice=false}={}){
  if(!sheet.valid(target)||target.classId==='unassigned'||target.hp===0||target.hp===target.maxHp||!target.hitDice.available||traits?.mayHeal(target)===false)
   throw Error('DND_HIT_DIE_UNAVAILABLE');
  const roll=maximizeHealingDice===true||effects?.statusFlag(target,'maximizeHealing')?target.hitDice.sides:rollDie(target.hitDice.sides,random),mod=rules.modifier(target.abilities.con);
  const minimum=Math.max(dwarvenFortitude&&hasFeat(target,'dwarven-fortitude')?1:0,hasFeat(target,'durable')?Math.max(2,2*mod):0);
  const total=Math.max(minimum,roll+mod),healed=Math.min(total,target.maxHp-target.hp);
  const player={...target,hp:target.hp+healed,hitDice:{...target.hitDice,available:target.hitDice.available-1}};
  return {player,roll,mod,minimum,healed};
 }
 function longRestVitals(target){
  if(!sheet.valid(target)||target.classId==='unassigned'||target.hp===0)throw Error('DND_REST_UNAVAILABLE');
  if(target.nightmareRest){const next=JSON.parse(JSON.stringify(target));delete next.nightmareRest;return next;}
  const dice=target.hitDice,count=Math.max(1,Math.floor(dice.total/2));
  const next=JSON.parse(JSON.stringify(target));delete next.divinationUses;if(next.wishFatigue)next.wishFatigue.spellDamage=false;effects?.removeStatus(next,'contact-other-plane');if(next.revivalPenalty>0){next.revivalPenalty--;if(!next.revivalPenalty)delete next.revivalPenalty;}delete next.resurrectionExhausted;
  return {...next,temporaryHp:0,hp:traits?.mayHeal(next)===false?next.hp:next.maxHp,
   hitDice:{...dice,available:Math.min(dice.total,dice.available+count)}};
 }
 function mitigateDamage(target,raw,type,{magical=false,silvered=false,adamantine=false,spell=false,attack=false,good=false,ignoreResistance=false,trap=false,allResistance=false}={}){
  if(!integer(raw,0,1000000)||!damageTypes.includes(type))throw Error('DND_DAMAGE_INVALID');
  const conditional=(list)=>list.some(rule=>{
   if(rule==='damage from spells')return spell;
   if(rule==='piercing from magic weapons wielded by good creatures')return type==='piercing'&&magical&&good&&!spell;
   if(!rule.includes(type)||!rule.includes('nonmagical')||magical)return false;
   if(rule.includes('silvered')&&silvered||rule.includes('adamantine')&&adamantine)return false;
   return ['bludgeoning','piercing','slashing'].includes(type);
  });
  let amount=raw;const f=target.features||{},armorId=f.creation?.input?.armorId;
  if(attack===true&&!spell&&!magical&&['bludgeoning','piercing','slashing'].includes(type)&&f.feats?.some(x=>x.id==='heavy-armor-master')&&rules.armor[armorId]?.type==='heavy')amount=Math.max(0,amount-3);
  if(effects?.statusFlag(target,'allDamageImmunity')||effects?.immunity(target,type)||(target.immunities||[]).includes(type)||conditional(target.conditionalDefenses?.immunities||[]))return 0;
  if(!ignoreResistance&&!effects?.resistanceSuppressed(target,type)&&(allResistance||effects?.resistance(target,type,{magical:magical||spell,attack:attack&&!spell})||attack&&!spell&&effects?.has(target,'weapon-resistance')&&['bludgeoning','piercing','slashing'].includes(type)||type==='fire'&&submerged(target)||trap&&hasFeat(target,'dungeon-delver')||[...target.resistances||[],...f.race?.resistances||[]].includes(type)||conditional(target.conditionalDefenses?.resistances||[])))amount=Math.floor(amount/2);
  if(effects?.statusFlag(target,'vulnerableAll')||(target.vulnerabilities||[]).includes(type)||type==='fire'&&target.tombOfLevistus)amount*=2;return amount;
 }
 function savingThrow(target,ability,dc,{magical=false,sunlight=false,advantage=false,disadvantage=false,legendaryResistance=false,chooseLegendary=null,preventsPoisoned=false,conditions=[],concentration=false,bonusModifier=0,random=Math.random,chooseLuck,allyFortune}={}){
  if(!sheet.ABILITIES.includes(ability)||!integer(dc,1,1000000)||!integer(bonusModifier,-15,10)||typeof legendaryResistance!=='boolean'||!sheet.valid(target)&&!validCombatant(target))throw Error('DND_SAVE_INVALID');
  if(['str','dex'].includes(ability)&&target.conditions?.some(c=>['paralyzed','stunned','unconscious','petrified'].includes(c)))
   return {dice:[],roll:null,bonus:0,dc,success:false,automatic:true};
  const flags=traits?.saveFlags(target,{magical,sunlight})||{},adv=advantage||effects?.d20Edge(target)||Object.values(target.warlockEffects||{}).some(e=>e.conditionSaveAdvantage?.some(c=>conditions.includes(c)))||magical&&effects?.statusFlag(target,'magicalSaveAdvantage')||effects?.statusFlag(target,'allD20Advantage')||preventsPoisoned&&effects?.statusFlag(target,'poisonSaveAdvantage')||effects?.saveAdvantage(target,ability)||!!target.shellDefense&&['str','con'].includes(ability)||flags.advantage||sheet.infernalPoisonSave(target,preventsPoisoned)||ability==='dex'&&sheet.dodgeActive(target),dis=disadvantage||target.resurrectionExhausted===true||effects?.saveDisadvantage(target,ability)||!!target.shellDefense&&ability==='dex'||flags.disadvantage||ability==='dex'&&sheet.restrained(target)||target.warlockEffects?.['bestow-curse']?.mode==='ability'&&target.warlockEffects['bestow-curse'].ability===ability,dice=[rollDie(20,random)];if(!!adv!==!!dis)dice.push(rollDie(20,random));
  const raw={dice,roll:selectedD20(dice,adv)};
  const fortune=ownFortune(target,allyFortune?.(raw,adv)||raw,{advantage:adv,choose:chooseLuck,random,kind:'salvación'});
  const roll=fortune.roll,bane=-(effects?.rollModifier(target,sides=>rollDie(sides,random),concentration?'concentration':'save')??0)||0,spellPenalty=effects?.consumeSavePenalty(target,sides=>rollDie(sides,random))||0,
   bonus=bonusModifier+(sheet.valid(target)?sheet.bonus(target,'save',ability):target.saveBonuses?.[ability]??rules.modifier(target.abilities[ability]))-bane-spellPenalty-(ability==='dex'&&hasWarlockEffect(target,'slow')?2:0);
  effects?.consumeD20Edge(target);let success=roll+bonus>=dc,legendaryUsed=false;
  if(!success&&(legendaryResistance||traits?.remaining(target,'legendary-resistance')>0&&typeof chooseLegendary==='function'&&chooseLegendary({roll,total:roll+bonus,dc,remaining:traits.remaining(target,'legendary-resistance')})===true)){if(!traits?.get(target,'legendary-resistance'))throw Error('DND_TRAIT_INVALID');traits.use(target,'legendary-resistance');success=true;legendaryUsed=true;}
  return {dice:fortune.dice,roll,bonus,dc,success,legendaryUsed,...(bane?{bane}:{}),...(spellPenalty?{spellPenalty}:{}),...(fortune.lucky?{lucky:fortune.lucky}:{}),...(fortune.bountiful?{bountiful:true}:{}),...(fortune.oneRerolled?{oneRerolled:fortune.oneRerolled}:{})};
 }
 const tombKey='invocation:tomb-of-levistus';
 function endTomb(actor){
  if(!actor?.tombOfLevistus)return false;
  if(actor.tombOfLevistus.ownsPool)actor.temporaryHp=0;
  if(!actor.tombOfLevistus.hadIncapacitated)actor.conditions=actor.conditions.filter(c=>c!=='incapacitated');
  delete actor.tombOfLevistus;return true;
 }
 function expireTomb(actor,now){
  return Number.isFinite(actor?.tombOfLevistus?.endMinute)&&Number.isFinite(now)&&now+1e-6>=actor.tombOfLevistus.endMinute&&endTomb(actor);
 }
 function awakenChainVenom(actor){
  if(!actor?.chainVenom?.ownsSleep)return false;
  actor.chainVenom.ownsSleep=false;
  if(actor.hp>0&&!actor.forcedSleep?.ownsSleep)actor.conditions=(actor.conditions||[]).filter(c=>c!=='unconscious');
  return true;
 }
 function endChainVenom(actor){
  if(!actor?.chainVenom)return false;
  awakenChainVenom(actor);
  if(actor.chainVenom.ownsPoison)actor.conditions=(actor.conditions||[]).filter(c=>c!=='poisoned');
  delete actor.chainVenom;
  return true;
 }
 function aspectOfMoon(actor){
  return actor?.classId==='warlock'&&actor.level>=3&&actor.features?.class?.choices?.pact==='tome'&&
   (actor.features?.class?.choices?.invocations?.includes('aspect-of-the-moon')||
    actor.features?.feats?.some(f=>f.invocation==='aspect-of-the-moon'))===true;
 }
 function endForcedSleep(actor){
  if(!actor?.forcedSleep)return false;
  const {ownsSleep}=actor.forcedSleep;delete actor.forcedSleep;
  if(ownsSleep&&actor.hp>0&&!actor.chainVenom?.ownsSleep)
   actor.conditions=(actor.conditions||[]).filter(c=>c!=='unconscious');
  return true;
 }
 function forcedSleep(actor,{now,duration}={}){
  if(!actor?.hp||!Number.isFinite(now)||!Number.isFinite(duration)||duration<=0||duration>1440)throw Error('DND_FORCED_SLEEP');
  if(aspectOfMoon(actor)||actor.conditionImmunities?.includes('unconscious'))return false;
  const prior=actor.forcedSleep;
  actor.forcedSleep={expires:Math.max(now+duration,prior?.expires??now),ownsSleep:prior?.ownsSleep??!actor.conditions?.includes('unconscious')};
  actor.conditions=[...new Set([...(actor.conditions||[]),'unconscious'])];return true;
 }
 function applyChainVenom(actor,{expires,dc,sleep,repeat}){
  if(!actor?.hp||!Number.isFinite(expires)||actor.conditionImmunities?.includes('poisoned'))return false;
  const prior=actor.chainVenom,poison=actor.conditions?.includes('poisoned'),asleep=actor.conditions?.includes('unconscious');
  const canSleep=sleep===true&&!actor.conditionImmunities?.includes('unconscious')&&
   !aspectOfMoon(actor);
  actor.chainVenom={expires:Math.max(expires,prior?.expires??expires),dc,repeat:repeat===true,ownsPoison:prior?.ownsPoison||!poison,
   ownsSleep:prior?.ownsSleep||canSleep&&!asleep};
  actor.conditions=[...new Set([...(actor.conditions||[]),'poisoned',...(canSleep?['unconscious']:[])])];
  return true;
 }
 function saveProtector(state,id,targetBefore,targetAfter,damage){
  const p=state.player,k='invocation:gift-of-the-protectors';
  if(targetBefore?.hp<=0||targetAfter?.hp!==0||!Number.isFinite(damage)||damage<=0||
   damage-(targetBefore.temporaryHp||0)-targetBefore.hp>=targetBefore.maxHp||targetAfter.creatureTraitState?.dead||
   !p.protectorsPage?.ids?.includes(id)||!capacities?.balances(p).some(x=>x.key===k&&x.remaining>0))return false;
  const spent=capacities.spend(p,k);
  p.features=spent.features;if(id==='player')targetAfter.features=spent.features;
  targetAfter.hp=1;
  if(!targetBefore.conditions?.includes('unconscious'))targetAfter.conditions=(targetAfter.conditions||[]).filter(c=>c!=='unconscious');
  state.lastProtectorSave={id,damage};
  return true;
 }
 function resolveTurnDamage(state,id,packets,{chooseTomb,chooseFamiliarResistance,now,...opts}={}){
  const recipient=id==='player'?state.player:state.actors[id];if(opts.sourceActor&&(opts.effectPlane??opts.sourceActor.scenePlane??'material')!==(recipient?.scenePlane??'material')&&opts.crossPlane!==true)return resolveDamage(recipient,[],opts);
  const timeActions=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions;timeActions?.breakTimeStop?.(state,id);
  const a=id==='player'?state.player:state.actors[id],t=state.creatureTurns;
  expireTomb(a,now);
  const at=t?.order?.indexOf(id)??-1;
  const ready=reactionAvailable(state,id,{now,exploration:true})&&!a.tombOfLevistus&&
   capacities?.balances(a).some(x=>x.key===tombKey&&x.remaining>0)&&typeof chooseTomb==='function';
  const duration=t?{endRound:t.round+(t.at>=at?1:0)}:{endMinute:now+.2};
  const playerReady=reactionAvailable(state,'player');
  const canFavor=playerReady&&investedFamiliar(state,id)&&typeof chooseFamiliarResistance==='function';
  const turnKey=damageTurnKey(state,now);
  const result=resolveDamage(a,packets,{...opts,damageTurnKey:turnKey,sourceIds:effects?.damageSources(state,opts.sourceActor)||[],...(ready?{tombOffer:{choose:chooseTomb,...duration}}:{}),
   ...(canFavor?{familiarOffer:damage=>chooseFamiliarResistance({id,damage})}:{})});
  if(saveProtector(state,id,a,result.target,result.damage)){
   result.survival={id:'gift-of-the-protectors',success:true};
   result.hpDamage=Math.max(0,a.hp-1);
  }
  if(result.tomb){
   if(t)markReaction(state,id,now);
   else if(Number.isFinite(now))result.target.reactionUntil=now+.1;
  }
  if(result.familiarProtected)markReaction(state,'player',now);
  return result;
 }
 function setCloakOfFlies(state,enable){
  const p=state.player,t=state.creatureTurns,key='invocation:cloak-of-flies';
  if(!validState(state)||typeof enable!=='boolean'||!!p.cloakOfFlies===enable||p.hp<=0||
   p.conditions?.some(c=>['incapacitated','unconscious','paralyzed','stunned','petrified'].includes(c))||
   t&&!bonusActionAvailable(state,'player')||enable&&!capacities?.balances(p).some(x=>x.key===key&&x.remaining))throw Error('DND_CLOAK_FLIES');
  const n=JSON.parse(JSON.stringify(state));
  if(enable){n.player.features=capacities.spend(n.player,key).features;n.player.cloakOfFlies=true;}else delete n.player.cloakOfFlies;
  if(t)n.creatureTurns.bonusActionsUsed=[...(n.creatureTurns.bonusActionsUsed||[]),'player'];
  delete n.player.warlockShroud;n.revision++;n.actionSequence++;
  return n;
 }
 // One typed damage pipeline for encounter attacks, spells and explicit DM damage.
 function resolveDamage(target,packets,{critical=false,holyWater=false,sourceActor=null,random=Math.random,chooseEndurance,chooseLuck,tombOffer,familiarOffer,sourceIds=[],minimumHp=0,...properties}={}){
  if(!validCombatant(target)&&!sheet.valid(target)||!Array.isArray(packets)||packets.length>100||!packets.every(p=>damageTypes.includes(p.type)&&integer(p.amount,0,1000000)))throw Error('DND_DAMAGE_INVALID');
  if(sourceActor&&(properties.effectPlane??sourceActor.scenePlane??'material')!==(target.scenePlane??'material')&&properties.crossPlane!==true)packets=[];
  const next=JSON.parse(JSON.stringify(target)),types=[],damageBreakdown=[];let damage=0,healing=0;
  for(const packet of packets){
   const event={type:packet.type,rolled:packet.amount,applied:0,healing:0,magical:properties.magical===true||packet.magical===true};
   if(!packet.unmitigated&&traits?.absorption(next,packet.type)){if(traits.mayHeal(next)){event.healing=Math.min(packet.amount,next.maxHp-next.hp);next.hp+=event.healing;healing+=event.healing;}}
   else {const ignoreResistance=packet.ignoreResistance===true||(packet.rolledDice===true&&packet.type==='poison'&&hasFeat(sourceActor,'poisoner'));
    const options={...properties,magical:event.magical,ignoreResistance};
    event.applied=packet.unmitigated?packet.amount:mitigateDamage(next,packet.amount,packet.type,options);
    if(familiarOffer&&!packet.unmitigated)event.familiarApplied=mitigateDamage(next,packet.amount,packet.type,{...options,allResistance:true});
    damage+=event.applied;}
   damageBreakdown.push(event);
  }
  const elemental=elementalBaneDamage(next,damageBreakdown,properties.damageTurnKey,random,properties);if(elemental){damage+=elemental.applied;if(familiarOffer)elemental.familiarApplied=mitigateDamage(next,elemental.rolled,elemental.type,{...properties,magical:true,spell:true,attack:false,allResistance:true});damageBreakdown.push(elemental);}
  const reduce=familiarOffer&&damage>damageBreakdown.reduce((sum,x)=>sum+(x.familiarApplied??x.applied),0);
  const familiarProtected=reduce&&familiarOffer(damage)===true;
  damage=0;
  for(const event of damageBreakdown){
   if(familiarProtected&&Object.hasOwn(event,'familiarApplied'))event.applied=event.familiarApplied;
   delete event.familiarApplied;if(event.applied>0)types.push(event.type);damage+=event.applied;
  }
  const pad=10*next.level;
  const tomb=damage>0&&tombOffer?.choose?.({damage,temporaryHp:pad,current:next.temporaryHp})===true;
  if(tomb){
   next.features=capacities.spend(next,tombKey).features;
   next.tombOfLevistus={...(Number.isFinite(tombOffer.endMinute)?{endMinute:tombOffer.endMinute}:{endRound:tombOffer.endRound}),ownsPool:true,hadIncapacitated:next.conditions?.includes('incapacitated')===true};
   next.temporaryHp=pad;
   // La antigua reserva no se junta con el hielo ni conserva su temporizador.
   if(next.invocationEffects?.['false-life'])delete next.invocationEffects['false-life'];
  }
  if(minimumHp>0&&next.hp>0){let remaining=Math.min(damage,Math.max(0,next.hp-minimumHp)+(next.temporaryHp||0));damage=remaining;for(const event of damageBreakdown){event.applied=Math.min(event.applied,remaining);remaining-=event.applied;}}
  const pools=absorbDamage(next,damage);next.hp=pools.hp;next.temporaryHp=pools.temporaryHp;
  if(damage>0)awakenChainVenom(next);
  if(tomb){
   next.conditions=[...new Set([...(next.conditions||[]),'incapacitated'])];
   if(next.spellcasting)next.spellcasting.concentration=null;
   delete next.cloakOfFlies;delete next.warlockShroud;delete next.dodging;
  }
  if(effects.formEntry(next)&&next.hp===0)effects.formEntry(next).overflow=Math.max(0,damage-pools.absorbed-target.hp);
  const wardUsed=damage>0&&target.hp>0&&next.hp===0&&effects?.consumeStatusFlag(next,'preventDeath');
  if(wardUsed)next.hp=1;
  let survival=wardUsed?{id:'death-ward',success:true}:traits?.afterDamage(next,target,{amount:damage,types,critical,holyWater},sides=>rollDie(sides,random))||null;
  if(damage&&target.hp>0&&next.hp===0&&damage-pools.absorbed-target.hp<target.maxHp&&sheet.valid(next)&&
   capacities?.balances(next).some(x=>x.key==='race:relentless-endurance'&&x.remaining>0)&&chooseEndurance?.()===true){
   const spent=capacities.spend(next,'race:relentless-endurance');
   next.features=spent.features;next.hp=1;survival={id:'relentless-endurance',success:true};
  }
  const fearSave=afterFearDamage(next,damage,random);
  const statusChanged=afterStatusDamage(next,damage,random,sourceIds)||wardUsed===true;
  if(damage&&next.spellcasting?.concentration){
   // Dotes 2014: sólo en esta salvación provocada por daño, no en CON general.
   if(next.hp===0||!savingThrow(next,'con',Math.max(10,Math.floor(damage/2)),{
    concentration:true,advantage:hasFeat(next,'war-caster')||next.features?.feats?.some(f=>f.invocation==='eldritch-mind')||next.features?.class?.choices?.invocations?.includes('eldritch-mind'),
    disadvantage:hasFeat(sourceActor,'mage-slayer'),bonusModifier:sheet.bladesongActive(next)?Math.max(1,rules.modifier(next.abilities.int)):0,random,chooseLuck
   }).success)next.spellcasting.concentration=null;
  }
  return {target:next,damage,healing,damageBreakdown,...(familiarProtected?{familiarProtected:true}:{}),temporaryHpDamage:pools.absorbed,hpDamage:Math.max(0,target.hp-next.hp),survival,fearSave,statusChanged,...(tomb?{tomb:{absorbed:pools.absorbed,remaining:pools.temporaryHp,...(Number.isFinite(tombOffer.endMinute)?{endMinute:tombOffer.endMinute}:{endRound:tombOffer.endRound})}}:{})};
 }
 // Commit only fields produced by the resolver; saved actor metadata is never
 // assigned wholesale onto a live object (including user-controlled keys).
 function afterFearDamage(target,damage,random=Math.random){
  if(!target.dragonFear||!damage)return null;
  if(!target.hp){delete target.dragonFear;return null;}
  const save=savingThrow(target,'wis',target.dragonFear.dc,{random});
  if(save.success)delete target.dragonFear;
  return save;
 }
 function afterStatusDamage(target,damage,random=Math.random,sourceIds=[]){return effects?.onDamage(target,damage,e=>savingThrow(target,e.save,e.dc,{magical:true,advantage:e.saveOnDamageAdvantage!==false,random}).success,sourceIds)===true;}
 function copyDamageResult(target,result){const next=result.target;target.hp=next.hp;
  if(next.spellEffects)target.spellEffects=next.spellEffects;else delete target.spellEffects;
  if(result.statusChanged||JSON.stringify(target.warlockEffects)!==JSON.stringify(next.warlockEffects)){target.conditions=next.conditions;target.warlockEffects=next.warlockEffects;target.abilities=next.abilities;}
  if(result.tomb){
   target.conditions=next.conditions;target.tombOfLevistus=next.tombOfLevistus;target.features=next.features;
   if(Number.isFinite(next.reactionUntil))target.reactionUntil=next.reactionUntil;
   delete target.cloakOfFlies;delete target.warlockShroud;delete target.invocationEffects?.['false-life'];
  }
  if(target.chainVenom&&next.chainVenom){target.chainVenom=next.chainVenom;target.conditions=next.conditions;}
  if(next.dragonFear)target.dragonFear=next.dragonFear;else delete target.dragonFear;
  if(['relentless-endurance','gift-of-the-protectors'].includes(result.survival?.id)&&next.features||next.features?.capacityUses?.[luckyKey]!==target.features?.capacityUses?.[luckyKey])target.features=next.features;target.temporaryHp=next.temporaryHp;if(effects.formEntry(target)&&effects.formEntry(next))effects.formEntry(target).overflow=effects.formEntry(next).overflow;if(!sheet.dodgeEligible(target))delete target.dodging;if(next.creatureTraitState)target.creatureTraitState=next.creatureTraitState;if(next.spellcasting)target.spellcasting=next.spellcasting;return result;}
 // Dote de Tasha: consumibles de juego, separados de conjuros y de la munición general.
 const coinValues={pp:1000,gp:100,ep:50,sp:10,cp:1};
 function poisonBalance(state,now){
  const p=state.poisoner,coats=plain(p?.coats)?p.coats:{};
  return {doses:integer(p?.doses,0,100000)?p.doses:0,coats:Object.fromEntries(Object.entries(coats)
   .filter(([id,until])=>state.player.attacks.some(w=>w.id===id)&&Number.isFinite(until)&&until>now))};
 }
 function poisonable(w){return !!w&&w.id!=='unarmed'&&!w.natural;}
 function craftPoison(state,{confirmed=false,now}={}){
  if(!validState(state)||state.creatureTurns||state.player.hp<=0||!hasFeat(state.player,'poisoner')||
   !sheet.trainedTool(state.player,'poisoners')||!state.player.inventory||!confirmed||!Number.isFinite(now))throw Error('DND_POISON_SUPPLIES');
  const paid=spendCoins(state.player.inventory.coins,5000);
  if(!paid)throw Error('DND_POISON_GOLD');
  const n=JSON.parse(JSON.stringify(state)),count=rules.proficiency(n.player.level),balance=poisonBalance(n,now+60);
  if(balance.doses+count>100000)throw Error('DND_POISON_SUPPLIES');
  n.player.inventory.coins=paid;n.poisoner={...balance,doses:balance.doses+count};n.revision++;return {state:n,count};
 }
 function spendCoins(coins,cost){
  const paid={...coins};let missing=cost;
  if(!integer(cost,0,1000000)||!Object.keys(coinValues).every(unit=>integer(paid[unit],0,100000000)))return null;
  for(const [unit,value]of Object.entries(coinValues)){
   const used=Math.min(paid[unit],Math.floor(missing/value));paid[unit]-=used;missing-=used*value;
  }
  if(missing>0){
   const larger=Object.entries(coinValues).reverse().find(([unit,value])=>paid[unit]>0&&value>=missing);
   if(!larger)return null;
   paid[larger[0]]--;let change=larger[1]-missing;
   for(const [unit,value]of Object.entries(coinValues)){paid[unit]+=Math.floor(change/value);change%=value;}
  }
  return paid;
 }
 function coatPoison(state,now){
  const player=state.player,id=player.activeAttackId,b=poisonBalance(state,now);
  if(!validState(state)||!Number.isFinite(now)||!hasFeat(player,'poisoner')||player.hp<=0||!b.doses||
   !poisonable(player.attacks.find(w=>w.id===id))||Object.hasOwn(b.coats,id)||
   (state.creatureTurns&&!bonusActionAvailable(state,'player')))throw Error('DND_POISON_COAT');
  const n=JSON.parse(JSON.stringify(state));
  n.poisoner={doses:b.doses-1,coats:{...b.coats,[id]:now+1}};
  if(n.creatureTurns)n.creatureTurns.bonusActionsUsed=[...(n.creatureTurns.bonusActionsUsed||[]),'player'];
  n.revision++;return n;
 }
 function consumePoisonHit(state,target,{now,weaponId=state.player.activeAttackId,random=Math.random}={}){
  const p=state.player,id=weaponId;
  if(!Number.isFinite(now)||!hasFeat(p,'poisoner')||!Object.hasOwn(poisonBalance(state,now).coats,id))return null;
  delete state.poisoner.coats[id];
  if(!target?.hp)return {damage:0,skipped:true};
  const save=savingThrow(target,'con',14,{preventsPoisoned:true,random});
  if(save.success)return {damage:0,save};
  const rolled=rollDie(8,random)+rollDie(8,random);
  const effect=resolveDamage(target,[{type:'poison',amount:rolled,rolledDice:true}],{sourceActor:p,random});
  copyDamageResult(target,effect);
  const poisoned=target.hp>0&&!target.conditionImmunities?.includes('poisoned');
  if(poisoned){
   const t=state.creatureTurns;
   target.poisonerEffect=t?.active?{turnEnds:t.order[t.at]==='player'?2:1}:{until:now+.2};
  }
  return {damage:effect.damage,save,poisoned,immune:target.immunities?.includes('poison')===true};
 }
 function validRolls(values,number,sides){
  return Array.isArray(values)&&values.length===number&&values.every(n=>integer(n,1,sides));
 }
 const paralyzedCritical=(target,hit,distance=target?.attackDistance)=>hit===true&&target?.conditions?.includes('paralyzed')===true&&Number.isFinite(distance)&&distance<=5+1e-8;
 function attackDecoy(actor,target,{distanceFt=target?.attackDistance,canSee=true,now,face}={}){
  if(!Object.values(target?.warlockEffects||{}).some(e=>e.decoys?.remaining>0)||actor?.conditions?.includes('blinded')||canSee===false||target?.attackCannotSee===true)return null;
  const D=typeof module==='object'&&module.exports?require('./fh-dnd-content-2014.js'):globalThis.FHDndContent2014,senses=D?.monsters?.[actor?.bestiaryId]?.senses;
  if(Number.isFinite(distanceFt)&&(hasStyle(actor,'blind-fighting')&&distanceFt<=10+1e-8||effects?.truesightFt(actor)>0&&distanceFt<=effects.truesightFt(actor)+1e-8||['blindsight','truesight'].some(key=>{const range=parseInt(senses?.[key]);return range>0&&distanceFt<=range+1e-8;})))return null;
  return effects?.decoyPlan(target,face??20,now)??null;
 }
 function decoyResult(plan,roll,bonus){return effects?.decoyResult(plan,roll,bonus)??null;}
 function consumeDecoy(target,result){return effects?.consumeDecoy(target,result)===true;}
 function attackHits(profile,target,roll,actor,id){
  return target.attackCover!=='full'&&!waterWeapon(actor,profile,target.attackDistance).autoMiss&&(attackCritical(target,actor,id,roll)||rules.d20Success({roll,modifier:profile.attackBonus,dc:armorClass(target)+coverBonus(target.attackCover,profile.ignoresCover),attack:true,strictArmorClass:true}));
 }
 const piercerCritical=(actor,profile,critical)=>critical&&profile.damageType==='piercing'&&hasFeat(actor,'piercer');
 function canRerollPiercer(actor,profile,state,actorKey){
  const turns=state?.creatureTurns;
  return profile.damageType==='piercing'&&hasFeat(actor,'piercer')&&!!turns?.active&&
   turns.order.includes(actorKey)&&!turns.piercerUsed?.includes(actorKey);
 }
 // Mantiene la selección explícita separada de la tirada, para armas y reacciones.
 function choosePiercerDie(rolled,sides,choose){
  if(typeof choose!=='function'||!rolled.length)return null;
  const value=Math.min(...rolled);
  const option=choose(Object.freeze({value,sides,rolled:Object.freeze([...rolled])}));
  if(option===true)return rolled.indexOf(value); // Compatibilidad con los selectores de un dado.
  return integer(option,0,rolled.length-1)?option:null;
 }
 function crusherHit(state,result){
  const t=state?.creatureTurns;
  return !!t?.active&&t.order.includes('player')&&hasFeat(state.player,'crusher')&&result?.hit===true&&
   result.damageType==='bludgeoning'&&result.defeated!==true;
 }
 function slasherHit(actor,state,result){
  const t=state?.creatureTurns;
  return !!t?.active&&t.order.includes('player')&&hasFeat(actor,'slasher')&&result?.hit===true&&
   result.damageType==='slashing'&&result.defeated!==true;
 }
 function slasherSlowAvailable(actor,state,result){
  return slasherHit(actor,state,result)&&state.creatureTurns.slasherUsed!==true;
 }
 function applySlasher(state,target,result){
  if(!target||target.hp<=0||!slasherHit(state.player,state,result))return;
  const slow=result.slasherSlow===true&&slasherSlowAvailable(state.player,state,result);
  if(slow)state.creatureTurns.slasherUsed=true;
  if(slow||result.critical===true){
   target.slasher={slow:slow||target.slasher?.slow===true,disadvantage:result.critical===true||target.slasher?.disadvantage===true};
  }
 }
 function canRerollSavage(actor,state,actorKey){
  const t=state?.creatureTurns;
  return !!t?.active&&t.order.includes(actorKey)&&!t.savageUsed?.includes(actorKey)&&
   hasFeat(actor,'savage-attacker')&&!!activeMeleeWeapon(actor);
 }
 function chooseSavageDamage(original,sides,choose,roll){
  if(typeof choose!=='function'||choose({phase:'offer',sides,original:Object.freeze([...original])})!==true)return null;
  const rolled=original.map(()=>roll(sides));
  const useNew=choose({phase:'resolve',sides,original:Object.freeze([...original]),rolled:Object.freeze([...rolled])})===true;
  return {rolled,useNew};
 }
 // Resolución pura: los dados ya fueron proporcionados por el coordinador.
 function defensiveFlourishDie(actor,state){
  const t=state?.creatureTurns;
  if(actor?.features?.class?.subclassId!=='swords'||actor.level<3||!t?.active||t.order[t.at]!=='player'||t.defensiveFlourishUsed)return [];
  const options=[],sides=actor.level>=15?12:actor.level>=10?10:actor.level>=5?8:6;
  if(capacities?.balances(actor).some(b=>b.key==='class:bardic-inspiration'&&b.remaining>0))options.push({sides,key:'class:bardic-inspiration'});
  if(actor.level>=14)options.push({sides:6,key:null});
  return options;
 }
 function evaluate(intent,world,state){
  if(!plain(intent)||intent.rulesetId!=='dnd'||intent.action!=='attack'||
   !nonempty(intent.actionId)||!plain(intent.actor)||!plain(intent.target)||
   !['player','creature'].includes(intent.actor.kind)||
   !['player','creature','training_dummy'].includes(intent.target.kind)||
   intent.actor.kind===intent.target.kind||
   (intent.target.kind==='training_dummy'&&intent.actor.kind!=='player')||
   !nonempty(intent.actor.id)||!nonempty(intent.target.id)||!validState(state)||
   !plain(world)||!plain(intent.dice))throw Error('DND_INTENT_INVALID');
  const actor=world.actor,target=world.target,dummy=intent.target.kind==='training_dummy';
  if(!dummy&&(actor.scenePlane??'material')!==(target.scenePlane??'material'))throw Error('DND_TARGET_INVALID');
  if(effects?.statusFlag(actor,'cannotAttack')||effects?.charmedBy(actor,intent.target.kind==='player'?'player':intent.target.id))throw Error('DND_ACTION_UNAVAILABLE');
  if(isBonusWeaponAttack(intent.attackMode)&&intent.actor.kind!=='player')throw Error('DND_BONUS_ACTION_UNAVAILABLE');
  const profile=attackProfile(actor,{attackMode:intent.attackMode,state});if(profile.unavailable||profile.spellAttack&&intent.attackMode)throw Error('DND_ACTION_UNAVAILABLE');const ac=armorClass(target)+coverBonus(target.attackCover,profile.ignoresCover);
  if(!integer(actor.hp,0,100000)||actor.hp===0||actor.shellDefense||target.hp===0)throw Error('DND_ACTION_UNAVAILABLE');
  if(dummy&&!validTrainingTarget(target))throw Error('DND_TARGET_INVALID');
  if(intent.actor.kind==='player'&&!sheet.valid(actor)||
   intent.target.kind==='player'&&!sheet.valid(target))throw Error('DND_ACTOR_INVALID');
  if(intent.actor.kind==='player'&&arms?.managed(actor)&&!arms.fireAllowed(actor,actor.attacks.find(w=>w.id===profile.id)))throw Error('DND_CROSSBOW_UNAVAILABLE');
  const roll=intent.dice.hit;
  const damage=intent.dice.damage,critical=intent.dice.criticalDamage;
  if(!integer(roll,1,20)||!validRolls(damage,profile.damageCount,profile.damageDie))throw Error('DND_DICE_OUT_OF_RANGE');
  const flags=attackRollFlags(actor,target,{attackKind:profile.spellAttack?'spell':'weapon',ability:profile.ability,ranged:profile.ranged===true,disadvantage:profile.disadvantage||waterWeapon(actor,profile,target.attackDistance).disadvantage});
  const diceCount=attackRollCount(actor,flags,profile.ability);
  const index=intent.dice.elvenIndex,hitDice=intent.dice.hitRolls,luck=intent.dice.lucky,baseRoll=luck?.original??roll;
  if(luck!==undefined){
   if(!luckyRemaining(actor)||!Array.isArray(hitDice)||!integer(luck.extra,1,20)||!integer(baseRoll,1,20))throw Error('DND_DICE_OUT_OF_RANGE');
   const pool=[...effectiveDice({dice:hitDice,elvenIndex:index}),luck.extra];
   if(!integer(luck.pick,0,pool.length-1)||pool[luck.pick]!==roll)throw Error('DND_DICE_OUT_OF_RANGE');
  }
  if(index!==undefined){
   if(diceCount!==3||!(index===null||index===0||index===1)||!validRolls(hitDice,index===null?2:3,20)||
    baseRoll!==(index===null?Math.max(...hitDice):Math.max(hitDice[1-index],hitDice[2])))throw Error('DND_DICE_OUT_OF_RANGE');
  }else if(diceCount>1&&(!validRolls(hitDice,diceCount,20)||
   baseRoll!==(flags.advantage?Math.max(...hitDice):Math.min(...hitDice))))throw Error('DND_DICE_OUT_OF_RANGE');
  if(luck&&diceCount===1&&(!validRolls(hitDice,1,20)||hitDice[0]!==baseRoll))throw Error('DND_DICE_OUT_OF_RANGE');
  const precision=intent.dice.precision,maneuver=intent.dice.maneuver;
  const prep=intent.attackMode==='martial-prepared'?actor.martialPrepared:null;
  if(prep&&prep.targetId!==intent.target.id)throw Error('DND_MANEUVER');
  const feint=!prep&&actor.martialFeint&&actor.martialFeint.targetId===intent.target.id?actor.martialFeint:null;
  if(precision!==undefined&&(prep||feint||!plain(precision)||!integer(precision.face,1,6)||
   !superiority(actor,'precision-attack').some(x=>x.key===precision.key)||roll===1||roll===20||
   intent.actor.kind!=='player'))throw Error('DND_PRECISION');
  const bane=intent.dice.bane??0;
  const adjustment=effects?.modifierBounds(actor)??(hasWarlockEffect(actor,'bane')?{min:-4,max:-1}:{min:0,max:0});
  if(!integer(-bane,adjustment.min,adjustment.max))throw Error('DND_DICE_OUT_OF_RANGE');
  const attackBonus=profile.attackBonus+(precision?.face||0)-bane,total=roll+attackBonus;
  const decoyEligible=attackDecoy(actor,target,{now:world.now}),decoyFace=intent.dice.decoy;
  if(decoyEligible?!integer(decoyFace,1,20):decoyFace!==undefined)throw Error('DND_DICE_OUT_OF_RANGE');
  const decoy=decoyEligible?decoyResult(attackDecoy(actor,target,{now:world.now,face:decoyFace}),roll,attackBonus):null;
  const actorKey=intent.actor.kind==='player'?'player':intent.actor.id,hit=!decoy&&attackHits({...profile,attackBonus},target,roll,actor,actorKey),
   crit=hit&&(attackCritical(target,actor,actorKey,roll)||paralyzedCritical(target,hit));
  if(crit?!validRolls(critical,profile.damageCount,profile.damageDie):!Array.isArray(critical)||critical.length!==0)throw Error('DND_DICE_OUT_OF_RANGE');
  if(maneuver!==undefined&&(!hit||prep||feint||precision!==undefined||!plain(maneuver)||!integer(maneuver.face,1,6)||
    !['str','dex'].includes(maneuver.ability)||!hitManeuvers(actor,state,target,profile).some(x=>x.key===maneuver.key&&x.id===maneuver.id)||
    (crit&&maneuver.id!=='sweeping-attack'?!integer(maneuver.criticalFace,1,6):maneuver.criticalFace!==undefined)))throw Error('DND_MANEUVER');
  const flourish=intent.dice.defensiveFlourish;
  if(flourish!==undefined&&(!hit||intent.actor.kind!=='player'||isBonusWeaponAttack(intent.attackMode)||intent.attackMode==='orcish-reaction'||intent.attackMode==='martial-prepared'&&prep?.id!=='lunging-attack'||!plain(flourish)||!defensiveFlourishDie(actor,state).some(x=>x.key===flourish.key&&x.sides===flourish.sides)||!integer(flourish.face,1,flourish.sides)))throw Error('DND_FLOURISH');
  const savage=intent.dice.savage;
  if(savage!==undefined&&(!hit||!canRerollSavage(actor,state,actorKey)||!plain(savage)||
   typeof savage.useNew!=='boolean'||!validRolls(savage.rolled,profile.damageCount,profile.damageDie)))throw Error('DND_DICE_OUT_OF_RANGE');
  const original=savage?.useNew?savage.rolled:crit?critical:damage, rerolls=intent.dice.weaponRerolls;
  if(rerolls!==undefined&&(!weaponReroll(profile,actor)||!Array.isArray(rerolls)||!hit||rerolls.length!==original.length||
   !rerolls.every((face,i)=>face===null||original[i]<=2&&integer(face,1,profile.damageDie))))throw Error('DND_STYLE_REROLL');
  const rolled=original.map((face,i)=>rerolls?.[i]??face);
  const expected=piercerCritical(actor,profile,crit),extra=intent.dice.piercerCritical,reroll=intent.dice.piercerReroll;
  if(expected?!integer(extra,1,profile.damageDie):extra!==undefined)throw Error('DND_DICE_OUT_OF_RANGE');
  if(expected)rolled.push(extra);
  const fury=intent.dice.orcFury;
  if(fury!==undefined&&(!hit||!canOrcFury(actor,profile)||!integer(fury,1,profile.damageDie)))throw Error('DND_DICE_OUT_OF_RANGE');
  if(fury!==undefined)rolled.push(fury);
  if(reroll!==undefined){
   if(!hit||!canRerollPiercer(actor,profile,state,actorKey)||!plain(reroll)||
    !integer(reroll.index,0,rolled.length-1)||!integer(reroll.face,1,profile.damageDie))throw Error('DND_DICE_OUT_OF_RANGE');
   rolled[reroll.index]=reroll.face;
  }
  const base=crit?damage.map(()=>profile.damageDie):[];
  if(fury!==undefined&&crit)base.push(profile.damageDie);
  // El dado de Perforador nunca aumenta la parte base maximizada del crítico.
  const extras=maneuver&&maneuver.id!=='sweeping-attack'?(crit?[maneuver.face,maneuver.criticalFace]:[maneuver.face]):feint&&hit?[feint.face]:prep&&hit?[prep.face]:[];
  if(flourish)extras.push(flourish.face,...(crit?[flourish.sides]:[]));
  const spellExtras=weaponSpellDice(actor,profile),spellFaces=intent.dice.weaponSpells;
  if(hit&&spellExtras.length?(!Array.isArray(spellFaces)||spellFaces.length!==spellExtras.length||spellExtras.some((d,i)=>!validRolls(spellFaces[i],d.count,d.sides))):spellFaces!==undefined)throw Error('DND_DICE_OUT_OF_RANGE');
  const sizeIndex=spellExtras.findIndex(d=>d.id==='enlarge-reduce'),sizeRule=spellExtras[sizeIndex],sizeDamage=hit&&sizeRule?sizeRule.sign*(spellFaces[sizeIndex].reduce((n,v)=>n+v,0)+(crit&&sizeRule.sign>0?sizeRule.count*sizeRule.sides:0)):0;
  const raw=hit?Math.floor(Math.max(sizeRule?.sign<0?1:0,[...base,...rolled,...extras].reduce((n,x)=>n+x,profile.damageBonus+hexbladeDamage(target,actor,actorKey)+sizeDamage))*(effects?.weaponDamageFraction(actor,profile.ability)??1)):0;
  let amount=mitigateDamage(target,raw,profile.damageType,{attack:true,magical:profile.magical===true,
   ignoreResistance:profile.damageType==='poison'&&hasFeat(actor,'poisoner')});
  const elementalBanePackets=[{type:profile.damageType,applied:amount}];
  if(hit)for(let i=0;i<spellExtras.length;i++){const d=spellExtras[i];if(d.id==='enlarge-reduce')continue;const applied=mitigateDamage(target,spellFaces[i].reduce((n,v)=>n+v,0)+(crit?d.count*d.sides:0),d.type,{attack:true,magical:true});amount+=applied;elementalBanePackets.push({type:d.type,applied});}
  const drink=hit&&actor.pactWeaponId===profile.id&&
   (actor.features?.feats?.some(f=>f.invocation==='lifedrinker')||actor.features?.class?.choices?.invocations?.includes('lifedrinker'));
  const necrotic=drink?mitigateDamage(target,Math.max(1,rules.modifier(actor.abilities.cha)),'necrotic',{magical:true,attack:true}):0;
  if(necrotic)amount+=necrotic;
  const cursed=hit&&curseDamageFrom(target,actorKey),curseDice=intent.dice.curseDamage;
  if(cursed?!validRolls(curseDice,crit?2:1,8):curseDice!==undefined)throw Error('DND_DICE_OUT_OF_RANGE');
  const curse=cursed?mitigateDamage(target,curseDice.reduce((sum,n)=>sum+n,0),'necrotic',{magical:true,attack:true}):0;
  const hexed=hit&&hexDamageFrom(target,actor,actorKey),hexDie=intent.dice.hexDamage;
  if(hexed?!integer(hexDie,1,6):hexDie!==undefined)throw Error('DND_DICE_OUT_OF_RANGE');
  const hexNecrotic=hexed?mitigateDamage(target,hexDie+(crit?6:0),'necrotic',{magical:true,attack:true}):0;
  amount+=curse+hexNecrotic;
  const overkill=effects.formEntry(target)?Math.max(0,amount-(target.temporaryHp||0)-target.hp):null;
  const damageBeforePool=amount,pools=dummy?null:absorbDamage(target,amount);
  if(pools)amount=pools.absorbed+pools.hpDamage;
  return Object.freeze({rulesetId:'dnd',actionId:intent.actionId,actorId:intent.actor.id,
   targetId:intent.target.id,hit,critical:hit&&crit,roll,total,armorClass:ac,...(decoy?{decoy}:{}),
   damageRolls:[...base,...rolled,...extras],...(flourish?{defensiveFlourish:{...flourish}}:{}),...(feint?{feintUsed:true}:{}),...(maneuver?{maneuver:{...maneuver,dc:maneuverDC(actor,maneuver.ability)}}:{}),...(precision?{precision}:{}),...(bane?{bane}:{}),...(rerolls?{weaponRerolls:rerolls}:{}),...(luck?{luckyUsed:true}:{}),...(fury!==undefined?{orcFuryUsed:true}:{}),...(savage!==undefined?{savageUsed:true}:{}),...(reroll!==undefined?{piercerRerolled:true}:{}),damageType:profile.damageType,
   ...(target.warlockEffects?.['xge-perdicion-elemental']?{elementalBanePackets}:{}),magical:profile.magical===true,...(overkill!==null?{overkill}:{}),...(drink?{pactNecrotic:necrotic}:{}),...(cursed?{curseNecrotic:curse}:{}),...(hexed?{hexNecrotic}:{}),damage:amount,damageBeforePool,temporaryHpDamage:pools?.absorbed??0,hpDamage:pools?.hpDamage??0,defeated:!dummy&&target.hp>0&&pools.hp===0});
 }
 return Object.freeze({damageTurnKey,elementalBaneDamage,turnChoiceAllowed,sanctuaryTarget,sanctuaryAllows,aspectOfMoon,forcedSleep,endForcedSleep,talismanWearer,talismanRoll,saveProtector,awakenChainVenom,endChainVenom,applyChainVenom,investedFamiliar,waterWeapon,submerged,endTomb,expireTomb,resolveTurnDamage,setCloakOfFlies,freedomOfMovement,swimsAtWalkSpeed,climbsAtWalkSpeed,walksOnWater,breathesUnderwater,eldritchSmite,ignoresNearRangePenalty,hasWarlockEffect,delayedSpell,delaySpell,clearDelayedSpell,completingSpell,attackPenalty,curseDamageFrom,hexDamageFrom,hexblade,hexbladeDamage,attackCritical,paralyzedCritical,id:'combat.dnd',contract:'blakpine-combat-adapter-v1',
  status:'implemented',rulesetId:'dnd',defaults,combatant,initialState,validState,
  weaponSpellDice,validCombatant,validTrainingTarget,hasStyle,maneuvers,superiority,spendManeuver,skillManeuver,hitManeuvers,maneuverDC,weaponReroll,rollDie,rollDamage,damageTotal,rollAttack,obscuredVision,attackRollFlags,attackRollCount,attackDecoy,decoyResult,consumeDecoy,rollHitDice,luckyRemaining,racialLucky,ownFortune,incomingFortune,tryBountiful,usedLuck,attackHits,piercerCritical,canRerollPiercer,choosePiercerDie,canRerollSavage,chooseSavageDamage,canOrcFury,canOrcReply,chargerReady,chargeRun,afterFearDamage,afterStatusDamage,invisible,hiddenFrom,reveal,breakSpellVeil,syncSpellVeil,breakFade,tryFade,flamesActive,lightAt,lightFlames,expireTimed,slasherSlowAvailable,applySlasher,crusherHit,movementSpeed,dodgeEligible:sheet.dodgeEligible,dodgeActive:sheet.dodgeActive,attackProfile,armorClass,canPowerAttack,canSharpshoot,ignoresCover,coverBonus,canGreatWeaponFollowup,grantsGreatWeaponFollowup,isBonusWeaponAttack,handBonusWeapon,polearmBonusWeapon,canPolearmFollowup,bonusActionAvailable,reactionAvailable,markReaction,absorbDamage,spendHitDie,longRestVitals,mitigateDamage,savingThrow,defensiveFlourishDie,resolveDamage,copyDamageResult,spendCoins,poisonBalance,poisonable,craftPoison,coatPoison,consumePoisonHit,evaluate});
});
