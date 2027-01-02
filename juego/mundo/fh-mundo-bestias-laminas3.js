/* Lumen · tercera tanda de cuerpos calcados de sus láminas: cangrejo gigante, gelatina ocre y pudín negro, con sus skins y
 * piezas sueltas. Medidas en píxeles de cada lámina: [x desde el centro, altura, z hacia delante]; k los pasa a metros.
 * Conservan sus nombres de siempre. Usa los motores de fh-mundo-bestias-laminas.js y -laminas2.js, que se cargan antes. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  factory(node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo, node ? require('./fh-mundo-bestias-laminas.js') : root.FHMundoBestiasLaminas,
    node ? require('./fh-mundo-bestias-laminas2.js') : root.FHMundoBestiasLaminas2);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (B, L, H) {
  'use strict';
  const {sin, cos, abs, min, max, sqrt, PI} = Math, TAU = PI * 2, {clamp, ease, mix, arc} = B;
  const {kit, make, SIDE, add, lerp, unit, cross, hash} = L, {hull, ball, mark} = H;
  // Pieza suelta: se dibuja con las mismas herramientas y medidas que el cuerpo, colgada de un hueso.
  const piece = (k, hueso, draw, on = true) => ({hueso, on, make: M => draw(kit(M, k, true, false), 0)});

  /* ================ CANGREJO GIGANTE: caparazón verde azulado de borde en picos, panza azul, una pinza enorme (la derecha). */
  const CR = {top: '#2b7c8c', top2: '#1f6478', rim: '#4fc9a4', under: '#222f5e', under2: '#31457a', leg: '#22707f', leg2: '#1b5568', tip: '#1c2452', mint: '#63d2ac', claw: '#f3ddbc', claw2: '#d9bd98', maw: '#2a2430',
    eye: '#fdbb0c', glint: '#fff6d2', stalk: '#1d7a78', shell: '#d9c9ac', shell2: '#b6a58c', hole: '#4a3a34', coral: '#f0685a', coral2: '#c94a48'};
  const CK = .0029;
  const HIPS = [[145, 62, 272, 76, 322, 172], [135, 12, 300, 14, 372, 68], [128, -40, 292, -62, 362, -74], [108, -85, 242, -140, 298, -205]];
  const CRAB = {
    soft: false, k: CK, gait: {stride: .46, duty: .6, lift: .10, far: .2}, beat: 7,
    legs: SIDE.flatMap((m, s) => HIPS.map(([hx, hz, kx, kz, tx, tz], i) => ({front: i < 2, phase: ((i + s) % 2) * .5,
      pts: [[m * hx, 162, hz], [m * kx, 208, kz], [m * (tx - 20), 86, tz * .95], [m * tx, 5, tz]]}))),
    bones(bone) {
      const body = bone('cuerpo', [0, 190, 0]), eyes = SIDE.map(m => bone(m > 0 ? 'ojo_i' : 'ojo_d', [m * 52, 262, 78], body));
      const big = bone('brazo_d', [-132, 178, 72], body), bigHand = bone('pinza_d', [-232, 205, 95], big), bigUp = bone('dedo_d', [-262, 250, 165], bigHand);
      const small = bone('brazo_i', [122, 168, 88], body), smallHand = bone('pinza_i', [132, 150, 145], small), smallUp = bone('dedo_i', [112, 150, 178], smallHand);
      return {body, eyes, big, bigHand, bigUp, small, smallHand, smallUp};
    },
    mesh(K, P, {legs}) {
      const f = K.fine, body = P.body, n = f ? 24 : 14;
      // contorno del caparazón visto desde arriba: picudo a los lados
      const OUT = [[0, 128], [62, 126], [118, 108], [158, 76], [206, 28], [166, 6], [172, -38], [122, -92], [66, -122], [0, -132]];
      const all = [...OUT, ...OUT.slice(1, -1).reverse().map(([x, z]) => [-x, z])];
      const at = a => { const u = a * all.length, i = Math.floor(u) % all.length, t = u - Math.floor(u), p = all[i], q = all[(i + 1) % all.length]; return [mix(p[0], q[0], t), mix(p[1], q[1], t)]; };
      const ring = (s, y, wob = 0) => Array.from({length: n + 1}, (_, i) => { const [x, z] = at((i % n) / n); return [x * s, y + wob * (i % 2), z * s]; });
      const out = (y = 0) => i => { const [x, z] = at((i + .5) / n); return [x / 200, y, z / 140]; };
      const tops = [ring(1, 232), ring(.84, 268, 7), ring(.55, 292, -6), ring(.22, 303, 4), ring(.01, 306)];
      for (let r = 0; r < 4; r++) K.band(body, tops[r], tops[r + 1], r % 2 ? CR.top2 : CR.top, out(1.1), 1, true);
      const unders = [ring(1, 232), ring(.97, 208), ring(.78, 150, 6), ring(.48, 122), ring(.01, 114)];
      K.band(body, ring(1.015, 236), ring(1.035, 218, -7), CR.rim, out(.3), 1, true);
      for (let r = 0; r < 4; r++) K.band(body, unders[r], unders[r + 1], r % 2 ? CR.under2 : CR.under, out(r ? -.8 : 0), 1, true);
      // borde en picos: cada diente es una pieza suelta que cuelga del filo
      const teeth = f ? 18 : 12;
      for (let i = 0; i < teeth; i++) { const a = i / teeth, [x0, z0] = at(a), [x1, z1] = at((a + 1 / teeth) % 1), [xm, zm] = at((a + .5 / teeth) % 1), dir = unit([xm / 200, .25, zm / 140]);
        const w = hash(i * 5 + 1); K.plate(body, [[x0 * 1.035, 228, z0 * 1.035], [xm * 1.06, 196 + w * 22, zm * 1.06], [x1 * 1.035, 228, z1 * 1.035]], dir, 6, CR.rim, {edge: CR.rim});
        if (i % 2) K.plate(body, [[x0, 234, z0], [xm * .93, 250 + w * 20, zm * .93], [x1, 234, z1]], [xm / 200, 1.2, zm / 140], 5, CR.rim, {edge: CR.rim}); }
      // placas de la panza
      for (const [x, y, z, w, h] of [[0, 178, 124, 44, 34], [-78, 172, 98, 30, 30], [78, 172, 98, 30, 30], [0, 136, 100, 36, 20]]) K.plate(body, [[x - w, y + h * .4, z], [x - w * .6, y - h, z], [x + w * .6, y - h, z], [x + w, y + h * .4, z], [x, y + h, z + 4]], [x / 200, -.15, 1], 12, CR.under2, {bulge: 9, edge: CR.tip});
      for (const m of SIDE) K.tube(body, [[m * 10, 196, 128, 5], [m * 22, 160, 138, 2]], f ? 5 : 3, CR.claw2);
      // ojos en tallos, sin pupila
      P.eyes.forEach((id, i) => { const m = SIDE[i];
        K.tube(id, [[m * 52, 262, 78, 14], [m * 60, 305, 86, 11], [m * 68, 340, 92, 12]], f ? 7 : 5, CR.stalk);
        ball(K, id, [m * 70, 362, 94], [21, 33, 19], CR.eye, 6, 10);
        ball(K, id, [m * 63, 376, 111], [5, 8, 3], CR.glint, 3, 6, {ink: 0}); });
      // pinza enorme
      K.tube(P.big, [[-118, 180, 62, 27], [-170, 196, 66, 34], [-196, 198, 72, 24]], f ? 8 : 5, CR.under);
      K.tube(P.big, [[-200, 198, 74, 30], [-232, 206, 92, 40]], f ? 8 : 5, CR.under2);
      hull(K, P.bigHand, [[-228, 205, 78, 30, 30], [-272, 228, 104, 74, 72], [-282, 232, 140, 92, 88], [-262, 222, 180, 70, 66], [-232, 214, 205, 30, 30]], f ? 8 : 5, f ? 12 : 8,
        (u, th) => sin(th) > .45 ? (u < .5 ? CR.top : CR.leg) : sin(th) > -.1 && cos(th) < 0 ? CR.under2 : CR.under);
      // borde claro donde nacen los dedos
      for (const [x, y, z] of [[-318, 282, 150], [-268, 306, 165], [-215, 282, 180]]) K.rock(P.bigHand, [x, y, z], [26, 14, 30], CR.rim, x, .12, .6);
      const finger = (bone, path, teeth, side) => {
        K.tube(bone, path, f ? 7 : 5, CR.claw, {paint: (p, i) => i < 1 ? CR.claw2 : CR.claw});
        for (const t of teeth) K.cone(bone, [t[0], t[1], t[2]], [t[0] + side[0] * 1.35, t[1] + side[1] * 1.35, t[2] + side[2]], 15, CR.claw, 4, .5);
      };
      finger(P.bigUp, [[-296, 262, 150, 46, 32], [-232, 292, 202, 44, 32], [-158, 264, 248, 30, 24], [-104, 208, 270, 16, 13], [-86, 160, 272, 2]], [[-232, 264, 206], [-190, 254, 232], [-148, 234, 252], [-116, 204, 265]], [6, -28, 0]);
      finger(P.bigHand, [[-300, 180, 150, 48, 28], [-250, 126, 198, 40, 24], [-184, 88, 232, 27, 18], [-108, 78, 252, 3]], [[-248, 148, 200], [-210, 120, 220], [-170, 104, 236]], [10, 27, 0]);
      K.disc(P.bigHand, [-242, 208, 208], [.35, -.1, 1], 44, 36, CR.maw, 4, f ? 10 : 6, .2);
      // pinza chica
      K.tube(P.small, [[112, 170, 84, 17], [134, 168, 112, 21], [134, 156, 138, 16]], f ? 7 : 4, CR.leg2);
      hull(K, P.smallHand, [[134, 154, 132, 16, 16], [132, 148, 156, 32, 30], [120, 140, 178, 22, 22]], f ? 5 : 3, f ? 10 : 6, (u, th) => sin(th) > .2 ? CR.leg : CR.under);
      finger(P.smallUp, [[122, 154, 176, 15, 12], [102, 140, 196, 10, 9], [82, 112, 204, 1]], [[106, 132, 194]], [-3, -11, 0]);
      finger(P.smallHand, [[120, 128, 176, 14, 10], [106, 108, 192, 9, 7], [84, 100, 202, 1]], [[108, 118, 188]], [-3, 11, 0]);
      // patas: tramos hinchados con anillos claros en las coyunturas y punta azul
      for (const Q of legs) {
        const [a, b, c, d] = Q.px, [i0, i1, i2] = Q.ids, s = f ? 7 : 4;
        K.tube(i0, [[...a, 15], [...lerp(a, b, .45), 20], [...lerp(a, b, .9), 13]], s, CR.leg2);
        K.tube(i0, [[...lerp(a, b, .84), 15.5], [...lerp(a, b, 1.05), 10]], s, CR.mint);
        K.tube(i1, [[...lerp(b, c, -.04), 12], [...lerp(b, c, .35), 20], [...lerp(b, c, .9), 11]], s, CR.leg);
        K.tube(i1, [[...lerp(b, c, .82), 13], [...lerp(b, c, 1.04), 9]], s, CR.mint);
        K.tube(i2, [[...c, 12], [...lerp(c, d, .45), 12], [...d, 1.5]], s, CR.tip, {paint: (p, i) => i === 0 ? CR.leg : CR.tip});
        if (f) K.tube(i2, [[...add(lerp(c, d, 0), [0, 0, 1], 12), 6], [...add(lerp(c, d, .55), [0, 0, 1], 12), 1]], 4, CR.mint, {ink: 0});
      }
    },
    pose(ctx, P) {
      const {g, t, go, creep, rot, move, dead} = ctx, live = 1 - dead, up = g.claws || 0;
      ctx.lift = -.27 * dead;
      move(P.body, 0, 5 * sin(t * 1.8) * live + 6 * go * sin(creep * 2) - (g.crouch || 0) * 40, g.z || 0);
      rot(P.body, (g.pitch || 0) + .05 * dead, 0, (g.roll || 0) + .03 * go * sin(creep) + .10 * dead);
      P.eyes.forEach((id, i) => rot(id, (g.ears || 0) + .08 * sin(t * 1.3 + i * 2) * live + dead * 1.15, 0, SIDE[i] * (.07 * sin(t * .9) * live - dead * .55)));
      for (const [arm, hand, finger, m, s] of [[P.big, P.bigHand, P.bigUp, -1, 1], [P.small, P.smallHand, P.smallUp, 1, .55]]) {
        const idle = .04 * sin(t * 1.4 + m) * live;
        rot(arm, -up * .45 * s + idle - .30 * s * dead, m * (-(g.sweep || 0) * .45 * s + dead * .30), 0);
        rot(hand, -up * .18 * s + (g.chop || 0) * s - .20 * s * dead, -m * (g.sweep || 0) * .18 * s, 0);
        rot(finger, -(g.open || 0) * .7 * s - .12 * max(0, sin(t * 1.1 + m * 2)) * live + .02 * dead);
      }
    }
  };
  // percebes huecos y una rama de coral sobre su costado izquierdo
  const barnacle = (K, x, y, z, r, h, tilt = 0) => {
    K.tube(0, [[x, y, z, r * 1.15], [x + tilt * h * .4, y + h * .6, z, r * .95], [x + tilt * h, y + h, z, r * .62]], 8, CR.shell, {paint: (p, i, a) => a > 3.4 ? CR.shell2 : CR.shell});
    K.disc(0, [x + tilt * h * 1.06, y + h * 1.07, z], [tilt, 1, .1], r * .45, r * .45, CR.hole, -1, 8, 0);
  };
  const CRAB_PIECES = {
    percebes: piece(CK, 'cuerpo', K => { for (const b of [[96, 278, 10, 25, 30, .2], [130, 270, 30, 20, 24, .4], [122, 272, -22, 22, 27, .3], [152, 256, 2, 14, 18, .6], [76, 288, 44, 12, 14, 0], [-122, 272, 22, 20, 20, -.4], [-148, 262, -4, 13, 14, -.5]]) barnacle(K, ...b); }),
    coral: piece(CK, 'cuerpo', K => {
      const tw = (a, b, r0, r1) => K.tube(0, [[...a, r0], [...lerp(a, b, .5), (r0 + r1) / 2], [...b, r1]], 5, CR.coral, {paint: (p, i, t) => t > 3.6 ? CR.coral2 : CR.coral});
      tw([118, 268, -42], [134, 326, -46], 13, 10); tw([134, 326, -46], [120, 396, -46], 10, 5); tw([134, 326, -46], [178, 372, -50], 9, 5); tw([178, 372, -50], [210, 402, -50], 5, 3); tw([178, 372, -50], [172, 416, -46], 5, 3);
      tw([128, 352, -46], [98, 378, -44], 6, 3); tw([150, 340, -48], [196, 336, -50], 7, 3); tw([122, 380, -46], [140, 422, -44], 5, 3); tw([196, 390, -50], [224, 376, -50], 4, 2.5); tw([104, 372, -44], [92, 398, -42], 4, 2.5);
      tw([132, 338, -46], [146, 372, 2], 7, 4); tw([146, 372, 2], [140, 398, 12], 4, 2.5); tw([150, 344, -48], [172, 360, -92], 7, 3.5); tw([172, 360, -92], [170, 392, -104], 3.5, 2.5);
    })
  };
  const CRAB_ACTS = {
    atacar: {T: 1.3, hit: .55, at: u => { const up = ease(0, .32, u) * (1 - ease(.42, .55, u)), snap = ease(.42, .55, u) * (1 - ease(.70, 1, u)); return {claws: up, sweep: snap, chop: .18 * snap, open: .85 * ease(.08, .32, u) * (1 - ease(.52, .58, u)), z: -18 * up + 55 * snap, pitch: -.12 * up + .08 * snap}; }},
    golpe: {T: .65, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -45 * k, crouch: .5 * k, pitch: -.14 * k, roll: .10 * sin(t * 28) * (1 - u), claws: .3 * k, ears: .8 * k}; }},
    caer: {T: 1.8, hit: 0, stays: true, at: (u, t) => { const down = ease(.2, .7, u); return {limp: down, claws: .6 * arc(u, 0, .45), open: .4 * down, roll: .08 * sin(t * 22) * arc(u, 0, .35)}; }}
  };

  /* ================ GELATINA OCRE: cúpula ámbar con dos brazos que gotean y huesos a medio digerir. */
  const JE = {body: '#b47a0a', deep: '#8a5606', mid: '#c98e10', light: '#e5ab1d', shine: '#ffd766', drop: '#efb114', bone: '#dcab3e', bone2: '#b88624'};
  const JK = .0029;
  // Un brazo blando: tubo redondo que reparte su peso entre tres huesos.
  // (con tube y no con hull: así el corte no se retuerce en la curva)
  const arm = (K, P, ids, path, color, sides) => K.tube(i => { const u = i / (path.length - 1); return u < .34 ? [P.body, ids[0], clamp(u / .34)] : u < .67 ? [ids[0], ids[1], (u - .34) / .33] : [ids[1], ids[2], clamp((u - .67) / .2)]; }, path, sides, color(0, PI / 2), {paint: (p, i, a) => color(i, a)});
  const drip = (K, bone, x, y, z, len, r, color, shine) => K.tube(bone, [[x, y, z, r * .8], [x, y - len * .45, z + 1, r * .35], [x, y - len * .78, z + 2, r * .85], [x, y - len, z + 2, r * .25]], K.fine ? 7 : 4, color, {paint: (p, i, a) => shine && a > 2 && a < 3.3 && i > 1 ? shine : color});
  const lobes = (a, s) => s * (1 + .09 * sin(a * 7 + .6) + .055 * sin(a * 11 + 2));
  const puddle = (K, body, rows, colors, n, zk = 1) => {
    const ring = (r, y) => Array.from({length: n + 1}, (_, i) => { const a = i % n / n * TAU, q = lobes(a, r); return [sin(a) * q, y, cos(a) * q * zk]; });
    const built = rows.map(([r, y]) => ring(r, y));
    for (let i = 0; i + 1 < built.length; i++) K.band(body, built[i], built[i + 1], colors[i], j => { const a = (j + .5) / n * TAU; return [sin(a) * .4, 1, cos(a) * .4]; }, 1, true);
  };
  const JELLY = {
    soft: true, k: JK, beat: 3,
    bones(bone) {
      const body = bone('cuerpo', [0, 0, 0]), top = bone('lomo', [0, 190, 0], body);
      const a = [bone('brazo_d1', [-175, 250, -45], top), null, null]; a[1] = bone('brazo_d2', [-245, 372, -30], a[0]); a[2] = bone('brazo_d3', [-335, 360, -5], a[1]);
      const b = [bone('brazo_i1', [185, 190, 60], body), null, null]; b[1] = bone('brazo_i2', [270, 190, 100], b[0]); b[2] = bone('brazo_i3', [335, 180, 125], b[1]);
      return {body, top, a, b};
    },
    mesh(K, P) {
      const f = K.fine, n = f ? 15 : 10;
      // charco y falda
      puddle(K, P.body, [[215, 95], [262, 48], [318, 24], [350, 9], [346, 1]], [JE.mid, JE.deep, JE.body, JE.light], f ? 40 : 20);
      // cúpula de caras grandes, como piedra tallada
      const dome = [[242, 40, 0], [204, 140, .16], [180, 232, -.1], [146, 312, .12], [94, 366, -.14], [34, 390, .1]];
      const ring = ([r, y, turn], j) => Array.from({length: n + 1}, (_, i) => { const a = (i % n / n) * TAU + turn, w = 1 + .06 * hash(i % n * 7 + j * 31) - .03; return [sin(a) * r * w * 1.02, y + 12 * (hash(i % n + j * 11) - .5), cos(a) * r * w * .92]; });
      const rows = dome.map(ring), bone = r => r < 2 ? P.body : [P.body, P.top, clamp((r - 1.5) / 2)];
      for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < n; i++) {
        const tone = k => { const h = hash(i * 13 + r * 5 + k * 101); return r > 2 && h > .62 ? JE.light : h > .84 ? JE.light : h < .22 ? JE.deep : h < .45 ? JE.body : JE.mid; };
        const a0 = (i + .5) / n * TAU, out = [sin(a0), .5, cos(a0)], v = (p, c) => K.vert(p, c, bone(r)), c1 = tone(0), c2 = tone(1);
        K.facing(v(rows[r][i], c1), v(rows[r][i + 1], c1), v(rows[r + 1][i + (r % 2)], c1), out); K.facing(v(rows[r + 1][i], c2), v(rows[r + 1][i + 1], c2), v(rows[r][i + 1 - (r % 2)], c2), out);
      }
      K.tube(P.top, [[0, 382, 0, 44, 40], [0, 394, 0, 6, 6]], f ? 10 : 6, JE.light);
      for (const [x, y, z, w, h] of [[-60, 362, 74, 34, 13], [42, 368, 64, 22, 9], [92, 316, 106, 14, 22]]) K.disc(P.top, [x, y, z + 12], [x / 200, .9, .8], w, h, JE.shine, 3, 6, 0);
      // brazo alto (a su derecha) y brazo bajo, los dos con la punta colgando
      arm(K, P, P.a, [[-120, 190, -40, 62, 62], [-184, 262, -45, 42, 40], [-228, 346, -36, 34, 32], [-290, 386, -22, 36, 34], [-344, 362, -8, 37, 35], [-366, 310, 0, 34, 32], [-358, 270, 2, 22, 20], [-354, 252, 2, 4, 4]], (i, a) => a > 1 && a < 2.1 ? JE.light : a > 4 ? JE.body : JE.mid, 10);
      arm(K, P, P.b, [[140, 150, 40, 74, 68], [210, 196, 74, 42, 38], [272, 206, 100, 34, 32], [328, 198, 118, 38, 36], [360, 162, 128, 38, 36], [362, 122, 132, 28, 26], [358, 100, 132, 5, 5]], (i, a) => a > 1 && a < 2.1 ? JE.light : a > 4 ? JE.body : JE.mid, 10);
      for (const [id, x, y, z, w] of [[P.a[1], -290, 412, 0, 26], [P.a[2], -346, 394, 14, 20], [P.b[2], 338, 208, 162, 24], [P.b[1], 252, 232, 118, 18]]) K.disc(id, [x, y, z + 10], [x / 400, .9, .6], w, w * .34, JE.shine, 2, 6, 0);
      drip(K, P.a[2], -370, 285, 6, 110, 16, JE.drop, JE.shine); drip(K, P.a[2], -336, 318, 20, 56, 9, JE.drop);
      drip(K, P.b[2], 352, 112, 136, 70, 15, JE.drop, JE.shine); drip(K, P.b[2], 326, 125, 140, 52, 9, JE.drop);
      // gotas sueltas alrededor del charco
      for (const [x, z, r] of [[-330, 120, 20], [-180, 300, 17], [90, 330, 24], [300, 210, 18], [360, -60, 15], [-355, -110, 16], [-60, -335, 20], [200, -300, 14]]) ball(K, P.body, [x, r * .5, z], [r * 1.25, r * .55, r], JE.light, 4, 8);
    },
    pose({g, t, go, creep, move, rot, grow, dead}, P) {
      const live = 1 - dead, melt = ease(0, 1, dead), pulse = sin(t * 2) * live, ooze = go * sin(creep * 2);
      move(P.body, 0, 0, g.z || 0);
      grow(P.body, 1 + .025 * pulse + .24 * melt - .05 * ooze, 1 - .035 * pulse - .74 * melt + (g.rear || 0) * .10 - (g.crash || 0) * .06, 1 + .025 * pulse + .24 * melt + .07 * ooze);
      rot(P.top, .03 * sin(t * 1.6) * live + (g.lean || 0) * .45 + .06 * ooze, 0, .03 * sin(t * 1.2) * live);
      P.a.forEach((id, i) => rot(id, (g.lean || 0) * .35 + (g.swing || 0) * .18, -(g.swing || 0) * (.55 - i * .1), .045 * sin(t * 1.9 - i * .8) * live - (g.rear || 0) * .18 + .42 * melt));
      P.b.forEach((id, i) => rot(id, -(g.rear || 0) * .25, (g.swing || 0) * (.55 - i * .1), .05 * sin(t * 2.3 - i) * live + (g.rear || 0) * .12 - .30 * melt));
    }
  };
  // dónde está la piel de la cúpula a cierta altura, para pegarle cosas
  const skinAt = (x, y) => { const r = y < 140 ? mix(242, 204, (y - 40) / 100) : y < 232 ? mix(204, 180, (y - 140) / 92) : y < 312 ? mix(180, 146, (y - 232) / 80) : mix(146, 94, (y - 312) / 54); return sqrt(max(900, (r * 1.02) ** 2 - x * x)) * .92; };
  const onSkin = (x, y, m) => [x * m, y, m * (skinAt(x, y) + 9)];
  const JELLY_PIECES = {
    // los huesos se ven a través de la gelatina, por delante y por detrás
    huesos: piece(JK, 'cuerpo', K => { for (const m of [1, -1]) {
      for (const [x0, y0, x1, y1] of [[-78, 276, 46, 240], [-100, 238, 20, 196]]) K.tube(0, Array.from({length: 6}, (_, i) => { const u = i / 5, x = mix(x0, x1, u), y = mix(y0, y1, u) - 16 * sin(u * PI); return [...onSkin(x, y, m), i === 0 || i === 5 ? 3 : 9]; }), 5, JE.bone, {ink: .7});
      K.tube(0, [0, .5, 1].map(u => [...onSkin(mix(-132, 20, u), mix(176, 74, u), m), 13]), 6, JE.bone, {ink: .7});
      for (const [x, y] of [[-146, 174], [-128, 192], [34, 70], [16, 58]]) ball(K, 0, onSkin(x, y, m), [17, 16, 10], JE.bone, 4, 8);
      const c = [88, 160]; ball(K, 0, onSkin(...c, m), [22, 22, 12], JE.bone, 4, 8);
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; K.tube(0, [[...onSkin(...c, m), 11], [...onSkin(c[0] + cos(a) * 44, c[1] + sin(a) * 40, m), 8]], 5, i % 2 ? JE.bone2 : JE.bone, {ink: .6}); }
    } }),
    burbujas: piece(JK, 'cuerpo', K => { for (const m of [1, -1]) for (const [x, y, r] of [[-150, 268, 15], [96, 250, 11], [-35, 168, 12], [150, 110, 13], [-168, 110, 10], [118, 74, 14], [-70, 96, 8], [60, 300, 8], [165, 190, 7]]) {
      ball(K, 0, onSkin(x, y, m), [r, r, r * .45], JE.light, 4, 8); ball(K, 0, add(onSkin(x - r * .3, y + r * .35, m), [0, 0, m], r * .45), [r * .28, r * .28, 2], JE.shine, 3, 5, {ink: 0}); } })
  };
  const JELLY_ACTS = {
    atacar: {T: 1.4, hit: .54, at: u => { const back = ease(0, .32, u) * (1 - ease(.42, .55, u)), hit = ease(.42, .55, u) * (1 - ease(.72, 1, u)); return {rear: back, lean: -.22 * back + .42 * hit, crash: hit, swing: hit - .3 * back, z: 80 * hit}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {lean: -.28 * k, crash: .8 * k, swing: -.22 * sin(t * 22) * (1 - u)}; }},
    caer: {T: 2.0, hit: 0, stays: true, at: u => ({limp: ease(.05, .9, u)})}
  };

  /* ================ PUDÍN NEGRO: una ola casi negra de brillos morados, cuatro tentáculos y las armas que se ha tragado. */
  const PU = {body: '#1e1329', dark: '#150d1d', mid: '#2b1940', light: '#45276a', shine: '#9f55e0', drop: '#3d2258',
    steel: '#b5b0b4', steel2: '#6f6a70', iron: '#8a7f86', wood: '#5a352c', wrap: '#7a4a38'};
  const PK = .0031;
  const ARMS = [
    // [lado, camino]: los de arriba nacen altos; los de abajo, cerca del charco
    [-1, [[-70, 165, 10, 58, 55], [-160, 170, 40, 38, 36], [-215, 240, 50, 30, 28], [-265, 278, 52, 25, 24], [-310, 262, 52, 16, 15], [-318, 228, 52, 4, 4]]],
    [1, [[80, 160, -30, 58, 55], [165, 165, -40, 38, 36], [222, 228, -42, 30, 28], [268, 262, -40, 24, 23], [308, 248, -40, 15, 14], [314, 215, -40, 4, 4]]],
    [-1, [[-110, 70, 50, 70, 60], [-215, 70, 110, 44, 40], [-275, 132, 135, 34, 31], [-330, 154, 140, 27, 25], [-372, 130, 140, 17, 16], [-376, 92, 140, 4, 4]]],
    [1, [[120, 70, 30, 70, 60], [222, 66, 60, 44, 40], [286, 122, 72, 33, 30], [336, 142, 74, 26, 24], [374, 118, 74, 16, 15], [378, 82, 74, 4, 4]]]
  ];
  const PUDDING = {
    soft: true, k: PK, beat: 3,
    bones(bone) {
      const body = bone('cuerpo', [0, 0, 0]), low = bone('base_ola', [0, 120, -70], body), top = bone('cresta', [0, 300, -30], low), lip = bone('labio', [0, 380, 110], top);
      const arms = ARMS.map(([, path], i) => { const a = bone(`tentaculo_${i}_0`, path[1].slice(0, 3), body), b = bone(`tentaculo_${i}_1`, path[2].slice(0, 3), a), c = bone(`tentaculo_${i}_2`, path[3].slice(0, 3), b); return [a, b, c]; });
      // las armas tienen su propio hueso: al derretirse se quedan tendidas
      const sword = bone('espada', [-25, 352, -40], body), axe = bone('hacha', [55, 330, -80], body), metal = bone('metal', [125, 262, -120], body);
      return {body, low, top, lip, arms, sword, axe, metal};
    },
    mesh(K, P) {
      const f = K.fine;
      puddle(K, P.body, [[150, 80], [232, 38], [318, 17], [362, 8], [358, 1]], [PU.body, PU.mid, PU.dark, PU.light], f ? 40 : 20, 1.0);
      const wave = [[0, 10, -108, 292, 250], [0, 62, -112, 232, 220], [0, 140, -130, 190, 170], [0, 232, -114, 146, 126], [0, 316, -56, 112, 86], [0, 374, 38, 104, 60], [0, 378, 140, 96, 46], [0, 335, 215, 78, 32], [0, 292, 238, 44, 16]];
      const wb = u => u < .18 ? [P.body, P.low, u / .18] : u < .45 ? [P.low, P.top, (u - .18) / .27] : u < .62 ? P.top : [P.top, P.lip, clamp((u - .62) / .2)];
      const face = (u, th) => { const h = hash(Math.floor(u * 8 + th * 1.9) * 31 + Math.floor(th * 1.9 - u * 7)); return h > .93 ? PU.light : h > .72 ? PU.mid : h < .28 ? PU.dark : PU.body; };
      const crest = hull(K, wb, wave, 17, 17, face);
      // brillos: cuñas sueltas sobre la piel
      for (const [u, th, du, dth, w] of [[.08, 4.3, .13, .3, 22], [.20, 5.7, .15, -.15, 15], [.30, 4.5, .10, .2, 24], [.42, 3.5, .16, .1, 13], [.52, 5.1, .14, -.25, 17], [.60, 1.9, .18, .1, 16], [.70, 1.2, .14, .2, 12], [.80, 2.2, .1, -.2, 13], [.14, .3, .14, .15, 14], [.36, .1, .12, -.1, 11], [.47, 2.6, .12, .2, 11]])
        mark(K, wb, crest, [[u, th, 1], [u + du * .45, th + dth * .45, w], [u + du, th + dth, 1]], PU.shine, 4);
      for (const [x, y, z, len, r] of [[-78, 318, 215, 78, 13], [-40, 300, 240, 130, 16], [6, 292, 245, 60, 12], [48, 300, 232, 96, 14], [84, 325, 206, 50, 10]]) drip(K, P.lip, x, y, z, len, r, PU.drop, PU.shine);
      ARMS.forEach(([m, path], i) => {
        const ids = P.arms[i]; arm(K, P, ids, path, (j, a) => a > 1.2 && a < 1.9 ? PU.light : a > .5 && a < 2.6 ? PU.mid : PU.body, 8);
        // el brillo: un filo morado por encima de la curva
        K.tube(ids[1], [1, 2, 3].map(j => [path[j][0], path[j][1] + path[j][4] * .92, path[j][2], j === 2 ? 8 : 1]), 4, PU.shine, {ink: 0});
        const p = path[path.length - 2]; drip(K, ids[2], p[0], p[1], p[2] + 4, 68, 9, PU.drop, PU.shine);
      });
      // lenguas del charco con filo brillante
      for (let i = 0; i < (f ? 13 : 7); i++) { const a = (i + .35) / (f ? 13 : 7) * TAU, q = lobes(a, 1), p = (r, y, d) => [sin(a + d) * r * q, y, cos(a + d) * r * q]; K.plate(P.body, [p(250, 30, 0), p(300, 23, .09), p(352, 13, .02), p(300, 23, -.08)], [sin(a) * .2, 1, cos(a) * .2], 4, i % 3 ? PU.light : PU.shine, {ink: .3}); }
    },
    pose({g, t, go, creep, move, rot, grow, dead}, P) {
      const live = 1 - dead, melt = ease(0, 1, dead), pulse = sin(t * 2.1) * live, ooze = go * sin(creep * 2);
      move(P.body, 0, 0, g.z || 0);
      grow(P.body, 1 + .02 * pulse + .18 * melt, 1 - .02 * pulse - .76 * melt - .03 * ooze, 1 + .02 * pulse + .18 * melt + .05 * ooze);
      rot(P.low, .025 * pulse + (g.lean || 0) * .45 + .04 * ooze);
      rot(P.top, .045 * sin(t * 1.7) * live + (g.lean || 0) * .55 - (g.rear || 0) * .28 + .25 * melt);
      rot(P.lip, .09 * sin(t * 2.6 + 1) * live + (g.crash || 0) * .55 - (g.rear || 0) * .2 + .3 * melt);
      P.arms.forEach((ids, i) => { const m = ARMS[i][0], hit = (g.swing || 0) * (i < 2 ? 1 : .6);
        ids.forEach((id, j) => rot(id, -(g.rear || 0) * .2 * (j ? 1 : 0), m * hit * (.42 - j * .06), m * (.07 * sin(t * 2 + i * 1.7 - j * .9) * live + (g.rear || 0) * .10) - m * melt * (j ? .42 : .10))); });
      // las armas se hunden y quedan acostadas en el charco
      for (const [id, x, y, z, turn] of [[P.sword, -150, 352, 20, 1.5], [P.axe, 140, 330, 40, -1.45], [P.metal, 120, 262, -110, -1.3]]) {
        const base = id === P.sword ? 352 : id === P.axe ? 330 : 262;
        move(id, (x - (id === P.sword ? -25 : id === P.axe ? 55 : 125)) * melt, (46 - base) * melt, (g.z || 0) + (z - (id === P.sword ? -40 : id === P.axe ? -80 : -120)) * melt);
        rot(id, 0, 0, turn * melt + .02 * sin(t * 1.4 + x) * live);
      }
    }
  };
  const PUDDING_PIECES = {
    espada: piece(PK, 'espada', K => {
      const a = [-2, 350, -30], b = [-72, 470, -40], at = (u, s = 0) => { const d = unit(add(b, a, -1)), side = unit(cross(d, [0, 0, 1])); return add(add(a, add(b, a, -1), u), side, s); };
      K.plate(0, [at(-.1, 3), at(.05, 14), at(.55, 15), at(.55, -15), at(.05, -14)], [0, 0, 1], 9, PU.steel, {edge: PU.steel2});
      K.tube(0, [[...at(.05), 3], [...at(.52), 3]], 4, PU.steel2, {ink: 0});
      K.tube(0, [[...at(.57, -46), 7], [...at(.60), 11], [...at(.57, 46), 7]], 6, PU.steel);
      K.tube(0, [[...at(.60), 9], [...at(.90), 9]], 6, PU.wood, {paint: (p, i) => i % 2 ? PU.wrap : PU.wood});
      ball(K, 0, at(.96), [15, 15, 12], PU.steel, 5, 8);
    }),
    hacha: piece(PK, 'hacha', K => {
      K.tube(0, [[26, 318, -82, 8], [60, 382, -82, 8.5], [96, 440, -82, 8]], 6, PU.wood);
      K.plate(0, [[84, 412, -82], [142, 390, -82], [156, 432, -82], [134, 468, -82], [104, 446, -82]], [0, 0, 1], 14, PU.steel, {edge: PU.steel2, bulge: 3});
      K.plate(0, [[88, 432, -82], [66, 448, -82], [78, 466, -82], [100, 448, -82]], [0, 0, 1], 11, PU.steel2);
      for (const [x, y, len] of [[70, 398, 52], [104, 408, 38]]) drip(K, 0, x, y, -74, len, 6, PU.drop);
    }),
    metal: piece(PK, 'metal', K => K.tube(0, [[108, 258, -118, 15], [126, 292, -118, 12], [154, 300, -116, 13], [168, 330, -116, 10], [196, 344, -116, 7], [204, 342, -116, 2]], 6, PU.iron, {paint: (p, i) => i % 2 ? PU.steel2 : PU.iron}))
  };
  const PUDDING_ACTS = {
    atacar: {T: 1.5, hit: .54, at: u => { const back = ease(0, .32, u) * (1 - ease(.42, .55, u)), hit = ease(.42, .55, u) * (1 - ease(.72, 1, u)); return {rear: back, lean: -.18 * back + .36 * hit, crash: hit, swing: hit - .35 * back, z: 75 * hit}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {lean: -.26 * k, crash: -.25 * k, swing: -.22 * sin(t * 22) * (1 - u)}; }},
    caer: {T: 2.2, hit: 0, stays: true, at: u => ({limp: ease(.05, .9, u)})}
  };

  const put = (kind, D, meta, actions, piezas) => B.register(kind, {...meta, actions, piezas, data: D, make: o => make(D, o)});
  put('giant-crab', CRAB, {name: 'Cangrejo gigante', height: 1.1, radius: .9, speed: 1.4, view: 5.8}, CRAB_ACTS, CRAB_PIECES);
  put('ochre-jelly', JELLY, {name: 'Gelatina ocre', height: 1.15, radius: 1.1, speed: .7, view: 6.6}, JELLY_ACTS, JELLY_PIECES);
  put('black-pudding', PUDDING, {name: 'Pudín negro', height: 1.35, radius: 1.2, speed: 1, view: 7.2}, PUDDING_ACTS, PUDDING_PIECES);

  /* Primera variante: un cangrejo chico, rojo y sin coral. */
  B.skins('giant-crab', {chico: {size: .42, brillo: .25, piezas: {coral: false, percebes: false}, colores: {
    [CR.top]: '#d0522c', [CR.top2]: '#b23f22', [CR.rim]: '#ff9a4a', [CR.under]: '#8c3524', [CR.under2]: '#b0492c', [CR.leg]: '#c6492a', [CR.leg2]: '#a83a22', [CR.tip]: '#6e2418', [CR.mint]: '#ffb264', [CR.stalk]: '#a83a22', [CR.eye]: '#141014', [CR.glint]: '#fff4e0'}}});
});
