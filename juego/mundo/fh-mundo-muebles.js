/* Lumen · mundo sin cuadrícula — muebles y piezas grandes con su propia forma: mostrador, mesa, cama, chimenea, escalera, altar, fragua, lancha, pino…
 * Usan la misma lámina pintada de fh-mundo-cosas, así que no suman materiales ni descargas.
 * Lo que choca sigue siendo el bloque sencillo de siempre (hidden) con las mismas medidas; lo que se ve va encima y no estorba (ghost). */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(...(typeof module === 'object' && module.exports ? [require('./fh-mundo-forma.js'), require('./fh-mundo-cosas.js')] : [root.FHMundoForma, root.FHMundoCosas])));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoMuebles = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (F, C) {
  'use strict';
  const {sin, cos, abs, min, max, hypot, round, PI} = Math, TAU = PI * 2, {slab, stick, lathe, put, mix} = C;
  // Tres maderas para que un mueble se despegue del piso: miel arriba, roble en la estructura, nogal en los herrajes de madera.
  const MIEL = '#ffe2b4', ROBLE = '#c08a62', NOGAL = '#8d5f45', PIEDRA = '#b7aea1', HUESO = '#f4ead2';
  const at = o => ({x: o.x, y: o.y || 0, z: o.z, yaw: o.yaw || 0});
  const bulk = (w, h, d, p = [0, 0, 0], mat = 'tabla') => F.box(p[0], p[1], p[2], w, h, d, 0, {mat, hidden: true});
  const plank = (w, h, d, p, tint = ROBLE, more) => slab(w, h, d, 'mango', {at: p, tint, ...more});
  const rockTint = {mat: 'piedra', tint: PIEDRA, ghost: true};
  const stone = (w, h, d, p, tint = PIEDRA, more) => F.box(p[0], p[1], p[2], w, h, d, 0, {...rockTint, tint, ...more});
  // Tablas puestas una junto a otra a lo largo de x, con el tono y el largo un poco distintos.
  const boards = (n, w, h, d, p, tint = MIEL, jog = .03) => Array.from({length: n}, (_, i) => plank(w - (i % 2) * jog, h, d / n - .008, [p[0], p[1], p[2] + ((i + .5) / n - .5) * d], mix(tint, 1 - (i * 7 % 3) * .06)));

  /* Cuerpo blando: anillos de puntos (todos con el mismo número) unidos y sombreados parejo. Sirve para cojines, mantas y cascos de lancha. */
  const nrm = a => { const l = hypot(...a) || 1; return a.map(v => v / l); };
  function skinned(rings, {cell = 'tela', tint = '#ffffff', ink = [], caps = true, closed = true, turns = 1, crisp = 0} = {}) {
    const n = rings[0].length, m = closed ? n : n - 1, faces = [], uv = [], ids = []; const along = rings.map((_, j) => j / (rings.length - 1));
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < m; i++) { const k = (i + 1) % n; faces.push([rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]]); const u = i / m * turns % 1, v = u + turns / m; uv.push([[u, along[j]], [v, along[j]], [v, along[j + 1]], [u, along[j + 1]]]); ids.push([[j, i], [j, k], [j + 1, k], [j + 1, i]]); }
    if (caps) for (const j of [0, rings.length - 1]) { const r = rings[j], c = [0, 1, 2].map(a => (min(...r.map(p => p[a])) + max(...r.map(p => p[a]))) / 2), s = max(...r.map(p => hypot(...p.map((v, a) => v - c[a])))) * 2 || 1; faces.push(j ? [...r] : [...r].reverse()); const t = r.map(p => [.5 + (p[0] - c[0]) / s, .5 + (p[2] - c[2] + p[1] - c[1]) / s]); uv.push(j ? t : t.reverse()); ids.push(null); }
    // Hacia afuera se decide una sola vez para toda la pieza, con el signo de su volumen.
    const norm = f => { let a = [0, 0, 0]; f.forEach((p, i) => { const q = f[(i + 1) % f.length]; a = [a[0] + (p[1] - q[1]) * (p[2] + q[2]), a[1] + (p[2] - q[2]) * (p[0] + q[0]), a[2] + (p[0] - q[0]) * (p[1] + q[1])]; }); return a; };
    let vol = 0; for (const f of faces) { const N = norm(f); vol += f[0][0] * N[0] + f[0][1] * N[1] + f[0][2] * N[2]; } if (vol < 0) { faces.forEach(f => f.reverse()); uv.forEach(t => t.reverse()); ids.forEach(t => t?.reverse()); }
    const planes = faces.map(f => { const N = nrm(norm(f)); return [...N, N[0] * f[0][0] + N[1] * f[0][1] + N[2] * f[0][2]]; }), sum = new Map(), key = ([j, i]) => j * 1000 + i;
    ids.forEach((t, f) => t?.forEach(q => { const s = sum.get(key(q)) || [0, 0, 0]; sum.set(key(q), s.map((v, a) => v + planes[f][a])); }));
    const normals = faces.map((f, i) => f.map((_, k) => { const P = planes[i].slice(0, 3); return ids[i] ? nrm(nrm(sum.get(key(ids[i][k]))).map((v, a) => v * (1 - crisp) + P[a] * crisp)) : P; })), edges = [];
    for (const j of ink) for (let i = 0; i < m; i++) edges.push([rings[j][i], rings[j][(i + 1) % n]]);
    const s = {mat: 'cosas', tint, ghost: true, faces, planes, nrm: normals, edges, uv: uv.map(t => t.map(([u, v]) => C.uvOf(cell, u, v))), lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9]};
    for (const f of faces) for (const p of f) for (let a = 0; a < 3; a++) { s.lo[a] = min(s.lo[a], p[a]); s.hi[a] = max(s.hi[a], p[a]); } return s;
  }
  /* Junta en una sola pieza todo lo que solo se ve: el mapa revisa menos cosas al caminar y arma más aprisa. Lo que choca se queda aparte.
   * Cada trozo conserva su color, su pintura y su trazo. */
  function melt(list) {
    const out = [], by = new Map(); for (const s of list) { if (s.hidden || !s.ghost || s.mat === 'hoja') { out.push(s); continue; } const k = s.mat + !!s.uv; let m = by.get(k); if (!m) { by.set(k, m = {mat: s.mat, ghost: true, tint: '#ffffff', faces: [], planes: [], faceTint: [], nrm: [], edges: [], uv: s.uv ? [] : undefined, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9]}); out.push(m); }
      s.faces.forEach((f, i) => { const N = s.planes[i]; m.faces.push(f); m.planes.push(N); m.faceTint.push(s.faceTint?.[i] || s.tint || '#ffffff'); m.nrm.push(s.nrm ? s.nrm[i] : f.map(() => [N[0], N[1], N[2]])); if (s.uv) m.uv.push(s.uv[i]); if (s.ink !== false && !s.edges) for (let k = 0; k < f.length; k++) { const p = f[k], q = f[(k + 1) % f.length]; if (p[0] + p[1] * 7 + p[2] * 3 < q[0] + q[1] * 7 + q[2] * 3) m.edges.push([p.map((v, a) => v + N[a] * .004), q.map((v, a) => v + N[a] * .004)]); } });
      if (s.edges) m.edges.push(...s.edges); for (let a = 0; a < 3; a++) { m.lo[a] = min(m.lo[a], s.lo[a]); m.hi[a] = max(m.hi[a], s.hi[a]); } }
    return out;
  }
  // El mismo mueble en otra casa no se vuelve a esculpir: se guarda armado en el origen y solo se coloca.
  const kept = new Map(), once = (key, make) => { let l = kept.get(key); if (!l) kept.set(key, l = melt(make())); return l; };
  const build = (kind, make) => o => put(once([kind, o.w, o.d, o.h, o.l, o.tint, !!o.respaldo].join('|'), () => make(o)), at(o));

  // Un rectángulo de esquinas redondas, visto desde arriba.
  const squircle = (w, d, y, r = .3, p = [0, 0]) => { const a = w / 2, b = d / 2, k = min(a, b) * r; return [[a - k, -b], [a, -b + k], [a, b - k], [a - k, b], [-a + k, b], [-a, b - k], [-a, -b + k], [-a + k, -b]].map(([x, z]) => [x + p[0], y, z + p[1]]); };
  const cushion = (w, h, d, [x, y, z], tint, cell = 'tela') => skinned([squircle(w * .82, d * .78, y, .5, [x, z]), squircle(w, d, y + h * .4, .5, [x, z]), squircle(w * .96, d * .94, y + h * .72, .5, [x, z]), squircle(w * .7, d * .62, y + h, .5, [x, z])], {cell, tint, ink: [1]});
  const flame = (p, s = 1) => put([lathe([[.004, 0, 'tela'], [.017, .022], [.012, .05], [0, .085]], {n: 6, turns: 1, tint: '#ffc65a'})], {x: p[0], y: p[1], z: p[2], size: s});
  const candle = (x, y, z, h = .2, r = .028) => [lathe([[r, 0, 'tela'], [r * .92, h], [r * .5, h - .008], [0, h - .008]], {n: 7, turns: 1, tint: '#fff0c4', ink: [1]}), ...flame([0, h - .01, 0])].flatMap(s => put([s], {x, y, z}));
  const turned = (h, r, tint = ROBLE) => lathe([[r * .8, 0, 'mango'], [r * .8, h * .12], [r * 1.15, h * .16], [r * .7, h * .24], [r * .95, h * .55], [r * .65, h * .8], [r * 1.1, h * .86], [r * 1.1, h]], {n: 7, turns: 1, tint, ink: [2, 6]});

  // ---- piezas de la casa
  const things = {
    /* Mostrador: zócalo, tableros enmarcados al frente (+z) y cubierta de tablas corridas. Atrás lleva repisa para quien atiende. */
    mostrador: build('mostrador', o => { const w = o.w || 2.4, d = o.d || .6, D = d - .1, n = max(2, round(w / .8)), k = (w - .1) / n, z = D / 2, out = [bulk(w, .92, D), bulk(w + .12, .07, d, [0, .92, 0]), plank(w - .04, .09, D - .02, [0, 0, 0], NOGAL), slab(w - .06, .80, D - .09, 'cubeta', {at: [0, .09, .012], tint: '#b9814f', ink: false}), ...boards(2, w + .14, .07, d + .02, [0, .92, 0], MIEL, 0), plank(w + .05, .045, d - .04, [0, .875, 0], NOGAL)];
      for (let i = 0; i <= n; i++) out.push(plank(.10, .79, .05, [-(w - .1) / 2 + i * k, .09, z - .015], ROBLE)); for (const y of [.09, .775]) out.push(plank(w - .03, .10, .04, [0, y, z - .018], ROBLE)); for (let i = 0; i < n; i++) out.push(slab(k - .20, .44, .02, 'mango', {at: [-(w - .1) / 2 + (i + .5) * k, .26, z - .024], tint: i % 2 ? '#e2ab78' : '#d39b69'}));
      for (const m of [-1, 1]) out.push(plank(.05, .79, D - .03, [m * (w / 2 - .035), .09, 0], ROBLE)); return out; }),
    /* Mesa: la chica lleva cuatro patas torneadas; la larga, dos caballetes con su travesaño y cuñas. Arriba, tablas corridas. */
    table: build('table', o => { const w = o.w || 1.5, d = o.d || .8, legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]], out = [bulk(w, .07, d, [0, .7, 0]), ...legs.map(([i, j]) => bulk(.09, .7, .09, [i * (w / 2 - .1), 0, j * (d / 2 - .1)])), ...boards(w > 1.3 ? 4 : 3, w, .055, d, [0, .715, 0], MIEL)];
      if (w <= 1.3) out.push(...legs.flatMap(([i, j]) => put([turned(.63, .05)], {x: i * (w / 2 - .11), z: j * (d / 2 - .11)})), ...[-1, 1].flatMap(m => [plank(w - .16, .09, .03, [0, .625, m * (d / 2 - .09)], ROBLE), plank(.03, .09, d - .16, [m * (w / 2 - .09), .625, 0], ROBLE)]));
      else { const x = w / 2 - .22; for (const m of [-1, 1]) out.push(plank(.10, .07, d - .06, [m * x, 0, 0], NOGAL), stick([m * x, .06, -.05], [m * x, .66, -d / 2 + .14], .07, 'mango', {h: .09, tint: ROBLE}), stick([m * x, .06, .05], [m * x, .66, d / 2 - .14], .07, 'mango', {h: .09, tint: ROBLE}), plank(.10, .07, d - .14, [m * x, .645, 0], NOGAL), plank(.045, .13, .055, [m * (x + .10), .22, 0], NOGAL)); out.push(plank(w - .18, .08, .05, [0, .25, 0], ROBLE)); }
      return out; }),
    // Banquito de tres patas abiertas.
    stool: build('stool', () => ([lathe([[.12, .385, 'mango'], [.195, .395], [.205, .425], [.185, .45, 'corte'], [0, .445]], {n: 10, turns: 2, tint: MIEL, ink: [2]}), ...[0, 1, 2].map(i => { const a = i / 3 * TAU + .5; return stick([sin(a) * .20, 0, cos(a) * .20], [sin(a) * .10, .40, cos(a) * .10], .042, 'mango', {tint: ROBLE}); }), ...[0, 1, 2].map(i => { const a = i / 3 * TAU + .5, b = a + TAU / 3; return stick([sin(a) * .16, .16, cos(a) * .16], [sin(b) * .16, .16, cos(b) * .16], .022, 'mango', {tint: NOGAL, ink: false}); })])),
    /* Banca corrida: dos tablas, patas en tijera y travesaño. respaldo: la de capilla, con costados y tablero atrás (−z). */
    banca: build('banca', o => { const w = o.w || 1.5, x = w / 2 - .14, out = [bulk(w, .06, .34, [0, .39, 0]), ...[-1, 1].map(m => bulk(.08, .39, .28, [m * x, 0, 0])), ...boards(2, w, .05, .34, [0, .40, 0], MIEL, 0)];
      if (o.respaldo) { for (const m of [-1, 1]) out.push(C.skin(F.solid([.5, -.5].map(k => [[-.31, 0], [.18, 0], [.18, .40], [.10, .52], [-.14, .60], [-.23, .94], [-.32, .96]].map(([b, y]) => [m * (w / 2 - .02) + k * .055, y, b])).flatMap((A, i, l) => i ? [A, ...A.map((_, q) => { const r = (q + 1) % A.length; return [l[0][q], l[0][r], A[r], A[q]]; })] : [A]), {ghost: true, tint: ROBLE}), 'mango')); out.push(plank(w - .06, .05, .14, [0, .40, -.22], MIEL), ...[.72, .55, .38, .21].map((y, i) => plank(w - .06, .165, .03, [0, y, -.28], mix(MIEL, 1 - i * .05))), plank(w + .02, .04, .09, [0, .90, -.28], NOGAL)); }
      else { for (const m of [-1, 1]) out.push(stick([m * (x + .05), 0, -.17], [m * x, .40, -.08], .055, 'mango', {tint: ROBLE}), stick([m * (x + .05), 0, .17], [m * x, .40, .08], .055, 'mango', {tint: ROBLE}), plank(.05, .05, .24, [m * (x + .02), .17, 0], NOGAL)); out.push(plank(w - .30, .05, .035, [0, .175, 0], ROBLE)); }
      return out; }),
    /* Cama: postes con perilla, cabecera de tablas en arco, colchón, almohada mullida y una manta que cuelga a los lados con el doblez de la sábana. Cabecera hacia −z. */
    cama: build('cama', o => { const w = o.w || .95, d = o.d || 2, tint = o.tint || '#7d3f38', X = w / 2 - .035, Z = d / 2 - .035, out = [bulk(w, .2, d, [0, .12, 0]), bulk(w - .08, .14, d - .1, [0, .32, 0]), bulk(w, .95, .07, [0, 0, -Z]), bulk(w, .55, .07, [0, 0, Z])];
      for (const [z, h] of [[-Z, .98], [Z, .56]]) { for (const m of [-1, 1]) out.push(plank(.075, h, .075, [m * X, 0, z], ROBLE), ...put([lathe([[.028, 0, 'mango'], [.046, .03], [.04, .065], [0, .085]], {n: 7, turns: 1, tint: NOGAL, ink: [0]})], {x: m * X, y: h, z})); const n = 4, bw = (w - .15) / n; for (let i = 0; i < n; i++) { const u = (i + .5) / n * 2 - 1, up = (z < 0 ? .14 : .07) * (1 - u * u); out.push(plank(bw - .006, h - .32 + up, .035, [-w / 2 + .075 + (i + .5) * bw, .24, z], mix(MIEL, i % 2 ? .82 : .9))); } }
      for (const m of [-1, 1]) out.push(plank(.045, .17, d - .14, [m * X, .16, 0], ROBLE));
      out.push(skinned([squircle(w - .10, d - .13, .30, .2), squircle(w - .06, d - .10, .38, .2), squircle(w - .10, d - .14, .47, .2)], {tint: HUESO, ink: [2]}), cushion(w * .70, .15, .36, [0, .455, -d / 2 + .30], '#fff8e6'));
      // La manta: un perfil que cubre el colchón y baja a los lados, con ondas en la orilla.
      const z0 = -d * .17, z1 = d / 2 - .10, W = w / 2 + .012, rows = [], q = 9; for (let j = 0; j <= 5; j++) { const z = z0 + (z1 - z0) * j / 5, sag = .012 * sin(j * 2.1), hem = .23 + .025 * sin(j * 1.9 + w * 9); rows.push([[-W - .012, hem], [-W, .43], [-w / 2 + .07, .535], [-w * .18, .60 + sag], [w * .18, .595 - sag], [w / 2 - .07, .535], [W, .43], [W + .012, hem + .02 * sin(j)]].map(([x, y]) => [x, y, z])); }
      const inner = rows.map(r => r.map(([x, y, z]) => [x * .985, y - .02, z])), quilt = (A, B, t, cell = 'tela') => skinned(A.map((r, j) => [...r, ...[...B[j]].reverse()]), {tint: t, cell, ink: [0, A.length - 1], crisp: .15}); out.push(quilt(rows, inner, mix(tint, 1.18)));
      const fold = [z0 - .10, z0 + .13].map(z => rows[0].map(([x, y]) => [x * 1.012, y + .014, z])); out.push(quilt(fold, fold.map(r => r.map(([x, y, z]) => [x * .985, y - .02, z])), HUESO));
      return out; }),
    // Baúl de tapa curva, con cinchos de fierro, chapa de latón y asas.
    baul: build('baul', o => { const w = .88, out = [bulk(.9, .5, .5), plank(w, .05, .48, [0, 0, 0], NOGAL), slab(w - .03, .28, .45, 'cubeta', {at: [0, .05, 0], tint: '#b9814f'})], arc = (r, h, x) => Array.from({length: 7}, (_, i) => { const a = -PI / 2 + i / 6 * PI; return [x, .33 + cos(a) * h, sin(a) * r]; }), lid = (r, h, x0, x1, more) => skinned([arc(r, h, x0), arc(r, h, x1)], {ink: [0, 1], ...more});
      out.push(lid(.235, .185, -w / 2, w / 2, {cell: 'mango', tint: '#d39b69', turns: 3, crisp: .5})); for (const x of [-.32, .32]) out.push(lid(.245, .197, x - .03, x + .03, {cell: 'fierro', tint: '#c9c2ba'}), slab(.06, .33, .475, 'fierro', {at: [x, 0, 0], tint: '#c9c2ba'})); for (const m of [-1, 1]) out.push(stick([m * .455, .20, -.08], [m * .455, .20, .08], .025, 'fierro', {ink: false}));
      out.push(slab(.13, .15, .03, 'laton', {at: [0, .24, .235]}), slab(.03, .05, .035, 'fierro', {at: [0, .27, .24], ink: false})); return out; }),
    // Altar de piedra con dos pilares, paño con sol de latón, cirios encendidos y su libro.
    altar: build('altar', o => { const out = [bulk(2, .95, .8, [0, 0, 0], 'piedra'), bulk(2.2, .08, .95, [0, .95, 0], 'piedra'), stone(2.12, .12, .92, [0, 0, 0], '#a49c90'), stone(1.62, .72, .52, [0, .12, -.03], '#cfc6b5', {ink: false}), ...[-1, 1].flatMap(m => [stone(.30, .70, .66, [m * .83, .12, 0], '#c2b8a7'), stone(.38, .09, .74, [m * .83, .12, 0], '#d8d0c0'), stone(.38, .09, .74, [m * .83, .74, 0], '#d8d0c0')]), stone(2.2, .12, .95, [0, .83, 0], '#ddd5c5'), F.box(0, .95, 0, 2.2, .08, .95, 0, {...rockTint, tint: '#e9e2d2'})];
      out.push(slab(.86, .012, .97, 'tela', {at: [0, 1.031, 0], tint: '#a8453a'}), slab(.86, .62, .014, 'tela', {at: [0, .415, .49], tint: '#a8453a'}), slab(.86, .05, .02, 'laton', {at: [0, .40, .49]}), ...put([lathe([[0, 0, 'laton'], [.13, .002], [.13, .014, 'laton'], [0, .02]], {n: 12, turns: 1, ink: [1]}), ...Array.from({length: 8}, (_, i) => { const a = i / 8 * TAU; return stick([sin(a) * .15, .006, cos(a) * .15], [sin(a) * .22, .006, cos(a) * .22], .03, 'laton', {h: .012, ink: false}); })], {y: .74, z: .492, tip: PI / 2}));
      for (const m of [-1, 1]) for (const [x, h] of [[.80, .30], [.64, .20]]) out.push(...put([lathe([[.06, 0, 'laton'], [.025, .025], [.02, .06], [.05, .075], [.05, .085]], {n: 8, turns: 1, ink: [0]})], {x: m * x, y: 1.03, z: -.1 + (x < .7 ? .16 : 0)}), ...candle(m * x, 1.11, -.1 + (x < .7 ? .16 : 0), h));
      out.push(...[-1, 1].map(m => put([slab(.20, .025, .28, 'tela', {tint: '#f7edd2'}), slab(.21, .012, .30, 'cuero', {at: [0, -.012, 0]})], {x: m * .10, y: 1.075, z: .10})).flat(), slab(.04, .03, .28, 'cuero', {at: [0, 1.05, .10]})); return out; }),
    // Candelabro de hierro de tres brazos curvos.
    velas: build('velas', o => { const iron = {tint: '#8a8078'}, out = [bulk(.2, 1.2, .2, [0, 0, 0], 'piedra'), ...[0, 1, 2].map(i => { const a = i / 3 * TAU; return stick([0, .16, 0], [sin(a) * .22, 0, cos(a) * .22], .035, 'fierro', iron); }), lathe([[.03, .10, 'fierro'], [.045, .16], [.022, .24], [.02, .70], [.04, .74], [.02, .78], [.02, 1.18], [.05, 1.2], [.05, 1.215]], {n: 7, turns: 1, ...iron, ink: [1, 4]})]; for (const m of [-1, 1]) for (const [a, b] of [[[0, .92], [.17, .94]], [[.17, .94], [.27, 1.05]], [[.27, 1.05], [.27, 1.19]]]) out.push(stick([m * a[0], a[1], 0], [m * b[0], b[1], 0], .026, 'fierro', {...iron, ink: false})); for (const [i, x] of [-.27, 0, .27].entries()) out.push(lathe([[.02, 1.18, 'fierro'], [.055, 1.2], [.055, 1.212]], {n: 8, turns: 1, ...iron, ink: [1]}), ...(x ? [] : []), ...candle(0, 1.21, 0, .12 + (i % 2) * .06)); // los platos y las velas se arman al centro y luego se reparten
      const base = out.slice(0, 11), cups = out.slice(11), per = cups.length / 3; return [...base, ...[-.27, 0, .27].flatMap((x, i) => put(cups.slice(i * per, (i + 1) * per), {x}))]; }),
    // Muñeco de práctica: costal relleno amarrado, cabeza de trapo con su cara cosida, mangas con paja y un escudo viejo en el brazo.
    dummy: build('dummy', o => { const straw = [], out = [bulk(.12, 1, .12), F.post(0, .72, 0, .2, .72, {mat: 'paja', hidden: true}, 9, .27), bulk(1.24, .09, .09, [0, 1.255, 0]), F.post(0, 1.46, 0, .1, .3, {mat: 'paja', hidden: true}, 8, .17), lathe([[.17, 0, 'muela'], [.13, .10], [.06, .12]], {n: 8, turns: 1, tint: '#c9bfb2', ink: [0]}), stick([0, .05, 0], [0, 1.5, 0], .10, 'asta', {tint: '#c99a70'}), stick([-.60, 1.30, 0], [.60, 1.30, 0], .075, 'asta', {tint: '#c99a70'})];
      out.push(lathe([[.13, .66, 'costal'], [.20, .72], [.235, .90], [.19, 1.02], [.25, 1.20], [.24, 1.36], [.13, 1.45]], {n: 10, turns: 1, tint: '#e9d3a6', ink: [0, 6], bump: .02}), lathe([[.198, 1.00, 'soga'], [.215, 1.02], [.198, 1.045]], {n: 10, turns: 3, ink: [0, 2]}), lathe([[.09, 1.45, 'costal'], [.145, 1.53], [.155, 1.63], [.11, 1.73], [.045, 1.76], [.075, 1.82]], {n: 9, turns: 1, tint: '#f3e2bd', ink: [0]}), lathe([[.085, 1.445, 'soga'], [.10, 1.46], [.085, 1.48]], {n: 8, turns: 2, ink: []}));
      for (const m of [-1, 1]) { out.push(...put([lathe([[.06, 0, 'costal'], [.085, .06], [.075, .26], [.095, .32]], {n: 7, turns: 1, tint: '#dcc394', ink: [0, 3]})], {roll: -m * PI / 2, x: m * .20, y: 1.30})); for (const a of [-.06, .05]) out.push(stick([a - .03, 1.60, .148], [a + .035, 1.66, .142], .013, 'cuero', {tint: '#5a3524', ink: false}), stick([a + .035, 1.60, .148], [a - .03, 1.66, .142], .013, 'cuero', {tint: '#5a3524', ink: false})); }
      for (const [x, y, z, n, l] of [[.55, 1.30, 0, 5, .16], [-.55, 1.30, 0, 5, .16], [0, .67, 0, 7, .20]]) for (let i = 0; i < n; i++) { const a = i / n * TAU; out.push(stick([x + (x ? 0 : cos(a) * .10), y + (x ? sin(a) * .03 : 0), z + (x ? cos(a) * .03 : sin(a) * .10)], x ? [x + Math.sign(x) * l, y + sin(a) * .08, z + cos(a) * .08] : [cos(a) * .17, y - l * .7, sin(a) * .17], .026, 'heno', {ink: false})); }
      out.push(stick([-.07, 1.555, .15], [.07, 1.555, .15], .012, 'cuero', {tint: '#5a3524', ink: false}), ...put([lathe([[0, 0, 'escudo'], [.25, .015, 'metal'], [.25, .04, 'escudo'], [.05, .07, 'metal'], [0, .10]], {n: 12, turns: 1, ink: [1], disc: .25, tint: '#e2d2c0'})], {tip: PI / 2, x: .44, y: 1.18, z: .06})); return out; }),
    /* Lancha de remos: casco de tracas curvas con proa, borda, cuadernas, bancos y los remos adentro. Proa hacia +z. */
    lancha: build('lancha', o => { const l = o.l || 3.4, k = {tint: '#8a5a38'}, sec = [[-.50, .60, .34], [-.30, .92, .12], [0, 1, .06], [.28, .84, .12], [.44, .44, .24], [.535, .05, .40]], half = .60, out = [F.box(0, -.18, 0, 1.05, .08, l * .8, 0, {mat: 'tabla', hidden: true}), ...[-1, 1].map(m => F.beam([m * .56, .04, -l * .4], [m * .56, .04, l * .4], .07, .42, {mat: 'tabla', hidden: true}))];
      // Media cuaderna: de la quilla a la borda, en cuatro puntos; por dentro va la misma un poco más chica.
      const rib = ([z, w, up], g) => { const top = .27 + up * .55, W = half * w - g, low = -.34 + up * .7 + g; return [[W, top], [W * .93, top * .45 + low * .55], [W * .55, low + .05], [0, low]].flatMap(([x, y], i) => i < 3 ? [[x, y, z * l]] : [[0, y, z * l]]); }, full = (s, g) => { const h = rib(s, g); return [...h, ...h.slice(0, 3).reverse().map(([x, y, z]) => [-x, y, z])]; }, shell = sec.map(s => [...full(s, 0), ...full(s, .035).map(([x, y, z]) => [x, max(y, -.09), z]).reverse()]); // el piso queda arriba del agua
      out.push(skinned(shell, {cell: 'mango', tint: '#a86f4a', turns: 4, crisp: .55})); for (let i = 0; i + 1 < sec.length; i++) for (const m of [-1, 1]) { const a = rib(sec[i], -.01)[0], b = rib(sec[i + 1], -.01)[0]; out.push(stick([m * a[0], a[1], a[2]], [m * b[0], b[1], b[2]], .07, 'mango', {h: .055, tint: '#e0b184'})); }
      out.push(stick([0, .16, l * .52], [0, .56, l * .555], .07, 'mango', {tint: NOGAL}), plank(.66, .36, .05, [0, .06, -l * .5], NOGAL)); for (const [z, w] of [[-.30, .98], [.02, 1.10], [.27, .90]]) out.push(plank(w, .045, .24, [0, .13, z * l], MIEL)); for (const z of [-.18, .14]) out.push(plank(.86, .03, .06, [0, -.09, z * l], NOGAL, {ink: false}));
      for (const m of [-1, 1]) out.push(stick([m * .16, .20, -l * .36], [m * .22, .21, l * .20], .035, 'asta'), put([slab(.13, .02, .46, 'mango', {tint: MIEL})], {x: m * .235, y: .20, z: l * .20 + .22, yaw: m * .06})[0]); return out; }),
    /* Pino: tronco derecho y faldas de rama en punta, cada una girada sobre la otra. La nieve se le junta encima sola. */
    pino: o => { const R = F.dice('pino' + (o.seed || 1)), h = o.h || 6, g = o.y ?? o.ground(o.x, o.z).y, r = o.r || .2, leaf = {mat: 'hoja', ghost: true, veil: true}, n = h > 6.4 ? 5 : 4, out = [F.post(o.x, g - .3, o.z, r * 1.2, h * .5 + .3, {mat: 'corteza', tint: '#6a4c36', grip: o.limb ? 'tronco' : undefined}, 7, r * .6)];
      for (let i = 0; i < n; i++) { const k = i / n, y0 = g + h * (.17 + k * .66), y1 = g + h * min(1, .17 + k * .66 + .40 - k * .08), rr = h * .235 * (1 - k * .74), spin = R() * TAU, m = 8, low = Array.from({length: m * 2}, (_, j) => { const a = spin + j / (m * 2) * TAU, q = rr * (j % 2 ? .72 : R.between(.94, 1.08)); return [o.x + cos(a) * q, y0 + (j % 2 ? h * .045 : 0), o.z + sin(a) * q]; }), tip = [o.x + R.between(-.03, .03) * h * .3, y1, o.z], core = [o.x, y0 + h * .07, o.z]; out.push(F.solid([...low.map((p, j) => [p, low[(j + 1) % low.length], tip]), ...low.map((p, j) => [low[(j + 1) % low.length], p, core])], {...leaf, tint: ['#2f5a41', '#386849', '#2a5040', '#417350'][(i + (o.seed || 0)) % 4]})); } return out; },
    // Red puesta a secar entre dos palos, con sus corchos. La malla son puros trazos.
    red_seca: build('red_seca', o => { const w = o.w || 2.6, h = 1.5, n = 11, m = 6, P = (i, j) => { const u = i / n, v = j / m, sag = sin(u * PI) * .22; return [-w / 2 + u * w, h - sag * (1 - v * .5) - v * (h - .30 - sag * .4), .04 + sin(v * PI) * .14]; }, edges = []; for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) { if (i < n) edges.push([P(i, j), P(i + 1, j + 1)]); if (i) edges.push([P(i, j), P(i - 1, j + 1)]); } for (let i = 0; i < n; i++) edges.push([P(i, m), P(i + 1, m)]);
      const web = plank(.03, .03, .03, P(0, 0), NOGAL); web.edges = edges; return [bulk(w + .1, 1.0, .12), ...[-1, 1].flatMap(s => [stick([s * w / 2, -.2, 0], [s * w / 2, h + .12, 0], .075, 'asta'), stick([s * w / 2, .02, -.42], [s * w / 2, 1.0, 0], .05, 'asta')]), ...Array.from({length: n}, (_, i) => stick(P(i, 0), P(i + 1, 0), .028, 'soga', {ink: false})), web, ...[1, 3, 5, 7, 9].map(i => { const p = P(i, 0); return slab(.09, .07, .06, 'corcho', {at: [p[0], p[1] - .035, p[2]]}); })]; }),
    // Rollo de soga y noray: donde se amarra un barco.
    soga: build('soga', () => (Array.from({length: 3}, (_, i) => lathe([[.20 - i * .02, i * .065, 'soga'], [.27 - i * .02, i * .065 + .02], [.27 - i * .02, i * .065 + .055], [.20 - i * .02, i * .065 + .07], [.17 - i * .02, i * .065 + .04]], {n: 12, turns: 6, ink: [1]})))),
    noray: build('noray', () => ([F.post(0, 0, 0, .15, .55, {mat: 'metal', hidden: true}, 8), lathe([[.20, 0, 'fierro'], [.15, .06], [.11, .14], [.12, .38], [.20, .44], [.19, .52], [0, .55]], {n: 10, turns: 1, ink: [0, 4]}), lathe([[.125, .20, 'soga'], [.17, .22], [.17, .27], [.125, .29]], {n: 10, turns: 4, ink: []}), lathe([[.122, .28, 'soga'], [.16, .30], [.16, .34], [.122, .36]], {n: 10, turns: 4, ink: []})]))
  };
  // Un estante lleva fondo de tablas, cornisa y zócalo; las repisas y la mercancía siguen en su sitio.
  const shelf = build('estante', o => { const w = o.w || 1.6, h = o.h || 1.9, n = max(3, round(w / .42)); return [...Array.from({length: n}, (_, i) => plank((w - .08) / n - .006, h - .14, .02, [-(w - .08) / 2 + (i + .5) * (w - .08) / n, .06, -.155], i % 2 ? '#a9795a' : '#9a6c4f', {ink: false})), plank(w + .10, .06, .42, [0, h - .02, 0], ROBLE), plank(w + .02, .10, .05, [0, h - .12, .15], ROBLE), plank(w + .04, .09, .36, [0, 0, 0], NOGAL)]; });

  /* La fragua lleva muro atrás, campana de piedra con su tiro y un fuelle al costado. El fuego queda libre al frente (+z), donde se trabaja. */
  const forge = build('fragua', () => {
    const S = {...rockTint, tint: '#8f877b'}, frustum = (y0, y1, a, b) => { const q = ([w, d, z], y) => [[-w / 2, y, z - d / 2], [w / 2, y, z - d / 2], [w / 2, y, z + d / 2], [-w / 2, y, z + d / 2]], A = q(a, y0), B = q(b, y1); return F.solid([A, B, ...A.map((_, i) => [A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]])], S); };
    const out = [bulk(1.5, .75, .2, [0, .85, -.40], 'piedra'), stone(1.5, .75, .18, [0, .85, -.41], '#8f877b'), ...[-1, 1].map(m => stone(.18, .75, .34, [m * .66, .85, -.24], '#8f877b')), stone(1.62, .11, .82, [0, 1.58, -.14], '#a49c90'), frustum(1.69, 2.55, [1.5, .72, -.14], [.56, .46, -.24]), stone(.56, 1.0, .46, [0, 2.55, -.24], '#8f877b'), stone(.70, .11, .60, [0, 3.50, -.24], '#a49c90')];
    // Fuelle: dos tapas de madera, el cuero plegado en medio y la boquilla hacia las brasas.
    const pear = (y, k) => [[-.03, .30], [.03, .30], [.13, .16], [.19, -.04], [.15, -.22], [.05, -.30], [-.05, -.30], [-.15, -.22], [-.19, -.04], [-.13, .16]].map(([x, z]) => [x * k, y, z * k]);
    out.push(...put([skinned([pear(0, 1), pear(.035, 1)], {cell: 'mango', tint: ROBLE, ink: [0, 1], crisp: 1}), skinned([pear(.035, .94), pear(.08, 1.04), pear(.12, .90), pear(.16, 1.0), pear(.20, .92)], {cell: 'cuero', tint: '#c98a5e', ink: [1, 3], caps: false}), skinned([pear(.20, 1), pear(.235, 1)], {cell: 'mango', tint: ROBLE, ink: [0, 1], crisp: 1}), stick([0, .22, -.28], [0, .26, -.52], .04, 'mango', {tint: MIEL})], {x: -.98, y: .56, z: -.12, yaw: PI / 2 - .25}), ...[-.18, .14].flatMap(z => [stick([-1.10, 0, z - .1], [-1.02, .56, z - .12], .06, 'mango', {tint: ROBLE}), stick([-.84, 0, z - .1], [-.90, .56, z - .12], .06, 'mango', {tint: ROBLE})])); return out;
  });

  /* Chimenea de la casa. El fuego mira hacia +x; atrás se recarga en el muro, a «gap» metros. high: del piso al techo.
   * rise: además sube como tiro por los pisos de arriba (lista de alturas). */
  function hearth({x, y, z, yaw = 0, gap = .78, high = 2.7, rise = [], tint = PIEDRA}) {
    return put(once(['hogar', gap, high, rise.map(r => r.toFixed(3)), tint].join('|'), () => {
    const f = .55, b = -gap, w = 1.02, S = more => ({...rockTint, tint, ...more}), len = f - b, mid = (f + b) / 2, out = [bulk(len, 1.5, .8, [mid, 0, 0], 'piedra')];
    out.push(...[-1, 1].map(m => F.box(mid, 0, m * .39, len, 1.02, .24, 0, S())), F.box(b + .12, 0, 0, .24, 1.02, .60, 0, S({tint: '#4a3f39', ink: false})), F.box(mid - .06, .005, 0, len - .02, .06, .60, 0, S({tint: '#5a4e47', ink: false})), F.box(mid, .98, 0, len, .20, w, 0, S({tint: mix(tint, .95)})), F.box(f + .16, 0, 0, .34, .05, 1.10, 0, S({tint: mix(tint, 1.06)})));
    // Dovelas del arco y repisa de viga con lo de la casa.
    out.push(...[-1, 0, 1].map(m => F.box(f + .02, .80 + (m ? 0 : .02), m * .20, .05, .20 + (m ? 0 : .03), .19, 0, S({tint: mix(tint, m ? 1.1 : 1.2)}))), plank(.34, .09, w + .20, [f - .06, 1.18, 0], NOGAL), ...put(C.goods('vasija'), {x: f - .06, y: 1.27, z: -.36, size: .8}), ...candle(f - .04, 1.27, .34, .13), ...candle(f - .08, 1.27, .24, .08));
    const top = high - .02, q = (lx, lz, yy) => [[b, yy, -lz], [b + lx, yy, -lz], [b + lx, yy, lz], [b, yy, lz]], A = q(len - .10, w / 2 - .06, 1.27), B = q(.62, .30, min(top, 2.35)); out.push(F.solid([A, B, ...A.map((_, i) => [A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]])], S({tint: mix(tint, 1.03)}))); if (top > 2.36) out.push(F.box(b + .31, 2.35, 0, .62, top - 2.35, .60, 0, S()));
    for (const r of rise) out.push(F.box(b + .16, r, 0, .30, high - .03, .60, 0, S()), F.box(b + .18, r, 0, .36, .12, .68, 0, S({tint: mix(tint, 1.08)})));
    // Leños sobre morillos, brasas y tres lenguas de fuego.
    out.push(...[-.17, .17].map(k => stick([f - .16, .10, k], [f - .62, .10, k], .035, 'fierro', {ink: false})), lathe([[.24, .055, 'brasas'], [.15, .11], [0, .13]], {n: 8, turns: 1, smooth: false}));
    const fire = put([...put(C.log(.50, .06, '#c9a78c'), {y: .12, x: -.06, yaw: .06}), ...put(C.log(.48, .055, '#b8967c'), {y: .12, x: .09, yaw: -.10}), ...put(C.log(.42, .05, '#c9a78c'), {y: .22, x: .01, yaw: .35}), ...[[0, .34, 1], [-.12, .24, .8], [.12, .27, .85]].map(([k, h, s]) => put([lathe([[.05 * s, 0, 'brasas'], [.075 * s, h * .3], [.035 * s, h * .7], [0, h]], {n: 6, turns: 1, tint: '#fff1c2', smooth: false})], {x: 0, y: .22, z: k})).flat()], {x: f - .38}); out.push(...put([out.pop()], {x: f - .38}), ...fire);
    return out;
    }), {x, y, z, yaw});
  }

  /* Escalera pegada al muro del fondo. steps: los bloques por los que se sube (chocan igual que antes). Encima van huellas con vuelo; al frente, zanca, tablero con su puertita, pilarotes y pasamanos.
   * Medidas de la casa sin girar: baja de x0 hacia −x, n escalones de run × rise, del muro (zb) al frente (zf). */
  function stairs({x0, run, rise, n, zb, zf, base, tint = ROBLE, aire = false}) { // aire: sube sobre otra escalera y por debajo queda libre
    return put(once(['escalera', x0, run, rise, n, zb, zf, tint, aire].join('|'), () => {
    const out = [], X = i => x0 - i * run, Y = i => i * rise, wide = zf - zb, zm = (zf + zb) / 2;
    for (let i = 0; i < n; i++) out.push(plank(run + .045, .045, wide + .03, [X(i + .5) + (i ? .02 : 0), Y(i + 1) - .02, zm + .015], i % 2 ? MIEL : mix(MIEL, .93)));
    // Zanca: una tabla inclinada por escalón, corrida, y el pasamanos con sus balaustres.
    const slope = (a, b, dy) => [[X(a), Y(a) + dy, zf + .035], [X(b), Y(b) + dy, zf + .035]]; { const [a, b] = slope(.1, n, .05); out.push(stick(a, b, .05, 'mango', {h: .24, tint})); } { const [a, b] = slope(.35, n - .2, 1.0); out.push(stick(a, b, .075, 'mango', {h: .065, tint: NOGAL})); } for (let i = 1; i < n - 1; i += 2) out.push(stick([X(i + .5), Y(i + 1), zf + .035], [X(i + .5), Y(i + .5) + .97, zf + .035], .035, 'mango', {tint, ink: i % 4 === 1}));
    for (const [i, h] of [[.15, 1.12], [n - .25, 1.0]]) out.push(plank(.10, h + (i > 1 ? rise * .5 : .1), .10, [X(i), Y(Math.floor(i)), zf + .035], NOGAL), ...put([lathe([[.03, 0, 'mango'], [.06, .035], [.05, .085], [0, .105]], {n: 7, turns: 1, tint, ink: []})], {x: X(i), y: Y(Math.floor(i)) + h + (i > 1 ? rise * .5 : .1), z: zf + .035}));
    // Cerrar el hueco entre peldaños y pasamanos con un sólido inclinado.
    // Su cara de arriba coincide con el pasamanos y no sirve de piso.
    const railSide = offset => [
      [X(.15), aire ? -.1 : 0, zf + .035 + offset],
      [X(n), Y(n) - .04, zf + .035 + offset],
      [X(n), Y(n) + 1.033, zf + .035 + offset],
      [X(.15), Y(.15) + 1.033, zf + .035 + offset]
    ];
    const a = railSide(-.0375), b = railSide(.0375);
    out.push(F.solid([a, b, ...a.map((p, i) => {
      const j = (i + 1) % a.length;
      return [p, a[j], b[j], b[i]];
    })], {hidden: true, climbable: false, walkable: false}));
    // La puertita de la alacena, donde ya hay altura.
    const dx = X(n - 2.6), dw = .66, dh = min(1.45, Y(n - 4.4) - .12); if (dh > .8 && !aire) { for (let i = 0; i < 3; i++) out.push(plank(dw / 3 - .006, dh, .025, [dx + (i - 1) * dw / 3, Y(0) + .04, zf + .016], i % 2 ? '#e2ab78' : '#d39b69')); for (const y of [.18, dh - .26]) out.push(slab(dw * .8, .05, .015, 'fierro', {at: [dx - .04, Y(0) + .04 + y, zf + .032], ink: false})); out.push(slab(.04, .09, .035, 'laton', {at: [dx + dw / 2 - .08, dh * .52, zf + .035]}), plank(dw + .14, .07, .045, [dx, dh + .04, zf + .02], NOGAL), ...[-1, 1].map(m => plank(.07, dh + .04, .045, [dx + m * (dw / 2 + .035), 0, zf + .02], NOGAL))); }
    return out;
    }), {y: base});
  }
  return {things, shelf, forge, hearth, stairs, skinned, melt};
});
