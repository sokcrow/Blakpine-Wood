'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), R = '../juego/mundo/';
const Q = require(R + 'fh-mundo-calor.js'), L = require(R + 'fh-mundo-lugar.js'), G = require(R + 'fh-mundo-gesto.js'), O = require(R + 'fh-mundo-odhar.js'), T = require(R + 'fh-mundo-rutina.js');
const fire = Q.source('fogata', 0, 0, 0);
test('el calor baja con la distancia y una pared lo tapa', () => {
  const h = d => Q.heat([fire], [d, 0, 0]); assert.equal(h(.8), 1); assert.ok(h(2) > h(3) && h(3) > 0); assert.equal(h(6), 0); const casa = {}; assert.equal(Q.heat([{...fire, house: casa}], [1, 0, 0]), 0); assert.equal(Q.heat([{...fire, house: casa}], [1, 0, 0], casa), 1);
});
test('junto al fuego no cuaja la nieve, y con más nieve limpia menos', () => { assert.ok(Q.bare([fire], [1.5, 0, 0], .7)); assert.ok(!Q.bare([fire], [4, 0, 0], .7)); assert.ok(Q.reach(fire, 1) < Q.reach(fire, 0)); });
test('un conjuro de fuego entibia el suelo un rato y luego se enfría', () => {
  const t = Q.trail(); assert.ok(!t.add([0, 9, 0], 0)); assert.ok(t.add([0, .5, 0], 0)); t.add([.3, .5, 0], 0); assert.equal(t.list.length, 1); assert.ok(Q.bare(t.list, [1, 0, 0])); for (let i = 0; i < Q.LASTS + 1; i++) t.step(1); assert.equal(t.list.length, 0);
});
test('las manos van al fuego una vez por visita, no a cada rato', () => {
  const p = G.player('yo'), run = (s, fire, speed = 0) => { let n = 0, was = false; for (let i = 0; i < s * 30; i++) { const g = p.step(1 / 30, {ok: true, L: true, R: true, speed, chill: .5, fire}), on = g?.set === 'lumbre'; if (on && !was) n++; was = on; } return n; }, f = {turn: 0, low: 1};
  assert.equal(run(5, null), 0); assert.equal(run(60, f), 1, 'una sola vez'); for (let i = 0; i < 6; i++) assert.equal(run(1, null, 2) + run(3, f), 0, 'entrar y salir no lo repite'); run(50, null, 1); assert.equal(run(20, f), 1, 'si se fue de verdad, sí');
});
test('caminando no se calienta las manos, y con una mano ocupada usa la otra', () => {
  const p = G.player('a'), f = {turn: 0, low: 1}; for (let i = 0; i < 300; i++) assert.notEqual(p.step(1 / 30, {ok: true, L: true, R: true, speed: 1.5, chill: .5, fire: f})?.set, 'lumbre'); const q = G.player('b'); let seen = null; for (let i = 0; i < 400 && !seen; i++) { const g = q.step(1 / 30, {ok: true, L: true, R: false, speed: 0, chill: .5, fire: f}); if (g?.set === 'lumbre' && g.L) seen = g; } assert.ok(seen && !seen.R);
});
test('en Beinn Odhar ningún puesto de guardia está lejos de un fuego, y la ronda pasa por varios', () => {
  const place = L.place(O), posts = new Set(O.people.filter(p => p.day).flatMap(p => p.day).filter(e => e.act === 'guardia').map(e => e.where)); assert.ok(posts.size >= 2);
  assert.deepEqual(Q.cold([...posts].map(k => place.spots[k]), place.hearths), []); for (const k in O.rounds) assert.ok(O.rounds[k].filter(q => place.hearths.some(h => h.hands && !h.house && Math.hypot(h.p[0] - q[0], h.p[2] - q[1]) < 4)).length >= 3, k);
  assert.ok(place.hearths.some(h => h.kind === 'fragua') && place.hearths.filter(h => h.kind === 'chimenea').length > 4); assert.ok(place.hearths.every(h => h.kind !== 'chimenea' || h.house));
});
test('con frío la ronda se arrima a los fuegos y sigue; sin frío pasa de largo', () => {
  const M = require(R + 'fh-mundo-paso.js'), B = require(R + 'fh-mundo-vida.js'), place = L.place(O), run = cold => {
    const p = {...O.people.find(p => p.id === 'murdo')}; let s = 99, min = 8 * 60; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; p.w = M.walker(place.space, M.traits({...B.sheet(p), height: 1.35, bound: place.bound}), {at: [0, 0, 0]}); p.mind = B.mind(p, place, {crew: [p], market: T.market(O.shops), streets: T.streets(O.streets), rnd, say: () => {}}); p.mind.settle(min);
    const stops = new Set(), legs = new Set(); let still = 0; for (let i = 0; i < 15 * 420; i++) { min += 1 / 60; p.w.step(1 / 15, p.mind.step(1 / 15, {me: {pos: [0, 0, -300], speed: 0}, seen: false, minutes: min % 1440, fall: 0, think: 50, cold})); still = p.w.speed < .05 ? still + 1 / 15 : 0; const f = place.hearths.find(h => h.hands && !h.house && Math.hypot(h.p[0] - p.w.pos[0], h.p[2] - p.w.pos[2]) < h.hands); if (still > 5 && f) stops.add(f); O.rounds.fuerte.forEach((q, k) => { if (Math.hypot(q[0] - p.w.pos[0], q[1] - p.w.pos[2]) < 3) legs.add(k); }); } return {stops: stops.size, legs: legs.size};
  }; const a = run(true), b = run(false); assert.ok(a.stops >= 3, 'paradas ' + a.stops); assert.equal(b.stops, 0); assert.ok(a.legs >= 8, 'vueltas ' + a.legs);
});
