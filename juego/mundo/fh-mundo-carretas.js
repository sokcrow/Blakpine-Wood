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
  function carga({carga = true, pasajeros = false} = {}) {
    const p = [], PISO = 1.0, W = .74, Z0 = -1.65, Z1 = 1.15;
    // Bastidor: dos largueros, travesaños y los ejes con sus muñones.
    for (const x of [-.5, .5]) p.push(tabla(.11, .14, 3.25, [x, PISO - .2, -.12], VIGA));
    for (const z of [Z0 + .08, -.25, Z1 - .08, 1.62]) p.push(tabla(1.14, .09, .11, [0, PISO - .15, z], VIGA));
    const TRAS = {z: -1.02, r: .76}, DEL = {z: 1.08, r: .58}, X = 1.0;
    for (const e of [TRAS, DEL]) { p.push(viga([-X, e.r, e.z], [X, e.r, e.z], .055)); for (const x of [-.5, .5]) p.push(tabla(.14, PISO - .18 - e.r, .2, [x, e.r, e.z], VIGA), viga([x, e.r, e.z], [x, PISO - .14, e.z + (e.z < 0 ? .45 : -.45)], .035)); }
    // Piso de cinco tablones.
    for (let i = 0; i < 5; i++) p.push(tabla(.29, .06, Z1 - Z0, [(i - 2) * .298, PISO - .06, (Z0 + Z1) / 2], i % 2 ? ROBLE : '#9a7048'));
    // Costados: tres tablas con rendija, cinco teleros por lado y su baranda.
    for (const m of [-1, 1]) {
      for (let i = 0; i < 3; i++) p.push(tabla(.05, .13, Z1 - Z0, [m * (W + .02 + i * .025), PISO + .02 + i * .165, (Z0 + Z1) / 2], i % 2 ? '#93673f' : ROBLE));
      for (let i = 0; i < 5; i++) { const z = Z0 + .1 + i * (Z1 - Z0 - .2) / 4; p.push(viga([m * (W + .04), PISO - .1, z], [m * (W + .14), PISO + .6, z], .036), hierro(.03, .05, .09, [m * (W + .075), PISO + .06, z])); }
      p.push(viga([m * (W + .14), PISO + .58, Z0], [m * (W + .14), PISO + .58, Z1], .04));
    }
    // Portón trasero con bisagras y cadenas; cabecera.
    for (let i = 0; i < 3; i++) p.push(tabla(1.5, .13, .05, [0, PISO + .02 + i * .165, Z0 - .02]), tabla(1.5, .13, .05, [0, PISO + .02 + i * .165, Z1 + .02]));
    for (const x of [-.5, .5]) p.push(hierro(.07, .5, .03, [x, PISO - .04, Z0 - .055]), viga([x * 1.5, PISO + .42, Z0 - .04], [x * 1.62, PISO + .6, Z0 + .22], .012, HIERRO));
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

  const TIPOS = {carga};
  const modelo = (tipo, o) => TIPOS[tipo](o);
  // Cuánto gira una rueda al avanzar d metros.
  const giro = (rueda_, d) => d / rueda_.radio;
  return {modelo, giro, TIPOS: Object.keys(TIPOS)};
});
