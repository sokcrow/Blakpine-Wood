const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const D = require('../juego/mundo/fh-mundo-carta-datos.js'), B = require('../juego/mundo/fh-mundo-bioma.js'), L = require('../juego/mundo/fh-mundo-lugar.js');
const dir = path.join(__dirname, '../juego/mundo/data/worlds/eirden/'), json = f => JSON.parse(fs.readFileSync(dir + f));
const mundo = json('world_map.json');
const haz = () => { const carta = D.crea({terreno: fs.readFileSync(dir + 'terrain.bin'), nodos: mundo.nodes, pueblos: json('settlement_cells.json').sites, vectores: json('local_geo_v1_vectors.json')}); return [carta, B.crea(carta)]; };
const [carta, motor] = haz();
// Un punto de cada bioma.
const donde = {}; for (let y = 3; y < 1020; y += 2) for (let x = 3; x < 1530; x += 2) { const c = carta.suelo(x, y); if (!donde[c.bioma]) donde[c.bioma] = D.metro(x, y); }
const indice = ([x, z]) => [Math.floor(x / B.LADO), Math.floor(z / B.LADO)];

test('misma semilla, mismo lugar', () => {
  const [i, j] = indice(donde.bosque), otro = haz()[1], a = motor.zona(i, j), b = otro.zona(i, j);
  assert.deepEqual(a.things, b.things); assert.deepEqual(a.land.malla.Y, b.land.malla.Y);
});

test('dos cuadros vecinos comparten la orilla', () => {
  for (const p of [donde.montana, donde.colinas, donde.costa]) {
    const [i, j] = indice(p), a = motor.zona(i, j), b = motor.zona(i + 1, j), c = motor.zona(i, j + 1), n = B.LADO / B.PASO + 1;
    for (let k = 0; k < n; k++) { assert.equal(a.land.malla.Y[k * n + n - 1], b.land.malla.Y[k * n]); assert.equal(a.land.malla.Y[(n - 1) * n + k], c.land.malla.Y[k]); }
  }
});

test('cada bioma se puede armar como lugar del juego', () => {
  for (const [nombre, p] of Object.entries(donde)) {
    const z = motor.zona(...indice(p)), place = L.place(z);
    assert.ok(Number.isFinite(place.land.ground(0, 0).y), nombre);
  }
});

test('el bosque tiene más árboles que la pradera y junto a un pueblo hay tala', () => {
  const arboles = p => { const [i, j] = indice(p); let n = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) n += motor.zona(i + a, j + b).things.filter(t => t.kind === 'tree').length; return n; };
  assert.ok(arboles(donde.bosque) > arboles(donde.pradera) * 3);
  const pueblo = [...carta.sitios.values()].find(v => v.tipo === 'villa'), [x, z] = D.centro(...pueblo.celdas[0]);
  assert.equal(arboles([x, z]) < 12, true);
});

test('un río lleva agua', () => {
  const r = carta.vectores.rivers[0], [x, z] = D.metro(...r.pts[r.pts.length >> 1]);
  let hay = false; for (let a = -600; a <= 600 && !hay; a += 20) for (let b = -600; b <= 600 && !hay; b += 20) hay = motor.punto(x + a, z + b).agua > 0;
  assert.ok(hay);
});

test('cada HEX deja su dato para las criaturas', () => {
  const d = motor.dato(...D.hex(...donde.pantano));
  assert.deepEqual(Object.keys(d), ['bioma', 'clima', 'agua', 'comida', 'peligro']);
});
