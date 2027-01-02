'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), R = '../juego/mundo/', M = require(R + 'fh-mundo-marcha.js'), L = require(R + 'fh-mundo-lugar.js'), K = require(R + 'fh-mundo-casas.js'), H = require('./ayuda/casas.cjs');
const land = {half: 60, step: 2, wild: 0}, pueblo = (...L_) => { const things = []; L_.forEach(([uso, tam, mas = {}], i) => { const q = K.arma({id: uso + i, seed: 5 + i, x: -36 + i * 36, z: 0, yaw: 0, y: 0, uso, tam, pueblo: 7, n: i, clima: 'templado', ...mas}); assert.ok(q.ok, uso + ' ' + q.reason); things.push(...q.things); }); return L.place({id: 'prueba', land, things, people: []}); };

test('la campana da los toques del día, y no los que ya pasaron', () => {
  assert.equal(M.toque(719, 721).n, 9); assert.equal(M.toque(1440 + 359.5, 1440 + 360).por, 'el amanecer'); assert.equal(M.toque(721, 740), null); assert.equal(M.toque(300, 800), null);
});
test('el faro se prende de noche y el molino muele de día; la mano manda hasta el siguiente cambio', () => {
  assert.equal(M.sigue('faro', 1200), true); assert.equal(M.sigue('faro', 700), false); assert.equal(M.sigue('faro', 1440 + 60), true); assert.equal(M.sigue('molino', 700), true); assert.equal(M.sigue('molino', 1200), false);
  const o = {on: false, at: 1200}; assert.equal(M.sigue('faro', 1210, o), false); assert.equal(M.sigue('faro', 1440 + 300, o), false); assert.equal(M.sigue('faro', 2 * 1440 - 200, o), true);
});
test('cada campana, faro y molino tiene su sitio para moverlo y su pieza que se mueve', () => {
  const p = pueblo(['iglesia', 'mediana'], ['molino', 'mediana'], ['faro', 'mediana']), m = M.create({place: p}); assert.deepEqual([...new Set(m.usos.map(u => u.kind))].sort(), ['campana', 'faro', 'molino']);
  for (const u of m.usos) { assert.ok(u.sitio, u.id + ' sin sitio'); const q = m.near([u.sitio.at[0], u.sitio.y, u.sitio.at[1]]); assert.equal(q.uso, u); assert.ok(q.act); } for (const q of m.piezas) assert.ok(q.uso && q.list.length, q.kind);
});
test('lo que hace uno lo ven los demás, también el que entra después', () => {
  const mapa = new Map(), lado = key => ({key, facts: mapa, fact(k, v) { mapa.set(k, {v, n: 1, by: key}); }}), a = M.create({place: pueblo(['iglesia', 'mediana'], ['molino', 'mediana'], ['faro', 'mediana']), party: lado('a'), tag: 'x'}), b = M.create({place: pueblo(['iglesia', 'mediana'], ['molino', 'mediana'], ['faro', 'mediana']), party: lado('b'), tag: 'x'});
  for (const q of [a, b]) q.step(.1, 1300, [0, 0, 0]); const de = (q, k) => q.usos.find(u => u.kind === k); assert.ok(de(b, 'faro').luz.on); a.use(de(a, 'faro')); a.use(de(a, 'campana')); b.step(.1, 1300.1, [0, 0, 0]); a.step(.1, 1300.1, [0, 0, 0]);
  assert.equal(de(b, 'faro').luz.on, false); assert.equal(de(a, 'faro').luz.on, false); assert.ok(de(b, 'campana').golpes > 0);
});
