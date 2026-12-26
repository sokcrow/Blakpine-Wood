'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), R = '../juego/mundo/';
const L = require(R + 'fh-mundo-lugar.js'), M = require(R + 'fh-mundo-paso.js'), B = require(R + 'fh-mundo-vida.js'), T = require(R + 'fh-mundo-rutina.js'), V = require(R + 'fh-mundo-villa.js');
const place = L.place(V), flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
function town(ids, from, seed = 3, height = 1.72) {
  let s = seed * 7919; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, market = T.market(V.shops), streets = T.streets(V.streets), heard = [], people = V.people.filter(p => ids.includes(p.id)).map(p => ({...p})); let min = from; for (const s of place.seats) { s.by = null; s.hold = null; }
  for (const p of people) { p.w = M.walker(place.space, M.traits({...B.sheet(p), height, bound: place.bound}), {at: [0, 0, 0], tell: e => { if (e.kind === 'caida' && e.dice) heard.push('CAIDA ' + p.id); if (e.kind === 'nada') heard.push('NADA ' + p.id); }}); if (p.watch) p.w.armed = {side: 'R', time: .8}; p.mind = B.mind(p, place, {crew: people, market, streets, rnd, say: t => heard.push(p.id + ': ' + t)}); }
  for (const p of people) p.mind.settle(min); const foe = {pos: [0, 0, -300], speed: 0};
  return {people, market, heard, who: id => people.find(p => p.id === id), get min() { return min; }, run(minutes, {rain = 0, each} = {}) { const dt = 1 / 15; for (let i = 0; i < minutes * 15; i++) { min += dt; for (const p of people) { const now = {me: foe, seen: false, minutes: min % 1440, fall: rain, think: 50}; for (let k = 0; k < 2; k++) p.w.step(dt / 2, p.mind.step(dt / 2, now)); } if (each?.()) return true; } return !each; }};
}
test('el día de cada vecino existe: trabaja, come y duerme, y cada lugar que nombra está en el mapa', () => {
  for (const p of V.people) {
    const acts = p.day.map(e => e.act); assert.ok(acts.includes('duerme'), p.id); assert.ok(acts.includes('come'), p.id); assert.ok(place.houses.some(h => h.id === p.home), p.id + ' no tiene casa'); if (p.shop) assert.ok(V.shops[p.shop], p.id);
    for (const e of p.day) { const ok = e.where === 'casa' || place.houses.some(h => h.id === e.where) || place.spots[e.where] || V.rounds[e.where] || place.seats.some(s => s.group === e.where) || e.act === 'compra'; assert.ok(ok, `${p.id}: ${e.act} ${e.where}`); }
  }
});
test('at() da lo que toca, también de madrugada', () => { const d = T.day(['22:00 duerme', '6:00 come casa', '7:00 vende puesto.fruta']); assert.equal(T.at(d, 120).act, 'duerme'); assert.equal(T.at(d, 365).act, 'come'); assert.equal(T.at(d, 1000).act, 'vende'); assert.equal(T.at(d, 1440 + 361).act, 'come'); assert.throws(() => T.day(['6:00 vuela'])); });
test('siempre hay un guardia en la puerta y otro en la ronda', () => { const g = V.people.filter(p => p.watch); for (let m = 0; m < 1440; m += 15) { if (Math.abs(m - 360) < 20 || Math.abs(m - 1080) < 20 || m > 700 && m < 775) continue; const a = g.map(p => T.at(p.day, m)); assert.ok(a.some(e => e.act === 'guardia'), 'puerta ' + m); assert.ok(a.some(e => e.act === 'ronda'), 'ronda ' + m); } });
test('cambio de turno: el que sale espera en la puerta a que llegue su relevo', () => { const c = town(['bastian', 'tormo'], 17.4 * 60), b = c.who('bastian'), t = c.who('tormo'); let left = false; const done = c.run(90, {each: () => { if (b.mind.duty.act !== 'guardia') { left = true; assert.ok(flat(t.w.pos, [2.1, 0, -55.2]) < 4, 'se fue sin relevo'); } return left; }}); assert.ok(done); assert.ok(c.heard.some(h => /te toca/.test(h))); });
test('sin relevo no abandona la puerta hasta hora y media después', () => { const c = town(['bastian'], 17.9 * 60), b = c.who('bastian'); c.run(60); assert.equal(b.mind.duty.act, 'guardia'); c.run(60); assert.notEqual(b.mind.duty.act, 'guardia'); });
test('se sienta a comer y se acuesta a dormir en su cama, y al despertar se levanta', () => { const c = town(['rosa'], 18 * 60), r = c.who('rosa'); assert.ok(c.run(95, {each: () => r.w.mode === 'rest' && r.w.rest.act === 'come'})); assert.ok(c.run(260, {each: () => r.mind.asleep})); assert.equal(r.w.rest.seat.kind, 'acuesta'); assert.equal(r.w.rest.seat.house.id, 'casa-rosa'); const n = town(['rosa'], 5.8 * 60), q = n.who('rosa'); assert.ok(q.mind.asleep); assert.ok(n.run(60, {each: () => q.w.mode === 'ground'})); });
test('nadie duerme en la cama de otro', () => { const c = town(V.people.map(p => p.id), 2 * 60), beds = c.people.filter(p => p.mind.asleep).map(p => p.w.rest.seat); assert.ok(beds.length >= 13, beds.length); assert.equal(new Set(beds).size, beds.length); });
test('una vecina compra: baja la existencia y sube la caja', () => { const c = town(['rosa', 'telma'], 8.3 * 60), s = c.market.shops.fruta, was = s.coins; assert.ok(c.run(100, {each: () => c.market.sales > 0})); assert.ok(s.coins > was); assert.ok(c.heard.some(h => /Me llevo/.test(h))); });
test('con lluvia los vecinos se meten; el guardia se queda', () => { const c = town(['hugo', 'bastian'], 9 * 60); c.run(60, {rain: .8}); const h = c.who('hugo').w.pos; assert.ok(place.within(h[0], h[2], h[1] + .5)); assert.equal(c.who('bastian').mind.duty.act, 'guardia'); });
test('la tarde entera sin caídas, sin baños y sin nadie atorado', () => { const c = town(['marta', 'hugo', 'ciro', 'baldo', 'ilda', 'vera'], 13 * 60); c.run(200); assert.deepEqual(c.heard.filter(h => /^(CAIDA|NADA)/.test(h)), []); for (const p of c.people) assert.ok(!p.mind.day.job.lost, p.id); });
test('mercado: comprar, vender, no fiar, resurtir y guardar', () => {
  const m = T.market(V.shops, {purse: 120}); m.dawn(1); assert.equal(m.buy('tienda', 'cuerda', .9).cost, 90); assert.equal(m.bag.cuerda, 1); assert.equal(m.buy('tienda', 'farol').ok, false); assert.equal(m.sell('tienda', 'cuerda').cost, 50); assert.equal(m.purse, 80); assert.equal(m.sell('tienda', 'cuerda').ok, false); m.buy('panaderia', 'pan'); const left = m.shops.panaderia.stock.pan;
  const n = T.market(V.shops, {saved: JSON.parse(JSON.stringify(m.save()))}); assert.equal(n.purse, m.purse); assert.equal(n.shops.panaderia.stock.pan, left); n.dawn(2); assert.equal(n.shops.panaderia.stock.pan, V.shops.panaderia.goods.pan); assert.equal(T.coins(1234), '12 po 3 pp 4 pc');
});
test('nadar: el río cubre, se flota, se sale por la orilla y el aire se acaba', () => {
  const t = M.traits({str: 10, dex: 10, con: 10, speed: 30, height: 1.7, bound: place.bound}), said = [], w = M.walker(place.space, t, {at: [16, 0, 38], tell: e => said.push(e.kind)}); w.put([16, place.space.ground(16, 38).y, 38], 0); const go = (n, o) => { for (let i = 0; i < n * 60; i++) w.step(1 / 60, o); };
  go(8, {x: 0, z: 1}); assert.equal(w.mode, 'swim'); assert.ok(Math.abs(t.swim - t.walk / 2) < 1e-6); const top = w.breath; w.diving = true; go(4, {}); assert.ok(w.under); assert.ok(w.breath < top); go(80, {}); assert.ok(said.includes('ahogo')); assert.ok(!w.under); go(25, {x: 0, z: -1}); assert.equal(w.mode, 'ground');
});

