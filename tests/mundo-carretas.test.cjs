'use strict';
const test = require('node:test'), assert = require('node:assert'), K = require('../juego/mundo/fh-mundo-carretas.js');

test('la carreta de carga trae ruedas aparte, quien la maneje y pasaje', () => {
  const m = K.modelo('carga', {});
  assert.equal(m.ruedas.length, 4);
  assert.ok(m.ruedas.every(w => w.pivot[1] === w.radio && w.piezas.length));
  assert.ok(m.puestos.conductor && m.puestos.pasajeros.length >= 1);
  assert.equal(K.modelo('carga', {pasajeros: true}).puestos.pasajeros.length, 7);
  assert.equal(K.giro(m.ruedas[0], m.ruedas[0].radio), 1);
});

const C = require('../juego/mundo/fh-mundo-carreta.js');
test('las riendas las lleva quien maneja y se pueden pasar', () => {
  const t = C.tripulacion(K.modelo('carga', {}).puestos);
  t.entra('ana', 0, {}); t.entra('beto', t.libre(), {});
  assert.equal(t.riendas, 'ana');
  assert.equal(t.pasa('nadie'), false);
  assert.ok(t.pasa('beto')); assert.equal(t.riendas, 'beto');
  t.sale('beto'); assert.equal(t.riendas, 'ana');
});

test('la carreta avanza con el mando, dobla andando y se detiene ante un estorbo', () => {
  const c = {x: 0, z: 0, yaw: 0, v: 0};
  for (let i = 0; i < 120; i++) C.avanza(c, {y: 1}, 1 / 60);
  assert.ok(c.z > 2 && c.x === 0);
  for (let i = 0; i < 60; i++) C.avanza(c, {y: 1, x: 1}, 1 / 60);
  assert.ok(c.yaw < 0 && c.x < 0, 'a la derecha de quien mira al frente');
  assert.equal(C.avanza(c, {y: 1}, 1 / 60, () => false), 0); assert.equal(c.v, 0);
});

test('las cuatro carretas traen ruedas, quien maneje y quien reciba las riendas', () => {
  assert.deepEqual(K.TIPOS, ['carga', 'caravana', 'nobles', 'militar']);
  for (const t of K.TIPOS) {
    const m = K.modelo(t, {});
    assert.equal(m.ruedas.length, 4, t);
    assert.ok(m.puestos.conductor && m.puestos.pasajeros.length >= 1, t);
    assert.ok(m.cuerpo.length > 60, t);
    assert.ok(C.VENTA[t], t);
  }
});
