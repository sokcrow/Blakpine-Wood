/* Lumen · cuevas como mapa propio, hechas por semilla.
   Una cuadrícula de casillas huecas de 2.4 m con su piso y su techo: salas unidas por pasos, y cada clase de paso
   pide una de las mecánicas que el cuerpo ya tiene (agacharse, pecho a tierra, pasar de lado, escalar). */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fh-mundo-encuentros.js'));
  else root.FHMundoCuevas = factory(root.FHMundoEncuentros);
})(globalThis, function (E) {
  'use strict';
  const {floor, round, min, max, abs, hypot, ceil} = Math, S = 2.4, LEVEL = 2.9, TALL = 2.8;
  // odds: de cada 100 cuevas. levels: pisos que puede tener. needs: pasos que lleva seguro; el resto sale de MORE.
  // tiles: casillas por sala. lead: túnel antes y después de cada paso. drop: metros que hay del piso más bajo al fondo de las fosas (20, 30 y 40 pies: 2d6, 3d6 y 4d6 o más).
  const SIZES = Object.freeze({
    chica: {odds: 55, cellar: 0.45, label: 'Cueva chica', rooms: [3, 4], tiles: [5, 10], levels: 2, needs: 2, loops: 1, lead: [0, 2], spurs: 2, branch: 5, pits: 1, ponds: 1, fords: 0, drop: [6.2]},
    mediana: {odds: 32, cellar: 0.8, label: 'Cueva mediana', rooms: [6, 8], tiles: [5, 14], levels: 2, needs: 4, loops: 3, lead: [0, 3], spurs: 4, branch: 6, pits: 1, ponds: 2, fords: 1, drop: [6.2, 9.3]},
    grande: {odds: 13, cellar: 1, label: 'Cueva grande', rooms: [11, 14], tiles: [5, 18], levels: 3, needs: 8, loops: 6, lead: [1, 4], spurs: 7, branch: 8, pits: 3, ponds: 3, fords: 2, drop: [9.3, 12.4]}
  });
  /* El sótano: otra cueva completa debajo de la cueva. Regla de la casa: solo hay fosa donde hay un piso abajo al que caer.
     cellar: qué tan seguido una cueva tiene sótano. FLOOR es la altura del piso más hondo. */
  const FLOOR = 1.6, CELLARS = Object.freeze({
    chica: {rooms: [2, 3], tiles: [6, 10], levels: 1, needs: 0, loops: 0, lead: [0, 2], spurs: 1, branch: 4, pits: 0, ponds: 1, fords: 0},
    mediana: {rooms: [3, 4], tiles: [6, 13], levels: 1, needs: 1, loops: 1, lead: [0, 2], spurs: 2, branch: 5, pits: 0, ponds: 1, fords: 1},
    grande: {rooms: [5, 7], tiles: [6, 15], levels: 1, needs: 2, loops: 2, lead: [0, 3], spurs: 3, branch: 6, pits: 0, ponds: 2, fords: 1}
  });
  const WAYS = Object.freeze({
    libre: {long: [2, 5], roof: 2.3}, bajo: {long: [2, 3], roof: 1.3, say: 'El techo baja: se pasa agachado.'},
    grieta: {long: [2, 2], roof: .78, say: 'Solo cabes pecho a tierra: mantén Agachar.'}, angosto: {long: [1, 1], roof: 2.3, gap: .56, say: 'Un paso angosto: se cruza de lado.'},
    subida: {long: [2, 3], roof: 2.3, say: 'Arriba sigue un túnel: la roca se puede escalar.'}, bajada: {long: [2, 3], roof: 2.3, say: 'El túnel termina en un desnivel: se baja por la roca.'}
  });
  const NEEDS = ['bajo', 'grieta', 'desnivel', 'angosto'], MORE = ['libre', 'libre', 'bajo', 'grieta', 'desnivel', 'angosto'], DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  function dice(seed) { let s = seed >>> 0 || 1; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; for (let i = 0; i < 4; i++) r(); return Object.assign(r, {between: (a, b) => a + r() * (b - a), int: (a, b) => a + floor(r() * (b - a + 1)), one: l => l[floor(r() * l.length)], mix: l => { const o = l.slice(); for (let i = o.length - 1; i > 0; i--) { const k = floor(r() * (i + 1)); [o[i], o[k]] = [o[k], o[i]]; } return o; }}); }
  function sizeOf(seed) { let k = dice(seed ^ 0x5bd1e995)() * 100; for (const [id, v] of Object.entries(SIZES)) { k -= v.odds; if (k < 0) return id; } return 'chica'; }

  // ¿Lo que queda de una mancha sigue siendo una sola?
  const whole = (list, out = new Set()) => { const all = new Set(list.map(String).filter(k => !out.has(k))); if (!all.size) return false; const go = [[...all][0]], seen = new Set(go); while (go.length) { const [i, j] = go.pop().split(',').map(Number); for (const [a, b] of DIRS) { const k = (i + a) + ',' + (j + b); if (all.has(k) && !seen.has(k)) { seen.add(k); go.push(k); } } } return seen.size === all.size; };
  /* Una cueva no tiene esquinas: cada sala es una mancha de casillas que crece al azar, los túneles dan vueltas, hay ramales
     que no llevan a nada y atajos que regresan. base: a qué altura queda el piso más bajo; debajo solo llegan las fosas. */
  function draft(seed, size, up = null, cellar = false) {
    const r = dice(seed), G = up ? CELLARS[size] : SIZES[size], want = r.int(...G.rooms), cells = new Map(), rooms = [], links = [], spurs = [], pits = [], ponds = [], key = (i, j) => i + ',' + j, get = (i, j) => cells.get(key(i, j));
    const todo = []; while (todo.length < G.needs) todo.push(...r.mix(NEEDS)); todo.length = G.needs; if (up) todo.forEach((k, n) => { if (k === 'desnivel') todo[n] = 'angosto'; }); if (!todo.includes('desnivel') && G.levels > 1) todo[0] = 'desnivel';
    const base = FLOOR + (up ? 0 : r.one(G.drop)), F = level => base + level * LEVEL;
    const near = (i, j, ok) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const c = get(i + a, j + b); if (c && !ok(c, i + a, j + b)) return true; } return false; };
    const dig = (i, j, f, c, more) => cells.set(key(i, j), {i, j, f, c: f + c, ...more});
    // Una mancha de n casillas desde una: crece más donde ya tiene vecinas, para que sea sala y no pasillo.
    function blob(i0, j0, n, ok, have = [[i0, j0]]) {
      const got = new Map(have.map(k => [String(k), k])), lean = r() * 6.28, long = .25 + r() * .5;
      while (got.size < n) {
        const edge = new Map(); for (const [i, j] of got.values()) for (const [a, b] of DIRS) { const k = key(i + a, j + b); if (!got.has(k) && ok(i + a, j + b)) edge.set(k, [i + a, j + b]); }
        if (!edge.size) break; let sum = 0; const l = [...edge.values()].map(([i, j]) => { let m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (got.has(key(i + a, j + b))) m++; const u = (i - i0) * Math.cos(lean) + (j - j0) * Math.sin(lean), v = hypot(i - i0, j - j0) || 1, w = (m ** 1.3) * (1 + long * abs(u) / v) / (1 + .12 * v); sum += w; return [w, i, j]; });
        let k = r() * sum; const c = l.find(q => (k -= q[0]) < 0) || l[0]; got.set(key(c[1], c[2]), [c[1], c[2]]);
      }
      return [...got.values()];
    }
    function open(level, tiles, from) {
      const room = {id: rooms.length, level, from, tiles, tall: r.between(2.8, 4.2), x: 0, z: 0, w: 1, d: 1}, set = new Set(tiles.map(String));
      // El centro: la casilla con más piso alrededor. Las cosas se miden desde ahí.
      const wide = ([i, j]) => { let m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (set.has(key(i + a, j + b))) m++; return m; }; [room.x, room.z] = tiles.reduce((a, b) => wide(b) > wide(a) ? b : a);
      for (const [i, j] of tiles) dig(i, j, F(level) + r.between(0, .1), up ? min(up.base - FLOOR - 2.2, room.tall + r.between(-.2, .35)) : room.tall + r.between(-.2, .35), {room: room.id}); rooms.push(room); return room;
    }
    const start = G.levels > 2 ? 1 : 0; let mouthy;
    if (!up) {
      open(start, [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2], ...r.mix([[0, 2], [2, 2], [0, -1], [1, -1], [2, -1], [-1, 0], [3, 1]]).slice(0, 3)], null);
      for (let k = 3; k < 6; k++) dig(1, k, F(start), 2.4, {mouth: k - 3}); // la boca, hacia el sur
      mouthy = (i, j) => j > 1 && abs(i - 1) < 3;
    } else {
      // Debajo de cada hoyo de arriba, una sala. La pared por donde se sale queda maciza, con sus dos costados para que ningún techo estorbe, y nada pasa bajo el agua ni bajo la entrada.
      const walls = new Set(up.pits.flatMap(o => { const [h, k] = o.exit, e = [k[0] - h[0], k[1] - h[1]], own = new Set(o.cells.map(String)); return [k, ...[-1, 1].flatMap(m => [[k[0] - e[1] * m, k[1] + e[0] * m], [h[0] - e[1] * m, h[1] + e[0] * m]])].map(String).filter(c => !own.has(c)); })); mouthy = (i, j) => walls.has(key(i, j)) || j > 1 && j < 8 && abs(i - 1) < 2 || up.ponds.some(o => hypot(max(0, abs(i + .5 - o.at[0]) - .5), max(0, abs(j + .5 - o.at[1]) - .5)) < o.r + .2);
      for (const o of up.pits) { const own = new Set(o.cells.map(String)), fits = (i, j) => !get(i, j) && !mouthy(i, j) && !near(i, j, () => false); if (o.cells.some(k => !fits(...k))) return null; const room = open(0, blob(...o.cells[0], r.int(...G.tiles), fits, o.cells), null); room.under = o.id; for (const k of o.cells) Object.assign(get(...k), {c: base + up.base - FLOOR - 1.8, sky: true, pit: o.id}); if (own.has(key(room.x, room.z))) { const k = room.tiles.find(k => !own.has(String(k))); if (k) [room.x, room.z] = k; } }
    }
    /* Un camino que da vueltas: solo toca de dónde sale y a sí mismo por la punta. turns: qué tanto tuerce; rigid: casillas que van derechas. */
    function wander(i, j, d, L, home, turns = .45, rigid = () => false) {
      const path = []; let [dx, dz] = d;
      for (let k = 0; k < L; k++) {
        if (k > 1 && !rigid(k) && !rigid(k - 1) && r() < turns) { const m = r() < .5 ? 1 : -1, t = [-dz * m, dx * m]; [dx, dz] = t; }
        i += dx; j += dz; if (get(i, j) || mouthy(i, j) || near(i, j, (c, a, b) => k === 0 && home(c, a, b)) || path.some(([a, b], n) => n < k - 1 && max(abs(a - i), abs(b - j)) < (n < k - 2 ? 2 : 1))) return null;
        if (k === 0) for (const m of [-1, 1]) { const c = get(i - dz * m, j + dx * m); if (c) return null; }
        path.push([i, j]);
      }
      return {path, dir: [dx, dz]};
    }
    const waySpan = way => [r.int(...G.lead), r.int(...WAYS[way].long), r.int(...G.lead)];
    // Cava el tramo: lo de antes, lo especial y lo de después. Donde se escala, el techo de abajo sube hasta el del piso de arriba.
    function carve(path, way, [n0, n1], low, high, tag, up, from, to) {
      path.forEach(([i, j], k) => {
        const special = k >= n0 && k < n0 + n1, W = WAYS[special ? way : 'libre'], f = way === 'subida' ? k < n0 ? low : high : way === 'bajada' ? k < n0 + n1 ? high : low : low, prev = path[k - 1] || from, next = path[k + 1] || to;
        dig(i, j, f, W.roof + (special ? 0 : r.between(-.15, .5)), {...tag, ...(special && {way}), ...(special && W.gap && {gap: W.gap, along: prev[0] !== next[0] ? 'x' : 'z'})});
      });
      if (way === 'subida' || way === 'bajada') { const c = get(...(way === 'subida' ? path[n0 - 1] || from : path[n0 + n1] || to)); c.c = max(c.c, high + TALL); c.shaft = true; }
    }
    // De varios sitios posibles, el que deja la cueva más apretada: así los túneles se enredan en vez de alejarse.
    function attach(kind, tries = 90) {
      let best = null, found = 0; for (let t = 0; t < tries && found < 5; t++) {
        const p = r() < .55 ? rooms[rooms.length - 1 - floor(r() * min(2, rooms.length))] : r.one(rooms);
        let way = kind; if (kind === 'desnivel') way = p.level + 1 < G.levels && (p.level === 0 || r() < .5) ? 'subida' : p.level > 0 ? 'bajada' : null; if (!way) continue;
        const from = r.one(p.tiles), d = r.one(DIRS), span = waySpan(way), L = span[0] + span[1] + span[2], stiff = way === 'angosto' || way === 'grieta' ? k => k >= span[0] && k <= span[0] + span[1] : way === 'subida' || way === 'bajada' ? k => abs(k - span[0]) < 2 || abs(k - span[0] - span[1]) < 2 : () => false;
        if (get(from[0] + d[0], from[1] + d[1]) || get(...from).shaft) continue; const w = wander(...from, d, L, c => c.room === p.id, .45, stiff); if (!w) continue;
        const last = w.path[L - 1], to = [last[0] + w.dir[0], last[1] + w.dir[1]], mine = new Set(w.path.map(String)), free = (i, j) => !get(i, j) && !mine.has(key(i, j)) && !mouthy(i, j) && !near(i, j, () => false) && !w.path.some(([a, b], n) => max(abs(a - i), abs(b - j)) < 2 && !(n === L - 1 && (i === to[0] && j === to[1] || (i - to[0]) * w.dir[0] + (j - to[1]) * w.dir[1] > 0)));
        if (!free(...to)) continue; const tiles = blob(...to, r.int(...G.tiles), (i, j) => free(i, j) && (i - to[0]) * w.dir[0] + (j - to[1]) * w.dir[1] >= 0 && !((i - to[0]) * w.dir[0] + (j - to[1]) * w.dir[1] === 0 && !(i === to[0] && j === to[1]) && max(abs(i - last[0]), abs(j - last[1])) < 2)); if (tiles.length < 4) continue;
        const pull = tiles.reduce((a, [i, j]) => a + hypot(i - 1, j + 2), 0) / tiles.length + r() * 4; found++; if (!best || pull < best.pull) best = {pull, p, way, from, span, w, to, tiles};
      }
      if (best) {
        const {p, way, from, span, w, to, tiles} = best, level = p.level + (way === 'subida' ? 1 : way === 'bajada' ? -1 : 0), room = open(level, tiles, p.id), link = {id: links.length, kind: way, a: p.id, b: room.id, from, tunnel: w.path, to, span: [span[0], span[1]]};
        carve(w.path, way, span, F(min(p.level, level)), F(max(p.level, level)), {link: link.id}, 0, from, to); links.push(link); return true;
      }
      return false;
    }
    for (const kind of todo) attach(kind); for (let k = 0; rooms.length < want && k < want * 2; k++) attach(r.one(MORE));
    // Atajos: el camino más corto por roca sin tocar, entre dos sitios del mismo piso que no estaban unidos.
    const same = (c, f) => c && !c.shaft && !c.gap && !c.way && c.mouth === undefined && abs(c.f - f) < .2, plain = c => c.link !== undefined && !c.way || c.room !== undefined;
    function bridge(p, goal, far) {
      const a = r.one(p.tiles), f = F(p.level); if (get(...a).shaft || get(...a).sky) return false; const back = new Map(), q = []; for (const d of r.mix(DIRS)) { const c = [a[0] + d[0], a[1] + d[1]]; if (!get(...c) && !mouthy(...c) && !near(...c, o => o.room === p.id) && ![1, -1].some(m => get(c[0] - d[1] * m, c[1] + d[0] * m))) { back.set(String(c), null); q.push(c); } }
      let hit = null; for (let n = 0; n < q.length && n < far * 60 && !hit; n++) { const c = q[n]; let deep = 0; for (let b = back.get(String(c)); b; b = back.get(String(b))) deep++; if (deep > far) continue;
        for (const d of r.mix(DIRS)) { const e = [c[0] + d[0], c[1] + d[1]], o = get(...e); if (o) { if (deep > 1 && o.room !== undefined && o.room !== p.id && !o.sky && same(o, f) && !near(...c, v => v.room === o.room) && goal(rooms[o.room])) { hit = [c, e, o.room]; break; } continue; } if (back.has(String(e)) || mouthy(...e) || near(...e, v => rooms[v.room] && v.room !== p.id && abs(v.f - f) < .2)) continue; back.set(String(e), c); q.push(e); } }
      if (!hit) return false; const path = []; for (let c = hit[0]; c; c = back.get(String(c))) path.unshift(c); if (path.some(([i, j], n) => path.some(([a, b], m) => m < n - 1 && max(abs(a - i), abs(b - j)) < 2 && !(m === n - 2)))) return false;
      const way = path.length > 3 ? r.one(['libre', 'bajo', 'grieta', 'libre']) : 'libre', n1 = way === 'libre' ? path.length : min(2, path.length - 2), n0 = way === 'libre' ? 0 : 1; if (way === 'grieta' && !(path[0][0] === path[2][0] || path[0][1] === path[2][1])) return false;
      const link = {id: links.length, kind: way, a: p.id, b: hit[2], from: a, tunnel: path, to: hit[1], span: [n0, n1], loop: true}; carve(path, way, [n0, n1], f, f, {link: link.id}, 0, a, hit[1]); links.push(link); return true;
    }
    const tied = (a, b) => links.some(l => l.a === a && l.b === b || l.b === a && l.a === b), group = id => { const seen = new Set([id]), go = [id]; while (go.length) { const k = go.pop(); for (const l of links) for (const [a, b] of [[l.a, l.b], [l.b, l.a]]) if (a === k && !seen.has(b)) { seen.add(b); go.push(b); } } return seen; };
    // Un sótano es uno solo: las salas bajo cada hoyo se unen, o ese trazo no sirve.
    if (up) { for (let t = 0; t < 120; t++) { const mine = group(0); if (mine.size === rooms.length) break; bridge(rooms[r.one([...mine])], q => !mine.has(q.id), 22); } if (group(0).size !== rooms.length) return null; }
    let loops = 0; for (let t = 0; t < 160 && loops < G.loops; t++) { const p = r.one(rooms); if (bridge(p, q => !tied(p.id, q.id), 14)) loops++; }
    // Ramales: salen de una sala o de un túnel, tuercen y se acaban. Algunos terminan en un hueco un poco más ancho.
    for (let t = 0, n = 0; t < 200 && n < G.spurs; t++) {
      const all = [...cells.values()].filter(c => plain(c) && !c.shaft && !c.spur), c = r.one(all), d = r.one(DIRS), at = [c.i, c.j], L = r.int(3, G.branch); if (get(c.i + d[0], c.j + d[1])) continue;
      const w = wander(...at, d, L, v => v === c || c.room !== undefined && v.room === c.room || c.link !== undefined && v.link === c.link && max(abs(v.i - c.i), abs(v.j - c.j)) < 2, .5); if (!w) continue; const f = c.f, id = spurs.length; for (const [i, j] of w.path) dig(i, j, f, 2.25 + r.between(-.1, .6), {spur: id});
      const end = w.path[L - 1], more = r() < .6 ? blob(...end, 3, (i, j) => !get(i, j) && !mouthy(i, j) && !near(i, j, v => v.spur === id && (v.i === end[0] && v.j === end[1] || v.i === w.path[L - 2][0] && v.j === w.path[L - 2][1]))).slice(1) : []; for (const [i, j] of more) dig(i, j, f, 2.5, {spur: id}); spurs.push({id, from: at, cells: w.path.concat(more), end: more.at(-1) || end, f}); n++;
    }
    /* Hoyos al sótano. La chimenea está al final de un ramal, se ve desde lejos y es la salida de quien cayó; las fosas están en las
       salas y no siempre se notan. Por el lado «exit» la pared queda limpia para escalar. */
    const ends = new Set(links.flatMap(l => [l.from, l.to]).concat(spurs.map(v => v.from)).map(String)), apart = k => pits.every(o => o.cells.every(c => max(abs(c[0] - k[0]), abs(c[1] - k[1])) > 5)) && !(abs(k[0] - 1) < 4 && k[1] > 0);
    const hole = (cells, exit, level, tag) => { for (const k of cells) { const c = get(...k); delete c.room; delete c.spur; Object.assign(c, {f: FLOOR, pit: pits.length, hole: true}); } pits.push({id: pits.length, cells, exit, deep: F(level), level, ...tag}); };
    const levelOf = f => round((f - base) / LEVEL);
    if (cellar) for (const v of r.mix(spurs)) { const k = v.cells.slice().reverse().find(k => apart(k) && !ends.has(String(k)) && v.cells.length > 1 && whole(v.cells, new Set([String(k)]))); if (!k) continue; const rest = v.cells.filter(o => o !== k), rim = rest.find(o => abs(o[0] - k[0]) + abs(o[1] - k[1]) === 1); if (!rim) continue; v.cells = rest; v.end = rim; hole([k], [k, rim], levelOf(v.f), {kind: 'chimenea', spur: v.id}); break; }
    if (pits.length) for (const q of r.mix(rooms.slice(1)).sort((a, b) => b.tiles.length - a.tiles.length)) {
      if (pits.length > G.pits) break; if (q.tiles.length < 7) continue;
      const can = q.tiles.filter(k => !ends.has(String(k)) && !get(...k).shaft && apart(k));
      for (let t = 0; t < 24 && can.length; t++) {
        const list = [r.one(can)], n = r.int(2, q.tiles.length > 11 ? 4 : 3); while (list.length < n) { const o = can.find(k => !list.includes(k) && list.some(h => abs(h[0] - k[0]) + abs(h[1] - k[1]) === 1)); if (!o) break; list.push(o); } if (list.length < 2) continue;
        const out = new Set(list.map(String)), rest = q.tiles.filter(k => !out.has(String(k))); if (rest.length < 4 || !whole(rest)) continue;
        const exit = r.mix(list.flatMap(h => DIRS.map(d => [h, [h[0] + d[0], h[1] + d[1]]]))).find(([, k]) => rest.some(o => String(o) === String(k))); if (!exit) continue;
        q.tiles = rest; if (out.has(key(q.x, q.z))) [q.x, q.z] = rest[0]; hole(list, exit, q.level, {kind: 'fosa', room: q.id}); break;
      }
    }
    // Agua: pozas donde se nada, y túneles con el agua al tobillo. Lo de abajo junta más.
    const dry = (cx, cz, rad, level, own) => [...cells.values()].every(c => own.has(key(c.i, c.j)) || c.f > level || hypot(max(0, abs(c.i + .5 - cx) - .5), max(0, abs(c.j + .5 - cz) - .5)) > rad);
    const wet = (own, level, tag) => { const ks = own, cx = ks.reduce((a, k) => a + k[0] + .5, 0) / ks.length, cz = ks.reduce((a, k) => a + k[1] + .5, 0) / ks.length, rad = max(...ks.map(k => hypot(abs(k[0] + .5 - cx) + .62, abs(k[1] + .5 - cz) + .62))); if (rad > 7 || pits.some(o => o.cells.some(k => hypot(k[0] + .5 - cx, k[1] + .5 - cz) < rad + 2.4)) || !dry(cx, cz, rad, level, new Set(ks.map(String))) || ponds.some(o => hypot(o.at[0] - cx, o.at[1] - cz) < o.r + rad && abs(o.level - level) < 3)) return false; ponds.push({id: ponds.length, at: [cx, cz], r: rad, level, cells: ks, ...tag}); return true; };
    for (const q of r.mix(up ? rooms : rooms.slice(1)).sort((a, b) => a.level - b.level)) {
      if (ponds.length >= G.ponds) break; if (q.tiles.length < 6 || pits.some(o => o.room === q.id) || ponds.length && r() < .4) continue;
      const can = q.tiles.filter(k => !ends.has(String(k)) && !get(...k).shaft && !get(...k).sky && !(k[0] === q.x && k[1] === q.z)); for (let t = 0; t < 20 && can.length; t++) {
        const pool = [r.one(can)], n = r.int(2, max(2, min(6, floor(q.tiles.length * .45)))); for (let g = 0; g < 30 && pool.length < n; g++) { const o = r.one(can); if (!pool.includes(o) && pool.some(h => abs(h[0] - o[0]) + abs(h[1] - o[1]) === 1)) pool.push(o); }
        const out = new Set(pool.map(String)), rest = q.tiles.filter(k => !out.has(String(k))); if (pool.length < 2 || rest.length < 4 || !whole(rest)) continue; const f = F(q.level); if (!wet(pool, f - .2, {kind: 'poza', room: q.id})) continue;
        for (const k of pool) { const c = get(...k); delete c.room; Object.assign(c, {f: f - 1.5, pond: ponds.length - 1, of: q.id}); } q.tiles = rest; break;
      }
    }
    for (const l of r.mix(links)) { if (ponds.filter(o => o.kind === 'vado').length >= G.fords) break; if (l.kind !== 'libre' || l.tunnel.length < 3) continue; const f = get(...l.tunnel[0]).f; if (l.tunnel.some(k => near(...k, c => abs(c.f - f) < .3 || c.f > f)) || !wet(l.tunnel, f - .07, {kind: 'vado', link: l.id})) continue; for (const k of l.tunnel) Object.assign(get(...k), {f: f - .3, ford: true}); }
    return {seed, size, cells: [...cells.values()], rooms, links, spurs, pits, ponds, start, base, cellar};
  }
  // Entre varios trazos de la misma semilla, el primero que trae todos sus pasos, sus salas, su fosa y su agua.
  function generate({seed, size = sizeOf(seed)}) {
    if (!Number.isSafeInteger(seed) || !Object.hasOwn(SIZES, size)) throw new RangeError('Cueva inválida');
    const G = SIZES[size], lack = p => max(0, G.rooms[0] - p.rooms.length) * 2 + max(0, min(G.needs, 4) - new Set(p.links.map(l => l.kind === 'bajada' ? 'subida' : l.kind)).size) + (p.cellar && p.pits.length < 2 ? 5 : 0) + (p.ponds.length ? 0 : 1) + (size === 'chica' ? 0 : max(0, 2 - p.links.filter(l => l.loop).length)); let best = null, least = 99;
    const cellar = dice(seed ^ 0x6d2b79f5)() < G.cellar; for (let k = 0; k < 30 && least > 0; k++) { const p = draft((seed ^ Math.imul(k, 0x9e3779b1)) >>> 0, size, null, cellar), v = lack(p); if (v < least) { best = p; least = v; } }
    // El sótano se traza después, para que quede justo debajo de los hoyos. Si no cabe, los hoyos se tapan.
    let below = null; if (best.pits.length > 1) for (let k = 0; k < 40 && !below; k++) below = draft((seed ^ Math.imul(k + 101, 0x85ebca6b)) >>> 0, size, best);
    if (!below) { const at = new Map(best.cells.map(c => [c.i + ',' + c.j, c])); for (const o of best.pits) for (const k of o.cells) { const c = at.get(String(k)); delete c.pit; delete c.hole; c.f = o.deep; if (o.kind === 'fosa') { c.room = o.room; best.rooms[o.room].tiles.push(k); } else { c.spur = o.spur; best.spurs[o.spur].cells.push(k); } } best.pits = []; }
    return {...best, seed, below};
  }

  /* Quién vive en la cueva sale de las tablas de fh-mundo-encuentros: primero la dueña de la cueva, luego lo que anda suelto
     en otras salas. Muchas quedan vacías. Cada tirada es oculta. */
  const GROUPS = {chica: [1, 1], mediana: [1, 3], grande: [3, 5]}, CHESTS = {chica: 1, mediana: 2, grande: 4};
  function dwellers(P, r, level, depth, deepest, stand, size, roomy, door) {
    const people = [], encounters = [], lairs = [], all = P.rooms.slice(1).concat(P.below?.rooms || []), table = id => E.roll(r, id, {level, water: P.ponds.length > 0, size});
    let owner = table('cueva'); const [a, b] = GROUPS[size], want = r.int(a, b) + (P.below && size !== 'chica' ? 1 : 0), rooms = [deepest, ...r.mix(all.filter(q => q !== deepest))];
    for (const [n, q] of rooms.concat(rooms).entries()) {
      // La segunda vuelta solo sirve si la dueña no cupo en ninguna sala: se tira otra que sí quepa.
      if (encounters.length >= want || n >= rooms.length && encounters.length) break; if (n >= rooms.length) for (let t = 0; t < 30 && owner.crew.some(v => v.wide) || !t; t++) owner = table('cueva'); if (n < rooms.length && q !== deepest && (q.under !== undefined || P.pits.some(o => o.kind === 'fosa' && P.rooms[o.room] === q)) && r() < .6) continue;
      // La dueña tiene su guarida al fondo; en las demás salas, a veces es su gente y a veces otra cosa que se metió.
      const found = !lairs.length ? owner : r() < .6 ? E.again(r, owner, {level}) : table('suelto'); if (!found || !found.crew.length) continue;
      const list = found.crew, id = 'sala-' + q.name, spots = stand(q, list.length, list.some(v => v.wide)); if (!spots.length) continue; const at = spots.map(s => s.at), mid = [0, 1].map(n => at.reduce((u, v) => u + v[n], 0) / at.length);
      let xp = 0; spots.forEach((s, n) => { const {being, name, tall} = list[n], pid = id + '-' + n, many = list.filter(v => v.name === name); xp += list[n].xp; people.push({id: pid, name: many.length > 1 && spots.length > 1 ? `${name} ${many.indexOf(list[n]) + 1}` : name, oficio: name, beingId: being, seed: `cueva-${P.seed}-${pid}`, foe: id, stream: true, bent: {codicia: 1, sana: 1, miedo: 1}, stats: [[1, being]], at: s.at, y: s.y, yaw: s.yaw, sheet: {str: 12, dex: 12}, dc: 13, darkvision: 18.3, ...(E.BEASTS.has(being) && {beast: true}), ...(E.LURKERS[being] && {lurk: true}), ...(list[n].wide && {den: roomy(q)})}); if (tall) q.need = max(q.need || 0, tall); });
      encounters.push({id, name: found.name, at: mid, r: 9, purse: found.loot.coins ? round(xp * r.int(...found.loot.coins)) : 0, loot: {}, lead: id + '-0', size: spots.length, wild: true, home: door(q), ...(E.LURKERS[list[0].being] && {lurk: E.LURKERS[list[0].being]}), won: 'La sala quedó en silencio.'}); lairs.push({room: q, found});
    }
    return {owner, people, encounters, lairs};
  }

  // La ficha de lugar, con la misma forma que usa cualquier otro del juego.
  function place({seed, size, id = 'cueva', zone = 'templado', climateLocal = null, level = 1, done = []} = {}) {
    const P = generate({seed, ...(size && {size})}), r = dice(seed ^ 0x2545f491), layers = [P, P.below].filter(Boolean), every = layers.flatMap(L => L.cells), I = every.map(c => c.i), J = every.map(c => c.j), i0 = min(...I), j0 = min(...J), i1 = max(...I) + 1, j1 = max(...J) + 1, mid = [(i0 + i1) / 2, (j0 + j1) / 2];
    const X = i => (i - mid[0]) * S, Z = j => (j - mid[1]) * S, at = ([i, j]) => [X(i + .5), Z(j + .5)], land = 2 * ceil((max(i1 - i0, j1 - j0) * S / 2 + 16)), things = [], CHUNK = 7, used = [], over = new Set(done), R2 = dice(seed ^ 0x1b873593), clear = (p, y) => !used.some(u => abs(u[2] - y) < 1.5 && hypot(u[0] - p[0], u[1] - p[1]) < 1.6);
    // Cada piso lleva sus casillas: la misma columna puede tener cueva arriba y sótano abajo.
    for (const L of layers) {
      const map = new Map(L.cells.map(c => [c.i + ',' + c.j, c])), cell = k => map.get(String(k)), taken = new Set(L.links.flatMap(l => [l.from, l.to]).concat(L.spurs.map(v => v.from), L === P ? [[1, 2]] : [], P.pits.flatMap(o => L === P ? [o.exit[1]] : o.cells)).map(String)), solid = new Set();
      // Cabe algo de 3 m de ancho si la casilla y sus cuatro lados son piso parejo y seco: las esquinas quedan a 1.7 m.
      const roomy = k => DIRS.every(d => { const c = cell([k[0] + d[0], k[1] + d[1]]); return c && abs(c.f - cell(k).f) < .5 && !c.hole && c.pond === undefined; });
      const ring = k => { let n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const c = cell([k[0] + a, k[1] + b]); if (c && abs(c.f - cell(k).f) < .5) n++; } return n; }, open4 = k => DIRS.filter(d => { const c = cell([k[0] + d[0], k[1] + d[1]]); return c && abs(c.f - cell(k).f) < .5; }).length;
      // Las casillas libres: lejos de los pasos, con aire alrededor, mirando a la entrada de su sala. wide: lo que no cabe en un pasillo pide una sala ancha.
      const pick = (list, door, n, wide) => list.filter(k => !taken.has(String(k)) && !cell(k).shaft && open4(k) > 1 && (!wide || roomy(k)) && clear(at(k), cell(k).f)).sort((u, v) => min(3, open4(v)) - min(3, open4(u)) || hypot(v[0] - door[0], v[1] - door[1]) - hypot(u[0] - door[0], u[1] - door[1])).reduce((l, k) => { if (l.length < n && clear(at(k), cell(k).f)) { const p = at(k), d = at(door), y = cell(k).f; used.push([...p, y]); l.push({k, at: p, y, yaw: Math.atan2(d[0] - p[0], d[1] - p[1])}); } return l; }, []);
      const doorOf = q => L.links.find(l => l.b === q.id)?.to || [q.x, q.z];
      Object.assign(L, {cell, out: q => at(doorOf(q)), roomy: q => q.tiles.filter(k => open4(k) > 2 && !cell(k).hole && cell(k).pond === undefined && !cell(k).shaft).map(k => [...at(k), cell(k).f]), stand: (q, n, wide) => pick(q.tiles, doorOf(q), n, wide)});
      // Lo macizo (cofres, braseros) nunca tapa el único paso de una sala.
      L.free = (q, n) => { const l = pick(q.tiles.filter(k => whole(q.tiles, new Set([...solid, String(k)]))), doorOf(q), n); for (const s of l) solid.add(String(s.k)); return l; };
      for (const q of L.rooms) { q.layer = L; q.name = (L === P ? '' : 's') + q.id; }
    }
    const depth = new Map([[0, 0]]); for (const q of P.rooms.slice(1)) depth.set(q.id, depth.get(q.from) + 1);
    // La guarida de la dueña: lo más hondo del sótano si lo hay; si no, la sala más lejana.
    const low = P.below?.rooms.slice().sort((a, b) => (a.under !== undefined) - (b.under !== undefined) || b.tiles.length - a.tiles.length)[0], deepest = low && P.size !== 'chica' ? low : P.rooms.reduce((a, b) => depth.get(b.id) > depth.get(a.id) ? b : a), free = (q, n) => q.layer.free(q, n);
    const pack = dwellers(P, R2, level, depth, deepest, (q, n, wide) => q.layer.stand(q, n, wide), P.size, q => q.layer.roomy(q), q => q.layer.out(q)), chests = [], stash = (cid, s, loot, look) => { if (!s) return; chests.push({id: cid, x: s.at[0], z: s.at[1], y: s.y, ...loot, look}); if (look === 'baul') things.push({kind: 'baul', id: cid, x: s.at[0], z: s.at[1], y: s.y, yaw: s.yaw}); else things.push({kind: 'costal', id: cid, x: s.at[0], z: s.at[1], y: s.y, yaw: s.yaw}, {kind: 'huesos', id: cid + '-huesos', x: s.at[0], z: s.at[1], y: s.y, yaw: s.yaw, seed: 1 + R2.int(0, 98)}); };
    // El botín es de quien vive ahí: la banda guarda un cofre, la bestia solo deja los restos de quien se comió.
    for (const {room, found} of pack.lairs) if (chests.length < CHESTS[P.size]) { const s = free(room, 1)[0]; stash('cofre-' + room.name, s, E.treasure(R2, found, {size: P.size, last: room === pack.lairs[0].room}), found.loot.chest ? 'baul' : 'restos'); }
    if (!chests.length) for (const q of P.rooms.slice(1)) { const s = free(q, 1)[0]; if (s) { stash('cofre-' + q.name, s, E.treasure(R2, E.lost, {size: P.size}), 'restos'); break; } }
    if (!chests.length) { const v = P.spurs.find(v => v.cells.length > 1 && !P.pits.some(o => o.spur === v.id)), p = at(v.end), y = P.cell(v.end).f; used.push([...p, y]); stash('ramal-' + v.id, {at: p, y, yaw: 0}, E.treasure(R2, E.lost, {size: P.size}), 'restos'); }
    // Debajo de una fosa queda lo de quien cayó antes.
    for (const o of P.pits) if (o.kind === 'fosa') stash('fosa-' + o.id, free(P.below.rooms.find(q => q.under === o.id), 1)[0], E.treasure(R2, E.fallen, {size: P.size}), 'restos');
    for (const L of layers) for (const v of L.spurs) if (v.cells.length > 2 && R2() < (L === P ? .3 : .6)) { const k = v.end, p = at(k), y = L.cell(k).f; if (P.pits.some(o => String(o.exit[1]) === String(k)) || !clear(p, y)) continue; used.push([...p, y]); stash('ramal-' + (L === P ? '' : 's') + v.id, {at: p, y, yaw: R2() * 6.28}, E.treasure(R2, E.lost, {size: P.size}), 'restos'); }
    // El techo sube donde vive algo grande.
    const plane = P.below ? P.base - 1.8 : null; for (const L of layers) for (const q of L.rooms) if (q.need) for (const k of q.tiles) { const c = L.cell(k); c.c = L === P ? max(c.c, c.f + q.need) : min(plane - .3, max(c.c, c.f + q.need)); }
    const cells = layers.flatMap((L, n) => L.cells.map(c => ({x: X(c.i), z: Z(c.j), ...c, ...(n && {low: true})}))), pools = layers.flatMap((L, n) => L.ponds.map(o => ({kind: 'poza', id: 'poza-' + n + o.id, x: X(o.at[0]), z: Z(o.at[1]), y: o.level, r: o.r * S, level: o.level, depth: o.kind === 'vado' ? .23 : 1.3})));
    const clean = P.pits.flatMap(o => o.kind === 'chimenea' ? o.cells.flatMap(k => DIRS.map(d => [k, [k[0] + d[0], k[1] + d[1]]])) : [o.exit]);
    layers.forEach((L, n) => {
      const parts = new Map(), A = L.cells.map(c => c.i), B = L.cells.map(c => c.j), a0 = min(...A) - 1, b0 = min(...B) - 1; for (let j = b0; j <= max(...B) + 1; j++) for (let i = a0; i <= max(...A) + 1; i++) { const k = floor((i - a0) / CHUNK) + ',' + floor((j - b0) / CHUNK); if (!parts.has(k)) parts.set(k, [i, j]); }
      for (const [i, j] of parts.values()) things.push({kind: 'caverna', id: 'caverna-' + (n ? 's' : '') + i + '_' + j, x: X(0), z: Z(0), y: 0, s: S, seed: 1 + seed % 9973, cells: L.cells, part: [i, j, CHUNK], exits: clean, bottom: n || plane === null ? n ? -1 : P.base - 1.8 : plane, ...(n && {cap: plane, twin: P.cells})});
    });
    things.push(...pools);
    // Lo que hay en cada sala dice quién vive ahí: fogata y paja, altar, huesos, hongos.
    for (const q of layers.flatMap(L => L.rooms)) {
      const lair = pack.lairs.find(l => l.room === q), put = (kind, more = {}) => { const s = free(q, 1)[0]; if (s) things.push({kind, x: s.at[0], z: s.at[1], y: s.y, yaw: r() * 6.28, seed: 1 + floor(r() * 99), ...more}); };
      if (q === P.rooms[0]) put('brasero'); else if (lair) for (const k of lair.found.signs) put(k); else if (r() < .35) put(r.one(['huesos', 'hongos'])); else if (q.layer.ponds.some(o => o.room === q.id)) put('hongos');
    }
    for (const L of layers) for (const v of L.spurs) if (r() < .4) { const k = v.cells[v.cells.length >> 1], p = at(k); if (clear(p, L.cell(k).f)) things.push({kind: 'hongos', x: p[0] + .7, z: p[1], y: L.cell(k).f, yaw: 0, seed: 1 + floor(r() * 99)}); }
    const from = at([1, 4]), [ex, ez] = at([1, 5]), y = P.base + P.start * LEVEL, hints = layers.flatMap(L => L.links.filter(l => WAYS[l.kind].say).map(l => { const cell = L.cell; const all = [l.from, ...l.tunnel, l.to], A = all[l.span[0]], B = all[l.span[0] + l.span[1] + 1], low = l.kind === 'subida' ? A : B; return {kind: l.kind, say: WAYS[l.kind].say, ends: l.kind === 'subida' ? [at(A)] : l.kind === 'bajada' ? [at(all[l.span[0] + l.span[1]])] : [at(A), at(B)], y: cell(l.kind === 'bajada' ? all[l.span[0] + l.span[1]] : A).f}; }));
    // dc: qué tan difícil es notarla a tiempo.
    const pits = P.pits.map(o => ({id: o.kind + '-' + o.id, kind: o.kind, cells: o.cells.map(at), y: o.deep, feet: Math.round((o.deep - FLOOR) / .3048 / 5) * 5, dc: o.kind === 'fosa' ? 9 + R2.int(0, 6) : 0, out: at(o.exit[0]), low: FLOOR}));
    for (const o of layers.flatMap(L => L.ponds)) if (o.kind === 'poza') hints.push({kind: 'agua', say: 'Agua quieta y honda: se puede nadar.', near: 2.4, ends: o.cells.map(at), y: o.level + .2});
    // El trazo que se entrega es solo datos.
    for (const L of layers) { delete L.cell; delete L.roomy; delete L.out; delete L.stand; delete L.free; for (const q of L.rooms) { delete q.layer; delete q.need; } }
    return {
      id, name: SIZES[P.size].label, zone, ...(climateLocal && {climateLocal}), refuge: {at: at([1, 3]), y, yaw: 0, name: 'la entrada de la cueva'}, encounters: pack.encounters.filter(e => !over.has(e.id)),
      cave: {seed, size: P.size, band: pack.owner.id, chests: chests.filter(c => !over.has(c.id)), rooms: P.rooms.length + (P.below?.rooms.length || 0), levels: new Set(P.rooms.map(q => q.level)).size + (P.below ? 1 : 0), cellar: !!P.below, ...(P.below && {split: {y: plane, wells: P.pits.flatMap(o => o.cells.map(k => [at(k)[0], o.deep, at(k)[1]]))}}), high: max(...P.cells.map(c => c.c)), exit: {x: ex, z: ez, half: S / 2}, hints, pits},
      land: {size: land, step: 1, seed: 1 + seed % 997, wave: 0, marks: [{kind: 'llano', x: 0, z: 0, w: land * 1.2, d: land * 1.2, y: 0, path: 1}]},
      things, people: pack.people.filter(p => !over.has(p.foe)), spots: {}, shops: {}, signs: [], routeExits: [], spawn: from, spawnY: y, yaw: Math.PI, plan: P, cells
    };
  }
  return Object.freeze({S, LEVEL, SIZES, WAYS, sizeOf, generate, place});
});
