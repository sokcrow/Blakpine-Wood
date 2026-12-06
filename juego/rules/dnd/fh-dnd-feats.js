/* Opciones de dotes 2014: requisitos y beneficios permanentes, sin DOM. */
(function(root,factory){const n=typeof module==='object'&&module.exports;const api=factory(n?require('./fh-dnd-rules.js'):root.FHDndRules,n?require('./fh-dnd-supplements.js'):root.FHDndSupplements,n?require('./fh-dnd-extra-spell-data.js'):root.FHDndContent2014,n?require('./fh-dnd-starting-equipment.js'):root.FHDndStartingEquipment);if(n)module.exports=api;else root.FHDndFeats=api;})(globalThis,function(R,S,D,K){
 'use strict';
 const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o);}return o;};
 const fail=code=>{throw Error(code);};const mental=['int','wis','cha'];
 const f=(source,pdfPage,extra={})=>({source,pdfPage,...extra});
 const E=typeof module==='object'&&module.exports?require('./fh-dnd-expanded-feats.js'):globalThis.FHDndExpandedFeats;
 const catalog=freeze({...(E?.catalog||{}),
  actor:f('phb-2014',null,{abilities:['cha']}),alert:f('phb-2014',null,{initiative:5}),athlete:f('phb-2014',null,{abilities:['str','dex']}),charger:f('phb-2014',null,{}),
  'crossbow-expert':f('phb-2014',null,{}),'defensive-duelist':f('phb-2014',null,{minimum:{dex:13}}),'dual-wielder':f('phb-2014',null,{}),'dungeon-delver':f('phb-2014',null,{}),durable:f('phb-2014',null,{abilities:['con']}),
  'elemental-adept':f('phb-2014',null,{requires:'spell',element:true,repeatable:true}),grappler:f('phb-2014',null,{minimum:{str:13}}),'great-weapon-master':f('phb-2014',null,{}),healer:f('phb-2014',null,{}),
  'heavily-armored':f('phb-2014',null,{abilities:['str'],armorRequirement:'medium',armor:['heavy']}),'heavy-armor-master':f('phb-2014',null,{abilities:['str'],armorRequirement:'heavy'}),
  'inspiring-leader':f('phb-2014',null,{minimum:{cha:13}}),'keen-mind':f('phb-2014',null,{abilities:['int']}),'lightly-armored':f('phb-2014',null,{abilities:['str','dex'],armor:['light']}),
  linguist:f('phb-2014',null,{abilities:['int'],languageCount:3}),lucky:f('phb-2014',null,{resource:{uses:3,recovery:'long-rest'}}),'mage-slayer':f('phb-2014',null,{}),'magic-initiate':f('phb-2014',null,{magicInitiate:true}),
  'martial-adept':f('phb-2014',null,{maneuvers:2,resource:{uses:1,recovery:'short-or-long-rest',die:6}}),'medium-armor-master':f('phb-2014',null,{armorRequirement:'medium'}),mobile:f('phb-2014',null,{speedFt:10}),
  'moderately-armored':f('phb-2014',null,{abilities:['str','dex'],armorRequirement:'light',armor:['medium','shield']}),'mounted-combatant':f('phb-2014',null,{}),observant:f('phb-2014',null,{abilities:['int','wis'],passive:5}),'polearm-master':f('phb-2014',null,{}),
  resilient:f('phb-2014',null,{abilities:R.abilities,save:true}),'ritual-caster':f('phb-2014',null,{ritualCaster:true}),'savage-attacker':f('phb-2014',null,{}),sentinel:f('phb-2014',null,{}),sharpshooter:f('phb-2014',null,{}),'shield-master':f('phb-2014',null,{}),
  skilled:f('phb-2014',null,{proficiencyCount:3}),skulker:f('phb-2014',null,{minimum:{dex:13}}),'spell-sniper':f('phb-2014',null,{requires:'spell',attackCantrip:true}),'tavern-brawler':f('phb-2014',null,{abilities:['str','con']}),'war-caster':f('phb-2014',null,{requires:'spell'}),'weapon-master':f('phb-2014',null,{abilities:['str','dex'],weaponCount:4}),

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
  telekinetic:f('tasha',82,{abilities:mental,cantrips:['mage-hand'],ignoreComponents:true}),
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
 const maneuvers=freeze(['ambush','bait-and-switch','brace','commanders-strike','commanding-presence','disarming-attack','distracting-strike','evasive-footwork','feinting-attack','goading-attack','grappling-strike','lunging-attack','maneuvering-attack','menacing-attack','parry','precision-attack','pushing-attack','quick-toss','rally','riposte','sweeping-attack','tactical-assessment','trip-attack']);
 const styles=freeze(['archery','blind-fighting','defense','dueling','great-weapon-fighting','interception','protection','superior-technique','thrown-weapon-fighting','two-weapon-fighting','unarmed-fighting']);
 const metamagic=freeze(['careful','distant','empowered','extended','heightened','quickened','seeking','subtle','transmuted','twinned']);
 // No-prerequisite invocations; restricted invocations require the warlock progression system.
 const invocations=freeze(['armor-of-shadows','beast-speech','beguiling-influence','devils-sight','eldritch-mind','eldritch-sight','eyes-of-rune-keeper','fiendish-vigor','gaze-of-two-minds','mask-of-many-faces','misty-visions']);
 function invocationOptions(classId,level,choices={}){
  const extra=classId==='warlock'?Object.entries(D.features).filter(([key,f])=>f.parent==='eldritch-invocations'&&f.prerequisites.every(r=>
   r.type==='level'?level>=r.level:r.type==='spell'?(choices.cantrips||[]).includes(r.spell.split('/').at(-1)):
   r.type==='feature'?level>=3&&r.feature.endsWith('pact-of-the-'+choices.pact):false)).map(([id])=>id.replace('eldritch-invocation-','').replace('eyes-of-the-rune-keeper','eyes-of-rune-keeper')):[];
  const xanathar=classId==='warlock'?[...(level>=15?['shroud-of-shadow']:[]),...(level>=7?['tricksters-escape','ghostly-gaze']:[]),...(level>=5?['gift-of-the-depths','cloak-of-flies','tomb-of-levistus','undying-servitude']:[]),...((choices.cantrips||[]).includes('eldritch-blast')?['grasp-of-hadar','lance-of-lethargy']:[]),
   ...((choices.invocations?.includes('sign-of-ill-omen')||choices.spells?.includes('hex')||choices.subclassId==='hexblade')?[...(level>=5?['maddening-hex']:[]),...(level>=7?['relentless-hex']:[])]:[]),
   ...(level>=3&&choices.pact==='tome'?['aspect-of-the-moon',...(level>=5?['far-scribe']:[]),...(level>=9?['gift-of-the-protectors']:[])]:[]),
   ...(level>=3&&choices.pact==='talisman'?['rebuke-of-the-talisman',...(level>=7?['protection-of-the-talisman']:[]),...(level>=12?['bond-of-the-talisman']:[])]:[]),
   ...(level>=3&&choices.pact==='chain'?['gift-of-the-ever-living-ones','investment-of-the-chain-master']:[]),
   ...(level>=3&&choices.pact==='blade'?['improved-pact-weapon',...(level>=5?['eldritch-smite']:[])]:[])]:[];
  return [...new Set([...invocations,'thief-of-five-fates',...extra,...xanathar])].filter(id=>classId!=='warlock'||!choices.invocations?.includes(id));
 }
 // Invocaciones del Manual 2014. El uso diario y el espacio del Pacto son dos recursos distintos.
 const warlockSpells=freeze({
  'thief-of-five-fates':{id:'bane',pact:true},
  'shroud-of-shadow':{id:'invisibility'},
  'tricksters-escape':{id:'freedom-of-movement',self:true,free:true},
  'gift-of-the-depths':{id:'water-breathing',free:true},
  'mire-the-mind':{id:'slow',pact:true},
  'sign-of-ill-omen':{id:'bestow-curse',pact:true},
  'bewitching-whispers':{id:'compulsion',pact:true},
  'dreadful-word':{id:'confusion',pact:true},
  'sculptor-of-flesh':{id:'polymorph',pact:true},
  'minions-of-chaos':{id:'conjure-elemental',pact:true},
  'ascendant-step':{id:'levitate',self:true,noMaterial:true},
  'otherworldly-leap':{id:'jump',self:true,noMaterial:true},
  'whispers-of-the-grave':{id:'speak-with-dead'},
  'chains-of-carceri':{id:'hold-monster',limitedTarget:true,noMaterial:true},
  'master-of-myriad-forms':{id:'alter-self'},
  'visions-of-distant-realms':{id:'arcane-eye'}
 });
 function restrictedSpell(id){
  const m=Object.hasOwn(warlockSpells,id)?warlockSpells[id]:null,def=m&&D.spells[m.id];
  if(!def)return null;
  return {id:m.id,spellLevel:def.level,ability:'cha',uses:m.pact||m.free?1:null,recovery:m.pact||m.free?'long-rest':null,slotCasting:false,
   pactRequired:m.pact===true,selfOnly:m.self===true,ignoreMaterial:m.noMaterial===true,perTarget:m.limitedTarget===true,warlockInvocation:id,resolution:'mixed'};
 }
 const prereqGrant=d=>!!(d&&(d.expanded||d.weaponCount||d.spells||d.cantrips||d.cantripList||d.atWill||d.magicInitiate||d.ritualCaster||d.attackCantrip||d.invocation));
 const spellcasters=['bard','cleric','druid','sorcerer','warlock','wizard','artificer'];
 function eligible(id,{race,classId,level=1,scores={},armor=[],hasSpellcasting=false,trainedWeapons=[],priorFeats=[],backgroundSpells=[],...extra}={}){
  const d=Object.hasOwn(catalog,id)?catalog[id]:null;if(!d||!race)return false;
  if(d.minimum&&!Object.entries(d.minimum).every(([id,n])=>scores[id]>=n))return false;
  if(d.ritualCaster&&!(scores.int>=13||scores.wis>=13))return false;
  if(d.armorRequirement&&![...(R.classes[classId]?.armor||[]),...(race.armor||[]),...armor].includes(d.armorRequirement))return false;
  if(d.requires==='spell'&&!priorFeats.some(f=>f.spells?.some(s=>Object.hasOwn(D.spells,s.id)))&&!backgroundSpells.some(s=>Object.hasOwn(D.spells,s.id))&&!hasSpellcasting&&!spellcasters.includes(classId)&&!(['paladin','ranger'].includes(classId)&&level>=2)&&!race.spells?.length&&!race.cantripChoice&&!race.cantripChoices&&!race.spellList?.some(s=>s.minLevel<=level)&&!['tiefling'].includes(race.speciesId)&&!(race.speciesId==='elf'&&race.subraceId==='drow')&&!(race.speciesId==='gnome'&&race.subraceId==='forest'))return false;
  const types=[race.speciesId,...(race.countsAs||[])];
  if(d.races&&!d.races.some(r=>types.includes(r)))return false;
  if(d.subraces&&!d.subraces.includes(race.subraceId))return false;
  if(d.requires==='dwarf-or-small'&&race.speciesId!=='dwarf'&&race.size!=='small')return false;
  if(d.requires==='spellcasting'&&!hasSpellcasting&&!spellcasters.includes(classId)&&!(['paladin','ranger'].includes(classId)&&level>=2))return false;
  if(d.requires==='martial'&&!K.groups.martial.some(id=>K.proficient(classId,id,race)||trainedWeapons.includes(id)||priorFeats.some(f=>f.weapons?.includes(id))))return false;
  const martial=K.groups.martial.some(id=>K.proficient(classId,id,race)||trainedWeapons.includes(id)||priorFeats.some(f=>f.weapons?.includes(id)));
  return !E||E.eligible(id,{race,classId,level,scores,armor,hasSpellcasting,trainedWeapons,priorFeats,backgroundSpells,...extra},martial);
 }
 function resolve(selection,context){
  const {race,classId,scores,skills=[],expertise=[],tools=[],languages=[],level=1}=context;
  if(!selection||!eligible(selection.id,context))fail('DND_FEAT_PREREQUISITE');
  const d=catalog[selection.id],c=selection.choices||{},out={id:selection.id,source:d.source,pdfPage:d.pdfPage,choices:JSON.parse(JSON.stringify(c)),bonuses:{},skills:[],expertise:[],tools:[...(d.tools||[])],languages:[...(d.languages||[])],resistances:d.resistances||[],speedFt:d.speedFt||0,hpPerLevel:d.hpPerLevel||0,spells:[],resolution:'mixed',...(d.firearms?{firearms:true}:{})};
  const choose=(id,list)=>{if(!list.includes(id))fail('DND_FEAT_CHOICES');return id;};
  if(d.abilities){const ability=choose(c.ability,d.abilities);if(scores[ability]>=20)fail('DND_FEAT_ABILITY_CAP');out.bonuses[ability]=1;}
  if(d.skill){
   choose(c.skill,d.skillAllowed||R.skillIds);
   const trained=skills.includes(c.skill),both=selection.id==='squat-nimbleness'&&d.skillAllowed.every(id=>skills.includes(id));
   if(trained&&!both)fail('DND_FEAT_SKILL_DUPLICATE');
   if(!trained)out.skills.push(c.skill);
  }
  if(d.expertise){choose(c.expertise,[...skills,...out.skills].filter(id=>!expertise.includes(id)));out.expertise.push(c.expertise);}
  if(d.tool){choose(c.tool,S.tools.filter(id=>!tools.includes(id)));if(selection.id==='artificer-initiate'&&!['alchemists','brewers','calligraphers','carpenters','cartographers','cobblers','cooks','glassblowers','jewelers','leatherworkers','masons','painters','potters','smiths','tinkers','weavers','woodcarvers'].includes(c.tool))fail('DND_FEAT_CHOICES');out.tools.push(c.tool);}
  if(d.language){choose(c.language,['common','dwarvish','elvish','giant','gnomish','goblin','halfling','orc','abyssal','celestial','draconic','deep-speech','infernal','primordial','sylvan','undercommon'].filter(id=>!languages.includes(id)));out.languages.push(c.language);}
  let ability=d.ability||(selection.id==='artificer-initiate'?'int':c.ability);
  const addSpell=(id,spellLevel,uses=spellLevel?1:null)=>out.spells.push({id,spellLevel,ability,uses,recovery:uses?d.recovery||'long-rest':null,slotCasting:d.slotCasting!==false,ignoreComponents:d.ignoreComponents===true,resolution:'dm'});
  for(const [id,l]of d.spells||[])addSpell(id,l);for(const [id,l]of d.atWill||[])addSpell(id,l,null);for(const id of d.cantrips||[])addSpell(id,0);
  if(d.cantripList)addSpell(choose(c.cantrip,cantripLists[d.cantripList]),0);
  if(d.spellList)addSpell(choose(c.spell,spellLists[d.spellList]),1);
  if(d.save)out.saves=[c.ability];if(d.armor)out.armor=[...d.armor];if(d.initiative)out.initiative=d.initiative;if(d.passive)out.passive=d.passive;
  if(d.element)out.element=choose(c.element,['acid','cold','fire','lightning','thunder']);
  if(d.languageCount){if(!Array.isArray(c.languages)||c.languages.length!==d.languageCount||new Set(c.languages).size!==c.languages.length)fail('DND_FEAT_CHOICES');for(const id of c.languages)choose(id,['common','dwarvish','elvish','giant','gnomish','goblin','halfling','orc','abyssal','celestial','draconic','deep-speech','infernal','primordial','sylvan','undercommon'].filter(v=>!languages.includes(v)));out.languages.push(...c.languages);}
  if(d.proficiencyCount){if(!Array.isArray(c.proficiencies)||c.proficiencies.length!==d.proficiencyCount||new Set(c.proficiencies).size!==d.proficiencyCount)fail('DND_FEAT_CHOICES');for(const id of c.proficiencies){const [kind,value]=id.split(':');if(kind==='skill'){choose(value,R.skillIds.filter(v=>!skills.includes(v)));out.skills.push(value);}else if(kind==='tool'){choose(value,S.tools.filter(v=>!tools.includes(v)));out.tools.push(value);}else fail('DND_FEAT_CHOICES');}}
  if(d.weaponCount){if(!Array.isArray(c.weapons)||c.weapons.length!==d.weaponCount||new Set(c.weapons).size!==d.weaponCount)fail('DND_FEAT_CHOICES');out.weapons=c.weapons.map(id=>choose(id,Object.keys(K.weapons)));}
  if(d.magicInitiate||d.ritualCaster||d.attackCantrip){const klass=choose(c.magicClass,['bard','cleric','druid','sorcerer','warlock','wizard']),spellAbility={bard:'cha',cleric:'wis',druid:'wis',sorcerer:'cha',warlock:'cha',wizard:'int'}[klass];ability=spellAbility;const list=Object.values(D.spells).filter(s=>s.classes.includes(klass));
   if(d.magicInitiate){if(!Array.isArray(c.cantrips)||c.cantrips.length!==2||new Set(c.cantrips).size!==2)fail('DND_FEAT_CHOICES');for(const id of c.cantrips)addSpell(choose(id,list.filter(s=>!s.level).map(s=>s.id)),0);addSpell(choose(c.spell,list.filter(s=>s.level===1).map(s=>s.id)),1);for(const spell of out.spells)spell.slotCasting=klass===classId;}
   if(d.ritualCaster){if(!Array.isArray(c.rituals)||c.rituals.length!==2||new Set(c.rituals).size!==2)fail('DND_FEAT_CHOICES');for(const id of c.rituals){addSpell(choose(id,list.filter(s=>s.level===1&&s.ritual).map(s=>s.id)),1,null);out.spells.at(-1).ritualOnly=true;out.spells.at(-1).slotCasting=false;}}
   if(d.attackCantrip)addSpell(choose(c.cantrip,list.filter(s=>!s.level&&s.attack_type).map(s=>s.id)),0);
  }
  if(d.maneuvers){if(!Array.isArray(c.maneuvers)||c.maneuvers.length!==2||new Set(c.maneuvers).size!==2||!c.maneuvers.every(id=>maneuvers.includes(id)))fail('DND_FEAT_CHOICES');out.maneuvers=[...c.maneuvers];}
  if(d.style){out.style=choose(c.style,styles);if(c.style==='superior-technique'){out.maneuver=choose(c.maneuver,maneuvers);out.resource={uses:1,die:6,recovery:'short-or-long-rest'};}}
  if(d.invocation){out.invocation=choose(c.invocation==='eyes-of-the-rune-keeper'?'eyes-of-rune-keeper':c.invocation,invocationOptions(classId,level,context.invocationChoices));const granted={'armor-of-shadows':['mage-armor',1],'beast-speech':['speak-with-animals',1],'eldritch-sight':['detect-magic',1],'fiendish-vigor':['false-life',1],'mask-of-many-faces':['disguise-self',1],'misty-visions':['silent-image',1]}[out.invocation];if(granted)out.spells.push({id:granted[0],spellLevel:granted[1],ability:'cha',uses:null,recovery:null,slotCasting:false,selfOnly:['armor-of-shadows','fiendish-vigor'].includes(out.invocation),ignoreMaterial:true,resolution:'dm'});if(out.invocation==='book-of-ancient-secrets'){
   if(!Array.isArray(c.rituals)||c.rituals.length!==2||new Set(c.rituals).size!==2||
    !c.rituals.every(id=>D.spells[id]?.ritual&&D.spells[id].level===1))fail('DND_FEAT_CHOICES');
   for(const id of c.rituals)out.spells.push({id,spellLevel:1,ability:'cha',uses:null,recovery:null,slotCasting:false,ritualOnly:true,resolution:'dm'});
  }
  const restricted=restrictedSpell(out.invocation);if(restricted)out.spells.push(restricted);if(out.invocation==='beguiling-influence')out.skills.push(...['deception','persuasion'].filter(id=>!skills.includes(id)));if(out.invocation==='devils-sight')out.devilsSightFt=120;}
  if(d.metamagic){if(!Array.isArray(c.metamagic)||c.metamagic.length!==2||new Set(c.metamagic).size!==2||!c.metamagic.every(id=>metamagic.includes(id)))fail('DND_FEAT_CHOICES');out.metamagic=[...c.metamagic];out.resource={uses:2,recovery:'long-rest',restriction:'metamagic-only'};}
  if(d.resource)out.resource={...d.resource};
  if(d.naturalArmor)out.naturalArmor={...d.naturalArmor};if(d.naturalAttack)out.naturalAttack={...d.naturalAttack};
  return E?.resolve(out,selection,context,D.spells)||out;
 }
 return freeze({catalog,spellLists,cantripLists,styles,maneuvers,metamagic,invocations,invocationOptions,restrictedSpell,prereqGrant,eligible,resolve});
});
