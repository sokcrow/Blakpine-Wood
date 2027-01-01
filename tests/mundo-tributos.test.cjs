'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const S = require('../juego/mundo/fh-mundo-simulacion.js');
const T = require('../juego/mundo/fh-mundo-tributos.js');
const V = require('../juego/mundo/fh-mundo-viaje.js');
const worlds = {
  Eirden: require('../juego/mundo/data/worlds/eirden/world_map.json'),
  'Faerûn': require('../juego/mundo/data/worlds/faerun/world_map.json')
};
const active = c => ['en_transito', 'retrasada'].includes(c.status);
const resources = ['comida', 'madera_combustible', 'metal_herramientas', 'bienes_comercio'];

function totals(state, losses) {
  const total = {gold: 0, ...Object.fromEntries(resources.map(k => [k, 0]))};
  function add({stock, gold = 0}) {
    total.gold += gold;
    for (const k of resources) total[k] += stock[k] || 0;
  }
  for (const node of Object.values(state.nodes)) {
    add({stock: node.stock, gold: node.treasuryGold});
    add(node.pendingTributes);
  }
  for (const c of state.caravans) if (active(c)) add(c.cargo);
  for (const cargo of losses) add(cargo);
  return total;
}

function simulate(map, seed, {isolated = false, pendingOnSave = false} = {}) {
  let main = seed, reloaded, saveDay;
  const initial = totals(seed, []), losses = [];
  for (let day = 1; day <= 28; day++) {
    const before = main;
    main = S.advanceDay(main, map);
    const levies = new Set();
    for (const event of main.events) {
      if (event.type === 'tributo_perdido') losses.push(event.cargo);
      if (event.type !== 'tributo_cobrado') continue;
      assert.equal(day % 7, 0);
      assert.ok(!levies.has(event.nodeId));
      levies.add(event.nodeId);
      const node = main.nodes[event.nodeId];
      assert.equal(node.lastTributeDay, day);
      for (const k of resources.slice(0, 3)) assert.ok(node.stock[k] >= 30, event.nodeId + ' ' + k);
      if (isolated) {
        assert.deepEqual(event.cargo, T.assess(before.nodes[event.nodeId], map.nodeById.get(event.nodeId).tributeRate),
          'La liquidación ignora lo que ya entró al depósito fiscal');
      }
    }
    for (const node of Object.values(main.nodes)) {
      for (const k of resources) assert.ok(Number.isInteger(node.stock[k]) && node.stock[k] >= 0 && node.stock[k] <= 100);
    }
    const ledger = totals(main, losses);
    assert.equal(ledger.gold, initial.gold, 'Oro en el día ' + day);
    if (isolated) assert.deepEqual(ledger, initial, 'Reservas, depósitos y carga en el día ' + day);
    if (day === 10) {
      const fiscal = main.caravans.filter(c => c.kind === 'tributo' && active(c));
      const pending = Object.values(main.nodes).filter(n => T.hasCargo(n.pendingTributes)).length;
      assert.ok(fiscal.length > 0, 'El corte debe coincidir con un envío activo');
      if (pendingOnSave) assert.ok(pending > 0, 'El corte debe incluir depósitos con saldo');
      const saved = S.exportWorldState(main);
      reloaded = S.importWorldState(saved, map);
      assert.deepEqual(reloaded, main, 'Día 10 conserva reservas, depósitos, tesoros y carga exactos');
      saveDay = {inTransit: fiscal.length, pending};
    } else if (day > 10) reloaded = S.advanceDay(reloaded, map);
  }
  assert.deepEqual(reloaded, main, 'Día 28 idéntico con o sin recarga');
  return {main, saveDay, losses};
}

