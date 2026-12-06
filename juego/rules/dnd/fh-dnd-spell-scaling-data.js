/* Parámetros declarativos 2014. La aritmética pertenece al perfil compartido. */
(function(root,factory){const n=typeof module==='object'&&module.exports,api=factory(n?require('./fh-dnd-extra-spell-data.js'):root.FHDndContent2014);if(n)module.exports=api;else root.FHDndContent2014=api;})(globalThis,function(D){
 'use strict';
 // La habilitación declara una ruta existente; no certifica efectos ambientales pendientes.
 const automaticIds=['mage-armor','shield-of-faith','barkskin','fire-bolt','ray-of-frost','chill-touch','shocking-grasp','acid-splash','poison-spray','sacred-flame','eldritch-blast','invisibility','longstrider','pass-without-trace','burning-hands','thunderwave','fireball','lightning-bolt','inflict-wounds','guiding-bolt','cure-wounds','healing-word','mass-healing-word','mass-cure-wounds','heal','cloud-of-daggers','scorching-ray','magic-missile','circle-of-death','arms-of-hadar','vicious-mockery','frostbite','mind-sliver','sword-burst','primal-savagery','xge-tanido-por-los-muertos','xge-horno-de-aganazzar','xge-nube-de-bolas-de-nieve-de-sn-lloc','thunderclap','xge-palabra-de-resplandor','hold-person','hold-monster','bane','bless','ray-of-sickness','blade-ward','blindness-deafness','lesser-restoration','protection-from-energy','intellect-fortress'];
 const cantripDamage=(type,sides)=>[{type,dice_scaling:{base:'1d'+sides,characterLevels:[5,11,17],perCharacterStep:'1d'+sides}}];
 const save=ability=>({dc_type:{index:ability},dc_success:'none'});
 const entries={
  'protection-from-energy':{on_impact:[{kind:'status',choices:['acid','cold','fire','lightning','thunder'],resistanceChoice:true}]},
  'intellect-fortress':{range:'30 feet',casting_time:'1 action',duration:'Up to 1 hour',targeting:{kind:'creature',count:{base:1,perSlot:1}},on_impact:[{kind:'status',resistances:['psychic'],saveAdvantage:['int','wis','cha']}]},
  'thunderclap':{range:'Self',casting_time:'1 action',duration:'Instantaneous',manualEffects:false,area_of_effect:{type:'sphere',size:5},dc:save('con'),damage:cantripDamage('thunder',6)},
  'xge-palabra-de-resplandor':{range:'5 feet',casting_time:'1 action',duration:'Instantaneous',targeting:{kind:'creature',count:50,excludeSelf:true,sharedDamageRoll:true},dc:save('con'),damage:cantripDamage('radiant',6)},
  'blade-ward':{targeting:{kind:'self',count:1},on_impact:[{kind:'weapon-resistance',phase:'end'}]},
  'lesser-restoration':{on_impact:[{kind:'cleanse',choices:['disease','blinded','deafened','paralyzed','poisoned']}]},
  'xge-tanido-por-los-muertos':{range:'60 feet',casting_time:'1 action',duration:'Instantaneous',dc:save('wis'),damage:[{...cantripDamage('necrotic',8)[0],variants:[{when:'wounded',dice_scaling:cantripDamage('necrotic',12)[0].dice_scaling}]}]},
  'xge-horno-de-aganazzar':{range:'Self',casting_time:'1 action',duration:'Instantaneous',area_of_effect:{type:'line',size:30,width:5,height:5},dc:{dc_type:{index:'dex'},dc_success:'half'},damage:[{type:'fire',dice_scaling:{base:'3d8',perSlot:'1d8'}}]},
  'xge-nube-de-bolas-de-nieve-de-sn-lloc':{range:'90 feet',casting_time:'1 action',duration:'Instantaneous',area_of_effect:{type:'sphere',size:5},dc:{dc_type:{index:'dex'},dc_success:'half'},damage:[{type:'cold',dice_scaling:{base:'3d6',perSlot:'1d6'}}]},
  'vicious-mockery':{on_impact:[{kind:'next-attack-disadvantage',phase:'end',turn:'target'}]},
  'frostbite':{range:'60 feet',casting_time:'1 action',duration:'Instantaneous',manualEffects:false,dc:save('con'),damage:cantripDamage('cold',6),on_impact:[{kind:'next-weapon-disadvantage',phase:'end',turn:'target'}]},
  'mind-sliver':{range:'60 feet',casting_time:'1 action',duration:'1 round',manualEffects:false,dc:save('int'),damage:cantripDamage('psychic',6),on_impact:[{kind:'next-save-penalty',amount:4,phase:'end'}]},
  'sword-burst':{range:'Self',casting_time:'1 action',duration:'Instantaneous',manualEffects:false,area_of_effect:{type:'sphere',size:5},dc:save('dex'),damage:cantripDamage('force',6)},
  'primal-savagery':{range:'Self',casting_time:'1 action',duration:'Instantaneous',manualEffects:false,attack_type:'melee',targeting:{kind:'creature',count:1,additionalRangeFt:5,excludeSelf:true},damage:cantripDamage('acid',10)},
  'ray-of-frost':{on_impact:[{kind:'speed-reduction',amount:10}]},
  'chill-touch':{on_impact:[{kind:'no-healing'},{kind:'undead-disadvantage',creatureTypes:['undead'],phase:'end'}]},
  'shocking-grasp':{on_impact:[{kind:'no-reactions'}],attack_advantage:'metal-armor'},
  'guiding-bolt':{on_impact:[{kind:'next-attack-advantage',phase:'end'}]},
  'thunderwave':{on_impact:[{kind:'push',amount:10}]},
  'circle-of-death':{damage:[{type:'necrotic',dice_scaling:{base:'8d6',perSlot:'2d6'}}]},
  'arms-of-hadar':{area_of_effect:{type:'sphere',size:10},damage:[{type:'necrotic',dice_scaling:{base:'2d6',perSlot:'1d6'}}],on_impact:[{kind:'no-reactions',turn:'target'}]},
  'ray-of-sickness':{damage:[{type:'poison',dice_scaling:{base:'2d8',perSlot:'1d8'}}],on_impact:[{kind:'status',condition:'poisoned',save:'con',durationMinutes:.1,turnExpiry:'end'}]},
  'dissonant-whispers':{damage:[{type:'psychic',dice_scaling:{base:'3d6',perSlot:'1d6'}}]},
  'witch-bolt':{damage:[{type:'lightning',dice_scaling:{base:'1d12',perSlot:'1d12'}}]},
  'eldritch-blast':{projectiles:{count:{byCharacterLevel:{1:1,5:2,11:3,17:4}}},range_features:[{source:'eldritch-spear',operation:'set',feet:300}]},
  'scorching-ray':{attack_type:'ranged',projectiles:{count:{base:3,perSlot:1}}},
  'magic-missile':{projectiles:{count:{base:3,perSlot:1},sharedDamageRoll:true,blockedBy:['shield'],damage:[{type:'force',formula:'1d4+1'}]}},
  'acid-splash':{targeting:{kind:'creature',count:{base:2},withinEachOtherFt:5}},
  'invisibility':{targeting:{kind:'creature',count:{base:1,perSlot:1}}},
  'longstrider':{targeting:{kind:'creature',count:{base:1,perSlot:1}}},
  'hold-person':{targeting:{kind:'creature',count:{base:1,perSlot:1},creatureTypes:['humanoid'],withinEachOtherFt:30},on_impact:[{kind:'status',condition:'paralyzed',repeatSave:true}]},
  'hold-monster':{targeting:{kind:'creature',count:{base:1,perSlot:1},excludedCreatureTypes:['undead'],withinEachOtherFt:30},on_impact:[{kind:'status',condition:'paralyzed',repeatSave:true}]},
  'charm-person':{targeting:{kind:'creature',count:{base:1,perSlot:1},creatureTypes:['humanoid'],withinEachOtherFt:30}},
  'charm-monster':{targeting:{kind:'creature',count:{base:1,perSlot:1},withinEachOtherFt:30}},
  'fly':{targeting:{kind:'creature',count:{base:1,perSlot:1}}},
  'banishment':{targeting:{kind:'creature',count:{base:1,perSlot:1}}},
  'blindness-deafness':{targeting:{kind:'creature',count:{base:1,perSlot:1}},on_impact:[{kind:'status',choices:['blinded','deafened'],repeatSave:true}]},
  'enhance-ability':{targeting:{kind:'creature',count:{base:1,perSlot:1}}},
  'heroism':{targeting:{kind:'creature',count:{base:1,perSlot:1}}},
  'bless':{targeting:{kind:'creature',count:{base:3,perSlot:1}},on_impact:[{kind:'status',rollModifier:{sides:4,sign:1}}]},
  'bane':{targeting:{kind:'creature',count:{base:3,perSlot:1}},on_impact:[{kind:'status',rollModifier:{sides:4,sign:-1}}]},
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
 for(const id of automaticIds)if(D.spells[id])D.spells[id].automaticResolution=true;
 return D;
});
