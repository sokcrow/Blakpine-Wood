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
  const nodePrefix = "campo-nodo-v2/" + calibrationId + "/";
  const pointPrefix = "campo-punto-v1/" + calibrationId + "/";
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

  function validateTerrain(sampler, start, end, hits) {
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
        if (hits && exit > enter) hits.push({ enter, exit, cell });
      }
    }
  }

  function biomeIds(cells) {
    const ids = new Set();
    for (const { biome } of cells) {
      check(Number.isInteger(biome) && biome >= 0 && biome <= 10, "bioma");
      ids.add(biome);
    }
    return Object.freeze([...ids].sort((a, b) => a - b));
  }

  function summarize(sampler, start, end) {
    // Un mismo sentido de cálculo evita diferencias de redondeo en la vuelta.
    const reverse = start.x > end.x || (start.x === end.x && start.z > end.z);
    const hits = [];
    validateTerrain(sampler, reverse ? end : start, reverse ? start : end, hits);
    const lengthMeters = Math.hypot(end.x - start.x, end.z - start.z);
    const cuts = [...new Set(hits.flatMap(hit => [hit.enter, hit.exit]))].sort((a, b) => a - b);
    const segments = [];
    let forestFraction = 0;
    for (let i = 1; i < cuts.length; i++) {
      const from = cuts[i - 1], to = cuts[i];
      const cells = hits.filter(hit => hit.enter <= from && hit.exit >= to).map(hit => hit.cell);
      check(cells.length && cells.every(cell => typeof cell.forest === "boolean"), "bosque");
      const forest = cells.some(cell => cell.forest);
      if (forest) forestFraction += to - from;
      segments.push(Object.freeze({
        lengthMeters: (to - from) * lengthMeters, biomeIds: biomeIds(cells), forest
      }));
    }

    // Pendiente regional absoluta entre extremos, solo con cotas inequívocas.
    const first = hits.filter(hit => hit.enter === 0);
    const last = hits.filter(hit => hit.exit === 1);
    let regionalGrade = null;
    if (first.length === 1 && last.length === 1 && first[0] !== last[0]) {
      const a = first[0].cell.elevationMeters, b = last[0].cell.elevationMeters;
      if (Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b >= 0) {
        regionalGrade = Math.abs(b - a) / lengthMeters;
      }
    }
    if (reverse) segments.reverse();
    return Object.freeze({
      lengthMeters, segments: Object.freeze(segments), biomeIds: biomeIds(hits.map(hit => hit.cell)),
      forestFraction, regionalGrade
    });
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

    function prepare({ position, fromNodeId = null, q, r, toNodeId = null, metricPoint = null }) {
      const start = { x: position?.x, z: position?.z };
      bounds(start);
      checkNode(fromNodeId, start);
      const current = hex.metricToAxial(start.x, start.z);
      const distance = hex.hexDistance(current, { q, r });
      const targetedPoint=metricPoint!==null;
      check(!targetedPoint||(toNodeId===null&&Object.keys(metricPoint).sort().join(",")==="x,z"&&Number.isFinite(metricPoint.x)&&Number.isFinite(metricPoint.z)), "punto métrico");
      check(distance === 1 || (distance === 0 && (toNodeId !== null||targetedPoint)), "hexágono no vecino");
      const end = targetedPoint ? {x:metricPoint.x,z:metricPoint.z} : toNodeId === null ? hex.axialToMetric(q, r) : nodePosition(toNodeId);
      bounds(end);
      if (toNodeId !== null||targetedPoint) {
        const target = hex.metricToAxial(end.x, end.z);
        check(target.q === q && target.r === r, "hexágono del nodo");
        check(start.x !== end.x || start.z !== end.z, "distancia nula");
      }
      validateTerrain(sampler, start, end);

      const values = [start.x, start.z, fromNodeId, q, r, toNodeId];
      if (toNodeId !== null||targetedPoint) values.push(end.x, end.z);
      const id = (targetedPoint?pointPrefix:toNodeId === null ? prefix : nodePrefix) + JSON.stringify(values);
      return { version: 1, id, calibrationId, fromNodeId, toNodeId,
        polyline: [start, end], checkpoints: [] };
    }

    // La precarga es externa. Restaurar vuelve a verificar todo el tramo en caché.
    function routeById(id) {
      check(typeof id === "string", "identificador");
      const targeted = id.startsWith(nodePrefix),pointed=id.startsWith(pointPrefix);
      check(targeted || pointed || id.startsWith(prefix), "identificador");
      const values = JSON.parse(id.slice(pointed?pointPrefix.length:targeted ? nodePrefix.length : prefix.length));
      check(Array.isArray(values) && values.length === (targeted||pointed ? 8 : 6) &&
        (values[5] !== null) === targeted, "identificador");
      const [x, z, fromNodeId, q, r, toNodeId,endX,endZ] = values;
      // prepare recalcula el extremo real y la comparación canónica exige ambas coordenadas exactas.
      const route = prepare({ position: { x, z }, fromNodeId, q, r, toNodeId,...(pointed?{metricPoint:{x:endX,z:endZ}}:{}) });
      check(route.id === id, "identificador no canónico");
      return route;
    }

    function terrainSummary(routeId) {
      const [start, end] = routeById(routeId).polyline;
      return summarize(sampler, start, end);
    }

    function terrainCost(routeId) {
      const summary = terrainSummary(routeId);
      check(summary.segments.length > 0, "terreno sin datos");
      const segments = summary.segments.map(({ lengthMeters, forest, biomeIds }) => {
        const coefficient = forest === true || biomeIds.includes(9) ? 2 : 1;
        return Object.freeze({ lengthMeters, coefficient, effectiveMeters: lengthMeters * coefficient });
      });
      // Sumar de menor a mayor conserva el mismo redondeo en ambos sentidos.
      const effectiveMeters = segments.map(segment => segment.effectiveMeters)
        .sort((a, b) => a - b).reduce((sum, meters) => sum + meters, 0);
      return Object.freeze({
        policyId: "eirden-terrain-cost-v1", lengthMeters: summary.lengthMeters,
        segments: Object.freeze(segments), effectiveMeters
      });
    }

    return Object.freeze({ calibrationId, nodePosition, prepare, routeById, terrainSummary, terrainCost });
  }

  return Object.freeze({ create });
});
