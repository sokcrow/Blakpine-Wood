(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else if (typeof define === "function" && define.amd) {
    define([], factory);
  } else {
    root.FHMundoHexOverlay = factory();
  }
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const identity = { worldId: "eirden", atlasVersion: "1" };
  // Orden de biomas de terrain_manifest.json de Eirden.
  const colors = [
    0x216fb5, 0xe2f5ff, 0x419b91, 0x8ccd58, 0xf3bf65, 0x65b549,
    0x168154, 0xb4bd47, 0xd69e4e, 0x597e59, 0x45c8be
  ];
  const fog = Object.freeze({ visible: false, color: 0 });

  async function sha256(bytes) {
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  }

  async function neighborhood(hex, source, node, signal) {
    const dto = source.calibration;
    if (dto?.version !== 1 || dto.worldId !== identity.worldId || dto.atlasVersion !== identity.atlasVersion ||
        dto.calibrationId !== "eirden21-scale4687.5-v2" || dto.metersPerAtlasUnit !== 4687.5 ||
        dto.origin?.x !== 80 || dto.origin?.y !== 72 || dto.orientation !== 0) {
      throw new Error("Calibración de Eirden incompatible");
    }
    const calibration = hex.calibrate(dto);
    const point = hex.projectAtlas(calibration, { ...identity, x: node.x, y: node.y });
    const center = hex.metricToAxial(point.x, point.z);
    const origin = hex.axialToMetric(center.q, center.r);
    const tiles = new Map();
    const samples = [];
    for (const { q, r } of [center, ...hex.neighbors(center.q, center.r)]) {
      const metric = hex.axialToMetric(q, r);
      const pixel = hex.unprojectAtlas(calibration, { ...identity, ...metric });
      const x = Math.round(pixel.x);
      const y = Math.round(pixel.y);
      const tx = Math.floor(x / 128);
      const ty = Math.floor(y / 128);
      tiles.set(tx + "," + ty, { tx, ty });
      samples.push({ q, r, x, y });
    }
    await source.loadTiles(Array.from(tiles.values()), { signal });
    signal.throwIfAborted();

    const cells = new Map();
    for (const { q, r, x, y } of samples) {
      const cell = source.sampler.getCellAtAtlas(x, y);
      if (!cell || !Number.isFinite(cell.elevationMeters) || !Number.isInteger(cell.biome) ||
          colors[cell.biome] === undefined || typeof cell.land !== "boolean") {
        throw new Error("Terreno de Eirden incompleto");
      }
      const water = !cell.land || cell.lake > 0;
      cells.set(q + "," + r, Object.freeze({
        visible: true, known: true, biome: cell.biome, elevationMeters: cell.elevationMeters,
        water, color: water ? (cell.lake > 0 ? 0x37b9e3 : colors[0]) : colors[cell.biome]
      }));
    }
    return { ...origin, getCell: (q, r) => cells.get(q + "," + r) ?? fog };
  }

  function open({ root, THREE, hex, atlas, carga, terrain, baseUrl, node,
    makeMiniature, releaseMiniature, heroId, onClose }) {
    const doc = root.ownerDocument || document;
    const win = doc.defaultView || window;
    function append(parent, tag, style, text = "") {
      const element = doc.createElement(tag);
      element.style.cssText = style;
      element.textContent = text;
      parent.appendChild(element);
      return element;
    }

    const panel = append(root, "section", "position:absolute;inset:0;z-index:10000;background:#000;color:#fff;display:flex;flex-direction:column;overflow:hidden;font:16px system-ui,sans-serif");
    const bar = append(panel, "header", "display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 3%;background:#19282b");
    append(bar, "h2", "margin:0;font-size:clamp(16px,3vw,24px);overflow:hidden;white-space:nowrap;text-overflow:ellipsis",
      "Viaje por Eirden · " + node.name);
    const back = append(bar, "button", "flex:none;padding:9px 14px;background:#ffe4ad;color:#231d14;border:0;border-radius:6px;cursor:pointer", "Volver al pueblo");
    back.type = "button";
    const stage = append(panel, "div", "position:relative;flex:1;min-height:0");
    const canvas = append(stage, "canvas", "display:block;width:100%;height:100%");
    const status = append(stage, "div", "position:absolute;inset:0;display:grid;place-items:center;background:#10191d;text-align:center", "Cargando Eirden…");
    status.setAttribute("role", "status");

    const controller = new AbortController();
    const { signal } = controller;
    let source, view, observer;
    let failed = false;

    function dispose() {
      win.removeEventListener("resize", resize);
      const currentObserver = observer;
      observer = null;
      currentObserver?.disconnect();
      const currentView = view;
      const currentSource = source;
      view = source = null;
      try {
        currentView?.dispose();
      } finally {
        currentSource?.dispose();
      }
    }

    function close() {
      if (signal.aborted) return;
      controller.abort();
      doc.removeEventListener("keydown", keydown, true);
      back.removeEventListener("click", close);
      try {
        dispose();
      } finally {
        panel.remove();
        onClose?.();
      }
    }

    function keydown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    }

    function fail() {
      if (signal.aborted || failed) return false;
      failed = true;
      status.style.display = "grid";
      status.textContent = "Error al cargar el terreno de Eirden.";
      dispose();
      return false;
    }

    function size() {
      const width = stage.clientWidth || root.clientWidth || win.innerWidth;
      const height = stage.clientHeight || root.clientHeight || win.innerHeight;
      return { width, height, zoom: Math.min(width, height) / (168 * 3.6) };
    }

    function resize() {
      if (!view || signal.aborted) return;
      try {
        const { width, height, zoom } = size();
        view.resize(width, height);
        view.setView({ zoom });
        view.render();
      } catch {
        fail();
      }
    }

    async function start() {
      try {
        // Antes de recibir el handle de carga, también hay que cancelar los metadatos.
        source = await carga.open({
          baseUrl, terrain, sha256,
          fetch: (url, options = {}) => globalThis.fetch(url, {
            ...options, signal: source ? options.signal : signal
          })
        });
        if (signal.aborted) {
          dispose();
          return false;
        }
        const area = await neighborhood(hex, source, node, signal);
        if (signal.aborted) return false;
        const miniature = typeof makeMiniature === "function" && typeof releaseMiniature === "function";
        view = atlas.create({ THREE, canvas, hex, ...area, ...size(),
          ...(miniature ? { makeMiniature, releaseMiniature } : {}) });
        if (miniature && heroId != null) {
          view.setTokens([{ id: heroId, appearanceKey: heroId, x: area.x, z: area.z, visible: true }]);
        }
        if (signal.aborted) return false;
        view.render();
        status.style.display = "none";
        win.addEventListener("resize", resize);
        if (win.ResizeObserver) {
          observer = new win.ResizeObserver(resize);
          observer.observe(stage);
        }
        return true;
      } catch {
        return fail();
      }
    }

    back.addEventListener("click", close);
    doc.addEventListener("keydown", keydown, true);
    return Object.freeze({ close, ready: start() });
  }

  return Object.freeze({ open });
});
