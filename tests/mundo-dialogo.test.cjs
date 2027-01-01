'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const THREE = require('../juego/assets/vendor/three.min.js');
const F = require('../juego/mundo/fh-mundo-forma.js');
const {dialogueCamera} = require('../juego/mundo/fh-mundo-vista.js');

function scene(aspect, yaw = 0) {
  const space = F.space(), camera = new THREE.PerspectiveCamera(aspect < .8 ? 58 : 46, aspect, .12, 130);
  const cam = {yaw, pitch: .42, far: 6.2, aim: new THREE.Vector3(0, 1.46, 0)};
  const base = new THREE.Vector3(Math.sin(yaw) * 5.6, 3.93, Math.cos(yaw) * 5.6);
  const shot = dialogueCamera(camera, cam, space);
  const eyes = {id: 'guardia', hero: [0, 1.6, 0], npc: [0, 1.6, -1.5]};
  function step(subject, dt) {
    camera.position.copy(base);
    camera.lookAt(cam.aim);
    shot(subject, dt);
    return camera.position.distanceTo(base);
  }
  return {camera, cam, space, eyes, step};
}

test('la toma encuadra las dos caras, dejando sitio para el texto', () => {
  for (const aspect of [390/844, 844/390, 1280/720]) {
    for (const yaw of [0, Math.PI/2, Math.PI]) {
      const {camera, eyes, step} = scene(aspect, yaw);
      step(eyes, 1);
      for (const p of [eyes.hero, eyes.npc]) {
        const face = new THREE.Vector3(...p).project(camera);
        assert.ok(Math.abs(face.x) < .85 && face.y > 0 && face.y < .85);
      }
    }
  }
});

test('cerrar a media transición y reabrir conserva la órbita y el zoom', () => {
  const {camera, cam, eyes, step} = scene(1.8);
  const first = step(eyes, .08), second = step(eyes, .08);
  assert.ok(first > 0 && second > first && second - first < first);
  assert.ok(step(null, .08) < second);
  assert.ok(step(eyes, .7) > second);
  assert.ok(step(null, .6) < 1e-6);
  assert.deepEqual([cam.yaw, cam.pitch, cam.far, camera.zoom], [0, .42, 6.2, 1]);
});

test('un techo entre la cámara de exploración y el interior permite solo zoom óptico', () => {
  const {camera, space, eyes, step} = scene(1.8);
  space.add([F.box(0, 2.5, 0, 20, .12, 20)]);
  for (let i = 0; i < 10; i++) assert.equal(step(eyes, .1), 0);
  assert.ok(camera.zoom > 1);
  assert.equal(step(null, .6), 0);
  assert.equal(camera.zoom, 1);
});
