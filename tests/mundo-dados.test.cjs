'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const Da = require('../juego/mundo/fh-mundo-dados.js'), C = require('../juego/mundo/fh-mundo-creador.js'), D = require('../juego/mundo/fh-mundo-duelo.js');
const six = (value, n = 1) => Object.fromEntries(Da.ABILITIES.map(k => [k, {n, dice: [value, value, value, 1]}]));

test('tres tiradas como máximo: la tercera queda fija', () => {
  let r = null; const luck = [0, 0, 0, 0, .99, .99, .99, .99, .5, .5, .5, .5, .2, .2, .2, .2]; let i = 0; const next = () => luck[i++];
  for (let n = 1; n <= 3; n++) { r = Da.again(r, 4, 6, next); assert.equal(r.n, n); }
  assert.ok(Da.locked(r)); assert.equal(Da.again(r, 4, 6, next), r); assert.equal(Da.score(r).value, 12);
});
test('se quita el dado más bajo', () => assert.equal(Da.score({n: 1, dice: [6, 5, 1, 4]}).value, 15));
test('con dados, los números del héroe salen de lo tirado más su raza', () => {
  const h = C.hero(C.tidy({name: 'x', speciesId: 'dwarf', subraceId: 'hill', classId: 'fighter', method: 'dice', dice: six(4)}));
  assert.equal(h.str, 12); assert.equal(h.con, 14); assert.equal(h.making.method, 'dice');
  const back = C.hero(C.reopen(h)); assert.equal(back.str, 12); assert.deepEqual(back.making.dice, h.making.dice);
});
test('un personaje sin dados queda como antes', () => {
  const h = C.hero(C.tidy({name: 'x'})); assert.equal('method' in h.making, false); assert.equal('dice' in h.making, false);
});
test('el dado de vida cambia los PG del mundo, sin tocar el duelo', () => {
  const h = C.hero(C.tidy({name: 'x', classId: 'fighter', method: 'dice', dice: {...six(4), con: {n: 1, dice: [4, 4, 4, 1]}}})), up = C.levelUp(h, {}, 10), C_ = D.mod(up.con);
  assert.deepEqual(up.making.hp, {classId: 'fighter', rolls: {2: 10}});
  const me = Da.vida(D, up); assert.equal(me.max, 10 + C_ + 10 + C_); assert.equal(me.hp, me.max);
  assert.equal(Da.vida(D, up, {hp: me.max}).hp, me.max, 'la vida guardada no se recorta al promedio'); assert.equal(Da.vida(D, up, {hp: 3}).hp, 3);
  me.hp = 1; me.rest(true, () => 1); assert.equal(me.hp, me.max);
  const third = C.levelUp(up, {}, 1); assert.deepEqual(third.making.hp.rolls, {2: 10, 3: 1}); assert.equal(Da.vida(D, third).max, me.max + 1 + C_);
});
test('sin dado de vida, o con el de otra clase, vale el promedio', () => {
  const h = C.hero(C.tidy({name: 'x', classId: 'wizard', level: 3})); assert.equal(Da.vida(D, h).max, D.vida(h).max);
  assert.equal(Da.vida(D, {...h, making: {...h.making, hp: {classId: 'fighter', rolls: {2: 10}}}}).max, D.vida(h).max);
});
