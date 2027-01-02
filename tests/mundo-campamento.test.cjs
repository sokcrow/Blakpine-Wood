const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../juego/mundo/fh-mundo-campamento.js'), L = require('../juego/mundo/fh-mundo-lugar.js');
const campo = () => L.place({name: 'p', spawn: [0, 0], land: {size: 40, seed: 1, wave: 0, marks: []}, things: [], signs: [], people: []});
const almacen = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)}; };

test('una fogata por grupo y una carpa por jugador', () => {
  const store = almacen(), c = C.crea({place: campo(), store, clave: 'p', quien: 'Ana'});
  assert.equal(c.pon('fogata', [0, 0, 0], 0), null);
  assert.match(c.pon('fogata', [8, 0, 8], 0), /ya tiene su fogata/);
  assert.equal(c.pon('carpa', [4, 0, 0], 0), null);
  assert.match(c.pon('carpa', [10, 0, 10], 0), /Ya montaste/);
  assert.equal(c.cubre([4, 0, 2]), true); assert.equal(c.cubre([0, 0, 0]), false);
});

test('se guarda, se levanta de cerca y la fogata calienta', () => {
  const store = almacen(), lugar = campo(), c = C.crea({place: lugar, store, clave: 'p', quien: 'Ana'});
  c.pon('fogata', [0, 0, 0], 0); assert.equal(lugar.hearths.length, 1);
  const otro = campo(), d = C.crea({place: otro, store, clave: 'p', quien: 'Ana'});
  assert.equal(d.tiene('fogata'), true); assert.equal(otro.hearths.length, 1);
  assert.match(d.quita('fogata', [15, 0, 15]), /Acércate/);
  assert.equal(d.quita('fogata', [0, 0, 0]), null); assert.equal(otro.hearths.length, 0);
});

test('lo que monta un compañero aparece, y cada quien tiene su carpa', () => {
  const facts = new Map(), party = {facts, fact: (k, v) => facts.set(k, {v})};
  const a = C.crea({place: campo(), store: almacen(), clave: 'p', quien: 'Ana', party}), b = C.crea({place: campo(), store: almacen(), clave: 'p', quien: 'Beto', party});
  a.pon('fogata', [0, 0, 0], 0); a.pon('carpa', [4, 0, 0], 0); b.oye();
  assert.equal(b.tiene('fogata'), true); assert.equal(b.tiene('carpa'), false);
  assert.equal(b.pon('carpa', [-4, 0, 0], 0), null);
});
