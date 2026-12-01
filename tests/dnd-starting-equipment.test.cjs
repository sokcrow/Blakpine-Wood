'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const R=require('../juego/rules/dnd/fh-dnd-rules.js'),A=require('../juego/rules/dnd/fh-dnd-races.js'),B=require('../juego/rules/dnd/fh-dnd-backgrounds.js'),K=require('../juego/rules/dnd/fh-dnd-starting-equipment.js'),M=require('../juego/rules/dnd/fh-dnd-creator-model.js'),S=require('../juego/rules/dnd/fh-dnd-sheet.js'),T=require('../juego/rules/dnd/fh-dnd-rules-strings.js'),Save=require('../juego/rules/dnd/fh-dnd-save-adapter.js'),Combat=require('../juego/rules/dnd/fh-dnd-combat.js');
function build(classId='fighter',backgroundId='sailor'){
 const input=M.initial({ancestryRules:'2014',backgroundRules:'2014',startingEquipment:true});
 Object.assign(input,{name:'Brann',classId,speciesId:'dwarf',subraceId:'hill-dwarf',backgroundId});
 // Discover the catalogue ID; display names are not accepted by the resolver.
 input.subraceId=Object.keys(A.races.dwarf.variants).find(id=>A.options('dwarf',id).hpPerLevel===1);
 input.raceChoices.tools=['smiths'];const race=A.resolve(input),bg=B.options(backgroundId),known=[...race.languages];
 for(let i=0;i<bg.languageCount;i++){const id=A.languages.find(id=>!known.includes(id));input.backgroundChoices.languages.push(id);known.push(id);}
 for(const group of bg.toolSlots)input.backgroundChoices.tools.push(B.toolGroups[group].find(id=>!race.tools.includes(id)&&!input.backgroundChoices.tools.includes(id)));
 const context=M.skillContext(input);input.skills=R.classes[classId].skills.filter(id=>!context.fixed.includes(id)).slice(0,R.classes[classId].skillCount);
 input.raceSkillReplacements=R.skillIds.filter(id=>!context.fixed.includes(id)&&!input.skills.includes(id)).slice(0,context.duplicates);
 if(classId==='rogue')input.expertise=[...context.fixed,...input.skills].slice(0,2);
 input.equipmentChoices=K.defaults(classId,backgroundId,{race,training:M.equipment(input).armor});
 return equip(input);
}
function resolved(input){const race=A.resolve(input);return K.resolve(input,M.background(input,{validate:true,race}),{race,training:M.equipment(input).armor});}
function equip(input){const kit=resolved(input),weapons=K.ownedWeapons(kit.inventory);input.armorId=K.ownedArmor(kit.inventory)[0]||'none';input.weaponId=weapons[0];input.shield=K.hasShield(kit.inventory)&&!M.weapons[input.weaponId].twoHanded;input.defenseMode=input.armorId==='none'&&['monk','barbarian'].includes(input.classId)?input.classId:'armor';return input;}
const qty=(inventory,id)=>inventory.items.find(i=>i.id===id)?.quantity||0;
test('12 clases × 13 trasfondos: posesiones reales, monedas, ataques y persistencia sin mutaciones',()=>{
 const snapshot=JSON.stringify(K);
 for(const classId of Object.keys(K.catalog))for(const bg of Object.keys(B.catalog)){
  const input=build(classId,bg),before=JSON.stringify(input),p=M.create(input,T).character;
  assert.ok(S.valid(p),classId+' '+bg);assert.ok(S.validInventory(p.inventory));assert.equal(p.inventory.coins.gp,B.options(bg).goldGp);
  assert.equal(new Set(p.inventory.items.map(i=>i.id)).size,p.inventory.items.length);assert.ok(p.inventory.items.every(i=>i.quantity>0));
  assert.ok(p.attacks.some(a=>a.id===input.weaponId));assert.deepEqual(JSON.parse(JSON.stringify(p)).inventory,p.inventory);assert.equal(JSON.stringify(input),before);
  assert.equal(p.inventory.coins.cp,0);assert.equal(p.features.startingEquipment.classId,classId);
 }assert.equal(JSON.stringify(K),snapshot);
});
test('guerrero recibe cota de malla, arma, escudo, ballesta, 20 virotes y mochila, más trasfondo',()=>{
 const p=M.create(build(),T).character,i=p.inventory;
 assert.equal(qty(i,'chain'),1);assert.equal(qty(i,'shield'),1);assert.equal(qty(i,'lightCrossbow'),1);assert.equal(qty(i,'crossbow-bolt'),20);
 assert.equal(qty(i,'torch'),10);assert.equal(qty(i,'rations-day'),10);assert.equal(qty(i,'club'),1);assert.equal(qty(i,'common-clothes'),1);assert.equal(i.coins.gp,10);
 assert.equal(p.armorClass,18);assert.equal(p.speedFt,25);assert.ok(!p.attacks.some(a=>a.id==='lightCrossbow'),'dos manos guardadas mientras usa escudo');
 const noShield=build();noShield.shield=false;assert.ok(M.create(noShield,T).character.attacks.some(a=>a.id==='lightCrossbow'));
});
test('packs se expanden con cantidades y procedencia; duplicados suman sin perder fuentes',()=>{
 const input=build('bard','entertainer');input.equipmentChoices.pack={option:'entertainers-pack',picks:[]};
 const i=M.create(equip(input),T).character.inventory;assert.equal(qty(i,'costume'),3);assert.equal(qty(i,'disguise-kit'),1);assert.deepEqual(i.items.find(i=>i.id==='costume').sources,['class','background']);
 assert.equal(qty(i,'rations-day'),5);assert.equal(qty(i,'leather'),1);
});
test('selecciones libres admiten dos armas iguales; no convierten posesión en competencia',()=>{
 const fighter=build();fighter.equipmentChoices.weapons={option:'two-martial',picks:['greatsword','greatsword']};
 const p=M.create(equip(fighter),T).character;assert.equal(qty(p.inventory,'greatsword'),2);assert.equal(p.attacks.find(a=>a.id==='greatsword').damageCount,2);
 const sorc=build('sorcerer');sorc.equipmentChoices.weapon={option:'simple',picks:['spear']};sorc.weaponId='spear';sorc.shield=false;
 const s=M.create(sorc,T).character,a=S.attack(s,'spear');assert.equal(s.attacks.find(a=>a.id==='spear').proficient,false);assert.equal(a.attackBonus,R.modifier(s.abilities.str));
});
test('condiciones del clérigo: martillo con competencia racial y sin armadura pesada gratuita',()=>{
 const input=build('cleric');input.equipmentChoices.weapon={option:'warhammer',picks:[]};assert.doesNotThrow(()=>M.create(equip(input),T));
 input.equipmentChoices.armor={option:'chain',picks:[]};assert.throws(()=>resolved(input),/DND_KIT_CHOICES_INVALID/);
});
test('rechaza opciones alteradas, objetos ajenos, cantidades y monedas inválidas',()=>{
 const input=build();assert.throws(()=>M.create({...input,armorId:'plate'},T),/DND_KIT_NOT_OWNED/);assert.throws(()=>M.create({...input,weaponId:'greataxe'},T),/DND_KIT_NOT_OWNED/);
 const bad=JSON.parse(JSON.stringify(input));bad.equipmentChoices.weapons.picks=['plate'];assert.throws(()=>M.create(bad,T),/DND_KIT_CHOICES_INVALID/);
 const p=M.create(input,T).character;p.inventory.coins.gp=-1;assert.equal(S.valid(p),false);p.inventory.coins.gp=10;p.inventory.items[0].quantity=-1;assert.equal(S.valid(p),false);
 assert.throws(()=>M.create({...input,equipmentMode:'free-money'},T),/DND_KIT_MODE_INVALID/);
});
test('guardar/cargar conserva consumo y monedas actuales; no vuelve a otorgar el kit',()=>{
 const character=M.create(build(),T).character,map={__dndCharacter:{sheet:character}};
 const state=Save.initial(map);assert.deepEqual(state.dnd.player.inventory,character.inventory);
 state.dnd.player.inventory.coins.gp=3;state.dnd.player.inventory.items.find(i=>i.id==='torch').quantity=2;
 let saved=Save.capture(state,map),restored=Save.restore(saved.world,saved.rules.data,map);
 for(let n=0;n<3;n++){assert.equal(restored.dnd.player.inventory.coins.gp,3);assert.equal(qty(restored.dnd.player.inventory,'torch'),2);saved=Save.capture(restored,map);restored=Save.restore(saved.world,saved.rules.data,map);}
 assert.equal(character.inventory.coins.gp,10);assert.equal(qty(character.inventory,'torch'),10);
 const Manager=require('../juego/assets/fh-dnd-character-manager.js'),data=new Map(),registry=Manager.registry({getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)});
 const entry=registry.upsert({name:character.name,character});assert.deepEqual(registry.select(entry.id).sheet.inventory,character.inventory);
});
test('fichas anteriores siguen válidas y no reciben kits al cargarlas',()=>{
 const pilot=S.createPilot();assert.equal(pilot.inventory,undefined);assert.ok(S.valid(pilot));
 const map={__dndCharacter:{sheet:pilot}},state=Save.initial(map),saved=Save.capture(state,map);assert.equal(Save.restore(saved.world,saved.rules.data,map).dnd.player.inventory,undefined);
});
test('los recursos llegan al creador y al documento real de sesión',()=>{
 for(const path of ['index.html','tests/fixtures/dnd-creator-preview.html']){const html=fs.readFileSync(path,'utf8');assert.ok(html.indexOf('fh-dnd-starting-equipment.js')<html.indexOf('fh-dnd-creator-model.js'));assert.ok(html.indexOf('fh-dnd-starting-equipment-strings.js')<html.indexOf('fh-dnd-guided-creator.js'));}
 const hook=fs.readFileSync('juego/core/fh-multimode-save-hook.js','utf8');assert.match(hook,/rules\/dnd\/fh-dnd-starting-equipment-strings\.js/);
});
test('cada variante y objeto de los grupos resuelve inventario sin otorgar alternativas a la vez',()=>{
 let checked=0;
 for(const classId of Object.keys(K.catalog))for(const slot of K.slots(classId,'sailor'))for(const option of slot.options){
  const base=build(classId),race=A.resolve(base),context={race,training:M.equipment(base).armor};if(!K.available(option,classId,context))continue;
  const variants=option.group?K.groups[option.group]:[null];
  for(const item of variants){const input=build(classId);input.equipmentChoices[slot.id]={option:option.id,picks:option.group?Array(option.count).fill(item):[]};
   const kit=resolved(input);assert.ok(S.validInventory(kit.inventory));assert.ok(kit.inventory.items.every(i=>i.quantity>0));
   assert.doesNotThrow(()=>M.create(equip(input),T),classId+' '+slot.id+' '+option.id+' '+item);checked++;
  }
 }assert.ok(checked>300,checked+' variantes');
});
