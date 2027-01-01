/* Lumen · los cienos. No llevan huesos: la gelatina es una sola función que mueve cada punto (se mece, se arrastra, se estira, se derrite),
 * y lo que trae adentro flota siguiendo la misma función.
 * Cubo gelatinoso: Grande según el SRD 5.1, un cubo de 3 m por lado, transparente. Diseño propio. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  factory(node ? require('../assets/vendor/three.min.js') : root.THREE, node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, B) {
  'use strict';
  const {sin, cos, abs, min, max, hypot, atan2, sqrt, PI} = Math, {clamp, ease, mix, arc} = B;
  const SIDE = 3, HALF = SIDE / 2, ROUND = .34;

  // Caja de cantos redondos en cuadrícula, con los cantos más claros para que se lea la forma aunque sea transparente.
  const stock = new Map();
  function shell(n) {
    if (stock.has(n)) return stock.get(n);
    const P = [], C = [], I = [], lines = [], body = new THREE.Color('#7fd6ae'), foot = new THREE.Color('#3f9c86'), glint = new THREE.Color('#e4fff0'), c = new THREE.Color(), inner = HALF - ROUND;
    // los puntos se juntan hacia los cantos para que la curva no salga en escalón
    const axis = []; for (let i = 0; i <= n; i++) axis.push(i === 0 ? -1 : i === n ? 1 : i === 1 ? -1 + ROUND / HALF * .9 : i === n - 1 ? 1 - ROUND / HALF * .9 : -1 + 2 * i / n);
    const round = p => { const q = p.map(v => clamp(v, -inner, inner)), d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], l = hypot(...d) || 1; return [q[0] + d[0] / l * ROUND, q[1] + d[1] / l * ROUND + HALF, q[2] + d[2] / l * ROUND]; };
    for (const [a, sign] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
      const b = (a + 1) % 3, d = (a + 2) % 3, base = P.length / 3;
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const p = []; p[a] = sign * HALF; p[b] = axis[i] * HALF; p[d] = axis[j] * HALF; const q = round(p), edge = max(abs(axis[i]), abs(axis[j])); P.push(...q);
        c.copy(foot).lerp(body, ease(0, 1.4, q[1])); if (edge > .99) c.lerp(glint, .34); else if (edge > .7) c.lerp(glint, .10); C.push(c.r, c.g, c.b);
      }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = base + j * (n + 1) + i, q = p + 1, s = p + n + 1, t = s + 1; sign > 0 ? I.push(p, q, t, p, t, s) : I.push(p, t, q, p, s, t); }
    }
    // los doce cantos, para un filo claro
    for (const a of [0, 1, 2]) for (const u of [-1, 1]) for (const w of [-1, 1]) for (let i = 0; i < n; i++) for (const k of [i, i + 1]) { const p = []; p[a] = axis[k] * HALF; p[(a + 1) % 3] = u * HALF; p[(a + 2) % 3] = w * HALF; lines.push(...round(p)); }
    const out = {n: P.length / 3, pos: new Float32Array(P), color: new Float32Array(C), index: new Uint16Array(I), lines: new Float32Array(lines), tris: I.length / 3};
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(out.pos, 3)); geo.setIndex(new THREE.BufferAttribute(out.index, 1)); geo.computeVertexNormals(); out.normal = geo.attributes.normal.array; geo.dispose(); stock.set(n, out); return out;
  }

  // Lo que se ha tragado. Cada cosa es una malla opaca chica con su centro dentro del cubo: [x, y, z].
  const things = new Map();
  function thing(name, fine) {
    const key = name + fine; if (things.has(key)) return things.get(key);
    const M = B.builder(), n = fine ? 7 : 4, bone = '#e8dcc0', iron = '#8d97a3', gold = '#f0bc3c', wood = '#6b4226', L = (rings, hex, o) => M.loft(0, rings, n, hex, o);
    const femur = (a, b) => { L([[...a, .045, .045], [...b, .045, .045]], bone); for (const p of [a, b]) M.ball(0, p, [.08, .08, .08], n, fine ? 4 : 2, bone); };
    if (name === 'ojo') { M.ball(0, [0, 0, 0], [.105, .115, .095], fine ? 10 : 7, fine ? 6 : 4, '#fff6d8'); M.ball(0, [0, .005, .085], [.035, .062, .02], 5, 2, '#1c1008'); }
    if (name === 'boca') { M.ball(0, [0, 0, 0], [.14, .085, .055], fine ? 10 : 7, 3, '#3a0d18'); for (const y of [-1, 1]) for (let i = -2; i <= 2; i += fine ? 1 : 2) M.loft(0, [[i * .048, y * (.065 - abs(i) * .008), .045, .022, .018], [i * .048, y * .008, .07, .002, .002]], 3, '#fff0d0', {ink: .4}); }
    if (name === 'nucleo') { M.ball(0, [0, 0, 0], [.11, .075, .11], 7, 3, '#c0561a'); M.ball(0, [.02, .05, .02], [.05, .04, .05], 5, 2, '#ffb43c'); }
    if (name === 'ascua') { M.ball(0, [0, 0, 0], [.125, .095, .08], fine ? 10 : 7, 4, '#ff4fd2'); M.ball(0, [0, -.005, .07], [.028, .062, .022], 5, 2, '#fff0ff'); }
    if (name === 'burbuja') { M.ball(0, [0, 0, 0], [.13, .11, .13], 8, 4, '#3a2a52'); M.ball(0, [-.04, .07, .05], [.035, .03, .035], 4, 2, '#b892ea'); }
    if (name === 'calavera') { M.ball(0, [0, .04, 0], [.17, .17, .19], fine ? 10 : 6, fine ? 6 : 3, bone); L([[0, -.08, .05, .10, .07], [0, -.13, .12, .08, .05]], bone); for (const x of [-.065, .065]) M.ball(0, [x, .03, .165], [.048, .052, .035], n, fine ? 3 : 2, '#1d1712'); M.ball(0, [0, -.04, .185], [.02, .028, .02], 4, 2, '#1d1712'); }
    if (name === 'hueso') femur([-.25, -.08, 0], [.25, .08, 0]);
    if (name === 'costillas') { L([[0, -.28, -.08, .04, .04], [0, .28, -.08, .04, .04]], bone); for (let i = 0; i < (fine ? 4 : 3); i++) { const y = -.2 + i * .14; for (const m of [-1, 1]) L([[0, y, -.08, .028, .028], [m * .19, y + .02, -.03, .026, .026], [m * .21, y - .02, .12, .022, .022], [m * .07, y - .06, .19, .012, .012]], bone); } }
    if (name === 'espada') { L([[0, -.35, 0, .012, .004], [0, -.22, 0, .055, .012], [0, .25, 0, .048, .012]], iron); L([[-.17, .26, 0, .025, .025], [.17, .26, 0, .025, .025]], gold); L([[0, .27, 0, .03, .03], [0, .43, 0, .028, .028]], wood); M.ball(0, [0, .45, 0], [.042, .042, .042], n, 3, gold); }
    if (name === 'yelmo') { L([[0, -.10, 0, .19, .19], [0, .02, 0, .185, .185], [0, .12, 0, .13, .13], [0, .17, 0, .04, .04]], iron); L([[0, -.12, 0, .21, .21], [0, -.08, 0, .21, .21]], gold); }
    if (name === 'moneda') L([[0, 0, -.012, .065, .065], [0, 0, .012, .065, .065]], gold, {ink: 0});
    if (name === 'burbuja') M.ball(0, [0, 0, 0], [.07, .07, .07], n, 3, '#d8fff0', {ink: 0});
    const out = M.done(); let low = 1e9, high = -1e9; for (let i = 1; i < out.pos.length; i += 3) { low = min(low, out.pos[i]); high = max(high, out.pos[i]); } out.low = low; out.cache = {}; things.set(key, out); return out;
  }
  // [qué, x, y, z, giro x, giro y, giro z, se ve de lejos]
  const GUTS = [['calavera', -.48, 1.95, .42, .25, .35, -.2, 1], ['costillas', .42, 1.25, -.15, -.2, -.6, .45, 1], ['hueso', -.55, .72, -.30, 0, .8, .5, 1], ['hueso', .62, 2.25, -.45, 1.1, .2, -.7, 0], ['espada', .55, 1.35, .60, .15, -.3, -.85, 1], ['yelmo', -.15, .42, .48, -.35, .2, .3, 1], ['moneda', .10, 1.75, .70, .4, .9, .2, 0], ['moneda', .24, 1.58, .55, 1.2, .1, .8, 0], ['moneda', -.02, 1.52, .62, .2, -.7, 1.1, 0], ['moneda', -.70, 1.30, .20, .9, .4, 0, 0], ['burbuja', -.80, 2.45, -.6, 0, 0, 0, 0], ['burbuja', .85, .90, .85, 0, 0, 0, 0], ['burbuja', -.30, 1.15, -.85, 0, 0, 0, 0]];

  function cube({flat, r, floorAt, size}) {
    const node = new THREE.Group(), group = new THREE.Group(); node.add(group); group.scale.setScalar(size);
    const jelly = (side, opacity, order) => new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, opacity, side, depthWrite: false}), back = jelly(THREE.BackSide, .20, 1), front = jelly(THREE.FrontSide, .27, 2), solid = new THREE.MeshBasicMaterial({vertexColors: true}), edge = new THREE.LineBasicMaterial({color: 0xd9fff0, transparent: true, opacity: .55}), own = [back, front, solid, edge];
    // Sombreado del gel con tarjeta: más denso donde se mira de canto, como un vidrio grueso.
    if (!flat) for (const m of [back, front]) { m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 fhNo,fhEye;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nfhNo=normalMatrix*normal;fhEye=-mvPosition.xyz;'); s.fragmentShader = 'varying vec3 fhNo,fhEye;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat fhR=1.-abs(dot(normalize(fhNo),normalize(fhEye)));diffuseColor.a*=.62+1.5*fhR*fhR;diffuseColor.rgb+=.10*smoothstep(.62,.95,fhR);'); }; m.customProgramCacheKey = () => 'cubo'; }
    const lods = [shell(10), shell(6)].map(m => {
      const pos = new THREE.BufferAttribute(new Float32Array(m.pos), 3); pos.setUsage(THREE.DynamicDrawUsage);
      const col = new Float32Array(m.color); { const c = new THREE.Color(); for (let i = 0; i < m.n; i++) { c.fromArray(col, i * 3); if (!flat) c.convertSRGBToLinear(); else { const n = m.normal; c.multiplyScalar(n[i * 3 + 1] > .5 ? 1.12 : n[i * 3] * .45 + n[i * 3 + 2] * .39 > 0 ? 1 : .78); } c.toArray(col, i * 3); } }
      const geo = new THREE.BufferGeometry(); geo.setIndex(new THREE.BufferAttribute(m.index, 1)); geo.setAttribute('position', pos); geo.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const meshes = (flat ? [new THREE.Mesh(geo, front)] : [new THREE.Mesh(geo, back), new THREE.Mesh(geo, front)]); meshes.forEach((o, i) => { o.renderOrder = flat ? 2 : i + 1; o.frustumCulled = false; group.add(o); });
      const lg = new THREE.BufferGeometry(), lp = new THREE.BufferAttribute(new Float32Array(m.lines), 3); lg.setAttribute('position', lp); const lines = new THREE.LineSegments(lg, edge); lines.frustumCulled = false; lines.renderOrder = 3; group.add(lines);
      return {m, geo, pos, meshes, lg, lp, lines};
    });
    const guts = GUTS.map(([name, x, y, z, rx, ry, rz, keep], i) => {
      const geos = [true, false].map(fine => { const m = thing(name, fine), g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(m.index, 1)); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(m.cache[flat ? 'f' : 'g'] ||= B.colors(m, flat), 3)); return g; });
      const mesh = new THREE.Mesh(geos[0], solid); mesh.rotation.set(rx, ry, rz, 'YXZ'); group.add(mesh); if (name === 'burbuja') mesh.scale.setScalar(.5 + r() * .9);
      return {name, mesh, geos, keep, at: [x, y, z], turn: [rx, ry, rz], phase: r() * 6.28};
    });
    let stride = r() * 6.28, moving = 0, bake = 0; const v = new THREE.Vector3();

    /* La gelatina: dónde queda el punto (x, y, z) del cubo en reposo. */
    const K = {};
    function warp(x, y, z, o) {
      const h = y / SIDE, t = K.t;
      let X = x, Y = y, Z = z;
      X += h * (.035 * sin(t * 1.7 + y * 2.1 + z) + .012 * sin(t * 3.9 + z * 3)); Z += h * .030 * sin(t * 1.45 + y * 1.8 + x * 1.3); Y *= 1 + .012 * sin(t * 2.2) + .008 * sin(t * 3.1 + x * 2);
      // andar: la base se adelanta y lo de arriba la alcanza con retraso
      const w = K.walk; Z += w * .20 * sin(K.stride - h * 2.6) * (.35 + h); Y *= 1 + w * .035 * sin(K.stride * 2); X *= 1 + w * .022 * sin(K.stride * 2 + PI) * (1 - h);
      // embestida: el frente se hincha en una lengua de gelatina
      const front = clamp(z / HALF), near = (1 - min(1, (x / 1.6) ** 2)), tall = max(0, 1 - ((y - 1.25) / 1.7) ** 2);
      Z += K.lunge * (1.15 * front ** 3 * near * tall + .35 * h + .18); Y += K.lunge * .22 * front * h;
      // sacudida: una onda que entra por el frente y sale por atrás
      const j = K.jolt; if (j) { const wave = sin(K.joltT * 24 - (HALF - z) * 3.2); Z += j * (-.20 * front + .10 * wave * h); X += j * .11 * wave * sin(y * 2.4); Y += j * .06 * wave * h; }
      // aplastarse (también para pasar bajo un techo) y derretirse
      const flatY = 1 - K.squash, spread = 1 + K.squash * .42; Y *= flatY; X *= spread; Z *= spread;
      const m = K.melt; if (m) { const a = atan2(z, x), lobe = 1 + .16 * sin(a * 3 + 1.3) + .10 * sin(a * 7 + 4), out = mix(1, (1.42 - .30 * h) * lobe, m); Y *= mix(1, .055 + .05 * (1 - min(1, hypot(x, z) / HALF)), m); X *= out; Z *= out; }
      o[0] = X; o[1] = max(0, Y); o[2] = Z; return o;
    }
    const tmp = [0, 0, 0];
    const deform = (rest, out) => { for (let i = 0; i < rest.length; i += 3) { warp(rest[i], rest[i + 1], rest[i + 2], tmp); out[i] = tmp[0]; out[i + 1] = tmp[1]; out[i + 2] = tmp[2]; } };

    function step(dt, s) {
      const g = s.g; moving += (clamp(s.v / .35) - moving) * min(1, dt * 6); stride += s.v * dt * 4.2 / size;
      K.t = s.t; K.walk = moving * (s.down ? 0 : 1); K.stride = stride; K.lunge = g.lunge || 0; K.jolt = g.jolt || 0; K.joltT = g.joltT || 0; K.melt = clamp(g.melt || 0);
      // bajo un techo más chico que él, se escurre: más bajo y más ancho
      const fit = s.techo ? clamp(1 - (s.techo - .05) / (SIDE * size * 1.04), 0, .45) : 0; K.squash = max(fit, g.squash || 0) + min(0, g.squash || 0) * (fit ? 0 : 1);
      group.position.set(s.x, s.y ?? floorAt(s.x, s.z), s.z); group.rotation.set(0, s.yaw, 0);
      const l = lods[s.lod];
      lods.forEach((q, i) => { for (const o of q.meshes) o.visible = i === s.lod; q.lines.visible = i === s.lod && K.melt < .6; });
      if ((bake -= dt) <= 0 || s.jumped || s.acting) { bake = flat ? .07 : s.far > 14 ? .05 : 0; deform(l.m.pos, l.pos.array); l.pos.needsUpdate = true; l.geo.computeBoundingSphere(); deform(l.m.lines, l.lp.array); l.lp.needsUpdate = true; l.lg.computeBoundingSphere(); }
      for (const q of guts) {
        q.mesh.visible = (!s.lod || !!q.keep) && !(q.name === 'burbuja' && K.melt > .2);
        const geo = q.geos[s.lod ? 1 : 0]; if (q.mesh.geometry !== geo) q.mesh.geometry = geo;
        const bob = (q.name === 'burbuja' ? .16 : .05) * sin(s.t * (q.name === 'burbuja' ? .7 : .9) + q.phase) * (1 - K.melt);
        // dentro del cuerpo las cosas van con un poco de retraso respecto a la piel
        warp(q.at[0], q.at[1] + bob, q.at[2], tmp); const settle = ease(0, .75, K.melt);
        q.mesh.position.set(tmp[0], tmp[1], tmp[2]);
        q.mesh.rotation.set(mix(q.turn[0], q.turn[0] + .12 * sin(s.t * .5 + q.phase), 1 - settle), q.turn[1] + .15 * sin(s.t * .31 + q.phase) * (1 - settle), q.turn[2] + .10 * sin(s.t * .43 + q.phase * 2) * (1 - settle), 'YXZ');
        if (settle) { q.mesh.rotation.x *= 1 - settle; q.mesh.rotation.z = mix(q.mesh.rotation.z, q.name === 'espada' || q.name === 'costillas' ? PI / 2 : 0, settle); q.mesh.position.y = mix(tmp[1], q.name === 'espada' ? .06 : q.name === 'costillas' ? .24 : q.name === 'moneda' ? .06 : .16, settle); }
        // lo de adentro nunca atraviesa el piso, gire como gire
        if (s.acting) { const p = geo.attributes.position, k = q.mesh.scale.y; let low = 0; for (let n = 0; n < p.count; n++) low = min(low, v.fromBufferAttribute(p, n).applyQuaternion(q.mesh.quaternion).y * k); q.mesh.position.y = max(q.mesh.position.y, -low + .005); }
      }
    }
    const dispose = () => { for (const l of lods) { l.geo.dispose(); l.lg.dispose(); } for (const q of guts) for (const g of q.geos) g.dispose(); for (const m of own) m.dispose(); };
    const count = fine => GUTS.reduce((n, q) => n + (fine || q[7] ? thing(q[0], fine).tris : 0), 0);
    return {node, group, lods, guts, step, dispose, tris: [shell(10).tris + count(true), shell(6).tris + count(false)]};
  }

  /* Gestos. lunge: el frente sale; squash: se aplasta (negativo: se estira); jolt: onda de golpe; melt: charco. */
  const ACTIONS = {
    atacar: {T: 1.5, hit: .55, at: u => { const back = ease(0, .34, u) * (1 - ease(.40, .55, u)), out = ease(.40, .55, u) * (1 - ease(.66, 1, u)); return {squash: .13 * back - .07 * out, lunge: -.20 * back + .90 * out, jolt: .25 * arc(u, .55, 1), joltT: u}; }},
    golpe: {T: .8, hit: 0, at: (u, t) => ({jolt: arc(u, 0, 1) * (1 - u * .5) * 1.25, joltT: t, squash: .10 * arc(u, 0, .45)})},
    caer: {T: 2.6, hit: 0, stays: true, at: (u, t) => ({jolt: arc(u, 0, .4), joltT: t, squash: -.08 * arc(u, .05, .3), melt: ease(.22, 1, u)})}
  };

  /* Cieno gris: Mediano según el SRD 5.1. Quieto parece roca mojada; ataca con un seudópodo. Opaco, con restos de metal corroído. */
  const domes = new Map();
  // Cada cieno: sus tres tonos, cuánto más grande es, qué tan alto se para y qué lleva encima.
  const GRAY = {name: 'gris', rock: '#7d8288', dark: '#4d535c', wet: '#c3ccd4', grow: 1, tall: 1, rust: true};
  const OCHRE = {name: 'ocre', rock: '#e0a21e', dark: '#9c5a10', wet: '#ffe27a', grow: 1.6, tall: 1.15, scraps: [['ojo', -.17, .36, .52, 0, -.2, 0], ['ojo', .19, .40, .50, 0, .2, 0], ['nucleo', -.34, .40, -.10, 0, 0, 0], ['nucleo', .30, .42, -.24, 0, 0, 0], ['nucleo', .02, .49, .02, 0, 0, 0], ['hueso', -.12, .42, -.42, .3, .8, .2]]};
  const PUDDING = {name: 'negro', rock: '#1d1826', dark: '#0b090f', wet: '#7b4fb0', grow: 1.75, tall: 1.4, scraps: [['ascua', -.19, .37, .58, -.2, -.2, -.35], ['ascua', .19, .37, .58, -.2, .2, .35], ['ascua', .02, .50, .34, -.5, 0, 0], ['burbuja', -.36, .38, -.14, 0, 0, 0], ['burbuja', .28, .44, -.20, 0, 0, 0], ['burbuja', -.05, .48, -.20, 0, 0, 0], ['calavera', .20, .40, .10, -.3, .4, .3]]};
  // Farfullador: una masa de carne llena de ojos y bocas que no paran. Mediano según el SRD 5.1.
  const MOUTHER = {name: 'boca', rock: '#c9707a', dark: '#7a3348', wet: '#f4b0a4', grow: 1, tall: 1.75, bit: 1.5, scraps: [['ojo', -.22, .36, .50, 0, -.3, 0], ['boca', .14, .22, .66, 0, .15, .2], ['ojo', .34, .42, .34, 0, .7, 0], ['ojo', .06, .50, .24, -.5, 0, 0], ['boca', -.30, .42, .18, -.5, -.7, -.3], ['boca', .42, .32, -.10, -.3, 1.5, .2], ['ojo', -.44, .34, -.14, 0, -1.5, 0], ['boca', .02, .46, -.34, -.8, 3.1, 0], ['ojo', -.14, .52, -.06, -1.2, 0, 0], ['ojo', .20, .40, -.44, 0, 2.6, 0], ['boca', -.38, .22, .40, 0, -.8, .4]]};
  function dome(n, rings, D = GRAY) {
    const key = D.name + n + ':' + rings; if (domes.has(key)) return domes.get(key);
    const P = [], K = [], I = [], C = [], rock = new THREE.Color(D.rock), dark = new THREE.Color(D.dark), wet = new THREE.Color(D.wet), c = new THREE.Color();
    for (let j = 0; j <= rings; j++) for (let i = 0; i < n; i++) {
      const a = i / n * 2 * PI, u = j / rings, lobe = 1 + .14 * sin(a * 3 + 1) + .09 * sin(a * 5 + 2.6), rad = .78 * lobe * cos(u * PI / 2) ** .55, y = .50 * sin(u * PI / 2) * (1 + .22 * sin(a * 4 + u * 7) * (1 - u) * u * 2);
      P.push(cos(a) * rad, y, sin(a) * rad); K.push(1);
      const noise = sin(a * 5 + u * 11) + sin(a * 2 - u * 17); c.copy(rock); if (noise > 1.15) c.lerp(dark, .45); else if (noise < -1.5) c.lerp(wet, .4); if (j === 0) c.lerp(dark, .7); C.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n, d = a + n, e = b + n; I.push(a, d, b, b, d, e); }
    const out = {n: P.length / 3, pos: new Float32Array(P), color: new Float32Array(C), index: new Uint16Array(I), tris: I.length / 3};
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(out.pos, 3)); geo.setIndex(new THREE.BufferAttribute(out.index, 1)); geo.computeVertexNormals(); out.normal = geo.attributes.normal.array; geo.dispose(); domes.set(key, out); return out;
  }
  const SCRAPS = [['yelmo', -.34, .36, -.18, .5, .2, -.7], ['espada', .30, .34, -.10, -1.2, .6, .4], ['hueso', -.05, .45, .10, .1, 1.1, .2], ['moneda', .18, .44, .22, -1.3, 0, 0]];
  function ooze({flat, r, floorAt, size: asked}, D = GRAY) {
    const size = asked * D.grow, SCRAPS_ = D.scraps || SCRAPS;
    const node = new THREE.Group(), group = new THREE.Group(); node.add(group); group.scale.setScalar(size);
    const skin = new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide}), scrap = new THREE.MeshBasicMaterial({vertexColors: true});
    const lods = [dome(28, 11, D), dome(14, 6, D)].map(m => {
      const pos = new THREE.BufferAttribute(new Float32Array(m.pos), 3); pos.setUsage(THREE.DynamicDrawUsage); const col = B.colors({...m, n: m.n}, flat);
      const geo = new THREE.BufferGeometry(); geo.setIndex(new THREE.BufferAttribute(m.index, 1)); geo.setAttribute('position', pos); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m.normal), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
      const mesh = new THREE.Mesh(geo, skin); mesh.frustumCulled = false; group.add(mesh); return {m, geo, pos, col, mesh};
    });
    const bits = SCRAPS_.map(([name, x, y, z, rx, ry, rz]) => { const m = thing(name, false), g = new THREE.BufferGeometry(), col = B.colors(m, flat), rust = new THREE.Color(flat ? '#8a5a3c' : '#4a2a18'); for (let i = 0; i < col.length && D.rust; i += 3) { col[i] = mix(col[i], rust.r, .6); col[i + 1] = mix(col[i + 1], rust.g, .6); col[i + 2] = mix(col[i + 2], rust.b, .6); } g.setIndex(new THREE.BufferAttribute(m.index, 1)); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const mesh = new THREE.Mesh(g, scrap); mesh.rotation.set(rx, ry, rz); mesh.scale.setScalar(.8 * (D.bit || 1)); group.add(mesh); return {mesh, g, name, at: [x, y, z], rot: [rx, ry, rz], lie: name === 'espada' ? PI / 2 : name === 'hueso' ? -.31 : 0}; });
    const K = {}, tmp = [0, 0, 0], v = new THREE.Vector3();
    let stride = r() * 6.28, moving = 0, wait = 0;
    function warp(x, y, z, o) {
      const t = K.t, h = clamp(y / .5), d = hypot(x, z) || 1e-6, a = atan2(z, x);
      let X = x, Y = y, Z = z;
      // respira despacio, como barro
      const swell = 1 + .035 * sin(t * 1.4 + a * 3) * (1 - h); X *= swell; Z *= swell; Y *= D.tall * (1 + .05 * sin(t * 1.1 + d * 5));
      // repta: el frente se estira y la cola lo alcanza
      const w = K.walk; Z += w * .16 * sin(K.stride + (z > 0 ? 0 : -1.6)) * abs(z); Y *= 1 + w * .10 * sin(K.stride * 2 - z * 3);
      // seudópodo: un brazo que se levanta del frente y cae hacia adelante
      if (K.reach || K.rise) { const k = ease(0, .75, 1 - hypot(x / .70, (z - .30) / .60)); Y += k * (K.rise * .95 + K.reach * .22); Z += k * K.reach * 1.35; X *= 1 - k * .25 * max(K.reach, K.rise); }
      const j = K.jolt; if (j) { const wave = sin(K.joltT * 22 - z * 5); X += j * .10 * wave * (.4 + h); Z -= j * .16 * clamp(z / .8); Y *= 1 + j * .22 * wave * h; }
      const m = K.melt; if (m) { X *= 1 + m * .55; Z *= 1 + m * .55; Y *= 1 - m * .90; }
      o[0] = X; o[1] = max(0, Y); o[2] = Z; return o;
    }
    function step(dt, s) {
      const g = s.g; moving += (clamp(s.v / .2) - moving) * min(1, dt * 6); stride += s.v * dt * 9 / size;
      Object.assign(K, {t: s.t, walk: s.down ? 0 : moving, stride, reach: g.reach || 0, rise: g.rise || 0, jolt: g.jolt || 0, joltT: g.joltT || 0, melt: clamp(g.melt || 0)});
      group.position.set(s.x, s.y ?? floorAt(s.x, s.z), s.z); group.rotation.set(0, s.yaw, 0);
      lods.forEach((q, i) => { q.mesh.visible = i === s.lod; });
      if ((wait -= dt) <= 0 || s.jumped || s.acting) {
        wait = flat ? .07 : s.far > 14 ? .05 : 0; const l = lods[s.lod], rest = l.m.pos, out = l.pos.array; for (let i = 0; i < rest.length; i += 3) { warp(rest[i], rest[i + 1], rest[i + 2], tmp); out[i] = tmp[0]; out[i + 1] = tmp[1]; out[i + 2] = tmp[2]; } l.pos.needsUpdate = true; l.geo.computeVertexNormals(); l.geo.computeBoundingSphere();
        // la luz se pinta en el color, con el mismo corte de dos tonos que los demás
        const nm = l.geo.attributes.normal.array, col = l.geo.attributes.color; for (let i = 0; i < l.m.n; i++) { const d = nm[i * 3] * .45 + nm[i * 3 + 1] * .80 + nm[i * 3 + 2] * .39, lit = d > .88 ? 1.22 : d > .35 ? 1 : d > 0 ? .80 : .62; for (let k = 0; k < 3; k++) col.array[i * 3 + k] = l.col[i * 3 + k] * lit; } col.needsUpdate = true;
      }
      for (const q of bits) { q.mesh.visible = !s.lod; if (q.name === 'boca') q.mesh.scale.y = .8 * 1.5 * (.45 + .55 * abs(sin(s.t * 5 + q.at[0] * 19)) * (1 - K.melt)); warp(q.at[0], q.at[1], q.at[2], tmp); q.mesh.position.set(tmp[0], tmp[1] * (1 - K.melt), tmp[2]); const flatten = ease(0, .8, K.melt); q.mesh.rotation.set(q.rot[0] * (1 - flatten), q.rot[1], mix(q.rot[2], q.lie, flatten)); const p = q.g.attributes.position; if (s.acting || K.melt) { q.mesh.updateMatrix(); let low = 0; for (let i = 0; i < p.count; i++) low = min(low, v.fromBufferAttribute(p, i).applyQuaternion(q.mesh.quaternion).y * q.mesh.scale.x); q.mesh.position.y = max(q.mesh.position.y, -low); } }
    }
    const dispose = () => { for (const l of lods) l.geo.dispose(); for (const q of bits) q.g.dispose(); for (const m of [skin, scrap]) m.dispose(); };
    const extra = SCRAPS_.reduce((n, q) => n + thing(q[0], false).tris, 0);
    return {node, group, lods, step, dispose, tris: [dome(28, 11, D).tris + extra, dome(14, 6, D).tris]};
  }
  const OOZE_ACTS = {
    atacar: {T: 1.25, hit: .58, at: u => { const up = ease(.05, .40, u) * (1 - ease(.46, .60, u)), hit = ease(.44, .58, u) * (1 - ease(.70, 1, u)); return {rise: up, reach: hit, jolt: .15 * arc(u, .58, 1), joltT: u}; }},
    golpe: {T: .7, hit: 0, at: (u, t) => ({jolt: arc(u, 0, 1) * (1 - u * .4), joltT: t})},
    caer: {T: 2.2, hit: 0, stays: true, at: (u, t) => ({jolt: arc(u, 0, .4), joltT: t, melt: ease(.2, 1, u)})}
  };
  B.register('gray-ooze', {name: 'Cieno gris', height: .55, radius: .9, speed: .5, view: 5, actions: OOZE_ACTS, make: ooze});
  B.register('ochre-jelly', {name: 'Gelatina ocre', height: 1.0, radius: 1.4, speed: .7, view: 7, actions: OOZE_ACTS, make: o => ooze(o, OCHRE)});
  B.register('gibbering-mouther', {name: 'Farfullador', height: .95, radius: .9, speed: .6, view: 5, actions: OOZE_ACTS, make: o => ooze(o, MOUTHER)});
  B.register('black-pudding', {name: 'Pudín negro', height: 1.3, radius: 1.5, speed: 1, view: 7.6, actions: OOZE_ACTS, make: o => ooze(o, PUDDING)});

  B.register('gelatinous-cube', {name: 'Cubo gelatinoso', height: SIDE, radius: 1.5, speed: .75, actions: ACTIONS, make: cube});
});
