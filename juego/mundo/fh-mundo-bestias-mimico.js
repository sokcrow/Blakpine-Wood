/* Lumen · el mímico. No tiene modelo propio: usa las mismas piezas y la misma pintura que los muebles del juego (FHMundoMuebles y FHMundoCosas),
 * así que posado (s.posado) no se distingue de un mueble de verdad. Al despertar, la parte de arriba se abre como quijada y salen dientes y lengua.
 * Uso:  create({kind: 'mimic', pieza: {kind: 'baul' | 'table' | 'stool' | 'banca' | 'barrel', w, d, tint, respaldo, tipo}, hacer: view.model})
 * pieza: el mueble que imita, igual que como se pone en el mapa. hacer: la función que arma piezas en el juego; sin ella las arma aquí. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  factory(root, ...(node ? [require('../assets/vendor/three.min.js'), require('./fh-mundo-bestias-cuerpo.js'), require('./fh-mundo-cosas.js'), require('./fh-mundo-muebles.js')] : [root.THREE, root.FHMundoBestiasCuerpo, root.FHMundoCosas, root.FHMundoMuebles]));
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root, THREE, B, C, M) {
  'use strict';
  const {sin, cos, abs, min, max, PI} = Math, {clamp, ease, mix, arc, V} = B;
  // A qué altura se abre cada mueble: la tapa del cofre, la cubierta de la mesa, el asiento…
  const CUT = {baul: .33, table: .71, stool: .38, banca: .395, barrel: .70}, ROUND = {stool: .15, barrel: .29};
  const LEN = [.13, .12, .11, .10, .09, .08];

  // Se parte el mueble en lo de abajo y lo de arriba, cara por cara y trazo por trazo, sin cambiar nada de cómo se ve.
  function split(list, cut) {
    const half = top => list.map(s => {
      const keep = s.faces.map(f => (f.reduce((n, p) => n + p[1], 0) / f.length > cut) === top), pick = a => a && a.filter((_, i) => keep[i]);
      return {...s, faces: pick(s.faces), planes: pick(s.planes), nrm: pick(s.nrm), uv: pick(s.uv), faceTint: pick(s.faceTint), edges: s.edges?.filter(([p, q]) => { const y = (p[1] + q[1]) / 2; return abs(y - cut) < .004 || (y > cut) === top; })};
    }).filter(s => s.faces.length);
    return [half(false), half(true)];
  }

  // Armado propio, para el visor y las pruebas: las mismas caras con la misma lámina.
  let atlas = null;
  function own(list, flat) {
    const pos = [], col = [], uv = [], ink = [], out = new THREE.Group(), c = new THREE.Color();
    for (const s of list) {
      if (s.hidden) continue;
      s.faces.forEach((f, i) => { const N = s.planes[i], light = .74 + .32 * max(0, N[0] * .45 + N[1] * .8 + N[2] * .39); c.set(s.faceTint?.[i] || s.tint || '#ffffff').convertSRGBToLinear(); for (let k = 1; k + 1 < f.length; k++) for (const j of [0, k, k + 1]) { pos.push(...f[j]); col.push(c.r * light, c.g * light, c.b * light); uv.push(...(s.uv ? s.uv[i][j] : [0, 0])); } });
      for (const [p, q] of s.edges || (s.ink === false ? [] : s.faces.flatMap(f => f.map((p, k) => [p, f[(k + 1) % f.length]])))) ink.push(...p, ...q);
    }
    if (!atlas && root.document) { const el = root.document.createElement('canvas'), side = 128; el.width = C.COLS * side; el.height = C.ROWS * side; C.paint(el.getContext('2d'), side); atlas = new THREE.CanvasTexture(el); atlas.encoding = THREE.sRGBEncoding; }
    const geo = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['color', col, 3], ['uv', uv, 2]]) geo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k));
    out.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: atlas, vertexColors: true})));
    if (ink.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ink), 3)); out.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({color: 0x2a1f1a, transparent: true, opacity: .55}))); }
    return out;
  }

  function make({flat, r, floorAt, size, pieza, hacer}) {
    const spec = typeof pieza === 'string' ? {kind: pieza} : pieza || {kind: 'baul'}, kind = spec.kind, cut = CUT[kind];
    if (!cut) throw new RangeError('El mímico no sabe imitar: ' + kind);
    const what = {...spec, ...(kind === 'barrel' && !spec.tipo ? {tipo: 'cerrado'} : {}), x: 0, y: 0, z: 0, yaw: 0}, solids = (M.things[kind] || C.things[kind])(what).filter(s => !s.hidden);
    const lo = [0, 1, 2].map(k => min(...solids.map(s => s.lo[k]))), hi = [0, 1, 2].map(k => max(...solids.map(s => s.hi[k]))), w = hi[0] - lo[0], d = hi[2] - lo[2], [low, high] = split(solids, cut), round = ROUND[kind];
    const build = list => { const o = hacer ? hacer(list) : own(list, flat); o.matrixAutoUpdate = true; return o; };
    const node = new THREE.Group(), group = new THREE.Group(), body = new THREE.Group(), lid = new THREE.Group(), lidIn = new THREE.Group(), hinge = [0, cut, lo[2] + .02];
    node.add(group); group.scale.setScalar(size); group.add(body); body.add(build(low), lid); lid.position.set(...hinge); lid.add(lidIn); lidIn.position.set(0, -hinge[1], -hinge[2]); lidIn.add(build(high));

    // La boca: encías oscuras y dientes de hueso en las dos orillas. Todo hecho con las mismas piezas del juego.
    const gum = y => round ? C.put([C.lathe([[round * .9, 0, 'tela'], [round * .9, .004], [0, .004]], {n: 10, turns: 1, tint: '#4a121a'})], {y}) : [C.slab(w * .86, .004, d * .84, 'tela', {at: [0, y, 0], tint: '#4a121a'})];
    const spots = [], across = round ? 0 : max(5, Math.round(w / .12)), X = w / 2 - .07, Z = d / 2 - .06;
    if (round) for (let i = 0; i < 11; i++) { const a = (i / 11 - .5) * PI * 1.5; spots.push([sin(a) * round * .84, cos(a) * round * .84]); }
    else { for (let i = 0; i < across; i++) spots.push([-X + i / (across - 1) * X * 2, Z]); for (const m of [-1, 1]) for (const z of [Z - .11, Z - .23]) spots.push([m * X, z]); }
    const tooth = (x, y, z, h, down) => C.put([C.lathe([[.020, 0, 'asta'], [.012, h * .55], [0, h]], {n: 5, turns: 1, tint: '#d8cdb0', ink: []})], {x, y, z, tip: down ? PI : 0});
    const lower = build([...gum(cut + .002), ...spots.flatMap(([x, z], i) => tooth(x, cut, z, .075 + .03 * (i % 2), false))]), upper = build([...gum(cut - .002), ...spots.flatMap(([x, z], i) => tooth(x * .9, cut, z * .95, .065 + .03 * ((i + 1) % 2), true))]);
    body.add(lower); lidIn.add(upper);

    const tongue = LEN.map((len, i) => { const r0 = mix(.062, .022, i / LEN.length), r1 = mix(.062, .022, (i + 1) / LEN.length), seg = build(C.put([C.lathe([[r0, 0, 'tela'], [r1, len * 1.06], ...(i === LEN.length - 1 ? [[0, len * 1.2]] : [])], {n: 7, turns: 1, tint: '#a2404c', ink: []})], {tip: PI / 2})); body.add(seg); return seg; });
    const solidPoints = list => list.flatMap(s => s.faces.flat()), feet = solidPoints(low), crown = solidPoints(high);

    const seed = r() * 9, from = V(0, 0, 1), dir = V(), v = V();
    let creep = 0, gy = null, perch = null;
    function step(dt, s) {
      const g = s.g, t = s.t + seed, go = clamp(s.v / .25), dead = clamp(g.limp || 0); creep += dt * (s.v + abs(s.spin) * .3) * 9;
      perch = perch === null || s.jumped ? (s.posado ? 1 : 0) : clamp(perch + (s.posado && !s.down && !s.acting ? dt * 2 : -dt * 6));
      const open = 1 - perch, hop = abs(sin(creep * .5)) * go * open, y0 = s.y ?? floorAt(s.x, s.z); gy = gy === null || s.jumped ? y0 : gy + (y0 - gy) * min(1, dt * 8);
      group.position.set(s.x, gy, s.z); group.rotation.set(0, s.yaw, 0);
      const squash = (g.squash || 0) * .4;
      body.position.set(g.x || 0, hop * .07 + (g.y || 0), g.z || 0); body.scale.set(1 + squash * .25, 1 - squash, 1 + squash * .2);
      body.rotation.set((g.pitch || 0) * .8 + .07 * sin(creep) * go * open, 0, (g.roll || 0) * .8 + .08 * cos(creep * .5) * go * open);
      const gape = open * mix(.20 + .05 * sin(t * 1.7) + .12 * hop + (g.jaw || 0) * .8, .10, dead);
      lid.rotation.x = -gape; lower.visible = upper.visible = gape > .03 && !s.lod;
      // lo que toque el piso lo levanta: nada se hunde
      group.updateMatrixWorld(true); const floorY = floorAt(s.x, s.z);
      if (body.rotation.x || body.rotation.z || g.y) { let y = 1e9; for (const [list, m] of [[feet, body.matrixWorld], [crown, lidIn.matrixWorld]]) for (const p of list) y = min(y, v.set(p[0], p[1], p[2]).applyMatrix4(m).y); if (y < floorY || dead) { body.position.y += (floorY - y) / size; group.updateMatrixWorld(true); } }
      // la lengua: recogida dentro, colgando, de latigazo o tirada en el piso
      const out = open > .5 && !s.lod, lash = g.lash || 0, w2 = sin(t * 2.1);
      const pts = [V(0, cut - .02, -.05), V(0, cut + .06, Z), V(.05 * w2, cut - .06, Z + .24), V(.12 * w2, cut - .16 + .03 * w2, Z + .30)];
      const to = (a, k) => k && pts.forEach((p, i) => p.lerp(V(...a[i]), clamp(k)));
      to([[0, cut - .02, -.05], [0, cut + .35, Z + .2], [0, cut + .25, Z + .75], [0, cut + .02, Z + 1.1]], lash);
      to([[0, cut - .02, -.05], [0, cut + .03, Z + .14], [.10, .06, Z + .34], [.30, .05, Z + .46]], dead);
      const line = B.lay(B.curve(...pts, LEN), body.matrixWorld, floorY + .065 * size, dead * .8);
      tongue.forEach((seg, i) => { seg.visible = out; seg.position.copy(line[i]); seg.quaternion.setFromUnitVectors(from, dir.subVectors(line[i + 1], line[i]).normalize()); });
    }
    const count = o => { let n = 0; o.traverse(m => { if (m.isMesh) n += (m.geometry.index?.count || m.geometry.attributes.position.count) / 3; }); return n; };
    const all = count(node), plain = all - count(lower) - count(upper) - tongue.reduce((n, o) => n + count(o), 0);
    return {node, group, step, pieza: kind, tris: [all, plain], dispose: () => node.traverse(o => o.geometry?.dispose())};
  }

  const ACTIONS = {
    atacar: {T: 1.3, hit: .56, at: u => { const back = ease(0, .3, u) * (1 - ease(.42, .54, u)), hit = ease(.42, .56, u) * (1 - ease(.72, 1, u)); return {jaw: 1.1 * ease(.05, .35, u) * (1 - ease(.56, .64, u)), lash: ease(.38, .52, u) * (1 - ease(.62, .92, u)), z: -.12 * back + .45 * hit, y: .22 * arc(u, .40, .68), pitch: -.18 * back + .22 * hit}; }},
    golpe: {T: .65, hit: 0, at: (u, t) => { const k = arc(u, 0, .9); return {z: -.18 * k, pitch: -.18 * k, roll: .12 * sin(t * 28) * (1 - u), jaw: .5 * k, squash: .2 * k}; }},
    caer: {T: 2.0, hit: 0, stays: true, at: (u, t) => { const down = ease(.35, .8, u); return {jaw: .8 * arc(u, 0, .5), limp: down, squash: down, roll: .18 * sin(t * 20) * arc(u, 0, .35)}; }}
  };
  B.register('mimic', {name: 'Mímico', height: .8, radius: .6, speed: .7, view: 4.4, look: .35, actions: ACTIONS, make});
});
