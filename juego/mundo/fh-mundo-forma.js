/* Lumen · mundo sin cuadrícula — formas.
 * Todo lo sólido es un bloque convexo con caras planas: la misma pieza se dibuja, frena, sostiene y tapa la vista.
 * Medidas en metros, sin casillas: cualquier posición y cualquier giro. No conoce three.js ni las reglas. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoForma = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {sin, cos, hypot, abs, min, max, floor, PI} = Math, EPS = 1e-6;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  // Azar que se repite con la misma semilla.
  function dice(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.codePointAt(0), 16777619); let s = h >>> 0; const r = () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; r.between = (a, b) => a + (b - a) * r(); r.one = l => l[floor(r() * l.length)]; return r; }

  /* Una pieza a partir de sus caras (cada cara, sus puntos en orden). more: material, agarre, y para qué sirve. */
  function solid(faces, more = {}) {
    let mid = [0, 0, 0], n = 0; for (const f of faces) for (const p of f) { mid = [mid[0] + p[0], mid[1] + p[1], mid[2] + p[2]]; n++; } mid = mid.map(v => v / n);
    const planes = [], out = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const f of faces) {
      let a = [0, 0, 0]; for (let i = 0; i < f.length; i++) { const p = f[i], q = f[(i + 1) % f.length]; a = [a[0] + (p[1] - q[1]) * (p[2] + q[2]), a[1] + (p[2] - q[2]) * (p[0] + q[0]), a[2] + (p[0] - q[0]) * (p[1] + q[1])]; }
      if (hypot(...a) < EPS) continue; let N = norm(a), poly = f; if (dot(N, sub(f[0], mid)) < 0) { N = N.map(v => -v); poly = [...f].reverse(); }
      planes.push([N[0], N[1], N[2], dot(N, f[0])]); out.push(poly); for (const p of f) for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], p[k]); hi[k] = max(hi[k], p[k]); }
    }
    return {mat: 'piedra', ...more, faces: out, planes, lo, hi};
  }
  const turned = (x, z, yaw) => [x * cos(yaw) + z * sin(yaw), z * cos(yaw) - x * sin(yaw)];
  // Suelo de cualquier forma [[x,z]...], levantado de y0 a y1. top puede dar otra altura en cada esquina.
  function prism(foot, y0, y1, more) {
    const up = typeof y1 === 'function' ? y1 : () => y1, dn = typeof y0 === 'function' ? y0 : () => y0, A = foot.map(([x, z]) => [x, dn(x, z), z]), B = foot.map(([x, z]) => [x, up(x, z), z]);
    return solid([A, B, ...foot.map((_, i) => { const j = (i + 1) % foot.length; return [A[i], A[j], B[j], B[i]]; })], more);
  }
  // Caja por su centro en el suelo: ancho (x), alto, fondo (z) y giro.
  function box(x, y, z, w, h, d, yaw = 0, more) { return prism([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => { const [u, v] = turned(a, b, yaw); return [x + u, z + v]; }), y, y + h, more); }
  const round = (x, z, r, n = 8, spin = 0) => Array.from({length: n}, (_, i) => [x + r * cos(spin + i / n * 2 * PI), z + r * sin(spin + i / n * 2 * PI)]);
  function post(x, y, z, r, h, more, n = 7, top = r) { const A = round(x, z, r, n), B = round(x, z, top, n); return solid([A.map(p => [p[0], y, p[1]]), B.map(p => [p[0], y + h, p[1]]), ...A.map((_, i) => { const j = (i + 1) % n; return [[A[i][0], y, A[i][1]], [A[j][0], y, A[j][1]], [B[j][0], y + h, B[j][1]], [B[i][0], y + h, B[i][1]]]; })], more); }
  // Viga entre dos puntos cualesquiera.
  function beam(a, b, w, h, more) {
    const d = norm(sub(b, a)), s = norm(abs(d[1]) > .98 ? [1, 0, 0] : cross([0, 1, 0], d)), u = cross(d, s), at = (p, i, j) => [0, 1, 2].map(k => p[k] + s[k] * i * w / 2 + u[k] * j * h / 2), q = p => [at(p, -1, -1), at(p, 1, -1), at(p, 1, 1), at(p, -1, 1)], A = q(a), B = q(b);
    return solid([A, B, ...[0, 1, 2, 3].map(i => [A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]])], more);
  }
  // Recorta un polígono con un plano y se queda con lo de adentro.
  function clip(poly, [a, b, c, d]) { const out = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], s = a * p[0] + b * p[1] + c * p[2] - d, t = a * q[0] + b * q[1] + c * q[2] - d; if (s <= EPS) out.push(p); if (s < -EPS && t > EPS || s > EPS && t < -EPS) { const k = s / (s - t); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]); } } return out; }
  function carve(planes, more, size = 60, at = [0, 0, 0]) {
    const faces = []; planes.forEach((P, i) => { const N = [P[0], P[1], P[2]], s = norm(abs(N[1]) > .9 ? [1, 0, 0] : cross([0, 1, 0], N)), u = cross(N, s), far = P[3] - dot(N, at), o = N.map((v, k) => at[k] + v * far); let f = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [0, 1, 2].map(k => o[k] + (s[k] * i + u[k] * j) * size)); planes.forEach((Q, j) => { if (i !== j && f.length) f = clip(f, Q); }); if (f.length > 2) faces.push(f); }); return solid(faces, more);
  }
  // Piedra irregular: la misma semilla da la misma piedra.
  function rock(x, y, z, r, seed, more, flat = .62, belly = .35) {
    const D = dice(seed), planes = [[0, -1, 0, -(y - r * belly)]]; const add = (n, k) => { n = norm(n); planes.push([...n, dot(n, [x, y, z]) + r * k]); };
    add([D.between(-.12, .12), 1, D.between(-.12, .12)], flat); for (let i = 0; i < 8; i++) { const a = (i + D.between(-.25, .25)) / 8 * 2 * PI; add([cos(a), D.between(-.05, .35), sin(a)], D.between(.8, 1.02)); } for (let i = 0; i < 5; i++) { const a = D() * 2 * PI; add([cos(a), D.between(.8, 1.5), sin(a)], D.between(.78, .95)); } if (belly > .5) for (let i = 0; i < 6; i++) { const a = (i + D() * .5) / 6 * 2 * PI; add([cos(a), D.between(-1.1, -.6), sin(a)], D.between(.82, .95)); } return carve(planes, more, r * 4, [x, y, z]);
  }

  const inside = (s, x, z) => x >= s.lo[0] && x <= s.hi[0] && z >= s.lo[2] && z <= s.hi[2];
  // Rayo contra una pieza: distancia y cara por donde entra; null si no la toca o si nace dentro.
  function pierce(s, o, d, far) {
    let t0 = -1e9, t1 = far, hit = null; for (const P of s.planes) { const v = P[0] * d[0] + P[1] * d[1] + P[2] * d[2], w = P[3] - (P[0] * o[0] + P[1] * o[1] + P[2] * o[2]); if (abs(v) < 1e-9) { if (w < 0) return null; continue; } const t = w / v; if (v < 0) { if (t > t0) { t0 = t; hit = P; } } else if (t < t1) t1 = t; if (t0 > t1) return null; }
    return t0 >= 0 && hit ? {t: t0, n: [hit[0], hit[1], hit[2]], s} : null;
  }

  /* El conjunto de piezas con un índice por zonas: preguntar no recorre todo el mapa. ground(x,z) → {y,n} es el terreno. */
  function space({ground = () => ({y: 0, n: [0, 1, 0]}), cell = 4} = {}) {
    const zones = new Map(), all = new Set(), ladders = new Set(), doors = []; let stamp = 0; const key = (i, j) => i * 73856 + j, at = v => floor(v / cell);
    const over = (s, f) => { for (let i = at(s.lo[0]); i <= at(s.hi[0]); i++) for (let j = at(s.lo[2]); j <= at(s.hi[2]); j++) f(key(i, j)); };
    function add(list) { for (const s of [].concat(list)) { if (all.has(s)) continue; all.add(s); if (s.ladder) ladders.add(s.ladder); s.seen = 0; over(s, k => { let z = zones.get(k); if (!z) zones.set(k, z = []); z.push(s); }); } return list; }
    function drop(list) { for (const s of [].concat(list)) if (all.delete(s)) { if (s.ladder) ladders.delete(s.ladder); over(s, k => { const z = zones.get(k); z?.splice(z.indexOf(s), 1); }); } }
    function near(x, z, r, f) { stamp++; for (let i = at(x - r); i <= at(x + r); i++) for (let j = at(z - r); j <= at(z + r); j++) { const l = zones.get(key(i, j)); if (l) for (const s of l) if (s.seen !== stamp && s.lo[0] <= x + r && s.hi[0] >= x - r && s.lo[2] <= z + r && s.hi[2] >= z - r) { s.seen = stamp; f(s); } } }
    // El primer golpe de un rayo. want(s) deja fuera piezas (hojas, telas…). El terreno se tantea a pasos.
    // stableWant exige un predicado puro y estable durante el rayo, sin consultas anidadas.
    function ray(o, d, far, {want = s => !s.ghost, land = false, stableWant = false} = {}) {
      let best = null, limit = far; stamp++; const mark = stamp; const steps = max(1, Math.ceil(far * hypot(d[0], d[2]) / (cell * .5)));
      if (stableWant) {
        const visited = new Set();
        function scan(zone) {
          if (visited.has(zone)) return;
          visited.add(zone);
          const l = zones.get(zone);
          if (l) for (const s of l) if (s.seen !== mark) {
            s.seen = mark;
            if (!want(s)) continue;
            const h = pierce(s, o, d, limit);
            if (h && h.t < limit) { best = h; limit = h.t; }
          }
        }
        let last = null;
        for (let k = 0; k <= steps; k++) {
          const t = far * k / steps, zone = key(at(o[0] + d[0] * t), at(o[2] + d[2] * t));
          if (zone === last) continue;
          last = zone;
          scan(zone);
          if (best && best.t < t - cell) break;
        }
        if (steps > 1) for (let k = 0; k < steps; k++) {
          const t = far * (k + .5) / steps;
          if (t > limit + cell) break;
          const x = o[0] + d[0] * t, z = o[2] + d[2] * t;
          for (const [i, j] of [[cell * .3, 0], [-cell * .3, 0], [0, cell * .3], [0, -cell * .3]]) {
            scan(key(at(x + i), at(z + j)));
          }
        }
      } else {
        let last = null; for (let k = 0; k <= steps; k++) { const t = far * k / steps, zone = key(at(o[0] + d[0] * t), at(o[2] + d[2] * t)); if (zone === last) continue; last = zone; const l = zones.get(zone); if (l) for (const s of l) if (s.seen !== mark && want(s)) { s.seen = mark; const h = pierce(s, o, d, limit); if (h && h.t < limit) { best = h; limit = h.t; } } if (best && best.t < t - cell) break; }
        // Los rayos en diagonal pueden rozar la esquina de una zona vecina.
        if (steps > 1) for (let k = 0; k < steps; k++) { const t = far * (k + .5) / steps; if (t > limit + cell) break; const x = o[0] + d[0] * t, z = o[2] + d[2] * t; for (const [i, j] of [[cell * .3, 0], [-cell * .3, 0], [0, cell * .3], [0, -cell * .3]]) { const l = zones.get(key(at(x + i), at(z + j))); if (l) for (const s of l) if (s.seen !== mark && want(s)) { s.seen = mark; const h = pierce(s, o, d, limit); if (h && h.t < limit) { best = h; limit = h.t; } } } }
      }
      if (land) { const n = max(2, Math.ceil(limit / .6)); let y = o[1] - ground(o[0], o[2]).y; for (let k = 1; k <= n; k++) { const t = limit * k / n, g = ground(o[0] + d[0] * t, o[2] + d[2] * t), v = o[1] + d[1] * t - g.y; if (v < 0 && y >= 0) { const u = limit * (k - 1 + y / (y - v)) / n; best = {t: u, n: g.n, s: null}; break; } y = v; } }
      if (best) best.p = [o[0] + d[0] * best.t, o[1] + d[1] * best.t, o[2] + d[2] * best.t]; return best;
    }
    // El piso bajo un punto, sin contar lo que quede por encima de «from».
    function floorAt(x, z, from = 1e9, want = s => !s.ghost) {
      const g = ground(x, z); let y = g.y <= from ? g.y : -1e9, n = g.n, s = null;
      near(x, z, .001, q => { if (q.walkable === false || !want(q)) return; let top = 1e9, bottom = -1e9, N = null; for (const P of q.planes) { const w = P[3] - P[0] * x - P[2] * z; if (abs(P[1]) < 1e-9) { if (w < 0) return; continue; } const h = w / P[1]; if (P[1] > 0) { if (h < top) { top = h; N = P; } } else bottom = max(bottom, h); } if (!N || top < bottom || top > from || top <= y) return; y = top; n = [N[0], N[1], N[2]]; s = q; }); return {y, n, s};
    }
    // Cuánto espacio libre hay hacia arriba desde y. lid(): también qué pieza es la que tapa.
    const roomAbove = (x, y, z, far = 4) => lid(x, y, z, far).r;
    function lid(x, y, z, far = 4) { let r = far, s = null; near(x, z, .001, q => { if (q.ghost) return; let top = 1e9, bottom = -1e9; for (const P of q.planes) { const w = P[3] - P[0] * x - P[2] * z; if (abs(P[1]) < 1e-9) { if (w < 0) return; continue; } const h = w / P[1]; if (P[1] > 0) top = min(top, h); else bottom = max(bottom, h); } if (bottom > top || top <= y + .02) return; const v = max(0, bottom - y); if (v < r) { r = v; s = q; } }); return {r, s}; }
    // Saca un cuerpo redondo (radio r) de las paredes, tanteando varias alturas. Devuelve la pared que más empujó.
    function push(p, r, heights, want = s => !s.ghost, thin = false) {
      // thin: también lo delgado que quede entre una altura y otra, como la tabla de una mesa.
      const lowest = min(...heights), highest = max(...heights), levels = s => { const a = max(p[1] + lowest, s.lo[1]), b = min(p[1] + highest, s.hi[1]); return b > a && s.hi[1] - s.lo[1] < .3 ? [...heights, (a + b) / 2 - p[1]] : heights; };
      let wall = null, most = 0; for (let k = 0; k < 4; k++) { let moved = false; near(p[0], p[2], r, s => { if (!want(s)) return; for (const h of thin ? levels(s) : heights) { const y = p[1] + h; if (y <= s.lo[1] || y >= s.hi[1]) continue; let least = 1e9, P = null, out = false; for (const q of s.planes) { const side = hypot(q[0], q[2]), v = q[3] + r * side - (q[0] * p[0] + q[1] * y + q[2] * p[2]); if (v <= 0) { out = true; break; } if (side > .55 && v / side < least) { least = v / side; P = q; } } if (out || !P || least > r + .22) continue; /* tan adentro no se entró andando: es un techo o un piso, y sacarlo de lado lo mandaría a través de la casa */ const side = hypot(P[0], P[2]), nx = P[0] / side, nz = P[2] / side; p[0] += nx * (least + 1e-4); p[2] += nz * (least + 1e-4); moved = true; if (least > most) { most = least; wall = {n: [nx, 0, nz], s}; } } }); if (!moved) break; } return wall;
    }
    return {add, drop, near, ray, floorAt, roomAbove, lid, push, ground, ladders, doors, bodies: null, get size() { return all.size; }, all};
  }
  return {solid, prism, box, post, beam, rock, carve, round, turned, space, dice, pierce, norm, cross, dot, sub, clip};
});
