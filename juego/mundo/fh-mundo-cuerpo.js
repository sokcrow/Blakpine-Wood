/* Lumen · mundo sin cuadrícula — el cuerpo reacciona a lo que toca (IK).
 * Toma la animación del Motor de personajes y la acomoda: pies al suelo y a la pendiente, manos a la pared, al borde y a los salientes,
 * rodillas al agacharse, brazos al saltar. No decide a dónde se va: eso es fh-mundo-paso. Trabaja en las medidas del propio cuerpo. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(...(typeof module === 'object' && module.exports ? [require('./fh-mundo-oficios.js'), require('./fh-mundo-gesto.js'), require('./fh-mundo-vestir.js')] : [root.FHMundoOficios, root.FHMundoGesto, root.FHMundoVestir])));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoCuerpo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (O, Gesto, Vestir) {
  'use strict';
  const {sin, cos, hypot, min, max, abs, sqrt, atan2, exp, PI} = Math, lerp = (a, b, k) => a + (b - a) * k;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  // Reúne las palmas, inclina cabeza y torso y vuelve a abrir los brazos.
  function oracion(t, bendice) {
    const u = (t % 8) / 8;
    const junta = ease(.03,.24,u) * (1-ease(.74,.98,u));
    const inclina = ease(.25,.43,u) * (1-ease(.57,.73,u));
    return {junta, inclina, abre: (bendice ? .21 : .075)*(1-junta), altura: .66 + .09*junta - .04*inclina};
  }
  const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], qi = q => [-q[0], -q[1], -q[2], q[3]], rot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); }, ax = (a, t) => { const n = nrm(a), s = sin(t / 2); return [n[0] * s, n[1] * s, n[2] * s, cos(t / 2)]; };
  const euler = (x, y, z) => qm(qm(ax([1, 0, 0], x), ax([0, 1, 0], y)), ax([0, 0, 1], z));
  const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const k = 1 - t, h = d < 0 ? -t : t, x = a[0] * k + b[0] * h, y = a[1] * k + b[1] * h, z = a[2] * k + b[2] * h, w = a[3] * k + b[3] * h, l = sqrt(x * x + y * y + z * z + w * w) || 1; return [x / l, y / l, z / l, w / l]; };
  const arc = (a, b) => { const c = cross(a, b), w = 1 + dot(a, b), l = sqrt(dot(c, c) + w * w); return l < 1e-6 ? [0, 0, 1, 0] : [c[0] / l, c[1] / l, c[2] / l, w / l]; };
  const frame = (d0, n0, d1, n1) => { const q = arc(d0, d1), n = rot(q, nrm(sub(n0, mul(d0, dot(d0, n0))))), m = nrm(sub(n1, mul(d1, dot(d1, n1)))); return qm(ax(d1, atan2(dot(cross(n, m), d1), dot(n, m))), q); };
  // Dos huesos de s a t: hacia dónde apunta cada uno y su bisagra. pole: el lado de la rodilla o el codo.
  const reach = (s, t, a, b, pole) => { const v = sub(t, s), d = nrm(v), l = min(max(len(v), sqrt(a * a + b * b - 1.72 * a * b)), (a + b) * .998), p = nrm(sub(pole, mul(d, dot(d, pole)))), c = (a * a + l * l - b * b) / (2 * a * l), e = add(mul(d, c * a), mul(p, sqrt(max(0, 1 - c * c)) * a)); return [nrm(e), nrm(sub(mul(d, l), e)), cross(d, mul(p, -1))]; };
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
  const TURNS = 1.52, NEAR = [0, .1, -.1, .25, -.25, .5, -.5, .9, -.9], ROUND = Array.from({length: 16}, (_, i) => (i - 7) / 8 * PI);
  const clampy = v => max(-.7, min(.7, v)), family = S => { const k = S.kind, alone = S.colors?.shield; return k === 'dos' ? HOLD.dos : k === 'asta' || k === 'corte' ? alone ? HOLD.pica : HOLD.asta : k === 'baston' || k === 'baculo' ? HOLD.vara : k === 'ballesta' ? HOLD.ballesta : null; };

  /* En un brazo de verdad la mano da media vuelta porque el radio cruza sobre el cúbito: cerca del codo casi no gira nada y cerca de la muñeca gira todo.
   * El esqueleto trae un solo hueso de antebrazo, así que aquí se le suman tres por brazo que solo giran (un tercio, dos tercios y todo), y cada punto de la piel
   * y de la manga sigue a los dos que tiene más cerca. Con eso la muñeca y el codo no se estrangulan. El brazo que lleva escudo cosido se queda entero. */
  const PARTES = 3, pieles = new WeakMap();
  function torsion(b) {
    if (b.giro !== undefined) return b.giro; b.giro = null; const M = b.meshes?.[0], sk = M?.skeleton, slot = b.rig.slot; if (!sk?.boneInverses || !M.geometry?.attributes?.skinIndex?.array || slot.ForearmL === undefined || slot.HandL === undefined) return null;
    const n = sk.bones.length, J = []; b.rig.home.forEach((h, i) => { const p = b.rig.parent[i]; J[i] = p < 0 ? [...h] : add(J[p], h); });
    const arms = ['L', 'R'].map((s, k) => { const a = J[slot['Forearm' + s]], d = sub(J[slot['Hand' + s]], a); return {s, a, d, l2: dot(d, d), bone: slot['Forearm' + s], first: n + k * PARTES, axis: nrm(d), on: true}; }), tall = b.height / b.rig.scale;
    const spot = (P, i, A) => { const v = sub([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], A.a), t = dot(v, A.d) / A.l2; return [t, len(sub(v, mul(A.d, sat(t))))]; };
    { const P = M.geometry.attributes.position.array, B = M.geometry.attributes.skinIndex.array, W = M.geometry.attributes.skinWeight.array; for (const A of arms) for (let i = 0; i < B.length / 4 && A.on; i++) for (let k = 0; k < 4; k++) if (B[i * 4 + k] === A.bone && W[i * 4 + k] > 200 && spot(P, i, A)[1] > .15 * tall) { A.on = false; break; } }
    if (!arms.some(A => A.on)) return null;
    function remap(G) {
      const B0 = G.skinIndex, W0 = G.skinWeight; if (!B0?.array || B0.array === undefined || n + 2 * PARTES > 255) return; const key = arms.map(A => A.on ? 1 : 0).join(''), old = pieles.get(B0.array); let made = old?.[key];
      if (!made) { const B = B0.array.slice(), W = W0.array.slice(), P = G.position.array; for (let i = 0; i < B.length / 4; i++) for (const A of arms) { if (!A.on) continue; for (let k = 0; k < 4; k++) { const at = i * 4 + k, w = W[at]; if (B[at] !== A.bone || !w) continue; const x = sat((spot(P, i, A)[0] - .04) / .88) * PARTES, c = Math.floor(x), f = x - c, one = c ? A.first + c - 1 : A.bone, two = A.first + min(PARTES - 1, c); if (x <= 0) break; let free = -1; for (let q = 3; q >= 0; q--) if (!W[i * 4 + q]) free = i * 4 + q; /* el primer hueco: la Vista sencilla deja de leer en el primer peso vacío, así que nunca debe quedar uno en medio */ const w2 = Math.round(w * f); if (c >= PARTES || free < 0 || one === two || !w2 || w2 === w) { B[at] = f > .5 || c >= PARTES ? two : one; break; } B[at] = one; W[at] = w - w2; B[free] = two; W[free] = w2; break; } } made = {B, W}; pieles.set(B0.array, {...old, [key]: made}); pieles.set(B, {[key]: made}); }
      G.skinIndex = new B0.constructor(made.B, 4, B0.normalized); G.skinWeight = new W0.constructor(made.W, 4, W0.normalized);
    }
    const Bone = sk.bones[0].constructor, bones = [...sk.bones], inverses = sk.boneInverses.map(m => m.clone()); for (const A of arms) { A.parts = []; for (let k = 0; k < PARTES; k++) { const o = new Bone(); o.name = 'Giro' + A.s + (k + 1); o.matrixAutoUpdate = false; o.updateMatrix(); sk.bones[A.bone].add(o); bones.push(o); inverses.push(sk.boneInverses[A.bone].clone()); A.parts.push(o); } }
    const next = new sk.constructor(bones, inverses), seen = new Set(), dress = g => { const G = g?.attributes; if (!G?.skinIndex || seen.has(g)) return; seen.add(g); const box = {position: G.position, skinIndex: G.skinIndex, skinWeight: G.skinWeight}; remap(box); g.setAttribute('skinIndex', box.skinIndex); g.setAttribute('skinWeight', box.skinWeight); };
    (b.frame || b.group).traverse(o => { if (o.isSkinnedMesh && o.skeleton === sk) { dress(o.geometry); o.bind(next, o.bindMatrix); } }); for (const g of b.far?.geos || []) dress(g); sk.dispose?.();
    return b.giro = {remap, has: s => arms[s === 'L' ? 0 : 1].on, base: i => i < n ? i : arms[i - n < PARTES ? 0 : 1].bone, turn(s, v) { const A = arms[s === 'L' ? 0 : 1]; if (!A.on) return; for (let k = 0; k < PARTES; k++) { const q = ax(A.axis, v * (k + 1) / PARTES), o = A.parts[k]; o.quaternion.set(q[0], q[1], q[2], q[3]); o.updateMatrix(); } }};
  }
  function create(b, space, {height = 1.75, seed = 'alguien'} = {}) {
    const {slot, now, hip, home, parent, scale} = b.rig, J = home.map(() => [0, 0, 0]); home.forEach((h, i) => { J[i] = parent[i] < 0 ? [...h] : add(J[parent[i]], h); });
    const id = Object.fromEntries(BODY.map(n => [n, slot[n]])), order = BODY.map(n => slot[n]).sort((x, y) => x - y), Q = [], X = [], q = i => [now[i * 4], now[i * 4 + 1], now[i * 4 + 2], now[i * 4 + 3]], put = (i, v) => { now[i * 4] = v[0]; now[i * 4 + 1] = v[1]; now[i * 4 + 2] = v[2]; now[i * 4 + 3] = v[3]; }, j = n => J[id[n]], span = (n, m) => len(sub(j(m), j(n)));
    const L = {}; for (const s of ['L', 'R']) { const T = 'Thigh' + s, S = 'Shin' + s, F = 'Foot' + s, U = 'UpperArm' + s, A = 'Forearm' + s, H = 'Hand' + s, d = nrm(sub(j(S), j(T))), e = nrm(sub(j(F), j(S))), u = nrm(sub(j(A), j(U))), f = nrm(sub(j(H), j(A))); L[s] = {m: s === 'L' ? 1 : -1, d, e, u, f, dn: nrm(cross(d, [0, 0, -1])), en: nrm(cross(e, [0, 0, -1])), un: nrm(cross(u, [0, 0, 1])), fn: nrm(cross(f, [0, 0, 1])), thigh: span(T, S), shin: span(S, F), upper: span(U, A), fore: span(A, H), palm: span(H, 'Fingers' + s), point: nrm(sub(j('Fingers' + s), j(H))), ankle: j(F)[1]}; }
    const tall = height / scale, hipY = J[id.Hips][1], headY = J[id.Head][1];
    const st = {yaw: 0, spin: 0, foot: {L: {y: 0, n: [0, 1, 0]}, R: {y: 0, n: [0, 1, 0]}}, drop: 0, air: 0, climb: 0, hang: 0, script: 0, door: 0, look: [0, 0], lean: 0, pitch: 0, hold: {}, hand: {L: 0, R: 0}, swing: 0, low: 0, carry: 0, both: 1, walk: 0, run: 0, fix: {t: [0, 0, 0], r: [0, 0, 0]}, nest: {t: [0, 0, 0], r: [0, 0, 0]}, wide: {L: 0, R: 0}, elbow: {L: 0, R: 0}, two: {y: 0, w: 0}, wrist: {}, bend: {}, grip: {}, roll: {}, palm: {}, step: {}, lap: {}, reach: {}, sway: 0, t: 0, arms: 0};
    // Del suelo a la palma con los brazos arriba y casi estirados: a esa altura se cuelga cada quien.
    const gesto = st.gesto = Gesto?.player(seed) || null, offset = [...String(seed)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) * .11;
    const armspan = L.L.upper + L.L.fore, grasp = (J[id.UpperArmL][1] + sqrt(max(.01, armspan * armspan - (.24 / scale) ** 2)) * .95) * scale;
    let me = null, dt = 0, busy = false, P = [0, 0, 0], cy = 1, sy = 0;
    const toModel = w => { const x = w[0] - P[0], y = w[1] - P[1], z = w[2] - P[2]; return [(x * cy - z * sy) / scale, y / scale, (x * sy + z * cy) / scale]; }, dirModel = d => [d[0] * cy - d[2] * sy, d[1], d[0] * sy + d[2] * cy], toWorld = m => { const x = m[0] * scale, z = m[2] * scale; return [P[0] + x * cy + z * sy, P[1] + m[1] * scale, P[2] - x * sy + z * cy]; }, dirWorld = d => [d[0] * cy + d[2] * sy, d[1], d[2] * cy - d[0] * sy];
    function trace(from = 0) { for (const i of order) { const p = parent[i]; if (p < 0) { Q[i] = q(i); X[i] = [hip[0], hip[1], hip[2]]; } else { Q[i] = qm(Q[p], q(i)); X[i] = add(X[p], rot(Q[p], home[i])); } } }
    const glob = (n, v) => { const i = id[n]; Q[i] = v; put(i, qm(qi(Q[parent[i]]), v)); }, chain = names => { for (const n of names) { const i = id[n], p = parent[i]; if (p < 0) { Q[i] = q(i); X[i] = [hip[0], hip[1], hip[2]]; } else { Q[i] = qm(Q[p], q(i)); X[i] = add(X[p], rot(Q[p], home[i])); } } };
    const bend = (n, x, y, z) => put(id[n], qm(q(id[n]), euler(x, y, z)));

    /* Un punto de apoyo: se queda fijo hasta que el cuerpo se aleja, y entonces da un paso al siguiente. */
    function hold(key, want, {far = .3, time = .26, lift = .09, free = true, n = null} = {}) {
      let h = st.hold[key]; if (!h || len(sub(h.p, want)) > max(1.4, height)) h = st.hold[key] = {p: [...want], a: [...want], b: [...want], u: 1, n: n || [0, 0, 1]}; if (n) h.n = n;
      if (h.u >= 1 && free && len(sub(h.p, want)) > far) { h.a = [...h.p]; h.b = [...want]; h.u = 0; } if (h.u < 1) { h.u = min(1, h.u + dt / time); if (h.u < .7) h.b = mix(h.b, want, .2); const k = ease(0, 1, h.u), up = sin(h.u * PI) * lift; h.p = add(mix(h.a, h.b, k), mul(h.n, up)); } return h;
    }
    /* Escalar una pared: cada mano y cada pie se queda en su agarre mientras el cuerpo pasa junto a él, y cambia cuando le toca en el ciclo.
     * Subiendo guía la mano y la sigue el pie contrario; bajando, primero baja el pie y luego la mano; de lado abre el lado al que se va. */
    const TURN = {up: {hL: 0, fR: .17, hR: .5, fL: .67}, down: {fR: 0, hL: .17, fL: .5, hR: .67}, left: {hL: 0, fL: .17, hR: .5, fR: .67}, right: {hR: 0, fR: .17, hL: .5, fL: .67}}, SWING = .31;
    const near1 = (b, c) => cos(2 * PI * (b - c));
    function rhythm() {
      const v = me.move || [0, 0], n = hypot(...v), b = me.beat || 0, R = st.pace = st.pace || {was: b, go: 0, dir: [0, 1], turn: 'up', d: 0, down: 0}; R.d = max(0, min(.2, b - R.was)); R.prev = R.was; R.was = b; R.on = n > .02;
      if (R.on) { R.dir = [v[0] / n, v[1] / n]; R.turn = abs(v[1]) >= abs(v[0]) ? v[1] > 0 ? 'up' : 'down' : v[0] > 0 ? 'left' : 'right'; } R.go = toward(R.go, R.on ? 1 : 0, dt * 4); R.down = toward(R.down, R.on && R.turn === 'down' ? 1 : 0, dt * 4); R.b = b; return R;
    }
    // want(jx, jy): el agarre que se busca, con un poco de azar porque ninguna pared es pareja.
    function grab(key, want, pal, lift, n) {
      const R = st.pace; let h = st.hold[key]; const w0 = want(h?.j || [0, 0]); if (!w0) return null; if (!h || len(sub(h.p, w0)) > 1.3 * H_) h = st.hold[key] = {p: [...w0], a: [...w0], b: [...w0], u: 1, n, j: [0, 0], c: 0}; h.n = n; h.j = h.j || [0, 0];
      const at = TURN[R.turn][key], due = R.d > 0 && Math.floor(R.b - at) > Math.floor(R.prev - at), late = len(sub(h.p, w0)) > .27 * H_ && !((st.hold[pal]?.u ?? 1) < 1);
      if (h.u >= 1 && (due || late)) { h.u = 0; h.a = [...h.p]; h.c = (h.c || 0) + 1; const r = k => { const x = sin((h.c * 12.99 + k * 78.2 + key.charCodeAt(1)) * 43.7) * 43758.5; return x - Math.floor(x) - .5; }; h.j = [r(1), r(2)]; }
      if (h.u < 1) { h.u = min(1, h.u + max(R.d / SWING, dt / (R.on ? .7 : .3))); const w = want(h.j) || w0; h.b = h.u <= .06 || due || late ? w : h.u < .9 ? mix(h.b, w, .2) : h.b; const k = ease(0, 1, h.u), up = sin(h.u * PI) * lift; h.p = add(mix(h.a, h.b, k), mul(n, up)); } return h;
    }
    // Quien escala más rápido también cambia de apoyo más rápido: la mano no se queda atrás.
    const quick = t => min(t, .13 / max(.3, me.speed)), stride = () => height < 1.3 ? 1 : 2;
    const step_down = () => me.mode === 'ladder' && me.move?.[1] < -.05 && !me.slide;
    let H_ = 1.7; const moving = (...k) => k.some(x => st.hold[x] && st.hold[x].u < 1);

    /* La cadera también tiene tope. El pie no se encima en ella: si queda muy cerca, sale al frente. Y la rodilla siempre dobla hacia delante
     * de la pelvis, abierta hasta 65 grados y cerrada hasta 40, sin dar la vuelta de un cuadro al otro. */
    function knee(s, hipAt, goal, pole) {
      const l = L[s], G = Q[id.Hips]; let v = sub(goal, hipAt); const room = .46 * (l.thigh + l.shin) - len(v); if (room > 0) { v = add(v, [0, 0, room * 1.25]); goal = add(hipAt, v); }
      const d = nrm(v), e = rot(qi(G), d), t = atan2(e[2], max(-e[1], -.2)), flat = v => sub(v, mul(d, dot(v, d))), ref = nrm(flat(rot(G, [0, sin(t), cos(t)]))), p = flat(pole), a = len(p) > 1e-4 ? atan2(dot(cross(ref, p), d), dot(ref, p)) * -l.m : 0;
      return [goal, calm_('pierna' + s, d, rot(ax(d, -l.m * max(-.7, min(1.15, a))), ref))];
    }
    // El tobillo tiene tope: el pie gira poco sobre la espinilla, sube hasta 35 grados y se estira hasta 65.
    function ankle(shin, l, foot) {
      const r = qm(qi(shin), foot), t0 = 2 * atan2(dot(r, l.e), r[3]), t = ((t0 + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI, v = max(-.5, min(.5, t)), swing = qm(r, ax(l.e, -t)), w = swing[3] < 0 ? mul(swing, -1) : swing, n = hypot(w[0], w[1], w[2]), a = 2 * atan2(n, abs(swing[3])), x = n > 1e-5 ? w[0] / n : 0, top = lerp(.62, 1.13, sat(.5 + .5 * x));
      return t === v && a <= top ? foot : qm(shin, qm(n > 1e-5 ? ax(w, min(a, top)) : [0, 0, 0, 1], ax(l.e, v)));
    }
    function leg(s, at, {toe = null, k = 1, pole = [0, 0, 1], w = 1} = {}) {
      const l = L[s], T = id['Thigh' + s], S = id['Shin' + s], F = id['Foot' + s], keep = [q(T), q(S), q(F)]; let goal = w < 1 ? mix(X[F], at, w) : at; X[T] = add(X[id.Hips], rot(Q[id.Hips], home[T]));
      if (/^(climb|hang|ladder)$/.test(me.mode)) { const W = st.step[s], v = sub(goal, X[T]); if (W && st.t - W.t < .12) { const d = sub(v, W.v), n = len(d), top = 3 * tall * dt; if (n > top) goal = add(X[T], add(W.v, mul(d, top / n))); } } st.step[s] = {t: st.t, v: sub(goal, X[T])}; // al escalar, el pie tampoco brinca
      const foot = Q[F], [goal2, side] = me.mode === 'mounted' ? [goal, pole] : knee(s, X[T], goal, pole), [u, f, n] = reach(X[T], goal2, l.thigh, l.shin, side);
      glob('Thigh' + s, frame(l.d, l.dn, u, n)); X[S] = add(X[T], rot(Q[T], home[S])); glob('Shin' + s, frame(l.e, l.en, f, n)); X[F] = add(X[S], rot(Q[S], home[F])); glob('Foot' + s, ankle(Q[S], l, toe ? slerp(foot, toe, k) : foot)); chain(['Toes' + s]);
    }
    const calm_ = (key, axis, v) => { const flat = v => sub(v, mul(axis, dot(v, axis))), want = nrm(flat(v)), w = st.bend[key]; let out = want; if (w && st.t - w.t < .1) { const was = nrm(flat(rot(arc(w.a, axis), w.p))), a = atan2(dot(cross(was, want), axis), dot(was, want)), top = dt * 7; out = nrm(rot(ax(axis, max(-top, min(top, a * min(1, dt * 18)))), was)); } st.bend[key] = {t: st.t, p: out, a: axis}; return out; }; // el giro anterior viaja con el hueso, así el codo no se voltea al apuntar hacia su guía
    // point: hacia dónde van los dedos; palm: hacia dónde mira la palma; curl: cuánto se cierra la mano.
    // Los clips articulados dejan Fingers neutro. Cerrar cada falange una sola vez.
    const digits = ['Index', 'Middle', 'Ring', 'Pinky'];
    const hands = {};
    for (const side of ['L', 'R']) {
      const m = L[side].m, d = L[side].point, z = [0, 0, 1], inward = [m*d[1], -m*d[0], 0];
      if (![...digits, ...digits.map(n => n + 'Tip'), 'ThumbTip'].every(n => slot[n + side] != null)) continue;
      const local = (a, b, c) => nrm(add(add(mul(d, a), mul(z, b)), mul(inward, c)));
      const base = local(.70, .62, .20);
      const thumb = (a, b) => {
        const root = arc(base, local(...a));
        return [root, qm(qi(root), arc(base, local(...b)))];
      };
      const open = thumb([.52,.84,.14], [.62,.76,.10]), grip = thumb([.50,.42,.80], [.52,-.30,.70]);
      const joints = digits.flatMap((name, i) => [
        [slot[name + side], ax(inward, m * .16 * (1.5-i)), ax(z, -m * (1.12 + .06*i))],
        [slot[name + 'Tip' + side], ax(z, -m * .06), ax(z, -m * (i === 3 ? 1.50 : 1.52))]
      ]);
      joints.push([slot['Thumb' + side], open[0], grip[0]], [slot['ThumbTip' + side], open[1], grip[1]]);
      hands[side] = joints;
    }
    // Una mano con forma propia (pinza, lápiz): cuánto dobla cada dedo en sus dos nudillos, cuánto se abren y hacia dónde van los dos huesos del pulgar [a lo largo, hacia su lado, hacia la palma].
    const forms = {};
    function shaped(side, shape) {
      const got = forms[side] ||= new Map(); let l = got.get(shape); if (l) return l; const m = L[side].m, d = L[side].point, z = [0, 0, 1], inward = [m*d[1], -m*d[0], 0], local = v => nrm(add(add(mul(d, v[0]), mul(z, v[1])), mul(inward, v[2]))), base = local([.70, .62, .20]), t = arc(base, local(shape.thumb[0]));
      l = digits.flatMap((name, i) => [[slot[name + side], qm(ax(inward, m * shape.open * (1.5 - i)), ax(z, -m * shape.bend[i][0]))], [slot[name + 'Tip' + side], ax(z, -m * shape.bend[i][1])]]); l.push([slot['Thumb' + side], t], [slot['ThumbTip' + side], qm(qi(t), arc(base, local(shape.thumb[1])))]); got.set(shape, l); return l;
    }
    // Un hueso cualquiera, dedos incluidos, donde quedó de verdad.
    function bone(i) { if (order.includes(i)) return {p: X[i], q: Q[i]}; const o = bone(parent[i]); return {p: add(o.p, rot(o.q, home[i])), q: qm(o.q, q(i))}; }
    // Lo que queda entre la yema del pulgar y la del índice, y hacia dónde apuntan los dedos, el dorso y el pulgar.
    function pinch(s) {
      const H = id['Hand' + s], m = L[s].m, a = rot(Q[H], L[s].point), v = rot(Q[H], [0, 0, 1]), u = mul(cross(a, v), m), W = L[s].palm / .76; let p = add(X[H], add(mul(a, .95 * W), add(mul(u, .46 * W), mul(v, .28 * W))));
      if (hands[s]) { const i = bone(slot['IndexTip' + s]), t = bone(slot['ThumbTip' + s]); p = mul(add(add(i.p, rot(i.q, mul(home[slot['IndexTip' + s]], .62))), add(t.p, rot(t.q, mul(home[slot['ThumbTip' + s]], .68)))), .5); }
      return {p, a, u, v, W};
    }
    function fingers(side, curl, weight) {
      if (curl && curl.bend && hands[side]) { put(id['Fingers' + side], slerp(q(id['Fingers' + side]), [0,0,0,1], weight)); for (const [i, g] of shaped(side, curl)) put(i, slerp(q(i), g, weight)); chain(['Fingers' + side, 'Thumb' + side]); return; } if (curl && curl.bend) curl = .6;
      const joints = hands[side], root = id['Fingers' + side], each = Array.isArray(curl) ? curl : null, amount = sat(each ? (each[0] + each[1] + each[2] + each[3]) / 4 : curl);
      const bend = joints ? [0,0,0,1] : euler(0, 0, -L[side].m * (.12 + amount * 1.05));
      put(root, slerp(q(root), bend, weight));
      if (joints) joints.forEach(([i, open, grip], n) => put(i, slerp(q(i), slerp(open, grip, each ? sat(each[n >> 1]) : amount), weight)));
      chain(['Fingers' + side, 'Thumb' + side]);
    }
    // Limitar la flexión respecto al antebrazo, incluso al mezclar dos poses.
    function limitWrist(fore, dir) {
      const cosA = dot(fore, dir);
      if (cosA >= cos(.95)) return dir;
      const angle = Math.acos(max(-1, min(1, cosA)));
      const axis = cross(fore, dir);
      return angle > 3.05 ? fore : rot(ax(axis, .95 * (1 - ease(2, 3.05, angle))), fore);
    }
    function arm(s, at, point, palm, w, {curl = .15, pole, deep = .55, bar = false} = {}) {
      if (w < .01) return; const l = L[s]; { const o = nrm(point), side = mul(cross(palm, o), l.m), want = frame(l.point, [0, 0, 1], o, len(side) > 1e-3 ? side : [0, 1, 0]), W = st.palm[s]; let v = want; if (W && st.t - W.t < .12) { const a = 2 * Math.acos(min(1, abs(W.q[0] * want[0] + W.q[1] * want[1] + W.q[2] * want[2] + W.q[3] * want[3]))), top = dt * (bar ? 26 : 12); if (a > top) { v = slerp(W.q, want, top / a); point = rot(v, l.point); palm = cross(point, mul(rot(v, [0, 0, 1]), l.m)); } } st.palm[s] = {t: st.t, q: v}; } // la mano no da la vuelta de un cuadro al otro
      const S = id['Shoulder' + s], U = id['UpperArm' + s], A = id['Forearm' + s], H = id['Hand' + s], was = [Q[U], Q[A], Q[H]], goal = sub(at, mul(point, l.palm * deep * 1.6)), old = w < 1 ? [sub(X[A], X[U]), sub(X[H], X[U])] : null; X[U] = add(X[S], rot(Q[S], home[U]));
      const high = ease(.1, .45, (at[1] - X[U][1]) / (l.upper + l.fore)); if (high > 0) { put(S, qm(q(S), euler(0, 0, l.m * .38 * high * w))); chain(['Shoulder' + s, 'UpperArm' + s]); X[U] = add(X[S], rot(Q[S], home[U])); }
      // A medio camino la mano viaja de donde la trae la animación a su lugar, en vez de mezclar giros; así nunca toma el camino largo.
      let wrist = goal, w1 = w; if (old) { const e = nrm(old[1]), b = sub(old[0], mul(e, dot(old[0], e))), bl = len(b), g = sub(goal, X[U]), dir = nrm(g), wide = sat(.6 - dot(e, dir)); wrist = mix(add(X[U], old[1]), goal, w); if (wide > 0) { const via = add(add(mul(e, (1 - w) ** 2), mul(dir, w * w)), mul([l.m * .6, 0, .75], 2 * w * (1 - w))); wrist = mix(wrist, add(X[U], mul(nrm(via), lerp(len(old[1]), len(g), w) * (1 - .26 * sin(w * PI) * sat(wide)))), sat(wide * 1.6)); } pole = nrm(add(mul(bl > .01 ? mul(b, 1 / bl) : pole, 1 - w), mul(pole, w))); pole = calm_('brazo' + s, nrm(sub(wrist, X[U])), pole); w1 = min(1, w * 4); }
      // Al subirse, la mano pasa junto al hombro por fuera, no a través de él.
      if (me.script) { const v = sub(wrist, X[U]), room = .58 * (l.upper + l.fore) - len(v); if (room > 0) wrist = add(wrist, mul([l.m * .9, 0, .45], room * 1.15)); }
      // Ninguna mano suelta cruza de un lado al otro en un cuadro; con un mango o un golpe sí manda la velocidad del golpe.
      if (!bar && !me.cast && !me.fight) { const W = st.reach[s], v = sub(wrist, X[U]); if (W && st.t - W.t < .12) { const d = sub(v, W.v), n = len(d), top = 3.2 * tall * dt; if (n > top) { const slow = add(X[U], add(W.v, mul(d, top / n))); at = add(at, sub(slow, wrist)); wrist = slow; } } }
      st.reach[s] = {...st.reach[s], t: st.t, v: sub(wrist, X[U]), w};
      const elbowPole = old ? pole : calm_('brazo' + s, nrm(sub(wrist, X[U])), pole || rot(Q[id.Chest], [l.m * .75, -.65, -.45]));
      let [u, f, n] = reach(X[U], wrist, l.upper, l.fore, elbowPole);
      const safe = limitWrist(f, nrm(point));
      if (w > .5 && dot(safe, point) < .9999) {
        // Volver a colocar la muñeca para que los nudillos sigan en el mango.
        wrist = mix(wrist, sub(at, mul(safe, l.palm * deep * 1.6)), ease(.5, 1, w));
        [u, f, n] = reach(X[U], wrist, l.upper, l.fore, elbowPole);
      }
      const up = frame(l.u, l.un, u, n), fo = frame(l.f, l.fn, f, n);
      glob('UpperArm' + s, slerp(was[0], up, w1)); X[A] = add(X[U], rot(Q[U], home[A]));
      glob('Forearm' + s, slerp(was[1], fo, w1)); X[H] = add(X[A], rot(Q[A], home[H]));
      const thumb = mul(cross(palm, point), l.m), ha = frame(l.point, [0,0,1], safe, thumb);
      const hand = slerp(was[2], ha, w), dir = rot(hand, l.point), final = limitWrist(rot(Q[A], l.f), dir);
      glob('Hand' + s, qm(arc(dir, final), hand));
      fingers(s, curl, w);
    }
    /* El giro de la mano no nace en la muñeca: gira todo el antebrazo. Aquí se reparte entre los dos, sin mover la mano de su sitio,
     * y si aun así pasa de lo que da un brazo de verdad, la mano cede lo que sobra. */
    const giro_ = s => b.giro?.has(s); // con huesos de giro, el codo se queda quieto
    function forearm(s, free) {
      const A = id['Forearm' + s], H = id['Hand' + s], l = L[s], h = q(H); let t = 2 * atan2(dot(h, l.f), h[3]); t = ((t + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; const W = st.roll[s], near = W && st.t - W.t < .12; if (near && abs(t) > 2.2 && abs(W.v) > 1 && t * W.v < 0) t += t < 0 ? 2 * PI : -2 * PI; let v = max(-TURNS, min(TURNS, t)); if (near) v = W.v + max(-dt * 14, min(dt * 14, v - W.v)); const own = giro_(s) ? 0 : max(-1.05, min(1.05, v * .58)), turns = abs(v) >= .02 || abs(t) >= .02; let g = turns ? qm(ax(l.f, (free ? v - t : 0) - own), h) : h;
      if (near && W.h && !me.fight) { const a = 2 * Math.acos(min(1, abs(g[0] * W.h[0] + g[1] * W.h[1] + g[2] * W.h[2] + g[3] * W.h[3]))), top = dt * 15; if (a > top) g = slerp(W.h, g, top / a); } st.roll[s] = {t: st.t, v, h: g, cut: t - v};
      if (turns) put(A, qm(q(A), ax(l.f, own))); put(H, g); chain(['Forearm' + s, 'Hand' + s, 'Fingers' + s, 'Thumb' + s]);
    }
    // La falda y los faldones siguen a los muslos, para que la rodilla no los atraviese.
    const CLOTH = {SkirtF: [.5, .5, .95], SkirtFL: [1, 0, .95], SkirtFR: [0, 1, .95], SkirtSL: [.8, 0, .55], SkirtSR: [0, .8, .55], SkirtBL: [.5, .1, .15], SkirtBR: [.1, .5, .15]};
    const lift = (a, i) => { const v = rot(qi(Q[id.Hips]), rot(a[i], L[i === id.ThighL ? 'L' : 'R'].d)); return atan2(v[2], -v[1]); };
    const skirt = Object.keys(CLOTH).some(n => slot[n] !== undefined && /skirt|robe|falda|tunic/i.test(n));
    function cloth(before) { const dl = lift(Q, id.ThighL) - before[0], dr = lift(Q, id.ThighR) - before[1]; if (abs(dl) + abs(dr) < .02) return; for (const n in CLOTH) { const [a, c, k] = CLOTH[n], i = slot[n], low = slot[n + 'Low'], v = max(-.5, min(1.75, (dl * a + dr * c) / max(.01, a + c) * k)); if (i === undefined) continue; put(i, qm(ax([1, 0, 0], -v), q(i))); if (low !== undefined && v > 0) put(low, qm(ax([1, 0, 0], v * .72), q(low))); } }

    // Jinete: pelvis sobre la silla, piernas a ambos lados del caballo
    // y manos en las riendas. Los mismos huesos reales del personaje y
    // la misma IK de manos/pies; nunca sustituimos al jinete por una figura.
    // path: curva suave por puntos clave [momento, punto]; arranca y llega quieta.
    const path=(keys,u)=>{let i=0;while(i<keys.length-2&&u>keys[i+1][0])i++;const [a,p]=keys[i],[b,q]=keys[i+1],w=b-a,t=sat((u-a)/w),s=t*t,c=s*t,o=keys[i-1],n=keys[i+2];
      return p.map((v,j)=>{const d=o?(q[j]-o[1][j])/(b-o[0])*w:0,e=n?(n[1][j]-v)/(n[0]-a)*w:0;return (2*c-3*s+1)*v+(c-2*s+t)*d+(3*s-2*c)*q[j]+(c-s)*e;});};
    // Por dónde cuelga el pie sobre la panza del caballo: piernas cortas, más arriba y más adentro.
    const FLANK=[[.24,1.42],[.33,1.30],[.38,1.15],[.40,1.0],[.40,.88],[.40,.72]];
    function ridePose(m){
      const u=sat(m.blend),scale_=m.horseScale||1,before=[lift(Q,id.ThighL),lift(Q,id.ThighR)],h=height,M=m.saddle,R=st.ride=st.ride&&st.t-st.ride.t<.3?st.ride:{g:.2,w:0,yaw:m.yaw,rise:0};
      // Con el caballo cargado, el punto va pegado a su lomo: sube, baja y se inclina con él.
      const at=(x,y,z)=>{if(M){const a=x/scale_,b=(y-m.horseY)/scale_,c=z/scale_;return [0,1,2].map(i=>M[i]*a+M[4+i]*b+M[8+i]*c+M[12+i]);}return [m.center[0]+cos(m.yaw)*x+sin(m.yaw)*z,y,m.center[1]-sin(m.yaw)*x+cos(m.yaw)*z];};
      const up=M?nrm([M[4],M[5],M[6]]):[0,1,0],tip=M?atan2(up[0]*sin(m.yaw)+up[2]*cos(m.yaw),up[1]):0,roll=M?-atan2(up[0]*cos(m.yaw)-up[2]*sin(m.yaw),up[1]):0;
      {const d=m.yaw-R.yaw,w=dt>0?max(-2,min(2,atan2(sin(d),cos(d))/dt)):0;R.yaw=m.yaw;R.t=st.t;R.w+=(w-R.w)*min(1,dt*5);R.g=toward(R.g,m.reversing?.2:.2+.8*ease(1.4,5,m.speed||0),dt*1.6);R.rise+=((m.rise||0)*h/1.75-R.rise)*min(1,dt*24);}
      const g=R.g,y0=m.horseY,sz=m.seatZ??-.13,sy_=m.seatY+.035,sd=m.side<0?-1:1,near=sd>0?'L':'R';
      // Subir y bajar: pie al estribo, arriba, la otra pierna pasa por detrás de la silla y se sienta. Al bajar es lo mismo al revés.
      const on=1-ease(.8,1,u),from=m.from,c0=cos(from?.yaw??m.yaw),s0=sin(from?.yaw??m.yaw),p0=from?.pos||at(sd*.95,y0,sz),stand=v=>toModel([p0[0]+(v[0]*c0+v[2]*s0)*scale,p0[1]+v[1]*scale,p0[2]+(v[2]*c0-v[0]*s0)*scale]),T=(x,y,z)=>toModel(at(x,y,z));
      const seat=T(0,sy_+R.rise*.05,sz+R.rise*.03),h0=hip[1]*scale,feet={L:X[id.FootL],R:X[id.FootR]};
      const pel=u<1?path([[0,stand(hip)],[.30,T(sd*.60,y0+max(h0,.72*h*.8)+.06,sz+.06)],[.56,T(sd*.42,sy_+.02,sz+.05)],[.76,T(sd*.17,sy_+.11,sz+.05)],[1,seat]],u):seat;
      for(let i=0;i<3;i++)hip[i]=pel[i];
      const b_=ease(.12,.5,u)*(1-ease(.74,1,u)),k=ease(.3,1,u),lean=-max(-.2,min(.2,R.w*(m.speed||0)*.05));
      bend('Hips',(.03+.10*g+tip)*k+.42*b_,0,roll*k);bend('Spine',(.02+.16*g-tip*.6-.05*R.rise)*k+.22*b_,0,(lean-roll*.6)*k);bend('Chest',(.10*g-tip*.3)*k,0,(lean*.5-roll*.35)*k);bend('Neck',-(.10*g)*k-.25*b_,0,0);bend('Head',-(.12*g)*k-.25*b_,0,-lean*.8*k);
      trace();
      for(const side of ['L','R']){
        const l=L[side],v=l.m,far=side!==near,D=(l.thigh+l.shin)*.87*scale,tx=abs(X[id['Thigh'+side]][0]-hip[0])*scale;
        let i=0,x=FLANK[0][0],y=FLANK[0][1];for(const [a,b] of FLANK){if(i++&&hypot(x-tx,y-(sy_-y0))<D){const n0=hypot(x-tx,y-(sy_-y0)),n1=hypot(a-tx,b-(sy_-y0)),w=n1>D?(D-n0)/(n1-n0):1;x=lerp(x,a,w);y=lerp(y,b,w);if(w<1)break;}}
        const foot=T(v*x,y0+y,.03),G=stand(feet[side]),leg_=(l.thigh+l.shin)*scale;
        let to=foot,pole=[v*.62,.26,.95],pitch=.12,hold_=1;
        if(u<1){
          const H=(x,y,z)=>[pel[0]+x/scale,pel[1]+y/scale,pel[2]+z/scale];hold_=ease(0,.3,u);
          if(!far){to=path([[0,G],[.14,mix(mix(G,foot,.35),H(v*.12,-.55*leg_,.35*leg_),.5)],[.30,foot],[.31,foot]],min(u,.30));pole=mix([v*.2,0,1],pole,ease(.05,.35,u));const lid=pel[1]-.34*leg_/scale;to=[to[0],lerp(min(to[1],lid),to[1],ease(.5,.95,u)),to[2]];}
          else{to=u<.22?G:path([[.22,G],[.48,H(v*-.02,-.90*leg_,-.24*leg_)],[.66,H(-v*.06,-.50*leg_,-.74*leg_)],[.80,T(-v*.06,sy_+.08,sz-min(.58,.82*leg_))],[.90,T(v*max(.26,x*.95),sy_-.14,sz-.22)],[1,foot]],u);
            const mid=ease(.35,.62,u)*(1-ease(.84,1,u));pole=mix(mix([v*.2,0,1],pole,ease(.7,1,u)),[v*1,-.35,.55],mid);pitch=.12+.8*mid;}
        }
        // Ninguna pierna se dobla más de lo que puede: el pie no se mete bajo la cadera.
        {const J=add([...hip],rot(Q[id.Hips],home[id['Thigh'+side]])),d=sub(to,J),n=len(d),least=.60*leg_/scale;if(n<least)to=add(J,mul(n>.02?mul(d,1/n):[0,-1,0],least));}
        leg(side,to,{toe:qm(ax([0,1,0],v*.12),ax([1,0,0],pitch+tip*.6*k)),k:hold_,pole});
        const reins_=T(v*.13,m.seatY+(.155+.02*g)*h,sz+(.245+.05*g)*h),horn=T(v*.05,m.seatY+.12,sz+.34),hand=mix(reins_,horn,on);
        arm(side,hand,nrm([-v*.10,-.10,1]),[0,-1,0],ease(.0,.5,u),{curl:.76,pole:[v*.85,-.8,-.3]});
      }
      cloth(before);
      // El clip base lleva el arma: incluso con draw=0 hay que ejecutar la
      // lógica de funda original. No debe atravesar las manos ni al caballo.
      const gun=weapon(1);b.rig.gear=gun?.pose?gear:null;
      if(b.scabbard)b.scabbard.node.visible=true;
      busy=false;
    }
    const UP = [0, 1, 0];
    const validNormal = n => n?.length === 3 && n.every(Number.isFinite);
    function contact(x, z, limit) {
      if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(limit)) return null;
      const f = space.floorAt(x, z, limit);
      return Number.isFinite(f?.y) ? {y: f.y, n: validNormal(f.n) ? f.n : UP} : null;
    }
    function pose() {
      if (!me) return; busy = true; me.grasp = grasp; trace(); st.t += dt; H_ = height; if(me.mode==='mounted'&&me.mount)return ridePose(me.mount); if (me.mode === 'script' && st.from?.o !== me.script) st.from = {o: me.script, L: st.hold.hL?.p, R: st.hold.hR?.p}; if (me.mode === 'script') for (const k of ['hL', 'hR', 'fL', 'fR']) delete st.hold[k]; const scaling = me.mode === 'climb' ? rhythm() : (st.pace = null); const H = height, clipFoot = {L: X[id.FootL], R: X[id.FootR]}, clipToe = {L: Q[id.FootL], R: Q[id.FootR]}, before = [lift(Q, id.ThighL), lift(Q, id.ThighR)], calm = me.mode === 'ground' || me.mode === 'door', k = dt * 9;
      st.air = toward(st.air, me.mode === 'air' && !me.aloft ? 1 : 0, dt * 7); st.fly = toward(st.fly || 0, me.aloft ? 1 : 0, dt * 6); st.climb = toward(st.climb, me.mode === 'climb' || me.mode === 'ladder' ? 1 : 0, dt * 6); st.hang = toward(st.hang, me.mode === 'hang' ? 1 : 0, dt * 7); st.script = toward(st.script, me.mode === 'script' ? 1 : 0, dt * 9); st.door = toward(st.door, me.mode === 'door' ? 1 : 0, dt * 9);
      // De un guion que ya tenía las manos puestas se pasa directo, sin soltar.
      if (me.script?.held) { st.script = 1; st.hang = st.climb = 0; } if (me.mode === 'climb' && st.hang > .3) st.climb = max(st.climb, st.hang); if (st.script > .3 && me.mode === 'hang') st.hang = max(st.hang, st.script); if (st.script > .3 && me.mode === 'ladder') st.climb = max(st.climb, st.script);
      const off = max(st.climb, st.hang), swims = st.swim = toward(st.swim || 0, me.mode === 'swim' ? 1 : 0, dt * 3.5), sits = me.rest ? me.rest.a ?? ease(0, 1, me.rest.k) : 0, laid = me.rest?.b || 0, floor_ = !!me.rest?.seat.floor, loose = max(off, st.script, st.air, st.fly, swims, sits), firm = 1 - loose, prone = me.prone ? ease(0, 1, me.prone) * (1 - st.air) : 0, flank = me.slim ? ease(0, 1, me.slim) : 0, cr = (st.cr = (st.cr || 0) + (me.crouch - (st.cr || 0)) * min(1, dt * 14)) * (1 - prone), S = b.sheath, toolHand = S ? S.side : b.side, busyHand = b.armed && (!me.armed || me.draw > .5) ? toolHand : null;
      /* Agachado tiene su propio andar: pasos largos y bajos, con cada pie quieto en el suelo mientras le toca cargar el peso. Parado, un pie adelante y el talón de atrás arriba. */
      st.duck = toward(st.duck || 0, me.low ? 1 : 0, dt * 5); const sneak = ease(.15, .7, cr) * firm; st.sneak = sneak; const lope = skirt ? .40 : .52, stalk = st.stalk = toward(st.stalk || 0, me.speed > .12 ? 1 : 0, dt * 4.5); st.beat = ((st.beat || 0) + (sneak > 0 ? me.speed * dt / (lope * H) : 0)) % 1;
      if (sneak > 0) for (const s of ['L', 'R']) {
        const m = L[s].m, f = (st.beat + (s === 'L' ? 0 : .5)) % 1, reach_ = lope * tall * .30, down = f < .6, k = down ? f / .6 : ease(.6, 1, f), z = down ? lerp(reach_, -reach_, k) : lerp(-reach_, reach_, k), up = down ? 0 : sin((f - .6) / .4 * PI) * .036 * tall, heel = down ? .6 * ease(.42, .6, f) : .6 * (1 - ease(.6, .85, f)) - .22 * ease(.8, .95, f);
        const rest_ = s === 'L' ? [.085, .10, .0] : [-.085, skirt ? -.05 : -.085, skirt ? .35 : .5], h1 = lerp(rest_[2], heel, stalk), at = [lerp(rest_[0], m * .062, stalk) * tall, L[s].ankle + lerp(sin(stalk * PI) * .02 * tall, up, stalk) + sin(max(0, h1)) * .065 * tall, lerp(rest_[1] * tall, z + .025 * tall, stalk)]; clipFoot[s] = mix(clipFoot[s], at, sneak); clipToe[s] = slerp(clipToe[s], qm(ax([0, 1, 0], m * lerp(.28, .10, stalk)), ax([1, 0, 0], h1)), sneak);
      }
      const beat = sin((st.beat + .05) * 2 * PI) * stalk * sneak;
      // De lado por un paso angosto: un pie se abre, el otro lo alcanza, sin cruzarse.
      if (flank > 0) { const v = me.sidle || 0, dir = st.sideTo = abs(v) > .05 ? Math.sign(v) : st.sideTo || -(me.flank || 1); st.side = ((st.side || 0) + abs(v) * dt / (.24 * H)) % 1; st.sideGo = toward(st.sideGo || 0, abs(v) > .05 ? 1 : 0, dt * 5);
        for (const s of ['L', 'R']) { const m = L[s].m, f = (st.side + (s === 'L' ? 0 : .5)) % 1, r = .068 * tall, down = f < .6, x = down ? lerp(r, -r, f / .6) : lerp(-r, r, ease(.6, 1, f)), up = down ? 0 : sin((f - .6) / .4 * PI) * .03 * tall; clipFoot[s] = mix(clipFoot[s], [m * .072 * tall + dir * x * st.sideGo, L[s].ankle + up * st.sideGo, .01 * tall], flank); clipToe[s] = slerp(clipToe[s], ax([0, 1, 0], m * .12), flank); } } else st.sideTo = 0;
      // Dos líneas de apoyo según la cadera. Conservar el vaivén lateral del clip.
      const walking = calm && !me.fight && !me.aloft ? ease(.12, .65, me.speed) * firm * (1 - max(sneak, flank, prone)) : 0;
      st.width = toward(st.width || 0, walking, dt * 6);
      if (calm && st.width > 0 && !me.rest) {
        const hips = abs(j('ThighL')[0] - j('ThighR')[0]);
        const width = min(.116*tall, max(.078*tall, hips*.86)) * (1 - .18*ease(1.9, 3, me.speed));
        const spread = max(0, width - (clipFoot.L[0] - clipFoot.R[0])) * .5 * ease(0,1,st.width);
        clipFoot.L = add(clipFoot.L, [spread,0,0]);
        clipFoot.R = add(clipFoot.R, [-spread,0,0]);
      }
      // Asomado: cuánto y hacia qué lado sale la cabeza.
      const transporting = me.carryStand || me.bench?.stage;
      st.zancada = (clipFoot.L[2] - clipFoot.R[2]) / tall; const tool = haft(!transporting && firm > .5 && prone <= 0 && sits <= 0); const pies = tool?.now?.raw.feet; if (pies) st.pies = pies; st.pisa = toward(st.pisa || 0, pies ? 1 : 0, dt * 2.4);
      // Los pies van donde pide el oficio: uno adelante, sobre la pala, de puntas o girados hacia donde se tira la tierra.
      if (st.pisa > 0) for (const s of ['L', 'R']) { const f = st.pies[s], w = ease(0, 1, st.pisa) * firm; clipFoot[s] = mix(clipFoot[s], [f[0] * tall, L[s].ankle + f[1] * tall + (pies ? 0 : sin(w * PI) * .02 * tall), f[2] * tall], w); clipToe[s] = slerp(clipToe[s], qm(ax([0, 1, 0], f[3]), ax([1, 0, 0], f[4])), w); }
      if (tool?.stance > .01) for (const s of ['L', 'R']) clipFoot[s] = add(clipFoot[s], [L[s].m * .028 * tall * tool.stance, 0, L[s].m * .075 * tall * tool.stance]);
      const out_ = me.lean > 0 && me.shift ? dirModel(me.shift())[0] / scale : 0; if (out_) for (const s of ['L', 'R']) clipFoot[s] = add(clipFoot[s], [out_ * (L[s].m * out_ > 0 ? .55 : .10), 0, 0]);
      // --- cadera y espalda
      const feet = {};
      let sink = 0;
      const standingY = Number.isFinite(me.pos[1]) ? me.pos[1] : P[1];
      for (const side of ['L', 'R']) {
        const f = clipFoot[side], w = toWorld([f[0], 0, f[2]]);
        // floorAt comprueba terreno, suelos, pavimento y tableros sólidos
        // aunque sus mallas visuales aún no se hayan dibujado.
        const g = calm ? contact(w[0], w[2], standingY + .5) : null;
        const near = g && abs(g.y - standingY) < .46;
        const y = me.bench?.placed ? 0 : calm ? (near ? g.y : standingY) - P[1] : 0;
        const n = !me.bench?.placed && near && g.n[1] > .5 ? g.n : UP;
        const c = st.foot[side], prior = Number.isFinite(c.y) ? c.y : 0;
        c.y = lerp(prior, Number.isFinite(y) ? y : 0, min(1, dt * 16));
        c.n = nrm(mix(validNormal(c.n) ? c.n : UP, n, min(1, dt * 12)));
        feet[side] = c.y / scale;
        sink = min(sink, feet[side]);
      }
      st.drop += (sink - st.drop) * min(1, dt * 14);
      const slope = calm && validNormal(me.floor?.n) ? -dirModel(me.floor.n)[2] : 0;
      st.pitch += (slope * .35 * (me.speed > .3 ? 1 : .3) - st.pitch) * min(1, dt * 6);
      const squash = me.land * .13 * tall * firm; hip[1] += (st.drop * .94) * firm - cr * tall * lerp(skirt ? .205 : .228, .275, st.duck) * firm - squash + abs(beat) * .008 * tall; hip[2] -= cr * tall * .035 * firm + squash * .35;
      const stoop = cr * .78 * firm + me.land * .35 * firm + st.pitch; bend('Hips', stoop * .35, -beat * .10, st.lean * firm); bend('Spine', stoop * .45, beat * .10, -st.lean * .4 * firm); bend('Chest', stoop * .35 + st.duck * cr * .1, 0, -st.lean * .3 * firm);
      if (out_) { const a = Math.asin(max(-.75, min(.75, out_ * .62 / (headY - hipY)))); hip[0] += out_ * .44; hip[1] -= abs(out_) * .10; bend('Hips', 0, 0, -a * .25); bend('Spine', 0, 0, -a * .40); bend('Chest', 0, 0, -a * .35); bend('Neck', 0, 0, a * .30); bend('Head', 0, 0, a * .40); }
      // Pecho a tierra: la pelvis al suelo, la espalda tendida con la pendiente y la cabeza alzada lo que deje el techo.
      if (prone > 0) { const go = me.speed > .05; st.crawl = (((st.crawl || 0) + (me.backing ? -1 : 1) * me.speed * dt / (.40 * H)) % 1 + 1) % 1; st.crawlGo = toward(st.crawlGo || 0, go ? 1 : 0, dt * 4); const w = cos(st.crawl * 2 * PI) * st.crawlGo; for (let i = 0; i < 3; i++) hip[i] = lerp(hip[i], [w * .012 * tall, .082 * tall, -.05 * tall][i], prone); hip[1] += sin(prone * PI) * .06 * tall; bend('Hips', prone * (PI / 2 - .02 - me.tilt), 0, w * .07 * prone); bend('Spine', -.08 * prone, 0, -w * .10 * prone); bend('Chest', -.14 * prone, 0, -w * .06 * prone); bend('Neck', -.42 * prone, 0, 0); bend('Head', -.42 * prone, 0, 0); }
      // Nadar: derecho y batiendo si está quieto; tendido, de pecho; con prisa, de crol. El ciclo de brazada mueve todo lo demás.
      if (swims > 0) {
        const go = st.flow = toward(st.flow || 0, me.speed > .25 || me.under ? 1 : 0, dt * 2), crawl = st.crol = toward(st.crol || 0, me.hasty && !me.under ? 1 : 0, dt * 2.5); st.stroke = ((st.stroke || 0) + dt * lerp(.62, lerp(.52, .80, crawl), go) * (me.speed < .15 && me.under ? .4 : 1)) % 1; const c = st.stroke, up = sin((c - .12) * 2 * PI) * (1 - crawl) * go, dip = me.under ? clampy(-(me.vel[1] || 0) * .5) : 0;
        hip[0] *= 1 - swims; hip[1] = lerp(hip[1], lerp(hipY + sin(c * 4 * PI) * .012 * tall, .715 * tall, go), swims); hip[2] = lerp(hip[2], -.10 * tall * go, swims); const p = lerp(.10, lerp(1.30 - .13 * up, 1.42, crawl) + dip, go); bend('Hips', p * swims, sin(c * 2 * PI) * .42 * crawl * go * swims, 0); bend('Spine', (-.10 * go + .06 * up) * swims, 0, 0); bend('Chest', -.10 * go * swims, 0, 0); bend('Neck', -(lerp(.42, .22, crawl) + .10 * up) * go * swims, 0, 0); bend('Head', -(lerp(.46, .20, crawl) + .10 * up) * go * swims, 0, 0);
      } else st.flow = st.crol = 0;
      // Sentado o acostado: la cadera va al asiento; el pie, al piso.
      if (sits > 0) {
        const h = (me.rest.seat.h + (!floor_ && me.rest.seat.kind === 'acuesta' ? .17 * (1 - ease(.1, .9, laid)) : 0)) / scale, busy_ = me.rest.act, mid = sin(sits * PI), back = ease(.12, 1, laid), prop = sin(laid * PI), breath = sin(st.t * (me.asleep || laid >= 1 ? 1.15 : 1.6));
        // Sentado: la cadera al asiento, o al piso, con el tronco echado adelante mientras baja.
        // Apoyar la pelvis según la articulación de la cadera. En piernas cortas acercarla al borde.
        const chair = !floor_ && me.rest.seat.kind === 'sienta';
        const cushion = chair ? hipY - j('ThighL')[1] + .033 * tall : (floor_ ? .062 : .060) * tall;
        const edge = chair ? max(-.035 * tall, .21 / scale - L.L.thigh) : (floor_ ? -.12 : -.035) * tall;
        hip[1] = lerp(hip[1], h + cushion, sits); hip[2] = lerp(hip[2], edge, sits) + (me.mesa?.scoot || 0) / scale * sits; const lean = (busy_ === 'come' ? .16 : floor_ ? .20 : .04) + (me.mesa?.lean || 0); if (me.mesa?.nod) { bend('Neck', me.mesa.nod * .6 * sits, 0, 0); bend('Head', me.mesa.nod * sits, 0, 0); } bend('Hips', ((floor_ ? .62 : .42) * mid - (floor_ ? .10 : .06) * sits) * (1 - back), 0, 0); bend('Spine', (lean * sits + .26 * mid) * (1 - back), 0, 0); bend('Chest', (.012 * breath + (floor_ ? .10 * sits : 0)) * (1 - back), 0, 0);
        if ((busy_ === 'come' || busy_ === 'bebe') && !back) {
          // Comer y beber con todo el cuerpo: se asoma al plato, sube con el bocado y mastica; al beber echa la cabeza atrás.
          const t = (st.t * .30 + (me.rest.beat || 0)) % 1, up = ease(.06, .26, t) * (1 - ease(.42, .62, t)), sip = ease(.24, .33, t) * (1 - ease(.38, .46, t)), chew = busy_ === 'come' ? ease(.44, .52, t) * (1 - ease(.86, .98, t)) * sin(st.t * 9) : 0;
          bend('Spine', (.05 - .09 * up) * sits, .05 * up * sits, 0); bend('Chest', -.02 * up * sits, .04 * up * sits, 0); bend('Neck', (.05 - .03 * up - (busy_ === 'bebe' ? .16 : 0) * sip) * sits, -.05 * up * sits, 0); bend('Head', ((busy_ === 'bebe' ? -.14 : .05) * sip + .018 * chew) * sits, 0, 0);
        }
        // Se tiende: primero suben las piernas y luego baja la espalda, apoyada en los codos.
        if (laid > 0) { hip[0] = lerp(hip[0], 0, laid); hip[1] = lerp(hip[1], h + (floor_ ? .058 : -.012) * tall, laid) + prop * .02 * tall; hip[2] = lerp(hip[2], -.05 * tall, laid); bend('Hips', -(PI / 2 - .03) * back, 0, 0); bend('Spine', .30 * prop * (1 - back), 0, 0); bend('Chest', .05 * back + .014 * breath * back + .16 * prop * back, 0, 0); bend('Neck', .16 * back + .20 * prop, 0, 0); bend('Head', .10 * back + .16 * prop, 0, 0); }
      }
      if (st.air > 0) { const up = sat(me.vel[1] / 4), dn = sat(-me.vel[1] / 6); bend('Spine', st.air * (.10 * dn - .05 * up), 0, 0); }
      // Lanza: el cuerpo acompaña a la mano. Recibe un golpe: se dobla y vuelve.
      if (me.cast) { const u = me.cast.t / me.cast.dur, back = ease(0, .3, u) * (1 - ease(.36, .5, u)), out = ease(.36, .5, u) * (1 - ease(.74, 1, u)), m = L[castSide()].m; bend('Hips', .10 * out - .05 * back, m * (.22 * back - .20 * out), 0); bend('Spine', .10 * out - .10 * back, m * (.20 * back - .16 * out), 0); hip[1] -= .02 * tall * (back + out); }
      if (me.jolt) { const j = me.jolt; j.t += dt; const a = j.k * exp(-4.2 * j.t) * cos(8.5 * j.t) * min(1, j.t * 16), d = dirModel(j.d); if (j.t > 1.3) me.jolt = null; bend('Hips', d[2] * .22 * a, 0, -d[0] * .20 * a); bend('Spine', d[2] * .34 * a, d[0] * .22 * a, -d[0] * .26 * a); bend('Chest', d[2] * .24 * a, 0, -d[0] * .16 * a); bend('Head', d[2] * -.35 * a, 0, d[0] * .2 * a); hip[0] += d[0] * .05 * tall * a; hip[2] += d[2] * .05 * tall * a; hip[1] -= .03 * tall * abs(a); }
      if (off > 0) { const v = me.move || [0, 0], a = me.mode === 'ladder' ? sin((me.pos[1] - me.ladder.y0) / (stride() * RUNG) * 2 * PI) * (me.slide ? 0 : 1) : moving('hL') ? 1 : moving('hR') ? -1 : 0; st.sway += (a * .035 - st.sway) * min(1, dt * 6); hip[0] = hip[0] * (1 - off) + st.sway * off; hip[2] = hip[2] * (1 - off) + (st.climb > st.hang ? .01 : .02) * tall * off; hip[1] = hip[1] * (1 - st.climb) + (hipY - .055 * tall) * st.climb; bend('Hips', -.02 * off, st.sway * 2 * off, st.sway * 1.6 * off); bend('Spine', .10 * off, -st.sway * 2.4 * off, -st.sway * off); bend('Chest', .06 * off, 0, 0); if (v[1] > 0 && !scaling) st.look[1] += (-.45 - st.look[1]) * min(1, dt * 4);
        // La cadera se carga sobre el pie que sostiene, el hombro que busca se estira y el otro baja; al bajar, la cadera sale para ver dónde pisar.
        if (scaling) { const R = scaling, T = TURN[R.turn], mid = SWING / 2, g = (st.scale = toward(st.scale || 0, .35 + .65 * R.go, dt * 4)) * st.climb, w = near1(R.b, T.fR + mid) * g, r = near1(R.b, T.hL + mid) * g, push = near1(2 * R.b, .80) * g; hip[0] += w * .030 * tall; hip[1] += (push * .016 - .012 * g - .02 * R.down) * tall; hip[2] -= (.018 + .035 * R.down - .010 * push) * tall * st.climb; bend('Hips', .05 * R.down, w * .10, w * .10); bend('Spine', .05 * R.down, -r * .13 - w * .06, r * .09 - w * .06); bend('Chest', 0, -r * .13, r * .11); } }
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
      const pickup = me.bench?.pause ? sin(PI * sat(me.bench.pause / .24)) : 0;
      if (pickup) {
        bend('Hips', .32 * pickup, 0, 0); bend('Spine', .26 * pickup, 0, 0);
        hip[1] -= .11 * tall * pickup; hip[2] -= .035 * tall * pickup;
      }
      if (tool) { const k = ease(0, 1, tool.k), h_ = tool.now.hinge, yaw = tool.now.turn * k, e = tool.lean * k, y = tool.twist * k; bend('Hips', 0, yaw, 0); bend('Hips', e * lerp(.42, .70, h_), y * .25, 0); bend('Spine', e * lerp(.36, .18, h_), y * .40, 0); bend('Chest', e * lerp(.22, .12, h_), y * .35, 0); bend('Neck', -e * .22 + (tool.now.nod || 0) * k, -y * .4, 0); hip[1] -= tool.dip * k * tall; { const z = ((tool.adv || 0) * k - e * lerp(.11, .15, h_)) * tall; hip[0] += sin(yaw) * z; hip[2] += cos(yaw) * z; }
        // El peso pasa de un pie al otro: la cadera se carga sobre el que pisa y los hombros compensan.
        const g = (tool.now.side || 0) * k; if (g) { hip[0] += g * tall; bend('Hips', 0, 0, g * 1.5); bend('Spine', 0, 0, -g * 1.1); bend('Chest', 0, 0, -g * .9); bend('Neck', 0, 0, g * .5); } }
      const gunBoth = !!S?.two;
      // Tomar o dejar algo: el cuerpo se inclina hacia la cosa, y si está en el piso se agacha por ella.
      const J = me.take && (me.mode === 'ground' || me.mode === 'rest') && !off && prone === 0 && flank < .05 ? me.take : null, F_ = J ? Gesto.phase(J) : null; let grabber = null;
      if (J) {
        const t = toModel(J.to); J.hand ||= J.side || (busyHand ? busyHand === 'L' ? 'R' : 'L' : t[0] > .03 * tall ? 'L' : t[0] < -.03 * tall ? 'R' : S?.side || 'R'); grabber = J.hand; const m = L[grabber].m, lead = (J.u < Gesto.GRASP ? ease(0, .36, J.u) : 1 - ease(.58, .96, J.u)) * (J.out ?? 1), d = J.low * lead, r = (1 - J.low) * lead * ease(.24 * tall, .5 * tall, hypot(t[0], t[2]));
        hip[1] -= .200 * tall * d * (1 - sits); hip[2] -= .055 * tall * d * (1 - sits); bend('Hips', .46 * d + .06 * r, -m * .08 * r, 0); bend('Spine', .42 * d + .14 * r, -m * (.10 * d + .10 * r), 0); bend('Chest', .20 * d + .06 * r, -m * (.10 * d + .12 * r), 0); bend('Neck', -.18 * d, 0, 0);
        // El peso se va al pie de la mano que alcanza, y los hombros lo compensan.
        const g = m * (.030 * r + .020 * d) * (1 - sits); hip[0] += g * tall; bend('Hips', 0, 0, g * 1.5); bend('Spine', 0, 0, -g * 1.3); bend('Chest', 0, 0, -g * .9);
      }
      // Ofrecer, encender velas o acomodar: el tronco acompaña a la mano que sube.
      const hands_ = me.mode === 'ground' && !tool && !me.cast ? me.work : null; st.faena = toward(st.faena || 0, hands_ === 'ofrece' || hands_ === 'cuida' ? 1 : 0, dt * 2.5);
      if (st.faena > 0) {
        st.faenaDe = hands_ === 'ofrece' || hands_ === 'cuida' ? hands_ : st.faenaDe; const gives = st.faenaDe === 'ofrece', up = main => { const v = (st.t * (gives ? .16 : .22) + (main ? 0 : .5) + .02) % 1; return gives ? ease(.06, .28, v) * (1 - ease(.55, .78, v)) : ease(.02, .28, v) * (1 - ease(.55, .83, v)); }, R_ = up(true), L_ = up(false), k = ease(0, 1, st.faena), y = (R_ - L_) * (gives ? -.09 : .11) * k, x = (gives ? .03 + .07 * max(R_, L_) : .02 + .05 * max(R_, L_)) * k, g = (L_ - R_) * .020 * k;
        bend('Hips', x * .4, y * .25, g * 1.5); bend('Spine', x * .4, y * .4, -g * 1.3); bend('Chest', x * .2, y * .35, -g * .9); hip[0] += g * tall; hip[2] -= x * .10 * tall;
      }
      /* Los gestos sueltos: frío, lluvia, calor, plática y esperar. Uno a la vez, con pausas, y solo si el cuerpo no está en otra cosa. */
      const idle = me.mode === 'ground' && firm > .95 && !me.fight && !me.cast && (!me.work || me.work === 'charla') && !me.task && !tool && !me.bash && !me.rest && !me.bench && !me.carryStand && !J && cr < .05 && prone === 0 && flank < .05 && !(me.balance > .05) && !me.aloft && !(me.draw > 0 && me.draw < 1) && !out_ && !(me.land > .05);
      const lend = s => busyHand !== s && !(gunBoth && me.draw > .5) && !(b.sheath?.colors?.shield && s !== toolHand), vest = me.vest && Vestir && me.mode === 'ground' && prone === 0 && !me.fight && !me.aloft ? Vestir.pose(me.vest) : null, ges = st.ges = vest || (gesto ? gesto.step(dt, {ok: idle, L: lend('L'), R: lend('R'), speed: me.speed, talk: me.talking || me.work === 'charla', chill: me.weather === 'cold' ? me.chill ?? .5 : 0, rain: me.weather === 'rain', heat: me.weather === 'heat', fire: me.hearth}) : null); me.warming = ges?.set === 'lumbre' && ges.k > 0;
      const cold = st.cold = toward(st.cold || 0, idle && me.weather === 'cold' ? sat((me.chill || 0) * 1.4) : 0, dt * .6); let shrug = cold * .30; if (cold) { bend('Chest', .045 * cold, 0, 0); bend('Neck', .05 * cold, 0, 0); }
      if (ges) {
        const B = ges.body, k = ges.k, v = ges.flip ? ges.side : 1; if (B) { for (const [n, x] of [['Hips', B.hips], ['Spine', B.spine], ['Chest', B.chest], ['Neck', B.neck], ['Head', B.head]]) if (x) bend(n, x[0] * k, x[1] * k * v, x[2] * k * v); if (B.hip) { hip[0] += B.hip[0] * tall * k * v; hip[1] += B.hip[1] * tall * k; hip[2] += B.hip[2] * tall * k; } shrug = max(shrug, (B.shrug || 0) * k); }
        if (ges.tilt) bend('Head', 0, 0, ges.side * ges.tilt * k); if (ges.puff && !me.under) me.puffs = (me.puffs || 0) + 1;
      }
      if (shrug > .01) for (const s of ['L', 'R']) bend('Shoulder' + s, 0, 0, L[s].m * .16 * shrug);
      // --- la mirada
      const see = me.look ? toModel(me.look) : null, eye = tall * .92, want = scaling ? scaling.turn === 'down' ? [-near1(scaling.b, TURN.down.fR + .15) * .62 * scaling.go, .55 * scaling.go] : scaling.turn === 'up' ? [near1(scaling.b, TURN.up.hL + .12) * .28 * scaling.go, -.10 - .38 * scaling.go] : [scaling.dir[0] * .7 * scaling.go, -.05] : step_down() ? [.45 * sin((me.pos[1] - me.ladder.y0) / (stride() * RUNG) * 2 * PI), .5] : flank > .4 ? [1.15 * (st.sideTo || 0), 0] : me.gaze ? [me.gaze[0], me.gaze[1] || 0] : see && see[2] > -.3 && !off ? [atan2(see[0], max(.15, see[2])), atan2(eye - see[1], hypot(see[0], see[2]))] : tool?.focus ? tool.focus : [st.spin * .25, me.ledge ? .5 : 0]; st.look[0] += (max(me.gaze ? -1.25 : -1, min(me.gaze ? 1.25 : 1, want[0])) - st.look[0]) * min(1, dt * (me.gaze ? 14 : 5)); if (scaling || !(st.climb > .5 && me.move?.[1] > 0)) st.look[1] += (max(-.6, min(.6, want[1])) - st.look[1]) * min(1, dt * 5);
      const rezo = me.work === 'reza' || me.work === 'bendice';
      st.oracion = rezo ? (st.oracion || 0) + dt : 0;
      const rito = rezo && oracion(st.oracion, me.work === 'bendice');
      if (rito) {
        bend('Spine', .14*rito.inclina, 0, 0);
        bend('Head', .32*rito.inclina, 0, 0);
      }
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
      const low_ = (x, z) => { const g = toWorld([x, 0, z]), f = contact(g[0], g[2], me.pos[1] + .45); return f ? max(-.12 * tall, min(.12 * tall, (f.y - P[1]) / scale)) : 0; };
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
            tip = slerp(tip, x > 0 ? ax([1, 0, 0], .5 * sin(x * PI)) : low ? tip : qm(ax([0, 1, 0], m * .2), ax([1, 0, 0], -.45)), w); { const J2 = add(J, rot(Q[id.Hips], home[id['Thigh' + s]])); leg(s, at, {toe: tip, pole: calm_('leg' + s, nrm(sub(at, J2)), nrm([m * (skirt ? .12 : .55) * w, .15 + 1.6 * sin(x * PI) * w, 1]))}); } (st.prev = st.prev || {})[s] = sub(at, J); continue;
          }
          if (o.kind === 'bajarse') { a[1] = X[id.Hips][1] - hipY * (.90 - .22 * sin(sat(u * 2 - (first ? 0 : .5)) * PI)); a[2] = X[id.Hips][2] - .10 * tall * (first ? 1 : .2) * sin(u * PI); }
          const w = st.script * (1 - ease(.82, 1, u)); at = mix(at, a, w); tip = slerp(tip, ax([1, 0, 0], .3 * sin(u * PI)), w); }
        if (swims > 0) {
          const G = Q[id.Hips], c = st.stroke, go = st.flow, K = st.crol, f = (c + (s === 'L' ? 0 : .5)) % 1, a1 = f * 2 * PI, tread = [m * (.085 + .035 * cos(a1)) * tall, -hipY * (.76 + .07 * sin(a1)), (.10 + .10 * sin(a1)) * tall], bent = ease(.42, .60, c) * (1 - ease(.64, .82, c)), wide = ease(.55, .68, c) * (1 - ease(.76, .92, c)), breast = [m * (.045 + .15 * wide + .05 * bent) * tall, -hipY * (.94 - .40 * bent), .05 * bent * tall], flut = [m * .045 * tall, -hipY * .93, sin(c * 6 * PI + (s === 'L' ? 0 : PI)) * .085 * tall], a = add(X[id.Hips], rot(G, mix(tread, mix(breast, flut, K), go)));
          at = mix(at, a, swims); tip = slerp(tip, qm(G, ax([1, 0, 0], lerp(.45, lerp(.95 - .9 * wide, 1.05, K), go))), swims); leg(s, at, {toe: tip, pole: nrm(rot(G, [m * lerp(.35, .25 + .8 * bent * (1 - K), go), 0, 1]))}); (st.prev = st.prev || {})[s] = sub(at, X[id.Hips]); continue;
        }
        if (sits > 0) {
          const H0 = X[id.Hips], up = ease(0, .78, laid), mid = sin(sits * PI) * (1 - laid), one = s === 'L' ? 1 : 0;
          const seat_ = floor_ ? [m * lerp(.085, .10, sits) * tall, L[s].ankle, lerp(.03, .285 + .05 * one, sits) * tall] : [m * .072 * tall, L[s].ankle, (me.rest.act === 'come' ? .20 : .235) * tall + .02 * one * tall], lie_ = [m * (floor_ ? .075 : .062) * tall, H0[1] - (floor_ ? .024 : .012) * tall, H0[2] + hipY * (floor_ && one ? .90 : .935)], a = mix(seat_, lie_, up); a[1] += sin(up * PI) * (floor_ ? .03 : .09) * tall + (floor_ && one ? sin(min(1, sits * 1.4) * PI) * .02 * tall : 0);
          // Sin apoyo en el suelo, la espinilla cuelga en vez de atravesar el banco.
          if (!floor_ && me.rest.seat.kind === 'sienta') {
            const l = L[s], kneeY = me.rest.seat.h / scale + .033 * tall;
            const lift = max(0, kneeY - l.shin * .98 - l.ankle);
            a[1] += lift;
            a[2] = lerp(a[2], H0[2] + l.thigh + .03 * tall, ease(0, .08 * tall, lift));
          }
          at = mix(at, a, floor_ ? ease(.25, 1, sits) : sits); tip = slerp(tip, slerp(ax([0, 1, 0], m * .14), qm(ax([0, 1, 0], m * .25), ax([1, 0, 0], -1.2)), up), sits); leg(s, at, {toe: tip, pole: nrm(mix([m * (floor_ ? .22 : .14), floor_ ? lerp(.2, 1, sits) : .35, 1], [m * .15, 1, .1], up))}); (st.prev = st.prev || {})[s] = sub(at, H0); continue;
        }
        if (step && off > 0) {
          const g = rung(s === 'R' ? 0 : .5, s === 'R' ? 1 : 0), slide = me.slide, y = slide ? me.pos[1] + .10 : g.y, x = slide ? step.w / 2 : min(.13, step.w * .3), t = toModel([step.at[0] + side[0] * m * x, y + .025, step.at[1] + side[2] * m * x]); at = mix(at, add(t, add(mul(face, (.055 + (slide ? 0 : .10 * g.out)) * tall), [0, L[s].ankle * .85, 0])), off); tip = slerp(tip, qm(ax([0, 1, 0], m * (slide ? .7 : .12)), ax([1, 0, 0], slide ? 0 : .12 + .3 * g.out)), off);
        } else if (W && off > 0) {
          if (scaling && me.mode === 'climb') { const D = me.armful * .46, dir = scaling.dir, h = grab('f' + s, j => { const r = onWall(m * (skirt ? .09 : .135) + dir[0] * D * .5 + j[0] * .025 * H, (skirt ? .15 : .155) * H + dir[1] * D + j[1] * .03 * H, 1.0) || onWall(m * .1, .14 * H, 1.0); return r?.p; }, s === 'L' ? 'fR' : 'fL', .085, W);
            if (h) { const t = add(toModel(h.p), add(mul(face, .075 * tall), [0, L[s].ankle * .4, 0])), air = h.u < 1 ? sin(h.u * PI) : 0; at = mix(at, t, off); tip = slerp(tip, qm(ax([0, 1, 0], m * .3), ax([1, 0, 0], -.35 + .5 * air)), off); leg(s, at, {toe: tip, pole: nrm([m * (skirt ? .20 : .80) * off, .10 * off, 1])}); (st.prev = st.prev || {})[s] = sub(at, X[id.Hips]); continue; } }
          const f = onWall(m * (skirt ? .09 : .15), (st.climb >= st.hang ? .13 : .22) * H + max(0, mv[1]) * .10, 1.0), key = 'f' + s, other = s === 'L' ? 'fR' : 'fL', hand = s === 'L' ? 'hL' : 'hR';
          if (f) { let p = f.p; const h = hold(key, p, {far: .24, time: quick(.24), lift: .10, n: W, free: !moving(other, hand)}); const t = add(toModel(h.p), add(mul(face, .075 * tall / 1), [0, L[s].ankle * .4, 0])); at = mix(at, t, off); tip = slerp(tip, qm(ax([0, 1, 0], m * .3), ax([1, 0, 0], -.35)), off); }
          else { const a = add(X[id.Hips], [m * .06 * tall, -hipY * .93, .02 * tall + .03 * tall * sin(st.t * 1.7 + m)]); at = mix(at, a, off); tip = slerp(tip, ax([1, 0, 0], .55), off); }
        }
        if (prone > 0) { const c = (st.crawl + (s === 'L' ? 0 : .5)) % 1, pull = lerp(s === 'L' ? .12 : .55, .5 + .5 * cos(c * 2 * PI), st.crawlGo), x = m * lerp(.075, .17, pull) * tall, z = lerp(-.52, -.35, pull) * tall, a = [x, low_(x, z) + .034 * tall, z]; at = mix(at, a, prone); at[1] += sin(prone * PI) * .02 * tall; leg(s, at, {toe: slerp(tip, ax([1, 0, 0], 1.95), prone), pole: nrm(mix([m * .12, 0, 1], [m * lerp(.35, 1, pull), -lerp(1, .12, pull), .25], prone))}); (st.prev = st.prev || {})[s] = sub(at, X[id.Hips]); continue; }
        if (ges?.feet) at[1] += ges.feet(m) * tall * ges.k;
        if (me.bench?.placed && me.bench.k < 1) {
          const cycle = me.bench.k * me.bench.n, u = cycle - Math.floor(cycle);
          const step = sin(PI * sat(2*u - (s === 'L' ? 0 : 1)));
          at[1] += .075 * tall * step;
          at[2] += .042 * tall * step;
        }
        leg(s, at, {toe: tip, pole: nrm([m * (.12 + (skirt ? -.04 : .22) * cr * firm + (step ? .32 : skirt ? .08 : .75) * off), 0, 1])}); (st.prev = st.prev || {})[s] = sub(at, X[id.Hips]);
      }
      cloth(before);

      // --- brazos
      const gun = weapon(off), grips = tool && hafted(tool);
      const armed = busyHand, hug = me.mode === 'ground' && firm > .9 && me.speed < 2.3 && !me.fight && !me.work && !tool && flank < .05 && prone <= 0;
      for (const s of ['L', 'R']) {
        const m = L[s].m; let w = 0, at = null, point = [0, 1, 0], palm = [0, 0, 1], curl = .1, pole;
        if (me.carryStand || pickup) {
          const reach = min(.18, .145*height) / scale;
          arm(s, [m*reach, (.54-.20*pickup)*tall, (.205+.05*pickup)*tall],
            [0,-.25,.97], [-m,0,0], me.carryStand ? 1 : min(1,me.bench.pause/.12), {curl:.55});
          continue;
        }
        if (s === grabber) {
          // La mano va a la cosa con los dedos abiertos, se cierran, y vuelve con ella al costado.
          const h = X[id.Hips], sh = X[id['UpperArm' + s]], l = L[s], far = (l.upper + l.fore) * .97, bag = J.src ? toModel(typeof J.src === 'function' ? J.src() || J.to : J.src) : J.stow === 'pecho' ? add(X[id.Chest], [m * .03 * tall, -.04 * tall, .17 * tall]) : add(h, [m * .125 * tall, .035 * tall, F_.back ? .035 * tall : .06 * tall]); let goal = toModel(J.to); const v = sub(goal, sh), n = len(v); if (n > far) goal = add(sh, mul(v, far / n));
          const p = mix(bag, goal, F_.go), up = sin(F_.go * PI) * .045 * tall * (F_.back ? 1 : .6); at = add(p, [0, up, up * .7]); const down = J.low > .35 || goal[1] < sh[1] - .22 * tall ? 1 : 0;
          arm(s, at, nrm(mix([-m * .15, -.7, .5], down ? [-m * .12, -.85, .55] : [-m * .10, -.05, 1], F_.go)), nrm(mix([-m, -.1, 0], down ? [-m * .35, -.3, -.6] : [-m * .55, -.75, 0], F_.go)), F_.k, {curl: [F_.grip * .9, F_.grip, F_.grip, F_.grip * 1.05, F_.grip * .85], pole: nrm([m * .8, -.6, -.7])}); st.hand[s] = 0; J.at = toWorld(X[id['Fingers' + s]]); J.held = F_.hold; if (F_.k > .3) continue;
        }
        if (grips?.[s] && grips[s].w > .01) { const g = grips[s]; arm(s, g.at, g.point, g.palm, g.w, {curl: g.curl, pole: g.pole, bar: true}); st.hand[s] = 0; if (s === tool.side && tool.name) lodge(tool, g); if (g.w > .6) continue; }
        // Agachado, los brazos van recogidos al frente, listos; acompañan apenas al pie contrario.
        if (sneak > 0 && armed !== s && !(s === toolHand && gun?.w > .01) && !me.cast && !(me.task && s === me.task.hand)) { const u = X[id['UpperArm' + s]], a = add(u, [m * .015 * tall, -.165 * tall, (.150 - m * beat * .045) * tall]); arm(s, a, nrm([-m * .30, .12, 1]), nrm([-m * .75, -.6, 0]), sneak, {curl: .4, pole: nrm([m * .55, -1, -.55])}); }
        if (s === toolHand && gun?.w > .01) { const g = ease_(s, gun); arm(s, g.at, g.point, g.palm, g.w, {curl: 1, pole: elbow(S, s, {...g, deep: .4}, gun.pose), deep: .4, bar: true}); st.hand[s] = 0; continue; }
        if (gun?.off && s !== toolHand && gun.off.w > .01 && swims <= 0 && sits <= 0) { const g = ease_(s, {...gun.off, pole: [m * .8, -.6, -.8]}); arm(s, g.at, g.point, g.palm, g.w, {curl: .9, pole: elbow(S, s, g, gun.pose)}); if (!(off > 0 || me.task || me.cast || me.script)) continue; }
        // Pecho a tierra: se apoya en antebrazos y codos, y el brazo que avanza es el contrario a la pierna.
        if (prone > 0) { const c = (st.crawl + (s === 'L' ? .5 : 0)) % 1, down = c < .6, k = lerp(.5, down ? 1 - c / .6 : ease(.6, 1, c), st.crawlGo), x = m * .12 * tall, z = X[id['UpperArm' + s]][2] + lerp(.03, .17, k) * tall, a = [x, low_(x, z) + (.022 + (down ? 0 : sin((c - .6) / .4 * PI) * .03 * st.crawlGo)) * tall, z]; arm(s, a, nrm([-m * .38, .02, 1]), [0, -1, 0], prone, {curl: .12, pole: nrm([m, -.22, -.3])}); if (prone > .5) continue; }
        // De lado entre dos muros: los brazos van pegados al costado, nunca por delante.
        if (flank > 0) { arm(s, add(X[id['UpperArm' + s]], [m * .055 * tall, -.32 * tall, .015 * tall]), nrm([m * .06, -1, .08]), [-m, 0, 0], flank, {curl: .15, pole: nrm([m * .5, -.2, -.3])}); if (flank > .5) continue; }
        if (swims > 0 && !(gun?.w > .01 && s === toolHand)) {
          const C = Q[id.Chest], u = X[id['UpperArm' + s]], l = L[s].upper + L[s].fore, c = st.stroke, go = st.flow, K = st.crol, a1 = c * 2 * PI + (s === 'L' ? 0 : PI) * .0, scull = [m * (.50 + .20 * sin(a1)) * l, -.42 * l + .04 * l * cos(a1 * 2), (.62 - .10 * sin(a1)) * l], pull = ease(.08, .40, c) * (1 - ease(.40, .52, c)), tuck = ease(.34, .50, c) * (1 - ease(.54, .80, c)), front = [-m * .02 * l, .93 * l, .10 * l], out = [m * .62 * l, .50 * l, .34 * l], chin = [-m * .10 * l, .22 * l, .44 * l]; let b_ = mix(mix(front, out, pull), chin, tuck);
          const th = ((c + (s === 'L' ? 0 : .5)) % 1) * 2 * PI, over_ = th > PI, cr_ = [m * (over_ ? .28 : .06) * l, cos(th) * .92 * l, sin(th) * (over_ ? .50 : .80) * l]; const dive = add(u, rot(C, mix(b_, cr_, K))), float_ = add(u, scull), p1 = nrm(mix([m * .75, -.05, .65], rot(C, mix(mix([0, 1, .05], [m * .3, .5, .8], pull), over_ ? [0, .3, .5] : [0, .25, .95], K)), go)), q1 = nrm(mix([0, -1, 0], rot(C, mix(mix([0, 0, 1], [m * .3, -.9, .3], pull), [0, -.8, .4], K)), go));
          arm(s, mix(float_, dive, go), p1, q1, swims, {curl: .12, pole: nrm(mix([m, -.35, -.35], rot(C, [m * 1, K > .5 && over_ ? .2 : -.15, over_ ? -.8 * K : -.35]), go))}); st.hand[s] = 0; continue;
        }
        if (sits > 0) {
          // Con la mesa puesta, cada mano va a su plato, su taza o su lado de la mesa (fh-mundo-vajilla).
          const set = laid <= 0 && me.mesa ? me.mesa.hands(s, m, {toModel, head: X[id.Head], turn: v => rot(Q[id.Head], v), tall, scale, palm: L[s].palm, t: st.t + offset}) : null;
          if (set) { arm(s, set.at, set.point, set.palm, sits, {curl: set.curl, pole: nrm(set.pole)}); st.hand[s] = 0; me.mesa.placed(s, sub(add(X[id['Hand' + s]], mul(rot(Q[id['Hand' + s]], L[s].point), L[s].palm * .55 * 1.6)), set.at), {toWorld, dirWorld, scale, pinch: () => pinch(s)}); continue; }
          const h = X[id.Hips], act = me.rest.act; let a, p = [-m * .12, -.12, 1], q_ = [0, -1, 0], c = .35, w_ = sits, pole_ = [m * .8, -.8, -.4]; if (act === 'come' || act === 'bebe') {
            const t = (st.t * .30 + (me.rest.beat || 0)) % 1, main = s === 'R', lift_ = main ? ease(.10, .26, t) * (1 - ease(.40, .56, t)) : 0, plate = add(h, [m * .12 * tall, .175 * tall, .235 * tall]), mouth = add(X[id.Head], [m * .035 * tall, -.005 * tall, .095 * tall]); a = mix(plate, mouth, lift_); p = nrm(mix([-m * .35, 0, 1], [-m * .55, .75, .15], lift_)); q_ = nrm(mix([0, -1, 0], [-m * .4, 0, -1], lift_)); c = main ? .8 : .4;
          } else if (floor_) { const k = X[id['Shin' + s]]; a = add(k, [-m * .015 * tall, .045 * tall, -.005 * tall]); p = [-m * .35, -.25, 1]; c = .3; pole_ = [m, -.7, -.2]; } else a = add(h, [m * .072 * tall, .060 * tall, .165 * tall]);
          // Al bajar o al tenderse, las manos van al asiento o al suelo, un poco atrás de la cadera, y cargan el peso.
          const down = max(floor_ ? sin(ease(.25, 1, sits) * PI) * (1 - laid) : sin(sits * PI) * .6, laid > 0 && laid < 1 ? ease(0, .22, laid) * (1 - ease(.62, .95, laid)) : 0); if (laid > 0) { const L0 = add(h, [m * .045 * tall, .095 * tall, -.115 * tall]), v = ease(.55, 1, laid); a = mix(a, L0, v); p = mix(p, [-m, .1, .35], v); q_ = [0, -1, 0]; c = .3; pole_ = mix(pole_, [m, -.2, .1], v); }
          if (down > 0) { const g = me.rest.seat.h / scale, spot = [h[0] + m * (floor_ ? .17 : .135) * tall, g + .022 * tall, h[2] - (floor_ ? .13 : .07) * tall - .05 * laid * tall]; a = mix(a, spot, down); p = mix(p, [m * .35, -.15, floor_ ? -.4 : .6], down); q_ = [0, -1, 0]; c = lerp(c, .06, down); pole_ = mix(pole_, [m * .6, .15, -1], down); }
          { const W = st.lap[s], to = sub(a, h), v = W && st.t - W.t < .12 ? mix(W.v, to, min(1, dt * 11)) : to; st.lap[s] = {t: st.t, v}; a = add(h, v); } arm(s, a, nrm(p), q_, w_, {curl: c, pole: nrm(pole_)}); st.hand[s] = 0; continue;
        }
        if (step && off > 0) {
          // Las manos van por los largueros y los pies hacen el trabajo. Mano y pie contrarios cambian juntos. Con el arma en la mano, la otra recorre todo el paso.
          const B = max(2, Math.round((stride() > 1 ? .84 : 1.0) * H / RUNG)), one = !!busyHand, g = rung(one ? .25 : s === 'L' ? 0 : .5, one ? B : s === 'L' ? B : B - 1), slide = me.slide, x = step.w / 2 + .012, y = slide ? me.pos[1] + .86 * H : min(g.y, step.y1 + step.rails - .06);
          w = off; at = add(toModel([step.at[0] + side[0] * m * x, y, step.at[1] + side[2] * m * x]), add(mul(face, (.012 + (slide ? 0 : .05 * g.out)) * tall), [m * (slide ? 0 : .05 * g.out) * tall, 0, 0])); point = nrm(add(mul(face, -1), [-m * .15, .30, 0])); palm = [-m, 0, 0]; curl = slide ? .7 : 1 - .75 * g.out; pole = nrm([m * .85, -1, -.2]); st.hand[s] = 0;
        } else if (me.task && s === me.task.hand && st.door > 0) {
          // Puerta: la mano toma la manija y la acompaña mientras la hoja gira, hasta donde llega el brazo.
          const T = me.task, h = toModel(T.hold || T.door.handle(T.s)), sh = X[id['UpperArm' + s]], l = L[s], far = len(sub(h, sh)) / (l.upper + l.fore), d = nrm([h[0] - sh[0], 0, h[2] - sh[2] + .02 * tall]); w = st.door * T.grip * (1 - ease(1.3, 1.8, far)); at = h; if (T.force || T.threw) { at = add(h, [0, (T.force ? .16 : .05) * tall, 0]); point = nrm([m * .15, 1, .2]); palm = d; curl = .05; } else { point = nrm(add(d, [-m * .25, .1, 0])); palm = [0, -1, 0]; curl = .8; const f = T.flat || 0; if (f > 0) { point = nrm(mix(point, [m * .15, 1, .25], f)); palm = nrm(mix(palm, d, f)); curl = lerp(.8, .05, f); } } pole = nrm([m * .7, -1, -.4]);
        } else if (W && off > 0 && !(me.mode === 'climb' && st.climb < .02)) {
          if (scaling && me.mode === 'climb') {
            const D = me.armful * .46, dir = scaling.dir; let h = grab('h' + s, j => { const x = m * .19 + dir[0] * D * .5 + j[0] * .06 * H, y = grasp - .02 * H - D * .8 + dir[1] * D + (j[1] - .5) * .05 * H, r = onWall(x, y) || onWall(x, y - .3) || onWall(x, .7 * H); if (!r) return null; const g = space.floorAt(r.p[0] - W[0] * .12, r.p[2] - W[2] * .12, me.pos[1] + y + .16); r.rim = g.n[1] > .6 && g.y > r.p[1] - .02 && g.y < me.pos[1] + y + .16; st.rim = st.rim || {}; st.rim[s] = r.rim; return r.rim ? [r.p[0], g.y, r.p[2]] : r.p; }, s === 'L' ? 'hR' : 'hL', .10, W);
            if (h) { const air = h.u < 1 ? sin(h.u * PI) : 0; w = off; at = toModel(h.p); if (st.rim[s]) { at = add(at, [0, .012 * tall, 0]); point = nrm(add(mul(face, -1), [0, .25, 0])); palm = [0, -1, 0]; curl = .75; } else { at = add(at, mul(face, .018 * tall)); point = nrm(add([m * .12, 1, 0], mul(face, -.15))); palm = mul(face, -1); curl = .5 - .4 * air; } pole = nrm([m * .8, -.75, -.35]); st.hand[s] = 0; }
          } else {
          const key = 'h' + s, other = s === 'L' ? 'hR' : 'hL', foot = s === 'L' ? 'fL' : 'fR'; let p, rim = false, hung = me.mode === 'hang'; // donde acaba la pared, la mano toma la orilla
          if (hung) p = [wall.p[0] + side[0] * m * .21, wall.top, wall.p[2] + side[2] * m * .21]; else { const hi = (s === 'L' ? 1.02 : .94) * H + max(-.05, mv[1] * .16), high = onWall(m * .22, hi), r = high || onWall(m * .22, hi - .3) || onWall(m * .22, .7 * H); if (r) { p = r.p; if (!high || mv[1] > 0) { const g = space.floorAt(p[0] - W[0] * .12, p[2] - W[2] * .12, me.pos[1] + hi + .16); if (g.n[1] > .6 && g.y > p[1] - .02 && g.y < me.pos[1] + hi + .16) { p = [p[0], g.y, p[2]]; rim = true; } } } }
          if (p) { const h = hold(key, p, {far: hung ? .13 : rim ? .06 : .27, time: hung ? .2 : quick(.26), lift: hung ? .05 : .13, n: W, free: !moving(other, hung ? '' : foot)}); w = off; at = toModel(h.p); if (hung || rim) { at = add(at, [0, .012 * tall, 0]); point = nrm(add(mul(face, -1), [0, .25, 0])); palm = [0, -1, 0]; curl = .75; } else { at = add(at, mul(face, .018 * tall)); point = nrm(add([m * .12, 1, 0], mul(face, -.15))); palm = mul(face, -1); curl = .45; } pole = nrm([m * .8, -.7, -.35]); st.hand[s] = 0; } }
        } else if (me.script?.kind === 'pasar' && me.script.plant && st.script > 0) {
          // De lado: una mano firme sobre la barda, la otra abre el equilibrio.
          const u = me.script.u, h = toModel(me.script.hands[s]), f = dirModel(me.script.n); const A = me.script.arc; if (s === me.script.plant) { w = st.script * ease(0, A.up + .10, u) * (1 - ease(A.mid + .20, A.mid + .36, u)); at = add(h, [m * .01 * tall, .010 * tall, 0]); point = nrm(add(mul(f, -1), [m * .75, .02, 0])); palm = [0, -1, 0]; curl = .08; pole = nrm([m, .15, -.55]); }
          else { const up = ease(A.up, A.mid, u) * (1 - ease(A.mid + .06, .95, u)); w = st.script * up * .85; at = add(X[id['UpperArm' + s]], mul(nrm(mix([m * .5, -.2, .8], [m * .7, .45, .35], up)), (L[s].upper + L[s].fore) * .82)); point = nrm([m * .7, .5, .4]); palm = [0, -1, 0]; curl = .2; pole = nrm([m * .4, -1, -.3]); }
        } else if (me.script?.hands && st.script > 0) {
          const u = me.script.u, late = me.script.hands2 && u > .55, h = (() => { const to = toModel((late ? me.script.hands2 : me.script.hands)[s]), was = me.script.held && !me.script.rev && u < .14 && st.from?.o === me.script && st.from[s]; return was ? add(mix(toModel(was), to, ease(0, .14, u)), mul(dirModel(me.script.n), sin(u / .14 * PI) * .05 * tall)) : to; })(), quick = me.script.kind === 'pasar', rail = me.script.hands.rail; w = st.script * (me.script.held || me.script.rev ? 1 : ease(0, .14, u)) * (1 - ease(quick ? .56 : .60, quick ? .78 : .76, u)) * (quick && s === 'R' && me.script.rise < .7 * H * .62 ? .25 : 1); if (me.script.hands2) w = st.script * ease(0, .14, u) * sat(late ? (u - .62) / .14 : (.42 - u) / .1); at = add(h, [0, .012 * tall, 0]); if (/^(subir|trepar)$/.test(me.script.kind)) at[0] = m * max(m * at[0], m * X[id['UpperArm' + s]][0] * 1.05); /* quien es ancho apoya las manos a lo ancho */ const f = mul(dirModel(me.script.n), late ? -1 : 1); point = nrm(add(mul(f, -1), [m * .25, .05, 0])); palm = rail ? [-m, 0, 0] : [0, -1, 0]; curl = rail ? 1 : u < .3 ? .6 : .1; pole = nrm([m * .45, lerp(-.5, .1, ease(.25, .5, u)), -1]);
        } else if (me.cast && (s === castSide() || me.cast.how === 'dos')) {
          const u = me.cast.t / me.cast.dur, back = ease(0, .3, u), out = ease(.36, .5, u), sh = X[id['UpperArm' + s]], l = L[s], full = l.upper + l.fore, d = nrm(sub(toModel(me.cast.to), sh)), how = me.cast.how, high = how === 'cielo' || me.cast.up && how !== 'voz', lifted = high ? [0, 1, .25] : d, far = how === 'voz' ? add(sh, [-m * .06 * tall, .06 * tall, .24 * tall]) : add(sh, mul(nrm(lifted), full * (how === 'toque' ? .72 : .93))), near = how === 'voz' ? add(sh, [-m * .13 * tall, .07 * tall, .11 * tall]) : how === 'toque' ? add(sh, [m * .04 * tall, -.16 * tall, .10 * tall]) : add(sh, [m * (how === 'dos' ? -.06 : .10) * tall, (how === 'dos' ? -.08 : .02) * tall, .10 * tall]); w = ease(0, .22, u) * (1 - ease(.78, 1, u)); at = mix(near, far, out); point = nrm(mix([m * .2, .9, .3], high ? [0, .8, .4] : how === 'toque' ? d : [0, .85, .35], out)); palm = nrm(mix([0, 0, 1], how === 'voz' ? [-m, 0, .2] : d, out)); curl = lerp(.35 * back, how === 'voz' ? .25 : .05, out); pole = nrm([m * .8, -1, -.3]);
        } else if (me.work && !O?.MOVES[me.work] && firm > .5 && armed !== s) {
          // Trabajar con las manos: martillar, amasar, cavar, pescar, ofrecer, rezar.
          const W1 = me.work, t = st.t, h = X[id.Chest], l = L[s], sh = X[id['UpperArm' + s]], main = s === 'R'; w = firm; curl = .7; pole = nrm([m * .8, -.9, -.4]);
          if (W1 === 'forja' && main || W1 === 'cava') { const u = (t * (W1 === 'forja' ? .95 : .55)) % 1, hit = u < .5 ? ease(0, .5, u) : 1 - ease(.5, .66, u); at = mix([m * .05 * tall, .52 * tall, .26 * tall], [m * .13 * tall, .84 * tall, .16 * tall], hit); if (W1 === 'cava') { at = add(at, [main ? 0 : -m * .05 * tall, main ? 0 : -.10 * tall, .04 * tall]); } point = nrm(mix([0, -.35, 1], [0, 1, .2], hit)); palm = [-m, 0, 0]; curl = 1; }
          else if (W1 === 'forja') { at = [m * .07 * tall, .50 * tall, .27 * tall]; point = [0, -.1, 1]; palm = [-m, 0, 0]; curl = 1; }
          else if (W1 === 'amasa') { const k = .5 + .5 * sin(t * 3.6 + (main ? 0 : .6)); at = [m * .065 * tall, (.585 - .015 * k) * tall, lerp(.17, .27, k) * tall]; point = nrm([-m * .2, -.35, 1]); palm = [0, -1, 0]; curl = .3; }
          else if (W1 === 'pesca') { at = main ? [m * .04 * tall, .60 * tall, .20 * tall] : [m * .02 * tall, .66 * tall, .30 * tall]; at[1] += sin(t * .8) * .008 * tall; point = nrm([0, .3, 1]); palm = [-m, 0, 0]; curl = 1; }
          else if (rito) {
            at = [m*(.012+rito.abre)*tall, rito.altura*tall, (.16+.045*rito.inclina)*tall];
            point = nrm([m*rito.abre*2, 1, .35+rito.abre*3]);
            palm = nrm([-m, rito.abre*4, 0]);
            curl = .12*(1-rito.junta);
          }
          // Encender velas, acomodar cosas en un estante: una mano sube, la otra espera. Limpiar: la palma da vueltas sobre la mesa.
          else if (W1 === 'cuida') { const v = (t * .22 + (main ? 0 : .5)) % 1, k = ease(.05, .3, v) * (1 - ease(.55, .8, v)); at = mix([m * .08 * tall, .56 * tall, .16 * tall], [m * .05 * tall, .78 * tall, .27 * tall], k); point = nrm([0, .2 + .4 * k, 1]); palm = nrm([-m, -.3, 0]); curl = .55; }
          else if (W1 === 'limpia') { const v = t * 4.2; if (main) { at = [(.03 + .06 * sin(v)) * tall, .575 * tall, (.23 + .035 * cos(v)) * tall]; point = nrm([-.3, -.15, 1]); palm = [0, -1, 0]; curl = .25; } else { at = [m * .12 * tall, .575 * tall, .17 * tall]; point = nrm([0, -.2, 1]); palm = [0, -1, 0]; curl = .2; } }
          else if (W1 === 'ofrece') { const k = ease(.1, .3, (t * .16 + (main ? 0 : .5)) % 1) * (1 - ease(.55, .75, (t * .16 + (main ? 0 : .5)) % 1)); at = mix([m * .10 * tall, .575 * tall, .17 * tall], [m * .17 * tall, .66 * tall, .25 * tall], k); point = nrm([m * .3 * k, -.2 + .3 * k, 1]); palm = nrm(mix([0, -1, 0], [-m * .2, 1, 0], k)); curl = .2; }
          else { const k = ease(.2, .35, (t * .23 + (main ? 0 : .4)) % 1) * (1 - ease(.5, .7, (t * .23 + (main ? 0 : .4)) % 1)); w = k * firm; at = [m * .12 * tall, (.60 + .05 * sin(t * 5)) * tall, .20 * tall]; point = nrm([-m * .1, .35, 1]); palm = nrm([-m * .5, .8, 0]); curl = .25; }
          st.hand[s] = 0;
        } else if (ges?.[s]?.p) {
          // El codo y la muñeca salen del destino de la mano; far: la mano va al otro lado del cuerpo.
          const g = ges[s], from = X[id[g.from]], o = g.far ? g.p[0] : m * g.p[0]; w = ges.k; at = add(from, [o * tall, g.p[1] * tall, g.p[2] * tall]); point = nrm(g.point); palm = nrm(g.palm); curl = g.curl; pole = nrm(g.pole); st.hand[s] = 0;
          arm(s, at, point, palm, w, {curl, pole}); continue;
        } else if (hug && armed !== s) {
          // Cerca de una pared, la mano la busca y se queda en ella un paso.
          const ch = .73 * H * (1 - .33 * cr), o = [me.pos[0], me.pos[1] + ch, me.pos[2]], d = nrm(dirWorld([m, 0, .55])), f = dirWorld([0, 0, 1]), r1 = space.ray(o, d, .74), r2 = me.speed < .3 ? space.ray([o[0] + dirWorld([m, 0, 0])[0] * .16, o[1], o[2] + dirWorld([m, 0, 0])[2] * .16], f, .55) : null, r = r1 && r2 ? (r1.t < r2.t ? r1 : r2) : r1 || r2, good = r && abs(r.n[1]) < .5 && r.t > .16; st.hand[s] = toward(st.hand[s], good ? 1 : 0, dt * (good ? 3.6 : 5)); if (good) { st.near = st.near || {}; const h = hold('h' + s, r.p, {far: .34, time: .3, lift: .10, n: r.n}); st.near[s] = {p: h.p, n: r.n}; } const v = st.near?.[s]; if (v && st.hand[s] > 0) { w = ease(0, 1, st.hand[s]) * .92; const n = dirModel(v.n); at = add(toModel(v.p), mul(n, .016 * tall)); point = nrm(add([0, .9, .35], mul(n, -.2))); palm = mul(n, -1); curl = 0; pole = nrm([m * .7, -1, -.4]); }
        } else st.hand[s] = toward(st.hand[s], 0, dt * 5);
        if (w > .01 && at) { arm(s, at, point, palm, w, {curl, pole}); continue; }
        if (armed !== s && hands[s] && !me.fight && !me.aloft && Gesto) { const only = ges?.[s] && !ges[s].p ? ges[s].curl : null, soft = Gesto.loose(st.t + offset, m, me.speed, me.afraid || 0); fingers(s, only ? soft.map((c, i) => lerp(c, only[i], ges.k)) : soft, .8 * firm); }
        // Sin nada que tocar: brazos para el equilibrio, el salto y la caída.
        st.arms = max(me.balance * firm, st.air); if (st.arms > .01) { const up = sat(me.vel[1] / 4), bal = me.balance * firm, sw = sin(st.t * 3.1 + m) * .08 * bal, d = st.air > bal ? [m * .62, -.25 + .75 * up + .25 * sat(-me.vel[1] / 6), .42 - .2 * up] : [m, -.02 + sw * m, .06], u = nrm(d), l = L[s], at = add(X[id['UpperArm' + s]], mul(u, (l.upper + l.fore) * (st.air > bal ? .8 : .96))); arm(s, add(at, mul(u, l.palm)), u, [0, -1, 0], st.arms * (armed === s ? .55 : .9), {curl: armed === s ? 1 : .1, pole: [0, -1, -.35]}); }
      }
      for (const s of ['L', 'R']) {
        // Cuando una mano deja lo que hacía de golpe, el brazo vuelve a la animación en un instante, no de un cuadro al otro.
        const W = st.reach[s], all = ['UpperArm' + s, 'Forearm' + s, 'Hand' + s]; if (W) { const w = W.t === st.t ? W.w : 0, k = W.q ? max(w, (W.k || 0) - dt * 5) : w; if (k > w + .02) { const v = ease(0, 1, (k - w) / (1 - w)); all.forEach((n, i) => put(id[n], slerp(q(id[n]), W.q[i], v))); chain([...all, 'Fingers' + s, 'Thumb' + s]); } W.k = k; W.q = all.map(n => q(id[n])); }
        forearm(s, true);
      }
      b.rig.gear = gun?.pose || away() ? gear : null; if (b.scabbard) b.scabbard.node.visible = !away(); if (b.sheath?.colors?.shield && away() !== !!st.bare) { st.bare = away(); (b.shieldOff ||= shieldOff(b))(st.bare); } busy = false;
    }
    /* La herramienta: qué trae en las manos y en qué va el movimiento. Al cambiar de tarea pasa de una postura a la otra sin saltos;
     * para sacarla o guardarla, la mano va primero a la espalda. */
    const LOOSE = {lean: 0, twist: 0, dip: 0};
    function haft(free) {
      if (!O) return null; const T = st.tool = st.tool || {name: null, k: 0, key: '', t: 0, blend: 1, was: null, now: null, stance: 0}, bare = !(me.armed && me.draw > 0) && !me.cast, want = free && bare && ['ground', 'air'].includes(me.mode) && me.tool || null, M = me.bash ? O.BASH : O.MOVES[me.work] || null, works = !!M && free && bare && (!me.bench || me.bench.k === 1 && !me.bench.down) && (me.bash ? !!T.name : !M.tool || M.tool === T.name);
      if (T.name !== want) { T.k = max(0, T.k - dt * 3.4); if (T.k <= 0) { T.name = want; T.now = null; T.key = ''; } } else if (T.name || works) T.k = min(1, T.k + dt * 2.8); else T.k = max(0, T.k - dt * 3.4); if (!T.name && !works && T.k <= 0) { me.toolAt = null; T.now = null; T.key = ''; return null; }
      const D = O.TOOLS[T.name], key = me.bash ? 'golpe' + me.bash.id : works ? me.work : D ? D.carry : T.key; if (key !== T.key) { T.was = T.now; T.key = key; T.t = 0; T.blend = T.was ? 0 : 1; T.u = 0; } T.t += works && !M.once && !me.bash && !me.bench && !me.pour && !me.pull && key !== 'pesca' ? dt * (1 + .06 * sin(T.t * .9 + beat)) : dt; T.blend = min(1, T.blend + dt / (me.bash ? .15 : .5));
      let raw; if (works) { const u0 = T.u || 0, u = M.once || me.bash ? min(.999, T.t / M.T) : T.t / M.T % 1; T.u = u; raw = M.at(u, T.t, T.name, me); if (M.hit !== undefined && (u0 < M.hit && u >= M.hit) && T.k > .8) T.struck = M.fx || 'golpe'; T.pours = M.pour && u > M.pour[0] && u < M.pour[1] || M.spark && u > M.spark[0] && u < M.spark[1] ? M.fx : null; } else { raw = D ? (O.CARRY[T.name] || O.CARRY[D.carry])(D) : T.now?.raw || {p: [-.15, .45, .05], d: [0, 1, 0], e: [0, 0, 1]}; T.pours = null; if (D?.left) raw = {...raw, p: [-raw.p[0], raw.p[1], raw.p[2]], side: -(raw.side || 0), twist: -(raw.twist || 0)}; if (D) raw = carried(raw, D); }
      if (works && !me.bash) focus(raw, M, D); else T.focus = null;
      if (works && key === 'forja' && me.bench?.work === key) {
        const gap = me.bench.distance, y = me.bench.top - P[1];
        const lift = sat((raw.p[1] - .485) / .265);
        // El centro de la cara del martillo está a 24 cm del puño y sobresale 9.6 cm.
        const hit = [-.012 / height, (y + .143) / height, (gap - .235) / height];
        raw.p = mix(hit, [-.13,.80,.14], lift);
        // Sujetar la barra por el otro extremo de las tenazas, con la punta sobre el yunque.
        raw.p2 = [.11, (y + .065) / height, .145];
        raw.d2 = nrm([-.11 * height, -.045, gap - .145 * height]);
        raw.lean = min(.6, max(.18, .34 + (.48 - y / height))) + (raw.rock || 0) - .04 * lift;
        raw.advance = raw.lean * .11 + .058;
        raw.dip += max(0, .515 - y / height);
      }
      // El tronco mide lo mismo para todos: el golpe cae a su altura y a la distancia a la que uno se para, sea enano o goliat.
      if (works && key === 'lena') { const near = sat(1 - abs(raw.d[1]) * 1.6) * sat(raw.d[2] * 3), w = near * near * (3 - 2 * near); raw.p = [raw.p[0], raw.p[1] + (.66 / height - .66 / 1.7) * w, raw.p[2] + (max(.95, height * .61) / height - .97 / 1.7) * w]; }
      // Servir en una taza de verdad: la boca de la jarra va justo encima (fh-mundo-vajilla dice dónde está).
      if (works && key === 'sirve' && me.pour) {
        const u = T.u, k = ease(.10, .33, u) * (1 - ease(.70, .90, u)), g = mul(toModel(me.pour), 1 / tall), v = add(mul(raw.d, .11), mul(raw.e, .24));
        raw.p = mix(raw.p, sub(g, mul(v, 1 / 1.7)), k); raw.lean += k * min(.30, max(0, (g[2] - .30) * .9)); raw.twist += k * max(-.25, min(.25, g[0] * .6));
      }
      if (works && (key === 'limpia' || key === 'amasa')) {
        // El trapo y el rodillo siguen la tapa, independientemente de la escala del cuerpo.
        const top = contact(P[0] + sy*.46, P[2] + cy*.46, me.pos[1] + 1.12);
        if (top && top.y > me.pos[1] + .65 && top.n[1] > .95) {
          const edge = space.ray([P[0], top.y - .025, P[2]], [sy, 0, cy], .6);
          if (edge) {
            const y = (top.y - P[1]) / height;
            // Acercar el tronco y flexionar las rodillas si la mesa queda baja.
            raw.lean = min(.55, max(.12, .37 + (.60 - y))) + (raw.rock || 0);
            raw.dip = min(.13, raw.dip + max(0, .635 - y));
            raw.advance = min(.12, raw.lean * .11 + .055);
            const stroke = raw.p[2] - (key === 'limpia' ? .195 : .165);
            const z = (edge.t + .055) / height;
            raw.p = [raw.p[0], y + (key === 'limpia' ? .018 : .03), z + stroke];
            if (raw.q) raw.q = [raw.q[0], y + .018, z];
          }
        }
      }
      const met = T.name === 'rodillo' ? 1 / height : 1 / 1.7, next = {raw, p: raw.p, d: raw.d, e: raw.e, advance: raw.advance || 0, lean: raw.lean || 0, twist: raw.twist || 0, dip: raw.dip || 0, side: raw.side || 0, turn: raw.turn || 0, hinge: raw.hinge || 0, nod: raw.nod || 0, s: raw.s || 0, q: raw.l !== undefined ? add(raw.p, mul(raw.d, raw.l * met)) : raw.q || [.15, .45, .05], pd: raw.asa || raw.palo === 'z' ? raw.e : raw.palo ? nrm(cross(raw.d, raw.e)) : raw.d, asa: raw.asa || 0, qd: raw.asa ? mul(raw.e, -1) : raw.cruz ? nrm(cross(raw.d, raw.e)) : raw.qd || raw.d, qw: raw.l !== undefined || raw.q || raw.hug ? 1 : 0, p2: raw.p2 || null, d2: raw.d2, e2: raw.e2}, a = T.was, b = T.blend < 1 && a ? ease(0, 1, T.blend) : 1;
      T.now = b < 1 ? {...next, p: mix(a.p, next.p, b), d: nrm(mix(a.d, next.d, b)), e: nrm(mix(a.e, next.e, b)), advance: lerp(a.advance, next.advance, b), lean: lerp(a.lean, next.lean, b), twist: lerp(a.twist, next.twist, b), dip: lerp(a.dip, next.dip, b), side: lerp(a.side, next.side, b), turn: lerp(a.turn, next.turn, b), hinge: lerp(a.hinge, next.hinge, b), nod: lerp(a.nod, next.nod, b), s: lerp(a.s, next.s, b), q: mix(a.q, next.q, b), qd: nrm(mix(a.qd, next.qd, b)), pd: nrm(mix(a.pd, next.pd, b)), asa: lerp(a.asa, next.asa, b), qw: lerp(a.qw, next.qw, b)} : next;
      // Si el mango pasa del hombro al suelo, rodear el costado en vez de invertirlo de golpe.
      if (b < 1 && D?.two && !raw.hug) {
        const n = T.now;
        const arcWeight = ease(.25, .93, -dot(a.d, next.d));
        if (arcWeight > 0) {
          const via = nrm(cross(a.d, [1, 0, 0]));
          const middle = via[2] < 0 ? mul(via, -1) : via;
          n.d = nrm(add(mix(a.d, next.d, b), mul(middle, arcWeight * 4 * b * (1 - b))));
        }
        if (raw.l !== undefined) {
          n.q = add(n.p, mul(n.d, lerp(a.raw.l ?? raw.l, raw.l, b) * met)); // al cambiar de postura la mano corre por el mango, no brinca
          n.qd = raw.asa ? mul(n.pd, -1) : raw.cruz ? nrm(cross(n.d, n.e)) : n.d; // el puño en D se toma por su travesaño, con la palma encima
        }
      }
      T.stance = toward(T.stance, works && !raw.feet && (D?.two || M.tool2) && !raw.hug && !me.rest ? 1 : 0, dt * 2.5); T.side = D?.left ? 'L' : 'R'; T.lean = T.now.lean; T.twist = T.now.twist; T.dip = T.now.dip; T.adv = T.now.advance || 0; alcanza(T, works); return T;
    }
    /* Las manos mandan: si un puño del mango queda lejos del hombro, el cuerpo se dobla en la cadera, flexiona las rodillas o gira lo justo para llegar,
     * como haría cualquiera. Así un enano y un goliat usan la misma técnica con sus propias medidas. */
    const abrazo = (p, k, m) => [p[0] + m * k, p[1] - .03 * sat((p[1] - .2) / .2) + .03 * (1 - sat((p[1] - .2) / .2)), p[2] - .035]; // las manos en los costados de la caja, hacia uno
    const rama = {}; for (const s of ['L', 'R']) { const c = []; for (let i = id['UpperArm' + s]; i !== id.Hips && i >= 0; i = parent[i]) c.unshift(i); rama[s] = c; }
    function alcanza(T, works) {
      const N = T.now, D = T.ajuste = T.ajuste || [0, 0, 0, 0]; if (!works || !N.raw.feet) { for (let i = 0; i < 4; i++) D[i] *= exp(-dt * 6); if (N.raw.feet || Math.abs(D[0]) > .002) aplica(); return; }
      const top = [1.35, .27, .12, .7], low = [-.3, -.03, -.16, -.7], base = [N.lean, N.dip, N.advance || 0, N.twist], off = T.side === 'R' ? 'L' : 'R', hug = N.raw.hug, H = hug ? {L: mul(abrazo(N.p, hug, 1), tall), R: mul(abrazo(N.p, hug, -1), tall)} : {[T.side]: mul(N.p, tall), [off]: mul(N.q, tall)}, w = [1, .16, .35, .8];
      const falta = d => { const e = base[0] + d[0], y = base[3] + d[3], yaw = N.turn, z = (base[2] + d[2] - e * .15) * tall, h0 = [(N.side || 0) * tall + sin(yaw) * z, hipY - (base[1] + d[1]) * tall, cos(yaw) * z], q0 = qm(ax([0, 1, 0], yaw), euler(e * .70, y * .25, 0)), q1 = qm(q0, euler(e * .18, y * .40, 0)), q2 = qm(q1, euler(e * .12, y * .35, 0)), out = []; lejos = [0, 0, 0];
        for (const s of ['L', 'R']) { if (s === off && N.qw < .5) { out.push(0); continue; } let p = h0, q = q0; for (const i of rama[s]) { p = add(p, rot(q, home[i])); q = i === id.Spine ? q1 : i === id.Chest ? q2 : q; } const v = sub(H[s], p), n = len(v), A = (L[s].upper + L[s].fore) * .97 + L[s].palm * .75; const far = max(0, n - A); out.push(far / tall); if (far > 0) lejos = add(lejos, mul(v, -.6 * far / n)); } return out; }; let lejos = [0, 0, 0];
      const antes = [...D], paso = [5, .9, .9, 4]; for (let i = 0; i < 4; i++) D[i] *= exp(-dt * 3);
      for (let n = 0; n < 2; n++) {
        const f = falta(D); if (f[0] + f[1] < .003) break; const J = [0, 1, 2, 3].map(i => { const d = [...D], h = .01; d[i] += h; const g = falta(d); return [(g[0] - f[0]) / h, (g[1] - f[1]) / h]; });
        // Mínimos cuadrados amortiguados: el menor cambio de postura que acerca las dos manos a la vez.
        let a = 1e-3, b = 0, c = 1e-3; for (let i = 0; i < 4; i++) { const x = J[i][0] * w[i], y = J[i][1] * w[i]; a += x * x; b += x * y; c += y * y; } const det = a * c - b * b || 1, x = -(c * f[0] - b * f[1]) / det, y = -(a * f[1] - b * f[0]) / det;
        for (let i = 0; i < 4; i++) D[i] = max(low[i] - base[i], min(top[i] - base[i], D[i] + max(-.25, min(.25, w[i] * w[i] * (J[i][0] * x + J[i][1] * y)))));
      }
      for (let i = 0; i < 4; i++) D[i] = antes[i] + max(-paso[i] * dt, min(paso[i] * dt, D[i] - antes[i])); // el cuerpo nunca brinca para llegar
      // Lo que ni así se alcanza lo cede la herramienta: se acerca unos centímetros al cuerpo.
      falta(D); T.cede = mix(T.cede || [0, 0, 0], mul(lejos, 1 / tall), min(1, dt * 12)); T.now = {...N, p: add(N.p, T.cede), q: add(N.q, T.cede)};
      aplica(); function aplica() { T.lean = N.lean + D[0]; T.dip = N.dip + D[1]; T.adv = (N.advance || 0) + D[2]; T.twist = N.twist + D[3]; }
    }
    // Ningún cuerpo trabaja al mismo compás exacto que otro.
    const beat = height * 97 % (PI * 2);
    // Lo que se carga camina con el cuerpo: el brazo va con el pie contrario, lo que cuelga se columpia y lo que va al hombro rebota.
    function carried(raw, D) {
      const T = st.tool, go = min(1, me.speed), step = st.zancada * (D.left ? -1 : 1) * go, w = go > .2 ? sin((me.stride || st.t * me.speed * 2.4) * 2) * .006 * go : 0, arm = raw.own ? raw.arm : {mano: .20, cuelga: .15, hombro: .035, brazos: 0}[D.carry] || 0;
      T.gait = lerp(T.gait || 0, step, min(1, dt * 16)); const g = T.gait, p = [raw.p[0], raw.p[1] + w + abs(g) * arm * .18, raw.p[2] + g * arm], more = {...raw, p};
      if (raw.own) { if (raw.l === undefined && !raw.hang && arm > .06) more.d = nrm([raw.d[0], raw.d[1] + g * arm, raw.d[2]]); if (raw.mece) { more.side = (raw.side || 0) + g * .02; more.twist = (raw.twist || 0) + g * .07; } if (raw.q) more.q = [raw.q[0], raw.q[1] + w, raw.q[2]]; if (raw.baston) { const tap = max(0, sin((me.stride || 0))) * .035 * go; p[1] += tap; p[2] += (tap - .01 * go) * 1.5; } }
      else if (D.carry === 'mano') more.d = nrm([raw.d[0], raw.d[1] + g * .30, raw.d[2]]);
      else if (D.carry === 'hombro') more.d = nrm([raw.d[0], raw.d[1] + w * 5, raw.d[2] - g * .10]);
      else if (D.carry === 'brazos') { more.side = g * .02; more.twist = g * .06; }
      if (raw.hang) {
        // Péndulo amortiguado: se atrasa al arrancar, se adelanta al frenar y se asienta solo.
        const H = T.sway = T.sway || {a: 0, v: 0, z: p[2], s: me.speed, u: 0}, u = (p[2] - H.z) * height / max(dt, .004), push = max(-9, min(9, (u - H.u + me.speed - H.s) / max(dt, .004))), h = min(dt, .033); H.z = p[2]; H.u = u; H.s = me.speed;
        H.v += (-30 * H.a - 3.2 * H.v + push * 1.1) * h; H.a = max(-.45, min(.45, H.a + H.v * h)); more.d = nrm([raw.d[0], raw.d[1], H.a]); if (raw.palo !== 'x') more.e = nrm([0, -H.a, 1]); more.pd = raw.palo === 'x' ? nrm(cross(more.d, raw.e)) : 0;
      }
      return more;
    }
    // Los ojos se quedan en lo que se trabaja aunque el tronco gire y se agache.
    function focus(raw, M, D) {
      const T = st.tool, tip = r => { if (!D || r.hug || r.rest || r.over) return r.p; const t = D.tip, y = (t[1] - (r.s || 0)) / 1.7, z = t[2] / 1.7; return r.p.map((v, i) => v + r.d[i] * y + r.e[i] * z); };
      if (T.aim?.key !== T.key) T.aim = {key: T.key, at: M.hit !== undefined && key_(T.key) ? tip(M.at(M.hit, T.t, T.name, me)) : null};
      const now = tip(raw), at = T.aim.at ? mix(T.aim.at, now, raw.mira ?? .15) : now; T.focus = [atan2(at[0], max(.15, at[2])) * .8 - (raw.twist || 0) * .6 - (raw.turn || 0), max(-.35, min(.6, atan2(.92 - at[1], hypot(at[0], at[2])) * .52 - (raw.lean || 0) * .5))];
    }
    const key_ = k => k !== 'saca' && k !== 'pesca';
    // De la postura a las dos manos.
    function hafted(T) {
      const N = T.now, raw = N.raw, at = v => mul(v, tall), show = T.name || !O.TOOLS[T.name] ? ease(0, .55, T.k) : 0, main = T.side, off = main === 'R' ? 'L' : 'R', out = {}, wrap = (s, p, d, more = {}) => {
        // El codo también gira la mano: si el antebrazo tendría que torcerse mucho, el codo sube o baja lo que haga falta, como lo haría cualquiera.
        const m = L[s].m, P = at(p), sh = X[id['UpperArm' + s]], go = nrm(sub(P, sh)), W = st.codo = st.codo || {L: 0, R: 0}, pole = rot(ax(go, W[s]), raw['codo' + s] ? nrm(raw['codo' + s]) : raised(s, P, [m * .85, -.75, -.45])), h = hold_(raw.cruz && s === off ? {side: s} : null, P, d, [m, 0, .4], s, s, pole);
        const full = h.roll + W[s], lim = raw['codo' + s] ? .3 : .75, want = max(-lim, min(lim, full - max(-.45, min(.45, full)))); W[s] += max(-dt * 3, min(dt * 3, (want - W[s]) * min(1, dt * 10))); return {...h, w: show, curl: 1, pole, ...more}; }; let p = N.p; if (T.k < 1 && T.name) { const m = L[main].m; p = mix([m * .17, .50, .02], p, ease(.3, 1, T.k)); } N.at = p;
      if (raw.hug) { for (const s of ['L', 'R']) { const m = L[s].m; out[s] = {at: at(abrazo(p, raw.hug, m)), point: nrm([-m * .15, -.15, 1]), palm: [-m, 0, 0], w: show, curl: .12, pole: nrm([m, -.8, -.5])}; } return out; }
      if (raw.tray) { const m = L[main].m; out[main] = {at: at([p[0], p[1] - .010, p[2]]), point: nrm([-m * .45, .05, 1]), palm: [0, 1, 0], w: show, curl: .06, pole: nrm([m * .55, -1, -.25])}; return out; }
      const flat = raw.rest || raw.over; out[main] = wrap(main, raw.r ? add(p, mul(N.d, raw.r / (T.name === 'rodillo' ? height : 1.7))) : p, N.pd); if (N.qw > .01) out[off] = wrap(off, N.q, N.qd, {w: show * N.qw}); if (N.p2) out[off] = wrap(off, N.p2, N.d2);
      if (flat) for (const s of ['L', 'R']) if (out[s]) { const m = L[s].m; out[s].point = nrm([-m * .12, raw.over ? -.35 : -.12, 1]); out[s].palm = [0, -1, 0]; out[s].curl = raw.over ? .85 : s === main ? .35 : .12; if (raw.rest) out[s].at = add(out[s].at, [0, .012 * tall, 0]); } if (raw.open) { out[off].curl = lerp(1, .05, raw.open); out[off].palm = nrm(mix(out[off].palm, [0, -1, .2], raw.open)); } return out;
    }
    // Se asienta donde de verdad quedó el puño, para que nunca flote junto a la mano.
    function lodge(T, g) {
      const N = T.now, s = T.side, D = O.TOOLS[T.name], hug = N.raw.hug, miss = hug ? [0, 0, 0] : sub(X[id['Hand' + s]], sub(g.at, mul(rot(Q[id['Hand' + s]], L[s].point), L[s].palm * .55 * 1.6))), p = add(mul(N.at, tall), miss), spin = ax([0, 1, 0], st.yaw), q = qm(spin, frame([0, 1, 0], [0, 0, 1], N.d, nrm(add(N.e, [1e-4, 0, 0])))), k = ['martillo','tenazas','rodillo','trapo'].includes(T.name) ? 1 : height / 1.7, w = add(toWorld(p), rot(q, [0, -N.s * k, -N.asa * k])), far = v => add(w, mul(rot(q, v), k)); const A = me.toolAt = me.toolAt || {}; Object.assign(A, {name: T.name, p: w, q, k, show: N.raw.hide ? 0 : ease(.32, .62, T.k), tip: far(D.tip), raw: N.raw, u: T.u, works: T.key in O.MOVES ? T.key : null, two: null});
      if (N.p2 && T.k > .5) { const q2 = qm(spin, frame([0, 1, 0], [0, 0, 1], N.d2, N.e2)); A.two = {name: O.MOVES[T.key]?.tool2, p: toWorld(mul(N.p2, tall)), q: q2}; } if (T.struck) { me.struck = {fx: T.struck, at: T.key === 'forja' ? far([0,.24,.096]) : A.tip}; T.struck = null; } me.pours = T.pours ? {fx: T.pours, at: A.tip} : null;
    }
    /* El arma: guardada, saliendo, en la mano o colgando mientras la otra mano trabaja. Da su sitio en el cuerpo y, si hace falta, adónde va la mano.
     * Al sacarla, la hoja corre por el eje de su funda hasta librarla; solo entonces gira hacia la mano. Guardarla es lo mismo al revés. */
    // Para dormir se deja todo a un lado; para sentarse, lo que no cabe: el asta y el escudo.
    const away = () => !!me.rest && me.rest.k > .35 && (me.rest.seat.kind === 'acuesta' || b.sheath?.kind === 'asta' || b.sheath?.style !== 'vaina' || !!b.sheath?.colors?.shield);
    let now_ = null; const gear = name => { const S = b.sheath, pose = now_; if (away() && /^(Weapon|Gear)/.test(name)) return {s: .001}; if (!pose) return null; if (name === 'Gear2') return S.strung && me.draw < .5 ? {s: .001} : null; if (name !== 'Weapon' + S.side) return null; const h = id['Hand' + S.side], i = qi(Q[h]); return {p: rot(i, sub(pose.p, X[h])), q: qm(i, pose.q)}; };
    // Con la mano por encima del hombro, el codo ya no queda abajo y atrás: abre hacia afuera y al frente.
    function raised(s, p, pole) { const l = L[s], up = ease(-.05, .55, (p[1] - X[id['UpperArm' + s]][1]) / (l.upper + l.fore)) * ease(-.06, .04, l.m * p[0] / tall); return nrm(up > 0 ? mix(nrm(pole), [l.m * .95, -.50, .12], up) : pole); }
    /* Un mango redondo se puede tomar desde cualquier lado: de todas las formas de cerrar la mano en él, la que deja la muñeca más derecha.
     * Se busca cerca de la de antes, para que la mano ruede sobre el mango y no brinque. El pulgar va hacia la punta; en una herramienta puede ir al revés si así no se tuerce. */
    function hold_(S, p, d, away, s = S.side, key = s, side_ = null) {
      const m = L[s].m, l = L[s], sh = X[id['UpperArm' + s]], pole = side_ || raised(s, p, [m * .8, -.75, -.5]), flat = v => sub(v, mul(d, dot(v, d))), W = st.grip[key], fresh = !W || st.t - W.t > .12; let base = flat(fresh ? sub(p, sh) : rot(arc(W.d, d), W.point)); if (len(base) < 1e-3) base = flat(add(away, [.01, .02, .03])); base = nrm(base); const side = cross(d, base);
      let rolled = 0; const point = a => add(mul(base, cos(a)), mul(side, sin(a))), cost = (a, k) => { const q = point(a), [, f, n] = reach(sh, sub(p, mul(q, l.palm * .88)), l.upper, l.fore, pole), bend = Math.acos(max(-1, min(1, dot(f, q)))), t = rot(arc(q, f), mul(d, k)), roll = rolled = atan2(dot(cross(cross(n, f), t), f), dot(cross(n, f), t)); return (bend / .8) ** 2 + (roll / 1.1) ** 2 + (fresh ? 0 : min(1.3, (a / .9) ** 2)) + (k < 0 ? .5 : 0); };
      let k = fresh ? 1 : W.k, best = 0, low = 1e9; const look = (list, k_) => { for (const a of list) { const c = cost(a, k_); if (c < low) { low = c; best = a; k = k_; } } };
      if (fresh) { look(ROUND, 1); if (!S) { low -= .01; look(ROUND, -1); } } else { look(NEAR.slice(0, 1), W.k); if (low > .35) look(NEAR, W.k); if (low > 2) { look(ROUND, W.k); if (!S && !me.bash) { low -= 1.3; look(ROUND, -W.k); } } }
      const top = dt * 8, a = fresh ? best : max(-top, min(top, best * min(1, dt * 14))), turn = fresh ? 0 : toward(k === W.k ? W.turn : W.turn + (cost(0, W.k), rolled > 0 ? PI : -PI), 0, dt * 9), o = st.grip[key] = {t: st.t, d, point: nrm(point(a)), k, turn}; return {at: p, pole, roll: (cost(a, k), rolled), point: o.point, palm: rot(ax(o.point, turn), nrm(mul(cross(o.point, d), m * k)))};
    }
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
      const all = st.apart = st.apart || {}, calm = off_ => {
        const was = all[key] || [0, 0, 0, 1]; if (!me.fight) return all[key] = slerp(was, off_, min(1, dt * 18));
        // En un golpe corrige en el acto, pero nunca más de prisa que el propio tajo: así la hoja se aparta sin brincar de un lado a otro.
        const d = rot(q, [0, 1, 0]), far = 2 * Math.acos(min(1, abs(was[0] * off_[0] + was[1] * off_[1] + was[2] * off_[2] + was[3] * off_[3]))), own = st.edge ? Math.acos(max(-1, min(1, dot(d, st.edge)))) : 0; st.edge = d; const soft = slerp(was, off_, far > 1e-4 ? min(1, (own * 1.6 + 7 * dt) / far) : 1), pokes = y => { const v = rot(soft, sub(add(p, rot(q, [0, y, 0])), pivot)), l = len(v), r = l > .08 * tall && space.ray(toWorld(pivot), dirWorld(nrm(v)), l * scale); return r && l * scale - r.t > .015; }; return all[key] = pokes(S.up) || pokes(-S.down) ? off_ : soft; }; let k = [0, 0, 0, 1];
      if (me.mode !== 'script' && !(st.climb > 0 || st.hang > 0)) { const o = toWorld(pivot), gap = .02 * tall;
        for (let i = 0; i < 6; i++) { let worst = null; for (const y of [S.up, -S.down]) { const v = rot(k, sub(add(p, rot(q, [0, y, 0])), pivot)), l = len(v); if (l < .08 * tall) continue; const d = nrm(v), r = space.ray(o, dirWorld(d), (l + gap) * scale); if (!r || r.t < .001) continue; const n = dirModel(r.n), into = -dot(d, n); if (into < .05 || planted > .01 && n[1] > .7) continue; const deep = l + gap - r.t / scale; if (!worst || deep > worst.deep) worst = {d, n, l, deep, h: r.t / scale * into}; }
          if (!worst || worst.deep < .003 * tall) break; const {d, n, l, deep, h} = worst, c = max(-.98, min(.3, -(h - gap) / l)), side = add(sub(d, mul(n, dot(d, n))), mul(abs(n[1]) > .6 || me.low ? [0, 0, d[2] < -.1 ? -1 : 1] : [0, 1, 0], min(1, deep / l * 3))), t = nrm(sub(side, mul(n, dot(side, n)))); k = qm(arc(d, nrm(add(mul(t, sqrt(1 - c * c)), mul(n, c)))), k); } }
      const turn = calm(k); return {p: add(pivot, rot(turn, sub(p, pivot))), q: qm(turn, q), turn, much: 1 - abs(turn[3])};
    }
    /* Un golpe contra la pared: la mano no la cruza y el arma topa. `me.clank` avisa dónde, para que el golpe rebote ahí. */
    function bar_(S, c, slip) {
      const grip = add(c.p, mul(rot(c.q, [0, 1, 0]), slip)), from = [X[id.Chest][0] * .5, max(X[id.Chest][1], .3 * tall), X[id.Chest][2] * .3], v = sub(grip, from), l = len(v), room = .07 * tall; let want = [0, 0, 0];
      if (me.fight && l > .01) { const d = nrm(v), r = space.ray(toWorld(from), dirWorld(d), (l + room) * scale); if (r) want = mul(d, r.t / scale - room - l); const tip = add(c.p, rot(c.q, [0, S.up, 0])), b2 = sub(tip, grip), l2 = len(b2), h = space.ray(toWorld(add(grip, want)), dirWorld(nrm(b2)), l2 * scale); const hit = h && l2 * scale - h.t > .05 ? h : r; me.clank = hit ? {p: hit.p, n: hit.n, s: hit.s} : null; } else me.clank = null;
      const w = st.stop || [0, 0, 0], fast = len(want) > len(w) ? 1 : min(1, dt * 12); st.stop = mix(w, want, fast); if (len(st.stop) < 1e-4) { st.stop = null; return; } c.p = add(c.p, st.stop); c.much = max(c.much || 0, 1);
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
      // Pecho a tierra el arma va como la lleva un soldado: atravesada delante del pecho, sobre los antebrazos. Si el hueco es angosto, se ladea lo justo para caber; de lado, junto a la mano que va por delante: las largas paradas, las hojas hacia abajo.
      { const lie = me.prone ? ease(0, 1, me.prone) : 0, side = me.slim ? ease(0, 1, me.slim) : 0; if (lie > 0) { const k = .5 + .5 * cos(((st.crawl || 0) + (m > 0 ? .5 : 0)) * 2 * PI) * (st.crawlGo || 0); const hx = m * .15 * tall, z0 = sh[2] + lerp(.09, .15, k) * tall, o = toWorld([0, .10 * tall, z0]), room = v => { const r = space.ray(o, dirWorld([v, 0, 0]), 1.6 * tall * scale); return (r ? r.t / scale : 1.6 * tall) - .05 * tall; }, long = S.down > .3 * tall;
        const a = min(1.25, Math.asin(min(1, max(.12, (room(-m) + .15 * tall) / S.up))), long ? Math.asin(min(1, max(.12, (room(m) - .15 * tall) / S.down))) : 9); st.across = st.across === undefined ? a : toward(st.across, a, dt * 2.5);
        c.p = mix(c.p, [hx, .085 * tall, z0], lie); c.q = slerp(c.q, frame([0, 1, 0], [m, 0, 0], nrm([-m * sin(st.across), .02 + me.tilt * cos(st.across), cos(st.across)]), [0, -1, 0]), lie); } else if (side > 0) { const long = S.down > .3 * tall, d = nrm(long ? [m * .10, 1, 0] : [m * .5, -.85, 0]); c.p = mix(c.p, add(sh, [m * (long ? .13 : .10) * tall, (long ? -.20 : -.27) * tall, 0]), side); c.q = slerp(c.q, frame([0, 1, 0], [m, 0, 0], d, [0, 0, 1]), side); } const k = max(lie, side); if (k > 0) { slip *= 1 - k; if (k > .3) second = null; c.much = max(c.much || 0, k); } }
      if (me.fight || st.stop) bar_(S, c, slip); const a = apart(S, c.p, c.q, add(c.p, mul(rot(c.q, [0, 1, 0]), slip)), 'mano', planted); return {p: a.p, q: a.q, slip, w: max(k, ready, c.much || 0, sat(a.much * 400), me.fight && F ? 1 : 0), second: st.two.w > .01 ? {y: st.two.y, w: st.two.w} : null};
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
    const trail = (S, G) => { const sw = (st.swim || 0), sd = me.rest ? me.rest.k : 0; if (S.style !== 'correa' && (sw > 0 || sd > 0)) { const d = S.d[1] < 0 ? S.d : mul(S.d, -1), now1 = rot(G, d), o = L[S.side].m * (S.cross ? -1 : 1), to = sd > 0 ? me.rest.seat.kind === 'acuesta' ? [o * .20, -.02, 1] : [o * .28, -.42, -1] : rot(Q[id.Hips], [o * .16, -1, -.10]); return slerp([0, 0, 0, 1], arc(now1, nrm(to)), ease(0, 1, max(sw, sd))); } if (S.style !== 'correa' && me.prone > 0) { const d = S.d[1] < 0 ? S.d : mul(S.d, -1), now1 = rot(G, d); return slerp([0, 0, 0, 1], arc(now1, nrm([L[S.side].m * (S.cross ? -.10 : .10), -.06 + me.tilt * -1, -1])), ease(0, .8, me.prone)); } if (S.style !== 'correa' && me.slim > 0) { const now1 = rot(G, S.d[1] < 0 ? S.d : mul(S.d, -1)); return slerp([0, 0, 0, 1], arc(now1, nrm([now1[0] * .5 + L[S.side].m * (S.cross ? -.06 : .06), -1, .02])), ease(0, 1, me.slim)); } if (!st.trail || S.style === 'correa') return null; const down = S.d[1] < 0 ? S.d : mul(S.d, -1), now1 = rot(G, down), a = arc(now1, nrm([now1[0] * .3, lerp(.16, .42, st.vault), -1])); return slerp([0, 0, 0, 1], a, ease(0, 1, st.trail)); };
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
        const h = held(S, natural, off), d1 = axisOf(h.q); if (st.low <= 0) { if (h.w <= 0) return null; now_ = {p: h.p, q: h.q}; return {...hold_(S, add(h.p, mul(d1, h.slip)), d1, [m, 0, 0]), pose: now_, w: h.w, off: seconds(S, h)}; }
        // colgando junto a la pierna, con la punta abajo y atrás
        let d = nrm([m * .34, -.72, -.62]), p = add(X[id.Hips], [m * .185 * tall, .03 * tall, -.02 * tall]), g = frame([0, 1, 0], [1, 0, 0], d, [0, -.6, .8]);
        // Pasando una barda va en alto, con la punta arriba (el asta, tendida hacia delante), para que no toque la piedra ni las piernas.
        if (st.high > 0) { const up = nrm(S.down > .35 * tall ? [m * .22, .20, .95] : [m * .42, .88, -.22]), v = ease(0, 1, st.high); p = mix(p, add(X[id['UpperArm' + S.side]], [m * .13 * tall, -.06 * tall, .17 * tall]), v); g = slerp(g, frame([0, 1, 0], [1, 0, 0], up, S.down > .35 * tall ? [0, .97, -.2] : [0, .22, .97]), v); d = rot(g, [0, 1, 0]); }
        const k = st.low * st.low * (3 - 2 * st.low); now_ = {p: mix(h.p, p, k), q: slerp(h.q, g, k)}; const d2 = axisOf(now_.q); return {pose: now_, w: max(k, h.w), ...hold_(S, add(now_.p, mul(d2, h.slip * (1 - k))), d2, [m, 0, 0]), pole: nrm([m * .8, -.4, -.9])};
      }
      st.low = 0; const rest = {p: add(X[bone], rot(G, S.p)), q: qm(G, S.q)}; if (S.chain) hang(S, rest);
      const free = S.cross && !S.colors?.shield;
      if (u <= 0) { st.carry = 0; st.both = toward(st.both, off > 0 || me.task || me.cast || me.script || me.mode === 'air' ? 0 : 1, dt * 5); const c = stowed(S, rest, off); rest.p = c.p; rest.q = c.q; b.scabbard?.slide(0, S.style === 'correa' ? null : c.R); now_ = rest; st.warn = toward(st.warn || 0, me.warn && me.mode === 'ground' && me.speed < .3 && me.crouch < .3 && !me.prone && !me.slim && !me.lean ? 1 : 0, dt * 4); /* la mano al puño es una advertencia, no la postura de siempre */ const e_ = min(st.both, st.warn), e = e_ * e_ * (3 - 2 * e_); let on = null; if (free && e > 0) { const d = axisOf(rest.q); on = {...hold_(S, add(rest.p, mul(d, restAt(S))), d, [-m * .3, .5, -.3], o), w: e}; } else if (off <= 0 && me.mode !== 'script') beside(S, rest); return {pose: rest, w: 0, off: on}; }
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
      const d = rot(turned, [0, 1, 0]), slip = mul(d, lerp(S.hold, hold1.slip, ease(.55, 1, u))), far = sub(add(p, slip), sh), much = len(far) - reachArm; if (much > 0 && u > .24 && clear > 0) p = sub(p, mul(nrm(far), much)); now_ = {p, q: turned}; const grip = add(p, slip), path = u > .8, w = ease(0, .24, u) * lerp(1, hold1.w, ease(.86, 1, u)), out = {...hold_(S, grip, d, [m, 0, 0], S.side, S.side, S.style === 'correa' ? nrm(mix([m, .5, -.2], [m * .75, -.8, -.45], ease(.55, .85, u))) : nrm([m * .75, -.8, -.45])), pose: now_, path, w};
      // La otra mano sujeta la boca de la funda y la jala hacia atrás.
      const two = seconds(S, {...hold1, p: now_.p, q: now_.q}), late = ease(.74, 1, u); if (two) { two.w *= late; out.off = two; }
      if (free) { const mouth = add(add(rest.p, mul(along, S.y + .05 * tall + pull)), rot(G, [0, .012 * tall, 0])), out2 = rot(G, [-m, 0, 0]), point = nrm(add(rot(G, [0, .1, 1]), mul(along, -.0))); const grab = {at: add(mouth, mul(out2, .02 * tall)), point: nrm(sub(point, mul(along, dot(point, along)))), palm: mul(out2, -1), w: 1 - ease(.72, .92, u)}, from = ease(.02, .22, u), g0 = hold_(S, add(rest.p, rot(rest.q, [0, restAt(S), 0])), rot(rest.q, [0, 1, 0]), [-m * .3, .5, -.3], o, o + 'boca'); const h = {at: mix(g0.at, grab.at, from), point: nrm(mix(g0.point, grab.point, from)), palm: nrm(mix(g0.palm, grab.palm, from)), w: grab.w}; out.off = two ? {at: mix(h.at, two.at, late), point: nrm(mix(h.point, two.point, late)), palm: nrm(mix(h.palm, two.palm, late)), w: max(h.w, two.w)} : h; }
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
    function resume(yaw) {
      st.yaw = yaw;
      st.spin = st.lean = st.drop = st.pitch = 0;
      for (const side of ['L', 'R']) st.foot[side] = {y: 0, n: UP};
      st.bend = {};
    }
    // Al final de cada postura, el antebrazo reparte a lo largo el giro con que quedó la mano.
    const giro = torsion(b), tuerce = () => { if (giro) for (const s of ['L', 'R']) { const h = q(id['Hand' + s]), t = 2 * atan2(dot(h, L[s].f), h[3]); giro.turn(s, ((t + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI); } };
    // Sin sentido o muerto: el muñeco de trapo manda sobre la pose.
    const TRAPO = {cadera: 'Hips', pecho: 'Neck', cabeza: 'Head', hL: 'UpperArmL', cL: 'ForearmL', mL: 'HandL', hR: 'UpperArmR', cR: 'ForearmR', mR: 'HandR', iL: 'ThighL', rL: 'ShinL', pL: 'FootL', iR: 'ThighR', rR: 'ShinR', pR: 'FootR'};
    function trapo() {
      const T = globalThis.FHMundoTrapo; if (!T || !me) return; if (!me.limp) { st.trapo = null; return; }
      if (!st.trapo) { trace(); const at = {}; for (const k in TRAPO) at[k] = toWorld(X[id[TRAPO[k]]]); at.cabeza[1] += .11 * height; st.trapo = T.create(at, (x, z, y) => space.floorAt(x, z, y).y, {from: me.limp.from, size: height, ray: space.ray && ((o, d, l) => space.ray(o, d, l, {want: s => !s.ghost})?.p || null)}); }
      st.trapo.pin(me.limp.drag ? ['mL', 'mR'] : null, me.limp.drag); st.trapo.step(dt); const m = k => toModel(st.trapo.points[k].p), dir = (a, b) => nrm(sub(m(b), m(a)));
      for (const n of ['Spine', 'Chest', 'Neck', 'Head', 'HandL', 'HandR', 'FootL', 'FootR', 'ShoulderL', 'ShoulderR']) if (id[n] !== undefined) put(id[n], [0, 0, 0, 1]);
      const up = dir('cadera', 'pecho'), s0 = dir('iR', 'iL'), side = nrm(sub(s0, mul(up, dot(s0, up)))), q1 = arc([0, 1, 0], up), q2 = arc(rot(q1, [1, 0, 0]), side), at = m('cadera'); hip[0] = at[0]; hip[1] = at[1]; hip[2] = at[2]; const H = id.Hips, whole = qm(q2, q1); trace(); put(H, parent[H] < 0 ? whole : qm(qi(Q[parent[H]]), whole)); trace();
      const aim = (n, rest_, a, b) => { const p = parent[id[n]]; glob(n, qm(arc(rot(Q[p], rest_), dir(a, b)), Q[p])); trace(); };
      aim('Head', [0, 1, 0], 'pecho', 'cabeza'); for (const s of ['L', 'R']) { aim('UpperArm' + s, L[s].u, 'h' + s, 'c' + s); aim('Forearm' + s, L[s].f, 'c' + s, 'm' + s); aim('Thigh' + s, L[s].d, 'i' + s, 'r' + s); aim('Shin' + s, L[s].e, 'r' + s, 'p' + s); }
    }
    b.rig.pose = () => { pose(); trapo(); tuerce(); }; return {set, resume, state: st, where: n => toWorld(X[id[n]] || [0, 0, 0]), detach() { b.rig.pose = b.rig.gear = null; }};
  }
  /* Cuánto ocupa de verdad este cuerpo, con su ropa: de frente (hombros) y de lado (pecho y espalda, o el ancho de la cabeza, que va volteada).
   * Se quitan los extremos, para que un mechón o la punta de una capa no cuenten como complexión. */
  function girth(b) {
    const G = b.meshes?.[0]?.geometry?.attributes; if (!G?.skinIndex) return null; const k = b.rig.scale, slot = b.rig.slot, P = G.position, B = G.skinIndex, W = G.skinWeight, trunk = new Set(['Hips', 'Spine', 'Chest'].map(n => slot[n])), z = [], x = [];
    for (let i = 0; i < P.count; i++) { let j = 0; for (let q = 1; q < 4; q++) if (W.array[i * 4 + q] > W.array[i * 4 + j]) j = q; const o = B.array[i * 4 + j]; if (trunk.has(o)) z.push(P.getZ(i)); else if (o === slot.Head) x.push(P.getX(i)); }
    const span = a => { a.sort((u, v) => u - v); return a.length ? (a[Math.floor(a.length * .97)] - a[Math.floor(a.length * .03)]) * k : 0; }; let at = 0; for (let j = slot.UpperArmL; j >= 0; j = b.rig.parent[j]) at += b.rig.home[j][0];
    return {deep: max(span(z), span(x) * .92), wide: 2 * (abs(at) * k + .062 * b.height)};
  }
  /* El escudo viene cosido al antebrazo. Para poder dejarlo a un lado se buscan sus piezas (lo que cuelga del antebrazo y llega lejos de él)
   * y se mandan al final de la malla: así se deja de dibujar sin rehacer nada. */
  function shieldOff(b) {
    const done = b.meshes.map(m => { const g = m.geometry, G = g.attributes, I = g.index; if (!I || !G.skinIndex) return null; const P = G.position, n = P.count, up = Int32Array.from({length: n}, (_, i) => i), root_ = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map(), slot = b.rig.slot, J = b.rig.home.map(() => [0, 0, 0]);
      b.rig.home.forEach((h, i) => { const p = b.rig.parent[i]; J[i] = p < 0 ? [...h] : add(J[p], h); }); const bone = i => { let j = 0; for (let q = 1; q < 4; q++) if (G.skinWeight.array[i * 4 + q] > G.skinWeight.array[i * 4 + j]) j = q; const o = G.skinIndex.array[i * 4 + j]; return b.giro ? b.giro.base(o) : o; };
      for (let i = 0; i < n; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v * 2e3)).join(); if (at.has(k)) up[root_(i)] = root_(at.get(k)); else at.set(k, i); } const a = Array.from(I.array); for (let i = 0; i < a.length; i += 3) { up[root_(a[i])] = root_(a[i + 1]); up[root_(a[i + 1])] = root_(a[i + 2]); }
      const far = new Map(), pure = new Map(), tall = b.height / b.rig.scale; for (let i = 0; i < n; i++) { const r = root_(i), o = bone(i), s = o === slot.ForearmL ? 'L' : o === slot.ForearmR ? 'R' : null; if (!s) { pure.set(r, false); continue; } const A = J[slot['Forearm' + s]], B = J[slot['Hand' + s]], v = sub([P.getX(i), P.getY(i), P.getZ(i)], A), d = sub(B, A), t = max(0, min(1, dot(v, d) / dot(d, d))); far.set(r, max(far.get(r) || 0, len(sub(v, mul(d, t))))); }
      const off = r => pure.get(r) !== false && (far.get(r) || 0) > .055 * tall, stay = [], last = []; for (let i = 0; i < a.length; i += 3) (off(root_(a[i])) ? last : stay).push(a[i], a[i + 1], a[i + 2]); if (!last.length) return null; I.array.set([...stay, ...last]); I.needsUpdate = true; return {g, n: stay.length, all: a.length}; }).filter(Boolean);
    return hide => { for (const v of done) g_(v, hide); }; function g_(v, hide) { v.g.setDrawRange(0, hide ? v.n : v.all); }
  }
  return {oracion, girth, shieldOff, create, frame, reach, qm, rot};
});
