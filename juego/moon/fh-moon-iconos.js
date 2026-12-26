/* Todas las imágenes y colores de la interfaz del Moon System, en un solo lugar para cambiarlas cuando haga falta.
 * ARCHIVOS: iconos del repo de Luminos (Assets/Icons), achicados a 144 px en iconos/. Para cambiar uno, se reemplaza su archivo.
 * TRAZOS: dibujos propios (monedas, pecados y estados). En Luminos esos apuntan a páginas ajenas; aquí no se usa nada de Limbus. */
(function (root, factory) { 'use strict'; const api = Object.freeze(factory(root)); if (typeof module === 'object' && module.exports) module.exports = api; root.FHMoonIconos = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const ARCHIVOS = ['espada', 'hoja', 'mandoble', 'hacha', 'cabeza', 'furia', 'daga', 'ojo', 'precision', 'maza', 'puas', 'guard', 'evade', 'ataque', 'fuego'];
  const PECADOS = {ira: ['#d8493f', 'Ira'], lujuria: ['#e4803a', 'Lujuria'], pereza: ['#e2bb42', 'Pereza'], gula: ['#93bd45', 'Gula'], melancolia: ['#4a9fc4', 'Melancolía'], orgullo: ['#4c78d8', 'Orgullo'], envidia: ['#a163cf', 'Envidia'], nada: ['#9aa4ad', '']};
  const ESTADOS = {bleed: ['gota', '#e0463f', 'Sangrado'], burn: ['llama', '#ff8a3d', 'Quemadura'], rupture: ['grieta', '#4fd0bb', 'Ruptura'], sinking: ['hunde', '#5b8fe6', 'Hundimiento'], tremor: ['onda', '#e2b04a', 'Temblor'], poise: ['estrella', '#8fdcef', 'Aplomo'], charge: ['rayo', '#7fb4ff', 'Carga'], bind: ['cadena', '#b8966f', 'Atadura']};
  const TIPOS = {corte: 'Corte', punta: 'Punta', golpe: 'Golpe'};
  const NOTAS = {Dominante: '#6fe39a', Favorable: '#b5e36f', Parejo: '#f0d06a', 'Difícil': '#f09a55', Perdido: '#ee6257'};
  // Trazos en un cuadro de 100 por 100.
  const TRAZOS = {
    gota: 'M50 10Q76 46 76 62Q74 88 50 90Q26 88 24 62Q24 46 50 10Z', llama: 'M50 10Q72 34 62 50Q80 44 78 64Q76 90 50 90Q24 88 24 62Q24 46 40 34Q36 50 46 54Q54 40 50 10Z', grieta: 'M42 6L58 34L46 46L64 64L48 94L52 68L34 50L46 34ZM12 40L32 48L14 62ZM88 34L66 50L86 66Z',
    hunde: 'M50 92L16 54H36V34H64V54H84ZM32 10H68V22H32Z', onda: 'M8 40Q29 14 50 40T92 40V54Q71 80 50 54T8 54ZM8 66Q29 40 50 66T92 66V80Q71 106 50 80T8 80Z', estrella: 'M50 6L61 38H94L67 58L77 92L50 71L23 92L33 58L6 38H39Z', rayo: 'M60 6L20 56H45L36 94L80 40H54Z', cadena: 'M26 16H50V46H26ZM34 24V38H42V24ZM50 54H74V84H50ZM58 62V76H66V62ZM42 40L62 60L56 66L36 46Z',
    mira: 'M2 50Q50 2 98 50Q50 98 2 50ZM50 30A20 20 0 1 0 50 70A20 20 0 1 0 50 30ZM50 40A10 10 0 1 1 50 60A10 10 0 1 1 50 40Z', rombo: 'M50 4L92 50L50 96L8 50Z', cara: 'M50 20L58 41H80L62 54L69 76L50 63L31 76L38 54L20 41H42Z', cruz: 'M30 18L50 38L70 18L82 30L62 50L82 70L70 82L50 62L30 82L18 70L38 50L18 30Z', corona: 'M10 78L14 28L34 50L50 18L66 50L86 28L90 78Z', bota: 'M34 10H62V52L88 66V84H34Z'
  };
  const cargadas = new Map(), P = new Map();
  function carga(base = 'iconos/', Imagen = globalThis.Image) { return Promise.all(ARCHIVOS.map(k => new Promise(si => { const i = new Imagen(); i.onload = () => { cargadas.set(k, i); si(); }; i.onerror = () => si(); i.src = base + k + '.webp'; }))); }
  const trazo = k => { let p = P.get(k); if (!p) P.set(k, p = new Path2D(TRAZOS[k])); return p; };
  function dibuja(g, k, x, y, s, color) { const im = cargadas.get(k); if (im) { g.drawImage(im, x - s / 2, y - s / 2, s, s); return; } if (!TRAZOS[k]) return; g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 100, s / 100); if (color) g.fillStyle = color; g.fill(trazo(k), 'evenodd'); g.restore(); }
  return {ARCHIVOS, PECADOS, ESTADOS, TIPOS, NOTAS, TRAZOS, carga, dibuja, trazo, cargadas};
});
