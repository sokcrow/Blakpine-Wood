/* Lumen · qué hay dentro de cada casilla del mapa HEX.
   La casilla de viaje y la semilla deciden siempre lo mismo: caserío, caserío abandonado, ruina o estanque.
   Este módulo solo arma la ficha del lugar sobre el terreno ya comprobado; no guarda ni toca la partida. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./fh-mundo-aldea') : root.FHMundoAldea, node ? require('./fh-mundo-lugar') : root.FHMundoLugar,
    node ? require('./fh-mundo-hex-escena') : root.FHMundoHexEscena, () => node ? require('./fh-mundo-ruinas-procedural-native') : root.FHMundoRuinasProceduralNative);
  if (node) module.exports = api; else root.FHMundoHexLugares = api;
})(globalThis, function (Aldea, L, Escena, ruins) {
  'use strict';
  const {hypot, sin, cos, atan2, min, max, abs, floor, round, PI} = Math;
  const KINDS = Object.freeze({
    caserio: {label: 'Caserío'}, abandonado: {label: 'Caserío abandonado'},
    ruina: {label: 'Ruinas'}, estanque: {label: 'Estanque'}, cueva: {label: 'Cueva'}
  });
  /* De cada 100 casillas. Lo que falta para 100 es campo sin nada. Por bioma del atlas; F es su parte con bosque.
     Los caseríos vivos siguen el orden que ya tenía el repo: más en vega y pradera, pocos en bosque cerrado, casi ninguno en lo extremo. */
  const ODDS = {
    1: {caserio: 1, abandonado: 8, ruina: 22, estanque: 14, cueva: 35}, 2: {caserio: 6, abandonado: 13, ruina: 24, estanque: 26, cueva: 18}, 3: {caserio: 22, abandonado: 14, ruina: 20, estanque: 28, cueva: 6},
    4: {caserio: 4, abandonado: 18, ruina: 34, estanque: 10, cueva: 18}, 5: {caserio: 20, abandonado: 15, ruina: 22, estanque: 23, cueva: 10}, 6: {caserio: 7, abandonado: 14, ruina: 26, estanque: 26, cueva: 15},
    7: {caserio: 12, abandonado: 17, ruina: 28, estanque: 16, cueva: 15}, 8: {caserio: 12, abandonado: 17, ruina: 28, estanque: 16, cueva: 15}
  };
  const ORDER = ['caserio', 'abandonado', 'ruina', 'estanque', 'cueva'];
  // Si el terreno no da para lo que tocó, se prueba lo siguiente que pide menos espacio llano.
  const THEN = {caserio: ['caserio', 'ruina', 'estanque'], abandonado: ['abandonado', 'ruina', 'estanque'], ruina: ['ruina', 'cueva', 'estanque'], estanque: ['estanque', 'ruina', 'cueva'], cueva: ['cueva', 'ruina', 'estanque']};

  function hash(...parts) { let h = 2166136261; for (const c of parts.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ h >>> 13) >>> 0; }
  function dice(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
  function roll({seed, q, r, code}) {
    if (![q, r].every(Number.isSafeInteger)) throw new RangeError('Casilla inválida');
    const odds = ODDS[code], own = hash('lugar', seed, q, r); if (!odds) return {kind: null, seed: own};
    let k = dice(own)() * 100; for (const kind of ORDER) { k -= odds[kind]; if (k < 0) return {kind, seed: own}; }
    return {kind: null, seed: own};
  }

  const near = (p, points) => { let best = Infinity; for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], x = b[0] - a[0], z = b[1] - a[1], t = max(0, min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z || 1))); best = min(best, hypot(p[0] - a[0] - x * t, p[1] - a[1] - z * t)); } return best; };
  const NEED = {caserio: {half: 43, rise: 7, from: 64}, abandonado: {half: 43, rise: 7, from: 58}, ruina: {half: 22, rise: 5, from: 32}, estanque: {half: 20, rise: 2.6, from: 36}, cueva: {half: 21, rise: 6, from: 40}};

  // El trozo más parejo al alcance, a metros enteros del centro para no mover las muestras del relieve.
  function choose(result, kind) {
    const woods = Escena.wooded(result), {half, rise} = NEED[kind], first = result.grid.tiles[0], center = result.grid.ref.center, relief = first.landSpec.regionalRelief;
    const base = woods ? [0, 1].map(k => center[k] + max(-208, min(208, round(result.spawn[k * 2] - center[k])))) : center, far = woods ? 16 : 64, list = [];
    const roads = (first.landSpec.marks || []).map(m => ({w: m.w || 6, points: m.points.map(p => [p[0] + first.owner.center[0], p[1] + first.owner.center[1]])}));
    for (let dz = -far; dz <= far; dz += 16) for (let dx = -far; dx <= far; dx += 16) {
      const o = [base[0] + dx, base[1] + dz]; if (roads.some(m => near(o, m.points) < half + m.w / 2 + 6)) continue;
      let lo = Infinity, hi = -Infinity; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const y = relief.sampleHeightMetric(o[0] + i * half / 2, o[1] + j * half / 2); lo = min(lo, y); hi = max(hi, y); }
      list.push({o, cost: hi - lo + hypot(dx, dz) * .004});
    }
    list.sort((a, b) => a.cost - b.cost);
    for (const {o, cost} of list.slice(0, 2)) {
      if (cost > rise) break;
      const land = L.terrain({size: half * 2 + 4, step: 1, seed: first.landSpec.seed, marks: [], regionalRelief: {...relief, originMetric: o}});
      let lo = Infinity, hi = -Infinity, sum = 0; for (const y of land.Y) { lo = min(lo, y); hi = max(hi, y); sum += y; }
      if (hi - lo <= rise) return {origin: o, y: sum / land.Y.length, lo};
    }
    return null;
  }

  /* La niebla del juego tapa lo que pasa de unos 40 m: quien llega aparece dentro de esa distancia, no encima: sobre la línea por la que venía, o a un lado si ahí no se puede estar de pie. */
  function approach(spec, land, kind, arrive) {
    const gate = kind === 'caserio' || kind === 'abandonado', a0 = gate ? (arrive[1] < 0 ? PI : 0) : hypot(...arrive) > 1 ? atan2(arrive[0], arrive[1]) : 0;
    for (const d of [NEED[kind].from, NEED[kind].from - 6]) for (const turn of gate ? [0, .2, -.2, .4, -.4, PI, PI + .2, PI - .2] : [0, .4, -.4, .8, -.8, 1.4, -1.4, 2.2, -2.2, PI]) {
      const a = a0 + turn, at = [sin(a) * d, cos(a) * d], end = gate ? [0, 44 * (cos(a) < 0 ? -1 : 1)] : [sin(a) * 6, cos(a) * 6], side = [cos(a), -sin(a)], bend = gate ? 0 : 5 * (d % 4 ? -1 : 1);
      const points = [0, .25, .5, .75, 1].map(t => at.map((v, k) => v + (end[k] - v) * t + side[k] * sin(t * PI * 2) * bend));
      let good = true, before = null;
      for (let i = 1; good && i < points.length; i++) { const n = max(1, Math.ceil(hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))); for (let k = 0; k <= n; k++) { const p = points[i - 1].map((v, q) => v + (points[i][q] - v) * k / n), g = land.ground(...p); if (land.water(...p) !== -Infinity || g.n[1] < .86 || before !== null && abs(g.y - before) > .62) { good = false; break; } before = g.y; } }
      if (good) return {at, points, yaw: atan2(-at[0], -at[1])};
    }
    return null;
  }

  function village(zone, seed) { return JSON.parse(JSON.stringify(Aldea.create({zone, size: 'chica', seed: seed % Aldea.MOST}))); }
  const FLAT = {kind: 'llano', x: 0, z: 0, soft: 14};
  const ground = (town, y) => [{...FLAT, w: 72, d: 72, y}, ...town.land.marks.filter(m => m.kind === 'camino'), ...town.land.marks.filter(m => m.kind === 'llano' && m.path).map(m => ({...m, y: y + (m.y || 0)}))];
  const inTown = t => t.x === undefined || max(abs(t.x), abs(t.z)) < (t.kind === 'tree' ? 47 : 44);

  function caserio(seed, zone, y) {
    const t = village(zone, seed), keep = {};
    for (const k of ['city', 'aldea', 'size', 'settlement', 'tempo', 'refuge', 'streets', 'spots', 'wells', 'rounds', 'shops', 'tasks', 'signs', 'people', 'jobs', 'news', 'guiones', 'oficios', 'budget']) if (t[k] !== undefined) keep[k] = t[k];
    return {...keep, name: t.name, marks: ground(t, y), things: t.things.filter(inTown), clear: p => max(abs(p[0]), abs(p[1])) < 46};
  }
  // Lo que queda de una casa: sus cuatro paredes a distinta altura, con el hueco de la puerta.
  function fallen(h, r, y) {
    const c = cos(h.yaw || 0), s = sin(h.yaw || 0), P = (a, b) => [h.x + a * c + b * s, h.z - a * s + b * c], W = h.w / 2 - .2, D = h.d / 2 - .2, out = [], ring = [[-W, -D], [W, -D], [W, D], [-W, D]];
    for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4], n = max(2, round(hypot(b[0] - a[0], b[1] - a[1]) / 2.2)), gap = i ? -1 : n >> 1; for (let k = 0; k < n; k++) { if (k === gap || r() < .16) continue; const at = t => P(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), u = at(k / n), v = at((k + 1) / n); out.push({kind: 'muralla', a: u, b: v, x: (u[0] + v[0]) / 2, z: (u[1] + v[1]) / 2, y, h: .35 + r() * r() * 2.3, t: .36, plain: true, crown: 0}); } }
    const q = P((r() - .5) * W, (r() - .5) * D); out.push({kind: 'rocks', x: q[0], z: q[1], r: 1.3, n: 5, seed: 1 + floor(r() * 99), big: .42});
    for (let i = 0; i < 2; i++) { const p = P((r() - .5) * W * 1.5, (r() - .5) * D * 1.5); out.push({kind: 'arbusto', x: p[0], z: p[1], r: .5 + r() * .4, h: .6 + r() * .6}); }
    return out;
  }
  function abandonado(seed, zone, y) {
    const t = village(zone, seed), r = dice(hash('abandono', seed)), things = []; let standing = 0;
    for (const h of t.things.filter(inTown)) {
      if (h.kind === 'casa') {
        if (standing < 3 && r() < .35 || h.floors > 1 && standing < 4) { standing++; things.push({...h, furnish: (h.furnish || []).filter(() => r() < .3), ivy: [0, 1, 2, 3].filter(() => r() < .6)}); }
        else things.push(...fallen(h, r, y));
      } else if (['tree', 'arbusto', 'rocks', 'pozo', 'fuente', 'banco', 'tocon', 'lena', 'barrel'].includes(h.kind) && (h.kind === 'tree' || r() < .8)) things.push(h);
    }
    for (let i = 0; i < 26; i++) { const a = r() * 2 * PI, d = 6 + r() * 34, x = sin(a) * d, z = cos(a) * d; if (t.things.some(h => h.kind === 'casa' && hypot(h.x - x, h.z - z) < hypot(h.w, h.d) / 2 + .8)) continue; things.push({kind: 'arbusto', x, z, r: .45 + r() * .5, h: .5 + r() * .7}); }
    return {name: t.name + ' (abandonado)', marks: ground(t, y), things, clear: p => max(abs(p[0]), abs(p[1])) < 46};
  }
  function estanque(seed, zone, spot) {
    const r = dice(hash('estanque', seed)), R = 8 + r() * 7, n = 22, p1 = r() * 6, p2 = r() * 6, level = spot.y - .22, shape = a => R * (.86 + .13 * sin(2 * a + p1) + .07 * sin(3 * a + p2)), things = [];
    const polygon = Array.from({length: n}, (_, i) => { const a = i / n * 2 * PI, d = shape(a); return [sin(a) * d, cos(a) * d]; });
    for (let i = 0; i < 12; i++) { const a = r() * 2 * PI, d = shape(a) + .7 + r() * 3.2, x = sin(a) * d, z = cos(a) * d, k = r(); things.push(k < .35 ? {kind: 'rocks', x, z, r: .9, n: 3, seed: 1 + floor(r() * 99), big: .5} : zone === 'calor' && k < .6 ? {kind: 'pasto', x, z, r: 1.6, h: .9} : k < .75 ? {kind: 'arbusto', x, z, r: .4 + r() * .4, h: .5 + r() * .6, flor: zone !== 'nieve' && r() < .5} : {kind: 'pasto', x, z, r: 1.4 + r(), h: 1.1}); }
    return {name: 'Estanque', marks: [{...FLAT, w: R * 2.1, d: R * 2.1, y: spot.y, soft: 12}, {kind: 'agua_poligono', type: 'lake', level, deep: 1.5, polygon}], things, clear: p => hypot(...p) < shape(atan2(p[0], p[1])) + 3, edge: a => shape(a) + 2.2};
  }
  // Una cueva de una sola planta: boca, pasillo con vueltas, cámara al fondo y un ramal. La boca mira a quien llega.
  const SIDE = 2.6;
  function cueva(seed, trail, y) {
    const r = dice(hash('cueva', seed)), cells = new Map(), dig = (i, j) => cells.set(i + ',' + j, [i, j]), yaw = atan2(...trail.at), things = [];
    let i = 0, j = 2; dig(0, 3); dig(0, 2); const way = [[0, 3], [0, 2]], step = () => { dig(i, j); way.push([i, j]); };
    for (let k = 0; k < 2; k++) { j--; step(); const turn = r() < .5 ? -1 : 1, n = r() < .6 ? 1 : 0; for (let m = 0; m < n && abs(i + turn) < 3; m++) { i += turn; step(); } }
    j--; step(); const big = i > 0 ? -1 : 1, hall = []; for (let b = 1; b <= 3; b++) for (let a = -1; a <= 1; a++) if (b < 3 || r() < .6) { dig(i + a, j - b); hall.push([i + a, j - b]); }
    const arm = [[i + big, j + 1], [i + 2 * big, j + 1]], room = [i + 2 * big, j]; for (const c of [...arm, room]) dig(...c);
    const cs = cos(yaw), sn = sin(yaw), P = (a, b) => [(a * cs + b * sn) * SIDE, (-a * sn + b * cs) * SIDE], mid = c => P(c[0] + .5, c[1] + .5), off = P(-.5, 0), put = (c, da, db, more) => { const p = P(c[0] + .5 + da, c[1] + .5 + db); things.push({...more, x: p[0] + off[0], z: p[1] + off[1]}); };
    things.push({kind: 'cueva', id: 'cueva', name: 'Cueva', x: off[0], z: off[1], y, yaw, cells: [...cells.values()], s: SIDE, seed: 1 + seed % 9973});
    for (const c of hall) if (r() < .34) put(c, r() * .5 - .25, r() * .5 - .25, {kind: 'rocks', r: .5, n: 2, seed: 1 + floor(r() * 99), big: .34});
    if (r() < .55) { put(room, 0, 0, {kind: 'heno', yaw}); put(arm[1], 0, .1, {kind: 'fogata', seed: 1 + floor(r() * 99)}); } else put(room, 0, 0, {kind: 'barril_caido', yaw});
    for (let k = 0; k < 10; k++) { const a = r() * 2 * PI, d = 17 + r() * 4, x = sin(a) * d, z = cos(a) * d; if (abs(atan2(sin(a - yaw), cos(a - yaw))) > .5) things.push(k % 2 ? {kind: 'arbusto', x, z, r: .5 + r() * .4, h: .6 + r() * .6} : {kind: 'rocks', x, z, r: 1.4, n: 4, seed: 1 + floor(r() * 99), big: .7}); }
    const door = mid([0, 4]).map((v, k) => v + off[k]), last = mid(hall[1]).map((v, k) => v + off[k]);
    return {name: 'Cueva', marks: [{...FLAT, w: 34, d: 34, y, soft: 10}, {kind: 'superficie_poligono', material: 'tierra', rings: [...cells.values()].map(([i, j]) => [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(c => P(...c).map((v, k) => v + off[k])))}], things, at: last, door, clear: p => hypot(...p) < 21, route: [...way.map(c => mid(c).map((v, k) => v + off[k])), last]};
  }
  // El generador de ruinas del repo, en una ventana de 128 m con el sendero como su camino.
  function ruina(seed, spec, trail) {
    const H = 63, u = trail.at.map(v => v / hypot(...trail.at)), points = [u.map(v => v * 30), u.map(v => v * 8), u.map(v => -v * 20)], road = {id: 'sendero', width: 2.2, points}, mark = {kind: 'camino', materialOnly: true, w: 2.2, points};
    const land = {size: 128, step: 1, seed: spec.land.seed, marks: [mark], regionalRelief: spec.land.regionalRelief}, terrain = L.terrain(land), owner = {id: 'lugar', polygon: [[-H, -H], [H, -H], [H, H], [-H, H]]};
    const found = [], reservations = [];
    for (let k = 0; k < 6 && found.length < 3; k++) { const q = ruins().generate({seed: (hash('ruina', seed, k) >>> 1), spec: {id: 'ruina', land, things: [], people: [], spots: {}, shops: {}, routeExits: [], spawn: [0, 0]}, terrain, owner, road, reservations, biome: 'hex'}); if (q.ok) { found.push(q); reservations.push(...q.reservations); } }
    if (!found.length) return null;
    const r = dice(hash('piedras', seed)), things = JSON.parse(JSON.stringify(found.flatMap(q => q.things))), marks = [mark, ...JSON.parse(JSON.stringify(found.flatMap(q => q.marks)))];
    for (let i = 0; i < 9; i++) { const q = found[i % found.length].entry, x = q[0] + (r() - .5) * 20, z = q[1] + (r() - .5) * 20; if (reservations.some(b => x > b.bounds[0] - 1.6 && x < b.bounds[2] + 1.6 && z > b.bounds[1] - 1.6 && z < b.bounds[3] + 1.6) || near([x, z], points) < 2.6) continue; things.push(i % 3 ? {kind: 'arbusto', x, z, r: .5 + r() * .4, h: .6 + r() * .6} : {kind: 'rocks', x, z, r: 1.2, n: 4, seed: 1 + floor(r() * 99), big: .5}); }
    const at = found[0].entry, box = found.map(q => q.reservations[0].bounds);
    return {name: 'Ruinas', marks, things, at, trail: points, clear: p => near(p, points) < 2.2 || reservations.some(b => p[0] > b.bounds[0] - 2 && p[0] < b.bounds[2] + 2 && p[1] > b.bounds[1] - 2 && p[1] < b.bounds[3] + 2), parts: box.length};
  }

  /* Devuelve la ficha del HEX con su sitio de interés, o la del campo solo cuando no toca o no cabe ninguno. */
  function place(result, {seed = 'eirden', cell, kind: forced} = {}) {
    const fact = result.localFact, own = roll({seed, ...cell, code: fact.code}), zone = Escena.climate(fact).zone;
    for (const kind of THEN[forced || own.kind] || []) {
      const spot = choose(result, kind); if (!spot) continue;
      const spec = Escena.place(result, {origin: spot.origin}), arrive = spec.spawn;
      const made = kind === 'caserio' ? caserio(own.seed, zone, spot.y) : kind === 'abandonado' ? abandonado(own.seed, zone, spot.y) : kind === 'estanque' ? estanque(own.seed, zone, spot) : null;
      const base = spec.land.marks, land = L.terrain({...spec.land, size: 192, marks: [...base, ...(made?.marks || [])].filter(m => m.kind !== 'camino')}), trail = approach(spec, kind === 'estanque' ? {ground: land.ground, water: () => -Infinity} : land, kind, arrive);
      if (!trail) continue;
      const what = made || (kind === 'cueva' ? cueva(own.seed, trail, spot.y) : ruina(own.seed, spec, trail)); if (!what) continue;
      let points = kind === 'ruina' ? [trail.at, what.trail[0]] : kind === 'cueva' ? [trail.at, what.door] : trail.points;
      if (kind === 'estanque') { const a = atan2(...trail.at), d = what.edge(a); points = [trail.at, ...trail.points.slice(1, -1).filter(p => hypot(...p) > d + 4), [sin(a) * d, cos(a) * d]]; }
      const clear = p => what.clear(p) || near(p, points) < 2.2 || hypot(p[0] - trail.at[0], p[1] - trail.at[1]) < 2.6, {marks, things, clear: _, edge, parts, trail: path, at, name, door, route, ...more} = what;
      return {...spec, ...more, name, spawn: trail.at, yaw: trail.yaw, land: {...spec.land, marks: [...base, ...marks, {kind: 'camino', materialOnly: true, w: 2.2, points}]},
        things: [...spec.things.filter(t => !clear([t.x, t.z])), ...things], lugar: {kind, name, q: cell.q, r: cell.r, at: at || [0, 0], sendero: points, ...(route && {adentro: route})}};
    }
    return {...Escena.place(result), lugar: null};
  }
  // Lo descubierto se recuerda en este aparato: casilla, clase y nombre, nada de la partida.
  const STORE = 'lumen.hex.lugares', MOST = 2000;
  function known(storage) { try { const v = JSON.parse(storage.getItem(STORE) || '[]'); return Array.isArray(v) ? v.filter(p => Array.isArray(p) && Number.isSafeInteger(p[0]) && Number.isSafeInteger(p[1]) && Object.hasOwn(KINDS, p[2])).map(([q, r, kind, name]) => ({q, r, kind, name: String(name || KINDS[kind].label).slice(0, 60)})) : []; } catch { return []; } }
  function discover(storage, {q, r, kind, name}) { const all = known(storage).filter(p => p.q !== q || p.r !== r); all.push({q, r, kind, name}); try { storage.setItem(STORE, JSON.stringify(all.slice(-MOST).map(p => [p.q, p.r, p.kind, p.name]))); return true; } catch { return false; } }
  const metric = n => [(n.x - 80) * 4687.5, (n.y - 72) * 4687.5]; // atlas de Eirden a metros, como la sesión HEX
  return Object.freeze({KINDS, ODDS, STORE, roll, place, known, discover, metric});
});
