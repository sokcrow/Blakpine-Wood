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
    const perim = it.filter(i=>(i.type==='red_wall'||i.type==='door')&&[i.a,i.b].every(p=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h));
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
test('agua: río, lago o costa; nada construido ni cultivado dentro, la calle hace de puente', () => {
  const W = require('../juego/assets/fh-water-bodies.js');
  for (const water of ['river','lake','coast']) for (const seed of ['w1','w2','w3']) {
    const m = G.generate({seed,houses:8,water}), it = m.floors[0].items, wat = it.filter(i=>i.type==='water');
    assert.equal(wat.length, 1, water);
    const w = wat[0];
    for (const r of it.filter(i=>['room','dirt'].includes(i.type))) assert.ok(!(r.x < w.x+w.w && w.x < r.x+r.w && r.y < w.y+w.h && w.y < r.y+r.h), water+' '+seed+' '+r.label);
    for (const p of it.filter(i=>i.lifePlace?.kind==='patrol')) assert.equal(W.infoAt(it, p.x, p.y), null, 'patrulla seca');
    if (water === 'river') { assert.equal(W.infoAt(it, 32, w.y + 2.5), null, 'puente en la calle'); assert.ok(W.infoAt(it, 10, w.y + 2.5).deep); }
  }
  assert.equal(G.generate({seed:'x',water:'none'}).floors[0].items.filter(i=>i.type==='water').length, 0);
});

test('casas con pared roja (losa y tejado a dos aguas) y chimenea con humo', () => {
  const G = require('../juego/assets/fh-village-gen.js');
  const m = G.generate({seed: 'techo', houses: 4, water: 'none'}), f = m.floors[0];
  assert.equal(f.items.filter(i => i.type === 'wall').length, 0, 'sin muros azules en el perímetro');
  assert.ok(f.items.filter(i => i.type === 'red_wall').length >= 12);
  assert.ok(f.items.filter(i => i.type === 'door').every(d => d.roofBoundary === true));
  assert.equal(f.roof.shape, 'gable');
  const fires = f.items.filter(i => i.lightKind === 'fireplace');
  assert.ok(fires.length >= 5 && fires.every(i => i.lightOn));
  const fire = require('../juego/assets/fh-medieval-fire-vfx.js');
  const slab = {enabled: true, spans: [{x: 0, y: 0, w: 64, h: 64}]};
  assert.equal(fire.chimneyTopFt(m.floors, [slab], 0, fires[0].x, fires[0].y), 10 + 6 + 3);
});
