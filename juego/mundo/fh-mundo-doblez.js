/* Lumen · mundo sin cuadrícula — la ropa doblada, de verdad.
 * Cada prenda sale del Motor de personajes: se viste un maniquí, se toma solo la malla de la prenda con su misma textura y se dobla como ropa.
 * Se hace una sola vez por prenda, en el taller y sin prisa. Para los cuadros de la mochila ya hay fotos hechas (doblado.webp); el modelo es para girarlo y para los estantes.
 * folded() es puro; create() pide, guarda y entrega. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-mundo-prenda.js') : root.FHMundoPrenda, node ? require('./fh-mundo-ropero.js') : root.FHMundoRopero));
  if (node) module.exports = api;
  root.FHMundoDoblez = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Prenda, Ropero) {
  'use strict';
  const root = globalThis, {PI, abs, min, max, ceil, round} = Math, {cut, each, box, spin, move, drop, flat, RX, RY, RZ} = Prenda.tools, NONE = {type: 'ninguno'}, IDS = Object.freeze(Object.keys(Ropero.PIECES)), COLS = 8, CELL = 192;
  // El maniquí: un cuerpo cualquiera sin nada encima, oscuro para que por el cuello se vea el hueco y no piel.
  const DUMMY = {body: {build: 'esbelto'}, skin: '#3a2c26', race: {type: 'humano'}, hair: {}, face: {}, top: NONE, vest: NONE, waist: NONE, bottom: NONE, dress: NONE, over: NONE, outer: NONE, legwear: NONE, shoes: {type: 'descalzo'}, armor: {chest: 'ninguno', helmet: 'ninguno', shoulders: 'ninguno', arms: 'ninguno', legs: 'ninguno', hips: 'ninguno'}, accessories: [], weapon: {type: 'ninguna', shield: false}};
  const spec = id => ({...DUMMY, ...Ropero.PIECES[id].look(DUMMY)});

  // La malla de la prenda: lo que no es cuerpo ni pelo, ni lo que el maniquí trae por decencia. Guantes y vendas van pintados sobre la mano: de ahí se toman.
  function take(D, slot) {
    const own = n => !/^(Cuerpo|Cabello)/.test(n) && (slot === 'piernas' || !/^Pantal/.test(n)) && (slot === 'pies' || n !== 'Calzado'); let m = cut(D, own);
    if (slot === 'manos' && !m.v.length) { const g = D.geometry, hand = new Set(D.bones.map((b, i) => /^(Hand|Finger|Thumb|Index|Middle|Ring|Pinky)/.test(b.name) ? i : -1)); m = cut(D, (n, f) => { if (!/^Cuerpo/.test(n)) return false; let w = 0; for (let v = f * 4; v < f * 4 + 4; v++) for (let c = 0; c < 4; c++) if (hand.has(g.bones[v * 4 + c])) w += g.weights[v * 4 + c]; return w > 4 * 255 * .4; }); }
    return m;
  }
  // De aquí en adelante cada punto carga su color, su tinta y su lugar en la textura: así una cara se puede partir por donde pasa el doblez.
  const KEYS = {pos: 3, nor: 3, uv: 2, col: 4, ink: 4}, empty = () => ({v: [], pos: [], nor: [], uv: [], col: [], ink: []});
  function rich(D, m) { const g = D.geometry, out = {...m, uv: [], col: [], ink: []}; for (const v of m.v) { for (let c = 0; c < 2; c++) out.uv.push(g.uv[v * 2 + c] / 65535); for (let c = 0; c < 4; c++) { out.col.push(g.color[v * 4 + c]); out.ink.push(g.ink[v * 4 + c]); } } return out; }
  const pull = (m, i) => { const o = {}; for (const k in KEYS) o[k] = m[k].slice(i * KEYS[k], (i + 1) * KEYS[k]); return o; }, push = (m, p) => { m.v.push(0); for (const k in KEYS) m[k].push(...p[k]); }, blend = (p, q, t) => { const o = {}; for (const k in KEYS) o[k] = p[k].map((v, i) => v + (q[k][i] - v) * t); return o; };
  const together = l => { const out = empty(); for (const m of l) for (const k in out) for (const x of m[k]) out[k].push(x); return out; };
  // Partir por el plano axis = at.
  function slit(m, axis, at) {
    const out = empty(); for (let f = 0; f < m.v.length; f += 4) { const q = [0, 1, 2, 3].map(i => pull(m, f + i)), s = q.map(p => p.pos[axis] - at); if (s.every(v => v >= -1e-5) || s.every(v => v <= 1e-5)) { q.forEach(p => push(out, p)); continue; }
      for (const side of [1, -1]) { const poly = []; for (let i = 0; i < 4; i++) { const n = (i + 1) % 4, a = s[i] * side, b = s[n] * side; if (a >= 0) poly.push(q[i]); if (a > 0 && b < 0 || a < 0 && b > 0) { const c = blend(q[i], q[n], a / (a - b)); c.pos[axis] = at; poly.push(c); } } for (let i = 1; i + 1 < poly.length; i += 2) for (const p of [poly[0], poly[i], poly[i + 1], poly[i + 2] || poly[i + 1]]) push(out, p); } } return out;
  }
  const half = (m, s) => { const out = empty(); for (let f = 0; f < m.v.length; f += 4) if ((m.pos[f * 3] + m.pos[f * 3 + 6] > 0 ? 1 : -1) === s) for (let i = 0; i < 4; i++) push(out, pull(m, f + i)); return out; };
  /* Doblar: lo que pasa de wide va hacia atrás, y lo que pasa de long también, vuelta tras vuelta. Al frente queda el cuello o la pretina. Cada doblez es media vuelta. */
  function tuck(m, wide, long, thick = .085) {
    let b = box(m); const mid = b.mid[0], T = b.hi[2] - b.lo[2]; for (let i = 0; i < 3; i++) { b = box(m); const back = b.lo[2]; if (max(b.hi[0] - mid, mid - b.lo[0]) <= wide + .002) break; m = slit(slit(m, 0, mid + wide), 0, mid - wide); fold(m, p => abs(p[0] - mid) > wide, p => { const x = p[0] - mid; return [mid + (x > 0 ? 2 * wide : -2 * wide) - x, p[1], 2 * back - p[2] - .004]; }, 0, mid - wide, mid + wide); }
    for (let i = 0; i < 4; i++) { b = box(m); const H = b.hi[1] - b.lo[1]; if (H <= long * 1.08) break; const y0 = H > long * 2 ? b.lo[1] + H / 2 : b.hi[1] - long, back = b.lo[2]; m = slit(m, 1, y0); fold(m, p => p[1] < y0, p => [p[0], 2 * y0 - p[1], 2 * back - p[2] - .004], 1, y0); }
    // El bulto se asienta: unas vueltas de tela no pasan de cierto grueso.
    b = box(m); const deep = b.hi[2] - b.lo[2], cap = thick < .08 ? thick : max(T, thick); if (deep > cap) each(m, p => [[p[0], p[1], p[2] * cap / deep]]); return spin(m, RX(-PI / 2));
  }
  // Se voltean caras enteras; las que quedan en la orilla del doblez no se jalan.
  function fold(m, out, turn, axis) { for (let f = 0; f < m.v.length; f += 4) { const c = [0, 1, 2].map(k => (m.pos[f * 3 + k] + m.pos[f * 3 + 3 + k] + m.pos[f * 3 + 6 + k] + m.pos[f * 3 + 9 + k]) / 4); if (!out(c)) continue; for (let i = f; i < f + 4; i++) { const q = turn(m.pos.slice(i * 3, i * 3 + 3)); for (let k = 0; k < 3; k++) m.pos[i * 3 + k] = q[k]; m.nor[i * 3 + axis] *= -1; m.nor[i * 3 + 2] *= -1; } } }
  const face = m => spin(m, RX(-PI / 2)); // de frente, mirando hacia arriba

  function folded(D, id) {
    const P = Ropero.PIECES[id], slot = P.slot, k = D.scale, J = {}; let m = rich(D, take(D, slot)); if (!m.v.length) return m;
    D.bones.forEach(b => { const q = b.parent < 0 ? null : J[D.bones[b.parent].name]; J[b.name] = b.at.map((v, c) => v + (q ? q[c] : 0)); }); const wide = abs(J.UpperArmL[0]) * k * 1.22, arm = Math.atan2(abs(J.HandL[0] - J.UpperArmL[0]), J.UpperArmL[1] - J.HandL[1]), two = f => together([1, -1].map(s => f(half(m, s), s)));
    if (slot === 'torso') m = tuck(flat(m, .3), wide, wide * 2.35);
    else if (slot === 'piernas') m = tuck(flat(m, .3), wide * .98, wide * 2.3);
    else if (slot === 'hombros') m = /^capa|^manto/.test(id) ? tuck(spin(flat(m, .3), RY(PI)), wide * 1.12, wide * 2.3, .055) : id === 'banda' ? face(flat(m, .3)) : tuck(flat(m, .3), wide * 1.12, wide * 2.3);
    else if (slot === 'pies') m = two((q, s) => drop(spin(q, RY(s * .1)), s * .068));
    else if (slot === 'manos') m = two((q, s) => { spin(q, RZ(s * -arm)); return drop(face(flat(q, .55)), s * .075, 0, 0); });
    else if (slot === 'cabeza') { if (/^(caperuza|capucha_piel)$/.test(id)) m = face(flat(m, .42)); }
    else if (id === 'aretes') m = two((q, s) => drop(face(q), s * .022));
    else if (slot === 'cara' || slot === 'cuello') m = face(flat(m, slot === 'cara' ? .6 : .45));
    return drop(m);
  }

  // Dónde está la foto de cada una en doblado.webp (la hace herramientas/doblar-ropa.cjs).
  const cell = id => { const i = IDS.indexOf(id); return i < 0 ? null : [i % COLS * CELL, (i / COLS | 0) * CELL, CELL]; }, SHEET = Object.freeze({cols: COLS, cell: CELL, rows: ceil(IDS.length / COLS)});

  function create({THREE, kit, url = null}) {
    const made = new Map(), asked = new Map(), free = []; let line = Promise.resolve(), alive = true;
    // La textura del maniquí trae todo el cuerpo: se recorta a lo que usa la prenda.
    function shape(D, id) {
      const gear = folded(D, id), n = gear.v.length; if (!n) return null; let a = 1, b = 1, c = 0, d = 0; const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const u = gear.uv[i * 2], v = gear.uv[i * 2 + 1]; uv[i * 2] = u; uv[i * 2 + 1] = v; a = min(a, u); b = min(b, v); c = max(c, u); d = max(d, v); }
      const src = D.image || D.canvas, W = src.width, H = src.height, x0 = max(0, a * W - 2 | 0), y0 = max(0, b * H - 2 | 0), w = min(W, ceil(c * W) + 2) - x0, h = min(H, ceil(d * H) + 2) - y0, q = min(1, 512 / max(w, h)), s = root.document.createElement('canvas'); s.width = max(1, round(w * q)); s.height = max(1, round(h * q)); s.getContext('2d').drawImage(src, x0, y0, w, h, 0, 0, s.width, s.height);
      for (let i = 0; i < n; i++) { uv[i * 2] = (uv[i * 2] * W - x0) / w; uv[i * 2 + 1] = (uv[i * 2 + 1] * H - y0) / h; } const map = new THREE.Texture(s); map.flipY = false; map.encoding = THREE.sRGBEncoding; map.anisotropy = 4; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
      const {group, junk} = Prenda.mesh(THREE, D, gear, map, {thin: .0022, uv, col: gear.col, ink: gear.ink}), B = box(gear); free.push(map, ...junk); return {group, size: B.hi.map((v, i) => v - B.lo[i])};
    }
    const get = id => made.get(id) || null;
    // Una a la vez y al final de la fila: primero la gente.
    function ask(id) { if (made.has(id)) return Promise.resolve(made.get(id)); if (!Ropero.PIECES[id]) return Promise.resolve(null); if (!asked.has(id)) asked.set(id, line = line.then(async () => { if (!alive) return null; const D = await kit(spec(id)), o = alive ? shape(D, id) : null; D.image?.close?.(); made.set(id, o); return o; }).catch(error => { console.error('[Lumen] doblez', id, error); made.set(id, null); return null; })); return asked.get(id); }
    // Una copia para poner en el mundo: comparte malla y textura; el color es suyo, para teñirse con la luz.
    function copy(id) { const o = get(id); if (!o) return null; const g = new THREE.Group(); g.add(...o.group.children.map(c => { const m = new THREE.Mesh(c.geometry, c.material.clone()); m.material.onBeforeCompile = c.material.onBeforeCompile; m.castShadow = c.castShadow; return m; })); return {group: g, size: o.size, dispose() { g.parent?.remove(g); for (const c of g.children) c.material.dispose(); }}; }
    // Para la vitrina de la mochila (fh-mundo-vista): centrada y lista para girar.
    function exhibit(id) { const o = copy(id); if (!o) return null; const turn = new THREE.Group(), b = new THREE.Group(); o.group.position.y = -o.size[1] / 2; turn.add(o.group); b.add(turn); for (const c of o.group.children) c.castShadow = c.frustumCulled = false; return {box: b, size: o.size, long: max(o.size[0], o.size[2]), tall: o.size[1], tip: o.size[1] < max(o.size[0], o.size[2]) * .6 ? .92 : .4, free: () => o.dispose()}; }
    // Las fotos.
    let sheet = null, ready = null; const photos = () => ready ||= new Promise(ok => { if (!url) return ok(false); const i = new root.Image(); i.onload = () => { sheet = i; ok(true); }; i.onerror = () => ok(false); i.src = url; });
    function photo(id, w, h, px = 72) { const at = sheet && cell(id); if (!at) return null; const c = root.document.createElement('canvas'), W = c.width = w * px, H = c.height = h * px, s = min(W, H) * (w === h ? 1 : 1.12); c.getContext('2d').imageSmoothingQuality = 'high'; c.getContext('2d').drawImage(sheet, ...at, at[2], (W - s) / 2, (H - s) / 2, s, s); return c; }
    return {get, ask, copy, exhibit, photos, photo, dispose() { alive = false; for (const j of free) j.dispose(); made.clear(); }};
  }
  const PHOTOS = root.document?.currentScript?.src ? new URL('doblado.webp?v=20261227-invierno', root.document.currentScript.src).href : null;
  return {PHOTOS, IDS, SHEET, DUMMY, spec, folded, cell, create};
});
