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

  return Object.freeze({resolveEdge});
});
