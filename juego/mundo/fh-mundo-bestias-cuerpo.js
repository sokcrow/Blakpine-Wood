/* Lumen · los cuerpos de las criaturas de cueva: lo que comparten todas. Cada esqueleto (arañas, cienos…) vive en su archivo y se apunta aquí con register().
 * El nombre de cada criatura es su id del SRD 5.1 (giant-spider, gelatinous-cube…), el mismo que usa el combate como beingId.
 * Uso:  const c = FHMundoBestiasCuerpo.create({kind, seed, flat, floorAt});  escena.add(c.node);  c.step(dt, {x, z, yaw, y, far, techo});
 * Gestos: c.play('atacar' | 'golpe' | 'caer' | 'levantar'). Quieto y caminar salen solos según lo que se mueva.
 * Para el combate trae la misma forma que un cuerpo de persona: height, strike(), feel(), closed(), armed, sheath. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('../assets/vendor/three.min.js') : root.THREE));
  if (node) module.exports = api;
  root.FHMundoBestiasCuerpo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE) {
  'use strict';
  const {sin, cos, abs, min, max, hypot, atan2, sqrt, PI} = Math, TAU = PI * 2;
  const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k, arc = (u, a, b) => u <= a || u >= b ? 0 : sin(PI * (u - a) / (b - a)), turn = (a, b) => atan2(sin(b - a), cos(b - a));
  function luck(text) { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, h | 1); h ^= h + Math.imul(h ^ h >>> 7, h | 61); return ((h ^ h >>> 14) >>> 0) / 4294967296; }; }

  /* ---- constructor de mallas de pocos triángulos. Cada vértice trae color, cuánto contorno lleva y a qué hueso sigue. */
  function builder() {
    const P = [], C = [], K = [], B = [], I = [];
    const color = new Map(), rgb = hex => { let c = color.get(hex); if (!c) color.set(hex, c = new THREE.Color(hex)); return c; };
    const vert = (p, hex, bone, ink) => { const c = rgb(hex); P.push(p[0], p[1], p[2]); C.push(c.r, c.g, c.b); K.push(ink); B.push(bone); return P.length / 3 - 1; };
    const tri = (a, b, c) => I.push(a, b, c);
    /* Un tubo que sigue una línea: rings = [[x, y, z, ancho, alto, color?]]. sides: lados del corte. Las puntas se cierran. */
    function loft(bone, rings, sides, hex, {ink = 1, paint = null, flatBelow = 1} = {}) {
      const ids = [], up = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), t = new THREE.Vector3();
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i], a = rings[max(0, i - 1)], b = rings[min(rings.length - 1, i + 1)];
        d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); up.set(0, 1, 0); if (abs(d.y) > .92) up.set(0, 0, 1); s.crossVectors(up, d).normalize(); t.crossVectors(d, s);
        const ring = []; for (let j = 0; j < sides; j++) { const w = j / sides * TAU + PI / sides, cx = cos(w) * r[3], sy = sin(w) * r[4] * (sin(w) < 0 ? flatBelow : 1), p = [r[0] + s.x * cx + t.x * sy, r[1] + s.y * cx + t.y * sy, r[2] + s.z * cx + t.z * sy]; ring.push(vert(p, paint ? paint(p, i, w) : r[5] || hex, bone, ink)); }
        ids.push(ring);
      }
      for (let i = 0; i + 1 < ids.length; i++) for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; tri(ids[i][j], ids[i][k], ids[i + 1][k]); tri(ids[i][j], ids[i + 1][k], ids[i + 1][j]); }
      for (const [i, flip] of [[0, true], [rings.length - 1, false]]) { const r = rings[i], c = vert([r[0], r[1], r[2]], paint ? paint([r[0], r[1], r[2]], i, PI / 2) : r[5] || hex, bone, ink); for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; flip ? tri(c, ids[i][k], ids[i][j]) : tri(c, ids[i][j], ids[i][k]); } }
    }
    // Una bola con la forma que se pida (radios [x, y, z]).
    function ball(bone, at, r, sides, stacks, hex, opt) { const rings = []; for (let i = 0; i <= stacks; i++) { const a = -PI / 2 + PI * (.04 + .92 * i / stacks), k = cos(a); rings.push([at[0], at[1], at[2] + r[2] * sin(a), r[0] * k, r[1] * k]); } loft(bone, rings, sides, hex, opt); }
    function done() {
      const n = P.length / 3, g = {n, pos: new Float32Array(P), color: new Float32Array(C), ink: new Float32Array(K), bone: new Uint16Array(B), index: new Uint16Array(I), tris: I.length / 3};
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(g.pos, 3)); geo.setIndex(new THREE.BufferAttribute(g.index, 1)); geo.computeVertexNormals(); g.normal = geo.attributes.normal.array; geo.dispose(); return g;
    }
    return {loft, ball, vert, tri, done};
  }

  // Colores listos para cada manera de dibujar: con tarjeta van en lineal; en Vista sencilla llevan la sombra pintada.
  function colors(m, flat) {
    const out = new Float32Array(m.n * 3), c = new THREE.Color();
    for (let i = 0; i < m.n; i++) { c.setRGB(m.color[i * 3], m.color[i * 3 + 1], m.color[i * 3 + 2]); if (!flat) c.convertSRGBToLinear(); const l = flat && m.normal[i * 3] * .45 + m.normal[i * 3 + 1] * .8 + m.normal[i * 3 + 2] * .39 <= 0 ? .72 : 1; out[i * 3] = c.r * l; out[i * 3 + 1] = c.g * l; out[i * 3 + 2] = c.b * l; }
    return out;
  }

  /* ---- malla con huesos. Mismo sombreado de dos tonos y contorno que los animales de granja.
   * En Vista sencilla la piel se calcula aquí y se entrega como una malla corriente. */
  const SKIN = 'mat4 fhS=skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ;fhNo=mat3(modelMatrix)*(fhS*vec4(normal,0.)).xyz;';
  function skinned(models, bones, rest, flat) {
    const group = new THREE.Group(), node = new THREE.Group(), list = bones.map(b => b.node), skeleton = new THREE.Skeleton(list, rest.map(p => new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])));
    bones.forEach((b, i) => { const up = b.up >= 0 ? rest[b.up] : [0, 0, 0]; list[i].position.set(rest[i][0] - up[0], rest[i][1] - up[1], rest[i][2] - up[2]); (b.up >= 0 ? list[b.up] : group).add(list[i]); }); node.add(group);
    let skin, ink = null, shade = null; const mats = [];
    if (flat) mats.push(skin = new THREE.MeshBasicMaterial({vertexColors: true}));
    else {
      skin = new THREE.MeshBasicMaterial({vertexColors: true, skinning: true}); ink = new THREE.MeshBasicMaterial({skinning: true, side: THREE.BackSide}); shade = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, skinning: true});
      skin.onBeforeCompile = s => { s.vertexShader = 'varying vec3 fhNo;\n' + s.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + SKIN); s.fragmentShader = 'varying vec3 fhNo;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat fhL=dot(normalize(fhNo),vec3(.45,.80,.39));diffuseColor.rgb*=mix(vec3(.60,.52,.60),vec3(1.),smoothstep(-.02,.03,fhL))*(1.+.16*smoothstep(.80,.84,fhL));'); }; skin.customProgramCacheKey = () => 'bestias';
      ink.onBeforeCompile = s => { s.vertexShader = 'attribute float _ink;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position+normal*_ink*clamp(length((modelViewMatrix*(boneMatX*vec4(position,1.))).xyz)*.0018,.0035,.06);'); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vec3(.017,.010,.007);'); }; ink.customProgramCacheKey = () => 'bestias-tinta';
      mats.push(skin, ink, shade);
    }
    const lods = models.map(m => {
      const geo = new THREE.BufferGeometry(), A = (a, n) => new THREE.BufferAttribute(a, n); geo.setIndex(A(m.index, 1)); geo.setAttribute('normal', A(m.normal, 3)); geo.setAttribute('color', A(m.cache[flat ? 'f' : 'g'] ||= colors(m, flat), 3));
      let mesh, rim = null, soft = null;
      if (flat) { soft = A(new Float32Array(m.pos), 3); soft.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', soft); mesh = new THREE.Mesh(geo, skin); }
      else {
        const idx = new Uint16Array(m.n * 4), w = new Float32Array(m.n * 4); for (let i = 0; i < m.n; i++) { idx[i * 4] = m.bone[i]; w[i * 4] = 1; }
        geo.setAttribute('position', A(m.pos, 3)); geo.setAttribute('_ink', A(m.ink, 1)); geo.setAttribute('skinIndex', A(idx, 4)); geo.setAttribute('skinWeight', A(w, 4));
        const eye = new THREE.Matrix4(), bind = o => { o.bind(skeleton, eye); o.bindMode = 'detached'; o.bindMatrixInverse.identity(); o.frustumCulled = false; o.matrixAutoUpdate = false; return o; };
        mesh = bind(new THREE.SkinnedMesh(geo, skin)); mesh.customDepthMaterial = shade; mesh.castShadow = true; rim = bind(new THREE.SkinnedMesh(geo, ink));
      }
      mesh.frustumCulled = false; node.add(mesh); if (rim) node.add(rim); return {m, geo, mesh, rim, soft};
    });
    const world = bones.map(() => new THREE.Matrix4()), pose = () => { group.updateMatrixWorld(true); list.forEach((b, i) => world[i].multiplyMatrices(b.matrixWorld, skeleton.boneInverses[i])); };
    // El punto más bajo del cuerpo tal como está: sirve para que nada se hunda en el piso.
    function lowest(l) { const m = l.m, p = m.pos; let y = 1e9; for (let i = 0; i < m.n; i++) { const e = world[m.bone[i]].elements; y = min(y, e[1] * p[i * 3] + e[5] * p[i * 3 + 1] + e[9] * p[i * 3 + 2] + e[13]); } return y; }
    function bake(l) { const m = l.m, p = m.pos, o = l.soft.array; for (let i = 0; i < m.n; i++) { const e = world[m.bone[i]].elements, x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; o[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; o[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; o[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } l.soft.needsUpdate = true; l.geo.computeBoundingSphere(); }
    const dispose = () => { for (const l of lods) l.geo.dispose(); for (const m of mats) m.dispose(); skeleton.dispose?.(); };
    return {node, group, bones: list, lods, pose, lowest, bake, dispose};
  }

  /* ---- la criatura: quién es, qué gesto trae y con cuánto detalle se dibuja. */
  const KINDS = new Map(), register = (kind, def) => { KINDS.set(kind, def); };
  function create(o) {
    const def = KINDS.get(o.kind); if (!def) throw new RangeError('Criatura sin cuerpo: ' + o.kind);
    const r = luck(o.seed ?? o.kind), flat = !!o.flat, floorAt = o.floorAt || (() => 0), body = def.make({flat, r, floorAt, size: o.size || 1});
    const live = [], P = {}, me = {kind: o.kind, node: body.node, height: def.height * (o.size || 1), radius: def.radius * (o.size || 1), speed: 0, lod: 0, armed: false, sheath: null, down: false, doing: 'quieto', gestures: ['quieto', 'caminar', ...Object.keys(def.actions)]};
    let t = r() * 30, px = null, pz = 0, pyaw = 0, vx = 0, vz = 0, vyaw = 0, due = 0;
    me.play = name => {
      if (name === 'levantar') { for (const a of live) a.out = true; me.down = false; return true; }
      const g = def.actions[name]; if (!g || me.down) return false; const now = live.find(a => !a.out);
      if (now && now.name === 'golpe' && name === 'atacar' && now.t < now.g.T * .5) return false;
      for (const a of live) a.out = true; live.push({name, g, t: 0, w: 0, out: false}); if (g.stays) me.down = true; return true;
    };
    me.strike = () => { me.play('atacar'); return true; };
    me.feel = mood => { if (mood === 'dolor') me.play('golpe'); };
    me.closed = () => {};
    // Cuánto tarda el golpe en llegar desde que se pide, para que el daño se vea en su momento.
    me.impact = def.actions.atacar.T * def.actions.atacar.hit;
    function mixup(dt) {
      for (const k in P) P[k] = 0; me.doing = null;
      for (let i = live.length - 1; i >= 0; i--) {
        const a = live[i], T = a.g.T; a.t = a.g.stays ? min(T, a.t + dt) : a.t + dt; a.w = clamp(a.w + (a.out ? -dt / (a.g.stays ? .5 : .15) : dt / .1));
        if (a.out && a.w <= 0 || !a.g.stays && a.t >= T) { live.splice(i, 1); continue; }
        const c = a.g.at(a.t / T, a.t); for (const k in c) P[k] = (P[k] || 0) + c[k] * a.w; if (!a.out) me.doing = a.name;
      }
      me.doing ||= me.speed > .05 ? 'caminar' : 'quieto'; return P;
    }
    me.step = (dt, s) => {
      dt = clamp(dt, 0, .25); due += dt; const far = s.far || 0, every = far > 40 ? .2 : far > 24 ? .07 : 0; if (due < every && px !== null) return; dt = min(due, .25); due = 0; t += dt;
      const jumped = px === null || hypot(s.x - px, s.z - pz) > 2.5; if (jumped) { px = s.x; pz = s.z; pyaw = s.yaw; vx = vz = vyaw = 0; }
      const k = dt > 0 ? 1 - Math.exp(-dt * 14) : 0; if (dt > 0) { vx += ((s.x - px) / dt - vx) * k; vz += ((s.z - pz) / dt - vz) * k; vyaw += (turn(pyaw, s.yaw) / dt - vyaw) * k; } px = s.x; pz = s.z; pyaw = s.yaw; me.speed = hypot(vx, vz);
      me.lod = far > (me.lod ? 11 : 13) ? 1 : 0;
      body.step(dt, {x: s.x, z: s.z, yaw: s.yaw, y: s.y, techo: s.techo, t, jumped, v: me.speed, vx, vz, spin: vyaw, g: mixup(dt), down: me.down, lod: me.lod, far, acting: live.length > 0});
    };
    me.reset = () => { px = null; }; me.pose = P; me.parts = body; me.dispose = () => { body.node.parent?.remove(body.node); body.dispose(); }; return me;
  }
  return {create, register, builder, skinned, colors, luck, clamp, ease, mix, arc, turn, kinds: () => [...KINDS.keys()], def: k => KINDS.get(k)};
});
