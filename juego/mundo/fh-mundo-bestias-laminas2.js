/* Lumen · segunda tanda de cuerpos calcados de sus láminas: lobo, murciélago gigante, estirge, hongo violeta, cieno gris,
 * lagarto gigante, rana gigante, araña lobo, escarabajo de fuego y ciempiés gigante. Las medidas van en píxeles de cada
 * lámina: [x desde el centro, altura sobre el piso, z hacia delante]; k los pasa a metros según el tamaño del SRD 5.1.
 * Usa el motor de fh-mundo-bestias-laminas.js, que se carga antes. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo, node ? require('./fh-mundo-bestias-laminas.js') : root.FHMundoBestiasLaminas);
  if (node) module.exports = api;
  root.FHMundoBestiasLaminas2 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (B, L) {
  'use strict';
  const {sin, cos, abs, min, max, sqrt, sign, PI} = Math, TAU = PI * 2, {clamp, ease, mix, arc} = B;
  const {reg, limb, SIDE, add, lerp, unit, cross, hash} = L;

  /* ---- piezas suaves. */
  // Catmull-Rom para filas de cualquier largo. u: 0 a 1.
  function spl(list, u) {
    const n = list.length - 1, i = min(n - 1, max(0, Math.floor(u * n))), t = u * n - i, a = list[max(0, i - 1)], b = list[i], c = list[i + 1], d = list[min(n, i + 2)];
    return b.map((v, k) => .5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t * t * t));
  }
  /* Un cuerpo redondo a lo largo de una línea. path: [x, y, z, ancho, alto]. nu y nt: cortes a lo largo y alrededor.
   * color(u, ángulo, punto): el color de cada cara (ángulo 0 = costado +x, PI/2 = lomo si la línea va de atrás hacia delante).
   * Devuelve at(u, ángulo, separación): el punto y la normal, para pegar piezas encima. */
  function hull(K, bone, path, nu, nt, color, {ink = 1} = {}) {
    if (!K.fine) { nu = max(3, Math.round(nu * .55)); nt = max(5, Math.round(nt * .6)); }
    const frame = u => { const r = spl(path, u), a = spl(path, max(0, u - .02)), b = spl(path, min(1, u + .02)), d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); const ref = abs(d[0]) > .92 ? [0, 0, -1] : [1, 0, 0]; let s = unit(add(ref, d, -(ref[0] * d[0] + ref[1] * d[1] + ref[2] * d[2]))); if (d[2] < -.5) s = s.map(v => -v); return {r, d, s, t: cross(d, s)}; };
    const at = (u, th, lift = 0) => { const f = frame(u), w = max(.5, f.r[3]), h = max(.5, f.r[4]), c = cos(th), s = sin(th), p = [0, 1, 2].map(i => f.r[i] + f.s[i] * c * w + f.t[i] * s * h), n = unit([0, 1, 2].map(i => f.s[i] * c / w + f.t[i] * s / h)); return {p: lift ? add(p, n, lift) : p, n, d: f.d}; };
    const of = u => typeof bone === 'function' ? bone(u) : bone, col = typeof color === 'function' ? color : () => color;
    const ids = [];
    for (let i = 0; i <= nu; i++) { const u = i / nu, row = []; for (let j = 0; j < nt; j++) { const th = j / nt * TAU + PI / nt, mu = min(1, (i + .5) / nu), mth = th + PI / nt, p = at(u, th).p; row.push(K.vert(p, col(mu, mth, at(mu, mth).p), of(u), ink)); } ids.push(row); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nt; j++) { const q = (j + 1) % nt, out = at((i + .5) / nu, (j + 1) / nt * TAU).n; K.facing(ids[i][j], ids[i][q], ids[i + 1][q], out); K.facing(ids[i][j], ids[i + 1][q], ids[i + 1][j], out); }
    for (const [i, u, dir] of [[0, 0, -1], [nu, 1, 1]]) { const f = frame(u), c = K.vert(f.r.slice(0, 3), col(u, PI / 2, f.r), of(u), ink); for (let j = 0; j < nt; j++) K.facing(c, ids[i][j], ids[i][(j + 1) % nt], f.d.map(v => v * dir)); }
    return at;
  }
  // Una bola ovalada. r: radios [x, y, z].
  function ball(K, bone, c, r, color, nu = 6, nt = 10, opt) {
    const path = [-1, -.82, -.45, 0, .45, .82, 1].map(a => { const k = sqrt(max(.01, 1 - a * a)); return [c[0], c[1], c[2] + r[2] * a, r[0] * k, r[1] * k]; });
    return hull(K, bone, path, nu, nt, color, opt);
  }
  // Mechón: una punta suelta de pelo. p: dónde nace; dir: hacia dónde va; out: hacia fuera de la piel.
  function tuft(K, bone, p, dir, out, len, width, color) {
    const d = unit(dir), n = unit(out), s = unit(cross(d, n)), a = K.vert(add(p, s, width / 2), color, bone, .7), b = K.vert(add(p, s, -width / 2), color, bone, .7), top = K.vert(add(add(p, n, width * .42), d, len * .22), color, bone, .7), tip = K.vert(add(add(p, d, len), n, width * .16), color, bone, .7);
    K.facing(a, top, tip, add(n, s)); K.facing(top, b, tip, add(n, s, -1)); K.facing(a, tip, b, n.map(v => -v)); K.facing(a, b, top, d.map(v => -v));
  }
  // Mancha o escudo suelto pegado a una superficie: un polígono de n lados alrededor de at(u, th).
  function patch(K, bone, at, u, th, ru, rth, color, {lift = 5, n = 6, dome = 4, ink = .5, seed = 1} = {}) {
    if (!K.fine) n = max(4, n - 2);
    const ring = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, w = .8 + .4 * hash(seed * 13 + i), q = at(clamp(u + cos(a) * ru * w), th + sin(a) * rth * w, lift); ring.push(K.vert(q.p, color, bone, ink)); }
    const c = at(u, th, lift + dome), mid = K.vert(c.p, color, bone, 0); for (let i = 0; i < n; i++) K.facing(mid, ring[i], ring[(i + 1) % n], c.n);
  }
  /* Marca en punta pegada a la piel: line = [[u, ángulo, medio ancho en píxeles], ...]. Es una pieza suelta, no una franja de caras. */
  function mark(K, bone, at, line, color, lift = 5) {
    const steps = K.fine ? 3 : 1, pts = [];
    for (let s = 0; s + 1 < line.length; s++) for (let q = 0; q < steps; q++) pts.push(line[s].map((v, c) => mix(v, line[s + 1][c], q / steps)));
    pts.push(line[line.length - 1]);
    const rows = pts.map(([u, th, w], i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], here = at(clamp(u), th, lift), along = add(at(clamp(b[0]), b[1]).p, at(clamp(a[0]), a[1]).p, -1), side = unit(cross(here.n, along)); const of = typeof bone === 'function' ? bone(u) : bone; return {v: [1, 0, -1].map(k => K.vert(add(add(here.p, side, k * w), here.n, k ? 0 : 3), color, of, 0)), n: here.n}; });
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < 2; j++) K.quad(rows[i].v[j], rows[i].v[j + 1], rows[i + 1].v[j], rows[i + 1].v[j + 1], rows[i].n);
  }
  // Gema facetada (verrugas, bultos).
  function gem(K, bone, q, r, color, seed = 1) { K.rock(bone, add(q.p, q.n, r * .25), [r, r * .82, r], color, seed, .08, .7); }

  const BUG_FALL = {T: 1.8, hit: 0, stays: true, at: (u, t) => { const over = ease(.18, .65, u); return {roll: PI * over + .08 * sin(t * 24) * arc(u, 0, .3), y: 130 * arc(u, .18, .65), limp: ease(.3, .85, u), twitch: arc(u, .5, 1)}; }};
  const sideFall = lift => ({T: 1.7, hit: 0, stays: true, at: (u, t) => { const over = ease(.22, .70, u); return {roll: 1.27 * over + .07 * sin(t * 28) * arc(u, 0, .4), y: -lift * over, limp: ease(.15, .75, u), head: .35 * over, jaw: .3 * over}; }});
  const flinch = d => ({T: .65, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -d * k, y: -d * .3 * k, pitch: -.14 * k, roll: .10 * sin(t * 28) * (1 - u), head: -.3 * k, jaw: .4 * k}; }});
  const pounce = (d, y) => ({T: 1.1, hit: .52, at: u => { const crouch = ease(0, .30, u) * (1 - ease(.40, .52, u)), jump = ease(.38, .52, u) * (1 - ease(.66, 1, u)); return {y: -y * crouch + y * 1.4 * jump, z: -d * .3 * crouch + d * jump, pitch: .14 * crouch - .10 * jump, head: .15 * crouch - .25 * jump, jaw: .65 * ease(.25, .42, u) * (1 - ease(.54, .62, u)), tail: jump}; }});

  /* ================ LOBO: melena de mechones, pecho claro y cicatriz. */
  const WO = {dark: '#32344c', mid: '#565d7e', light: '#8c93ab', white: '#b6bacb', scar: '#cf9a98', eye: '#f4b51e', nose: '#15121a', tooth: '#eee8da'};
  const WOLF = {
    soft: true, loose: [.4, .95, 1], k: .0027, gait: {stride: 1.25, duty: .62, lift: .13, far: .42},
    legs: [
      ...SIDE.map((m, i) => ({front: true, phase: i ? .5 : 0, pts: [[m * 55, 240, 160], [m * 68, 135, 152], [m * 70, 42, 186], [m * 70, 24, 228]]})),
      ...SIDE.map((m, i) => ({front: false, phase: i ? .25 : .75, pts: [[m * 52, 235, -112], [m * 64, 130, -178], [m * 64, 42, -138], [m * 66, 24, -98]]}))],
    bones(bone) { const body = bone('cuerpo', [0, 250, 0]), neck = bone('cuello', [0, 285, 185], body), head = bone('cabeza', [0, 345, 265], neck), jaw = bone('mandibula', [0, 322, 300], head), ears = SIDE.map(m => bone(m > 0 ? 'oreja_i' : 'oreja_d', [m * 38, 395, 280], head)); return {body, neck, head, jaw, ears}; },
    chains: P => [{parent: P.body, n: 7, floor: 12, side: [1, 0, 0], heavy: .8, ctrl: [[0, 268, -150], [0, 245, -215], [0, 180, -272], [0, 105, -320], [0, 40, -378]],
      pose(p, w, {g, t, go, dead}) { p[0] += (.07 * sin(t * 2 - w * 3) + go * .05 * sin(t * 9 - w * 3)) * w * (1 - dead); p[1] += (g.tail || 0) * .35 * w; return p; }}],
    mesh(K, P, {legs, chains}) {
      const f = K.fine, body = P.body;
      // tronco: pecho hondo, cintura recogida
      const torso = hull(K, body, [[0, 260, -178, 30, 40], [0, 238, -115, 72, 86], [0, 246, -20, 66, 80], [0, 244, 80, 78, 96], [0, 248, 150, 90, 102], [0, 268, 205, 58, 66]], 12, 14, (u, th) => sin(th) > .45 ? WO.dark : sin(th) < -.6 ? WO.light : WO.mid);
      const neck = hull(K, u => u < .5 ? [body, P.neck, .5 + u] : P.neck, [[0, 250, 150, 80, 90], [0, 300, 205, 70, 78], [0, 345, 252, 56, 58]], 6, 12, WO.mid);
      // pelaje: hileras de mechones hacia atrás
      const rows = (bone, at, us, angles, len, width, color, droop) => us.forEach((u, i) => angles.forEach((th, j) => { if (!f && (i + j) % 2) return; for (const m of SIDE) { if (m < 0 && abs(th - PI / 2) < .01) continue; const a = m > 0 ? th : PI - th, q = at(u, a, -3), back = q.d.map(v => -v), c = typeof color === 'function' ? color(i, j) : color; tuft(K, bone, q.p, add(add(back, q.n, .38), [0, -droop, 0]), q.n, len * (.85 + .3 * hash(i * 9 + j)), width, c); } }));
      rows(body, torso, [.90, .70], [PI / 2, .9, .35], 105, 100, (i, j) => j === 0 ? WO.dark : (i + j) % 2 ? WO.dark : WO.mid, .1);
      rows(body, torso, [.50, .32], [PI / 2], 70, 56, WO.dark, 0);
      rows(body, torso, [.80], [-.1], 90, 72, (i, j) => (i + j) % 2 ? WO.mid : WO.light, .45);
      rows(body, torso, [.24], [.7], 85, 84, (i, j) => (i + j) % 2 ? WO.mid : WO.dark, .5);
      // melena del cuello y la gorguera clara del pecho
      rows(P.neck, neck, [.95, .45], [PI / 2, PI * .8, PI * 1.0], 110, 78, (i, j) => j === 0 || (i + j) % 2 === 0 ? WO.dark : WO.mid, .15);
      for (let r = 0; r < 3; r++) { const y = 318 - r * 52, z = 262 - r * 18 - r * r * 5, w = 52 + r * 15, n = f ? 4 : 3; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 2.4; tuft(K, r < 2 ? P.neck : body, [sin(a) * w, y + abs(a) * 10, z - (1 - cos(a)) * 55], [sin(a) * .35, -1, .18], [sin(a), .1, cos(a)], 108 - r * 6, 82, r === 0 || (i + r) % 3 === 0 ? WO.white : WO.light); } }
      // cabeza: cráneo, hocico y mandíbula
      hull(K, P.head, [[0, 350, 228, 44, 44], [0, 358, 265, 60, 52], [0, 352, 300, 55, 44], [0, 340, 322, 34, 30]], 7, 12, (u, th) => sin(th) > .25 ? WO.mid : WO.light);
      hull(K, P.head, [[0, 340, 300, 36, 26], [0, 334, 340, 27, 20], [0, 329, 372, 17, 15]], 6, 10, (u, th) => sin(th) > .7 && u < .6 ? WO.mid : WO.white);
      ball(K, P.head, [0, 335, 378], [13, 10, 11], WO.nose, 4, 8);
      hull(K, P.jaw, [[0, 318, 285, 34, 14], [0, 310, 325, 24, 12], [0, 312, 356, 12, 8]], 4, 9, WO.light);
      for (const m of SIDE) {
        // mejillas peludas
        for (let i = 0; i < (f ? 4 : 2); i++) tuft(K, P.head, [m * (46 - i * 2), 356 - i * 17, 282 - i * 4], [m * (.75 - i * .06), -.18 - i * .16, -.72], [m, .1, .4], 70 - i * 6, 30, i < 2 ? WO.light : WO.white);
        for (let i = 0; i < 3; i++) tuft(K, P.head, [m * (18 + i * 14), 396 - i * 6, 262 - i * 10], [m * (.2 + i * .18), .32 - i * .14, -1], [m * .3, 1, 0], 82, 34, WO.dark);
        // ojo, ceja y colmillo
        K.plate(P.head, [[m * 15, 355, 336], [m * 52, 375, 318], [m * 49, 360, 320], [m * 27, 348, 334]], [m * .45, .12, 1], 5, WO.eye, {ink: .8});
        K.disc(P.head, [m * 33, 361, 335], [m * .45, .12, 1], 4, 7, WO.nose, 1, 6, 0);
        K.tube(P.head, [[m * 9, 368, 342, 6], [m * 34, 382, 329, 9], [m * 60, 388, 300, 4]], f ? 5 : 3, WO.dark);
        K.cone(P.head, [m * 13, 322, 362], [m * 12, 298, 366], 5.5, WO.tooth, 4, .5);
        // orejas
        const ear = P.ears[m > 0 ? 0 : 1];
        K.tube(ear, [[m * 38, 388, 282, 27, 18], [m * 48, 422, 282, 18, 11], [m * 56, 458, 278, 1.5, 1.5]], f ? 7 : 4, WO.dark);
        K.plate(ear, [[m * 25, 394, 302], [m * 55, 398, 296], [m * 55, 444, 286]], [m * .15, .1, 1], 3, WO.light, {ink: .3});
      }
      for (const [a, b] of [[[6, 376, 332], [26, 352, 344]], [[26, 352, 344], [30, 330, 352]]]) K.tube(P.head, [[...a, 2.5], [...lerp(a, b, .5), 4], [...b, 2]], 4, WO.scar, {ink: 0});
      // cola: gruesa en medio y con la punta clara
      const C = chains[0], R = [24, 44, 60, 64, 54, 38, 20, 2];
      K.tube(C.of, C.px.map((p, j) => [...p, R[j]]), f ? 9 : 5, WO.dark, {paint: (p, j) => j > 4 ? WO.light : j > 2 ? WO.mid : WO.dark});
      for (let j = 1; j < 7; j++) { const p = C.px[j], q = C.px[j + 1], d = unit(add(q, p, -1)), r = R[j] * .84, cs = f ? 3 : 2; for (let i = 0; i < cs; i++) { const a = (i + (j % 2) * .5) / cs * TAU, n = unit(add([sin(a), 0, 0], cross(d, [1, 0, 0]), cos(a))); tuft(K, C.of(j), add(p, n, r), add(d, n, .3), n, 58 + R[j] * .5, 60, j > 4 ? WO.white : j > 3 ? WO.light : j > 1 ? ((i + j) % 2 ? WO.mid : WO.light) : ((i + j) % 2 ? WO.mid : WO.dark)); } }
      // patas oscuras y zarpas con dedos
      for (const l of legs) {
        const [a, b, c, d] = l.px, [i0, i1, i2] = l.ids, n = f ? 9 : 5;
        K.tube(i => i === 0 ? [body, i0, .45] : i0, l.front ? [[...add(a, [0, 14, 0]), 34, 42], [...lerp(a, b, .45), 30, 34], [...b, 22]] : [[...add(a, [0, 16, 6]), 36, 56], [...lerp(a, b, .45), 31, 44], [...b, 19]], n, WO.dark);
        K.tube(i => i === 0 ? [i0, i1, .5] : i1, [[...b, l.front ? 22 : 20], [...lerp(b, c, .55), l.front ? 20 : 16], [...c, 21]], n, WO.dark);
        K.tube(i2, [[...c, 21], [c[0], 26, mix(c[2], d[2], .55), 29, 22], [d[0], 20, d[2] + 4, 30, 18]], n, WO.mid, {flatBelow: .8});
        for (let t = 0; t < (f ? 4 : 2); t++) { const x = d[0] + (t - (f ? 1.5 : .5)) * (f ? 15 : 24); K.tube(i2, [[x, 17, d[2], 9, 14], [x, 15, d[2] + 22, 9, 11], [x, 11, d[2] + 31, 4, 5]], f ? 6 : 4, WO.mid); }
      }
    },
    pose({g, t, go, move, rot, dead}, P) {
      move(P.body, 0, 3 * sin(t * 2) * (1 - dead) + go * 7 * abs(sin(t * 9)) + (g.y || 0), g.z || 0);
      rot(P.body, g.pitch || 0, go * .03 * sin(t * 9), g.roll || 0);
      rot(P.neck, (g.head || 0) * .5 + .02 * sin(t * 2) * (1 - dead), .10 * sin(t * .6) * (1 - dead));
      rot(P.head, (g.head || 0) * .5 + .03 * sin(t * 1.4) * (1 - dead), .08 * sin(t * .9) * (1 - dead));
      rot(P.jaw, (g.jaw || 0) + .04 * max(0, sin(t * 3)) * (1 - dead));
      P.ears.forEach((id, i) => rot(id, -(g.jaw || 0) * .5 - .25 * max(0, sin(t * .8 + i * 2) - .9) * 10 * (1 - dead)));
    }
  };

  /* ================ MURCIÉLAGO GIGANTE: alas rojas festoneadas, gorguera rojiza y colmillos de sable. */
  const BA = {skin: '#3f2327', dark: '#2c191c', bone: '#4a2529', red: '#8e2531', red2: '#a8353e', fur: '#8c4a24', fur2: '#a9602c', ear: '#c75f62', tooth: '#eadfc6', eye: '#f2ae1e', mouth: '#5c1420'};
  // puntos del ala derecha (x positiva)
  const BW = {root: [48, 236, -5], wrist: [183, 322, -45], tip: [482, 174, -350], f2: [352, 102, -250], f3: [228, 82, -130], low: [52, 128, -30]};
  const BAT = {
    soft: true, k: .0035,
    bones(bone) {
      const body = bone('cuerpo', [0, 180, 0]), head = bone('cabeza', [0, 262, 35], body), jaw = bone('mandibula', [0, 240, 48], head), ears = SIDE.map(m => bone(m > 0 ? 'oreja_i' : 'oreja_d', [m * 34, 300, 25], head)), legs = SIDE.map(m => bone(m > 0 ? 'pata_i' : 'pata_d', [m * 32, 95, -15], body));
      const wings = SIDE.map(m => { const t = m > 0 ? 'i' : 'd', a = bone('ala_' + t + '1', [m * BW.root[0], BW.root[1], BW.root[2]], body), b = bone('ala_' + t + '2', [m * BW.wrist[0], BW.wrist[1], BW.wrist[2]], a); return {m, a, b}; });
      return {body, head, jaw, ears, legs, wings};
    },
    mesh(K, P) {
      const f = K.fine, body = P.body;
      hull(K, body, [[0, 82, -38, 22, 20], [0, 130, -25, 54, 42], [0, 195, -8, 74, 54], [0, 240, 8, 58, 46], [0, 262, 25, 40, 36]], 9, 12, BA.skin);
      // gorguera: hileras de mechones en punta, claras delante y oscuras detrás
      for (let r = 0; r < 5; r++) { const y = 250 - r * 34, w = [68, 88, 86, 66, 40][r], n = f ? 8 : 5; for (let i = 0; i < n; i++) { const a = (i + (r % 2) * .5) / n * TAU, out = [sin(a), .1, cos(a)], front = cos(a) > -.15; tuft(K, body, [sin(a) * w * .82, y, cos(a) * w * .6 - 10 - r * 6], [sin(a) * .42, -1, cos(a) * .22], out, 88 - r * 3, 66, front ? (i + r) % 2 ? BA.fur : BA.fur2 : (i + r) % 2 ? BA.skin : BA.dark); } }
      hull(K, P.head, [[0, 262, 12, 40, 38], [0, 268, 40, 50, 44], [0, 262, 64, 42, 34], [0, 256, 82, 24, 20]], 7, 12, BA.skin);
      ball(K, P.head, [0, 262, 84], [17, 11, 12], '#6b3436', 4, 9);
      K.tube(P.head, [[0, 246, 60, 26, 12], [0, 243, 84, 16, 7]], f ? 8 : 5, BA.mouth);
      hull(K, P.jaw, [[0, 226, 40, 26, 13], [0, 206, 64, 22, 10], [0, 196, 82, 11, 7]], 5, 9, BA.skin);
      K.tube(P.jaw, [[0, 232, 52, 12, 5], [0, 214, 74, 14, 5], [0, 206, 86, 7, 3]], f ? 7 : 4, '#a83a4c');
      for (const m of SIDE) {
        K.tube(P.head, [[m * 16, 246, 86, 8], [m * 21, 220, 92, 6.5], [m * 17, 186, 90, 1]], f ? 7 : 4, BA.tooth);
        for (const [x, y] of [[8, 244], [3, 243]]) K.cone(P.head, [m * x, y, 88], [m * x, y - 11, 90], 3, BA.tooth, 3, .4);
        K.cone(P.jaw, [m * 11, 204, 78], [m * 12, 222, 82], 4, BA.tooth, 3, .4);
        K.plate(P.head, [[m * 12, 271, 82], [m * 36, 285, 70], [m * 34, 272, 74], [m * 20, 265, 80]], [m * .4, .15, 1], 4, BA.eye, {ink: .7});
        K.disc(P.head, [m * 23, 273, 82], [m * .4, .15, 1], 3.2, 5, BA.dark, 1, 6, 0);
        K.tube(P.head, [[m * 6, 278, 84, 6], [m * 27, 294, 74, 8], [m * 48, 296, 52, 3]], f ? 5 : 3, BA.dark);
        const ear = P.ears[m > 0 ? 0 : 1];
        K.tube(ear, [[m * 30, 292, 25, 26, 13], [m * 55, 332, 22, 31, 9], [m * 68, 368, 14, 17, 5], [m * 80, 394, 4, 1, 1]], f ? 8 : 5, BA.skin);
        K.plate(ear, [[m * 28, 302, 38], [m * 40, 342, 34], [m * 70, 384, 14], [m * 70, 332, 32], [m * 52, 302, 38]], [m * .1, .05, 1], 3, BA.ear, {ink: .3});
        // patas con garras
        const leg = P.legs[m > 0 ? 0 : 1];
        K.tube(leg, [[m * 30, 98, -18, 17], [m * 44, 62, -6, 11], [m * 50, 28, -24, 8], [m * 54, 18, -12, 10]], f ? 7 : 4, BA.skin);
        for (const t of [-1, 0, 1]) K.tube(leg, [[m * (54 + t * 9), 18, -8, 5], [m * (54 + t * 17), 14, 8, 4], [m * (54 + t * 19), 0, 14, .6]], f ? 5 : 3, BA.tooth, {ink: .4});
      }
      // alas: brazo, dedos y membrana de dos rojos con el borde en ondas
      for (const W of P.wings) {
        const m = W.m, M = p => [m * p[0], p[1], p[2]], bone = x => { const a = abs(x); return a < 60 ? body : a < 120 ? [body, W.a, (a - 60) / 60] : a < 165 ? W.a : a < 205 ? [W.a, W.b, (a - 165) / 40] : W.b; };
        const vert = (p, c, dz) => { const q = M(p); return K.vert([q[0], q[1], q[2] + dz], c, bone(q[0]), .7); };
        const panel = (hub, a, b, dip, color, color2) => { // abanico desde hub hasta el festón entre a y b
          const n = f ? 6 : 3, edge = Array.from({length: n + 1}, (_, i) => { const u = i / n; return lerp(lerp(a, b, u), hub, dip * sin(u * PI)); });
          for (const [dz, dir] of [[2.5, 1], [-2.5, -1]]) for (let i = 0; i < n; i++) { const mid = i >= n / 3 && i < n * 2 / 3, c = mid ? color2 : color, h = vert(hub, c, dz), p = vert(edge[i], c, dz), q = vert(edge[i + 1], c, dz); K.facing(h, p, q, [0, .25 * dir, dir]); }
        };
        panel(BW.wrist, BW.tip, BW.f2, .22, BA.red, BA.red2); panel(BW.wrist, BW.f2, BW.f3, .22, BA.red, BA.red2); panel(BW.wrist, BW.f3, BW.low, .20, BA.red, BA.red2); panel(BW.wrist, BW.low, BW.root, .05, BA.red, BA.red);
        const rod = (a, b, r0, r1, bend = 8) => { const mid = add(lerp(a, b, .5), [0, bend, 0]); K.tube(i => bone(M([a, mid, b][i])[0]), [[...M(a), r0], [...M(mid), (r0 + r1) / 2 + 1], [...M(b), r1]], f ? 6 : 4, BA.bone); };
        rod(BW.root, BW.wrist, 17, 12, 20); rod(BW.wrist, BW.tip, 10, 2, 40); rod(BW.wrist, BW.f2, 8, 1.5, 24); rod(BW.wrist, BW.f3, 8, 1.5, 12);
        K.tube(W.b, [[...M(add(BW.wrist, [0, 6, 4])), 8], [...M(add(BW.wrist, [14, 26, 12])), 5], [...M(add(BW.wrist, [36, 22, 16])), .6]], f ? 6 : 4, BA.tooth, {ink: .4});
      }
    },
    pose({g, t, go, perch, rot, move, grow, dead, at, rest, ...ctx}, P) {},
  };
  BAT.pose = function (ctx, P) {
    const {g, t, go, rot, move, dead} = ctx, beat = t * (7 + go * 3), fly = 1 - dead;
    ctx.lift = mix(.55 + .06 * sin(beat) + (g.y || 0), -.18, dead);
    move(P.body, 0, -6 * sin(beat) * fly, g.z || 0); rot(P.body, ((g.pitch || 0) + .08 + go * .25) * fly - 1.35 * dead, 0, g.roll || 0);
    rot(P.head, ((g.head || 0) - .05 * sin(beat)) * fly + .5 * dead, .12 * sin(t * .9) * fly); rot(P.jaw, (g.jaw || 0) + .05 * sin(t * 4) * fly);
    P.ears.forEach((id, i) => rot(id, -(g.jaw || 0) * .4 - .15 * max(0, sin(t * 1.3 + i * 2) - .8) * fly));
    P.legs.forEach((id, i) => rot(id, (.12 * sin(beat + i) - (g.grab || 0) * 1.1) * fly + 1.0 * dead));
    const wrap = g.wrap || 0;
    for (const W of P.wings) { const m = W.m, flap = sin(beat) * .42 * fly * (1 - wrap); rot(W.a, 0, -m * (wrap * .5 - dead * .15), m * (flap - .08 * fly - dead * .55)); rot(W.b, 0, -m * (wrap * .8 + dead * .5), m * (sin(beat - 1) * .36 * fly * (1 - wrap) - dead * .35)); }
  };

  /* ================ ESTIRGE: murciélago y mosquito, con trompa de aguja y panza carmesí. */
  const ST = {body: '#4b354b', dark: '#33233a', leg: '#3c2944', band: '#533457', bone: '#3b2552', mem: '#8d3b55', mem2: '#bf5260', red: '#8f1631', red2: '#b9284a', shine: '#dd6076', claw: '#ead9bd', ear: '#b5607a', eye: '#f1b62a', nose: '#d8c8a8'};
  const SW = [
    {root: [30, 262, 20], wrist: [165, 362, -40], tip: [425, 384, -360], pts: [[300, 322, -250], [215, 300, -160], [52, 268, -30]], lead: [285, 408, -170]},
    {root: [38, 232, -10], wrist: [165, 246, -80], tip: [292, 150, -260], pts: [[235, 160, -190], [150, 172, -110], [40, 205, -40]], lead: [240, 236, -160]}];
  const STIRGE = {
    soft: true, k: .00142,
    bones(bone) {
      const body = bone('cuerpo', [0, 225, 0]), head = bone('cabeza', [0, 250, 80], body), belly = bone('panza', [0, 200, -35], body);
      const legs = [0, 1, 2].flatMap(j => SIDE.map(m => bone('pata_' + (m > 0 ? 'i' : 'd') + j, [m * 30, 205, 35 - j * 30], body)));
      const wings = SIDE.flatMap(m => SW.map((w, j) => { const t = (m > 0 ? 'i' : 'd') + j, a = bone('ala_' + t + 'a', [m * w.root[0], w.root[1], w.root[2]], body), b = bone('ala_' + t + 'b', [m * w.wrist[0], w.wrist[1], w.wrist[2]], a); return {m, j, a, b}; }));
      return {body, head, belly, legs, wings};
    },
    mesh(K, P) {
      const f = K.fine, body = P.body;
      hull(K, body, [[0, 205, -45, 22, 22], [0, 226, -5, 40, 40], [0, 236, 35, 40, 38], [0, 246, 70, 26, 26]], 7, 12, ST.body);
      // collar de pelo
      for (let r = 0; r < 3; r++) for (let i = 0, n = f ? 10 : 5; i < n; i++) { const a = (i + (r % 2) * .5) / n * TAU, out = [sin(a), cos(a), .1]; tuft(K, body, [sin(a) * 34, 235 + cos(a) * 32, 55 - r * 32], [sin(a) * .7, cos(a) * .7, -.75], out, 62 - r * 6, 30, (i + r) % 3 ? ST.body : ST.dark); }
      hull(K, P.head, [[0, 250, 72, 28, 28], [0, 256, 98, 33, 31], [0, 246, 122, 20, 19], [0, 232, 138, 8, 8]], 6, 11, ST.body);
      // trompa de aguja
      K.tube(P.head, [[0, 236, 132, 7], [0, 180, 178, 5.5], [0, 90, 240, 3.5], [0, 12, 296, .5]], f ? 7 : 4, ST.nose, {ink: .5});
      for (const m of SIDE) {
        K.plate(P.head, [[m * 7, 256, 130], [m * 29, 270, 112], [m * 27, 257, 118], [m * 13, 250, 128]], [m * .45, .15, 1], 3, ST.eye, {ink: .7});
        K.disc(P.head, [m * 17, 260, 127], [m * .45, .15, 1], 2.6, 4.5, ST.dark, 1, 6, 0);
        K.tube(P.head, [[m * 4, 264, 130, 4], [m * 20, 276, 118, 6], [m * 36, 280, 100, 2]], f ? 5 : 3, ST.dark);
        K.tube(P.head, [[m * 18, 270, 90, 15, 9], [m * 38, 308, 80, 19, 6], [m * 52, 356, 60, 1, 1]], f ? 7 : 4, ST.dark);
        K.plate(P.head, [[m * 18, 282, 101], [m * 34, 316, 92], [m * 50, 348, 66], [m * 40, 294, 96]], [m * .15, .05, 1], 2.5, ST.ear, {ink: .25});
      }
      // panza en gota, con sus aros como piezas y unos brillos
      const line = [[0, 212, -28, 20, 22], [0, 185, -55, 54, 52], [0, 130, -100, 72, 70], [0, 75, -140, 55, 54], [0, 22, -166, 3, 3]];
      const at = hull(K, P.belly, line, 14, 16, (u, th) => sin(th) > .45 ? ST.red2 : ST.red);
      for (const u of [.12, .25, .39]) { const n = f ? 20 : 10, row = d => Array.from({length: n + 1}, (_, i) => at(u + d, i / n * TAU, 4).p); K.band(P.belly, row(-.028), row(.028), ST.band, i => at(u, (i + .5) / n * TAU).n, .8, true); }
      for (const [u, th, s] of [[.55, 1.9, 1], [.6, 1.15, .8], [.7, 2.3, .6]]) patch(K, P.belly, at, u, th, .09 * s, .22 * s, ST.shine, {lift: 3, n: 5, dome: 1, ink: 0});
      // seis patas finas con uñas curvas
      P.legs.forEach((id, i) => {
        const j = i >> 1, m = i % 2 ? -1 : 1, z = 35 - j * 30, reach = [72, 104, 128][j], drop = [40, 62, 100][j];
        const pts = [[m * 28, 205, z], [m * (reach * .72), 215 - j * 12, z + 10], [m * reach * .95, 145 - j * 8, z + 8 - j * 12], [m * reach * .84, drop + 30, z + 24 - j * 24], [m * reach * .98, drop + 8, z + 30 - j * 26]];
        K.tube(id, pts.map((p, n) => [...p, [9, 7.5, 6, 5, 4][n]]), f ? 6 : 4, ST.leg);
        for (const n of [1, 2, 3]) ball(K, id, pts[n], [8, 8, 8], ST.dark, 3, 6);
        const e = pts[4]; K.tube(id, [[...e, 4.5], [e[0] + m * 6, e[1] - 16, e[2] + 6, 4], [e[0] - m * 5, e[1] - 28, e[2] + 12, .6]], f ? 5 : 3, ST.claw, {ink: .4});
      });
      // cuatro alas de murciélago
      for (const W of P.wings) {
        const w = SW[W.j], m = W.m, M = p => [m * p[0], p[1], p[2]], bone = x => { const a = abs(x); return a < 50 ? [body, W.a, clamp((a - 30) / 20)] : a < w.wrist[0] - 20 ? W.a : a < w.wrist[0] + 30 ? [W.a, W.b, clamp((a - w.wrist[0] + 20) / 50)] : W.b; };
        const hub = w.wrist, edge = [w.lead, w.tip, ...w.pts, w.root];
        for (let s = 0; s + 1 < edge.length; s++) {
          const a = edge[s], b = edge[s + 1], n = f ? 4 : 2, dip = s === 0 ? -.06 : .18, e = Array.from({length: n + 1}, (_, i) => lerp(lerp(a, b, i / n), hub, dip * sin(i / n * PI)));
          for (const [dz, dir] of [[2.5, 1], [-2.5, -1]]) for (let i = 0; i < n; i++) { const c = (s + (i >= n / 2 ? 1 : 0)) % 2 ? ST.mem2 : ST.mem, v = p => { const q = M(p); return K.vert([q[0], q[1], q[2] + dz], c, bone(q[0]), .7); }; K.facing(v(hub), v(e[i]), v(e[i + 1]), [0, .25 * dir, dir]); }
        }
        const rod = (bn, a, b, r0, r1) => K.tube(bn, [[...M(a), r0], [...M(add(lerp(a, b, .5), [0, 8, 0])), (r0 + r1) / 2 + .5], [...M(b), r1]], f ? 5 : 3, ST.bone, {ink: .6});
        rod(W.a, w.root, w.wrist, 10, 8); rod(W.b, w.wrist, w.lead, 8, 5); rod(W.b, w.lead, w.tip, 5, 1); rod(W.b, w.wrist, w.pts[0], 4, 1); rod(W.b, w.wrist, w.pts[1], 4, 1);
      }
    },
    pose(ctx, P) {
      const {g, t, go, rot, move, grow, dead} = ctx, fly = 1 - dead, beat = t * 19;
      ctx.lift = mix(.62 + .05 * sin(t * 4.2) + (g.y || 0), -.02, ease(0, 1, dead));
      move(P.body, 0, 0, g.z || 0); rot(P.body, ((g.pitch || 0) + go * .2) * fly, 0, (g.roll || 0) + .05 * sin(t * 2.6) * fly);
      rot(P.head, (g.head || 0) + .05 * sin(t * 3) * fly, .18 * sin(t * 1.1) * fly);
      rot(P.belly, (.07 * sin(t * 4.2 + 1)) * fly - (g.curl || 0)); grow(P.belly, 1 + (g.fill || 0), 1 + (g.fill || 0), 1 + (g.fill || 0));
      P.legs.forEach((id, i) => rot(id, (.09 * sin(t * 5 + i) - (g.grab || 0) * .8) * fly + dead * .6 * sin(i * 2), 0, (i % 2 ? -1 : 1) * ((g.grab || 0) * -.25 * fly + dead * .5)));
      for (const W of P.wings) { const m = W.m, s = sin(beat - W.j * 1.3); rot(W.a, 0, -m * dead * .3, m * (s * .17 * fly - dead * .5)); rot(W.b, 0, -m * dead * .4, m * (sin(beat - W.j * 1.3 - .9) * .11 * fly - dead * .3)); }
    }
  };

  /* ================ HONGO VIOLETA: sombrero ondulado con manchas, láminas luminosas, raíces y cuatro látigos. */
  const HV = {cap: '#5b2068', rim: '#75297f', spot: '#c886d2', gill: '#dd96f4', gill2: '#9c4dbc', stem: '#b47fa0', stem2: '#966787', vine: '#622a7a', whip: '#47194e', tip: '#e447e4', glow: '#ffe082'};
  const FUNGUS = {
    soft: true, k: .00345, beat: 2,
    bones(bone) { const body = bone('cuerpo', [0, 0, 0]), stem = bone('tallo', [0, 140, 0], body), cap = bone('sombrero', [0, 285, 0], stem); return {body, stem, cap}; },
    chains: P => [1, -1].flatMap(m => [
      {ctrl: [[m * 30, 258, 12], [m * 88, 248, 45], [m * 140, 205, 82], [m * 196, 206, 112], [m * 212, 245, 128], [m * 188, 285, 134]], parent: P.stem, high: true},
      {ctrl: [[m * 45, 168, 16], [m * 108, 118, 52], [m * 162, 118, 92], [m * 222, 100, 128], [m * 250, 72, 150], [m * 244, 52, 162]], parent: P.stem}]).map((c, i) => ({parent: c.parent, n: 9, floor: 48, side: [0, 1, 0], ctrl: c.ctrl, heavy: .85,
      pose(p, w, {g, t, dead}) {
        const live = 1 - dead, q = w * w, m = i < 2 ? 1 : -1;
        p[0] += m * .05 * sin(t * 1.7 + i * 1.9 + w * 3) * w * live; p[1] += .09 * sin(t * 2.1 + i + w * 4) * w * live;
        const raise = g.raise || 0, lash = g.lash || 0; p[1] += raise * .3 * w; p[2] -= raise * .25 * q;
        p[0] = mix(p[0], m * .14, lash * w); p[1] = mix(p[1], .75 + (i % 2 ? -.2 : .15), lash * w); p[2] = mix(p[2], .2 + 1.35 * w, lash * min(1, w * 1.6));
        return p;
      }})),
    mesh(K, P, {chains}) {
      const f = K.fine, stem = P.stem, cap = P.cap;
      const sb = u => u < .45 ? [P.body, stem, clamp(u / .45)] : u < .8 ? stem : [stem, cap, (u - .8) / .2];
      const at = hull(K, sb, [[0, 30, 0, 96, 92], [0, 70, 0, 74, 72], [0, 130, 0, 55, 54], [0, 200, 0, 43, 42], [0, 268, 0, 38, 38], [0, 300, 0, 48, 48]], 11, 14, (u, th) => Math.floor(th / TAU * 14) % 3 ? HV.stem : HV.stem2);
      // venas cruzadas que suben por el tallo, como piezas aparte
      for (let v = 0; v < (f ? 7 : 4); v++) { const a = v / (f ? 7 : 4) * TAU, dir = v % 2 ? 1 : -1, n = f ? 8 : 4; K.tube(i => sb(.06 + .82 * i / n), Array.from({length: n + 1}, (_, i) => { const u = .06 + .82 * i / n, q = at(u, a + dir * (u - .45) * 2.6, 1.5); return [...q.p, 7.5 - 4 * i / n]; }), 4, HV.vine, {ink: 0}); }
      // raíces
      for (let i = 0, n = f ? 9 : 6; i < n; i++) { const a = (i + .35) / n * TAU, s = sin(a), c = cos(a), len = 185 + 30 * hash(i), bend = (hash(i + 7) - .5) * .35;
        K.tube(P.body, [[s * 48, 68, c * 46, 30], [sin(a + bend) * 96, 34, cos(a + bend) * 92, 24], [sin(a - bend * .5) * 145, 18, cos(a - bend * .5) * 140, 14], [s * len, 3, c * len, 2]], f ? 8 : 5, i % 2 ? HV.stem : HV.stem2);
        if (f && i % 2 === 0) K.tube(P.body, [[sin(a + bend) * 100, 32, cos(a + bend) * 96, 13], [sin(a + .32) * 140, 14, cos(a + .32) * 135, 8], [sin(a + .42) * 166, 2, cos(a + .42) * 160, 1]], 5, HV.stem); }
      // sombrero: anillos de radio ondulado
      const n = f ? 30 : 14, wave = a => 1 + .035 * sin(a * 3 + 1) + .02 * sin(a * 5), drop = a => 15 * sin(a * 3 + 2.2) + 8 * sin(a * 2);
      const ring = (r, y, w, d) => Array.from({length: n + 1}, (_, i) => { const a = i / n * TAU, q = r * mix(1, wave(a), w); return [sin(a) * q, y + drop(a) * d, cos(a) * q]; });
      const top = [[14, 456, 0, 0], [70, 446, 0, 0], [122, 422, .3, .15], [180, 392, .6, .4], [232, 374, 1, .8], [262, 362, 1, 1]].map(v => ring(...v));
      const out = (rows, i) => k => { const a = (k + .5) / n * TAU; return [sin(a) * .5, 1, cos(a) * .5]; };
      for (let r = 0; r + 1 < top.length; r++) K.band(cap, top[r], top[r + 1], HV.cap, out(), 1, true);
      const apex = K.vert([0, 460, 0], HV.cap, cap); for (let i = 0; i < n; i++) K.facing(apex, K.vert(top[0][i], HV.cap, cap), K.vert(top[0][i + 1], HV.cap, cap), [0, 1, 0]);
      // labio grueso del borde
      const lip = [ring(262, 362, 1, 1), ring(272, 350, 1, 1), ring(258, 336, 1, 1), ring(238, 342, 1, 1)];
      for (let r = 0; r + 1 < lip.length; r++) K.band(cap, lip[r], lip[r + 1], HV.rim, k => { const a = (k + .5) / n * TAU; return r < 2 ? [sin(a), r ? -.4 : .3, cos(a)] : [0, -1, 0]; }, 1, true);
      // láminas: franjas radiales claras y oscuras
      const under = [ring(238, 342, 1, 1), ring(150, 312, .4, .4), ring(44, 266, 0, 0)];
      for (let r = 0; r + 1 < under.length; r++) K.band(cap, under[r], under[r + 1], k => k % 2 ? HV.gill : HV.gill2, () => [0, -1, 0], 0, true);
      // manchas del sombrero, cada una su pieza
      const surf = (u, th, lift = 0) => { const pt = (uu, a) => { const prof = [[14, 456], [70, 446], [122, 422], [180, 392], [232, 374], [262, 362]], q = spl(prof, clamp(uu)), w = mix(1, wave(a), clamp(uu * 1.4 - .4)); return [sin(a) * q[0] * w, q[1] + drop(a) * clamp(uu * 1.5 - .5), cos(a) * q[0] * w]; };
        const p = pt(u, th), a = pt(u + .04, th), b = pt(u, th + .08); let nn = unit(cross(add(a, p, -1), add(b, p, -1))); if (nn[1] < 0) nn = nn.map(v => -v); return {p: add(p, nn, lift), n: nn}; };
      for (const [u, th, r] of [[.22, .5, .11], [.5, 1.7, .13], [.62, .1, .11], [.42, -1.0, .15], [.75, 2.6, .09], [.55, -2.4, .13], [.28, -2.9, .09], [.8, -.4, .07], [.72, -1.9, .1], [.36, 3.0, .1], [.85, 1.1, .08]]) patch(K, cap, surf, u, th, r, r * 1.9 / max(.3, u), HV.spot, {lift: 3.5, n: 7, dome: 3, seed: th * 5 + 20});
      // esporas que brillan
      for (const m of SIDE) for (const [x, y, z] of [[92, 282, 30], [118, 272, 22], [104, 262, 34], [132, 290, 10]]) K.rock(stem, [m * x, y, z], [5, 5, 5], HV.glow, x, .05, 0);
      // látigos con la punta encendida
      for (const C of chains) {
        K.tube(C.of, C.px.map((p, j) => [...p, mix(17, 9, j / C.n)]), f ? 8 : 5, HV.whip);
        const e = C.px[C.n], d = unit(add(e, C.px[C.n - 1], -1)), id = C.ids[C.n - 1];
        K.tube(id, [[...add(e, d, -14), 10, 8], [...add(e, d, 20), 19, 7], [...add(add(e, d, 66), [0, 14, 0]), 1, 1]], f ? 6 : 4, HV.tip);
      }
    },
    pose({g, t, rot, grow, move, dead}, P) {
      const live = 1 - dead, over = ease(0, 1, dead);
      move(P.body, 0, 0, g.z || 0); rot(P.body, (g.pitch || 0), 0, (g.roll || 0) + .12 * over); grow(P.body, 1 + .08 * over, 1 - .42 * over, 1 + .08 * over); // se marchita y se desploma
      rot(P.stem, .03 * sin(t * 1.2) * live + (g.bow || 0) + .25 * over, 0, .03 * sin(t * .9) * live + .25 * over);
      rot(P.cap, .05 * sin(t * 1.5 + 1) * live + (g.bow || 0) * .5 + .2 * over, t * 0, .04 * sin(t * 1.1) * live);
      const breath = .018 * sin(t * 2.1) * live + (g.puff || 0); grow(P.cap, 1 + breath, 1 - breath * .6 - .25 * over, 1 + breath);
    }
  };

  /* ================ CIENO GRIS: una ola que se encorva y gotea, con un brazo redondo y dos espadas oxidadas. */
  const OZ = {mid: '#575a69', dark: '#434654', deep: '#353846', shine: '#b9bdcd', rust: '#8a5228', rust2: '#6e3d22', grip: '#4c2a1c', blade: '#7c5a44'};
  const OOZE = {
    soft: true, k: .0021, beat: 3,
    bones(bone) { const body = bone('cuerpo', [0, 0, 0]), low = bone('base_ola', [0, 110, -50], body), top = bone('cresta', [0, 300, -55], low), lip = bone('labio', [0, 410, 60], top), pod = bone('brazo', [80, 150, -70], low), bulb = bone('bola', [220, 265, -180], pod), swords = [bone('espada_1', [-150, 12, 150]), bone('espada_2', [135, 10, 190])]; /* sueltas del cieno: si él se derrite, no se estiran */ return {body, low, top, lip, pod, bulb, swords}; },
    mesh(K, P) {
      const f = K.fine;
      const gloss = (bone, at, list, w = 13) => list.forEach(([u, th, du, dth, k = 1]) => mark(K, bone, at, [[u, th, 1], [u + du * .45, th + dth * .45, w * k], [u + du, th + dth, 1]], OZ.shine, 5));
      // charco con lóbulos
      const n = f ? 36 : 18, edge = (a, s) => s * (1 + .10 * sin(a * 7) + .06 * sin(a * 3 + 1)), ring = (r, y) => Array.from({length: n + 1}, (_, i) => { const a = i / n * TAU, q = edge(a, 1); return [sin(a) * r * q, y, cos(a) * r * q * 1.02 - 20]; });
      const rows = [ring(120, 78), ring(200, 40), ring(285, 18), ring(315, 7), ring(310, 1)];
      for (let r = 0; r + 1 < rows.length; r++) K.band(P.body, rows[r], rows[r + 1], r === 1 ? OZ.dark : OZ.mid, i => { const a = (i + .5) / n * TAU; return [sin(a) * .4, 1, cos(a) * .4]; }, 1, true);
      for (let i = 0; i < (f ? 11 : 6); i++) { const a = (i + .3) / (f ? 11 : 6) * TAU, q = edge(a, 1), p = (r, y, da) => [sin(a + da) * r * q, y, cos(a + da) * r * q * 1.02 - 20]; K.plate(P.body, [p(205, 41, 0), p(250, 31, .07), p(295, 17, .03), p(250, 31, -.03)], [sin(a) * .3, 1, cos(a) * .3], 3, OZ.shine, {ink: 0}); }
      // la ola: sube por detrás y se vuelca hacia delante
      const wave = [[0, 8, -42, 232, 170], [0, 58, -44, 192, 138], [0, 130, -78, 160, 108], [0, 235, -90, 134, 90], [0, 345, -60, 172, 86], [0, 420, 18, 162, 72], [0, 414, 112, 126, 50], [0, 374, 172, 90, 32], [0, 348, 192, 34, 12]];
      const wb = u => u < .18 ? [P.body, P.low, u / .18] : u < .45 ? [P.low, P.top, (u - .18) / .27] : u < .62 ? P.top : [P.top, P.lip, clamp((u - .62) / .2)];
      const crest = hull(K, wb, wave, 18, 18, (u, th) => u > .5 && sin(th) > .35 ? OZ.deep : u < .6 && sin(th) > .6 ? OZ.dark : OZ.mid);
      gloss(wb, crest, [[.06, 3.5, .2, -.1], [.14, 5.9, .18, .1], [.34, 3.3, .22, .05], [.40, 5.6, .16, -.1], [.50, 4.3, .16, .25, 1.2], [.66, 4.9, .14, -.3, 1.2], [.62, 3.7, .18, .2], [.78, 5.4, .12, .3, .8], [.2, 4.4, .14, .15, .7]]);
      // goterones del labio
      const drip = (bone, x, y, z, len, r) => K.tube(bone, [[x, y, z, r * .9], [x, y - len * .45, z + 2, r * .45], [x, y - len * .78, z + 3, r * .75], [x, y - len, z + 3, r * .25]], f ? 8 : 5, OZ.mid, {paint: (p, i, a) => a > 2 && a < 3.2 && i > 2 ? OZ.shine : OZ.mid});
      for (const [x, y, z, len, r] of [[-108, 372, 150, 112, 20], [-58, 378, 176, 80, 17], [6, 362, 190, 66, 19], [84, 372, 160, 92, 18]]) drip(P.lip, x, y, z, len, r);
      // brazo con bola
      const pod = [[70, 120, -80, 55, 55], [130, 225, -130, 34, 34], [190, 285, -170, 40, 40], [250, 278, -198, 66, 62], [292, 232, -212, 80, 74], [302, 188, -214, 50, 46], [298, 175, -214, 4, 4]];
      const pb = u => u < .3 ? [P.low, P.pod, u / .3] : u < .5 ? P.pod : [P.pod, P.bulb, clamp((u - .5) / .2)], arm = hull(K, pb, pod, 14, 14, () => OZ.mid);
      gloss(pb, arm, [[.2, 1.5, .2, .1], [.52, 2.2, .2, -.3, 1.3], [.66, .9, .18, .2, 1.1], [.74, 3.0, .12, -.3, .8]], 12);
      drip(P.bulb, 258, 200, -185, 62, 15); drip(P.bulb, 322, 178, -225, 84, 16);
      // espadas oxidadas hundidas
      for (const [id, base, top, s] of [[P.swords[0], [-150, 12, 150], [-268, 232, 158], 1], [P.swords[1], [135, 10, 190], [214, 168, 206], .74]]) {
        const d = unit(add(top, base, -1)), side = unit(cross(d, [0, 0, 1])), at = (u, a = 0) => add(add(base, add(top, base, -1), u), side, a);
        K.plate(id, [at(0, 0), at(.07, 15 * s), at(.66, 17 * s), at(.66, -17 * s), at(.07, -15 * s)], [0, 0, 1], 8, OZ.blade, {edge: OZ.rust2});
        K.tube(id, [[...at(.2), 4 * s], [...at(.62), 4 * s]], 4, OZ.rust, {ink: 0});
        K.tube(id, [[...at(.665, -42 * s), 8 * s], [...at(.69, 0), 11 * s], [...at(.665, 42 * s), 8 * s]], f ? 7 : 4, OZ.rust);
        K.tube(id, [[...at(.69), 10 * s], [...at(.93), 10 * s]], f ? 8 : 5, OZ.grip, {paint: (p, i) => i % 2 ? OZ.grip : OZ.rust2});
        ball(K, id, at(.97), [17 * s, 17 * s, 17 * s], OZ.rust, 5, 9);
      }
    },
    pose({g, t, go, move, rot, grow, dead}, P) {
      const live = 1 - dead, melt = ease(0, 1, dead), pulse = sin(t * 2.2) * live;
      move(P.body, 0, 0, g.z || 0);
      grow(P.body, 1 + .02 * pulse + .22 * melt, 1 - .02 * pulse - .76 * melt, 1 + .02 * pulse + .22 * melt);
      rot(P.low, .03 * pulse + (g.lean || 0) * .5 + .05 * go * sin(t * 6), 0, 0);
      rot(P.top, .05 * sin(t * 1.7) * live + (g.lean || 0) * .6 - (g.rear || 0) * .3 + .3 * melt);
      rot(P.lip, .10 * sin(t * 2.6 + 1) * live + (g.crash || 0) * .8 + .35 * melt);
      rot(P.pod, .04 * sin(t * 1.5) * live, -(g.swing || 0) * 1.1, .05 * sin(t * 1.9) * live - .45 * melt);
      rot(P.bulb, .08 * sin(t * 2.4) * live, 0, .08 * sin(t * 2) * live - .3 * melt);
      // al derretirse, las espadas se caen y quedan tendidas sobre el charco
      P.swords.forEach((id, i) => { const m = i ? -1 : 1; move(id, 0, 44 * melt, (g.z || 0) * .5); rot(id, -.1 * melt, 0, m * (.02 * sin(t * 1.3 + i) * live * (1 - melt)) + (i ? -1.45 : 1.45) * melt); });
    }
  };

  /* ================ LAGARTO GIGANTE: verde, panza clara y una coraza de rocas sueltas. */
  const LZ = {skin: '#2f5432', dark: '#244228', belly: '#808f57', belly2: '#6d7c49', rock: '#5f6068', rock2: '#717279', rock3: '#4e4f57', claw: '#e6dcc0', eye: '#f0c22a', pupil: '#1c1408'};
  const LIZARD = {
    soft: true, loose: [.3, .9, 1], k: .003, gait: {stride: .95, duty: .68, lift: .09, far: .36},
    legs: [
      ...SIDE.map((m, i) => ({front: true, phase: i ? .5 : 0, pts: [[m * 105, 150, 185], [m * 212, 125, 165], [m * 222, 40, 228], [m * 232, 20, 268]]})),
      ...SIDE.map((m, i) => ({front: false, phase: i ? .25 : .75, pts: [[m * 88, 130, -112], [m * 196, 128, -80], [m * 206, 38, -160], [m * 218, 20, -118]]}))],
    bones(bone) { const body = bone('cuerpo', [0, 140, 30]), neck = bone('cuello', [0, 170, 260], body), head = bone('cabeza', [0, 222, 345], neck), jaw = bone('mandibula', [0, 192, 352], head); return {body, neck, head, jaw}; },
    chains: P => [{parent: P.body, n: 9, floor: 14, side: [1, 0, 0], heavy: .8, ctrl: [[0, 130, -160], [0, 88, -272], [0, 55, -390], [10, 38, -490], [70, 34, -560], [140, 34, -555]],
      pose(p, w, {g, t, go, dead}) { p[0] += (.10 * sin(t * 1.3 - w * 3) + go * .14 * sin(t * 6 - w * 4)) * w * (1 - dead); p[1] += (g.tail || 0) * .25 * w; return p; }}],
    mesh(K, P, {legs, chains}) {
      const f = K.fine, body = P.body;
      hull(K, body, [[0, 128, -185, 62, 46], [0, 135, -110, 118, 84], [0, 142, 20, 158, 100], [0, 150, 150, 145, 104], [0, 158, 240, 100, 78], [0, 168, 295, 72, 58]], 14, 18, (u, th) => sin(th) < -.35 ? Math.floor(u * 14) % 2 ? LZ.belly : LZ.belly2 : sin(th) > .55 ? LZ.dark : LZ.skin);
      hull(K, P.neck, [[0, 165, 250, 98, 78], [0, 198, 305, 86, 66], [0, 222, 345, 76, 56]], 5, 14, (u, th) => sin(th) < -.35 ? LZ.belly : LZ.skin);
      // cabeza ancha y plana, mandíbula clara
      K.shift([0, 42, 0]);
      hull(K, P.head, [[0, 185, 325, 68, 44], [0, 190, 370, 76, 42], [0, 180, 425, 58, 30], [0, 174, 466, 42, 22], [0, 170, 482, 20, 12]], 9, 14, (u, th) => sin(th) > .6 ? LZ.dark : LZ.skin);
      hull(K, P.jaw, [[0, 145, 318, 72, 36], [0, 134, 375, 76, 34], [0, 142, 435, 55, 24], [0, 150, 474, 26, 12]], 8, 14, (u, th) => sin(th) > .55 ? LZ.skin : LZ.belly);
      for (const m of SIDE) {
        K.plate(P.head, [[m * 42, 198, 428], [m * 66, 214, 402], [m * 70, 199, 400], [m * 54, 192, 424]], [m * .8, .15, .6], 5, LZ.eye, {ink: .8});
        K.disc(P.head, [m * 63, 202, 413], [m * .8, .15, .6], 3, 10, LZ.pupil, 1.5, 6, 0);
        K.tube(P.head, [[m * 30, 207, 448, 9], [m * 60, 224, 412, 17], [m * 66, 230, 362, 11], [m * 70, 250, 318, 1]], f ? 6 : 4, LZ.dark);
        K.tube(P.head, [[m * 60, 196, 352, 16], [m * 88, 206, 305, 2]], f ? 5 : 3, LZ.dark);
        for (const [x, z, h] of [[28, 466, 24], [52, 428, 17], [66, 388, 14]]) K.cone(P.head, [m * x, 156, z], [m * x, 156 + h * .2 - h, z + 3], 7, LZ.claw, 4, .5);
        K.cone(P.jaw, [m * 38, 158, 452], [m * 40, 182, 456], 7.5, LZ.claw, 4, .5);
        ball(K, P.head, [m * 16, 189, 474], [6, 4, 6], LZ.pupil, 3, 6);
      }
      K.shift();
      // coraza: rocas sueltas, grandes en los hombros y chicas hacia la cola
      for (const [x, y, z, rx, ry, rz] of [
        [0, 300, 70, 82, 62, 85], [0, 265, 185, 70, 45, 58], [-96, 268, 125, 66, 52, 68], [96, 268, 125, 66, 52, 68], [-132, 226, 50, 52, 46, 62], [132, 226, 50, 52, 46, 62],
        [-70, 282, 5, 60, 48, 62], [70, 282, 5, 60, 48, 62], [0, 270, -40, 62, 46, 58], [-98, 225, -55, 50, 38, 56], [98, 225, -55, 50, 38, 56], [0, 238, -112, 54, 32, 48], [-62, 215, -115, 42, 28, 44], [62, 215, -115, 42, 28, 44], [0, 196, -170, 46, 26, 40], [-130, 200, 150, 40, 40, 46], [130, 200, 150, 40, 40, 46], [0, 252, 245, 48, 28, 36]])
        K.rock(body, [x, y * 1.16 - 8, z], [rx * 1.18, ry * 1.38, rz * 1.15], [LZ.rock, LZ.rock2, LZ.rock3][Math.floor(hash(x * 3 + z) * 3)], x + z + 400, .17);
      // vientre: placas sueltas
      for (let i = 0; i < 6; i++) { const z = -100 + i * 66, y = 48 + (i > 3 ? (i - 3) * 14 : 0), w = 92 - abs(i - 2.5) * 10; K.plate(body, [[-w, y + 22, z - 20], [0, y - 2, z - 34], [w, y + 22, z - 20], [w * .85, y + 14, z + 32], [0, y - 8, z + 22], [-w * .85, y + 14, z + 32]], [0, -1, .15], 7, i % 2 ? LZ.belly : LZ.belly2); }
      // cola con sus escamas de roca
      const C = chains[0], R = [62, 52, 43, 36, 30, 24, 19, 14, 9, 2];
      K.tube(C.of, C.px.map((p, j) => [...p, R[j], R[j] * .82]), f ? 11 : 6, LZ.skin, {paint: (p, j, a) => sin(a) < -.4 ? LZ.belly2 : sin(a) > .6 ? LZ.dark : LZ.skin});
      for (let j = 0; j < 8; j++) { const p = lerp(C.px[j], C.px[j + 1], .5), r = (R[j] + R[j + 1]) / 2, y = p[1] + r * .74; K.plate(C.of(j + .5 | 0), [[p[0] - r * .68, y, p[2] + 6], [p[0], y + r * .36, p[2] + 28], [p[0] + r * .68, y, p[2] + 6], [p[0], y + r * .18, p[2] - 38]], [0, 1, 0], 9, j % 2 ? LZ.rock : LZ.rock2, {bulge: 7}); }
      for (const l of legs) {
        const [a, b, c, d] = l.px, [i0, i1, i2] = l.ids, n = f ? 10 : 5;
        K.tube(i => i === 0 ? [body, i0, .45] : i0, [[...a, 72], [...lerp(a, b, .6), 70], [...b, 48]], n, LZ.skin);
        K.tube(i => i === 0 ? [i0, i1, .5] : i1, [[...b, 50], [...lerp(b, c, .45), 44], [...c, 34]], n, LZ.skin);
        K.tube(i2, [[...c, 28], [c[0], 25, mix(c[2], d[2], .6), 39, 24], [d[0], 20, d[2], 38, 18]], n, LZ.dark, {flatBelow: .8});
        for (let t = 0; t < (f ? 4 : 2); t++) { const x = d[0] + (t - (f ? 1.5 : .5)) * (f ? 22 : 34); K.tube(i2, [[x, 20, d[2] + 6, 12], [x + (x - d[0]) * .2, 18, d[2] + 32, 9], [x + (x - d[0]) * .35, 2, d[2] + 52, .8]], f ? 6 : 4, LZ.claw, {ink: .5}); }
      }
    },
    pose({g, t, go, move, rot, dead}, P) {
      move(P.body, 0, 2.5 * sin(t * 1.5) * (1 - dead) + (g.y || 0), g.z || 0);
      rot(P.body, g.pitch || 0, go * .07 * sin(t * 6), g.roll || 0);
      rot(P.neck, (g.head || 0) * .5, -go * .06 * sin(t * 6) + .14 * sin(t * .7) * (1 - dead));
      rot(P.head, (g.head || 0) * .5 - (g.jaw || 0) * .2, .07 * sin(t * .9) * (1 - dead));
      rot(P.jaw, (g.jaw || 0) + .03 * max(0, sin(t * 2)) * (1 - dead));
    }
  };

  /* ================ RANA GIGANTE: enorme, boca ancha, ojos naranjas y verrugas como gemas. */
  const FR = {skin: '#3f7d6c', skin2: '#356c5e', dark: '#203f49', cream: '#dac594', cream2: '#c4ac7c', mouth: '#5c2438', tongue: '#9a425a', wart: '#66e4a8', pad: '#94c47d', eye: '#f79a12', iris: '#e36a0a', pupil: '#2a1406', glint: '#ffe9a8'};
  const FROG = {
    soft: true, loose: [.25, .8, .8], k: .002, gait: {stride: .8, duty: .55, lift: .16, far: .4},
    legs: [
      ...SIDE.map((m, i) => ({front: true, phase: i ? .5 : 0, pts: [[m * 150, 215, 105], [m * 225, 125, 95], [m * 192, 42, 185], [m * 196, 20, 235]]})),
      ...SIDE.map((m, i) => ({front: false, phase: i ? .5 : 0, pts: [[m * 170, 150, -170], [m * 315, 170, -35], [m * 268, 44, -170], [m * 290, 18, -45]]}))],
    bones(bone) { const body = bone('cuerpo', [0, 200, -40]), head = bone('cabeza', [0, 300, 110], body), jaw = bone('mandibula', [0, 292, 150], head), sac = bone('papada', [0, 230, 180], jaw), tongue = bone('lengua', [0, 296, 200], head), eyes = SIDE.map(m => bone(m > 0 ? 'ojo_i' : 'ojo_d', [m * 108, 368, 190], head)); return {body, head, jaw, sac, tongue, eyes}; },
    mesh(K, P, {legs}) {
      const f = K.fine, body = P.body;
      const coat = belly => (u, th, p) => belly(u, th, p) ? FR.cream : FR.skin;
      const zig = (bone, at, u, du, from, to, w, m) => mark(K, bone, at, [[u, from, 3], [u + du, mix(from, to, .34), w], [u - du * .2, mix(from, to, .64), w * .8], [u + du * .9, to, 2]].map(([a, th, h]) => [a, m > 0 ? th : PI - th, h]), FR.dark, 6);
      const back = hull(K, body, [[0, 130, -265, 90, 75], [0, 185, -190, 178, 150], [0, 205, -70, 212, 188], [0, 225, 50, 196, 178], [0, 255, 130, 165, 100]], 12, 18, coat((u, th, p) => sin(th) < -.5 || (p[2] > 30 && p[1] < 215 && abs(p[0]) < 165)));
      // cabeza de arriba, mandíbula y papada
      const head = hull(K, P.head, [[0, 325, 60, 170, 80], [0, 335, 150, 186, 66], [0, 334, 235, 160, 45], [0, 330, 300, 108, 30], [0, 328, 325, 55, 18]], 7, 16, coat(() => false));
      K.tube(P.head, [[0, 308, 120, 165, 22], [0, 308, 200, 186, 12], [0, 308, 265, 145, 9], [0, 310, 312, 60, 7]], f ? 14 : 8, FR.mouth, {ink: 0});
      hull(K, P.jaw, [[0, 240, 90, 165, 45], [0, 228, 165, 192, 36], [0, 236, 240, 160, 26], [0, 246, 292, 95, 18], [0, 250, 312, 40, 9]], 6, 15, () => FR.cream);
      const sac = hull(K, P.sac, [[0, 200, 40, 150, 85], [0, 175, 130, 172, 92], [0, 180, 200, 145, 66], [0, 205, 255, 85, 30]], 5, 14, () => FR.cream);
      for (const [u, w] of [[.42, 7], [.66, 7], [.86, 5]]) mark(K, P.sac, sac, [[u + .05, PI - .35, 1], [u - .03, PI * .68, w], [u + .08, PI / 2, w], [u - .03, PI * .32, w], [u + .05, .35, 1]].map(([a, th, h]) => [a, -th, h]), FR.cream2, 5);
      // rayas en zigzag del lomo y pliegues de la papada
      for (const m of SIDE) { for (const [u, du] of [[.16, .07], [.38, .08], [.60, .07]]) zig(body, back, u, du, 1.42, -.1, 24, m); zig(P.head, head, .16, .12, 1.25, .1, 15, m); }
      // la sonrisa abierta: dos labios claros que se juntan en las comisuras y el interior entre ellos
      const smile = (y, dy, zf, n) => Array.from({length: n + 1}, (_, i) => { const a = (i / n - .5) * 2.3; return [sin(a) * 208, y + abs(a) ** 2 * dy, 150 + cos(a) * (zf - 150)]; });
      { const n = f ? 12 : 8, top = smile(320, 18, 338, n), low = smile(258, 65, 330, n), mid = top.map((p, i) => lerp(p, low[i], .5)).map(([x, y, z]) => [x * .96, y, z - 22]);
        K.band(P.head, top, mid, FR.mouth, () => [0, -.2, 1], 0, true); K.band(P.jaw, mid, low, FR.tongue, () => [0, .2, 1], 0, true);
        for (const [bone, row] of [[P.head, top], [P.jaw, low]]) K.tube(bone, row.map((p, i) => [...p, 15 - 9 * abs(i / n - .5) * 2]), f ? 4.4 : 4, FR.cream, {ink: .8}); }
      // lengua para atacar (recogida mientras no)
      K.tube(P.tongue, [[0, 296, 200, 30, 12], [0, 296, 330, 24, 10], [0, 296, 470, 22, 9], [0, 296, 545, 40, 20], [0, 296, 575, 16, 9]], f ? 9 : 5, FR.tongue);
      // ojos saltones con párpado pesado
      P.eyes.forEach((id, i) => {
        const m = SIDE[i], c = [m * 112, 375, 208], n = [m * .38, .12, 1];
        ball(K, id, [m * 106, 372, 188], [60, 54, 52], FR.skin2, 6, 12);
        K.disc(id, add(c, unit(n), 32), n, 50, 40, FR.iris, 8, f ? 16 : 8, .8);
        K.disc(id, add(c, unit(n), 37), n, 41, 32, FR.eye, 9, f ? 14 : 7, 0);
        K.plate(id, [[c[0] - 30, c[1] - 9 * m * -1 - 2, c[2] + 49], [c[0], c[1] + 2, c[2] + 51], [c[0] + 30, c[1] + 9 * m - 2, c[2] + 46], [c[0], c[1] - 9, c[2] + 51]], n, 3, FR.pupil, {ink: 0});
        K.disc(id, [c[0] + m * 14, c[1] + 16, c[2] + 48], n, 7, 6, FR.glint, 2, 7, 0);
        K.tube(id, [[m * 55, 398, 262, 13], [m * 105, 424, 248, 22], [m * 162, 416, 212, 16], [m * 178, 392, 180, 5]], f ? 5 : 4, FR.skin);
        K.tube(id, [[m * 60, 392, 268, 5], [m * 108, 414, 262, 7], [m * 158, 405, 232, 3]], f ? 4 : 3, FR.dark, {ink: 0});
        ball(K, P.head, [m * 34, 352, 312], [7, 5, 6], FR.dark, 3, 6);
      });
      // verrugas: gemas sueltas
      for (const [u, th, r] of [[.38, PI / 2, 46], [.54, PI / 2 + .25, 22], [.52, PI / 2 - .28, 20], [.24, PI / 2, 24], [.66, PI / 2, 18], [.74, PI / 2 + .45, 20], [.76, PI / 2 - .5, 20], [.62, PI / 2 + .72, 16], [.46, PI / 2 - .78, 15], [.92, PI / 2, 18]]) gem(K, body, back(u, th), r, FR.wart, u * 97 + th * 11);
      for (const [u, th, r] of [[.12, PI / 2, 22], [.2, PI / 2 + .55, 16], [.2, PI / 2 - .55, 16]]) gem(K, P.head, head(u, th), r, FR.wart, u * 53 + th * 7);
      for (const l of legs) {
        const [a, b, c, d] = l.px, [i0, i1, i2] = l.ids, n = f ? 5 : 4, m = sign(a[0]), st = (p, i) => i % 3 === 2 ? FR.dark : FR.skin;
        if (l.front) {
          K.tube(i => i === 0 ? [body, i0, .4] : i0, [[...a, 70], [...lerp(a, b, .55), 58], [...b, 40]], n, FR.skin, {paint: st});
          K.tube(i => i === 0 ? [i0, i1, .5] : i1, [[...b, 42], [...lerp(b, c, .5), 34], [...c, 24]], n, FR.skin, {paint: st});
        } else {
          // anca: un óvalo grande a cada lado
          const hip = [m * 262, 148, -128];
          const ham = hull(K, [body, i0, .25], [[hip[0] - m * 20, 128, -290, 22, 30], [hip[0], 145, -230, 78, 108], [hip[0] + m * 6, 152, -125, 100, 145], [hip[0] + m * 2, 140, -20, 82, 112], [hip[0], 112, 55, 30, 42]], 8, 12, () => FR.skin);
          for (const u of [.3, .55, .76]) zig([body, i0, .25], ham, u, .08, 1.5, -.15, 17, m);
          for (const [u, th, r] of [[.5, m > 0 ? .25 : PI - .25, 34], [.66, m > 0 ? .1 : PI - .1, 17], [.5, m > 0 ? 1.15 : PI - 1.15, 18], [.34, m > 0 ? 1.3 : PI - 1.3, 14], [.7, m > 0 ? 1.4 : PI - 1.4, 13]]) gem(K, [body, i0, .25], ham(u, th), r, FR.wart, u * 31 + th);
          K.tube(i1, [[...lerp(b, c, .2), 40], [...lerp(b, c, .65), 36], [...c, 26]], n, FR.skin, {paint: st});
        }
        // manos y pies: dedos con yemas redondas
        const toes = l.front ? [-.95, -.35, .3, .9] : [-.7, 0, .7];
        K.tube(i2, [[...c, 25], [d[0], 22, d[2] - 12, 34, 16]], n, FR.skin);
        for (const a2 of toes) { const dir = a2 + m * (l.front ? .15 : .45), tip = [d[0] + sin(dir) * 76, 15, d[2] - 12 + cos(dir) * 66]; K.tube(i2, [[d[0], 20, d[2] - 12, 13], [...tip, 9]], f ? 4.4 : 4, FR.pad, {paint: (p, i) => i ? FR.pad : FR.skin}); ball(K, i2, tip, [19, 14, 19], FR.pad, 3, 7); }
      }
    },
    pose({g, t, go, move, rot, grow, dead}, P) {
      const live = 1 - dead, hop = go * abs(sin(t * 6.5)), breath = (.5 + .5 * sin(t * 2.4)) * live;
      move(P.body, 0, (g.y || 0) + hop * 55, g.z || 0); rot(P.body, (g.pitch || 0) - hop * .12, 0, g.roll || 0);
      rot(P.head, g.head || 0, .05 * sin(t * .7) * live); rot(P.jaw, (g.jaw || 0) * .55 + .3 * dead);
      grow(P.sac, 1 + .05 * breath, 1 + .09 * breath, 1 + .06 * breath);
      const out = clamp(g.tongue || 0); grow(P.tongue, .15 + .85 * out, .15 + .85 * out, .02 + 1.5 * out); move(P.tongue, 0, -12 * (1 - out), -30 * (1 - out));
      P.eyes.forEach((id, i) => grow(id, 1, 1 - .75 * max(dead, max(0, sin(t * .9 + i * .02) - .97) * 30), 1));
    }
  };
  const FROG_ACTS = {
    atacar: {T: 1.15, hit: .52, at: u => { const back = ease(0, .30, u) * (1 - ease(.40, .52, u)), out = ease(.40, .52, u) * (1 - ease(.62, .82, u)); return {y: -22 * back + 10 * out, z: -40 * back + 60 * out, head: -.16 * back - .05 * out, jaw: .8 * ease(.22, .42, u) * (1 - ease(.74, .9, u)), tongue: out}; }},
    golpe: flinch(70), caer: BUG_FALL
  };

  /* ================ ARAÑA LOBO GIGANTE: peluda, con bandas crema, ocho ojos lisos y colmillos negros. */
  const AL = {brown: '#4b2823', dark: '#33191a', mid: '#7d412d', cream: '#e6c09e', black: '#191215', eye: '#f8a70c', glint: '#ffe6a0', spin: '#8d7468'};
  // [cadera, rodilla, tobillo, punta] de las cuatro patas de un lado
  const ALEGS = [[[55, 165, 215], [140, 258, 268], [165, 118, 300], [180, 0, 296]], [[70, 165, 160], [188, 285, 145], [245, 125, 112], [270, 0, 92]], [[70, 165, 105], [212, 292, -10], [308, 130, -80], [345, 0, -112]], [[60, 165, 55], [165, 285, -140], [238, 130, -268], [280, 0, -352]]];
  const SPIDER = {
    soft: true, curl: true, k: .0023, gait: {stride: .62, duty: .66, lift: .11, far: .24},
    legs: ALEGS.flatMap((p, j) => SIDE.map(m => ({phase: ((j % 2) ^ (m > 0 ? 0 : 1)) * .5 + j * .03, pts: p.map(v => [m * v[0], v[1], v[2]])}))),
    bones(bone) { const body = bone('cuerpo', [0, 180, 100]), head = bone('cabeza', [0, 190, 205], body), abd = bone('abdomen', [0, 200, -20], body), fangs = SIDE.map(m => bone(m > 0 ? 'colmillo_i' : 'colmillo_d', [m * 32, 142, 278], head)); return {body, head, abd, fangs}; },
    mesh(K, P, {legs}) {
      const f = K.fine, body = P.body;
      // abdomen con sus franjas en punta
      const abd = hull(K, P.abd, [[0, 192, -20, 28, 26], [0, 225, -90, 100, 88], [0, 245, -195, 138, 112], [0, 232, -285, 118, 95], [0, 205, -345, 60, 52], [0, 192, -365, 8, 8]], 14, 22, (u, th) => sin(th) < -.3 ? AL.dark : AL.brown);
      mark(K, P.abd, abd, [[.14, PI / 2, 2], [.3, PI / 2, 26], [.38, PI / 2, 12], [.55, PI / 2, 24], [.62, PI / 2, 10], [.88, PI / 2, 2]], AL.cream, 7);
      for (const m of SIDE) for (const [a, w, u0, u1] of [[.52, 20, .22, .86], [1.02, 15, .34, .8]]) { const th = d => PI / 2 + m * d; mark(K, P.abd, abd, [[u0, th(a * .6), 2], [mix(u0, u1, .33), th(a), w], [mix(u0, u1, .5), th(a * .95), w * .55], [mix(u0, u1, .68), th(a * 1.05), w], [u1, th(a * .7), 2]], AL.cream, 7); }
      const chest = hull(K, body, [[0, 185, -5, 45, 40], [0, 192, 70, 88, 66], [0, 195, 150, 92, 72], [0, 195, 215, 76, 62]], 7, 14, (u, th) => sin(th) < -.3 ? AL.dark : AL.brown);
      mark(K, body, chest, [[.3, PI / 2, 2], [.65, PI / 2, 22], [1, PI / 2, 16]], AL.cream, 6);
      const head = hull(K, P.head, [[0, 195, 200, 80, 64], [0, 196, 250, 76, 66], [0, 188, 285, 52, 46], [0, 182, 300, 24, 22]], 6, 14, () => AL.brown);
      mark(K, P.head, head, [[0, PI / 2, 24], [.35, PI / 2, 17], [.72, PI / 2, 2]], AL.cream, 6);
      // pelo
      for (let i = 0; i < (f ? 70 : 24); i++) { const u = .08 + .7 * hash(i * 3.1), th = i % 2 ? PI * (.05 + .22 * hash(i * 7.7)) : PI * (.95 - .22 * hash(i * 5.3)), q = abd(u, th, -4); tuft(K, P.abd, q.p, add(q.d.map(v => -v), q.n, .5), q.n, 52, 30, i % 3 ? AL.brown : AL.mid); }
      for (let i = 0; i < (f ? 30 : 12); i++) { const u = .1 + .75 * hash(i * 9.1), th = PI * (.12 + .76 * hash(i * 2.9)), q = chest(u, th, -4); tuft(K, body, q.p, add(q.d.map(v => -v), q.n, .7), q.n, 55, 28, i % 2 ? AL.dark : AL.mid); }
      for (const m of SIDE) {
        for (const [x, y, z, dx, dy] of [[70, 225, 240, 1, .35], [78, 185, 250, 1, -.1], [66, 150, 262, .8, -.6], [40, 135, 272, .3, -1], [52, 252, 232, .6, .9]]) tuft(K, P.head, [m * x, y, z], [m * dx, dy, -.35], [m * .4, 0, 1], 48, 30, AL.mid);
        // ojos lisos con su brillo, sin pupila
        for (const [line, w] of [[[[12, 176, 306], [22, 206, 306], [48, 222, 292], [70, 228, 272], [60, 196, 286], [38, 174, 302]], 1]]) { const c = [42, 200, 295], pts = k => line.map(p => [m * (c[0] + (p[0] - c[0]) * k), c[1] + (p[1] - c[1]) * k, p[2] + (k > 1 ? -5 : 4)]); K.plate(P.head, pts(1.28), [m * .35, .15, 1], 8, AL.black, {ink: .7}); K.plate(P.head, pts(1), [m * .35, .15, 1], 10, AL.eye, {ink: .2, bulge: 7}); K.disc(P.head, [m * 34, 210, 314], [m * .3, .2, 1], 4.5, 5.5, AL.glint, 1, 6, 0); }
        const eye = (x, y, z, rx, ry) => { const n = unit([m * x * .006, (y - 188) * .004, 1]); K.disc(P.head, [m * x, y, z - 3], n, rx * 1.28, ry * 1.28, AL.black, 5, f ? 12 : 7, .7); ball(K, P.head, [m * x, y, z], [rx, ry, min(rx, ry) * .65], AL.eye, 4, 7, {ink: .2}); K.disc(P.head, [m * x - rx * .3, y + ry * .34, z + min(rx, ry) * .72], n, rx * .2, ry * .2, AL.glint, 1, 6, 0); };
        eye(62, 246, 270, 12, 13); eye(14, 154, 304, 10, 10); eye(46, 152, 294, 10, 10);
        K.tube(P.head, [[m * 10, 212, 302, 9], [m * 42, 224, 292, 12], [m * 74, 214, 268, 4]], f ? 6 : 4, AL.dark);
        // quelíceros y colmillos negros
        const fg = P.fangs[m > 0 ? 0 : 1];
        K.tube(fg, [[m * 30, 150, 258, 27], [m * 38, 130, 292, 23], [m * 40, 112, 304, 17]], f ? 9 : 5, AL.dark);
        K.tube(fg, [[m * 40, 122, 303, 16, 18], [m * 44, 88, 325, 13, 15], [m * 36, 60, 330, 8, 9], [m * 22, 48, 322, 1, 1]], f ? 8 : 5, AL.black);
        // palpos cortos
        K.tube(P.head, [[m * 56, 168, 245, 24], [m * 92, 160, 295, 20], [m * 96, 108, 322, 12], [m * 88, 78, 325, 2]], f ? 7 : 4, AL.mid, {paint: (p, i) => i === 2 ? AL.cream : i > 2 ? AL.dark : AL.mid});
        // hileras de la seda
        K.cone(P.abd, [m * 20, 170, -355], [m * 26, 145, -388], 16, AL.spin, 6);
      }
      for (const l of legs) {
        const [a, b, c, d] = l.px, [i0, i1, i2] = l.ids, n = f ? 4.4 : 4, m = sign(a[0]);
        const seg = (bone, p, q, r0, r1, col) => K.tube(bone, [[...p, r0 + 2], [...q, r1 + 2]], n, col);
        seg(i => i === 0 ? [body, i0, .5] : i0, a, lerp(a, b, .6), 24, 26, AL.dark); seg(i0, lerp(a, b, .55), b, 30, 24, AL.mid);
        seg(i1, b, lerp(b, c, .42), 23, 27, AL.dark); seg(i1, lerp(b, c, .4), lerp(b, c, .64), 28, 28, AL.cream); seg(i1, lerp(b, c, .62), c, 30, 20, AL.mid);
        K.tube(i2, [[...c, 22], [...lerp(c, d, .55), 18], [...d, 1.5]], n, AL.dark, {paint: (p, i) => i > 2 ? AL.black : AL.dark});
        // flecos en punta en cada articulación
        const fringe = (bone, p, q, r, color, count) => { const dir = unit(add(q, p, -1)), s = unit(cross(dir, [0, 1, 0])), t = cross(s, dir); for (let i = 0; i < count; i++) { const an = (i + .5) / count * TAU, nn = unit(add(s.map(v => v * cos(an)), t, sin(an))); tuft(K, bone, add(p, nn, r * .8), add(dir, nn, .34), nn, 48, 26, color); } };
        const cnt = f ? 4 : 2;
        fringe(i0, lerp(a, b, .72), b, 28, AL.mid, cnt); fringe(i1, lerp(b, c, .36), lerp(b, c, .6), 25, AL.cream, cnt); fringe(i1, lerp(b, c, .66), c, 29, AL.mid, cnt); fringe(i2, c, d, 20, AL.mid, f ? 4 : 2);
      }
    },
    pose({g, t, go, move, rot, grow, dead}, P) {
      move(P.body, 0, 4 * sin(t * 2.1) * (1 - dead) + go * 5 * abs(sin(t * 10)) + (g.y || 0), g.z || 0);
      rot(P.body, g.pitch || 0, go * .04 * sin(t * 10), g.roll || 0);
      rot(P.head, (g.head || 0) + .02 * sin(t * 1.8) * (1 - dead), .06 * sin(t * .8) * (1 - dead));
      rot(P.abd, .04 * sin(t * 2.1 + 1) * (1 - dead) - (g.tail || 0) * .15);
      P.fangs.forEach((id, i) => { const m = SIDE[i]; rot(id, -(g.jaw || 0) * .8 + .06 * max(0, sin(t * 2.7 + i)) * (1 - dead), 0, m * (g.jaw || 0) * .35); });
    }
  };

  /* ================ ESCARABAJO DE FUEGO: élitros negros con grietas rojas, glándulas encendidas y pinzas dentadas. */
  const ES = {shell: '#28252f', shell2: '#36323f', black: '#1a171f', leg: '#2c2934', red: '#ee2c1c', orange: '#ff9420', glow: '#ffc460'};
  const ELEGS = [[[70, 160, 165], [185, 215, 215], [225, 62, 272], [262, 10, 308]], [[85, 160, 60], [225, 230, 25], [290, 62, -55], [325, 10, -82]], [[85, 160, -50], [200, 215, -190], [245, 62, -320], [280, 10, -372]]];
  const BEETLE = {
    soft: true, curl: true, k: .00215, gait: {stride: .6, duty: .68, lift: .1, far: .24},
    legs: ELEGS.flatMap((p, j) => SIDE.map(m => ({phase: ((j % 2) ^ (m > 0 ? 0 : 1)) * .5, pts: p.map(v => [m * v[0], v[1], v[2]])}))),
    bones(bone) { const body = bone('cuerpo', [0, 210, -40]), head = bone('cabeza', [0, 225, 215], body), jaws = SIDE.map(m => bone(m > 0 ? 'pinza_i' : 'pinza_d', [m * 62, 195, 272], head)), ants = SIDE.map(m => bone(m > 0 ? 'antena_i' : 'antena_d', [m * 52, 262, 245], head)), wings = SIDE.map(m => bone(m > 0 ? 'elitro_i' : 'elitro_d', [m * 20, 355, 70], body)); return {body, head, jaws, ants, wings}; },
    mesh(K, P, {legs}) {
      const f = K.fine, body = P.body;
      hull(K, body, [[0, 190, -325, 60, 55], [0, 185, -250, 150, 92], [0, 190, -100, 168, 100], [0, 200, 40, 140, 92], [0, 215, 95, 100, 75]], 12, 18, () => ES.black);
      // dos élitros separados por la hendidura
      SIDE.forEach((m, i) => {
        const id = P.wings[i], path = [[0, 230, -348, 34, 40], [0, 258, -285, 152, 108], [0, 268, -165, 204, 138], [0, 278, -45, 194, 133], [0, 285, 45, 142, 108], [0, 285, 100, 72, 72]];
        const at = (u, th, lift = 0) => { const r = spl(path, clamp(u)), c = cos(th), s = sin(th), w = r[3], h = r[4], p = [m * 7 + c * w, r[1] + s * h, r[2]], n = unit([c / w, s / h, 0]); return {p: lift ? add(p, n, lift) : p, n}; };
        const nu = f ? 10 : 6, nt = f ? 9 : 5, a0 = m > 0 ? -.42 : PI / 2, span = PI / 2 + .42;
        const row = k => Array.from({length: nu + 1}, (_, j) => at(j / nu, a0 + span * k / nt).p);
        for (let k = 0; k < nt; k++) K.band(id, row(k), row(k + 1), (m > 0 ? k >= nt * .55 : k < nt * .45) ? ES.shell2 : ES.shell, j => at((j + .5) / nu, a0 + span * (k + .5) / nt).n, 1, true);
        // grietas encendidas, cada una su pieza
        const th = a => m > 0 ? a : PI - a;
        for (const line of [[[.16, 1.15], [.3, .72], [.46, .85], [.6, .42], [.78, .5], [.9, .2]], [[.46, .85], [.52, 1.2], [.68, 1.28]], [[.6, .42], [.56, .08], [.42, -.05]], [[.3, .72], [.2, .35]]]) { const pts = []; for (let s = 0; s + 1 < line.length; s++) for (let q = 0; q < 2; q++) pts.push([mix(line[s][0], line[s + 1][0], q / 2), mix(line[s][1], line[s + 1][1], q / 2)]); pts.push(line[line.length - 1]);
          K.ribbon(id, pts.map(([u, a]) => at(u, th(a), 5).p), 11, ES.red, p => { let best = 0; let d = 1e9; pts.forEach(([u, a], k) => { const q = at(u, th(a), 5).p, dd = abs(q[0] - p[0]) + abs(q[1] - p[1]) + abs(q[2] - p[2]); if (dd < d) { d = dd; best = k; } }); return at(pts[best][0], th(pts[best][1])).n; }); }
      });
      SIDE.forEach((m, i) => { const ridge = [[0, 230, -348, 34, 40], [0, 258, -285, 152, 108], [0, 268, -165, 204, 138], [0, 278, -45, 194, 133], [0, 285, 45, 142, 108], [0, 285, 100, 72, 72]], pts = Array.from({length: 7}, (_, j) => { const r = spl(ridge, j / 6); return [m * 5, r[1] + r[4] - 2, r[2]]; }); K.tube(P.wings[i], pts.map(p => [...p, 6]), f ? 4.4 : 3, ES.black, {ink: 0}); });
      // glándula trasera
      ball(K, body, [0, 200, -350], [66, 64, 30], ES.shell2, 4, 12); ball(K, body, [0, 200, -368], [50, 50, 36], ES.orange, 5, 12, {ink: .3}); ball(K, body, [-8, 212, -392], [22, 22, 14], ES.glow, 4, 8, {ink: 0});
      // pronoto y cabeza
      hull(K, body, [[0, 220, 70, 100, 82], [0, 245, 125, 118, 88], [0, 245, 185, 96, 68], [0, 235, 220, 66, 48]], 9, 16, (u, th) => abs(th - PI / 2) < .12 ? ES.black : sin(th) > .55 ? ES.shell2 : ES.shell);
      hull(K, P.head, [[0, 228, 200, 82, 58], [0, 222, 255, 78, 52], [0, 200, 298, 42, 34], [0, 186, 318, 14, 14]], 8, 14, (u, th) => abs(th - PI / 2) < .14 ? ES.black : ES.shell2);
      for (const m of SIDE) {
        // dos glándulas como ojos grandes y dos ojos rojos rasgados, sin pupila
        ball(K, P.head, [m * 44, 268, 266], [34, 38, 26], ES.black, 4, 10);
        ball(K, P.head, [m * 44, 272, 272], [28, 32, 26], ES.orange, 5, 10, {ink: .25}); K.disc(P.head, [m * 35, 288, 300], [m * -.1, .35, 1], 9, 11, ES.glow, 3, 7, 0);
        K.plate(P.head, [[m * 30, 200, 322], [m * 86, 234, 282], [m * 78, 210, 292], [m * 52, 194, 314]], [m * .6, .1, 1], 6, ES.red, {ink: .8});
        const j = m > 0 ? 0 : 1, jaw = P.jaws[j];
        const line = [[62, 195, 268], [106, 178, 325], [112, 125, 372], [88, 78, 398], [46, 40, 406]];
        K.tube(jaw, line.map(([x, y, z], i) => [m * x, y, z, [30, 31, 26, 17, 1.5][i], [34, 34, 26, 15, 1.5][i]]), f ? 6 : 5, ES.leg);
        for (const u of [.3, .46, .62, .76]) { const p = spl(line, u); K.cone(jaw, [m * (p[0] - 18), p[1], p[2]], [m * (p[0] - 48), p[1] - 6, p[2] + 4], 10, ES.shell2, 4, .7); }
        // antenas por anillos
        const ant = P.ants[j], al = [[52, 262, 245], [100, 310, 238], [160, 318, 220], [215, 292, 196]];
        for (let i = 0; i < 6; i++) { const a = spl(al, i / 6), b = spl(al, (i + .82) / 6); K.tube(ant, [[m * a[0], a[1], a[2], 11 - i], [m * b[0], b[1], b[2], 9.4 - i]], f ? 4 : 3, ES.leg); }
      }
      for (const l of legs) {
        const [a, b, c, d] = l.px, [i0, i1, i2] = l.ids, n = f ? 4.4 : 4;
        const seg = (bone, p, q, r0, r1) => K.tube(bone, [[...p, r0 * .8], [...q, r1 * .8]], n, ES.leg);
        seg(i => i === 0 ? [body, i0, .5] : i0, a, b, 30, 27); seg(i1, b, c, 27, 18); ball(K, i1, b, [28, 28, 28], ES.shell2, 3, 7);
        K.tube(i2, [[...c, 17], [...d, 8]], n, ES.leg); ball(K, i2, c, [19, 19, 19], ES.shell2, 3, 6);
        for (const t of [-1, 0, 1]) K.tube(i2, [[...d, 7], [d[0] + t * 16 + sign(d[0]) * 12, 9, d[2] + 16 + t * 4, 5], [d[0] + t * 24 + sign(d[0]) * 20, 0, d[2] + 24 + t * 6, .6]], f ? 5 : 3, ES.black);
      }
    },
    pose({g, t, go, move, rot, grow, dead}, P) {
      move(P.body, 0, 3 * sin(t * 2.4) * (1 - dead) + go * 5 * abs(sin(t * 11)) + (g.y || 0), g.z || 0);
      rot(P.body, g.pitch || 0, go * .04 * sin(t * 11), g.roll || 0);
      rot(P.head, g.head || 0, .08 * sin(t * .9) * (1 - dead));
      P.jaws.forEach((id, i) => rot(id, 0, SIDE[i] * ((g.open || 0) * .45 - (g.chop || 0) * .22 + .05 * max(0, sin(t * 1.8)) * (1 - dead)), 0));
      P.ants.forEach((id, i) => rot(id, .12 * sin(t * 3.1 + i * 2) * (1 - dead) - (g.ears || 0) * .5, SIDE[i] * .14 * sin(t * 2.2 + i) * (1 - dead)));
      P.wings.forEach((id, i) => rot(id, 0, 0, SIDE[i] * (g.flare || 0) * .35));
    }
  };
  const BEETLE_ACTS = {
    atacar: {T: 1.15, hit: .54, at: u => { const back = ease(0, .32, u) * (1 - ease(.42, .54, u)), hit = ease(.42, .54, u) * (1 - ease(.68, 1, u)); return {z: -30 * back + 80 * hit, pitch: -.12 * back + .1 * hit, open: back, chop: hit, flare: back}; }},
    golpe: {T: .65, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -55 * k, y: -20 * k, pitch: -.14 * k, roll: .11 * sin(t * 28) * (1 - u), ears: .9 * k, flare: .6 * k}; }},
    caer: BUG_FALL
  };

  /* ================ CIEMPIÉS GIGANTE: anillos de coraza sueltos, patas amarillas y pinzas con veneno. */
  const CI = {red: '#a51f33', red2: '#c0303f', dark: '#761526', belly: '#5a0f20', leg: '#eeb526', leg2: '#c78d14', venom: '#b9e81e', eye: '#d8ff3a', tooth: '#3a0a14'};
  // el espinazo, de la cola a la cabeza: [y, z]
  const CP = [[46, -470], [62, -405], [72, -320], [74, -220], [74, -115], [74, -10], [75, 95], [80, 185], [98, 268], [155, 325], [235, 340], [300, 322], [332, 362], [326, 412]];
  const CN = 17; // anillos
  const cpath = CP.map(([y, z]) => [0, y, z]);
  const crest = i => spl(cpath, i / CN);
  const CENTIPEDE = {
    soft: true, k: .0021, beat: 14,
    bones(bone) {
      const root = bone('base', [0, 0, 0]), segs = []; for (let i = 0; i < CN; i++) segs.push(bone('anillo_' + i, crest(i + .5), root));
      const head = bone('cabeza', [0, 326, 427], root), jaws = SIDE.map(m => bone(m > 0 ? 'pinza_i' : 'pinza_d', [m * 38, 312, 442], head)), ants = SIDE.map(m => bone(m > 0 ? 'antena_i' : 'antena_d', [m * 20, 359, 432], head));
      const legs = segs.flatMap((s, i) => SIDE.map(m => bone('pata_' + i + (m > 0 ? 'i' : 'd'), add(crest(i + .5), [m * 40, -12, 0]), s)));
      return {root, segs, head, jaws, ants, legs};
    },
    mesh(K, P) {
      const f = K.fine;
      const rad = i => i < 3 ? 28 + i * 10 : i > 13 ? 55 - (i - 13) * 3 : 60;
      for (let i = 0; i < CN; i++) {
        const a = crest(i - .02), b = crest(i + 1.12), c = crest(i + .5), d = unit(add(b, a, -1)), r = rad(i), s = [1, 0, 0], t = cross(d, s), id = P.segs[i];
        // anillo: seis lados redondeados, más ancho atrás para montar sobre el siguiente, con quilla arriba
        const n = f ? 8 : 6, loop = (p, k, keel) => Array.from({length: n + 1}, (_, j) => { const an = j / n * TAU + PI / 2, top = j === 0 || j === n ? 1 : 0, q = add(add(p, s, cos(an) * r * k * 1.1), t, sin(an) * r * k); return add(q, t, top * keel); });
        const rows = [loop(a, 1.04, 6), loop(lerp(a, b, .22), 1.12, 9), loop(lerp(a, b, .72), .98, 12), loop(b, .72, 6)];
        const out = j => { const an = (j + .5) / n * TAU + PI / 2; return add(s.map(v => v * cos(an)), t, sin(an)); };
        for (let q = 0; q < 3; q++) K.band(id, rows[q], rows[q + 1], j => { const h = out(j)[1]; return h < -.45 ? CI.belly : h > .5 ? (q === 1 ? CI.red2 : CI.red) : q === 1 ? CI.red : CI.dark; }, out, 1, true);
        for (const [row, p, dir] of [[rows[0], a, -1], [rows[3], b, 1]]) { const mid = K.vert(p, CI.belly, id, 0); for (let j = 0; j < n; j++) K.facing(mid, K.vert(row[j], CI.belly, id, 0), K.vert(row[j + 1], CI.belly, id, 0), d.map(v => v * dir)); }
        // par de patas
        SIDE.forEach((m, w) => {
          const leg = P.legs[i * 2 + w], front = i >= 11, root = add(c, [m * r * .9, -r * .28, 0]);
          const pts = front ? [root, add(c, [m * 98, -6, 26]), add(c, [m * 124, -34, 46]), add(c, [m * 138, -74, 56])] : [root, [m * (r + 40), c[1] - 6, c[2] + 8], [m * (r + 60), c[1] * .52, c[2] + 16], [m * (r + 74), 1, c[2] + 24]];
          const R = [12, 10, 7.5, 1];
          for (let k = 0; k < 3; k++) K.tube(leg, [[...pts[k], R[k] + 1], [...pts[k + 1], R[k + 1]]], f ? 4 : 3, k === 1 ? CI.leg2 : CI.leg, {ink: .7});
        });
      }
      // cola en punta
      K.tube(P.segs[0], [[...crest(.1), 22, 20], [0, 50, -512, 13, 11], [0, 44, -552, 1, 1]], f ? 7 : 4, CI.red);
      // cabeza de dragón en facetas redondeadas, con cuernos
      K.shift([0, 44, 2]);
      const head = hull(K, P.head, [[0, 280, 400, 44, 38], [0, 288, 435, 58, 40], [0, 276, 472, 38, 30], [0, 262, 500, 14, 13]], 8, 12, (u, th) => sin(th) < -.4 ? CI.dark : abs(th - PI / 2) < .3 ? CI.red2 : CI.red);
      for (const m of SIDE) {
        K.tube(P.head, [[m * 30, 308, 440, 16, 10], [m * 66, 325, 400, 11, 7], [m * 88, 344, 358, 1, 1]], f ? 5 : 4, CI.red);
        K.tube(P.head, [[m * 12, 318, 428, 11, 8], [m * 28, 346, 390, 1, 1]], f ? 5 : 4, CI.red2);
        K.tube(P.head, [[m * 42, 282, 420, 12, 8], [m * 74, 292, 385, 1, 1]], f ? 5 : 4, CI.dark);
        K.plate(P.head, [[m * 10, 280, 502], [m * 46, 306, 470], [m * 42, 288, 476], [m * 22, 276, 494]], [m * .55, .35, 1], 4, CI.eye, {ink: .8});
        K.tube(P.head, [[m * 4, 290, 506, 6], [m * 28, 312, 488, 9], [m * 54, 314, 455, 3]], f ? 5 : 3, CI.dark);
        K.cone(P.head, [m * 10, 256, 494], [m * 6, 226, 502], 8, CI.tooth, 4);
        const j = m > 0 ? 0 : 1, jaw = P.jaws[j];
        K.tube(jaw, [[m * 34, 270, 440, 23], [m * 72, 268, 478, 21], [m * 80, 235, 505, 15]], f ? 9 : 5, CI.red);
        K.tube(jaw, [[m * 80, 240, 502, 16, 12], [m * 76, 205, 522, 11, 9], [m * 58, 175, 526, 5, 5], [m * 40, 162, 522, .6, .6]], f ? 7 : 4, CI.venom);
        K.rock(jaw, [m * 42, 142, 522], [6, 10, 6], CI.venom, 3, .05, .4);
        // antena larga y curva
        const al = [[18, 312, 440], [70, 398, 405], [145, 430, 330], [215, 400, 250], [255, 320, 190], [262, 220, 150]];
        K.tube(P.ants[j], Array.from({length: f ? 12 : 6}, (_, i) => { const u = i / (f ? 11 : 5), p = spl(al, u); return [m * p[0], p[1], p[2], mix(7, 1.2, u)]; }), f ? 5 : 3, CI.red, {ink: .6});
      }
    },
    pose({g, t, go, creep, move, rot, grow, dead, rest}, P) {
      const live = 1 - dead, curl = ease(0, 1, dead), k = CENTIPEDE.k;
      const pos = i => { const p = crest(i + .5), u = (i + .5) / CN, up = ease(.55, 1, u);
        const wave = (sin(creep * .5 - i * .75) * 20 * go + sin(t * 1.1 - i * .55) * 4 * live) * (1 - up) * live;
        const rear = (g.rear || 0) * up * up, hit = (g.strike || 0) * up * up;
        const x = wave, y = p[1] + rear * 85 - hit * 110, z = p[2] - rear * 55 + hit * 190;
        if (!curl) return [x, y, z];
        // enroscado y panza arriba: una espiral sobre el piso
        const a = u * TAU * 1.25, r = 70 + 105 * u;
        return [mix(x, sin(a) * r, curl), mix(y, 56, curl), mix(z, cos(a) * r - 40, curl)]; };
      const all = Array.from({length: CN}, (_, i) => pos(i));
      P.segs.forEach((b, i) => {
        const p0 = crest(i + .5); move(b, all[i][0] - p0[0], all[i][1] - p0[1], all[i][2] - p0[2]);
        const a = all[max(0, i - 1)], c = all[min(CN - 1, i + 1)], ra = crest(max(0, i - 1) + .5), rc = crest(min(CN - 1, i + 1) + .5);
        const yaw = Math.atan2(c[0] - a[0], c[2] - a[2]), now = Math.atan2(c[1] - a[1], Math.hypot(c[0] - a[0], c[2] - a[2])), was = Math.atan2(rc[1] - ra[1], rc[2] - ra[2]);
        rot(b, -(now - was), yaw * 1, PI * curl);
      });
      const end = all[CN - 1], p0 = crest(CN - .5);
      move(P.head, end[0] - p0[0], end[1] - p0[1] + 5 * sin(t * 1.7) * live - 190 * curl, end[2] - p0[2] + (g.z || 0));
      rot(P.head, (g.pitch || 0) + .05 * sin(t * 1.4) * live, (g.turn || 0) + .14 * sin(t * .8) * live + curl * 1.6, curl * 2.6);
      if (curl) move(P.head, mix(end[0] - p0[0], all[CN - 1][0] - p0[0], 1), mix(end[1] - p0[1], 70 - 326, curl), end[2] - p0[2]);
      P.jaws.forEach((j, i) => rot(j, -(g.jaw || 0) * .3, SIDE[i] * ((g.jaw || 0) * .5 - (g.chop || 0) * .3 + .06 * max(0, sin(t * 2.2)) * live)));
      P.ants.forEach((a, i) => rot(a, .10 * sin(t * 2.9 + i * 2) * live - (g.ears || 0) * .4, SIDE[i] * .14 * sin(t * 1.9 + i) * live, SIDE[i] * .9 * curl));
      P.legs.forEach((b, n) => { const i = n >> 1, m = n % 2 ? -1 : 1, ph = creep - i * .8 + (m > 0 ? 0 : PI), front = i >= 11, amp = front ? .18 * live : go * live;
        rot(b, 0, -m * sin(front ? t * 3 + i + (m > 0 ? 0 : 2) : ph) * (front ? amp : .42 * amp), m * (max(0, cos(ph)) * .38 * (front ? 0 : amp) - curl * .85 + curl * .2 * sin(t * 9 + i) * (g.twitch || 0))); });
    }
  };
  const CENTIPEDE_ACTS = {
    atacar: {T: 1.2, hit: .54, at: u => { const back = ease(0, .32, u) * (1 - ease(.42, .54, u)), hit = ease(.42, .54, u) * (1 - ease(.68, 1, u)); return {rear: back - .15 * hit, strike: hit, jaw: back, chop: hit, pitch: -.2 * back + .3 * hit}; }},
    golpe: {T: .65, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {rear: .5 * k, strike: -.25 * k, pitch: -.3 * k, turn: .35 * sin(t * 26) * (1 - u), ears: .9 * k, jaw: .4 * k}; }},
    caer: {T: 1.9, hit: 0, stays: true, at: (u, t) => ({limp: ease(.15, .8, u), rear: .5 * arc(u, 0, .3), twitch: arc(u, .55, 1)})}
  };

  /* ---- gestos de los demás. */
  const WOLF_ACTS = {atacar: pounce(110, 22), golpe: flinch(75), caer: sideFall(135)};
  const LIZARD_ACTS = {atacar: pounce(100, 12), golpe: flinch(65), caer: BUG_FALL};
  const BAT_ACTS = {
    atacar: {T: 1.4, hit: .56, at: u => { const back = ease(0, .3, u) * (1 - ease(.40, .55, u)), hit = ease(.40, .56, u) * (1 - ease(.72, 1, u)); return {y: .25 * back - .22 * hit, z: -70 * back + 190 * hit, pitch: -.25 * back + .35 * hit, jaw: .6 * ease(.2, .42, u) * (1 - ease(.58, .68, u)), wrap: .7 * hit, grab: hit}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -90 * k, y: -.16 * k, pitch: -.35 * k, roll: .22 * sin(t * 24) * (1 - u), jaw: .5 * k, wrap: .3 * k}; }},
    caer: {T: 1.7, hit: 0, stays: true, at: (u, t) => { const down = ease(.12, .6, u); return {limp: down, roll: .3 * sin(t * 18) * arc(u, 0, .45), jaw: .45 * down}; }}
  };
  const STIRGE_ACTS = {
    atacar: {T: 1.3, hit: .55, at: u => { const back = ease(0, .3, u) * (1 - ease(.42, .55, u)), hit = ease(.42, .55, u) * (1 - ease(.74, 1, u)); return {z: -90 * back + 300 * hit, y: .12 * back - .18 * hit, pitch: -.35 * back + .5 * hit, head: -.3 * hit, grab: hit, fill: .18 * arc(u, .6, 1)}; }},
    golpe: {T: .65, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -120 * k, pitch: -.4 * k, roll: .3 * sin(t * 30) * (1 - u), curl: .25 * k}; }},
    caer: {T: 1.6, hit: 0, stays: true, at: (u, t) => { const down = ease(.1, .6, u); return {limp: down, roll: PI * down + .2 * sin(t * 20) * arc(u, 0, .4), curl: .3 * down}; }}
  };
  const FUNGUS_ACTS = {
    atacar: {T: 1.6, hit: .52, at: u => { const back = ease(0, .30, u) * (1 - ease(.38, .52, u)), hit = ease(.38, .52, u) * (1 - ease(.7, 1, u)); return {raise: back, lash: hit, bow: -.14 * back + .2 * hit, puff: .06 * arc(u, .45, .9)}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {bow: -.28 * k, roll: .10 * sin(t * 24) * (1 - u), puff: -.08 * k, raise: .4 * k}; }},
    caer: {T: 2.0, hit: 0, stays: true, at: (u, t) => { const down = ease(.2, .75, u); return {limp: down, roll: .08 * sin(t * 16) * arc(u, 0, .4), raise: .5 * arc(u, 0, .4)}; }}
  };
  const OOZE_ACTS = {
    atacar: {T: 1.5, hit: .54, at: u => { const back = ease(0, .32, u) * (1 - ease(.42, .55, u)), hit = ease(.42, .55, u) * (1 - ease(.72, 1, u)); return {rear: back, lean: -.2 * back + .45 * hit, crash: hit, swing: hit - .3 * back, z: 70 * hit}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {lean: -.3 * k, crash: -.3 * k, swing: -.25 * sin(t * 22) * (1 - u)}; }},
    caer: {T: 2.2, hit: 0, stays: true, at: (u) => ({limp: ease(.05, .9, u)})}
  };

  reg('wolf', WOLF, 'Lobo', 1.2, .8, 2.4, 6, WOLF_ACTS);
  reg('giant-bat', BAT, 'Murciélago gigante', 1.4, 1.4, 3, 8, BAT_ACTS);
  reg('stirge', STIRGE, 'Estirge', .62, .55, 2.5, 3.9, STIRGE_ACTS);
  reg('violet-fungus', FUNGUS, 'Hongo violeta', 1.56, 1.1, .25, 7, FUNGUS_ACTS);
  reg('gray-ooze', OOZE, 'Cieno gris', .95, .9, .5, 5, OOZE_ACTS);
  reg('giant-lizard', LIZARD, 'Lagarto gigante', 1.05, 1.5, 1.5, 8, LIZARD_ACTS);
  reg('giant-frog', FROG, 'Rana gigante', .88, .75, 1.4, 5.6, FROG_ACTS);
  reg('giant-wolf-spider', SPIDER, 'Araña lobo gigante', .82, .8, 2.4, 5.2, {atacar: pounce(90, 14), golpe: flinch(55), caer: BUG_FALL});
  reg('giant-fire-beetle', BEETLE, 'Escarabajo de fuego', .88, .6, 1.5, 4.4, BEETLE_ACTS);
  reg('giant-centipede', CENTIPEDE, 'Ciempiés gigante', .75, .7, 1.5, 4.8, CENTIPEDE_ACTS);
  return {spl, hull, ball, tuft, patch, mark, gem};
});
