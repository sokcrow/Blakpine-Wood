/* Lumen · el esqueleto de tentáculos: un cuerpo ancho sobre cuatro patas cortas, una boca enorme y dos tentáculos en cadena.
 * Otyugh: Grande según el SRD 5.1; sus tentáculos alcanzan 3 m. Carroñero con basura pegada al lomo y cinco ojos chicos sobre la boca. Diseño propio. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  factory(node ? require('../assets/vendor/three.min.js') : root.THREE, node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, B) {
  'use strict';
  const {sin, cos, abs, min, max, hypot, atan2, PI} = Math, {clamp, ease, mix, arc, V} = B;
  const C = {skin: '#8a8452', dark: '#5f5a38', belly: '#a89a72', blotch: '#7d4f62', mouth: '#3c1420', tongue: '#b35266', tooth: '#efe3bd', eye: '#ffd23e', pupil: '#231308', pad: '#a4647a', bone: '#e2d6b6', wood: '#6f4a2c', rust: '#9a5a36'};
  const LEN = [.36, .36, .34, .34, .32, .32, .30, .34, .32], BODY = [0, .95, 0];

  // Por dónde va un tentáculo, visto desde el cuerpo. m: lado. k: cuánto manda cada pose.
  function path(m, t, k) {
    const w = sin(t * 1.3 + m), w2 = cos(t * .9 + m * 2);
    const p0 = V(m * .66, .06, .50), p1 = V(m * 1.5, .70 + .12 * w, .70), p2 = V(m * 1.75 + .18 * w2, -.05 + .15 * w2, 1.35), p3 = V(m * 1.30 + .22 * w, -.62 + .10 * w, 1.75 + .12 * w2);
    const blend = (to, n) => { if (!n) return; [p1, p2, p3].forEach((p, i) => p.lerp(to[i], clamp(n))); };
    blend([V(m * 1.6, 1.0, .2), V(m * 1.7, 1.7, -.4), V(m * .9, 1.5, -.9)], k.raise);
    blend([V(m * 1.5, .6, 1.4), V(m * .9, .35, 2.7), V(m * .1, .05, 3.6)], k.lash);
    blend([V(m * 1.4, -.2, .8), V(m * 1.8, -.9, 1.4), V(m * 2.0 + .3 * w, -1.1, 2.4)], k.limp);
    return B.curve(p0, p1, p2, p3, LEN);
  }

  let stock = null;
  function models() {
    if (stock) return stock;
    const S = B.skeleton(), body = S.bone('cuerpo', BODY), jaw = S.bone('quijada', [0, .80, .45], body);
    const legs = []; for (const front of [true, false]) for (const m of [1, -1]) { const pts = (front ? [[.62, .74, .40], [.99, .48, .52], [.94, .17, .58], [.96, .09, .84]] : [[.64, .76, -.55], [1.01, .50, -.70], [.95, .17, -.72], [.97, .09, -.46]]).map(p => [m * p[0], p[1], p[2]]), tag = (front ? 'mano_' : 'pata_') + (m > 0 ? 'i' : 'd'), a = S.bone(tag + '_1', pts[0], body), b = S.bone(tag + '_2', pts[1], a), c = S.bone(tag + '_pie', pts[2], b); legs.push({front, m, pts, ids: [a, b, c]}); }
    const arms = [1, -1].map(m => { const pts = path(m, 0, {}).map(p => p.add(V(...BODY))), ids = []; for (let k = 0; k < LEN.length; k++) ids.push(S.bone(`tentaculo_${m > 0 ? 'i' : 'd'}_${k}`, pts[k].toArray(), k ? ids[k - 1] : body)); return {m, pts, ids}; });
    const build = fine => {
      const M = B.builder(), n = fine ? 10 : 6, ln = fine ? 7 : 4;
      const blot = p => sin(p[0] * 7.1 + p[2] * 4.3) + sin(p[2] * 8.7 - p[1] * 6.1) > 1.05;
      // el bulto del cuerpo; arriba de la boca el frente queda como un labio
      M.loft(body, [[0, .95, -1.16, .16, .14], [0, .99, -.94, .62, .50], [0, 1.08, -.50, .90, .70], [0, 1.10, -.04, .94, .71], [0, 1.14, .36, .86, .60], [0, 1.27, .66, .70, .40], [0, 1.30, .86, .52, .22], [0, 1.28, .97, .30, .08]], fine ? 16 : 8, C.skin, {paint: p => p[1] < .68 ? C.belly : blot(p) ? C.blotch : p[1] > 1.55 ? C.dark : C.skin});
      M.loft(body, [[0, 1.03, .16, .70, .34], [0, 1.02, .56, .62, .22], [0, 1.08, .80, .50, .08]], fine ? 10 : 6, C.mouth);
      M.loft(jaw, [[0, .70, .22, .48, .24], [0, .65, .55, .66, .22], [0, .66, .86, .60, .17], [0, .70, 1.05, .40, .10], [0, .72, 1.13, .16, .05]], fine ? 12 : 7, C.belly, {paint: p => p[1] > .74 ? C.mouth : blot(p) ? C.blotch : C.belly});
      M.loft(jaw, [[0, .80, .36, .20, .05], [0, .84, .70, .22, .05], [0, .80, .98, .13, .04], [0, .77, 1.10, .04, .02]], fine ? 7 : 4, C.tongue);
      // colmillos: arriba cuelgan del labio, abajo salen de la quijada
      const teeth = fine ? 11 : 6; for (let i = 0; i < teeth; i++) { const a = (i / (teeth - 1) - .5) * 2.5, x = sin(a), z = cos(a), long = i % 2 ? .13 : .20;
        M.loft(body, [[x * .56, 1.18, .58 + z * .40, .055, .055], [x * .55, 1.18 - long, .58 + z * .42, .004, .004]], fine ? 5 : 3, C.tooth, {ink: .6});
        M.loft(jaw, [[x * .55, .77, .62 + z * .43, .05, .05], [x * .54, .77 + long * .9, .62 + z * .45, .004, .004]], fine ? 5 : 3, C.tooth, {ink: .6}); }
      for (const [x, y, z, rr] of [[0, 1.60, .70, .105], [.28, 1.53, .74, .075], [-.28, 1.53, .74, .075], [.50, 1.40, .70, .055], [-.50, 1.40, .70, .055]]) { M.ball(body, [x, y, z], [rr * 1.35, rr * 1.2, rr], n, 4, C.dark); M.ball(body, [x, y + rr * .05, z + rr * .55], [rr, rr, rr * .8], fine ? 8 : 5, fine ? 4 : 2, C.eye, {ink: .5}); M.ball(body, [x, y, z + rr * 1.30], [rr * .22, rr * .62, rr * .14], 5, 2, C.pupil, {ink: 0}); }
      // basura en el lomo
      const stick = (a, b, rr, col, sides = 5) => M.loft(body, [[...a, rr, rr], [...b, rr, rr]], sides, col);
      stick([-.55, 1.62, -.62], [-.05, 1.96, -.20], .045, C.bone); for (const p of [[-.55, 1.62, -.62], [-.05, 1.96, -.20]]) M.ball(body, p, [.09, .09, .09], 6, 3, C.bone);
      stick([.20, 1.55, -.75], [.80, 1.86, -.45], .07, C.wood, 4); M.ball(body, [.46, 1.70, .02], [.26, .07, .26], fine ? 9 : 6, 3, C.rust);
      if (fine) { stick([.05, 1.70, -.55], [-.30, 2.02, -.70], .03, C.bone); M.ball(body, [-.45, 1.74, .10], [.13, .11, .14], 8, 4, C.bone); for (const [x, y, z] of [[-.75, 1.45, -.30], [.72, 1.50, -.35], [.10, 1.80, -.15], [-.20, 1.68, -.90]]) M.ball(body, [x, y, z], [.11, .09, .11], 7, 3, C.blotch); }
      for (const L of legs) {
        const [a, b, c, d] = L.pts, [i0, i1, i2] = L.ids, at = (p, q, t, w) => [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t), w, w];
        M.loft(i => i === 0 ? [body, i0, .5] : i0, [at(a, b, -.1, .24), at(a, b, .3, .23), at(a, b, 1.05, .16)], ln, C.skin);
        M.loft(i => i === 0 ? [i0, i1, .5] : i1, [at(b, c, -.04, .17), at(b, c, .6, .13), at(b, c, 1, .13)], ln, C.skin, {paint: (p, i) => i > 1 ? C.dark : C.skin});
        M.loft(i2, [[c[0], .13, c[2] - .10, .13, .12], [c[0], .12, c[2] + .06, .19, .13], [d[0], .09, d[2], .17, .09]], ln, C.dark, {flatBelow: .85});
        for (const k of [-1, 0, 1]) M.loft(i2, [[d[0] + k * .11, .08, d[2] - .02, .05, .05], [d[0] + k * .15, .02, d[2] + .16, .008, .008]], 3, C.tooth, {ink: .4});
      }
      for (const A of arms) {
        const N = LEN.length, wide = [.20, .17, .145, .125, .11, .095, .085, .17, .19, .02], thick = [.20, .17, .145, .125, .11, .095, .085, .09, .08, .02];
        M.loft(i => i === 0 ? [body, A.ids[0], .6] : i < N ? [A.ids[i - 1], A.ids[i], .5] : A.ids[N - 1], A.pts.map((p, i) => [p.x, p.y, p.z, wide[i], thick[i]]), ln, C.skin, {paint: (p, i) => i >= N - 2 ? C.pad : i % 2 ? C.skin : C.dark});
        // ganchos en la palma del extremo
        for (const k of fine ? [7, 8] : [8]) { const p = A.pts[k], q = A.pts[k + 1]; for (const u of [-1, 1]) { const x = mix(p.x, q.x, .3) + u * .10, y = mix(p.y, q.y, .3), z = mix(p.z, q.z, .3); M.loft(A.ids[k], [[x, y, z, .035, .035], [x + u * .09, y - .07, z + .06, .003, .003]], 3, C.tooth, {ink: .4}); } }
      }
      const m = M.done(); m.cache = {}; return m;
    };
    return stock = {...S, body, jaw, legs, arms, models: [build(true), build(false)]};
  }

  function make({flat, r, floorAt, size}) {
    const S = models(), rig = B.rigged(S, flat), at = rig.bones, settle = B.settler(rig, flat, floorAt); rig.group.scale.setScalar(size);
    const T = S.rest.map(p => V(...p)), eu = new THREE.Euler(0, 0, 0, 'YXZ'), rot = (i, x, y = 0, z = 0) => at[i].quaternion.setFromEuler(eu.set(x, y, z, 'YXZ')), m4 = new THREE.Matrix4(), seed = r() * 9;
    const legs = S.legs.map((L, i) => { const pts = L.pts.map(p => V(...p)), chain = B.chain(L.ids.map(id => at[id]), pts.map(p => p.clone().sub(T[S.body])), V(0, 0, 1)); return {...L, i, pts, chain, pole: V(L.m, .6, 0), l1: pts[0].distanceTo(pts[1]), l2: pts[1].distanceTo(pts[2]), x: pts[2].x, z: pts[2].z, phase: [0, .5, .75, .25][i]}; });
    const chains = S.arms.map(A => B.chain(A.ids.map(i => at[i]), A.pts.map(p => p.clone().sub(T[S.body])), V(1, 0, 0)));
    const walk = B.stepper(legs, {stride: .95, duty: .70, lift: .16, far: .4}, floorAt, size, r());
    let gy = null, dist = 0;
    function step(dt, s) {
      const g = s.g, limp = clamp(g.limp || 0), go = clamp(s.v / .4), t = s.t + seed;
      if (!s.down) dist = walk(dt, s); else for (const L of legs) { L.up = false; L.lift = 0; L.py = floorAt(L.px, L.pz); }
      const y0 = s.y ?? floorAt(s.x, s.z); gy = gy === null || s.jumped ? y0 : gy + (y0 - gy) * min(1, dt * 10); rig.group.position.set(s.x, gy, s.z); rig.group.rotation.set(0, s.yaw, 0);
      const breath = sin(t * 1.5), ph = dist * PI * 4;
      at[S.body].position.set(BODY[0] + (g.x || 0) + go * .05 * sin(ph / 2), BODY[1] + go * .03 * sin(ph) + .015 * breath * (1 - limp) + (g.y || 0), BODY[2] + (g.z || 0));
      rot(S.body, g.pitch || 0, go * .05 * sin(ph / 2), (g.roll || 0) + go * .05 * cos(ph / 2)); at[S.body].scale.set(1 + .015 * breath + .10 * (g.sag || 0), 1 + .02 * breath - .24 * (g.sag || 0), 1); // al morir se desinfla
      rot(S.jaw, (g.jaw || 0) + .06 + .05 * max(0, sin(t * .7)) * (1 - limp) + .02 * breath);
      rig.group.updateMatrixWorld(true); m4.copy(at[S.body].matrixWorld).invert();
      for (const L of legs) {
        const hip = L.pts[0].clone().sub(T[S.body]), foot = V(L.px, L.py + L.pts[2].y * size + L.lift, L.pz).applyMatrix4(m4);
        if (limp) { const out = V(L.m * 1.5, -.55, L.pts[2].z * 1.25).applyMatrix4(at[S.body].matrixWorld); out.y = floorAt(out.x, out.z) + .16 * size; foot.lerp(out.applyMatrix4(m4), ease(0, 1, limp)); } // muerto, las patas se abren sobre el piso
        const pts = B.ik(hip, foot, L.l1, L.l2, limp ? L.pole.clone().lerp(V(L.m * .3, 1, 0), limp) : L.pole), level = new THREE.Quaternion().setFromRotationMatrix(m4).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), s.yaw)), paw = L.pts[3].clone().sub(L.pts[2]), flatPaw = paw.clone().applyQuaternion(level);
        L.chain([...pts, pts[2].clone().add(flatPaw)]);
      }
      const floorY = floorAt(s.x, s.z) + .10 * size;
      S.arms.forEach((A, i) => chains[i](B.lay(path(A.m, t, {raise: g.raise || 0, lash: i ? g.lash2 || 0 : g.lash || 0, limp}), at[S.body].matrixWorld, floorY, limp)));
      settle(dt, s, s.down ? limp : 0);
    }
    return {node: rig.node, group: rig.group, rig, legs, step, dispose: rig.dispose, tris: S.models.map(m => m.tris)};
  }

  const ACTIONS = {
    atacar: {T: 1.6, hit: .52, at: u => { const back = ease(0, .30, u) * (1 - ease(.38, .52, u)), one = ease(.38, .52, u) * (1 - ease(.66, .92, u)), two = ease(.50, .64, u) * (1 - ease(.74, 1, u)), bite = arc(u, .55, 1); return {raise: back, lash: one, lash2: two, pitch: -.14 * back + .14 * one, z: -.15 * back + .28 * one, jaw: .50 * back + .55 * bite * (1 - ease(.8, .9, u))}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -.22 * k, y: -.10 * k, pitch: -.16 * k, roll: .10 * sin(t * 24) * (1 - u), jaw: .65 * k, raise: .45 * k}; }},
    caer: {T: 2.0, hit: 0, stays: true, at: (u, t) => { const over = ease(.2, .75, u); return {roll: .28 * over + .08 * sin(t * 20) * arc(u, 0, .35), pitch: .10 * over, y: -.34 * over, sag: ease(.4, 1, u), jaw: .55 * ease(.35, .85, u), limp: over, raise: .6 * arc(u, 0, .4)}; }}
  };

  B.register('otyugh', {name: 'Otyugh', height: 1.85, radius: 1.5, speed: 1.5, view: 8.4, actions: ACTIONS, make});
});
