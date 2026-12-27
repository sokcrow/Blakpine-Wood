/* Lumen · mundo sin cuadrícula — lo que calienta: fogatas, braseros, fraguas, hornos, chimeneas y el fuego de los conjuros.
 * Un solo dato por fuego sirve para todo: cuánto calienta, cuánta nieve quita a su alrededor y dónde se ponen las manos. Puro; distancias en metros. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoCalor = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {min, max, abs, hypot, atan2} = Math, sat = v => min(1, max(0, v));
  // r: hasta dónde se siente. melt: hasta dónde deja el suelo sin nieve. y: altura del fuego. hands: desde dónde alcanzan las manos. flame: tamaño de la llama.
  const KINDS = Object.freeze({
    fogata: {r: 4.8, melt: 2.5, y: .30, hands: 2.3, flame: .62}, brasero: {r: 3.6, melt: 1.6, y: .92, hands: 1.8, flame: .34}, fragua: {r: 4.4, melt: 2.6, y: .95, hands: 2.1}, horno: {r: 3.4, melt: 1.9, y: 1, hands: 1.9}, chimenea: {r: 3.6, melt: 0, y: .5, hands: 1.9},
    // Por donde sale el humo: no calienta a nadie, pero derrite la nieve del techo.
    tiro: {r: 0, melt: 1.5, y: 0, hands: 0}, conjuro: {r: 3.6, melt: 2.4, y: .2, hands: 0}
  });
  const source = (kind, x, y, z, more = {}) => ({kind, p: [x, y, z], ...KINDS[kind], h: KINDS[kind].y, k: 1, house: null, ...more});
  // Los fuegos de una pieza del mapa.
  const of = (item, y) => item.kind === 'fogata' || item.kind === 'brasero' ? source(item.kind, item.x, y, item.z) : item.kind === 'fragua' ? source(item.horno ? 'horno' : 'fragua', item.x, y, item.z) : null;
  const far = (q, p) => hypot(q.p[0] - p[0], q.p[2] - p[2]), same = (q, p, room) => (q.house || null) === (room || null) && abs(q.p[1] - p[1]) < 2;
  // Cuánto calienta estar aquí: 1 junto al fuego, 0 donde ya no llega. Una pared lo tapa.
  const heat = (list, p, room = null) => { let n = 0; for (const q of list) if (q.r && same(q, p, room)) n = max(n, q.k * sat(1.35 - far(q, p) / (q.r * .7))); return n; };
  // Con mucha nieve el fuego limpia un poco menos.
  const reach = (q, snow = 0) => q.melt * q.k * (1.12 - .32 * snow);
  const bare = (list, p, snow = 0) => list.some(q => q.melt && !q.house && abs(q.p[1] - p[1]) < 1.6 && far(q, p) < reach(q, snow) * .9);
  // El fuego donde se calientan las manos: qué tanto hay que girar y a qué altura queda.
  function near(list, p, room = null, yaw = 0) { let best = null, d0 = 1e9; for (const q of list) { const d = far(q, p); if (q.hands && d < q.hands && d < d0 && same(q, p, room)) { best = q; d0 = d; } } if (!best) return null; const to = atan2(best.p[0] - p[0], best.p[2] - p[2]); return {q: best, d: d0, yaw: to, turn: atan2(Math.sin(to - yaw), Math.cos(to - yaw)), h: best.h}; }

  /* Los conjuros de fuego dejan el suelo tibio un rato: se enfría solo, y la nieve vuelve. */
  const LASTS = 40; function trail() {
    const list = []; return {list, add(p, floor, size = 1) { if (p[1] - floor > 1.6) return false; const old = list.find(q => far(q, p) < 1 && abs(q.p[1] - floor) < 1); if (old) { old.t = 0; old.k = old.top = max(old.top, size); return true; } if (list.length > 5) list.shift(); list.push(source('conjuro', p[0], floor, p[2], {k: size, top: size, t: 0})); return true; }, step(dt) { for (let i = list.length - 1; i >= 0; i--) { const q = list[i]; q.t += dt; q.k = q.top * sat((LASTS - q.t) / (LASTS * .6)); if (q.k <= 0) list.splice(i, 1); } }};
  }
  // Puestos de guardia sin un fuego a la mano. En un lugar frío no debería quedar ninguno.
  const REACH = 3; function cold(posts, list) { return posts.filter(s => !list.some(q => q.r && !q.house && hypot(q.p[0] - s.at[0], q.p[2] - s.at[1]) <= REACH)); }
  return {KINDS, source, of, heat, reach, bare, near, trail, cold, LASTS, REACH};
});
