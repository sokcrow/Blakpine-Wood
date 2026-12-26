/* Todas las imágenes y colores de la interfaz del Moon System, en un solo lugar para cambiarlas cuando haga falta.
 * ARCHIVOS: iconos del repo de Luminos (Assets/Icons y Assets/Images/Buttons), achicados a 144 px en iconos/.
 * TRAZOS: dibujos propios, para lo que en Luminos es un enlace a una imagen de Limbus: pecados, tipo de daño, estados y monedas.
 * Para cambiar cualquiera por una imagen: se pone iconos/<nombre>.webp y se agrega <nombre> a ARCHIVOS. El archivo le gana al trazo. */
(function (root, factory) { 'use strict'; const api = Object.freeze(factory(root)); if (typeof module === 'object' && module.exports) module.exports = api; root.FHMoonIconos = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const ARCHIVOS = ['espada', 'hoja', 'mandoble', 'hacha', 'cabeza', 'furia', 'daga', 'ojo', 'precision', 'maza', 'puas', 'guard', 'evade', 'ataque', 'fuego', 'fighter', 'barbarian', 'rogue', 'capucha', 'puno', 'ladron', 'skills', 'vista', 'campeon'];
  // [color, nombre, icono]
  const PECADOS = {ira: ['#e0483c', 'Ira', 'ira'], lujuria: ['#ee8a3a', 'Lujuria', 'lujuria'], pereza: ['#ecc743', 'Pereza', 'pereza'], gula: ['#93c247', 'Gula', 'gula'], melancolia: ['#4fb1d6', 'Melancolía', 'melancolia'], orgullo: ['#5584ea', 'Orgullo', 'orgullo'], envidia: ['#ad6be0', 'Envidia', 'envidia'], nada: ['#9aa4ad', '', '']};
  // [icono, color, nombre, si le conviene a quien lo trae]
  const ESTADOS = {bleed: ['gota', '#ea4a42', 'Sangrado'], burn: ['llama', '#ff8a3d', 'Quemadura'], rupture: ['grieta', '#4fd0bb', 'Ruptura'], sinking: ['hunde', '#5b8fe6', 'Hundimiento'], tremor: ['onda', '#e9b64c', 'Temblor'], poise: ['estrella', '#9be4f2', 'Aplomo', true], charge: ['rayo', '#8cb8ff', 'Carga', true], bind: ['cadena', '#c9a57b', 'Atadura']};
  const TIPOS = {corte: ['corte', 'Corte'], punta: ['punta', 'Punta'], golpe: ['golpe', 'Golpe']}, HUESO = '#e8dcc4';
  const QUIEN = {bruna: 'fighter', korgan: 'barbarian', nim: 'rogue', cuervo: 'capucha', mazo: 'puno', zurda: 'ladron'};
  const NOTAS = {Dominante: '#6fe39a', Favorable: '#b5e36f', Parejo: '#f0d06a', 'Difícil': '#f09a55', Perdido: '#ee6257'};
  // Trazos en un cuadro de 100 por 100.
  const TRAZOS = {
    ira: 'M50 4L59 27L79 9L77 34L98 33L80 51L97 68L74 67L78 92L57 75L45 97L38 74L15 86L25 63L3 57L25 45L10 22L34 30ZM38 46L50 56L63 45L58 63H43Z',
    lujuria: 'M50 92L12 52Q-2 30 16 15Q36 4 50 24Q64 4 84 15Q102 30 88 52ZM55 28L38 47L52 53L42 74L66 48L52 43Z',
    pereza: 'M60 6Q28 24 36 56Q46 86 84 78Q66 98 42 92Q8 80 10 46Q16 10 60 6ZM60 26H88V34L73 52H89V62H58V53L73 36H60Z',
    gula: 'M50 6Q90 8 95 42L82 36L74 50L62 38L50 53L38 38L26 50L18 36L5 42Q10 8 50 6ZM5 58L18 66L27 54L38 68L50 57L62 68L73 54L82 66L95 58Q90 92 50 94Q10 92 5 58Z',
    melancolia: 'M26 58Q4 56 8 38Q12 24 28 26Q36 6 56 10Q74 14 74 30Q94 28 94 46Q92 58 76 58ZM28 66L20 88L30 90L38 66ZM50 66L42 92L53 94L61 66ZM73 66L65 86L75 88L83 66Z',
    orgullo: 'M12 68L6 24L30 44L50 10L70 44L94 24L88 68ZM12 76H88V92H12ZM50 36L60 50L50 63L40 50Z',
    envidia: 'M2 52Q24 16 52 16Q82 16 98 44Q80 82 50 84Q20 84 2 52ZM52 22Q38 50 50 78Q64 50 52 22Z',
    corte: 'M90 6Q96 60 52 82Q30 92 6 90Q48 76 62 50Q74 28 90 6ZM56 8Q60 38 38 54Q24 63 8 62Q32 50 40 34Q46 22 56 8Z',
    punta: 'M94 6L84 58L68 46L52 62L38 48L54 32L42 16ZM32 54L46 68L18 96L4 82Z',
    golpe: 'M30 34L66 20L82 60L46 74ZM52 78L62 74L70 96H56ZM8 20L24 30L20 36L5 28ZM30 2L36 20L28 22L22 5ZM2 48L20 46L21 54L4 57Z',
    gota: 'M44 6Q74 44 74 64Q72 94 44 95Q14 94 14 64Q14 44 44 6ZM82 6Q96 24 95 32Q93 43 82 43Q71 43 69 32Q69 24 82 6Z',
    llama: 'M52 4Q58 24 74 38Q92 54 86 74Q78 96 50 96Q20 96 13 72Q10 52 28 36Q30 48 38 52Q36 24 52 4ZM52 56Q38 68 38 78Q40 89 50 89Q63 88 63 76Q62 66 52 56Z',
    grieta: 'M50 3L74 28L56 40L70 56L46 97L48 62L30 52L44 34L36 18ZM24 22L34 36L22 50L30 62L36 82L6 50ZM82 36L95 50L66 84L78 58L70 44Z',
    hunde: 'M38 4H62V34H80L50 62L20 34H38ZM4 62Q20 50 34 62Q50 74 66 62Q80 50 96 62V76Q80 64 66 76Q50 88 34 76Q20 64 4 76ZM18 84Q34 78 50 88Q66 96 82 86V96H18Z',
    onda: 'M50 30L64 50L50 70L36 50ZM26 18L34 28Q20 50 34 72L26 82Q4 50 26 18ZM74 18Q96 50 74 82L66 72Q80 50 66 28ZM10 26L17 34Q9 50 17 66L10 74Q-6 50 10 26ZM90 26Q106 50 90 74L83 66Q91 50 83 34Z',
    estrella: 'M50 2L60 38L96 50L60 62L50 98L40 62L4 50L40 38ZM50 40L56 50L50 60L44 50Z',
    rayo: 'M62 3L16 56H42L30 97L84 40H56L74 3Z',
    cadena: 'M10 36Q10 18 28 18H48V32H30Q24 32 24 39V46Q24 53 30 53H42V67H28Q10 67 10 49ZM90 64Q90 82 72 82H52V68H70Q76 68 76 61V54Q76 47 70 47H58V33H72Q90 33 90 51ZM36 43H64V57H36Z',
    rombo: 'M50 4L92 50L50 96L8 50Z', mira: 'M2 50Q50 2 98 50Q50 98 2 50ZM50 30A20 20 0 1 0 50 70A20 20 0 1 0 50 30Z',
    cara: 'M50 12L60 40L90 42L66 59L75 88L50 70L25 88L34 59L10 42L40 40Z', cruz: 'M30 18L50 38L70 18L82 30L62 50L82 70L70 82L50 62L30 82L18 70L38 50L18 30Z'
  };
  const cargadas = new Map(), P = new Map();
  function carga(base = 'iconos/', Imagen = globalThis.Image) { return Promise.all(ARCHIVOS.map(k => new Promise(si => { const i = new Imagen(); i.onload = () => { cargadas.set(k, i); si(); }; i.onerror = () => si(); i.src = base + k + '.webp'; }))); }
  const trazo = k => { let p = P.get(k); if (!p) P.set(k, p = new Path2D(TRAZOS[k])); return p; };
  /* Cada dibujo propio se pinta una vez, con la orilla guinda y los dos tonos de los iconos de Luminos, y de ahí en adelante solo se copia. */
  const hechos = new Map(), LADO = 128, lienzo = () => { const c = globalThis.document.createElement('canvas'); c.width = c.height = LADO; return c; }, mezcla = (h, k) => { const n = parseInt(h.slice(1), 16), v = [n >> 16, n >> 8 & 255, n & 255].map(q => Math.round(k < 0 ? q * (1 + k) : q + (255 - q) * k)); return `rgb(${v})`; };
  function hace(k, color) {
    const c = lienzo(), g = c.getContext('2d'), p = trazo(k); g.translate(LADO * .09, LADO * .09); g.scale(LADO * .0082, LADO * .0082); g.lineJoin = 'round'; g.lineWidth = 15; g.strokeStyle = '#25080c'; g.stroke(p); g.fillStyle = '#25080c'; g.fill(p, 'nonzero');
    g.fillStyle = mezcla(color, -.38); g.fill(p, 'evenodd'); g.save(); g.clip(p, 'evenodd'); g.translate(-5, -6); g.fillStyle = color; g.fill(p, 'evenodd'); g.restore(); g.save(); g.clip(p, 'evenodd'); g.lineWidth = 5; g.strokeStyle = mezcla(color, .45); g.globalAlpha = .55; g.translate(1.5, 2); g.stroke(p); g.restore(); return c;
  }
  const MONEDA = {cara: ['#8a5410', '#ffe9a6', '#f0bd45', '#d18f22', '#7a480c'], cruz: ['#2b2528', '#9a908a', '#5d5556', '#443d3f', '#a39a94'], caraInv: ['#3c1c86', '#e2d2ff', '#a57df5', '#7646d6', '#34176f'], cruzInv: ['#231a36', '#8b7ab0', '#51446e', '#3a3052', '#9a8abd']};
  function haceMoneda(k) {
    const [canto, luz, claro, medio, dibujo] = MONEDA[k], c = lienzo(), g = c.getContext('2d'), m = LADO / 2, r = m * .94, aro = (q, f) => { g.beginPath(); g.arc(m, m, q, 0, Math.PI * 2); g.fillStyle = f; g.fill(); }; aro(r, '#1a0d08'); aro(r * .93, luz); aro(r * .86, canto); g.strokeStyle = luz; g.lineWidth = r * .05; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; g.beginPath(); g.moveTo(m + Math.cos(a) * r * .87, m + Math.sin(a) * r * .87); g.lineTo(m + Math.cos(a) * r * .93, m + Math.sin(a) * r * .93); g.stroke(); }
    g.beginPath(); for (let i = 0; i < 7; i++) { const a = Math.PI / 2 + i * 2 * Math.PI / 7; g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * r * .82, m + Math.sin(a) * r * .82); } g.closePath(); const G = g.createLinearGradient(0, m - r, 0, m + r); G.addColorStop(0, claro); G.addColorStop(1, medio); g.fillStyle = G; g.fill(); g.lineWidth = r * .05; g.strokeStyle = luz; g.stroke();
    const s = r * (k.startsWith('cara') ? 1.06 : .84); g.translate(m - s / 2, m - s / 2 + (k.startsWith('cara') ? r * .02 : 0)); g.scale(s / 100, s / 100); g.fillStyle = dibujo; g.fill(trazo(k.startsWith('cara') ? 'cara' : 'cruz')); return c;
  }
  const guardado = (id, f) => { let c = hechos.get(id); if (!c) hechos.set(id, c = f()); return c; };
  function dibuja(g, k, x, y, s, color = HUESO) { const im = cargadas.get(k) || (TRAZOS[k] && guardado(k + color, () => hace(k, color))); if (im) g.drawImage(im, x - s / 2, y - s / 2, s, s); }
  function moneda(g, cara, inversa, r) { const k = (cara ? 'cara' : 'cruz') + (inversa ? 'Inv' : ''); g.drawImage(cargadas.get(k) || guardado('m' + k, () => haceMoneda(k)), -r, -r, r * 2, r * 2); }
  return {ARCHIVOS, PECADOS, ESTADOS, TIPOS, NOTAS, QUIEN, HUESO, TRAZOS, carga, dibuja, moneda, trazo, cargadas};
});
