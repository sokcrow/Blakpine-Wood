/* Blakpine Wood — generador procedural de aldeas pequeñas (mapa D&D de un piso).
 * Produce un proyecto completo: claro en el bosque procedural, plaza empedrada con pozo,
 * mercado y cambista, cuatro calles, lotes con casas y oficios, campos, ruta de patrulla
 * y una lista de pobladores (map.dndPopulation) con casa, trabajo y rol ya asignados.
 * Todo es determinista a partir de la semilla. Coordenadas en casillas (1 casilla = 5 ft).
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FHVillageGen = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const SIZE = 64, C = 32, ROAD = 3, PLAZA = 12, MAX_POPULATION = 22;
  const FT = 5;
  // Medidas de catálogo (pies) → casillas.
  const MODELS = {
    cama_paja_medieval: [3.4, 6.4], mesa_taberna_medieval: [6.2, 3], banco_largo_medieval: [6, 1.6], baul_viaje_medieval: [2.6, 1.7],
    barril_madera_medieval: [2.5, 2.5], arcon_reforzado_medieval: [3.6, 2.2], estanteria_madera_medieval: [4.5, 1.65], mesa_pequena: [2.5, 2.5],
    tonel_bodega_medieval: [5.1, 3.4], brasero_medieval: [2.5, 2.5], chimenea_medieval: [4.2, 2.1], silla_madera: [1.75, 1.75]
  };
  const LIGHTS = {brasero_medieval: {lightKind: 'brazier', radius: 20, dim: 10, fuel: 180, height: 2.25}, chimenea_medieval: {lightKind: 'fireplace', radius: 20, dim: 10, fuel: 240, height: 4}};

  function rng(seed) {
    let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    let a = h >>> 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  /* El guardado de la partida se identifica por la fecha del mapa: cada aldea necesita la suya
   * para no abrir la partida de otra. Sale de la semilla, así la misma aldea conserva su guardado. */
  function mapDate(...parts) { let h = 2166136261; for (const c of 'aldea|' + parts.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return new Date(Date.UTC(2001, 0, 1) + (h >>> 0) * 1000).toISOString(); }
  const overlap = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;

  /* Lotes candidatos a ambos lados de las cuatro calles. face = lado de la puerta. */
  function lots() {
    const out = [], W = 7, D = 6, r0 = C - Math.floor(ROAD / 2), r1 = r0 + ROAD, p0 = C - PLAZA / 2, p1 = C + PLAZA / 2;
    for (let k = 0; k < 3; k++) {
      const near = 2 + k * (W + 2);
      // calle este-oeste: casas al norte (puerta S) y al sur (puerta N)
      for (const x of [p1 + near, p0 - near - W]) {
        out.push({x, y: r0 - 1 - D, w: W, h: D, face: 'S'});
        out.push({x, y: r1 + 1, w: W, h: D, face: 'N'});
      }
      // calle norte-sur: casas al oeste (puerta E) y al este (puerta W)
      for (const y of [p1 + near, p0 - near - W]) {
        out.push({x: r0 - 1 - D, y, w: D, h: W, face: 'E'});
        out.push({x: r1 + 1, y, w: D, h: W, face: 'W'});
      }
    }
    return out.filter(l => l.x >= 3 && l.y >= 3 && l.x + l.w <= SIZE - 3 && l.y + l.h <= SIZE - 3);
  }

  /* Coordenadas locales de un edificio: u a lo largo de la fachada, v hacia dentro desde la puerta. */
  function frame(lot) {
    const along = lot.face === 'S' || lot.face === 'N' ? lot.w : lot.h, depth = lot.face === 'S' || lot.face === 'N' ? lot.h : lot.w;
    const at = (u, v) => lot.face === 'S' ? {x: lot.x + u, y: lot.y + lot.h - v} : lot.face === 'N' ? {x: lot.x + lot.w - u, y: lot.y + v}
      : lot.face === 'E' ? {x: lot.x + lot.w - v, y: lot.y + lot.h - u} : {x: lot.x + v, y: lot.y + u};
    // Rotación para que el frente del mueble mire hacia la puerta.
    const rot = {S: 0, N: 180, E: 270, W: 90}[lot.face];
    return {along, depth, at, rot};
  }

  function generate(opts = {}) {
    const seed = String(opts.seed ?? 'aldea-1').slice(0, 80), R = rng(seed);
    const houseCount = Math.max(2, Math.min(10, Math.round(Number(opts.houses) || 5)));
    const name = String(opts.name || 'Aldea de ' + ['Robledal', 'Pinoscuro', 'Valdeniebla', 'Brezal', 'Fuentehonda', 'Colmenar'][Math.floor(R() * 6)]).slice(0, 60);
    const items = [], population = [];
    let n = 0;
    const id = p => p + '_' + (++n);
    const furniture = (modelId, x, y, rotation, extra = {}) => {
      const [wf, df] = MODELS[modelId], L = LIGHTS[modelId];
      const it = {id: id(modelId.split('_')[0]), type: L ? 'light_fixture' : 'misc', modelId, x: +x.toFixed(2), y: +y.toFixed(2), w: +(wf / FT).toFixed(2), h: +(df / FT).toFixed(2), rotation, blocksMovement: true, ...extra};
      if (L) Object.assign(it, {lightKind: L.lightKind, lightOn: true, lightFuelMinutes: L.fuel, lightRadiusFt: L.radius, lightDimFalloffFt: L.dim, beamAngleDeg: 360, heightFt: L.height, placement: 'floor',
        interact: it.interact || {id: 'usar_' + it.id, verb: 'use', label: 'Usar ' + (extra.label || 'luz'), effects: []}});
      items.push(it); return it;
    };
    // Suelo: claro, plaza y calles. Las zonas apartan árboles y aplanan el relieve.
    items.push({id: 'claro', type: 'grass', x: 4, y: 4, w: SIZE - 8, h: SIZE - 8, label: 'Claro de ' + name});
    // Agua: río con puente (la calle lo cruza), lago o costa. Los lotes y campos la esquivan.
    const WATERS = ['river', 'lake', 'coast', 'none'];
    const waterMode = WATERS.includes(opts.water) ? opts.water : WATERS[Math.floor(R() * 3)];
    const waters = [];
    if (waterMode === 'river') {
      const south = R() < 0.5, y = south ? SIZE - 13 : 8;
      waters.push({id: 'rio', type: 'water', waterKind: 'river', x: 0, y, w: SIZE, h: 5, depthFt: 6, flow: {x: R() < 0.5 ? 1 : -1, y: 0}, flowFtPerRound: 10, label: 'Río'});
    } else if (waterMode === 'lake') {
      const qx = R() < 0.5 ? 0 : 1, qy = R() < 0.5 ? 0 : 1, w = 11, h = 8;
      waters.push({id: 'lago', type: 'water', waterKind: 'lake', x: qx ? SIZE - 6 - w : 6, y: qy ? SIZE - 6 - h : 6, w, h, depthFt: 8, label: 'Lago'});
    } else if (waterMode === 'coast') {
      const east = R() < 0.5;
      waters.push(east ? {id: 'costa', type: 'water', waterKind: 'sea', x: SIZE - 8, y: 0, w: 8, h: SIZE, depthFt: 12, label: 'Costa'}
        : {id: 'costa', type: 'water', waterKind: 'sea', x: 0, y: SIZE - 8, w: SIZE, h: 8, depthFt: 12, label: 'Costa'});
    }
    items.push(...waters);
    const wet = r => waters.some(w => overlap(w, r, 1));
    const r0 = C - Math.floor(ROAD / 2);
    items.push({id: 'plaza', type: 'cobblestone', x: C - PLAZA / 2, y: C - PLAZA / 2, w: PLAZA, h: PLAZA, label: 'Plaza'});
    items.push({id: 'calle_eo', type: 'cobblestone', x: 2, y: r0, w: SIZE - 4, h: ROAD, label: 'Calle mayor'});
    items.push({id: 'calle_ns', type: 'cobblestone', x: r0, y: 2, w: ROAD, h: SIZE - 4, label: 'Calle del pozo'});
    // Plaza: pozo, puesto del mercado y cambista; braseros en las esquinas.
    furniture('barril_madera_medieval', C + 0.5, C + 0.5, 0, {label: 'Pozo', lifePlace: {kind: 'water'}});
    // Donde se junta la gente cuando no trabaja.
    furniture('banco_largo_medieval', C - 0.5, C + 3.4, 0, {label: 'Banco de la plaza', lifePlace: {kind: 'social'}});
    furniture('mesa_taberna_medieval', C - 3.5, C - 4, 0, {label: 'Puesto del mercado', shop: {vendor: 'market'}});
    furniture('mesa_pequena', C + 4, C - 4, 0, {label: 'Cambista', shop: {vendor: 'changer', fee: 0.05}});
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) furniture('brasero_medieval', C + dx * (PLAZA / 2 - 0.8), C + dy * (PLAZA / 2 - 0.8), 0, {label: 'Brasero de la plaza'});
    // Ruta de patrulla: braseros en las entradas de la aldea.
    const gates = [[C, 4], [SIZE - 4, C], [C, SIZE - 4], [4, C]];
    // Una entrada que cae en el agua se mueve hacia la plaza hasta tierra firme.
    for (const g of gates) while (waters.some(w => g[0] >= w.x - 1 && g[0] <= w.x + w.w + 1 && g[1] >= w.y - 1 && g[1] <= w.y + w.h + 1)) { g[0] += Math.sign(C - g[0]); g[1] += Math.sign(C - g[1]); }
    gates.forEach(([x, y], i) => furniture('brasero_medieval', x + (i % 2 ? 0 : 2.2), y + (i % 2 ? 2.2 : 0), 0, {label: 'Brasero de la entrada', lifePlace: {kind: 'patrol', group: 'aldea', order: i + 1}}));

    // Edificios en lotes barajados.
    const candidates = lots(), used = [], plazaRect = {x: C - PLAZA / 2, y: C - PLAZA / 2, w: PLAZA, h: PLAZA};
    for (let i = candidates.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [candidates[i], candidates[j]] = [candidates[j], candidates[i]]; }
    const program = ['tavern', 'smithy', 'barracks', 'granary', 'artificer', ...Array(houseCount).fill('house')];
    const buildings = [];
    for (const kind of program) {
      const lot = candidates.find(l => !used.some(u => overlap(u, l, 1)) && !overlap(l, plazaRect, 0) && !wet(l));
      if (!lot) break;
      used.push(lot);
      buildings.push(build(kind, lot));
    }

    function build(kind, lot) {
      const f = frame(lot), bid = id(kind), names = {tavern: 'Taberna', smithy: 'Herrería', barracks: 'Cuartel de la guardia', granary: 'Granero', artificer: 'Taller de artífices', house: 'Casa'};
      const label = kind === 'house' ? 'Casa ' + (buildings.filter(b => b.kind === 'house').length + 1) : names[kind];
      items.push({id: bid, type: 'room', x: lot.x, y: lot.y, w: lot.w, h: lot.h, label, roomId: bid, zoneId: '', blocksViewOutside: true});
      // Muros exteriores (pared roja): su contorno cerrado genera la losa y el tejado a dos aguas.
      // La puerta lleva roofBoundary para que el hueco no rompa el contorno del techo.
      const corners = [{x: lot.x, y: lot.y}, {x: lot.x + lot.w, y: lot.y}, {x: lot.x + lot.w, y: lot.y + lot.h}, {x: lot.x, y: lot.y + lot.h}];
      const sides = {N: [0, 1], E: [1, 2], S: [2, 3], W: [3, 0]};
      for (const [side, [i, j]] of Object.entries(sides)) {
        const a = corners[i], b = corners[j];
        if (side !== lot.face) { items.push({id: id('muro'), type: 'red_wall', a, b, heightFt: 10, widthFt: 0}); continue; }
        const len = Math.hypot(b.x - a.x, b.y - a.y), mid = Math.floor(len / 2), ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
        const p = t => ({x: a.x + ux * t, y: a.y + uy * t});
        items.push({id: id('muro'), type: 'red_wall', a, b: p(mid), heightFt: 10, widthFt: 0});
        items.push({id: id('puerta'), type: 'door', a: p(mid), b: p(mid + 1), heightFt: 7, widthFt: 3, open: false, locked: false, doorRole: 'entrance', roofBoundary: true, label: 'Puerta: ' + label});
        items.push({id: id('muro'), type: 'red_wall', a: p(mid + 1), b, heightFt: 10, widthFt: 0});
      }
      const put = (model, u, v, extra = {}, turn = 0) => { const p = f.at(u, v); return furniture(model, p.x, p.y, (f.rot + turn) % 360, {roomId: bid, ...extra}); };
      const A = f.along, D = f.depth, b = {kind, id: bid, label, lot};
      if (kind === 'house') {
        const tag = 'vecino_' + (buildings.filter(x => x.kind === 'house').length + 1);
        b.home = put('cama_paja_medieval', 1.1, D - 1.4, {label: 'Cama de ' + label, lifePlace: {kind: 'home', owner: tag}}).id;
        put('mesa_pequena', A / 2, D / 2, {label: 'Mesa'});
        put('baul_viaje_medieval', A - 1.2, D - 0.7, {label: 'Baúl de ' + label});
        put('chimenea_medieval', A - 1.6, 0.6, {label: 'Hogar de ' + label});
        b.tag = tag; b.residents = 1 + Math.floor(R() * 2);
      } else if (kind === 'tavern') {
        put('mesa_taberna_medieval', A / 2, 2.2, {label: 'Barra de la taberna', shop: {vendor: 'tavern'}});
        b.food = put('tonel_bodega_medieval', A - 1.4, D - 1.1, {label: 'Despensa de la taberna', lifePlace: {kind: 'food', stock: 30}}).id;
        b.work = put('barril_madera_medieval', 1, D - 1, {label: 'Barril de cerveza', lifePlace: {kind: 'work'}}).id;
        put('banco_largo_medieval', A / 2, 3.6, {label: 'Banco'});
        put('chimenea_medieval', A / 2, D - 0.6, {label: 'Chimenea'}, 180);
      } else if (kind === 'smithy') {
        put('mesa_pequena', A / 2, 1.8, {label: 'Mostrador del gremio de artesanos', shop: {vendor: 'artisan_guild'}});
        b.work = put('brasero_medieval', 1.4, D - 1.4, {label: 'Fragua', lifePlace: {kind: 'work', guild: true}}).id;
        put('estanteria_madera_medieval', A - 1.4, D - 0.5, {label: 'Herramientas'});
      } else if (kind === 'artificer') {
        put('mesa_pequena', A / 2, 1.8, {label: 'Mostrador del gremio de artífices', shop: {vendor: 'artificer_guild'}});
        b.work = put('mesa_taberna_medieval', A / 2, D - 1.3, {label: 'Banco de trabajo arcano', lifePlace: {kind: 'work', guild: true}}).id;
        put('estanteria_madera_medieval', 1.2, D - 0.5, {label: 'Reactivos'});
      } else if (kind === 'granary') {
        b.food = put('tonel_bodega_medieval', A / 2, D - 1.2, {label: 'Granero', lifePlace: {kind: 'food', stock: 12}}).id;
        put('barril_madera_medieval', 1, D - 1, {label: 'Saco de grano'});
        put('barril_madera_medieval', A - 1, D - 1, {label: 'Saco de grano'});
      } else if (kind === 'barracks') {
        b.home = put('arcon_reforzado_medieval', A - 1.3, D - 0.8, {label: 'Arcón del cuartel', lifePlace: {kind: 'barracks', group: 'aldea'}}).id;
        for (let i = 0; i < 3; i++) put('cama_paja_medieval', 0.8 + i * 1.0, D - 1.6, {label: 'Catre'});
        const door = f.at(A / 2 + 1.6, -0.9);
        b.post = furniture('brasero_medieval', door.x, door.y, 0, {label: 'Puesto de guardia', lifePlace: {kind: 'post', group: 'aldea'}}).id;
      }
      return b;
    }

    // Campos de cultivo en las esquinas libres del claro.
    const fields = [];
    for (const [qx, qy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      for (let t = 0; t < 12 && fields.length < 4; t++) {
        const w = 7 + Math.floor(R() * 3), h = 5 + Math.floor(R() * 2);
        const x = qx ? C + 4 + Math.floor(R() * (SIZE / 2 - 12 - w)) : 6 + Math.floor(R() * (SIZE / 2 - 12 - w));
        const y = qy ? C + 4 + Math.floor(R() * (SIZE / 2 - 12 - h)) : 6 + Math.floor(R() * (SIZE / 2 - 12 - h));
        const r = {x, y, w, h};
        const roads = [{x: 2, y: r0, w: SIZE - 4, h: ROAD}, {x: r0, y: 2, w: ROAD, h: SIZE - 4}];
        if (wet(r) || used.some(u => overlap(u, r, 1)) || roads.some(q => overlap(q, r, 1)) || fields.some(q => overlap(q, r, 1)) || overlap(r, plazaRect, 1)) continue;
        const fid = id('campo');
        items.push({id: fid, type: 'dirt', x, y, w, h, label: 'Campo de cultivo', lifePlace: {kind: 'field', diet: 'herbivore'}});
        fields.push({...r, id: fid});
        break;
      }
    }

    // Pobladores: cada casa con 1–2 vecinos; trabajos repartidos; guardias del cuartel.
    const jobs = [...buildings.filter(b => b.work).map(b => ({id: b.work, trade: b.kind})), ...fields.map(f => ({id: f.id, trade: 'field'}))];
    let j = 0;
    for (const h of buildings.filter(b => b.kind === 'house')) for (let k = 0; k < h.residents; k++) {
      const work = jobs.length ? jobs[j++ % jobs.length] : undefined;
      population.push({bestiaryId: 'commoner', relation: 'neutral', at: h.home, life: {role: 'villager', tag: h.tag + (k ? '_' + (k + 1) : ''), home: h.home, ...(work ? {work: work.id, trade: work.trade} : {}), ...(work?.trade === 'tavern' ? {workFrom: 600, workTo: 1320} : {})}});
    }
    const barracks = buildings.find(b => b.kind === 'barracks');
    if (barracks) for (let k = 0; k < 3; k++) population.push({bestiaryId: 'guard', relation: 'neutral', at: barracks.home, life: {role: 'guard', tag: 'guardia_' + (k + 1), group: 'aldea', home: barracks.home, post: barracks.post}});
    for (const f of fields.slice(0, 2)) population.push({bestiaryId: 'deer', relation: 'neutral', at: f.id, life: {role: 'beast', diet: 'herbivore'}});

    // El motor admite hasta 24 criaturas: guardias primero, luego bestias y vecinos.
    const order = {guard: 0, beast: 1, villager: 2};
    population.sort((a, b) => order[a.life.role] - order[b.life.role]);
    population.splice(MAX_POPULATION);
    const spawn = {id: 'spawn_aldea', type: 'spawn', x: C - PLAZA / 2 - 3, y: C + 0.5, w: 0.4, h: 0.4, blocksMovement: false};
    items.push(spawn);
    const floorId = 'aldea';
    return {
      schema: 'forest-horror-map-v1', version: 1, title: name, createdAt: mapDate(seed, houseCount, waterMode),
      units: {gridPx: 70, columns: SIZE, rows: SIZE, fitGridToImage: false, feetPerCell: 5, metersPerCell: 1.524, snapCell: 1, originPx: {x: 0, y: 0}},
      itemDefs: [], mainFloorId: floorId,
      environment: {enabled: true, version: 1, terrain: {seed: seed + '-relieve', amplitudeM: 1.2, wavelengthM: 65, transitionM: 8, meshStepM: 1.5}, forest: {seed: seed + '-bosque', density: 0.65, spacingM: 5, sectorM: 24}},
      floors: [{id: floorId, name, elevationFt: 0, ceilingHeightFt: 10, reference: null, roof: {enabled: true, shape: 'gable', ridgeAxis: 'auto', riseFt: 6, coverColor: '#7A5A34', chimneyFt: 3}, items}],
      initialGameState: {flags: {}, inventory: [], clock: {year: 2026, month: 6, day: 1, minutes: 7 * 60}, player: {floorId, x: spawn.x * 1.524, z: spawn.y * 1.524}},
      dndPopulation: population, dndStory: {id: 'testigo', place: 'el bosque', spots: []},
      notes: 'Aldea generada · semilla «' + seed + '» · ' + buildings.length + ' edificios, ' + fields.length + ' campos, ' + population.length + ' pobladores.' + (waters.length ? ' Agua: ' + waters.map(w => w.label).join(', ') + '.' : '')
    };
  }

  return Object.freeze({SIZE, generate, lots});
});
