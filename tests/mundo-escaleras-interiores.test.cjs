'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../juego/mundo/fh-mundo-forma.js');
const L = require('../juego/mundo/fh-mundo-lugar.js');
const M = require('../juego/mundo/fh-mundo-paso.js');

function house(yaw = 0) {
  const h = L.house({x: 0, z: 0, yaw, floors: 2, chimney: false, table: false});
  const space = F.space();
  space.add([...Object.values(h.part).flat(), ...h.colliders]);
  const at = (x, y, z) => {
    const [a, b] = F.turned(x, z, yaw);
    return [a, y, b];
  };
  const tread = i => at(h.half[0] - 1.15 - (i + .5) * .225,
    .06 + (h.high + .03) / 14 * (i + 1), -h.half[1] + .58);
  return {space, tread, at, railZ: -h.half[1] + 1.175};
}

test('el barandal inclinado frena al actor caminando y saltando y no cuenta como piso ni como agarre', () => {
  for (const yaw of [0, .64, Math.PI / 2]) {
    const {space, tread, at, railZ} = house(yaw);
    for (const i of [2, 7, 11]) {
      const start = tread(i), [dx, , dz] = at(0, 0, 1);
      const rail = space.ray([start[0], start[1] + .55, start[2]], [dx, 0, dz], 1);
      assert.equal(rail?.s.climbable, false);
      assert.equal(rail.s.walkable, false);
      const [x, z] = [start[0] + dx * rail.t, start[2] + dz * rail.t];
      assert.notEqual(space.floorAt(x, z, start[1] + 2).s, rail.s);
      for (const act of [false, true]) {
        const actor = M.walker(space, M.traits({height: 1.7, str: 14}), {at: start, yaw});
        for (let frame = 0; frame < 60; frame++) {
          actor.step(1 / 60, {x: dx, z: dz, act: act && frame === 0});
          const local = F.turned(actor.pos[0], actor.pos[2], -yaw);
          assert.ok(local[1] < railZ);
          assert.ok(!['climb', 'hang', 'script'].includes(actor.mode), JSON.stringify({yaw,i,act,frame,mode:actor.mode,pos:local,wall:actor.wall?.s?.mat,kind:actor.script?.kind}));
        }
      }
    }
  }
});

test('saltan en todo el tramo si hay altura libre, y solo recuperan un contacto de escalera reciente', () => {
  const {space, tread} = house();
  for (const height of [.86, 1.2, 1.7]) for (let i = 0; i < 14; i++) {
    const reports = [], actor = M.walker(space, M.traits({height, str: 16}),
      {at: tread(i), yaw: -Math.PI / 2, tell: event => reports.push(event.kind)});
    assert.ok(actor.floor.s?.stairTread);
    actor.step(1 / 60);
    assert.equal(actor.offer.act, 'Saltar');
    const y = actor.pos[1];
    actor.step(1 / 60, {act: true});
    assert.ok(reports.includes('salto'));
    assert.ok(actor.pos[1] > y);
  }
  const actor = M.walker(space, M.traits({height: 1.7}), {at: tread(6)});
  actor.mode = 'air';
  actor.pos[1] += .12;
  actor.airborne = .05;
  actor.step(1 / 60, {act: true});
  assert.ok(actor.jumped && actor.vel[1] > 0);
  actor.step(1 / 60);
  const first = actor.jumped;
  actor.step(1 / 60, {act: true});
  assert.equal(actor.jumped, first);
});

test('el barandal deja libre el paso longitudinal y el techo sigue limitando el salto', () => {
  const {space, tread} = house();
  const actor = M.walker(space, M.traits({height: 1.7}), {at: tread(0), yaw: -Math.PI / 2});
  for (let i = 0; i < 300 && actor.pos[1] < 2.65; i++) actor.step(1 / 60, {x: -1});
  assert.ok(actor.pos[1] >= 2.65);
  assert.equal(actor.mode, 'ground');

  const stair = tread(7);
  actor.put(stair);
  const bottom = actor.pos[1] + actor.height + .10;
  space.add([F.box(stair[0], bottom, stair[2], 1, .18, 1, 0, {hidden: true, climbable: false})]);
  for (let i = 0; i < 45; i++) {
    actor.step(1 / 60, {act: i === 0});
    assert.ok(actor.pos[1] + actor.height <= bottom + .001);
  }
  assert.equal(actor.mode, 'ground');
});
