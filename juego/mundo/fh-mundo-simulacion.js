/* Simulación abstracta. La partida recibe un estado nuevo en cada jornada. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./fh-mundo-viaje.js'), require('./fh-mundo-economia.js'),
      require('./data/settlements.json'), require('./data/blacksmith.json'));
  } else {
    root.FHMundoSimulacion = factory(root.FHMundoViaje, root.FHMundoEconomia);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Viaje, Economia, defaultSettlements, defaultBlacksmith) {
  'use strict';
  const RESOURCES = ['comida', 'madera_combustible', 'metal_herramientas', 'bienes_comercio'];
  const WAR_GOODS = ['acero', 'espada_larga'];
  const CITY_TIER = 'city_swordsmith', LOCAL_TIER = 'village_toolsmith';
  const STOCK = {comida: 55, madera_combustible: 80, metal_herramientas: 45, bienes_comercio: 36};
  const DEFAULT_PRODUCERS = {villa: RESOURCES.slice(0, 2), pueblo: ['bienes_comercio'],
    ciudad: RESOURCES.slice(2), puerto: ['comida', 'bienes_comercio'], fortaleza: ['metal_herramientas']};
  const ACTIVE = new Set(['en_transito', 'retrasada']);
  const STATUSES = new Set([...ACTIVE, 'llegada', 'perdida']);
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const own = (object, id) => Object.hasOwn(object, id) ? object[id] : undefined;
  const clone = value => JSON.parse(JSON.stringify(value));
  const relationKey = (a, b) => JSON.stringify([a, b].sort());
  const stockLevel = n => Number.isInteger(n) && n >= 0 && n <= 100;
  const byName = a => a.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function profileFor(world, node) { return own(world.economyProfiles, node.economyProfileId ?? node.id) || {}; }

  function canForgeWarGoods(node, profile) {
    return node.type === 'ciudad' && profile.blacksmithTier === CITY_TIER;
  }

  function startingStock(template, profile) {
    return Object.fromEntries(RESOURCES.map(k => [k, profile.stock?.[k] ?? template?.stock?.[k] ?? STOCK[k]]));
  }

  function startingRelations(world) {
    const relations = new Map();
    for (const faction of world.factions) for (const relation of faction.relations) {
      if (faction.id === relation.factionId) continue;
      const key = relationKey(faction.id, relation.factionId);
      const status = byName(relation.status);
      const standing = /guerra|hostil/.test(status) ? -85 : /tension|rival/.test(status) ? -25 :
        /alianza|aliad/.test(status) ? 55 : /pacto|amistad|comercio/.test(status) ? 25 : 0;
      // Si dos entradas discrepan, prevalece la situación más restrictiva.
      const prev = relations.get(key);
      if (!prev || standing < prev.standing) {
        relations.set(key, {factionIds: [faction.id, relation.factionId].sort(), standing, status: relation.status});
      }
    }
    return Object.fromEntries(relations);
  }

  function createWorldState(worldMap, options = {}) {
    const {settlements = defaultSettlements, blacksmith = defaultBlacksmith} = options;
    const world = Viaje.createRouter(worldMap).map.world;
    const templates = new Map((settlements?.settlements || []).map(template => [template.id, template]));
    const nodes = Object.fromEntries(world.nodes.map(node => {
      const profile = profileFor(world, node);
      const template = templates.get(node.settlementId ?? node.id);
      const local = node.type === 'villa' || node.type === 'pueblo';
      const catalog = local ? blacksmith?.tiers?.[LOCAL_TIER]?.canCraft || [] : [];
      const forbidden = blacksmith?.tiers?.[LOCAL_TIER]?.cannotCraft || [];
      const craft = local ? catalog.filter(good => !forbidden.includes(good) && !WAR_GOODS.includes(good))
        : canForgeWarGoods(node, profile) ? WAR_GOODS : [];
      return [node.id, {stock: startingStock(template, profile), goods: {},
        blacksmith: {tier: local ? LOCAL_TIER : canForgeWarGoods(node, profile) ? CITY_TIER : null,
          canCraft: [...craft]}}];
    }));
    return {
      version: 1, worldId: world.meta.id, day: 0, nextCaravanId: 1, nodes, caravans: [],
      relations: startingRelations(world),
      dangerZones: Object.fromEntries(world.dangerZones.map(zone => [zone.id, zone.dangerLevel ?? 1])),
      events: []
    };
  }

  function produceDay(state, world) {
    for (const node of world.nodes) {
      if (node.type === 'posta') continue;
      const local = state.nodes[node.id], profile = profileFor(world, node);
      const production = profile.production?.filter(k => RESOURCES.includes(k));
      const consumption = profile.consumption?.filter(k => RESOURCES.includes(k));
      const produces = new Set(production?.length || profile.production?.length === 0
        ? production : DEFAULT_PRODUCERS[node.type] || []);
      const consumes = new Set(consumption?.length || profile.consumption?.length === 0 ? consumption : RESOURCES);

      for (const [i, key] of RESOURCES.entries()) {
        if (key === 'comida' && profile.dailyFoodDemandT > 0 && Number.isFinite(profile.dailyFoodProductionT)) {
          // Convierte toneladas en puntos de una reserva de 30 días.
          const capacity = profile.foodReserveT || profile.dailyFoodDemandT * 30;
          const balance = Math.round(100 * (profile.dailyFoodProductionT - profile.dailyFoodDemandT) / capacity);
          local.stock.comida = clamp(local.stock.comida + balance, 0, 100);
          continue;
        }
        const dailyUse = [4, 3, 2, 2][i] + (node.type === 'ciudad' ? 1 : 0);
        const balance = (produces.has(key) ? [9, 7, 6, 6][i] : 0) - (consumes.has(key) ? dailyUse : 0);
        local.stock[key] = clamp(local.stock[key] + balance, 0, 100);
      }

      if (canForgeWarGoods(node, profile) && local.stock.metal_herramientas >= 73) {
        for (const good of WAR_GOODS) {
          if ((local.goods[good] || 0) >= 12 || local.stock.metal_herramientas <= 71) continue;
          local.goods[good] = (local.goods[good] || 0) + 1;
          local.stock.metal_herramientas -= 1;
        }
      }
    }
  }

  function standing(state, from, to) {
    return from && to && from !== to ? own(state.relations, relationKey(from, to))?.standing ?? 0 : 0;
  }
  function adjustRelation(state, a, b, change) {
    if (!a || !b || a === b) return;
    const key = relationKey(a, b);
    const value = clamp(standing(state, a, b) + change, -100, 100);
    state.relations[key] = {factionIds: [a, b].sort(), standing: value,
      status: value <= -70 ? 'hostil' : value <= -20 ? 'tension' : value >= 45 ? 'alianza' :
        value >= 15 ? 'cooperacion' : 'neutral'};
  }

  function riskByNode(state, router) {
    const world = router.map.world, danger = new Map();
    for (const zone of world.dangerZones) {
      const shape = zone.geometry;
      const ellipse = shape.type === 'ellipse' && shape.rx > 0 && shape.ry > 0;
      const inside = [];
      let nearest = null, distance = Infinity;
      for (const node of world.nodes) {
        const x = node.x - shape.x, y = node.y - shape.y, d = x * x + y * y;
        if (d < distance) { distance = d; nearest = node; }
        if (ellipse && (x / shape.rx) ** 2 + (y / shape.ry) ** 2 <= 1) inside.push(node);
      }
      if (!inside.length && nearest) inside.push(nearest);
      const remoteness = inside.length ? inside.reduce((sum, node) =>
        sum + Math.min(router.closestCityDays(node.id) ?? 18, 18), 0) / inside.length : 0;
      const scarce = inside.some(node => node.type !== 'posta' && state.nodes[node.id].stock.comida < 30);
      const tensions = inside.some(a => inside.some(b => standing(state, a.factionId, b.factionId) < -20));
      const level = clamp((zone.dangerLevel ?? 1) + Math.floor(remoteness / 6) + Number(scarce) + Number(tensions), 0, 5);
      state.dangerZones[zone.id] = level;
      for (const node of inside) danger.set(node.id, Math.max(level, danger.get(node.id) ?? 0));
    }
    return danger;
  }

  function deterministicRandom(worldId, day, caravanId) {
    let hash = 2166136261;
    for (const char of JSON.stringify([worldId, day, caravanId])) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
    return () => {
      hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
      return hash / 4294967296;
    };
  }

  function continueCaravan(state, caravan, router, danger) {
    const {progress, events} = Viaje.advanceTravelDay(caravan.route, caravan.progress, {
      random: deterministicRandom(state.worldId, state.day, caravan.id),
      cityDays: router.closestCityDays,
      danger: leg => Math.max(danger.get(leg.from) ?? 0, danger.get(leg.to) ?? 0)
    });
    caravan.progress = progress;
    caravan.status = progress.status;
    state.events.push(...events.map(event => ({...event, caravanId: caravan.id})));
    if (ACTIVE.has(caravan.status)) return;

    caravan.finishedDay = state.day;
    const getFaction = id => router.map.nodeById.get(id).factionId;
    if (caravan.status === 'llegada') {
      const destination = state.nodes[caravan.to];
      for (const [key, units] of Object.entries(caravan.cargo.stock)) {
        destination.stock[key] = clamp(destination.stock[key] + units, 0, 100);
      }
      for (const [good, units] of Object.entries(caravan.cargo.goods)) {
        destination.goods[good] = (destination.goods[good] || 0) + units;
      }
      adjustRelation(state, getFaction(caravan.from), getFaction(caravan.to), 2);
      state.events.push({type: 'llegada', caravanId: caravan.id, nodeId: caravan.to});
    } else {
      adjustRelation(state, getFaction(caravan.from), getFaction(caravan.to), -3);
    }
  }

  function dispatch(state, router) {
    const settlements = router.map.world.nodes.filter(node => node.type !== 'posta');
    const incoming = new Map(settlements.map(node => [node.id, Object.fromEntries(RESOURCES.map(key => [key, 0]))]));
    for (const caravan of state.caravans) if (ACTIVE.has(caravan.status)) {
      for (const [key, units] of Object.entries(caravan.cargo.stock)) incoming.get(caravan.to)[key] += units;
    }
    let dispatched = 0;
    for (const key of RESOURCES) {
      const donors = new Set(settlements.filter(node => state.nodes[node.id].stock[key] > 70).map(node => node.id));
      const projected = id => state.nodes[id].stock[key] + incoming.get(id)[key];
      const targets = settlements.filter(node => projected(node.id) < 30)
        .sort((a, b) => projected(a.id) - projected(b.id));
      for (const target of targets) {
        if (dispatched >= 24) return;
        if (!donors.size) break;
        const route = router.findOrigin(target.id, id => donors.has(id) &&
          standing(state, router.map.nodeById.get(id).factionId, target.factionId) > -70);
        if (!route) continue;
        const source = state.nodes[route.from];
        const units = Math.min(20, source.stock[key] - 70, 40 - projected(target.id));
        source.stock[key] -= units;
        if (source.stock[key] <= 70) donors.delete(route.from);
        incoming.get(route.to)[key] += units;
        const goods = {};
        const sourceNode = router.map.nodeById.get(route.from);
        if (key === 'metal_herramientas' && canForgeWarGoods(sourceNode, profileFor(router.map.world, sourceNode))) {
          for (const good of WAR_GOODS) if (source.goods[good] > 0) {
            goods[good] = 1;
            source.goods[good]--;
          }
        }
        const id = 'caravana-' + state.nextCaravanId++;
        const progress = Viaje.startTravel(route);
        state.caravans.push({id, from: route.from, to: route.to, status: progress.status, route, progress,
          cargo: {stock: {[key]: units}, goods}, departedDay: state.day});
        state.events.push({type: 'salida', caravanId: id, from: route.from, to: route.to});
        dispatched++;
      }
    }
  }

  function advanceDay(state, worldMap) {
    const world = worldMap.world ?? worldMap;
    if (state?.worldId !== world.meta.id || state.version !== 1) throw new TypeError('El estado pertenece a otro mundo o versión.');
    const next = clone(state);
    next.day++;
    next.events = [];
    produceDay(next, world);
    const router = Viaje.createRouter(worldMap, {canTraverse: (a, b) => standing(next, a.factionId, b.factionId) > -70});
    const danger = riskByNode(next, router);
    for (const caravan of next.caravans) if (ACTIVE.has(caravan.status)) continueCaravan(next, caravan, router, danger);
    next.caravans = next.caravans.filter(caravan => ACTIVE.has(caravan.status) || next.day - caravan.finishedDay <= 30);
    dispatch(next, router);
    return next;
  }

  function exportWorldState(state) {
    return JSON.stringify({version: 1, worlds: {[state.worldId]: state}});
  }

  function importWorldState(serialized, worldMap) {
    const map = Viaje.createRouter(worldMap).map;
    const save = JSON.parse(serialized), state = save?.worlds && own(save.worlds, map.world.meta.id);
    const fail = detail => { throw new TypeError('Guardado mundial inválido: ' + detail); };
    if (save?.version !== 1 || state?.version !== 1 || state.worldId !== map.world.meta.id ||
        !Number.isSafeInteger(state.day) || state.day < 0 || !Number.isSafeInteger(state.nextCaravanId) ||
        state.nextCaravanId < 1 || !state.nodes || !state.dangerZones || !state.relations ||
        !Array.isArray(state.caravans) || !Array.isArray(state.events)) fail('cabecera');
    if (Object.keys(state.nodes).length !== map.nodeById.size) fail('nodos');
    for (const id of map.nodeById.keys()) {
      const node = own(state.nodes, id);
      if (!node?.stock || !RESOURCES.every(key => stockLevel(node.stock[key])) ||
          !node.goods || !Object.values(node.goods).every(n => Number.isSafeInteger(n) && n >= 0) ||
          !Array.isArray(node.blacksmith?.canCraft)) fail('reservas de ' + id);
    }
    const caravanIds = new Set();
    for (const caravan of state.caravans) {
      const route = caravan?.route, progress = caravan?.progress;
      if (typeof caravan?.id !== 'string' || caravanIds.has(caravan.id) || !STATUSES.has(caravan.status) ||
          !progress || caravan.status !== progress.status || !Array.isArray(route?.legs) || !route.legs.length ||
          caravan.from !== route.from || caravan.to !== route.to || !map.nodeById.has(route.from) ||
          !map.nodeById.has(route.to) || !Number.isInteger(progress.legIndex) || progress.legIndex < 0 ||
          progress.legIndex > route.legs.length || !Number.isFinite(progress.legDays) || progress.legDays < 0 ||
          !caravan.cargo?.stock || !caravan.cargo?.goods ||
          !Object.entries(caravan.cargo.stock).every(([key, n]) => RESOURCES.includes(key) && stockLevel(n)) ||
          !Object.entries(caravan.cargo.goods).every(([key, n]) => WAR_GOODS.includes(key) && stockLevel(n))) fail('caravana');
      caravanIds.add(caravan.id);
      let from = route.from;
      for (const leg of route.legs) {
        if (leg?.from !== from || !map.edgesByNode.get(from)?.some(edge =>
          edge.edge.id === leg.edgeId && edge.nodeId === leg.to && edge.travelDays === leg.travelDays) ||
          !Number.isFinite(leg.risk) || leg.risk < 0 || leg.risk > 1 ||
          ![leg.posts, leg.intermediatePosts].every(list => Array.isArray(list) &&
            list.every(id => map.nodeById.get(id)?.type === 'posta'))) fail('ruta de ' + caravan.id);
        from = leg.to;
      }
      if (from !== route.to || ACTIVE.has(caravan.status) && (progress.legIndex >= route.legs.length ||
          progress.legDays >= route.legs[progress.legIndex].travelDays)) fail('progreso de ' + caravan.id);
    }
    for (const [key, relation] of Object.entries(state.relations)) {
      if (relation?.factionIds?.length !== 2 || !relation.factionIds.every(id => map.factionById.has(id)) ||
          relationKey(...relation.factionIds) !== key || !Number.isFinite(relation.standing) ||
          Math.abs(relation.standing) > 100) fail('relación de facciones');
    }
    return state;
  }

  function priceMultiplier(state, nodeId, resource) {
    const node = own(state.nodes, nodeId);
    return node && RESOURCES.includes(resource) ? Economia.getPriceMultiplier(node, resource) : null;
  }

  return Object.freeze({createWorldState, advanceDay, exportWorldState, importWorldState, priceMultiplier, canForgeWarGoods});
});
