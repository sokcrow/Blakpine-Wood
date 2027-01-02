/* Lumen · recintos bajo tierra: criptas, sótanos de mansión y minas, cada uno en su propio mapa, hechos por semilla.
   Es el hermano de muros rectos de fh-mundo-cuevas: la misma cuadrícula de 2.4 m, la misma ficha de lugar al salir (place) y las mismas
   tablas de criaturas y botín. Lo que cambia es cómo se arma: con MÓDULOS. Un módulo es una sala con su tamaño y sus muebles; la semilla
   escoge cuáles salen, dónde se pegan y qué pasillo los une. Para sumar una sala nueva basta con agregar un renglón a MODULOS. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fh-mundo-encuentros.js'), require('./fh-mundo-lugar.js'), require('./fh-mundo-forma.js'));
  else root.FHMundoRecintos = factory(root.FHMundoEncuentros, root.FHMundoLugar, root.FHMundoForma);
})(globalThis, function (E, L, F) {
  'use strict';
  const {floor, round, min, max, abs, ceil, PI} = Math, S = 2.4, BASE = 1.6, DROP = 3, DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const parte = c => c.room !== undefined ? 'sala' + c.room : c.link !== undefined ? 'paso' + c.link : 'boca';
  const key = (i, j) => i + ',' + j, even = v => round(v * 100) / 100;
  // El mismo dado que las cuevas: con la misma semilla, el mismo mapa en todos los aparatos.
  function dice(seed) { let s = seed >>> 0 || 1; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; for (let i = 0; i < 4; i++) r(); return Object.assign(r, {between: (a, b) => a + r() * (b - a), int: (a, b) => a + floor(r() * (b - a + 1)), one: l => l[floor(r() * l.length)], mix: l => { const o = l.slice(); for (let i = o.length - 1; i > 0; i--) { const k = floor(r() * (i + 1)); [o[i], o[k]] = [o[k], o[i]]; } return o; }}); }

  /* Los tres lugares. sizes: de cada 100, cuántos; rooms: salas, sin contar cruces; levels: pisos; loops: atajos. entra: cómo se baja de un piso a otro.
     puerta: de cada 10 pasos, cuántos llevan puerta de madera. fondo: la última sala, donde vive quien manda. */
  const TIPOS = Object.freeze({
    cripta: {label: 'Cripta', salir: 'Salir de la cripta', boca: 'la entrada de la cripta', entrada: 'vestibulo', fondo: 'tumba', bajan: ['escalera'], puerta: 2, hall: 2.6,
      sizes: {chica: {odds: 45, rooms: [8, 10], levels: 2, loops: 2}, mediana: {odds: 35, rooms: [13, 15], levels: 3, loops: 4}, grande: {odds: 20, rooms: [20, 23], levels: 4, loops: 6}}},
    sotano: {label: 'Sótano de la mansión', salir: 'Salir del sótano', boca: 'la escalera de la casa', entrada: 'descanso', fondo: 'estudio', bajan: ['escalera'], puerta: 7, hall: 2.5,
      sizes: {chica: {odds: 45, rooms: [8, 10], levels: 2, loops: 2}, mediana: {odds: 40, rooms: [12, 14], levels: 2, loops: 4}, grande: {odds: 15, rooms: [18, 21], levels: 3, loops: 6}}},
    mina: {label: 'Mina abandonada', salir: 'Salir de la mina', boca: 'la bocamina', entrada: 'bocamina', fondo: 'veta_madre', bajan: ['tiro', 'escalera'], puerta: 0, hall: 2.6,
      sizes: {chica: {odds: 40, rooms: [8, 10], levels: 2, loops: 2}, mediana: {odds: 40, rooms: [14, 16], levels: 3, loops: 5}, grande: {odds: 20, rooms: [21, 24], levels: 4, loops: 7}}}
  });
  // De qué está hecho. Cada semilla toma un juego de tonos, así dos criptas no se ven iguales.
  const ESTILOS = Object.freeze({
    cripta: [{muro: ['mampuesto', '#8f95a0'], piso: ['piedra', '#7d828c'], techo: ['piedra', '#6d727d'], marco: ['piedra', '#b4b6ba']}, {muro: ['mampuesto', '#a89a84'], piso: ['piedra', '#968a78'], techo: ['piedra', '#857966'], marco: ['piedra', '#cdbf9f']}, {muro: ['mampuesto', '#84968a'], piso: ['piedra', '#75857b'], techo: ['piedra', '#64746a'], marco: ['piedra', '#a9b8a6']}],
    sotano: [{muro: ['ladrillo', '#a88272'], piso: ['piedra', '#8d8377'], techo: ['tabla', '#7a5a3e'], marco: ['madera', '#5b402c']}, {muro: ['encalado', '#b9ad98'], piso: ['ladrillo', '#94776a'], techo: ['tabla', '#6d5038'], marco: ['madera', '#4c3626']}, {muro: ['mampuesto', '#9a938a'], piso: ['tabla', '#8a6748'], techo: ['tabla', '#5f4733'], marco: ['madera', '#46352a']}],
    mina: [{muro: ['roca', '#8a7663'], piso: ['roca', '#77685a'], techo: ['roca', '#6a5b4e'], marco: ['madera', '#8a6644'], veta: '#c98a4a'}, {muro: ['roca', '#7b7f88'], piso: ['roca', '#6b6e76'], techo: ['roca', '#5c6068'], marco: ['madera', '#7d6049'], veta: '#7fb0d8'}, {muro: ['roca', '#947a5c'], piso: ['roca', '#806a51'], techo: ['roca', '#6c5943'], marco: ['madera', '#6f5136'], veta: '#e0c25a'}]
  });
  const DICE = {escalera: null, tiro: 'Un tiro de mina: se baja por la escalera de mano.'};

  /* ───────── Los módulos ─────────
     w, d: casillas de ancho y de fondo, mirando desde su puerta. tall: altura del techo. peso: qué tan seguido sale. tope: cuántas como mucho.
     ocho: esquinas cortadas. dibujos: en vez de w y d, la sala dibujada casilla por casilla; # es piso, el renglón de abajo es el de la puerta y a veces sale en espejo.
     paso: no es una sala sino un cruce de pasillos, sin marcos ni gente. arma(o): pone los muebles. En o, la puerta queda en +z y el fondo en −z, igual que en las casas:
       o.fondo(k, tipo, mas), o.lado(m, k, tipo, mas): contra el muro; k va de −1 a 1 a lo largo y m es −1 (izquierda) o 1 (derecha).
       o.borde(tipo, cuantos, mas): reparte hasta tantos contra los muros, tenga la forma que tenga.
       o.pon(x, z, tipo, mas): en metros desde el centro. o.cubre(m, tipo, largo, mas): repite a lo largo de un muro lo que quepa. o.par(x, z, tipo, mas): uno a cada lado, o ninguno.
     Lo que no cabe, tapa una puerta o cierra el paso no se pone: un módulo puede pedir de más. */
  const CRUCES = {
    cruce: {dibujos: [['#']], paso: true, peso: 4},
    recodo: {dibujos: [['##', '#.'], ['###', '#..']], paso: true, peso: 3},
    horquilla: {dibujos: [['###', '.#.'], ['#####', '..#..']], paso: true, peso: 3, arma: o => o.borde('huesos', 1)},
    culebra: {dibujos: [['###', '#.#', '#.#'], ['#..', '###', '..#'], ['###..', '#.###', '#...#']], paso: true, peso: 2, arma: o => o.borde('telarana', 1, {y: 1.5})}
  };
  const MODULOS = Object.freeze({
    cripta: {
      ...CRUCES,
      crucero: {dibujos: [['..##..', '..##..', '######', '######', '..##..', '..##..']], tall: 4.2, peso: 3, tope: 1, arma: o => { o.pon(0, 0, 'pila'); for (const a of [-1, 1]) for (const b of [-1, 1]) o.pon(a * 1.9, b * 1.9, 'pilar', {h: o.alto}); o.borde('sarcofago', 3); o.borde('guardian', 2); o.borde('velas', 3); }},
      nave: {w: [4, 4], d: [6, 8], tall: 4.3, peso: 3, tope: 1, arma: o => { for (const m of [-1, 1]) { for (let z = -o.D + 2.4; z < o.D - 1.5; z += 3.2) { o.pon(m * 2.3, z, 'pilar', {h: o.alto}); o.pon(m * 1.05, z + 1.6, 'sarcofago', {giro: 0, tint: '#b9b1a1'}); } o.fondo(m * .7, 'guardian'); } o.fondo(0, 'altar'); o.borde('nichos', 4); o.borde('velas', 4); }},
      deambulatorio: {dibujos: [['#####', '#...#', '#...#', '#...#', '#####'], ['######', '#....#', '#....#', '######']], tall: 3, peso: 3, tope: 1, arma: o => { o.borde('nichos', 6); o.borde('velas', 3); o.borde('guardian', 1); }},
      catacumba: {dibujos: [['#######', '#..#..#', '#######', '#..#..#', '#######'], ['######', '#..#.#', '#.##.#', '#..###', '####.#']], tall: 2.7, peso: 3, tope: 1, arma: o => { o.borde('nichos', 9); o.borde('osario', 2); o.borde('huesos', 3); }},
      escriba: {dibujos: [['####', '####', '##..', '##..'], ['####.', '#####', '.####']], tall: 3, peso: 2, tope: 1, arma: o => { o.borde('estante', 4, {trae: 'libros'}); o.borde('table', 1, {w: 1.4}); o.borde('velas', 2); o.borde('vasija', 2); }},
      vestibulo: {w: [3, 3], d: [2, 3], tall: 3.2, arma: o => { for (const m of [-1, 1]) { o.fondo(m * .85, 'brasero'); o.lado(m, .1, 'guardian'); } o.fondo(0, 'llamas', {y: 1.7, s: .7}); }},
      galeria: {w: [2, 2], d: [4, 6], tall: 3, peso: 5, tope: 3, arma: o => { for (const m of [-1, 1]) o.cubre(m, 'nichos', 2.36); o.fondo(0, 'velas'); }},
      capilla: {w: [4, 5], d: [4, 5], tall: 4, peso: 3, tope: 1, arma: o => { o.fondo(0, 'altar', {sep: .5}); for (const m of [-1, 1]) { o.fondo(m * .62, 'velas', {sep: .4}); for (const z of [-.3, .35]) o.pon(m * o.W * .6, z * o.D, 'pilar', {h: o.alto}); for (const z of [.05, .62]) o.pon(m * 1.15, z * o.D, 'banca', {w: 1.5, giro: 2}); } o.fondo(0, 'llamas', {y: 2.3, s: 1.1}); o.lado(-1, .8, 'brasero'); }},
      camara: {w: [3, 4], d: [3, 4], tall: 3, peso: 5, tope: 3, arma: o => { for (const m of [-1, 1]) for (const k of [-.72, .05, .75]) o.lado(m, k, 'sarcofago', {tint: o.r.one(['#bdb5a6', '#a9a399', '#c8bda8'])}); o.fondo(0, o.r() < .5 ? 'guardian' : 'velas'); }},
      osario: {w: [2, 3], d: [2, 3], tall: 2.8, peso: 3, tope: 2, arma: o => { o.fondo(-.5, 'osario'); o.fondo(.5, 'osario'); for (const m of [-1, 1]) o.lado(m, -.1, 'osario'); o.pon(0, 0, 'huesos'); o.pon(.6, .7, 'huesos'); }},
      ofrendas: {w: [3, 3], d: [3, 3], tall: 3.2, peso: 3, tope: 1, arma: o => { o.pon(0, -.3, 'pila'); for (const m of [-1, 1]) { o.fondo(m * .8, 'vasija'); o.fondo(m * .45, 'vasija'); o.lado(m, -.2, 'velas'); o.lado(m, .35, 'canasta'); } o.fondo(0, 'guardian'); }},
      mortaja: {w: [3, 3], d: [3, 4], tall: 2.9, peso: 2, tope: 1, arma: o => { o.pon(0, -.4, 'mortaja'); o.fondo(-.6, 'estante'); o.fondo(.6, 'tinaja'); o.lado(1, .1, 'banco_taller', {trae: ['vasija', 'tela:1']}); o.lado(-1, .2, 'cubeta'); o.lado(-1, .6, 'nichos'); }},
      tumba: {w: [5, 5], d: [5, 6], tall: 4.4, ocho: true, arma: o => { o.pon(0, -o.D * .42, 'tarima', {w: 3.6, d: 3.4, libre: true}); o.pon(0, -o.D * .42, 'sarcofago', {y: .2, tint: '#d6cebd', sobre: true}); for (const m of [-1, 1]) { o.pon(m * 1.35, -o.D * .62, 'velas', {y: .2, sobre: true}); for (const z of [-.3, .36]) o.pon(m * o.W * .58, z * o.D, 'pilar', {h: o.alto}); o.fondo(m * .5, 'guardian'); o.lado(m, .05, 'sarcofago'); o.pon(m * o.W * .42, o.D * .72, 'brasero'); } o.fondo(0, 'llamas', {y: 2.6, s: 1.3}); }}
    },
    sotano: {
      ...CRUCES,
      almacen: {w: [5, 6], d: [4, 5], tall: 3.3, peso: 4, tope: 1, arma: o => { for (const a of [-1, 1]) for (const b of [-.3, .38]) o.pon(a * o.W * .36, b * o.D, 'pilar', {h: o.alto, tint: '#9c7565'}); o.borde('toneles', 4); o.borde('crate', 6); o.borde('barrel', 5); o.borde('costal', 3); }},
      cavas: {dibujos: [['#####', '#.#.#', '#.#.#', '#####'], ['#####', '#...#', '#####', '..#..']], tall: 2.7, peso: 3, tope: 1, arma: o => { o.borde('botellero', 9); o.borde('barrel', 3); o.borde('table', 1, {w: 1.2}); }},
      cocina: {dibujos: [['##..', '##..', '####', '####'], ['.####', '#####', '###..']], tall: 2.9, peso: 3, tope: 1, arma: o => { o.borde('fogon', 1); o.borde('mesilla', 1); o.borde('estante', 2, {trae: 'mixto'}); o.borde('table', 1, {w: 1.6}); o.borde('ollas', 1); o.borde('costal', 2); o.borde('tinaja', 2); }},
      calabozo: {dibujos: [['#.#.#', '#.#.#', '#####', '#####']], tall: 2.7, peso: 3, tope: 1, arma: o => { for (const x of [-2, 0, 2]) { o.pon(x * S - .62, -.3, 'reja', {w: 1.1, h: 2.6}); o.pon(x * S + .6, -3.9, 'heno'); o.pon(x * S - .7, -4.3, 'cubeta'); o.pon(x * S - .4, -2.6, 'huesos'); } o.borde('banca', 1, {w: 1.5}); o.borde('herramientas', 1, {trae: ['hacha']}); }},
      bano: {w: [5, 5], d: [5, 5], tall: 3.4, ocho: true, peso: 2, tope: 1, arma: o => { o.pon(0, -.2, 'alberca'); for (const a of [-1, 1]) for (const b of [-1, 1]) o.pon(a * 4, b * 4 - .2, 'pilar', {h: o.alto, tint: '#b9ad98'}); o.borde('banca', 2, {w: 1.5}); o.borde('cubeta', 2); o.borde('velas', 3); }},
      descanso: {w: [3, 3], d: [2, 3], tall: 2.8, arma: o => { o.fondo(-.7, 'crate'); o.fondo(.75, 'barrel'); o.lado(-1, .1, 'perchero'); o.lado(1, 0, 'brasero'); o.fondo(.1, 'costal'); }},
      bodega: {w: [3, 4], d: [3, 5], tall: 3, peso: 5, tope: 2, arma: o => { o.cubre(-1, 'toneles', 1.9); for (const k of [-.8, -.45, -.1, .25]) o.lado(1, k, o.r() < .6 ? 'barrel' : 'crate'); o.fondo(-.2, 'barrel'); o.fondo(.3, 'crate'); o.pon(.5, .6, 'barril_caido', {giro: 1}); }},
      cava: {w: [2, 3], d: [3, 5], tall: 2.7, peso: 4, tope: 1, arma: o => { for (const m of [-1, 1]) o.cubre(m, 'botellero', 1.7); o.fondo(0, 'table', {w: 1.2}); }},
      despensa: {w: [3, 3], d: [3, 3], tall: 2.8, peso: 4, tope: 1, arma: o => { o.fondo(-.5, 'estante', {trae: 'mixto'}); o.fondo(.5, 'estante', {trae: 'mixto'}); for (const k of [-.5, 0, .45]) o.lado(-1, k, 'costal'); o.lado(1, -.4, 'tinaja'); o.lado(1, .1, 'canasta'); o.pon(0, 0, 'jamones', {y: 2.6, libre: true}); }},
      lenera: {w: [2, 3], d: [2, 3], tall: 2.7, peso: 3, tope: 1, arma: o => { o.cubre(-1, 'lena', 1.4); o.fondo(.2, 'lena'); o.pon(.3, .3, 'tocon'); o.lado(1, .3, 'herramientas', {trae: ['hacha']}); }},
      servicio: {w: [3, 4], d: [3, 3], tall: 2.8, peso: 4, tope: 2, arma: o => { for (const k of [-.75, 0, .75]) o.fondo(k, 'cama', {tint: '#8d8577'}); o.fondo(-.37, 'mesilla'); o.lado(1, .4, 'perchero'); o.lado(-1, .5, 'telarana', {y: 1.6}); }},
      trastero: {w: [3, 4], d: [3, 4], tall: 2.9, peso: 4, tope: 2, arma: o => { o.fondo(-.6, 'tapado', {w: 1.6, h: 1.5}); o.fondo(.4, 'tapado', {w: 1.1, h: .95}); o.lado(-1, .1, 'tapado', {w: 1.9, h: .9}); o.lado(1, -.3, 'biombo'); o.lado(1, .5, 'crate'); o.pon(.3, .2, 'alfombra', {w: 1.8, d: 1.3, libre: true}); o.fondo(0, 'tapiz', {y: 1}); }},
      lavadero: {w: [3, 3], d: [2, 3], tall: 2.7, peso: 2, tope: 1, arma: o => { o.fondo(-.5, 'tina'); o.fondo(.6, 'tinaja'); o.lado(1, 0, 'cubeta'); o.lado(-1, .2, 'canasta'); o.fondo(.1, 'cubeta'); }},
      celda: {w: [3, 3], d: [3, 3], tall: 2.7, peso: 3, tope: 1, arma: o => { o.par(2.1, -.5, 'reja', {w: 2.5, h: 2.66}); o.fondo(-.6, 'heno'); o.fondo(.5, 'cubeta'); o.fondo(0, 'huesos'); o.lado(1, .6, 'stool'); }},
      estudio: {w: [4, 5], d: [4, 5], tall: 3.2, arma: o => { o.pon(0, -.1, 'circulo', {libre: true}); for (const k of [-.72, .72]) o.fondo(k, 'estante', {trae: 'libros', w: 1.5}); o.fondo(0, 'altar'); for (const m of [-1, 1]) { o.lado(m, .05, 'estante', {trae: 'libros'}); o.pon(m * 1.7, 1.5, 'velas'); o.lado(m, .8, 'brasero'); } o.pon(1.75, -1.2, 'atril', {giro: 3}); }}
    },
    mina: {
      ...CRUCES,
      galerias: {dibujos: [['#######', '#..#..#', '#######'], ['#####', '#.#.#', '#####', '#.#.#', '#####']], tall: 2.8, peso: 4, tope: 2, arma: o => { o.borde('veta', 4); o.borde('escombro', 2); o.borde('crate', 1); o.borde('herramientas', 1, {trae: ['pico', 'pala']}); }},
      caverna: {dibujos: [['.####.', '######', '####..', '.#####', '..###.'], ['..###..', '.######', '#######', '####.##', '.##....']], tall: 4.6, peso: 4, tope: 2, arma: o => { o.borde('veta', 4, {s: 1.3}); o.borde('escombro', 3, {s: 1.3}); o.borde('hongos', 4); o.pon(0, 0, 'vagoneta', {carga: true}); }},
      patio: {dibujos: [['.###.', '#####', '#####', '#####', '.###.']], tall: 4, peso: 3, tope: 1, arma: o => { o.via(); for (const a of [-1, 1]) for (const b of [-1, 1]) o.pon(a * 2.7, b * 2.7, 'pilar', {h: o.alto, tint: '#8a7663'}); o.pon(2.2, .3, 'vagoneta', {giro: 1, carga: true}); o.borde('tablones', 2); o.borde('barrel', 2); o.borde('crate', 3); o.borde('brasero', 2); }},
      socavon: {dibujos: [['##...', '.##..', '..##.', '...##', '...#.'], ['#####', '#....', '####.', '...#.']], tall: 2.7, peso: 3, tope: 2, arma: o => { o.borde('veta', 3); o.borde('escombro', 2); o.borde('huesos', 1); }},
      bocamina: {w: [3, 3], d: [2, 3], tall: 3, arma: o => { o.fondo(-.6, 'herramientas', {trae: ['pico', 'pala']}); o.lado(1, 0, 'barrel'); o.lado(-1, .1, 'crate'); o.fondo(.7, 'brasero'); o.marcos(2); }},
      tajo: {w: [2, 2], d: [4, 6], tall: 2.8, peso: 4, tope: 3, arma: o => { o.marcos(1); o.via(); o.fondo(0, 'escombro'); o.lado(1, -.3, 'veta'); o.lado(-1, .3, 'veta'); }},
      frente: {w: [3, 4], d: [3, 4], tall: 3.2, peso: 5, tope: 3, arma: o => { for (const k of [-.6, .55]) o.fondo(k, 'veta', {s: 1.3}); o.lado(1, -.4, 'veta'); o.lado(-1, .2, 'escombro'); o.pon(.5, .4, 'carretilla', {giro: 1}); o.lado(1, .5, 'herramientas', {trae: ['pico']}); o.marcos(2); }},
      acopio: {w: [4, 5], d: [3, 4], tall: 3.2, peso: 4, tope: 1, arma: o => { o.via(); o.pon(0, -.6, 'vagoneta', {carga: true}); for (const k of [-.85, .85]) o.fondo(k, 'crate'); o.lado(-1, 0, 'tablones'); o.lado(1, .1, 'lena'); o.lado(1, -.6, 'barrel'); o.lado(-1, .7, 'costal'); o.marcos(2); }},
      barraca: {w: [3, 4], d: [3, 4], tall: 2.9, peso: 3, tope: 1, arma: o => { for (const k of [-.8, .8]) o.fondo(k, 'cama', {tint: '#7d6a4e'}); o.lado(1, .5, 'table'); o.lado(-1, .45, 'barrel'); o.pon(0, .5, 'fogata'); o.fondo(0, 'perchero'); o.marcos(2); }},
      taller: {w: [3, 4], d: [3, 3], tall: 3, peso: 2, tope: 1, arma: o => { o.fondo(-.5, 'banco_taller', {trae: ['hierro', 'caja']}); o.fondo(.5, 'herramientas', {trae: ['pico', 'martillo', 'pala']}); o.pon(.3, 0, 'yunque'); o.lado(-1, .2, 'rueda', {y: 0}); o.lado(1, .3, 'tablones'); o.marcos(2); }},
      derrumbe: {w: [3, 4], d: [3, 4], tall: 3.2, peso: 3, tope: 2, arma: o => { o.fondo(-.5, 'escombro', {s: 1.5}); o.fondo(.6, 'escombro', {s: 1.2}); o.lado(1, .2, 'escombro'); o.pon(-.6, .2, 'viga_caida'); o.pon(.3, .6, 'huesos'); }},
      veta_madre: {w: [5, 6], d: [5, 5], tall: 4.4, ocho: true, arma: o => { o.pon(0, -o.D * .35, 'veta', {s: 2.4, alto: 2.6}); for (const k of [-.6, .6]) o.fondo(k, 'veta', {s: 1.6}); for (const m of [-1, 1]) { o.lado(m, -.2, 'veta', {s: 1.4}); o.lado(m, .5, 'escombro'); o.pon(m * 2.2, 2.4, 'brasero'); } o.pon(-2.4, .4, 'vagoneta', {giro: 1}); }}
    }
  });

  /* Quién vive en cada lugar: peso por tramo de nivel (1-2, 3-4, 5 en adelante) sobre los renglones de fh-mundo-encuentros.
     Un renglón que no puede salir a ese nivel se salta solo. */
  const QUIEN = Object.freeze({
    cripta: {dueno: {huesos: [10, 7, 4], zombis: [8, 6, 4], culto: [5, 5, 4], carroneros: [0, 5, 6], sombras: [0, 5, 6], tumulario: [0, 0, 9]}, suelto: {esqueleto: [10, 8, 5], enjambre: [5, 3, 1], ciempies: [5, 4, 2], saqueadores: [5, 5, 3], sombra: [0, 5, 6], cieno: [3, 4, 4], gargola: [0, 0, 6]}},
    sotano: {dueno: {culto: [9, 8, 7], ratas: [7, 3, 1], bandidos: [6, 5, 4], zombis: [5, 5, 3], aranas: [4, 5, 5], sombras: [0, 7, 8], carroneros: [0, 3, 5]}, suelto: {enjambre: [9, 6, 3], ciempies: [6, 5, 3], esqueleto: [4, 4, 3], cieno: [3, 4, 4], mimico: [0, 5, 6], sombra: [0, 5, 6], saqueadores: [4, 3, 2]}},
    mina: {dueno: {kobolds: [10, 8, 4], goblins: [7, 6, 3], grimlocks: [5, 5, 4], duergar: [0, 6, 8], bandidos: [5, 4, 3], aranas: [4, 5, 5], orcos: [0, 4, 5], ogro: [0, 3, 6]}, suelto: {murcielagos: [9, 7, 4], oxido: [4, 7, 6], cieno: [4, 5, 4], estirges: [5, 4, 3], escarabajos: [7, 4, 2], manto: [0, 5, 5], gelatina: [0, 3, 5], xorn: [0, 0, 5]}}
  });
  const GRUPOS = {chica: [2, 3], mediana: [4, 5], grande: [6, 8]}, COFRES = {chica: 2, mediana: 3, grande: 5}, MAS = {chica: 1, mediana: 1.5, grande: 2};

  const tipoDe = t => { if (!Object.hasOwn(TIPOS, t)) throw new RangeError('Recinto desconocido: ' + t); return TIPOS[t]; };
  function sizeOf(tipo, seed) { const Z = tipoDe(tipo).sizes; let k = dice(seed ^ 0x5bd1e995)() * 100; for (const [id, v] of Object.entries(Z)) { k -= v.odds; if (k < 0) return id; } return 'chica'; }

  /* ───────── El trazo ─────────
     Crece sala por sala: escoge un módulo, lo pega con un pasillo a una que ya está y revisa que no toque a ninguna otra. Siempre queda una
     casilla maciza entre dos huecos que no se unen, así que ningún muro se comparte y nada queda encerrado. */
  function draft(tipo, seed, size) {
    const r = dice(seed), T = TIPOS[tipo], G = T.sizes[size], M = MODULOS[tipo], want = r.int(...G.rooms), cells = new Map(), rooms = [], links = [], get = (i, j) => cells.get(key(i, j)), piso = l => BASE + (G.levels - 1 - l) * DROP;
    const near = (i, j, ok) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const c = get(i + a, j + b); if (c && !ok(c)) return true; } return false; }, solo = () => false;
    // Las casillas de una sala que entra por «to» hacia «e»: n de ancho, m de fondo, con la puerta en la columna o.
    function planta(mod, to, e, n, m, o, dib) { const s = [-e[1], e[0]], out = []; for (let v = 0; v < m; v++) for (let u = 0; u < n; u++) if (dib ? dib[m - 1 - v][u] === '#' : !(mod.ocho && (u === 0 || u === n - 1) && (v === 0 || v === m - 1))) out.push([to[0] + e[0] * v + s[0] * (u - o), to[1] + e[1] * v + s[1] * (u - o)]); return out; }
    // El tamaño que toca y la columna de su puerta: al centro casi siempre, para que la sala se lea de un vistazo.
    function molde(mod) {
      if (!mod.dibujos) { const n = r.int(...mod.w), m = r.int(...mod.d); return {n, m, o: mod.ocho || r() < .6 ? floor(n / 2) : r.int(0, n - 1)}; }
      let dib = r.one(mod.dibujos); if (r() < .5) dib = dib.map(l => [...l].reverse().join('')); const n = dib[0].length, m = dib.length, pies = [...dib[m - 1]].flatMap((c, k) => c === '#' ? [k] : []); return {n, m, dib, o: r() < .5 ? pies.reduce((a, b) => abs(b - (n - 1) / 2) < abs(a - (n - 1) / 2) ? b : a) : r.one(pies)};
    }
    function open(id, level, tiles, e, to, from, n, m) {
      const mod = M[id], f = piso(level), I = tiles.map(t => t[0]), J = tiles.map(t => t[1]), room = {id: rooms.length, mod: id, level, from, tiles, e, to, ancho: n, hondo: m, tall: mod.tall ?? T.hall, ...(mod.paso && {paso: true}), f, x0: min(...I), z0: min(...J), x1: max(...I) + 1, z1: max(...J) + 1, doors: []};
      for (const [i, j] of tiles) cells.set(key(i, j), {i, j, f, c: f + room.tall, room: room.id, ...(mod.paso && {paso: true})}); rooms.push(room); return room;
    }
    // La entrada: la sala queda hacia −z y la boca sale hacia +z. A la cripta y al sótano se baja por una escalera; a la mina se entra derecho.
    { const mod = M[T.entrada], n = r.int(...mod.w), m = r.int(...mod.d), o = floor(n / 2), q = open(T.entrada, 0, planta(mod, [0, -1], [0, -1], n, m, o), [0, -1], [0, -1], null, n, m), f = piso(0), baja = tipo !== 'mina', k0 = baja ? 3 : 1;
      q.doors.push({k: [0, -1], d: [0, 1]}); for (let k = 0; k < k0 + 2; k++) { const a = baja ? min(3, k) * DROP / 3 : 0, b = baja ? min(3, k + 1) * DROP / 3 : 0; cells.set(key(0, k), {i: 0, j: k, f: f + (a + b) / 2, c: f + b + T.hall, mouth: k, ...(baja && k < 3 && {way: 'escalera', d: [0, 1], a: f + a, b: f + b})}); } }
    const boca = cells.size - rooms[0].tiles.length;
    // Un pasillo: derecho o con una vuelta. null si toca algo que no sea la sala de donde sale.
    function trail(from, d, L1, turn, L2, home) { const path = []; let [i, j] = from, [a, b] = d; for (let k = 0; k < L1 + L2; k++) { if (k === L1) [a, b] = [-b * turn, a * turn]; i += a; j += b; if (get(i, j) || near(i, j, k ? solo : c => c.room === home)) return null; path.push([i, j]); } return {path, e: [a, b]}; }
    function dig(path, tag, f, way, high) { path.forEach(([i, j], k) => cells.set(key(i, j), {i, j, f, c: f + T.hall, ...tag})); }
    const orilla = p => p.tiles.flatMap(k => DIRS.filter(d => !get(k[0] + d[0], k[1] + d[1])).map(d => [k, d]));
    function attach(id, deep = false, only = null) {
      const mod = M[id]; let best = null, found = 0;
      for (let t = 0; t < 160 && found < 6; t++) {
        const list = only || (r() < .45 ? rooms.slice(-3) : rooms), p = r.one(list); if (deep && p.level + 1 >= G.levels) continue;
        const way = deep ? r.one(T.bajan) : 'libre', lados = orilla(p); if (!lados.length) continue;
        // Las puertas caen al centro de su muro casi siempre: así la sala se lee de un vistazo.
        const mid = ([k, d]) => { const q = [(p.x0 + p.x1 - 1) / 2, (p.z0 + p.z1 - 1) / 2]; return abs(d[0] ? k[1] - q[1] : k[0] - q[0]); }, [from, d] = r() < .7 ? r.mix(lados).sort((a, b) => mid(a) - mid(b))[floor(r() * 3) % lados.length] : r.one(lados);
        const turn = !deep && r() < .4 ? r.one([-1, 1]) : 0, w = deep ? trail(from, d, way === 'tiro' ? r.int(3, 4) : r.int(3, 5), 0, 0, p.id) : trail(from, d, turn ? r.int(2, 3) : r.int(1, 4), turn, turn ? r.int(2, 3) : 0, p.id); if (!w) continue;
        const end = w.path[w.path.length - 1], to = [end[0] + w.e[0], end[1] + w.e[1]], {n, m, o, dib} = molde(mod), tiles = planta(mod, to, w.e, n, m, o, dib), mine = new Set(w.path.map(String));
        if (tiles.some(([i, j]) => get(i, j) || mine.has(key(i, j)) || near(i, j, solo) || w.path.slice(0, -1).some(([a, b]) => max(abs(a - i), abs(b - j)) < 2))) continue;
        const pull = tiles.reduce((a, [i, j]) => a + abs(i) + abs(j + 3), 0) / tiles.length + r() * 4; found++; if (!best || pull < best.pull) best = {pull, p, way, from, d, w, to, tiles, n, m};
      }
      if (!best) return null; const {p, way, from, d, w, to, tiles, n, m} = best, level = p.level + (deep ? 1 : 0), hi = piso(p.level), lo = piso(level), len = w.path.length, link = {id: links.length, kind: way, a: p.id, b: rooms.length, from, d, e: w.e, tunnel: w.path, to};
      dig(w.path, {link: link.id}, hi);
      if (way === 'escalera') { const s0 = len > 3 ? 1 : 0; w.path.forEach(([i, j], k) => { const c = get(i, j), u = k - s0; if (u >= 3) { c.f = lo; c.c = lo + T.hall; } else if (u >= 0) { const a = hi - u * DROP / 3, b = a - DROP / 3; Object.assign(c, {f: (a + b) / 2, c: a + T.hall, way, d, a, b}); } }); }
      if (way === 'tiro') { const s0 = 1; w.path.forEach(([i, j], k) => { const c = get(i, j); if (k > s0) { c.f = lo; c.c = lo + T.hall; } if (k === s0) Object.assign(c, {f: lo, c: hi + T.hall, way, d, a: hi, b: lo, shaft: true}); }); }
      const q = open(id, level, tiles, w.e, to, p.id, n, m); p.doors.push({k: from, d, link: link.id}); q.doors.push({k: to, d: [-w.e[0], -w.e[1]], link: link.id}); link.leaf = way === 'libre' && r() * 10 < T.puerta ? (p.paso ? q.paso ? null : 1 : q.paso || r() < .5 ? 0 : 1) : null; links.push(link); return q;
    }
    // Qué módulos tocan, según su peso y sin pasar de su tope. De vez en cuando sale un cruce: de ahí nacen las vueltas y los callejones.
    const veces = {}, salas = () => rooms.filter(q => !q.paso).length, next = paso => { const l = Object.entries(M).filter(([id, v]) => v.peso && !!v.paso === paso && (paso || (veces[id] || 0) < ceil(v.tope * MAS[size]))), peso = ([id, v]) => v.peso / (1 + (veces[id] || 0) * 2); let k = r() * l.reduce((a, e) => a + peso(e), 0); for (const e of l) { k -= peso(e); if (k < 0) return e[0]; } return l[0][0]; };
    // Los pisos se reparten las salas: cuando uno ya tiene las suyas, la siguiente baja.
    const cuota = (want - 1) / G.levels; let cruces = 0;
    for (let t = 0; salas() < want - 1 && t < want * 9; t++) {
      const low = max(...rooms.map(q => q.level)), toca = low + 1 < G.levels && salas() >= round((low + 1) * cuota), deep = toca || low + 1 < G.levels && low > 0 && r() < .08, paso = !deep && cruces < want * .55 && r() < .34, id = next(paso);
      if (attach(id, deep, toca ? rooms.filter(q => q.level === low) : r() < .8 ? rooms.filter(q => q.level === low).slice(-8) : null)) { veces[id] = (veces[id] || 0) + 1; if (paso) cruces++; }
    }
    // La última sala va hasta el fondo: la más lejana del piso más bajo que la deje entrar.
    const depth = [0]; for (const q of rooms.slice(1)) depth[q.id] = depth[q.from] + 1; const low = max(...rooms.map(q => q.level)), lejos = rooms.filter(q => q.id && q.level === low).sort((a, b) => depth[b.id] - depth[a.id]);
    let fin = null; for (const q of lejos) if ((fin = attach(T.fondo, false, [q]))) break; if (fin) depth[fin.id] = depth[fin.from] + 1;
    // Atajos: dos salas del mismo piso que no se tocan y quedan frente a frente.
    const tied = (a, b) => links.some(l => l.a === a && l.b === b || l.b === a && l.a === b); let loops = 0;
    for (let t = 0; t < 900 && loops < G.loops; t++) {
      const p = r.one(rooms.filter(q => q !== fin)), lados = orilla(p); if (!lados.length) continue; const [from, d] = r.one(lados), path = []; let [i, j] = from, [a, b] = d, hit = null; const giro = r() < .6 ? r.int(1, 7) : 99, turn = r.one([-1, 1]);
      for (let k = 0; k < 11; k++) { if (k === giro) [a, b] = [-b * turn, a * turn]; i += a; j += b; const c = get(i, j); if (c) { if (path.length > 1 && c.room !== undefined && c.room !== p.id && rooms[c.room] !== fin && rooms[c.room].level === p.level && !tied(p.id, c.room) && k !== giro) hit = [[i, j], rooms[c.room]]; break; } path.push([i, j]); }
      if (!hit || path.some(([x, z], k) => near(x, z, c => k === 0 && c.room === p.id || k === path.length - 1 && c.room === hit[1].id) || path.some(([u, v], n) => n < k - 2 && max(abs(u - x), abs(v - z)) < 2))) continue;
      const link = {id: links.length, kind: 'libre', a: p.id, b: hit[1].id, from, d, e: [a, b], tunnel: path, to: hit[0], loop: true, leaf: null}; dig(path, {link: link.id}, p.f); p.doors.push({k: from, d, link: link.id}); hit[1].doors.push({k: hit[0], d: [-a, -b], link: link.id}); links.push(link); loops++;
    }
    return {tipo, seed, size, cells: [...cells.values()], rooms, links, boca, fin: fin?.id ?? null, depth, loops, levels: G.levels, want};
  }
  // De varios trazos de la misma semilla, el primero completo: todas sus salas, su fondo, sus pisos y sus atajos.
  function generate({tipo, seed, size}) {
    const T = tipoDe(tipo); size ||= sizeOf(tipo, seed); if (!Number.isSafeInteger(seed) || !Object.hasOwn(T.sizes, size)) throw new RangeError('Recinto inválido');
    const G = T.sizes[size], lack = p => max(0, p.want - p.rooms.filter(q => !q.paso).length) * 2 + (p.fin === null ? 50 : 0) + (G.levels - new Set(p.rooms.map(q => q.level)).size) * 5 + max(0, G.loops - p.loops); let best = null, least = 1e9;
    for (let k = 0; k < 40 && least > 0; k++) { const p = draft(tipo, (seed ^ Math.imul(k, 0x9e3779b1)) >>> 0, size), v = lack(p); if (v < least) { best = p; least = v; } }
    return {...best, seed};
  }

  /* ───────── Los muebles ─────────
     Cada mueble se mide solo, con las mismas piezas sólidas que pondrá el juego. Así un mueble nuevo no necesita apuntar su tamaño. */
  const medidas = new Map();
  function medida(kind, more) {
    const {giro, sep, libre, sobre, ...o} = more, k = kind + JSON.stringify(o); if (medidas.has(k)) return medidas.get(k);
    const l = L.things[kind]({...o, x: 0, z: 0, y: 0, yaw: 0, seed: o.seed || 1}), caja = list => list.length ? {x0: even(min(...list.map(s => s.lo[0]))), x1: even(max(...list.map(s => s.hi[0]))), z0: even(min(...list.map(s => s.lo[2]))), z1: even(max(...list.map(s => s.hi[2]))), h: even(max(...list.map(s => s.hi[1])))} : null, v = {todo: caja(l), duro: caja(l.filter(s => !s.ghost))};
    if (medidas.size > 600) medidas.clear(); medidas.set(k, v); return v;
  }
  // Cuartos de vuelta exactos, sin seno ni coseno.
  const gira = (a, b, q) => [[a, b], [b, -a], [-a, -b], [-b, a]][(q % 4 + 4) % 4], QUIET = new Set(['huesos', 'telarana', 'circulo', 'alfombra', 'llamas', 'tapiz', 'jamones', 'tarima']);
  function amuebla(q, P, r, X, Z, things) {
    const e = q.e, q0 = e[1] === -1 ? 0 : e[0] === -1 ? 1 : e[1] === 1 ? 2 : 3, cx = (X(q.x0) + X(q.x1)) / 2, cz = (Z(q.z0) + Z(q.z1)) / 2, W = q.ancho * S / 2, D = q.hondo * S / 2, own = new Set(q.tiles.map(String)), used = [], solid = [], y = q.f;
    const world = (a, b) => { const [u, v] = gira(a, b, q0); return [cx + u, cz + v]; }, tile = (x, z) => own.has(key(floor((x - X(0)) / S + 1e-6), floor((z - Z(0)) / S + 1e-6)));
    // El paso de cada puerta: un hueco de 1.7 m de ancho que entra 1.5 m. Nadie pone nada ahí.
    const pasos = q.doors.map(o => { const x = X(o.k[0] + .5) + o.d[0] * S / 2, z = Z(o.k[1] + .5) + o.d[1] * S / 2, u = o.d; return {x0: min(x, x - u[0] * 1.5) - (u[0] ? 0 : .85), x1: max(x, x - u[0] * 1.5) + (u[0] ? 0 : .85), z0: min(z, z - u[1] * 1.5) - (u[1] ? 0 : .85), z1: max(z, z - u[1] * 1.5) + (u[1] ? 0 : .85), in: [x - u[0] * .7, z - u[1] * .7]}; });
    const choca = (a, b, m = 0) => a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.z0 < b.z1 + m && a.z1 > b.z0 - m, cajaEn = (m, x, z, g) => { const p = [[m.x0, m.z0], [m.x1, m.z0], [m.x1, m.z1], [m.x0, m.z1]].map(([a, b]) => gira(a, b, g)); return {x0: x + min(...p.map(v => v[0])), x1: x + max(...p.map(v => v[0])), z0: z + min(...p.map(v => v[1])), z1: z + max(...p.map(v => v[1]))}; };
    // ¿De la primera puerta se sigue llegando a las demás? Se tantea el piso cada 30 cm con el ancho de un cuerpo.
    const camina = list => { const bad = (x, z) => ![-.34, .34].every(a => [-.34, .34].every(b => tile(x + a, z + b))) || list.some(s => x > s.x0 - .34 && x < s.x1 + .34 && z > s.z0 - .34 && z < s.z1 + .34), h = .3, o = pasos[0].in, seen = new Set(['0,0']), go = [[0, 0]], left = pasos.slice(1).map(p => p.in), pend = new Set(left); if (bad(...o)) return null;
      for (let n = 0; n < go.length; n++) { const [a, b] = go[n], x = o[0] + a * h, z = o[1] + b * h; for (const p of pend) if (abs(p[0] - x) < .4 && abs(p[1] - z) < .4) pend.delete(p); for (const [u, v] of DIRS) { const k = key(a + u, b + v); if (!seen.has(k) && !bad(x + u * h, z + v * h)) { seen.add(k); go.push([a + u, b + v]); } } } return pend.size ? null : go.map(([a, b]) => [o[0] + a * h, o[1] + b * h]); };
    const pon = (a, b, kind, more = {}) => en(...world(a, b), q0 + (more.giro || 0), kind, more);
    function en(x, z, g, kind, more) {
      const {giro, sep, libre, sobre, y: dy = 0, ...rest} = more, m = medida(kind, more), box = cajaEn(m.todo, x, z, g), quiet = QUIET.has(kind) || libre;
      if (![[box.x0, box.z0], [box.x1, box.z0], [box.x1, box.z1], [box.x0, box.z1]].every(([u, v]) => tile(u + (cx - u > 0 ? .03 : -.03), v + (cz - v > 0 ? .03 : -.03)))) return false;
      if (!(kind === 'llamas' || kind === 'jamones') && (pasos.some(p => choca(box, p)) || !sobre && used.some(u => choca(box, u, quiet ? -.1 : .04)))) { if (!libre) return false; if (used.some(u => choca(box, u))) return false; }
      if (m.duro && m.duro.h > .35) { const s = cajaEn(m.duro, x, z, g); if (!camina([...solid, s])) return false; solid.push(s); } if (!quiet) used.push(box);
      const own = rest.seed || 1 + floor(r() * 98); things.push({kind, ...rest, x: even(x), z: even(z), y: even(y + dy), yaw: [0, PI / 2, PI, -PI / 2][(g % 4 + 4) % 4], seed: own}); return true;
    }
    // Contra un muro: el respaldo (−z del mueble) queda pegado.
    const fondo = (k, kind, more = {}) => { const m = medida(kind, more).todo, lim = W - max(-m.x0, m.x1) - .06; return pon(max(-lim, min(lim, k * W)), -D - m.z0 + .04 + (more.sep || 0), kind, more); };
    const lado = (s, k, kind, more = {}) => { const m = medida(kind, more).todo, lim = D - max(-m.x0, m.x1) - .06; return pon(s * (W + m.z0 - .04 - (more.sep || 0)), max(-lim, min(lim, k * D)), kind, {...more, giro: s < 0 ? 1 : 3}); };
    const cubre = (s, kind, largo, more = {}) => { const n = floor((D * 2 - .1) / largo); for (let i = 0; i < n; i++) lado(s, n > 1 ? (i - (n - 1) / 2) * largo / D : 0, kind, more); };
    // Lo mismo para cualquier forma: cada lado de casilla que da a muro puede llevar uno.
    const filos = q.tiles.flatMap(([i, j]) => DIRS.filter(d => !own.has(key(i + d[0], j + d[1]))).map(d => [X(i + .5), Z(j + .5), d])), borde = (kind, n, more = {}) => { const m = medida(kind, more).todo, hondo = S / 2 + m.z0 - .04 - (more.sep || 0); let van = 0; for (const [x, z, d] of r.mix(filos)) { if (van >= n) break; if (en(x + d[0] * hondo, z + d[1] * hondo, d[0] ? (d[0] < 0 ? 1 : 3) : d[1] < 0 ? 0 : 2, kind, more)) van++; } return van; };
    const par = (a, b, kind, more) => { const n = things.length, u = used.length, v = solid.length; if (pon(-a, b, kind, more) && pon(a, b, kind, more)) return true; things.length = n; used.length = u; solid.length = v; return false; };
    // Mina: marcos de madera que sostienen el techo, y la vía por el centro. No estorban el paso.
    const marcos = n => { for (let k = 1; k < q.hondo; k += n) { const z = D - k * S; for (const o of [-1, 1]) { const [x0, z0] = world(o * (W - .14), z); if (pasos.some(p => x0 > p.x0 - .15 && x0 < p.x1 + .15 && z0 > p.z0 - .15 && z0 < p.z1 + .15)) return; } const [x, zz] = world(0, z); things.push({kind: 'puntal', x: even(x), z: even(zz), y, yaw: q0 % 2 ? PI / 2 : 0, w: W * 2, h: q.tall, seed: 1 + floor(r() * 98)}); for (const o of [-1, 1]) { const [a, b] = world(o * (W - .12), z); solid.push({x0: a - .12, x1: a + .12, z0: b - .12, z1: b + .12}); used.push({x0: a - .12, x1: a + .12, z0: b - .12, z1: b + .12}); } } };
    const via = () => { const o = q.doors[0], [dx] = gira(X(o.k[0] + .5) - cx, Z(o.k[1] + .5) - cz, -q0), a = world(dx, D), b = world(dx, -D + 1.1); things.push({kind: 'riel', a: a.map(even), b: b.map(even), x: 0, z: 0, y}); };
    MODULOS[P.tipo][q.mod].arma?.({W, D, alto: q.tall, r, pon, fondo, lado, cubre, borde, par, marcos, via});
    // Dónde se para la gente y dónde va un cofre: piso al que se llega, lejos de las puertas y de los muebles.
    const suelo = (camina(solid) || []).filter((_, n) => n % 2 === 0), toma = [], sitios = (n, hueco, lejos = 1.5, tope = 1.6) => { const o = pasos[0].in, d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, ok = suelo.filter(([x, z]) => [-hueco, hueco].every(a => [-hueco, hueco].every(b => tile(x + a, z + b))) && !used.some(s => x > s.x0 - hueco && x < s.x1 + hueco && z > s.z0 - hueco && z < s.z1 + hueco) && !solid.some(s => x > s.x0 - hueco && x < s.x1 + hueco && z > s.z0 - hueco && z < s.z1 + hueco) && pasos.every(p => d2(p.in, [x, z]) > lejos * lejos)).sort((a, b) => d2(b, o) - d2(a, o)), out = []; for (const p of ok) { if (out.length >= n) break; if (toma.every(t => d2(t, p) > tope * tope)) { toma.push(p); out.push({at: p.map(even), y: even(y), yaw: Math.atan2(o[0] - p[0], o[1] - p[1])}); } } return out; };
    // Un cofre ocupa piso: si tapa el paso, se busca otro sitio.
    const cofre = () => { for (let k = 0; k < 12; k++) { const s = sitios(1, .5, 1.3, 1.1)[0]; if (!s) return null; const b = {x0: s.at[0] - .5, x1: s.at[0] + .5, z0: s.at[1] - .5, z1: s.at[1] + .5}; if (camina([...solid, b])) { solid.push(b); used.push(b); return s; } } return null; };
    return {sitios, cofre, out: pasos[0].in.map(even), libres: () => suelo.filter(([x, z]) => [-.9, .9].every(a => [-.9, .9].every(b => tile(x + a, z + b)))).map(([x, z]) => [even(x), even(z), y]), pon, fondo};
  }

  // Un renglón al azar según quién vive en este lugar.
  function tira(r, tipo, clase, o) { const t = E.tier(o.level), w = QUIEN[tipo][clase], l = E.chances(clase === 'dueno' ? 'cueva' : 'suelto', o).filter(e => w[e.id]?.[t]); let k = r() * l.reduce((a, e) => a + w[e.id][t], 0); const e = l.find(e => (k -= w[e.id][t]) < 0) || l[0]; return E.made(r, e, t); }
  function gente(P, r, level, cuartos) {
    const people = [], encounters = [], lairs = [], [a, b] = GRUPOS[P.size], want = r.int(a, b), fin = P.rooms[P.fin], rest = r.mix(P.rooms.slice(1).filter(q => q !== fin && !q.paso)); let owner = null;
    for (const q of [fin, ...rest]) {
      if (encounters.length >= want) break; const C = cuartos[q.id]; let found = null, spots = [];
      for (let t = 0; t < 12 && !spots.length; t++) { found = !owner ? tira(r, P.tipo, 'dueno', {level}) : r() < .55 ? E.again(r, {id: owner.id}, {level}) : tira(r, P.tipo, 'suelto', {level}); if (!found?.crew.length) continue; const ancho = found.crew.some(v => v.wide), alto = max(0, ...found.crew.map(v => v.tall || 0)); if (alto > q.tall - .2) continue; spots = C.sitios(found.crew.length, ancho ? 1.5 : .45, ancho ? 2.4 : 1.6, ancho ? 3.2 : 1.5); }
      if (!spots.length) continue; owner ||= found; const list = found.crew, id = 'sala-' + q.id, at = spots.map(s => s.at), mid = [0, 1].map(n => at.reduce((u, v) => u + v[n], 0) / at.length); let xp = 0;
      spots.forEach((s, n) => { const {being, name} = list[n], pid = id + '-' + n, many = list.filter(v => v.name === name); xp += list[n].xp; people.push({id: pid, name: many.length > 1 && spots.length > 1 ? `${name} ${many.indexOf(list[n]) + 1}` : name, oficio: name, beingId: being, seed: `${P.tipo}-${P.seed}-${pid}`, foe: id, stream: true, bent: {codicia: 1, sana: 1, miedo: 1}, stats: [[1, being]], at: s.at, y: s.y, yaw: s.yaw, sheet: {str: 12, dex: 12}, dc: 13, darkvision: 18.3, ...(E.BEASTS.has(being) && {beast: true}), ...(E.LURKERS[being] && {lurk: true}), ...(list[n].wide && {den: C.libres()})}); });
      encounters.push({id, name: found.name, at: mid, r: 9, purse: found.loot.coins ? round(xp * r.int(...found.loot.coins)) : 0, loot: {}, lead: id + '-0', size: spots.length, wild: true, home: C.out, ...(E.LURKERS[list[0].being] && {lurk: E.LURKERS[list[0].being]}), won: 'La sala quedó en silencio.'}); lairs.push({room: q, found});
    }
    return {owner, people, encounters, lairs};
  }

  // La ficha de lugar, con la misma forma que la de una cueva.
  function place({tipo, seed, size, id, zone = 'templado', climateLocal = null, level = 1, done = []} = {}) {
    const P = generate({tipo, seed, size}), T = TIPOS[tipo], r = dice(seed ^ 0x2545f491), R2 = dice(seed ^ 0x1b873593), over = new Set(done), I = P.cells.map(c => c.i), J = P.cells.map(c => c.j), i0 = min(...I), j0 = min(...J), i1 = max(...I) + 1, j1 = max(...J) + 1, mid = [(i0 + i1) / 2, (j0 + j1) / 2], X = i => even((i - mid[0]) * S), Z = j => even((j - mid[1]) * S), at = ([i, j]) => [X(i + .5), Z(j + .5)], land = 2 * ceil(max(i1 - i0, j1 - j0) * S / 2 + 16), things = [], estilo = dice(seed ^ 0x7f4a7c15).int(0, ESTILOS[tipo].length - 1), map = new Map(P.cells.map(c => [key(c.i, c.j), c]));
    const tono = ESTILOS[tipo][estilo], sello = {estilo: [tipo, estilo]};
    // La obra: una pieza por sala y una por pasillo, para que la vista no dibuje lo que queda detrás de un muro.
    for (const part of new Set(P.cells.map(parte))) things.push({kind: 'recinto', id: 'recinto-' + part, hueco: true, x: X(0), z: Z(0), y: 0, s: S, seed: 1 + seed % 9973, cells: P.cells, part, ...sello});
    // Los marcos de cada paso. Con puerta, el hueco es del ancho de la hoja.
    const marco = (k, d, leaf, tall, f) => { const [x, z] = at(k), px = even(x + d[0] * (S / 2 + .2)), pz = even(z + d[1] * (S / 2 + .2)), yaw = d[0] ? PI / 2 : 0; things.push({kind: 'umbral', x: px, z: pz, y: f, yaw, w: leaf ? 1.14 : tipo === 'mina' ? 1.9 : 1.6, h: leaf ? 2.1 : 2.25, alto: T.hall, ...sello}); if (leaf) things.push({kind: 'puerta', x: px, z: pz, y: f, yaw, w: 1.1, h: 2.1, tint: tipo === 'cripta' ? '#4f3b2c' : '#6b4a32'}); };
    for (const l of P.links) { const e = [-l.e[0], -l.e[1]]; if (!P.rooms[l.a].paso) marco(l.from, l.d, l.leaf === 0, 0, P.rooms[l.a].f); if (!P.rooms[l.b].paso) marco(l.to, e, l.leaf === 1, 0, P.rooms[l.b].f); } marco([0, -1], [0, 1], false, 0, P.rooms[0].f);
    // Pasillos: la escalera de mano de cada tiro, las vías de la mina y los marcos que sostienen su techo.
    for (const l of P.links) { for (const k of l.tunnel) { const c = map.get(key(...k)); if (c.shaft) { const [x, z] = at(k); things.push({kind: 'ladder', x: even(x - c.d[0] * (S / 2 - .1)), z: even(z - c.d[1] * (S / 2 - .1)), y: c.b, h: even(c.a - c.b), w: .6, rails: .9, yaw: Math.atan2(-c.d[0], -c.d[1])}); } }
      if (tipo === 'mina' && l.kind === 'libre') { let a = 0; const all = l.tunnel, dir = k => k ? [all[k][0] - all[k - 1][0], all[k][1] - all[k - 1][1]] : l.d; for (let k = 1; k <= all.length; k++) if (k === all.length || String(dir(k)) !== String(dir(a))) { const d = dir(a), p = at(all[a]), q = at(all[k - 1]); if (r() < .8) things.push({kind: 'riel', a: [even(p[0] - d[0] * S / 2), even(p[1] - d[1] * S / 2)], b: [even(q[0] + d[0] * S / 2), even(q[1] + d[1] * S / 2)], x: 0, z: 0, y: P.rooms[l.a].f}); a = k; } }
      if (tipo !== 'sotano') l.tunnel.forEach((k, n) => { const c = map.get(key(...k)); if (c.way || n % 2 === 0 || n === l.tunnel.length - 1) return; const b = l.tunnel[n - 1], d = [k[0] - b[0], k[1] - b[1]], [x, z] = at(k); if (map.get(key(...b)).f !== c.f) return; things.push({kind: 'puntal', x, z, y: c.f, yaw: d[0] ? PI / 2 : 0, w: S, h: c.c - c.f, seed: 1 + floor(r() * 98), ...sello}); }); }
    const cuartos = P.rooms.map(q => amuebla(q, P, r, X, Z, things)), pack = gente(P, R2, level, cuartos), chests = [];
    const guarda = (cid, s, loot, look) => { if (!s) return false; chests.push({id: cid, x: s.at[0], z: s.at[1], y: s.y, ...loot, look}); if (look === 'baul') things.push({kind: 'baul', id: cid, x: s.at[0], z: s.at[1], y: s.y, yaw: s.yaw}); else things.push({kind: 'costal', id: cid, x: s.at[0], z: s.at[1], y: s.y, yaw: s.yaw}, {kind: 'huesos', id: cid + '-huesos', x: s.at[0], z: s.at[1], y: s.y, yaw: s.yaw, seed: 1 + R2.int(0, 98)}); return true; };
    // El mejor cofre queda con quien manda; los demás, en salas sin gente: se ganan explorando.
    const casa = pack.lairs[0]; if (casa) guarda('cofre-' + casa.room.id, cuartos[casa.room.id].cofre(), E.treasure(R2, casa.found, {size: P.size, last: true}), casa.found.loot.chest ? 'baul' : 'restos');
    for (const q of R2.mix(P.rooms.slice(1).filter(q => (!q.paso || q.doors.length < 2) && !pack.lairs.some(l => l.room === q)))) { if (chests.length > COFRES[P.size]) break; guarda('cofre-' + q.id, cuartos[q.id].cofre(), E.treasure(R2, R2() < .5 ? E.fallen : E.lost, {size: P.size}), 'restos'); }
    for (const {room, found} of pack.lairs) for (const k of found.signs.slice(0, 1)) if (k === 'huesos' || k === 'hongos') { const s = cuartos[room.id].sitios(1, .3, 1, .8)[0]; if (s) things.push({kind: k, x: s.at[0], z: s.at[1], y: s.y, yaw: 0, seed: 1 + floor(r() * 98)}); }
    const last = P.boca - 1, from = at([0, last - 1]), [ex, ez] = at([0, last]), y = map.get(key(0, last)).f; things.push({kind: 'claro', x: ex, z: even(ez + S / 2 - .06), y, w: S - .5, h: T.hall - .2});
    const hints = P.links.filter(l => DICE[l.kind]).map(l => { const c = l.tunnel.map(k => map.get(key(...k))).find(c => c.way === l.kind); return {kind: l.kind, say: DICE[l.kind], ends: [at([c.i - c.d[0], c.j - c.d[1]])], y: c.a}; }), cells = P.cells.map(c => ({x: X(c.i), z: Z(c.j), ...c}));
    return {
      id: id || `${tipo}-${seed}`, name: T.label, zone, ...(climateLocal && {climateLocal}), refuge: {at: at([0, max(0, last - 2)]), y: map.get(key(0, max(0, last - 2))).f, yaw: 0, name: T.boca}, encounters: pack.encounters.filter(e => !over.has(e.id)),
      cave: {seed, tipo, size: P.size, salir: T.salir, band: pack.owner?.id || null, chests: chests.filter(c => !over.has(c.id)), rooms: P.rooms.filter(q => !q.paso).length, levels: new Set(P.rooms.map(q => q.level)).size, cellar: false, high: even(max(...P.cells.map(c => c.c))), exit: {x: ex, z: ez, half: S / 2}, hints, pits: []},
      land: {size: land, step: 1, seed: 1 + seed % 997, wave: 0, marks: [{kind: 'llano', x: 0, z: 0, w: land * 1.2, d: land * 1.2, y: 0, path: 1}]},
      things, people: pack.people.filter(p => !over.has(p.foe)), spots: {}, shops: {}, signs: [], routeExits: [], spawn: from, spawnY: y, yaw: PI, plan: P, cells
    };
  }
  /* «cripta-1234», «mina-77-grande»: un recinto por su nombre. null si no es uno. */
  function from(name) { const m = /^(cripta|sotano|mina)-(\d{1,10})(?:-(chica|mediana|grande))?$/.exec(name || ''); return m ? place({tipo: m[1], seed: +m[2] >>> 0, ...(m[3] && {size: m[3]})}) : null; }

  /* ───────── Las piezas ───────── */
  const M_ = ([mat, tint], more) => ({mat, tint, ...more}), tinte = (hex, k) => '#' + [1, 3, 5].map(i => max(0, min(255, round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
  const local = o => { const yaw = o.yaw || 0, y = o.y || 0, P = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [o.x + u, o.z + v]; }; return {P, y, caja: (a, h, b, w, t, d, more) => { const p = P(a, b); return F.box(p[0], y + h, p[1], w, t, d, yaw, more); }, palo: (p, q, w, more, h = w) => { const A = P(p[0], p[2]), B = P(q[0], q[2]); return F.beam([A[0], y + p[1], A[1]], [B[0], y + q[1], B[1]], w, h, more); }, poste: (a, h, b, rad, t, more, n = 8, top = rad) => { const p = P(a, b); return F.post(p[0], y + h, p[1], rad, t, more, n, top); }, pena: (a, h, b, rad, seed, more, f = .8, g = .7) => { const p = P(a, b); return F.rock(p[0], y + h, p[1], rad, seed, more, f, g); }}; };
  const CAL = ['#e6dec8', '#d8cfb6', '#cfc5aa'], MAD = {mat: 'madera', tint: '#7c5c3e'}, FIERRO = {mat: 'madera', tint: '#3b3a40'}, g = (o, k) => ({...o, ghost: true, ...k});
  const piezas = {
    /* La obra de un pedazo. Casillas iguales y seguidas se funden en una sola losa y un solo muro: menos piezas para el teléfono. */
    recinto: ({x, z, y = 0, s = S, cells, part, estilo, seed = 1}) => {
      const open = new Map(cells.map(c => [key(c.i, c.j), c])), get = (i, j) => open.get(key(i, j)), T = ESTILOS[estilo[0]][estilo[1]], mina = estilo[0] === 'mina', cripta = estilo[0] === 'cripta', out = [], mine = cells.filter(c => parte(c) === part), G = .34, X = i => x + i * s, Z = j => z + j * s;
      const losa = (i0, j0, i1, j1, y0, y1, more) => out.push(F.prism([[X(i0), Z(j0)], [X(i1), Z(j0)], [X(i1), Z(j1)], [X(i0), Z(j1)]], y + y0, y + y1, more));
      const lowest = c => min(c.f - .4, ...DIRS.map(d => get(c.i + d[0], c.j + d[1])).filter(Boolean).map(q => (q.way === 'escalera' ? min(q.a, q.b) : q.f) - .1)), highest = c => max(c.c + .2, ...DIRS.map(d => get(c.i + d[0], c.j + d[1])?.c ?? -9).map(v => v + .1));
      // Pisos y techos: rectángulos lo más grandes que se pueda.
      for (const [what, k_, slab] of [['f', c => c.way === 'escalera' ? null : [c.room ?? 'p' + (c.link ?? 'b'), even(c.f), even(lowest(c))].join(), (c, i1, j1) => losa(c.i, c.j, i1, j1, lowest(c), c.f, M_(T.piso, {obra: true, ink: false, tint: tinte(T.piso[1], .94 + .03 * ((c.room ?? 3) % 5))}))], ['c', c => [c.room ?? 'p', even(c.c), even(highest(c))].join(), (c, i1, j1) => losa(c.i, c.j, i1, j1, c.c, highest(c), M_(T.techo, {obra: true, ink: false}))]]) {
        const done = new Set(); for (const c of mine.slice().sort((a, b) => a.j - b.j || a.i - b.i)) { const k = k_(c); if (k === null || done.has(key(c.i, c.j))) continue; const ok = (i, j) => { const q = get(i, j); return q && parte(q) === part && !done.has(key(i, j)) && k_(q) === k; }; let i1 = c.i + 1, j1 = c.j + 1; while (ok(i1, c.j)) i1++; for (;;) { let all = true; for (let i = c.i; i < i1; i++) if (!ok(i, j1)) { all = false; break; } if (!all) break; j1++; } for (let j = c.j; j < j1; j++) for (let i = c.i; i < i1; i++) done.add(key(i, j)); slab(c, i1, j1); }
      }
      // Escalones de 20 cm.
      for (const c of mine) if (c.way === 'escalera') { const N = 5, [dx, dz] = c.d, lo = min(c.a, c.b); for (let k = 0; k < N; k++) { const up = c.b > c.a, h = up ? c.a + (k + 1) * (c.b - c.a) / N : c.a - (k + 1) * (c.a - c.b) / N, u0 = k / N, u1 = (k + 1) / N, a = dx ? [dx > 0 ? c.i + u0 : c.i + 1 - u1, c.j, dx > 0 ? c.i + u1 : c.i + 1 - u0, c.j + 1] : [c.i, dz > 0 ? c.j + u0 : c.j + 1 - u1, c.i + 1, dz > 0 ? c.j + u1 : c.j + 1 - u0]; losa(...a, lo - .4, h, mina ? {mat: 'tabla', tint: k % 2 ? '#8a6748' : '#7d5c40'} : M_(T.marco, {tint: tinte(T.marco[1], k % 2 ? .8 : .86)})); } }
      // Muros: cada lado sin vecino. Los seguidos se vuelven uno.
      const wall = (c, d) => !get(c.i + d[0], c.j + d[1]);
      for (const d of DIRS) { const done = new Set(), t = [abs(d[1]), abs(d[0])]; for (const c of mine.slice().sort((a, b) => a.i - b.i || a.j - b.j)) { const k = key(c.i, c.j); if (done.has(k) || !wall(c, d)) continue; let m = 1; done.add(k); if (c.way !== 'escalera') for (;; m++) { const q = get(c.i + t[0] * m, c.j + t[1] * m); if (!q || parte(q) !== part || q.way === 'escalera' || q.f !== c.f || q.c !== c.c || q.room !== c.room || !wall(q, d)) break; done.add(key(q.i, q.j)); }
        const a = c.i + (d[0] > 0 ? 1 : 0), b = c.j + (d[1] > 0 ? 1 : 0), e = G / s, lado0 = !get(c.i - t[0], c.j - t[1]) ? e : 0, lado1 = !get(c.i + t[0] * m, c.j + t[1] * m) ? e : 0, lo = (c.way === 'escalera' ? min(c.a, c.b) : c.f) - .4, box = d[0] ? [d[0] > 0 ? a : a - e, b - lado0, d[0] > 0 ? a + e : a, b + m + lado1] : [a - lado0, d[1] > 0 ? b : b - e, a + m + lado1, d[1] > 0 ? b + e : b];
        losa(...box, lo, c.c + .1, M_(T.muro, {obra: true, ...(mina && {grip: 'roca'})}));
        // El filo del piso y del techo: zócalo y bóveda en la cripta, viga en el sótano, peñas en la mina.
        const A = [X(a), Z(b)], B = [X(a + t[0] * m), Z(b + t[1] * m)], inn = [-d[0], -d[1]], tira = (w, h0, h1, more, chaflan) => { const q = p => [p, [p[0] + inn[0] * w, p[1] + inn[1] * w]], [a0, a1] = q(A), [b0, b1] = q(B); out.push(chaflan ? F.solid([[[a0[0], y + h0, a0[1]], [a0[0], y + h1, a0[1]], [a1[0], y + h1, a1[1]]], [[b0[0], y + h0, b0[1]], [b0[0], y + h1, b0[1]], [b1[0], y + h1, b1[1]]], [[a0[0], y + h0, a0[1]], [b0[0], y + h0, b0[1]], [b0[0], y + h1, b0[1]], [a0[0], y + h1, a0[1]]], [[a0[0], y + h1, a0[1]], [b0[0], y + h1, b0[1]], [b1[0], y + h1, b1[1]], [a1[0], y + h1, a1[1]]], [[a0[0], y + h0, a0[1]], [b0[0], y + h0, b0[1]], [b1[0], y + h1, b1[1]], [a1[0], y + h1, a1[1]]]], more) : F.prism([a0, b0, b1, a1], y + h0, y + h1, more)); };
        if (c.way === 'escalera' || c.shaft) { if (!c.shaft && !mina && !(c.mouth > 2)) continue; if (!mina) continue; }
        if (cripta) { tira(.07, c.f, c.f + .26, M_(T.marco, {ghost: true})); tira(c.room === undefined || c.paso ? .42 : .62, c.c - (c.room === undefined || c.paso ? .5 : .75), c.c + .02, M_(T.techo, {ghost: true}), true); }
        else if (!mina) { tira(.05, c.f, c.f + .16, M_(T.marco, {ghost: true})); tira(.14, c.c - .2, c.c + .01, M_(T.marco, {ghost: true})); }
        else { const R = F.dice('pena' + seed + ':' + c.i + ',' + c.j + d); for (let u = 0; u < m; u++) { if (R() < .3) continue; const rad = R.between(.5, .85), k0 = u + R.between(.25, .75), px = X(a + t[0] * k0) + d[0] * (rad - R.between(.1, .24)), pz = Z(b + t[1] * k0) + d[1] * (rad - R.between(.1, .24)), alto = R() < .5; out.push(F.rock(px, y + (alto ? c.c - .3 : c.f + R.between(.1, 1.2)), pz, rad, seed + '·' + c.i + ',' + c.j + d + u, M_(T.muro, {ghost: true, tint: tinte(T.muro[1], R.between(.82, 1.08))}), .8, .8)); } tira(.3, c.c - .34, c.c + .02, M_(T.techo, {ghost: true}), true); } } }
      // Vigas del techo en el sótano; nervios en las salas de la cripta.
      if (!mina) { const salas = new Map(); for (const c of mine) if (c.room !== undefined && !c.paso) { const q = salas.get(c.room) || salas.set(c.room, {c: c.c, l: []}).get(c.room); q.l.push(c); } for (const {c: top, l} of salas.values()) { const a = min(...l.map(c => c.i)), b = max(...l.map(c => c.i)) + 1, d = min(...l.map(c => c.j)), e = max(...l.map(c => c.j)) + 1, along = b - a >= e - d; for (let k = along ? a + 1 : d + 1; k < (along ? b : e); k++) { const fila = k => new Set(l.filter(c => (along ? c.i : c.j) === k).map(c => along ? c.j : c.i)), back = fila(k - 1), row = [...fila(k)].filter(v => back.has(v)).sort((a, b) => a - b); for (let n = 0; n < row.length;) { const u0 = row[n]; let u1 = u0 + 1; n++; while (row[n] === u1) { u1++; n++; } const w = (cripta ? .15 : .09) / s, box = along ? [k - w, u0, k + w, u1] : [u0, k - w, u1, k + w]; losa(...box, top - (cripta ? .3 : .2), top + .01, M_(T.marco, {ghost: true})); } } } }
      return out; },
    // El marco de un paso: dos jambas y su dintel, del grueso que se ve. w y h: el hueco.
    umbral: o => { const {caja} = local(o), T = ESTILOS[o.estilo[0]][o.estilo[1]], k = M_(T.marco), e = (S - o.w) / 2, out = [-1, 1].map(m => caja(m * (o.w / 2 + e / 2), 0, 0, e, o.h, .4, M_(T.muro, o.estilo[0] === 'mina' ? {obra: true} : {obra: true, tint: tinte(T.muro[1], 1.04)}))); out.push(caja(0, o.h, 0, S, o.alto - o.h + .05, .4, M_(T.muro, {obra: true, tint: tinte(T.muro[1], 1.04)})), ...[-1, 1].map(m => caja(m * (o.w / 2 + .09), 0, 0, .18, o.h, .5, g(k))), caja(0, o.h, 0, o.w + .52, .2, .52, g(k, {tint: tinte(T.marco[1], .92)}))); if (o.estilo[0] === 'cripta') out.push(caja(0, o.h + .02, 0, .24, .3, .58, g(k, {tint: tinte(T.marco[1], 1.1)}))); return out; },
    // Costilla de piedra o marco de mina, de muro a muro.
    puntal: o => { const {caja, palo} = local(o), w = o.w || S, h = o.h || 2.6, piedra = o.estilo?.[0] === 'cripta'; if (piedra) { const k = M_(ESTILOS.cripta[o.estilo[1]].marco); return [...[-1, 1].flatMap(m => [caja(m * (w / 2 - .09), 0, 0, .18, h - .5, .34, g(k)), caja(m * (w / 2 - .12), 0, 0, .24, .3, .42, g(k, {tint: tinte(k.tint, .9)})), palo([m * (w / 2 - .05), h - .62, 0], [m * (w / 2 - .62), h - .06, 0], .3, g(k), .2)]), caja(0, h - .2, 0, w - .9, .2, .3, g(k))]; }
      const R = F.dice('puntal' + (o.seed || 1)), t = R.one(['#8a6644', '#7d5c40', '#94714c']), lean = R.between(-.05, .05); return [...[-1, 1].map(m => palo([m * (w / 2 - .12) + lean, 0, 0], [m * (w / 2 - .14), h - .16, 0], .2, {...MAD, tint: t})), palo([-w / 2 + .02, h - .13, lean], [w / 2 - .02, h - .13, 0], .24, g(MAD, {tint: tinte(t, .9)}), .22), ...[-1, 1].map(m => palo([m * (w / 2 - .18), h - .75, 0], [m * (w / 2 - .7), h - .22, 0], .11, g(MAD, {tint: t})))]; },
    claro: o => { const {caja} = local(o); return [caja(0, 0, 0, o.w || 1.9, o.h || 2.4, .05, {mat: 'yeso', tint: '#dfeaf2', ghost: true, ink: false})]; },
    // Columna de piso a techo.
    pilar: o => { const {caja, poste} = local(o), h = o.h || 4, k = {mat: 'piedra', tint: o.tint || '#aaa79f'}; return [caja(0, 0, 0, .78, .3, .78, k), poste(0, .3, 0, .28, h - .7, k, 8, .25), caja(0, h - .4, 0, .62, .2, .62, g(k, {tint: '#bdb9ae'})), caja(0, h - .2, 0, .84, .22, .84, g(k))]; },
    tarima: o => { const {caja} = local(o); return [caja(0, 0, 0, o.w || 3, .1, o.d || 3, {mat: 'piedra', tint: '#8f8b84'}), caja(0, .1, 0, (o.w || 3) - .5, .1, (o.d || 3) - .5, {mat: 'piedra', tint: '#a6a299'})]; },
    /* Nichos: un tramo de muro con tres lechos. Unos siguen tapados con su losa; en otros se ve a quien duerme. */
    nichos: o => { const {caja, palo, pena} = local(o), R = F.dice('nichos' + (o.seed || 1)), w = 2.3, d = .56, h = 2.34, k = {mat: 'piedra', tint: '#9c988f'}, out = [caja(0, 0, 0, w, h, d, {mat: 'piedra', hidden: true}), caja(0, 0, -d / 2 + .04, w, h, .06, g(k, {tint: '#2b2826', ink: false}))]; for (const m of [-1, 1]) out.push(caja(m * (w / 2 - .08), 0, 0, .16, h, d, g(k))); for (const v of [0, .74, 1.48, 2.22]) out.push(caja(0, v, 0, w, .12, d, g(k, {tint: '#aeaaa0'})));
      for (let i = 0; i < 3; i++) { const v = .12 + i * .74, u = R(); if (u < .45) { out.push(caja(0, v, d / 2 - .07, w - .32, .62, .07, g(k, {tint: R.one(['#bab5a8', '#a8a397', '#c4bca8'])})), caja(0, v + .2, d / 2 - .02, .5, .22, .04, g(k, {tint: '#8d6f3c'}))); } else if (u < .75) out.push(palo([-.75, v + .16, 0], [.72, v + .15, 0], .36, {mat: 'encalado', tint: '#cfc3a6', ghost: true}, .24), pena(.82, v + .17, 0, .15, 'velo' + o.seed + i, {mat: 'encalado', tint: '#d8cdb2', ghost: true})); else out.push(palo([-.8, v + .05, .06], [.1, v + .05, .1], .05, g({mat: 'cal', tint: R.one(CAL)})), palo([-.7, v + .05, -.06], [.2, v + .06, -.04], .05, g({mat: 'cal', tint: R.one(CAL)})), caja(.34, v, 0, .42, .1, .26, g({mat: 'cal', tint: R.one(CAL)})), pena(.78, v + .1, .05, .12, 'craneo' + o.seed + i, g({mat: 'cal', tint: CAL[0]}), .9, .7)); } return out; },
    // Un murete lleno de cráneos.
    osario: o => { const {caja, poste} = local(o), R = F.dice('osario' + (o.seed || 1)), w = 1.1, out = [caja(0, 0, 0, w, .8, .5, {mat: 'piedra', hidden: true}), caja(0, 0, .22, w, .34, .08, g({mat: 'piedra', tint: '#9c988f'})), caja(0, 0, 0, w, .3, .4, g({mat: 'cal', tint: '#b8ad92', ink: false}))]; for (let j = 0; j < 3; j++) for (let i = 0; i < 5 - (j > 1); i++) { const a = -w / 2 + .12 + i * .215 + (j % 2) * .06, b = .1 - j * .1, v = .3 + j * .17, t = R.one(CAL); out.push(poste(a, v, b, .085, .17, g({mat: 'cal', tint: t}), 6, .1), caja(a, v + .05, b + .085, .1, .045, .02, g({mat: 'cal', tint: '#2b2622', ink: false}))); } return out; },
    // Un caballero de piedra con su espada al frente.
    guardian: o => { const {caja, palo, poste, pena} = local(o), k = {mat: 'piedra', tint: ['#a9a69d', '#98988f', '#b3aa98'][(o.seed || 0) % 3]}; return [caja(0, 0, 0, .72, .34, .6, k), caja(0, .34, 0, .5, 1.5, .34, {mat: 'piedra', hidden: true}), poste(0, .34, 0, .25, .95, g(k), 7, .19), poste(0, 1.25, 0, .19, .42, g(k), 7, .29), caja(0, 1.62, 0, .66, .12, .28, g(k)), pena(0, 1.9, .01, .15, 'yelmo', g(k), 1, .8), caja(0, 1.86, .13, .16, .03, .04, g(k, {tint: '#3a3835', ink: false})), ...[-1, 1].map(m => palo([m * .3, 1.64, .02], [m * .05, 1.12, .26], .11, g(k))), caja(0, .36, .27, .07, .8, .03, g(k, {tint: '#c4c1b8'})), caja(0, 1.14, .27, .3, .05, .05, g(k))]; },
    // La mesa donde se preparaba a los muertos, con alguien bajo la sábana.
    mortaja: o => { const {caja, pena, palo} = local(o), k = {mat: 'piedra', tint: '#a39f96'}; return [caja(0, .7, 0, .9, .14, 2, k), caja(0, 0, -.6, .6, .7, .3, k), caja(0, 0, .6, .6, .7, .3, k), palo([0, .95, -.55], [0, .93, .8], .48, {mat: 'encalado', tint: '#d9ceb4', ghost: true}, .24), pena(0, .98, -.74, .17, 'rostro', {mat: 'encalado', tint: '#e2d8c0', ghost: true}), caja(0, .5, .2, .94, .24, 1.3, {mat: 'encalado', tint: '#cbbfa2', ghost: true})]; },
    botellero: o => { const {caja, palo} = local(o), R = F.dice('botellero' + (o.seed || 1)), w = 1.6, h = 1.8, out = [caja(0, 0, 0, w, h, .42, {mat: 'tabla', hidden: true}), caja(0, 0, -.18, w, h, .04, g(MAD, {tint: '#4a3526', ink: false})), ...[-1, 1].map(m => caja(m * (w / 2 - .04), 0, 0, .08, h, .42, g(MAD)))]; for (let i = 0; i < 5; i++) out.push(caja(0, .04 + i * .43, 0, w, .05, .42, g(MAD, {tint: '#8a6644'}))); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) if (R() < .6) { const t = R.one(['#35533f', '#4d2f38', '#5a4a2c']), u = -.6 + j * .3, v = .16 + i * .43; out.push(palo([u, v, -.16], [u, v, .06], .13, g({mat: 'yeso', tint: t, ink: false})), palo([u, v, .06], [u, v, .2], .05, g({mat: 'yeso', tint: '#c9b48a', ink: false}))); } return out; },
    // Un mueble cubierto con sábana.
    tapado: o => { const w = o.w || 1.4, h = o.h || 1, {caja, P, y} = local(o), c = {mat: 'encalado', tint: ['#cfc8b8', '#c2bcae', '#d6cdb8'][(o.seed || 0) % 3]}, foot = k => [[-w / 2 - k, -.3 - k], [w / 2 + k, -.3 - k], [w / 2 + k, .3 + k], [-w / 2 - k, .3 + k]].map(([a, b]) => P(a, b)), A = foot(.1), B = foot(-.04); return [caja(0, 0, 0, w, h, .62, {mat: 'tabla', hidden: true}), F.solid([A.map(p => [p[0], y, p[1]]), B.map(p => [p[0], y + h, p[1]]), ...[0, 1, 2, 3].map(i => { const j = (i + 1) % 4; return [[A[i][0], y, A[i][1]], [A[j][0], y, A[j][1]], [B[j][0], y + h, B[j][1]], [B[i][0], y + h, B[i][1]]]; })], {...c, ghost: true}), caja(-w * .22, h - .02, 0, w * .36, .16, .4, {...c, ghost: true})]; },
    telarana: o => { const {palo} = local(o), k = {mat: 'yeso', tint: '#c9c8c4', ghost: true, ink: false}; return [[-.5, .9], [-.18, .78], [.2, .62], [.5, .9]].map(([a, h]) => palo([0, 0, .02], [a, h, .02], .012, k)).concat([.35, .65].map(v => palo([-.5 * v, .9 * v, .02], [.5 * v, .9 * v, .02], .01, k))); },
    // El círculo pintado en el piso del estudio.
    circulo: o => { const {P, y} = local(o), n = 16, out = [], k = {mat: 'yeso', tint: '#7d2b2b', ghost: true, ink: false}, pt = (i, r) => P(Math.sin(i / n * 2 * PI) * r, Math.cos(i / n * 2 * PI) * r); for (let i = 0; i < n; i++) out.push(F.prism([pt(i, 1.25), pt(i + 1, 1.25), pt(i + 1, 1.36), pt(i, 1.36)], y + .005, y + .018, k)); for (let i = 0; i < 5; i++) { const q = a => pt(a * n / 5, 1.25), a = q(i), b = q(i + 2); out.push(F.beam([a[0], y + .012, a[1]], [b[0], y + .012, b[1]], .07, .012, k)); } return out; },
    // Dos rieles con sus durmientes, de a hasta b.
    riel: ({a, b, y = 0}) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.sqrt(dx * dx + dz * dz), u = [dx / l, dz / l], s = [-u[1], u[0]], n = max(1, round(l / .8)), fe = {mat: 'piedra', tint: '#5d5a58', ghost: true}, out = [-1, 1].map(m => F.beam([a[0] + s[0] * m * .36, y + .1, a[1] + s[1] * m * .36], [b[0] + s[0] * m * .36, y + .1, b[1] + s[1] * m * .36], .06, .07, fe)); for (let i = 0; i < n; i++) { const t = (i + .5) * l / n, p = [a[0] + u[0] * t, a[1] + u[1] * t]; out.push(F.beam([p[0] - s[0] * .56, y + .03, p[1] - s[1] * .56], [p[0] + s[0] * .56, y + .03, p[1] + s[1] * .56], .17, .07, {...MAD, ghost: true, tint: i % 2 ? '#6b4f37' : '#7c5c3e'})); } return out; },
    vagoneta: o => { const {caja, palo, pena, P, y} = local(o), R = F.dice('vagoneta' + (o.seed || 1)), A = [[-.34, -.5], [.34, -.5], [.34, .5], [-.34, .5]].map(p => P(...p)), B = [[-.48, -.66], [.48, -.66], [.48, .66], [-.48, .66]].map(p => P(...p)), out = [caja(0, 0, 0, .9, .95, 1.25, {mat: 'tabla', hidden: true}), F.solid([A.map(p => [p[0], y + .34, p[1]]), B.map(p => [p[0], y + .94, p[1]]), ...[0, 1, 2, 3].map(i => { const j = (i + 1) % 4; return [[A[i][0], y + .34, A[i][1]], [A[j][0], y + .34, A[j][1]], [B[j][0], y + .94, B[j][1]], [B[i][0], y + .94, B[i][1]]]; })], {mat: 'tabla', tint: '#6f5a48', ghost: true}), caja(0, .9, 0, 1.02, .08, 1.38, g(FIERRO, {tint: '#4b494d'})), caja(0, .25, 0, .7, .1, 1.2, g(FIERRO))]; for (const a of [-1, 1]) for (const b of [-1, 1]) out.push(palo([a * .3, .17, b * .38], [a * .42, .17, b * .38], .32, g(FIERRO))); if (o.carga !== false) for (let i = 0; i < 5; i++) out.push(pena(R.between(-.26, .26), .98, R.between(-.4, .4), R.between(.16, .26), 'carga' + o.seed + i, g({mat: 'roca', tint: R.one(['#8a7663', '#7b7f88', '#c98a4a'])}))); return out; },
    // Peñas amontonadas contra el muro.
    escombro: o => { const {pena, caja} = local(o), R = F.dice('escombro' + (o.seed || 1)), s = o.s || 1, out = [caja(0, 0, 0, 1.3 * s, .7 * s, .7 * s, {mat: 'roca', hidden: true})]; for (let i = 0; i < 7; i++) { const a = R.between(-.55, .55) * s, k = R(), rad = R.between(.22, .42) * s; out.push(pena(a, (i < 4 ? .05 : .35) * s, (i < 4 ? .12 : -.08) * s * (k + .3), rad, 'esc' + o.seed + i, g({mat: 'roca', tint: R.one(['#8a7663', '#7c6c5d', '#968472'])}))); } return out; },
    // Cristales de mineral que salen de la roca. alto: la veta grande del fondo.
    veta: o => { const {pena, caja, P, y} = local(o), R = F.dice('veta' + (o.seed || 1)), s = o.s || 1, t = o.tint || ['#c98a4a', '#7fb0d8', '#e0c25a'][(o.seed || 0) % 3], n = o.alto ? 9 : 5, out = [caja(0, 0, 0, .8 * s, .8 * s, .55 * s, {mat: 'roca', hidden: true}), pena(0, .1, -.05 * s, .5 * s, 'base' + o.seed, g({mat: 'roca', tint: '#7c6c5d'}), .5, .5)]; for (let i = 0; i < n; i++) { const a = (i / n - .5) * .8 * s + R.between(-.05, .05), b = R.between(-.12, .16) * s, h = (o.alto || .85 * s) * R.between(.5, 1) * (1 - abs(a) / s * .7), w = h * .13 + .05, p = P(a, b), q = P(a * 1.5 + R.between(-.1, .1), b + R.between(0, .25) * s); out.push(F.solid([[0, 1, 2, 3].map(k => [p[0] + [w, 0, -w, 0][k], y + .05, p[1] + [0, w, 0, -w][k]]), ...[0, 1, 2, 3].map(k => { const c = (k + 1) % 4; return [[p[0] + [w, 0, -w, 0][k], y + .05, p[1] + [0, w, 0, -w][k]], [p[0] + [w, 0, -w, 0][c], y + .05, p[1] + [0, w, 0, -w][c]], [q[0], y + .05 + h, q[1]]]; })], {mat: 'yeso', tint: tinte(t, R.between(.8, 1.12)), ghost: true})); } return out; },
    viga_caida: o => { const {palo, pena, caja} = local(o); return [caja(0, 0, 0, 1.5, .5, .5, {mat: 'madera', hidden: true}), palo([-1, .1, -.1], [1, .62, .15], .22, g(MAD)), palo([-.7, .12, .3], [.8, .14, -.25], .2, g(MAD, {tint: '#6b4f37'})), pena(.75, .1, .1, .34, 'caida' + o.seed, g({mat: 'roca', tint: '#7c6c5d'}))]; }
  };
  // Se suman al catálogo del mundo: el mismo que usan las casas y las cuevas.
  for (const k in piezas) L.things[k] = piezas[k];
  return Object.freeze({S, DROP, TIPOS, MODULOS, ESTILOS, QUIEN, sizeOf, generate, place, from});
});
