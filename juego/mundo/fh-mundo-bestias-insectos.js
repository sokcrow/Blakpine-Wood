/* Lumen · el esqueleto de los bichos con caparazón: tronco de una o muchas piezas, patas de dos tramos y lo que cada uno traiga (pinzas, mandíbulas, antenas).
 * Escarabajo de fuego y ciempiés gigantes: Pequeños; cangrejo gigante: Mediano, según el SRD 5.1. Diseños propios.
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

  /* ---- los tres. Cada uno: bones(S) arma huesos y patas; mesh(M, S, fine) las piezas; pose(at, S, g, s, t, ctx) lo que no son patas. */
  const BEETLE = {
    gait: {cycle: .55, duty: .55, lift: .11},
    coat: {shell: '#7c1f24', shine: '#c93a2a', dark: '#24151c', leg: '#3a2028', glow: '#ffd23c', glow2: '#ff8a1e', eye: '#fff07a', horn: '#f0d9a8'},
    bones(S) {
      const C = this, body = S.bone('cuerpo', [0, .34, -.05]), head = S.bone('cabeza', [0, .34, .30], body), jaws = [1, -1].map(m => S.bone(m > 0 ? 'mandibula_i' : 'mandibula_d', [m * .10, .28, .46], head)), ants = [1, -1].map(m => S.bone(m > 0 ? 'antena_i' : 'antena_d', [m * .09, .46, .44], head)), wings = [1, -1].map(m => S.bone(m > 0 ? 'elitro_i' : 'elitro_d', [m * .03, .56, .16], body));
      const legs = []; [[.20, .42, .52], [.05, 0, .66], [-.14, -.44, .54]].forEach(([hz, fz, fx], i) => { for (const m of [1, -1]) legs.push(leg(S, body, 'pata_' + (m > 0 ? 'i' : 'd') + (i + 1), m, [m * .20, .28, hz], [m * fx, .02, fz], .32, .36, ((i % 2) + (m > 0 ? 0 : 1)) % 2 * .5)); });
      return {body, head, jaws, ants, wings, legs, C};
    },
    mesh(M, S, fine) {
      const C = this.coat, n = fine ? 10 : 6, ln = fine ? 6 : 3;
      M.loft(S.body, [[0, .30, -.46, .10, .08], [0, .31, -.30, .27, .16], [0, .32, -.04, .31, .17], [0, .33, .18, .25, .16], [0, .33, .30, .16, .11]], n, C.dark);
      // los élitros: dos medias cúpulas que se abren un poco al atacar
      S.wings.forEach((id, k) => { const m = k ? -1 : 1; M.loft(id, [[m * .07, .53, .20, .09, .06], [m * .17, .50, .06, .21, .17], [m * .19, .48, -.20, .23, .20], [m * .14, .43, -.44, .18, .15], [m * .05, .36, -.58, .05, .04]], n, C.shell, {paint: (p, i) => p[1] > .58 ? C.shine : C.shell}); });
      // las dos bolsas que alumbran
      for (const m of [1, -1]) M.ball(S.body, [m * .20, .50, .25], [.11, .10, .10], fine ? 9 : 5, fine ? 5 : 2, C.glow, {ink: .7});
      M.ball(S.body, [0, .30, -.52], [.12, .09, .10], fine ? 8 : 5, fine ? 4 : 2, C.glow2, {ink: .7});
      M.loft(S.head, [[0, .34, .28, .15, .12], [0, .36, .40, .19, .15], [0, .34, .52, .14, .11], [0, .31, .58, .07, .05]], n, C.dark);
      for (const m of [1, -1]) { M.ball(S.head, [m * .14, .42, .50], [.052, .052, .048], fine ? 8 : 5, fine ? 4 : 2, C.eye, {ink: .6}); M.ball(S.head, [m * .16, .43, .565], [.022, .03, .012], 4, 2, C.dark, {ink: 0}); }
      S.jaws.forEach((id, k) => { const m = k ? -1 : 1; M.loft(id, [[m * .09, .28, .46, .055, .045], [m * .19, .26, .63, .045, .035], [m * .11, .24, .77, .025, .02], [m * .02, .24, .80, .004, .004]], fine ? 6 : 4, C.horn); });
      S.ants.forEach((id, k) => { const m = k ? -1 : 1; M.loft(id, [[m * .09, .46, .46, .018, .018], [m * .22, .68, .58, .014, .014], [m * .34, .74, .74, .012, .012]], 4, C.dark); M.ball(id, [m * .34, .74, .74], [.04, .04, .04], fine ? 6 : 4, 2, C.glow2); });
      for (const L of S.legs) limb(M, L, ln, .06, C.leg, C.dark, C.shine);
    },
    pose(ctx, g, t) {
      const {rot, S, walk} = ctx;
      rot(S.body, g.pitch || 0, walk * .04 * sin(ctx.ph), g.roll || 0);
      rot(S.head, (g.head || 0) + .04 * sin(t * 2.2), .08 * sin(t * .8), 0);
      S.jaws.forEach((id, k) => { const m = k ? -1 : 1; rot(id, 0, m * ((g.jaw || 0) + .08 * max(0, sin(t * 2.6))), 0); });
      S.ants.forEach((id, k) => rot(id, .16 * sin(t * 2.1 + k * 2) - (g.ears || 0), .14 * sin(t * 1.4 + k), 0));
      S.wings.forEach((id, k) => { const m = k ? -1 : 1; rot(id, -(g.open || 0) * .35, -m * (g.open || 0) * .25, m * (g.open || 0) * .55); });
    }
  };

  const SEGS = 9, SEG = .17;
  const CENTIPEDE = {
    gait: {cycle: .42, duty: .6, lift: .08},
    coat: {shell: '#b8461f', band: '#ffb13c', dark: '#3a1712', leg: '#e0a03a', eye: '#d6ff3a', fang: '#fff0cc'},
    bones(S) {
      const base = S.bone('base', [0, .22, 0]), segs = [], legs = [];
      for (let i = 0; i < SEGS; i++) {
        const z = .66 - i * SEG, id = S.bone('anillo_' + i, [0, .22 + (i === 0 ? .07 : 0), z], base); segs.push(id);
        if (i) for (const m of [1, -1]) legs.push(leg(S, id, `pata_${m > 0 ? 'i' : 'd'}${i}`, m, [m * .11, .19, z], [m * .40, .015, z - .02], .20, .26, ((i * .17 + (m > 0 ? 0 : .5)) % 1)));
      }
      const fangs = [1, -1].map(m => S.bone(m > 0 ? 'forcipula_i' : 'forcipula_d', [m * .11, .24, .74], segs[0])), ants = [1, -1].map(m => S.bone(m > 0 ? 'antena_i' : 'antena_d', [m * .08, .38, .78], segs[0])), tails = [1, -1].map(m => S.bone(m > 0 ? 'cola_i' : 'cola_d', [m * .07, .22, .66 - (SEGS - 1) * SEG - .08], segs[SEGS - 1]));
      return {base, segs, fangs, ants, tails, legs};
    },
    mesh(M, S, fine) {
      const C = this.coat, n = fine ? 9 : 6, ln = fine ? 5 : 3;
      for (let i = 1; i < SEGS; i++) {
        const z = .66 - i * SEG, w = i < SEGS - 2 ? .17 : .17 - (i - SEGS + 3) * .025;
        M.loft(S.segs[i], [[0, .21, z + .11, w * .55, w * .35], [0, .23, z + .05, w, w * .70], [0, .23, z - .05, w * .96, w * .66], [0, .22, z - .11, w * .45, w * .30]], n, C.shell, {paint: (p, j) => p[1] < .19 ? C.band : j === 2 ? C.band : C.shell, flatBelow: .6});
        if (fine) M.loft(S.segs[i], [[0, .33, z, .03, .03], [0, .43, z - .09, .004, .004]], 4, C.dark, {ink: .6});
      }
      const h = S.segs[0];
      M.loft(h, [[0, .26, .57, .11, .09], [0, .31, .68, .22, .15], [0, .31, .81, .21, .14], [0, .29, .91, .10, .07]], fine ? 12 : 7, C.dark);
      for (const m of [1, -1]) { M.ball(h, [m * .12, .40, .82], [.05, .05, .046], fine ? 8 : 5, fine ? 4 : 2, C.eye, {ink: .6}); M.ball(h, [m * .13, .41, .882], [.018, .045, .01], 4, 2, C.dark, {ink: 0}); }
      S.fangs.forEach((id, k) => { const m = k ? -1 : 1; M.loft(id, [[m * .11, .22, .74, .06, .05], [m * .22, .18, .92, .045, .038], [m * .14, .14, 1.04, .022, .02], [m * .03, .13, 1.06, .003, .003]], fine ? 6 : 4, C.shell, {paint: (p, j) => j > 1 ? C.fang : C.shell}); });
      S.ants.forEach((id, k) => { const m = k ? -1 : 1; M.loft(id, [[m * .08, .40, .80, .02, .02], [m * .22, .58, .96, .015, .015], [m * .38, .52, 1.14, .006, .006]], 4, C.band); });
      const tz = .66 - (SEGS - 1) * SEG - .08;
      S.tails.forEach((id, k) => { const m = k ? -1 : 1; M.loft(id, [[m * .07, .22, tz, .04, .035], [m * .17, .24, tz - .17, .025, .02], [m * .21, .30, tz - .34, .004, .004]], ln, C.leg); });
      for (const L of S.legs) limb(M, L, ln, .038, C.leg, C.dark, C.band);
    },
    pose(ctx, g, t) {
      const {rot, at, S, walk, rest} = ctx, dead = clamp(g.limp || 0), base = rest[S.base];
      let x = 0, z = .66, heading = 0;
      S.segs.forEach((id, i) => {
        const k = i / (SEGS - 1), wave = sin(ctx.ph * .8 - i * .85) * (.05 * walk + .012) * (1 - dead) * (i ? 1 : .5);
        // muerto, se enrosca: cada anillo gira un poco más que el anterior y queda panza arriba
        if (i) { heading += dead * .52; x -= sin(heading) * SEG; z -= cos(heading) * SEG; }
        const rear = g.rear || 0, up = i < 4 ? rear * (4 - i) / 4 : 0;
        at[id].position.set(x + wave + (g.x || 0) * (1 - k) - base[0], up * .34 + (i ? 0 : .07 * (1 - dead)) + (.22 - base[1]), z + (g.z || 0) * (1 - k) - up * .08 - base[2]);
        rot(id, -up * .55 + (i < 2 ? g.pitch || 0 : 0), heading + wave * 1.6 + (i ? 0 : .06 * sin(t * .8)), dead * PI * ease(0, 1, dead * 1.5 - k * .4) + (g.roll || 0) * sin(i + t * 20));
      });
      S.fangs.forEach((id, k) => { const m = k ? -1 : 1; rot(id, 0, m * ((g.jaw || 0) + .10 * max(0, sin(t * 3))), 0); });
      S.ants.forEach((id, k) => rot(id, .18 * sin(t * 2.4 + k * 2) - (g.ears || 0), .18 * sin(t * 1.7 + k), 0));
      S.tails.forEach((id, k) => rot(id, -.1 * sin(t * 1.9 + k), (k ? -1 : 1) * .15 * sin(t * 1.3), 0));
    }
  };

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
        if (dead) { const curl = hip.clone().add(V(L.side * L.l1 * .55 + .04 * sin(t * 21 + L.phase * 9) * (g.twitch || 0), D === CENTIPEDE ? L.l2 * .35 : -L.l1 * .35, .03 * sin(t * 17 + L.phase * 7) * (g.twitch || 0))); tip = foot.lerp(curl, D.sprawl ? dead * .35 : dead); }
        if (dead && D.sprawl) pole = L.pole.clone().lerp(V(L.side, .15, -.3), dead); // las patas del cangrejo se desparraman
        L.chain(B.ik(hip, tip, L.l1, L.l2, pole));
      }
      settle(dt, s, s.down ? dead : 0);
    }
    return {node: rig.node, group: rig.group, rig, legs, step, dispose: rig.dispose, tris: S.models.map(m => m.tris)};
  }

  const BEETLE_ACTS = {
    atacar: {T: 1.05, hit: .52, at: u => { const back = ease(0, .30, u) * (1 - ease(.40, .52, u)), lunge = ease(.38, .52, u) * (1 - ease(.68, 1, u)); return {z: -.12 * back + .30 * lunge, pitch: -.22 * back + .16 * lunge, head: -.25 * back + .20 * lunge, jaw: .75 * ease(.15, .40, u) * (1 - ease(.50, .58, u)), open: back + lunge * .5}; }},
    golpe: {T: .6, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -.16 * k, y: -.06 * k, pitch: -.18 * k, roll: .16 * sin(t * 30) * (1 - u), jaw: .5 * k, ears: .8 * k, open: .4 * k}; }},
    caer: {T: 1.8, hit: 0, stays: true, at: (u, t) => { const over = ease(.18, .65, u); return {roll: PI * over + .10 * sin(t * 24) * arc(u, 0, .3), y: .28 * arc(u, .18, .65), limp: ease(.3, .85, u), twitch: arc(u, .5, 1), jaw: .4 * over}; }}
  };
  const CENTIPEDE_ACTS = {
    atacar: {T: 1.1, hit: .54, at: u => { const up = ease(0, .32, u) * (1 - ease(.42, .54, u)), strike = ease(.42, .54, u) * (1 - ease(.68, 1, u)); return {rear: up, z: -.10 * up + .36 * strike, jaw: .70 * ease(.15, .42, u) * (1 - ease(.50, .58, u))}; }},
    golpe: {T: .65, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -.18 * k, rear: .35 * k, roll: .45 * k * (1 - u), x: .06 * sin(t * 28) * (1 - u), jaw: .6 * k, ears: .8 * k}; }},
    caer: {T: 1.9, hit: 0, stays: true, at: u => ({limp: ease(.1, .8, u), rear: .8 * arc(u, 0, .4), twitch: arc(u, .45, 1), jaw: .5 * ease(.3, .7, u)})}
  };
  const CRAB_ACTS = {
    atacar: {T: 1.3, hit: .55, at: u => { const up = ease(0, .32, u) * (1 - ease(.42, .55, u)), snap = ease(.42, .55, u) * (1 - ease(.70, 1, u)); return {claws: up, sweep: snap, chop: .18 * snap, open: .85 * ease(.08, .32, u) * (1 - ease(.52, .58, u)), z: -.08 * up + .18 * snap, pitch: -.14 * up + .10 * snap}; }},
    golpe: {T: .65, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -.16 * k, y: -.08 * k, pitch: -.14 * k, roll: .12 * sin(t * 28) * (1 - u), claws: .35 * k, ears: .9 * k}; }},
    caer: {T: 1.8, hit: 0, stays: true, at: (u, t) => { const down = ease(.2, .7, u); return {y: -.40 * down, splay: .42 * down, limp: down, claws: .7 * arc(u, 0, .45), open: .5 * down, twitch: arc(u, .45, 1), roll: .08 * sin(t * 22) * arc(u, 0, .35)}; }}
  };

  B.register('giant-fire-beetle', {name: 'Escarabajo de fuego', height: .62, radius: .6, speed: 1.5, view: 4.4, actions: BEETLE_ACTS, make: o => make(BEETLE, o)});
  B.register('giant-centipede', {name: 'Ciempiés gigante', height: .45, radius: .7, speed: 1.5, view: 4.8, actions: CENTIPEDE_ACTS, make: o => make(CENTIPEDE, o)});
  B.register('giant-crab', {name: 'Cangrejo gigante', height: .98, radius: .9, speed: 1.4, view: 5.8, actions: CRAB_ACTS, make: o => make(CRAB, o)});
});
