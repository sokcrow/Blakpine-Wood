/* Parámetros declarativos 2014. La aritmética pertenece al perfil compartido. */
(function(root,factory){const n=typeof module==='object'&&module.exports,api=factory(n?require('./fh-dnd-extra-spell-data.js'):root.FHDndContent2014);if(n)module.exports=api;else root.FHDndContent2014=api;})(globalThis,function(D){
 'use strict';
 const entries={
  'eldritch-blast':{projectiles:{count:{byCharacterLevel:{1:1,5:2,11:3,17:4}}},range_features:[{source:'eldritch-spear',operation:'set',feet:300}]},
  'scorching-ray':{attack_type:'ranged',projectiles:{count:{base:3,perSlot:1}}},
  'magic-missile':{projectiles:{count:{base:3,perSlot:1},sharedDamageRoll:true,blockedBy:['shield'],damage:[{type:'force',formula:'1d4+1'}]}},
  'acid-splash':{targeting:{kind:'creature',count:{base:2},withinEachOtherFt:5}},
  'invisibility':{targeting:{kind:'creature',count:{base:1,perSlot:1}}},
  'longstrider':{targeting:{kind:'creature',count:{base:1,perSlot:1}}},
  'hold-person':{targeting:{kind:'creature',count:{base:1,perSlot:1},creatureTypes:['humanoid'],withinEachOtherFt:30}},
  'hold-monster':{targeting:{kind:'creature',count:{base:1,perSlot:1},excludedCreatureTypes:['undead'],withinEachOtherFt:30}},
  'charm-person':{targeting:{kind:'creature',count:{base:1,perSlot:1},creatureTypes:['humanoid'],withinEachOtherFt:30}},
  'charm-monster':{targeting:{kind:'creature',count:{base:1,perSlot:1},withinEachOtherFt:30}},
  'fly':{targeting:{kind:'creature',count:{base:1,perSlot:1}}},
  'banishment':{targeting:{kind:'creature',count:{base:1,perSlot:1}}},
  'blindness-deafness':{targeting:{kind:'creature',count:{base:1,perSlot:1}}},
  'enhance-ability':{targeting:{kind:'creature',count:{base:1,perSlot:1}}},
  'heroism':{targeting:{kind:'creature',count:{base:1,perSlot:1}}},
  'bless':{targeting:{kind:'creature',count:{base:3,perSlot:1}}},
  'bane':{targeting:{kind:'creature',count:{base:3,perSlot:1}}},
  'aid':{targeting:{kind:'creature',count:{base:3}}},
  'mass-healing-word':{targeting:{kind:'creature',count:{base:6}}},
  'mass-cure-wounds':{targeting:{kind:'creature',count:{base:6},withinPointFt:30}},
  'pass-without-trace':{targeting:{kind:'creature',count:{base:501},selfRadiusFt:30}},
  'etherealness':{targeting:{kind:'creature',count:{bySlot:{7:1,8:3,9:6}},additionalRangeFt:10}},
  'bestow-curse':{duration_at_slot_level:{3:{minutes:1,concentration:true},4:{minutes:10,concentration:true},5:{minutes:480,concentration:false},7:{minutes:1440,concentration:false},9:{permanent:true,concentration:false}}},
  'geas':{duration_at_slot_level:{5:{minutes:43200},7:{minutes:525600},9:{permanent:true}}},
  'planar-binding':{duration_at_slot_level:{5:{minutes:1440},6:{minutes:14400},7:{minutes:43200},8:{minutes:259200},9:{minutes:527040}}},
  'dominate-person':{duration_at_slot_level:{5:{minutes:1},6:{minutes:10},7:{minutes:60},8:{minutes:480}}},
  'dominate-monster':{duration_at_slot_level:{8:{minutes:60},9:{minutes:480}}},
  'dominate-beast':{duration_at_slot_level:{4:{minutes:1},5:{minutes:10},6:{minutes:60},7:{minutes:480}}},
  'hex':{duration_at_slot_level:{1:{minutes:60},3:{minutes:480},5:{minutes:1440}}},
  'hunters-mark':{duration_at_slot_level:{1:{minutes:60},3:{minutes:480},5:{minutes:1440}}},
  'magic-circle':{duration_scaling:{baseMinutes:60,perSlotMinutes:60}},
  'moonbeam':{area_of_effect:{type:'cylinder',size:5,height:40}},
  'flame-strike':{area_of_effect:{type:'cylinder',size:10,height:40}},
  'sleet-storm':{area_of_effect:{type:'cylinder',size:40,height:20}}
 };
 for(const [id,patch]of Object.entries(entries))if(D.spells[id])Object.assign(D.spells[id],patch);
 return D;
});
