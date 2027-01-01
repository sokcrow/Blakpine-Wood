/* Lumen · mundo sin cuadrícula — lo que uno se quita, visto de verdad.
 * No hay figuras de relleno: se toman las mismas mallas y la misma textura que el personaje traía puestas, y se acomodan.
 * Lo que es tela, malla o piel se aplasta y se dobla; lo rígido se queda parado, se recarga o rueda; en el soporte se arma como en el cuerpo.
 * Las armas van aparte: son la misma arma, con su funda si es de hoja. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-mundo-funda.js') : root.FHMundoFunda));
  if (node) module.exports = api;
  root.FHMundoPrenda = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (S) {
  'use strict';
  const {sin, cos, abs, min, max, PI, floor} = Math, SOFT = /malla|gambeson|pieles|ninguno/, HOOD = /capucha|cofia_malla/, BLADE = 'vaina';
  // Qué es cada pieza del Motor. null: no se quita (cuerpo, pelo, ropa de abajo, adornos).
  function sort(name, plain) {
    if (/^(Cuerpo|Cabello)/.test(name) || /^[a-z]/.test(name)) return null; if (name === 'Arma') return 'arma'; if (name === 'Escudo') return 'escudo'; if (name === 'Calzado') return 'botas';
    if (/casco/i.test(name)) return 'casco'; if (/^(Codales|Brazales|Guanteletes|Avambrazos|Correas de brazo|Huesos de br)/.test(name)) return 'brazos'; if (/^Calzas/.test(name)) return 'calzas'; if (/^(Quijotes|Rodilleras|Grebas|Adorno de piernas|Polainas|Correas de pierna)/.test(name)) return 'piernas';
    if (/^(Peto|Adorno del peto|Gola)/.test(name)) return 'peto'; if (/^(Mangas de|Hombreras|Adorno de hombreras|Faldar|Cinto de armadura|P[úu]as|Huesos)/.test(name)) return 'placas'; if (/^(Capa|Esclavina|Capucha|Poncho|Abrigo)/.test(name)) return 'capa';
    return plain ? 'traje' : /^(Pantal|Torso|Calcetas|Falda|Chaleco)/.test(name) ? null : 'traje';
  }
  const OWN = {peto: ['peto', 'traje', 'botas'], resto: ['placas', 'casco', 'brazos', 'calzas', 'piernas', 'capa'], armas: ['arma', 'escudo']};

  // ---- un pedazo de malla en metros
  function cut(D, want) {
    const g = D.geometry, k = D.scale, v = [], pos = [], nor = []; let f = 0; for (const p of D.parts) { for (let i = 0; i < p.n; i++, f++) if (want(p.name, f)) for (let c = 0; c < 4; c++) { const o = (f * 4 + c) * 3; v.push(f * 4 + c); pos.push(g.position[o] * k, g.position[o + 1] * k, g.position[o + 2] * k); nor.push(g.normal[o], g.normal[o + 1], g.normal[o + 2]); } } return {v, pos, nor};
  }
  const each = (m, f) => { for (let i = 0; i < m.pos.length; i += 3) { const p = [m.pos[i], m.pos[i + 1], m.pos[i + 2]], n = [m.nor[i], m.nor[i + 1], m.nor[i + 2]], r = f(p, n, i / 3); if (!r) continue; for (let c = 0; c < 3; c++) { m.pos[i + c] = r[0][c]; m.nor[i + c] = (r[1] || n)[c]; } } return m; };
  const box = m => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < m.pos.length; i++) { lo[i % 3] = min(lo[i % 3], m.pos[i]); hi[i % 3] = max(hi[i % 3], m.pos[i]); } return {lo, hi, mid: lo.map((a, i) => (a + hi[i]) / 2)}; };
  const RX = a => p => [p[0], p[1] * cos(a) - p[2] * sin(a), p[1] * sin(a) + p[2] * cos(a)], RY = a => p => [p[0] * cos(a) + p[2] * sin(a), p[1], p[2] * cos(a) - p[0] * sin(a)], RZ = a => p => [p[0] * cos(a) - p[1] * sin(a), p[0] * sin(a) + p[1] * cos(a), p[2]];
  const spin = (m, ...T) => each(m, (p, n) => [T.reduce((v, t) => t(v), p), T.reduce((v, t) => t(v), n)]), move = (m, x, y, z) => each(m, p => [[p[0] + x, p[1] + y, p[2] + z]]);
  // Al centro y tocando el piso; después, a su sitio.
  const drop = (m, x = 0, y = 0, z = 0) => { if (!m.v.length) return m; const b = box(m); return move(m, x - b.mid[0], y - b.lo[1], z - b.mid[2]); }, join = l => { const out = {v: [], pos: [], nor: []}; for (const m of l) for (const k of ['v', 'pos', 'nor']) for (const x of m[k]) out[k].push(x); return out; };
  // Aplastar de frente a espalda. Nunca del todo: que quede cuerpo y las dos caras no se encimen.
  const flat = (m, k) => { if (!m.v.length) return m; const z = box(m).mid[2]; return each(m, p => [[p[0], p[1], (p[2] - z) * k]]); };

  /* Doblar como ropa: las mangas hacia atrás y, si es larga, la mitad de abajo también (nunca por el cinto, que se estiraría). Cada doblez es una media vuelta, no un espejo: la tela no se voltea al revés. */
  function fold(m, wide, long = .78) {
    if (!m.v.length) return m; const t = box(m), thick = (t.hi[2] - t.lo[2]) * .5 + .012;
    each(m, (p, n) => abs(p[0]) > wide ? [[(p[0] > 0 ? 2 * wide : -2 * wide) - p[0], p[1], -p[2] - thick * 1.6], [-n[0], n[1], -n[2]]] : null);
    let b = box(m); for (let i = 0; i < 2 && b.hi[1] - b.lo[1] > long; i++) { const y0 = b.lo[1] + (b.hi[1] - b.lo[1]) * .5, back = b.lo[2]; each(m, (p, n) => p[1] < y0 ? [[p[0], 2 * y0 - p[1], 2 * back - p[2] - .008], [n[0], -n[1], -n[2]]] : null); b = box(m); }
    return spin(m, RX(-PI / 2)); // boca arriba, con el cuello hacia el fondo
  }
  // Tirada: aplastada, torcida y con arrugas. seed: siempre cae igual en el mismo lugar.
  function fling(m, seed = 1) { if (!m.v.length) return m; flat(m, .3); const b = box(m), H = b.hi[1] - b.lo[1], w = s => sin(s + seed); each(m, p => { const u = (p[1] - b.lo[1]) / H, a = (u - .5) * (.7 + .3 * w(2)), y = (p[1] - b.mid[1]) * .74; return [[p[0] * cos(a) - y * sin(a), p[0] * sin(a) + y * cos(a), p[2] * (1 + .3 * w(u * 9)) + .035 * (1 + w(u * 17 + p[0] * 9)) * (.4 + .6 * abs(cos(u * 7 + seed)))]]; }); return spin(m, RX(-PI / 2)); }

  // El escudo, de cara a +z: se busca el giro en que se ve más plano. out: hacia dónde da su frente cuando se lleva puesto.
  function face(m, out) {
    const P = []; for (let i = 0; i < m.pos.length; i += 9) P.push([m.pos[i], m.pos[i + 1], m.pos[i + 2]]); let best = null; for (let a = 0; a < 24; a++) for (let e = -4; e <= 4; e++) { const T = p => RX(e * .12)(RY(a * PI / 12)(p)); if (T(out)[2] <= 0) continue; let lo = 1e9, hi = -1e9; for (const p of P) { const z = T(p)[2]; lo = min(lo, z); hi = max(hi, z); } if (!best || hi - lo < best.d) best = {d: hi - lo, a, e}; } return spin(m, RY(best.a * PI / 12), RX(best.e * .12));
  }

  // El arma y su funda, con la punta hacia arriba y el puño en el origen.
  function arms(D) {
    const hold = S.fit(D), J = [], id = {}; D.bones.forEach((b, i) => { id[b.name] = i; J[i] = b.parent < 0 ? b.at : b.at.map((v, c) => v + J[b.parent][c]); });
    const blade = cut(D, n => n === 'Arma'), o = hold && J[id['Weapon' + hold.side]]; if (o) move(blade, ...o.map(v => -v * D.scale)); let sheath = null;
    if (hold?.style === BLADE) { const g = S.build(hold), q = [-hold.q[0], -hold.q[1], -hold.q[2], hold.q[3]], C = v => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; }; sheath = {pos: [], nor: [], col: []}; for (let i = 0; i < g.split; i++) { const k = g.index[i] * 3, p = C([0, 1, 2].map(c => g.position[k + c] - hold.p[c])), n = C([0, 1, 2].map(c => g.normal[k + c])); for (let c = 0; c < 3; c++) { sheath.pos.push(p[c] * D.scale); sheath.nor.push(n[c]); sheath.col.push(g.color[k + c]); } } }
    return {hold, blade, sheath, blunt: hold && hold.style !== BLADE};
  }
  // La hoja y su funda se mueven juntas.
  const pair = (W, f) => { const n = W.blade.pos.length, both = {v: W.blade.v, pos: W.blade.pos.concat(W.sheath?.pos || []), nor: W.blade.nor.concat(W.sheath?.nor || [])}; f(both); W.blade.pos = both.pos.slice(0, n); W.blade.nor = both.nor.slice(0, n); if (W.sheath) { W.sheath.pos = both.pos.slice(n); W.sheath.nor = both.nor.slice(n); } };

  /* pile: {where, parts, room}. room: metros libres a la izquierda y a la derecha; si no caben, las cosas se juntan. D: lo que entrega el taller con todo puesto. Alrededor de (0,0,0), con el frente a +z.
   * Devuelve {gear: malla con la textura del personaje, sheath: funda en colores planos o null}. */
  function lay(D, pile) {
    const spec = D.spec, plain = !spec.armor || spec.armor.chest === 'ninguno', soft = SOFT.test(spec.armor?.chest || 'ninguno'), where = pile.where, has = new Set(pile.parts.flatMap(p => OWN[p])), kinds = new Map(D.parts.map(p => [p.name, sort(p.name, plain)])), k = D.scale, seed = (D.parts.length * 7 + D.geometry.position.length) % 6;
    const J = {}; D.bones.forEach(b => { const q = b.parent < 0 ? null : J[D.bones[b.parent].name]; J[b.name] = b.at.map((v, c) => v + (q ? q[c] : 0)); }); const shoulder = J.UpperArmL.map(v => v * k), wide = abs(shoulder[0]) * 1.18, g = D.geometry, side = f => g.position[f * 12] + g.position[f * 12 + 6] > 0 ? 1 : -1;
    const take = (list, m = 0) => cut(D, (n, f) => list.includes(kinds.get(n)) && has.has(kinds.get(n)) && (!m || side(f) === m)), out = [], put = m => { if (m.v.length) out.push(m); return m; }, SIDES = [1, -1];
    // Los brazos caen: giran en el hombro lo que cada punto pesa en el brazo.
    const armBones = new Set(D.bones.map((b, i) => /^(UpperArm|Forearm|Hand|Finger)/.test(b.name) ? i : -1)), hang = (m, turn) => each(m, (p, n, i) => { const v = m.v[i]; let w = 0; for (let c = 0; c < 4; c++) if (armBones.has(g.bones[v * 4 + c])) w += g.weights[v * 4 + c] / 255; if (w < .01) return null; const s = p[0] > 0 ? 1 : -1, R = RZ(-s * turn * w), q = R([p[0] - s * abs(shoulder[0]), p[1] - shoulder[1], p[2]]); return [[q[0] + s * abs(shoulder[0]), q[1] + shoulder[1], q[2]], R(n)]; });
    const [left, right] = pile.room || [1, 1], tight = right < .56, near = (x, w) => x < 0 ? -max(0, min(-x, left - w)) : max(0, min(x, right - w)); if (where === 'espalda') { const m = cut(D, n => n === 'Escudo'); if (m.v.length) { const J = {}; D.bones.forEach(b => { const q = b.parent < 0 ? null : J[D.bones[b.parent].name]; J[b.name] = b.at.map((v, c) => v + (q ? q[c] : 0)); }); face(m, [0, 1, 2].map(c => box(m).mid[c] - (J.ForearmL[c] + J.HandL[c]) / 2 * k)); const b = box(m); move(m, ...b.mid.map(v => -v)); } return {gear: m, sheath: null}; } // solo el escudo, centrado y de frente
    if (where === 'vitrina') { const m = arms(D).blade; if (m.v.length) move(m, ...box(m).mid.map(v => -v)); return {gear: m, sheath: null}; } // solo el arma, parada y centrada: la misma que se lleva en la mano
    const armAxis = Math.atan2(abs(J.HandL[0] - J.UpperArmL[0]), J.UpperArmL[1] - J.HandL[1]), hood = HOOD.test(spec.armor?.helmet || ''), shut = where === 'baul', y0 = where === 'mesa' ? .77 : 0;

    if (where === 'soporte') { // como en el cuerpo, con los hombros en el travesaño
      const m = hang(take(['peto', 'placas', 'traje', 'casco', 'brazos', 'calzas', 'piernas', 'capa']), armAxis * .72); if (soft) each(m, p => [[p[0], p[1], p[2] * .8]]); const up = 1.19 - shoulder[1]; if (m.v.length) put(move(m, 0, max(up, .04 - box(m).lo[1]), 0)); SIDES.forEach(s => put(drop(take(['botas'], s), s * .1, 0, .3)));
    } else if (where === 'piso') {
      if (soft) put(drop(fling(join([take(['peto', 'placas', 'traje'])]), seed), 0, .004, 0)); else { put(drop(spin(take(['peto', 'placas']), RX(-1.32), RY(.45)), -.02, 0, -.08)); put(drop(fling(take(['traje']), seed + 2), .3, .004, .22)); }
      put(drop(fling(take(['calzas']), seed + 3), .32, .004, .3)); put(drop(fling(take(['capa']), seed + 4), -.12, .004, .34)); put(drop(hood ? spin(flat(take(['casco']), .35), RX(-PI / 2), RY(.5)) : spin(take(['casco']), RX(-.5), RZ(1.25), RY(.6)), -.4, 0, .16));
      SIDES.forEach(s => { put(drop(spin(take(['brazos'], s), RZ(s * (PI / 2 - armAxis)), RY(s * .9 + .4)), s * .36, 0, s > 0 ? -.32 : .4)); const boot = take(['piernas', 'botas'], s); put(drop(s > 0 ? spin(boot, RX(PI / 2), RY(1.1)) : boot, .1 + s * .2, 0, .5 + s * .05)); });
    } else if (!shut) { // a la mano, acomodado o sobre la mesa
      const robe = take(['traje']), cape = take(['capa']), hose = take(['calzas']); let top = y0;
      const stack = m => { if (!m.v.length) return; const b = box(put(drop(fold(flat(m, .24), wide), 0, top, 0))); top = b.hi[1] - .004; };
      if (soft) { stack(cape); stack(hose); stack(join([take(['peto', 'placas']), robe])); } else { const cloth = join([robe, cape]); if (cloth.v.length) { const b = box(put(drop(fold(flat(cloth, .24), wide), 0, y0, 0))); top = b.hi[1] - .02; } const chest = put(drop(take(['peto', 'placas']), 0, top, 0)); if (chest.v.length) top = box(chest).hi[1] - .05; }
      const cap = take(['casco']), alone = !take(['peto']).v.length; if (cap.v.length) put(drop(hood ? spin(flat(cap, .35), RX(-PI / 2)) : cap, 0, alone ? y0 : top, soft ? -.06 : 0)); // el casco, encima de todo
      SIDES.forEach(s => { put(drop(spin(take(['brazos'], s), RZ(s * (PI / 2 - armAxis)), RY(s * .12)), s * .17, y0, y0 ? .3 : .36)); put(drop(take(['piernas', 'botas'], s), y0 || tight ? s * .1 : .4 + s * .095, 0, y0 ? .52 : tight ? soft ? .34 : .46 : .1)); });
    } else SIDES.forEach(s => put(drop(take(['botas'], s), .62 + s * .09, 0, .18)));

    let sheath = null; if (has.has('arma')) {
      const W = arms(D), lean = !['piso', 'mesa', 'mano'].includes(where), at = {soporte: [.4, .02, 0], baul: [.62, .02, -.08], orden: [-.42, .02, -.1], mano: [-.44, .004, .1], piso: [-.5, .004, -.1], mesa: [0, .775, -.22]}[where] || [.5, 0, 0];
      if (W.blade.v.length) pair(W, m => { if (lean) spin(m, W.blunt ? p => p : RZ(PI), RY(PI / 2), RX(-.17)); else spin(m, RX(-PI / 2), where === 'mesa' ? RY(PI / 2) : RY(where === 'piso' ? .35 : .06)); const w = box(m); at[0] = near(at[0], (w.hi[0] - w.lo[0]) / 2 + .02); drop(m, ...at); });
      put(W.blade); sheath = W.sheath;
      const shield = take(['escudo']); if (shield.v.length) face(shield, [0, 1, 2].map(c => box(shield).mid[c] - (J.ForearmL[c] + J.HandL[c]) / 2 * k)); if (shield.v.length) put(drop(where === 'piso' ? spin(shield, RX(-PI / 2 + .12), RY(.6)) : spin(shield, RX(-.24)), ...(([x, y, z]) => [near(x, .19), y, z])({soporte: [-.36, 0, .16], baul: [-.62, 0, .05], orden: [.42, 0, -.18], mano: [.42, 0, -.18], piso: [.5, .004, -.05], mesa: [.5, 0, .42]}[where])));
    }
    // Lo tirado se junta hacia el lado donde sí cabe.
    const all = join(out); if (where === 'piso' && all.v.length) { const b = box(all), dx = b.hi[0] > right ? max(right - b.hi[0], min(0, -left - b.lo[0])) : b.lo[0] < -left ? min(-left - b.lo[0], max(0, right - b.hi[0])) : 0; if (dx) { move(all, dx, 0, 0); if (sheath) for (let i = 0; i < sheath.pos.length; i += 3) sheath.pos[i] += dx; } }
    return {gear: all, sheath};
  }

  // ---- a la escena. map: la textura del personaje, si ya está en la tarjeta; si no, se sube y se suelta con el montón.
  // thin: lo más delgado que puede ser la orilla de tinta. uv: si la textura viene recortada.
  function mesh(THREE, D, gear, map, {thin = .007, uv = null, col = null, ink = null} = {}) {
    const group = new THREE.Group(), g = D.geometry, junk = [], at = (a, n, norm) => new THREE.BufferAttribute(a, n, norm);
    const add = (geo, mat, cast) => { const o = new THREE.Mesh(geo, mat); o.castShadow = cast; group.add(o); junk.push(geo, mat); }, line = () => { const m = new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide, ...(thin < .007 && {polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 12})}); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position+normal*clamp(length((modelViewMatrix*vec4(position,1.)).xyz)*.0018,${thin.toFixed(4)},.05);`); }; m.customProgramCacheKey = () => 'orilla' + thin; return m; };
    if (gear.v.length) {
      const n = gear.v.length, pick = (src, size, Type) => { const a = new Type(n * size); for (let i = 0; i < n; i++) for (let c = 0; c < size; c++) a[i * size + c] = src[gear.v[i] * size + c]; return a; }, index = new (n > 65535 ? Uint32Array : Uint16Array)(n / 4 * 6); for (let i = 0; i < n / 4; i++) index.set([0, 1, 2, 0, 2, 3].map(j => i * 4 + j), i * 6);
      const skin = new THREE.BufferGeometry(), rim = new THREE.BufferGeometry(), pos = at(new Float32Array(gear.pos), 3), nor = at(new Float32Array(gear.nor), 3), ix = at(index, 1); for (const q of [skin, rim]) { q.setAttribute('position', pos); q.setAttribute('normal', nor); q.setIndex(ix); } skin.setAttribute('uv', uv ? at(uv, 2) : at(pick(g.uv, 2, Uint16Array), 2, true)); skin.setAttribute('color', at(col ? new Uint8Array(col) : pick(g.color, 4, Uint8Array), 4, true)); rim.setAttribute('color', at(ink ? new Uint8Array(ink) : pick(g.ink, 4, Uint8Array), 4, true));
      add(skin, new THREE.MeshBasicMaterial({map, vertexColors: true, side: THREE.DoubleSide}), true); add(rim, line(), false);
    }
    return {group, junk, add, line, at};
  }
  function build(THREE, D, pile, map = null) {
    const {gear, sheath} = lay(D, pile), own = map ? null : new THREE.Texture(D.image || D.canvas); if (own) { map = own; map.flipY = false; map.encoding = THREE.sRGBEncoding; map.anisotropy = 2; map.needsUpdate = true; }
    const {group, junk, add, line, at} = mesh(THREE, D, gear, map); if (own) junk.push(own);
    if (sheath) for (const ink of [0, 1]) { const q = new THREE.BufferGeometry(); q.setAttribute('position', at(new Float32Array(sheath.pos), 3)); q.setAttribute('normal', at(new Float32Array(sheath.nor), 3)); q.setAttribute('color', at(new Float32Array(ink ? sheath.col.length : sheath.col).map(v => ink ? .004 : v), 3)); add(q, ink ? line() : new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide}), !ink); }
    return {group, dispose() { group.parent?.remove(group); for (const j of junk) j.dispose(); }};
  }
  return {sort, lay, build, mesh, box, OWN, tools: {cut, each, box, spin, move, drop, join, flat, RX, RY, RZ}};
});
