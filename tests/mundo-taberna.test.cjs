'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), R = '../juego/mundo/';
const L = require(R + 'fh-mundo-lugar.js'), M = require(R + 'fh-mundo-paso.js'), B = require(R + 'fh-mundo-vida.js'), T = require(R + 'fh-mundo-rutina.js'), V = require(R + 'fh-mundo-villa.js'), O = require(R + 'fh-mundo-odhar.js'), A = require(R + 'fh-mundo-aldea.js'), D = require(R + 'fh-mundo-vajilla.js'), G = require(R + 'fh-mundo-gesto.js'), S = require(R + 'fh-mundo-taberna.js');
const villa = L.place(V), odhar = L.place(O), rnd = seed => { let s = seed * 7919; return () => (s = s * 16807 % 2147483647) / 2147483647; };
function town(map, place, ids, from, {dt = 1 / 15, guest = null, talk, left} = {}) {
  for (const q of place.seats) { q.by = null; q.hold = null; } const r = rnd(3), market = T.market(map.shops), streets = T.streets(map.streets), people = map.people.filter(p => ids.includes(p.id)).map(p => ({...p, pack: null})), heard = []; let min = from; const service = place.service = D.create(place, {people: () => people, minute: () => min, rnd: r, guest: () => guest, talk, left});
  for (const p of people) { p.w = M.walker(place.space, M.traits({...B.sheet(p), height: 1.72, bound: place.bound}), {at: [0, 0, 0], tell: e => { if (e.kind === 'caida' && e.dice) heard.push(p.id); }}); p.mind = B.mind(p, place, {crew: people, market, streets, rnd: r, say() {}}); } for (const p of people) p.mind.settle(min);
  return {people, service, heard, market, who: id => people.find(p => p.id === id), run(secs, each, fast = 1) { for (let t = 0; t < secs; t += dt) { min += dt / 60 * fast; for (const p of people) { p.w.step(dt, p.mind.step(dt, {me: {pos: [0, 0, -300], speed: 0}, seen: false, minutes: min % 1440, fall: 0, think: 50})); G.tick(p.w, dt); } service.step(dt); if (each?.()) return true; } return false; }};
}
test('cada taberna tiene cocina, escalera arriba y cuartos con puerta; el de lujo es más grande y cuesta más', () => {
  const chica = L.place(A.create({zone: 'templado', size: 'chica', seed: 3})), forms = new Set();
  for (const [place, id] of [[villa, 'posada'], [odhar, 'refugio'], [chica, 'posada']]) {
    const h = place.houses.find(q => q.id === id), rent = h.rooms.filter(r => r.tier), area = r => (r.rect[1] - r.rect[0]) * (r.rect[3] - r.rect[2]); forms.add([h.half, h.rooms.length].join()); for (const k of ['cocina', 'fogon', 'barra', 'mesas', 'pase', 'pase2']) assert.ok(place.spots[`${id}.${k}`], k); assert.ok(rent.some(r => r.tier === S.LUJO) && rent.some(r => r.tier === S.SIMPLE));
    for (const r of h.rooms) { const d = place.doors.filter(q => q.room === r.id), beds = place.seats.filter(s => s.room === r.id && s.kind === 'acuesta'); assert.equal(d.length, 1, r.id); assert.ok(d[0].locked); assert.ok(r.tier ? beds.length === 1 : beds.length, r.id); }
    assert.ok(Math.min(...rent.filter(r => r.tier === S.LUJO).map(area)) > Math.max(...rent.filter(r => r.tier === S.SIMPLE).map(area))); assert.equal(place.seats.filter(s => s.house === h && s.kind === 'acuesta' && !s.room).length, 0);
  }
  assert.equal(forms.size, 3); assert.ok(T.GOODS[S.LUJO].cost > T.GOODS[S.SIMPLE].cost);
});
test('la mesera va a la mesa, espera a que escojas, y trae lo que pediste', () => {
  const said = [], seat = villa.seats.find(s => s.house?.id === 'posada' && s.kind === 'sienta' && !s.room), yo = {id: 'yo', guest: true, w: {pos: [seat.at[0], seat.y, seat.at[1]], yaw: seat.yaw, height: 1.7, mode: 'rest', rest: {seat, k: 1, act: null}}}; let back = null;
  const c = town(V, villa, ['olmo', 'candela', 'tino', 'remigia'], 13 * 60, {guest: yo, talk: (p, m, q) => said.push([p.id, q]), left: w => { back = w; }}); seat.by = yo.w;
  assert.ok(c.run(90, () => said.length), 'nadie llegó a la mesa'); assert.equal(said[0][1], 'pide'); assert.match(said[0][0], /candela|tino/); const p = c.who(said[0][0]), m = c.service.mine(); assert.ok(Math.hypot(p.w.pos[0] - seat.at[0], p.w.pos[2] - seat.at[1]) < 2); assert.equal(m.want, null);
  assert.ok(c.service.ask({dish: 'estofado', cup: {id: 'tarro', drink: 'cerveza'}, paid: 34})); assert.equal(c.service.ask({dish: 'sopa'}), false, 'un pedido a la vez'); const cocina = new Set();
  assert.ok(c.run(120, () => {
    const t = c.service.tickets.get('remigia');
    if (t) cocina.add(t.stage);
    if ([...c.service.errands.values()].some(e => e.todo?.some(it => it.ready))) cocina.add('barra');
    return m.dish && m.cup;
  }), 'no llegó la comida: ' + [...cocina]);
  assert.deepEqual([...cocina], ['filetea','menea','emplata','barra']); assert.equal(m.dish.id, 'estofado'); assert.equal(m.want, null); assert.ok(!c.service.errands.has('olmo'), 'con meseros, el posadero se queda en la barra');
  assert.ok(c.service.call().p); c.service.ask({dish: 'sopa', cup: null, paid: 30}); yo.w.rest = null; c.run(1); assert.equal(back?.paid, 30, 'si te levantas antes, se te devuelve');
});
test('sin nadie que atienda no hay a quién pedirle', () => {
  const seat = villa.seats.find(s => s.house?.id === 'posada' && s.kind === 'sienta' && !s.room), yo = {id: 'yo', guest: true, w: {pos: [seat.at[0], seat.y, seat.at[1]], yaw: seat.yaw, height: 1.7, mode: 'rest', rest: {seat, k: 1, act: null}}}, c = town(V, villa, ['olmo', 'candela', 'tino'], 3 * 60, {guest: yo}); c.run(2); assert.equal(c.service.call(), null); assert.equal(c.service.ask({dish: 'sopa'}), false);
});
test('quien trabaja en el refugio duerme en su cuarto, sin caerse por la escalera', () => {
  const ids = O.people.filter(p => p.home === 'refugio').map(p => p.id), c = town(O, odhar, ids, 21.8 * 60); assert.ok(ids.length > 3); c.run(150 * 60 / 40, null, 40); assert.deepEqual(c.heard, []);
  for (const p of c.people) if (p.mind.day.job.def.rest === 'acuesta') assert.equal(p.mind.day.job.seat?.room ?? p.w.rest?.seat.room, 'refugio.servicio', p.id);
});
test('la renta dura hasta el mediodía siguiente y no se ofrece un cuarto tomado', () => {
  assert.equal(S.due(19 * 60), 1440 + 720); assert.equal(S.due(2 * 60), 720); assert.equal(S.due(-60), 720); const rooms = villa.houses.find(h => h.id === 'posada').rooms, all = S.libres(rooms, S.SIMPLE, () => false); assert.ok(all.length > 1); assert.equal(S.libres(rooms, S.SIMPLE, r => r === all[0]).length, all.length - 1);
});
test('la llave abre solo tu cuarto; un compañero no puede rentar el mismo', () => {
  const nodo = () => ({append() {}, style: {}, classList: {remove() {}}}), store = new Map(), facts = new Map(), mk = (key, me) => { const market = T.market(V.shops), service = D.create(villa, {people: () => []}); return S.create({doc: null, el: nodo, tool: nodo, say() {}, I: {face() {}}, hud: nodo(), extras: nodo(), place: villa, market, drawer: {hidden: true}, servicio: service, tag: 'villa', stow() {}, Vajilla: D, coins: T.coins, store: {getItem: k => store.get(key + k) ?? null, setItem: (k, v) => store.set(key + k, v), removeItem: k => store.delete(key + k)}, people: () => V.people, trato: () => ({bubble() {}}), party: () => ({key, facts, fact: (k, v) => facts.set(k, {by: key, v})}), me: () => me, minute: () => 1140, busy: () => false}); };
  for (const s of villa.seats) s.by = null; const olmo = {shop: 'posada'}, a = mk('a', {pos: [0, 0, 0]}), b = mk('b', {pos: [0, 0, 0]}); assert.ok(a.renta(olmo, S.LUJO)); assert.equal(b.renta(olmo, S.LUJO), false, 'solo hay uno de lujo'); assert.ok(b.renta(olmo, S.SIMPLE)); assert.notEqual(a.mio.room, b.mio.room);
  const mine = villa.doors.find(d => d.room === a.mio.room), other = villa.doors.find(d => d.room === b.mio.room); assert.ok(a.llave(mine)); assert.ok(!a.llave(other)); assert.ok(a.dueno(villa.seats.find(s => s.room === b.mio.room))); assert.ok(!a.dueno(villa.seats.find(s => s.room === a.mio.room))); const until = a.mio.until; a.renta(olmo, S.LUJO); assert.equal(a.mio.until, until + 1440); assert.equal(mk('a', {pos: [0, 0, 0]}).mio.room, a.mio.room, 'se guarda al salir');
});

