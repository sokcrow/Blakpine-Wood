'use strict';
const {test} = require('node:test'), assert = require('node:assert/strict'), D = '../juego/rules/dnd/';
const X = require(D + 'fh-dnd-experience.js'), Q = require(D + 'fh-dnd-quick-heroes.js'), T = require(D + 'fh-dnd-rules-strings.js'), L = require(D + 'fh-dnd-level-strings.js'), sheet = require(D + 'fh-dnd-sheet.js');
const CLASSES = ['barbarian', 'bard', 'cleric', 'druid', 'fighter', 'monk', 'paladin', 'ranger', 'rogue', 'sorcerer', 'warlock', 'wizard', 'artificer'];
test('los PX salen del CR y se dividen entre quienes participaron', () => {
  assert.equal(X.worth({cr: 5}), 1800); assert.equal(X.worth({cr: .25}), 50); assert.equal(X.worth({cr: .125}), 25);
  const book = X.ledger(); for (const id of ['ana', 'beto', 'caro']) book.join(id); book.act('ana'); book.hurt?.('beto');
  const who = X.participants(book.view(), ['ana', 'beto', 'caro']); assert.ok(who.includes('ana')); assert.ok(!who.includes('caro') || who.length === 3);
  const parts = X.split(100, ['ana', 'beto', 'caro']); assert.equal(Object.values(parts).reduce((a, b) => a + b, 0) <= 100, true); assert.ok(parts.ana >= 33);
});
test('la tabla de niveles es la del manual', () => { assert.equal(X.levelFor(299), 1); assert.equal(X.levelFor(300), 2); assert.equal(X.levelFor(6500), 5); assert.equal(X.levelFor(355000), 20); });
for (const id of CLASSES) test('sube solo del 1 al 20: ' + id, () => {
  const h = Q.create(id, {level: 1, text: T}); h.experience = 355000; const r = X.levelUp(h, {text: T});
  assert.equal(r.character.level, 20); assert.equal(r.levels.length, 19); assert.ok(sheet.valid(r.character)); assert.ok(r.character.maxHp > h.maxHp * 5);
  for (const l of r.levels) for (const f of l.features) assert.ok(L.feature(f), 'sin nombre en español: ' + f);
});
test('una herida no se cura al subir: solo suma los PG nuevos', () => { const h = Q.create('fighter', {level: 1, text: T}); h.hp = 3; h.experience = 300; const r = X.levelUp(h, {text: T}); assert.equal(r.character.hp, 3 + r.levels[0].hp); });
