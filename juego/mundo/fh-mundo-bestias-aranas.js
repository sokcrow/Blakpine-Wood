/* Lumen · el esqueleto de las arañas. Ocho patas de tres tramos que pisan de verdad: cada punta se clava en el suelo y da el paso cuando le toca,
 * y los dos primeros tramos se resuelven siempre con la rodilla hacia arriba, así que no hay patas torcidas.
 * Araña gigante: Grande según el SRD 5.1 (ocupa 3 × 3 m). Diseño propio. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  factory(node ? require('../assets/vendor/three.min.js') : root.THREE, node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, B) {
  'use strict';
  const {sin, cos, abs, min, max, hypot, atan2, acos, PI} = Math, {clamp, ease, mix, arc} = B, V = (x, y, z) => new THREE.Vector3(x, y, z);

  /* Las medidas, en metros, con el frente hacia +z. patas: [cadera x, y, z, punta x, z] del lado izquierdo (+x); el derecho es su espejo. */
  const GIANT = {
    torax: [0, .62, .14], hip: [[.22, .58, .40, .90, 1.22], [.27, .58, .22, 1.34, .50], [.27, .58, .02, 1.32, -.36], [.23, .58, -.16, .96, -1.14]],
    len: [.74, .72], tarsus: [.22, .34], tip: .022, stride: .74, duty: .62, lift: .17,
    skin: '#4a3142', dark: '#2a1c28', leg: '#55364a', band: '#c79a62', mark: '#d4763a', eye: '#ff9d2e', fang: '#eadfc4'
  };

  // Araña lobo: Mediana, más baja, parda y peluda, con dos ojazos.
  const HUNTER = {...GIANT, skin: '#8a5a30', dark: '#33221a', leg: '#6e4526', band: '#e9b458', mark: '#f2cf7a', eye: '#a6f23c', fang: '#fff0cc', huge: true, fuzz: true};

  // Las dos mallas (cerca y lejos) se hacen una sola vez y las comparten todas.
  const stock = new Map();
  function models(D) {
    if (stock.has(D)) return stock.get(D);
    const names = [], rest = [], up = [], bone = (name, at, parent = -1) => { names.push(name); rest.push(at); up.push(parent); return names.length - 1; };
    const torax = bone('torax', D.torax), abdomen = bone('abdomen', [0, .66, -.22], torax), fangs = [1, -1].map(m => bone(m > 0 ? 'quelicero_i' : 'quelicero_d', [m * .11, .62, .50], torax)), palps = [1, -1].map(m => bone(m > 0 ? 'palpo_i' : 'palpo_d', [m * .19, .58, .48], torax));
    const legs = []; for (const m of [1, -1]) D.hip.forEach((h, i) => {
      // pose de descanso: se resuelve igual que en juego, así la malla ya nace doblada como debe
      const hip = V(m * h[0], h[1], h[2]), foot = V(m * h[3], D.tip, h[4]), J = solve(D, hip, foot), tag = (m > 0 ? 'i' : 'd') + (i + 1), a = bone('muslo_' + tag, hip.toArray(), torax), b = bone('pierna_' + tag, J.knee.toArray(), a), c = bone('pie_' + tag, J.ankle.toArray(), b);
      legs.push({m, i, ids: [a, b, c], hip: hip.clone(), foot: foot.clone(), knee: J.knee, ankle: J.ankle});
    });
    const build = fine => {
      const M = B.builder({sober: D === HUNTER}), n = fine ? 10 : 6, ln = fine ? 6 : 3;
      // cabeza y pecho
      M.loft(torax, [[0, .58, -.24, .14, .11], [0, .62, -.08, .30, .20], [0, .64, .14, .34, .23], [0, .65, .34, .27, .22], [0, .64, .50, .20, .17], [0, .62, .58, .10, .09]], n, D.skin, {paint: p => p[1] > .78 && abs(p[0]) < .10 ? D.dark : D.skin});
      // panza: grande, alta y con galones
      const mark = p => { if (p[1] < .86) return D.skin; const k = -p[2] - abs(p[0]) * .7; return abs(p[0]) < .30 && (k > .34 && k < .45 || k > .60 && k < .71 || k > .86 && k < .94) ? D.mark : D.dark; };
      M.loft(abdomen, [[0, .65, -.20, .08, .08], [0, .69, -.32, .28, .24], [0, .73, -.48, .42, .36], [0, .76, -.68, .48, .42], [0, .75, -.88, .43, .38], [0, .71, -1.05, .30, .27], [0, .65, -1.18, .10, .09]].flatMap((r, i, a) => fine && i && i < a.length ? [a[i - 1].map((v, k) => (v + r[k]) / 2), r] : [r]), fine ? 14 : 7, D.skin, {paint: mark});
      if (fine) for (const m of [1, -1]) M.loft(abdomen, [[m * .05, .64, -1.14, .04, .04], [m * .08, .60, -1.24, .012, .012]], 5, D.dark);
      fangs.forEach((id, k) => { const m = k ? -1 : 1; M.loft(id, [[m * .11, .64, .46, .10, .10], [m * .12, .58, .60, .095, .095], [m * .11, .45, .66, .06, .06]], ln, D.dark); M.loft(id, [[m * .11, .46, .66, .038, .038], [m * .09, .34, .67, .022, .022], [m * .05, .27, .62, .004, .004]], fine ? 5 : 3, D.fang, {ink: .5}); });
      palps.forEach((id, k) => { const m = k ? -1 : 1; M.loft(id, [[m * .19, .58, .46, .055, .055], [m * .30, .60, .66, .06, .06], [m * .30, .44, .80, .05, .05], [m * .27, .32, .84, .018, .018]], ln, D.leg, {paint: (p, i) => i === 2 ? D.band : D.leg}); });
      // ocho ojos: dos grandes al frente y seis chicos alrededor
      for (const m of [1, -1]) for (const [x, y, z, s] of [D.huge ? [.085, .765, .52, .072] : [.07, .745, .525, .058], [.17, .735, .475, .036], [.075, .825, .455, .032], [.19, .80, .40, .028]]) { if (!fine && s < .04) continue; M.ball(torax, [m * x, y, z], [s, s, s], fine ? 7 : 4, fine ? 4 : 2, D.eye, {ink: .6}); if (fine && s > .04) M.ball(torax, [m * x - .018, y + .022, z + s * .86], [.014, .014, .012], 4, 2, '#fff2d8', {ink: 0}); }
      for (const L of legs) {
        const h = L.hip, k = L.knee, a = L.ankle, f = L.foot, at = (p, q, t, w, c) => [mix(p.x, q.x, t), mix(p.y, q.y, t), mix(p.z, q.z, t), w, w, c], lg = D.leg, bd = D.band, [i0, i1, i2] = L.ids;
        M.loft(i0, [at(h, k, 0, .085), at(h, k, .18, .11), at(h, k, .55, .072), at(h, k, .88, .070), at(h, k, 1.03, .082)], ln, lg, {paint: (p, i) => i >= 3 ? bd : lg});
        M.loft(i1, [at(k, a, -.03, .080), at(k, a, .14, .070), at(k, a, .50, .050), at(k, a, .86, .043), at(k, a, 1.03, .050)], ln, lg, {paint: (p, i) => i === 1 ? D.dark : i >= 3 ? bd : lg});
        M.loft(i2, [at(a, f, -.04, .048), at(a, f, .45, .032), at(a, f, 1, D.tip * .8)], ln, D.dark);
        if (fine) { const t = V().subVectors(k, h).normalize(); for (const u of D.fuzz ? [.25, .40, .54, .68, .82] : [.40, .66]) { const p = V().lerpVectors(h, k, u); M.loft(i0, [[p.x, p.y + .05, p.z, .016, .016], [p.x + t.x * .07, p.y + .15, p.z + t.z * .07, .002, .002]], 3, D.dark, {ink: 0}); } }
      }
      const m = M.done(); m.cache = {}; return m;
    };
    const out = {names, rest, up, legs, torax, abdomen, fangs, palps, models: [build(true), build(false)]}; stock.set(D, out); return out;
  }

  /* Dónde quedan rodilla y tobillo para que la punta llegue a su sitio. Todo pasa en el plano vertical que va de la cadera a la punta. */
  function solve(D, hip, foot, [th, tv] = D.tarsus) {
    const dx = foot.x - hip.x, dz = foot.z - hip.z, flat = hypot(dx, dz) || 1e-6, ux = dx / flat, uz = dz / flat, [l1, l2] = D.len;
    const ax = flat - th, ay = foot.y + tv - hip.y, raw = hypot(ax, ay), d = clamp(raw, abs(l1 - l2) + .01, (l1 + l2) * .995), base = atan2(ay, ax), A = acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), e = base + A;
    const knee = V(hip.x + ux * cos(e) * l1, hip.y + sin(e) * l1, hip.z + uz * cos(e) * l1), end = V(hip.x + ux * cos(base) * d, hip.y + sin(base) * d, hip.z + uz * cos(base) * d), tip = V(end.x + ux * th, end.y - tv, end.z + uz * th);
    return {knee, ankle: end, tip, ux, uz};
  }

  function make(D, {flat, r, floorAt, size}) {
    const S = models(D), bones = S.names.map((name, i) => { const node = new THREE.Bone(); node.name = name; return {node, up: S.up[i]}; }), rig = B.skinned(S.models, bones, S.rest, flat), at = rig.bones;
    rig.group.scale.setScalar(size);
    // Cada tramo guarda su marco de descanso (a lo largo y de lado); al moverlo se gira de ese marco al nuevo, sin torcerse.
    const frame = (dir, side, out = new THREE.Matrix4()) => { const x = V().copy(dir).normalize(), z = V().copy(side).addScaledVector(x, -x.dot(side)).normalize(), y = V().crossVectors(z, x); return out.makeBasis(x, y, z); };
    const legs = S.legs.map(L => { const side = V(-(L.foot.z - L.hip.z), 0, L.foot.x - L.hip.x), inv = [[L.knee, L.hip], [L.ankle, L.knee], [L.foot, L.ankle]].map(([b, a]) => frame(V().subVectors(b, a), side).transpose()); return {...L, inv, x: 0, z: 0, y: 0, up: false, u: 0, fx: 0, fz: 0, lift: 0, set: false, set_: (L.i + (L.m > 0 ? 0 : 1)) % 2}; });
    const torax = at[S.torax], m4 = new THREE.Matrix4(), inv = new THREE.Matrix4(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), v = V(), rot = (b, x, y = 0, z = 0) => b.quaternion.setFromEuler(eu.set(x, y, z, 'YXZ'));
    let dist = r(), gy = null, pitch = 0, bake = 0, tap = 2 + r() * 4, tapLeg = 0, tapT = 9;

    // Cada punta está clavada en un punto del mundo; le toca levantarse según lo andado y cae donde va a quedar el cuerpo.
    function walk(dt, s) {
      const sn = sin(s.yaw), cs = cos(s.yaw), go = s.v + abs(s.spin) * .8, cyc = D.stride * size * mix(.55, 1, clamp(s.v / .9)), dur = clamp((1 - D.duty) * cyc / max(go, .05), .09, .3);
      dist += go * dt / max(cyc, .1);
      let busy = [0, 0]; for (const L of legs) if (L.up) busy[L.set_]++;
      for (const L of legs) {
        const hx = L.foot.x * size, hz = L.foot.z * size, rx = s.x + hx * cs + hz * sn, rz = s.z - hx * sn + hz * cs;
        if (!L.set || s.jumped) { L.x = rx; L.z = rz; L.set = true; L.up = false; L.lift = 0; }
        const gap = hypot(rx - L.x, rz - L.z), phase = ((dist + L.set_ * .5) % 1 + 1) % 1;
        if (!L.up) {
          // las patas van en dos cuartetos que se turnan; si una se queda muy atrás, sale aunque no le toque
          const due = go > .03 ? phase > D.duty && gap > .05 * size && !busy[1 - L.set_] || gap > .45 * size : gap > .09 * size && !busy[1 - L.set_];
          if (due) { L.up = true; L.u = 0; L.fx = L.x; L.fz = L.z; busy[L.set_]++; }
        }
        if (L.up) {
          const T = go > .03 ? dur : .22; L.u = min(1, L.u + dt / T); const lead = go > .03 ? min(.4, (1 - L.u) * T + D.duty * cyc / max(go, .1) / 2) : 0, yaw = s.yaw + s.spin * lead, nx = s.x + s.vx * lead + hx * cos(yaw) + hz * sin(yaw), nz = s.z + s.vz * lead - hx * sin(yaw) + hz * cos(yaw), k = ease(0, 1, L.u);
          L.x = mix(L.fx, nx, k); L.z = mix(L.fz, nz, k); L.lift = D.lift * size * sin(PI * L.u) * (go > .03 ? 1 : .6); if (L.u >= 1) { L.up = false; L.lift = 0; }
        }
        L.y = floorAt(L.x, L.z);
      }
    }

    function step(dt, s) {
      const g = s.g, curl = clamp(g.curl || 0), walkW = clamp(s.v / .3);
      if (!s.down) walk(dt, s); else for (const L of legs) { L.y = floorAt(L.x, L.z); L.lift = 0; L.up = false; }
      let sum = 0; for (const L of legs) sum += L.y; const y0 = s.y ?? sum / legs.length;
      const front = floorAt(s.x + sin(s.yaw) * .8 * size, s.z + cos(s.yaw) * .8 * size), back = floorAt(s.x - sin(s.yaw) * .8 * size, s.z - cos(s.yaw) * .8 * size), slope = atan2(back - front, 1.6 * size);
      gy = gy === null || s.jumped ? y0 : gy + (y0 - gy) * (1 - Math.exp(-dt * 12)); pitch += (clamp(slope, -.5, .5) - pitch) * (1 - Math.exp(-dt * 8));
      rig.group.position.set(s.x, gy, s.z); rig.group.rotation.set(0, s.yaw, 0);
      // cuerpo: respira, se mece al andar y hace lo que pida el gesto
      const breath = sin(s.t * 1.9), ph = dist * PI * 4;
      torax.position.set(D.torax[0] + (g.x || 0), D.torax[1] + breath * .012 * (1 - curl) + walkW * .022 * sin(ph) + (g.y || 0), D.torax[2] + (g.z || 0));
      rot(torax, pitch + (g.pitch || 0), walkW * .04 * sin(ph / 2), (g.roll || 0) + walkW * .025 * cos(ph / 2));
      at[S.abdomen].scale.set(1 + breath * .018, 1 + breath * .024, 1 + breath * .012); rot(at[S.abdomen], .03 * sin(s.t * 1.3) + (g.tail || 0), .05 * sin(s.t * .7) - clamp(s.spin, -2, 2) * .08, 0);
      const fang = g.fang || 0; S.fangs.forEach((id, k) => { const m = k ? -1 : 1; rot(at[id], -fang * .75 + curl * .25, 0, m * (fang * .38 + .02 * sin(s.t * 3.1 + k * 2) * (1 - curl))); });
      S.palps.forEach((id, k) => { const busy = max(0, sin(s.t * .63 + k * 2.4) - .55) * 2.2; rot(at[id], busy * .22 * sin(s.t * 11 + k * PI) - (g.fang || 0) * .6 + curl * .8, (k ? 1 : -1) * curl * .35, 0); });
      if (!s.acting && s.v < .05 && (tap -= dt) <= 0) { tap = 2.5 + r() * 5; tapT = 0; tapLeg = r() < .5 ? 0 : 4; } tapT += dt;
      rig.group.updateMatrixWorld(true); inv.copy(torax.matrixWorld).invert();
      const T0 = S.rest[S.torax], upQ = qa.setFromRotationMatrix(m4.extractRotation(torax.matrixWorld)).invert();
      legs.forEach((L, n) => {
        const hip = v.set(L.hip.x - T0[0], L.hip.y - T0[1], L.hip.z - T0[2]).clone();
        // la punta en el mundo, vista desde el pecho
        const foot = V(L.x, L.y + D.tip * size + L.lift, L.z).applyMatrix4(inv);
        const raise = (L.i === 0 ? g.claws || 0 : L.i === 1 ? (g.claws || 0) * .35 : 0), tapped = n === tapLeg ? arc(tapT, 0, .5) : 0;
        if (raise || tapped) { const high = V(L.m * (.46 + .22 * L.i), .62 + .06 * sin(s.t * 13 + L.m), 1.02 - .5 * L.i); foot.lerp(high, clamp(raise)); foot.y += tapped * .14; }
        // patas encogidas: la punta se recoge hacia la panza
        if (curl) foot.lerp(V(L.m * (.44 + .05 * L.i) + .05 * sin(s.t * 23 + n * 1.7) * (g.twitch || 0), hip.y - .32 + .05 * (L.i % 2) + .07 * sin(s.t * 19 + n) * (g.twitch || 0), hip.z + (1.5 - L.i) * .24), ease(0, 1, curl));
        // muerta, la última coyuntura se cierra hacia la panza
        const J = solve(D, hip, foot, [mix(D.tarsus[0], -.34, curl), mix(D.tarsus[1], .06, curl)]), dirs = [V().subVectors(J.knee, hip), V().subVectors(J.ankle, J.knee), V().subVectors(J.tip, J.ankle)], side = V(-J.uz, 0, J.ux);
        let prev = q.identity().clone();
        L.ids.forEach((id, k) => { qb.setFromRotationMatrix(frame(dirs[k], side).multiply(L.inv[k])); at[id].quaternion.copy(prev).invert().multiply(qb); prev.copy(qb); });
      });
      rig.pose();
      const lod = rig.lods[s.lod];
      if (s.acting) { const floor = floorAt(s.x, s.z), low = rig.lowest(lod); if (low < floor - .004 || s.down) { rig.group.position.y += low < floor ? floor - low : (floor - low) * ease(0, .5, curl); rig.pose(); } }
      rig.lods.forEach((l, i) => { l.mesh.visible = i === s.lod; if (l.rim) l.rim.visible = i === s.lod && s.far < 30; });
      if (flat && ((bake -= dt) <= 0 || s.jumped)) { bake = .07; rig.bake(lod); }
    }
    return {node: rig.node, group: rig.group, rig, legs, step, dispose: rig.dispose, tris: S.models.map(m => m.tris)};
  }

  /* Gestos. pitch positivo baja la cabeza. claws levanta las patas de adelante; fang abre los colmillos; curl encoge todas las patas. */
  const ACTIONS = {
    atacar: {T: 1.15, hit: .52, at: u => { const rear = ease(0, .30, u) * (1 - ease(.40, .52, u)), bite = ease(.38, .52, u) * (1 - ease(.68, 1, u)); return {pitch: -.48 * rear + .20 * bite, y: .16 * rear - .10 * bite, z: -.22 * rear + .52 * bite, claws: max(rear, bite * .45), fang: ease(.05, .30, u) * (1 - ease(.52, .60, u)), tail: .18 * rear - .1 * bite}; }},
    golpe: {T: .65, hit: 0, at: (u, t) => { const k = arc(u, 0, .85), s = sin(t * 34) * (1 - u); return {z: -.26 * k, y: -.10 * k, pitch: -.20 * k, roll: .16 * s, x: .05 * s, fang: .6 * k, tail: .22 * k, claws: .22 * k}; }},
    caer: {T: 1.8, hit: 0, stays: true, at: (u, t) => { const hurt = arc(u, 0, .35), over = ease(.18, .62, u); return {roll: PI * over + .06 * sin(t * 30) * hurt, y: .25 * arc(u, .18, .62) - .10 * hurt, pitch: -.25 * hurt, curl: ease(.25, .85, u), twitch: arc(u, .45, 1), claws: .5 * hurt, fang: .35 * ease(.3, .7, u), tail: .22 * over}; }}
  };

  B.register('giant-wolf-spider', {name: 'Araña lobo gigante', height: .68, radius: .8, speed: 2.4, view: 5.2, actions: ACTIONS, make: o => make(HUNTER, {...o, size: (o.size || 1) * .58})});
  B.register('giant-spider', {name: 'Araña gigante', height: 1.18, radius: 1.3, actions: ACTIONS, make: o => make(GIANT, o)});
});
