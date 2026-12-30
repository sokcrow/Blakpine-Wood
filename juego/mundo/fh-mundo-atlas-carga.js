(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else if (typeof define === "function" && define.amd) {
    define([], factory);
  } else {
    root.FHMundoAtlasCarga = factory();
  }
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const manifestHash = "9c9640ae373505972b8e299e22552049dab729d82402b0d63e78990b2f305788";
  const calibrationHash = "91aac6ba4644a1775cac3e38339f4da3da3f3ec673da80b2768e177b79c0b5cf";
  const packHash = "3c6587f5f9e56759cb06e94cf3ccd6dc3094231dcb2f27794166d7438c809a11";
  const tileBytes = 65536;
  const packBytes = 6291456;
  const regionalBiomes = ["pradera", "bosque", "colinas", "montana", "montaña", "costa", "ribera", "pantano"];

  function check(signal) {
    if (signal && signal.aborted) throw signal.reason || new DOMException("Carga cancelada", "AbortError");
  }

  async function readBytes(response, limit, signal) {
    const length = response.headers.get("Content-Length");
    if (length != null && (!/^\d+$/.test(length) || Number(length) > limit)) {
      throw new RangeError("Longitud de respuesta inválida");
    }
    const reader = response.body.getReader();
    const bytes = new Uint8Array(limit);
    let used = 0;
    const cancel = () => reader.cancel().catch(() => {});
    signal.addEventListener("abort", cancel, { once: true });
    try {
      while (true) {
        const { done, value } = await reader.read();
        check(signal);
        if (done) break;
        if (!(value instanceof Uint8Array) || value.length > limit - used) {
          throw new RangeError("Respuesta fuera de límite");
        }
        bytes.set(value, used);
        used += value.length;
      }
      if (used !== limit) throw new RangeError("Respuesta incompleta");
      return bytes;
    } finally {
      signal.removeEventListener("abort", cancel);
      reader.releaseLock();
    }
  }

  async function open({ baseUrl, fetch, sha256, terrain, capacity = 8 }) {
    if (typeof fetch !== "function" || typeof sha256 !== "function" ||
        !terrain || typeof terrain.create !== "function") {
      throw new TypeError("Se requieren fetch, sha256 y terrain");
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 16) {
      throw new RangeError("Capacidad fuera de rango");
    }
    const folder = baseUrl instanceof URL ? baseUrl.href : baseUrl;
    if (typeof folder !== "string" || !folder.trim() || /[?#]/.test(folder)) {
      throw new TypeError("Se requiere la carpeta de Eirden");
    }
    const base = folder.endsWith("/") ? folder : folder + "/";
    const lifetime = new AbortController();
    let active = lifetime.signal;
    let pack = null;
    let tail = Promise.resolve();

    async function verify(bytes, expected, signal) {
      const digest = await sha256(bytes.slice());
      check(signal);
      if (typeof digest !== "string" || digest.toLowerCase() !== expected) {
        throw new Error("SHA-256 de atlas inválido");
      }
    }

    async function request(file, headers, signal) {
      check(signal);
      const response = await fetch(base + file, { headers, signal, redirect: "error" });
      check(signal);
      return response;
    }

    async function metadata(file, size, expected) {
      const response = await request(file, {}, lifetime.signal);
      if (response.status !== 200) throw new Error(file + " HTTP " + response.status);
      const bytes = await readBytes(response, size, lifetime.signal);
      await verify(bytes, expected, lifetime.signal);
      return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    }

    let manifest, calibration;
    try {
      manifest = await metadata("terrain_manifest.json", 21292, manifestHash);
      calibration = await metadata("hex_calibration_v2.json", 1134, calibrationHash);
    } catch (error) {
      lifetime.abort();
      throw error;
    }

    // ingest espera el hash antes de insertar la tesela en su caché.
    async function checkedHash(bytes) {
      const digest = await sha256(bytes);
      check(active);
      return digest;
    }
    // Conservar la calibración verificada aunque el consumidor edite el objeto público.
    const { metersPerAtlasUnit: scale, origin } = calibration || {};
    const { x: originX, y: originY } = origin || {};
    let source = terrain.create(manifest, calibration, { sha256: checkedHash, capacity });
    const sampler = Object.freeze({
      getCellAtAtlas: (x, y) => source ? source.getCellAtAtlas(x, y) : null,
      getCellAtMetric: (x, z) => source ? source.getCellAtMetric(x, z) : null,
      sampleHeightMetric: (x, z) => source && typeof source.sampleHeightMetric === "function"
        ? source.sampleHeightMetric(x, z) : null
    });

    async function tileData(offset, signal) {
      const end = offset + tileBytes - 1;
      if (!pack) {
        const response = await request("terrain.bin", { Range: "bytes=" + offset + "-" + end }, signal);
        if (response.status === 206) {
          const range = "bytes " + offset + "-" + end + "/" + packBytes;
          if (response.headers.get("Content-Range") !== range) {
            throw new RangeError("Content-Range inválido");
          }
          return readBytes(response, tileBytes, signal);
        }
        if (response.status !== 200) throw new Error("terrain.bin HTTP " + response.status);
        if (response.headers.get("Content-Range") != null) throw new RangeError("Rango inesperado");
        const bytes = await readBytes(response, packBytes, signal);
        await verify(bytes, packHash, signal);
        check(signal);
        pack = bytes;
      }
      return pack.slice(offset, end + 1);
    }

    async function loadBatch(indices, controller) {
      const { signal } = controller;
      check(signal);
      active = signal;
      try {
        for (const index of indices) {
          const tx = index % 12;
          const ty = Math.floor(index / 12);
          if (source.getCellAtAtlas(tx * 128, ty * 128) != null) continue;
          const bytes = await tileData(index * tileBytes, signal);
          check(signal);
          await source.ingest(tx, ty, bytes);
          check(signal);
        }
      } catch (error) {
        controller.abort(error);
        throw error;
      } finally {
        active = lifetime.signal;
      }
    }

    async function loadTiles(tiles, { signal } = {}) {
      check(lifetime.signal);
      check(signal);
      if (!Array.isArray(tiles) || tiles.length > capacity) throw new RangeError("Lista de teselas inválida");
      const indices = new Set();
      for (let i = 0; i < tiles.length; i++) {
        const { tx, ty } = tiles[i] || {};
        if (!Number.isInteger(tx) || tx < 0 || tx >= 12 || !Number.isInteger(ty) || ty < 0 || ty >= 8) {
          throw new RangeError("Coordenadas de tesela inválidas");
        }
        indices.add(ty * 12 + tx);
      }

      const controller = new AbortController();
      const abort = event => controller.abort(event.target.reason);
      lifetime.signal.addEventListener("abort", abort, { once: true });
      if (signal) signal.addEventListener("abort", abort, { once: true });
      // El solicitante puede cancelar en cola sin adelantar el siguiente fetch.
      const job = tail.then(() => loadBatch(indices, controller));
      tail = job.catch(() => {});
      let rejectAbort;
      const cancelled = new Promise((resolve, reject) => {
        rejectAbort = () => reject(controller.signal.reason);
        controller.signal.addEventListener("abort", rejectAbort, { once: true });
      });
      try {
        await Promise.race([job, cancelled]);
      } finally {
        controller.signal.removeEventListener("abort", rejectAbort);
        lifetime.signal.removeEventListener("abort", abort);
        if (signal) signal.removeEventListener("abort", abort);
      }
    }

    async function prepareRegionalRelief({ originMetric, size, biome, halo = 0, signal } = {}) {
      check(lifetime.signal);
      if (signal !== undefined && (!signal || typeof signal.aborted !== "boolean" ||
          typeof signal.addEventListener !== "function" || typeof signal.removeEventListener !== "function")) {
        throw new TypeError("Se requiere una señal de cancelación válida");
      }
      check(signal);
      if (!Array.isArray(originMetric) || originMetric.length !== 2 ||
          !Number.isFinite(size) || size <= 0 || size > 512 ||
          !Number.isFinite(halo) || halo < 0 || halo > 128 || !regionalBiomes.includes(biome)) {
        throw new RangeError("Parámetros de relieve regional inválidos");
      }
      const ox = originMetric[0], oz = originMetric[1];
      const half = size / 2;
      const radius = half + halo;
      function bounds(center, offset, limit) {
        if (!Number.isFinite(center)) throw new RangeError("Origen regional inválido");
        const min = center - radius, max = center + radius;
        if (!Number.isFinite(min) || !Number.isFinite(max) ||
            !(center - half < center && center < center + half)) {
          throw new RangeError("Límites regionales no representables");
        }
        // Los centros son enteros. Incluso en un centro exacto T2 lee el vecino siguiente.
        const first = Math.floor(offset + min / scale);
        const last = Math.floor(offset + max / scale) + 1;
        if (!(first >= 0 && last < limit)) throw new RangeError("Relieve fuera del atlas");
        return { min, max, first, last };
      }
      const x = bounds(ox, originX, manifest.width);
      const z = bounds(oz, originY, manifest.height);
      const tiles = [];
      for (let ty = Math.floor(z.first / 128); ty <= Math.floor(z.last / 128); ty++) {
        for (let tx = Math.floor(x.first / 128); tx <= Math.floor(x.last / 128); tx++) {
          tiles.push({ tx, ty });
        }
      }
      if (tiles.length > capacity) throw new RangeError("Capacidad insuficiente para el relieve regional");
      await loadTiles(tiles, { signal });
      check(lifetime.signal);
      check(signal);

      // El raster solo acredita tierra seca a escala regional. Puede haber ríos locales.
      for (let iy = z.first; iy <= z.last; iy++) {
        for (let ix = x.first; ix <= x.last; ix++) {
          const cell = sampler.getCellAtAtlas(ix, iy);
          if (!cell || !Number.isFinite(cell.elevationMeters) || cell.land !== true || cell.lake !== 0 ||
              !Number.isInteger(cell.biome) || cell.biome < 1 || cell.biome > 10) {
            throw new RangeError("Celda regional ausente, húmeda o inválida");
          }
        }
      }
      const datumElevationM = sampler.sampleHeightMetric(ox, oz);
      if (!Number.isFinite(datumElevationM)) throw new RangeError("Cota regional inválida");
      function sampleHeightMetric(u, v) {
        if (!Number.isFinite(u) || !Number.isFinite(v) ||
            u < x.min || u > x.max || v < z.min || v > z.max) return null;
        return sampler.sampleHeightMetric(u, v);
      }
      return Object.freeze({ originMetric: Object.freeze([ox, oz]), datumElevationM, biome, sampleHeightMetric });
    }

    function dispose() {
      lifetime.abort();
      pack = null;
      source = null;
    }

    return Object.freeze({ sampler, calibration, loadTiles, prepareRegionalRelief, dispose });
  }

  return Object.freeze({ open });
});
