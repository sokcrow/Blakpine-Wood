(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else if (typeof define === "function" && define.amd) {
    define([], factory);
  } else {
    root.FHMundoAtlasTerreno = factory();
  }
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const sourceHash = "9e7cb3e05c39d3dd98326c3c32fc83baca57516a6b398c2a8c7c6e487d17a969";
  const calibrationId = "eirden21-scale4687.5-v2";
  const scale = 4687.5;
  const originX = 80;
  const originY = 72;
  const width = 1536;
  const height = 1024;
  const side = 128;
  const columns = width / side;
  const tileCount = columns * (height / side);
  const cellBytes = 4;
  const tileBytes = side * side * cellBytes;

  function inBounds(value, limit) {
    return Number.isInteger(value) && value >= 0 && value < limit;
  }

  function isHash(value) {
    return typeof value === "string" && value.length === 64 && /^[0-9a-f]+$/i.test(value);
  }

  function validateCalibration(calibration) {
    if (!calibration || calibration.version !== 1 || calibration.worldId !== "eirden" ||
        calibration.atlasVersion !== "1" || calibration.calibrationId !== calibrationId ||
        calibration.metersPerAtlasUnit !== scale || calibration.orientation !== 0 ||
        !calibration.origin || calibration.origin.x !== originX || calibration.origin.y !== originY ||
        !calibration.source || calibration.source.sha256 !== sourceHash) {
      throw new RangeError("Calibración de Eirden incompatible");
    }
  }

  function isPair(value, first, second) {
    return Array.isArray(value) && value.length === 2 && value[0] === first && value[1] === second;
  }

  function validFields(fields) {
    if (!fields) return false;
    const { heightRaw, biome, flags } = fields;
    return heightRaw && heightRaw.offset === 0 && heightRaw.type === "uint16" &&
      heightRaw.scaleToMeters === 0.125 &&
      biome && biome.offset === 2 && biome.type === "uint8" && biome.min === 0 && biome.max === 10 &&
      flags && flags.offset === 3 && flags.type === "uint8" && flags.landBit === 0 &&
      flags.forestBit === 1 && flags.lakeShift === 2 && flags.lakeMin === 0 && flags.lakeMax === 39;
  }

  function readHashes(manifest) {
    if (!manifest || manifest.version !== 1 || manifest.format !== "eirden21-terrain-tiles-le-v1" ||
        manifest.worldId !== "eirden" || !manifest.source || manifest.source.sha256 !== sourceHash ||
        manifest.source.entry !== "V2.1/naturaleza.npz" || !isPair(manifest.source.shape, height, width) ||
        manifest.source.arrayOrder !== "C" || manifest.byteOrder !== "little-endian" ||
        manifest.tileOrder !== "ty-major, tx-minor" || manifest.cellOrder !== "y-major, x-minor" ||
        manifest.atlasMetersPerUnit !== scale || manifest.atlasAxes !== "x east, y south" ||
        !isPair(manifest.atlasOrigin, 0, 0) || manifest.byteLength !== tileCount * tileBytes ||
        !validFields(manifest.fields) ||
        manifest.width !== width || manifest.height !== height ||
        manifest.tileSize !== side || manifest.bytesPerCell !== cellBytes ||
        !Array.isArray(manifest.tiles) || manifest.tiles.length !== tileCount) {
      throw new RangeError("Manifiesto de terreno incompatible");
    }
    const hashes = [];
    for (let index = 0; index < tileCount; index++) {
      const tile = manifest.tiles[index];
      if (!tile || tile.tx !== index % columns || tile.ty !== Math.floor(index / columns) ||
          tile.offset !== index * tileBytes || tile.length !== tileBytes || !isHash(tile.sha256)) {
        throw new RangeError("Tesela inválida en el índice " + index);
      }
      hashes.push(tile.sha256.toLowerCase());
    }
    return hashes;
  }

  function copyTile(bytes) {
    if (bytes instanceof ArrayBuffer) bytes = new Uint8Array(bytes);
    if (!(bytes instanceof Uint8Array) || bytes.byteLength !== tileBytes) {
      throw new TypeError("Se requieren 65536 bytes de terreno");
    }
    return new Uint8Array(bytes);
  }

  function validateCells(data) {
    for (let offset = 0; offset < tileBytes; offset += cellBytes) {
      if (data[offset + 2] > 10 || (data[offset + 3] >> 2) > 39) {
        throw new RangeError("Bioma o lago fuera de rango");
      }
    }
  }

  function create(manifest, calibration, { sha256, capacity = 8 } = {}) {
    if (typeof sha256 !== "function") throw new TypeError("Se requiere sha256");
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 16) {
      throw new RangeError("Capacidad fuera de rango");
    }
    validateCalibration(calibration);
    const hashes = readHashes(manifest);
    const cache = new Map();

    function touch(key, data) {
      cache.delete(key);
      cache.set(key, data);
      if (cache.size > capacity) cache.delete(cache.keys().next().value);
    }

    async function ingest(tx, ty, bytes) {
      if (!inBounds(tx, columns) || !inBounds(ty, height / side)) {
        throw new RangeError("Coordenadas de tesela inválidas");
      }
      const key = ty * columns + tx;
      const data = copyTile(bytes);
      // El proveedor de hash puede conservar su argumento.
      const digest = await sha256(data.slice());
      if (!isHash(digest) || digest.toLowerCase() !== hashes[key]) {
        throw new Error("SHA-256 de tesela inválido");
      }
      validateCells(data);
      touch(key, data);
    }

    function getCellAtAtlas(x, y) {
      if (!inBounds(x, width) || !inBounds(y, height)) return null;
      const key = Math.floor(y / side) * columns + Math.floor(x / side);
      const data = cache.get(key);
      if (!data) return null;
      touch(key, data);
      const offset = ((y % side) * side + x % side) * cellBytes;
      const flags = data[offset + 3];
      return {
        elevationMeters: (data[offset] | (data[offset + 1] << 8)) / 8,
        biome: data[offset + 2],
        land: Boolean(flags & 1),
        forest: Boolean(flags & 2),
        lake: flags >> 2
      };
    }

    function getCellAtMetric(x, z) {
      if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
      const atlasX = originX + x / scale;
      const atlasY = originY + z / scale;
      if (atlasX < 0 || atlasX > width - 1 || atlasY < 0 || atlasY > height - 1) return null;
      return getCellAtAtlas(Math.round(atlasX), Math.round(atlasY));
    }

    function isDryCell(cell) {
      return cell !== null && Number.isFinite(cell.elevationMeters) &&
        cell.land === true && cell.lake === 0 && inBounds(cell.biome, 11) && cell.biome !== 0;
    }

    function sampleHeightMetric(x, z) {
      if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
      const a = originX + x / scale;
      const b = originY + z / scale;
      const left = Math.floor(a);
      const top = Math.floor(b);
      const nw = getCellAtAtlas(left, top);
      const ne = getCellAtAtlas(left + 1, top);
      const sw = getCellAtAtlas(left, top + 1);
      const se = getCellAtAtlas(left + 1, top + 1);
      if (!isDryCell(nw) || !isDryCell(ne) || !isDryCell(sw) || !isDryCell(se)) return null;

      const u = a - left;
      const v = b - top;
      const north = (1 - u) * nw.elevationMeters + u * ne.elevationMeters;
      const south = (1 - u) * sw.elevationMeters + u * se.elevationMeters;
      return (1 - v) * north + v * south;
    }

    return Object.freeze({ ingest, getCellAtAtlas, getCellAtMetric, sampleHeightMetric });
  }

  return Object.freeze({ create });
});
