'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), Z = require('../juego/mundo/fh-mundo-razas.js'), C = require('../juego/mundo/fh-mundo-creador.js');
const hero = (speciesId, o = {}) => C.hero(C.tidy({speciesId, classId: 'fighter', name: 'x', ...o}));
test('toda raza se puede jugar, y sus ventajas se dicen con palabras', () => { for (const r of Z.list()) { const h = hero(r.id), g = Z.gifts(h); assert.ok(r.name && r.note, r.id); assert.ok(g.live.length + g.table.length > 0, r.id); for (const k of ['str', 'dex', 'con', 'int', 'wis', 'cha']) assert.ok(h[k] >= 8 && h[k] <= 20, r.id + ' ' + k); } });
test('las ventajas de raza sí se aplican', () => {
  assert.ok(Z.darkvision(hero('elf')) > 0); assert.equal(Z.darkvision(hero('human')) || 0, 0); assert.ok(Z.darkvision(hero('elf', {subraceId: 'drow'})) > Z.darkvision(hero('elf', {subraceId: 'high'})));
  const base = hero('human', {classId: 'wizard'}); assert.ok(hero('goliath', {classId: 'wizard'}).str > base.str, 'el goliat es más fuerte'); assert.ok(Z.gifts(hero('aarakocra')).live.some(t => /vuel|volar/i.test(t)));
});
test('ajustar dos veces a alguien no le suma la raza dos veces', () => { for (const r of Z.list()) { const h = hero(r.id); assert.deepEqual(Z.fit(Z.fit(h)), Z.fit(h), r.id); } });
