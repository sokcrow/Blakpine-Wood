(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else if (typeof define === "function" && define.amd) {
    define([], factory);
  } else {
    root.FHMundoHex = factory();
  }
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  // Punta arriba. Los identificadores axiales son enteros. Los centros usan metros.
  const CENTER_DISTANCE_MILES = 3;
  const CENTER_DISTANCE_M = 4828.032;
  const RADIUS_M = CENTER_DISTANCE_M / Math.sqrt(3);
  const AREA_M2 = Math.sqrt(3) / 2 * CENTER_DISTANCE_M ** 2;
  const ROW_STEP_M = Math.sqrt(3) / 2 * CENTER_DISTANCE_M;
  const AXIAL_LIMIT = 1_000_000;
  const DIRECTIONS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];

  function finite(value) {
    if (!Number.isFinite(value)) throw new TypeError("Se requiere un número finito");
    return value === 0 ? 0 : value;
  }

  function axial(q, r) {
    if (!Number.isInteger(q) || !Number.isInteger(r) ||
        Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) > AXIAL_LIMIT) {
      throw new RangeError("Se requieren enteros con |q|, |r| y |q+r| <= 1000000");
    }
    return { q: q || 0, r: r || 0 };
  }

  function axialToMetric(q, r) {
    axial(q, r);
    return { x: finite(CENTER_DISTANCE_M * (q + r / 2)), z: finite(ROW_STEP_M * r) };
  }

  function metricToAxial(x, z) {
    const r = finite(z) / ROW_STEP_M;
    const q = finite(x) / CENTER_DISTANCE_M - r / 2;
    const s = -q - r;
    // Math.round desempata hacia +infinito. Para restaurar q+r+s=0 se
    // corrige el mayor error absoluto, con prioridad q, r, s en empates.
    const qi = Math.round(q);
    const ri = Math.round(r);
    const si = Math.round(s);
    const dq = Math.abs(qi - q);
    const dr = Math.abs(ri - r);
    const ds = Math.abs(si - s);
    if (dq >= dr && dq >= ds) return axial(-ri - si, ri);
    if (dr >= ds) return axial(qi, -qi - si);
    return axial(qi, ri);
  }

  function hexDistance(a, b) {
    axial(a.q, a.r);
    axial(b.q, b.r);
    const dq = a.q - b.q;
    const dr = a.r - b.r;
    const distance = Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
    if (!Number.isSafeInteger(distance)) throw new RangeError("Distancia fuera de rango");
    return distance;
  }

  // Devuelve los seis vecinos o lanza RangeError si alguno sale del dominio.
  function neighbors(q, r) {
    axial(q, r);
    return DIRECTIONS.map(([dq, dr]) => axial(q + dq, r + dr));
  }

  // Contrato v1. worldId y atlasVersion son cadenas no vacías, con coincidencia
  // exacta. origin es el punto del atlas que corresponde a (0,0) metros.
  // orientation se mide en radianes desde +x hacia +z para el eje +x del
  // atlas. Con ángulo cero, +y del atlas apunta a +z. Escala lineal uniforme.
  const CALIBRATION_VERSION = 1;
  const calibrations = new WeakSet();

  function calibrate(options) {
    if ("version" in options && options.version !== CALIBRATION_VERSION) {
      throw new RangeError("Versión de calibración incompatible");
    }
    const { worldId, atlasVersion, metersPerAtlasUnit, origin, orientation } = options;
    for (const id of [worldId, atlasVersion]) {
      if (typeof id !== "string" || !id.trim()) throw new TypeError("Identidad incompleta");
    }
    if (finite(metersPerAtlasUnit) <= 0) throw new RangeError("Escala inválida");
    const calibration = Object.freeze({
      version: CALIBRATION_VERSION,
      worldId,
      atlasVersion,
      metersPerAtlasUnit,
      origin: Object.freeze({ x: finite(origin.x), y: finite(origin.y) }),
      orientation: finite(orientation)
    });
    calibrations.add(calibration);
    return calibration;
  }

  // Cada punto declara su propia identidad. Solo se acepta la calibración
  // devuelta por calibrate. Ambas conversiones conservan la posición continua.
  function rotation(calibration, point) {
    if (!calibrations.has(calibration) || point.worldId !== calibration.worldId ||
        point.atlasVersion !== calibration.atlasVersion) {
      throw new TypeError("Calibración o identidad de atlas inválida");
    }
    return { cos: Math.cos(calibration.orientation), sin: Math.sin(calibration.orientation) };
  }

  // Cota conservadora de resolución del atlas y error de ida y vuelta por eje.
  const PRECISION_M = 1e-5;

  function toMetric(calibration, x, y, cos, sin) {
    const { worldId, atlasVersion, origin, metersPerAtlasUnit } = calibration;
    const magnitude = Math.max(Math.abs(origin.x), Math.abs(origin.y), Math.abs(x), Math.abs(y));
    const spacing = Math.max(Number.MIN_VALUE, magnitude * Number.EPSILON);
    if (spacing * metersPerAtlasUnit > PRECISION_M) {
      throw new RangeError("Resolución insuficiente en el atlas");
    }
    const dx = (x - origin.x) * metersPerAtlasUnit;
    const dy = (y - origin.y) * metersPerAtlasUnit;
    if ((dx === 0 && x !== origin.x) || (dy === 0 && y !== origin.y)) {
      throw new RangeError("Desplazamiento fuera de precisión");
    }
    return { worldId, atlasVersion, x: finite(dx * cos - dy * sin), z: finite(dx * sin + dy * cos) };
  }

  // {worldId, atlasVersion, x, y} -> {worldId, atlasVersion, x, z}
  function projectAtlas(calibration, point) {
    const { cos, sin } = rotation(calibration, point);
    return toMetric(calibration, finite(point.x), finite(point.y), cos, sin);
  }

  // {worldId, atlasVersion, x, z} -> {worldId, atlasVersion, x, y}
  function unprojectAtlas(calibration, point) {
    const { cos, sin } = rotation(calibration, point);
    const { worldId, atlasVersion, origin, metersPerAtlasUnit } = calibration;
    const x = finite(point.x);
    const z = finite(point.z);
    const atlas = {
      worldId,
      atlasVersion,
      x: finite(origin.x + (x * cos + z * sin) / metersPerAtlasUnit),
      y: finite(origin.y + (z * cos - x * sin) / metersPerAtlasUnit)
    };
    const back = toMetric(calibration, atlas.x, atlas.y, cos, sin);
    if (Math.max(Math.abs(back.x - x), Math.abs(back.z - z)) > PRECISION_M ||
        (back.x === 0 && back.z === 0 && (x !== 0 || z !== 0))) {
      throw new RangeError("Posición métrica fuera de precisión");
    }
    return atlas;
  }

  return Object.freeze({
    CENTER_DISTANCE_MILES, CENTER_DISTANCE_M, RADIUS_M, AREA_M2, AXIAL_LIMIT, CALIBRATION_VERSION,
    axialToMetric, metricToAxial, hexDistance, neighbors, calibrate, projectAtlas, unprojectAtlas
  });
});
