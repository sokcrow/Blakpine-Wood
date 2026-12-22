'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const M = require('../juego/assets/fh-easy-map.js');
const ids = () => { let n = 0; return () => 'x' + (++n); };
const edges = (items, set) => items.filter(i => set.has(i.type)).flatMap(M.edgesOf).map(M.edgeKey).sort();

test('una sala trae suelo y cuatro muros', () => {
  const items = M.addRoom([], {x: 2, y: 3, w: 5, h: 4}, {newId: ids()});
  assert.equal(items.filter(i => i.type === 'cobblestone').length, 1);
  assert.equal(items.filter(i => i.type === 'wall').length, 4);
  assert.equal(edges(items, M.WALLS).length, 18);
});
test('dos salas pegadas comparten el muro y las que se pisan se unen', () => {
  const newId = ids(); let items = M.addRoom([], {x: 0, y: 0, w: 4, h: 4}, {newId});
  const beside = M.addRoom(items, {x: 4, y: 0, w: 4, h: 4}, {newId});
  assert.equal(edges(beside, M.WALLS).length, 16 + 12);
  assert.equal(new Set(edges(beside, M.WALLS)).size, 28);
  const over = M.addRoom(items, {x: 2, y: 1, w: 5, h: 2}, {newId}), e = edges(over, M.WALLS);
  assert.ok(!e.includes('v:4:1') && !e.includes('v:4:2'), 'el pasillo abre el muro que atraviesa');
  assert.ok(!e.includes('v:2:1'), 'sin muro dentro de la sala vieja');
  assert.ok(e.includes('v:7:1') && e.includes('h:5:1') && e.includes('h:5:3'));
});
test('la puerta abre un hueco de una casilla y quitarla repone el muro', () => {
  const newId = ids(), items = M.addRoom([], {x: 0, y: 0, w: 6, h: 4}, {newId}), before = edges(items, M.WALLS);
  const made = M.addDoor(items, {x: 3.4, y: 3.8}, {newId});
  assert.deepEqual(edges(made.items, M.DOORS), ['h:3:4']);
  assert.ok(!edges(made.items, M.WALLS).includes('h:3:4'));
  assert.equal(M.addDoor(items, {x: 3, y: 2}, {newId}), null, 'lejos de un muro no se inventa la puerta');
  assert.deepEqual(edges(M.closeDoor(made.items, made.door, {newId}), M.WALLS), before);
});
test('borrar una sala quita sus muros y muebles pero no los de la vecina', () => {
  const newId = ids(); let items = M.addRoom([], {x: 0, y: 0, w: 4, h: 4}, {newId}); const first = items.find(i => i.type === 'cobblestone');
  items = M.addRoom(items, {x: 4, y: 0, w: 4, h: 4}, {newId}); items.push({id: 'mesa', type: 'misc', x: 2, y: 2, w: 1, h: 1}, {id: 'cama', type: 'misc', x: 6, y: 2, w: 1, h: 1});
  const left = M.removeFloor(items, first).items;
  assert.equal(edges(left, M.WALLS).length, 16);
  assert.ok(edges(left, M.WALLS).includes('v:4:2'));
  assert.deepEqual(left.filter(i => i.type === 'misc').map(i => i.id), ['cama']);
});
test('el inicio cae en la primera sala, lejos de los muebles', () => {
  const items = M.addRoom([], {x: 10, y: 10, w: 3, h: 3}, {newId: ids()}); items.push({id: 'm', type: 'misc', x: 11.5, y: 11.5, w: 1, h: 1});
  const p = M.defaultSpawn(items, 40, 40);
  assert.ok(p.x > 10 && p.x < 13 && Math.hypot(p.x - 11.5, p.y - 11.5) >= .9);
});
test('un muro suelto respeta puertas y muros que ya están', () => {
  const newId = ids(), items = M.addDoor(M.addRoom([], {x: 0, y: 0, w: 4, h: 4}, {newId}), {x: 1.5, y: 0.1}, {newId}).items;
  assert.equal(M.addWall(items, {x: 0, y: 0}, {x: 4, y: 0}, {newId}), items);
  assert.equal(edges(M.addWall(items, {x: 0, y: 0}, {x: 7, y: 0}, {newId}), M.WALLS).filter(k => k.startsWith('h') && k.endsWith(':0')).length, 6);
});
