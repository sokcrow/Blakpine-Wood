/* Terrenos de prueba para ver los poblados: llano, colinas, río, costa y estuario. Solo para la muestra; en el juego el terreno es el del lugar. */
(function (root, factory) { 'use strict'; const P = typeof module === 'object' && module.exports ? require('../../fh-mundo-poblado.js') : root.FHMundoPoblado, api = factory(P); if (typeof module === 'object' && module.exports) module.exports = api; root.TerrenoMuestra = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (P) {
  'use strict';
  const {noise, hash} = P, ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, {sqrt, abs, max, min} = Math;
  const KINDS = {hamlet: 'colinas', villa: 'rio', puerto: 'costa', pueblo: 'rio', ciudad_chica: 'colinas', ciudad_grande: 'rio', metropolis: 'estuario'};
  function make(kind, seed, size = 1) { // size: cuánto ocupa el poblado, en casillas de ancho
    let h = 7; for (const c of 'terreno' + seed + kind) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const s = h >>> 1, flip = hash(1, 2, s) < .5, a = (hash(3, 4, s) - .5) * .7, hills = [];
    for (let i = 0; i < 7; i++) hills.push([(hash(i, 1, s) - .5) * 1700, (hash(i, 2, s) - .5) * 1700, 110 + 150 * hash(i, 3, s), (kind === 'llano' ? 2 : 12) + (kind === 'llano' ? 3 : 22) * hash(i, 4, s)]);
    const fbm = (x, z) => (noise(x / 210, z / 210, s) - .5) * 9 + (noise(x / 84, z / 84, s + 1) - .5) * 3 + (noise(x / 27, z / 27, s + 2) - .5) * .7;
    const wide = kind === 'estuario' ? 15 : 9.5, off = (hash(5, 5, s) - .5) * 60 + (size > 1 ? 130 : 80) * (flip ? 1 : -1), coast = size > 1 ? 490 : 130;
    const river = (x, z) => { const u = flip ? z : x, v = flip ? x : z, c = off + u * a * .4 + (noise(u / 260 + 50, .5, s + 3) - .5) * 190 + (noise(u / 90 + 9, .5, s + 4) - .5) * 34; return abs(v - c) * .93; };
    const shore = (x, z) => { const c = coast + (noise(x / 240 + 31, .5, s + 5) - .5) * 190 + (noise(x / 70 + 3, .5, s + 6) - .5) * 30 - 70 * (1 - ease(abs(x + (hash(8, 8, s) - .5) * 160) / 170)); return c - z; }; // positivo en tierra
    const memo = new Map();
    function y(x, z) {
      let v = 9 + fbm(x, z) * (kind === 'llano' ? .45 : 1); for (const [a, b, r, e] of hills) { const d = ((x - a) * (x - a) + (z - b) * (z - b)) / (r * r); if (d < 1) v += e * (1 - d) * (1 - d); }
      if (kind === 'rio' || kind === 'estuario') { const d = river(x, z), valley = ease((d - wide) / 130); v = 2.4 + (v - 2.4) * (.25 + .75 * valley); v = -2.6 + (v + 2.6) * ease((d - wide * .35) / (wide * 1.15)); }
      if (kind === 'costa' || kind === 'estuario') { const d = shore(x, z), k = ease((d + 8) / 150); v = d > 0 ? 1.1 + (v - 1.1) * k + min(.6, d * .05) : max(-7, .9 + d * .13); if (d <= 0 && kind === 'estuario') v = min(v, max(-7, .9 + d * .13)); if (kind === 'estuario' && d > 0) { const r = river(x, z); v = -2.6 + (v + 2.6) * ease((r - wide * .35) / (wide * 1.15)); } }
      return v;
    }
    return {kind, seed, ground: (x, z) => ({y: y(x, z)}), water: (x, z) => y(x, z) < -.05 ? 0 : -Infinity, y};
  }
  return {make, KINDS};
});
