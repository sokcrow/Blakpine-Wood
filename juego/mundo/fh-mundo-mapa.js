/* Contrato del mapa mundial e índices de viaje. Sin dependencias del juego. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./data/world_map.schema.json'));
  } else {
    root.FHMundoMapa = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (defaultSchema) {
  'use strict';

  const matches = {
    object: value => value !== null && typeof value === 'object' && !Array.isArray(value),
    array: Array.isArray,
    string: value => typeof value === 'string',
    number: Number.isFinite,
    integer: Number.isSafeInteger,
    boolean: value => typeof value === 'boolean'
  };

  // Aplica el subconjunto de JSON Schema utilizado por world_map.schema.json.
  function check(value, rule, schema, path) {
    const fail = message => { throw new TypeError(path + ' — ' + message); };
    if (rule.$ref) rule = schema.$defs[rule.$ref.slice('#/$defs/'.length)];
    if (!matches[rule.type](value)) fail('se esperaba ' + rule.type);
    if (rule.enum && !rule.enum.includes(value)) fail('valor fuera del catálogo');
    if (rule.minLength !== undefined && value.trim().length < rule.minLength) fail('cadena vacía');
    if (rule.minimum !== undefined && value < rule.minimum) fail('valor inferior al mínimo');
    if (rule.maximum !== undefined && value > rule.maximum) fail('valor superior al máximo');
    if (rule.exclusiveMinimum !== undefined && value <= rule.exclusiveMinimum) fail('debe superar el mínimo');
    if (rule.type === 'array') value.forEach((item, i) => check(item, rule.items, schema, path + '[' + i + ']'));
    if (rule.type !== 'object') return;
    for (const key of rule.required || []) if (!Object.hasOwn(value, key)) fail('falta ' + key);
    for (const [key, item] of Object.entries(value)) {
      const property = Object.hasOwn(rule.properties || {}, key) ? rule.properties[key] : rule.additionalProperties;
      if (property === false) fail('campo desconocido ' + key);
      if (property) check(item, property, schema, path + '.' + key);
    }
  }

  function index(rows, label) {
    const entries = new Map();
    for (const row of rows) {
      if (entries.has(row.id)) throw new TypeError(label + ' — ID duplicado ' + row.id);
      entries.set(row.id, row);
    }
    return entries;
  }

  // Los mapas anteriores sólo indican el bioma. No alterar el JSON del llamador.
  function geography(node) {
    const biome = (node.biome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const mountain = /montan|alpino|cordillera|mountain/.test(biome);
    const elevation = node.elevation ?? (mountain ? 1600 : 0);
    const climate = node.climate ?? (
      /arid|desiert|desert|seco/.test(biome) ? 'arido' :
      /frio|nieve|taiga|tundra|polar|snow/.test(biome) ? 'frio' :
      /tropic|calid|selva|sabana|calor/.test(biome) ? 'calido' :
      elevation >= 1500 ? 'frio' : 'templado');
    return {elevation, climate};
  }

  function build(world, schema = defaultSchema) {
    if (!schema) throw new TypeError('Pasa el esquema a build() o utiliza load().');
    check(world, schema, schema, 'world_map');
    world = {...world, nodes: world.nodes.map(node => ({...node, ...geography(node)}))};
    const nodeById = index(world.nodes, 'nodes');
    const edgeById = index(world.edges, 'edges');
    const waterById = index(world.waterEcosystems, 'waterEcosystems');
    const factionById = index(world.factions, 'factions');
    index(world.dangerZones, 'dangerZones');
    const profiles = new Map(Object.entries(world.economyProfiles));
    const edgesByNode = new Map(world.nodes.map(node => [node.id, []]));
    function reference(entries, key, owner) {
      if (key !== undefined && !entries.has(key)) throw new TypeError(owner + ' — referencia inexistente ' + key);
    }
    for (const node of world.nodes) {
      reference(factionById, node.factionId, node.id);
      reference(profiles, node.economyProfileId, node.id);
      for (const water of node.waterIds || []) reference(waterById, water, node.id);
    }
    for (const faction of world.factions) {
      reference(nodeById, faction.capitalId, faction.id);
      for (const relation of faction.relations) reference(factionById, relation.factionId, faction.id);
    }
    for (const [id, profile] of profiles) {
      for (const trade of profile.trade || []) reference(factionById, trade.partnerFactionId, id);
    }
    for (const edge of edgeById.values()) {
      reference(nodeById, edge.from, edge.id);
      reference(nodeById, edge.to, edge.id);
      for (const stop of edge.waypoints || []) reference(nodeById, stop, edge.id);
      edgesByNode.get(edge.from).push({nodeId: edge.to, edge, travelDays: edge.travelDays});
      if (edge.bidirectional !== false && edge.to !== edge.from) {
        edgesByNode.get(edge.to).push({nodeId: edge.from, edge, travelDays: edge.returnTravelDays ?? edge.travelDays});
      }
    }

    const neighbors = id => (edgesByNode.get(id) || []).slice();
    function travelDays(from, to) {
      if (!nodeById.has(from) || !nodeById.has(to)) return null;
      const distances = new Map([[from, 0]]), pending = new Set([from]);
      while (pending.size) {
        let nearest, best = Infinity;
        for (const id of pending) {
          if (distances.get(id) < best) { nearest = id; best = distances.get(id); }
        }
        if (nearest === to) return best;
        pending.delete(nearest);
        for (const next of edgesByNode.get(nearest)) {
          const candidate = best + next.travelDays;
          if (candidate >= (distances.get(next.nodeId) ?? Infinity)) continue;
          distances.set(next.nodeId, candidate);
          pending.add(next.nodeId);
        }
      }
      return null;
    }

    const cities = world.nodes.filter(n => n.type === 'ciudad');
    for (const node of world.nodes) {
      const dependent = node.type === 'villa' || node.type === 'pueblo';
      if (node.parentCityId !== undefined) {
        const city = nodeById.get(node.parentCityId);
        if (!city || city.type !== 'ciudad' || city === node ||
            (city.factionId && node.factionId && city.factionId !== node.factionId)) {
          throw new TypeError(node.id + ' — ciudad de dependencia inválida');
        }
      } else if (dependent && node.factionId) {
        let best = Infinity;
        for (const city of cities) {
          if (city.factionId !== node.factionId) continue;
          const distance = (city.x - node.x) ** 2 + (city.y - node.y) ** 2;
          if (distance < best) {
            best = distance;
            node.parentCityId = city.id;
          }
        }
      }
      node.tributeRate ??= dependent && node.parentCityId ? 0.10 : 0;
    }
    return {world, nodeById, edgesByNode, waterById, factionById, neighbors, travelDays};
  }

  async function load(source, {schema = defaultSchema, schemaUrl, fetcher = globalThis.fetch} = {}) {
    async function read(url) {
      const response = await fetcher(url);
      if (!response.ok) throw new Error(String(url) + ' — HTTP ' + response.status);
      return response.json();
    }
    const [world, contract] = await Promise.all([
      typeof source === 'string' || source instanceof URL ? read(source) : source,
      schema || read(schemaUrl || new URL('./data/world_map.schema.json', document.baseURI))
    ]);
    return build(world, contract);
  }

  return Object.freeze({build, load, geography});
});
