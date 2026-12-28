/* Cálculo de tributos. Las reservas locales, la carga y los depósitos son cuentas separadas. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FHMundoTributos = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const resources = Object.freeze(['comida', 'madera_combustible', 'metal_herramientas']);
  const floorStock = 30;
  const period = 7;
  const quantity = value => Number.isSafeInteger(value) && value >= 0;
  const empty = () => ({stock: {}, gold: 0});
  const defaults = () => ({treasuryGold: 0, lastTributeDay: 0, pendingTributes: empty()});

  function cityOf(node, router) {
    const city = router.map.nodeById.get(node.parentCityId);
    return city?.type === 'ciudad' && (!node.factionId || !city.factionId || node.factionId === city.factionId)
      ? city : null;
  }

  function assess(local, rate = .10) {
    if (!Number.isFinite(rate) || rate < 0 || rate > 1 ||
        resources.some(key => local.stock[key] < floorStock)) return empty();
    const gold = Math.floor(local.treasuryGold * rate);
    if (gold > 0) return {stock: {}, gold};
    const stock = {};
    for (const key of resources) {
      const units = Math.floor((local.stock[key] - floorStock) * rate + 1e-10);
      if (units > 0) stock[key] = units;
    }
    return {stock, gold: 0};
  }

  const hasCargo = cargo => cargo.gold > 0 || Object.values(cargo.stock).some(n => n > 0);

  function assessDay(state, router) {
    if (!state.day || state.day % period !== 0) return [];
    const nodes = router.map.world.nodes, townRoutes = new Map();
    for (const town of nodes) if (town.type === 'pueblo') {
      const city = cityOf(town, router);
      const route = city && router.findRoute(town.id, city.id);
      if (route?.legs.length) townRoutes.set(town.id, route);
    }
    const assessments = [];
    for (const node of nodes) {
      if (node.type !== 'villa' && node.type !== 'pueblo') continue;
      const local = state.nodes[node.id], city = cityOf(node, router);
      if (!city || local.lastTributeDay >= state.day) continue;
      const cargo = assess(local, node.tributeRate);
      if (!hasCargo(cargo)) continue;
      const route = node.type === 'pueblo' ? townRoutes.get(node.id) : router.findDestination(node.id, id =>
        townRoutes.get(id)?.to === city.id && router.map.nodeById.get(id).factionId === node.factionId,
      id => id !== city.id);
      if (route?.legs.length) assessments.push({route, cargo});
    }
    return assessments;
  }

  function debit(local, cargo) {
    for (const [key, units] of Object.entries(cargo.stock)) local.stock[key] -= units;
    local.treasuryGold -= cargo.gold;
  }

  function combine(a,b) {
    const stock = {};
    for (const key of resources) {
      const units = (a.stock[key] ?? 0) + (b.stock[key] ?? 0);
      if (units) stock[key] = units;
    }
    return {stock, gold: a.gold + b.gold};
  }

  function takeShipment(deposit) {
    const cargo = {stock: {}, gold: deposit.gold};
    const remaining = empty();
    for (const [key, units] of Object.entries(deposit.stock)) {
      if (units) cargo.stock[key] = Math.min(units, 100);
      if (units > 100) remaining.stock[key] = units - 100;
    }
    return {cargo, remaining};
  }

  function admit(local) {
    const received = local.pendingTributes;
    local.treasuryGold += received.gold;
    received.gold = 0;
    for (const [key, units] of Object.entries(received.stock)) {
      const admitted = Math.min(100 - local.stock[key], units);
      local.stock[key] += admitted;
      if (admitted === units) delete received.stock[key];
      else received.stock[key] -= admitted;
    }
  }

  function validCargo(cargo, max = Number.MAX_SAFE_INTEGER) {
    return !!cargo && quantity(cargo.gold) && !!cargo.stock && typeof cargo.stock === 'object' &&
      !Array.isArray(cargo.stock) && Object.entries(cargo.stock).every(([key, n]) =>
        resources.includes(key) && quantity(n) && n <= max);
  }

  return Object.freeze({period, defaults, empty, cityOf, assess, assessDay, hasCargo, debit, combine, takeShipment,
    admit, validCargo, quantity});
});
