/* Lumen · «Campo de pruebas»: un lugar con una zona para cada cosa que el cuerpo sabe hacer.
 * Son datos: cosas con posición, giro y tamaño libres. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoCampo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const block = (x, z, w, h, d, yaw = 0, more = {}) => ({kind: 'block', x, z, w, h, d, yaw, ...more});
  const jumps = []; { let z = 0; for (const gap of [1.5, 2.5, 3.5, 4.5]) { jumps.push(block(24, 6 + z, 2.6, 1.1, 1.8, 0, {y: 0, mat: 'tabla', tint: '#a9784c'})); z += 1.8 + gap; } jumps.push(block(24, 6 + z, 2.6, 1.1, 1.8, 0, {y: 0, mat: 'tabla', tint: '#a9784c'})); }
  const walls = [.5, .9, 1.4, 1.9, 2.5, 3.1].map((h, i) => block(-11 - i * 2.7, 4 + i * .5, 2.4, h, 2.2, .06 * i, {y: 0, tint: ['#a49c90', '#9a9286'][i % 2]}));
  return {
    name: 'Campo de pruebas', spawn: [0, -6], yaw: 0,
    land: {size: 96, seed: 5, wave: .8, marks: [
      {kind: 'colina', x: -4, z: 31, rx: 17, rz: 12, h: 4.6}, {kind: 'colina', x: 31, z: -26, r: 13, h: 3.6, steep: 1.5}, {kind: 'colina', x: -36, z: -28, r: 12, h: 3},
      {kind: 'camino', w: 2.6, points: [[0, -20], [0, 2], [-3, 12], [-4, 30]]}, {kind: 'camino', w: 2.2, points: [[0, -4], [10, -5], [22, -3], [24, 4]]}, {kind: 'camino', w: 2.2, points: [[0, -2], [-10, 0], [-26, 2]]}, {kind: 'camino', w: 2, points: [[0, -14], [-14, -17], [-24, -19]]},
      {kind: 'llano', x: -18, z: 5, w: 22, d: 8, y: 0}, {kind: 'llano', x: 24, z: 16, w: 6, d: 26, y: 0}, {kind: 'llano', x: 12.5, z: -15, w: 12, d: 10, y: 0}, {kind: 'llano', x: -15.5, z: -19, w: 13, d: 9, y: 0}, {kind: 'llano', x: 10, z: 8, w: 9, d: 9, y: 0}, {kind: 'llano', x: 17.6, z: 8.8, w: 6, d: 7, y: 0}, {kind: 'llano', x: 0, z: -6, w: 7, d: 7, y: 0, path: .4},
      {kind: 'zanja', w: 3.2, h: 2.1, points: [[-14, 16], [-26, 15], [-34, 18]]}
    ]},
    things: [
      // 1 · alturas: de lo que se pasa andando a lo que hay que alcanzar de un salto
      ...walls, {kind: 'pozo', x: -5.6, z: -9.5, yaw: .2, why: 'Aquí no hay río cerca: el agua del subsuelo está honda.'}, {kind: 'ladder', x: -24.85, z: 5.37, y: 0, h: 3.1, yaw: .3},
      // 2 · bardas y cercas
      {kind: 'lowwall', points: [[3.5, 3], [6.5, 4], [9, 3.4]], h: .85}, {kind: 'fence', points: [[-4, 6], [-6.5, 8.5], [-6, 12]]},
      // 3 · casa de dos pisos: puerta, ventanas, hiedra, escalera de mano, techo por el que se camina
      {kind: 'casa', x: 12.5, z: -15, yaw: .18, w: 7.6, d: 6.2, floors: 2, seed: 3, doors: [{side: 2, at: .3}], windows: [{side: 2, at: .72}, {side: 1, at: .5}, {side: 3, at: .5}, {side: 2, at: .3, floor: 1}, {side: 2, at: .75, floor: 1}, {side: 0, at: .5, floor: 1}], ivy: [{side: 3, at: .72, w: 1.8}], ladder: {side: 1, at: .82}, tone: '#dccaa2', roof: '#94593a'},
      {kind: 'casa', x: -15.5, z: -19, yaw: -.3, w: 8.4, d: 5.6, floors: 1, seed: 8, doors: [{side: 2, at: .5, opens: 'dentro'}, {side: 0, at: .2, lock: 15, opens: 'fuera'}], windows: [{side: 2, at: .18}, {side: 2, at: .82}, {side: 1, at: .5}, {side: 0, at: .65}], ladder: {side: 3, at: .5}, tone: '#cdb89a', roof: '#6f6a52'},
      {kind: 'crate', x: -9.9, z: -17.4, s: .8, yaw: .4}, {kind: 'crate', x: -9.6, z: -18.4, s: 1, yaw: .1}, {kind: 'barrel', x: 8.0, z: -10.4}, {kind: 'barrel', x: 8.9, z: -10.7}, {kind: 'crate', x: 17.6, z: -10.6, s: 1.1, yaw: .5},
      // 4 · túnel bajo: aquí se agacha solo
      block(8.1, 8, .5, 1.6, 6, 0, {y: 0}), block(10.4, 8, .5, 1.6, 6, 0, {y: 0}), {kind: 'block', x: 9.25, y: 1.18, z: 8, w: 1.9, h: .42, d: 6, yaw: 0, tint: '#8f877c'}, block(13, 8, .5, 2.2, 6, 0, {y: 0}), {kind: 'steps', x: 9.25, z: 12.2, y: 0, w: 2.6, n: 9, rise: .2, run: .33}, block(9.25, 16.1, 2.6, 1.8, 2, 0, {y: 0}), {kind: 'ramp', x: 9.25, z: 19.1, y: 0, w: 2.2, h: 1.8, d: 4, yaw: Math.PI},
      // pasos angostos y un hueco a ras del suelo: quién cabe depende del cuerpo y de lo que lleve a la espalda
      ...[[14.9, 16], [16.46, 17.5], [17.82, 18.7], [19.6, 20.5]].map(([a, b]) => block((a + b) / 2, 9, b - a, 3, 1.4, 0, {y: 0})), {kind: 'block', x: 19.15, y: .52, z: 9, w: .9, h: 2.48, d: 1.4, yaw: 0, tint: '#8f877c'},
      // esquina alta para asomarse al paso del guardia
      block(-22.6, -17.2, 2.4, 2.6, .5, .2, {y: -.2}),
      // 5 · peña con salientes y un muro casi liso
      {kind: 'crag', x: 31, z: -27, y: 2.6, w: 10, d: 5.5, h: 6.4, seed: 4, yaw: .5}, {kind: 'crag', x: 24.5, z: -32, y: 1.8, w: 5, d: 4, h: 4, seed: 9, yaw: -.4},
      block(38.5, 8, 7, 4.4, 1.2, 1.3, {grip: 'liso', tint: '#b9b2a6'}), block(38, 17, 7, 3.8, 1.2, 1.5, {grip: 'muro'}),
      // 6 · saltos cada vez más largos, y una viga sobre la zanja
      ...jumps, {kind: 'steps', x: 24, z: 3.4, y: 0, w: 2, n: 5, rise: .22, run: .3},
      {kind: 'beam', a: [-22, 11.6], b: [-21.4, 19.6], w: .22, h: .24},
      {kind: 'steps', x: -18, z: 15.3, y: -2.1, w: 1.8, n: 8, rise: .36, run: .32}, {kind: 'crate', x: -18.2, z: 1.6, s: .75, yaw: .2}, {kind: 'crate', x: -16.2, z: 15.6, s: .8, yaw: .3},
      // faroles junto a los caminos
      {kind: 'farol', x: 2.3, z: -3.4, yaw: -1.5}, {kind: 'farol', x: -8, z: 1.6, yaw: 3.1}, {kind: 'farol', x: 12.6, z: -3.2, yaw: 3.1}, {kind: 'farol', x: -2.2, z: 10.4, yaw: 1.9},
      // blancos de práctica y un muro que para los conjuros
      {kind: 'dummy', x: 22.6, z: -9.6, yaw: 2.4}, {kind: 'dummy', x: 24.4, z: -13.2, yaw: 2.2}, {kind: 'block', x: 27, z: -10.2, y: -.3, w: 3.6, h: 2.6, d: .45, yaw: 2.3, tint: '#a49c90'},
      // 7 · piedras sueltas en la loma y árboles; el roble se trepa
      {kind: 'rocks', x: -5, z: 24, r: 4.5, n: 13, seed: 2, big: .75}, {kind: 'rocks', x: 33, z: -20, r: 4, n: 7, seed: 5, big: .7}, {kind: 'rocks', x: -29, z: -8, r: 3, n: 5, seed: 7, big: 1},
      {kind: 'tree', x: 4.5, z: 13, h: 7.5, r: .34, seed: 1, limb: true}, ...[[-9, 17], [-15, 27], [8, 27], [17, 25], [-31, 6], [-37, -4], [19, -30], [3, -29], [-6, -27], [38, -8], [-28, 28], [30, 34], [-39, 20], [-26, -33], [40, 28]].map(([x, z], i) => ({kind: 'tree', x, z, h: 4.8 + (i * 7 % 5) * .5, seed: i + 2})),
      // 9 · taller al aire libre: la percha con herramientas y dónde usar cada una
      {kind: 'herramientas', x: 5.2, z: -8.6, yaw: -.9, trae: ['azada', 'pala', 'hoz', 'martillo', 'hacha', 'pico', 'guadana', 'horca', 'escoba', 'regadera']}, {kind: 'yunque', x: 7.4, z: -5.6, yaw: .4}, {kind: 'tocon', x: 5.4, z: -2.6}, {kind: 'lena', x: 7.4, z: -1.8, yaw: .5}, {kind: 'surcos', x: -6.6, z: -4.6, w: 3.2, d: 3, yaw: .2, siembra: 'col'}, {kind: 'heno', x: -6.4, z: -1, r: .9}, {kind: 'arbusto', x: 3.6, z: -10.2, flor: true}, {kind: 'barrel', x: 6.4, z: -9.6, tipo: 'manzanas'},
      // 8 · pasto alto junto al guardia, para probar el sigilo
      {kind: 'pasto', x: -27, z: -5, r: 4.2, h: 1.15}, {kind: 'pasto', x: -20.5, z: -9.5, r: 3, h: 1.1}, {kind: 'pasto', x: 2, z: 20, r: 2.6, h: .8, thin: 6}, {kind: 'pasto', x: 14, z: 1, r: 2.4, h: .5, thin: 7}, {kind: 'pasto', x: -3, z: -13, r: 2, h: .45, thin: 7}, {kind: 'lowwall', points: [[-20, -13.4], [-24.5, -12.4]], h: 1.0}
    ],
    signs: [['Taller y herramientas', 3.4, -7.4, [5.2, -8.6]], ['Conjuros y golpes', 17, -6.4, [22.5, -11.8]], ['Alturas', -17.5, 1.6, [-17.5, 6]], ['Escalera de mano', -25.3, 3.7, [-24.8, 5.4]], ['Barda', 6.3, 2.2, [6.3, 6]], ['Cerca', -5, 6.6, [-5.8, 9]], ['Túnel bajo', 9.25, 4.2, [9.25, 9]], ['Paso angosto', 16.23, 6.2, [16.23, 9]], ['Paso muy angosto', 17.66, 5.3, [17.66, 9]], ['Pecho a tierra', 19.15, 6.2, [19.15, 9]], ['Esquina para asomarse', -22.8, -18.3, [-22.2, -13]], ['Escalones y rampa', 11.2, 12, [9.25, 14]], ['Saltos', 24, 2.2, [24, 8]], ['Peña para escalar', 27.6, -22, [31, -27]], ['Muro casi liso', 36.6, 8, [38.5, 8]], ['Muro de piedra', 36.2, 17, [38, 17]], ['Casa: puerta, hiedra y techo', 13.6, -10, [14.2, -12]], ['Viga', -22, 11.4, [-21.4, 18]], ['Loma con piedras', -4, 19, [-4, 30]], ['Roble', 4.5, 11, [4.5, 13]], ['Sigilo: que no te vea', -18, -5.5, [-24, -7]]],
    people: [{id: 'huesos', oficio: 'Esqueleto', name: 'Esqueleto de práctica', beingId: 'skeleton', seed: 'Huesos', at: [21.4, -12.4], yaw: -.65, target: true, drawn: true, darkvision: 18.3}, {id: 'guardia', oficio: 'Guardia', rango: 1, name: 'Guardia', watch: true, beingId: 'guard', lantern: true, seed: 'Guardia del campo', passive: 12, dc: 13, drawn: true, says: {calma: {si: 'Todo en orden. Si vas al norte, cuidado con la zanja.', no: 'Circula, que estoy de turno.'}, tenso: {si: 'Guarda eso y hablamos.', no: 'Suelta el arma. Ahora.'}}, path: [[-25.5, -14.5], [-17, -12.4], [-13, -7.5], [-19, -3.4], [-31, -10.5]]}, {id: 'vecina', oficio: 'Aldeana', fem: true, name: 'Aldeana', beingId: 'commoner', seed: 'Rosa', home: 1, at: [-9.6, -14.6], yaw: 2.6, dc: 10, says: {calma: {si: '¡Buen día! La casa de atrás tiene llave, pero la ventana no.', no: 'Ando con prisa, disculpa.'}, tenso: {si: 'No quiero problemas... la llave la tiene el guardia.', no: '¡No te me acerques con eso!'}}},
      // Hace su vuelta por donde nadie más puede: techos, bardas y el muro. Con mal tiempo descansa en la casa de dos pisos.
      {id: 'vera', oficio: 'Exploradora', fem: true, name: 'Vera, exploradora', beingId: 'scout', seed: 'Vera', sheet: {str: 15, dex: 16, athletics: 1, acrobatics: 1}, home: 0, brisk: true, dc: 12, path: [[6.3, 1], [12.5, -15], [20, -10], [31, 4, 3], [38, 17], [24, 14], [6.3, 6]], says: {calma: {si: '¿Me sigues el paso? Del techo se baja por la escalera, no de un brinco.', no: 'Luego platicamos, voy a media vuelta.'}, tenso: {si: 'Tranquilo. Aquí solo se entrena.', no: 'Con eso en la mano no te enseño nada.'}}}]
  };
});
