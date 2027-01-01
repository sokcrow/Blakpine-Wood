/* Lumen · mundo sin cuadrícula — los oficios: con qué herramienta se hace cada cosa y cómo se mueve el cuerpo al hacerla.
 * Cada herramienta se arma con su mango a lo largo de +y, el filo hacia +z y la mano que la usa en el origen, en metros para una persona de 1,70.
 * Un movimiento dice dónde va el puño, hacia dónde apunta el mango y cuánto se dobla el cuerpo; fh-mundo-cuerpo pone las manos ahí.
 * Regla de la casa: en una pelea, una herramienta es un arma improvisada (1d4, sin bono de competencia), salvo las que ya son armas del manual. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(...(typeof module === 'object' && module.exports ? [require('./fh-mundo-cosas.js'), require('./fh-mundo-forja.js')] : [root.FHMundoCosas, root.FHMundoForja])));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoOficios = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, Forja) {
  'use strict';
  const {sin, cos, PI, min, max, floor, abs, hypot} = Math, {put} = C, sat = v => min(1, max(0, v)), ease = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), nrm = a => { const l = hypot(...a) || 1; return a.map(v => v / l); };
  /* two: ocupa las dos manos. carry: cómo se lleva al caminar. reach: cuánto pega más allá del puño.
   * damage: solo si es un arma del manual; lo demás es improvisado. kind: tipo de daño. */
  const TOOLS = {
    azada: {name: 'Azada', use: 'Cava y afloja la tierra.', two: true, carry: 'hombro', kind: 'cortante', make: v => Forja.tool('azada', v), tip: [0, .86, .24]},
    pala: {name: 'Pala', use: 'Saca tierra, nieve o grano.', two: true, carry: 'hombro', kind: 'contundente', make: v => Forja.tool('pala', v), tip: [0, 1.06, .01]},
    horca: {name: 'Horca', use: 'Mueve paja y heno.', two: true, carry: 'hombro', kind: 'perforante', make: v => Forja.tool('horca', v), tip: [0, 1.14, .05]},
    guadana: {name: 'Guadaña', use: 'Siega pasto y trigo de pie.', two: true, carry: 'hombro', kind: 'cortante', make: v => Forja.tool('guadana', v), tip: [0, .98, .55]},
    hoz: {name: 'Hoz', use: 'Corta manojos y hierbas.', carry: 'mano', kind: 'cortante', damage: '1d4', real: true, make: v => Forja.tool('hoz', v), tip: [0, .30, .2]},
    regadera: {name: 'Regadera', use: 'Riega los surcos.', carry: 'cuelga', kind: 'contundente', make: v => Forja.tool('regadera', v), tip: [0, -.05, .36]},
    martillo: {name: 'Martillo', use: 'Forja y clava.', carry: 'mano', kind: 'contundente', damage: '1d4', real: true, make: v => Forja.tool('martillo', v), tip: [0, .27, .12]},
    tenazas: {name: 'Tenazas', use: 'Sujetan el hierro al rojo.', carry: 'mano', kind: 'contundente', make: v => Forja.tool('tenazas', v), tip: [0, .58, 0]},
    atizador: {name: 'Atizador', use: 'Aviva las brasas.', carry: 'mano', kind: 'contundente', make: v => Forja.tool('atizador', v), tip: [0, .72, 0]},
    hacha: {name: 'Hacha de leña', use: 'Parte leña y tira árboles.', two: true, carry: 'hombro', kind: 'cortante', damage: '1d6', real: true, make: v => Forja.tool('hacha', v), tip: [0, .46, .18]},
    pico: {name: 'Pico', use: 'Rompe piedra.', two: true, carry: 'hombro', kind: 'perforante', make: v => Forja.tool('pico', v), tip: [0, .44, .34]},
    cana: {name: 'Caña de pescar', use: 'Pesca desde la orilla o el muelle.', two: true, carry: 'hombro', kind: 'contundente', make: v => Forja.tool('cana', v), tip: [0, 2.06, .06]},
    escoba: {name: 'Escoba', use: 'Barre.', two: true, carry: 'mano', kind: 'contundente', make: v => Forja.tool('escoba', v), tip: [0, 1.076, 0]},
    rodillo: {name: 'Rodillo', use: 'Estira la masa.', two: true, carry: 'mano', kind: 'contundente', make: v => Forja.tool('rodillo', v), tip: [0, .1, 0]},
    pala_pan: {name: 'Pala de pan', use: 'Mete y saca el pan del horno.', two: true, carry: 'hombro', kind: 'contundente', make: v => Forja.tool('pala_pan', v), tip: [0, 1.0, 0]},
    trapo: {name: 'Trapo', use: 'Limpia mesas y mostradores.', carry: 'mano', kind: 'contundente', harmless: true, make: v => Forja.tool('trapo', v), tip: [0, 0, .1]},
    jarra: {name: 'Jarra', use: 'Sirve la bebida.', carry: 'cuelga', kind: 'contundente', make: v => Forja.tool('jarra', v), tip: [0, .11, .24]},
    cirio: {name: 'Encendedor de velas', use: 'Enciende velas altas.', carry: 'mano', kind: 'contundente', make: v => Forja.tool('cirio', v), tip: [0, .76, 0]},
    cubeta: {name: 'Cubeta', use: 'Acarrea agua.', carry: 'cuelga', kind: 'contundente', make: full => put(C.bucket(full === false ? null : 'agua'), {y: -.52}), tip: [0, -.2, 0]},
    cuenco: {name: 'Cuenco', use: 'Para beber.', carry: 'mano', kind: 'contundente', harmless: true, make: () => [C.lathe([[.03, -.045, 'barro'], [.062, .01], [.066, .035], [.056, .034], [.054, .015, 'tela'], [0, .015]], {n: 9, turns: 1})], tip: [0, 0, 0]},
    caja: {name: 'Caja', use: 'Carga de un lado a otro.', two: true, carry: 'brazos', kind: 'contundente', make: () => put(C.crate(.44, .36, 'caja'), {y: -.18}), tip: [0, .2, 0]},
    hoja: {name: 'Hoja sin mango', use: 'Lista para afilar.', two: true, carry: 'mano', kind: 'cortante', make: v => Forja.tool('hoja', v), tip: [0, .3, 0]},
    semillas: {left: true, name: 'Bolsa de semilla', use: 'Siembra los surcos.', carry: 'cuelga', kind: 'contundente', harmless: true, make: () => put(C.sack('#ffffff', 'grano'), {y: -.36, size: .62}), tip: [0, 0, 0]}
  };
  // Lo que cuenta en una pelea. str: modificador de Fuerza; prof: bono de competencia, que solo suma con armas de verdad.
  function weapon(id) { const t = TOOLS[id]; if (!t || t.harmless) return null; return {name: t.name, dice: t.damage || '1d4', sides: +(t.damage || '1d4').split('d')[1], improvised: !t.real, kind: t.kind}; }
  function attack(id, {roll, die, str = 0, prof = 2, ac = 10}) { const w = weapon(id); if (!w) return null; const d = roll(), bonus = str + (w.improvised ? 0 : prof), total = d + bonus, hit = d === 20 || d !== 1 && total >= ac, n = d === 20 ? 2 : 1; let dmg = 0; if (hit) { for (let i = 0; i < n; i++) dmg += die(w.sides); dmg = max(1, dmg + str); } return {...w, d, total, ac, hit, crit: d === 20, damage: dmg}; }

  /* Cómo se lleva mientras se camina. Puntos en alturas del cuerpo: +x a la izquierda, +y arriba, +z al frente. La mano que la usa es la derecha.
   * p: el puño; d: hacia dónde va el mango; e: hacia dónde ve el filo. */
  const CARRY = {
    hombro: () => ({p: [-.150, .60, .135], d: nrm([-.10, .62, -.62]), e: nrm([-.5, .55, .55])}),
    mano: () => ({p: [-.155, .435, .045], d: nrm([-.04, -.35, 1]), e: [0, 1, .3]}),
    cuelga: () => ({p: [-.165, .425, .03], d: [0, 1, 0], e: [0, 0, 1], hang: true}),
    brazos: () => ({p: [0, .55, .235], d: [0, 1, 0], e: [0, 0, 1], hug: .125, lean: -.06})
  };

  /* Los movimientos. T: segundos por vuelta; hit: en qué momento pega; fx: qué salta al pegar.
   * at(u, t) → {p, d, e, l: metros a los que va la otra mano sobre el mango, o q/qd: su punto propio, lean, twist, dip}. bring: si se lleva la herramienta de camino. */
  const swing = (u, up, down) => u < up ? ease(0, up, u) : u < down ? 1 - ease(up, down, u) ** 2 : 0;
  // Girar por el arco del golpe. Mezclar dos direcciones casi opuestas acelera de golpe a mitad del recorrido.
  function strikeArc(start, end, k, x) {
    const angle = start + (end - start) * k;
    return {d: nrm([x, sin(angle), cos(angle)]), e: [0, -cos(angle), sin(angle)]};
  }
  const MOVES = {
    cava: {tool: 'azada', T: 2.1, hit: .60, fx: 'tierra', bring: true, at(u) { const k = swing(u, .42, .60), drag = ease(.62, .8, u) * (1 - ease(.84, 1, u)); return {p: mix([-.05, .47, .19 - .05 * drag], [-.10, .70, .16], k), ...strikeArc(Math.atan2(-.72, .70 - .26 * drag), 1.697, k, .025), l: .34, lean: .50 - .52 * k, dip: .035 * (1 - k)}; }},
    palea: {tool: 'pala', T: 3.0, hit: .26, fx: 'tierra', bring: true, at(u) { const down = ease(.08, .26, u) * (1 - ease(.40, .58, u)), lift = ease(.40, .58, u) * (1 - ease(.80, 1, u)), toss = ease(.62, .72, u) * (1 - ease(.80, 1, u)); return {s: -.19, p: [-.055 + .02 * toss, .635 - .055 * down + .03 * lift, .14 + .035 * down], d: nrm([.10 + .75 * toss, -.80 + .36 * lift + .1 * toss, .62 + .35 * lift]), e: nrm([0, .62, .80]), l: .28, lean: .20 + .28 * down + .06 * lift, twist: .55 * toss, dip: .03 * down}; }},
// Guiar el arado: las dos manos en las manceras, el cuerpo cargado hacia el frente.
    ara: {T: 1.6, at(u) { const k = sin(u * TAU); return {p: [-.158, .53 + .006 * k, .235], d: nrm([0, .18, -1]), e: [0, 1, 0], q: [.158, .53 - .006 * k, .235], qd: nrm([0, .18, -1]), lean: .15, twist: .02 * k}; }},
    siega: {tool: 'guadana', T: 2.2, hit: .48, fx: 'pasto', bring: true, at(u) { const k = u < .56 ? ease(.18, .56, u) : 1 - ease(.60, 1, u), a = -.95 + 1.75 * k, up = u > .56 ? sin(ease(.56, 1, u) * PI) * .10 : 0; return {p: [-.12 + .10 * k, .52 + up * .4, .20], d: nrm([sin(a) * .55, -.60 + up * 2.2, cos(a) * .55 + .10]), e: nrm([cos(a), .02, -sin(a)]), l: .40, lean: .20, twist: -.42 + .85 * k, dip: .03}; }},
    corta: {tool: 'hoz', T: 1.7, hit: .55, fx: 'pasto', bring: true, at(u) { const k = u < .58 ? ease(.3, .58, u) : 1 - ease(.62, 1, u); return {p: [-.20 + .22 * k, .30, .27], d: nrm([-.4 + .9 * k, -.25, .75]), e: nrm([.9, 0, .4]), q: [.05, .29, .30], qd: [0, 1, .1], lean: .72, twist: -.12 + .2 * k, dip: .10}; }},
    heno: {tool: 'horca', T: 2.8, hit: .24, fx: 'paja', bring: true, at(u) { const stab = ease(.06, .24, u) * (1 - ease(.36, .58, u)), lift = ease(.36, .58, u) * (1 - ease(.78, 1, u)); return {s: -.40, p: [-.08, .53 - .04 * stab + .06 * lift, .12 + .09 * stab], d: nrm([.05 + .35 * lift, -.42 * (1 - lift) + .62 * lift - .12 * stab, .85]), e: [0, 1, 0], l: .42, lean: .22 + .24 * stab - .16 * lift, twist: .32 * lift, dip: .03 * stab}; }},
    riega: {tool: 'regadera', T: 3.4, pour: [.22, .82], fx: 'agua', bring: true, at(u, t) { const k = ease(.08, .24, u) * (1 - ease(.82, .96, u)), s = sin(t * 1.3) * .07; return {p: [-.10 + s * k, .47 + .05 * k, .17 + .07 * k], d: nrm([0, 1, .72 * k]), e: nrm([s, -.72 * k, 1]), lean: .14 * k, dip: .01}; }},
    siembra: {tool: 'semillas', T: 1.9, hit: .46, fx: 'semilla', bring: true, at(u) { const k = ease(.24, .52, u) * (1 - ease(.66, .95, u)), dip = 1 - ease(.05, .26, u); return {p: [.13, .52, .10], d: [0, 1, 0], e: [0, 0, 1], q: mix(mix([-.15, .56, .17], [.05, .53, .13], dip), [-.27, .55, .20], k), qd: nrm([.3, .1, 1]), open: k, lean: .10, twist: -.22 * k + .1 * dip}; }},
    forja: {tool: 'martillo', tool2: 'tenazas', T: 1.15, hit: .56, fx: 'chispas', at(u) { const k = swing(u, .40, .56); return {p: mix([-.045, .485, .235], [-.13, .75, .12], k), d: nrm(mix([.05, -.10, 1], [-.02, 1, .22], k)), e: nrm(mix([0, -1, -.10], [0, -.22, 1], k)), p2: [.09, .475, .17], d2: nrm([-.17, -.055, 1]), e2: [1, 0, 0], lean: .17 - .08 * k, twist: -.10 * k}; }},
    aviva: {tool: 'atizador', T: 2.3, hit: .4, fx: 'brasas', at(u, t) { const k = .5 + .5 * sin(u * TAU); return {p: [-.07 + .02 * sin(t * 2.1), .55, .20 + .07 * k], d: nrm([.10, -.06 - .06 * k, 1]), e: [0, 1, 0], lean: .10 + .08 * k}; }},
    templa: {tool: 'tenazas', T: 4.2, hit: .28, fx: 'vapor', at(u) { const k = ease(.1, .28, u) * (1 - ease(.72, .88, u)); return {p: [-.05, .66 - .06 * k, .20 + .04 * k], d: nrm(mix([0, .25, 1], [0, -1, .42], k)), e: [1, 0, 0], lean: .10 + .14 * k}; }},
    afila: {tool: 'hoja', T: 2.6, spark: [.12, .86], fx: 'chispas', at(u) { const k = .5 + .5 * sin(u * TAU); return {p: [-.15 + .10 * k, .565, .20], d: nrm([1, .05, .06]), e: nrm([0, -.7, .7]), l: .34, lean: .20, dip: .02}; }},
    lena: {tool: 'hacha', T: 2.4, hit: .60, fx: 'astillas', bring: true, at(u) { const k = swing(u, .44, .60); return {p: mix([-.02, .44, .24], [-.09, .84, .06], k), ...strikeArc(-.178, 2.313, k, .03), l: -.15 + .22 * k, lean: .42 - .50 * k, dip: .05 * (1 - k)}; }},
    pica: {tool: 'pico', T: 2.2, hit: .60, fx: 'piedra', bring: true, at(u) { const k = swing(u, .44, .60); return {p: mix([-.03, .43, .22], [-.10, .80, .08], k), ...strikeArc(-.353, 2.108, k, .03), l: -.14 + .26 * k, lean: .46 - .50 * k, dip: .04 * (1 - k)}; }},
    pesca: {tool: 'cana', T: 16, bring: true, at(u, t) { const back = ease(0, .035, u) * (1 - ease(.05, .085, u)), pull = ease(.80, .83, u) * (1 - ease(.90, .97, u)), tug = pull * sin(t * 17) * .03, bob = sin(t * .9) * .012, y = .20 + bob + .85 * pull + .9 * back + tug; return {p: [-.055, .50 + .05 * pull, .13 - .02 * back], d: nrm([.02, y, 1 - 1.5 * back - .35 * pull]), e: nrm([0, 1, -y]), l: .24, lean: .05 - .12 * pull, line: u < .055 || u > .985 ? 0 : u < .10 ? ease(.055, .10, u) : u > .83 ? 1 - ease(.83, .93, u) : 1, bite: u > .74 && u < .83, catch: u > .83}; }},
    amasa: {tool: 'rodillo', T: 1.5, at(u) { const k = .5 + .5 * sin(u * TAU); return {p: [0, .578, .165 + .13 * k], d: [1, 0, 0], e: [0, 1, 0], l: .165, r: -.165, lean: .16 + .12 * k, over: true}; }},
    hornea: {tool: 'pala_pan', T: 5.2, at(u) { const k = ease(.1, .34, u) * (1 - ease(.62, .86, u)); return {s: -.24, p: [-.12, .58, .04 + .22 * k], d: nrm([.06, -.04, 1]), e: [0, 1, 0], l: .34, lean: .04 + .20 * k, bare: u > .48 && u < .86}; }},
    limpia: {tool: 'trapo', T: 1.5, at(u) { const v = u * TAU; return {p: [.03 + .075 * sin(v), .585, .235 + .04 * cos(v)], d: [0, 1, 0], e: nrm([.2, 0, 1]), q: [.12, .575, .17], qd: [1, 0, 0], rest: true, flat: true, lean: .16, twist: .06 * sin(v)}; }},
    barre: {tool: 'escoba', T: 1.7, hit: .45, fx: 'polvo', bring: true, at(u) {
      const back = ease(.54, 1, u), k = ease(.06, .5, u) - back;
      // Mantener el borde ancho paralelo al suelo. Solo se levanta al volver.
      const d = nrm([-.22 + .60 * k, -.88, .43]), e = nrm([d[2], 0, -d[0]]);
      const s = -.12, y = (.016 - d[1] * (TOOLS.escoba.tip[1] - s)) / 1.7;
      return {s, p: [-.055 + .065 * k, y + .045 * sin(PI * back), .155], d, e,
        l: .235, lean: .16, twist: -.12 + .26 * k};
    }},
    enciende: {tool: 'cirio', T: 4.6, at(u) { const k = ease(.08, .3, u) * (1 - ease(.72, .92, u)); return {p: mix([-.13, .56, .14], [-.05, .66, .23], k), d: nrm(mix([0, 1, .5], [.03, .42, 1], k)), e: [0, 0, 1], q: null, lean: .05 * k}; }},
    sirve: {tool: 'jarra', T: 4.4, pour: [.36, .66], fx: 'cerveza', at(u) { const k = ease(.12, .34, u) * (1 - ease(.68, .88, u)); return {p: [-.10 + .06 * k, .60 + .07 * k, .19 + .05 * k], d: nrm([.02, 1 - .5 * k, .85 * k]), e: nrm([0, -.85 * k, 1]), lean: .07 * k}; }},
    levanta: {tool: 'caja', T: 2.0, once: true, at(u) { const k = ease(.45, .95, u); return {p: [0, .13 + .42 * k, .29 - .055 * k], d: [0, 1, 0], e: [0, 0, 1], hug: .125, lean: .80 * (1 - k) - .06 * k, dip: .20 * (1 - k), hide: u < .12}; }},
    deja: {tool: 'caja', T: 2.0, once: true, bring: true, at(u) { const k = 1 - ease(.05, .6, u); return {p: [0, .13 + .42 * k, .29 - .055 * k], d: [0, 1, 0], e: [0, 0, 1], hug: .125, lean: .80 * (1 - k) * (1 - ease(.78, 1, u)) - .06 * k, dip: .20 * (1 - k) * (1 - ease(.78, 1, u)), hide: u > .80}; }},
/* La soga corre lo mismo que la mano que aprieta: me.pull (fh-mundo-pozo) dice en qué jalón va. Al final se acerca la cubeta al brocal y se vacía. */
    saca: {T: 1.5, at(u, t, id, me) { const q = me?.pull, a = cos(q ? q.phi * PI : u * TAU), load = q?.stage === 'sube' ? 1 : 0, d = nrm([0, .82, .46]), y = s => .705 + .12 * s * a, z = s => .27 + .06 * s * a;
      if (q && ['arrima', 'vierte'].includes(q.stage)) { const k = q.stage === 'vierte' ? 1 : ease(.1, .7, q.k), w = q.stage === 'vierte' ? ease(.05, .35, q.k) * (1 - ease(.78, 1, q.k)) : 0; return {p: mix([-.018, y(1), z(1)], [-.105, .56 + .03 * w, .285], k), d: nrm([0, 1, .5 * w]), e: [0, 0, 1], q: mix([.018, y(-1), z(-1)], [.105, .56 + .09 * w, .285], k), qd: nrm([0, 1, .5 * w]), lean: .10 + .08 * w}; }
      return {p: [-.018, y(1), z(1)], d, e: [0, 0, 1], q: [.018, y(-1), z(-1)], qd: d, lean: .10 - .05 * abs(a) - .10 * load, twist: .07 * a, dip: .012 * (1 + a) + .03 * load}; }},
    // En la fuente no hay soga: se mete la cubeta por encima del brocal y sale llena.
    hunde: {tool: 'cubeta', T: 3.6, at(u) { const k = ease(.08, .3, u) * (1 - ease(.76, .96, u)), d = ease(.3, .46, u) * (1 - ease(.56, .74, u)); return {p: [-.15 + .07 * k, .44 + .29 * k - .15 * d, .06 + .38 * k], d: [0, 1, 0], e: [0, 0, 1], lean: .16 * k + .20 * d, dip: .02 * d, empty: u < .46, full: u >= .46}; }},
    toma: {tool: 'cuenco', T: 3.6, at(u) { const k = ease(.18, .36, u) * (1 - ease(.68, .86, u)), t = ease(.36, .5, u) * (1 - ease(.6, .72, u)); return {p: [-.11 + .085 * k, .56 + .285 * k, .19 - .045 * k], d: nrm([0, 1, -.75 * t]), e: nrm([0, .75 * t, 1]), lean: -.05 * t}; }},
    vacia: {tool: 'cubeta', T: 3.4, pour: [.36, .74], once: true, fx: 'agua', bring: true, at(u) { const k = ease(.12, .36, u) * (1 - ease(.78, .95, u)); return {p: [-.10 + .06 * k, .44 + .26 * k, .10 + .17 * k], d: nrm([0, 1, .95 * k]), e: nrm([0, -.95 * k, 1]), lean: .14 * k, empty: u > .70}; }}
  };
  const TAU = PI * 2;
  // Golpear con lo que se trae: de arriba abajo o de punta, según la herramienta.
  const STAB = new Set(['horca', 'atizador', 'cana', 'pala', 'escoba', 'pala_pan', 'hoja']), BASH = {T: .78, hit: .50, at(u, t, id) { const T = TOOLS[id], k = u < .32 ? ease(0, .32, u) : 1 - ease(.32, .5, u), out = ease(.32, .5, u) * (1 - ease(.62, 1, u)); if (STAB.has(id)) return {s: T.two && id !== 'cana' ? -.30 : 0, p: [-.09, .60, .10 - .07 * k + .15 * out], d: nrm([.04, .06 - .05 * out, 1]), e: [0, 1, 0], l: T.two ? .32 : undefined, lean: .04 + .22 * out - .06 * k, twist: -.18 * k + .22 * out}; if (T.carry === 'cuelga') return {p: mix([-.10, .62, .30], [-.20, .72, .02], k), d: nrm(mix([0, .1, -1], [0, .9, .4], k)), e: nrm(mix([0, 1, .1], [0, -.4, .9], k)), lean: .16 * out, twist: -.3 * k + .3 * out}; if (T.carry === 'brazos') return {p: [0, .62 + .16 * k, .20 + .14 * out], d: [0, 1, 0], e: [0, 0, 1], hug: .125, lean: .18 * out - .12 * k}; return {p: mix([-.04, .60, .26], [-.13, .82, .04], k), d: nrm(mix([.02, .02, 1], [-.02, .80, -.60], k)), e: nrm(mix([0, -1, .02], [0, .60, .80], k)), l: T.two ? (T.tip[1] > .7 ? .30 : -.14) : undefined, lean: .24 * (1 - k) * ease(.3, .5, u) * (1 - ease(.6, 1, u)) - .10 * k, twist: -.16 * k}; }};
  const toolOf = work => MOVES[work]?.tool || null;
  /* Lo que un jugador puede hacer con cada una. needs: dónde; skill y dc: con qué se tira; takes: minutos; gives: lo que se saca [normal, con 5 de sobra]. */
  const JOBS = {
    cana: {work: 'pesca', act: 'Pescar', needs: 'agua', skill: 'survival', skillName: 'Supervivencia', dc: 12, takes: 60, gives: [['pescado', 1], ['pescado', 3]], fail: 'No picó nada.', why: 'Acércate a la orilla y mira hacia el agua.'},
    azada: {work: 'cava', act: 'Cavar', needs: 'surcos', skill: 'athletics', skillName: 'Atletismo', dc: 10, takes: 60, gives: [['verdura', 2], ['verdura', 5]], fail: 'Pura piedra. Nada que valga.', why: 'Hace falta tierra de cultivo.'},
    pala: {work: 'palea', act: 'Palear', needs: 'surcos', skill: 'athletics', skillName: 'Atletismo', dc: 10, takes: 60, gives: [['verdura', 1], ['verdura', 3]], fail: 'Mueves tierra, nada más.', why: 'Hace falta tierra de cultivo.'},
    regadera: {work: 'riega', act: 'Regar', needs: 'surcos', takes: 20, note: 'Los surcos quedan regados.', why: 'Hace falta tierra de cultivo.'},
    semillas: {work: 'siembra', act: 'Sembrar', needs: 'surcos', takes: 30, note: 'La semilla queda en su surco.', why: 'Hace falta tierra de cultivo.'},
    guadana: {work: 'siega', act: 'Segar', needs: 'pasto', skill: 'athletics', skillName: 'Atletismo', dc: 10, takes: 45, gives: [['heno', 1], ['heno', 3]], fail: 'Cortas disparejo y se desperdicia.', why: 'Hace falta pasto alto.'},
    hoz: {work: 'corta', act: 'Cortar hierbas', needs: 'pasto', skill: 'survival', skillName: 'Supervivencia', dc: 13, takes: 45, gives: [['hierbas', 1], ['hierbas', 2]], fail: 'Solo es pasto.', why: 'Hace falta pasto alto.'},
    horca: {work: 'heno', act: 'Mover heno', needs: 'heno', takes: 30, note: 'El heno queda amontonado.', why: 'Hace falta un montón de heno.'},
    hacha: {work: 'lena', act: 'Cortar leña', needs: 'lena', skill: 'athletics', skillName: 'Atletismo', dc: 10, takes: 60, gives: [['lena', 2], ['lena', 4]], fail: 'El hacha rebota en los nudos.', why: 'Hace falta un tocón o un árbol.'},
    pico: {work: 'pica', act: 'Picar piedra', needs: 'piedra', skill: 'athletics', skillName: 'Atletismo', dc: 13, takes: 60, gives: [['piedra', 1], ['piedra', 3]], fail: 'Puras lajas que no sirven.', why: 'Hace falta una roca.'},
    martillo: {work: 'forja', act: 'Forjar', needs: 'yunque', skill: 'athletics', skillName: 'Atletismo', dc: 13, takes: 60, gives: [['herradura', 1], ['herradura', 3]], fail: 'El hierro se enfría antes de tomar forma.', why: 'Hace falta un yunque.'},
    escoba: {work: 'barre', act: 'Barrer', takes: 15, note: 'Queda limpio.'}
  };
  // Dónde está lo que cada tarea necesita, a no más de «far» metros y de frente. Devuelve {at} o null.
  // Las herramientas tienen medidas en metros. Acercar al operario, no encoger el yunque.
  const anvilGap = h => .29 + .235 * h;
  // Una sola pieza por taller, incluso cuando cambia la persona que lo atiende.
  const flat = (a,b) => hypot(a[0]-b[0],a[2]-b[2]);
  const ahead = (p,yaw,d) => [p[0]+sin(yaw)*d,p[1],p[2]+cos(yaw)*d];
  function solid(s, at, yaw, h = .16) {
    if (s.box) s.space.drop(s.box);
    s.at = [...at]; s.yaw = yaw; s.h = h;
    s.box = C.slab(.50,h,.40,'mango',{at:s.at,yaw,ghost:false,hidden:true});
    s.space.add(s.box);
  }
  function clearSpot(space, at) {
    const [x,y,z] = at;
    for (const a of [-.25,0,.25]) for (const b of [-.23,0,.23]) {
      if (abs(space.floorAt(x+a,z+b,y+.32).y-y) > .09 ||
          space.ray([x+a,y+.025,z+b],[0,1,0],.34)) return false;
    }
    return true;
  }
  function workshops(space, tasks, spots) {
    const stands = [];
    for (const list of Object.values(tasks || {})) for (const [id,work] of list) {
      if (!['forja','limpia','amasa'].includes(work) || !spots[id]) continue;
      const key = id.startsWith('puesto.') ? id : id.split('.')[0];
      const q = spots[id], p = [q.at[0],q.y,q.at[1]];
      const prior = stands.find(s=>s.key === key);
      if (prior) { prior.sites.push(p); continue; }
      for (const angle of [PI/2,-PI/2,PI,2.35,-2.35,1.1,-1.1]) {
        const yaw = q.yaw + angle, at = ahead(p,yaw,.84);
        if (!clearSpot(space,at) || space.ray([p[0],p[1]+.44,p[2]],[sin(yaw),0,cos(yaw)],.8)) continue;
        const s = {key,space,sites:[p],home:at,heading:yaw,owner:null};
        solid(s,at,yaw); stands.push(s); break;
      }
    }
    return stands;
  }
  function liftStand(w,s) {
    if (s.owner && s.owner !== w || w.carryStand || flat(w.pos,s.at) > .82 || abs(w.pos[1]-s.at[1]) > .28) return false;
    s.owner = w; s.space.drop(s.box); s.box = null; w.carryStand = s; w.drawn = false;
    return true;
  }
  function interruptStand(w) {
    const s = w.carryStand || w.bench?.stand;
    if (s?.owner === w && (!s.box || w.bench?.placed)) {
      // Si se corta el viaje, dejarla junto al operario en vez de reaparecer en el taller.
      if (s.box) { s.space.drop(s.box); s.box = null; }
      for (const angle of [PI/2,-PI/2,PI,0]) {
        const at = ahead(w.pos,w.yaw+angle,.59);
        if (clearSpot(s.space,at) && !s.space.ray([w.pos[0],w.pos[1]+.25,w.pos[2]],
            [sin(w.yaw+angle),0,cos(w.yaw+angle)],.59)) {
          solid(s,at,w.yaw); s.owner = null; break;
        }
      }
    }
    release(w);
  }
  function release(w) {
    const s = w.carryStand || w.bench?.stand;
    if (s?.owner === w) {
      if (!s.box || w.bench?.placed) solid(s,s.home,s.heading);
      s.owner = null;
    }
    w.carryStand = null; w.bench = null;
  }
  function moveStand(w,place) {
    if (w.bench || w.mode !== 'ground' || w.cast || w.bash || w.lying || w.work) return false;
    const s = w.carryStand;
    if (!s) {
      const near = nearbyStand(w,place);
      return !!near && liftStand(w,near);
    }
    const at = ahead(w.pos,w.yaw,.62);
    if (flat(at,s.home)<.35) at.splice(0,3,...s.home);
    if (!clearSpot(s.space,at) || s.space.ray([w.pos[0],w.pos[1]+.21,w.pos[2]],[sin(w.yaw),0,cos(w.yaw)],.6)) return false;
    solid(s,at,w.yaw); w.carryStand = null; s.owner = null;
    return true;
  }
  function nearbyStand(w,place) {
    return place.stands?.find(s=>!s.owner && flat(w.pos,s.at)<=.82 && abs(w.pos[1]-s.at[1])<.28 &&
      !s.space.ray([w.pos[0],w.pos[1]+.36,w.pos[2]],nrm([s.at[0]-w.pos[0],0,s.at[2]-w.pos[2]]),flat(w.pos,s.at)));
  }
  // Los desplazamientos se hacen con el caminante normal. Una interrupción libera la reserva.
  function transport(w,dt) {
    const b = w.bench, s = b.stand;
    b.time = (b.time || 0) + dt;
    if (b.time > 5 || w.mode !== 'ground') { interruptStand(w); w.work = null; return {}; }
    const returning = b.stage === 'return', pickup = b.stage === 'fetch';
    const dest = returning ? s.home : pickup ? s.at : b.base;
    const d = flat(w.pos,dest), stop = pickup || returning ? .49 : .035;
    if (d > stop) {
      const v = min(.65, max(.12,(d-stop)*3))/d;
      return {x:(dest[0]-w.pos[0])*v,z:(dest[2]-w.pos[2])*v};
    }
    w.vel = [0,0,0]; w.speed = w.lift = 0;
    w.yaw = pickup || returning ? Math.atan2(dest[0]-w.pos[0],dest[2]-w.pos[2]) : b.yaw;
    b.pause = (b.pause || 0) + dt;
    if (b.pause < .24) return {};
    b.pause = b.time = 0;
    if (returning) { release(w); return {}; }
    if (pickup) {
      if (!liftStand(w,s)) { release(w); w.work = null; return {}; }
      b.stage = 'bring';
    } else {
      w.carryStand = null; b.placed = true; b.stage = null;
      b.base = [...w.pos]; solid(s,b.base,b.yaw,b.rise);
    }
    return {};
  }
  function fit(w, place, work, anvil) {
    if (w.bench || !['forja', 'limpia', 'amasa'].includes(work)) return;
    const [x,y,z] = w.pos, dx = sin(w.yaw), dz = cos(w.yaw);
    let top, distance, yaw = w.yaw;
    if (work === 'forja') {
      const target = anvil || site(place, w.pos, w.yaw, 'yunque', w.height)?.at;
      if (!target) return;
      distance = hypot(target[0]-x, target[2]-z);
      top = place.space.floorAt(target[0], target[2], target[1] + 1).y;
      yaw = Math.atan2(target[0]-x, target[2]-z);
    } else {
      top = place.space.floorAt(x + dx*.46, z + dz*.46, y + 1.12).y;
    }
    if (top - y < .55 || top - y > 1.18) return;
    const desired = top - y - (work === 'forja' ? .48 : .60) * w.height;
    const rise = desired > .055 ? desired : 0;
    let stand = null;
    if (rise) {
      stand = w.carryStand || place.stands?.find(s => s.sites.some(p => flat(p,w.pos)<1.35 && abs(p[1]-y)<.35));
      if (!stand || stand.owner && stand.owner !== w || flat(stand.at,w.pos)>3 && !w.carryStand) return false;
      stand.owner = w;
    }
    w.yaw = yaw;
    w.bench = {stand, stage:stand ? w.carryStand ? 'bring' : 'fetch' : null, work, top, distance, rise, yaw: w.yaw, base: [...w.pos], k: rise ? 0 : 1,
      n: max(1, Math.ceil(rise / (.22 * w.height)))};
  }
  function site(place, pos, yaw, needs, height = 1.7) {
    if (!needs) return {at: pos}; const f = [sin(yaw), cos(yaw)], ahead = (x, z, far, wide = .3) => { const dx = x - pos[0], dz = z - pos[2], d = hypot(dx, dz); return d < far && (d < .5 || (dx * f[0] + dz * f[1]) / d > wide) ? d : null; };
    if (needs === 'agua') { for (const d of [1.6, 2.4, 3.2, 4.2]) { const x = pos[0] + f[0] * d, z = pos[2] + f[1] * d, w = place.space.water(x, z), g = place.space.ground(x, z).y; if (w > g + .5 && w < pos[1] + 1 && place.space.floorAt(x, z, pos[1] + .5).y < w) return {at: [x, w, z]}; } return null; }
    if (needs === 'pasto') { const x = pos[0] + f[0] * .8, z = pos[2] + f[1] * .8; return place.deep(x, z) > .4 ? {at: [x, pos[1], z]} : null; }
    if (needs === 'surcos') { for (const p of place.plots || []) { const c = cos(-(p.yaw || 0)), s = sin(-(p.yaw || 0)), x = pos[0] + f[0] * .7 - p.x, z = pos[2] + f[1] * .7 - p.z, a = x * c + z * s, b = z * c - x * s; if (abs(a) < p.w / 2 + .3 && abs(b) < p.d / 2 + .3) return {at: [pos[0] + f[0] * .7, pos[1], pos[2] + f[1] * .7]}; } return null; }
    const KIND = {heno: ['heno'], lena: ['tocon', 'tree'], piedra: ['rocks', 'crag'], yunque: ['yunque', 'fragua']}[needs] || []; let best = null, k = 9; for (const t of place.works || []) if (KIND.includes(t.kind)) { const reach = Math.max(.95, height * .61) + (t.r || 0);
      const d = ahead(t.x, t.z, reach); if (d !== null && d < k && abs((t.y ?? pos[1]) - pos[1]) < .48) { k = d; best = {at: [t.x, t.y ?? pos[1], t.z]}; } } return best;
  }
  return {TOOLS, MOVES, CARRY, BASH, JOBS, toolOf, weapon, attack, site, fit, anvilGap, workshops, release, interruptStand, moveStand, nearbyStand, transport, liftStand};
});
