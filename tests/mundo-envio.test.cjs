'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const E = require('../juego/mundo/fh-mundo-envio.js'), C = require('../juego/mundo/fh-mundo-creador.js');
const mesa = () => {
  let t = 0; const wire = [], got = {dm: [], yo: []}, store = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)}; };
  const side = (who, director, storage = store()) => E.create({director, self: () => who, send: p => wire.push([who, JSON.parse(JSON.stringify(p))]), got: (what, d) => got[who].push([what, d.name]), now: () => t, storage});
  const m = {got, side, store, dm: side('dm', true), yo: side('yo', false), lost: false, later: () => { t += 5000; }, deliver() { while (wire.length) { const [from, p] = wire.shift(); if (!m.lost) (from === 'dm' ? m.yo : m.dm).receive(from, p); } }};
  return m;
};
const draft = name => C.hero(C.tidy({name, level: 3})).making;

test('quien juega envía, se repite hasta que llega y el director acepta', () => {
  const m = mesa(); m.lost = true; m.yo.submit(draft('Nela')); m.deliver(); assert.equal(m.dm.asks.length, 0);
  m.lost = false; m.later(); m.yo.tick(); m.deliver(); assert.equal(m.dm.asks.length, 1); assert.deepEqual(m.got.dm, [['pide', 'Nela']]);
  m.later(); m.yo.tick(); m.deliver(); assert.equal(m.got.dm.length, 1, 'no avisa dos veces');
  const id = m.dm.asks[0].id; m.lost = true; m.dm.answer(id, true); m.deliver(); assert.ok(m.yo.mine);
  m.lost = false; m.later(); m.yo.tick(); m.deliver(); assert.equal(m.yo.mine, null); assert.deepEqual(m.got.yo, [['aceptado', 'Nela']]);
});
test('el devuelto se guarda para corregirlo', () => {
  const m = mesa(); m.yo.submit(draft('Nela')); m.deliver(); m.dm.answer(m.dm.asks[0].id, false); m.deliver();
  assert.equal(m.yo.mine.back, true); assert.deepEqual(m.got.yo, [['devuelto', 'Nela']]);
});
test('el director da uno: llega una sola vez y deja de repetirse', () => {
  const m = mesa(); m.dm.give('otro', draft('Ajeno')); m.deliver(); assert.equal(m.got.yo.length, 0);
  m.dm.give('yo', draft('Regalo')); m.deliver(); assert.deepEqual(m.got.yo, [['dado', 'Regalo']]); assert.equal(m.dm.pending('yo'), false);
});
test('un paquete mal hecho no entra, y el borrador arma el mismo héroe', () => {
  const m = mesa(); for (const p of [null, {t: 'pide'}, {t: 'pide', id: 'a', d: {name: 'x'}}, {t: 'pide', id: 'a', d: 'x'}]) m.dm.receive('yo', p); assert.equal(m.dm.asks.length, 0);
  const h = C.hero(C.tidy({name: 'Igual', classId: 'wizard', level: 5})), again = C.hero(JSON.parse(JSON.stringify(h.making)));
  for (const k of ['str', 'dex', 'con', 'int', 'wis', 'cha', 'level', 'classId']) assert.equal(again[k], h[k]);
});
test('cambiar solo el aspecto no pide permiso', () => {
  const d = draft('Nela'); assert.ok(E.sameRules(d, {...d, look: {x: 1}, wearing: [], body: 'fem', again: 3})); assert.ok(!E.sameRules(d, {...d, level: 4})); assert.ok(!E.sameRules(d, {...d, classId: 'wizard'}));
});
