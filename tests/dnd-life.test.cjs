const test = require('node:test');
const assert = require('node:assert');
require('../juego/rules/dnd/fh-dnd-goap.js');
const L = require('../juego/rules/dnd/fh-dnd-life.js');
const places = [
  {id:'h1',kind:'home',x:0,z:0,owner:'ana'},{id:'w1',kind:'work',x:20,z:0,owner:'ana'},
  {id:'f1',kind:'food',x:5,z:5},{id:'p1',kind:'patrol',x:30,z:0,order:1},{id:'p2',kind:'patrol',x:30,z:20,order:2},
  {id:'b1',kind:'barracks',x:-10,z:0},{id:'g1',kind:'field',x:-30,z:0,diet:'herbivore'}];
const villager = {id:'v',creatureType:'humanoid',life:{tag:'ana'}};
test('aldeano va a trabajar en horario', () => {
  const d = L.decide({actor:villager, memory:{hunger:80,energy:80}, minute:600, at:{x:0,z:0}, places});
  assert.equal(d.placeId,'w1'); assert.equal(d.activity,'walk');
});
test('aldeano con hambre va a comer y come al llegar', () => {
  assert.equal(L.decide({actor:villager, memory:{hunger:10,energy:80}, minute:600, at:{x:0,z:0}, places}).placeId,'f1');
  assert.equal(L.decide({actor:villager, memory:{hunger:10,energy:80}, minute:600, at:{x:5,z:5}, places}).activity,'eat');
});
test('aldeano duerme de noche en casa', () => {
  const d = L.decide({actor:villager, memory:{hunger:80,energy:80}, minute:1400, at:{x:0,z:0}, places});
  assert.equal(d.activity,'sleep');
});
test('turnos de guardia cubren el día con tres guardias', () => {
  for (let m = 0; m < 1440; m += 30) assert.equal([0,1,2].filter(i => L.onDuty(i,3,m)).length, 1);
  const g = {id:'g',bestiaryId:'guard',creatureType:'humanoid'};
  assert.equal(L.decide({actor:g, memory:{hunger:80,energy:80,waypoint:1}, minute:400, at:{x:0,z:0}, places, guards:{index:0,count:3}}).placeId,'p2');
  assert.equal(L.decide({actor:g, memory:{hunger:80,energy:80}, minute:400, at:{x:-10,z:0}, places, guards:{index:1,count:3}}).activity !== 'patrol', true);
});
test('bestias: herbívora pasta, carnívora caza', () => {
  const deer = {id:'d',creatureType:'beast',bestiaryId:'deer'};
  assert.equal(L.decide({actor:deer, memory:{hunger:10,energy:80,wanderSeed:1}, minute:600, at:{x:-20,z:0}, places}).placeId,'g1');
  const wolf = {id:'w',creatureType:'beast',bestiaryId:'wolf'};
  const d = L.decide({actor:wolf, memory:{hunger:10,energy:80,wanderSeed:1}, minute:1400, at:{x:0,z:0}, places, others:[{id:'d',x:6,z:0,hp:5,role:'beast',diet:'herbivore'}]});
  assert.equal(d.activity,'hunt'); assert.equal(d.preyId,'d');
});
test('A* rodea un muro', () => {
  const walk = (x,z) => !(Math.abs(x-6) < 1 && z > -10 && z < 10);
  const p = L.path({x:0,z:0},{x:12,z:0},walk,{cell:1});
  assert.ok(p && p.length > 2);
  const r = L.advance({x:0,z:0}, p, 1000); assert.deepEqual([r.at.x,r.at.z],[12,0]);
});
test('necesidades decaen y se recuperan', () => {
  const m = L.decay({hunger:50,energy:50},60,'walk'); assert.ok(m.hunger < 50 && m.energy < 50);
  assert.ok(L.decay({hunger:50,energy:50},30,'eat').hunger > 90);
});
test('casa y trabajo asignados por id mandan sobre los cercanos', () => {
  const a = {id:'x',creatureType:'humanoid',life:{work:'w2',home:'h2'}};
  const pl = places.concat([{id:'w2',kind:'work',x:-40,z:0},{id:'h2',kind:'home',x:40,z:40}]);
  assert.equal(L.decide({actor:a, memory:{hunger:80,energy:80}, minute:600, at:{x:0,z:0}, places:pl}).placeId,'w2');
  assert.equal(L.decide({actor:a, memory:{hunger:80,energy:80}, minute:1400, at:{x:0,z:0}, places:pl}).placeId,'h2');
  assert.deepEqual(L.belongings(a, pl).map(b=>b.why).sort(), ['home','work']);
});
test('la ruta llega junto a un mueble que bloquea su casilla', () => {
  const walk = (x,z) => !(Math.abs(x-10) < .6 && Math.abs(z) < .6);
  const p = L.path({x:0,z:0},{x:10,z:0},walk,{cell:1});
  assert.ok(p); const end = p[p.length-1]; assert.ok(Math.hypot(end.x-10,end.z) <= 1.5 && walk(end.x,end.z));
});
test('las necesidades guardadas se recuperan', () => {
  const m = L.initMemory({id:'a',lifeNeeds:{hunger:12,energy:34}}); assert.equal(m.hunger,12); assert.equal(m.energy,34);
});

