/* Generación del mapa mundial. El borrador de imagen y el resultado son datos serializables. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FHMundoGenerador = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const TYPES = new Set(['agua', 'tierra', 'bosque', 'montana']);
  const MAJOR = new Set(['ciudad', 'fortaleza', 'puerto']);
  const FISH = {rio: ['trucha_plateada'], lago: ['lucio']};
  const COLORS = ['#376361', '#a37844', '#685282', '#506880', '#82564d'];
  const round = n => Math.round(n * 1e6) / 1e6;
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  function mapSuffix(parts) {
    let hash = 2166136261;
    for (const char of JSON.stringify(parts)) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
    return (hash >>> 0).toString(36);
  }

  function randomFrom(seed) {
    // Divide la semilla en dos palabras para conservar todas las cifras seguras de JS.
    let value = (seed ^ Math.floor(seed / 4294967296)) >>> 0;
    return () => {
      value = (value + 0x6d2b79f5) >>> 0;
      let n = Math.imul(value ^ value >>> 15, value | 1);
      n ^= n + Math.imul(n ^ n >>> 7, n | 61);
      return ((n ^ n >>> 14) >>> 0) / 4294967296;
    };
  }

  function components(cells, neighbors, key) {
    const seen = new Set(), groups = [];
    for (const start of cells) {
      if (seen.has(start)) continue;
      const ids = [start], type = key(start);
      seen.add(start);
      for (const id of ids) for (const next of neighbors(id)) {
        if (seen.has(next) || key(next) !== type) continue;
        seen.add(next);
        ids.push(next);
      }
      groups.push({type, ids});
    }
    return groups;
  }

  function shortest(start, isGoal, links, size) {
    const costs = new Float64Array(size).fill(Infinity);
    const prior = new Int32Array(size).fill(-1);
    const open = new Set([start]);
    costs[start] = 0;
    while (open.size) {
      let current = -1;
      for (const id of open) if (current < 0 || costs[id] < costs[current]) current = id;
      open.delete(current);
      if (isGoal(current)) break;
      for (const [next, travel] of links(current)) {
        const cost = costs[current] + travel;
        if (cost >= costs[next]) continue;
        prior[next] = current;
        costs[next] = cost;
        open.add(next);
      }
    }
    return {costs, prior};
  }

  function makeRelief(cols, rows, waterRatio, mountainRatio, rng) {
    const phase = rng() * 6.283, phase2 = rng() * 6.283;
    const tiles = Array.from({length: cols * rows}, (_, id) => {
      const x = (id % cols + 0.5) / cols, y = (Math.floor(id / cols) + 0.5) / rows;
      const water = [
        x + Math.sin(y * 8 + phase) * 0.045 - 0.18,
        Math.abs(y - 0.51 - Math.sin(x * 13 + phase2) * 0.04) * 4 + Math.max(0, 0.32 - x) * 12 + Math.max(0, x - 0.84) * 12 - 0.045,
        Math.hypot((x - 0.68) * 2.1, (y - 0.25) * 2.7) - 0.13,
        Math.hypot((x - 0.77) * 4, (y - 0.77) * 4) - 0.046
      ];
      const basin = water.indexOf(Math.min(...water));
      const high = Math.sin(x * 12 + phase) * Math.cos(y * 8 + phase2) + rng() * 0.3;
      const woods = Math.sin(x * 22 + phase2) + Math.cos(y * 14 + phase) + rng() * 0.35;
      return {id, basin, liquid: water[basin], high, woods};
    });
    // Reparte el cupo entre mar, cuenca lineal, lago y estanque.
    const budget = Math.round(tiles.length * waterRatio);
    const waterMask = new Map();
    const shares = [0.79, 0.92, 0.98, 1];
    const basinTypes = ['mar', 'rio', 'lago', 'estanque'];
    for (const [basin, share] of shares.entries()) {
      const quota = Math.round(budget * share) - Math.round(budget * (shares[basin - 1] ?? 0));
      const pool = tiles.filter(tile => tile.basin === basin).sort((a, b) => a.liquid - b.liquid);
      for (const tile of pool.slice(0, quota)) {
        waterMask.set(tile.id, basinTypes[basin]);
      }
    }
    for (const tile of tiles.slice().sort((a, b) => a.liquid - b.liquid)) {
      if (waterMask.size >= budget) break;
      if (!waterMask.has(tile.id)) waterMask.set(tile.id, basinTypes[tile.basin]);
    }
    const land = tiles.filter(tile => !waterMask.has(tile.id)).sort((a, b) => b.high - a.high);
    const mountain = new Set(land.slice(0, Math.round(land.length * mountainRatio)).map(tile => tile.id));
    const cells = tiles.map(({id, woods}) => waterMask.has(id) ? 'agua' :
      mountain.has(id) ? 'montana' : woods > 0.55 ? 'bosque' : 'tierra');
    return {cells, waterMask};
  }

  function generate(options = {}) {
    const {seed = 1, width = 480, height = 360, waterRatio = 0.26, mountainRatio = 0.18,
      majorCities = 3, dangerBase = 1, draft, fishCatalog} = options;
    if (!Number.isSafeInteger(seed) || !Number.isInteger(majorCities) || majorCities < 1 || majorCities > 12) {
      throw new RangeError('Usa una semilla entera y entre 1 y 12 ciudades principales.');
    }
    if (![width, height].every(n => Number.isFinite(n) && n >= 1 && n <= 1e6) ||
        ![waterRatio, mountainRatio].every(n => Number.isFinite(n) && n >= 0 && n <= 1) ||
        !Number.isFinite(dangerBase) || dangerBase < 0 || dangerBase > 5) {
      throw new RangeError('Dimensiones, proporciones o peligro base fuera de rango.');
    }
    const rng = randomFrom(seed);
    const cols = draft?.cols ?? Math.max(24, Math.round(48 * width / Math.max(width, height)));
    const rows = draft?.rows ?? Math.max(24, Math.round(48 * height / Math.max(width, height)));
    if (![cols, rows].every(n => Number.isInteger(n) && n >= 2 && n <= 64)) {
      throw new RangeError('El borrador debe tener entre 2 y 64 celdas por eje.');
    }
    const relief = draft ? {cells: draft.cells, waterMask: new Map()} : makeRelief(cols, rows, waterRatio, mountainRatio, rng);
    const {cells, waterMask} = relief;
    if (!Array.isArray(cells) || cells.length !== cols * rows || Array.from(cells).some(cell => !TYPES.has(cell))) {
      throw new TypeError('El borrador tiene celdas desconocidas o dimensiones incoherentes.');
    }
    const indexes = cells.map((_, id) => id);
    const land = indexes.filter(id => cells[id] !== 'agua');
    const pins = draft?.majorNodes ?? [];
    if (!Array.isArray(pins)) throw new TypeError('majorNodes debe ser una lista de marcadores.');
    if (!land.length) throw new RangeError('El borrador necesita tierra para colocar asentamientos.');
    const dx = width / cols, dy = height / rows;
    const xy = id => ({x: round((id % cols + 0.5) * dx), y: round((Math.floor(id / cols) + 0.5) * dy)});
    const border = id => id % cols === 0 || id % cols === cols - 1 || id < cols || id >= cols * (rows - 1);
    const adjacent = id => {
      const result = [];
      if (id % cols > 0) result.push(id - 1);
      if (id % cols < cols - 1) result.push(id + 1);
      if (id >= cols) result.push(id - cols);
      if (id < cols * (rows - 1)) result.push(id + cols);
      return result;
    };
    const km = (a, b) => Math.hypot((a % cols - b % cols) * dx, (Math.floor(a / cols) - Math.floor(b / cols)) * dy);
    const biomes = {tierra: 'llanura', bosque: 'bosque', montana: 'montana', agua: 'costa'};
    const suffix = mapSuffix([width, height, cols, rows, cells, majorCities, dangerBase,
      options.majorCities !== undefined, pins.map(p => p && [p.type, p.x, p.y, p.name, p.id])]);
    const world = {
      meta: {id: 'generate-' + seed + '-' + suffix, name: 'Mundo ' + seed, mode: 'generate', version: 1, seed, width, height, kmPerUnit: 1},
      terrain: {mountains: [], forests: [], biomes: [], passes: []},
      nodes: [], edges: [], waterEcosystems: [], factions: [], dangerZones: [], economyProfiles: {}
    };
    const center = ids => {
      const x = ids.reduce((sum, id) => sum + id % cols, 0) / ids.length;
      const y = ids.reduce((sum, id) => sum + Math.floor(id / cols), 0) / ids.length;
      return ids.reduce((best, id) => {
        const score = n => Math.hypot(n % cols - x, Math.floor(n / cols) - y);
        return score(id) < score(best) ? id : best;
      });
    };
    for (const group of components(land, adjacent, id => cells[id])) {
      const id = center(group.ids), layer = group.type === 'montana' ? 'mountains' :
        group.type === 'bosque' ? 'forests' : 'biomes';
      world.terrain[layer].push({id: 'relieve-' + id, name: biomes[group.type], ...xy(id),
        biome: biomes[group.type], ...(group.type === 'montana' && {altitudeM: 900 + Math.floor(rng() * 1600)})});
    }

    const waterByCell = new Map();
    const seaCells = new Set();
    const seaDepth = new Map();
    function dimensions(ids) {
      const x = ids.map(id => id % cols), y = ids.map(id => Math.floor(id / cols));
      return [1 + Math.max(...x) - Math.min(...x), 1 + Math.max(...y) - Math.min(...y)];
    }
    const groups = components(indexes.filter(id => cells[id] === 'agua'), adjacent,
      id => cells[id] === 'agua' ? waterMask.get(id) || 'agua' : 'tierra-seca');
    for (const {type, ids} of groups) {
      if (type !== 'mar' && type !== 'agua') continue;
      const [a, b] = dimensions(ids);
      // Un corredor de agua angosto que sale del recorte sigue siendo un río.
      if (type !== 'mar' && (!ids.some(border) || Math.max(a, b) >= 4 * Math.min(a, b))) continue;
      for (const id of ids) seaCells.add(id);
    }
    const shore = Array.from(seaCells).filter(id => adjacent(id).some(n => cells[n] !== 'agua'));
    for (const id of shore) seaDepth.set(id, 0);
    for (const id of shore) for (const next of adjacent(id)) {
      if (!seaCells.has(next) || seaDepth.has(next)) continue;
      seaDepth.set(next, seaDepth.get(id) + 1);
      shore.push(next);
    }
    function addWater(type, ids) {
      if (!ids.length) return;
      const mid = center(ids), name = type.replace('_', ' '), id = 'agua-' + mid;
      const fishIds = fishCatalog ? Object.keys(fishCatalog).filter(key => fishCatalog[key]?.ecosystem === type).sort()
        : FISH[type] || [];
      world.waterEcosystems.push({id, name: name[0].toUpperCase() + name.slice(1) + ' ' + (world.waterEcosystems.length + 1),
        type, fishIds: [...fishIds], navigable: ['rio', 'lago', 'costa', 'mar_profundo'].includes(type),
        geometry: {type: 'point', ...xy(mid)}});
      ids.forEach(cell => waterByCell.set(cell, {id, type}));
    }
    for (const {type, ids} of groups) {
      if (seaCells.has(ids[0])) {
        addWater('costa', ids.filter(id => (seaDepth.get(id) ?? Infinity) < 3));
        addWater('mar_profundo', ids.filter(id => (seaDepth.get(id) ?? Infinity) >= 3));
      } else if (type !== 'agua') {
        addWater(type, ids);
      } else {
        const [a, b] = dimensions(ids);
        addWater(Math.max(a, b) >= 4 * Math.min(a, b) ? 'rio' : ids.length <= 8 ? 'estanque' : 'lago', ids);
      }
    }

    const waterNear = new Float64Array(cells.length).fill(Infinity);
    const nearestWater = new Map();
    for (const cell of land) for (const [waterCell, water] of waterByCell) {
      const distance = km(cell, waterCell);
      if (distance >= waterNear[cell]) continue;
      waterNear[cell] = distance;
      nearestWater.set(cell, water);
    }
    const byCell = new Map(), idSet = new Set(), cities = [];
    const nameFor = {ciudad: 'Ciudad', pueblo: 'Pueblo', villa: 'Villa', posta: 'Posta', puerto: 'Puerto', fortaleza: 'Fortaleza'};
    function place(type, cell, factionId, name, suppliedId) {
      if (byCell.has(cell)) throw new RangeError('Dos nodos ocupan la misma celda del borrador.');
      const id = suppliedId ?? type + '-' + cell;
      if (typeof id !== 'string' || !id.trim() || idSet.has(id)) throw new RangeError('ID de nodo vacío o repetido.');
      const water = nearestWater.get(cell);
      const node = {id, name: name?.trim() || nameFor[type] + ' ' + (world.nodes.length + 1),
        type, ...xy(cell), biome: biomes[cells[cell]], variantSeed: Math.floor(rng() * 4294967296),
        waterIds: water ? [water.id] : []};
      // Reutilizar la semilla del lugar sin alterar la secuencia de colocación.
      const latitude = Math.floor(cell / cols) / Math.max(1, rows - 1);
      node.elevation = type === 'puerto' ? 3 : cells[cell] === 'montana'
        ? 900 + node.variantSeed % 1600 : 20 + node.variantSeed % 480;
      node.climate = node.elevation >= 1500 || latitude < 0.2 ? 'frio' :
        latitude < 0.7 ? 'templado' : cells[cell] === 'tierra' && type !== 'puerto' && waterNear[cell] > 2 * Math.max(dx, dy) ? 'arido' : 'calido';
      node.tributeRate = 0;
      if (factionId) node.factionId = factionId;
      const site = {node, cell, index: world.nodes.length};
      byCell.set(cell, site);
      idSet.add(id);
      world.nodes.push(node);
      return site;
    }

    const pinsByType = {ciudad: [], fortaleza: [], puerto: []};
    for (const pin of pins) {
      if (!pin || !MAJOR.has(pin.type) || !Number.isInteger(pin.x) || pin.x < 0 || pin.x >= cols ||
          !Number.isInteger(pin.y) || pin.y < 0 || pin.y >= rows || pin.name != null && typeof pin.name !== 'string') {
        throw new TypeError('Marcador principal inválido. Usa tipo, x e y de celda y un nombre opcional.');
      }
      const cell = pin.y * cols + pin.x;
      if (cells[cell] === 'agua') throw new RangeError('Mueve el marcador principal a una celda de tierra.');
      pinsByType[pin.type].push({...pin, cell});
    }

    function choose(score, fits = () => true) {
      let best = -1, bestScore = -Infinity;
      for (const id of land) {
        if (byCell.has(id) || !fits(id)) continue;
        const rank = score(id) + rng() * 0.01;
        if (rank > bestScore) { best = id; bestScore = rank; }
      }
      return best;
    }
    const pinned = new Set(pins.map(pin => pin.y * cols + pin.x));
    const available = cell => !pinned.has(cell);
    const factionFor = i => 'faccion-' + (i + 1);
    const radius = Math.hypot(width, height);
    const targetCities = options.majorCities === undefined && pinsByType.ciudad.length ? pinsByType.ciudad.length : Math.max(majorCities, pinsByType.ciudad.length);
    if (targetCities > 12) throw new RangeError('El borrador admite hasta 12 ciudades.');
    for (let i = 0; i < targetCities; i++) {
      const pin = pinsByType.ciudad[i];
      const cell = pin?.cell ?? choose(id =>
        (cities.length ? Math.min(...cities.map(city => km(city.cell, id))) : radius / 4)
        - (cells[id] === 'montana' ? radius * 0.5 : 0) - Math.min(radius, waterNear[id]) * 0.17, available);
      if (cell < 0) throw new RangeError('No hay sitio para las ciudades solicitadas.');
      const site = place('ciudad', cell, factionFor(i), pin?.name, pin?.id);
      cities.push(site);
      world.factions.push({id: factionFor(i), name: 'Dominio de ' + site.node.name,
        capitalId: site.node.id, relations: [], color: COLORS[i % COLORS.length]});
    }

    const nearest = (cell, sites) => sites.reduce((best, site) =>
      km(cell, site.cell) < km(cell, best.cell) ? site : best);
    const links = [];
    // Árbol de expansión de capitales. El resto de nodos se une a un padre.
    const joined = [cities[0]], pending = cities.slice(1);
    while (pending.length) {
      const child = pending.reduce((best, site) =>
        km(site.cell, nearest(site.cell, joined).cell) < km(best.cell, nearest(best.cell, joined).cell) ? site : best);
      links.push([nearest(child.cell, joined), child]);
      joined.push(child);
      pending.splice(pending.indexOf(child), 1);
    }
    const coastal = cell => adjacent(cell).some(id => seaCells.has(id));
    for (const type of ['fortaleza', 'puerto']) {
      const manual = pinsByType[type];
      const cell = manual.length ? -1 : choose(id => type === 'fortaleza'
        ? (cells[id] === 'montana' ? radius * 0.25 : 0) - km(id, nearest(id, cities).cell)
        : -km(id, nearest(id, cities).cell), id => available(id) && (type !== 'puerto' || coastal(id)));
      for (const pin of manual.length ? manual : cell < 0 ? [] : [{cell}]) {
        const city = nearest(pin.cell, cities);
        const site = place(type, pin.cell, city.node.factionId, pin.name, pin.id);
        links.push([city, site]);
      }
    }

    const settlementCell = (parent, village) => choose(cell => {
      const altitudePenalty = cells[cell] === 'montana' ? radius * 0.4 : 0;
      const separation = Math.min(...Array.from(byCell.keys(), other => km(other, cell)));
      return -km(parent.cell, cell) + Math.min(separation, 2 * Math.max(dx, dy)) * 0.65
        - altitudePenalty - Math.min(radius, waterNear[cell]) * (village ? 0.8 : 0.3)
        + (village && cells[cell] === 'bosque' ? Math.min(dx, dy) : 0);
    }, available);
    for (const city of cities) {
      const towns = 2 + Math.floor(rng() * 3);
      for (let i = 0; i < towns; i++) {
        const cell = settlementCell(city, false);
        if (cell < 0) throw new RangeError('Falta tierra para colocar los pueblos.');
        const town = place('pueblo', cell, city.node.factionId);
        Object.assign(town.node, {parentCityId: city.node.id, tributeRate: 0.10});
        links.push([city, town]);
        const villages = 2 + Math.floor(rng() * 4);
        for (let j = 0; j < villages; j++) {
          const villageCell = settlementCell(town, true);
          if (villageCell < 0) throw new RangeError('Falta tierra para colocar las villas.');
          const village = place('villa', villageCell, city.node.factionId);
          Object.assign(village.node, {parentCityId: city.node.id, tributeRate: 0.10});
          links.push([town, village]);
        }
      }
    }

    const oldPasses = new Set();
    const modeFor = (a, b) => {
      if (seaCells.has(a) || seaCells.has(b)) return 'maritima';
      return cells[a] === 'agua' || cells[b] === 'agua' ? 'fluvial' : 'terrestre';
    };
    const costFor = (a, b, mode) => {
      const speed = mode === 'maritima' ? 100 : mode === 'fluvial' ? 35 :
        cells[a] === 'montana' || cells[b] === 'montana' ? 18 :
        cells[a] === 'bosque' || cells[b] === 'bosque' ? 24 : 30;
      return km(a, b) / speed;
    };
    function connect(from, to, routeId) {
      const {prior} = shortest(from.cell, id => id === to.cell, id => adjacent(id).map(next => {
        const mode = modeFor(id, next);
        return [next, costFor(id, next, mode) * (mode === 'terrestre' ? 1 : 10)];
      }), cells.length);
      const path = [to.cell];
      for (let cell = to.cell; cell !== from.cell;) {
        cell = prior[cell];
        path.push(cell);
      }
      path.reverse();
      let origin = from, distance = 0, days = 0, mode = modeFor(path[0], path[1]);
      function finish(destination) {
        if (origin === destination || !days) return;
        world.edges.push({
          id: routeId + '-' + (world.edges.length + 1), routeId,
          from: origin.node.id, to: destination.node.id, type: mode,
          distanceKm: round(distance), travelDays: Math.max(0.000001, round(days)),
          risk: 0, bidirectional: true,
          // Las postas son vértices reales. Cada tramo marca su posta de llegada.
          waypoints: destination.node.type === 'posta' ? [destination.node.id] : []
        });
        origin = destination;
        distance = 0;
        days = 0;
      }

      for (let i = 1; i < path.length; i++) {
        const previous = path[i - 1], cell = path[i], next = path[i + 1];
        const legMode = modeFor(previous, cell);
        if (i > 1 && cells[previous] !== 'agua' && legMode !== mode) {
          const kind = legMode === 'maritima' || mode === 'maritima' ? 'puerto' : 'posta';
          finish(byCell.get(previous) || place(kind, previous, origin.node.factionId));
        }
        if (legMode === 'maritima' || !days) mode = legMode;
        distance += km(previous, cell);
        days += costFor(previous, cell, legMode);

        if (cells[cell] === 'montana' && cells[previous] !== 'montana' && !oldPasses.has(cell)) {
          oldPasses.add(cell);
          world.terrain.passes.push({id: 'paso-' + cell, name: 'Paso ' + oldPasses.size, ...xy(cell), biome: 'montana'});
        }
        if (cells[cell] === 'agua') continue;
        const nextMode = next === undefined ? mode : modeFor(cell, next);
        let stop = byCell.get(cell);
        if (!stop && (nextMode !== mode || days >= 1.5)) {
          const kind = nextMode === 'maritima' || mode === 'maritima' ? 'puerto' : 'posta';
          stop = place(kind, cell, from.node.factionId);
        }
        if (stop) finish(stop);
      }
    }
    links.forEach(([a, b], i) => connect(a, b, 'ruta-' + (i + 1)));

    const byId = new Map(Array.from(byCell.values(), site => [site.node.id, site]));
    const network = world.nodes.map(() => []);
    for (const edge of world.edges) {
      const a = byId.get(edge.from).index, b = byId.get(edge.to).index;
      network[a].push([b, edge.travelDays]);
      network[b].push([a, edge.travelDays]);
    }
    network.push(cities.map(city => [city.index, 0]));
    const {costs: cityDistance} = shortest(network.length - 1, () => false, id => network[id], network.length);
    const dangerAt = index => clamp(Math.floor(dangerBase + cityDistance[index] / 1.5), 0, 5);
    const profiles = {
      ciudad: [64, 54, 80, 76, ['metal_herramientas', 'bienes_comercio']],
      pueblo: [62, 66, 56, 65, ['bienes_comercio']],
      villa: [72, 76, 42, 36, ['comida', 'madera_combustible']],
      puerto: [68, 55, 50, 74, ['comida', 'bienes_comercio']],
      fortaleza: [55, 56, 68, 44, ['metal_herramientas']],
      posta: [45, 52, 34, 32, []]
    };
    const beasts = {llanura: ['lobo'], bosque: ['lobo', 'jabali'], montana: ['lobo', 'oso']};
    for (const [i, node] of world.nodes.entries()) {
      const [comida, madera_combustible, metal_herramientas, bienes_comercio, production] = profiles[node.type];
      const stock = {comida, madera_combustible, metal_herramientas, bienes_comercio};
      world.economyProfiles[node.id] = {stock, production: [...production], consumption: ['comida', 'madera_combustible'],
        imports: Object.keys(stock).filter(key => !production.includes(key)), exports: [...production],
        ...(node.type === 'ciudad' ? {blacksmithTier: 'city_swordsmith'} :
          ['villa', 'pueblo'].includes(node.type) ? {blacksmithTier: 'village_toolsmith'} : {})};
      node.economyProfileId = node.id;
      if (node.type === 'ciudad' || dangerAt(i) === 0) continue;
      world.dangerZones.push({id: 'peligro-' + node.id, name: 'Alrededores de ' + node.name, biome: node.biome,
        dangerLevel: dangerAt(i), creatureIds: [...beasts[node.biome]],
        geometry: {type: 'ellipse', x: node.x, y: node.y, rx: round(dx * 0.6), ry: round(dy * 0.6)}});
    }
    for (const edge of world.edges) {
      edge.risk = round(Math.max(dangerAt(byId.get(edge.from).index), dangerAt(byId.get(edge.to).index)) / 5);
    }
    for (let i = 1; i < world.factions.length; i++) {
      const a = world.factions[i - 1], b = world.factions[i];
      a.relations.push({factionId: b.id, status: 'neutral'});
      b.relations.push({factionId: a.id, status: 'neutral'});
    }
    return world;
  }

  function buildProceduralRelief({seed, cols, rows, widthM, heightM} = {}) {
    if (!Number.isSafeInteger(seed)) throw new RangeError('La semilla debe ser un entero seguro.');
    if (![cols, rows].every(n => Number.isInteger(n) && n >= 24 && n <= 128)) {
      throw new RangeError('El relieve requiere entre 24 y 128 celdas por eje.');
    }
    if (![widthM, heightM].every(n => Number.isFinite(n) && n > 0 && n <= 1e9)) {
      throw new RangeError('Cada dimensión debe estar en (0, 10⁹] metros.');
    }

    function validateStep(step, count) {
      if (!Number.isFinite(step) || step <= 0 || step / 2 === 0) {
        throw new RangeError('El espaciado y su mitad deben ser positivos y finitos.');
      }
      let previous = 0;
      for (let i = 0; i < count; i++) {
        const center = (i + 0.5) * step;
        if (center <= previous) throw new RangeError('Los centros físicos deben ser distintos.');
        previous = center;
      }
    }

    const stepXM = widthM / cols, stepZM = heightM / rows;
    validateStep(stepXM, cols);
    validateStep(stepZM, rows);

    function mix(n) {
      n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
      n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
      return (n ^ (n >>> 16)) >>> 0;
    }

    const base = mix(seed ^ mix(Math.floor(seed / 4294967296)));
    const warpU = mix(base ^ 1), warpV = mix(base ^ 2);
    const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a, b, t) => a + (b - a) * t;

    function lattice(x, y, channel) {
      const hash = mix(channel ^ Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77));
      return hash / 2147483648 - 1;
    }

    function noise(x, y, channel) {
      const i = Math.floor(x), j = Math.floor(y);
      const tx = fade(x - i), ty = fade(y - j);
      const top = lerp(lattice(i, j, channel), lattice(i + 1, j, channel), tx);
      const bottom = lerp(lattice(i, j + 1, channel), lattice(i + 1, j + 1, channel), tx);
      return lerp(top, bottom, ty);
    }

    function fbm(u, v, channel) {
      let sum = 0;
      for (let frequency = 1; frequency <= 16; frequency *= 2) {
        sum += noise(u * frequency, v * frequency, channel) / frequency;
      }
      return sum / 1.9375;
    }

    function elevationAt(u, v) {
      const d = Math.min(u, v, 1 - u, 1 - v);
      const seabedM = -1200;
      if (d <= 0.035) return seabedM;
      const x = u + 0.17 * fbm(2 * u, 2 * v, warpU);
      const y = v + 0.17 * fbm(2 * u, 2 * v, warpV);
      const continent = 0.38 - Math.hypot(x - 0.5, y - 0.5);
      // Desplaza la octava base para que el centro no coincida siempre con el
      // promedio de cuatro vértices. El desplazamiento conserva las frecuencias.
      const reliefM = 6000 * (continent + 0.45 * fbm(x + 0.5, y + 0.5, base));
      return lerp(seabedM, reliefM, fade(clamp((d - 0.035) / 0.145, 0, 1)));
    }

    const size = cols * rows;
    const elevations = new Float64Array(size);
    const seaMask = new Uint8Array(size), coastMask = new Uint8Array(size);
    const belowSeaEnclosed = new Uint8Array(size);
    const queue = new Uint32Array(size);
    let seaCount = 0, coastCount = 0, belowSeaEnclosedCount = 0;

    function visit(id) {
      if (seaMask[id]) return;
      if (elevations[id] <= 0) {
        seaMask[id] = 1;
        queue[seaCount++] = id;
      } else if (!coastMask[id]) {
        coastMask[id] = 1;
        coastCount++;
      }
    }

    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const id = j * cols + i;
        elevations[id] = elevationAt((i + 0.5) / cols, (j + 0.5) / rows);
        // Todos los centros del borde caen dentro de la franja oceánica.
        if (i === 0 || j === 0 || i === cols - 1 || j === rows - 1) visit(id);
      }
    }
    for (let head = 0; head < seaCount; head++) {
      const id = queue[head];
      if (id % cols > 0) visit(id - 1);
      if (id % cols < cols - 1) visit(id + 1);
      if (id >= cols) visit(id - cols);
      if (id + cols < size) visit(id + cols);
    }
    for (let id = 0; id < size; id++) {
      if (elevations[id] <= 0 && !seaMask[id]) {
        belowSeaEnclosed[id] = 1;
        belowSeaEnclosedCount++;
      }
    }

    const landAboveSeaCount = size - seaCount - belowSeaEnclosedCount;
    return {
      seed, cols, rows, widthM, heightM, elevations, seaMask, coastMask, belowSeaEnclosed,
      metrics: {
        stepXM, stepZM,
        landAboveSeaCount, landAboveSeaRatio: landAboveSeaCount / size,
        seaCount, seaRatio: seaCount / size,
        coastCount, coastRatio: coastCount / size,
        belowSeaEnclosedCount, belowSeaEnclosedRatio: belowSeaEnclosedCount / size
      }
    };
  }

  return {generate, buildProceduralRelief};
});
