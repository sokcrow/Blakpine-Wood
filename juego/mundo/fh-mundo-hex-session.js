(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else if (typeof define === "function" && define.amd) {
    define([], factory);
  } else {
    root.FHMundoHexSession = factory();
  }
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const calibrationId = "eirden21-scale4687.5-v2";
  const prefix = "campo-v1/" + calibrationId + "/";
  const nodePrefix = "campo-nodo-v2/" + calibrationId + "/";
  const pointPrefix = "campo-punto-v1/" + calibrationId + "/";
  const identity = { worldId: "eirden", atlasVersion: "1" };
  const maxRoutes = 16;
  const maxTiles = 16;
  const tileSize = 128;
  const columns = 12;
  const rows = 8;

  function check(valid, reason) {
    if (!valid) throw new RangeError("Ruta de campo inválida: " + reason);
  }

  function decode(id) {
    check(typeof id === "string" && id.length <= 1024, "identificador");
    const targeted = id.startsWith(nodePrefix),pointed=id.startsWith(pointPrefix);
    check(targeted || pointed || id.startsWith(prefix), "prefijo");
    const payload = id.slice(pointed?pointPrefix.length:targeted ? nodePrefix.length : prefix.length);
    const values = JSON.parse(payload);
    check(Array.isArray(values) && values.length === (targeted||pointed ? 8 : 6) &&
      (values[5] !== null) === targeted && JSON.stringify(values) === payload, "formato");
    return values;
  }

  function routeTiles(ids, { hex, calibration, map }) {
    check(Array.isArray(ids) && ids.length <= maxRoutes, "lista");
    check(calibration?.version === 1 && calibration.worldId === identity.worldId &&
      calibration.atlasVersion === identity.atlasVersion && calibration.calibrationId === calibrationId &&
      calibration.metersPerAtlasUnit === 4687.5 && calibration.orientation === 0 &&
      calibration.origin?.x === 80 && calibration.origin.y === 72 &&
      calibration.centerSpacingMeters === 4828.032 && hex?.CENTER_DISTANCE_M === 4828.032 &&
      calibration.source?.sha256 === "9e7cb3e05c39d3dd98326c3c32fc83baca57516a6b398c2a8c7c6e487d17a969", "calibración");
    const meta = map?.world?.meta;
    check(meta?.id === "eirden" && meta.mode === "eirden" && meta.version === 1 &&
      typeof map.nodeById?.get === "function", "mapa");
    const projection = hex.calibrate(calibration);
    const indices = new Set();

    function nodePosition(id) {
      check(typeof id === "string" && id.trim().length > 0, "identificador de nodo");
      const node = map.nodeById.get(id);
      check(node?.id === id, "nodo desconocido");
      return hex.projectAtlas(projection, { ...identity, x: node.x, y: node.y });
    }

    function raster(x, z) {
      check(Number.isFinite(x) && Number.isFinite(z), "coordenadas");
      const point = hex.unprojectAtlas(projection, { ...identity, x, z });
      check(point.x >= 0 && point.x <= columns * tileSize - 1 &&
        point.y >= 0 && point.y <= rows * tileSize - 1, "fuera del atlas");
      return point;
    }

    // Redondeo hacia fuera y una celda adicional a cada lado del tramo.
    function tileRange(a, b, count) {
      const low = Math.floor(Math.min(a, b)) - 1;
      const high = Math.ceil(Math.max(a, b)) + 1;
      return [Math.max(0, Math.floor(low / tileSize)),
        Math.min(count - 1, Math.floor(high / tileSize))];
    }

    for (let i = 0; i < ids.length; i++) {
      const [x, z, from, q, r, to, endX, endZ] = decode(ids[i]),pointed=ids[i].startsWith(pointPrefix);
      const start = raster(x, z);
      if (from !== null) {
        const origin = nodePosition(from);
        check(origin.x === x && origin.z === z, "origen");
      }
      check(Number.isSafeInteger(q) && Number.isSafeInteger(r), "coordenadas axiales");
      const distance = hex.hexDistance(hex.metricToAxial(x, z), { q, r });
      check(distance === 1 || (distance === 0 && (to !== null||pointed)), "hexágono no vecino");
      const end = pointed?{x:endX,z:endZ}:to === null ? hex.axialToMetric(q, r) : nodePosition(to);
      if (to !== null||pointed) {
        check(end.x === endX && end.z === endZ && (x !== endX || z !== endZ), "destino");
        const target = hex.metricToAxial(end.x, end.z);
        check(target.q === q && target.r === r, "hexágono del nodo");
      }
      const finish = raster(end.x, end.z);
      const [left, right] = tileRange(start.x, finish.x, columns);
      const [top, bottom] = tileRange(start.y, finish.y, rows);
      for (let ty = top; ty <= bottom; ty++) {
        for (let tx = left; tx <= right; tx++) {
          indices.add(ty * columns + tx);
          check(indices.size <= maxTiles, "demasiadas teselas");
        }
      }
    }
    return Array.from(indices).sort((a, b) => a - b).map(index => ({
      tx: index % columns, ty: Math.floor(index / columns)
    }));
  }

  async function open({ map, catalogs, saved, engine, travel, hex, providerFactory, carga,
    terrain, baseUrl, fetch, sha256, clock, market, persist, signal, Red }) {
    signal?.throwIfAborted();
    const snapshot = structuredClone(saved);
    if (snapshot != null) {
      check(snapshot.worldId === identity.worldId && snapshot.mode === "eirden" &&
        typeof snapshot.nodeId === "string" && map.nodeById.get(snapshot.nodeId)?.id === snapshot.nodeId,
        "partida de Eirden");
      if (Object.hasOwn(snapshot, "hexJourney")) {
        check(snapshot.hexJourney?.calibrationId === calibrationId, "calibración de partida");
      }
    }

    const ids = routeIds(snapshot?.hexJourney);
    return withSource({ carga, terrain, baseUrl, fetch, sha256, signal }, async (source, dispose, isDisposed) => {
      const calibration = source.calibration;
      const context = { hex, calibration, map };
      const tiles = routeTiles([...ids], context);
      await source.loadTiles(tiles, { signal });
      signal?.throwIfAborted();
      const provider = providerFactory.create({ hex, calibration, map, sampler: source.sampler });
      for (const id of ids) check(provider.routeById(id)?.id === id, "ruta no canónica");
      signal?.throwIfAborted();
      const options = {
        map, catalogs, saved: snapshot, engine, travel, clock, market, hex: provider,
        startNodeId: "PB-MUI1"
      };
      let restoring = true;
      if (typeof persist === "function") {
        options.persist = record => !restoring && !isDisposed() && persist(record);
      }
      const session = await Red.openWorld(options);
      signal?.throwIfAborted();
      restoring = false;
      const hexApi = session;
      const prepare = createPrepare({ source, provider, session, hexApi, context, signal, isDisposed });
      return Object.freeze({ session, hexApi, source, provider, prepare, dispose });
    });
  }

  function routeIds(journey) {
    const ids = new Set();
    if (journey?.progress) ids.add(journey.progress.routeId);
    if (journey?.offroad !== undefined) {
      check(Array.isArray(journey.offroad), "historial de campo");
      for (const arrival of journey.offroad) {
        ids.add(arrival?.routeId);
        check(ids.size <= maxRoutes, "lista");
      }
    }
    if (journey?.previous != null) ids.add(journey.previous.routeId);
    return ids;
  }

  async function withSource({ carga, terrain, baseUrl, fetch, sha256, signal }, connect) {
    signal?.throwIfAborted();
    let source;
    source = await carga.open({
      baseUrl, sha256, terrain, capacity: maxTiles,
      fetch: signal && typeof fetch === "function"
        ? (url, options = {}) => fetch(url, source ? options : { ...options, signal })
        : fetch
    });
    let disposed = false;
    function dispose() {
      if (disposed) return;
      disposed = true;
      signal?.removeEventListener("abort", dispose);
      source.dispose();
    }

    try {
      signal?.throwIfAborted();
      signal?.addEventListener("abort", dispose, { once: true });
      return await connect(source, dispose, () => disposed);
    } catch (error) {
      dispose();
      throw error;
    }
  }

  function createPrepare({ source, provider, session, hexApi, context, signal, isDisposed }) {
    // Una nueva selección puede invalidar la caché anterior. El llamador
    // debe revalidar la ruta antes de begin porque prepare no fija las teselas.
    let preparing = false;
    async function prepare(selection, requestSignal) {
      check(!preparing, "preparación en curso");
      preparing = true;
      try {
        return await prepareRoute(selection, requestSignal);
      } finally {
        preparing = false;
      }
    }

    async function prepareRoute({ q, r, toNodeId = null, metricPoint=null }, requestSignal) {
      function checkActive() {
        signal?.throwIfAborted();
        requestSignal?.throwIfAborted();
        check(!isDisposed() && !session.busy, "sesión no disponible");
      }
      checkActive();
      const snapshot = hexApi.hexSnapshot();
      const { revision, position: { x, z }, progress } = snapshot;
      check(progress == null || progress.status === "arrived", "viaje activo");
      const status = progress?.status;
      const routeId = progress?.routeId;
      const destination = snapshot.toNodeId;
      const nodeId = session.nodeId;
      check(Number.isFinite(x) && Number.isFinite(z) && Number.isSafeInteger(q) &&
        Number.isSafeInteger(r), "coordenadas");
      const origin = nodeId == null ? null : provider.nodePosition(nodeId);
      const from = origin?.x === x && origin.z === z ? nodeId : null;
      const values = [x, z, from, q, r, toNodeId];
      const pointed=metricPoint!==null;check(!pointed||(toNodeId===null&&Object.keys(metricPoint).sort().join(",")==="x,z"&&Number.isFinite(metricPoint.x)&&Number.isFinite(metricPoint.z)),"punto métrico");
      if(pointed)values.push(metricPoint.x,metricPoint.z);
      else if (toNodeId !== null) {
        const end = provider.nodePosition(toNodeId);
        values.push(end.x, end.z);
      }
      const id = (pointed?pointPrefix:toNodeId === null ? prefix : nodePrefix) + JSON.stringify(values);
      const ids = routeIds(snapshot);
      ids.add(id);
      const tiles = routeTiles([...ids], context);
      await source.loadTiles(tiles, { signal: requestSignal ?? signal });
      checkActive();
      const current = hexApi.hexSnapshot();
      check(current.revision === revision && session.nodeId === nodeId &&
        current.progress?.status === status && current.progress?.routeId === routeId &&
        current.toNodeId === destination &&
        current.position.x === x && current.position.z === z, "sesión desactualizada");
      const route = provider.routeById(id);
      check(route?.id === id, "ruta no canónica");
      return route;
    }

    return prepare;
  }

  // El handle pertenece a la sesión Red, no al overlay. Tras dispose no se
  // vuelve a vincular la misma sesión.
  async function bind({ session, hex, providerFactory, carga, terrain, baseUrl, fetch, sha256, signal }) {
    signal?.throwIfAborted();
    const map = session?.map;
    check(typeof session?.enableHex === "function" && !session.busy, "sesión");
    return withSource({ carga, terrain, baseUrl, fetch, sha256, signal }, (source, dispose, isDisposed) => {
      const calibration = source.calibration;
      const context = { hex, calibration, map };
      routeTiles([], context);
      const provider = providerFactory.create({ ...context, sampler: source.sampler });

      signal?.throwIfAborted();
      const hexApi = session.enableHex(provider);
      const prepare = createPrepare({ source, provider, session, hexApi, context, signal, isDisposed });
      return Object.freeze({ session, hexApi, source, provider, prepare, dispose });
    });
  }

  async function restoreCampaign({ dataUrl, MAP, PT, storage, saved, restoreId, ...openOptions }) {
    const { fetch, signal } = openOptions;
    signal?.throwIfAborted();
    const clone = structuredClone(saved === undefined ? PT.worldRead(storage, restoreId) : saved);
    check(clone?.worldId === identity.worldId && clone.mode === "eirden" &&
      typeof clone.nodeId === "string" && Object.hasOwn(clone, "hexJourney") &&
      clone.hexJourney?.calibrationId === calibrationId, "partida de Eirden");

    const [schema, settlements, blacksmith, fish, actions, publicWorld] = await Promise.all([
      "world_map.schema.json", "settlements.json", "blacksmith.json", "fishing_fish.json", "fishing_actions.json",
      "worlds/eirden/world_map.json"
    ].map(async file => {
      const url = new URL(file, dataUrl);
      const response = await fetch(url.href, { signal });
      signal?.throwIfAborted();
      if (!response.ok) throw new Error("No se pudo cargar " + url.pathname + " (HTTP " + response.status + ").");
      return response.json();
    }));
    signal?.throwIfAborted();
    check(publicWorld?.meta?.id === identity.worldId && publicWorld.meta.mode === "eirden" && publicWorld.meta.version === 1 &&
      Array.isArray(publicWorld.nodes) && publicWorld.nodes.some(node => node?.id === clone.nodeId), "partida de Eirden");
    const world = structuredClone(publicWorld);
    const catalogs = { schema, settlements, blacksmith, fish, fishing: { ...actions, fish } };
    for (const node of world.nodes) {
      if (node.type !== "ciudad") continue;
      const profile = Object.hasOwn(world.economyProfiles, node.economyProfileId)
        ? world.economyProfiles[node.economyProfileId] : null;
      if (profile?.blacksmithTier) continue;
      const id = "armeria-" + node.id;
      Object.defineProperty(world.economyProfiles, id, {
        value: { ...profile, blacksmithTier: "city_swordsmith" }, enumerable: true, configurable: true
      });
      node.economyProfileId = id;
    }
    const map = MAP.build(world, schema);
    return open({
      ...openOptions, map, catalogs, saved: clone, baseUrl: new URL("worlds/eirden/", dataUrl),
      persist: record => PT.worldSave(storage, record)
    });
  }

  return Object.freeze({ routeTiles, open, bind, restoreCampaign });
});
