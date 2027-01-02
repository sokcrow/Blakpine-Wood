/* Lumen · «Campo de pruebas» — la partida: quién camina, los controles de móvil y PC, y lo que se lee en pantalla. */
(function (root) {
  'use strict';
  const F = root.FHMundoForma, Ar = root.FHMundoArnes, M = root.FHMundoPaso, C = root.FHMundoCuerpo, L = root.FHMundoLugar, V = root.FHMundoVista, E = root.FHMundoEfectos, O = root.FHMundoOjos, S = root.FHMundoFunda, N = root.FHMundoGente, Gesto = root.FHMundoGesto, Abrigo = root.FHMundoAbrigo, Calor = root.FHMundoCalor, Aldea = root.FHMundoAldea, Gentio = root.FHMundoGentio, B = root.FHMundoVida, T = root.FHMundoRutina, SKY = root.FHMundoCielo, RZ = root.FHMundoRazas, PT = root.FHMundoPartida, D = root.FHMundoDuelo, FREE = '·libre', A = root.FHDndActors, doc = root.document, {sin, cos, hypot, atan2, min, max, abs, PI, floor, round} = Math;
  const el = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }, sign = v => (v < 0 ? '−' : '+') + abs(v), clamp = (v, a, b) => max(a, min(b, v));
  const KEY = 'lumen.campo.heroe', READY = [
    {name: 'Bruna', fem: true, job: 'Guerrera', classId: 'fighter', speciesId: 'human', armorId: 'chain-mail', weaponId: 'longsword', str: 16, dex: 12, prof: 3, athletics: 1, cha: 12, wis: 12, int: 10},
    {name: 'Nim', job: 'Pícaro', cha: 14, persuasion: 1, tools: 1, classId: 'rogue', speciesId: 'halfling', armorId: 'leather', weaponId: 'rapier', str: 8, dex: 18, prof: 3, acrobatics: 1, stealth: 2, wis: 12, int: 13, perception: 1},
    {name: 'Edda', fem: true, job: 'Maga', classId: 'wizard', speciesId: 'elf', armorId: 'none', weaponId: 'quarterstaff', str: 8, dex: 14, prof: 3, wis: 12, int: 17, perception: 1},
    {name: 'Korgan', job: 'Bárbaro', classId: 'barbarian', speciesId: 'half-orc', armorId: 'none', weaponId: 'greataxe', str: 20, dex: 14, prof: 4, athletics: 1, speed: 40, wis: 10, int: 8}
  ];
  const read = () => { try { return JSON.parse(root.localStorage.getItem(KEY) || 'null'); } catch { return null; } }, write = v => { try { root.localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* sin almacén se juega igual */ } };

  // Los personajes hechos en el creador, además del que se está usando.
  const CAST = 'lumen.heroes', cast = () => { try { const v = JSON.parse(root.localStorage.getItem(CAST) || '[]'); return Array.isArray(v) ? v.filter(h => h && typeof h.name === 'string') : []; } catch { return []; } }, keepCast = v => { try { root.localStorage.setItem(CAST, JSON.stringify(v.slice(0, 12))); } catch { /* sin almacén dura lo que la partida */ } };

  // Con qué ojos y qué memoria anda un personaje. Una ficha guardada antes de esto toma lo que le falta de la lista.
  const wits = h => { const base = READY.find(r => r.name === h.name) || {}, g = {wis: 10, int: 10, perception: 0, ...base, ...h}; return {passive: h.passive ?? 10 + O.mod(g.wis) + (g.prof || 2) * (g.perception || 0), int: g.int, darkvision: h.darkvision ?? RZ.darkvision(h)}; };

  // Los lugares que se pueden visitar. El campo de pruebas sigue ahí, con una zona para cada movimiento.
  const MAPS = {puerto: () => root.FHMundoPuerto, odhar: () => root.FHMundoOdhar, villa: () => root.FHMundoVilla, campo: () => root.FHMundoCampo, mundo: () => root.FHMundoAbierto?.mapa()}, WHERE = 'lumen.mundo.lugar';
  // Un lugar por su nombre: los escritos a mano, o una villa generada, que se arma de su receta.
  const mapOf = id => Object.hasOwn(MAPS, id) ? MAPS[id]() : Aldea?.from(id) || null, HAMLETS = 'lumen.villas', hamlets = () => { try { const v = JSON.parse(root.localStorage.getItem(HAMLETS) || '[]'); return Array.isArray(v) ? v.filter(k => Aldea?.read(k)).slice(0, 8) : []; } catch { return []; } }, remember = id => { if (Aldea?.read(id)) try { root.localStorage.setItem(HAMLETS, JSON.stringify([id, ...hamlets().filter(k => k !== id)].slice(0, 8))); } catch { /* sin almacén dura lo que la visita */ } }, TREK = 180;
  /* Una partida que se quedó a medio viaje en el mapa HEX viejo abre el mundo a pie. Su registro no se toca. */
  function viajeViejo(storage) { try { const s = PT.worldRead(storage || root.localStorage); return s && Object.hasOwn(s, 'hexJourney') ? s : null; } catch { return null; } }
  // La primera vez, la bolsa, la carga y la hora se copian de donde estaba; lo que el mundo a pie ya tenga se queda.
  function pasaAlMundo(s, storage) {
    try {
      const de = storage.getItem(WHERE) || 'odhar', pon = (que, v) => { if (v && storage.getItem('lumen.mundo.' + que) === null) storage.setItem('lumen.mundo.' + que, v); };
      const suya = de && de !== 'mundo' ? k => storage.getItem(`lumen.${de}.${k}`) : () => null;
      pon('mercado', s.traveler ? JSON.stringify(s.traveler) : suya('mercado')); pon('carga', suya('carga')); pon('cielo', suya('cielo'));
    } catch (error) { console.warn('[Lumen] No se pudo copiar la bolsa al mundo a pie', error); }
  }
  let aBordo = null; // si la ventana se rehace contigo en la carreta, sigues arriba
  function chosen() { let id = new URLSearchParams(root.location.search).get('mapa'); if (!id && viajeViejo()) id = 'mundo'; try { id ||= root.localStorage.getItem(WHERE); } catch {} return id && mapOf(id) || MAPS.odhar() || root.FHMundoCampo; }
  const rehearsalPlacement=new WeakMap();
  function visit(id, options = {}) {
    let rehearsalOptions=null;
    if(Object(options)===options&&'nativeRehearsalTicket' in options){
      const t=Object.getOwnPropertyDescriptor(options,'nativeRehearsalTicket'),r=Object.getOwnPropertyDescriptor(options,'road'),old=root.FHMundo;
      if(!t||!Object.hasOwn(t,'value')||!t.value||!r||!Object.hasOwn(r,'value')||!r.value||r.value.id!==id||['session','atlas','journey','qa','qaSettlementVariant','qaStorage'].some(k=>k in options)||worldTransition||!old?.live||old.worldSession||old.routeContext||old.party||old.room||old.mounted||old.combate?.on)return false;
      rehearsalOptions=root.FHMundoProceduralRehearsalNative?.takePlacement(id,r.value,t.value);if(!rehearsalOptions)return false;
    }
    if (Object(options) === options && ('qaSettlementVariant' in options || 'qaStorage' in options || 'qa' in options)) {
      return visitWorld(Object.getOwnPropertyDescriptor(options, 'session')?.value, {qa:options, source:id});
    }
    const {journey = false, session = null, atlas = false, report = '', road = null, who = null} = options;
    if (session) return visitWorld(session,{atlas,report});
    if (worldTransition) return false;
    const old = root.FHMundo;
    if (old?.worldSession?.busy || old?.routeContext || old?.hexContext) return false;
    if (old?.mounted) { old.disallowRide(); return false; }
    if (old?.map?.caravan && !road && !old.caravanArrived) return false;
    const next = road || mapOf(id);
    if (!next) return false;
    if (journey && old?.live && old.map.city && next.city && !old.travelWorld(id)) return false;
    if (old?.live) old.stop();
    try {
      // El mundo a pie está a prueba: no cambia dónde se quedó la partida.
      if (id !== 'mundo') root.localStorage.setItem(WHERE, id);
      if (!session && id !== 'mundo') root.localStorage.removeItem(PT.WORLD_ACTIVE);
      const url = new URL(root.location.href);
      url.searchParams.set('mapa', id);
      url.searchParams.delete('zona');
      root.history.replaceState(root.history.state, '', url.href);
    } catch {}
    const stage = doc.getElementById('mundo'), canvas = stage.querySelector('canvas');
    const hud = stage.querySelector('.m-hud'), note = hud.querySelector('.m-note');
    canvas.replaceWith(canvas.cloneNode(false));
    note?.replaceChildren();
    hud.replaceChildren(...(note ? [note] : []));
    remember(id);
    if(rehearsalOptions)rehearsalPlacement.set(next,rehearsalOptions);
    let scene;try{scene=root.FHMundo=start({map:next,who,worldSession:session,restoreWorld:false});}finally{rehearsalPlacement.delete(next);}
    if (atlas) scene.openAtlas(report);
    else if (report) scene.trato.note(report);
    return scene;
  }

  const modulesUrl = new URL('.', doc.currentScript?.src || doc.baseURI);
  let settlementModule;
  const layoutRequests = new Map();

  function loadWorldScript(file) {
    return new Promise((resolve,reject) => {
      const script = doc.createElement('script');
      script.src = new URL(file,modulesUrl);
      script.onload = resolve;
      script.onerror = () => { script.remove(); reject(new Error('No se pudo cargar '+file)); };
      doc.head.append(script);
    });
  }
  let hexModules;
  function loadHexModules() {
    hexModules ||= (async () => {
      for (const [name, file] of [
        ['FHMundoHex', 'fh-mundo-hex.js'],
        ['FHMundoAtlasTerreno', 'fh-mundo-atlas-terreno.js'],
        ['FHMundoAtlasCarga', 'fh-mundo-atlas-carga.js'],
        ['FHMundoAtlas3D', 'fh-mundo-atlas3d.js'],
        ['FHMundoHexOverlay', 'fh-mundo-hex-overlay.js'],
        ['FHMundoHexEscena', 'fh-mundo-hex-escena.js'],
        ['FHMundoHexLugares', 'fh-mundo-hex-lugares.js'],
        ['FHMundoEncuentros', 'fh-mundo-encuentros.js'],
        ['FHMundoCuevas', 'fh-mundo-cuevas.js'],
        ['FHMundoPobladoSitio', 'fh-mundo-poblado-sitio.js'],
        ['FHMundoHexMiniatura', 'fh-mundo-hex-miniatura.js']
      ]) {
        if (!root[name]) await loadWorldScript(file);
        if (!root[name]) throw new Error('No se pudo iniciar ' + file);
      }
    })().catch(error => { hexModules = null; throw error; });
    return hexModules;
  }
  // Los cuerpos de las criaturas de cueva pesan: se piden hasta que una va a aparecer.
  const BEAST_FILE = {'giant-spider': 'aranas', 'gelatinous-cube': 'cienos', 'ochre-jelly': 'cienos', 'black-pudding': 'cienos', mimic: 'mimico', 'giant-rat': 'cuadrupedos', 'black-bear': 'cuadrupedos', 'brown-bear': 'cuadrupedos', 'giant-crab': 'insectos', 'swarm-of-rats': 'enjambres', 'swarm-of-bats': 'enjambres'}, beastLoads = new Map();
  function beastFile(file) { if (!beastLoads.has(file)) beastLoads.set(file, loadWorldScript(`fh-mundo-bestias-${file}.js?v=20270102-bestias`).catch(error => { beastLoads.delete(file); throw error; })); return beastLoads.get(file); }
  // Solo se baja el archivo de la criatura que toca; los de láminas son los demás.
  const loadBeastBodies = kind => beastFile('cuerpo').then(() => Promise.all([beastFile('juego'), beastFile(BEAST_FILE[kind] || 'laminas')]));
  let localHexModules;
  function loadLocalHexModules() {
    localHexModules ||= (async () => {
      for (const [name,file] of [
        ['FHMundoBiomaExterior','fh-mundo-bioma-exterior.js'],
        ['FHMundoBosqueTempladoAlto','fh-mundo-bosque-templado-alto.js'],
        ['FHMundoBosqueProceduralNative','fh-mundo-bosque-procedural-native.js'],
        ['FHAstraHamletFamilyNativeSpec','fh-astra-hamlet-family-native-spec.js'],
        ['FHMundoHexLocalCalibration','fh-mundo-hex-local-calibration.js'],
        ['FHMundoAtlasLocalSource','fh-mundo-atlas-local-source.js'],
        ['FHMundoHexOwnerGridNative','fh-mundo-hex-owner-grid-native.js'],
        ['FHMundoAtlasRiverPilot','fh-mundo-atlas-river-pilot.js'],
        ['FHMundoAtlasRiverOwnerPilot','fh-mundo-atlas-river-owner-pilot.js'],
        ['FHMundoHexNativeOwnerWindow','fh-mundo-hex-native-owner-window.js'],
        ['FHMundoAtlasEcologyPolicy','fh-mundo-atlas-ecology-policy.js'],
        ['FHMundoAtlasSettlementPopulation','fh-mundo-atlas-settlement-population.js'],
        ['FHMundoHexLocalExploration','fh-mundo-hex-local-exploration.js'],
        ['FHMundoHexLocalPlay','fh-mundo-hex-local-play.js'],
        ['FHMundoAsentamiento','fh-mundo-asentamiento.js'],
        ['FHMundoRuinasProceduralNative','fh-mundo-ruinas-procedural-native.js']
      ]) {
        if (!root[name]) await loadWorldScript(file);
        if (!root[name]) throw new Error('No se pudo iniciar '+file);
      }
    })().catch(error => { localHexModules = null; throw error; });
    return localHexModules;
  }
  /* Parado en un HEX con villa, pueblo, puerto o ciudad: no hace falta el relieve certificado, porque el poblado trae su propio terreno. Sirve también donde hay río o costa.
     null si ahí no hay poblado, y entonces el HEX sigue su camino de siempre. */
  async function settlementHere(handle, alive, getPlayer, signal) {
    const p = handle.hexApi?.hexSnapshot?.()?.position, world = handle.session.map.world?.nodes ?? handle.session.map.nodes; if (!Number.isFinite(p?.x) || !Number.isFinite(p?.z)) return null;
    await loadHexModules(); const towns = await settlementCells(); if (!alive()) return null; const result = {ok:true, poblado:true, spawn:[p.x, 0, p.z], localFact:null}, sitio = hexPlace(result, world, towns, true); if (!sitio) return null;
    const now = () => { const q = handle.hexApi.hexSnapshot()?.position; return alive() && q?.x === p.x && q?.z === p.z; }, cell = (() => { try { return handle.source?.sampler?.getCellAtAtlas(p.x / 4687.5 + 80, p.z / 4687.5 + 72); } catch { return null; } })();
    result.localFact = {code:cell?.biome ?? 1, temperatureC:/frío|tundra/i.test(sitio.bioma) ? 3 : /desierto/i.test(sitio.bioma) ? 27 : /cálido/i.test(sitio.bioma) ? 23 : /seca/i.test(sitio.bioma) ? 18 : 13, elevationM:Number.isFinite(cell?.elevationMeters) ? cell.elevationMeters : 120}; result.checkCurrent = now; let used = false;
    return {ok:true, inspection:false, previewOnly:false, settlement:sitio.name, open({coveredPanel, onExit}) {
      if (used || !now()) throw Error('local_entry_expired'); const player = getPlayer?.(); if (!player?.bodyData || !player.who) throw Error('local_player_unavailable'); used = true;
      return openHexScene({result, map:handle.session.map, towns, clock:handle.session.clock(), coveredPanel, signal, onExit});
    }};
  }
  // The host owns the exact live handle; this callback is supplied only inside
  // the stock overlay. It prepares terrain without mounting a new scene.
  function localHexPreviewHost(getLiveHandle, allowDm, getPlayer) {
    return async ({inspection=false,point,signal}={}) => {
      if (inspection && !allowDm) return {ok:false,reason:'host_denied'};
      if (!inspection && point!==undefined) return {ok:false,reason:'remote_selection_denied'};
      signal?.throwIfAborted();
      const handle=getLiveHandle();
      if (!handle || handle.session.busy) return {ok:false,reason:'live_eirden_handle'};
      if (!inspection && !hexViewer()) { const q = await settlementHere(handle, () => getLiveHandle() === handle && !signal?.aborted && !handle.session.busy, getPlayer, signal); if (q) return q; }
      await loadLocalHexModules();
      signal?.throwIfAborted();
      if (getLiveHandle()!==handle) return {ok:false,reason:'stale_live_session'};
      const Local=root.FHMundoHexLocalCalibration, sha256=async bytes=>Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
      // An explicit local preview click authorizes this proposal, not a global
      // lattice migration or hidden-settlement roll.
      const calibration=await Local.calibrateAsync({worldId:'eirden',atlasVersion:'1',partitionVersion:'PROPOSED-local500-from-coarse-origin-v1',originMetric:[0,0],orientationRad:0,centerSpacingM:500,authorize:ref=>getLiveHandle()===handle&&!signal?.aborted&&ref.proposalOnly===true});
      const resolver=root.FHMundoHexLocalExploration.create({
        getLiveHandle, localCalibration:calibration, Local, ...(!inspection&&!hexViewer()?{woodsReachM:root.FHMundoHexEscena.WOODS/2}:{}), sourceFactory:root.FHMundoAtlasLocalSource,
        sourceOptions:{baseUrl:new URL('data/worlds/eirden/',modulesUrl).href,fetch:root.fetch.bind(root),sha256},
        authorize:request=>getLiveHandle()===handle&&!signal?.aborted&&request.journeyHandle===handle&&request.session===handle.session&&request.officialWorld===false&&request.inspection===inspection&&(!inspection||allowDm),
        resolvePolicy:request=>{
          // This preview requests terrain only. It neither rolls nor records
          // hidden sites; known official sites still prevent an empty claim.
          let seed=2166136261;for(const c of request.localCell.localHexId)seed=Math.imul(seed^c.charCodeAt(0),16777619);
          const sites=request.officialRefs.map(ref=>handle.session.map.nodeById.get(ref.id));
          const population=root.FHMundoAtlasSettlementPopulation.compose({hexId:request.localCell.localHexId,sites});
          if(!population.ok) return null;
          return {kind:population.siteCount?'settlement':'none',seed:seed>>>0,hiddenHamletOutcomes:[]};
        }
      });
      const towns=inspection?null:await settlementCells();
      const result=inspection?await resolver.inspectAtMetric({point,signal}):await resolver.prepare({signal});
      if(!result.ok)return {ok:false,reason:result.reason,sourceReason:result.sourceReason??null};
      if(!result.checkCurrent()||getLiveHandle()!==handle||signal?.aborted)return {ok:false,reason:'stale_live_session'};
      const summary={ok:true,inspection,owners:result.proof.ownerCount,areaM2:result.proof.areaM2,seams:result.proof.seams,roadM:result.proof.roadM,active:result.proof.activeNative.activeOwnerIds.length,terrainOnly:true,previewOnly:true,categoricalTerrainOnly:result.categoricalTerrainOnly===true,surfaceMaterialUnavailable:result.surfaceMaterialUnavailable===true,sourceCategoryName:result.sourceCategoryName??null,waterPilot:result.waterPilot===true};
      if(inspection)return summary;
      let used=false;return {...summary,previewOnly:false,open({container,coveredPanel,onExit}){
        if(used||getLiveHandle()!==handle||signal?.aborted||!result.checkCurrent())throw Error('local_entry_expired');
        const player=getPlayer?.();if(!player?.bodyData||!player.who)throw Error('local_player_unavailable');used=true;
        // El río sigue en su visor de prueba; lo seco se abre como cualquier otro lugar del juego.
        if(!result.waterPilot&&!hexViewer())return openHexScene({result,map:handle.session.map,towns,clock:handle.session.clock(),coveredPanel,signal,onExit});
        return root.FHMundoHexLocalPlay.mount({result,authorize:q=>q===result&&getLiveHandle()===handle&&!signal?.aborted,bodyData:player.bodyData,who:player.who,swimFt:player.swimFt,yaw:player.yaw,air:player.air,container,coveredPanel,signal,onExit});
      }};
    };
  }
  async function loadHexSession(signal) {
    await loadHexModules();
    for (const [name, file] of [
      ['FHMundoHexProveedor', 'fh-mundo-hex-proveedor.js'],
      ['FHMundoHexSession', 'fh-mundo-hex-session.js']
    ]) {
      signal?.throwIfAborted();
      if (!root[name]) await loadWorldScript(file);
      if (!root[name]) throw new Error('No se pudo iniciar ' + file);
    }
    signal?.throwIfAborted();
    return {
      fetch: root.fetch.bind(root),
      sha256: async bytes => Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256', bytes)),
        b => b.toString(16).padStart(2, '0')).join(''),
      hex: root.FHMundoHex, providerFactory: root.FHMundoHexProveedor,
      carga: root.FHMundoAtlasCarga, terrain: root.FHMundoAtlasTerreno
    };
  }
  async function restoreTaggedWorld(saved, {clock, market, signal, storage=root.localStorage}) {
    signal?.throwIfAborted();
    if (saved?.worldId !== 'eirden' || saved.mode !== 'eirden' || typeof saved.nodeId !== 'string' ||
        !Object.hasOwn(saved, 'hexJourney') || saved.hexJourney?.calibrationId !== 'eirden21-scale4687.5-v2') {
      throw new Error('Partida de Eirden inválida');
    }
    const dependencies = await loadHexSession(signal);
    return await root.FHMundoHexSession.restoreCampaign({
      dataUrl: new URL('data/', modulesUrl), MAP: root.FHMundoMapa, PT, storage, saved,
      ...dependencies,
      engine: root.FHMundoSimulacion, travel: root.FHMundoViaje, Red: root.FHMundoRed, clock, market, signal
    });
  }
  // ?hexVisor=1 conserva el visor de prueba anterior para comparar.
  function hexViewer() { return new URLSearchParams(root.location.search).get('hexVisor') === '1'; }

  function hexPlacesKnown() { return root.FHMundoHexLugares?.known(root.localStorage) || []; }
  // Casillas que ocupa cada pueblo o ciudad; sin el archivo, cada sitio ocupa solo la suya.
  let townRequest = null;
  function settlementCells() {
    return townRequest ||= root.fetch(new URL('data/worlds/eirden/settlement_cells.json', modulesUrl))
      .then(r => r.ok ? r.json() : null).then(v => v?.sites || null).catch(() => { townRequest = null; return null; });
  }
  // Una casilla con villa, pueblo, ciudad, puerto o fortaleza no recibe otro sitio; las demás, con posta o sin ella, deciden el suyo por semilla.
  // soloSitio: dice nada más si ahí hay un poblado, sin armar lo demás.
  function hexPlace(result, nodes, towns, soloSitio = false) {
    const hex = root.FHMundoHex, metric = root.FHMundoHexLugares.metric, cell = hex.metricToAxial(result.spawn[0], result.spawn[2]);
    const urban = Object.values(towns || {}).some(t => t.cells.some(c => c[0] === cell.q && c[1] === cell.r));
    const official = urban || nodes?.some(n => { if (n.type === 'posta' || !Number.isFinite(n.x) || !Number.isFinite(n.y)) return false; const c = hex.metricToAxial(...metric(n)); return c.q === cell.q && c.r === cell.r; });
    // Villas, pueblos, puertos y ciudades: el sitio que traza el motor de poblados. Lo arma openHexScene.
    const sitio = root.FHMundoPobladoSitio?.busca(nodes, towns, cell, n => hex.metricToAxial(...metric(n)));
    if (soloSitio) return sitio;
    if (sitio) { const air = root.FHMundoHexEscena.climate(result.localFact); return {id:'poblado-' + sitio.id, name:sitio.name, lugar:null, sitio, zone:air.zone, climateLocal:{climate:null, elevation:result.localFact.elevationM, temperatureC:air.temperatureC}}; }
    return official ? {...root.FHMundoHexEscena.place(result), lugar:null} : root.FHMundoHexLugares.place(result, {seed:'eirden', cell});
  }

  /* Abre el HEX encima del lugar en pausa y del mapa de viaje. Al volver, ambos siguen como estaban:
     lo que pase dentro vive en memoria, sin tocar la partida, el reloj ni la posición. */
  function openHexScene({result, map:atlasMap, towns, clock, coveredPanel, signal, onExit}) {
    const old = root.FHMundo, H = root.FHMundoHexEscena;
    if (worldTransition || !old?.live || old.hexContext || !result.checkCurrent()) throw new Error('El HEX ya no está disponible.');
    const stage = doc.getElementById('mundo'), below = [stage.querySelector(':scope > canvas'), stage.querySelector(':scope > .m-hud')];
    let canvas = below[0].cloneNode(false), hud = below[1].cloneNode(false), controller = new AbortController(), moving = null;
    const wait = el('p', 'm-help', 'Entrando al HEX…'), note = below[1].querySelector('.m-note');
    const display = coveredPanel.style.display;
    let scene = null, closed = false, shown = false, map = null;
    function close(reason = 'return') {
      if (closed) return;
      closed = true;
      signal?.removeEventListener('abort', cancel);
      try { carryOut(); } catch (error) { console.error('[Lumen HEX] traer', error); }
      try { moving?.(); if (scene) scene.stop(false); else controller.abort(); }
      catch (error) { console.warn('[Lumen HEX] cerrar', error); }
      finally {
        canvas.remove(); hud.remove(); wait.remove();
        for (const node of below) node.style.visibility = '';
        if (root.FHMundo === scene) root.FHMundo = old;
        coveredPanel.style.setProperty('display', display);
        worldTransition = false;
        onExit?.({reason, current:result.checkCurrent(), lugar:shown ? map.lugar : null});
      }
    }
    const cancel = () => close('cancelled');
    /* Cambia el HEX por su cueva, o al revés, con quien juega tal como va. Solo queda un mapa vivo:
       el otro se vuelve a armar por su semilla, para no cargar dos en la memoria del teléfono. */
    async function swap(next, context, message, mira = null) {
      if (moving || closed || !shown || worldTransition) return;
      const last = {scene, canvas, hud}, shade = el('div', '', message), turn = new AbortController(), snapshot = scene.routeSnapshot(); note_(scene);
      const view = canvas.cloneNode(false), face = hud.cloneNode(false);
      let fresh = null, done = false; worldTransition = true; scene.suspendAtlasScene(true);
      moving = () => { if (done) return; done = true; try { if (fresh) fresh.stop(false); else turn.abort(); } catch {} view.remove(); face.remove(); shade.remove(); worldTransition = false; moving = null; };
      shade.setAttribute('role', 'status'); shade.style.cssText = 'position:absolute;inset:0;z-index:60;display:grid;place-items:center;background:#0b0907;color:#f3e3c3;opacity:1;transform:none;max-width:none;border:0;border-radius:0'; stage.append(shade);
      view.style.visibility = face.style.visibility = 'hidden'; if (note) { const n = note.cloneNode(false); n.replaceChildren(); face.append(n); } stage.prepend(view, face);
      const timer = root.setTimeout(() => turn.abort(), 45000);
      try {
        await new Promise(resolve => root.requestAnimationFrame(() => root.setTimeout(resolve, 30))); // que se vea el aviso antes de armar
        if (done) return;
        const siguiente = await next(); if (done) return;
        fresh = start({map:siguiente, who:snapshot.hero, hexContext:{snapshot, back:() => close('return'), ...context}, restoreWorld:false, controller:turn, preparing:true});
        const late = new Promise(resolve => turn.signal.addEventListener('abort', () => resolve(false), {once:true}));
        if (!await Promise.race([fresh.sceneReady.then(v => v && fresh.poblado ? fresh.poblado.listo : v), late]) || !fresh.me) throw new Error('No se pudo abrir ese mapa.');
        if (done) return;
        done = true; moving = null; scene = fresh; canvas = view; hud = face; controller = turn;
        try { last.scene.stop(false); } catch (error) { console.warn('[Lumen HEX] cambio', error); }
        last.canvas.remove(); last.hud.remove(); shade.remove();
        canvas.style.visibility = hud.style.visibility = ''; root.FHMundo = scene; worldTransition = false;
        scene.suspendAtlasScene(false); scene.view.size(); scene.view.cam.pitch = .3; if (mira) Object.assign(scene.view.cam, mira);
      } catch (error) {
        if (done) return;
        console.error('[Lumen HEX]', error); moving?.(); root.FHMundo = last.scene; last.scene.suspendAtlasScene(false); 
      } finally { root.clearTimeout(timer); }
    }
    /* De la cueva se sale con lo que se encontró y como se quedó. Lo ya vencido y lo ya abierto se recuerda
       en este aparato por cueva, y se escribe junto con las cosas, para que ninguna de las dos quede sola. */
    const DEEDS = 'lumen.hex.cuevas', deeds = (() => { try { const v = JSON.parse(root.localStorage.getItem(DEEDS) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } })(); let began = null, dirty = false;
    const note_ = s => { const c = s.map.cave; if (!c) return; const all = new Set([...(Array.isArray(deeds[c.seed]) ? deeds[c.seed] : []), ...s.caveLog()]); if (all.size !== (deeds[c.seed]?.length || 0)) { deeds[c.seed] = [...all]; dirty = true; } };
    function carryOut() {
      if (!shown || !scene || !began) return; note_(scene); const now = scene.routeSnapshot(), same = k => JSON.stringify(now[k]) === JSON.stringify(began[k]);
      if (['purse', 'bag', 'life'].every(same)) { if (!dirty) return; } else old.bringBack(now, began);
      if (dirty) { const keys = Object.keys(deeds); for (const k of keys.slice(0, max(0, keys.length - 400))) delete deeds[k]; try { root.localStorage.setItem(DEEDS, JSON.stringify(deeds)); } catch {} }
    }
    const gate = () => map.lugar?.cueva;
    /* Un poblado se traza aparte y tarda un poco la primera vez. Todas sus casillas son un solo lugar que se carga por vista: de un distrito al otro se camina, sin volver al tablero. */
    const poblado = async sitio => { const d = await root.FHMundoPobladoSitio.abre(sitio, sitio.i, modulesUrl), {zone, climateLocal} = map; return {...d.lugar, lugar:null, sitio, zone, climateLocal, piezas:d.piezas}; };
    /* Por un registro se baja al drenaje y se sale por cualquier otro, en el punto de la calle que queda encima. */
    const sitioDe = (q, yaw) => ({spawn:[q.x, q.z], yaw}), bajo = (q, yaw) => swap(async () => { const d = await root.FHMundoPobladoSitio.baja(map.sitio, modulesUrl); return {...d.lugar, lugar:null, sitio:map.sitio, zone:map.zone, climateLocal:map.climateLocal, piezas:d.piezas, ...sitioDe(q, yaw)}; }, {sube:arriba}, 'Bajando al drenaje…'), arriba = (q, yaw) => swap(async () => ({...await poblado(map.sitio), ...sitioDe({x:q.x + .9, z:q.z}, yaw)}), outdoors(), 'Saliendo a la calle…');
    const outdoors = () => ({enter: gate() ? inside : null, ...(map.sitio && {baja:bajo})}), inside = () => swap(() => root.FHMundoCuevas.place({seed:gate().seed, id:map.id + '-cueva', zone:map.zone, climateLocal:map.climateLocal, level:root.FHMundoDuelo.levelOf(scene.hero || {}), done:deeds[gate().seed] || []}), {leave:outside}, 'Entrando a la cueva…');
    const outside = () => swap(() => ({...map, spawn:gate().out, yaw:gate().yaw}), outdoors(), 'Saliendo de la cueva…');
    const api = {close, get ownsEscape() { return shown; }};
    worldTransition = true;
    try {
      hud.className = 'm-hud'; canvas.inert = hud.inert = false;
      if (note) { const n = note.cloneNode(false); n.replaceChildren(); hud.append(n); }
      canvas.style.visibility = hud.style.visibility = 'hidden';
      wait.setAttribute('role', 'status'); coveredPanel.append(wait);
      signal?.addEventListener('abort', cancel, {once:true});
      const snapshot = old.routeSnapshot(); map = hexPlace(result, atlasMap.world?.nodes ?? atlasMap.nodes, towns);
      snapshot.sky = H.sky(snapshot.sky, clock, result.localFact); began = JSON.parse(JSON.stringify(snapshot));
      stage.prepend(canvas, hud);
      const timer = root.setTimeout(() => close('timeout'), 45000), abrir = () => {
      scene = start({map, who:snapshot.hero, hexContext:{snapshot, back:() => close('return'), ...outdoors()}, restoreWorld:false, controller, preparing:true});
      const late = new Promise(resolve => controller.signal.addEventListener('abort', () => resolve(false), {once:true}));
      Promise.race([scene.sceneReady.then(v => v && scene.poblado ? scene.poblado.listo : v), late]).then(loaded => {
        root.clearTimeout(timer);
        if (closed) return;
        worldTransition = false; // el permiso de un solo uso comprueba que nadie más esté cambiando de lugar
        if (!loaded || !scene.me || !(result.poblado ? result.checkCurrent() : root.FHMundoHexLocalExploration.claimPlayerCandidate(result))) return close('native_error');
        for (const node of below) node.style.visibility = 'hidden';
        coveredPanel.style.setProperty('display', 'none', 'important'); wait.remove(); // su hoja en horizontal usa !important
        canvas.style.visibility = hud.style.visibility = '';
        root.FHMundo = scene; shown = true;
        scene.suspendAtlasScene(false); scene.view.size();
        if (map.lugar) {
          root.FHMundoHexLugares.discover(root.localStorage, map.lugar);
          scene.view.cam.pitch = .16; // mirando al frente, para ver a dónde lleva el sendero
        }
      }).catch(error => { root.clearTimeout(timer); console.error('[Lumen HEX]', error); close('native_error'); }); };
      if (map.sitio) { wait.textContent = `Trazando las calles de ${map.sitio.name}…`; poblado(map.sitio).then(m => { if (closed) return; map = m; abrir(); }).catch(error => { root.clearTimeout(timer); console.error('[Lumen poblado]', error); close('native_error'); }); } else abrir();
    } catch (error) { close('native_error'); throw error; }
    return Object.freeze(Object.defineProperties({}, Object.getOwnPropertyDescriptors(api)));
  }
  function hexTravelEnabled() {
    if (new URLSearchParams(root.location.search).get('hexViaje') === '1') return true;
    try {
      return root.parent !== root && new URLSearchParams(root.parent.location.search).get('hexViaje') === '1';
    } catch { return false; }
  }
  function loadSettlement() {
    settlementModule ||= (async () => {
      if (!root.FHMundoClimaLocal) await loadWorldScript('fh-mundo-clima-local.js');
      if (!root.FHMundoAsentamiento) await loadWorldScript('fh-mundo-asentamiento.js');
      return root.FHMundoAsentamiento;
    })().catch(error => { settlementModule = null; throw error; });
    return settlementModule;
  }
  function validLayout(layout, id) {
    const unit = n => Number.isFinite(n) && n >= 0 && n <= 1;
    const point = p => Array.isArray(p) && p.length === 2 && p.every(unit);
    const path = (points, size) => Array.isArray(points) && points.length >= size && points.every(point);
    const nonBlank = value => typeof value === 'string' && value.trim().length > 0;
    const named = item => nonBlank(item?.name);
    const typed = item => named(item) && nonBlank(item.type);
    return layout && (!Object.hasOwn(layout, 'id') || layout.id === id)
      && ['walls','water','bridges','gates','districts','landmarks'].every(key => Array.isArray(layout[key]))
      && layout.districts.length > 0
      && layout.walls.every(w => path(w?.points,2))
      && layout.water.every(w => typed(w) && path(w.polygon,3))
      && layout.bridges.every(b => named(b) && path(b.points,2))
      && layout.gates.every(g => named(g) && point(g.position))
      && layout.districts.every(d => typed(d) && path(d.polygon,3) && Number.isFinite(d.density) && d.density > 0)
      && layout.landmarks.every(l => typed(l) && point(l.position));
  }
  function loadLayout(id) {
    if (!id || !/^[a-z0-9][a-z0-9_-]*$/i.test(id)) return null;
    if (!layoutRequests.has(id)) layoutRequests.set(id,root.fetch(new URL('data/city_layouts/'+id+'.json',modulesUrl))
      .then(async response => {
        if (response.status === 404) return null;
        if (!response.ok) throw new Error('Plantilla '+id+' — HTTP '+response.status);
        const layout = await response.json();
        if (!validLayout(layout, id)) throw new Error('Plantilla inválida: '+id);
        return layout;
      }).catch(() => { layoutRequests.delete(id); return null; }));
    return layoutRequests.get(id);
  }

  let worldTransition = false;
  function checkRouteScene(old, session, origin, returning = false) {
    const current = returning ? old?.routeContext?.session : old?.worldSession;
    const nodeId = returning ? old?.routeContext?.origin : old?.map?.worldNodeId;
    if (!session || !old?.live || root.FHMundo !== old || current !== session ||
        nodeId !== origin || session.nodeId !== origin || session.map?.world?.meta?.id !== 'eirden' ||
        (!returning && old.routeContext)) throw new Error('El origen del tramo ya no está activo.');
    if (session.busy || old.mounted) throw new Error('Termina el viaje o desmonta antes de cambiar de escena.');
  }

  // Prepara la llegada sin guardar la posición de entrada en la partida del lugar.
  function arrivalSeed(map, edge, snapshot, storage, clock) {
    const named = v => typeof v === 'string' && v.trim().length > 0;
    const point = v => Array.isArray(v) && v.length === 2 && Number.isFinite(v[0]) && Number.isFinite(v[1]);
    if (!named(map?.id) || !named(edge?.edgeId) || !named(edge.from) || !named(edge.to) ||
        edge.from === edge.to || map.worldNodeId !== edge.to || !Array.isArray(map.routeExits)) {
      throw new Error('Destino de llegada inválido.');
    }
    const exits = map.routeExits.filter(e => e?.edgeId === edge.edgeId && e.to === edge.from);
    if (exits.length !== 1) throw new Error('Hace falta una única salida de regreso.');
    const {at, inside, normal, width} = exits[0];
    const size = map.land?.size;
    if (!point(at) || !point(inside) || !point(normal) || !Number.isFinite(width) || width <= .7 ||
        !Number.isFinite(size) || size <= 7 ||
        inside.some(v => abs(v) >= size / 2 - 3.5)) {
      throw new Error('Geometría de llegada inválida.');
    }
    const [nx, nz] = normal, dx = inside[0] - at[0], dz = inside[1] - at[1];
    const depth = dx * nx + dz * nz, lateral = abs(dx * nz - dz * nx);
    if (abs(hypot(nx, nz) - 1) > 1e-6 || !Number.isFinite(depth) || depth >= 0 || !(lateral <= width / 2 - .35)) {
      throw new Error('La entrada debe quedar dentro del paso.');
    }

    return {entry:{at:[...inside], yaw:atan2(-nx, -nz)}, writes:arrivalWrites(map, snapshot, storage, clock)};
  }

  function arrivalWrites(map, snapshot, storage, clock) {
    const named = v => typeof v === 'string' && v.trim().length > 0;
    if (!named(map?.id) || typeof storage?.getItem !== 'function') throw new Error('Destino o almacén de llegada inválido.');
    const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
    const {hero, life, purse, bag, pack, gear, wear, sky} = snapshot || {};
    if (![hero, life, bag, pack, gear, wear, sky, sky?.sueno, clock].every(record) ||
        !named(hero.name) || !Number.isFinite(purse) || purse < 0 ||
        typeof sky.quiet !== 'boolean' || typeof sky.lantern !== 'boolean' ||
        ![clock.year, clock.month, clock.day, clock.minutes].every(Number.isFinite)) {
      throw new Error('Datos de llegada incompletos.');
    }
    const writes = {}, tag = 'lumen.' + map.id;
    function merge(key, patch) {
      const raw = storage.getItem(key);
      const previous = raw === null ? {} : JSON.parse(raw);
      if (!record(previous)) throw new Error('Registro inválido: ' + key);
      writes[key] = JSON.stringify({...previous, ...patch});
    }
    merge('lumen.vida', {[hero.name]:life});
    merge('lumen.equipo', {[hero.name]:gear});
    merge('lumen.ropa', {[hero.name]:wear});
    merge(tag+'.carga', {pack});
    merge(tag+'.mercado', {purse, bag});
    merge(tag+'.cielo', {clock, sueno:sky.sueno, quiet:sky.quiet, lantern:sky.lantern});
    return writes;
  }

  function connectSettlement(site, atlas, node) {
    if (atlas.world.meta.id !== 'eirden') return site;
    const exits = [...site.routeExits];
    const {scale, geometry} = site.localPlan, half = scale / 2;
    const gates = geometry.gates.map(g => g.position.map(v => (v - .5) * scale));
    const walled = gates.length || geometry.walls?.length;
    const points = [...site.streets.points], links = [...site.streets.links];
    const streets = new Set(links.flat());
    const marks = [...site.land.marks];
    let place, walk;
    function clear(a, b) {
      const dx = b[0]-a[0], dz = b[1]-a[1], length = hypot(dx,dz);
      if (!(length > 0)) return false;
      place ||= L.place({...site, spots:structuredClone(site.spots)});
      walk ||= root.FHMundoRuta.map(place.space, {height:1.8});
      const steps = Math.ceil(length * 2);
      for (const offset of [0,-1,1,-2,2]) {
        let previous;
        for (let i=0; i<=steps; i++) {
          const x = a[0] + dx*i/steps - dz*offset/length;
          const z = a[1] + dz*i/steps + dx*offset/length;
          const {y,n} = place.space.ground(x,z);
          if (max(abs(x),abs(z)) >= place.bound || n[1] < .68 || abs(y-previous) > .35 ||
              place.space.water(x,z) > y || walk.stand(x,y,z) !== 1) return false;
          previous = y;
        }
      }
      return true;
    }
    for (const {nodeId, edge} of atlas.edgesByNode.get(node.id) || []) {
      if (!edge.id || edge.type !== 'terrestre' || !Number.isFinite(edge.distanceKm) ||
          edge.distanceKm <= 0 || exits.some(e => e.edgeId === edge.id)) continue;
      const neighbor = atlas.nodeById.get(nodeId);
      if (!neighbor || nodeId === node.id) continue;
      const dx = neighbor.x - node.x, dz = neighbor.y - node.y;
      if (!Number.isFinite(hypot(dx,dz)) || !hypot(dx,dz)) continue;
      const alignment = ([x,z]) => x * dx + z * dz;
      const exit = {edgeId:edge.id, to:nodeId, width:4, guided:true};
      if (walled) {
        for (const at of gates.sort((a,b) => alignment(b)-alignment(a))) {
          const length = hypot(...at);
          if (!length) continue;
          const normal = at.map(v => v/length);
          const inside = at.map((v,i) => v - normal[i]*3);
          if (!clear(inside,at)) continue;
          exits.push({...exit, at, inside, normal});
          break;
        }
        continue;
      }
      const axis = abs(dx) >= abs(dz) ? 0 : 1, side = 1-axis;
      const normal = [0,0];
      normal[axis] = Math.sign(axis === 0 ? dx : dz);
      const approaches = [...streets].filter(i => max(...points[i].map(abs)) < half-3)
        .sort((a,b) => alignment(points[b])-alignment(points[a]));
      // Primero prolongar la calle recta. Si hay obstáculos, desplazar el acceso sobre la misma cara.
      let joined = false;
      for (let shift=0; shift<half && !joined; shift+=2) {
        for (const from of approaches) {
          const street = points[from];
          for (const offset of shift ? [-shift,shift] : [0]) {
            const at = [...street];
            at[axis] = normal[axis]*half;
            at[side] += offset;
            if (abs(at[side]) > half-3 || exits.some(e => hypot(e.at[0]-at[0],e.at[1]-at[1]) < 4.5)) continue;
            const inside = at.map((v,i) => v - normal[i]*3);
            if (!clear(inside,at) || !clear(street,inside)) continue;
            const start = points.push(inside,at)-2;
            links.push([from,start],[start,start+1]);
            marks.push({kind:'camino',points:[street,inside,at],w:4.5});
            exits.push({...exit, at, inside, normal});
            joined = true;
            break;
          }
          if (joined) break;
        }
      }
    }
    return {...site, routeExits:exits, streets:{points,links}, land:{...site.land, marks}};
  }

  async function visitRoute(session, destId) {
    if (worldTransition) throw new Error('Ya hay una transición en curso.');
    const old = root.FHMundo, origin = session?.nodeId;
    checkRouteScene(old, session, origin);
    worldTransition = true;
    try {
      if (!root.FHMundoTramo) await loadWorldScript('fh-mundo-tramo.js');
      checkRouteScene(old, session, origin);
      const tramo = root.FHMundoTramo;
      const edge = tramo.resolveEdge(session.map, origin, destId);
      if (!edge || edge.type !== 'terrestre' || edge.from !== origin || edge.to !== destId) {
        throw new Error('No hay un tramo terrestre directo.');
      }
      const gate = old.map.routeExits.find(exit => exit.edgeId === edge.edgeId && exit.to === destId);
      if (!gate) throw new Error('Falta la salida del asentamiento hacia el tramo.');
      const route = session.router().findRoute(origin, destId);
      if (route?.legs.length !== 1 || route.legs[0].edgeId !== edge.edgeId)
        throw new Error('El camino directo está cerrado.');
      // Cada sector representa hasta 104 metros de camino a escala de seis metros por kilómetro del atlas.
      const sectors = Math.max(1, Math.ceil(edge.distanceKm * 6 / 104));
      old.keep();
      const snapshot = old.routeSnapshot();
      return await openRoadSector(old, {session, edge, origin, snapshot, sectors, index:0,
        width:gate.width, zone:old.map.zone, climateLocal:old.map.climateLocal, start:old.map.start},
        () => checkRouteScene(old, session, origin));
    } finally { worldTransition = false; }
  }

  async function openRoadSector(old, context, validate) {
    const {session, edge, origin, snapshot, sectors, index, width} = context;
    const {world, nodeById} = session.map;
    const tramo = root.FHMundoTramo;
    const name = id => Aldea.worldSiteName(nodeById.get(id), world.meta.id);
    const forward = world.edges.find(e => e.id === edge.edgeId).from === origin;
    const base = (forward ? index : sectors - 1 - index) * 104;
    const options = {
      fromName: name(origin), toName: name(edge.to),
      ...tramo.routeGeography(edge, {world, base, span:104, width})
    };
    const geometry = tramo.buildRouteGeometry(edge, options);
    const sample = L.terrain({...geometry.land, seed: geometry.seed});
    const map = tramo.buildRoutePlaceSpec(edge, {...options, vegetation: true, sample});
    map.zone = context.zone;
    map.climateLocal = context.climateLocal;
    map.start = {...context.start, clock:{...snapshot.sky.clock}};
    map.name += ' · ' + (index + 1) + '/' + sectors;
    const routeContext = {...context, entry:map.spots.entry};
    return swapScene(old, {map, routeContext, who:snapshot.hero}, map.name, validate);
  }

  async function cancelRoute() {
    const context = root.FHMundo?.routeContext;
    if (!context) throw new Error('No hay un tramo activo.');
    checkRouteScene(root.FHMundo, context.session, context.origin, true);
    return visitWorld(context.session, {returning:true});
  }

  async function completeRoute() {
    if (worldTransition) throw new Error('Ya hay una transición en curso.');
    const old = root.FHMundo, context = old?.routeContext;
    const {session, origin, edge} = context || {};
    checkRouteScene(old, session, origin, true);
    const routeMap = old.map, worldMap = session.map, to = edge?.to;
    const direct = leg => !!edge?.edgeId && leg?.edgeId === edge.edgeId && leg.from === origin && leg.to === to;
    function valid(busy) {
      const exit = routeMap?.spots?.exit?.at, me = old.me;
      return old.live && root.FHMundo === old && old.routeContext === context && old.map === routeMap &&
        context.session === session && context.origin === origin && context.edge === edge &&
        session.map === worldMap && worldMap.world.meta.id === 'eirden' && session.nodeId === origin &&
        session.busy === busy && !old.mounted && me?.mode === 'ground' &&
        direct(edge) && edge.type === 'terrestre' && direct(routeMap.route) && routeMap.route.type === edge.type &&
        Array.isArray(exit) && exit.length === 2 && exit.every(Number.isFinite) &&
        Number.isFinite(me.pos?.[0]) && Number.isFinite(me.pos[2]) &&
        hypot(me.pos[0] - exit[0], me.pos[2] - exit[1]) <= 1;
    }
    if (!valid(false)) {
      throw new Error('Debes estar a pie en la salida del camino.');
    }
    const route = session.router().findRoute(origin, to);
    if (route?.legs?.length !== 1 || !direct(route.legs[0])) throw new Error('El tramo directo ya no está disponible.');

    worldTransition = true;
    if (context.index + 1 < context.sectors) {
      try {
        const next = {...context, index:context.index + 1, snapshot:old.routeSnapshot()};
        return await openRoadSector(old, next, () => {
          if (!old.live || root.FHMundo !== old || old.routeContext !== context || session.busy ||
              session.nodeId !== origin) throw new Error('El tramo dejó de estar activo.');
        });
      } finally { worldTransition = false; }
    }
    let tx, store, scene, warning, durable = false;
    try {
      old.suspendAtlasScene(true);
      const snapshot = old.routeSnapshot();
      tx = await session.prepareJourney(to, () => !valid(true));
      function validate() {
        if (!valid(true) || tx.arrived !== true || tx.session.nodeId !== to) {
          throw new Error('El viaje no terminó en la salida prevista.');
        }
      }
      validate();
      const passenger = tx.session.traveler();
      const contents = bag => Object.keys(bag).sort().map(key => [key, bag[key]]);
      const carried = contents(snapshot.bag), expected = contents(passenger.bag);
      if (snapshot.purse !== passenger.purse || carried.length !== expected.length ||
          carried.some(([key, value], i) => key !== expected[i][0] || value !== expected[i][1])) {
        throw new Error('La bolsa del tramo difiere de la del viajero.');
      }
      const node = worldMap.nodeById.get(to);
      if (node?.id !== to) throw new Error('No existe el asentamiento de llegada.');
      const id = 'abierto-' + PT.sum(JSON.stringify([worldMap.world.meta.id, to]));
      const [planner, template] = await Promise.all([loadSettlement(), loadLayout(node.cityLayoutId)]);
      validate();
      const waters = (node.waterIds || []).map(key => worldMap.waterById.get(key)).filter(Boolean);
      function build(layout) {
        const plan = planner.plan(worldMap.world.meta.id, node, layout);
        if (layout != null && !plan?.buildings?.some(b => b && !b.compact)) return null;
        return connectSettlement(Aldea.worldSite(node, waters, id, plan, planner), worldMap, node);
      }
      let map;
      if (template != null) {
        try { map = build(template); }
        catch { /* El asentamiento puede construirse sin plantilla. */ }
        if (!map) layoutRequests.delete(node.cityLayoutId);
      }
      map ||= build(null);
      if (map?.id !== id) throw new Error('Identificador de llegada inválido.');
      const facade = preparedSession(session, tx.session);
      store = stagedSceneStorage(root.localStorage);
      const seed = arrivalSeed(map, edge, snapshot, store.storage, tx.session.clock());
      for (const [key, value] of Object.entries(seed.writes)) store.storage.setItem(key, value);
      scene = await swapScene(old, {map, who:snapshot.hero, worldSession:facade.session,
        arrivalEntry:seed.entry, arrivalStore:store.storage}, node.name, validate, incoming => {
        validate();
        if (!incoming.live || incoming.map !== map || incoming.worldSession !== facade.session) {
          throw new Error('La escena de llegada cambió durante el viaje.');
        }
        const result = tx.commit({requireSaved:true});
        if (result?.saved !== true) throw new Error('No se pudo confirmar la llegada.');
        durable = true;
        scene = incoming;
        facade.activate();
        try {
          const flush = store.activate();
          if (!flush.ok) warning = flush;
        } catch (error) { warning = error; }
      });
      root.localStorage.setItem(WHERE, id);
      const url = new URL(root.location.href);
      url.searchParams.set('mapa', id);
      url.searchParams.delete('zona');
      root.history.replaceState(root.history.state, '', url.href);
    } catch (error) {
      if (!durable) {
        tx?.discard();
        store?.discard();
        if (old.live && root.FHMundo === old) old.suspendAtlasScene(false);
        throw error;
      }
      if (root.FHMundo !== scene) throw new Error('Viaje guardado; vuelve a abrir el asentamiento de destino', {cause:error});
      warning = error;
    } finally { worldTransition = false; }
    if (warning) {
      console.warn('[Lumen tramo] llegada guardada', warning);
      try { scene.trato.note('Viaje guardado. No se pudo completar la actualización local del asentamiento.'); }
      catch { /* El aviso también queda en consola. */ }
    }
    return scene;
  }

  // Entrada exclusiva de QA. La clave ordinaria sigue determinando la semilla del terreno.
  function buildGraphPilotSpec({worldId, node, planner, template = null, explicitQa = false, defensePilot = false, gardenPilot = false, urbanAreaPilot = false, urbanCoveragePilot = false, urbanMarketPilot = false, ...extra} = {}) {
    const fail = reason => ({ok:false, reason});
    if (explicitQa !== true) return fail('explicit_qa_required');
    if (typeof urbanAreaPilot !== 'boolean' || typeof urbanCoveragePilot !== 'boolean' ||
        typeof urbanMarketPilot !== 'boolean') return fail('invalid_pilot');
    if (urbanMarketPilot && !urbanCoveragePilot) return fail('incompatible_pilots');
    if (urbanCoveragePilot && !urbanAreaPilot) return fail('incompatible_pilots');
    if (urbanAreaPilot) {
      if (defensePilot !== false || gardenPilot !== false || Object.keys(extra).length) return fail('incompatible_pilots');
      if (node?.id !== 'PB-CAL2') return fail('unsupported_node');
      if (!Array.isArray(node.waterIds) || node.waterIds.length) return fail('unsupported_layout');
    }
    if (gardenPilot === true && defensePilot === true) return fail('incompatible_pilots');
    if (worldId !== 'eirden' || node?.type !== 'pueblo' || !node.id) return fail('unsupported_node');
    if (template != null || node.cityLayoutId != null || node.waterIds?.length) return fail('unsupported_layout');
    try {
      const urbanAreaTargetM2 = 80000;
      const baseline = urbanAreaPilot ? planner.plan(worldId, node, null, {urbanAreaTargetM2}) : planner.plan(worldId, node, null);
      if (!baseline?.geometry || !baseline.key) return fail('baseline_failed');
      if (baseline.geometry.water?.length || baseline.geometry.roadGraph) return fail('unsupported_layout');
      const ctx = Aldea.roadContext(node, baseline, planner, L);
      if (!ctx?.sampler || typeof ctx.clearCorridor !== 'function') return fail('terrain_required');
      const services = ['posada', 'tienda', 'almacen', 'cuartel', 'herreria'];
      const footprints = {};
      for (const kind of ['home', ...services]) {
        const box = Aldea.siteFootprint(node, baseline, L, kind, {graph:true});
        if (!box) return fail('invalid_footprints');
        footprints[kind] = box;
      }
      if (urbanAreaPilot) {
        const options = {
          urbanAreaTargetM2, districtTopology:true, terrainFor:() => ctx.sampler,
          clearCorridor:ctx.clearCorridor, footprints, maxLots:128
        };
        const p = planner.plan(worldId, node, null, options);
        if (p?.key !== baseline.key) return fail('key_mismatch');
        if (p.scale !== baseline.scale || !Number.isFinite(p.scale) || p.scale <= 0) return fail('scale_mismatch');
        const d = p.terrainDistrictDraft;
        if (d?.reason !== null || d.legacyFallback !== false) return fail(d?.reason || 'district_draft_required');
        const {targets} = d;
        let selected = d;
        let source = p;
        if (urbanCoveragePilot) {
          const samples = [];
          for (let z = -136; z <= 136; z += 16) for (let x = -136; x <= 136; x += 16) {
            const point = [x/p.scale + .5, z/p.scale + .5];
            if (d.geometry.districts.some(district => planner.contains(district.polygon, point))) samples.push(point);
          }
          source = planner.plan(worldId, node, null, {
            ...options, coverageStreets:true, coveragePasses:4, coverageSamples:samples,
            protectedAreas:[], ...(urbanMarketPilot ? {marketReservation:true} : {})
          });
          if (source?.key !== p.key) return fail('key_mismatch');
          if (source.scale !== p.scale) return fail('scale_mismatch');
          const draft = source.terrainDistrictDraft;
          if (urbanMarketPilot && (draft?.reason !== null || draft.legacyFallback !== false)) {
            return fail(draft?.reason || 'district_draft_required');
          }
          const passes = draft?.coveragePassDrafts;
          if (!Array.isArray(passes) || !passes.length) return fail(draft?.coverageStopReason || 'coverage_required');
          selected = passes.at(-1);
          if (selected?.reason !== null) return fail(selected?.reason || 'coverage_required');
        }
        const {geometry, buildings} = selected;
        if (geometry?.blocked || geometry?.water?.length) return fail('unsupported_layout');
        const {points, links} = geometry?.roadGraph || {};
        const pointValid = point => Array.isArray(point) && point.length === 2 &&
          Object.hasOwn(point, 0) && Object.hasOwn(point, 1) && Number.isFinite(point[0]) && Number.isFinite(point[1]);
        if (!Array.isArray(points) || !points.length || !points.every(pointValid) ||
            !Array.isArray(links) || !links.length) return fail('invalid_graph');
        const neighbors = points.map(() => new Set());
        for (const edge of links) {
          if (!Array.isArray(edge) || edge.length !== 2 ||
              !edge.every(i => Number.isInteger(i) && i >= 0 && i < points.length)) return fail('invalid_graph');
          const [a, b] = edge;
          if (a === b || neighbors[a].has(b)) return fail('invalid_graph');
          neighbors[a].add(b);
          neighbors[b].add(a);
        }
        const connected = new Set([0]);
        for (const i of connected) for (const j of neighbors[i]) connected.add(j);
        if (connected.size !== points.length) return fail('invalid_graph');
        if (urbanMarketPilot) {
          const market = geometry.marketReserve;
          const access = market?.access;
          if (market?.type !== 'mercado' || !Array.isArray(access) || access.length !== 2 ||
              access[0]?.link === access[1]?.link || ![...access].every(entry =>
                Number.isInteger(entry?.link) && links[entry.link] && entry.widthMeters === 2 &&
                pointValid(entry.from) && pointValid(entry.to))) return fail('invalid_market_reservation');
        }
        if (!Array.isArray(buildings) || buildings.length > options.maxLots || !buildings.every(lot => lot?.compact === false &&
            Number.isInteger(lot.access?.link) && links[lot.access.link] && pointValid(lot.access.point))) return fail('invalid_access');
        const assigned = buildings.filter(lot => lot.service).map(lot => lot.service);
        if (assigned.length !== services.length || !services.every(id => assigned.includes(id))) return fail('invalid_services');
        if (!Array.isArray(geometry.districts) || geometry.districts.length !== 6 || !Array.isArray(targets) ||
            targets.length !== geometry.districts.length ||
            !Array.from({length:targets.length}, (_, i) => Object.hasOwn(targets, i)).every(Boolean) || !targets.every((target, i) =>
              Number.isInteger(target) && target > 0 && buildings.filter(lot => lot.district === i).length >= target)) {
          return fail('district_deficit');
        }
        const variant = urbanMarketPilot ? 'graph-area-market-v1' :
          urbanCoveragePilot ? 'graph-area-coverage-v1' : 'graph-area-v1';
        const plan = {...source, terrainDistrictDraft:urbanMarketPilot ? source.terrainDistrictDraft : d,
          geometry, buildings, cacheKey:variant + ':' + p.key};
        if (urbanCoveragePilot) plan.coveragePassDrafts = source.terrainDistrictDraft.coveragePassDrafts;
        const isolatedId = 'abierto-' + PT.sum(JSON.stringify([worldId, node.id, urbanAreaTargetM2])) + '-qa-' + variant;
        const map = Aldea.worldSite(node, [], isolatedId, plan, planner);
        if (map?.id !== isolatedId) return fail('invalid_site');
        return {ok:true, map:urbanCoveragePilot ? {...map,memoHouseGrid:true} : map, plan};
      }
      const candidate = planner.plan(worldId, node, null, {
        terrainFor:() => ctx.sampler, clearCorridor:ctx.clearCorridor,
        extendDistricts:true, generateLots:true, footprints
      });
      const graph = candidate?.geometry?.roadGraph, draft = candidate?.terrainLotDraft;
      if (!graph?.links?.length || !graph.points?.length || candidate.geometry.blocked ||
          graph !== candidate.terrainRoadDraft?.graph) {
        return fail(candidate?.terrainRoadDraft?.reason || draft?.reason || 'road_graph_required');
      }
      if (candidate.key !== baseline.key) return fail('key_mismatch');
      if (draft?.reason !== null) return fail(draft?.reason || 'lots_required');
      const {buildings} = candidate;
      if (!Array.isArray(buildings) || !buildings.every(lot => lot?.compact === false && lot.access)) return fail('invalid_access');
      if (buildings.filter(lot => lot.service).length !== services.length ||
          !services.every(id => buildings.filter(lot => lot.service === id).length === 1)) return fail('invalid_services');
      const targets = draft.targets;
      if (!Array.isArray(targets) || targets.length !== baseline.geometry.districts.length ||
          !targets.every((target, i) => target === baseline.buildings.filter(b => b.district === i).length &&
            buildings.filter(b => b.district === i).length >= target)) return fail('district_deficit');
      const plan = {...candidate, cacheKey:'graph-pilot-v1'};
      const isolatedId = 'abierto-' + PT.sum(JSON.stringify([worldId, node.id])) + '-qa-graph-v1';
      const map = Aldea.worldSite(node, [], isolatedId, plan, planner);
      if (map?.id !== isolatedId) return fail('invalid_site');
      if (gardenPilot === true || (defensePilot === true && buildings.length <= 200 && !plan.geometry.water?.length)) {
        const place = gardenPilot === true ? L.place(map) :
          L.place({...map, things:map.things.filter(t => !(t.kind === 'muralla' && !t.plain))});
        const solids = [...place.space.all].filter(s => !s.ghost && !s.hidden);
        const paths = map.land.marks.filter(m => m.kind === 'camino');
        function clearBox(bounds, m = 0, allowRoad = false) {
            if (!Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite) ||
                !Number.isFinite(m) || m < 0) return false;
            const [x0,z0,x1,z1] = bounds, box = [x0-m,z0-m,x1+m,z1+m];
            const x = (x0+x1)/2, z = (z0+z1)/2, r = max((x1-x0)/2,(z1-z0)/2)+m;
            const {land, bound} = place, {step, half} = land ?? {};
            if (x0 >= x1 || z0 >= z1 || ![x,z,r,bound,half,step].every(Number.isFinite) ||
                step <= 0 || half <= 0 || bound <= 0 || box.some(v => abs(v) > min(bound,half))) return false;
            const hit = solids.some(s => s.hi[0] >= box[0] && s.lo[0] <= box[2] &&
              s.hi[2] >= box[1] && s.lo[2] <= box[3]);
            if (hit) return false;
            const road = !allowRoad && paths.some(p => planner.segments(p.points).some(([a,b]) =>
              planner.project([x,z],a,b).d <= r+p.w/2));
            if (road || typeof land.water !== 'function' || typeof land.getWaterInfo !== 'function') return false;
            const overlaps = b => b[0] <= box[2] && b[2] >= box[0] && b[1] <= box[3] && b[3] >= box[1];
            if (!Array.isArray(land.polygonWaters) || !Array.isArray(land.rivers)) return false;
            for (const water of land.polygonWaters) {
              const b = water?.bounds;
              if (!Array.isArray(b) || b.length !== 4 || ![...b].every(Number.isFinite) ||
                  b[0] >= b[2] || b[1] >= b[3] || overlaps(b)) return false;
            }
            for (const river of land.rivers) {
              if (!Number.isFinite(river?.w) || river.w <= 0 || !Array.isArray(river.points) ||
                  river.points.length < 2 || ![...river.points].every(p => Array.isArray(p) && p.length === 2 &&
                    Number.isFinite(p[0]) && Number.isFinite(p[1]))) return false;
              const h = river.w/2+1;
              for (const [a,b] of planner.segments(river.points)) {
                if (overlaps([min(a[0],b[0])-h,min(a[1],b[1])-h,max(a[0],b[0])+h,max(a[1],b[1])+h])) return false;
              }
            }
            // Desde el centro a paso de malla, con los bordes exactos incluso si el paso no divide la caja.
            const nx = Math.ceil((box[2]-box[0])/(2*step)), nz = Math.ceil((box[3]-box[1])/(2*step));
            const samples = (2*nx+1)*(2*nz+1);
            if (nx < 1 || nz < 1 || !Number.isFinite(samples) || samples > 4096) return false;
            for (let j = -nz; j <= nz; j++) {
              const pz = j === -nz ? box[1] : j === nz ? box[3] : z+j*step;
              for (let i = -nx; i <= nx; i++) {
                const px = i === -nx ? box[0] : i === nx ? box[2] : x+i*step;
                if (land.water(px,pz) !== -Infinity) return false;
                const info = land.getWaterInfo(px,pz);
                if (info?.type !== 'none' || info.depth !== 0) return false;
              }
            }
            return true;
        }
        if (gardenPilot === true) {
          const heightAt = (x,z) => place.land.ground(x,z).y;
          function clearCorridor({from, to, widthMeters}) {
            const [x,z] = from, dx = to[0]-x, dz = to[1]-z, r = widthMeters/2;
            const steps = Math.ceil(hypot(dx,dz)/.2);
            if (!Number.isSafeInteger(steps) || steps < 1 || !Number.isFinite(r) || r <= 0) return false;
            for (let i = 0; i <= steps; i++) {
              const px = x+dx*i/steps, pz = z+dz*i/steps;
              if (!clearBox([px-r,pz-r,px+r,pz+r], 0, true)) return false;
            }
            return true;
          }
          const res = planner.reservePublicGarden(plan, {
            type:node.type, template:false, footprints, heightAt, clearCorridor,
            clearFootprint:({bounds,marginMeters}) => Number.isFinite(marginMeters) && clearBox(bounds,marginMeters)
          });
          if (res?.ok !== true || !res.garden?.access) return fail(res?.reason || 'garden_failed');
          const kit = Aldea.gardenKit(res, plan.scale, {
            zone:map.zone, seed:map.seed, border:true, heightAt,
            clearFootprint:({x,z,r}) => clearBox([x-r,z-r,x+r,z+r])
          });
          if (kit?.reason || !kit?.props?.length || !kit.marks?.length) return fail(kit?.reason || 'garden_kit_failed');
          const gardenPlan = {...plan, cacheKey:plan.cacheKey + '-garden-v1', garden:res.garden};
          const gardenMap = {...map, id:isolatedId + '-garden-v1', localPlan:gardenPlan,
            things:[...map.things,...kit.props], land:{...map.land, marks:[...map.land.marks,...kit.marks]}};
          return {ok:true, map:gardenMap, plan:gardenPlan};
        }
        const defenses = planner.planSettlementDefenses(plan, {
          worldId:'eirden', type:node.type, template:false,
          clearFootprint:({bounds,marginMeters} = {}) => Number.isFinite(marginMeters) && clearBox(bounds,marginMeters)
        });
        if (defenses?.ok !== true) return fail(defenses?.reason || 'defenses_failed');
        const defensePlan = {...plan, cacheKey:plan.cacheKey + '-defense-v1', geometry:{...plan.geometry, defenses}};
        const defenseId = isolatedId + '-defense-v1';
        const defenseMap = Aldea.worldSite(node, [], defenseId, defensePlan, planner);
        if (defenseMap?.id !== defenseId) return fail('invalid_site');
        return {ok:true, map:defenseMap, plan:defensePlan};
      }
      return {ok:true, map, plan};
    } catch {
      return fail('graph_pilot_failed');
    }
  }

  function matchesQaSettlement(map, source, id, market) {
    const plan = map?.localPlan;
    if (map?.id !== id || map.worldNodeId !== source || typeof plan?.key !== 'string' || !plan.key.trim()) return false;
    return market ? Object.hasOwn(plan, 'cacheKey') && plan.cacheKey === 'graph-area-market-v1:' + plan.key
      : plan.cacheKey === undefined;
  }

  function checkQaVisit(session, qa, source, old, locked = false) {
    const defaults = {journey:false, atlas:false, report:'', road:null, who:null};
    const required = ['session', 'qaSettlementVariant', 'qaStorage'];
    if (!qa || typeof qa !== 'object' || Array.isArray(qa) ||
        (Object.getPrototypeOf(qa) && Object.getPrototypeOf(Object.getPrototypeOf(qa)) !== null) ||
        !required.every(key => Object.hasOwn(qa, key)) ||
        Reflect.ownKeys(qa).some(key => !Object.hasOwn(Object.getOwnPropertyDescriptor(qa, key), 'value') ||
          (!required.includes(key) && (!Object.hasOwn(defaults, key) || qa[key] !== defaults[key]))) ||
        Object.keys(defaults).some(key => key in qa && !Object.hasOwn(qa, key)) ||
        !session || qa.session !== session || !['legacy', 'market-v1'].includes(qa.qaSettlementVariant)) {
      throw new Error('Visita QA inválida.');
    }
    if (root.top !== root || (root.parent && root.parent !== root) ||
        !['localhost', '127.0.0.1', '[::1]'].includes(root.location?.hostname) ||
        new URLSearchParams(root.location.search).has('room') || root.room || root.FHMundoJuntos?.session_) {
      throw new Error('Entorno QA inválido.');
    }
    const storage = qa.qaStorage;
    if (!storage || typeof storage !== 'object' || storage !== root.localStorage ||
        (typeof root.Storage === 'function' && storage instanceof root.Storage) ||
        !['getItem', 'setItem', 'removeItem'].every(key => {
          const descriptor = Object.getOwnPropertyDescriptor(storage, key);
          return descriptor?.writable === true && typeof descriptor.value === 'function';
        })) {
      throw new Error('Almacén QA inválido.');
    }
    if (root.FHMundo !== old || worldTransition !== locked || old?.live !== true || old.worldSession !== session ||
        session.busy !== false || old.mounted || old.combate?.on || old.routeContext || old.map?.route ||
        old.room || old.party || session.room || session.party ||
        source !== 'PB-CAL2' || old.map?.worldNodeId !== source || session.nodeId !== source ||
        session.map?.world?.meta?.id !== 'eirden' || session.map.world.meta.mode !== 'eirden') {
      throw new Error('Origen QA inválido.');
    }
    const node = session.map.nodeById?.get?.(source);
    if (node?.id !== source || node.type !== 'pueblo' || node.cityLayoutId != null ||
        !Array.isArray(node.waterIds) || node.waterIds.length) throw new Error('Asentamiento QA inválido.');

    const legacyId = 'abierto-' + PT.sum(JSON.stringify(['eirden', source]));
    const marketId = 'abierto-' + PT.sum(JSON.stringify(['eirden', source, 80000])) + '-qa-graph-area-market-v1';
    if (!matchesQaSettlement(old.map, source, legacyId, false) && !matchesQaSettlement(old.map, source, marketId, true)) {
      throw new Error('Mapa de origen QA inválido.');
    }

    const owner = activeTravelSessions.get(session) || session;
    const handle = restoredHexHandles.get(old);
    if (handle && handle.session !== owner) throw new Error('Sesión hexagonal QA inválida.');
    const api = 'hexSnapshot' in owner ? owner : handle?.hexApi;
    if (api || 'hexSnapshot' in owner || handle) {
      const snap = api.hexSnapshot();
      if (!snap || typeof snap !== 'object' || Array.isArray(snap) || ![1, 2].includes(snap.version) ||
          !Number.isSafeInteger(snap.revision) || snap.revision < 0 ||
          !Number.isFinite(snap.position?.x) || !Number.isFinite(snap.position?.z) ||
          ('calibrationId' in snap && (typeof snap.calibrationId !== 'string' || !snap.calibrationId.trim())) ||
          !Object.hasOwn(snap, 'progress') ||
          !(snap.progress === null || (snap.progress?.status === 'arrived' && snap.toNodeId === session.nodeId))) {
        throw new Error('Viaje hexagonal QA fuera del nodo.');
      }
    } else if (hexTravelEnabled() || 'hexJourney' in owner || 'hexJourney' in old ||
               Object.hasOwn(PT.worldRead(storage) || {}, 'hexJourney') ||
               owner.beginHexJourney || owner.applyHexAction) {
      throw new Error('Viaje hexagonal QA sin estado verificable.');
    }
    return {node, legacyId, marketId};
  }

  async function prepareQaVisit(session, qa, source, old) {
    const {node, legacyId, marketId} = checkQaVisit(session, qa, source, old);
    const worldMap = session.map, current = old.map;
    const planner = await loadSettlement();
    const checked = checkQaVisit(session, qa, source, old);
    if (session.map !== worldMap || checked.node !== node || old.map !== current) {
      throw new Error('El asentamiento QA cambió durante la carga.');
    }
    const sourceIsMarket = current.id === marketId;
    const canonical = planner.plan('eirden', node, null, sourceIsMarket ? {urbanAreaTargetM2:80000} : undefined);
    if (!canonical || current.localPlan.key !== canonical.key || current.localPlan.scale !== canonical.scale) {
      throw new Error('Plan de origen QA inválido.');
    }
    const market = qa.qaSettlementVariant === 'market-v1';
    const id = market ? marketId : legacyId;
    if (current.id === id) return {map:current};
    let site;
    if (market) {
      const spec = buildGraphPilotSpec({worldId:'eirden', node, planner, explicitQa:true,
        urbanAreaPilot:true, urbanCoveragePilot:true, urbanMarketPilot:true});
      if (spec.ok !== true) throw new Error('Mercado QA inválido: ' + spec.reason);
      site = spec.map;
    } else {
      const plan = planner.plan('eirden', node, null);
      site = Aldea.worldSite(node, [], legacyId, plan, planner);
    }
    const map = connectSettlement(site, worldMap, node);
    if (!matchesQaSettlement(map, source, id, market)) {
      throw new Error('Destino QA inválido.');
    }
    const snapshot = old.routeSnapshot();
    const writes = arrivalWrites(map, snapshot, qa.qaStorage, session.clock());
    return {map, snapshot, writes, session, node, current, worldMap, storage:qa.qaStorage};
  }

  function sameQaValue(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && sameQaValue(a[k], b[k]));
  }

  function validateQaArrival(scene, snapshot) {
    const arrived = scene.routeSnapshot();
    if (!['hero', 'purse', 'bag', 'pack', 'gear', 'life', 'wear'].every(k => sameQaValue(arrived[k], snapshot[k])) ||
        !['clock', 'sueno', 'quiet', 'lantern'].every(k => sameQaValue(arrived.sky[k], snapshot.sky[k]))) {
      throw new Error('La llegada QA cambió al personaje o sus recursos.');
    }
    const {me, place, map, estado} = scene;
    const [x, y, z] = me.pos;
    const saved = estado.at;
    const expected = saved && max(abs(saved[0]), abs(saved[2])) < place.bound ? [saved[0], saved[2]] : map.spawn;
    if (![x, y, z].every(Number.isFinite) || x !== expected[0] || z !== expected[1] ||
        root.FHMundoRuta.map(place.space, me.who, {bound:place.bound}).stand(x, y, z) !== 1) {
      throw new Error('Posición de llegada QA inválida.');
    }
  }

  async function swapQaVisit(old, qa, source, prepared) {
    const {map, snapshot, writes, session, node, current, worldMap, storage} = prepared;
    function validate() {
      const checked = checkQaVisit(session, qa, source, old, true);
      if (checked.node !== node || session.map !== worldMap || old.map !== current || qa.qaStorage !== storage ||
          map.id !== (qa.qaSettlementVariant === 'market-v1' ? checked.marketId : checked.legacyId)) {
        throw new Error('La visita QA cambió durante la preparación.');
      }
    }
    if (worldTransition) throw new Error('Ya hay una transición en curso.');
    worldTransition = true;
    try {
      validate();
      // Tras confirmar, el cierre requiere un fixture en memoria que no falle.
      const descriptors = {}, baseAdapter = {};
      for (const key of ['getItem', 'setItem', 'removeItem']) {
        descriptors[key] = Object.getOwnPropertyDescriptor(storage, key);
        baseAdapter[key] = descriptors[key].value.bind(storage);
      }
      const stage = stagedSceneStorage(baseAdapter);
      let scene;
      try {
        for (const [key, value] of Object.entries(writes)) stage.storage.setItem(key, value);
        // También la sesión y las escenas anteriores conservan referencias a este objeto.
        for (const key of Object.keys(descriptors)) Object.defineProperty(storage, key, {value:stage.storage[key]});
        scene = await swapScene(old, {map, who:snapshot.hero, worldSession:session, arrivalStore:storage, qaLocalOnly:true},
          node.name, validate, incoming => {
            validate();
            if (!incoming.live || incoming.map !== map || incoming.worldSession !== session || incoming.routeContext) {
              throw new Error('Escena de destino QA inválida.');
            }
            validateQaArrival(incoming, snapshot);
            old.keep(false);
            stage.activate({atomic:true});
          });
      } catch (error) {
        stage.discard();
        throw error;
      } finally {
        Object.defineProperties(storage, descriptors);
      }
      return scene;
    } finally { worldTransition = false; }
  }

  async function visitWorld(session, {atlas, report, returning = false, restoring = false, forceFresh = false, qa, source}) {
    const old = root.FHMundo;
    if (qa !== undefined) {
      const prepared = await prepareQaVisit(session, qa, source, old);
      if (prepared.map === old.map) return old;
      return swapQaVisit(old, qa, source, prepared);
    }
    const node = session.map.nodeById.get(session.nodeId);
    if (worldTransition || session.busy || old?.worldSession?.busy) throw new Error('Espera a que termine la transición del mundo.');
    if (old?.routeContext && !returning) throw new Error('Cancela el tramo antes de cambiar de asentamiento.');
    if (old?.mounted) throw new Error('Desmonta antes de entrar al asentamiento.');
    if (!node) throw new Error('El asentamiento activo no existe: ' + session.nodeId);
    const id = 'abierto-' + PT.sum(JSON.stringify([session.map.world.meta.id, node.id]));
    function buildSpec(planner, template) {
      const plan = planner.plan(session.map.world.meta.id,node,template);
      if (template != null && !plan?.buildings?.some(b => b && !b.compact)) return null;
      if (!forceFresh && old?.live && old.worldSession === session && old.map.localPlan?.key === plan.key) return {reuse:true};
      const waters = (node.waterIds || []).map(key => session.map.waterById.get(key)).filter(Boolean);
      const sceneMap = connectSettlement(Aldea.worldSite(node, waters, id, plan, planner), session.map, node);
      const meta = session.map.world.meta;
      const eligible = meta.id === 'eirden' && meta.mode === 'eirden' &&
        (node.type === 'villa' || node.type === 'pueblo') &&
        template === null && node.cityLayoutId == null &&
        Array.isArray(node.waterIds) && node.waterIds.length === 0 && waters.length === 0 &&
        Array.isArray(plan?.geometry?.water) && plan.geometry.water.length === 0 &&
        sceneMap?.city === true && sceneMap.aldea === true &&
        !sceneMap.metricPhysics && !sceneMap.routeContext;
      let off = new URLSearchParams(root.location?.search || '').get('memoHouseGrid') === '0';
      try {
        if (!off && root.parent && root.parent !== root) {
          off = new URLSearchParams(root.parent.location?.search || '').get('memoHouseGrid') === '0';
        }
      } catch { /* El navegador puede bloquear el acceso al marco padre de otro origen. */ }
      return {map:eligible && !off ? {...sceneMap,memoHouseGrid:true} : sceneMap};
    }
    let spec;
    worldTransition = true;
    try {
      const [planner,template] = await Promise.all([loadSettlement(),loadLayout(node.cityLayoutId)]);
      if (template != null) {
        try { spec = buildSpec(planner,template); }
        catch { /* La plantilla puede pasar la validación y fallar al construir el asentamiento. */ }
        if (!spec) layoutRequests.delete(node.cityLayoutId);
      }
      spec ||= buildSpec(planner,null);
    } finally { worldTransition = false; }
    const validate = restoring ? () => {
      if (!old?.live || root.FHMundo !== old) throw new Error('La escena cambió durante la restauración.');
    } : returning ? () => checkRouteScene(old, session, node.id, true) : null;
    if (restoring) validate();
    if (spec.reuse) {
      if (atlas) old.openAtlas(report); else old.panel(false);
      return old;
    }
    worldTransition = true;
    let scene;
    try {
      if (!restoring) validate?.();
      const options = {map:spec.map, worldSession:session};
      if (restoring) options.restoreHex = true;
      scene = await swapScene(old, options, node.name, validate);
    } finally { worldTransition = false; }
    if (restoring && (!scene.live || root.FHMundo !== scene)) throw new Error('La escena cambió durante la restauración.');
    if (returning) return scene;
    try {
      if (!restoring || root.localStorage.getItem(WHERE) !== id) root.localStorage.setItem(WHERE,id);
      const url = new URL(root.location.href);
      if (!restoring || url.searchParams.get('mapa') !== id || url.searchParams.has('zona')) {
        url.searchParams.set('mapa',id); url.searchParams.delete('zona');
        root.history.replaceState(root.history.state,'',url.href);
      }
    } catch (error) { console.warn('[Lumen atlas] guardar ubicación',error); }
    if (!restoring && !session.save()) scene.trato.note('Asentamiento abierto. El guardado local no está disponible.');
    if (atlas) scene.openAtlas(report);
    else if (report) scene.trato.note(report);
    return scene;
  }

  const restoredHexHandles = new WeakMap();
  function disposeRestoredHex(scene) {
    const handle = restoredHexHandles.get(scene);
    if (restoredHexHandles.delete(scene)) handle.dispose();
  }

  const activeTravelSessions = new WeakMap();
  function preparedSession(real, staged) {
    real = activeTravelSessions.get(real) || real;
    let active = false;
    function activate() { if (!active) activeTravelSessions.set(session, real); active = true; }
    const blocked = () => new Error('Espera a que se confirme el viaje.');
    const session = {
      get map() { return active ? real.map : staged.map; },
      get catalogs() { return active ? real.catalogs : staged.catalogs; },
      router(...args) {
        if (!active) throw blocked();
        return real.router(...args);
      },
      save(...args) { return active ? real.save(...args) : false; },
      journey(...args) { return active ? real.journey(...args) : Promise.reject(blocked()); },
      prepareJourney(...args) { return active ? real.prepareJourney(...args) : Promise.reject(blocked()); },
      localSync(...args) { return active ? real.localSync(...args) : false; },
      orders(...args) { return active ? real.orders(...args) : []; },
      get state() { return active ? real.state : staged.state; },
      get nodeId() { return active ? real.nodeId : staged.nodeId; },
      get busy() { return active ? real.busy : true; },
      clock(...args) { return active ? real.clock(...args) : staged.clock(); },
      traveler(...args) { return active ? real.traveler(...args) : staged.traveler(); }
    };
    return {session, activate};
  }

  function stagedSceneStorage(base) {
    const overlay = new Map();
    let status = 'prepared';

    function write(key, value) {
      if (status === 'discarded') return;
      overlay.set(key, value);
      if (status === 'active') {
        if (value === null) base.removeItem(key);
        else base.setItem(key, value);
        overlay.delete(key);
      }
    }

    const storage = {
      getItem(key) {
        key = String(key);
        return overlay.has(key) ? overlay.get(key) : base.getItem(key);
      },
      setItem(key, value) { write(String(key), String(value)); },
      removeItem(key) { write(String(key), null); }
    };

    function activate({atomic = false} = {}) {
      if (status === 'discarded') return {ok: false, discarded: true};
      if (atomic && status === 'prepared') {
        const originals = new Map();
        for (const key of overlay.keys()) originals.set(key, base.getItem(key));
        const attempted = [];
        try {
          for (const [key, value] of overlay) {
            attempted.push(key);
            if (value === null) base.removeItem(key);
            else base.setItem(key, value);
          }
        } catch (cause) {
          const failures = [cause];
          for (const key of attempted.reverse()) {
            const original = originals.get(key);
            try {
              if (original === null) base.removeItem(key);
              else base.setItem(key, original);
            } catch (error) { failures.push(error); }
          }
          throw new AggregateError(failures, failures.length > 1
            ? 'Falló el almacén QA y su restauración.' : 'Falló el almacén QA.');
        }
        overlay.clear();
      }
      // En viaje normal ya es durable. Sólo quedan pendientes las claves que fallen.
      status = 'active';
      const errors = [];
      for (const [key, value] of overlay) {
        try { write(key, value); }
        catch (error) { errors.push({key, error}); }
      }
      return {ok: errors.length === 0, errors};
    }

    function discard() {
      if (status !== 'prepared') return;
      overlay.clear();
      status = 'discarded';
    }

    return {storage, activate, discard};
  }

  async function swapScene(old, options, name, validate, beforeActivate = null) {
    const stage = doc.getElementById('mundo'), canvas = stage.querySelector(':scope > canvas'), hud = stage.querySelector(':scope > .m-hud');
    const incomingCanvas = canvas.cloneNode(false), incomingHud = hud.cloneNode(false);
    const note = hud.querySelector('.m-note');
    incomingHud.className = 'm-hud';
    if (options.restoreHex) incomingCanvas.inert = incomingHud.inert = false;
    if (note) incomingHud.append(note.cloneNode(false));
    const controller = new AbortController();
    let scene, timeout;
    old?.suspendAtlasScene(true);
    incomingCanvas.style.visibility = incomingHud.style.visibility = 'hidden';
    stage.prepend(incomingCanvas, incomingHud);
    try {
      scene = start({...options, restoreWorld: false, controller, preparing: true});
      const loaded = await Promise.race([scene.sceneReady, new Promise(resolve => {
        timeout = root.setTimeout(() => resolve(false), 20000);
      })]);
      validate?.();
      if (!loaded || !scene.me) throw new Error('El personaje o el escenario 3D no terminó de cargar.');
      // beforeActivate debe ejecutarse de forma síncrona antes de cerrar la escena anterior.
      if (beforeActivate !== null) {
        if (Object.prototype.toString.call(beforeActivate) === '[object AsyncFunction]') {
          throw new TypeError('beforeActivate debe ser síncrono.');
        }
        const result = beforeActivate(scene);
        if (typeof result?.then === 'function') {
          if (result instanceof Promise) result.catch(() => {});
          throw new TypeError('beforeActivate debe ser síncrono.');
        }
      }
    } catch (cause) {
      try { if (scene) scene.stop(false); else controller.abort(); }
      finally {
        incomingCanvas.remove(); incomingHud.remove();
        if (old?.live && root.FHMundo === old) {
          old.suspendAtlasScene(false); old.view.size();
        }
      }
      throw new Error('No se pudo abrir ' + name + ': ' + (cause.message || String(cause)), {cause});
    } finally {
      root.clearTimeout(timeout);
    }
    const handle = restoredHexHandles.get(old);
    const destination = options.worldSession ?? options.routeContext?.session;
    const targetSession = activeTravelSessions.get(destination) || destination;
    const sourceSession = handle && (activeTravelSessions.get(handle.session) || handle.session);
    if (handle && targetSession === sourceSession) {
      restoredHexHandles.delete(old);
      restoredHexHandles.set(scene, handle);
    }
    try { if (old?.live) old.stop(options.qaLocalOnly === true ? false : !options.restoreHex && !options.routeContext && !old.routeContext); }
    catch (error) { console.warn('[Lumen atlas] cerrar escenario anterior',error); }
    root.FHMundo = scene;
    canvas.remove(); hud.remove();
    incomingCanvas.style.visibility = incomingHud.style.visibility = '';
    scene.suspendAtlasScene(false);
    return scene;
  }

  // mesa: cómo se juega desde una partida de Lumen. {salir: volver a la partida, dirige: si es quien dirige, solo: si juega por su cuenta}. Sin ella, es el banco de pruebas.
  let mesa = null;
  function start({map = chosen(), forceSoft = false, who = null, mesa: from = mesa, worldSession = null, routeContext = null, hexContext = null, arrivalStore = null, arrivalEntry = null, restoreWorld = true, controller, preparing = false} = {}) {
    const aparte = routeContext || hexContext; // ni el tramo ni el HEX escriben en la partida
    if (arrivalEntry !== null && (routeContext || !preparing || !arrivalStore || worldSession?.busy !== true)) throw new Error('La entrada requiere una llegada en preparación.');
    mesa = from; const banco = !mesa, manda = banco || !!mesa.dirige || !!mesa.solo;
    const leido = restoreWorld && !worldSession ? PT.worldRead(root.localStorage) : null;
    const viejo = !!leido && Object.hasOwn(leido, 'hexJourney') && !!MAPS.mundo();
    if (viejo && map.id === 'mundo') pasaAlMundo(leido, root.localStorage);
    const saved = viejo ? null : leido;
    const taggedRestore = !!saved && Object.hasOwn(saved, 'hexJourney');
    let hexLocalLocked = taggedRestore;
    let pausedForAtlas = preparing || hexLocalLocked, committed = !preparing;
    const ends = controller ?? new AbortController(), {signal} = ends, tag = map.id || 'campo', worldNodeId = map.worldNodeId;
    const stage = doc.getElementById('mundo'), canvas = stage.querySelector('canvas'), hud = stage.querySelector('.m-hud'), note = stage.querySelector('.m-note'), THREE = root.THREE;
    const locked = [];
    function lockHexLocal(value) {
      hexLocalLocked = taggedRestore || value;
      if (hexLocalLocked) {
        for (const node of [hud, canvas]) {
          if (!node.inert) { locked.push(node); node.inert = true; }
        }
      } else {
        for (const node of locked.splice(0)) node.inert = false;
      }
    }
    if (taggedRestore) lockHexLocal(true);
    const rehearsalOptions=rehearsalPlacement.get(map);rehearsalPlacement.delete(map);
    const place = rehearsalOptions ? L.place(map,rehearsalOptions) : L.place(map), view = V.create({THREE, canvas, place, forceSoft}), shop = A.workshop({win: root}), taller = shop; let serial = 0;
    // Lo que cambió en este lugar, y el cuerpo de quien juega entre pelea y pelea.
    // La escena piloto tiene su propio almacén, sin tocar los datos persistentes del asentamiento.
    const snapshot = aparte?.snapshot, memory = new Map();
    const routeStore = aparte ? {getItem: k => memory.get(k) ?? null, setItem: (k,v) => memory.set(k,String(v)), removeItem: k => memory.delete(k)} : null;
    const sceneStorage = () => routeStore || arrivalStore || root.localStorage;
    if (snapshot) for (const [key,value] of Object.entries({
      'lumen.vida': {[snapshot.hero.name]:snapshot.life}, 'lumen.equipo': {[snapshot.hero.name]:snapshot.gear},
      'lumen.ropa': {[snapshot.hero.name]:snapshot.wear}, [`lumen.${tag}.carga`]: {pack:snapshot.pack},
      [`lumen.${tag}.mercado`]: {purse:snapshot.purse,bag:snapshot.bag}, [`lumen.${tag}.cielo`]: snapshot.sky
    })) routeStore.setItem(key,JSON.stringify(value));
    const SAVED = `lumen.${tag}.partida`, open_ = k => { try { return JSON.parse(sceneStorage().getItem(k)); } catch { return null; } }, estado = PT.place(open_(SAVED)), bodies = (v => v && typeof v === 'object' && !Array.isArray(v) ? v : {})(open_('lumen.vida')); let vida_ = null, blackout = 0, combate = null, lanzar = null;
    const life = () => { const k = [hero.name, hero.classId, D.levelOf(hero), hero.str, hero.dex, hero.con, hero.int, hero.wis, hero.cha, hero.weaponId].join(); if (vida_?.key !== k) { if (vida_) bodies[vida_.name] = vida_.save(); vida_ = root.FHMundoDados.vida(D, hero, bodies[hero.name]); const who_ = hero.name, rest_ = vida_.rest; vida_.rest = (long, roll) => { root.FHMundoHoja.rest(who_, long); return rest_(long, roll); }; vida_.key = k; vida_.name = hero.name; } return vida_; }, die = s => 1 + floor(Math.random() * s);
    function preserve() { if (hexLocalLocked || aparte || (arrivalStore && !committed) || !alive || !me) return; if (abierto && !mudando) { const p = riding.current && riding.safePlayer(me) || enCarro()?.junto(1) || me.pos; for (const k of carretas) k.guarda(root.localStorage); abierto.guarda(p[0], p[2]); Cab.guarda(root.localStorage, place.animals, map.abierto.origen); } if (['ground', 'rest'].includes(me.mode) && !combate?.on && !maker) { const p = me.rest?.from || me.pos; estado.at = p.map(v => +v.toFixed(2)); estado.yaw = +me.yaw.toFixed(2); } if(riding.current){const safe=riding.safePlayer(me);if(safe){estado.at=safe.map(v=>+v.toFixed(2));estado.yaw=+me.yaw.toFixed(2);}} if (bienes) estado.bienes = bienes.save(); bodies[life().name] = life().save(); try { (arrivalStore || root.localStorage).setItem(RIDE,JSON.stringify(riding.save())); (arrivalStore || root.localStorage).setItem(SAVED, JSON.stringify(estado.save())); (arrivalStore || root.localStorage).setItem('lumen.vida', JSON.stringify(bodies)); } catch {} }
    const party = aparte ? null : root.FHMundoJuntos?.session_ || null, allies = new Map(); let hero = {...READY[0], ...(who || read() || {})}, sheet, me, body = null, limbs = null, shade = view.blob(), asked = 0, alive = true;
    const I = root.FHMundoMarco, sobre = root.FHMundoCabeza.create({doc, hud, screen: p => view.screen(p), now: () => root.performance.now(), icon: id => I.icon(doc, id)}), crown = () => [me.pos[0], me.pos[1] - (me.lift || 0) + body.height * (1 - .3 * (me.crouch || 0) - .6 * (me.prone || 0)) + .14, me.pos[2]], {say, log} = I.teller({doc, note, dice: d => { if (!me || !body || sueno?.asleep) return false; sobre.check(d, crown); return true; }, now: () => root.performance.now(), timer: (f, t) => root.setTimeout(f, t), clock: () => sky?.view?.clock || ''});
    function told(e) {
      if (e.kind === 'caida' && e.dice && combate) { let n = 0; for (let i = 0; i < e.dice; i++) n += die(6); combate.hurt(e.half || alcoba?.fx()?.fall ? floor(n / 2) : n); }
      if (e.kind === 'mochila') return mochila?.tight();
      if (e.kind === 'vuelo') return say(e.fly ? 'Vuelas: mantén el botón para subir, suéltalo para bajar despacio, agáchate para bajar aprisa.' : 'Planeas: caes despacio y sin hacerte daño.');
      if (e.kind === 'moja') { view.water.splash(e.at[0], e.at[1], e.at[2], .25 + e.force); noise({at: e.at, r: 3 + e.force * 5, what: 'pasos'}); return; }
      if (e.kind === 'chapuzon') { view.water.splash(e.at[0], e.at[1], e.at[2], .5 + e.force); noise({at: e.at, r: 6 + e.force * 8, what: 'golpe'}); } if (e.kind === 'chapuzon' || e.kind === 'nada') { say(`Nadas: ${M.inFeet(sheet.swim)} pies por turno${sheet.fish ? '' : ', la mitad que en tierra'}. Agáchate para sumergirte.`); if (mine.on) { light(false); say('El agua apagó tu farol.', 'bad', {short: 'Farol apagado'}); } return; }
      if (e.kind === 'ahogo') return say('Te quedas sin aire y sales a flote.', 'bad', {short: 'Sin aire'});
      if (e.kind === 'caida' && e.water) { if (e.dice) say(`Entras al agua desde ${e.feet} pies: ${e.dice}d6 de daño${e.half ? ', la mitad por entrar limpio' : ''}.`, 'bad', {short: `Caída · ${e.dice}d6`}); return; }
      if (e.kind === 'caida') noise({at: [...me.pos], r: 14, what: 'caida'}); else if (e.kind === 'aterriza' && e.force > .45) noise({at: [...me.pos], r: 2 + e.force * 9, what: 'golpe'});
      if (e.kind === 'tirada') say(`${e.name}: ${e.skill} ${e.d} ${sign(e.mod ?? sheet.athletics)} = ${e.total} contra CD ${e.dc}. ${e.ok ? e.good || 'Te sujetas.' : e.bad || 'Te resbalas.'}`, e.ok ? 'good' : 'bad', {die: {n: e.total, dc: e.dc, ok: e.ok, name: e.skill}});
      else if (e.kind === 'escala') say(`${e.name}: ${e.feet} pies por turno${e.one ? ' con una mano' : ''}.${e.name === 'Escalera' ? ' Corre hacia abajo para deslizarte.' : ''}`); else if (e.kind === 'ventana' && !e.run && e.drop > 1.6) say('Sales de espaldas y te cuelgas del borde.'); else if (e.kind === 'colgado') say('Colgado del borde: adelante para subir, atrás para soltarte.');
      else if (e.kind === 'caida') say(`Caes ${e.feet} pies: ${e.dice}d6 de daño contundente.`, 'bad', {short: `Caída · ${e.dice}d6`}); else if (e.kind === 'aviso') say(e.text + '.', 'ya'); else if (e.kind === 'orilla') say(`${e.feet} pies de caída, ${e.dice}d6. ${e.hang ? 'Sigue hacia la orilla para descolgarte, o salta.' : 'De aquí solo se baja saltando.'}`, 'ya', {short: `${e.feet} pies · ${e.dice}d6`}); else if (e.kind === 'guarda') say('Guardas el arma: hacen falta las dos manos.'); else if (e.kind === 'techo') say('Aquí no cabes de pie.', 'ya', {short: 'Techo bajo'}); else if (e.kind === 'suelo') say('Pecho a tierra: avanzas a la mitad. De cerca te pegan con ventaja; de lejos, con desventaja.');
      else if (e.kind === 'angosto') { const cm = v => Math.round(v * 100); say(e.pack ? `Con el arma a la espalda no pasas: te lo descuelgas y lo llevas en la mano.` : `No cabes: el hueco mide ${cm(e.width)} cm y tu cuerpo, de lado, ${cm(e.need)}.`, e.pack ? '' : 'bad', {short: `No cabes · ${cm(e.width)} cm`}); }
    }
    const roll = () => 1 + floor(Math.random() * 20), luck = () => { const v = roll(); return v === 1 && hero?.lucky ? roll() : v; }; // la suerte de los medianos: un 1 se repite

    // ---- la hora, el clima y las luces
    const AIR = `lumen.${tag}.cielo`, stored = open_(AIR);
    let red = map.caravan?.network || null, redError = false; const lone = !aparte && map.aldea && !worldSession ? root.FHMundoRed?.traveler(root.localStorage) : null, date0 = worldSession?.clock() || lone?.clock || stored?.clock || map.start?.clock; // fuera de la red, la bolsa y el reloj vienen con quien viaja
    if (!aparte && !map.caravan && map.city && ['puerto','villa','odhar'].includes(tag)) try {
      red = root.FHMundoRed.open({storage:root.localStorage,maps:{puerto:MAPS.puerto(),villa:MAPS.villa(),odhar:MAPS.odhar()},current:tag,clock:stored?.clock||map.start?.clock||{year:1492,month:4,day:12,minutes:600}});
    } catch (error) { redError=true; console.error('[Eirden abasto]',error); }
    const keep = (syncWorld = true) => {
      if (aparte || !alive || !committed || hexLocalLocked) return;
      try { (arrivalStore || root.localStorage).setItem(AIR, JSON.stringify({...sky.save(), sueno: sueno.save(), quiet, lantern: mine.on})); } catch {}
      if (syncWorld !== false) {
        if (worldSession) { worldSession.localSync(worldNodeId, sky.game.clock, market); worldSession.save(); }
        else if (red) red.save(sky.game.clock);
        else if (lone) root.FHMundoRed.carry(root.localStorage, {purse: market.purse, bag: market.bag, clock: sky.game.clock});
      }
      preserve();
    };
    let quiet = !!stored?.quiet; const mine = {p: [0, 0, 0], tone: [1, .66, .32], on: !!stored?.lantern, ...SKY.LANTERN, carried: true}, sky = SKY.create({chill: map.climateLocal ? Aldea.chill(map.zone, date0.month) + ({nieve:-6,templado:15,calor:31}[map.zone] - map.climateLocal.temperatureC) : map.aldea ? Aldea.chill(map.zone, date0.month) : map.chill || 0, saved: red || lone || worldSession ? {...(stored || map.start || {}),clock:red ? red.clock() : date0} : stored || map.start, ...(map.sky && {random: () => map.sky}), speed: () => hero.speed || 30, changed: () => root.setTimeout(keep)}), sparks = []; let rules = sky.rules(), glow = 'clara', walked = null, savedAt = 0; if (map.tempo && !stored) sky.tempo = map.tempo; place.space.rough = () => sky.view.wind > .8 && sky.view.fall > .5 ? 1 : 0;
    const Z = root.FHMundoSueno, sueno = Z.create({saved: stored?.sueno, awake: min(960, (sky.game.clock.minutes - 420 + 1440) % 1440)});
    const sound = root.FHWeatherAudio?.createRuntime({root, outside: () => !me || !place.within(me.pos[0], me.pos[2], me.pos[1] + .5), volume: quiet ? 0 : .5}), lamps = () => [...place.lamps, mine, ...(lanzar?.lamps || []), ...people.map(p => p.lamp).filter(Boolean), ...(party ? [...allies.values()].map(a => a.lamp).filter(Boolean) : []), ...sparks];
    const open = p => !view.roof.covered(p); place.space.slick = (p, n, w) => rules.slick && !w?.perks?.grip && open(n ? [p[0] + n[0] * .4, p[1], p[2] + n[2] * .4] : p) ? rules.slick : 0; place.space.mire = (p, w) => rules.mire < 1 && !w?.perks?.snow && open(p) && !Calor.bare(fires(), p, sky.view.snow) ? paved(p) ? (1 + rules.mire) / 2 : rules.mire : 1;
    // Todo lo que calienta: los fuegos del mapa y lo que dejan los conjuros. En el empedrado la nieve cuaja a medias.
    const embers = Calor.trail(), hearths = place.hearths, fires = () => embers.list.length ? [...hearths, ...embers.list] : hearths, paved = p => { const l = place.land, i = Math.round((p[0] + l.half) / l.step), j = Math.round((p[2] + l.half) / l.step); return l.tone[j * l.n + i] === 4; };
    const lightAt = (p, tall) => SKY.levelAt(place, lamps(), sky.level(), p, tall);
    // Un farol colgado del cinto: deja las dos manos libres.
    function lantern() { const g = new THREE.Group(), m = (w, h, d, c, y) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({color: c})); o.position.y = y; g.add(o); return o; }; m(.10, .02, .10, 0x2c2522, -.075); m(.075, .12, .075, 0xffcf78, 0); m(.11, .025, .11, 0x2c2522, .07); m(.03, .05, .03, 0x2c2522, .10); g.visible = false; view.scene.add(g); return g; }
    function carry(lamp, g, w, l) { const h = l.where('Hips'), side = w.armed?.hip === 'L' ? -1 : 1, r = w.height * .098 + .05, s = sin(w.yaw), c = cos(w.yaw), sway = sin(sky.view.time * 5) * min(1, w.speed * .25) * .03; g.position.set(h[0] + c * side * r - s * (.12 + sway), max(h[1] - .12, w.pos[1] + .1), h[2] - s * side * r - c * (.12 + sway)); g.rotation.y = w.yaw; lamp.p = [g.position.x, g.position.y, g.position.z]; }
    // Los personajes traen la luz pintada: se tiñen con la del cielo y la de los faroles cercanos.
    // Bajo tierra no llega el cielo: queda una penumbra pareja y lo demás lo ponen las lámparas y el fuego.
    const buried = v => ({...v, skyPower: 1.4, skyTone: [.66, .7, .86], groundTone: [.42, .38, .36], sunPower: 0, elevation: -1, night: 1, horizon: [.015, .014, .02], zenith: [.01, .01, .015], stars: 0, cloud: 1, fog: 0, fall: 0, rain: 0, snow: 0, wet: 0, wind: 0, reach: [9, 26]});
    function tint(b, w) { const base = map.cave ? [.62, .63, .7] : sky.view.tint, warm = SKY.warmth(lamps(), [w.pos[0], w.pos[1] + w.height * .6, w.pos[2]]), inside = place.within(w.pos[0], w.pos[2], w.pos[1] + .5), eyes = sky.view.night * .12, k = [0, 1, 2].map(i => min(1, base[i] * (inside ? .85 : 1) + warm[i] + eyes)); b.group.traverse(o => { if (o.material?.isMeshBasicMaterial && !o.userData.own) o.material.color.setRGB(...k); }); }
    // Quien se ve por visión en la oscuridad va en grises; quien solo se recuerda, en gris y a medias, donde se le vio por última vez.
    function veil(b, k = {value: 0}) { b.gris = k; if (view.flat) return; const seen = new Set(); b.group.traverse(o => { for (const m of [o.material].flat()) if (m && !seen.has(m) && !m.isShaderMaterial) { seen.add(m); const base = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m), own = key ? key() : ''; m.onBeforeCompile = (s, r) => { base?.call(m, s, r); s.uniforms.fhGris = k; s.fragmentShader = 'uniform float fhGris;\n' + s.fragmentShader.replace('#include <fog_fragment>', 'if(fhGris>.01){float q=dot(gl_FragColor.rgb,vec3(.3,.55,.15));gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(q),min(1.,fhGris));if(fhGris>1.&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)<.5)discard;}\n#include <fog_fragment>'); }; m.customProgramCacheKey = () => 'gris' + own; m.needsUpdate = true; } }); }
    function paint(b, k) { b.group.traverse(o => { if (o.material?.isMeshBasicMaterial && !o.userData.own) o.material.color.setRGB(k, k, k); }); }
    /* Cómo ve el jugador a cada quien en este cuadro. Al perderlo de vista, su figura se queda gris en el último lugar hasta que se le olvida o vuelve a mirar ahí y ya no está. */
    let eyesAt = -1, eyesOf = null; function glimpse(p, now) {
      if (p.gone) { p.known = false; p.memo = null; p.b.group.visible = p.shade.visible = false; return; }
      if (eyesAt !== tick) { eyesAt = tick; eyesOf = wits(hero); } const eyes = eyesOf; p.how = view.above(p.w.pos) ? null : view.knows(p.w.pos, () => { if (tick % 8 === p.seed8 || p.lit === undefined) p.lit = SKY.levelAt(place, lamps(), 'oscura', p.w.pos, p.w.height) !== 'oscura'; return p.lit; }); const was = p.known; p.known = !!p.how;
      if (p.known) { p.memo = null; p.last = [...p.w.pos]; } else { if (was) p.memo = {at: p.last, until: now + O.span(eyes.int), from: now, gone: 0}; if (p.memo) { const m = p.memo, there = view.knows(m.at, () => SKY.levelAt(place, lamps(), 'oscura', m.at) !== 'oscura'); m.gone = there ? m.gone + 1 : 0; if (now > m.until || m.gone > 12 || view.above(m.at)) p.memo = null; } }
      p.b.group.visible = p.shade.visible = p.known || !!p.memo; p.b.gris.value = p.memo ? 2 : p.how === 'gris' ? 1 : 0; if (p.memo) paint(p.b, .14 + .28 * min(1, (p.memo.until - now) / (p.memo.until - p.memo.from) * 2)); else if (p.how === 'gris') paint(p.b, .62);
    }
    function flare(p, tone, r = 1) { if (tone === E.TONES.fuego.main) embers.add(p, place.space.floorAt(p[0], p[2], p[1] + .4).y, max(.55, min(1.7, r / 2.2))); const c = new THREE.Color(tone); sparks.push({p: [...p], tone: [c.r, c.g, c.b], on: true, bright: 5, dim: 11, carried: true, hidden: true, life: .7, full: [c.r * 1.3, c.g * 1.3, c.b * 1.3]}); }
    const belt = lantern(); function light(on = !mine.on) { mine.on = on; say(on ? 'Farol encendido: luz clara a 30 pies y tenue otros 30.' : 'Farol apagado.'); keep(); }
    function weather(dt) {
      if (walked) { const d = hypot(me.pos[0] - walked[0], me.pos[1] - walked[1], me.pos[2] - walked[2]); if (!convoy && d > 1e-4 && d < .8) sky.move(d); } walked = [...me.pos]; const was = sky.level(), then = sky.view.minute, v = sky.step(dt, !convoy && sky.tempo === 'vivo' ? trato.flow(dt) : 0), now = sky.level(), dusk = now !== 'clara'; for (const l of place.lamps) if (!l.mando) l.on = dusk || !!l.fire; if (convoy) logisticsTick(); else if (map.city) { lapse(v, then); if(tick%20===0)unloadingVisual(); } repose(dt, v.minute - then);
      if (tick % 8 === 0) { rules = sky.rules(); glow = lightAt(me.pos, me.height); } if (was !== now && !v.moving) say(now === 'tenue' ? 'La luz baja: penumbra.' : now === 'oscura' ? 'Cae la noche. ' + (sight_().darkvision ? `Sin luz ves a ${Math.round(sight_().darkvision / M.FT)} pies, en grises.` : 'Sin luz solo ves lo que tienes enfrente.') : 'Ya es de día.');
      belt.visible = mine.on; if (mine.on) carry(mine, belt, me, limbs); for (const p of people) if (p.w && p.lantern) { p.lamp ||= {p: [0, 0, 0], tone: [1, .62, .28], ...SKY.LANTERN, carried: true}; p.hung ||= lantern(); p.lamp.on = dusk; p.hung.visible = dusk && p.known; p.lamp.hidden = !p.hung.visible; carry(p.lamp, p.hung, p.w, p.limbs); }
      for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; if ((s.life -= dt) <= 0) sparks.splice(i, 1); else s.tone = s.full.map(c => c * s.life / .7); }
      tint(body, me); for (const p of people) if (p.w) { const look = p.memo ? 'memo' : p.how; if (look === 'color' && (p.toned !== look || (tick + p.seed8) % 4 === 0)) tint(p.b, p.w); p.toned = look; } sound?.update(dt, {phase: v.flakes > v.rain ? 'nieve' : v.fall > .02 ? 'lluvia' : 'ninguna', intensity: v.fall, lightning: v.lightning}); if ((savedAt += dt) > 6) { savedAt = 0; keep(); larder(); }
    }
    /* Descansar y dormir. Sentado o acostado el tiempo corre; acostado y a gusto, primero cabecea y luego se duerme: todo queda a oscuras hasta que despierta. */
    const lids = el('div', 'm-lids'), dream = el('p'), rouse = el('button', '', 'Despertar'); lids.append(el('i'), el('i'), dream, rouse); rouse.type = 'button'; rouse.onclick = () => wake('Te despiertas'); lids.hidden = true; hud.prepend(lids); let plan = null, sleepFor = 0, tried = 0, heard = new Set(), forced = false;
    const inCity = () => sky.tempo === 'vivo' && map.city, here = () => { const p = me.pos, v = sky.view, h = place.within(p[0], p[2], p[1] + .5), r = me.rest, f = place.space.floorAt(p[0], p[2], p[1] + .2), n = f.n || [0, 1, 0]; return {temp: v.temp, bed: !!r && !r.seat.floor && r.seat.kind === 'acuesta', indoors: !!h, covered: view.roof.covered(p) || !!campamento?.cubre(p), rain: v.fall, damp: v.wet, snow: v.snow, water: max(0, min(9, place.space.water(p[0], p[2]) - p[1] + .02)), soaked: sueno.soaked, slope: hypot(n[0], n[2]), danger: trato.danger > .5}; };
    function rest(lie, sure = false) { if (routeContext || hexContext && lie) return; if (!me || sueno.asleep) return; if(riding.current)return disallowRide(); if (lie && !sure && !(me.mode === 'rest' && !me.rest.seat.floor)) return alcoba.ask(() => rest(true, true)); if (me.lying) { me.lie(false); plan = {lie, t: 0}; return; } if (me.mode === 'rest' && !me.rest.seat.floor) return; press.crouch = false; low.setAttribute('aria-pressed', 'false'); me.rug(lie); }
    function doze(n = sueno.need) { sleepFor = n; heard = new Set(); forced = false; me.asleep = true; trato.tiempo.stop(); if (inCity()) trato.tiempo.begin('sueno', n); else sky.wait(n); }
    function wake(why, tone = '') { const r = sueno.wake(); if (!r) return; me.asleep = false; if (inCity()) trato.tiempo.stop(); else sky.halt(); const h = TT.span(r.slept); if (r.long) { rested_(); noche_(); life().rest(true, die); combate.vital(); } say(`${why}: dormiste ${h}. ${r.long ? 'Descanso largo completo.' : 'Para un descanso largo hacen falta 6 horas de sueño.'}${r.long && alcoba.quality < .8 ? ' La armadura no te dejó descansar bien.' : ''}`, tone || (r.long ? 'good' : ''), {short: r.long ? `Descanso largo · ${h}` : `Dormiste ${h}`}); keep(); if (tone === 'bad') me.rise(); }
    function repose(dt, gone) {
      const r = me.rest, lying = !!r && r.b >= 1 && !r.up, sitting = !!r && !lying && r.k >= 1 && !r.up, pose = lying ? 'acostado' : sitting ? 'sentado' : 'pie', out = !place.within(me.pos[0], me.pos[2], me.pos[1] + .5), T = trato.tiempo, task = inCity() ? T.task() : null; if (plan && (plan.t += dt) > .2 && me.prone <= 0) { const l = plan.lie; plan = null; me.rug(l); }
      sueno.pass(gone > 0 && gone < 1440 ? gone : 0, {pose: camp ? "sentado" : pose, work: me.speed > 3 ? alcoba.fx()?.march ? 1 : 2 : me.speed > .3 ? 1 : 0, wet: me.wet / me.height, warm: !out, calm: !!camp || pose !== 'pie' || task?.what === 'corto', ease: alcoba.quality}); if (sueno.short) { rested_(); const n = life().rest(false, die); combate.vital(); say(`Descanso corto completo.${n ? ` Recuperas ${n} PG.` : ''}`, 'good', {short: n ? `Descanso corto · +${n} PG` : 'Descanso corto'}); }
      if (sueno.asleep) {
        if (sueno.slept < sleepFor - .5) { if (inCity()) { if (!T.task() && trato.danger < .5) T.begin('sueno', sleepFor - sueno.slept); } else if (!sky.view.moving) sky.wait(sleepFor - sueno.slept); } if (sueno.slept >= sleepFor - .5) wake('Despiertas', 'good'); else if (trato.danger > .5) wake('El peligro te despierta', 'bad'); else if (tick % 20 === 0) { const c = Z.comfort(here()); if (!c.ok && sueno.slept > 1 && !forcedNap) wake('Te despiertas porque ' + c.why[0], 'bad'); else if (out || r?.seat.floor) for (const p of people) if (p.w && p.mind && !p.target && !p.mind.asleep && !heard.has(p) && hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2]) < (p.watch && out ? 4 : 1.6) && abs(p.w.pos[1] - me.pos[1]) < 1.5) { heard.add(p); if (p.watch && out && map.city) { trato.voice(p, 'Aquí no se duerme. Vete a la posada.', 'bad'); wake('Un guardia te despierta', 'bad'); break; } const d = min(roll(), roll()) + (wits(hero).passive - 10); if (d >= 12) { wake('Unos pasos te despiertan'); break; } } }
      } else {
        if (lying || sitting && forced) { if ((tried -= dt) <= 0) { tried = 1; ease = forced ? {ok: true} : Z.comfort(here()); if (ease.ok && sueno.awake < 60 && !forced) ease = {ok: false, text: 'Todavía no tienes sueño. Descansas con los ojos abiertos.'}; if (!ease.ok && told_ !== ease.text) say(told_ = ease.text, 'ya'); } if (forced) { forcedNap = true; sueno.drop(); doze(); } } else { tried = 0; ease = null; told_ = ''; }
        const news = sueno.step(dt, {lying, ok: !!ease?.ok}); if (news === 'cabeceo') say('Se te cierran los ojos.'); if (news === 'dormido') { forcedNap = false; doze(); }
        // Mientras descansa, el reloj corre un poco más aprisa.
        const want = sitting ? 'sentado' : lying && !sueno.asleep ? 'acostado' : null; if (inCity()) { if (T.task()?.pace && T.task().what !== want) T.stop(); if (want && !T.task() && !sueno.asleep && trato.danger < .5) T.begin(want); } else if (want && !sky.view.moving) sky.pass(Z.POSES[want].pace * dt);
        // La armadura de torneo: en el pueblo la reconocen y saludan, una persona a la vez.
        if (tick % 60 === 30 && alcoba.fx()?.say === 'torneo' && me.mode === 'ground' && (aplauso -= 1) <= 0 && !combate.on && !trato.talking && trato.danger < .3) { const p = people.find(p => p.w && p.mind && !p.mind.asleep && !p.foe && !p.thief && !p.watch && !p.gone && !vitoreo.has(p.id) && p.mind.want !== 'huye' && !combate.holds(p) && hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2]) < 5 && abs(p.w.pos[1] - me.pos[1]) < 1.5 && N.sees(p, me.pos, {speed: me.speed}).look); if (p) { aplauso = 20; vitoreo.add(p.id); p.heed = {at: [...me.pos], t: 3}; trato.bubble(p, ['¡Miren, de las justas!', '¡Qué armadura! Te vi en el torneo.', '¡Suerte en la próxima justa!'][vitoreo.size % 3], 4); } }
        if (tick % 60 === 0 && gone < 5) { const q = sueno.strain(alcoba.fx()?.march ? () => max(roll(), roll()) : roll, M.traits(hero).con || 0); if (q) { say(`Te vence el sueño: Constitución ${q.total} contra CD ${q.dc}. ${q.ok ? 'Aguantas otra hora.' : 'Te caes dormido.'}`, q.ok ? '' : 'bad', {die: {n: q.total, dc: q.dc, ok: q.ok, name: 'Constitución'}}); if (!q.ok && me.mode === 'ground') { forced = true; me.rug(true) || me.rug(false); } else if (!q.ok && r) forced = true; } }
      }
      if (sueno.asleep) sueno.step(dt); const k = max(sueno.shut, blackout); lids.hidden = k < .01; if (!lids.hidden) { lids.style.setProperty('--k', k.toFixed(3)); const w = sueno.asleep ? `Duermes · ${sky.view.clock}` : ''; if (dream.textContent !== w) dream.textContent = w; rouse.hidden = !sueno.asleep; } hud.classList.toggle('duerme', sueno.asleep);
    } let ease = null, told_ = '', forcedNap = false;
    // El carcaj de adorno sobra en quien juega: el suyo va en la mochila y enseña las flechas que quedan.
    const unquiver = s => s?.accessories?.some(a => a.type === 'carcaj') ? {...s, accessories: s.accessories.filter(a => a.type !== 'carcaj')} : s;
    async function dress(profile, sheetOf, at, yaw, tell, spec = null, under = null, shop = taller, still = false) {
      const {look = null, ...who} = profile || {}, key = 'm' + ++serial, yo = tell === told;
      // El cuerpo entra al mundo con sus ciclos básicos, sin depender de la
      // prioridad de los encargos de clips que siguen a la carga de la malla.
      const movement = ['Reposo', 'Caminar', 'Correr'];
      const form = what => shop.ask({act: 'actor', key, ...what,
        size: view.state.shadows ? 1024 : 512, clips: still ? ['Reposo'] : movement}, () => still ? 9 : 5);
      let data = await form(spec ? {spec: yo ? unquiver(spec) : spec} : {profile: who, look, under});
      if (yo && !spec && unquiver(data.spec) !== data.spec) data = await form({spec: unquiver(whole(data))});
      // Un hada diminuta es el mismo cuerpo a escala, de unos 60 cm.
      if (RZ.tiny(sheetOf)) { const k = .6 / data.height; data = {...data, scale: data.scale * k, height: data.height * k}; }
      const b = view.person(A.body(THREE, data));
      b.data = data;
      b.fade(1);
      b.play('Reposo');
      const hold = S.fit(data);
      b.sheath = hold;
      b.bulk = root.FHMundoBulto;
      b.scabbard = S.wear(THREE, b, hold);
      const extras = still ? (b.armed ? ['Reposo' + FREE] : []) : ['En guardia', ...(sheetOf.fly ? ['Volar'] : []),
        ...(b.armed || yo ? ['Ataque'] : []),
        ...(b.armed ? movement.map(name => name + FREE) : [])];
      for (const name of extras) shop.ask({act: 'clip', key, name}, () => 4).then(clip => {
        if (alive && b.group.parent) b.learn(clip);
      }, () => {});
      b.girth = C.girth(b); b.warm = Gesto.warmth(data.spec); const traits = M.traits({...sheetOf, height: b.height, bound: place.bound, girth: b.girth}), w = M.walker(place.space, traits, {at, yaw, roll: tell === told ? luck : roll, tell}); w.perks = Abrigo.perks(data.spec); if (hold) { w.armed = {back: hold.style === 'correa', side: hold.side, two: hold.two, time: hold.time * (traits.unsling && hold.style === 'correa' ? .55 : 1), focus: hold.focus, hip: hold.cross ? hold.side === 'L' ? 'R' : 'L' : null}; w.drawn = sheetOf.drawn ?? hold.focus; w.draw = w.drawn ? 1 : 0; } return {b, w, traits, limbs: C.create(b, place.space, {height: b.height, seed: profile?.seed || profile?.name || 'yo'}), key, yard: shop, face: data.face, spec: whole(data)};
    }
    // La ficha que devuelve el Motor no trae la estatura de la especie: se vuelve a poner para que el otro cuerpo mida igual.
    const whole = d => ({...d.spec, tall: d.scale * (1 + ((d.spec.body.legLength ?? 1) - 1) * .3656)});
    // Cambiarse: otro cuerpo para la misma persona, sin moverla de donde está.
    async function swapBody(spec) { const mine = ++asked, h = hero, made = await dress(null, gifted(h), [...me.pos], me.yaw, told, spec); if (mine !== asked || !alive) { made.b.scabbard?.dispose(); made.b.dispose(); shop.drop(made.key); return false; } body.scabbard?.dispose(); body.dispose(); shop.drop(body.key); body = made.b; body.key = made.key; limbs = made.limbs; me.who = sheet = made.traits; me.perks = Abrigo.perks(spec, mochila?.clothes); const was_ = me.drawn; me.armed = made.w.armed || null; me.drawn = !!me.armed && (was_ || !!made.w.drawn); me.draw = me.drawn ? 1 : 0; card(made.face); return true; }
    // El probador de la mochila: un cuerpo aparte, que no sale al mundo, para ver la prenda puesta antes de ponérsela o pagarla.
    async function tryOn(spec) {
      if (alcoba.gear?.level === 'nada') return null; const made = await dress(null, gifted(hero), [...me.pos], me.yaw, () => {}, unquiver(spec), null, taller, true), {b, w, limbs: l} = made, free = 'Reposo' + FREE;
      b.group.visible = false; const o = {b, step(dt) { if (!w.armed || !b.play(free)) b.play('Reposo'); l.set(w, w.pos, w.yaw, dt); b.step(dt, 1); }, drop() { b.scabbard?.dispose(); b.dispose(); shop.drop(made.key); }}; if (!alive) { o.drop(); return null; } o.spec = spec; return o;
    }
    // Lo que dan las prendas encantadas que trae puestas.
    const boon = () => Abrigo.gifts(mochila?.clothes), gifted = h => boon().climb ? {...h, climb: max(h.climb || 0, h.speed || 30), swim: max(h.swim || 0, h.speed || 30)} : h, sight_ = () => { const w = wits(hero), d = boon().dark * M.FT; return d ? {...w, darkvision: (w.darkvision || 0) + d} : w; };
    // El creador: la misma persona se va redibujando en su sitio mientras se elige. Nada se guarda hasta aceptar.
    let maker = null;
    async function preview(h) { const mine = ++asked, made = await dress(profileOf(h), h, [...me.pos], me.yaw, told, null, alcoba.under(h)); if (mine !== asked || !alive || !maker) { made.b.scabbard?.dispose(); made.b.dispose(); shop.drop(made.key); return null; } body.scabbard?.dispose(); body.dispose(); shop.drop(body.key); body = made.b; body.key = made.key; limbs = made.limbs; me.perks = made.w.perks; me.armed = made.w.armed || null; me.drawn = !!me.armed && !!made.w.drawn; me.draw = me.drawn ? 1 : 0; return made.spec; }
    function create(from = null, start = null, gift = null) {
      if (aparte) return;
      if (maker || !me || alcoba.busy) return; if (me.mode !== 'ground' || trato.danger > .5) return say('Ponte de pie, en calma y en tierra firme para eso.', 'ya'); if (me.lying) me.lie(false);
      const c = view.cam, was = {yaw: c.yaw, far: c.far, pitch: c.pitch}, old = hero, aim = near => { const w = root.innerWidth, t = root.innerHeight; const low = t <= 480, side = low || w >= 900 && root.matchMedia?.('(pointer:fine)').matches; c.yaw = me.yaw + .3; c.far = (near ? 1.25 : side ? 3.8 : 4.5) * max(.62, min(1.1, body.height / 1.75)); c.pitch = near ? .02 : .12; view.camera.setViewOffset?.(w, t, side ? Math.round(w * (low ? .26 : .19)) : 0, Math.round(t * (side ? near ? -.02 : low ? .03 : .1 : near ? .2 : .27)), w, t); }, end = () => { maker = null; Object.assign(c, was); view.camera.clearViewOffset?.(); };
      // De frente y sin nada en medio: si un poste o un muro tapa, se voltea a donde haya vista limpia. Los demás esperan fuera de cuadro.
      const free = k => [.35, .8].every(u => [-.5, -.4, -.3, -.2, -.1, 0, .1, .2, .3, .4, .5].every(o => { const d = [sin(k), cos(k)]; return !place.space.ray([me.pos[0] + d[1] * o + d[0] * .4, me.pos[1] + body.height * u, me.pos[2] - d[0] * o + d[1] * .4], [d[0], 0, d[1]], 5); })), clean = [0, .7, -.7, 1.4, -1.4, 2.1, -2.1, PI].find(v => free(me.yaw + v + .3)); if (clean) me.yaw += clean;
      maker = root.FHMundoCreador.open({el, drawer, from, h: {start, most: gift ? 20 : from?.making && (libre || campaign) ? from.making.level || 1 : libre ? 1 : 20, levelNote: from ? `Para subir de nivel usa «Subir a nivel» en su hoja${campaign ? ', con permiso del director' : ''}.` : 'En el mundo libre se empieza en nivel 1 y se sube jugando.', title: gift && `Personaje para ${gift.name}`, label: gift ? `Dar a ${gift.name}` : campaign && !from ? 'Enviar al director' : '', preview, aim, guide: h => shop.ask({act: 'guia', profile: {speciesId: h.speciesId, subraceId: h.subraceId}}, () => 6), taken: name => !gift && READY.some(r => r.name === name) || !gift && cast().some(r => r.name === name), cancel: () => { end(); wear(old, true); }, done: (h, was_) => { end(); if (gift) { wear(old, true); return say(envio.give(gift.to, h.making) ? `Le mandas ${h.name} a ${gift.name}.` : 'No se pudo mandar.', 'good'); } if (campaign && !(was_?.making && root.FHMundoEnvio.sameRules(was_.making, h.making))) { wear(old, true); return say(envio.submit(h.making) ? `${h.name} está esperando al director.` : 'No se pudo mandar.', 'good'); } alcoba.fresh(h); for (const k of ['suelto', 'nativa', 'torpe']) delete h[k]; arnes(h.name, null); keepCast([h, ...cast().filter(r => r.name !== h.name && r.name !== was_?.name)]); wear(h, true); say(`${h.name} entra a Lumen.`, 'good'); }}});
    }
    /* Subir de nivel sin salir del mundo ni volver a vestirse. Las heridas, espacios y usos gastados se quedan;
     * solo se suma lo que el nivel nuevo trae. */
    /* Mundo libre: se crea sin permiso y en nivel 1. Campaña: el director crea y da, o quien juega crea y envía. */
    const libre = !mesa || !!mesa.solo, campaign = !libre && !mesa.dirige && !!party;
    function arrive(d, how) {
      try { const h = root.FHMundoCreador.hero(d); alcoba.fresh(h); for (const k of ['suelto', 'nativa', 'torpe']) delete h[k]; arnes(h.name, null); root.FHMundoHoja.forget(h.name); keepCast([h, ...cast().filter(r => r.name !== h.name)]); if (h.name === hero.name && !maker && !combate.on) wear(h, true); say(`${how} ${h.name}. Está en tu hoja, con tu elenco.`, 'good'); }
      catch (error) { console.error('[Lumen envío]', error); say('Llegó un personaje que no se pudo abrir.', 'bad'); }
    }
    const envio = !libre && party ? root.FHMundoEnvio.create({send: p => party.parcel(p), self: () => party.id, director: !!mesa.dirige, got: (what, d) => {
      if (what === 'pide') say(`${d.name} pide entrar a la campaña. Míralo en Dirigir.`, 'good'); else if (what === 'devuelto') say(`El director devolvió a ${d.name}. Corrígelo desde tu hoja.`, 'ya'); else arrive(d, what === 'dado' ? 'El director te dio a' : 'El director aceptó a');
    }}) : null; if (envio) party.onparcel = (m, p) => envio.receive(m.id, p);
    // Lo que el director ve: quién espera y a quién crearle uno.
    function arrivals() {
      const box = el('div'), Cr = root.FHMundoCreador, press = (text, go, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = go; return b; };
      for (const a of envio.asks) {
        let h; try { h = Cr.hero(a.d); } catch { continue; }
        const card = el('div', 'm-envio'), acts = el('div', 'm-row'), more = el('details', 'm-fold'), saber = el('ul', 'm-saber'), sheet_ = root.FHMundoHoja.data(h);
        for (const t of sheet_ ? [...sheet_.spells, ...sheet_.dotes, ...sheet_.clase, ...sheet_.raza] : []) { const li = el('li'); li.append(el('strong', '', t.name)); saber.append(li); }
        more.append(el('summary', '', 'Ver lo que trae'), saber);
        const done_ = ok => { envio.answer(a.id, ok); card.replaceChildren(el('p', 'm-help', ok ? `Aceptaste a ${h.name}.` : `Devolviste a ${h.name}.`)); };
        acts.append(press('Aceptar', () => done_(true), 'main'), press('Devolver', () => done_(false)));
        card.append(el('strong', '', h.name), el('p', 'm-help', `Nivel ${h.level} · ${h.job} · ${Cr.races.find(r => r.id === h.speciesId)?.name || h.speciesId}${h.tiny ? ' diminuta' : ''}`), el('p', 'm-help', `FUE ${h.str} · DES ${h.dex} · CON ${h.con} · INT ${h.int} · SAB ${h.wis} · CAR ${h.cha} (${h.making.method === 'dice' ? 'con dados' : 'números fijos'})`), more, acts); box.append(card);
      }
      const who = [...party.players];
      if (!who.length && !envio.asks.length) box.append(el('p', 'm-help', 'Aquí salen quienes estén en el mapa y los personajes que te manden.'));
      for (const m of who) { const row = el('div', 'm-uso'), text = el('span'); text.append(el('strong', '', m.ficha.name), el('small', '', 'está en el mapa')); row.append(text, press('Crearle personaje', () => { panel(false); create(null, null, {to: m.id, name: m.ficha.name}); })); box.append(row); }
      return box;
    }
    // Lo que quien juega mandó y sigue sin respuesta, o le devolvieron.
    function waiting() {
      const w = envio?.mine, box = el('div', 'm-row'); if (!w || mesa.dirige) return box;
      box.append(el('p', 'm-help', w.back ? `El director devolvió a ${w.d.name}.` : `${w.d.name} está esperando al director.`));
      if (w.back) { const b = el('button', 'main', `Corregir a ${w.d.name}`); b.type = 'button'; b.onclick = () => { panel(false); create(null, w.d); }; box.append(b); }
      return box;
    }
    /* En una mesa con director, quien juega sube solo con su permiso. Dirigiendo o jugando por su cuenta, cuando quiera. */
    const nextLevel = () => (hero.making?.level || 1) + 1, allowed = () => manda || !party || root.FHMundoHoja.permitted(hero.name, party.facts) >= nextLevel(), unfolded = new Set(['usos']);
    function levels() {
      const box = el('div'), Ho = root.FHMundoHoja, who = [...party.players].map(m => m.ficha).filter(f => f.level && f.level < 20);
      if (!who.length) box.append(el('p', 'm-help', 'Aquí salen quienes estén en el mapa con un personaje propio.'));
      for (const f of who) {
        const row = el('div', 'm-uso'), text = el('span'), n = f.level + 1, ok = () => (party.facts.get(Ho.factKey(f.name))?.v || 0) >= n, b = el('button', '', ok() ? 'Permitido' : `Permitir nivel ${n}`); b.type = 'button'; b.disabled = ok();
        text.append(el('strong', '', f.name), el('small', '', `Nivel ${f.level}`)); b.onclick = () => { party.fact(Ho.factKey(f.name), n); b.textContent = 'Permitido'; b.disabled = true; }; row.append(text, b); box.append(row);
      }
      return box;
    }
    function levelUp() {
      if (maker || !me || alcoba.busy || !root.FHMundoCreador.canLevel(hero)) return; if (!allowed()) return say('Pídele permiso al director para subir de nivel.', 'ya'); if (me.mode !== 'ground' || trato.danger > .5 || combate?.on) return say('Ponte de pie, en calma y en tierra firme para eso.', 'ya');
      const old = hero, maximum = h => root.FHMundoDados.vida(D, RZ.fit(h)).max;
      maker = root.FHMundoCreador.openLevel({el, drawer, hero: {...old}, hp: maximum, cancel: () => { maker = null; }, done: next => {
        maker = null; const before = life().save(), a = root.FHMundoDados.vida(D, old), b = root.FHMundoDados.vida(D, next);
        bodies[next.name] = {...before, hp: before.hp > 0 ? before.hp + b.max - a.max : before.hp, dice: before.dice + b.sheet.level - a.sheet.level, slots: b.sheet.slots.map((n, i) => max(0, n - ((a.sheet.slots[i] || 0) - (before.slots[i] || 0))))};
        vida_ = null; hero = next; if (cast().some(r => r.name === hero.name)) keepCast(cast().map(r => r.name === hero.name ? hero : r)); else keepCast([hero, ...cast()]);
        if (committed && !aparte && !hexLocalLocked) { write(hero); party?.wear(shown_()); }
        const t = M.traits({...gifted(hero), height: body.height, bound: place.bound, girth: body.girth}), walker = me; me = M.walker(place.space, t, {at: walker.pos, yaw: walker.yaw, roll: luck, tell: told}); Object.assign(me, {armed: walker.armed, drawn: walker.drawn, draw: walker.draw, perks: walker.perks}); sheet = t;
        life(); preserve(); card(); combate?.vital(); say(`${hero.name} sube a nivel ${hero.level}.`, 'good');
      }});
    }
    // El cuerpo con todo puesto, solo como datos: de aquí salen las prendas que se dejan por ahí.
    const kit = async what => { const key = 'f' + ++serial, d = await shop.ask({act: 'actor', key, ...what, live: false, size: view.state.shadows ? 1024 : 512, clips: []}, () => 6); shop.drop(key); return d; };
    /* La ropa doblada que está en el mundo (estantes y piso): la prenda del Motor, teñida con la luz de su lugar. null si aún no está hecha; en la vista sencilla no hay. */
    const doblez = view.flat || !root.FHMundoDoblez ? null : root.FHMundoDoblez.create({THREE, kit: spec => kit({spec}), url: root.FHMundoDoblez.PHOTOS}), cloths = new Set(); let clothT = 0;
    function cloth(id, at, yaw = 0, size = 1) { const o = doblez?.copy(id); if (!o) return null; const G = o.group, base = o.dispose; veil(o); G.position.set(...at); G.rotation.y = yaw; G.scale.setScalar(size); view.scene.add(G); o.at = {pos: G.position.toArray(), height: .3}; tint(o, o.at); cloths.add(o); o.dispose = () => { cloths.delete(o); base(); }; return o; }
    function air(dt) { if ((clothT -= dt) > 0) return; clothT = .5; for (const o of cloths) { const see = view.eyes.sees(o.at.pos[0], o.at.pos[2], 1); o.group.visible = !!see; if (see) tint(o, o.at); } }
    // Los pozos: nivel, soga y cubeta. Se guarda a qué nivel quedó cada uno.
    const NIVEL = `lumen.${tag}.pozos`, pozos = root.FHMundoPozo.create({THREE, view, place, fx: {chips: (...a) => fx.chips(...a)}, saved: open_(NIVEL)}); place.pozos = pozos;
    const SURCO = `lumen.${tag}.arado`, arado = root.FHMundoArado.create({THREE, view, place, caballo: id => horses.active.get(id), fx: {chips: (...a) => fx.chips(...a)}, minute: sky.view.minute || 0, saved: open_(SURCO)}); place.arado = arado;
    const REBANO = `lumen.${tag}.granja`, Animales = root.FHMundoAnimales, moving = new Set(), granja = map.granja && Animales ? Animales.create({spec: map.granja, seed: tag, minute: sky.view.minute || 0, saved: open_(REBANO), height: (x, z) => place.land.ground(x, z).y, free: Animales.room(place, s => !s.herd)}) : null; place.granja = granja;
    const rebano = granja && Animales.stage({THREE, view, place, farm: granja, fx: {chips: (...a) => fx.chips(...a)}, tint: (b, w) => tint(b, w), most: view.state.shadows ? 40 : 14});
    // Lo que el taller necesita para dibujar a un héroe: quién es (look), de qué raza y clase, y lo que su kit le pone encima.
    const profileOf = h => ({seed: h.seed || h.name, again: h.again || 0, name: h.name, classId: h.classId, speciesId: h.speciesId, subraceId: h.subraceId || '', ancestry: h.ancestry || '', body: h.body || '', armorId: h.armorId, weaponId: h.weaponId, shield: h.shield, style: h.style || '', tint: h.tint ?? null, outfit: h.outfit || null, plain: !!h.plain, look: h.look || null});
    /* La armadura que trae cada quien si ya se la cambió, por nombre. Lo demás de su ficha no se toca. */
    const ARNES = 'lumen.armadura', arneses = () => { try { const v = JSON.parse(root.localStorage.getItem(ARNES)); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }, arnes = (name, v) => { try { const all = arneses(); if (v) all[name] = v; else delete all[name]; root.localStorage.setItem(ARNES, JSON.stringify(all)); } catch { /* sin almacén dura lo que la partida */ } };
    const armored = h => ({...h, ...(Ar.clean(arneses()[h.name]) || {})});
    // Cambiar una pieza de la armadura (id null: quitársela; slot 'todo': quitarse todas). Toma sus minutos; si algo interrumpe, queda como estaba.
    // Quien atiende sale a ayudar: se para detrás y cierra las correas.
    let aided = null; function aide(on) { if (aided) { const p = aided; aided = null; p.heist = null; root.FHMundoVestir.stop(p.w?.vest); } if (!on || !me) return; if (on.who) { aided = on.who; return; } const far = p => hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2]); aided = people.filter(p => p.shop && p.w && p.mind && !p.mind.asleep && far(p) < 7 && abs(p.w.pos[1] - me.pos[1]) < .6).sort((a, b) => far(a) - far(b))[0] || null; }
    const helper = () => { if (!me) return null; const m = mochila && party ? party.players.find(q => { const a = allies.get(q.id); return a?.w && !a.gone && a.where === tag && q.ficha && hypot(a.w.pos[0] - me.pos[0], a.w.pos[2] - me.pos[2]) < 2.6; }) : null; if (m) return {key: party.keyOf(m), name: nameOf(m), who: allies.get(m.id)}; const d = p => hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2]), p = people.filter(p => p.w && p.mind && (p.soul || p.says) && !p.watch && !p.foe && !p.thief && !p.mind.asleep && !p.mind.chasing && !p.target && !p.gone && p.mind.want === 'rutina' && p.w.mode === 'ground' && !combate.holds(p) && d(p) < 3.2 && abs(p.w.pos[1] - me.pos[1]) < .6).sort((a, b) => d(a) - d(b))[0]; return p ? {name: trato.label(p), who: p} : null; };
    function aiding(dt) { const p = aided; if (!p?.w || !me) return; if (!p.mind) { p.w.vest ||= root.FHMundoVestir.begin('ayuda'); root.FHMundoVestir.step(p.w.vest, dt); return; } const walk_ = walkable ||= root.FHMundoRuta.map(place.space, me.who), at = (p.heist && hypot(p.heist.at[0] - me.pos[0], p.heist.at[2] - me.pos[2]) < 1 ? p.heist.at : [PI, 2.5, -2.5, 1.7, -1.7].map(a => [me.pos[0] + sin(me.yaw + a) * .72, me.pos[1], me.pos[2] + cos(me.yaw + a) * .72]).find(q => walk_.stand(...q) === 1)); if (!at) return; const d = hypot(p.w.pos[0] - at[0], p.w.pos[2] - at[2]); if (!p.heist || hypot(p.heist.at[0] - at[0], p.heist.at[2] - at[2]) > .4) p.heist = {at, near: .45}; if (d < .7) { const t = atan2(me.pos[0] - p.w.pos[0], me.pos[2] - p.w.pos[2]) - p.w.yaw; p.w.yaw += atan2(sin(t), cos(t)) * min(1, dt * 6); p.w.vest ||= root.FHMundoVestir.begin('ayuda'); } }
    async function rearm(slot, id, helped = false, done = null, loose = []) { const h = hero, before = arneses()[h.name] || null, set_ = slot === 'conjunto', whole_ = slot === 'todo', time = set_ ? Ar.SLOTS.reduce((n, s) => n + Ar.minutes(s, Ar.at(h, s), id), 0) : whole_ ? Ar.strip(h) : Ar.minutes(slot, Ar.at(h, slot), id), v_ = set_ ? Ar.full(h, id) : whole_ ? Ar.off(h) : Ar.change(h, slot, id), v = loose.length ? {...v_, piezas: root.FHMundoEquipo.mark(v_.piezas, [...root.FHMundoEquipo.marks(v_.piezas), ...loose])} : v_, was = whole_ ? null : set_ ? Ar.any(h) : Ar.at(h, slot), name = whole_ || !id ? 'Te quitas la armadura' : was ? 'Te cambias la armadura' : 'Te pones la armadura'; return alcoba.change(time * (helped ? .5 : 1), name, async () => { if (hero !== h) return false; arnes(h.name, v); if (await wear({...h, ...v}, true)) { done?.(); return true; } arnes(h.name, before); return false; }, {part: whole_ || set_ ? 'pecho' : slot, off: !id}); }
    // Ajustar lo que se trae puesto: el mismo cuerpo, ya con su bono.
    async function tailor(slot) { const h = hero, Q = root.FHMundoEquipo, before = arneses()[h.name] || null, v = {...Ar.look(h)}; v.piezas = Q.mark(v.piezas, Q.marks(v.piezas).filter(s => s !== slot)); arnes(h.name, v); if (await wear({...h, ...v}, true)) return true; arnes(h.name, before); return false; }
    // Dibujar el casco o no: protege igual.
    async function helmet() { const h = hero, before = arneses()[h.name] || null, v = {...Ar.look(h), sincasco: !h.sincasco}; arnes(h.name, v); if (await wear({...h, ...v}, true)) return true; arnes(h.name, before); return false; }
    // La ficha completa de alguien, con su cara de siempre aunque ya traiga otra armadura. d: los datos del taller.
    const figureOf = async h => { const ask = v => { const {look, ...who} = profileOf(v); return kit({profile: who, look, under: alcoba.under(v)}); }, d = await ask(h), spec = whole(d), one = Ar.crossed(h) ? Ar.same(spec, whole(await ask(Ar.born(h)))) : spec, arnes = Ar.tag(h); return {d, spec: arnes ? {...one, arnes} : one}; };
    // El mismo héroe con otro pecho, solo como datos: para probárselo y para dejarlo en el piso.
    let medida = null; const suits = new Map(), suitOf = id => { const h = {...hero, ...Ar.change(hero, 'pecho', id)}, key = [h.name, h.again, id, h.piezas, h.style, h.tint].join(); if (!suits.has(key)) { if (suits.size > 3) suits.delete(suits.keys().next().value); suits.set(key, figureOf(h).catch(error => { suits.delete(key); throw error; })); } return suits.get(key); };
    const tryArmor = async (slot, id) => { const arms = {arms: alcoba.gear?.armsOn, up: alcoba.gear?.up}, base = slot === 'conjunto' ? root.FHMundoEquipo.outfit((await figureOf({...hero, ...Ar.full(hero, id)})).spec, arms) : slot === 'pecho' ? root.FHMundoEquipo.outfit((await suitOf(id)).spec, arms) : {...alcoba.dressed(), arnes: Ar.tag({...hero, ...Ar.change(hero, slot, id)})}; return tryOn(Abrigo.wear(base, mochila?.clothes || [])); };
    async function wear(h, keep) {
      if (aparte && keep) return false;
      h = RZ.fit(armored(h));
      const entry = !keep && !me && arrivalEntry !== null;
      let at, yaw;
      if (entry) {
        const {at: point, yaw: angle} = arrivalEntry;
        if (!Array.isArray(point) || point.length !== 2 || !Number.isFinite(point[0]) || !Number.isFinite(point[1]) ||
            !Number.isFinite(angle) || !(max(abs(point[0]), abs(point[1])) < place.bound)) throw new Error('Entrada de llegada inválida.');
        const [x, z] = point, ground = place.space.ground(x, z);
        if (!Number.isFinite(ground?.y)) throw new Error('Terreno de llegada inválido.');
        const floor = place.space.floorAt(x, z, ground.y + .5);
        if (!Number.isFinite(floor?.y) || (!floor.s && !(Number.isFinite(floor.n?.[1]) && floor.n[1] >= .64)) ||
            !(place.space.water(x, z) <= floor.y + .12)) throw new Error('Suelo de llegada intransitable.');
        at = [x, floor.y, z];
        yaw = angle;
      } else {
        at = keep && me ? [...me.pos] : !map.abierto && estado.at && max(abs(estado.at[0]), abs(estado.at[2])) < place.bound ? [estado.at[0], place.space.floorAt(estado.at[0], estado.at[2], estado.at[1] + .5).y, estado.at[2]] : (q => [q[0], map.spawnY ?? place.land.ground(...q).y, q[1]])(berth());
        yaw = keep && me ? me.yaw : estado.at ? estado.yaw : map.yaw || 0;
      }
      const mine = ++asked;
      hud.classList.add('busy');
      try { const profile = profileOf(h); const under = alcoba.under(h); let full = null, now = null; if (alcoba.saved(h) || Ar.crossed(h) || Ar.tag(h)) { const o = await figureOf(h), d = o.d; full = o.spec; if (mine !== asked || !alive || signal.aborted) return false; now = alcoba.load(h, full, d) || (Ar.crossed(h) ? full : null); } const made = await dress(profile, gifted(h), at, yaw, told, now, under); made.w.perks = Abrigo.perks(now || made.spec, mochila?.clothes); if (mine === asked && !full) alcoba.load(h, made.spec); if (mine !== asked || !alive || signal.aborted) { made.b.scabbard?.dispose(); made.b.dispose(); return; }
        if (entry) {
          try {
            const [x, y, z] = at;
            if (!at.every(Number.isFinite) || !at.every((v, i) => made.w.pos[i] === v) || made.w.yaw !== yaw ||
                root.FHMundoRuta.map(place.space, made.w.who, {bound: place.bound}).stand(x, y, z) !== 1) {
              throw new Error('No hay espacio de pie en la entrada.');
            }
          } catch (error) {
            made.b.scabbard?.dispose();
            made.b.dispose();
            shop.drop(made.key);
            throw error;
          }
        }
        if (body) { body.scabbard?.dispose(); body.dispose(); shop.drop(body.key); } hero = h; body = made.b; body.key = made.key; me = made.w; limbs = made.limbs; sheet = made.traits; if (committed && !aparte && !hexLocalLocked) { write(h); party?.wear(shown_()); } if (!keep) view.cam.yaw = yaw + PI; card(made.face); combate?.vital(); return true; } catch (error) { console.error('[Lumen campo]', error); say('No se pudo vestir al personaje. Intenta con otro.', 'bad'); if (preparing) throw error; return false; } finally { hud.classList.remove('busy'); }
    }

    // ---- la gente, su día y el mercado
    const BAG = `lumen.${tag}.mercado`, bought = open_(BAG);
    const worldTrade = worldSession ? {
      local: () => worldSession.state.nodes[worldNodeId],
      catalog: worldSession.state.nodes[worldNodeId].blacksmith.tier === 'city_swordsmith'
        ? [...Object.keys(root.FHMundoEconomia.tools), ...worldSession.state.nodes[worldNodeId].blacksmith.canCraft]
        : (worldSession.catalogs.blacksmith.tiers.village_toolsmith?.canCraft || [])
    } : null;
    const market = red ? red.market(map.caravan?.contract.from || tag) : (map.shops || routeContext) ? T.market(map.shops || {}, {
      saved: bought, settlement: map.aldea ? (map.size === 'grande' ? 'pueblo' : 'villa') : null,
      regional: !!worldSession, worldTrade
    }) : null;
    const streets = map.streets ? T.streets(map.streets) : null;
    function stow() {
      if (hexLocalLocked || aparte || (arrivalStore && !committed) || !alive || !market) return;
      if (red) {
        if (!red.save(sky.game.clock)) say('No se pudo guardar el abasto en este navegador.', 'bad');
      } else {
        if (worldSession) {
          worldSession.localSync(worldNodeId, sky.game.clock, market);
          if (!worldSession.save()) say('No se pudo guardar el mundo.', 'bad');
        } else if (lone) root.FHMundoRed.carry(root.localStorage, {purse: market.purse, bag: market.bag, clock: sky.game.clock});
        try { (arrivalStore || root.localStorage).setItem(BAG, JSON.stringify(market.save())); } catch {}
      }
    }
    if (snapshot && market) { market.purse = snapshot.purse; market.bag = JSON.parse(JSON.stringify(snapshot.bag)); }
    else if (worldSession || lone) {
      const pocket = worldSession?.traveler() || lone;
      market.purse = pocket.purse;
      market.bag = {...pocket.bag};
    }
    const people = (map.people || []).filter(p => !estado.fates[p.id]).map(p => ({...(p.speciesId && {darkvision: RZ.darkvision(p)}), ...p, w: null, b: null, limbs: null, seen: 0, shade: null}));
    // Los vecinos de las camas libres: existen todos, pero solo tienen cuerpo los que andan cerca.
    const beds = {}; for (const s of place.seats) if (s.kind === 'acuesta' && s.house?.id && !s.house.rooms?.some(r => r.tier && r.id === s.room)) beds[s.house.id] = (beds[s.house.id] || 0) + 1; const Vecinos = root.FHMundoVecinos, enCasa = map.city && market && !map.localPlan ? Vecinos.create(map, place.homes.map(o => ({id: o.id, beds: beds[o.id] || 0}))) : [], vecinos = map.city && market && !map.localPlan ? [...enCasa, ...Vecinos.crowd(map, [...(map.people || []), ...enCasa])].filter(p => !estado.fates[p.id]).map(p => ({...(p.speciesId && {darkvision: RZ.darkvision(p)}), ...p, w: null, b: null, limbs: null, seen: 0, shade: null})) : [], todos = [...people, ...vecinos];
    T.convocar(place, todos);
    // El agua y la comida de cada casa.
    // Campanas, faros y molinos que andan y se mueven a mano.
    const marcha = place.usos?.length && root.FHMundoMarcha ? root.FHMundoMarcha.create({view, place, sound, noise, party, tag, fx: {flame: (...a) => fx.flame(...a)}}) : null; place.marcha = marcha;
    const LAR = `lumen.${tag}.hogar`, pantry = open_(LAR) || null, hogar = place.homes.length ? root.FHMundoHogar.create({homes: place.homes.map(o => { const n = (map.people || []).filter(p => p.home === o.id).length; return {id: o.id, bocas: todos.filter(p => p.home === o.id).length || 3, sola: !n}; }), saved: pantry, minute: sky.view.minute || 0}) : null, larder = () => { if (aparte || (arrivalStore && !committed)) return; if (hogar) try { (arrivalStore || root.localStorage).setItem(LAR, JSON.stringify(hogar.save())); } catch {} try { (arrivalStore || root.localStorage).setItem(NIVEL, JSON.stringify(pozos.save())); if (arado) (arrivalStore || root.localStorage).setItem(SURCO, JSON.stringify(arado.save())); if (granja?.leading) (arrivalStore || root.localStorage).setItem(REBANO, JSON.stringify(granja.save())); } catch {} };
    // Si se dejó pasar el tiempo de golpe, cada quien aparece donde le toca a esa hora.
    let dockCargo = null,dockKey=null, vehicle = null, targetVehicle = null, vehiclePlan = null, escortWalk=null, escortMoving=0, escortNotified=null, escortFollow=false, escortSide=0;
    const Trans = root.FHMundoTransporte, horses=Trans.animals(view,root.FHMundoCosas,place.animals||[],(x,z,h)=>place.space.floorAt(x,z,h.y+.27,s=>!s.ghost&&!h.solids?.includes(s)),p=>!paved(p)),
      RIDE='lumen.'+tag+'.monturas', riding=root.FHMundoMontura.create(place,open_(RIDE)||{},{quick:()=>!!alcoba?.fx()?.mount});
    // En el mundo a pie tus caballos esperan donde los dejaste.
    const Cab = map.abierto ? root.FHMundoCaballos : null, adopta = a => { const o = map.abierto.origen; if (max(abs(a.en[0] - o[0]), abs(a.en[1] - o[1])) < place.bound - 2) riding.adopta(Cab.montura(a, o, place.land.ground(a.en[0] - o[0], a.en[1] - o[1]).y)); };
    if (Cab) for (const a of Cab.propios(root.localStorage)) adopta(a);
    // Tus carretas, donde las dejaste.
    const Carro = map.abierto ? root.FHMundoCarreta : null;
    if (Carro) place.animals ||= [];
    const disallowRide=()=>say('Desmonta primero para hacer eso.','ya',{short:'Desmonta primero'});
    const rideAllowed=()=>me&&me.mode==='ground'&&!combate?.on&&!sueno.asleep&&!sky.view.moving&&!maker&&!ley?.asking&&trato.danger<.5&&drawer.hidden&&life().hp>0;
    // La granja: los animales ven al jugador, a los compañeros y a los vecinos. Jugando juntos la lleva quien entró primero a este lugar.
    function tend(dt) {
      if (!granja) return; const pals = [...allies.values()].filter(a => a.w && !a.gone && a.where === tag), boss = party && pals.filter(a => a.m.herd && party.before(a.m) && !party.gone(a.m)).sort((a, b) => a.m.born - b.m.born)[0]; granja.lead(!boss); if (boss && granja.heard !== boss.m.herd) { granja.heard = boss.m.herd; granja.hear(boss.m.herd); }
      const who = [{x: me.pos[0], z: me.pos[2], speed: me.speed || 0, me: true, soft: !!alcoba?.fx()?.soft}, ...pals.map(a => ({x: a.w.pos[0], z: a.w.pos[2], speed: a.w.speed || 0, me: true})), ...people.filter(p => p.w).map(p => ({x: p.w.pos[0], z: p.w.pos[2], speed: p.w.speed || 0, keeper: map.granja.keepers.includes(p.id)}))], near = granja.sources.some(q => hypot(q.x - me.pos[0], q.z - me.pos[2]) < 92); granja.staffed = map.granja.keepers.some(id => todos.find(p => p.id === id)?.alive !== false);
      granja.step(dt, {me: me.pos, who, minute: sky.view.minute || 0, rain: sky.view.rain || 0, near}); if (near) rebano?.step(dt, me.pos, who.slice(1, 1 + pals.length)); if (party && !boss && near && pals.length && (granja.sent = (granja.sent || 0) - dt) <= 0) { granja.sent = .9; party.herd(granja.pack()); } granja.events.length = 0;
    }
    function rideGait(){const g=riding.change();if(g)say('Aire de la montura: '+g.name+'.','ya',{short:g.name});}

    function dropVehicle(){
      if(!vehicle)return;place.space.drop(vehicle.solids);Trans.removeRig(view,vehicle);vehicle=null;
    }
    function vehicleSafe(p){
      const y=place.land.ground(p.x,p.z).y;
      return !Trans.blocked({...p,y},[me,...people.map(n=>n.w)].filter(Boolean).map(w=>w.pos))&&!Trans.blocked({...p,y},riding.cartBodies(),.56);
    }
    function moveVehicle(p,cargo,dt){
      const C=root.FHMundoCosas,F=root.FHMundoForma, y=place.land.ground(p.x,p.z).y;
      if(!vehicle)vehicle={...Trans.buildRig(view,C),cargo:null,cargoKey:null,solids:[],last:null};
      Trans.poseRig(vehicle,p,y,dt);
      if(!vehicle.last||hypot(p.x-vehicle.last.x,p.z-vehicle.last.z)>.005||abs(p.yaw-vehicle.last.yaw)>.005){
        place.space.drop(vehicle.solids);
        vehicle.solids=Trans.solids(p,y,F);
        place.space.add(vehicle.solids);vehicle.last={...p};
      }
      const key=C.cargoKey(cargo);
      if(vehicle.cargoKey!==key){
        if(vehicle.cargo){vehicle.node.remove(vehicle.cargo);view.unmodel(vehicle.cargo);vehicle.cargo=null;}
        const shapes=C.wagonCargoFor(cargo);
        if(shapes.length){vehicle.cargo=view.model(shapes);vehicle.node.add(vehicle.cargo);}
        vehicle.cargoKey=key;
      }
      vehicle.node.visible=true;
    }
    function driveVehicle(dt){
      if(!red||!targetVehicle||!me)return;
      const target=targetVehicle,goal=Trans.pose(target);
      // No hay geometría ni colisión de transportes que queden fuera de la vecindad.
      const dist=p=>hypot(me.pos[0]-p.x,me.pos[2]-p.z);
      if(dist(goal)>52&&(!vehicle||dist(vehicle.last)>52)){dropVehicle();vehiclePlan=null;return;}
      if(!vehiclePlan||vehiclePlan.id!==target.id){
        // El reloj adelantado no debe hacer aparecer un carro encima de nadie.
        const first=!vehiclePlan||!vehicle?target:{...target,k:target.path?0:target.k};
        if(!first.visible){dropVehicle();vehiclePlan=null;return;}
        if(!vehicleSafe(Trans.pose(first)))return;
        if(vehicle&&dist(vehicle.last)<8&&(hypot(vehicle.last.x-Trans.pose(first).x,vehicle.last.z-Trans.pose(first).z)>3||!Trans.sweep(vehicle.last,Trans.pose(first),vehicleSafe)))return;
        vehiclePlan=first;
      }else vehiclePlan=Trans.step(vehiclePlan,target,dt,vehicleSafe)||vehiclePlan;
      if(!vehiclePlan.visible){dropVehicle();vehiclePlan=null;return;}
      const p=Trans.pose(vehiclePlan);if(!vehicle&&!vehicleSafe(p))return;
      moveVehicle(p,vehiclePlan.cargo,dt);
    }
    function unloadingVisual(){
      if(!red||!me)return;
      const q=red.view();targetVehicle=Trans.plan(tag,q);
      if(tag!=='puerto')return;
      const ship=q.shipments.find(t=>t.to===tag&&t.status==='descargando'&&(tag==='puerto'?t.kind==='barco':t.kind==='carreta'));
      // Personal real: las rutinas cambian sin crear cuerpos extra ni cargar cajas fuera de tiempo.
      for(const worker of todos.filter(p=>p.supplyDay)){
        worker.normalDay||=worker.day;worker.day=ship?worker.supplyDay:worker.normalDay;
      }
      const C=root.FHMundoCosas,at=tag==='villa'?[-34,0,30.6]:[-2.4,-.15,14],close=hypot(me.pos[0]-at[0],me.pos[2]-at[2])<40;
      const unloaded=ship&&close?Trans.unload(ship,q.minute).unloaded:{},key=C.cargoKey(unloaded);
      if(key!==dockKey){
        if(dockCargo){view.unmodel(dockCargo);dockCargo=null;}
        const pieces=C.wagonCargoFor(unloaded);
        if(pieces.length)dockCargo=view.model(C.put(pieces,{x:at[0],y:at[1],z:at[2]}),{priority:true});
        dockKey=key;
      }
      if(dockCargo)dockCargo.visible=!!view.knows([at[0],at[1]+1.2,at[2]]);
    }
    function logisticsTick() {
      if (!red) return true;
      const r=red.tick(sky.game.clock);
      for(const e of r.events)if(e.place===tag){
        if(e.kind==='descarga')say('Ha llegado un transporte. Están descargando los suministros.','good',{short:'Descargando abasto'});
        if(e.kind==='entrega')say('Abasto recibido en el almacén: '+Object.entries(e.cargo||{}).map(([g,n])=>n+' × '+(T.GOODS[g]?.name||g)).join(', ')+'.','good',{short:'Abasto en el almacén'});
      }
      if(!r.saved)say('No se pudo guardar el abasto. No cierres la partida todavía.','bad');
      return r.saved;
    }
    // Contrato de la caravana: se contrata junto al carro real, se sigue su
    // salida a pie, y solo entonces se habilita el viaje acompañado.
    function escortSafe(){return me&&me.mode==='ground'&&!riding.current&&!combate?.on&&!combate?.talking&&!ley?.asking&&!sueno.asleep&&!sky.view.moving&&!trato.tiempo.task()&&trato.danger<.5&&life().hp>0;}
    function escortEvidence(id,pending=false){
      if(!escortSafe()||!vehicle||!vehiclePlan?.visible||vehiclePlan.id!==(pending?tag+'-local':id+'-salida')||!vehicle.last||!vehicle.node.visible)return null;
      const p=vehicle.last,y=place.land.ground(p.x,p.z).y,d=hypot(me.pos[0]-p.x,me.pos[2]-p.z);
      return {id:vehiclePlan.id,k:vehiclePlan.k,near:d<=8&&abs(me.pos[1]-y)<2};
    }
    function escortAt(x,z,r=8){return escortSafe()&&Number.isFinite(x)&&Number.isFinite(z)&&hypot(me.pos[0]-x,me.pos[2]-z)<=r&&abs(me.pos[1]-place.land.ground(x,z).y)<2;}
    function escortAtExit(){const q=Trans.routes[tag]?.out?.at(-1);return !!q&&escortAt(q[0],q[1]);}
    function escortNearDepot(){const q=Trans.routes[tag]?.park;return !!q&&escortAt(q[0],q[1]);}
    function escortGuide(){
      if(!escortFollow)return null;if(!escortSafe()){escortFollow=false;escortSide=0;return null;}const c=red?.escortActive(hero.name);
      if(!c||c.from!==tag||!['reservada','escolta'].includes(c.status)){escortFollow=false;escortSide=0;return null;}
      const route=Trans.routes[tag],active=vehiclePlan?.id===(c.status==='reservada'?tag+'-local':c.id+'-salida')&&vehicle?.last;
      const end=route?.out?.at(-1);
      if(c.status==='escolta'&&!active&&end&&escortAtExit()){escortFollow=false;escortSide=0;return null;}
      if(!active&&!(end&&c.status==='escolta'&&c.k>=.8))return null;
      const p=active?vehicle.last:Trans.pose({path:route.out,k:1});
      const valid=q=>{
        const ground=place.space.floorAt(q.x,q.z,me.pos[1]+.6),y=ground.y,d=hypot(q.x-me.pos[0],q.z-me.pos[2]);
        if(!Number.isFinite(y)||abs(y-me.pos[1])>1.1||place.space.water(q.x,q.z)>y+.08||Trans.blocked({...p,y},[[q.x,y,q.z]],.4))return false;
        if(d<.2)return true;return !place.space.ray([me.pos[0],me.pos[1]+.8,me.pos[2]],[(q.x-me.pos[0])/d,0,(q.z-me.pos[2])/d],d,{want:o=>!o.ghost});
      };
      const q=Trans.escortPoint(p,me.pos,valid,escortSide);if(!q)return null;escortSide=q.side;
      const dx=q.x-me.pos[0],dz=q.z-me.pos[2],d=hypot(dx,dz);if(d<.40)return {x:0,z:0};
      const pace=min(1,d*.63);return {x:dx/d*pace,z:dz/d*pace};
    }
    function escortStep(dt){
      if(convoy||!red||!me)return;const c=red.escortActive(hero.name),now=[...me.pos],d=escortWalk?hypot(now[0]-escortWalk[0],now[2]-escortWalk[2]):0;escortWalk=now;escortMoving=d>.001&&d<.6?2:Math.max(0,escortMoving-dt);
      if(c?.status!=='escolta'||c.from!==tag||!escortSafe()){red.escortBreak();escortMoving=0;return;}
      const observed=escortEvidence(c.id);if(!observed?.near){red.escortBreak();escortMoving=0;return;}
      if(red.escortObserve({id:c.id,player:hero.name,observed,walking:escortMoving>0&&d<.6})){
        const v=red.escortView(hero.name).active;
        if(v.credit>=.45&&v.k>=.80&&escortNotified!==c.id){escortNotified=c.id;say('Salida escoltada. Acércate al final del camino para viajar con la caravana.','good',{short:'Escolta · Viajar'});}
      }
    }
    async function escortTravel(c) {
      if (!escortSafe() || openingRoad) return say('Termina la actividad antes de partir.', 'bad');
      openingRoad = true;
      try {
        if (!root.FHMundoTramo) await loadWorldScript('fh-mundo-tramo.js');
        if (!alive || !escortSafe()) return;
        const args = {id:c.id,player:hero.name,atExit:escortAtExit()};
        const result = c.status === 'viaje' ? red.escortResume(args) : red.escortBeginTravel(args);
        if (!result.ok) return say(result.why || 'No se pudo retomar la escolta.', 'bad');
        const contract = red.escortActive(hero.name);
        if (!contract.march) return say('La escolta antigua requiere renovar el contrato.', 'bad');
        enterRoad(contract);
      } catch (error) {
        say(error.message, 'bad');
      } finally { openingRoad = false; }
    }

    let openingRoad = false;
    function enterRoad(contract) {
      const {meters,total} = contract.march;
      const tramo = root.FHMundoTramo;
      const edge = {edgeId:Trans.routes[contract.from].road, from:contract.from, to:contract.to,
        type:'terrestre', distanceKm:total / 1000, travelDays:total / 32000};
      const sector = tramo.buildMetricRouteIndex(edge, {sectorSize:100}).sectorAt(meters);
      const base = sector.startMeters;
      // El acceso norte de la villa fija el ancho útil de la carreta.
      const options = tramo.routeGeography(edge, {base, span:sector.size, width:4});
      const geometry = tramo.buildRouteGeometry(edge, options);
      const sample = L.terrain({...geometry.land,seed:geometry.seed});
      const road = tramo.buildRoutePlaceSpec(edge,{...options,vegetation:true,sample});
      road.id = 'caravana-' + contract.id + '-' + base;
      road.name = 'Camino a ' + root.FHMundoRed.NAMES[contract.to];
      road.spawn = [-2, meters - sector.center[1]];
      road.yaw = 0;
      road.signs = [];
      road.start = {...sky.save(), sueno:sueno.save()};
      road.caravan = {contract, sector, network:red, cargo:red.view().shipments.find(t=>t.id===contract.id)?.cargo || {}};
      keep();
      visit(contract.from,{road, who:hero});
    }

    const convoy = map.caravan;
    let roadMeters = convoy?.contract.march.meters, savedMeters = roadMeters;
    let marching = true, camp = null, roadStatus, marchButton, continueButton;
    function recordRoad(distance, rested = false, checkpoint = false) {
      const c = convoy.contract;
      const result = red.escortMarch({id:c.id,player:hero.name,meters:distance,rested,
        clock:checkpoint ? sky.game.clock : undefined});
      if (!result.ok) { marching = false; say(result.why,'bad'); return false; }
      c.march.dayMeters = rested ? 0 : c.march.dayMeters + distance - roadMeters;
      c.march.meters = roadMeters = distance;
      if (checkpoint) savedMeters = distance;
      return true;
    }
    function campRoad(minutes) {
      if (!escortSafe() || camp || !vehicle || hypot(me.pos[0],me.pos[2]-vehicle.last.z)>8)
        return say('Acércate al carro y sal de peligro para acampar.', 'bad');
      if (!recordRoad(roadMeters,false,true)) return;
      marching = false;
      camp = {minutes, start:sky.view.minute, at:[...me.pos]};
      keys.clear();
      if (minutes === 480) { sueno.drop(); doze(minutes); }
      else sky.wait(60);
    }
    function nextRoad() {
      if (!escortSafe() || camp || !vehicle || hypot(me.pos[0],me.pos[2]-vehicle.last.z)>8) return;
      const c = convoy.contract;
      if (roadMeters < convoy.sector.endMeters || !recordRoad(roadMeters,false,true)) return;
      keep();
      if (roadMeters < c.march.total) return enterRoad(c);
      const end = red.escortEndTravel({id:c.id,player:hero.name});
      if (!end.ok) return say(end.why,'bad');
      visit(end.to,{report:'Llegaste con la caravana. Espera la descarga para cobrar.'});
    }
    function roadControls() {
      const bar = el('div','m-row');
      bar.style.cssText='position:absolute;top:12%;left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:5px;max-width:92%;width:max-content;background:#191713dc;color:white;padding:7px;pointer-events:auto;z-index:12';
      roadStatus = el('span');
      roadStatus.style.cssText='width:100%;text-align:center';
      bar.append(roadStatus);
      const button = (label, action) => {
        const b = el('button','',label);
        b.type='button';
        b.onclick=action;
        bar.append(b);
        return b;
      };
      marchButton = button('Alto',()=>{if(!camp){marching=!marching;recordRoad(roadMeters,false,true);}});
      button('Descanso corto · 1 h',()=>campRoad(60));
      button('Acampar · 8 h',()=>campRoad(480));
      continueButton = button('Continuar',nextRoad);
      hud.append(bar);
    }
    function roadStep(dt) {
      const {contract:c,sector} = convoy, m = c.march;
      const {endMeters:end, center:[,centerZ]} = sector;
      if (camp) {
        const elapsed = sky.view.minute - camp.start;
        if (combate.on || trato.danger >= .5 || hypot(me.pos[0]-camp.at[0],me.pos[2]-camp.at[2]) > .35 ||
            (camp.minutes===480 && !sueno.asleep && elapsed < 479.5)) {
          if (sueno.asleep) wake('Se interrumpió la guardia');
          sky.halt();
          camp = null;
          say('Campamento interrumpido.', 'bad');
        } else if (elapsed >= camp.minutes - .5) {
          if (camp.minutes===480 && sueno.asleep) wake('Amanece');
          recordRoad(roadMeters,camp.minutes===480,true);
          camp = null;
          keep();
        }
      }
      const z = roadMeters - centerZ;
      const close = hypot(me.pos[0],me.pos[2]-z) <= 7;
      if (marching && !camp && close && escortSafe() && roadMeters < end && m.dayMeters < 32000) {
        const meters = min(end,roadMeters + dt * 4 / 3.6,centerZ + me.pos[2] + 3,roadMeters+32000-m.dayMeters);
        if (meters > roadMeters && vehicleSafe({x:0,z:meters-centerZ,yaw:0})) {
          const advanced = meters - roadMeters;
          if (recordRoad(meters,false,meters-savedMeters>=20 || meters===end)) {
            if (sky.tempo === 'dnd') sky.move(advanced);
            else if (sky.tempo !== 'corre') sky.pass(advanced * 60 / 4000);
          }
        }
      }
      moveVehicle({x:0,z:roadMeters-centerZ,yaw:0},convoy.cargo,dt);
      const state = camp ? 'Campamento · ' + Math.ceil(camp.minutes-(sky.view.minute-camp.start)) + ' min' :
        m.dayMeters>=32000 ? 'Acampa para continuar' : !close ? 'Vuelve junto a la carreta' :
        marching ? 'En marcha' : 'Alto';
      const label = state + ' · ' + Math.floor(roadMeters) + ' m / ' + (m.total/1000).toFixed(2) + ' km';
      if (roadStatus.textContent !== label) roadStatus.textContent = label;
      marchButton.textContent = marching ? 'Alto' : 'Reanudar';
      continueButton.hidden = roadMeters < end;
      continueButton.textContent = end===m.total ? 'Entrar en la villa' : 'Siguiente sector';
    }
    if (convoy) roadControls();
    function escortPanel(){
      const box=el('section','m-goods');box.append(el('h3','','Contratos de escolta'));
      if(!red || convoy)return box;const q=red.escortView(hero.name),c=q.active;
      const row=(title,sub,buttons=[])=>{const d=el('div'),h=el('span');h.append(el('strong','',title),el('small','',sub));d.append(h,...buttons);box.append(d);};
      const btn=(label,f,disabled=false)=>{const b=el('button','',label);b.type='button';b.disabled=disabled;b.onclick=f;return b;};
      if(c){
        const follow=btn(escortFollow?'Dejar de acompañar':'Acompañar a pie',()=>{escortFollow=!escortFollow;escortSide=0;panel(false);say(escortFollow?'Acompañas el carro por el lateral. Moverte manualmente cancela el seguimiento.':'Dejas de seguir al carro.','ya');},tag!==c.from||!escortSafe());
        const abandon=btn('Renunciar',()=>{const r=red.escortAbandon({id:c.id,player:hero.name});say(r.ok?'Renuncias al contrato. No recibes paga.':'No se pudo guardar la renuncia.',r.ok?'ya':'bad');fellows(true);});
        if(c.status==='reservada'){row('Reserva · '+root.FHMundoRed.NAMES[c.to],'Salida prevista en '+Math.max(0,c.depart-red.view().minute)+' min. Quédate junto al carro cargado y acompáñalo a pie cuando arranque.',[follow,abandon]);}
        else if(c.status==='escolta'){
          const expired=!red.view().shipments.some(t=>t.id===c.id&&t.status==='en_camino'),pct=Math.floor(Math.min(1,c.credit/q.minimum)*100),ready=red.escortReady({id:c.id,player:hero.name,atExit:escortAtExit()});
          row('Escolta · '+root.FHMundoRed.NAMES[c.to], expired?'La caravana partió sin que la acompañaras. Renuncia para tomar otro contrato.':'Marcha acompañada '+pct+'%. Sigue a pie por el lateral del carro hasta el final del camino. Paga '+T.coins(c.pay)+'.',[follow,btn('Viajar con la caravana',()=>escortTravel(c),!ready),abandon]);
        }else if(c.status==='viaje')row('Viaje iniciado','Retoma el viaje para llegar con la carga.',[btn('Retomar viaje',()=>escortTravel(c),tag!==c.from||!escortSafe()),abandon]);
        else row('Entrega · '+root.FHMundoRed.NAMES[c.to],'Espera que termine la descarga y acércate al carro de destino.',[btn('Cobrar '+T.coins(c.pay),()=>{const r=red.escortClaim({id:c.id,player:hero.name,nearDepot:escortNearDepot()});say(r.ok?'Escolta completada. Cobras '+T.coins(r.pay)+'.':r.why,r.ok?'good':'bad');fellows(true);},tag!==c.to||!escortNearDepot()||red.view().shipments.some(t=>t.id===c.id)),abandon]);
      }else if(q.offers.length){
        for(const t of q.offers){const observation=escortEvidence(t.id,t.pending);row('Escoltar a '+root.FHMundoRed.NAMES[t.to],T.coins(t.pay)+' al entregar. '+(t.pending?'Sale en '+Math.max(0,t.depart-red.view().minute)+' min; reserva junto al carro cargado.':'Acércate al carro cargado al iniciar la salida.'),[btn('Aceptar escolta',()=>{const r=red.escortAccept({id:t.id,player:hero.name,observed:escortEvidence(t.id,t.pending)});say(r.ok?(r.contract.status==='reservada'?'Escolta reservada. Sigue al carro a pie cuando salga.':'Contrato aceptado. Sigue al carro a pie hasta la salida.'):r.why,r.ok?'good':'bad');panel(false);},!observation?.near||observation.k>.20)]);}
      }else box.append(el('p','m-help','Sin escoltas disponibles. El encargado del puerto contrata antes de salir una caravana de suministros hacia Vado del Sauce.'));
      if(q.done)box.append(el('small','m-help','Escoltas completadas: '+q.done));return box;
    }
    function travelWorld(to) {
      if (hexLocalLocked || aparte || convoy || red?.escortActive(hero.name)?.status==='viaje') return false;
      if(riding.current){disallowRide();return false;}
      if (!red && !map.aldea || combate?.on || sueno.asleep || sky.view.moving || trato?.danger > .5) {say('No puedes viajar ahora. Termina el combate o la actividad.','bad');return false;}
      const duration=red&&!Aldea?.read(to)?red.journey(to):TREK; if(!duration)return false;
      if(!sky.clock.wait(duration))return false;
      sky.step(0); logisticsTick();
      if(red)return red.save(sky.game.clock); keep();stow();return true;
    }
    function supplyPanel() {
      const box=el('section','m-goods');box.append(el('h3','','Abasto de Eirden'));
      if(!red){box.append(el('p','m-help',redError?'No se pudo recuperar el libro de abasto. El guardado anterior no se ha sustituido.':'El campo de pruebas no pertenece a la red de abasto.'));return box;}
      const q=red.view(),dur=n=>n>=60?Math.floor(n/60)+' h '+n%60+' min':n+' min',label=x=>x.kind==='barco'?'Barco':'Caravana';
      for(const t of q.shipments){const n=el('div'),head=el('span');head.append(el('strong','',label(t)+' · '+t.fromName+' a '+t.toName),el('small','',t.status==='emboscada'?'Detenida por una emboscada':t.status==='descargando'?'Descargando · '+dur(t.eta):'En camino · '+dur(t.eta)));n.append(head);box.append(n);}
      box.append(el('p','m-help','Próximo barco: '+dur(q.nextShip)+(q.nextCart===null?'':' · Próxima carreta: '+dur(q.nextCart))));
      const list=el('ol','m-log');for(const [g,n] of Object.entries(q.stock[tag]||{}))list.append(el('li','',n+' × '+(T.GOODS[g]?.name||g)));box.append(el('h3','','Existencias de abasto'),list);
      box.append(el('small','m-help','Rutas de prueba: Mar abierto → Puerto costero → Vado del Sauce → Beinn Odhar. Los suministros se reciben únicamente al terminar la descarga.'));
      return box;
    }
    let skip = 0; function lapse(v, then) { logisticsTick(); if (worldSession?.localSync(worldNodeId, sky.game.clock)) {
      worldSession.localSync(worldNodeId, sky.game.clock, market, false);
      worldSession.save();
    } if (market?.dawn(floor((v.minute - 300) / 1440))) { stow(); bienes?.dawn(); } const gone = v.minute - (then ?? v.minute); if (gone > 0) pozos.pass(gone, v.rain || 0); if (hogar && !v.moving && gone > 0 && gone < 60) hogar.pass(gone, v.minute); if (v.moving) skip += gone; else if (skip) { if (skip > 15) hogar?.skip(skip, v.minute); else hogar?.pass(skip, v.minute); if (skip > 15) for (const p of people) if (p.mind) p.mind.settle(sky.game.clock.minutes % 1440); skip = 0; } }
    // Los vecinos de las casas sin dueño: existen todos, pero solo tienen cuerpo los que andan cerca.
    // Bolsa, arcón y memoria de cada vecino.
    const bienes = map.city && market ? root.FHMundoBienes.create({people: todos, hogar, saved: estado.bienes}) : null; const resguardo = map.city && root.FHMundoResguardo?.create(place, todos, view, {sunrise: SKY.RISE, sunset: SKY.SET});
    resguardo?.step(sky.game.clock.minutes);
    let ley = null; if (bienes) bienes.noticed = (p, list) => ley?.noticed(p, list);
    const Mente = root.FHMundoMente, TT = root.FHMundoTiempo; let trato = null;
    // El censo conserva a todos. Solo los grupos de encuentro permanecen juntos por ahora:
    // un ataque o parlamento no debe poder arrancar con la mitad de sus criaturas cargadas.
    const roster = map.city ? people.filter(p => p.foe || p.target) : people.filter(p => !p.stream),
      streaming = map.city || map.cave ? todos.filter(p => !roster.includes(p)) : vecinos;
    people.splice(0, people.length, ...roster);
    // Aquí la gente se viste para el frío: por estar en lo alto, por ser invierno o porque ya cuajó la nieve.
    const wintry = () => (map.chill || 0) >= 8 || sky.view.season === 'invierno' && map.zone !== 'calor' || sky.view.snow > .35;
    const embody = (p, ready = null, from = null, spawnAt = null) => { const at = spawnAt || p.at || p.path?.[0] || map.spawn; return (p.beast ? loadBeastBodies(p.beingId).then(() => root.FHMundoBestiasJuego.create({THREE, view, place, Paso: M, p, at: [at[0], p.y ?? place.land.ground(...at).y, at[1]], yaw: p.yaw || 0, roll: luck, tell: () => {}})) : dress({seed: p.seed, name: p.name, ...(p.body && {body: p.body}), ...(p.look || {beingId: p.beingId}), ...(p.speciesId && {speciesId: p.speciesId, subraceId: p.subraceId || ''}), ...(wintry() && {clima: 'frio'})}, {...(p.speciesId ? RZ.fit({...B.sheet(p), speciesId: p.speciesId, subraceId: p.subraceId}) : B.sheet(p)), drawn: !!p.drawn}, [at[0], spawnAt ? spawnAt[2] : p.y ?? place.land.ground(...at).y, at[1]], p.yaw || 0, e => { if ((e.kind === 'chapuzon' || e.kind === 'moja') && view.knows(e.at)) view.water.splash(e.at[0], e.at[1], e.at[2], .3 + e.force); }, null, null, from || taller)).then(m => {
      const saved = spawnAt && {pack: p.pack, needs: p.needs, routineClock: p.routineClock};
      let presented = false, initialClock;
      try {
        if (!alive) {
          if (!spawnAt) { m.b.scabbard?.dispose(); m.b.dispose(); }
          return;
        }
        Object.assign(p, m);
        p.mind = B.mind(p, place, {crew: todos, market, streets, hogar, bienes, say: (t, tone) => trato.voice(p, t, tone)});
        if (spawnAt) {
          initialClock = p.routineClock;
          const before = [...p.w.pos];
          if (!safeBody(p, spawnAt)) return;
          if (p.day) p.mind.settle(sky.game.clock.minutes % 1440, false);
          if (!before.every((v, i) => v === p.w.pos[i]) || !safeBody(p, spawnAt)) return;
        } else if (p.day) p.mind.settle(sky.game.clock.minutes % 1440);
        p.shade = view.blob(); if (!view.flat && !p.beast) Gentio.figura(THREE, p.b, doc); if (p.b.mueble) p.b.gris = {value: 0}; else veil(p.b); p.seed8 = todos.indexOf(p) % 8; p.owed = 0; p.poseInView = false; p.b.group.visible = false;
        ready?.(p);
        presented = true;
      } finally {
        if (spawnAt && !presented) {
          if (p.w === m.w) {
            p.w.releaseDoor();
            if (p.w.mode === 'rest') p.w.put([...p.w.rest.from]);
            p.mind?.day?.clear();
            faena.clear(p.id);
            if (p.shade) { view.scene.remove(p.shade); p.shade.geometry.dispose(); p.shade.material.dispose(); }
            // Sólo descartar datos creados al vestir si la rutina no avanzó.
            if (p.routineClock === initialClock || p.routineClock == null) {
              for (const key of Object.keys(saved)) {
                if (saved[key] == null && p[key] != null) p[key] = saved[key];
              }
            }
            Object.assign(p, {w: null, b: null, limbs: null, mind: null, shade: null, key: null});
          }
          m.limbs.detach?.();
          m.b.scabbard?.dispose();
          m.b.dispose();
          m.yard.drop(m.key);
        }
      }
    }); }; for (const p of people) embody(p).catch(error => console.error('[Lumen]',p.id,error));
    /* Vestir y soltar cuerpos según te mueves. No hay tope: entra gente mientras el juego vaya fluido (fh-mundo-gentio). El número es lo que cabe siempre, aunque el aparato vaya justo. */
    const near_ = [], aforo = Gentio.aforo(view.state.shadows ? 24 : 14, root.navigator?.deviceMemory); let hunt = 0, dressing = false, still_ = 0;
    // Con procesador y memoria de sobra, dos talleres visten vecinos a la vez y la calle se llena en la mitad del tiempo.
    const yards = [taller]; if ((root.navigator?.hardwareConcurrency || 2) >= 6 && (root.navigator?.deviceMemory || 4) >= 4) yards.push(A.workshop({win: root})); const vistiendo = new Set();
    // Un lugar de la calle, cerca y fuera de tu vista: la gente llega caminando, no aparece.
    function corner(p) { const w = p.w; for (const q of T.promenade(map).points.map(q => [q, hypot(q[0] - me.pos[0], q[1] - me.pos[2]) + Math.random() * 12]).filter(q => q[1] > 12 && q[1] < Vecinos.OUT - 6).sort((a, b) => a[1] - b[1]).map(v => v[0])) { const y = place.space.floorAt(q[0], q[1], 2.2).y; if (p.mind.map.stand(q[0], y, q[1]) === 1 && !view.knows([q[0], y, q[1]])) { w.put([q[0], y, q[1]]); return true; } } return false; }
    const dist = p => hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2]);
    function leaves(p, unpresented = false) { if (!unpresented) drop_(p.w); p.w.releaseDoor(); if (p.w.mode === 'rest') p.w.put([...p.w.rest.from]); p.mind.day?.clear(); faena.step(p.id, p.w, false, 0, last / 1000); const a=people.indexOf(p), b=near_.indexOf(p); if(a>=0)people.splice(a,1); if(b>=0)near_.splice(b,1); if (p.hung) { view.scene.remove(p.hung); p.hung.traverse?.(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); } p.hung = p.lamp = null; view.scene.remove(p.shade); p.shade.geometry.dispose(); p.shade.material.dispose(); p.limbs.detach?.(); p.b.scabbard?.dispose(); p.b.dispose(); (p.yard || shop).drop(p.key); Object.assign(p, {w: null, b: null, limbs: null, mind: null, shade: null, known: false, saw: false, spots: false, memo: null, how: null, heed: null, mate: null, chat: 0, alert: 0, sure: false, seen: 0, rolled: null, wary: 0}); }
    // La rutina puede cambiar la posición al asentarse. Comprobar también el cuerpo final.
    function hiddenEntry(pos, height = 1.6) {
      if (party || root.FHMundoJuntos?.session_ || !pos || !me?.pos || typeof view.knows !== 'function') return false;
      const x = pos[0], y = pos[1], z = pos[2];
      if (![x, y, z, me.pos[0], me.pos[1], me.pos[2], height].every(Number.isFinite) || height <= 0) return false;
      return hypot(x - me.pos[0], z - me.pos[2]) >= 2 && !view.knows([x, y, z]) && !view.knows([x, y + height, z]);
    }
    function vacant(x, z, p) {
      for (const a of people) {
        if (a !== p && a.w && !(hypot(x - a.w.pos[0], z - a.w.pos[2]) >= 1)) return false;
      }
      for (const turn of vistiendo) {
        if (turn.p !== p && turn.anchor && hypot(x - turn.anchor[0], z - turn.anchor[1]) < 1) return false;
      }
      return true;
    }
    function safeBody(p, [x, z]) {
      const pos = p.w.pos;
      return hiddenEntry(pos, p.w.height) && pos[0] === x && pos[2] === z && dist(p) <= Vecinos.OUT &&
        vacant(x, z, p) && p.mind.map.stand(...pos) === 1;
    }
    function entryAt(x, z) {
      const d = hypot(x - me.pos[0], z - me.pos[2]);
      if (!(d >= 2 && d <= Vecinos.OUT) || !vacant(x, z)) return null;
      const y = place.space.floorAt?.(x, z, 2.2)?.y;
      if (!hiddenEntry([x, y, z])) return null;
      walkable ||= root.FHMundoRuta.map(place.space, me.who);
      return walkable.stand(x, y, z) === 1 ? [x, z, y] : null;
    }
    function streetEntries() {
      const core = new Set(T.promenade(map).points), seen = new Set(), entries = [];
      function sample(x, z) {
        if (!Number.isFinite(x) || !Number.isFinite(z)) return;
        const key = x + ',' + z;
        if (seen.has(key)) return;
        seen.add(key);
        const point = entryAt(x, z);
        if (point) entries.push(point);
      }
      for (const q of core) sample(q?.[0], q?.[1]);
      const {points = [], links = []} = map.streets || {};
      for (const [a, b] of links) {
        // El mismo sentido de cálculo evita diferencias de redondeo en enlaces inversos.
        const from = points[min(a, b)], to = points[max(a, b)];
        if (!core.has(from) || !core.has(to)) continue;
        const dx = to[0] - from[0], dz = to[1] - from[1];
        const steps = Math.ceil(hypot(dx, dz) / 4);
        if (!Number.isSafeInteger(steps)) continue;
        for (let i = 1; i < steps; i++) sample(from[0] + dx * (i / steps), from[1] + dz * (i / steps));
      }
      return entries;
    }
    function streetEntry(points, x, z, id) {
      let best = null, score = Infinity, hash = 0;
      for (const c of String(id)) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
      for (const q of points) {
        const d = hypot(q[0] - x, q[1] - z);
        if (d < 3 || d > 20) continue;
        const delta = abs(d - (3 + hash % 18));
        if (!best || delta < score || (delta === score && (q[0] < best[0] || (q[0] === best[0] && q[1] < best[1])))) {
          best = q;
          score = delta;
        }
      }
      return best;
    }
    /* La gente de un poblado: el censo dice quién anda cerca a esta hora y por dónde va. Toma cuerpo donde no lo ves y lo deja cuando queda atrás; nunca más de los que aguanta el aparato. */
    let censo_ = null, llegue = 0, ultimo_ = null; const sinCuerpo = new Map();
    function transeuntes() {
      if (dressing || combate.on || combate.talking || sky.view.moving || ley?.asking || !me) return; const S = root.FHMundoPobladoSitio, [x, , z] = me.pos, minuto = sky.game.clock.minutes % 1440, lejos = q => hypot(q[0] - x, q[1] - z), cuerpo = p => [p.w.pos[0], p.w.pos[2]]; if (!ultimo_ || lejos(ultimo_) > 40) { llegue = tick; censo_ = null; } ultimo_ = [x, z]; // recién llegado: la gente ya estaba ahí, puede aparecer a la vista
      const de = near_.filter(p => p.w && !(p.chat > 0 || trato.talking === p || trato.interlocutor === p || p.mind?.chasing) && (lejos(cuerpo(p)) > 64 || !p.known && censo_ && censo_.minuto !== minuto && !censo_.ids.has(p.id) && lejos(cuerpo(p)) > 18)); if (de[0]) { leaves(de[0]); const i = todos.indexOf(de[0]); if (i >= 0) todos.splice(i, 1); }
      if (!censo_ || performance.now() - censo_.t > 3000) { if (!censo_?.pide) { const t = {...(censo_ || {lista:[], ids:new Set(), minuto:-1}), pide:true, t:performance.now()}; censo_ = t; S.calle(map.poblado.sitio, modulesUrl, x, z, 56, minuto, 40).then(l => { censo_ = {lista:l, ids:new Set(l.map(o => o.id)), minuto, t:performance.now()}; }, () => { censo_ = {...t, pide:false, t:performance.now() + 9000}; }); } }
      if (near_.length >= max(1, aforo.room(near_.length))) return; const aqui = new Set(near_.map(p => p.id)), o = censo_.lista.filter(o => !aqui.has(o.id) && !(sinCuerpo.get(o.id) > performance.now()) && !estado.fates[o.id] && lejos(o.at) > 5 && lejos(o.at) < 52 && place.land.ground(...o.at).y > .2 && !place.within(o.at[0], o.at[1], place.land.ground(...o.at).y + .5) && (lejos(o.at) > 34 || tick - llegue < 240 || !view.knows([o.at[0], place.land.ground(...o.at).y + 1.2, o.at[1]]))).sort((a, b) => lejos(a.at) - lejos(b.at))[0]; if (!o) return;
      const p = {...S.vecino(o, Vecinos), w:null, b:null, limbs:null, seen:0, shade:null}; dressing = true; hunt = .25; todos.push(p); embody(p, () => { people.push(p); near_.push(p); }).catch(error => { sinCuerpo.set(o.id, performance.now() + 60000); console.error('[Lumen poblado]', p.id, error); }).finally(() => { dressing = false; if (!p.w) { const i = todos.indexOf(p); if (i >= 0) todos.splice(i, 1); } });
    }
    function company(dt) {
      if (!streaming.length && !map.poblado?.distritos || (hunt -= dt) > 0) return; hunt = .8; living?.(sky.view.minute || 0);
      // Alguien de la pelea que aquí todavía no tenía cuerpo: primero él.
      const due = !dressing && combate.wants?.(); if (due) { dressing = true; embody(due, () => { people.push(due); if (streaming.includes(due)) near_.push(due); }).catch(error => console.error('[Lumen vecinos]', due.id, error)).finally(() => { dressing = false; }); }
      // En una cueva no hay rutinas: cada quien espera en su sala y toma cuerpo cuando te acercas, de uno en uno.
      if (map.poblado?.distritos) { if (!due) transeuntes(); return; }
      if (map.cave) {
        if (due || dressing || combate.on) return; const far_ = p => hypot(p.at[0] - me.pos[0], p.at[1] - me.pos[2]) + 3 * abs(p.y - me.pos[1]), p = streaming.filter(p => !p.w && !p.lostBody && far_(p) < 30).sort((a, b) => far_(a) - far_(b))[0]; if (!p) return;
        dressing = true; hunt = .1; embody(p, () => { people.push(p); near_.push(p); }).catch(error => { p.lostBody = true; const e = map.encounters.find(e => e.id === p.foe); if (e) e.size--; console.error('[Lumen cueva]', p.id, error); }).finally(() => { dressing = false; }); return;
      }
      if (combate.on || combate.talking || sky.view.moving || ley?.asking) return; const wet = sky.view.rain > .04;
      const retained = p => p.known || !!p.memo || p.chat > 0 || p.mind?.want !== 'rutina' || trato.talking === p || trato.rumor?.pair?.includes(p);
      const minutes = sky.game.clock.minutes % 1440, anchors = map.fogNpcSafe === true ? new Map() : null;
      let streetsHidden;
      const candidates = streaming.filter(p => {
        if ((wet && p.stray && !p.w) || [...vistiendo].some(v => v.p === p)) return false;
        if (!anchors || p.w) return true;
        if (party || root.FHMundoJuntos?.session_ || p.busy || p.gone) return false;
        const job = Vecinos.whereabouts?.(p, minutes, place), at = job?.at;
        if (!Array.isArray(at) || !Number.isFinite(at[0]) || !Number.isFinite(at[1])) return false;
        const [x, z] = at;
        if (!me?.pos || hypot(x - me.pos[0], z - me.pos[2]) > Vecinos.OUT + 20) return false;
        const agenda = p.day && T.agenda(p, minutes);
        const mobile = job.errand || job.stroll || job.roam || p.watch || agenda?.stroll ||
          [job.kind, job.work, job.action, job.task, job.job, job.type, job.act, agenda?.work]
            .some(k => ['compra', 'pasea', 'ronda', 'oficio'].includes(k));
        if (mobile) streetsHidden ||= streetEntries();
        const anchor = mobile ? streetEntry(streetsHidden, x, z, p.id) : entryAt(x, z);
        if (!anchor) return false;
        anchors.set(p, anchor);
        return true;
      });
      const {gone, next} = Vecinos.pick(candidates, near_, me.pos, minutes, place, max(1, aforo.room(near_.length + vistiendo.size) - vistiendo.size), retained);
      for (const p of gone) leaves(p); const yard = yards.find(y => ![...vistiendo].some(v => v.yard === y)); if (!next || !yard || dressing) return;
      const p = next, turn = {p, yard, anchor: anchors?.get(p)};
      if (anchors && (!turn.anchor || p.w)) return;
      vistiendo.add(turn); hunt = .1;
      embody(p, () => {
        if (!anchors) {
          const passing = p.day && T.agenda(p, sky.game.clock.minutes).stroll;
          if (dist(p) > Vecinos.IN && passing && corner(p)) p.mind.day.resume();
          else if (dist(p) > Vecinos.OUT) { leaves(p); return; }
          else if (p.day && view.knows(p.w.pos)) {
            if (still_ > 15 && passing && corner(p)) p.mind.day.resume();
            else if (p.stray && still_ > 15) { leaves(p); return; }
            const home = place.houses.find(h => h.id === p.home);
            const n = home && root.FHMundoVida.nestOf(home, place, p.mind.map);
            if (n && hypot(n[0]-me.pos[0],n[2]-me.pos[2])<Vecinos.OUT && !view.knows(n)) { p.mind.day.clear(); p.w.put([...n]); p.mind.day.resume(); }
          }
        }
        people.push(p); near_.push(p);
      }, yard, turn.anchor).catch(error => console.error('[Lumen vecinos]', p.id, error)).finally(() => { vistiendo.delete(turn); hunt = min(hunt, .1); });
    }
    const living = streaming.length && bienes ? Vecinos.absent({list: streaming.filter(p => !p.stray), on: () => near_, people: map.people, market, hogar, bienes, place}) : null;
    const bare = () => !!me.armed && me.draw > .5, focus = () => !!me.armed?.focus;
    // Un ruido: quien lo alcanza a oír voltea hacia él y se queda atento.
    function noise(e) { if (rules.hush < 1) e = {...e, r: e.r * rules.hush}; for (const p of people) if (p.w && p.mind && N.hears(place.space, p, e)) { const night = sky.view.night > .6, busy = !!p.w.work || p.w.mode === 'rest', t = Mente.notice(p, e, {night, busy, sneaking: furtive(), home: !!p.home && place.within(...[p.w.pos[0], p.w.pos[2], p.w.pos[1] + .5])?.id === p.home}, root.performance.now() / 1000); if (!t) continue; p.heed = {at: e.at, t, turn: !busy || e.r > 11}; if (e.r > 9) { p.b.feel('sorpresa', .9); if (!busy) p.stop = .8 + e.r * .06; const v = Mente.prudent(p, 'sale', {duty: p.mind.duty?.act === 'guardia' ? 'puerta' : null, loud: e.r > 13}); if (v.ok) p.mind.hear(e); } } }
    place.space.noise = e => { noise(e); if (e.r > 11 && me && hypot(e.at[0] - me.pos[0], e.at[2] - me.pos[2]) < 12) say(e.what === 'golpea' ? 'La puerta golpea a alguien.' : '¡Portazo! Se oyó lejos.'); };
    let paces = 0; function steps(dt) { paces += dt; if (paces < .34 || me.mode !== 'ground' || me.speed < 1 || me.crouch > .4) return; paces = 0; noise({at: [...me.pos], r: me.speed > 2.6 ? 7.5 : 2.6, what: 'pasos'}); }
    const ambientSafe = p => p.w?.mode === 'ground' && p.mind?.want === 'rutina' &&
      !p.mind.chasing && !p.target && !p.reportTo && !(p.back > 0 || p.wary > 0 && p.saw) &&
      !(p.watch && p.spots && (furtive() || bare() && !focus() || ley?.conoce(p))) && trato.danger <= .5;
    function ambientHold(p) {
      const pair = trato.rumor?.speakingPair;
      if (pair?.length !== 2 || pair[0] === pair[1] || !pair.includes(p) || !pair.every(ambientSafe)) return false;

      // Dos vecinos con el mismo destino pueden seguir conversando al andar.
      const xyz = v => Array.isArray(v) && v.length === 3 &&
        Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
      const close = (u, v) => xyz(u) && xyz(v) && hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]) <= .25;
      function bound(q, job) {
        const pilot = q.mind.pilot;
        return job?.state === 'va' && job.e?.act && job.e.act !== 'ronda' &&
          !job.ronda && !job.path && !job.near && !job.errand && !job.haul && !job.hurry && !job.push &&
          xyz(job.at) && (pilot?.goal == null ? !pilot?.busy : close(pilot.goal, job.at));
      }
      const [a, b] = pair.map(q => q.mind.day?.job);
      return !(bound(pair[0], a) && bound(pair[1], b) && a.house === b.house &&
        a.spot === b.spot && close(a.at, b.at));
    }
    let thinkers = 1; function walk(p, dt) {
      // A quien no se ve se le mueve igual, pero con pasos más gruesos.
      p.lag = (p.lag || 0) + dt; if (p.day) { const d = hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2]); if (p.known ? d > 14 && !p.watch && p.lag < .030 : p.lag < (d > 24 ? .13 : .066)) return; } dt = min(p.lag, .2); p.lag = 0; if (p.mind.asleep) { p.w.gaze = [0, 0]; p.saw = p.spots = false; p.w.step(dt, p.mind.step(dt, {me, seen: false, minutes: sky.game.clock.minutes % 1440, fall: 0, think: .5}) || {}); return; }
      if (p.aboard) { p.w.step(dt, {}); return; }
      const w = p.w, input = {}, talking = p.chat > 0 || trato.talking === p; p.chat = max(0, (p.chat || 0) - dt); p.stop = max(0, (p.stop || 0) - dt); const mine = [me.pos[0], me.pos[1] + me.height * .85, me.pos[2]], mate = p.mate?.w && !talking ? N.eye(p.mate) : null, eyes = p.alert > 0 || talking || p.wary > 0 && p.saw && (p.watch || Mente.prudent(p, 'mira', {armed: true, stranger: true, busy: !!p.w.work}).ok) ? mine : p.heed ? null : mate; p.look = eyes && eyes !== mate; w.gaze = N.head(p, dt, eyes);
      // Con las manos ocupadas o de camino solo voltea la cabeza. Quien sí gira el cuerpo se queda así mientras atiende: si no, la tarea lo regresa y tiembla.
      const busy = !talking && (!!w.work && w.work !== 'charla' || !!p.mind?.day?.job?.errand || w.speed > .3 && !(p.stop > 0)), minds = p.stop > 0 || p.heed || eyes; p.turned = minds && !busy && (p.behind || p.turned > 0) ? .7 : max(0, (p.turned || 0) - dt); if (busy) p.turned = 0;
      if (trato.interlocutor === p && w.mode === 'ground' && !p.mind.chasing) {
        const delta = atan2(me.pos[0] - w.pos[0], me.pos[2] - w.pos[2]) - w.yaw;
        w.yaw += atan2(sin(delta), cos(delta)) * (1 - Math.exp(-6 * dt));
      } else if (p.behind && w.mode === 'ground' && minds && !busy) w.yaw += p.behind * min(1, dt * 3.5);
      // A quien le incomoda el arma se aparta un par de pasos.
      if (p.back > 0 && !p.mind.ordered) { p.back -= dt; const dx = w.pos[0] - me.pos[0], dz = w.pos[2] - me.pos[2], d = hypot(dx, dz) || 1, yaw = w.yaw; input.x = dx / d * .5; input.z = dz / d * .5; w.step(dt, input); w.yaw = yaw; return; }
      if (p.alert > 0) p.alert -= dt; const now = {me, seen: p.target ? false : p.spots, bare: bare() && !focus() || !!p.watch && !!ley?.conoce(p), wanted: !!ley?.conoce(p), sneak: furtive(), talking, minutes: sky.game.clock.minutes % 1440, day: sky.view.minute, cold: sky.view.temp <= 7, danger: trato.danger > .5, scared: !p.watch && p.wary > 0 && p.saw, fall: sky.view.fall, rain: sky.view.rain, think: clamp(3 / thinkers, .25, 2)}, held = !p.mind.chasing && (w.mode === 'ground' || w.mode === 'rest') && (p.alert > 0 && !(p.watch && now.seen && (now.sneak || now.bare)) || p.stop > 0), n = Math.ceil(dt * 30 - .01) || 1;
      for (let i = 0; i < n; i++) {
        const hold = !talking && ambientHold(p);
        now.talking = talking || hold;
        const move = held || p.target ? input : p.mind.step(dt / n, now);
        w.step(dt / n, hold && !now.danger && !now.scared && ambientHold(p) ? input : move);
      }
    }
    // Los aros que deja quien anda en el agua.
    function swimming(dt) { for (const w of [me, ...people.map(p => p.w)]) if (w && w.wet > .1 && !w.under) { w.wake = (w.wake || 0) - dt * (w.speed > .3 ? 1.6 : .6); if (w.wake <= 0) { const y = place.space.water(w.pos[0], w.pos[2]); w.wake = w.mode === 'swim' ? .6 : .52; if (w.speed > .5 && (w === me || view.knows(w.pos))) view.water.splash(w.pos[0] + sin(w.yaw) * .18, y, w.pos[2] + cos(w.yaw) * .18, w.mode === 'swim' ? .16 : .05 + w.speed * .07); else view.ripple(w.pos[0], w.pos[2], .28); } } body.closed(sueno.asleep || sueno.shut > .5 || !life().hp); for (const p of people) if (p.mind) p.b.closed(p.mind.asleep || combate.limp(p)); }
    const furtive = () => me.crouch > .4 || me.prone > 0 || me.under;
    // Quien te ve con el arma desnuda se pone en guardia; quien te ve enfundarla, se calma poco a poco.
    function judge(p, dt) {
      const v = N.sees(p, me.pos, {speed: me.speed}), chase = p.mind.chasing, eye = N.eye(p); p.saw = v.look && M.cover(place.space, eye, me.pos, M.stature(me), null, me.shift()) < .75; const was = p.wary > 0; if (p.saw && !O.spots(p, v.d, glow)) p.saw = false; p.spots = p.saw && v.d < rules.range * (rules.blurred ? .6 : 1) && (chase || p.sure || !furtive()); N.mood(p, {drawn: bare(), focus: focus(), seen: p.saw}, dt); if (!was && p.wary > 0) { p.b.feel(p.watch ? 'enojo' : 'sorpresa', 1.6); if (!p.watch && !p.target && v.d < 5) p.back = .9; } if (p.saw && map.city && !p.foe) { const armed = bare() && !focus(), sneaking = furtive() && !me.under && v.clear && v.d < 9 && (glow === 'clara' || v.d < 4); if (armed || sneaking) trato.react(p, {armed, sneaking}); else if (v.clear && v.d < 5 && !p.watch && !p.heed && !(p.bored > 0)) { p.bored = 50 + Math.random() * 60; if (Mente.prudent(p, 'mira', {stranger: trato.book[p.id] !== 'trato', busy: !!p.w.work}).ok) p.heed = {at: N.eye({w: me}), t: .9, turn: false}; } } p.bored = max(0, (p.bored || 0) - dt); if (p.watch && p.w.armed && !p.drawn && p.w.work !== 'entrena') p.w.drawn = p.wary > 0 && p.saw;
    }
    function partner() {
      let best = null, score = Infinity;
      for (const p of people) {
        if (!p.w || !p.mind || p.gone || p.target || map.cave && p.foe || combate.holds(p) || !(p.soul || p.says)) continue;
        const d = root.FHMundoFaena.interaction(place.space, me, p.w.pos, true);
        if (d < score) { score = d; best = p; }
      }
      return best;
    }
    const talk = p => { const thanks = combate.greet(p); if (thanks) return trato.voice(p, thanks, 'good'); return trato.talk(p); };
    // El guardia ve hacia donde voltea la cabeza. Agachado y cubierto tiras Sigilo con ventaja; si no, basta con que mire.
    function watch(p, dt) {
      const w = p.w, eye = N.eye(p), dx = me.pos[0] - eye[0], dz = me.pos[2] - eye[2], d = hypot(dx, dz), keen = (p.darkvision || 0) > d, seenAs = keen ? glow === 'oscura' ? 'tenue' : 'clara' : glow, poor = seenAs === 'tenue' || rules.blurred, passive = p.passive - (poor ? 5 : 0), front = !me.under && N.sees(p, me.pos, {speed: me.speed}).look, h = M.hiding(place.space, me, [eye], {grass: place.deep(me.pos[0], me.pos[2])}); let look = front && h.level !== 'total' && (h.spot = place.within(me.pos[0], me.pos[2], me.pos[1] + .5), !h.spot || h.spot === place.within(w.pos[0], w.pos[2], w.pos[1] + .5));
      p.hide = h; if (h.sneak && h.level === 'total' || !O.spots(p, d, glow) || d > rules.range) look = false; if (!look) { p.seen = max(0, p.seen - dt * .5); if (p.seen <= 0) { p.rolled = null; p.sure = false; } return; }
      if (h.sneak) { if (!p.rolled) { const a = roll(), b = roll(), loud = alcoba.loud(), good = h.advantage ||= boon().stealth, v = good && !loud ? max(a, b) : loud && !good ? min(a, b) : a, total = v + sheet.stealth; p.rolled = {total, ok: total >= passive}; p.seen = max(p.seen, .3); say(`Sigilo${good && !loud ? ' con ventaja (' + a + ' y ' + b + ')' : loud && !good ? ', con desventaja por tu armadura (' + a + ' y ' + b + ')' : ''}: ${total} contra Percepción ${passive}${poor ? ' (−5: ve mal)' : ''}. ${p.rolled.ok ? 'No te nota.' : 'Te escuchó.'}`, p.rolled.ok ? 'good' : 'bad', {die: {n: total, dc: passive, ok: p.rolled.ok, versus: 'Perc.', name: 'Sigilo'}}); } if (p.rolled.ok && d > 1.8) { p.seen = .3; return; } } p.seen = min(1, p.seen + dt * (d < 8 ? 2.4 : 1.1)); if (p.seen >= 1 && !p.sure) { p.sure = true; if (furtive() || bare() && !focus()) { p.alert = 3.5; say(`${trato.someone(p)} te vio.`, 'bad', {short: 'Te vieron'}); } }
    }

    // ---- controles
    const keys = new Set(), touch = {x: 0, z: 0, run: false}, press = {held: false, tap: false, crouch: false, peek: false, get act() { return this.held || this.tap; }, set act(v) { this.held = v; if (v) this.tap = true; }}; let stick = null, drag = null, pinch = 0; const fingers = new Map();
    const MAP = {KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run'};
    root.addEventListener('keydown', e => { if (trato?.interlocutor) {
        if (e.code === 'Escape') { e.preventDefault(); trato.close(); }
        return;
      }
      if (pausedForAtlas || worldSession?.busy || e.target.closest?.('input,select,textarea,button,summary')) return; if (MAP[e.code]) { keys.add(MAP[e.code]); e.preventDefault(); } else if (e.code === 'Space') { if (!e.repeat) primary();  e.preventDefault(); } else if (e.code === 'KeyC' || e.code === 'ControlLeft') { if (!e.repeat) squat(); } else if (e.code === 'KeyP' && posadas?.puede) posadas.llama(); else if (e.code === 'KeyF') throwSpell(); else if (e.code === 'KeyG') hitOut(); else if (e.code === 'Enter' && combate.aiming) { e.preventDefault(); combate.fire(); } else if (e.code === 'Escape' && combate.unaim()) e.preventDefault(); else if (e.code === 'Enter' && combate.on) { if (!e.target.closest?.('button')) combate.end(); } else if (e.code === 'Enter' && lanzar?.aiming) { e.preventDefault(); lanzar.confirm(); } else if (e.code === 'KeyY' && !e.repeat) labor?.moveStand(); else if (e.code === 'KeyH') { if (!e.repeat && labor) labor.press(); } else if (e.code === 'KeyM') { if (!e.repeat) rideGait(); } else if (e.code === 'KeyE') { if (!e.repeat) use(); } else if (e.code === 'KeyR') { if (!e.repeat) swap(); } else if (e.code === 'KeyL') { if (!e.repeat) light(); } else if (e.code === 'KeyT') { if (!e.repeat) almanac(drawer.hidden); } else if (e.code === 'KeyV') { if (!e.repeat) prone(); } else if (e.code === 'KeyN') { if (!e.repeat) rest(!!me?.rest && me.rest.seat.kind === 'sienta' || !!me?.lying); } else if (e.code === 'KeyQ') press.peek = true; else if (e.code === 'KeyZ') turnBy = -1; else if (e.code === 'KeyX') turnBy = 1; else if (e.code === 'Escape') { lanzar?.stop(); lanzar?.close(); panel(false); } }, {signal});
    root.addEventListener('keyup', e => { if (MAP[e.code]) keys.delete(MAP[e.code]); else if (e.code === 'Space' || e.code === 'KeyE') press.act = false; else if (e.code === 'KeyQ') press.peek = false; else if (['KeyZ', 'KeyX'].includes(e.code)) turnBy = 0; }, {signal}); root.addEventListener('blur', () => { keys.clear(); press.act = press.peek = false; }, {signal}); let turnBy = 0, idle = 9, poke = null;
    // Con la manija agarrada, el dedo o el ratón mueven la mano: la hoja sigue al puntero por la pantalla.
    let swing = 0; const gripping = () => me?.task?.manual && press.held;
    function pull(dx, dy) { const d = me.task.door, a = d.angle, W = root.innerWidth, H = root.innerHeight, spot = v => { const c = cos(v), s = sin(v), r = d.w - .11; return view.screen([d.hinge[0] + (d.dir[0] * c + d.n[0] * s) * r, d.y + 1.02, d.hinge[1] + (d.dir[1] * c + d.n[1] * s) * r]); }, p = spot(a - .12), q = spot(a + .12); if (!p || !q) return; const x = (q[0] - p[0]) * W / .24, y = (q[1] - p[1]) * H / .24, l = hypot(x, y) || 1, k = max(l, 110); swing += (dx * x / l + dy * y / l) / k; }
    // El botón principal: platicar si hay alguien enfrente y nada más que hacer; si no, lo que se ofrezca. E hace lo mismo, pero nunca salta.
    const plain = (soft = true) => !me?.offer || ['Saltar', 'Pasar', ...(soft ? ['Sentarse'] : [])].includes(me.offer.act); const browse = () => plain() || !!(tienda?.focus || mochila?.near()) && /^(Pecho|Subir|Trepar)/.test(me.offer.act); // frente a la mercancía, escogerla va antes que treparse a la mesa
    function primary() { if (routeContext) { press.act = true; return; } if (sueno.asleep) return wake('Te despiertas');
      const recover=()=>{const r=riding.recover(me);if(r.ok){preserve();say(r.returned?'El caballo volvió al punto de monturas.':'Caballo liberado. Ya puedes volver a montarlo.','good');}else say(r.why,'ya');press.act=false;};
      if(riding.current&&riding.mountedRecovery(me))return recover();
      if (!riding.current && me.mode === 'ground' && me.offer?.act !== 'Acostarse' && plain() && establo() && !riding.near(me) && !partner()) { press.act = false; return vende(establo()); }
      if(riding.current){const r=riding.stop(me);if(!r.ok){if(r.why.startsWith('No hay sitio seguro'))return recover();say(r.why,'ya');}else say('Desmontas.','good');press.act=false;return;}
      if(rideAllowed()&&riding.recoveryNear(me))return recover();
      const horse=rideAllowed()&&riding.near(me);
      if(horse){if(riding.start(me,horse)){press.act=press.crouch=press.peek=false;later=null;view.cam.yaw=horse.yaw+PI;idle=0;say('Montas el caballo. M cambia Paso, Trote y Galope. Mueve hacia atrás para retroceder sin girar. Suelta la marcha y pulsa acción para desmontar.','good',{short:'Montado · Paso'});}else say('No hay espacio seguro para montar aquí.','ya');return;}
      if (me?.mode === 'ground' && me.offer?.act === 'Acostarse') { const seat = me.offer.seat; if (posadas?.dueno(seat)) return say('No tienes la llave de este cuarto. ' + root.FHMundoTaberna.hospedaje(seat.house, todos), 'ya', {short: 'No es tu cuarto'}); return alcoba.ask(() => { if (me.mode === 'ground') me.sit(seat); }, {seat}); } const quick = me?.mode === 'ground' && plain() && mochila?.urge(); if (quick) { quick.f(); press.act = false; return; } const box = cofre(); if (box && plain() && !partner()) return openChest(box); const reg = plain() && !partner() && registro(); if (reg) return hexContext.baja ? hexContext.baja(reg, me.yaw) : hexContext.sube(reg, me.yaw); const p = me && me.mode === 'ground' && plain() && partner(), at = me?.mode === 'ground' && browse() && tienda; if (at && at.wins(p)) return at.choose(); if (p) return talk(p); const v = at && at.larder(), pile = me?.mode === 'ground' && browse() && mochila?.near(); if (pile) reach([pile.at[0], pile.at[1] + .08, pile.at[2]], {good: pile.bag ? null : pile.items[0]?.good, grab: () => mochila.lift(pile)}); else if (v) at.peek(v); else press.act = true; } function use() { if (routeContext) return; if(riding.current||rideAllowed()&&riding.action(me))return primary(); if (me && (!plain(false) || me.mode === 'ground' && (tienda?.focus || tienda?.larder() || mochila?.near()) || me.mode === 'ground' && partner())) primary(); }
    let later = null; function swap() { if (routeContext) return; if(riding.current)return disallowRide(); if (!me?.armed) return; if (!me.sheathe()) return say('Ahora no puedes: tienes las manos ocupadas.', 'ya', {short: 'Manos ocupadas'}); later = null; }
    // Sacar el arma antes de usarla, y hacer lo pedido en cuanto esté en la mano.
    function ready_(f, magic = false) { if (me.slim > .5 || me.tight?.here && me.tight.width < me.who.size.wide) { say('Aquí apretado no tienes espacio para eso.', 'ya', {short: 'Sin espacio'}); return false; } if (me.lying || me.prone > 0) { if (me.lie(false)) later = {f, magic, t: 2.5}; return false; } if (!me.armed || magic && !focus() || me.draw >= 1) return true; if (me.sheathe(true)) later = {f, magic, t: 2.5}; return false; }
    const knob = el('div', 'm-stick'), dot = el('i'); knob.append(dot); hud.append(knob);
    canvas.addEventListener('pointerdown', e => { if (trato?.interlocutor) return; canvas.setPointerCapture?.(e.pointerId); fingers.set(e.pointerId, {x: e.clientX, y: e.clientY}); if (e.pointerType !== 'mouse' && e.clientX < root.innerWidth * .45 && !stick) { stick = {id: e.pointerId, x: e.clientX, y: e.clientY}; knob.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;bottom:auto`; knob.classList.add('on'); } else if (!drag) drag = {id: e.pointerId, x: e.clientX, y: e.clientY}; else if (fingers.size >= 2) pinch = 0; });
    canvas.addEventListener('pointermove', e => {
      if (trato?.interlocutor) return;
      if (gripping() && stick?.id !== e.pointerId) { const f = fingers.get(e.pointerId); if (f) { pull(e.clientX - f.x, e.clientY - f.y); f.x = e.clientX; f.y = e.clientY; } else if (e.pointerType === 'mouse') pull(e.movementX, e.movementY); return; }
      const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; if (stick?.id === e.pointerId) { const x = e.clientX - stick.x, y = e.clientY - stick.y, l = hypot(x, y), k = min(1, l / 58); touch.x = l > 8 ? x / l * k : 0; touch.z = l > 8 ? y / l * k : 0; touch.run = l > 74; dot.style.transform = `translate(${x / (l || 1) * min(l, 52)}px,${y / (l || 1) * min(l, 52)}px)`; knob.classList.toggle('run', touch.run); return; }
      const free = [...fingers].filter(([id]) => id !== stick?.id); if (free.length > 1) { const [a, b] = free.map(v => v[1]), l = hypot(a.x - b.x, a.y - b.y); if (pinch) view.cam.far = clamp(view.cam.far * pinch / l, 2.6, 14); pinch = l; return; } if (drag?.id === e.pointerId) { view.cam.yaw -= dx * .0062; view.cam.pitch = clamp(view.cam.pitch + dy * .005, -.12, 1.35); idle = 0; }
    });
    const lift = e => { fingers.delete(e.pointerId); pinch = 0; if (stick?.id === e.pointerId) { stick = null; touch.x = touch.z = 0; touch.run = false; dot.style.transform = ''; knob.style.cssText = ''; knob.classList.remove('on', 'run'); } if (drag?.id === e.pointerId) drag = null; }; canvas.addEventListener('pointerdown', e => { poke = {x: e.clientX, y: e.clientY, t: e.timeStamp}; }); canvas.addEventListener('pointerup', e => { if (poke && hypot(e.clientX - poke.x, e.clientY - poke.y) < 9 && e.timeStamp - poke.t < 350) { const x = e.clientX / root.innerWidth, y = e.clientY / root.innerHeight; if (combate.on) combate.tap(x, y); else lanzar?.tap(x, y); } poke = null; }); canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); canvas.addEventListener('contextmenu', e => e.preventDefault()); canvas.addEventListener('wheel', e => { if (trato?.interlocutor) return; view.cam.far = clamp(view.cam.far * (1 + Math.sign(e.deltaY) * .1), 2.6, 14); e.preventDefault(); }, {passive: false});
    /* El mando: un botón grande que sirve para lo que haya enfrente y, alrededor, lo que se usa a cada rato. En teléfono van en arco; con ratón, en una barra con su tecla. */
    const pad = el('div', 'm-pad'), tool = (cls, id, name, key, word) => { const b = el('button', cls); b.type = 'button'; I.face(doc, b, id, name, key, word); return b; }, actBtn = tool('m-act', 'salto', 'Saltar', 'Espacio', 'Saltar'), actWhy = el('small'), airBtn = tool('m-gait', 'caballo', 'Cambiar aire', 'M', 'Paso'), low = tool('m-low', 'agacha', 'Agacharse. Mantén para echarte pecho a tierra', 'C', 'Agachar'), peekBtn = tool('m-peek', 'asoma', 'Asomarse', 'Q', 'Asomarse'), extras = el('div', 'm-extras');
    peekBtn.hidden = airBtn.hidden = true; airBtn.onclick=rideGait; extras.append(peekBtn); pad.append(low,airBtn,actBtn,extras); hud.append(pad); peekBtn.onclick = () => { press.peek = !press.peek; };
    // ---- conjuros y golpes: salen de la mano, chocan con lo que haya y mueven a quien reciben
    const fx = view.effects(E.create({THREE: root.THREE, scene: view.scene, space: place.space, doc, flat: view.flat, calm: !!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches})), KEEP = 'lumen.campo.conjuro'; const faena = root.FHMundoFaena.create({THREE, view, fx, place});
    // La vajilla: quién pide, quién sirve y lo que hay en cada mesa.
    // De noche también se ve lo que alumbra un farol o el fuego; la luz de cada mesa se mide una vez por segundo.
    const luces_ = new Map(), alcanza = q => view.knows(q, () => { const k = `${q[0].toFixed(1)},${q[1].toFixed(1)},${q[2].toFixed(1)}`, t = last / 1000; let o = luces_.get(k); if (!o || t - o.t > 1) { if (luces_.size > 400) luces_.clear(); luces_.set(k, o = {t, on: SKY.levelAt(place, lamps(), 'oscura', q) !== 'oscura'}); } return o.on; });
    const servicio = root.FHMundoVajilla.create(place, {people: () => people, minute: () => sky.view.minute || sky.game.clock.minutes, seen: q => !!me && hypot(q[0] - me.pos[0], q[2] - me.pos[2]) < 17 && !!alcanza(q), busy: p => p.chat > 0 || !!me && hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2]) < 2.6 && (!!trato?.talking || p.saw && me.speed < .2 && tienda?.wins?.(p)), guest: () => me && map.city && market && !combate?.on ? Object.assign(comensal, {w: me}) : null, talk: (p, M, que) => posadas?.habla(p, M, que), left: want => posadas?.deja(want)}), comensal = {id: 'yo', guest: true, w: null}, vajilla = root.FHMundoVajilla.draw({THREE, view, place, fx, service: servicio, sees: alcanza}); servicio.who = id => people.find(p => p.id === id)?.w || null; place.service = servicio;
    let ready = 0, chosen_ = null; try { chosen_ = (arrivalStore || root.localStorage).getItem(KEEP); } catch {}
    // Cómo se ve cada conjuro: los del campo y los que trae fh-mundo-saber de juego/rules/dnd.
    const SHOWN = [...E.SPELLS, ...(root.FHMundoSaber?.effects || [])];
    const castBtn = tool('m-cast', 'fuego', 'Conjuro', 'F'), hitBtn = tool('m-hit', 'espada', 'Golpear', 'G', 'Golpear'), armBtn = tool('m-arm', 'funda', 'Sacar arma', 'R', 'Sacar'); armBtn.onclick = () => swap(); pad.prepend(armBtn, hitBtn, castBtn); const toneIcon = s => ({fuego: 'fuego', frio: 'frio', rayo: 'rayo', trueno: 'trueno', acido: 'acido', veneno: 'veneno', radiante: 'radiante', necrotico: 'necrotico', fuerza: 'fuerza', psiquico: 'psiquico', curar: 'curar'})[s.tone] || 'foco', TONE = {fuego: 'Fuego', frio: 'Frío', rayo: 'Rayo', trueno: 'Trueno', acido: 'Ácido', veneno: 'Veneno', radiante: 'Luz', necrotico: 'Sombra', fuerza: 'Fuerza', psiquico: 'Mente', curar: 'Curar'}, effect = id => SHOWN.find(s => s.id === id), named = look => { const s = look || (chosen_ && (root.FHMundoGrimorio.OWN[chosen_] || effect(chosen_))) || {tone: 'fuerza'}; I.face(doc, castBtn, toneIcon(s), s.name || 'Conjuro', 'F', TONE[toneIcon(s)] || 'Conjuro'); castBtn.style.setProperty('--tono', E.TONES[s.tone].main); }; named(); castBtn.onclick = () => throwSpell(); hitBtn.onclick = () => hitOut();
    const heart = p => [p.w.pos[0], p.w.pos[1] + p.b.height * .68, p.w.pos[2]], dolls = (map.things || []).filter(t => t.kind === 'dummy').map(t => ({doll: true, at: [t.x, place.space.ground(t.x, t.z).y + 1.15, t.z]}));
    // A quién le toca: el blanco más de frente que de verdad se vea.
    function aim(far = 30, wide = .5) { const o = me.shift(), eye = [me.pos[0] + o[0], me.pos[1] + body.height * (me.lean > .3 ? .93 - .36 * me.crouch : .8), me.pos[2] + o[2]]; let best = null, k = 0; for (const t of [...dolls, ...people.filter(p => (p.target || p.foe && !combate.lost(p)) && p.w).map(p => ({who: p, at: heart(p)}))]) { const dx = t.at[0] - eye[0], dy = t.at[1] - eye[1], dz = t.at[2] - eye[2], d = hypot(dx, dy, dz), f = (dx * sin(me.yaw) + dz * cos(me.yaw)) / (hypot(dx, dz) || 1); if (d > far || f < wide) continue; const v = place.space.ray(eye, [dx / d, dy / d, dz / d], d - .5, {land: true}); if (v) continue; const s = f * 2 - d / far; if (!best || s > k) { best = t; k = s; } } return best; }
    function hurt(point, r, from, good) { for (const p of people) if (p.w) { const c = heart(p), d = hypot(c[0] - point[0], c[1] - point[1], c[2] - point[2]); if (d > max(r, .9)) continue; if (good) { p.b.feel('feliz', 1.6); continue; } const dx = c[0] - from[0], dz = c[2] - from[2], l = hypot(dx, dz) || 1; p.w.jolt = {d: [dx / l, 0, dz / l], t: 0, k: 1.1}; p.b.feel('dolor', 1.1); if (!p.target && !p.foe && !combate.holds(p)) p.mind.scare(me.pos); } }
    const turnTo = p => { me.yaw = atan2(p[0] - me.pos[0], p[2] - me.pos[2]); };
    // El dibujo y el gesto de un conjuro, sin las reglas: las pone fh-mundo-combate.
    // o: el compañero que lo lanza, si no es quien juega aquí.
    function launch(s, to, done, o = null) { const me_ = o ? o.w : me, body_ = o ? o.b : body, limbs_ = o ? o.limbs : limbs, from = [...me_.pos]; if (to && !o) turnTo(to); const f = [sin(me_.yaw), 0, cos(me_.yaw)], at = to || [me_.pos[0], me_.pos[1] + .9, me_.pos[2]], dur = s.shape === 'cono' || s.shape === 'linea' ? 1.15 : .95, side = body_.armed && body_.side === 'L' ? 'HandR' : 'HandL'; let first = true; me_.cast = {to: at, t: 0, dur, up: ['cae', 'onda'].includes(s.shape), how: s.gesture || root.FHMundoSaber?.gesture(s.id, s.shape, s.id === 'curar') || 'lanza'}; body_.feel(s.shape === 'curar' ? 'feliz' : 'enojo', 1); if (!o) sky.action(); const palm_ = () => o && !o.limbs ? at : limbs_.where(side); fx.cast(s, {from: palm_(), hand: palm_, to: at, foot: from, facing: f, wait: dur * .44, hit: (p, r) => { flare(p, E.TONES[s.tone].main, r); if (first) { first = false; done(); } }}); }
    // Conjuro: en pelea abre las acciones; fuera de ella escoge cuál y pide blanco (fh-mundo-lanzar). Nada sale al aire.
    function throwSpell() {
      if (routeContext) return;
      if(riding.current)return disallowRide();
      if (combate.on) return combate.open();
      if (!me || !body || me.mode !== 'ground' || ready > 0) return; if (lanzar.aiming) return lanzar.stop(); lanzar.open();
    }
    // El gesto y el dibujo de lo que ya se pagó. land: lo que hace al llegar.
    function conjure(e, at, land, self) {
      const to = self ? [me.pos[0], me.pos[1] + .9, me.pos[2]] : at, from = [...me.pos]; if (!self) turnTo(at); const f = [sin(me.yaw), 0, cos(me.yaw)], dur = e.shape === 'cono' || e.shape === 'linea' ? 1.15 : .95, side = body.armed && body.side === 'L' ? 'HandR' : 'HandL'; let first = true;
      me.cast = {to, t: 0, dur, up: ['cae', 'onda'].includes(e.shape)}; ready = dur * .9; body.feel(e.shape === 'curar' ? 'feliz' : 'enojo', 1); sky.action();
      fx.cast(e, {from: limbs.where(side), hand: () => { const p = limbs.where(side), q = [to[0] - p[0], to[1] - p[1], to[2] - p[2]], l = hypot(...q) || 1; return self ? p : [p[0] + q[0] / l * .14, p[1] + q[1] / l * .14, p[2] + q[2] / l * .14]; }, to, foot: from, facing: f, wait: dur * .44, hit: (p, r, o = {}) => { flare(p, E.TONES[e.tone].main, r); hurt(p, r, from, o.good ?? e.shape === 'curar'); if (first) { first = false; land(); } }});
    }
    // A quién le darías: la persona que tienes de frente y al alcance del brazo, sin pared de por medio. Los maniquíes y enemigos van por aim().
    function victim() {
      const S = me.armed && body.sheath, far = root.FHMundoDuelo.touch(body.height, S ? S.up * S.scale : 0) + .45, a = [me.pos[0], me.pos[1] + body.height * .62, me.pos[2]]; let best = null, score = 0;
      for (const p of people) { if (!p.w || p.target || p.foe || p.known === false || combate.lost(p)) continue; const c = heart(p), dx = c[0] - a[0], dz = c[2] - a[2], d = hypot(dx, dz), k = (dx * sin(me.yaw) + dz * cos(me.yaw)) / (d || 1); if (d > far || k < .7 || abs(p.w.pos[1] - me.pos[1]) > 1) continue; const l = hypot(dx, c[1] - a[1], dz); if (l > .3 && place.space.ray(a, [dx / l, (c[1] - a[1]) / l, dz / l], l - .25, {land: true, want: x => !x.ghost})) continue; if (!best || k - d / 4 > score) { best = p; score = k - d / 4; } }
      return best;
    }
    // Atacar a alguien con un conjuro es una agresión. true: ya se encarga otro (empieza la pelea) y no se gasta aquí.
    function aggression(list, spell) { for (const p of list) if (p.foe && combate.provoke(p)) return true; const civil = list.filter(p => !p.target && !p.foe); if (!civil.length) return false; combate.brawl(civil, {spell: spell.id}); return true; }
    /* Tomar cosas: la mano va por ellas y las guarda. grab() pasa cuando se cierra la mano; si no se puede hacer el gesto, pasa de una vez. */
    const carried_ = new Map(), drop_ = w => { const h = carried_.get(w); if (h?.node) view.unmodel(h.node); carried_.delete(w); };
    function reach(at, {good = null, grab = null} = {}) { if (!me || !at || me.mode !== 'ground' || me.prone > 0 || combate?.on || !Gesto.take(me, at, {grab, item: good})) { if (!me?.take) grab?.(); return; } }
    function hands_(w, seen) {
      const J = w.take, h = carried_.get(w); if (!J?.item || !seen) { if (h) drop_(w); return; } if (h && h.J !== J) drop_(w); if (!J.held || !J.at) { const o = carried_.get(w); if (o?.node) o.node.visible = false; return; }
      let o = carried_.get(w); if (!o) carried_.set(w, o = {J, node: view.model(root.FHMundoTienda.figure(J.item), {size: .62})}); o.node.visible = true; o.node.position.set(J.at[0], J.at[1] - .05, J.at[2]); o.node.rotation.y = w.yaw;
    }
    let aplauso = 0; const vitoreo = new Set(); let rested_ = () => {}, noche_ = () => {}, tienda = null, posadas = null, mochila = null, alcoba = null, walkable = null, labor = null, blow = null, alarma = null; function hitOut() {
      if (routeContext) return;
      if(riding.current)return disallowRide();
      if (combate.on) return combate.attack();
      if (me && labor.strike()) return; if (!me || !body || me.mode !== 'ground' || ready > 0) return; if (!me.armed && alcoba.gear?.away.armas) return say('No traes tus armas: las dejaste en ' + alcoba.gear.away.armas.name + '.', 'ya', {short: 'No traes tus armas'}); const t = aim(2.6, .3), who = !t?.who && victim(); if (who) { if (!lanzar.asking) lanzar.sure('Golpear', [who], () => { turnTo(who.w.pos); combate.brawl([who]); }); return; } if (!ready_(hitOut)) return; if (t?.who?.foe && combate.provoke(t.who)) return; if (t) turnTo(t.at); if (!body.strike('Ataque')) return say('Un momento: está sacando el arma.'); sky.action(); ready = .9; blow = .42; body.feel('enojo', .9);
    }
    function land() { const H = body.height, f = [sin(me.yaw), 0, cos(me.yaw)], a = [me.pos[0], me.pos[1] + H * .62, me.pos[2]], S = body.armed && body.sheath, far = root.FHMundoDuelo.touch(H, S ? S.up * S.scale : 0) + .1, v = place.space.ray(a, f, far, {land: true}), who = people.find(p => p.target && p.w && hypot(p.w.pos[0] - a[0], p.w.pos[2] - a[2]) < far + .15 && (p.w.pos[0] - a[0]) * f[0] + (p.w.pos[2] - a[2]) * f[2] > .2); if (who) { const c = heart(who); fx.strike([c[0] - f[0] * .22, c[1], c[2] - f[2] * .22], [-f[0], .2, -f[2]], 'cuerpo'); hurt(c, .3, me.pos); } else if (v) fx.strike(v.p, v.n, v.s?.mat || 'tierra'); }
    function magic(dt) { ready = max(0, ready - dt); if (later) { later.t -= dt; if (me.prone <= 0 && (!me.armed || me.draw >= 1 || later.magic && !focus())) { const f = later.f; later = null; f(); } else if (later.t <= 0) later = null; } const word = me.drawn ? 'Guardar arma' : me.armed?.focus ? 'Sacar foco' : 'Sacar arma'; I.face(doc, armBtn, me.armed?.focus ? 'foco' : 'funda', word, 'R', me.drawn ? 'Guardar' : 'Sacar'); armBtn.setAttribute('aria-pressed', String(!!me.drawn)); armBtn.hidden = !me.armed || !!riding.current; lanzar?.step(dt); if (me.cast && (me.cast.t += dt) >= me.cast.dur) me.cast = null; if (blow !== null && (blow -= dt) <= 0) { blow = null; land(); } const off = me.mode !== 'ground'; castBtn.disabled = hitBtn.disabled = off; castBtn.hidden = !combate?.on && !root.FHMundoGrimorio.of(hero).length; }
    let palm = null; actBtn.addEventListener('pointerdown', e => { primary(); palm = {x: e.clientX, y: e.clientY}; actBtn.setPointerCapture?.(e.pointerId); e.preventDefault(); }); actBtn.addEventListener('pointermove', e => { if (!palm) return; if (gripping()) pull(e.clientX - palm.x, e.clientY - palm.y); palm = {x: e.clientX, y: e.clientY}; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) actBtn.addEventListener(n, () => { press.act = false; palm = null; }); actBtn.addEventListener('click', e => { if (e.detail === 0) { primary(); root.setTimeout(() => { press.act = false; }, 90); } }); function prone() { if (!me || me.mode !== 'ground') return; if (me.lie() && !me.lying) { press.crouch = false; low.setAttribute('aria-pressed', 'false'); } } function squat() { if(riding.current)return; if (me?.mode === 'swim') { me.diving = !me.diving; return; } if (me?.lying) { if (!me.lie(false)) return; press.crouch = true; } else press.crouch = !press.crouch; low.setAttribute('aria-pressed', String(press.crouch)); } // Un toque: agacharse o levantarse. Mantener: pecho a tierra.
    let hold = 0, held = false; low.addEventListener('pointerdown', () => { held = false; root.clearTimeout(hold); hold = root.setTimeout(() => { if (me?.mode === 'ground' && !me.lying) { held = true; prone(); } }, 380); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) low.addEventListener(n, () => root.clearTimeout(hold)); low.onclick = () => { if (held) { held = false; return; } squat(); }; low.setAttribute('aria-pressed', 'false');

    // ---- ficha, estado y panel
    const top = el('button', 'm-card'), face = el('canvas'), guard = el('b', 'm-ac'); top.type = 'button'; face.width = face.height = 96; const temple = root.FHMundoCabeza.temple({doc, icon: id => I.icon(doc, id), names: Abrigo.NAMES}); top.append(face, temple.veil, guard); top.onclick = () => drawer.hidden || !drawer.classList.contains('hero') ? panel(true) : panel(false); const chip = el('button', 'm-state'); chip.type = 'button'; chip.hidden = true; chip.onclick = () => say(chip.dataset.all, 'ya');
    const side = el('div', 'm-side'), hour = el('button', 'm-hour'), hourAt = el('strong'), hourIs = el('i'), lampBtn = tool('m-lamp', 'farol', 'Encender farol', '', 'Farol'); hour.type = 'button'; hour.hidden = lampBtn.hidden = true; hour.append(hourIs, hourAt, temple.dial); hour.onclick = () => almanac(drawer.hidden || !drawer.classList.contains('time')); lampBtn.onclick = () => light(); side.append(hour, lampBtn); hud.append(top, chip, side);
    // Qué tan escondido vas, junto a tu retrato: solo aparece a escondidas o cuando alguien ya te notó.
    const sly = el('span', 'm-sigilo'), slyIn = el('b'); sly.append(el('i'), slyIn); sly.hidden = true; sly.setAttribute('role', 'status'); hud.append(sly); const SLY = [['oculto', 'A escondidas'], ['oculto', 'No te notan'], ['ojo', 'Oyeron algo'], ['ojo', 'Te están notando'], ['ojo', 'Te vieron'], ['ojo', 'Te persiguen']];
    function hidden_(k) { const on = !combate.on && (k > 1 || furtive()); if (sly.hidden === on) sly.hidden = !on; if (!on || sly.dataset.k === String(k)) return; sly.dataset.k = k; sly.firstChild.replaceChildren(I.icon(doc, SLY[k][0])); slyIn.textContent = SLY[k][1]; }
    function card(shot) { guard.textContent = alcoba.ac(); top.setAttribute('aria-label', `${hero.name}. Clase de armadura ${alcoba.ac()}. Abrir ficha`); if (shot) { const g = face.getContext('2d'), img = g.createImageData(shot.size, shot.size); face.width = face.height = shot.size; img.data.set(shot.data); g.putImageData(img, 0, 0); } }
    const drawer = el('section', 'm-panel'); drawer.hidden = true; drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-label', map.name); hud.append(drawer); let points = false, page = 'ficha', timePage = 'descanso';
    // Con una hoja abierta los controles se guardan en ese mismo momento, no unos cuadros después.
    const leafOpen = () => hud.querySelector(':scope>.m-panel:not([hidden])'), low_ = root.matchMedia?.('(max-height:480px)'), index = el('nav', 'm-indice'), marks_ = {};
    // El índice: los listones que salen del libro. Con cualquier hoja abierta, todo lo tuyo queda a un toque.
    const inHand = () => mochila?.open ? 'mochila' : drawer.hidden ? '' : drawer.classList.contains('hero') ? page : drawer.classList.contains('time') ? 'descanso' : drawer.classList.contains('juntos') ? 'partida' : '';
    function turnTo_(id) { if (routeContext) return panel(true); if (inHand() === id) { mochila?.toggle(false); drawer.hidden = true; return; } if (id === 'mochila') { drawer.hidden = true; mochila.toggle(true); return; } mochila?.toggle(false); if (id === 'descanso') almanac(true); else if (id === 'partida') fellows(true); else { page = id; panel(true); } }
    index.setAttribute('aria-label', 'Tus cosas'); index.hidden = true; for (const [id, name, icon] of [['mochila', 'Mochila', 'bolsa'], ['ficha', 'Hoja', 'escudo'], ['rasgos', 'Rasgos', 'ojo'], ['magia', 'Conjuros', 'foco'], ['diario', 'Diario', 'libro'], ['descanso', 'Descanso', 'fogata'], ['partida', 'Partida', 'gente'], ...(manda ? [['dirigir', 'Dirigir', 'vela']] : [])]) { const b = marks_[id] = el('button'); b.type = 'button'; b.dataset.id = id; b.append(I.icon(doc, icon), el('small', '', name)); b.onclick = () => turnTo_(id); index.append(b); } hud.append(index);
    // Si la hoja taparía a tu personaje o a quien tienes enfrente, la vista se corre para que queden en el espacio libre: a un lado, o arriba si la hoja sale de abajo.
    const slide = [0, 0], slideTo = [0, 0]; let slid = '';
    function opened() {
      const l = leafOpen(), h = inHand(), chat = !!l && !!trato?.talking; hud.classList.toggle('abierto', !!l); hud.classList.toggle('platica', chat); hud.classList.toggle('m-chat-focus', !!l?.classList.contains('m-dialogue')); if (index.hidden === !!h) index.hidden = !h; for (const id in marks_) marks_[id].setAttribute('aria-current', String(id === h)); if (marks_.descanso) marks_.descanso.disabled = combate?.on;
      if (l?.classList.contains('m-dialogue')) {
        slideTo.fill(0);
        hud.style.setProperty('--libre', '100%');
        return;
      }
      const W = canvas.clientWidth, H = canvas.clientHeight, x = l?.offsetLeft || 0, side = !!l && !l.classList.contains('m-dialogue') && x > 40 && W - x - l.offsetWidth < 130; slideTo[0] = side && x < W / 2 + (l.classList.contains('talk') ? 300 : 170) ? (W - x) / 2 : 0; slideTo[1] = (l && !side && l.offsetTop > 40 && !low_?.matches ? (H - l.offsetTop) / 2 : 0) - (chat ? H * (low_?.matches ? .13 : side ? .07 : .05) : 0); hud.style.setProperty('--libre', side ? x + 'px' : '100%');
    }
    function aside(dt) { if (maker || alcoba?.trying) { slid = 'otra'; return; } for (const i of [0, 1]) { slide[i] += (slideTo[i] - slide[i]) * min(1, dt * 9); if (abs(slideTo[i] - slide[i]) < .6) slide[i] = slideTo[i]; } const now = slide.join(); if (now === slid) return; slid = now; if (slide[0] || slide[1]) view.camera.setViewOffset?.(canvas.clientWidth, canvas.clientHeight, slide[0], slide[1], canvas.clientWidth, canvas.clientHeight); else view.camera.clearViewOffset?.(); }
    root.addEventListener('resize', () => { slid = ''; opened(); }, {signal});
    if (root.MutationObserver) { const eye = new root.MutationObserver(opened); eye.observe(hud, {subtree: true, attributes: true, attributeFilter: ['hidden']}); eye.observe(drawer, {attributes: true, attributeFilter: ['hidden', 'class']}); signal.addEventListener('abort', () => eye.disconnect(), {once: true}); }
    // Un botón puede abrir su hoja al bajar el dedo; al levantarlo, el toque ya cae sobre la hoja y escogería lo que quedó debajo. Ese toque no cuenta.
    let pressed = null; const leaf = e => e.target.closest?.('.m-panel,.m-pack') || null;
    doc.addEventListener('pointerdown', e => { pressed = leaf(e); }, {signal, capture: true});
    hud.addEventListener('click', e => { const on = leaf(e); if (on && e.detail && on !== pressed) { e.stopPropagation(); e.preventDefault(); } }, {signal, capture: true});
    canvas.addEventListener('pointerdown', () => { if (!drawer.hidden && /hero|time|juntos/.test(drawer.className)) drawer.hidden = true; });
    alcoba = root.FHMundoAlcoba.create({view, place, map, tag, ...((routeStore || arrivalStore) && {store:sceneStorage()}), el, say, hud, drawer, sky, rail: side, h: {sack: {worn: () => !!mochila?.sack.worn(), leave: v => mochila.sack.leave(v), near: () => mochila?.sack.near(), take: () => mochila.sack.take()}, THREE, veil, kit: spec => kit({spec}), light: (o, at, grey) => { o.gris.value = grey ? 1 : 0; if (grey) paint(o, .62); else tint(o, {pos: at, height: .6}); }, me: () => me, hero: () => hero, extras: () => mochila?.clothes || [], boon: () => boon(), tiempo: () => trato.tiempo, danger: () => trato.danger > .5, live: () => inCity(), swap: swapBody, card: () => card(), people: () => people, stand: (x, y, z) => (walkable ||= root.FHMundoRuta.map(place.space, me.who)).stand(x, y, z), sew: (p, spec) => dress(null, {...B.sheet(p)}, [...p.w.pos], p.w.yaw, () => {}, spec).then(n => { veil(n.b); return n; })}});
    function fishingDuel({end, at}) {
      const Engine = root.FHMundoPesca; if (!Engine || !drawer.hidden || !me || me.tool !== 'cana') return null;
      const key = 'lumen.pesca.maestria.' + encodeURIComponent(hero.name), saved = open_(key), mastery = saved?.actions && typeof saved.actions === 'object' ? {...saved.actions} : {}, level = D.levelOf(hero) || 1, prof = hero.prof ?? Math.min(6, 2 + Math.floor((level - 1) / 4)), player = {str: hero.str || 10, dex: hero.dex || 10, prof, level, fishingMastery: mastery};
      let fish = tag === 'odhar' && Math.random() < .22 ? 'lucio' : 'trucha_plateada';
      const fishing = worldSession?.catalogs.fishing;
      if (worldSession) {
        const sites = map.waterSites || [];
        const spot = sites.reduce((nearest, site) => !nearest ||
          hypot(site.x - at[0], site.z - at[2]) < hypot(nearest.x - at[0], nearest.z - at[2]) ? site : nearest, null);
        const water = worldSession.map.waterById.get(spot?.id);
        const explicit = (water?.fishIds || []).filter(id => Object.hasOwn(fishing.fish, id));
        const available = explicit.length ? explicit : Object.keys(fishing.fish).filter(id => fishing.fish[id].ecosystem === water?.type);
        if (!available.length) { say('En esta orilla no se encuentra pesca.', 'ya'); return null; }
        fish = available[floor(Math.random() * available.length)];
      }
      let state = Engine.startFishingDuel(player, fish, fishing ? {data: fishing} : undefined);
      let last = '', growth = [], finished = false, granted = false;
      const head = el('header'), x = el('button', '', 'Cerrar'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar pesca'); head.append(el('h2', '', 'Pez al anzuelo'), x);
      const readout = el('div', 'm-can'), actions = el('div', 'm-row'), help = el('p', 'm-help'), result = el('p', 'm-help');
      drawer.hidden = false; drawer.className = 'm-panel pesca'; drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-modal', 'true'); drawer.setAttribute('aria-label', 'Duelo de pesca');
      const playerNow = () => ({...player, fishingMastery: mastery});
      function finish() { if (finished) return; finished = true; drawer.hidden = true; end?.(); }
      function reward() {
        if (granted || state.phase !== 'CAUGHT') return; granted = true;
        if (market) { market.bag.pescado = (market.bag.pescado || 0) + 1; }
        const learned = [...new Set(state.successfulActions || [])]; for (const id of learned) if ((mastery[id] || 0) < prof) { mastery[id] = Math.min(prof, (mastery[id] || 0) + 1); growth.push(Engine.ACTIONS[id].name); }
        try { sceneStorage().setItem(key, JSON.stringify({actions: mastery})); } catch {}
        if (market) stow();
      }
      function close() {
        if (state.phase === 'PLAYER_TURN') { state = Engine.abandonFishingDuel(state); last = 'Cortas la línea y el pez escapa.'; render(); return; }
        finish();
      }
      x.onclick = close;
      function render() {
        reward();
        readout.replaceChildren(el('p', '', state.currentTelegraphText || ''));
        readout.append(el('p', '', `Estamina del pez: ${Math.max(0, state.fishStamina)}/${state.fishMaxStamina} · Tensión del sedal: ${Math.max(0, state.lineTension)}/${state.maxLineTension}`));
        if (state.phase === 'CAUGHT') readout.append(el('p', '', `Capturas el ${state.fishName}.${growth.length ? ` Maestría +1: ${growth.join(', ')}.` : ''}`));
        if (state.phase === 'ESCAPED') readout.append(el('p', '', 'El pez escapa.'));
        help.textContent = state.phase === 'PLAYER_TURN' ? 'Elige una maniobra.' : 'El duelo terminó.'; result.textContent = last;
        actions.replaceChildren();
        for (const [id, action] of Object.entries(Engine.ACTIONS)) {
          const b = el('button', '', `${action.name} (+${Engine.getEffectiveActionBonus(playerNow(), id)})`); b.type = 'button'; b.disabled = state.phase !== 'PLAYER_TURN';
          b.onclick = () => { const turn = Engine.rollFishingAction(state, playerNow(), id, {roll}); state = turn.state; const r = turn.result; if (r) { const edge = r.edge > 0 ? 'Ventaja' : r.edge < 0 ? 'Desventaja' : 'Normal'; last = `${action.name} (${edge}): ${r.total} (${r.natural}${sign(r.modifier + r.mastery)}) contra CD ${r.dc}. ${r.success ? 'Éxito.' : 'Fallo.'} ${r.effect}`; } sky.action(); render(); };
          actions.append(b);
        }
        if (state.phase !== 'PLAYER_TURN') { const done = el('button', 'main', 'Cerrar'); done.type = 'button'; done.onclick = finish; actions.append(done); }
      }
      drawer.replaceChildren(head, readout, help, actions, result); render(); x.focus({preventScroll: true}); return {close};
    }
    const fishingMasteries = () => { try { return open_('lumen.pesca.maestria.' + encodeURIComponent(hero.name))?.actions || {}; } catch { return {}; } };
    labor = root.FHMundoFaena.labor({view, place, say, el, hud, more: extras, drawer: drawer, market, stow, sky, fx, h: {track: () => !!alcoba?.fx()?.track, hogar: () => hogar, me: () => me, sheet: () => sheet, hero: () => hero, roll, trato: () => trato, turnTo: p => turnTo(p), aim: (...a) => aim(...a), land: () => land(), fishing: fishingDuel}});
    // La tirada de trato con alguien: el traje ayuda la primera vez con cada persona.
    const sway = (p, skill) => { const a = roll(), say_ = alcoba?.fx()?.say; if (!say_) return a; const KEY = 'lumen.trajes', me_ = hero.name + '|' + say_; let all = {}; try { all = JSON.parse(root.localStorage.getItem(KEY)) || {}; } catch { /* */ } const used = (all[me_] || []).includes(p.id), k = root.FHMundoConjuntos.sway(say_, skill, p, used); if (!k) return a; if (k > 0) { all[me_] = [...(all[me_] || []).slice(-299), p.id]; try { root.localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* */ } } const b = roll(); say(`Tu armadura ${k > 0 ? 'impresiona' : 'incomoda'}: ${k > 0 ? 'ventaja' : 'desventaja'} (${a} y ${b}).`, k > 0 ? 'good' : 'bad'); return k > 0 ? max(a, b) : min(a, b); };
    trato = root.FHMundoTrato.create({...((routeStore || arrivalStore) && {store:sceneStorage()}), denuncia: p => ley?.denuncia(p), recepcion: p => posadas?.recepcion(p), doc, hud, el, say, sobre, tell: (id, who, text) => party?.say(id ? [id, who, text] : null), people, folk: todos, map, place, sky, market, N, S: T, drawer, tag, me: () => me, sheet: () => sheet, hero: () => ({name: hero.name, classId: hero.classId, wis: hero.wis, fem: hero.fem ?? !!READY.find(h => h.name === hero.name)?.fem}), state: () => ({wet: sueno.soaked > .3 || me.wet > .3, tired: !!sueno.sleepy, armed: !!me.armed}), bare: () => bare(), focus: () => focus(), roll: () => roll(), sway: (p, skill) => sway(p, skill), turnTo: p => turnTo(p), trade: (p, r) => trade(p, r), closet: (p, go) => go ? tienda?.counter(p.shop) : !!tienda?.wears(p.shop), jobs: () => jobs, bienes: () => bienes, peril: () => combate?.on, hogar}); if (!routeContext && (market || hogar)) tienda = root.FHMundoTienda.create({THREE, view, place, market, hogar, people, folk: todos, el, hud, drawer, say, stow, h: {medida: () => medida, doblez, cloth, wardrobe: (rack, good) => mochila.counter(rack, good), place: tag, stand: (id, at, yaw) => { const s = alcoba.heap(kit({profile: {seed: 'arnes', again: 0, name: 'arnes', classId: 'fighter', speciesId: 'human', subraceId: '', body: 'masc', weaponId: null, shield: false, ...Ar.full({armorId: 'none'}, id)}}), at, yaw, 'soporte'); return {step: () => { if (s.pile) { s.pile.group.visible = true; tint(s.pile, {pos: at, height: 1.6}); } }, drop: () => alcoba.drop(s)}; }, me: () => me, trato: () => trato, bare: () => bare() && !focus(), minutes: () => sky.game.clock.minutes % 1440, stamp: () => sky.view.minute || 0, action: () => sky.action(), reach: (at, o) => reach(at, o), turnTo: p => turnTo(p), lodge: (p, good) => lodge(p, good), law: () => ley, cam: view.cam, room: (g, n) => mochila ? mochila.room(g, n) : n}});
    if (!aparte && market && place.houses.some(h => h.rooms?.some(r => r.tier))) posadas = root.FHMundoTaberna.create({doc, el, say, I, hud, extras, tool, place, market, drawer, servicio, tag, stow, Vajilla: root.FHMundoVajilla, coins: root.FHMundoRutina.coins, store: arrivalStore || root.localStorage, people: () => todos, trato: () => trato, party: () => party, me: () => me, minute: () => sky.view.minute || sky.game.clock.minutes, busy: () => sueno.asleep || !!combate?.on || !!maker});
    // Dar monedas a otra persona: se apartan aquí y solo se suman allá, una vez.
    const banked = () => !(hexLocalLocked || aparte || arrivalStore && !committed), dadiva = market ? root.FHMundoMonedas.giving({store: root.localStorage, get: () => market.purse, set: v => { market.purse = v; stow(); }}) : null, vaca = dadiva && root.FHMundoMonedas.pot({store: root.localStorage, giving: dadiva, get: () => market.purse}), devolver = () => { if (!vaca || !banked()) return; for (let v; (v = vaca.step());) { mochila?.refresh(); say(`Devuelves ${T.coins(v.cp)} a ${v.name}.`, ''); } }, lazo = () => party && !party.dead ? {key: party.key, facts: party.facts, fact: (k, v) => party.fact(k, v), mates: () => party.players.filter(m => m.ficha).map(m => ({key: party.keyOf(m), name: nameOf(m)}))} : null;
    // Alguien que está cerca pide que pongas tu parte en el mostrador. Se contesta una vez; el dinero viaja como cualquier regalo.
    let pidiendo = false; const pedidos_ = new Set(), pedidos = () => {
      if (!party || party.dead || !dadiva || !banked() || !tienda || me?.mode !== 'ground' || !drawer.hidden || mochila?.open || combate?.on || sueno.asleep || trato?.talking) return;
      for (const m of party.players) { const a = allies.get(m.id), k = m.ficha && party.keyOf(m), v = k && party.facts.get('pide.' + k)?.v; if (!Array.isArray(v) || typeof v[0] !== 'string' || !Number.isSafeInteger(v[1]) || v[1] < 1 || typeof v[2] !== 'string' || pedidos_.has(k + v[0]) || !a?.w || a.gone || a.where !== tag || hypot(a.w.pos[0] - me.pos[0], a.w.pos[2] - me.pos[2]) > 8) continue;
        const who = nameOf(m), cp = v[1]; pedidos_.add(k + v[0]); return tienda.sheet(`${who} te pide ${T.coins(cp)}`, [el('p', 'm-words', `Para ${v[2]}. Traes ${T.coins(market.purse)}.`)], [...(market.purse > 0 ? [[`Poner ${T.coins(min(cp, market.purse))}`, () => { const n = min(cp, market.purse); if (n < 1 || !dadiva.give(lazo(), {key: k, name: who}, n, null, v[0])) return say('No se pudo. Intenta de nuevo.', 'ya'); drawer.hidden = true; say(`Pones ${T.coins(n)} para ${who}.`, 'good'); }]] : []), ['Ahora no', () => { drawer.hidden = true; }]]); }
    };
    const dadivas = () => { if (!dadiva || !banked()) return; devolver(); const v = dadiva.step(lazo()); if (v?.back) { mochila?.refresh(); say(`Recuperas ${T.coins(v.back)} que apartaste para ${v.to}.`, 'good'); } else if (v?.got) { vaca.got(v); mochila?.refresh(); say(v.tag === 'd' ? `${v.from} te devuelve ${T.coins(v.got)}: no se hizo la compra.` : v.tag ? `${v.from} pone ${T.coins(v.got)}.` : `${v.from} te da ${T.coins(v.got)}.`, 'good'); sky.action(); } else if (v?.done) { mochila?.refresh(); say(`${v.to} recibió ${T.coins(v.done)}.`, 'good'); } };
    // Una hoja corta: título, lo que haga falta y una sola decisión.
    const hoja = (title, nodes, acts = []) => { const head = el('header'), x = el('button', '', '✕'), row = el('div', 'm-row'), b0 = {}; x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => { drawer.hidden = true; }; head.append(el('h2', '', title), x); for (const [t, f] of acts) { const b = el('button', acts[0][1] === f ? 'main' : '', t); b.type = 'button'; b.onclick = f; row.append(b); } drawer.className = 'm-panel talk'; drawer.setAttribute('aria-label', title); drawer.replaceChildren(head, ...nodes, ...(acts.length ? [row] : [])); drawer.hidden = false; x.focus({preventScroll: true}); return {get open() { return !drawer.hidden && head.parentNode === drawer; }}; };
    medida = market && root.FHMundoMedida ? root.FHMundoMedida.create({store: (routeStore || arrivalStore) ? sceneStorage() : root.localStorage, tag}) : null;
    // El campamento se monta al aire libre; en cuevas, casillas y mapas de paso no.
    const campamento = !(hexContext || routeContext || aparte) && root.FHMundoCampamento ? root.FHMundoCampamento.crea({place, view, store: root.localStorage, clave: tag, party, quien: hero.name, origen: map.abierto?.origen}) : null;
    mochila = root.FHMundoMochila.create({THREE, view, place, doc, hud, el, say, I, C: root.FHMundoCosas, market, stow, tag, ...((routeStore || arrivalStore) && {store:sceneStorage()}), shared:!!red, h: {paused: () => pausedForAtlas, banked, sheet: hoja, shut: () => { drawer.hidden = true; }, busy: (own = false) => !drawer.hidden || !!trato?.talking || !!combate?.on || !!riding?.current || !own && sueno.asleep, asleep: () => sueno.asleep, people: () => people, die: () => luck(), hands: () => sheet.tools ?? sheet.D, passive: () => wits(hero).passive, fine: p => !!p.mind && !p.mind.asleep && p.mind.want !== 'huye' && p.w.mode !== 'swim' && !p.gone && !combate.holds(p) && !combate.limp(p) && trato?.talking !== p, sees: p => { const d = hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2]); return d < 2 || d < 20 && ((p.w.pos[0] - me.pos[0]) * sin(me.yaw) + (p.w.pos[2] - me.pos[2]) * cos(me.yaw)) / d > .1 && M.cover(place.space, [me.pos[0], me.pos[1] + me.height * .9, me.pos[2]], p.w.pos, M.stature(p.w)) < .75; }, watched: () => people.some(p => p.watch && p.w && !p.mind?.asleep && hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2]) < 9), room: () => party && !party.dead && party.bag && banked() ? {key: party.key, mates: party.players.filter(m => m.ficha).map(m => ({key: party.keyOf(m), name: nameOf(m), bag: m.bag})), put: v => party.bag(v)} : null, mateAt: k => { const m = party?.players.find(q => party.keyOf(q) === k), a = m && allies.get(m.id); return m ? {name: nameOf(m), here: !!a?.w && !a.gone && a.where === tag, pos: a?.w?.pos || null, yaw: a?.w?.yaw || 0, prone: a?.w?.prone || 0, height: a?.b?.height || 1.75} : null; }, beside: (far = 2.5) => dadiva && party && me?.mode === 'ground' ? party.players.filter(m => { const a = allies.get(m.id); return a?.w && !a.gone && a.where === tag && m.ficha && hypot(a.w.pos[0] - me.pos[0], a.w.pos[2] - me.pos[2]) < far; }).map(m => ({key: party.keyOf(m), name: nameOf(m)})) : [], hand: (p, n, take) => dadiva.give(lazo(), p, n, take), owed: () => dadiva?.waiting || [], recall: id => dadiva.recall(id), asked: () => vaca?.name ?? null, doblez, cloth, signal, me: () => me, hero: () => hero, body: () => body, sturdy: () => RZ.gifts(hero).sturdy || !!alcoba.fx()?.big, bono: () => alcoba.fx(), speed: () => hero.speed || 30, away: () => alcoba.gear?.away || {}, armorName: () => alcoba.gear?.title || 'Armadura', swap: () => swap(), lamp: () => mine.on, light: () => light(), sleep: () => rest(true), danger: () => trato.danger > .5 || !!combate?.on, aide, helper, tailor, size: () => RZ.size(hero), medida: () => medida, lend: on => { if (me) { if (on) me.vest = root.FHMundoVestir.begin('ayuda'); else root.FHMundoVestir.stop(me.vest); } }, cut: () => alcoba.cut, hurry: () => alcoba.hurry, settled: () => alcoba.rest(), flourish: (p, off) => alcoba.flourish(p, off), redress: async (part, off) => { await alcoba.redress(part, off); party?.wear(shown_()); }, look: () => alcoba.dressed(), tryOn, rearm, helmet, tryArmor, heap: (id, at, yaw) => { const s = alcoba.heap(suitOf(id).then(o => o.d), at, yaw); return {at, step: () => { if (s.pile) { s.pile.group.visible = true; tint(s.pile, {pos: at, height: .6}); } }, dispose: () => alcoba.drop(s)}; }, temp: () => clima ? {t: sky.view.temp, inside: !!roomAt(me.pos)} : null, shield: () => shield_(), sling: up => sling_(up), arm: id => id ? kit({profile: {seed: 'armero', again: 0, name: 'armero', classId: 'fighter', speciesId: 'human', armorId: 'none', weaponId: id}}).then(D => root.FHMundoPrenda.build(THREE, D, {where: 'vitrina', parts: ['armas']})) : alcoba.weapon(), buckler: () => alcoba.loose(), strap: () => alcoba.loose().then(o => { veil(o, body.gris); return o; }), ask: (cp, name, goods) => { if (!party || party.dead) return 0; if (vaca?.name === goods && vaca.held) return vaca.held; const id = Date.now().toString(36); vaca?.close(); vaca?.ask(id, goods); devolver(); pidiendo = true; party.fact('pide.' + party.key, [id, cp, String(name).slice(0, 24)]); return 0; }, unask: (done = false) => { vaca?.close(done === true); devolver(); if (!pidiendo) return; pidiendo = false; if (party && !party.dead) party.fact('pide.' + party.key, null); }, asleep: () => sueno.asleep, action: () => sky.action(), blocked: () => hexLocalLocked || !!routeContext || !!maker || sueno.asleep || alcoba.busy || hud.classList.contains('busy'), still: () => { drawer.hidden = true; keys.clear(); touch.x = touch.z = 0; press.act = false; }}}); signal.addEventListener('abort', () => { if (!aparte && !hexLocalLocked) trato.keep(); mochila.dispose(); });
    const RESIST = {cold: 'frío', fire: 'fuego', necrotic: 'necrótico', radiant: 'radiante', poison: 'veneno', acid: 'ácido', lightning: 'relámpago', thunder: 'trueno'};
    lanzar = root.FHMundoLanzar.create({THREE: root.THREE, view, place, doc, el, hud, drawer, say, I, fx, h: {me: () => me, body: () => body, hero: () => hero, life, die, effect, icon: toneIcon, tone: e => E.TONES[e.tone].main, people: () => people.filter(p => p.w && !p.gone && p.known !== false), label: p => trato.label(p), fighting: () => !!combate?.on, minute: () => sky.view.minute || 0, noise: e => { noise(e); if (!combate.on && e.what === 'golpe' && e.r >= 18) alarma.scare(e.at, e.r * .6); }, forced: d => { if (!d.privateHome || !ley) return; const w = ley.eyes()[0]; if (w) ley.caught(w, 100); }, picked: (s, e) => { chosen_ = s.id; try { (arrivalStore || root.localStorage).setItem(KEEP, s.id); } catch {} named({tone: e.tone, name: s.name || e.name}); }, still: () => { trato.close(); keys.clear(); touch.x = touch.z = 0; press.act = false; }, ready: f => ready_(f, true), throw: conjure, attack: aggression, spent: () => { preserve(); combate.vital(); }, vital: () => { combate.vital(); preserve(); }, hurtOne: p => !!p.down, mend: (p, n) => { combate.revive(p); say(`${trato.label(p)} vuelve en sí.`, 'good'); }}});
// El resguardo de la armadura: una vez, y vuelve al descansar. Se guarda por nombre.
    const pendon = {KEY: 'lumen.estandarte', read() { try { return JSON.parse(root.localStorage.getItem(this.KEY)) || {}; } catch { return {}; } }, set(v) { try { const all = this.read(); if (v) all[hero.name] = 1; else delete all[hero.name]; root.localStorage.setItem(this.KEY, JSON.stringify(all)); } catch { /* sin almacén dura la pelea */ } }, ready() { return !!alcoba.fx()?.banner && !this.read()[hero.name]; }}; noche_ = () => pendon.set(false);
    const guardia = {KEY: 'lumen.resguardo', read() { try { return JSON.parse(root.localStorage.getItem(this.KEY)) || {}; } catch { return {}; } }, set(v) { try { const all = this.read(); if (v) all[hero.name] = 1; else delete all[hero.name]; root.localStorage.setItem(this.KEY, JSON.stringify(all)); } catch { /* sin almacén dura la pelea */ } }, ready() { const g = alcoba.fx()?.guard; return g && !this.read()[hero.name] ? g : null; }, use() { this.set(true); }, rest() { if (this.read()[hero.name]) this.set(false); }}; rested_ = () => guardia.rest();
combate = root.FHMundoCombate.create({THREE, view, place, map, people, folk: todos, fx, doc, el, hud, say, market, estado, life, h: {...(mochila && {robbed: () => mochila.robbed(), hidden: () => mochila.pack.hidden()}), banner: () => pendon.ready(), rallied: () => pendon.set(true), firm: () => !!alcoba.fx()?.firm, guard: () => guardia.ready(), guarded: () => guardia.use(), asalto: () => ley?.asalto(), brawlStart: v => alarma?.start(v), brawlOver: o => alarma?.over(o), died: p => alarma?.died(p), paused: () => lanzar?.asking, net: bond(), card: top, face, sobre, hold: (p, t) => trato?.hold(p, t), ac: () => alcoba.ac(), ammo: () => mochila?.ammo() || null, shot: g => mochila.spend(g), gather: (g, n) => n > 0 ? mochila.gather(g, n) : 0, boon: () => boon(), shield: () => shield_(), sling: up => sling_(up), spells: SHOWN, icon: toneIcon, tone: s => E.TONES[s.tone].main, me: () => me, body: () => body, hero: () => hero, passive: () => wits(hero).passive, sheet: () => sheet, roll: luck, die: s => s === 20 ? luck() : die(s), launch, turnTo: p => turnTo(p), bare: () => bare() && !focus(), furtive, stow, keep, label: p => trato.label(p), minute: () => sky.view.minute || 0, tell: (t, who) => trato.rumor?.tell(t, who), veil: k => { blackout = k; }, dawn: () => sky.until(450), pass: n => sky.wait(n), note: t => trato.note(t), fame: () => (jobs?.done || 0) + 3 * estado.events.filter(e => /\.(gana|escapa)$/.test(e.what)).length, escape: () => sheet.acrobatics > sheet.athletics ? {name: 'Acrobacias', mod: sheet.acrobatics} : {name: 'Atletismo', mod: sheet.athletics}, rested: () => sueno.reset(), rushing: () => sky.rushing, risen: () => { sueno.reset(); },
      ac: () => alcoba.ac(), naked: () => hero.armorId === 'none' || !!alcoba.gear?.away.peto, unarmed: () => !me.armed, weapon: () => !!me.armed, resist: () => RZ.gifts(hero).resist.map(k => RESIST[k]).filter(Boolean), quiet: () => { trato.close(); drawer.hidden = true; trato.tiempo.stop(); press.crouch = false; }, still: () => { keys.clear(); touch.x = touch.z = 0; press.act = false; }}});
    alarma = root.FHMundoAlarma.create({people, place, map, h: {me: () => me, label: p => trato.label(p), voice: (p, t, k) => trato.voice(p, t, k), law: () => ley, sees: p => N.sees(p, me.pos, {speed: 2}).look && M.cover(place.space, N.eye(p), me.pos, M.stature(me), null, me.shift()) < .75,
      inFight: p => !!combate.duel?.units.some(u => u.p === p), fighting: () => combate.on, join: p => combate.join(p), fight: g => combate.brawl([g], {hold: true}), surrender: () => combate.surrender(), revive: p => combate.revive(p), face: g => turnTo(g.w.pos), ask: (t, w, l) => lanzar.ask(t, w, l), busy: () => lanzar.asking || !!ley?.asking || !drawer.hidden || combate.talking || combate.dark, arrest: g => { if (me.drawn) me.sheathe(); press.act = false; ley?.arrest(g, {given: true}); }, fine: () => ley?.wanted || 0, jail: () => ley?.jail()}});
    root.addEventListener('pagehide', keep, {signal}); doc.addEventListener('visibilitychange', () => { if (doc.hidden) keep(); }, {signal});
    // Trabajo pagado: encargos y medio jornal.
    const economyRules = root.FHMundoEconomia;
    function urgentOrders() {
      const reserves = market?.economy?.stock;
      const keeper = people.find(p => p.shop === 'almacen');
      if (!reserves || !keeper) return [];
      if (worldSession) return worldSession.orders(worldNodeId).filter(order => order.urgent || jobs?.accepted(order.id))
        .map(order => ({id: order.id, who: keeper.id, good: order.good, n: order.quantity, pays: order.reward, ask: order.description}));
      return Object.entries(economyRules.supplies).flatMap(([category, good]) => {
        const id = 'urgente.' + category;
        if (reserves[category] >= 30 && !jobs?.accepted(id)) return [];
        return [{id, who: keeper.id, good, n: 3, pays: Math.max(6, T.GOODS[good].cost * 3),
          ask: `Tenemos escasez de ${economyRules.names[category].toLowerCase()}. Pago extra si consigues provisiones.`}];
      });
    }
    let shift = null; const jobs = market && (map.jobs || market.economy) ? root.FHMundoEncargos.create({jobs: map.jobs, saved: estado.jobs, market, h: {stow: () => { estado.jobs = jobs.save(); stow(); keep(); }, day: () => floor((sky.view.minute || 0) / 1440), urgent: urgentOrders, extra: id => combate.bounty(id), skill: k => ({ok: !!hero[k]}),
      work(minutes, done) { trato.close(); if (sky.tempo !== 'vivo') { sky.wait(minutes); return paid(done()); } if (trato.busy('faena', minutes)) shift = {task: trato.tiempo.task(), done, at: [...me.pos]}; }}}) : null;
    const paid = n => say(`Terminas el medio jornal: ${T.coins(n)}.`, 'good', {short: `Ganas ${T.coins(n)}`});
    function toil() { if (!shift) return; if (shift.task.left <= 1e-6) { const f = shift.done; shift = null; return paid(f()); } if (trato.tiempo.task() !== shift.task || hypot(me.pos[0] - shift.at[0], me.pos[2] - shift.at[2]) > 1) { if (trato.tiempo.task() === shift.task) trato.tiempo.stop(); shift = null; say('Dejas el jornal a medias: no te pagan.', 'bad', {short: 'Sin paga'}); } }
    const law = c => combate.gate(ley?.asking ? {...c, x: 0, z: 0, v: 0, act: false} : c);
    if (bienes) ley = root.FHMundoLey.create({view, place, map, people: todos, bienes, market, hogar, el, hud, drawer, say, h: {me: () => me, sheet: () => sheet, hands: () => sheet.tools ?? sheet.D, roll: luck, minute: () => sky.view.minute || 0, label: p => trato.label(p), voice: (p, t, k) => trato.voice(p, t, k), hold: (p, t) => trato.hold(p, t), tell: (t, who) => trato.rumor?.tell(t, who), note: t => trato.note(t), noise, stow, keep, reach: (at, o) => reach(at, o), pass: n => sky.pass(n), room: (g, n) => mochila ? mochila.room(g, n) : n, resist: g => { combate.brawl([g], {hold: true}); }, lost: p => combate.lost(p), busy: () => combate.on || combate.talking || combate.dark || !!alarma?.active,
      happen: (what, text, who) => estado.happen({what, where: map.name, minute: sky.view.minute || 0, who, text}), still: () => { trato.close(); drawer.hidden = true; keys.clear(); touch.x = touch.z = 0; press.act = false; }, jail: n => { const q = place.spots.puerta?.at || map.spawn; combate.faint('Cumples tu encierro y devuelves lo ajeno.', null, {at: q, yaw: 0, name: 'la puerta', wait: n, hp: life().max, short: 'Cumpliste tu encierro'}); }}});
    // El cartucho: toda la partida en un archivo, y de regreso.
    function download() { if (aparte || (arrivalStore && !committed)) return; keep(); const c = PT.pack(root.localStorage, {name: hero.name, place: map.name, when: `${sky.view.date}, ${sky.view.clock}`}), a = el('a'), url = root.URL.createObjectURL(new Blob([JSON.stringify(c)], {type: 'application/json'})); a.href = url; a.download = `lumen-${hero.name.toLowerCase().replace(/[^a-z0-9ñáéíóú]+/g, '-')}.lumen.json`; a.click(); root.setTimeout(() => root.URL.revokeObjectURL(url), 4000); say('Partida guardada en un archivo.', 'good', {short: 'Avance descargado'}); }
    let importingTaggedCartucho=false;
    async function importTaggedCartucho(c, saved, isolated){
      if(importingTaggedCartucho)return;importingTaggedCartucho=true;let handle;
      try{
        // Validate against the public atlas and replay the imported route before replacing any local saves.
        handle=await restoreTaggedWorld(saved,{clock:sky.game.clock,market:{purse:1500,bag:{}},signal:ends.signal,storage:isolated});
        const snap=handle.hexApi.hexSnapshot(),expected=saved.hexJourney;
        if(snap.revision!==expected.revision||handle.session.nodeId!==saved.nodeId||expected.progress&&(snap.progress?.routeId!==expected.progress.routeId||snap.progress?.status!==expected.progress.status||snap.position.x!==expected.position?.x||snap.position.z!==expected.position?.z))throw Error('Viaje de importación incompatible');
      }catch(error){if(alive&&root.FHMundo===api)say('No se pudo restaurar el viaje de Eirden. Tu partida no cambió.','bad',{short:'Cartucho de viaje inválido'});return;}
      finally{handle?.dispose();importingTaggedCartucho=false;}
      if(!alive||root.FHMundo!==api||ends.signal.aborted)return;
      if(!PT.load(root.localStorage,c.data))return say('No se pudo guardar el cartucho. Tu partida no cambió.','bad');
      // Do not invoke the legacy visit path: it removes WORLD_ACTIVE. The normal
      // tagged startup validates the same route again, and resumes its exact anchor.
      try{api.stop(false);}finally{root.location.reload();}
    }
    function upload() { if (importingTaggedCartucho || aparte || (arrivalStore && !committed)) return; const i = el('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { const f = i.files?.[0]; if (!f) return; const c = f.size > 3e6 ? {ok: false, why: 'El archivo es demasiado grande para ser una partida.'} : PT.read(await f.text()); if (!c.ok) return say(c.why, 'bad');
      const isolated=Object.freeze({getItem:k=>Object.hasOwn(c.data,k)?c.data[k]:null,setItem(){throw Error('cartucho de validación de solo lectura');},removeItem(){throw Error('cartucho de validación de solo lectura');}}),world=PT.worldRead(isolated);
      if(world&&Object.hasOwn(world,'hexJourney'))return await importTaggedCartucho(c,world,isolated);
      if(isolated.getItem(PT.WORLD_ACTIVE)==='eirden'&&!world)return say('Cartucho de Eirden inválido. Tu partida no cambió.','bad');
      root.FHMundo.stop(); if (!PT.load(root.localStorage, c.data)) { visit(mapOf(tag) ? tag : 'odhar'); return; } let to = null; try { to = root.localStorage.getItem(WHERE); } catch {} if (to?.startsWith('abierto-')) {
        const world = PT.worldRead(root.localStorage);
        if (world) try {
          return await visit(null, {session: await root.FHMundoMapaUI.openCampaign(world.mode, {restoreId: world.worldId,
            clock: () => sky.game.clock, traveler: () => ({purse: 1500, bag: {}})})});
        } catch (error) { console.error('[Lumen mundo abierto]', error); }
      }
      visit(mapOf(to) ? to : 'odhar'); }; i.click(); }
    const worldReady = () => !!me && me.mode === 'ground' && !riding.current && !combate?.on &&
      !worldSession?.busy && !sueno.asleep && !sky.view.moving && !labor?.busy && !(trato?.danger > .5);
    const roadHint = el('div','m-help');
    roadHint.style.cssText = 'position:absolute;top:12%;left:50%;transform:translateX(-50%);background:#161b20df;color:#fff2cd;padding:6px 12px;border-radius:8px;pointer-events:none;text-align:center';
    let walkingExit = null;
    function markRoad(exit) {
      walkingExit = exit;
      if (exit) {
        roadHint.textContent = 'Busca la salida a pie';
        hud.append(roadHint);
      }
      else roadHint.remove();
      drawer.hidden = true;
      keys.clear();
      touch.x = touch.z = 0;
    }
    function openAtlas(report = '') {
      if (hexLocalLocked || aparte) return;
      if (worldSession?.busy) return;
      keys.clear(); touch.x = touch.z = 0;
      root.FHMundoMapaUI.show(drawer, {
        walkingExits: map.routeExits || [], markRoad, walkingExit,
        session: worldSession, dm: manda, canTravel: !party || manda, alive: () => alive,
        ready: () => !hexLocalLocked && worldReady(), clock: () => ({...sky.game.clock}),
        traveler: () => ({purse: market?.purse ?? 1500, bag: {...market?.bag}}),
        sync: () => { stow(); keep(); },
        close: () => { if (!worldSession?.busy) drawer.hidden = true; },
        enter: (session, options = {}) => visit(null, {session, ...options}),
        hexTravel: manda && worldSession?.map.world?.meta?.id === 'eirden' ? () => {
          if (hexTrip || !canExitToRoute()) return false;
          hexAsked = true; drawer.hidden = true; offerHexTravel(); return true;
        } : null
      });
      if (report) say(report, 'good');
    }
    /* El mundo a pie tiene su carta: lo andado y los mapas que se traen. */
    let cartaAbierta = null, memoria = null, mudando = false;
    const Carta = map.abierto ? root.FHMundoCartaDatos : null, enMundo = () => [me.pos[0] + map.abierto.origen[0], me.pos[2] + map.abierto.origen[1]];
    const anota = () => { memoria ||= Carta.memoria(root.localStorage); memoria.pisa(...Carta.hex(...enMundo())); return memoria; };
    function abreCarta(inicio = null) {
      const A = root.FHMundoAbierto, datos = A?.datos(); if (!datos || cartaAbierta) return;
      drawer.hidden = true; keys.clear(); touch.x = touch.z = 0;
      const mem = inicio ? Carta.memoria(null) : anota(), mapas = inicio ? [{tipo: 'mapa_geologico'}, {tipo: 'mapa_locaciones'}] : A.mapas();
      cartaAbierta = root.FHMundoCarta.abre(doc, stage, {carta: datos, mem, inicio, estado: () => ({yo: enMundo(), rumbo: Math.PI - me.yaw, mapas}), cerrar: () => { cartaAbierta = null; api.suspendAtlasScene(false); }});
      if (cartaAbierta) api.suspendAtlasScene(true); else say('No traes ningún mapa.', 'ya');
    }
    // Quien todavía no ha escogido ciudad la escoge antes de echar a andar.
    function escogeInicio() {
      if (alive && map.abierto && !me) return root.setTimeout(escogeInicio, 100);
      const A = root.FHMundoAbierto; if (!map.abierto || aparte || !A?.datos() || root.localStorage.getItem(A.INICIO)) return;
      abreCarta({ciudades: A.ciudades(), elige: async id => { mudando = true; try { await A.empieza(id); } catch (e) { mudando = false; throw e; } cartaAbierta?.quita(); cartaAbierta = null; visit('mundo'); }});
    }
    function atlasButton() { const b = el('button', '', map.abierto ? 'Mapa' : 'Mapa mundial'); b.type = 'button'; b.onclick = () => map.abierto ? abreCarta() : openAtlas(); return b; }

    function panel(open) {
      if (hexContext) {
        if (open && combate?.on) return say('Termina la pelea para salir.', 'ya');
        drawer.hidden = !open; if (!open) return;
        drawer.className = 'm-panel hero'; drawer.setAttribute('aria-label', map.name);
        const v = sky.view, back = el('button', 'main', 'Volver al mapa'), stay = el('button', '', 'Seguir aquí'), row = el('div', 'm-row');
        back.type = stay.type = 'button'; back.onclick = () => hexContext.back(); stay.onclick = () => panel(false); row.append(stay, back); if (hexContext.leave) { const out = el('button', '', 'Salir de la cueva'); out.type = 'button'; out.onclick = () => { panel(false); hexContext.leave(); }; row.append(out); }
        drawer.replaceChildren(el('h2', '', map.name), ...(map.lugar ? [el('p', 'm-help', root.FHMundoHexLugares.KINDS[map.lugar.kind].label)] : []), el('p', 'm-help', `${v.name} · ${Math.round(v.temp)} °C · ${v.clock}`),
          el('p', 'm-help', 'Al volver, tu viaje y la hora siguen donde estaban. Lo que encuentres, gastes o te hieran se queda contigo.'), row);
        return;
      }
      if (routeContext) {
        drawer.hidden = !open;
        if (open) { drawer.className = 'm-panel hero'; const back = el('button','main','Cancelar tramo y volver'); back.type='button';
          back.onclick=()=>{ panel(false); cancelRoute().catch(error=>say(error.message,'bad')); }; drawer.replaceChildren(el('h2','',map.name),back); }
        return;
      }
      if(open&&riding.current)return disallowRide(); drawer.hidden = !open; drawer.className = 'm-panel hero'; if (!open) return; drawer.setAttribute('aria-label', 'Ficha de ' + hero.name); const draft = {wis: 10, int: 10, ...(READY.find(r => r.name === hero.name) || {}), ...hero}, head = el('header'), x = el('button', '', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => panel(false); head.append(el('h2', '', hero.name), x);
      const quick = el('div', 'm-row m-elige-uno'); for (const r of READY) { const b = el('button', '', `${r.name}, ${r.job.toLowerCase()}`); b.type = 'button'; b.setAttribute('aria-pressed', String(r.name === hero.name)); b.onclick = () => { panel(false); wear({...r}, true); }; quick.append(b); } for (const r of cast()) { const b = el('button', '', `${r.name}, ${String(r.job || '').toLowerCase()}`); b.type = 'button'; b.setAttribute('aria-pressed', String(r.name === hero.name)); b.onclick = () => { panel(false); wear({...r}, true); }; quick.append(b); } const own = el('div', 'm-row'), fresh = el('button', '', 'Crear otro personaje'); fresh.type = 'button'; fresh.onclick = () => { panel(false); create(); }; own.append(fresh); const rise = el('div', 'm-row'); if (root.FHMundoCreador.canLevel(hero) && !allowed()) rise.append(el('p', 'm-help', `Para subir a nivel ${nextLevel()}, pídele permiso al director.`)); else if (root.FHMundoCreador.canLevel(hero)) { const b = el('button', 'main', `Subir a nivel ${(hero.making.level || 1) + 1}`); b.type = 'button'; b.onclick = () => { panel(false); levelUp(); }; rise.append(b); } if (hero.making) { const b = el('button', '', `Cambiar a ${hero.name}`); b.type = 'button'; b.onclick = () => { panel(false); create(hero); }; own.append(b); } const robe = el('div', 'm-row'), robeBtn = el('button', '', 'Elegir su ropa'); robeBtn.type = 'button'; robeBtn.onclick = () => { panel(false); alcoba.dressing(); }; robe.append(robeBtn);
      const out = el('ul', 'm-can'), show = () => { const t = M.traits({...draft, height: body?.height || 1.75}), ft = v => Math.round(v / M.FT * 2) / 2; out.replaceChildren(...[['Salto de largo', `${ft(t.leap)} pies con carrera, ${ft(t.leapStill)} sin ella`], ['Salto de alto', `${ft(t.high)} pies con carrera, ${ft(t.highStill)} sin ella`], ['Alcanza un borde a', `${ft(t.reach + t.highStill)} pies, o ${ft(t.reach + t.high)} con carrera`], ['Trepa sin tirar', Object.values(M.GRIPS).filter(g => g.dc <= 10 + t.athletics).map(g => g.name.toLowerCase()).join(', ')], ['Escala por turno', [['escalera', M.GRIPS.escalera], ['hiedra', M.GRIPS.hiedra], ['roca', M.GRIPS.roca], ['muro', M.GRIPS.muro]].map(([n, g]) => `${n} ${M.inFeet(t.pace(g))} pies`).join(', ')], ['Sigilo', sign(t.stealth)], ['Vista', (w => `${Math.round(O.range(w.passive) / M.FT)} pies (Percepción pasiva ${w.passive}); a oscuras, ${w.darkvision ? Math.round(w.darkvision / M.FT) + ' pies en grises' : '2 pies'}`)(wits(draft))], ['Raza', (g => [g.name, ...g.live].join('. '))(RZ.gifts(draft))], ['Memoria', (w => `a una persona, ${O.say(O.span(w.int))}; un lugar, ${O.say(O.placeSpan(w.int))}`)(wits(draft))]].map(([a, b]) => { const li = el('li'); li.append(el('strong', '', a + ': '), b); return li; })); };
      const fields = el('div', 'm-fields'); for (const [k, name] of [['str', 'Fuerza'], ['dex', 'Destreza'], ['wis', 'Sabiduría'], ['int', 'Inteligencia']]) { const l = el('label', '', name), v = el('b', '', String(draft[k])), i = el('input'); i.type = 'range'; i.min = 4; i.max = 24; i.value = draft[k]; i.oninput = () => { draft[k] = Number(i.value); if (k === 'dex' || k === 'wis') draft.natural = RZ.fit(draft).natural; v.textContent = i.value; show(); }; l.append(v, i); fields.append(l); } for (const [k, name] of [['athletics', 'Competente en Atletismo'], ['stealth', 'Competente en Sigilo'], ['perception', 'Competente en Percepción']]) { const l = el('label', 'm-check'), i = el('input'); i.type = 'checkbox'; i.checked = !!draft[k]; i.onchange = () => { draft[k] = i.checked ? 1 : 0; draft.base = {...draft.base, [k]: draft[k]}; show(); }; l.append(i, name); fields.append(l); }
      const book = el('div', 'm-book'); for (const s of lanzar?.spells() || []) { const e = s.shape ? s : effect(s.id), b = el('button', 'm-spell'); b.type = 'button'; b.append(I.icon(doc, toneIcon(e)), el('small', '', s.name || e.name)); b.title = s.use; b.style.setProperty('--tono', E.TONES[e.tone].main); b.onclick = () => { panel(false); if (!combate.on) lanzar.choose(s.id); }; book.append(b); } if (!book.children.length) book.append(el('p', 'm-help', 'No sabes ningún conjuro.'));
      const zones = el('div', 'm-row'); map.signs.forEach(([name, x, z, to]) => { const b = el('button', '', name); b.type = 'button'; b.onclick = () => { travel(x, z, to); panel(false); }; zones.append(b); });
      const ok = el('button', 'main', 'Usar estos números'), see = el('button', '', points ? 'Ocultar apoyos' : 'Ver apoyos de manos y pies'); for (const b of [ok, see]) b.type = 'button'; ok.onclick = () => { hero = RZ.fit(draft); if (hero.making) keepCast(cast().map(r => r.name === hero.name ? hero : r)); write(hero); const t = M.traits({...hero, height: body.height, bound: place.bound, girth: body.girth}), old = me; me = M.walker(place.space, t, {at: old.pos, yaw: old.yaw, roll: luck, tell: told}); Object.assign(me, {armed: old.armed, drawn: old.drawn, draw: old.draw}); sheet = t; card(); panel(false); }; see.onclick = () => { points = !points; panel(false); };
      show();
      const mod = v => sign(floor((v - 10) / 2)), blocks = el('div', 'm-stats'), hoja = el('div', 'm-papel'); for (const [k, name] of [['str', 'Fuerza'], ['dex', 'Destreza'], ['con', 'Constitución'], ['int', 'Inteligencia'], ['wis', 'Sabiduría'], ['cha', 'Carisma']]) { const b = el('div'); b.append(el('small', '', name), el('strong', '', mod(hero[k] ?? 10)), el('span', '', String(hero[k] ?? 10))); blocks.append(b); }
      const facts = el('div', 'm-facts'), fact = (id, name, v) => { const n = el('span'); n.title = name; n.setAttribute('aria-label', `${name}: ${v}`); n.append(I.icon(doc, id), el('small', '', name), el('b', '', String(v))); facts.append(n); }; fact('escudo', 'Armadura', alcoba.ac()); fact('pared', 'Atletismo', sign(sheet.athletics)); fact('oculto', 'Sigilo', sign(sheet.stealth)); fact('ojo', 'Percepción', wits(hero).passive); const FM = root.FHMundoPesca, level = D.levelOf(hero) || 1, fishBonus = {prof: hero.prof ?? Math.min(6, 2 + Math.floor((level - 1) / 4)), level, fishingMastery: fishingMasteries()}, fishing = el('details', 'm-fold'); fishing.append(el('summary', '', 'Maestría de pesca'), el('p', 'm-help', Object.entries(FM.ACTIONS).map(([id, a]) => `${a.name} +${FM.getEffectiveActionBonus(fishBonus, id)}`).join(' · '))); hoja.append(sobre.still(life()), blocks, facts, fishing); own.prepend(...robe.childNodes);
      const fold = (name, ...nodes) => { const d = el('details', 'm-fold'); d.append(el('summary', '', name), ...nodes); return d; }, okRow = el('div', 'm-row'); okRow.append(ok); robeBtn.prepend(I.icon(doc, 'ropa'));
      const history = () => { const l = el('ol', 'm-log'); for (const e of [...log].reverse().slice(0, 40)) { const li = el('li', e.tone); li.append(el('small', '', e.hour), e.text); l.append(li); } return log.length ? l : el('p', 'm-help', 'Aquí queda lo que vaya pasando.'); };
      const list = (name, rows) => rows.length ? [el('h3', '', name), ((o = el('ol', 'm-log')) => { for (const [a, b] of rows) { const li = el('li'); li.append(el('small', '', a), b); o.append(li); } return o; })()] : [];
      const due = () => [...(jobs?.list(id => trato.label(people.find(p => p.id === id) || {name: id})) || []), ...(estado.debt ? [{where: 'Deuda', text: `Rescate: ${T.coins(estado.debt)}.`}] : [])].map(v => [v.where, v.text]);
      // «Dirigir» solo le sale a quien dirige, a quien juega por su cuenta y al banco de pruebas.
      const lead = () => [...(mesa?.dirige && envio ? [fold(`Personajes de la campaña${envio.asks.length ? ` (${envio.asks.length} esperando)` : ''}`, arrivals()), fold('Subir de nivel', levels())] : []), ((r, b) => (r.append(b), r))(el('div', 'm-row'), atlasButton()), ...(map.city ? [dmBox()] : []), ...(Aldea ? [fold('Levantar una villa', hamlet())] : []), ...(map.abierto ? [] : [fold('Llevar a tu personaje a una zona', zones)]), fold('Cambiar sus números', fields, okRow), ...(banco ? [el('h3', '', 'Banco de pruebas'), quick, see] : [])];
      const T_ = I.tabs(doc, [{id: 'ficha', name: 'Hoja', icon: 'escudo', nodes: () => [...(w_ => w_.childElementCount ? [w_] : [])(waiting()), ...(rise.childElementCount ? [rise] : []), hoja, own, fold('Lo que puede hacer', out)]}, {id: 'rasgos', name: 'Rasgos', icon: 'ojo', nodes: () => root.FHMundoHoja.nodes({el, h: hero, life: life(), open: unfolded})}, {id: 'magia', name: 'Conjuros', icon: 'foco', nodes: () => [book]}, {id: 'diario', name: 'Diario', icon: 'libro', nodes: () => [...list('Encargos', due()), ...list('Lo que ha pasado', [...estado.events].reverse().slice(0, 12).map(e => [e.where, e.text])), el('h3', '', 'Hoy'), history()]}, ...(manda ? [{id: 'dirigir', name: 'Dirigir', icon: 'vela', nodes: lead}] : [])], page, id => { page = id; });
      drawer.replaceChildren(head, T_.bar, T_.box); x.focus({preventScroll: true});
    }
    // Comprar y vender. Regla de la casa: si le caes bien, 10 % menos; si te ve con el arma en la mano, 20 % más.
    // Panel de comercio y servicios del mostrador.
    function trade(p) {
      const shop = market.shops[p.shop];
      if (!shop) return;
      drawer.hidden = false;
      drawer.className = 'm-panel';
      const head = el('header'), x = el('button', '', '✕'), purse = el('p', 'm-help');
      const mineAt = el('div', 'm-goods'), services = el('div', 'm-goods'), word = el('p', 'm-help');
      drawer.setAttribute('aria-label', shop.name);
      word.setAttribute('role', 'status');
      x.type = 'button';
      x.setAttribute('aria-label', 'Cerrar');
      x.onclick = () => { drawer.hidden = true; };
      head.append(el('h2', '', shop.name), x);
      function row(name, detail, action, run, disabled = false) {
        const n = el('div'), t = el('span'), b = el('button', '', action);
        t.append(el('strong', '', name), el('small', '', detail));
        b.type = 'button';
        b.disabled = disabled;
        b.onclick = run;
        n.append(t, b);
        return n;
      }
      function show(message = '') {
        purse.textContent = `Traes ${T.coins(market.purse)}.`;
        word.textContent = message;
        const list = Object.keys(market.bag).filter(g => T.GOODS[g]);
        mineAt.replaceChildren(...list.map(g => row(
          `${T.GOODS[g].name}${market.bag[g] > 1 ? ' ×' + market.bag[g] : ''}`,
          `Te da ${T.coins(market.worth(g))}`, 'Vender', () => {
            if (me.tool === g && labor.toolSource() === 'propia' && market.bag[g] === 1) return show('Guarda la herramienta antes de venderla.');
            if (ley?.reconoce(p, g)) return trato.hold(p, 'Eso es mío. ¿De dónde lo sacaste?');
            const sale = market.sell(p.shop, g);
            if (sale.ok) { stow(); sky.action(); }
            show(sale.ok ? `Vendes ${T.GOODS[g].name.toLowerCase()} por ${T.coins(sale.cost)}.` : sale.why);
          }, market.worth(g) < 1 || p.shop === 'herreria' && !market.smithAllows(g)
        )));
        if (!list.length) mineAt.append(el('p', 'm-help', 'No traes nada para vender.'));
        services.replaceChildren();
        if (p.shop === 'almacen' && market.economy) {
          const stock = Object.entries(market.economy.stock).map(([k, n]) => `${economyRules.names[k]} ${n}%`);
          services.append(el('p', 'm-help', stock.join(' · ')));
          if (!red && market.economy.nextCaravanDay !== null) services.append(el('p', 'm-help', `Próxima caravana en ${Math.max(0, market.economy.nextCaravanDay - market.day)} días.`));
        }
        if (p.shop === 'herreria') {
          const tool = me.tool, source = labor.toolSource(), cost = market.repairCost(tool, source);
          services.append(cost ? row(T.GOODS[tool].name, `Reparación · ${T.coins(cost)}`, 'Reparar', () => {
            if (me.tool !== tool || labor.toolSource() !== source) return show('Primero toma la herramienta.');
            const repaired = market.repair(tool, source);
            if (repaired.ok) { stow(); sky.action(); }
            show(repaired.ok ? 'El herrero deja la herramienta lista para trabajar.' : repaired.why);
          }) : el('p', 'm-help', 'Trae un hacha, un pico o un martillo gastado para repararlo.'));
          if (me.tool && labor.toolSource() === 'propia') services.append(row(
            T.GOODS[me.tool].name, 'En la mano', 'Guardar', () => { if (!labor.busy) { labor.back(); show(); } }
          ));
          for (const g of Object.keys(economyRules.repairable)) {
            if (!market.bag[g] || me.tool === g && labor.toolSource() === 'propia') continue;
            services.append(row(T.GOODS[g].name, 'En tu bolsa', 'Tomar', () => {
              if (market.bag[g] && !labor.busy && !combate.on && me.mode === 'ground') { labor.take(g, null); show(); drawer.hidden = false; }
            }));
          }
        }
        const catalog = p.shop === 'herreria' ? Object.fromEntries((worldTrade?.catalog || Object.keys(economyRules.tools)).map(g => [g, true])) :
          p.shop === 'almacen' ? (worldTrade ? {acero: true, espada_larga: true} : economyRules.imports) : {};
        const day = floor((sky.view.minute || 0) / 1440);
        const k = bare() && !focus() ? 1.2 : p.deal?.day === day ? p.deal.k : 1;
        for (const g of Object.keys(catalog)) {
          const n = shop.stock[g] || 0;
          if (!n) continue;
          services.append(row(T.GOODS[g].name, `${n} disponibles · ${T.coins(market.price(g, k))}`, 'Comprar', () => {
            if (!(mochila?.room(g, 1) ?? 1)) return show('No te cabe. Acomoda tus cosas primero.');
            const sale = market.buy(p.shop, g, k);
            if (sale.ok) { stow(); sky.action(); }
            show(sale.ok ? `Compras ${T.GOODS[g].name.toLowerCase()} por ${T.coins(sale.cost)}.` : sale.why);
          }));
        }
      }
      show();
      drawer.replaceChildren(head, purse, services, el('h3', '', 'Lo que traes'), mineAt, word);
      x.focus({preventScroll: true});
    }
    // Pagó un cuarto: lo llevan arriba, a una cama libre.
    function lodge(p, good) { if (posadas?.renta(p, good)) return; const bed = place.seats.find(s => s.kind === 'acuesta' && s.house?.id === p.shop && !s.by && !s.hold), a = bed && alcoba.spots([bed.at[0], bed.y, bed.at[1]], {yaw: bed.yaw, bed: true}).mano; if (!a) { say('Duermes ocho horas en una cama de verdad.', 'good'); sueno.drop(); forcedNap = true; doze(480); return; } say('Te llevan a tu cuarto, arriba.', 'good'); trato.close(); me.put([...a.at], a.yaw); view.cam.ready = false; alcoba.ask(() => { if (me.mode === 'ground') me.sit(bed); }, {seat: bed}); }
    // Levantar una villa: se elige el clima y el tamaño, se ve el plano, y «Otra» la vuelve a tirar.
    function hamlet() {
      const box = el('div', 'm-villa'), pic = doc.createElementNS('http://www.w3.org/2000/svg', 'svg'), title = el('strong'), got = el('small'), less = el('small'), any = () => floor(Math.random() * Aldea.MOST), want = map.aldea ? {zone: map.zone, size: map.size, seed: any()} : {zone: 'nieve', size: 'chica', seed: any()}; pic.setAttribute('role', 'img');
      const pick = (key, list, name) => { const r = el('div', 'm-row'); r.setAttribute('role', 'group'); r.setAttribute('aria-label', name); for (const [k, v] of Object.entries(list)) { const b = el('button', '', v.name); b.type = 'button'; b.onclick = () => { want[key] = k; draw(); }; b.dataset.k = k; r.append(b); } r.show = () => { for (const b of r.children) b.setAttribute('aria-pressed', String(b.dataset.k === want[key])); }; return r; }, zone = pick('zone', Aldea.ZONES, 'Clima'), size = pick('size', Aldea.SIZES, 'Tamaño');
      const more = el('button', '', 'Otra'), go_ = el('button', 'main', 'Levantar'), act = el('div', 'm-row'); more.type = go_.type = 'button'; more.prepend(I.icon(doc, 'dado')); more.onclick = () => { want.seed = any(); draw(); }; go_.onclick = () => visit(Aldea.id(want.zone, want.size, want.seed), {journey: true}); act.append(more, go_);
      function draw() { const v = Aldea.create(want), k = Aldea.sketch(v); zone.show(); size.show(); pic.dataset.zona = want.zone; pic.setAttribute('viewBox', k.box.join(' ')); pic.setAttribute('aria-label', 'Plano de ' + v.name); pic.replaceChildren(...k.layers.map(l => { const p = doc.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', l.d); p.setAttribute('class', l.as); return p; })); title.textContent = v.name; got.textContent = 'Primero: ' + v.budget.got.slice(0, 4).join(', ').toLowerCase() + '.'; less.textContent = v.budget.left.length ? 'No alcanzó: ' + v.budget.left.slice(0, 3).join(', ').toLowerCase() + '.' : ''; }
      const word = el('p'); word.append(title, got, less); box.append(zone, size, pic, word, act); draw(); return box;
    }
    // Lo que solo ve quien dirige: nombres, planes, necesidades, y cuántos compañeros están ocupados para probar el tiempo.
    function dmBox() {
      const box = el('div'), l = el('label', 'm-check'), i = el('input'), more = el('div'); i.type = 'checkbox'; i.checked = trato.dm; l.append(i, 'Ver lo que no ven los jugadores: nombres, planes y rumores'); const fill = () => { more.replaceChildren(...(trato.dm ? [el('h3', '', 'Vecinos'), folk(), trato.dmView()] : [])); }; i.onchange = () => { trato.dm = i.checked; fill(); }; box.append(l, more); fill(); return box;
    }
    // Quién anda por aquí y qué está haciendo ahora mismo.
    function folk() { const l = el('div', 'm-goods'); for (const p of people) if (p.mind && p.day) { const n = el('div'), t = el('span'), b = el('button', '', 'Ir'); b.type = 'button'; b.setAttribute('aria-label', 'Ir con ' + p.name); t.append(el('strong', '', p.name), el('small', '', trato.state(p).split(' · ')[1])); b.onclick = () => { const q = p.w.rest ? p.w.rest.from : p.w.pos, m = p.mind.map; for (const r of [1.6, 1.1, 2.4, .8]) for (let i = 0; i < 12; i++) { const a = p.w.yaw + i * PI / 6, x = q[0] + sin(a) * r, z = q[2] + cos(a) * r, y = place.space.floorAt(x, z, q[1] + .6).y; if (abs(y - q[1]) < .5 && m.stand(x, y, z) === 1 && !place.space.ray([q[0], q[1] + 1.2, q[2]], [sin(a), 0, cos(a)], r)) { me.put([x, y, z], atan2(q[0] - x, q[2] - z)); view.cam.ready = false; view.cam.yaw = me.yaw + PI; panel(false); return; } } }; n.append(t, b); l.append(n); if (p.soul) l.append(nature(p)); } return l; }
    // Quién es de verdad: trasfondo, rasgos, ideal, vínculo y defecto. Solo lo ve el DM.
    function nature(p) { const d = el('details', 'm-fold m-soul'), u = el('ul', 'm-can'), b = el('button', '', 'Tirar otra vez'), r = el('div', 'm-row'), h = el('summary'); b.type = 'button'; const fill = () => { const s = root.FHDndSoul.sheet(p.soul); h.textContent = `${s.back}, ${s.age} años`; u.replaceChildren(...[['Rasgos', s.traits.join(' ')], ['Ideal', s.ideal], ['Vínculo', s.bond], ['Defecto', s.flaw]].map(([k, v]) => { const li = el('li'); li.append(el('strong', '', k + ': '), v); return li; })); }; fill(); b.onclick = () => { trato.reroll(p); fill(); }; r.append(b); d.append(h, u, r); return d; }
    // Tiempo y clima
    function almanac(open) {
      if (aparte) return panel(open);
      if(open&&riding.current)return disallowRide(); drawer.hidden = !open; drawer.className = 'm-panel time'; if (!open) return; drawer.setAttribute('aria-label', 'Tiempo y descanso'); const head = el('header'), x = el('button', '', '✕'), state = el('p', 'm-help'), can = el('ul', 'm-can'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => almanac(false); head.append(el('h2', '', sky.view.clock), x);
      const row = (list, on, act) => { const r = el('div', 'm-row'), all = list.map(([id, name]) => { const b = el('button', '', name); b.type = 'button'; b.onclick = () => { act(id); show(); }; r.append(b); return [id, b]; }); r.show = () => { if (on) for (const [id, b] of all) b.setAttribute('aria-pressed', String(on() === id)); }; return r; };
      const live = () => sky.tempo === 'vivo' && map.city, go = (n, what = 'espera') => { almanac(false); if (live()) trato.busy(what, n); else sky.wait(n); }, gap = n => { const d = ((n - sky.game.clock.minutes) % 1440 + 1440) % 1440; return d < 1 ? 1440 : d; }, pass = row([[10, '10 minutos'], [60, '1 hora'], [180, '3 horas']], null, n => go(n)), tile = (id, name, sub, f, off = false) => { const b = el('button', 'm-tile'); b.type = 'button'; b.disabled = off; b.append(I.icon(doc, id), el('strong', '', name), el('small', '', sub)); b.setAttribute('aria-label', name + (sub ? ', ' + sub : '')); b.onclick = f; return b; }, free = me.mode === 'ground' || me.mode === 'rest', camp = el('div', 'm-tiles'), short = () => { almanac(false); const sit = me.rest || me.rug(false); if (!sit) say('De pie descansas la mitad: te tomará dos horas.'); if (live()) go(sit ? 60 : 120, 'corto'); else sky.wait(sit ? 60 : 120); }, until = row([[SKY.RISE, 'Amanecer'], [SKY.NOON, 'Mediodía'], [SKY.SET - 25, 'Atardecer'], [SKY.SET + 90, 'Noche']], null, n => { if (live()) go(gap(n)); else { sky.until(n); almanac(false); } }), kinds = row(Object.entries(SKY.KINDS), () => sky.kind, k => { sky.kind = k; }), when = row([['primavera', 'Primavera'], ['verano', 'Verano'], ['otono', 'Otoño'], ['invierno', 'Invierno']], () => sky.view.season, k => sky.season(k)), pace = row([...(map.city ? [['vivo', 'Un día en 4 horas']] : []), ['dnd', 'Al andar y actuar'], ['corre', 'Un minuto por segundo']], () => sky.tempo, k => { sky.tempo = k; }), scale = row([[0, 'Pausa'], [.5, '×½'], [1, '×1'], [2, '×2'], [4, '×4']], () => trato.tiempo.scale, k => { trato.tiempo.scale = k; trato.keep(); }), pals = row([[0, 'Solo yo'], [1, 'Uno más'], [2, 'Dos más'], [3, 'Tres más']], () => trato.friends, n => trato.pals(n, min(n, trato.busyPals))), away = row([[0, 'Nadie'], [1, 'Uno'], [2, 'Dos'], [3, 'Tres']], () => trato.busyPals, n => trato.pals(max(n, trato.friends), n));
      camp.append(tile('fogata', 'Corto', '1 hora', short, !free), tile('cama', 'Dormir', '8 horas', () => { almanac(false); rest(true); }, !free), tile('comida', 'Comer', '30 min', () => go(30, 'come')), tile('silla', me.rest || me.lying ? 'Levantarse' : 'Sentarse', '', () => { almanac(false); if (me.lying) me.lie(false); else if (me.rest) press.act = true; else me.rug(false); root.setTimeout(() => { press.act = false; }, 90); }, !free));
      for (const [tipo, icono, nombre] of campamento ? [['fogata', 'fogata', 'Fogata'], ['carpa', 'cama', 'Campaña']] : []) { const puesta = campamento.tiene(tipo); camp.append(tile(icono, puesta ? 'Levantar' : 'Montar', nombre, () => { almanac(false); const no = puesta ? campamento.quita(tipo, me.pos) : campamento.pon(tipo, me.pos, me.yaw); say(no || `${nombre} ${puesta ? 'recogida' : 'montada'}.`, no ? 'bad' : 'good', {short: no || (puesta ? 'Recogido' : 'Montado')}); }, !free)); }
      function show() { sky.step(0); const v = sky.view; rules = sky.rules(); state.textContent = `${v.date}. ${v.name}, ${String(Math.round(v.temp)).replace('-', '−')} °C. ${v.moon.name}.`; can.replaceChildren(el('li', '', `${Abrigo.NAMES[clima.level]}. Vestido así estás bien ${(([a, b]) => `de ${String(Math.round(a)).replace('-', '−')} a ${Math.round(b)} °C`)(Abrigo.range(me.perks))}.`), ...rules.list.map(t => el('li', '', t)), el('li', '', `Llevas ${TT.span(sueno.awake)} despierto. ${Z.comfort(here()).ok ? 'Aquí podrías dormir.' : Z.comfort(here()).text}`)); for (const r of [kinds, when, pace, scale, pals, away]) r.show(); if (live()) { const q = trato.tiempo; q.rate(); const t = q.last; can.prepend(el('li', '', t.times === 0 ? t.why : `Un día dura ${Math.round(1440 / (t.rate * 60) * 10 / 60) / 10} horas reales${t.why ? ': ' + t.why.toLowerCase() : ''}`)); } }
      const H = t => el('h3', '', t), T_ = I.tabs(doc, [{id: 'descanso', name: 'Descanso', icon: 'fogata', nodes: () => [camp, can]}, {id: 'esperar', name: 'Esperar', icon: 'reloj', nodes: () => [pass, H('Hasta'), until]}, ...(manda ? [{id: 'clima', name: 'Clima', icon: 'nube', nodes: () => [kinds, H('Estación'), when]}, {id: 'ritmo', name: 'Ritmo', icon: 'ajustes', nodes: () => [H('El reloj avanza'), pace, ...(map.city ? [H('Qué tan aprisa'), scale] : []), ...(map.city && banco ? [H('Compañeros de prueba'), pals, H('Compañeros ocupados'), away] : [])]}] : [])], timePage, id => { timePage = id; });
      drawer.replaceChildren(head, state, T_.bar, T_.box); show(); x.focus({preventScroll: true});
    }
    function travel(x, z, to = [0, 0]) { if (routeContext) return; if(riding.current)return disallowRide(); red?.escortBreak(); escortWalk=null;escortMoving=0;escortFollow=false;escortSide=0; const y = atan2(to[0] - x, to[1] - z); me.put([x, place.space.floorAt(x, z).y, z], y); view.cam.ready = false; view.cam.yaw = me.yaw + PI; idle = 9; }
    // Confirmar el cambio de lugar antes de anunciarlo al cruzar un umbral.
    const locationBanner = el('div', 'm-location');
    locationBanner.setAttribute('role', 'status');
    hud.append(locationBanner);
    let currentLocation = null, nextLocation = null, locationSince = 0, locationCheck = 0;
    function announceLocation(now) {
      if (now < locationCheck) return;
      locationCheck = now + 100;
      const location = place.namedLocation(me.pos, currentLocation);
      if (location !== nextLocation) { nextLocation = location; locationSince = now; }
      if (location === currentLocation || now - locationSince < 350) return;
      currentLocation = location;
      const title = location?.title;
      if (!title) return;
      const caption = el('p', '', title);
      root.setTimeout(() => caption.remove(), 2700);
      locationBanner.replaceChildren(caption);
    }
    const marks = Array.from({length: 4}, () => { const n = el('i', 'm-mark'); n.hidden = true; hud.append(n); return n; }), alarm = people.map(() => sobre.eye());
    function pin(n, p, show, W, H) { const s = show && view.screen(p); n.hidden = !s || s[0] < .02 || s[0] > .98 || s[1] < .04 || s[1] > .92; if (!n.hidden) { const say_ = n.classList.contains('m-say'), half = say_ ? min(n.offsetWidth / 2 + 6, W / 2) : 0, y = s[1] * H; let x = clamp(s[0] * W, half, W - half); /* un letrero no se encima con el retrato: se recorre a su lado */ if (!say_ && y < top.offsetTop + top.offsetHeight + 14) x = max(x, top.offsetLeft + top.offsetWidth + n.offsetWidth / 2 + 12); n.style.transform = `translate(${x.toFixed(1)}px,${(s[1] * H).toFixed(1)}px) translate(-50%,-50%)`; return [s[0] * W, s[1] * H]; } return null; }

    place.space.bodies = () => [me, ...people.map(p => p.w), ...[...allies.values()].map(a => !a.gone && a.w)].filter(Boolean);
    let last = root.performance.now(), acc = 0, tick = 0; const STEP = 1 / 60;
    // El vaho: con frío se ve el aliento; al soplarse las manos sale más.
    /* Lo que siente el jugador: el cielo, el techo, las brasas, lo empapado y lo que trae puesto (fh-mundo-abrigo). */
    const clima = Abrigo.body(), roomAt = p => place.within(p[0], p[2], p[1] + .5), shown_ = () => { const on = mochila?.clothes || [], back = !!alcoba?.gear?.slung; return on.length || back ? {...hero, ...(on.length && {prendas: on}), ...(back && {atras: true})} : hero; };
    // El escudo. small: broquel, tan chico que se toma sin gastar la acción y cuelga del cinto.
    const shield_ = () => { const g = alcoba.gear; return g?.shield && g.armsOn ? {up: g.up, small: alcoba.base?.weapon?.shieldType === 'broquel'} : null; }, sling_ = async up => { const ok = await alcoba.sling(up); if (ok) party?.wear(shown_()); return ok; };
    function feel(dt) {
      const was = clima.level, n = clima.step(dt, sky.view, me.perks, {inside: !open(me.pos), fire: Calor.heat(fires(), me.pos, roomAt(me.pos)), water: me.wet > .35, speed: me.speed}); me.vigor = Abrigo.vigor(n); temple.set(n); if (Math.abs(n) === 3 && Math.abs(was) < 3 && root.performance.now() - warned > 9e4) { warned = root.performance.now(); say(n < 0 ? 'Te cala el frío: andas más lento. Abrígate, entra a un techo o acércate al fuego.' : 'Te sofoca el calor: andas más lento. Ropa ligera, sombra o agua.', 'bad', {short: Abrigo.NAMES[n]}); }
    } let warned = -1e9;
    // Quien trae frío y se queda quieto junto a un fuego se voltea hacia él y acerca las manos. numb: el frío que todavía trae en el cuerpo.
    function warmUp(w, dt, person) {
      const bite = w === me ? max(0, -clima.v) : w.weather === 'cold' ? max(.2, w.chill || 0) : 0; // hasta el que va bien abrigado agradece la lumbre
      w.numb = max(bite, (w.numb || 0) - dt * .02); const still = !combate.on && w.mode === 'ground' && !w.task && !w.armed?.busy && w.speed < .3 && w.numb > .10 && !(person && (person.wary > 0 || person.alert > 0 || person.target)), n = still ? Calor.near(hearths, w.pos, roomAt(w.pos), w.yaw) : null;
      w.hearth = n ? {turn: n.turn, low: n.h < .6 ? 1 : 0} : null; if (n && w.warming) { w.yaw += n.turn * min(1, dt * 3.5); if (person) person.turned = max(person.turned || 0, .3); }
    }
    // Las llamas y el humo de cerca. Solo se mueven los tres fuegos más próximos que se alcanzan a ver.
    let gust_ = 0; function burn(dt) {
      embers.step(dt); if ((gust_ += dt) < .075) return; gust_ = 0; const d = q => hypot(q.p[0] - me.pos[0], q.p[2] - me.pos[2]), sees = q => view.knows([q.p[0], q.p[1] + .4, q.p[2]], () => true) === 'color';
      for (const q of hearths.filter(q => q.flame && d(q) < 26).sort((a, b) => d(a) - d(b)).slice(0, 3)) if (sees(q)) { fx.flame([q.p[0], q.p[1] + q.h * .55, q.p[2]], q.flame); if (Math.random() < .05) fx.smoke([q.p[0], q.p[1] + q.h + q.flame, q.p[2]], 'fuego', 1, {wide: .08, push: .12, rise: .9, size: q.flame * .45, grow: 1.5, life: 1.9, alpha: .28}); }
      if (sky.view.temp < 12) for (const q of hearths.filter(q => q.vent && d(q) < 30).slice(0, 4)) if (Math.random() < .10) fx.smoke(q.vent, 'fuego', 1, {tone: [.80, .82, .86], wide: .10, push: .14, rise: 1.0, size: .34, grow: 1.8, life: 2.6, alpha: .34});
    }
    function breathe(b, w, l, dt) {
      const near = hypot(w.pos[0] - me.pos[0], w.pos[2] - me.pos[2]) < 9 && b.group.visible, blow = (w.puffs || 0) !== (b.puffs || 0); b.puffs = w.puffs || 0; b.air = (b.air ?? Math.random() * 3) - dt * (1 + min(2, w.speed) * .6); if (!near || w.under || !blow && b.air > 0) return; if (b.air <= 0) b.air = 3.2 + Math.random() * 1.6;
      const h = l.where('Head'), k = b.height / 1.75, f = [sin(w.yaw), cos(w.yaw)]; fx.smoke([h[0] + f[0] * .13 * k, h[1] + .03 * k, h[2] + f[1] * .13 * k], 'fuerza', blow ? 5 : 2, {tone: [.90, .94, 1], wide: .02, push: .10, rise: .16, size: blow ? .11 : .08, grow: .22, life: .9, alpha: .22});
    }
    function pose(b, w, l, at, dt, sh, person) {
      const climate = sky.view;
      w.weather = combate.on || !open(w.pos) ? null : climate.rain > .04 ? 'rain' : climate.temp >= 28 ? 'heat' : climate.temp <= 7 ? 'cold' : null; w.chill = w.weather === 'cold' ? Gesto.chill(climate, b.warm) : 0; if (w === me && !combate.on) { const v = clima.v; if (w.weather !== 'rain' || v < -.4) w.weather = v < -.1 ? 'cold' : v > .3 ? 'heat' : w.weather === 'rain' ? 'rain' : climate.temp <= 7 && w.weather ? 'cold' : null; w.chill = max(0, -v); } else if (w.chill) w.chill *= 1 - .75 * Calor.heat(hearths, w.pos); warmUp(w, dt, person);
      w.talking = person ? person.chat > 0 || !!trato?.rumor?.speakingPair?.includes(person) : !!trato?.talking && !drawer.hidden; if (w.weather === 'cold') breathe(b, w, l, dt); w.afraid = person?.wary > 0 && person.saw && !person.watch ? 1 : 0;
      if (w.bench?.rise) at[1] += w.bench.k * w.bench.rise;
      w.fight = !!b.once;
      const walking = w.mode === 'ground' || w.mode === 'door';
      const v = w.prone > 0 || w.slim > .3 ? 0 : walking
        ? w.speed * (w.crouch > .4 ? 1.25 : 1) : w.script?.v || w.rest?.v || 0;
      const pick = w.aloft && w.who.fly && b.has('Volar')
        ? {clip: 'Volar', rate: w.vel[1] > .5 ? 1.25 : w.vel[1] < -.4 ? .7 : 1}
        : A.choose({speed: v, armed: true});
      const free = w.armed && w.draw <= .5 ? FREE : '';
      // Si el clip sin arma llega tarde, mantener el mismo ciclo con el básico.
      if (!b.play(pick.clip + free) && !b.play(pick.clip)) {
        if (v <= .15 || (!b.play('Caminar' + free) && !b.play('Caminar'))) {
          if (!b.play('Reposo' + free)) b.play('Reposo');
        }
      }
      b.group.position.set(...at);
      b.group.rotation.y = w.yaw;
      l.set(w, at, w.yaw, dt);
      b.speak?.(person && trato?.speaking === person ? .34 + .25 * sin(last * .031) + .16 * sin(last * .049) : 0);
      b.step(dt, pick.rate * (w.backing && w.mode === 'door' ? -1 : 1));
      if (sh) {
        const f = place.space.floorAt(w.pos[0], w.pos[2], w.pos[1] + .3);
        if (!Number.isFinite(f?.y) || !f.n?.every(Number.isFinite)) { sh.visible = false; return; }
        const up = w.pos[1] - f.y;
        sh.visible = w.mode !== 'mounted' && up < 3 && b.group.visible;
        sh.position.set(w.pos[0], f.y + .03, w.pos[2]);
        sh.rotation.set(-PI / 2 + atan2(f.n[2], f.n[1]), 0, -atan2(f.n[0], f.n[1]));
        sh.scale.setScalar(max(.4, 1 - up * .25));
        sh.material.opacity = view.state.shadows ? .45 : 1;
      }
    }
    /* Los compañeros que juegan desde otro aparato (fh-mundo-juntos). Cada quien mueve al suyo; aquí solo se dibujan, con las mismas reglas de vista que todos. */
    function berth() { const [x, z] = [[0, 0], [1.2, .3], [-1.2, .3], [.6, 1.4], [-.6, 1.4], [1.8, 1.5], [-1.8, 1.5], [0, 2.5]][(party?.rank || 0) % 8]; return [map.spawn[0] + x, map.spawn[1] + z]; }
    const nameOf = m => party.label(m), apart = (x, z, but) => [...allies.values()].every(a => a === but || !a.w || a.gone || hypot(a.w.pos[0] - x, a.w.pos[2] - z) > .8);
    function unally(a) { if (a.hung) { view.scene.remove(a.hung); a.hung.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); } a.hung = a.lamp = null; if (a.shade) { view.scene.remove(a.shade); a.shade.geometry.dispose(); a.shade.material.dispose(); } a.back?.dispose(); a.back = null; a.b?.scabbard?.dispose(); a.b?.dispose(); if (a.key) shop.drop(a.key); Object.assign(a, {w: null, b: null, limbs: null, shade: null, key: null}); }
    function embodyAlly(a, m) {
      const id = m.mark, h = RZ.fit({str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, prof: 2, classId: 'fighter', speciesId: 'human', armorId: 'none', weaponId: null, ...m.ficha}); a.busy = true; a.mark = id;
      const on = Abrigo.tidy(m.ficha?.prendas), under = alcoba.under(h), turned = Ar.crossed(h) || !!Ar.tag(h); const back = !!m.ficha?.atras && !!h.shield; let loose = null; (on.length || back || turned ? figureOf(h).then(({d, spec: full}) => { loose = back ? d : null; const s = Abrigo.wear(full, on); return back ? {...s, weapon: {...s.weapon, shield: false}} : s; }) : Promise.resolve(null)).then(spec => dress(profileOf(h), h, a.w ? [...a.w.pos] : [...map.spawn.slice(0, 1), 0, map.spawn[1]], a.w?.yaw || 0, () => {}, spec, under)).then(made => {
        if (!alive || allies.get(m.id) !== a) { made.b.scabbard?.dispose(); made.b.dispose(); shop.drop(made.key); return; } const first = !a.b; if (!first) unally(a); Object.assign(a, made); a.shade = view.blob(); veil(a.b); if (loose) { a.back = root.FHMundoPrenda.build(THREE, loose, {where: 'espalda', parts: ['armas']}); veil(a.back, a.b.gris); root.FHMundoMochila.sling(THREE, a.b, a.back, {small: loose.spec.weapon.shieldType === 'broquel'}); } a.b.group.visible = a.shade.visible = false; if (first) say(`${nameOf(m)} está en la partida.`, 'good', {short: `Llegó ${nameOf(m)}`});
      }).catch(error => console.error('[Lumen juntos]', error)).finally(() => { a.busy = false; });
    }
    // El caballo que monta un compañero es el mismo de este mapa: se mueve con él y queda donde lo deje. Si dos montan el mismo, se lo queda quien entró primero.
    const SADDLE = {...root.FHMundoMontura.SEAT, scale: Trans.HORSE_RIG_SCALE};
    function saddle(a, s) {
      const r = s?.mode === 'mounted' && s.ride, h = r && place.animals?.[r.n] || null; if (a.horse && a.horse !== h) { a.horse.ridden = false; a.horse = null; } if (!h) return null;
      if (riding.current?.h === h) { if (party.before(a.m)) riding.stop(me); return null; } if (h.ridden && a.horse !== h) return null; a.horse = h; h.ridden = true; const y = place.space.floorAt(r.pos[0], r.pos[2], r.pos[1] + .5, q => !q.ghost && !h.solids?.includes(q)).y;
      if (hypot(h.x - r.pos[0], h.z - r.pos[2]) > .002 || abs(h.yaw - r.yaw) > .002 || abs(h.y - y) > .01) { place.space.drop(h.solids || []); Object.assign(h, {x: r.pos[0], y, z: r.pos[2], yaw: r.yaw}); h.solids = [root.FHMundoMontura.solid(h)]; place.space.add(h.solids); } return h;
    }
    function reined(a) { const rig = a.horse && a.known && a.w.mount?.blend > .6 && horses.active.get(a.horse.id); if (rig) Trans.reins(rig, [a.limbs.where('HandR'), a.limbs.where('HandL')], [a.limbs.where('FootR'), a.limbs.where('FootL')]); }
    /* Las puertas: mientras alguien mueve una, avisa dónde va la hoja; los demás la llevan ahí en cuanto no haya nadie en medio. Las que abren los vecinos no se avisan. */
    const touched = new Set(), DOOR = `p${tag}.`;
    function hinges(dt) {
      const held = me.mode === 'door' ? me.task?.door : null; if (held) touched.add(held); if (me.flung) touched.add(me.flung);
      if (tick % 3 === 0) for (const d of touched) { const k = DOOR + place.doors.indexOf(d), v = [Math.round(d.angle * 100), d.locked ? 1 : 0], old = party.facts.get(k); if (!old ? v[0] || held !== d : old.v[0] !== v[0] || old.v[1] !== v[1]) party.fact(k, v); if (d !== held && d !== me.flung && !d.spin && d.busy !== me) touched.delete(d); }
      campamento?.oye();
      for (const [k, f] of party.facts) {
        if (f.met || f.by === party.key || !k.startsWith(DOOR)) continue; const d = place.doors[+k.slice(DOOR.length)], v = f.v; if (!d || !Array.isArray(v) || !Number.isFinite(v[0]) || abs(v[0]) > 158) { f.met = true; continue; }
        if (touched.has(d) || d.busy || d.spin) continue; if (!v[1]) d.locked = false; d.cancelDeferred(); const to = v[0] / 100, gap = to - d.angle, step = clamp(gap * 12, -6, 6) * dt, by = [...allies.values()].find(a => a.w && party.keyOf(a.m) === f.by)?.w;
        if (abs(gap) < .012) { if (d.angle === to || d.turn(to, by)) { f.met = true; if (!to) { d.way = 0; d.locked = !!v[1]; } } } else d.turn(abs(step) > abs(gap) ? to : d.angle + step, by);
      }
    }
    // Lo que el combate necesita saber de los compañeros.
    function bond() {
      const FIGHT = `e${tag}.`;
      if (!party) return null; const heroOf = a => a.hero_ && a.heroMark === a.m.mark ? a.hero_ : (a.heroMark = a.m.mark, a.hero_ = RZ.fit({str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, prof: 2, classId: 'fighter', speciesId: 'human', armorId: 'none', weaponId: null, ...a.m.ficha}));
      return {tag, get key() { return party.key; }, get linked() { return party.linked; }, get dead() { return !!party.dead; }, mates: () => [...allies.values()].filter(a => a.m.ficha && party.mates.has(a.m.id)), by: key => [...allies.values()].find(a => party.keyOf(a.m) === key && party.mates.has(a.m.id)) || null, keyOf: a => party.keyOf(a.m), name: a => nameOf(a.m), state: a => party.status(a.m), gone: a => party.gone(a.m), before: a => party.before(a.m),
        banner: a => { const h = heroOf(a); return !!root.FHMundoEquipo.suit(h.armorId, h.piezas).fx.banner; },
        guard: a => { const h = heroOf(a); return root.FHMundoEquipo.suit(h.armorId, h.piezas).fx.guard || null; },
        sheet: a => { const h = heroOf(a); return D.hero(a.m.vital && !a.m.vital[3] ? {...h, weaponId: null} : h); }, resist: a => RZ.gifts(heroOf(a)).resist.map(k => RESIST[k]).filter(Boolean),
        post: s => party.war(s), wars: () => [...allies.values()].filter(a => a.m.war && a.where === tag && party.mates.has(a.m.id) && !party.gone(a.m)).map(a => a.m.war), talk: id => party.talk(id && FIGHT + id), talked: (id, sooner = false) => [...allies.values()].some(a => a.m.talk === FIGHT + id && party.status(a.m) === 'aqui' && (!sooner || party.before(a.m))), fact: (id, what) => party.fact(FIGHT + id, what)};
    }
    function news() { const FIGHT = `e${tag}.`, Ho = root.FHMundoHoja, ok = party.facts.get(Ho.factKey(hero.name)); if (ok && !ok.met) { ok.met = true; if (!manda && ok.by !== party.key && ok.v > (hero.making?.level || 1)) { Ho.permit(hero.name, ok.v); say(`El director te da permiso de subir a nivel ${ok.v}.`, 'good'); } } for (const [k, f] of party.facts) { if (f.met || !k.startsWith(FIGHT) || combate.on) continue; f.met = true; if (f.by !== party.key) combate.learn(k.slice(FIGHT.length), f.v, (a => a ? nameOf(a.m) : 'Alguien')([...allies.values()].find(a => party.keyOf(a.m) === f.by))); } }
    function together(dt, now) {
      if (!party) return; if (tick % 10 === 5) { dadivas(); pedidos(); } if (tick % 20 === 0) party.sky(sky.view.minute || 0, sky.kind); hinges(dt); envio?.tick(); if (tick % 10 === 0) { const L = life(); party.vital([L.hp, L.max, max(alcoba.ac(), hero.armorId === 'none' || alcoba.gear?.away.peto ? L.sheet.bare : 0), me.armed ? 1 : 0]); news(); } party.move(me, {tag, lamp: mine.on, horse: riding.current ? place.animals.indexOf(riding.current.h) : -1});
      for (const [id, a] of allies) if (!party.mates.has(id)) { allies.delete(id); saddle(a, null); if (a.b) say(`${nameOf(a.m)} salió de la partida.`, '', {short: `Salió ${nameOf(a.m)}`}); unally(a); }
      for (const m of party.mates.values()) {
        let a = allies.get(m.id); if (!a) allies.set(m.id, a = {m, id: 'junto.' + m.id, seed8: allies.size % 8, w: null, b: null, busy: false}); if (m.ficha && a.mark !== m.mark && !a.busy) embodyAlly(a, m); if (!a.w) continue;
        const s = m.track.at(root.performance.now()); a.gone = !s || s.map !== tag || party.gone(m); a.where = s?.map; const horse = saddle(a, a.gone ? null : s); if (a.gone) { a.b.group.visible = a.shade.visible = false; if (a.hung) a.hung.visible = false; if (a.lamp) a.lamp.on = false; continue; }
        root.FHMundoJuntos.follow(a.w, s, place.space, dt, horse, horse ? {...SADDLE, ...Trans.saddle(horses.active.get(horse.id))} : SADDLE); if (!a.met) { a.met = true; if (party.before(m) && me.mode === 'ground' && me.speed < .3 && !combate.on && hypot(a.w.pos[0] - me.pos[0], a.w.pos[2] - me.pos[2]) < .8) beside(a); } if (a.w.cast && (a.w.cast.t += dt) >= a.w.cast.dur) a.w.cast = null; glimpse(a, now / 1000); if (a.known) { pose(a.b, a.w, a.limbs, [a.w.pos[0], a.w.pos[1], a.w.pos[2]], dt, a.shade, a); reined(a); if (a.how === 'color') tint(a.b, a.w); } if (m.said !== a.said) { a.said = m.said; trato?.heard(a, m.said); }
        if (s.lamp && !a.lamp) { a.lamp = {p: [0, 0, 0], tone: [1, .66, .32], ...SKY.LANTERN, carried: true}; a.hung = lantern(); } if (a.lamp) { a.lamp.on = s.lamp; a.hung.visible = s.lamp && a.known; a.lamp.hidden = !a.hung.visible; carry(a.lamp, a.hung, a.w, a.limbs); }
      }
      if (tick % 30 === 0 && !combate.on && !sueno.asleep && !sky.rushing) { const host = party.host; if (host?.air && host.air.kind !== sky.kind) sky.kind = host.air.kind; let ahead = 0; for (const m of party.mates.values()) if (m.air && party.status(m) === 'aqui') ahead = max(ahead, m.air.minute - (sky.view.minute || 0)); if (ahead > 4 && ahead < 43200) sky.wait(min(1440, ahead)); }
      if (tick % 15 === 0) crowd();
    }
    // La partida: quién está, viajar, guardar y salir. Con grupo, el botón dice cuántos juegan.
    const crowdBtn = tool('m-juntos', hexContext ? 'mapa' : 'gente', hexContext ? 'Volver al mapa' : 'Partida', '', hexContext ? 'Mapa' : 'Partida'), tags = new Map(); crowdBtn.onclick = () => fellows(drawer.hidden || !drawer.classList.contains('juntos')); hour.after(crowdBtn); if (party) { party.onchange = () => crowd(true); signal.addEventListener('abort', () => { party.onchange = null; for (const a of allies.values()) unally(a); allies.clear(); }); doc.addEventListener('visibilitychange', () => party.pause(doc.hidden), {signal}); }
    const said = {aqui: '', llega: 'Entrando…', mudo: 'Sin señal', pausa: 'En pausa: tiene la pantalla apagada o anda en otra app'}, there = {odhar: 'Beinn Odhar', villa: 'Vado del Sauce', puerto: 'Puerto costero', campo: 'Campo de pruebas'}, called = id => there[id] || Aldea?.from(id)?.name || 'otro lugar';
    function crowd(now = false) { if (!alive) return; const n = party.players.length, w = party.dead ? 'Sin conexión' : !party.linked ? 'Conectando…' : n ? `${n + 1} jugando` : 'Partida'; I.face(doc, crowdBtn, 'gente', `Partida: ${n || w !== 'Partida' ? w : 'solo tú'}. Abrir`, '', w); crowdBtn.classList.toggle('good', !!n && party.linked); crowdBtn.classList.toggle('bad', !!party.dead); if (!drawer.hidden && drawer.classList.contains('juntos') && (now || tick % 60 === 0)) mates_(); }
    function join(a) { if (riding.current) return disallowRide(); if (!a?.w || a.gone || me.mode !== 'ground' || combate.on) return say('Ahora no puedes ir: ponte de pie y en calma.', 'ya'); if (!beside(a)) say('No hay lugar a su lado. Intenta otra vez cuando se mueva.', 'ya'); else drawer.hidden = true; }
    // Un lugar libre junto a un compañero, de frente a él.
    function beside(a) { const p = a.w.pos, m = walkable ||= root.FHMundoRuta.map(place.space, me.who); for (const r of [1.3, 1.8, 2.4]) for (let i = 0; i < 12; i++) { const k = a.w.yaw + i * PI / 6, x = p[0] + sin(k) * r, z = p[2] + cos(k) * r, y = place.space.floorAt(x, z, p[1] + .6).y; if (abs(y - p[1]) < .5 && apart(x, z) && m.stand(x, y, z) === 1 && !place.space.ray([p[0], p[1] + 1.2, p[2]], [sin(k), 0, cos(k)], r)) { me.put([x, y, z], atan2(p[0] - x, p[2] - z)); view.cam.ready = false; view.cam.yaw = me.yaw + PI; return true; } } return false; }
    let crew = null;
    function mates_() {
      if (!party || !crew) return; const kept = doc.activeElement?.dataset?.par, list = el('div', 'm-goods'), row = (name, text, b) => { const n = el('div'), t = el('span'); t.append(el('strong', '', name), el('small', '', text)); n.append(t); if (b) n.append(b); list.append(n); }; row(party.label(), 'Tú');
      for (const m of party.players) { const a = allies.get(m.id), st = party.status(m), d = a?.w && !a.gone ? hypot(a.w.pos[0] - me.pos[0], a.w.pos[2] - me.pos[2]) : null, b = el('button', '', 'Ir'); b.type = 'button'; b.dataset.par = m.id; b.disabled = d === null; b.setAttribute('aria-label', 'Ir con ' + nameOf(m)); b.onclick = () => join(a); row(nameOf(m), [said[st], d !== null ? `A ${round_(d)} m de ti` : a?.where && a.where !== tag ? 'En ' + called(a.where) : '', banco && st === 'aqui' ? `retraso ${round_(max(root.FHMundoJuntos.DELAY, m.track.late + 60))} ms` : ''].filter(Boolean).join('. ') || 'Preparando su personaje…', b); }
      const s = party.stats, sec = max(1, (root.performance.now() - s.since) / 1000), state = party.dead ? banco ? 'Esta página no pudo entrar a la partida en común. Ábrela en Chrome con tu cuenta de Claude. Mientras tanto puedes jugar solo.' : 'Se cortó la conexión con tu grupo. Puedes seguir por tu cuenta, o volver a la partida y entrar otra vez.' : !party.linked ? 'Buscando a tu grupo…' : party.players.length ? 'Se comparten los personajes, la hora, el clima, las puertas y las peleas. Los vecinos y las tiendas son de cada aparato.' : banco ? 'Abre esta misma página en otro teléfono o PC y aparecerá aquí.' : 'Todavía no entra nadie más al mapa.';
      crew.replaceChildren(list, el('p', 'm-help', state), ...(banco ? [el('p', 'm-help', `Has mandado ${(s.bytes / 1024).toFixed(1)} KB en ${TT.span(sec / 60)}: ${s.sent} avisos, ${(s.bytes / sec / 1024).toFixed(2)} KB por segundo.`)] : [])); if (kept) [...crew.querySelectorAll('[data-par]')].find(n => n.dataset.par === kept)?.focus({preventScroll: true});
    }
    function fellows(open) {
      if (aparte) return panel(open);
      drawer.hidden = !open; if (!open) return; const head = el('header'), x = el('button', '', '✕'), body_ = el('div', 'm-page'); drawer.className = 'm-panel juntos'; drawer.setAttribute('aria-label', 'Partida'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => fellows(false); head.append(el('h2', '', map.name || 'Partida'), x);
      const btn = (name, f, cls = '') => { const b = el('button', cls, name); b.type = 'button'; b.onclick = f; return b; }, row = (...n) => { const v = el('div', 'm-row'); v.append(...n); return v; }, fold = (name, ...nodes) => { const d = el('details', 'm-fold'); d.append(el('summary', '', name), ...nodes); return d; };
      const trips = row(...[...new Set(['odhar', 'villa', 'puerto', ...(banco ? ['campo'] : []), ...hamlets(), ...[...allies.values()].map(a => a.where).filter(k => Aldea?.read(k))])].map(id => { const b = btn(called(id), () => visit(id, {journey: true})); b.disabled = id === tag; if (id === tag) b.append(el('small', '', 'Estás aquí')); return b; })), voice = el('label', 'm-check'), on = el('input'); on.type = 'checkbox'; on.checked = !quiet; on.onchange = () => { quiet = !on.checked; sound?.setVolume(quiet ? 0 : .5); if (!quiet) sound?.activate(); keep(); }; voice.append(on, 'Sonido de lluvia y viento'); const S_ = root.FHPantalla, whole_ = el('label', 'm-check'); if (S_?.puede) { const i = el('input'); i.type = 'checkbox'; i.checked = S_.completa; i.onchange = () => { S_.completa = i.checked; }; whole_.append(i, 'Pantalla completa'); }
      const keysOf = [['Caminar', 'WASD o flechas'], ['Correr', 'Mayús'], ['Usar, hablar, abrir', 'Espacio o E'], ['Sacar o guardar el arma', 'R'], ['Golpear', 'G'], ['Conjuro', 'F'], ['Agacharte', 'C'], ['Pecho a tierra', 'V'], ['Sentarte y acostarte', 'N'], ['Asomarte', 'Mantén Q'], ['Mochila', 'B'], ['Tiempo y descanso', 'T'], ['Farol', 'L'], ['Girar la cámara', 'Z y X, o arrastra el ratón'], ['Puerta poco a poco', 'Mantén E y mueve el ratón']], hands = [['Caminar', 'Arrastra a la izquierda; más lejos, corres'], ['Ver alrededor', 'Arrastra a la derecha'], ['Acercar la vista', 'Dos dedos'], ['Pecho a tierra', 'Mantén Agachar'], ['Puerta poco a poco', 'Mantén Abrir y arrastra'], ['Descansar', 'Toca la hora'], ['Tu hoja', 'Toca tu retrato']], how = el('ul', 'm-can m-teclado'); for (const [a, b] of root.matchMedia?.('(pointer:fine)').matches ? keysOf : hands) { const li = el('li'); li.append(el('span', '', a), el('strong', '', b)); how.append(li); }
      const out = btn(mesa ? mesa.solo ? 'Salir del mapa' : 'Volver a la partida' : 'Salir a Lumen', () => { if (mesa) mesa.salir(); else root.location.href = new URL('../../index.html?editor=1&jugar=1', doc.baseURI).href; }, 'main'), home = btn('Regresar a la entrada', () => { if (riding.current) return disallowRide(); me.put([map.spawn[0], place.land.ground(...map.spawn).y, map.spawn[1]], map.yaw || 0); view.cam.ready = false; fellows(false); });
      crew = party ? el('div') : null; const actualizar = btn('Actualizar juego', () => {
        const url = new URL(root.location.href);
        url.searchParams.set('rev', Date.now().toString(36));
        keep();
        root.location.replace(url.href);
      });
      body_.append(el('p', 'm-help', 'Lumen · Cerraduras · 1.3'), ...(/^https?:$/.test(root.location.protocol) ? [row(actualizar)] : []), ...(crew ? [crew] : []), row(out), el('h3', '', 'Viajar'), ...(manda || worldSession ? [row(atlasButton())] : []), ...(!worldSession && !map.abierto ? [trips] : []), fold('Controles', how, voice, ...(S_?.puede ? [whole_] : [])), fold('Si te atoras', el('p', 'm-help', 'Te lleva a donde empieza el mapa. No pierdes nada.'), row(home)), ...(map.city && !map.aldea ? [fold('Caravanas y abasto', supplyPanel(), escortPanel())] : []), fold('Llevarte tu avance', el('p', 'm-help', 'Se guarda solo en este aparato. Abrir un archivo reemplaza el avance de este navegador. Descarga primero tu respaldo o usa un perfil privado.'), row(btn('Descargar mi avance', download), btn('Abrir un archivo', upload)))); mates_(); drawer.replaceChildren(head, body_); x.focus({preventScroll: true});
    }
    const round_ = v => Math.round(v);
    function namesakes(W, H) { for (const [id, n] of tags) if (!allies.has(id)) { n.remove(); tags.delete(id); } for (const [id, a] of allies) { let n = tags.get(id); if (!n) { n = el('span', 'm-sign m-junto'); hud.append(n); tags.set(id, n); } const d = a.w ? hypot(a.w.pos[0] - me.pos[0], a.w.pos[2] - me.pos[2]) : 0, st = party.status(a.m), w = nameOf(a.m) + (d > 9 || !a.known && d > 2 ? ` · ${Math.round(d)} m` : '') + (st === 'mudo' ? ' · sin señal' : st === 'pausa' ? ' · en pausa' : ''); if (n.textContent !== w) n.textContent = w; pin(n, a.w ? [a.w.pos[0], a.w.pos[1] + a.b.height * (a.w.prone > .5 ? .4 : 1) + .3, a.w.pos[2]] : [0, 0, 0], !!a.w && !a.gone, W, H); } }
    // De lejos o fuera de cuadro, el cuerpo se acomoda menos seguido y con menos caras; el paso no se detiene. En pelea o hablando contigo, completo.
    function attend(p, d, dt, shown, cut, resumed) {
      const w = p.w, at = [w.pos[0], w.pos[1] - w.lift, w.pos[2]];
      const full = p.chat > 0 || p.foe || !!w.bench || !!w.take || !!p.b.once || combate.holds(p);
      if (resumed) p.owed = 0;
      const t = Gentio.turno(p, dt, tick, full || resumed ? 1 : Gentio.pace(d, shown, aforo.ahorro));
      p.b.far?.set(d < cut[0] ? 0 : d < cut[1] ? 1 : 2);
      if (p.b.pose) { if (t) p.b.pose(w, at, t, d, p.shade); return; }
      if (t) {
        if (resumed) p.limbs.resume(w.yaw);
        return pose(p.b, w, p.limbs, at, t, p.shade, p);
      } p.b.group.position.set(...at); p.b.group.rotation.y = w.yaw; p.shade.position.x = at[0]; p.shade.position.z = at[2];
    }
    const routeSession = routeContext?.session, routeWorld = routeSession?.map;
    const routeOrigin = routeContext?.origin, routeEdge = routeContext?.edge;
    function canCompleteRoute() {
      if (!routeContext || !alive || root.FHMundo !== api || api.routeContext !== routeContext ||
          api.map !== map || worldTransition || !routeSession || routeSession.busy !== false ||
          routeContext.session !== routeSession || routeSession.map !== routeWorld ||
          routeWorld?.world?.meta?.id !== 'eirden' || routeSession.nodeId !== routeOrigin ||
          routeContext.origin !== routeOrigin || routeContext.edge !== routeEdge ||
          me?.mode !== 'ground' || !(life().hp > 0) || riding.current || arado?.who === me) return false;
      const to = routeEdge?.to, route = map.route, exit = map.spots?.exit;
      return !!routeEdge?.edgeId && routeEdge.type === 'terrestre' && routeEdge.from === routeOrigin &&
        route?.edgeId === routeEdge.edgeId && route.type === routeEdge.type && route.from === routeOrigin && route.to === to &&
        Array.isArray(exit?.at) && exit.at.length === 2 && exit.at.every(Number.isFinite) && Number.isFinite(exit.yaw);
    }
    function crossedRouteEnd(prevX, prevZ, currX, currZ) {
      const {at:[x, z], yaw} = map.spots.exit;
      const dx = currX - prevX, dz = currZ - prevZ, step = hypot(dx, dz);
      return step > 0 && step <= 1 && dx * sin(yaw) + dz * cos(yaw) > 0 &&
        hypot(prevX - x, prevZ - z) > .8 && hypot(currX - x, currZ - z) <= .8;
    }
    let hexTrip = null, hexAsked = false; // hexAsked: lo pidió quien dirige desde el mapa mundial
    function anchoredHex(snap, session) {
      return !snap.progress || (snap.progress.status === 'arrived' && snap.toNodeId === session.nodeId);
    }
    function resumeTaggedTravel(handle, {promptOnly = false} = {}) {
      const {session} = handle;
      const dialog = el('dialog'), resume = el('button', 'main', 'Reanudar viaje');
      dialog.append(resume);
      dialog.oncancel = event => event.preventDefault();
      let overlay = null;
      const trip = hexTrip = {close};
      function close() {
        if (hexTrip !== trip) return;
        hexTrip = null;
        if (dialog.open) dialog.close();
        dialog.remove();
        try { overlay?.close(); } catch {}
      }
      function current() {
        if (hexTrip !== trip) return false;
        if (alive && root.FHMundo === api && restoredHexHandles.get(api) === handle) return true;
        close();
        if (restoredHexHandles.get(api) === handle) {
          try { disposeRestoredHex(api); }
          catch (error) { console.warn('[Lumen atlas] cerrar restauración', error); }
        }
        return false;
      }
      function anchored() {
        return anchoredHex(handle.hexApi.hexSnapshot(), session);
      }
      function retry() {
        if (!current()) return;
        api.suspendAtlasScene(true);
        resume.textContent = anchored() ? 'Entrar al asentamiento' : 'Reanudar viaje';
        resume.disabled = false;
        if (dialog.open && dialog.matches(':modal')) return;
        if (dialog.open) dialog.close();
        stage.append(dialog);
        dialog.showModal();
      }
      async function open() {
        if (!current() || overlay || resume.disabled) return;
        resume.disabled = true;
        if (dialog.open) dialog.close();
        dialog.remove();
        try {
          const loaded = await api.sceneReady;
          if (!current()) return;
          if (!loaded || !api.body) throw new Error('No se pudo cargar el personaje.');
          if (anchored()) return await visitWorld(session, {restoring:true, forceFresh:true});
          const node = session.map.nodeById.get(session.nodeId);
          if (!node) throw new Error('No se encontró el lugar del viaje.');
          const heroId = hero.name;
          const mini = root.FHMundoHexMiniatura.create({THREE, document: doc, body: api.body, heroId});
          const opened = overlay = root.FHMundoHexOverlay.open({
            heroId, ...mini, map: session.map, session, journeyHandle:handle, node, root: stage, THREE,
            hex: root.FHMundoHex, atlas: root.FHMundoAtlas3D,
            carga: root.FHMundoAtlasCarga, terrain: root.FHMundoAtlasTerreno,
            baseUrl: new URL('data/worlds/eirden/', modulesUrl),
            towns:settlementCells(), places:hexPlacesKnown, localPreview:localHexPreviewHost(()=>current()?handle:null,manda,()=>({bodyData:body?.data,who:me?.who,swimFt:gifted(hero).swim??0,yaw:me?.yaw,air:sky.view})),localPreviewDm:manda,
            onClose() {
              if (overlay !== opened) return;
              overlay = null;
              retry();
            }
          });
          const ready = await opened.ready;
          if (!current() || overlay !== opened) return;
          if (!ready) throw new Error('No se pudo cargar el mapa de Eirden.');
        } catch (error) {
          if (!current()) return;
          say(error.message, 'bad');
          const failed = overlay;
          overlay = null;
          try { failed?.close(); } catch {}
          retry();
        }
      }
      resume.onclick = open;
      if (promptOnly || anchored()) return retry();
      return open();
    }
    function canExitToRoute() {
      return map.routeExits?.length && alive && root.FHMundo === api && worldSession &&
        worldSession.nodeId === map.worldNodeId && !routeContext && !worldTransition &&
        life().hp > 0 && arado?.who !== me && worldReady();
    }
    function useHexTravel() {
      return (!party || manda) && worldSession.map.world?.meta?.id === 'eirden' && (hexAsked || hexTravelEnabled());
    }
    function offerHexTravel() {
      const origin = worldSession.nodeId, world = worldSession.map;
      const dialog = el('dialog', 'm-hud'), card = el('div', 'm-panel');
      const head = el('header'), title = el('h2', '', 'Viaje por Eirden'), x = el('button', '', '✕');
      const help = el('p', 'm-help', 'Consulta el mapa de viaje de Eirden.');
      const row = el('div', 'm-row'), confirm = el('button', 'main', 'Salir al mapa de viaje');
      const cancel = el('button', '', 'Cancelar');
      const owner = activeTravelSessions.get(worldSession) || worldSession;
      const dedicatedController = new AbortController();
      const abortLoad = () => dedicatedController.abort();
      let overlay, handle, revision, closing = false;
      const current = () => alive && root.FHMundo === api && api.worldSession === worldSession &&
        worldSession.map === world && worldSession.nodeId === origin && map.worldNodeId === origin;
      function removePrompt() {
        doc.removeEventListener('keydown', escape, true);
        dialog.remove();
      }
      function cleanup() {
        if (hexTrip !== trip) return;
        hexTrip = null; hexAsked = false;
        removePrompt();
        if (!alive || root.FHMundo !== api) return;
        try {
          if (handle) {
            if (restoredHexHandles.get(api) !== handle) return;
            const snap = handle.hexApi.hexSnapshot();
            if (snap.revision !== revision || !anchoredHex(snap, handle.session)) {
              resumeTaggedTravel(handle, {promptOnly:true});
              return;
            }
          }
          if (!current() || worldSession.busy) return;
          lockHexLocal(false);
          api.suspendAtlasScene(false);
        } catch (error) {
          api.suspendAtlasScene(true);
          say(error.message, 'bad');
        }
      }
      function close() {
        if (hexTrip !== trip || closing) return;
        closing = true;
        if (overlay) {
          try { overlay.close(); }
          catch (error) { if (alive) say(error.message, 'bad'); }
          return; // El mapa confirma el cierre tras terminar cualquier commit.
        }
        if (!handle) abortLoad();
        cleanup();
      }
      function escape(event) {
        if (event.key !== 'Escape' && event.code !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }
      function valid() {
        return hexTrip === trip && !closing && current() && canExitToRoute() && useHexTravel();
      }
      async function enter() {
        if (hexTrip !== trip || confirm.disabled) return;
        confirm.disabled = true;
        confirm.textContent = 'Cargando Eirden...';
        try {
          if (!valid()) return close();
          worldSession.localSync(worldNodeId, sky.game.clock, market);
          preserve();
          lockHexLocal(true);
          const baseUrl = new URL('data/worlds/eirden/', modulesUrl);
          handle = restoredHexHandles.get(api);
          if (!handle) {
            signal.addEventListener('abort', abortLoad, {once:true});
            try {
              const dependencies = await loadHexSession(dedicatedController.signal);
              if (!valid() || dedicatedController.signal.aborted) return close();
              if (!root.FHMundoHexSession.bind) throw new Error('No se pudo conectar el viaje de Eirden.');
              const bound = await root.FHMundoHexSession.bind({
                session:owner, ...dependencies, baseUrl, signal:dedicatedController.signal
              });
              if (!valid() || dedicatedController.signal.aborted || bound.session !== owner) {
                bound.dispose();
                return close();
              }
              restoredHexHandles.set(api, handle = bound);
            } finally {
              signal.removeEventListener('abort', abortLoad);
            }
          }
          const {session} = handle;
          if (session !== owner || session.map !== world) throw new Error('El mundo del viaje ha cambiado.');
          const snap = handle.hexApi.hexSnapshot();
          revision = snap.revision;
          if (!anchoredHex(snap, session)) return cleanup();
          const node = session.map.nodeById.get(session.nodeId);
          if (!node) throw new Error('No se encuentra el lugar de salida.');
          const heroId = hero.name;
          const mini = root.FHMundoHexMiniatura.create({THREE, document: doc, body, heroId});
          removePrompt();
          overlay = root.FHMundoHexOverlay.open({
            heroId, ...mini, map: session.map, session, journeyHandle:handle,
            root: stage, THREE, hex: root.FHMundoHex, atlas: root.FHMundoAtlas3D,
            carga: root.FHMundoAtlasCarga, terrain: root.FHMundoAtlasTerreno,
            baseUrl, node, towns:settlementCells(), places:hexPlacesKnown, localPreview:localHexPreviewHost(()=>valid()&&restoredHexHandles.get(api)===handle?handle:null,manda,()=>({bodyData:body?.data,who:me?.who,swimFt:gifted(hero).swim??0,yaw:me?.yaw,air:sky.view})),localPreviewDm:manda,onClose: cleanup
          });
          if (!await overlay.ready || !valid()) close();
        } catch (error) {
          if (hexTrip === trip && alive && root.FHMundo === api) say(error.message, 'bad');
          close();
        }
      }
      const trip = hexTrip = {close};
      try {
        api.suspendAtlasScene(true);
        turnBy = pinch = 0;
        touch.run = press.held = press.tap = press.crouch = press.peek = false;
        palm = poke = null;
        root.clearTimeout(hold);
        low.setAttribute('aria-pressed', 'false');
        for (const pointerId of Array.from(fingers.keys())) {
          try {
            if (canvas.hasPointerCapture?.(pointerId)) canvas.releasePointerCapture(pointerId);
          } catch {} finally {
            lift({pointerId});
          }
        }
        dialog.style.cssText = 'position:fixed;margin:auto;width:min(480px,94vw);height:fit-content;padding:0;border:0;background:transparent';
        card.style.cssText = 'position:static;width:100%;max-height:90vh';
        title.id = 'm-hex-travel-title';
        help.id = 'm-hex-travel-help';
        dialog.setAttribute('aria-labelledby', title.id);
        dialog.setAttribute('aria-describedby', help.id);
        x.type = confirm.type = cancel.type = 'button';
        x.setAttribute('aria-label', 'Cerrar');
        x.onclick = cancel.onclick = close;
        confirm.onclick = enter;
        dialog.oncancel = event => { event.preventDefault(); close(); };
        cancel.autofocus = true;
        head.append(title, x);
        row.append(confirm, cancel);
        card.append(head, help, row);
        dialog.append(card);
        stage.append(dialog);
        doc.addEventListener('keydown', escape, true);
        dialog.showModal();
        cancel.focus({preventScroll: true});
      } catch (error) { cleanup(); say(error.message, 'bad'); }
    }
    // El terreno del HEX termina en una orilla sin muros: se avisa una vez, al llegar.
    let atEdge = false;
    const hinted = new Set(), unseen = new Set();
    if (map.cave?.pits) place.space.blind = who => who === me && [...unseen].some(f => me.pos[1] < f.y + 1.2 && f.cells.some(q => hypot(me.pos[0] - q[0], me.pos[2] - q[1]) < 3.2));
    function hexEdge() {
      if (combate?.on) return;
      const p = me.pos, near2 = (q, r) => abs(p[0] - q[0]) < r && abs(p[2] - q[1]) < r;
      if (map.cave) {
        const out = map.cave.exit; if (near2([out.x, out.z], out.half) && abs(p[1] - map.spawnY) < 2) return hexContext.leave?.();
        // Las fosas se notan o no: Percepción pasiva contra lo bien que se esconde cada una. La que no viste no te frena en la orilla.
        for (const f of map.cave.pits || []) if (!hinted.has(f) && abs(p[1] - f.y) < 1.2 && f.cells.some(q => near2(q, 4.6))) { hinted.add(f); if (wits(hero).passive >= f.dc) say(f.kind === 'fosa' ? `El piso se corta: una fosa de ${f.feet} pies da a un piso de abajo.` : `Una chimenea de ${f.feet} pies baja al sótano: se escala.`, 'ya'); else unseen.add(f); }
        for (const f of unseen) if (p[1] < f.y - 2.5 && me.mode !== 'air') { unseen.delete(f); say('No viste la fosa. Estás en el sótano: busca la chimenea para subir.', 'bad'); }
        for (const h of map.cave.hints) if (!hinted.has(h) && abs(p[1] - h.y) < 1.2 && h.ends.some(q => near2(q, h.near || 1.5))) { hinted.add(h); say(h.say, 'ya'); }
        return;
      }
      if (hexContext.enter && near2(map.lugar.cueva.at, 1.1)) return hexContext.enter();
      if (map.poblado && !map.abierto) { // la orilla de un poblado es la de sus casillas; el terreno sigue un poco más para que se vea
        const fuera = !root.FHMundoPobladoSitio.barrio(map.poblado, me.pos[0], me.pos[2]); if (fuera && !atEdge) say(`Aquí termina ${map.name}. Toca Mapa para seguir tu viaje.`, 'ya', {short:'Orilla de ' + map.name}); atEdge = fuera; return;
      }
      const near = max(abs(me.pos[0]), abs(me.pos[2])) > place.bound - 2;
      if (near && !atEdge) say('Aquí termina lo que puedes explorar a pie. Toca Mapa para seguir tu viaje.', 'ya', {short: 'Orilla del HEX'});
      atEdge = near;
    }
    function crossedExit(prevX, prevZ, currX, currZ) {
      // Un salto de más de un metro en un paso fijo es una reubicación.
      if (hypot(currX - prevX, currZ - prevZ) > 1) return;
      const candidates = [];
      for (const exit of map.routeExits) {
        const [ax, az] = exit.at, [nx, nz] = exit.normal;
        const prev = (prevX - ax) * nx + (prevZ - az) * nz;
        const curr = (currX - ax) * nx + (currZ - az) * nz;
        if (!(prev < 0 && curr >= 0)) continue;
        const t = -prev / (curr - prev);
        const dx = prevX - ax + t * (currX - prevX);
        const dz = prevZ - az + t * (currZ - prevZ);
        if (abs(dx * nz - dz * nx) <= exit.width / 2 - .35) candidates.push(exit);
      }
      if (candidates.length === 1) return candidates[0];
      const first = candidates[0];
      if (candidates.length > 1 && useHexTravel() && candidates.every(({at, normal}) =>
        hypot(at[0] - first.at[0], at[1] - first.at[1]) <= 1e-6 &&
        hypot(normal[0] - first.normal[0], normal[1] - first.normal[1]) <= 1e-6)) return first;
      if (candidates.includes(walkingExit)) return walkingExit;
    }
    function frame(now) {
      if (!alive) return; root.requestAnimationFrame(frame); const raw = min((now - last) / 1000, 1), dt = clamp((now - last) / 1000, 0, .1); last = now; if (!me || !body || pausedForAtlas || worldSession?.busy) return; tick++;
      if (ley) me.lockMenu = ley.lockMenu;
      if (trato.interlocutor) {
        keys.clear();
        turnBy = touch.x = touch.z = 0;
        touch.run = press.act = press.peek = false;
        for (const pointerId of fingers.keys()) lift({pointerId});
        idle = 0;
      }
      if (walkingExit && tick % 15 === 1 && drawer.hidden) {
        const [gx,gz] = walkingExit.at;
        const dx = gx-me.pos[0], dz = gz-me.pos[2];
        const angle = atan2(dx,dz) - view.cam.yaw - PI;
        const arrow = ['↑','↖','←','↙','↓','↘','→','↗'][(round(angle * 4 / PI) + 16) % 8];
        roadHint.textContent = arrow + ' Salida hacia ' + worldSession.map.nodeById.get(walkingExit.to).name + ' · ' + round(hypot(dx,dz)) + ' m';
      }
      const c = view.cam; if (turnBy) { c.yaw += turnBy * dt * 2; idle = 0; } idle += dt; let ix = touch.x + (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), iz = touch.z + (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0); const l = hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; } let x = ix * cos(c.yaw) + iz * sin(c.yaw), z = iz * cos(c.yaw) - ix * sin(c.yaw); if(l>.12||press.act||riding.current){escortFollow=false;escortSide=0;}
      // La cámara se acomoda detrás poco a poco si no la estás moviendo.
      if (idle > 1.2 && me.speed > .6 && me.slim <= 0 && !(me.prone > 0 && me.backing) && ['ground','mounted'].includes(me.mode) && l > .2) { const d = (((me.yaw + PI - c.yaw) % (2 * PI)) + 3 * PI) % (2 * PI) - PI; if (abs(d) < 2.5) c.yaw += d * min(1, dt * .9); }
      else if (idle > .8 && ['climb', 'ladder', 'hang'].includes(me.mode)) { const d = (((me.yaw + PI * .86 - c.yaw) % (2 * PI)) + 3 * PI) % (2 * PI) - PI; c.yaw += d * min(1, dt * 1.6); }
      if (convoy) roadStep(dt);
      else driveVehicle(dt);
      const guide=convoy ? null : escortGuide();if(guide){x=guide.x;z=guide.z;} acc = min(.1, acc + dt); const before = me.mode; me.clipped = RZ.clipped(hero, alcoba.gear?.level);
      while (acc >= STEP) {
        if(riding.current){
          const pause=sueno.asleep||combate.on||!life().hp||ley?.asking||sky.view.moving;
          riding.update(me,STEP,{x:pause?0:x,z:pause?0:z});
          if(pause&&riding.current?.phase==='montado'&&abs(riding.current.speed)<.28)riding.stop(me);
        } else {
          let input;
          if (arado?.who === me) {
            const q = law({x, z, v: iz});
            input = arado.drive(me, STEP, min(1, hypot(q.x || 0, q.z || 0)));
          } else {
            input = law({x: sueno.asleep ? 0 : x, z: sueno.asleep ? 0 : z, v: guide ? 1 : abs(iz) > .25 ? -iz : 0, run: touch.run || keys.has('run'), crouch: press.crouch, act: press.act, swing, peek: press.peek, look: c.yaw + PI});
          }
          // Arriba de la carreta el mando no levanta a nadie: si llevas las riendas, la maneja.
          const carro = enCarro(); if (carro) input = {look: c.yaw + PI};
          for (const k of carretas) k.paso(STEP, me, k === carro && !sueno.asleep ? {x: ix, y: -iz} : null);
          if (hexContext) hexEdge();
          const checkExit = canExitToRoute();
          const checkArrival = canCompleteRoute();
          const prevX = me.pos[0], prevZ = me.pos[2];
          me.step(STEP, input);
          if (checkArrival && canCompleteRoute() && crossedRouteEnd(prevX, prevZ, me.pos[0], me.pos[2])) {
            swing = 0; press.tap = false; acc = 0;
            completeRoute().catch(err => {
              const retry = alive && root.FHMundo === api && routeSession.nodeId === routeOrigin;
              say(retry ? err.message + ' Retrocede y vuelve a acercarte.' : err.message, 'bad');
            });
            return;
          }
          if (checkExit && !hexTrip && canExitToRoute()) {
            const exit = crossedExit(prevX, prevZ, me.pos[0], me.pos[2]);
            if (exit) {
              swing = 0; press.tap = false; acc = 0;
              markRoad(null);
              if (useHexTravel()) offerHexTravel();
              else visitRoute(worldSession, exit.to).catch(err => say(err.message, 'bad'));
              return;
            }
          }
        }
        swing = 0; press.tap = false; acc -= STEP;
      }
      escortStep(dt);
      arado?.step(dt, me.pos, sky.view.minute || 0, sky.game.clock.minutes % 1440 / 60); horses.step(me.pos,dt); tend(dt);
      for(const rig of [...horses.active.values(),vehicle])if(rig?.glb&&tick%4===0)tint({group:rig.glb.scene},{pos:rig.node.position.toArray(),height:1.7});
      if(riding.current){const rig=horses.active.get(riding.current.h.id);riding.pose(me,rig?(rig.glb?.bodyBob??Trans.horseBob(rig.motion)*Trans.HORSE_RIG_SCALE):0,Trans.saddle(rig));}
      airBtn.hidden=!riding.current;low.hidden=!!riding.current;armBtn.hidden=hitBtn.hidden=castBtn.hidden=!!riding.current;
      if(riding.current){const a=riding.current.speed<-.03?'Reversa':riding.gait.name;if(airBtn.dataset.gait!==a){airBtn.dataset.gait=a;I.face(doc,airBtn,'caballo',a+' · Cambiar aire','M',a);}}
 if (l > .3 && press.peek) press.peek = false; if (before !== me.mode && (me.mode === 'climb' || me.mode === 'ladder')) c.pitch = min(c.pitch, .3);
      thinkers = people.filter(p => p.mind?.pilot.state === 'piensa').length || 1; for (const p of people) if (p.w && p.mind) { if (combate.holds(p)) { combate.walk(p, dt); continue; } if (p.beast) { p.w.step(dt, {}); if (p.lurk) continue; } else walk(p, dt); if (p.mind.asleep) continue; if (p.watch || p.foe || p.target || p.wary > 0 || p.saw && dist(p) < 9 || (tick + p.seed8) % 4 === 0) { judge(p, dt + (p.unjudged || 0)); p.unjudged = 0; } else p.unjudged = min(.2, (p.unjudged || 0) + dt); if (p.watch || p.foe) watch(p, dt); if (p.w.work === 'entrena' && p.b.armed && p.w.mode === 'ground') { p.w.drawn = true; p.spar = (p.spar || 0) - dt; if (p.spar <= 0 && p.w.draw >= 1) { p.spar = 2.1 + Math.random() * 1.4; p.b.strike('Ataque'); } } } for (const d of place.doors) d.settle(dt); swimming(dt); steps(dt); if (map.city) trato.step(dt); combate.step(dt); alarma?.step(dt); ley?.step(dt); if (tick % 30 === 1) resguardo?.step(sky.view.minute ?? sky.game.clock.minutes); toil(); still_ += dt; aforo.step(raw, near_.length); company(dt);
      const near = trato.interlocutor || people.filter(p => p.w).sort((a, b) => hypot(a.w.pos[0] - me.pos[0], a.w.pos[2] - me.pos[2]) - hypot(b.w.pos[0] - me.pos[0], b.w.pos[2] - me.pos[2]))[0]; me.look = near && hypot(near.w.pos[0] - me.pos[0], near.w.pos[2] - me.pos[2]) < 5 ? [near.w.pos[0], near.w.pos[1] + 1.5, near.w.pos[2]] : null;
      // Parado frente a una amenaza, lleva la mano al puño como advertencia; el guardia hace lo mismo antes de sacar la suya.
      me.warn = !!me.armed && !me.drawn && !me.armed.focus && !me.cast && people.some(p => p.w && !p.lurk && (p.target || p.foe && !combate.lost(p) || p.wary > 0 && p.w.drawn || p.alert > 0) && hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2]) < 5 && (p.w.pos[0] - me.pos[0]) * sin(me.yaw) + (p.w.pos[2] - me.pos[2]) * cos(me.yaw) > 0); for (const p of people) if (p.w) p.w.warn = p.wary > 0 && !p.w.drawn;
      magic(dt); labor?.step(dt); alcoba?.step(dt); air(dt); tienda?.step(dt); mochila?.step(dt); Gesto.tick(me, dt); pose(body, me, limbs, [me.pos[0], me.pos[1] - me.lift, me.pos[2]], dt, shade); hands_(me, true);
      if(riding.current&&me.mount?.blend>.6){const rig=horses.active.get(riding.current.h.id);if(rig)Trans.reins(rig,[limbs.where('HandR'),limbs.where('HandL')],[limbs.where('FootR'),limbs.where('FootL')]);}
      carreteo();
      marcha?.step(dt, sky.view.minute || 0, me.pos, sky.view.wind ?? .4); faena.step('yo', me, true, dt, now / 1000); { const L = w => w === me ? limbs : people.find(p => p.w === w)?.limbs; pozos.step(dt, me.pos, w => { const l = L(w); return l && (w === me || people.find(p => p.w === w).known) ? [l.where('HandL'), l.where('HandR')] : null; }); }
      const inView = Gentio.lens(view.camera), cut = Gentio.reach(root.innerHeight || 720, view.camera.fov, aforo.ahorro);
      aiding(dt); for (const p of people) if (p.w?.vest) { root.FHMundoVestir.step(p.w.vest, dt); if (p.w.vest.over) p.w.vest = null; }
      for (const p of people) if (p.w) { const was = p.known; glimpse(p, now / 1000); const see = p.known, d = hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2]); p.w.look = d < 6 && (p.look || trato.talking === p) && !p.mind?.asleep ? [me.pos[0], me.pos[1] + 1.5, me.pos[2]] : null; if (p.reach) { Gesto.take(p.w, Gesto.front(p.w, .46, (p.w.height || 1.7) * p.reach.h), {item: p.reach.good, put: !!p.reach.put}); p.reach = null; } Gesto.tick(p.w, dt); const shown = see && inView(p.w.pos);
        if (see || !p.gone && !p.memo && d < 12) {
          attend(p, d, dt, shown, cut, (see && !was) || (shown && !p.poseInView));
        } else p.owed = 0;
        p.poseInView = shown;
        if (see) { const e = view.camera.position; /* quien pasa pegado a la cámara no tapa la pantalla */ if (hypot(p.w.pos[0] - e.x, p.w.pos[2] - e.z) < .8 && e.y < p.w.pos[1] + p.b.height + .3 && e.y > p.w.pos[1] - .3) p.b.group.visible = false; } if (p.w.take || carried_.has(p.w)) hands_(p.w, see && d < 20); faena.step(p.id, p.w, see && d < 34 && p.b.group.visible, dt, now / 1000); }
      servicio.step(dt); posadas?.step(dt); vajilla.step(dt, me.pos);
      aside(dt); together(dt, now); if (maker) for (const p of [...people, ...allies.values()]) if (p.b) p.b.group.visible = p.shade.visible = false; weather(dt); feel(dt); burn(dt); if (mochila?.paint(dt)) return; const npc = !maker && !alcoba?.trying && trato.interlocutor;
      const dialogue = npc ? {id:npc.id, hero:N.eye({w:me}), npc:N.eye(npc)} : null;
      if (abierto && me) { abierto.paso(me.pos[0], me.pos[2]); anota(); if (abierto.lejos(me.pos[0], me.pos[2]) && (me.mode === 'ground' || me.mode === 'mounted' || enCarro()) && !combate?.on) { const k = enCarro(); aBordo = k ? {i: k.gente.de(me).i} : null; preserve(); root.setTimeout(() => visit('mundo'), 0); } }
      poblado?.paso(dt, me.pos[0], me.pos[2], [sin(view.cam.yaw + PI), cos(view.cam.yaw + PI)]);
      view.frame({now, dt, me, dialogue, playerFixedCamera: !maker && !riding.current && !view.flat && !(mesa?.dirige && !mesa.solo) && !alcoba?.trying && !combate.on, height: body.height, air: map.cave ? buried(sky.view) : sky.view, lamps: lamps(), warm: sky.view.snow > .005 ? fires().filter(q => q.melt).map(q => [q.p[0], q.p[2], Calor.reach(q, sky.view.snow), q.p[1]]) : [], dark: sight_().darkvision, passive: wits(hero).passive, int: wits(hero).int, blurred: rules.blurred, fog: rules.range});
      announceLocation(now);
      if (tick % 2) return;
      const W = hud.clientWidth, H = hud.clientHeight;
      sobre.begin(W, H, slideTo[0] ? W - slideTo[0] * 2 : W, combate.on ? 88 : 8); if (party) namesakes(W, H); if (map.city) trato.draw(); posadas?.draw(pin, W, H); combate.draw(pin, W, H, dt * 2); tienda?.pinned(pin, W, H); mochila?.pinned(pin, W, H);
      ['HandL', 'HandR', 'FootL', 'FootR'].forEach((n, i) => pin(marks[i], limbs.where(n), points, W, H)); for (let i = people.length; i < alarm.length; i++) alarm[i].hidden = true; const mine_ = crown(); let worst = 0; people.forEach((p, i) => {
        const n = alarm[i] ||= sobre.eye(), sly = furtive() || bare() && !focus(), on = p.w && p.known && !combate.on && !combate.lost(p), guard_ = (p.watch || p.foe) && (sly || p.mind.chasing), look = on ? root.FHMundoCabeza.gaze({seen: guard_ ? p.seen : 0, sure: guard_ && p.sure, chase: p.mind.chasing || p.mind.want === 'persigue', heard: p.heed?.t > .4 && p.stop > 0, missed: guard_ && p.rolled?.ok && !p.sure}) : null;
        if (look) worst = max(worst, {nada: 1, oye: 2, nota: 3, vio: 4, caza: 5}[look.id]); p.eyed = !!look; sobre.eyes(n, look, p.w && [p.w.pos[0], p.w.pos[1] + p.b.height + .16, p.w.pos[2]], mine_);
      }); hidden_(worst);
      const calm = me.mode === 'ground' && plain(), pal = calm && partner(), horseAct=(riding.current||rideAllowed())&&riding.action(me), o = horseAct ? {act:horseAct} : calm && mochila?.urge() ? mochila.urge() : calm && !pal && cofre() ? {act:'Abrir'} : calm && !pal && registro() ? {act:hexContext.baja ? 'Bajar' : 'Subir'} : calm && !pal && establo() && !riding.near(me) ? {act:'Comprar'} : me.mode === 'ground' && browse() && tienda?.wins(pal) ? {act: 'Elegir'} : pal ? {act: 'Hablar'} : me.mode === 'ground' && browse() && mochila?.near() ? {act: 'Recoger'} : calm && tienda?.larder() ? {act: 'Mirar'} : gripping() ? {act: 'Arrastra'} : me.offer; { const act = ley && o?.dc && (o.door || o.shutter) ? 'Abrir' : o?.act || '', why = o?.dc !== undefined ? (o.dc <= 10 + (o.mod ?? sheet.athletics) ? '' : `CD ${o.dc}`) : '', w = act ? I.word(act) : ''; I.face(doc, actBtn, act ? I.forAct(act) : 'mano', act || 'Nada que hacer aquí', 'Espacio', w); if (actWhy.textContent !== why) actWhy.textContent = why; if (actWhy.parentNode !== actBtn) actBtn.append(actWhy); if (actBtn.dataset.luz !== String(!!act && act !== 'Saltar')) actBtn.dataset.luz = String(!!act && act !== 'Saltar'); } actBtn.disabled = !o && !press.held;
      if (tick % 30 === 0) for (const w of place.pools || []) if (w.why && !w.told && hypot(me.pos[0] - w.x, me.pos[2] - w.z) < w.r + 1.7) { w.told = true; say(w.why); }
      if (tick % 10 === 0) {
        const g = people.find(p => p.watch && p.w), seen = g?.known, n = me.lean > .5 ? me.nook : null, eye = seen ? [g.w.pos[0], g.w.pos[1] + 1.6, g.w.pos[2]] : n ? [me.pos[0] + n.dir[0] * 7, me.pos[1] + 1.6, me.pos[2] + n.dir[2] * 7] : null;
        const h = M.hiding(place.space, me, eye ? [eye] : [], {grass: place.deep(me.pos[0], me.pos[2])}), t = [], st = (id, text, tone = '', badge = '') => t.push({id, text, tone, badge}), ac = h.bonus ? ` (+${h.bonus} CA y salv. DES)` : '', cover = h.level === 'total' ? 'cobertura total' : h.level === 'ninguna' ? '' : `cobertura ${h.level === 'media' ? '½' : '¾'}${ac}`;
        if(riding.current)st('caballo','Montado · '+(riding.current.speed<-.03?'Reversa':riding.current.blocked?'Obstáculo · retrocede':riding.gait.name)); else if (me.mode === 'swim') st('nada', me.under ? `Bajo el agua: ${me.who?.fish ? 'respiras aquí' : me.breath > 36000 ? 'no necesitas aire' : me.breath > 180 ? `aire para ${Math.floor(me.breath / 60)} minutos` : `aire para ${Math.ceil(me.breath)} s`}` : place.space.rough() ? 'Nadando en agua brava' : 'Nadando', me.under && me.breath < 15 ? 'bad' : '', me.under ? String(Math.ceil(me.breath)) : ''); else if (me.aloft) t.push(me.who.fly ? 'Volando' : 'Planeando'); else if (me.wet > .35) st('agua', 'El agua te frena'); else if (me.rest) st(me.rest.b >= 1 ? 'cama' : 'silla', me.rest.b >= 1 ? 'Acostado' : 'Sentado'); else if (me.prone > .5) st('pecho', 'Pecho a tierra: avanzas a la mitad'); else if (me.slim > .5) st('pasar', 'De lado, a media velocidad'); else if (me.low && !press.crouch) st('agacha', 'Agachado: techo bajo'); else if (me.balance > .5) st('peso', 'En equilibrio');
        const contract=red?.escortActive(hero.name);if(contract?.status==='escolta'&&contract.from===tag){const pct=Math.floor(Math.min(1,contract.credit/.45)*100),ready=red.escortReady({id:contract.id,player:hero.name,atExit:escortAtExit()});st('pie',ready?'Escolta · Viaja con la caravana':('Escolta · '+pct+'%'+(escortEvidence(contract.id)?.near?'':' · Acércate')),ready?'good':'');}else if(contract?.status==='reservada'&&contract.from===tag)st('pie','Escolta · Salida en '+Math.max(0,contract.depart-red.view().minute)+' min');else if(contract?.status==='destino'&&contract.to===tag)st('pie','Escolta · Verifica la descarga');
        if (cover && (n || h.sneak && seen)) st('escudo', cover[0].toUpperCase() + cover.slice(1), 'good', h.bonus ? '+' + h.bonus : ''); if (h.sneak && (boon().stealth || h.advantage && (seen || h.grass || n))) st('oculto', `Ventaja en Sigilo${boon().stealth ? ', por tu ropa élfica' : h.grass ? ', entre pasto alto' : ''}`, 'good'); else if (h.sneak && glow !== 'clara') st('luna', glow === 'tenue' ? 'En penumbra: te notan peor' : 'A oscuras');
        { const v = sky.view, w = `${v.name}, ${Math.round(v.temp)}°`, id = I.forSky(v); if (hourAt.textContent !== v.clock) hourAt.textContent = v.clock; if (hourIs.dataset.id !== id) { hourIs.dataset.id = id; hourIs.replaceChildren(I.icon(doc, id)); } hour.setAttribute('aria-label', `Tiempo y descanso: ${v.clock}, ${w}. ${Abrigo.NAMES[clima.level]}`); hour.title = w; hour.hidden = false; lampBtn.hidden = !mine.on && sky.level() === 'clara'; I.face(doc, lampBtn, 'farol', mine.on ? 'Apagar farol' : 'Encender farol', '', 'Farol'); lampBtn.setAttribute('aria-pressed', String(mine.on)); }
        if (mochila?.strain?.slow) st('bolsa', mochila.strain.text, mochila.strain.slow > 10 ? 'bad' : 'warn'); { const w = alcoba.status(); if (w) st('ropa', w, 'warn'); } for (const q of Abrigo.helps(me.perks, {snow: rules.mire < 1 && open(me.pos), ice: rules.ice, wet: rules.slick > 0, rain: sky.view.rain > .04 && open(me.pos)})) st(q.id, q.text, 'good'); if (sueno.sleepy) st('sueno', sueno.say(), 'warn'); chip.dataset.all = t.map(s => s.text).join(' · '); I.states(doc, chip, t);
        const can = !riding.current&&(press.peek || me.speed < .3 && me.canPeek(c.yaw + PI)); peekBtn.hidden = !can; hud.classList.toggle('peek', can); peekBtn.setAttribute('aria-pressed', String(press.peek)); low.disabled = me.mode !== 'ground' && me.mode !== 'swim'; if (me.mode === 'swim') I.face(doc, low, me.diving ? 'flota' : 'hunde', me.diving ? 'A flote' : 'Sumergirse', 'C', me.diving ? 'A flote' : 'Hundirse'); else if (me.lying) I.face(doc, low, 'agacha', 'Quedar agachado', 'C', 'Agachar'); else I.face(doc, low, 'agacha', 'Agacharse. Mantén para echarte pecho a tierra', 'C', press.crouch ? 'De pie' : 'Agachar'); opened(); hud.classList.toggle('hondo', view.camera.position.y < place.space.water(view.camera.position.x, view.camera.position.z));
      }
    }
    root.addEventListener('resize', () => view.size(), {signal}); view.size();
    // El mundo a pie se llena alrededor; al alejarse del centro de la ventana se arma otra ahí mismo.
    const abierto = map.abierto ? root.FHMundoAbierto.vida({spec: map, place, view, store: root.localStorage}) : null;
    // Un poblado levanta sus casas según dónde estás y a dónde miras; lo que queda atrás o lejos se suelta.
    const poblado = map.piezas ? root.FHMundoPobladoSitio.vida({place, view, piezas:map.piezas, pide:root.FHMundoPobladoSitio.pideA(map.poblado.sitio, modulesUrl, view.flat)}) : null;
    if (poblado) { const nombra = place.namedLocation; place.namedLocation = (p, antes) => nombra(p, antes) || root.FHMundoPobladoSitio.barrio(map.poblado, p[0], p[2]); let armado = false; poblado.listo.then(() => armado = true); signal?.addEventListener('abort', () => poblado.cerrar(), {once:true}); const sigue = () => { if (armado || !alive) return; for (let k = 0; k < 4; k++) poblado.paso(.25, ...(me ? [me.pos[0], me.pos[2]] : map.spawn)); root.setTimeout(sigue, 12); }; sigue(); }
    const sceneReady = wear(hero, false); root.requestAnimationFrame(frame); if (view.flat) say('Este navegador no tiene gráficos 3D: se ve una versión sencilla.', 'ya', {short: 'Vista sencilla'});
    // Cofres de la cueva: se abren con la acción de siempre y lo de adentro pasa a la bolsa.
    const emptied = new Set();
    function cofre() { return map.cave && me?.mode === 'ground' && !combate?.on ? map.cave.chests.find(c => !emptied.has(c.id) && abs(me.pos[1] - c.y) < 1 && hypot(me.pos[0] - c.x, me.pos[2] - c.z) < 1.5) || null : null; }
    // Los registros del drenaje: desde la calle se baja, desde abajo se sube.
    // Oro de prueba para comprar caballos y carretas: 1000 po, una sola vez por partida y sobre lo que ya traigas.
    if (Cab && market && !aparte && !root.localStorage.getItem('lumen.mundo.regalo')) {
      root.setTimeout(() => { if (!alive || root.localStorage.getItem('lumen.mundo.regalo')) return; market.purse += 100000; stow(); try { root.localStorage.setItem('lumen.mundo.regalo', '1'); } catch {} say('Traes 1000 po de prueba para caballos y carretas.', 'good'); }, 0);
    }
    const carretas = [], enCarro = () => me && carretas.find(k => k.gente.de(me)) || null;
    function ponCarreta(datos) {
      const o = map.abierto.origen; if (max(abs(datos.en[0] - o[0]), abs(datos.en[1] - o[1])) > place.bound - 8) return;
      carretas.push(Carro.crea({place, view, doc, hud, datos, origen: o, say: t => say(t)}));
    }
    // Alguien del lugar, visto como quien puede subir: se queda sentado hasta que lo bajen.
    const pasajero = p => p.pasaje ||= {nombre: String(p.name || 'quien pasa').split(',')[0], get pos() { return p.w.pos; }, get rest() { return p.w.rest; }, get mode() { return p.w.mode; }, get limbs() { return p.limbs; }, sit: s => p.w.sit(s), rise: () => p.w.rise(), alSubir: () => { p.aboard = true; }, alBajar: () => { p.aboard = false; }};
    const vecinos_ = () => people.filter(p => p.w && (p.aboard || p.w.mode === 'ground')).map(pasajero);
    function carreteo() {
      if (!Carro || !me) return;
      if (carretas.pendiente) { carretas.pendiente = false; for (const d of Carro.guardadas(root.localStorage)) ponCarreta(d); const k = aBordo && carretas.find(k => k.gente.van.length === 0 && Math.hypot(k.estado.x - me.pos[0], k.estado.z - me.pos[2]) < 6); if (k) k.sube(me, aBordo.i); aBordo = null; }
      for (const k of carretas) {
        const quien = k.gente.riendas, rig = quien && horses.active.get(k.caballo.id), l = quien === me ? limbs : quien?.limbs;
        if (rig && l && (quien === me ? me.mode : quien.mode) === 'rest') Trans.reins(rig, [l.where('HandR'), l.where('HandL')]);
        k.botones(me, vecinos_);
      }
    }
    carretas.pendiente = true;
    function establo() { return Cab && tienda && me?.mode === 'ground' && !combate?.on ? map.poblado?.establos?.find(q => hypot(me.pos[0] - q.x, me.pos[2] - q.z) < 3) || null : null; }
    // Lo que hay hoy en el establo: cada quien con sus estadísticas, y de ellas el precio.
    function vende(q) {
      const mios = new Set(Cab.propios(root.localStorage).map(a => a.id)), hay = Cab.oferta(`${map.poblado.sitio.id}.${Math.round(q.x)}`, {guerra: q.guardia}).filter(a => !mios.has(a.id));
      tienda.sheet(q.nombre || 'Establo', [el('p', 'm-words', `Traes ${T.coins(market.purse)}.`), ...hay.map(a => el('p', 'm-words', `${a.nombre} ${Cab.PELAJES[a.pelaje].nombre.toLowerCase()}: velocidad ${a.vel} pies, ${a.pg} PG, fuerza ${a.fue}, carga ${a.carga} lb. ${a.precio} po.`))],
        hay.map(a => [`${a.nombre.replace('Caballo de ', '')} · ${a.precio} po`, () => {
          const cp = a.precio * 100; if (market.purse < cp) return say('No te alcanza.', 'ya');
          market.purse -= cp; stow(); // Sale frente a la puerta, a lo largo de la pared.
          const en = [q.x + q.frente[0] * 3.4 + map.abierto.origen[0], q.z + q.frente[1] * 3.4 + map.abierto.origen[1], Math.atan2(q.lado[0], q.lado[1])]; Cab.compra(root.localStorage, a, en); adopta({...a, en}); drawer.hidden = true; say('Es tuyo. Te espera afuera del establo.', 'good');
        }]).concat(Object.entries(Carro.VENTA).filter(([t]) => t !== 'militar' || q.guardia).map(([tipo, [nombre, po]]) => [`${nombre} · ${po} po`, () => {
          const cp = po * 100; if (market.purse < cp) return say('No te alcanza.', 'ya');
          market.purse -= cp; stow(); const en = [q.x + q.frente[0] * 7 + map.abierto.origen[0], q.z + q.frente[1] * 7 + map.abierto.origen[1], Math.atan2(q.lado[0], q.lado[1])];
          ponCarreta(Carro.compra(root.localStorage, en, tipo)); drawer.hidden = true; say('Es tuya. Te espera frente al establo.', 'good');
        }])));
    }
    function registro() { return (hexContext?.baja || hexContext?.sube) && me?.mode === 'ground' && !combate?.on ? map.poblado?.registros?.find(q => hypot(me.pos[0] - q.x, me.pos[2] - q.z) < 1.3) || null : null; }
    function openChest(c) {
      reach([c.x, c.y + .5, c.z], {grab: () => { if (emptied.has(c.id)) return; emptied.add(c.id); market.purse += c.purse; for (const g in c.bag) market.bag[g] = (market.bag[g] || 0) + c.bag[g]; mochila?.gather && stow(); const got = [c.purse && T.coins(c.purse), ...Object.keys(c.bag).map(g => `${T.GOODS[g].name.toLowerCase()}${c.bag[g] > 1 ? ' ×' + c.bag[g] : ''}`)].filter(Boolean).join(', '), rest = c.look === 'restos'; say(`${rest ? 'Entre los restos hay' : 'En el cofre hay'} ${got || 'puro polvo'}.`, 'good', {short: `${rest ? 'Restos' : 'Cofre'} · ${c.purse ? T.coins(c.purse) : 'cosas'}`}); }});
    }
    const caveLog = () => [...emptied, ...Object.keys(estado.encounters).filter(k => estado.encounters[k] === 'gana')];
    // Lo ganado, gastado o perdido en una cueva, sobre la partida que esperaba arriba.
    function bringBack(now, was) {
      if (aparte || !market) return; market.purse = max(0, market.purse + now.purse - was.purse);
      for (const g of new Set([...Object.keys(now.bag), ...Object.keys(was.bag)])) { const n = (market.bag[g] || 0) + (now.bag[g] || 0) - (was.bag[g] || 0); if (n > 0) market.bag[g] = n; else delete market.bag[g]; }
      bodies[hero.name] = JSON.parse(JSON.stringify(now.life)); vida_ = null; life(); stow(); keep();
    }
    function routeSnapshot() {
      return JSON.parse(JSON.stringify({hero, life:life().save(), purse:market?.purse ?? 0, bag:market?.bag || {},
        pack:mochila?.pack.save(), gear:alcoba.gear?.save(), wear:alcoba.ropa(hero),
        sky:{...sky.save(),clock:{...sky.game.clock},sueno:sueno.save(),quiet,lantern:mine.on}}));
    }
    if (map.abierto) root.setTimeout(() => { if (alive) escogeInicio(); }, 0);
    const api = {poblado, get medida() { return medida; }, helper, marcha, granja, rebano, get caravanArrived(){return convoy && red.escortActive(hero.name)?.status==='destino';},routeSnapshot,pozos, arado, doblez, place, view, sobre, map, market, hogar, tienda, mochila, trade, folk, faena, alcoba, get labor() { return labor; }, servicio, vajilla, get posadas() { return posadas; }, caveLog, bringBack, cofre, get hero() { return hero; }, get me() { return me; }, get body() { return body; }, get limbs() { return limbs; }, people, press, keys, get live() { return alive; }, get mounted(){return !!riding.current;},disallowRide, sky, trato, sueno, rest, wake, here, light, lamps, almanac, get rules() { return rules; }, get glow() { return glow; }, noise, aforo, talk, swap, throwSpell, hitOut, pull, panel, wear, combate, get alarma() { return alarma; }, estado, life, keep, download, upload, bienes, vecinos, get ley() { return ley; }, red, party, allies, travelWorld, worldSession, routeContext, hexContext, openAtlas, sceneReady, suspendAtlasScene(value) {
      pausedForAtlas = hexLocalLocked || value;
      if (value) { keys.clear(); touch.x = touch.z = 0; }
      else if (!committed && !hexLocalLocked) { committed = true; if (!aparte) { write(hero); party?.wear(shown_()); } }
    }, stop(save = true) {
      try { if (alive && save) keep(); }
      finally {
        alive = false;
        try { hexTrip?.close(); } catch {}
        try { disposeRestoredHex(api); }
        catch (error) { console.warn('[Lumen atlas] cerrar restauración', error); }
        finally { for (const node of locked) node.inert = false; }
      }
      asked++; dropVehicle(); for (const k of carretas.splice(0)) k.dispose(); horses.dispose(); if(dockCargo){view.unmodel(dockCargo);dockCargo=null;} combate.dispose(); lanzar?.dispose(); resguardo?.dispose(); ley?.dispose(); vajilla.dispose(); servicio.dispose(); ends.abort(); sound?.dispose(); for (const y of yards) y.stop(); pozos.dispose(); marcha?.dispose(); arado?.dispose(); rebano?.dispose(); doblez?.dispose(); view.dispose(); }}; const go = !hexLocalLocked && !aparte && new URLSearchParams(root.location.search).get('zona'); if (go) { const t = root.setInterval(() => { if (!me) return; root.clearInterval(t); const s = map.signs.find(v => v[0].toLowerCase().startsWith(go.toLowerCase())); if (s) travel(s[1], s[2], s[3]); }, 200); }
    if (saved) root.setTimeout(async () => {
      if (!alive || root.FHMundo !== api) return;
      if (taggedRestore) {
        const controller = new AbortController();
        const abortLoad = () => controller.abort();
        let handle;
        try {
          api.suspendAtlasScene(true);
          ends.signal.addEventListener('abort', abortLoad, {once:true});
          try {
            handle = await restoreTaggedWorld(saved, {
              clock: sky.game.clock, market: {purse: 1500, bag: {}}, signal: controller.signal
            });
          } finally {
            ends.signal.removeEventListener('abort', abortLoad);
          }
          if (!alive || root.FHMundo !== api) {
            handle.dispose();
            return;
          }
          restoredHexHandles.set(api, handle);
          const {session} = handle;
          const snap = session.hexSnapshot();
          const anchored = anchoredHex(snap, session);
          if (anchored) await visitWorld(session, {restoring:true});
          else await resumeTaggedTravel(handle);
          handle = null;
        } catch (error) {
          if (alive && root.FHMundo === api) {
            api.suspendAtlasScene(true);
            say(error.message, 'bad');
          }
        } finally {
          if (handle && restoredHexHandles.get(api) === handle) disposeRestoredHex(api);
        }
        return;
      }
      try {
        const session = await root.FHMundoMapaUI.openCampaign(saved.mode, {restoreId: saved.worldId,
          clock: () => sky.game.clock, traveler: () => ({purse: 1500, bag: {}})});
        if (alive && root.FHMundo === api) await visit(null, {session});
      } catch (error) { if (alive) say(error.message, 'bad'); }
    }, 0);
    return api;
  }
  root.FHMundoJuego = Object.freeze({viajeViejo, pasaAlMundo, start, visit, visitRoute, cancelRoute, completeRoute, READY, KEY, buildGraphPilotSpec});
})(typeof window !== 'undefined' ? window : globalThis);
