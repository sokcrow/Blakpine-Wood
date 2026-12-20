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
