/* Lumen · el esqueleto de los hongos: raíces que reptan, tallo en tres piezas, sombrero y ramas en cadena.
 * Hongo violeta: Mediano según el SRD 5.1; sus ramas alcanzan 3 m. Quieto parece un hongo más. Diseño propio. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  factory(node ? require('../assets/vendor/three.min.js') : root.THREE, node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, B) {
  'use strict';
  const {sin, cos, abs, min, max, floor, PI} = Math, {clamp, ease, mix, arc, V} = B;
  const C = {stalk: '#b9a7c9', shade: '#8d789f', cap: '#7a3f9d', dark: '#532a70', spot: '#d7b6ee', gill: '#c99ad0', root: '#6a5478', tip: '#e58ad6'};
  const CAP = 1.08, LEN = [.40, .40, .38, .36, .34, .32, .30], AROUND = [.75, -.75, 2.35, -2.45];

  // Por dónde va una rama, vista desde el sombrero. a: hacia qué lado mira; k: cuánto manda cada pose.
  function path(a, t, k) {
    const out = V(sin(a), 0, cos(a)), side = V(cos(a), 0, -sin(a)), w = sin(t * 1.1 + a * 3), w2 = cos(t * .83 + a * 5);
    const p0 = V().addScaledVector(out, .36).add(V(0, .02, 0)), p1 = V().addScaledVector(out, .95).add(V(0, .10 + .06 * w, 0)), p2 = V().addScaledVector(out, 1.05).addScaledVector(side, .22 * w).add(V(0, -.62, 0)), p3 = V().addScaledVector(out, .78 + .10 * w2).addScaledVector(side, .30 * w2).add(V(0, -.86 + .10 * w, 0));
    const blend = (to, n) => { if (!n) return; [p1, p2, p3].forEach((p, i) => p.lerp(to[i], clamp(n))); };
    blend([V().addScaledVector(out, .5).add(V(0, .85, -.25)), V().addScaledVector(out, .9).add(V(0, 1.25, -.5)), V().addScaledVector(out, .7).add(V(0, .7, -1.0))], k.raise);
    blend([V(sin(a) * .7, .55, 1.0), V(sin(a) * .35, .25, 2.2), V(sin(a) * .1, -.25, 3.2)], k.lash);
    blend([V().addScaledVector(out, .8).add(V(0, -.5, 0)), V().addScaledVector(out, 1.4).add(V(0, -1.4, 0)), V().addScaledVector(out, 2.4).addScaledVector(side, .4 * w).add(V(0, -1.6, 0))], k.limp);
    return B.curve(p0, p1, p2, p3, LEN);
  }

  let stock = null;
  function models() {
    if (stock) return stock;
    const S = B.skeleton(), base = S.bone('base', [0, .10, 0]), s1 = S.bone('tallo_1', [0, .38, 0], base), s2 = S.bone('tallo_2', [0, .72, 0], s1), cap = S.bone('sombrero', [0, CAP, 0], s2);
    const roots = []; for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .3; roots.push({a, id: S.bone('raiz_' + i, [sin(a) * .16, .14, cos(a) * .16], base)}); }
    const arms = AROUND.map((a, i) => { const pts = path(a, 0, {}).map(p => p.add(V(0, CAP, 0))), ids = []; for (let k = 0; k < LEN.length; k++) ids.push(S.bone(`rama_${i}_${k}`, pts[k].toArray(), k ? ids[k - 1] : cap)); return {a, i, pts, ids}; });
    const build = fine => {
      const M = B.builder(), n = fine ? 10 : 6, ln = fine ? 6 : 3;
      const bumps = p => { const h = sin(p[0] * 23 + p[2] * 17) + sin(p[1] * 29 - p[0] * 11); return h > .9; };
      M.loft((i, p) => p[1] < .38 ? [base, s1, clamp((p[1] - .1) / .28)] : p[1] < .72 ? [s1, s2, (p[1] - .38) / .34] : [s2, cap, clamp((p[1] - .72) / .36)], [[0, .05, 0, .27, .27], [0, .16, .01, .30, .29], [0, .38, .03, .19, .19], [0, .56, .02, .17, .17], [0, .72, -.01, .21, .20], [.01, .90, -.02, .16, .16], [.02, 1.10, 0, .20, .20]], n, C.stalk, {paint: (p, i) => i < 2 ? C.shade : C.stalk});
      // el sombrero, ladeado, con láminas por abajo y manchas claras
      M.loft(cap, [[.02, 1.02, 0, .14, .14], [.03, 1.05, 0, .52, .50], [.02, 1.14, .01, .64, .60], [0, 1.28, -.01, .50, .50], [-.03, 1.42, -.03, .34, .32], [-.07, 1.52, -.05, .17, .16], [-.11, 1.57, -.07, .04, .04]], fine ? 14 : 8, C.cap, {paint: (p, i) => i < 2 ? C.gill : i === 2 ? C.dark : bumps(p) ? C.spot : C.cap});
      if (fine) for (const [x, y, z, rr] of [[.30, 1.34, .22, .085], [-.36, 1.28, .16, .065], [.08, 1.45, -.24, .075], [-.18, 1.46, .16, .05], [.40, 1.24, -.22, .06]]) M.ball(cap, [x, y, z], [rr, rr * .6, rr], 7, 3, C.spot, {ink: .6});
      for (const R of roots) { const ox = sin(R.a), oz = cos(R.a); M.loft(R.id, [[ox * .12, .16, oz * .12, .11, .11], [ox * .34, .085, oz * .34, .085, .075], [ox * .52, .045, oz * .52, .05, .04], [ox * .66, .018, oz * .66, .012, .012]], ln, C.root); }
      for (const A of arms) {
        const N = LEN.length; M.loft(i => i === 0 ? [cap, A.ids[0], .5] : i < N ? [A.ids[i - 1], A.ids[i], .5] : A.ids[N - 1], A.pts.map((p, i) => { const rr = i === N ? .016 : mix(.095, .04, i / (N - 1)); return [p.x, p.y, p.z, rr, rr]; }), ln, C.shade, {paint: (p, i) => i >= N - 1 ? C.tip : i % 2 ? C.cap : C.shade});
        const end = A.pts[N]; M.ball(A.ids[N - 1], [end.x, end.y + .01, end.z], [.055, .055, .055], fine ? 6 : 4, fine ? 3 : 2, C.tip);
      }
      const m = M.done(); m.cache = {}; return m;
    };
    return stock = {...S, base, s1, s2, cap, roots, arms, models: [build(true), build(false)]};
  }

  function make({flat, r, floorAt, size}) {
    const S = models(), rig = B.rigged(S, flat), at = rig.bones, settle = B.settler(rig, flat, floorAt); rig.group.scale.setScalar(size);
    const rest = S.rest.map(p => V(...p)), chains = S.arms.map(A => B.chain(A.ids.map(i => at[i]), A.pts.map(p => p.clone().sub(rest[S.cap])), V(cos(A.a), 0, -sin(A.a))));
    const eu = new THREE.Euler(0, 0, 0, 'YXZ'), rot = (i, x, y = 0, z = 0) => at[i].quaternion.setFromEuler(eu.set(x, y, z, 'YXZ')), seed = r() * 9;
    let creep = 0, gy = null;
    function step(dt, s) {
      const g = s.g, go = clamp(s.v / .15), t = s.t + seed; creep += dt * (s.v + abs(s.spin) * .3) * 14;
      const y0 = s.y ?? floorAt(s.x, s.z); gy = gy === null || s.jumped ? y0 : gy + (y0 - gy) * min(1, dt * 8); rig.group.position.set(s.x, gy, s.z); rig.group.rotation.set(0, s.yaw, 0);
      const sway = .035 * sin(t * .9), lean = g.lean || 0, topple = g.topple || 0, wob = (g.shake || 0);
      at[S.base].position.set(g.x || 0, .10 + go * .02 * abs(sin(creep)), g.z || 0); rot(S.base, 0, go * .06 * sin(creep * .5), wob * .3);
      rot(S.s1, lean * .35 + topple * .95 + go * .06 * sin(creep), 0, sway + wob); rot(S.s2, lean * .35 + topple * .75, 0, sway * .7 - wob * .6); rot(S.cap, lean * .25 + topple * .35 - (g.nod || 0), sin(t * .4) * .05, -sway + wob * .8);
      const wide = 1 + .02 * sin(t * 1.6) - (g.wilt || 0) * .28; at[S.cap].scale.set(wide, 1 - (g.flat || 0) * .45 - .025 * sin(t * 1.6), wide); // al morir el sombrero se marchita
      S.roots.forEach((R, i) => { const step_ = go * max(0, sin(creep + i * PI)); rot(R.id, -cos(R.a) * step_ * .35 + (g.curl || 0) * -cos(R.a) * .2, go * .12 * cos(creep + i * PI), sin(R.a) * step_ * .35 + sin(R.a) * (g.curl || 0) * .2); });
      rig.group.updateMatrixWorld(true);
      // las ramas se calculan desde el sombrero, sin que ninguna atraviese el piso
      const floorY = floorAt(s.x, s.z) + .07 * size;
      S.arms.forEach((A, i) => { const front = i < 2; const pts = path(A.a, t, {raise: front ? (g.raise || 0) * (i ? g.second ?? 1 : 1) : (g.raise || 0) * .6, lash: front ? i ? g.lash2 || 0 : g.lash || 0 : 0, limp: g.limp || 0}); chains[i](B.lay(pts, at[S.cap].matrixWorld, floorY, clamp(g.limp || 0))); });
      settle(dt, s, s.down ? clamp(g.limp || 0) : 0);
    }
    return {node: rig.node, group: rig.group, rig, step, dispose: rig.dispose, tris: S.models.map(m => m.tris)};
  }

  const ACTIONS = {
    atacar: {T: 1.5, hit: .55, at: u => { const back = ease(0, .32, u) * (1 - ease(.40, .55, u)), one = ease(.40, .55, u) * (1 - ease(.68, .95, u)), two = ease(.52, .66, u) * (1 - ease(.76, 1, u)); return {raise: back, lash: one, lash2: two, lean: -.30 * back + .45 * one, nod: .15 * one}; }},
    golpe: {T: .8, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {shake: .22 * sin(t * 26) * (1 - u), lean: -.35 * k, flat: .5 * arc(u, 0, .45), raise: .35 * k}; }},
    caer: {T: 2.2, hit: 0, stays: true, at: (u, t) => { const over = ease(.18, .75, u); return {topple: over, lean: .1 * over, shake: .18 * sin(t * 22) * arc(u, 0, .3), limp: ease(.25, .8, u), flat: ease(.7, 1, u), wilt: ease(.6, 1, u), curl: over}; }}
  };

  B.register('violet-fungus', {name: 'Hongo violeta', height: 1.56, radius: 1.1, speed: .25, view: 7, actions: ACTIONS, make});
});
