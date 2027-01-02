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
    body: [[-1.08, .98, .13, .15], [-.98, 1.01, .33, .35], [-.72, 1.03, .43, .45], [-.34, 1.00, .40, .42], [.02, 1.03, .43, .46], [.34, 1.12, .46, .50], [.62, 1.11, .35, .39], [.80, 1.14, .26, .28]],
    skull: [[.72, 1.15, .24, .26], [.90, 1.19, .24, .24], [1.04, 1.21, .23, .21], [1.15, 1.18, .17, .15], [1.22, 1.14, .11, .095], [1.40, 1.10, .085, .07]], snout: 3,
    lower: [[.96, 1.05, .15, .08], [1.18, 1.01, .095, .05], [1.35, 1.01, .06, .032]], nose: [1.42, 1.12, .055], eye: [.115, 1.25, 1.15, .028], ear: [.17, 1.38, .94, .095, .11],
    teeth: [1.31, 1.06, .055, .055],
    front: [[.29, .98, .36], [.34, .56, .22], [.33, .15, .38], [.33, .075, .60]], hind: [[.28, .98, -.66], [.35, .58, -.46], [.33, .15, -.74], [.33, .075, -.50]],
    legs: [.23, .15, .12, .11], claw: .075, tail: [[0, 1.08, -1.04], [0, 1.02, -1.20], [0, .94, -1.28]], tailR: [.10, .02],
    gait: {stride: 1.25, duty: .66, lift: .14, far: .5}, phase: [.25, .75, 0, .5], side: 1.42, swipe: true,
    coat: {fur: '#7a5033', dark: '#54351f', belly: '#6b4529', muzzle: '#b98f64', nose: '#1d1513', eye: '#140c0a', claw: '#e6d8bb', ear: '#a06e4c', tongue: '#b0525a', tail: '#54351f', paw: '#4a2f1e'}
  };
  const BLACK = {...BEAR, coat: {...BEAR.coat, fur: '#302a2b', dark: '#1c181a', belly: '#272223', muzzle: '#a47d57', ear: '#5a4136', tail: '#1c181a', paw: '#1c181a'}};
  const RAT = {
    pelvis: [0, .27, -.20], spine: [0, .29, -.06], chest: [0, .27, .09], neck: [0, .29, .20], head: [0, .31, .28], jaw: [0, .27, .33],
    body: [[-.37, .24, .05, .055], [-.31, .27, .13, .14], [-.18, .29, .17, .18], [-.04, .29, .155, .165], [.09, .27, .135, .14], [.19, .28, .105, .11], [.24, .30, .085, .09]],
    skull: [[.20, .30, .09, .095], [.28, .32, .10, .095], [.36, .32, .09, .08], [.43, .30, .06, .052], [.50, .28, .038, .032], [.55, .27, .02, .018]], snout: 4,
    lower: [[.30, .25, .058, .03], [.43, .245, .034, .018], [.50, .245, .016, .01]], nose: [.56, .275, .022], eye: [.068, .355, .39, .020], ear: [.095, .43, .27, .065, .085],
    teeth: [.49, .25, .016, .045],
    front: [[.10, .24, .12], [.145, .14, .07], [.14, .04, .15], [.14, .018, .25]], hind: [[.11, .27, -.20], [.185, .20, -.07], [.15, .05, -.24], [.155, .018, -.10]],
    legs: [.085, .045, .030, .026], claw: .025, tail: [[0, .25, -.34], [0, .17, -.46], [0, .09, -.57], [0, .045, -.69], [0, .035, -.81], [0, .03, -.92], [0, .03, -1.00]], tailR: [.042, .008],
    gait: {stride: .52, duty: .55, lift: .07, far: .22}, phase: [.5, 0, 0, .5], side: 1.5, swipe: false, tufts: true,
    coat: {fur: '#6d5a50', dark: '#463833', belly: '#9c877a', muzzle: '#8d7368', nose: '#d98b88', eye: '#d9362c', claw: '#efe2c8', ear: '#d99a92', tongue: '#b0525a', tail: '#cf9a92', paw: '#d49f94'}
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
      const M = B.builder({sober: D !== BEAR && D !== BLACK && D !== RAT}), n = fine ? 10 : 6, ln = fine ? 7 : 4, thin = fine ? 1 : 2;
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
        if (D.tufts && fine) for (const [z, y] of [[-.26, .41], [-.14, .46], [-.02, .45], [.10, .40]]) M.loft(along(z), [[m * .05, y - .03, z, .03, .02], [m * .085, y + .05, z - .07, .004, .004]], 3, C.dark, {ink: 0});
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

  B.register('giant-rat', {name: 'Rata gigante', height: .52, radius: .6, speed: 1.5, view: 4.8, actions: RAT_ACTS, make: o => make(RAT, o)});
  /* Skin: rata de fuego. La misma malla, carbón y brasa, con llamas por el lomo y la cola (cada una se puede apagar). */
  const flame = (nombre, hueso, x, y, z, alto, caida = .1) => ({nombre, hueso, forma: 'llama', en: [x, y, z], alto, ancho: alto * .3, caida, color: '#ff7a14', centro: '#ffe066'});
  const K = RAT.coat;
  B.skins('giant-rat', {fuego: {brillo: .1,
    colores: {[K.fur]: '#3b2622', [K.dark]: '#1d1214', [K.belly]: '#d9561f', [K.muzzle]: '#5c2a1c', [K.nose]: '#ff8a30', [K.eye]: '#ffe23a', [K.claw]: '#ffd27a', [K.ear]: '#ff8a24', [K.tongue]: '#ff5a2a', [K.tail]: '#e85a1a', [K.paw]: '#c8481c'},
    extra: [flame('llama_cabeza', 'cabeza', 0, .40, .30, .15), flame('llama_nuca', 'cuello', .02, .37, .19, .18), flame('llama_pecho', 'pecho', -.03, .40, .08, .24), flame('llama_lomo', 'lomo', .03, .44, -.07, .30),
      flame('llama_anca', 'pelvis', -.02, .44, -.20, .27), flame('llama_izq', 'lomo', .11, .38, -.12, .17), flame('llama_der', 'lomo', -.11, .38, -.02, .17), flame('llama_cola', 'cola_4', 0, .04, -.80, .16, .3)]}});
  B.register('brown-bear', {name: 'Oso pardo', height: 1.5, radius: 1.3, speed: 2, actions: BEAR_ACTS, make: o => make(BEAR, o)});
  B.register('black-bear', {name: 'Oso negro', height: 1.02, radius: .9, speed: 2, view: 6.4, actions: BEAR_ACTS, make: o => make(BLACK, {...o, size: (o.size || 1) * .68})});
});
