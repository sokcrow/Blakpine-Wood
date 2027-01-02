'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const M = require('../juego/mundo/fh-mundo-medida.js'), E = require('../juego/mundo/fh-mundo-equipo.js'), Ar = require('../juego/mundo/fh-mundo-arnes.js'), Sets = require('../juego/mundo/fh-mundo-conjuntos.js');
const box = () => { const m = {}; return {getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; }}; };
const S = Sets.ALL.find(s => s.works && s.base === 'chain-mail') || Sets.ALL.find(s => s.works), G = Ar.good('casco', S.id);
const wallet = n => { const w = {n, pay: c => w.n >= c && (w.n -= c, true)}; return w; };

test('un encargo cobra la mitad, espera sus días y se entrega una sola vez', () => {
  const store = box(), w = wallet(1001), a = M.create({store, tag: 'villa'}), good = Ar.good('pecho', 'plate');
  assert.deepEqual([M.days(Ar.good('pecho', 'leather')), M.days(Ar.good('pecho', 'half-plate')), M.days(good)], [3, 7, 14]);
  const r = a.order({shop: 'tienda', goods: [good], cost: 1001, now: 1000, pay: w.pay}); assert.ok(r.ok); assert.equal(r.paid, 501); assert.equal(w.n, 500);
  const b = M.create({store, tag: 'villa'}), o = b.here('tienda')[0]; assert.ok(o); assert.equal(b.left(o, 1000), 14); assert.equal(M.create({store, tag: 'odhar'}).here('tienda').length, 0);
  assert.equal(b.collect(o.id, {now: 1000 + 13 * 1440, pay: w.pay}).ok, false); assert.equal(w.n, 500);
  const poor = wallet(10); assert.equal(b.collect(o.id, {now: 1e6, pay: poor.pay}).ok, false); assert.equal(b.here('tienda').length, 1);
  const c = b.collect(o.id, {now: 1000 + 14 * 1440, pay: w.pay}); assert.deepEqual(c.goods, [good]); assert.equal(w.n, 0);
  assert.equal(b.collect(o.id, {now: 1e6, pay: w.pay}).ok, false); assert.equal(M.create({store, tag: 'villa'}).here('tienda').length, 0);
});
test('sin la mitad no hay encargo', () => { const w = wallet(10), a = M.create({store: box(), tag: 'v'}); assert.equal(a.order({shop: 't', goods: [G], cost: 100, now: 0, pay: w.pay}).ok, false); assert.equal(w.n, 10); assert.equal(a.here('t').length, 0); });
test('la pieza ajena va sin ajustar hasta pagarla; la propia no', () => {
  const store = box(), a = M.create({store, tag: 'v'}); assert.equal(a.loose(G, 1, 'medium'), 0);
  a.got(G, 1, 0); assert.equal(a.loose(G, 1, 'medium'), 1); a.made(G, 'medium'); assert.equal(a.loose(G, 2, 'medium'), 1);
  assert.equal(a.wear(G, 2, 'medium'), false); assert.equal(a.wear(G, 1, 'medium'), true); a.doff(G, 'medium', true); assert.equal(M.create({store, tag: 'v'}).loose(G, 1, 'medium'), 1);
  assert.ok(a.adjust(G, 'medium')); assert.equal(a.loose(G, 1, 'medium'), 0); assert.equal(a.loose(G, 1, 'small'), 1); assert.equal(M.fee(995), 100);
});
test('una propia vendida no tapa la talla de la que se encuentra después', () => { const a = M.create({store: box(), tag: 'v'}); a.made(G, 'medium'); a.got(G, 1, 0); assert.equal(a.loose(G, 1, 'medium'), 1); });
test('una pieza sin ajustar quita el bono del conjunto, no su CA, y la marca sobrevive', () => {
  const h = {armorId: 'none', dex: 10}, full = {...h, ...Ar.full(h, S.id)}, ok = E.suit(full.armorId, full.piezas); assert.ok(Object.keys(ok.fx).length);
  const odd = {...full, piezas: E.mark(full.piezas, ['casco', 'pecho'])}, bad = E.suit(odd.armorId, odd.piezas); assert.deepEqual(bad.fx, {}); assert.equal(bad.points, ok.points); assert.deepEqual([...bad.set.loose].sort(), ['casco', 'pecho']);
  assert.deepEqual(E.pieces(odd.armorId, odd.piezas), E.pieces(full.armorId, full.piezas)); assert.equal(Ar.at(odd, 'pecho'), S.id);
  assert.deepEqual(E.marks(Ar.clean(Ar.look(odd)).piezas), ['pecho', 'casco']); const off = {...odd, ...Ar.change(odd, 'casco', null)}; assert.deepEqual(E.marks(off.piezas), ['pecho']);
  assert.ok(Object.keys(E.suit(full.armorId, E.mark(odd.piezas, [])).fx).length); assert.equal(E.mark(odd.piezas, []), full.piezas); assert.ok(odd.piezas.length <= 48);
  const plain = E.suit('plate', E.mark(Ar.full(h, 'plate').piezas, ['casco'])); assert.equal(plain.points, E.suit('plate', Ar.full(h, 'plate').piezas).points);
});
test('toda tienda puede encargar lo suyo y solo armadura', () => { for (const w of Object.keys(Ar.TRADES)) { const l = Ar.bespoke(w); assert.ok(l.length >= 5); assert.ok(l.every(g => M.days(g) > 0)); } assert.ok(!Ar.bespoke('herrero').includes(Ar.good('pecho', 'plate'))); });
test('si el reloj retrocede, el plazo no crece', () => { const a = M.create({store: box(), tag: 'v'}), w = wallet(100); a.order({shop: 't', goods: [Ar.good('pecho', 'leather')], cost: 100, now: 1e6, pay: w.pay}); const o = a.here('t', 0)[0]; assert.equal(a.left(o, 0), 3); assert.ok(a.collect(o.id, {now: 3 * 1440, pay: w.pay}).ok); });
