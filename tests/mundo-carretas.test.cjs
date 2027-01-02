'use strict';
const test = require('node:test'), assert = require('node:assert'), K = require('../juego/mundo/fh-mundo-carretas.js');

test('la carreta de carga trae ruedas aparte, quien la maneje y pasaje', () => {
  const m = K.modelo('carga', {});
  assert.equal(m.ruedas.length, 4);
  assert.ok(m.ruedas.every(w => w.pivot[1] === w.radio && w.piezas.length));
  assert.ok(m.puestos.conductor && m.puestos.pasajeros.length >= 1);
  assert.equal(K.modelo('carga', {pasajeros: true}).puestos.pasajeros.length, 6);
  assert.equal(K.giro(m.ruedas[0], m.ruedas[0].radio), 1);
});
