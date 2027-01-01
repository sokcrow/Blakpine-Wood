'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), R = '../juego/mundo/';
const L = require(R + 'fh-mundo-lugar.js'), M = require(R + 'fh-mundo-paso.js'), B = require(R + 'fh-mundo-vida.js'), T = require(R + 'fh-mundo-rutina.js'), V = require(R + 'fh-mundo-villa.js'), O = require(R + 'fh-mundo-oficios.js'), D = require(R + 'fh-mundo-vajilla.js'), G = require(R + 'fh-mundo-gesto.js');
const place = L.place(V), DAY = 1440, inn = place.seats.filter(s => s.house?.id === 'posada' && s.kind === 'sienta'), sane = l => { assert.ok(l.length); for (const o of l) for (const k of ['x', 'y', 'z']) assert.ok(o[k] === undefined || Number.isFinite(o[k])); };
const rnd = seed => { let s = seed * 7919; return () => (s = s * 16807 % 2147483647) / 2147483647; };
/* La posada con su personal de mesas y su gente sentada; seen dice si quien juega lo alcanza a ver. */
function tavern(ids, {seen = () => true, act = 'come', from = 780, seed = 3} = {}) {
  for (const q of place.seats) { q.by = null; q.hold = null; } const r = rnd(seed), market = T.market(V.shops), streets = T.streets(V.streets), people = V.people.filter(p => ['candela','remigia'].includes(p.id) || ids.includes(p.id)).map(p => ({...p, pack: null})); let min = from;
  const service = place.service = D.create(place, {people: () => people, minute: () => min, seen, rnd: r});
  for (const p of people) { p.w = M.walker(place.space, M.traits({...B.sheet(p), height: 1.72, bound: place.bound}), {at: [0, 0, 0]}); p.mind = B.mind(p, place, {crew: people, market, streets, rnd: r, say() {}}); p.mind.settle(min); }
  const free = inn.filter(s => Math.abs(s.y - place.spots['posada.barra'].y) < .5 && !D.lay(s, place.space)?.lap), guests = people.filter(p => ids.includes(p.id)); guests.forEach((p, i) => { p.mind = null; p.w.put([free[i].at[0], free[i].y, free[i].at[1]], free[i].yaw); p.w.vajilla = true; p.w.rest = {act, k: 1, seat: free[i]}; });
  const candela = people.find(p => p.id === 'candela'), dt = 1 / 30;
  return {people, guests, candela, service, of: p => service.list.find(m => m.p === p), run(secs, each) { for (let i = 0; i < secs * 30; i++) { min += dt / 60; for (const candela of people.filter(p=>p.mind)) { candela.w.step(dt, candela.mind.step(dt, {me: {pos: [0, 0, -300], speed: 0}, seen: false, minutes: min % DAY, fall: 0, think: 50})); G.tick(candela.w, dt); } service.step(dt); if (each?.(i / 30)) return true; } return false; }};
}
test('cada plato y cada taza se construye lleno, a medias y vacío, y sin gastar de más', () => {
  assert.ok(Object.keys(D.PLATOS).length >= 10); assert.ok(Object.keys(D.TAZAS).length >= 6); for (const id in D.PLATOS) { const p = D.PLATOS[id]; assert.ok(p.name && p.bites > 0 && ['cuchara', 'mano'].includes(p.eat), id); const n = [1, .5, 0].map(k => { const l = p.make(k); sane(l); return JSON.stringify(l); }); assert.equal(new Set(n).size, 3, id + ' se vacía'); }
  for (const id in D.TAZAS) for (const d in D.BEBIDAS) for (const k of [1, .4, 0]) sane(D.TAZAS[id].make(k, d)); sane(D.charola());
});
test('todos piden algo que existe, y cada región sirve lo suyo', () => {
  for (const region of ['vado', 'altas']) for (const p of V.people) for (const minute of [420, 780, 1170]) for (const act of ['come', 'bebe']) { const o = D.order(p, {minute, act, region}); assert.ok(D.TAZAS[o.cup.id] && D.BEBIDAS[o.cup.drink], p.id); if (act === 'come') assert.ok(D.PLATOS[o.dish], p.id); assert.deepEqual(D.order(p, {minute, act, region}), o, 'no cambia de idea'); }
  const cups = r => new Set(V.people.map(p => D.order(p, {minute: 780, region: r}).cup.id)); assert.ok(cups('altas').has('quaich')); assert.ok(!cups('vado').has('quaich')); assert.ok(new Set(V.people.map(p => D.order(p, {minute: 780}).dish)).size >= 4, 'no todos comen lo mismo');
});
test('en la posada cada asiento tiene dónde poner el plato y la taza', () => {
  for (const s of inn) { const P = D.lay(s, place.space); assert.ok(P, s.at.join()); if (P.lap) continue; for (const k of ['plate', 'cup']) { const g = place.space.floorAt(P[k][0], P[k][2], P[k][1] + .2); assert.ok(Math.abs(g.y - P[k][1]) < .02, k + ' sobre la mesa'); } assert.ok(Math.hypot(P.plate[0] - P.cup[0], P.plate[2] - P.cup[2]) > .12); }
  const on = inn.map(s => D.lay(s, place.space)).filter(P => !P.lap); for (const a of on) for (const b of on) if (a !== b) assert.ok(Math.hypot(a.plate[0] - b.plate[0], a.plate[1] - b.plate[1], a.plate[2] - b.plate[2]) > .3, 'los platos no se enciman');
});
test('el personal de mesas arma la charola, la lleva y la deja en la mesa; el cliente come y se la recogen', () => {
  const c = tavern(['hugo']), g = c.guests[0], stages = new Set(), tools = new Set(); c.run(1); const m = c.of(g); assert.ok(m.want?.dish, 'pidió'); assert.ok(!m.dish && !m.cup, 'todavía no le sirven');
  const watch = () => { const E = c.service.errands.get('candela'); if (E) stages.add(E.kind + ' ' + E.stage); if (c.candela.w.tool) tools.add(c.candela.w.tool); };
  assert.ok(c.run(70, () => { watch(); return m.dish && m.cup && !m.want; }), 'le sirvieron'); assert.ok(['lleva arma', 'lleva va', 'lleva pone'].every(s => stages.has(s)), [...stages].join()); assert.ok(tools.has('jarra') && tools.has('charola')); assert.ok(m.cup.level > .8); const full = m.cup.level;
  assert.ok(c.run(150, () => m.dish && m.dish.left <= .02), 'se lo acabó'); assert.ok(m.cup.level < full, 'también bebió'); assert.ok(c.run(90, () => { watch(); return !m.dish || m.dish.left > .5; }), 'le recogieron'); assert.ok(stages.has('recoge junta'));
});
test('taza vacía: la rellena en la mesa', () => {
  const c = tavern(['hugo'], {act: 'bebe'}), g = c.guests[0]; c.run(1); const m = c.of(g); m.want = null; m.dish = null; m.cup = {id: 'tarro', drink: 'cerveza', level: 0, at: [...m.P.cup], to: null}; let poured = false; assert.ok(c.run(70, () => { poured ||= c.candela.w.work === 'sirve' && !!c.candela.w.pour; return m.cup.level >= 1 && !m.fill; })); assert.ok(poured, 'con la jarra, a la vista'); assert.deepEqual(m.cup.at.map(v => +v.toFixed(3)), m.P.cup.map(v => +v.toFixed(3)), 'la jaló a su lugar');
});
test('lo que nadie ve se sirve solo, sin mandar a nadie', () => { const c = tavern(['hugo', 'rosa'], {seen: () => false}); c.run(12); for (const g of c.guests) { const m = c.of(g); assert.ok(m.cup && !m.want, g.id); } assert.equal(c.service.errands.size, 0); });
test('si el cliente se va antes, el personal de mesas regresa y no se queda con la mesa ocupada', () => {
  const c = tavern(['hugo']); assert.ok(c.run(40, () => c.service.errands.get('candela')?.stage === 'va')); c.guests[0].w.rest = null; assert.ok(c.run(60, () => !c.service.errands.size)); for (const m of c.service.list) assert.ok(!m.busy); assert.equal(c.candela.w.pour ?? null, null);
});
test('las manos de quien come siempre tienen a dónde ir', () => {
  const c = tavern(['hugo', 'rosa'], {act: 'bebe'}); c.run(1); const [a, b] = c.guests.map(g => c.of(g)), I = v => [...v], B = {head: [0, .72, .05], turn: I, tall: 1, scale: 1.72, palm: .05, t: 1, toModel: q => [(q[0] - a.seat.at[0]) / 1.72, (q[1] - a.seat.y) / 1.72, (q[2] - a.seat.at[1]) / 1.72]};
  for (const id in D.PLATOS) for (const cup in D.TAZAS) for (const name of [null, 'bocado', 'trago', 'limpia', 'llama', 'empuja', 'jala', 'pone', 'brinda']) for (const u of [0, .2, .45, .7, 1]) { a.want = null; a.dish = {id, left: .6, at: [...a.P.plate], to: null}; a.cup = {id: cup, drink: 'cerveza', level: .6, at: [...a.P.cup], to: null}; a.act = name && {name, t: u, T: 1, mate: b}; a.hold = {cup: ['trago', 'brinda'].includes(name) ? true : ['empuja', 'jala'].includes(name) ? 'mesa' : undefined}; for (const [s, m] of [['L', 1], ['R', -1]]) { const h = D.arm(a.w, s, m, B); for (const v of [h.at, h.point, h.palm, h.pole]) assert.ok(v.every(Number.isFinite), [id, cup, name, u, s].join()); } }
});
test('la charola es una herramienta con su modo de cargarse', () => { assert.ok(O.TOOLS.charola.left); assert.equal(typeof O.CARRY[O.TOOLS.charola.carry], 'function'); sane(O.TOOLS.charola.make()); });
test('se dibuja lo que hay en la mesa y se quita lo que ya no está', () => {
  const THREE = require('../juego/assets/vendor/three.min.js'), scene = new THREE.Scene(), made = [], view = {scene, model: l => { sane(l); const o = new THREE.Group(); made.push(o); scene.add(o); return o; }, unmodel: o => scene.remove(o), knows: () => 'color'};
  const c = tavern(['hugo']), g = c.guests[0], art = D.draw({THREE, view, place, fx: null, service: c.service}); c.service.who = id => c.people.find(p => p.id === id)?.w; c.run(1); const m = c.of(g), me = [...m.P.plate]; art.step(1 / 60, me); assert.ok(![...art.live.keys()].some(k => /^[dt]-?\d/.test(k)), 'sin servir no hay nada');
  assert.ok(c.run(70, () => { art.step(1 / 60, me); return m.dish && m.cup && !m.want; })); art.step(1 / 60, me); assert.ok(art.live.size >= 2, 'plato y taza'); art.step(1 / 60, [me[0] + 60, me[1], me[2]]); assert.equal(art.live.size, 0, 'de lejos no se dibuja'); art.dispose(); assert.equal(scene.children.length, 0);
});
test('la cuchara se toma con los dedos: a lápiz en mano normal, con dos yemas y más grande en mano grande', () => {
  const c = tavern(['hugo']); c.run(1); const a = c.of(c.guests[0]), take = palm => { a.want = null; a.dish = {id: 'estofado', left: .6, at: [...a.P.plate], to: null}; a.act = {name: 'bocado', t: .56, T: 1}; a.fix = null; const s = a.P.hand, m = s === 'L' ? 1 : -1, h = D.arm(a.w, s, m, {head: [0, .72, .05], turn: v => [...v], tall: 1, scale: 1.72, palm, t: 1, toModel: q => [(q[0] - a.seat.at[0]) / 1.72, (q[1] - a.seat.y) / 1.72, (q[2] - a.seat.at[1]) / 1.72]}); return {h, held: a.held[s]}; };
  const n = take(.087 / 1.72), g = take(.120 / 1.72); for (const v of [n, g]) { assert.equal(v.held.what, 'spoon'); assert.equal(v.h.curl.bend.length, 4); assert.ok(Math.abs(v.h.point.reduce((q, x, i) => q + x * v.h.palm[i], 0)) < 1e-6, 'dedos y palma en escuadra'); } assert.notEqual(n.held.grab, g.held.grab); assert.ok(n.held.S < 1.05 && g.held.S > 1.2);
});
