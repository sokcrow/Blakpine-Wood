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
    pala: {name: 'Pala', use: 'Saca tierra, nieve o grano.', two: true, carry: 'hombro', kind: 'contundente', make: v => Forja.tool('pala', v), tip: [0, .92, .01]},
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
  const lleva = (p, d, e, {s, l, q, qd, hang, palo, arm = .05, mece = 0, baston = 0, lean = 0, side = 0, twist = 0} = {}) => { const k = 1 / 1.7, D = nrm(d), t = e[0] * D[0] + e[1] * D[1] + e[2] * D[2], r = {p: p.map(v => v * k), d: D, e: nrm(e.map((v, i) => v - D[i] * t)), s: s || 0, arm, mece, baston, lean, side: side * k, twist, hang, palo, own: true}; if (l !== undefined) r.l = l; if (q) { r.q = q.map(v => v * k); r.qd = nrm(qd); } return () => ({...r}); };
  const CARRY = {
    hombro: () => ({p: [-.150, .60, .135], d: nrm([-.10, .62, -.62]), e: nrm([-.5, .55, .55])}),
    mano: () => ({p: [-.155, .435, .045], d: nrm([-.04, -.35, 1]), e: [0, 1, .3]}),
    cuelga: () => ({p: [-.165, .425, .03], d: [0, 1, 0], e: [0, 0, 1], hang: true}),
brazos: () => ({p: [0, .59, .200], d: [0, 1, 0], e: [0, 0, 1], hug: .125, lean: -.06}),
    /* Cada herramienta se lleva a su modo, según su peso, su largo y dónde tiene el filo. En metros, como las posturas de trabajo. swing: cuánto la mece el brazo al andar. */
    azada: lleva([-.20, 1.10, .28], [.05, .66, -.70], [0, -.70, -.66], {s: -.20, arm: .03}),
    pala: lleva([-.285, .74, .03], [.05, -.16, 1], [1, 0, 0], {s: .20, arm: .07}),
    horca: lleva([-.30, 1.10, .24], [.0, 1, -.05], [0, 0, 1], {s: .54, arm: .05, baston: 1}),
    guadana: lleva([-.25, .98, .20], [.04, .94, -.30], [.35, -.28, -.9], {s: .0, arm: .02}),
    hoz: lleva([-.275, .74, .03], [-.02, -.94, -.30], [0, .30, -.94], {arm: .16}),
    hacha: lleva([-.285, .73, .05], [.03, .10, 1], [0, -1, .10], {s: .33, arm: .10}),
    pico: lleva([-.20, .84, .25], [.80, .58, .06], [-.58, .80, 0], {s: -.26, l: .50, arm: 0, mece: 1}),
    cana: lleva([-.25, .92, .20], [.06, .80, .60], [0, .60, -.80], {s: .0, arm: .03}),
    escoba: lleva([-.27, 1.00, .17], [.03, -1, .06], [0, .06, 1], {s: .17, arm: .05}),
    pala_pan: lleva([-.13, .86, .24], [.16, 1, -.02], [0, .02, 1], {s: -.36, l: .46, arm: 0, mece: 1}),
    martillo: lleva([-.275, .73, .04], [0, -.90, .44], [0, -.44, -.90], {arm: .17}),
    tenazas: lleva([-.27, .80, .12], [.10, -.52, .85], [1, 0, -.1], {arm: .08}),
    atizador: lleva([-.28, .80, .10], [-.02, -.97, .24], [0, .24, .97], {s: .02, arm: .10}),
    rodillo: lleva([-.235, 1.02, .22], [.02, .90, -.34], [0, .34, .90], {arm: .03}),
    hoja: lleva([-.16, .96, .29], [1, .03, 0], [0, 0, 1], {l: .32, arm: 0, mece: 1}),
    cirio: lleva([-.19, 1.06, .28], [.02, .97, .22], [0, -.22, .97], {arm: .02}),
    jarra: lleva([-.13, 1.02, .22], [0, 1, 0], [.72, 0, .70], {q: [.06, .97, .27], qd: [0, 1, .1], arm: 0, mece: 1}),
    cuenco: lleva([-.075, 1.03, .27], [0, 1, 0], [0, 0, 1], {q: [.075, 1.03, .27], qd: [0, 1, 0], arm: 0, mece: 1}),
    cubeta: lleva([-.30, .74, .03], [0, 1, 0], [1, 0, 0], {hang: true, palo: 'x', arm: .10, lean: .03, side: .035, twist: .05}),
    regadera: lleva([-.28, .76, .08], [0, 1, 0], [.05, 0, 1], {hang: true, palo: 'z', arm: .08, side: .022}),
    semillas: lleva([-.20, .96, .12], [0, 1, 0], [0, 0, 1], {hang: true, arm: .02, side: -.012})
  };

  /* Los movimientos. T: segundos por vuelta; hit: en qué momento pega; fx: qué salta al pegar.
   * at(u, t) → {p, d, e, l: metros a los que va la otra mano sobre el mango, o q/qd: su punto propio, lean, twist, dip, side: cuánto se carga el peso a la izquierda, nod: cabeza}. bring: si se lleva la herramienta de camino. */
  /* Una curva que pasa por puntos clave [u, valor] sin esquinas: se frena en los extremos y en medio conserva la velocidad.
   * [u, valor, n] es un golpe: llega n veces más rápido que el promedio y se para en seco. Con once no da la vuelta. */
  function via(keys, once) {
    const K = once ? keys : [[keys.at(-1)[0] - 1, keys.at(-1)[1], keys.at(-1)[2]], ...keys, [keys[0][0] + 1, keys[0][1], keys[0][2]]], n = K.length, h = [], g = [], m = [];
    for (let i = 0; i < n - 1; i++) { h[i] = K[i + 1][0] - K[i][0]; g[i] = (K[i + 1][1] - K[i][1]) / h[i]; }
    for (let i = 0; i < n; i++) { const a = g[once || i ? i - 1 : n - 3], b = g[once || i < n - 1 ? i : 1], ha = h[once || i ? i - 1 : n - 3], hb = h[once || i < n - 1 ? i : 1]; m[i] = a === undefined || b === undefined || a * b <= 0 ? 0 : 3 * (ha + hb) / ((2 * hb + ha) / a + (hb + 2 * ha) / b); }
    return u => { let i = 0; while (i < n - 2 && u >= K[i + 1][0]) i++; const x = max(0, min(1, (u - K[i][0]) / h[i])), a = (K[i][2] ? 0 : m[i]) * h[i], b = (K[i + 1][2] ? K[i + 1][2] * g[i] : m[i + 1]) * h[i], y = 1 - x; return K[i][1] * (1 + 2 * x) * y * y + a * x * y * y + K[i + 1][1] * x * x * (3 - 2 * x) - b * x * x * y; };
  }
  // Un movimiento de varias pistas (mano, tronco, cadera, rodillas), cada una con su propio tiempo: el cuerpo arranca antes que la mano y acaba después.
  const pistas = (tracks, at) => { const c = {}; for (const k in tracks) c[k] = via(tracks[k]); return (u, ...more) => { const v = {}; for (const k in c) v[k] = c[k](u); return at(v, u, ...more); }; };
  const body = v => ({lean: v.lean, twist: v.twist, dip: v.dip || 0, side: v.side || 0});
  // Girar por el arco del golpe. Mezclar dos direcciones casi opuestas acelera de golpe a mitad del recorrido.
  function strikeArc(start, end, k, x) {
    const angle = start + (end - start) * k;
    return {d: nrm([x, sin(angle), cos(angle)]), e: [0, -cos(angle), sin(angle)]};
  }
  /* Técnica real, escrita por posturas clave. Las medidas van en metros de un cuerpo de 1.70 con el origen en el piso, entre los pies: +x izquierda, +y arriba, +z al frente.
   * Cada fila es [instante, {pista: valor o [x, y, z]}, n]; con n la fila es un golpe. Las pistas que no salen en una fila siguen su curva entre las que sí. */
  const M_ = 1 / 1.7, met = v => [v[0] * M_, v[1] * M_, v[2] * M_], tra = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const gira = (v, a) => [v[0] * cos(a) + v[2] * sin(a), v[1], v[2] * cos(a) - v[0] * sin(a)];
  const rueda = (e, d, a) => { const c = cos(a), s = sin(a), x = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], t = (d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) * (1 - c); return e.map((v, i) => v * c + x[i] * s + d[i] * t); };
  const recta = (e, d) => { const t = e[0] * d[0] + e[1] * d[1] + e[2] * d[2]; return nrm([e[0] - d[0] * t, e[1] - d[1] * t, e[2] - d[2] * t]); };
  function fases(rows, build) {
    const keys = {}, wide = {}; for (const [u, row, n] of rows) for (const k in row) { const v = row[k], put_ = (name, x) => (keys[name] = keys[name] || []).push(n ? [u, x, n] : [u, x]); if (Array.isArray(v)) { wide[k] = v.length; v.forEach((x, i) => put_(k + i, x)); } else put_(k, v); }
    const c = {}; for (const k in keys) c[k] = keys[k].length > 1 ? via(keys[k]) : () => keys[k][0][1];
    return (u, ...more) => { const v = {}; for (const k in c) v[k] = c[k](u); for (const k in wide) v[k] = Array.from({length: wide[k]}, (_, i) => v[k + i]); return build(v, u, ...more); };
  }
  // Los pies: [x, alto, z, hacia dónde apunta, cuánto baja la punta].
  const pie = f => [f[0] * M_, f[1] * M_, f[2] * M_, f[3] || 0, f[4] || 0];
  const planta = v => ({lean: v.lean || 0, twist: v.twist || 0, turn: v.turn || 0, dip: (v.dip || 0) * M_, side: (v.side || 0) * M_, advance: (v.adv || 0) * M_, hinge: 1, feet: {L: pie(v.fL), R: pie(v.fR)}});
  // Parado firme, un pie apenas adelante: la cadera se dobla y el cuerpo se acerca lo que pida la mano.
  const FIRME = {hinge: 1, feet: {L: pie([.14, 0, .07, .15, 0]), R: pie([-.14, 0, -.07, -.28, 0])}}, CUCLILLAS = {hinge: 1, feet: {L: pie([.17, 0, .03, .25, 0]), R: pie([-.17, 0, -.07, -.30, 0])}};
  const add3 = (p, x) => [p[0] + x, p[1] + abs(x), p[2]];
  // Una caja se alza con las piernas: primero se asienta, luego empujan las rodillas, después se endereza la espalda y al final se pega al pecho.
  const ALZA = {k: via([[0, 0], [.30, 0], [.80, 1.03], [1, 1]], 1), near: via([[0, 0], [.52, 0], [.88, 1.08], [1, 1]], 1), lean: via([[0, .80], [.34, .82], [.84, -.10], [1, -.06]], 1), dip: via([[0, .20], [.20, .20], [.30, .212], [.74, .008], [.84, .014], [1, 0]], 1), side: via([[0, 0], [.30, .010], [.60, -.012], [.86, .010], [1, 0]], 1)};
  const BAJA = {k: via([[0, 1], [.07, 1.03], [.54, 0]], 1), lean: via([[0, -.06], [.05, -.10], [.52, .80], [.62, .82], [.74, .78], [1, 0]], 1), dip: via([[0, 0], [.04, 0], [.52, .200], [.60, .208], [.70, .200], [1, 0]], 1), side: via([[0, 0], [.10, .010], [.40, -.010], [.62, .004], [1, 0]], 1)};
  const MOVES = {
    /* Azada: una mano al final del mango y la otra a un tercio, pulgares hacia la hoja. Un pie adelante, rodillas flojas, espalda derecha doblada en la cadera.
     * Sube al pecho, no sobre la cabeza; cae por su peso, se levanta un poco el mango para soltar el terrón y se jala con todo el cuerpo. */
    cava: {tool: 'azada', T: 2.8, hit: .50, fx: 'tierra', bring: true, at: fases([
      [0, {a: [-.19, .88, -.10], g: 1, hondo: .03}], [.07, {g: .85}], [.20, {g: 0, th: -.10}], [.34, {a: [-.22, 1.02, .00]}], [.41, {a: [-.22, 1.04, .03], th: .62}], [.44, {g: 0}],
      [.50, {a: [-.18, .88, .13], g: 1, hondo: .08, th: -.5}, 1.7], [.59, {a: [-.18, .96, .12], g: 1, hondo: .07}], [.90, {a: [-.19, .88, -.10], g: 1, hondo: .03, th: -.6}],
      [.02, {lean: .62, adv: -.06, dip: .06}], [.37, {lean: .20, adv: -.03, dip: .01}], [.53, {lean: .84, adv: .06, dip: .10}], [.62, {lean: .74, adv: .05, dip: .09}], [.90, {lean: .62, adv: -.07, dip: .06}],
      [.03, {twist: -.26, turn: -.14}], [.38, {twist: -.40, turn: -.20}], [.54, {twist: -.10, turn: -.06}], [.90, {twist: -.28, turn: -.14}],
      [0, {fL: [.12, 0, .26, .08, 0], fR: [-.14, 0, -.20, -.55, 0]}]
    ].sort((a, b) => a[0] - b[0]), v => { const ty = 1.14, tz = .24, low = Math.asin(max(-1, min(1, (v.a[1] + v.hondo) / hypot(ty, tz)))) - Math.atan2(tz, ty), t = -low * v.g + v.th * (1 - v.g), d = nrm([.13, sin(t), cos(t)]), e = recta([0, -cos(t), sin(t)], d); return {s: -.28, p: met(v.a), d, e, l: .40, codoR: [-.75, -.7, -.8], ...planta(v)}; })},
    /* Pala: una mano en el puño de arriba y la otra a media asta. La hoja entra derecha y la empuja el pie con el peso del cuerpo. Se baja el puño para hacer palanca,
     * la mano de abajo corre hacia la hoja, se doblan las rodillas, se alza con las piernas y la carga pegada, y para tirarla giran los pies y el cuerpo entero. */
    palea: {tool: 'pala', T: 5.2, hit: .20, fx: 'tierra', bring: true, at: fases([
      [0, {tip: [-.05, .07, .50], top: [.05, 1.20, .36], sR: .078}], [.07, {tip: [-.05, -.03, .52], top: [.05, 1.12, .38]}], [.15, {tip: [-.05, -.05, .52], top: [.05, 1.10, .39]}], [.25, {tip: [-.05, -.25, .56], top: [.05, .90, .42], sR: .078}], [.30, {tip: [-.05, -.25, .56], top: [.06, .90, .41]}], [.36, {top: [.12, .86, .22]}],
      [.43, {tip: [-.08, -.08, .78], top: [.16, .76, .08], sR: .12}], [.50, {tip: [-.12, .20, .98], top: [.18, .74, .06], sR: .15}], [.60, {tip: [-.18, .74, 1.10], top: [.19, .86, .06]}], [.65, {tip: [-.18, .72, 1.08], top: [.19, .87, .05]}], [.74, {tip: [-.10, .98, 1.14], top: [.16, .92, .10], sR: .15}], [.80, {tip: [-.10, .90, 1.12], top: [.16, .94, .10]}], [.87, {tip: [-.08, .56, 1.02], top: [.16, .92, .17]}], [.94, {tip: [-.05, .16, .74], top: [.10, 1.08, .32]}],
      [.58, {yaw: 0, turn: 0}], [.64, {yaw: -.08, turn: -.06}], [.75, {yaw: 1.0, turn: .86}], [.81, {yaw: .98, turn: .84}], [.97, {yaw: 0, turn: 0}], [.68, {roll: 0}], [.77, {roll: -1.15}], [.82, {roll: -1.1}], [.93, {roll: 0}],
      [.01, {lean: .12, dip: .01, adv: 0}], [.14, {lean: .16, dip: .01, adv: .03}], [.26, {lean: .36, dip: .05, adv: .07}], [.31, {lean: .38, dip: .06, adv: .06}], [.45, {lean: .82, dip: .20, adv: -.04}], [.52, {lean: .70, dip: .17, adv: -.03}], [.63, {lean: .26, dip: .04, adv: 0}], [.76, {lean: .16, dip: .01, adv: .03}], [.90, {lean: .14, dip: .01}],
      [.02, {twist: .0, side: .02}], [.15, {twist: -.04, side: .05}], [.26, {twist: -.02, side: -.03}], [.44, {twist: .10, side: -.01}], [.62, {twist: .14, side: -.02}], [.75, {twist: .18, side: .05}], [.82, {twist: .16, side: .05}],
      [0, {fR: [-.13, 0, .02, -.15, 0], fL: [.12, 0, -.10, .25, 0]}], [.05, {fR: [-.13, .0, .02, -.15, 0]}], [.10, {fR: [-.10, .38, .22, -.05, .15]}], [.15, {fR: [-.10, .31, .36, 0, 0]}], [.25, {fR: [-.10, .11, .40, 0, 0]}], [.29, {fR: [-.10, .11, .40, 0, 0]}], [.33, {fR: [-.13, .14, .28, -.1, .1]}], [.37, {fR: [-.15, 0, .22, -.15, 0]}], [.63, {fR: [-.15, 0, .22, -.15, 0], fL: [.12, 0, -.10, .25, 0]}], [.69, {fL: [.15, .05, -.10, .6, 0]}], [.75, {fR: [-.13, .05, .20, .55, .35], fL: [.19, 0, -.08, .95, 0]}], [.83, {fR: [-.13, .05, .20, .55, .35], fL: [.19, 0, -.08, .95, 0]}], [.90, {fR: [-.14, .04, .12, .1, .1], fL: [.16, .04, -.09, .6, 0]}], [.97, {fL: [.12, 0, -.10, .25, 0], fR: [-.13, 0, .02, -.15, 0]}]
    ].sort((a, b) => a[0] - b[0]), v => { const d0 = nrm(tra(v.tip, v.top, -1)), e0 = rueda(recta([0, .7, .7], d0), d0, v.roll), o = tra(v.tip, d0, -.92), d = gira(d0, v.yaw), e = gira(e0, v.yaw); return {s: v.sR, p: met(gira(tra(o, d0, v.sR), v.yaw)), d, e, l: -.267 - v.sR, cruz: 1, codoL: [.55, -.6, -.75], mira: .75, ...planta(v)}; })},
// Guiar el arado: las dos manos en las manceras, el cuerpo cargado hacia el frente.
    ara: {T: 1.6, at(u) { const k = sin(u * TAU), step = sin(u * TAU * 2 + .6); return {p: [-.158, .53 + .006 * k, .235], d: nrm([0, .18, -1]), e: [0, 1, 0], q: [.158, .53 - .006 * k, .235], qd: nrm([0, .18, -1]), lean: .16 + .018 * step, twist: .05 * k, side: .010 * k, dip: .006 + .006 * step}; }},
    /* Guadaña: pies abiertos al ancho de los hombros y rodillas flojas. Las manos casi no se mueven frente al cuerpo: es la cintura la que gira, de la derecha a la izquierda,
     * y la hoja va acostada a ras del suelo todo el arco. Regresa por el mismo camino, apenas levantada. */
    siega: {tool: 'guadana', T: 2.4, hit: .36, fx: 'pasto', bring: true, at: fases([
      [.04, {th: -.86}], [.10, {th: -.90}], [.54, {th: .80}], [.60, {th: .84}], [0, {up: 0}], [.56, {up: 0}], [.66, {up: .05}], [.86, {up: .05}], [.98, {up: 0}],
      [.06, {lean: .24, dip: .03, side: -.05}], [.34, {lean: .30, dip: .05, side: 0}], [.56, {lean: .24, dip: .03, side: .05}], [.78, {lean: .22, dip: .02, side: 0}], [.01, {adv: 0}], [0, {fL: [.19, 0, -.04, .25, 0], fR: [-.19, 0, .08, -.25, 0]}]
    ].sort((a, b) => a[0] - b[0]), v => { const slope = .87, az = v.th - .66, d = [sin(az) * cos(slope), -sin(slope), cos(az) * cos(slope)], e = [cos(az), 0, -sin(az)], R = [sin(v.th * .9 - .22) * .44, .03 + .96 * sin(slope) + v.up, cos(v.th * .9 - .22) * .44 + .02]; return {s: .10, p: met(tra(R, e, .115)), d, e, asa: .115, l: -.36, codoL: [.75, -.8, -.25], mira: .9, ...planta({...v, turn: v.th * .42, twist: v.th * .46})}; })},
    /* Hoz: se agacha doblando la cadera y las rodillas, un pie adelante. La izquierda junta el manojo a media caña; la hoz entra por la derecha, abajo, casi a nivel,
     * y corta jalando hacia la izquierda y hacia uno. Después la izquierda aparta el manojo. */
    corta: {tool: 'hoz', T: 2.1, hit: .52, fx: 'pasto', bring: true, at: fases([
      [0, {h: [-.30, .46, .34], q: [.24, .66, .40], az: -.3}], [.20, {h: [-.44, .40, .46], az: -.75}], [.24, {q: [.08, .60, .58], az: -.75}], [.30, {h: [-.40, .36, .54]}], [.34, {q: [.06, .58, .58]}], [.54, {h: [-.14, .35, .46], az: .30}, 1.4], [.62, {h: [-.12, .38, .34], az: .45}], [.56, {q: [.07, .60, .55]}], [.76, {q: [.34, .70, .40]}], [.98, {h: [-.30, .46, .34], q: [.24, .66, .40], az: -.3}],
      [.02, {lean: .88, dip: .16, twist: 0, side: 0}], [.26, {lean: .98, dip: .22, twist: -.16, side: -.02}], [.56, {lean: .98, dip: .22, twist: .14, side: .03}], [.78, {lean: .84, dip: .14, twist: .22, side: .04}], [0, {adv: .03}], [0, {fL: [.15, 0, .24, .15, 0], fR: [-.15, 0, -.20, -.40, 0]}]
    ].sort((a, b) => a[0] - b[0]), v => { const d = nrm([sin(v.az), -.16, cos(v.az)]), e = recta([cos(v.az), 0, -sin(v.az)], d); return {p: met(v.h), d, e, q: met(v.q), qd: nrm([.1, 1, .05]), mira: .8, ...planta(v)}; })},
    /* Horca: la derecha al final del mango y la izquierda a media asta. Se clava con el peso del cuerpo sobre el pie de adelante, se baja la mano de atrás para hacer palanca,
     * se alza con las piernas y el mango pegado, y al final la mano de adelante sube y la horca voltea para soltar la paja. */
    heno: {tool: 'horca', T: 3.2, hit: .24, fx: 'paja', bring: true, at: fases([
      [0, {tip: [-.05, .34, 1.50], top: [-.18, .98, .06], sL: -.06}], [.09, {tip: [-.05, .36, 1.42], top: [-.19, 1.00, -.02]}], [.24, {tip: [-.05, .18, 1.72], top: [-.16, .90, .24], sL: -.08}, 1.5], [.29, {tip: [-.05, .18, 1.72], top: [-.16, .90, .24]}], [.42, {tip: [-.04, .52, 1.62], top: [-.19, .78, .10], sL: -.04}], [.62, {tip: [.34, 1.84, 1.24], top: [-.15, .88, .12], sL: .02}], [.68, {tip: [.40, 1.92, 1.20], top: [-.14, .90, .13]}], [.76, {tip: [.40, 1.80, 1.28], top: [-.14, .92, .12], sL: .02}],
      [.60, {roll: 0}], [.71, {roll: 1.1}], [.78, {roll: 1.0}], [.92, {roll: 0}],
      [0, {lean: .22, dip: .02, adv: -.02}], [.09, {lean: .16, dip: .02, adv: -.06}], [.25, {lean: .58, dip: .11, adv: .12}], [.36, {lean: .56, dip: .15, adv: .08}], [.48, {lean: .34, dip: .08, adv: .02}], [.64, {lean: .02, dip: -.01, adv: .04}], [.78, {lean: .04, dip: 0, adv: .03}],
      [.02, {twist: -.12, turn: -.08, side: -.03}], [.25, {twist: -.20, turn: -.10, side: .01}], [.42, {twist: -.20, turn: -.08, side: -.02}], [.66, {twist: .12, turn: .10, side: .04}], [.78, {twist: .10, turn: .08, side: .03}],
      [0, {fL: [.14, 0, .20, .10, 0], fR: [-.15, 0, -.18, -.50, 0]}], [.10, {fL: [.14, .05, .24, .10, .1]}], [.19, {fL: [.14, 0, .34, .10, 0], fR: [-.15, 0, -.18, -.5, 0]}], [.25, {fR: [-.15, .03, -.18, -.45, .3]}], [.38, {fR: [-.15, 0, -.18, -.5, 0]}], [.84, {fL: [.14, 0, .34, .10, 0]}], [.91, {fL: [.14, .04, .27, .10, .1]}]
    ].sort((a, b) => a[0] - b[0]), v => { const d = nrm(tra(v.tip, v.top, -1)), e = rueda(recta([0, 1, .1], d), d, v.roll), o = tra(v.tip, d, -1.14); return {s: -.42, p: met(tra(o, d, -.42)), d, e, l: v.sL + .42, mira: .75, ...planta(v)}; })},
    riega: {tool: 'regadera', T: 3.4, pour: [.22, .82], fx: 'agua', bring: true, at: pistas({
      k: [[0, 0], [.07, -.06], [.25, 1], [.32, .96], [.42, 1.01], [.80, 1], [.97, 0]], s: [[.16, 0], [.34, .075], [.60, -.075], [.84, 0]],
      lean: [[.02, .01], [.25, .15], [.80, .16]], twist: [[.14, 0], [.31, .17], [.57, -.19], [.84, 0]], side: [[.02, .008], [.16, .014], [.33, .024], [.59, -.018], [.84, .010]], dip: [[.02, .004], [.30, .016], [.80, .016]]
    }, v => ({palo: 'z', p: [-.125 + v.s * .8, .48 + .05 * v.k, .19 + .08 * v.k], d: nrm([0, 1, .72 * v.k]), e: nrm([v.s, -.72 * v.k, 1]), ...body(v)}))},
    siembra: {tool: 'semillas', T: 1.9, hit: .46, fx: 'semilla', bring: true, at: pistas({
      x: [[.04, .065], [.12, .06], [.44, -.17], [.58, -.27]], y: [[.07, .545], [.20, .62], [.46, .625], [.80, .60]], z: [[.07, .155], [.42, .27], [.60, .19], [.78, .23]], open: [[.34, 0], [.46, 1], [.64, 1], [.84, 0]],
      lean: [[.06, .13], [.48, .07]], twist: [[.02, .13], [.10, .12], [.50, -.27], [.56, -.27]], side: [[.06, .016], [.50, -.022]], dip: [[.06, .010], [.28, .002], [.48, .012], [.78, .004]]
    }, v => ({p: [.10, .60, .125], d: [0, 1, 0], e: [0, 0, 1], q: [v.x, v.y, v.z], qd: nrm([.3, .1, 1]), open: v.open, ...body(v)}))},
    forja: {tool: 'martillo', tool2: 'tenazas', T: 1.15, hit: .56, fx: 'chispas', at: pistas({
      k: [[.02, .46], [.26, .97], [.35, 1], [.56, 0, 2], [.65, .15], [.74, .12]], ring: [[.55, 0], [.60, 1], [.68, 0]],
      lean: [[.28, .07], [.60, .19], [.74, .165]], twist: [[.28, -.17], [.57, .05], [.76, .01]], side: [[.27, -.018], [.58, .014]], dip: [[.28, 0], [.60, .016], [.76, .008]]
    }, v => ({p: mix([-.045, .485, .235], [-.13, .75, .12], v.k), d: nrm(mix([.05, -.10, 1], [-.02, 1, .22], v.k)), e: nrm(mix([0, -1, -.10], [0, -.22, 1], v.k)), p2: [.09, .475 - .004 * v.ring, .17], d2: nrm([-.17, -.055, 1]), e2: [1, 0, 0], rock: v.lean - .125, ...body(v)}))},
    aviva: {tool: 'atizador', T: 2.3, hit: .4, fx: 'brasas', at: pistas({
      k: [[.06, -.06], [.38, 1], [.48, .62], [.60, .96], [.70, .60], [.78, .80]], x: [[.10, 0], [.42, -.012], [.54, .018], [.66, -.016], [.78, .014], [.92, 0]],
      lean: [[.04, .09], [.38, .20], [.78, .18]], twist: [[.06, -.05], [.38, .09], [.78, .06]], side: [[.06, -.010], [.40, .014], [.78, .010]], dip: [[.05, .002], [.40, .022], [.78, .018]]
    }, v => ({p: [-.07 + v.x, .55, .20 + .07 * v.k], d: nrm([.10 + 1.6 * v.x, -.06 - .06 * v.k, 1]), e: [0, 1, 0], ...body(v)}))},
    templa: {tool: 'tenazas', T: 4.2, hit: .28, fx: 'vapor', at: pistas({
      k: [[.02, 0], [.10, -.08], [.29, 1.02], [.34, .96], [.70, 1], [.90, 0]], x: [[.34, 0], [.40, .020], [.48, -.020], [.56, .020], [.64, -.016], [.72, 0]], y: [[.32, 0], [.44, .016], [.52, -.004], [.60, .014], [.72, 0], [.76, .012], [.80, 0]],
      lean: [[.02, .10], [.08, .07], [.28, .26], [.68, .25], [.88, .09]], twist: [[.04, -.05], [.30, .08], [.50, .04], [.68, .07]], side: [[.06, -.012], [.30, .016], [.50, .008], [.68, .014], [.90, -.006]], dip: [[.04, 0], [.30, .022], [.68, .018], [.90, 0]]
    }, v => ({p: [-.05 + v.x, .66 - .06 * v.k + v.y, .20 + .04 * v.k], d: nrm(mix([0, .25, 1], [v.x * 3, -1, .42], v.k)), e: [1, 0, 0], ...body(v)}))},
    afila: {tool: 'hoja', T: 2.6, spark: [.12, .86], fx: 'chispas', at: pistas({
      k: [[.02, 0], [.54, 1]], up: [[.10, 0], [.44, 0], [.54, 1], [.64, 0], [.92, 0], [.99, 1]], lean: [[0, .17], [.28, .23], [.54, .18], [.78, .23]], twist: [[.99, -.08], [.50, .08]].reverse(), side: [[.50, .014], [.98, -.014]], dip: [[0, .014], [.28, .024], [.54, .014], [.78, .024]]
    }, v => ({p: [-.15 + .10 * v.k, .565 + .008 * v.up, .20 - .006 * v.up], d: nrm([1, .05 - .05 * v.k, .06]), e: nrm([0, -.7, .7]), l: .34, ...body(v)}))},
    /* Hacha: pies parejos y abiertos. Una mano fija al final del mango; la otra empieza junto a la cabeza del hacha y se desliza hasta juntarse con ella al caer.
     * Sube de frente y por encima de la cabeza, el cuerpo se estira, y al golpear los brazos van largos, el mango queda a nivel y las rodillas se doblan. */
    lena: {tool: 'hacha', T: 2.7, hit: .76, fx: 'astillas', bring: true, at: fases([
      [0, {a: [.02, .84, .24], th: -.02, x: 0, sR: -.17, roll: 0}], [0.083, {a: [.02, .78, .22], th: .10, roll: .30, sR: -.16}], [0.153, {a: [.05, .84, .18], th: .34, roll: 0}], [0.264, {a: [.11, .84, .17], th: .98, x: -.34, sR: .22}], [0.347, {a: [.13, .94, .24], th: 1.12, x: -.32, sR: .25}],
      [0.486, {a: [.06, 1.36, .36], th: 1.58, x: -.12, sR: .12}], [0.597, {a: [.02, 1.68, .08], th: 2.25, x: -.02, sR: -.04}], [0.639, {a: [.02, 1.69, .07], th: 2.28, x: 0, sR: -.08}], [0.764, {a: [.02, .86, .26], th: -.02, x: 0, sR: -.17}, 1.75], [0.833, {a: [.02, .84, .24], th: -.04}], [0.944, {a: [.02, .84, .24], th: -.02, roll: 0}],
      [0, {lean: .46, dip: .12, adv: .0}], [0.111, {lean: .44, dip: .10}], [0.278, {lean: .22, dip: .03, adv: -.01}], [0.458, {lean: .02, dip: .0}], [0.611, {lean: -.15, dip: -.01, adv: .03}], [0.806, {lean: .58, dip: .17, adv: .0}], [0.89, {lean: .50, dip: .14}],
      [0.028, {twist: 0, side: 0}], [0.278, {twist: -.20, side: -.03}], [0.611, {twist: -.04, side: 0}], [0.806, {twist: 0, side: 0}], [0.097, {nada: 0}],
      [0, {fL: [.20, 0, .02, .18, 0], fR: [-.20, 0, .02, -.18, 0]}], [0.458, {fL: [.20, 0, .02, .18, 0], fR: [-.20, 0, .02, -.18, 0]}], [0.597, {fL: [.20, .045, .03, .18, .40], fR: [-.20, .045, .03, -.18, .40]}], [0.639, {fL: [.20, .045, .03, .18, .40], fR: [-.20, .045, .03, -.18, .40]}], [0.736, {fL: [.20, 0, .02, .18, 0], fR: [-.20, 0, .02, -.18, 0]}]
    ].sort((a, b) => a[0] - b[0]), v => { const d = nrm([v.x, sin(v.th), cos(v.th)]), e = rueda(recta([0, -cos(v.th), sin(v.th)], d), d, v.roll); return {s: v.sR, p: met(tra(v.a, d, v.sR + .28)), d, e, l: -.28 - v.sR, ...planta(v)}; })},
    /* Pico: una mano fija al final del mango; la otra sube junto a la cabeza para levantarlo y se desliza al caer. Pasa por encima del hombro, no por detrás de la cabeza.
     * Pega con el mango a nivel, rodillas flojas y espalda derecha; luego se alza el mango para hacer palanca y soltar la piedra. */
    pica: {tool: 'pico', T: 2.7, hit: .66, fx: 'piedra', bring: true, at: fases([
      [0, {a: [.02, .80, .22], th: -.04, x: 0, sR: -.02}], [.09, {a: [.02, .99, .30], th: -.42}], [.13, {a: [.02, .99, .30], th: -.42, sR: .0}], [.19, {a: [.03, .82, .20], th: .10}], [.30, {a: [.10, .86, .16], th: .95, x: -.32, sR: .24}], [.42, {a: [.11, 1.12, .28], th: 1.45, x: -.26, sR: .20}],
      [.53, {a: [.07, 1.40, .28], th: 2.02, x: -.18, sR: .10}], [.56, {a: [.07, 1.41, .27], th: 2.06, x: -.18, sR: .08}], [.66, {a: [.02, .80, .22], th: -.04, x: 0, sR: -.06}, 1.7], [.72, {a: [.02, .80, .22], th: -.02}], [.96, {a: [.02, .80, .22], th: -.04, sR: -.02}],
      [0, {lean: .54, dip: .10, adv: .02}], [.10, {lean: .46, dip: .08, adv: -.02}], [.30, {lean: .26, dip: .04}], [.43, {lean: -.06, dip: 0, adv: .0}], [.53, {lean: -.02}], [.70, {lean: .60, dip: .14, adv: .03}], [.84, {lean: .55, dip: .11}],
      [.02, {twist: 0, side: 0}], [.30, {twist: -.24, side: -.04}], [.54, {twist: -.20, side: -.03}], [.68, {twist: .02, side: .02}], [.90, {twist: 0, side: 0}], [0, {fL: [.16, 0, .18, .15, 0], fR: [-.17, 0, -.14, -.35, 0]}]
    ].sort((a, b) => a[0] - b[0]), v => { const d = nrm([v.x, sin(v.th), cos(v.th)]), e = recta([0, -cos(v.th), sin(v.th)], d); return {s: v.sR, p: met(tra(v.a, d, v.sR + .30)), d, e, l: -.30 - v.sR, ...planta(v)}; })},
    pesca: {tool: 'cana', T: 16, bring: true, at: pistas({
      back: [[0, 0], [.032, 1], [.040, 1.02], [.062, -.14], [.090, 0]], pull: [[.795, 0], [.808, -.10], [.838, 1], [.858, .80], [.880, 1.02], [.905, .84], [.925, .92], [.975, 0]], peck: [[.735, 0], [.745, -1], [.757, .2], [.770, -1], [.782, .1], [.792, 0]],
      lean: [[.004, .05], [.030, -.05], [.060, .14], [.10, .05], [.74, .05], [.805, .10], [.840, -.10], [.920, -.06], [.980, .05]], twist: [[.004, 0], [.032, -.26], [.062, .12], [.11, 0], [.80, .02], [.84, -.14], [.92, -.08], [.985, 0]],
      dip: [[.01, .004], [.035, 0], [.062, .018], [.11, .004], [.78, .004], [.838, .034], [.92, .020], [.98, .004]], side: [[.004, 0], [.030, -.030], [.064, .028], [.11, 0], [.79, .006], [.84, -.028], [.92, -.018], [.985, 0]]
    }, (v, u, t) => {
      // Mientras espera también vive: respira, mueve la punta, cambia el peso de un pie al otro.
      const calm = (1 - max(0, min(1, v.pull + .1))) * (1 - abs(v.back)), tug = v.pull * sin(t * 11) * .035, bob = (sin(t * .9) * .014 + sin(t * 2.3 + 1) * .006) * calm, slow = sin(t * .37) * calm, y = .20 + bob + .85 * v.pull + .9 * v.back + tug + .05 * v.peck;
      return {p: [-.045 + .008 * slow - .03 * max(0, v.back), .545 + .05 * v.pull + .10 * max(0, v.back) + .006 * sin(t * .9 - .5) * calm, .235 - .06 * max(0, v.back) - .02 * v.pull + .008 * sin(t * .53) * calm], d: nrm([.02 + .05 * sin(t * .41) * calm, y, 1 - 1.5 * max(0, v.back) - .35 * v.pull]), e: nrm([0, 1, -y]), l: -.25, lean: v.lean + .015 * sin(t * .9) * calm, twist: v.twist + .07 * slow + tug * .5, dip: v.dip, side: v.side + .018 * slow,
        line: u < .055 || u > .985 ? 0 : u < .10 ? ease(.055, .10, u) : u > .83 ? 1 - ease(.83, .93, u) : 1, bite: u > .74 && u < .83, catch: u > .83};
    })},
    amasa: {tool: 'rodillo', T: 1.5, at: pistas({
      k: [[0, 0], [.47, 1], [.54, 1]], lean: [[.96, .15], [.42, .31]].reverse(), twist: [[.14, .03], [.64, -.03]], dip: [[0, 0], [.44, .016]], side: [[.20, .007], [.70, -.007]]
    }, v => ({p: [0, .578, .165 + .13 * v.k], d: [1, 0, 0], e: [0, 1, 0], l: .165, r: -.165, over: true, rock: v.lean - .23, ...body(v)}))},
    /* Pala de pan: una mano al final del mango y la otra adelante, palma arriba. Entra dando un paso, con la pala a nivel; un jalón corto deja el pan y sale derecha. */
    hornea: {tool: 'pala_pan', T: 5.2, bring: true, at: fases([
      [.02, {z: 0, y: 0}], [.12, {z: -.07}], [.34, {z: .34, y: .0}], [.43, {z: .36, y: -.01}], [.49, {z: .27, y: .0}, 1.4], [.54, {z: .29}], [.62, {z: .28, y: .01}], [.86, {z: 0, y: 0}],
      [.02, {lean: .12, dip: .02, adv: -.02, twist: -.12, side: -.02}], [.12, {lean: .06, dip: .02, adv: -.05, twist: -.16}], [.35, {lean: .34, dip: .08, adv: .14, twist: -.10, side: .02}], [.45, {lean: .38, dip: .09, adv: .16}], [.54, {lean: .28, dip: .06, adv: .08, side: .01}], [.64, {lean: .26, dip: .05, adv: .07}], [.86, {lean: .10, dip: .02, adv: -.03, twist: -.12, side: -.02}],
      [0, {fL: [.13, 0, .12, .1, 0], fR: [-.14, 0, -.16, -.45, 0]}], [.16, {fL: [.13, 0, .12, .1, 0]}], [.23, {fL: [.13, .05, .24, .1, .1]}], [.30, {fL: [.13, 0, .36, .1, 0]}], [.34, {fR: [-.14, 0, -.16, -.45, 0]}], [.43, {fR: [-.14, .04, -.16, -.4, .35]}], [.52, {fR: [-.14, 0, -.16, -.45, 0]}], [.68, {fL: [.13, 0, .36, .1, 0]}], [.75, {fL: [.13, .05, .24, .1, .1]}], [.83, {fL: [.13, 0, .12, .1, 0]}]
    ].sort((a, b) => a[0] - b[0]), (v, u) => ({s: -.36, p: met([-.15, .96 + v.y, .02 + v.z]), d: nrm([.07, -.03, 1]), e: [0, 1, 0], l: .36, bare: u > .48 && u < .86, mira: .7, ...planta(v)}))},
    limpia: {tool: 'trapo', T: 1.5, at(u) { const v = u * TAU, w = v + .45; return {p: [.03 + .075 * sin(v), .585, .235 + .04 * cos(v)], d: [0, 1, 0], e: nrm([.2 + .25 * sin(v), 0, 1]), q: [.12, .575, .17], qd: [1, 0, 0], rest: true, flat: true, rock: .028 * cos(w), lean: .17 + .028 * cos(w), twist: .11 * sin(w), side: .014 * sin(w), dip: .004 + .004 * cos(w)}; }},
    /* Escoba: espalda derecha, la mano de arriba casi al final del palo y la otra a dos palmos. La de arriba apenas se mueve; la de abajo lleva la escoba de la derecha a la izquierda
     * con pasadas cortas, y los pies cambian el peso. Al volver, las cerdas van levantadas. */
    barre: {tool: 'escoba', T: 1.9, hit: .45, fx: 'polvo', bring: true, at: fases([
      [.04, {k: -.02}], [.50, {k: 1}], [.56, {k: 1.03}], [.01, {up: 0}], [.52, {up: 0}], [.76, {up: .07}], [.97, {up: 0}],
      [.02, {lean: .16, dip: .02, adv: 0}], [.34, {lean: .22, dip: .04, adv: .02}], [.74, {lean: .16, dip: .01, adv: 0}], [0, {twist: -.10, turn: -.10, side: -.035}], [.50, {twist: .12, turn: .12, side: .035}], [.56, {twist: .12, turn: .12, side: .035}], [0, {fL: [.15, 0, .14, .20, 0], fR: [-.14, 0, -.08, -.30, 0]}]
    ].sort((a, b) => a[0] - b[0]), v => { const top = [.09 - .04 * v.k, 1.14, .26], tx = -.32 + .58 * v.k, dy = top[1] - .016 - v.up, L = 1.29, d = nrm([tx - top[0], -dy, Math.sqrt(max(.02, L * L - dy * dy - (tx - top[0]) ** 2))]), e = nrm([d[2], 0, -d[0]]); return {s: .086, p: met(tra(top, d, .30)), d, e, l: -.30, codoL: [.8, -1, -.1], mira: .8, ...planta(v)}; })},
    enciende: {tool: 'cirio', T: 4.6, at: pistas({
      k: [[0, 0], [.07, -.06], [.30, 1.01], [.38, .97], [.70, 1], [.93, 0]], x: [[.32, 0], [.40, .006], [.50, -.006], [.60, .005], [.72, 0]],
      lean: [[.04, -.01], [.30, .09], [.70, .08]], twist: [[.04, -.06], [.32, .09], [.70, .07]], side: [[.04, -.012], [.32, .018], [.70, .014]], dip: [[.05, .010], [.32, 0], [.70, 0]]
    }, v => ({p: add3(mix([-.13, .56, .14], [-.05, .66, .23], v.k), v.x), d: nrm(mix([0, 1, .5], [.03 + 2 * v.x, .42, 1], v.k)), e: [0, 0, 1], q: null, ...body(v)}))},
    sirve: {tool: 'jarra', T: 4.4, pour: [.36, .66], fx: 'cerveza', at: pistas({
      k: [[.02, 0], [.09, -.04], [.30, 1], [.72, 1], [.93, 0]], tilt: [[.14, 0], [.37, .94], [.62, 1.03], [.655, 1], [.71, .30], [.74, .40], [.80, 0]],
      lean: [[.04, 0], [.32, .08], [.64, .09], [.90, .01]], twist: [[.05, -.05], [.34, .07], [.64, .07]], side: [[.05, -.010], [.34, .014], [.64, .014]], dip: [[.05, 0], [.36, .012], [.64, .012]]
    }, v => ({p: [-.10 + .06 * v.k, .60 + .07 * v.k, .19 + .05 * v.k], d: nrm([.02, 1 - .5 * v.tilt, .85 * v.tilt]), e: nrm([0, -.85 * v.tilt, 1]), ...body(v)}))},
    levanta: {tool: 'caja', T: 2.0, once: true, at(u) { const k = ALZA.k(u), lean = ALZA.lean(u); return {p: [0, .125 + .465 * k, .245 - .045 * ALZA.near(u)], d: [0, 1, 0], e: [0, 0, 1], hug: .125, lean, dip: ALZA.dip(u), side: ALZA.side(u), hide: u < .12, ...CUCLILLAS}; }},
    deja: {tool: 'caja', T: 2.0, once: true, bring: true, at(u) { const k = BAJA.k(u); return {p: [0, .125 + .465 * k, .245 - .045 * k], d: [0, 1, 0], e: [0, 0, 1], hug: .125, lean: BAJA.lean(u), dip: BAJA.dip(u), side: BAJA.side(u), hide: u > .80, ...CUCLILLAS}; }},
/* La soga corre lo mismo que la mano que aprieta: me.pull (fh-mundo-pozo) dice en qué jalón va. Al final se acerca la cubeta al brocal y se vacía. */
    saca: {T: 1.5, at(u, t, id, me) { const q = me?.pull, a = cos(q ? q.phi * PI : u * TAU), load = q?.stage === 'sube' ? 1 : 0, d = nrm([0, .82, .46]), y = s => .675 + .115 * s * a, z = s => .225 + .05 * s * a;
      if (q && ['arrima', 'vierte'].includes(q.stage)) { const k = q.stage === 'vierte' ? 1 : ease(.1, .7, q.k), w = q.stage === 'vierte' ? ease(.05, .35, q.k) * (1 - ease(.78, 1, q.k)) : 0; return {p: mix([-.018, y(1), z(1)], [-.105, .56 + .03 * w, .285], k), d: nrm([0, 1, .5 * w]), e: [0, 0, 1], q: mix([.018, y(-1), z(-1)], [.105, .56 + .09 * w, .285], k), qd: nrm([0, 1, .5 * w]), lean: .10 + .08 * w}; }
      return {p: [-.018, y(1), z(1)], d, e: [0, 0, 1], q: [.018, y(-1), z(-1)], qd: d, lean: .12 - .07 * a * a - .10 * load, twist: .11 * a, side: .012 * a, dip: .012 * (1 + a) + .03 * load}; }},
    // En la fuente no hay soga: se mete la cubeta por encima del brocal y sale llena.
    hunde: {tool: 'cubeta', T: 3.6, at: pistas({
      k: [[0, 0], [.07, -.07], [.30, 1], [.76, 1], [.97, 0]], d: [[.28, 0], [.45, 1], [.50, .94], [.56, 1.02], [.74, -.06], [.80, 0]], z: [[.44, 0], [.50, .02], [.56, 0]],
      lean: [[.02, .01], [.28, .15], [.46, .37], [.56, .36], [.74, .11], [.96, .02]], twist: [[.05, -.08], [.32, .08], [.50, .12], [.72, -.04]], dip: [[.02, 0], [.30, .006], [.48, .034], [.58, .036], [.76, .006]], side: [[.05, -.010], [.34, .016], [.50, .018], [.66, .034], [.92, .018]]
    }, (v, u) => ({palo: 'x', p: [-.17 + .13 * v.k, .50 + .21 * v.k - .15 * v.d, .06 + .35 * v.k + v.z], q: [.17 - .13 * v.k, .50 + .21 * v.k - .15 * v.d, .07 + .34 * v.k + v.z], qd: [1, 0, 0], d: nrm([0, 1, 4 * v.z]), e: nrm([0, -4 * v.z, 1]), empty: u < .46, full: u >= .46, ...body(v), ...FIRME}))},
    toma: {tool: 'cuenco', T: 3.6, at: pistas({
      k: [[.08, 0], [.14, -.04], [.35, 1], [.66, 1], [.90, 0]], t: [[.30, 0], [.44, .72], [.49, .68], [.58, 1.02], [.70, 0]],
      lean: [[.10, .02], [.32, .03], [.56, -.06], [.72, .03], [.90, .05]], twist: [[.10, -.03], [.40, .04], [.66, .03]], side: [[.12, -.010], [.50, .008]], dip: [[.10, .006], [.56, 0], [.80, .008]]
    }, v => ({p: [-.11 + .085 * v.k, .56 + .285 * v.k, .19 - .045 * v.k], d: nrm([0, 1, -.75 * v.t]), e: nrm([0, .75 * v.t, 1]), nod: -.16 * v.t, ...body(v)}))},
    vacia: {tool: 'cubeta', T: 3.4, pour: [.36, .74], once: true, fx: 'agua', bring: true, at: pistas({
      k: [[0, 0], [.10, -.07], [.34, 1], [.74, 1], [.96, 0], [.999, 0]], tilt: [[0, 0], [.14, 0], [.38, .98], [.60, 1.05], [.66, .94], [.71, 1.08], [.76, 1], [.90, 0], [.999, 0]],
      lean: [[0, 0], [.08, -.02], [.36, .16], [.72, .19], [.94, 0], [.999, 0]], twist: [[0, 0], [.10, -.10], [.36, .10], [.74, .10], [.95, 0], [.999, 0]], side: [[0, 0], [.10, .026], [.38, .010], [.74, .008], [.95, 0], [.999, 0]], dip: [[0, 0], [.10, .012], [.36, .006], [.74, .016], [.95, 0], [.999, 0]]
    }, (v, u) => { const a = 1.38 * v.tilt, d = [0, cos(a), sin(a)], e = [0, -sin(a), cos(a)], p = [-.17 + .13 * v.k, .50 + .14 * v.k + .02 * v.tilt, .06 + .24 * v.k + .11 * v.tilt]; return {palo: 'x', p, d, e, q: mix([.17, .50, .06], tra(tra([p[0] + .05, p[1], p[2]], d, -.30), e, -.05), ease(0, 1, v.k)), qd: nrm([1, .2, 0]), empty: u > .70, ...body(v), ...FIRME}; })}
  };
  const TAU = PI * 2;
  const TIRA = {k: via([[0, 0], [.26, .97], [.33, 1], [.50, 0, 2], [.60, .09], [.78, .03], [1, 0]], 1), out: via([[0, 0], [.27, 0], [.50, 1, 1.4], [.60, 1.05], [1, 0]], 1), side: via([[0, 0], [.28, -.030], [.52, .034], [.64, .030], [1, 0]], 1), dip: via([[0, 0], [.26, .010], [.54, .034], [.70, .026], [1, 0]], 1)};
  // Golpear con lo que se trae: de arriba abajo o de punta, según la herramienta.
  const STAB = new Set(['horca', 'atizador', 'cana', 'pala', 'escoba', 'pala_pan', 'hoja']), BASH = {T: .78, hit: .50, at(u, t, id) { const T = TOOLS[id], k = TIRA.k(u), out = TIRA.out(u), side = TIRA.side(u), dip = TIRA.dip(u); if (STAB.has(id)) return {s: id === 'pala' ? -.10 : T.two && id !== 'cana' ? -.30 : 0, p: [-.09, .60, .10 - .07 * k + .15 * out], d: nrm([.04, .06 - .05 * out, 1]), e: [0, 1, 0], l: T.two ? .32 : undefined, lean: .04 + .22 * out - .06 * k, twist: -.18 * k + .22 * out, side, dip}; if (T.carry === 'cuelga') return {p: mix([-.10, .62, .30], [-.20, .72, .02], k), d: nrm(mix([0, .1, -1], [0, .9, .4], k)), e: nrm(mix([0, 1, .1], [0, -.4, .9], k)), lean: .16 * out, twist: -.3 * k + .3 * out, side, dip}; if (T.carry === 'brazos') return {p: [0, .62 + .16 * k, .20 + .14 * out], d: [0, 1, 0], e: [0, 0, 1], hug: .125, lean: .18 * out - .12 * k, side, dip}; return {p: mix([-.04, .60, .26], [-.13, .82, .04], k), d: nrm(mix([.02, .02, 1], [-.02, .80, -.60], k)), e: nrm(mix([0, -1, .02], [0, .60, .80], k)), l: T.two ? (T.tip[1] > .7 ? -.26 : -.14) : undefined, lean: .24 * (1 - k) * ease(.3, .5, u) * (1 - ease(.6, 1, u)) - .10 * k, twist: -.16 * k, side, dip}; }};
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
