/* Lumen · mundo sin cuadrícula — el bulto del cuerpo: cuánto sobresale cada parte, con su ropa puesta.
 * Se mide sobre la malla de verdad, hueso por hueso, como una tabla de radios (altura × ángulo). Sirve para que ni el arma, ni la funda,
 * ni los brazos se metan en el cuerpo: depth(p) dice qué tan adentro está un punto y hacia dónde queda la salida. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(typeof module === 'object' && module.exports ? require('./fh-mundo-cuerpo.js') : root.FHMundoCuerpo));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoBulto = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';
  const {min, max, abs, hypot, atan2, floor, cos, sin, PI} = Math, NA = 16, NH = 10;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, inv = q => [-q[0], -q[1], -q[2], q[3]];
  // Hueso y hacia dónde corre. La falda y la capa cuelgan de la cadera y del pecho: cuentan como parte de ellos.
  const PARTS = {Hips: 'Spine', Spine: 'Chest', Chest: 'Neck', Neck: 'Head', Head: null, ThighL: 'ShinL', ThighR: 'ShinR', ShinL: 'FootL', ShinR: 'FootR', UpperArmL: 'ForearmL', UpperArmR: 'ForearmR', ForearmL: 'HandL', ForearmR: 'HandR'};

  function measure(data) {
    const g = data.geometry, B = data.bones, id = Object.fromEntries(B.map((b, i) => [b.name, i])), J = []; B.forEach((b, i) => { J[i] = b.parent < 0 ? [...b.at] : [0, 1, 2].map(k => J[b.parent][k] + b.at[k]); });
    const n = g.position.length / 3, by = {}; for (let v = 0; v < n; v++) { let m = 0; for (let k = 1; k < 4; k++) if (g.weights[v * 4 + k] > g.weights[v * 4 + m]) m = k; let name = B[g.bones[v * 4 + m]].name; if (/^Shoulder/.test(name)) name = 'Chest'; if (/^Skirt/.test(name)) name = 'Falda'; if (/^Cape/.test(name)) name = 'Capa'; (by[name] ||= []).push([g.position[v * 3], g.position[v * 3 + 1], g.position[v * 3 + 2]]); }
    const parts = [], add = (name, bone, list, axis, soft) => { if (!list || list.length < 8) return; const o = J[id[bone]], e = nrm(cross(axis, abs(axis[2]) > .9 ? [1, 0, 0] : [0, 0, 1])), f = cross(axis, e), L = list.map(p => { const v = sub(p, o); return [dot(v, axis), atan2(dot(v, f), dot(v, e)), hypot(dot(v, e), dot(v, f))]; }), h0 = min(...L.map(p => p[0])), h1 = max(...L.map(p => p[0])), step = (h1 - h0) / NH || 1, r = new Float32Array((NH + 1) * NA);
      for (const [h, a, q] of L) { const i = Math.round((h - h0) / step), j = (Math.round(a / (2 * PI) * NA) + NA) % NA, k = i * NA + j; r[k] = max(r[k], q); }
      // Donde no cayó ningún vértice, lo que digan los vecinos.
      for (let t = 0; t < 8; t++) { const was = r.slice(); for (let i = 0; i <= NH; i++) for (let j = 0; j < NA; j++) if (!was[i * NA + j]) { const v = [was[i * NA + (j + 1) % NA], was[i * NA + (j + NA - 1) % NA], i && was[(i - 1) * NA + j], i < NH && was[(i + 1) * NA + j]].filter(Boolean); if (v.length) r[i * NA + j] = v.reduce((x, y) => x + y) / v.length; } }
      parts.push({name, bone, axis, e, f, h0, step, r, soft: !!soft, big: max(...r)}); };
    for (const name in PARTS) { const to = PARTS[name]; add(name, name, by[name], to ? nrm(sub(J[id[to]], J[id[name]])) : [0, 1, 0]); }
    add('Falda', 'Hips', by.Falda, [0, 1, 0], true);
    return {parts, scale: data.scale, tall: data.height / data.scale};
  }
  // where(hueso) → {p, q}: dónde está ahora. Devuelve lo más hondo: {d, n (hacia afuera), part} o null.
  function depth(vol, p, where, skip, gap = 0) {
    let best = null; for (const s of vol.parts) { if (skip && skip(s.name)) continue; const w = where(s.bone); if (!w) continue; const v = C.rot(inv(w.q), sub(p, w.p)), h = (dot(v, s.axis) - s.h0) / s.step; if (h < 0 || h > NH) continue; const x = dot(v, s.e), y = dot(v, s.f), l = hypot(x, y); if (l > s.big + gap) continue;
      const a = (atan2(y, x) / (2 * PI) * NA + NA) % NA, i = min(NH - 1, floor(h)), j = floor(a) % NA, k = (j + 1) % NA, u = h - i, t = a - floor(a), R = (s.r[i * NA + j] * (1 - t) + s.r[i * NA + k] * t) * (1 - u) + (s.r[(i + 1) * NA + j] * (1 - t) + s.r[(i + 1) * NA + k] * t) * u, d = R + gap - l;
      if (d > 0 && (!best || d > best.d)) { const n = l > 1e-5 ? [0, 1, 2].map(m => (s.e[m] * x + s.f[m] * y) / l) : s.e; best = {d, n: C.rot(w.q, n), part: s.name}; } }
    return best;
  }
  return {measure, depth};
});
