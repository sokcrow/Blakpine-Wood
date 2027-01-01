/* Lumen · cuevas como mapa propio, hechas por semilla.
   Una cuadrícula de casillas huecas de 2.4 m con su piso y su techo: salas unidas por pasos, y cada clase de paso
   pide una de las mecánicas que el cuerpo ya tiene (agacharse, pecho a tierra, pasar de lado, escalar). */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FHMundoCuevas = factory();
})(globalThis, function () {
  'use strict';
  const {floor, round, min, max, abs, hypot, ceil} = Math, S = 2.4, LEVEL = 2.9, TALL = 2.8;
  // odds: de cada 100 cuevas. levels: pisos que puede tener. needs: pasos que lleva seguro; el resto sale de MORE.
  const SIZES = Object.freeze({
    chica: {odds: 55, label: 'Cueva chica', rooms: [3, 4], side: [2, 3], levels: 2, needs: 2, loops: 0},
    mediana: {odds: 32, label: 'Cueva mediana', rooms: [6, 8], side: [2, 4], levels: 2, needs: 4, loops: 1},
    grande: {odds: 13, label: 'Cueva grande', rooms: [11, 14], side: [2, 5], levels: 3, needs: 8, loops: 2}
  });
  const WAYS = Object.freeze({
    libre: {long: [2, 4], roof: 2.3}, bajo: {long: [2, 3], roof: 1.3, say: 'El techo baja: se pasa agachado.'},
    grieta: {long: [2, 2], roof: .78, say: 'Solo cabes pecho a tierra: mantén Agachar.'}, angosto: {long: [1, 1], roof: 2.3, gap: .56, say: 'Un paso angosto: se cruza de lado.'},
    subida: {long: [2, 3], roof: 2.3, say: 'Arriba sigue un túnel: la roca se puede escalar.'}, bajada: {long: [2, 3], roof: 2.3, say: 'El túnel termina en un desnivel: se baja por la roca.'}
  });
  const NEEDS = ['bajo', 'grieta', 'desnivel', 'angosto'], MORE = ['libre', 'libre', 'bajo', 'grieta', 'desnivel', 'angosto'], DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  function dice(seed) { let s = seed >>> 0 || 1; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; for (let i = 0; i < 4; i++) r(); return Object.assign(r, {int: (a, b) => a + floor(r() * (b - a + 1)), one: l => l[floor(r() * l.length)], mix: l => { const o = l.slice(); for (let i = o.length - 1; i > 0; i--) { const k = floor(r() * (i + 1)); [o[i], o[k]] = [o[k], o[i]]; } return o; }}); }
  function sizeOf(seed) { let k = dice(seed ^ 0x5bd1e995)() * 100; for (const [id, v] of Object.entries(SIZES)) { k -= v.odds; if (k < 0) return id; } return 'chica'; }

  function draft(seed, size) {
    const r = dice(seed), G = SIZES[size], want = r.int(...G.rooms), cells = new Map(), rooms = [], links = [], key = (i, j) => i + ',' + j;
    const todo = []; while (todo.length < G.needs) todo.push(...r.mix(NEEDS)); todo.length = G.needs;
    const near = (i, j, ok) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const c = cells.get(key(i + a, j + b)); if (c && !ok(c, i + a, j + b)) return true; } return false; };
    const dig = (i, j, f, c, more) => cells.set(key(i, j), {i, j, f, c: f + c, ...more});
    const start = G.levels > 2 ? 1 : 0, first = {id: 0, x: 0, z: 0, w: 3, d: 3, level: start, from: null}; rooms.push(first);
    for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) dig(a, b, start * LEVEL, TALL, {room: 0});
    for (let k = 3; k < 6; k++) dig(1, k, start * LEVEL, 2.4, {mouth: k - 3}); // la boca, hacia el sur
    function attach(kind, tries = 60) {
      for (let t = 0; t < tries; t++) {
        const p = r() < .62 ? rooms[rooms.length - 1 - floor(r() * min(2, rooms.length))] : r.one(rooms), [dx, dz] = r.one(DIRS); if (p.id === 0 && dz > 0) continue;
        let way = kind; if (kind === 'desnivel') way = p.level + 1 < G.levels && (p.level === 0 || r() < .5) ? 'subida' : p.level > 0 ? 'bajada' : null; if (!way) continue;
        const L = r.int(...WAYS[way].long), w = r.int(...G.side), d = r.int(...G.side), at = dx ? [dx > 0 ? p.x + p.w : p.x - 1, p.z + r.int(0, p.d - 1)] : [p.x + r.int(0, p.w - 1), dz > 0 ? p.z + p.d : p.z - 1];
        const tunnel = Array.from({length: L}, (_, k) => [at[0] + dx * k, at[1] + dz * k]), end = [at[0] + dx * L, at[1] + dz * L], x = dx ? dx > 0 ? end[0] : end[0] - w + 1 : end[0] - r.int(0, w - 1), z = dz ? dz > 0 ? end[1] : end[1] - d + 1 : end[1] - r.int(0, d - 1);
        const level = p.level + (way === 'subida' ? 1 : way === 'bajada' ? -1 : 0), last = [at[0] - dx, at[1] - dz];
        // El túnel solo toca la sala de donde sale; la sala nueva no toca nada.
        if (tunnel.some(([i, j], k) => cells.has(key(i, j)) || near(i, j, c => k === 0 && c.room === p.id))) continue;
        let free = true; for (let b = z; free && b < z + d; b++) for (let a = x; a < x + w; a++) if (cells.has(key(a, b)) || near(a, b, () => false)) { free = false; break; } if (!free) continue;
        const room = {id: rooms.length, x, z, w, d, level, from: p.id}, f = (way === 'subida' ? level : p.level) * LEVEL, link = {id: links.length, kind: way, a: p.id, b: room.id, dir: [dx, dz], from: last, tunnel, to: end};
        tunnel.forEach(([i, j]) => dig(i, j, f, WAYS[way].roof, {link: link.id, ...(WAYS[way].gap && {gap: WAYS[way].gap, along: dx ? 'x' : 'z'})}));
        for (let b = z; b < z + d; b++) for (let a = x; a < x + w; a++) dig(a, b, level * LEVEL, TALL, {room: room.id});
        // Donde se escala, el techo de la casilla de abajo sube hasta el del piso de arriba.
        const pit = way === 'subida' ? last : way === 'bajada' ? end : null; if (pit) { const c = cells.get(key(...pit)); c.c = max(c.c, f + TALL); c.shaft = true; }
        rooms.push(room); links.push(link); return true;
      }
      return false;
    }
    for (const kind of todo) attach(kind); for (let k = 0; rooms.length < want && k < want * 2; k++) attach(r.one(MORE));
    // Atajos entre salas del mismo piso, para que las grandes no sean solo un árbol.
    let loops = 0; for (let t = 0; t < 240 && loops < G.loops; t++) {
      const p = r.one(rooms), [dx, dz] = r.one(DIRS), at = dx ? [dx > 0 ? p.x + p.w : p.x - 1, p.z + r.int(0, p.d - 1)] : [p.x + r.int(0, p.w - 1), dz > 0 ? p.z + p.d : p.z - 1], tunnel = []; if (p.id === 0 && dz > 0) continue;
      for (let k = 0; k < 7; k++) { const c = [at[0] + dx * k, at[1] + dz * k], q = cells.get(key(...c)); if (q) { const o = rooms[q.room]; if (tunnel.length > 1 && o && o !== p && o.level === p.level && !links.some(l => l.a === p.id && l.b === o.id || l.b === p.id && l.a === o.id) && tunnel.every(([i, j], n) => !near(i, j, v => n === 0 && v.room === p.id || n === tunnel.length - 1 && v.room === o.id))) { const kind = tunnel.length === 2 ? 'grieta' : 'bajo', id = links.length; tunnel.forEach(([i, j]) => dig(i, j, p.level * LEVEL, WAYS[kind].roof, {link: id})); links.push({id, kind, a: p.id, b: o.id, dir: [dx, dz], from: [at[0] - dx, at[1] - dz], tunnel, to: c, loop: true}); loops++; } break; } tunnel.push(c); }
    }
    return {seed, size, cells: [...cells.values()], rooms, links, start};
  }
  // Entre varios trazos de la misma semilla, el primero que trae todos sus pasos y sus salas.
  function generate({seed, size = sizeOf(seed)}) {
    if (!Number.isSafeInteger(seed) || !Object.hasOwn(SIZES, size)) throw new RangeError('Cueva inválida');
    const G = SIZES[size], score = p => min(p.rooms.length, G.rooms[0]) * 2 + new Set(p.links.map(l => l.kind === 'bajada' ? 'subida' : l.kind)).size; let best = null;
    for (let k = 0; k < 24; k++) { const p = draft((seed ^ Math.imul(k, 0x9e3779b1)) >>> 0, size); if (!best || score(p) > score(best)) best = p; if (score(p) >= G.rooms[0] * 2 + min(G.needs, 4)) break; }
    return {...best, seed};
  }

  // La ficha de lugar, con la misma forma que usa cualquier otro del juego.
  function place({seed, size, id = 'cueva', zone = 'templado', climateLocal = null} = {}) {
    const P = generate({seed, ...(size && {size})}), r = dice(seed ^ 0x2545f491), I = P.cells.map(c => c.i), J = P.cells.map(c => c.j), i0 = min(...I), j0 = min(...J), i1 = max(...I) + 1, j1 = max(...J) + 1, mid = [(i0 + i1) / 2, (j0 + j1) / 2];
    const X = i => (i - mid[0]) * S, Z = j => (j - mid[1]) * S, at = ([i, j]) => [X(i + .5), Z(j + .5)], land = 2 * ceil((max(i1 - i0, j1 - j0) * S / 2 + 16));
    const cells = P.cells.map(c => ({x: X(c.i), z: Z(c.j), ...c})), things = [], CHUNK = 7;
    const parts = new Map(); for (let j = j0 - 1; j <= j1; j++) for (let i = i0 - 1; i <= i1; i++) { const k = floor((i - i0 + 1) / CHUNK) + ',' + floor((j - j0 + 1) / CHUNK); if (!parts.has(k)) parts.set(k, [i, j]); }
    for (const [i, j] of parts.values()) things.push({kind: 'caverna', id: 'caverna-' + i + '_' + j, x: X(0), z: Z(0), y: 0, s: S, seed: 1 + seed % 9973, cells: P.cells, part: [i, j, CHUNK]});
    const taken = new Set(P.links.flatMap(l => [l.from, l.to].map(String))), depth = new Map([[0, 0]]); for (const q of P.rooms.slice(1)) depth.set(q.id, depth.get(q.from) + 1);
    const deepest = P.rooms.reduce((a, b) => depth.get(b.id) > depth.get(a.id) ? b : a);
    for (const q of P.rooms) {
      const y = q.level * LEVEL, corners = r.mix([[q.x, q.z], [q.x + q.w - 1, q.z], [q.x, q.z + q.d - 1], [q.x + q.w - 1, q.z + q.d - 1]]).filter(c => !taken.has(String(c)) && !(q.id === 0 && c[1] === 2)), put = (kind, more = {}) => { const c = corners.pop(); if (!c) return; const [x, z] = at(c); things.push({kind, x, z, y, yaw: r() * 6.28, seed: 1 + floor(r() * 99), ...more}); };
      if (q === deepest) { put('altar'); put('brasero'); } else if (q.id === 0) put('brasero'); else if (r() < .3) { put('fogata'); put('heno'); } else if (r() < .35) put('barril_caido');
    }
    const from = at([1, 4]), [ex, ez] = at([1, 5]), y = P.start * LEVEL;
    return {
      id, name: SIZES[P.size].label, zone, ...(climateLocal && {climateLocal}), cave: {size: P.size, rooms: P.rooms.length, levels: max(...P.rooms.map(q => q.level)) + 1, exit: {x: ex, z: ez, half: S / 2}, hints: P.links.filter(l => WAYS[l.kind].say).map(l => ({kind: l.kind, say: WAYS[l.kind].say, ends: l.kind === 'subida' ? [at(l.from)] : l.kind === 'bajada' ? [at(l.tunnel[l.tunnel.length - 1])] : [at(l.from), at(l.to)], y: (l.kind === 'subida' ? P.rooms[l.a].level : P.rooms[l.a].level) * LEVEL}))},
      land: {size: land, step: 1, seed: 1 + seed % 997, wave: 0, marks: [{kind: 'llano', x: 0, z: 0, w: land * 1.2, d: land * 1.2, y: 0, path: 1}]},
      things, people: [], spots: {}, shops: {}, signs: [], routeExits: [], spawn: from, spawnY: y, yaw: Math.PI, plan: P, cells
    };
  }
  return Object.freeze({S, LEVEL, SIZES, WAYS, sizeOf, generate, place});
});
