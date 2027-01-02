/* Lumen · las carretas del camino, hechas para usarse: cuerpo, ruedas aparte (giran sobre su eje), pescante
 * para quien maneja, bancas de pasajeros, sitio para la carga y varas para el caballo. Metros; +z es el frente.
 * modelo(tipo, {carga, pasajeros}) → {cuerpo, ruedas: [{pivot, radio, piezas}], puestos, caballo}. Por ahora solo 'carga'. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-mundo-forma.js') : root.FHMundoForma, node ? require('./fh-mundo-cosas.js') : root.FHMundoCosas));
  if (node) module.exports = api;
  root.FHMundoCarretas = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (F, C) {
  'use strict';
  const {sin, cos, PI} = Math, {slab, stick, skin, put, lathe, barrel, crate, sack} = C;
  const ROBLE = '#a87c50', VIGA = '#6e4d31', HIERRO = '#45454b', CUERO = '#5a3a24';
  const tabla = (w, h, d, at, tint = ROBLE) => slab(w, h, d, 'caja', {at, tint});
  const viga = (a, b, r = .05, tint = VIGA) => stick(a, b, r, 'mango', {tint});
  const hierro = (w, h, d, at) => slab(w, h, d, 'fierro', {at, tint: HIERRO});
  const cara = (caras, celda, tint) => skin(F.solid(caras, {ghost: true, tint}), celda);

  /* Una rueda de carro: llanta de madera en doce pinas, aro de hierro, doce rayos y cubo con sus zunchos. Eje en x. */
  function rueda(r) {
    const out = [], en = (k, rad, x) => { const a = k * PI / 6; return [x, sin(a) * rad, cos(a) * rad]; };
    const anillo = (r1, r0, w, celda, tint) => { for (let k = 0; k < 12; k++) { const A = en(k, r1, -w), B = en(k + 1, r1, -w), Cc = en(k + 1, r1, w), D = en(k, r1, w), E = en(k, r0, -w), G = en(k + 1, r0, -w), H = en(k + 1, r0, w), I = en(k, r0, w); out.push(cara([[A, B, G, E], [D, I, H, Cc], [A, D, Cc, B], [E, G, H, I]], celda, tint)); } };
    anillo(r, r - .035, .055, 'fierro', HIERRO); anillo(r - .035, r - .13, .045, 'mango', ROBLE);
    for (let k = 0; k < 12; k++) out.push(viga(en(k, .11, 0), en(k, r - .12, 0), .028));
    const cubo = lathe([[0, 0, 'fierro'], [.085, .001, 'fierro'], [.085, .04, 'mango'], [.125, .09, 'mango'], [.125, .19, 'mango'], [.085, .24, 'fierro'], [.085, .279, 'fierro'], [0, .28]], {n: 10, turns: 1, tint: VIGA});
    out.push(...put([cubo], {roll: PI / 2, x: .14}));
    return out;
  }

  /* El carro de carga: caja de tablas con teleros, portón trasero, pescante con respaldo y estribo, y varas. */
  function carga({carga = true, pasajeros = false, caja = true} = {}) {
    const p = [], PISO = 1.0, W = .74, Z0 = -1.65, Z1 = 1.15;
    // Bastidor: dos largueros, travesaños y los ejes con sus muñones.
    for (const x of [-.5, .5]) p.push(tabla(.11, .14, 3.25, [x, PISO - .2, -.12], VIGA));
    for (const z of [Z0 + .08, -.25, Z1 - .08, 1.62]) p.push(tabla(1.14, .09, .11, [0, PISO - .15, z], VIGA));
    const TRAS = {z: -1.02, r: .76}, DEL = {z: 1.08, r: .58}, X = 1.0;
    for (const e of [TRAS, DEL]) { p.push(viga([-X, e.r, e.z], [X, e.r, e.z], .055)); for (const x of [-.5, .5]) p.push(tabla(.14, PISO - .18 - e.r, .2, [x, e.r, e.z], VIGA), viga([x, e.r, e.z], [x, PISO - .14, e.z + (e.z < 0 ? .45 : -.45)], .035)); }
    // Piso de cinco tablones.
    for (let i = 0; i < 5; i++) p.push(tabla(.29, .06, Z1 - Z0, [(i - 2) * .298, PISO - .06, (Z0 + Z1) / 2], i % 2 ? ROBLE : '#9a7048'));
    // Costados: tres tablas con rendija, cinco teleros por lado y su baranda.
    for (const m of caja ? [-1, 1] : []) {
      for (let i = 0; i < 3; i++) p.push(tabla(.05, .13, Z1 - Z0, [m * (W + .02 + i * .025), PISO + .02 + i * .165, (Z0 + Z1) / 2], i % 2 ? '#93673f' : ROBLE));
      for (let i = 0; i < 5; i++) { const z = Z0 + .1 + i * (Z1 - Z0 - .2) / 4; p.push(viga([m * (W + .04), PISO - .1, z], [m * (W + .14), PISO + .6, z], .036), hierro(.03, .05, .09, [m * (W + .075), PISO + .06, z])); }
      p.push(viga([m * (W + .14), PISO + .58, Z0], [m * (W + .14), PISO + .58, Z1], .04));
    }
    // Portón trasero con bisagras y cadenas; cabecera.
    for (let i = 0; caja && i < 3; i++) p.push(tabla(1.5, .13, .05, [0, PISO + .02 + i * .165, Z0 - .02]), tabla(1.5, .13, .05, [0, PISO + .02 + i * .165, Z1 + .02]));
    for (const x of caja ? [-.5, .5] : []) p.push(hierro(.07, .5, .03, [x, PISO - .04, Z0 - .055]), viga([x * 1.5, PISO + .42, Z0 - .04], [x * 1.62, PISO + .6, Z0 + .22], .012, HIERRO));
    // Pescante: piso adelantado, banca con cojín y respaldo, descansabrazos, tabla de pies inclinada y estribo.
    p.push(tabla(1.5, .06, .72, [0, PISO - .06, 1.52]));
    p.push(tabla(1.32, .07, .4, [0, PISO + .39, 1.35]), slab(1.22, .05, .34, 'cuero', {at: [0, PISO + .46, 1.35], tint: CUERO}));
    for (const x of [-.6, .6]) p.push(tabla(.07, .4, .34, [x, PISO, 1.35], VIGA), viga([x, PISO + .44, 1.17], [x, PISO + .92, 1.1], .03), viga([x * 1.1, PISO + .4, 1.5], [x * 1.1, PISO + .68, 1.5], .025), viga([x * 1.1, PISO + .68, 1.52], [x * 1.1, PISO + .72, 1.14], .03));
    for (const y of [.68, .84]) p.push(tabla(1.32, .11, .045, [0, PISO + y, 1.12]));
    p.push(cara([[[-.72, PISO, 1.86], [.72, PISO, 1.86], [.72, PISO + .3, 2.04], [-.72, PISO + .3, 2.04]], [[-.72, PISO, 1.86], [-.72, PISO + .3, 2.04], [.72, PISO + .3, 2.04], [.72, PISO, 1.86]]], 'caja', VIGA));
    p.push(tabla(.34, .05, .24, [-.95, .66, 1.62], VIGA), viga([-.95, .68, 1.62], [-.74, PISO - .04, 1.55], .02, HIERRO));
    // Varas a los lados del caballo, balancín y tirantes.
    for (const x of [-.42, .42]) p.push(viga([x, PISO - .16, 1.75], [x, 1.08, 3.2], .05), viga([x, 1.08, 3.2], [x * .92, 1.16, 4.0], .045), viga([x * .8, PISO - .12, 1.95], [x * .95, 1.12, 3.75], .018, CUERO));
    p.push(viga([-.55, PISO - .12, 1.92], [.55, PISO - .12, 1.92], .04));
    // Bancas para pasajeros o tropa, a lo largo, de espaldas a los costados.
    if (pasajeros) for (const m of [-1, 1]) { p.push(tabla(.36, .06, 2.3, [m * .54, PISO + .39, -.3])); for (const z of [-1.35, -.3, .75]) p.push(tabla(.3, .39, .06, [m * .54, PISO, z], VIGA)); }
    if (carga) {
      const y = PISO, adelante = pasajeros ? 0 : 1;
      if (adelante) p.push(...put(barrel(.25, .66, 'cerrado', '#c9a982'), {x: -.42, y, z: .72}), ...put(barrel(.25, .66, 'cerrado', '#b9956c'), {x: .1, y, z: .74}), ...put(crate(.52, .46, 'caja'), {x: .4, y, z: .12}), ...put(crate(.44, .38, 'hierro'), {x: -.4, y, z: .08}), ...put(sack('#e2cfa6'), {x: -.32, y, z: -.58, size: .85}), ...put(sack('#d3bd92'), {x: .34, y, z: -.66, size: .8, yaw: .7}), ...put(crate(.5, .34, 'caja'), {x: 0, y, z: -1.22}));
      else p.push(...put(sack('#e2cfa6'), {x: 0, y, z: -1.3, size: .7}), ...put(crate(.4, .3, 'caja'), {x: 0, y, z: .8}));
    }
    const ruedas = [TRAS, DEL].flatMap(e => [-1, 1].map(m => ({pivot: [m * .93, e.r, e.z], radio: e.r, piezas: rueda(e.r)})));
    // Asientos: at es la cadera en (x, z); y el piso bajo los pies; h la altura del asiento.
    const puesto = (x, z, yaw) => ({x, z, y: PISO, h: .5, yaw});
    // En el pescante caben dos: quien maneja y quien va junto, que puede recibir las riendas.
    const puestos = {conductor: puesto(.3, 1.36, 0), pasajeros: [puesto(-.3, 1.36, 0), ...(pasajeros ? [-1, 1].flatMap(m => [-.85, -.15, .55].map(z => puesto(m * .52, z, -m * PI / 2))) : [])]};
    return {cuerpo: p, ruedas, puestos, caballo: {z: 3.35}};
  }

  // Una lámina de cuatro puntas con grosor, para que se vea por los dos lados.
  const lamina = (a, b, c, d, celda, tint, g = .03) => {
    const u = b.map((v, i) => v - a[i]), v = d.map((w, i) => w - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    const [A, B, Cc, D] = [a, b, c, d].map(q => q.map((w, i) => w + n[i] / l * g / 2)), [E, G, H, I] = [a, b, c, d].map(q => q.map((w, i) => w - n[i] / l * g / 2));
    return cara([[A, B, Cc, D], [E, I, H, G], [A, E, G, B], [B, G, H, Cc], [Cc, H, I, D], [D, I, E, A]], celda, tint);
  };
  const lienzo = (a, b, c, d, tint) => lamina(a, b, c, d, 'tela', tint);
  const PISO = 1.0, Z0 = -1.65, Z1 = 1.15;

  /* La de caravana: la de carga con toldo de lona sobre arcos, barril de agua y farol. */
  function caravana() {
    const m = carga({pasajeros: false}), p = m.cuerpo, N = 8, arco = (k, z) => { const a = PI * k / N; return [cos(a) * .9, PISO + .62 + sin(a) * .92, z]; };
    for (const z of [Z0 + .05, -.95, -.25, .45, Z1 - .08]) { for (let k = 0; k < N; k++) p.push(viga(arco(k, z), arco(k + 1, z), .028)); for (const x of [-.9, .9]) p.push(viga([x * .93, PISO + .4, z], [x, PISO + .62, z], .028)); }
    for (let k = 0; k < N; k++) p.push(lienzo(arco(k, Z0 + .1), arco(k + 1, Z0 + .1), arco(k + 1, Z1 - .12), arco(k, Z1 - .12), k % 2 ? '#d8c9a4' : '#e6d9b8'));
    p.push(...put(barrel(.24, .6, 'cerrado', '#b9956c'), {x: 0, y: PISO - .05, z: Z0 - .34}), tabla(.62, .05, .5, [0, PISO - .11, Z0 - .34], VIGA));
    p.push(viga([.76, PISO + .6, 1.14], [.92, PISO + 1.25, 1.3], .018, HIERRO), hierro(.14, .2, .14, [.92, PISO + 1.02, 1.3]));
    return m;
  }

  /* La de nobles: carroza cerrada, con ventanas, cortinas, techo combado y filos dorados. Cuatro viajan dentro. */
  function nobles() {
    const m = carga({carga: false, caja: false}), p = m.cuerpo, LACA = '#7c2430', ORO = '#d2a844', W = .82, A = Z0 + .05, B = .92;
    const panel = (w, h, d, at, tint = LACA) => slab(w, h, d, 'caja', {at, tint}), oro = (w, h, d, at) => slab(w, h, d, 'fierro', {at, tint: ORO});
    for (const x of [-W, W]) {
      p.push(panel(.07, .62, B - A, [x, PISO, (A + B) / 2]), panel(.07, .22, B - A, [x, PISO + 1.3, (A + B) / 2]));
      for (const z of [A + .06, -.75, .02, B - .06]) p.push(panel(.09, .7, .12, [x, PISO + .61, z]));
      for (const y of [.02, .6, 1.29, 1.5]) p.push(oro(.085, .035, B - A, [x, PISO + y, (A + B) / 2]));
      for (const z of [A + .17, B - .17]) p.push(lienzo([x, PISO + 1.3, z - .1], [x, PISO + 1.3, z + .1], [x, PISO + .72, z + .02], [x, PISO + .72, z - .02], '#c9b27a'));
      p.push(oro(.04, .05, .13, [x * 1.07, PISO + .5, -.22]), tabla(.22, .05, .5, [x * 1.17, PISO - .34, -.37], VIGA), viga([x * 1.17, PISO - .32, -.37], [x * .8, PISO - .1, -.37], .02, HIERRO));
    }
    for (const z of [A, B]) p.push(panel(2 * W, .62, .07, [0, PISO, z]), panel(2 * W, .22, .07, [0, PISO + 1.3, z]), ...[-W + .06, 0, W - .06].map(x => panel(.12, .7, .08, [x, PISO + .61, z])));
    // Techo combado en cinco fajas, con su copete.
    const techo = [-W - .1, -.55, -.2, .2, .55, W + .1], alto = [1.52, 1.67, 1.73, 1.73, 1.67, 1.52];
    for (let i = 0; i < 5; i++) { const q = (j, z) => [techo[j], PISO + alto[j], z]; p.push(lamina(q(i, A - .08), q(i, B + .08), q(i + 1, B + .08), q(i + 1, A - .08), 'caja', '#4d1a22', .05)); }
    for (const x of [-W - .1, W + .1]) p.push(oro(.05, .05, B - A + .18, [x, PISO + 1.49, (A + B) / 2]));
    p.push(oro(.16, .16, .16, [0, PISO + 1.72, (A + B) / 2]));
    const dentro = (x, z, yaw) => ({x, z, y: PISO, h: .5, yaw});
    for (const [z, d] of [[A + .24, 0], [B - .24, PI]]) p.push(panel(1.52, .09, .36, [0, PISO + .39, z], '#5a3a24'), lienzo([-.74, PISO + .49, z - .17], [.74, PISO + .49, z - .17], [.74, PISO + .49, z + .17], [-.74, PISO + .49, z + .17], '#b8863f'));
    m.puestos.pasajeros.push(...[-.38, .38].flatMap(x => [dentro(x, A + .3, 0), dentro(x, B - .3, PI)]));
    return m;
  }

  /* La militar: bordas altas zunchadas de hierro, escudos por fuera, bancas para seis, lanzas y estandarte. */
  function militar() {
    const m = carga({carga: false, pasajeros: true}), p = m.cuerpo;
    for (const x of [-.9, .9]) {
      p.push(tabla(.06, .3, Z1 - Z0, [x, PISO + .5, (Z0 + Z1) / 2], '#7d5a38'), hierro(.085, .05, Z1 - Z0 + .04, [x, PISO + .8, (Z0 + Z1) / 2]));
      for (const z of [Z0 + .1, -.95, -.25, .45, Z1 - .1]) p.push(hierro(.085, .84, .07, [x, PISO - .02, z]));
      for (const z of [-1.28, -.6, .1, .8]) p.push(...put([lathe([[0, 0, 'fierro'], [.29, .001, 'fierro'], [.29, .05, 'caja'], [.09, .08, 'caja'], [.08, .13, 'fierro'], [0, .14]], {n: 10, turns: 1, tint: '#8a3a34'})], {roll: PI / 2, x: x * 1.09 + (x < 0 ? 0 : .02), y: PISO + .42, z, yaw: x < 0 ? 0 : PI}));
    }
    for (const x of [-.12, 0, .12]) p.push(viga([x, PISO + .06, Z0 + .15], [x, PISO + .14, .85], .022, VIGA), hierro(.05, .05, .22, [x, PISO + .12, .95]));
    p.push(viga([.82, PISO, Z0 + .08], [.82, PISO + 2.3, Z0 + .08], .035), lienzo([.82, PISO + 2.26, Z0 + .08], [.82, PISO + 2.26, Z0 - .62], [.82, PISO + 1.72, Z0 - .5], [.82, PISO + 1.72, Z0 + .08], '#9c3b33'), hierro(.07, .16, .07, [.82, PISO + 2.28, Z0 + .08]));
    return m;
  }

  const TIPOS = {carga, caravana, nobles, militar};
  const modelo = (tipo, o) => TIPOS[tipo](o);
  // Cuánto gira una rueda al avanzar d metros.
  const giro = (rueda_, d) => d / rueda_.radio;
  return {modelo, giro, TIPOS: Object.keys(TIPOS)};
});
