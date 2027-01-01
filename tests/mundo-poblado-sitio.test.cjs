'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), d = '../juego/mundo/', S = require(d + 'fh-mundo-poblado-sitio.js'), L = require(d + 'fh-mundo-lugar.js'), H = require(d + 'fh-mundo-hex.js'), HL = require(d + 'fh-mundo-hex-lugares.js');
const nodos = require(d + 'data/worlds/eirden/world_map.json').nodes, pueblos = require(d + 'data/worlds/eirden/settlement_cells.json').sites, axial = n => H.metricToAxial(...HL.metric(n)), sitio = id => { const n = nodos.find(v => v.id === id); return S.busca(nodos, pueblos, axial(n), axial); };
const C = sitio('L1'), obra = S.traza(C), {lugar, piezas} = S.arma(obra, C, 0);

test('cada villa, pueblo, puerto y ciudad del mapa tiene su sitio; postas y fortalezas no', () => {
  for (const n of nodos) { if (n.type === 'posta') continue; const s = S.busca(nodos, pueblos, axial(n), axial); if (n.type === 'fortaleza') assert.equal(s, null, n.id); else assert.equal(s?.id, n.id); }
  const s = S.busca(nodos, pueblos, {q: pueblos.L1.cells[1][0], r: pueblos.L1.cells[1][1]}, axial); assert.equal(s.id, 'L1'); assert.equal(s.cells.length, 3); assert.ok(s.i > 0);
});
test('la ciudad es un solo lugar con sus distritos y se llega por tierra seca', () => {
  const p = L.place({...lugar, zone: 'templado'}), [x, z] = lugar.spawn; assert.equal(lugar.poblado.distritos.length, 3); assert.ok(S.barrio(lugar.poblado, x, z)); assert.equal(S.barrio(lugar.poblado, 5000, 0), null); assert.ok(p.land.ground(x, z).y > .3); assert.equal(p.land.water(x, z), -Infinity);
});
test('una pieza se levanta y se quita sin dejar rastro', () => {
  const p = L.place({...lugar, zone: 'templado'}), casas = piezas.filter(q => q.casa).slice(0, 6), recs = [];
  for (const q of casas) for (const dentro of [false, true]) for (const r of structuredClone(S.pieza(obra, C, q.k, dentro))) recs.push(p.levanta(r));
  assert.ok(p.houses.length && p.doors.length && p.seats.length); const h = p.houses[0]; assert.equal(p.within(h.center[0], h.center[1], h.y + 1)?.id, h.id);
  for (const r of recs.reverse()) p.tumba(r); assert.equal(p.doors.length + p.seats.length + p.lamps.length + p.slots.length + p.hearths.length, 0); assert.equal(p.within(h.center[0], h.center[1], h.y + 1), null);
});
test('la vida pide primero lo de enfrente, suelta lo lejano y nunca repite', async () => {
  const puestas = new Map(), place = {levanta: q => { assert.ok(!puestas.has(q.id), q.id); puestas.set(q.id, 1); return q; }, tumba: q => puestas.delete(q.id)}, v = S.vida({place, view: null, piezas, pide: async (k, d) => [{id: k + (d ? 'd' : ''), casa: null}]}), [x, z] = lugar.spawn;
  const corre = async (a, b) => { for (let i = 0; i < 900; i++) { v.paso(.25, a, b, [0, 1]); await null; await null; } }; await corre(x, z); assert.equal(await v.listo, true); const n = puestas.size; assert.ok(n > 20); await corre(x + 400, z - 400); for (const k of puestas.keys()) { const q = piezas.find(p => p.k === k.replace(/d$/, '')) || piezas.find(p => p.k === k); assert.ok(Math.hypot(q.x - x - 400, q.z - z + 400) - q.r < 112, k); }
});
test('el drenaje tiene piso firme en todo su largo y salidas', () => {
  const b = S.abajo(obra, C), p = L.place({...b.lugar, zone: 'templado'}), D = obra.red, [cx, cz] = obra.c; assert.ok(b.lugar.poblado.registros.length > 4); for (const q of b.piezas) for (const r of S.pieza(obra, C, q.k)) p.levanta(r);
  for (const T of D.tramos) for (const e of T.est) assert.ok(Math.abs(p.space.floorAt(e.x - cx, e.z - cz, e.y + .6, () => true).y - e.y) < .3); assert.equal(p.within(0, 0, 2).drenaje, true);
});
test('la gente sale del censo con cuerpo de este mundo', () => {
  const l = S.gente(obra, -246 - obra.c[0], -262 - obra.c[1], 56, 600, 40); assert.ok(l.length > 8); const p = S.vecino(l[0], {FEM: ['Ana'], MASC: ['Luis'], KIN: [['human', 100]]}); assert.ok(p.name && p.at && ['commoner', 'guard'].includes(p.beingId));
});
test('parques: solo de pueblo para arriba, y ninguno encima de un lote', () => {
  assert.equal(S.traza(sitio('L3')).plan.parques.length, 0); assert.equal(obra.plan.parques.length, 2);
  for (const q of obra.plan.parques) for (const l of obra.plan.lots) assert.ok(Math.hypot(q.x - l.x, q.z - l.z) > Math.min(q.d, q.w) / 2, 'lote ' + l.id);
});
