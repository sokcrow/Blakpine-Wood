/* Lumen · mundo sin cuadrícula — por dónde cabe un cuerpo y desde dónde se puede asomar.
 * Solo mira y mide; quien camina (fh-mundo-paso) decide. Metros. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoSitio = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {hypot, min, max, abs, sin, cos, atan2} = Math, solid = s => !s.ghost;

  /* Lo que ocupa alguien: wide, de frente (hombro a hombro); deep, de lado (pecho y espalda, o la cabeza si es más ancha);
   * pack, lo que agrega un arma larga colgada a la espalda. Sin medidas, las de un cuerpo común de esa altura. */
  const girth = ({height = 1.75, wide = height * .27, deep = height * .15, pack = height * .07} = {}) => ({wide: wide + .04, deep: deep + .04, pack, flat: max(deep, height * .17) + .10});

  // ¿Un círculo de radio r toca algo entre esas alturas?
  function blocked(space, x, z, r, y0, y1, want = solid) {
    let hit = null; space.near(x, z, r, s => { if (hit || !want(s) || s.lo[1] >= y1 || s.hi[1] <= y0) return; for (const y of [y0, (y0 + y1) / 2, y1]) { if (y <= s.lo[1] || y >= s.hi[1]) continue; let out = false; for (const q of s.planes) if (q[3] + r * hypot(q[0], q[2]) - (q[0] * x + q[1] * y + q[2] * z) <= 0) { out = true; break; } if (!out) { hit = s; return; } } }); return hit;
  }

  /* Un paso entre dos paredes, delante o donde se está parado. Devuelve su ancho de verdad (a escuadra, aunque se llegue en diagonal),
   * hacia dónde corre y cuánto hay que correrse de lado para quedar al centro. */
  function slot(space, p, dx, dz, {height = 1.75, wide = .5, ahead = [0, .32, .55, .8]} = {}) {
    let best = null; const lat = [dz, -dx], y0 = p[1] + height * .3, y1 = p[1] + height * .85;
    for (const k of ahead) {
      const cx = p[0] + dx * k, cz = p[2] + dz * k, open = m => !blocked(space, cx + lat[0] * m, cz + lat[1] * m, .02, y0, y1); let at = null;
      for (let i = 0; i <= 12 && at === null; i++) for (const m of i ? [i * .04, -i * .04] : [0]) if (open(m)) { at = m; break; } if (at === null) continue;
      const o = [cx + lat[0] * at, 0, cz + lat[1] * at], side = m => { let near = null; for (const h of [.45, .62, .8]) { const v = space.ray([o[0], p[1] + height * h, o[2]], [lat[0] * m, 0, lat[1] * m], 1.1); if (!v) return null; if (!near || v.t < near.t) near = v; } return near; }, a = side(1), b = a && side(-1);
      if (!a || !b || a.s.door || b.s.door || abs(a.n[1]) > .4 || abs(b.n[1]) > .4) continue; const l = hypot(a.n[0], a.n[2]), n = [a.n[0] / l, a.n[2] / l], face = abs(n[0] * lat[0] + n[1] * lat[1]); if (n[0] * b.n[0] + n[1] * b.n[2] > -.8 || face < .6) continue;
      const w = (a.t + b.t) * face; if (w >= wide || best && best.width <= w) continue; let axis = [-n[1], n[0]]; if (axis[0] * dx + axis[1] * dz < 0) axis = [-axis[0], -axis[1]];
      const m = (a.t - b.t) / 2, mid = [o[0] + lat[0] * m, o[2] + lat[1] * m], off = (mid[0] - p[0]) * n[0] + (mid[1] - p[2]) * n[1]; best = {width: w, axis, n, off, ahead: k, mid, here: k === 0};
    } return best;
  }

  // Un hueco a ras del suelo: donde de pie se topa y acostado se pasa. Devuelve cuánto hay libre de alto.
  function crawl(space, p, dx, dz, {height = 1.75, flat = .42} = {}) {
    let low = null; for (const k of [.3, .5, .7, .95]) { const x = p[0] + dx * k, z = p[2] + dz * k, f = space.floorAt(x, z, p[1] + .28); if (abs(f.y - p[1]) > .3) return null; const r = space.roomAbove(x, f.y + .04, z) + .04; if (r < flat) return null; if (r < height * .5) low = min(low ?? 9, r); else if (low) break; if (blocked(space, x, z, .16, f.y + .24, f.y + flat - .05)) return null; } return low === null ? null : {room: low};
  }

  /* Desde dónde se asoma: algo tapa la vista hacia allá, y corriendo la cabeza un poco (a un lado o hacia arriba) ya se ve.
   * El cuerpo no sale; solo la cabeza y un hombro. */
  function nook(space, p, yaw, {height = 1.75, eye = height * .93, top = height * .93, turns = [0, .45, -.45, .9, -.9, 1.35, -1.35]} = {}) {
    for (const t of turns) {
      const d = [sin(yaw + t), 0, cos(yaw + t)], e = [p[0], p[1] + eye, p[2]], wall = space.ray(e, d, 1.05, {want: solid}); if (!wall || abs(wall.n[1]) > .5 || wall.s.door?.spin) continue;
      const lat = [d[2], 0, -d[0]], clear = (o, far) => !space.ray(o, d, far, {want: solid}); let best = null;
      for (let u = .06; eye + u <= top + .01; u += .06) { const o = [e[0], e[1] + u, e[2]]; if (clear(o, 4) && clear([o[0], o[1] - .05, o[2]], 1.6)) { best = {cost: u * .8, off: [0, u, 0], kind: 'arriba', side: 0}; break; } }
      for (const m of [1, -1]) for (let s = .14; s <= .64; s += .05) { if (best && s >= best.cost) break; const o = [e[0] + lat[0] * m * s, e[1], e[2] + lat[2] * m * s], q = [o[0] - lat[0] * m * .09, o[1], o[2] - lat[2] * m * .09]; if (space.ray(e, [lat[0] * m, 0, lat[2] * m], s + .14, {want: solid})) break; if (clear(o, 4) && clear(q, 1.6)) { best = {cost: s, off: [lat[0] * m * s, 0, lat[2] * m * s], kind: 'lado', side: m}; break; } }
      if (best) return {...best, dir: d, yaw: atan2(d[0], d[2])};
    } return null;
  }
  return {girth, blocked, slot, crawl, nook};
});