test('llovizna en el puesto: la vendedora se resguarda y vuelve a vender al secar', () => {
  const c = town(['marta'], 9 * 60), m = c.who('marta');
  assert.ok(m.mind.selling);
  c.run(2, {rain: .08});
  assert.equal(m.mind.day.job.e.where, 'casa');
  c.run(3);
  assert.equal(m.mind.day.job.e.where, 'casa');
  c.run(60);
  assert.ok(m.mind.selling);
});

test('al sentarse se descarta el desnivel de marcha y se puede cancelar a mitad del gesto', () => {
  const w = M.walker(place.space, M.traits({height: 1.1}), {at: [0, 0, 0]});
  const seat = {kind: 'sienta', y: 0, h: .73, at: [0, .6], yaw: 0};
  w.lift = .38; w.work = 'limpia';
  assert.ok(w.sit(seat));
  assert.equal(w.lift, 0); assert.equal(w.work, null);
  for (let i = 0; i < 6; i++) w.step(.05, {});
  assert.ok(w.rest.k > 0 && w.rest.k < 1);
  w.step(.05, {x: 1});
  for (let i = 0; i < 10; i++) w.step(.05, {});
  assert.equal(w.mode, 'ground'); assert.equal(seat.by, null);
});

test('Jacinta se acerca al mostrador antes de limpiar y alterna con el estante', () => {
  const c = town(['jacinta'], 9 * 60), p = c.who('jacinta'), seen = new Set();
  c.run(70, {each() {
    const w = p.w, j = p.mind.day.job;
    if (!['limpia', 'cuida'].includes(w.work)) return;
    seen.add(w.work);
    assert.equal(j.state, 'hace');
    assert.ok(flat(w.pos, j.at) <= (w.work === 'limpia' ? .12 : .26));
    if (w.work === 'limpia') {
      const [x, y, z] = w.pos;
      const top = place.space.floorAt(x + .46 * Math.sin(w.yaw), z + .46 * Math.cos(w.yaw), y + 1.12);
      assert.ok(top.y > y + .9);
    }
  }});
  assert.ok(seen.has('limpia') && seen.has('cuida'));
});

