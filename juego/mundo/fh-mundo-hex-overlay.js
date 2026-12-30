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

  function terrainDTO(cell) {
    if (!cell || !Number.isFinite(cell.elevationMeters) || cell.elevationMeters < 0 ||
        !Number.isInteger(cell.biome) || cell.biome < 0 || cell.biome >= colors.length ||
        typeof cell.land !== "boolean" || typeof cell.forest !== "boolean" ||
        !Number.isInteger(cell.lake) || cell.lake < 0 || cell.lake > 39 ||
        cell.visible === false || cell.known === false || cell.authorized === false) return null;
    return {
      elevationMeters: cell.elevationMeters, biome: cell.biome,
      water: !cell.land || cell.lake > 0, forest: cell.forest
    };
  }

  function placeName(node) {
    const name = typeof node.name === "string" ? node.name.trim() : "";
    if (name && name !== node.id && !/^[a-z]+-?\d+(?:-\w+)*$/i.test(name)) return name;
    const categories = { ciudad: "Ciudad", puerto: "Puerto", villa: "Villa", pueblo: "Pueblo",
      posta: "Posta", fortaleza: "Fortaleza" };
    return Object.hasOwn(categories, node.type) ? categories[node.type] : "Lugar";
  }

  async function neighborhood(hex, source, node, signal, map, knownCells, publicMap, session) {
    const dto = source.calibration;
    if (dto?.version !== 1 || dto.worldId !== identity.worldId || dto.atlasVersion !== identity.atlasVersion ||
        dto.calibrationId !== "eirden21-scale4687.5-v2" || dto.metersPerAtlasUnit !== 4687.5 ||
        dto.origin?.x !== 80 || dto.origin?.y !== 72 || dto.orientation !== 0) {
      throw new Error("Calibración de Eirden incompatible");
    }
    const calibration = hex.calibrate(dto);
    const atlasToMetric = (x, y) => hex.projectAtlas(calibration, { ...identity, x, y });
    const metricToAtlas = (x, z) => hex.unprojectAtlas(calibration, { ...identity, x, z });
    let point, away = false;
    if (session != null) {
      if (session.map !== map || session.nodeId !== node.id) {
        throw new Error("Sesión de Eirden incompatible");
      }
      const snapshot = session.hexSnapshot();
      point = snapshot?.position;
      if (snapshot?.version !== 1 || snapshot.calibrationId !== dto.calibrationId ||
          !Number.isFinite(point?.x) || !Number.isFinite(point?.z)) {
        throw new Error("Posición de viaje incompatible");
      }
      // Comprueba los límites del atlas sin redondear la posición métrica.
      const pixel = metricToAtlas(point.x, point.z);
      if (!Number.isFinite(pixel?.x) || pixel.x < 0 || pixel.x > 1535 ||
          !Number.isFinite(pixel.y) || pixel.y < 0 || pixel.y > 1023) {
        throw new Error("Posición fuera del atlas");
      }
      const anchor = atlasToMetric(node.x, node.y);
      away = point.x !== anchor.x || point.z !== anchor.z;
    } else {
      point = atlasToMetric(node.x, node.y);
    }
    const center = hex.metricToAxial(point.x, point.z);
    const origin = session != null ? point : hex.axialToMetric(center.q, center.r);
    const tiles = new Map();
    const samples = [];
    const windowCells = new Map();
    function* publicWindow() {
      for (let dq = -3; dq <= 3; dq++) {
        for (let dr = Math.max(-3, -3 - dq); dr <= Math.min(3, 3 - dq); dr++) {
          const q = center.q + dq;
          const r = center.r + dr;
          try {
            const metric = hex.axialToMetric(q, r);
            const pixel = metricToAtlas(metric.x, metric.z);
            atlasToMetric(pixel.x, pixel.y);
            yield { q, r };
          } catch (error) {
            if (!(error instanceof RangeError)) throw error;
          }
        }
      }
    }
    const candidates = knownCells ?? (publicMap ? publicWindow() : [center, ...hex.neighbors(center.q, center.r)]);
    for (const cell of candidates) {
      if (cell.known === false || cell.visible === false || cell.authorized === false ||
          hex.hexDistance(center, cell) > 3) continue;
      windowCells.set(cell.q + "," + cell.r, cell);
    }
    if (!windowCells.has(center.q + "," + center.r)) throw new Error("Origen desconocido");
    const radius = hex.RADIUS_M / dto.metersPerAtlasUnit;
    function nearestSample(q, r, pixel) {
      let best = null;
      let bestDistance = Infinity;
      // En empates se conserva el primer entero en orden de fila y columna.
      for (let y = Math.ceil(pixel.y - radius); y <= pixel.y + radius; y++) {
        for (let x = Math.ceil(pixel.x - radius); x <= pixel.x + radius; x++) {
          const distance = (x - pixel.x) ** 2 + (y - pixel.y) ** 2;
          if (distance >= bestDistance) continue;
          try {
            const point = atlasToMetric(x, y);
            const owner = hex.metricToAxial(point.x, point.z);
            if (owner.q !== q || owner.r !== r || !windowCells.has(owner.q + "," + owner.r)) continue;
          } catch (error) {
            if (error instanceof RangeError) continue;
            throw error;
          }
          best = { q, r, x, y };
          bestDistance = distance;
        }
      }
      return best;
    }
    let halfWidth = 0, halfDepth = 0;
    for (const { q, r } of windowCells.values()) {
      const metric = hex.axialToMetric(q, r);
      halfWidth = Math.max(halfWidth, Math.abs(metric.x - origin.x) / hex.CENTER_DISTANCE_M + 0.5);
      halfDepth = Math.max(halfDepth, (Math.abs(metric.z - origin.z) + hex.RADIUS_M) / hex.CENTER_DISTANCE_M);
      const sample = nearestSample(q, r, metricToAtlas(metric.x, metric.z));
      if (!sample) continue;
      const { x, y } = sample;
      const tx = Math.floor(x / 128);
      const ty = Math.floor(y / 128);
      tiles.set(tx + "," + ty, { tx, ty });
      samples.push(sample);
    }
    await source.loadTiles(Array.from(tiles.values()), { signal });
    signal.throwIfAborted();

    const cells = new Map();
    for (const { q, r, x, y } of samples) {
      const raw = source.sampler.getCellAtAtlas(x, y);
      const cell = terrainDTO(raw);
      if (!cell) throw new Error("Terreno de Eirden incompleto");
      cells.set(q + "," + r, Object.freeze({
        visible: true, known: true, ...cell,
        color: cell.water ? (raw.lake > 0 ? 0x37b9e3 : colors[0]) : colors[cell.biome]
      }));
    }
    const getCell = (q, r) => cells.get(q + "," + r) ?? fog;
    function knownPoint(x, z) {
      if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
      try {
        const { q, r } = hex.metricToAxial(x, z);
        const cell = getCell(q, r);
        return cell.known === true && cell.visible === true;
      } catch (error) {
        if (error instanceof RangeError) return false;
        throw error;
      }
    }
    const terrainDetail = {
      calibration: { metricToAtlas, atlasToMetric },
      getSampleAtAtlas(x, y) {
        if (signal.aborted || !Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return null;
        const metric = atlasToMetric(x, y);
        if (!knownPoint(metric.x, metric.z)) return null;
        return terrainDTO(source.sampler.getCellAtAtlas(x, y));
      }
    };

    const destinations = new Map();
    const settlements = [];
    const nodes = publicMap && (map.world?.nodes ?? map.nodes);
    const targets = Array.isArray(nodes) ? nodes : Array.from(map?.nodeById ?? [],
      ([id, target]) => id === target?.id ? target : null);
    for (const target of targets) {
      if (!target || target.visible === false || target.known === false || target.authorized === false ||
          !Number.isFinite(target.x) || !Number.isFinite(target.y)) continue;
      let end;
      try {
        end = atlasToMetric(target.x, target.y);
      } catch (error) {
        if (error instanceof RangeError) continue;
        throw error;
      }
      if (!knownPoint(end.x, end.z)) continue;
      if (publicMap) settlements.push({ x: end.x, z: end.z, type: target.type });
      if (target.id === node.id && end.x === point.x && end.z === point.z) continue;
      const { q, r } = hex.metricToAxial(end.x, end.z);
      const cell = getCell(q, r);
      if (!cell.known || !cell.visible || cell.water) continue;
      const meters = Math.hypot(end.x - point.x, end.z - point.z);
      if (!meters) continue;
      const key = q + "," + r;
      if (!destinations.has(key)) destinations.set(key, []);
      destinations.get(key).push({ name: placeName(target), meters });
    }
    return { origin, point, center, away, getCell, terrainDetail, destinations, knownPoint, settlements, halfWidth, halfDepth };
  }

  function publicFeatures(features, knownPoint, settlements) {
    if (!features || typeof features !== "object") features = {};
    const allowed = row => row && row.visible !== false && row.known !== false && row.authorized !== false;
    const validPoint = p => allowed(p) && knownPoint(p.x, p.z);
    const position = ({ x, z }) => ({ x, z });
    const result = {};
    for (const key of ["roads", "rivers"]) {
      if (!Array.isArray(features[key])) continue;
      const lines = [];
      for (const row of features[key]) {
        if (!allowed(row) || !Array.isArray(row.points) || row.points.length < 2 ||
            !row.points.every(validPoint)) continue;
        const line = { points: row.points.map(position) };
        if (row.widthM !== undefined) {
          if (!Number.isFinite(row.widthM) || row.widthM <= 0) continue;
          line.widthM = row.widthM;
        }
        lines.push(line);
      }
      if (lines.length) result[key] = lines;
    }
    const sites = new Map();
    const optional = Array.isArray(features.settlements) ? features.settlements : [];
    for (const site of [...settlements, ...optional]) {
      if (!validPoint(site) ||
          !["villa", "pueblo", "ciudad", "fort", "fortaleza", "port", "puerto", "posta"].includes(site.type)) continue;
      const { x, z, type } = site;
      const key = x + "," + z;
      if (!sites.has(key)) sites.set(key, { x, z, type });
    }
    if (sites.size) result.settlements = Array.from(sites.values());
    const path = features.selectedPath;
    if (Array.isArray(path) && path.length >= 2 && path.every(validPoint)) {
      result.selectedPath = path.map(position);
    }
    return Object.keys(result).length ? result : null;
  }

  function preview(hex, area, hit) {
    if (!hit || !Number.isFinite(hit.x) || !Number.isFinite(hit.z) ||
        !Number.isInteger(hit.q) || !Number.isInteger(hit.r)) return "";
    const { q, r } = hit;
    const cell = area.getCell(q, r);
    if (!cell.visible || !cell.known || cell.water || cell.authorized === false) return "";
    let owner;
    try {
      owner = hex.metricToAxial(hit.x, hit.z);
    } catch (error) {
      if (error instanceof RangeError) return "";
      throw error;
    }
    if (owner.q !== q || owner.r !== r) return "";
    const steps = hex.hexDistance(area.center, hit);
    const nodes = area.destinations.get(q + "," + r);
    if (steps !== 1 && !(steps === 0 && nodes?.length)) return "";
    let targets = nodes;
    if (!targets) {
      const end = hex.axialToMetric(q, r);
      targets = [{ name: "Hexágono vecino", meters: Math.hypot(end.x - area.point.x, end.z - area.point.z) }];
    }
    return targets.map(({ name, meters }) => {
      // Ritmo normal a pie de Viaje, sin modificadores de terreno ni montura.
      const minutes = meters * 60 / hex.CENTER_DISTANCE_M;
      return `${name} · ${meters.toFixed(2)} m · ritmo normal · ${minutes.toFixed(1)} min`;
    }).join(" / ");
  }

  function open({ root, THREE, hex, atlas, carga, terrain, baseUrl, node,
    map, session, knownCells, features, makeMiniature, releaseMiniature, heroId, onClose }) {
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
    const title = append(bar, "h2", "margin:0;font-size:clamp(16px,3vw,24px);overflow:hidden;white-space:nowrap;text-overflow:ellipsis",
      session != null ? "Viaje en curso" : "Viaje por Eirden · " + placeName(node));
    const back = append(bar, "button", "flex:none;padding:9px 14px;background:#ffe4ad;color:#231d14;border:0;border-radius:6px;cursor:pointer", session != null ? "Cerrar mapa" : "Volver al pueblo");
    back.type = "button";
    const stage = append(panel, "div", "position:relative;flex:1;min-height:0");
    const canvas = append(stage, "canvas", "display:block;width:100%;height:100%;touch-action:manipulation");
    const hint = "Toca un hexágono vecino para consultar el viaje.";
    const info = append(panel, "div", "padding:6px 3%;background:#19282b;font-size:14px;text-align:center", hint);
    info.setAttribute("role", "status");
    const status = append(stage, "div", "position:absolute;inset:0;display:grid;place-items:center;background:#10191d;text-align:center", "Cargando Eirden…");
    status.setAttribute("role", "status");

    const controller = new AbortController();
    const { signal } = controller;
    let source, view, observer, area;
    let failed = false;

    function dispose() {
      canvas.removeEventListener("click", select);
      win.removeEventListener("resize", resize);
      const currentObserver = observer;
      observer = null;
      currentObserver?.disconnect();
      const currentView = view;
      const currentSource = source;
      view = source = area = null;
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
      if (event.key === "Escape" || event.code === "Escape") {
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

    function select(event) {
      if (!view || signal.aborted) return;
      try {
        const rect = canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        if (!(x >= 0 && y >= 0 && x < rect.width && y < rect.height)) return;
        const hit = view.pick(x * canvas.clientWidth / rect.width, y * canvas.clientHeight / rect.height);
        info.textContent = preview(hex, area, hit) || hint;
      } catch {
        fail();
      }
    }

    function size() {
      const width = stage.clientWidth || root.clientWidth || win.innerWidth;
      const height = stage.clientHeight || root.clientHeight || win.innerHeight;
      // Cámara de detalle del atlas en (7, 9, 10), con margen para el relieve.
      const horizontal = Math.hypot(7, 10);
      const projectedWidth = (10 * area.halfWidth + 7 * area.halfDepth) / horizontal;
      const along = (7 * area.halfWidth + 10 * area.halfDepth) / horizontal;
      const projectedHeight = (9 * along + 0.32 * horizontal) / Math.hypot(horizontal, 9);
      const scale = Math.min(width / projectedWidth, height / projectedHeight) * 0.45;
      return { width, height, zoom: scale * 5.5 / height };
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
        if (session != null && !map) throw new Error("Falta el mapa de viaje");
        const worldMap = map ?? await globalThis.FHMundoMapa?.load(new URL("world_map.json", baseUrl), {
          fetcher: url => globalThis.fetch(url, { signal })
        });
        if (signal.aborted) return false;
        const meta = map?.world?.meta;
        const native = meta?.id === "eirden" && meta.mode === "eirden" && meta.version === 1 &&
          typeof map.nodeById?.get === "function" && map.nodeById.get(node.id);
        const publicMap = !!native && native.id === node.id && native.x === node.x && native.y === node.y &&
          node.visible !== false && node.known !== false && node.authorized !== false &&
          native.visible !== false && native.known !== false && native.authorized !== false;
        if (session != null && (!publicMap || native !== node)) throw new Error("Nodo de viaje incompatible");
        area = await neighborhood(hex, source, node, signal, worldMap, knownCells, publicMap, session);
        if (signal.aborted) return false;
        if (session != null && !area.away) {
          title.textContent = "Viaje por Eirden · " + placeName(node);
          back.textContent = "Volver al pueblo";
        }
        const miniature = typeof makeMiniature === "function" && typeof releaseMiniature === "function";
        const visibleFeatures = publicFeatures(features, area.knownPoint, area.settlements);
        view = atlas.create({ THREE, canvas, hex, ...area.origin, ...size(), landscape: true,
          getCell: area.getCell, terrainDetail: {...area.terrainDetail,fitRegion:true},
          ...(visibleFeatures ? { features: visibleFeatures } : {}),
          ...(miniature ? { makeMiniature, releaseMiniature } : {}) });
        if (miniature && heroId != null) {
          view.setTokens([{ id: heroId, appearanceKey: heroId, x: area.point.x, z: area.point.z, visible: true }]);
        }
        if (signal.aborted) return false;
        view.render();
        status.style.display = "none";
        canvas.addEventListener("click", select);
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
