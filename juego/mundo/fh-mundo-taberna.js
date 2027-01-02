/* Lumen · mundo sin cuadrícula — tabernas y posadas: sus planos, sus cuartos, sus muebles y la gente que atiende.
 * Un plano es una casa más (fh-mundo-lugar) con muros por dentro (tabiques) y cuartos con puerta y llave (rooms). Todo son datos y cuentas; aquí no se dibuja.
 * Los nombres de sitio salen del id de la casa: posada.barra, posada.pase, posada.fogon… */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(...(node ? [require('./fh-mundo-cosas.js'), require('./fh-mundo-forma.js'), require('./fh-mundo-oficios.js'), require('./fh-mundo-rutina.js')] : [root.FHMundoCosas, root.FHMundoForma, root.FHMundoOficios, root.FHMundoRutina])));
  if (node) module.exports = api;
  root.FHMundoTaberna = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, F, O, Rutina) {
  'use strict';
  const {PI, sin, cos, abs, max, round} = Math, E = PI / 2, W = -PI / 2, TAU = PI * 2, {slab, lathe, stick, put} = C;
  const LUJO = 'cuarto_lujo', SIMPLE = 'cuarto', MADERA = '#8d5f45', MIEL = '#ffe2b4';
  const bulk = (w, h, d, at = [0, 0, 0], mat = 'tabla') => F.box(at[0], at[1], at[2], w, h, d, 0, {mat, hidden: true}), here = (o, l) => put(l, {x: o.x, y: o.y || 0, z: o.z, yaw: o.yaw || 0});
  const vela = (x, y, z) => [lathe([[.045, 0, 'laton'], [.05, .012], [.014, .016], [0, .018]], {n: 8, turns: 1}), lathe([[.017, .016, 'tela'], [.015, .12], [0, .122]], {n: 6, turns: 1, tint: '#fff0c4'}), lathe([[.004, .12, 'tela'], [.013, .14], [0, .185]], {n: 5, turns: 1, tint: '#ffc65a', ink: []})].flatMap(s => put([s], {x, y, z}));

  // ---- muebles que solo hay en una taberna o en un buen cuarto. Miran hacia +z.
  const things = {
    /* Fogón de cocina: hogar de piedra con brasas, campana y el caldero al frente, a la mano de quien guisa. */
    fogon: o => { const w = o.w || 1.7, st = (a, b, c, at, tint = '#a49c90') => F.box(at[0], at[1], at[2], a, b, c, 0, {mat: 'piedra', tint, ghost: true}); return here(o, [bulk(w, .62, .86, [0, 0, 0], 'piedra'), bulk(w, 1.2, .3, [0, 1.35, -.28], 'piedra'), st(w, .50, .86, [0, 0, 0]), st(w + .08, .10, .92, [0, .50, .01], '#b7aea1'), st(.2, .78, .5, [-w / 2 + .1, .60, -.18]), st(.2, .78, .5, [w / 2 - .1, .60, -.18]), st(w + .06, .16, .60, [0, 1.36, -.14], '#b7aea1'), st(w - .16, 1.05, .40, [0, 1.52, -.22]), slab(w - .5, .05, .42, 'brasas', {at: [0, .60, -.12], ink: false}), ...[-.28, .05, .3].map((x, i) => stick([x - .16, .66, -.2 + i * .06], [x + .16, .68, -.04 + i * .03], .05, 'mango', {tint: '#5a4030'})),
      ...put([lathe([[.10, 0, 'fierro'], [.20, .05], [.225, .16], [.20, .26], [.215, .28], [.19, .28], [.185, .235, 'calabaza'], [0, .24]], {n: 12, turns: 1, tint: '#6a625c', ink: [4]})], {x: .08, y: .60, z: .26}), stick([.08 - .21, .88, .26], [.08, 1.34, .02], .012, 'fierro'), stick([.08 + .21, .88, .26], [.08, 1.34, .02], .012, 'fierro'), ...[-.5, -.32].flatMap((x, i) => put([lathe([[.05, 0, 'barro'], [.085, .06], [.07, .13], [.08, .15], [.06, .15], [0, .12]], {n: 9, turns: 1})], {x: x * w / 1.7 - .06, y: 1.52, z: .06, size: .8 + i * .2}))]); },
    // Lo que se pica y se amasa: tabla, cuchillo, verdura y ollas sobre la mesa de la cocina.
    guiso: o => here(o, [slab(.46, .025, .30, 'corte', {at: [0, 0, 0], tint: MIEL}), ...put(C.goods('col'), {x: .55, size: .62}), ...put(C.goods('hogaza'), {x: -.52, z: .06, size: .8}), ...[-.12, -.02, .1].map((x, i) => stick([x, .035, .08 - i * .03], [x + .09, .035, .10 - i * .03], .02, 'calabaza')), ...put([lathe([[.09, 0, 'barro'], [.15, .07], [.16, .10], [.14, .10], [.10, .05], [0, .05]], {n: 11, turns: 1})], {x: -.30, z: -.20, size: .9})]),
    ollas: o => { const n = o.n || 4, w = .3 * n; return here(o, [slab(w, .05, .04, 'mango', {at: [0, 0, .02], tint: MADERA}), ...Array.from({length: n}, (_, i) => { const x = (i + .5) * .3 - w / 2, r = .09 + (i % 3) * .02; return [stick([x, .01, .05], [x, -.10, .06], .01, 'fierro'), ...put([lathe([[r, 0, 'metal'], [r * 1.05, .05], [r * .7, .06], [0, .062]], {n: 11, turns: 1, tint: i % 2 ? '#b87a4a' : '#8a8078'})], {x, y: -.10 - r, z: .05, tip: PI / 2})]; }).flat()]); },
    mesilla: o => here(o, [bulk(.46, .52, .40), slab(.48, .035, .42, 'corte', {at: [0, .50, 0], tint: MIEL}), slab(.40, .13, .36, 'caja', {at: [0, .37, 0], tint: MADERA}), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => slab(.045, .38, .045, 'mango', {at: [a * .18, 0, b * .15], tint: MADERA})), slab(.05, .02, .02, 'laton', {at: [0, .43, .19]}), ...vela(.08, .535, -.02)]),
    alfombra: o => { const w = o.w || 2.4, d = o.d || 1.6, t = o.tint || '#8c3f3a', b = o.tint2 || '#d8b45c'; return here(o, [slab(w, .012, d, 'tela', {tint: b, ink: false}), slab(w - .16, .016, d - .16, 'tela', {tint: t, ink: false}), slab(w - .44, .019, d - .44, 'tela', {tint: b, ink: false}), slab(w - .50, .022, d - .50, 'tela', {tint: t}), ...[-1, 0, 1].map(m => slab(.30, .026, .30, 'tela', {at: [m * w * .24, 0, 0], yaw: PI / 4, tint: b, ink: false})), ...[-1, 1].flatMap(m => Array.from({length: 9}, (_, i) => slab(.05, .008, .03, 'costal', {at: [m * (w / 2 + .02), 0, ((i + .5) / 9 - .5) * d], ink: false})))]); },
    // Cama de lujo: el dosel va sobre una cama ancha (kind 'cama', w 1.7).
    dosel: o => { const w = o.w || 1.8, d = o.d || 2.1, t = o.tint || '#7a2f3c', h = 2.12, out = []; for (const a of [-1, 1]) for (const b of [-1, 1]) out.push(lathe([[.05, 0, 'mango'], [.05, .5], [.035, .6], [.05, 1.2], [.035, 1.4], [.045, h]], {n: 7, turns: 1, tint: MADERA}).faces ? put([lathe([[.05, 0, 'mango'], [.05, .5], [.034, .62], [.048, 1.2], [.034, 1.4], [.045, h]], {n: 7, turns: 1, tint: MADERA})], {x: a * w / 2, z: b * d / 2}) : []); return here(o, [...out.flat(), slab(w + .14, .05, d + .14, 'mango', {at: [0, h, 0], tint: MADERA}), slab(w + .10, .20, .03, 'tela', {at: [0, h - .19, d / 2 + .04], tint: t}), ...[-1, 1].flatMap(m => [slab(.03, .20, d + .06, 'tela', {at: [m * (w / 2 + .04), h - .19, 0], tint: t}), slab(.035, h - .5, .30, 'tela', {at: [m * (w / 2 + .03), .30, -d / 2 + .20], tint: t}), slab(.035, h - .5, .20, 'tela', {at: [m * (w / 2 + .03), .30, d / 2 - .15], tint: t}), slab(.045, .04, .32, 'laton', {at: [m * (w / 2 + .03), 1.05, -d / 2 + .20], ink: false})]), slab(w - .1, h - .8, .03, 'tela', {at: [0, .75, -d / 2 + .02], tint: t})]); },
    tina: o => { const n = 14, pt = (r, i) => [sin(i / n * TAU) * r * 1.35, cos(i / n * TAU) * r]; return here(o, [bulk(1.35, .56, .92), ...Array.from({length: n}, (_, i) => { const a = (i + .5) / n * TAU, [x, z] = pt(.44, i + .5); return slab(.27, .60, .05, 'cubeta', {at: [x, 0, z], yaw: Math.atan2(sin(a) / 1.35, cos(a)), tint: i % 2 ? '#c08a62' : '#b07c55'}); }), slab(1.0, .02, .70, 'tela', {at: [0, .46, 0], tint: '#7cc4d2', ink: false}), ...[-.3, .12, .34].map((x, i) => put([lathe([[.10, 0, 'tela'], [.08, .04], [0, .055]], {n: 8, turns: 1, tint: '#f4f8fa', ink: []})], {x, y: .47, z: (i % 2 ? -.12 : .1)})).flat(), slab(.30, .03, .55, 'costal', {at: [.52, .60, 0], tint: '#f4ead2'})]); },
    biombo: o => here(o, [-1, 0, 1].flatMap(m => put([bulk(.62, 1.6, .05), slab(.62, 1.62, .03, 'mango', {tint: MADERA}), slab(.52, 1.46, .04, 'tela', {at: [0, .09, 0], tint: o.tint || '#3f5f5a'}), slab(.20, .20, .046, 'tela', {at: [0, .74, 0], tint: '#d8b45c', ink: false})], {x: m * .58, z: abs(m) * .10, yaw: m * .42}))),
    tapiz: o => { const w = o.w || 1.1, h = o.h || 1.3, t = o.tint || '#35505f'; return here(o, [stick([-w / 2 - .08, h, .03], [w / 2 + .08, h, .03], .03, 'mango'), slab(w, h, .02, 'tela', {at: [0, 0, .02], tint: '#d8b45c', ink: false}), slab(w - .10, h - .10, .026, 'tela', {at: [0, .05, .02], tint: t}), slab(.34, .34, .032, 'tela', {at: [0, h * .5, .02], tint: '#d8b45c', ink: false}), slab(.22, .22, .038, 'tela', {at: [0, h * .5 + .06, .02], tint: '#8c3f3a', ink: false})]); },
    // Barandal: que nadie caiga por el hueco de la escalera. w: su largo.
    baranda: o => { const w = o.w || 2, n = max(2, round(w / .32)); return here(o, [F.box(0, 0, 0, w, .92, .08, 0, {mat: 'tabla', hidden: true, barandal: true}), slab(w, .07, .10, 'mango', {at: [0, .86, 0], tint: MADERA}), slab(w, .05, .06, 'mango', {at: [0, .08, 0], tint: MADERA}), ...Array.from({length: n + 1}, (_, i) => slab(i % n ? .045 : .10, i % n ? .74 : .98, i % n ? .045 : .10, 'mango', {at: [(i / n - .5) * w, i % n ? .12 : 0, 0], tint: i % n ? '#b98a5a' : MADERA}))]); },
    // Tarima con barriles acostados, detrás de la barra.
    toneles: o => here(o, [bulk(1.7, .95, .7), ...[-.42, .42].flatMap(x => [slab(.10, .22, .62, 'mango', {at: [x - .22, 0, 0], tint: MADERA}), slab(.10, .22, .62, 'mango', {at: [x + .22, 0, 0], tint: MADERA}), ...put([lathe([[.27, 0, 'tapa'], [.31, .01, 'cubeta'], [.36, .33], [.31, .65], [.27, .66, 'tapa'], [0, .655]], {n: 12, turns: 2, ink: [1, 3]}), ...[.10, .52].map(y => lathe([[.335, y, 'fierro'], [.345, y + .05]], {n: 12, turns: 1, ink: false}))], {x, y: .56, z: -.33, tip: PI / 2}), stick([x, .42, .33], [x, .40, .44], .035, 'laton')])])
  };
  // De qué tamaño es cada uno, para no encimarlos.
  const LOOSE = ['alfombra', 'tapiz', 'ollas', 'guiso', 'dosel'];

  // ---- lo que usa quien cocina
  if (O?.TOOLS && !O.TOOLS.cucharon) {
    const nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
    O.TOOLS.cucharon = {name: 'Cucharón', use: 'Menea el caldero.', carry: 'mano', kind: 'contundente', harmless: true, make: () => [stick([0, -.10, 0], [0, .40, 0], .022, 'mango', {tint: MIEL}), ...put([lathe([[.02, 0, 'mango'], [.045, .02], [.05, .05], [.035, .05], [0, .03]], {n: 8, turns: 1, tint: MIEL})], {y: .40})], tip: [0, .43, 0]};
    O.TOOLS.cuchillo = {name: 'Cuchillo de cocina', use: 'Pica verdura.', carry: 'mano', kind: 'cortante', make: () => [stick([0, -.06, 0], [0, .06, 0], .026, 'mango', {tint: MADERA}), slab(.006, .19, .045, 'metal', {at: [0, .06, .008]})], tip: [0, .24, 0]};
    // El tronco acompaña a la cuchara medio compás después; el cuchillo cae dos veces por vuelta y rebota en la tabla.
    O.MOVES.menea = {tool: 'cucharon', T: 2.6, at(u) { const a = u * TAU, b = a - .5; return {p: [-.03 + .040 * sin(a), .605 + .004 * sin(a * 2), .235 + .035 * cos(a)], d: nrm([-.10 * sin(a), -1, .22 - .10 * cos(a)]), e: [0, 0, 1], lean: .12 + .030 * cos(b), twist: .065 * sin(b), side: .010 * sin(b), dip: .005 + .005 * cos(b)}; }};
    O.MOVES.filetea = {tool: 'cuchillo', T: .9, at(u) { const v = u * 2 % 1, r = v / .55, k = v < .55 ? r * r * (3 - 2 * r) : 1 - ((v - .55) / .45) ** 2, w = u * TAU; return {p: [.035 - .015 * cos(w), .560 + .035 * k, .16 + .010 * k], d: nrm([-.12, -.20 + .28 * k, 1]), e: [0, 1, 0], lean: .17 - .012 * k, twist: .02 * sin(w), side: .005 * sin(w), dip: .004 * (1 - k)}; }};
  }

  // ---- los planos
  const TINT = ['#7d3f38', '#5f7048', '#4d6480', '#8a6a3c', '#6b4a6a'], mesa = (x, z, w = 1.5) => [{kind: 'table', x, z, w}, {kind: 'banca', x, z: z + .78, yaw: PI, w}, {kind: 'banca', x, z: z - .78, w}];
  // Un muro de adentro entre dos puntos. doors: [{at: a qué distancia de a, w, room}], windows: huecos sin puerta.
  const wall = (floor, a, b, doors = [], more = {}) => ({floor, a, b, doors, ...more});
  /* Un cuarto: rect [x0, x1, z0, z1] en medidas de la casa. tier: qué se renta (nulo: es de alguien). head: hacia qué lado da la cabecera (1: el frente). */
  function cuarto(id, n, tier, [x0, x1, z0, z1], head, {beds = 1, i = 0, ...o} = {}) {
    const yaw = head > 0 ? PI : 0, wallZ = head > 0 ? z1 : z0, w = x1 - x0, m = head > 0 ? -1 : 1, z = wallZ + m * 1.17, room = {id: `${id}.${n}`, n, tier, floor: 1, rect: [x0, x1, z0, z1]}, out = [], f = (kind, x, z, more) => out.push({kind, x, z, floor: 1, ...more});
    if (tier === LUJO) {
      const bx = x0 + 2.35; f('cama', bx, z - m * .02, {yaw, w: 1.7, tint: '#7a2f3c'}); f('dosel', bx, z - m * .02, {yaw, w: 1.84, d: 2.14}); f('alfombra', bx + .4, z + m * 2.0, {w: 2.9, d: 1.5}); f('mesilla', bx + 1.35, wallZ + m * .36, {yaw}); f('baul', bx, z + m * 1.42, {yaw});
      f('tina', x1 - 1.05, wallZ + m * .85, {yaw}); f('biombo', x1 - 1.15, wallZ + m * 1.85, {yaw}); f('table', x1 - 1.3, wallZ + m * 3.3, {w: 1.1}); f('stool', x1 - 2.25, wallZ + m * 3.3, {yaw: E}); f('estante', x1 - .37, wallZ + m * Math.min(4.35, z1 - z0 - .74), {yaw: W, w: 1.1, seed: 5}); f('tapiz', x1 - .09, wallZ + m * 2.7, {yaw: W, y: .8}); f('lampara', x1 - 2.4, wallZ + m * 2.9);
    } else {
      // En el de servicio, tres camas contra el muro y la cuarta del otro lado, para que quepa quien se levanta.
      const fila = Math.min(3, beds), lado = o.lado || 1; for (let k = 0; k < beds; k++) { const otra = k === 3, bx = otra ? (lado > 0 ? x1 - .7 : x0 + .7) : beds > 1 ? x0 + .58 + k * (w - 1.16) / (fila - 1) : x0 + .72; f('cama', bx, otra ? (head > 0 ? z0 : z1) + m * -1.12 : z, {yaw: otra ? yaw + PI : yaw, tint: TINT[(i + k) % 5]}); }
      if (beds < 2) { f('mesilla', x0 + 1.62, wallZ + m * .33, {yaw}); f('soporte', x1 - .42, wallZ + m * .42, {yaw}); f('baul', x0 + .72, z + m * 1.38, {yaw, s: 1}); }
      f('lampara', (x0 + x1) / 2 + .3, (z0 + z1) / 2);
    }
    return {room, furnish: out};
  }
  // Arriba: un pasillo al centro, cuartos atrás y al frente. La escalera llega atrás a la derecha y ahí queda el descanso.
  function altos(id, Wd, D, front, {atras, frente, z0 = -1.2, z1 = .32}) {
    const walls = [], rooms = [], furnish = {gente: [], renta: []}, t = .07, last = atras[atras.length - 1][1], back = -D + .14, fore = D + front - .14; let n = 0;
    for (const [side, list, zA, zB] of [[-1, atras, back, z0], [1, frente, z1, fore]]) {
      const doors = []; list.forEach(([x0, x1, tier, o = {}], i) => { const X0 = max(x0, -Wd + .14), X1 = Math.min(x1, Wd - .14), q = cuarto(id, tier ? ++n : o.name, tier, [X0 + t, X1 - t, zA + (side > 0 ? t : 0), zB - (side < 0 ? t : 0)], side, {beds: o.beds, lado: o.lado, i: i + (side > 0 ? 2 : 0)}); rooms.push(q.room); (tier ? furnish.renta : furnish.gente).push([o.first ?? 9, q.furnish]); const dx = o.door ?? (x0 + x1) / 2 + (tier === LUJO ? .4 : .35); doors.push({at: dx - (-Wd + .1), w: .96, room: q.room.id, lock: tier === LUJO ? 17 : 14}); if (x1 < Wd - .2) walls.push(wall(1, [x1, zA], [x1, zB])); });
      walls.push(wall(1, [-Wd + .1, side < 0 ? z0 : z1], [side < 0 ? last : Wd - .1, side < 0 ? z0 : z1], doors));
    }
    const by = l => l.sort((a, b) => a[0] - b[0]).flatMap(v => v[1]), hole = Wd - 1.15 - 14 * .225;
    return {walls, rooms, furnish: [...by(furnish.gente), ...by(furnish.renta), {kind: 'baranda', x: (hole + Wd) / 2 + .05, z: -D + 1.26, floor: 1, w: Wd - hole - .36}, {kind: 'tapiz', x: Wd - .16, z: (z0 - D + 1.2) / 2, yaw: W, floor: 1, y: .8}, {kind: 'mesilla', x: last + .42, z: z0 - .26, yaw: 0, floor: 1}, {kind: 'lampara', x: -Wd * .45, z: (z0 + z1) / 2, floor: 1}]};
  }
  const sitio = (id, name, x, z, yaw, floor) => ({kind: 'sitio', name: `${id}.${name}`, x, z, yaw, ...(floor && {floor})});
  const vende = id => ({vende: ['cerveza', 'vino', 'comida', SIMPLE, LUJO], tienda: id});

  /* Mesón de plaza: cocina atrás con ventana al salón, barra al fondo y mesas para la gente de la calle. chico: la venta de una aldea. */
  function meson(id, {chico = false, guest = false} = {}) {
    const Wd = chico ? 6.7 : 8, D = chico ? 4.4 : 5, kx = chico ? -2.8 : -3.6, kz = chico ? -.6 : -.8, cx = (-Wd + kx) / 2, px = cx + .55, bx = kx + 2.6, bw = chico ? 2.8 : 3.7, bz = -D + 2.45, vuelo = .45;
    const up = chico ? altos(id, Wd, D, vuelo, {z0: -1.05, z1: .35, atras: [[-Wd, -2.9, SIMPLE], [-2.9, .9, SIMPLE, {}]], frente: [[-Wd, -.4, LUJO], [-.4, Wd, null, {name: 'servicio', beds: 3, first: 0, door: 3.6}]]})
      : altos(id, Wd, D, vuelo, {atras: [[-Wd, -4.6, SIMPLE], [-4.6, -1.1, SIMPLE], [-1.1, 2.4, guest ? null : SIMPLE, {name: 'huesped', first: 1}]], frente: [[-Wd, -1.6, LUJO], [-1.6, 2.4, SIMPLE], [2.4, Wd, null, {name: 'servicio', beds: 4, first: 0, door: 4.3}]]});
    const tables = chico ? [[4.7, 2.6], [4.7, -.35], [1.95, 2.6], [-2.5, 2.7]] : [[5.7, 3.2], [5.7, .15], [2.65, 3.2], [2.65, .15], [-2.7, 3.2], [-5.0, 3.2]];
    return {kind: 'casa', id, w: Wd * 2, d: D * 2, floors: 2, vuelo, pitch: chico ? .74 : .70, buhardas: chico ? [.3, .7] : [.16, .5, .84], doors: [{side: 2, at: .5, w: 1.3}, {side: 0, at: (kx - .75 + Wd) / (2 * Wd)}], tabiques: [wall(0, [-Wd + .1, kz], [kx, kz], [], {windows: [{at: px + Wd - .1, w: 1.9, y: .96, h: .95}]}), wall(0, [kx, -D + .1], [kx, kz], [{at: D - .1 + kz - .72, w: 1.05, leaf: false}]), ...up.walls], rooms: up.rooms,
      windows: [{side: 2, at: .2, w: 1.3}, {side: 2, at: .8, w: 1.3}, {side: 1, at: .72}, {side: 3, at: .68}, ...(chico ? [.12, .3, .62, .85] : [.1, .24, .5, .68, .86]).map(at => ({side: 2, at, floor: 1})), ...(chico ? [.12, .4] : [.12, .33, .55]).map(at => ({side: 0, at, floor: 1})), {side: 1, at: .3, floor: 1}],
      furnish: [
        {kind: 'fogon', x: cx - .5, z: -D + .60, w: chico ? 1.5 : 1.7}, {kind: 'ollas', x: cx - .5 - .02, z: kz - .07, y: 1.98, yaw: PI, n: 4}, {kind: 'table', x: cx - .93, z: kz - 1.28, w: chico ? 1.3 : 1.5, d: .7}, {kind: 'guiso', x: cx - .93, z: kz - 1.28, y: .77}, {kind: 'estante', x: -Wd + .37, z: (kz - D) / 2 + -.1, yaw: E, w: 1.3, despensa: true}, {kind: 'tinaja', x: kx - .55, z: -D + 1.35}, sitio(id, 'agua', kx - 1.26, -D + 1.35, E),
        sitio(id, 'fogon', cx - .42, -D + 1.38, PI), sitio(id, 'cocina', cx - .93, kz - 1.95, 0), sitio(id, 'alacena', -Wd + .98, (kz - D) / 2 - .25, W),
        {kind: 'mostrador', x: px, z: kz + .43, w: 2.1}, sitio(id, 'pase', px - .28, kz + 1.12, PI), sitio(id, 'pase2', px + .46, kz + 1.12, PI),
        {kind: 'mostrador', x: bx, z: bz, w: bw, ...vende(id)}, {kind: 'estante', x: bx - .5, z: -D + .36, w: 2.4, seed: 5, trae: 'botellas'}, {kind: 'toneles', x: bx + 1.75, z: -D + .5}, sitio(id, 'barra', bx, bz - .95, 0), sitio(id, 'barril', bx + 1.05, bz - .93, 2.4), sitio(id, 'frente', bx, bz + 1, PI), sitio(id, 'mesas', bx + 1.2, bz + 1.25, 0), sitio(id, 'mesas2', chico ? -.2 : -.4, 1.6, W),
        ...tables.flatMap(([x, z]) => mesa(x, z)), {kind: 'lampara', x: -Wd * .55, z: 2.2}, {kind: 'lampara', x: cx, z: -D * .55}, ...up.furnish]};
  }
  /* Refugio de montaña: mesas largas donde se come juntos, la lumbre enfrente y la cocina junto a la entrada. */
  function refugio(id) {
    const Wd = 7.6, D = 4.8, kx = -3.1, kz = 1.0, vuelo = .45, up = altos(id, Wd, D, vuelo, {atras: [[-Wd, -4.4, SIMPLE], [-4.4, -1.2, SIMPLE], [-1.2, 2.0, SIMPLE]], frente: [[-Wd, -2.4, null, {name: 'servicio', beds: 4, first: 0, door: -3.7, lado: -1}], [-2.4, 1.2, SIMPLE], [1.2, Wd, LUJO]]});
    return {kind: 'casa', id, w: Wd * 2, d: D * 2, floors: 2, vuelo, pitch: .72, buhardas: [.24, .76], hogar: {x: Wd - .9, z: 1.55, yaw: PI}, doors: [{side: 2, at: .47, w: 1.3}], tabiques: [wall(0, [-Wd + .1, kz], [kx, kz], [{at: Wd + kx - .95, w: 1.05, leaf: false}]), wall(0, [kx, kz], [kx, D - .1], [], {windows: [{at: 1.9, w: 1.9, y: .96, h: .95}]}), ...up.walls], rooms: up.rooms,
      windows: [{side: 2, at: .14, w: 1.2}, {side: 2, at: .84}, {side: 1, at: .34}, {side: 3, at: .7}, ...[.12, .3, .6, .82].map(at => ({side: 2, at, floor: 1})), ...[.12, .33, .54].map(at => ({side: 0, at, floor: 1})), {side: 1, at: .3, floor: 1}],
      furnish: [
        {kind: 'fogon', x: -Wd + .62, z: 2.9, yaw: E}, {kind: 'table', x: -5.0, z: D - .62, w: 1.5, d: .7}, {kind: 'guiso', x: -5.0, z: D - .62, y: .77, yaw: PI}, {kind: 'ollas', x: kx - .07, z: 2.85, y: 1.98, yaw: W, n: 4}, sitio(id, 'fogon', -Wd + 1.42, 2.82, W), sitio(id, 'cocina', -5.0, D - 1.30, 0), sitio(id, 'alacena', -5.6, kz + .95, PI), {kind: 'estante', x: -5.7, z: kz + .33, w: 1.4, despensa: true},
        {kind: 'mostrador', x: kx + .43, z: 2.85, yaw: E, w: 2.0}, sitio(id, 'pase', kx + 1.12, 2.35, W), sitio(id, 'pase2', kx + 1.12, 3.4, W),
        {kind: 'mostrador', x: -5.0, z: -1.9, yaw: E, w: 3.7, ...vende(id)}, {kind: 'estante', x: -Wd + .37, z: -1.5, yaw: E, w: 2.4, seed: 5, trae: 'botellas'}, {kind: 'toneles', x: -Wd + .6, z: -3.7, yaw: E}, {kind: 'tinaja', x: -3.0, z: -D + .62}, sitio(id, 'agua', -2.25, -D + .66, W), sitio(id, 'barra', -5.95, -1.9, E), sitio(id, 'barril', -6.0, -2.45, -2.4), sitio(id, 'frente', -4.0, -1.9, W), sitio(id, 'mesas', -2.9, -.4, E), sitio(id, 'mesas2', -.6, 1.4, E),
        ...mesa(2.5, 2.88, 2.9), ...mesa(2.5, -.35, 2.9), ...mesa(-.7, -2.75, 1.5), {kind: 'lampara', x: -5.2, z: 2.6}, {kind: 'lampara', x: -2.2, z: -1.2}, ...up.furnish]};
  }

  // ---- la gente que la hace andar
  const d = (id, l) => Rutina.day(l.map(t => t.replaceAll('@', id)));
  const DIAS = {cocina: ['5:40 come @', '6:15 cocina @.cocina', '15:20 descansa @', '16:20 cocina @.cocina', '22:20 duerme'], manana: ['6:40 come @', '7:20 atiende @.mesas', '15:40 platica #', '17:40 atiende @.mesas', '22:00 duerme'], tarde: ['0:15 duerme', '9:20 come @', '10:30 atiende @.mesas', '16:00 descansa @', '17:10 atiende @.mesas']};
  /* who: [{id, name, fem, turno, …}]. Camas del cuarto de servicio: la 0 es de quien lleva la casa. */
  const gente = (id, who, square = 'plaza', first = 1) => who.map(({turno, ...p}, i) => ({beingId: 'commoner', dc: 10, home: id, bed: first + i, staff: id, body: p.fem ? 'fem' : 'masc', rango: 0, oficio: turno === 'cocina' ? p.fem ? 'Cocinera' : 'Cocinero' : p.fem ? 'Mesera' : 'Mesero', ...p, day: d(id, DIAS[turno].map(t => t.replaceAll('#', square)))}));
  const oficio = id => ({[id + '.cocina']: [[id + '.fogon', 'menea', 13], [id + '.cocina', 'filetea', 11], [id + '.fogon', 'aviva', 6], [id + '.cocina', 'filetea', 8], [id + '.alacena', 'cuida', 6]], [id + '.mesas']: [[id + '.mesas', 'barre', 9], [id + '.pase', 'ofrece', 8], [id + '.mesas2', 'barre', 9], [id + '.pase2', 'ofrece', 8]]});

  /* ---- la carta y los cuartos en renta. Los dos son cuentas; quien los pone en pantalla es fh-mundo-juego. */
  const NOCHE = 1440, SALIDA = 720; // se deja el cuarto a mediodía
  const due = minute => { const day = Math.floor(minute / NOCHE), of = minute - day * NOCHE; return (of < 300 ? day : day + 1) * NOCHE + SALIDA; };
  /* rooms: los de una casa. taken(room): si alguien más lo tiene. Devuelve los libres de ese precio. */
  const libres = (rooms, tier, taken) => rooms.filter(r => r.tier === tier && !taken(r));
  function hospedaje(casa, gente) {
    if (!casa?.rooms?.some(r => r.tier)) return '';
    const nombre = gente.find(p => p.shop === casa.id)?.name?.split(',')[0];
    return nombre ? 'Para rentar un cuarto, habla con ' + nombre + ' en la barra.' : 'Pregunta por los cuartos en la barra.';
  }
  const llamado = r => r.tier === LUJO ? 'Cuarto de lujo' : 'Cuarto ' + r.n;
  /* ---- lo que puede hacer quien juega: pedir sentado a la mesa y rentar un cuarto con su llave.
   * No pide permisos: sentarse basta para que alguien venga. Cada aparato lleva a sus propios vecinos; de los cuartos sí se avisan entre todos cuáles están tomados. */
  function create(c) {
    const {el, say, I, place, market, drawer, servicio, Vajilla, extras, hud, tag, coins} = c, {PLATOS, TAZAS, CARTA} = Vajilla, KEY = `lumen.${tag}.cuarto`, FACT = `r${tag}.`, mod = (a, n) => (a % n + n) % n, low = t => t[0].toLowerCase() + t.slice(1), now = () => c.minute(), T = () => c.trato();
    const altas = servicio.region === 'altas', BEBER = altas ? [['quaich', 'hidromiel', 'Quaich de hidromiel', 'cerveza'], ['copa', 'vino', 'Copa de vino', 'vino']] : [['tarro', 'cerveza', 'Tarro de cerveza', 'cerveza'], ['copa', 'vino', 'Copa de vino', 'vino']];
    // Tres platos por comida, distintos cada día.
    const carta = () => { const m = now(), of = mod(m, 1440), day = Math.floor(m / 1440), l = CARTA[servicio.region][of > 240 && of < 660 ? 'manana' : 'dia'], u = [...new Set(l)]; return [0, 1, 2].map(i => u[mod(day + i, u.length)]).filter((v, i, a) => a.indexOf(v) === i); };
    const dicho = w => [w.dish && PLATOS[w.dish].name, w.cup && (BEBER.find(b => b[0] === w.cup.id)?.[2] || `${TAZAS[w.cup.id].name.split(' ')[0]} de ${w.cup.drink}`)].filter(Boolean).map((t, i) => i ? low(t) : t).join(' y '), some = l => l[Math.floor(Math.random() * l.length)];

    // ---- pedir
    const btn = c.tool('m-pide', 'comida', 'Pedir de comer', 'P', 'Pedir'); btn.hidden = true; extras.append(btn); let hoja = null, was = '';
    const cerrar = () => { if (hoja) { hoja = null; drawer.hidden = true; drawer.classList.remove('talk'); } };
    function abre(p, text) {
      const M = servicio.mine(); if (!M) return; hoja = {p, dish: null, cup: null}; if (p) T().hold(p, text); const S = market.shops[M.seat.house.id], head = el('header'), x = el('button', '', '✕'), grid = el('div', 'm-pick m-carta'), row = el('div', 'm-row'), ok = el('button', 'main'), no = el('button', '', 'Nada'), help = el('p', 'm-help');
      const cost = () => (hoja.dish ? market.price('comida') : 0) + (hoja.cup ? market.price(hoja.cup[3]) : 0), tiles = [], tile = (kind, v, name, good) => { const b = el('button'); b.type = 'button'; b.append(el('strong', '', name), el('small', '', S?.stock[good] > 0 ? coins(market.price(good)) : 'Hoy ya no queda')); b.disabled = !(S?.stock[good] > 0); b.onclick = () => { hoja[kind] = hoja[kind] === v ? null : v; paint(); }; tiles.push([b, kind, v]); grid.append(b); };
      const paint = () => { const n = cost(), falta = n - market.purse; for (const [b, k, v] of tiles) b.setAttribute('aria-pressed', String(hoja[k] === v)); ok.disabled = !n || falta > 0; ok.textContent = !n ? 'Escoge algo' : falta > 0 ? `Te falta ${coins(falta)}` : `Pedir · ${coins(n)}`; };
      for (const d of carta()) tile('dish', d, PLATOS[d].name, 'comida'); for (const b of BEBER) tile('cup', b, b[2], b[3]);
      for (const b of [x, ok, no]) b.type = 'button'; x.setAttribute('aria-label', 'Cerrar la carta'); const deja = () => { servicio.no(); cerrar(); }; x.onclick = no.onclick = deja; ok.onclick = () => pide(); head.append(el('h2', '', 'La carta'), x); help.textContent = `Traes ${coins(market.purse)}. Te lo llevan a la mesa.` + (' ' + hospedaje(M.seat.house, c.people())).trimEnd(); row.append(ok, no);
      drawer.className = 'm-panel talk'; drawer.setAttribute('aria-label', 'La carta'); drawer.replaceChildren(head, grid, help, row); drawer.hidden = false; hoja.n = head; paint();
    }
    function pide() {
      const M = servicio.mine(), h = hoja, id = M?.seat.house.id; if (!h || !M || !servicio.attend(M)) { cerrar(); return say('Ya no hay quien tome tu pedido.', 'ya', {short: 'Nadie atiende'}); } if (h.dish && !servicio.kitchenOpen(M.bar)) return say('La cocina está cerrada. Puedes pedir una bebida.', 'ya');
      const S = market.shops[id], goods = [h.dish && 'comida', h.cup?.[3]].filter(Boolean); let paid = 0;
      const sold = [];
      const back = () => { market.purse += paid; S.coins -= paid; for (const g of sold) S.stock[g]++; };
      for (const g of goods) { const r = market.buy(id, g); if (!r.ok) { back(); return say(r.why, 'bad'); } paid += r.cost; sold.push(g); } if (!servicio.ask({shop:id, sold, dish: h.dish, cup: h.cup && {id: h.cup[0], drink: h.cup[1]}, paid})) { back(); return cerrar(); } c.stow(); cerrar(); say(`Pediste: ${low(dicho(M.want))}, ${coins(paid)}.`, 'good', {short: 'Pedido'});
    }
    // La hora a la que vuelve a haber quien atienda las mesas de esa casa.
    const vuelven = id => { const m = mod(now(), 1440), l = c.people().flatMap(p => (p.day || []).filter(e => e.where === id + '.mesas').map(e => e.at)).sort((a, b) => a - b), t = l.find(v => v > m) ?? l[0]; return t === undefined ? '' : ` Vuelven a las ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}.`; };
    function llama() {
      const M = servicio.mine(); if (!M || M.want) return; if (hoja) return; const v = servicio.call(); if (!v) return say('Nadie atiende las mesas ahora.' + vuelven(M.seat.house.id), 'ya', {short: 'Nadie atiende'});
      if (v.near > 2.2) T().bubble(v.p, v.busy ? some(['Ahorita voy, déjame dejar esto.', 'Un momento y estoy contigo.']) : some(['¡Voy!', 'Ya voy para allá.']), 14);
    }
    btn.onclick = llama;
    // Lo que se dice al servir. A los demás se les oye de vez en cuando, no siempre.
    const LINEAS = {pide: ['¿Qué te traigo?', 'Buenas. ¿Qué va a ser?', 'Qué gusto verte. ¿Qué se te antoja?'], va: ['Enseguida sale.', 'Va, ya lo pido en la cocina.'], nada: ['Aquí ando si se te ofrece algo.'], luego: ['Te dejo pensarlo. Me llamas.'], sirve: ['Aquí tienes. Buen provecho.', 'Servido. Cuidado, que quema.'], otros: ['¿Qué te sirvo?', '¿Lo de siempre?', '¿Ya saben qué van a pedir?', 'Hoy la cocina está inspirada. ¿Qué te traigo?']};
    function habla(p, M, que) {
      if (!M.p?.guest) { if (que === 'pide' && (M.oye = Math.random() < .5)) T().bubble(p, some(LINEAS.otros)); else if (que === 'quiere' && M.oye && M.want) T().bubble(M.p, dicho(M.want) + '.'); return; }
      if (que === 'pide') { if (drawer.hidden) abre(p, some(LINEAS.pide)); else if (!hoja) T().bubble(p, some(LINEAS.pide), 12); return; } if (que === 'sirve') { if (M.dicho === M.want) return; M.dicho = M.want; }
      T().bubble(p, que === 'va' ? `${dicho(M.want)}. ${some(LINEAS.va)}` : que === 'sirve' && !M.want?.dish ? 'Aquí tienes. Salud.' : some(LINEAS[que]), 12);
    }
    const deja = want => { if (!want.paid) return;
      const shop = market.shops[want.shop];
      if (shop) { shop.coins -= want.paid; for (const g of want.sold || []) shop.stock[g]++; }
      market.purse += want.paid; c.stow(); say(`Se canceló el pedido. Te devuelven ${coins(want.paid)}.`, '', {short: 'Pedido cancelado'}); };

    // ---- los cuartos: una llave, un cuarto, hasta el mediodía siguiente
    const casas = place.houses.filter(h => h.rooms?.some(r => r.tier)), all = casas.flatMap(h => h.rooms.filter(r => r.tier).map(r => ({...r, house: h, doors: place.doors.filter(d => d.room === r.id)}))), de = id => all.find(r => r.id === id) || null; let mio = (() => { try { const v = JSON.parse(c.store.getItem(KEY)); return v && de(v.room) && Number.isFinite(v.until) ? v : null; } catch { return null; } })();
    const pinta = el('b', 'm-cuarto', 'Tu cuarto'); pinta.hidden = true; hud.append(pinta);
    const ajeno_ = r => { const p = c.party(), f = p?.facts.get(FACT + r.id); return !!f && f.by !== p.key && f.v?.[0] > now(); }, tomado = r => mio?.room === r.id || ajeno_(r) || place.seats.some(s => s.room === r.id && s.by && s.by !== c.me());
    const avisa = (room, until) => c.party()?.fact(FACT + room, [until]), guarda = () => { try { mio ? c.store.setItem(KEY, JSON.stringify(mio)) : c.store.removeItem(KEY); } catch {} };
    const llave = d => !!d.room && mio?.room === d.room, dueno = s => { const r = s?.room && de(s.room); return !!s?.room && !(r && mio?.room === r.id); };
    function suelta() { if (!mio) return; avisa(mio.room, 0); mio = null; guarda(); surte(); }
    // En la barra solo se ofrecen los que están libres de verdad.
    function surte() { for (const h of casas) { const S = market.shops[h.id]; if (S) for (const t of [SIMPLE, LUJO]) if (t in S.stock) S.stock[t] = libres(h.rooms, t, tomado).length; } }
    /* Ya se pagó en la barra: escoge el libre, entrega la llave y dice cuál es. Pagar otra vez el mismo tipo alarga la renta un día. */
    function renta(p, good, anunciar = true) {
      const h = casas.find(q => q.id === p.shop); if (!h) return false; const old = mio && de(mio.room), sigue = old && old.house === h && old.tier === good, r = sigue ? old : libres(h.rooms, good, tomado)[0]; if (!r) { surte(); return false; }
      const until = sigue ? mio.until + NOCHE : due(now()); if (!sigue) suelta(); mio = {room: r.id, until}; guarda(); avisa(r.id, until); surte(); const que = llamado(r), hoy = Math.floor(until / NOCHE) === Math.floor(now() / NOCHE);
      if (!anunciar) return true;
      T().bubble(p, sigue ? `Te lo dejo un día más. Quédate con la llave.` : `Aquí está tu llave: es el ${low(que)}, subiendo la escalera. Se entrega ${hoy ? 'hoy' : 'mañana'} al mediodía.`, 12); say(`Tienes la llave del ${low(que)}, en el piso de arriba.`, 'good', {quiet: true}); return true;
    }
    // Cada acción vuelve a comprobar la llave y las reservas al pulsar.
    function recepcion(p) {
      const h = p.shop && casas.find(q => q.id === p.shop);
      if (!h || !market.shops[h.id]) return null;
      const propia = () => mio && de(mio.room);
      const actual = propia();
      const opciones = [];
      const libresDe = tier => libres(h.rooms, tier, tomado).length;
      const tarifa = p.deal?.k ?? 1;
      const resumen = () => {
        const simples = libresDe(SIMPLE), lujo = libresDe(LUJO);
        return simples + lujo ? `Habitaciones sencillas libres: ${simples}. De lujo: ${lujo}.` : 'Tenemos todas las habitaciones ocupadas.';
      };
      function ofrecer(tier, titulo) {
        const precio = market.price(tier, tarifa);
        opciones.push({nombre: titulo + ' · ' + coins(precio), hacer() {
          if (propia()?.id !== actual?.id || (actual && now() >= mio.until)) return 'Ha cambiado tu reserva. Consulta la disponibilidad.';
          if (!actual && !libresDe(tier)) return 'Ya no quedan habitaciones de ese tipo.';
          if (market.purse < precio) return 'Te faltan ' + coins(precio - market.purse) + ' para pagar la estancia.';
          // Renovar conserva la misma habitación, incluso si no quedan otras libres.
          if (!renta(p, tier, false)) return 'Esa habitación ya no está disponible.';
          market.purse -= precio;
          market.shops[h.id].coins += precio;
          c.stow();
          const r = propia(), dias = Math.floor(mio.until / NOCHE) - Math.floor(now() / NOCHE);
          const salida = dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : 'en ' + dias + ' días';
          return (actual ? 'Conserva tu llave.' : 'Aquí tienes tu llave.') + ' Te corresponde el cuarto ' + r.n + ', arriba. La salida es ' + salida + ' al mediodía.';
        }});
      }
      if (!actual) {
        if (libresDe(SIMPLE)) ofrecer(SIMPLE, 'Rentar habitación sencilla');
        if (libresDe(LUJO)) ofrecer(LUJO, 'Rentar habitación de lujo');
      } else if (actual.house === h) {
        ofrecer(actual.tier, 'Renovar hospedaje por una noche');
        opciones.push({nombre: 'Devolver la llave', hacer() {
          if (propia()?.id !== actual.id) return 'Esa llave ya no está a tu nombre.';
          suelta();
          c.stow();
          return 'Gracias por devolver la llave. Buen viaje.';
        }});
      }
      opciones.push({nombre: 'Consultar disponibilidad', hacer: resumen});
      const saludo = actual ? actual.house === h ? 'Tu cuarto es el ' + actual.n + '. ¿Necesitas algo?' : 'Primero devuelve la llave en la otra posada.'
        : libresDe(SIMPLE) + libresDe(LUJO) ? 'Bienvenido. ¿Necesitas una habitación?' : resumen();
      return {saludo, opciones};
    }
    let wait = 0;
    function step(dt) {
      const m = c.me(), M = servicio.mine(), s = !M || c.busy() ? '' : M.want ? 'viene' : hoja ? 'carta' : 'pide'; if (hoja && (!M || drawer.hidden || hoja.n.parentNode !== drawer)) { if (!M) cerrar(); else { hoja = null; servicio.no(); } }
      if (s !== was) { was = s; btn.hidden = !s || s === 'carta'; btn.disabled = s === 'viene'; I.face(c.doc, btn, 'comida', s === 'viene' ? 'Tu pedido viene en camino' : 'Pedir de comer o beber', 'P', s === 'viene' ? 'Ya viene' : 'Pedir'); }
      if (m && m.keys !== llave) m.keys = llave; const r = mio && de(mio.room); if (r) for (const d of r.doors) if (d.angle && !d.locked) d.relock = true; if ((wait -= dt) > 0) return; wait = 1; surte();
      if (r && now() >= mio.until) { const que = low(llamado(r)); suelta(); for (const d of r.doors) if (place.within(...[0, 2].map(i => m.pos[i]), m.pos[1] + .5) === r.house) d.locked = false; say(`Ya es mediodía: entregas la llave de tu ${que.replace(/ \d+$/, '')}. En la barra puedes rentarlo otra vez.`, '', {short: 'Se acabó la renta'}); }
    }
    // El letrero va sobre la puerta: se ve desde la escalera y se quita al estar dentro.
    function draw(pin, W, H) { const m = c.me(), r = mio && de(mio.room), d = r?.doors[0], at = d && d.handle(1), y = m && m.pos[1]; const far = at ? Math.hypot(at[0] - m.pos[0], at[2] - m.pos[2]) : 99; pin(pinta, at ? [at[0], at[1] + 1.25, at[2]] : [0, 0, 0], !!at && far < 14 && Math.abs(at[1] - 1 - y) < 1.6 && far > 1.6 && drawer.hidden, W, H); }
    if (mio) avisa(mio.room, mio.until);
    return {step, draw, renta, recepcion, habla, deja, dueno, llave, llama, carta, tomado: id => { const r = de(id); return !!r && tomado(r); }, get mio() { return mio; }, get puede() { return was === 'pide'; }, get abierta() { return !!hoja; }};
  }
  return {hospedaje, create, things, LOOSE, meson, refugio, gente, oficio, due, libres, llamado, SIMPLE, LUJO, SALIDA};
});