test('cada posada indica quién entrega las llaves en la barra', () => {
  for (const [place, map, id, nombre] of [[villa, V, 'posada', 'Olmo'], [odhar, O, 'refugio', 'Mársali']]) {
    const casa = place.houses.find(h => h.id === id);
    assert.equal(S.hospedaje(casa, map.people), 'Para rentar un cuarto, habla con ' + nombre + ' en la barra.');
  }
  assert.equal(S.hospedaje({id: 'cocina', rooms: []}, V.people), '');
});

test('el posadero cobra por diálogo, respeta reservas y permite renovar y devolver', () => {
  const facts = new Map(), nodo = () => ({append() {}, style: {}}), p = V.people.find(q => q.id === 'olmo');
  function cliente(key) {
    const market = T.market(V.shops), n = nodo();
    const inn = S.create({market, place: villa, el: nodo, tool: nodo, hud: n, extras: n, Vajilla: D,
      servicio: {}, coins: T.coins, store: {}, stow() {}, minute: () => 1100, me: () => ({}),
      party: () => ({key, facts, fact: (id, v) => facts.set(id, {by: key, v})})});
    const opcion = nombre => inn.recepcion(p).opciones.find(o => o.nombre.startsWith(nombre));
    return {inn, market, opcion};
  }
  const a = cliente('uno'), b = cliente('dos'), lujo = 'Rentar habitación de lujo';
  assert.equal(a.inn.recepcion(V.people.find(q => q.id === 'candela')), null);
  assert.match(a.opcion('Consultar').hacer(), /De lujo: 1/);
  const pendiente = b.opcion(lujo), saldo = b.market.purse, precio = a.market.price(S.LUJO);
  const caja = a.market.shops.posada.coins;
  assert.match(a.opcion(lujo).hacer(), /llave/);
  assert.equal(a.market.shops.posada.coins, caja + precio);
  assert.equal(b.opcion(lujo), undefined);
  assert.match(pendiente.hacer(), /no quedan/);
  assert.equal(b.market.purse, saldo);
  const {room, until} = a.inn.mio;
  a.opcion('Renovar').hacer();
  assert.deepEqual(a.inn.mio, {room, until: until + 1440});
  assert.equal(a.market.purse, saldo - 2 * precio);
  a.opcion('Devolver').hacer();
  assert.equal(a.inn.mio, null);
  assert.ok(b.opcion(lujo));
  b.market.purse = 0;
  assert.match(b.opcion('Rentar habitación sencilla').hacer(), /faltan/);
  assert.equal(b.inn.mio, null);
  b.market.purse = saldo;
  b.opcion('Rentar habitación sencilla').hacer();
  assert.ok(b.inn.mio);
});

test('Olmo no toma pedidos aunque sea el único en la barra', () => {
  const seat = villa.seats.find(s => s.house?.id === 'posada' && s.kind === 'sienta' && !s.room);
  const guest = {id: 'yo', guest: true, w: {pos: [seat.at[0], seat.y, seat.at[1]], yaw: seat.yaw, height: 1.7, mode: 'rest', rest: {seat, k: 1, act: null}}};
  const c = town(V, villa, ['olmo'], 780, {guest});
  c.run(2);
  assert.ok(c.service.mine());
  assert.equal(c.service.call(), null);
  assert.equal(c.service.ask({dish: 'sopa'}), false);
});
