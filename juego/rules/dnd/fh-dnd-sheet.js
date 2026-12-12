/* D&D 2024 · ficha aislada de Legacy y Moon; referencia: SRD 5.2.1 (CC BY 4.0).
 * https://www.dndbeyond.com/srd · Personajes por ficha manual; el director elige.
 */
(function(root,factory){
 'use strict';
 const api=factory(typeof module==='object'&&module.exports?require('./fh-dnd-rules.js'):root.FHDndRules,typeof module==='object'&&module.exports?require('./fh-dnd-capacities.js'):root.FHDndCapacities,
  typeof module==='object'&&module.exports?require('./fh-dnd-arms.js'):root.FHDndArms);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FHDndSheet=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(rules,capacities,arms){
 'use strict';
 const ABILITIES=Object.freeze(['str','dex','con','int','wis','cha']);
 const SKILLS=Object.freeze({
  acrobatics:'dex',animalHandling:'wis',arcana:'int',athletics:'str',
  deception:'cha',history:'int',insight:'wis',intimidation:'cha',
  investigation:'int',medicine:'wis',nature:'int',perception:'wis',
  performance:'cha',persuasion:'cha',religion:'int',sleightOfHand:'dex',
  stealth:'dex',survival:'wis'
 });
 const int=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
 const poisoned=actor=>actor?.conditions?.includes('poisoned')===true||!!actor?.poisonerEffect;
 const modifier=rules.modifier;
 const proficiency=rules.proficiency;
 const trainedTool=(sheet,id)=>Array.isArray(sheet?.tools)&&sheet.tools.includes(id);
 const profBonus=(sheet,kind,id)=>rules.proficiencyFor({level:sheet.level,mode:
  kind==='tool'&&trainedTool(sheet,id)?'trained':kind==='save'?(sheet.saveProficiencies.includes(id)?'trained':'none'):
   kind==='skill'?((sheet.expertise.includes(id)||(typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects)?.skillExpertise(sheet,id))?'expertise':(sheet.skillProficiencies.includes(id)||(typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects)?.skillProficiency(sheet,id))?'trained':sheet.features?.class?.jackOfAllTrades?'half':'none'):sheet.features?.class?.jackOfAllTrades?'half':'none'});
 function bonus(sheet,kind,id,{ability:toolAbility}={}){
  if(!valid(sheet))throw Error('DND_SHEET_INVALID');
  const ability=kind==='skill'?SKILLS[id]:kind==='tool'?toolAbility:id;
  if(!ABILITIES.includes(ability)||kind==='skill'&&!Object.hasOwn(SKILLS,id)||
   kind==='tool'&&(typeof id!=='string'||!/^[a-z][a-z0-9_-]{0,79}$/.test(id))||
   !['skill','save','ability','tool'].includes(kind))throw Error('DND_TEST_INVALID');
  return modifier(sheet.abilities[ability])+profBonus(sheet,kind,id)+(kind==='save'&&sheet.features?.class?.subclassId==='war-magic'&&sheet.level>=10&&sheet.spellcasting?.concentration&&sheet.hp>0&&!sheet.conditions?.some(c=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(c))?2:0)+(kind==='save'&&sheet.warlockEffects?.['warding-bond']?1:0);
 }
 function rollD20({advantage=false,disadvantage=false,random=Math.random}={}){
  if(typeof random!=='function')throw Error('DND_RANDOM_INVALID');
  const one=()=>{const v=random();if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>=1)throw Error('DND_RANDOM_INVALID');return Math.floor(v*20)+1;};
  const first=one(),second=advantage!==disadvantage?one():null;
  return {roll:second===null?first:advantage?Math.max(first,second):Math.min(first,second),dice:second===null?[first]:[first,second]};
 }
 const restrained=actor=>!!actor?.webRestraint||actor?.pinnedByPlayer===true||actor?.grappleLink?.pinned===true||actor?.conditions?.includes('restrained')===true;
 const dodgeEligible=actor=>!!actor&&actor.hp>0&&actor.speedFt>0&&!restrained(actor)&&actor.heldByPlayer!==true&&
  !['grappled','incapacitated','paralyzed','petrified','stunned','unconscious'].some(id=>actor.conditions?.includes(id));
 const dodgeActive=actor=>actor?.dodging===true&&dodgeEligible(actor);
 const dragonClawsExtended=p=>p?.features?.dragonClawsExtended===true||
  (p?.features?.dragonClawsExtended!==false&&p?.activeAttackId==='dragon-claws');
 function canUseActor(actor,skill){
  return ['deception','performance'].includes(skill)&&actor?.features?.feats?.some(f=>f.id==='actor')===true;
 }
 const infernalPoisonSave=(actor,preventsPoisoned)=>preventsPoisoned===true&&actor?.features?.feats?.some(f=>f.id==='infernal-constitution')===true;
 function testFlags(actor,kind,id,{advantage=false,disadvantage=false,scene,preventsPoisoned=false,visualLight,ability,fearSourceVisible=false,subjectId,visualDistanceFt}={}){

  const armor=rules.armor[actor?.features?.creation?.input?.armorId];
  const nimbleEscape=kind==='skill'&&scene==='escape-grapple'&&['athletics','acrobatics'].includes(id)&&
   actor?.conditions?.includes('grappled')===true&&actor.features?.feats?.some(f=>f.id==='squat-nimbleness')===true;
  const noisyArmor=kind==='skill'&&id==='stealth'&&armor?.stealthDisadvantage===true&&
   !(armor.type==='medium'&&actor.features?.feats?.some(f=>f.id==='medium-armor-master'));
  const curse=actor.warlockEffects?.['bestow-curse'],hex=actor.warlockEffects?.hex,testedAbility=kind==='skill'?SKILLS[id]:kind==='tool'?ability:id;
  const flies=!!actor.cloakOfFlies&&actor.hp>0&&!actor.conditions?.some(c=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(c));
  const intimidating=kind==='skill'&&id==='intimidation',E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
  return {advantage:E?.d20Edge(actor)||advantage===true||kind!=='save'&&testedAbility==='cha'&&typeof subjectId==='string'&&actor.spellcasting?.concentration?.spellId==='friends'&&actor.spellcasting.concentration.socialTarget===subjectId||E?.statusFlag(actor,'allD20Advantage')||kind!=='save'&&E?.checkAdvantage(actor,testedAbility)||kind==='save'&&(E?.saveAdvantage(actor,id)||preventsPoisoned&&E?.statusFlag(actor,'poisonSaveAdvantage'))||kind==='save'&&['str','con'].includes(id)&&!!actor.shellDefense||kind==='skill'&&id==='acrobatics'&&bladesongActive(actor)||flies&&intimidating||nimbleEscape||(kind==='save'&&infernalPoisonSave(actor,preventsPoisoned))||(kind==='save'&&id==='dex'&&dodgeActive(actor))||(scene==='impersonation'&&kind==='skill'&&canUseActor(actor,id)),
   disadvantage:actor.resurrectionExhausted===true||disadvantage===true||kind==='skill'&&E?.skillDisadvantage(actor,id,subjectId)||kind==='save'&&E?.saveDisadvantage(actor,id)||kind!=='save'&&(E?.statusFlag(actor,'checkDisadvantage')||Object.values(actor.warlockEffects||{}).some(e=>e.checkDisadvantageAbilities?.includes(testedAbility)))||kind!=='save'&&fearSourceVisible&&E?.fearOwners(actor).length>0||kind==='save'&&id==='dex'&&!!actor.shellDefense||flies&&kind!=='save'&&testedAbility==='cha'&&!intimidating||curse?.mode==='ability'&&curse.ability===testedAbility||(kind==='skill'&&id==='perception'&&(visualLight==='light-obscure'
    ||visualLight==='darkness'&&(!Number.isFinite(visualDistanceFt)||visualDistanceFt>(E?.darkvisionFt(actor)||0))||visualLight==='darkness'&&Number.isFinite(visualDistanceFt)&&visualDistanceFt<=(E?.darkvisionFt(actor)||0)&&!actor.features?.feats?.some(f=>f.id==='skulker')||visualLight==='dim'&&!(Number.isFinite(visualDistanceFt)&&visualDistanceFt<=(E?.darkvisionFt(actor)||0)&&(E?.darkvisionFt(actor)||0)>0)&&!actor.features?.feats?.some(f=>f.id==='skulker')))||noisyArmor||kind!=='save'&&hex?.ability===testedAbility||(kind!=='save'&&poisoned(actor))||(kind==='save'&&id==='dex'&&restrained(actor))};
 }
 function testD20(sheet,kind,id,{dc,random=Math.random,dice:physicalDice,...options}={}){
  if(!int(dc,1,100))throw Error('DND_DC_INVALID');
  const {advantage,disadvantage}=testFlags(sheet,kind,id,options);
  let resolved;
  if(physicalDice!==undefined){
   const count=advantage!==disadvantage?2:1;
   if(!Array.isArray(physicalDice)||physicalDice.length!==count||!physicalDice.every(n=>int(n,1,20)))throw Error('DND_PHYSICAL_DICE_INVALID');
   resolved={roll:count===1?physicalDice[0]:advantage?Math.max(...physicalDice):Math.min(...physicalDice),dice:[...physicalDice]};
  }else resolved=rollD20({advantage,disadvantage,random});
  const {dice}=resolved;
  const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
  const ability=kind==='skill'?SKILLS[id]:kind==='tool'?options.ability:id,roll=kind==='save'?resolved.roll:E?.checkFloor(sheet,ability,resolved.roll)??resolved.roll;
  const mod=bonus(sheet,kind,id,options)+(E?.rollModifier(sheet,n=>1+Math.floor(random()*n),kind==='save'?'save':'check')||0),total=roll+mod;
  E?.consumeD20Edge(sheet);
  // 20/1 naturales automáticos sólo en tiradas de ataque, no en pruebas ni salvaciones.
  return Object.freeze({kind,id,roll,dice,modifier:mod,total,dc,success:rules.d20Success({roll,modifier:mod,dc})});
 }
 // Un usuario o director crea cada ficha. Nada asigna Guerrero ni estadísticas por defecto
 // a una partida: el formulario debe solicitar clase, atributos y recursos.
 function createCharacter(input={}){
  const {name,classId,level,abilities,hp,maxHp=hp,armorClass,
   speedFt=30,hitDice,saveProficiencies=[],skillProficiencies=[],
   expertise=[],attacks,activeAttackId=attacks?.[0]?.id,
   backgroundId='custom',speciesId='custom',temporaryHp=0,
   spellcasting=null,features={},tools=[],languages=[],inventory,
   deathSaves={successes:0,failures:0},conditions=[],exhaustion=0,
   senses={},heroicInspiration=false}=input;
  if(typeof name!=='string'||!name.trim()||name.length>100||
   typeof classId!=='string'||!/^[a-z][a-z0-9-]{0,79}$/.test(classId)||
   !int(level,1,20)||!abilities||!ABILITIES.every(k=>int(abilities[k],1,30))||
   !int(hp,1,100000)||!int(maxHp,hp,100000)||!int(armorClass,1,100)||
   !int(speedFt,0,1000)||!hitDice||!int(hitDice.sides,2,100)||
   !int(hitDice.total,1,20)||!int(hitDice.available,0,hitDice.total)||
   !Array.isArray(attacks)||!attacks.length||
   !Array.isArray(saveProficiencies)||!Array.isArray(skillProficiencies)||
   !Array.isArray(expertise))throw Error('DND_CHARACTER_INPUT_INVALID');
  const clone=v=>JSON.parse(JSON.stringify(v));
  const p={kind:'dnd-character-2024-v1',rules:'srd-5.2.1',name:name.trim(),
   classId,level,backgroundId,speciesId,abilities:clone(abilities),
   saveProficiencies:clone(saveProficiencies),skillProficiencies:clone(skillProficiencies),
   expertise:clone(expertise),tools:clone(tools),languages:clone(languages),
   hp,maxHp,temporaryHp,armorClass,speedFt,hitDice:clone(hitDice),
   attacks:clone(attacks),activeAttackId,features:clone(features),...(inventory!==undefined?{inventory:clone(inventory)}:{}),
   spellcasting:clone(spellcasting),deathSaves:clone(deathSaves),
   conditions:clone(conditions),exhaustion,senses:clone(senses),heroicInspiration};
  if(!valid(p))throw Error('DND_CHARACTER_INPUT_INVALID');
  return p;
 }
 function createUnassigned(){
  return createCharacter({name:'Ficha sin asignar',classId:'unassigned',level:1,
   abilities:Object.fromEntries(ABILITIES.map(k=>[k,10])),hp:1,armorClass:10,
   hitDice:{sides:6,total:1,available:1},
   attacks:[{id:'unarmed',name:'Sin armas',ability:'str',damageCount:1,
    damageDie:2,damageType:'bludgeoning',rangeFt:5,proficient:true}]});
 }
 function createPilot(){
  // Guerrero 1 (matriz estándar + trasfondo Soldado: FUE +2, CON +1).
  // Estilo Defensa con cota de malla: CA 16+1. Sin PE general.
  return {
   kind:'dnd-character-2024-v1',rules:'srd-5.2.1',
   classId:'fighter',level:1,backgroundId:'soldier',speciesId:'human',
   abilities:{str:17,dex:14,con:14,int:8,wis:10,cha:12},
   saveProficiencies:['str','con'],
   skillProficiencies:['athletics','intimidation','insight','perception',
    'medicine','acrobatics','survival','investigation'],
   expertise:[],tools:['gaming_set'],languages:['common','elvish','dwarvish'],
   hp:12,maxHp:12,temporaryHp:0,armorClass:17,speedFt:30,
   hitDice:{sides:10,total:1,available:1},
   attacks:[
    {id:'flail',name:'Mayal',ability:'str',damageCount:1,damageDie:8,damageType:'bludgeoning',rangeFt:5,proficient:true},
    {id:'greatsword',name:'Espadón',ability:'str',heavy:true,damageCount:2,damageDie:6,damageType:'slashing',rangeFt:5,proficient:true},
    {id:'javelin',name:'Jabalina',ability:'str',damageCount:1,damageDie:6,damageType:'piercing',rangeFt:30,longRangeFt:120,proficient:true}
   ],
   activeAttackId:'flail',
   features:{fightingStyle:'defense',originFeat:'savageAttacker',
    humanOriginFeat:'skilled',humanSkillful:'medicine',humanResourceful:true,
    secondWind:{current:2,max:2},weaponMastery:['flail','greatsword','javelin']},
   spellcasting:null, // Únicamente las clases/capacidades con magia poseen espacios de conjuro.
   deathSaves:{successes:0,failures:0},conditions:[],exhaustion:0,
   senses:{darkvisionFt:0},heroicInspiration:false
  };
 }
 function validInventory(value){
  return !!value&&value.version===1&&Array.isArray(value.items)&&value.items.length<=500&&
   value.items.every(i=>i&&typeof i.id==='string'&&/^[a-zA-Z][a-zA-Z0-9-]{0,79}$/.test(i.id)&&int(i.quantity,0,100000)&&Array.isArray(i.sources)&&i.sources.every(s=>['class','background','dm','pact'].includes(s)))&&
   new Set(value.items.map(i=>i.id)).size===value.items.length&&value.coins&&
   ['cp','sp','ep','gp','pp'].every(k=>int(value.coins[k],0,100000000));
 }
 function validCapacityUses(p){if(p?.features?.capacityUses===undefined)return true;if(!capacities||!p.features.capacityUses||Array.isArray(p.features.capacityUses)||typeof p.features.capacityUses!=='object')return false;try{return Object.values(p.features.capacityUses).every(n=>Number.isSafeInteger(n)&&n>=0)&&!!capacities.balances(p);}catch{return false;}}
 function valid(p){
  return p&&p.kind==='dnd-character-2024-v1'&&p.rules==='srd-5.2.1'&&
   typeof p.classId==='string'&&int(p.level,1,20)&&
   p.abilities&&ABILITIES.every(k=>int(p.abilities[k],1,30))&&
   ['saveProficiencies','skillProficiencies','expertise'].every(k=>Array.isArray(p[k]))&&
   p.saveProficiencies.every(k=>ABILITIES.includes(k))&&
   p.skillProficiencies.every(k=>Object.hasOwn(SKILLS,k))&&
   p.expertise.every(k=>Object.hasOwn(SKILLS,k))&&
   int(p.hp,0,100000)&&int(p.maxHp,1,100000)&&p.hp<=p.maxHp&&
   int(p.temporaryHp,0,100000)&&int(p.armorClass,1,100)&&
   int(p.speedFt,0,1000)&&Array.isArray(p.attacks)&&
   p.attacks.length>0&&p.attacks.every(a=>typeof a.id==='string'&&
    ABILITIES.includes(a.ability)&&int(a.damageCount,1,20)&&int(a.damageDie,2,100)&&
    typeof a.damageType==='string'&&int(a.rangeFt,1,1000)&&(!arms?.isGamePowder(a)||arms.validGamePowder(a)))&&
   p.attacks.some(a=>a.id===p.activeAttackId)&&
   p.hitDice&&int(p.hitDice.sides,2,100)&&int(p.hitDice.total,1,20)&&
   int(p.hitDice.available,0,p.hitDice.total)&&
   p.deathSaves&&int(p.deathSaves.successes,0,3)&&int(p.deathSaves.failures,0,3)&&
   Array.isArray(p.conditions)&&int(p.exhaustion,0,6)&&
   (p.inventory===undefined||validInventory(p.inventory))&&
   (p.spellcasting===null||typeof p.spellcasting==='object')&&validCapacityUses(p);
 }
 // One damage descriptor serves weapons, configured traits and configured spells.
 function damageRange({damageCount,damageDie,damageBonus=0}={}){
  if(!int(damageCount,1,100)||!int(damageDie,2,100)||!int(damageBonus,-100,100))throw Error('DND_DAMAGE_INVALID');
  return Object.freeze({min:Math.max(0,damageCount+damageBonus),max:Math.max(0,damageCount*damageDie+damageBonus),
   dice:damageCount+'D'+damageDie+(damageBonus===0?'':(damageBonus>0?' + ':' − ')+Math.abs(damageBonus))});
 }
 function addTavernAttacks(attacks){
  const fist=attacks.find(a=>a.id==='unarmed');
  if(fist)fist.damageDie=Math.max(4,fist.damageDie);
  else attacks.push({id:'unarmed',name:'Golpe sin armas',ability:'str',damageCount:1,damageDie:4,damageType:'bludgeoning',rangeFt:5,proficient:true,natural:true});
  for(const [type,label]of [['bludgeoning','contundente'],['slashing','cortante'],['piercing','perforante']]){
   for(const ranged of [false,true]){
    const id='improvised-'+type+(ranged?'-thrown':'');
    if(!attacks.some(a=>a.id===id))attacks.push({id,improvised:true,ranged,name:'Objeto improvisado '+label+(ranged?' · lanzado':''),ability:'str',
     damageCount:1,damageDie:4,damageType:type,rangeFt:ranged?20:5,...(ranged?{longRangeFt:60}:{}),proficient:true});
   }
  }
 }
 const rangedLong=Object.freeze({dart:60,sling:120,shortbow:320,longbow:600,
  lightCrossbow:320,handCrossbow:120,heavyCrossbow:400,blowgun:100,net:15});
 const bladesongActive=actor=>{
  const outfit=actor.features?.creation?.input,armor=rules.armor[outfit?.armorId];
  return !!actor.bladesong&&actor.features?.class?.subclassId==='bladesinging'&&actor.level>=2&&actor.hp>0&&!outfit?.shield&&!['medium','heavy'].includes(armor?.type)&&!actor.conditions?.some(x=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(x));
 };
 const kenseiParryActive=actor=>{
  if(!actor.agileParry||actor.features?.class?.subclassId!=='kensei'||actor.level<3)return false;
  const chosen=actor.features.class.choices?.kenseiWeapons||[];
  return (arms?.held(actor)||[]).some(id=>chosen.includes(id)&&actor.attacks?.some(w=>w.id===id&&!rangedAttack(w)));
 };
 const enchantmentKnown=(actor,id)=>actor.classId==='artificer'&&actor.level>=(id==='repulsion-shield'?6:2)&&actor.features?.class?.choices?.defenseInfusions?.includes(id)===true;
 const enchantmentOptions=(actor,kind)=>{
  const weapon=id=>actor.attacks?.find(w=>w.id===id&&!w.natural&&!w.improvised&&!w.magical&&!w.magicBonus&&id!==actor.pactWeaponId);
  const armor=id=>id!=='none'&&rules.armor[id]?.type!=='none'&&Object.hasOwn(rules.armor,id);
  if(kind==='forge'&&!(actor.features?.class?.subclassId==='forge'&&actor.level>=1)||kind!=='forge'&&!enchantmentKnown(actor,kind))return [];
  return (actor.inventory?.items||[]).filter(i=>i.quantity===1&&!i.magical&&!i.magicBonus&&
    (kind==='forge'?(armor(i.id)||weapon(i.id)):kind==='enhanced-defense'?(armor(i.id)||i.id==='shield'||i.id==='wooden-shield'):kind==='repulsion-shield'&&['shield','wooden-shield'].includes(i.id))).map(i=>i.id);
 };
 const activeEnchantment=(actor,kind)=>{
  const entry=actor.features?.defenseEnchantments?.[kind];
  return entry&&enchantmentOptions(actor,kind).includes(entry.itemId)?entry:null;
 };
 const enchantedShield=(actor,kind)=>{
  const entry=activeEnchantment(actor,kind);
  if(!actor.features?.creation?.input?.shield||!entry||!['shield','wooden-shield'].includes(entry.itemId))return false;
  return (actor.inventory?.items||[]).filter(i=>['shield','wooden-shield'].includes(i.id)&&i.quantity>0).reduce((n,i)=>n+i.quantity,0)===1;
 };
 function rechargeRepulsionShield(actor,now,roll){
  const entry=activeEnchantment(actor,'repulsion-shield'),dawn=Math.floor((now-360)/1440);
  if(!entry||!Number.isFinite(now)||!Number.isSafeInteger(entry.dawn)||dawn<=entry.dawn)return false;
  for(let i=entry.dawn;i<dawn&&entry.charges<4;i++){const face=roll(4);if(!int(face,1,4))throw Error('DND_DICE_OUT_OF_RANGE');entry.charges=Math.min(4,entry.charges+face);}
  entry.dawn=dawn;return true;
 }
 function spendRepulsionShield(actor){
  const entry=activeEnchantment(actor,'repulsion-shield');
  if(!enchantedShield(actor,'repulsion-shield')||!int(entry?.charges,1,4))throw Error('DND_ENCHANTMENT');
  entry.charges--;return entry.charges;
 }
 function enchantAtRest(actor,selection,now){
  if(!selection||!Number.isFinite(now))throw Error('DND_ENCHANTMENT');
  const result=JSON.parse(JSON.stringify(actor)),old=actor.features?.defenseEnchantments||{},next={};
  for(const kind of ['forge','enhanced-defense','repulsion-shield']){
   const id=selection[kind];if(id==null||id==='')continue;
   if(!enchantmentOptions(actor,kind).includes(id)||Object.values(next).some(x=>x.itemId===id))throw Error('DND_ENCHANTMENT');
   next[kind]=old[kind]?.itemId===id?JSON.parse(JSON.stringify(old[kind])):{itemId:id,...(kind==='repulsion-shield'?{charges:4,dawn:Math.floor((now-360)/1440)}:{})};
  }
  result.features={...result.features,defenseEnchantments:next};return result;
 }
 const effectiveArmorClass=actor=>{
  const outfit=actor.features?.creation?.input,fx=actor.warlockEffects||{},sub=actor.features?.class?.subclassId;
  const armored=!!outfit?.armorId&&outfit.armorId!=='none',armor=rules.armor[outfit?.armorId],shield=outfit?.shield===true;
  const magic=(actor.invocationEffects?.['mage-armor']||fx['mage-armor'])&&!armored;
  const mod=id=>Math.floor(((actor.abilities?.[id]??10)-10)/2);
  const capable=actor.hp>0&&!actor.conditions?.some(x=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(x));
  let total=magic?Math.max(actor.armorClass,13+mod('dex')+(shield?2:0)+(actor.features?.race?.armorBonus||0)):actor.armorClass;
  if(sub==='forge'&&actor.level>=6&&armor?.type==='heavy')total++;
  if(bladesongActive(actor))total+=Math.max(1,mod('int'));
  if(kenseiParryActive(actor))total+=2;
  if(armored&&activeEnchantment(actor,'forge')?.itemId===outfit.armorId)total++;
  if(armored&&activeEnchantment(actor,'enhanced-defense')?.itemId===outfit.armorId||enchantedShield(actor,'enhanced-defense'))total+=actor.level>=10?2:1;
  if(enchantedShield(actor,'repulsion-shield'))total++;
  if(actor.shellDefense&&actor.features?.race?.traits?.includes('tortle-shell'))total+=4;
  if(sub==='swords'&&actor.level>=3&&Number.isSafeInteger(actor.defensiveFlourish?.face)&&actor.defensiveFlourish.face>=1&&actor.defensiveFlourish.face<=12)total+=actor.defensiveFlourish.face;
  if(sub==='war-magic'&&actor.level>=10&&actor.spellcasting?.concentration&&capable)total+=2;
  const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
  total+=(E?.armorBonus(actor)||0)+(arms?.armorBonus(actor)||0)+(fx['shield-of-faith']?2:0)+(fx.haste?2:0)+(fx['warding-bond']?1:0)+(fx.shield?5:0)-(fx.slow?2:0);
  if(fx.barkskin)total=Math.max(16,total);
  return Math.max(1,total);
 };
 const rangedWeapon=weapon=>!!weapon&&Object.hasOwn(rangedLong,weapon.id);
 const rangedAttack=weapon=>!!weapon&&(rangedWeapon(weapon)||weapon.ranged===true||Number.isFinite(weapon.longRangeFt));
 const versatile=Object.freeze({battleaxe:10,longsword:10,warhammer:10,quarterstaff:8,spear:8,trident:8});
 function attack(sheet,id=sheet.activeAttackId,{offHand=false}={}){
  if(!valid(sheet))throw Error('DND_SHEET_INVALID');
  const weapon=sheet.attacks.find(x=>x.id===id);
  if(!weapon)throw Error('DND_WEAPON_UNKNOWN');
  const ability=weapon.finesse===true?(sheet.abilities.dex>sheet.abilities.str?'dex':'str'):weapon.ability;
  const m=modifier(sheet.abilities[ability]);
  const styles=[...(sheet.features?.class?.styles||[]),...(sheet.features?.feats||[]).map(f=>f.style)],twoWeapon=styles.includes('two-weapon-fighting');
  const grip=sheet.twoHandGrip===id&&!sheet.features?.creation?.input?.shield&&arms?.held(sheet).filter(Boolean).length===1&&
    arms.held(sheet).includes(id)?versatile[id]:0;
  const dueling=!grip&&styles.includes('dueling')&&weapon.id!=='unarmed'&&(!arms?.managed(sheet)||arms.held(sheet).filter(Boolean).length===1)&&weapon.ranged!==true&&!weapon.natural&&!weapon.improvised&&!weapon.twoHanded&&sheet.activeAttackId===id;
  const unarmed=weapon.id==='unarmed'&&styles.includes('unarmed-fighting'),usesArms=arms?.held(sheet).some(Boolean)||sheet.features?.creation?.input?.shield===true;
  const damageDie=unarmed?Math.max(usesArms?6:8,weapon.damageDie):grip||weapon.damageDie;
  const forge=activeEnchantment(sheet,'forge')?.itemId===id?1:0;
  const extra=(weapon.altered===true&&sheet.warlockEffects?.['alter-self']?.form==='weapons'?1:0)+forge;
  const improved=sheet.pactWeaponId===id&&sheet.features?.class?.choices?.pact==='blade'&&
   (sheet.features?.class?.choices?.invocations?.includes('improved-pact-weapon')||sheet.features?.feats?.some(f=>f.invocation==='improved-pact-weapon'))&&
   !weapon.magicBonus?1:0;
  const damageBonus=extra+improved+(offHand&&weapon.offHandModifier!==true&&!twoWeapon?Math.min(0,m):m)+(dueling&&!offHand?2:0);
  const result={id,weaponName:weapon.name,hitDie:20,ability,
   magical:!!forge||weapon.magical===true||sheet.pactWeaponId===id&&sheet.features?.class?.choices?.pact==='blade',disadvantage:weapon.heavy===true&&(sheet.features?.race?.edition==='2014'?sheet.features.race.size==='small':sheet.abilities[weapon.ranged===true?'dex':'str']<13),
   attackBonus:Number.isFinite(weapon.formAttack)?weapon.formAttack:m+extra+improved+((arms?.isGamePowder(weapon)?sheet.features?.feats?.some(f=>f.id==='gunner'):weapon.proficient)?proficiency(sheet.level):0)+(styles.includes('archery')&&weapon.ranged===true&&!weapon.improvised?2:0),
   damageBonus:Number.isFinite(weapon.formDamage)?weapon.formDamage:damageBonus,damageCount:weapon.damageCount,damageDie,twoHanded:weapon.twoHanded===true||!!grip,
   range:damageRange({...weapon,damageDie,damageBonus}),
   offHand:!offHand&&weapon.light===true?attack(sheet,id,{offHand:true}):null,
   damageType:weapon.damageType,ranged:rangedAttack(weapon),rangeFt:weapon.rangeFt,longRangeFt:weapon.longRangeFt||rangedLong[id]||null};
  const W=typeof module==='object'&&module.exports?require('./fh-dnd-weapon-spells.js'):globalThis.FHDndWeaponSpells;return Object.freeze(W?W.profile(sheet,result,weapon,{offHand,twoWeapon}):result);
 }
 function damageEntries(sheet){
  const entries=[];
  // Explicit descriptors only: do not guess spell formulas from names or free text.
  for(const [kind,list]of [['trait',sheet.features?.damage],['spell',sheet.spellcasting?.spells]]){
   if(!Array.isArray(list))continue;
   for(const entry of list){
    if(!entry||typeof entry.name!=='string')continue;
    try{entries.push(Object.freeze({...entry,kind,range:damageRange(entry)}));}catch{}
   }
  }
  return entries;
 }
 function overview(sheet){
  if(!valid(sheet))throw Error('DND_SHEET_INVALID');
  return Object.freeze({name:sheet.name||'Personaje',classId:sheet.classId,level:sheet.level,backgroundId:sheet.backgroundId,
   abilities:Object.fromEntries(ABILITIES.map(id=>[id,{score:sheet.abilities[id],modifier:modifier(sheet.abilities[id])}])),
   proficiency:proficiency(sheet.level),armorClass:effectiveArmorClass(sheet),
   initiative:modifier(sheet.abilities.dex)+(sheet.features?.race?.initiativeProficiency?2+Math.floor((sheet.level-1)/4):0)+(sheet.features?.feats||[]).reduce((n,f)=>n+(f.initiative||0),0),speedFt:sheet.speedFt,
   hp:sheet.hp,maxHp:sheet.maxHp,temporaryHp:sheet.temporaryHp,
   hitDice:{...sheet.hitDice},
   saves:Object.fromEntries(ABILITIES.map(id=>[id,bonus(sheet,'save',id)])),
   skills:Object.fromEntries(Object.keys(SKILLS).map(id=>[id,bonus(sheet,'skill',id)])),
   passivePerception:10+bonus(sheet,'skill','perception')+(sheet.features?.feats||[]).reduce((n,f)=>n+(f.passive||0),0),passiveInvestigation:10+bonus(sheet,'skill','investigation')+(sheet.features?.feats||[]).reduce((n,f)=>n+(f.passive||0),0),
   attacks:sheet.attacks.map(w=>attack(sheet,w.id)),
   ...(sheet.inventory?{inventory:sheet.inventory}:{}),damageEntries:damageEntries(sheet),features:sheet.features,spellcasting:sheet.spellcasting});
 }
 return Object.freeze({ABILITIES,SKILLS,modifier,proficiency,bonus,trainedTool,rollD20,testD20,testFlags,poisoned,rangedWeapon,rangedAttack,versatile,infernalPoisonSave,dragonClawsExtended,canUseActor,restrained,dodgeEligible,dodgeActive,
  createCharacter,createUnassigned,createPilot,valid,validInventory,addTavernAttacks,attack,damageRange,damageEntries,effectiveArmorClass,bladesongActive,kenseiParryActive,enchantmentKnown,enchantmentOptions,activeEnchantment,enchantedShield,rechargeRepulsionShield,spendRepulsionShield,enchantAtRest,hitChance:(modifier,dc,disadvantage=false)=>rules.d20Chance({modifier,dc,attack:true,strictArmorClass:true,disadvantage}),overview});
});
