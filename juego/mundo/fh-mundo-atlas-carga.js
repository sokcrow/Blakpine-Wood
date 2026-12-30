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
    let source = terrain.create(manifest, calibration, { sha256: checkedHash, capacity });
    const sampler = Object.freeze({
      getCellAtAtlas: (x, y) => source ? source.getCellAtAtlas(x, y) : null,
      getCellAtMetric: (x, z) => source ? source.getCellAtMetric(x, z) : null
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

    function dispose() {
      lifetime.abort();
      pack = null;
      source = null;
    }

    return Object.freeze({ sampler, calibration, loadTiles, dispose });
  }

  return Object.freeze({ open });
});