test('el herrero de 86 cm sube, forja, baja, templa y vuelve al yunque', () => {
  const c = town(['baldo'], 9 * 60, 3, .86), w = c.who('baldo').w;
  const stand = place.stands.find(s=>s.key === 'fragua'), stages = new Set();
  let up = false, hit = false, down = false, water = false;
  const back = c.run(110, {each() {
    const b = w.bench;
    if (b?.work === 'forja') {
      assert.equal(stand.owner, w);
      if (b.stage) stages.add(b.stage);
      if (b.stage === 'bring' || b.stage === 'return') {
        assert.equal(w.carryStand,stand);
        assert.equal(stand.box,null);
      }
      if (b.placed && !b.stage) {
        assert.ok(place.space.all.has(stand.box));
        assert.equal(w.pos[1],b.base[1]);
      }
      if (b.k > 0 && b.k < 1 && !b.down) up = true;
      if (b.k === 1 && w.work === 'forja') {
        assert.ok(b.rise > .35 && b.rise < .40);
        assert.ok(b.distance > .42 && b.distance < .57);
        hit = true;
        if (water) return true;
      }
      if (hit && b.down) down = true;
    }
    if (down && !b && w.work === 'templa') {
      assert.equal(stand.owner,null); assert.deepEqual(stand.at,stand.home);
      water = true;
    }
  }});
  assert.ok(up && hit && down && water && back);
  assert.deepEqual([...stages], ['fetch','bring','return']);
  c.who('baldo').mind.day.clear();
  assert.equal(stand.owner,null);
});

test('el jugador prepara la tarima antes de gastar tiempo de oficio y la libera al moverse', () => {
  const place = L.place(V);
  const F = require(R + 'fh-mundo-faena.js'), previous = globalThis.FHMundoMarco;
  globalThis.FHMundoMarco = {face() {}};
  try {
    for (const height of [.86, 1.90]) {
      const w = M.walker(place.space, M.traits({height}), {at: [14.06, 0, -9.5], yaw: Math.PI/2});
      w.tool = 'martillo';
      let elapsed = 0;
      const labor = F.labor({place, el: () => ({}), more: {prepend() {}}, say() {},
        sky: {pass(t) { elapsed += t; }}, h: {me: () => w, roll: () => 10, sheet: () => ({athletics: 4}), hero: () => ({}), trato: () => null}});
      labor.start();
      for (let i = 0; i < 260; i++) {
        w.step(1/60, {}); labor.step(1/60);
        if (labor.job?.approach) assert.equal(elapsed, 0);
      }
      assert.equal(w.work, 'forja'); assert.ok(elapsed > 0);
      assert.equal(w.bench.rise > 0, height < 1);
      for (let i = 0; i < 95; i++) { w.step(1/60, {x:-1}); labor.step(1/60); }
      assert.equal(labor.busy, false); assert.equal(w.bench, null); assert.equal(w.work, null);
    }
  } finally {
    if (previous === undefined) delete globalThis.FHMundoMarco;
    else globalThis.FHMundoMarco = previous;
  }
});

test('una sola tarima física por fragua, con reserva, traslado y colisión', () => {
  const O = require(R+'fh-mundo-oficios.js');
  const stands = place.stands.filter(s=>s.key === 'fragua');
  assert.equal(stands.length,1);
  const s = stands[0], [x,y,z] = s.home;
  const actor = () => M.walker(place.space,M.traits({height:.86}),{at:[x,y,z+.58],yaw:Math.PI});
  const a = actor(), b = actor();
  assert.equal(place.space.floorAt(x,z,y+.3).s,s.box);
  assert.ok(O.moveStand(a,place));
  assert.equal(s.box,null); assert.equal(s.owner,a);
  assert.equal(O.moveStand(b,place),false);
  assert.equal(O.fit(b,place,'forja',[14.9,0,-9.5]),false);
  a.yaw = -Math.PI/2;
  assert.ok(O.moveStand(a,place));
  assert.notDeepEqual(s.at,s.home);
  assert.equal(place.space.floorAt(s.at[0],s.at[2],y+.3).s,s.box);
  assert.ok(O.moveStand(b,place));
  assert.ok(O.moveStand(b,place));
  assert.deepEqual(s.at,s.home);
  assert.equal(s.owner,null);
});
