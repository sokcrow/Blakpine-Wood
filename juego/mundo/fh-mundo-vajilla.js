/* Lumen · mundo sin cuadrícula — la vajilla: platos con su comida, tazas con su bebida, quién las sirve y cómo se come de ellas.
 * Cada asiento con mesa tiene su lugar puesto (mesa): el plato al frente y la taza del lado de la orilla, donde quien atiende alcanza a rellenarla.
 * En la posada, el plato sale de la barra en una charola; en casa, cada quien pone el suyo. Lo que se come y se bebe baja de verdad.
 * order(), lay() y create() son puros; draw() dibuja. fh-mundo-cuerpo pide aquí adónde va cada mano (arm) y avisa dónde quedó (settle). */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(root, node ? require('./fh-mundo-cosas.js') : root.FHMundoCosas, node ? require('./fh-mundo-oficios.js') : root.FHMundoOficios, node ? require('./fh-mundo-gesto.js') : root.FHMundoGesto));
  if (node) module.exports = api;
  root.FHMundoVajilla = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root, C, O, Gesto) {
  'use strict';
  const {sin, cos, min, max, abs, hypot, floor, ceil, round, PI} = Math, {lathe, slab, stick, put} = C;
  const sat = v => min(1, max(0, v)), ease = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, k) => a + (b - a) * k, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), mul = (a, k) => a.map(v => v * k), nrm = a => { const l = hypot(...a) || 1; return a.map(v => v / l); };

  // ---------------------------------------------------------------- los diseños
  // En lo plano y chico el trazo va solo en la orilla de arriba: con las doce aristas se vería puro negro.
  const rim = s => { const i = s.planes.findIndex(P => P[1] > .8), f = s.faces[i] || []; s.edges = f.map((p, k) => [p, f[(k + 1) % f.length]]); return s; }, board = (...a) => rim(slab(...a));
  // Trastes vacíos. En y = 0 la mesa; +z hacia quien come.
  const TRASTE = {
    // Cuenco de barro con la orilla vidriada y escurrida: el de La Nutria.
    cuenco: (glaze = '#2f8f8a') => [lathe([[.052, 0, 'barro'], [.060, .012], [.104, .046], [.118, .072, 'metal'], [.124, .080], [.110, .080], [.098, .058, 'barro'], [.050, .024], [0, .022]], {n: 14, turns: 1, tint: '#f0d8c0', ink: [0, 4]}), ...[0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * 2 * PI + .3, l = .018 + (i * 7 % 4) * .006; return stick([sin(a) * .119, .076, cos(a) * .119], [sin(a) * (.119 - l * .55), .076 - l, cos(a) * (.119 - l * .55)], .020, 'metal', {h: .008, tint: glaze, ink: false}); }), lathe([[.117, .070, 'metal'], [.126, .081], [.109, .082], [.105, .070]], {n: 14, turns: 1, tint: glaze, ink: []})],
    // Plato de peltre golpeado.
    peltre: () => [lathe([[.080, 0, 'metal'], [.096, .006], [.142, .020], [.150, .026], [.140, .028], [.098, .014], [0, .012]], {n: 16, turns: 2, tint: '#d9e0e6', ink: [0, 3]})],
    // Tabla de una pieza, con mango y su muesca.
    tabla: (tint = '#e8c79a') => [board(.30, .020, .18, 'mango', {top: 'mango', tint}), board(.09, .018, .055, 'mango', {at: [.185, .001, 0], tint}), slab(.022, .020, .022, 'fierro', {at: [.208, .001, 0], ink: false}), slab(.012, .022, .182, 'corte', {at: [-.150, 0, 0], tint: '#c08a54', ink: false})],
    // Plato hondo de madera torneada.
    madera: (tint = '#c98e58') => [lathe([[.070, 0, 'mango'], [.085, .010], [.138, .024], [.145, .034], [.134, .034], [.094, .018], [0, .016]], {n: 14, turns: 2, tint, ink: [0, 3]})],
    // Escudilla de dos orejas de las tierras altas.
    escudilla: () => [lathe([[.045, 0, 'mango'], [.052, .010], [.100, .040], [.110, .064], [.100, .066], [.086, .040], [0, .024]], {n: 12, turns: 2, tint: '#a8713f', ink: [0, 3]}), ...[-1, 1].flatMap(m => [board(.062, .014, .058, 'mango', {at: [m * .132, .050, 0], tint: '#a8713f'}), slab(.018, .016, .030, 'laton', {at: [m * .146, .0495, 0], ink: false})])],
    // Ollita de fierro de tres patas sobre su tablita.
    ollita: () => [board(.20, .014, .20, 'mango', {tint: '#8f6238', yaw: PI / 4}), ...[0, 1, 2].map(i => { const a = i / 3 * 2 * PI; return stick([sin(a) * .060, .040, cos(a) * .060], [sin(a) * .074, .014, cos(a) * .074], .016, 'fierro', {ink: false}); }), lathe([[.030, .030, 'fierro'], [.090, .046], [.106, .080], [.094, .110], [.108, .118], [.096, .120], [.088, .100], [0, .090]], {n: 12, turns: 1, tint: '#9aa2ae', ink: [1, 4]}), ...[-1, 1].map(m => slab(.028, .010, .034, 'fierro', {at: [m * .116, .100, 0], tint: '#9aa2ae', ink: false}))],
    molde: () => [lathe([[.090, 0, 'barro'], [.112, .040], [.122, .044], [.108, .046], [.095, .014, 'barro'], [0, .012]], {n: 14, turns: 1, tint: '#e0a070', ink: [0, 2]})]
  };
  const flat = (r, y, tint, cell = 'tela', n = 12) => lathe([[r, y, cell], [0, y + .002]], {n, turns: 1, tint, ink: []}), dome = (r, y, h, tint, cell = 'tela', n = 8) => lathe([[r, y, cell], [r * .78, y + h * .62], [0, y + h]], {n, turns: 1, tint, ink: []}), bit = (x, y, z, s, tint, cell = 'cuero', yaw = 0) => slab(s, s * .62, s * .8, cell, {at: [x, y, z], yaw, tint, ink: false}), sprig = (x, y, z, s = .03, n = 3) => Array.from({length: n}, (_, i) => slab(s, .004, s * .42, 'hojas', {at: [x + sin(i * 2.2) * s * .4, y + i * .003, z + cos(i * 2.2) * s * .4], yaw: i * 2.2, tint: '#c8f08a', ink: false}));
  const spoonIn = (x, y, z, yaw, tint = '#d8a868') => [stick([x, y, z], [x + sin(yaw) * .13, y + .045, z + cos(yaw) * .13], .014, 'mango', {h: .009, tint, ink: false}), lathe([[0, 0, 'mango'], [.016, .004], [.017, .012], [0, .008]], {n: 7, turns: 1, tint, ink: []})].map((q, i) => i ? put([q], {x, y: y - .006, z})[0] : q);
  // El pan: hogaza partida, su miga y su corteza.
  const slice = (x, y, z, yaw, tip = 0) => put([slab(.074, .056, .018, 'pan', {tint: '#f0c488', ink: false}), slab(.060, .044, .020, 'tela', {at: [0, .006, 0], tint: '#ffe9bf', ink: false})], {x, y, z, yaw, tip});
  // Pescado por tramos: lo que ya se comió queda en espinas.
  function trout(y, left) {
    const L = .25, out = [], z0 = -L / 2, eaten = 1 - left, from = lerp(.24, .90, eaten), prof = [[0, 0], [.020, .06], [.034, .22], [.038, .45], [.026, .72], [.014, .90], [.012, 1]], at = t => { let i = 1; while (i < prof.length - 1 && prof[i][1] < t) i++; const a = prof[i - 1], b = prof[i]; return lerp(a[0], b[0], (t - a[1]) / (b[1] - a[1])); }, tramo = (a, b, cell, tint) => { const n = max(2, ceil((b - a) / .2)); return put([lathe([[0, a * L, cell], ...Array.from({length: n + 1}, (_, i) => { const t = lerp(a, b, i / n); return [max(.004, at(t)), t * L + (i ? 0 : .0004)]; }), [0, b * L + .0008]], {n: 8, turns: 1, tint, ink: []})], {tip: PI / 2, y: y + .030, z: z0}); };
    out.push(...tramo(0, .24, 'pez', '#e8c49a'), slab(.006, .010, .010, 'fierro', {at: [.022, y + .036, z0 + .035], ink: false}), slab(.006, .010, .010, 'fierro', {at: [-.022, y + .036, z0 + .035], ink: false}));
    if (from < .9) out.push(...tramo(eaten > .02 ? from : .24, .92, 'pez', '#e2a566'), ...[0, 1, 2].map(i => .40 + i * .16).filter(t => t > from).map(t => slab(.052, .004, .008, 'fierro', {at: [0, y + .030 + at(t) * .92, z0 + t * L], yaw: .5, tint: '#6a3a1c', ink: false})));
    if (eaten > .02) { out.push(stick([0, y + .024, z0 + .05], [0, y + .024, z0 + .92 * L], .009, 'costal', {tint: '#fff8ea', ink: false})); for (let t = .30; t < from; t += .085) out.push(slab(at(t) * 1.7, .006, .006, 'costal', {at: [0, y + .022, z0 + t * L], tint: '#fff8ea', ink: false})); }
    out.push(...[-1, 1].map(m => stick([0, y + .028, z0 + L * .92], [m * .034, y + .030, z0 + L * 1.10], .020, 'pez', {h: .008, tint: '#c98a54', ink: false}))); return out;
  }
  /* Los platos. eat: con qué se come; bites: en cuántos bocados se acaba; hot: echa vapor; piece: lo que va en la mano o en la cuchara. make(left): de 1 (servido) a 0 (vacío). */
  const PLATOS = {
    estofado: {name: 'Estofado de la casa', eat: 'cuchara', bites: 14, hot: true, top: .066, piece: '#8a4a22', make: k => [...TRASTE.cuenco(), ...(k > .05 ? [flat(lerp(.070, .102, k), lerp(.030, .062, k), '#9a5526')] : []), ...[[-.045, .02, '#7a4a30', 'cuero', .5], [.05, -.02, '#7a4a30', 'cuero', 1.2], [.01, .055, '#f07f2a', 'tela', .2], [-.02, -.05, '#f07f2a', 'tela', 2], [.045, .04, '#f2dca0', 'tela', .9], [-.06, -.025, '#f2dca0', 'tela', 1.9]].filter((v, i) => i < ceil(k * 6)).map(([x, z, t, c, a]) => bit(x * lerp(.7, 1, k), lerp(.022, .054, k), z * lerp(.7, 1, k), .030, t, c, a)), ...(k > .4 ? sprig(0, lerp(.03, .066, k), 0) : []), ...(k <= .05 ? spoonIn(.01, .03, .02, .9) : [])]},
    trucha: {name: 'Trucha del Vado a las brasas', eat: 'mano', bites: 12, top: .05, piece: '#f2c79a', make: k => [...TRASTE.tabla(), ...put(trout(.018, k), {yaw: PI / 2 - .18, x: -.01}), ...(k > .2 ? [lathe([[.024, .020, 'tela'], [.024, .030], [0, .031]], {n: 10, turns: 1, tint: '#f7d84a', ink: [1]})].flatMap(s => [...put([s], {x: .10, z: .058}), ...(k > .5 ? put([s], {x: .068, z: .070, y: .004}) : [])]) : []), ...sprig(-.10, .022, -.055, .036, 4)]},
    pastel: {name: 'Pastel de carne', eat: 'cuchara', bites: 12, hot: true, top: .06, piece: '#c07a30', make: k => { const n = 14, open = round(k * n) / n; return [...TRASTE.molde(), ...(k > .05 ? [lathe([[.100, .016, 'cuero'], [.100, .040, 'pan'], [.104, .052], [.070, .068], [0, .074]], {n, turns: 1, open, spin: .4, ink: [1, 2]}), ...[0, 1, 2].filter(i => i / 3 < open - .1).map(i => slab(.012, .004, .040, 'cuero', {at: [sin(.4 + .5 + i * 1.7) * .045, .069, cos(.4 + .5 + i * 1.7) * .045], yaw: .9 + i * 1.7, tint: '#7a4520', ink: false}))] : []), ...(open < 1 && k > .05 ? [flat(.092, .020, '#7d3a22')] : k <= .05 ? [flat(.06, .015, '#8a4a2a'), ...spoonIn(-.01, .024, .02, .8)] : [])]; }},
    tabla: {name: 'Tabla de queso, pan y manzana', eat: 'mano', bites: 9, top: .04, piece: '#f6cf5a', make: k => [...TRASTE.tabla('#d8a870'), ...(k > .12 ? put([lathe([[.075, 0, 'queso'], [.075, .044], [0, .045]], {n: 24, turns: 2, open: max(2, round(k * 7)) / 24, spin: -.4, ink: [0, 1]}), lathe([[.070, .002, 'queso'], [0, .043]], {n: 24, turns: 2, open: max(2, round(k * 7)) / 24, spin: -.4, tint: '#ffe9a0', ink: []})], {x: -.09, y: .020, z: -.045}) : []), ...(k > .3 ? slice(.035, .020, -.045, .3, -.25) : []), ...(k > .55 ? slice(.055, .020, -.020, .25, -.25) : []), ...(k > .75 ? slice(.075, .020, .005, .2, -.25) : []), ...(k > .45 ? put([lathe([[.012, 0, 'manzanas'], [.032, .014], [.034, .034], [.018, .050], [0, .046]], {n: 9, turns: 1, tint: '#ff8a70', ink: []}), stick([0, .045, 0], [.006, .062, 0], .005, 'mango', {ink: false})], {x: .055, y: .020, z: .055}) : [bit(.05, .020, .055, .018, '#f2dca0', 'tela')]), slab(.062, .004, .014, 'metal', {at: [-.035, .020, .062], yaw: .3, ink: false}), slab(.046, .010, .014, 'cuero', {at: [.017, .020, .078], yaw: .3, ink: false})]},
    pierna: {name: 'Pierna asada con col', eat: 'mano', bites: 13, hot: true, top: .06, piece: '#a4552a', make: k => [...TRASTE.peltre(), flat(.092, .015, '#8a4a22'), ...put([...(k > .04 ? [lathe([[0, 0, 'cuero'], [.030 * lerp(.45, 1, k), .012], [.050 * lerp(.35, 1, k), .055], [.040 * lerp(.4, 1, k), .098], [.014, .128], [0, .130]], {n: 9, turns: 1, tint: '#d98a4e', ink: []})] : []), stick([0, k > .04 ? .10 : .01, 0], [0, .180, 0], .017, 'costal', {tint: '#fff4dc', ink: false}), ...[-1, 1].map(m => dome(.012, 0, .014, '#fff4dc', 'costal', 6)).flatMap((s, i) => put([s], {x: (i ? 1 : -1) * .009, y: .176}))], {tip: PI / 2 - .06, x: -.095, y: .046, z: -.012, yaw: 1.72}), ...(k > .25 ? put([dome(.042, 0, .036, '#d8f0a0', 'col', 9), dome(.030, .004, .040, '#eaffc0', 'col', 7)], {x: .020, y: .016, z: -.082}) : [flat(.022, .018, '#8fbf5a', 'col')])]},
    huevos: {name: 'Huevos con tocino', eat: 'mano', bites: 9, hot: true, top: .03, piece: '#ffe9bf', make: k => [...TRASTE.madera(), ...[[-.035, -.025], [.040, .010]].filter((v, i) => k > (i ? .1 : .5)).flatMap(([x, z]) => put([lathe([[.050, 0, 'tela'], [.044, .005], [0, .007]], {n: 9, turns: 1, tint: '#fffaf0', bump: .12, ink: [0]}), dome(.019, .006, .014, '#ffb01e')], {x, y: .017, z})), ...[0, 1].filter(i => k > .2 + i * .3).flatMap(i => [slab(.110, .007, .020, 'cuero', {at: [-.005, .018 + i * .001, .058 + i * .024], yaw: .12 - i * .22, tint: '#d8583e', ink: false}), slab(.108, .008, .006, 'tela', {at: [-.005, .018 + i * .001, .058 + i * .024], yaw: .12 - i * .22, tint: '#ffd8b8', ink: false})]), ...(k > .35 ? slice(.050, .022, -.072, .5, -.9) : []), ...(k <= .1 ? [flat(.03, .018, '#f0b040')] : [])]},
    avena: {name: 'Avena con miel y moras', eat: 'cuchara', bites: 12, hot: true, top: .056, piece: '#f0dfb6', make: k => [...TRASTE.escudilla(), ...(k > .05 ? [flat(lerp(.060, .094, k), lerp(.030, .056, k), '#f0dfb6'), ...[0, 1, 2, 3].map(i => slab(.030, .004, .012, 'tela', {at: [sin(i * 1.4) * .030, lerp(.031, .058, k), cos(i * 1.4) * .030], yaw: i * 1.4 + PI / 2, tint: '#e0932a', ink: false})), ...[[.045, -.030], [.058, -.008], [.040, -.006]].filter((v, i) => k > .3 + i * .2).map(([x, z]) => dome(.011, lerp(.031, .057, k), .014, '#6a2450', 'tela', 6)).flatMap((s, i) => put([s], {x: [.045, .058, .040][i], z: [-.030, -.008, -.006][i]}))] : spoonIn(.01, .03, .01, .7))]},
    caldo: {name: 'Caldo de cordero y cebada', eat: 'cuchara', bites: 14, hot: true, top: .106, piece: '#c8a050', make: k => [...TRASTE.ollita(), ...(k > .05 ? [flat(.088, lerp(.092, .106, k), '#c79a48'), ...[[-.03, .02, '#8a5638', 'cuero'], [.035, -.025, '#8a5638', 'cuero'], [.02, .04, '#f07f2a', 'tela'], [-.035, -.03, '#9ccf5a', 'tela'], [.05, .01, '#9ccf5a', 'tela']].filter((v, i) => i < ceil(k * 5)).map(([x, z, t, c], i) => bit(x, lerp(.088, .100, k), z, .024, t, c, i))] : spoonIn(0, .096, .02, .8))]},
    sopa: {name: 'Sopa de verduras', eat: 'cuchara', bites: 13, hot: true, top: .066, piece: '#8fae3e', make: k => [...TRASTE.cuenco('#c9852f'), ...(k > .05 ? [flat(lerp(.070, .102, k), lerp(.030, .062, k), '#93ad3c'), ...[[-.04, .02, '#f07f2a'], [.045, -.015, '#e8e0a0'], [.0, -.045, '#f07f2a'], [.02, .045, '#e8e0a0']].filter((v, i) => i < ceil(k * 4)).map(([x, z, t], i) => bit(x, lerp(.022, .055, k), z, .024, t, 'tela', i * 1.3)), ...(k > .5 ? sprig(-.01, .066, 0, .026) : [])] : spoonIn(.01, .03, .02, .9))]},
    hogaza: {name: 'Pan con mantequilla', eat: 'mano', bites: 8, top: .05, piece: '#ffe9bf', make: k => [...TRASTE.tabla('#c8955c'), ...(k > .15 ? put([lathe([[0, 0, 'pan'], [.044, .018], [.054, .070 * k + .02], [.044, .130 * k + .02, 'tela'], [0, .130 * k + .021]], {n: 9, turns: 1, tint: '#ffd9a4', ink: [3]})], {tip: PI / 2, yaw: PI / 2 - .2, x: -.125, y: .064, z: -.020}) : []), ...(k > .4 ? slice(.070, .020, .040, .5, -1.35) : []), slab(.044, .022, .032, 'tela', {at: [.085, .020, -.050], yaw: .2, tint: '#ffe37a', ink: false}), ...[0, 1, 2, 3].filter(i => k < .9 - i * .15).map(i => bit(.01 + sin(i * 2.6) * .05, .020, .03 + cos(i * 2.6) * .03, .009, '#e0a860', 'tela', i))]}
  };

  /* Las tazas. r, h: la boca; grip: a qué distancia del centro va la mano; drink: color y espuma. make(level): de 1 (llena) a 0. El asa mira hacia +x. */
  const BEBIDAS = {cerveza: ['Cerveza', '#dd9a2e', '#fff6de'], sidra: ['Sidra', '#f0c456', null], vino: ['Vino', '#7a1f3c', null], hidromiel: ['Hidromiel', '#f2b640', '#fff0c8'], tisana: ['Tisana caliente', '#a8662a', null], agua: ['Agua', '#5cc0d8', null]};
  const wet = (r, y0, y1, k, drink) => { const [, tone, foam] = BEBIDAS[drink] || BEBIDAS.agua, y = lerp(y0, y1, k); return k <= .02 ? [flat(r * .8, y0, '#5a3a24')] : [flat(r, y, tone), ...(foam && k > .30 ? [lathe([[r * .99, y, 'tela'], [r * 1.02, y + .010 + .010 * k], [r * .6, y + .018 + .016 * k], [0, y + .016 + .014 * k]], {n: 9, turns: 1, tint: foam, bump: .10, ink: []})] : [])]; };
  const handle = (r, y0, y1, out, w, cell, tint, h = w) => [stick([r * .92, y0, 0], [r + out, y0 + .008, 0], w, cell, {h, tint, ink: false}), stick([r + out, y0 + .002, 0], [r + out, y1 - .002, 0], w, cell, {h, tint, ink: false}), stick([r + out, y1 - .008, 0], [r * .92, y1, 0], w, cell, {h, tint, ink: false})];
  const TAZAS = {
    // Tarro de dovelas con aros de latón y la franja verde agua de La Nutria.
    tarro: {name: 'Tarro de dovelas', r: .054, h: .150, grip: .088, hold: .075, make: (k, d) => [lathe([[.060, 0, 'laton'], [.063, .016], [.058, .017, 'cubeta'], [.056, .060, 'metal'], [.056, .084, 'cubeta'], [.054, .128, 'laton'], [.058, .130], [.057, .150], [.046, .150, 'cubeta'], [.045, .030], [0, .028]], {n: 12, turns: 1, tint: '#ffffff', ink: [0, 7]}), lathe([[.0585, .060, 'metal'], [.0585, .084]], {n: 12, turns: 1, tint: '#2f9c96', ink: []}), ...handle(.056, .036, .118, .034, .017, 'mango', '#a8713f'), ...wet(.045, .034, .138, k, d), ...(BEBIDAS[d]?.[2] && k > .85 ? [stick([-.040, .146, .040], [-.044, .105, .043], .016, 'tela', {h: .010, tint: BEBIDAS[d][2], ink: false})] : [])]},
    // Tarro de barro vidriado, panzón, con el vidriado escurrido.
    barro: {name: 'Jarrito de barro', r: .050, h: .112, grip: .082, hold: .060, make: (k, d) => [lathe([[.040, 0, 'barro'], [.058, .030], [.060, .056, 'metal'], [.050, .092], [.054, .112], [.044, .112], [.042, .084, 'barro'], [.044, .024], [0, .020]], {n: 12, turns: 1, tint: '#e8b48c', ink: [0, 4]}), lathe([[.0615, .056, 'metal'], [.0515, .092], [.0555, .1135], [.043, .1135]], {n: 12, turns: 1, tint: '#d9a13a', ink: []}), ...[0, 1, 2, 3].map(i => { const a = .5 + i * 1.5; return stick([sin(a) * .060, .060, cos(a) * .060], [sin(a) * .060, .040 - (i % 2) * .010, cos(a) * .060], .014, 'metal', {h: .007, tint: '#d9a13a', ink: false}); }), ...handle(.055, .030, .094, .028, .013, 'barro', '#d9a13a'), ...wet(.042, .026, .098, k, d)]},
    // Copa de peltre con su nudo: para quien paga vino.
    copa: {name: 'Copa de peltre', r: .043, h: .160, grip: .046, hold: .092, make: (k, d) => [lathe([[.046, 0, 'metal'], [.044, .008], [.014, .018], [.011, .042], [.021, .052, 'laton'], [.021, .060], [.011, .068, 'metal'], [.030, .084], [.047, .116], [.044, .160], [.038, .160], [.040, .118], [0, .092]], {n: 12, turns: 1, tint: '#dfe6ec', ink: [0, 9]}), lathe([[.0475, .118, 'laton'], [.0465, .130]], {n: 12, turns: 1, ink: []}), ...wet(.038, .098, .150, k, d)]},
    // Cuerno con brocal de latón, en su horquilla de madera. La horquilla se queda en la mesa.
    cuerno: {name: 'Cuerno de beber', r: .044, h: .150, grip: .044, hold: .075, base: () => [board(.100, .012, .060, 'mango', {tint: '#8f6238'}), ...[-1, 1].map(m => stick([m * .034, .010, 0], [m * .046, .062, 0], .014, 'mango', {tint: '#8f6238', ink: false}))], make: (k, d) => [[0, .012, .010, .034, .030], [1, .030, .022, .004, .062], [2, .062, .034, -.006, .104]].flatMap(([i, y, r, x, y1]) => { const X = [.052, .026, .006, 0], R = [.007, .018, .031, .041]; return [stickCone([X[i], y, 0], [X[i + 1], y1 + (i === 2 ? .004 : 0), 0], R[i], R[i + 1], ['#5a4030', '#b89468', '#e8d2a4'][i])]; }).concat([lathe([[.041, .104, 'laton'], [.047, .110], [.048, .148], [.040, .150], [.038, .112], [0, .108]], {n: 11, turns: 1, ink: [0, 2]}), dome(.011, .004, .012, '#ffffff', 'laton', 6)].flatMap((s, i) => i ? put([s], {x: .056, y: .004}) : [s]), wet(.038, .112, .140, k, d))},
    // Quaich: la taza de dos asas de las tierras altas. Se ofrece con las dos manos.
    quaich: {name: 'Quaich de dos asas', r: .070, h: .062, grip: .082, hold: .046, make: (k, d) => [lathe([[.034, 0, 'laton'], [.036, .010], [.030, .012, 'mango'], [.062, .030], [.074, .056], [.075, .062, 'laton'], [.066, .063], [.055, .034, 'mango'], [0, .020]], {n: 12, turns: 2, tint: '#b57a48', ink: [0, 5]}), ...[-1, 1].flatMap(m => [board(.042, .011, .038, 'mango', {at: [m * .088, .049, 0], tint: '#b57a48'}), slab(.012, .013, .040, 'laton', {at: [m * .106, .048, 0], ink: false})]), ...wet(.060, .026, .056, k, d)]},
    // Tacita de barro claro, sin asa, con una línea azul.
    taza: {name: 'Tacita de barro', r: .044, h: .078, grip: .048, hold: .040, make: (k, d) => [lathe([[.024, 0, 'metal'], [.026, .008], [.042, .034], [.045, .078], [.038, .078], [.036, .034], [0, .016]], {n: 12, turns: 1, tint: '#fff0d8', ink: [0, 3]}), lathe([[.0452, .054, 'metal'], [.0462, .066]], {n: 12, turns: 1, tint: '#4a78b8', ink: []}), ...wet(.036, .022, .068, k, d)]}
  };
  function stickCone(a, b, r0, r1, tint) { const d = sub(b, a), l = hypot(...d), roll = Math.atan2(d[0], d[1]); return put([lathe([[r0, 0, 'metal'], [r1, l]], {n: 9, turns: 1, tint, ink: []})], {roll: -roll, x: a[0], y: a[1], z: a[2]})[0]; }
  // La cuchara mide 20 cm y nace en los dedos: el mango va hacia atrás y el cuenco hacia adelante.
  const spoon = tint => [stick([0, 0, -.080], [0, 0, .086], .014, 'mango', {h: .010, tint: '#d8a868', ink: false}), slab(.021, .013, .022, 'mango', {at: [0, -.0065, -.082], tint: '#c8924f', ink: false}), ...put([lathe([[0, 0, 'mango'], [.017, .004], [.0225, .013], [.0170, .014, 'mango'], [0, .006]], {n: 9, turns: 1, tint: '#d8a868', ink: [2]}), ...(tint ? [dome(.0165, .010, .011, tint)] : [])], {y: -.007, z: .100})], morsel = tint => [slab(.032, .020, .026, 'tela', {at: [0, -.010, 0], tint}), slab(.033, .006, .027, 'cuero', {at: [0, .008, 0], tint: '#c07a40', ink: false})];
  const charola = () => [lathe([[.180, 0, 'mango'], [.206, .006], [.213, .022, 'laton'], [.204, .023], [.192, .010, 'tapa'], [0, .010]], {n: 18, turns: 3, tint: '#c98e58', ink: [0, 2]})];

  // ---------------------------------------------------------------- quién pide qué
  const CARTA = {
    vado: {manana: ['huevos', 'avena', 'hogaza'], dia: ['estofado', 'trucha', 'pastel', 'pierna', 'sopa'], botana: ['tabla', 'hogaza', 'trucha'], tazas: [['tarro', 'cerveza'], ['tarro', 'cerveza'], ['barro', 'sidra']], fina: ['copa', 'vino']},
    altas: {manana: ['avena', 'huevos', 'hogaza'], dia: ['caldo', 'pierna', 'caldo', 'pastel', 'estofado'], botana: ['tabla', 'hogaza'], tazas: [['quaich', 'hidromiel'], ['cuerno', 'hidromiel'], ['tarro', 'cerveza']], fina: ['copa', 'vino']}
  };
  const DESPENSA = {pan: 'hogaza', pastel: 'pastel', fruta: 'tabla', verdura: 'sopa', queso: 'tabla', huevos: 'huevos', pescado: 'trucha', carne: 'pierna'};
  const hash = s => { let a = 2166136261; for (const c of String(s)) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return (a ^ a >>> 13) >>> 0; }, one = (l, n) => l[n % l.length];
  /* Cada quien tiene su costumbre: la taza no cambia, el plato sí, según el día y la hora. */
  function order(p, {minute = 720, act = 'come', region = 'vado', course = 0, good = null, home = false} = {}) {
    const M = CARTA[region] || CARTA.vado, h = hash(p.id || p.name || p.seed), of = (minute % 1440 + 1440) % 1440, early = of > 240 && of < 660, day = floor(minute / 1440), fine = p.beingId === 'noble', calm = p.beingId === 'priest' || !!p.old || early;
    const cup = home ? early || calm ? ['taza', 'tisana'] : ['barro', 'agua'] : fine ? /^(dwarf|goliath|half-orc|orc|dragonborn|lizardfolk)$/.test(p.speciesId || '') ? ['tarro', 'vino'] /* la copa se pierde en una mano grande */ : M.fina : calm ? ['taza', 'tisana'] : p.speciesId === 'goliath' || region === 'altas' && p.speciesId === 'dwarf' ? ['cuerno', 'hidromiel'] : one(M.tazas, h);
    const dish = good ? DESPENSA[good] || 'hogaza' : act === 'bebe' ? (course ? null : (h + day) % 5 < 2 ? one(M.botana, (h >>> 3) + day) : null) : course > 1 ? null : course ? ((h + day) % 2 ? one(['pastel', 'tabla', 'hogaza'], h + day) : null) : one(early ? M.manana : fine && region === 'vado' ? ['pierna', 'trucha', 'pastel'] : M.dia, (h >>> 2) + day + (of > 960 ? 2 : 0)); return {dish, cup: {id: cup[0], drink: cup[1]}};
  }

  // ---------------------------------------------------------------- el lugar en la mesa
  /* Mide la mesa que hay delante de un asiento: dónde empieza, dónde acaba a los lados y dónde se para quien sirve. null: no hay mesa. */
  function lay(seat, space) {
    if (seat.puesto !== undefined) return seat.puesto; seat.puesto = null; if (seat.kind !== 'sienta' || seat.floor) return null; const f = [sin(seat.yaw), cos(seat.yaw)], l = [cos(seat.yaw), -sin(seat.yaw)], at = (d, x) => [seat.at[0] + f[0] * d + l[0] * x, seat.at[1] + f[1] * d + l[1] * x];
    const top = (d, x) => { const p = at(d, x), g = space.floorAt(p[0], p[1], seat.y + 1.02); return g.y > seat.y + .58 && g.y < seat.y + .95 ? g.y : null; }; let near = 0, y = null; for (let d = .18; d < .75; d += .02) if ((y = top(d, 0)) !== null) { near = d; break; } if (y === null || top(near + .20, 0) === null) return seat.puesto = lap(seat, at);
    let deep = near; while (deep < near + 1.6 && top(deep + .05, 0) !== null) deep += .05; const side = m => { let x = 0; while (x < 1.8 && top(near + .12, m * (x + .04)) !== null) x += .04; return x; }, ends = {1: side(1), '-1': side(-1)}, m = ends[1] === ends[-1] ? hash(seat.at.join()) % 2 ? 1 : -1 : ends[1] < ends[-1] ? 1 : -1, w = p => [p[0], y, p[1]], half = (near + deep) / 2, d = min(near + .150, half - .02);
    const lim = max(.10, min(.165, ends[m] - .07)); return seat.puesto = {y, yaw: seat.yaw, near, mid: half, m, cupHand: m > 0 ? 'L' : 'R', hand: m > 0 ? 'R' : 'L', plate: w(at(d, 0)), cup: w(at(d - .030, m * lim)), edge: w(at(min(half - .05, d + .06), m * max(lim, ends[m] - .10))), rest: {L: w(at(near + .055, .150)), R: w(at(near + .055, -.150))}, stands: [m, -m].map(k => ({m: k, far: ends[k], at: r => at(half, k * (ends[k] + r)), yaw: Math.atan2(-l[0] * k, -l[1] * k)}))};
  }

  // Una silla suelta, sin mesa: el plato va en las piernas y la taza en la mano; quien sirve llega por enfrente.
  function lap(seat, at) {
    const m = hash(seat.at.join()) % 2 ? 1 : -1, y = seat.y + (seat.h || .45) + .125, w = (d, x, up = 0) => { const p = at(d, x); return [p[0], y + up, p[1]]; };
    return {lap: true, y, yaw: seat.yaw, near: .24, mid: .5, m, cupHand: m > 0 ? 'L' : 'R', hand: m > 0 ? 'R' : 'L', plate: w(.30, -m * .02), cup: w(.33, m * .165, .03), edge: w(.45, m * .14, .10), rest: {L: w(.33, .12), R: w(.33, -.12)}, stands: [{m, far: .45, at: r => at(.45 + r, m * .16), yaw: seat.yaw + PI}]};
  }

  // A quien es bajito le quedan más cerca el plato y la taza.
  function closer(P, tall) { if (P.lap) return P; const k = min(.055, max(0, (1.72 - tall) * .28)); if (!k) return P; const f = [sin(P.yaw) * k, 0, cos(P.yaw) * k]; return {...P, plate: sub(P.plate, f), cup: sub(P.cup, f), edge: sub(P.edge, f)}; }

  // ---------------------------------------------------------------- el servicio
  const SIP = 1 / 8, SERVE = {arma: 1.5, pone: 1.25};
  /* people: todos los que tienen cuerpo. minute(): minuto del mundo. seen(p): si quien juega alcanza a verlo; lo que nadie ve se sirve solo. busy(shop): quien atiende tiene a alguien enfrente. */
  function create(place, {people = () => [], minute = () => 720, seen = () => true, busy = () => false, rnd = Math.random, fx = null, guest = () => null, talk = () => {}, left = () => {}} = {}) {
    const region = place.houses?.some(h => h.id === 'refugio') ? 'altas' : 'vado', mesas = new Map(), errands = new Map(), rest = new Map(), counters = {};
    const barOf = house => house?.id && place.spots?.[house.id + '.barra'] ? house.id + '.barra' : null, casaDe = spot => /^(.+)\.(barra|mesas)$/.exec(spot || '')?.[1] || null,
      // Quienes atienden las mesas de esa casa ahora. La persona de la barra se encarga del hospedaje.
      mozos = bar => people().filter(p => p.w && p.mind?.day?.job?.spot === bar.replace(/barra$/, 'mesas') && ['ground', 'door'].includes(p.w.mode)), keeper = bar => mozos(bar)[0] || null, visible = M => seen(M.P.plate);
    const wait = (M, a, b) => { M.act = null; M.pause = a + rnd() * (b - a); };
    function dishOf(M, id, left = 1) { return id ? {id, left, at: [...M.P.plate], to: null, still: 0} : null; }
    const cupOf = (M, c, level = 1) => c ? {...c, level, at: [...M.P.cup], to: null} : null;
    function sit(p, w) { 
      const seat = w.rest.seat, P0 = lay(seat, place.space); if (!P0) return null; if (mesas.get(seat)?.p === p) return mesas.get(seat); const P = closer(P0, w.height); let M = mesas.get(seat); const bar = barOf(seat.house), home = !bar, was = M; M = {seat, P, p, w, bar, home, hands: (s, m, B) => arm(w, s, m, B), placed: (s, miss, B) => settle(w, s, miss, B), dish: null, cup: null, want: null, act: null, pause: 1, course: 0, asked: 0, gone: 0, hold: {}, lean: 0, nod: 0, scoot: 0, last: ''}; if (was) { M.dish = was.dish && was.dish.left <= .02 && !home ? was.dish : null; } mesas.set(seat, M);
      const good = p.mind?.day?.job?.dish?.good || (home ? p.mind?.day?.job?.dish : null), o = order(p, {minute: minute(), act: w.rest.act, region, good: typeof good === 'string' ? good : null, home: home || p.home === seat.house?.id && !bar}); M.want = p.guest ? null : o; if (p.guest) { M.pause = 1; w.vajilla = true; return M; }
      // Ya estaba ahí cuando se le empezó a ver: la mesa lleva rato puesta.
      if (home && !w.vajilla || !visible(M)) { const k = .25 + rnd() * .75; M.dish = dishOf(M, o.dish, k); M.cup = cupOf(M, o.cup, .3 + rnd() * .7); M.want = null; M.pause = rnd() * 4; } w.vajilla = true; return M;
    }
    function leave(M) { if (M.p?.guest && M.want) left(M.want, M); M.p = null; if (M.w?.mesa === M) M.w.mesa = null; M.w = null; M.hold = {}; M.act = null; M.want = null; M.gone = 0; if (M.cup) { M.cup.at = [...M.P.cup]; M.cup.to = null; } if (M.dish) M.dish.left = 0; if (M.P.lap && !M.busy) mesas.delete(M.seat); }

    // ---- lo que hace quien está sentado
    const LONG = {bocado: 2.7, trago: 3.5, limpia: 1.5, llama: 2.4, empuja: 1.0, jala: 1.0, pone: 1.7, brinda: 3.4};
    // Con manos grandes se come más despacio y agachándose al plato.
    const start = (M, name, more) => { M.act = {name, t: 0, T: LONG[name] * (M.big && name === 'bocado' ? 1.2 : 1), done: false, ...more}; M.last = name; };
    const across = M => { for (const N of mesas.values()) if (N !== M && N.p && N.cup && !N.act && N.cup.level > .2 && hypot(N.seat.at[0] - M.seat.at[0], N.seat.at[1] - M.seat.at[1]) < 1.9 && cos(N.seat.yaw - M.seat.yaw) < -.8 && N.w.rest.act === 'bebe') return N; return null; };
    function choose(M) {
      const D = M.dish, K = M.cup, act = M.w.rest.act; if (M.want && M.home) { start(M, 'pone'); return; }
      if (M.p.guest) { if (M.llama) { M.llama = false; return start(M, 'llama'); } if (M.want || !D && !(K?.level > .02)) return wait(M, .3, .6); } else if (M.want || K && K.level <= .02 && !M.home) { if (visible(M) && M.called > 9) return start(M, 'llama'); return wait(M, 2, 5); }
      if (M.fill) return wait(M, .4, .8);
      if (D && D.left > .02) { const sip = K && K.level > .02 && M.last !== 'trago' && rnd() < (act === 'come' ? .20 : .34); return start(M, sip ? 'trago' : 'bocado'); }
      if (D && !M.home && M.last === 'bocado') return start(M, 'limpia');
      if (K && K.level > .02) { const N = act === 'bebe' && rnd() < .22 && across(M); if (N) { start(M, 'brinda', {mate: N}); start(N, 'brinda', {mate: M}); return; } if (M.last === 'trago' && rnd() < .35) return start(M, 'limpia'); if (M.last !== 'trago') return start(M, 'trago'); }
      M.last = ''; wait(M, act === 'bebe' ? 6 : 8, act === 'bebe' ? 13 : 16);
    }
    function finish(M, A) {
      if (A.name === 'bocado') { if (M.dish?.left <= .02 && !M.home) { M.course++; } return wait(M, .8, 3.2); } if (A.name === 'trago' || A.name === 'brinda') return wait(M, 1.5, M.w.rest.act === 'bebe' ? 8 : 4); if (A.name === 'pone') { M.want = null; return wait(M, .5, 1.2); } if (A.name === 'jala') M.fill = null; if (A.name === 'llama') M.called = 0; wait(M, .6, 2);
    }
    function live(M, dt) {
      const w = M.w, A = M.act; M.hold = {}; let lean = .10 + (M.dish && M.dish.left > .02 ? .03 : 0), nod = 0; M.scoot += (min(.13, max(0, M.P.near - .24)) - M.scoot) * min(1, dt * 4); if (w.rest.k < 1 || w.rest.up) { M.act = null; M.lean = max(0, M.lean - dt); M.nod *= 1 - min(1, dt * 5); return; }
      if (M.want) { M.asked += dt; M.called = (M.called || 0) + dt; } if (!A) { if ((M.pause -= dt) <= 0) choose(M); } else {
        A.t += dt; const u = sat(A.t / A.T); if (A.name === 'bocado') { const k = ease(.04, .22, u) * (1 - ease(.28, .44, u)); lean += (M.big ? .17 : .10) * ease(.02, .2, u) * (1 - ease(.8, 1, u)) + .05 * k; nod = .10 * k - .02 * ease(.4, .52, u) * (1 - ease(.62, .75, u)); if (!A.done && u > .56 && M.dish) { A.done = true; M.dish.left = max(0, M.dish.left - 1 / (PLATOS[M.dish.id].bites)); if (M.dish.left < .5 / PLATOS[M.dish.id].bites) M.dish.left = 0; } }
        else if (A.name === 'trago' || A.name === 'brinda') { const k = ease(A.name === 'brinda' ? .50 : .30, A.name === 'brinda' ? .64 : .46, u) * (1 - ease(.74, .84, u)); M.hold.cup = true; nod = -.20 * k; lean += .08 * (1 - k) * sin(u * PI) - .08 * k; if (!A.done && u > .68 && M.cup) { A.done = true; M.cup.level = max(M.home ? .12 : 0, M.cup.level - SIP * (.8 + rnd() * .5)); if (M.cup.level < SIP * .4) M.cup.level = 0; } if (A.name === 'brinda' && !A.clink && u > .34) { A.clink = true; if (A.mate.act?.name === 'brinda' && !A.mate.act.clink) M.splash = true; } }
        else if (A.name === 'empuja' || A.name === 'jala') { M.hold.cup = 'mesa'; const k = ease(.25, .80, u), a = A.name === 'empuja' ? M.P.cup : M.P.edge, b = A.name === 'empuja' ? M.P.edge : M.P.cup; if (M.cup) M.cup.at = mix(a, b, k); lean += .08 * sin(u * PI); }
        else if (A.name === 'pone') { if (!A.done) { A.done = true; const o = M.want || {}; M.dish = dishOf(M, o.dish); M.cup = cupOf(M, o.cup); } lean += .08 * sin(u * PI); }
        if (A.t >= A.T) { M.act = null; M.hold = {}; finish(M, A); } }
      // Terminó y le retiraron el plato: a veces pide algo más. Quien juega pide cuando quiere.
      if (!M.p.guest && !M.home && !M.want && !M.dish && M.course && M.course < 2 && w.rest.act === 'come') { const o = order(M.p, {minute: minute(), act: 'come', region, course: M.course}); M.course = 2; if (o.dish) { M.want = {dish: o.dish, cup: null}; M.tomado = false; } }
      if (!M.p.guest && !M.home && M.cup && !M.cup.level && !M.fill && !M.want) { M.asked += dt; M.called = (M.called || 0) + dt; } M.lean += (lean - M.lean) * min(1, dt * 5); M.nod += (nod - M.nod) * min(1, dt * 8);
    }
    // Lo que alguien puso o empujó termina de correr sobre la mesa.
    function glide(o, dt) { if (!o?.to) return; const d = sub(o.to, o.at), l = hypot(...d); if (l < .004) { o.at = [...o.to]; o.to = null; } else o.at = add(o.at, mul(d, min(1, dt * 7))); }
    const slide = (o, from, to) => { o.at = [...from]; o.to = [...to]; };

    // ---- lo que hace quien atiende
    const reachable = (S, stand, from) => { for (const r of [.30, .36, .42, .50, .58]) { const q = S.at(r), y = place.space.floorAt(q[0], q[1], from[1] + .6).y; if (abs(y - from[1]) < .25 && stand(q[0], y, q[1])) return {at: [q[0], y, q[1]], r}; } return null; };
    // Hasta dónde alcanza a dejar algo: lo demás lo recorre deslizándose.
    const within = (at, to, far) => { const d = [to[0] - at[0], to[2] - at[2]], l = hypot(...d), k = l > far ? far / l : 1; return [at[0] + d[0] * k, to[1], at[2] + d[1] * k]; };
    const same = (E, kind) => [...mesas.values()].filter(N => N !== E.M && N.bar === E.shop && !N.busy && wants(N) === kind && N.P.stands.some(t => { const q = t.at(E.S.r); return hypot(q[0] - E.S.at[0], q[1] - E.S.at[2]) < .35; }));
    // Qué le falta a cada mesa: que le lleven, que le recojan o que le rellenen.
    const vacia = M => M.cup && (!M.p || M.p.guest && M.cup.level <= .02 && !M.act), falta = M => M.p && M.w.rest?.k >= 1 && !M.tomado && !M.home && (M.p.guest ? !M.want : !!M.want) && mozos(M.bar).length > 0;
    const wants = M => falta(M) ? 'pide' : M.p && M.want && M.w.rest?.k >= 1 && (!M.dish || M.dish.left > .02) ? 'lleva' : M.dish && M.dish.left <= .02 && (!M.p || !M.act) || !M.p && (M.cup || M.dish) && M.gone > 2.5 || M.p?.guest && vacia(M) && !M.want ? 'recoge' : M.p && !M.p.guest && M.cup && M.cup.level <= .02 && !M.act && !M.fill ? 'rellena' : null;
    const needs = bar => { const l = [...mesas.values()].filter(M => M.bar === bar && !M.busy && !M.skip).sort((a, b) => b.asked - a.asked); for (const kind of ['pide', 'lleva', 'recoge', 'rellena']) { const M = l.find(M => wants(M) === kind); if (M) return [kind, M]; } return null; };
    function settleNow(kind, M) {
      if (kind === 'pide') M.tomado = true; if (/pide|lleva/.test(kind) && M.want) { if (M.want.dish) M.dish = dishOf(M, M.want.dish); if (M.want.cup) M.cup = cupOf(M, M.want.cup); M.want = null; M.asked = 0; } else if (kind === 'recoge') { M.dish = null; if (!M.p) { M.cup = null; mesas.delete(M.seat); } } else if (kind === 'rellena' && M.cup) { M.cup.level = 1; M.cup.at = [...M.P.cup]; M.fill = null; M.asked = 0; } M.busy = false;
    }
    // Dos dedos arriba de la boca de la taza: ahí apunta la jarra.
    const over = (at, c) => at && [at[0], at[1] + TAZAS[c.id].h + .035, at[2]];
    const free = E => { for (const M of E.all) M.busy = false; }, drop = (p, E) => { if (p.w) p.w.pour = null; errands.delete(p.id); free(E); rest.set(p.id, needs(E.shop) ? 1 : 3 + rnd() * 4); };
    /* Lo que le toca hacer ahora a quien atiende, o null si puede seguir con lo suyo. stand(x, y, z): si ahí cabe de pie. Devuelve {at, yaw, tool, work}: vida lo lleva y, ya en su sitio, llama a work(). */
    // La comanda pertenece a la mesa. El cocinero completa un plato por turno.
    const cocina = bar => bar.replace(/barra$/, 'cocina');
    const chef = bar => people().find(p => p.w && p.mind?.day?.job?.spot === cocina(bar));
    const kitchenOpen = bar => !!chef(bar);
    const tickets = new Map();
    function kitchenJob(p, post, stand) {
      let task = tickets.get(p.id);
      if (!task) {
        for (const E of errands.values()) {
          if (E.stage !== 'arma' || cocina(E.shop) !== post) continue;
          const it = E.todo.find(o => o.kind === 'dish' && !o.ready && !o.cook && o.M.p);
          if (!it) continue;
          it.cook = p.id;
          task = {E, it, post, stage:'filetea', t:0};
          tickets.set(p.id, task);
          break;
        }
      }
      if (!task) return null;
      const {E, stage} = task, pass = counter(E);
      if (stage === 'emplata') {
        task.at = null;
        const a = pass.at, yaw = pass.yaw + PI;
        for (const d of [.76,.88,1,1.12]) {
          const x = a[0]-sin(yaw)*d, z = a[2]-cos(yaw)*d;
          if (stand(x,E.bar.at[1],z)) { task.at = [x,E.bar.at[1],z]; break; }
        }
        if (!task.at) return null;
        task.yaw = yaw;
        task.tool = null;
      } else {
        const dest = place.spots[stage === 'filetea' ? post : post.replace(/cocina$/, 'fogon')];
        task.at = [dest.at[0],dest.y,dest.at[1]];
        task.yaw = dest.yaw;
        task.tool = O.toolOf(stage);
      }
      return task;
    }
    function cook(p, task, dt) {
      task.t += dt;
      task.work_ = task.stage === 'emplata' ? null : task.stage;
      if (task.stage === 'emplata') {
        const {it,E} = task;
        if (p.w.take || task.t < .45) return;
        const q = counter(E), i = E.todo.indexOf(it);
        const at = add(q.at, [.19*cos(q.yaw)*(i ? -1 : 1), .02, -.19*sin(q.yaw)*(i ? -1 : 1)]);
        Gesto.take(p.w, at, {side:'R', put:true, time:1.15, grab:()=>{
          it.ready = at;
          it.cook = null;
          tickets.delete(p.id);
        }});
      } else if (task.t >= (task.stage === 'filetea' ? 2.7 : 5.2)) {
        task.stage = task.stage === 'filetea' ? 'menea' : 'emplata';
        task.t = 0;
      }
    }
    function errand(p, stand) {
      const job = p.mind?.day?.job?.spot;
      if (job?.endsWith('.cocina')) return kitchenJob(p,job,stand);
      const post = p.mind?.day?.job?.spot, spot = barOf({id: casaDe(post)}), w = p.w; if (!spot || w.mode !== 'ground') return null; let E = errands.get(p.id); // Si se fueron todos antes de servirles, regresa con lo que trae.
      if (E && ['pide', 'lleva', 'rellena'].includes(E.kind) && !['vuelve', 'deja'].includes(E.stage) && !w.take && E.all.every(M => !M.p)) { if (E.kind === 'lleva' && E.stage !== 'arma' && E.tray) { E.stage = 'vuelve'; E.t = 0; E.step = null; } else drop(p, E); E = errands.get(p.id); }
      if (!E) {
        if ((rest.get(p.id) || 0) > 0 || busy(p) || post === spot) return null; const n = needs(spot); if (!n) return null; const [kind, M] = n; if (!M.p?.guest && !visible(M) && !seen(w.pos)) { settleNow(kind, M); return null; }
        // Quien lleva las mesas recoge en la ventana de la cocina; si otro ya está ahí, en el otro lado.
        const casa = casaDe(spot), pase = [casa + '.pase', casa + '.pase2'].filter(k => post !== spot && place.spots[k]), pick = pase.find(k => ![...errands.values()].some(e => e.pick === k)) || pase[0] || spot, bar = place.spots[pick]; let S = null; if (abs(M.seat.y - bar.y) < .6) for (const s of M.P.stands) { const q = reachable(s, stand, [bar.at[0], bar.y, bar.at[1]]); if (q) { S = {...q, yaw: s.yaw, m: s.m, near: s.m === M.P.m}; break; } } if (!S) {
          if (!visible(M) && !M.p?.guest) settleNow(kind, M);
          else if (M.p?.guest && M.want) { left(M.want,M); M.want = null; M.nada = true; }
          return null;
        }
        E = {kind, M, S, all: [M], bar: {at: [bar.at[0], bar.y, bar.at[1]], yaw: bar.yaw}, load: [], tray: null, stage: kind === 'lleva' ? 'arma' : 'va', t: 0, age: 0, shop: spot, post, pick};
        // De una vuelta atiende a los que tenga a la mano en esa orilla de la mesa.
        E.all.push(...same(E, kind).slice(0, /pide|lleva/.test(kind) ? 1 : 3)); for (const N of E.all) N.busy = true; errands.set(p.id, E); counter(E); E.bar = {...E.bar, at: close(E, counter(E), stand)};
        if (kind === 'lleva') prepara(E);
      }
      const at = E.stage === 'pide' ? E.S : ['arma', 'vuelve', 'deja'].includes(E.stage) ? E.bar : E.S, carry = E.stage === 'arma' ? E.pour ? 'jarra' : null : E.kind === 'pide' || E.stage === 'deja' ? null : E.kind === 'rellena' ? 'jarra' : 'charola'; E.tool = carry; E.at = at.at; E.yaw = at.yaw; E.doing = E.work_ || null; return E;
    }
    // Con el pedido en la cabeza, a la cocina: qué platos y qué tazas van en la charola.
    function prepara(E) { E.kind = 'lleva'; E.stage = 'arma'; E.t = E.age = 0; E.step = null; E.all = E.all.filter(N => { const ok = N.p && N.want; if (!ok) N.busy = false; return ok; }); E.M = E.all[0]; E.todo = E.all.flatMap(N => [...(N.want.dish ? [{kind: 'dish', id: N.want.dish, M: N}] : []), ...(N.want.cup ? [{kind: 'cup', ...N.want.cup, level: 0, M: N}] : [])]).sort((a, b) => a.kind === b.kind ? 0 : a.kind === 'dish' ? -1 : 1); arrange(E.todo); }
    // Dónde se arma la charola: sobre la barra, frente a quien atiende.
    function counter(E) { if (counters[E.pick]) return counters[E.pick]; const s = E.bar, f = [sin(s.yaw), cos(s.yaw)]; let d = .3, y = null; for (; d < 1.2; d += .03) { const g = place.space.floorAt(s.at[0] + f[0] * d, s.at[2] + f[1] * d, s.at[1] + 1.35); if (g.y > s.at[1] + .7 && g.y < s.at[1] + 1.25) { y = g.y; break; } } const q = d + .19; return counters[E.pick] = {at: [s.at[0] + f[0] * q, y ?? s.at[1] + .95, s.at[2] + f[1] * q], yaw: s.yaw, near: d}; }
    // Se arrima a la barra hasta donde cabe: desde su sitio de siempre no alcanza.
    function close(E, Q, stand) { const s = E.bar, f = [sin(s.yaw), cos(s.yaw)]; for (const r of [.34, .40, .46, .54]) { const k = Q.near - r; if (k <= .02) break; const x = s.at[0] + f[0] * k, z = s.at[2] + f[1] * k; if (stand(x, s.at[1], z)) return [x, s.at[1], z]; } return s.at; }
    // Cómo van acomodadas las cosas en la charola: los platos al centro y las tazas en la orilla.
    function arrange(list) { const D = list.filter(v => v.kind === 'dish'), K = list.filter(v => v.kind === 'cup'); D.forEach((v, i) => { v.on = D.length > 1 ? [i ? -.098 : .098, .012 + i * .012, 0] : [K.length ? .055 : 0, .012, 0]; }); K.forEach((v, i) => { v.on = !D.length ? [[0, .012, 0], [-.085, .012, .05], [.085, .012, .05]][K.length > 1 ? i + 1 : 0] || [0, .012, -.10] : D.length > 1 ? [0, .012, i ? -.140 : .140] : [-.125, .012, i ? -.080 : .055]; }); return list; }
    function onTray(E, it) { const T = E.tray, o = it?.on; if (!T || !o) return null; const c = cos(T.yaw), z = sin(T.yaw); return [T.at[0] + o[0] * c + o[2] * z, T.at[1] + o[1], T.at[2] - o[0] * z + o[2] * c]; }
    /* Ya está en su sitio y de frente: hace lo que toca. */
    function work(p, dt) {
      if (tickets.has(p.id)) return cook(p,tickets.get(p.id),dt);
      const E = errands.get(p.id), w = p.w, M = E?.M; if (!E) return; E.t += dt; E.work_ = null; const next = s => { E.stage = s; E.t = 0; E.step = null; };
      if (E.stage === 'arma') {
        const Q = counter(E); if (!E.tray) { E.tray = {at: [...Q.at], yaw: Q.yaw, table: true}; } const it = E.todo[0];
        if (!it) { if (w.take) return; if (!E.step) { E.step = 'toma'; Gesto.take(w, add(E.tray.at, [0, .02, 0]), {side: 'L', time: .8, grab: () => {}}); return; } next('va'); return; }
        if (it.kind === 'dish') {
          if (!it.ready || w.take) return;
          if (!it.picked) {
            Gesto.take(w, it.ready, {side:'R', time:.75, grab:()=>{it.picked = true; E.moving = it;}});
            return;
          }
          E.moving = it; Gesto.take(w, add(onTray(E, it), [0, .05, 0]), {side: 'R', put: true, time: SERVE.arma, grab: () => { E.load.push(it); E.todo.shift(); E.moving = null; E.t = 0; }}); return; }
        // La bebida se sirve ahí mismo, a la vista: el tarro vacío en la charola y la jarra encima.
        if (!E.load.includes(it)) E.load.push(it); if (w.take) return; E.pour = true; E.work_ = 'sirve'; w.pour = over(onTray(E, it), it); const T = O.MOVES.sirve.T; if (w.tool !== 'jarra') { E.t = 0; return; } it.level = ease(.40, .66, E.t / T); if (E.t >= T * .92) { it.level = 1; for (const v of E.todo) if (v !== it) { v.level = 1; E.load.push(v); } E.todo = []; E.pour = false; w.pour = null; E.t = 0; E.work_ = null; } return;
      }
      // Toma el pedido: saluda, escucha y se va a la cocina. A quien juega le espera un rato a que escoja.
      if (E.stage === 'pide') {
        const mio = E.all.find(N => N.p?.guest); if (!E.dicho) { E.dicho = true; if (mio) mio.tomado = true; talk(p, mio || M, 'pide'); } if (!mio && !E.oido && E.t > 1.7) { E.oido = true; talk(p, M, 'quiere'); }
        const ya = mio ? !!mio.want || mio.nada || E.t > 25 : E.t > 3.6; if (!ya) return; if (mio && !mio.want) talk(p, mio, mio.nada ? 'nada' : 'luego'); else if (mio) talk(p, mio, 'va'); for (const N of E.all) N.tomado = true; if (!E.all.some(N => N.p && N.want)) return drop(p, E); return prepara(E);
      }
      if (E.stage === 'va') {
        if (E.kind === 'pide') return next('pide'); if (E.kind === 'lleva') return next('pone'); if (E.kind === 'recoge') return next('junta'); const N = E.M; if (N.p && N.cup && !N.fill && !N.act) { N.fill = 'va'; start(N, 'empuja'); } if (!N.p || !N.cup || E.t > .9 && !N.act) next('sirve'); return;
      }
      if (E.stage === 'pone') {
        if (w.take) return; const it = E.load[E.load.length - 1]; if (!it) { free(E); const D = same(E, 'recoge').slice(0, 3); if (D.length) { E.kind = 'recoge'; E.all = D; for (const N of D) N.busy = true; return next('junta'); } return next('vuelve'); } const N = it.M;
        if (!N.p) { E.load.pop(); return; } const goal = it.kind === 'dish' ? N.P.plate : N.P.cup, to = within(w.pos, goal, w.height * .44); E.moving = it;
        if (!Gesto.take(w, add(to, [0, .06, 0]), {side: 'R', put: true, time: SERVE.pone, grab: () => { E.load.splice(E.load.indexOf(it), 1); E.moving = null; if (it.kind === 'dish') { N.dish = dishOf(N, it.id); slide(N.dish, to, goal); } else { N.cup = cupOf(N, it, 1); slide(N.cup, to, goal); } if (!E.load.some(v => v.M === N)) { if (N.p?.guest) talk(p, N, 'sirve'); N.want = null; N.course = 0; N.asked = N.called = 0; N.busy = false; N.pause = min(N.pause, .9); if (N.act?.name === 'llama') N.act = null; } }})) return; w.take.src = onTray(E, it); return;
      }
      if (E.stage === 'sirve') {
        const N = E.M, T = O.MOVES.sirve.T, done = () => { E.all.shift(); N.busy = false; w.pour = null; E.work_ = null; if (!E.all.length) return drop(p, E); E.M = E.all[0]; next('va'); }; if (!N.cup) return done(); E.work_ = 'sirve'; w.pour = over(N.cup.at, N.cup); if (w.tool !== 'jarra') { E.t = 0; return; }
        N.cup.level = max(N.cup.level, ease(.40, .66, E.t / T)); if (E.t >= T * .92) { N.cup.level = 1; N.asked = N.called = 0; if (N.p) { N.fill = 'viene'; start(N, 'jala'); } else N.cup.at = [...N.P.cup]; done(); } return;
      }
      if (E.stage === 'junta') {
        if (w.take) return; const N = E.all.find(M => M.dish && M.dish.left <= .02 || vacia(M)); if (!N || E.load.length > 3) { for (const M of E.all) if (!M.p && !M.dish && !M.cup) mesas.delete(M.seat); free(E); return next('vuelve'); }
        const dish = N.dish && N.dish.left <= .02, o = dish ? N.dish : N.cup, it = dish ? {kind: 'dish', id: o.id, left: 0} : {kind: 'cup', id: o.id, drink: o.drink, level: o.level}, to = within(w.pos, o.at, w.height * .44); o.to = to; if (!Gesto.take(w, add(to, [0, .05, 0]), {side: 'R', time: 1.35, grab: () => { arrange([...E.load, it]); E.load.push(it); E.moving = it; if (dish) N.dish = null; else N.cup = null; }})) return; w.take.src = () => onTray(E, it) || E.tray?.at; return;
      }
      if (E.stage === 'vuelve') { if (!E.step) { E.step = 'deja'; const Q = counter(E); Gesto.take(w, add(Q.at, [0, .03, 0]), {side: 'L', put: true, time: .9}); E.stage = 'deja'; E.put = [...Q.at]; E.t = 0; } return; }
      if (E.stage === 'deja') { if (E.t > 1.1) { E.load = []; drop(p, E); } }
    }
    const w_act = M => { if (M.w.rest) M.w.rest.act = M.dish?.left > .02 ? 'come' : M.cup?.level > .02 ? 'bebe' : null; };
    /* Lo que hace quien juega sentado a la mesa. mine(): su lugar, o null si ahí no sirven. */
    const mine = () => [...mesas.values()].find(M => M.p?.guest) || null, attend = M => M && keeper(M.bar);
    // Levanta la mano: va quien esté libre. Devuelve quién atiende y si anda ocupado con otra mesa; null: no hay nadie.
    function call() { const M = mine(), l = M ? mozos(M.bar) : [], k = l.find(p => !errands.has(p.id)) || l[0] || attend(M); if (!k) return null; M.tomado = false; M.nada = false; M.llama = !M.act; for (const p of l) rest.set(p.id, 0); return {p: k, busy: errands.has(k.id), near: hypot(k.w.pos[0] - M.seat.at[0], k.w.pos[2] - M.seat.at[1])}; }
    function ask(want) { const M = mine(); if (!M || M.want || !attend(M)) return false; M.want = want; M.nada = false; M.tomado = true; M.asked = M.called = 0; return true; }
    // La charola que alguien lleva en la mano, para dibujarla con lo que trae.
    function step(dt) {
      for (const [id, task] of tickets) {
        const p = people().find(q => q.id === id);
        if (!task.it.M.p || !p?.w || p.mind?.day?.job?.spot !== task.post || ![...errands.values()].includes(task.E)) {
          task.it.cook = null;
          tickets.delete(id);
        }
      }
      for (const [id, v] of rest) if (v > 0) rest.set(id, v - dt); const here = new Set();
      const G = guest(); for (const p of G ? [...people(), G] : people()) { const w = p.w; if (!w) continue; if (p.guest && !(w.rest && barOf(w.rest.seat?.house) && !w.rest.seat.room)) { if (w.mesa) w.mesa = null; continue; } if (w.rest && (p.guest || /^(come|bebe)$/.test(w.rest.act || '')) && w.rest.seat?.kind === 'sienta' && !(w.rest.up && !w.mesa)) { const M = w.rest.k >= .3 || w.mesa ? sit(p, w) : null; w.mesa = M; if (M) here.add(M); } else { if (w.mesa) w.mesa = null; if (!w.vajilla && w.mode === 'ground') w.vajilla = true; } }
      for (const M of mesas.values()) {
        glide(M.dish, dt); glide(M.cup, dt); if (M.p && !here.has(M)) leave(M); if (M.p) { live(M, dt); if (M.p.guest) w_act(M); if (M.home || !M.bar) continue; const k = keeper(M.bar); // Sin nadie en la barra, cada quien se sirve.
          if (!visible(M) && !M.p.guest && M.want && !M.busy && M.asked > (k ? 100 : 5)) { M.home_ = true; start(M, 'pone'); M.asked = 0; } else if (!k && !M.p.guest && !M.busy && M.cup && !M.cup.level && M.asked > 20) { M.cup.level = 1; M.asked = 0; } if (!k && M.dish && M.dish.left <= .02 && !visible(M)) M.dish = null; continue; }
        M.gone += dt; if (M.busy) continue; if (M.P.lap || !visible(M) && M.gone > 1 || M.gone > 240) mesas.delete(M.seat); }
      for (const [id, E] of errands) { E.age += dt; const p = people().find(q => q.id === id), j = p?.mind?.day?.job; if (!p || !p.w || j?.spot !== E.post || E.age > 90 || p.w.mode !== 'ground' && p.w.mode !== 'door') { errands.delete(id); free(E); if (p?.w) p.w.pour = null; for (const M of E.all) { if (E.age > 90 && M.p?.guest && M.want) { left(M.want,M); M.want = null; M.nada = true; }
          else if (E.age > 90 && E.kind !== 'rellena' && !visible(M)) settleNow(E.kind, M); if (M.fill && M.p) { M.fill = null; if (M.cup) M.cup.to = [...M.P.cup]; } } } else if (E.tool === 'charola' && p.w.toolAt?.name === 'charola') { if (p.w.toolAt.show > .3) E.tray = {at: p.w.toolAt.p, yaw: p.w.yaw, hand: true}; } }
    }
    return {region, mesas, errands, tickets, kitchenOpen, mine, call, ask, attend, mozos, no() { const M = mine(); if (M) M.nada = true; }, step, errand, work, onTray, counter, needs, keeper, get list() { return [...mesas.values()]; }, dispose() { tickets.clear(); mesas.clear(); errands.clear(); }};
  }

  // ---------------------------------------------------------------- las manos de quien come
  /* B: {toModel, head, turn(v): gira con la cabeza, hip, tall, scale, t}. Todo en medidas del cuerpo. Devuelve adónde va la mano s, o null para dejar la de siempre. */
  const ASA = .75; // el asa mira hacia afuera y un poco hacia quien bebe
  const rx = (v, a) => [v[0], v[1] * cos(a) - v[2] * sin(a), v[1] * sin(a) + v[2] * cos(a)];
  const mouthOf = B => add(B.head, B.turn([0, .010 * B.tall, .078 * B.tall]));
  function cupPose(M, B, u, A) {
    const T = TAZAS[M.cup.id], k = 1 / B.scale, C0 = B.toModel(M.cup.at), toast = A.name === 'brinda', up = toast ? ease(.42, .56, u) * (1 - ease(.78, .94, u)) : ease(.16, .42, u) * (1 - ease(.74, .92, u)), tip = up * lerp(.95, .45, M.cup.level) * ease(.36, .52, u) * (1 - ease(.74, .84, u)) + .10 * up, mouth = mouthOf(B), U = rx([0, 1, 0], -tip), R = rx([0, 0, -1], -tip), P = sub(sub(mouth, mul(U, T.h * k)), mul(R, T.r * k * .92)); let p = mix(C0, P, up); p[2] += .05 * B.tall * sin(up * PI); let lift = 0;
    if (toast) { lift = ease(.10, .30, u) * (1 - ease(.40, .52, u)); const N = A.mate, c = mul(add(M.P.plate, N.P.plate), .5), q = B.toModel([c[0], M.P.y + .34 + .02 * sin(u * 40) * (1 - ease(.34, .42, u)) * ease(.32, .35, u), c[2]]); q[2] -= (T.r + .012) * k; const g = mix(C0, q, lift); p = up > 0 ? mix(g, p, ease(.40, .56, u)) : g; }
    return {p, tip, up, lift};
  }
  /* Cómo se toma algo chico. shape: la forma de los dedos; at: dónde queda la pinza [a lo largo, palma, pulgar] en anchos de mano; axis: hacia dónde sale la cuchara; slide: cuánto la toma de la punta.
   * lapiz: descansa entre el pulgar y el índice y el mango sale por arriba de la mano. punta: manos grandes; la prenden con dos yemas y los demás dedos no estorban. */
  const TOMA = {
    lapiz: {shape: {bend: [[.80, .80], [1.00, 1.00], [1.22, 1.25], [1.32, 1.35]], open: 0, thumb: [[.74, .30, .60], [.84, -.06, .54]]}, at: [.90, .47, .32], axis: [.50, .80, -.34], slide: 0},
    punta: {shape: {bend: [[.75, .80], [.52, .60], [.34, .42], [.12, .26]], open: .10, thumb: [[.74, .30, .60], [.84, -.06, .54]]}, at: [.92, .50, .31], axis: [.46, .85, -.25], slide: .056}
  };
  for (const k in TOMA) TOMA[k].axis = nrm(TOMA[k].axis);
  const GRANDE = .132, big = W => W > GRANDE, sized = W => max(.94, min(1.36, W / .116));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // Gira la mano para que lo que toma apunte hacia dir y los dedos vayan lo más posible hacia ref. Devuelve los tres ejes de la mano.
  function facing(axis, dir, ref, m) {
    const e = nrm(sub([1, 0, 0], mul(axis, axis[0]))), g = cross(axis, e), f1 = nrm(dir), f2 = nrm(sub(ref, mul(f1, dot(ref, f1)))), f3 = mul(cross(f1, f2), -m), col = k => add(add(mul(f1, axis[k]), mul(f2, e[k])), mul(f3, g[k])); return {a: col(0), u: col(1), v: col(2)};
  }
  const spot = (R, l, W) => add(add(mul(R.a, l[0] * W), mul(R.u, l[1] * W)), mul(R.v, l[2] * W));
  function arm(w, s, m, B) {
    const M = w.mesa; if (!M) return null; const P = M.P, A = M.act, u = A ? sat(A.t / A.T) : 0, tall = B.tall, k = 1 / B.scale, mine = s === P.cupHand, deskW = P.rest[s], desk = () => { const d = B.toModel(deskW), i = m > 0 ? 0 : 1, wave = M.want && !A ? [0, 1, 2, 3].map(j => .18 + .32 * max(0, sin(B.t * 9 - j * .9)) * (sin(B.t * .9 + i) > .2 ? 1 : 0)).concat(.2) : [.20, .24, .30, .36, .2]; return {at: add(d, [0, .016 * tall, 0]), point: nrm([-m * .55, -.02, 1]), palm: [0, -1, 0], curl: wave, pole: [m * .9, -.55, -.35]}; }; M.held ||= {}; M.held[s] = null;
    if (w.rest?.up) return desk(); if (mine) {
      if (!M.cup || !(M.cup.at && !M.cup.to)) return desk(); const T = TAZAS[M.cup.id], on = !!A && M.hold.cup, fat = max(0, B.palm / .76 * B.scale - .116), g = (T.grip + .004 + fat * .75) * k, hy = max(.012, T.hold - fat * (T.h < .16 ? 1.1 : 0)) * k; /* una mano grande toma lo chico más abajo y por fuera, para no taparlo */ let p = B.toModel(M.cup.at), tip = 0, up = 0, lift = 0; if (on === true) ({p, tip, up, lift} = cupPose(M, B, u, A)); const near = on ? on === true ? ease(0, .12, u) * (1 - ease(.94, 1, u)) : 1 : .999, U = rx([0, 1, 0], -tip), at = add(add(p, mul(U, hy)), [m * g * cos(ASA), 0, -g * sin(ASA)]); const h = max(up, lift * .6);
      if (on === true || on === 'mesa') M.held[s] = {what: 'cup', p, tip, m}; return {at, point: nrm(mix([-m * .10, .05, 1], [-m * .55, .62, .45], h)), palm: nrm([-m, 0, .35 * (1 - h) - .15 * h]), curl: T.grip > .06 ? [.92, .95, .98, 1, .7] : [.55, .58, .62, .68, .5], pole: nrm(mix([m * .85, -.7, -.35], [m * .9, -.75, .1], h)), near};
    }
    const D = M.dish, eats = D && D.left > .02 && !D.to, dish = D && PLATOS[D.id]; if (A?.name === 'llama') { const v = ease(0, .25, u) * (1 - ease(.78, 1, u)), a = desk(), top = add(B.head, [m * .20 * tall, .17 * tall + .012 * sin(u * 26) * tall, .06 * tall]); return {at: mix(a.at, top, v), point: nrm(mix(a.point, [m * .12 * sin(u * 22), 1, .1], v)), palm: nrm(mix(a.palm, [0, 0, 1], v)), curl: a.curl.map(c => lerp(c, .05, v)), pole: nrm(mix(a.pole, [m, -.5, -.1], v))}; }
    if (A?.name === 'limpia') { const v = ease(.05, .35, u) * (1 - ease(.68, 1, u)), a = desk(), q = add(mouthOf(B), [m * lerp(-.030, .040, ease(.35, .65, u)) * tall, -.004 * tall, .028 * tall]); return {at: mix(a.at, q, v), point: nrm(mix(a.point, [-m, .15, .05], v)), palm: nrm(mix(a.palm, [0, -.2, 1], v)), curl: a.curl.map(c => lerp(c, .5, v)), pole: nrm([m, -.3, .1])}; }
    if (A?.name === 'pone' || A?.name === 'empuja' || A?.name === 'jala') { const v = sin(u * PI), a = desk(); if (A.name !== 'pone' || !D) return a; return {...a, at: mix(a.at, add(B.toModel(P.plate), [m * .13 * k, .05 * k, -.03 * k]), v), palm: nrm(mix(a.palm, [-m, 0, 0], v)), curl: .3}; }
    if (!eats) return desk();
    const c = B.toModel(D.at), y = dish.top * k, on = A?.name === 'bocado', dip = on ? ease(.02, .18, u) * (1 - ease(.26, .34, u)) : 0, up = on ? ease(.28, .52, u) * (1 - ease(.62, .86, u)) : 0, full = on && u > .20 && u < .57, mouth = mouthOf(B), stir = on && dish.eat === 'cuchara' ? sin(ease(.10, .28, u) * PI * 2) * .022 * k : 0;
    const W = B.palm / .76, wide = W * B.scale, grab = TOMA[big(wide) ? 'punta' : 'lapiz'], fix = M.fix ||= [0, 0, 0], from = R => sub(spot(R, grab.at, W), mul(R.a, .669 * W)); M.big = big(wide);
    if (dish.eat === 'cuchara') {
      const S = sized(wide), front = (.100 + grab.slide) * S * k, rest_ = add(c, [m * .030 * k + stir, y + .026 * k - .036 * k * dip, -.004 * k + .02 * k * dip]), tip = add(mix(rest_, add(mouth, [0, -.004 * tall, .012 * tall]), up), [m * .02 * tall * sin(up * PI), .03 * tall * sin(up * PI), .045 * tall * sin(up * PI)]);
      const dir = nrm(mix([-m * .50, M.big ? -.80 : -.66, .46], [-m * .56, .50, -.62], up)), R = facing(grab.axis, dir, nrm(mix([-m * .35, -.10, 1], [-m * .85, .30, .15], up)), m); M.held[s] = {what: 'spoon', tip, grab, S, m, k, front, full: full ? dish.piece : null};
      return {at: sub(add(add(tip, fix), mul(dir, -front)), from(R)), point: R.a, palm: R.u, curl: grab.shape, pole: nrm(mix([m * .9, -.6, -.35], [m, -.55, .1], up))};
    }
    const a = desk(), go = on ? ease(.02, .18, u) * (1 - ease(.86, 1, u)) : 0, pick = add(c, [m * .045 * k, y + .012 * k, -.02 * k]), q = mix(mix(a.at, pick, go), add(mouth, [m * .012 * tall, -.006 * tall, .020 * tall]), up); q[2] += .03 * tall * sin(up * PI); const pz = TOMA.punta, R = facing(pz.axis, nrm(mix([-m * .25, -.90, .30], [-m * .60, .10, -.75], up)), nrm(mix([-m * .35, -.25, 1], [-m * .55, .80, .05], up)), m), hold = on ? go : 0; if (full) M.held[s] = {what: 'morsel', tip: q, m, S: sized(wide), tone: dish.piece}; const off = sub(spot(R, pz.at, W), mul(R.a, .669 * W)); return {at: sub(add(q, mul(full ? fix : [0, 0, 0], hold)), mul(off, hold)), point: nrm(mix(a.point, R.a, hold)), palm: nrm(mix(a.palm, R.u, hold)), curl: on && u > .05 && u < .95 ? pz.shape : a.curl, pole: nrm(mix([m * .9, -.55, -.35], [m, -.6, .1], up))};
  }
  /* Dónde quedó de verdad la palma: lo que lleva se asienta ahí. miss: lo que le faltó al brazo; toWorld y dirWorld: del cuerpo al mundo. */
  function settle(w, s, miss, {toWorld, dirWorld, scale, pinch}) {
    const M = w.mesa, H = M?.held?.[s]; if (!H) return; H.fresh = true; if (H.what === 'cup') { H.world = toWorld(add(H.p, miss)); H.yaw = w.yaw; return; }
    // Entre las yemas de verdad: así cabe igual en una mano de niño que en la de un goliat. Lo que le falte para llegar se corrige en el cuadro que sigue.
    const g = pinch(), axis = H.grab ? nrm(add(add(mul(g.a, H.grab.axis[0]), mul(g.u, H.grab.axis[1])), mul(g.v, H.grab.axis[2]))) : null, tip = axis ? add(g.p, mul(axis, H.front)) : g.p, e = sub(H.tip, tip), F = M.fix ||= [0, 0, 0]; for (let i = 0; i < 3; i++) F[i] = max(-.09, min(.09, F[i] + e[i] * .35)); H.miss = hypot(...e) * scale;
    if (axis) { H.world = toWorld(add(g.p, mul(axis, H.grab.slide * H.S * H.k))); H.dir = nrm(dirWorld(axis)); } else H.world = toWorld(g.p);
  }

  // ---------------------------------------------------------------- el dibujo
  function draw({THREE, view, place, fx, service, sees = p => view.knows(p)}) {
    const protos = new Map(), live = new Map(), far = 17, q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Zv = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(), mtx = new THREE.Matrix4(), side = new THREE.Vector3(), up = new THREE.Vector3(); let stamp = 0, drip = 0;
    // Un molde por diseño y nivel: cada pieza en escena comparte su malla.
    const FORMS = {plato: (id, n) => PLATOS[id].make(n / 6), taza: (id, n, d) => TAZAS[id].make(n / 5, d), base: id => TAZAS[id].base(), cuchara: t => spoon(t === '-' ? null : t), bocado: morsel, charola};
    function proto(key) { let o = protos.get(key); if (!o) { const [k, ...a] = key.split('|'), list = FORMS[k](...a.map(x => /^\d+$/.test(x) ? +x : x)); o = view.model(list); o.visible = false; o.traverse(n => { n.castShadow = false; n.frustumCulled = true; }); view.scene.remove(o); protos.set(key, o); } return o; }
    function show(slot, key, p, quat, size = 1) { let o = live.get(slot); if (!o || o.key !== key) { if (o) view.scene.remove(o.n); const n = proto(key).clone(); n.visible = true; view.scene.add(n); live.set(slot, o = {key, n}); } o.at = stamp; o.n.visible = true; o.n.position.set(p[0], p[1], p[2]); o.n.quaternion.copy(quat); o.n.scale.setScalar(size); return o; }
    const yawQ = a => q.setFromAxisAngle(Y, a), cupKey = c => `taza|${c.id}|${c.level <= .02 ? 0 : max(1, round(c.level * 5))}|${c.drink}`, dishKey = d => `plato|${d.id}|${d.left <= .02 ? 0 : max(1, ceil(d.left * 6 - .01))}`;
    function cupQ(yaw, tip, m) { q.setFromAxisAngle(Y, yaw); qa.setFromAxisAngle(X, -tip); q.multiply(qa); qb.setFromAxisAngle(Y, m < 0 ? PI - ASA : ASA); return q.multiply(qb); }
    function aim(d) { v.set(...d); side.crossVectors(Y, v); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); up.crossVectors(v, side); mtx.makeBasis(side, up, v); return q.setFromRotationMatrix(mtx); }
    function step(dt, me) {
      stamp++; drip -= dt; const steam = drip <= 0; if (steam) drip = .5; const near = p => hypot(p[0] - me[0], p[2] - me[2]) < far && abs(p[1] - me[1]) < 3.2 && sees([p[0], p[1] + .1, p[2]]); let n = 0;
      for (const M of service.mesas.values()) {
        if (!near(M.P.plate)) continue; const id = n++, P = M.P, slot = k => k + P.plate.map(x => x.toFixed(2)).join(), held = M.w?.mesa === M && M.held || {}, hc = held[P.cupHand], hf = held[P.hand], pone = M.act?.name === 'pone' ? 1 - ease(.25, .8, M.act.t / M.act.T) : 0, off = pone ? [-sin(P.yaw) * .20 * pone, .10 * pone, -cos(P.yaw) * .20 * pone] : [0, 0, 0];
        if (M.dish) { show(slot('d'), dishKey(M.dish), add(M.dish.at, off), yawQ(P.yaw + PI)); if (steam && PLATOS[M.dish.id].hot && M.dish.left > .3 && fx && hypot(P.plate[0] - me[0], P.plate[2] - me[2]) < 8 && Math.random() < .7) fx.smoke([M.dish.at[0], M.dish.at[1] + PLATOS[M.dish.id].top + .03, M.dish.at[2]], 'fuerza', 1, {tone: [.96, .95, .92], wide: .05, push: .03, rise: .20, size: .055, grow: .16, life: 1.5, alpha: .16}); }
        if (M.cup) { const T = TAZAS[M.cup.id]; if (T.base) show(slot('b'), `base|${M.cup.id}`, M.cup.at, yawQ(P.yaw)); if (hc?.what === 'cup' && hc.world && hc.fresh) { show(slot('t'), cupKey(M.cup), hc.world, cupQ(hc.yaw, hc.tip, hc.m)); if (M.splash) { M.splash = false; fx?.chips([hc.world[0], hc.world[1] + T.h, hc.world[2]], [1, .93, .72], 5, {speed: 1.0, size: .022, down: true}); } } else show(slot('t'), cupKey(M.cup), add(M.cup.at, off), cupQ(P.yaw, 0, P.m)); if (steam && M.cup.drink === 'tisana' && M.cup.level > .4 && Math.random() < .5 && fx) fx.smoke([M.cup.at[0], M.cup.at[1] + T.h, M.cup.at[2]], 'fuerza', 1, {tone: [.96, .95, .92], wide: .02, push: .02, rise: .18, size: .035, grow: .10, life: 1.2, alpha: .15}); }
        if (hf?.fresh && hf.world) { if (hf.what === 'spoon') show(slot('c'), `cuchara|${hf.full || '-'}`, hf.world, aim(hf.dir), hf.S); else if (hf.what === 'morsel') show(slot('c'), `bocado|${hf.tone}`, hf.world, yawQ(P.yaw), hf.S); } if (hc) hc.fresh = false; if (hf) hf.fresh = false;
      }
      for (const [id, task] of service.tickets || []) {
        if (task.stage !== 'emplata') continue;
        const w = service.who?.(id);
        if (!w || !near(w.pos)) continue;
        const at = w.take?.at || add(w.pos,[.28*sin(w.yaw),w.height*.56,.28*cos(w.yaw)]);
        show('chef'+id, dishKey({id:task.it.id,left:1}), at, yawQ(w.yaw));
      }
      for (const [id, E] of service.errands) {
        const T = E.tray, w = E.M && service.who?.(id); if (!near(E.at || E.bar.at)) continue; const J = w?.take, inHand = J?.held && J.at, onHand = T?.hand; if (T && T.table && !(E.stage !== 'arma' && w?.toolAt?.show > .3)) { show('ch' + id, 'charola', T.at, yawQ(T.yaw)); }
        if (E.stage === 'deja') { show('ch' + id, 'charola', E.put, yawQ(E.bar.yaw)); E.tray = {at: E.put, yaw: E.bar.yaw, table: true}; }
        if (E.stage === 'arma') for (const [i,it] of E.todo.entries()) {
          if (it.ready && !it.picked) show('pase'+id+i, dishKey({id:it.id,left:1}), it.ready, yawQ(E.bar.yaw));
        }
        if (E.tray) E.load.forEach((it, i) => { if (it === E.moving && inHand) return; if (it === E.moving && J?.put && J.u > .46) return; const p = service.onTray(E, it); if (p) show('l' + i + id, it.kind === 'dish' ? dishKey({id: it.id, left: it.left ?? 1}) : cupKey(it), p, yawQ(E.tray.yaw + PI)); }); if (E.moving && inHand) { const it = E.moving; show('m' + id, it.kind === 'dish' ? dishKey({id: it.id, left: it.left ?? 1}) : cupKey(it), [J.at[0], J.at[1] - (it.kind === 'dish' ? .055 : .10), J.at[2]], yawQ(w.yaw + PI)); } if (E.moving && !J) E.moving = null;
      }
      for (const [k, o] of live) if (o.at !== stamp) { view.scene.remove(o.n); live.delete(k); }
    }
    return {step, live, protos, dispose() { for (const o of live.values()) view.scene.remove(o.n); live.clear(); for (const o of protos.values()) view.unmodel(o); protos.clear(); }};
  }

  // La charola es una herramienta más: va en la palma izquierda, a la altura del pecho, y deja libre la derecha.
  if (O?.TOOLS && !O.TOOLS.charola) { O.TOOLS.charola = {left: true, name: 'Charola', use: 'Lleva platos y tarros.', carry: 'palma', kind: 'contundente', harmless: true, make: charola, tip: [0, 0, 0]}; O.CARRY.palma = () => ({p: [-.150, .612, .205], d: [0, 1, 0], e: [0, 0, 1], tray: true, lean: -.02}); }
  return {PLATOS, TAZAS, TRASTE, BEBIDAS, CARTA, order, lay, create, arm, settle, draw, cupPose, charola, spoon, morsel};
});
