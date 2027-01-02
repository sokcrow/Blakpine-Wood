const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const D = require('../juego/mundo/fh-mundo-carta-datos.js'), B = require('../juego/mundo/fh-mundo-bioma.js'), A = require('../juego/mundo/fh-mundo-abierto.js'), L = require('../juego/mundo/fh-mundo-lugar.js');
const dir = path.join(__dirname, '../juego/mundo/data/worlds/eirden/'), json = f => JSON.parse(fs.readFileSync(dir + f));
const carta = D.crea({terreno: fs.readFileSync(dir + 'terrain.bin'), nodos: json('world_map.json').nodes, pueblos: json('settlement_cells.json').sites, vectores: json('local_geo_v1_vectors.json')});
const motor = B.crea(carta);

test('al caminar se llena el suelo y se planta, sin crecer sin fin', () => {
  let punto; for (let y = 100; y < 900 && !punto; y += 5) for (let x = 100; x < 1400; x += 5) if (carta.suelo(x, y).bioma === 'bosque') { punto = D.metro(x, y); break; }
  const spec = A.ventana(motor, punto), place = L.place(spec), vida = A.vida({spec, place});
  let [x, z] = spec.spawn, max = 0;
  for (let paso = 0; paso < 120; paso++) { for (let k = 0; k < 60 && vida.paso(x, z); k++); x += 6; max = Math.max(max, vida.cuenta); }
  assert.ok(max > 2 && max < 20, 'cuadros plantados: ' + max);
  // El suelo bajo los pies es el mismo que da el motor.
  const [cx, cz] = spec.abierto.origen, gx = Math.round(x / 1.5) * 1.5, gz = Math.round(z / 1.5) * 1.5;
  assert.ok(Math.abs(place.land.ground(gx, gz).y - motor.punto(gx + cx, gz + cz).y) < .01);
  assert.equal(vida.lejos(0, 0), false);
});

test('se recuerda el punto del mundo, no el de la ventana', () => {
  const m = new Map(), store = {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)};
  const spec = A.ventana(motor, [500000, 500000]), vida = A.vida({spec, place: L.place(spec), store});
  vida.guarda(spec.spawn[0], spec.spawn[1]);
  assert.deepEqual(A.posicion(store, null), [500000, 500000]);
});

test('un poblado entra completo en el mundo, sin árboles ajenos encima', () => {
  const S = require('../juego/mundo/fh-mundo-poblado-sitio.js'), p = A.poblados(carta).find(v => carta.sitios.get([...carta.sitios.keys()][0]).id === v.id);
  const sitio = A.sitio(carta, S, p.id), d = S.arma(S.traza(sitio), sitio, 0), spec = A.ventana(motor, [p.ancla[0] + 900, p.ancla[1]], {...p, ...d});
  assert.equal(spec.abierto.ancla, p.id); assert.deepEqual(spec.abierto.origen, p.ancla); assert.equal(spec.piezas, d.piezas);
  const place = L.place(spec), t = d.lugar.land;
  spec.abierto.llena(Math.floor(p.ancla[0] / 96), Math.floor(p.ancla[1] / 96));
  // En el centro el suelo es el del poblado.
  const m = (t.size / 2) * (t.size / t.step + 1) + t.size / 2;
  assert.ok(Math.abs(spec.land.malla.Y[1344 * 2689 + 1344] - t.malla.Y[m]) < 1);
  assert.deepEqual(spec.abierto.llena(Math.floor(p.ancla[0] / 96), Math.floor(p.ancla[1] / 96)), []);
  assert.ok(place.bound > t.size / 2);
});

test('al alejarse pide otra ventana y avisa cuando está lista', async () => {
  const spec = A.ventana(motor, [500000, 500000]); let donde = null;
  const vida = A.vida({spec, place: L.place(spec), prepara: async p => { donde = p; }});
  assert.equal(vida.lejos(1600, 0), false); await null; assert.equal(vida.lejos(1600, 0), true); assert.equal(donde[0], spec.abierto.origen[0] + 1600);
});
