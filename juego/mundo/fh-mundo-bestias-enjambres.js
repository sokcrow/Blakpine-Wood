/* Lumen · los enjambres: muchos bichos chicos en un solo cuerpo, con un hueso o tres para cada uno.
 * Enjambre de ratas y de murciélagos: Mediano según el SRD 5.1 (ocupa 1.5 × 1.5 m). Diseños propios.
 * Son copias chicas de la rata gigante y del murciélago gigante, en distintas poses.
 * Cada uno da vueltas por su cuenta dentro del espacio; atacan juntos, se desbandan con un golpe y al caer quedan regados. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  factory(node ? require('../assets/vendor/three.min.js') : root.THREE, node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, B) {
  'use strict';
  const {sin, cos, abs, min, max, hypot, atan2, sqrt, PI} = Math, {clamp, ease, mix, arc} = B;

  /* Las copias: se posa el cuerpo grande de verdad (la rata gigante, el murciélago gigante), se le toma la forma tal como
   * quedó y se adelgaza juntando los puntos que caen en la misma casilla. */
  function posed(kind, {v = 0, t = 1, play, yaw = 0}) {
    const c = B.create({kind, seed: 'copia' + t, flat: true}); c.step(1 / 30, {x: 0, z: 0, yaw: 0}); if (play) c.play(play);
    let z = 0; for (let i = 0; i < t * 30; i++) { z += v / 30; c.step(1 / 30, {x: 0, z, yaw: 0}); }
    const rig = c.parts.rig, l = rig.lods[0]; rig.pose(); rig.bake(l);
    const m = l.m, pos = Float32Array.from(l.soft.array); let low = 1e9; for (let i = 0; i < m.n; i++) { pos[i * 3 + 2] -= z; low = min(low, pos[i * 3 + 1]); }
    // dónde quedó la raíz de cada ala
    const roots = {}; for (const b of rig.bones) { const q = /^ala_([id])1$/.exec(b.name); if (q) { const e = b.matrixWorld.elements; roots[q[1]] = [e[12], e[13], e[14] - z]; } }
    const out = {m, pos, roots, low, part: i => { const name = rig.bones[m.bone[i]].name, q = /^ala_([id])/.exec(name); return q ? 'ala_' + q[1] : /^(cola|tentaculo)/.test(name) ? 'cola' : ''; }};
    c.dispose(); return out;
  }
  function thin({m, pos, part}, cell) {
    const ids = new Map(), verts = [], of = new Int32Array(m.n);
    for (let i = 0; i < m.n; i++) {
      const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], tag = part(i), col = [m.color[i * 3], m.color[i * 3 + 1], m.color[i * 3 + 2]];
      // cada color y cada lado de una membrana se juntan aparte
      const key = [...p.map(x => Math.round(x / cell)), ...col.map(x => Math.round(x * 5)), Math.sign(Math.round(m.normal[i * 3 + 1] * 1.4)), tag].join();
      let id = ids.get(key); if (id === undefined) { ids.set(key, id = verts.length); verts.push({p: [0, 0, 0], n: 0, col, tag, ink: m.ink[i]}); }
      const q = verts[id]; for (let k = 0; k < 3; k++) q.p[k] += p[k]; q.n++; of[i] = id;
    }
    for (const q of verts) for (let k = 0; k < 3; k++) q.p[k] /= q.n;
    const seen = new Set(), tris = [];
    for (let i = 0; i < m.index.length; i += 3) { const t = [of[m.index[i]], of[m.index[i + 1]], of[m.index[i + 2]]]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue; const key = t.slice().sort((a, b) => a - b).join(); if (!seen.has(key)) { seen.add(key); tris.push(t); } }
    return {verts, tris};
  }

  const RATS = {
    n: 7, flies: false, kind: 'giant-rat', scale: .36, cell: [.085, .18],
    poses: [{t: 1}, {v: 1.5, t: .6}, {v: 1.5, t: .85}, {play: 'atacar', t: .62}, {t: 2.6}, {v: .7, t: 1.15}, {play: 'golpe', t: .2}, {v: 1.5, t: 1.3}],
    parts(S, i) { const body = S.bone('rata_' + i, [0, 0, 0]), tail = S.bone('cola_' + i, [0, .04, -.07], body); return {body, tail}; }
  };
  const BATS = {
    n: 8, flies: true, kind: 'giant-bat', scale: .14, cell: [.17, .36],
    poses: [{t: .4}, {t: .62}, {v: 2, t: .8}, {play: 'atacar', t: .6}, {t: 1.1}, {v: 2, t: 1.35}, {play: 'golpe', t: .2}, {t: 1.72}],
    parts(S, i) { const body = S.bone('murcielago_' + i, [0, 0, 0]), wings = ['i', 'd'].map((side, k) => S.bone(`ala_${side}_${i}`, [(k ? -1 : 1) * .045, .01, 0], body)); return {body, wings}; }
  };

  const stock = new Map();
  function models(D) {
    if (stock.has(D)) return stock.get(D);
    const S = B.skeleton(), list = []; for (let i = 0; i < D.n; i++) list.push(D.parts(S, i));
    const copies = D.poses.map(p => posed(D.kind, p)), s = D.scale, col = new THREE.Color();
    // el centro de cada copia; las ratas pisan y los murciélagos giran sobre su panza
    for (const c of copies) { let x = 0, y = 0, z = 0; const n = c.m.n; for (let i = 0; i < n; i++) { x += c.pos[i * 3]; y += c.pos[i * 3 + 1]; z += c.pos[i * 3 + 2]; } c.mid = [x / n, D.flies ? y / n : c.low, z / n]; }
    const at = (c, p) => p.map((v, k) => (v - c.mid[k]) * s);
    // cada ala gira desde donde quedó su raíz
    list.forEach((P, i) => { const c = copies[i % copies.length]; if (P.wings) ['i', 'd'].forEach((side, k) => { if (c.roots[side]) S.rest[P.wings[k]] = at(c, c.roots[side]); }); });
    const build = fine => {
      const M = B.builder({facet: true});
      list.forEach((P, i) => {
        const c = copies[i % copies.length], small = thin(c, D.cell[fine ? 0 : 1]);
        const ids = small.verts.map(q => M.vert(at(c, q.p), col.setRGB(...q.col).clone(), q.tag === 'ala_i' ? P.wings[0] : q.tag === 'ala_d' ? P.wings[1] : q.tag === 'cola' && P.tail !== undefined ? P.tail : P.body, fine ? q.ink * .6 : 0));
        for (const [a, b, d] of small.tris) M.tri(ids[a], ids[b], ids[d]);
      });
      const m = M.done(); m.cache = {}; return m;
    };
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

  B.register('swarm-of-rats', {needs: [['cuadrupedos', 'giant-rat']], name: 'Enjambre de ratas', height: .35, radius: .85, speed: 1.4, view: 4, actions: ACTIONS, make: o => make(RATS, o)});
  B.register('swarm-of-bats', {needs: [['laminas', 'otyugh'], ['laminas2', 'giant-bat']], name: 'Enjambre de murciélagos', height: 1.7, radius: .9, speed: 2.2, view: 5, look: 1.15, actions: ACTIONS, make: o => make(BATS, o)});
});
