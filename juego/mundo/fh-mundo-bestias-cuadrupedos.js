/* Lumen · el esqueleto de cuatro patas: rata gigante y osos. Lomo en tres piezas, cuello, cabeza con quijada, cola en cadena y patas de dos tramos con su pie.
 * Tamaños según el SRD 5.1: rata gigante Pequeña, oso pardo Grande, oso negro Mediano. Diseños propios. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  factory(node ? require('../assets/vendor/three.min.js') : root.THREE, node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, B) {
  'use strict';
  const {sin, cos, abs, min, max, hypot, atan2, PI} = Math, {clamp, ease, mix, arc, V} = B;

  /* Medidas en metros, frente hacia +z. front y hind: [raíz, coyuntura, tobillo, punta] del lado izquierdo (+x).
   * body: cortes del tronco [z, y, ancho, alto]. head: cortes de cabeza y hocico. tail: puntos de la cola. */
  const BEAR = {
    pelvis: [0, 1.02, -.66], spine: [0, 1.06, -.20], chest: [0, 1.10, .26], neck: [0, 1.15, .64], head: [0, 1.17, .90], jaw: [0, 1.07, 1.00],
    body: [[-1.06, .96, .11, .13], [-.96, .99, .27, .29], [-.72, 1.01, .36, .38], [-.36, .96, .31, .33], [.00, 1.03, .44, .47], [.30, 1.19, .60, .63], [.60, 1.14, .46, .48], [.80, 1.13, .33, .34]],
    skull: [[.70, 1.14, .31, .33], [.88, 1.21, .34, .32], [1.04, 1.22, .32, .28], [1.15, 1.17, .22, .18], [1.22, 1.12, .15, .125], [1.40, 1.08, .125, .10]], snout: 3,
    lower: [[.96, 1.02, .21, .10], [1.18, .97, .14, .07], [1.36, .98, .09, .045]], nose: [1.43, 1.12, .095], eye: [.165, 1.28, 1.17, .040], ear: [.25, 1.47, .93, .135, .15],
    teeth: [1.30, 1.04, .085, .11], brows: true, mane: [[-.02, 1.47, .19], [.16, 1.70, .26], [.36, 1.80, .28], [.56, 1.64, .22]],
    front: [[.29, .98, .36], [.34, .56, .22], [.33, .15, .38], [.33, .075, .60]], hind: [[.28, .98, -.66], [.35, .58, -.46], [.33, .15, -.74], [.33, .075, -.50]],
    legs: [.28, .19, .155, .165], claw: .13, tail: [[0, 1.08, -1.04], [0, 1.02, -1.20], [0, .94, -1.28]], tailR: [.10, .02],
    gait: {stride: 1.25, duty: .66, lift: .14, far: .5}, phase: [.25, .75, 0, .5], side: 1.42, swipe: true,
    coat: {fur: '#9a5526', dark: '#532a14', belly: '#7c421f', muzzle: '#e0ac6c', nose: '#1a0f10', eye: '#ffb52e', claw: '#fff0cc', ear: '#d9865a', tongue: '#d4485c', tail: '#532a14', paw: '#43200f'}
  };
  const BLACK = {...BEAR, coat: {...BEAR.coat, fur: '#352c3c', dark: '#1b1622', belly: '#29222f', muzzle: '#c99462', ear: '#7a4a52', tail: '#1b1622', paw: '#17121d'}};
  const RAT = {
    pelvis: [0, .27, -.20], spine: [0, .29, -.06], chest: [0, .27, .09], neck: [0, .29, .20], head: [0, .31, .28], jaw: [0, .27, .33],
    body: [[-.37, .23, .045, .05], [-.31, .27, .13, .145], [-.19, .33, .19, .215], [-.05, .32, .165, .19], [.08, .27, .12, .125], [.18, .27, .095, .10], [.24, .30, .095, .10]],
    skull: [[.19, .30, .11, .115], [.27, .34, .145, .14], [.36, .33, .125, .11], [.43, .30, .07, .062], [.50, .275, .040, .034], [.55, .265, .022, .02]], snout: 4,
    lower: [[.30, .22, .08, .038], [.43, .22, .045, .024], [.50, .23, .020, .012]], nose: [.57, .272, .036], eye: [.095, .385, .40, .036], ear: [.16, .49, .25, .115, .14],
    teeth: [.49, .245, .022, .095], brows: true,
    front: [[.10, .24, .12], [.145, .14, .07], [.14, .04, .15], [.14, .018, .25]], hind: [[.11, .27, -.20], [.185, .20, -.07], [.15, .05, -.24], [.155, .018, -.10]],
    legs: [.095, .050, .034, .038], claw: .045, tail: [[0, .25, -.34], [0, .17, -.46], [0, .09, -.57], [0, .045, -.69], [0, .035, -.81], [0, .03, -.92], [0, .03, -1.00]], tailR: [.042, .008],
    gait: {stride: .52, duty: .55, lift: .07, far: .22}, phase: [.5, 0, 0, .5], side: 1.5, swipe: false, tufts: true,
    coat: {fur: '#6b5568', dark: '#352840', belly: '#c3a596', muzzle: '#a07f85', nose: '#ff8f95', eye: '#ff3b24', claw: '#fff3d2', ear: '#f59a9e', tongue: '#d4485c', tail: '#eb9597', paw: '#f2a6a0'}
  };

  const WOLF = {
    pelvis: [0, .66, -.40], spine: [0, .69, -.12], chest: [0, .72, .18], neck: [0, .80, .42], head: [0, .94, .58], jaw: [0, .87, .66],
    body: [[-.64, .66, .06, .07], [-.56, .67, .17, .19], [-.40, .67, .20, .22], [-.16, .67, .16, .17], [.06, .70, .24, .28], [.24, .74, .29, .34], [.40, .78, .23, .27], [.52, .84, .17, .19]],
    skull: [[.46, .84, .17, .19], [.58, .95, .20, .19], [.70, .96, .18, .16], [.79, .92, .11, .095], [.86, .89, .075, .065], [1.02, .85, .050, .040]], snout: 3,
    lower: [[.64, .82, .12, .05], [.84, .78, .075, .032], [1.00, .79, .034, .018]], nose: [1.04, .87, .048], eye: [.100, 1.00, .80, .030], ear: [.135, 1.18, .62, .085, .20],
    teeth: [.95, .83, .045, .085], brows: true, mane: [[.06, .99, .11], [.20, 1.09, .15], [.34, 1.11, .16], [.46, 1.05, .12]],
    front: [[.17, .66, .24], [.20, .36, .16], [.19, .11, .27], [.19, .045, .42]], hind: [[.16, .64, -.40], [.21, .40, -.24], [.19, .13, -.53], [.19, .045, -.35]],
    legs: [.14, .085, .062, .075], claw: .055, tail: [[0, .74, -.60], [0, .74, -.78], [0, .68, -.94], [0, .56, -1.06], [0, .45, -1.14]], tailR: [.14, .03],
    gait: {stride: 1.0, duty: .55, lift: .12, far: .42}, phase: [.5, 0, 0, .5], side: 1.45, swipe: false, brush: true,
    coat: {fur: '#596275', dark: '#2a3042', belly: '#b9c0cc', muzzle: '#c9cdd6', nose: '#15121a', eye: '#ffd028', claw: '#f6ecd4', ear: '#c8868c', tongue: '#d4485c', tail: '#454d62', paw: '#3a4154'}
  };
  // el lagarto lleva las patas abiertas, con los codos hacia fuera
  const LIZARD = {
    pelvis: [0, .42, -.42], spine: [0, .44, -.06], chest: [0, .45, .32], neck: [0, .50, .60], head: [0, .54, .80], jaw: [0, .46, .86],
    body: [[-.74, .39, .12, .11], [-.58, .42, .25, .20], [-.40, .43, .30, .24], [-.10, .42, .32, .23], [.20, .46, .38, .29], [.40, .47, .30, .24], [.58, .50, .22, .19], [.68, .52, .20, .18]],
    skull: [[.62, .52, .21, .18], [.78, .58, .31, .20], [.94, .57, .29, .17], [1.08, .53, .21, .11], [1.18, .50, .16, .08], [1.38, .47, .09, .045]], snout: 4,
    lower: [[.82, .43, .24, .07], [1.10, .40, .15, .045], [1.34, .42, .07, .025]], nose: [1.39, .49, .038], eye: [.225, .70, .92, .075], ear: null,
    teeth: [1.28, .46, .06, .085], brows: true, mane: [[-.60, .58, .12], [-.42, .66, .15], [-.22, .66, .17], [-.02, .67, .18], [.18, .74, .18], [.38, .70, .15], [.55, .68, .12]],
    front: [[.25, .42, .32], [.58, .40, .24], [.66, .10, .42], [.70, .04, .62]], hind: [[.24, .40, -.42], [.60, .40, -.50], [.68, .11, -.72], [.74, .04, -.52]],
    legs: [.16, .11, .08, .11], claw: .08, tail: [[0, .40, -.70], [0, .30, -.98], [0, .18, -1.26], [0, .11, -1.54], [0, .07, -1.80], [0, .06, -2.04]], tailR: [.17, .015],
    gait: {stride: .90, duty: .68, lift: .11, far: .36}, phase: [.5, 0, 0, .5], side: 2.9, swipe: false, brush: true, pole: [1, .9, -.15],
    coat: {fur: '#3f9b62', dark: '#d9632a', belly: '#e8d38a', muzzle: '#5cb874', nose: '#16341f', eye: '#ffc021', claw: '#fff0cc', ear: '#3f9b62', tongue: '#d4485c', tail: '#2f7d55', paw: '#2c6a45'}
  };
  const FROG = {
    pelvis: [0, .34, -.30], spine: [0, .40, -.12], chest: [0, .46, .08], neck: [0, .50, .22], head: [0, .54, .32], jaw: [0, .44, .30],
    body: [[-.50, .30, .10, .09], [-.40, .33, .25, .20], [-.24, .38, .34, .27], [-.04, .43, .38, .30], [.14, .47, .36, .27], [.28, .51, .33, .21], [.36, .53, .31, .18]],
    skull: [[.28, .52, .34, .19], [.40, .56, .42, .18], [.52, .55, .41, .15], [.62, .54, .34, .11], [.69, .53, .24, .075], [.73, .52, .12, .045]], snout: 9,
    lower: [[.28, .38, .33, .12], [.52, .39, .37, .085], [.70, .45, .17, .045]], nose: [.74, .56, .03], eye: [.235, .76, .46, .125], ear: null,
    teeth: null, spots: true, tongue: 1.15,
    front: [[.27, .38, .16], [.46, .22, .10], [.42, .07, .28], [.44, .03, .46]], hind: [[.25, .32, -.30], [.60, .36, -.04], [.52, .08, -.44], [.62, .03, -.14]],
    legs: [.17, .095, .065, .11], claw: .045, tail: [[0, .30, -.44], [0, .27, -.50], [0, .25, -.53]], tailR: [.07, .02],
    gait: {stride: .80, duty: .50, lift: .16, far: .34}, phase: [0, .05, .5, .55], side: 2.9, swipe: false, hop: .16, pole: [1, .35, .5],
    coat: {fur: '#5fae3c', dark: '#2f6b2a', belly: '#f0d878', muzzle: '#f0d878', nose: '#1d3a18', eye: '#ffb21c', claw: '#bfe27a', ear: '#5fae3c', tongue: '#e0506e', tail: '#4c9132', paw: '#e79a3c'}
  };

  const stock = new Map();
  function models(D) {
    if (stock.has(D)) return stock.get(D);
    const S = B.skeleton(), C = D.coat, pelvis = S.bone('pelvis', D.pelvis), spine = S.bone('lomo', D.spine, pelvis), chest = S.bone('pecho', D.chest, spine), neck = S.bone('cuello', D.neck, chest), head = S.bone('cabeza', D.head, neck), jaw = S.bone('quijada', D.jaw, head);
    const tongue = D.tongue ? S.bone('lengua', [0, D.jaw[1] + .03, D.jaw[2]], head) : -1;
    const ears = [1, -1].map(m => S.bone(m > 0 ? 'oreja_i' : 'oreja_d', D.ear ? [m * D.ear[0], D.ear[1] - D.ear[3] * .5, D.ear[2]] : D.head, head));
    const tail = []; for (let i = 0; i + 1 < D.tail.length; i++) tail.push(S.bone('cola_' + i, D.tail[i], i ? tail[i - 1] : pelvis));
    const legs = []; for (const front of [true, false]) for (const m of [1, -1]) { const pts = (front ? D.front : D.hind).map(p => [m * p[0], p[1], p[2]]), tag = (front ? 'mano_' : 'pata_') + (m > 0 ? 'i' : 'd'), a = S.bone(tag + '_1', pts[0], front ? chest : pelvis), b = S.bone(tag + '_2', pts[1], a), c = S.bone(tag + '_pie', pts[2], b); legs.push({front, m, pts, ids: [a, b, c]}); }
    // el tronco se dobla suave: cada punto sigue a dos piezas del lomo según dónde cae
    const along = z => { const [a, b, c] = [D.pelvis[2], D.spine[2], D.chest[2]]; return z <= a ? pelvis : z < b ? [pelvis, spine, (z - a) / (b - a)] : z < c ? [spine, chest, (z - b) / (c - b)] : chest; };
    const build = fine => {
      const M = B.builder(), n = fine ? 10 : 6, ln = fine ? 7 : 4, thin = fine ? 1 : 2;
      const rings = D.body.map(([z, y, w, h]) => [0, y, z, w, h]);
      M.loft((i, p) => along(p[2]), rings, fine ? 12 : 7, C.fur, {paint: (p, i) => D.spots && p[1] > .40 && sin(p[0] * 17 + p[2] * 9) + sin(p[2] * 19 - p[0] * 7) > 1.05 ? C.dark : p[1] < D.body[i < D.body.length ? i : 0][1] - D.body[min(i, D.body.length - 1)][3] * .55 ? C.belly : p[1] > D.body[min(i, D.body.length - 1)][1] + D.body[min(i, D.body.length - 1)][3] * .7 ? C.dark : C.fur});
      M.loft((i) => i === 0 ? [chest, neck, .5] : i === 1 ? neck : head, D.skull.map(([z, y, w, h]) => [0, y, z, w, h]), n, C.fur, {paint: (p, i) => i > D.snout ? C.muzzle : C.fur});
      M.loft(jaw, D.lower.map(([z, y, w, h]) => [0, y, z, w, h]), fine ? 8 : 5, C.muzzle, {paint: p => p[1] > D.lower[0][1] ? C.tongue : C.muzzle});
      M.ball(head, [0, D.nose[1], D.nose[0]], [D.nose[2], D.nose[2] * .8, D.nose[2] * .8], fine ? 7 : 4, fine ? 4 : 2, C.nose);
      for (const m of [1, -1]) {
        const [x, y, z, r] = D.eye; M.ball(head, [m * x, y, z], [r, r, r], fine ? r > .06 ? 10 : 6 : 4, fine ? 3 : 2, C.eye, {ink: .5});
        if (r > .06) M.ball(head, [m * (x + r * .25), y + r * .08, z + r * .86], [r * .18, r * .58, r * .2], 5, 2, '#120d10', {ink: 0}); // pupila rasgada
        if (r > .10) M.loft(head, [[m * x * .6, y - r * .7, z - r * .4, r * .9, r * .5], [m * x, y - r * .45, z, r * 1.18, r * .8]], fine ? 8 : 5, C.fur); // el bulto del ojo if (fine) M.ball(head, [m * (x + r * .35), y + r * .5, z + r * .7], [r * .3, r * .3, r * .3], 4, 2, '#fff2da', {ink: 0});
        if (D.brows) M.loft(head, [[m * x * .35, y + r * .7, z + r * .9, r * .45, r * .35], [m * (x + r * .3), y + r * 1.5, z + r * .5, r * .65, r * .5], [m * (x + r * 1.8), y + r * 2.1, z - r * .7, r * .12, r * .12]], 4, C.dark, {ink: .6});
        if (D.teeth) { const [tz, ty, tx, len] = D.teeth; M.loft(head, [[m * tx, ty + len * .15, tz, len * .22, len * .22], [m * tx * .9, ty - len, tz + len * .25, len * .04, len * .04]], 4, C.claw, {ink: .4}); }
        if (D.ear) { const [ex, ey, ez, ew, eh] = D.ear, id = ears[m > 0 ? 0 : 1]; M.loft(id, [[m * ex * .85, ey - eh * .7, ez, ew * .55, ew * .30], [m * ex, ey, ez, ew, ew * .34], [m * ex * 1.08, ey + eh * .55, ez - ew * .1, ew * .55, ew * .2]], ln, C.fur, {paint: p => p[2] > ez + ew * .12 ? C.ear : C.fur}); }
        if (D.tufts && fine) for (const [z, y] of [[-.27, .45], [-.17, .52], [-.06, .50], [.05, .40]]) M.loft(along(z), [[m * .04, y - .04, z, .04, .03], [m * .08, y + .06, z - .10, .004, .004]], 3, C.dark, {ink: 0});
      }
      if (D.tongue) M.loft(tongue, [[0, D.jaw[1] + .03, D.jaw[2], .07, .03], [0, D.jaw[1] + .03, D.jaw[2] + D.tongue * .75, .045, .025], [0, D.jaw[1] + .03, D.jaw[2] + D.tongue, .095, .06]], fine ? 7 : 4, C.tongue);
      // la crin: mechones en pico sobre la joroba
      for (const [z, y, len] of D.mane || []) for (const m of fine ? [-1, 0, 1] : [0]) M.loft(along(z), [[m * len * .55, y - len * .45 - abs(m) * len * .35, z + .04, len * .34, len * .34], [m * len * .85, y + len * .30 - abs(m) * len * .40, z - len * .75, .008, .008]], 4, C.dark, {ink: .8});
      const R = D.tailR; M.loft(i => i === 0 ? pelvis : i < tail.length ? [tail[i - 1], tail[i], .5] : tail[tail.length - 1], D.tail.map((p, i) => { const r = mix(R[0], R[1], i / (D.tail.length - 1)); return [p[0], p[1], p[2], r, r]; }), fine ? 7 : 4, C.tail);
      for (const L of legs) {
        const [a, b, c, d] = L.pts, [r0, r1, r2, r3] = D.legs, at = (p, q, t, w) => [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t), w, w], [i0, i1, i2] = L.ids, upper = L.front ? chest : pelvis;
        M.loft(i => i === 0 ? [upper, i0, .35] : i0, [at(a, b, -.08, r0 * .75), at(a, b, .18, r0), at(a, b, .62, (r0 + r1) / 2), at(a, b, 1.04, r1)], ln, C.fur);
        M.loft(i => i === 0 ? [i0, i1, .5] : i1, [at(b, c, -.04, r1 * 1.05), at(b, c, .3, r1 * .98), at(b, c, .72, r2), at(b, c, 1.02, r2 * 1.02)], ln, C.fur, {paint: (p, i) => i > 1 ? C.dark : C.fur});
        M.loft(i2, [[c[0], c[1] * .95, c[2] - r3 * .7, r3 * .8, r3 * .65], [c[0], c[1] * .85, c[2] + r3 * .2, r3 * 1.08, r3 * .75], [d[0], d[1] * 1.05, d[2] - r3 * .45, r3 * 1.15, r3 * .68], [d[0], d[1] * .8, d[2], r3 * .75, r3 * .45]], ln, C.paw, {flatBelow: .8});
        for (let k = fine ? -1.5 : -1; k <= 1.5; k += thin * 1.0) M.loft(i2, [[d[0] + k * r3 * .45, d[1] * .9, d[2] - r3 * .1, D.claw * .17, D.claw * .17], [d[0] + k * r3 * .52, D.claw * .12, d[2] + D.claw * .8, D.claw * .03, D.claw * .03]], 3, C.claw, {ink: .3});
      }
      const m = M.done(); m.cache = {}; return m;
    };
    const out = {...S, tongue, pelvis, spine, chest, neck, head, jaw, ears, tail, legs, models: [build(true), build(false)]}; stock.set(D, out); return out;
  }

  function make(D, {flat, r, floorAt, size}) {
    const S = models(D), rig = B.rigged(S, flat), at = rig.bones, settle = B.settler(rig, flat, floorAt); rig.group.scale.setScalar(size);
    const vec = p => V(p[0], p[1], p[2]), T = S.rest.map(vec);
    const legs = S.legs.map((L, i) => {
      const pts = L.pts.map(vec), parent = L.front ? S.chest : S.pelvis, side = V(1, 0, 0), pole = D.pole ? V(L.m * D.pole[0], D.pole[1], D.pole[2] * (L.front ? -1 : 1)) : V(0, 0, L.front ? -1 : 1), chain = B.chain(L.ids.map(id => at[id]), pts.map(p => p.clone().sub(T[parent])), side);
      return {...L, i, pts, parent, chain, pole, l1: pts[0].distanceTo(pts[1]), l2: pts[1].distanceTo(pts[2]), paw: pts[3].clone().sub(pts[2]), x: pts[2].x, z: pts[2].z, phase: D.phase[i]};
    });
    const walk = B.stepper(legs, D.gait, floorAt, size, r()), tailPts = D.tail.map(vec), tailChain = B.chain(S.tail.map(i => at[i]), tailPts.map(p => p.clone().sub(T[S.pelvis])), V(1, 0, 0));
    const eu = new THREE.Euler(0, 0, 0, 'YXZ'), rot = (i, x, y = 0, z = 0) => at[i].quaternion.setFromEuler(eu.set(x, y, z, 'YXZ')), inv = new THREE.Matrix4();
    const H = D.pelvis[1], look = r() * 9; let gy = null, pitch = 0, dist = 0;
    function step(dt, s) {
      const g = s.g, limp = clamp(g.limp || 0), walking = clamp(s.v / .4);
      if (!s.down) dist = walk(dt, s); else for (const L of legs) { L.up = false; L.lift = 0; L.py = floorAt(L.px, L.pz); }
      const front = floorAt(s.x + sin(s.yaw) * D.chest[2] * size, s.z + cos(s.yaw) * D.chest[2] * size), back = floorAt(s.x + sin(s.yaw) * D.pelvis[2] * size, s.z + cos(s.yaw) * D.pelvis[2] * size), long = (D.chest[2] - D.pelvis[2]) * size, y0 = s.y ?? mix(back, front, -D.pelvis[2] / (D.chest[2] - D.pelvis[2]));
      gy = gy === null || s.jumped ? y0 : gy + (y0 - gy) * (1 - Math.exp(-dt * 12)); pitch += (clamp(atan2(back - front, long), -.45, .45) - pitch) * (1 - Math.exp(-dt * 8));
      rig.group.position.set(s.x, gy, s.z); rig.group.rotation.set(0, s.yaw, 0);
      const breath = sin(s.t * 1.7 + look), ph = dist * PI * 4, rear = g.rear || 0;
      // el tronco: al alzarse gira sobre las patas de atrás
      at[S.pelvis].position.set(D.pelvis[0] + (g.x || 0), H + walking * H * (D.hop ? D.hop * abs(sin(ph / 2)) * 2 : .02 * sin(ph)) + (g.y || 0), D.pelvis[2] + (g.z || 0));
      rot(S.pelvis, pitch - rear * .42 + (g.pitch || 0), walking * .03 * sin(ph / 2), (g.roll || 0) + walking * .03 * cos(ph / 2));
      rot(S.spine, -rear * .12 + (g.arch || 0) + breath * .006, (g.bend || 0) - walking * .04 * sin(ph / 2), 0); rot(S.chest, -rear * .10, (g.bend || 0) * .6, 0);
      at[S.chest].scale.set(1 + breath * .012, 1 + breath * .016, 1);
      const idle = 1 - walking, sniff = s.acting ? 0 : idle * max(0, sin(s.t * .43 + look)), turn = s.acting ? 0 : idle * sin(s.t * .31 + look * 2) * .35;
      rot(S.neck, rear * .40 + (g.neck || 0) + sniff * .22 + walking * .05 * sin(ph + 1), turn * .5 - clamp(s.spin, -1.5, 1.5) * .1, 0); rot(S.head, rear * .18 + (g.head || 0) + sniff * .10 * (1 + .4 * sin(s.t * 9)), turn * .5 + (g.shake || 0), (g.shake || 0) * .6);
      rot(S.jaw, (g.jaw || 0) + .015 * max(0, breath));
      if (D.tongue) { const out = clamp(g.tongue || 0); at[S.tongue].scale.set(.2 + .8 * out, .2 + .8 * out, .02 + .98 * out); }
      S.ears.forEach((id, k) => { const flick = arc(((s.t * .37 + k * .55 + look) % 3) / 3, 0, .12); rot(id, -(g.ears || 0) - flick * .35, 0, (k ? 1 : -1) * flick * .2); });
      const sway = tailPts.map((p, i) => { const k = i / (tailPts.length - 1), q = p.clone().sub(T[S.pelvis]); q.x += sin(s.t * 1.9 - k * 3 + look) * k * k * (D.tufts || D.brush ? .16 : .02) + walking * sin(ph / 2 - k * 2) * k * .06; q.y += (g.tail || 0) * k * .5; return q; }); tailChain(sway);
      rig.group.updateMatrixWorld(true);
      for (const L of legs) {
        const parent = at[L.parent]; inv.copy(parent.matrixWorld).invert();
        const hip = L.pts[0].clone().sub(T[L.parent]);
        // el pie en el mundo, visto desde el hueso del que cuelga la pata
        const foot = V(L.px, L.py + L.pts[2].y * size + L.lift, L.pz).applyMatrix4(inv);
        if (limp) foot.lerp(L.pts[2].clone().sub(L.pts[0]).multiplyScalar(.86).add(hip).add(V(L.m * .03, 0, (L.front ? 1 : -1) * H * .10 + sin(s.t * 21 + L.i) * H * .04 * (g.twitch || 0))), ease(0, 1, limp));
        // zarpazo: la mano derecha sube y barre
        const swipe = L.front && L.m < 0 ? g.swipe || 0 : 0;
        if (swipe) { const u = g.arc || 0; foot.lerp(V(mix(-H * .75, H * .10, u), H * (.25 - .35 * u), D.front[2][2] - D.chest[2] + H * .62).add(V(0, 0, 0)), clamp(swipe)); }
        const pts = B.ik(hip, foot, L.l1, L.l2, L.pole);
        // el pie queda plano sobre el suelo: se le quita el giro del cuerpo
        const level = new THREE.Quaternion().setFromRotationMatrix(inv).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), s.yaw)), paw = L.paw.clone().applyQuaternion(level);
        paw.lerp(L.paw, ease(0, 1, limp)); const tip = L.up ? sin(PI * L.u) * .5 : 0; paw.applyAxisAngle(V(1, 0, 0), tip + swipe * .7);
        L.chain([...pts, pts[2].clone().add(paw)]);
      }
      settle(dt, s, s.down ? limp : 0);
    }
    return {node: rig.node, group: rig.group, rig, legs, step, dispose: rig.dispose, tris: S.models.map(m => m.tris)};
  }

  // Gestos. rear: se alza de manos; swipe y arc: zarpazo; limp: las patas se aflojan.
  const fall = D => ({T: 1.7, hit: 0, stays: true, at: (u, t) => { const over = ease(.22, .70, u), hurt = arc(u, 0, .4); return {roll: D.side * over + .07 * sin(t * 28) * hurt, y: -D.pelvis[1] * .25 * ease(0, .3, u) - D.pelvis[1] * .28 * over, pitch: .10 * hurt, neck: .25 * over, head: .18 * over - .2 * hurt, jaw: .30 * over, limp: ease(.15, .75, u), twitch: arc(u, .55, 1), ears: .4, tail: -.2 * over}; }});
  const hit = D => ({T: .6, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -D.pelvis[1] * .22 * k, y: -D.pelvis[1] * .08 * k, neck: -.30 * k, head: -.22 * k, jaw: .45 * k, shake: .25 * sin(t * 30) * (1 - u), arch: .08 * k, ears: .8 * k}; }});
  const BEAR_ACTS = {
    atacar: {T: 1.4, hit: .56, at: u => { const up = ease(0, .34, u) * (1 - ease(.62, .95, u)), swing = ease(.44, .60, u), bite = arc(u, .55, .9); return {rear: .85 * up, y: .06 * up, z: .22 * ease(.40, .58, u) * (1 - ease(.7, 1, u)), swipe: ease(.06, .30, u) * (1 - ease(.68, .90, u)), arc: swing, jaw: .55 * up * (1 - ease(.6, .7, u)) + .25 * bite, neck: .25 * bite, bend: -.12 * swing * up, ears: .6 * up}; }},
    golpe: hit(BEAR), caer: fall(BEAR)
  };
  const RAT_ACTS = {
    atacar: {T: .95, hit: .52, at: u => { const crouch = ease(0, .30, u) * (1 - ease(.40, .52, u)), leap = ease(.38, .52, u) * (1 - ease(.66, 1, u)); return {y: -.06 * crouch + .10 * leap, z: -.08 * crouch + .34 * leap, pitch: .14 * crouch - .10 * leap, neck: .18 * crouch - .22 * leap, head: -.15 * leap, jaw: .65 * ease(.25, .42, u) * (1 - ease(.52, .6, u)), ears: .7, tail: .25 * leap}; }},
    golpe: hit(RAT), caer: fall(RAT)
  };

  // el salto a morder, al tamaño de cada quien (k: 1 es la rata)
  const leap = k => ({T: 1.05, hit: .52, at: u => { const crouch = ease(0, .30, u) * (1 - ease(.40, .52, u)), jump = ease(.38, .52, u) * (1 - ease(.66, 1, u)); return {y: (-.06 * crouch + .10 * jump) * k, z: (-.08 * crouch + .34 * jump) * k, pitch: .14 * crouch - .10 * jump, neck: .18 * crouch - .22 * jump, head: -.15 * jump, jaw: .65 * ease(.25, .42, u) * (1 - ease(.52, .6, u)), ears: .7, tail: .25 * jump}; }});
  const WOLF_ACTS = {atacar: leap(2.1), golpe: hit(WOLF), caer: fall(WOLF)};
  const LIZARD_ACTS = {atacar: leap(1.5), golpe: hit(LIZARD), caer: fall(LIZARD)};
  const FROG_ACTS = {
    atacar: {T: 1.15, hit: .52, at: u => { const back = ease(0, .30, u) * (1 - ease(.40, .52, u)), out = ease(.40, .52, u) * (1 - ease(.62, .82, u)); return {y: -.06 * back + .03 * out, z: -.08 * back + .14 * out, head: -.22 * back - .05 * out, jaw: .75 * ease(.22, .42, u) * (1 - ease(.74, .9, u)), tongue: out}; }},
    golpe: hit(FROG), caer: fall(FROG)
  };

  B.register('wolf', {name: 'Lobo', height: 1.1, radius: .8, speed: 2.4, view: 6, actions: WOLF_ACTS, make: o => make(WOLF, o)});
  B.register('giant-lizard', {name: 'Lagarto gigante', height: .82, radius: 1.5, speed: 1.5, view: 8, actions: LIZARD_ACTS, make: o => make(LIZARD, o)});
  B.register('giant-frog', {name: 'Rana gigante', height: .9, radius: .75, speed: 1.4, view: 5.6, actions: FROG_ACTS, make: o => make(FROG, o)});
  B.register('giant-rat', {name: 'Rata gigante', height: .52, radius: .6, speed: 1.5, view: 4.8, actions: RAT_ACTS, make: o => make(RAT, o)});
  B.register('brown-bear', {name: 'Oso pardo', height: 1.5, radius: 1.3, speed: 2, actions: BEAR_ACTS, make: o => make(BEAR, o)});
  B.register('black-bear', {name: 'Oso negro', height: 1.02, radius: .9, speed: 2, view: 6.4, actions: BEAR_ACTS, make: o => make(BLACK, {...o, size: (o.size || 1) * .68})});
});
