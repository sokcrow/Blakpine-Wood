/* Contrato de un tramo directo del mapa mundial, sin cargar escenas. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FHMundoTramo = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function resolveEdge(map, originId, destinationId, {canTraverse = () => true} = {}) {
    if (originId === destinationId) return null;
    const origin = map?.nodeById?.get(originId);
    const destination = map?.nodeById?.get(destinationId);
    if (!origin || !destination) return null;
    const step = map.edgesByNode.get(originId)?.find(({nodeId, edge}) =>
      nodeId === destinationId && canTraverse(origin, destination, edge));
    if (!step) return null;
    const {edge, travelDays} = step;
    const waypoints = [...(edge.waypoints || [])];
    if (originId !== edge.from) waypoints.reverse();
    return {edgeId: edge.id, from: originId, to: destinationId, travelDays,
      distanceKm: edge.distanceKm ?? null, type: edge.type, waypoints};
  }

  function buildRouteGeometry(edge, options = {}) {
    const id = value => typeof value === 'string' && value.trim().length > 0;
    if (!edge || !id(edge.edgeId) || !id(edge.from) || !id(edge.to) || edge.from === edge.to ||
        edge.type !== 'terrestre' || !Number.isFinite(edge.distanceKm) || edge.distanceKm <= 0) {
      throw new RangeError('Tramo terrestre o distancia inválidos');
    }
    if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('Opciones inválidas');
    const {metersPerKm = 6, min = 96, max = 180, width = 3, margin = 12, exteriorRelief} = options;
    if (![metersPerKm, min, max, width, margin].every(n => Number.isFinite(n) && n > 0) ||
        min > max || width > min || margin < width) throw new RangeError('Escala o dimensiones inválidas');
    const scaled = edge.distanceKm * metersPerKm;
    const visualMeters = Math.max(min, Math.min(max, scaled));
    const size = visualMeters + 2 * margin, {biome, origin} = exteriorRelief ?? {};
    if (!Number.isFinite(scaled) || !Number.isFinite(size)) throw new RangeError('Distancia visual inválida');
    if (exteriorRelief !== undefined && (!Number.isInteger(size) || size > 128 ||
        !['pradera', 'bosque', 'colinas', 'montana', 'montaña', 'costa', 'ribera', 'pantano'].includes(biome) ||
        !Array.isArray(origin) || origin.length !== 2 || !Number.isFinite(origin[0]) || !Number.isFinite(origin[1])))
      throw new RangeError('Sector exterior inválido: tamaño entero ≤ 128 m, origen finito y bioma válido');
    let seed = 2166136261;
    for (const char of edge.edgeId) seed = Math.imul(seed ^ char.codePointAt(0), 16777619) >>> 0;
    const canonical = [[0, -visualMeters / 2], [0, 0], [0, visualMeters / 2]];
    const forward = edge.from < edge.to;
    const centerline = (forward ? canonical : [...canonical].reverse()).map(p => [...p]);
    const yaw = Math.atan2(centerline[1][0] - centerline[0][0], centerline[1][1] - centerline[0][1]);
    const spot = at => ({at: [...at], yaw});
    const sign = (name, at) => [name, ...at, [...at]];
    return {
      edgeId: edge.edgeId, seed, distanceKm: edge.distanceKm, metersPerKm, visualMeters,
      land: {size, step: 1, wave: 0, ...(exteriorRelief !== undefined && {exteriorRelief: {biome, origin: origin.slice()}}), marks: [
        {kind: 'llano', x: 0, z: 0, w: width + 2, d: visualMeters + margin, yaw: 0, y: 0, soft: 2},
        {kind: 'camino', points: canonical, w: width}
      ]},
      centerline,
      streets: {points: canonical.map(p => [...p]), links: [[0, 1], [1, 2]]},
      spawn: [...centerline[0]],
      spots: {entry: spot(centerline[0]), exit: spot(centerline[centerline.length - 1])},
      signs: [sign('Inicio del camino', centerline[0]), sign('Fin del camino', centerline[centerline.length - 1])]
    };
  }

  function buildRoutePlaceSpec(resolvedEdge, options = {}) {
    const geometry = buildRouteGeometry(resolvedEdge, options);
    const {edgeId, seed, distanceKm, metersPerKm, visualMeters, land, centerline,
      spawn, spots, signs, streets} = geometry;
    const {from, to, type, travelDays} = resolvedEdge;
    const localName = value => {
      const name = typeof value === 'string' ? value.trim() : '';
      const words = name.split(/[^\p{L}\p{N}_:-]+/u);
      return [edgeId, from, to].some(id => name === id || words.includes(id)) ? '' : name;
    };
    const fromName = localName(options.fromName);
    const toName = localName(options.toName);
    if (fromName) signs[0][0] = fromName;
    if (toName) signs[1][0] = toName;

    return {
      id: 'tramo:' + edgeId,
      name: localName(options.name) || (toName ? 'Camino a ' + toName : 'Camino'),
      route: {edgeId, from, to, type, travelDays, distanceKm, metersPerKm, visualMeters, centerline},
      seed, spawn, yaw: spots.entry.yaw,
      land: {...land, seed},
      spots, signs, streets,
      things: [], people: [], tasks: []
    };
  }

  return Object.freeze({resolveEdge, buildRouteGeometry, buildRoutePlaceSpec});
});
