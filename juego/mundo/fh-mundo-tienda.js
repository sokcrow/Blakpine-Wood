/* Lumen · mundo sin cuadrícula — lo que está a la vista: la mercancía en su repisa y la despensa y la tinaja de cada casa.
 * En una tienda no hay lista: te acercas a lo que quieres, lo escoges ahí mismo y quien atiende te habla desde su lugar. Lo que se llevan, ya no está.
 * figure() y nearest() son puros; create() dibuja y atiende. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(root, node ? require('./fh-mundo-cosas.js') : root.FHMundoCosas, node ? require('./fh-mundo-forja.js') : root.FHMundoForja, node ? require('./fh-mundo-rutina.js') : root.FHMundoRutina, node ? require('./fh-mundo-hogar.js') : root.FHMundoHogar, node ? require('./fh-mundo-macuto.js') : root.FHMundoMacuto, node ? require('./fh-mundo-talabarte.js') : root.FHMundoTalabarte, node ? require('./fh-mundo-ropero.js') : root.FHMundoRopero, node ? require('./fh-mundo-viveres.js') : root.FHMundoViveres, node ? require('./fh-mundo-arnes.js') : root.FHMundoArnes));
  if (node) module.exports = api;
  root.FHMundoTienda = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root, C, Forja, Rutina, Hogar, Macuto, Talabarte, Ropero, Viveres, Arnes) {
  'use strict';
  const {PI, sin, cos, hypot, abs, min, max, floor} = Math, {lathe, slab, stick, put, wedge} = C, {GOODS, coins} = Rutina;
  const roll = (r, l, cell, tint, more) => put([lathe([[0, 0, cell], [r, .001, cell], [r, l], [r, l + .001, cell], [0, l + .002]].filter((p, i) => i !== 3), {n: 9, turns: 1, tint, ink: [1, 2], ...more})], {roll: PI / 2, x: l / 2, y: r});
  // Cada producto, del tamaño que tiene. Apoyado en y = 0 y viendo hacia +z.
  const FIG = {
    // Lo que se saca de un cuerpo.
    piel_cruda: () => [slab(.3, .018, .24, 'cuero', {tint: '#8a5f3c'}), slab(.22, .02, .18, 'cuero', {at: [.01, .018, -.01], tint: '#a67c52'})],
    hueso: () => [-1, 0, 1].flatMap(m => [slab(.022, .022, .2, 'costal', {at: [m * .04, 0, 0], yaw: m * .3, tint: '#e6dfcd'}), slab(.042, .03, .03, 'costal', {at: [m * .07, 0, .09], tint: '#e6dfcd'})]),
    organo: () => [slab(.1, .13, .1, 'tela', {tint: '#8c3a3a'}), slab(.11, .02, .11, 'laton', {at: [0, .13, 0]})],
    glandula: () => [slab(.07, .05, .07, 'tela', {tint: '#6f8a3e'}), slab(.03, .03, .03, 'tela', {at: [0, .05, 0], tint: '#93b04e'})],
    gelatina: () => [slab(.14, .07, .14, 'tela', {tint: '#b08a3a'}), slab(.09, .04, .09, 'tela', {at: [0, .07, 0], tint: '#caa64e'})],
    pieza: () => [slab(.13, .05, .13, 'laton', {}), slab(.06, .08, .06, 'laton', {at: [0, .05, 0]}), slab(.18, .02, .025, 'laton', {at: [0, .08, 0]})],
    botas_nieve: () => [-1, 1].flatMap(m => [slab(.11, .035, .28, 'cuero', {at: [m * .075, 0, .02], tint: '#3a2a1e'}), slab(.095, .07, .24, 'cuero', {at: [m * .075, .035, .02], tint: '#7a5a3e'}), slab(.10, .17, .12, 'cuero', {at: [m * .075, .09, -.045], tint: '#7a5a3e'}), slab(.125, .055, .15, 'costal', {at: [m * .075, .24, -.045], tint: '#ece6da'})]),
    sandalias: () => [-1, 1].flatMap(m => [slab(.09, .022, .26, 'cuero', {at: [m * .065, 0, 0], tint: '#8f6238'}), slab(.10, .03, .03, 'cuero', {at: [m * .065, .022, .06], tint: '#5a3a22'}), slab(.10, .045, .025, 'cuero', {at: [m * .065, .022, -.07], tint: '#5a3a22'})]),
    guantes: () => [-1, 1].flatMap(m => [slab(.085, .035, .13, 'cuero', {at: [m * .065, 0, .03], tint: '#6f4e36'}), slab(.030, .030, .06, 'cuero', {at: [m * .02, .003, .02], tint: '#6f4e36'}), ...[-.027, 0, .027].map(x => slab(.022, .028, .07, 'cuero', {at: [m * .065 + x, .003, .125], tint: '#6f4e36'})), slab(.10, .045, .045, 'costal', {at: [m * .065, 0, -.055], tint: '#ece6da'})]),
    bufanda: () => [...put(roll(.055, .22, 'tela', '#a34a3e'), {}), slab(.09, .012, .2, 'tela', {at: [-.05, 0, .12], tint: '#a34a3e'}), slab(.09, .013, .03, 'tela', {at: [-.05, 0, .20], tint: '#d8cdb4'})],
    capa: () => [slab(.34, .05, .26, 'tela', {tint: '#5f6c56'}), slab(.32, .045, .24, 'tela', {at: [0, .05, 0], tint: '#556150'}), slab(.17, .05, .15, 'tela', {at: [0, .095, -.02], tint: '#4a5545'}), slab(.035, .02, .035, 'laton', {at: [0, .145, .05]})],
    manto: () => [...put(roll(.12, .40, 'costal', '#8a6a4a'), {}), ...[-.205, .205].map(x => put([lathe([[.125, 0, 'costal'], [.13, .03], [.11, .045], [0, .045]], {n: 9, turns: 1, tint: '#ece6da'})], {roll: x < 0 ? PI / 2 : -PI / 2, x: x + (x < 0 ? .02 : -.02), y: .12})).flat(), ...[-.09, .09].map(x => slab(.03, .255, .255, 'cuero', {at: [x, -.004, 0], tint: '#4a3020'}))],
    pan: () => C.goods('hogaza'), fruta: () => C.goods('canasta:0'), verdura: () => [...put(C.goods('col'), {x: -.07}), ...put(C.goods('col'), {x: .09, z: .04, size: .85})],
    queso: () => C.goods('queso'), 
    pescado: () => [...put(C.fish(.34), {x: -.17, y: .05, yaw: PI / 2}), slab(.42, .015, .2, 'tapa')], 
    cerveza: () => [lathe([[.055, 0, 'cubeta'], [.06, .02], [.056, .13], [.06, .15], [.052, .15, 'costal'], [.035, .175], [0, .18]], {n: 9, turns: 1, ink: [0, 3]}), stick([.055, .04, 0], [.095, .06, 0], .018), stick([.095, .055, 0], [.095, .12, 0], .018), stick([.095, .115, 0], [.055, .13, 0], .018)], vino: () => put(Forja.tool('jarra'), {y: 0}).length ? stand(Forja.tool('jarra')) : [], comida: () => [lathe([[.07, 0, 'barro'], [.13, .035], [.135, .05], [.115, .048], [.10, .035, 'calabaza'], [0, .05]], {n: 11, turns: 1, ink: [1]}), ...put(C.goods('hogaza'), {x: .19, size: .6})],
    cuarto_lujo: () => [...put(FIG.cuarto(), {}), slab(.10, .018, .08, 'tela', {at: [0, .008, -.05], tint: '#7d3f38'}), slab(.03, .02, .16, 'tela', {at: [.0, .014, -.02], tint: '#c9973f'})],
    cuarto: () => [lathe([[.045, .012, 'laton'], [.045, .024, 'laton'], [0, .024]], {n: 9, turns: 1}), slab(.022, .014, .15, 'laton', {at: [0, .012, .10]}), slab(.05, .014, .02, 'laton', {at: [.022, .012, .15]}), slab(.05, .014, .02, 'laton', {at: [.022, .012, .115]}), slab(.16, .012, .3, 'cuero', {at: [0, 0, .06]})],
    aceite: () => C.bottle(3, '#e0b25a'),
    mochila: () => Macuto.figure({fina: false}), 
    // Las bolsas, el carcaj y las flechas: fh-mundo-talabarte. Lo demás que falta aquí: fh-mundo-viveres.
    ...Object.fromEntries(Talabarte.ALL.map(id => [id, () => Talabarte.figure(id, {fina: false, cinto: false})])),
    costal: () => put(C.sack('#e2cfa6'), {size: .5}),
    farol: () => [slab(.13, .025, .13, 'fierro'), slab(.095, .14, .095, 'laton', {at: [0, .025, 0], tint: '#ffd98a'}), ...[-1, 1].flatMap(a => [-1, 1].map(b => slab(.014, .15, .014, 'fierro', {at: [a * .055, .025, b * .055], ink: false}))), lathe([[.085, .165, 'fierro'], [.03, .215], [0, .22]], {n: 6, turns: 1}), stick([-.03, .215, 0], [0, .27, 0], .01, 'fierro'), stick([.03, .215, 0], [0, .27, 0], .01, 'fierro')],
    pocion: () => C.bottle(0, '#d0483e'), sal: () => [lathe([[.07, 0, 'barro'], [.09, .05], [.08, .11], [.07, .11, 'costal'], [0, .15]], {n: 9, turns: 1, tint: '#f4f6fa'})], 
    ceramica: () => C.jug(.42), 
    daga: () => lay([wedge(.030, .012, .006, .004, .2), slab(.09, .018, .018, 'laton', {at: [0, -.009, -.012]}), stick([0, 0, -.02], [0, 0, -.12], .022, 'cuero')], .02), espada: () => lay([wedge(.042, .014, .012, .005, .46), slab(.15, .022, .024, 'laton', {at: [0, -.011, -.016]}), stick([0, 0, -.03], [0, 0, -.16], .026, 'cuero'), ...put([lathe([[0, 0, 'laton'], [.024, .012], [.024, .03], [0, .042]], {n: 7, turns: 1})], {tip: -PI / 2, z: -.155})], .025),
    hacha: () => stand(put(Forja.tool('hacha'), {tip: PI / 2})),
    pico: () => stand(put(Forja.tool('pico'), {tip: PI / 2})),
    hierro: () => [slab(.24, .05, .08, 'fierro')],
    acero: () => [slab(.26, .04, .07, 'acero')],
    sal_refinada: () => FIG.sal(),
    espada_larga: () => lay([wedge(.055, .014, .012, .005, .83),
      slab(.19, .02, .022, 'laton'), stick([0, 0, 0], [0, 0, -.2], .024, 'cuero')], .025),
    bisagras: () => [slab(.11, .01, .075, 'fierro'), stick([0,.012,-.04], [0,.012,.04], .011, 'laton')],
    ganzuas: () => [-.02, 0, .02].flatMap(x => [
      stick([x,.006,-.06], [x,.006,.05], .005, 'acero'),
      stick([x,.006,.05], [x+.012,.006,.06], .004, 'acero')]),
    anzuelos: () => [-.016,.016].flatMap(x => [
      stick([x,.004,-.03], [x,.004,.02], .003, 'acero'),
      stick([x,.004,.02], [x+.01,.004,.025], .003, 'acero'),
      stick([x+.01,.004,.025], [x+.017,.004,.01], .003, 'acero')]),
    martillo: () => stand(put(Forja.tool('martillo'), {tip: PI / 2, z: -.06})), };
  for (const id of Viveres.ALL) FIG[id] = () => Viveres.figure(id, {fina: false});
  const lay = (l, y) => put(l, {y, z: 0}), stand = l => { const y = min(...l.map(s => s.lo[1])); return put(l, {y: -y}); };
  /* La ropa doblada: una figura por forma, con los colores de cada prenda (fh-mundo-ropero). */
  const both = f => [-1, 1].flatMap(f), FOLD = {
    camisa: (a, b) => [slab(.30, .05, .27, 'tela', {tint: a}), slab(.29, .04, .26, 'tela', {at: [0, .05, 0], tint: a}), ...both(m => [slab(.07, .022, .22, 'tela', {at: [m * .105, .09, -.01], tint: a, yaw: m * .10})]), slab(.13, .028, .05, 'tela', {at: [0, .09, -.10], tint: b}), slab(.022, .012, .17, 'tela', {at: [0, .09, .035], tint: b}), ...[0, 1, 2].map(i => slab(.016, .010, .016, 'laton', {at: [0, .101, -.03 + i * .055], ink: false}))],
    vestido: (a, b) => [slab(.32, .055, .28, 'tela', {tint: a}), slab(.30, .045, .26, 'tela', {at: [0, .055, 0], tint: a}), slab(.31, .012, .035, 'tela', {at: [0, .10, .11], tint: b}), slab(.17, .03, .06, 'tela', {at: [0, .10, -.09], tint: b}), slab(.30, .014, .03, 'tela', {at: [0, .10, .01], tint: b})],
    pantalon: (a, b) => [slab(.25, .045, .30, 'tela', {tint: a}), ...both(m => [slab(.118, .04, .29, 'tela', {at: [m * .063, .045, 0], tint: a})]), slab(.25, .05, .04, 'cuero', {at: [0, .044, -.13], tint: b}), slab(.03, .02, .02, 'laton', {at: [0, .09, -.115]})],
    falda: (a, b) => [slab(.30, .04, .24, 'tela', {tint: a}), ...[-2, -1, 0, 1, 2].map(i => slab(.052, .03, .23, 'tela', {at: [i * .059, .04, .005], tint: i % 2 ? b : a})), slab(.30, .05, .035, 'tela', {at: [0, .035, -.115], tint: b})],
    botas: (a, b, c) => both(m => [slab(.10, .03, .27, 'cuero', {at: [m * .075, 0, .02], tint: '#2a1e16'}), slab(.088, .065, .23, c, {at: [m * .075, .03, .02], tint: a}), slab(.092, .22, .115, c, {at: [m * .075, .08, -.04], tint: a}), slab(.10, .03, .125, c, {at: [m * .075, .275, -.04], tint: b}), slab(.096, .016, .03, 'laton', {at: [m * .075, .095, .035]})]),
    zapatos: (a, b) => both(m => [slab(.09, .022, .25, 'cuero', {at: [m * .065, 0, 0], tint: '#3a2a1e'}), slab(.082, .05, .13, 'cuero', {at: [m * .065, .022, .05], tint: a}), slab(.084, .065, .10, 'cuero', {at: [m * .065, .022, -.065], tint: a}), slab(.05, .016, .05, 'cuero', {at: [m * .065, .072, .045], tint: b})]),
    guantes: (a, b, c) => both(m => [slab(.085, .035, .13, c, {at: [m * .065, 0, .03], tint: a}), slab(.030, .030, .06, c, {at: [m * .02, .003, .02], tint: a}), ...[-.027, 0, .027].map(x => slab(.022, .028, .07, c, {at: [m * .065 + x, .003, .125], tint: a})), slab(.10, .045, .045, 'tela', {at: [m * .065, 0, -.055], tint: b})]),
    gorro: (a, b) => [lathe([[.105, 0, 'tela'], [.115, .03], [.105, .09], [.07, .14], [0, .16]], {n: 11, turns: 1, tint: a, ink: [1]}), lathe([[.118, .002, 'tela'], [.124, .02], [.118, .04]], {n: 11, turns: 1, tint: b})],
    sombrero: (a, b) => [lathe([[0, 0, 'tela'], [.21, .004], [.215, .02], [.10, .03]], {n: 13, turns: 1, tint: a, ink: [1]}), lathe([[.10, .02, 'tela'], [.085, .12], [.045, .22], [0, .30]], {n: 11, turns: 1, tint: a}), lathe([[.106, .024, 'laton'], [.103, .05]], {n: 11, turns: 1, tint: b})],
    casco: (a, b) => [lathe([[.155, 0, 'metal'], [.16, .012], [.105, .035], [.105, .09], [.075, .15], [0, .18]], {n: 11, turns: 1, tint: a, ink: [1, 2]}), slab(.022, .13, .016, 'metal', {at: [0, -.01, .108], tint: a}), lathe([[.108, .038, 'cuero'], [.108, .055]], {n: 11, turns: 1, tint: b})],
    capa: (a, b) => [slab(.33, .05, .26, 'tela', {tint: a}), slab(.31, .045, .24, 'tela', {at: [0, .05, 0], tint: a}), slab(.32, .012, .03, 'tela', {at: [0, .095, .10], tint: b}), slab(.17, .045, .13, 'tela', {at: [0, .095, -.03], tint: a}), slab(.035, .02, .035, 'laton', {at: [0, .14, .02]})],
    rollo: (a, b) => [...put(roll(.055, .22, 'tela', a), {}), slab(.09, .012, .2, 'tela', {at: [-.05, 0, .12], tint: a}), slab(.09, .013, .03, 'tela', {at: [-.05, 0, .20], tint: b})],
    cinto: (a, b) => [lathe([[.105, 0, 'cuero'], [.11, .004], [.11, .055], [.104, .06]], {n: 13, turns: 2, tint: a, ink: [1, 2]}), slab(.065, .058, .02, 'laton', {at: [0, .002, .112], tint: b}), slab(.05, .045, .20, 'cuero', {at: [.12, 0, .05], yaw: .5, tint: a})],
    collar: (a, b) => [...Array.from({length: 14}, (_, i) => { const t = i / 14 * 2 * PI; return slab(.024, .018, .024, 'laton', {at: [sin(t) * .10, 0, cos(t) * .085], yaw: t, tint: i % 3 ? a : b, ink: false}); }), ...put([lathe([[.036, 0, 'laton'], [.036, .016], [0, .026]], {n: 9, turns: 1, tint: a})], {z: .115})],
    aro: (a, b) => [lathe([[.10, 0, 'metal'], [.104, .004], [.104, .03], [.10, .034]], {n: 15, turns: 2, tint: a, ink: [1, 2]}), ...[-1, 0, 1].map(i => slab(.02, i ? .035 : .06, .012, 'metal', {at: [sin(i * .5) * .104, .03, cos(i * .5) * .104], yaw: i * .5, tint: a})), slab(.022, .022, .014, 'pintada', {at: [0, .034, .112], tint: b})],
    parche: (a, b, c) => [lathe([[0, 0, c], [.05, .003], [.05, .014], [0, .022]], {n: 9, turns: 1, tint: a}), ...both(m => [slab(.13, .008, .014, c, {at: [m * .10, .004, -.02], yaw: m * .3, tint: b})])],
    aretes: (a, b) => both(m => put([lathe([[.036, 0, 'laton'], [.044, .004], [.044, .012], [.036, .016]], {n: 11, turns: 2, tint: a, ink: [1, 2]}), slab(.018, .018, .03, 'laton', {at: [0, 0, .055], tint: b})], {x: m * .055})),
    anteojos: (a, b) => [...both(m => [...put([lathe([[.052, 0, 'metal'], [.062, .005], [.062, .02], [.052, .024]], {n: 13, turns: 2, tint: a, ink: [1, 2]}), lathe([[.052, .008, 'pintada'], [0, .016]], {n: 13, turns: 2, tint: b, ink: false})], {x: m * .07}), slab(.012, .012, .12, 'metal', {at: [m * .126, .004, -.06], tint: a})]), slab(.03, .012, .016, 'metal', {at: [0, .006, 0], tint: a})],
    cinta: (a, b) => [lathe([[.098, 0, 'tela'], [.106, .006], [.106, .05], [.098, .056]], {n: 13, turns: 2, tint: a, ink: [1, 2]}), lathe([[.107, .02, 'tela'], [.107, .034]], {n: 13, turns: 1, tint: b, ink: false})],
    plumas: (a, b) => [-1, 0, 1].flatMap(m => [slab(.034, .008, .19, 'tela', {at: [m * .038, abs(m) * -.002 + .004, .04], yaw: m * .26, tint: m ? a : b}), slab(.007, .012, .24, 'tela', {at: [m * .036, .005, .02], yaw: m * .26, tint: '#d8cdb4'})]).concat(slab(.06, .02, .03, 'cuero', {at: [0, .002, -.085]})),
  };
  for (const [good, p] of Object.entries(Ropero.PIECES)) if (p.fold) FIG[good] = () => FOLD[p.fold](p.color, p.color2, p.magic ? 'tela' : 'cuero');
  // En el estante la armadura va doblada como un jubón; la de verdad se ve al probársela.
  for (const good of Object.keys(Arnes.goods)) { const {slot, id} = Arnes.of(good), t = Arnes.type(slot, id); FIG[good] = () => FOLD[{pecho: 'camisa', casco: 'casco', piernas: 'pantalon', guantes: 'guantes', botas: 'botas'}[slot]](...({ligera: ['#6a4630', '#8a6a4a'], media: ['#8d949a', '#5a3d2c'], pesada: ['#aeb4ba', '#6f767c']})[t], t === 'ligera' ? 'cuero' : 'metal'); }
  const figure = good => { const f = FIG[good]; return f ? f() : C.goods('caja'); };
  // Lo que se ve de cada producto: se reparte lo que queda entre sus lugares, primero uno en cada uno.
  function shown(slots, stock) { const seen = {}, out = [], most = max(0, ...slots.map(s => s.units.length)); for (let k = 0; k < most; k++) for (const s of slots) if (k < s.units.length) { const n = seen[s.good] = (seen[s.good] || 0) + 1; if (n <= (stock[s.good] || 0)) out.push({slot: s, k, at: s.units[k]}); } return out; }
  // Lo que se tiene enfrente: de lo que hay a la mano, lo que está más de frente. keep: lo que ya se miraba, para que no brinque.
  function nearest(list, pos, yaw, keep = null) { let best = null, top = .62; for (const u of list) { const dx = u.at[0] - pos[0], dz = u.at[2] - pos[2], d = hypot(dx, dz); if (d > 1.65 || d < .12 || abs(u.at[1] - pos[1] - .9) > 1.4) continue; const f = (dx * sin(yaw) + dz * cos(yaw)) / d, k = f - d * .12 + (keep && keep.slot === u.slot ? .05 : 0); if (f > .7 && k > top) { best = {...u, f, d}; top = k; } } return best; }

  function create({THREE, view, place, market, hogar, people, folk = people, el, hud, drawer, say, stow, h}) {
    const shops = {}, tag = el('button', 'm-price'); tag.type = 'button'; tag.hidden = true; tag.tabIndex = -1; tag.onclick = () => choose(); hud.append(tag); let focus = null, held = null, open = null, spin = 0, wait = 0;
    const posadas = new Set((place.houses || []).filter(h => h.rooms?.some(r => r.tier)).map(h => h.id));
    for (const s of place.slots || []) if (market?.shops[s.shop] && !posadas.has(s.shop)) (shops[s.shop] ||= {id: s.shop, slots: [], list: [], key: '', node: null}).slots.push(s);
    const minds = id => people.find(p => p.shop === id && p.w && p.mind), seller = id => { const p = minds(id); return p && p.mind.selling ? p : null; };
    // Un puesto en la calle se levanta al irse quien lo atiende; adentro, la mercancía se queda.
    const out = s => s.slots.some(q => q.house) || !!folk.find(p => p.shop === s.id && (p.mind?.selling || p.day && Rutina.at(p.day, h.minutes()).sells));
    // El maniquí de la tienda, con un conjunto de esta semana.
    const offer = id => { return Arnes.week(market.shops[id].craft, (h.place || '') + id, today()); }, dolls = (place.houses || []).flatMap(H => (H.dummies || []).filter(d => market?.shops[d.shop] && Arnes.week(market.shops[d.shop].craft, '').length).map(d => ({slot: {shop: d.shop, house: H, doll: true, yaw: d.yaw}, k: 0, at: [d.at[0], d.at[1] + .9, d.at[2]], foot: d.at, on: null, id: null})));
    function dress(d) { const want = h.stand && near(d.at, 16) ? offer(d.slot.shop)[0] : null; if (want !== d.id) { d.on?.drop(); d.on = want ? h.stand(want, d.foot, d.slot.yaw) : null; d.id = want; } d.on?.step(); }
    const near = (at, far) => { const p = h.me().pos; return hypot(at[0] - p[0], at[1] - p[2]) < far; };
    // La ropa va aparte: es la prenda del Motor, doblada. La que falta se pide y el estante se acomoda al llegar.
    const real = g => !!h.doblez && !!Ropero.PIECES[g];
    function shelve(s, list) { for (const o of s.cloth || []) o.dispose(); s.cloth = []; for (const u of list) { const o = h.cloth(u.slot.good, u.at, u.slot.yaw + sin(u.at[0] * 7 + u.k * 3) * .12, .86); if (o) s.cloth.push(o); else if (h.doblez.get(u.slot.good) === null && !(s.asked ||= new Set()).has(u.slot.good)) { s.asked.add(u.slot.good); h.doblez.ask(u.slot.good).then(() => { s.key = ''; }); } } }
    function draw(o, list) { if (o.node) { view.unmodel(o.node); o.node = null; } if (list.length) { o.node = view.model(list); o.node.traverse(m => { m.frustumCulled = true; }); } }
    function stock(s) {
      const nearBy = s.slots.some(q => near(q.at, 34)), live = nearBy && out(s), hide = held && held.shop === s.id ? held.key : '', key = live ? JSON.stringify(market.shops[s.id].stock) + hide : 'no'; if (key === s.key) return; s.key = key; s.list = live ? shown(s.slots, market.shops[s.id].stock) : [];
      const seen = s.list.filter(u => !held || held.slot !== u.slot || held.k !== u.k); if (h.doblez) shelve(s, seen.filter(u => real(u.slot.good))); draw(s, seen.filter(u => !real(u.slot.good)).flatMap(u => put(figure(u.slot.good), {x: u.at[0], y: u.at[1], z: u.at[2], yaw: u.slot.yaw + sin(u.at[0] * 7 + u.k * 3) * .12})));
    }
    // La casa: el agua de la tinaja a su nivel, la cubeta junto a ella (si nadie la trae) y la comida, cada cosa donde se guarda.
    const homes = (place.homes || []).map(o => ({...o, node: null, key: ''}));
    function keepHouse(o) {
      const on = near(o.vat.at, 16) && place.within(h.me().pos[0], h.me().pos[2], h.me().pos[1] + .5) === o.house, H = hogar.homes[o.id], key = on ? H.agua + '·' + H.fuera + '·' + H.comida.map(f => f.good + (f.sal ? '+' : '')).join() : 'no'; if (key === o.key) return; o.key = key; if (!on) return draw(o, []);
      const list = [], V = o.vat, k = hogar.level(o.id);
      // Marcas interiores de arcilla esmaltada, una por cubeta.
      for (let i = 1; i <= 4; i++) {
        const y = .13 + i*.125, r = .25 - .015*(y-.12)/.54;
        list.push(...put([lathe([[r-.004,0,'barro'],[r-.004,.012]], {n:13, turns:1, tint:'#ebc381'})],
          {x:V.at[0], y:V.y+y, z:V.at[1]}));
      }
      if (k > 0) list.push(...put([lathe([[.246, 0, 'tela'], [0, .001]], {n: 13, turns: 1, tint: '#4fb4cc', ink: []})], {x: V.at[0], y: V.y + .13 + .5 * k, z: V.at[1]}));
      const away = [o.house.center[0] - V.at[0], o.house.center[1] - V.at[1]], side = abs(away[0]) > abs(away[1]) ? [0, Math.sign(away[1]) || 1] : [Math.sign(away[0]) || 1, 0]; if (!H.fuera) list.push(...put(C.bucket(null), {x: V.at[0] + side[0] * .56, y: V.y, z: V.at[1] + side[1] * .56, yaw: 1}));
      const used = {arriba: 0, medio: 0, abajo: 0, cuelga: 0}, L = o.larder; for (const f of L ? H.comida : []) { const G = Hogar.GUARDA[f.good]; let row = G.en; if (used[row] >= 4) row = ['medio', 'arriba', 'abajo'].find(r => used[r] < 4); if (!row) continue; const p = L[row][used[row]++]; if (row === 'cuelga') list.push(...hang(f, p, L.yaw)); else list.push(...put(figure(f.good), {x: p[0], y: p[1], z: p[2], yaw: L.yaw + sin(p[0] * 9) * .2, size: .92})); }
      draw(o, list);
    }
    // Colgado de un gancho; lo salado se ve blanco de sal.
    function hang(f, p, yaw) { const pale = f.sal ? '#f4ece0' : '#ffffff', y = p[1]; return [...(f.good === 'pescado' ? put(C.fish(.3).map(s => ({...s, tint: pale})), {tip: PI / 2, x: p[0], y: y - .10, z: p[2], yaw}) : put([lathe([[.02, 0, 'mango'], [.03, .05, 'pintada'], [.075, .15], [.07, .24], [.02, .3]], {n: 8, turns: 1, tint: f.sal ? '#c98a78' : '#b8503f'})], {roll: PI, x: p[0], y: y - .06, z: p[2], yaw})), stick([p[0], y - .11, p[2]], [p[0], y + .01, p[2]], .012, 'soga', {ink: false})]; }

    // ---- escoger
    const today = () => floor(h.stamp() / 1440), rate = p => h.bare() ? 1.2 : p?.deal && p.deal.day === today() ? p.deal.k : 1;
    function label(u) { if (u.slot.doll) { const id = offer(u.slot.shop)[0], p = seller(u.slot.shop); return [Arnes.name('pecho', id), coins(Arnes.SLOTS.reduce((n, s) => n + market.price(Arnes.good(s, id), rate(p)), 0))]; } const g = GOODS[u.slot.good], p = seller(u.slot.shop); return [g.name, `${coins(market.price(u.slot.good, rate(p)))}`]; }
    function lift(u) { const was = held; if (was?.cloth) was.cloth.dispose(); else if (was?.node) view.unmodel(was.node); if (u?.slot.doll) held = {slot: u.slot, k: 0, at: u.at, shop: null, key: '', cloth: null, node: null}; else { const cl = u && real(u.slot.good) ? h.cloth(u.slot.good, u.at, u.slot.yaw) : null; held = u ? {slot: u.slot, k: u.k, at: u.at, shop: u.slot.shop, key: '#' + u.slot.units[u.k].join(), cloth: cl, node: cl ? cl.group : u && real(u.slot.good) ? null : view.model(put(figure(u.slot.good), {size: 1.12}))} : null; } for (const s of [was?.shop, held?.shop]) if (s && shops[s]) stock(shops[s]); if (u) { const [a, b] = label(u); tag.replaceChildren(el('strong', '', a), el('span', '', b)); tag.setAttribute('aria-label', `Elegir: ${a}, ${b}`); } }
    // Lo que contesta quien vende va en su globo; en la hoja queda la mercancía y el trato.
    let told = ''; const tell = (p, what, o, secs = 9) => { const t = told = h.trato().charla.sell(p, what, o); if (open) h.trato().hold(p, t); else h.trato().bubble(p, t, secs); p.b.feel(what === 'vende' ? 'feliz' : what === 'nofia' ? 'triste' : 'calma', 1); return t; };
    function shut(word = false) { if (!open) return; const p = open.p; open = null; drawer.hidden = true; drawer.classList.remove('talk'); if (word && p) tell(p, 'adios', {}, 4); }
    function choose() {
      if (!focus) return; if (focus.slot.doll) return counter(focus.slot.shop, Arnes.good('pecho', offer(focus.slot.shop)[0])); const s = focus.slot, g = GOODS[s.good], p = seller(s.shop); if (!p) { const q = minds(s.shop); const L = h.law?.(); if (!L || g.now) return say(q ? `Nadie atiende ahora. ${opens(q)}` : 'Nadie atiende ahora.', 'ya', {short: 'Nadie atiende'}); return sheet(g.name, [el('p', 'm-words', `Nadie atiende.${q ? ' ' + opens(q) : ''}`)], [['Llevártelo sin pagar', () => { drawer.hidden = true; L.shelf(s.shop, s.good); stock(shops[s.shop]); }]]); } if (h.law?.()?.wanted) return h.trato().voice(p, 'Primero arregla lo tuyo con la guardia.', 'bad');
      open = {slot: s, p, u: focus}; aim(); p.chat = 6; h.turnTo(focus.at); const k = rate(p), o = {thing: g.name, price: coins(market.price(s.good, k)), left: market.shops[s.shop].stock[s.good], k}; show(tell(p, 'mira', o));
    }
    // La cámara se asoma por encima del hombro para ver bien lo que se escoge, y al cerrar vuelve a donde estaba.
    let peep = null; const wrap = a => Math.atan2(sin(a), cos(a));
    function aim() { const c = h.cam, back = h.me().yaw + PI, off = wrap(c.yaw - back); peep ||= {yaw: c.yaw, pitch: c.pitch, far: c.far}; Object.assign(peep, {to: back + (off < 0 ? -.72 : .72), up: .42, near: 2.7, live: true, t: 0}); }
    function glide(dt) { if (!peep) return; const c = h.cam, k = min(1, dt * 5), on = !!open; if (!on && peep.live) { peep.live = false; peep.t = 0; } peep.t += dt; if (peep.t > .9) { if (!on) peep = null; return; } c.yaw += wrap((on ? peep.to : peep.yaw) - c.yaw) * k; c.pitch += ((on ? peep.up : peep.pitch) - c.pitch) * k; c.far += ((on ? peep.near : peep.far) - c.far) * k; }
    // A qué hora vuelve a atender, según su día.
    function opens(p) { const m = h.minutes(), l = (p.day || []).filter(e => e.sells), e = l.find(e => e.at > m) || l[0]; return e ? `Vuelve a las ${floor(e.at / 60)}:${String(e.at % 60).padStart(2, '0')}.` : ''; }
    function show(text) {
      const {slot: s, p} = open, g = GOODS[s.good], T = h.trato(), k = rate(p), c = market.price(s.good, k), n = market.shops[s.shop].stock[s.good] || 0, head = el('header'), x = el('button', '', '✕'), words = el('p', text === told ? 'm-sordo' : 'm-words', text), row = el('div', 'm-row'), add = (t, f, cls = '') => { const b = el('button', cls, t); b.type = 'button'; b.onclick = f; row.append(b); return b; }; x.type = 'button'; x.setAttribute('aria-label', 'Dejarlo en su lugar'); x.onclick = () => shut(true); head.append(el('h2', '', g.name), x); words.setAttribute('role', 'status');
      if (market.shops[s.shop].stock.ganzuas > 0) {
        add('Kit de ladrón · ' + coins(market.price('ganzuas', k)), () => {
          if (!h.room('ganzuas', 1)) return show('No cabe en tu mochila.');
          const sale = market.buy(s.shop, 'ganzuas', k);
          if (!sale.ok) return show(sale.why);
          stow(); h.action(); show('Guardas el kit de ladrón en tu mochila.');
        });
      }
      if (n > 0) { const b = add(g.sleep ? `Tomar el cuarto · ${coins(c)}` : `Llevar · ${coins(c)}`, () => buy(1), 'main'); if (!g.now && c <= 50 && n >= 5) add(`Llevar 5 · ${coins(c * 5)}`, () => buy(5)); void b; } add(`Platicar con ${T.label(p).toLowerCase() === T.label(p) ? T.label(p) : T.book[p.id] === 'trato' ? T.label(p) : (p.fem ? 'la ' : 'el ') + T.label(p).toLowerCase()}`, () => { shut(); T.talk(p); }); if (n > 0 && !g.now && h.law?.()) add('Guardártelo sin pagar', () => { const at = held && [...held.at]; shut(); if (h.law().shelf(s.shop, s.good) && at) h.reach?.(at, {good: s.good}); stock(shops[s.shop]); }); if (wears(s.shop)) add('Ver ropa y armaduras', () => { shut(); counter(s.shop); }); add('Dejar', () => shut(true));
      drawer.className = 'm-panel talk'; drawer.setAttribute('aria-label', g.name); drawer.replaceChildren(head, words, el('p', 'm-help', `${n > 0 ? n === 1 ? 'Queda uno' : `Quedan ${n}` : 'Ya no queda'} · Traes ${coins(market.purse)}${k < 1 ? ' · Con rebaja' : k > 1 ? ' · Más caro: traes el arma en la mano' : ''}`), row); drawer.hidden = false; (row.querySelector('.main') || x).focus({preventScroll: true});
    }
    function buy(n) {
      const {slot: s, p} = open, g = GOODS[s.good], k = rate(p), c = market.price(s.good, k); if (market.purse < c * n) return show(tell(p, 'nofia', {price: coins(c * n)})); const fits = g.now ? n : h.room?.(s.good, n) ?? n; if (!fits) { show('Así no te lo llevas: ya no te cabe.'); return say('No te cabe. Abre tu mochila para acomodar o dejar algo.', 'bad', {short: 'No te cabe'}); } n = min(n, fits); const sale = market.buy(s.shop, s.good, k, n), got = sale.n || 0; if (!got) return show(tell(p, 'mira', {thing: g.name, price: coins(c), k})); stow(); h.action(); if (g.sleep) { shut(); return h.lodge(p, s.good); } if (held) h.reach?.([...held.at], {good: s.good});
      say(`${g.now ? 'Te sirven' : 'Llevas'}: ${g.name.toLowerCase()}${got > 1 ? ' ×' + got : ''}, ${coins(sale.cost)}.`, 'good', {short: g.name + (got > 1 ? ' ×' + got : '')}); const t = tell(p, 'vende'); stock(shops[s.shop]); const next = shops[s.shop].list.find(u => u.slot === s) || shops[s.shop].list.find(u => u.slot.good === s.good); if (next) lift(next); else lift(null); show(t);
    }

    /* El mostrador: la ropa y la armadura de quien vende, puestas en ti antes de pagar (las dibuja fh-mundo-mochila). Solo se abre con quien atiende o con el maniquí. */
    const wears = id => !!h.wardrobe && (h.medida && !!market?.shops[id] && h.medida().here(id, h.stamp()).length > 0 || Object.keys(market?.shops[id]?.stock || {}).some(g => GOODS[g]?.wear && market.shops[id].stock[g] > 0));
    function counter(id, good = null) {
      const p = seller(id), S = market.shops[id]; if (!p) { const q = minds(id); return say(q ? `Nadie atiende ahora. ${opens(q)}` : 'Nadie atiende ahora.', 'ya', {short: 'Nadie atiende'}); } if (h.law?.()?.wanted) return h.trato().voice(p, 'Primero arregla lo tuyo con la guardia.', 'bad'); if (!wears(id)) return;
      const k = rate(p), sets = new Set(offer(id)), plain = new Set(Arnes.bases(S.craft, (h.place || '') + id, today())), shown_ = g => { const a = Arnes.of(g); return !a || sets.has(a.id) || plain.has(a.id) || S.stock[g] > (S.full[g] || 0); }, here = () => seller(id) === p ? null : {ok: false, why: 'Ya no atiende.'}, paid = r => { if (r.ok) { stow(); h.action(); if (shops[id]) stock(shops[id]); p.b.feel('feliz', 1); } return r; };
      h.wardrobe({name: S.name, sets: [...sets], hold: () => { p.chat = max(p.chat || 0, 1.5); }, list: () => Object.keys(S.stock).filter(g => GOODS[g].wear && S.stock[g] > 0 && shown_(g)).map(g => ({good: g, n: S.stock[g], cost: market.price(g, k)})),
        /* una armadura que no cabe queda a los pies, lista para ponérsela */
        buy: good => here() || (!Arnes.of(good) && !(h.room?.(good, 1) ?? 1) ? {ok: false, why: 'No te cabe. Acomoda tus cosas primero.'} : paid(market.buy(id, good, k))), buyAll: goods => here() || paid(market.buyAll(id, goods, k)),
        // Por encargo: lo que hace esta tienda y no tiene a la vista. Y el ajuste de talla.
        ...(h.medida && (S.craft || h.medida().here(id, h.stamp()).length) && (() => { const D = h.medida(), now = () => h.stamp(), Md = root.FHMundoMedida, pay = c => { if (market.purse < c) return false; market.purse -= c; S.coins += c; return true; }; return {
          options: () => Arnes.bespoke(S.craft).filter(g => GOODS[g] && !(S.stock[g] > 0 && shown_(g))).map(g => ({good: g, cost: market.price(g, k), days: Md.days(g)})),
          order: goods => here() || paid(D.order({shop: id, goods, cost: goods.reduce((n, g) => n + market.price(g, k), 0), now: now(), pay})), orders: () => D.here(id, now()).map(o => ({...o, left: D.left(o, now())})),
          collect: oid => here() || paid((r => { if (r.ok) for (const g of r.goods) market.bag[g] = (market.bag[g] || 0) + 1; return r; })(D.collect(oid, {now: now(), pay}))), fits: g => Arnes.fits(S.craft, g), fee: g => Md.fee(GOODS[g].cost), fit: (g, done) => here() || paid(pay(Md.fee(GOODS[g].cost)) ? (done(), {ok: true}) : {ok: false, why: 'Te falta dinero para el ajuste.'})}; })())}, good || (Arnes.TRADES[S.craft]?.only ? Object.keys(S.stock).find(g => Arnes.of(g) && S.stock[g] > 0) || null : null));
    }
    function sheet(title, nodes, acts = []) { const head = el('header'), x = el('button', '', '✕'), row = el('div', 'm-row'); open = null; x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => { drawer.hidden = true; }; head.append(el('h2', '', title), x); for (const [t, f] of acts) { const b = el('button', '', t); b.type = 'button'; b.onclick = f; row.append(b); } drawer.className = 'm-panel talk'; drawer.setAttribute('aria-label', title); drawer.replaceChildren(head, ...nodes, ...(acts.length ? [row] : [])); drawer.hidden = false; x.focus({preventScroll: true}); }
    // ---- la despensa de alguien: se mira; tomar algo es robar
    const larder = () => { const box = h.law?.()?.chest(); if (box) return box; const m = h.me(), H = place.within(m.pos[0], m.pos[2], m.pos[1] + .5); if (!H) return null; const o = homes.find(v => v.house === H); if (!o) return null; for (const [what, v] of [['tinaja', o.vat], ['despensa', o.larder]]) { if (!v) continue; const dx = v.at[0] - m.pos[0], dz = v.at[1] - m.pos[2], d = hypot(dx, dz); if (d < 1.35 && abs(v.y - m.pos[1]) < .8 && (dx * sin(m.yaw) + dz * cos(m.yaw)) / (d || 1) > .75) return {o, what}; } return null; };
    function peek(v) { if (v.what === 'arca') return h.law().peek(v.chest); const id = v.o.id; if (v.what === 'tinaja') {
        const level = Math.round(100 * hogar.level(id)), amount = Math.round(hogar.homes[id].agua * 10) / 10;
        return say(`La tinaja está ${hogar.say(id)}. Quedan ${amount} de ${Hogar.TINAJA} litros (${level} %).${hogar.homes[id].fuera ? ' Alguien fue por agua.' : ''}`, '', {short: `Tinaja · ${level} % · ${amount} L`}); } const l = hogar.list(id, h.stamp()); if (!l.length) return say('La despensa está vacía.'); const one = f => `${GOODS[f.good].name.toLowerCase()}${f.n > 1 ? ' ×' + f.n : ''}: ${f.sal ? 'en sal, ' : ''}${f.como}; ${f.dias < 1 ? 'hoy se pasa' : f.dias === 1 ? 'aguanta un día' : `aguanta ${f.dias} días`}`; open = null; const head = el('header'), x = el('button', '', '✕'), u = el('ul', 'm-can'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => { drawer.hidden = true; }; head.append(el('h2', '', 'Despensa'), x); for (const f of l) { const t = one(f); const li = el('li', '', t[0].toUpperCase() + t.slice(1) + '. '), L = h.law?.(); if (L) { const b = el('button', 'm-toma', 'Tomar'); b.type = 'button'; b.setAttribute('aria-label', 'Tomar: ' + GOODS[f.good].name); b.onclick = () => { drawer.hidden = true; if (L.food(id, f)) { h.reach?.([v.o.larder.at[0], v.o.larder.y + .9, v.o.larder.at[1]], {good: f.good}); wait = 0; peek(v); } }; li.append(b); } u.append(li); } drawer.className = 'm-panel talk'; drawer.setAttribute('aria-label', 'Despensa'); drawer.replaceChildren(head, u); drawer.hidden = false; x.focus({preventScroll: true}); }

    function step(dt) {
      const m = h.me(); if (!m) return; glide(dt); if ((wait -= dt) <= 0) { wait = .25; for (const id in shops) stock(shops[id]); for (const d of dolls) dress(d); if (hogar) for (const o of homes) keepHouse(o); }
      if (open) { const far = hypot(open.u.at[0] - m.pos[0], open.u.at[2] - m.pos[2]); if (drawer.hidden) { open = null; } else if (far > 2.1 || m.mode !== 'ground' || open.p.mind.chasing) shut(true); else open.p.chat = max(open.p.chat, 1.5); }
      let best = null; if (open) best = focus; else if (m.mode === 'ground' && m.speed < 2.6 && !m.task && m.prone <= 0) { const inside = place.within(m.pos[0], m.pos[2], m.pos[1] + .5); for (const id in shops) if (shops[id].list.length) { const u = nearest(shops[id].list.filter(u => (u.slot.house || null) === inside && u.k === shops[id].list.filter(q => q.slot === u.slot)[0].k), m.pos, m.yaw, focus); if (u && (!best || u.f - u.d * .12 > best.f - best.d * .12)) best = u; } const u = nearest(dolls.filter(d => d.slot.house === inside), m.pos, m.yaw, focus); if (u && (!best || u.f - u.d * .12 > best.f - best.d * .12)) best = u; }
      if (best?.slot !== held?.slot || !!best !== !!held) lift(best); focus = best; if (held?.node) { spin += dt; const n = held.node; n.position.set(held.at[0], held.at[1] + .045 + sin(spin * 2.6) * .012, held.at[2]); n.rotation.y = held.slot.yaw + sin(spin * .9) * .5; }
    }
    // El letrerito del precio, sobre lo que se mira.
    function pinned(pin, W, H) { pin(tag, held ? [held.at[0], held.at[1] + .42, held.at[2]] : [0, 0, 0], !!held && !open, W, H); }
    // Con quien atiende enfrente, gana el que esté más de frente: la persona o la cosa.
    const wins = p => { if (!focus) return false; if (!p) return true; const m = h.me(), dx = p.w.pos[0] - m.pos[0], dz = p.w.pos[2] - m.pos[2]; return focus.f >= (dx * sin(m.yaw) + dz * cos(m.yaw)) / (hypot(dx, dz) || 1) - .01; };
    return {step, choose, counter, wears, sheet, pinned, wins, buy, larder, peek, shops, homes, get focus() { return focus; }, get open() { return open; }, close: () => shut()};
  }
  return {create, figure, shown, nearest, FIG};
});
