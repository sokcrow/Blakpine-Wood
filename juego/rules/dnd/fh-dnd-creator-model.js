/* Construcción de fichas base de nivel 1, sin DOM ni almacenamiento. */
(function(root,factory){const node=typeof module==='object'&&module.exports;const api=factory(node?require('./fh-dnd-rules.js'):root.FHDndRules,node?require('./fh-dnd-sheet.js'):root.FHDndSheet,node?require('./fh-dnd-races.js'):root.FHDndRaces,node?require('./fh-dnd-backgrounds.js'):root.FHDndBackgrounds,node?require('./fh-dnd-ability-methods.js'):root.FHDndAbilityMethods,node?require('./fh-dnd-starting-equipment.js'):root.FHDndStartingEquipment,node?require('./fh-dnd-feats.js'):root.FHDndFeats,node?require('./fh-dnd-progression.js'):root.FHDndProgression,node?require('./fh-dnd-extra-spell-data.js'):root.FHDndContent2014);if(node)module.exports=api;else root.FHDndCreatorModel=api;})(typeof globalThis!=='undefined'?globalThis:this,function(R,S,A,B,V,K,F,P,D){
 'use strict';const fail=code=>{throw Error(code);};const own=(map,id)=>Object.hasOwn(map,id)?map[id]:null;
 const weapons=Object.freeze({
  ...K.weapons,battleaxe:{die:8,ability:'str',type:'slashing',range:5},warhammer:{die:8,ability:'str',type:'bludgeoning',range:5},handaxe:{die:6,ability:'str',type:'slashing',simple:true,light:true,range:5},lightHammer:{die:4,ability:'str',type:'bludgeoning',simple:true,light:true,range:5},longbow:{twoHanded:true,heavy:true,die:8,ability:'dex',type:'piercing',range:150},handCrossbow:{die:6,ability:'dex',type:'piercing',light:true,range:30},dagger:{die:4,ability:'finesse',type:'piercing',simple:true,light:true,range:5},quarterstaff:{die:6,ability:'str',type:'bludgeoning',simple:true,range:5},mace:{die:6,ability:'str',type:'bludgeoning',simple:true,range:5},spear:{die:6,ability:'str',type:'piercing',simple:true,range:5},shortbow:{twoHanded:true,die:6,ability:'dex',type:'piercing',simple:true,range:80},lightCrossbow:{twoHanded:true,die:8,ability:'dex',type:'piercing',simple:true,range:80},longsword:{die:8,ability:'str',type:'slashing',range:5},greataxe:{heavy:true,twoHanded:true,die:12,ability:'str',type:'slashing',range:5},rapier:{die:8,ability:'finesse',type:'piercing',range:5},shortsword:{die:6,ability:'finesse',type:'piercing',light:true,range:5},unarmed:{die:6,ability:'str',type:'bludgeoning',simple:true,range:5}
 });
 function weaponAllowed(classId,id,race=null){const w=own(weapons,id);if(id==='unarmed')return classId==='monk';return !!w&&!w.noDamage&&(race?.weapons.includes(id)||w.simple||['barbarian','fighter','paladin','ranger'].includes(classId)||classId==='rogue'&&(w.ability==='finesse'||w.light)||classId==='monk'&&w.light);}
 function initial({ancestryRules='2024',backgroundRules='legacy',startingEquipment=false}={}){return {...(startingEquipment?{equipmentMode:'class-kit-2014',equipmentChoices:{}}:{}),ancestryRules,backgroundRules,backgroundChoices:{languages:[],tools:[]},abilityRolls:null,customNote:'',subraceId:'',raceChoices:{abilities:[],languages:[],skills:[],tools:[],cantrip:'',ancestry:''},raceSkillReplacements:[],featSelections:[],name:'',portraitUrl:'',level:1,classId:'',speciesId:'',backgroundId:'',method:'standard-array',abilities:{str:15,dex:14,con:13,int:12,wis:10,cha:8},bonusMode:'two-one',plusTwo:'',plusOne:'',skills:[],humanSkill:'',expertise:[],armorId:'none',shield:false,defenseMode:'armor',weaponId:'quarterstaff'};}
 function readBackground(input,{validate=false,race=null}={}){
  if(input.backgroundRules==='2014'&&input.ancestryRules!=='2014')fail('DND_BACKGROUND_RULES_CONFLICT');
  if(input.backgroundRules==='2014'){if(validate)return B.resolve(input,{knownLanguages:race?.languages||[],knownTools:[...(race?.tools||[]),...P.baseTools(input)],languages:A.languages,spells:D.spells});const bg=B.configure(B.options(input.backgroundId),input.backgroundChoices);return {...bg,skills:[...bg.skills,...(bg.skillChoices?(input.backgroundChoices?.skills||[]):[])]};}
  if(input.backgroundRules&&input.backgroundRules!=='legacy')fail('DND_BACKGROUND_UNKNOWN');
  const old=own(R.backgrounds,input.backgroundId);return old?{...old,tools:[old.tool],languages:[]}:null;
 }
 function abilityBudget(input){return V.validate(input.abilities,input.method,{rolls:input.abilityRolls,attempts:input.abilityAttempts,assignment:input.abilityAssignment,customNote:input.customNote});}
 function skillContext(input){
  const bg=readBackground(input),race=input.ancestryRules==='2014'?A.options(input.speciesId,input.subraceId,input.raceChoices):null;
  const racial=race?.skills||[],background=bg?.skills||[],fixed=[...new Set([...background,...racial])];
  const restrictedDuplicates=race?.skillAllowed?[...new Set(input.raceChoices?.skills||[])].filter(id=>fixed.includes(id)||(input.skills||[]).includes(id)).length:0;
  return {fixed,background,racial,duplicates:background.filter(id=>racial.includes(id)).length+restrictedDuplicates};
 }
 function equipment(input){
  const origin=input.ancestryRules==='2014'?A.options(input.speciesId,input.subraceId,input.raceChoices):null,grants=P.equipmentGrants(input,origin);
  const race=origin?{...origin,armor:[...new Set([...origin.armor,...grants.armor])],weapons:[...new Set([...origin.weapons,...grants.weapons,...P.subclassWeapons(input)])]}:null;
  return {race,armor:[...new Set([...(R.classes[input.classId]?.armor||[]),...(race?.armor||[]),...P.training(input)])]};
 }
 function weaponCatalog(race=null){return {...weapons,...Object.fromEntries((race?.naturalAttacks||[]).map(a=>[a.id,{...a,natural:true,range:5}]))};}
 function defenseBase(input,scores,race=null){
  race=race||(input.ancestryRules==='2014'?A.options(input.speciesId,input.subraceId,input.raceChoices):null);
  if(input.defenseMode==='draconic'){if(P.subclass(input)?.id!=='draconic'||input.armorId!=='none')fail('DND_BUILD_DEFENSE_INVALID');return R.armorClass({mode:'mage-armor',dexterity:scores.dex,shield:input.shield});}
  if(race?.naturalArmor?.always)return R.armorClass({mode:'natural',base:race.naturalArmor.base,shield:input.shield});
  if(input.defenseMode==='racial'){if(!race?.naturalArmor||input.armorId!=='none')fail('DND_BUILD_DEFENSE_INVALID');return R.armorClass({mode:'natural',base:race.naturalArmor.base+(race.naturalArmor.ability?R.modifier(scores[race.naturalArmor.ability]):race.naturalArmor.dex?R.modifier(scores.dex):0),shield:input.shield});}
  if(input.defenseMode!=='armor'&&(input.defenseMode!==input.classId||input.armorId!=='none'||!['monk','barbarian'].includes(input.classId)))fail('DND_BUILD_DEFENSE_INVALID');
  return R.armorClass({mode:input.defenseMode,armorId:input.armorId,dexterity:scores.dex,constitution:scores.con,wisdom:scores.wis,shield:input.shield});
 }
 function defense(input,scores,race=null){race=race||(input.ancestryRules==='2014'?A.options(input.speciesId,input.subraceId,input.raceChoices):null);const ac=defenseBase(input,scores,race);if(race?.armorBonus){ac.value+=race.armorBonus;ac.parts.push(race.armorBonus);}return ac;}
 function create(input,text={},{ownedDefense=null}={}){
  if(input.level!==1)fail('DND_GUIDED_LEVEL_ONE_ONLY');
  const edition=input.ancestryRules||'2024';if(!['2014','2024'].includes(edition))fail('DND_ANCESTRY_RULES_INVALID');
  const race=edition==='2014'?A.resolve(input,{level:input.level}):null;
  const klass=own(R.classes,input.classId),species=race?{speed:race.speedFt,hpPerLevel:race.hpPerLevel}:own(R.species,input.speciesId),backgroundData=readBackground(input,{validate:true,race});
  if(!klass)fail('DND_CLASS_UNKNOWN');if(!species)fail('DND_SPECIES_UNKNOWN');if(!backgroundData)fail('DND_BACKGROUND_UNKNOWN');
  if(typeof input.name!=='string'||!input.name.trim()||input.name.trim().length>100)fail('DND_NAME_INVALID');
  const budget=abilityBudget(input);if(budget.remaining!==0)fail('DND_POINT_BUY_UNSPENT');const scores={...input.abilities};
  if(race)for(const [id,n]of Object.entries(race.bonuses))scores[id]+=n;
  else if(input.bonusMode==='three-one')for(const id of backgroundData.abilities)scores[id]++;
  else if(input.bonusMode==='two-one'&&input.plusTwo!==input.plusOne&&backgroundData.abilities.includes(input.plusTwo)&&backgroundData.abilities.includes(input.plusOne)){scores[input.plusTwo]+=2;scores[input.plusOne]++;}
  else fail('DND_BACKGROUND_BONUS_INVALID');
  if(race?.maxAbility&&R.abilities.some(id=>scores[id]>race.maxAbility))fail('DND_RACE_MAX_ABILITY');
  if(!R.abilities.every(id=>Number.isSafeInteger(scores[id])&&scores[id]>=1&&scores[id]<=30))fail('DND_FINAL_ABILITIES_INVALID');
  if(race&&backgroundData.resistances)race.resistances=[...new Set([...race.resistances,...backgroundData.resistances])];
  const chosen=input.skills,context=skillContext(input);
  if(!Array.isArray(chosen)||chosen.length!==klass.skillCount||new Set(chosen).size!==chosen.length||!chosen.every(id=>klass.skills.includes(id)&&!context.fixed.includes(id)))fail('DND_CLASS_SKILLS_INVALID');
  const skills=[...context.fixed,...chosen];
  if(race){
   if(!race.skillAllowed&&race.skills.some(id=>!context.racial.includes(id)&&skills.includes(id)))fail('DND_RACE_SKILLS_INVALID');
   skills.push(...race.skills.filter(id=>!skills.includes(id)));
   const replacements=input.raceSkillReplacements||[];
   if(replacements.length!==context.duplicates||new Set(replacements).size!==replacements.length||!replacements.every(id=>R.skillIds.includes(id)&&!skills.includes(id)))fail('DND_RACE_REPLACEMENT_INVALID');
   skills.push(...replacements);
  }
  if(!race&&input.speciesId==='human'){
   if(!R.skillIds.includes(input.humanSkill)||skills.includes(input.humanSkill))fail('DND_HUMAN_SKILL_INVALID');skills.push(input.humanSkill);
  }
  const expertise=[...(input.expertise||[])];
  if(input.classId==='rogue'?(expertise.length!==2||new Set(expertise).size!==2||!expertise.every(id=>skills.includes(id))):expertise.length!==0)fail('DND_EXPERTISE_INVALID');
  const selections=input.featSelections||[];
  if(!Array.isArray(selections)||selections.length!==(race?.featSlots||0))fail('DND_FEAT_COUNT');
  if(selections.some(f=>f?.id===backgroundData.feat))fail('DND_FEAT_DUPLICATE');
  const granted=backgroundData.featSelection?[backgroundData.featSelection]:[];
  const feats=[...granted,...selections].map(selection=>F.resolve(selection,{...P.featContext(input,race,1,{scores,backgroundSpells:backgroundData.spells||[]}),skills,expertise,tools:[...backgroundData.tools,...(race?.tools||[]),...P.baseTools(input)],languages:[...backgroundData.languages,...(race?.languages||[])]}));
  for(const feat of feats){for(const [id,n]of Object.entries(feat.bonuses))scores[id]+=n;skills.push(...feat.skills);expertise.push(...feat.expertise);if(race){race.armor=[...new Set([...race.armor,...(feat.armor||[])])];race.weapons=[...new Set([...race.weapons,...(feat.weapons||[])])];race.resistances=[...new Set([...race.resistances,...feat.resistances])];race.speedFt+=feat.speedFt;if(feat.naturalArmor)race.naturalArmor=feat.naturalArmor;if(feat.naturalAttack)race.naturalAttacks=[...(race.naturalAttacks||[]),feat.naturalAttack];}}
  const featHp=feats.reduce((n,f)=>n+f.hpPerLevel,0);
  if(input.equipmentMode&&input.equipmentMode!=='class-kit-2014')fail('DND_KIT_MODE_INVALID');
  // El equipo de destino puede depender de futuras mejoras en la ficha base reconstruida.
  // Las proficiencias del ataque base siguen utilizando solo la raza ya resuelta a nivel 1.
  const projected=equipment(input),kit=input.equipmentMode==='class-kit-2014'?K.resolve(input,backgroundData,{race:projected.race,training:projected.armor}):null;
  if(kit&&((input.armorId!=='none'&&!K.ownedArmor(ownedDefense||kit.inventory).includes(input.armorId))||input.shield&&!K.hasShield(ownedDefense||kit.inventory)||input.weaponId!=='unarmed'&&!K.ownedWeapons(kit.inventory).includes(input.weaponId)&&!race?.naturalAttacks?.some(a=>a.id===input.weaponId)||input.weaponId==='unarmed'&&input.classId!=='monk'))fail('DND_KIT_NOT_OWNED');
  const armor=own(R.armor,input.armorId),training=projected.armor;
  if(!armor||armor.type!=='none'&&!training.includes(armor.type)||input.shield&&!training.includes('shield'))fail('DND_ARMOR_TRAINING');
  const ac=defense(input,scores,race);if(armor.type==='medium'&&R.modifier(scores.dex)>2&&feats.some(f=>f.id==='medium-armor-master'))ac.value++;if(feats.some(f=>f.style==='defense')&&input.armorId!=='none'){ac.value++;ac.parts.push(1);}
  const hd=R.playerHitDice({classId:input.classId,level:1,constitution:scores.con,extraPerLevel:(species.hpPerLevel||0)+(backgroundData.hpPerLevel||0)+featHp});
  if(!kit&&!weaponAllowed(input.classId,input.weaponId,projected.race)&&!race?.naturalAttacks?.some(a=>a.id===input.weaponId))fail('DND_WEAPON_UNKNOWN');
  const buildWeapons=weaponCatalog(race),naturalIds=(race?.naturalAttacks||[]).map(a=>a.id);
  const selectedWeapon=buildWeapons[input.weaponId];if(!selectedWeapon)fail('DND_WEAPON_UNKNOWN');
  if(selectedWeapon.twoHanded&&input.shield)fail('DND_WEAPON_SHIELD_CONFLICT');
  const attackIds=kit?[...naturalIds,...K.ownedWeapons(kit.inventory).filter(id=>!input.shield||!weapons[id].twoHanded),...(input.classId==='monk'?['unarmed']:[])]:[input.weaponId];
  const attacks=[...new Set(attackIds)].map(id=>{const w=buildWeapons[id];
   const monkWeapon=input.classId==='monk'&&w.range===5&&(!kit||input.armorId==='none'&&!input.shield&&(w.simple&&!w.twoHanded&&!w.heavy||id==='shortsword'||id==='unarmed'));
   const finesse=w.ability==='finesse'||!w.natural&&monkWeapon;
   const ability=finesse?(scores.dex>scores.str?'dex':'str'):w.ability;
   return {id,name:text.weaponNames?.[id]||id,ability,finesse,natural:w.natural===true||id==='unarmed',heavy:w.heavy===true,light:w.light===true,twoHanded:w.twoHanded===true,damageCount:w.count||1,damageDie:w.die,damageType:w.type,rangeFt:w.range,ranged:w.range>10,proficient:kit?(id==='unarmed'||w.natural||K.proficient(input.classId,id,race)):(w.natural||weaponAllowed(input.classId,id,race))};
  });
  if(feats.some(f=>f.id==='tavern-brawler'))S.addTavernAttacks(attacks);
  if(backgroundData.spells)backgroundData.spells=backgroundData.spells.map(spell=>({...spell,dc:8+R.modifier(scores[spell.ability])+R.proficiency(input.level),attackBonus:R.modifier(scores[spell.ability])+R.proficiency(input.level)}));
  const character=S.createCharacter({name:input.name.trim(),classId:input.classId,level:1,backgroundId:input.backgroundId,speciesId:input.speciesId,abilities:scores,hp:hd.hp,armorClass:ac.value,speedFt:(race?.speedFt||species.speed)-(armor.strength&&scores.str<armor.strength&&!race?.ignoreArmorSpeed?10:0),hitDice:{sides:hd.sides,total:1,available:1},saveProficiencies:[...new Set([...klass.saves,...feats.flatMap(f=>f.saves||[])])],skillProficiencies:skills,expertise,attacks,activeAttackId:input.weaponId,...(kit?{inventory:kit.inventory}:{}),tools:[...new Set([...backgroundData.tools,...(race?.tools||[]),...feats.flatMap(f=>f.tools)])],languages:[...new Set([...(race?.languages||[]),...backgroundData.languages,...feats.flatMap(f=>f.languages)])],senses:race?{darkvisionFt:race.darkvisionFt,...(feats.some(f=>f.devilsSightFt)?{devilsSightFt:120}:{})}:{},features:{...(feats.length?{feats:feats.map(feat=>({...feat,spells:feat.spells.map(spell=>({...spell,dc:8+R.modifier(scores[spell.ability])+2,attackBonus:R.modifier(scores[spell.ability])+2}))}))}:{}),...(backgroundData.feat&&!backgroundData.featSelection?{backgroundFeats:[{id:backgroundData.feat,source:backgroundData.source,resolution:backgroundData.feat==='tough'?'automatic':'dm'}]}:{}),...(kit?{startingEquipment:kit}:{}),...(input.backgroundRules==='2014'?{background:backgroundData}:{}),...(race?{race:{...race,...(race.feyStep?{feyStep:{...race.feyStep,dc:8+R.modifier(scores.cha)+R.proficiency(input.level)}}:{}),spells:A.spellcasting(race,scores,input.level),...(race.breath?{breath:{...race.breath,dc:8+R.modifier(scores.con)+R.proficiency(input.level)}}:{})}}:{}),creation:{version:1,source:race?A.version:R.version,input:JSON.parse(JSON.stringify(input)),armor:ac,references:{backgroundFeat:race||input.backgroundRules==='2014'?null:backgroundData.feat,raceRules:race?'2014':'2024',classId:input.classId,speciesId:input.speciesId},automation:['base-abilities','hp','ac','proficiencies'],pending:['class-actions','species-actions','feats','spellcasting','level-progression']} }});
  if(input.progression){const advanced=P.apply(character,input,text);return {character:advanced,armor:{...ac,value:advanced.armorClass},hitDice:advanced.hitDice,proficiency:R.proficiency(advanced.level)};}
  return {character,armor:ac,hitDice:hd,proficiency:R.proficiency(1)};
 }
 return Object.freeze({initial,create,weapons,weaponCatalog,defense,weaponAllowed,skillContext,equipment,background:readBackground,abilityBudget});
});
