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

  /* Cómo se lleva el arma en la mano cuando no se está golpeando. at: la mano, en brazos desde el medio de los hombros; d: hacia dónde apunta; e: hacia dónde mira el filo.
   * x + es el lado de la mano que la lleva. two: la otra mano también va en el mango. plant: el regatón descansa en el suelo y la mano corre por el asta. */
  const HOLD = {
    dos: {two: 1, low: {at: [.34, -.72, .52], d: [-.22, .02, 1], e: [0, -1, 0]}, still: {at: [.20, -.62, .62], d: [.34, .86, .30], e: [0, -.3, .9]}, walk: {at: [.50, -.56, .62], d: [.40, .78, -.50], e: [0, .65, .75]}, run: {at: [.48, -.52, .64], d: [.40, .82, -.42], e: [0, .6, .8]}},
    asta: {two: 1, plant: [1, 0], still: {at: [.56, -.52, .50], d: [0, 1, .03], e: [0, 0, 1]}, walk: {at: [.46, -.88, .34], d: [-.44, .82, .30], e: [0, -.3, 1]}, run: {at: [.46, -.86, .16], d: [-.26, .30, .90], e: [0, -1, .3]}},
    pica: {plant: [1, 0], still: {at: [.56, -.52, .50], d: [0, 1, .03], e: [0, 0, 1]}, walk: {at: [.56, -.62, .46], d: [.08, 1, .12], e: [0, 0, 1]}, run: {at: [.60, -.80, .12], d: [.06, .16, 1], e: [0, -1, .2]}},
    vara: {plant: [1, 1], still: {at: [.58, -.50, .52], d: [0, 1, .03], e: [0, 0, 1]}, walk: {at: [.58, -.50, .54], d: [0, 1, .06], e: [0, 0, 1]}, run: {at: [.60, -.80, .14], d: [.06, .18, 1], e: [0, -1, .2]}},
    ballesta: {two: 1, own: 1, still: {at: [.26, -.66, .34], d: [-.34, -.30, .9], e: [-1, 0, 0]}, walk: {at: [.26, -.62, .36], d: [-.42, -.10, .9], e: [-1, 0, 0]}, run: {at: [.24, -.52, .40], d: [-.55, .35, .75], e: [-1, 0, 0]}}
  };
  const family = S => { const k = S.kind, alone = S.colors?.shield; return k === 'dos' ? HOLD.dos : k === 'asta' || k === 'corte' ? alone ? HOLD.pica : HOLD.asta : k === 'baston' || k === 'baculo' ? HOLD.vara : k === 'ballesta' ? HOLD.ballesta : null; };

  function create(b, space, {height = 1.75} = {}) {
    const {slot, now, hip, home, parent, scale} = b.rig, J = home.map(() => [0, 0, 0]); home.forEach((h, i) => { J[i] = parent[i] < 0 ? [...h] : add(J[parent[i]], h); });
    const id = Object.fromEntries(BODY.map(n => [n, slot[n]])), order = BODY.map(n => slot[n]).sort((x, y) => x - y), Q = [], X = [], q = i => [now[i * 4], now[i * 4 + 1], now[i * 4 + 2], now[i * 4 + 3]], put = (i, v) => { now[i * 4] = v[0]; now[i * 4 + 1] = v[1]; now[i * 4 + 2] = v[2]; now[i * 4 + 3] = v[3]; }, j = n => J[id[n]], span = (n, m) => len(sub(j(m), j(n)));
    const L = {}; for (const s of ['L', 'R']) { const T = 'Thigh' + s, S = 'Shin' + s, F = 'Foot' + s, U = 'UpperArm' + s, A = 'Forearm' + s, H = 'Hand' + s, d = nrm(sub(j(S), j(T))), e = nrm(sub(j(F), j(S))), u = nrm(sub(j(A), j(U))), f = nrm(sub(j(H), j(A))); L[s] = {m: s === 'L' ? 1 : -1, d, e, u, f, dn: nrm(cross(d, [0, 0, -1])), en: nrm(cross(e, [0, 0, -1])), un: nrm(cross(u, [0, 0, 1])), fn: nrm(cross(f, [0, 0, 1])), thigh: span(T, S), shin: span(S, F), upper: span(U, A), fore: span(A, H), palm: span(H, 'Fingers' + s), point: nrm(sub(j('Fingers' + s), j(H))), ankle: j(F)[1]}; }
    const tall = height / scale, hipY = J[id.Hips][1], headY = J[id.Head][1];
    const st = {yaw: 0, spin: 0, foot: {L: {y: 0, n: [0, 1, 0]}, R: {y: 0, n: [0, 1, 0]}}, drop: 0, air: 0, climb: 0, hang: 0, script: 0, door: 0, look: [0, 0], lean: 0, pitch: 0, hold: {}, hand: {L: 0, R: 0}, swing: 0, low: 0, carry: 0, both: 1, walk: 0, run: 0, fix: {t: [0, 0, 0], r: [0, 0, 0]}, nest: {t: [0, 0, 0], r: [0, 0, 0]}, wide: {L: 0, R: 0}, elbow: {L: 0, R: 0}, two: {y: 0, w: 0}, wrist: {}, bend: {}, sway: 0, t: 0, arms: 0};
    // Del suelo a la palma con los brazos arriba y casi estirados: a esa altura se cuelga cada quien.
    const armspan = L.L.upper + L.L.fore, grasp = (J[id.UpperArmL][1] + sqrt(max(.01, armspan * armspan - (.24 / scale) ** 2)) * .95) * scale;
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
    const calm_ = (key, axis, v) => { const flat = v => sub(v, mul(axis, dot(v, axis))), want = nrm(flat(v)), w = st.bend[key]; let out = want; if (w && st.t - w.t < .1 && len(flat(w.p)) > .05) { const was = nrm(flat(w.p)), a = atan2(dot(cross(was, want), axis), dot(was, want)), top = dt * 7; out = nrm(rot(ax(axis, max(-top, min(top, a * min(1, dt * 18)))), was)); } st.bend[key] = {t: st.t, p: out}; return out; };
    // point: hacia dónde van los dedos; palm: hacia dónde mira la palma; curl: cuánto se cierra la mano.
    function arm(s, at, point, palm, w, {curl = .15, pole, deep = .55, path = false} = {}) {
      if (w < .01) return; const l = L[s], S = id['Shoulder' + s], U = id['UpperArm' + s], A = id['Forearm' + s], H = id['Hand' + s], G = id['Fingers' + s], was = [Q[U], Q[A], Q[H], q(G)], goal = sub(at, mul(point, l.palm * deep * 1.6)), old = path && w < 1 ? [sub(X[A], X[U]), sub(X[H], X[U])] : null; X[U] = add(X[S], rot(Q[S], home[U]));
      const high = ease(.1, .45, (at[1] - X[U][1]) / (l.upper + l.fore)); if (high > 0) { put(S, qm(q(S), euler(0, 0, l.m * .38 * high * w))); chain(['Shoulder' + s, 'UpperArm' + s]); X[U] = add(X[S], rot(Q[S], home[U])); }
      // path: la mano viaja de donde la trae la animación a su lugar, en vez de mezclar giros; así nunca toma el camino largo.
      let wrist = goal, w1 = w; if (old) { const e = nrm(old[1]), b = sub(old[0], mul(e, dot(old[0], e))), bl = len(b); wrist = mix(add(X[U], old[1]), goal, w); pole = nrm(add(mul(bl > .01 ? mul(b, 1 / bl) : pole, 1 - w), mul(pole, w))); pole = calm_('via' + s, nrm(sub(wrist, X[U])), pole); w1 = min(1, w * 4); }
      const [u, f, n] = reach(X[U], wrist, l.upper, l.fore, pole || rot(Q[id.Chest], [l.m * .75, -.65, -.45])), nn = nrm(mul(n, 1)), up = frame(l.u, l.un, u, nn), fo = frame(l.f, l.fn, f, nn), thumb = mul(cross(palm, point), l.m), ha = frame(l.point, [0, 0, 1], point, thumb);
      glob('UpperArm' + s, slerp(was[0], up, w1)); X[A] = add(X[U], rot(Q[U], home[A])); glob('Forearm' + s, slerp(was[1], fo, w1)); X[H] = add(X[A], rot(Q[A], home[H])); glob('Hand' + s, slerp(was[2], ha, w)); put(G, slerp(was[3], euler(0, 0, -l.m * (.12 + curl * 1.05)), w)); chain(['Fingers' + s, 'Thumb' + s]);
    }
    // La falda y los faldones siguen a los muslos, para que la rodilla no los atraviese.
    const CLOTH = {SkirtF: [.5, .5, .95], SkirtFL: [1, 0, .95], SkirtFR: [0, 1, .95], SkirtSL: [.8, 0, .55], SkirtSR: [0, .8, .55], SkirtBL: [.5, .1, .15], SkirtBR: [.1, .5, .15]};
    const lift = (a, i) => { const v = rot(qi(Q[id.Hips]), rot(a[i], L[i === id.ThighL ? 'L' : 'R'].d)); return atan2(v[2], -v[1]); };
    const skirt = Object.keys(CLOTH).some(n => slot[n] !== undefined && /skirt|robe|falda|tunic/i.test(n));
    function cloth(before) { const dl = lift(Q, id.ThighL) - before[0], dr = lift(Q, id.ThighR) - before[1]; if (abs(dl) + abs(dr) < .02) return; for (const n in CLOTH) { const [a, c, k] = CLOTH[n], i = slot[n], low = slot[n + 'Low'], v = max(-.5, min(1.75, (dl * a + dr * c) / max(.01, a + c) * k)); if (i === undefined) continue; put(i, qm(ax([1, 0, 0], -v), q(i))); if (low !== undefined && v > 0) put(low, qm(ax([1, 0, 0], v * .72), q(low))); } }

    function pose() {
      if (!me) return; busy = true; me.grasp = grasp; trace(); st.t += dt; const H = height, clipFoot = {L: X[id.FootL], R: X[id.FootR]}, clipToe = {L: Q[id.FootL], R: Q[id.FootR]}, before = [lift(Q, id.ThighL), lift(Q, id.ThighR)], calm = me.mode === 'ground' || me.mode === 'door', k = dt * 9;
      st.air = toward(st.air, me.mode === 'air' ? 1 : 0, dt * 7); st.climb = toward(st.climb, me.mode === 'climb' || me.mode === 'ladder' ? 1 : 0, dt * 6); st.hang = toward(st.hang, me.mode === 'hang' ? 1 : 0, dt * 7); st.script = toward(st.script, me.mode === 'script' ? 1 : 0, dt * 9); st.door = toward(st.door, me.mode === 'door' ? 1 : 0, dt * 9);
      // De un guion que ya tenía las manos puestas se pasa directo, sin soltar.
      if (me.script?.held) { st.script = 1; st.hang = st.climb = 0; } if (me.mode === 'climb' && st.hang > .3) st.climb = max(st.climb, st.hang); if (st.script > .3 && me.mode === 'hang') st.hang = max(st.hang, st.script); if (st.script > .3 && me.mode === 'ladder') st.climb = max(st.climb, st.script);
      const off = max(st.climb, st.hang), loose = max(off, st.script, st.air), firm = 1 - loose, cr = st.cr = (st.cr || 0) + (me.crouch - (st.cr || 0)) * min(1, dt * 14), S = b.sheath, toolHand = S ? S.side : b.side, busyHand = b.armed && (!me.armed || me.draw > .5) ? toolHand : null;
      /* Agachado tiene su propio andar: pasos largos y bajos, con cada pie quieto en el suelo mientras le toca cargar el peso. Parado, un pie adelante y el talón de atrás arriba. */
      st.duck = toward(st.duck || 0, me.low ? 1 : 0, dt * 5); const sneak = ease(.15, .7, cr) * firm; st.sneak = sneak; const lope = skirt ? .40 : .52, stalk = st.stalk = toward(st.stalk || 0, me.speed > .12 ? 1 : 0, dt * 4.5); st.beat = ((st.beat || 0) + (sneak > 0 ? me.speed * dt / (lope * H) : 0)) % 1;
      if (sneak > 0) for (const s of ['L', 'R']) {
        const m = L[s].m, f = (st.beat + (s === 'L' ? 0 : .5)) % 1, reach_ = lope * tall * .30, down = f < .6, k = down ? f / .6 : ease(.6, 1, f), z = down ? lerp(reach_, -reach_, k) : lerp(-reach_, reach_, k), up = down ? 0 : sin((f - .6) / .4 * PI) * .036 * tall, heel = down ? .6 * ease(.42, .6, f) : .6 * (1 - ease(.6, .85, f)) - .22 * ease(.8, .95, f);
        const rest_ = s === 'L' ? [.085, .10, .0] : [-.085, skirt ? -.05 : -.085, skirt ? .35 : .5], h1 = lerp(rest_[2], heel, stalk), at = [lerp(rest_[0], m * .062, stalk) * tall, L[s].ankle + lerp(sin(stalk * PI) * .02 * tall, up, stalk) + sin(max(0, h1)) * .065 * tall, lerp(rest_[1] * tall, z + .025 * tall, stalk)]; clipFoot[s] = mix(clipFoot[s], at, sneak); clipToe[s] = slerp(clipToe[s], qm(ax([0, 1, 0], m * lerp(.28, .10, stalk)), ax([1, 0, 0], h1)), sneak);
      }
      const beat = sin((st.beat + .05) * 2 * PI) * stalk * sneak;
      // --- cadera y espalda
      const feet = {}; let sink = 0; for (const s of ['L', 'R']) { const f = clipFoot[s], w = toWorld([f[0], 0, f[2]]), g = calm ? space.floorAt(w[0], w[2], me.pos[1] + .5) : null; let y = g && abs(g.y - me.pos[1]) < .46 ? g.y - P[1] : (me.pos[1] - P[1]) * (calm ? 1 : 0), n = g && abs(g.y - me.pos[1]) < .46 && g.n[1] > .5 ? g.n : [0, 1, 0]; const c = st.foot[s]; c.y += (y - c.y) * min(1, dt * 16); c.n = nrm(mix(c.n, n, min(1, dt * 12))); feet[s] = c.y / scale; sink = min(sink, c.y / scale); }
      st.drop += (sink - st.drop) * min(1, dt * 14); const slope = calm ? -(dirModel(me.floor.n)[2]) : 0; st.pitch += ((slope * .35 * (me.speed > .3 ? 1 : .3)) - st.pitch) * min(1, dt * 6);
      const squash = me.land * .13 * tall * firm; hip[1] += (st.drop * .94) * firm - cr * tall * lerp(skirt ? .205 : .228, .275, st.duck) * firm - squash + abs(beat) * .008 * tall; hip[2] -= cr * tall * .035 * firm + squash * .35;
      const stoop = cr * .78 * firm + me.land * .35 * firm + st.pitch; bend('Hips', stoop * .35, -beat * .10, st.lean * firm); bend('Spine', stoop * .45, beat * .10, -st.lean * .4 * firm); bend('Chest', stoop * .35 + st.duck * cr * .1, 0, -st.lean * .3 * firm);
      if (st.air > 0) { const up = sat(me.vel[1] / 4), dn = sat(-me.vel[1] / 6); bend('Spine', st.air * (.10 * dn - .05 * up), 0, 0); }
      // Lanza: el cuerpo acompaña a la mano. Recibe un golpe: se dobla y vuelve.
      if (me.cast) { const u = me.cast.t / me.cast.dur, back = ease(0, .3, u) * (1 - ease(.36, .5, u)), out = ease(.36, .5, u) * (1 - ease(.74, 1, u)), m = L[castSide()].m; bend('Hips', .10 * out - .05 * back, m * (.22 * back - .20 * out), 0); bend('Spine', .10 * out - .10 * back, m * (.20 * back - .16 * out), 0); hip[1] -= .02 * tall * (back + out); }
      if (me.jolt) { const j = me.jolt; j.t += dt; const a = j.k * exp(-4.2 * j.t) * cos(8.5 * j.t) * min(1, j.t * 16), d = dirModel(j.d); if (j.t > 1.3) me.jolt = null; bend('Hips', d[2] * .22 * a, 0, -d[0] * .20 * a); bend('Spine', d[2] * .34 * a, d[0] * .22 * a, -d[0] * .26 * a); bend('Chest', d[2] * .24 * a, 0, -d[0] * .16 * a); bend('Head', d[2] * -.35 * a, 0, d[0] * .2 * a); hip[0] += d[0] * .05 * tall * a; hip[2] += d[2] * .05 * tall * a; hip[1] -= .03 * tall * abs(a); }
      if (off > 0) { const v = me.move || [0, 0], a = me.mode === 'ladder' ? sin((me.pos[1] - me.ladder.y0) / (stride() * RUNG) * 2 * PI) * (me.slide ? 0 : 1) : moving('hL') ? 1 : moving('hR') ? -1 : 0; st.sway += (a * .035 - st.sway) * min(1, dt * 6); hip[0] = hip[0] * (1 - off) + st.sway * off; hip[2] = hip[2] * (1 - off) + (st.climb > st.hang ? .01 : .02) * tall * off; hip[1] = hip[1] * (1 - st.climb) + (hipY - .055 * tall) * st.climb; bend('Hips', -.02 * off, st.sway * 2 * off, st.sway * 1.6 * off); bend('Spine', .10 * off, -st.sway * 2.4 * off, -st.sway * off); bend('Chest', .06 * off, 0, 0); if (v[1] > 0) st.look[1] += (-.45 - st.look[1]) * min(1, dt * 4); }
      const vault = me.script?.kind === 'pasar' && me.script.plant && st.script > 0 ? ease(me.script.arc.up - .03, me.script.arc.mid - .03, me.script.u) * (1 - ease(me.script.arc.mid + .14, .92, me.script.u)) * st.script : 0; st.vault = vault; const flying = me.script?.arc && me.script.u > me.script.arc.up - .08; st.trail = toward(st.trail || 0, flying ? 1 : 0, dt * (flying ? 7 : 1 + me.speed * 1.1)); const over = vault ? L[me.script.plant].m : 0;
      // El peso cae en la mano: la cadera sale hacia el otro lado, el tronco se tiende sobre el brazo y la cabeza sigue derecha.
      // La pelvis mira hacia donde van las piernas, medio de lado y medio sentada, para que los muslos salgan de ella doblados hacia delante y no abiertos; la espalda reparte el giro.
      if (vault) {
        const A = me.script.arc, u = me.script.u, D = nrm([-over, .10, lerp(-1.0, .75, ease(A.up + .10, A.mid + .28, u))]); let x = [0, -.62 * over, .78 * over]; x = nrm(sub(x, mul(D, dot(x, D)))); const E = cross(x, D), F = 1.05, P = frame([0, 1, 0], [1, 0, 0], nrm(add(mul(D, -cos(F)), mul(E, -sin(F)))), x);
        const h0 = q(id.Hips), s0 = qm(h0, q(id.Spine)), c0 = qm(s0, q(id.Chest)), C1 = qm(ax([0, 0, 1], -over * .80), qm(ax([0, 1, 0], -over * .22), ax([1, 0, 0], .30))), h = slerp(h0, P, vault), sp = slerp(s0, slerp(P, C1, .5), vault), c = slerp(c0, C1, vault);
        put(id.Hips, h); put(id.Spine, qm(qi(h), sp)); put(id.Chest, qm(qi(sp), c)); hip[0] -= over * .03 * tall * vault; hip[1] += .02 * tall * vault; bend('Neck', -.12 * vault, over * .12 * vault, over * .26 * vault); bend('Head', -.10 * vault, over * .12 * vault, over * .24 * vault);
      }
      else if (me.script?.arc) { const u = me.script.u, k = st.script * (ease(0, .10, u) * (1 - ease(.10, .3, u)) + ease(.84, 1, u) * .8); bend('Hips', .16 * k, 0, 0); bend('Spine', .10 * k, 0, 0); hip[1] -= .035 * tall * k; }
      else if (st.script > 0 && me.script) { const u = me.script.u, kind = me.script.kind, tight = kind === 'ventana' || kind === 'clavado', m = (tight ? ease(.12, .4, u) * (1 - ease(.68, .95, u)) : sin(min(1, u * 1.15) * PI)) * st.script, b = kind === 'trepar' ? 1.5 : kind === 'clavado' ? 1.9 : tight ? 1.75 : kind === 'bajarse' ? .7 : 1; bend('Hips', .42 * b * m, 0, 0); bend('Spine', .34 * (tight ? 1.25 : b) * m, 0, 0); bend('Chest', .16 * b * m, 0, 0); if (tight) bend('Neck', (kind === 'clavado' ? -.5 : .15) * m, 0, 0); }
      if (st.door > 0 && me.task) { const T = me.task, m = L[T.hand].m, push = T.push * st.door, k = T.force ? 2.4 : T.threw ? 1.8 : 1; bend('Hips', .07 * push * k, -m * .10 * push * k, 0); bend('Spine', .08 * push * k, -m * .14 * push * k, 0); }
      if (me.armed && me.draw > 0 && me.draw < 1 && S && off <= 0) { const u = me.draw, m = L[S.side].m, k = S.cross ? -m * (.34 * ease(0, .25, u) * (1 - ease(.3, .66, u)) - .44 * ease(.4, .72, u) * (1 - ease(.8, 1, u))) : 0; bend('Spine', .06 * sin(u * PI), k, 0); bend('Chest', 0, k * .9, 0); }
      // --- la mirada
      const see = me.look ? toModel(me.look) : null, eye = tall * .92, want = me.gaze ? [me.gaze[0], me.gaze[1] || 0] : see && see[2] > -.3 && !off ? [atan2(see[0], max(.15, see[2])), atan2(eye - see[1], hypot(see[0], see[2]))] : [st.spin * .25, me.ledge ? .5 : 0]; st.look[0] += (max(me.gaze ? -1.25 : -1, min(me.gaze ? 1.25 : 1, want[0])) - st.look[0]) * min(1, dt * (me.gaze ? 14 : 5)); if (!(st.climb > .5 && me.move?.[1] > 0)) st.look[1] += (max(-.6, min(.6, want[1])) - st.look[1]) * min(1, dt * 5);
      bend('Neck', st.look[1] * .4 - stoop * .48, st.look[0] * .4, 0); bend('Head', st.look[1] * .6 - stoop * .48, st.look[0] * .55, 0);
      chain(['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'ShoulderL', 'UpperArmL', 'ForearmL', 'HandL', 'ShoulderR', 'UpperArmR', 'ForearmR', 'HandR', 'ThighL', 'ShinL', 'FootL', 'ThighR', 'ShinR', 'FootR']);

      // Techo bajo: si la coronilla todavía pega, el cuerpo se dobla y baja lo que falte.
      { const crown = X[id.Head][1] + (tall - headY) * .97, more = me.low && me.roof && firm > .5 ? max(0, crown + .03 * tall - me.roof / scale) : 0; st.under = (st.under || 0) + (min(more, .20 * tall) - (st.under || 0)) * min(1, dt * 12); if (st.under > .001) { const d = st.under; hip[1] -= d * .55; bend('Spine', d / tall * 1.5, 0, 0); bend('Chest', d / tall * 1.5, 0, 0); bend('Neck', -d / tall * 1.4, 0, 0); bend('Head', -d / tall * 1.4, 0, 0); chain(['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'ShoulderL', 'UpperArmL', 'ForearmL', 'HandL', 'ShoulderR', 'UpperArmR', 'ForearmR', 'HandR']); } }
      // Al trepar mandan las dos: el pecho se queda sobre la orilla mientras empujan.
      if (['subir', 'trepar'].includes(me.script?.kind) && st.script > 0) { const u = me.script.u, k = (me.script.rev ? 1 : ease(0, .16, u)) * (1 - ease(.46, .82, u)) * st.script; let worst = 0, d = null; for (const s of ['L', 'R']) { const l = L[s], v = sub(toModel(me.script.hands[s]), X[id['UpperArm' + s]]), more = len(v) - (l.upper + l.fore) * .97; if (more > worst) { worst = more; d = nrm(v); } } if (d && k > 0) { const t = mul(d, min(worst, .20 * tall) * k); for (let i = 0; i < 3; i++) hip[i] += t[i]; chain(['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'ShoulderL', 'UpperArmL', 'ForearmL', 'HandL', 'ShoulderR', 'UpperArmR', 'ForearmR', 'HandR']); } }
      // La mano que se apoya manda: si el brazo no llega a la barda, el cuerpo baja hacia ella; nunca por debajo de lo que pide la cadera.
      if (vault > 0) { const A = me.script.arc, u = me.script.u, p = me.script.plant, l = L[p], sh = X[id['UpperArm' + p]], v = sub(toModel(me.script.hands[p]), sh), more = len(v) - (l.upper + l.fore + l.palm * .35) * .985, k = ease(A.up, A.up + .12, u) * (1 - ease(A.mid + .06, A.mid + .24, u)); if (more > 0 && k > 0) { const d = mul(nrm(v), min(more, .14 * tall) * k), low = toModel(A.edge)[1] + .125 * tall; d[1] = max(d[1], min(0, low - X[id.Hips][1])); hip[0] += d[0]; hip[1] += d[1]; hip[2] += d[2] * .6; chain(['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'ShoulderL', 'UpperArmL', 'ForearmL', 'HandL', 'ShoulderR', 'UpperArmR', 'ForearmR', 'HandR']); } }
      // --- piernas
      const wall = (me.mode === 'climb' || me.mode === 'hang' || me.mode === 'ladder') && me.wall, W = wall ? wall.n : null, side = W ? [-W[2], 0, W[0]] : null, step = me.mode === 'ladder' ? me.ladder : null, face = W ? dirModel(W) : null, mv = me.move || [0, 0];
      const onWall = (lx, h, far = 1.1) => { const o = [me.pos[0] + W[0] * .3 + side[0] * lx, me.pos[1] + h, me.pos[2] + W[2] * .3 + side[2] * lx], r = space.ray(o, [-W[0], 0, -W[2]], far); return r ? {p: r.p, n: r.n} : null; };
      // Peldaños: mano y pie contrarios cambian juntos y nunca queda menos de dos apoyos. Sale de la altura, así que subir, bajar y parar encajan siempre.
      const rung = (off, base) => { const S = stride(), c = (me.pos[1] - step.y0) / (S * RUNG) + off, n = Math.floor(c), u = c - n, k = ease(.62, 1, u), at = max(0, S * n + base); return {y: step.y0 + (at + S * k * (S * n + base < 0 ? 0 : 1)) * RUNG, out: sin(sat((u - .62) / .38) * PI)}; };
      const toes = n => { const f = [0, 0, 1], up = dirModel(n), fwd = nrm(sub(f, mul(up, dot(f, up)))); return frame([0, 1, 0], [0, 0, 1], up, fwd); };
      for (const s of ['L', 'R']) {
        const m = L[s].m; let at = clipFoot[s], tip = clipToe[s];
        if (firm > 0) { const h = clipFoot[s][1] - L[s].ankle, flat = 1 - sat(h / (.03 * tall)); at = [clipFoot[s][0], clipFoot[s][1] + feet[s], clipFoot[s][2]]; tip = qm(slerp([0, 0, 0, 1], arc([0, 1, 0], dirModel(st.foot[s].n)), max(.25, flat)), clipToe[s]); }
        if (st.air > 0) { const up = sat(me.vel[1] / 4 + .2), lead = s === 'L' ? 1 : -1, a = add(X[id.Hips], [m * .055 * tall, -hipY * (.70 + (lead > 0 ? -.10 * up : .10 * up) + .10 * sat(-me.vel[1] / 5)), (lead > 0 ? .13 : -.10) * tall * (.5 + .5 * up)]); at = mix(at, a, st.air); tip = slerp(tip, ax([1, 0, 0], lead > 0 ? .15 : .75), st.air); }
        if (st.script > 0 && me.script) { const u = me.script.u, o = me.script, top = o.step !== undefined ? toModel([P[0], o.step, P[2]])[1] + L[s].ankle : o.hands ? toModel(o.hands[s])[1] + L[s].ankle : 0, first = s === 'R', over_ = o.plant ? L[o.plant].m : 0; let a = add(X[id.Hips], [m * .07 * tall, -hipY * (.86 - .46 * ease(first ? .18 : .34, first ? .5 : .66, u)), (.03 + .16 * ease(.2, .55, u) - (first ? 0 : .12) * (1 - ease(.5, .8, u))) * tall]); if (['subir', 'trepar'].includes(o.kind) && first && u > .42) a[1] = max(a[1], top);
          if (o.kind === 'ventana') { const over = ease(first ? .28 : .5, first ? .5 : .72, u), up = ease(first ? .1 : .34, first ? .3 : .52, u), down = ease(.72, .95, u), z = first ? .30 : .10; a[0] = X[id.Hips][0] + m * .055 * tall; a[1] = X[id.Hips][1] - hipY * lerp(lerp(.92, .22, up), .9, down); a[2] = X[id.Hips][2] + lerp(lerp(-.04, z, up), .05, down) * tall - (1 - over) * .12 * tall * (1 - down); }
          if (o.kind === 'clavado') { const fly = ease(.14, .38, u) * (1 - ease(.62, .82, u)), tuck = ease(.62, .8, u) * (1 - ease(.86, 1, u)); a[0] = X[id.Hips][0] + m * .045 * tall; a[1] = X[id.Hips][1] - hipY * (.92 - .78 * fly - .34 * tuck); a[2] = X[id.Hips][2] + (-.40 * fly + .12 * tuck + (first ? .1 : -.1) * (1 - fly) * (1 - tuck)) * tall; }
          // De lado: bate un pie, la pierna de afuera sube primero, pasan las dos tendidas por el costado barriendo hacia delante, y esa misma cae primero.
          if (o.plant && o.kind === 'pasar') {
            const A = o.arc, lead = m === -over_, d = lead ? 0 : .05, fly = ease(A.up - .06 + d * .6, A.mid - .08 + d * .5, u) * (1 - ease(A.mid + .16 + d, .92 + d, u)), drop = ease(A.mid + .08, .92, u), h = X[id.Hips], G = Q[id.Hips], J = add(h, rot(G, home[id['Thigh' + s]])), l = L[s].thigh + L[s].shin, F = lead ? 1.12 : .92, long = l * (lead ? .86 : .80);
            const low = [h[0] + m * .06 * tall, h[1] - hipY * lerp(.93, lead ? .90 : .74, drop), h[2] + (u < A.mid ? (lead ? .10 : -.16) * ease(0, A.mid, u) : (lead ? .17 : -.12) * drop) * tall], side = add(J, rot(G, [m * .02 * tall, -cos(F) * long, sin(F) * long]));
            a = mix(low, side, fly); { const g = toWorld(a), z = (A.edge[0] - g[0]) * o.n[0] + (A.edge[2] - g[2]) * o.n[2], k = ease(-.50, -.20, z) * (1 - ease(A.wide + .06, A.wide + .34, z)); a[1] += max(0, toModel(A.edge)[1] + .095 * tall - a[1]) * k; } // cerca de la piedra, el pie va por encima de ella
            // La cadera tiene tope: el muslo no abre ni cruza más de lo que da una cadera de verdad.
            let knee; { const v = rot(qi(G), sub(a, J)), n = len(v), open = max(-.30, min(.55, v[0] * m / n)) * m * n, far = max(n, .60 * l) / n, turn = min(1.42, max(-.5, atan2(v[2], -v[1]))), r = sqrt(max(1e-6, n * n - open * open)) * far; a = add(J, rot(G, [open * far, -cos(turn) * r, sin(turn) * r])); knee = rot(G, [m * .10, sin(turn), cos(turn)]); }
            const w = st.script * ease(.02, A.up + .10, u) * (1 - ease(.88, 1, u)); at = mix(at, a, w);
            // Mientras el pie no libra el borde, se queda de este lado de la piedra: primero sube, luego cruza.
            if (u < A.mid + .1) { const g = toWorld(at), z = (A.edge[0] - g[0]) * o.n[0] + (A.edge[2] - g[2]) * o.n[2] + .17 * tall * scale, low = sat((toModel(A.edge)[1] + .12 * tall - at[1]) / (.12 * tall)); if (z > 0 && low > 0) at = add(at, mul(dirModel(o.n), z * low / scale)); }
            { const v = sub(at, h), k = 'v' + s, was = st[k]; if (was?.o === o) { const d = sub(v, was.v), n = len(d), top = 8 * dt / scale; at = add(h, n > top ? add(was.v, mul(d, top / n)) : v); } st[k] = {o, v: sub(at, h)}; } // ningún pie da un salto de un cuadro a otro
            tip = slerp(tip, slerp(ax([1, 0, 0], u < A.mid && !lead ? .7 * ease(0, A.up + .05, u) : 0), qm(G, ax([1, 0, 0], .45 - F)), fly), w); leg(s, at, {toe: tip, pole: nrm(mix([0, 0, 1], knee, w))}); continue;
          }
          // Trepar: los pies empujan contra la pared, uno sube a la orilla y se queda ahí, y el cuerpo se levanta sobre él hasta que sube el otro.
          if (o.seat) {
            const low = o.kind === 'subir', c0 = first ? (low ? .20 : .38) : (low ? .50 : .60), c1 = c0 + (low ? .20 : .18), x = sat((u - c0) / (c1 - c0)), f = dirModel(o.n), E = toModel([(o.hands.L[0] + o.hands.R[0]) / 2, o.hands.L[1], (o.hands.L[2] + o.hands.R[2]) / 2]), lat = nrm(cross([0, 1, 0], mul(f, -1))), J = X[id.Hips], sole = add(toModel(o.seat), add(mul(lat, m * .062 * tall), [0, L[s].ankle, 0]));
            const kick = first ? .62 : .78, on = add(add(E, mul(f, (.10 * tall))), mul(lat, m * .07 * tall)); on[1] = J[1] - hipY * (kick + .08 * sin(u * 14 + m)); const rest_ = low ? at : mix(at, on, o.rev ? 1 : ease(0, .14, u)), y0 = min(rest_[1], sole[1]);
            const k = ease(.35, 1, x), y = lerp(y0, sole[1] + .035 * tall * sin(x * PI), ease(0, .5, x)); a = [lerp(rest_[0], sole[0], k), x > 0 ? y : rest_[1], lerp(rest_[2], sole[2], k)];
            const w = 1 - ease(.93, 1, u); at = mix(at, a, w); const v = sub(at, J), was = st.prev?.[s]; if (was) { const d = sub(v, was), n = len(d), top = 6.5 * dt / scale; if (n > top) at = add(J, add(was, mul(d, top / n))); }
            tip = slerp(tip, x > 0 ? ax([1, 0, 0], .5 * sin(x * PI)) : low ? tip : qm(ax([0, 1, 0], m * .2), ax([1, 0, 0], -.45)), w); leg(s, at, {toe: tip, pole: nrm([m * (skirt ? .12 : .55) * w, .15, 1])}); (st.prev = st.prev || {})[s] = sub(at, J); continue;
          }
          if (o.kind === 'bajarse') { a[1] = X[id.Hips][1] - hipY * (.90 - .22 * sin(sat(u * 2 - (first ? 0 : .5)) * PI)); a[2] = X[id.Hips][2] - .10 * tall * (first ? 1 : .2) * sin(u * PI); }
          const w = st.script * (1 - ease(.82, 1, u)); at = mix(at, a, w); tip = slerp(tip, ax([1, 0, 0], .3 * sin(u * PI)), w); }
        if (step && off > 0) {
          const g = rung(s === 'R' ? 0 : .5, s === 'R' ? 1 : 0), slide = me.slide, y = slide ? me.pos[1] + .10 : g.y, x = slide ? step.w / 2 : min(.13, step.w * .3), t = toModel([step.at[0] + side[0] * m * x, y + .025, step.at[1] + side[2] * m * x]); at = mix(at, add(t, add(mul(face, (.055 + (slide ? 0 : .10 * g.out)) * tall), [0, L[s].ankle * .85, 0])), off); tip = slerp(tip, qm(ax([0, 1, 0], m * (slide ? .7 : .12)), ax([1, 0, 0], slide ? 0 : .12 + .3 * g.out)), off);
        } else if (W && off > 0) {
          const f = onWall(m * (skirt ? .09 : .15), (st.climb >= st.hang ? .13 : .22) * H + max(0, mv[1]) * .10, 1.0), key = 'f' + s, other = s === 'L' ? 'fR' : 'fL', hand = s === 'L' ? 'hL' : 'hR';
          if (f) { let p = f.p; const h = hold(key, p, {far: .24, time: quick(.24), lift: .10, n: W, free: !moving(other, hand)}); const t = add(toModel(h.p), add(mul(face, .075 * tall / 1), [0, L[s].ankle * .4, 0])); at = mix(at, t, off); tip = slerp(tip, qm(ax([0, 1, 0], m * .3), ax([1, 0, 0], -.35)), off); }
          else { const a = add(X[id.Hips], [m * .06 * tall, -hipY * .93, .02 * tall + .03 * tall * sin(st.t * 1.7 + m)]); at = mix(at, a, off); tip = slerp(tip, ax([1, 0, 0], .55), off); }
        }
        leg(s, at, {toe: tip, pole: nrm([m * (.12 + (skirt ? -.04 : .22) * cr * firm + (step ? .32 : skirt ? .08 : .75) * off), 0, 1])}); (st.prev = st.prev || {})[s] = sub(at, X[id.Hips]);
      }
      cloth(before);

      // --- brazos
      const gun = weapon(off);
      const armed = busyHand, hug = me.mode === 'ground' && firm > .9 && me.speed < 2.3 && !me.fight;
      for (const s of ['L', 'R']) {
        const m = L[s].m; let w = 0, at = null, point = [0, 1, 0], palm = [0, 0, 1], curl = .1, pole;
        // Agachado, los brazos van recogidos al frente, listos; acompañan apenas al pie contrario.
        if (sneak > 0 && armed !== s && !(s === toolHand && gun?.w > .01) && !me.cast && !(me.task && s === me.task.hand)) { const u = X[id['UpperArm' + s]], a = add(u, [m * .015 * tall, -.165 * tall, (.150 - m * beat * .045) * tall]); arm(s, a, nrm([-m * .30, .12, 1]), nrm([-m * .75, -.6, 0]), sneak, {curl: .4, pole: nrm([m * .55, -1, -.55])}); }
        if (s === toolHand && gun?.w > .01) { const g = ease_(s, gun); arm(s, g.at, g.point, g.palm, g.w, {curl: 1, pole: elbow(S, s, {...g, deep: .4}, gun.pose), deep: .4, path: !!gun.path}); st.hand[s] = 0; continue; }
        if (gun?.off && s !== toolHand && gun.off.w > .01) { const g = ease_(s, {...gun.off, pole: [m * .8, -.6, -.8]}); arm(s, g.at, g.point, g.palm, g.w, {curl: .9, pole: elbow(S, s, g, gun.pose), path: true}); if (!(off > 0 || me.task || me.cast || me.script)) continue; }
        if (step && off > 0) {
          // Las manos van por los largueros y los pies hacen el trabajo. Mano y pie contrarios cambian juntos. Con el arma en la mano, la otra recorre todo el paso.
          const B = max(2, Math.round((stride() > 1 ? .84 : 1.0) * H / RUNG)), one = !!busyHand, g = rung(one ? .25 : s === 'L' ? 0 : .5, one ? B : s === 'L' ? B : B - 1), slide = me.slide, x = step.w / 2 + .012, y = slide ? me.pos[1] + .86 * H : min(g.y, step.y1 + step.rails - .06);
          w = off; at = add(toModel([step.at[0] + side[0] * m * x, y, step.at[1] + side[2] * m * x]), add(mul(face, (.012 + (slide ? 0 : .05 * g.out)) * tall), [m * (slide ? 0 : .05 * g.out) * tall, 0, 0])); point = nrm(add(mul(face, -1), [-m * .15, .30, 0])); palm = [-m, 0, 0]; curl = slide ? .7 : 1 - .75 * g.out; pole = nrm([m * .85, -1, -.2]); st.hand[s] = 0;
        } else if (me.task && s === me.task.hand && st.door > 0) {
          // Puerta: la mano toma la manija y la acompaña mientras la hoja gira, hasta donde llega el brazo.
          const T = me.task, h = toModel(T.door.handle(T.s)), sh = X[id['UpperArm' + s]], l = L[s], far = len(sub(h, sh)) / (l.upper + l.fore), f = T.door.frame().m, d = dirModel([-f[0] * T.s, 0, -f[1] * T.s]); w = st.door * T.grip * (1 - ease(1.3, 1.8, far)); at = h; if (T.force || T.threw) { at = add(h, [0, (T.force ? .16 : .05) * tall, 0]); point = nrm([m * .15, 1, .2]); palm = d; curl = .05; } else { point = nrm(add(d, [-m * .25, .1, 0])); palm = [0, -1, 0]; curl = .8; } pole = nrm([m * .7, -1, -.4]);
        } else if (W && off > 0 && !(me.mode === 'climb' && st.climb < .02)) {
          const key = 'h' + s, other = s === 'L' ? 'hR' : 'hL', foot = s === 'L' ? 'fL' : 'fR'; let p, rim = false, hung = me.mode === 'hang'; // donde acaba la pared, la mano toma la orilla
          if (hung) p = [wall.p[0] + side[0] * m * .21, wall.top, wall.p[2] + side[2] * m * .21]; else { const hi = (s === 'L' ? 1.02 : .94) * H + max(-.05, mv[1] * .16), high = onWall(m * .22, hi), r = high || onWall(m * .22, hi - .3) || onWall(m * .22, .7 * H); if (r) { p = r.p; if (!high || mv[1] > 0) { const g = space.floorAt(p[0] - W[0] * .12, p[2] - W[2] * .12, me.pos[1] + hi + .16); if (g.n[1] > .6 && g.y > p[1] - .02 && g.y < me.pos[1] + hi + .16) { p = [p[0], g.y, p[2]]; rim = true; } } } }
          if (p) { const h = hold(key, p, {far: hung ? .13 : rim ? .06 : .27, time: hung ? .2 : quick(.26), lift: hung ? .05 : .13, n: W, free: !moving(other, hung ? '' : foot)}); w = off; at = toModel(h.p); if (hung || rim) { at = add(at, [0, .012 * tall, 0]); point = nrm(add(mul(face, -1), [0, .25, 0])); palm = [0, -1, 0]; curl = .75; } else { at = add(at, mul(face, .018 * tall)); point = nrm(add([m * .12, 1, 0], mul(face, -.15))); palm = mul(face, -1); curl = .45; } pole = nrm([m * .8, -.7, -.35]); st.hand[s] = 0; }
        } else if (me.script?.kind === 'pasar' && me.script.plant && st.script > 0) {
          // De lado: una mano firme sobre la barda, la otra abre el equilibrio.
          const u = me.script.u, h = toModel(me.script.hands[s]), f = dirModel(me.script.n); const A = me.script.arc; if (s === me.script.plant) { w = st.script * ease(0, A.up + .10, u) * (1 - ease(A.mid + .20, A.mid + .36, u)); at = add(h, [m * .01 * tall, .010 * tall, 0]); point = nrm(add(mul(f, -1), [m * .75, .02, 0])); palm = [0, -1, 0]; curl = .08; pole = nrm([m, .15, -.55]); }
          else { const up = ease(A.up, A.mid, u) * (1 - ease(A.mid + .06, .95, u)); w = st.script * up * .85; at = add(X[id['UpperArm' + s]], mul(nrm(mix([m * .5, -.2, .8], [m * .7, .45, .35], up)), (L[s].upper + L[s].fore) * .82)); point = nrm([m * .7, .5, .4]); palm = [0, -1, 0]; curl = .2; pole = nrm([m * .4, -1, -.3]); }
        } else if (me.script?.hands && st.script > 0) {
          const u = me.script.u, late = me.script.hands2 && u > .55, h = toModel((late ? me.script.hands2 : me.script.hands)[s]), quick = me.script.kind === 'pasar', rail = me.script.hands.rail; w = st.script * (me.script.held || me.script.rev ? 1 : ease(0, .14, u)) * (1 - ease(quick ? .56 : .60, quick ? .78 : .76, u)) * (quick && s === 'R' && me.script.rise < .7 * H * .62 ? .25 : 1); if (me.script.hands2) w = st.script * ease(0, .14, u) * sat(late ? (u - .62) / .14 : (.42 - u) / .1); at = add(h, [0, .012 * tall, 0]); const f = mul(dirModel(me.script.n), late ? -1 : 1); point = nrm(add(mul(f, -1), [m * .25, .05, 0])); palm = rail ? [-m, 0, 0] : [0, -1, 0]; curl = rail ? 1 : u < .3 ? .6 : .1; pole = nrm([m, u < .4 ? -.6 : .3, -.6]);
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
      b.rig.gear = gun?.pose ? gear : null; busy = false;
    }
    /* El arma: guardada, saliendo, en la mano o colgando mientras la otra mano trabaja. Da su sitio en el cuerpo y, si hace falta, adónde va la mano.
     * Al sacarla, la hoja corre por el eje de su funda hasta librarla; solo entonces gira hacia la mano. Guardarla es lo mismo al revés. */
    let now_ = null; const gear = name => { const S = b.sheath, pose = now_; if (!pose) return null; if (name === 'Gear2') return S.strung && me.draw < .5 ? {s: .001} : null; if (name !== 'Weapon' + S.side) return null; const h = id['Hand' + S.side], i = qi(Q[h]); return {p: rot(i, sub(pose.p, X[h])), q: qm(i, pose.q)}; };
    const hold_ = (S, p, d, away, s = S.side) => { const m = L[s].m, sh = X[id['UpperArm' + s]], v = sub(p, sh), point = nrm(add(sub(v, mul(d, dot(v, d))), mul(away, .001))); return {at: p, point, palm: nrm(mul(cross(point, d), m))}; };
    const other = S => S.side === 'L' ? 'R' : 'L', armOf = s => L[s].upper + L[s].fore, turnBy = r => { const a = len(r); return a > 1e-6 ? ax(r, a) : [0, 0, 0, 1]; }, whereIs = n => ({p: X[id[n]], q: Q[id[n]]});
    /* El arma no se mete en el cuerpo ni en el suelo: se busca su punto más hundido y se gira desde la mano (o se corre) hasta librarlo.
     * Lo corregido se guarda y se va soltando poco a poco, para que nunca tiemble. */
    function clear_(S, p, q, pivot, keep, skip, {turnOnly = false, gap = .006, ground = false} = {}) {
      if (!S.vol) return {p, q}; const soft = exp(-dt * 5); keep.t = mul(keep.t, soft); keep.r = mul(keep.r, soft); const g0 = tall * gap, arm = sub(p, pivot);
      for (let i = 0; i < 6; i++) { const k = turnBy(keep.r), piv = add(pivot, keep.t), pp = add(piv, rot(k, arm)), qq = qm(k, q); let worst = null, at = null;
        for (const v of S.probe) { const w = add(pp, rot(qq, v)), r = b.bulk.depth(S.vol, w, whereIs, skip, g0); if (r && (!worst || r.d > worst.d)) { worst = r; at = w; } }
        if (ground) for (const y of [S.up, -S.down]) { const w = add(pp, rot(qq, [0, y, 0])); if (w[1] > .25 * tall) continue; const o = toWorld(w), f = space.floorAt(o[0], o[2], me.pos[1] + .7), d = f && abs(f.y - me.pos[1]) < .7 ? (f.y - o[1]) / scale : 0; if (d > .004 * tall && (!worst || d > worst.d)) { worst = {d, n: [0, 1, 0]}; at = w; } }
        if (!worst || worst.d < tall * .0012) break; const l = sub(at, piv), far = len(l), n = worst.n; if (far > .10 * tall || turnOnly) { const c = cross(l, n), s2 = dot(c, c) / (far * far || 1); keep.r = add(keep.r, mul(c, worst.d / max(far * far, .004 * tall * tall) / max(.25, s2))); const a = len(keep.r); if (a > .9) keep.r = mul(keep.r, .9 / a); if (!turnOnly && s2 < .2) keep.t = add(keep.t, mul(n, worst.d * .6)); } else keep.t = add(keep.t, mul(n, worst.d)); const t = len(keep.t); if (t > .16 * tall) keep.t = mul(keep.t, .16 * tall / t); }
      const k = turnBy(keep.r); return {p: add(add(pivot, keep.t), rot(k, arm)), q: qm(k, q), much: sat((len(keep.r) * .3 + len(keep.t) / tall) / .012), turn: k};
    }
    /* Tampoco se mete en paredes, puertas ni techos: si un extremo topa, el arma gira desde el puño hasta quedar a ras de lo que topó. */
    function apart(S, p, q, pivot, key, planted = 0) {
      const all = st.apart = st.apart || {}, calm = off_ => all[key] = slerp(all[key] || [0, 0, 0, 1], off_, min(1, dt * 18)); let k = [0, 0, 0, 1];
      if (!me.fight && me.mode !== 'script' && !(st.climb > 0 || st.hang > 0)) { const o = toWorld(pivot), gap = .02 * tall;
        for (let i = 0; i < 6; i++) { let worst = null; for (const y of [S.up, -S.down]) { const v = rot(k, sub(add(p, rot(q, [0, y, 0])), pivot)), l = len(v); if (l < .08 * tall) continue; const d = nrm(v), r = space.ray(o, dirWorld(d), (l + gap) * scale); if (!r || r.t < .001) continue; const n = dirModel(r.n), into = -dot(d, n); if (into < .05 || planted > .01 && n[1] > .7) continue; const deep = l + gap - r.t / scale; if (!worst || deep > worst.deep) worst = {d, n, l, deep, h: r.t / scale * into}; }
          if (!worst || worst.deep < .003 * tall) break; const {d, n, l, deep, h} = worst, c = max(-.98, min(.3, -(h - gap) / l)), side = add(sub(d, mul(n, dot(d, n))), mul(abs(n[1]) > .6 || me.low ? [0, 0, d[2] < -.1 ? -1 : 1] : [0, 1, 0], min(1, deep / l * 3))), t = nrm(sub(side, mul(n, dot(side, n)))); k = qm(arc(d, nrm(add(mul(t, sqrt(1 - c * c)), mul(n, c)))), k); } }
      const turn = calm(k); return {p: add(pivot, rot(turn, sub(p, pivot))), q: qm(turn, q), turn, much: 1 - abs(turn[3])};
    }
    /* La postura con el arma en la mano: de la animación sale el vaivén del cuerpo, y las manos van adonde el arma las necesita. */
    function held(S, natural, off) {
      const F = family(S), m = L[S.side].m, o = other(S), sh = X[id['UpperArm' + S.side]], sh2 = X[id['UpperArm' + o]], k_ = v => v * v * (3 - 2 * v); let p = natural.p, q = natural.q, slip = 0, second = null;
      st.carry = toward(st.carry, F && !me.fight && me.draw > .5 ? 1 : 0, dt * 5); st.both = toward(st.both, off > 0 || me.task || me.cast || me.script ? 0 : 1, dt * 6); const k = k_(st.carry), grab = k * k_(st.both);
      st.walk = lerp(st.walk, ease(.12, .8, me.speed), min(1, dt * 6)); st.run = lerp(st.run, ease(2.2, 3.4, me.speed), min(1, dt * 6)); const flat = ease(0, .9, st.flat = toward(st.flat || 0, me.low ? 1 : 0, dt * (me.low ? 11 : 4))); // bajo un techo bajo, lo largo se lleva tendido
      const planted = F?.plant && (me.mode === 'ground' || me.mode === 'door') ? lerp(lerp(F.plant[0], F.plant[1], st.walk), 0, max(st.run, flat)) : 0;
      if (F && k > 0) {
        const A = armOf(S.side), mid = mul(add(sh, sh2), .5), T = slerp([0, 0, 0, 1], Q[id.Chest], .55), pick = n => { let v = mix(mix(F.still[n], F.walk[n], st.walk), F.run[n], F.plant ? max(st.run, flat) : st.run); if (F.low) v = mix(v, F.low[n], flat); return n === 'e' && F.own ? v : [v[0] * m, v[1], v[2]]; }; let hand_ = add(mid, rot(T, mul(pick('at'), A))), d = nrm(rot(T, pick('d'))), e = pick('e');
        // El regatón se queda en su sitio del suelo y da un paso cuando el cuerpo ya lo dejó atrás.
        if (planted > .01) { const lead = .10 * tall * scale + me.speed * .20, f = dirWorld([m * .62 * A, 0, 0]), z = dirWorld([0, 0, 1]), x = me.pos[0] + f[0] * scale + z[0] * lead, y = me.pos[2] + f[2] * scale + z[2] * lead, g = space.floorAt(x, y, me.pos[1] + .5), h = hold('cane', [x, g && abs(g.y - me.pos[1]) < .5 ? g.y : me.pos[1], y], {far: me.speed > .2 ? .30 + me.speed * .12 : .14, time: me.speed > .2 ? min(.32, .30 / max(.6, me.speed)) : .3, lift: .10, n: [0, 1, 0]}), foot = toModel(h.p), up = nrm(sub(hand_, foot)), grow = len(sub(hand_, foot)) - S.down; d = nrm(mix(d, up, planted)); slip = max(-S.down * .75, min(S.up * .55, grow)) * planted; }
        else delete st.hold.cane;
        let at = sub(hand_, mul(d, slip)); const reach2 = F.two ? abs(S.reach2) * (F === HOLD.dos ? -1 : 1) : 0, two = F.two && !S.colors?.shield ? grab * (1 - planted) : 0;
        // Si una mano no alcanza su lugar en el mango, el arma se acerca.
        for (let i = 0; i < 5; i++) { let moved = 0; for (const [c, y, on] of [[sh, slip, 1], [sh2, reach2, two]]) { if (on <= 0) continue; const v = sub(add(at, mul(d, y)), c), l = len(v), R = A * .97; if (l > R) { at = sub(at, mul(v, (l - R) / l * on)); moved = 1; } } if (!moved) break; }
        const g = frame([0, 1, 0], [m, 0, 0], d, e); p = mix(p, at, k); q = slerp(q, g, k); slip *= k; if (two > .01) second = {y: reach2, w: two};
      } else delete st.hold.cane;
      // Agachado con un arma de una mano: baja y al frente, lista, en vez de colgar hacia atrás.
      const ready = !F && !me.fight && me.draw >= 1 ? st.sneak || 0 : 0; if (ready > 0) { const at = add(sh, [m * .055 * tall, -.235 * tall, .085 * tall]), d = nrm([m * .16, -.34, 1]); p = mix(p, at, ready); q = slerp(q, frame([0, 1, 0], [m, 0, 0], d, [0, -1, -.34]), ready); }
      const axis = rot(q, [0, 1, 0]), busy2 = second && second.w > .5, c = clear_(S, p, q, add(p, mul(axis, slip)), st.fix, n => n === 'Forearm' + S.side || n === 'UpperArm' + S.side || busy2 && (n === 'Forearm' + o || n === 'UpperArm' + o) || me.fight && /Forearm|UpperArm/.test(n), {ground: planted < .5});
      // Al golpear, la animación dice por dónde del mango va la otra mano; el IK la deja justo encima.
      if (!second && me.fight && F?.two && !S.colors?.shield) { const n1 = rot(natural.q, [0, 1, 0]), v = sub(X[id['Fingers' + o]], natural.p), y = dot(v, n1), miss = len(sub(v, mul(n1, y))); if (miss < .075 * tall && y > -S.down && y < S.up) second = {y, w: k_(st.both)}; }
      if (second) { st.two.y = st.two.w > .02 ? lerp(st.two.y, second.y, min(1, dt * 12)) : second.y; st.two.w = toward(st.two.w, second.w, dt * 7); } else st.two.w = toward(st.two.w, 0, dt * 7);
      const a = apart(S, c.p, c.q, add(c.p, mul(rot(c.q, [0, 1, 0]), slip)), 'mano', planted); return {p: a.p, q: a.q, slip, w: max(k, ready, c.much || 0, sat(a.much * 400), me.fight && F ? 1 : 0), second: st.two.w > .01 ? {y: st.two.y, w: st.two.w} : null};
    }
    const seconds = (S, h) => { if (!h.second) return null; const o = other(S), d = rot(h.q, [0, 1, 0]), m = L[o].m; return {...hold_(S, add(h.p, mul(d, h.second.y)), d, [m * .3, 0, 1], o), w: h.second.w}; };
    /* El codo también esquiva: se busca, girando alrededor de la línea hombro-muñeca, el lugar más cercano al natural donde el brazo no cruza el arma ni el tronco. */
    const fatAt = (S, y, top) => S.fat ? min(top * tall, S.fat[min(23, max(0, Math.floor((y + S.down) / (S.up + S.down) * 24)))]) : .012 * tall, restAt = S => S.hold > 0 ? S.y + .04 * tall : -min(S.down * .55, .15 / scale); // la palma en el pomo; en un espadón, en la boca de la funda
    const thick = {}; function girthOf(S, n) { if (thick[n] === undefined) { const r = S.vol?.parts.find(v => v.name === n)?.r; thick[n] = r ? r.reduce((a, v) => a + v, 0) / r.length : .03 * tall; } return thick[n]; }
    function elbow(S, s, g, pose) {
      const l = L[s], sh = X[id['UpperArm' + s]], wrist = sub(g.at, mul(g.point, l.palm * (g.deep || .55) * 1.6)), base = nrm(g.pole), axis = nrm(sub(wrist, sh)), d = rot(pose.q, [0, 1, 0]), ru = girthOf(S, 'UpperArm' + s) + .004 * tall, rf = girthOf(S, 'Forearm' + s) + .004 * tall; let best = 0, low = 1e9;
      for (const a of [0, .3, -.3, .6, -.6, .95, -.95, 1.35, -1.35, 1.8, -1.8]) { const [u, f] = reach(sh, wrist, l.upper, l.fore, rot(ax(axis, a), base)), e = add(sh, mul(u, l.upper)); let c = .010 * tall * a * a + .012 * tall * abs(a - st.elbow[s]);
        for (const [o, v, n, r] of [[sh, u, l.upper * .45, ru], [sh, u, l.upper * .75, ru], [e, f, 0, ru], [e, f, l.fore * .3, rf], [e, f, l.fore * .55, rf]]) { const q = add(o, mul(v, n)), w = sub(q, pose.p), y = max(-S.down, min(S.up, dot(w, d))), far = len(sub(w, mul(d, y))); const R = r + fatAt(S, y, .035); if (far < R) c += (R - far) * 6; }
        if (S.vol) for (const q of [e, add(e, mul(f, l.fore * .5))]) { const r = b.bulk.depth(S.vol, q, whereIs, n => /Arm|Fore|Neck|Shin/.test(n), .012 * tall); if (r) c += r.d * 4; }
        if (c < low) { low = c; best = a; } }
      st.elbow[s] += (best - st.elbow[s]) * min(1, dt * 14);
      // Lo que se suaviza es el codo mismo: si el brazo pasa justo por la línea del codo, no da la vuelta de un cuadro a otro.
      return calm_('codo' + s, axis, rot(ax(axis, st.elbow[s]), base));
    }
    // Muñeca y codo no brincan: cambian de postura con calma aunque la mano vaya clavada al mango.
    const ease_ = (s, g) => { const w = st.wrist[s], k = min(1, dt * 16); if (!w || st.t - w.t > .1) st.wrist[s] = {t: st.t, point: g.point, palm: g.palm, pole: nrm(g.pole)}; else { w.t = st.t; for (const n of ['point', 'palm', 'pole']) w[n] = nrm(rot(slerp([0, 0, 0, 1], arc(w[n], nrm(g[n])), k), w[n])); w.palm = nrm(sub(w.palm, mul(w.point, dot(w.palm, w.point)))); } return {...g, ...st.wrist[s]}; };
    // Al pasar una barda, lo que cuelga de la cadera se va hacia atrás con el vuelo, en vez de arrastrar por la piedra.
    const trail = (S, G) => { if (!st.trail || S.style === 'correa') return null; const down = S.d[1] < 0 ? S.d : mul(S.d, -1), now1 = rot(G, down), a = arc(now1, nrm([now1[0] * .3, lerp(.16, .42, st.vault), -1])); return slerp([0, 0, 0, 1], a, ease(0, 1, st.trail)); };
    // Guardada: la funda cede un poco si la pierna o la cabeza la empujan, y la mano del otro lado descansa en el puño.
    function stowed(S, rest, off) {
      const G = Q[id[S.bone]], T = add(X[id[S.bone]], rot(G, add(S.p, mul(S.d, S.y)))), t0 = trail(S, G); if (t0) { rest = {p: add(T, rot(t0, sub(rest.p, T))), q: qm(t0, rest.q)}; } const c = clear_(S, rest.p, rest.q, T, st.nest, n => /Arm|Fore/.test(n) || st.trail > .2 && /Thigh|Shin|Hips/.test(n), {turnOnly: true, gap: .002}), a = apart(S, c.p, c.q, T, 'funda'), R = qm(qi(G), qm(qm(qm(a.turn, c.turn || [0, 0, 0, 1]), t0 || [0, 0, 0, 1]), G)); return {p: a.p, q: a.q, R};
    }
    function weapon(off) {
      const S = b.sheath, u = me.draw; now_ = null; if (!S || !me.armed) return null; const m = L[S.side].m, hand = id['Hand' + S.side], W = slot['Weapon' + S.side], bone = id[S.bone], G = Q[bone];
      const busyWay = u >= 1 && (off > 0 || me.mode === 'script' || st.trail > .3); if (me.script?.arc) st.high = st.low < .05 ? 1 : toward(st.high || 0, 1, dt * 6); else if (st.low <= 0) st.high = 0; st.low = toward(st.low, busyWay ? 1 : 0, dt * 7);
      const natural = {p: add(X[hand], rot(Q[hand], home[W])), q: qm(Q[hand], q(W))}, o = other(S), axisOf = q => rot(q, [0, 1, 0]);
      if (u >= 1) {
        const t0 = trail(S, G); if (t0 && S.style === 'vaina') { b.scabbard?.slide(0, qm(qi(G), qm(t0, G))); st.loose = 1; } else if (st.loose) { b.scabbard?.slide(0, null); st.loose = 0; }
        const h = held(S, natural, off), d1 = axisOf(h.q); if (st.low <= 0) { if (h.w <= 0) return null; now_ = {p: h.p, q: h.q}; return {pose: now_, w: h.w, ...hold_(S, add(h.p, mul(d1, h.slip)), d1, [m, 0, 0]), pole: nrm([m * .8, -.75, -.5]), off: seconds(S, h)}; }
        // colgando junto a la pierna, con la punta abajo y atrás
        let d = nrm([m * .34, -.72, -.62]), p = add(X[id.Hips], [m * .185 * tall, .03 * tall, -.02 * tall]), g = frame([0, 1, 0], [1, 0, 0], d, [0, -.6, .8]);
        // Pasando una barda va en alto, con la punta arriba (el asta, tendida hacia delante), para que no toque la piedra ni las piernas.
        if (st.high > 0) { const up = nrm(S.down > .35 * tall ? [m * .22, .20, .95] : [m * .42, .88, -.22]), v = ease(0, 1, st.high); p = mix(p, add(X[id['UpperArm' + S.side]], [m * .13 * tall, -.06 * tall, .17 * tall]), v); g = slerp(g, frame([0, 1, 0], [1, 0, 0], up, S.down > .35 * tall ? [0, .97, -.2] : [0, .22, .97]), v); d = rot(g, [0, 1, 0]); }
        const k = st.low * st.low * (3 - 2 * st.low); now_ = {p: mix(h.p, p, k), q: slerp(h.q, g, k)}; const d2 = axisOf(now_.q); return {pose: now_, w: max(k, h.w), ...hold_(S, add(now_.p, mul(d2, h.slip * (1 - k))), d2, [m, 0, 0]), pole: nrm([m * .8, -.4, -.9])};
      }
      st.low = 0; const rest = {p: add(X[bone], rot(G, S.p)), q: qm(G, S.q)}; if (S.chain) hang(S, rest);
      const free = S.cross && !S.colors?.shield;
      if (u <= 0) { st.carry = 0; st.both = toward(st.both, off > 0 || me.task || me.cast || me.script || me.mode === 'air' ? 0 : 1, dt * 5); const c = stowed(S, rest, off); rest.p = c.p; rest.q = c.q; b.scabbard?.slide(0, S.style === 'correa' ? null : c.R); now_ = rest; const e = st.both * st.both * (3 - 2 * st.both); let on = null; if (free && e > 0) { const d = axisOf(rest.q); on = {...hold_(S, add(rest.p, mul(d, restAt(S))), d, [-m * .3, .5, -.3], o), w: e}; } else if (off <= 0 && me.mode !== 'script') beside(S, rest); return {pose: rest, w: 0, off: on}; }
      if (len(st.nest.r) > 1e-4) { st.nest.r = mul(st.nest.r, exp(-dt * 8)); const T = add(X[bone], rot(G, add(S.p, mul(S.d, S.y)))), k = turnBy(st.nest.r); rest.p = add(T, rot(k, sub(rest.p, T))); rest.q = qm(k, rest.q); }
      const hold1 = held(S, natural, off), aim = {p: hold1.p, q: hold1.q};
      // Para que la hoja larga libre, la otra mano ladea la funda hacia afuera y la espada sale cruzando el pecho, que es donde el brazo da más de sí.
      let along = rot(G, S.d); const tilt = S.cross ? ease(.10, .40, u) * (1 - ease(.80, 1, u)) : 0, R = tilt > 0 ? slerp([0, 0, 0, 1], arc(S.d, nrm([-m * .66, -.56, -.46])), tilt) : null; if (R) { const T = add(S.p, mul(S.d, S.y)); rest.p = add(X[bone], rot(G, add(T, rot(R, sub(S.p, T))))); rest.q = qm(G, qm(R, S.q)); along = rot(G, rot(R, S.d)); }
      const slideU = ease(.26, .74, u), clear = ease(S.style === 'vaina' ? .74 : .5, 1, u), reachArm = (L[S.side].upper + L[S.side].fore) * .985, sh = X[id['UpperArm' + S.side]]; let p = rest.p, pull = 0;
      if (S.style === 'vaina') { const e = (S.long - S.slit) * slideU + S.slit * clear * .55; p = sub(p, mul(along, e)); const v = sub(add(p, mul(along, S.hold)), sh), over = len(v); if (over > reachArm && S.cross) { const a = dot(v, along), c = dot(v, v) - reachArm * reachArm, k = -a - sqrt(max(0, a * a - c)); pull = min(.115 * tall, max(0, k)) * (1 - clear); p = add(p, mul(along, max(0, k))); } b.scabbard?.slide(pull, R); st.left = S.cross && clear <= 0 ? dot(sub(add(rest.p, mul(along, S.y + pull)), add(p, mul(along, S.y))), along) : st.left; }
      else if (S.style === 'anilla') p = add(p, mul(add(mul(rot(G, [0, 1, 0]), .085 * tall), mul(rot(G, [m * .7, 0, -.7]), .07 * tall)), slideU));
      else p = add(p, rot(G, [m * .03 * tall * slideU, .05 * tall * slideU, -.075 * tall * slideU]));
      // De la funda a la mano da un arco por fuera del cuerpo, nunca a través de él.
      const arcUp = sin(clear * PI), bump = S.style === 'correa' ? [m * .24, .10, -.02] : S.style === 'anilla' ? [m * .22, .03, .02] : S.cross ? [0, .05, .14] : [m * .06, .03, .08]; p = add(mix(p, aim.p, clear), mul(rot(Q[id.Hips], bump), arcUp * tall));
      let turned = slerp(rest.q, aim.q, clear); if (S.style === 'correa' || S.cross) { const mid = S.cross ? frame([0, 1, 0], [1, 0, 0], nrm([-m * .62, -.42, .70]), [0, .85, .5]) : frame([0, 1, 0], [1, 0, 0], nrm([m * .85, S.d[1] > 0 ? .5 : -.35, -.35]), [0, 0, 1]); turned = clear < .5 ? slerp(rest.q, mid, ease(0, 1, clear * 2)) : slerp(mid, aim.q, ease(0, 1, clear * 2 - 1)); }
      // El arma nunca queda más lejos que la mano que la trae.
      const d = rot(turned, [0, 1, 0]), slip = mul(d, lerp(S.hold, hold1.slip, ease(.55, 1, u))), far = sub(add(p, slip), sh), much = len(far) - reachArm; if (much > 0 && u > .24 && clear > 0) p = sub(p, mul(nrm(far), much)); now_ = {p, q: turned}; const grip = add(p, slip), path = u > .8, w = ease(0, .24, u) * lerp(1, hold1.w, ease(.86, 1, u)), out = {pose: now_, path, w, ...hold_(S, grip, d, [m, 0, 0]), pole: S.style === 'correa' && u < .7 ? nrm([m, .5, -.2]) : nrm([m * .75, -.8, -.45])};
      // La otra mano sujeta la boca de la funda y la jala hacia atrás.
      const two = seconds(S, {...hold1, p: now_.p, q: now_.q}), late = ease(.74, 1, u); if (two) { two.w *= late; out.off = two; }
      if (free) { const mouth = add(add(rest.p, mul(along, S.y + .05 * tall + pull)), rot(G, [0, .012 * tall, 0])), out2 = rot(G, [-m, 0, 0]), point = nrm(add(rot(G, [0, .1, 1]), mul(along, -.0))); const grab = {at: add(mouth, mul(out2, .02 * tall)), point: nrm(sub(point, mul(along, dot(point, along)))), palm: mul(out2, -1), w: 1 - ease(.72, .92, u)}, from = ease(.02, .22, u), g0 = hold_(S, add(rest.p, rot(rest.q, [0, restAt(S), 0])), rot(rest.q, [0, 1, 0]), [-m * .3, .5, -.3], o); const h = {at: mix(g0.at, grab.at, from), point: nrm(mix(g0.point, grab.point, from)), palm: nrm(mix(g0.palm, grab.palm, from)), w: grab.w}; out.off = two ? {at: mix(h.at, two.at, late), point: nrm(mix(h.point, two.point, late)), palm: nrm(mix(h.palm, two.palm, late)), w: max(h.w, two.w)} : h; }
      return out;
    }
    // El arma guardada abre un poco los brazos, para que no la crucen al caminar.
    function beside(S, rest) {
      for (const s of S.bone === 'Hips' ? [S.side] : ['L', 'R']) { const m = L[s].m, U = id['UpperArm' + s], a = X[id['Forearm' + s]], c = X[id['Fingers' + s]], d = rot(rest.q, [0, 1, 0]), r = girthOf(S, 'Forearm' + s) + .006 * tall; let near = 9; for (let i = 0; i <= 5; i++) { const v = mix(a, c, i * .2), y = max(-S.down, min(S.up, dot(sub(v, rest.p), d))); near = min(near, len(sub(v, add(rest.p, mul(d, y)))) - fatAt(S, y, .05)); }
        const need = sat((r - near) / r) * r / (L[s].upper * .8); st.wide[s] += (need - st.wide[s]) * min(1, dt * (need > st.wide[s] ? 11 : 1.2)); const k = st.wide[s]; if (k > .002 && !me.cast && !me.task) { Q[U] = qm(ax([0, 0, 1], m * k), Q[U]); put(U, qm(qi(Q[parent[U]]), Q[U])); chain(['Forearm' + s, 'Hand' + s, 'Fingers' + s, 'Thumb' + s]); } }
    }
    // Cadenas y látigos guardados: cuelgan, o se pliegan en vueltas cortas.
    function hang(S, rest) { let g = rest.q; for (let i = 1; i < 5; i++) { const k = slot['Gear' + i]; if (k === undefined) return; const goal = frame([0, 1, 0], [1, 0, 0], S.chain === 1 || i % 2 ? [0, -1, 0] : nrm([0, 1, .12]), [0, 0, 1]); put(k, qm(qi(g), goal)); g = goal; } }

    /* Se llama antes de avanzar la animación. who: el andador; at: dónde se dibuja; yaw: hacia dónde mira. */
    const castSide = () => b.armed && (b.sheath?.side || b.side) === 'L' ? 'R' : 'L';
    function set(walker, at, yaw, step) { me = walker; P = at; dt = step; cy = cos(yaw); sy = sin(yaw); let d = yaw - st.yaw; d = ((d % (2 * PI)) + 3 * PI) % (2 * PI) - PI; st.yaw = yaw; st.spin += ((step ? d / step : 0) - st.spin) * min(1, step * 8); st.lean += (max(-.2, min(.2, -st.spin * me.speed * .012)) - st.lean) * min(1, step * 6); if (me.mode === 'ground' || me.mode === 'air') for (const k of ['fL', 'fR']) delete st.hold[k]; }
    b.rig.pose = pose; return {set, state: st, where: n => toWorld(X[id[n]] || [0, 0, 0]), detach() { b.rig.pose = b.rig.gear = null; }};
  }
  return {create, frame, reach, qm, rot};
});
