'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../juego/mundo/fh-mundo-forma.js');
const L = require('../juego/mundo/fh-mundo-lugar.js');
const G = require('../juego/mundo/fh-mundo-puerta.js');
const M = require('../juego/mundo/fh-mundo-paso.js');

test('los tabiques, el marco y los cierres del ático siguen siendo sólidos sin agarre', () => {
  const house = L.house({x: 0, z: 0, floors: 2, chimney: false, table: false,
    tabiques: [{a: [-3, 0], b: [3, 0], floor: 1, doors: [{at: 3, lock: 1}]}]});
  const space = F.space();
  space.add([...Object.values(house.part).flat(), ...house.colliders]);
  const leaf = G.create(space, house.leaves.find(door => door.inner));
  assert.equal(leaf.piece.climbable, false);
  const floor = house.high + .03;
  for (const [x, y] of [[-1.5, floor + .7], [-.5, floor + .7], [0, floor + 2.1]]) {
    const hit = space.ray([x, y, -.8], [0, 0, 1], 1);
    assert.equal(hit?.s.climbable, false);
    assert.ok(!hit.s.ghost);
  }
  const roof = space.lid(-1.5, floor + 1, -.5);
  assert.equal(roof.s.hidden, true);
  assert.equal(roof.s.climbable, false);
  for (const at of [[-1.5, floor, -.39], [0, floor, -.37]]) {
    const actor = M.walker(space, M.traits({str: 20, climb: 30}), {at});
    for (let i = 0; i < 180; i++) {
      actor.step(1 / 60, {z: 1, run: true, act: i % 30 === 0});
      assert.ok(!['climb', 'hang', 'script'].includes(actor.mode), actor.mode);
      assert.ok(actor.pos[2] < 0);
    }
  }
});

function ledge() {
  const space = F.space();
  space.add([F.box(0, 0, 2, 4, 1.8, 2, 0, {grip: 'roca'})]);
  const actor = M.walker(space, M.traits({height: 1.7}), {at: [0, 0, .7]});
  actor.mode = 'hang';
  actor.wall = {n: [0, 0, -1], p: [0, 1.8, 1], top: 1.8, t: .16};
  return {actor, space};
}

test('el espacio libre se verifica también en el destino y justo antes de terminar', () => {
  const cap = F.box(0, 2.8, 1.65, 1, .15, .65, 0, {hidden: true, climbable: false});
  for (const timing of ['before', 'during', 'never']) {
    const {actor, space} = ledge();
    if (timing === 'before') space.add([cap]);
    actor.step(1 / 60, {act: true});
    assert.equal(actor.mode, timing === 'before' ? 'hang' : 'script');
    if (timing === 'during') space.add([cap]);
    for (let i = 0; i < 120; i++) actor.step(1 / 60);
    assert.equal(actor.mode, timing === 'never' ? 'ground' : 'hang');
    assert.ok(timing === 'never' ? actor.pos[1] === 1.8 : actor.pos[2] < 1);
  }
});
