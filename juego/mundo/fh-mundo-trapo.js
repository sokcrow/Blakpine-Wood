/* Lumen · mundo sin cuadrícula — muñeco de trapo para quien cae inconsciente o muere: puntos en las articulaciones, huesos que no se estiran y el suelo.
 * Solo la física, en metros del mundo; fh-mundo-cuerpo la convierte en giros de los huesos. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoTrapo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {hypot, min} = Math, STEP = 1 / 60;
  const BONES = [['cadera', 'pecho'], ['pecho', 'cabeza'], ['pecho', 'hL'], ['pecho', 'hR'], ['hL', 'cL'], ['cL', 'mL'], ['hR', 'cR'], ['cR', 'mR'], ['cadera', 'iL'], ['cadera', 'iR'], ['iL', 'rL'], ['rL', 'pL'], ['iR', 'rR'], ['rR', 'pR'],
    // el tronco no se dobla de lado
    ['hL', 'hR'], ['hL', 'cadera'], ['hR', 'cadera'], ['iL', 'iR'], ['iL', 'pecho'], ['iR', 'pecho']];
  // Lo que no puede cerrarse del todo: qué parte de la distancia de pie queda como mínimo.
  const APART = [['cadera', 'cabeza', .82], ['hL', 'mL', .45], ['hR', 'mR', .45], ['iL', 'pL', .45], ['iR', 'pR', .45], ['rL', 'rR', .6], ['pL', 'pR', .6], ['cabeza', 'rL', .5], ['cabeza', 'rR', .5]];
  /* points: {nombre: [x, y, z]}. floor(x, z, y): altura del piso ahí. ray(origen, dirección, largo): lo primero sólido que se cruza, o null. from: hacia dónde lo empujó el golpe. size: estatura. */
  function create(points, floor, {from = null, size = 1.75, ray = null} = {}) {
    const P = {}; for (const k in points) P[k] = {p: [...points[k]], q: [...points[k]], r: size * (k === 'cabeza' ? .075 : k === 'pecho' || k === 'cadera' ? .065 : .035)};
    const dist = (a, b) => hypot(P[a].p[0] - P[b].p[0], P[a].p[1] - P[b].p[1], P[a].p[2] - P[b].p[2]), bones = BONES.map(([a, b]) => [a, b, dist(a, b)]), apart = APART.map(([a, b, k]) => [a, b, dist(a, b) * k]);
    const push = from && hypot(from[0], from[2]) > .01 ? [from[0] / hypot(from[0], from[2]), from[2] / hypot(from[0], from[2])] : [0, -1];
    // El golpe empuja arriba; las rodillas se vencen hacia el otro lado.
    const kick = (k, v) => { if (P[k]) { P[k].q[0] -= push[0] * v * STEP; P[k].q[2] -= push[1] * v * STEP; } }; kick('cabeza', 2.4); kick('pecho', 1.7); kick('hL', 1.4); kick('hR', 1.2); kick('rL', -.9); kick('rR', -.6);
    const me = {points: P, t: 0, still: 0, asleep: false};
    /* Contra paredes, muebles y troncos: ningún punto cruza algo sólido entre un paso y otro, ni un hueso queda atravesado. */
    function stop(a, to, r) { if (!ray) return null; const d = [to[0] - a[0], to[1] - a[1], to[2] - a[2]], l = hypot(...d); if (l < 1e-4) return null; const u = [d[0] / l, d[1] / l, d[2] / l], h = ray(a, u, l + r); if (!h) return null; const k = Math.max(0, hypot(h[0] - a[0], h[1] - a[1], h[2] - a[2]) - r); return k >= l ? null : [a[0] + u[0] * k, a[1] + u[1] * k, a[2] + u[2] * k]; }
    function walls() {
      for (const k in P) { const o = P[k], s = stop(o.ok, o.p, o.r); if (s) { o.p = s; o.q = [...s]; } }
      for (const [a, b] of BONES.slice(0, 14)) { const A = P[a], B = P[b], s = stop(A.p, B.p, B.r); if (s) { B.p = s; B.q = [...s]; } }
      for (const k in P) P[k].ok = [...P[k].p];
    }
    /* Rodillas hacia adelante y codos hacia atrás: nada se dobla al revés. */
    function joints() {
      const v = (a, b) => [P[b].p[0] - P[a].p[0], P[b].p[1] - P[a].p[1], P[b].p[2] - P[a].p[2]], s = v('iR', 'iL'), up = v('cadera', 'pecho'), f = [s[1] * up[2] - s[2] * up[1], s[2] * up[0] - s[0] * up[2], s[0] * up[1] - s[1] * up[0]], l = hypot(...f) || 1;
      for (const [root, mid, end, sign] of [['iL', 'rL', 'pL', 1], ['iR', 'rR', 'pR', 1], ['hL', 'cL', 'mL', -1], ['hR', 'cR', 'mR', -1]]) { const a = P[root].p, m = P[mid].p, b = P[end].p; let k = 0; for (let i = 0; i < 3; i++) k += (m[i] - (a[i] + b[i]) / 2) * f[i] / l * sign; if (k < 0) for (let i = 0; i < 3; i++) { const d = f[i] / l * sign * k * .5; m[i] -= d; a[i] += d / 2; b[i] += d / 2; } }
    }
    for (const k in P) P[k].ok = [...P[k].p];
    function tie(a, b, want, only) { const A = P[a], B = P[b], d = [B.p[0] - A.p[0], B.p[1] - A.p[1], B.p[2] - A.p[2]], l = hypot(...d) || 1e-6; if (only && l >= want) return; const k = (l - want) / l / 2; for (let i = 0; i < 3; i++) { A.p[i] += d[i] * k; B.p[i] -= d[i] * k; } }
    function tick() {
      let moved = 0;
      for (const k in P) { const o = P[k]; for (let i = 0; i < 3; i++) { const v = (o.p[i] - o.q[i]) * .985; o.q[i] = o.p[i]; o.p[i] += v - (i === 1 ? 9.8 * STEP * STEP : 0); moved = Math.max(moved, Math.abs(v)); } }
      for (let n = 0; n < 8; n++) {
        for (const [a, b, l] of bones) tie(a, b, l); for (const [a, b, l] of apart) tie(a, b, l, true); joints(); if (held) held.names.forEach((k, i) => { P[k].p = [...held.at[i]]; });
        for (const k in P) { const o = P[k], y = floor(o.p[0], o.p[2], o.p[1] + .5) + o.r; if (o.p[1] < y) { o.p[1] = y; o.q[0] += (o.p[0] - o.q[0]) * .18; o.q[2] += (o.p[2] - o.q[2]) * .18; } }
      }
      if (held) held.names.forEach((k, i) => { P[k].p = [...held.at[i]]; P[k].q = [...held.at[i]]; });
      walls();
      me.still = moved < .0016 ? me.still + STEP : 0;
    }
    let rest = 0, held = null;
    // Quien lo arrastra le tira de las manos.
    me.pin = (names, at) => { held = names && at ? {names, at: Array.isArray(at[0]) ? at : names.map(() => at)} : null; if (held) { me.asleep = false; me.t = 0; me.still = 0; } };
    me.step = dt => { if (me.asleep) return; rest += min(dt, .1); while (rest >= STEP) { rest -= STEP; me.t += STEP; tick(); } me.asleep = me.t > 5 || me.t > 1 && me.still > .4; };
    return me;
  }
  return {create, BONES};
});
