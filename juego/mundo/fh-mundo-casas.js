/* Lumen · mundo sin cuadrícula — el motor de casas.
 * Dos cosas en un solo lugar: las piezas con que se viste cualquier casa (muros, techos, ventanas, remates, adornos) y el plano
 * completo de una casa a partir de su semilla. Lo que sale de aquí es la misma ficha «casa» que levanta fh-mundo-lugar.
 * Puro y repetible: la misma semilla da la misma casa en cualquier aparato. Cómo llamarlo: README, «El motor de casas». */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(...(node ? [require('./fh-mundo-forma.js'), require('./fh-mundo-cosas.js')] : [root.FHMundoForma, root.FHMundoCosas]), () => node ? require('./fh-mundo-taberna.js') : root.FHMundoTaberna));
  if (node) module.exports = api;
  root.FHMundoCasas = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (F, C, tavern) {
  'use strict';
  const {sin, cos, hypot, min, max, abs, floor, ceil, round, PI} = Math, E = PI / 2, clamp = (v, a, b) => max(a, min(b, v));
  const one = (r, l) => l[floor(r() * l.length)];

  // ---- con qué se hace una casa
  // th: lo grueso del techo. cae: la pendiente que le queda bien.
  const TECHOS = Object.freeze({
    teja: {th: .17, cae: [.72, .95]}, canal: {th: .17, cae: [.42, .56]}, tejamanil: {th: .15, cae: [.85, 1.12]}, pizarra: {th: .14, cae: [.95, 1.2]},
    balago: {th: .36, cae: [.95, 1.15]}, cesped: {th: .30, cae: [.55, .72]}, azotea: {th: .20, cae: [0, 0]}
  });
  const MUROS = Object.freeze(['entramado', 'ladrillo', 'piedra', 'tronco', 'tabla', 'adobe']);
  /* La mano de cada tierra: qué materiales se usan ahí y de qué colores. Cada pueblo toma una parte, así se parece a sí mismo y no al de junto. */
  const CULTURAS = Object.freeze({
    vega: {techo: [['teja', 'teja', 'tejamanil'], ['balago', 'balago', 'teja'], ['tejamanil', 'teja', 'balago']], muro: [['entramado', 'piedra', 'entramado', 'ladrillo', 'entramado'], ['piedra', 'entramado', 'entramado', 'piedra', 'entramado'], ['entramado', 'ladrillo', 'entramado', 'entramado', 'piedra']], cal: [['#dccaa2', '#cdb89a', '#e0d2b4'], ['#d8c4b0', '#e4d6bd', '#cfae8c'], ['#c9c3a4', '#dcd4b8', '#d9b98e']],
      tinte: {teja: ['#94593a', '#7d4c36', '#a5643c'], balago: ['#cdb98c', '#b8a47a', '#a8977a'], tejamanil: ['#8a6a4a', '#74604a', '#967452'], pizarra: ['#5f6470']}, viga: ['#6d4a30', '#5a3b28', '#7a5638'], pinta: [['#4f6b52', '#7a4a3c', '#8a6a3c'], ['#2f5f66', '#a0472f', '#c08a2e'], ['#4d6480', '#6f7c3c', '#8c3b3b']], piedra: ['#a49c90', '#b0a48e'], corte: [0, 0, .35, .45], lucero: ['lucero', 'lucero', 'pomo']},
    norte: {techo: [['pizarra', 'pizarra', 'tejamanil'], ['tejamanil', 'cesped', 'tejamanil'], ['balago', 'pizarra', 'cesped']], muro: [['piedra', 'tronco', 'entramado'], ['tronco', 'tronco', 'piedra'], ['piedra', 'entramado', 'tabla']], cal: [['#b9b3a6', '#aaa79d'], ['#c2b9a6', '#b0a898'], ['#c9c2b4', '#a9a294']],
      tinte: {teja: ['#6a4438'], balago: ['#9f9478', '#8c8470'], tejamanil: ['#6b5f52', '#5d5148', '#7a6a58'], pizarra: ['#5f6470', '#565b61', '#6b6a72'], cesped: ['#6f7d4a', '#7d8556']}, viga: ['#4e3a2c', '#5d4634', '#3f3129'], pinta: [['#3f5d7a', '#8c3b32', '#b08a3a'], ['#8c3b32', '#36564f', '#b08a3a'], ['#4a6b58', '#7a3f2c', '#3f5d7a']], piedra: ['#99958f', '#a09a90', '#8b8a8c'], corte: [0, 0, 0, .35], lucero: ['cruz', 'cruz', 'lucero']},
    llano: {techo: [['canal', 'canal', 'azotea'], ['azotea', 'canal', 'azotea'], ['canal', 'balago', 'canal']], muro: [['adobe', 'adobe', 'piedra'], ['adobe', 'adobe', 'adobe'], ['adobe', 'piedra', 'ladrillo']], cal: [['#efe6d0', '#e8dcc0', '#e2b98a'], ['#d9a877', '#cf9a68', '#e6d2ae'], ['#f0e2c8', '#e3c49a', '#dcae84']],
      tinte: {canal: ['#b9764a', '#a8683f', '#c08a58'], teja: ['#b06a42'], balago: ['#d0bb88', '#c2aa78'], azotea: ['#d8bd94', '#c9ab80']}, viga: ['#7a5638', '#8a6440', '#6a4a30'], pinta: [['#2f7f86', '#b5542f', '#d9a02e'], ['#3a6ea0', '#c8702f', '#e0c060'], ['#5b7f4a', '#a8432f', '#2f7f86']], piedra: ['#c4b090', '#b8a684'], corte: [0, 0, .35], lucero: ['lucero', 'pomo', null]},
    costa: {techo: [['tejamanil', 'tejamanil', 'pizarra'], ['tejamanil', 'teja', 'tejamanil']], muro: [['tabla', 'tabla', 'piedra'], ['tabla', 'piedra', 'entramado']], cal: [['#c9d2cf', '#d8c6a6', '#b8c4c0'], ['#cdbfa8', '#b9c6cc', '#d9d2c0']],
      tinte: {tejamanil: ['#7c7468', '#6f6356', '#86796a'], teja: ['#8a5544'], pizarra: ['#59636e']}, viga: ['#6b5a48', '#5a4a3c'], pinta: [['#2f6b7a', '#a33f34', '#e0b34a'], ['#36587a', '#3f7a68', '#b5542f']], piedra: ['#a7a59c', '#98968f'], corte: [0, .35, 0], lucero: ['pomo', 'lucero', 'cruz']}
  });
  const CLIMA = Object.freeze({nieve: 'norte', templado: 'vega', calor: 'llano', costa: 'costa'});

  // Qué costumbre tiene un pueblo entero. Sale de su nombre o número.
  function mano(pueblo, cultura) {
    const K = CULTURAS[cultura] || CULTURAS.vega, r = F.dice('mano·' + cultura + '·' + pueblo), i = floor(r() * 97);
    return {K, cultura, techo: K.techo[i % K.techo.length], muro: K.muro[floor(r() * K.muro.length)], cal: K.cal[floor(r() * K.cal.length)], pinta: K.pinta[floor(r() * K.pinta.length)], viga: one(r, K.viga), piedra: one(r, K.piedra), remate: one(r, K.lucero), trama: floor(r() * 4)};
  }
  /* Cómo va vestida una casa. pueblo: de quién es la costumbre; n: qué casa es. Dos casas seguidas nunca salen con el mismo techo, muro y color a la vez. */
  function traje({pueblo = 'lumen', n = 0, clima = 'templado', cultura = CLIMA[clima] || 'vega', uso = 'casa', floors = 1, seed = n} = {}) {
    const H = mano(pueblo, cultura), r = F.dice('traje·' + pueblo + '·' + n + '·' + seed), techo = H.techo[(n + floor(n / 3)) % H.techo.length], base = H.muro[(n * 2 + floor(n / 5)) % H.muro.length];
    // Abajo lo pesado, arriba lo ligero.
    const alto = base === 'piedra' ? one(r, cultura === 'llano' ? ['adobe'] : ['entramado', 'entramado', 'piedra', cultura === 'vega' ? 'ladrillo' : 'tabla']) : base, muro = [base, ...Array(max(0, floors - 1)).fill(alto)];
    const T = TECHOS[techo], azotea = techo === 'azotea', corte = azotea || uso === 'templo' ? 0 : one(r, H.K.corte);
    return {muro, techo, tinte: one(r, H.K.tinte[techo] || ['#8a5a3c']), cal: H.cal[(n + floor(n / 2)) % H.cal.length], viga: H.viga, piedra: H.piedra, pinta: H.pinta[(n * 2 + floor(n / 3)) % H.pinta.length], pinta2: H.pinta[(n * 2 + 1 + floor(n / 3)) % H.pinta.length],
      pitch: +(T.cae[0] + (T.cae[1] - T.cae[0]) * r()).toFixed(3), corte, edad: azotea ? 0 : +r.between(.02, .11).toFixed(3), trama: (H.trama + (r() < .35 ? 1 : 0)) % 4, remate: corte ? null : r() < .7 ? H.remate : null, tiro: one(r, ['hombros', 'recta', 'recta', 'ladrillo']), suelo: one(r, {norte: ['#8f6a48', '#a9784c', '#7d5f48'], costa: ['#a88c6c', '#93795c', '#b0885c'], llano: ['#c08a5a', '#b57a50', '#a9784c']}[cultura] || ['#a9784c', '#8d6240', '#b88a58', '#9a6a4a']), vidrio: cultura !== 'llano', flores: r() < .55, adentro: 1 + floor(r() * 1e6)};
  }
  /* Viste una ficha de casa que ya existe sin mover nada: ni medidas, ni puertas, ni camas, ni lugares de la rutina. */
  function viste(o, {clima = 'templado', cultura = CLIMA[clima] || 'vega', pueblo = 'lumen', n = o.seed || 0, conserva = {}} = {}) {
    if (o.traje) return o; const floors = o.floors || 1, t = traje({pueblo, n, clima, cultura, floors: o.floors || 1, seed: o.seed || 0});
    if (o.roseton || o.contrafuertes?.length) Object.assign(t, {muro: ['piedra'], corte: 0, edad: 0, techo: cultura === 'llano' ? 'canal' : 'pizarra', tinte: o.roof || '#5f6470', pitch: o.pitch, remate: null});
    else if (/cuartel|salon|capilla|castillo/.test(o.id || '')) t.muro = t.muro.map(() => cultura === 'llano' ? 'adobe' : 'piedra');
    if (o.ladder && t.techo === 'azotea') Object.assign(t, {techo: 'canal', tinte: '#b9764a', pitch: .5}); if (o.ladder) t.corte = 0;
    // Un techo muy tendido no da para buhardas; con ellas, no lleva faldón.
    let buhardas = o.buhardas || []; if (t.techo === 'azotea' || t.pitch < .6) buhardas = []; if (buhardas.length || (o.w || 7) > 12) t.corte = 0; if (floors > 1 || (o.w || 7) < 7.6) t.corte = min(t.corte, .45);
    return {...o, pitch: t.pitch, buhardas, traje: {...t, ...conserva}};
  }
  // Un lugar escrito a mano, con todas sus casas vestidas. No mueve nada.
  function visteLugar(lugar, mas) { let n = 0; return {...lugar, things: lugar.things.map(t => t.kind === 'casa' ? viste({...t, traje: null}, {pueblo: lugar.id, ...mas, n: n++}) : t)}; }

  // ---- herramientas para armar piezas
  const BEAM = '#6d4a30';
  /* Un adorno pegado a otra cosa: no se dibuja la cara de atrás y el trazo va solo al frente. Cuesta la mitad. */
  function trim(s, out) {
    let back = 0, front = 0, lo = 9, hi = -9; s.planes.forEach((p, i) => { const v = p[0] * out[0] + p[1] * (out[1] || 0) + p[2] * (out[2] ?? 0); if (v < lo) { lo = v; back = i; } if (v > hi) { hi = v; front = i; } });
    const f = s.faces[front], N = s.planes[front]; s.skip = [back]; if (s.ink !== false) s.edges = f.map((p, i) => [p, f[(i + 1) % f.length]].map(q => [0, 1, 2].map(k => q[k] + N[k] * .004))); s.ghost = true; return s;
  }

  // Un hueco con luz detrás: usa la misma pintura que los vidrios (uv fuera del dibujo), para no pedir otro dibujo.
  const LUZ = [2.5, .5], PANO = [-1.375, .5], liso = (s, uv) => { s.mat = 'vidriera'; s.ink = false; s.uv = s.faces.map(f => f.map(() => uv)); return s; }, luz = s => liso(s, LUZ), cortina = s => liso(s, PANO);
  /* Un lado del muro: at(u, h, k) da el punto a u metros de la esquina, h de alto y k hacia afuera. */
  function lado({P, a, dir, out, long, t, yaw}) {
    const at = (u, h, k = 0) => { const q = P(a[0] + dir[0] * u + out[0] * (t / 2 + k), a[1] + dir[1] * u + out[1] * (t / 2 + k)); return [q[0], h, q[1]]; }, p0 = at(0, 0), p1 = at(1, 0), q = at(0, 0, 1), wy = Math.atan2(p1[0] - p0[0], p1[2] - p0[2]) - E, O = [q[0] - p0[0], 0, q[2] - p0[2]];
    return {at, O, wy, long, slab: (u, y0, w, h, thick, k, more) => { const q = at(u, y0, k); return trim(F.box(q[0], y0, q[2], w, h, thick, wy, more), O); }, bar: (u, h, v, g, w, d, more) => trim(F.beam(at(u, h), at(v, g), d, w, more), O)};
  }

  /* La cara de afuera de un piso, por un lado. holes: los huecos; yb, yt: de dónde a dónde va el muro sobre el zócalo. */
  function fachada(S, {kind, T, holes, yb, yt, f, s, n, near, seed, low, privada}) {
    const out = [], {long, slab, bar, at} = S, wood = {mat: 'madera', tint: T.viga}, rock = {mat: 'mampuesto', tint: T.piedra}, edgy = holes.filter(o => o.y < low).sort((p, q) => p.at - q.at), step = long / n;
    const rail = (y, h, d) => { let from = -.02; for (const o of [...holes.filter(o => yb - .01 + 0 < o.top && y + h > o.bottom && y < o.top).sort((p, q) => p.at - q.at), {at: long + .02, w: 0}]) { const to = o.at - o.w / 2 - (o.w ? .1 : 0); if (to - from > .08) out.push(slab((from + to) / 2, y, to - from, h, d, 0, wood)); from = o.at + o.w / 2 + .1; } };
    if (kind === 'entramado' || kind === 'ladrillo') {
      for (let i = 0; i <= n; i++) { const u = clamp(long * i / n, .085, long - .085); if (!near(u)) out.push(slab(u, yb, i % n ? .15 : .22, yt - yb - .02, .10, 0, wood)); }
      const free = i => { const u0 = i * step + .1, u1 = (i + 1) * step - .1; return long >= 3 && [0, .25, .5, .75, 1].every(k => !near(u0 + (u1 - u0) * k, .16)) ? [u0, u1] : null; }, lo = yb + .12, hi = yt - .2, mid = (lo + hi) / 2;
      if (T.trama === 1 || T.trama === 3) rail(mid - .06, .12, .085);
      for (let i = 0; i < n; i++) {
        const q = free(i); if (!q) continue; const [u0, u1] = q, b = (x0, y0, x1, y1) => out.push(bar(x0, y0, x1, y1, .11, .06, wood));
        if (T.trama === 0) { if (i === 0) b(u0, lo, u1, hi); else if (i === n - 1) b(u1, lo, u0, hi); else if ((i * 3 + seed + s) % 4 === 0) { b(u0, lo, u1, mid); b(u1, mid, u0, hi); } }
        else if (T.trama === 1) { if (i === 0 || i === n - 1) b(i ? u1 : u0, mid + .05, i ? u0 : u1, hi); else if ((i + seed) % 2) b(u0, lo, u1, mid - .05); }
        else if (T.trama === 2) { const up = (i + s) % 2; b(up ? u0 : u1, lo, up ? u1 : u0, hi); }
        else { b(u0, mid + .05, (u0 + u1) / 2, hi); b(u1, mid + .05, (u0 + u1) / 2, hi); }
      }
      if (kind === 'entramado' && seed % 4 === 1 && s % 2) { const i = (seed + f) % n, q = free(i); if (q && T.trama !== 2) out.push(...desconchon(S, q[0] + .32, yb + .34, seed)); }
    } else if (kind === 'piedra') {
      // Esquinas de sillar, largo y corto.
      const H = .36, k = max(2, round((yt - yb) / H)), h = (yt - yb) / k; for (const m of [0, 1]) for (let i = 0; i < k; i++) { const w = (i + s + m) % 2 ? .46 : .27, u = m ? long - w / 2 + .03 : w / 2 - .03; if (holes.some(o => abs(o.at - u) < o.w / 2 + w / 2 + .05)) continue; out.push(slab(u, yb + i * h + .012, w, h - .024, .10, 0, {mat: 'piedra', tint: i % 3 ? '#c9bfae' : '#b9ae9d'})); }
    } else if (kind === 'tronco') {
      // Las puntas de los troncos se cruzan en las esquinas.
      const k = max(3, round((yt - yb) / .42)), h = (yt - yb) / k; for (const m of [0, 1]) for (let i = 0; i < k; i++) { const y = yb + (i + (s % 2 ? .25 : .75)) * h, u = m ? long - .08 : .08, a = at(u, y, -S.t / 2), b = at(m ? long + .34 : -.34, y, -S.t / 2), d = [b[0] - a[0], 0, b[2] - a[2]], o = F.beam(a, b, .21, .21, {mat: 'madera', tint: i % 2 ? '#a77a4f' : '#94693f'}); out.push(trim(o, d)); }
    } else if (kind === 'tabla') {
      const side = {mat: 'madera', tint: privada ? T.pinta : '#e7dfd0'}; for (const u of [.09, long - .09]) out.push(slab(u, yb, .2, yt - yb, .11, 0, side)); if (!f && edgy.length === 0 && long > 4) { const u = long / 2; if (!near(u, .3)) out.push(slab(u, yb, .13, yt - yb, .09, 0, side)); }
    } else if (kind === 'adobe') {
      if (seed % 3 === 1 && s < 2) { const u = long * (.3 + seed % 5 * .1); if (!near(u, .5)) out.push(...desconchon(S, u, yb + .5 + seed % 3 * .3, seed)); }
      // Morillos que asoman y el talud del pie, pintado como guardapolvo.
      if (!(s % 2)) { const k = max(3, round(long / 1.05)); for (let i = 0; i < k; i++) { const u = .5 + (long - 1) * i / (k - 1), a = at(u, yt - .34), b = at(u, yt - .34, .34); out.push(trim(F.beam(a, b, .15, .15, {...wood, tint: '#8a6440'}), S.O)); } }
      if (!f) { let from = -.05; for (const o of [...edgy, {at: long + .05, w: 0}]) { const to = o.at - o.w / 2 - (o.w ? .12 : 0); if (to - from > .2) { const a = at(from, yb - .5, -.02), b = at(to, yb - .5, -.02), c = at(from, yb - .5, .17), d = at(to, yb - .5, .17), e = at(from, yb + .22, -.02), g = at(to, yb + .22, -.02); out.push({...trim(F.solid([[a, b, d, c], [a, c, e], [b, g, d], [c, d, g, e], [a, e, g, b]], {mat: 'encalado', tint: T.trama % 3 ? T.pinta2 : T.cal}), S.O), edges: []}, slab((from + to) / 2, yb + .2, to - from, .05, .07, 0, {mat: 'encalado', tint: '#f3ead8', ink: false})); } from = o.at + o.w / 2 + .12; } }
    }
    // Soleras: arriba la que carga el techo; abajo la que tapa la junta con el zócalo o con el piso de abajo.
    if (kind !== 'adobe' && kind !== 'tronco') {
      const m = kind === 'piedra' ? {mat: 'piedra', tint: '#c1b6a4'} : wood; if (kind !== 'piedra' || f) out.push(slab(long / 2, yt - .2, long + .04, .185, .14, 0, m));
      if (low) { if (kind !== 'piedra') { let from = -.02; for (const o of [...edgy, {at: long + .02, w: 0}]) { const to = o.at - o.w / 2 - (o.w ? .09 : 0); if (to - from > .05) out.push(slab((from + to) / 2, yb - .02, to - from, .14, .17, 0, wood)); from = o.at + o.w / 2 + .09; } } } else out.push(slab(long / 2, yb - .10 - .06, long + .04, .2, .17, 0, m));
    }
    return out;
  }
  // Donde se cayó el encalado se ve el ladrillo.
  function desconchon(S, u, y, seed) { const r = F.dice('cal' + seed), k = 3 + seed % 2, rows = Array.from({length: k}, (_, i) => S.slab(u + r.between(-.09, .09), y + i * .085, (i && i < k - 1 ? .5 : .28) + r() * .2, .087, .016, 0, {mat: 'ladrillo', tint: '#c9a284', ink: false})); return rows; }
  // Qué lleva el muro de cada clase: su pintura, y el marco de puertas y ventanas.
  function pared(kind, T) {
    const wood = {mat: 'madera', tint: T.viga};
    return {entramado: {mat: 'encalado', tint: T.cal, marco: wood}, ladrillo: {mat: 'ladrillo', tint: '#c2a085', marco: wood}, piedra: {mat: 'mampuesto', tint: T.piedra, marco: {mat: 'piedra', tint: '#c9bfae'}}, tronco: {mat: 'tronco', tint: '#a77b50', marco: wood}, tabla: {mat: 'tabla', tint: T.cal, marco: {mat: 'madera', tint: '#e7dfd0'}}, adobe: {mat: 'encalado', tint: T.cal, marco: {mat: 'madera', tint: T.pinta}}}[kind];
  }
  // Hojas de vidrio emplomado, abiertas hacia la calle. El hueco queda libre: por ahí se pasa y se mira.
  function vidriera(S, o, y, T) {
    const out = [], w = o.w / 2 - .02; for (const m of [-1, 1]) { const u = o.at + m * o.w / 2, a = S.at(u, y + .03, .07), b = S.at(u + m * w * .34, y + .03, .07 + w * .94), h = o.h - .06, d = [b[0] - a[0], 0, b[2] - a[2]], n = [d[2] * m, 0, -d[0] * m], k = .018 / hypot(n[0], n[2]), q = (p, v, y) => [p[0] + n[0] * k * v, p[1] + y, p[2] + n[2] * k * v], A = [q(a, -1, 0), q(b, -1, 0), q(b, -1, h), q(a, -1, h)], B = [q(a, 1, 0), q(b, 1, 0), q(b, 1, h), q(a, 1, h)];
      const s = F.solid([A, B], {mat: 'vidriera', tint: T.viga, ghost: true, ink: false}), uv = new Map([...A, ...B].map((p, i) => [p, [[0, 0], [1, 0], [1, 1], [0, 1]][i % 4]])); s.uv = s.faces.map(f => f.map(p => uv.get(p))); out.push(s); }
    return out;
  }
  // El calado de los postigos: un rombo por donde de noche se ve la luz de adentro.
  function calado(S, u, y, k) { const p = [[-.06, 0], [0, .1], [.06, 0], [0, -.1]], A = p.map(([a, b]) => S.at(u + a, y + b, k)), B = p.map(([a, b]) => S.at(u + a, y + b, k + .012)); return luz(trim(F.solid([A, B, ...A.map((q, i) => { const j = (i + 1) % 4; return [q, A[j], B[j], B[i]]; })], {tint: '#2a201a', ink: false}), S.O)); }
  function jardinera(S, o, y, T, seed) { const out = [S.slab(o.at, y - .24, o.w, .18, .2, .15, {mat: 'tabla', tint: T.pinta2})]; for (let i = 0; i < 4; i++) out.push({...S.slab(o.at + (i - 1.5) * o.w * .23, y - .07, .17, .11 + (i + seed) % 2 * .05, .17, .15, {mat: 'hoja', tint: ['#c8503c', '#e0b34a', '#6d9645', '#d98a9a'][(i + seed) % 4]}), edges: undefined}); return out; }

  // ---- techos
  /* ctx: V(l, q, h) pone un punto (l: a lo largo del caballete, q: a lo ancho), L y A los medios largos del muro, top lo alto del muro. */
  function techo({V, L, A, top, pitch, T, over = .45, roseton, lados = null}) {
    const out = [], luces = [], K = TECHOS[T.techo], th = K.th, mat = {mat: T.techo === 'azotea' ? 'encalado' : T.techo, tint: T.tinte}, wood = {mat: 'madera', tint: T.viga}, e = A + over, g = L + over, gm = m => L + (lados?.l[m > 0 ? 1 : 0] ? .01 : over), em = q => A + (lados?.q[q > 0 ? 1 : 0] ? .01 : over), hy = q => top + (A - abs(q)) * pitch, apex = hy(0), y0 = hy(e);
    const sheet = (pts, up = th, more = mat, lip = 0) => { const lid = pts.map(p => [p[0], p[1] + up, p[2]]); return F.solid([pts, lid, ...pts.map((p, i) => { const j = (i + 1) % pts.length; return [p, pts[j], lid[j], lid[i]]; })], more); };
    // qh: a qué altura empieza el faldón; gr: hasta dónde llega el caballete.
    const c = clamp(T.corte || 0, 0, 1), qh = c * e, steep = pitch * 1.12, gr = c ? max(.35, g - (apex - hy(qh)) / steep) : g, sp = (apex - hy(qh)) / max(.01, g - gr), hL = c ? apex - (L - gr) * sp : apex;
    const sag = c || g < 2.6 ? 0 : T.edad || 0, cuts = sag ? [-gm(-1), -g * .5, 0, g * .5, gm(1)] : [-gm(-1), gm(1)], drop = [0, 1, .82, 0].map(v => -v * sag);
    if (c) { for (const m of [1, -1]) { const pts = [[-g, e], [g, e], ...(c < 1 ? [[g, qh]] : []), [gr, 0], [-gr, 0], ...(c < 1 ? [[-g, qh]] : [])]; out.push(sheet(pts.map(([l, q]) => V(l, -m * q, hy(q))))); out.push(sheet([V(m * g, -qh, hy(qh)), V(m * g, qh, hy(qh)), V(m * gr, 0, apex)])); } }
    else for (const m of [1, -1]) for (let i = 0; i + 1 < cuts.length; i++) { const e = em(-m), y0 = hy(e), dy = sag ? drop[i] : 0, [a, b] = [cuts[i], cuts[i + 1]], s = sheet([V(a, -m * e, y0 + dy), V(b, -m * e, y0 + dy), V(b, 0, apex + dy), V(a, 0, apex + dy)]), up = p => [p[0], p[1] + th + .004, p[2]], [p, q, r, t] = [V(a, -m * e, y0 + dy), V(b, -m * e, y0 + dy), V(b, 0, apex + dy), V(a, 0, apex + dy)]; /* el trazo solo en la orilla: por dentro el agua es una sola */ s.edges = [[up(p), up(q)], [p, q], ...(i ? [] : [[up(p), up(t)], [p, t], [p, up(p)]]), ...(i + 2 < cuts.length ? [] : [[up(q), up(r)], [q, r], [q, up(q)]])]; out.push(s); }
    // El lomo: tejas de caballete, o el trenzado de la paja.
    const dip = l => { if (!sag) return 0; for (let i = 0; i + 1 < cuts.length; i++) if (l <= cuts[i + 1]) return drop[i]; return 0; }, thick = T.techo === 'balago';
    if (T.techo !== 'azotea') {
      const g0 = c ? gr : gm(-1), len = g0 + (c ? gr : gm(1)) + .04, k = max(2, round(len / (thick ? 1.1 : .62))); for (let i = 0; i < k; i++) { const a = -g0 - .02 + len * i / k, b = a + len / k + (thick ? 0 : .02), y = apex + th + dip((a + b) / 2) + (thick ? .0 : .012 + (i % 2) * .016); const s = F.beam(V(a, 0, y), V(b, 0, y), thick ? .62 : .26, thick ? .2 : .14, {...mat, tint: thick ? '#8f7c58' : T.tinte}); s.edges = s.faces[1].map((p, j, f) => [p, f[(j + 1) % f.length]]); out.push(s); }
      if (c) for (const m of [-1, 1]) for (const q of [-1, 1]) { const s = F.beam(V(m * g, q * qh, hy(qh) + th + .02), V(m * gr, 0, apex + th + .02), thick ? .4 : .2, .1, {...mat, tint: thick ? '#8f7c58' : T.tinte}); s.ghost = true; out.push(s); }
    }
    // Hastiales.
    for (const m of [-1, 1]) {
      if (hL > top + .05) {
        const q = c ? A - (hL - top) / pitch : 0, prof = c ? [[-A, top], [A, top], [q, hL], [-q, hL]] : [[-A, top], [A, top], [0, apex]], i0 = m * (L - .12), i1 = m * (L + .12), P0 = prof.map(p => V(i0, p[0], p[1])), P1 = prof.map(p => V(i1, p[0], p[1])), up = T.muro[T.muro.length - 1], skin = roseton || up === 'piedra' ? {mat: 'mampuesto', tint: T.piedra} : up === 'adobe' ? {mat: 'encalado', tint: T.cal} : up === 'ladrillo' && T.trama % 2 ? {mat: 'ladrillo', tint: '#c2a085'} : up === 'entramado' && T.trama % 2 ? {mat: 'encalado', tint: T.cal} : {mat: 'tabla', tint: up === 'tabla' ? T.cal : '#9a7048'};
        out.push(F.solid([P0, P1, ...P0.map((p, i) => { const j = (i + 1) % P0.length; return [p, P0[j], P1[j], P1[i]]; })], skin));
        const O = ((p, q) => [q[0] - p[0], 0, q[2] - p[2]])(V(0, 0, 0), V(m, 0, 0)), f = m * (L + .14), beamy = up !== 'adobe' && up !== 'piedra', b = (q0, h0, q1, h1, w = .13, d = .06) => out.push(trim(F.beam(V(f, q0, h0), V(f, q1, h1), d, w, wood), O)), rise = hL - top;
        if (!(roseton && m === 1)) {
          if (beamy) { const h = top + min(rise * .5, rise - .25), w = A - (h - top) / pitch - .1; if (rise > .7) b(-w, h, w, h, .15); for (const v of [-.5, .5]) { const y = min(hy(v * A) - .06, hL - .04); if (y - top > .3) b(v * A, top + .02, v * A, y); } if (!c && T.trama === 2) { b(-A * .5, top + .05, 0, h, .11); b(A * .5, top + .05, 0, h, .11); } }
          // Ventanita del tapanco: con reja de cruz y luz tibia detrás.
          if (rise > 1.5) { const lo = top + rise * (beamy ? .52 : .3) + .1, r = .24, fr = m * (L + .125), p = (q, h, k = 0) => V(fr + m * k, q, h), pane = (q0, h0, q1, h1, k, more) => (more.luz ? luces : out).push((more.luz ? luz : v => v)(trim(F.solid([[p(q0, h0), p(q1, h0), p(q1, h1), p(q0, h1)], [p(q0, h0, k), p(q1, h0, k), p(q1, h1, k), p(q0, h1, k)], [p(q0, h0), p(q1, h0), p(q1, h0, k), p(q0, h0, k)], [p(q0, h1), p(q1, h1), p(q1, h1, k), p(q0, h1, k)], [p(q0, h0), p(q0, h1), p(q0, h1, k), p(q0, h0, k)], [p(q1, h0), p(q1, h1), p(q1, h1, k), p(q1, h0, k)]], more), O)));
            pane(-r, lo, r, lo + .52, .03, {luz: true, tint: '#2f3a44', ink: false}); for (const v of [-1, 1]) pane(v * r - .05, lo - .05, v * r + .05, lo + .57, .07, wood); pane(-r - .1, lo + .5, r + .1, lo + .6, .09, wood); pane(-r - .1, lo - .09, r + .1, lo, .1, wood); pane(-.022, lo, .022, lo + .5, .05, {...wood, ink: false}); pane(-r, lo + .24, r, lo + .28, .05, {...wood, ink: false}); }
        }
        // Tableros del alero, rematados.
        const k = m * (g + .03), top_ = c ? [qh, hy(qh)] : [0, apex]; if (!lados?.l[m > 0 ? 1 : 0]) for (const q of [-1, 1]) out.push(trim(F.beam(V(k, q * (em(q) + .02), hy(em(q)) + .03 + th * .1), V(k, q * top_[0], top_[1] + .05 + th * .1), .06, thick ? .3 : .22, {...wood, tint: T.remate ? T.viga : T.viga}), O)); if (c) out.push(trim(F.beam(V(k, -qh, hy(qh) + .03), V(k, qh, hy(qh) + .03), .06, .2, wood), O));
        if (!c && T.remate && !roseton && !lados?.l[m > 0 ? 1 : 0]) out.push(...remate(T, V, m, g, apex + th, O, pitch));
      }
    }
    // Canecillos: las puntas de las vigas asoman bajo el alero.
    if (T.techo !== 'azotea') { const tails = max(3, round(L * 2 / 1.1)); for (let i = 0; i <= tails; i++) for (const m of [-1, 1]) if (!lados?.q[m > 0 ? 1 : 0]) { const l = -L + .15 + (L * 2 - .3) * i / tails, a = V(l, m * (A + .1), hy(A + .1) - .08), b = V(l, m * (e - .05), hy(e - .05) - .08), s = F.beam(a, b, .09, .12, wood); out.push(trim(s, [b[0] - a[0], 0, b[2] - a[2]])); } }
    return {out, luces, apex: apex + th, th, gr, hy};
  }
  /* El remate de la cumbrera. El lucero es la estrella de aguja con su aro: la misma del sello de Lumen. */
  function remate(T, V, m, g, y, O, pitch) {
    const out = [], k = m * (g + .07), p = (q, h, d = 0) => V(k + m * d, q, h), gold = {mat: 'madera', tint: '#d9a441'}, wood = {mat: 'madera', tint: T.viga}, flat = (pts, d, more) => { const a = pts.map(([q, h]) => p(q, h)), b = pts.map(([q, h]) => p(q, h, d)); return trim(F.solid([a, b, ...a.map((_, i) => { const j = (i + 1) % a.length; return [a[i], a[j], b[j], b[i]]; })], more), O); };
    if (T.remate === 'lucero') {
      const h = y - .52, s = .17, ring = .29; for (let i = 0; i < 8; i++) { const a = i * PI / 4, b = a + PI / 4, c = (r, a) => [sin(a) * r, h + cos(a) * r]; if (i !== 4 && i !== 3) out.push(flat([c(ring, a), c(ring, b), c(ring + .045, b), c(ring + .045, a)], .03, {...wood, ink: false})); }
      out.push(flat([[-.055, h], [0, h + .56], [.055, h], [0, h - .46]], .06, gold), flat([[-.36, h], [0, h + .055], [.36, h], [0, h - .055]], .05, gold), flat([[-.05, h], [0, h + .05], [.05, h], [0, h - .05]], .09, {...wood, ink: false}));
    } else if (T.remate === 'cruz') {
      const d = .62, w = .17; for (const q of [-1, 1]) { out.push(flat([[q * .0 - w * .5 * q, y - .16], [q * .0 + w * .5 * q, y - .16 - .0], [q * d * .62 + w * .42 * q, y - .16 + d * max(.7, pitch)], [q * d * .62 - w * .5 * q, y - .1 + d * max(.7, pitch)]], .06, wood)); const tip = [q * d * .62, y - .12 + d * max(.7, pitch)]; out.push(flat([[tip[0] - .1 * q, tip[1] - .05], [tip[0] + .05 * q, tip[1] - .08], [tip[0] + .24 * q, tip[1] + .03], [tip[0] + .02 * q, tip[1] + .13]], .07, {...wood, tint: T.pinta2})); }
    } else { const a = p(0, y - .25, -.03); out.push(F.post(a[0], y - .25, a[2], .05, .62, {...wood, ghost: true}, 5), F.post(a[0], y + .37, a[2], .11, .09, {...gold, ghost: true}, 6, .07), F.post(a[0], y + .46, a[2], .07, .2, {...gold, ghost: true}, 6, .01)); }
    return out;
  }
  // Techo plano de tierra apisonada, con pretil y gárgolas de madera. Se sube y se camina.
  function azotea({P, W, D, c, top, T, yaw}) {
    const out = [], skin = {mat: 'encalado', tint: T.cal}, d = D, b = (x, z, y, w, h, dd, more) => { const q = P(x, z); return F.box(q[0], y, q[1], w, h, dd, yaw, more); }; out.push(b(0, c, top, W * 2 + .02, .2, d * 2 + .02, {mat: 'encalado', tint: '#c9ab80'}));
    for (const m of [-1, 1]) out.push(b(0, c + m * (d + .0), top, W * 2 + .3, .56, .28, skin), b(m * (W + .0), c, top, .28, .56, d * 2 - .28, skin), b(0, c + m * d, top + .56, W * 2 + .36, .06, .34, {mat: 'encalado', tint: '#b98a5e'}), b(m * W, c, top + .56, .34, .06, d * 2 - .34, {mat: 'encalado', tint: '#b98a5e'}));
    for (const m of [-1, 1]) for (const l of [-.55, .55]) { const a = P(l * W, c + m * (d + .1)), q = P(l * W, c + m * (d + .6)); out.push({...F.beam([a[0], top + .16, a[1]], [q[0], top + .1, q[1]], .14, .1, {mat: 'madera', tint: '#8a6440'}), ghost: true}); }
    return out;
  }
  // La chimenea sobre el techo: recta, de hombros o de ladrillo con su sombrerete.
  function tiro({x, z, yaw, top, alto, T}) {
    const s = T.tiro === 'ladrillo' ? {mat: 'ladrillo', tint: '#b0785a'} : {mat: 'mampuesto', tint: T.piedra}, cap = {mat: 'mampuesto', tint: '#d6cbb8'}, y = top + .2, H = alto + .9, out = [], at = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; };
    if (T.tiro === 'hombros') { const h = H * .62, A = [[-.48, -.48], [.48, -.48], [.48, .48], [-.48, .48]].map(p => at(...p)), B = A.map(p => [x + (p[0] - x) * .68, z + (p[1] - z) * .68]), k = .3; out.push(F.prism(A, y, y + h, s), F.solid([A.map(p => [p[0], y + h, p[1]]), B.map(p => [p[0], y + h + k, p[1]]), ...A.map((p, i) => { const j = (i + 1) % 4; return [[p[0], y + h, p[1]], [A[j][0], y + h, A[j][1]], [B[j][0], y + h + k, B[j][1]], [B[i][0], y + h + k, B[i][1]]]; })], s), F.prism(B, y + h + k, y + H, s), F.box(x, y + H, z, .84, .13, .84, yaw, cap)); }
    else out.push(F.box(x, y, z, .75, H, .75, yaw, s), F.box(x, y + H - .32, z, .84, .1, .84, yaw, {...cap, ghost: true}), F.box(x, y + H, z, .94, .14, .94, yaw, cap));
    if (T.tiro === 'ladrillo') { for (const m of [-1, 1]) for (const k of [-1, 1]) { const q = at(m * .3, k * .3); out.push({...F.box(q[0], y + H + .14, q[1], .13, .3, .13, yaw, s), ghost: true}); } out.push({...F.box(x, y + H + .44, z, .98, .09, .98, yaw, cap), ghost: true}); }
    else for (const m of [-.18, .18]) { const q = at(m, 0); out.push(F.post(q[0], y + H + .13, q[1], .13, .34 + (m > 0 ? .1 : 0), {mat: 'madera', tint: '#b8603f'}, 8, .1)); }
    return out;
  }
  // Un techito a dos aguas sobre la puerta que cae por el lado del alero.
  function zaguan({V, A, top, pitch, T, l, m, th}) {
    const ww = .98, f0 = A + .98, rise = .72, yl = top - .16, yr = yl + rise, hy = q => top + (A - q) * pitch + th, back = h => A - (h - top - th) / pitch, wood = {mat: 'madera', tint: T.viga}, out = [], mat = {mat: T.techo, tint: T.tinte}, tk = min(.16, th), P = (a, q, h) => V(l + a, m * q, h);
    const O = ((p, q) => [q[0] - p[0], 0, q[2] - p[2]])(V(0, 0, 0), V(0, m, 0)); for (const k of [-1, 1]) { const pts = [P(k * (ww + .2), f0, yl), P(0, f0, yr), P(0, back(yr + tk) - .1, yr), P(k * (ww + .2), max(A * .2, back(yl + tk)) - .1, yl)], up = pts.map(p => [p[0], p[1] + tk, p[2]]); out.push({...F.solid([pts, up, ...pts.map((p, i) => { const j = (i + 1) % 4; return [p, pts[j], up[j], up[i]]; })], mat), ghost: true});
      out.push(trim(F.beam(P(k * (ww + .22), f0 + .03, yl + .03), P(0, f0 + .03, yr + .04), .05, .18, wood), O), trim(F.beam(P(k * ww * .86, A + .12, yl - .78), P(k * ww * .86, f0 - .12, yl - .06), .1, .12, wood), [k, 0, 0]), {...F.beam(P(k * ww * .86, A + .1, yl), P(k * ww * .86, f0, yl), .11, .12, wood), ghost: true}); }
    out.push(trim(F.beam(P(-ww, f0 - .02, yl + .02), P(ww, f0 - .02, yl + .02), .08, .14, wood), O), trim(F.solid([[P(-ww + .1, f0 - .06, yl + .05), P(ww - .1, f0 - .06, yl + .05), P(0, f0 - .06, yr - .03)], [P(-ww + .1, f0 - .02, yl + .05), P(ww - .1, f0 - .02, yl + .05), P(0, f0 - .02, yr - .03)], [P(-ww + .1, f0 - .06, yl + .05), P(ww - .1, f0 - .06, yl + .05), P(ww - .1, f0 - .02, yl + .05), P(-ww + .1, f0 - .02, yl + .05)], [P(ww - .1, f0 - .06, yl + .05), P(0, f0 - .06, yr - .03), P(0, f0 - .02, yr - .03), P(ww - .1, f0 - .02, yl + .05)], [P(-ww + .1, f0 - .06, yl + .05), P(0, f0 - .06, yr - .03), P(0, f0 - .02, yr - .03), P(-ww + .1, f0 - .02, yl + .05)]], {mat: 'tabla', tint: T.pinta}), O));
    return out;
  }
  // Peldaños de piedra cuando la puerta queda alta sobre el suelo. drop: cuánto hay que bajar.
  function gradas(S, o, y, drop, T) { const n = ceil(drop / .2), rise = drop / n, out = []; for (let i = 0; i < n; i++) { const q = S.at(o.at, 0, .16 + .32 * i); out.push(F.box(q[0], y - drop - .25, q[2], o.w + .3 + i * .06, drop - rise * i + .25, .36, S.wy, {mat: 'mampuesto', tint: i % 2 ? '#c6bcab' : '#b5ab9b'})); } return out; }

  // ---- lo que cuelga y abriga por dentro
  /* ocupa(f, s): tramos [u0, u1, alto] que ya tienen algo contra ese muro. Nada de esto estorba el paso. */
  function adentro({P, W, D, DV, y, high, floors, yaw, seed, T, ocupa, mesa, alcoba}) {
    const r = F.dice('adentro·' + seed), out = [], put = (list, x, z, h, turn) => { const q = P(x, z); out.push(...C.put(list, {x: q[0], y: h, z: q[1], yaw: yaw + turn}).map(s => { s.ghost = true; return s; })); }, {slab, stick, lathe} = C, dye = one(r, ['#8c3f3a', '#35505f', '#5f7048', '#a0532f', '#6b4a6a']), dye2 = '#d8b45c', aguja = (a, b, h) => { const p = [[-a, h], [0, h + b], [a, h], [0, h - b]], A = p.map(([x, y]) => [x, y, .05]), B = p.map(([x, y]) => [x, y, .062]); return F.solid([A, B, ...A.map((q, i) => { const j = (i + 1) % 4; return [q, A[j], B[j], B[i]]; })], {mat: 'madera', tint: dye2, ghost: true, ink: false}); };
    const QUE = {
      repisa: [1.15, () => [slab(1.1, .05, .24, 'mango', {at: [0, 1.5, .13], tint: '#a9743f'}), ...[-.42, .42].map(x => stick([x, 1.3, .03], [x, 1.5, .2], .035, 'mango', {tint: '#8a5a32'})), ...[-.36, -.1, .14, .38].map((x, i) => lathe([[.05, 1.55, i % 2 ? 'barro' : 'vidrio'], [.075, 1.6], [.065, 1.68], [.035, 1.72], [0, 1.72]], {at: [x, 0, .13], n: 7, turns: 1, tint: ['#ffffff', '#b8d0a8', '#f0d8b8', '#a8c0d0'][(i + seed) % 4], ink: [0]}))]],
      hierbas: [1.0, () => [stick([-.5, 1.95, .1], [.5, 1.95, .1], .022, 'soga'), ...[-.36, -.12, .13, .37].map((x, i) => slab(.15, .34 + (i % 2) * .08, .09, i % 2 ? 'heno' : 'hojas', {at: [x, 1.58 - (i % 2) * .08, .1], tint: ['#9fb070', '#ffffff', '#c8b080', '#a8b8d0'][(i + seed) % 4], ink: false}))]],
      perchero: [1.05, () => [slab(1, .1, .04, 'mango', {at: [0, 1.66, .03], tint: '#8a5a32'}), ...[-.36, 0, .36].map(x => stick([x, 1.7, .04], [x, 1.74, .15], .03, 'mango')), slab(.34, .86, .1, 'tela', {at: [-.36, .84, .11], tint: dye}), slab(.3, .2, .16, 'mimbre', {at: [.36, 1.5, .13]})]],
      tapiz: [1.25, () => [stick([-.62, 2.02, .05], [.62, 2.02, .05], .035, 'mango'), slab(1.1, 1.05, .02, 'tela', {at: [0, .97, .035], tint: dye2, ink: false}), slab(.98, .93, .03, 'tela', {at: [0, 1.03, .035], tint: dye}), aguja(.085, .42, 1.5), aguja(.3, .085, 1.5)]],
      sartenes: [.95, () => [slab(.9, .06, .035, 'hierro', {at: [0, 1.82, .03]}), ...[-.3, 0, .29].map((x, i) => lathe([[.0, 1.44, 'metal'], [.13 - i * .025, 1.45], [.15 - i * .025, 1.49]], {at: [x, 0, .09], n: 8, turns: 1, tint: ['#8a8f96', '#c98a5a', '#9aa0a6'][i], ink: [1]})), ...[-.3, 0, .29].map(x => stick([x, 1.5, .08], [x, 1.82, .06], .022, 'metal'))]],
      cuadro: [.75, () => [slab(.62, .5, .035, 'mango', {at: [0, 1.4, .025], tint: '#7a4a28'}), slab(.5, .38, .045, 'tela', {at: [0, 1.46, .025], tint: '#a9c0c4', ink: false}), slab(.5, .15, .05, 'tela', {at: [0, 1.46, .025], tint: '#7f9a58', ink: false}), slab(.12, .12, .055, 'tela', {at: [.1, 1.66, .025], tint: '#e8c46a', ink: false})]],
      vela: [.4, () => [slab(.2, .05, .18, 'mango', {at: [0, 1.5, .1]}), lathe([[.035, 1.55, 'tela'], [.035, 1.72], [0, 1.72]], {at: [0, 0, .1], n: 6, turns: 1, tint: '#fff3d0', ink: []})]]
    }, orden = seed % 2 ? ['repisa', 'perchero', 'hierbas', 'sartenes', 'cuadro', 'tapiz', 'vela'] : ['tapiz', 'repisa', 'sartenes', 'perchero', 'vela', 'hierbas', 'cuadro'];
    let k = seed % 3; for (let f = 0; f < floors; f++) { const base = y + f * high + .06, z1 = f ? DV : D, edge = [[-W, -D, 1, 0, 0], [W, -D, 0, 1, -E], [W, z1, -1, 0, PI], [-W, z1, 0, -1, E]], near = []; let left = f ? 4 : 5;
      for (const s of [2, 0, 1, 3]) { const [x0, z0, dx, dz, turn] = edge[s], long = dx ? W * 2 : z1 + D, busy = ocupa(f, s); let u = .35; while (u < long - .5 && left) { const kind = orden[k % orden.length], [w, make] = QUE[kind], low = {perchero: .8, tapiz: .95}[kind] || 1.28, hit = busy.find(b => b[0] < u + w && b[1] > u && b[2] > low); if (hit) { u = max(u + .1, hit[1] + .08); continue; } if (u + w > long - .3) { k++; if (w < .8) break; u += .2; continue; }
        const c = u + w / 2; put(make(), x0 + dx * c - (dz ? dz * .13 : 0), z0 + dz * c + (dx ? dx * .13 : 0), base, turn); left--; k++; u += w + .7 + r() * 1.2; } } }
    // Tapete junto a la mesa o la cama.
    for (const o of [mesa, alcoba]) if (o) { const w = o === mesa ? 2.1 : 1.15, d = o === mesa ? 1.7 : .8, c = o === mesa ? dye : one(r, ['#8c3f3a', '#5f7048', '#35505f']); const flat = (w, h, d, t, ink) => slab(w, h, d, 'tela', {tint: t, ink}); put([flat(w, .012, d, dye2, false), flat(w - .14, .016, d - .14, c, false), flat(w - .4, .019, d - .4, dye2, false), flat(w - .48, .022, d - .48, c, false), ...[-1, 0, 1].map(m => slab(.24, .026, .24, 'tela', {at: [m * w * .24, 0, 0], yaw: PI / 4, tint: dye2, ink: false}))], o.x, o.z, y + (o.floor || 0) * high + (o.floor ? .03 : .09), o.yaw || 0); }
    return out;
  }
  // ---- el plano: qué cuartos lleva una casa y qué hay en ellos
  /* uso: para qué es. tam: qué tan grande (chica, mediana, grande). Medidas en metros: frente × fondo. */
  const USOS = Object.freeze({
    casa: {chica: 'choza', mediana: 'sencilla', grande: 'doble'}, alta: {chica: 'alta', mediana: 'alta', grande: 'solar'}, rica: {chica: 'solar', mediana: 'solar', grande: 'solar'}, hilera: {chica: 'hilera', mediana: 'hilera', grande: 'hilera'}, granja: {chica: 'sencilla', mediana: 'doble', grande: 'doble'},
    tienda: {chica: 'tienda', mediana: 'tienda', grande: 'tienda'}, taller: {chica: 'taller', mediana: 'taller', grande: 'taller'}, almacen: {chica: 'almacen', mediana: 'almacen', grande: 'almacen'}, granero: {chica: 'granero', mediana: 'granero', grande: 'granero'}, establo: {chica: 'establo', mediana: 'establo', grande: 'establo'}, posada: {chica: 'posada', mediana: 'posada', grande: 'posada'}
  });
  // [frente mínimo, máximo, fondo mínimo, máximo]
  const MEDIDAS = Object.freeze({choza: [5.2, 6, 4.9, 5.4], sencilla: [6.6, 7.8, 5.6, 6.4], doble: [9.2, 10.6, 6.2, 7], alta: [6.8, 7.8, 5.8, 6.6], solar: [10.6, 12.4, 7.2, 8], hilera: [6, 6.8, 7.2, 8.6], tienda: [7.8, 8.8, 6.4, 7.2], taller: [7.8, 8.8, 6.4, 7.2], almacen: [8.4, 12, 6.8, 8.4], granero: [5.6, 9, 5.4, 7.6], establo: [6.6, 11, 5.2, 6]});
  const TELAS = ['#7d3f38', '#4d6480', '#5f7048', '#8a6a3c', '#6b4a6a', '#a0603a', '#3f6a68'];

  const PLANOS = {
    // Un cuarto para todo: la cama al fondo, el fuego del otro lado.
    choza({W, D, r, m, id, tela}) {
      return {floors: 1, doors: [{side: 2, at: .5 + m * .04}], windows: [{side: 2, at: .5 - .33}, {side: 2, at: .5 + .33}, {side: m > 0 ? 3 : 1, at: .5}], hogar: fuego(W, D, -m, -.05), furnish: [cama(m * (W - .68), -D + 1.2, 0, tela()), {kind: 'table', x: -m * .1, z: -D + 1.5, w: 1}, {kind: 'stool', x: -m * .1, z: -D + 2.35, yaw: PI}, {kind: 'estante', x: -m * .35, z: -D + .36, w: 1.1, despensa: true}, {kind: 'baul', x: m * (W - .5), z: .75, yaw: -m * E}, ...agua(id, m * (W - .62), D - .72, m)]};
    },
    sencilla({W, D, r, m, id, tela}) {
      const dos = r() < .5; return {floors: 1, doors: [{side: 2, at: r.between(.44, .56)}], windows: [{side: 2, at: .16}, {side: 2, at: .84}, {side: 1, at: .5}, {side: 3, at: .5}, {side: 0, at: .5}], hogar: fuego(W, D, -m, .34), furnish: [cama(m * (W - .65), -D + 1.2, 0, tela()), cama(dos ? m * (W - 1.95) : -m * (W - .65), -D + 1.2, 0, tela()), {kind: 'table', x: -m * .25, z: -.1, w: 1.2}, {kind: 'stool', x: -m * .25 - 1, z: -.1, yaw: E}, {kind: 'stool', x: -m * .25 + 1, z: -.1, yaw: -E}, {kind: 'estante', x: dos ? -m * (W - 1.35) : 0, z: -D + .36, w: 1.3, despensa: true}, {kind: 'baul', x: m * (W - .5), z: .55, yaw: -m * E}, ...agua(id, m * (W - .68), D - .78, m)]};
    },
    // Dos cuartos: donde se vive y donde se duerme.
    doble({W, D, r, m, id, tela}) {
      const p = m * (W - 3.5), c = (p - m * W) / 2, bx = [m * (W - .66), p + m * .78]; return {floors: 1, doors: [{side: 2, at: .5 + c / (2 * W) * -1}], windows: [{side: 2, at: .5 - (c - m * 1.9) / (2 * W)}, {side: 2, at: .5 - (c + m * 1.9) / (2 * W)}, {side: 2, at: .5 - (p + m * 1.3) / (2 * W)}, {side: m > 0 ? 1 : 3, at: .5}, {side: 0, at: .5 + (c + m * .9) / (2 * W)}, {side: 0, at: .5 + (p + m * 1.75) / (2 * W)}], hogar: fuego(W, D, -m, 0),
        tabiques: [{a: [p, -D + .12], b: [p, D - .12], doors: [{at: D - .12 + .55, w: 1.05}]}], furnish: [cama(bx[0], -D + 1.2, 0, tela()), cama(bx[1], -D + 1.2, 0, tela()), cama(bx[0], D - 1.2, 0, tela(), PI), {kind: 'baul', x: p + m * 1.9, z: D - .5, yaw: PI}, {kind: 'table', x: c - m * .1, z: -.35, w: 1.5}, {kind: 'banca', x: c - m * .1, z: .5, w: 1.4, yaw: PI}, {kind: 'stool', x: c - m * .1 - .4, z: -1.15}, {kind: 'stool', x: c - m * .1 + .4, z: -1.15}, {kind: 'mostrador', x: -m * (W - 1.15), z: -D + .48, w: 1.5, d: .55}, {kind: 'estante', x: p - m * .95, z: -D + .36, w: 1.4, despensa: true}, ...agua(id, -m * (W - .68), D - .78, -m)]};
    },
    // De dos pisos: abajo se vive, arriba se duerme. La escalera va siempre al fondo, a la derecha.
    alta({W, D, r, id, tela, v}) {
      return {floors: 2, vuelo: v, doors: [{side: 2, at: r.between(.44, .56)}], windows: [{side: 2, at: .17}, {side: 2, at: .83}, {side: 2, at: .27, floor: 1}, {side: 2, at: .73, floor: 1}, {side: 1, at: .62, floor: 1}, {side: 3, at: .5, floor: 1}, {side: 1, at: .62}], furnish: [{kind: 'table', x: .5, z: .15, w: 1.2}, {kind: 'stool', x: -.5, z: .15, yaw: E}, {kind: 'stool', x: 1.5, z: .15, yaw: -E}, {kind: 'estante', x: -W + .36, z: -D + 1.5, yaw: E, w: 1.5, despensa: true}, ...agua(id, W - .68, D - .8, 1), cama(-W + .66, -D + 1.25, 1, tela()), cama(W - .66, D + v - 1.2, 1, tela(), PI), cama(W - 1.95, D + v - 1.2, 1, tela(), PI), {kind: 'estante', x: -W + .36, z: D + v - 1.1, yaw: E, w: 1.2, floor: 1}, {kind: 'baul', x: -W + 1.9, z: D + v - .5, yaw: PI, floor: 1}]};
    },
    // Casa de gente con dinero: sala, cocina y dos alcobas.
    solar({W, D, r, id, tela, v}) {
      const p = -W + 3.9, q = .4, z1 = -D + 1.36; return {floors: 2, high: 2.9, vuelo: v, doors: [{side: 2, at: .5 - (W + p) / 2 / (2 * W), w: 1.35, h: 2.25}], windows: [{side: 2, at: .14}, {side: 2, at: .5 - ((W + p) / 2 - 2.1) / (2 * W)}, {side: 2, at: .5 + (W - 1.95) / (2 * W)}, {side: 1, at: .62}, {side: 3, at: .32}, ...[.13, .37, .63, .87].map(at => ({side: 2, at, floor: 1})), {side: 1, at: .62, floor: 1}, {side: 3, at: .5, floor: 1}], hogar: {x: -W + .9, z: -D + 1.9, yaw: 0},
        tabiques: [{a: [p, -D + .12], b: [p, D - .12], doors: [{at: D + .7, w: 1.05}]}, {floor: 1, a: [q, z1], b: [q, D + v - .12], doors: [{at: D - .35, w: 1.05}]}, {floor: 1, a: [q, z1], b: [W - .12, z1], doors: []}],
        furnish: [{kind: 'mostrador', x: -W + 2.5, z: -D + .48, w: 1.7, d: .55}, {kind: 'estante', x: -W + .36, z: .55, yaw: E, w: 1.6, despensa: true}, ...agua(id, -W + .7, D - .8, -1), {kind: 'table', x: p + 2.3, z: -.2, w: 2, d: .9}, {kind: 'banca', x: p + 2.3, z: -1.1, w: 1.8, respaldo: true}, {kind: 'banca', x: p + 2.3, z: .72, w: 1.8, yaw: PI}, {kind: 'estante', x: W - .36, z: .9, yaw: -E, w: 1.4}, {kind: 'baul', x: W - .5, z: D - .9, yaw: -E},
          {...cama(W - 1.5, D + v - 1.22, 1, '#7d3f38', PI), w: 1.5}, {kind: 'estante', x: W - 2.9, z: z1 + .36, w: 1.3, floor: 1}, {kind: 'baul', x: q + .55, z: D + v - .6, yaw: E, floor: 1}, cama(-W + .66, D + v - 1.2, 1, tela(), PI), cama(-W + .66, -D + 1.2, 1, tela()), {kind: 'baul', x: -W + .55, z: .2, yaw: E, floor: 1}, {kind: 'table', x: q - 1.3, z: D + v - .75, w: 1.2, floor: 1}, {kind: 'stool', x: q - 1.3, z: D + v - 1.6, floor: 1}]};
    },
    // De ciudad: angosta, honda y pegada a las de junto. Abajo puede haber una tienda.
    hilera({W, D, r, id, tela, pisos, negocio}) {
      const n = clamp(pisos || 3, 2, 4), arriba = Array.from({length: n - 1}, (_, i) => i + 1); return {floors: n, high: 2.6, doors: [{side: 2, at: .26}], windows: [{side: 2, at: .67, w: negocio ? 1.5 : 1.05, h: negocio ? 1.2 : 1.05}, {side: 0, at: .3}, ...arriba.flatMap(floor => [{side: 2, at: .27, floor}, {side: 2, at: .73, floor}, {side: 0, at: .24, floor}])], hogar: {x: W - .9, z: .45, yaw: PI},
        furnish: [...(negocio ? [{kind: 'mostrador', x: -W + 1.9, z: 1.2, w: 2, vende: negocio, tienda: id}, {kind: 'sitio', name: id + '.mostrador', x: -W + 1.9, z: .5, yaw: 0}, {kind: 'sitio', name: id + '.frente', x: -W + 1.9, z: 2.1, yaw: PI}, {kind: 'estante', x: -W + .36, z: -.5, yaw: E, w: 1.4, trae: 'botellas'}] : [{kind: 'table', x: -W + 2.2, z: 1.3, w: 1.2}, {kind: 'stool', x: -W + 2.2, z: 2.1, yaw: PI}, {kind: 'stool', x: -W + 2.2, z: .55}, {kind: 'estante', x: -W + .36, z: -.5, yaw: E, w: 1.4}]), {kind: 'estante', x: -W + .36, z: -D + 1.5, yaw: E, w: 1.3, despensa: true}, ...agua(id, -W + .66, D - .7, -1),
          ...arriba.flatMap(f => [cama(W - .66, D - 1.2, f, tela(), PI), f % 2 ? cama(W - 1.95, D - 1.2, f, tela(), PI) : {kind: 'table', x: W - 2.1, z: D - .7, w: 1, floor: f}, {kind: 'estante', x: -W + .36, z: D - 1.4, yaw: E, w: 1.3, floor: f}, {kind: 'baul', x: -W + .5, z: .1, yaw: E, floor: f}])]};
    },
    tienda(k) { const {W, D, id, tela, v, negocio} = k; return {floors: 2, vuelo: v, doors: [{side: 2, at: .7}], windows: [{side: 2, at: .3, w: 1.3}, {side: 1, at: .76}, {side: 2, at: .28, floor: 1}, {side: 2, at: .72, floor: 1}, {side: 3, at: .5, floor: 1}, {side: 1, at: .62, floor: 1}], furnish: [{kind: 'mostrador', x: W - 2.5, z: .55, w: 2.6, ...(negocio && {vende: negocio, tienda: id})}, {kind: 'estante', x: -W + .38, z: -D + 1.6, yaw: E, w: 1.8, trae: 'botellas'}, {kind: 'estante', x: W - .36, z: D - 1.2, yaw: -E, w: 1.5, despensa: true}, ...agua(id, -W + .62, .2, -1), {kind: 'sitio', name: id + '.mostrador', x: W - 2.5, z: -.3, yaw: 0}, {kind: 'sitio', name: id + '.frente', x: W - 2.5, z: 1.5, yaw: PI}, ...alcoba(k)]}; },
    taller(k) { const {W, D, id, v} = k; return {floors: 2, vuelo: v, doors: [{side: 2, at: .66, w: 1.4}], windows: [{side: 2, at: .26, w: 1.3}, {side: 1, at: .7}, {side: 2, at: .28, floor: 1}, {side: 2, at: .72, floor: 1}, {side: 3, at: .5, floor: 1}, {side: 1, at: .62, floor: 1}], furnish: [{kind: 'banco_taller', x: W - 2.3, z: D - .6, w: 2, yaw: PI}, {kind: 'sitio', name: id + '.banco', x: W - 2.3, z: D - 1.35, yaw: 0}, {kind: 'herramientas', x: W - .25, z: .4, yaw: -E, trae: ['martillo', 'hacha']}, {kind: 'estante', x: -W + .38, z: -D + 1.6, yaw: E, w: 1.6, trae: 'herreria'}, {kind: 'crate', x: .6, z: .2, s: .7, yaw: .2}, ...agua(id, -W + .62, .2, -1), {kind: 'estante', x: -W + 1.9, z: -D + .36, w: 1.1, despensa: true}, ...alcoba(k)]}; },
    almacen({W, D, id, r}) { const n = floor((W * 2 - 2) / 1.9); return {floors: 1, high: 3.5, chimney: false, doors: [{side: 2, at: .5, w: 1.8, h: 2.6}], windows: [{side: 2, at: .16, y: 1.9, h: .7, w: .8}, {side: 2, at: .84, y: 1.9, h: .7, w: .8}, {side: 1, at: .5, y: 1.9, h: .7, w: .8}, {side: 3, at: .5, y: 1.9, h: .7, w: .8}], furnish: [...Array.from({length: n}, (_, i) => ({kind: i % 3 === 2 ? 'toneles' : 'estante', x: (i - (n - 1) / 2) * 1.9, z: -D + (i % 3 === 2 ? .6 : .4), w: 1.6, trae: 'botellas'})), ...[-1, 1].flatMap(m => [{kind: 'crate', x: m * (W - .75), z: .9, s: .85, yaw: .1 * m}, {kind: 'crate', x: m * (W - .8), z: -.15, s: .7, yaw: -.2 * m}, {kind: m > 0 ? 'barrel' : 'costal', x: m * (W - .7), z: D - .9}, {kind: 'costal', x: m * (W - 1.5), z: D - .7, yaw: m}]), {kind: 'sitio', name: id + '.mostrador', x: 0, z: -.2, yaw: 0}, {kind: 'sitio', name: id + '.frente', x: 0, z: 1.4, yaw: PI}]}; },
    granero({W, D, id}) { return {floors: 1, high: 3.1, chimney: false, doors: [{side: 2, at: .5, w: 1.9, h: 2.5}], windows: [{side: 1, at: .5, y: 1.7, h: .7, w: .75}, {side: 3, at: .5, y: 1.7, h: .7, w: .75}], furnish: [...[[-1, 0], [-1, 1], [-1, 2]].map(([m, i]) => ({kind: 'paca', x: m * (W - .75), z: -D + .55 + i * .68})), {kind: 'paca', x: -(W - .75), z: -D + .85, y: .51, yaw: .06}, {kind: 'heno', x: W - 1.25, z: -D + 1.25, r: .95}, {kind: 'costal', x: W - .7, z: .5, trae: 'raciones'}, {kind: 'costal', x: W - .65, z: 1.2, yaw: .6, trae: 'raciones'}, {kind: 'barrel', x: -(W - .6), z: D - .7}, {kind: 'sitio', name: id + '.heno', x: W - 1.3, z: .05, yaw: PI}, {kind: 'sitio', name: id + '.grano', x: W - 1.6, z: .85, yaw: E}]}; },
    /* Establo: el frente abierto, un pesebre por animal y el pasillo por delante. Cada lugar queda en <id>.pesebre1, 2… y la comida en <id>.comedero1, 2… */
    establo({W, D, id, lugares}) {
      const n = lugares, w = (W * 2 - .5) / n, x = i => -W + .25 + w * (i + .5), rough = {mat: 'tabla', tint: '#9a7048'}; return {floors: 1, high: 2.8, chimney: false, doors: Array.from({length: n}, (_, i) => ({side: 2, at: .5 - x(i) / (2 * W), w: min(1.9, w - .5), h: 2.35, leaf: false})), windows: Array.from({length: n}, (_, i) => ({side: 0, at: .5 + x(i) / (2 * W), y: 1.5, h: .6, w: .7})),
        furnish: [...Array.from({length: n - 1}, (_, i) => ({kind: 'block', x: -W + .25 + w * (i + 1), z: -D / 2 + .1, w: .1, h: 1.25, d: D - .3, ...rough})), ...Array.from({length: n}, (_, i) => [{kind: 'abrevadero', x: x(i) + w * .14, z: -D + .5}, {kind: 'heno', x: x(i) - w * .32, z: -D + .5, r: .36}, {kind: 'sitio', name: id + '.pesebre' + (i + 1), x: x(i), z: -D + 1.9, yaw: PI}, {kind: 'sitio', name: id + '.comedero' + (i + 1), x: x(i), z: .45, yaw: PI}]).flat(), {kind: 'costal', x: W - .55, z: D - .55, trae: 'raciones'}, {kind: 'sitio', name: id + '.entrada', x: x(0), z: D - .9, yaw: PI}]};
    }
  };
  function cama(x, z, f, tint, yaw = 0) { return {kind: 'cama', x, z, yaw, tint, ...(f && {floor: f})}; }
  const fuego = (W, D, m, k) => ({x: m * (W - .9), z: D * k, yaw: m > 0 ? PI : 0}), agua = (id, x, z, m) => [{kind: 'tinaja', x, z}, {kind: 'sitio', name: id + '.agua', x: x - m * .72, z, yaw: m * E}];
  function alcoba({W, D, v, tela}) { return [cama(-W + .66, -D + 1.25, 1, tela()), cama(-W + 1.98, -D + 1.25, 1, tela()), {kind: 'table', x: .8, z: 1.2, w: 1.1, floor: 1}, {kind: 'stool', x: -.15, z: 1.2, floor: 1, yaw: E}, {kind: 'stool', x: 1.75, z: 1.2, floor: 1, yaw: -E}, {kind: 'estante', x: W - .36, z: .5, yaw: -E, w: 1.4, floor: 1}, {kind: 'baul', x: -W + 1.9, z: D + v - .5, yaw: PI, floor: 1}]; }

  // Ninguna ventana da contra un mueble alto, el fuego, la escalera, un tabique ni la casa de junto.
  function ventanas(p, W, D, T, clima, pegada) {
    const z = f => D + (f ? p.vuelo || 0 : 0), small = clima === 'nieve' ? {w: .8, h: .9, y: 1.02} : clima === 'calor' ? {w: .84, h: 1, y: 1} : {}, pos = (o, f) => { const l = o.side % 2 ? z(f) + D : W * 2, u = o.at * l; return [u, l]; };
    return p.windows.map(o => ({...small, ...o})).filter(o => {
      if (pegada.includes(o.side)) return false; const f = o.floor || 0, [u, l] = pos(o, f), r = (o.w || .95) / 2, high = o.y > 1.4; if (u - r < .32 || u + r > l - .32) return false;
      const along = (a, b) => o.side === 0 ? a + W : o.side === 1 ? b + D : o.side === 2 ? W - a : z(f) - b, gap = (a, b) => o.side === 0 ? b + D : o.side === 1 ? W - a : o.side === 2 ? z(f) - b : a + W;
      if (!f && p.doors.some(d => d.side === o.side && abs(d.at * l - u) < (d.w || 1.15) / 2 + r + .28)) return false;
      if (p.floors > 1 && !(o.side % 3 === 2) && (o.side === 0 && u > l - 4.7 || o.side === 1 && u < 1.5)) return false;
      if (p.chimney !== false) { const g = p.hogar || {x: -W + .9, z: D * .45}; if (gap(g.x, g.z) < 1.4 && abs(along(g.x, g.z) - u) < r + .75) return false; }
      if ((p.tabiques || []).some(q => (q.floor || 0) === f && [q.a, q.b].some(e => gap(...e) < .5 && abs(along(...e) - u) < r + .2))) return false;
      return !p.furnish.some(q => /^(estante|herramientas|biombo)$/.test(q.kind) && (q.floor || 0) === f && gap(q.x, q.z) < .7 && abs(along(q.x, q.z) - u) < r + (q.w || 1) / 2 + .05 && !high);
    }).map(o => p.floors > 1 && p.furnish.some(q => q.floor === (o.floor || 0)) ? o : o);
  }

  /* Una casa completa. Solo hace falta id; lo demás tiene su valor de siempre.
   * seed: qué casa es · uso y tam: USOS · clima: nieve, templado, calor o costa · cultura: CULTURAS · pueblo: para que las de un mismo lugar se parezcan · n: su número en el pueblo
   * frente, fondo: lo más que cabe en el lote · pisos · pegada: lados contra otra casa (1 derecha y 3 izquierda, vistas desde el fondo) · suelo(x, z): la altura del terreno.
   * Devuelve {ok, casa, things, puntos, camas, puerta, huella}; si no cabe o el suelo no da, {ok: false, reason}. */
  function arma({id, seed = 1, uso = 'casa', tam = 'mediana', clima = 'templado', cultura = CLIMA[clima], pueblo = 'lumen', n = seed, x = 0, z = 0, yaw = 0, y, frente = Infinity, fondo = Infinity, pisos, pegada = [], lugares = 3, negocio = null, suelo = null, traje: puesto = {}} = {}) {
    const fail = reason => ({ok: false, reason}); if (typeof id !== 'string' || !id || !USOS[uso] || !USOS[uso][tam] || !CULTURAS[cultura]) return fail('datos');
    const r = F.dice('plano·' + seed + '·' + uso + '·' + tam), m = r() < .5 ? 1 : -1; let kind = USOS[uso][tam], base;
    if (kind === 'posada') { const B = tavern(); base = clima === 'nieve' ? B.refugio(id) : B.meson(id, {chico: tam === 'chica', guest: tam !== 'chica'}); }
    else {
      // Del plano que tocaba se baja al que sí quepa.
      const menos = {solar: 'alta', doble: 'sencilla', sencilla: 'choza', alta: 'choza', tienda: 'hilera', taller: 'hilera'}; while (MEDIDAS[kind][0] > frente || MEDIDAS[kind][2] > fondo) { kind = menos[kind]; if (!kind) return fail('no cabe'); }
      const [w0, w1, d0, d1] = MEDIDAS[kind], grow = {chica: .15, mediana: .5, grande: .85}[tam], size = (a, b, top) => round(min(top, a + (b - a) * clamp(grow + (r() - .5) * .5, 0, 1)) * 10) / 10; let w = size(w0, w1, frente), d = size(d0, d1, fondo); const puestos = clamp(round(lugares), 1, 6); if (kind === 'establo') { w = round(min(frente, puestos * 2.2 + .5) * 10) / 10; if (w < puestos * 1.9 + .5) return fail('no cabe'); }
      const W = w / 2, D = d / 2, t0 = floor(r() * TELAS.length); let t = 0; const v = pegada.length || kind === 'hilera' ? 0 : one(r, [0, .3, .45, .55]);
      base = {w, d, ...PLANOS[kind]({W, D, r, m, id, v, pisos, negocio, lugares: puestos, tela: () => TELAS[(t0 + 3 * t++) % TELAS.length]})};
    }
    if (base.floors > 1 && !/^(posada|solar)$/.test(kind)) { const W = base.w / 2, a = W - 4.15, b = W - .14; base.furnish.push({kind: 'baranda', x: (a + b) / 2, z: -base.d / 2 + 1.24, w: b - a, floor: base.floors - 1}); }
    const floors = base.floors || 1, T = {...traje({pueblo, n, clima, cultura, uso, floors, seed}), ...puesto}, extra = {};
    if (/^(establo|granero|almacen)$/.test(kind)) { const campo = cultura === 'llano' ? 'adobe' : cultura === 'norte' ? 'tronco' : 'tabla'; Object.assign(T, {muro: [kind === 'almacen' && cultura !== 'costa' ? 'piedra' : campo], flores: false, vidrio: false, adentro: false}, campo === 'tabla' && {cal: one(r, ['#b9a184', '#a98a68', '#b0998a', '#9c5a44'])}); if (T.techo === 'azotea') Object.assign(T, {techo: 'canal', pitch: .48, tinte: CULTURAS.llano.tinte.canal[n % 3]}); }
    if (kind === 'posada' && T.techo === 'azotea') Object.assign(T, {techo: 'canal', pitch: .46, tinte: CULTURAS.llano.tinte.canal[n % 3]});
    if (kind === 'hilera') T.muro = T.muro.map(m => m === 'tronco' ? 'entramado' : m); // en la ciudad nadie levanta tres pisos de troncos
    if (base.w > 9.5) T.corte = min(T.corte, .45); if (pegada.length) T.corte = 0;
    extra.cumbre = kind === 'hilera' && T.techo !== 'azotea' && r() < .6 ? 'z' : base.cumbre || 'x'; if (base.d > 7.4 && T.pitch > .9 && extra.cumbre === 'x') T.pitch = .9; if (extra.cumbre === 'z') T.corte = 0;
    extra.buhardas = T.techo === 'azotea' || T.corte || extra.cumbre === 'z' || floors < 2 || T.pitch < .6 ? [] : base.buhardas || (r() < .55 ? base.w > 9 ? [.26, .74] : [[.5], [.28, .72]][floor(r() * 2)] : []);
    T.zaguan = floors === 1 && !T.corte && extra.cumbre === 'x' && !/^(establo|granero|almacen|choza)$/.test(kind) && T.techo !== 'azotea' && r() < .45; if (kind === 'solar') Object.assign(T, {remate: T.remate || 'lucero'});
    // El suelo: el piso queda al ras del punto más alto y el pie baja hasta el más bajo.
    let piso = y, hondo = 0; if (suelo) { const W = base.w / 2, D = base.d / 2; let lo = Infinity, hi = -Infinity; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const [u, v] = F.turned((i / 3 - 1) * (W + .1), (j / 3 - 1) * (D + .1), yaw), g = suelo(x + u, z + v); if (!Number.isFinite(g)) return fail('suelo'); lo = min(lo, g); hi = max(hi, g); } if (hi - lo > 1.9) return fail('pendiente'); piso ??= hi + .04; hondo = piso - lo + .3; }
    const casa = {...base, ...extra, kind: 'casa', id, uso, plano: kind, x, z, yaw, seed, pitch: T.pitch, tone: T.cal, roof: T.tinte, table: false, traje: T, pegada, ...(piso !== undefined && {y: piso}), ...(hondo > .6 && {hondo}), windows: kind === 'posada' ? base.windows : ventanas({...base, floors}, base.w / 2, base.d / 2, T, clima, pegada)};
    for (const k of Object.keys(casa)) if (casa[k] === undefined) delete casa[k];
    const at = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; }, things = [casa], W = casa.w / 2, D = casa.d / 2;
    // La granja lleva su granero pegado, más bajo, del lado contrario al fuego.
    if (uso === 'granja' && !pegada.length && 2 * W + 5.8 <= frente) { const g = casa.hogar?.x > 0 ? -1 : 1, side = g > 0 ? 1 : 3, o = arma({id: id + '.granero', seed: seed + 7, uso: 'granero', tam: 'chica', clima, cultura, pueblo, n, yaw, y: piso, frente: 5.8, fondo: casa.d - .5, pegada: [4 - side]}), q = o.ok && at(g * (W + o.casa.w / 2 + .01), -.1); if (o.ok) { casa.pegada = [side]; casa.windows = casa.windows.filter(v => v.side !== side); things.push({...o.casa, x: q[0], z: q[1], ...(hondo > .6 && {hondo}), high: 2.5, doors: [{side: 2, at: .5, w: 1.6, h: 2.2}], windows: [], traje: {...o.casa.traje, techo: T.techo, tinte: T.tinte, pitch: max(.5, T.pitch - .12), corte: 0}}); } }
    const puntos = {}; for (const t of things) for (const f of t.furnish || []) if (f.kind === 'sitio') { const [u, v] = F.turned(f.x, f.z, yaw); puntos[f.name] = {at: [t.x + u, t.z + v], yaw: yaw + (f.yaw || 0), floor: f.floor || 0}; }
    const d0 = casa.doors[0], dx = d0.side === 2 ? W - d0.at * casa.w : 0, ancho = things.length > 1 ? [-W - (casa.pegada[0] === 3 ? things[1].w : 0), W + (casa.pegada[0] === 1 ? things[1].w : 0)] : [-W, W];
    return {ok: true, casa, things, puntos, camas: (casa.furnish || []).filter(f => f.kind === 'cama').reduce((a, f) => a + (f.w > 1.3 ? 2 : 1), 0), puerta: {at: at(dx, D + .9), yaw}, huella: {w: ancho[1] - ancho[0], d: casa.d + (casa.vuelo || 0), x: ancho, z: [-D - .5, D + (casa.vuelo || 0) + 1.5]}};
  }
  return {arma, visteLugar, USOS, MEDIDAS, TECHOS, MUROS, CULTURAS, CLIMA, mano, traje, viste, trim, lado, fachada, pared, vidriera, calado, cortina, jardinera, techo, azotea, tiro, zaguan, gradas, adentro};
});
