'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), R = '../juego/mundo/';
const O = require(R + 'fh-mundo-ojos.js'), B = require(R + 'fh-mundo-vida.js'), M = require(R + 'fh-mundo-paso.js'), F = require(R + 'fh-mundo-forma.js'), L = require(R + 'fh-mundo-lugar.js'), C = require(R + 'fh-mundo-campo.js');
const FT = .3048, DAY = {elevation: .8, cloud: 0, moon: {lit: 0}}, NIGHT = {elevation: -.6, cloud: 0, moon: {lit: 0}}, MOON = {elevation: -.6, cloud: 0, moon: {lit: 1}}, near = (a, b, e = .1) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('de día se ve a diez pies por punto de Percepción pasiva', () => { near(O.light(DAY, {passive: 10}).out, 100 * FT); near(O.light(DAY, {passive: 14}).out, 140 * FT); assert.equal(O.light(DAY, {passive: 10}).dark, 0); });
test('a oscuras un humano solo ve a 2 pies; con visión en la oscuridad, 60 pies en grises', () => {
  const h = O.light(NIGHT, {passive: 12}), e = O.light(NIGHT, {passive: 12, darkvision: 60 * FT}); near(h.out, 2 * FT); assert.equal(h.dark, 0); near(e.dark, 60 * FT);
  assert.equal(O.looks(h, 5), null); assert.equal(O.looks(h, .5), 'color'); assert.equal(O.looks(e, 15), 'gris'); assert.equal(O.looks(e, 20), null);
});
test('lo que tiene luz se ve de lejos y a color, también para quien no ve a oscuras', () => { const h = O.light(NIGHT, {passive: 10}); assert.equal(O.looks(h, 40, {lamp: true}), 'color'); assert.equal(O.looks(h, 40, {lamp: true, clear: false}), null); });
test('con luna llena se ve menos que de día, pero se ve; bajo techo no', () => { const m = O.light(MOON, {passive: 12}); assert.ok(m.out > 15 && m.out < O.light(DAY, {passive: 12}).out); near(m.in, 2 * FT); });
test('la niebla y la lluvia fuerte acortan la vista, de día y de noche', () => { near(O.light(DAY, {passive: 12, blurred: true}).out, 70 * FT); near(O.light(DAY, {passive: 12, fog: 6}).out, 6); assert.ok(O.light(NIGHT, {passive: 12, darkvision: 60 * FT, fog: 6}).dark <= 6); });
test('a quién alcanza a ver un NPC según la luz', () => { const g = {passive: 14}, d = {passive: 14, darkvision: 60 * FT}; assert.ok(O.spots(g, 40, 'clara')); assert.ok(!O.spots(g, 40, 'tenue')); assert.ok(!O.spots(g, 3, 'oscura')); assert.ok(O.spots(d, 15, 'oscura')); });
test('la memoria se duplica con cada punto de modificador de INT', () => { assert.equal(O.span(10), 60); assert.equal(O.span(12), 120); assert.equal(O.span(8), 30); assert.ok(O.span(3) < 6); assert.ok(O.span(20) > 1800); assert.ok(O.placeSpan(10) > O.span(10)); });

test('el lugar: solo existe lo visto; lo que se deja de ver se recuerda y luego se olvida', () => {
  const m = O.map(40), l = O.light(DAY, {passive: 10}), dark = O.light(NIGHT, {passive: 10}), box = [[9, 0, -1], [11, 2, 1]]; assert.equal(m.box(...box), 0);
  m.look(0, [0, 1.6, 0], l, [], () => true, 10); assert.equal(m.box(...box), 2); m.look(1, [0, 1.6, 0], dark, [], () => true, 10); assert.equal(m.box(...box), 1); assert.ok(m.knows(10, 0) > .9);
  m.look(O.placeSpan(10) + 2, [0, 1.6, 0], dark, [], () => true, 10); assert.equal(m.box(...box), 0); assert.equal(m.knows(10, 0), 0);
  const fool = O.map(40); fool.look(0, [0, 1.6, 0], l, [], () => true, 3); fool.look(90, [0, 1.6, 0], dark, [], () => true, 3); assert.equal(fool.box(...box), 0, 'con INT 3 ya se le olvidó');
});
test('el lugar: de noche, un farol lejano descubre lo que alumbra y nada más', () => { const m = O.map(40), n = O.light(NIGHT, {passive: 10}); m.look(0, [0, 1.6, 0], n, [{p: [20, 2, 0], on: true, dim: 13.7}], () => true, 10); assert.equal(m.box([19, 0, -1], [21, 2, 1]), 2); assert.equal(m.box([5, 0, -1], [7, 2, 1]), 0); assert.ok(m.pic[m.at(20, 0) * 4 + 1] > 60, 'queda pintado en el plano'); assert.equal(m.pic[m.at(-10, 0) * 4 + 1], 0); });
test('dónde buscar: el listo prueba más lugares, y primero hacia donde iba', () => { const b = {pos: [0, 0, 0], yaw: Math.PI / 2, speed: 3}, fool = O.trail(O.recall({}, b, 0, 4)), wise = O.trail(O.recall({}, b, 0, 16)); assert.equal(fool.length, 1); assert.equal(wise.length, 5); assert.ok(wise[1][0] > 4 && Math.abs(wise[1][1]) < .1); });

const place = L.place(C);
function guard(int, seconds, seen, more = {}) { const said = [], w = M.walker(place.space, M.traits({...B.SHEETS.guard, height: 1.75, bound: place.bound}), {at: [-13, place.space.floorAt(-13, -7.5).y, -7.5]}), p = {beingId: 'guard', watch: true, passive: 12, wits: {int, wis: 11}, path: [[-13, -7.5], [-19, -3.4]], w, ...more}, foe = {pos: [-10, 0, -4], speed: 2, yaw: 1}, mind = B.mind(p, place, {say: t => said.push(t), crew: more.crew}); let t = 0, busy = 0; for (; t < seconds; t += 1 / 30) { w.step(1 / 30, mind.step(1 / 30, {me: foe, seen: seen(t), sneak: true, minutes: 720, fall: 0})); if (mind.chasing) busy = t; } return {said, mind, busy, p}; }
test('el guardia listo busca más tiempo que el torpe, y todos terminan por rendirse', () => { const a = guard(4, 90, t => t < 2), b = guard(14, 90, t => t < 2); assert.ok(b.busy > a.busy + 4, `${a.busy} y ${b.busy}`); assert.equal(a.mind.want, 'rutina'); assert.equal(b.mind.want, 'rutina'); assert.ok(b.mind.memory, 'el listo todavía se acuerda'); assert.equal(a.mind.memory, null, 'el torpe ya no'); });
test('si lo vio solo un momento, va a ver', () => { const g = guard(10, 1.6, t => t > .3 && t < .6); assert.equal(g.mind.want, 'curiosea'); });
test('le avisa a otro guardia cercano, y ese también lo recuerda', () => { let told = null; const mate = {watch: true, w: {pos: [-12, 0, -8]}, mind: {tell: m => (told = m, true)}}, g = guard(12, 30, t => t < 2, {crew: [mate]}); assert.ok(told); assert.ok(g.said.includes('¡Por allá se fue!')); });
