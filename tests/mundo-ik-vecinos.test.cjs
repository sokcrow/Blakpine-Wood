'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const THREE = require('../juego/assets/vendor/three.min.js');
const Actors = require('../juego/rules/dnd/fh-dnd-actors.js');
const Cuerpo = require('../juego/mundo/fh-mundo-cuerpo.js');
const F = require('../juego/mundo/fh-mundo-forma.js');
const Paso = require('../juego/mundo/fh-mundo-paso.js');

test('dos instancias del mismo actor avanzan sus huesos por separado y apoyan el pie en pisos sólidos', () => {
  globalThis.document = {};
  globalThis.Path2D = class { constructor() { return new Proxy(this, {get: () => () => {}}); } };
  require('../juego/personajes/fh-personajes.js');
  globalThis.FHPersonajesFuente();
  const noop = new Proxy(() => {}, {get: () => () => {}});
  const ctx = new Proxy({}, {get: (o, key) => o[key] ?? (() => noop)});
  const motor = globalThis.FHPersonajes.create({makeCanvas: size => ({width: size, height: size, getContext: () => ctx})});
  for (const beingId of ['commoner', 'guard', 'kobold']) {
    const data = motor.actor(beingId, {profile: {beingId, seed: beingId}, size: 64, clips: ['Reposo', 'Caminar', 'Correr']});
    const a = Actors.body(THREE, data), b = Actors.body(THREE, data);
    assert.notEqual(a.meshes[0].skeleton, b.meshes[0].skeleton);
    assert.notEqual(a.bones[a.rig.slot.ShinL], b.bones[b.rig.slot.ShinL]);
    const space = F.space();
    space.add([F.box(0, 0, 0, 8, .24, 8)]);
    let invalid = false;
    const surface = {...space, floorAt: (...args) => invalid ? null : space.floorAt(...args)};
    const w = Paso.walker(space, Paso.traits({height: a.height}), {at: [0, 0, 0]});
    w.speed = 1;
    const ik = Cuerpo.create(a, surface, {height: a.height});
    assert.ok(a.play('Caminar'));
    assert.ok(b.play('Reposo'));
    b.step(1 / 60);
    const before = Array.from(b.rig.now);
    const phases = new Set();
    for (let i = 0; i < 40; i++) {
      ik.set(w, [0, w.pos[1] - .12, 0], w.yaw, 1 / 60);
      a.step(1 / 60);
      phases.add(a.bones[a.rig.slot.ShinL].quaternion.x);
    }
    assert.ok(phases.size > 5);
    assert.deepEqual(Array.from(b.rig.now), before);
    assert.ok(ik.state.foot.L.y > .1, JSON.stringify({beingId, foot: ik.state.foot.L, where: ik.where('FootL'), pos:w.pos}));
    invalid = true;
    w.floor = {y: NaN, n: [0, NaN, 0]};
    ik.resume(Math.PI);
    ik.set(w, w.pos, Math.PI, 1 / 60);
    a.step(1 / 60);
    assert.ok(a.rig.now.every(Number.isFinite));
    assert.ok(ik.where('FootL').every(Number.isFinite));
    assert.equal(ik.state.foot.L.y, 0);
    a.dispose();
    b.dispose();
  }
});
