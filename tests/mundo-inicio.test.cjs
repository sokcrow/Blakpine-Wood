'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs');
const M = '../juego/mundo/', A = require(M + 'fh-mundo-abierto.js'), D = require(M + 'fh-mundo-carta-datos.js');
const j = f => JSON.parse(fs.readFileSync(require.resolve(M + 'data/worlds/eirden/' + f)));

test('se escoge entre las ciudades principales, cada una una sola vez', () => {
  const carta = D.crea({terreno: fs.readFileSync(require.resolve(M + 'data/worlds/eirden/terrain.bin')), nodos: j('world_map.json').nodes, pueblos: j('settlement_cells.json').sites});
  const c = A.ciudades(carta);
  assert.ok(c.length > 5); assert.equal(new Set(c.map(v => v.id)).size, c.length);
  assert.ok(c.every(v => ['metropolis', 'ciudad_grande', 'ciudad_chica'].includes(v.tipo)));
});
