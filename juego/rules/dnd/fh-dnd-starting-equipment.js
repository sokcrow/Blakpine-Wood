/* Kits 2014: datos y resolución pura. No entrega objetos al inventario Legacy. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./fh-dnd-rules.js'):root.FHDndRules,typeof module==='object'&&module.exports?require('./fh-dnd-backgrounds.js'):root.FHDndBackgrounds);if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndStartingEquipment=api;})(globalThis,function(R,B){
 'use strict';
 const fail=code=>{throw Error(code);},copy=v=>JSON.parse(JSON.stringify(v));
 const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
 const w=(die,type='bludgeoning',extra={})=>({die,ability:'str',type,range:5,...extra});
 const weapons=freeze({
  club:w(4,'bludgeoning',{simple:true,light:true}),dagger:w(4,'piercing',{simple:true,light:true,ability:'finesse'}),greatclub:w(8,'bludgeoning',{simple:true,twoHanded:true}),handaxe:w(6,'slashing',{simple:true,light:true}),javelin:w(6,'piercing',{simple:true}),lightHammer:w(4,'bludgeoning',{simple:true,light:true}),mace:w(6,'bludgeoning',{simple:true}),quarterstaff:w(6,'bludgeoning',{simple:true}),sickle:w(4,'slashing',{simple:true,light:true}),spear:w(6,'piercing',{simple:true}),
  lightCrossbow:w(8,'piercing',{simple:true,ability:'dex',range:80,twoHanded:true}),dart:w(4,'piercing',{simple:true,ability:'finesse',range:20}),shortbow:w(6,'piercing',{simple:true,ability:'dex',range:80,twoHanded:true}),sling:w(4,'bludgeoning',{simple:true,ability:'dex',range:30}),
  battleaxe:w(8,'slashing'),flail:w(8),glaive:w(10,'slashing',{heavy:true,twoHanded:true,range:10}),greataxe:w(12,'slashing',{heavy:true,twoHanded:true}),greatsword:w(6,'slashing',{count:2,heavy:true,twoHanded:true}),halberd:w(10,'slashing',{heavy:true,twoHanded:true,range:10}),lance:w(12,'piercing',{range:10}),longsword:w(8,'slashing'),maul:w(6,'bludgeoning',{count:2,heavy:true,twoHanded:true}),morningstar:w(8,'piercing'),pike:w(10,'piercing',{heavy:true,twoHanded:true,range:10}),rapier:w(8,'piercing',{ability:'finesse'}),scimitar:w(6,'slashing',{ability:'finesse',light:true}),shortsword:w(6,'piercing',{ability:'finesse',light:true}),trident:w(6,'piercing'),warPick:w(8,'piercing'),warhammer:w(8),whip:w(4,'slashing',{ability:'finesse',range:10}),
  blowgun:w(0,'piercing',{noDamage:true,ability:'dex',range:25}),handCrossbow:w(6,'piercing',{ability:'dex',light:true,range:30}),heavyCrossbow:w(10,'piercing',{ability:'dex',heavy:true,twoHanded:true,range:100}),longbow:w(8,'piercing',{ability:'dex',heavy:true,twoHanded:true,range:150}),net:w(0,'bludgeoning',{noDamage:true,ability:'dex',range:5,ranged:true}),doubleBladedScimitar:w(4,'slashing',{count:2,twoHanded:true})
 });
 const groups=freeze({simple:Object.keys(weapons).filter(id=>weapons[id].simple),simpleMelee:Object.keys(weapons).filter(id=>weapons[id].simple&&weapons[id].range===5),martial:Object.keys(weapons).filter(id=>!weapons[id].simple),martialMelee:Object.keys(weapons).filter(id=>!weapons[id].simple&&weapons[id].range<=10&&!weapons[id].ranged),instrument:B.toolGroups.instrument,arcane:['arcane-crystal','arcane-orb','arcane-rod','arcane-staff','arcane-wand'],druidic:['mistletoe','druidic-totem','druidic-staff','yew-wand'],holy:['holy-amulet','holy-emblem','holy-reliquary']});
 const packs=freeze({
  'monster-hunters-pack':[['chest',1],['crowbar',1],['hammer',1],['wooden-stake',3],['holy-amulet',1],['holy-water',1],['manacles',1],['oil-flask',1],['tinderbox',1],['torch',3]],
  'burglars-pack':[['backpack',1],['ball-bearings-1000',1],['string-10ft',1],['bell',1],['candle',5],['crowbar',1],['hammer',1],['piton',10],['hooded-lantern',1],['oil-flask',2],['rations-day',5],['tinderbox',1],['waterskin',1],['hemp-rope-50ft',1]],
  'diplomats-pack':[['chest',1],['map-case',2],['fine-clothes',1],['ink-bottle',1],['ink-pen',1],['lamp',1],['oil-flask',2],['paper-sheet',5],['perfume-vial',1],['sealing-wax',1],['soap',1]],
  'dungeoneers-pack':[['backpack',1],['crowbar',1],['hammer',1],['piton',10],['torch',10],['tinderbox',1],['rations-day',10],['waterskin',1],['hemp-rope-50ft',1]],
  'entertainers-pack':[['backpack',1],['bedroll',1],['costume',2],['candle',5],['rations-day',5],['waterskin',1],['disguise-kit',1]],
  'explorers-pack':[['backpack',1],['bedroll',1],['mess-kit',1],['tinderbox',1],['torch',10],['rations-day',10],['waterskin',1],['hemp-rope-50ft',1]],
  'priests-pack':[['backpack',1],['blanket',1],['candle',10],['tinderbox',1],['alms-box',1],['incense-block',2],['censer',1],['vestments',1],['rations-day',2],['waterskin',1]],
  'scholars-pack':[['backpack',1],['lore-book',1],['ink-bottle',1],['ink-pen',1],['parchment-sheet',10],['sand-bag',1],['small-knife',1]]
 });
 const option=(id,items=[],group=null,count=1,requires=null)=>({id,items,group,count,requires});
 const fixed=(id,n=1)=>option(id,[[id,n]]),pick=(group,count=1,id=group,items=[])=>option(id,items,group,count),slot=(id,...options)=>({id,options});
 const pack=(...ids)=>slot('pack',...ids.map(id=>fixed(id)));
 const focus=slot('focus',fixed('component-pouch'),pick('arcane'));
 const martialSet=slot('weapons',pick('martial',1,'weapon-shield',[['shield',1]]),pick('martial',2,'two-martial'));
 const catalog=freeze({
  artificer:{fixed:[['lightCrossbow',1],['crossbow-bolt',20],['thieves-kit',1],['dungeoneers-pack',1]],slots:[slot('weapons',pick('simple',2)),slot('armor',fixed('studded-leather'),fixed('scale-mail'))]},
  barbarian:{fixed:[['explorers-pack',1],['javelin',4]],slots:[slot('weapon',fixed('greataxe'),pick('martialMelee')),slot('backup',fixed('handaxe',2),pick('simple'))]},
  bard:{fixed:[['leather',1],['dagger',1]],slots:[slot('weapon',fixed('rapier'),fixed('longsword'),pick('simple')),pack('diplomats-pack','entertainers-pack'),slot('instrument',fixed('lute'),pick('instrument'))]},
  cleric:{fixed:[['shield',1]],slots:[slot('weapon',fixed('mace'),option('warhammer',[['warhammer',1]],null,1,'warhammer')),slot('armor',fixed('scale-mail'),fixed('leather'),option('chain',[['chain',1]],null,1,'heavy')),slot('backup',option('crossbow-bolts',[['lightCrossbow',1],['crossbow-bolt',20]]),pick('simple')),pack('priests-pack','explorers-pack'),slot('symbol',pick('holy'))]},
  druid:{fixed:[['leather',1],['explorers-pack',1]],slots:[slot('shield',fixed('wooden-shield'),pick('simple')),slot('weapon',fixed('scimitar'),pick('simpleMelee')),slot('focus',pick('druidic'))]},
  fighter:{fixed:[],slots:[slot('armor',fixed('chain'),option('leather-bow',[['leather',1],['longbow',1],['arrow',20]])),martialSet,slot('backup',option('crossbow-bolts',[['lightCrossbow',1],['crossbow-bolt',20]]),fixed('handaxe',2)),pack('dungeoneers-pack','explorers-pack')]},
  monk:{fixed:[['dart',10]],slots:[slot('weapon',fixed('shortsword'),pick('simple')),pack('dungeoneers-pack','explorers-pack')]},
  paladin:{fixed:[['chain',1]],slots:[martialSet,slot('backup',fixed('javelin',5),pick('simpleMelee')),pack('priests-pack','explorers-pack'),slot('symbol',pick('holy'))]},
  ranger:{fixed:[['longbow',1],['quiver',1],['arrow',20]],slots:[slot('armor',fixed('scale-mail'),fixed('leather')),slot('weapons',fixed('shortsword',2),pick('simpleMelee',2)),pack('dungeoneers-pack','explorers-pack')]},
  rogue:{fixed:[['leather',1],['dagger',2],['thieves-kit',1]],slots:[slot('weapon',fixed('rapier'),fixed('shortsword')),slot('backup',option('shortbow-arrows',[['shortbow',1],['quiver',1],['arrow',20]]),fixed('shortsword')),pack('burglars-pack','dungeoneers-pack','explorers-pack')]},
  sorcerer:{fixed:[['dagger',2]],slots:[slot('weapon',option('crossbow-bolts',[['lightCrossbow',1],['crossbow-bolt',20]]),pick('simple')),focus,pack('dungeoneers-pack','explorers-pack')]},
  warlock:{fixed:[['leather',1],['dagger',2]],slots:[slot('weapon',option('crossbow-bolts',[['lightCrossbow',1],['crossbow-bolt',20]]),pick('simple')),focus,pack('scholars-pack','dungeoneers-pack'),slot('backup',pick('simple'))]},
  wizard:{fixed:[['spellbook',1]],slots:[slot('weapon',fixed('quarterstaff'),fixed('dagger')),focus,pack('scholars-pack','explorers-pack')]}
 });
 function proficient(classId,id,race=null){
  const weapon=weapons[id];if(!weapon)return false;if(race?.weapons?.includes(id))return true;
  if(['barbarian','fighter','paladin','ranger'].includes(classId))return true;
  if(['wizard','sorcerer'].includes(classId))return ['dagger','dart','sling','quarterstaff','lightCrossbow'].includes(id);
  if(classId==='druid')return ['club','dagger','dart','javelin','mace','quarterstaff','scimitar','sickle','sling','spear'].includes(id);
  return !!weapon.simple||(['bard','rogue'].includes(classId)&&['handCrossbow','longsword','rapier','shortsword'].includes(id))||(classId==='monk'&&id==='shortsword');
 }
 function slots(classId,backgroundId){const kit=Object.hasOwn(catalog,classId)?catalog[classId]:null;if(!kit)fail('DND_KIT_CLASS_INVALID');const list=copy(kit.slots);
  if(backgroundId==='acolyte')list.push(slot('background',fixed('prayer-book'),fixed('prayer-wheel')));
  if(backgroundId==='soldier')list.push(slot('background',fixed('dice'),fixed('playing-cards')));return list;
 }
 function available(choice,classId,{race=null,training=[]}={}){return !choice.requires||(choice.requires==='heavy'?training.includes('heavy'):proficient(classId,choice.requires,race));}
 function defaults(classId,backgroundId,context={}){return Object.fromEntries(slots(classId,backgroundId).map(s=>{const o=s.options.find(o=>available(o,classId,context));return [s.id,{option:o.id,picks:o.group?Array(o.count).fill(groups[o.group][0]):[]}];}));}
 const aliases={'staff':'quarterstaff','black-ink':'ink-bottle',quill:'ink-pen','holy-symbol':'holy-amulet'};
 function resolve(input,background,context={}){
  if(input.ancestryRules!=='2014'||input.backgroundRules!=='2014'||!background)fail('DND_KIT_EDITION_INVALID');
  const kit=Object.hasOwn(catalog,input.classId)?catalog[input.classId]:null;if(!kit)fail('DND_KIT_CLASS_INVALID');
  const chosen=input.equipmentChoices,required=slots(input.classId,input.backgroundId);
  if(!chosen||Array.isArray(chosen)||Object.keys(chosen).some(k=>!required.some(s=>s.id===k)))fail('DND_KIT_CHOICES_INVALID');
  const items=new Map(),packIds=[];
  function add(id,quantity,source){if(packs[id]){packIds.push(id);for(const [child,n]of packs[id])add(child,n*quantity,source);return;}
   id=aliases[id]||id;const old=items.get(id)||{id,quantity:0,sources:[]};old.quantity+=quantity;if(!old.sources.includes(source))old.sources.push(source);items.set(id,old);
  }
  kit.fixed.forEach(([id,n])=>add(id,n,'class'));
  for(const s of required){const c=Object.hasOwn(chosen,s.id)?chosen[s.id]:null,o=s.options.find(o=>o.id===c?.option);
   if(!o||!available(o,input.classId,context)||!Array.isArray(c.picks)||c.picks.length!==(o.group?o.count:0)||o.group&&!c.picks.every(id=>groups[o.group].includes(id)))fail('DND_KIT_CHOICES_INVALID');
   o.items.forEach(([id,n])=>add(id,n,s.id==='background'?'background':'class'));c.picks.forEach(id=>add(id,1,'class'));
  }
  for(let id of background.equipment){if(['devotional-text','dice-or-cards'].includes(id))continue;if(id==='incense-5'){add('incense-stick',5,'background');continue;}add(id,1,'background');}
  const inventory={version:1,items:[...items.values()],coins:{cp:0,sp:0,ep:0,gp:background.goldGp,pp:0,...background.coins}};
  return {inventory,packIds,version:'srd-5.1-starting-kits-v1',classId:input.classId,backgroundId:input.backgroundId,choices:copy(chosen)};
 }
 function ownedWeapons(inventory){return inventory.items.filter(i=>i.quantity>0&&weapons[i.id]&&!weapons[i.id].noDamage).map(i=>i.id);}
 function ownedArmor(inventory){return inventory.items.filter(i=>i.quantity>0&&Object.hasOwn(R.armor,i.id)).map(i=>i.id);}
 function hasShield(inventory){return inventory.items.some(i=>i.quantity>0&&['shield','wooden-shield'].includes(i.id));}
 return freeze({weapons,groups,packs,catalog,slots,defaults,available,proficient,resolve,ownedWeapons,ownedArmor,hasShield});
});
