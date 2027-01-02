/* Lumen · las nueve criaturas de cueva calcadas de sus láminas: otyugh, xorn, monstruo de óxido, roper, chuul, farfullador,
 * manto oscuro, grick y capa acechante. Las medidas van en píxeles de cada lámina: [x desde el centro (vista de frente),
 * altura sobre el piso, z hacia delante (vista de lado)]; k los pasa a metros según el tamaño del SRD 5.1.
 * Con s.posado el manto cuelga del techo (s.techo) como estalactita, el roper es una estalagmita y la capa una tela en el piso. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('../assets/vendor/three.min.js') : root.THREE, node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo);
  if (node) module.exports = api; else root.FHMundoBestiasLaminas = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, B) {
  'use strict';
  const {sin, cos, abs, min, max, hypot, atan2, sqrt, PI} = Math, TAU = PI * 2, {clamp, ease, mix, arc, V} = B;
  const SIDE = [1, -1], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const unit = a => { const n = hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const hash = n => { const h = sin(n * 127.1) * 43758.5453; return h - Math.floor(h); };
  // Punto de una línea suave (Catmull-Rom) que pasa por todos los puntos dados. u: 0 a 1.
  function along(list, u) {
    const n = list.length - 1, i = min(n - 1, Math.floor(u * n)), t = u * n - i, a = list[max(0, i - 1)], b = list[i], c = list[i + 1], d = list[min(n, i + 2)];
    return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
  }
  // La misma línea cortada en tramos de largos fijos (en metros); se escala entera para medir justo lo que miden los huesos.
  function spline(ctrl, lengths) {
    const pts = []; for (let i = 0; i <= 32; i++) pts.push(V(...along(ctrl, i / 32)));
    const total = pts.reduce((n, p, i) => i ? n + p.distanceTo(pts[i - 1]) : 0, 0), k = lengths.reduce((a, b) => a + b, 0) / total; for (let i = 32; i >= 0; i--) pts[i].sub(pts[0]).multiplyScalar(k).add(V(...ctrl[0]));
    const out = [pts[0].clone()]; let i = 1, done = 0, goal = 0;
    for (const len of lengths) { goal += len; while (i < 32 && done + pts[i].distanceTo(pts[i - 1]) < goal) { done += pts[i].distanceTo(pts[i - 1]); i++; } out.push(V().lerpVectors(pts[i - 1], pts[i], clamp((goal - done) / (pts[i].distanceTo(pts[i - 1]) || 1e-6)))); }
    return out;
  }

  /* ---- herramientas de modelado, en píxeles de lámina. */
  /* Curvas: intercala un punto (Catmull-Rom) entre cada dos de una hilera, sin mover los que ya había. */
  const round = rows => rows.flatMap((r, i) => i === rows.length - 1 ? [r] : [r, r.map((v, c) => { if (typeof v !== 'number') return v; const a = rows[max(0, i - 1)][c] ?? v, d = rows[min(rows.length - 1, i + 2)][c] ?? rows[i + 1][c]; return (9 * (v + rows[i + 1][c]) - a - d) / 16; })]);

  function kit(M, k, fine, soft) {
    const where = [], m = p => [p[0] * k, p[1] * k, p[2] * k], off = [0, 0, 0], shift = (v = [0, 0, 0]) => off.splice(0, 3, ...v), vert = (p, c, bone, ink = 1) => { const id = M.vert(m([p[0] + off[0], p[1] + off[1], p[2] + off[2]]), c, bone, ink); where[id] = p; return id; }, tri = M.tri;
    // triángulo de una sola cara que mira hacia dir
    const facing = (a, b, c, dir) => { const A = where[a], n = cross(add(where[b], A, -1), add(where[c], A, -1)); n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] >= 0 ? tri(a, b, c) : tri(a, c, b); };
    const quad = (a, b, c, d, dir) => { facing(a, b, d, dir); facing(a, d, c, dir); };
    /* tubo: rings = [[x, y, z, ancho, alto, color?]]. El corte se va arrastrando de un anillo al siguiente para que no se retuerza. */
    const tube = (bone, rings, sides, color, {ink = 1, paint = null, flatBelow = 1} = {}) => {
      const of = (i, p) => typeof bone === 'function' ? bone(i, p) : bone, ids = []; let sideways = null; if (!fine && sides > 3) sides = max(3, sides - (sides > 5 ? 2 : 1));
      let src = i => i;
      if (soft && fine) { if (sides > 4) sides = Math.round(sides * 1.4); if (rings.length > 2 && rings.length < 10) { let tall = false; rings = round(rings.map(r => { if (r.length > 4) tall = true; return tall && r.length === 4 ? [...r, r[3]] : r; })); src = i => i >> 1; } }
      const dirAt = i => unit(add(rings[min(rings.length - 1, i + 1)], rings[max(0, i - 1)], -1));
      rings.forEach((r, i) => {
        const d = dirAt(i); if (!sideways) sideways = abs(d[0]) > .9 ? [0, 0, 1] : [1, 0, 0];
        sideways = unit(add(sideways, d, -(sideways[0] * d[0] + sideways[1] * d[1] + sideways[2] * d[2]))); const up = cross(d, sideways), w = r[3], h = r[4] ?? r[3], ring = [];
        for (let j = 0; j < sides; j++) { const a = j / sides * TAU + PI / sides, x = cos(a) * w, y = sin(a) * h * (sin(a) < 0 ? flatBelow : 1), p = [r[0] + sideways[0] * x + up[0] * y, r[1] + sideways[1] * x + up[1] * y, r[2] + sideways[2] * x + up[2] * y]; ring.push(vert(p, paint ? paint(p, src(i), a) : r[5] || color, of(src(i), p), ink)); }
        ids.push(ring);
      });
      for (let i = 0; i + 1 < ids.length; i++) for (let j = 0; j < sides; j++) { const q = (j + 1) % sides; tri(ids[i][j], ids[i][q], ids[i + 1][q]); tri(ids[i][j], ids[i + 1][q], ids[i + 1][j]); }
      for (const [i, flip] of [[0, true], [rings.length - 1, false]]) { const r = rings[i], c = vert([r[0], r[1], r[2]], paint ? paint(r, src(i), PI / 2) : r[5] || color, of(src(i), r), ink); for (let j = 0; j < sides; j++) { const q = (j + 1) % sides; flip ? tri(c, ids[i][q], ids[i][j]) : tri(c, ids[i][j], ids[i][q]); } }
    };
    const cone = (bone, base, tip, r, color, sides = 4, ink = .7) => tube(bone, [[...base, r], [...tip, .6]], fine ? sides : 3, color, {ink});
    // piedra: un icosaedro aplastado y desigual
    const G = 1.618, ICO = [[-1, G, 0], [1, G, 0], [-1, -G, 0], [1, -G, 0], [0, -1, G], [0, 1, G], [0, -1, -G], [0, 1, -G], [G, 0, -1], [G, 0, 1], [-G, 0, -1], [-G, 0, 1]].map(unit);
    const FACES = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const rock = (bone, c, r, color, seed = 1, jit = .22, ink = 1) => { const ids = ICO.map((d, i) => { const s = 1 + (hash(seed * 31 + i) - .5) * 2 * jit; return vert([c[0] + d[0] * r[0] * s, c[1] + d[1] * r[1] * s, c[2] + d[2] * r[2] * s], color, bone, ink); }); for (const [a, b, d] of FACES) tri(ids[a], ids[b], ids[d]); };
    // placa gruesa con el contorno que se pida (polígono en el espacio), un poco abombada hacia n
    const plate = (bone, pts, n, thick, color, {bulge = 0, back = color, edge = color, ink = 1, fold = true} = {}) => {
      let N = unit(n); const area = pts.reduce((a, p, i) => add(a, cross(p, pts[(i + 1) % pts.length])), [0, 0, 0]); if (area[0] * N[0] + area[1] * N[1] + area[2] * N[2] < 0) pts = [...pts].reverse();
      const c = pts.reduce((s, p) => add(s, p, 1 / pts.length), [0, 0, 0]), of = i => typeof bone === 'function' ? bone(i) : bone;
      const face = [add(c, N, thick / 2 + bulge), add(c, N, -thick / 2 + bulge * .6)], top = pts.map((p, i) => vert(add(p, N, thick / 2), color, of(i), ink)), under = pts.map((p, i) => vert(add(p, N, -thick / 2), back, of(i), ink)), a = vert(face[0], color, of(-1), ink), b = vert(face[1], back, of(-1), ink);
      const rimT = pts.map((p, i) => vert(add(p, N, thick / 2), edge, of(i), ink)), rimU = pts.map((p, i) => vert(add(p, N, -thick / 2), edge, of(i), ink));
      for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; tri(a, top[i], top[j]); tri(b, under[j], under[i]); if (fold && thick > 1) { tri(rimT[i], rimU[i], rimU[j]); tri(rimT[i], rimU[j], rimT[j]); } }
    };
    // disco mirando hacia n
    const disc = (bone, c, n, rx, ry, color, depth = 0, sides = fine ? 10 : 5, ink = .6) => {
      const N = unit(n), X = unit(cross([0, 1, 0], N)), Y = cross(N, X), ids = []; for (let i = 0; i < sides; i++) { const a = i / sides * TAU; ids.push(vert(add(add(c, X, cos(a) * rx), Y, sin(a) * ry), color, bone, ink)); }
      const mid = vert(add(c, N, depth), color, bone, 0); for (let i = 0; i < sides; i++) tri(mid, ids[i], ids[(i + 1) % sides]);
    };
    const eye = (bone, c, n, r, white, iris, pupil, {ry = r, slit = .25, round = false} = {}) => { const N = unit(n); disc(bone, c, N, r, ry, white, r * .35); if (iris) disc(bone, add(c, N, r * .38), N, r * .68, min(ry, r) * .72, iris, r * .1, fine ? 8 : 5, .3); disc(bone, add(c, N, r * .52), N, r * (round ? .34 : slit), min(ry, r) * (round ? .34 : .62), pupil, r * .05, fine ? 7 : 4, 0); };
    // franja plana sobre una superficie: puntos [x, y, z] con ancho w, mirando hacia out(p)
    const ribbon = (bone, pts, w, color, out) => {
      const rows = pts.map((p, i) => { const d = unit(add(pts[min(pts.length - 1, i + 1)], pts[max(0, i - 1)], -1)), s = unit(cross(d, out(p))); return [vert(add(p, s, w / 2), color, bone, 0), vert(add(p, s, -w / 2), color, bone, 0)]; });
      for (let i = 0; i + 1 < rows.length; i++) { const [a, b] = rows[i], [c, d] = rows[i + 1]; quad(a, b, c, d, out(pts[i])); }
    };
    // franja de una cara entre dos hileras de puntos, mirando hacia out(i)
    const band = (bone, a, b, color, out, ink = 1, sharp = false) => { let src = i => i; if (soft && fine && !sharp && a.length > 2) { a = round(a); b = round(b); src = i => i >> 1; } const of = i => typeof bone === 'function' ? bone(src(i)) : bone, col = i => typeof color === 'function' ? color(src(i)) : color, p = a.map((v, i) => vert(v, col(i), of(i), ink)), q = b.map((v, i) => vert(v, col(i), of(i), ink)); for (let i = 0; i + 1 < a.length; i++) quad(p[i], p[i + 1], q[i], q[i + 1], out(src(i))); };
    return {shift, k, fine, vert, tri, facing, quad, band, tube, cone, rock, plate, disc, eye, ribbon};
  }

  /* Placa de caparazón en cúpula. F y R: [z, medio ancho, alto del lomo, alto del borde] delante y atrás.
   * El borde de atrás y los costados llevan filo claro; peak y side sacan picos hacia atrás. */
  function dome(K, bone, F, R, color, rim, under, {peak = 0, side = 0, sweep = 0, corner = side * 1.3, drop = 18, span = 1.5, lip = 16} = {}) {
    const n = K.fine ? 13 : 7, edge = cos(span);
    const row = t => { const [z, w, top, low] = F.map((v, i) => mix(v, R[i], t)); return Array.from({length: n}, (_, i) => { const a = i / (n - 1) * 2 - 1, s = sin(a * span), end = abs(a) > .99 ? 1 : 0, back = peak * max(0, 1 - abs(a) * 2.4) + side * max(0, 1 - abs(abs(a) - .74) * 3.4) + end * corner + sweep * (.55 - abs(a)), flare = 1 + .07 * t * t; return [w * flare * Math.sign(s) * (abs(s) / sin(span)) ** .85, low + (top - low) * max(0, (cos(a * span) - edge) / (1 - edge)) ** .8 + 9 * sin(PI * t) * (1 - abs(a)) + 14 * t * t * (1 - abs(a) * .5) - end * drop * t, z - back * t * t]; }); };
    const rows = [0, .34, .66, .93, 1].map(row), axis = [0, min(F[3], R[3]) - 50, 0], out = i => [(i + .5) / (n - 1) * 2 - 1, 1 - abs((i + .5) / (n - 1) * 2 - 1) * .7, 0];
    for (let r = 0; r < 4; r++) K.band(bone, rows[r], rows[r + 1], r === 3 ? rim : color, out, 1, true);
    K.band(bone, rows[4], rows[4].map(([x, y, z]) => [x * .92, y - lip, z + 8]), under, () => [0, -.2, -1], 1, true);
    for (const e of [0, n - 1]) { const a = rows.map(r => r[e]); K.band(bone, a, a.map(([x, y, z]) => [x * .95, y - lip - 10, z]), rim, () => [e ? 1 : -1, -.2, 0], 1, true); }
    const front = rows[0].map(v => K.vert(v, under, bone)), c = K.vert([0, F[3], F[0] - 8], under, bone); for (let i = 0; i + 1 < n; i++) K.facing(front[i], front[i + 1], c, [0, 0, 1]);
  }

  // escama del costado: cuelga del domo y termina en punta, con el filo claro abajo
  function scute(K, bone, m, z, w, top, low, long, color, rim) {
    const row = pts => pts.map(([x, y, dz]) => [m * (w + x + 8), y, z + dz]);
    const a = row([[-26, top, long * .45], [-16, top + 12, 0], [-26, top - 6, -long * .5]]), b = row([[4, mix(top, low, .62), long * .55], [16, mix(top, low, .68), 0], [4, mix(top, low, .6), -long * .6]]), c = row([[8, mix(top, low, .82), long * .48], [20, low, -long * .18], [8, mix(top, low, .8), -long * .68]]);
    K.band(bone, a, b, color, () => [m, .35, 0], 1, true); K.band(bone, b, c, rim, () => [m, .1, 0], 1, true);
    K.band(bone, c, c.map(([x, y, z]) => [x - m * 22, y - 10, z + 4]), '#3a120c', () => [m, -.6, 0], 1, true);
  }

  /* ---- lo común: huesos, patas que pisan, cadenas (tentáculos, colas) que no atraviesan el piso. */
  const stock = new Map();
  function models(D) {
    if (stock.has(D)) return stock.get(D);
    const S = B.skeleton(), k = D.k, m = p => [p[0] * k, p[1] * k, p[2] * k], bone = (name, at, parent) => S.bone(name, m(at), parent), P = D.bones(bone);
    const legs = (D.legs || []).map((L, i) => { const pts = L.pts.map(m), ids = [], tag = 'pata_' + i; ids.push(S.bone(tag + '_1', pts[0], P.body)); ids.push(S.bone(tag + '_2', pts[1], ids[0])); ids.push(S.bone(tag + '_pie', pts[2], ids[1])); return {...L, px: L.pts, pts, ids}; });
    const chains = (D.chains ? D.chains(P) : []).map((C, i) => {
      const rest = C.ctrl.map(m), line = []; for (let j = 0; j <= 32; j++) line.push(V(...along(rest, j / 32)));
      const len = line.reduce((n, p, j) => j ? n + p.distanceTo(line[j - 1]) : 0, 0), lens = Array(C.n).fill(len / C.n), pts = spline(rest, lens), ids = [];
      for (let j = 0; j < C.n; j++) ids.push(S.bone(`tentaculo_${i}_${j}`, pts[j].toArray(), j ? ids[j - 1] : C.parent));
      return {...C, rest, lens, pts, ids, px: pts.map(p => [p.x / k, p.y / k, p.z / k]), of: j => j <= 0 ? [C.parent, ids[0], .5] : j < C.n ? [ids[j - 1], ids[j], .5] : ids[C.n - 1]};
    });
    const build = fine => {
      const M = B.builder({facet: true, soft: !!D.soft}), K = kit(M, k, fine, !!D.soft); D.mesh(K, P, {legs, chains});
      const g = M.done(); g.cache = {}; return g;
    };
    const out = {...S, P, legs, chains, models: [build(true), build(false)]}; stock.set(D, out); return out;
  }

  function make(D, {flat, r, floorAt, size}) {
    const S = models(D), P = S.P, k = D.k, rig = B.rigged(S, flat), at = rig.bones, settle = B.settler(rig, flat, floorAt); rig.group.scale.setScalar(size);
    const rest = S.rest.map(p => V(...p)), eu = new THREE.Euler(0, 0, 0, 'YXZ'), rot = (i, x, y = 0, z = 0) => at[i].quaternion.setFromEuler(eu.set(x, y, z, 'YXZ')), inv = new THREE.Matrix4(), seed = r() * 9;
    const local = (i, p) => S.up[i] < 0 ? p : p.sub(rest[S.up[i]]);
    // move: desplazamiento en píxeles respecto al descanso; grow: escala.
    const move = (i, x = 0, y = 0, z = 0) => local(i, at[i].position.set(rest[i].x + x * k, rest[i].y + y * k, rest[i].z + z * k)), grow = (i, x, y = x, z = x) => at[i].scale.set(x, y, z);
    const tentacles = S.chains.map(C => B.chain(C.ids.map(i => at[i]), C.pts.map(p => p.clone().sub(rest[C.parent])), V(...C.side).normalize()));
    const legs = S.legs.map((L, i) => { const pts = L.pts.map(p => V(...p)), hip = pts[0].clone().sub(rest[P.body]), across = V(-(pts[2].z - pts[0].z), 0, pts[2].x - pts[0].x).normalize(), mid = pts[0].clone().lerp(pts[2], .5), pole = pts[1].clone().sub(mid);
      return {...L, i, pts, hip, pole, chain: B.chain(L.ids.map(id => at[id]), pts.map(p => p.clone().sub(rest[P.body])), across), l1: pts[0].distanceTo(pts[1]), l2: pts[1].distanceTo(pts[2]), x: pts[2].x, z: pts[2].z}; });
    const walk = legs.length ? B.stepper(legs, D.gait, floorAt, size, r()) : null;
    let creep = 0, gy = null, perch = null;
    function step(dt, s) {
      const g = s.g, t = s.t + seed, go = clamp(s.v / .35), dead = clamp(g.limp || 0); creep += dt * (s.v + abs(s.spin) * .3) * (D.beat || 6);
      perch = perch === null || s.jumped ? (s.posado ? 1 : 0) : clamp(perch + (s.posado && !s.down && !s.acting ? dt * 1.4 : -dt * 4));
      if (walk) { if (!s.down) walk(dt, s); else for (const L of legs) { L.up = false; L.lift = 0; L.py = floorAt(L.px, L.pz); } }
      const y0 = s.y ?? floorAt(s.x, s.z); gy = gy === null || s.jumped ? y0 : gy + (y0 - gy) * min(1, dt * 10);
      const ctx = {g, t, go, s, creep, perch, dead, rot, move, grow, at, rest, lift: 0};
      D.pose(ctx, P);
      rig.group.position.set(s.x, gy + ctx.lift * size, s.z); rig.group.rotation.set(0, s.yaw, 0); rig.group.updateMatrixWorld(true);
      if (legs.length) {
        const body = at[P.body]; inv.copy(body.matrixWorld).invert();
        const level = new THREE.Quaternion().setFromRotationMatrix(inv).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), s.yaw));
        for (const L of legs) {
          const ankle = L.pts[2], foot = V(L.px, L.py + ankle.y * size + L.lift, L.pz).applyMatrix4(inv);
          let pole = L.pole;
          if (dead) {
            // loose: las patas se aflojan y acompañan al cuerpo que se tumba
            if (D.loose) foot.lerp(L.hip.clone().add(ankle.clone().sub(L.pts[0]).multiply(V(...D.loose))), ease(0, 1, dead));
            else if (D.curl) { const out = Math.sign(ankle.x) || 1; foot.lerp(L.hip.clone().add(V(out * L.l1 * .6 + .03 * sin(t * 21 + L.i) * (g.twitch || 0), -L.l1 * .45, .03 * sin(t * 17 + L.i * 2) * (g.twitch || 0))), dead); }
            else { const out = V(ankle.x * 1.35, 0, ankle.z * 1.35).applyMatrix4(rig.group.matrixWorld); out.y = floorAt(out.x, out.z) + ankle.y * size; foot.lerp(out.applyMatrix4(inv), ease(0, 1, dead)); pole = L.pole.clone().lerp(V(ankle.x, .12, ankle.z * .5), dead * .8); }
          }
          const pts = B.ik(L.hip, foot, L.l1, L.l2, pole), paw = L.pts[3].clone().sub(ankle);
          L.chain([...pts, pts[2].clone().add((D.curl || D.loose) && dead > .5 ? paw : paw.applyQuaternion(level))]);
        }
      }
      const ground = floorAt(s.x, s.z);
      S.chains.forEach((C, i) => {
        const n = C.rest.length - 1, ctrl = C.rest.map((p, j) => j ? C.pose([...p], j / n, ctx) : p), base = rest[C.parent];
        const pts = spline(ctrl, C.lens).map(p => p.sub(base));
        if (D.tuck) grow(C.ids[0], max(.02, 1 - perch)); // escondido, los recoge dentro
        tentacles[i](B.lay(pts, at[C.parent].matrixWorld, ground + C.floor * k * size, ctx.dead * (C.heavy ?? 1)));
      });
      settle(dt, s, s.down ? dead : 0);
    }
    return {node: rig.node, group: rig.group, rig, legs, step, dispose: rig.dispose, tris: S.models.map(m => m.tris)};
  }

  /* Una pata corriente: muslo, canilla y pie con garras. pts: cadera, rodilla, tobillo y punta del pie. */
  function limb(K, body, L, {thick, color, dark, claw, toes = 3, pad}) {
    const [a, b, c, d] = L.px, [i0, i1, i2] = L.ids, n = K.fine ? 7 : 4, [r0, r1, r2] = thick;
    K.tube(i => i === 0 ? [body, i0, .5] : i0, [[...lerp(a, b, -.12), r0], [...lerp(a, b, .45), r0 * 1.06], [...lerp(a, b, 1.08), r1]], n, color);
    K.tube(i => i === 0 ? [i0, i1, .5] : i1, [[...lerp(b, c, -.08), r1], [...lerp(b, c, .5), r2 * 1.1], [...lerp(b, c, 1.05), r2]], n, color);
    const way = unit([d[0] - c[0], 0, d[2] - c[2]]), wide = [way[2], 0, -way[0]];
    K.tube(i2, [[...add(add(c, way, -r2 * .5), [0, 1, 0], r2 * .35), r2, r2 * .8], [...add(c, way, r2 * .35), r2 * 1.25, r2 * .8], [...d, r2 * 1.05, r2 * .55]], n, dark, {flatBelow: .8});
    for (let j = 0; j < toes; j++) { const u = (j - (toes - 1) / 2) * r2 * .75, base = add(add(d, wide, u), way, -r2 * .2), tip = add(add(d, wide, u * 1.35), way, r2 * 1.15); K.cone(i2, add(base, [0, 1, 0], r2 * .05), [tip[0], max(2, d[1] - r2 * .55), tip[2]], r2 * .36, claw, 5); }
    if (pad && K.fine) K.rock(i1, add(lerp(b, c, .18), [Math.sign(c[0]) * r1 * .25, 0, r1 * .65]), [r1 * .85, r1 * .6, r1 * .65], pad, i1, .18);
  }

  /* ================ Otyugh (Grande): un saco con boca enorme, ojo de tres en un tallo, dos brazos con maza de púas y tres patas. */
  const OT = {shell: '#333b41', shell2: '#3f474d', skin: '#3d5c3f', dark: '#2f4a34', lime: '#92a650', orange: '#f79012', tooth: '#e6d2a2', mouth: '#3a1a23', tongue: '#6b2d45', ball: '#263a30', eye: '#ffc01c', rim: '#f06c0a', pupil: '#2a1206'};
  // cortes del cuerpo de atrás hacia delante: [z, centro y, ancho, alto]
  const OTB = [[-215, 215, 40, 40], [-185, 228, 130, 110], [-110, 235, 190, 145], [0, 232, 207, 158], [60, 232, 200, 158], [95, 232, 190, 150], [110, 230, 168, 132]];
  const otAt = (a, z) => { let i = 0; while (i < OTB.length - 2 && z > OTB[i + 1][0]) i++; const p = OTB[i], q = OTB[i + 1], t = clamp((z - p[0]) / (q[0] - p[0])), w = mix(p[2], q[2], t), h = mix(p[3], q[3], t); return [cos(a) * w * 1.015, mix(p[1], q[1], t) + sin(a) * h * 1.015, z]; };
  const OTYUGH = {
    soft: true,
    k: .0048, gait: {stride: .95, duty: .70, lift: .16, far: .4},
    legs: [
      {phase: 0, pts: [[150, 165, 70], [178, 100, 108], [165, 30, 135], [165, 22, 180]]},
      {phase: .5, pts: [[-150, 165, 70], [-178, 100, 108], [-165, 30, 135], [-165, 22, 180]]},
      {phase: .25, pts: [[0, 140, -150], [0, 100, -195], [0, 28, -160], [0, 20, -118]]}],
    bones(bone) { const body = bone('cuerpo', [0, 220, -20]), jaw = bone('quijada', [0, 175, 40], body), stalk = bone('tallo', [0, 372, 70], body), head = bone('cabeza', [0, 450, 112], stalk); return {body, jaw, stalk, head}; },
    chains: P => SIDE.map(m => ({parent: P.body, n: 7, floor: 24, side: [0, 0, 1], ctrl: [[m * 180, 252, -15], [m * 258, 236, -22], [m * 305, 262, -30], [m * 282, 316, -35], [m * 262, 352, -40], [m * 270, 392, -40]],
      pose(p, w, {g, t, dead}) {
        const q = w * w, idle = 1 - dead;
        p[0] += (m * 12 * sin(t * 1.4 + w * 3 + m) * idle) * .0048 * w; p[1] += 16 * sin(t * 1.1 + w * 2 + m * 2) * .0048 * w * idle;
        const up = g.raise || 0, hit = m > 0 ? g.lash || 0 : g.lash2 || 0;
        p[1] += up * .75 * q; p[2] -= up * .55 * q;
        p[0] = mix(p[0], m * mix(.95, .25, q), hit * w); p[1] = mix(p[1], 1.05 - .55 * q, hit * w); p[2] = mix(p[2], 3.1 * w, hit);
        if (dead) { p[0] = mix(p[0], m * (1 + 1.1 * w), dead); p[1] = mix(p[1], .12, dead * w); p[2] = mix(p[2], .9 * w, dead); }
        return p;
      }})),
    mesh(K, P, {legs, chains}) {
      const f = K.fine, body = P.body;
      // el saco, verde oscuro con la panza clara
      K.tube(body, OTB.map(([z, y, w, h]) => [0, y, z, w, h]), f ? 16 : 9, OT.skin, {paint: p => p[1] < 120 ? OT.lime : p[1] > 340 ? OT.dark : OT.skin});
      // boca: las dos quijadas salen hacia delante, así que de lado se ve abierta
      const lip = [[-160, 290], [-105, 325], [-40, 340], [40, 340], [105, 325], [160, 290], [165, 220], [140, 160], [85, 118], [0, 102], [-85, 118], [-140, 160], [-165, 220]];
      const lz = (x, y) => 112 + (y > 250 ? 98 : 122) * (1 - min(1, (x / 170) ** 2));
      K.plate(body, lip.map(([x, y]) => [x, y, 114]), [0, 0, 1], 6, OT.mouth, {ink: 0});
      for (const [bone, ids, color] of [[body, [12, 0, 1, 2, 3, 4, 5, 6], OT.skin], [P.jaw, [6, 7, 8, 9, 10, 11, 12], OT.lime]]) {
        const edge = ids.map(i => [lip[i][0] * 1.03, 220 + (lip[i][1] - 220) * 1.03, lz(...lip[i])]);
        const mid = ids.map(i => { const [x, y] = lip[i]; return [x * 1.12, 220 + (y - 220) * 1.22, (lz(x, y) + 80) / 2 + 8]; });
        const root = ids.map(i => { const [x, y] = lip[i]; return [x * 1.12, 220 + (y - 220) * 1.30, 60]; });
        const away = i => { const a = edge[i], b = edge[i + 1]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 220, 60]; }, toward = i => away(i).map(v => -v);
        K.band(bone, edge, mid, color, away); K.band(bone, mid, root, color, away);
        const down = p => p.map(([x, y, z]) => [x * .95, 220 + (y - 220) * .95, z - 5]); K.band(bone, down(edge), down(mid), OT.mouth, toward, 0); K.band(bone, down(mid), down(root), OT.mouth, toward, 0);
        K.tube(bone, ids.map(i => [lip[i][0] * 1.03, 220 + (lip[i][1] - 220) * 1.03, lz(...lip[i]), color === OT.lime ? 21 : 17]), f ? 7 : 4, color, {ink: .8});
      }
      K.tube(P.jaw, [[0, 150, 125, 70, 20], [0, 156, 180, 96, 28], [0, 146, 218, 60, 15]], f ? 10 : 6, OT.tongue, {ink: .5});
      for (const [x, top, len, w] of [[0, 338, 52, 30], [-52, 336, 60, 26], [55, 336, 54, 25], [-105, 318, 62, 22], [102, 318, 58, 22], [-145, 292, 48, 15], [145, 292, 48, 15]]) K.cone(body, [x, top, lz(x, top) - 2], [x * .98, top - len, lz(x, top) + 6], w, OT.tooth, 5);
      for (const [x, y, len, w] of [[-132, 158, 74, 24], [-82, 122, 76, 30], [-22, 106, 54, 30], [38, 106, 54, 30], [96, 124, 86, 27], [138, 172, 60, 18]]) K.cone(P.jaw, [x, y, lz(x, y) - 2], [x * 1.01, y + len, lz(x, y) + 8], w, OT.tooth, 5);
      // franjas naranjas: las grecas de los costados, la frente y el lomo
      const out = p => [p[0], (p[1] - 230) * 1.3, p[2] > 160 ? 120 : 0];
      for (const m of SIDE) {
        // la greca del costado: [z, altura] medidos en la vista de lado; dos ganchos cuadrados unidos en diagonal
        const path = [[10, 150], [-12, 150], [-12, 180], [38, 180], [38, 112], [-40, 112], [-66, 226], [-150, 226], [-150, 150], [-98, 150], [-98, 190], [-122, 190]];
        const at = ([z, y]) => { let i = 0; while (i < OTB.length - 2 && z > OTB[i + 1][0]) i++; const q = clamp((z - OTB[i][0]) / (OTB[i + 1][0] - OTB[i][0])), cy = mix(OTB[i][1], OTB[i + 1][1], q), h = mix(OTB[i][3], OTB[i + 1][3], q), a = Math.asin(clamp((y - cy) / h, -.95, .95)), pt = otAt(m > 0 ? a : PI - a, z); return add(pt, unit(out(pt)), 5); };
        const dense = []; for (let i = 0; i + 1 < path.length; i++) for (let j = 0; j < 3; j++) dense.push(at([mix(path[i][0], path[i + 1][0], j / 3), mix(path[i][1], path[i + 1][1], j / 3)])); dense.push(at(path[path.length - 1]));
        K.ribbon(body, dense, f ? 17 : 22, OT.orange, out);
        // sobre la frente
        for (const line of [[[m * 50, 383, 150], [m * 105, 378, 142], [m * 80, 364, 182]], [[m * 138, 354, 132], [m * 176, 318, 120], [m * 188, 268, 106]]]) K.ribbon(body, line, 13, OT.orange, () => [m * .5, .7, .6]);
      }
      // coraza de piedras sobre el lomo
      const plates = [[0, 372, -70, 70, 38, 62], [88, 350, -45, 62, 40, 58], [-88, 350, -45, 62, 40, 58], [48, 362, -135, 58, 36, 55], [-48, 362, -135, 58, 36, 55], [138, 300, -100, 48, 48, 55], [-138, 300, -100, 48, 48, 55], [0, 325, -185, 72, 55, 42], [95, 290, -175, 55, 52, 40], [-95, 290, -175, 55, 52, 40], [60, 375, 25, 50, 22, 45], [-60, 375, 25, 50, 22, 45], [45, 240, -208, 55, 52, 26], [-45, 240, -208, 55, 52, 26]];
      plates.forEach((p, i) => { if (f || i < 8) K.rock(body, p.slice(0, 3), p.slice(3), i % 3 ? OT.shell : OT.shell2, i + 2, .16); });
      // tallo largo con los tres ojos
      K.tube(i => i < 2 ? [body, P.stalk, .6] : P.stalk, [[0, 360, 55, 50, 38], [0, 392, 74, 30, 28], [0, 424, 100, 24, 23], [0, 452, 112, 26, 24]], f ? 8 : 5, OT.lime);
      K.rock(P.head, [0, 460, 112], [50, 46, 34], OT.skin, 7, .10);
      for (const [x, y] of [[0, 478], [-24, 452], [24, 452]]) { K.disc(P.head, [x, y, 145], [x / 150, 0, 1], 23, 23, OT.rim, 2); K.eye(P.head, [x, y, 148], [x / 150, 0, 1], 18, OT.eye, null, OT.pupil, {slit: .2}); }
      for (const L of legs) { limb(K, body, L, {thick: [52, 44, 40], color: OT.skin, dark: OT.skin, claw: OT.tooth, pad: OT.shell}); }
      chains.forEach((C, i) => {
        const m = SIDE[i], N = C.n;
        K.tube(C.of, C.px.map((p, j) => [...p, mix(46, 22, j / N)]), f ? 9 : 5, OT.dark, {paint: (p, j, w) => OT.dark});
        // rayas en zigzag del brazo, por delante y por detrás
        for (const face of f ? [1, -1] : [1]) for (const [a, b, d] of [[1, 2, 1], [3, 4, -1], [5, 6, 1]]) { const r = mix(46, 22, a / N) + 2, p = C.px[a], q = C.px[b]; K.ribbon(C.ids[a], [add(p, [m * d * 10, 0, face * r]), add(lerp(p, q, .45), [-m * d * 8, 0, face * r]), add(q, [m * d * 4, 0, face * r * .92])], 15, OT.orange, () => [0, 0, face]); }
        // la maza
        const e = add(C.px[N], [m * 2, 14, 0]), id = C.ids[N - 1];
        K.rock(id, e, [55, 55, 55], OT.ball, 11 + i, .07);
        for (const d of [[0, 1, .15], [1, .35, 0], [-1, .35, 0], [.75, -.65, 0], [-.75, -.65, 0], [.6, .8, -.2], [0, -.1, 1], [0, .2, -1], [-.6, .8, -.2]].slice(0, f ? 9 : 5)) { const u = unit(d); K.cone(id, add(e, u, 40), add(e, u, 84), 17, OT.tooth, 5); }
      });
    },
    pose({g, t, go, move, rot, grow, dead}, P) {
      const breath = sin(t * 1.5), ph = t * 7;
      move(P.body, go * 6 * sin(ph / 2), 3 * breath * (1 - dead) + go * 5 * abs(sin(ph)) + (g.y || 0), g.z || 0);
      rot(P.body, g.pitch || 0, go * .05 * sin(ph / 2), g.roll || 0); grow(P.body, 1 + .012 * breath + .08 * (g.sag || 0), 1 + .018 * breath - .20 * (g.sag || 0), 1);
      rot(P.jaw, (g.jaw || 0) + .04 * max(0, sin(t * .8)) * (1 - dead));
      rot(P.stalk, (g.head || 0) + .06 * sin(t * 1.2) * (1 - dead) + .9 * dead, .10 * sin(t * .7) * (1 - dead), .10 * sin(t * .9) * (1 - dead) + .4 * dead); rot(P.head, .5 * dead);
    }
  };
  const OTYUGH_ACTS = {
    atacar: {T: 1.6, hit: .52, at: u => { const back = ease(0, .30, u) * (1 - ease(.38, .52, u)), one = ease(.38, .52, u) * (1 - ease(.66, .92, u)), two = ease(.50, .64, u) * (1 - ease(.74, 1, u)); return {raise: back, lash: one, lash2: two, pitch: -.12 * back + .12 * one, z: -30 * back + 55 * one, jaw: .35 * back + .3 * arc(u, .55, 1)}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -45 * k, y: -20 * k, pitch: -.14 * k, roll: .09 * sin(t * 24) * (1 - u), jaw: .4 * k, raise: .3 * k, head: -.4 * k}; }},
    caer: {T: 2.0, hit: 0, stays: true, at: (u, t) => { const over = ease(.2, .75, u); return {roll: .16 * over + .07 * sin(t * 20) * arc(u, 0, .35), pitch: .14 * over, y: -95 * over, sag: ease(.4, 1, u), jaw: .35 * ease(.35, .85, u), limp: over, raise: .5 * arc(u, 0, .4)}; }}
  };

  /* ================ Xorn (Mediano): barril de piedras con boca arriba, tres ojos, tres brazos y tres patas. */
  const XO = {tan: '#bf8a4c', tan2: '#a9743d', brown: '#5c463a', brown2: '#4a3830', teal: '#3fd4cc', crystal: '#d6c0bd', mouth: '#5c2236', deep: '#22091a', claw: '#ecdab2', eye: '#43e0da', rim: '#15706c'};
  const polar = (a, r, y, side = 0) => [sin(a) * r + cos(a) * side, y, cos(a) * r - sin(a) * side];
  const XB = [[95, 60], [125, 118], [185, 150], [260, 156], [325, 140], [358, 134]]; // cortes del barril: [altura, radio]
  const xr = y => { let i = 0; while (i < XB.length - 2 && y > XB[i + 1][0]) i++; return mix(XB[i][1], XB[i + 1][1], clamp((y - XB[i][0]) / (XB[i + 1][0] - XB[i][0]))); };
  const XORN = {
    k: .0031, gait: {stride: .6, duty: .68, lift: .11, far: .28},
    legs: [0, 1, 2].map(i => { const a = i * TAU / 3; return {phase: i / 3, a, pts: [polar(a, 85, 145), polar(a, 150, 100), polar(a, 165, 28), polar(a, 200, 20)]}; }),
    bones(bone) {
      const body = bone('cuerpo', [0, 220, 0]), lids = [0, 1, 2].map(i => bone('mandibula_' + i, polar(i * TAU / 3 + PI / 3, 120, 350), body));
      const arms = [0, 1, 2].map(i => { const a = i * TAU / 3 + PI / 3, u = bone('brazo_' + i, polar(a, 140, 292), body), f = bone('mano_' + i, polar(a, 250, 228), u); return {a, u, f}; });
      return {body, lids, arms};
    },
    mesh(K, P, {legs}) {
      const f = K.fine, body = P.body;
      K.tube(body, XB.map(([y, r]) => [0, y, .01 * y, r * .94, r * .94]).map((q, i) => q), f ? 14 : 8, XO.brown2);
      K.tube(body, [[0, 88, 0, 20], [0, 98, 1, 70]], f ? 10 : 6, XO.brown2);
      // las piedras del barril, en hileras trabadas
      const rows = f ? [[135, 9], [200, 10], [268, 10], [330, 12]] : [[165, 6], [300, 7]];
      rows.forEach(([y, n], j) => { for (let i = 0; i < n; i++) { const a = (i + (j % 2) * .5) * TAU / n + .17, r = xr(y) * .90, s = j * 13 + i, big = 1 + .25 * hash(s); K.rock(body, polar(a, r, y + 14 * (hash(s + 5) - .5)), [50 * big, 40 * big, 50 * big], [XO.tan, XO.brown, XO.tan, XO.tan2, XO.brown][(i + j * 2) % 5], s, .16); } });
      // grietas brillantes
      for (const [a0, y0] of f ? [[.75, 265], [-.85, 215], [2.6, 240], [3.6, 190], [1.6, 185]] : [[.75, 265], [-.85, 215]]) { const pts = [[0, 0], [.10, -22], [.07, -48], [.20, -75]].map(([da, dy]) => polar(a0 + da, xr(y0 + dy) * 1.10, y0 + dy)); K.ribbon(body, pts, 11, XO.teal, p => [p[0], 0, p[2]]); }
      // borde, boca hundida y cristales
      const n = f ? 14 : 8;
      for (let i = 0; i < n; i++) { const a = i * TAU / n; K.rock(body, polar(a, 128, 362), [32, 18, 32], i % 2 ? XO.tan : XO.tan2, i + 40, .18); }
      const rim = [], mid = [], c = K.vert([0, 300, 0], XO.deep, body, 0);
      for (let i = 0; i < n; i++) { const a = i * TAU / n; rim.push(K.vert(polar(a, 122, 372), XO.mouth, body, 0)); mid.push(K.vert(polar(a + PI / n, 70, 352), i % 2 ? XO.mouth : XO.deep, body, 0)); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; K.tri(rim[i], mid[i], rim[j]); K.tri(rim[i], mid[(i + n - 1) % n], mid[i]); K.tri(mid[i], c, mid[j]); K.tri(mid[i], mid[j], rim[j]); }
      for (let i = 0; i < 12; i += f ? 1 : 2) { const a = i * TAU / 12 + .1, h = 26 + 24 * hash(i + 3); K.cone(body, polar(a, 128, 366), polar(a, 120, 366 + h), 30, XO.crystal, 5, .9); if (f) K.cone(body, polar(a + .26, 132, 362), polar(a + .28, 136, 380), 16, XO.crystal, 4); }
      // tres ojos rasgados
      for (let i = 0; i < 3; i++) { const a = i * TAU / 3, N = polar(a, 1, 0); K.disc(body, polar(a, 178, 300), N, 40, 25, XO.brown2, 4); K.eye(body, polar(a, 184, 300), N, 30, XO.eye, XO.rim, XO.deep, {ry: 18, slit: .13}); if (f) for (const m of SIDE) K.rock(body, polar(a, 162, 326, m * 26), [34, 15, 22], XO.tan, i * 3 + m + 60, .2); }
      for (const A of P.arms) {
        const a = A.a, q = (r, y, side = 0) => polar(a, r, y, side);
        K.tube(A.u, [[...q(120, 292), 42], [...q(200, 280), 45], [...q(252, 232), 40]], f ? 7 : 5, XO.brown2);
        K.tube(A.f, [[...q(250, 232), 40], [...q(288, 180), 54], [...q(292, 130), 46], [...q(292, 112), 24]], f ? 7 : 5, XO.brown2);
        K.rock(A.u, q(160, 300), [48, 42, 48], XO.tan, a * 7, .25); K.rock(A.u, q(232, 270), [46, 44, 46], XO.brown, a * 7 + 1, .25);
        K.rock(A.f, q(280, 210), [58, 52, 58], XO.tan, a * 7 + 2, .22); K.rock(A.f, q(300, 140), [60, 46, 60], XO.tan2, a * 7 + 3, .2); if (f) K.rock(A.f, q(262, 165, 34), [36, 42, 36], XO.brown, a * 7 + 4, .22);
        K.ribbon(A.f, [q(336, 215, 16), q(348, 190, -2), q(346, 165, 12), q(350, 140, 0)], 13, XO.teal, () => q(1, 0));
        for (const side of f ? [-36, 0, 36] : [-22, 22]) K.tube(A.f, [[...q(300, 120, side), 19], [...q(332, 88, side * 1.15), 14], [...q(330, 42, side * 1.25), 1]], f ? 6 : 4, XO.claw, {ink: .7});
      }
      for (const L of legs) {
        limb(K, body, L, {thick: [45, 38, 34], color: XO.brown, dark: XO.brown2, claw: XO.claw});
        K.rock(L.ids[1], lerp(L.px[1], L.px[2], .35), [42, 38, 42], XO.tan, L.ids[1], .22); if (f) K.rock(L.ids[0], lerp(L.px[0], L.px[1], .55), [45, 34, 45], XO.tan2, L.ids[0], .22);
      }
    },
    pose({g, t, go, move, rot, dead}, P) {
      const ph = t * 8;
      move(P.body, 0, 3 * sin(t * 1.7) * (1 - dead) + go * 6 * abs(sin(ph)) + (g.y || 0), g.z || 0);
      rot(P.body, g.pitch || 0, go * .14 * sin(ph / 2), (g.roll || 0) + go * .05 * cos(ph));
      P.lids.forEach((id, i) => rot(id, 0));
      P.arms.forEach((A, i) => { const s = sin(A.a), c = cos(A.a), front = c > -.2, up = (g.claws || 0) * (front ? 1 : .4) + .05 * sin(t * 1.5 + i * 2) * (1 - dead) - dead * .45, fwd = (g.sweep || 0) * (front ? 1 : 0); rot(A.u, -c * up, -s * fwd * .6, s * up); rot(A.f, -c * (up * .5 + fwd * .5), 0, s * (up * .5 + fwd * .5)); });
    }
  };
  const XORN_ACTS = {
    atacar: {T: 1.3, hit: .55, at: u => { const up = ease(0, .32, u) * (1 - ease(.42, .55, u)), hit = ease(.42, .55, u) * (1 - ease(.70, 1, u)); return {claws: .85 * up - .15 * hit, sweep: hit, pitch: -.14 * up + .22 * hit, z: 60 * hit}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -45 * k, pitch: -.16 * k, roll: .11 * sin(t * 26) * (1 - u), claws: .35 * k}; }},
    caer: {T: 1.9, hit: 0, stays: true, at: (u, t) => { const over = ease(.2, .7, u); return {roll: 1.45 * over + .08 * sin(t * 22) * arc(u, 0, .35), y: -45 * over, limp: over, claws: .6 * arc(u, 0, .45)}; }}
  };

  /* ================ Monstruo de óxido (Mediano): escarabajo de placas superpuestas, dos antenas de pluma y cola de paleta. */
  const RU = {shell: '#b84a22', shell2: '#9a3a1c', rim: '#ea8a2c', leg: '#c4571f', dark: '#2a2a30', belly: '#2a3f4c', brown: '#4a2420', eye: '#5fe4f4', pupil: '#14313c', gold: '#f2a232', red: '#a8381a'};
  const RUST = {
    soft: true,
    k: .00282, curl: true, gait: {stride: .6, duty: .6, lift: .12, far: .26},
    legs: [[120, 115, 165, 215, .0], [-105, -95, -135, -165, .5]].flatMap(([hz, , kz, fz, ph], j) => SIDE.map(m => ({phase: (ph + (m > 0 ? 0 : .5)) % 1, pts: [[m * 85, 135, hz], [m * 165, 122, kz], [m * 148, 18, fz], [m * 150, 6, fz + 28]]}))),
    bones(bone) { const body = bone('cuerpo', [0, 160, -20]), head = bone('cabeza', [0, 185, 150], body), ants = SIDE.map(m => bone(m > 0 ? 'antena_i' : 'antena_d', [m * 18, 200, 210], head)); return {body, head, ants}; },
    chains: P => [{parent: P.body, n: 5, floor: 20, side: [1, 0, 0], ctrl: [[0, 140, -205], [0, 128, -280], [0, 148, -350], [0, 205, -400]], heavy: .7,
      pose(p, w, {g, t, dead}) { p[0] += .07 * sin(t * 2.1 + w * 2) * w * (1 - dead); p[1] += (.05 * sin(t * 1.6) * (1 - dead) + (g.tail || 0) * .5) * w; return p; }}],
    mesh(K, P, {legs, chains}) {
      const f = K.fine, body = P.body;
      K.tube(body, [[0, 150, -215, 40, 35], [0, 145, -150, 95, 68], [0, 142, 0, 118, 75], [0, 148, 110, 95, 62], [0, 165, 165, 55, 45]], f ? 10 : 6, RU.belly);
      K.tube(body, [[0, 150, -232, 50, 38], [0, 176, -160, 124, 70], [0, 188, -40, 168, 90], [0, 180, 70, 132, 74], [0, 170, 150, 72, 48]], f ? 12 : 6, RU.shell2);
      // lomo: cúpulas grandes que montan una sobre otra, como en la lámina de lado
      dome(K, body, [175, 72, 218, 138], [55, 146, 254, 128], RU.shell2, RU.rim, RU.shell2, {side: 30, sweep: 30});
      dome(K, body, [148, 66, 238, 196], [-40, 138, 318, 212], RU.shell, RU.rim, RU.shell2, {peak: 30, side: 18, sweep: 60, span: 1.25, lip: 20});
      dome(K, body, [60, 140, 292, 150], [-110, 188, 296, 132], RU.shell, RU.rim, RU.shell2, {peak: 40, side: 34, sweep: 70});
      dome(K, body, [-50, 152, 292, 150], [-188, 162, 246, 122], RU.shell2, RU.rim, RU.shell2, {peak: 34, side: 26, sweep: 66});
      dome(K, body, [-140, 118, 246, 140], [-236, 92, 192, 118], RU.shell, RU.rim, RU.shell2, {peak: 22, side: 16, sweep: 40});
      for (const m of SIDE) { scute(K, body, m, 104, 150, 222, 112, 108, RU.shell, RU.rim); scute(K, body, m, -4, 196, 220, 104, 134, RU.shell2, RU.rim); scute(K, body, m, -148, 172, 200, 100, 122, RU.shell2, RU.rim); }
      // cabeza: un escudo curvo que acaba en pico
      K.tube(P.head, [[0, 178, 130, 64, 42], [0, 170, 190, 66, 40], [0, 156, 236, 44, 28], [0, 146, 262, 14, 12]], f ? 10 : 6, RU.shell2);
      dome(K, P.head, [272, 10, 156, 146], [148, 90, 258, 152], RU.shell, RU.rim, RU.shell2, {side: 26, lip: 12});
      for (const m of SIDE) {
        K.disc(P.head, [m * 58, 168, 232], [m * .65, 0, .76], 32, 26, RU.dark, 4); K.eye(P.head, [m * 61, 168, 237], [m * .65, 0, .76], 21, RU.eye, null, RU.pupil, {ry: 18, slit: .24});
        K.tube(P.head, [[m * 30, 142, 228, 20], [m * 50, 116, 256, 16], [m * 40, 92, 276, 9], [m * 20, 80, 274, 1]], f ? 7 : 4, RU.dark, {ink: .7});
      }
      // antenas: tallo y barbas alternadas, como plumas
      P.ants.forEach((id, j) => {
        const m = SIDE[j], line = [[m * 16, 196, 228], [m * 30, 282, 226], [m * 64, 352, 176], [m * 126, 406, 96], [m * 200, 432, 20], [m * 266, 428, -50]];
        const pts = Array.from({length: f ? 15 : 8}, (_, i) => along(line, i / (f ? 14 : 7)));
        K.tube(id, pts.map((p, i) => [...p, mix(12, 3, i / (pts.length - 1))]), f ? 5 : 3, RU.rim);
        const N = f ? 8 : 4;
        for (let i = 0; i < N; i++) { const u = .22 + .75 * i / (N - 1), p = along(line, u), d = unit(add(along(line, min(1, u + .04)), along(line, u - .04), -1)), side = unit(cross(d, [0, 0, 1])), len = 100 - 34 * abs(u - .55) * 2;
          for (const s of SIDE) { const tip = add(add(p, side, s * len * .62), d, len * .90); K.plate(id, [add(p, d, -16), add(add(p, side, s * len * .40), d, len * .12), tip, add(p, d, 30)], [0, .15, 1], 5, (i + (s > 0 ? 1 : 0)) % 2 ? RU.gold : RU.red, {ink: .6}); } }
      });
      // cola de anillos y la paleta del final
      const C = chains[0];
      K.tube(C.of, C.px.map((p, j) => [...p, j % 2 ? 33 : 27]), f ? 8 : 5, RU.shell2, {paint: (p, j) => j % 2 ? RU.shell : RU.brown});
      const e = C.px[C.n], id = C.ids[C.n - 1], across = [.72, 0, -.69], nrm = [.69, 0, .72], up = [0, .88, -.47];
      const shape = [[0, -10], [30, 8], [94, 92], [92, 160], [64, 190], [0, 202], [-64, 190], [-92, 160], [-94, 92], [-30, 8]];
      const pt = ([a, b], s = 1, o = 0) => add(add(e, across, a * s), up, b * s + o);
      K.plate(id, shape.map(p => pt(p)), nrm, 14, RU.brown, {bulge: 4});
      K.plate(id, shape.map(p => pt(p, .82, 16)), nrm, 22, '#b05030', {bulge: 16, edge: RU.shell2});
      for (const L of legs) {
        const [a, b, c, d] = L.px, [i0, i1, i2] = L.ids, n = f ? 6 : 4;
        K.tube(i => i === 0 ? [body, i0, .5] : i0, [[...a, 26], [...lerp(a, b, .6), 30], [...b, 24]], n, RU.dark);
        K.tube(i1, [[...add(b, [0, 14, 0]), 22], [...lerp(b, c, .2), 40], [...lerp(b, c, .65), 24]], n, RU.leg, {paint: (p, i) => i === 1 ? RU.rim : RU.leg});
        K.tube(i1, [[...lerp(b, c, .6), 20], [...c, 14]], n, RU.dark);
        K.tube(i2, [[...c, 14], [...d, 2]], n, RU.dark);
      }
    },
    pose({g, t, go, move, rot, dead}, P) {
      move(P.body, 0, 2.5 * sin(t * 1.9) * (1 - dead) + go * 5 * abs(sin(t * 9)) + (g.y || 0), g.z || 0);
      rot(P.body, g.pitch || 0, go * .05 * sin(t * 9), g.roll || 0);
      rot(P.head, (g.head || 0) + .05 * sin(t * 2) * (1 - dead), .12 * sin(t * .7) * (1 - dead));
      P.ants.forEach((id, i) => { const m = SIDE[i]; rot(id, (g.whip || 0) + .10 * sin(t * 2.7 + i * 2) * (1 - dead) - (g.ears || 0) * .6 + dead * .7, m * (.12 * sin(t * 1.9 + i) * (1 - dead) - (g.close || 0) * .35)); });
    }
  };
  const BUG_FALL = {T: 1.8, hit: 0, stays: true, at: (u, t) => { const over = ease(.18, .65, u); return {roll: PI * over + .08 * sin(t * 24) * arc(u, 0, .3), y: 130 * arc(u, .18, .65), limp: ease(.3, .85, u), twitch: arc(u, .5, 1)}; }};
  const RUST_ACTS = {
    atacar: {T: 1.15, hit: .54, at: u => { const back = ease(0, .32, u) * (1 - ease(.42, .54, u)), hit = ease(.42, .54, u) * (1 - ease(.68, 1, u)); return {z: -30 * back + 75 * hit, pitch: -.12 * back + .12 * hit, whip: -.5 * back + .65 * hit, close: hit, tail: back}; }},
    golpe: {T: .65, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -55 * k, y: -20 * k, pitch: -.14 * k, roll: .11 * sin(t * 28) * (1 - u), ears: .9 * k}; }},
    caer: BUG_FALL
  };

  /* ================ Roper (Grande): estalagmita azulada con un ojo, boca llena de dientes y seis zarcillos con punta brillante. */
  const RO = {rock: '#4b4b6c', light: '#68668a', dark: '#35354f', tent: '#43446a', vein: '#86eed6', tooth: '#d3cbc6', mouth: '#3c1d58', eye: '#ffc813', core: '#ffe04a', pupil: '#2a1304'};
  const ROB = [[0, 0, 178, 165], [42, 2, 142, 135], [105, 2, 118, 112], [180, -4, 100, 88], [250, -8, 86, 76], [315, -8, 66, 58], [375, -8, 42, 38], [450, -5, 2, 2]]; // [altura, centro z, ancho, fondo]
  const rof = y => y < 180 ? mix(132, 120, clamp((y - 105) / 75)) : y < 250 ? mix(120, 104, (y - 180) / 70) : mix(104, 70, clamp((y - 250) / 65)); // el frente plano donde va la cara
  const ROPER = {
    soft: true,
    k: .0059, beat: 3, tuck: true,
    bones(bone) { const base = bone('base', [0, 0, 0]), top = bone('torso', [0, 120, -8], base), face = bone('cara', [0, 220, 40], top), jaw = bone('mandibula', [0, 170, 70], face), lids = bone('parpado', [0, 265, 76], face); return {base, top, face, jaw, lids}; },
    chains: P => [[[62, 238, -10], [135, 252, -50], [165, 300, -105], [196, 355, -170], [240, 378, -222], [290, 382, -268]],
                  [[70, 182, -10], [122, 178, -55], [165, 208, -120], [222, 212, -190], [272, 190, -255], [312, 176, -300], [350, 186, -345]],
                  [[92, 90, -5], [145, 102, -45], [190, 100, -95], [222, 76, -150], [234, 38, -200], [278, 8, -250]]].flatMap((line, row) => SIDE.map((m, j) => ({
      parent: P.top, n: 10, floor: 9, side: [0, 1, 0], ctrl: line.map(p => [m * p[0], p[1], p[2]]),
      pose(p, w, {g, t, dead, perch}) {
        const i = row * 2 + j, idle = (1 - dead) * (1 - perch), q = w * w;
        p[0] += m * .10 * sin(t * 1.2 + i * 1.9 + w * 4) * w * idle; p[1] += .12 * sin(t * 1.5 + i + w * 5) * w * idle;
        const up = (g.raise || 0) * (row ? .5 : 1), hit = row < 2 ? g.lash || 0 : 0;
        p[1] += up * 1.0 * q; p[2] -= up * .4 * w;
        p[0] = mix(p[0], m * mix(.5, .1, w), hit * w); p[1] = mix(p[1], 1.2 - .5 * w, hit); p[2] = mix(p[2], 3.4 * w, hit);
        if (perch) { p[0] = mix(p[0], m * .20 * (1 - w), perch); p[1] = mix(p[1], max(.06, .9 - .85 * w), perch); p[2] = mix(p[2], -.15, perch); }
        if (dead) { p[0] = mix(p[0], m * (.6 + 1.4 * w), dead); p[1] = mix(p[1], .06, dead * w); }
        return p;
      }}))),
    mesh(K, P, {chains}) {
      const f = K.fine, n = f ? 11 : 6;
      // el cono facetado: cada anillo girado y desigual
      const rings = ROB.map(([y, z, w, d], i) => Array.from({length: n}, (_, j) => { const a = (j + (i % 2) * .5) / n * TAU, s = i === 0 ? (j % 2 ? 1.16 : .82) : i === ROB.length - 1 ? 1 : 1 + (hash(i * 17 + j) - .5) * .34, h = hash(i * 7 + j * 3), face = i >= 2 && i <= 5 && cos(a) > .65; return K.vert([sin(a) * w * s, y + (i && i < ROB.length - 1 && !face ? (h - .5) * 26 : 0), face ? rof(y) : z + cos(a) * d * s], h > .68 ? RO.light : h < .22 ? RO.dark : RO.rock, y < 150 ? P.base : P.top); }));
      for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < n; j++) { const q = (j + 1) % n; K.tri(rings[i][j], rings[i][q], rings[i + 1][q]); K.tri(rings[i][j], rings[i + 1][q], rings[i + 1][j]); }
      for (const [x, z, h, r] of [[136, 62, 150, 34], [-128, 80, 172, 36], [66, -122, 182, 40], [-100, -92, 145, 36], [-40, 128, 108, 30], [58, 132, 92, 28], [165, -36, 120, 30], [-170, -14, 128, 30], [4, -150, 130, 32]]) K.cone(P.base, [x, r * .6, z], [x * .92, h, z * .92], r, h > 130 ? RO.rock : RO.dark, 4, 1);
      for (const m of f ? [[[-92, 55, 98], [-70, 100, 88], [-66, 140, 82]], [[108, 50, 85], [90, 95, 86], [84, 135, 74]], [[-22, 345, 40], [-8, 318, 55], [-14, 296, 62]], [[60, 100, -105], [48, 150, -96], [52, 180, -88]]] : []) K.ribbon(m[0][1] < 150 ? P.base : P.top, m, 8, RO.vein, p => [p[0], 0, p[2]]);
      // ojo y ceño, sentados sobre el frente de la piedra
      K.disc(P.face, [0, 230, rof(230) + 3], [0, .2, 1], 48, 38, RO.dark, 3);
      K.eye(P.face, [0, 230, rof(230) + 6], [0, .2, 1], 33, RO.eye, RO.core, RO.pupil, {ry: 28, slit: .15});
      const brow = [[-74, 292], [0, 256], [74, 292], [60, 268], [0, 240], [-60, 268]].map(([x, y]) => [x, y, rof(y) + (abs(x) > 70 ? -6 : 12)]);
      K.plate(P.lids, brow, [0, .25, 1], 14, RO.light, {edge: RO.dark});
      // boca: hueco morado al ras de la piedra y un reborde de roca que sale alrededor
      const lip = [[-64, 196], [-30, 188], [0, 186], [30, 188], [64, 196], [58, 150], [34, 122], [0, 108], [-34, 122], [-58, 150]];
      K.plate(P.face, lip.map(([x, y]) => [x, y, rof(y) + 3]), [0, 0, 1], 4, RO.mouth, {ink: 0});
      K.plate(P.face, lip.map(([x, y]) => [x * .55, 150 + (y - 150) * .55, rof(150 + (y - 150) * .55) + 6]), [0, 0, 1], 2, '#261038', {ink: 0});
      for (let i = 0; i < lip.length; i++) { const a = lip[i], b = lip[(i + 1) % lip.length], out = p => [p[0] * 1.08, 152 + (p[1] - 152) * 1.08, rof(p[1]) + 5, 9]; K.tube(a[1] < 170 ? P.jaw : P.face, [out(a), out(b)], f ? 5 : 4, RO.rock); }
      for (const [x, y, len] of [[-55, 198, 32], [-33, 190, 30], [-11, 188, 36], [13, 188, 36], [35, 190, 30], [55, 198, 32]]) K.cone(P.face, [x, y, rof(y) + 12], [x * .98, y - len, rof(y - len) + 14], 12, RO.tooth, 4);
      for (const [x, y, len] of [[-48, 136, 30], [-26, 118, 32], [0, 110, 28], [26, 118, 32], [48, 136, 30]]) K.cone(P.jaw, [x, y, rof(y) + 12], [x * .98, y + len, rof(y + len) + 14], 12, RO.tooth, 4);
      chains.forEach((C, i) => {
        const m = SIDE[i % 2], N = C.n;
        K.tube(C.of, C.px.map((p, j) => [...p, j === N ? 1 : mix(17, 6, j / N)]), f ? 6 : 4, RO.tent, {paint: (p, j) => j >= N - 1 ? RO.vein : j % 2 ? RO.tent : '#52527c'});
        K.cone(P.top, [m * 55, C.px[0][1], C.px[0][2] + 10], C.px[0], 24, RO.dark, 5, .8);
      });
    },
    pose({g, t, go, creep, perch, rot, move, grow, dead}, P) {
      const open = 1 - perch, over = g.topple || 0;
      move(P.base, 0, go * 8 * abs(sin(creep)), g.z || 0); rot(P.base, over * 1.45, 0, go * .04 * sin(creep) + (g.shake || 0) * .5);
      rot(P.top, (g.lean || 0) + .02 * sin(t * .8) * open * (1 - dead), 0, (g.shake || 0) + .015 * sin(t * .6) * open * (1 - dead));
      rot(P.jaw, open * ((g.jaw || 0) + .05 * sin(t * 1.5) * (1 - dead)));
      // escondido no se le ve la cara: se mete en la piedra
      grow(P.face, max(.02, open)); move(P.face, 0, 0, -30 * perch);
      move(P.lids, 0, -14 * max(dead, sin(t * .7) > .985 ? 1 : 0), 0);
    }
  };
  const ROPER_ACTS = {
    atacar: {T: 1.6, hit: .55, at: u => { const back = ease(0, .32, u) * (1 - ease(.40, .55, u)), hit = ease(.40, .55, u) * (1 - ease(.70, 1, u)); return {raise: back, lash: hit, lean: -.15 * back + .22 * hit, jaw: .35 * ease(.4, .55, u) * (1 - ease(.75, 1, u))}; }},
    golpe: {T: .75, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {lean: -.18 * k, shake: .08 * sin(t * 26) * (1 - u), raise: .35 * k, jaw: .35 * k}; }},
    caer: {T: 2.4, hit: 0, stays: true, at: (u, t) => { const over = ease(.28, .8, u); return {topple: over, lean: -.18 * arc(u, 0, .35), shake: .10 * sin(t * 20) * arc(u, 0, .4), jaw: .45 * arc(u, 0, .6), limp: ease(.25, .75, u)}; }}
  };

  /* ================ Chuul (Grande): langosta erguida con dos tenazas enormes, cuatro patas y tentáculos en la cara. */
  const CH = {red: '#a8342f', red2: '#8c2a2c', cream: '#f0b87e', dark: '#261f3a', joint: '#3e3356', tent: '#74c6ae', eye: '#ffca14', pupil: '#3a1a04'};
  const CHUUL = {
    soft: true,
    k: .0041, gait: {stride: .85, duty: .65, lift: .18, far: .4},
    legs: [...SIDE.map((m, i) => ({phase: i * .5, pts: [[m * 62, 185, 35], [m * 125, 190, 90], [m * 135, 45, 122], [m * 134, 4, 132]]})), ...SIDE.map((m, i) => ({phase: .5 - i * .5, pts: [[m * 62, 180, -70], [m * 150, 220, -130], [m * 188, 45, -178], [m * 192, 4, -188]]}))],
    bones(bone) {
      const body = bone('cuerpo', [0, 250, -20]), head = bone('cabeza', [0, 330, 110], body), tail = bone('cola', [0, 300, -130], body), tents = [-2, -1, 0, 1, 2].map(i => bone('tentaculo_' + (i + 2), [i * 20, 306, 178], head));
      const claws = SIDE.map(m => { const t = m > 0 ? 'i' : 'd', a = bone('brazo_' + t, [m * 130, 288, 30], body), h = bone('pinza_' + t, [m * 245, 232, 110], a), fi = bone('dedo_' + t, [m * 290, 215, 200], h); return {m, a, h, f: fi}; });
      return {body, head, tail, tents, claws};
    },
    mesh(K, P, {legs}) {
      const f = K.fine, body = P.body;
      K.tube(body, [[0, 130, 20, 30, 30], [0, 200, 40, 82, 70], [0, 285, 30, 100, 80], [0, 330, -40, 90, 70]], f ? 9 : 6, CH.dark);
      K.tube(body, [[0, 235, -40, 55, 55], [0, 190, -95, 50, 48], [0, 140, -140, 30, 30]], f ? 8 : 5, CH.dark);
      K.tube(body, [[0, 355, 60, 80, 56], [0, 345, -40, 116, 76], [0, 288, -135, 104, 70], [0, 212, -195, 68, 56], [0, 132, -240, 40, 38], [0, 100, -262, 14, 16]], f ? 11 : 6, CH.red2);
      // caparazón: domo alto delante que baja en placas hasta la cola
      dome(K, body, [110, 88, 410, 345], [-40, 152, 448, 292], CH.red, CH.cream, '#6a2224', {sweep: 60, peak: 34, side: 22});
      dome(K, body, [10, 120, 428, 320], [-130, 144, 400, 258], CH.red2, CH.cream, '#6a2224', {sweep: 64, peak: 30, side: 24});
      dome(K, body, [-75, 118, 386, 285], [-200, 118, 336, 210], CH.red, CH.cream, '#6a2224', {sweep: 58, peak: 26, side: 20});
      dome(K, P.tail, [-140, 100, 338, 225], [-244, 88, 270, 152], CH.red2, CH.cream, '#6a2224', {sweep: 40, peak: 22, side: 18, lip: 14});
      dome(K, P.tail, [-200, 74, 272, 170], [-274, 60, 202, 100], CH.red, CH.cream, '#6a2224', {sweep: 32, peak: 20, side: 14, lip: 12});
      dome(K, P.tail, [-238, 48, 204, 112], [-292, 28, 128, 66], CH.red2, CH.cream, '#6a2224', {sweep: 24, peak: 24, lip: 10});
      for (const m of SIDE) { scute(K, body, m, -6, 158, 372, 246, 128, CH.red, CH.cream); scute(K, body, m, -122, 144, 326, 196, 112, CH.red2, CH.cream); }
      // capucha redonda que termina en pico sobre los ojos
      dome(K, P.head, [282, 8, 318, 308], [62, 112, 462, 352], CH.red, CH.cream, '#6a2224', {side: 30, lip: 14});
      K.tube(P.head, [[0, 319, 282, 5], [0, 362, 236, 10], [0, 408, 170, 12], [0, 462, 66, 5]], f ? 5 : 4, CH.cream, {ink: .6});
      for (const m of SIDE) {
        // hombreras
        K.rock(body, [m * 142, 352, 45], [68, 60, 66], CH.red, m + 4, .16);
        K.plate(body, [[m * 92, 396, 95], [m * 150, 418, 80], [m * 215, 372, 60], [m * 188, 345, 100], [m * 140, 388, 112]], [m * .4, .5, .75], 9, CH.cream, {ink: .6});
        // ojo rasgado, sin pupila
        K.disc(P.head, [m * 24, 322, 196], [m * .3, 0, 1], 22, 15, CH.dark, 2);
        K.plate(P.head, [[m * 7, 314, 206], [m * 40, 334, 200], [m * 38, 320, 203], [m * 22, 310, 206]], [m * .3, 0, 1], 4, CH.eye, {ink: .5});
      }
      K.tube(P.head, [[0, 330, 100, 45, 40], [0, 318, 165, 40, 36], [0, 306, 186, 26, 22]], f ? 8 : 5, CH.dark);
      // tentáculos de la boca: ondulan y enroscan la punta
      P.tents.forEach((id, j) => {
        const out = j - 2, x = out * 23, len = [108, 148, 126, 148, 108][j], c = out > 0 ? 1 : out < 0 ? -1 : 1;
        const line = [[x * .7, 314, 192], [x * 1.15 + c * 8, 314 - len * .3, 220], [x * 1.05 - c * 10, 314 - len * .6, 222], [x * 1.25 + c * 2, 314 - len * .9, 226], [x * 1.4 + c * 20, 314 - len, 228], [x * 1.4 + c * 32, 314 - len + 16, 230], [x * 1.4 + c * 22, 314 - len + 27, 232]];
        const pts = Array.from({length: f ? 13 : 7}, (_, i) => along(line, i / (f ? 12 : 6)));
        K.tube(id, pts.map((p, i) => [...p, mix(12, 3, i / (pts.length - 1))]), f ? 6 : 4, CH.tent, {ink: .7});
      });
      // brazos y tenazas
      for (const W of P.claws) {
        const m = W.m, mirror = p => [m * p[0], p[1], p[2]];
        K.tube(W.a, [[m * 128, 290, 30, 30], [m * 190, 272, 60, 28], [m * 240, 238, 100, 30]], f ? 8 : 5, CH.joint);
        K.tube(W.a, [[m * 220, 252, 85, 42], [m * 252, 232, 112, 48]], f ? 8 : 5, CH.red);
        // mano ancha y redondeada, y dos dedos curvos con dientes
        K.tube(W.h, [[m * 252, 232, 92, 30, 34], [m * 288, 212, 128, 50, 66], [m * 310, 188, 185, 42, 90], [m * 318, 176, 242, 36, 78], [m * 318, 172, 268, 24, 52]], f ? 9 : 6, CH.red, {paint: (p, i, a) => sin(a) > .75 && i > 0 && i < 4 ? CH.cream : CH.red});
        /* spine: [x, alto, z, ancho, grueso]; tooth: hacia dónde miran los dientes */
        const finger = (bone, spine, teeth, tooth, color) => {
          K.tube(bone, spine.map(([x, y, z, w, h]) => [m * x, y, z, w, h]), f ? 8 : 5, color, {paint: (p, i) => i >= spine.length - 2 ? CH.cream : color});
          for (const u of teeth) { const q = along(spine.map(v => [v[0], v[1], v[2]]), u), i = Math.round(u * (spine.length - 1)), h = spine[i][4], base = [m * (q[0] - tooth * 12), q[1] - tooth * h * .6, q[2]]; K.cone(bone, base, [m * (q[0] - tooth * 52), q[1] - tooth * (h + 18), q[2] + 10], 17, CH.cream, 4, .8); }
        };
        finger(W.h, [[322, 220, 220, 38, 48], [350, 214, 286, 30, 44], [366, 178, 340, 22, 36], [350, 124, 378, 16, 24], [312, 70, 392, 2, 2]], [.28, .46, .64], 1, CH.red);
        finger(W.f, [[282, 158, 190, 28, 40], [246, 104, 238, 22, 38], [226, 62, 296, 18, 30], [234, 40, 350, 12, 18], [262, 36, 400, 2, 2]], [.34, .52, .7], -1, CH.red2);
      }
      for (const L of legs) {
        const [a, b, c, d] = L.px, [i0, i1, i2] = L.ids, n = f ? 6 : 4;
        K.tube(i => i === 0 ? [body, i0, .5] : i0, [[...a, 20], [...lerp(a, b, .45), 30], [...b, 18]], n, CH.red);
        K.rock(i1, b, [24, 24, 24], CH.joint, i1, .08);
        K.tube(i1, [[...b, 18], [...lerp(b, c, .4), 27], [...c, 14]], n, CH.red2);
        K.tube(i2, [[...c, 15], [...d, 1]], n, CH.cream);
      }
    },
    pose({g, t, go, move, rot, dead}, P) {
      move(P.body, 0, 3 * sin(t * 1.6) * (1 - dead) + go * 6 * abs(sin(t * 7)) + (g.y || 0), g.z || 0);
      rot(P.body, g.pitch || 0, go * .05 * sin(t * 7), g.roll || 0);
      rot(P.head, (g.head || 0) + .03 * sin(t * 1.4) * (1 - dead) + .35 * dead, .08 * sin(t * .8) * (1 - dead));
      rot(P.tail, .05 * sin(t * 1.4) * (1 - dead) + (g.tail || 0));
      P.tents.forEach((id, k) => rot(id, .14 * sin(t * 3.4 + k * 1.3) * (1 - dead) - (g.reach || 0) * .9, .10 * sin(t * 2.3 + k) * (1 - dead), (k - 2) * (g.reach || 0) * .1));
      P.claws.forEach(W => { const m = W.m, up = g.claws || 0, idle = .04 * sin(t * 1.3 + m) * (1 - dead); rot(W.a, -up * .65 + idle - dead * .62, m * (-(g.sweep || 0) * .45 + dead * .35)); rot(W.h, -up * .25 + (g.chop || 0), -m * (g.sweep || 0) * .18); rot(W.f, -(g.open || 0) * .55 - .07 * max(0, sin(t + m * 2)) * (1 - dead), -m * (g.open || 0) * .25); });
    }
  };
  const CHUUL_ACTS = {
    atacar: {T: 1.4, hit: .55, at: u => { const up = ease(0, .32, u) * (1 - ease(.42, .55, u)), snap = ease(.42, .55, u) * (1 - ease(.70, 1, u)); return {claws: up, sweep: snap, chop: .14 * snap, open: .8 * ease(.08, .32, u) * (1 - ease(.52, .58, u)), reach: snap, z: -30 * up + 55 * snap, pitch: -.12 * up + .06 * snap}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -50 * k, y: -22 * k, pitch: -.12 * k, roll: .08 * sin(t * 26) * (1 - u), claws: .3 * k}; }},
    caer: {T: 2.0, hit: 0, stays: true, at: (u, t) => { const down = ease(.2, .7, u); return {y: -115 * down, limp: down, claws: .7 * arc(u, 0, .45), open: .4 * down, roll: .14 * down + .07 * sin(t * 22) * arc(u, 0, .35), pitch: .16 * down}; }}
  };

  /* ================ Farfullador (Mediano): un montón de carne cubierto de ojos y bocas, con un ojo enorme arriba. */
  const MO = {skin: '#b23254', light: '#c63e60', dark: '#8c2444', mouth: '#4c0c2a', tongue: '#e2627e', tooth: '#eee0b6', white: '#f1dc9a', iris: '#e08a12', pupil: '#4a1a40'};
  const MOB = [[0, 318], [30, 300], [75, 262], [150, 225], [230, 178], [300, 132], [345, 78], [365, 20]]; // [altura, radio]
  const mor = y => { let i = 0; while (i < MOB.length - 2 && y > MOB[i + 1][0]) i++; return mix(MOB[i][1], MOB[i + 1][1], clamp((y - MOB[i][0]) / (MOB[i + 1][0] - MOB[i][0]))); };
  const mBulge = (a, i) => i === 0 ? 1.03 + .09 * sin(a * 7) : 1 + .10 * sin(a * 5 + i * 2.2) + .06 * sin(a * 9 - i * 1.7);
  const MOUTHER = {
    k: .00267,
    bones(bone) { const base = bone('base', [0, 0, 0]), mid = bone('medio', [0, 150, 0], base), top = bone('copete', [60, 300, 0], mid), jaw = bone('quijada', [-55, 100, 200], mid); return {base, mid, top, jaw}; },
    mesh(K, P) {
      const f = K.fine, n = f ? 18 : 10, rows = f ? MOB : MOB.filter((_, i) => i !== 1 && i !== 6);
      const weigh = y => y < 40 ? P.base : y < 150 ? [P.base, P.mid, (y - 40) / 110] : y < 300 ? P.mid : [P.mid, P.top, .6];
      const rings = rows.map(([y, r], i) => Array.from({length: n}, (_, j) => { const a = (j + (i % 2) * .5) / n * TAU, s = mBulge(a, MOB.findIndex(q => q[0] === y)), h = hash(i * 11 + j); return K.vert([sin(a) * r * s, y + (i ? 22 * (h - .5) : 0), cos(a) * r * s * .93], h > .75 ? MO.light : h < .16 ? MO.dark : MO.skin, weigh(y)); }));
      for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < n; j++) { const q = (j + 1) % n; K.tri(rings[i][j], rings[i][q], rings[i + 1][q]); K.tri(rings[i][j], rings[i + 1][q], rings[i + 1][j]); }
      const cap = K.vert([0, 380, 0], MO.skin, P.top); for (let j = 0; j < n; j++) K.tri(cap, rings[rings.length - 1][j], rings[rings.length - 1][(j + 1) % n]);
      // bultos: dan el contorno irregular
      [[-150, 215, 60, 70], [140, 195, 85, 72], [-55, 305, 40, 72], [-70, 130, -170, 80], [90, 245, -100, 75], [-205, 95, -60, 78], [215, 90, -50, 74], [30, 120, -205, 78]].forEach(([x, y, z, r], i) => { if (f || i < 3) K.rock(weigh(y), [x, y, z], [r, r * .78, r], i % 2 ? MO.skin : MO.light, i + 3, .16); });
      // el charco de la base, en lóbulos
      for (let i = 0; i < (f ? 11 : 6); i++) { const a = i / (f ? 11 : 6) * TAU + .3; K.rock(P.base, [sin(a) * 285, 14, cos(a) * 262], [68, 22, 62], i % 2 ? MO.skin : MO.light, i + 50, .2); }
      // el copete con el ojo grande
      K.rock(P.top, [95, 362, 10], [98, 90, 92], MO.skin, 21, .12);
      // punto y normal sobre el montón, dado [x, altura] visto desde un ángulo
      const onto = (yaw, x, y, lift = 0) => { const r = mor(y) * 1.03 + lift, a = Math.asin(clamp(x / r, -.97, .97)), d = sqrt(max(0, r * r - x * x)); const p = [x * cos(yaw) + d * sin(yaw), y, -x * sin(yaw) + d * cos(yaw) * .95], N = unit([p[0], r * .42, p[2]]); return {p, N, a}; };
      const eyeAt = (bone, p, N, r) => { if (f) K.disc(bone, add(p, N, -4), N, r * 1.3, r * 1.18, MO.light, 5); K.eye(bone, add(p, N, 3), N, r, MO.white, MO.iris, MO.pupil, {ry: r * .9, round: true}); };
      K.disc(P.top, [103, 372, 98], [.08, .05, 1], 66, 62, MO.light, 8); K.eye(P.top, [105, 372, 103], [.08, .05, 1], 52, MO.white, MO.iris, MO.pupil, {ry: 50, round: true});
      const mouthAt = (bone, jaw, p, N, w, h, tongue) => {
        const X = unit(cross([0, 1, 0], N)), Y = cross(N, X), q = (a, b, o = 0) => add(add(add(p, X, a * w), Y, b * h), N, o);
        const rim = [q(-1, .25, 4), q(-.55, .9, 8), q(.55, .9, 8), q(1, .25, 4), q(.65, -.8, 8), q(-.65, -.8, 8)];
        K.plate(bone, rim, N, 4, MO.mouth, {ink: 0, bulge: -3});
        for (let i = 0; i < rim.length; i++) { const a = rim[i], b = rim[(i + 1) % rim.length], low = i >= 3 && i <= 5; K.tube(low && jaw !== undefined ? jaw : bone, [[...a, h * .17], [...b, h * .17]], f ? 5 : 3, MO.light, {ink: .4}); }
        for (const a of f ? [-.55, -.18, .18, .55] : [-.35, .35]) K.cone(bone, q(a, .82, 12), q(a * .95, .82 - (abs(a) > .4 ? .65 : .45), 14), w * .13, MO.tooth, 4, .4);
        for (const a of f ? [-.4, .05, .45] : [0]) K.cone(jaw !== undefined ? jaw : bone, q(a, -.74, 12), q(a, -.25, 15), w * .12, MO.tooth, 4, .4);
        if (tongue) K.tube(jaw !== undefined ? jaw : bone, [[...q(0, -.35, 6), w * .4, h * .2], [...q(.05, -.8, h * .45), w * .42, h * .2], [...q(.08, -1.18, h * .55), w * .28, h * .14]], f ? 7 : 4, MO.tongue, {ink: .8});
      };
      const mouth = (yaw, x, y, w, h, tongue, jaw) => { const o = onto(yaw, x, y, 0); mouthAt(weigh(y), jaw, o.p, unit([o.p[0], 60, o.p[2]]), w, h, tongue); };
      const eye = (yaw, x, y, r) => { const o = onto(yaw, x, y, 10); eyeAt(weigh(y), o.p, o.N, r * 1.14); };
      // frente (como en la lámina)
      mouth(0, -52, 100, 108, 56, true, P.jaw); mouth(0, 92, 200, 55, 46, true); mouth(0, -62, 296, 46, 36, true);
      mouth(0, -172, 232, 30, 36); mouth(0, -235, 88, 34, 30); mouth(0, 200, 95, 36, 40);
      for (const [x, y, r] of [[-118, 170, 32], [-8, 232, 31], [-108, 350, 26], [-205, 178, 22], [150, 248, 21], [122, 70, 20], [-242, 26, 17], [250, 28, 16]]) eye(0, x, y, r);
      // costados y espalda
      for (const [yaw, x, y, w, h, tongue] of [[PI, -60, 130, 62, 48, true], [PI, 95, 260, 34, 34], [PI, 130, 90, 40, 34], [PI, -170, 60, 36, 28], [PI / 2, 40, 210, 40, 36, true], [-PI / 2, -30, 200, 38, 34], [PI / 2, -110, 70, 32, 26]]) mouth(yaw, x, y, w, h, tongue);
      for (const [yaw, x, y, r] of [[PI, 10, 215, 34], [PI, -110, 300, 25], [PI, 160, 180, 20], [PI, 20, 45, 20], [PI / 2, -50, 110, 30], [PI / 2, 130, 150, 18], [-PI / 2, 40, 110, 28], [-PI / 2, -100, 250, 22]]) if (f || r > 22) eye(yaw, x, y, r);
    },
    pose({g, t, go, move, rot, grow, dead}, P) {
      const b = sin(t * 2.1), w = sin(t * 1.3), live = 1 - dead, sag = g.sag || 0;
      grow(P.base, 1 + .015 * b * live + .10 * sag, 1 - .70 * sag - (g.squash || 0), 1 + .015 * b * live + .10 * sag);
      move(P.mid, 14 * w * live, 0, (g.z || 0) + go * 16 * sin(t * 5)); rot(P.mid, (g.pitch || 0) + go * .06 * sin(t * 5), 0, .025 * w * live + (g.roll || 0)); grow(P.mid, 1 - .018 * b * live, 1 + .03 * b * live + (g.rear || 0), 1 - .018 * b * live);
      rot(P.top, .06 * sin(t * 1.7) * live, .12 * sin(t * .9) * live, .09 * sin(t * 1.1) * live + (g.roll || 0));
      rot(P.jaw, (g.jaw || 0) + .10 * max(0, sin(t * 3)) * live);
    }
  };
  const MOUTHER_ACTS = {
    atacar: {T: 1.3, hit: .55, at: u => { const back = ease(0, .35, u) * (1 - ease(.42, .55, u)), hit = ease(.42, .55, u) * (1 - ease(.70, 1, u)); return {z: -40 * back + 140 * hit, pitch: -.20 * back + .35 * hit, rear: .18 * back - .10 * hit, jaw: .55 * back + .15 * hit}; }},
    golpe: {T: .65, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -50 * k, squash: .14 * k, roll: .09 * sin(t * 28) * (1 - u), jaw: .4 * k}; }},
    caer: {T: 1.9, hit: 0, stays: true, at: (u, t) => { const down = ease(.15, .85, u); return {sag: down, limp: down, roll: .10 * sin(t * 20) * arc(u, 0, .4), jaw: .45 * down}; }}
  };

  /* ================ Manto oscuro (Pequeño): capuchón de roca, dos ojos y ocho tentáculos unidos por una membrana. */
  const DM = {rock: '#4b4f72', light: '#6a6e95', dark: '#35385a', face: '#23233c', web: '#7c5a9a', under: '#8a68a8', sucker: '#c7b0dc', eye: '#c9a8e8', pupil: '#3a2450'};
  const DMA = [0, .72, -.72, 1.65, -1.65, 2.5, -2.5, PI]; // hacia dónde va cada tentáculo
  const DARKMANTLE = {
    soft: true,
    k: .0021,
    bones(bone) { const body = bone('cuerpo', [0, 230, 0]), face = bone('cara', [0, 210, 60], body); return {body, face}; },
    chains: P => DMA.map((a, i) => {
      const front = i === 0, high = i === 3 || i === 4, ctrl = front ? [[38, 205], [60, 162], [82, 104], [94, 54], [88, 26], [68, 18], [52, 32], [54, 52], [70, 54]] : high ? [[55, 190], [104, 148], [160, 116], [206, 114], [232, 132], [230, 160], [208, 170], [192, 156], [202, 142]] : [[50, 190], [90, 146], [130, 88], [174, 52], [210, 46], [234, 66], [230, 94], [208, 102], [196, 86]];
      return {parent: P.body, n: 12, floor: 8, side: [cos(a), 0, -sin(a)], ctrl: ctrl.map(([r, y]) => polar(a, r, y)),
        pose(p, w, {g, t, dead, perch}) {
          const s = sin(a), c = cos(a), live = (1 - dead) * (1 - perch), q = w * w, wave = sin(t * 2.4 + i * 1.7 + w * 3) * live;
          p[0] += s * .025 * wave * w; p[2] += c * .025 * wave * w; p[1] += .05 * wave * w;
          const open = g.open || 0, close = g.close || 0;
          p[0] += s * .20 * open * w; p[2] += c * .20 * open * w; p[1] += .45 * open * q;
          p[0] = mix(p[0], s * .08, close * w); p[2] = mix(p[2], c * .08 + .55 * w, close * w); p[1] = mix(p[1], .30, close * q);
          // colgado: las puntas suben juntas a agarrarse al techo (el cuerpo va de cabeza)
          p[0] = mix(p[0], s * .20 * (1 - .4 * w), perch * w); p[2] = mix(p[2], c * .20 * (1 - .4 * w), perch * w); p[1] = mix(p[1], .40 - .36 * w, perch);
          if (dead) { p[0] = mix(p[0], s * (.12 + .5 * w), dead); p[2] = mix(p[2], c * (.12 + .5 * w), dead); p[1] = mix(p[1], .03, dead * w); }
          return p;
        }};
    }),
    mesh(K, P, {chains}) {
      const f = K.fine, n = f ? 10 : 7, prof = [[232, 82], [250, 122], [272, 124], [312, 90], [356, 68], [405, 40], [478, 3]];
      const rings = prof.map(([y, r], i) => Array.from({length: n}, (_, j) => { const a = (j + (i % 2) * .5) / n * TAU, s = i === prof.length - 1 ? 1 : 1 + (hash(i * 13 + j) - .5) * .36, h = hash(i * 5 + j * 7); return K.vert([sin(a) * r * s + (i === prof.length - 1 ? 4 : 0), y + (i < prof.length - 1 ? (h - .5) * 26 : 0), cos(a) * r * s * .9], h > .66 ? DM.light : h < .2 ? DM.dark : DM.rock, P.body); }));
      for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < n; j++) { const q = (j + 1) % n; K.tri(rings[i][j], rings[i][q], rings[i + 1][q]); K.tri(rings[i][j], rings[i + 1][q], rings[i + 1][j]); }
      (f ? [[-72, 300, 50], [80, 292, 40], [0, 345, 62], [-46, 362, -40], [55, 352, -46], [0, 288, -92], [-98, 268, -20], [100, 265, -30]] : [[0, 345, 60]]).forEach(([x, y, z], i) => K.rock(P.body, [x, y, z], [32, 38, 32], i % 2 ? DM.rock : DM.light, i + 31, .3));
      K.tube(P.body, [[0, 185, 0, 56, 56], [0, 215, 0, 84, 78], [0, 248, 0, 96, 90]].map(([x, y, z, w]) => [x, y, z, w, w * .9]), f ? 10 : 6, DM.face);
      // ojos rasgados de un solo color, hundidos bajo el ceño de roca
      for (const m of SIDE) K.plate(P.face, [[m * 14, 206, 92], [m * 64, 234, 82], [m * 60, 213, 85], [m * 36, 200, 92]], [m * .25, 0, 1], 4, DM.eye, {ink: .4});
      K.plate(P.face, [[-96, 258, 72], [-66, 244, 88], [0, 212, 100], [66, 244, 88], [96, 258, 72], [55, 274, 84], [0, 262, 94], [-55, 274, 84]], [0, -.15, 1], 14, DM.rock, {edge: DM.dark, bulge: 5});
      chains.forEach((C, i) => {
        const N = C.n;
        K.tube(C.of, C.px.map((p, j) => [...p, j === N ? 3 : mix(26, 9, j / N)]), f ? 7 : 4, DM.rock, {paint: (p, j, w) => DM.rock});
        if (f) for (let j = 4; j < 10; j++) { const p = C.px[j], a = DMA[i]; K.disc(C.ids[j], add(p, [-sin(a) * 10, -mix(26, 9, j / N) - 1, -cos(a) * 10]), [0, -1, 0], 9, 9, DM.sucker, 1, 6, 0); }
      });
      // la membrana entre tentáculos vecinos, con el borde festoneado
      const ring = [0, 1, 3, 5, 7, 6, 4, 2];
      for (let r = 0; r < ring.length; r++) {
        const A = chains[ring[r]], Bc = chains[ring[(r + 1) % ring.length]], strip = [];
        for (let j = 0; j <= 6; j++) { const u = j / 6, h = Math.round(j * 1.35), a = add(A.px[h], [0, -4, 0]), b = add(Bc.px[h], [0, -4, 0]); let mid = lerp(a, b, .5); mid = [mid[0] * (1 - .16 * u * u), mid[1] + 34 * u * u * u, mid[2] * (1 - .16 * u * u)]; strip.push([K.vert(a, DM.web, A.of(h), 0), K.vert(mid, DM.under, h ? [A.ids[h - 1], Bc.ids[h - 1], .5] : P.body, 0), K.vert(b, DM.web, Bc.of(h), 0)]); }
        const a0 = DMA[ring[r]], a1 = DMA[ring[(r + 1) % ring.length]], o = unit([sin(a0) + sin(a1), .5, cos(a0) + cos(a1)]);
        for (let j = 0; j < 6; j++) for (const h of [0, 1]) K.quad(strip[j][h], strip[j][h + 1], strip[j + 1][h], strip[j + 1][h + 1], o);
        const inner = strip.map((row, j) => [0, 1, 2].map(h => { const C = h === 0 ? A : Bc, n = Math.round(j * 1.35), q = h === 1 ? add(lerp(A.px[n], Bc.px[n], .5), [0, 30 * (j / 6) ** 3 - 10, 0]) : add(h ? Bc.px[n] : A.px[n], [0, -10, 0]); return K.vert(add(q, o, -5), DM.under, h === 1 ? P.body : C.of(n), 0); }));
        for (let j = 0; j < 6; j++) for (const h of [0, 1]) K.quad(inner[j][h], inner[j][h + 1], inner[j + 1][h], inner[j + 1][h + 1], [-o[0], -o[1], -o[2]]);
      }
    },
    pose(ctx, P) {
      const {g, t, go, perch, rot, move, grow, dead} = ctx, fly = (1 - perch) * (1 - dead), top = 472 * .0021;
      const hang = ctx.s.techo ? ctx.s.techo - 1.03 : 1.6;
      ctx.lift = mix(mix(1.0 + .07 * sin(t * 2.4) * fly + (g.y || 0), hang, perch), -.34, dead);
      // colgado se voltea: la punta de roca hacia abajo, como estalactita
      move(P.body, 0, 0, g.z || 0); rot(P.body, (g.pitch || 0) + go * .18 * fly + PI * perch, sin(t * .5) * .08 * fly, g.roll || 0);
      grow(P.body, 1 + .03 * sin(t * 4.8) * fly + (g.puff || 0), 1 - (g.puff || 0), 1 + .03 * sin(t * 4.8) * fly + (g.puff || 0));
      grow(P.face, max(.02, 1 - perch)); move(P.face, 0, 0, -50 * perch);
    }
  };
  const MANTLE_ACTS = {
    atacar: {T: 1.4, hit: .56, at: u => { const back = ease(0, .3, u) * (1 - ease(.40, .55, u)), grab = ease(.40, .56, u) * (1 - ease(.72, 1, u)); return {open: back, close: grab, y: .35 * back - .15 * grab, z: -70 * back + 260 * grab, pitch: -.2 * back + .4 * grab}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -120 * k, pitch: -.35 * k, roll: .2 * sin(t * 26) * (1 - u), puff: .12 * k, y: -.12 * k}; }},
    caer: {T: 1.6, hit: 0, stays: true, at: (u, t) => { const drop = ease(.12, .6, u); return {limp: drop, roll: .25 * sin(t * 18) * arc(u, 0, .4) + .45 * drop, puff: .15 * ease(.55, .9, u)}; }}
  };

  /* ================ Grick (Mediano): serpiente de escamas con pico y cuatro tentáculos con garfio. */
  const GR = {back: '#42425a', back2: '#4e4e68', dark: '#30303f', belly: '#d2a26a', belly2: '#bd8c58', red: '#ac482e', beak: '#ecdbb2', mouth: '#5a1c18'};
  // del rabo a la cabeza: [y, z, grosor]
  const GRS = [[112, -244, 3], [96, -296, 11], [44, -272, 22], [42, -188, 38], [48, -82, 50], [58, 24, 64], [112, 66, 62], [196, 14, 52], [276, -40, 50], [336, -6, 50], [350, 74, 44], [340, 140, 40]];
  const GRICK = {
    soft: true,
    k: .00284, beat: 5,
    bones(bone) {
      const root = bone('base', [0, 0, 0]), segs = GRS.map(([y, z], i) => bone('tramo_' + i, [0, y, z], root)), head = bone('cabeza', [0, 340, 130], root), jaws = [bone('pico_arriba', [0, 345, 178], head), bone('pico_abajo', [0, 322, 172], head)];
      return {root, segs, head, jaws};
    },
    chains: P => SIDE.flatMap(m => [
      {line: [[32, 358, 130], [82, 398, 158], [135, 440, 205], [182, 452, 248], [212, 440, 268]], up: 1},
      {line: [[34, 318, 132], [84, 292, 165], [142, 262, 195], [190, 232, 222], [216, 218, 232]], up: -1}].map(({line, up}, j) => ({
        parent: P.head, n: 7, floor: 12, side: [0, 0, 1], ctrl: line.map(p => [m * p[0], p[1], p[2]]),
        pose(p, w, {g, t, dead}) {
          const live = 1 - dead, q = w * w, i = (m > 0 ? 0 : 2) + j;
          p[0] += m * .04 * sin(t * 1.6 + i + w * 3) * w * live; p[1] += .05 * sin(t * 2.2 + i * 2 + w * 4) * w * live;
          const raise = g.raise || 0, lash = g.lash || 0;
          p[1] += raise * up * .18 * w; p[2] -= raise * .35 * q;
          p[0] = mix(p[0], m * .10, lash * w); p[1] = mix(p[1], .96 + up * .06, lash * w); p[2] = mix(p[2], .45 + .9 * w, lash);
          if (dead) { p[0] = mix(p[0], m * (.08 + .5 * w), dead * w); p[1] = mix(p[1], .06, dead * w); p[2] = mix(p[2], .55 + .25 * w * up, dead * w); }
          return p;
        }}))),
    mesh(K, P, {chains}) {
      const f = K.fine, n = f ? 12 : 7, last = GRS.length - 1, count = f ? last * 3 : last * 2 - 4;
      const line = GRS.map(([y, z, r]) => [y, z, r]), fat = r => r > 20 ? r * 1.04 : r, path = Array.from({length: count + 1}, (_, i) => { const u = i / count, [y, z, r] = along(line, u); return [max(y, fat(r) * .99), z, fat(r), u]; });
      const weigh = i => { const u = path[i][3] * last, a = min(last - 1, Math.floor(u)); return [P.segs[a], P.segs[a + 1], u - a]; };
      // el lado de la panza es el que queda hacia delante del cuello y hacia abajo de la cola
      K.tube(weigh, path.map(([y, z, r]) => [0, y, z, r, r]), n, GR.back, {paint: (p, i) => { const [y, z, r] = path[i], a = path[max(0, i - 1)], b = path[min(count, i + 1)], d = [b[0] - a[0], b[1] - a[1]], L = hypot(...d) || 1, side = (p[1] - y) * (-d[1] / L) + (p[2] - z) * (d[0] / L), band = Math.floor(i / (f ? 2 : 1)) % 2; return y > 45 && side > r * .38 ? band ? GR.belly : GR.belly2 : band ? GR.back : GR.dark; }});
      // placas encimadas: en el lomo con la punta hacia la cabeza y en la panza hacia la cola
      const spot = u => { const [y, z, r] = along(line, u), a = along(line, max(0, u - .02)), b = along(line, min(1, u + .02)), d = [b[0] - a[0], b[1] - a[1]], L = hypot(...d) || 1, rr = fat(r); return {y: max(y, rr * .99), z, r: rr, fy: -d[1] / L, fz: d[0] / L}; };
      const bones = u => { const v = clamp(u) * last, a = min(last - 1, Math.floor(v)); return [P.segs[a], P.segs[a + 1], v - a]; };
      const around = (u, th, side, lift) => { const q = spot(clamp(u)), c = cos(th) * side, s = sin(th); return [s * q.r * lift, max(2, q.y + q.fy * c * q.r * lift), q.z + q.fz * c * q.r * lift]; };
      const scales = (from, to, step, side, spread, colors, rim, lift, apex) => {
        const n = 5; // al curvarse quedan nueve puntos
        for (let k = 0, u = from; u < to; u += step, k++) {
          const row = (du, l, tip) => Array.from({length: n}, (_, i) => { const a = (i / (n - 1) - .5) * 2, v = u + du + tip * (1 - abs(a)) * step; return around(v, a * spread, side, l); });
          const low = row(0, lift, apex), high = row(step * 1.35, 1.02, apex * .5), hem = row(step * .1, .96, apex), out = i => { const q = spot(clamp(u + step * .5)), a = ((i + .5) / (n - 1) - .5) * 2 * spread; return [sin(a), q.fy * cos(a) * side, q.fz * cos(a) * side]; };
          K.band(() => bones(u), low, high, colors[k % 2], out); K.band(() => bones(u), hem, low, rim, out);
        }
      };
      scales(.07, .90, f ? .064 : .10, -1, 1.8, [GR.back2, GR.back], '#262636', 1.22, .95);
      scales(.30, .90, f ? .056 : .095, 1, 1.05, [GR.belly, GR.belly2], '#5a3818', 1.13, -.9);
      // cabeza y pico de ave
      K.tube(P.head, [[0, 340, 108, 44, 44], [0, 345, 150, 50, 46], [0, 343, 180, 36, 34]], n, GR.back, {paint: p => p[1] < 320 ? GR.mouth : GR.back});
      for (const m of SIDE) { K.plate(P.head, [[m * 10, 385, 165], [m * 50, 378, 130], [m * 62, 355, 120], [m * 40, 362, 178]], [m * .6, .8, 0], 7, GR.back2); K.eye(P.head, [m * 44, 360, 172], [m * .7, .15, .7], 10, '#e8a820', null, '#2a1004', {ry: 7, slit: .2}); }
      K.tube(P.jaws[0], [[0, 355, 172, 34, 24], [0, 360, 206, 24, 24], [0, 343, 232, 12, 18], [0, 306, 240, 1, 1]], f ? 7 : 4, GR.beak);
      K.tube(P.jaws[1], [[0, 316, 168, 30, 12], [0, 296, 192, 18, 10], [0, 290, 214, 8, 7], [0, 304, 226, 1, 1]], f ? 6 : 4, GR.beak);
      K.tube(P.head, [[0, 325, 160, 30, 14], [0, 318, 200, 14, 6]], f ? 7 : 4, GR.mouth);
      chains.forEach((C, i) => {
        const m = i < 2 ? 1 : -1, j = i % 2, N = C.n, up = j ? -1 : 1;
        K.tube(C.of, C.px.map((p, k) => [...p, mix(25, 17, k / N)]), f ? 8 : 5, GR.dark, {paint: (p, k) => GR.dark});
        K.tube(C.of, C.px.map((p, k) => [p[0], p[1] - up * mix(9, 6, k / N), p[2] + 9, mix(18, 12, k / N)]), f ? 6 : 4, GR.red, {ink: .5, paint: (p, k) => k % 2 ? GR.red : '#963c28'});
        // garfio en media luna: arriba cae hacia abajo, abajo se curva hacia dentro
        const e = C.px[N], last = C.ids[N - 1], hook = j ? [[0, 0, 0], [28, -8, 10], [48, -34, 18], [48, -66, 22], [32, -92, 24], [6, -104, 24]] : [[0, 0, 0], [30, 8, 12], [56, -8, 20], [68, -42, 24], [58, -78, 26], [36, -100, 24]];
        K.tube(last, hook.map(([x, y, z], k) => [e[0] + m * x, e[1] + y, e[2] + z, [16, 15, 12, 8, 4, .6][k]]), f ? 7 : 4, GR.beak);
      });
    },
    pose({g, t, go, creep, rot, move, dead}, P) {
      const pts = GRS.map(([y, z], i) => {
        const up = ease(45, 300, y), tail = 1 - up, wave = sin(creep - i * .9) * 26 * go * tail + sin(t * .9 - i * .8) * 5 * (1 - dead);
        const rear = (g.rear || 0) * up * up, strike = (g.strike || 0) * up * up, k = i / (GRS.length - 1);
        return [wave * (1 - dead) + dead * 110 * sin(k * PI * 1.5), mix(y + rear * 70 - strike * 120, GRS[i][2], dead), z - rear * 60 + strike * 190];
      });
      P.segs.forEach((b, i) => move(b, pts[i][0], pts[i][1] - GRS[i][0], pts[i][2] - GRS[i][1]));
      // cada tramo gira lo que cambió la dirección de su pedazo de espinazo
      P.segs.forEach((b, i) => { const a = max(0, i - 1), c = min(GRS.length - 1, i + 1), now = atan2(pts[c][1] - pts[a][1], pts[c][2] - pts[a][2]), was = atan2(GRS[c][0] - GRS[a][0], GRS[c][1] - GRS[a][1]); rot(b, -(atan2(sin(now - was), cos(now - was))) * (i ? 1 : .3), 0, 0); });
      const end = pts[GRS.length - 1];
      move(P.head, end[0], end[1] - 340 + 4 * sin(t * 1.4) * (1 - dead), end[2] - 140 + (g.z || 0));
      rot(P.head, (g.pitch || 0) + .04 * sin(t * 1.4) * (1 - dead), (g.turn || 0) + .12 * sin(t * .6) * (1 - dead), dead * 1.35);
      P.jaws.forEach((j, i) => rot(j, (i ? 1 : -1) * ((g.jaw || 0) + .07 * max(0, sin(t * 1.7)) * (1 - dead) + .2 * dead)));
    }
  };
  const GRICK_ACTS = {
    atacar: {T: 1.4, hit: .55, at: u => { const back = ease(0, .32, u) * (1 - ease(.42, .55, u)), hit = ease(.42, .55, u) * (1 - ease(.70, 1, u)); return {rear: back - .2 * hit, strike: hit, raise: back, lash: hit, jaw: .5 * ease(.2, .42, u) * (1 - ease(.54, .62, u)), pitch: -.2 * back + .2 * hit}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {rear: .7 * k, strike: -.25 * k, raise: .6 * k, pitch: -.45 * k, turn: .35 * sin(t * 24) * (1 - u), jaw: .45 * k}; }},
    caer: {T: 2.0, hit: 0, stays: true, at: (u, t) => { const down = ease(.2, .75, u); return {limp: down, rear: .6 * arc(u, 0, .35), turn: .5 * sin(t * 18) * arc(u, 0, .4), jaw: .5 * down}; }}
  };

  /* ================ Capa acechante (Grande): manta de alas en punta, forro carmesí, colmillos y cola de látigo. */
  const CL = {skin: '#372150', light: '#47296a', dark: '#281838', wing: '#7e1836', wing2: '#5c1030', gem: '#c21f46', tooth: '#eee2c0', eye: '#ff2434', pupil: '#5a0410'};
  // borde de arriba, línea donde empieza el forro y borde festoneado de un ala: [x, y, z]
  const CTOP = [[0, 372, 150], [36, 328, 130], [140, 298, 20], [250, 286, -120], [365, 288, -320]];
  const CMID = [[0, 130, 165], [40, 182, 130], [105, 216, 60], [200, 228, -70], [365, 288, -320]];
  const CLOW = [[0, 0, 150], [22, 66, 130], [54, 92, 100], [92, 68, 55], [112, 118, 35], [150, 138, 0], [184, 132, -45], [214, 104, -90], [228, 162, -110], [258, 186, -145], [292, 166, -185], [308, 228, -215], [336, 260, -260], [365, 288, -320]];
  // el festón en curvas: se redondea cada onda por separado, así las puntas quedan en punta
  const CSCALLOP = [0, 3, 7, 10].flatMap((from, i) => round(CLOW.slice(from, [3, 7, 10, 13][i] + 1)).slice(i ? 1 : 0));
  const CLOAK = {
    soft: true,
    k: .0045, beat: 4,
    bones(bone) {
      const body = bone('cuerpo', [0, 210, 60]), head = bone('cabeza', [0, 280, 150], body), face = bone('cara', [0, 265, 175], head), jaw = bone('mandibula', [0, 240, 185], face);
      const wings = SIDE.map(m => { const t = m > 0 ? 'i' : 'd', a = bone('ala_' + t + '1', [m * 60, 250, 90], body), b = bone('ala_' + t + '2', [m * 150, 250, 0], a), c = bone('ala_' + t + '3', [m * 240, 260, -110], b); return {m, a, b, c}; });
      return {body, head, face, jaw, wings, tail: bone('rabo', [0, 30, 140])};
    },
    chains: P => [{parent: P.tail, n: 9, floor: 5, side: [1, 0, 0], heavy: .6, ctrl: [[0, 30, 140], [12, -40, 85], [55, -72, -10], [125, -55, -90], [185, -32, -165], [245, -55, -225], [268, -92, -250]],
      pose(p, w, {g, t, dead, perch}) {
        const live = (1 - dead) * (1 - perch);
        p[0] += .09 * sin(t * 2.2 - w * 4) * w * live; p[1] += .06 * sin(t * 1.8 - w * 5) * w * live;
        const whip = g.whip || 0; p[0] = mix(p[0], .55 * sin(w * PI), whip * w); p[1] = mix(p[1], .9 + .9 * sin(w * PI * .8), whip * w); p[2] = mix(p[2], -.4 + 1.9 * w * w, whip * w);
        const flat = max(perch, dead); if (flat) { p[0] = mix(p[0], .5 * sin(w * 3), flat * w); p[1] = mix(p[1], .135 - .20 * min(1, w * 3), flat); p[2] = mix(p[2], .63 + 1.1 * w, flat); }
        return p;
      }}],
    mesh(K, P, {chains}) {
      const f = K.fine;
      for (const W of P.wings) {
        const m = W.m, bone = x => { const a = abs(x); return a < 30 ? P.body : a < 110 ? [P.body, W.a, clamp((a - 30) / 80)] : a < 200 ? [W.a, W.b, clamp((a - 110) / 90)] : [W.b, W.c, clamp((a - 200) / 90)]; };
        const N = f ? 9 : 6, line = (list, u) => { const i = min(list.length - 2, Math.floor(u * (list.length - 1))); return lerp(list[i], list[i + 1], u * (list.length - 1) - i); };
        const sheet = (A, Bl, colA, colB, dz, n) => {
          const rows = []; for (let i = 0; i <= n; i++) { const u = i / n, a = line(A, u), b = line(Bl, u); rows.push([a, lerp(a, b, .5), b]); }
          const ids = rows.map((r, i) => r.map((p, j) => { const q = [m * p[0], p[1], p[2] + dz + (j === 1 ? (i % 2 ? 16 : -6) : 0)]; return K.vert(q, j === 1 ? colB : colA, bone(q[0]), .8); }));
          const back = rows.map((r, i) => r.map((p, j) => { const q = [m * p[0], p[1], p[2] + dz - 12 + (j === 1 ? (i % 2 ? 10 : -6) : 0)]; return K.vert(q, colA === CL.wing2 ? (j === 1 ? colB : colA) : i % 2 ? CL.skin : '#321c49', bone(q[0]), .8); }));
          for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) for (const [g, z] of [[ids, 1], [back, -1]]) K.quad(g[i][j], g[i][j + 1], g[i + 1][j], g[i + 1][j + 1], [0, .15 * z, z]);
        };
        sheet(CTOP, CMID, CL.skin, CL.light, 0, N); sheet(CMID, f ? CSCALLOP : CLOW, CL.wing2, CL.wing, -8, f ? CSCALLOP.length - 1 : 7);
        // nervios del ala
        if (f) for (const [a, b] of [[[34, 300, 152], [130, 205, 55]], [[40, 320, 140], [255, 262, -130]], [[22, 270, 172], [45, 100, 140]]]) { const p = [m * a[0], a[1], a[2]], q = [m * b[0], b[1], b[2]], mid = lerp(p, q, .5); K.tube(i => [bone(p[0]), bone(mid[0]), bone(q[0])][i], [[...p, 7], [...add(mid, [0, 0, 12]), 9], [...q, 1]], 4, CL.light, {ink: .4}); }
        K.plate(bone(m * 228), [[m * 228, 268, -50], [m * 210, 254, -40], [m * 196, 268, -22], [m * 214, 282, -34]], [m * .35, .2, .9], 10, CL.gem);
      }
      K.tube(P.body, [[0, 20, 140, 8, 8], [0, 120, 150, 30, 26], [0, 220, 150, 44, 34], [0, 300, 140, 46, 36], [0, 372, 145, 2, 2]], f ? 8 : 5, CL.skin, {paint: (p, i) => i % 2 ? CL.skin : CL.dark});
      K.plate(P.body, [[0, 165, 188], [-14, 140, 182], [0, 108, 178], [14, 140, 182]], [0, 0, 1], 8, CL.gem);
      // cara: ojos rasgados, colmillos largos
      K.tube(P.head, [[0, 280, 150, 44, 36], [0, 268, 182, 40, 34], [0, 245, 196, 22, 16]], f ? 8 : 5, CL.dark);
      for (const m of SIDE) { K.plate(P.face, [[m * 8, 262, 222], [m * 40, 290, 206], [m * 30, 262, 214]], [m * .25, 0, 1], 4, CL.eye, {ink: .6}); K.tube(P.face, [[m * 30, 250, 200, 9], [m * 34, 222, 214, 8], [m * 22, 178, 216, 1]], f ? 6 : 4, CL.tooth, {ink: .6}); }
      for (const x of [-14, 0, 14]) K.cone(P.face, [x, 246, 212], [x, 224, 216], 7, CL.tooth, 4, .5);
      for (const x of [-9, 9]) K.cone(P.jaw, [x, 218, 206], [x, 236, 214], 6, CL.tooth, 4, .5);
      const C = chains[0]; K.tube(C.of, C.px.map((p, j) => [...p, j === C.n ? 1 : mix(14, 4, j / C.n)]), f ? 6 : 4, CL.skin);
    },
    pose(ctx, P) {
      const {g, t, go, perch, rot, move, grow, dead, at, rest} = ctx, flat = max(perch, dead), fly = (1 - perch) * (1 - dead), beat = t * (2.4 + go * 1.6);
      ctx.lift = mix((.62 + .09 * sin(beat) + (g.y || 0)), -.73, flat);
      // posada o caída queda acostada y aplastada, como una tela tirada
      move(P.body, 0, 0, (g.z || 0) * fly); rot(P.body, ((g.pitch || 0) + go * .25) * fly - PI / 2 * flat, 0, (g.roll || 0) * (1 - perch)); grow(P.body, 1, 1, 1 - .9 * flat);
      // la raíz de la cola va donde haya quedado la punta de abajo del cuerpo
      at[P.tail].position.copy(rest[P.tail]).sub(rest[P.body]).multiply(at[P.body].scale).applyQuaternion(at[P.body].quaternion).add(at[P.body].position);
      rot(P.head, ((g.head || 0) - .05 * sin(beat)) * fly); rot(P.jaw, (g.jaw || 0) + fly * .10 * max(0, sin(t * 3)));
      grow(P.face, max(.02, 1 - perch)); move(P.face, 0, 0, -30 * perch);
      const wrap = (g.wrap || 0) * fly, flap = (1 - .8 * (g.wrap || 0)) * fly;
      for (const W of P.wings) { const m = W.m; rot(W.a, 0, -m * wrap * .55, m * .20 * sin(beat) * flap); rot(W.b, 0, -m * wrap * .70, m * .22 * sin(beat - .9) * flap); rot(W.c, 0, -m * wrap * .60, m * .24 * sin(beat - 1.7) * flap); }
    }
  };
  const CLOAK_ACTS = {
    atacar: {T: 1.6, hit: .55, at: u => { const back = ease(0, .3, u) * (1 - ease(.40, .55, u)), hit = ease(.40, .55, u) * (1 - ease(.74, 1, u)); return {y: .30 * back - .25 * hit, z: -60 * back + 170 * hit, pitch: -.35 * back + .25 * hit, wrap: hit, jaw: .6 * ease(.2, .45, u) * (1 - ease(.58, .68, u)), whip: ease(.46, .60, u) * (1 - ease(.74, 1, u))}; }},
    golpe: {T: .75, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -80 * k, y: -.20 * k, pitch: -.40 * k, roll: .22 * sin(t * 24) * (1 - u), wrap: .35 * k, jaw: .5 * k}; }},
    caer: {T: 1.9, hit: 0, stays: true, at: (u, t) => { const down = ease(.15, .65, u); return {limp: down, roll: .4 * sin(t * 12) * arc(u, 0, .55), wrap: .4 * arc(u, 0, .45), jaw: .5 * arc(u, 0, .5)}; }}
  };

  const reg = (kind, D, name, height, radius, speed, view, actions) => B.register(kind, {name, height, radius, speed, view, actions, make: o => make(D, o)});
  reg('otyugh', OTYUGH, 'Otyugh', 2.2, 1.5, 1.5, 8.4, OTYUGH_ACTS);
  reg('xorn', XORN, 'Xorn', 1.35, 1.0, 1.1, 5.8, XORN_ACTS);
  reg('rust-monster', RUST, 'Monstruo de óxido', 1.2, .8, 1.9, 5.6, RUST_ACTS);
  reg('roper', ROPER, 'Roper', 2.65, 1.4, .45, 9.6, ROPER_ACTS);
  reg('chuul', CHUUL, 'Chuul', 1.85, 1.5, 1.6, 8, CHUUL_ACTS);
  reg('gibbering-mouther', MOUTHER, 'Farfullador', 1.2, .9, .6, 5, MOUTHER_ACTS);
  // La segunda tanda vive en fh-mundo-bestias-laminas2.js; quien la pida desde aquí la carga sola.
  B.later('wolf', {name: 'Lobo', height: 1.2, radius: .8, speed: 2.4, view: 6}, [['laminas2', 'wolf']]);
  B.later('giant-bat', {name: 'Murciélago gigante', height: 1.4, radius: 1.4, speed: 3, view: 8}, [['laminas2', 'wolf']]);
  B.later('stirge', {name: 'Estirge', height: .62, radius: .55, speed: 2.5, view: 3.9}, [['laminas2', 'wolf']]);
  B.later('violet-fungus', {name: 'Hongo violeta', height: 1.56, radius: 1.1, speed: .25, view: 7}, [['laminas2', 'wolf']]);
  B.later('gray-ooze', {name: 'Cieno gris', height: .95, radius: .9, speed: .5, view: 5}, [['laminas2', 'wolf']]);
  B.later('giant-lizard', {name: 'Lagarto gigante', height: 1.05, radius: 1.5, speed: 1.5, view: 8}, [['laminas2', 'wolf']]);
  B.later('giant-frog', {name: 'Rana gigante', height: .88, radius: .75, speed: 1.4, view: 5.6}, [['laminas2', 'wolf']]);
  B.later('giant-wolf-spider', {name: 'Araña lobo gigante', height: .82, radius: .8, speed: 2.4, view: 5.2}, [['laminas2', 'wolf']]);
  B.later('giant-fire-beetle', {name: 'Escarabajo de fuego', height: .88, radius: .6, speed: 1.5, view: 4.4}, [['laminas2', 'wolf']]);
  B.later('giant-centipede', {name: 'Ciempiés gigante', height: .75, radius: .7, speed: 1.5, view: 4.8}, [['laminas2', 'wolf']]);
  reg('darkmantle', DARKMANTLE, 'Manto oscuro', 2.0, .6, 1.5, 4.4, MANTLE_ACTS);
  reg('grick', GRICK, 'Grick', 1.35, .9, 1.2, 5.4, GRICK_ACTS);
  reg('cloaker', CLOAK, 'Capa acechante', 2.3, 1.5, 2.4, 9, CLOAK_ACTS);
  return {kit, make, along, reg, limb, SIDE, add, lerp, unit, cross, hash};
});
