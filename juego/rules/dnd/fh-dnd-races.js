/* Razas base 2014. Datos y elecciones puros; no consulta DOM ni fichas ajenas. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./fh-dnd-rules.js'):root.FHDndRules);if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndRaces=api;})(typeof globalThis!=='undefined'?globalThis:this,function(R){
 'use strict';
 const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o);}return o;};
 const own=(o,k)=>Object.hasOwn(o,k)?o[k]:null,copy=o=>JSON.parse(JSON.stringify(o)),fail=code=>{throw Error(code);};
 const languages=freeze(['common','dwarvish','elvish','giant','gnomish','goblin','halfling','orc','abyssal','celestial','draconic','deep-speech','infernal','primordial','sylvan','undercommon']);
 const cantrips=freeze(['acid-splash','blade-ward','chill-touch','dancing-lights','fire-bolt','friends','light','mage-hand','mending','message','minor-illusion','poison-spray','prestidigitation','ray-of-frost','shocking-grasp','true-strike']);
 const dragonAncestries=freeze({black:['acid','dex','line'],blue:['lightning','dex','line'],brass:['fire','dex','line'],bronze:['lightning','dex','line'],copper:['acid','dex','line'],gold:['fire','dex','cone'],green:['poison','con','cone'],red:['fire','dex','cone'],silver:['cold','con','cone'],white:['cold','con','cone']});
 const elfWeapons=['longsword','shortsword','shortbow','longbow'];
 const races=freeze({
  dragonborn:{bonuses:{str:2,cha:1},languages:['common','draconic'],traits:['draconic-ancestry','breath-weapon','damage-resistance']},
  dwarf:{bonuses:{con:2},speedFt:25,darkvisionFt:60,languages:['common','dwarvish'],weapons:['battleaxe','handaxe','lightHammer','warhammer'],ignoreArmorSpeed:true,resistances:['poison'],traits:['darkvision','dwarven-resilience','dwarven-combat-training','tool-proficiency','stonecunning'],variants:{hill:{bonuses:{wis:1},hpPerLevel:1,traits:['dwarven-toughness']},mountain:{bonuses:{str:2},armor:['light','medium'],traits:['dwarven-armor-training']}}},
  elf:{bonuses:{dex:2},darkvisionFt:60,languages:['common','elvish'],skills:['perception'],traits:['darkvision','keen-senses','fey-ancestry','trance'],variants:{high:{bonuses:{int:1},weapons:elfWeapons,extraLanguages:1,cantripChoice:true,traits:['elf-weapon-training','high-elf-cantrip']},wood:{bonuses:{wis:1},weapons:elfWeapons,speedFt:35,traits:['elf-weapon-training','mask-of-the-wild']},drow:{bonuses:{cha:1},darkvisionFt:120,weapons:['rapier','shortsword','handCrossbow'],traits:['sunlight-sensitivity','drow-magic','drow-weapon-training']}}},
  gnome:{bonuses:{int:2},size:'small',speedFt:25,darkvisionFt:60,languages:['common','gnomish'],traits:['darkvision','gnome-cunning'],variants:{forest:{bonuses:{dex:1},traits:['natural-illusionist','speak-with-small-beasts']},rock:{bonuses:{con:1},tools:['tinkers'],traits:['artificers-lore','tinker']}}},
  halfling:{bonuses:{dex:2},size:'small',speedFt:25,languages:['common','halfling'],traits:['lucky','brave','halfling-nimbleness'],variants:{lightfoot:{bonuses:{cha:1},traits:['naturally-stealthy']},stout:{bonuses:{con:1},resistances:['poison'],traits:['stout-resilience']}}},
  human:{bonuses:{str:1,dex:1,con:1,int:1,wis:1,cha:1},languages:['common'],extraLanguages:1,traits:[]},
  'half-elf':{bonuses:{cha:2},darkvisionFt:60,languages:['common','elvish'],extraLanguages:1,abilityChoices:2,skillChoices:2,traits:['darkvision','fey-ancestry','skill-versatility']},
  'half-orc':{bonuses:{str:2,con:1},darkvisionFt:60,languages:['common','orc'],skills:['intimidation'],traits:['darkvision','menacing','relentless-endurance','savage-attacks']},
  tiefling:{bonuses:{int:1,cha:2},darkvisionFt:60,languages:['common','infernal'],resistances:['fire'],traits:['darkvision','hellish-resistance','infernal-legacy']}
 });
 const manual=freeze(['breath-weapon','stonecunning','fey-ancestry','trance','high-elf-cantrip','mask-of-the-wild','sunlight-sensitivity','drow-magic','gnome-cunning','natural-illusionist','speak-with-small-beasts','artificers-lore','tinker','lucky','brave','halfling-nimbleness','naturally-stealthy','relentless-endurance','savage-attacks','infernal-legacy','dwarven-resilience','stout-resilience']);
 function options(speciesId,subraceId){
  const base=own(races,speciesId);if(!base)fail('DND_RACE_UNKNOWN');
  const variant=base.variants?own(base.variants,subraceId):{};
  if(!variant)fail('DND_SUBRACE_REQUIRED');
  if(!base.variants&&subraceId)fail('DND_SUBRACE_INVALID');
  const result={edition:'2014',source:'phb-2014',speciesId,subraceId:subraceId||null,size:base.size||'medium',speedFt:variant.speedFt??base.speedFt??30,darkvisionFt:variant.darkvisionFt??base.darkvisionFt??0,hpPerLevel:variant.hpPerLevel||0,ignoreArmorSpeed:base.ignoreArmorSpeed===true,bonuses:{...base.bonuses,...variant.bonuses}};
  for(const key of ['languages','skills','tools','weapons','armor','resistances','traits'])result[key]=[...new Set([...(base[key]||[]),...(variant[key]||[])])];
  for(const key of ['extraLanguages','abilityChoices','skillChoices'])result[key]=base[key]||variant[key]||0;
  result.toolChoices=speciesId==='dwarf'?1:0;result.cantripChoice=variant.cantripChoice===true;
  return result;
 }
 function choose(values,count,allowed,code){if(!Array.isArray(values)||values.length!==count||new Set(values).size!==values.length||!values.every(id=>allowed.includes(id)))fail(code);return values;}
 function resolve(input,{level=1}={}){
  if(!Number.isSafeInteger(level)||level<1||level>20)fail('DND_LEVEL_INVALID');
  const race=options(input.speciesId,input.subraceId),c=input.raceChoices||{};
  for(const id of choose(c.abilities||[],race.abilityChoices,R.abilities.filter(id=>id!=='cha'),'DND_RACE_ABILITIES_INVALID'))race.bonuses[id]=(race.bonuses[id]||0)+1;
  race.languages.push(...choose(c.languages||[],race.extraLanguages,languages.filter(id=>!race.languages.includes(id)),'DND_RACE_LANGUAGES_INVALID'));
  race.skills.push(...choose(c.skills||[],race.skillChoices,R.skillIds,'DND_RACE_SKILLS_INVALID'));
  race.tools.push(...choose(c.tools||[],race.toolChoices,['smiths','brewers','masons'],'DND_RACE_TOOLS_INVALID'));
  race.spells=[];
  const spell=(id,ability,minLevel=1,spellLevel=0,uses=null)=>{if(level>=minLevel)race.spells.push({id,ability,spellLevel,uses,recovery:uses?'long-rest':null,resolution:'dm'});};
  if(race.cantripChoice){if(!cantrips.includes(c.cantrip))fail('DND_RACE_CANTRIP_INVALID');spell(c.cantrip,'int');}
  if(input.speciesId==='dragonborn'){
   const ancestry=own(dragonAncestries,c.ancestry);if(!ancestry)fail('DND_DRAGON_ANCESTRY_REQUIRED');
   const [damageType,save,shape]=ancestry;race.ancestry=c.ancestry;race.resistances=[damageType];
   race.breath={damageType,save,shape,rangeFt:shape==='line'?30:15,widthFt:shape==='line'?5:null,damageCount:level>=16?5:level>=11?4:level>=6?3:2,damageDie:6,dcAbility:'con',uses:1,recovery:'short-or-long-rest',resolution:'dm'};
  }
  if(input.speciesId==='elf'&&input.subraceId==='drow'){spell('dancing-lights','cha');spell('faerie-fire','cha',3,1,1);spell('darkness','cha',5,2,1);}
  if(input.speciesId==='gnome'&&input.subraceId==='forest')spell('minor-illusion','int');
  if(input.speciesId==='tiefling'){spell('thaumaturgy','cha');spell('hellish-rebuke','cha',3,2,1);spell('darkness','cha',5,2,1);}
  race.manualTraits=race.traits.filter(id=>manual.includes(id));
  return race;
 }
 function spellcasting(race,scores,level){return race.spells.map(s=>({...s,dc:8+R.modifier(scores[s.ability])+R.proficiency(level),attackBonus:R.modifier(scores[s.ability])+R.proficiency(level)}));}
 return freeze({version:'phb-2014-races-v1',races,languages,cantrips,dragonAncestries,options,resolve,spellcasting,copy});
});
