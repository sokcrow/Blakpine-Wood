'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), R = '../juego/mundo/';
const L = require(R + 'fh-mundo-lugar.js'), M = require(R + 'fh-mundo-paso.js'), B = require(R + 'fh-mundo-vida.js'), T = require(R + 'fh-mundo-rutina.js'), V = require(R + 'fh-mundo-odhar.js'), Ruta = require(R + 'fh-mundo-ruta.js');
const place = L.place(V), folk = V.people.filter(p => p.day), flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), tall = p => ({goliath: 2.15, dwarf: 1.35}[p.speciesId] || 1.72);
function town(ids, from, seed = 3) {
  let s = seed * 7919; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, market = T.market(V.shops), streets = T.streets(V.streets), heard = [], people = folk.filter(p => ids.includes(p.id)).map(p => ({...p})); let min = from; for (const q of place.seats) { q.by = null; q.hold = null; }
  for (const p of people) { p.w = M.walker(place.space, M.traits({...B.sheet(p), height: tall(p), bound: place.bound}), {at: [0, 0, 0], tell: e => { if (e.kind === 'caida' && e.dice) heard.push('CAIDA ' + p.id); }}); if (p.watch) p.w.armed = {side: 'R', time: .8}; p.mind = B.mind(p, place, {crew: people, market, streets, rnd, say: () => {}}); }
  for (const p of people) p.mind.settle(min); const foe = {pos: [0, 0, -300], speed: 0};
  return {people, heard, who: id => people.find(p => p.id === id), run(minutes, each) { const dt = 1 / 15; for (let i = 0; i < minutes * 15; i++) { min += dt; for (const p of people) { const now = {me: foe, seen: false, minutes: min % 1440, fall: 0, think: 50}; for (let k = 0; k < 2; k++) p.w.step(dt / 2, p.mind.step(dt / 2, now)); } if (each?.()) return true; } return !each; }};
}
test('Beinn Odhar: cada quien tiene casa, y cada lugar de su día existe', () => {
  for (const p of folk) { assert.ok(place.houses.some(h => h.id === p.home), p.id); if (p.shop) assert.ok(V.shops[p.shop], p.id); assert.ok(p.soul && p.oficio, p.id); for (const e of p.day) assert.ok(e.where === 'casa' || place.houses.some(h => h.id === e.where) || place.spots[e.where] || V.rounds[e.where] || place.seats.some(s => s.group === e.where) || e.act === 'compra', `${p.id}: ${e.act} ${e.where}`); }
  for (const id in V.shops) assert.ok(place.spots[V.shops[id].front], id); for (const w of V.wells) assert.ok(place.spots[w]); for (const g of V.guiones) for (const k of ['witness', 'villain', 'leader']) assert.ok(folk.some(p => p.id === g[k]), g.title); for (const n of V.news) for (const id of n.who) assert.ok(folk.some(p => p.id === id));
  for (const g in V.tasks) for (const [spot] of V.tasks[g]) assert.ok(place.spots[spot], spot);
});
test('en un teléfono caben los que cuentan: guardia, tiendas y los del paso', () => { const first = V.people.slice(0, 14); assert.ok(first.filter(p => p.watch).length >= 3); assert.equal(first.filter(p => p.foe).length, 3); });
test('la mañana entera: todos llegan a donde les toca, sin caídas y sin nadie perdido', () => { const c = town(folk.map(p => p.id), 7.1 * 60); c.run(130); assert.deepEqual(c.heard, []); for (const p of c.people) assert.ok(!p.mind.day.job.lost, `${p.id} ${p.mind.day.job.e.act} ${p.w.pos}`); });
test('la guardia del camino baja a su puesto y vuelve a dormir', () => { const c = town(['eilidh'], 4.9 * 60), e = c.who('eilidh'); assert.ok(c.run(120, () => flat(e.w.pos, [2.6, 0, -33]) < 1)); const n = town(['eilidh'], 20.4 * 60), q = n.who('eilidh'); assert.ok(n.run(200, () => q.mind.asleep)); });
test('nadie duerme en la cama de otro y los asaltantes caben en el paso', () => {
  const c = town(folk.map(p => p.id), 2 * 60), beds = c.people.filter(p => p.mind.asleep).map(p => p.w.rest.seat); assert.ok(beds.length >= folk.length - 2, beds.length); assert.equal(new Set(beds).size, beds.length);
  const who = M.traits({height: 1.8, bound: place.bound}), m = Ruta.map(place.space, who), E = V.encounters[0]; for (const p of V.people.filter(p => p.foe)) { const y = place.land.ground(...p.at).y; assert.equal(m.stand(p.at[0], y, p.at[1]), 1, p.id); assert.ok(Math.hypot(p.at[0] - E.at[0], p.at[1] - E.at[1]) < E.r); }
  const at = ([x, z]) => [x, place.land.ground(x, z).y, z], s = Ruta.search(m, at([0, -10]), at(E.at), {most: 40000}); s.work(); assert.ok(s.reached, 'del portón al paso se llega andando'); assert.ok(s.route.every(e => e.kind === 'anda')); const h = Ruta.search(m, at(E.at), at(E.home), {most: 40000}); h.work(); assert.ok(h.reached, 'y del paso hacia el norte también');
  const y = place.space.floorAt(V.refuge.at[0], V.refuge.at[1], 2).y; assert.equal(m.stand(V.refuge.at[0], y, V.refuge.at[1]), 1, 'refugio');
});
