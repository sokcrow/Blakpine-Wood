'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {MAX_EXCHANGES, headsChance, preview, resolveRound} = require('../juego/rules/moon-system/fh-moon-duel.js');
const unit = (overrides = {}) => ({hp: 30, maxHp: 30, sp: 0, offenseLevel: 10, defenseLevel: 10, ...overrides});
const attack = (basePower, coins) => ({kind: 'attack', basePower, coins});
const guard = (basePower, coins) => ({kind: 'guard', basePower, coins});
const wait = {kind: 'wait'};
const sameOptions = {canReach: () => true, rng: () => 0.9};
const run = (actions, actors = [unit(), unit()], options = {}) => resolveRound({actions, actors, ...sameOptions, ...options});
const of = (r, type) => r.events.filter(e => e.kind === type);

test('SP define la cara, no una probabilidad de acierto; la previsión admite valores firmados', () => {
  assert.deepEqual([-45, 0, 45].map(headsChance), [5, 50, 95]);
  assert.deepEqual(preview(attack(5, [2, -3, 3])), {min: 2, max: 10});
  const r = run([attack(5, [2]), wait], [unit({sp: 45}), unit()], {rng: () => 0.949});
  assert.equal(of(r, 'hit')[0].hpLoss, 7);
  assert.equal(of(run([attack(5, [2]), wait]), 'hit')[0].hpLoss, 5);
});

test('el choque descarta una moneda y el ataque ganador vuelve a tirar', () => {
  const values = [0, 0.9, 0, 0.9, 0, 0.9, 0.9, 0.9, 0, 0.9, 0.9, 0.9, 0];
  const r = run([attack(4, [3, 2]), attack(5, [2, 2])], [unit(), unit()], {rng: () => values.shift()});
  assert.equal(r.outcome, 'clash');
  assert.deepEqual(of(r, 'clash').map(e => [e.loser, e.lost]), [[null, null], [1, 0], [1, 1]]);
  assert.deepEqual(of(r, 'hit').map(e => e.power), [4, 6]);
  assert.equal(r.actors[0].sp, 13);
});

test('empate sostenido termina sin daño; el nivel ofensivo sí puede romper la igualdad', () => {
  const actions = [attack(4, [1]), attack(4, [1])];
  const tied = run(actions);
  assert.equal(tied.outcome, 'tie');
  assert.equal(of(tied, 'clash').length, MAX_EXCHANGES);
  assert.equal(of(tied, 'hit').length, 0);
  const edged = run(actions, [unit({offenseLevel: 13}), unit()]);
  assert.deepEqual(of(edged, 'clash')[0].powers, [5, 4]);
  assert.equal(edged.outcome, 'clash');
});

test('nivel defensivo reduce daño y una guardia consume escudo entre impactos', () => {
  const r = run([attack(10, [1, 1]), guard(7, [2])], [unit(), unit({defenseLevel: 15})]);
  assert.equal(r.outcome, 'unopposed');
  assert.equal(of(r, 'guard')[0].shield, 7);
  assert.deepEqual(of(r, 'hit').map(e => [e.damage, e.absorbed, e.hpLoss]), [[8, 7, 1], [8, 0, 8]]);
  assert.equal(r.actors[1].hp, 21);
});

test('el permiso espacial se consulta antes de consumir monedas y no altera otras acciones', () => {
  const r = run([attack(4, [2]), attack(4, [2])], [unit(), unit()], {
    canReach: i => i === 1
  });
  assert.deepEqual(r.events.map(e => e.kind), ['blocked', 'hit']);
  assert.equal(r.actors[1].hp, 30);
});

test('no modifica las entradas y deja de tirar al caer el objetivo', () => {
  const actors = [Object.freeze(unit()), Object.freeze(unit({hp: 2}))];
  const actions = [Object.freeze(attack(6, Object.freeze([1, 1]))), wait];
  let rolls = 0;
  const result = run(actions, actors, {rng: () => {rolls++; return 0.9;}});
  assert.equal(actors[1].hp, 2);
  assert.equal(result.actors[1].hp, 0);
  assert.equal(rolls, 1);
  assert.equal(run(actions, result.actors).outcome, 'finished');
  assert.throws(() => run(actions, actors, {rng: () => 1}), /Tirada Moon inválida/);
});
