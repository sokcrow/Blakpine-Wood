/* Blakpine Wood — VFX: conjuros, combate, ambiente y estados.
 * Un solo runtime de partículas (dos sistemas: luz aditiva y materia normal) más mallas
 * efímeras (anillos, rayos, textos). No crea luces ni toca visibilidad: quien lo llama decide
 * si el jugador percibe el punto antes de emitir.
 * Posiciones de juego: {floor, x, z} en metros; y se calcula con worldY(floor,x,z).
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FHVfx = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // Paletas por tipo de daño / efecto: colores [r,g,b] 0–1, humo y comportamiento.
  const STYLES = Object.freeze({
    fire: {core: [1, .55, .12], glow: [1, .25, .02], smoke: [.16, .13, .12], rise: 1.4, spark: true},
    cold: {core: [.75, .95, 1], glow: [.35, .7, 1], smoke: [.8, .9, 1], rise: -.3, shard: true},
    lightning: {core: [.95, .95, 1], glow: [.55, .65, 1], smoke: null, rise: 0, bolt: true},
    thunder: {core: [.95, .95, .9], glow: [.6, .65, .8], smoke: [.55, .55, .6], rise: 0, ring: true},
    acid: {core: [.6, 1, .2], glow: [.25, .7, .05], smoke: [.3, .45, .1], rise: -1, drip: true},
    poison: {core: [.45, .85, .25], glow: [.2, .5, .1], smoke: [.25, .4, .15], rise: .3, cloud: true},
    necrotic: {core: [.55, .25, .75], glow: [.2, .02, .3], smoke: [.08, .03, .1], rise: .4},
    radiant: {core: [1, .95, .6], glow: [1, .8, .3], smoke: null, rise: 1.2},
    force: {core: [.75, .6, 1], glow: [.4, .3, 1], smoke: null, rise: 0},
    psychic: {core: [1, .55, .9], glow: [.8, .2, .7], smoke: null, rise: .6},
    healing: {core: [.7, 1, .6], glow: [1, .9, .45], smoke: null, rise: 1.6},
    slashing: {core: [1, .9, .8], glow: [.75, .05, .05], smoke: null, rise: 0, blood: true},
    piercing: {core: [1, .9, .8], glow: [.7, .05, .05], smoke: null, rise: 0, blood: true},
    bludgeoning: {core: [1, .85, .6], glow: [.6, .45, .3], smoke: [.35, .3, .25], rise: 0, dust: true},
    arcane: {core: [.7, .8, 1], glow: [.35, .45, 1], smoke: null, rise: .5}
  });
  const style = t => STYLES[t] || STYLES.arcane;

  // Qué forma tiene cada conjuro conocido (el resto: proyectil si hay blanco a distancia, chispazo si no).
  const SPELLS = Object.freeze({
    'fire-bolt': {shape: 'bolt', type: 'fire'}, 'ray-of-frost': {shape: 'ray', type: 'cold'}, 'eldritch-blast': {shape: 'bolt', type: 'force'},
    'magic-missile': {shape: 'darts', type: 'force'}, 'scorching-ray': {shape: 'ray', type: 'fire'}, 'chill-touch': {shape: 'bolt', type: 'necrotic'},
    'guiding-bolt': {shape: 'bolt', type: 'radiant'}, 'acid-splash': {shape: 'bolt', type: 'acid'}, 'poison-spray': {shape: 'cone', type: 'poison', range: 3},
    'witch-bolt': {shape: 'beam', type: 'lightning'}, 'lightning-bolt': {shape: 'beam', type: 'lightning', length: 30}, 'chromatic-orb': {shape: 'bolt', type: 'arcane'},
    fireball: {shape: 'blast', type: 'fire', radius: 6.1}, shatter: {shape: 'blast', type: 'thunder', radius: 3}, 'ice-storm': {shape: 'blast', type: 'cold', radius: 6.1},
    'burning-hands': {shape: 'cone', type: 'fire', range: 4.6}, 'cone-of-cold': {shape: 'cone', type: 'cold', range: 18}, 'color-spray': {shape: 'cone', type: 'psychic', range: 4.6},
    thunderwave: {shape: 'wave', type: 'thunder', radius: 4.6}, 'sacred-flame': {shape: 'pillar', type: 'radiant'}, 'flame-strike': {shape: 'pillar', type: 'fire'},
    'inflict-wounds': {shape: 'touch', type: 'necrotic'}, 'shocking-grasp': {shape: 'touch', type: 'lightning'}, 'vicious-mockery': {shape: 'touch', type: 'psychic'},
    'cure-wounds': {shape: 'heal'}, 'healing-word': {shape: 'heal'}, 'mass-healing-word': {shape: 'heal'}, 'prayer-of-healing': {shape: 'heal'}, heal: {shape: 'heal'},
    bless: {shape: 'motes', type: 'radiant'}, bane: {shape: 'motes', type: 'necrotic'}, 'hunters-mark': {shape: 'motes', type: 'force'}, hex: {shape: 'motes', type: 'necrotic'},
    'misty-step': {shape: 'puff', type: 'arcane'}, 'kit-cone': {shape: 'cone', range: 9}, 'kit-line': {shape: 'beam', length: 40}, 'kit-aura': {shape: 'wave', radius: 6}, 'kit-burst': {shape: 'blast', radius: 3}, blight: {shape: 'pillar', type: 'necrotic'}, 'hold-person': {shape: 'motes', type: 'psychic'}, 'blindness-deafness': {shape: 'motes', type: 'necrotic'}, fear: {shape: 'cone', type: 'necrotic', range: 9}, web: {shape: 'blast', type: 'arcane', radius: 3}, entangle: {shape: 'blast', type: 'poison', radius: 3}, invisibility: {shape: 'puff', type: 'arcane'}, 'thunderous-smite': {shape: 'wave', type: 'thunder', radius: 2}, 'hellish-rebuke': {shape: 'pillar', type: 'fire'}
  });

  // Auras de estado: color, partícula y movimiento.
  const AURAS = Object.freeze({
    poisoned: {color: [.4, .85, .2], blend: 'normal', rate: 6, rise: .5, size: .12, spread: .35},
    frightened: {color: [.55, .3, .85], blend: 'add', rate: 7, rise: .9, size: .1, spread: .4},
    charmed: {color: [1, .45, .7], blend: 'add', rate: 4, rise: .6, size: .12, spread: .3},
    restrained: {color: [.85, .8, .7], blend: 'normal', rate: 8, rise: 0, size: .06, spread: .45, ring: true},
    grappled: {color: [.85, .7, .5], blend: 'normal', rate: 5, rise: 0, size: .06, spread: .4, ring: true},
    stunned: {color: [1, .95, .4], blend: 'add', rate: 6, rise: 0, size: .09, orbit: true},
    paralyzed: {color: [.7, .85, 1], blend: 'add', rate: 6, rise: 0, size: .08, orbit: true},
    blinded: {color: [.1, .1, .12], blend: 'normal', rate: 6, rise: .1, size: .14, spread: .2, head: true},
    unconscious: {color: [.8, .85, 1], blend: 'add', rate: 1.2, rise: .5, size: .16, spread: .1, head: true},
    petrified: {color: [.6, .6, .58], blend: 'normal', rate: 5, rise: -.2, size: .07, spread: .35},
    invisible: {color: [.75, .9, 1], blend: 'add', rate: 10, rise: .15, size: .05, spread: .35},
    blessed: {color: [1, .9, .45], blend: 'add', rate: 5, rise: .7, size: .07, spread: .35},
    cursed: {color: [.5, .15, .6], blend: 'add', rate: 5, rise: .4, size: .07, spread: .35},
    concentrating: {color: [.6, .75, 1], blend: 'add', rate: 2, rise: 0, size: .05, orbit: true, head: true},
    burning: {color: [1, .5, .1], blend: 'add', rate: 14, rise: 1.4, size: .13, spread: .3}
  });

  const WEATHER = Object.freeze(['clear', 'rain', 'storm', 'snow', 'fog', 'embers', 'fireflies', 'dust']);


  // Diferencia entre dos instantáneas del motor → eventos de VFX. Pura (sin THREE) para poder probarla.
  // Solo produce eventos en posiciones que el jugador percibe (regla de visión).
  const RANGED_WEAPONS = /bow|crossbow|arco|ballesta|sling|honda|dart|dardo|javelin|jabalina|net/i;
  function diff(prev, next) {
    const out = [];
    if (!next) return out;
    const seen = new Map((next.actors || []).map(a => [a.id, a]));
    const visible = id => seen.get(id)?.seen === true;
    const posOf = id => next.positions?.[id] || seen.get(id)?.pos || null;
    if (!prev) return out;
    const prevActors = new Map((prev.actors || []).map(a => [a.id, a]));
    // Conjuros nuevos (jugador y criaturas).
    for (const key of ['lastSpell', 'lastMapSpell']) {
      const s = next[key], o = prev[key];
      if (!s || !s.spellId || (o && o.id === s.id && o.spellId === s.spellId)) continue;
      const from = posOf(s.actorId);
      const targets = (s.events || []).filter(e => visible(e.targetId) && posOf(e.targetId)).map(e => ({pos: posOf(e.targetId), hit: e.hit, saved: e.saved, healing: e.healing, damage: e.damage}));
      if (!from && !targets.length) continue;
      if (!visible(s.actorId) && !targets.length) continue;
      out.push({kind: 'spell', spellId: s.spellId, from: from || targets[0].pos, targets, point: s.point || null, type: s.events?.find(e => e.type)?.type || s.type || null,
        healing: (s.events || []).some(e => e.healing > 0) && !(s.events || []).some(e => e.damage > 0)});
    }
    // Ataques de criaturas.
    const ea = next.encounter, eo = prev.encounter;
    if (ea && ea.from && ea.to && (!eo || eo.id !== ea.id) && (visible(ea.actorId) || visible(ea.targetId)) && typeof ea.hit === 'boolean') {
      const far = Math.hypot(ea.to.x - ea.from.x, ea.to.z - ea.from.z) > 2.6;
      out.push({kind: 'attack', from: ea.from, to: ea.to, hit: ea.hit, critical: false, ranged: far, arrow: far && RANGED_WEAPONS.test(ea.actionId || ''), type: far ? 'piercing' : 'slashing'});
    }
    // Ataques del jugador.
    const lastSeq = Math.max(0, ...(prev.attacks || []).map(a => a.seq));
    for (const a of next.attacks || []) {
      if (a.seq <= lastSeq || !a.from || !a.to || !visible(a.targetId)) continue;
      const far = Math.hypot(a.to.x - a.from.x, a.to.z - a.from.z) > 2.6;
      out.push({kind: 'attack', from: a.from, to: a.to, hit: a.hit, critical: a.critical, ranged: far, arrow: far && (RANGED_WEAPONS.test(a.weapon) || !a.weapon), type: far ? 'piercing' : 'slashing'});
    }
    // Cambios de vida: números flotantes (daño y curación) y caídas.
    for (const a of next.actors || []) {
      const o = prevActors.get(a.id); if (!o || !a.seen || !a.pos) continue;
      // Cambiar de cuerpo no es una herida ni una cura.
      if ((a.form || '') !== (o.form || '')) continue;
      const d = (a.hp ?? 0) - (o.hp ?? 0);
      if (d < 0) out.push({kind: 'damage', pos: a.pos, amount: -d, type: null, id: a.id});
      if (d > 0) out.push({kind: 'heal', pos: a.pos, amount: d, id: a.id});
      if (o.hp > 0 && a.hp <= 0) out.push({kind: 'fall', pos: a.pos, id: a.id});
      const gained = (a.conditions || []).filter(c => !(o.conditions || []).includes(c));
      for (const c of gained) if (AURAS[c]) out.push({kind: 'condition', pos: a.pos, condition: c, id: a.id});
    }
    // El tipo de daño del conjuro colorea el número.
    const spellType = out.find(e => e.kind === 'spell')?.type;
    if (spellType) for (const e of out) if (e.kind === 'damage' && !e.type) e.type = spellType;
    return out;
  }
  // Auras persistentes: estados de criaturas que se ven (y del jugador).
  function aurasFor(snapshot) {
    const list = [];
    for (const a of snapshot?.actors || []) {
      if (!a.seen || !a.pos || a.hp <= 0 && !(a.conditions || []).includes('unconscious')) continue;
      for (const c of a.conditions || []) if (AURAS[c] && !(c === 'invisible' && a.id !== 'player')) list.push({kind: c, pos: a.pos, id: a.id});
      if (a.concentrating) list.push({kind: 'concentrating', pos: a.pos, id: a.id});
    }
    return list;
  }

  // Generador propio: los efectos no deben gastar Math.random, que el juego (y sus pruebas) usan para los dados.
  function prng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function attach(ctx) {
    const random = prng(0x5EED + (Date.now() & 0xffff));
    const {THREE} = ctx;
    const worldY = (p, h = 0) => (ctx.worldY ? ctx.worldY(p.floor, p.x, p.z) : 0) + h;
    const rnd = (a, b) => a + random() * (b - a);

    /* ---------- partículas ---------- */
    function system(capacity, additive) {
      const pos = new Float32Array(capacity * 3), col = new Float32Array(capacity * 3), alpha = new Float32Array(capacity), size = new Float32Array(capacity);
      const vel = new Float32Array(capacity * 3), life = new Float32Array(capacity), max = new Float32Array(capacity), s0 = new Float32Array(capacity), s1 = new Float32Array(capacity);
      const grav = new Float32Array(capacity), drag = new Float32Array(capacity), a0 = new Float32Array(capacity);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
      geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, depthTest: true, vertexColors: true,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: {uScale: {value: 420}},
        vertexShader: 'attribute float aAlpha;attribute float aSize;varying float vA;varying vec3 vC;uniform float uScale;void main(){vA=aAlpha;vC=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=max(1.,aSize*uScale/max(.1,-mv.z));gl_Position=projectionMatrix*mv;}',
        fragmentShader: additive
          ? 'varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,d);gl_FragColor=vec4(vC*(1.+.8*(1.-d*2.)),a*vA);}'
          : 'varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.2,d);gl_FragColor=vec4(vC,a*vA);}'
      });
      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false; points.renderOrder = additive ? 30 : 29;
      ctx.scene.add(points);
      let cursor = 0, live = 0;
      function spawn(o) {
        const i = cursor; cursor = (cursor + 1) % capacity;
        pos[i * 3] = o.x; pos[i * 3 + 1] = o.y; pos[i * 3 + 2] = o.z;
        vel[i * 3] = o.vx || 0; vel[i * 3 + 1] = o.vy || 0; vel[i * 3 + 2] = o.vz || 0;
        col[i * 3] = o.c[0]; col[i * 3 + 1] = o.c[1]; col[i * 3 + 2] = o.c[2];
        max[i] = life[i] = o.life || .8; s0[i] = o.size || .15; s1[i] = o.size2 ?? s0[i]; grav[i] = o.grav || 0; drag[i] = o.drag ?? 1.5; a0[i] = o.alpha ?? 1;
        size[i] = s0[i]; alpha[i] = 0; live++;
      }
      function tick(dt) {
        if (!live) return;
        let alive = 0;
        for (let i = 0; i < capacity; i++) {
          if (life[i] <= 0) { if (alpha[i]) { alpha[i] = 0; } continue; }
          life[i] -= dt; if (life[i] <= 0) { alpha[i] = 0; continue; }
          alive++;
          const k = Math.max(0, 1 - drag[i] * dt);
          vel[i * 3] *= k; vel[i * 3 + 1] = vel[i * 3 + 1] * k - grav[i] * dt; vel[i * 3 + 2] *= k;
          pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
          const t = 1 - life[i] / max[i];
          size[i] = s0[i] + (s1[i] - s0[i]) * t;
          alpha[i] = a0[i] * Math.min(1, t * 8) * (1 - t);
        }
        live = alive;
        geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = geo.attributes.aAlpha.needsUpdate = geo.attributes.aSize.needsUpdate = true;
      }
      return {spawn, tick, get live() { return live; }};
    }
    const glow = system(5000, true), matter = system(4000, false);
    const P = (blend, o) => (blend === 'add' ? glow : matter).spawn(o);

    /* ---------- mallas efímeras ---------- */
    const meshes = [];
    function ephemeral(obj, duration, update) { ctx.scene.add(obj); meshes.push({obj, t: 0, duration, update}); return obj; }
    function ring(p, radius, color, duration = .45, y = .08) {
      const m = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 40), new THREE.MeshBasicMaterial({color: new THREE.Color(...color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
      m.rotation.x = -Math.PI / 2; m.position.set(p.x, worldY(p, y), p.z); m.renderOrder = 31;
      ephemeral(m, duration, k => { const r = .2 + radius * (1 - Math.pow(1 - k, 2)); m.scale.set(r, r, r); m.material.opacity = (1 - k) * .9; });
    }
    function bolt(a, b, color, duration = .28, width = 3) {
      const pts = [], n = 14;
      for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? .25 : 0; pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t + rnd(-j, j), a.y + (b.y - a.y) * t + rnd(-j, j), a.z + (b.z - a.z) * t + rnd(-j, j))); }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color: new THREE.Color(...color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, linewidth: width}));
      line.renderOrder = 32;
      ephemeral(line, duration, k => { line.material.opacity = (1 - k) * (random() < .3 ? .3 : 1); });
    }
    function text(p, label, color = '#fff', big = false, h = 1.9) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 96;
      const g = c.getContext('2d'); g.font = (big ? 'bold 64px' : 'bold 48px') + ' Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(label, 128, 48); g.fillStyle = color; g.fillText(label, 128, 48);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false}));
      const w = big ? 1.3 : 1; s.scale.set(w, w * .375, 1); s.renderOrder = 40;
      const x0 = p.x + rnd(-.15, .15), y0 = worldY(p, h);
      s.position.set(x0, y0, p.z);
      ephemeral(s, big ? 1.4 : 1.1, k => { s.position.y = y0 + k * .7; s.material.opacity = k < .7 ? 1 : 1 - (k - .7) / .3; const z = big ? 1 + Math.max(0, .3 - k) : 1; s.scale.set(w * z, w * .375 * z, 1); });
    }

    /* ---------- efectos ---------- */
    const at = (p, h) => ({x: p.x, y: worldY(p, h), z: p.z});
    function burst(p, type, scale = 1, h = 1) {
      const S = style(type), c = at(p, h), n = Math.round(26 * scale);
      for (let i = 0; i < n; i++) {
        const a = random() * Math.PI * 2, e = rnd(-.6, 1), v = rnd(1.2, 3.6) * scale;
        P('add', {x: c.x, y: c.y, z: c.z, vx: Math.cos(a) * v * Math.cos(e), vy: Math.sin(e) * v + S.rise * .5, vz: Math.sin(a) * v * Math.cos(e), c: i % 3 ? S.core : S.glow, life: rnd(.25, .55), size: rnd(.08, .2) * scale, size2: .02, drag: 3, grav: S.shard ? 4 : 0});
      }
      if (S.smoke) for (let i = 0; i < 8 * scale; i++) P('normal', {x: c.x + rnd(-.2, .2), y: c.y + rnd(-.1, .2), z: c.z + rnd(-.2, .2), vx: rnd(-.3, .3), vy: rnd(.3, .9), vz: rnd(-.3, .3), c: S.smoke, life: rnd(.8, 1.4), size: .25 * scale, size2: .7 * scale, alpha: .55, drag: 1});
      if (S.blood) for (let i = 0; i < 10 * scale; i++) P('normal', {x: c.x, y: c.y, z: c.z, vx: rnd(-1.6, 1.6), vy: rnd(.5, 2.2), vz: rnd(-1.6, 1.6), c: [.45, .02, .02], life: rnd(.4, .7), size: rnd(.04, .08), grav: 9, drag: .5});
      if (S.dust) for (let i = 0; i < 10 * scale; i++) P('normal', {x: c.x, y: worldY(p, .1), z: c.z, vx: rnd(-1, 1), vy: rnd(.1, .5), vz: rnd(-1, 1), c: [.45, .4, .32], life: rnd(.6, 1), size: .18, size2: .45, alpha: .5, drag: 1.5});
      if (S.drip) for (let i = 0; i < 12 * scale; i++) P('add', {x: c.x + rnd(-.25, .25), y: c.y + rnd(0, .3), z: c.z + rnd(-.25, .25), vy: rnd(-.2, .2), c: S.core, life: rnd(.6, 1.1), size: .07, grav: 3, drag: .3});
      if (S.ring) ring(p, 1.4 * scale, S.glow, .4);
    }
    // Chispazo de golpe físico: chispas metálicas en el impacto.
    function sparks(p, n = 12, h = 1) { const c = at(p, h); for (let i = 0; i < n; i++) P('add', {x: c.x, y: c.y, z: c.z, vx: rnd(-3, 3), vy: rnd(0, 3), vz: rnd(-3, 3), c: [1, .85, .45], life: rnd(.15, .35), size: .05, size2: .01, grav: 6, drag: 2}); }
    const flights = [];
    function projectile(from, to, type, {speed = 16, size = .22, h = 1.1, arrive, trail = true} = {}) {
      const a = at(from, h), b = at(to, h), d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || .01;
      flights.push({a, b, d, t: 0, speed, type, size, arrive, trail, to});
    }
    function arrow(from, to, {hit = true, arrive} = {}) {
      const a = at(from, 1.3), b = at(to, hit ? 1.05 : 1.05), miss = hit ? null : {x: b.x + rnd(-1.2, 1.2), y: b.y + rnd(-.3, .5), z: b.z + rnd(-1.2, 1.2)};
      const end = miss || b, geo = new THREE.CylinderGeometry(.012, .012, .7, 4); geo.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: 0x6b5236}));
      m.renderOrder = 28; const d = Math.hypot(end.x - a.x, end.y - a.y, end.z - a.z), dur = Math.max(.12, d / 35);
      m.position.set(a.x, a.y, a.z); m.lookAt(end.x, end.y, end.z);
      ephemeral(m, dur, k => { m.position.set(a.x + (end.x - a.x) * k, a.y + (end.y - a.y) * k + Math.sin(k * Math.PI) * d * .04, a.z + (end.z - a.z) * k); if (k >= 1 && arrive) arrive(); });
      setTimeout(() => arrive?.(), dur * 1000 + 10);
    }
    function ray(from, to, type, duration = .35) {
      const S = style(type), a = at(from, 1.1), b = at(to, 1.1), n = 40;
      for (let i = 0; i < n; i++) { const t = i / n; P('add', {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, vy: rnd(-.1, .1), c: i % 2 ? S.core : S.glow, life: duration + rnd(0, .15), size: .14, size2: .05, drag: 4}); }
      if (S.bolt) { bolt(a, b, S.core, duration); bolt(a, b, S.glow, duration * .8); }
    }
    function blast(p, radius, type) {
      const S = style(type), c = at(p, .6), n = Math.round(60 + radius * 25);
      for (let i = 0; i < n; i++) { const a = random() * Math.PI * 2, e = rnd(0, 1.2), v = rnd(.6, 1) * radius * 2.2; P('add', {x: c.x, y: c.y, z: c.z, vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(e) * v * .6 + S.rise, vz: Math.sin(a) * Math.cos(e) * v, c: i % 4 ? S.core : S.glow, life: rnd(.35, .7), size: rnd(.25, .5), size2: .05, drag: 3.2}); }
      if (S.smoke) for (let i = 0; i < 24; i++) { const a = random() * Math.PI * 2, r = rnd(0, radius * .8); P('normal', {x: c.x + Math.cos(a) * r, y: c.y + rnd(0, .8), z: c.z + Math.sin(a) * r, vx: Math.cos(a) * .4, vy: rnd(.4, 1.2), vz: Math.sin(a) * .4, c: S.smoke, life: rnd(1.4, 2.4), size: .6, size2: 1.6, alpha: .5, drag: .8}); }
      ring(p, radius, S.glow, .55); ring(p, radius * .7, S.core, .35, .12);
      if (S.bolt) for (let i = 0; i < 5; i++) { const a = random() * 6.28; bolt(c, {x: c.x + Math.cos(a) * radius, y: c.y + rnd(-.3, .8), z: c.z + Math.sin(a) * radius}, S.core, .3); }
    }
    function cone(from, to, range, type) {
      const S = style(type), a = at(from, 1), dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, n = 90;
      for (let i = 0; i < n; i++) { const ang = rnd(-.5, .5), cs = Math.cos(ang), sn = Math.sin(ang), vx = ux * cs - uz * sn, vz = uz * cs + ux * sn, v = rnd(.6, 1) * range * 2.4; P('add', {x: a.x, y: a.y, z: a.z, vx: vx * v, vy: rnd(-.3, .5) + S.rise * .3, vz: vz * v, c: i % 3 ? S.core : S.glow, life: rnd(.3, .5), size: rnd(.15, .32), size2: .4, drag: 3}); }
      if (S.smoke) for (let i = 0; i < 14; i++) P('normal', {x: a.x + ux * range * .6, y: a.y, z: a.z + uz * range * .6, vx: ux * .6 + rnd(-.4, .4), vy: rnd(.3, .8), vz: uz * .6 + rnd(-.4, .4), c: S.smoke, life: rnd(1, 1.6), size: .4, size2: 1.1, alpha: .45, drag: 1});
    }
    function pillar(p, type) {
      const S = style(type), c = at(p, 0);
      for (let i = 0; i < 70; i++) { const a = random() * 6.28, r = rnd(0, .45); P('add', {x: c.x + Math.cos(a) * r, y: c.y + rnd(0, 3.2), z: c.z + Math.sin(a) * r, vy: rnd(-.5, 1.5), c: i % 3 ? S.core : S.glow, life: rnd(.4, .8), size: rnd(.15, .3), size2: .03, drag: 1}); }
      ring(p, .9, S.glow, .5);
    }
    function heal(p, amount = 1) {
      const S = STYLES.healing, c = at(p, 0), n = Math.min(60, 18 + amount * 2);
      for (let i = 0; i < n; i++) { const a = random() * 6.28, r = rnd(.1, .5); P('add', {x: c.x + Math.cos(a) * r, y: c.y + rnd(0, 1.2), z: c.z + Math.sin(a) * r, vy: rnd(.6, 1.6), c: i % 2 ? S.core : S.glow, life: rnd(.8, 1.4), size: rnd(.06, .13), size2: .02, drag: .6}); }
      ring(p, .8, S.core, .6);
    }
    function motes(p, type) { const S = style(type), c = at(p, 1); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28; P('add', {x: c.x + Math.cos(a) * .6, y: c.y + rnd(-.3, .8), z: c.z + Math.sin(a) * .6, vx: -Math.sin(a) * .8, vy: rnd(.1, .6), vz: Math.cos(a) * .8, c: S.core, life: rnd(.8, 1.3), size: .09, size2: .02, drag: .4}); } }
    function puff(p, type = 'arcane') { const S = style(type), c = at(p, .9); for (let i = 0; i < 30; i++) P('normal', {x: c.x + rnd(-.3, .3), y: c.y + rnd(-.6, .6), z: c.z + rnd(-.3, .3), vx: rnd(-.6, .6), vy: rnd(-.1, .5), vz: rnd(-.6, .6), c: [.75, .8, .9], life: rnd(.6, 1.1), size: .3, size2: .8, alpha: .5, drag: 1.5}); burst(p, type, .6, .9); }
    function splash(p, big = false) {
      const c = at(p, .05), n = big ? 40 : 18;
      for (let i = 0; i < n; i++) { const a = random() * 6.28, v = rnd(.6, big ? 2.6 : 1.4); P('normal', {x: c.x, y: c.y, z: c.z, vx: Math.cos(a) * v, vy: rnd(1.2, big ? 3.2 : 2), vz: Math.sin(a) * v, c: [.78, .88, .92], life: rnd(.35, .7), size: rnd(.04, .09), grav: 9, drag: .4, alpha: .85}); }
      ring(p, big ? 1.1 : .6, [.55, .7, .75], .6, .07);
    }
    function wake(p) { ring(p, .55, [.45, .6, .65], .9, .07); const c = at(p, .06); for (let i = 0; i < 4; i++) P('normal', {x: c.x + rnd(-.25, .25), y: c.y, z: c.z + rnd(-.25, .25), vy: rnd(.2, .6), c: [.8, .9, .92], life: .5, size: .05, grav: 3, alpha: .7}); }
    function miss(p) { text(p, 'Falla', '#c9c9c9'); const c = at(p, 1.1); for (let i = 0; i < 6; i++) P('normal', {x: c.x + rnd(-.4, .4), y: c.y, z: c.z + rnd(-.4, .4), vx: rnd(-1.5, 1.5), vz: rnd(-1.5, 1.5), c: [.7, .7, .7], life: .25, size: .04, alpha: .6, drag: 3}); }

    /* ---------- auras de estado ---------- */
    let auras = [];
    function setAuras(list) { auras = Array.isArray(list) ? list : []; }
    function auraTick(dt, t) {
      for (const a of auras) {
        const A = AURAS[a.kind]; if (!A || !a.pos) continue;
        const h = a.height || 1.6, c = at(a.pos, A.head ? h + .1 : h * .5);
        let n = A.rate * dt; while (n > 0) {
          if (random() > n) break; n -= 1;
          if (A.orbit) { const ang = t * 3 + random() * 6.28; P(A.blend, {x: c.x + Math.cos(ang) * .3, y: worldY(a.pos, h + .15), z: c.z + Math.sin(ang) * .3, vx: -Math.sin(ang) * .9, vz: Math.cos(ang) * .9, c: A.color, life: .6, size: A.size, drag: 0}); continue; }
          if (A.ring) { const ang = random() * 6.28; P(A.blend, {x: c.x + Math.cos(ang) * A.spread, y: worldY(a.pos, rnd(.2, h * .7)), z: c.z + Math.sin(ang) * A.spread, c: A.color, life: .5, size: A.size, alpha: .8, drag: 0}); continue; }
          P(A.blend, {x: c.x + rnd(-A.spread, A.spread), y: c.y + rnd(-.4, .4), z: c.z + rnd(-A.spread, A.spread), vy: A.rise, vx: rnd(-.1, .1), vz: rnd(-.1, .1), c: A.color, life: rnd(.7, 1.2), size: A.size, size2: A.size * .4, alpha: .85, drag: .3});
        }
      }
    }

    /* ---------- clima ---------- */
    let weather = {kind: 'clear', intensity: .6}, center = null;
    function setWeather(kind, intensity = .6) { weather = {kind: WEATHER.includes(kind) ? kind : 'clear', intensity: Math.max(0, Math.min(1, Number(intensity) || 0))}; }
    let flashT = 0;
    function weatherTick(dt) {
      const W = weather, c = center; if (!c || W.kind === 'clear' || !W.intensity) return;
      const base = worldY(c, 0), area = 14, k = W.intensity;
      const around = () => ({x: c.x + rnd(-area, area), z: c.z + rnd(-area, area)});
      if (W.kind === 'rain' || W.kind === 'storm') {
        let n = (W.kind === 'storm' ? 900 : 520) * k * dt;
        while (n-- > 0) { const q = around(); P('normal', {x: q.x, y: base + rnd(5, 8), z: q.z, vx: W.kind === 'storm' ? -2.5 : -.6, vy: -14, vz: 0, c: [.7, .78, .86], life: .5, size: .07, size2: .05, alpha: .7, drag: 0}); }
        let s = 40 * k * dt; while (s-- > 0) { const q = around(); P('normal', {x: q.x, y: base + .05, z: q.z, vy: .8, vx: rnd(-.4, .4), vz: rnd(-.4, .4), c: [.75, .82, .88], life: .18, size: .05, grav: 8, alpha: .5}); }
        if (W.kind === 'storm') { flashT -= dt; if (flashT <= 0) { flashT = rnd(4, 11); ctx.flash?.(.35); } }
      } else if (W.kind === 'snow') {
        let n = 320 * k * dt; while (n-- > 0) { const q = around(); P('normal', {x: q.x, y: base + rnd(4, 7), z: q.z, vx: rnd(-.3, .3), vy: -rnd(.6, 1.1), vz: rnd(-.3, .3), c: [.95, .97, 1], life: 6, size: rnd(.08, .15), alpha: .95, drag: 0}); }
      } else if (W.kind === 'fog') {
        let n = 10 * k * dt; while (n-- > 0) { const q = around(); P('normal', {x: q.x, y: base + rnd(.2, 1.4), z: q.z, vx: rnd(.1, .4), vz: rnd(-.1, .1), c: [.62, .66, .7], life: rnd(5, 8), size: rnd(2, 3.5), size2: 4, alpha: .16 * k, drag: 0}); }
      } else if (W.kind === 'embers') {
        let n = 30 * k * dt; while (n-- > 0) { const q = around(); P('add', {x: q.x, y: base + rnd(0, 1), z: q.z, vx: rnd(-.3, .3), vy: rnd(.4, 1), vz: rnd(-.3, .3), c: [1, .45, .1], life: rnd(2, 4), size: .05, drag: .2}); }
      } else if (W.kind === 'fireflies') {
        let n = 6 * k * dt; while (n-- > 0) { const q = around(); P('add', {x: q.x, y: base + rnd(.4, 2), z: q.z, vx: rnd(-.3, .3), vy: rnd(-.1, .1), vz: rnd(-.3, .3), c: [.75, 1, .35], life: rnd(2, 4), size: .07, drag: 0}); }
      } else if (W.kind === 'dust') {
        let n = 18 * k * dt; while (n-- > 0) { const q = {x: c.x + rnd(-5, 5), z: c.z + rnd(-5, 5)}; P('add', {x: q.x, y: base + rnd(.3, 2.4), z: q.z, vx: rnd(-.05, .05), vy: rnd(-.03, .05), vz: rnd(-.05, .05), c: [.55, .5, .42], life: rnd(3, 6), size: .025, alpha: .5, drag: 0}); }
      }
    }

    // Humo de chimenea en coordenadas de mundo (la boca de la chimenea). rate = bocanadas por segundo.
    const chimneyAcc = new Map();
    function chimneySmoke(key, x, y, z, dt, {rate = 5, wind = {x: .35, z: .1}} = {}) {
      let acc = (chimneyAcc.get(key) || 0) + rate * dt;
      while (acc >= 1) {
        acc -= 1;
        const g = rnd(.16, .26);
        P('normal', {x: x + rnd(-.08, .08), y: y + .05, z: z + rnd(-.08, .08), vx: wind.x * rnd(.6, 1.2), vy: rnd(.55, .85), vz: wind.z * rnd(.6, 1.2),
          c: [g, g * .98, g * .95], life: rnd(3.2, 4.6), size: rnd(.25, .35), size2: rnd(1.4, 2.1), alpha: .55, drag: .15});
        if (random() < .25) P('add', {x, y: y + .02, z, vx: rnd(-.1, .1), vy: rnd(.6, 1.1), vz: rnd(-.1, .1), c: [1, .5, .15], life: rnd(.5, .9), size: .04, drag: .4});
      }
      chimneyAcc.set(key, acc);
    }

    /* ---------- bucle ---------- */
    let last = 0;
    function tick(nowMs, playerPos) {
      const dt = Math.min(.05, last ? (nowMs - last) / 1000 : 0); last = nowMs; if (dt <= 0) return;
      center = playerPos || center;
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i]; f.t += dt * f.speed / f.d; const k = Math.min(1, f.t), S = style(f.type);
        const x = f.a.x + (f.b.x - f.a.x) * k, y = f.a.y + (f.b.y - f.a.y) * k + Math.sin(k * Math.PI) * .25, z = f.a.z + (f.b.z - f.a.z) * k;
        P('add', {x, y, z, c: S.core, life: .12, size: f.size * 1.4, size2: f.size, drag: 0});
        if (f.trail) for (let j = 0; j < 3; j++) P('add', {x: x + rnd(-.04, .04), y: y + rnd(-.04, .04), z: z + rnd(-.04, .04), vy: S.rise * .2, c: S.glow, life: rnd(.2, .4), size: f.size * .8, size2: .02, drag: 2});
        if (k >= 1) { flights.splice(i, 1); burst(f.to, f.type, .9, 1.1); f.arrive?.(); }
      }
      for (let i = meshes.length - 1; i >= 0; i--) {
        const m = meshes[i]; m.t += dt; const k = Math.min(1, m.t / m.duration); m.update?.(k);
        if (k >= 1) { meshes.splice(i, 1); m.obj.parent?.remove(m.obj); m.obj.geometry?.dispose?.(); if (m.obj.material) { m.obj.material.map?.dispose?.(); m.obj.material.dispose(); } }
      }
      auraTick(dt, nowMs / 1000); weatherTick(dt);
      glow.tick(dt); matter.tick(dt);
    }

    /* ---------- alto nivel: combate y conjuros ---------- */
    const dmgColor = t => ({fire: '#ff9a3c', cold: '#9fdcff', lightning: '#e6ecff', thunder: '#dde3ef', acid: '#a6ff5a', poison: '#8fd45a', necrotic: '#c08cff', radiant: '#ffe48a', force: '#c9b6ff', psychic: '#ff9be2'})[t] || '#ff5a4e';
    function attack({from, to, hit, critical = false, damage = 0, type = 'slashing', ranged = false, arrow: isArrow = false}) {
      const land = () => {
        if (!hit) { miss(to); return; }
        if (['slashing', 'piercing', 'bludgeoning'].includes(type)) { sparks(to, critical ? 24 : 10); burst(to, type, critical ? 1.3 : .7); } else burst(to, type, critical ? 1.3 : .8);
        if (critical) { ring(to, 1.2, [1, .85, .4], .4, 1); text(to, '¡Crítico!', '#ffd25a', true, 2.35); }
      };
      if (isArrow) arrow(from, to, {hit, arrive: land});
      else if (ranged) projectile(from, to, type, {arrive: land, size: .16});
      else { swing(from, to); setTimeout(land, 120); }
    }
    function swing(from, to) {
      const a = at(from, 1.15), dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
      for (let i = 0; i < 16; i++) { const ang = -1 + i / 15 * 2, cs = Math.cos(ang), sn = Math.sin(ang); P('add', {x: a.x + (ux * cs - uz * sn) * .75, y: a.y + ang * .15, z: a.z + (uz * cs + ux * sn) * .75, c: [.9, .92, 1], life: .18 + i * .006, size: .07, size2: .02, drag: 0, alpha: .7}); }
    }
    function damageNumber(p, amount, type, h) { if (amount > 0) text(p, '-' + amount, dmgColor(type), amount >= 15, h); }
    function healNumber(p, amount, h) { if (amount > 0) text(p, '+' + amount, '#7dff8a', false, h); }
    function spell({spellId, from, targets = [], point = null, type = null, healing = false}) {
      const def = SPELLS[spellId] || {}, t = def.type || type || (healing ? 'healing' : 'arcane');
      const first = targets[0]?.pos || point;
      const center = point || (targets.length ? {floor: targets[0].pos.floor, x: targets.reduce((s, q) => s + q.pos.x, 0) / targets.length, z: targets.reduce((s, q) => s + q.pos.z, 0) / targets.length} : null);
      const shape = def.shape || (healing ? 'heal' : first && from && Math.hypot(first.x - from.x, first.z - from.z) > 2.2 ? 'bolt' : 'touch');
      const hitOrMiss = q => q.hit === false && !q.saved ? miss(q.pos) : null;
      switch (shape) {
        case 'bolt': for (const q of targets) projectile(from, q.pos, t, {arrive: () => hitOrMiss(q)}); if (!targets.length && point) projectile(from, point, t); break;
        case 'darts': for (const q of targets) for (let i = 0; i < (q.darts || 3); i++) setTimeout(() => projectile(from, q.pos, t, {speed: 12 + i * 2, size: .13}), i * 90); break;
        case 'ray': for (const q of targets) { ray(from, q.pos, t); burst(q.pos, t, .8, 1.1); hitOrMiss(q); } break;
        case 'beam': { const to = first || point; if (to) { const dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz) || 1, L = (def.length || 0) * .3048; ray(from, L ? {floor: from.floor, x: from.x + dx / l * Math.max(l, L), z: from.z + dz / l * Math.max(l, L)} : to, t, .45); for (const q of targets) burst(q.pos, t, .8); } break; }
        case 'blast': if (center) { projectile(from, center, t, {speed: 14, size: .26, arrive: () => blast(center, def.radius || 4.6, t)}); } break;
        case 'cone': if (first || point) cone(from, first || point, def.range || 4.6, t); break;
        case 'wave': ring(from, def.radius || 4.6, style(t).glow, .5, .4); ring(from, (def.radius || 4.6) * .8, style(t).core, .4, 1); blast(from, (def.radius || 4.6) * .5, t); break;
        case 'pillar': for (const q of targets) pillar(q.pos, t); if (!targets.length && point) pillar(point, t); break;
        case 'heal': for (const q of targets) heal(q.pos, q.healing || 8); break;
        case 'motes': for (const q of targets) motes(q.pos, t); break;
        case 'puff': if (from) puff(from, t); if (point) puff(point, t); break;
        default: for (const q of targets) { burst(q.pos, t, .9); hitOrMiss(q); }
      }
    }


    function play(events) {
      for (const e of events || []) {
        try {
          if (e.kind === 'spell') spell(e);
          else if (e.kind === 'attack') attack(e);
          else if (e.kind === 'damage') setTimeout(() => damageNumber(e.pos, e.amount, e.type), 180);
          else if (e.kind === 'heal') setTimeout(() => healNumber(e.pos, e.amount), 120);
          else if (e.kind === 'fall') { burst(e.pos, 'bludgeoning', .8, .2); text(e.pos, 'Cae', '#ff8a7a'); }
          else if (e.kind === 'condition') { const A = AURAS[e.condition]; ring(e.pos, .9, A.color, .6, .1); }
          else if (e.kind === 'splash') splash(e.pos, e.big);
          else if (e.kind === 'wake') wake(e.pos);
        } catch (err) { /* un efecto nunca rompe el juego */ }
      }
    }
    return Object.freeze({tick, play, chimneySmoke, burst, sparks, projectile, arrow, ray, blast, cone, pillar, heal, motes, puff, splash, wake, ring, text, miss, swing,
      attack, spell, damageNumber, healNumber, setAuras, setWeather, get weather() { return {...weather}; }, stats: () => ({glow: glow.live, matter: matter.live, meshes: meshes.length, flights: flights.length})});
  }

  return Object.freeze({STYLES, SPELLS, AURAS, WEATHER, attach, style, diff, aurasFor});
});
