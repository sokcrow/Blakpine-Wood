/* Opciones de dotes 2014: requisitos y beneficios permanentes, sin DOM. */
(function(root,factory){const n=typeof module==='object'&&module.exports;const api=factory(n?require('./fh-dnd-rules.js'):root.FHDndRules,n?require('./fh-dnd-supplements.js'):root.FHDndSupplements);if(n)module.exports=api;else root.FHDndFeats=api;})(globalThis,function(R,S){
 'use strict';
 const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o);}return o;};
 const fail=code=>{throw Error(code);};const mental=['int','wis','cha'];
 const f=(source,pdfPage,extra={})=>({source,pdfPage,...extra});
 const catalog=freeze({
  'artificer-initiate':f('tasha',81,{cantripList:'artificer',spellList:'artificer',tool:true}),
  chef:f('tasha',80,{abilities:['con','wis'],tools:['cooks']}),
  crusher:f('tasha',82,{abilities:['str','con']}),
  'eldritch-adept':f('tasha',80,{requires:'spellcasting',invocation:true}),
  'fey-touched':f('tasha',82,{abilities:mental,spellList:'fey',spells:[['misty-step',2]]}),
  'fighting-initiate':f('tasha',82,{requires:'martial',style:true}),
  gunner:f('tasha',80,{abilities:['dex'],firearms:true}),
  'metamagic-adept':f('tasha',80,{requires:'spellcasting',metamagic:true}),
  piercer:f('tasha',82,{abilities:['str','dex']}),
  poisoner:f('tasha',81,{tools:['poisoners']}),
  'shadow-touched':f('tasha',82,{abilities:mental,spellList:'shadow',spells:[['invisibility',2]]}),
  'skill-expert':f('tasha',81,{abilities:R.abilities,skill:true,expertise:true}),
  slasher:f('tasha',82,{abilities:['str','dex']}),
  telekinetic:f('tasha',82,{abilities:mental,cantrips:['mage-hand']}),
  telepathic:f('tasha',82,{abilities:mental,spells:[['detect-thoughts',2]],ignoreComponents:true}),
  'bountiful-luck':f('xanathar',77,{races:['halfling']}),
  'dragon-fear':f('xanathar',77,{races:['dragonborn'],abilities:['str','con','cha']}),
  'dragon-hide':f('xanathar',77,{races:['dragonborn'],abilities:['str','con','cha'],naturalArmor:{base:13,dex:true},naturalAttack:{id:'dragon-claws',die:4,type:'slashing',ability:'str'}}),
  'drow-high-magic':f('xanathar',75,{races:['elf'],subraces:['drow'],ability:'cha',atWill:[['detect-magic',1]],spells:[['levitate',2],['dispel-magic',3]],slotCasting:false}),
  'dwarven-fortitude':f('xanathar',76,{races:['dwarf'],abilities:['con']}),
  'elven-accuracy':f('xanathar',77,{races:['elf','half-elf'],abilities:['dex','int','wis','cha']}),
  'fade-away':f('xanathar',76,{races:['gnome'],abilities:['dex','int'],resource:{uses:1,recovery:'short-or-long-rest'}}),
  'fey-teleportation':f('xanathar',77,{races:['elf'],subraces:['high'],abilities:['int','cha'],ability:'int',languages:['sylvan'],spells:[['misty-step',2]],recovery:'short-or-long-rest',slotCasting:false}),
  'flames-phlegethos':f('xanathar',76,{races:['tiefling'],abilities:['int','cha']}),
  'infernal-constitution':f('xanathar',75,{races:['tiefling'],abilities:['con'],resistances:['cold','poison']}),
  'orcish-fury':f('xanathar',76,{races:['half-orc'],abilities:['str','con'],resource:{uses:1,recovery:'short-or-long-rest'}}),
  prodigy:f('xanathar',77,{races:['human','half-elf','half-orc'],skill:true,expertise:true,tool:true,language:true}),
  'second-chance':f('xanathar',77,{races:['halfling'],abilities:['dex','con','cha'],resource:{uses:1,recovery:'initiative-or-rest'}}),
  'squat-nimbleness':f('xanathar',75,{requires:'dwarf-or-small',abilities:['str','dex'],skill:true,skillAllowed:['acrobatics','athletics'],speedFt:5}),
  'wood-elf-magic':f('xanathar',77,{races:['elf'],subraces:['wood'],cantripList:'druid',ability:'wis',spells:[['longstrider',1],['pass-without-trace',2]],slotCasting:false}),
  tough:f('phb-2014',null,{hpPerLevel:2})
 });
 const spellLists=freeze({
  fey:['animal-friendship','bane','bless','charm-person','command','compelled-duel','comprehend-languages','detect-evil-good','detect-magic','detect-poison-disease','dissonant-whispers','heroism','hex','hunters-mark','identify','sleep','speak-with-animals','tashas-hideous-laughter','beast-bond'],
  shadow:['cause-fear','color-spray','disguise-self','false-life','illusory-script','inflict-wounds','ray-of-sickness','silent-image'],
  artificer:['absorb-elements','alarm','catapult','cure-wounds','detect-magic','disguise-self','expeditious-retreat','faerie-fire','false-life','feather-fall','grease','identify','jump','longstrider','purify-food-drink','sanctuary','snare','tashas-caustic-brew']
 });
 const cantripLists=freeze({artificer:['acid-splash','booming-blade','create-bonfire','dancing-lights','fire-bolt','frostbite','green-flame-blade','guidance','light','lightning-lure','mage-hand','magic-stone','mending','message','poison-spray','prestidigitation','ray-of-frost','resistance','shocking-grasp','spare-the-dying','sword-burst','thorn-whip','thunderclap'],druid:['druidcraft','guidance','mending','poison-spray','produce-flame','resistance','shillelagh','thorn-whip','control-flames','create-bonfire','frostbite','gust','infestation','magic-stone','mold-earth','primal-savagery','shape-water','thunderclap']});
 const styles=freeze(['archery','blind-fighting','defense','dueling','great-weapon-fighting','interception','protection','superior-technique','thrown-weapon-fighting','two-weapon-fighting','unarmed-fighting']);
 const metamagic=freeze(['careful','distant','empowered','extended','heightened','quickened','seeking','subtle','transmuted','twinned']);
 // No-prerequisite invocations; restricted invocations require the warlock progression system.
 const invocations=freeze(['armor-of-shadows','beast-speech','beguiling-influence','devils-sight','eldritch-mind','eldritch-sight','eyes-of-rune-keeper','fiendish-vigor','gaze-of-two-minds','mask-of-many-faces','misty-visions']);
 const spellcasters=['bard','cleric','druid','sorcerer','warlock','wizard','artificer'];
 function eligible(id,{race,classId,level=1}={}){
  const d=Object.hasOwn(catalog,id)?catalog[id]:null;if(!d||!race)return false;
  const types=[race.speciesId,...(race.countsAs||[])];
  if(d.races&&!d.races.some(r=>types.includes(r)))return false;
  if(d.subraces&&!d.subraces.includes(race.subraceId))return false;
  if(d.requires==='dwarf-or-small'&&race.speciesId!=='dwarf'&&race.size!=='small')return false;
  if(d.requires==='spellcasting'&&!spellcasters.includes(classId)&&!(['paladin','ranger'].includes(classId)&&level>=2))return false;
  if(d.requires==='martial'&&!['barbarian','fighter','paladin','ranger','bard','rogue','monk'].includes(classId)&&!race.weapons?.length)return false;
  return true;
 }
 function resolve(selection,context){
  const {race,classId,scores,skills=[],expertise=[],tools=[],languages=[],level=1}=context;
  if(!selection||!eligible(selection.id,context))fail('DND_FEAT_PREREQUISITE');
  const d=catalog[selection.id],c=selection.choices||{},out={id:selection.id,source:d.source,pdfPage:d.pdfPage,choices:JSON.parse(JSON.stringify(c)),bonuses:{},skills:[],expertise:[],tools:[...(d.tools||[])],languages:[...(d.languages||[])],resistances:d.resistances||[],speedFt:d.speedFt||0,hpPerLevel:d.hpPerLevel||0,spells:[],resolution:'mixed',...(d.firearms?{firearms:true}:{})};
  const choose=(id,list)=>{if(!list.includes(id))fail('DND_FEAT_CHOICES');return id;};
  if(d.abilities){const ability=choose(c.ability,d.abilities);if(scores[ability]>=20)fail('DND_FEAT_ABILITY_CAP');out.bonuses[ability]=1;}
  if(d.skill){choose(c.skill,d.skillAllowed||R.skillIds);if(skills.includes(c.skill))fail('DND_FEAT_SKILL_DUPLICATE');out.skills.push(c.skill);}
  if(d.expertise){choose(c.expertise,[...skills,...out.skills].filter(id=>!expertise.includes(id)));out.expertise.push(c.expertise);}
  if(d.tool){choose(c.tool,S.tools.filter(id=>!tools.includes(id)));if(selection.id==='artificer-initiate'&&!['alchemists','brewers','calligraphers','carpenters','cartographers','cobblers','cooks','glassblowers','jewelers','leatherworkers','masons','painters','potters','smiths','tinkers','weavers','woodcarvers'].includes(c.tool))fail('DND_FEAT_CHOICES');out.tools.push(c.tool);}
  if(d.language){choose(c.language,['common','dwarvish','elvish','giant','gnomish','goblin','halfling','orc','abyssal','celestial','draconic','deep-speech','infernal','primordial','sylvan','undercommon'].filter(id=>!languages.includes(id)));out.languages.push(c.language);}
  const ability=d.ability||(selection.id==='artificer-initiate'?'int':c.ability);
  const addSpell=(id,spellLevel,uses=spellLevel?1:null)=>out.spells.push({id,spellLevel,ability,uses,recovery:uses?d.recovery||'long-rest':null,slotCasting:d.slotCasting!==false,ignoreComponents:d.ignoreComponents===true,resolution:'dm'});
  for(const [id,l]of d.spells||[])addSpell(id,l);for(const [id,l]of d.atWill||[])addSpell(id,l,null);for(const id of d.cantrips||[])addSpell(id,0);
  if(d.cantripList)addSpell(choose(c.cantrip,cantripLists[d.cantripList]),0);
  if(d.spellList)addSpell(choose(c.spell,spellLists[d.spellList]),1);
  if(d.style){out.style=choose(c.style,styles);if(c.style==='superior-technique'){out.maneuver=choose(c.maneuver,['ambush','bait-and-switch','brace','commanders-strike','commanding-presence','disarming-attack','distracting-strike','evasive-footwork','feinting-attack','goading-attack','grappling-strike','lunging-attack','maneuvering-attack','menacing-attack','parry','precision-attack','pushing-attack','quick-toss','rally','riposte','sweeping-attack','tactical-assessment','trip-attack']);out.resource={uses:1,die:6,recovery:'short-or-long-rest'};}}
  if(d.invocation){out.invocation=choose(c.invocation,invocations);const granted={'armor-of-shadows':['mage-armor',1],'beast-speech':['speak-with-animals',1],'eldritch-sight':['detect-magic',1],'fiendish-vigor':['false-life',1],'mask-of-many-faces':['disguise-self',1],'misty-visions':['silent-image',1]}[out.invocation];if(granted)out.spells.push({id:granted[0],spellLevel:granted[1],ability:'cha',uses:null,recovery:null,slotCasting:false,selfOnly:['armor-of-shadows','fiendish-vigor'].includes(out.invocation),ignoreMaterial:true,resolution:'dm'});if(out.invocation==='beguiling-influence')out.skills.push(...['deception','persuasion'].filter(id=>!skills.includes(id)));if(out.invocation==='devils-sight')out.devilsSightFt=120;}
  if(d.metamagic){if(!Array.isArray(c.metamagic)||c.metamagic.length!==2||new Set(c.metamagic).size!==2||!c.metamagic.every(id=>metamagic.includes(id)))fail('DND_FEAT_CHOICES');out.metamagic=[...c.metamagic];out.resource={uses:2,recovery:'long-rest',restriction:'metamagic-only'};}
  if(d.resource)out.resource={...d.resource};
  if(d.naturalArmor)out.naturalArmor={...d.naturalArmor};if(d.naturalAttack)out.naturalAttack={...d.naturalAttack};
  return out;
 }
 return freeze({catalog,spellLists,cantripLists,styles,metamagic,invocations,eligible,resolve});
});
