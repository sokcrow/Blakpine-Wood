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

  function exactFields(value, keys) {
    return value && typeof value === "object" && !Array.isArray(value) &&
      Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
  }

  // Misma tolerancia en metros que Viaje al validar los tramos guardados.
  function matchesMeters(value, expected) {
    return Number.isFinite(value) && value > 0 && Math.abs(value - expected) <= 1e-7;
  }

  function validCost(cost) {
    if (!exactFields(cost, ["policyId", "lengthMeters", "effectiveMeters", "segments"]) ||
        cost.policyId !== "eirden-terrain-cost-v1") return false;
    const { segments, lengthMeters, effectiveMeters } = cost;
    if (!Array.isArray(segments) || !segments.length || segments.length > 4096) return false;
    let length = 0, effort = 0, normalizedEffort = 0;
    for (let i = 0; i < segments.length; i++) {
      if (!Object.hasOwn(segments, i) ||
          !exactFields(segments[i], ["lengthMeters", "coefficient", "effectiveMeters"])) return false;
      const segment = segments[i];
      if (!Number.isFinite(segment.lengthMeters) || segment.lengthMeters <= 0 ||
          (segment.coefficient !== 1 && segment.coefficient !== 2) ||
          !matchesMeters(segment.effectiveMeters, segment.lengthMeters * segment.coefficient)) return false;
      const next = length + segment.lengthMeters;
      const boundary = i === segments.length - 1 ? lengthMeters : next;
      if (!(next > length) || !(boundary > length)) return false;
      const normalized = (boundary - length) * segment.coefficient;
      if (!matchesMeters(segment.effectiveMeters, normalized)) return false;
      normalizedEffort += normalized;
      effort += segment.lengthMeters * segment.coefficient;
      length = next;
    }
    return matchesMeters(lengthMeters, length) && matchesMeters(effectiveMeters, effort) &&
      matchesMeters(effectiveMeters, normalizedEffort);
  }

  function validProgress(progress, cost, currentSnapshot) {
    if (!exactFields(progress, ["version", "routeId", "routeBinding", "resolvedCount", "legIndex",
        "metersInLeg", "elapsedMinutes", "status", "pendingEventId"])) return false;
    const { routeId, routeBinding, resolvedCount, legIndex, metersInLeg, elapsedMinutes, status, pendingEventId } = progress;
    if (progress.version !== 1 || typeof routeId !== "string" || !routeId.trim() ||
        typeof routeBinding !== "string" || !routeBinding.trim() ||
        !Number.isSafeInteger(resolvedCount) || resolvedCount < 0 ||
        !Number.isSafeInteger(legIndex) || legIndex < 0 ||
        !Number.isFinite(metersInLeg) || metersInLeg < 0 ||
        !Number.isFinite(elapsedMinutes) || elapsedMinutes < 0 ||
        (pendingEventId !== null && (typeof pendingEventId !== "string" || !pendingEventId.trim()))) return false;
    if (cost === null) {
      if (status !== "arrived" || pendingEventId !== null || legIndex === 0 || metersInLeg !== 0) return false;
    } else {
      if (legIndex === 0 ? metersInLeg >= cost.lengthMeters : legIndex !== 1 || metersInLeg !== 0) return false;
      const expected = pendingEventId !== null ? "pending" : legIndex === 1 ? "arrived" : "moving";
      if (status !== expected) return false;
    }

    // Viaje comprueba la firma canónica y los checkpoints con los datos guardados.
    try {
      const viaje = globalThis.FHMundoViaje;
      if (typeof viaje?.advanceHexTravel !== "function") return false;
      const [version, id, points, stops] = JSON.parse(routeBinding);
      const polyline = points.map(([x, z]) => ({ x, z }));
      const checkpoints = stops.map(([id, legIndex, metersInLeg]) => ({ id, legIndex, metersInLeg }));
      const result = viaje.advanceHexTravel({ version, id, polyline, checkpoints }, progress,
        { type: "rest", minutes: 0 }, cost ?? undefined);
      if (result?.progress?.status !== status) return false;
      if (!currentSnapshot) return status === "arrived";
      const { x, z } = result.position;
      return Number.isFinite(x) && Number.isFinite(z) &&
        x === currentSnapshot.position?.x && z === currentSnapshot.position?.z;
    } catch {
      return false;
    }
  }

  function validSnapshot(snapshot) {
    if (snapshot?.version === 1) {
      return !("terrainCost" in snapshot) && !("offroadTerrainCosts" in snapshot);
    }
    if (snapshot?.version !== 2 || !Number.isSafeInteger(snapshot.revision) || snapshot.revision <= 0 ||
        !["version", "revision", "position", "progress", "terrainCost", "offroad", "offroadTerrainCosts"]
          .every(key => Object.hasOwn(snapshot, key)) ||
        !validCost(snapshot.terrainCost) || !validProgress(snapshot.progress, snapshot.terrainCost, snapshot)) return false;
    const { offroad, offroadTerrainCosts } = snapshot;
    if (!Array.isArray(offroad) || !Array.isArray(offroadTerrainCosts) ||
        offroad.length !== offroadTerrainCosts.length) return false;
    for (let i = 0; i < offroad.length; i++) {
      if (!Object.hasOwn(offroad, i) || !Object.hasOwn(offroadTerrainCosts, i) ||
          offroad[i]?.status !== "arrived") return false;
      const cost = offroadTerrainCosts[i];
      if ((cost !== null && !validCost(cost)) || !validProgress(offroad[i], cost)) return false;
    }
    return true;
  }

  async function neighborhood(hex, source, node, signal, map, knownCells, publicMap, session, travelSnapshot, towns, places) {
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
      const snapshot = travelSnapshot ?? session.hexSnapshot();
      point = snapshot?.position;
      if (!validSnapshot(snapshot) || snapshot.calibrationId !== dto.calibrationId ||
          !Number.isFinite(point?.x) || !Number.isFinite(point?.z)) {
        throw new Error("Posición de viaje incompatible");
      }
      // Comprueba los límites del atlas sin redondear la posición métrica.
      const pixel = metricToAtlas(point.x, point.z);
      if (!Number.isFinite(pixel?.x) || pixel.x < 0 || pixel.x > 1535 ||
          !Number.isFinite(pixel.y) || pixel.y < 0 || pixel.y > 1023) {
        throw new Error("Posición fuera del atlas");
      }
      if (snapshot.progress) {
        away = inTransit(snapshot, session);
      } else {
        const anchor = atlasToMetric(node.x, node.y);
        away = point.x !== anchor.x || point.z !== anchor.z;
      }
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
      const town = publicMap && Object.hasOwn(towns ?? {}, target.id) ? towns[target.id] : null;
      if (town) settlements.push(...quarters(hex, town, end, getCell));
      if (target.id === node.id && end.x === point.x && end.z === point.z) continue;
      const { q, r } = hex.metricToAxial(end.x, end.z);
      const cell = getCell(q, r);
      if (!cell.known || !cell.visible || cell.water) continue;
      const meters = Math.hypot(end.x - point.x, end.z - point.z);
      if (!meters) continue;
      // Tocar cualquier casilla de un pueblo o ciudad lo elige como destino.
      const own = q + "," + r;
      for (const key of new Set([own, ...(town ? town.cells.map(c => c[0] + "," + c[1]) : [])])) {
        if (key !== own && cells.get(key)?.water !== false) continue;
        if (!destinations.has(key)) destinations.set(key, []);
        destinations.get(key).push({ id: target.id, name: placeName(target), meters });
      }
    }
    // Lo que ya se exploró a pie: al lado del centro, para no tapar la ruta ni la ficha.
    for (const place of publicMap && Array.isArray(places) ? places : []) {
      const cell = getCell(place.q, place.r);
      if (!cell.known || !cell.visible || cell.water) continue;
      const at = hex.axialToMetric(place.q, place.r), m = hex.CENTER_DISTANCE_M ?? 4828.032;
      settlements.push({ x: at.x + m * 0.17, z: at.z - m * 0.2, type: place.kind });
    }
    return { origin, point, center, away, getCell, terrainDetail, destinations, knownPoint, settlements, halfWidth, halfDepth };
  }

  // Un pueblo o ciudad de varias casillas: casas en cada una y muralla solo por su orilla.
  function quarters(hex, town, center, getCell) {
    const own = new Set(town.cells.map(c => c[0] + "," + c[1]));
    return town.cells.flatMap(([q, r]) => {
      const cell = getCell(q, r);
      if (!cell.known || !cell.visible || cell.water) return [];
      const at = hex.axialToMetric(q, r);
      const sides = hex.neighbors(q, r).map(n => !own.has(n.q + "," + n.r));
      return [{ x: at.x, z: at.z, type: "barrio", rank: town.size, sides, center: { x: center.x, z: center.z } }];
    });
  }

  function inTransit(snapshot, session) {
    return snapshot.progress.status !== "arrived" || snapshot.toNodeId !== session.nodeId;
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
          !["villa", "pueblo", "ciudad", "fort", "fortaleza", "port", "puerto", "posta",
            "barrio", "caserio", "abandonado", "ruina", "estanque", "cueva"].includes(site.type)) continue;
      const { x, z, type, rank, sides, center } = site;
      const key = x + "," + z + (type === "barrio" ? ",barrio" : "");
      if (!sites.has(key)) sites.set(key, type === "barrio" ? { x, z, type, rank, sides, center } : { x, z, type });
    }
    if (sites.size) result.settlements = Array.from(sites.values());
    const path = features.selectedPath;
    if (Array.isArray(path) && path.length >= 2 && path.every(validPoint)) {
      result.selectedPath = path.map(position);
    }
    return Object.keys(result).length ? result : null;
  }

  const paces = {
    slow: { label: "lento", mph: 2 },
    normal: { label: "normal", mph: 3 },
    fast: { label: "rápido", mph: 4 }
  };

  function metersPerMinute(pace) {
    return paces[pace].mph * 1609.344 / 60;
  }

  function terrainLabel(cost) {
    if (!cost) return "terreno ×1";
    const first = cost.segments[0].coefficient;
    if (cost.segments.some(segment => segment.coefficient !== first)) {
      return `terreno mixto ×${(cost.effectiveMeters / cost.lengthMeters).toFixed(2)} (media)`;
    }
    return first === 2 ? "terreno difícil ×2" : "terreno normal ×1";
  }

  function estimatedAdvance({ terrainCost, progress }, budget) {
    if (progress.status === "arrived") return 0;
    if (!terrainCost) return budget;
    const start = progress.metersInLeg;
    let end = 0, distance = 0;
    for (const segment of terrainCost.segments) {
      const from = Math.max(start, end);
      end += segment.lengthMeters;
      if (end <= start) continue;
      const meters = Math.min(end - from, budget / segment.coefficient);
      distance += meters;
      budget -= meters * segment.coefficient;
      if (budget <= 0) break;
    }
    return Math.min(distance, terrainCost.lengthMeters - start);
  }

  function preview(hex, area, hit, move, destinationIndex = -1) {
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
    if (move) {
      const { label } = paces[move.pace];
      const speed = metersPerMinute(move.pace);
      if (targets[destinationIndex]) targets = [targets[destinationIndex]];
      return targets.map(({ name, meters }) => {
        const estimate = meters / speed;
        const distance = Math.min(meters, speed * move.minutes);
        return `${name} · ${meters.toFixed(2)} m · ritmo ${label} · terreno normal sin encuentros · ≈${estimate.toFixed(1)} min · máximo ${distance.toFixed(2)} m en ${move.minutes} min`;
      }).join(" / ");
    }
    return targets.map(({ name, meters }) => {
      // Ritmo normal a pie de Viaje, sin modificadores de terreno ni montura.
      const minutes = meters * 60 / hex.CENTER_DISTANCE_M;
      return `${name} · ${meters.toFixed(2)} m · ritmo normal · ${minutes.toFixed(1)} min`;
    }).join(" / ");
  }

  function open({ root, THREE, hex, atlas, carga, terrain, baseUrl, node,
    map, session, journeyHandle, knownCells, features, makeMiniature, releaseMiniature, heroId, onClose, localPreview, localPreviewDm=false, towns=null, places=null }) {
    const pilot = journeyHandle != null;
    const hexApi = journeyHandle?.hexApi;
    const suppliedSession = session;
    if (pilot) session = journeyHandle.session;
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
    let snapshot, selection, choices, confirm, advance, report;
    let pace, duration, previewHit;
    let preparing = false, committing = false, stale = false;
    let closeRequested = false;
    let actions, rail, localCurrentButton, localDmButton, localPick=null,localPlay=null,redraw=null,metricButton,metricPick=null;

    function layoutPilot() {
      const width = panel.clientWidth;
      const height = panel.clientHeight;
      const compact = width >= 700 && height <= 460 && width > height;
      if (compact === !!rail) return;
      if (!compact) {
        panel.appendChild(info);
        panel.appendChild(report);
        panel.appendChild(actions);
        rail.remove();
        rail = null;
        panel.removeAttribute("data-hex-compact");
        return;
      }

      panel.setAttribute("data-hex-compact", "");
      rail = append(panel, "div", "min-width:0;min-height:0;overflow:auto;overscroll-behavior:contain;padding:8px 10px;overflow-wrap:anywhere");
      append(rail, "style", "", `
        [data-hex-compact] {
          display:grid !important;
          grid-template-columns:minmax(0,1fr) minmax(210px,27%);
          grid-template-rows:auto minmax(0,1fr);
        }
        [data-hex-compact] > header {
          grid-column:1 / -1;
          padding:4px 2% !important;
          background:var(--madera,#1a120b) !important;
          color:var(--claro,#f4d493);
          border-bottom:1px solid var(--filo,#8a6a41);
          font-family:var(--titulo,"Alegreya Sans",serif);
        }
        [data-hex-compact] > div { min-width:0 }
        [data-hex-compact] > .hex-rail {
          background:linear-gradient(var(--madera,#1a120b),var(--noche,#0b0907));
          border-left:1px solid var(--filo,#8a6a41);
          color:var(--marfil,#f3e7cf);
          font:500 16px/1.15 "Alegreya Sans",sans-serif;
          scrollbar-color:var(--filo,#8a6a41) var(--noche,#0b0907);
        }
        .hex-rail > div {
          background:transparent !important;
          max-height:none !important;
          overflow:visible !important;
          padding:4px 0 !important;
          font:inherit !important;
          text-align:left !important;
        }
        .hex-rail > div:nth-of-type(2) {
          color:var(--claro,#f4d493);
          border-top:1px solid var(--filo,#8a6a41);
        }
        .hex-rail > div:last-child {
          display:grid !important;
          grid-template-columns:minmax(0,1fr);
        }
        .hex-rail select, .hex-rail button, [data-hex-compact] > header > button {
          box-sizing:border-box;
          min-width:0;
          min-height:44px !important;
          padding:5px 8px !important;
          font:600 16px/1.15 "Alegreya Sans",sans-serif;
          white-space:normal;
          border:1px solid var(--oro,#d9ad61) !important;
          border-radius:3px !important;
          background:var(--oro,#d9ad61) !important;
          color:var(--tinta,#1d130b) !important;
        }
        .hex-rail select, .hex-rail button { width:100%;max-width:100% !important }
        .hex-rail select, .hex-rail :disabled, [data-hex-compact] > header > button {
          background:var(--madera-alta,#2a1d11) !important;
          color:var(--marfil,#f3e7cf) !important;
        }
        .hex-rail :disabled {
          color:var(--humo,#c9b694) !important;
          border-color:var(--filo,#8a6a41) !important;
          cursor:default !important;
          opacity:1;
        }
      `);
      rail.className = "hex-rail";
      rail.appendChild(info);
      rail.appendChild(report);
      rail.appendChild(actions);
    }

    function updateHeader(away) {
      title.textContent = away ? "Viaje en curso" : "Viaje por Eirden · " + placeName(node);
      back.textContent = away ? "Cerrar mapa" : "Volver al pueblo";
    }

    function readSnapshot() {
      if (!session || session.map !== map || session.busy || journeyHandle.session !== session ||
          journeyHandle.hexApi !== hexApi || (suppliedSession != null && suppliedSession !== session)) {
        throw new Error("Sesión incompatible");
      }
      const current = hexApi.hexSnapshot();
      if (!validSnapshot(current) || current.calibrationId !== source.calibration.calibrationId ||
          !Number.isSafeInteger(current.revision) || current.revision < 0 ||
          !Number.isFinite(current.position?.x) || !Number.isFinite(current.position.z)) {
        throw new Error("Viaje incompatible");
      }
      return current;
    }

    function checkCurrent() {
      const current = readSnapshot();
      if (signal.aborted || failed || session.nodeId !== node.id || map.nodeById.get(node.id) !== node ||
          current.revision !== snapshot.revision || current.position.x !== area.point.x ||
          current.position.z !== area.point.z || current.progress?.routeId !== snapshot.progress?.routeId ||
          current.progress?.status !== snapshot.progress?.status || current.toNodeId !== snapshot.toNodeId) {
        stale = true;
        throw new Error("Viaje desactualizado");
      }
    }

    function canChoose() {
      return !failed && !stale && !preparing && !committing &&
        (!snapshot.progress || snapshot.progress.status === "arrived");
    }

    // An in-progress overland leg only advances by explicit actions. Native local
    // exploration may suspend it between transactions, never at an unresolved event.
    function canExploreCurrent(){return !failed&&!stale&&!preparing&&!committing&&!session.busy&&(!snapshot.progress||['moving','arrived'].includes(snapshot.progress.status)&&snapshot.progress.pendingEventId===null);}
    function controls() {
      if (rail && (preparing || snapshot.progress?.status === "pending")) rail.scrollTop = 0;
      back.disabled = committing;
      pace.disabled = duration.disabled = failed || stale || preparing || committing || snapshot.progress?.status === "pending";
      choices.disabled = !canChoose();
      confirm.disabled = !canChoose() || !selection;
      advance.disabled = failed || stale || preparing || committing || snapshot.progress?.status !== "moving";
      if(localCurrentButton)localCurrentButton.disabled=!canExploreCurrent();
      if(localDmButton)localDmButton.disabled=!canChoose()||!localPick;
      if(metricButton)metricButton.disabled=!canChoose()||!metricPick;
    }

    function showProgress(receipt) {
      const minutes = Math.floor(session.clock().minutes);
      const time = [Math.floor(minutes / 60), minutes % 60].map(value => String(value).padStart(2, "0")).join(":");
      const states = { moving: "En camino", pending: "Encuentro pendiente", arrived: "Llegada" };
      const consumed = receipt ? receipt.consumedMinutes + " min consumidos · " : "";
      report.textContent = consumed + (states[snapshot.progress?.status] ?? "En reposo") + " · " + time +
        " · Piloto a pie, " + terrainLabel(snapshot.terrainCost) + ", montura ×1";
    }

    function moveAction() {
      return { type: "move", minutes: Number(duration.value), pace: pace.value, terrainFactor: 1, mountFactor: 1 };
    }

    function updateEstimate() {
      const move = moveAction();
      advance.textContent = `Avanzar ${move.minutes} min`;
      if (previewHit) {
        info.textContent = preview(hex, area, previewHit, move, choices.selectedIndex - 1) || hint;
      } else if (snapshot.progress?.status === "moving") {
        const meters = estimatedAdvance(snapshot, metersPerMinute(move.pace) * move.minutes);
        info.textContent = `Avance máximo sin encuentros: ${meters.toFixed(2)} m en ${move.minutes} min.`;
      }
    }

    function metricSelection(hit){if(!hit||!Number.isFinite(hit.x)||!Number.isFinite(hit.z)||!Number.isSafeInteger(hit.q)||!Number.isSafeInteger(hit.r))return null;const {q,r,x,z}=hit,c=area.getCell(q,r),a=hex.metricToAxial(x,z);if(!c.visible||!c.known||c.authorized===false||c.water||a.q!==q||a.r!==r||hex.hexDistance(area.center,{q,r})>1||(x===area.point.x&&z===area.point.z))return null;return Object.freeze({q,r,toNodeId:null,metricPoint:Object.freeze({x,z})});}
    function choosePoint(){if(!canChoose()||!metricPick)return;selection=metricPick;previewHit=null;choices.hidden=true;choices.textContent="";const p=selection.metricPoint,d=Math.hypot(p.x-area.point.x,p.z-area.point.z);info.textContent="Punto exacto elegido · "+d.toFixed(2)+" m · confirma la ruta para viajar.";controls();}
    function choose(hit, description) {
      previewHit = description ? hit : null;
      selection = null;
      choices.textContent = "";
      choices.hidden = true;
      if (description) {
        const { q, r } = hit;
        const targets = area.destinations.get(q + "," + r);
        if (targets?.length > 1) {
          choices.hidden = false;
          append(choices, "option", "", "Elige destino");
          const labels = targets.map(target => target.name + " · " + target.meters.toFixed(2) + " m");
          const ordinals = new Map();
          for (const label of labels) {
            const ordinal = (ordinals.get(label) ?? 0) + 1;
            ordinals.set(label, ordinal);
            const tied = labels.indexOf(label) !== labels.lastIndexOf(label);
            append(choices, "option", "", tied ? label + " (" + ordinal + ")" : label);
          }
          choices.onchange = () => {
            if (!canChoose()) return;
            const target = targets[choices.selectedIndex - 1];
            selection = target ? { q, r, toNodeId: target.id } : null;
            updateEstimate();
            controls();
          };
        } else {
          selection = { q, r, toNodeId: targets?.[0].id ?? null };
        }
      }
      controls();
    }

    async function prepareLocalPreview(inspection) {
      if(typeof localPreview!=="function"||(inspection?!canChoose()||!localPreviewDm||!localPick:!canExploreCurrent()))return;
      try{checkCurrent();}catch{return;}
      preparing=true;controls();info.textContent="Preparando HEX local de 500 m…";
      try {
        const result=await localPreview({inspection,...(inspection?{point:{worldId:identity.worldId,atlasVersion:identity.atlasVersion,x:localPick.x,z:localPick.z}}:{}),signal});
        if(signal.aborted||failed)return;checkCurrent();
        if(result?.ok&&result.previewOnly===false&&!inspection&&typeof result.open==='function'){
          localPlay=result.open({container:root,coveredPanel:panel,onExit:out=>{localPlay=null;preparing=false;if(!signal.aborted&&!failed){info.textContent=out.current?(out.lugar?'Descubriste: '+out.lugar.name+'. ':'')+'Has vuelto al mapa. El viaje y el reloj siguen intactos.':'Exploración cerrada: sesión desactualizada.';controls();if(out.lugar&&out.current)redraw?.().catch(()=>{});}}});
        }else if(result?.ok&&result.previewOnly===true) {
          info.textContent="HEX local preparado · "+(result.areaM2/10000).toFixed(2)+" ha · "+result.owners+" sectores · "+result.active+" nativos activos · "+result.roadM.toFixed(1)+" m de rutas. Vista previa de terreno; no se ha entrado ni avanzado el reloj."+(result.surfaceMaterialUnavailable?" "+result.sourceCategoryName+": relieve de prueba; material y vegetación no disponibles.":result.categoricalTerrainOnly?" Relieve de prueba, vegetación no disponible.":"")+(result.waterPilot?" Río de prueba: niveles y profundidad estimados; puente no disponible.":"");
        }else{
          const reason=result?.reason,sourceReason=result?.sourceReason;
          info.textContent=(reason==="settlement_partition_not_admitted"?"Asentamiento pendiente de integración.":sourceReason==="wet_raster_requires_water_terrain"||sourceReason==="river_requires_native_water_corridor"?"Este HEX requiere terreno acuático.":reason==="native_climate_unsupported"?"Bioma y clima aún no compatibles.":reason==="water_spawn_dry_only"?"No se puede entrar desde el agua; busca una orilla seca.":reason==="exact_spawn_not_supported"?"El punto actual no tiene apoyo seguro para el personaje.":reason==="unsupported_local_source"||sourceReason==="categorical_terrain_host_denied"?"Terreno regional no compatible en este HEX.":reason==="host_denied"?"Inspección no autorizada.":"HEX local no disponible.")+" No se ha movido al personaje.";
        }
      }catch{if(!signal.aborted&&!failed)info.textContent="No se pudo preparar el HEX local. No se ha movido al personaje.";}
      finally{if(!localPlay){preparing=false;if(!signal.aborted&&!failed)controls();}}
    }

    async function transact(begin) {
      if (!view || signal.aborted || failed || stale || preparing || committing ||
          (begin ? !canChoose() || !selection : snapshot.progress?.status !== "moving")) return;
      const expectedRevision = snapshot.revision;
      const action = begin ? null : moveAction();
      let receipt;
      try {
        checkCurrent();
        let routeId = snapshot.progress?.routeId;
        if (begin) {
          preparing = true;
          controls();
          info.textContent = "Preparando ruta…";
          const route = await journeyHandle.prepare({ ...selection }, signal);
          if (signal.aborted || failed) return;
          checkCurrent();
          if (!route?.id || (route.toNodeId ?? null) !== selection.toNodeId||selection.metricPoint&&(route.polyline?.at(-1)?.x!==selection.metricPoint.x||route.polyline?.at(-1)?.z!==selection.metricPoint.z)) throw new Error("Ruta incompatible");
          routeId = route.id;
        }
        preparing = false;
        committing = true;
        controls();
        const operationId = globalThis.crypto.randomUUID();
        receipt = begin ? await hexApi.beginHexJourney({ operationId, expectedRevision, routeId })
          : await hexApi.applyHexAction({ operationId, expectedRevision, action });
        if (failed || signal.aborted) return;
        const current = readSnapshot();
        if (receipt?.operationId !== operationId || receipt.revision !== expectedRevision + 1 ||
            current.revision !== receipt.revision || current.progress?.routeId !== routeId ||
            receipt.progress?.status !== current.progress.status || receipt.nodeId !== session.nodeId ||
            current.position.x !== receipt.position?.x || current.position.z !== receipt.position.z) {
          stale = true;
          throw new Error("Recibo incompatible");
        }
        snapshot = current;
        if (current.progress.status === "arrived") node = map.nodeById.get(session.nodeId);
        area.away = inTransit(current, session) || !node || node.visible === false ||
          node.known === false || node.authorized === false;
        updateHeader(area.away);
        if (closeRequested) return;
        selection = null;
        previewHit = null;metricPick=null;
        choices.hidden = true;
        showProgress(receipt);
        info.textContent = begin ? "Ruta confirmada." : "Viaje actualizado.";
        updateEstimate();
        if (!begin) {
          area.point = receipt.position;
          area.center = hex.metricToAxial(area.point.x, area.point.z);
          setHero(receipt.position);
          resize();
          if (current.progress.status === "arrived" && !failed) {
            await refresh(map, true);
            checkCurrent();
            resize();
          }
        }
      } catch {
        if (signal.aborted || failed) return;
        if (receipt) stale = true;
        try { checkCurrent(); } catch { stale = true; }
        info.textContent = stale ? "Vuelve a abrir el mapa para actualizar el viaje." : "No se pudo completar el viaje.";
      } finally {
        preparing = committing = false;
        if (closeRequested) close();
        else if (!signal.aborted && !failed) controls();
      }
    }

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
      if (committing) {
        closeRequested = true;
        return;
      }
      localPlay?.close('map_close');localPlay=null;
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
        if (localPlay?.ownsEscape) return; // dentro del HEX, Escape es del juego
        event.preventDefault();
        event.stopPropagation();
        if(localPlay)localPlay.close('return');else close();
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
      if (!view || signal.aborted || (pilot && !canChoose())) return;
      try {
        const rect = canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        if (!(x >= 0 && y >= 0 && x < rect.width && y < rect.height)) return;
        const hit = view.pick(x * canvas.clientWidth / rect.width, y * canvas.clientHeight / rect.height);
        const description = preview(hex, area, hit, pilot ? moveAction() : null);
        info.textContent = description || hint;
        if (pilot) {localPick=localPreviewDm&&hit&&Number.isFinite(hit.x)&&Number.isFinite(hit.z)?{x:hit.x,z:hit.z}:null;metricPick=metricSelection(hit);choose(hit, description);if(metricPick&&!description)info.textContent="Punto dentro del HEX actual; puedes preparar un viaje local."; }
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
      const scale = Math.min(width / projectedWidth, height / projectedHeight) * (pilot ? 0.6 : 0.45);
      return { width, height, zoom: scale * 5.5 / height };
    }

    function resize() {
      if (!view || signal.aborted) return;
      try {
        if (pilot) layoutPilot();
        const { width, height, zoom } = size();
        view.resize(width, height);
        view.setView({ zoom });
        view.render();
      } catch {
        fail();
      }
    }

    function setHero({ x, z }) {
      if (typeof makeMiniature === "function" && typeof releaseMiniature === "function" && heroId != null) {
        view.setTokens([{ id: heroId, appearanceKey: heroId, x, z, visible: true }]);
      }
    }

    async function refresh(worldMap, publicMap) {
      if (pilot && (!node || node.visible === false || node.known === false || node.authorized === false)) {
        throw new Error("Nodo desconocido");
      }
      const next = await neighborhood(hex, source, node, signal, worldMap, knownCells, publicMap, session, snapshot,
        await towns, typeof places === "function" ? places() : null);
      if (signal.aborted || failed) return;
      area = next;
      if (pilot) checkCurrent();
      if (session != null) updateHeader(area.away);
      const miniature = typeof makeMiniature === "function" && typeof releaseMiniature === "function";
      const visibleFeatures = publicFeatures(features, area.knownPoint, area.settlements);
      view?.dispose();
      view = null;
      view = atlas.create({ THREE, canvas, hex, ...area.origin, ...size(), landscape: true,
        getCell: area.getCell, terrainDetail: {
          ...area.terrainDetail, fitRegion: true,
          ...(pilot ? { toonLandscape: true, coastFoam: true, organicForest: true, boardEdge: true } : {})
        },
        ...(visibleFeatures ? { features: visibleFeatures } : {}),
        ...(miniature ? { makeMiniature, releaseMiniature } : {}) });
      setHero(area.point);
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
        if (pilot) {
          if (!map || typeof journeyHandle.prepare !== "function" ||
              typeof hexApi?.beginHexJourney !== "function" || typeof hexApi.applyHexAction !== "function") {
            throw new Error("Viaje incompatible");
          }
          snapshot = readSnapshot();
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
        redraw = () => refresh(worldMap, publicMap);
        await redraw();
        if (signal.aborted) return false;
        if (pilot) {
          report = append(panel, "div", info.style.cssText);
          info.style.maxHeight = "3em";
          info.style.overflow = "auto";
          actions = append(panel, "div", info.style.cssText + ";display:flex;flex-wrap:wrap;justify-content:center;gap:6px;max-height:26%;overflow:auto");
          const selectStyle = "max-width:100%;min-height:34px;padding:4px";
          choices = append(actions, "select", selectStyle + ";max-width:min(100%,220px)");
          choices.hidden = true;
          pace = append(actions, "select", selectStyle);
          pace.setAttribute("aria-label", "Ritmo");
          for (const [value, { label, mph }] of Object.entries(paces)) {
            append(pace, "option", "", `${label} · ${mph} mph`).value = value;
          }
          pace.value = "normal";
          duration = append(actions, "select", selectStyle);
          duration.setAttribute("aria-label", "Duración");
          for (const minutes of [10, 30, 60]) {
            append(duration, "option", "", minutes + " min").value = String(minutes);
          }
          duration.value = "10";
          pace.onchange = duration.onchange = updateEstimate;
          confirm = append(actions, "button", back.style.cssText, "Confirmar ruta");
          advance = append(actions, "button", back.style.cssText);
          updateEstimate();
          confirm.type = advance.type = "button";
          confirm.addEventListener("click", () => transact(true));
          metricButton=append(actions,"button",back.style.cssText,"Viajar al punto elegido");metricButton.type="button";metricButton.addEventListener("click",choosePoint);
          advance.addEventListener("click", () => transact(false));
          if(typeof localPreview==="function"){
            localCurrentButton=append(actions,"button",back.style.cssText,"Explorar HEX actual (preparar)");localCurrentButton.type="button";localCurrentButton.addEventListener("click",()=>prepareLocalPreview(false));
            if(localPreviewDm){localDmButton=append(actions,"button",back.style.cssText,"Inspeccionar HEX local (DM)");localDmButton.type="button";localDmButton.addEventListener("click",()=>prepareLocalPreview(true));}
          }
          showProgress();
          controls();
          resize();
          if (failed) return false;
        }
        if (signal.aborted) return false;
        view.render();
        status.style.display = "none";
        canvas.addEventListener("click", select);
        win.addEventListener("resize", resize);
        if (win.ResizeObserver) {
          observer = new win.ResizeObserver(resize);
          observer.observe(stage);
          if (pilot) observer.observe(panel);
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
