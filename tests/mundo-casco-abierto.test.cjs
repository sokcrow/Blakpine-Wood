'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), R = '../juego/mundo/', E = require(R + 'fh-mundo-equipo.js'), A = require(R + 'fh-mundo-arnes.js'), S = require(R + 'fh-mundo-conjuntos.js'), V = require(R + 'fh-mundo-vista.js');
const worn = (casco, sin) => E.cover({armor: {chest: 'malla'}, accessories: [], arnes: {pecho: 'chain-mail', casco, piernas: null, guantes: null, botas: null, ...(sin && {sin})}}).armor.helmet;
test('las mallas salen con casco abierto y la capucha es solo de Ventisca', () => {
  for (const id of ['chain-mail', 'chain-shirt', ...S.ALL.map(s => s.id)]) assert.equal(worn(id) === 'cofia_malla', id === 'chain-mail.ventisca', id);
  assert.equal(worn('chain-mail'), 'nasal'); assert.equal(worn('chain-shirt'), 'capellina');
});
test('la capucha tiene su propia foto y las demás usan la de su armadura', () => { const c = id => A.cell({slot: 'casco', id}); assert.notDeepEqual(c('chain-mail.ventisca'), c('chain-mail')); assert.deepEqual(c('chain-mail.marcha'), c('chain-mail')); assert.ok(c('chain-mail.ventisca')[1] < A.SHEET.rows * A.SHEET.cell); });
test('vista sencilla: un muro pegado a la lente se quita, y lo que rodea al personaje se queda', () => {
  const f = V.estorbo([0, 4, 0], [0, 1, 5], true), libre = V.estorbo([0, 4, 0], [0, 1, 5], false), d = Math.hypot(3, 5), on = t => [0, 4 - 3 * t / d, 5 * t / d];
  for (const x of [-2, 0, 2]) { const p = on(1.5); assert.ok(f(x, p[1], p[2]), 'muro cerca de la lente ' + x); assert.ok(!libre(x, p[1], p[2])); }
  assert.ok(libre(...on(.5))); const q = on(d * .8); assert.ok(f(.5, q[1], q[2])); assert.ok(!f(2, q[1], q[2])); assert.ok(!f(...on(d))); assert.ok(!f(...on(d + 2)));
});
