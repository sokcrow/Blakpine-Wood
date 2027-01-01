/* Lumen · «Beinn Odhar» (PB-MUI1): la fortaleza de la Corona del Muir que guarda el paso, y el pedazo del camino Hjalrok que sube hacia Dún Skelda.
 * Lugar, gente, credos y la historia de la puerta cerrada (Q01) salen de los datos de Eirden. Las casas repiten los planos de Vado del Sauce, en piedra. */
(function (root, factory) {
  'use strict';
  const Casas = typeof module === 'object' && module.exports ? require('./fh-mundo-casas.js') : root.FHMundoCasas;
  const api = Object.freeze(Casas.visteLugar(factory(...(typeof module === 'object' && module.exports ? [require('./fh-mundo-rutina.js'), require('../rules/dnd/fh-dnd-soul.js'), require('./fh-mundo-villa.js'), require('./fh-mundo-ropero.js'), require('./fh-mundo-taberna.js'), require('./fh-mundo-arnes.js')] : [root.FHMundoRutina, root.FHDndSoul, root.FHMundoVilla, root.FHMundoRopero, root.FHMundoTaberna, root.FHMundoArnes])), {clima: 'nieve'}));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoOdhar = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Rutina, Soul, Villa, Ropero, Taberna, Arnes) {
  'use strict';
  const RutinaEconomia = typeof module === 'object' && module.exports ? require('./fh-mundo-economia.js') : globalThis.FHMundoEconomia;
  const Murallas = typeof module === 'object' && module.exports ? require('./fh-mundo-murallas.js') : globalThis.FHMundoMurallas;
  const {PI} = Math, S = 0, E = PI / 2, N = PI, W = -PI / 2, STONE = ['#b9b3a6', '#aaa79d', '#c2b9a6', '#b0a898'], SLATE = ['#5f6470', '#565b61', '#6a665c'];
  // Un plano ya probado, en otro sitio: cambian el nombre (también el de sus rincones), el lugar y los colores.
  const plan = (from, id, x, z, yaw, more = {}) => { const o = Villa.things.find(t => t.id === from), tag = s => typeof s === 'string' && s.startsWith(from + '.') ? id + s.slice(from.length) : s; return {...o, id, x, z, yaw, seed: x * 7 + z, tone: STONE[Math.abs(x + z) % 4], roof: SLATE[Math.abs(z) % 3], furnish: o.furnish.map(f => ({...f, ...(f.name && {name: tag(f.name)}), ...(f.tienda === from && {tienda: id})})), ...more}; };
  // Lo de afuera de un oficio (la forja, su mesa) va a donde va la casa.
  const near = (kinds, a, b) => Villa.things.filter(t => kinds.includes(t.kind) && Math.hypot(t.x - a[0], t.z - a[1]) < 11 && t.x < 18).map(t => ({...t, x: t.x - a[0] + b[0], z: t.z - a[1] + b[1]}));
  const FORJA = [[20.6, -4.6], [29, 27]], shift = k => { const s = Villa.spots[k]; return {...s, at: [s.at[0] - FORJA[0][0] + FORJA[1][0], s.at[1] - FORJA[0][1] + FORJA[1][1]]}; };
  const lamp = (x, z, yaw = 0) => ({kind: 'farol', x, z, yaw}), tree = (x, z, i) => ({kind: 'tree', tipo: 'pino', x, z, h: 6 + (i * 7 % 5) * .7, seed: i + 60}), bench = (x, z, yaw, group) => ({kind: 'banco', x, z, yaw, group});
  const CERCA = Murallas.cerco({id: 'muralla', puntos: [[-38, 0], [38, 0], [38, 66], [-38, 66]], cerrada: true, puertas: [{at: [0, 0], id: 'puerta', turno: false}], y: 0, clima: 'nieve', pueblo: 'Beinn Odhar', color: '#565b61'});

  const points = [[0, -96], [4, -80], [0, -66], [-6, -52], [0, -38], [3, -28], [0, -14], [0, 6], [0, 17], [-8, 24], [8, 24], [0, 31], [0, 42], [-16, 10], [16, 11], [-16, 28], [16, 30], [-16, 42], [16, 42], [-16, 55], [16, 55]];
  const links = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [8, 10], [9, 11], [10, 11], [11, 12], [7, 13], [7, 14], [13, 15], [14, 16], [9, 15], [10, 16], [15, 17], [16, 18], [12, 17], [12, 18], [17, 19], [18, 20]];

  const d = (...l) => Rutina.day(l), cold = {resist: ['frío']};
  const people = [
    {id: 'iona', name: 'Iona Carnmhor', beingId: 'noble', seed: 'Iona Carnmhor', dc: 13, home: 'salon', bed: 0, day: d('6:30 come casa', '7:30 despacha salon', '10:30 platica patio', '12:30 come casa', '13:30 despacha salon', '16:30 oye capilla', '17:40 platica patio', '19:00 come casa', '21:30 duerme')},
    {id: 'torvin', speciesId: 'dwarf', subraceId: 'mountain', name: 'Torvin, sargento Durnhael', beingId: 'guard', seed: 'Torvin Durnhael', watch: true, passive: 14, dc: 15, lantern: true, home: 'cuartel', bed: 0, day: d('5:00 come cuartel', '5:35 guardia puerta', '18:00 come refugio', '19:30 bebe refugio', '21:15 duerme')},
    {id: 'brannoch', speciesId: 'goliath', name: 'Brannoch, guardia Durnhael', beingId: 'guard', seed: 'Brannoch', watch: true, passive: 12, dc: 13, lantern: true, home: 'cuartel', bed: 1, day: d('17:00 come cuartel', '17:35 guardia puerta', '6:00 come cuartel', '7:00 duerme', '14:30 entrena campo', '16:00 platica patio'), ...cold},
    // El puesto del camino: la última persona de Muir antes del paso.
    {id: 'eilidh', name: 'Eilidh, guardia del camino', beingId: 'guard', seed: 'Eilidh', watch: true, passive: 13, dc: 12, lantern: true, home: 'cuartel', bed: 2, day: d('4:30 come cuartel', '5:10 guardia puesto', '20:30 come refugio', '21:40 duerme')},
    {id: 'marsali', name: 'Mársali, del Refugio', beingId: 'commoner', seed: 'Mársali', dc: 10, home: 'refugio', bed: 0, shop: 'refugio', day: d('7:00 come refugio', '7:40 vende refugio.barra', '15:00 come refugio', '15:40 vende refugio.barra', '23:00 duerme')},
    {id: 'dorn', speciesId: 'dwarf', subraceId: 'mountain', name: 'Dorn, herrero', beingId: 'commoner', look: {classId: 'artificer', weaponId: null, armorId: 'none'}, seed: 'Dorn del Muir', dc: 12, home: 'herreria', bed: 0, shop: 'herreria', day: d('6:10 come casa', '7:00 forja fragua', '12:30 come refugio', '13:20 forja fragua', '18:00 bebe refugio', '20:40 duerme')},
    {id: 'fearchar', name: 'Fearchar, mayordomo', beingId: 'commoner', seed: 'Fearchar', dc: 14, home: 'almacen', bed: 0, shop: 'almacen', day: d('7:00 come casa', '8:00 vende almacen.mostrador', '13:00 come casa', '13:45 vende almacen.mostrador', '19:00 come refugio', '20:30 duerme')},
    {id: 'sorcha', speciesId: 'goliath', name: 'Sorcha, voz del Linaje', beingId: 'priest', seed: 'Sorcha', dc: 11, home: 'capilla', bed: 0, day: d('5:30 reza capilla.altar', '6:10 cuida capilla.altar', '7:15 come refugio', '8:15 cuida capilla.altar', '11:00 platica patio', '12:15 come refugio', '13:15 cuida capilla.altar', '16:00 reza capilla.altar', '17:30 cuida capilla.altar', '19:45 come refugio', '21:10 duerme'), ...cold},
    {id: 'una', name: 'Una', beingId: 'commoner', seed: 'Una de Inbhir', dc: 10, home: 'casa-una', bed: 0, day: d('6:15 come casa', '7:20 acarrea casa', '8:30 compra mercado', '10:00 oye capilla', '11:15 platica patio', '12:30 come casa', '14:00 compra mercado', '15:30 acarrea casa', '17:00 platica patio', '18:30 come casa', '20:55 duerme')},
    {id: 'ragnar', speciesId: 'goliath', name: 'Ragnar, leñador', beingId: 'commoner', seed: 'Ragnar', sheet: {str: 16, athletics: 1}, dc: 12, home: 'casa-ragnar', bed: 0, day: d('6:00 come casa', '7:00 carga lena', '12:20 come refugio', '13:20 carga lena', '17:00 bebe refugio', '19:30 come casa', '21:00 duerme'), ...cold},
    // La partida de Skelvargr que cobra el paso. Pelean con la hoja que toca al nivel de quien llega.
    {id: 'hrolf', name: 'Hrolf, hacha Skelvargr', oficio: 'Asaltante Skelvargr', beingId: 'orc', seed: 'Hrolf Skelvargr', foe: 'paso', bent: {codicia: 1.2, sana: .9, miedo: 1}, stats: [[1, 'tribal-warrior'], [3, 'orc'], [7, 'berserker']], at: [-1.6, -71.4], yaw: 0, sheet: {str: 16, dex: 12, athletics: 1}, dc: 15, darkvision: 18.3},
    {id: 'signy', name: 'Signy, lanza Skelvargr', oficio: 'Asaltante Skelvargr', beingId: 'tribal-warrior', seed: 'Signy Skelvargr', foe: 'paso', bent: {codicia: .8, sana: 1.5, miedo: .8}, stats: [[1, 'tribal-warrior']], at: [3.6, -70.2], yaw: -.5, sheet: {str: 13, dex: 11}, dc: 14, fem: true},
    {id: 'orm', speciesId: 'goliath', name: 'Orm, lanza Skelvargr', oficio: 'Asaltante Skelvargr', beingId: 'tribal-warrior', seed: 'Orm Skelvargr', foe: 'paso', bent: {codicia: .9, sana: .6, miedo: 1.4}, stats: [[3, 'tribal-warrior']], at: [-5.6, -73.2], yaw: .5, sheet: {str: 13, dex: 11}, dc: 14, ...cold},
    {id: 'murdo', speciesId: 'dwarf', subraceId: 'mountain', name: 'Murdo, guardia Durnhael', beingId: 'guard', seed: 'Murdo', watch: true, passive: 13, dc: 13, home: 'cuartel', bed: 3, day: d('5:10 come cuartel', '5:45 ronda fuerte', '12:00 come refugio', '12:40 guardia muralla.torre6.guardia', '16:00 ronda fuerte', '18:10 entrena campo', '19:20 come cuartel', '21:00 duerme')},
    {id: 'isla', name: 'Isla, tejedora', beingId: 'commoner', seed: 'Isla', dc: 9, home: 'casa-isla', bed: 0, day: d('6:40 come casa', '8:00 compra mercado', '9:30 platica patio', '12:10 come casa', '13:30 acarrea casa', '15:00 oye capilla', '16:20 platica patio', '18:20 bebe refugio', '20:40 duerme')}
  ];
  // Refuerzo del abasto: turnos alternados, camas reales y cuerpo bajo demanda.
  people.push(
    {id:'mairi-abasto', name:'Mairi, guardia de abasto', beingId:'guard', seed:'Mairi de Durnhael', watch:true, stream:true, passive:13, dc:13, lantern:true, home:'cuartel-refuerzo', bed:0, fem:true, oficio:'Guardia', rango:1, wits:{int:11,wis:12}, day:d('5:15 come casa','6:00 ronda fuerte','12:10 come refugio','13:00 guardia puerta','18:20 come casa','20:30 duerme')},
    {id:'callan-abasto', name:'Callan, guardia de abasto', beingId:'guard', seed:'Callan de Durnhael', watch:true, stream:true, passive:12, dc:13, lantern:true, home:'cuartel-refuerzo', bed:1, oficio:'Guardia', rango:1, wits:{int:10,wis:12}, day:d('5:50 come casa','7:00 duerme','15:00 come refugio','16:00 ronda fuerte','20:00 guardia puesto','4:50 duerme')}
  );
  for (const p of people.filter(p=>p.stream)) Soul.attach(p,{give:{bond:'companeros',ideal:'ley'}});
  const WHO = {iona: ['Castellana', 1, {int: 14, wis: 13}], torvin: ['Guardia', 0, {int: 11, wis: 13}, 3], brannoch: ['Guardia', 0, {int: 10, wis: 11}, 1], eilidh: ['Guardia', 1, {int: 11, wis: 14}, 1], murdo: ['Guardia', 0, {int: 9, wis: 12}, 2], marsali: ['Posadera', 1, {int: 12, wis: 13}], dorn: ['Herrero', 0, {int: 11, wis: 11}], fearchar: ['Mayordomo', 0, {int: 15, wis: 10}], sorcha: ['Monja', 1, {int: 12, wis: 16}], una: ['Aldeana', 1, {int: 10, wis: 12}], ragnar: ['Leñador', 0, {int: 9, wis: 11}], isla: ['Tejedora', 1, {int: 11, wis: 10}]};
  const GIVE = {iona: {age: 44, ideal: 'honor', bond: 'pueblo'}, torvin: {age: 118, bond: 'companeros', ideal: 'ley'}, brannoch: {age: 26}, eilidh: {age: 31, traits: ['valiente', 'franco']}, murdo: {age: 95}, marsali: {age: 52, ideal: 'comunidad'}, dorn: {age: 130}, fearchar: {age: 61, flaw: 'miente', bond: 'maestro'}, sorcha: {age: 57, bond: 'templo'}, una: {age: 70, ideal: 'familia', traits: ['nostalgico', 'cuentachiles']}, ragnar: {age: 34}, isla: {age: 29, flaw: 'chismoso'}};
  for (const p of people) if (WHO[p.id]) { const [oficio, fem, wits, rango] = WHO[p.id]; Object.assign(p, {oficio, fem: !!fem, wits, rango: rango || 0}); if (p.id === 'sorcha') p.devout = true; if (p.id === 'ragnar' || p.id === 'dorn') p.brave = 1; Soul.attach(p, {give: GIVE[p.id]}); }

  // La gente del refugio.
  for (const p of Taberna.gente('refugio', [{id: 'hamish', name: 'Hamish, cocinero', seed: 'Hamish del Refugio', fem: false, turno: 'cocina', speciesId: 'dwarf', subraceId: 'mountain', wits: {int: 11, wis: 13}}, {id: 'catriona', name: 'Catríona, mesera', seed: 'Catríona', fem: true, turno: 'manana', wits: {int: 12, wis: 12}}, {id: 'ruadh', name: 'Ruadh, mesero', seed: 'Ruadh', fem: false, turno: 'tarde', wits: {int: 10, wis: 11}}], 'patio')) { Soul.attach(p, {give: {bond: 'pueblo'}}); people.push(p); }
  const V = Villa.tasks, rename = (list, a, b) => list.map(([k, ...r]) => [k.startsWith(a) ? b + k.slice(a.length) : k, ...r]);
  const tasks = {'capilla.altar': rename(V['templo.altar'], 'templo', 'capilla'), fragua: V.fragua, ...Taberna.oficio('refugio'), 'refugio.barra': rename(V['posada.barra'], 'posada', 'refugio'), 'almacen.mostrador': rename(V['tienda.mostrador'], 'tienda', 'almacen'), lena: [['lena', 'lena', 15], ['lena.b', 'levanta', 2], ['lena.c', 'deja', 2], ['lena', 'corta', 12]]};
  const guiones = [
    {kind: 'dispute', title: 'Los 340 nombres', issue: 'los 340 nombres de Inbhir Fionn', witness: 'una', wantA: 'grabarlos en la puerta que se les cerró', villain: 'torvin', wantB: 'esperar la orden de Muirdhal', right: 'a', place: 'la capilla del Linaje', leader: 'iona', violent: 'no'},
    {kind: 'secret', title: 'El libro del almacén', villain: 'fearchar', truth: 'esconde el libro que dice que aquel invierno había comida para tres meses', motive: 'cuidar el nombre de la guarnición', nature: 'grief', witness: 'isla', seen: 'a alguien mover costales al fondo, de madrugada', place: 'el almacén', leader: 'iona', reaction: 'yield'}
  ];
  // Cada quien trae su versión de la puerta cerrada, y lo que se sabe del paso.
  const news = [
    {text: 'hace setenta y siete años la guarnición cerró la puerta porque solo quedaba comida para cuarenta días.', who: ['torvin', 'fearchar']}, {text: 'este refugio lo levantaron los clanes: quien llega en invierno, come. Y ese invierno se quedaron afuera 340.', who: ['sorcha', 'ragnar']},
    {text: 'de los que encontraron la puerta cerrada, diecinueve llegaron vivos a Cnoc Veira.', who: ['una']}, {text: 'una partida de Skelvargr cobra por pasar en el Hjalrok, arriba del puesto.', who: ['eilidh', 'brannoch', 'marsali']}, {text: 'en verano se comercia por el mismo paso donde en invierno se asalta.', who: ['dorn', 'isla']}, {text: 'si falla el grano de Leth, el Thanazgo baja hasta aquí.', who: ['iona', 'murdo']}
  ];

  return {
    name: 'Beinn Odhar', settlement: {people: 1500, realm: 'MUI', kind: 'fortaleza'}, tasks, guiones, news, id: 'odhar', wells: ['fuente', 'fuente.2'], city: true, spawn: [2.2, 8], yaw: 0, tempo: 'vivo', sky: .3525, chill: 14, start: {clock: {year: 1492, month: 11, day: 3, minutes: 570}, snow: .72}, refuge: {at: [25, 43], yaw: 1.57, name: 'la capilla'},
    // Trabajo pagado. pays: en cobre.
    jobs: [
      {id: 'lena', who: 'marsali', good: 'lena', n: 2, pays: 30, ask: 'Se me acaba la leña y la noche viene fría.', how: 'Hay un hacha junto a la fragua y tocones detrás del salón.', thanks: 'Con esto no se apaga el fogón.'},
      {id: 'herradura', who: 'dorn', good: 'herradura', n: 3, pays: 60, ask: 'Tengo más caballos que manos. ¿Sabes pegarle al yunque?', how: 'Usa mi martillo y mi yunque.', thanks: 'No están derechas, pero aguantan.'},
      {id: 'piedra', who: 'torvin', good: 'piedra', n: 1, pays: 40, ask: 'La muralla pide piedra.', how: 'El pico está junto a la fragua; roca hay de sobra camino al puesto.', thanks: 'Buena piedra. Esto sí detiene un hacha.'},
      {id: 'costales', who: 'fearchar', shift: 'athletics', ask: 'Hay costales que mover antes de que nieve más.'},
      {id: 'heridos', who: 'sorcha', shift: 'survival', ask: 'La capilla necesita manos para los enfermos.'}
    ],
    ransom: {who: 'iona', at: [2.6, -30], name: 'el puesto del camino'},
    encounters: [{id: 'paso', name: 'El paso del Hjalrok', at: [0, -70], r: 16, toll: 200, purse: 1400, loot: {raciones: 2, antorcha: 3, botas_invierno: 1}, home: [2, -97], lead: 'hrolf', allies: 44, ask: 'El paso es nuestro. Dos monedas de oro, o te vuelves por donde viniste.', reward: {who: 'iona', coins: 2500, offer: 'Echa a los Skelvargr del Hjalrok. Los encuentras al norte, arriba del puesto.', text: 'El paso respira otra vez. Toma: Beinn Odhar paga lo que debe.'}, tales: {gana: 'alguien de fuera echó del Hjalrok a los Skelvargr.', paga: 'un forastero pagó a los Skelvargr para cruzar el paso.', habla: 'un forastero cruzó el paso sin sacar el arma ni la bolsa.', pierde: 'encontraron a alguien medio muerto en el Hjalrok, sin una moneda.', secuestra: 'los Skelvargr se llevaron a alguien del Hjalrok y piden rescate.', mata: 'dejaron a alguien por muerto en la nieve del Hjalrok.', escapa: 'alguien se les soltó a los Skelvargr en su propio campamento.'}}],
    land: {size: 212, seed: 41, wave: .9, marks: [
      // La montaña a los lados del camino y a la espalda del fuerte.
      {kind: 'colina', x: -42, z: -48, r: 36, h: 17, steep: 1.7}, {kind: 'colina', x: 44, z: -44, r: 37, h: 19, steep: 1.7}, {kind: 'colina', x: -36, z: -90, r: 30, h: 15, steep: 1.6}, {kind: 'colina', x: 38, z: -92, r: 31, h: 16, steep: 1.6}, {kind: 'colina', x: -72, z: 20, r: 34, h: 16, steep: 1.5}, {kind: 'colina', x: 74, z: 24, r: 35, h: 17, steep: 1.5}, {kind: 'colina', x: 0, z: 100, r: 36, h: 22, steep: 1.6}, {kind: 'colina', x: -52, z: 84, r: 30, h: 15}, {kind: 'colina', x: 54, z: 86, r: 30, h: 16},
      {kind: 'llano', x: 0, z: 32, w: 80, d: 68, y: 0, soft: 5}, {kind: 'llano', x: 0, z: -9, w: 18, d: 14, y: 0, soft: 6}, {kind: 'llano', x: 3, z: -30, w: 11, d: 10, y: 1.1, soft: 6}, {kind: 'llano', x: -1, z: -70, w: 27, d: 23, y: 3, soft: 7},
      {kind: 'camino', w: 3.6, points: [[0, -104], [4, -80], [0, -66], [-6, -52], [0, -38], [1, -28], [0, -14], [0, -3]]}, {kind: 'camino', w: 4.4, stone: true, points: [[0, -3], [0, 14]]}, {kind: 'camino', w: 3.4, stone: true, points: [[0, 31], [0, 47]]}, {kind: 'camino', w: 3, stone: true, points: [[-17, 9], [17, 9]]}, {kind: 'camino', w: 2.8, points: [[-16, 9], [-16, 56]]}, {kind: 'camino', w: 2.8, points: [[16, 9], [16, 56]]}, {kind: 'camino', w: 2.8, points: [[-16, 42], [16, 42]]},
      {kind: 'llano', x: 0, z: 22, w: 21, d: 18, y: 0, soft: .6, path: 1, stone: true}
    ]},
    streets: {points, links},
    things: [
      ...CERCA.things,
      {kind: 'fuente', x: 0, z: 22, why: 'El agua baja del manantial de la ladera por una canaleta de piedra. En lo más frío se hiela y hay que romperla.'}, bench(-6.4, 18.6, E, 'patio'), bench(6.4, 18.6, W, 'patio'), bench(-6.4, 26, E, 'patio'), bench(6.4, 26, W, 'patio'), bench(-9.4, 21, E, 'patio'),
      {kind: 'casa', x: -28.6, z: 29, yaw: E, seed: 8, tone: '#b9b3a6', roof: SLATE[2], ...Taberna.refugio('refugio')}, plan('cuartel', 'cuartel', -28.4, 11.5, E), plan('casa-lia', 'casa-una', -28.4, 43.5, E), plan('casa-lia', 'casa-ragnar', -28.4, 55, E),
      plan('tienda', 'almacen', 28.4, 9, W), plan('casa-lia', 'cuartel-refuerzo', 28.4, 18, W), plan('herreria', 'herreria', 29, 27, W), ...near(['fragua', 'barrel', 'herramientas', 'amolar', 'mesa_venta'], ...FORJA), plan('templo', 'capilla', 27, 43, W, {tone: '#c2beb2'}), plan('casa-lia', 'casa-isla', 28.4, 57, W),
      {kind: 'casa', id: 'salon', x: 0, z: 55.4, yaw: N, w: 14, d: 9, floors: 2, pitch: 1, buhardas: [.25, .75], seed: 17, tone: '#c2b9a6', roof: '#565b61', postigos: false, doors: [{side: 2, at: .5, w: 1.6, h: 2.5}], windows: [{side: 2, at: .18, w: 1.3}, {side: 2, at: .82, w: 1.3}, {side: 1, at: .4}, {side: 3, at: .5}, {side: 2, at: .2, floor: 1}, {side: 2, at: .5, floor: 1}, {side: 2, at: .8, floor: 1}], furnish: [
        ...[-3.6, 3.2].flatMap(x => [{kind: 'table', x, z: 1.2, w: 2.2}, {kind: 'banca', x, z: 1.98, yaw: PI, w: 2.2}, {kind: 'banca', x, z: .42, w: 2.2}]), {kind: 'tinaja', x: -6.3, z: 3.5}, {kind: 'sitio', name: 'salon.agua', x: -5.56, z: 3.5, yaw: W}, {kind: 'estante', x: -3.6, z: -4.2, w: 1.8, seed: 8, despensa: true}, {kind: 'soporte', x: -5.8, z: -4.05}, {kind: 'cama', x: -5.9, z: -3.2, floor: 1, tint: '#7d3f38'}, {kind: 'cama', x: -3.8, z: -3.2, floor: 1, tint: '#4d6480'}, {kind: 'baul', x: -4.85, z: -3.8, floor: 1}, {kind: 'table', x: -4, z: 2.2, floor: 1, w: 1.1}, {kind: 'stool', x: -4.95, z: 2.2, floor: 1, yaw: E}]},
      {kind: 'dummy', x: -13.4, z: 4.2, yaw: E}, {kind: 'dummy', x: -10.6, z: 3.8, yaw: E + .3},
      {kind: 'tocon', x: 9.2, z: 60.2}, {kind: 'lena', x: 11.6, z: 62.2, yaw: .1}, {kind: 'lena', x: 13.6, z: 62.4, yaw: .05}, {kind: 'crate', x: 20.8, z: 4.2, s: .9}, {kind: 'crate', x: 21.9, z: 4.4, s: .7, yaw: .3}, {kind: 'barrel', x: -19.4, z: 21.4, tipo: 'cerrado'}, {kind: 'barrel', x: -20.2, z: 20.8, tipo: 'cerrado'}, {kind: 'costal', x: 22.6, z: 14.6},
      // El puesto del camino.
      {kind: 'lowwall', points: [[-2.4, -33.6], [-5.6, -31.4], [-5.8, -27.6]], h: 1}, {kind: 'lowwall', points: [[4.6, -34], [8.4, -33.6], [8.8, -29]], h: 1}, {kind: 'crate', x: 7.4, z: -31.6, s: .8}, {kind: 'lena', x: 7.2, z: -28.4, yaw: 1.3}, bench(6.2, -30, W, 'puesto'),
      // Nadie hace guardia a la intemperie: cada puesto y cada vuelta de la ronda tienen su fuego.
      {kind: 'brasero', x: 3.6, z: 3.3}, {kind: 'fogata', x: 4.1, z: -32.2, seed: 2}, {kind: 'fogata', x: -7.9, z: 20.9, seed: 5}, {kind: 'brasero', x: -17.5, z: 26.4, yaw: .4}, {kind: 'brasero', x: 14.4, z: 31.6, yaw: 1.1}, {kind: 'brasero', x: -13.4, z: 40.6}, {kind: 'fogata', x: -2.4, z: -74.4, seed: 9},
      // El paso: carretas atravesadas, peñas y lo que ya cobraron.
      {kind: 'lowwall', points: [[-10.6, -65], [-7.4, -63.8], [-5.2, -64.4]], h: .95}, {kind: 'lowwall', points: [[5, -64.6], [8.8, -65.6]], h: .95}, {kind: 'crate', x: 5.6, z: -72.6, s: 1, yaw: .2}, {kind: 'crate', x: 6.7, z: -72.2, s: .7, yaw: .6}, {kind: 'barrel', x: 6.2, z: -74, tipo: 'cerrado'}, {kind: 'barril_caido', x: 8.6, z: -70, yaw: .7}, {kind: 'costal', x: 4.4, z: -73.8}, {kind: 'lena', x: -8.2, z: -74.8, yaw: .5}, {kind: 'tocon', x: -4.2, z: -75.4}, {kind: 'crag', x: -12.4, z: -72, w: 6, d: 4, h: 4.6, seed: 5, yaw: 1.4}, {kind: 'crag', x: 13.4, z: -74, w: 6, d: 4, h: 5, seed: 9, yaw: 1.7},
      {kind: 'rocks', x: 10, z: -66, r: 2.4, n: 5, seed: 4, big: .9}, {kind: 'rocks', x: -10, z: -48, r: 3, n: 6, seed: 7, big: .9}, {kind: 'rocks', x: 9, z: -46, r: 3, n: 6, seed: 8, big: 1}, {kind: 'rocks', x: -9, z: -88, r: 3, n: 6, seed: 11, big: 1}, {kind: 'rocks', x: 12, z: -90, r: 3, n: 6, seed: 12, big: 1},
      ...[[-3, -5, 1.5], [3, 10, -1.5], [-10.5, 13.4, 2.4], [10.5, 13.4, -2.4], [-10.5, 31, .8], [10.5, 31, -.8], [-18.8, 36.6, 1.5], [18.6, 34.4, -1.5], [5.4, 47.4, 3.1], [-5.4, 47.4, 3.1], [-3.4, -27, 1.4]].map(l => lamp(...l)),
      ...[[-16, -14], [15, -16], [-19, -26], [19, -28], [-14, -40], [16, -52], [-18, -60], [20, -64], [-22, -80], [22, -82], [-14, -94], [16, -98], [-50, -6], [52, -4], [-60, 50], [62, 54], [-30, 76], [32, 78]].map(([x, z], i) => tree(x, z, i)), ...[[-33, 20.4, 0], [33, 18.4, 0], [-22.4, 37.8, 1], [20.6, 51.4, 0], [-11, 49.4, 0], [11, 49.6, 1]].map(([x, z, b], i) => ({kind: 'arbusto', x, z, flor: !!b, r: .55, h: .8, tint: '#e6f0e0'}))
    ],
    spots: {
      ...Object.fromEntries(['fragua', 'fragua.agua', 'fragua.brasas', 'fragua.rueda', 'fragua.frente'].map(k => [k, shift(k)])), puerta: {at: [2.1, 2.8], yaw: PI}, puesto: {at: [2.6, -33], yaw: PI}, campo: {at: [-14.9, 4.2], yaw: E}, 'campo.2': {at: [-12.1, 3.3], yaw: E + .3}, lena: {at: [9.2, 61.15], yaw: PI}, 'lena.b': {at: [11.6, 60.9], yaw: 0}, 'lena.c': {at: [13.6, 61.1], yaw: 0},
      fuente: {at: [-2.7, 21.8], yaw: 1.5}, 'fuente.2': {at: [2.7, 22.2], yaw: -1.64}
    },
    rounds: {fuerte: [[0, 8], [-14, 9], [-16, 28], [-16, 42], [0, 42], [16, 42], [16, 30], [15, 10], [0, 31]]},
    shops: {
      refugio: {name: 'El Refugio', front: 'refugio.frente', coins: 4000, goods: {cerveza: 40, vino: 6, comida: 40, cuarto: 4, cuarto_lujo: 1}}, herreria: {name: 'Fragua de Dorn', front: 'fragua.frente', coins: 8000, goods: {...RutinaEconomia.tools}},
      almacen: {name: 'Almacén de la fortaleza', front: 'almacen.frente', coins: 9000, goods: {antorcha: 24, aceite: 8, cuerda: 5, raciones: 20, saco: 3, mochila: 2, zurron: 2, armazon: 2, morral: 2, cartera: 1, bolsa: 2, bolsita: 5, estuche: 2, costal: 8, farol: 2, pocion: 2, sal: 12, cera: 3, ceramica: 4, hierbas: 3, tejidos: 6, pan: 16, queso: 8, ...Ropero.rack({cold: 1}), ...Arnes.rack(true), botas_nieve: 3, guantes: 4, bufanda: 4, capa: 2, manto: 2, bufanda_brasa: 1}}
    },
    signs: [['Puerta de Beinn Odhar', 0, 3, [0, -10]], ['Patio', 0, 14, [0, 22]], ['El Refugio', -21, 27, [-28, 29]], ['Cuartel Durnhael', -21, 13, [-28, 11.5]], ['Almacén', 21, 11, [28, 9]], ['Fragua', 21, 23, [29, 27]], ['Capilla del Linaje', 17.6, 43, [27, 43]], ['Gran salón', 0, 48, [0, 55]], ['Muralla', 19.5, 3.4, [12, 2]], ['Puesto del camino', 1, -25, [0, -40]], ['Paso del Hjalrok', -5, -54, [0, -70]]],
    people
  };
});
