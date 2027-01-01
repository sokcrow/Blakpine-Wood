'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../juego/mundo/fh-mundo-creador.js'), H = require('../juego/mundo/fh-mundo-hoja.js'), J = require('../juego/mundo/fh-mundo-juntos.js');
const hero = o => C.hero(C.tidy({name: 'x', ...o}));

test('toda clase y toda raza dan una hoja, y cada rasgo y uso trae su línea', () => {
  const sheets = [];
  for (const classId of Object.keys(C.CLASS)) for (const level of [1, 5, 11, 20]) sheets.push([classId + level, H.data(hero({classId, level}))]);
  for (const r of C.races) for (const s of r.subs.length ? r.subs : [{id: ''}]) sheets.push([r.id + s.id, H.data(hero({speciesId: r.id, subraceId: s.id, level: 5}))]);
  for (const [who, s] of sheets) { assert.ok(s, who); for (const t of [...s.clase, ...s.raza, ...s.dotes, ...s.fondo, ...s.uses]) assert.ok(t.name && t.info, `${who}: ${t.name || t.id}`); }
});
test('un mago trae sus conjuros, sus espacios y sus usos', () => {
  const s = H.data(hero({classId: 'wizard', level: 5})); assert.ok(s.spells.length > 5); assert.deepEqual(s.slots, {1: 4, 2: 3, 3: 2}); assert.ok(s.uses.some(u => u.id === 'arcane-recovery'));
});
test('a quien viene hecho con el juego no se le inventan conjuros ni dotes', () => {
  const s = H.data({name: 'Bruna', classId: 'fighter', speciesId: 'human', str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10, prof: 2});
  assert.equal(s.made, false); assert.deepEqual([s.spells.length, s.dotes.length, s.fondo.length], [0, 0, 0]); assert.ok(s.clase.length);
});
test('lo gastado se apunta, y vuelve al descansar según toque', () => {
  H.use('a', 'ki', 3, 5, 'short-or-long-rest'); H.use('a', 'manos', 10, 10, 'long-rest'); assert.equal(H.use('a', 'ki', 9, 5, 'short-or-long-rest'), 5);
  H.rest('a', false); assert.equal(H.used('a', 'ki'), 0); assert.equal(H.used('a', 'manos'), 10); H.rest('a', true); assert.equal(H.used('a', 'manos'), 0);
});
test('el permiso del director llega como un hecho de la mesa y se recuerda', () => {
  const name = 'Un nombre larguísimo de personaje que pasa'; assert.ok(H.factKey(name).length <= 40);
  assert.equal(H.permitted('b', new Map()), 0); assert.equal(H.permitted('b', new Map([[H.factKey('b'), {v: 3}]])), 3); H.permit('b', 3); assert.equal(H.permitted('b', null), 3); H.forget('b'); assert.equal(H.permitted('b', null), 0);
  assert.equal(J.ficha({name: 'b', level: 2}).level, 2);
});
