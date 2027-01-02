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
  assert.equal(vida.lejos(1600, 0), true);
});

test('se recuerda el punto del mundo, no el de la ventana', () => {
  const m = new Map(), store = {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)};
  const spec = A.ventana(motor, [500000, 500000]), vida = A.vida({spec, place: L.place(spec), store});
  vida.guarda(spec.spawn[0], spec.spawn[1]);
  assert.deepEqual(A.posicion(store, null), [500000, 500000]);
});
