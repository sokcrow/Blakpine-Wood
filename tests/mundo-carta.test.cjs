const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const D = require('../juego/mundo/fh-mundo-carta-datos.js');
const dir = path.join(__dirname, '../juego/mundo/data/worlds/eirden/'), json = f => JSON.parse(fs.readFileSync(dir + f));
const mundo = json('world_map.json'), carta = D.crea({terreno: fs.readFileSync(dir + 'terrain.bin'), nodos: mundo.nodes, pueblos: json('settlement_cells.json').sites, facciones: mundo.factions, vectores: json('local_geo_v1_vectors.json')});
const almacen = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)}; };

test('el HEX de un punto es el mismo que usaba el juego', () => {
  const viejo = require('../juego/mundo/fh-mundo-hex.js');
  for (let i = -300; i < 300; i++) { const x = i * 7919, z = i * 3571, a = viejo.metricToAxial(x, z); assert.deepEqual(D.hex(x, z), [a.q, a.r]); }
});

test('una ciudad ocupa todos sus HEX y dice su reino', () => {
  const s = [...carta.sitios.values()].find(v => v.id === 'PB-ELA1');
  assert.equal(s.celdas.length, 7);
  for (const c of s.celdas) assert.equal(carta.info(...c).asentamiento.id, 'PB-ELA1');
  assert.ok(s.reino);
});

test('junto a un asentamiento hay tala y campos', () => {
  const s = [...carta.sitios.values()].find(v => v.celdas.length === 1), [q, r] = s.celdas[0];
  const al = D.VECINOS.map(([a, b]) => carta.info(q + a, r + b)).filter(f => f.bioma !== 'agua' && !f.asentamiento);
  assert.ok(al.length && al.every(f => f.huella));
});

test('lo explorado se guarda; lo demás no se conoce', () => {
  const st = almacen(), mem = D.memoria(st); mem.pisa(10, 10);
  const otra = D.memoria(st);
  assert.equal(otra.estado(10, 10), 2); assert.equal(otra.estado(11, 10), 1); assert.equal(otra.estado(13, 10), 0);
  assert.equal(D.conocidos({carta, mem: otra, lugares: [{q: 40, r: 40, kind: 'cueva', name: 'x'}], yo: D.centro(10, 10)}).some(p => p.nombre === 'x'), false);
});

test('los lugares descubiertos en partidas anteriores siguen en el mapa', () => {
  const lugares = [{q: 20, r: 5, kind: 'ruina', name: 'Torre'}], mem = D.memoria(almacen(), lugares);
  assert.equal(mem.estado(20, 5), 2);
  const [p] = D.conocidos({carta, mem, lugares, yo: D.centro(20, 6)}).filter(p => p.nombre === 'Torre');
  assert.ok(Math.abs(p.m - D.HEX_M) < 1);
});

test('salen los ocho biomas', () => {
  const vistos = new Set();
  for (let r = 0; r < 1000; r += 3) for (let x = 0; x < 1500; x += 3) { const f = carta.info(...D.hex(...D.metro(x, r))); if (f) vistos.add(f.bioma); }
  for (const b of Object.keys(D.BIOMAS).filter(b => b !== 'artico')) assert.ok(vistos.has(b), b);
});

test('el HEX de junto no delata poblados; los mapas revelan solo lo suyo', () => {
  const s = [...carta.sitios.values()].find(v => v.tipo === 'villa'), [q, r] = s.celdas[0], mem = D.memoria(almacen());
  mem.pisa(q - 1, r);
  let v = D.ve(mem, [{tipo: 'mapa'}], q, r);
  assert.equal(v.e, 1); assert.equal(v.alfa, .5); assert.equal(v.sitio(s), false);
  v = D.ve(D.memoria(almacen()), [{tipo: 'mapa_geologico'}], q, r);
  assert.equal(v.suelo, true); assert.equal(v.sitio(s), false);
  v = D.ve(D.memoria(almacen()), [{tipo: 'mapa_locaciones'}], q, r);
  assert.equal(v.suelo, false); assert.equal(v.sitio(s), true);
  assert.equal(D.ve(D.memoria(almacen()), [{tipo: 'mapa_locaciones', zona: {q: q + 9, r, radio: 2}}], q, r).sitio(s), false);
});

test('quien dirige revela una zona', () => {
  const st = almacen(); D.memoria(st).revela(50, 50, 2);
  const m = D.memoria(st); assert.equal(m.estado(52, 48), 2); assert.equal(m.estado(53, 50), 0); assert.equal(m.todos().length, 19);
});

test('cada asentamiento dice quiénes viven ahí', () => {
  const e = json('especies.json').lugares;
  for (const v of new Set(carta.sitios.values())) if (v.tipo !== 'fortaleza') assert.ok(e[v.id]?.length, v.id);
});

test('el mapa de zona deja ver solo su zona; el continental no delata biomas ni poblados', () => {
  const s = [...carta.sitios.values()].find(v => v.tipo === 'villa'), [q, r] = s.celdas[0], mem = D.memoria(almacen());
  const zona = [{tipo: 'mapa', zona: {q, r, radio: 3}}];
  assert.equal(D.ve(mem, zona, q, r).suelo, true); assert.equal(D.ve(mem, zona, q, r).sitio(s), true);
  assert.equal(D.ve(mem, zona, q + 4, r).suelo, false); assert.equal(D.amplio(zona), false);
  const cont = [{tipo: 'mapa_continental'}];
  assert.equal(D.ve(mem, cont, q, r).suelo, false); assert.equal(D.ve(mem, cont, q, r).sitio(s), false); assert.equal(D.amplio(cont), true);
});

test('felinae reemplaza a tabaxi', () => {
  assert.ok(!Object.values(json('especies.json').lugares).flat().includes('tabaxi'));
});
