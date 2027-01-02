const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../juego/mundo/fh-mundo-caballos.js');

test('el mismo establo ofrece los mismos y el precio sale de las estadísticas', () => {
  assert.deepEqual(C.oferta('PB-LIA1'), C.oferta('PB-LIA1'));
  const l = Array.from({length: 200}, (_, i) => C.animal('monta', i)), rapidos = l.filter(a => a.vel === 70), lentos = l.filter(a => a.vel === 55);
  const media = v => v.reduce((s, a) => s + a.precio, 0) / v.length;
  assert.ok(media(rapidos) > media(lentos) * 1.3);
  assert.ok(C.animal('guerra', 1).precio > C.animal('monta', 1).precio * 3);
});

test('las carretas del camino se levantan', () => {
  const L = require('../juego/mundo/fh-mundo-lugar.js');
  for (const k of ['carreta_abasto', 'carromato', 'coche_noble', 'carro_militar']) assert.ok(L.things[k]({x: 0, z: 0, y: 0, horse: false}).length > 20, k);
});
