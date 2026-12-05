/* Razas base 2014. Datos y elecciones puros; no consulta DOM ni fichas ajenas. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./fh-dnd-rules.js'):root.FHDndRules,typeof module==='object'&&module.exports?require('./fh-dnd-supplements.js'):root.FHDndSupplements,typeof module==='object'&&module.exports?require('./fh-dnd-origin-culture.js'):root.FHDndOriginCulture);if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndRaces=api;})(typeof globalThis!=='undefined'?globalThis:this,function(R,S,Culture){
 'use strict';
 const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o);}return o;};
 const own=(o,k)=>Object.hasOwn(o,k)?o[k]:null,copy=o=>JSON.parse(JSON.stringify(o)),fail=code=>{throw Error(code);};
 const languages=freeze(['aarakocra','auran','grung','quori','leonin','loxodon','minotaur','vedalken','gith','aquan','common','dwarvish','elvish','giant','gnomish','goblin','halfling','orc','abyssal','celestial','draconic','deep-speech','infernal','primordial','sylvan','undercommon']);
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
 const catalog=copy(races);Object.assign(catalog,copy(S.races),{'custom-lineage':{source:'tasha',pdfPage:10,bonuses:{},customLineage:true,sizeChoices:['small','medium'],languages:['common'],extraLanguages:1,traits:['custom-lineage']}});
 for(const [id,variants]of Object.entries(S.variants)){catalog[id].variants={...(catalog[id].variants||{}),...copy(variants)};if(['tiefling','dragonborn','half-elf','half-orc'].includes(id))catalog[id].optionalVariants=true;}
 catalog.human.variants={...(catalog.human.variants||{}),'variant-human':{replaceBonuses:true,bonuses:{},abilityChoices:2,abilityAllowed:R.abilities,maxAbility:20,skillChoices:1,featSlots:1,traits:['variant-human']}};catalog.human.optionalVariants=true;
 freeze(catalog);
 const gemAncestries=freeze({amethyst:['force','dex','cone'],crystal:['radiant','dex','cone'],emerald:['psychic','dex','cone'],sapphire:['thunder','dex','cone'],topaz:['necrotic','dex','cone']});
 function ancestriesFor(kind){if(kind==='gem')return gemAncestries;if(kind==='chromatic')return Object.fromEntries(['black','blue','green','red','white'].map(id=>[id,[dragonAncestries[id][0],'dex','line']]));if(kind==='metallic')return Object.fromEntries(['brass','bronze','copper','gold','silver'].map(id=>[id,[dragonAncestries[id][0],'dex','cone']]));return dragonAncestries;}
 function options(speciesId,subraceId,c={},validateCulture=false){
  const base=own(catalog,speciesId);if(!base)fail('DND_RACE_UNKNOWN');
  const variant=base.variants?(subraceId?own(base.variants,subraceId):base.optionalVariants?{}:null):{};
  if(!variant)fail(base.optionalVariants&&subraceId?'DND_SUBRACE_INVALID':'DND_SUBRACE_REQUIRED');if(!base.variants&&subraceId)fail('DND_SUBRACE_INVALID');
  const result={edition:'2014',source:variant.source||base.source||'phb-2014',pdfPage:variant.pdfPage||base.pdfPage||null,speciesId,subraceId:subraceId||null,size:variant.size||base.size||'medium',speedFt:variant.speedFt??base.speedFt??30,darkvisionFt:variant.darkvisionFt??base.darkvisionFt??0,hpPerLevel:variant.hpPerLevel??base.hpPerLevel??0,ignoreArmorSpeed:base.ignoreArmorSpeed===true,bonuses:variant.replaceBonuses?{...variant.bonuses}:{...base.bonuses,...variant.bonuses}};
  for(const key of ['languages','skills','tools','weapons','armor','resistances','traits'])result[key]=[...new Set([...((variant.replaceFields||[]).includes(key)?[]:base[key]||[]),...(variant[key]||[])])];
  result.traits=result.traits.filter(id=>!(variant.removeTraits||[]).includes(id));
  for(const key of ['extraLanguages','abilityChoices','skillChoices','toolChoices'])result[key]=variant[key]??base[key]??0;
  for(const key of ['flexibleAbilities','maxAbility','sizeChoices','creatureType','countsAs','naturalArmor','naturalAttacks','climbFt','swimFt','seasonChoice','spellAbilityChoice','spellList','cantripChoices','trainingChoice','tranceTraining','customLineage','featSlots','abilityAllowed','skillAllowed','languageAllowed','toolGroup','flyFt','flightArmor','amphibious','immunities','poisonedImmune','magicResistance','powerfulBuild','reachBonusFt','armorBonus','initiativeProficiency','telepathyFt','sizeAtLevel','racialResource','levelResource','expandedSpells','breathVariant','noDraconicResistance','weaponChoices','heritageChoice','adaptationChoices','feralChoice','telepathyPerLevel'])result[key]=copy(variant[key]??base[key]??null);
  if(result.sizeChoices?.includes(c.size))result.size=c.size;result.creatureType=result.creatureType||'humanoid';result.toolChoices=speciesId==='dwarf'?1:result.toolChoices;result.toolAllowed=variant.toolAllowed||base.toolAllowed||['smiths','brewers','masons'];result.cantripChoice=variant.cantripChoice??base.cantripChoice??false;if(result.toolGroup==='all')result.toolAllowed=S.tools;if(result.toolGroup==='artisan')result.toolAllowed=S.tools.slice(0,17);if(result.toolGroup==='instrument')result.toolAllowed=S.tools.filter(id=>['bagpipes','drum','dulcimer','flute','lute','lyre','horn','pan-flute','shawm','viol'].includes(id));
  if(result.trainingChoice){result.skillChoices=c.trainingKind==='tool'?0:1;result.toolChoices=c.trainingKind==='tool'?1:0;result.toolAllowed=S.tools;}
  if(result.tranceTraining){if(c.trainingKind==='tool'&&S.tools.includes(c.trainingId))result.tools.push(c.trainingId);if(c.trainingKind==='weapon'&&S.trainingWeapons.includes(c.trainingId))result.weapons.push(c.trainingId);}
  if(result.customLineage){result.darkvisionFt=c.variableTrait==='darkvision'?60:0;result.skillChoices=c.variableTrait==='skill'?1:0;result.featSlots=1;result.maxAbility=20;}
  if(c.originMode==='tasha'&&!result.flexibleAbilities&&!result.customLineage){result.customizedOrigin=true;result.maxAbility=20;}
  if(result.heritageChoice==='wood'){if(c.heritage==='speed')result.speedFt=35;if(c.heritage==='weapons')result.weapons.push(...elfWeapons);if(c.heritage==='mask')result.traits.push('mask-of-the-wild');}
  if(result.heritageChoice==='high'){result.cantripChoice=c.heritage==='cantrip';if(c.heritage==='weapons')result.weapons.push(...elfWeapons);}
  if(result.feralChoice&&c.feral)result.bonuses={dex:2,int:1};
  if(result.weaponChoices)result.weapons=[...new Set([...result.weapons,...(c.weapons||[]).filter(id=>S.trainingWeapons.includes(id))])];
  if(result.adaptationChoices){if(c.adaptation==='nimble-climber')result.climbFt=result.speedFt;if(c.adaptation==='underwater') {result.swimFt=result.speedFt;result.amphibious=true;}}
  return Culture.apply(result,c,validateCulture);
 }
 function abilityBonuses(race,c={},validate=true){
  let bonus={...race.bonuses};
  if(race.customLineage){if(validate&&!R.abilities.includes(c.plusTwo))fail('DND_TASHA_ABILITY_CHOICES');return R.abilities.includes(c.plusTwo)?{[c.plusTwo]:2}:{};}
  if(race.customizedOrigin){
   const values=Object.values(bonus);for(let i=0;i<race.abilityChoices;i++)values.push(1);
   const targets=c.originAbilities||[];
   if(validate&&(targets.length!==values.length||new Set(targets).size!==targets.length||!targets.every(id=>R.abilities.includes(id))))fail('DND_TASHA_ABILITY_CHOICES');
   bonus={};values.forEach((n,i)=>{if(R.abilities.includes(targets[i]))bonus[targets[i]]=n;});return bonus;
  }
  if(race.flexibleAbilities){
   if(c.bonusMode==='three-one'){if(validate)choose(c.abilities||[],3,R.abilities,'DND_RACE_FLEXIBLE_ABILITIES');for(const id of c.abilities||[])if(R.abilities.includes(id))bonus[id]=(bonus[id]||0)+1;}
   else {if(validate&&((c.bonusMode&&c.bonusMode!=='two-one')||!R.abilities.includes(c.plusTwo)||!R.abilities.includes(c.plusOne)||c.plusTwo===c.plusOne||(c.abilities||[]).length))fail('DND_RACE_FLEXIBLE_ABILITIES');if(R.abilities.includes(c.plusTwo))bonus[c.plusTwo]=(bonus[c.plusTwo]||0)+2;if(R.abilities.includes(c.plusOne))bonus[c.plusOne]=(bonus[c.plusOne]||0)+1;}
  }else {if(validate)choose(c.abilities||[],race.abilityChoices,race.abilityAllowed||R.abilities.filter(id=>id!=='cha'),'DND_RACE_ABILITIES_INVALID');for(const id of c.abilities||[])if(R.abilities.includes(id))bonus[id]=(bonus[id]||0)+1;}
  return bonus;
 }
 // Validation of an early step may defer attributes/skills chosen in later steps.
 function deferred(input,{abilities=false,skills=false}={}){const c={...input.raceChoices},race=options(input.speciesId,input.subraceId,c);if(abilities){if(race.customLineage)c.plusTwo='str';if(race.customizedOrigin)c.originAbilities=R.abilities.slice(0,Object.keys(race.bonuses).length+race.abilityChoices);c.abilities=race.flexibleAbilities?[]:(race.abilityAllowed||R.abilities.filter(id=>id!=='cha')).slice(0,race.abilityChoices);if(race.flexibleAbilities)Object.assign(c,{bonusMode:'two-one',plusTwo:'str',plusOne:'dex'});}if(skills)c.skills=(race.skillAllowed||R.skillIds).slice(0,race.skillChoices);return {...input,raceChoices:c};}
 function choose(values,count,allowed,code){if(!Array.isArray(values)||values.length!==count||new Set(values).size!==values.length||!values.every(id=>allowed.includes(id)))fail(code);return values;}
 function resolve(input,{level=1}={}){
  if(!Number.isSafeInteger(level)||level<1||level>20)fail('DND_LEVEL_INVALID');
  const c=input.raceChoices||{},race=options(input.speciesId,input.subraceId,c,true);race.bonuses=abilityBonuses(race,c);if(c.originMode&&!['standard','tasha'].includes(c.originMode))fail('DND_TASHA_ABILITY_CHOICES');if(race.customLineage&&!['skill','darkvision'].includes(c.variableTrait))fail('DND_TASHA_VARIABLE_TRAIT');
  if(race.sizeChoices){if(!race.sizeChoices.includes(c.size))fail('DND_RACE_SIZE_REQUIRED');race.size=c.size;}
  if(race.seasonChoice){if(!S.seasons.includes(c.season))fail('DND_RACE_SEASON_REQUIRED');race.season=c.season;}
  if(race.spellAbilityChoice&&!['int','wis','cha'].includes(c.spellAbility))fail('DND_RACE_SPELL_ABILITY');
  if(race.trainingChoice&&!['skill','tool'].includes(c.trainingKind))fail('DND_RACE_TRAINING_REQUIRED');
  if(race.tranceTraining&&!(c.trainingKind==='weapon'&&S.trainingWeapons.includes(c.trainingId)||c.trainingKind==='tool'&&S.tools.includes(c.trainingId)))fail('DND_RACE_TRAINING_REQUIRED');
  race.languages.push(...choose(c.languages||[],race.extraLanguages,(race.languageAllowed||languages).filter(id=>!race.languages.includes(id)),'DND_RACE_LANGUAGES_INVALID'));
  race.skills.push(...choose(c.skills||[],race.skillChoices,race.skillAllowed||R.skillIds,'DND_RACE_SKILLS_INVALID'));
  const chosenTools=choose(c.tools||[],race.toolChoices,race.toolAllowed,'DND_RACE_TOOLS_INVALID');race.tools.push(...chosenTools.filter(id=>!id.startsWith('weapon:')));race.weapons=[...new Set([...race.weapons,...chosenTools.filter(id=>id.startsWith('weapon:')).map(id=>id.slice(7))])];
  if(race.weaponChoices){race.weapons=[...new Set([...race.weapons,...choose(c.weapons||[],race.weaponChoices,S.trainingWeapons.filter(id=>!['club','dagger','greatclub','handaxe','javelin','lightHammer','mace','quarterstaff','sickle','spear','lightCrossbow','dart','shortbow','sling'].includes(id)),'DND_RACE_TOOLS_INVALID')])];}
  if(race.heritageChoice==='high'&&!['cantrip','weapons'].includes(c.heritage))fail('DND_RACE_HERITAGE');
  if(race.heritageChoice==='wood'&&!['speed','weapons','mask'].includes(c.heritage))fail('DND_RACE_HERITAGE');
  if(race.adaptationChoices){if(!['manta-glide','nimble-climber','underwater'].includes(c.adaptation))fail('DND_RACE_ADAPTATION');race.adaptation=c.adaptation;if(level>=5){if(!['manta-glide','nimble-climber','underwater','grappling-appendages','carapace','acid-spit'].includes(c.adaptation2)||c.adaptation2===c.adaptation)fail('DND_RACE_ADAPTATION');race.adaptation2=c.adaptation2;if(c.adaptation2==='nimble-climber')race.climbFt=race.speedFt;if(c.adaptation2==='underwater'){race.swimFt=race.speedFt;race.amphibious=true;}if(c.adaptation2==='carapace')race.armorBonus=(race.armorBonus||0)+(R.armor[input.armorId]?.type==='heavy'?0:1);}}
  if(race.telepathyPerLevel)race.telepathyFt=race.telepathyPerLevel*level;
  if(race.sizeAtLevel&&level>=race.sizeAtLevel.level)race.size=race.sizeAtLevel.size;
  race.spells=[];
  const spell=(id,ability,minLevel=1,spellLevel=0,uses=null)=>{if(level>=minLevel)race.spells.push({id,ability,spellLevel,uses,recovery:uses?'long-rest':null,resolution:'dm'});};
  if(race.cantripChoice){if(!cantrips.includes(c.cantrip))fail('DND_RACE_CANTRIP_INVALID');spell(c.cantrip,'int');}
  if(race.cantripChoices){if(!race.cantripChoices.includes(c.cantrip))fail('DND_RACE_CANTRIP_INVALID');spell(c.cantrip,c.spellAbility);}
  for(const s of race.spellList||[]){if(level>=s.minLevel){const ability=s.ability==='choice'?c.spellAbility:s.ability;race.spells.push({...s,ability,resolution:'dm'});}}
  if(input.speciesId==='dragonborn'){
   const ancestry=own(ancestriesFor(race.breathVariant),c.ancestry);if(!ancestry)fail('DND_DRAGON_ANCESTRY_REQUIRED');
   const [damageType,save,shape]=ancestry;race.ancestry=c.ancestry;race.resistances=race.noDraconicResistance?[]:[damageType];
   race.breath={damageType,save,shape,rangeFt:shape==='line'?30:15,widthFt:shape==='line'?5:null,damageCount:level>=16?5:level>=11?4:level>=6?3:2,damageDie:6,dcAbility:'con',uses:1,recovery:'short-or-long-rest',resolution:'dm'};
  }
  if(race.breathVariant&&race.breath){race.breath={...race.breath,damageCount:level>=17?4:level>=11?3:level>=5?2:1,damageDie:10,uses:2+Math.floor((level-1)/4),recovery:'long-rest',replacesAttack:true};}
  if(input.speciesId==='elf'&&input.subraceId==='drow'){spell('dancing-lights','cha');spell('faerie-fire','cha',3,1,1);spell('darkness','cha',5,2,1);}
  if(input.speciesId==='gnome'&&input.subraceId==='forest')spell('minor-illusion','int');
  if(input.speciesId==='tiefling'&&!race.spellList){spell('thaumaturgy','cha');spell('hellish-rebuke','cha',3,2,1);spell('darkness','cha',5,2,1);}
  if(race.seasonChoice)race.feyStep={rangeFt:30,uses:1,recovery:'short-or-long-rest',action:'bonus',season:race.season,effect:level>=3?copy(S.seasonEffects[race.season]):null,dcAbility:'cha',resolution:'dm'};
  race.manualTraits=race.traits.filter(id=>manual.includes(id)||race.source!=='phb-2014');
  return race;
 }
 function spellcasting(race,scores,level){return race.spells.map(s=>({...s,dc:8+R.modifier(scores[s.ability])+R.proficiency(level),attackBonus:R.modifier(scores[s.ability])+R.proficiency(level)}));}
 return freeze({version:'phb-2014-races-v1',races,catalog,languages,cantrips,dragonAncestries,ancestriesFor,options,abilityBonuses,deferred,resolve,spellcasting,copy});
});
