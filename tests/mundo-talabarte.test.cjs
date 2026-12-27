'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), R = '../juego/mundo/';
const K = require(R + 'fh-mundo-carga.js'), T = require(R + 'fh-mundo-talabarte.js'), D = require(R + 'fh-mundo-duelo.js'), Botin = require(R + 'fh-mundo-botin.js'), {GOODS} = require(R + 'fh-mundo-rutina.js');
const tris = l => l.reduce((s, p) => s + p.faces.reduce((a, f) => a + f.length - 2, 0), 0);
test('cada bolsa tiene su modelo, con sus tres tamaños de detalle, apoyado y sin números rotos', () => {
  for (const id of T.ALL) { const [a, b, c] = [{}, {fina: false}, {sencilla: true}].map(o => T.figure(id, o)); assert.ok(tris(a) > tris(b) && tris(b) > tris(c) && tris(c) < 900, id); for (const l of [a, b, c]) for (const s of l) { assert.ok(s.faces.flat(2).every(Number.isFinite) && s.nrm.flat(2).every(Number.isFinite), id); assert.ok(s.lo[1] > -.02 && s.lo[1] < .03, id + ' ' + s.lo[1]); } }
  for (const id in K.BAGS) assert.ok(id === 'mochila' || id === 'costal' || T.ALL.includes(id), id);
});
test('el carcaj enseña más o menos flechas según las que quedan', () => { const t = n => tris(T.figure('carcaj', {n})); assert.ok(t(20) > t(10) && t(10) > t(1) && t(1) > t(0)); });
test('en la cintura caben tres; la cuarta se guarda', () => { const p = K.create(); assert.equal(p.add('bolsita', 3), 3); assert.deepEqual([p.bags.cintura, p.bags.cintura2, p.bags.cintura3], ['bolsa', 'bolsita', 'bolsita']); assert.equal(p.count().bolsita, 1); assert.equal(p.free('cintura'), null); });
test('flechas y virotes van solos al carcaj, y frascos al estuche; nada más entra ahí', () => {
  const p = K.create(); p.add('carcaj'); p.add('estuche'); p.add('flechas'); p.add('pocion', 2); p.add('pan'); const at = g => p.items.find(t => t.good === g); assert.equal(at('flecha').n, 20); assert.equal(p.count().flechas, undefined); assert.equal(at('flecha').bag, 'carcaj'); assert.equal(p.bags[at('pocion').bag], 'estuche'); assert.equal(p.move(at('pan').id, 'carcaj', 0, 0), false);
  p.add('flecha', 5); assert.equal(p.count().flecha, 25); p.take('flecha', 5); assert.equal(at('flecha').bag, 'carcaj', 'primero se gastan las sueltas y el carcaj queda lleno'); assert.equal(at('flecha').n, 20);
});
test('la cuenta del mercado abre los paquetes sin pedirlo', () => { const p = K.create(); assert.deepEqual(p.match({flechas: 2, virotes: 1}), {}); assert.deepEqual(p.count(), {flecha: 40, virote: 20}); assert.deepEqual(p.match(p.count()), {}); });
test('cambiar de mochila pasa todo; si no cabe, nada cambia', () => {
  const p = K.create(); p.add('pan', 3); p.add('armazon'); const id = g => p.items.find(t => t.good === g).id, r = p.swap(id('armazon')); assert.equal(r.slot, 'espalda'); assert.equal(p.bags.espalda, 'armazon'); assert.equal(p.count().pan, 3); assert.equal(p.count().mochila || 0, r.left ? 0 : 1);
  const q = K.create({limit: () => 200}); q.add('manto', 2); q.add('zurron'); const was = JSON.stringify(q.save()); if (q.count().zurron) { const v = q.swap(q.items.find(t => t.good === 'zurron').id); if (!v) assert.equal(JSON.stringify(q.save()), was); }
});
test('una partida de antes carga igual, y no se le quita ni se le cambia nada', () => {
  const old = {bags: {espalda: 'mochila', hombro: 'morral', cintura: 'bolsa', mano: null}, on: {}, items: [{good: 'pocion', n: 2, bag: 'cintura', x: 0, y: 0, r: 0}, {good: 'flechas', n: 1, bag: 'espalda', x: 4, y: 0, r: 0}, {good: 'pan', n: 1, bag: 'hombro', x: 0, y: 0, r: 0}]}, p = K.create({saved: JSON.parse(JSON.stringify(old))}); assert.deepEqual(p.save().items, old.items); assert.deepEqual(Object.values(p.bags).filter(Boolean), ['mochila', 'morral', 'bolsa']);
  assert.deepEqual(p.equip('Nim', {classId: 'rogue', weaponId: 'rapier'}), {}); assert.equal(p.bags.espalda, 'mochila', 'a quien ya traía cosas no se le cambian las bolsas'); assert.deepEqual(p.match({pocion: 2, flechas: 1, pan: 1}), {}); assert.deepEqual(p.count(), {pocion: 2, flecha: 20, pan: 1}); const q = K.create({saved: JSON.parse(JSON.stringify(p.save()))}); assert.deepEqual(q.save(), p.save());
  const a = K.create({saved: JSON.parse(JSON.stringify(old))}); assert.deepEqual(a.equip('Rin', {classId: 'ranger', weaponId: 'longbow'}), {}, 'a quien ya traía flechas no se le regalan más'); assert.equal(a.bags.carcaj, 'carcaj');
  for (const bad of [{bags: {cintura2: 'mochila', carcaj: 'bolsa'}, who: 7}, {bags: 3, items: {}}]) assert.ok(K.create({saved: bad}).places().length);
});
test('cada quien sale con lo de su oficio, una sola vez', () => {
  const p = K.create(); assert.deepEqual(p.equip('Bruna', {classId: 'fighter', weaponId: 'longsword'}), {}); assert.deepEqual(p.equip('Nim', {classId: 'rogue', weaponId: 'shortbow'}), {flecha: 20}); assert.deepEqual(['cintura', 'cintura2', 'cintura3'].map(s => p.bags[s]), ['bolsa', 'bolsita', 'bolsita']); assert.equal(p.bags.carcaj, 'carcaj'); assert.equal(p.equip('Nim', {classId: 'rogue', weaponId: 'shortbow'}), null);
  for (const c in K.KITS) for (const g of Object.values(K.kit({classId: c, weaponId: 'longbow'}).bags)) if (g) assert.ok(K.BAGS[g] && GOODS[g], g);
});
test('qué arma gasta qué', () => { assert.equal(K.ammoOf('shortbow'), 'flecha'); assert.equal(K.ammoOf('longbow'), 'flecha'); for (const w of ['light-crossbow', 'hand-crossbow', 'heavy-crossbow']) assert.equal(K.ammoOf(w), 'virote'); for (const w of ['blowgun', 'sling', 'dagger', null]) assert.equal(K.ammoOf(w), null); const k = D.improvised({str: 14}); assert.ok(!k.ranged && k.reach === 5 && k.die === 4 && k.bonus === 2); });
test('los ladrones no se llevan las bolsas', () => { assert.deepEqual(Botin.goods({armazon: 1, cartera: 1, zurron: 1, carcaj: 1, estuche: 1, bolsita: 2, pocion: 1}), {pocion: 1}); });
