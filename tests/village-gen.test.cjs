const test = require('node:test');
const assert = require('node:assert');
const G = require('../juego/assets/fh-village-gen.js');
const box = i => i.a ? null : i.type === 'room' || i.type === 'dirt' ? {x:i.x,y:i.y,w:i.w,h:i.h} : null;
test('la misma semilla da la misma aldea; otra semilla, otra', () => {
  const a = G.generate({seed:'s1',houses:5}), b = G.generate({seed:'s1',houses:5}), c = G.generate({seed:'s2',houses:5});
  assert.deepEqual(a.floors, b.floors); assert.notDeepEqual(a.floors[0].items.map(i=>[i.x,i.y]), c.floors[0].items.map(i=>[i.x,i.y]));
});
test('edificios y campos no se pisan y quedan dentro del mapa', () => {
  for (const seed of ['a','b','c','d','e']) {
    const m = G.generate({seed,houses:10}), rects = m.floors[0].items.filter(i=>['room','dirt'].includes(i.type));
    for (const r of rects) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= G.SIZE && r.y + r.h <= G.SIZE);
    for (let i = 0; i < rects.length; i++) for (let j = i+1; j < rects.length; j++) {
      const a = rects[i], b = rects[j]; assert.ok(!(a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.h && b.y < a.y+a.h), seed+': '+a.id+' pisa '+b.id);
    }
  }
});
test('cada edificio tiene una puerta y muros cerrados alrededor', () => {
  const m = G.generate({seed:'puertas',houses:6}), it = m.floors[0].items, rooms = it.filter(i=>i.type==='room');
  assert.equal(it.filter(i=>i.type==='door').length, rooms.length);
  for (const r of rooms) {
    const perim = it.filter(i=>(i.type==='wall'||i.type==='door')&&[i.a,i.b].every(p=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h));
    const len = perim.reduce((t,i)=>t+Math.hypot(i.b.x-i.a.x,i.b.y-i.a.y),0);
    assert.ok(Math.abs(len - 2*(r.w+r.h)) < 1e-6, r.label);
  }
});
test('oficios, tiendas, gremios y lugares para la IA', () => {
  const m = G.generate({seed:'oficios',houses:4}), it = m.floors[0].items;
  const vendors = it.filter(i=>i.shop).map(i=>i.shop.vendor).sort();
  assert.deepEqual(vendors, ['artificer_guild','artisan_guild','changer','market','tavern']);
  const kinds = new Set(it.filter(i=>i.lifePlace).map(i=>i.lifePlace.kind));
  for (const k of ['home','work','food','field','patrol','post','barracks','water']) assert.ok(kinds.has(k), k);
  assert.ok(it.some(i=>i.lifePlace?.kind==='work'&&i.lifePlace.guild));
});
test('pobladores con casa y trabajo que existen en el mapa, sin pasar de 22', () => {
  const m = G.generate({seed:'gente',houses:10}), ids = new Set(m.floors[0].items.map(i=>i.id)), pop = m.dndPopulation;
  assert.ok(pop.length <= 22 && pop.length > 5);
  assert.equal(pop.filter(p=>p.life.role==='guard').length, 3);
  for (const p of pop) { assert.ok(ids.has(p.at)); for (const k of ['home','work','post']) if (p.life[k]) assert.ok(ids.has(p.life[k]), k); }
  assert.equal(m.environment.enabled, true);
});
