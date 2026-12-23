/* Lumen · mundo sin cuadrícula — el cuerpo reacciona a lo que toca (IK).
 * Toma la animación del Motor de personajes y la acomoda: pies al suelo y a la pendiente, manos a la pared, al borde y a los salientes,
 * rodillas al agacharse, brazos al saltar. No decide a dónde se va: eso es fh-mundo-paso. Trabaja en las medidas del propio cuerpo. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoCuerpo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {sin, cos, hypot, min, max, abs, sqrt, atan2, exp, PI} = Math, lerp = (a, b, k) => a + (b - a) * k;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], qi = q => [-q[0], -q[1], -q[2], q[3]], rot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); }, ax = (a, t) => { const n = nrm(a), s = sin(t / 2); return [n[0] * s, n[1] * s, n[2] * s, cos(t / 2)]; };
  const euler = (x, y, z) => qm(qm(ax([1, 0, 0], x), ax([0, 1, 0], y)), ax([0, 0, 1], z));
  const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1, r = [0, 1, 2, 3].map(i => a[i] * (1 - t) + b[i] * t * s), l = hypot(...r) || 1; return r.map(v => v / l); };
  const arc = (a, b) => { const c = cross(a, b), r = [...c, 1 + dot(a, b)], l = hypot(...r); return l < 1e-6 ? [0, 0, 1, 0] : r.map(v => v / l); };
  const frame = (d0, n0, d1, n1) => { const q = arc(d0, d1), n = rot(q, nrm(sub(n0, mul(d0, dot(d0, n0))))), m = nrm(sub(n1, mul(d1, dot(d1, n1)))); return qm(ax(d1, atan2(dot(cross(n, m), d1), dot(n, m))), q); };
  // Dos huesos de s a t: hacia dónde apunta cada uno y su bisagra. pole: el lado de la rodilla o el codo.
  const reach = (s, t, a, b, pole) => { const v = sub(t, s), d = nrm(v), l = min(max(len(v), abs(a - b) + .004), (a + b) * .998), p = nrm(sub(pole, mul(d, dot(d, pole)))), c = (a * a + l * l - b * b) / (2 * a * l), e = add(mul(d, c * a), mul(p, sqrt(max(0, 1 - c * c)) * a)); return [nrm(e), nrm(sub(mul(d, l), e)), cross(d, mul(p, -1))]; };
  const sat = v => min(1, max(0, v)), ease = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, toward = (v, goal, rate) => v + min(rate, max(-rate, goal - v));
  const RUNG = .3, BODY = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', ...['L', 'R'].flatMap(s => ['Shoulder', 'UpperArm', 'Forearm', 'Hand', 'Fingers', 'Thumb', 'Thigh', 'Shin', 'Foot', 'Toes'].map(b => b + s))];

  function create(b, space, {height = 1.75} = {}) {
    const {slot, now, hip, home, parent, scale} = b.rig, J = home.map(() => [0, 0, 0]); home.forEach((h, i) => { J[i] = parent[i] < 0 ? [...h] : add(J[parent[i]], h); });
    const id = Object.fromEntries(BODY.map(n => [n, slot[n]])), order = BODY.map(n => slot[n]).sort((x, y) => x - y), Q = [], X = [], q = i => [now[i * 4], now[i * 4 + 1], now[i * 4 + 2], now[i * 4 + 3]], put = (i, v) => { now[i * 4] = v[0]; now[i * 4 + 1] = v[1]; now[i * 4 + 2] = v[2]; now[i * 4 + 3] = v[3]; }, j = n => J[id[n]], span = (n, m) => len(sub(j(m), j(n)));
    const L = {}; for (const s of ['L', 'R']) { const T = 'Thigh' + s, S = 'Shin' + s, F = 'Foot' + s, U = 'UpperArm' + s, A = 'Forearm' + s, H = 'Hand' + s, d = nrm(sub(j(S), j(T))), e = nrm(sub(j(F), j(S))), u = nrm(sub(j(A), j(U))), f = nrm(sub(j(H), j(A))); L[s] = {m: s === 'L' ? 1 : -1, d, e, u, f, dn: nrm(cross(d, [0, 0, -1])), en: nrm(cross(e, [0, 0, -1])), un: nrm(cross(u, [0, 0, 1])), fn: nrm(cross(f, [0, 0, 1])), thigh: span(T, S), shin: span(S, F), upper: span(U, A), fore: span(A, H), palm: span(H, 'Fingers' + s), point: nrm(sub(j('Fingers' + s), j(H))), ankle: j(F)[1]}; }
    const tall = height / scale, hipY = J[id.Hips][1];
    const st = {yaw: 0, spin: 0, foot: {L: {y: 0, n: [0, 1, 0]}, R: {y: 0, n: [0, 1, 0]}}, drop: 0, air: 0, climb: 0, hang: 0, script: 0, door: 0, look: [0, 0], lean: 0, pitch: 0, hold: {}, hand: {L: 0, R: 0}, swing: 0, stow: 0, sway: 0, t: 0, arms: 0};
    let me = null, dt = 0, busy = false, P = [0, 0, 0], cy = 1, sy = 0;
    const toModel = w => { const x = w[0] - P[0], y = w[1] - P[1], z = w[2] - P[2]; return [(x * cy - z * sy) / scale, y / scale, (x * sy + z * cy) / scale]; }, dirModel = d => [d[0] * cy - d[2] * sy, d[1], d[0] * sy + d[2] * cy], toWorld = m => { const x = m[0] * scale, z = m[2] * scale; return [P[0] + x * cy + z * sy, P[1] + m[1] * scale, P[2] - x * sy + z * cy]; }, dirWorld = d => [d[0] * cy + d[2] * sy, d[1], d[2] * cy - d[0] * sy];
    function trace(from = 0) { for (const i of order) { const p = parent[i]; if (p < 0) { Q[i] = q(i); X[i] = [hip[0], hip[1], hip[2]]; } else { Q[i] = qm(Q[p], q(i)); X[i] = add(X[p], rot(Q[p], home[i])); } } }
    const glob = (n, v) => { const i = id[n]; Q[i] = v; put(i, qm(qi(Q[parent[i]]), v)); }, chain = names => { for (const n of names) { const i = id[n], p = parent[i]; if (p < 0) { Q[i] = q(i); X[i] = [hip[0], hip[1], hip[2]]; } else { Q[i] = qm(Q[p], q(i)); X[i] = add(X[p], rot(Q[p], home[i])); } } };
    const bend = (n, x, y, z) => put(id[n], qm(q(id[n]), euler(x, y, z)));

    /* Un punto de apoyo: se queda fijo hasta que el cuerpo se aleja, y entonces da un paso al siguiente. */
    function hold(key, want, {far = .3, time = .26, lift = .09, free = true, n = null} = {}) {
      let h = st.hold[key]; if (!h || len(sub(h.p, want)) > 1.2) h = st.hold[key] = {p: [...want], a: [...want], b: [...want], u: 1, n: n || [0, 0, 1]}; if (n) h.n = n;
      if (h.u >= 1 && free && len(sub(h.p, want)) > far) { h.a = [...h.p]; h.b = [...want]; h.u = 0; } if (h.u < 1) { h.u = min(1, h.u + dt / time); if (h.u < .7) h.b = mix(h.b, want, .2); const k = ease(0, 1, h.u), up = sin(h.u * PI) * lift; h.p = add(mix(h.a, h.b, k), mul(h.n, up)); } return h;
    }
    // Quien escala más rápido también cambia de apoyo más rápido: la mano no se queda atrás.
    const quick = t => min(t, .13 / max(.3, me.speed)), stride = () => height < 1.3 ? 1 : 2;
    const moving = (...k) => k.some(x => st.hold[x] && st.hold[x].u < 1);

    function leg(s, at, {toe = null, k = 1, pole = [0, 0, 1], w = 1} = {}) {
      const l = L[s], T = id['Thigh' + s], S = id['Shin' + s], F = id['Foot' + s], keep = [q(T), q(S), q(F)], goal = w < 1 ? mix(X[F], at, w) : at; X[T] = add(X[id.Hips], rot(Q[id.Hips], home[T])); const foot = Q[F], [u, f, n] = reach(X[T], goal, l.thigh, l.shin, pole);
      glob('Thigh' + s, frame(l.d, l.dn, u, n)); X[S] = add(X[T], rot(Q[T], home[S])); glob('Shin' + s, frame(l.e, l.en, f, n)); X[F] = add(X[S], rot(Q[S], home[F])); glob('Foot' + s, toe ? slerp(foot, toe, k) : foot); chain(['Toes' + s]);
    }
    // point: hacia dónde van los dedos; palm: hacia dónde mira la palma; curl: cuánto se cierra la mano.
    function arm(s, at, point, palm, w, {curl = .15, pole, deep = .55} = {}) {
      if (w < .01) return; const l = L[s], S = id['Shoulder' + s], U = id['UpperArm' + s], A = id['Forearm' + s], H = id['Hand' + s], G = id['Fingers' + s], was = [Q[U], Q[A], Q[H], q(G)], wrist = sub(at, mul(point, l.palm * deep * 1.6)); X[U] = add(X[S], rot(Q[S], home[U]));
      const high = ease(.1, .45, (at[1] - X[U][1]) / (l.upper + l.fore)); if (high > 0) { put(S, qm(q(S), euler(0, 0, l.m * .38 * high * w))); chain(['Shoulder' + s, 'UpperArm' + s]); X[U] = add(X[S], rot(Q[S], home[U])); }
      const [u, f, n] = reach(X[U], wrist, l.upper, l.fore, pole || rot(Q[id.Chest], [l.m * .75, -.65, -.45])), nn = nrm(mul(n, 1)), up = frame(l.u, l.un, u, nn), fo = frame(l.f, l.fn, f, nn), thumb = mul(cross(palm, point), l.m), ha = frame(l.point, [0, 0, 1], point, thumb);
      glob('UpperArm' + s, slerp(was[0], up, w)); X[A] = add(X[U], rot(Q[U], home[A])); glob('Forearm' + s, slerp(was[1], fo, w)); X[H] = add(X[A], rot(Q[A], home[H])); glob('Hand' + s, slerp(was[2], ha, w)); put(G, slerp(was[3], euler(0, 0, -l.m * (.12 + curl * 1.05)), w)); chain(['Fingers' + s, 'Thumb' + s]);
    }
    // La falda y los faldones siguen a los muslos, para que la rodilla no los atraviese.
    const CLOTH = {SkirtF: [.5, .5, .95], SkirtFL: [1, 0, .95], SkirtFR: [0, 1, .95], SkirtSL: [.8, 0, .55], SkirtSR: [0, .8, .55], SkirtBL: [.5, .1, .15], SkirtBR: [.1, .5, .15]};
    const lift = (a, i) => { const v = rot(qi(Q[id.Hips]), rot(a[i], L[i === id.ThighL ? 'L' : 'R'].d)); return atan2(v[2], -v[1]); };
    function cloth(before) { const dl = lift(Q, id.ThighL) - before[0], dr = lift(Q, id.ThighR) - before[1]; if (abs(dl) + abs(dr) < .02) return; for (const n in CLOTH) { const [a, c, k] = CLOTH[n], i = slot[n], low = slot[n + 'Low'], v = max(-.5, min(1.75, (dl * a + dr * c) / max(.01, a + c) * k)); if (i === undefined) continue; put(i, qm(ax([1, 0, 0], -v), q(i))); if (low !== undefined && v > 0) put(low, qm(ax([1, 0, 0], v * .72), q(low))); } }

    function pose() {
      if (!me) return; busy = true; trace(); st.t += dt; const H = height, clipFoot = {L: X[id.FootL], R: X[id.FootR]}, clipToe = {L: Q[id.FootL], R: Q[id.FootR]}, before = [lift(Q, id.ThighL), lift(Q, id.ThighR)], calm = me.mode === 'ground' || me.mode === 'door', k = dt * 9;
      st.air = toward(st.air, me.mode === 'air' ? 1 : 0, dt * 7); st.climb = toward(st.climb, me.mode === 'climb' || me.mode === 'ladder' ? 1 : 0, dt * 6); st.hang = toward(st.hang, me.mode === 'hang' ? 1 : 0, dt * 7); st.script = toward(st.script, me.mode === 'script' ? 1 : 0, dt * 9); st.door = toward(st.door, me.mode === 'door' ? 1 : 0, dt * 9);
      // De un guion que ya tenía las manos puestas se pasa directo, sin soltar.
      if (st.script > .3 && me.mode === 'hang') st.hang = max(st.hang, st.script); if (st.script > .3 && me.mode === 'ladder') st.climb = max(st.climb, st.script);
      const off = max(st.climb, st.hang), loose = max(off, st.script, st.air), firm = 1 - loose, cr = me.crouch;
      // --- cadera y espalda
      const feet = {}; let sink = 0; for (const s of ['L', 'R']) { const f = clipFoot[s], w = toWorld([f[0], 0, f[2]]), g = calm ? space.floorAt(w[0], w[2], me.pos[1] + .5) : null; let y = g && abs(g.y - me.pos[1]) < .46 ? g.y - P[1] : (me.pos[1] - P[1]) * (calm ? 1 : 0), n = g && abs(g.y - me.pos[1]) < .46 && g.n[1] > .5 ? g.n : [0, 1, 0]; const c = st.foot[s]; c.y += (y - c.y) * min(1, dt * 16); c.n = nrm(mix(c.n, n, min(1, dt * 12))); feet[s] = c.y / scale; sink = min(sink, c.y / scale); }
      st.drop += (sink - st.drop) * min(1, dt * 14); const slope = calm ? -(dirModel(me.floor.n)[2]) : 0; st.pitch += ((slope * .35 * (me.speed > .3 ? 1 : .3)) - st.pitch) * min(1, dt * 6);
      const squash = me.land * .13 * tall * firm; hip[1] += (st.drop * .94) * firm - cr * tall * .225 * firm - squash; hip[2] -= cr * tall * .10 * firm + squash * .35;
      const stoop = cr * .86 * firm + me.land * .35 * firm + st.pitch; bend('Hips', stoop * .45, 0, st.lean * firm); bend('Spine', stoop * .4, 0, -st.lean * .4 * firm); bend('Chest', stoop * .35 + (me.low ? cr * .1 : 0), 0, -st.lean * .3 * firm);
      if (st.air > 0) { const up = sat(me.vel[1] / 4), dn = sat(-me.vel[1] / 6); bend('Spine', st.air * (.10 * dn - .05 * up), 0, 0); }
      // Lanza: el cuerpo acompaña a la mano. Recibe un golpe: se dobla y vuelve.
      if (me.cast) { const u = me.cast.t / me.cast.dur, back = ease(0, .3, u) * (1 - ease(.36, .5, u)), out = ease(.36, .5, u) * (1 - ease(.74, 1, u)), m = L[castSide()].m; bend('Hips', .10 * out - .05 * back, m * (.22 * back - .20 * out), 0); bend('Spine', .10 * out - .10 * back, m * (.20 * back - .16 * out), 0); hip[1] -= .02 * tall * (back + out); }
      if (me.jolt) { const j = me.jolt; j.t += dt; const a = j.k * exp(-4.2 * j.t) * cos(8.5 * j.t) * min(1, j.t * 16), d = dirModel(j.d); if (j.t > 1.3) me.jolt = null; bend('Hips', d[2] * .22 * a, 0, -d[0] * .20 * a); bend('Spine', d[2] * .34 * a, d[0] * .22 * a, -d[0] * .26 * a); bend('Chest', d[2] * .24 * a, 0, -d[0] * .16 * a); bend('Head', d[2] * -.35 * a, 0, d[0] * .2 * a); hip[0] += d[0] * .05 * tall * a; hip[2] += d[2] * .05 * tall * a; hip[1] -= .03 * tall * abs(a); }
      if (off > 0) { const v = me.move || [0, 0], a = me.mode === 'ladder' ? sin((me.pos[1] - me.ladder.y0) / (stride() * RUNG) * 2 * PI) * (me.slide ? 0 : 1) : moving('hL') ? 1 : moving('hR') ? -1 : 0; st.sway += (a * .035 - st.sway) * min(1, dt * 6); hip[0] = hip[0] * (1 - off) + st.sway * off; hip[2] = hip[2] * (1 - off) + (st.climb > st.hang ? .01 : .02) * tall * off; hip[1] = hip[1] * (1 - st.climb) + (hipY - .055 * tall) * st.climb; bend('Hips', -.02 * off, st.sway * 2 * off, st.sway * 1.6 * off); bend('Spine', .10 * off, -st.sway * 2.4 * off, -st.sway * off); bend('Chest', .06 * off, 0, 0); if (v[1] > 0) st.look[1] += (-.45 - st.look[1]) * min(1, dt * 4); }
      if (st.script > 0 && me.script) { const u = me.script.u, kind = me.script.kind, tight = kind === 'ventana' || kind === 'clavado', m = (tight ? ease(.12, .4, u) * (1 - ease(.68, .95, u)) : sin(min(1, u * 1.15) * PI)) * st.script, b = kind === 'clavado' ? 1.9 : tight ? 1.75 : kind === 'bajarse' ? .7 : 1; bend('Hips', .42 * b * m, 0, 0); bend('Spine', .34 * (tight ? 1.25 : b) * m, 0, 0); bend('Chest', .16 * b * m, 0, 0); if (tight) bend('Neck', (kind === 'clavado' ? -.5 : .15) * m, 0, 0); }
      if (st.door > 0 && me.task) { const T = me.task, u = T.u, m = L[T.hand].m, push = ease(.3, .5, u) * (1 - ease(.75, 1, u)) * st.door * (T.shut ? .5 : 1), k = T.force ? 2.4 : 1; bend('Hips', .07 * push * k, -m * .10 * push * k, 0); bend('Spine', .08 * push * k, -m * .14 * push * k, 0); }
      // --- la mirada
      const see = me.look ? toModel(me.look) : null, eye = tall * .92, want = see && see[2] > -.3 && !off ? [atan2(see[0], max(.15, see[2])), atan2(eye - see[1], hypot(see[0], see[2]))] : [st.spin * .25, 0]; st.look[0] += (max(-1, min(1, want[0])) - st.look[0]) * min(1, dt * 5); if (!(st.climb > .5 && me.move?.[1] > 0)) st.look[1] += (max(-.6, min(.6, want[1])) - st.look[1]) * min(1, dt * 5);
      bend('Neck', st.look[1] * .4 - stoop * .42, st.look[0] * .4, 0); bend('Head', st.look[1] * .6 - stoop * .42, st.look[0] * .55, 0);
      chain(['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'ShoulderL', 'UpperArmL', 'ForearmL', 'HandL', 'ShoulderR', 'UpperArmR', 'ForearmR', 'HandR', 'ThighL', 'ShinL', 'FootL', 'ThighR', 'ShinR', 'FootR']);

      // --- piernas
      const wall = (me.mode === 'climb' || me.mode === 'hang' || me.mode === 'ladder') && me.wall, W = wall ? wall.n : null, side = W ? [-W[2], 0, W[0]] : null, step = me.mode === 'ladder' ? me.ladder : null, face = W ? dirModel(W) : null, mv = me.move || [0, 0];
      const onWall = (lx, h, far = 1.1) => { const o = [me.pos[0] + W[0] * .3 + side[0] * lx, me.pos[1] + h, me.pos[2] + W[2] * .3 + side[2] * lx], r = space.ray(o, [-W[0], 0, -W[2]], far); return r ? {p: r.p, n: r.n} : null; };
      // Peldaños: mano y pie contrarios cambian juntos y nunca queda menos de dos apoyos. Sale de la altura, así que subir, bajar y parar encajan siempre.
      const rung = (off, base) => { const S = stride(), c = (me.pos[1] - step.y0) / (S * RUNG) + off, n = Math.floor(c), u = c - n, k = ease(.62, 1, u), at = max(0, S * n + base); return {y: step.y0 + (at + S * k * (S * n + base < 0 ? 0 : 1)) * RUNG, out: sin(sat((u - .62) / .38) * PI)}; };
      const toes = n => { const f = [0, 0, 1], up = dirModel(n), fwd = nrm(sub(f, mul(up, dot(f, up)))); return frame([0, 1, 0], [0, 0, 1], up, fwd); };
      for (const s of ['L', 'R']) {
        const m = L[s].m; let at = clipFoot[s], tip = clipToe[s];
        if (firm > 0) { const h = clipFoot[s][1] - L[s].ankle, flat = 1 - sat(h / (.03 * tall)); at = [clipFoot[s][0] + m * cr * .035 * tall, clipFoot[s][1] + feet[s], clipFoot[s][2] + cr * .02 * tall * (s === 'L' ? 2.2 : -1.6) * (me.speed < .15 ? 1 : 0)]; tip = qm(slerp([0, 0, 0, 1], arc([0, 1, 0], dirModel(st.foot[s].n)), max(.25, flat)), clipToe[s]); }
        if (st.air > 0) { const up = sat(me.vel[1] / 4 + .2), lead = s === 'L' ? 1 : -1, a = add(X[id.Hips], [m * .055 * tall, -hipY * (.70 + (lead > 0 ? -.10 * up : .10 * up) + .10 * sat(-me.vel[1] / 5)), (lead > 0 ? .13 : -.10) * tall * (.5 + .5 * up)]); at = mix(at, a, st.air); tip = slerp(tip, ax([1, 0, 0], lead > 0 ? .15 : .75), st.air); }
        if (st.script > 0 && me.script) { const u = me.script.u, o = me.script, top = o.step !== undefined ? toModel([P[0], o.step, P[2]])[1] + L[s].ankle : o.hands ? toModel(o.hands[s])[1] + L[s].ankle : 0, first = s === 'R', a = add(X[id.Hips], [m * .07 * tall, -hipY * (.86 - .46 * ease(first ? .18 : .34, first ? .5 : .66, u)), (.03 + .16 * ease(.2, .55, u) - (first ? 0 : .12) * (1 - ease(.5, .8, u))) * tall]); if (['subir', 'trepar'].includes(o.kind) && first && u > .42) a[1] = max(a[1], top);
          if (o.kind === 'ventana') { const over = ease(first ? .28 : .5, first ? .5 : .72, u), up = ease(first ? .1 : .34, first ? .3 : .52, u), down = ease(.72, .95, u), z = first ? .30 : .10; a[0] = X[id.Hips][0] + m * .055 * tall; a[1] = X[id.Hips][1] - hipY * lerp(lerp(.92, .22, up), .9, down); a[2] = X[id.Hips][2] + lerp(lerp(-.04, z, up), .05, down) * tall - (1 - over) * .12 * tall * (1 - down); }
          if (o.kind === 'clavado') { const fly = ease(.14, .38, u) * (1 - ease(.62, .82, u)), tuck = ease(.62, .8, u) * (1 - ease(.86, 1, u)); a[0] = X[id.Hips][0] + m * .045 * tall; a[1] = X[id.Hips][1] - hipY * (.92 - .78 * fly - .34 * tuck); a[2] = X[id.Hips][2] + (-.40 * fly + .12 * tuck + (first ? .1 : -.1) * (1 - fly) * (1 - tuck)) * tall; }
          if (o.kind === 'bajarse') { a[1] = X[id.Hips][1] - hipY * (.90 - .22 * sin(sat(u * 2 - (first ? 0 : .5)) * PI)); a[2] = X[id.Hips][2] - .10 * tall * (first ? 1 : .2) * sin(u * PI); }
          const w = st.script * (1 - ease(.82, 1, u)); at = mix(at, a, w); tip = slerp(tip, ax([1, 0, 0], .3 * sin(u * PI)), w); }
        if (step && off > 0) {
          const g = rung(s === 'R' ? 0 : .5, s === 'R' ? 1 : 0), slide = me.slide, y = slide ? me.pos[1] + .10 : g.y, x = slide ? step.w / 2 : min(.13, step.w * .3), t = toModel([step.at[0] + side[0] * m * x, y + .025, step.at[1] + side[2] * m * x]); at = mix(at, add(t, add(mul(face, (.055 + (slide ? 0 : .10 * g.out)) * tall), [0, L[s].ankle * .85, 0])), off); tip = slerp(tip, qm(ax([0, 1, 0], m * (slide ? .7 : .12)), ax([1, 0, 0], slide ? 0 : .12 + .3 * g.out)), off);
        } else if (W && off > 0) {
          const f = onWall(m * .15, (st.climb >= st.hang ? .13 : .22) * H + max(0, mv[1]) * .10, 1.0), key = 'f' + s, other = s === 'L' ? 'fR' : 'fL', hand = s === 'L' ? 'hL' : 'hR';
          if (f) { let p = f.p; const h = hold(key, p, {far: .24, time: quick(.24), lift: .10, n: W, free: !moving(other, hand)}); const t = add(toModel(h.p), add(mul(face, .075 * tall / 1), [0, L[s].ankle * .4, 0])); at = mix(at, t, off); tip = slerp(tip, qm(ax([0, 1, 0], m * .3), ax([1, 0, 0], -.35)), off); }
          else { const a = add(X[id.Hips], [m * .06 * tall, -hipY * .93, .02 * tall + .03 * tall * sin(st.t * 1.7 + m)]); at = mix(at, a, off); tip = slerp(tip, ax([1, 0, 0], .55), off); }
        }
        leg(s, at, {toe: tip, pole: nrm([m * (.12 + .3 * cr * firm + (step ? .32 : .75) * off), 0, 1])});
      }
      cloth(before);

      // --- brazos
      const armed = b.armed ? b.side : null, hug = calm && firm > .9 && me.speed < 2.3 && !me.fight;
      for (const s of ['L', 'R']) {
        const m = L[s].m; let w = 0, at = null, point = [0, 1, 0], palm = [0, 0, 1], curl = .1, pole;
        if (step && off > 0) {
          // La mano contraria al pie que sube. Arriba del último peldaño toma el larguero.
          const B = max(2, Math.round((stride() > 1 ? 1.0 : 1.15) * H / RUNG)), g = rung(s === 'L' ? 0 : .5, s === 'L' ? B : B - 1), slide = me.slide, high = step.y1 + .03, rail = slide || g.y > high, x = rail ? step.w / 2 : min(.17, step.w * .36), y = slide ? me.pos[1] + .80 * H : min(g.y, step.y1 + step.rails - .06);
          w = off; at = add(toModel([step.at[0] + side[0] * m * x, y, step.at[1] + side[2] * m * x]), mul(face, (.02 + (slide ? 0 : .07 * g.out)) * tall)); point = rail ? nrm(add(mul(face, -1), [0, .35, 0])) : nrm(add([0, 1, 0], mul(face, -.25))); palm = rail ? [-m, 0, 0] : mul(face, -1); curl = 1 - .7 * g.out * (slide ? 0 : 1); pole = nrm([m * .55, -1, -.25]); st.hand[s] = 0;
        } else if (me.task && s === me.task.hand && st.door > 0) {
          // Puerta: la mano toma la manija y la acompaña mientras la hoja gira, hasta donde llega el brazo.
          const T = me.task, u = T.u, h = toModel(T.door.handle(T.s)), sh = X[id['UpperArm' + s]], l = L[s], far = len(sub(h, sh)) / (l.upper + l.fore), d = dirModel([-T.door.n[0] * T.s, 0, -T.door.n[1] * T.s]); w = st.door * (T.shut ? ease(.3, .6, u) * (1 - ease(.93, 1, u)) : ease(0, .26, u) * (1 - ease(.68, .92, u))) * (1 - ease(1.25, 1.7, far)); at = h; if (T.force) { at = add(h, [0, .16 * tall, 0]); point = nrm([m * .15, 1, .2]); palm = d; curl = .1; } else { point = nrm(add(d, [-m * .25, .1, 0])); palm = [0, -1, 0]; curl = .8; } pole = nrm([m * .7, -1, -.4]);
        } else if (W && off > 0 && !(me.mode === 'climb' && st.climb < .02)) {
          const key = 'h' + s, other = s === 'L' ? 'hR' : 'hL', foot = s === 'L' ? 'fL' : 'fR'; let p, hung = me.mode === 'hang';
          if (hung) p = [wall.p[0] + side[0] * m * .21, wall.top, wall.p[2] + side[2] * m * .21]; else { const hi = (s === 'L' ? 1.02 : .94) * H + max(-.05, mv[1] * .16), r = onWall(m * .22, hi) || onWall(m * .22, hi - .3) || onWall(m * .22, .7 * H); if (r) p = r.p; }
          if (p) { const h = hold(key, p, {far: hung ? .13 : .27, time: hung ? .2 : quick(.26), lift: hung ? .05 : .13, n: W, free: !moving(other, hung ? '' : foot)}); w = off; at = toModel(h.p); if (hung) { at = add(at, [0, .012 * tall, 0]); point = nrm(add(mul(face, -1), [0, .25, 0])); palm = [0, -1, 0]; curl = .75; } else { at = add(at, mul(face, .018 * tall)); point = nrm(add([m * .12, 1, 0], mul(face, -.15))); palm = mul(face, -1); curl = .45; } pole = nrm([m * .8, -.7, -.35]); st.hand[s] = 0; }
        } else if (me.script?.hands && st.script > 0) {
          const u = me.script.u, late = me.script.hands2 && u > .55, h = toModel((late ? me.script.hands2 : me.script.hands)[s]), quick = me.script.kind === 'pasar', rail = me.script.hands.rail; w = st.script * ease(0, .14, u) * (1 - ease(quick ? .56 : .66, quick ? .78 : .9, u)) * (quick && s === 'R' && me.script.rise < .7 * H * .62 ? .25 : 1); if (me.script.hands2) w = st.script * ease(0, .14, u) * sat(late ? (u - .62) / .14 : (.42 - u) / .1); at = add(h, [0, .012 * tall, 0]); const f = mul(dirModel(me.script.n), late ? -1 : 1); point = nrm(add(mul(f, -1), [m * .25, .05, 0])); palm = rail ? [-m, 0, 0] : [0, -1, 0]; curl = rail ? 1 : u < .3 ? .6 : .1; pole = nrm([m, u < .4 ? -.6 : .3, -.6]);
        } else if (me.cast && s === castSide()) {
          const u = me.cast.t / me.cast.dur, back = ease(0, .3, u), out = ease(.36, .5, u), sh = X[id['UpperArm' + s]], l = L[s], full = l.upper + l.fore, d = nrm(sub(toModel(me.cast.to), sh)), lifted = me.cast.up ? [0, 1, .25] : d, far = add(sh, mul(nrm(lifted), full * .93)), near = add(sh, [m * .10 * tall, .02 * tall, .10 * tall]); w = ease(0, .22, u) * (1 - ease(.78, 1, u)); at = mix(near, far, out); point = nrm(mix([m * .2, .9, .3], me.cast.up ? [0, .8, .4] : [0, .85, .35], out)); palm = nrm(mix([0, 0, 1], d, out)); curl = lerp(.35 * back, .05, out); pole = nrm([m * .8, -1, -.3]);
        } else if (hug && armed !== s) {
          // Cerca de una pared, la mano la busca y se queda en ella un paso.
          const ch = .73 * H * (1 - .33 * cr), o = [me.pos[0], me.pos[1] + ch, me.pos[2]], d = nrm(dirWorld([m, 0, .55])), f = dirWorld([0, 0, 1]), r1 = space.ray(o, d, .74), r2 = me.speed < .3 ? space.ray([o[0] + dirWorld([m, 0, 0])[0] * .16, o[1], o[2] + dirWorld([m, 0, 0])[2] * .16], f, .55) : null, r = r1 && r2 ? (r1.t < r2.t ? r1 : r2) : r1 || r2, good = r && abs(r.n[1]) < .5 && r.t > .16; st.hand[s] = toward(st.hand[s], good ? 1 : 0, dt * (good ? 3.6 : 5)); if (good) { st.near = st.near || {}; const h = hold('h' + s, r.p, {far: .34, time: .3, lift: .10, n: r.n}); st.near[s] = {p: h.p, n: r.n}; } const v = st.near?.[s]; if (v && st.hand[s] > 0) { w = ease(0, 1, st.hand[s]) * .92; const n = dirModel(v.n); at = add(toModel(v.p), mul(n, .016 * tall)); point = nrm(add([0, .9, .35], mul(n, -.2))); palm = mul(n, -1); curl = 0; pole = nrm([m * .7, -1, -.4]); }
        } else st.hand[s] = toward(st.hand[s], 0, dt * 5);
        if (w > .01 && at) { arm(s, at, point, palm, w, {curl, pole}); continue; }
        // Sin nada que tocar: brazos para el equilibrio, el salto y la caída.
        st.arms = max(me.balance * firm, st.air); if (st.arms > .01) { const up = sat(me.vel[1] / 4), bal = me.balance * firm, sw = sin(st.t * 3.1 + m) * .08 * bal, d = st.air > bal ? [m * .62, -.25 + .75 * up + .25 * sat(-me.vel[1] / 6), .42 - .2 * up] : [m, -.02 + sw * m, .06], u = nrm(d), l = L[s], at = add(X[id['UpperArm' + s]], mul(u, (l.upper + l.fore) * (st.air > bal ? .8 : .96))); arm(s, add(at, mul(u, l.palm)), u, [0, -1, 0], st.arms * (armed === s ? .55 : .9), {curl: armed === s ? 1 : .1, pole: [0, -1, -.35]}); }
      }
      // --- el arma se guarda en la espalda cuando hacen falta las dos manos
      st.stow = toward(st.stow, off > 0 || me.mode === 'script' || me.task || me.stow ? 1 : 0, dt * 5); b.rig.gear = st.stow > .5 && b.armed ? back : null; busy = false;
    }
    // Dónde queda el arma colgada a la espalda, visto desde la mano que la sostiene.
    function back(name) { const s = name.endsWith('L') ? 'L' : 'R', h = id['Hand' + s], m = L[s].m, C = id.Chest, p = add(X[C], rot(Q[C], [m * .075 * tall, .125 * tall, -.105 * tall])), g = qm(Q[C], frame([0, 1, 0], [1, 0, 0], nrm([-m * .55, -1, .02]), [0, 0, -1])), i = qi(Q[h]); return {p: rot(i, sub(p, X[h])), q: qm(i, g)}; }

    /* Se llama antes de avanzar la animación. who: el andador; at: dónde se dibuja; yaw: hacia dónde mira. */
    const castSide = () => b.armed && b.side === 'L' ? 'R' : 'L';
    function set(walker, at, yaw, step) { me = walker; P = at; dt = step; cy = cos(yaw); sy = sin(yaw); let d = yaw - st.yaw; d = ((d % (2 * PI)) + 3 * PI) % (2 * PI) - PI; st.yaw = yaw; st.spin += ((step ? d / step : 0) - st.spin) * min(1, step * 8); st.lean += (max(-.2, min(.2, -st.spin * me.speed * .012)) - st.lean) * min(1, step * 6); if (me.mode === 'ground' || me.mode === 'air') for (const k of ['fL', 'fR']) delete st.hold[k]; }
    b.rig.pose = pose; return {set, state: st, where: n => toWorld(X[id[n]] || [0, 0, 0]), detach() { b.rig.pose = b.rig.gear = null; }};
  }
  return {create, frame, reach, qm, rot};
});
