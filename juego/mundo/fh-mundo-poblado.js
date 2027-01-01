/* Lumen · poblados que se arman solos: hamlet, villa, puerto, pueblo, ciudad chica, ciudad grande y metrópolis.
 * plan(pedido) da el trazo: caminos, calles, plazas, barrios, murallas, puertas, puentes, muelles, lotes y campos. No hace casas: cada lote
 * pide la suya con house(plan, lote). Puro y sin Math.sin, hypot ni exp, que cambian de un aparato a otro: la misma semilla da el mismo poblado.
 * Cada casilla HEX mide 500 m de lado a lado, punta arriba; un poblado grande ocupa varias pegadas y su trazo es uno solo. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoPoblado = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {sqrt, min, max, abs, floor, ceil, round, imul} = Math, clamp = (v, a, b) => max(a, min(b, v)), len = (x, z) => sqrt(x * x + z * z), dist = (a, b) => len(a[0] - b[0], a[1] - b[1]);
  const CELL = 500, R3 = sqrt(3), RADIUS = CELL / R3, near = q => 1 / ((1 + q * q) * (1 + q * q));
  const unit = (x, z) => { const l = len(x, z) || 1; return [x / l, z / l]; };
  // Gira un vector con la media tangente, que solo usa sumas y divisiones.
  const turn = ([x, z], t) => { const k = 1 + t * t, c = (1 - t * t) / k, s = 2 * t / k; return [x * c - z * s, x * s + z * c]; };
  const WIND = []; { let v = [1, 0]; for (let i = 0; i < 24; i++) { WIND.push(v); v = turn(v, .13165249758739583); } }
  function yawOf([nx, nz]) { // ángulo de un frente: atan2(nx, nz) con un polinomio
    const a = abs(nx), b = abs(nz), q = min(a, b) / (max(a, b) || 1), s = q * q; let r = ((-.0464964749 * s + .15931422) * s - .327622764) * s * q + q;
    if (a > b) r = 1.5707963267948966 - r; if (nz < 0) r = 3.141592653589793 - r; return round((nx < 0 ? -r : r) * 1e4) / 1e4;
  }
  function dice(...key) { let h = 2166136261; for (const c of key.join('|')) h = imul(h ^ c.charCodeAt(0), 16777619); let s = h >>> 0; const next = () => { s = s + 0x6D2B79F5 | 0; let t = imul(s ^ s >>> 15, 1 | s); t = t + imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; next.in = (a, b) => a + (b - a) * next(); next.int = (a, b) => floor(next.in(a, b + 1)); next.of = l => l[floor(next() * l.length)]; return next; }
  const hash = (x, y, s) => { let h = imul(x, 374761393) ^ imul(y, 668265263) ^ imul(s, 1274126177); h = imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const noise = (x, y, s) => { const i = floor(x), j = floor(y), e = t => t * t * (3 - 2 * t), u = e(x - i), v = e(y - j), a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };

  // ---------- los tipos ----------
  // phases: cada etapa en que creció. wall: muralla en pie; ring: la muralla se tiró y quedó una ronda. area en m².
  const TYPES = Object.freeze({
    hamlet: {name: 'Hamlet', spaces: 1, roads: 2, phases: [], green: 0, farms: 2, homes: [6, 11]},
    villa: {name: 'Villa', spaces: 1, roads: 3, phases: [{area: 42000}], plaza: [40, 32], farms: 5, kinds: ['campesino']},
    puerto: {name: 'Puerto', spaces: 1, roads: 2, phases: [{area: 74000}], plaza: [46, 34], farms: 3, quay: 260, kinds: ['mercado', 'puerto', 'pescadores', 'alto']},
    pueblo: {name: 'Pueblo', spaces: 2, roads: 3, phases: [{area: 105000, wall: 'empalizada'}], plaza: [48, 36], farms: 9, kinds: ['mercado', 'artesanal', 'vecinal']},
    ciudad_chica: {name: 'Ciudad chica', spaces: 3, roads: 3, phases: [{area: 205000, wall: 'muralla'}], plaza: [62, 44], farms: 14, citadel: 5200, kinds: ['mercado', 'noble', 'artesanal', 'vecinal', 'curtidores']},
    ciudad_grande: {name: 'Ciudad grande', spaces: 5, roads: 4, phases: [{area: 92000, ring: 7}, {area: 430000, wall: 'muralla'}], plaza: [70, 50], farms: 22, citadel: 7800, quay: 180, kinds: ['casco', 'noble', 'artesanal', 'mercado', 'puerto', 'curtidores', 'vecinal', 'vecinal', 'ensanche']},
    metropolis: {name: 'Metrópolis', spaces: 7, roads: 6, phases: [{area: 88000, wall: 'muralla'}, {area: 330000, ring: 11}, {area: 830000, wall: 'muralla', nuclei: 2}], plaza: [84, 58], farms: 26, citadel: 9800, quay: 300, kinds: ['casco', 'noble', 'mercado', 'academia', 'puerto', 'artesanal', 'curtidores', 'aldea', 'aldea', 'ensanche', 'vecinal', 'vecinal', 'vecinal', 'artesanal']}
  });
  // sep: metros entre calles largas y entre travesías. w, d: frente y fondo de la casa. gap 0: pared con pared.
  const DISTRICTS = Object.freeze({
    casco: {name: 'Casco viejo', sep: [35, 46], w: [5.5, 8.5], d: [9, 12], gap: 0, floors: [2, 3], shop: .35, loose: 1},
    mercado: {name: 'Barrio del mercado', sep: [42, 58], w: [6, 9.5], d: [11, 14], gap: 0, floors: [2, 4], shop: .75, loose: .4},
    noble: {name: 'Barrio alto', sep: [66, 92], w: [13, 20], d: [13, 18], gap: 5, floors: [2, 3], shop: 0, set: 2.5, use: 'mansion', loose: .2},
    artesanal: {name: 'Barrio de talleres', sep: [46, 66], w: [7.5, 12], d: [11, 15], gap: .0, floors: [1, 3], shop: .5, use: 'taller', loose: .5},
    curtidores: {name: 'Curtidores', sep: [48, 70], w: [8, 13], d: [10, 14], gap: 1.6, floors: [1, 2], shop: .1, use: 'taller', loose: .7},
    puerto: {name: 'Barrio del puerto', sep: [44, 60], w: [7, 11], d: [12, 16], gap: 0, floors: [2, 3], shop: .45, loose: .3},
    pescadores: {name: 'Pescadores', sep: [38, 52], w: [6, 8.5], d: [8, 10], gap: 1.4, floors: [1, 2], shop: .05, loose: .8},
    alto: {name: 'Vecinos de arriba', sep: [48, 70], w: [7.5, 11], d: [9, 12], gap: 3, floors: [1, 2], shop: .05, set: 1.5, loose: .6},
    vecinal: {name: 'Vecindad', sep: [46, 68], w: [7, 10.5], d: [9, 12], gap: 1.2, floors: [1, 2], shop: .1, set: .6, loose: .6},
    campesino: {name: 'Vecinos del prado', sep: [74, 92], w: [8, 11], d: [9, 12], gap: 9, floors: [1, 2], shop: .06, set: 2.5, loose: .9},
    aldea: {name: 'Aldea absorbida', sep: [44, 58], w: [7, 10], d: [9, 12], gap: 1.8, floors: [1, 2], shop: .15, set: .8, loose: 1},
    academia: {name: 'Academia', sep: [54, 74], w: [9, 14], d: [11, 15], gap: 1, floors: [2, 3], shop: .3, loose: .2},
    ensanche: {name: 'Ensanche', sep: [54, 76], w: [8, 11], d: [12, 15], gap: 0, floors: [3, 4], shop: .3, grid: 1, loose: 0},
    arrabal: {name: 'Arrabal', sep: [60, 80], w: [6.5, 10], d: [8, 11], gap: 2.4, floors: [1, 2], shop: .2, set: 1}
  });
  const BYNAME = ['del Pozo', 'de las Ánimas', 'del Tejo', 'de la Cruz Rota', 'del Gallo', 'de la Sal', 'del Molino', 'de los Cuervos', 'del Puente Viejo', 'de la Cera', 'del Olmo', 'de San Brán', 'de la Lana', 'del Yunque', 'de la Hoz', 'del Vado'];
  const SHAPES = {1: [[0, 0]], 2: [[0, 0], [1, 0]], 3: [[0, 0], [1, 0], [0, 1]], 5: [[0, 0], [1, 0], [-1, 1], [0, 1], [1, -1]], 7: [[0, 0], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]};
  const cellCenter = ([q, r]) => [CELL * (q + r / 2), CELL * R3 / 2 * r];
  const inCell = (c, x, z) => { const a = abs(x - c[0]), b = abs(z - c[1]); return a <= CELL / 2 && b <= RADIUS - a / R3; };

  // ---------- la retícula de medidas ----------
  function survey(cells, terrain, s) {
    const C = cells.map(cellCenter), x0 = min(...C.map(c => c[0])) - CELL / 2 - 2 * s, z0 = min(...C.map(c => c[1])) - RADIUS - 2 * s, nx = ceil((max(...C.map(c => c[0])) + CELL / 2 + 2 * s - x0) / s) + 1, nz = ceil((max(...C.map(c => c[1])) + RADIUS + 2 * s - z0) / s) + 1, N = nx * nz;
    const G = {s, x0, z0, nx, nz, N, C, h: new Float32Array(N), wet: new Uint8Array(N), gx: new Float32Array(N), gz: new Float32Array(N), slope: new Float32Array(N)}, out = new Uint8Array(N);
    G.xy = k => [x0 + (k % nx) * s, z0 + floor(k / nx) * s]; G.at = (x, z) => clamp(round((z - z0) / s), 0, nz - 1) * nx + clamp(round((x - x0) / s), 0, nx - 1);
    G.y = (x, z) => { const g = terrain.ground(x, z); return round((typeof g === 'number' ? g : g.y) * 64) / 64; };
    G.water = (x, z) => { const w = terrain.water ? terrain.water(x, z) : -Infinity; return w > -1e6 && w > G.y(x, z) + .05 ? w : -Infinity; };
    for (let k = 0; k < N; k++) { const [x, z] = G.xy(k); G.h[k] = G.y(x, z); G.wet[k] = G.water(x, z) > -1e6 ? 1 : 0; out[k] = C.some(c => inCell(c, x, z)) ? 0 : 1; }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, a = G.h[i ? k - 1 : k], b = G.h[i < nx - 1 ? k + 1 : k], c = G.h[j ? k - nx : k], d = G.h[j < nz - 1 ? k + nx : k]; G.gx[k] = (b - a) / (2 * s); G.gz[k] = (d - c) / (2 * s); G.slope[k] = len(G.gx[k], G.gz[k]); }
    G.out = out; G.edge = spread(G, out); G.dWater = spread(G, G.wet); G.dLand = spread(G, G.wet, 0);
    // Mar o lago: agua a la que no se le ve la otra orilla. Lo demás es río y se puede cruzar con puente.
    const deep = new Uint8Array(N); for (let k = 0; k < N; k++) deep[k] = G.wet[k] && G.dLand[k] > 26 ? 1 : 0; const dDeep = spread(G, deep); G.sea = new Uint8Array(N); for (let k = 0; k < N; k++) G.sea[k] = G.wet[k] && dDeep[k] < 30 ? 1 : 0; G.dSea = spread(G, G.sea);
    const sum = f => { const S = new Float64Array((nx + 1) * (nz + 1)); for (let j = 0; j < nz; j++) { let row = 0; for (let i = 0; i < nx; i++) { row += f[j * nx + i]; S[(j + 1) * (nx + 1) + i + 1] = S[j * (nx + 1) + i + 1] + row; } } return (k, r) => { const i = k % nx, j = floor(k / nx), q = round(r / s), a = max(0, i - q), b = min(nx, i + q + 1), c = max(0, j - q), d = min(nz, j + q + 1); return (S[d * (nx + 1) + b] - S[c * (nx + 1) + b] - S[d * (nx + 1) + a] + S[c * (nx + 1) + a]) / ((b - a) * (d - c)); }; };
    G.meanSlope = sum(G.slope); G.meanWet = sum(G.wet); G.meanH = sum(G.h); G.sum = sum;
    return G;
  }
  // Metros a la casilla marcada más cercana.
  function spread(G, mask, hit = 1) {
    const {nx, nz, N, s} = G, D = new Float32Array(N).fill(1e6), a = s, b = s * sqrt(2); for (let k = 0; k < N; k++) if (mask[k] === hit) D[k] = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; let v = D[k]; if (i) v = min(v, D[k - 1] + a); if (j) { v = min(v, D[k - nx] + a); if (i) v = min(v, D[k - nx - 1] + b); if (i < nx - 1) v = min(v, D[k - nx + 1] + b); } D[k] = v; }
    for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; let v = D[k]; if (i < nx - 1) v = min(v, D[k + 1] + a); if (j < nz - 1) { v = min(v, D[k + nx] + a); if (i) v = min(v, D[k + nx - 1] + b); if (i < nx - 1) v = min(v, D[k + nx + 1] + b); } D[k] = v; }
    return D;
  }
  // Para cada casilla, el punto más cercano de unas líneas: distancia y rumbo.
  function nearest(G, lines) {
    const {nx, nz, N} = G, P = [], I = new Int32Array(N).fill(-1), d2 = (k, p) => { const [x, z] = G.xy(k); return (x - p[0]) ** 2 + (z - p[1]) ** 2; };
    for (const l of lines) { const q = resample(l, G.s * .7); for (let i = 0; i < q.length; i++) { const a = q[max(0, i - 1)], b = q[min(q.length - 1, i + 1)], k = G.at(...q[i]), p = [...q[i], ...unit(b[0] - a[0], b[1] - a[1])]; P.push(p); if (I[k] < 0 || d2(k, p) < d2(k, P[I[k]])) I[k] = P.length - 1; } }
    const look = (k, m) => { if (I[m] >= 0 && I[m] !== I[k] && (I[k] < 0 || d2(k, P[I[m]]) < d2(k, P[I[k]]))) I[k] = I[m]; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i) look(k, k - 1); if (j) { look(k, k - nx); if (i) look(k, k - nx - 1); if (i < nx - 1) look(k, k - nx + 1); } }
    for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; if (i < nx - 1) look(k, k + 1); if (j < nz - 1) { look(k, k + nx); if (i) look(k, k + nx - 1); if (i < nx - 1) look(k, k + nx + 1); } }
    const D = new Float32Array(N).fill(1e6); if (P.length) for (let k = 0; k < N; k++) D[k] = sqrt(d2(k, P[I[k]])); return {D, dir: k => P.length ? [P[I[k]][2], P[I[k]][3]] : [1, 0], P, I};
  }
  function heap() { const H = [], V = []; return {get size() { return H.length; }, push(v, k) { let i = H.length; H.push(v); V.push(k); while (i) { const p = i - 1 >> 1; if (H[p] <= v) break; H[i] = H[p]; V[i] = V[p]; i = p; } H[i] = v; V[i] = k; }, pop() { const r = V[0]; this.cost = H[0]; const v = H.pop(), k = V.pop(), n = H.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && H[c + 1] < H[c]) c++; if (H[c] >= v) break; H[i] = H[c]; V[i] = V[c]; i = c; } H[i] = v; V[i] = k; } return r; }}; }
  const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2], [1, -2], [2, -1]];

  // ---------- líneas ----------
  function resample(p, step) { const out = [p[0]]; let left = step; for (let i = 1; i < p.length; i++) { let [x, z] = p[i - 1], l = dist(p[i - 1], p[i]); if (!l) continue; const ux = (p[i][0] - x) / l, uz = (p[i][1] - z) / l; while (l >= left) { x += ux * left; z += uz * left; l -= left; left = step; out.push([x, z]); } left -= l; } if (dist(out[out.length - 1], p[p.length - 1]) > step * .3 || out.length < 2) out.push(p[p.length - 1]); else out[out.length - 1] = p[p.length - 1]; return out; }
  function simplify(p, tol) { if (p.length < 3) return p.slice(); const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [[0, p.length - 1]]; while (st.length) { const [a, b] = st.pop(), A = p[a], l = dist(A, p[b]), ux = (p[b][0] - A[0]) / (l || 1), uz = (p[b][1] - A[1]) / (l || 1); let w = tol, m = -1; for (let i = a + 1; i < b; i++) { const d = l < 1e-6 ? dist(A, p[i]) : abs((p[i][0] - A[0]) * uz - (p[i][1] - A[1]) * ux); if (d > w) { w = d; m = i; } } if (m > 0) { keep[m] = 1; st.push([a, m], [m, b]); } } return p.filter((_, i) => keep[i]); }
  function relax(p, times, closed) { for (let t = 0; t < times; t++) { const n = p.length; p = p.map((v, i) => !closed && (!i || i === n - 1) ? v : [(p[(i + n - 1) % n][0] + 2 * v[0] + p[(i + 1) % n][0]) / 4, (p[(i + n - 1) % n][1] + 2 * v[1] + p[(i + 1) % n][1]) / 4]); } return p; }
  const inside = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [e, f] = poly[j]; if (b > z !== f > z && x < a + (e - a) * (z - b) / (f - b)) c = !c; } return c; };
  const cross = (a, b, c, d) => { const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], k = rx * sz - rz * sx; if (abs(k) < 1e-9) return null; const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / k; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null; };
  const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
  function ruler(p) { const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + dist(p[i - 1], p[i])); return {long: cum[cum.length - 1], cum, at(s) { s = clamp(s, 0, cum[cum.length - 1]); let a = 1, b = cum.length - 1; while (a < b) { const m = a + b >> 1; if (cum[m] < s) a = m + 1; else b = m; } const t = (s - cum[a - 1]) / (cum[a] - cum[a - 1] || 1); return [p[a - 1][0] + (p[a][0] - p[a - 1][0]) * t, p[a - 1][1] + (p[a][1] - p[a - 1][1]) * t]; }}; }

  // ---------- rectángulos en el suelo ----------
  // u: a lo ancho; el frente mira a -n. Dos rectángulos chocan si ningún eje los separa.
  const rect = (x, z, ux, uz, hw, hd) => ({x, z, ux, uz, hw, hd, r: len(hw, hd)});
  const corners = b => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [b.x + b.ux * b.hw * i - b.uz * b.hd * j, b.z + b.uz * b.hw * i + b.ux * b.hd * j]);
  function hits(a, b, slack) {
    const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > (a.r + b.r) ** 2) return false; const c = abs(a.ux * b.ux + a.uz * b.uz), s = abs(a.ux * b.uz - a.uz * b.ux);
    return abs(dx * a.ux + dz * a.uz) < a.hw + b.hw * c + b.hd * s - slack && abs(-dx * a.uz + dz * a.ux) < a.hd + b.hw * s + b.hd * c - slack && abs(dx * b.ux + dz * b.uz) < b.hw + a.hw * c + a.hd * s - slack && abs(-dx * b.uz + dz * b.ux) < b.hd + a.hw * s + a.hd * c - slack;
  }
  function shelf(size = 20) {
    const M = new Map(), each = (b, f) => { const c = corners(b), i0 = floor(min(...c.map(p => p[0])) / size), i1 = floor(max(...c.map(p => p[0])) / size), j0 = floor(min(...c.map(p => p[1])) / size), j1 = floor(max(...c.map(p => p[1])) / size); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (f(i * 65536 + j)) return true; return false; };
    return {add(b) { each(b, k => { const l = M.get(k); if (l) l.push(b); else M.set(k, [b]); }); return b; }, hit: (b, slack = .05, skip) => each(b, k => { const l = M.get(k); if (l) for (const o of l) if (!skip?.(o) && hits(b, o, slack)) return true; return false; })};
  }
  const strip = (a, b, w, more = 0) => { const l = dist(a, b) || 1e-3; return rect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / l, (b[1] - a[1]) / l, l / 2 + more, w / 2); };

  function plan(ask = {}) {
    const type = ask.type, K = TYPES[type]; if (!K) throw new RangeError('Tipo de poblado desconocido: ' + type);
    const seed = ask.seed ?? 1, terrain = ask.terrain; if (typeof terrain?.ground !== 'function') throw new TypeError('Falta el terreno');
    const cells = (ask.cells || SHAPES[K.spaces]).map(c => [c[0], c[1]]), G = survey(cells, terrain, ask.grid || 6), {s, nx, N} = G, rng = (...k) => dice(seed, type, ...k);
    const P = {version: 1, type, name: K.name, seed, cells, climate: ask.climate || 'templado', culture: ask.culture || 'humana', streets: [], plazas: [], districts: [], walls: [], gates: [], bridges: [], piers: [], lots: [], fields: [], spots: [], notes: []};
    const mid = [0, 1].map(i => G.C.reduce((a, c) => a + c[i], 0) / G.C.length), block = new Uint8Array(N), busy = shelf(), phases = K.phases, last = phases[phases.length - 1];

    // ---------- dónde nace ----------
    const pick = (score, ok = () => true) => { let b = -1e9, m = -1; for (let k = 0; k < N; k++) { if (G.wet[k] || G.out[k] || !ok(k)) continue; const v = score(k); if (v > b) { b = v; m = k; } } return m; };
    const shelter = k => { const w = G.meanWet(k, 190); return 1 - abs(w - .36) * 2.2; }, big = K.spaces > 2, jig = rng('sitio').int(1, 1e6), anyWet = G.wet.includes(1);
    const c0 = pick(k => {
      const [x, z] = G.xy(k), dc = len(x - mid[0], z - mid[1]), w = G.dWater[k]; let v = -G.meanSlope(k, big ? 110 : 60) * 16 - G.slope[k] * 5 - dc / (big ? 150 : 170) + hash(k % nx, floor(k / nx), jig) * .12;
      if (type === 'puerto') v += G.dSea[k] < 1e5 ? 3 * near((G.dSea[k] - 62) / 40) + 2 * shelter(k) : 3 * near((w - 62) / 40); else if (anyWet) v += 1.6 * near((w - (big ? 110 : 75)) / 60); return v;
    }, k => G.edge[k] > (big ? 200 : 120) && G.dWater[k] > 30);
    if (c0 < 0) throw new RangeError('No hay tierra firme para el poblado'); P.center = G.xy(c0);
    const far = type === 'metropolis' ? 340 : type === 'ciudad_grande' ? 260 : 190, cit = K.citadel ? pick(k => (G.h[k] - G.meanH(k, 200)) * .22 - G.slope[k] * 3 - abs(dist(G.xy(k), P.center) - far) / 90, k => G.edge[k] > 90 && G.dWater[k] > 45 && dist(G.xy(k), P.center) > far - 50 && dist(G.xy(k), P.center) < far + 130) : -1;

    // ---------- caminos ----------
    const paved = new Uint8Array(N), ink = p => { for (const q of resample(p, s * .6)) paved[G.at(...q)] = 1; };
    function route(from, to, opt = {}) {
      const a = G.at(...from), b = G.at(...to), goal = G.xy(b), D = new Float32Array(N).fill(1e9), F = new Int32Array(N).fill(-1), Q = heap(); D[a] = 0; Q.push(0, a);
      while (Q.size) {
        const k = Q.pop(); if (k === b) break; if (Q.cost > D[k] + dist(G.xy(k), goal) * .45 + 1e-2) continue; const i = k % nx, j = floor(k / nx);
        for (const [u, v] of STEPS) {
          const x = i + u, y = j + v; if (x < 0 || y < 0 || x >= nx || y >= G.nz) continue; const m = y * nx + x; if (m !== b && (block[m] || G.out[m] && !opt.out || G.sea[m] || opt.only && !opt.only(m))) continue;
          if (abs(u) + abs(v) > 2 && (block[k + (u > 0 ? 1 : -1)] || block[k + (v > 0 ? nx : -nx)])) continue;
          const l = s * len(u, v), g = G.wet[m] || G.wet[k] ? 0 : abs(G.h[m] - G.h[k]) / l, c = l * (1 + (g / .07) * (g / .07)) * (paved[m] ? .5 : 1) * (G.wet[m] ? 9 : G.dWater[m] < 8 ? 2.2 : 1), d = D[k] + c;
          if (d < D[m]) { D[m] = d; F[m] = k; Q.push(d + dist(G.xy(m), goal) * .45, m); }
        }
      }
      if (D[b] > 9e8) return null; const r = []; for (let k = b; k >= 0; k = F[k]) r.push(G.xy(k)); r.reverse(); r[0] = from; r[r.length - 1] = to; let p = resample(relax(resample(simplify(r, s * .55), 9), 5), 7);
      for (const g of P.gates) { const a = p.findIndex(q => dist(q, g.at) < 21); if (a < 0) continue; let b = a; while (b + 1 < p.length && dist(p[b + 1], g.at) < 21) b++; const io = [g.out, [-g.out[0], -g.out[1]]].map(o => [g.at[0] + o[0] * 11, g.at[1] + o[1] * 11]), before = p[max(0, a - 1)]; if (!a || b === p.length - 1) continue; if (dist(before, io[1]) < dist(before, io[0])) io.reverse(); p.splice(a, b - a + 1, io[0], g.at.slice(), io[1]); } return p;
    }
    // Puntas por donde llegan los caminos: las que dé el mundo o, si no, repartidas por la orilla de las casillas.
    const ports = []; { const r = rng('entradas'), off = r.int(0, 23), n = K.roads; if (ask.roads?.length) for (const e of ask.roads) ports.push(G.xy(G.at(...(e.at || e))));
      else for (let i = 0; i < n; i++) { const u = WIND[(off + round(i * 24 / n) + r.int(0, 2)) % 24]; const k = pick(k => { const [x, z] = G.xy(k), dx = x - mid[0], dz = z - mid[1], l = len(dx, dz) || 1; return (dx * u[0] + dz * u[1]) / l * 9 - G.meanSlope(k, 40) * 8; }, k => G.edge[k] <= s * 1.5 && G.dWater[k] > 25 && ports.every(p => dist(p, G.xy(k)) > 150)); if (k >= 0) ports.push(G.xy(k)); } }
    const wander = ports.map(p => route(p, P.center)).filter(Boolean); wander.forEach(ink); let nuclei = [];
    const villages = phases.find(f => f.nuclei)?.nuclei || 0; for (let i = 0; i < villages; i++) { const r = new Uint8Array(N), k = pick(k => -G.meanSlope(k, 70) * 14 - abs(dist(G.xy(k), P.center) - 400) / 60 + (paved[k] ? .8 : 0) + hash(k % nx, floor(k / nx), jig + i) * .6, k => G.edge[k] > 150 && G.dWater[k] > 40 && nuclei.every(q => dist(q, G.xy(k)) > 380)); if (k >= 0) nuclei.push(G.xy(k)); }
    for (const q of nuclei) { const r = route(q, P.center); if (r) ink(r); else nuclei = nuclei.filter(v => v !== q); }

    // ---------- hasta dónde creció ----------
    // Crece por donde cuesta menos: lo plano, los caminos y los puentes. Por eso la orilla sigue al terreno.
    function grow(from, want, room) {
      const D = new Float32Array(N).fill(1e9), Q = heap(), M = new Float32Array(N); for (const [p, c] of from) { const k = G.at(...p); D[k] = c; Q.push(c, k); } let got = 0; const done = new Uint8Array(N);
      while (Q.size && got < want / (s * s)) { const k = Q.pop(); if (done[k]) continue; done[k] = 1; M[k] = 1; if (!G.wet[k]) got++; const i = k % nx, j = floor(k / nx); for (const [u, v] of STEPS) { if (abs(u) + abs(v) > 2) break; const x = i + u, y = j + v; if (x < 0 || y < 0 || x >= nx || y >= G.nz) continue; const m = y * nx + x; if (G.sea[m] || G.edge[m] < room) continue; const g = G.slope[m], c = D[k] + s * len(u, v) * (1 + 26 * g * g + 5 * g) * (G.wet[m] ? 3.2 : paved[m] ? .72 : 1) * (.88 + .24 * noise(x * s / 70, y * s / 70, jig)); if (c < D[m]) { D[m] = c; Q.push(c, m); } } }
      return M;
    }
    function rim(M, soft = 26) { // el contorno, liso, y fuera del mar
      const blur = G.sum(M), F = new Float32Array(N); for (let k = 0; k < N; k++) F[k] = min(blur(k, soft), G.dSea[k] / 18, G.edge[k] / 40) - .5; const H = new Map(), key = (k, d) => k * 2 + d, pt = (k, d) => { const m = d ? k + nx : k + 1, t = F[k] / (F[k] - F[m]), a = G.xy(k), b = G.xy(m); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
      for (let j = 0; j < G.nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i, c = (F[k] > 0) | (F[k + 1] > 0) << 1 | (F[k + nx + 1] > 0) << 2 | (F[k + nx] > 0) << 3; if (!c || c === 15) continue; const T = key(k, 0), R = key(k + 1, 1), B = key(k + nx, 0), L = key(k, 1), W = {1: [[L, T]], 2: [[T, R]], 3: [[L, R]], 4: [[R, B]], 5: [[L, T], [R, B]], 6: [[T, B]], 7: [[L, B]], 8: [[B, L]], 9: [[B, T]], 10: [[T, R], [B, L]], 11: [[B, R]], 12: [[R, L]], 13: [[R, T]], 14: [[T, L]]}[c]; for (const [a, b] of W) H.set(a, b); }
      let best = null, size = 0; while (H.size) { const a = H.keys().next().value, l = []; let k = a; while (H.has(k)) { l.push(pt(k >> 1, k & 1)); const n = H.get(k); H.delete(k); k = n; } if (l.length > 8 && abs(area(l)) > size) { size = abs(area(l)); best = l; } }
      if (!best) return null; if (area(best) < 0) best.reverse(); let p = relax(resample([...best, best[0]], 10).slice(0, -1), 8, true); return p;
    }
    // La muralla busca el borde donde el suelo cae hacia fuera: así defiende más con la misma piedra.
    function fortify(p) {
      const n = p.length, drop = []; const moved = p.map((v, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], u = unit(b[0] - a[0], b[1] - a[1]), o = [u[1], -u[0]]; let best = -1e9, q = v; for (let t = -18; t <= 18; t += 4.5) { const x = v[0] + o[0] * t, z = v[1] + o[1] * t, k = G.at(x, z); if (G.sea[k] || G.edge[k] < 14) continue; const e = G.h[k] - G.h[G.at(x + o[0] * 24, z + o[1] * 24)] - abs(t) * .07; if (e > best) { best = e; q = [x, z]; } } return q; });
      const line = simplify((l => [...l, l[0]])(relax(moved, 5, true)), 4.5).slice(0, -1), out = []; line.forEach((a, i) => { const b = line[(i + 1) % line.length], l = dist(a, b), m = max(1, ceil(l / 46)); for (let k = 0; k < m; k++) out.push([a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]); });
      return out.filter((v, i) => dist(v, out[(i + 1) % out.length]) > 9);
    }
    const shrink = (p, d) => p.map((v, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], u = unit(v[0] - a[0], v[1] - a[1]), w = unit(b[0] - v[0], b[1] - v[1]), m = unit(-u[1] - w[1], u[0] + w[0]), k = max(.5, m[0] * -u[1] + m[1] * u[0]); return [v[0] + m[0] * d / k, v[1] + m[1] * d / k]; });
    const loop = p => [...p, p[0]], rings = [], urban = new Uint8Array(N), stage = new Uint8Array(N), gateAt = [];
    function raise(name, kind, poly, roads, more = {}) { // levanta una muralla con puertas donde cruzan los caminos
      const gates = [], pl = loop(poly), open = poly.map((a, j) => { const b = poly[(j + 1) % poly.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return !!harbor && !more.inner && dist(m, harbor) < K.quay * .62 && G.dSea[G.at(...m)] < 30; }); for (const r of roads) for (let i = 1, free = true; i < r.length && free; i++) for (let j = 1; j < pl.length; j++) { const c = cross(r[i - 1], r[i], pl[j - 1], pl[j]); if (!c) continue; free = false; const a = pl[j - 1], b = pl[j], l = dist(a, b), t = clamp(c[1], min(.5, 8 / l), max(.5, 1 - 8 / l)), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], k = G.at(...p); if (gates.some(g => dist(g.at, p) < 90) || G.wet[k]) { free = gates.some(g => dist(g.at, p) < 90) ? false : true; break; } gates.push({at: p, edge: j - 1, out: [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], w: more.door || 5.2, wall: name}); break; }
      const W = {name, kind, points: poly, open: open.flatMap((v, j) => v ? [j] : []), high: kind === 'empalizada' ? 4 : more.high || 8, thick: kind === 'empalizada' ? .6 : 2.6, towers: [], moat: [], water: [], gates};
      poly.forEach((a, j) => { if (open[j] && open[(j + poly.length - 1) % poly.length]) return; const b = poly[(j + 1) % poly.length], l = dist(a, b), o = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], k = G.at(...m), far = G.at(m[0] + o[0] * 24, m[1] + o[1] * 24), wet = [.25, .5, .75].some(t => G.wet[G.at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)]); if (open[j]); else if (wet) W.water.push(j); else if (!more.dry && kind === 'muralla' && G.h[k] - G.h[far] < 2.4 && !G.wet[far]) W.moat.push(j); if (!G.wet[G.at(...a)]) W.towers.push({at: a, r: kind === 'empalizada' ? 1.4 : 3, high: W.high + 3.5}); });
      for (let j = 0; j < poly.length; j++) if (!open[j]) for (const q of resample([pl[j], pl[j + 1]], s * .5)) { const k = G.at(...q); for (const d of [0, 1, -1, nx, -nx]) block[k + d] = 1; } for (const g of gates) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (len(i, j) <= 2.9) block[G.at(g.at[0] + i * s, g.at[1] + j * s)] = 0;
      W.lines = []; { let run = null; for (let j = 0; j < poly.length; j++) { if (open[j]) { run = null; continue; } if (!run) W.lines.push(run = [pl[j]]); run.push(pl[j + 1]); } } P.walls.push(W); for (const g of gates) { P.gates.push(g); gateAt.push(g.at); } return W;
    }
    // Una ciudad grande con el mar cerca baja hasta él.
    let bay = null; if (K.spaces >= 5 && K.quay && G.sea.includes(1)) { const k = pick(k => -dist(G.xy(k), P.center), k => G.dSea[k] < 22 && G.edge[k] > 70); if (k >= 0 && dist(G.xy(k), P.center) < 760) { const way = route(P.center, G.xy(k)); if (way) { ink(way); bay = way; } } }
    phases.forEach((f, i) => {
      const wide = (q, R, c) => { const l = []; for (let k = 0; k < N; k++) { const d = dist(G.xy(k), q); if (d < R && !G.wet[k] && G.slope[k] < .5) l.push([G.xy(k), c + d * .4]); } return l; }, from = [[P.center, 0], ...wide(P.center, sqrt(f.area) * .36, 0), ...(i === phases.length - 1 && cit >= 0 ? resample([P.center, G.xy(cit)], 20).map(q => [q, 30]) : []), ...(i === phases.length - 1 && bay ? bay.map(q => [q, 70]) : []), ...(f.nuclei ? nuclei.flatMap(q => [[q, 130], ...wide(q, 110, 130)]) : [])]; let p = rim(grow(from, f.area, 44), i === phases.length - 1 && big ? 46 : 26); if (!p) return; if (f.wall) p = fortify(p);
      if (i) { const q = rings[i - 1].poly; for (let k = 0; k < N; k++) if (stage[k]) stage[k] = stage[k]; }
      rings.push({poly: p, ...f}); for (let k = 0; k < N; k++) if (!stage[k] && inside(p, ...G.xy(k))) { stage[k] = i + 1; urban[k] = 1; }
    });
    // Si la ciudad toca el mar, la muralla se abre en el malecón, entre dos torres.
    let harbor = null; if (K.quay && type !== 'puerto' && G.sea.includes(1)) { const k = pick(k => -dist(G.xy(k), P.center) / 40 - abs(G.dSea[k] - 14) * .2, k => urban[k] && G.dSea[k] < 24); if (k >= 0) harbor = G.xy(k); }
    rings.forEach((f, i) => { if (f.wall) raise(i < rings.length - 1 ? 'Muralla vieja' : f.wall === 'empalizada' ? 'Empalizada' : 'Muralla', f.wall, f.poly, [...wander, ...(i < rings.length - 1 ? nuclei.map(q => route(q, P.center)).filter(Boolean) : [])], {high: i < rings.length - 1 ? 7 : 8.5, dry: i < rings.length - 1}); });
    // La ciudadela va en la loma que manda sobre la ciudad. Su puerta mira a la plaza.
    let keep = null; if (cit >= 0) { const q = G.xy(cit); let p = rim(grow([[q, 0]], K.citadel, 60)); if (p) { p = fortify(p); const inner = raise('Ciudadela', 'muralla', p, [[q, P.center]].map(l => resample(l, 6)), {high: 10, dry: true, door: 4.2}); keep = {at: q, poly: p, wall: inner}; P.spots.push({kind: 'torreon', at: q, w: 15, high: 24}); for (let k = 0; k < N; k++) if (inside(p, ...G.xy(k))) { stage[k] = 9; urban[k] = 0; } } }

    // ---------- caminos de verdad, por las puertas ----------
    paved.fill(0); const mains = [], lay = (pts, kind, w, more) => { if (!pts || pts.length < 2) return null; const t = {id: P.streets.length, kind, w, points: pts, ...more}; P.streets.push(t); return t; };
    const roadW = type === 'metropolis' ? 9 : big ? 7.5 : type === 'hamlet' ? 4 : 5.5, join = (pts, w = roadW, kind = 'camino') => { // corta donde ya va por otro camino
      if (!pts) return; let run = []; const flush = () => { if (run.length > 1 && ruler(run).long > 12) { mains.push(run); lay(run, kind, w); } run = []; }, old = mains.length ? nearest(G, mains) : null;
      for (const p of pts) { const k = G.at(...p); if (old && old.D[k] < 7) { const q = old.P[old.I[k]]; if (run.length) { run.push([q[0], q[1]]); flush(); } run = [[q[0], q[1]]]; } else run.push(p); } flush(); ink(pts);
    };
    ports.sort((a, b) => dist(a, P.center) - dist(b, P.center)); for (const p of ports) join(route(p, P.center)); for (const q of nuclei) join(route(q, P.center), 7); if (keep && keep.wall.gates[0]) { const g = keep.wall.gates[0], a = [g.at[0] + g.out[0] * 10, g.at[1] + g.out[1] * 10]; join(route(a, P.center), 6); lay([a, g.at, [g.at[0] - g.out[0] * 9, g.at[1] - g.out[1] * 9], keep.at], 'calle', 4.5, {fixed: true}); }

    // ---------- plazas y barrios ----------
    const dMain = nearest(G, mains.length ? mains : [[P.center, [P.center[0] + 1, P.center[1]]]]), taken = [];
    function square(at, [w, d], kind, name) { const k = G.at(...at), u = dMain.D[k] < 60 ? dMain.dir(k) : unit(-G.gz[k] + 1e-3, G.gx[k]); for (const f of [1, .8, .62]) { const b = rect(at[0], at[1], u[0], u[1], w * f / 2, d * f / 2), c = corners(b); if (gateAt.some(q => dist(q, at) < w * f / 2 + 14)) continue; if (c.some(p => { const m = G.at(...p); return G.wet[m] || G.dWater[m] < 9 || block[m] || G.edge[m] < 20; }) || resample(loop(c), 4).some(p => block[G.at(...p)]) || taken.some(o => hits(b, o, -20))) continue; taken.push(b); const q = {kind, name, at, u, w: w * f, d: d * f, poly: c, fixed: true}; P.plazas.push(q); lay(loop(c), 'plaza', big ? 5 : 4, {closed: true, plaza: P.plazas.length - 1}); return q; } return null; }
    const plaza = K.plaza ? square(P.center, K.plaza, 'mayor', 'Plaza Mayor') : null, seats = []; { const r = rng('barrios'), low = k => -G.h[k];
      let wetIn = 0; for (let k = 0; k < N; k++) wetIn += urban[k] && G.wet[k]; const spare = k => min(...seats.map(q => dist(q.at, G.xy(k))), 400); let village = 0; const names = BYNAME.slice(); for (let i = names.length - 1; i > 0; i--) { const j = r.int(0, i); [names[i], names[j]] = [names[j], names[i]]; }
      for (const kind of K.kinds || []) {
        if (kind === 'puerto' && big && !harbor && !wetIn || kind === 'curtidores' && !anyWet) continue; let at = null; const first = !seats.length;
        if (first) at = P.center; else if (kind === 'aldea') { at = nuclei[village++]; if (!at) continue; }
        else { const rule = {noble: k => keep ? -dist(G.xy(k), keep.at) / 60 + G.h[k] * .05 : G.h[k] * .1, puerto: k => harbor ? -dist(G.xy(k), harbor) / 20 + near((G.dSea[k] - 60) / 30) * 2 : 5 * near((G.dWater[k] - 45) / 40) + (G.dSea[k] < 300 ? 2 : 0), pescadores: k => 5 * near((G.dWater[k] - 40) / 30), curtidores: k => 4 * near((G.dWater[k] - 40) / 40) + low(k) * .25 + dist(G.xy(k), P.center) / 120, artesanal: k => spare(k) / 60 + near((G.dWater[k] - 80) / 90), alto: k => G.h[k] * .25 + spare(k) / 80, ensanche: k => -G.meanSlope(k, 90) * 30 + spare(k) / 70 + stage[k], academia: k => near((dist(G.xy(k), P.center) - 220) / 80) * 3, mercado: k => near((dist(G.xy(k), gateAt[0] || P.center) - 90) / 60) * 3}[kind] || (k => spare(k) / 50);
          const k = pick(k => rule(k) + min(spare(k), 170) / 90 + hash(k % nx, floor(k / nx), jig + seats.length) * .2, k => urban[k] && !block[k] && spare(k) > (big ? 120 : 70)); if (k >= 0) at = G.xy(k); }
        if (!at) continue; const D = DISTRICTS[kind], q = {id: seats.length, kind, name: D.name + (kind === 'casco' || first ? '' : ' ' + names[seats.length % names.length]), at, loose: D.loose ?? .5, base: turn(dMain.dir(G.at(...at)), (r() - .5) * .5)}; seats.push(q); P.districts.push({id: q.id, kind, name: q.name, at});
        if (!first && big) { const c = square(at, kind === 'noble' ? [34, 30] : [30, 24], kind === 'mercado' ? 'mercado' : 'barrio', 'Plaza ' + names[q.id % names.length]); if (c) c.district = q.id; }
      } }
    // Un camino llega a la orilla de la plaza, no la cruza por en medio del templo.
    for (const q of P.plazas) for (const t of P.streets.slice()) { if (t.closed || t.kind !== 'camino' || !t.points.some(p => inside(q.poly, ...p))) continue; const runs = []; let run = []; t.points.forEach((p, i) => { const inn = inside(q.poly, ...p), b = t.points[i - 1]; if (b && inside(q.poly, ...b) !== inn) for (let e = 0; e < 4; e++) { const c = cross(b, p, q.poly[e], q.poly[(e + 1) % 4]); if (c) { run.push([b[0] + (p[0] - b[0]) * c[0], b[1] + (p[1] - b[1]) * c[0]]); break; } } if (inn) { if (run.length > 1) runs.push(run); run = []; } else run.push(p); }); if (run.length > 1) runs.push(run);
      const starts = runs.length ? runs : [[t.points[0], t.points[0]]]; t.points = starts[0]; for (const e of starts.slice(1)) lay(e, t.kind, t.w); }
    const quarter = new Uint8Array(N).fill(255); if (seats.length) for (let k = 0; k < N; k++) { if (!urban[k]) continue; const [x, z] = G.xy(k); let b = 1e9; for (const q of seats) { const d = len(x - q.at[0], z - q.at[1]) * (q.kind === 'casco' ? stage[k] === 1 ? .1 : 9 : stage[k] === 1 && seats[0].kind === 'casco' ? 9 : 1); if (d < b) { b = d; quarter[k] = q.id; } } }

    // ---------- el agua: malecón y muelles ----------
    let front = null; if (K.quay && anyWet) {
      const sea = G.sea.includes(1) && (type === 'puerto' || !!harbor), D = sea ? G.dSea : G.dWater, seat = harbor || seats.find(q => q.kind === 'puerto')?.at || P.center, a = pick(k => -abs(D[k] - 13) * .2 - dist(G.xy(k), seat) / 30, k => D[k] >= 6 && D[k] < 20 && !block[k] && (urban[k] || !rings.length || type === 'puerto'));
      const walk = dir => { const out = []; let [x, z] = G.xy(a), px = 0, pz = 0; for (let i = 0; i < K.quay / 2 / 5; i++) { const k = G.at(x, z), i0 = k % nx; let gx = D[k + 2] - D[k - 2], gz = D[k + 2 * nx] - D[k - 2 * nx]; [gx, gz] = unit(gx, gz); let tx = -gz * dir, tz = gx * dir; if (i && tx * px + tz * pz < .2) break; const e = clamp((13 - D[k]) / 8, -.8, .8); x += (tx + gx * e) * 5; z += (tz + gz * e) * 5; const m = G.at(x, z); if (G.edge[m] < 20 || block[m] || G.wet[m] || rings.length && !urban[m] && type !== 'puerto') break; px = tx; pz = tz; out.push([x, z]); } return out; };
      if (a >= 0) { const l = resample(relax([...walk(1).reverse(), G.xy(a), ...walk(-1)], 6), 6); if (ruler(l).long > 50) {
        front = lay(l, 'malecon', big ? 9 : 8); mains.push(l); ink(l); join(route(l[floor(l.length / 2)], P.center), 6);
        const R = ruler(l), r = rng('muelles'), gap = sea ? 46 : 58; for (let t = 20 + r.in(0, 12); t < R.long - 12; t += gap + r.in(-8, 10)) { const p = R.at(t), q = R.at(t + 2), u = unit(q[0] - p[0], q[1] - p[1]); for (const o of [[u[1], -u[0]], [-u[1], u[0]]]) { let wet = 0, e = 0; for (let d = 6; d < 74; d += 3) { const w = G.water(p[0] + o[0] * d, p[1] + o[1] * d) > -1e6; if (w) { wet += 3; e = d; } else if (wet) { wet = wet > 50 ? wet : 0; break; } if (wet >= (sea ? 44 : 13)) break; } if (wet < 12) continue; if (!sea) e -= 2; P.piers.push({a: p, b: [p[0] + o[0] * e, p[1] + o[1] * e], w: sea ? 4.4 : 3, level: G.water(p[0] + o[0] * e, p[1] + o[1] * e)}); break; } }
        if (sea) { const f = pick(k => -G.meanWet(k, 240) * -6 - abs(G.dSea[k] - 16) * .1 - dist(G.xy(k), P.center) / 200, k => G.dSea[k] < 24 && G.edge[k] > 30 && dist(G.xy(k), P.center) > 110 && G.slope[k] < .4); if (f >= 0) { P.spots.push({kind: 'faro', at: G.xy(f), w: 7, high: 20}); join(route(G.xy(f), l[G.xy(f)[0] < l[0][0] ? 0 : l.length - 1]), 2.6, 'vereda'); } } } }
    }

    // ---------- el rumbo de las calles ----------
    // Cada punto tiene un rumbo que mezcla camino, muralla, orilla del agua, curva de nivel y el orden de su barrio.
    const dWall = nearest(G, P.walls.flatMap(w => w.lines)), dRing = nearest(G, rings.filter(r => r.ring).map(r => loop(r.poly))), dRoad = nearest(G, mains.length ? mains : [[P.center, P.center.map(v => v + 1)]]);
    let TA = new Float32Array(N), TB = new Float32Array(N); if (rings.length) { const nz = rng('rumbo').int(1, 1e6);
      for (let k = 0; k < N; k++) { if (!urban[k] && dWall.D[k] > 40) continue; let a = 0, b = 0; const add = (u, w) => { a += w * (u[0] * u[0] - u[1] * u[1]); b += w * 2 * u[0] * u[1]; }, [x, z] = G.xy(k), q = seats[quarter[k]] || seats[0], grid = DISTRICTS[q.kind].grid;
        add(dRoad.dir(k), 2 * near(dRoad.D[k] / 38)); if (dWall.D[k] < 90) add(dWall.dir(k), 2.6 * near(dWall.D[k] / 30)); if (dRing.D[k] < 90) add(dRing.dir(k), 2 * near(dRing.D[k] / 30)); const w = G.dWater[k]; if (w < 140) { const i = k % nx; add(unit(-(G.dWater[k + nx] - G.dWater[k - nx]), G.dWater[k + 1] - G.dWater[k - 1] + 1e-6), 2.2 * near(w / 42)); }
        if (G.slope[k] > .02) add(unit(-G.gz[k], G.gx[k]), clamp(G.slope[k] / .14, 0, 1.3)); const f = (noise(x / 85, z / 85, nz) - .5) * 1.1 * q.loose; add(grid ? q.base : turn(q.base, f), grid ? 1.9 : .55); const dx = x - q.at[0], dz = z - q.at[1], dr = len(dx, dz); if (dr > 4 && !grid) add([-dz / dr, dx / dr], .8 * near(dr / 80) * q.loose); TA[k] = a; TB[k] = b; }
      const A = G.sum(TA), B = G.sum(TB), a2 = new Float32Array(N), b2 = new Float32Array(N); for (let k = 0; k < N; k++) { a2[k] = A(k, 13); b2[k] = B(k, 13); } TA = a2; TB = b2; }
    const lerp2 = (F, x, z) => { const u = clamp((x - G.x0) / s, 0, nx - 1.001), v = clamp((z - G.z0) / s, 0, G.nz - 1.001), i = floor(u), j = floor(v), a = u - i, b = v - j, k = j * nx + i; return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + nx] * (1 - a) + F[k + nx + 1] * a) * b; };
    const head = (x, z, fam) => { const a = lerp2(TA, x, z), b = lerp2(TB, x, z), r = len(a, b) || 1, c = sqrt(max(0, (1 + a / r) / 2)), q = sqrt(max(0, (1 - a / r) / 2)) * (b < 0 ? -1 : 1); return fam ? [-q, c] : [c, q]; };

    // ---------- trazar calles ----------
    const dots = [new Map(), new Map()], bin = (x, z) => floor(x / 20) * 65536 + floor(z / 20), dot = (f, x, z, id, i) => { const k = bin(x, z), l = dots[f].get(k); if (l) l.push([x, z, id, i]); else dots[f].set(k, [[x, z, id, i]]); };
    const close = (f, x, z, d, id, i) => { const q = ceil(d / 20), a = floor(x / 20), b = floor(z / 20), dd = d * d; for (let u = a - q; u <= a + q; u++) for (let v = b - q; v <= b + q; v++) { const l = dots[f].get(u * 65536 + v); if (l) for (const p of l) if (!(p[2] === id && abs(p[3] - i) < 26) && (p[0] - x) ** 2 + (p[1] - z) ** 2 < dd) return true; } return false; };
    const sepAt = (x, z, f) => DISTRICTS[seats[quarter[G.at(x, z)]]?.kind || 'vecinal'].sep[f] * 1, inPlaza = (x, z) => { const b = rect(x, z, 1, 0, .1, .1); return taken.some(o => hits(b, o, 0)); };
    const free = (x, z) => { const k = G.at(x, z); return urban[k] && G.dWater[k] >= 7 && dWall.D[k] > 8.5 && !G.wet[k] && !inPlaza(x, z); };
    const mark = (p, id) => resample(p, 5).forEach((q, i, l) => { const a = l[max(0, i - 1)], b = l[min(l.length - 1, i + 1)], u = unit(b[0] - a[0], b[1] - a[1]), h = head(q[0], q[1], 0); dot(abs(u[0] * h[0] + u[1] * h[1]) > .7 ? 0 : 1, q[0], q[1], id, i); });
    if (rings.length) {
      // Rondas: la calle que corre por dentro de la muralla, para mover a la guardia, y la que dejó la muralla que se tiró.
      const pieces = (p, ok) => { const out = []; let run = []; for (const q of p) if (ok(...q)) run.push(q); else { if (run.length > 3) out.push(run); run = []; } if (run.length > 3) out.push(run); return out; }, dry = (x, z) => G.dWater[G.at(x, z)] > 5 && !inPlaza(x, z);
      for (const r of rings) if (r.ring) for (const p of pieces(resample(loop(r.poly), 6), (x, z) => dry(x, z) && dWall.D[G.at(x, z)] > 9)) lay(p, 'ronda', r.ring); else; rings.forEach((r, i) => { if (r.wall) { for (const p of pieces(resample(loop(shrink(r.poly, r.wall === 'muralla' ? 6.8 : 4.6)), 6), dry)) lay(p, 'ronda', 3.6); if (i < rings.length - 1) for (const p of pieces(resample(loop(shrink(r.poly, -7.2)), 6), dry)) lay(p, 'ronda', 4); } });
      if (keep) for (const p of pieces(resample(loop(shrink(keep.poly, -7)), 6), (x, z) => dry(x, z) && urban[G.at(x, z)])) lay(p, 'ronda', 4);
      P.streets.forEach(t => mark(t.points, t.id)); const r = rng('calles'), seeds = []; for (const m of P.streets.slice()) { const R = ruler(m.points); for (let t = 4; t < R.long; t += 9) { const a = R.at(t), b = R.at(t + 1), u = unit(b[0] - a[0], b[1] - a[1]); seeds.push([a[0] - u[1] * 5, a[1] + u[0] * 5], [a[0] + u[1] * 5, a[1] - u[0] * 5]); } }
      const grade = (x, z, u) => { const k = G.at(x, z); return abs(G.gx[k] * u[0] + G.gz[k] * u[1]); };
      function trace(x0, z0, f, id) { const side = sg => { const out = []; let x = x0, z = z0, [px, pz] = head(x, z, f); px *= sg; pz *= sg; for (let i = 1; i < 130; i++) { let [a, b] = head(x + px * 2, z + pz * 2, f); if (a * px + b * pz < 0) { a = -a; b = -b; } if (a * px + b * pz < .6) break; x += a * 4; z += b * 4; px = a; pz = b; if (!free(x, z) || grade(x, z, [a, b]) > .36) break; if (close(f, x, z, sepAt(x, z, f) * .52, id, sg * i)) { out.push([x, z]); break; } out.push([x, z]); } return out; }; return [...side(-1).reverse(), [x0, z0], ...side(1)]; }
      // Primero las largas desde los caminos; luego las travesías; al final los huecos.
      const holes = []; for (let k = 0; k < N; k += 2) if (urban[k] && !G.wet[k]) { const [x, z] = G.xy(k); holes.push([x, z, hash(k % nx, floor(k / nx), jig)]); } holes.sort((a, b) => a[2] - b[2]);
      const pass = (list, f) => { for (const q of list) { const [x, z] = q; if (!free(x, z) || close(f, x, z, sepAt(x, z, f) * .93, -1, 0)) continue; const id = P.streets.length, p = trace(x, z, f, id); if (p.length < 6) continue; const t = lay(p, f ? 'travesia' : 'calle', f ? 3.6 : 5, {f}); p.forEach((v, i) => dot(f, v[0], v[1], id, i)); const R = ruler(p); for (let d = 10; d < R.long; d += 12) list.push(R.at(d)); } };
      pass(seeds.slice(), 0); pass(holes.slice(), 0); const more = seeds.slice(); for (const t of P.streets) if (t.f === 0) { const R = ruler(t.points); for (let d = 6; d < R.long; d += 14) more.push(R.at(d)); } pass(more, 1); pass(holes.slice(), 1); void r;
    }

    // ---------- unir: cada calle termina en otra ----------
    function weld() {
      const S = P.streets, segs = new Map(), put = (t, i) => { const a = t.points[i - 1], b = t.points[i]; for (let u = floor(min(a[0], b[0]) / 16); u <= floor(max(a[0], b[0]) / 16); u++) for (let v = floor(min(a[1], b[1]) / 16); v <= floor(max(a[1], b[1]) / 16); v++) { const k = u * 65536 + v, l = segs.get(k); if (l) l.push([t, i]); else segs.set(k, [[t, i]]); } };
      for (const t of S) for (let i = 1; i < t.points.length; i++) put(t, i); const around = (a, b, f) => { const done = new Set(); for (let u = floor(min(a[0], b[0]) / 16); u <= floor(max(a[0], b[0]) / 16); u++) for (let v = floor(min(a[1], b[1]) / 16); v <= floor(max(a[1], b[1]) / 16); v++) for (const e of segs.get(u * 65536 + v) || []) if (!done.has(e)) { done.add(e); f(...e); } };
      const clear = (a, b) => { const l = resample([a, b], 2.5); return l.every(p => { const k = G.at(...p); return !G.wet[k] && G.dWater[k] > 3 && !block[k]; }); };
      for (const t of S) { if (t.closed || t.fixed) continue; for (const e of [0, 1]) { // alarga la punta hasta topar
        const p = t.points, n = p.length, a = e ? p[n - 1] : p[0], b = e ? p[max(0, n - 3)] : p[min(n - 1, 2)], u = unit(a[0] - b[0], a[1] - b[1]); let best = 1e9, q = null; const lim = t.kind === 'camino' && G.edge[G.at(...a)] < 20 ? 0 : 36;
        for (const k of lim ? [0, .27, -.27, .6, -.6, 1, -1] : []) { const d = turn(u, k), z = [a[0] + d[0] * lim, a[1] + d[1] * lim], o = [a[0] - d[0] * 2, a[1] - d[1] * 2]; around(o, z, (m, i) => { if (m === t) return; const c = cross(o, z, m.points[i - 1], m.points[i]); if (c) { const l = c[0] * (lim + 2) - 2, w = l + abs(k) * 7; if (w < best) { const h = [o[0] + (z[0] - o[0]) * c[0], o[1] + (z[1] - o[1]) * c[0]]; if (l < 3 || clear(a, h)) { best = w; q = h; } } } }); if (q && best < 9) break; }
        if (q) { if (e) { if (best < 1.5) p.pop(); p.push(q); put(t, p.length - 1); } else { if (best < 1.5) p.shift(); p.unshift(q); put(t, 1); } } } }
      for (const t of S) t.links = []; const seen = new Set();
      for (const t of S) { const R = ruler(t.points); t.long = R.long; for (let i = 1; i < t.points.length; i++) { const a = t.points[i - 1], b = t.points[i], u = unit(b[0] - a[0], b[1] - a[1]), A = [a[0] - u[0] * .4, a[1] - u[1] * .4], B = [b[0] + u[0] * .4, b[1] + u[1] * .4]; around(A, B, (m, j) => { if (m === t) return; const c = cross(A, B, m.points[j - 1], m.points[j]); if (c) t.links.push([clamp(R.cum[i - 1] + c[0] * (R.cum[i] - R.cum[i - 1]), 0, R.long), m.id, [A[0] + (B[0] - A[0]) * c[0], A[1] + (B[1] - A[1]) * c[0]]]); }); } t.links.sort((a, b) => a[0] - b[0]); }
      for (const t of S) { if (t.closed || t.fixed || !t.links.length) continue; const ends = t.kind === 'camino' || t.kind === 'vereda' ? 1e9 : t.kind === 'malecon' ? 40 : seats[quarter[G.at(...t.points[0])]]?.loose > .7 ? 24 : 7, R = ruler(t.points); let a = t.links[0][0] > ends ? t.links[0][0] : 0, b = R.long - t.links[t.links.length - 1][0] > ends ? t.links[t.links.length - 1][0] : R.long; if (a > 0 || b < R.long) { const p = [R.at(a)]; for (let i = 0; i < t.points.length; i++) if (R.cum[i] > a + .01 && R.cum[i] < b - .01) p.push(t.points[i]); p.push(R.at(b)); t.points = p; t.links.forEach(l => { l[0] = clamp(l[0] - a, 0, b - a); }); t.long = b - a; } }
      const up = S.map((_, i) => i), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (const t of S) for (const l of t.links) up[find(t.id)] = find(l[1]); const size = new Map(); for (const t of S) size.set(find(t.id), (size.get(find(t.id)) || 0) + t.long); let root = -1, m = 0; for (const [k, v] of size) if (v > m) { m = v; root = k; }
      const gone = S.filter(t => find(t.id) !== root || t.long < 7 && !t.fixed), map = new Map(); P.streets = S.filter(t => !gone.includes(t)); P.streets.forEach((t, i) => { map.set(t.id, i); t.id = i; }); for (const t of P.streets) t.links = t.links.filter(l => map.has(l[1])).map(l => [l[0], map.get(l[1]), l[2]]); return gone.length;
    }
    P.dropped = weld();
    for (const t of P.streets) { // puentes y gradas
      const R = ruler(t.points); let from = -1; for (let d = 0; d <= R.long; d += 2) { const p = R.at(d), w = G.water(...p) > -1e6; if (w && from < 0) from = d; if (!w && from >= 0) { if (d - from > 3) P.bridges.push({street: t.id, a: R.at(max(0, from - 3)), b: R.at(min(R.long, d + 2)), w: t.w + .8, level: max(G.y(...R.at(max(0, from - 3))), G.y(...R.at(min(R.long, d + 2))))}); from = -1; } }
      if (t.f !== undefined) { let up = 0, n = 0; for (let d = 0; d + 6 < R.long; d += 6) { up += abs(G.y(...R.at(d + 6)) - G.y(...R.at(d))) / 6; n++; } if (n && up / n > .17) t.steps = true; }
    }

    // ---------- lo que no se puede ocupar ----------
    for (const t of P.streets) for (let i = 1; i < t.points.length; i++) { const b = strip(t.points[i - 1], t.points[i], t.w - .5, .3); b.street = t.id; busy.add(b); } for (const b of taken) busy.add(b);
    for (const w of P.walls) for (const l of w.lines) for (let i = 1; i < l.length; i++) busy.add(strip(l[i - 1], l[i], w.thick + 3, 1.5)); for (const q of P.spots) busy.add(rect(q.at[0], q.at[1], 1, 0, q.w / 2 + 2, q.w / 2 + 2)); for (const p of P.piers) busy.add(strip(p.a, p.b, p.w + 2));
    const outer = last?.wall ? rings[rings.length - 1]?.poly : null, glacis = (x, z) => outer && dWall.D[G.at(x, z)] < 34 && !inside(outer, x, z);
    const houses = []; function fits(b, tall = 2.6) { const c = corners(b); let lo = 1e9, hi = -1e9; for (const p of [...c, [b.x, b.z]]) { const k = G.at(...p); if (G.out[k] || G.dWater[k] < 4 && G.water(...p) > -1e6 || G.dWater[k] < 3 || G.edge[k] < 4) return null; const y = G.y(...p); lo = min(lo, y); hi = max(hi, y); } if (hi - lo > tall || busy.hit(b)) return null; return [lo, hi]; }
    function settle(R, sw, t, side, w, d, set, use, more = {}) { // un edificio con su frente a la calle
      const a = R.at(t), b = R.at(t + w), l = dist(a, b); if (l < w * .9) return null; const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-u[1] * side, u[0] * side], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c = R.at(t + w / 2), bulge = max(0, (c[0] - m[0]) * n[0] + (c[1] - m[1]) * n[1]);
      for (const f of [1, .84, .7]) { const dd = d * f; if (dd < 6.5 && f < 1 || more.whole && f < 1) break; const o = sw / 2 + set + bulge + dd / 2, x = m[0] + n[0] * o, z = m[1] + n[1] * o, box = rect(x, z, u[0], u[1], w / 2 - .04, dd / 2); if (more.ok && !more.ok(x, z)) return null; const lv = fits(box, more.tall ?? 2.6); if (!lv) continue;
        const k = G.at(x, z), L = {id: P.lots.length, x, z, w, d: dd, u, front: [-n[0], -n[1]], yaw: yawOf([-n[0], -n[1]]), use, y: G.y(m[0] + n[0] * (sw / 2 + set), m[1] + n[1] * (sw / 2 + set)), fall: lv[1] - lv[0], door: [m[0] + n[0] * (sw / 2 + .2), m[1] + n[1] * (sw / 2 + .2)], district: quarter[k] === 255 ? null : quarter[k], box}; busy.add(box); P.lots.push(L); return L; } return null;
    }

    // ---------- edificios de servicio, cada uno donde sirve ----------
    const R_ = P.streets.map(t => ruler(t.points)), gatesNear = (x, z) => gateAt.length ? min(...gateAt.map(g => len(g[0] - x, g[1] - z))) : min(...ports.map(g => len(g[0] - x, g[1] - z))) * .3, faces = []; P.streets.forEach((t, i) => { if (t.kind === 'vereda') return; for (let d = 2; d < R_[i].long - 4; d += 6) { const [x, z] = R_[i].at(d), k = G.at(x, z); if (G.edge[k] < 12) continue; faces.push({i, d, x, z, k, kind: t.kind, q: seats[quarter[k]]?.kind, c: len(x - P.center[0], z - P.center[1])}); } });
    const frontAt = front ? front.points[floor(front.points.length / 2)] : null, qd = f => frontAt ? len(f.x - frontAt[0], f.z - frontAt[1]) : 400;
    function serve(use, w, d, score, more = {}) { const list = faces.map(f => [score(f), f]).filter(e => e[0] > -1e5).sort((a, b) => b[0] - a[0]).slice(0, 220); for (const [, f] of list) for (const side of f.c > 1 ? [1, -1] : [1]) { const L = settle(R_[f.i], P.streets[f.i].w, f.d, side, w, d, more.set ?? .6, use, {whole: true, tall: more.tall ?? 3.4, ok: (x, z) => !glacis(x, z) && (!more.in || urban[G.at(x, z)])}); if (L) { L.service = true; L.floors = more.floors || 1; if (more.high) L.high = more.high; if (more.name) L.name = more.name; return L; } } return null; }
    const onRoad = f => f.kind === 'camino' || f.kind === 'plaza' || f.kind === 'malecon' ? 30 : 0, edgeOf = f => -gatesNear(f.x, f.z), barrio = k => f => f.q === k ? 0 : -400, inTown = type !== 'hamlet';
    const put = (q, w, d, kind, more = {}) => { // dentro de la plaza, pegado a un lado
      const v = [-q.u[1], q.u[0]], e = more.end || 1, x = q.at[0] + q.u[0] * e * (q.w / 2 - d / 2 - 3.2) + v[0] * (more.side || 0), z = q.at[1] + q.u[1] * e * (q.w / 2 - d / 2 - 3.2) + v[1] * (more.side || 0), f = [-q.u[0] * e, -q.u[1] * e], box = rect(x, z, v[0], v[1], w / 2, d / 2); const L = {id: P.lots.length, x, z, w, d, u: v, front: f, yaw: yawOf(f), use: kind, y: G.y(x + f[0] * d / 2, z + f[1] * d / 2), fall: 0, door: [x + f[0] * (d / 2 + .6), z + f[1] * (d / 2 + .6)], district: q.district ?? 0, box, service: true, floors: more.floors || 1, high: more.high, name: more.name}; P.lots.push(L); busy.add(box); return L; };
    if (inTown) {
      const C = plaza; if (C) { const f = C.w / K.plaza[0]; if (type === 'metropolis') put(C, 24 * f, 44 * f, 'catedral', {high: 30, name: 'Catedral'}); else put(C, (big ? 15 : 10) * f, (big ? 27 : 17) * f, 'templo', {high: big ? 20 : 11, name: 'Templo'}); P.spots.push({kind: big ? 'fuente' : 'pozo', at: [C.at[0] - C.u[0] * C.w * .2, C.at[1] - C.u[1] * C.w * .2], w: big ? 5 : 2.4, high: 1.6}); if (big || type === 'puerto') C.stalls = true; }
      for (const q of P.plazas.slice(1)) { const k = seats[q.district]?.kind; if (k === 'mercado') put(q, 11, 17, 'mercado', {high: 7, name: 'Mercado cubierto'}); else put(q, 9, 13, 'templo', {high: 13, name: 'Capilla'}); P.spots.push({kind: 'pozo', at: [q.at[0] - q.u[0] * q.w * .25, q.at[1] - q.u[1] * q.w * .25], w: 2.4, high: 1.6}); }
      const plan = (big ? [['administrador', 16, 20, f => -f.c + onRoad(f), {floors: 3, high: 15, name: 'Casa del concejo'}], ['gremio', 14, 17, f => -abs(f.c - 90) + onRoad(f), {floors: 3, name: 'Gremio'}], ['cuartel', 20, 24, f => (keep ? -len(f.x - keep.at[0], f.z - keep.at[1]) : 0) - gatesNear(f.x, f.z) * .6, {floors: 2, in: 1, name: 'Cuartel'}]] : [['administrador', 11, 13, f => -f.c + onRoad(f), {floors: 2, name: 'Casa del administrador'}]]);
      if (type === 'metropolis') plan.push(['palacio', 34, 30, f => barrio('noble')(f) - f.c * .1, {floors: 3, high: 16, set: 5, tall: 5, name: 'Palacio'}], ['academia', 26, 30, f => barrio('academia')(f) - f.c * .1, {floors: 3, name: 'Academia'}], ['teatro', 22, 26, f => -abs(f.c - 190), {floors: 2, high: 13, name: 'Teatro'}], ['hospital', 18, 26, f => edgeOf(f) * .5 - abs(f.c - 260) * .3, {floors: 2, name: 'Hospital'}], ['banos', 15, 19, f => -abs(G.dWater[f.k] - 50) - f.c * .2, {name: 'Baños'}]); if (type === 'ciudad_grande') plan.push(['hospital', 15, 22, f => edgeOf(f), {floors: 2, name: 'Hospital'}], ['banos', 12, 16, f => -abs(G.dWater[f.k] - 50) - f.c * .2, {name: 'Baños'}]);
      if (frontAt) { const n = type === 'metropolis' ? 9 : type === 'puerto' ? 4 : 5; plan.push(['aduana', 12, 14, f => -qd(f) + (f.kind === 'malecon' ? 90 : 0), {floors: 2, name: 'Aduana'}], ['lonja', 12, 20, f => -abs(qd(f) - 40) + (f.kind === 'malecon' ? 90 : 0), {name: 'Lonja de pescado'}]); for (let i = 0; i < n; i++) plan.push(['almacen', 11, 18, f => (f.kind === 'malecon' ? 90 : -40) - qd(f) * .5, {floors: 2, name: 'Almacén'}]); plan.push(['astillero', 20, 26, f => (f.kind === 'malecon' ? 90 : 0) + qd(f) * .6 - (qd(f) > 220 ? 500 : 0), {high: 9, tall: 4, name: 'Astillero'}]); } else if (big) for (let i = 0; i < 3; i++) plan.push(['almacen', 11, 17, f => edgeOf(f) + (f.kind === 'camino' ? 60 : 0), {floors: 2, name: 'Almacén'}]);
      const gates = gateAt.slice(0, 8); if (!gates.length) plan.push(['posada', 12, 15, f => onRoad(f) * 2 - f.c, {floors: 2, name: 'Posada'}], ['herreria', 9, 12, f => onRoad(f) - abs(f.c - 80), {name: 'Herrería'}], ['establo', 10, 15, f => onRoad(f) - abs(f.c - 95), {name: 'Establo'}]);
      gates.forEach((g, i) => { const d = f => len(f.x - g[0], f.z - g[1]), road = f => f.kind === 'camino' ? 50 : 0; if (i < 6 && P.gates[i]?.wall !== 'Ciudadela') plan.push(['posada', 12, 16, f => road(f) - d(f), {in: 1, floors: 3, name: 'Posada'}], ['establo', 11, 16, f => road(f) - d(f), {in: 1, name: 'Establo'}], ['herreria', 9, 12, f => -abs(d(f) - 45), {in: 1, name: 'Herrería'}]); });
      plan.push(['granero', 11, 17, f => edgeOf(f) * .6 - f.c * .1, {high: 8, name: 'Granero'}]); if (anyWet && big) for (let i = 0; i < (type === 'metropolis' ? 4 : 2); i++) plan.push(['teneria', 13, 17, f => (f.q === 'curtidores' ? 120 : 0) - G.dWater[f.k], {in: 1, name: 'Tenería'}]);
      for (const [use, w, d, f, more] of plan) if (!serve(use, w, d, f, more)) P.notes.push('sin lugar: ' + use);
      const cover = (use, every, w, d, more) => { const have = [...P.spots.filter(q => use === 'pozo' && (q.kind === 'pozo' || q.kind === 'fuente')).map(q => q.at), ...P.lots.filter(l => l.use === use).map(l => [l.x, l.z])]; for (let n = 0; n < 60; n++) { let b = every, m = null; for (const f of faces) { if (!urban[f.k] || f.dead === use) continue; const v = have.length ? min(...have.map(h => len(h[0] - f.x, h[1] - f.z))) : 1e4 - f.c; if (v > b) { b = v; m = f; } } if (!m) break; const L = settle(R_[m.i], P.streets[m.i].w, m.d, 1, w, d, .5, use, {whole: true, tall: 3}) || settle(R_[m.i], P.streets[m.i].w, m.d, -1, w, d, .5, use, {whole: true, tall: 3}); if (L) { Object.assign(L, {service: true, floors: 1}, more); have.push([L.x, L.z]); } else m.dead = use; } };
      cover('pozo', big ? 130 : 110, 4, 4, {name: 'Pozo'}); cover('taberna', big ? 190 : 260, 10, 13, {floors: 2, name: 'Taberna'}); if (big) cover('puesto', 270, 7, 8, {floors: 2, name: 'Puesto de guardia'});
    }

    // ---------- casas ----------
    const homes = (i, from, to, rule, ok, limit = 1e9) => { const t = P.streets[i], R = R_[i]; let n = 0; for (const side of [1, -1]) { const r = rng('casas', i, side); let d = from + r.in(.5, 3), prev = null; while (d < to - 4 && n < limit) { const p = R.at(d), k = G.at(...p), D = rule(k), w = r.in(...D.w); if (d + w > to) { prev = null; d += 1.5; if (to - d < D.w[0]) break; } const L = settle(R, t.w, d, side, w, r.in(...D.d), (D.set || .3) * (.7 + .6 * r()), 'casa', {ok, tall: 2.8}); if (!L) { prev = null; d += 2; continue; } n++;
      L.floors = clamp(r.int(...D.floors) + (t.kind === 'camino' || t.kind === 'plaza' ? r() < .4 ? 1 : 0 : 0), 1, 5); const shop = D.shop && r() < D.shop * (t.kind === 'travesia' || t.kind === 'ronda' ? .3 : t.kind === 'calle' ? .8 : 1.3); L.use = shop ? 'tienda' : D.use && r() < .55 ? D.use : 'casa'; if (D.use === 'mansion') L.use = 'mansion'; if (prev && !D.gap) { L.left = prev.id; prev.right = L.id; } prev = D.gap ? null : L; d += w + (D.gap ? D.gap * (.5 + r()) : 0); } } return n; };
    const order = {plaza: 0, camino: 1, malecon: 1, ronda: 4, calle: 2, travesia: 3};
    if (rings.length) for (const t of P.streets.slice().sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9) || a.id - b.id)) { if (t.kind === 'vereda') continue; homes(t.id, 0, R_[t.id].long, k => DISTRICTS[seats[quarter[k]]?.kind || 'vecinal'], (x, z) => urban[G.at(x, z)] && stage[G.at(x, z)] !== 9); }
    if (gateAt.length && outer) { const r = rng('arrabal'), A = DISTRICTS.arrabal; for (const t of P.streets) if (t.kind === 'camino') { const R = R_[t.id], far = type === 'metropolis' ? 210 : big ? 130 : 80; homes(t.id, 0, R.long, () => A, (x, z) => { const k = G.at(x, z); return !urban[k] && stage[k] !== 9 && !glacis(x, z) && gatesNear(x, z) < far && G.edge[k] > 30; }); } void r; for (const l of P.lots) if (l.district == null && l.use !== 'pozo') l.arrabal = true; }
    if (type === 'hamlet') { const r = rng('hamlet'), want = r.int(...K.homes), all = P.streets.map(t => t.id).sort((a, b) => R_[b].long - R_[a].long); let n = 0; serve('pozo', 3, 3, f => -f.c, {name: 'Pozo'}); serve('granero', 9, 14, f => -abs(f.c - 34), {high: 7, name: 'Granero común'});
      const D = {w: [7.5, 10.5], d: [8.5, 11], gap: 9, floors: [1, 1], set: 4, shop: 0}; for (const reach of [70, 110, 150]) for (const i of all) { if (n >= want) break; n += homes(i, 0, R_[i].long, () => D, (x, z) => len(x - P.center[0], z - P.center[1]) < reach && G.edge[G.at(x, z)] > 30, want - n); } }

    // ---------- patios, parcelas y campos ----------
    const long = type === 'hamlet' ? 66 : type === 'villa' ? 30 : 13; for (const L of P.lots) { if (L.service && L.use !== 'posada' || L.use === 'pozo') continue; for (let d = long; d >= 3; d -= long > 20 ? 7 : 2.5) { const o = L.d / 2 + d / 2 + .1, b = rect(L.x - L.front[0] * o, L.z - L.front[1] * o, L.u[0], L.u[1], L.w / 2 + (type === 'hamlet' ? 3.5 : type === 'villa' ? 1.2 : -.1), d / 2); if (L.district != null && corners(b).some(p => !urban[G.at(...p)])) continue; if (fits(b, 2 + d * .2)) { busy.add(b); L.yard = d; L.yardBox = b; break; } } }
    { // granjas: junto al camino, fuera del tiro de la muralla, con su tierra detrás
      const r = rng('granjas'), list = []; const clearOf = (x, z) => { const k = G.at(x, z); return !urban[k] && stage[k] !== 9 && !glacis(x, z) && G.edge[k] > 24; }; let n = 0;
      const spots = []; P.streets.forEach((t, i) => { if (t.kind === 'camino') for (let d = 6; d < R_[i].long - 30; d += 11) for (const side of [1, -1]) { const p = R_[i].at(d); if (!urban[G.at(...p)]) spots.push([hash(round(p[0]), round(p[1]), jig + side), i, d, side]); } }); spots.sort((a, b) => a[0] - b[0]);
      for (const [, i, d, side] of spots) { if (n >= K.farms) break; const L = settle(R_[i], P.streets[i].w, d, side, r.in(26, 34), r.in(26, 32), 3, 'granja', {whole: true, tall: 4, ok: clearOf}); if (L) { L.floors = 1; L.name = 'Granja'; n++; } }
      // La tierra se reparte por suertes: de un campo salen los de al lado, con su vereda. Los surcos siguen la curva de nivel, para que la lluvia no se lleve la tierra.
      const where = []; for (let k = 0; k < N; k += 2) if (!G.out[k] && !G.wet[k] && G.slope[k] < .17 && clearOf(...G.xy(k))) where.push([dist(G.xy(k), P.center) + hash(k % nx, floor(k / nx), jig) * 50, k]); where.sort((a, b) => a[0] - b[0]); const most = type === 'hamlet' ? 16 : type === 'villa' ? 26 : 30 + K.farms * 6; let m = 0;
      const sow = (x, z, u, w, d) => { const b = rect(x, z, u[0], u[1], w / 2, d / 2), c = corners(b); if (!c.every(p => clearOf(...p)) || busy.hit(b, -1.6)) return false; const lv = c.map(p => G.y(...p)); if (max(...lv) - min(...lv) > 12 || c.some(p => G.dWater[G.at(...p)] < 8)) return false; busy.add(b); const h = hash(round(x), round(z), jig); m++; P.fields.push({x, z, w, d, u, crop: h < .36 ? 'trigo' : h < .54 ? 'barbecho' : h < .7 ? 'hortaliza' : 'pasto'}); return true; };
      for (const [, k] of where) { if (m >= most) break; const [x, z] = G.xy(k), u0 = G.slope[k] > .07 ? unit(-G.gz[k], G.gx[k]) : dRoad.D[k] < 160 ? dRoad.dir(k) : unit(-G.gz[k] + 1e-4, G.gx[k]), R = dice(seed, 'suerte', k), w = R.in(46, 74), d = R.in(26, 40), big0 = m; if (!sow(x, z, u0, w, d)) continue;
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { if (!i && !j || m >= most || m - big0 > 8 || R() < .18) continue; const a = i * (w + 3), b = j * (d + 2.4); sow(x + u0[0] * a - u0[1] * b, z + u0[1] * a + u0[0] * b, u0, w, d); } }
      void list;
    }
    return finish(P, G, rings, keep, R_);
  }
  const nz_ = G => G.nz;

  function finish(P, G, rings, keep, R) {
    const q = v => round(v * 100) / 100, fix = p => [q(p[0]), q(p[1])]; for (const t of P.streets) { t.points = simplify(t.points, .12).map(fix); delete t.f; t.links = t.links.map(l => l[1]); delete t.long; } for (const w of P.walls) { w.points = w.points.map(fix); w.lines = w.lines.map(l => l.map(fix)); for (const t of w.towers) t.at = fix(t.at); }
    for (const L of P.lots) { for (const k of ['x', 'z', 'w', 'd', 'y', 'fall']) L[k] = q(L[k]); L.door = fix(L.door); if (L.yardBox) L.yardBox = corners(L.yardBox).map(fix); delete L.box; } P.rings = rings.map(r => ({poly: r.poly.map(fix), wall: r.wall || null, ring: r.ring || 0}));
    const live = {casa: 4.2, tienda: 4.5, taller: 4.5, mansion: 9, granja: 7, posada: 6}; P.people = round(P.lots.reduce((a, l) => a + (live[l.use] || 0) * (1 + .55 * ((l.floors || 1) - 1)), 0)); P.area = {box: [G.x0, G.z0, (G.nx - 1) * G.s, (G.nz - 1) * G.s]};
    P.count = {lots: P.lots.length, homes: P.lots.filter(l => !l.service).length, streets: P.streets.length, meters: round(R.reduce((a, r) => a + r.long, 0)), towers: P.walls.reduce((a, w) => a + w.towers.length, 0)}; return P;
  }

  // Lo que un lote pide al motor de casas. left y right: la pared que comparte con su vecina.
  function house(P, L) { return {seed: String(P.seed) + ':' + P.type + ':' + L.id, use: L.use, size: {w: L.w, d: L.d, floors: L.floors || 1}, at: [L.x, L.z], yaw: L.yaw, front: L.front, y: L.y, fall: L.fall, attached: {left: L.left != null, right: L.right != null}, yard: L.yard || 0, climate: P.climate, culture: P.culture, wealth: {noble: 3, mercado: 2, ensanche: 2, academia: 2, casco: 1, puerto: 1}[P.districts[L.district]?.kind] || 0}; }

  // Por zonas: cuadros de 64 m. near carga casas completas, far solo bultos; lo demás no existe en memoria.
  function zones(P, size = 64) {
    const M = new Map(), at = (x, z) => { const i = floor(x / size), j = floor(z / size), k = i + ',' + j; let v = M.get(k); if (!v) M.set(k, v = {i, j, lots: [], streets: [], walls: [], fields: [], spots: []}); return v; };
    for (const l of P.lots) at(l.x, l.z).lots.push(l.id); P.fields.forEach((f, i) => at(f.x, f.z).fields.push(i)); P.spots.forEach((f, i) => at(...f.at).spots.push(i)); P.streets.forEach(t => { for (let i = 1; i < t.points.length; i++) { const a = t.points[i - 1], b = t.points[i]; at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).streets.push([t.id, i]); } }); P.walls.forEach((w, n) => w.points.forEach((a, i) => { const b = w.points[(i + 1) % w.points.length]; at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).walls.push([n, i]); }));
    return {size, map: M, around(x, z, r) { const out = [], q = ceil(r / size), a = floor(x / size), b = floor(z / size); for (let i = a - q; i <= a + q; i++) for (let j = b - q; j <= b + q; j++) { const v = M.get(i + ',' + j); if (v) { const d = len((i + .5) * size - x, (j + .5) * size - z); if (d < r + size * .7) out.push([d, v]); } } return out.sort((m, n) => m[0] - n[0]); }};
  }
  return {plan, house, zones, TYPES, DISTRICTS, SHAPES, CELL, cellCenter, dice, noise, hash, resample, corners: L => corners(rect(L.x, L.z, L.u[0], L.u[1], L.w / 2, L.d / 2))};
});
