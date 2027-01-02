/* Lumen · el esqueleto de los bichos con caparazón: tronco de una o muchas piezas, patas de dos tramos y lo que cada uno traiga (pinzas, mandíbulas, antenas).
 * Cangrejo gigante: Mediano según el SRD 5.1. Diseño propio.
 * Las patas andan en onda: lo que avanza el cuerpo mientras el pie está apoyado es justo lo que el pie retrocede, así no patina en línea recta. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  factory(node ? require('../assets/vendor/three.min.js') : root.THREE, node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, B) {
  'use strict';
  const {sin, cos, abs, min, max, hypot, PI} = Math, {clamp, ease, mix, arc, V} = B, TAU = PI * 2;

  // Una pata: dos tramos con sus puntos de descanso. side: +1 izquierda, -1 derecha. phase: en qué momento del paso va.
  function leg(S, parent, tag, side, hip, foot, l1, l2, phase) {
    const h = V(...hip), f = V(...foot), pole = V(side * .25, 1, 0), pts = B.ik(h, f, l1, l2, pole), a = S.bone(tag + '_1', hip, parent), b = S.bone(tag + '_2', pts[1].toArray(), a);
    return {parent, side, hip: h, foot: f, knee: pts[1], end: pts[2], l1, l2, pole, phase, ids: [a, b], across: V(-(f.z - h.z), 0, f.x - h.x)};
  }
  function limb(M, L, ln, r, hex, tip, band) {
    const at = (p, q, t, w) => [mix(p.x, q.x, t), mix(p.y, q.y, t), mix(p.z, q.z, t), w, w], [a, b] = L.ids;
    M.loft(a, [at(L.hip, L.knee, -.08, r * .9), at(L.hip, L.knee, .45, r * 1.15), at(L.hip, L.knee, 1.05, r * .85)], ln, hex, {paint: (p, i) => i > 1 ? band : hex});
    M.loft(b, [at(L.knee, L.end, -.05, r * .9), at(L.knee, L.end, .5, r * .65), at(L.knee, L.end, 1, r * .18)], ln, hex, {paint: (p, i) => i > 1 ? tip : hex});
  }

  /* ---- el cangrejo. Cada uno: bones(S) arma huesos y patas; mesh(M, S, fine) las piezas; pose(at, S, g, s, t, ctx) lo que no son patas. */
  const CRAB = {
    sprawl: true,
    gait: {cycle: .62, duty: .6, lift: .13},
    coat: {shell: '#d8542a', shine: '#ff8a3c', dark: '#8a2a1c', belly: '#f4c98a', leg: '#c2461f', eye: '#fff4c8', pupil: '#17100e', tip: '#f6e6c4'},
    bones(S) {
      const body = S.bone('cuerpo', [0, .52, 0]), eyes = [1, -1].map(m => S.bone(m > 0 ? 'ojo_i' : 'ojo_d', [m * .13, .66, .38], body)), legs = [];
      [[.08, .24, .88], [-.10, -.14, .96], [-.24, -.50, .84]].forEach(([hz, fz, fx], i) => { for (const m of [1, -1]) legs.push(leg(S, body, 'pata_' + (m > 0 ? 'i' : 'd') + (i + 1), m, [m * .40, .46, hz], [m * fx, .02, fz], .46, .58, ((i % 2) + (m > 0 ? 0 : 1)) % 2 * .5)); });
      // una pinza enorme (izquierda) y otra chica
      const claws = [1, -1].map(m => { const t = m > 0 ? 'i' : 'd', a = S.bone('brazo_' + t, [m * .40, .48, .24], body), h = S.bone('pinza_' + t, [m * .70, .52, .56], a), f = S.bone('dedo_' + t, [m * .66, .60, .78], h); return {m, a, h, f, k: m > 0 ? 1.35 : .85}; });
      return {body, eyes, legs, claws};
    },
    mesh(M, S, fine) {
      const C = this.coat, n = fine ? 14 : 8, ln = fine ? 6 : 3;
      M.loft(S.body, [[0, .52, -.42, .20, .10], [0, .56, -.28, .46, .21], [0, .58, -.04, .60, .25], [0, .56, .18, .56, .22], [0, .52, .34, .36, .14], [0, .50, .40, .18, .08]], n, C.shell, {paint: p => p[1] < .50 ? C.belly : p[1] > .74 ? C.shine : C.shell, flatBelow: .7});
      for (const m of [1, -1]) for (const [x, y, z, h] of [[.44, .72, -.20, .15], [.54, .68, .04, .17], [.20, .80, -.26, .12]]) M.loft(S.body, [[m * x, y - .03, z, .055, .055], [m * (x + .07), y + h, z - .04, .005, .005]], fine ? 5 : 3, C.dark, {ink: .7});
      // boca
      for (const m of [1, -1]) M.loft(S.body, [[m * .05, .47, .36, .045, .035], [m * .07, .40, .44, .025, .02]], 4, C.belly);
      S.eyes.forEach((id, k) => { const m = k ? -1 : 1; M.loft(id, [[m * .13, .64, .37, .035, .035], [m * .16, .84, .44, .032, .032]], 5, C.shell); M.ball(id, [m * .16, .90, .45], [.085, .085, .08], fine ? 9 : 5, fine ? 5 : 2, C.eye, {ink: .7}); M.ball(id, [m * .16, .905, .522], [.034, .045, .015], 5, 2, C.pupil, {ink: 0}); });
      for (const W of S.claws) {
        const m = W.m, k = W.k, x = .70;
        M.loft(W.a, [[m * .38, .48, .22, .11, .10], [m * .60, .50, .36, .09, .085], [m * .71, .52, .58, .08, .075]], ln, C.leg);
        M.loft(W.h, [[m * x, .50, .54, .09 * k, .09 * k], [m * (x + .02), .50, .70, .19 * k, .15 * k], [m * x, .47, .70 + .20 * k, .17 * k, .12 * k], [m * (x - .07), .45, .70 + .40 * k, .07 * k, .055 * k], [m * (x - .13), .46, .70 + .50 * k, .005, .005]], fine ? 9 : 6, C.shell, {paint: (p, i) => i > 2 ? C.tip : p[1] > .56 ? C.shine : C.shell});
        M.loft(W.f, [[m * .66, .60, .76, .07 * k, .055 * k], [m * .64, .50 + .19 * k, .74 + .20 * k, .06 * k, .045 * k], [m * .58, .50 + .09 * k, .72 + .46 * k, .004, .004]], ln, C.shine, {paint: (p, i) => i > 0 ? C.tip : C.shine});
      }
      for (const L of S.legs) limb(M, L, ln, .085, C.leg, C.tip, C.dark);
    },
    pose(ctx, g, t) {
      const {rot, S, walk} = ctx, dead = clamp(g.limp || 0);
      rot(S.body, (g.pitch || 0) + .10 * dead, 0, (g.roll || 0) + walk * .04 * sin(ctx.ph) + .14 * dead);
      S.eyes.forEach((id, k) => rot(id, .10 * sin(t * 1.3 + k * 2) + (g.ears || 0) + dead * 1.25, 0, (k ? 1 : -1) * (.06 * sin(t * .9) - dead * .5)));
      S.claws.forEach(W => {
        const m = W.m, up = m > 0 ? g.claws || 0 : (g.claws || 0) * .55, idle = .04 * sin(t * 1.4 + m) * (1 - dead);
        rot(W.a, -up * .65 + idle - .06 * dead, m * (-(g.sweep || 0) * (m > 0 ? .55 : .2) + dead * .35), 0);
        rot(W.h, -up * .20 + (m > 0 ? g.chop || 0 : 0) + .02 * dead, -m * (g.sweep || 0) * .2, 0);
        rot(W.f, -(m > 0 ? g.open || 0 : (g.open || 0) * .6) - .10 * max(0, sin(t * 1.1 + m * 2)) * (1 - dead) - .12 * dead);
      });
    }
  };

  /* ---- lo común. */
  const stock = new Map();
  function models(D) {
    if (stock.has(D)) return stock.get(D);
    const S = B.skeleton(), P = D.bones(S), build = fine => { const M = B.builder({sober: true}); D.mesh(M, P, fine); const m = M.done(); m.cache = {}; return m; };
    const out = {...S, P, models: [build(true), build(false)]}; stock.set(D, out); return out;
  }

  function make(D, {flat, r, floorAt, size}) {
    const S = models(D), P = S.P, rig = B.rigged(S, flat), at = rig.bones, settle = B.settler(rig, flat, floorAt); rig.group.scale.setScalar(size);
    const T = S.rest.map(p => V(...p)), eu = new THREE.Euler(0, 0, 0, 'YXZ'), rot = (i, x, y = 0, z = 0) => at[i].quaternion.setFromEuler(eu.set(x, y, z, 'YXZ')), inv = new THREE.Matrix4(), seed = r() * 9;
    const legs = P.legs.map(L => ({...L, chain: B.chain(L.ids.map(i => at[i]), [L.hip, L.knee, L.end].map(p => p.clone().sub(T[L.parent])), L.across)}));
    const {cycle, duty, lift} = D.gait, home = P.body ?? null;
    let dist = r(), gy = null;
    function step(dt, s) {
      const g = s.g, dead = clamp(g.limp || 0), walk = clamp(s.v / .3), t = s.t + seed;
      dist += (s.v + abs(s.spin) * .35) * dt / (cycle * size);
      const y0 = s.y ?? floorAt(s.x, s.z); gy = gy === null || s.jumped ? y0 : gy + (y0 - gy) * min(1, dt * 12);
      rig.group.position.set(s.x, gy, s.z); rig.group.rotation.set(0, s.yaw, 0);
      const ph = dist * TAU;
      if (home !== null) at[home].position.set(T[home].x + (g.x || 0), T[home].y + (g.y || 0) + walk * .018 * sin(ph * 2) + .008 * sin(t * 1.8) * (1 - dead), T[home].z + (g.z || 0));
      D.pose({rot, at, S: P, walk, ph, rest: S.rest}, g, t);
      rig.group.updateMatrixWorld(true);
      const sn = sin(s.yaw), cs = cos(s.yaw);
      for (const L of legs) {
        const parent = at[L.parent]; inv.copy(parent.matrixWorld).invert();
        const hip = L.hip.clone().sub(T[L.parent]), u = ((dist + L.phase) % 1 + 1) % 1, half = cycle * duty / 2;
        const swing = u < duty ? half - u / duty * cycle * duty : -half + ease(0, 1, (u - duty) / (1 - duty)) * cycle * duty, high = u < duty ? 0 : sin(PI * (u - duty) / (1 - duty)) * lift;
        const raise = L.foot.z > .2 ? g.frontLegs || 0 : 0;
        const fx = L.foot.x * (1 + (g.splay || 0)), fz = L.foot.z + swing * walk, wx = s.x + (fx * cs + fz * sn) * size, wz = s.z + (-fx * sn + fz * cs) * size;
        const ground = (floorAt(wx, wz) - gy) / size, foot = V(wx, gy + (ground + L.foot.y + high * walk + raise * .3) * size, wz).applyMatrix4(inv);
        let tip = foot, pole = L.pole;
        // muerto, la pata se recoge hacia la panza y tiembla
        if (dead) { const curl = hip.clone().add(V(L.side * L.l1 * .55 + .04 * sin(t * 21 + L.phase * 9) * (g.twitch || 0), -L.l1 * .35, .03 * sin(t * 17 + L.phase * 7) * (g.twitch || 0))); tip = foot.lerp(curl, D.sprawl ? dead * .35 : dead); }
        if (dead && D.sprawl) pole = L.pole.clone().lerp(V(L.side, .15, -.3), dead); // las patas del cangrejo se desparraman
        L.chain(B.ik(hip, tip, L.l1, L.l2, pole));
      }
      settle(dt, s, s.down ? dead : 0);
    }
    return {node: rig.node, group: rig.group, rig, legs, step, dispose: rig.dispose, tris: S.models.map(m => m.tris)};
  }

  const CRAB_ACTS = {
    atacar: {T: 1.3, hit: .55, at: u => { const up = ease(0, .32, u) * (1 - ease(.42, .55, u)), snap = ease(.42, .55, u) * (1 - ease(.70, 1, u)); return {claws: up, sweep: snap, chop: .18 * snap, open: .85 * ease(.08, .32, u) * (1 - ease(.52, .58, u)), z: -.08 * up + .18 * snap, pitch: -.14 * up + .10 * snap}; }},
    golpe: {T: .65, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -.16 * k, y: -.08 * k, pitch: -.14 * k, roll: .12 * sin(t * 28) * (1 - u), claws: .35 * k, ears: .9 * k}; }},
    caer: {T: 1.8, hit: 0, stays: true, at: (u, t) => { const down = ease(.2, .7, u); return {y: -.40 * down, splay: .42 * down, limp: down, claws: .7 * arc(u, 0, .45), open: .5 * down, twitch: arc(u, .45, 1), roll: .08 * sin(t * 22) * arc(u, 0, .35)}; }}
  };

  B.register('giant-crab', {name: 'Cangrejo gigante', height: .98, radius: .9, speed: 1.4, view: 5.8, actions: CRAB_ACTS, make: o => make(CRAB, o)});
});
