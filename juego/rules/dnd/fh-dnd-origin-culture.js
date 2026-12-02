/* Sustituciones opcionales de Tasha: cada competencia reemplaza exactamente una. */
(function(root,factory){const n=typeof module==='object'&&module.exports;const api=factory(n?require('./fh-dnd-rules.js'):root.FHDndRules,n?require('./fh-dnd-supplements.js'):root.FHDndSupplements,n?require('./fh-dnd-starting-equipment.js'):root.FHDndStartingEquipment);if(n)module.exports=api;else root.FHDndOriginCulture=api;})(globalThis,function(R,S,K){
 'use strict';const fail=()=>{throw Error('DND_TASHA_CULTURE_INVALID');};
 const languages=['common','dwarvish','elvish','giant','gnomish','goblin','halfling','orc','abyssal','celestial','draconic','deep-speech','infernal','primordial','sylvan','undercommon'];
 function targets(kind,id){if(kind==='skills')return R.skillIds.map(id=>({kind:'skills',id}));const martial=kind==='armor'||kind==='weapons'&&!K.weapons[id]?.simple;return [...S.tools.map(id=>({kind:'tools',id})),...Object.keys(K.weapons).filter(id=>martial||K.weapons[id].simple).map(id=>({kind:'weapons',id}))];}
 function apply(race,c={},validate=false){
  if(c.cultureMode&&c.cultureMode!=='standard'&&c.cultureMode!=='tasha'){if(validate)fail();return race;}if(c.cultureMode!=='tasha')return race;
  const slots=['skills','armor','weapons','tools'].flatMap(kind=>race[kind].map(id=>({key:kind+':'+id,kind,id}))),swaps=c.proficiencySwaps||{};
  if(!swaps||Array.isArray(swaps)||Object.keys(swaps).some(key=>!slots.some(slot=>slot.key===key))){if(validate)fail();return race;}
  const destinations=[];
  for(const slot of slots){const selected=Object.hasOwn(swaps,slot.key)?swaps[slot.key]:null;if(!selected)continue;if(!targets(slot.kind,slot.id).some(t=>t.kind===selected.kind&&t.id===selected.id)){if(validate)fail();continue;}destinations.push({slot,...selected});}
  // Remove original proficiencies first, so swapping two skills never creates a phantom duplicate.
  for(const d of destinations)race[d.slot.kind]=race[d.slot.kind].filter(id=>id!==d.slot.id);
  for(const d of destinations){if(race[d.kind].includes(d.id)){if(validate)fail();continue;}race[d.kind].push(d.id);}
  race.cultureSlots=slots;race.originalLanguages=[...race.languages];
  if(c.originLanguages!==undefined){const selected=c.originLanguages;if(!Array.isArray(selected)||selected.length!==race.languages.length||new Set(selected).size!==selected.length||!selected.every((id,i)=>id===race.languages[i]||languages.includes(id))){if(validate)fail();}else race.languages=[...selected];}
  race.toolAllowed=[...S.tools,...K.groups.simple.map(id=>'weapon:'+id)];
  for(const id of c.tools||[])if(typeof id==='string'&&id.startsWith('weapon:')&&K.groups.simple.includes(id.slice(7)))race.weapons.push(id.slice(7));
  if(destinations.length){race.traits=race.traits.filter(id=>!['keen-senses','menacing','dwarven-combat-training','elf-weapon-training','drow-weapon-training','tool-proficiency','dwarven-armor-training'].includes(id));race.traits.push('tasha-customized-proficiencies');}
  race.cultureSource='tasha';return race;
 }
 return Object.freeze({languages,targets,apply});
});
