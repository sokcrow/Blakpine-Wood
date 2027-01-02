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

test('el comprado espera donde quedó, en metros del mundo, y corre a su paso', () => {
  const m = new Map(), st = {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)}, a = C.animal('monta', 3);
  C.compra(st, a, [5000, 6000, 1]);
  const h = C.montura(C.propios(st)[0], [4800, 5800], 2);
  assert.deepEqual([h.x, h.z, h.paso], [200, 200, a.vel / 60]);
  C.guarda(st, [{...h, x: 210}], [4800, 5800]);
  assert.deepEqual(C.propios(st)[0].en, [5010, 6000, 1]);
});

test('el poblado dice dónde están sus establos', () => {
  const S = require('../juego/mundo/fh-mundo-poblado-sitio.js'), sitio = {id: 'x', name: 'X', type: 'pueblo', seed: 7, cells: [[0, 0]], suelo: 'colinas', clima: 'templado'};
  const p = S.arma(S.traza(sitio), sitio, 0).lugar.poblado;
  assert.ok(p.establos.length > 0); assert.ok(p.establos.every(q => Number.isFinite(q.x) && Number.isFinite(q.z)));
});
