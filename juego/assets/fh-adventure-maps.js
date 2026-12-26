/* Lumen — aventuras listas para jugar: mazmorra, taberna y emboscada en el bosque.
 * Generador puro y determinista (misma semilla, mismo mapa). Coordenadas en casillas de 5 ft.
 * Los habitantes viajan en map.dndPopulation con su posición, y el motor los coloca al empezar.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FHAdventureMaps = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const FT = 5;
  const MODELS = {
    cama_paja_medieval: [3.4, 6.4], mesa_taberna_medieval: [6.2, 3], banco_largo_medieval: [6, 1.6], baul_viaje_medieval: [2.6, 1.7],
    barril_madera_medieval: [2.5, 2.5], arcon_reforzado_medieval: [3.6, 2.2], estanteria_madera_medieval: [4.5, 1.65], armario_rustico_medieval: [4.2, 2.3],
    tonel_bodega_medieval: [5.1, 3.4], brasero_medieval: [2.5, 2.5], chimenea_medieval: [4.2, 2.1], fogata_medieval: [4, 4], candelabro_medieval: [2.2, 1.4], cristal_magico_medieval: [2.1, 2.1]
  };
  const LIGHTS = {
    brasero_medieval: ['brazier', 180, 20, 10, 2.25], chimenea_medieval: ['fireplace', 240, 20, 10, 4], fogata_medieval: ['campfire', 120, 25, 15, 0.85],
    candelabro_medieval: ['candelabrum', 180, 10, 5, 3.5], cristal_magico_medieval: ['magic_crystal', null, 30, 15, 2.8]
  };
  // XP por personaje para un encuentro medio (5e 2014), niveles 1 a 20.
  const MEDIUM_XP = [50, 100, 150, 250, 500, 600, 750, 900, 1100, 1200, 1600, 2000, 2200, 2500, 2800, 3200, 3900, 4200, 4900, 5700];
  // id del bestiario y su XP, de menor a mayor.
  const THEMES = {
    goblins: {name: 'Guarida goblin', titles: ['Cubil de Colmillo Roto', 'Madriguera de los Tuertos', 'Cuevas de Uñasucia'], boss: 'Jefe', foes: [['goblin', 50], ['wolf', 50], ['hobgoblin', 100], ['bugbear', 200], ['ogre', 450], ['ettin', 1100], ['troll', 1800], ['stone-giant', 2900], ['fire-giant', 5000]]},
    undead: {name: 'Cripta', titles: ['Cripta de los Sin Nombre', 'Osario de Valdeniebla', 'Tumba del Alba Muerta'], boss: 'Señor', foes: [['zombie', 50], ['skeleton', 50], ['shadow', 100], ['ghoul', 200], ['ghast', 450], ['wight', 700], ['wraith', 1800], ['vampire-spawn', 1800], ['mummy-lord', 13000]]},
    cult: {name: 'Santuario oculto', titles: ['Santuario del Ojo Cerrado', 'Capilla del Eco', 'Templo de la Lengua Negra'], boss: 'Maestre', foes: [['cultist', 25], ['acolyte', 50], ['thug', 100], ['cult-fanatic', 450], ['knight', 700], ['mage', 2300], ['assassin', 3900], ['archmage', 8400]]},
    beasts: {name: 'Nido', titles: ['Nido de Seda', 'Túneles Roídos', 'Hondonada de los Aguijones'], boss: 'Reina', foes: [['giant-rat', 25], ['stirge', 25], ['swarm-of-rats', 50], ['worg', 100], ['giant-spider', 200], ['ettercap', 450], ['phase-spider', 700], ['giant-scorpion', 700]]},
    bandits: {name: 'Escondite de bandidos', titles: ['Bodega de los Descalzos', 'Mina de Tres Dedos', 'Sótanos del Peaje'], boss: 'Capitán', foes: [['bandit', 25], ['scout', 100], ['thug', 100], ['spy', 200], ['bandit-captain', 450], ['veteran', 700], ['gladiator', 1800], ['assassin', 3900]]}
  };

  function hash(text) { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
  function rng(seed) {
    let a = hash(seed);
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  /* La partida se guarda por mapa (createdAt): cada semilla necesita su propia fecha o dos
   * aventuras distintas compartirían guardado. */
  const mapDate = key => new Date(Date.UTC(2001, 0, 1) + hash(key) * 1000).toISOString();
  const multiplier = n => n <= 1 ? 1 : n === 2 ? 1.5 : n <= 6 ? 2 : n <= 10 ? 2.5 : 3;

  /* Encuentro que cabe en el presupuesto: elige una criatura posible y repite hasta llenarlo. */
  function encounter(foes, budget, R, max = 6) {
    const fits = foes.filter(([, xp]) => xp <= budget);
    if (!fits.length) return [foes[0][0]];
    // Preferir criaturas acordes: ni una multitud de ratas para héroes de nivel alto ni siempre la mayor.
    const good = fits.filter(([, xp]) => xp * max * multiplier(max) >= budget * 0.5), pool = good.length ? good : fits.slice(-2);
    const [id, xp] = pool[Math.floor(R() * pool.length)];
    let n = 1; while (n < max && xp * (n + 1) * multiplier(n + 1) <= budget * 1.1) n++;
    return Array(n).fill(id);
  }
  // Un grupo con jefe: alguien más fuerte que los demás y su escolta, dentro del mismo presupuesto.
  function squad(foes, budget, R, max = 6) {
    const chiefs = foes.filter(([, xp]) => xp >= budget * .2 && xp <= budget * .7).sort((a, b) => b[1] - a[1]).slice(0, 2);
    for (const [id, xp] of R() < .5 ? chiefs : chiefs.reverse()) {
      const minions = foes.filter(f => f[1] < xp && f[1] * max >= xp * .4), good = minions.filter(f => (xp + f[1]) * multiplier(2) <= budget * 1.1);
      if (!good.length) continue;
      const [other, cost] = good[Math.floor(R() * good.length)];
      let n = 1; while (n + 1 < max && (xp + cost * (n + 1)) * multiplier(n + 2) <= budget * 1.1) n++;
      return [id, ...Array(n).fill(other)];
    }
    return encounter(foes, budget, R, max);
  }
  function budgetFor(level, players) { const l = Math.max(1, Math.min(20, Math.round(level) || 1)), p = Math.max(1, Math.min(8, Math.round(players) || 1)); return MEDIUM_XP[l - 1] * p; }

  function builder() {
    const items = [], population = []; let n = 0;
    const id = p => p + '_' + (++n);
    function furniture(modelId, x, y, rotation = 0, extra = {}) {
      const [wf, df] = MODELS[modelId], L = LIGHTS[modelId];
      const it = {id: id(modelId.split('_')[0]), type: L ? 'light_fixture' : 'misc', modelId, x: +x.toFixed(2), y: +y.toFixed(2), w: +(wf / FT).toFixed(2), h: +(df / FT).toFixed(2), rotation, blocksMovement: true, ...extra};
      if (L) {
        Object.assign(it, {lightKind: L[0], lightOn: true, lightFuelMinutes: L[1], lightRadiusFt: L[2], lightDimFalloffFt: L[3], beamAngleDeg: 360, heightFt: L[4], placement: 'floor',
          interact: it.interact || {id: 'usar_' + it.id, verb: 'use', label: 'Usar ' + (extra.label || 'luz'), effects: []}});
      }
      items.push(it); return it;
    }
    const creature = (bestiaryId, relation, x, y, extra = {}) => { population.push({bestiaryId, relation, pos: {x: +x.toFixed(2), y: +y.toFixed(2)}, ...extra}); };
    return {items, population, id, furniture, creature};
  }
  function finish(b, {kind, seed, title, size, floorName, spawn, environment, roof, notes, minutes = 9 * 60, options, story}) {
    const floorId = 'planta';
    b.items.push({id: 'spawn_aventura', type: 'spawn', x: spawn.x, y: spawn.y, w: 0.4, h: 0.4, blocksMovement: false});
    return {
      schema: 'forest-horror-map-v1', version: 1, title, createdAt: mapDate(kind + '|' + seed + '|' + JSON.stringify(options || {})),
      units: {gridPx: 70, columns: size.w, rows: size.h, fitGridToImage: false, feetPerCell: 5, metersPerCell: 1.524, snapCell: 1, originPx: {x: 0, y: 0}},
      itemDefs: [], mainFloorId: floorId, ...(environment ? {environment} : {}),
      floors: [{id: floorId, name: floorName, elevationFt: 0, ceilingHeightFt: 10, reference: null, roof: roof || {enabled: false}, items: b.items}],
      initialGameState: {flags: {}, inventory: [], clock: {year: 2026, month: 6, day: 1, minutes}, player: {floorId, x: spawn.x * 1.524, z: spawn.y * 1.524}},
      dndPopulation: b.population, ...(story ? {dndStory: story} : {}), notes
    };
  }

  /* —— Mazmorra —— salas en una retícula de sectores unidas por un árbol y algún atajo. */
  function dungeon(opts = {}) {
    const seed = String(opts.seed ?? 'mazmorra-1').slice(0, 80), R = rng('mazmorra|' + seed), pick = a => a[Math.floor(R() * a.length)];
    const themeId = THEMES[opts.theme] ? opts.theme : pick(Object.keys(THEMES)), theme = THEMES[themeId];
    const wanted = Math.max(3, Math.min(9, Math.round(Number(opts.rooms) || 6)));
    const SECTOR = 13, GRID = 3, W = SECTOR * GRID + 2, H = W, budget = budgetFor(opts.level, opts.players);
    const grid = Array.from({length: H}, () => new Int16Array(W)), at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : grid[y][x];
    // Sectores en orden de crecimiento: cada sala nueva toca una anterior.
    const chosen = [pick([[0, 0], [2, 0], [0, 2], [2, 2]])], links = [];
    const near = ([x, y]) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([a, c]) => a >= 0 && c >= 0 && a < GRID && c < GRID);
    const index = p => chosen.findIndex(c => c[0] === p[0] && c[1] === p[1]);
    while (chosen.length < wanted) {
      const open = chosen.flatMap((c, i) => near(c).filter(p => index(p) < 0).map(p => [i, p]));
      const recent = open.filter(([i]) => i >= chosen.length - 2), [from, next] = pick(recent.length && R() < 0.7 ? recent : open);
      chosen.push(next); links.push([from, chosen.length - 1]);
    }
    for (let i = 0; i < chosen.length; i++) for (const p of near(chosen[i])) { const j = index(p); if (j > i && !links.some(l => l[0] === i && l[1] === j) && R() < 0.18) links.push([i, j]); }
    const rooms = chosen.map(([sx, sy], i) => {
      const w = 6 + Math.floor(R() * 4), h = 6 + Math.floor(R() * 4);
      const x = 1 + sx * SECTOR + 1 + Math.floor(R() * (SECTOR - 1 - w)), y = 1 + sy * SECTOR + 1 + Math.floor(R() * (SECTOR - 1 - h));
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) grid[yy][xx] = i + 1;
      return {i, x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2)};
    });
    // Pasillos en L de dos casillas de ancho.
    for (const [a, b] of links) {
      const A = rooms[a], B = rooms[b], horizontal = chosen[a][1] === chosen[b][1];
      const dig = (x, y) => { for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (at(x + dx, y + dy) === 0 && x + dx > 0 && y + dy > 0 && x + dx < W - 1 && y + dy < H - 1) grid[y + dy][x + dx] = -1; };
      let x = A.cx, y = A.cy; const mid = horizontal ? Math.round((A.x + A.w + B.x) / 2) * (A.cx < B.cx ? 1 : 0) + Math.round((B.x + B.w + A.x) / 2) * (A.cx < B.cx ? 0 : 1) : Math.round((A.y + A.h + B.y) / 2) * (A.cy < B.cy ? 1 : 0) + Math.round((B.y + B.h + A.y) / 2) * (A.cy < B.cy ? 0 : 1);
      const go = (tx, ty) => { while (x !== tx || y !== ty) { x += Math.sign(tx - x); y += x === tx ? Math.sign(ty - y) : 0; dig(x, y); } };
      dig(x, y);
      if (horizontal) { go(mid, y); go(mid, B.cy); go(B.cx, B.cy); } else { go(x, mid); go(B.cx, mid); go(B.cx, B.cy); }
    }
    // Distancia por salas desde la entrada: la más lejana es la del jefe.
    const dist = Array(rooms.length).fill(Infinity); dist[0] = 0;
    for (let k = 0; k < rooms.length; k++) for (const [a, b] of links) { dist[b] = Math.min(dist[b], dist[a] + 1); dist[a] = Math.min(dist[a], dist[b] + 1); }
    const boss = rooms.slice(1).sort((a, b) => dist[b.i] - dist[a.i] || b.w * b.h - a.w * a.h)[0];
    const degree = i => links.filter(l => l.includes(i)).length;

    const b = builder(), {items, furniture, creature} = b;
    const ground = {goblins: {preset: 'tierra', color: '#6E5B45'}, undead: {preset: 'adoquin', color: '#6C6E75'}, cult: {preset: 'baldosa', color: '#6B5F70'}, beasts: {preset: 'tierra', color: '#6A6048'}, bandits: {preset: 'adoquin', color: '#7C776E'}}[themeId];
    // Suelos: cada sala con su losa y los pasillos por tramos horizontales.
    for (const r of rooms) items.push({id: 'suelo_' + (r.i + 1), type: 'cobblestone', x: r.x, y: r.y, w: r.w, h: r.h, label: ''});
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === -1) { let w = 1; while (at(x + w, y) === -1) w++; items.push({id: b.id('pasillo'), type: 'concrete', x, y, w, h: 1, label: ''}); x += w - 1; }
    const names = ['Entrada', 'Guardia', 'Almacén', 'Dormitorio', 'Pozo', 'Cocina', 'Celda', 'Altar', 'Archivo'];
    for (const r of rooms) { r.label = r === boss ? 'Sala del ' + theme.boss.toLowerCase() : r.i === 0 ? 'Entrada' : names[1 + (r.i - 1) % (names.length - 1)]; items.push({id: 'sala_' + (r.i + 1), type: 'room', x: r.x, y: r.y, w: r.w, h: r.h, label: r.label, roomId: 'sala_' + (r.i + 1), zoneId: '', blocksViewOutside: true, surfaceStyle: {...ground}}); }
    // Muros en cada frontera; puerta en mitad de cada frontera sala–pasillo.
    const stone = {preset: 'ladrillo', color: {goblins: '#75695A', undead: '#6E7078', cult: '#6A5F6E', beasts: '#736B58', bandits: '#7D776C'}[themeId]};
    const wall = (ax, ay, bx, by) => items.push({id: b.id('muro'), type: 'wall', a: {x: ax, y: ay}, b: {x: bx, y: by}, heightFt: 10, widthFt: 0, finish: {A: {...stone}, B: {...stone}}});
    let doors = 0;
    function edges(vertical) {
      for (let line = 0; line <= W; line++) for (let k = 0; k < H;) {
        const key = q => { const p = vertical ? at(line - 1, q) : at(q, line - 1), s = vertical ? at(line, q) : at(q, line); return p === s ? '' : p + '/' + s; };
        const code = key(k); if (!code) { k++; continue; }
        let end = k + 1; while (end < H && key(end) === code) end++;
        const seg = (from, to) => { if (to > from) vertical ? wall(line, from, line, to) : wall(from, line, to, line); };
        const [p, s] = code.split('/').map(Number);
        if (Math.min(p, s) === -1 && Math.max(p, s) > 0) {
          const d = k + Math.floor((end - k - 1) / 2), room = Math.max(p, s) - 1; seg(k, d); seg(d + 1, end); doors++;
          items.push({id: b.id('puerta'), type: 'door', a: vertical ? {x: line, y: d} : {x: d, y: line}, b: vertical ? {x: line, y: d + 1} : {x: d + 1, y: line}, heightFt: 7, widthFt: 3, open: false, locked: false, doorRole: 'interior', label: 'Puerta: ' + rooms[room].label});
        } else seg(k, end);
        k = end;
      }
    }
    edges(true); edges(false);
    // Casillas libres de cada sala, lejos de las puertas y de lo ya colocado.
    const taken = [];
    const doorItems = items.filter(i => i.type === 'door');
    function spot(r, margin = 1) {
      for (let t = 0; t < 60; t++) {
        const x = r.x + margin + R() * (r.w - margin * 2), y = r.y + margin + R() * (r.h - margin * 2);
        if (taken.some(q => Math.hypot(q.x - x, q.y - y) < 1.25) || doorItems.some(d => Math.hypot((d.a.x + d.b.x) / 2 - x, (d.a.y + d.b.y) / 2 - y) < 1.8)) continue;
        taken.push({x, y}); return {x, y};
      }
      const p = {x: r.cx + 0.5, y: r.cy + 0.5}; taken.push(p); return p;
    }
    const spawn = {x: rooms[0].cx + 0.5, y: rooms[0].cy + 0.5}; taken.push(spawn);
    for (const r of rooms) {
      // Luz en todas las salas: los pasillos quedan a oscuras.
      const corner = {x: r.x + 0.8, y: r.y + 0.8}; taken.push(corner);
      furniture(r === boss && themeId === 'cult' ? 'cristal_magico_medieval' : 'brasero_medieval', corner.x, corner.y, 0, {label: r === boss && themeId === 'cult' ? 'Cristal profano' : 'Brasero'});
      if (r.w * r.h > 55) { const c2 = {x: r.x + r.w - 0.8, y: r.y + r.h - 0.8}; taken.push(c2); furniture('brasero_medieval', c2.x, c2.y, 0, {label: 'Brasero'}); }
      const props = r === boss ? ['arcon_reforzado_medieval'] : r.i === 0 ? ['barril_madera_medieval'] : r.label === 'Dormitorio' ? ['cama_paja_medieval', 'cama_paja_medieval', 'baul_viaje_medieval'] : r.label === 'Archivo' ? ['estanteria_madera_medieval', 'mesa_taberna_medieval'] : r.label === 'Cocina' ? ['mesa_taberna_medieval', 'tonel_bodega_medieval'] : ['barril_madera_medieval', pick(['barril_madera_medieval', 'baul_viaje_medieval', 'tonel_bodega_medieval'])];
      for (const m of props) { const p = spot(r, 1.1); furniture(m, p.x, p.y, 0, {label: {arcon_reforzado_medieval: 'Tesoro del ' + theme.boss.toLowerCase(), baul_viaje_medieval: 'Baúl', barril_madera_medieval: 'Barril', cama_paja_medieval: 'Catre', estanteria_madera_medieval: 'Estantería', mesa_taberna_medieval: 'Mesa', tonel_bodega_medieval: 'Tonel'}[m], roomId: 'sala_' + (r.i + 1)}); }
    }
    let total = 0;
    for (const r of rooms) {
      if (r.i === 0) continue;
      const isBoss = r === boss;
      // Un respiro de vez en cuando: una sala sin enemigos si no es hoja ni la del jefe.
      if (!isBoss && rooms.length > 4 && degree(r.i) > 1 && R() < 0.25) continue;
      const list = isBoss ? squad(theme.foes, Math.max(25, budget * 1.5), R, 4) : encounter(theme.foes, Math.max(25, budget * .75), R, 5);
      list.forEach((id, k) => { if (total >= 20) return; total++; const p = spot(r, 1.2); creature(id, 'hostile', p.x, p.y, isBoss && k === 0 ? {tough: true, npc: {name: theme.boss + ' ' + pick(['Grask', 'Morvena', 'Ulth', 'Sarna', 'Ozrek', 'Velka'])}} : {}); });
    }
    return finish(b, {kind: 'mazmorra', seed, title: pick(theme.titles), size: {w: W, h: H}, floorName: theme.name, spawn, options: {theme: themeId, rooms: wanted, level: opts.level || 1, players: opts.players || 1},
      notes: theme.name + ' · ' + rooms.length + ' salas, ' + doors + ' puertas y ' + total + ' enemigos.'});
  }

  const forest = (seed, density = 0.7) => ({enabled: true, version: 1, terrain: {seed: seed + '-relieve', amplitudeM: 1, wavelengthM: 60, transitionM: 8, meshStepM: 1.5}, forest: {seed: seed + '-bosque', density, spacingM: 5, sectorM: 24}});

  /* —— Taberna —— un edificio grande con gente con la que hablar. */
  function tavern(opts = {}) {
    const seed = String(opts.seed ?? 'taberna-1').slice(0, 80), R = rng('taberna|' + seed), pick = a => a[Math.floor(R() * a.length)];
    const S = 36, X = 11, Y = 10, W = 14, H = 11, b = builder(), {items, furniture, creature} = b;
    const name = pick(['El Ciervo Tuerto', 'La Jarra Rota', 'El Farol Azul', 'La Osa Dormida', 'El Último Puente']);
    items.push({id: 'claro', type: 'grass', x: 3, y: 3, w: S - 6, h: S - 6, label: 'Patio'}, {id: 'camino', type: 'dirt', x: X + 5, y: Y + H, w: 4, h: S - Y - H, label: 'Camino'}, {id: 'piso_taberna', type: 'wood_floor', x: X, y: Y, w: W, h: H, label: ''});
    items.push({id: 'taberna', type: 'room', x: X, y: Y, w: W, h: H, label: name, roomId: 'taberna', zoneId: '', blocksViewOutside: true});
    const wall = (ax, ay, bx, by) => items.push({id: b.id('muro'), type: 'red_wall', a: {x: ax, y: ay}, b: {x: bx, y: by}, heightFt: 10, widthFt: 0});
    const dx = X + 7; wall(X, Y, X + W, Y); wall(X + W, Y, X + W, Y + H); wall(X, Y, X, Y + H); wall(X, Y + H, dx, Y + H); wall(dx + 1, Y + H, X + W, Y + H);
    items.push({id: 'puerta_taberna', type: 'door', a: {x: dx, y: Y + H}, b: {x: dx + 1, y: Y + H}, heightFt: 7, widthFt: 3, open: false, locked: false, doorRole: 'entrance', roofBoundary: true, label: 'Puerta: ' + name});
    const counter = furniture('mesa_taberna_medieval', X + 3, Y + 2.3, 0, {label: 'Barra', shop: {vendor: 'tavern'}, lifePlace: {kind: 'work'}});
    furniture('mesa_taberna_medieval', X + 4.4, Y + 2.3, 0, {label: 'Barra'});
    furniture('estanteria_madera_medieval', X + 3, Y + 0.45, 0, {label: 'Botellas'});
    furniture('tonel_bodega_medieval', X + 5.2, Y + 0.6, 0, {label: 'Tonel de cerveza', lifePlace: {kind: 'food', stock: 30}});
    furniture('chimenea_medieval', X + W - 3, Y + 0.45, 0, {label: 'Chimenea', lifePlace: {kind: 'social'}});
    for (const [x, y] of [[3, 5.5], [3, 8.6], [10.6, 5.5], [10.6, 8.6]]) { furniture('mesa_taberna_medieval', X + x, Y + y, 0, {label: 'Mesa'}); furniture('banco_largo_medieval', X + x, Y + y - 0.75, 0, {label: 'Banco'}); furniture('banco_largo_medieval', X + x, Y + y + 0.75, 0, {label: 'Banco'}); }
    furniture('candelabro_medieval', X + 6.9, Y + 3.4, 0, {label: 'Candelabro'}); furniture('candelabro_medieval', X + 6.9, Y + 7.3, 0, {label: 'Candelabro'});
    const gate = furniture('brasero_medieval', dx - 1.2, Y + H + 1.2, 0, {label: 'Brasero de la entrada', lifePlace: {kind: 'post', group: 'taberna'}});
    const quest = pick([['lleva tres días sin dormir: algo rasca bajo su bodega', 'Rumor: hay una mazmorra bajo la bodega.'], ['busca escolta hasta la aldea antes del anochecer', 'Miente: huye de los bandidos a los que robó.'], ['paga 50 po por traer de vuelta un medallón', 'El medallón está maldito.']]);
    creature('commoner', 'neutral', X + 3.6, Y + 1.4, {npc: {name: 'Marta la tabernera', color: '#c98a3c', greeting: '¿Qué te sirvo? Primero se paga.'}, life: {role: 'villager', work: counter.id, workFrom: 600, workTo: 1410}});
    creature('noble', 'neutral', X + 10.6, Y + 4.1, {npc: {name: pick(['Señor Aldemar', 'Dama Isaura']), color: '#7a5ac0', greeting: 'Tengo un trabajo para gente discreta.', dmNote: quest[1] + ' (' + quest[0] + ')'}});
    creature('guard', 'neutral', dx + 1.6, Y + H - 1.3, {npc: {name: 'Guardia Tomás', color: '#4a7fb0', greeting: 'Sin armas desenvainadas, ¿de acuerdo?'}, life: {role: 'villager', work: gate.id, workFrom: 960, workTo: 120}});
    creature('commoner', 'neutral', X + 1.2, Y + 7, {npc: {name: 'Viejo Hilario', color: '#8a8f6a', greeting: 'Yo vi las luces en el bosque. Nadie me cree.'}, life: {role: 'villager', story: 'witness'}});
    creature('thug', 'neutral', X + 12.6, Y + 7, {npc: {name: 'Rulfo', color: '#a05a4a', greeting: '¿Qué miras?', dmNote: 'Busca pelea. Cámbialo a hostil si lo provocan.'}});
    creature('commoner', 'neutral', X + 9, Y + 1.7, {npc: {name: 'Hrolda del Norte', color: '#6fa8b8', languages: ['giant'], greeting: 'Bajé de la montaña con un aviso y aquí nadie me entiende. El paso se cerró: algo grande camina allá arriba.', dmNote: 'Solo habla gigante. Quien no lo hable verá runas; sirven las señas, Comprender idiomas o Don de lenguas.'}});
    return finish(b, {kind: 'taberna', seed, title: name, size: {w: S, h: S}, floorName: name, spawn: {x: dx + 0.5, y: Y + H + 3}, environment: forest(seed, 0.6), minutes: 19 * 60, options: {}, story: {id: 'testigo', place: 'el bosque', hub: {x: X + 7, y: Y + 6.6}, spots: [{x: 5.5, y: 6}, {x: 30.5, y: 7}, {x: 31, y: 25}, {x: 5, y: 27}]},
      roof: {enabled: true, shape: 'gable', ridgeAxis: 'auto', riseFt: 6, coverColor: '#7A5A34', chimneyFt: 3}, notes: name + ' · 6 personajes con frase, una en un idioma de lejos; el noble trae una misión.'});
  }

  /* —— Emboscada —— camino en el bosque con una carreta y enemigos a los lados. */
  function ambush(opts = {}) {
    const seed = String(opts.seed ?? 'emboscada-1').slice(0, 80), R = rng('emboscada|' + seed), pick = a => a[Math.floor(R() * a.length)];
    const themeId = THEMES[opts.theme] ? opts.theme : pick(['bandits', 'goblins', 'beasts', 'undead']), S = 40, b = builder(), {items, furniture, creature} = b;
    const cy = 20, budget = budgetFor(opts.level, opts.players);
    items.push({id: 'claro', type: 'grass', x: 8, y: 10, w: 24, h: 20, label: 'Claro'}, {id: 'camino', type: 'dirt', x: 0, y: cy - 2, w: S, h: 4, label: 'Camino'});
    furniture('barril_madera_medieval', 20.5, cy - 0.4, 0, {label: 'Barril volcado'}); furniture('baul_viaje_medieval', 21.7, cy + 0.6, 20, {label: 'Baúl abierto'}); furniture('arcon_reforzado_medieval', 22.6, cy - 0.7, 340, {label: 'Carga de la carreta'});
    furniture('fogata_medieval', 15.5, 14, 0, {label: 'Fogata humeante'}); furniture('brasero_medieval', 26.5, 25.5, 0, {label: 'Señal de fuego'});
    const list = squad(THEMES[themeId].foes, budget, R, 6), places = [[17, 13.5], [24.5, 13], [27, 17], [18.5, 26], [24, 26.5], [28, 23]];
    list.forEach((id, k) => creature(id, 'hostile', places[k][0], places[k][1], k === 0 && list.length > 1 ? {tough: true, npc: {name: THEMES[themeId].boss + ' ' + pick(['Rojo', 'Tuerto', 'Cojo'])}} : {}));
    return finish(b, {kind: 'emboscada', seed, title: 'Emboscada en el camino', size: {w: S, h: S}, floorName: 'Camino del bosque', spawn: {x: 9.5, y: cy + 0.5}, environment: forest(seed, 0.85), minutes: 17 * 60 + 30, options: {theme: themeId, level: opts.level || 1, players: opts.players || 1},
      notes: 'Emboscada · ' + list.length + (list.length === 1 ? ' enemigo.' : ' enemigos.')});
  }
  /* —— El testigo —— una plaza con gente que piensa por su cuenta y un claro donde pasó algo. */
  function witness(opts = {}) {
    const seed = String(opts.seed ?? 'testigo-1').slice(0, 80), R = rng('testigo|' + seed), pick = a => a[Math.floor(R() * a.length)], S = 46, b = builder(), {items, furniture, creature} = b;
    const name = pick(['Valdeniebla', 'Hoyo del Cuervo', 'Pinar de Abajo', 'Tresfuentes']);
    items.push({id: 'pueblo', type: 'grass', x: 4, y: 12, w: 26, h: 26, label: 'Pueblo'}, {id: 'claro', type: 'dirt', x: 33, y: 5, w: 10, h: 10, label: 'Claro del bosque'}, {id: 'plaza', type: 'cobblestone', x: 11, y: 20, w: 12, h: 10, label: 'Plaza'},
      {id: 'sendero', type: 'dirt', x: 23, y: 23, w: 13, h: 2, label: 'Sendero'}, {id: 'sendero_2', type: 'dirt', x: 35, y: 15, w: 2, h: 10, label: 'Sendero al claro'}, {id: 'camino', type: 'dirt', x: 15, y: 30, w: 4, h: 16, label: 'Camino'});
    // Casas abiertas a la plaza: una puerta y poca cosa dentro, para que nadie quede atrapado.
    const house = (id, x, y, w, h, side, label) => {
      items.push({id: 'piso_' + id, type: 'wood_floor', x, y, w, h, label: ''}, {id: 'casa_' + id, type: 'room', x, y, w, h, label, roomId: 'casa_' + id, zoneId: '', blocksViewOutside: true});
      const wall = (ax, ay, bx, by) => { if (ax !== bx || ay !== by) items.push({id: b.id('muro'), type: 'red_wall', a: {x: ax, y: ay}, b: {x: bx, y: by}, heightFt: 10, widthFt: 0}); }, door = (ax, ay, bx, by) => items.push({id: 'puerta_' + id, type: 'door', a: {x: ax, y: ay}, b: {x: bx, y: by}, heightFt: 7, widthFt: 3, open: true, locked: false, doorRole: 'entrance', roofBoundary: true, label: 'Puerta: ' + label});
      const mx = x + Math.floor(w / 2), my = y + Math.floor(h / 2);
      if (side === 'S') { wall(x, y + h, mx, y + h); door(mx, y + h, mx + 1, y + h); wall(mx + 1, y + h, x + w, y + h); } else wall(x, y + h, x + w, y + h);
      if (side === 'E') { wall(x + w, y, x + w, my); door(x + w, my, x + w, my + 1); wall(x + w, my + 1, x + w, y + h); } else wall(x + w, y, x + w, y + h);
      if (side === 'W') { wall(x, y, x, my); door(x, my, x, my + 1); wall(x, my + 1, x, y + h); } else wall(x, y, x, y + h);
      wall(x, y, x + w, y);
    };
    house('posada', 12, 13, 9, 6, 'S', 'Posada'); house('botica', 5, 21, 5, 6, 'E', 'Botica'); house('vela', 24, 27, 5, 6, 'W', 'Velería');
    const bar = furniture('mesa_taberna_medieval', 14.3, 15, 0, {label: 'Barra', shop: {vendor: 'tavern'}, lifePlace: {kind: 'work'}}); furniture('chimenea_medieval', 18.6, 13.45, 0, {label: 'Chimenea'}); const herbs = furniture('estanteria_madera_medieval', 6.6, 21.5, 0, {label: 'Frascos de la botica', shop: {vendor: 'market'}, lifePlace: {kind: 'work'}}); const wax = furniture('candelabro_medieval', 27.2, 28, 0, {label: 'Velas a medio hacer', lifePlace: {kind: 'work'}}); furniture('cama_paja_medieval', 27.9, 31.4, 0, {label: 'Catre'});
    furniture('fogata_medieval', 17, 25, 0, {label: 'Hoguera de la plaza', lifePlace: {kind: 'social'}}); furniture('banco_largo_medieval', 17, 22.4, 0, {label: 'Banco'}); furniture('banco_largo_medieval', 13.6, 25, 90, {label: 'Banco'}); furniture('barril_madera_medieval', 21.8, 20.8, 0, {label: 'Barril'}); furniture('brasero_medieval', 24.4, 22, 0, {label: 'Farol del sendero'});
    furniture('cristal_magico_medieval', 38, 7, 0, {label: 'Piedra que brilla'}); furniture('candelabro_medieval', 41, 12.6, 0, {label: 'Vela consumida'});
    const who = (id, x, y, n, color, greeting, life, dmNote, trade) => creature(id, 'neutral', x, y, {npc: {name: n, color, greeting, ...(trade ? {trade} : {}), ...(dmNote ? {dmNote} : {})}, life: {role: 'villager', ...life}});
    who('guard', 19.6, 23.4, 'Berta', '#4a7fb0', 'Aquí mando yo hasta que alguien mejor lo pida.', {role: 'villager', story: 'leader'}, 'Decide si se reúne al pueblo.', 'Guardia');
    who('commoner', 15, 23.2, 'Hilario', '#8a8f6a', 'Tú no eres de aquí. Mejor.', {story: 'witness'}, 'Dice la verdad.');
    who('commoner', 14.2, 17.4, 'Marta', '#c98a3c', '¿Posada, sopa o chismes?', {story: 'gossip', work: bar.id, workFrom: 600, workTo: 1200}, 'Lo que oye, lo repite.', 'Posadera');
    who('commoner', 8.2, 24.2, 'Isaura', '#7a5ac0', '¿Duele algo o solo curioseas?', {work: herbs.id, workTo: 1110}, '', 'Boticaria'); who('commoner', 25.4, 30.2, 'Rulfo', '#a05a4a', 'Velas. Dos por cobre.', {work: wax.id, workTo: 1140}, '', 'Velero'); who('commoner', 20.4, 27.6, 'Nerea', '#5f9a6a', 'Las cabras no quieren ir al bosque.', {}, '', 'Pastora'); who('commoner', 12.6, 28, 'Bruno', '#b0a04a', 'Si buscas trabajo, no hay.', {});
    return finish(b, {kind: 'testigo', seed, title: 'El testigo de ' + name, size: {w: S, h: S}, floorName: name, spawn: {x: 17, y: 33.5}, environment: forest(seed, 0.7), minutes: 17 * 60, options: {level: opts.level || 1},
      roof: {enabled: true, shape: 'gable', ridgeAxis: 'auto', riseFt: 5, coverColor: '#7A5A34', chimneyFt: 2}, story: {id: 'testigo', place: 'el claro', hub: {x: 17, y: 25.6}, spots: [{x: 35.5, y: 13}, {x: 38.5, y: 9.5}, {x: 41.4, y: 6.6}, {x: 34.6, y: 7}]},
      notes: name + ' · 7 vecinos que piensan, hablan y se mienten. Alguien vio muertos en el claro.'});
  }
  return Object.freeze({THEMES, dungeon, tavern, ambush, witness, mapDate, budgetFor, encounter, squad});
});
