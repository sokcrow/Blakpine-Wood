/* Lumen · los enjambres: muchos bichos chicos en un solo cuerpo, con un hueso o tres para cada uno.
 * Enjambre de ratas y de murciélagos: Mediano según el SRD 5.1 (ocupa 1.5 × 1.5 m). Diseños propios.
 * Cada uno da vueltas por su cuenta dentro del espacio; atacan juntos, se desbandan con un golpe y al caer quedan regados. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  factory(node ? require('../assets/vendor/three.min.js') : root.THREE, node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, B) {
  'use strict';
  const {sin, cos, abs, min, max, hypot, atan2, sqrt, PI} = Math, {clamp, ease, mix, arc} = B;

  const RATS = {
    n: 11, flies: false,
    parts(S, i) { const body = S.bone('rata_' + i, [0, 0, 0]), tail = S.bone('cola_' + i, [0, .07, -.11], body); return {body, tail}; },
    mesh(M, P, fine, i) {
      const fur = ['#6b5568', '#574456', '#7a5c52'][i % 3], dark = '#352840', pink = '#f2a6a0', ln = fine ? 6 : 4;
      M.loft(P.body, [[0, .085, -.12, .035, .035], [0, .10, -.06, .078, .080], [0, .095, .03, .062, .062], [0, .10, .09, .064, .060], [0, .085, .16, .028, .026], [0, .08, .19, .008, .008]], ln, fur, {paint: p => p[1] > .15 ? dark : fur});
      for (const m of [1, -1]) {
        M.loft(P.body, [[m * .045, .14, .08, .016, .010], [m * .066, .19, .065, .038, .008], [m * .072, .215, .06, .006, .004]], 4, pink, {ink: .6});
        if (!fine) continue; M.ball(P.body, [m * .038, .125, .135], [.017, .017, .017], 4, 2, '#ff3b24', {ink: 0});
        for (const z of [.07, -.07]) M.loft(P.body, [[m * .045, .07, z, .020, .020], [m * .07, .008, z + .025, .016, .008]], 3, pink, {ink: .5});
      }
      M.loft(P.tail, [[0, .07, -.11, .014, .014], [0, .03, -.19, .010, .010], [0, .015, -.28, .003, .003]], fine ? 4 : 3, pink, {ink: .5});
    }
  };
  const BATS = {
    n: 11, flies: true,
    parts(S, i) { const body = S.bone('murcielago_' + i, [0, 0, 0]), wings = [1, -1].map(m => S.bone(`ala_${m > 0 ? 'i' : 'd'}_${i}`, [m * .045, .01, 0], body)); return {body, wings}; },
    mesh(M, P, fine, i) {
      const fur = ['#4d4056', '#3c3048', '#5a4458'][i % 3], web = '#8a3f5c', ln = fine ? 6 : 4;
      M.loft(P.body, [[0, -.01, -.09, .012, .012], [0, 0, -.03, .052, .050], [0, .01, .04, .048, .048], [0, .015, .09, .030, .030], [0, .01, .12, .006, .006]], ln, fur);
      for (const m of [1, -1]) {
        M.loft(P.body, [[m * .025, .045, .07, .016, .010], [m * .045, .095, .06, .022, .007], [m * .06, .125, .05, .004, .004]], 4, '#c0848a', {ink: .6});
        if (fine) M.ball(P.body, [m * .022, .035, .10], [.012, .012, .012], 4, 2, '#ffcf4a', {ink: 0});
        const id = P.wings[m > 0 ? 0 : 1], pts = [[.04, .01, .03], [.15, .02, .06], [.27, .01, -.01], [.18, .01, -.035], [.17, .01, -.09], [.10, .01, -.055], [.05, 0, -.07]];
        for (const [up, col] of [[.002, web], [-.002, '#5c3346']]) { const v = pts.map(([x, y, z]) => M.vert([m * x, y + up, z], col, id, 0)); for (let k = 1; k + 1 < v.length; k++) (up > 0) === (m > 0) ? M.tri(v[0], v[k], v[k + 1]) : M.tri(v[0], v[k + 1], v[k]); }
        if (fine) M.loft(id, [[m * .04, .01, .03, .010, .010], [m * .15, .02, .06, .007, .007], [m * .27, .01, -.01, .003, .003]], 3, fur, {ink: .5});
      }
    }
  };

  const stock = new Map();
  function models(D) {
    if (stock.has(D)) return stock.get(D);
    const S = B.skeleton(), list = []; for (let i = 0; i < D.n; i++) list.push(D.parts(S, i));
    const build = fine => { const M = B.builder({sober: true}); list.forEach((P, i) => D.mesh(M, P, fine, i)); const m = M.done(); m.cache = {}; return m; };
    const out = {...S, list, models: [build(true), build(false)]}; stock.set(D, out); return out;
  }

  function make(D, {flat, r, floorAt, size}) {
    const S = models(D), rig = B.rigged(S, flat), at = rig.bones, settle = B.settler(rig, flat, floorAt); rig.group.scale.setScalar(size);
    const eu = new THREE.Euler(0, 0, 0, 'YXZ'), rot = (i, x, y = 0, z = 0) => at[i].quaternion.setFromEuler(eu.set(x, y, z, 'YXZ'));
    // a cada quien su sitio en la espiral, su vuelta y su talla
    const who = S.list.map((P, i) => { const a = i * 2.4 + r() * .5, d = .12 + .52 * sqrt((i + .5) / D.n); return {...P, x: sin(a) * d, z: cos(a) * d, w: (1.3 + r() * 1.4) * (r() < .5 ? -1 : 1), p: r() * 6.28, big: .88 + r() * .34, high: r(), rest: r() * 6.28, side: r() < .5 ? -1 : 1}; });
    let gy = null, run = 0;
    function step(dt, s) {
      const g = s.g, dead = clamp(g.limp || 0), go = clamp(s.v / .6), t = s.t;
      run += dt * (9 + s.v * 5) * (1 - dead);
      const y0 = s.y ?? floorAt(s.x, s.z); gy = gy === null || s.jumped ? y0 : gy + (y0 - gy) * min(1, dt * 10);
      rig.group.position.set(s.x, gy, s.z); rig.group.rotation.set(0, s.yaw, 0);
      const sn = sin(s.yaw), cs = cos(s.yaw), top = clamp((s.techo ?? 4) - .35, .9, 1.9);
      who.forEach((q, i) => {
        const a = t * q.w + q.p, rad = D.flies ? .18 : .11, spread = 1 + (g.scatter || 0) * .55;
        // da vueltas alrededor de su sitio; si el grupo avanza, mira hacia adelante
        let x = (q.x + sin(a) * rad) * spread, z = (q.z + cos(a * .83) * rad) * spread;
        const vx = cos(a) * q.w * rad, vz = -sin(a * .83) * q.w * .83 * rad + s.v * 1.6;
        let heading = atan2(vx, vz) * (1 - dead) + q.rest * dead;
        const dive = (g.rush || 0) * (.6 + .4 * sin(i * 1.7)); x *= 1 - dive * .55; z += dive * .65;
        const wx = s.x + (x * cs + z * sn) * size, wz = s.z + (-x * sn + z * cs) * size, ground = (floorAt(wx, wz) - gy) / size;
        const hop = D.flies ? 0 : abs(sin(run + q.p)) * .03 * go + arc(((g.bite || 0) + i * .13) % 1, 0, 1) * (g.rush || 0) * .28;
        const fly = D.flies ? mix(.65, top, q.high) + sin(t * 3.1 + q.p) * .12 - dive * .25 - (g.scatter || 0) * .1 : 0;
        const drop = D.flies ? ease(0, 1, clamp(dead * 1.35 - q.high * .35)) : dead;
        at[q.body].position.set(x, ground + mix(fly, D.flies ? .05 : 0, drop) + hop + (D.flies ? 0 : dead * .13 * q.big), z);
        at[q.body].scale.setScalar(q.big);
        const roll = D.flies ? drop * q.side * .25 : dead * q.side * (PI * (i % 3 ? .55 : 1));
        rot(q.body, D.flies ? .2 * dive + .15 * go : -.25 * dive, heading + .12 * sin(t * 7 + q.p) * (1 - dead), roll);
        if (q.wings) q.wings.forEach((id, k) => { const m = k ? -1 : 1; rot(id, 0, m * drop * .3, m * (mix(sin(t * 17 + q.p) * .85 + .1, -.04, drop))); });
        if (q.tail !== undefined) rot(q.tail, 0, .45 * sin(run * .6 + q.p) * (1 - dead), 0);
      });
      settle(dt, s, 0);
    }
    return {node: rig.node, group: rig.group, rig, who, step, dispose: rig.dispose, tris: S.models.map(m => m.tris)};
  }

  const ACTIONS = {
    atacar: {T: 1.2, hit: .55, at: u => ({rush: ease(.15, .55, u) * (1 - ease(.68, 1, u)), bite: ease(.2, .8, u) * 2})},
    golpe: {T: .8, hit: 0, at: u => ({scatter: arc(u, 0, 1)})},
    caer: {T: 1.8, hit: 0, stays: true, at: u => ({limp: ease(0, .8, u), scatter: .35 * ease(0, .4, u)})}
  };

  B.register('swarm-of-rats', {name: 'Enjambre de ratas', height: .35, radius: .85, speed: 1.4, view: 4, actions: ACTIONS, make: o => make(RATS, o)});
  B.register('swarm-of-bats', {name: 'Enjambre de murciélagos', height: 1.7, radius: .9, speed: 2.2, view: 5, look: 1.15, actions: ACTIONS, make: o => make(BATS, o)});
});
