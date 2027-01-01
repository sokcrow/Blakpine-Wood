/* Lumen · el esqueleto de los voladores: cuerpo, cabeza y dos alas de cuatro piezas con membrana entre los dedos.
 * Murciélago gigante: Grande según el SRD 5.1 (camina 3 m y vuela 18 m por turno). Diseño propio.
 * Vuela por defecto, a la altura que le deje s.techo; con s.posado anda con las alas recogidas. Al caer baja hasta el suelo. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  factory(node ? require('../assets/vendor/three.min.js') : root.THREE, node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, B) {
  'use strict';
  const {sin, cos, abs, min, max, PI} = Math, {clamp, ease, mix, arc, V} = B;
  const C = {fur: '#4d4056', dark: '#2f2737', chest: '#7b6670', skin: '#7a4656', web: '#5c3346', ear: '#c0848a', eye: '#ffcf4a', nose: '#2a1a20', fang: '#f1e6cf', claw: '#d9c9a8'};

  let stock = null;
  function models() {
    if (stock) return stock;
    const S = B.skeleton(), body = S.bone('cuerpo', [0, .55, 0]), head = S.bone('cabeza', [0, .64, .32], body), jaw = S.bone('quijada', [0, .58, .46], head);
    const ears = [1, -1].map(m => S.bone(m > 0 ? 'oreja_i' : 'oreja_d', [m * .12, .78, .40], head));
    const wings = [1, -1].map(m => { const t = m > 0 ? 'i' : 'd', h = S.bone('brazo_' + t, [m * .20, .60, .14], body), a = S.bone('antebrazo_' + t, [m * .74, .64, .02], h), w = S.bone('mano_' + t, [m * 1.14, .62, .24], a), p = S.bone('punta_' + t, [m * 1.52, .58, .06], w); return {m, h, a, w, p}; });
    const legs = [1, -1].map(m => S.bone(m > 0 ? 'pata_i' : 'pata_d', [m * .12, .46, -.36], body));
    const build = fine => {
      const M = B.builder(), n = fine ? 10 : 6, ln = fine ? 6 : 3;
      M.loft(body, [[0, .50, -.48, .07, .07], [0, .52, -.32, .17, .17], [0, .55, -.10, .22, .22], [0, .58, .12, .27, .26], [0, .61, .28, .20, .20], [0, .63, .36, .13, .13]], n, C.fur, {paint: p => p[1] < .45 ? C.chest : p[1] > .70 ? C.dark : C.fur});
      M.loft(head, [[0, .63, .30, .13, .13], [0, .68, .42, .18, .17], [0, .67, .52, .15, .13], [0, .63, .62, .085, .065], [0, .62, .68, .055, .04]], n, C.fur, {paint: (p, i) => i > 2 ? C.dark : C.fur});
      M.loft(jaw, [[0, .57, .44, .09, .04], [0, .555, .56, .065, .028], [0, .555, .64, .03, .016]], fine ? 7 : 4, C.skin);
      M.ball(head, [0, .645, .70], [.035, .03, .025], fine ? 6 : 4, 2, C.nose);
      for (const m of [1, -1]) {
        M.ball(head, [m * .095, .71, .555], [.032, .032, .032], fine ? 6 : 4, 3, C.eye, {ink: .5});
        M.loft(head, [[m * .038, .61, .625, .016, .016], [m * .032, .53, .645, .003, .003]], 4, C.fang, {ink: .4}); M.loft(jaw, [[m * .03, .57, .61, .01, .01], [m * .028, .61, .625, .002, .002]], 3, C.fang, {ink: .3});
        const ear = ears[m > 0 ? 0 : 1]; M.loft(ear, [[m * .11, .76, .42, .07, .04], [m * .17, .90, .39, .10, .028], [m * .23, 1.05, .34, .055, .018], [m * .26, 1.14, .31, .006, .006]], ln, C.fur, {paint: p => p[2] > .39 - (p[1] - .76) * .24 ? C.ear : C.fur});
        const W = wings[m > 0 ? 0 : 1], P = {S: [.20, .60, .14, W.h], H: [.12, .46, -.40, body], E: [.74, .64, .02, W.a], W: [1.14, .62, .24, W.w], T: [1.86, .55, -.10, W.p], M1: [1.56, .55, -.22, [W.p, W.w, .5]], F2: [1.50, .52, -.58, W.w], M2: [1.24, .53, -.38, W.w], F3: [.96, .50, -.68, W.w], M3: [.60, .50, -.38, [W.h, W.a, .5]]};
        // la membrana, por las dos caras
        for (const [up, col] of [[.004, C.web], [-.004, C.skin]]) { const v = {}; for (const k in P) { const [x, y, z, b] = P[k]; v[k] = M.vert([m * x, y + up, z], col, b, 0); } for (const t of ['W T M1', 'W M1 F2', 'W F2 M2', 'W M2 F3', 'W F3 E', 'E F3 M3', 'E M3 S', 'S M3 H']) { const [a, b, c] = t.split(' ').map(k => v[k]); (up > 0) === (m > 0) ? M.tri(a, b, c) : M.tri(a, c, b); } }
        const rod = (bone, a, b, r0, r1, col = C.skin) => M.loft(bone, [[m * a[0], a[1], a[2], r0, r0], [m * b[0], b[1], b[2], r1, r1]], ln, col);
        rod(W.h, P.S, P.E, .085, .05, C.fur); rod(W.a, P.E, P.W, .055, .038); rod(W.w, P.W, [1.52, .58, .06], .035, .022); rod(W.p, [1.52, .58, .06], P.T, .022, .006); rod(W.w, P.W, P.F2, .026, .006); rod(W.w, P.W, P.F3, .026, .006);
        rod(W.w, P.W, [1.18, .70, .40], .03, .004, C.claw);
        const leg = legs[m > 0 ? 0 : 1]; M.loft(leg, [[m * .12, .48, -.36, .065, .065], [m * .17, .34, -.46, .04, .04], [m * .17, .24, -.58, .028, .028]], ln, C.dark);
        for (const k of fine ? [-1, 0, 1] : [0]) M.loft(leg, [[m * (.17 + k * .025), .24, -.58, .014, .014], [m * (.17 + k * .05), .19, -.66, .002, .002]], 3, C.claw, {ink: .3});
      }
      const m = M.done(); m.cache = {}; return m;
    };
    return stock = {...S, body, head, jaw, ears, wings, legs, models: [build(true), build(false)]};
  }

  function make({flat, r, floorAt, size}) {
    const S = models(), rig = B.rigged(S, flat), at = rig.bones, settle = B.settler(rig, flat, floorAt); rig.group.scale.setScalar(size);
    const eu = new THREE.Euler(0, 0, 0, 'YXZ'), rot = (i, x, y = 0, z = 0) => at[i].quaternion.setFromEuler(eu.set(x, y, z, 'YXZ'));
    let beat = r() * 6.28, alt = null, ground = 0, gy = null;
    function step(dt, s) {
      const g = s.g, limp = clamp(g.limp || 0), moving = clamp(s.v / 1.2);
      ground += ((s.posado ? 1 : 0) - ground) * min(1, dt * 4); const air = (1 - ground) * (1 - limp);
      const want = s.posado ? 0 : clamp((s.techo ?? 4) - 1.9, .15, 1.0); alt = alt === null || s.jumped ? want : alt + (want - alt) * min(1, dt * 3);
      const y0 = s.y ?? floorAt(s.x, s.z); gy = gy === null || s.jumped ? y0 : gy + (y0 - gy) * min(1, dt * 10);
      beat += dt * (11 + 3 * moving + 6 * (g.frenzy || 0));
      const f = beat, A = air * (g.still ? 1 - g.still : 1);
      rig.group.position.set(s.x, gy + alt * (1 - ease(0, .8, limp)) - ground * .14 + (g.y || 0), s.z); rig.group.rotation.set(0, s.yaw, 0);
      at[S.body].position.set(g.x || 0, .55 - A * .09 * sin(f) + ground * s.v * .03 * sin(beat * 1.3), g.z || 0);
      rot(S.body, -.12 * air + .16 * moving * air - .10 * ground + (g.pitch || 0), ground * .08 * sin(beat * .7) * moving, (g.roll || 0) + ground * .10 * sin(beat * .65) * moving - clamp(s.spin, -2, 2) * .12 * air);
      rot(S.head, .10 * air + .05 * sin(s.t * 2.3) * (1 - limp) + (g.head || 0), .15 * sin(s.t * .7) * (1 - limp), 0);
      rot(S.jaw, (g.jaw || 0) + .04 * max(0, sin(s.t * 3)));
      S.ears.forEach((id, k) => rot(id, -(g.ears || 0) + .12 * arc(((s.t * .6 + k * .4) % 2) / 2, 0, .2), 0, (k ? 1 : -1) * limp * .4));
      const fold = ground * (1 - limp);
      for (const W of S.wings) {
        const m = W.m, lift = g.lift || 0;
        rot(W.h, 0, m * (.95 * fold - .25 * (g.sweep || 0)), m * (A * (.62 * sin(f) + .08) - .55 * fold + lift * .9 - .10 * limp));
        rot(W.a, 0, m * (-1.9 * fold + limp * .15), m * (A * .42 * sin(f - .8) + .25 * fold + lift * .25 - .09 * limp));
        rot(W.w, 0, m * (2.25 * fold - limp * .2), m * (A * .40 * sin(f - 1.5) - .35 * fold + lift * .1 - .05 * limp));
        rot(W.p, 0, m * (.35 * fold), m * (A * .35 * sin(f - 2.1)));
      }
      S.legs.forEach((id, k) => rot(id, -.25 * air + .12 * sin(f - 1) * A + ground * (.55 + .35 * moving * sin(beat * 1.3 + k * PI)) + limp * .15 + (g.kick || 0), 0, 0));
      settle(dt, s.acting || s.posado ? {...s, acting: true} : s, s.down ? limp : s.posado ? 1 : 0);
    }
    return {node: rig.node, group: rig.group, rig, step, dispose: rig.dispose, tris: S.models.map(m => m.tris)};
  }

  const ACTIONS = {
    atacar: {T: 1.2, hit: .55, at: u => { const back = ease(0, .32, u) * (1 - ease(.38, .52, u)), dive = ease(.38, .55, u) * (1 - ease(.68, 1, u)); return {z: -.25 * back + .65 * dive, y: .22 * back - .38 * dive, pitch: -.40 * back + .35 * dive, head: -.35 * dive, jaw: .70 * ease(.15, .42, u) * (1 - ease(.54, .62, u)), lift: .55 * back - .25 * dive, sweep: dive, ears: .5, frenzy: back}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -.35 * k, y: -.18 * k, roll: .45 * sin(t * 18) * (1 - u), pitch: -.30 * k, jaw: .6 * k, ears: .9 * k, lift: .35 * k, still: k}; }},
    caer: {T: 1.6, hit: 0, stays: true, at: (u, t) => ({limp: ease(0, .75, u), roll: .22 * ease(.3, .8, u) + .5 * sin(t * 14) * arc(u, 0, .6), pitch: .15 * ease(.5, .9, u), head: .25 * ease(.5, .9, u), jaw: .35 * ease(.5, .9, u), ears: .6, still: ease(.1, .5, u), lift: .6 * arc(u, 0, .6)})}
  };

  B.register('giant-bat', {name: 'Murciélago gigante', height: 1.2, radius: 1.4, speed: 3, view: 8, look: 1.45, actions: ACTIONS, make});
});