test('rutas: el A* con montículo rodea muros largos y consulta cada casilla una sola vez', () => {
  const L = require('../juego/rules/dnd/fh-dnd-life.js');
  const walls = [[10, 0, 10, 30], [20, 10, 20, 40]], seen = new Map();
  const walk = (x, z) => { const k = x.toFixed(3) + ',' + z.toFixed(3); seen.set(k, (seen.get(k) || 0) + 1);
    return x > 0 && z > 0 && x < 50 && z < 50 && !walls.some(([x1, z1, x2, z2]) => Math.abs(x - x1) < .8 && z >= z1 && z <= z2); };
  const route = L.path({x: 5, z: 5}, {x: 30, z: 5}, walk, {cell: .762, maxNodes: 3000});
  assert.ok(route && route.length >= 3, 'encuentra el rodeo');
  const end = route[route.length - 1]; assert.ok(Math.hypot(end.x - 30, end.z - 5) < .01);
  assert.ok(Math.max(...seen.values()) === 1, 'sin consultas repetidas al motor');
  for (let i = 1; i < route.length; i++) { const a = route[i - 1], b = route[i];
    for (let t = 0; t <= 1; t += .02) assert.ok(walk(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t), 'tramo transitable'); }
});

test('las puertas sin llave no bloquean la vida del pueblo, sin usar la IA de Blakpine Shadows', () => {
  const fs = require('fs'), path = require('path');
  const hook = fs.readFileSync(path.join(__dirname, '../juego/core/fh-multimode-save-hook.js'), 'utf8');
  const block = hook.slice(hook.indexOf('if(!window.FHDndLifeWorld){'), hook.indexOf('population:()=>Array.isArray(DATA.dndPopulation)'));
  assert.match(block, /d\.locked\|\|d\.open\?d:\{\.\.\.d,open:true,passable:true\}/);
  assert.match(block, /openDoorNear:/); assert.match(block, /closeDoors:/);
  assert.doesNotMatch(block, /FHNPCGOAP|fhNpcCanWalk\([^)]*true\)/);
  const eng = fs.readFileSync(path.join(__dirname, '../juego/rules/dnd/fh-dnd-engine.js'), 'utf8');
  assert.match(eng, /W\.openDoorNear\?\.\(at\.floor,next\.x,next\.z\)/);
});

test('quien come termina de comer y quien duerme descansa: no va y viene por un punto de hambre', () => {
  const at = {x:5,z:5}, food = {actor:villager, minute:600, at, places};
  assert.equal(L.decide({...food, memory:{hunger:40,energy:80,activity:'eat'}}).activity, 'eat');
  assert.notEqual(L.decide({...food, memory:{hunger:95,energy:80,activity:'eat'}}).activity, 'eat');
  assert.equal(L.decide({...food, memory:{hunger:40,energy:80,last:{goal:'fed'}}, at:{x:0,z:0}}).placeId, 'f1', 'sigue de camino a la comida');
  assert.equal(L.decide({...food, memory:{hunger:80,energy:80}, minute:800, at:{x:0,z:0}}).placeId, 'f1', 'a mediodía come');
});
test('en su rato libre va a un sitio concreto y se queda: nadie pasea al azar', () => {
  const pl = [{id:'pozo',kind:'water',x:10,z:0},{id:'banco',kind:'social',x:0,z:10}], v = {id:'v',creatureType:'humanoid',life:{role:'villager'}}, memory = {hunger:80,energy:80,anchor:{x:0,z:0,floor:0}};
  const seen = new Set();
  for (let beat = 0; beat < 9; beat++) {
    const go = L.decide({actor:v, memory, minute:1100, at:{x:-4,z:-4}, places:pl, beat}); assert.ok(go.leisure); assert.ok(go.target && !go.target.wander); seen.add(go.placeId);
    const there = L.decide({actor:v, memory, minute:1100, at:{x:go.target.x,z:go.target.z}, places:pl, beat}); assert.equal(there.target, null, 'ya llegó: no se mueve'); assert.equal(there.activity, 'idle');
  }
  assert.ok(seen.size >= 3, 'cambia de sitio entre un rato y otro');
  assert.equal(L.decide({actor:v, memory, minute:1100, at:{x:0,z:0}, places:[], beat:1}).target, null, 'sin lugares marcados se queda en el suyo');
  assert.deepEqual(L.initMemory({id:'v',lifeNeeds:{anchor:{x:3,z:4,floor:0}}}).anchor, {x:3,z:4,floor:0});
});
test('la vista de quien juega toma en cuenta árboles y puertas, y la calcula una vez por momento', () => {
  const fs = require('fs'), path = require('path'), hook = fs.readFileSync(path.join(__dirname, '../juego/core/fh-multimode-save-hook.js'), 'utf8');
  const see = hook.slice(hook.indexOf('canSee(a,b){if(a.floor!==b.floor'), hook.indexOf('canOccupy(p){return !playerPose')); assert.match(see, /fhForestSight\(currentFloor/); assert.match(see, /visibilityDirty/); assert.match(see, /this\.fhSight/);
});
test('en un punto de reunión cada quien tiene su lugar y mira al centro', () => {
  const pl = [{id:'fogata',kind:'social',x:20,z:20}], spots = [];
  for (const id of ['a','b','c','d']) { const base = {actor:{id,creatureType:'humanoid',life:{role:'villager'}}, memory:{hunger:80,energy:80}, minute:1100, places:pl, beat:0, walkable:() => true};
    const go = L.decide({...base, at:{x:15,z:20}}); assert.equal(go.placeId, 'fogata'); assert.ok(Math.hypot(go.target.x - 20, go.target.z - 20) > 1.5, 'no en el centro'); spots.push(go.target.x.toFixed(1) + ',' + go.target.z.toFixed(1));
    const there = L.decide({...base, at:{x:go.target.x,z:go.target.z}}); assert.equal(there.target, null); assert.deepEqual(there.face, {x:20,z:20}); }
  assert.ok(new Set(spots).size >= 3);
});