for (const [name, raw] of Object.entries(worlds)) test(name + ' — 28 días con economía normal y balance fiscal aislado', t => {
  const map = V.createRouter(raw).map;
  const {main, saveDay, losses} = simulate(map, S.createWorldState(map), {pendingOnSave: name === 'Faerûn'});
  const shipments = main.caravans.filter(c => c.kind === 'tributo');
  t.diagnostic(JSON.stringify({saveDay, dispatched: shipments.length,
    arrived: shipments.filter(c => c.status === 'llegada').length, losses}));
  if (name === 'Faerûn') for (const city of ['waterdeep', 'baldurs-gate']) {
    const delivered = shipments.filter(c => c.to === city && c.status === 'llegada');
    assert.ok(delivered.some(c => c.cargo.gold > 0));
    assert.ok(delivered.some(c => Object.keys(c.cargo.stock).length > 0));
    assert.equal(main.nodes[city].blacksmith.tier, 'city_swordsmith');
    assert.ok(main.nodes[city].goods.acero > 0);
    t.diagnostic(JSON.stringify({city, delivered: delivered.length, gold: main.nodes[city].treasuryGold}));
  }

  // Mismas rutas y riesgos. Pausar producción, consumo y forja para poder
  // comparar cada unidad física, incluso si el destino está al 100 % o hay saqueo.
  const auditWorld = structuredClone(raw);
  auditWorld.economyProfiles = {};
  for (const node of auditWorld.nodes) {
    delete node.economyProfileId;
    const stock = Object.fromEntries(resources.map(key => [key, 65]));
    if (node.type === 'ciudad') stock.comida = 100;
    auditWorld.economyProfiles[node.id] = {stock, production: [], consumption: [],
      treasuryGold: node.type === 'pueblo' ? 120 : 0};
  }
  const audit = V.createRouter(auditWorld).map;
  const seed = S.createWorldState(audit);
  // Una bodega ya llena puede conservar entregas de un ciclo anterior.
  if (name === 'Faerûn') seed.nodes.waterdeep.pendingTributes.stock.comida = 5;
  const checked = simulate(audit, seed, {isolated: true, pendingOnSave: true});
  t.diagnostic(JSON.stringify({auditDay10: checked.saveDay, accountedLosses: checked.losses.length}));
});

test('se suspende el cobro por escasez, por ruta cortada y por repetir el día', () => {
  const raw = structuredClone(worlds['Faerûn']);
  raw.edges = raw.edges.filter(e => ![e.from, e.to].includes('ulgoths-beard'));
  const router = V.createRouter(raw);
  const s = S.createWorldState(router.map);
  s.day = 7;
  s.nodes.julkoun.stock.comida = 29;
  s.nodes.daggerford.lastTributeDay = 7;
  const fiscal = T.assessDay(s, router).map(a => a.route.from);
  assert.deepEqual(fiscal, ['rivington']);
  assert.deepEqual(T.assess({stock: {comida: 50, madera_combustible: 40, metal_herramientas: 30}, treasuryGold: 0}),
    {stock: {comida: 2, madera_combustible: 1}, gold: 0});
});

test('una partida de Faerûn anterior incorpora los nodos nuevos sin duplicar ni reiniciar las caravanas', () => {
  const raw = structuredClone(worlds['Faerûn']);
  const newNodes = ['julkoun', 'ulgoths-beard', 'rivington'];
  raw.meta.version = 1;
  raw.nodes = raw.nodes.filter(n => !newNodes.includes(n.id));
  raw.edges = raw.edges.filter(e => ![e.from, e.to].some(id => newNodes.includes(id)));
  const legacy = V.createRouter(raw).map;
  let state = S.createWorldState(legacy);
  for (let i = 0; i < 10; i++) state = S.advanceDay(state, legacy);
  assert.ok(state.caravans.some(c => c.kind === 'tributo' && active(c)));
  delete state.mapVersion;
  const imported = S.importWorldState(S.exportWorldState(state), worlds['Faerûn']);
  assert.deepEqual(imported.caravans, state.caravans);
  for (const id of Object.keys(state.nodes)) assert.deepEqual(imported.nodes[id], state.nodes[id]);
  assert.equal(imported.nodes.julkoun.treasuryGold, 110);
  assert.deepEqual(S.importWorldState(S.exportWorldState(imported), worlds['Faerûn']), imported);
  imported.nextCaravanId = 1;
  assert.throws(() => S.importWorldState(S.exportWorldState(imported), worlds['Faerûn']), /contador/);
});
