/* Trasfondos base PHB 2014. Los rasgos sociales requieren resolución del DM. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./fh-dnd-supplements.js'):root.FHDndSupplements);if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndBackgrounds=api;})(typeof globalThis!=='undefined'?globalThis:this,function(S){
 'use strict';const fail=code=>{throw Error(code);},copy=o=>JSON.parse(JSON.stringify(o)),own=(o,k)=>Object.hasOwn(o,k)?o[k]:null;
 const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o);}return o;};
 const toolGroups=freeze({artisan:['alchemists','brewers','calligraphers','carpenters','cartographers','cobblers','cooks','glassblowers','jewelers','leatherworkers','masons','painters','potters','smiths','tinkers','weavers','woodcarvers'],gaming:['dice','dragonchess','playing-cards','three-dragon-ante'],instrument:['bagpipes','drum','dulcimer','flute','lute','lyre','horn','pan-flute','shawm','viol']});
 const bg=(skills,tools,slots,languages,goldGp,feature,equipment)=>({skills,tools,toolSlots:slots,languageCount:languages,goldGp,feature,equipment});
 const catalog=freeze({
  acolyte:bg(['insight','religion'],[],[],2,15,'shelter-of-the-faithful',['holy-symbol','devotional-text','incense-5','vestments','common-clothes','pouch']),
  charlatan:bg(['deception','sleightOfHand'],['disguise','forgery'],[],0,15,'false-identity',['fine-clothes','disguise-kit','con-accessories','pouch']),
  criminal:bg(['deception','stealth'],['thieves'],['gaming'],0,15,'criminal-contact',['crowbar','dark-hooded-clothes','pouch']),
  entertainer:bg(['acrobatics','performance'],['disguise'],['instrument'],0,15,'by-popular-demand',['chosen-instrument','admirer-favor','costume','pouch']),
  'folk-hero':bg(['animalHandling','survival'],['vehicles-land'],['artisan'],0,10,'rustic-hospitality',['chosen-artisan-tools','shovel','iron-pot','common-clothes','pouch']),
  'guild-artisan':bg(['insight','persuasion'],[],['artisan'],1,15,'guild-membership',['chosen-artisan-tools','guild-letter','travelers-clothes','pouch']),
  hermit:bg(['medicine','religion'],['herbalism'],[],1,5,'discovery',['notes-case','winter-blanket','common-clothes','herbalism-kit']),
  noble:bg(['history','persuasion'],[],['gaming'],1,25,'position-of-privilege',['fine-clothes','signet-ring','pedigree-scroll','purse']),
  outlander:bg(['athletics','survival'],[],['instrument'],1,10,'wanderer',['staff','hunting-trap','animal-trophy','travelers-clothes','pouch']),
  sage:bg(['arcana','history'],[],[],2,10,'researcher',['black-ink','quill','small-knife','unanswered-letter','common-clothes','pouch']),
  sailor:bg(['athletics','perception'],['navigators','vehicles-water'],[],0,10,'ships-passage',['club','silk-rope-50ft','lucky-charm','common-clothes','pouch']),
  soldier:bg(['athletics','intimidation'],['vehicles-land'],['gaming'],0,10,'military-rank',['rank-insignia','enemy-trophy','dice-or-cards','common-clothes','pouch']),
  urchin:bg(['sleightOfHand','stealth'],['disguise','thieves'],[],0,10,'city-secrets',['small-knife','city-map','pet-mouse','parents-token','common-clothes','pouch'])
 });
 const expanded=freeze({
 "spy": {
  "source": "phb-2014",
  "skills": [
   "deception",
   "stealth"
  ],
  "tools": [
   "thieves"
  ],
  "toolSlots": [
   "gaming"
  ],
  "languageCount": 0,
  "goldGp": 15,
  "feature": "spy-feature",
  "equipment": [
   "crowbar",
   "dark-hooded-clothes",
   "pouch"
  ]
 },
 "gladiator": {
  "source": "phb-2014",
  "skills": [
   "acrobatics",
   "performance"
  ],
  "tools": [
   "disguise"
  ],
  "toolSlots": [
   "instrument"
  ],
  "languageCount": 0,
  "goldGp": 15,
  "feature": "gladiator-feature",
  "equipment": [
   "admirer-favor",
   "costume",
   "pouch"
  ],
  "gearChoices": [
   [
    "trident",
    "net"
   ]
  ]
 },
 "knight": {
  "source": "phb-2014",
  "skills": [
   "history",
   "persuasion"
  ],
  "tools": [],
  "toolSlots": [
   "gaming"
  ],
  "languageCount": 1,
  "goldGp": 25,
  "feature": "knight-feature",
  "equipment": [
   "fine-clothes",
   "signet-ring",
   "pedigree-scroll",
   "purse"
  ]
 },
 "pirate": {
  "source": "phb-2014",
  "skills": [
   "athletics",
   "perception"
  ],
  "tools": [
   "navigators",
   "vehicles-water"
  ],
  "toolSlots": [],
  "languageCount": 0,
  "goldGp": 10,
  "feature": "pirate-feature",
  "equipment": [
   "club",
   "silk-rope-50ft",
   "lucky-charm",
   "common-clothes",
   "pouch"
  ]
 },
 "city-watch": {
  "source": "scag",
  "skills": [
   "athletics",
   "insight"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "goldGp": 10,
  "feature": "city-watch-feature",
  "equipment": [
   "uniform",
   "horn",
   "manacles",
   "pouch"
  ]
 },
 "city-watch-investigator": {
  "source": "scag",
  "skills": [
   "insight",
   "investigation"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "goldGp": 10,
  "feature": "city-watch-investigator-feature",
  "equipment": [
   "uniform",
   "horn",
   "manacles",
   "pouch"
  ]
 },
 "clan-crafter": {
  "source": "scag",
  "skills": [
   "history",
   "insight"
  ],
  "tools": [],
  "toolSlots": [
   "artisan"
  ],
  "languageCount": 1,
  "goldGp": 5,
  "feature": "clan-crafter-feature",
  "equipment": [
   "chosen-artisan-tools",
   "chisel",
   "travelers-clothes",
   "pouch",
   "gem-10gp"
  ],
  "languageChoices": [
   [
    "dwarvish"
   ]
  ],
  "fixedLanguageFallback": true
 },
 "cloistered-scholar": {
  "source": "scag",
  "skills": [
   "history"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "goldGp": 10,
  "feature": "cloistered-scholar-feature",
  "equipment": [
   "scholar-robes",
   "writing-kit",
   "borrowed-book",
   "pouch"
  ],
  "skillChoices": 1,
  "skillAllowed": [
   "arcana",
   "nature",
   "religion"
  ]
 },
 "courtier": {
  "source": "scag",
  "skills": [
   "insight",
   "persuasion"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "goldGp": 5,
  "feature": "courtier-feature",
  "equipment": [
   "fine-clothes",
   "pouch"
  ]
 },
 "faction-agent": {
  "source": "scag",
  "skills": [
   "insight"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "goldGp": 15,
  "feature": "faction-agent-feature",
  "equipment": [
   "faction-badge",
   "faction-text",
   "common-clothes",
   "pouch"
  ],
  "skillChoices": 1,
  "skillAllowed": [
   "animalHandling",
   "arcana",
   "deception",
   "history",
   "intimidation",
   "investigation",
   "medicine",
   "nature",
   "perception",
   "performance",
   "persuasion",
   "religion",
   "survival"
  ]
 },
 "far-traveler": {
  "source": "scag",
  "skills": [
   "insight",
   "perception"
  ],
  "tools": [],
  "toolSlots": [
   "instrument-or-gaming"
  ],
  "languageCount": 1,
  "goldGp": 5,
  "feature": "far-traveler-feature",
  "equipment": [
   "travelers-clothes",
   "chosen-tool-0",
   "maps",
   "jewelry",
   "pouch"
  ]
 },
 "inheritor": {
  "source": "scag",
  "skills": [
   "survival"
  ],
  "tools": [],
  "toolSlots": [
   "instrument-or-gaming"
  ],
  "languageCount": 1,
  "goldGp": 15,
  "feature": "inheritor-feature",
  "equipment": [
   "inheritance",
   "travelers-clothes",
   "chosen-tool-0",
   "pouch"
  ],
  "skillChoices": 1,
  "skillAllowed": [
   "arcana",
   "history",
   "religion"
  ]
 },
 "knight-of-order": {
  "source": "scag",
  "skills": [
   "persuasion"
  ],
  "tools": [],
  "toolSlots": [
   "instrument-or-gaming"
  ],
  "languageCount": 1,
  "goldGp": 10,
  "feature": "knight-of-order-feature",
  "equipment": [
   "travelers-clothes",
   "order-insignia",
   "pouch"
  ],
  "skillChoices": 1,
  "skillAllowed": [
   "arcana",
   "history",
   "nature",
   "religion"
  ]
 },
 "mercenary-veteran": {
  "source": "scag",
  "skills": [
   "athletics",
   "persuasion"
  ],
  "tools": [
   "vehicles-land"
  ],
  "toolSlots": [
   "gaming"
  ],
  "languageCount": 0,
  "goldGp": 10,
  "feature": "mercenary-veteran-feature",
  "equipment": [
   "uniform",
   "rank-insignia",
   "chosen-tool-0",
   "pouch"
  ]
 },
 "urban-bounty-hunter": {
  "source": "scag",
  "skills": [],
  "tools": [],
  "toolSlots": [
   "bounty",
   "bounty"
  ],
  "languageCount": 0,
  "goldGp": 20,
  "feature": "urban-bounty-hunter-feature",
  "equipment": [
   "pouch",
   "common-clothes"
  ],
  "skillChoices": 2,
  "skillAllowed": [
   "deception",
   "insight",
   "persuasion",
   "stealth"
  ],
  "distinctToolGroups": true
 },
 "uthgardt-tribe-member": {
  "source": "scag",
  "skills": [
   "athletics",
   "survival"
  ],
  "tools": [],
  "toolSlots": [
   "artisan-or-instrument"
  ],
  "languageCount": 1,
  "goldGp": 10,
  "feature": "uthgardt-tribe-member-feature",
  "equipment": [
   "hunting-trap",
   "travelers-clothes",
   "pouch"
  ],
  "gearChoices": [
   [
    "totem",
    "tribal-tattoos"
   ]
  ]
 },
 "waterdhavian-noble": {
  "source": "scag",
  "skills": [
   "history",
   "persuasion"
  ],
  "tools": [],
  "toolSlots": [
   "instrument-or-gaming"
  ],
  "languageCount": 1,
  "goldGp": 20,
  "feature": "waterdhavian-noble-feature",
  "equipment": [
   "fine-clothes",
   "pedigree-scroll",
   "wine",
   "purse"
  ],
  "gearChoices": [
   [
    "signet-ring",
    "brooch"
   ]
  ]
 },
 "celebrity-scion": {
  "source": "ai",
  "skills": [
   "perception",
   "performance"
  ],
  "tools": [
   "disguise"
  ],
  "toolSlots": [],
  "languageCount": 2,
  "goldGp": 30,
  "feature": "celebrity-scion-feature",
  "equipment": [
   "disguise-kit",
   "fine-clothes",
   "pouch"
  ]
 },
 "failed-merchant": {
  "source": "ai",
  "skills": [
   "investigation",
   "persuasion"
  ],
  "tools": [],
  "toolSlots": [
   "artisan"
  ],
  "languageCount": 1,
  "goldGp": 10,
  "feature": "failed-merchant-feature",
  "equipment": [
   "chosen-artisan-tools",
   "merchants-scale",
   "fine-clothes",
   "pouch"
  ]
 },
 "gambler": {
  "source": "ai",
  "skills": [
   "deception",
   "insight"
  ],
  "tools": [],
  "toolSlots": [
   "gaming"
  ],
  "languageCount": 1,
  "goldGp": 15,
  "feature": "gambler-feature",
  "equipment": [
   "chosen-tool-0",
   "lucky-charm",
   "fine-clothes",
   "pouch"
  ]
 },
 "plaintiff": {
  "source": "ai",
  "skills": [
   "medicine",
   "persuasion"
  ],
  "tools": [],
  "toolSlots": [
   "artisan"
  ],
  "languageCount": 1,
  "goldGp": 20,
  "feature": "plaintiff-feature",
  "equipment": [
   "chosen-artisan-tools",
   "fine-clothes"
  ]
 },
 "rival-intern": {
  "source": "ai",
  "skills": [
   "history",
   "investigation"
  ],
  "tools": [],
  "toolSlots": [
   "artisan"
  ],
  "languageCount": 1,
  "goldGp": 10,
  "feature": "rival-intern-feature",
  "equipment": [
   "chosen-artisan-tools",
   "merchant-ledger",
   "fine-clothes",
   "pouch"
  ]
 },
 "fisher": {
  "source": "gos",
  "skills": [
   "history",
   "survival"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 1,
  "goldGp": 10,
  "feature": "fisher-feature",
  "equipment": [
   "fishing-tackle",
   "net",
   "travelers-clothes",
   "pouch"
  ],
  "gearChoices": [
   [
    "fishing-lure",
    "wading-boots"
   ]
  ]
 },
 "marine": {
  "source": "gos",
  "skills": [
   "athletics",
   "survival"
  ],
  "tools": [
   "vehicles-water",
   "vehicles-land"
  ],
  "toolSlots": [],
  "languageCount": 0,
  "goldGp": 10,
  "feature": "marine-feature",
  "equipment": [
   "dagger",
   "company-flag",
   "travelers-clothes",
   "pouch"
  ]
 },
 "shipwright": {
  "source": "gos",
  "skills": [
   "history",
   "perception"
  ],
  "tools": [
   "carpenters",
   "vehicles-water"
  ],
  "toolSlots": [],
  "languageCount": 0,
  "goldGp": 10,
  "feature": "shipwright-feature",
  "equipment": [
   "carpenters",
   "blank-book",
   "ink-bottle",
   "ink-pen",
   "travelers-clothes",
   "pouch"
  ]
 },
 "smuggler": {
  "source": "gos",
  "skills": [
   "athletics",
   "deception"
  ],
  "tools": [
   "vehicles-water"
  ],
  "toolSlots": [],
  "languageCount": 0,
  "goldGp": 15,
  "feature": "smuggler-feature",
  "equipment": [
   "common-clothes",
   "pouch"
  ],
  "gearChoices": [
   [
    "leather-vest",
    "leather-boots"
   ]
  ]
 },
 "anthropologist": {
  "source": "toa",
  "skills": [
   "insight",
   "religion"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "goldGp": 10,
  "feature": "anthropologist-feature",
  "equipment": [
   "diary",
   "ink-bottle",
   "ink-pen",
   "travelers-clothes",
   "trinket",
   "pouch"
  ]
 },
 "archaeologist": {
  "source": "toa",
  "skills": [
   "history",
   "survival"
  ],
  "tools": [],
  "toolSlots": [
   "cartographer-or-navigator"
  ],
  "languageCount": 1,
  "goldGp": 25,
  "feature": "archaeologist-feature",
  "equipment": [
   "map-case",
   "bullseye-lantern",
   "miners-pick",
   "travelers-clothes",
   "shovel",
   "tent",
   "trinket",
   "pouch"
  ]
 },
 "feylost": {
  "source": "wbtw",
  "skills": [
   "deception",
   "survival"
  ],
  "tools": [],
  "toolSlots": [
   "instrument"
  ],
  "languageCount": 1,
  "goldGp": 8,
  "feature": "feylost-feature",
  "equipment": [
   "chosen-instrument",
   "travelers-clothes",
   "fey-trinket",
   "fey-trinket",
   "fey-trinket",
   "pouch"
  ],
  "languageChoices": [
   [
    "elvish",
    "gnomish",
    "goblin",
    "sylvan"
   ]
  ]
 },
 "witchlight-hand": {
  "source": "wbtw",
  "skills": [
   "performance",
   "sleightOfHand"
  ],
  "tools": [],
  "toolSlots": [
   "disguise-or-instrument"
  ],
  "languageCount": 1,
  "goldGp": 8,
  "feature": "witchlight-hand-feature",
  "equipment": [
   "chosen-tool-0",
   "playing-cards",
   "costume",
   "fey-trinket",
   "pouch"
  ]
 },
 "athlete": {
  "source": "mot",
  "skills": [
   "acrobatics",
   "athletics"
  ],
  "tools": [
   "vehicles-land"
  ],
  "toolSlots": [],
  "languageCount": 1,
  "goldGp": 10,
  "feature": "athlete-feature",
  "equipment": [
   "travelers-clothes",
   "pouch"
  ],
  "gearChoices": [
   [
    "bronze-discus",
    "leather-ball"
   ],
   [
    "lucky-charm",
    "trophy"
   ]
  ]
 },
 "faceless": {
  "source": "bgdia",
  "skills": [
   "deception",
   "intimidation"
  ],
  "tools": [
   "disguise"
  ],
  "toolSlots": [],
  "languageCount": 1,
  "goldGp": 10,
  "feature": "faceless-feature",
  "equipment": [
   "disguise-kit",
   "costume",
   "pouch"
  ]
 },
 "guild-merchant": {
  "source": "phb-2014",
  "skills": [
   "insight",
   "persuasion"
  ],
  "tools": [],
  "toolSlots": [
   "artisan-or-navigator"
  ],
  "languageCount": 1,
  "goldGp": 15,
  "feature": "guild-membership",
  "equipment": [
   "guild-letter",
   "travelers-clothes",
   "pouch"
  ],
  "trainingChoice": true,
  "gearChoices": [
   [
    "mule-cart",
    "alchemists",
    "brewers",
    "calligraphers",
    "carpenters",
    "cartographers",
    "cobblers",
    "cooks",
    "glassblowers",
    "jewelers",
    "leatherworkers",
    "masons",
    "painters",
    "potters",
    "smiths",
    "tinkers",
    "weavers",
    "woodcarvers"
   ]
  ]
 }
});
 const all=freeze({...catalog,...S.backgrounds,...expanded});
 function options(id){const found=own(all,id);if(!found)fail('DND_BACKGROUND_UNKNOWN');return {...copy(found),id,edition:'2014',source:found.source||'phb-2014',featureResolution:'dm',equipmentDelivery:'sheet-only'};}
 function toolOptions(bg,index){const slot=bg.toolSlots[index],groups=toolGroups;
  const choices={'instrument-or-gaming':[...groups.instrument,...groups.gaming],'artisan-or-instrument':[...groups.artisan,...groups.instrument],bounty:[...groups.gaming,...groups.instrument,'thieves'],'cartographer-or-navigator':['cartographers','navigators'],'artisan-or-navigator':[...groups.artisan,'navigators'],'disguise-or-instrument':['disguise',...groups.instrument]};
  return groups[slot]||choices[slot]||[];
 }
 function toolCategory(id){return toolGroups.gaming.includes(id)?'gaming':toolGroups.instrument.includes(id)?'instrument':id;}
 function languageOptions(bg,index,known,languages){const allowed=bg.languageChoices?.[index];if(!allowed||bg.fixedLanguageFallback&&allowed.every(id=>known.includes(id)))return languages;return languages.filter(id=>allowed.includes(id));}
 function configure(bg,choices={}){
  if(bg.trainingChoice&&choices.trainingMode==='language')return {...bg,toolSlots:[],languageCount:2};
  return bg;
 }
 function resolve(input,{knownLanguages=[],knownTools=[],languages=[]}={}){
  const choices=input.backgroundChoices||{},value=configure(options(input.backgroundId),choices),selectedTools=choices.tools||[],selectedLanguages=choices.languages||[];
  if(value.trainingChoice&&!['tool','language'].includes(choices.trainingMode))fail('DND_BACKGROUND_TOOLS_INVALID');
  if(!Array.isArray(selectedTools)||selectedTools.length!==value.toolSlots.length||new Set(selectedTools).size!==selectedTools.length||!selectedTools.every((id,i)=>toolOptions(value,i).includes(id)&&!knownTools.includes(id)&&!value.tools.includes(id)))fail('DND_BACKGROUND_TOOLS_INVALID');
  if(value.distinctToolGroups&&new Set(selectedTools.map(toolCategory)).size!==selectedTools.length)fail('DND_BACKGROUND_TOOLS_INVALID');
  if(!Array.isArray(selectedLanguages)||selectedLanguages.length!==value.languageCount||new Set(selectedLanguages).size!==selectedLanguages.length||!selectedLanguages.every((id,i)=>languageOptions(value,i,knownLanguages,languages).includes(id)&&!knownLanguages.includes(id)))fail('DND_BACKGROUND_LANGUAGES_INVALID');
  const skillChoices=choices.skills||[];
  if(value.skillChoices){if(!Array.isArray(skillChoices)||skillChoices.length!==value.skillChoices||new Set(skillChoices).size!==skillChoices.length||!skillChoices.every(id=>value.skillAllowed.includes(id)))fail('DND_BACKGROUND_SKILLS_INVALID');value.skills.push(...skillChoices);}
  if(value.requiresExoticLanguage&&!selectedLanguages.some(id=>['abyssal','celestial','draconic','deep-speech','infernal','undercommon','primordial','sylvan'].includes(id)))fail('DND_BACKGROUND_EXOTIC_LANGUAGE');
  if(value.spellChoice){const selected=choices.spells||{},cantrips=selected.cantrips||[];if(!Array.isArray(cantrips)||cantrips.length!==2||new Set(cantrips).size!==2||!cantrips.every(id=>S.clericCantrips.includes(id))||!S.clericSpells.includes(selected.spell))fail('DND_BACKGROUND_SPELLS_INVALID');value.spells=[...cantrips.map(id=>({id,ability:'wis',spellLevel:0,uses:null,resolution:'dm'})),{id:selected.spell,ability:'wis',spellLevel:1,uses:1,recovery:'long-rest',resolution:'dm'}];}
  const duplicateTools=value.tools.filter(id=>knownTools.includes(id)),replacements=choices.toolReplacements||[];
  if(!Array.isArray(replacements)||replacements.length!==duplicateTools.length||new Set(replacements).size!==replacements.length||!replacements.every(id=>S.tools.includes(id)&&!knownTools.includes(id)&&!value.tools.includes(id)&&!selectedTools.includes(id)))fail('DND_BACKGROUND_TOOL_REPLACEMENTS');
  let replacement=0;value.tools=value.tools.map(id=>duplicateTools.includes(id)?replacements[replacement++]:id);
  value.tools=[...value.tools,...selectedTools];value.languages=[...selectedLanguages];
  const gear=choices.gear||[];if(value.gearChoices&&(!Array.isArray(gear)||gear.length!==value.gearChoices.length||!gear.every((id,i)=>value.gearChoices[i].includes(id))))fail('DND_BACKGROUND_GEAR_INVALID');
  value.equipment=[...value.equipment,...(value.gearChoices?gear:[])].map(id=>id.startsWith('chosen-tool-')?selectedTools[Number(id.slice(12))]:id==='chosen-instrument'?selectedTools.find(t=>toolGroups.instrument.includes(t)):id==='chosen-artisan-tools'?selectedTools.find(t=>toolGroups.artisan.includes(t)):id);
  value.equipment=value.equipment.flatMap(id=>id==='mule-cart'?['mule','cart']:[id]);
  return value;
 }
 return freeze({version:'phb-2014-backgrounds-v1',catalog,all,toolGroups,toolOptions,toolCategory,languageOptions,configure,options,resolve});
});
