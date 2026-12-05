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
 },
 "azorius-functionary": {
  "source": "ravnica",
  "skills": [
   "insight",
   "intimidation"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "languageChoices": [
   null,
   null
  ],
  "goldGp": 10,
  "feature": "azorius-functionary-feature",
  "equipment": [
   "azorius-insignia",
   "ink-bottle",
   "ink-pen",
   "fine-clothes",
   "law-scroll",
   "pouch"
  ],
  "expandedSpells": [
   "friends",
   "message",
   "command",
   "ensnaring-strike",
   "arcane-lock",
   "calm-emotions",
   "hold-person",
   "clairvoyance",
   "counterspell",
   "compulsion",
   "divination",
   "dominate-person"
  ]
 },
 "boros-legionnaire": {
  "source": "ravnica",
  "skills": [
   "athletics",
   "intimidation"
  ],
  "tools": [],
  "toolSlots": [
   "gaming"
  ],
  "languageCount": 1,
  "languageChoices": [
   null
  ],
  "goldGp": 2,
  "feature": "boros-legionnaire-feature",
  "equipment": [
   "boros-insignia",
   "angel-feather",
   "company-flag",
   "common-clothes",
   "pouch"
  ],
  "expandedSpells": [
   "fire-bolt",
   "sacred-flame",
   "guiding-bolt",
   "heroism",
   "aid",
   "scorching-ray",
   "beacon-of-hope",
   "blinding-smite",
   "death-ward",
   "wall-of-fire",
   "flame-strike"
  ]
 },
 "dimir-operative": {
  "source": "ravnica",
  "skills": [
   "deception",
   "stealth"
  ],
  "tools": [
   "disguise"
  ],
  "toolSlots": [],
  "languageCount": 1,
  "languageChoices": [
   null
  ],
  "goldGp": 0,
  "feature": "dimir-operative-feature",
  "equipment": [
   "dimir-insignia",
   "small-knife",
   "small-knife",
   "small-knife",
   "common-clothes"
  ],
  "expandedSpells": [
   "encode-thoughts",
   "mage-hand",
   "disguise-self",
   "sleep",
   "detect-thoughts",
   "pass-without-trace",
   "gaseous-form",
   "meld-into-stone",
   "nondetection",
   "arcane-eye",
   "freedom-of-movement",
   "modify-memory"
  ],
  "coverChoice": true
 },
 "golgari-agent": {
  "source": "ravnica",
  "skills": [
   "nature",
   "survival"
  ],
  "tools": [
   "poisoners"
  ],
  "toolSlots": [],
  "languageCount": 1,
  "languageChoices": [
   null
  ],
  "goldGp": 10,
  "feature": "golgari-agent-feature",
  "equipment": [
   "golgari-insignia",
   "poisoners",
   "common-clothes",
   "pouch"
  ],
  "expandedSpells": [
   "dancing-lights",
   "spare-the-dying",
   "entangle",
   "ray-of-sickness",
   "protection-from-poison",
   "ray-of-enfeeblement",
   "spider-climb",
   "animate-dead",
   "plant-growth",
   "giant-insect",
   "grasping-vine",
   "cloudkill",
   "insect-plague"
  ],
  "gearChoices": [
   [
    "pet-beetle",
    "pet-spider"
   ]
  ]
 },
 "gruul-anarch": {
  "source": "ravnica",
  "skills": [
   "animalHandling",
   "athletics"
  ],
  "tools": [
   "herbalism"
  ],
  "toolSlots": [],
  "languageCount": 1,
  "languageChoices": [
   [
    "draconic",
    "giant",
    "goblin",
    "sylvan"
   ]
  ],
  "goldGp": 10,
  "feature": "gruul-anarch-feature",
  "equipment": [
   "gruul-insignia",
   "hunting-trap",
   "herbalism",
   "boar-skull",
   "hide-cloak",
   "travelers-clothes",
   "pouch"
  ],
  "expandedSpells": [
   "fire-bolt",
   "produce-flame",
   "compelled-duel",
   "speak-with-animals",
   "thunderwave",
   "beast-sense",
   "shatter",
   "conjure-animals",
   "conjure-barrage",
   "dominate-beast",
   "stoneskin",
   "destructive-wave"
  ]
 },
 "izzet-engineer": {
  "source": "ravnica",
  "skills": [
   "arcana",
   "investigation"
  ],
  "tools": [],
  "toolSlots": [
   "artisan"
  ],
  "languageCount": 1,
  "languageChoices": [
   null
  ],
  "goldGp": 5,
  "feature": "izzet-engineer-feature",
  "equipment": [
   "izzet-insignia",
   "chosen-artisan-tools",
   "experiment-remains",
   "hammer",
   "block-and-tackle",
   "common-clothes",
   "pouch"
  ],
  "expandedSpells": [
   "produce-flame",
   "shocking-grasp",
   "chaos-bolt",
   "create-or-destroy-water",
   "unseen-servant",
   "heat-metal",
   "rope-trick",
   "call-lightning",
   "elemental-weapon",
   "glyph-of-warding",
   "conjure-minor-elementals",
   "divination",
   "resilient-sphere",
   "animate-objects",
   "conjure-elemental"
  ]
 },
 "orzhov-representative": {
  "source": "ravnica",
  "skills": [
   "intimidation",
   "religion"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "languageChoices": [
   null,
   null
  ],
  "goldGp": 10,
  "feature": "orzhov-representative-feature",
  "equipment": [
   "orzhov-insignia",
   "gold-chain",
   "vestments",
   "fine-clothes",
   "pouch"
  ],
  "expandedSpells": [
   "friends",
   "guidance",
   "command",
   "illusory-script",
   "enthrall",
   "ray-of-enfeeblement",
   "zone-of-truth",
   "bestow-curse",
   "speak-with-dead",
   "spirit-guardians",
   "blight",
   "death-ward",
   "secret-chest",
   "geas"
  ]
 },
 "rakdos-cultist": {
  "source": "ravnica",
  "skills": [
   "acrobatics",
   "performance"
  ],
  "tools": [],
  "toolSlots": [
   "instrument"
  ],
  "languageCount": 1,
  "languageChoices": [
   [
    "abyssal",
    "giant"
   ]
  ],
  "goldGp": 10,
  "feature": "rakdos-cultist-feature",
  "equipment": [
   "rakdos-insignia",
   "chosen-instrument",
   "costume",
   "hooded-lantern",
   "spiked-chain",
   "tinderbox",
   "torch",
   "torch",
   "torch",
   "torch",
   "torch",
   "torch",
   "torch",
   "torch",
   "torch",
   "torch",
   "common-clothes",
   "pouch",
   "red-juice"
  ],
  "expandedSpells": [
   "fire-bolt",
   "vicious-mockery",
   "burning-hands",
   "dissonant-whispers",
   "hellish-rebuke",
   "crown-of-madness",
   "enthrall",
   "flaming-sphere",
   "fear",
   "haste",
   "confusion",
   "wall-of-fire",
   "dominate-person"
  ]
 },
 "selesnya-initiate": {
  "source": "ravnica",
  "skills": [
   "nature",
   "persuasion"
  ],
  "tools": [],
  "toolSlots": [
   "artisan-or-instrument"
  ],
  "languageCount": 1,
  "languageChoices": [
   null
  ],
  "goldGp": 5,
  "feature": "selesnya-initiate-feature",
  "equipment": [
   "selesnya-insignia",
   "healers-kit",
   "robes",
   "common-clothes",
   "pouch"
  ],
  "expandedSpells": [
   "druidcraft",
   "friends",
   "animal-friendship",
   "charm-person",
   "aid",
   "animal-messenger",
   "calm-emotions",
   "warding-bond",
   "plant-growth",
   "speak-with-plants",
   "aura-of-life",
   "conjure-minor-elementals",
   "awaken",
   "commune-with-nature"
  ]
 },
 "simic-scientist": {
  "source": "ravnica",
  "skills": [
   "arcana",
   "medicine"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "languageChoices": [
   null,
   null
  ],
  "goldGp": 10,
  "feature": "simic-scientist-feature",
  "equipment": [
   "simic-insignia",
   "common-clothes",
   "research-notes",
   "ink-pen",
   "ink-bottle",
   "oil-flask",
   "acid-vial",
   "fish-scales",
   "seaweed",
   "jellyfish-stingers",
   "slime-bottle",
   "pouch"
  ],
  "expandedSpells": [
   "acid-splash",
   "druidcraft",
   "detect-poison-and-disease",
   "expeditious-retreat",
   "jump",
   "alter-self",
   "enhance-ability",
   "enlarge-reduce",
   "gaseous-form",
   "water-breathing",
   "wind-wall",
   "freedom-of-movement",
   "polymorph",
   "creation"
  ]
 },
 "lorehold-student": {
  "source": "strixhaven",
  "skills": [
   "history",
   "religion"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "languageChoices": [
   null,
   null
  ],
  "goldGp": 15,
  "feature": "lorehold-student-feature",
  "equipment": [
   "ink-bottle",
   "ink-pen",
   "hammer",
   "hooded-lantern",
   "tinderbox",
   "history-book",
   "school-uniform",
   "pouch"
  ],
  "expandedSpells": [
   "comprehend-languages",
   "identify",
   "borrowed-knowledge",
   "locate-object",
   "speak-with-dead",
   "spirit-guardians",
   "arcane-eye",
   "stone-shape",
   "flame-strike",
   "legend-lore"
  ],
  "feat": "strixhaven-initiate",
  "featMode": "college",
  "cantripChoices": [
   "light",
   "sacred-flame",
   "thaumaturgy"
  ],
  "spellClasses": [
   "cleric",
   "wizard"
  ]
 },
 "prismari-student": {
  "source": "strixhaven",
  "skills": [
   "acrobatics",
   "performance"
  ],
  "tools": [],
  "toolSlots": [
   "artisan-or-instrument"
  ],
  "languageCount": 1,
  "languageChoices": [
   null
  ],
  "goldGp": 10,
  "feature": "prismari-student-feature",
  "equipment": [
   "ink-bottle",
   "ink-pen",
   "chosen-tool-0",
   "school-uniform",
   "pouch"
  ],
  "expandedSpells": [
   "chromatic-orb",
   "thunderwave",
   "flaming-sphere",
   "kinetic-jaunt",
   "haste",
   "water-walk",
   "freedom-of-movement",
   "wall-of-fire",
   "cone-of-cold",
   "conjure-elemental"
  ],
  "feat": "strixhaven-initiate",
  "featMode": "college",
  "cantripChoices": [
   "fire-bolt",
   "prestidigitation",
   "ray-of-frost"
  ],
  "spellClasses": [
   "bard",
   "sorcerer"
  ]
 },
 "quandrix-student": {
  "source": "strixhaven",
  "skills": [
   "arcana",
   "nature"
  ],
  "tools": [],
  "toolSlots": [
   "artisan"
  ],
  "languageCount": 1,
  "languageChoices": [
   null
  ],
  "goldGp": 15,
  "feature": "quandrix-student-feature",
  "equipment": [
   "ink-bottle",
   "ink-pen",
   "abacus",
   "arcane-theory-book",
   "school-uniform",
   "pouch"
  ],
  "expandedSpells": [
   "entangle",
   "guiding-bolt",
   "enlarge-reduce",
   "vortex-warp",
   "aura-of-vitality",
   "haste",
   "control-water",
   "freedom-of-movement",
   "circle-of-power",
   "passwall"
  ],
  "feat": "strixhaven-initiate",
  "featMode": "college",
  "cantripChoices": [
   "druidcraft",
   "guidance",
   "mage-hand"
  ],
  "spellClasses": [
   "druid",
   "wizard"
  ]
 },
 "silverquill-student": {
  "source": "strixhaven",
  "skills": [
   "intimidation",
   "persuasion"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "languageChoices": [
   null,
   null
  ],
  "goldGp": 15,
  "feature": "silverquill-student-feature",
  "equipment": [
   "ink-bottle",
   "ink-pen",
   "poetry-book",
   "school-uniform",
   "pouch"
  ],
  "expandedSpells": [
   "dissonant-whispers",
   "silvery-barbs",
   "calm-emotions",
   "darkness",
   "beacon-of-hope",
   "daylight",
   "compulsion",
   "confusion",
   "dominate-person",
   "telepathic-bond"
  ],
  "feat": "strixhaven-initiate",
  "featMode": "college",
  "cantripChoices": [
   "sacred-flame",
   "thaumaturgy",
   "vicious-mockery"
  ],
  "spellClasses": [
   "bard",
   "cleric"
  ]
 },
 "witherbloom-student": {
  "source": "strixhaven",
  "skills": [
   "nature",
   "survival"
  ],
  "tools": [
   "herbalism"
  ],
  "toolSlots": [],
  "languageCount": 1,
  "languageChoices": [
   null
  ],
  "goldGp": 15,
  "feature": "witherbloom-student-feature",
  "equipment": [
   "ink-bottle",
   "ink-pen",
   "plant-book",
   "iron-pot",
   "herbalism",
   "school-uniform",
   "pouch"
  ],
  "expandedSpells": [
   "cure-wounds",
   "inflict-wounds",
   "lesser-restoration",
   "wither-and-bloom",
   "revivify",
   "vampiric-touch",
   "blight",
   "death-ward",
   "antilife-shell",
   "greater-restoration"
  ],
  "feat": "strixhaven-initiate",
  "featMode": "college",
  "cantripChoices": [
   "chill-touch",
   "druidcraft",
   "spare-the-dying"
  ],
  "spellClasses": [
   "druid",
   "wizard"
  ]
 },
 "knight-of-solamnia": {
  "source": "dragonlance",
  "skills": [
   "athletics",
   "survival"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "languageChoices": [
   null,
   null
  ],
  "goldGp": 10,
  "feature": "knight-of-solamnia-feature",
  "equipment": [
   "rank-insignia",
   "playing-cards",
   "common-clothes",
   "pouch"
  ],
  "feat": "squire-of-solamnia",
  "featMode": "squire"
 },
 "mage-of-high-sorcery": {
  "source": "dragonlance",
  "skills": [
   "arcana",
   "history"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "languageChoices": [
   null,
   null
  ],
  "goldGp": 10,
  "feature": "mage-of-high-sorcery-feature",
  "equipment": [
   "ink-bottle",
   "ink-pen",
   "common-clothes",
   "pouch"
  ],
  "feat": "initiate-of-high-sorcery",
  "featMode": "moon"
 },
 "house-agent": {
  "source": "eberron",
  "skills": [
   "investigation",
   "persuasion"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 0,
  "languageChoices": [],
  "goldGp": 20,
  "feature": "house-agent-feature",
  "equipment": [
   "fine-clothes",
   "signet-ring",
   "identity-papers",
   "purse"
  ],
  "houseChoice": true
 },
 "gate-warden": {
  "source": "planescape",
  "skills": [
   "persuasion",
   "survival"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "languageChoices": [
   null,
   null
  ],
  "goldGp": 10,
  "feature": "gate-warden-feature",
  "equipment": [
   "key-ring",
   "blank-book",
   "ink-bottle",
   "travelers-clothes",
   "pouch"
  ],
  "feat": "scion-of-the-outer-planes",
  "featMode": "plane",
  "gearChoices": [
   [
    "ink-pen",
    "quill"
   ]
  ]
 },
 "planar-philosopher": {
  "source": "planescape",
  "skills": [
   "arcana"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "languageChoices": [
   null,
   null
  ],
  "goldGp": 10,
  "feature": "planar-philosopher-feature",
  "equipment": [
   "portal-key",
   "manifesto",
   "common-clothes",
   "pouch"
  ],
  "skillChoices": 1,
  "skillAllowed": [
   "religion",
   "insight",
   "nature",
   "intimidation",
   "history",
   "stealth",
   "perception",
   "medicine",
   "survival",
   "persuasion",
   "performance",
   "athletics"
  ],
  "feat": "scion-of-the-outer-planes",
  "featMode": "plane"
 },
 "rewarded": {
  "source": "many-things",
  "skills": [
   "insight",
   "persuasion"
  ],
  "tools": [],
  "toolSlots": [
   "gaming"
  ],
  "languageCount": 1,
  "languageChoices": [
   null
  ],
  "goldGp": 18,
  "feature": "rewarded-feature",
  "equipment": [
   "ink-bottle",
   "ink-pen",
   "paper",
   "paper",
   "paper",
   "paper",
   "paper",
   "chosen-tool-0",
   "signet-ring",
   "fine-clothes",
   "pouch"
  ],
  "featOptions": [
   "lucky",
   "magic-initiate",
   "skilled"
  ]
 },
 "ruined": {
  "source": "many-things",
  "skills": [
   "stealth",
   "survival"
  ],
  "tools": [],
  "toolSlots": [
   "gaming"
  ],
  "languageCount": 1,
  "languageChoices": [
   null
  ],
  "goldGp": 13,
  "feature": "ruined-feature",
  "equipment": [
   "hourglass",
   "manacles",
   "half-empty-bottle",
   "hunting-trap",
   "chosen-tool-0",
   "travelers-clothes",
   "pouch"
  ],
  "featOptions": [
   "alert",
   "skilled",
   "tough"
  ]
 },
 "giant-foundling": {
  "source": "giants",
  "skills": [
   "intimidation",
   "survival"
  ],
  "tools": [],
  "toolSlots": [],
  "languageCount": 2,
  "languageChoices": [
   [
    "giant"
   ],
   null
  ],
  "goldGp": 10,
  "feature": "giant-foundling-feature",
  "equipment": [
   "backpack",
   "travelers-clothes",
   "pouch"
  ],
  "feat": "strike-of-the-giants",
  "featMode": "giant",
  "gearChoices": [
   [
    "home-stone",
    "home-sprig"
   ]
  ],
  "fixedLanguageFallback": true
 },
 "rune-carver": {
  "source": "giants",
  "skills": [
   "history",
   "perception"
  ],
  "tools": [],
  "toolSlots": [
   "artisan"
  ],
  "languageCount": 1,
  "languageChoices": [
   [
    "giant"
   ]
  ],
  "goldGp": 10,
  "feature": "rune-carver-feature",
  "equipment": [
   "chosen-artisan-tools",
   "small-knife",
   "whetstone",
   "common-clothes",
   "pouch"
  ],
  "feat": "rune-shaper",
  "featMode": "rune",
  "fixedLanguageFallback": true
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
 const houses=freeze({"cannith":[["alchemists","tinkers"],[]],"deneith":[["vehicles-land"],["gaming"]],"ghallanda":[["brewers","cooks"],[]],"jorasco":[["alchemists","herbalism"],[]],"kundarak":[["tinkers","thieves"],[]],"lyrandar":[["vehicles-water","vehicles-air","navigators"],[]],"orien":[["vehicles-land","navigators"],[]],"medani":[["thieves","disguise"],[]],"phiarlan":[["disguise"],["instrument"]],"sivis":[["calligraphers","forgery"],[]],"tharashk":[["thieves"],["gaming"]],"thuranni":[["poisoners"],["instrument"]],"vadalis":[["vehicles-land","herbalism"],[]]});
 function configure(bg,choices={}){
  if(bg.houseChoice&&houses[choices.house]){const [tools,toolSlots]=houses[choices.house];return {...bg,tools:[...tools],toolSlots:[...toolSlots]};}
  if(bg.featOptions&&bg.featOptions.includes(choices.featSelection?.id))return {...bg,feat:choices.featSelection.id};
  if(bg.trainingChoice&&choices.trainingMode==='language')return {...bg,toolSlots:[],languageCount:2};
  return bg;
 }
 const moons=freeze({"nuitari":["dissonant-whispers","false-life","hex","ray-of-sickness"],"lunitari":["color-spray","disguise-self","feather-fall","longstrider"],"solinari":["comprehend-languages","detect-evil-and-good","protection-from-evil-and-good","shield"]}),planes=freeze({"chaotic":["poison","minor-illusion"],"evil":["necrotic","chill-touch"],"good":["radiant","sacred-flame"],"lawful":["force","guidance"],"outlands":["psychic","mage-hand"]}),runes=freeze(["armor-of-agathys","burning-hands","inflict-wounds","chromatic-orb","command","disguise-self","entangle","fog-cloud","goodberry","longstrider","sanctuary","speak-with-animals","thunderwave"]);
 function resolveSpecial(bg,choices,spells={}){
  const c=choices.featChoices||{},mode=bg.featMode,ability=c.ability;
  const spell=(id,l,uses=l?1:null)=>({id,spellLevel:l,ability,uses,recovery:uses?'long-rest':null,slotCasting:true,resolution:'dm'});
  const list=(ids,n,allowed)=>Array.isArray(ids)&&ids.length===n&&new Set(ids).size===n&&ids.every(id=>allowed.includes(id));
  if(['college','moon','plane','rune'].includes(mode)&&!['int','wis','cha'].includes(ability))fail('DND_BACKGROUND_FEAT_INVALID');
  if(mode==='college'){const allowed=Object.values(spells).filter(s=>s.level===1&&s.classes.some(k=>bg.spellClasses.includes(k))).map(s=>s.id);if(!list(c.cantrips,2,bg.cantripChoices)||!allowed.includes(c.spell))fail('DND_BACKGROUND_FEAT_INVALID');bg.spells=[...c.cantrips.map(id=>spell(id,0)),spell(c.spell,1)];}
  if(mode==='moon'){const allowed=Object.values(spells).filter(s=>s.level===0&&s.classes.includes('wizard')).map(s=>s.id);if(!moons[c.moon]||!list(c.spells,2,moons[c.moon])||!allowed.includes(c.cantrip))fail('DND_BACKGROUND_FEAT_INVALID');bg.spells=[spell(c.cantrip,0),...c.spells.map(id=>spell(id,1))];}
  if(mode==='plane'){if(!planes[c.plane])fail('DND_BACKGROUND_FEAT_INVALID');const [resistance,id]=planes[c.plane];bg.resistances=[resistance];bg.spells=[{...spell(id,0),ignoreMaterial:true}];}
  if(mode==='rune'){if(!runes.includes(c.rune))fail('DND_BACKGROUND_FEAT_INVALID');bg.spells=[spell('comprehend-languages',1),{...spell(c.rune,1),ignoreMaterial:true,rune:true}];}
  if(mode==='giant'){if(!['cloud','fire','frost','hill','stone','storm'].includes(c.giant))fail('DND_BACKGROUND_FEAT_INVALID');bg.featResource={id:'strike-of-the-giants',kind:c.giant,uses:'proficiency',recovery:'long-rest'};}
  if(mode==='squire')bg.featResource={id:'squire-of-solamnia',mountCostFt:5,uses:'proficiency',recovery:'long-rest',extraDamage:'1d8'};
  bg.featChoices=c;
 }
 function resolve(input,{knownLanguages=[],knownTools=[],languages=[],spells={}}={}){
  const choices=input.backgroundChoices||{},value=configure(options(input.backgroundId),choices),selectedTools=choices.tools||[],selectedLanguages=choices.languages||[];
  if(value.coverChoice&&!Object.keys(expanded).some(id=>id===choices.cover&&expanded[id].source==='ravnica'&&id!=='dimir-operative'))fail('DND_BACKGROUND_COVER_INVALID');
  if(value.houseChoice&&!houses[choices.house])fail('DND_BACKGROUND_HOUSE_INVALID');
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
  if(value.featOptions){if(!value.featOptions.includes(choices.featSelection?.id))fail('DND_BACKGROUND_FEAT_INVALID');value.feat=choices.featSelection.id;value.featSelection=choices.featSelection;}
  if(value.featMode)resolveSpecial(value,choices,spells);
  if(value.coverChoice){const cover=options(choices.cover);const coverGear=choices.coverGear||[];if(coverGear.length!==(cover.gearChoices||[]).length||coverGear.some((id,i)=>!cover.gearChoices[i].includes(id)))fail('DND_BACKGROUND_GEAR_INVALID');const items=[...cover.equipment,...coverGear];const requires=items.some(id=>id==='chosen-instrument'||id==='chosen-artisan-tools');if(requires&&!toolOptions(cover,0).includes(choices.coverTool))fail('DND_BACKGROUND_GEAR_INVALID');value.equipment.push(...items.map(id=>id==='chosen-instrument'||id==='chosen-artisan-tools'?choices.coverTool:id));value.goldGp+=cover.goldGp;value.cover=choices.cover;}
  value.equipment=value.equipment.flatMap(id=>id==='mule-cart'?['mule','cart']:[id]);
  return value;
 }
 return freeze({version:'phb-2014-backgrounds-v1',catalog,all,toolGroups,toolOptions,toolCategory,languageOptions,configure,houses,moons,planes,runes,options,resolve});
});
