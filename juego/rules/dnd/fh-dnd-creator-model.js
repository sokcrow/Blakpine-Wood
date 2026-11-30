/* Construcción de fichas base de nivel 1, sin DOM ni almacenamiento. */
(function(root,factory){const node=typeof module==='object'&&module.exports;const api=factory(node?require('./fh-dnd-rules.js'):root.FHDndRules,node?require('./fh-dnd-sheet.js'):root.FHDndSheet);if(node)module.exports=api;else root.FHDndCreatorModel=api;})(typeof globalThis!=='undefined'?globalThis:this,function(R,S){
 'use strict';const fail=code=>{throw Error(code);};const own=(map,id)=>Object.hasOwn(map,id)?map[id]:null;
 const weapons=Object.freeze({
  dagger:{die:4,ability:'finesse',type:'piercing',simple:true,light:true,range:5},quarterstaff:{die:6,ability:'str',type:'bludgeoning',simple:true,range:5},mace:{die:6,ability:'str',type:'bludgeoning',simple:true,range:5},spear:{die:6,ability:'str',type:'piercing',simple:true,range:5},shortbow:{twoHanded:true,die:6,ability:'dex',type:'piercing',simple:true,range:80},lightCrossbow:{twoHanded:true,die:8,ability:'dex',type:'piercing',simple:true,range:80},longsword:{die:8,ability:'str',type:'slashing',range:5},greataxe:{heavy:true,twoHanded:true,die:12,ability:'str',type:'slashing',range:5},rapier:{die:8,ability:'finesse',type:'piercing',range:5},shortsword:{die:6,ability:'finesse',type:'piercing',light:true,range:5},unarmed:{die:6,ability:'str',type:'bludgeoning',simple:true,range:5}
 });
 function weaponAllowed(classId,id){const w=own(weapons,id);if(id==='unarmed')return classId==='monk';return !!w&&(w.simple||['barbarian','fighter','paladin','ranger'].includes(classId)||classId==='rogue'&&(w.ability==='finesse'||w.light)||classId==='monk'&&w.light);}
 function initial(){return {name:'',level:1,classId:'',speciesId:'',backgroundId:'',method:'standard-array',abilities:{str:15,dex:14,con:13,int:12,wis:10,cha:8},bonusMode:'two-one',plusTwo:'',plusOne:'',skills:[],humanSkill:'',expertise:[],armorId:'none',shield:false,defenseMode:'armor',weaponId:'quarterstaff'};}
 function create(input,text={}){
  if(input.level!==1)fail('DND_GUIDED_LEVEL_ONE_ONLY');
  const klass=own(R.classes,input.classId),species=own(R.species,input.speciesId),background=own(R.backgrounds,input.backgroundId);
  if(!klass)fail('DND_CLASS_UNKNOWN');if(!species)fail('DND_SPECIES_UNKNOWN');if(!background)fail('DND_BACKGROUND_UNKNOWN');
  if(typeof input.name!=='string'||!input.name.trim()||input.name.trim().length>100)fail('DND_NAME_INVALID');
  const budget=R.abilityBudget(input.abilities,input.method);if(budget.remaining!==0)fail('DND_POINT_BUY_UNSPENT');const scores={...input.abilities};
  if(input.bonusMode==='three-one')for(const id of background.abilities)scores[id]++;
  else if(input.bonusMode==='two-one'&&input.plusTwo!==input.plusOne&&background.abilities.includes(input.plusTwo)&&background.abilities.includes(input.plusOne)){scores[input.plusTwo]+=2;scores[input.plusOne]++;}
  else fail('DND_BACKGROUND_BONUS_INVALID');
  const chosen=input.skills;
  if(!Array.isArray(chosen)||chosen.length!==klass.skillCount||new Set(chosen).size!==chosen.length||!chosen.every(id=>klass.skills.includes(id)&&!background.skills.includes(id)))fail('DND_CLASS_SKILLS_INVALID');
  const skills=[...background.skills,...chosen];
  if(input.speciesId==='human'){
   if(!R.skillIds.includes(input.humanSkill)||skills.includes(input.humanSkill))fail('DND_HUMAN_SKILL_INVALID');skills.push(input.humanSkill);
  }
  const expertise=input.expertise||[];
  if(input.classId==='rogue'?(expertise.length!==2||new Set(expertise).size!==2||!expertise.every(id=>skills.includes(id))):expertise.length!==0)fail('DND_EXPERTISE_INVALID');
  const armor=own(R.armor,input.armorId);
  if(!armor||armor.type!=='none'&&!klass.armor.includes(armor.type)||input.shield&&!klass.armor.includes('shield'))fail('DND_ARMOR_TRAINING');
  if(input.defenseMode!=='armor'&&(input.defenseMode!==input.classId||input.armorId!=='none'||!['monk','barbarian'].includes(input.classId)))fail('DND_BUILD_DEFENSE_INVALID');
  const ac=R.armorClass({mode:input.defenseMode,armorId:input.armorId,dexterity:scores.dex,constitution:scores.con,wisdom:scores.wis,shield:input.shield});
  const hd=R.playerHitDice({classId:input.classId,level:1,constitution:scores.con,extraPerLevel:species.hpPerLevel||0});
  if(!weaponAllowed(input.classId,input.weaponId))fail('DND_WEAPON_UNKNOWN');const w=weapons[input.weaponId];
  if(w.twoHanded&&input.shield)fail('DND_WEAPON_SHIELD_CONFLICT');
  const finesse=w.ability==='finesse'||input.classId==='monk'&&w.range===5;
  const ability=finesse?(scores.dex>scores.str?'dex':'str'):w.ability;
  const attacks=[{id:input.weaponId,name:text.weaponNames?.[input.weaponId]||input.weaponId,ability,finesse,heavy:w.heavy===true,light:w.light===true,damageCount:1,damageDie:w.die,damageType:w.type,rangeFt:w.range,proficient:true}];
  const character=S.createCharacter({name:input.name.trim(),classId:input.classId,level:1,backgroundId:input.backgroundId,speciesId:input.speciesId,abilities:scores,hp:hd.hp,armorClass:ac.value,speedFt:species.speed-(armor.strength&&scores.str<armor.strength?10:0),hitDice:{sides:hd.sides,total:1,available:1},saveProficiencies:klass.saves,skillProficiencies:skills,expertise,attacks,tools:[background.tool],features:{creation:{version:1,source:R.version,input:JSON.parse(JSON.stringify(input)),armor:ac,references:{backgroundFeat:background.feat,classId:input.classId,speciesId:input.speciesId},automation:['base-abilities','hp','ac','proficiencies'],pending:['class-actions','species-actions','feats','spellcasting','level-progression']} }});
  return {character,armor:ac,hitDice:hd,proficiency:R.proficiency(1)};
 }
 return Object.freeze({initial,create,weapons,weaponAllowed});
});
