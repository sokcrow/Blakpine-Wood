/* Lumen · las rarezas de cueva: manto oscuro, grick, mímico, roper y capa acechadora. Tamaños según el SRD 5.1. Diseños propios.
 * Con s.posado se quedan haciéndose pasar por otra cosa: el manto cuelga del techo (s.techo) como estalactita, el mímico es un cofre,
 * el roper es una estalagmita y la capa es una tela tirada en el piso. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  factory(node ? require('../assets/vendor/three.min.js') : root.THREE, node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, B) {
  'use strict';
  const {sin, cos, abs, min, max, atan2, hypot, PI} = Math, TAU = PI * 2, {clamp, ease, mix, arc, V} = B;

  /* ---- lo común: cada una declara sus huesos, sus tentáculos (que nunca atraviesan el piso), su malla y cómo se mueve. */
  const stock = new Map();
  function models(D) {
    if (stock.has(D)) return stock.get(D);
    const S = B.skeleton(), parts = D.bones(S);
    const tents = (D.tents ? D.tents(parts) : []).map((T, i) => { const at = S.rest[T.parent], pts = B.curve(...T.shape(0, {}, 0), T.len).map(p => p.add(V(...at))), ids = []; for (let k = 0; k < T.len.length; k++) ids.push(S.bone(`tentaculo_${i}_${k}`, pts[k].toArray(), k ? ids[k - 1] : T.parent)); return {...T, i, pts, ids}; });
    const build = fine => {
      const M = B.builder(); D.mesh(M, parts, fine);
      for (const T of tents) { const N = T.len.length; M.loft(i => i === 0 ? [T.parent, T.ids[0], .5] : i < N ? [T.ids[i - 1], T.ids[i], .5] : T.ids[N - 1], T.pts.map((p, i) => { const rr = i === N ? T.thin : mix(T.thick, T.thin * 2, i / (N - 1)); return [p.x, p.y, p.z, rr, rr]; }), fine ? 6 : 3, T.color, {paint: (p, i) => i >= N - 1 ? T.tip : i % 2 ? T.band : T.color}); if (T.ball) { const e = T.pts[N]; M.ball(T.ids[N - 1], [e.x, e.y, e.z], [T.ball, T.ball, T.ball], fine ? 6 : 4, fine ? 3 : 2, T.tip); } }
      const m = M.done(); m.cache = {}; return m;
    };
    const out = {...S, parts, tents, models: [build(true), build(false)]}; stock.set(D, out); return out;
  }

  function make(D, {flat, r, floorAt, size}) {
    const S = models(D), rig = B.rigged(S, flat), at = rig.bones, settle = B.settler(rig, flat, floorAt); rig.group.scale.setScalar(size);
    const rest = S.rest.map(p => V(...p)), chains = S.tents.map(T => B.chain(T.ids.map(i => at[i]), T.pts.map(p => p.clone().sub(rest[T.parent])), T.side));
    const eu = new THREE.Euler(0, 0, 0, 'YXZ'), rot = (i, x, y = 0, z = 0) => at[i].quaternion.setFromEuler(eu.set(x, y, z, 'YXZ')), seed = r() * 9;
    const move = (i, x, y, z) => at[i].position.set(x, y, z), grow = (i, x, y = x, z = x) => at[i].scale.set(x, y, z);
    let creep = 0, gy = null, perch = null;
    function step(dt, s) {
      const g = s.g, t = s.t + seed, go = clamp(s.v / .3); creep += dt * (s.v + abs(s.spin) * .3) * (D.beat || 6);
      perch = perch === null || s.jumped ? (s.posado ? 1 : 0) : clamp(perch + (s.posado && !s.down && !s.acting ? dt * 1.4 : -dt * 4));
      const y0 = s.y ?? floorAt(s.x, s.z); gy = gy === null || s.jumped ? y0 : gy + (y0 - gy) * min(1, dt * 8);
      const ctx = {g, t, go, s, creep, perch, rot, move, grow, dead: clamp(g.limp || 0), lift: 0};
      D.pose(ctx, S.parts);
      const shown = max(.02, 1 - ctx.perch); if (S.parts.face !== undefined) grow(S.parts.face, shown); if (D.tuck) for (const T of S.tents) grow(T.ids[0], shown);
      rig.group.position.set(s.x, gy + ctx.lift * size, s.z); rig.group.rotation.set(0, s.yaw, 0); rig.group.updateMatrixWorld(true);
      const ground = floorAt(s.x, s.z);
      S.tents.forEach((T, i) => { const pts = B.curve(...T.shape(t, g, ctx.perch, ctx), T.len); chains[i](B.lay(pts, at[T.parent].matrixWorld, ground + (T.thick + .01) * size, ctx.dead * (T.heavy ?? 1))); });
      settle(dt, s, s.down ? ctx.dead : 0);
    }
    return {node: rig.node, group: rig.group, rig, step, dispose: rig.dispose, tris: S.models.map(m => m.tris)};
  }
  // Mezcla los cuatro puntos de una pose con los de otra.
  const blend = (pts, to, k) => { if (k) pts.forEach((p, i) => p.lerp(V(...to[i]), clamp(k))); return pts; };
  const tent = (parent, len, thick, thin, color, band, tip, a, shape, extra = {}) => ({parent, len, thick, thin, color, band, tip, side: V(cos(a), 0, -sin(a)), shape, ...extra});
  const eye = (M, bone, [x, y, z], r, fine, white = '#fff4d0', pupil = '#1c1008') => { M.ball(bone, [x, y, z], [r, r * 1.05, r * .85], fine ? 10 : 6, fine ? 5 : 3, white, {ink: .7}); M.ball(bone, [x, y, z + r * .84], [r * .32, r * .56, r * .18], 5, 2, pupil, {ink: 0}); };
  const fang = (M, bone, from, to, w, sides, color = '#fff0c8') => M.loft(bone, [[...from, w, w], [...to, .004, .004]], sides, color, {ink: .5});

  /* ---- Manto oscuro (Pequeño): una campana con un ojo y faldón de tentáculos. Flota; posado cuelga del techo. */
  const MANTLE = {
    bones(S) { const body = S.bone('cuerpo', [0, .55, 0]), face = S.bone('cara', [0, .62, .12], body), lid = S.bone('parpado', [0, .66, .2], face); return {body, face, lid}; },
    tents: P => [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i / 8 * TAU + PI / 8; return tent(P.body, [.17, .16, .15, .13], .075, .012, '#5a3a6a', '#46285a', '#e0587a', a, (t, g, perch) => {
      const s = sin(a), c = cos(a), w = sin(t * 2.4 + i * 1.7) * (1 - perch);
      const pts = [V(s * .24, -.10, c * .24), V(s * .48, -.24 + .05 * w, c * .48), V(s * .50, -.44 - .04 * w, c * .50), V(s * (.54 + .06 * w), -.58, c * (.54 + .06 * w))];
      blend(pts, [[s * .24, -.10, c * .24], [s * .18, -.30, c * .18], [s * .08, -.52, c * .08], [0, -.72, 0]], perch);
      blend(pts, [[s * .24, -.10, c * .24], [s * .72, -.02, c * .72], [s * .92, .22, c * .92], [s * .80, .42, c * .80]], g.open);
      blend(pts, [[s * .24, -.10, c * .24], [s * .30, -.34, c * .30 + .3], [s * .14, -.50, c * .14 + .45], [0, -.52, .42]], g.close);
      return blend(pts, [[s * .24, -.10, c * .24], [s * .50, -.40, c * .50], [s * .70, -.55, c * .70], [s * .95, -.55, c * .95]], g.limp);
    }); }),
    mesh(M, P, fine) {
      const n = fine ? 14 : 8;
      M.loft(P.body, [[0, .42, 0, .22, .22], [0, .46, 0, .34, .34], [0, .58, 0, .33, .33], [0, .74, -.01, .25, .25], [0, .88, -.03, .14, .14], [0, 1.00, -.05, .03, .03]], n, '#6a4678', {paint: (p, i) => i < 1 ? '#2a1430' : i > 3 ? '#46285a' : sin(p[0] * 31 + p[1] * 19) > .8 ? '#8a5a92' : '#6a4678'});
      eye(M, P.face, [0, .62, .27], .14, fine, '#ffd83a');
      M.loft(P.lid, [[-.17, .70, .33, .02, .02], [0, .76, .40, .05, .04], [.17, .70, .33, .02, .02]], fine ? 6 : 4, '#46285a');
      for (const m of [1, -1]) fang(M, P.face, [m * .10, .46, .30], [m * .08, .33, .34], .035, fine ? 5 : 3);
    },
    pose({t, go, s, perch, rot, dead, g, move, grow, ...c}, P) {
      const ctx = arguments[0], hang = s.techo ? s.techo - 1.01 : 1.2, fly = .95 + .08 * sin(t * 2.4) + (g.y || 0);
      ctx.lift = mix(mix(fly, hang, perch), -.3, dead);
      move(P.body, 0, .55, g.z || 0); rot(P.body, (g.pitch || 0) + go * .18, perch ? 0 : sin(t * .5) * .1, (g.roll || 0) * 1);
      grow(P.body, 1 + .04 * sin(t * 4.8) * (1 - perch) + (g.puff || 0), 1 - .03 * sin(t * 4.8) * (1 - perch) - (g.puff || 0), 1 + .04 * sin(t * 4.8) * (1 - perch) + (g.puff || 0));
      rot(P.lid, .5 * max(perch, dead) + (sin(t * .9) > .97 ? .5 : 0), 0, 0);
    }
  };
  const MANTLE_ACTS = {
    atacar: {T: 1.4, hit: .56, at: u => { const back = ease(0, .3, u) * (1 - ease(.40, .55, u)), grab = ease(.40, .56, u) * (1 - ease(.72, 1, u)); return {open: back, close: grab, y: .35 * back - .15 * grab, z: -.15 * back + .55 * grab, pitch: -.2 * back + .5 * grab}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -.25 * k, pitch: -.35 * k, roll: .2 * sin(t * 26) * (1 - u), puff: .12 * k, y: -.12 * k}; }},
    caer: {T: 1.6, hit: 0, stays: true, at: (u, t) => { const drop = ease(.12, .6, u); return {limp: drop, roll: .25 * sin(t * 18) * arc(u, 0, .4) + .35 * drop, puff: .18 * ease(.55, .9, u)}; }}
  };

  /* ---- Grick (Mediano): un gusano de caverna con pico y cuatro tentáculos. Repta ondulando y levanta la parte de adelante. */
  const GN = 9, grickR = k => .08 + .15 * ease(0, .55, k) - .03 * ease(.75, 1, k), grickRest = i => { const k = i / (GN - 1), up = ease(.55, 1, k); return [0, grickR(k) + .02 + .54 * up, -1.25 + 1.75 * k - .10 * up]; };
  const GRICK = {
    beat: 5,
    bones(S) {
      const root = S.bone('base', [0, .05, 0]), segs = []; for (let i = 0; i < GN; i++) segs.push(S.bone('tramo_' + i, grickRest(i), root));
      const head = S.bone('cabeza', [0, .79, .56], root), jaws = [S.bone('pico_arriba', [0, .82, .74], head), S.bone('pico_abajo', [0, .76, .74], head)];
      return {root, segs, head, jaws};
    },
    tents: P => [[1, .16], [-1, .16], [1, -.10], [-1, -.10]].map(([m, h], i) => tent(P.head, [.19, .18, .17, .15, .13], .07, .012, '#b8c46a', '#8a9a4a', '#e07a5a', m * PI / 2, (t, g) => {
      const w = sin(t * 2.2 + i * 2), w2 = cos(t * 1.6 + i);
      const pts = [V(m * .12, h * .8, .06), V(m * .40, h * 2 + .05 * w, .20), V(m * (.56 + .08 * w2), h * 2.4, .34 + .05 * w), V(m * (.52 + .10 * w), h * 1.4 - .10, .52)];
      blend(pts, [[m * .12, h * .8, .06], [m * .52, h * 3, -.05], [m * .70, h * 3.5, -.28], [m * .62, h * 3, -.5]], g.raise);
      blend(pts, [[m * .12, h * .8, .06], [m * .34, h * 1.4, .50], [m * .22, h, .90], [m * .05, h * .3, 1.18]], g.lash);
      return blend(pts, [[m * .12, h * .8, .06], [m * .40, -.1, .20], [m * .62, -.5, .30], [m * .80, -.6, .45]], g.limp);
    })),
    mesh(M, P, fine) {
      const n = fine ? 12 : 6, rings = [[0, .10, -1.62, .02, .02]], ids = [P.segs[0]];
      for (let i = 0; i < GN; i++) { const [x, y, z] = grickRest(i), r = grickR(i / (GN - 1)); rings.push([x, y, z, r * 1.1, r]); ids.push(P.segs[i]); }
      rings.push([0, .79, .60, .17, .16]); ids.push(P.head);
      M.loft(i => ids[i], rings, n, '#7a8a46', {paint: (p, i) => p[1] < rings[i][1] - .08 ? '#d8cc8a' : i % 2 ? '#5f7038' : '#7a8a46'});
      if (fine) for (let i = 2; i < GN - 1; i++) { const [x, y, z] = grickRest(i); M.loft(P.segs[i], [[x, y + .16, z, .05, .05], [x, y + .33, z - .09, .004, .004]], 4, '#3a4424'); }
      M.loft(P.head, [[0, .79, .50, .17, .16], [0, .80, .66, .20, .18], [0, .80, .78, .14, .12]], n, '#8a9a4a');
      P.jaws.forEach((j, k) => { const m = k ? -1 : 1; M.loft(j, [[0, .80 + m * .04, .74, .11, .055], [0, .80 + m * .05, .92, .07, .04], [0, .80 - m * .03, 1.06, .004, .004]], fine ? 7 : 4, '#e8c060'); });
      for (const m of [1, -1]) eye(M, P.head, [m * .15, .91, .68], .07, fine, '#ff9a3a');
    },
    pose({g, t, go, creep, rot, move, dead}, P) {
      const pts = [];
      for (let i = 0; i < GN; i++) {
        const k = i / (GN - 1), [, y, z] = grickRest(i), up = ease(.55, 1, k), wave = sin(creep - i * .9) * (.07 + .05 * (1 - k)) * go + sin(t * .9 - i * .8) * .025 * (1 - up);
        const coil = dead * sin(k * PI * 1.5) * .42, strike = (g.strike || 0) * up, rear = (g.rear || 0) * up;
        pts.push([wave * (1 - up * .7) * (1 - dead) + coil, mix(y + rear * .28 - strike * .30, grickR(k) * .9, dead), z - rear * .22 + strike * .52]);
        move(P.segs[i], ...pts[i].map((v, j) => j === 1 ? v - .05 : v));
      }
      P.segs.forEach((b, i) => { const a = pts[max(0, i - 1)], c = pts[min(GN - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2]; rot(b, -atan2(dy, hypot(dx, dz)) * .6, atan2(dx, dz), 0); });
      const end = pts[GN - 1];
      move(P.head, end[0], end[1] - .03, end[2] + .05 + (g.z || 0));
      rot(P.head, (g.pitch || 0) + .05 * sin(t * 1.4) * (1 - dead), (g.turn || 0) + .14 * sin(t * .6) * (1 - dead), dead * 1.35);
      P.jaws.forEach((j, k) => rot(j, (k ? 1 : -1) * ((g.jaw || 0) + .10 * max(0, sin(t * 1.7)) * (1 - dead) + .25 * dead)));
    }
  };
  const GRICK_ACTS = {
    atacar: {T: 1.4, hit: .55, at: u => { const back = ease(0, .32, u) * (1 - ease(.42, .55, u)), hit = ease(.42, .55, u) * (1 - ease(.70, 1, u)); return {rear: back - .2 * hit, strike: hit, raise: back, lash: hit, jaw: .6 * ease(.2, .42, u) * (1 - ease(.54, .62, u)), pitch: -.25 * back + .2 * hit}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {rear: -.3 * k, strike: -.25 * k, raise: .5 * k, pitch: -.5 * k, turn: .35 * sin(t * 24) * (1 - u), jaw: .5 * k}; }},
    caer: {T: 2.0, hit: 0, stays: true, at: (u, t) => { const down = ease(.2, .75, u); return {limp: down, rear: .6 * arc(u, 0, .35), turn: .5 * sin(t * 18) * arc(u, 0, .4), jaw: .6 * down, pitch: -.4 * arc(u, 0, .35)}; }}
  };

  /* ---- Mímico (Mediano): un cofre con dientes, lengua y patas de baba. Posado no se distingue de un cofre. */
  const MIMIC = {
    beat: 7, tuck: true,
    bones(S) {
      const base = S.bone('base', [0, 0, 0]), lid = S.bone('tapa', [0, .58, -.34], base), eyes = S.bone('ojos', [0, .84, .36], lid), feet = [];
      for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) feet.push({x, z, id: S.bone(`pata_${feet.length}`, [x * .42, .16, z * .24], base)});
      return {base, lid, eyes, feet};
    },
    tents: P => [tent(P.base, [.20, .19, .18, .17, .15, .14], .12, .05, '#e0587a', '#c83c66', '#f08aa0', 0, (t, g, perch) => {
      const w = sin(t * 2), pts = [V(0, .54, -.10), V(0, .66, .36), V(.07 * w, .34, .74), V(.18 * w, .30 + .05 * w, .90)];
      blend(pts, [[0, .50, -.12], [0, .50, 0], [0, .50, .08], [0, .50, .14]], perch);
      blend(pts, [[0, .54, -.10], [0, .95, .50], [0, .80, 1.15], [0, .55, 1.60]], g.lash);
      return blend(pts, [[0, .54, -.10], [0, .60, .45], [.20, .10, .80], [.48, .04, 1.00]], g.limp);
    })],
    mesh(M, P, fine) {
      const R = Math.SQRT2, box = (bone, rings, hex, paint) => M.loft(bone, rings.map(([y, w, d, z = 0]) => [0, y, z, w * R, d * R]), 4, hex, {paint});
      box(P.base, [[.08, .52, .33], [.579, .55, .35], [.58, .50, .30]], '#9a6234', (p, i) => i === 2 ? '#5a1424' : '#9a6234');
      // la tapa, combada
      box(P.lid, [[.581, .50, .30], [.582, .56, .36], [.76, .56, .35], [.90, .53, .27], [.97, .50, .13]], '#a86c3a', (p, i) => i === 0 ? '#5a1424' : '#a86c3a');
      // herrajes: dos cinchos y la cerradura
      for (const x of fine ? [-.36, .36] : []) { M.loft(P.base, [[x, .07, .345, .06, .018], [x, .575, .365, .06, .018]], 4, '#5c6470'); M.loft(P.lid, [[x, .59, .375, .06, .018], [x, .76, .37, .06, .018], [x, .90, .285, .06, .018], [x, .975, .13, .06, .018], [x, .975, -.14, .06, .018], [x, .90, -.285, .06, .018], [x, .60, -.375, .06, .018]], 4, '#5c6470'); M.loft(P.base, [[x, .07, -.345, .06, .018], [x, .575, -.365, .06, .018]], 4, '#5c6470'); }
      M.ball(P.base, [0, .52, .37], [.085, .10, .035], fine ? 8 : 5, fine ? 3 : 2, '#e8b83a');
      const xs = fine ? [-.42, -.28, -.14, 0, .14, .28, .42] : [-.30, 0, .30];
      for (const [i, x] of xs.entries()) { const h = .14 + .05 * (i % 2); fang(M, P.base, [x, .54, .27], [x, .54 + h, .28], .048, fine ? 4 : 3); fang(M, P.lid, [x + .06, .62, .28], [x + .06, .62 - h, .29], .048, fine ? 4 : 3); }
      for (const m of [1, -1]) { for (const z of fine ? [-.10, .10] : []) { fang(M, P.base, [m * .46, .55, z], [m * .47, .70, z], .045, 3); fang(M, P.lid, [m * .46, .61, z + .09], [m * .47, .47, z + .09], .045, 3); } }
      for (const m of [1, -1]) eye(M, P.eyes, [m * .21, .84, .36], .095, fine, '#ffe04a');
      for (const F of P.feet) { M.loft(F.id, [[F.x * .40, .18, F.z * .22, .13, .13], [F.x * .58, .09, F.z * .36, .10, .08], [F.x * .70, .05, F.z * .46, .13, .045]], fine ? 7 : 4, '#7a4a6a'); }
    },
    pose({g, t, go, creep, perch, rot, move, grow, dead}, P) {
      const open = 1 - perch, hop = abs(sin(creep * .5)) * go, squash = g.squash || 0;
      move(P.base, g.x || 0, hop * .16 + (g.y || 0), g.z || 0); grow(P.base, 1 + squash * .22, 1 - squash * .42, 1 + squash * .18);
      rot(P.base, (g.pitch || 0) + go * .06 * sin(creep), 0, (g.roll || 0) + go * .05 * cos(creep * .5));
      rot(P.lid, -open * ((.30 + .10 * sin(t * 2.1) + .22 * hop) * (1 - dead) + (g.jaw || 0)) - .12 * dead, 0, .10 * dead);
      grow(P.eyes, max(.02, open * (sin(t * .8) > .98 ? .15 : 1) * (1 - .7 * dead)));
      P.feet.forEach((F, i) => { grow(F.id, max(.05, open)); const lift = max(0, sin(creep * .5 + (i % 3 ? PI : 0))) * go; rot(F.id, -F.z * lift * .5, 0, F.x * (lift * .5 - .2 * dead)); });
    }
  };
  const MIMIC_ACTS = {
    atacar: {T: 1.3, hit: .56, at: u => { const back = ease(0, .3, u) * (1 - ease(.42, .54, u)), hit = ease(.42, .56, u) * (1 - ease(.72, 1, u)); return {jaw: 1.1 * ease(.05, .35, u) * (1 - ease(.56, .64, u)), lash: ease(.38, .52, u) * (1 - ease(.62, .92, u)), z: -.15 * back + .55 * hit, y: .25 * arc(u, .40, .68), pitch: -.18 * back + .22 * hit}; }},
    golpe: {T: .65, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -.22 * k, pitch: -.20 * k, roll: .14 * sin(t * 28) * (1 - u), jaw: .6 * k, squash: .2 * k}; }},
    caer: {T: 2.0, hit: 0, stays: true, at: (u, t) => { const down = ease(.35, .8, u); return {jaw: .9 * arc(u, 0, .5), limp: down, squash: down, roll: .20 * sin(t * 20) * arc(u, 0, .35) + .10 * down}; }}
  };

  /* ---- Roper (Grande): una estalagmita con un ojo, una boca enorme y seis zarcillos. */
  const ROPER = {
    beat: 3, tuck: true,
    bones(S) { const base = S.bone('base', [0, 0, 0]), top = S.bone('torso', [0, .9, 0], base), face = S.bone('cara', [0, 1.45, .05], top), jaw = S.bone('mandibula', [0, 1.12, .34], face), lids = [S.bone('parpado_arriba', [0, 1.72, .30], face), S.bone('parpado_abajo', [0, 1.72, .30], face)]; return {base, top, face, jaw, lids}; },
    tents: P => [1.15, -1.15, 1.95, -1.95, 2.7, -2.7].map((a, i) => tent(P.top, [.40, .40, .38, .36, .34, .32], .10, .02, '#8a7a68', '#a8543c', '#e08a4a', a, (t, g, perch) => {
      const s = sin(a), c = cos(a), w = sin(t * 1.3 + i * 1.9), front = i < 2, y = i < 2 ? .55 : i < 4 ? .38 : .22;
      const pts = [V(s * .34, y, c * .34), V(s * .95, y + .22 + .08 * w, c * .95), V(s * 1.12 + c * .18 * w, y - .50, c * 1.12 - s * .18 * w), V(s * (1.08 + .1 * w), y - .88, c * (1.08 + .1 * w))];
      blend(pts, [[s * .1, y - .5, c * .1], [s * .12, y - .6, c * .12], [s * .14, y - .7, c * .14], [s * .16, y - .8, c * .16]], perch);
      blend(pts, [[s * .34, y, c * .34], [s * .9, y + .9, c * .9 - .3], [s * .9, y + 1.0, -.9], [s * .6, y + .5, -1.2]], front ? g.raise : (g.raise || 0) * .4);
      blend(pts, [[s * .34, y, c * .34], [s * .8, y + .5, .9], [s * .35, y + .2, 2.0], [s * .08, y - .2, 3.0]], front ? g.lash : 0);
      return blend(pts, [[s * .34, y, c * .34], [s * .8, y - .6, c * .8], [s * 1.4, y - 1.1, c * 1.4], [s * 2.0, y - 1.2, c * 2.0]], g.limp);
    }, {ball: .075})),
    mesh(M, P, fine) {
      const n = fine ? 14 : 8, rock = p => { const h = sin(p[0] * 17 + p[1] * 9) + sin(p[2] * 13 - p[1] * 21); return h > .9 ? '#a8977f' : h < -1 ? '#5a4c42' : '#7d6c5a'; };
      M.loft((i, p) => p[1] < .9 ? P.base : P.top, [[0, 0, 0, .74, .70], [0, .16, 0, .62, .58], [0, .55, 0, .46, .44], [0, .90, 0, .44, .42], [0, 1.25, 0, .46, .44], [.02, 1.65, -.02, .40, .36], [0, 2.05, -.04, .26, .24], [-.03, 2.35, -.06, .12, .12], [-.06, 2.62, -.08, .015, .015]], n, '#7d6c5a', {paint: rock});
      for (const [x, z, h, r] of [[.48, .30, .46, .18], [-.52, .18, .62, .20], [-.20, -.55, .40, .17], [.44, -.38, .55, .18]]) M.loft(P.base, [[x, 0, z, r, r], [x * .96, h * .6, z * .96, r * .55, r * .55], [x * .92, h, z * .92, .012, .012]], fine ? 7 : 4, '#6a5a4c', {paint: rock});
      eye(M, P.face, [0, 1.72, .30], .19, fine, '#ffc83a');
      P.lids.forEach((id, k) => { const m = k ? -1 : 1; M.loft(id, [[-.22, 1.72 + m * .17, .38, .03, .03], [0, 1.72 + m * .22, .50, .09, .055], [.22, 1.72 + m * .17, .38, .03, .03]], fine ? 7 : 4, '#5a4c42'); });
      M.ball(P.face, [0, 1.17, .37], [.30, .16, .10], fine ? 12 : 7, fine ? 4 : 3, '#3a0d12');
      M.loft(P.jaw, [[-.32, 1.10, .36, .04, .04], [-.17, 1.00, .50, .07, .055], [0, .97, .53, .08, .06], [.17, 1.00, .50, .07, .055], [.32, 1.10, .36, .04, .04]], fine ? 7 : 4, '#7d6c5a');
      for (const x of fine ? [-.22, -.11, 0, .11, .22] : [-.16, 0, .16]) { fang(M, P.face, [x, 1.32, .44], [x, 1.18, .49], .04, fine ? 4 : 3); fang(M, P.jaw, [x + .03, 1.01, .50], [x + .03, 1.14, .50], .038, fine ? 4 : 3); }
    },
    pose({g, t, go, creep, perch, rot, move, grow, dead}, P) {
      const open = 1 - perch, over = g.topple || 0;
      move(P.base, 0, go * .05 * abs(sin(creep)), g.z || 0); rot(P.base, over * 1.45 + go * .03 * sin(creep * 2), 0, go * .05 * sin(creep) + (g.shake || 0) * .5);
      rot(P.top, (g.lean || 0) + .025 * sin(t * .8) * open * (1 - dead), 0, (g.shake || 0) + .02 * sin(t * .6) * open * (1 - dead));
      rot(P.jaw, open * ((g.jaw || 0) + .10 + .05 * sin(t * 1.5)) * (1 - .4 * dead) + .3 * dead);
      const blink = sin(t * .7) > .985 ? 1 : 0, shut = max(perch, dead * .85, blink);
      P.lids.forEach((id, k) => { rot(id, (k ? -1 : 1) * .72 * shut); });
    }
  };
  const ROPER_ACTS = {
    atacar: {T: 1.6, hit: .55, at: u => { const back = ease(0, .32, u) * (1 - ease(.40, .55, u)), hit = ease(.40, .55, u) * (1 - ease(.70, 1, u)); return {raise: back, lash: hit, lean: -.18 * back + .28 * hit, jaw: .45 * ease(.4, .55, u) * (1 - ease(.75, 1, u))}; }},
    golpe: {T: .75, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {lean: -.22 * k, shake: .10 * sin(t * 26) * (1 - u), raise: .35 * k, jaw: .45 * k}; }},
    caer: {T: 2.4, hit: 0, stays: true, at: (u, t) => { const over = ease(.28, .8, u); return {topple: over, lean: -.2 * arc(u, 0, .35), shake: .12 * sin(t * 20) * arc(u, 0, .4), jaw: .6 * arc(u, 0, .6), limp: ease(.25, .75, u)}; }}
  };

  /* ---- Capa acechadora (Grande): una manta viva con cara y cola. Vuela; posada parece una tela tirada. */
  const SIDE = [1, -1], cloakY = .22;
  const CLOAK = {
    beat: 4,
    bones(S) {
      const body = S.bone('cuerpo', [0, cloakY, 0]), head = S.bone('cabeza', [0, cloakY + .02, .40], body), face = S.bone('cara', [0, cloakY - .02, .46], head), jaw = S.bone('mandibula', [0, cloakY - .06, .52], face);
      const wings = SIDE.map(m => { const t = m > 0 ? 'i' : 'd', a = S.bone('ala_' + t + '1', [m * .28, cloakY, 0], body), b = S.bone('ala_' + t + '2', [m * .80, cloakY, -.04], a), c = S.bone('ala_' + t + '3', [m * 1.25, cloakY, -.14], b); return {m, a, b, c}; });
      return {body, head, face, jaw, wings};
    },
    tents: P => [tent(P.body, [.34, .32, .30, .28, .24], .085, .012, '#2c2438', '#3c3050', '#e8e0c8', 0, (t, g) => {
      const w = sin(t * 2.2), pts = [V(0, 0, -.62), V(.10 * w, .02, -1.10), V(-.16 * w, .06, -1.55), V(.18 * w, .02, -2.00)];
      blend(pts, [[0, 0, -.62], [.3, .6, -.7], [.5, .8, .4], [.15, .15, 1.25]], g.whip);
      return blend(pts, [[0, 0, -.62], [.15, -.2, -1.10], [.50, -.3, -1.45], [.90, -.3, -1.60]], g.limp);
    }, {heavy: .6})],
    mesh(M, P, fine) {
      const n = fine ? 12 : 6, y = cloakY, skin = '#3a2e4c', under = '#8a4a68', paint = p => p[1] < y - .005 ? under : abs(sin(p[0] * 6 + p[2] * 2)) > .93 ? '#54406a' : skin;
      M.loft(P.body, [[0, y, -.68, .07, .04], [0, y, -.42, .24, .10], [0, y + .01, -.05, .34, .15], [0, y + .02, .30, .32, .14], [0, y + .02, .46, .24, .11]], n, skin, {paint});
      M.loft(P.head, [[0, y + .03, .36, .26, .13], [0, y + .05, .56, .22, .14], [0, y + .04, .70, .12, .08]], n, skin, {paint});
      for (const m of SIDE) { eye(M, P.face, [m * .12, y + .14, .60], .075, fine, '#ff4a3a', '#200404'); M.loft(P.face, [[m * .16, y + .12, .44, .07, .05], [m * .30, y + .24, .22, .03, .03], [m * .36, y + .36, .02, .004, .004]], fine ? 6 : 4, '#2c2438'); fang(M, P.face, [m * .09, y - .02, .68], [m * .07, y - .17, .70], .032, fine ? 5 : 3); }
      M.loft(P.jaw, [[0, y - .05, .50, .17, .045], [0, y - .07, .66, .10, .035]], n, '#5a1a2a');
      for (const W of P.wings) {
        const m = W.m, ids = [P.body, W.a, W.b, W.c, W.c], xs = [.16, .62, 1.05, 1.40, 1.68];
        const rings = [[m * xs[0], y, -.06, .56, .055], [m * xs[1], y, -.06, .62, .036], [m * xs[2], y, -.14, .52, .028], [m * xs[3], y, -.26, .34, .020], [m * xs[4], y, -.50, .025, .012]];
        M.loft(i => i === 0 ? P.body : i === 1 ? [P.body, W.a, .6] : i === 2 ? [W.a, W.b, .6] : i === 3 ? [W.b, W.c, .6] : ids[i], rings, fine ? 12 : 6, skin, {paint});
        M.loft(i => [W.a, W.a, W.b, W.c][i], [[m * .34, y + .05, .42, .05, .04], [m * .80, y + .04, .40, .04, .03], [m * 1.22, y + .03, .18, .03, .022], [m * 1.48, y + .02, -.12, .005, .005]], fine ? 5 : 3, '#54406a');
        fang(M, W.a, [m * .80, y + .04, .42], [m * .84, y + .08, .62], .04, fine ? 5 : 3, '#e8e0c8');
      }
    },
    pose(ctx, P) {
      const {g, t, go, perch, rot, move, dead} = ctx, open = 1 - perch, fly = open * (1 - dead), beat = t * (2.6 + go * 1.6);
      ctx.lift = (1.05 + .10 * sin(beat) + (g.y || 0)) * open * (1 - dead);
      move(P.body, 0, cloakY, g.z || 0); rot(P.body, ((g.pitch || 0) + go * .14) * open, 0, (g.roll || 0) * open);
      rot(P.head, ((g.head || 0) - .22 - .06 * sin(beat)) * fly); rot(P.jaw, (g.jaw || 0) + fly * (.18 + .08 * sin(t * 3)) + .15 * dead);
      const wrap = (g.wrap || 0) * fly, flap = (1 - .8 * (g.wrap || 0)) * fly;
      for (const W of P.wings) {
        const m = W.m;
        rot(W.a, 0, m * wrap * .55, m * (.34 * sin(beat) * flap - wrap * .25));
        rot(W.b, 0, m * wrap * .75, m * (.30 * sin(beat - .9) * flap - wrap * .15 + dead * .02));
        rot(W.c, 0, m * wrap * .65, m * .30 * sin(beat - 1.7) * flap);
      }
    }
  };
  const CLOAK_ACTS = {
    atacar: {T: 1.6, hit: .55, at: u => { const back = ease(0, .3, u) * (1 - ease(.40, .55, u)), hit = ease(.40, .55, u) * (1 - ease(.74, 1, u)); return {y: .30 * back - .30 * hit, z: -.25 * back + .75 * hit, pitch: -.35 * back + .25 * hit, wrap: hit, jaw: .7 * ease(.2, .45, u) * (1 - ease(.58, .68, u)), whip: ease(.46, .60, u) * (1 - ease(.74, 1, u))}; }},
    golpe: {T: .75, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -.35 * k, y: -.20 * k, pitch: -.40 * k, roll: .22 * sin(t * 24) * (1 - u), wrap: .35 * k, jaw: .5 * k}; }},
    caer: {T: 1.9, hit: 0, stays: true, at: (u, t) => { const down = ease(.15, .65, u); return {limp: down, roll: .4 * sin(t * 12) * arc(u, 0, .55), wrap: .4 * arc(u, 0, .45), jaw: .5 * arc(u, 0, .5)}; }}
  };

  B.register('darkmantle', {name: 'Manto oscuro', height: 1.9, radius: .6, speed: 1.5, view: 5, actions: MANTLE_ACTS, make: o => make(MANTLE, o)});
  B.register('grick', {name: 'Grick', height: 1.0, radius: .9, speed: 1.2, view: 5.4, actions: GRICK_ACTS, make: o => make(GRICK, o)});
  B.register('mimic', {name: 'Mímico', height: 1.0, radius: .75, speed: .7, view: 5, actions: MIMIC_ACTS, make: o => make(MIMIC, o)});
  B.register('roper', {name: 'Roper', height: 2.6, radius: 1.4, speed: .45, view: 9, actions: ROPER_ACTS, make: o => make(ROPER, o)});
  B.register('cloaker', {name: 'Capa acechadora', height: 1.6, radius: 1.5, speed: 2.4, view: 8, actions: CLOAK_ACTS, make: o => make(CLOAK, o)});
});
