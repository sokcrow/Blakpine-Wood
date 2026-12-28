/* Lumen — personajes de cuerpo entero con el Motor de personajes de Sok (juego/personajes).
 * El taller arma cada cuerpo en un hilo aparte; mientras llega, o si algo falla, sigue la ficha de siempre.
 * Aquí solo se dibuja: nada de esto decide reglas, posiciones ni turnos. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(root));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHDndActors = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const TAU = Math.PI * 2, WALK = .9, RUN = 2.45, KEY = 'lumen.aspecto.';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a, b, k) => a + ((((b - a) % TAU) + TAU * 1.5) % TAU - Math.PI) * k;
  const hash = t => { let n = 7; for (const c of String(t)) n = (n * 31 + c.codePointAt(0)) >>> 0; return n; };
  const RESTS = ['Reposo', 'Reposo', 'Reposo', 'Relajado', 'Manos en la cintura', 'Brazos cruzados', 'Pensativo'], GESTURES = ['Saludar', 'Señalar', 'Manos en la cintura', 'Pensativo'];

  // Qué criaturas tienen cuerpo de persona. La lista vive en el taller; aquí se copia al arrancar.
  const BODIES = new Set('commoner noble guard knight veteran gladiator bandit bandit-captain thug spy assassin scout berserker tribal-warrior mage archmage druid priest acolyte cultist cult-fanatic goblin hobgoblin bugbear orc kobold drow duergar deep-gnome-svirfneblin lizardfolk grimlock half-red-dragon-veteran werewolf-human werebear-human wereboar-human wererat-human weretiger-human zombie ogre-zombie ghoul ghast skeleton wight mummy mummy-lord lich vampire-vampire vampire-spawn ghost specter wraith shadow ogre troll oni hill-giant stone-giant frost-giant fire-giant cloud-giant storm-giant succubus-incubus bearded-devil barbed-devil chain-devil horned-devil pit-fiend balor imp erinyes night-hag green-hag sea-hag rakshasa deva planetar solar dryad medusa minotaur doppelganger djinni efreeti azer gargoyle animated-armor shield-guardian iron-golem stone-golem clay-golem flesh-golem'.split(' '));
  const embodied = species => BODIES.has(String(species || ''));
  // Con ?lento=1 en la dirección, los golpes van cinco veces más despacio: sirve para mirarlos bien.
  const PACE = (() => { try { return /[?&]lento=1/.test(root.parent.location.search) ? .22 : 1; } catch { return 1; } })();
  const FAINT = /^(ghost|specter|wraith|shadow)$/;

  // Qué animación toca, sin tocar three.js: así se puede probar.
  function choose({dead, down, speed = 0, fight, armed, rest = 'Reposo', still = 0}) {
    if (dead || down) return {clip: 'Reposo', rate: 0};
    if (speed > .15) return speed > 1.9 ? {clip: 'Correr', rate: clamp(speed / RUN, .75, 1.9)} : {clip: 'Caminar', rate: clamp(speed / WALK, .6, 2)};
    if (fight) return {clip: 'En guardia', rate: 1};
    return {clip: !armed && still > 1.5 ? rest : 'Reposo', rate: 1};
  }
  // Lo que cambió entre dos instantáneas, dicho en gestos: quién golpea, quién lanza un conjuro y a quién le duele.
  function gestures(prev, next) {
    const out = []; if (!prev || !next) return out;
    const last = Math.max(0, ...(prev.attacks || []).map(a => a.seq)), old = new Map((prev.actors || []).map(a => [a.id, a]));
    for (const a of next.attacks || []) if (a.seq > last) out.push({id: a.actorId || 'player', act: a.critical ? 'Ataque especial' : 'Ataque', at: a.to || null});
    const e = next.encounter; if (e && e.id !== prev.encounter?.id && typeof e.hit === 'boolean') out.push({id: e.actorId, act: e.critical ? 'Ataque especial' : 'Ataque', at: e.to || null});
    for (const k of ['lastSpell', 'lastMapSpell']) { const s = next[k], o = prev[k]; if (s?.spellId && !(o && o.id === s.id && o.spellId === s.spellId)) out.push({id: s.actorId || 'player', act: 'Señalar', at: s.point || (s.events || []).map(x => next.positions?.[x.targetId]).find(Boolean) || null}); }
    for (const a of next.actors || []) { const o = old.get(a.id); if (o && (o.form || '') === (a.form || '') && a.hp < o.hp && a.hp > 0) out.push({id: a.id, act: 'dolor'}); }
    return out;
  }

  // ---- taller: un hilo aparte; si no se puede, la propia página en ratos libres
  function workshop({win = root, source = root.FHPersonajesFuente, makeWorker} = {}) {
    let worker = null, local = null, busy = null, serial = 0, failed = false, tries = 0, fetching = false; const jobs = [];
    // El motor pesa: se baja hasta que hace falta, y otra vez si la red lo corta. El mapa no lo espera.
    function fetchSource() {
      if (fetching) return; fetching = true; const s = win.document.createElement('script'); s.src = root.FHPersonajesURL + (tries ? '&otra=' + tries : ''); s.onload = s.onerror = () => { s.remove(); fetching = false; source = root.FHPersonajesFuente; if (!source && ++tries >= 4) failed = true; win.setTimeout(pump, source || failed ? 0 : 900 * tries); }; win.document.head.append(s);
    }
    const text = () => '(' + source.toString() + ')()';
    function start() {
      if (worker || local || failed) return;
      try {
        if (makeWorker) worker = makeWorker(); else { if (typeof win.OffscreenCanvas !== 'function' || !win.OffscreenCanvas.prototype.transferToImageBitmap) throw Error('sin lienzo aparte'); const url = win.URL.createObjectURL(new win.Blob([text()], {type: 'text/javascript'})); worker = new win.Worker(url); }
        worker.onmessage = ({data}) => { if (data.ready) return; const j = busy; if (!j || data.id !== j.id) return; busy = null; data.error ? j.fail(Error(data.error)) : j.done(data.out); pump(); };
        worker.onerror = () => { worker = null; const j = busy; busy = null; if (j) jobs.unshift(j); inPage(); pump(); };
      } catch { worker = null; inPage(); }
    }
    function inPage() {
      try { if (!root.FHPersonajes) source.call(root); local = root.FHPersonajes.create({makeCanvas: size => { const c = win.document.createElement('canvas'); c.width = c.height = size; return c; }}); }
      catch (error) { failed = true; console.warn('[Lumen personajes]', error); }
    }
    function pump() {
      if (busy || !jobs.length) return; if (!source && !makeWorker && !failed) { if (root.FHPersonajesFuente) source = root.FHPersonajesFuente; else if (root.FHPersonajesURL && win.document?.head) return fetchSource(); else failed = true; } if (!failed) start(); if (failed) { for (const j of jobs.splice(0)) j.fail(Error('sin taller')); return; }
      jobs.sort((a, b) => b.rank() - a.rank()); const j = busy = jobs.shift(); if (j.gone?.()) { busy = null; return pump(); }
      if (worker) { worker.postMessage({id: j.id, ...j.ask}); return; }
      (win.requestIdleCallback || win.setTimeout)(() => { let out, error; try { const {act, key, name} = j.ask; out = act === 'clip' ? local.clip(key, name) : act === 'guia' ? local.guide(j.ask.profile) : local.actor(key, j.ask); } catch (e) { error = e; } busy = null; error ? j.fail(error) : j.done(out); win.setTimeout(pump, 30); });
    }
    return {ask: (ask, rank = () => 0, gone) => new Promise((done, fail) => { if (ask.act === 'actor' && ask.live === undefined) ask = {...ask, live: !globalThis.FHSoftRendererActive}; jobs.push({id: ++serial, ask, rank, gone, done, fail}); pump(); }), drop(key) { if (worker) worker.postMessage({act: 'drop', key}); else local?.drop(key); }, waiting: () => jobs.length + (busy ? 1 : 0), broken: () => failed, stop() { worker?.terminate(); worker = null; jobs.length = 0; }};
  }

  // ---- un cuerpo en escena
  function body(THREE, data, {faint = false} = {}) {
    const g = data.geometry, n = data.bones.length, group = new THREE.Group(), pivot = new THREE.Group(), frame = new THREE.Group(), at = (a, s, norm) => new THREE.BufferAttribute(a, s, norm);
    const geo = new THREE.BufferGeometry(), rim = new THREE.BufferGeometry(), index = at(g.index, 1);
    for (const [k, v] of Object.entries({position: at(g.position, 3), normal: at(g.normal, 3), skinIndex: at(g.bones, 4), skinWeight: at(g.weights, 4, true)})) { geo.setAttribute(k, v); rim.setAttribute(k, v); }
    geo.setAttribute('uv', at(g.uv, 2, true)); geo.setAttribute('color', at(g.color, 4, true)); rim.setAttribute('color', at(g.ink, 4, true)); geo.setIndex(index); rim.setIndex(index);
    geo.boundingSphere = rim.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .55, 0), 1.5);
    const map = new THREE.Texture(data.image || data.canvas); map.flipY = false; map.encoding = THREE.sRGBEncoding; map.anisotropy = 2; map.needsUpdate = true;
    const wide = (.5 + .5 * (g.pen ?? 1)).toFixed(3), skin = new THREE.MeshBasicMaterial({map, vertexColors: true, skinning: true, side: THREE.DoubleSide}), ink = new THREE.MeshBasicMaterial({vertexColors: true, skinning: true, side: THREE.BackSide});
    ink.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `float fhWide=length(modelMatrix[0].xyz);vec3 transformed=position+normal*${wide}*clamp(length((modelViewMatrix*vec4(position,1.)).xyz)*.0018,.009,.07)/fhWide;`); };
    const bones = data.bones.map(b => { const o = new THREE.Bone(); o.name = b.name; o.position.set(...b.at); o.matrixAutoUpdate = false; o.updateMatrix(); return o; });
    data.bones.forEach((b, i) => (b.parent < 0 ? frame : bones[b.parent]).add(bones[i])); frame.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones), meshes = [skin, ink].map((m, i) => { const o = new THREE.SkinnedMesh(i ? rim : geo, m); o.bind(skeleton, new THREE.Matrix4()); frame.add(o); return o; });
    // Alas de luz: la misma pintura, pero se ve a través y no lleva contorno.
    let halo = null; if (g.glow) { const q = new THREE.BufferGeometry(); for (const k of ['position', 'skinIndex', 'skinWeight', 'uv', 'color']) q.setAttribute(k, geo.attributes[k]); q.setIndex(at(g.glow, 1)); q.boundingSphere = geo.boundingSphere; const o = new THREE.SkinnedMesh(q, new THREE.MeshBasicMaterial({map, vertexColors: true, skinning: true, side: THREE.DoubleSide, transparent: true, depthWrite: false})); o.bind(skeleton, new THREE.Matrix4()); o.frustumCulled = false; o.renderOrder = 2; o.userData.glow = true; frame.add(o); halo = o; }
    frame.scale.setScalar(data.scale); pivot.add(frame); group.add(pivot);
    const clips = new Map(data.clips.map(c => [c.name, c])), home = data.bones.map(b => b.at), slot = Object.fromEntries(data.bones.map((b, i) => [b.name, i])), now = new Float32Array(n * 4), from = new Float32Array(n * 4), raw = new Float32Array(n * 4), hip = [0, 0, 0], hipFrom = [0, 0, 0], hipRaw = [0, 0, 0], strokes = new Map();
    let clip = null, phase = 0, fade = 1, once = null, alpha = -1, sit = 0;
    // Por aquí entra quien acomoda el cuerpo a lo que toca (juego/mundo): gira huesos después de la animación y antes de dibujar.
    const rig = {slot, now, hip, home, parent: data.bones.map(b => b.parent), scale: data.scale, pose: null, gear: null};
    const X = a => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)], SIT = {ThighL: X(-1.42), ThighR: X(-1.42), ShinL: X(1.4), ShinR: X(1.4)}, SEAT = {SkirtF: -1.2, SkirtFL: -1.1, SkirtFR: -1.1, SkirtFLow: 1.1, SkirtFLLow: 1, SkirtFRLow: 1};
    for (const [k, v] of Object.entries(SEAT)) SIT[k] = X(v);
    function sample(c, t) {
      const x = ((t % 1) + 1) % 1 * c.n, i = Math.floor(x) % c.n, j = (i + 1) % c.n, k = x - Math.floor(x), q = c.q, a = i * n * 4, b = j * n * 4, mix = fade < 1 ? fade * fade * (3 - 2 * fade) : 1;
      for (let m = 0; m < n * 4; m += 4) {
        const s = q[a + m] * q[b + m] + q[a + m + 1] * q[b + m + 1] + q[a + m + 2] * q[b + m + 2] + q[a + m + 3] * q[b + m + 3] < 0 ? -k : k;
        let x0 = q[a + m] * (1 - k) + q[b + m] * s, y0 = q[a + m + 1] * (1 - k) + q[b + m + 1] * s, z0 = q[a + m + 2] * (1 - k) + q[b + m + 2] * s, w0 = q[a + m + 3] * (1 - k) + q[b + m + 3] * s, l = 1 / (Math.hypot(x0, y0, z0, w0) || 1); x0 *= l; y0 *= l; z0 *= l; w0 *= l;
        if (mix < 1) { const d = x0 * from[m] + y0 * from[m + 1] + z0 * from[m + 2] + w0 * from[m + 3] < 0 ? -mix : mix; x0 = from[m] * (1 - mix) + x0 * d; y0 = from[m + 1] * (1 - mix) + y0 * d; z0 = from[m + 2] * (1 - mix) + z0 * d; w0 = from[m + 3] * (1 - mix) + w0 * d; l = 1 / (Math.hypot(x0, y0, z0, w0) || 1); x0 *= l; y0 *= l; z0 *= l; w0 *= l; }
        now[m] = x0; now[m + 1] = y0; now[m + 2] = z0; now[m + 3] = w0;
      }
      for (let m = 0; m < 3; m++) { const v = c.p[i * 3 + m] * (1 - k) + c.p[j * 3 + m] * k; hip[m] = mix < 1 ? hipFrom[m] * (1 - mix) + v * mix : v; }
      raw.set(now); hipRaw[0] = hip[0]; hipRaw[1] = hip[1]; hipRaw[2] = hip[2]; // la animación sola: de aquí sale la mezcla al cambiar de clip, para no sumar dos veces lo que acomoda rig.pose
      if (sit > 0) for (const name in SIT) { const m = slot[name] * 4, z = SIT[name]; let s = 0; for (let e = 0; e < 4; e++) s += now[m + e] * z[e]; let l = 0; for (let e = 0; e < 4; e++) { now[m + e] = now[m + e] * (1 - sit) + z[e] * (s < 0 ? -sit : sit); l += now[m + e] ** 2; } l = 1 / Math.sqrt(l || 1); for (let e = 0; e < 4; e++) now[m + e] *= l; }
      if (rig.pose) rig.pose();
      for (let b1 = 0; b1 < n; b1++) { const o = bones[b1], m = b1 * 4; o.quaternion.set(now[m], now[m + 1], now[m + 2], now[m + 3]); if (!b1) o.position.set(hip[0], hip[1], hip[2]); }
      for (const name of ['WeaponL', 'WeaponR', 'Gear1', 'Gear2']) { const o = bones[slot[name]], h = home[slot[name]], M = c.move[name]; if (M) { const near = Math.min(M[i * 4 + 3], M[j * 4 + 3]) < .01, u = near ? (M[i * 4 + 3] > M[j * 4 + 3] ? 0 : 1) : k; o.position.set(h[0] + M[i * 4] * (1 - u) + M[j * 4] * u, h[1] + M[i * 4 + 1] * (1 - u) + M[j * 4 + 1] * u, h[2] + M[i * 4 + 2] * (1 - u) + M[j * 4 + 2] * u); o.scale.setScalar(Math.max(.001, M[i * 4 + 3] * (1 - k) + M[j * 4 + 3] * k)); } else { o.position.set(h[0], h[1], h[2]); o.scale.setScalar(1); } }
      if (rig.gear) for (const name of ['WeaponL', 'WeaponR', 'Gear2']) { const o = bones[slot[name]], g = rig.gear(name); if (!g) continue; if (g.p) { o.position.set(...g.p); o.quaternion.set(...g.q); } if (g.s !== undefined) o.scale.setScalar(g.s); }
      for (const o of bones) o.updateMatrix();
    }
    function ribbons(c, t) {
      let list = strokes.get(c.name); if (!list) { list = c.strokes.map(s => { const q = new THREE.BufferGeometry(); q.setAttribute('position', at(s.position, 3)); q.setAttribute('color', at(s.color, 3)); const o = new THREE.Mesh(q, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide})); o.frustumCulled = false; o.visible = false; frame.add(o); return {o, t0: s.t0, t1: s.t1}; }); strokes.set(c.name, list); }
      for (const s of list) s.o.visible = t >= s.t0 && t < s.t1;
    }
    // ---- cara viva: parpadea, mira y hace gestos. Solo se recalcula cuando algo cambió.
    const M = data.mimic, jaw = bones[slot.Jaw];
    let mask = null, feelNow = null, feelFor = 0, shut = 0, speech = 0;
    // La expresión existente de sorpresa abre la boca. Aislamos sus vértices
    // de labios por la altura del interior pintado para conservar ojos y cejas.
    let mouth = M?.moves.habla, checkedMouth = false;
    function prepareMouth() {
      if (checkedMouth || mouth || !M?.moves.sorpresa) return;
      checkedMouth = true;
      let low = Infinity, high = -Infinity;
      for (let i = 0; i < M.color.length; i += 3) {
        if (M.color[i] !== 125 || M.color[i + 1] !== 47 || M.color[i + 2] !== 53) continue;
        low = Math.min(low, M.rest[i + 1]);
        high = Math.max(high, M.rest[i + 1]);
      }
      if (Number.isFinite(low)) {
        mouth = new Int16Array(M.rest.length);
        for (let i = 0; i < mouth.length; i += 3) {
          const y = M.rest[i + 1], opened = y + M.moves.sorpresa[i + 1] / M.fine;
          if (Math.min(y, opened) > high + .007 || Math.max(y, opened) < low - .007) continue;
          mouth.set(M.moves.sorpresa.subarray(i, i + 3), i);
        }
      }
    } const want = {}, have = {}, life = {t: Math.random() * 3, blink: -1, twice: false, look: 1, x: 0, y: 0};
    if (M) { const q = new THREE.BufferGeometry(); q.setAttribute('position', at(new Float32Array(M.rest), 3)); const c = new Float32Array(M.color.length); for (let i = 0; i < c.length; i++) c[i] = Math.pow(M.color[i] / 255, 2.2); q.setAttribute('color', at(c, 3)); q.setIndex(at(M.index, 1)); mask = new THREE.Mesh(q, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2})); mask.frustumCulled = false; mask.renderOrder = 1; bones[slot.Head].add(mask); meshes[0].renderOrder = 0; }
    function mimic(dt) {
      if (!mask || !mask.visible) return; const L = life; L.t -= dt; for (const k in want) want[k] = 0;
      if (L.blink >= 0) { L.blink += dt; if (L.blink > .21) { L.blink = -1; L.t = L.twice ? .1 : 1.8 + Math.random() * 3.6; L.twice = !L.twice && Math.random() < .16; } } else if (L.t <= 0) L.blink = 0;
      if ((L.look -= dt) <= 0) { L.look = 1 + Math.random() * 2.8; const still = Math.random() < .45; L.x = still ? 0 : Math.random() * 1.3 - .65; L.y = still ? 0 : Math.random() * .6 - .3; }
      const b = L.blink < 0 ? 0 : L.blink < .07 ? L.blink / .07 : L.blink < .1 ? 1 : Math.max(0, 1 - (L.blink - .1) / .11); if (feelFor > 0 && (feelFor -= dt) <= 0) feelNow = null;
      want.parpadeo = Math.max(b, shut); want[L.x > 0 ? 'izquierda' : 'derecha'] = Math.abs(L.x) * (1 - shut); want[L.y > 0 ? 'arriba' : 'abajo'] = Math.abs(L.y) * (1 - shut); if (feelNow) want[feelNow] = 1 - speech * .65;
      if (speech) prepareMouth();
      if (mouth) want.habla = speech;
      let moved = false; for (const k in want) { const o = have[k] || 0, v = k === 'parpadeo' ? want[k] : o + (want[k] - o) * Math.min(1, dt * 11), w = Math.abs(v) < .004 ? 0 : v; if (Math.abs(w - o) > .003 || w === 0 && o) { have[k] = w; moved = true; } } if (!moved) return;
      const P = mask.geometry.attributes.position, A = P.array; A.set(M.rest); for (const k in have) { const v = have[k] / M.fine, d = k === 'habla' ? mouth : M.moves[k]; if (v && d) for (let i = 0; i < A.length; i++) A[i] += d[i] * v; } P.needsUpdate = true;
    }
    const quiet = () => { for (const list of strokes.values()) for (const s of list) s.o.visible = false; };
    function start(c) { if (clip) { from.set(raw); hipFrom[0] = hipRaw[0]; hipFrom[1] = hipRaw[1]; hipFrom[2] = hipRaw[2]; fade = 0; } quiet(); clip = c; phase = 0; }
    return {
      group, pivot, frame, meshes, rig, bones, side: data.spec?.weapon?.hand === 'izquierda' ? 'L' : 'R', height: data.height, spec: data.spec, armed: data.spec?.weapon?.type !== 'ninguna', key: data.key,
      has: name => clips.has(name), learn(c) { if (c) clips.set(c.name, c); }, get clip() { return clip?.name; }, get once() { return once; },
      // una animación de fondo: se repite; la de una sola vez manda hasta terminar
      play(name) { const c = clips.get(name); if (!once && c && clip !== c) start(c); return !!c; },
      strike(name) { const c = clips.get(name); if (!c) return false; once = name; start(c); return true; },
      calm() { once = null; quiet(); },
      seat(v) { sit = v; },
      speak(amount) { speech = clamp(amount || 0, 0, 1); },
      // gesto de la cara por un rato; sin nombre, vuelve a la suya. closed: ojos cerrados (inconsciente o muerto).
      feel(name, secs = 1.2) { feelNow = name && M?.moves[name] ? name : null; feelFor = secs; }, closed(v) { shut = v ? 1 : 0; }, get feeling() { return feelNow; }, face(on) { if (mask) mask.visible = on; },
      step(dt, rate = 1) {
        if (!clip) return; fade = Math.min(1, fade + dt / .2); phase += dt * (once ? 1.12 * PACE : rate) / clip.dur;
        if (once && phase >= 1) { once = null; quiet(); start(clips.get('Reposo') || clip); } else if (!once) phase %= 1;
        sample(clip, phase); if (jaw && speech) jaw.rotateX(speech * .22); mimic(dt); if (once && clip.strokes.length) ribbons(clip, phase);
      },
      tint(r, g1, b) { skin.color.setRGB(r, g1, b); mask?.material.color.setRGB(r, g1, b); },
      fade(v, through = false) { const k = faint ? v * .62 : v; if (k === alpha && skin.depthTest === !through) return; alpha = k; for (const m of mask ? [skin, ink, mask.material] : [skin, ink]) { m.transparent = k < 1; m.opacity = k; m.depthTest = !through; m.needsUpdate = true; } for (const o of meshes) o.renderOrder = through ? 20 : 0; if (mask) mask.renderOrder = through ? 21 : 1; if (halo) { halo.material.opacity = k; halo.material.depthTest = !through; } meshes[1].visible = k > .5 && g.pen !== 0; },
      outline(on) { meshes[1].visible = on && alpha > .5; },
      dispose() { group.parent?.remove(group); geo.dispose(); rim.dispose(); map.dispose(); map.image?.close?.(); skin.dispose(); ink.dispose(); if (halo) { halo.geometry.dispose(); halo.material.dispose(); } if (mask) { mask.geometry.dispose(); mask.material.dispose(); } skeleton.dispose?.(); for (const l of strokes.values()) for (const s of l) { s.o.geometry.dispose(); s.o.material.dispose(); } }
    };
  }

  // ---- la compañía completa: el héroe y la gente del mapa
  function create({THREE, doc = root.document, win = root, shop = workshop({win}), max, blocked = () => false, store = (() => { try { return win.localStorage; } catch { return null; } })()} = {}) {
    const people = new Map(), small = (win.innerWidth || 0) < 820 || (win.navigator?.deviceMemory || 8) <= 4, LIMIT = max || (small ? 14 : 26); let me = null, wanted = '', serial = 0, last = 0, tickN = 0, enabled = true, snap = null, heroAt = {x: 0, z: 0}, checked = 0, order = null;
    try { enabled = store?.getItem('lumen.personajes3d') !== 'no'; } catch {}
    const disc = () => { const c = doc.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 6, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; }; let shade = null;
    function ring(tone, k) {
      const o = new THREE.Group(); shade ||= new THREE.CanvasTexture(disc());
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.15 * k, 1.15 * k), new THREE.MeshBasicMaterial({map: shade, transparent: true, depthWrite: false})), r = new THREE.Mesh(new THREE.RingGeometry(.36 * k, .45 * k, 28), new THREE.MeshBasicMaterial({color: tone, transparent: true, opacity: .92, depthWrite: false, side: THREE.DoubleSide}));
      for (const m of [s, r]) { m.rotation.x = -Math.PI / 2; o.add(m); } s.position.y = .028; r.position.y = .034; s.renderOrder = r.renderOrder = 2; o.userData.line = r; o.userData.keep = shade; return o;
    }
    // El retrato que mandó el taller, listo para un <img>.
    const faces = new Map(); let looks = 0;
    function sketch(id, face) { faces.delete(id); if (face) try { const c = doc.createElement('canvas'); c.width = c.height = face.size; const g = c.getContext('2d'), img = g.createImageData(face.size, face.size); img.data.set(face.data); g.putImageData(img, 0, 0); faces.set(id, c.toDataURL('image/png')); } catch {} looks++; }
    const profileOf = row => ({seed: row.name || row.id, name: row.name || '', beingId: row.species});
    const need = (b, name, rank = 5) => { if (!b || b.has(name) || b.asked?.has(name)) return; (b.asked ||= new Set()).add(name); shop.ask({act: 'clip', key: b.key, name}, () => rank, () => b.gone).then(c => b.learn(c), () => {}); };
    const make = (profile, spec, size, rank, gone) => { const key = 'c' + ++serial; return shop.ask({act: 'actor', key, profile, spec, size, clips: ['Reposo']}, rank, gone).then(data => ({data, key})); };

    // La ficha del mapa pide su cuerpo. El grupo sigue siendo suyo: globos, puntería y nombres no cambian.
    function adopt(group, row, tone) {
      const p = {id: row.id, row, group, tone, body: null, base: null, pos: {x: row.position.x, y: 0, z: row.position.z}, path: [], yaw: (hash(row.id) % 628) / 100, speed: 0, still: 9, fall: row.alive === false ? 1 : 0, hurt: 0, queue: null, rest: RESTS[hash(row.name || row.id) % RESTS.length], state: 'new', at: 0};
      people.set(row.id, p); order = null; return p;
    }
    function dress(p) {
      if (p.state !== 'new' || !enabled || shop.broken()) return; p.state = 'asked';
      make(profileOf(p.row), null, 512, () => 3 - Math.min(2.9, Math.hypot(p.pos.x - heroAt.x, p.pos.z - heroAt.z) / 12), () => p.gone).then(({data}) => {
        if (p.gone) { shop.drop(data.key); return; }
        const b = p.body = body(THREE, data, {faint: FAINT.test(p.row.species)}); p.state = 'ready'; sketch(p.id, data.face); if (!p.loose) wear(p, p.group, p.tone); b.play('Reposo'); b.fade(1);
        need(b, 'Caminar', 4); if (snap?.fight) { need(b, 'En guardia', 6); need(b, 'Ataque', 6); }
      }, () => { p.state = 'none'; });
    }
    function undress(p) { if (p.body) { p.body.gone = true; shop.drop(p.body.key); p.body.dispose(); p.body = null; } if (p.base) { p.group.remove(p.base); for (const m of p.base.children) { m.geometry.dispose(); m.material.dispose(); } p.base = null; } for (const o of p.group.children) o.visible = true; p.state = 'new'; }
    function leave(id, group) { const p = people.get(id); if (!p || group && p.group !== group) return; p.gone = true; if (p.body) { p.body.gone = true; shop.drop(p.body.key); p.body.dispose(); } people.delete(id); order = null; if (!people.has(id)) faces.delete(id); }

    // Una fila nueva del motor: la ficha camina hasta su sitio en vez de saltar.
    function place(group, row, y, tone) {
      let p = people.get(row.id); if (p && p.group !== group && p.loose && p.row.species === row.species) { wear(p, group, tone); group.position.set(p.pos.x, p.pos.y, p.pos.z); } else if (p && p.group !== group) { const keep = {pos: p.pos, yaw: p.yaw}; leave(row.id); p = adopt(group, row, tone); Object.assign(p, keep); p.group.position.set(p.pos.x, p.pos.y, p.pos.z); }
      const fresh = !p; if (!p) p = adopt(group, row, tone); const to = {x: row.position.x, y, z: row.position.z}, end = p.path[p.path.length - 1] || p.pos, d = Math.hypot(to.x - end.x, to.z - end.z), hidden = !group.visible || row.seen === false, floor = p.row.position.floor !== row.position.floor;
      if (fresh || floor || hidden || d > 14 || d > .05 && blocked(row.position.floor, end, to)) { p.pos = to; p.path = []; } else if (d > .01) { p.path.push(to); if (p.path.length > 24) p.path.splice(0, p.path.length - 24); } else end.y = y;
      p.row = row; if (!p.path.length) group.position.set(p.pos.x, p.pos.y, p.pos.z);
      const lying = row.alive === false && p.body; group.visible = (row.alive !== false || !!lying) && row.seen !== false; return p;
    }
    // La ficha cambia de color o de bando: el cuerpo pasa a la nueva sin volver a armarse.
    function detach(id) { const p = people.get(id); if (!p) return; if (p.body) p.group.remove(p.body.group); if (p.base) { p.group.remove(p.base); for (const m of p.base.children) { m.geometry.dispose(); m.material.dispose(); } p.base = null; } p.loose = true; }
    function wear(p, group, tone) { p.group = group; p.tone = tone; p.loose = false; if (!p.body) return; for (const o of group.children) o.visible = false; p.base = ring(tone, clamp(p.body.height / 1.75, .6, 2.4)); group.add(p.base, p.body.group); group.userData.top = p.body.height + .12; }
    const react = (prev, next) => { for (const e of gestures(prev, next)) act(e.id, e.act, e.at); };
    function act(id, name, at) { const p = id === 'player' ? me : people.get(id); if (!p?.body) return; if (name === 'dolor') { p.hurt = 1; p.body.feel('dolor', .9); return; } if (/^Ataque|Combo/.test(name)) p.body.feel('enojo', 1.4); need(p.body, name, 9); p.queue = {name, at, until: last + 2600}; }
    function speak(id, seed = '') { const p = people.get(id); if (!p?.body || p.path.length || snap?.fight) return; act(id, GESTURES[hash(id + seed) % GESTURES.length], heroAt); }

    function animate(p, dt, {fight, focus, cheap}) {
      const b = p.body, busy = p.path.length > 0, dead = p.row ? p.row.alive === false : false, down = p.down === true;
      p.fall = clamp(p.fall + (dead || down ? dt / .55 : -dt / .5), 0, 1); p.still = p.speed > .15 ? 0 : p.still + dt; b.closed(p.fall > .5);
      if (p.queue) { const q = p.queue; if (last > q.until || p.fall > .3) p.queue = null; else if (!busy && b.has(q.name)) { if (q.at) p.yaw = Math.atan2(q.at.x - p.pos.x, q.at.z - p.pos.z); b.strike(q.name); p.queue = null; } }
      const face = !busy && !dead && !b.once && focus && Math.hypot(focus.x - p.pos.x, focus.z - p.pos.z) > .2 ? Math.atan2(focus.x - p.pos.x, focus.z - p.pos.z) : null; if (face !== null) p.yaw = turn(p.yaw, face, Math.min(1, dt * 6));
      const pick = choose({dead, down, speed: p.speed, fight, armed: b.armed, rest: p.rest, still: p.still}); if (b.once && (p.speed > .4 || p.fall > .2)) b.calm(); if (!b.play(pick.clip)) { need(b, pick.clip, 7); b.play(pick.clip === 'Correr' && b.has('Caminar') ? 'Caminar' : 'Reposo'); }
      b.group.rotation.y = turn(b.group.rotation.y, p.yaw, Math.min(1, dt * 11)); p.hurt = Math.max(0, p.hurt - dt * 2.6);
      const e = p.fall * p.fall * (3 - 2 * p.fall), jolt = Math.sin(p.hurt * Math.PI); b.pivot.rotation.x = -Math.PI / 2 * e - jolt * .16; b.pivot.position.set(0, e * .14 * b.height / 1.75, e * b.height / 2 - jolt * .1); b.tint(1, 1 - jolt * .5, 1 - jolt * .55);
      if (p.base) p.base.userData.line.visible = !dead;
      if (p.fall >= 1 && !cheap && p.laid) return; p.laid = p.fall >= 1; b.step(cheap ? dt * cheap : dt, pick.rate);
    }

    /* Un cuadro. hero: {x,y,z,floor,visible,faded,sit,lie,yaw,down,form,sprite,shadow,parent}; look: perfil del héroe. */
    function frame({now, hero, look, fight = false, target = null}) {
      const dt = clamp((now - last) / 1000 || 0, 0, .1); last = now; tickN++; heroAt = {x: hero.x, z: hero.z}; snap = {fight};
      // gente
      if (!order || tickN % 8 === 0) order = [...people.values()].sort((a, b) => Math.hypot(a.pos.x - hero.x, a.pos.z - hero.z) - Math.hypot(b.pos.x - hero.x, b.pos.z - hero.z)); const near = order; let shown = 0, dressed = 0;
      for (const p of near) {
        if (!p.group.parent) { leave(p.id); continue; }
        if (embodied(p.row.species) && enabled) { if (dressed < LIMIT && p.row.seen !== false && p.row.position.floor === hero.floor) { if (p.state === 'new' && p.row.alive !== false) dress(p); if (p.state !== 'none') dressed++; } else if (p.body && now - (p.seenAt || 0) > 20000) undress(p); }
        if (p.row.seen !== false) p.seenAt = now;
        let left = 0, q = p.pos; for (const w of p.path) { left += Math.hypot(w.x - q.x, w.z - q.z); q = w; }
        const pace = p.path.length ? clamp(left / .8, 1.2, 12) : 0; let go = pace * dt, moved = 0;
        while (p.path.length && go > 0) { const w = p.path[0], d = Math.hypot(w.x - p.pos.x, w.z - p.pos.z); if (d <= go || d < .01) { p.pos = {...w}; p.path.shift(); go -= d; moved += d; } else { p.yaw = Math.atan2(w.x - p.pos.x, w.z - p.pos.z); p.pos.x += (w.x - p.pos.x) * go / d; p.pos.z += (w.z - p.pos.z) * go / d; p.pos.y += (w.y - p.pos.y) * go / d; moved += go; go = 0; } }
        p.speed += ((dt ? moved / dt : 0) - p.speed) * Math.min(1, dt * 12); p.group.position.set(p.pos.x, p.pos.y, p.pos.z);
        if (!p.body || !p.group.visible) continue; shown++;
        const cheap = shown > 16 ? 3 : shown > 7 ? 2 : 0; if (cheap && (tickN + shown) % cheap && !p.path.length && !p.body.once) continue;
        p.body.fade(p.row.spectral ? .55 : 1, p.row.spectral === true); p.body.outline(shown <= (small ? 12 : 24));
        const foe = fight ? (p.row.relation === 'hostile' ? [{x: hero.x, z: hero.z}, ...near.filter(o => o.row.relation === 'ally' && o.row.alive !== false).map(o => o.pos)] : p.row.relation === 'ally' ? near.filter(o => o.row.relation === 'hostile' && o.row.alive !== false).map(o => o.pos) : []) : Math.hypot(p.pos.x - hero.x, p.pos.z - hero.z) < 2.6 ? [{x: hero.x, z: hero.z}] : [];
        let focus = null, best = 1e9; for (const f of foe) { const d = Math.hypot(f.x - p.pos.x, f.z - p.pos.z); if (d < best) { best = d; focus = f; } }
        animate(p, dt, {fight: fight && p.row.relation !== 'neutral', focus, cheap});
      }
      // héroe
      if (look && now - checked > 400) { checked = now; const own = saved(look.name), key = JSON.stringify([look, own]); if (key !== wanted) { wanted = key; if (enabled) make({...look, again: own.again || 0, body: own.body}, own.spec, small ? 1024 : 1024, () => 10, () => wanted !== key).then(({data}) => {
        if (wanted !== key) { shop.drop(data.key); return; } const b = body(THREE, data), old = me; if (old?.body) { old.body.gone = true; shop.drop(old.body.key); old.body.dispose(); } sketch('player', data.face);
        me = {id: 'player', body: b, pos: {x: hero.x, z: hero.z}, path: [], yaw: old?.yaw ?? hero.yaw + Math.PI, speed: 0, still: 0, fall: old?.fall || 0, hurt: 0, queue: null, rest: 'Reposo'}; b.play('Reposo'); b.fade(1); for (const c of ['Caminar', 'En guardia', 'Correr', 'Ataque', 'Señalar', 'Ataque especial']) need(b, c, 8);
      }, () => {}); } }
      const b = me?.body, show = !!b && enabled && !hero.form && !hero.inside; if (b) {
        if (b.group.parent !== hero.parent) hero.parent.add(b.group); b.group.visible = show && hero.visible; const dx = hero.x - me.pos.x, dz = hero.z - me.pos.z, d = Math.hypot(dx, dz), v = d > 1.5 ? 0 : d / Math.max(dt, .001);
        me.speed += (v - me.speed) * Math.min(1, dt * 14); if (v > .2 && d > .002) me.yaw = Math.atan2(dx, dz); me.pos = {x: hero.x, z: hero.z}; me.down = hero.down || hero.lie;
        if (hero.sit || hero.lie) me.yaw = hero.yaw; me.seat = clamp((me.seat || 0) + (hero.sit ? dt : -dt) / .3, 0, 1); b.seat(me.seat);
        b.fade(hero.faded ? .43 : 1); const drop = b.height * .27 * me.seat; b.group.position.set(hero.x, hero.y - drop + (hero.lie ? .5 : 0), hero.z);
        if (b.group.visible) animate(me, dt, {fight, focus: fight && v < .2 ? target || near.find(p => p.row.relation === 'hostile' && p.row.alive !== false && p.row.seen !== false && p.row.position.floor === hero.floor)?.pos || null : null, cheap: 0});
      }
      if (hero.sprite?.material) { if (show) { hero.sprite.material.visible = false; me.hid = true; } else if (me?.hid) { me.hid = false; if (!hero.form && !hero.inside) hero.sprite.material.visible = true; } }
      return {shown, hero: show};
    }
    // ---- aspecto del héroe: otro al azar, o una ficha pegada desde el Motor de personajes
    function saved(name) { try { const v = JSON.parse(store?.getItem(KEY + String(name || '')) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }
    function save(name, value) { try { store?.setItem(KEY + String(name || ''), JSON.stringify(value)); return true; } catch { return false; } }
    function paste(name, text) {
      let v; try { v = JSON.parse(String(text || '').trim()); } catch { return {ok: false, why: 'El texto no es una ficha válida. Cópiala completa desde Exportar, en tu Motor de personajes.'}; }
      if (!v || typeof v !== 'object' || Array.isArray(v) || !v.body && !v.hair && !v.face) return {ok: false, why: 'Ese texto no trae la ficha de un personaje.'};
      return save(name, {spec: v}) ? {ok: true} : {ok: false, why: 'Este navegador no dejó guardarla.'};
    }
    return Object.freeze({portrait: id => enabled && faces.get(id) || '', looks: () => looks, place, leave, detach, react, act, speak, frame, saved, paste, again(name) { const v = saved(name); return save(name, {again: (v.again || 0) + 1}); }, enabled: () => enabled, enable(on) { enabled = !!on; try { store?.setItem('lumen.personajes3d', on ? 'si' : 'no'); } catch {} if (!on) for (const p of people.values()) if (p.body) undress(p); looks++; if (on) wanted = ''; }, count: () => ({people: people.size, bodies: [...people.values()].filter(p => p.body).length, waiting: shop.waiting(), hero: !!me?.body}), debug: () => ({people, me}), clear() { for (const id of [...people.keys()]) leave(id); if (me?.body) me.body.dispose(); me = null; shop.stop(); }});
  }
  const portrait = (doc, id) => { const src = root.FHDndActorsRuntime?.portrait(id); if (!src) return null; const i = doc.createElement('img'); i.src = src; i.alt = ''; i.className = 'tb-face'; return i; };
  return {create, workshop, body, choose, gestures, embodied, BODIES, portrait, speak: (id, seed) => root.FHDndActorsRuntime?.speak(id, seed)};
});
