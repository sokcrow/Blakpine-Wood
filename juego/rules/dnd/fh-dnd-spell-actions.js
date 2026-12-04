/* Acciones mágicas 2014: transacción pura, recursos y resolución explícita del DM. */
(function(root,factory){const n=typeof module==='object'&&module.exports;if(n)require('./fh-dnd-extra-spell-data.js');const api=factory(n?require('./fh-dnd-content-2014.js'):root.FHDndContent2014,n?require('./fh-dnd-capacities.js'):root.FHDndCapacities,n?require('./fh-dnd-combat.js'):root.FHDndCombat,n?require('./fh-dnd-sheet.js'):root.FHDndSheet,n?require('./fh-dnd-creature-traits.js'):root.FHDndCreatureTraits);if(n)module.exports=api;else root.FHDndSpellActions=api;})(globalThis,function(D,C,B,S,T){
 'use strict';const copy=v=>JSON.parse(JSON.stringify(v)),fail=c=>{throw Error(c);},int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 const aliases={'purify-food-drink':'purify-food-and-drink','detect-evil-good':'detect-evil-and-good','protection-evil-good':'protection-from-evil-and-good','create-destroy-water':'create-or-destroy-water','tashas-hideous-laughter':'hideous-laughter'};
 const automatic=new Set(['fire-bolt','ray-of-frost','chill-touch','shocking-grasp','acid-splash','poison-spray','sacred-flame','thorn-whip','eldritch-blast','invisibility','longstrider','pass-without-trace','burning-hands','thunderwave','fireball','lightning-bolt','inflict-wounds','guiding-bolt','chromatic-orb','ice-knife','cure-wounds','healing-word','mass-healing-word','mass-cure-wounds','heal','scorching-ray','magic-missile','disintegrate']);
 // Spells with secondary effects or choices remain DM adjudicated until each is modelled.
 for(const id of ['chill-touch','shocking-grasp','thorn-whip','guiding-bolt','chromatic-orb','ice-knife','disintegrate','ray-of-frost'])automatic.delete(id);
 function attackRange(p,id){
  const spell=D.spells[id],attack=spell?.attack_type||(id==='scorching-ray'?'ranged':null);
  if(!attack)return null;
  const range=spell?.range,feet=range==='Touch'?5:Number(String(range).match(/^(\d+) feet?$/i)?.[1]);
  return {ranged:attack==='ranged',feet:Number.isFinite(feet)?
   feet*(range!=='Touch'&&p.features?.feats?.some(f=>f.id==='spell-sniper')?2:1):null};
 }
 function grants(p){const out=[...(p.spellcasting?.spells||[]).map(s=>({...s,origin:'class',...(p.features?.class?.choices?.arcanum?.[s.spellLevel]===s.id?{resourceKey:'class:arcanum-'+s.spellLevel,slotCasting:false,uses:1}:{})}))];for(const [origin,ss]of [['race',p.features?.race?.spells],['background',p.features?.background?.spells],...(p.features?.feats||[]).map(f=>['feat:'+f.id,f.spells])])for(const s of ss||[])out.push({...s,id:aliases[s.id]||s.id,origin,resourceKey:origin+':'+s.id});if(p.classId==='wizard')for(const id of p.spellcasting?.spellbook||[])if(D.spells[id]?.ritual&&!out.some(s=>s.id===id))out.push({id,ability:'int',dc:p.spellcasting.dc,attackBonus:p.spellcasting.attackBonus,origin:'class',ritualOnly:true});
  for(const g of out)if(g.origin==='feat:magic-initiate'){
   const klass=p.features.feats.find(f=>f.id==='magic-initiate').choices?.magicClass;
   g.slotCasting=p.classId===klass&&(!['wizard','cleric','druid'].includes(klass)||p.spellcasting?.spells?.some(k=>k.id===g.id));
  }
  for(const g of out)if(p.features?.class?.choices?.optionalFeatures?.includes('primal-awareness')&&['speak-with-animals','beast-sense','speak-with-plants','locate-creature','commune-with-nature'].includes(g.id)&&g.origin==='class'){g.resourceKey='class:primal-awareness-'+g.id;g.uses=1;}
  const book=ritualBook(p);
  if(book)for(const id of book.copied)out.push({id,origin:'feat:ritual-caster',ability:book.ability,spellLevel:D.spells[id].level,ritualOnly:true,slotCasting:false});
  return out.filter(s=>Object.hasOwn(D.spells,s.id));}
 function diceSpec(formula,mod){const x=String(formula).replace(/\s/g,'').replace(/MOD/g,String(mod)).match(/^(?:(\d+)d(\d+))?([+-]?\d+)?$/);if(!x)fail('DND_SPELL_EFFECT_MANUAL');const n=+(x[1]||0),sides=+x[2],flat=+(x[3]||0);if(n>100||n&&(!int(sides,2,100)))fail('DND_SPELL_INVALID');return {n,sides,flat};}
 function dice(formula,mod,random,critical=false,minFace=1,one=null){
  const {n,sides,flat}=diceSpec(formula,mod);
  if(!one)return B.rollDamage(n,sides,flat,{random,critical,minFace});
  const faces=Array.from({length:n},(_,index)=>{
   const v=B.rollDie(sides,random);return v===1&&one({index,sides})===true?B.rollDie(sides,random):v;
  });
  return B.damageTotal(faces,sides,flat,{critical,minFace});
 }
 function formula(table,level){const keys=Object.keys(table||{}).map(Number).filter(n=>n<=level);if(!keys.length)fail('DND_SPELL_EFFECT_MANUAL');return table[Math.max(...keys)];}
 function mitigate(target,raw,type,options={}){return B.mitigateDamage(target,raw,type,{magical:true,spell:true,...options});}
 function ritualBook(p){
  const feat=p.features?.feats?.find(f=>f.id==='ritual-caster'),klass=feat?.choices?.magicClass;
  if(!feat||!['bard','cleric','druid','sorcerer','warlock','wizard'].includes(klass))return null;
  const known=(feat.spells||[]).map(x=>x.id),level=Math.ceil(p.level/2);
  const candidates=Object.values(D.spells).filter(x=>x.ritual&&x.level>0&&x.level<=level&&x.classes.includes(klass));
  const copied=[...new Set(Array.isArray(p.ritualCopies)?p.ritualCopies:[])].filter(id=>!known.includes(id)&&candidates.some(x=>x.id===id));
  return {klass,level,ability:feat.spells?.[0]?.ability,known,copied,options:candidates.filter(x=>!known.includes(x.id)&&!copied.includes(x.id))};
 }
 function copyRitual(state,id,{written=false}={}){
  const book=ritualBook(state.player),spell=book?.options.find(r=>r.id===id);
  if(!B.validState(state)||state.creatureTurns||!state.player.hp||!written||!spell)fail('DND_RITUAL_BOOK');
  const coins=B.spendCoins(state.player.inventory?.coins,spell.level*5000);
  if(!coins)fail('DND_RITUAL_GOLD');
  const next=copy(state);next.player.ritualCopies=[...book.copied,id];next.player.inventory.coins=coins;next.revision++;
  return {state:next,minutes:120*spell.level,cost:50*spell.level};
 }
 const initiate=grant=>['feat:magic-initiate','feat:artificer-initiate','feat:fey-touched','feat:shadow-touched','feat:wood-elf-magic'].includes(grant?.origin);
 function initiateMethods(p,grant){
  if(!initiate(grant))return [];
  const level=D.spells[grant.id]?.level,balances=C.balances(p);
  if(level===0)return [{id:'cantrip',level,remaining:null}];
  if(!(level>=1&&level<=9))return [];
  const free=balances.find(b=>b.key===grant.resourceKey);
  return [...(free?.remaining?[{id:'free',level,remaining:free.remaining}]:[]),
   ...(grant.slotCasting===false?[]:balances.filter(b=>b.remaining&&b.key.startsWith('class:slot:')&&+b.key.split(':').at(-1)>=level)
    .map(b=>({id:b.key,level:+b.key.split(':').at(-1),remaining:b.remaining})))];
 }
 const has=(p,id)=>p.features?.feats?.some(f=>f.id===id)===true;
 const needsMaterial=(p,grant,spell)=>!grant.ignoreComponents&&!grant.ignoreMaterial&&
  (spell.components.includes('M')||p.classId==='artificer'&&grant.origin==='class');
 function artisanFocus(p,grant){
  const tool=p.features?.feats?.find(f=>f.id==='artificer-initiate')?.choices?.tool,spell=D.spells[grant?.id];
  return tool&&grant?.ability==='int'&&spell&&p.tools?.includes(tool)&&needsMaterial(p,grant,spell)&&!(spell.materialGp>0||spell.consumed)?tool:null;
 }

 function opportunityRange(actor,id){
  const s=D.spells[id];
  if(!s||s.casting_time!=='1 action'||s.area_of_effect||!automatic.has(id)||['acid-splash','mass-cure-wounds'].includes(id))return null;
  const feet=attackRange(actor,id)?.feet??(s.range==='Touch'?5:Number(/^(\d+) feet?$/.exec(s.range)?.[1]));
  return Number.isFinite(feet)&&feet>0?feet:null;
 }
 function cast(state,request,{random=Math.random,dm=false,chooseLegendary=null,chooseElven=null,choosePiercer=null,chooseFlamesDie=null,chooseLuck,allyFortune,opportunity=null,arms=(typeof module==="object"&&module.exports?require("./fh-dnd-arms.js"):globalThis.FHDndArms)}={}){
  if(!B.validState(state)||!request||request.revision!==state.revision||typeof request.id!=='string'||!request.id||request.id.length>160||(state.spellActions||[]).includes(request.id))fail('DND_SPELL_STALE');
  const next=copy(state),actor=request.actorId==='player'?next.player:next.actors[request.actorId];if(!actor||!S.valid(actor)||actor.hp===0||actor.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c)))fail('DND_SPELL_UNAVAILABLE');
  if(next.creatureTurns?.surprised?.includes(request.actorId))fail('DND_SPELL_UNAVAILABLE');
  const grant=grants(actor).find(s=>s.id===request.spellId&&(!request.origin||s.origin===request.origin));if(!grant)fail('DND_SPELL_UNKNOWN');if(grant.origin==='feat:telepathic'&&grant.id==='detect-thoughts')fail('DND_SPELL_USE_TELEPATHIC');const spell=D.spells[grant.id],level=request.slotLevel??spell.level;
  if(spell.id==='misty-step'&&['feat:fey-touched','feat:fey-teleportation'].includes(grant.origin))fail('DND_SPELL_DESTINATION');
  if(state.creatureTurns&&spell.casting_time==='1 bonus action'&&!B.bonusActionAvailable(state,request.actorId))fail('DND_BONUS_ACTION_UNAVAILABLE');
  // Interfaz de mesa: sólo el impacto del látigo. El DM decide si aplica el arrastre opcional.
  const whipAttack=request.whipAttack===true&&spell.id==='thorn-whip'&&!request.manual&&!request.ritual;
  if(request.whipAttack&&!whipAttack)fail('DND_SPELL_INVALID');
  const fireSpell=(spell.damage||[]).some(d=>d.type==='fire'),phlegethos=actor.features?.feats?.some(f=>f.id==='flames-phlegethos')===true;
  if(request.ignite===true&&(!fireSpell||!phlegethos||!next.creatureTurns&&!Number.isFinite(request.now)))fail('DND_FLAMES');
  let flamesRerolls=0;
  const onOne=d=>fireSpell&&d.type==='fire'&&phlegethos&&typeof chooseFlamesDie==='function'?info=>{
   if(chooseFlamesDie(info)!==true)return false;
   flamesRerolls++;return true;
  }:null;
  const reacts=opportunity!==null;
  if(reacts&&(!has(actor,'war-caster')||request.actorId!=='player'||request.manual||request.ritual||
   !state.creatureTurns?.active||!state.creatureTurns.order.includes('player')||state.creatureTurns.reactionsUsed?.includes('player')||
   state.creatureTurns.order[state.creatureTurns.at]!==opportunity.id||request.targets?.length!==1||request.targets[0]!==opportunity.id||
   next.actors[opportunity.id]?.mapParticipant?.relation!=='hostile'||opportunity.cover==='full'||
   opportunityRange(actor,spell.id)===null||!Number.isFinite(opportunity.distance)||opportunity.distance<0||
   opportunity.distance>opportunityRange(actor,spell.id)+1e-8))fail('DND_SPELL_OPPORTUNITY');
  const takesAttackAction=!reacts&&!request.ritual&&spell.casting_time==='1 action';
  if(takesAttackAction&&state.creatureTurns&&(!state.creatureTurns.active||state.creatureTurns.order[state.creatureTurns.at]!==request.actorId||
   state.creatureTurns.actionsUsed?.includes(request.actorId)))fail('DND_SPELL_UNAVAILABLE');
  if(!int(level,spell.level,9)||spell.level===0&&level!==0)fail('DND_SPELL_SLOT');
  const confirmation=request.components,focus=confirmation?.artisanTool;
  const fullHands=request.actorId==='player'&&arms?.somaticHandsFull(actor);
  if(focus&&(!confirmation.focusConfirmed||focus!==artisanFocus(actor,grant)||fullHands))fail('DND_SPELL_FOCUS');
  const material=needsMaterial(actor,grant,spell);
  if(!grant.ignoreComponents&&(!confirmation||spell.components.includes('V')&&confirmation.verbal!==true||
   spell.components.includes('S')&&(confirmation.somatic!==true||
    fullHands&&!has(actor,'war-caster')&&!(material&&confirmation.materialHand===true))||
   material&&!focus&&confirmation.material!==true||
   spell.materialGp>0&&confirmation.costlyMaterial!==true||spell.consumed&&confirmation.consumedMaterial!==true))fail('DND_SPELL_COMPONENTS');
  if(initiate(grant)&&(request.ritual||!initiateMethods(actor,grant).some(m=>m.level===level&&m.id===(level===0?'cantrip':request.innate?'free':'class:slot:'+level))))fail('DND_SPELL_SLOT');
  const tableReaction=initiate(grant)&&request.manual&&dm&&/^1 reaction/i.test(spell.casting_time);
  if(tableReaction&&(!next.creatureTurns?.active||!next.creatureTurns.order.includes(request.actorId)||
   next.creatureTurns.reactionsUsed?.includes(request.actorId)||request.triggerConfirmed!==true))fail('DND_SPELL_UNAVAILABLE');
  if(initiate(grant)&&next.creatureTurns&&!tableReaction&&!['1 action','1 bonus action'].includes(spell.casting_time))fail('DND_SPELL_UNAVAILABLE');
  if(request.ritual&&(!spell.ritual||!['wizard','cleric','druid','bard','artificer'].includes(actor.classId)&&!grant.ritualOnly&&!(actor.classId==='warlock'&&actor.features?.class?.choices?.pact==='chain'&&spell.id==='find-familiar')))fail('DND_SPELL_RITUAL');
  if(grant.ritualOnly&&!request.ritual||request.ritual&&(next.creatureTurns||level!==spell.level))fail('DND_SPELL_RITUAL');
  let resource=null;const atWill=grant.origin!=='class'&&grant.uses===null&&!grant.ritualOnly;
  if(atWill&&level!==spell.level)fail('DND_SPELL_SLOT');
  if(spell.level>0&&!request.ritual&&!atWill){if(request.innate){resource=C.balances(actor).find(b=>b.key===grant.resourceKey&&b.remaining>0);if(!resource||level!==spell.level)fail('DND_SPELL_SLOT');}else{if(grant.slotCasting===false||grant.classSlotsOnly&&actor.classId!==grant.classId)fail('DND_SPELL_SLOT');resource=C.balances(actor).find(b=>b.key==='class:slot:'+level&&b.remaining>0);if(!resource)fail('DND_SPELL_SLOT');}}
  const veil=spell.id==='invisibility'&&!request.manual&&!request.ritual,
   stride=spell.id==='longstrider'&&!request.manual&&!request.ritual,
   trace=spell.id==='pass-without-trace'&&!request.manual&&!request.ritual;
  if((stride||trace)&&!Number.isFinite(request.now))fail('DND_SPELL_TARGET');
  if(veil&&!Number.isFinite(request.now))fail('DND_SPELL_TARGET');
  const ids=request.targets;if(!Array.isArray(ids)||!ids.length||ids.length>50||new Set(ids).size!==ids.length)fail('DND_SPELL_TARGET');
  if(veil&&(ids.length>level-1||!ids.every(id=>id===request.actorId||request.touchConfirmed?.includes(id))))fail('DND_SPELL_TARGET');
  if(stride&&(ids.length>level||!ids.every(id=>id===request.actorId||request.touchConfirmed?.includes(id))))fail('DND_SPELL_TARGET');
  if(trace&&!ids.every(id=>id===request.actorId||request.nearConfirmed?.includes(id)))fail('DND_SPELL_TARGET');
  if(!veil&&!stride&&!trace&&!spell.area_of_effect&&!['mass-healing-word','mass-cure-wounds','magic-missile','eldritch-blast','scorching-ray'].includes(spell.id)&&ids.length!==1)fail('DND_SPELL_TARGET');
  const targets=ids.map(id=>id==='player'?next.player:next.actors[id]);if(targets.some(t=>!t||!B.validCombatant(t)&&!S.valid(t)))fail('DND_SPELL_TARGET');
  // Position, visibility, target type and costly inventory must be confirmed by the DM,
  // not inferred from absent sprites or unchecked client geometry.
  if(request.targetConfirmed!==true)fail('DND_SPELL_TARGET');
  if(request.manual&&!dm)fail('DND_SPELL_EFFECT_MANUAL');
  if(request.traitDecisions&&!dm)fail('DND_TRAIT_DM_REQUIRED');
  const diseaseCure=spell.id==='lesser-restoration'&&request.restore==='disease';const manual=request.manual===true||!automatic.has(spell.id)&&!diseaseCure&&!whipAttack||request.ritual||!['1 action','1 bonus action'].includes(spell.casting_time);if(manual&&(!dm||!Array.isArray(request.outcomes)||request.outcomes.length!==ids.length))fail('DND_SPELL_EFFECT_MANUAL');
  const mod=Math.floor((actor.abilities[grant.ability]-10)/2),dc=grant.dc||8+mod+Math.ceil(actor.level/4)+1,events=[];
  let rays=spell.id==='eldritch-blast'?1+[5,11,17].filter(n=>actor.level>=n).length:spell.id==='scorching-ray'?level+1:spell.id==='magic-missile'?level+2:1;
  if(!veil&&!stride&&!trace&&ids.length>rays&&!spell.area_of_effect&&!spell.heal_at_slot_level)fail('DND_SPELL_TARGET');
  const missileRoll=!manual&&spell.id==='magic-missile'?dice('1d4+1',mod,random):null;
  const areaRolls=!manual&&spell.area_of_effect?(spell.damage||[]).map(d=>dice(formula(d.damage_at_slot_level||d.damage_at_character_level,d.damage_at_slot_level?level:actor.level),mod,random,false,actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)?2:1,onOne(d))):null;
  for(let i=0;i<(manual?ids.length:Math.max(ids.length,rays));i++){
   const at=i%ids.length,target=targets[at],targetId=ids[at],packets=[],decision=request.traitDecisions?.[targetId]||{};if(!T.acceptsSpell(target,level,decision.acceptSpell===true)){events.push({targetId,blocked:true,damage:0,healing:0});continue;}let damage=0,healing=0,hit=true,critical=false,saved=false,roll=null,conditions=null,piercerRerolled=false,feintDie=0;
   if(spell.id==='heal'||diseaseCure){delete target.mucousCloud;if(spell.id==='heal'||!target.abolethDisease?.active||level>=6)delete target.abolethDisease;}
   if(diseaseCure){}
   else if(manual){const o=request.outcomes[at];if(!o||o.targetId!==targetId||!int(o.damage||0,0,100000)||!int(o.healing||0,0,100000)||o.damage&&o.healing||o.damage&&!['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'].includes(o.type))fail('DND_SPELL_INVALID');if(o.damage)packets.push({type:o.type,amount:o.damage});healing=o.healing||0;if(o.conditions){if(!Array.isArray(o.conditions)||!o.conditions.every(c=>['blinded','charmed','deafened','frightened','grappled','incapacitated','invisible','paralyzed','petrified','poisoned','prone','restrained','stunned','unconscious'].includes(c)))fail('DND_SPELL_INVALID');conditions=o.conditions;}}
   else if(spell.heal_at_slot_level){if(['undead','construct'].includes(target.creatureType))fail('DND_SPELL_TARGET');healing=T.mayHeal(target)?dice(formula(spell.heal_at_slot_level,level),mod,random)+(actor.features?.class?.subclassId==='life'?2+level:0):0;}
   else{
    const attack=attackRange(actor,spell.id);
    if(attack){
     const context=reacts?opportunity:request.mapAttack;
     if(context&&(context.id!==targetId||context.cover==='full'||Number.isFinite(attack.feet)&&
      (!Number.isFinite(context.distance)||context.distance<0||context.distance>attack.feet+1e-8)))fail('DND_SPELL_TARGET');
     roll=B.rollAttack(actor,target,{random,ability:grant.ability,chooseElven,chooseLuck,distanceFt:context?.distance,sourceSeen:context?.targetSeesCaster===true,unseenAttacker:B.hiddenFrom(actor,targetId),disadvantage:attack.ranged&&context?.adjacentHostile===true&&!actor.features?.feats?.some(f=>f.id==='crossbow-expert')}).roll;
     critical=roll===20;
     const ac=S.effectiveArmorClass(target)+B.coverBonus(context?.cover,B.ignoresCover(actor,{ranged:attack.ranged,spell:true}));
     hit=roll===20||roll!==1&&roll+(grant.attackBonus??dc-8)>ac;
     if(actor.martialFeint?.targetId===targetId){feintDie=actor.martialFeint.face;delete actor.martialFeint;}

    }
    if(spell.dc){const save=B.savingThrow(target,spell.dc.dc_type.index,dc,{magical:true,legendaryResistance:decision.legendaryResistance===true,chooseLegendary:dm&&chooseLegendary?info=>chooseLegendary({...info,targetId}):null,sunlight:request.environment?.sunlight===true,random,
     chooseLuck:targetId==='player'?chooseLuck:undefined,
     allyFortune:(r,adv)=>allyFortune?.(next,targetId,r,adv,'salvación de aliado')||r});roll=save.roll;saved=save.success;}
    if(hit)for(const [j,d]of (spell.damage||[]).entries()){const expression=formula(d.damage_at_slot_level||d.damage_at_character_level,d.damage_at_slot_level?level:actor.level);
     const profile={damageType:d.type};let raw;
     if(d.type==='piercing'&&spell.attack_type&&actor.features?.feats?.some(f=>f.id==='piercer')){
      const {n,sides,flat}=diceSpec(expression,mod),rolled=Array.from({length:n},()=>B.rollDie(sides,random));
      if(n&&B.piercerCritical(actor,profile,critical))rolled.push(B.rollDie(sides,random));
      if(B.canRerollPiercer(actor,profile,next,request.actorId)){
       const at=B.choosePiercerDie(rolled,sides,choosePiercer);
       if(at!==null){rolled[at]=B.rollDie(sides,random);piercerRerolled=true;
        const t=next.creatureTurns;t.piercerUsed=[...(t.piercerUsed||[]),request.actorId];}
      }
      raw=Math.max(0,rolled.reduce((sum,face)=>sum+face,flat+(critical?n*sides:0)));
     }else raw=spell.id==='magic-missile'?missileRoll:areaRolls?areaRolls[j]:dice(expression,mod,random,critical,actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)?2:1,onOne(d));if(spell.dc)raw=Math.floor(raw*T.saveDamage(target,{ability:spell.dc.dc_type.index,halfOnSuccess:spell.dc.dc_success==='half',success:saved}));packets.push({type:d.type,amount:raw,rolledDice:true,ignoreResistance:actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)});}
   }
   if(hit&&feintDie&&packets.length)packets[0].amount+=feintDie+(critical?B.rollDie(6,random):0);
   let absorptionHealing=0,survival=null,damageBreakdown=[];if(packets.length){const resolved=B.resolveDamage(target,packets,{sourceActor:actor,critical,magical:true,spell:true,holyWater:request.holyWater===true,random,chooseLuck:targetId==='player'?chooseLuck:undefined});B.copyDamageResult(target,resolved);damage=resolved.damage;absorptionHealing=resolved.healing;survival=resolved.survival;damageBreakdown=resolved.damageBreakdown;}
   if(healing&&T.mayHeal(target))target.hp=Math.min(target.maxHp,target.hp+healing);else if(!T.mayHeal(target))healing=0;
   if(conditions?.some(c=>target.conditionImmunities?.includes(c)))fail('DND_SPELL_TARGET');if(conditions){target.conditions=[...new Set([...(target.conditions||[]),...conditions])];if(!B.dodgeEligible(target))delete target.dodging;}
   events.push({targetId,hit,critical,saved,roll,damage,healing,absorptionHealing,survival,damageBreakdown,...(piercerRerolled?{piercerRerolled:true}:{})});
  }
  if(attackRange(actor,spell.id)||spell.dc||events.some(e=>e.damage>0)||request.offensive===true&&dm)B.breakFade(actor);
  B.breakSpellVeil(actor);
  if(attackRange(actor,spell.id)||spell.components.includes('V')||spell.dc)B.reveal(actor);
  if(request.ritual&&actor.spellcasting)actor.spellcasting.concentration=null;
  if(request.ignite===true)B.lightFlames(next,request.actorId,request.now);
  if(resource){const spent=C.spend(actor,resource.key);Object.assign(actor,spent);}if(spell.concentration){actor.spellcasting=actor.spellcasting||{};actor.spellcasting.concentration={spellId:spell.id,targets:[...ids],duration:spell.duration,actionId:request.id,...((veil||trace)?{expires:request.now+60}:{})};}
  if(veil)for(const [i,target] of targets.entries())if(!events[i]?.blocked)target.spellVeil={owner:request.actorId,actionId:request.id};
  if(stride)for(const [i,target] of targets.entries())if(!events[i]?.blocked)target.longstride={expires:request.now+60};
  B.syncSpellVeil(next,request.now);
  if(reacts||tableReaction)next.creatureTurns.reactionsUsed=[...(next.creatureTurns.reactionsUsed||[]),request.actorId];
  if(next.creatureTurns&&takesAttackAction)next.creatureTurns.actionsUsed=[...(next.creatureTurns.actionsUsed||[]),request.actorId];
  if(next.creatureTurns&&spell.casting_time==='1 bonus action')next.creatureTurns.bonusActionsUsed=[...(next.creatureTurns.bonusActionsUsed||[]),request.actorId];
  next.revision++;next.actionSequence++;next.spellActions=[...(next.spellActions||[]),request.id].slice(-200);next.lastSpell={id:request.id,spellId:spell.id,events,manual,ritual:request.ritual===true,...(request.ritual?{ritualMinutes:10+(spell.casting_time==='1 action'?.1:(Number(/^(\d+)/.exec(spell.casting_time)?.[1])||0)*(spell.casting_time.includes('hour')?60:1))}:{}),castingTime:reacts||tableReaction?'reaction':spell.casting_time,
   ...(initiate(grant)?{origin:grant.origin,castResource:resource?.key||null}:{}),...(focus?{focusTool:focus}:{}),...(flamesRerolls?{flamesRerolls}:{}),...(request.ignite===true?{ignited:true}:{})};if(!B.validState(next))fail('DND_SPELL_INVALID');return next;
 }
 return Object.freeze({grants,ritualBook,copyRitual,initiate,initiateMethods,artisanFocus,cast,dice,attackRange,opportunityRange,mitigate,automatic:id=>automatic.has(id)});
});
