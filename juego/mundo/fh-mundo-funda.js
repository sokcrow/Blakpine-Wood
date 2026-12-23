/* Lumen · mundo sin cuadrícula — dónde se lleva el arma guardada, y la funda que la recibe.
 * La funda se mide sobre la hoja de verdad: cada espada trae la suya, a su medida. Las hojas van a la cintura, que es de donde el brazo alcanza a sacarlas;
 * si aun así la hoja es más larga que el tirón del brazo, la boca de la funda va abierta por el canto, y por ahí sale el último tramo.
 * Hachas y mazas cuelgan de una anilla del cinto; astas, arcos y armas de dos manos sin filo recto, de una correa a la espalda. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(typeof module === 'object' && module.exports ? require('./fh-mundo-cuerpo.js') : root.FHMundoCuerpo));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoFunda = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';
  const {sin, cos, hypot, atan2, abs, min, max, PI} = Math, add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const BLADES = /^(espada|espada_corta|espadon|estoque|cimitarra|daga|cuchillo|katana)$/, HOOKS = /^(garrote|maza|martillo|martillo_ligero|hacha|hacha_mano|lucero|mangual|pico_guerra|latigo|honda|dardo|ballesta_mano|hoz|red)$/, FOCUS = /^(baston|baculo)$/, STRUNG = /^(arco|arco_corto|ballesta_\w+)$/;
  const rgb = c => [1, 3, 5].map(i => Math.pow((parseInt(String(c).slice(i, i + 2), 16) || 0) / 255, 2.2));

  /* data: lo que entrega el taller. Devuelve dónde y cómo descansa el arma, en medidas del propio cuerpo; null si no lleva. */
  function fit(data) {
    const type = data.spec?.weapon?.type; if (!type || type === 'ninguna') return null; const g = data.geometry, B = data.bones, id = Object.fromEntries(B.map((b, i) => [b.name, i])), J = []; B.forEach((b, i) => { J[i] = b.parent < 0 ? [...b.at] : add(J[b.parent], b.at); });
    const n = g.position.length / 3, main = new Uint8Array(n); for (let v = 0; v < n; v++) { let m = 0; for (let k = 1; k < 4; k++) if (g.weights[v * 4 + k] > g.weights[v * 4 + m]) m = k; main[v] = g.bones[v * 4 + m]; }
    const at = v => [g.position[v * 3], g.position[v * 3 + 1], g.position[v * 3 + 2]], pick = names => { const s = new Set(names.map(k => id[k])), out = []; for (let v = 0; v < n; v++) if (s.has(main[v])) out.push(at(v)); return out; };
    const left = pick(['WeaponL']), side = left.length ? 'L' : 'R', m = side === 'L' ? 1 : -1, o = J[id['Weapon' + side]], P = (left.length ? left : pick(['WeaponR'])).map(p => sub(p, o)); if (!P.length) return null;
    // En la mano izquierda el arma viene en espejo: su canto mira a −x.
    const up = max(...P.map(p => p[1])), down = -min(...P.map(p => p[1])), tall = data.height / data.scale, u = v => v / data.scale;
    const trunk = pick(B.map(b => b.name).filter(k => /^(Hips|Spine|Thigh|Skirt)/.test(k))), torso = pick(B.map(b => b.name).filter(k => /^(Hips|Spine|Chest|Shoulder|Cape)/.test(k)));
    // Cuánto sobresale el cuerpo en una dirección, a cierta altura.
    const girth = (dir, y, list = trunk) => { let r = 0; for (const p of list) if (abs(p[1] - y) < u(.06)) { const l = p[0] * dir[0] + p[2] * dir[2], off = abs(p[0] * dir[2] - p[2] * dir[0]); if (off < u(.06)) r = max(r, l); } return r || tall * .1; };
    const H = J[id.Hips], C0 = J[id.Chest], make = (style, bone, T, dir, edge, y, more) => { const d = nrm(dir), q = C.frame([0, 1, 0], [1, 0, 0], d, edge), base = bone === 'Hips' ? H : C0; return {type, style, side, bone, m, d, q, y, up, down, tall, scale: data.scale, p: sub(sub(T, mul(d, y)), base), focus: FOCUS.test(type), strung: STRUNG.test(type), chain: /mangual/.test(type) ? 1 : /latigo/.test(type) ? 2 : 0, two: down > tall * .2 || STRUNG.test(type) || up > tall * .62, trunk, torso, base, colors: data.spec.weapon, ...more}; };
    if (BLADES.test(type)) {
      const span = (a, b) => { const q = P.filter(p => p[1] >= a && p[1] <= b); return q.length ? [min(...q.map(p => p[0])), max(...q.map(p => p[0]))] : [0, 0]; }, mid = span(up * .4, up * .75), wide = mid[1] - mid[0], guard = max(u(.02), ...P.filter(p => p[1] < up * .34 && (abs(p[0]) > wide * .5 + u(.012) || abs(p[2]) > u(.018))).map(p => p[1])) + u(.006);
      const ys = [...new Set(P.filter(p => p[1] > guard).map(p => Math.round(p[1] / u(.02))))].sort((a, b) => a - b), rows = ys.map(k => { const q = P.filter(p => p[1] > guard && Math.round(p[1] / u(.02)) === k); return [k * u(.02), min(...q.map(p => p[0])), max(...q.map(p => p[0])), max(...q.map(p => abs(p[2])))]; });
      if (!rows.length || rows[0][0] > guard + u(.03)) rows.unshift([guard, ...(rows[0] ? rows[0].slice(1) : [-wide / 2, wide / 2, u(.006)])]); rows[0][0] = guard; const long = up - guard;
      if (long * data.scale < .36 * data.height / 1.7) { const h = H[1] + tall * .015, dir = nrm([m, 0, .1]), r = girth(dir, h) + u(.022); return make('vaina', 'Hips', [dir[0] * r, h, dir[2] * r], [m * .10, -1, -.22], [0, -.22, 1], guard, {rows, long, slit: 0, cross: false, hold: 0, time: .6}); }
      // Al lado contrario de la mano. Cuanto más larga la hoja, más tendida, para que la punta no toque el suelo.
      const h = H[1] - tall * .02, dir = nrm([-m, 0, .30]), r = girth(dir, h) + u(.026), drop = min(.82, (h - tall * .11) / long * .86), back = Math.sqrt(1 - drop * drop), d = nrm([-m * .16, -drop, -back]), edge = nrm(cross(d, [m, 0, 0])).map(v => v), upward = edge[1] < 0 ? mul(edge, -1) : edge;
      const hold = guard > u(.25) ? guard - u(.11) : 0, slit = min(long * .48, max(0, long - tall * .33)); // un espadón se toma por el recazo, delante de la cruz
      return make('vaina', 'Hips', [dir[0] * r, h, dir[2] * r], d, upward, guard, {rows, long, slit, cross: true, hold, time: long > tall * .55 ? 1.1 : .85});
    }
    if (HOOKS.test(type) && up < tall * .5) { const y = up * .66, h = H[1] + tall * .03, dir = nrm([m, 0, -.12]), deep = max(...P.map(p => abs(p[2]))), r = girth(dir, h) + min(deep, u(.07)) + u(.015); return make('anilla', 'Hips', [dir[0] * r, h, dir[2] * r], [m * .10, 1, -.05], [0, .05, 1], y, {hold: y - u(.07), time: .7}); }
    // A la espalda, en diagonal: el extremo que se toma queda sobre el hombro de la mano que la usa.
    const tip = /hacha|mazo|clava|ballesta/.test(type) ? -1 : 1, lean = nrm([m * .46, 1, 0]), room = (C0[1] + tall * .035 - tall * .06) / lean[1], half = (up - down) / 2, mid = tip > 0 ? min(half, room - down) : max(half, up - room), // si es más larga que su dueño, sube para no arrastrar
      z = -girth([0, 0, -1], C0[1] + tall * .04, torso), deep = min(u(.09), max(...P.map(p => abs(p[2])))), T = [m * tall * .015, C0[1] + tall * .035, z - deep - u(.02)], hold = max(-down + u(.07), min(up - u(.12), mid + tip * tall * .235));
    return make('correa', 'Chest', T, mul(lean, tip), [tip * m > 0 ? -1 : 1, 0, 0].map((v, i) => i ? 0 : v), mid, {hold, time: .95});
  }

  // ---- la malla: cuero, boca y puntera de metal, cinto o correa. Rígida, cuelga de su hueso.
  function build(S) {
    const pos = [], col = [], idx = [], out = [], leather = rgb(S.colors.color2 || '#5a3d2c').map(v => v * .72 + .012), steel = rgb(S.colors.color || '#b4bac2').map(v => v * .82), u = v => v / S.scale;
    const shade = (c, nn) => { const k = .5 + .5 * max(0, dot(nn, nrm([.35, .8, .5]))) + .12 * max(0, nn[2]); return c.map(v => v * k); };
    const quad = (a, b, c, d, tone) => { const nn = nrm(cross(sub(b, a), sub(d, a))), i = pos.length / 3, t = shade(tone, nn); for (const p of [a, b, c, d]) { pos.push(...p); col.push(...t); out.push(...nn); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    const sheath = {start: 0, end: 0};
    if (S.style === 'vaina') {
      const Q = p => add(S.p, C.rot(S.q, p)), last = S.rows[S.rows.length - 1], rows = [...S.rows, [last[0] + u(.02), (last[1] + last[2]) / 2 - u(.006), (last[1] + last[2]) / 2 + u(.006), u(.003)]].sort((a, b) => a[0] - b[0]), y0 = rows[0][0], y1 = rows[rows.length - 1][0], cut = [y0 + u(.035), y0 + S.slit, y1 - u(.07)];
      const mixRow = y => { let i = 0; while (i < rows.length - 2 && rows[i + 1][0] < y) i++; const a = rows[i], b = rows[i + 1], k = (y - a[0]) / (b[0] - a[0] || 1); return a.map((v, j) => j ? v + (b[j] - v) * k : y); }; const all = [...rows, ...cut.filter(y => y > y0 && y < y1).map(mixRow)].sort((a, b) => a[0] - b[0]);
      const ring = r => { const f = u(.007) * (r[0] < cut[0] + 1e-6 ? 1.45 : 1), a = r[1] - f, b = r[2] + f, z = max(u(.008), r[3] + u(.005)) * (r[0] < cut[0] + 1e-6 ? 1.2 : 1), w = (b - a) * .24; return [[b, z * .35], [b - w, z], [a + w, z], [a, z * .35], [a, -z * .35], [a + w, -z], [b - w, -z], [b, -z * .35]].map(([x, q]) => Q([x, r[0], q])); };
      for (let i = 0; i < all.length - 1; i++) { if (all[i + 1][0] - all[i][0] < 1e-7) continue; const a = ring(all[i]), b = ring(all[i + 1]), my = (all[i][0] + all[i + 1][0]) / 2, tone = my < cut[0] || my > cut[2] ? steel : leather, open = S.slit > 0 && my < cut[1]; for (let k = 0; k < 8; k++) { if (open && (k === 7 || k === 0 || k === 6)) continue; const j = (k + 1) % 8; quad(a[k], b[k], b[j], a[j], tone); } }
      const end = ring(all[all.length - 1]); quad(end[0], end[2], end[4], end[6], steel);
    }
    sheath.end = idx.length; const base = S.base;
    // Una cinta que rodea el cuerpo por donde el cuerpo está: sirve de cinto y de bandolera.
    const band = (center, normal, list, wide, lift) => { const N = nrm(normal), e = nrm(cross(N, abs(N[2]) > .9 ? [0, 1, 0] : [0, 0, 1])), f = cross(N, e), n = 28, r = new Array(n).fill(0); for (const p of list) { const v = sub(p, center); if (abs(dot(v, N)) > wide * 1.6) continue; const a = atan2(dot(v, f), dot(v, e)), i = ((Math.round(a / (2 * PI) * n) % n) + n) % n; r[i] = max(r[i], hypot(dot(v, e), dot(v, f))); } for (let t = 0; t < 6; t++) for (let i = 0; i < n; i++) if (!r[i]) { const a = r[(i + 1) % n], b = r[(i + n - 1) % n]; if (a && b) r[i] = (a + b) / 2; else if (t > 2) r[i] = a || b; } const R = r.map((v, i) => max(v, (r[(i + 1) % n] + r[(i + n - 1) % n]) / 2) + lift), at = (i, k, more = 0) => { const a = i / n * 2 * PI, w = R[(i + n) % n] + more; return sub(add(add(center, mul(e, cos(a) * w)), add(mul(f, sin(a) * w), mul(N, k * wide / 2))), base); }; for (let i = 0; i < n; i++) { const j = i + 1; quad(at(i, -1), at(j, -1), at(j, 1), at(i, 1), leather); quad(at(i, 1), at(j, 1), at(j, 1, -lift * 1.5), at(i, 1, -lift * 1.5), leather); quad(at(j, -1), at(i, -1), at(i, -1, -lift * 1.5), at(j, -1, -lift * 1.5), leather); } };
    if (S.bone === 'Hips') { const T = add(add(S.base, S.p), mul(S.d, S.y)); band([0, S.base[1] + S.tall * .035, 0], [S.cross ? S.m * .10 : 0, 1, 0], S.trunk, u(.034), u(.007)); const a = sub(T, base), r = S.style === 'anilla' ? u(.032) : 0; if (r) { const k = 10, e = nrm(cross(S.d, [0, 0, 1])), f = cross(S.d, e), pt = (i, h, w) => add(add(a, mul(S.d, h * u(.012))), add(mul(e, cos(i / k * 2 * PI) * w), mul(f, sin(i / k * 2 * PI) * w))); for (let i = 0; i < k; i++) { quad(pt(i, -1, r), pt(i + 1, -1, r), pt(i + 1, 1, r), pt(i, 1, r), steel); quad(pt(i, 1, r), pt(i + 1, 1, r), pt(i + 1, 1, r * .74), pt(i, 1, r * .74), steel); } } }
    else {
      const c = [0, S.base[1] + S.tall * .01, 0]; band(c, [S.m * .62, -1, 0].map(v => -v), S.torso, u(.04), u(.007));
      if (/^arco/.test(S.type)) { const T = sub(add(add(S.base, S.p), mul(S.d, S.y)), base), d = nrm([-S.m * .38, 1, 0]), e = nrm(cross(d, [0, 0, 1])), f = cross(d, e), o = add(T, [S.m * u(.05), -u(.16), -u(.055)]), k = 8, L = S.tall * .27, pt = (i, h, w) => add(add(o, mul(d, h)), add(mul(e, cos(i / k * 2 * PI) * w), mul(f, sin(i / k * 2 * PI) * w))); for (let i = 0; i < k; i++) { quad(pt(i, 0, u(.036)), pt(i + 1, 0, u(.036)), pt(i + 1, L, u(.05)), pt(i, L, u(.05)), leather); quad(pt(i, L * .94, u(.053)), pt(i + 1, L * .94, u(.053)), pt(i + 1, L, u(.053)), pt(i, L, u(.053)), steel); } for (let a = 0; a < 6; a++) { const w = u(.026), b = add(o, add(mul(e, cos(a * 1.05) * w), mul(f, sin(a * 1.05) * w))), s = u(.005), tone = rgb('#c9b48a'), feather = rgb(S.colors.wrap || '#8c2f33'); for (const v of [e, f]) { quad(add(b, mul(v, -s)), add(b, mul(v, s)), add(add(b, mul(v, s)), mul(d, L * 1.3)), add(add(b, mul(v, -s)), mul(d, L * 1.3)), tone); quad(add(add(b, mul(v, -s * 3)), mul(d, L * 1.12)), add(add(b, mul(v, s * 3)), mul(d, L * 1.12)), add(add(b, mul(v, s * 3)), mul(d, L * 1.3)), add(add(b, mul(v, -s * 3)), mul(d, L * 1.3)), feather); } } }
    }
    return {position: new Float32Array(pos), color: new Float32Array(col), normal: new Float32Array(out), index: new Uint16Array(idx), split: sheath.end};
  }
  // Se cuelga del cuerpo ya armado. slide(k, giro): cuánto la jala y la ladea la otra mano al sacar la hoja.
  function wear(THREE, body, S) {
    if (!S) return null; const g = build(S), bone = body.bones[body.rig.slot[S.bone]], at = (a, n) => new THREE.BufferAttribute(a, n), node = new THREE.Group(), slider = new THREE.Group(), mats = [], geos = []; node.add(slider);
    const part = (from, to, parent) => { if (to <= from) return; for (const ink of [0, 1]) { const q = new THREE.BufferGeometry(), p = ink ? g.position.map((v, i) => v + g.normal[i] * .0042 / S.scale) : g.position; q.setAttribute('position', at(p, 3)); q.setAttribute('normal', at(g.normal, 3)); q.setAttribute('color', at(ink ? new Float32Array(g.color.length).fill(.004) : g.color, 3)); q.setIndex(at(g.index.slice(from, to), 1)); const m = new THREE.MeshBasicMaterial({vertexColors: true, side: ink ? THREE.BackSide : THREE.DoubleSide}), o = new THREE.Mesh(q, m); o.frustumCulled = false; parent.add(o); mats.push(m); geos.push(q); } };
    part(0, g.split, slider); part(g.split, g.index.length, node); bone.add(node);
    return {node, slide(k, turn) { const T = add(S.p, mul(S.d, S.y)), q = turn || [0, 0, 0, 1], o = add(sub(T, C.rot(q, T)), mul(C.rot(q, S.d), k)); slider.quaternion.set(...q); slider.position.set(...o); }, tint(r, a, b) { mats.forEach((m, i) => i % 2 || m.color.setRGB(r, a, b)); }, dispose() { bone.remove(node); for (const q of geos) q.dispose(); for (const m of mats) m.dispose(); }};
  }
  return {fit, build, wear};
});
