(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else if (typeof define === "function" && define.amd) {
    define([], factory);
  } else {
    root.FHMundoHexProveedor = factory();
  }
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const calibrationId = "eirden21-scale4687.5-v2";
  const prefix = "campo-v1/" + calibrationId + "/";
  const sourceHash = "9e7cb3e05c39d3dd98326c3c32fc83baca57516a6b398c2a8c7c6e487d17a969";
  const scale = 4687.5;
  const originX = 80, originY = 72;
  const lastX = 1535, lastY = 1023;

  function check(condition, field) {
    if (!condition) throw new RangeError("Tramo de campo inválido: " + field);
  }

  function bounds({ x, z }) {
    check(Number.isFinite(x) && Number.isFinite(z) &&
      x >= -originX * scale && x <= (lastX - originX) * scale &&
      z >= -originY * scale && z <= (lastY - originY) * scale, "fuera del atlas");
  }

  // Intervalo del parámetro t en que el segmento toca la franja de una celda.
  // Los bordes son cerrados para incluir ambos lados y las cuatro celdas en vértices.
  function interval(start, delta, center) {
    const offset = center - start;
    if (delta === 0) return Math.abs(offset) <= scale / 2 ? [0, 1] : null;
    const a = (offset - scale / 2) / delta;
    const b = (offset + scale / 2) / delta;
    return [Math.min(a, b), Math.max(a, b)];
  }

  function validateTerrain(sampler, start, end) {
    // Un único vecino limita la caja a unas pocas celdas. Supercover por
    // intersección de intervalos en metros, sin redondear los extremos.
    const minX = originX + Math.floor(Math.min(start.x, end.x) / scale) - 1;
    const maxX = originX + Math.ceil(Math.max(start.x, end.x) / scale) + 1;
    const minY = originY + Math.floor(Math.min(start.z, end.z) / scale) - 1;
    const maxY = originY + Math.ceil(Math.max(start.z, end.z) / scale) + 1;
    for (let x = minX; x <= maxX; x++) {
      const tx = interval(start.x, end.x - start.x, (x - originX) * scale);
      if (!tx) continue;
      for (let y = minY; y <= maxY; y++) {
        const ty = interval(start.z, end.z - start.z, (y - originY) * scale);
        if (!ty) continue;
        const enter = Math.max(0, tx[0], ty[0]);
        const exit = Math.min(1, tx[1], ty[1]);
        if (enter > exit + 8 * Number.EPSILON) continue;
        check(x >= 0 && x <= lastX && y >= 0 && y <= lastY, "celda fuera del atlas");
        const cell = sampler.getCellAtAtlas(x, y);
        check(cell?.land === true && cell.lake === 0, "agua o terreno sin cargar");
      }
    }
  }

  function create({ hex, calibration, map, sampler }) {
    const meta = map?.world?.meta;
    check(calibration?.version === 1 && calibration.worldId === "eirden" &&
      calibration.atlasVersion === "1" && calibration.calibrationId === calibrationId &&
      calibration.metersPerAtlasUnit === scale && calibration.orientation === 0 &&
      calibration.origin?.x === originX && calibration.origin?.y === originY &&
      calibration.centerSpacingMeters === 4828.032 && hex?.CENTER_DISTANCE_M === 4828.032 &&
      calibration.source?.sha256 === sourceHash, "calibración");
    check(meta?.id === "eirden" && meta.mode === "eirden" && meta.version === 1 &&
      typeof map.nodeById?.get === "function", "mapa");
    check(typeof sampler?.getCellAtAtlas === "function", "sampler");
    const projection = hex.calibrate(calibration);

    function nodePosition(id) {
      const node = map.nodeById.get(id);
      check(typeof id === "string" && id.trim() && node?.id === id, "nodo");
      const { x, z } = hex.projectAtlas(projection, {
        worldId: projection.worldId, atlasVersion: projection.atlasVersion, x: node.x, y: node.y
      });
      bounds({ x, z });
      return { x, z };
    }

    function checkNode(id, point) {
      if (id === null) return;
      const node = nodePosition(id);
      check(node.x === point.x && node.z === point.z, "posición del nodo");
    }

    function prepare({ position, fromNodeId = null, q, r, toNodeId = null }) {
      const start = { x: position?.x, z: position?.z };
      bounds(start);
      checkNode(fromNodeId, start);
      const current = hex.metricToAxial(start.x, start.z);
      check(hex.hexDistance(current, { q, r }) === 1, "hexágono no vecino");
      const end = hex.axialToMetric(q, r);
      bounds(end);
      checkNode(toNodeId, end);
      validateTerrain(sampler, start, end);

      // JSON conserva la precisión de Number. El centro queda fijado por q,r y la calibración.
      const id = prefix + JSON.stringify([start.x, start.z, fromNodeId, q, r, toNodeId]);
      return { version: 1, id, calibrationId, fromNodeId, toNodeId,
        polyline: [start, end], checkpoints: [] };
    }

    // La precarga es externa. Restaurar vuelve a verificar todo el tramo en caché.
    function routeById(id) {
      check(typeof id === "string" && id.startsWith(prefix), "identificador");
      const values = JSON.parse(id.slice(prefix.length));
      check(Array.isArray(values) && values.length === 6, "identificador");
      const [x, z, fromNodeId, q, r, toNodeId] = values;
      const route = prepare({ position: { x, z }, fromNodeId, q, r, toNodeId });
      check(route.id === id, "identificador no canónico");
      return route;
    }

    return Object.freeze({ calibrationId, nodePosition, prepare, routeById });
  }

  return Object.freeze({ create });
});
