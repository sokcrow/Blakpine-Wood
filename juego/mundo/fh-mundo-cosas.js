/* Lumen · mundo sin cuadrícula — los objetos: cajas, barriles, cubetas, vasijas, botellas, arbustos y lo que llena talleres y puestos.
 * Pocas caras y formas simples; lo que las distingue es la pintura. Toda sale de una sola lámina de cuadros dibujada aquí mismo, sin descargar imágenes,
 * así que por más objetos distintos que haya, cuestan un solo material. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(typeof module === 'object' && module.exports ? require('./fh-mundo-forma.js') : root.FHMundoForma,typeof module==='object'&&module.exports?require('./fh-mundo-caballo-malla.js'):root.FHMundoCaballoMalla));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoCosas = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (F, horseMalla) {
  'use strict';
  const {sin, cos, hypot, abs, min, max, floor, PI} = Math, TAU = PI * 2;

  // ---- la lámina: 8 × 5 cuadros de 256
  const NAMES = ['barril', 'tapa', 'caja', 'hierro', 'monedas', 'manzanas', 'hojas', 'flores', 'barro', 'costal', 'pintada', 'cubeta', 'vidrio', 'metal', 'mimbre', 'mango', 'heno', 'col', 'pan', 'queso', 'pez', 'calabaza', 'tierra', 'brasas', 'cuero', 'escudo', 'libros', 'tela', 'corte', 'muela', 'soga', 'corcho', 'acero', 'filo', 'fierro', 'laton', 'asta', 'liga', 'pelaje'];
  const COLS = 8, ROWS = 5, SIDE = 256, IN = 5 / SIDE, spot = Object.fromEntries(NAMES.map((n, i) => [n, [i % COLS, floor(i / COLS)]]));
  // De un cuadro (u, v de 0 a 1, v hacia arriba) a la lámina.
  const uvOf = (name, u, v) => { const c = spot[name]; if (!c) throw Error('PINTURA_DESCONOCIDA: ' + name); const a = min(1 - IN, max(IN, u)), b = min(1 - IN, max(IN, v)); return [(c[0] + a) / COLS, 1 - (c[1] + 1 - b) / ROWS]; };

  const INK = '#2b1a12', mixc = (c, k) => { const v = [1, 3, 5].map(i => max(0, min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k)))); return `rgb(${v})`; };
  const box = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const line = (g, pts, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
  const disc = (g, x, y, a, b, c, turn = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, TAU); g.fill(); };
  const fade = (g, x0, y0, x1, y1, stops) => { const d = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([k, c]) => d.addColorStop(k, c)); return d; };
  // Una tabla pintada: luz en un canto, sombra en el otro, veta, nudos y puntas astilladas. up: la veta corre de arriba abajo.
  function plank(g, r, x, y, w, h, tone, {up = true, ink = 4, worn = .5} = {}) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); box(g, x, y, w, h, mixc(tone, .9 + r() * .2)); const L = up ? h : w, S = up ? w : h, at = (l, s) => up ? [x + s, y + l] : [x + l, y + s];
    for (let i = 0; i < 3; i++) { const s = r() * S; g.fillStyle = i % 2 ? 'rgba(255,226,170,.16)' : 'rgba(60,28,12,.16)'; const a = at(0, s), q = up ? [S * (.12 + r() * .16), L] : [L, S * (.12 + r() * .16)]; g.fillRect(a[0], a[1], q[0], q[1]); }
    const n = max(3, Math.round(S / 11)); g.lineCap = 'round'; for (let i = 0; i < n; i++) { const s = (i + .3 + r() * .5) / n * S, a = r() * L * .4, b = a + L * (.3 + r() * .6), k = (r() - .5) * S * .12; line(g, [at(a, s), at((a + b) / 2, s + k), at(b, s + k * .4)], `rgba(52,24,10,${.28 + r() * .3})`, 1.4 + r() * 2.2); }
    if (r() < worn) { const c = at(L * (.2 + r() * .6), S * (.35 + r() * .3)), a = S * .13, b = S * .24; for (const [k, t] of [[1, 'rgba(52,24,10,.55)'], [.66, mixc(tone, 1.08)], [.34, 'rgba(52,24,10,.7)']]) disc(g, c[0], c[1], (up ? a : b) * k, (up ? b : a) * k, t); }
    const e = max(2.5, S * .09), a = at(0, 0), z = at(0, S - e); g.fillStyle = 'rgba(255,232,182,.42)'; g.fillRect(a[0], a[1], up ? e : L, up ? L : e); g.fillStyle = 'rgba(38,16,8,.38)'; g.fillRect(z[0], z[1], up ? e : L, up ? L : e);
    for (let i = 0; i < 2; i++) { const s = S * (.2 + r() * .6), end = r() < .5 ? 0 : L, d = end ? -1 : 1; line(g, [at(end, s), at(end + d * L * (.05 + r() * .09), s + (r() - .5) * 4)], INK, 2.4); }
    g.restore(); if (ink) { g.strokeStyle = INK; g.lineWidth = ink; g.strokeRect(x, y, w, h); }
  }
  const steel = (g, x, y, w, h, up) => { box(g, x, y, w, h, '#7d8794'); g.fillStyle = up ? fade(g, x, 0, x + w, 0, [[0, '#c9d2da'], [.3, '#8e98a4'], [1, '#4a525e']]) : fade(g, 0, y, 0, y + h, [[0, '#c9d2da'], [.3, '#8e98a4'], [1, '#4a525e']]); g.fillRect(x, y, w, h); g.strokeStyle = '#1d2027'; g.lineWidth = 4; g.strokeRect(x, y, w, h); };
  const nail = (g, x, y, s = 7) => { disc(g, x + 1, y + 2, s + 2, s + 2, 'rgba(15,12,14,.75)'); disc(g, x, y, s, s, '#8b95a1'); disc(g, x - s * .3, y - s * .35, s * .42, s * .42, '#e6edf2'); };
  const leafy = (g, r, tones, big = 34) => { box(g, 0, 0, 256, 256, tones[0]); for (let row = 0; row < 11; row++) for (let i = -1; i < 8; i++) { const y = 8 + row * 24, x = i * 36 + (row % 2) * 18 + (r() - .5) * 8, k = 1 - row / 13, t = tones[1 + floor(r() * (tones.length - 1))]; g.save(); g.translate(x, y); g.rotate((r() - .5) * .7); g.beginPath(); g.moveTo(0, -big * .5); g.quadraticCurveTo(big * .62, -big * .05, 0, big * .75); g.quadraticCurveTo(-big * .62, -big * .05, 0, -big * .5); g.fillStyle = mixc(t, .62 + .48 * k); g.fill(); g.strokeStyle = 'rgba(12,40,14,.75)'; g.lineWidth = 2.6; g.stroke(); line(g, [[0, -big * .3], [0, big * .55]], 'rgba(226,255,150,.45)', 2); g.restore(); } };
  const pile = (g, r, base, tone, size, each) => { box(g, 0, 0, 256, 256, base); for (let k = 0; k < 2; k++) for (let j = -1; j < 256 / size + 1; j++) for (let i = -1; i < 256 / size + 1; i++) { const x = (i + (j % 2) * .5 + (r() - .5) * .35 + k * .5) * size, y = (j + (r() - .5) * .3 + k * .5) * size * .92; each(x, y, size * (.52 + r() * .12), tone[floor(r() * tone.length)]); } };
  const PAINT = {
    barril: (g, r) => { for (let i = 0; i < 8; i++) plank(g, r, i * 32, 0, 32, 256, i % 3 ? '#a2703c' : '#8f5f31'); for (const y of [26, 196]) { box(g, 0, y + 34, 256, 9, 'rgba(24,10,4,.45)'); steel(g, -6, y, 268, 34); for (let i = 0; i < 4; i++) nail(g, 32 + i * 64, y + 17, 5.5); } g.fillStyle = fade(g, 0, 0, 0, 256, [[0, 'rgba(255,230,180,.22)'], [.3, 'rgba(0,0,0,0)'], [.72, 'rgba(0,0,0,0)'], [1, 'rgba(25,10,6,.45)']]); g.fillRect(0, 0, 256, 256); },
    tapa: (g, r) => { for (let i = 0; i < 5; i++) plank(g, r, 0, i * 51.2, 256, 51.2, i % 2 ? '#a8753f' : '#96662f', {up: false}); g.strokeStyle = 'rgba(30,13,6,.6)'; g.lineWidth = 26; g.beginPath(); g.arc(128, 128, 122, 0, TAU); g.stroke(); },
    caja: (g, r) => { for (let i = 0; i < 4; i++) plank(g, r, 34 + i * 47, 34, 47, 188, i % 2 ? '#8a5630' : '#7c4b29'); g.fillStyle = 'rgba(20,8,4,.42)'; g.fillRect(34, 34, 188, 15); g.fillRect(34, 34, 13, 188); plank(g, r, 0, 0, 38, 256, '#b07b45'); plank(g, r, 218, 0, 38, 256, '#b07b45'); plank(g, r, 0, 0, 256, 38, '#bd8750', {up: false}); plank(g, r, 0, 218, 256, 38, '#a5713e', {up: false}); for (const x of [19, 237]) for (const y of [19, 237]) nail(g, x, y, 5.5); },
    hierro: (g, r) => { for (let i = 0; i < 4; i++) plank(g, r, 34 + i * 47, 34, 47, 188, i % 2 ? '#7a5636' : '#6a492d'); g.fillStyle = 'rgba(12,8,8,.45)'; g.fillRect(34, 34, 188, 15); g.fillRect(34, 34, 13, 188); steel(g, 0, 0, 38, 256, true); steel(g, 218, 0, 38, 256, true); steel(g, 0, 0, 256, 38); steel(g, 0, 218, 256, 38); for (const k of [19, 74, 128, 182, 237]) { nail(g, k, 19, 6.5); nail(g, k, 237, 6.5); nail(g, 19, k, 6.5); nail(g, 237, k, 6.5); } },
    monedas: (g, r) => pile(g, r, '#6e430d', ['#f2bf3a', '#e0a427', '#ffd65c'], 44, (x, y, s, t) => { const a = r() * PI; disc(g, x + 2, y + 4, s, s * .78, 'rgba(60,30,4,.8)', a); disc(g, x, y, s, s * .78, t, a); g.strokeStyle = '#7a4a0c'; g.lineWidth = 3; g.stroke(); disc(g, x - s * .2, y - s * .25, s * .42, s * .2, '#fff0a8', a); }),
    manzanas: (g, r) => pile(g, r, '#3b0b0d', ['#c22a26', '#d83c2c', '#a81e24', '#c9932c'], 52, (x, y, s, t) => { disc(g, x + 2, y + 5, s, s * .95, 'rgba(30,4,8,.8)'); disc(g, x, y, s, s * .94, t); g.strokeStyle = '#4a0c10'; g.lineWidth = 3; g.stroke(); disc(g, x - s * .3, y - s * .36, s * .3, s * .18, 'rgba(255,214,190,.85)', -.6); line(g, [[x, y - s * .25], [x + 4, y - s * .62]], '#3a1e0c', 4); }),
    hojas: (g, r) => leafy(g, r, ['#1f4d1c', '#5aa62c', '#4a9426', '#74bb36']),
    flores: (g, r) => { leafy(g, r, ['#1f4d1c', '#5aa62c', '#4a9426', '#74bb36']); for (const [x, y] of [[52, 62], [150, 40], [214, 108], [106, 126], [34, 178], [178, 190]]) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + x; disc(g, x + cos(a) * 15, y + sin(a) * 15 + 3, 15, 12, 'rgba(60,8,40,.55)', a); disc(g, x + cos(a) * 15, y + sin(a) * 15, 14, 11, i % 2 ? '#f27aa6' : '#f893b9', a); } disc(g, x, y, 7.5, 7.5, '#c22a62'); disc(g, x - 2, y - 2, 3, 3, '#ffe07a'); } },
    barro: (g, r) => { g.fillStyle = fade(g, 0, 0, 0, 256, [[0, '#c48a57'], [.45, '#a86c3f'], [1, '#6e4128']]); g.fillRect(0, 0, 256, 256); for (let i = 0; i < 26; i++) disc(g, r() * 256, r() * 256, 3 + r() * 9, 2 + r() * 4, i % 2 ? 'rgba(255,214,160,.16)' : 'rgba(58,24,12,.18)'); box(g, 0, 104, 256, 38, '#8c5030'); box(g, 0, 101, 256, 6, '#e0ab77'); box(g, 0, 140, 256, 6, 'rgba(40,16,8,.6)'); g.lineCap = 'round'; for (let i = 0; i < 8; i++) line(g, [[i * 32, 134], [i * 32 + 16, 112], [i * 32 + 32, 134]], '#e6b888', 5); for (let i = 0; i < 4; i++) { const x = r() * 220, y = 160 + r() * 70; line(g, [[x, y], [x + 12, y + 9], [x + 10, y + 22]], 'rgba(44,18,10,.7)', 3); } },
    costal: (g, r) => { box(g, 0, 0, 256, 256, '#b99a68'); for (let i = 0; i < 32; i++) { box(g, i * 8, 0, 3, 256, i % 2 ? 'rgba(90,62,30,.22)' : 'rgba(255,236,190,.18)'); box(g, 0, i * 8, 256, 3, i % 2 ? 'rgba(90,62,30,.24)' : 'rgba(255,236,190,.16)'); } g.lineCap = 'round'; for (let i = 0; i < 5; i++) { const x = 20 + i * 50 + r() * 12; line(g, [[x, 256], [x + 8, 190], [x - 4, 120], [x + 3, 40]], 'rgba(70,44,20,.4)', 7); } for (let i = 0; i < 9; i++) line(g, [[120, 14 + i * 28], [136, 24 + i * 28]], '#5b3a1c', 5); box(g, 0, 226, 256, 30, 'rgba(50,28,12,.32)'); },
    pintada: (g, r) => { plank(g, r, 0, 0, 256, 256, '#d7d9d2', {ink: 7, worn: 1}); for (let i = 0; i < 9; i++) { const y = r() * 256, x = r() < .5 ? 6 : 214; g.fillStyle = 'rgba(96,58,30,.55)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 * r() + 8, y + 7); g.lineTo(x + 12, y + 20 + r() * 20); g.lineTo(x, y + 24); g.fill(); } },
    cubeta: (g, r) => { for (let i = 0; i < 5; i++) plank(g, r, i * 51.2, 0, 51.2, 256, i % 2 ? '#b89a4c' : '#a88a40', {ink: 6}); g.fillStyle = fade(g, 0, 0, 0, 256, [[0, 'rgba(255,240,180,.25)'], [.5, 'rgba(0,0,0,0)'], [1, 'rgba(30,18,4,.4)']]); g.fillRect(0, 0, 256, 256); },
    vidrio: (g, r) => { g.fillStyle = fade(g, 0, 0, 0, 256, [[0, '#e8f4f6'], [.5, '#bcd3da'], [1, '#7f9aa6']]); g.fillRect(0, 0, 256, 256); for (const [x, w, a] of [[14, 16, .85], [38, 6, .6], [226, 10, .5]]) box(g, x, 20, w, 200, `rgba(255,255,255,${a})`); g.beginPath(); [[74, 78], [120, 84], [128, 70], [182, 74], [186, 150], [176, 160], [188, 186], [132, 190], [122, 178], [112, 192], [72, 186]].forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = '#efdcae'; g.fill(); g.strokeStyle = '#4a3522'; g.lineWidth = 6; g.stroke(); disc(g, 130, 122, 17, 17, '#8e4a6e'); for (let i = 0; i < 3; i++) line(g, [[94, 150 + i * 11], [164 - i * 14, 150 + i * 11]], '#7a5c3a', 4); },
    metal: (g, r) => { g.fillStyle = fade(g, 0, 0, 256, 0, [[0, '#f0f4f6'], [.16, '#c3cbd2'], [.7, '#9da7b1'], [1, '#6d7783']]); g.fillRect(0, 0, 256, 256); for (let i = 0; i < 30; i++) disc(g, r() * 256, r() * 256, 8 + r() * 15, 5 + r() * 9, i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(40,48,60,.13)', r() * 3); g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const x = r() * 230, y = r() * 230; line(g, [[x, y], [x + 26 * r() + 8, y + 12]], i % 2 ? 'rgba(255,255,255,.7)' : 'rgba(34,40,50,.5)', 3); } g.strokeStyle = '#2a2f38'; g.lineWidth = 9; g.strokeRect(0, 0, 256, 256); },
    mimbre: (g) => { box(g, 0, 0, 256, 256, '#5c3a1a'); for (let j = 0; j < 8; j++) for (let i = -1; i < 8; i++) { const x = i * 36 + (j % 2) * 18, y = j * 32; g.fillStyle = fade(g, 0, y, 0, y + 30, [[0, '#e6bd77'], [.5, '#c79750'], [1, '#855826']]); g.beginPath(); g.ellipse(x + 17, y + 16, 20, 13, 0, 0, TAU); g.fill(); g.strokeStyle = '#40260f'; g.lineWidth = 3; g.stroke(); } },
    mango: (g, r) => { plank(g, r, 0, 0, 256, 256, '#b98a56', {ink: 0}); plank(g, r, 0, 0, 128, 256, '#c4955f', {ink: 0}); },
    heno: (g, r) => { box(g, 0, 0, 256, 256, '#a97b26'); g.lineCap = 'round'; for (let i = 0; i < 190; i++) { const x = r() * 256, y = r() * 256, a = (r() - .5) * 1.1, l = 26 + r() * 40; line(g, [[x, y], [x + sin(a) * l, y + cos(a) * l]], ['#e8c65c', '#d3a63c', '#f5dd86', '#8a5f1a'][floor(r() * 4)], 3 + r() * 3.5); } },
    col: (g, r) => { box(g, 0, 0, 256, 256, '#3f7a3a'); for (let i = 0; i < 16; i++) { const x = r() * 256, y = r() * 256, s = 40 + r() * 26; disc(g, x, y + 5, s, s * .8, 'rgba(18,50,24,.55)'); disc(g, x, y, s, s * .8, ['#7fbe5a', '#9ad06c', '#68ab50'][i % 3]); g.strokeStyle = '#2b5e30'; g.lineWidth = 3; g.stroke(); for (let k = -2; k < 3; k++) line(g, [[x, y + s * .7], [x + k * s * .34, y - s * .5]], 'rgba(232,255,206,.75)', 3.4); } },
    pan: (g, r) => { g.fillStyle = fade(g, 0, 0, 0, 256, [[0, '#e0a04e'], [.6, '#c07a30'], [1, '#87501f']]); g.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) { const x = 20 + i * 62; g.save(); g.translate(x + 18, 122); g.rotate(.42); disc(g, 0, 0, 17, 62, '#8a5020'); disc(g, 0, 2, 11, 55, '#f3d9a0'); g.restore(); } for (let i = 0; i < 22; i++) disc(g, r() * 256, r() * 256, 4, 2.5, 'rgba(255,240,206,.65)', r() * 3); },
    queso: (g, r) => { g.fillStyle = fade(g, 0, 0, 0, 256, [[0, '#f8d766'], [1, '#d69a2c']]); g.fillRect(0, 0, 256, 256); for (let i = 0; i < 13; i++) { const x = r() * 256, y = r() * 256, s = 8 + r() * 15; disc(g, x, y, s, s * .8, '#a8701c'); disc(g, x + 2, y + 3, s * .78, s * .6, '#d99f34'); } },
    pez: (g) => { g.fillStyle = fade(g, 0, 0, 0, 256, [[0, '#4d7d92'], [.45, '#9fc2ca'], [1, '#f1efe2']]); g.fillRect(0, 0, 256, 256); g.lineWidth = 3; g.strokeStyle = 'rgba(30,62,80,.5)'; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(i * 28 + (j % 2) * 14 - 20, j * 26 + 12, 15, -1.2, 1.2); g.stroke(); } g.fillStyle = 'rgba(63,104,120,.9)'; g.fillRect(196, 0, 60, 256); line(g, [[196, 20], [182, 128], [196, 236]], '#24485a', 7); disc(g, 226, 104, 16, 16, '#fdf6da'); disc(g, 228, 104, 8.5, 8.5, '#14181c'); },
    calabaza: (g) => { for (let i = 0; i < 6; i++) { g.fillStyle = fade(g, i * 42.7, 0, i * 42.7 + 42.7, 0, [[0, '#8a3f0c'], [.25, '#e57f22'], [.55, '#f7a040'], [1, '#a54d10']]); g.fillRect(i * 42.7, 0, 43.5, 256); } },
    tierra: (g, r) => { box(g, 0, 0, 256, 256, '#6d4a2c'); for (let i = 0; i < 60; i++) { const x = r() * 256, y = r() * 256, s = 8 + r() * 15; disc(g, x, y + 4, s, s * .66, 'rgba(36,20,10,.7)'); disc(g, x, y, s, s * .62, ['#8a6038', '#7b5330', '#9c7046'][i % 3]); } for (let i = 0; i < 12; i++) disc(g, r() * 256, r() * 256, 5, 4, '#b7a58a'); },
    brasas: (g, r) => { box(g, 0, 0, 256, 256, '#ff7a1c'); for (let i = 0; i < 46; i++) { const x = r() * 256, y = r() * 256, s = 13 + r() * 15; g.fillStyle = i % 4 ? '#2c1a1a' : '#ffd25a'; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, d = s * (.6 + r() * .5); g.lineTo(x + cos(a) * d, y + sin(a) * d); } g.fill(); if (i % 4) { g.strokeStyle = '#ff9c34'; g.lineWidth = 4; g.stroke(); } } },
    cuero: (g, r) => { box(g, 0, 0, 256, 256, '#7d4c2c'); for (let i = 0; i < 18; i++) disc(g, r() * 256, r() * 256, 16 + r() * 24, 10 + r() * 14, i % 2 ? 'rgba(255,206,150,.10)' : 'rgba(40,16,8,.14)', r() * 3); g.setLineDash([13, 9]); g.strokeStyle = '#e2bd86'; g.lineWidth = 5; g.strokeRect(17, 17, 222, 222); g.setLineDash([]); g.strokeStyle = INK; g.lineWidth = 9; g.strokeRect(0, 0, 256, 256); },
    escudo: (g, r) => { for (let i = 0; i < 6; i++) plank(g, r, i * 42.7, 0, 42.7, 256, i % 2 ? '#b67634' : '#9f6428'); g.strokeStyle = '#1d2027'; g.lineWidth = 42; g.beginPath(); g.arc(128, 128, 112, 0, TAU); g.stroke(); g.strokeStyle = '#98a2ae'; g.lineWidth = 33; g.stroke(); g.strokeStyle = '#d5dce3'; g.lineWidth = 6; g.beginPath(); g.arc(128, 126, 122, 0, TAU); g.stroke(); for (let i = 0; i < 8; i++) nail(g, 128 + cos(i / 8 * TAU) * 112, 128 + sin(i / 8 * TAU) * 112, 7); disc(g, 130, 134, 35, 35, 'rgba(20,10,6,.6)'); disc(g, 128, 128, 32, 32, '#8b95a1'); disc(g, 118, 116, 13, 10, '#eef3f6'); },
    libros: (g, r) => { box(g, 0, 0, 256, 256, '#1c1210'); let x = 2; while (x < 250) { const w = 22 + r() * 17, h = 186 + r() * 62, t = ['#8c2f2c', '#2f5f7a', '#4f7038', '#b0823a', '#5d3a6e', '#b9a888'][floor(r() * 6)]; g.fillStyle = fade(g, x, 0, x + w, 0, [[0, mixc(t, .7)], [.35, mixc(t, 1.2)], [1, mixc(t, .55)]]); g.fillRect(x, 256 - h, w - 3, h); for (const k of [.16, .72]) box(g, x, 256 - h + h * k, w - 3, 8, '#e3bd62'); x += w; } },
    tela: (g, r) => { box(g, 0, 0, 256, 256, '#e4e0d6'); for (let i = 0; i < 6; i++) { const x = i * 44 + r() * 18; g.fillStyle = fade(g, x, 0, x + 40, 0, [[0, 'rgba(70,60,70,.0)'], [.4, 'rgba(70,60,70,.28)'], [.55, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(x, 0, 40, 256); } box(g, 0, 0, 256, 9, 'rgba(60,46,50,.4)'); box(g, 0, 238, 256, 18, 'rgba(60,46,50,.28)'); },
    corte: (g) => { box(g, 0, 0, 256, 256, '#5e3d22'); disc(g, 128, 128, 116, 116, '#d9ab6c'); g.lineWidth = 5; for (let i = 1; i < 7; i++) { g.strokeStyle = i % 2 ? '#a9743c' : '#c08c4e'; g.beginPath(); g.ellipse(126 + i, 128 - i, i * 17, i * 16, .3, 0, TAU); g.stroke(); } line(g, [[128, 128], [200, 66]], '#6d4522', 7); line(g, [[128, 128], [70, 190]], '#6d4522', 5); },
    muela: (g, r) => { box(g, 0, 0, 256, 256, '#b3ab9e'); for (let i = 0; i < 70; i++) disc(g, r() * 256, r() * 256, 3 + r() * 6, 2 + r() * 4, i % 2 ? 'rgba(70,62,56,.3)' : 'rgba(255,255,250,.45)'); g.strokeStyle = 'rgba(80,70,62,.5)'; g.lineWidth = 5; for (const k of [44, 84, 116]) { g.beginPath(); g.arc(128, 128, k, 0, TAU); g.stroke(); } },
    soga: (g) => { box(g, 0, 0, 256, 256, '#6b4b26'); g.lineCap = 'round'; for (let i = -6; i < 14; i++) { line(g, [[-10, i * 32], [266, i * 32 + 96]], '#c9a362', 21); line(g, [[-10, i * 32 - 5], [266, i * 32 + 91]], '#eacb90', 6); } },
    corcho: (g, r) => { box(g, 0, 0, 256, 256, '#cf9a5c'); for (let i = 0; i < 40; i++) disc(g, r() * 256, r() * 256, 4 + r() * 9, 3 + r() * 5, i % 2 ? 'rgba(96,54,22,.5)' : 'rgba(255,224,170,.4)', r() * 3); }
  };
  const beaten = (g, r, n, a, b) => { for (let i = 0; i < n; i++) { const x = r() * 256, y = r() * 256, s = 12 + r() * 20; disc(g, x + 2, y + 3, s, s * .7, b, r() * 3); disc(g, x, y, s * .86, s * .56, a, r() * 3); } };
  Object.assign(PAINT, {
    // Pelo neutral sin costuras ni bordados. El color real lo lleva la malla.
    pelaje:(g,r)=>{box(g,0,0,256,256,'#f4eee5');for(let i=0;i<1200;i++){const x=r()*256,y=r()*256;line(g,[[x,y],[x+(r()-.5)*2,y+2+r()*4]],i%2?'rgba(130,110,90,.055)':'rgba(255,255,255,.18)',.8);}},

    // Acero trabajado: golpes del martillo, raspones y el canto pulido hacia la punta (arriba).
    acero: (g, r) => { box(g, 0, 0, 256, 256, '#8b96a2'); beaten(g, r, 34, 'rgba(214,224,232,.20)', 'rgba(44,54,68,.20)'); g.fillStyle = fade(g, 0, 0, 0, 256, [[0, 'rgba(255,255,255,.85)'], [.13, 'rgba(232,240,246,.55)'], [.2, 'rgba(255,255,255,0)'], [.7, 'rgba(0,0,0,0)'], [1, 'rgba(24,28,40,.5)']]); g.fillRect(0, 0, 256, 256); g.lineCap = 'round'; for (let i = 0; i < 16; i++) { const x = r() * 240, y = r() * 240; line(g, [[x, y], [x + 8 + r() * 30, y - 6 + r() * 14]], i % 2 ? 'rgba(255,255,255,.6)' : 'rgba(30,38,50,.42)', 2.4); } for (let i = 0; i < 9; i++) disc(g, r() * 256, 150 + r() * 100, 4 + r() * 8, 3 + r() * 5, 'rgba(120,70,40,.32)', r() * 3); box(g, 0, 0, 9, 256, 'rgba(255,255,255,.4)'); box(g, 247, 0, 9, 256, 'rgba(24,28,38,.4)'); },
    // Hoja: a la izquierda el lomo oscuro, a la derecha el filo recién asentado con sus mellas.
    filo: (g, r) => { box(g, 0, 0, 256, 256, '#76818e'); beaten(g, r, 26, 'rgba(210,222,232,.17)', 'rgba(36,46,60,.22)'); box(g, 0, 0, 40, 256, 'rgba(36,40,52,.55)'); for (let i = 0; i < 7; i++) disc(g, 10 + r() * 90, r() * 256, 5 + r() * 9, 4 + r() * 6, 'rgba(124,70,38,.36)', r() * 3); g.fillStyle = fade(g, 158, 0, 256, 0, [[0, '#a9b6c1'], [.3, '#cdd7de'], [1, '#ffffff']]); g.beginPath(); g.moveTo(256, 0); g.lineTo(168, 0); for (let y = 0; y <= 256; y += 32) g.lineTo(162 + r() * 12, y); g.lineTo(256, 256); g.fill(); line(g, Array.from({length: 9}, (_, i) => [162 + r() * 8, i * 32]), 'rgba(40,50,64,.75)', 4); for (let i = 0; i < 22; i++) { const y = r() * 256; line(g, [[186 + r() * 20, y], [250, y - 8 + r() * 6]], 'rgba(120,136,150,.5)', 2); } for (let i = 0; i < 4; i++) { const y = 20 + r() * 210; g.fillStyle = '#5a6674'; g.beginPath(); g.moveTo(256, y - 7); g.lineTo(240, y); g.lineTo(256, y + 6); g.fill(); } },
    fierro: (g, r) => { box(g, 0, 0, 256, 256, '#4c515b'); beaten(g, r, 40, 'rgba(150,162,176,.26)', 'rgba(16,18,26,.34)'); for (let i = 0; i < 12; i++) disc(g, r() * 256, r() * 256, 5 + r() * 12, 4 + r() * 7, 'rgba(134,74,40,.3)', r() * 3); g.fillStyle = fade(g, 0, 0, 0, 256, [[0, 'rgba(210,220,230,.5)'], [.14, 'rgba(210,220,230,0)'], [.86, 'rgba(0,0,0,0)'], [1, 'rgba(8,10,16,.5)']]); g.fillRect(0, 0, 256, 256); box(g, 0, 0, 8, 256, 'rgba(210,220,232,.4)'); },
    laton: (g, r) => { box(g, 0, 0, 256, 256, '#c08a34'); beaten(g, r, 26, 'rgba(255,232,150,.34)', 'rgba(92,48,10,.24)'); g.fillStyle = fade(g, 0, 0, 0, 256, [[0, 'rgba(255,246,190,.75)'], [.2, 'rgba(255,240,170,0)'], [.75, 'rgba(0,0,0,0)'], [1, 'rgba(70,34,6,.5)']]); g.fillRect(0, 0, 256, 256); },
    // Asta: veta corrida a lo largo, nudos, el centro pulido por las manos y las puntas sucias.
    asta: (g, r) => { box(g, 0, 0, 256, 256, '#b3824c'); g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const x = r() * 256, w = (r() - .5) * 22, y = r() * 200, l = 60 + r() * 190; line(g, [[x, y], [x + w, y + l * .5], [x + w * .3, y + l]], i % 3 ? `rgba(84,46,18,${.25 + r() * .3})` : 'rgba(255,222,164,.38)', 3 + r() * 5); } for (let i = 0; i < 3; i++) { const x = 30 + r() * 196, y = 30 + r() * 196; disc(g, x, y, 14, 7, 'rgba(76,38,14,.65)'); disc(g, x, y, 8, 3.5, '#c79862'); } g.fillStyle = fade(g, 0, 0, 0, 256, [[0, 'rgba(48,24,10,.55)'], [.10, 'rgba(48,24,10,0)'], [.5, 'rgba(255,220,160,.16)'], [.86, 'rgba(48,24,10,0)'], [1, 'rgba(48,24,10,.6)']]); g.fillRect(0, 0, 256, 256); g.fillStyle = fade(g, 0, 0, 256, 0, [[0, 'rgba(50,24,10,.32)'], [.3, 'rgba(255,230,180,.26)'], [.6, 'rgba(0,0,0,0)'], [1, 'rgba(50,24,10,.36)']]); g.fillRect(0, 0, 256, 256); },
    // Una vuelta de cuero: sombra en las orillas, brillo al centro y sus puntadas.
    liga: (g, r) => { box(g, 0, 0, 256, 256, '#6a3d24'); for (let i = 0; i < 16; i++) disc(g, r() * 256, r() * 256, 14 + r() * 26, 8 + r() * 12, i % 2 ? 'rgba(255,196,136,.14)' : 'rgba(30,12,6,.2)', r() * 3); g.fillStyle = fade(g, 0, 0, 0, 256, [[0, '#24110a'], [.2, 'rgba(36,17,10,0)'], [.5, 'rgba(236,170,112,.5)'], [.8, 'rgba(36,17,10,0)'], [1, '#24110a']]); g.fillRect(0, 0, 256, 256); }
  });
  function paint(g, size = SIDE) { NAMES.forEach((n, i) => { let s = 7919 * (i + 1); const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let k = 0; k < 3; k++) r(); g.save(); g.scale(size / SIDE, size / SIDE); g.translate(i % COLS * SIDE, floor(i / COLS) * SIDE); g.beginPath(); g.rect(0, 0, SIDE, SIDE); g.clip(); PAINT[n](g, r); g.restore(); }); }

  // ---- formas con su pintura puesta. Se arman en su propio sitio (el piso en y = 0) y luego se colocan.
  const nrm = a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function bounds(s) { s.lo = [1e9, 1e9, 1e9]; s.hi = [-1e9, -1e9, -1e9]; for (const f of s.faces) for (const p of f) for (let k = 0; k < 3; k++) { s.lo[k] = min(s.lo[k], p[k]); s.hi[k] = max(s.hi[k], p[k]); } return s; }
  /* Torno: un perfil [[radio, altura, pintura], …] girado. La pintura de cada punto vale hasta el siguiente. turns: cuántas veces da la vuelta el cuadro.
   * No choca con nada: para eso va aparte un bloque sencillo. */
  function lathe(prof, {at = null, ...o} = {}) { const s = torneado(prof, o); return at ? put([s], {x: at[0], y: at[1], z: at[2]})[0] : s; }
  function torneado(prof, {n = 10, turns = 2, tint = '#ffffff', smooth = true, ink = null, spin = 0, open = 1, disc = 0, bump = 0} = {}) {
    const faces = [], planes = [], uv = [], nr = [], edges = []; let cell = null; const runs = []; prof.forEach((p, i) => { if (p[2]) cell = p[2]; if (i + 1 === prof.length) return; const q = prof[i + 1], l = hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-6) return; const flat = abs(q[1] - p[1]) < 1e-4, last = runs[runs.length - 1]; if (last && last.cell === cell && !flat && !last.flat && !p[2]) { last.l += l; last.to.push([i, last.l - l, last.l]); } else runs.push({cell, flat, l, to: [[i, 0, l]]}); });
    const ang = i => spin + i / n * TAU; for (const run of runs) for (const [i, a, b] of run.to) { const p = prof[i], q = prof[i + 1], N2 = nrm([q[1] - p[1], p[0] - q[0], 0]), R = disc || max(p[0], q[0]) || 1, face = run.flat || disc && run.cell === prof[0][2], wob = (j, k) => bump ? 1 + bump * sin(j * 2.3 + (k % n) * 2.9) * (j && j < prof.length - 1 ? 1 : .5) : 1, v0 = a / run.l, v1 = b / run.l;
      for (let k = 0; k < n * open; k++) { const A = ang(k), B = ang(k + 1), M = (A + B) / 2, pt = (r, y, t) => [sin(t) * r, y, cos(t) * r], f = [], t = [], m = [], put = (pr, t0, v, u) => { const kk = t0 === A ? k : k + 1; f.push(pt(pr[0] * wob(prof.indexOf(pr), kk), pr[1], t0)); t.push(face ? uvOf(run.cell, .5 + sin(t0) * pr[0] / R * .5, .5 - cos(t0) * pr[0] / R * .5) : uvOf(run.cell, u, v)); const w = smooth ? t0 : M; m.push([sin(w) * N2[0], N2[1], cos(w) * N2[0]]); }, U = k / n * turns % 1, V = U + turns / n;
        put(p, A, v0, U); put(p, B, v0, V); if (q[0] > 1e-5) put(q, B, v1, V); put(q, A, v1, q[0] > 1e-5 ? U : (U + V) / 2); if (p[0] <= 1e-5) { f.shift(); t.shift(); m.shift(); }
        const N = [sin(M) * N2[0], N2[1], cos(M) * N2[0]]; faces.push(f); uv.push(t); nr.push(m); planes.push([...N, dot(N, f[0])]); } }
    for (const i of ink || []) for (let k = 0; k < n * open; k++) { const p = prof[i], A = ang(k), B = ang(k + 1); edges.push([[sin(A) * p[0] * 1.012, p[1], cos(A) * p[0] * 1.012], [sin(B) * p[0] * 1.012, p[1], cos(B) * p[0] * 1.012]]); }
    return bounds({mat: 'cosas', tint, faces, planes, uv, nrm: nr, edges, ghost: true});
  }
  // Caja o tabla. side y top: la pintura de los costados y de arriba. La veta sigue el lado largo.
  const GRAIN = new Set(['mango', 'pintada', 'metal', 'soga', 'tela']);
  function skin(s, side, top = side) { s.mat = 'cosas'; s.uv = s.faces.map((f, i) => { const N = s.planes[i], flat = abs(N[1]) > .8, l = hypot(N[0], N[2]) || 1, L = flat ? [1, 0, 0] : [N[2] / l, 0, -N[0] / l], V = flat ? [0, 0, -1] : nrm([-N[0] * N[1], l * l, -N[2] * N[1]]), a = f.map(p => dot(p, L)), b = f.map(p => dot(p, V)), a0 = min(...a), b0 = min(...b), w = max(...a) - a0 || 1, h = max(...b) - b0 || 1, name = flat ? top : side, turn = GRAIN.has(name) && w > h; return f.map((_, k) => { const u = (a[k] - a0) / w, v = (b[k] - b0) / h; return turn ? uvOf(name, v, u) : uvOf(name, u, v); }); }); return s; }
  const slab = (w, h, d, side, {at = [0, 0, 0], top = side, yaw = 0, tint = '#ffffff', ...more} = {}) => skin(F.box(at[0], at[1], at[2], w, h, d, yaw, {ghost: true, tint, ...more}), side, top);
  const stick = (a, b, w, side = 'mango', {h = w, tint = '#ffffff', ...more} = {}) => skin(F.beam(a, b, w, h, {ghost: true, tint, ...more}), side);
  // Gira (yaw, luego tip hacia el frente y roll hacia un lado) y coloca una lista de piezas.
  function put(list, {x = 0, y = 0, z = 0, yaw = 0, tip = 0, roll = 0, size = 1} = {}) {
    const cy = cos(yaw), sy = sin(yaw), ct = cos(tip), st = sin(tip), cr = cos(roll), sr = sin(roll), R = p => { let [a, b, c] = p; [a, b] = [a * cr - b * sr, a * sr + b * cr]; [b, c] = [b * ct - c * st, b * st + c * ct]; return [a * cy + c * sy, b, c * cy - a * sy]; }, T = p => { const q = R(p); return [q[0] * size + x, q[1] * size + y, q[2] * size + z]; };
    return list.flat().map(s => { const faces = s.faces.map(f => f.map(T)), o = {...s, faces, planes: s.planes.map((P, i) => { const N = R(P); return [...N, dot(N, faces[i][0])]; })}; if (s.nrm) o.nrm = s.nrm.map(f => f.map(R)); if (s.edges) o.edges = s.edges.map(e => e.map(T)); return bounds(o); });
  }
  const solid = (r, h, mat = 'tabla', n = 8) => F.post(0, 0, 0, r, h, {mat, hidden: true}, n), block = (w, h, d, mat = 'tabla') => F.box(0, 0, 0, w, h, d, 0, {mat, hidden: true});
  const pick = (seed, list) => { const r = F.dice('cosa' + seed); return list[floor(r() * list.length)]; };

  // ---- catálogo
  const FILL = {manzanas: ['manzanas', .10], monedas: ['monedas', .08], pescado: ['pez', .06], grano: ['heno', .10], col: ['col', .12], pan: ['pan', .10], calabaza: ['calabaza', .10], queso: ['queso', .06]};
  function barrel(r = .36, h = .95, tipo = 'cerrado', tint = '#ffffff') {
    const body = [[r * .82, 0, 'barril'], [r * .95, h * .26], [r, h * .5], [r * .95, h * .74], [r * .82, h], [r * .72, h, 'cubeta'], [r * .72, h - .05, 'cubeta']], o = {n: 12, turns: 2, tint, ink: [0, 4, 5]};
    if (tipo === 'cerrado') return [lathe([...body.slice(0, 5), [r * .82, h, 'cubeta'], [r * .72, h - .001], [r * .72, h - .035, 'tapa'], [0, h - .035]], o)]; body[5] = [r * .82, h, 'cubeta']; body[6] = [r * .72, h - .001, 'cubeta']; const f = FILL[tipo], low = tipo === 'abierto' ? h * .12 : h - .12, out = [lathe([...body, [r * .72, low, 'cubeta'], [0, low]], {...o, tint: tipo === 'abierto' ? mix(tint, .82) : tint})];
    if (f) out.push(lathe([[r * .72, low + .02, f[0]], [r * .5, low + .02 + f[1] * .7], [0, low + .03 + f[1]]], {n: 10, turns: 1, spin: .3})); if (tipo === 'agua') out.push(lathe([[r * .72, h - .10, 'tela'], [0, h - .10]], {n: 12, tint: '#4fb4cc'})); return out;
  }
  // Cuña: gruesa en z = 0, afilada en z = d.
  const wedge = (w0, h0, w1, h1, d, side = 'metal', tint = '#c3cad2') => { const q = (w, h, z) => [[-w / 2, -h / 2, z], [w / 2, -h / 2, z], [w / 2, h / 2, z], [-w / 2, h / 2, z]], A = q(w0, h0, 0), B = q(w1, h1, d); return skin(F.solid([A, B, ...[0, 1, 2, 3].map(i => [A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]])], {ghost: true, tint}), side); };
  const mix = (c, k) => '#' + [1, 3, 5].map(i => max(0, min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
  function crate(s = .9, h = s, tipo = 'caja', tint = '#ffffff') {
    if (tipo === 'caja' || tipo === 'hierro') return [slab(s, h, s, tipo, {tint, ghost: false})]; const t = .05, w = s / 2 - t / 2, f = FILL[tipo], top = h - .07; // abierta: cuatro costados y lo que traiga
    return [block(s, h, s), slab(s, h, t, 'caja', {at: [0, 0, w], tint}), slab(s, h, t, 'caja', {at: [0, 0, -w], tint}), slab(t, h, s - t * 2, 'caja', {at: [w, 0, 0], tint}), slab(t, h, s - t * 2, 'caja', {at: [-w, 0, 0], tint}), slab(s - t, .03, s - t, 'tapa', {at: [0, f ? top - .06 : .04, 0], tint: mix(tint, .7), ink: false}), ...(f ? [lathe([[s * .62, top - .02, f[0]], [s * .4, top + f[1] * .4], [0, top + f[1] * .7]], {n: 4, turns: 1, spin: PI / 4})] : [])];
  }
  const sack = (tint = '#ffffff', open = null) => [lathe([[.20, 0, 'costal'], [.29, .12], [.28, .32], [.19, .48], ...(open ? [[.23, .55], [.17, .53]] : [[.09, .53], [.14, .62], [.04, .60]])], {n: 9, turns: 1, tint, ink: [0, 3]}), ...(open && FILL[open] ? [lathe([[.18, .5, FILL[open][0]], [0, .60]], {n: 8, turns: 1})] : [])];
  // Cubeta de dovelas gruesas con aros de la misma madera y asa.
  const bucket = (fill = null, handle = true) => [lathe([[.155, 0, 'cubeta'], [.155, .055], [.135, .06, 'cubeta'], [.15, .25], [.175, .255, 'cubeta'], [.18, .315], [.18, .315, 'cubeta'], [.14, .314], [.13, fill ? .26 : .05, fill === 'agua' ? 'tela' : 'cubeta'], [0, fill ? .26 : .05]].filter((p, i, l) => !i || p[0] !== l[i - 1][0] || p[1] !== l[i - 1][1]), {n: 8, turns: 1, smooth: false, ink: [0, 1, 4, 5]}), ...(fill === 'agua' ? [lathe([[.142, .27, 'tela'], [0, .27]], {n: 8, tint: '#4fb4cc'})] : []), ...(handle ? [[-.17, .30, -.15, .44], [-.15, .44, 0, .52], [0, .52, .15, .44], [.15, .44, .17, .30]].map(([a, b, c, d]) => stick([a, b, 0], [c, d, 0], .014, 'metal', {ink: false})) : [])];
  const jug = (size = 1, tint = '#ffffff') => put([lathe([[.10, 0, 'barro'], [.19, .09], [.245, .24], [.215, .39], [.12, .50], [.11, .54, 'corcho'], [.15, .57], [.15, .61, 'corcho'], [.10, .609], [.09, .52, 'cuero'], [0, .52]], {n: 11, turns: 1, tint, ink: [0, 7]})], {size});
  // Botellas: redonda, facetada, pirámide, cuadrada y hexagonal. La etiqueta va pintada.
  const FLASK = [{n: 12, p: [[.03, 0], [.075, .025], [.095, .09], [.075, .155], [.03, .185]]}, {n: 5, p: [[.012, 0], [.095, .075], [.075, .15], [.03, .175]], flat: true}, {n: 4, p: [[.085, 0], [.085, .015], [.03, .19]], flat: true}, {n: 4, p: [[.07, 0], [.078, .01], [.078, .13], [.03, .185]], flat: true}, {n: 6, p: [[.05, 0], [.068, .015], [.068, .12], [.028, .175]], flat: true}];
  const bottle = (kind = 0, tint = '#7fb0cf') => { const f = FLASK[kind % 5], y = f.p[f.p.length - 1][1]; return [lathe([...f.p.map((p, i) => i ? p : [...p, 'vidrio']), [.026, y + .07], [.036, y + .072, 'metal'], [.036, y + .10], [.02, y + .10, 'corcho'], [.022, y + .122], [0, y + .124]], {n: f.n, turns: 1, tint, smooth: !f.flat, spin: f.n === 4 ? PI / 4 : 0, ink: f.flat ? [1] : []})]; };
  const bush = (r = .55, h = .85, bloom = false, tint = '#ffffff') => [lathe([[r * .80, 0, bloom ? 'flores' : 'hojas'], [r, h * .22], [r * .96, h * .5], [r * .70, h * .8], [r * .34, h * .96], [0, h]], {n: 11, turns: 2, tint, bump: .11})];
  const basket = (fill = null, r = .2) => [lathe([[r * .72, 0, 'mimbre'], [r, .17], [r * 1.05, .19, 'soga'], [r * .92, .20], [r * .9, .13, 'mimbre'], [0, .13]], {n: 10, turns: 2, ink: [0, 2]}), ...(fill && FILL[fill] ? [lathe([[r * .92, .15, FILL[fill][0]], [r * .55, .15 + FILL[fill][1] * .9], [0, .16 + FILL[fill][1]]], {n: 9, turns: 1})] : [])];
  const fish = (l = .3) => put([lathe([[0, 0, 'pez'], [.045, l * .3], [.05, l * .55], [.03, l * .85], [0, l]], {n: 6, turns: 1}), skin(F.solid([[[-.004, -.05, -.05], [-.004, .03, 0], [-.004, -.05, .05]], [[.004, -.05, -.05], [.004, .03, 0], [.004, -.05, .05]]], {ghost: true, tint: '#6f9fb0'}), 'metal')], {tip: PI / 2});
  const log = (l = .5, r = .09, tint = '#ffffff') => put([lathe([[0, 0, 'corte'], [r, 0, 'mango'], [r, l], [r, l, 'corte'], [0, l]].filter((p, i) => i !== 3).map((p, i) => i === 2 ? [r, l, 'corte'] : p), {n: 7, turns: 1, tint: mix(tint, .82), ink: [1, 2]})], {tip: PI / 2, z: -l / 2, y: r});
  const wheel = (r = .3, w = .07, cell = 'tapa', edge = 'mango', tint = '#ffffff') => put([lathe([[0, 0, cell], [r, 0, edge], [r, w, cell], [0, w]], {n: 12, turns: 2, tint, ink: [1, 2]})], {roll: PI / 2, x: w / 2});

  // Tinaja de boca ancha: el agua de la casa. Sin tapa, para que se vea cuánta queda.
  const vat = (tint = '#ffffff') => [lathe([[.20, 0, 'barro'], [.31, .14], [.355, .36], [.31, .60], [.255, .67], [.285, .72, 'corcho'], [.285, .735, 'barro'], [.245, .735], [.235, .66, 'cuero'], [.25, .12], [0, .12]], {n: 13, turns: 2, tint, ink: [0, 6]})];
  const at = o => ({x: o.x, y: o.y || 0, z: o.z, yaw: o.yaw || 0}), here = o => 'k' + Math.round(o.x * 10) + '·' + Math.round(o.z * 10);
  // Lo chico y lo blando no estorba: se pasa por encima o entre las hojas, sin chocar.
  const LOOSE = ['brazada', 'costal', 'cubeta', 'vasija', 'canasta', 'arbusto'];
  // Caballo de tiro y carro de abasto. Pie de modelo en y=0, cabeza hacia +z.
  // Piezas visibles de bajo polígono; colisión simple separada, igual que el resto del catálogo.
  // Malla de anillos: mantiene volumen y silueta con pocas facetas.
  function loft(rows, tint, cell = 'cuero') {
    const n=rows[0].length,faces=[rows[0],rows[rows.length-1]];
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n;faces.push([rows[j][i],rows[j][k],rows[j+1][k],rows[j+1][i]]);
    }
    return skin(F.solid(faces,{ghost:true,tint}),cell);
  }
  function oval(cx,cy,cz,rx,ry,rz,tint,cell='cuero',n=6) {
    const rows=[-.68,.68].map(v=>Array.from({length:n},(_,i)=>{
      const a=i/n*TAU,r=Math.sqrt(1-v*v);return [cx+rx*r*cos(a),cy+ry*v,cz+rz*r*sin(a)];
    }));
    return loft(rows,tint,cell);
  }
  function draftHorse(tint = '#885a3a', rig = null) {
    const dark='#423027', hoof='#332d29';
    // Torso continuo de cuatro secciones, lomo, grupa y pecho.
    const torso=[[-.98,.19,.24,1.15],[-.64,.34,.42,1.15],[.38,.37,.44,1.15],[.78,.21,.31,1.2]];
    const p=[
      F.box(0,.72,0,.68,.9,1.75,0,{mat:'tabla',hidden:true}),
      loft(torso.map(([z,rx,ry,y])=>Array.from({length:6},(_,i)=>[rx*cos(i*TAU/6),y+ry*sin(i*TAU/6),z])),tint),
      ...put([oval(0,0,0,.27,.59,.35,tint)],{y:1.49,z:.76,tip:.42}),
      ...put([oval(0,0,0,.24,.29,.48,tint)],{y:1.79,z:1.13,tip:.34}),oval(0,1.59,1.46,.19,.18,.24,'#695044','cuero',4),
      ...put([oval(0,0,0,.13,.49,.14,dark,'cuero',4)],{y:1.63,z:.57,tip:.45}),
      stick([0,1.38,-.88],[0,.53,-1.04],.11,'cuero',{tint:dark})
    ];
    for(const x of [-.23,.23])for(const z of [-.64,.52]){
      const k=z<0?-.12:.08,rows=[[1.14,.115,.12,z],[.63,.085,.085,z+k],[.08,.063,.065,z+.025]];
      const leg=[loft(rows.map(([y,rx,rz,zz])=>Array.from({length:4},(_,i)=>[x+rx*cos(i*TAU/4+PI/4),y,zz+rz*sin(i*TAU/4+PI/4)])),tint),slab(.15,.10,.20,'cuero',{at:[x,.01,z+.04],tint:hoof})];
      if(rig){const pivot=[x,1.13,z];rig.push({kind:'leg',pivot:[x,1.13,z+3.12],phase:(x<0?0:.5)+(z<0?.75:0),list:put(leg,{x:-pivot[0],y:-pivot[1],z:-pivot[2]})});}
      else p.push(...leg);
    }
    for(const x of [-.12,.12]){
      const q=[[x*1.25-.045,1.97,.91],[x*1.25+.045,1.97,.91],[x*1.52,2.20,1.00]],base=[x*1.25,1.97,1.03];
      p.push(skin(F.solid([q,[q[0],base,q[1]],[q[1],base,q[2]],[q[2],base,q[0]]],{ghost:true,tint}),'cuero'));
      const X=x*1.57,eye=[[X,1.83,1.215],[X,1.875,1.215],[X,1.875,1.26],[X,1.83,1.26]];
      p.push(skin(F.solid([x>0?eye:[...eye].reverse()],{ghost:true,tint:'#171510'}),'cuero'));
    }
    return p.map(s=>s.hidden?s:{...s,ink:false});
  }
  // Caballo de tiro de silueta anatómica. Secciones elípticas siguiendo el eje
  // de cada músculo; sin alambres de arista ni cubos visibles. El volumen de
  // colisión es independiente. La versión cercana reutiliza estas piezas.
  // Las secciones se esculpen únicamente en +X y se reflejan; los dos
  // vértices de la costura son compartidos, sin dos mitades superpuestas.
  function mirrorRing(half,x=0){
    const A=half.map((p,i)=>[i===0||i===half.length-1?x:p[0]+x,p[1],p[2]]);
    return [...A,...A.slice(1,-1).reverse().map(p=>[2*x-p[0],p[1],p[2]])];
  }
  const horseSmooth=(rows,tint,cell='pelaje')=>{
    const n=rows[0].length,faces=[rows[0],rows[rows.length-1]];
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n, a=rows[j][i],b=rows[j][k],c=rows[j+1][k],d=rows[j+1][i];
      // Diagonales simétricas de los polígonos de referencia.
      if(((j+Math.min(i,n-1-i))%2)^(i>=n/2?1:0))faces.push([a,b,d],[b,c,d]);else faces.push([a,b,c],[a,c,d]);
    }
    const s=skin(F.solid(faces,{ghost:true,tint,ink:false}),cell),sum=new Map();
    for(let i=0;i<s.faces.length;i++)for(const p of s.faces[i]){
      const k=p.join(','),n=sum.get(k)||[0,0,0],f=s.planes[i];
      sum.set(k,n.map((v,j)=>v+f[j]));
    }
    // Se conserva el facetado, sin aristas de alambre. Sombreado intermedio.
    s.nrm=s.faces.map((f,i)=>f.map(p=>{const a=nrm(sum.get(p.join(','))),b=s.planes[i];return nrm(a.map((v,j)=>v*.38+b[j]*.62));}));
    return s;
  };
  // [y,z,semiancho,semialto]; sección perpendicular a la tangente.
  function horseTube(rows,tint,n=10,cell='pelaje',x=0){
    const side=Math.max(2,Math.round(n/2));
    return horseSmooth(rows.map(([y,z,w,h],j)=>{
      const a=rows[Math.max(0,j-1)],b=rows[Math.min(rows.length-1,j+1)],dy=b[0]-a[0],dz=b[1]-a[1],m=hypot(dy,dz)||1;
      return mirrorRing(Array.from({length:side+1},(_,i)=>{const t=PI*i/side;return [w*sin(t),y+dz/m*h*cos(t),z-dy/m*h*cos(t)];}),x);
    }),tint,cell);
  }
  // Coordenadas de trazado lateral de la guía de Sok (perfil ortográfico).
  // Piso y=940, centro longitudinal x=780; escala común a todas las piezas.
  // El ancho sale de la vista frontal/superior, no del grosor lateral.
  const HZ=x=>(780-x)/275,HY=y=>(940-y)/275;
  function horseProfile(rows,tint,detail,muscle=false){
    const n=detail?6:5;
    return horseSmooth(rows.map(([px,top,bottom,w,mid=(top+bottom)/2],j)=>{
      const z=HZ(px),a=HY(top),b=HY(bottom),m=HY(mid);
      return mirrorRing(Array.from({length:n+1},(_,i)=>{
        const t0=PI*i/n,theta=muscle&&i>0&&i<n?t0+.075*Math.sin(j*1.65+i*.9):t0,u=cos(theta),v=sin(theta);
        return [w*v*(1+.04*u),m+u*(u>=0?a-m:m-b),z+(muscle&&i>0&&i<n?.027*Math.sin(j*.87+i*1.37)*v:0)];
      }));
    }),tint);
  }
  function horseTorso(tint,detail){
    return horseProfile([
      [1024,535,605,.035],[1014,504,635,.21,562],[991,481,647,.31,550],
      [952,468,650,.378,548],[917,458,650,.39,548],[884,463,642,.359,547],
      [851,471,652,.325,556],[814,476,668,.326,568],[778,479,680,.353,570],
      [737,479,684,.377,570],[699,469,680,.374,568],[662,453,677,.362,565],
      [627,443,666,.34,565],[596,467,650,.29,575],[577,495,632,.22,575],[562,558,610,.055]
    ],tint,detail,true);
  }
  // Cada anillo de cuello lleva dos límites diferentes dibujados en el
  // perfil: cresta y garganta; no son cilindros de radio uniforme.
  const neckGuide=[
    [686,458,590,649,.265],[662,437,566,607,.319],
    [624,409,545,557,.284],[585,369,524,512,.245],
    [540,343,505,472,.210],[501,330,486,437,.172],
    [476,345,471,419,.126]
  ];
  function neckAt(row,t,pad=0){
    const [cx,cy,tx,ty,w]=row,A=[HY(cy),HZ(cx)],B=[HY(ty),HZ(tx)],dy=(A[0]-B[0])/2,dz=(A[1]-B[1])/2,L=hypot(dy,dz)||1;
    return [(w+pad)*sin(t),(A[0]+B[0])/2+(dy+pad*dy/L)*cos(t),(A[1]+B[1])/2+(dz+pad*dz/L)*cos(t)];
  }
  function horseEllipsoid(x,y,z,rx,ry,rz,tint,n=8){
    return horseTube([[y,z-rz,.02,.025],[y,z-rz*.55,rx*.83,ry*.83],[y,z,rx,ry],[y,z+rz*.55,rx*.83,ry*.83],[y,z+rz,.02,.025]],tint,n,'pelaje',x);
  }
  // IK de dos huesos en el plano sagital. El objetivo es el tobillo, no una
  // rotación decorativa: las pezuñas conservan el contacto durante el apoyo.
  function horseLeg(hip,front,footZ=hip[2]+(front?.027:-.18),lift=0){
    const A=front?.414:.47,B=front?.486:.52,ankle=.105+lift,dy=ankle-hip[1],dz=footZ-hip[2],
      d=min(A+B-.0005,max(.06,hypot(dy,dz))),uy=dy/(hypot(dy,dz)||1),uz=dz/(hypot(dy,dz)||1),
      along=(A*A-B*B+d*d)/(2*d),bend=Math.sqrt(max(0,A*A-along*along))*(front?-1:1),
      ky=hip[1]+uy*along-uz*bend,kz=hip[2]+uz*along+uy*bend,fy=hip[1]+uy*d,fz=hip[2]+uz*d;
    return {knee:[hip[0],ky,kz],foot:[hip[0],fy,fz],upper:Math.atan2(hip[2]-kz,hip[1]-ky),lower:Math.atan2(kz-fz,ky-fy),A,B};
  }
  // Proyecta el iris/ollar sobre la piel que realmente se dibuja.
  // Evita ojos y nariz como piezas flotantes. El contorno usa coordenadas
  // de la guía en YZ y se ajusta a cada resolución del volumen soldado.
  function horseSurfaceX(detail,y,z){
    const m=horseMalla[detail?'high':'medium'];let maxX=-Infinity;
    for(const f of m.f){
      const [a,b,c]=f.map(i=>m.v[i]),dy=b[1]-a[1],dz=b[2]-a[2],ey=c[1]-a[1],ez=c[2]-a[2],D=dy*ez-dz*ey;
      if(Math.abs(D)<1e-8)continue;
      const u=((y-a[1])*ez-(z-a[2])*ey)/D,v=(dy*(z-a[2])-dz*(y-a[1]))/D;
      if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)maxX=Math.max(maxX,a[0]+u*(b[0]-a[0])+v*(c[0]-a[0]));
    }
    return maxX;
  }
  function horseMark(detail,side,outline,tint){
    function at([px,py],offset=.012){
      const y=HY(py),z=HZ(px),maxX=horseSurfaceX(detail,y,z);
      return Number.isFinite(maxX)?[side*(maxX+offset),y,z]:null;
    }
    const center=outline.reduce((a,p)=>a.map((v,k)=>v+p[k]/outline.length),[0,0]),c=at(center),outer=outline.map(p=>at(p));
    if(!c||outer.some(p=>!p))return [];
    const triangles=outer.map((a,i)=>[c,a,outer[(i+1)%outer.length]]);
    const f=skin(F.solid([...triangles,...triangles.map(f=>[...f].reverse())],{ghost:true,tint,ink:false}),'pelaje');
    f.nrm=f.faces.map((face,i)=>face.map(()=>f.planes[i].slice(0,3)));
    return [f];
  }
  function detailedHorse(tint='#bc8050', rig=null,offset=0,detail=true){
    const dark=mix(tint,.87),mane='#39302b',hoof='#c5ae91',n=detail?10:8,q=detail?8:6,
      p=[F.box(0,.50,0,1.12,1.32,2.6,0,{mat:'tabla',hidden:true})];
    const add=(kind,list,pivot,extra={})=>{
      if(!rig){p.push(...put(list,{x:pivot[0],y:pivot[1],z:pivot[2],tip:extra.rest||0}));return;}
      rig.push({kind,list,pivot:[pivot[0],pivot[1],pivot[2]+offset],...extra});
    };
    const trunk=horseTorso(tint,detail);
    add('breath',put([trunk],{y:-1.34}),[0,1.34,0]);
    // Referencia longitudinal: dorso arqueado, garganta alta, hocico
    // descendente y mejilla profunda. El ángulo del perfil viene del trazado.
    const nr=detail?6:5,neck=horseSmooth(neckGuide.map(row=>mirrorRing(Array.from({length:nr+1},(_,i)=>neckAt(row,PI*i/nr)))),tint);
    const hair=[neck];
    // Manto continuo sobre la cresta; los extremos alternan largo y
    // corto como la guía. Se comprueba cada punto lateral contra el volumen
    // real para que no se entierre al soldar el cuello.
    const rows=[];
    for(let j=1;j<neckGuide.length-1;j++){
      const a=neckGuide[j],b=neckGuide[j+1];
      for(const f of [0,.46])rows.push(a.map((v,k)=>v+(b[k]-v)*f));
    }
    rows.push(neckGuide[neckGuide.length-1]);
    const hairStrip=rows.map((r,i)=>{
      const end=i===0?.40:i===rows.length-1?.64:i%2?1.55:.88;
      return [-Math.min(1.20,end*.76),-.47,0,.42,Math.max(.60,end)].map(t=>{
        const P=neckAt(r,t,.060),x=horseSurfaceX(detail,P[1],P[2]);
        if(Math.abs(t)>.33&&Number.isFinite(x))P[0]=Math.sign(t)*Math.max(Math.abs(P[0]),x+.032);
        return P;
      });
    });
    const strands=[];
    for(let j=0;j<hairStrip.length-1;j++)for(let k=0;k<4;k++){
      const [a,b,c,d]=[hairStrip[j][k],hairStrip[j+1][k],hairStrip[j+1][k+1],hairStrip[j][k+1]];
      strands.push([a,b,c],[a,c,d]);
    }
    const maneSurface=skin(F.solid([...strands,...strands.map(f=>[...f].reverse())],{ghost:true,tint:mane,ink:false}),'pelaje');
    maneSurface.faceTint=maneSurface.faces.map((f,i)=>['#4b3c32','#43342c','#514036','#352b27'][Math.floor(i/2)%4]);
    maneSurface.nrm=maneSurface.faces.map((f,i)=>f.map(()=>maneSurface.planes[i].slice(0,3)));hair.push(maneSurface);
    const neckPivot=[0,1.57,.56];add('neck',put(hair,{y:-neckPivot[1],z:-neckPivot[2]}),neckPivot);
    const head=horseProfile([
      [513,372,417,.048],[502,349,435,.135],[489,334,449,.163],
      [471,330,462,.178],[451,344,464,.161],[433,367,468,.142],
      [410,397,488,.126],[389,425,506,.121],[374,451,505,.115],
      [361,467,490,.078],[357,477,484,.021]
    ],tint,detail);
    const face=[head];
    for(const side of [-1,1]){
      const X=side*.125,ear=horseTube([[2.12,1.105,.061,.054],[2.23,1.15,.064,.046],[2.34,1.222,.012,.014]],tint,6,'pelaje',X);
      const inner=horseTube([[2.159,1.137,.038,.019],[2.25,1.18,.039,.015],[2.32,1.225,.006,.008]],'#6a4535',4,'pelaje',X);
      face.push(ear,inner);
      // Órbita de ojo y ollar: formas ovaladas oscuras, nada de píxeles.
      face.push(...horseMark(detail,side,[[424,391],[429,385],[437,385],[444,390],[437,396],[429,397]],'#352520'));
      face.push(...horseMark(detail,side,[[366,470],[373,470],[376,477],[374,484],[369,486],[365,480]],'#3b2923'));
      face.push(...horseMark(detail,side,[[430,389],[434,387],[437,389],[434,392]],'#9e8265'));
    }
    // Flequillo descendente sobre frente, con punta hacia dentro.
    face.push(horseTube([[2.215,1.105,.086,.033],[2.163,1.183,.123,.039],[2.108,1.238,.105,.037],[2.065,1.285,.045,.023],[2.033,1.3,.012,.007]],mane,6));
    const headPivot=[0,HY(365),HZ(477)];add('head',put(face,{y:-headPivot[1],z:-headPivot[2]}),headPivot);
    const tailPivot=[0,HY(487),HZ(1000)],tail=horseTube([[0,0,.080,.071],[-.16,-.13,.106,.10],[-.40,-.20,.125,.10],[-.66,-.24,.113,.087],[-.91,-.28,.073,.062],[-1.14,-.33,.009,.012]],mane,q);
    const locks=[tail,horseTube([[-.20,-.11,.042,.031],[-.42,-.15,.065,.053],[-.69,-.19,.053,.041],[-.95,-.24,.012,.018]],'#514035',6,'pelaje',.058),
      horseTube([[-.24,-.16,.041,.039],[-.49,-.28,.059,.061],[-.69,-.33,.041,.047],[-.88,-.39,.008,.012]],'#342925',6,'pelaje',-.047)];
    add('tail',locks,tailPivot);
    for(const side of [-1,1])for(const front of [false,true]){
      // Puntos de articulación tomados de la guía: codo/estifle cerca
      // del vientre, carpo/corvejón mucho más abajo, menudillo junto al casco.
      const z=front?HZ(644):HZ(929),hip=[side*(front?.205:.215),front?HY(664):HY(659),z],
        phase=(side<0?(front?.25:0):(front?.75:.5)),rest=horseLeg(hip,front);
      const root=[side*(front?.184:.185),front?HY(501):HY(487),front?HZ(662):HZ(908)];
      const upperShoulder=horseTube(front?[
        [1.69,.37,.045,.062],[1.57,.46,.141,.185],
        [1.40,.59,.183,.225],[1.23,.61,.173,.185],
        [1.075,.53,.129,.141],[.98,.49,.09,.087]
      ]:[
        [1.73,-.50,.063,.079],[1.61,-.61,.162,.23],
        [1.44,-.71,.210,.284],[1.26,-.66,.194,.228],
        [1.10,-.53,.146,.163],[.98,-.55,.09,.10]
      ],tint,q,'pelaje',root[0]);
      const shoulderShapes=[upperShoulder];
      if(front)shoulderShapes.push(horseTube([[1.51,.67,.035,.054],[1.40,.69,.107,.115],[1.28,.72,.132,.126],[1.15,.66,.086,.095],[1.075,.58,.047,.053]],tint,q,'pelaje',side*.105));
      add('shoulder',put(shoulderShapes,{x:-root[0],y:-root[1],z:-root[2]}),root,{hip:[hip[0],hip[1],hip[2]+offset],phase,front});
      const A=rest.A,B=rest.B;
      const upper=horseTube(front?[
        [.12,0,.105,.125],[.035,0,.118,.139],[-.09,.005,.105,.113],
        [-.22,.008,.070,.079],[-A+.07,.004,.063,.075],[-A-.025,0,.072,.082]
      ]:[
        [.13,-.03,.131,.158],[.025,-.02,.137,.166],[-.11,-.02,.111,.14],
        [-.28,-.01,.073,.102],[-A+.07,0,.065,.081],[-A-.028,0,.075,.081]
      ],tint,q);
      const lower=horseTube([[.045,0,.074,.075],[-.055,0,.074,.076],
        [-B*.34,-.015,.063,.067],[-B*.62,-.022,.060,.066],[-B*.79,-.027,.068,.076],
        [-B+.055,-.004,.073,.079],[-B-.008,.018,.065,.068]],dark,q);
      // Menudillo adelantado, casco trapezoidal inclinado hacia delante.
      const foot=horseSmooth([[-.105,.055,.091,.108],[-.064,.034,.087,.105],[.038,.005,.076,.083]].map(([y,z,w,d])=>mirrorRing(Array.from({length:q/2+1},(_,i)=>[w*sin(PI*i/(q/2)),y,z+d*cos(PI*i/(q/2))]))),hoof);
      const common={hip:[hip[0],hip[1],hip[2]+offset],phase,front,footZ:rest.foot[2]+offset,A,B};
      add('leg',[upper],hip,{...common,rest:rest.upper});
      add('shin',[lower],rest.knee,{...common,rest:rest.lower});
      add('hoof',[foot],rest.foot,common);
    }
    return p;
  }
  // Superficie soldada (voxel + reducción + espejo en Blender); no hay
  // intersecciones de pecho y hombro. Triángulos orientados hacia fuera.
  function horseHull(tint='#bd8150',detail=true,saddled=false){
    const m=horseMalla[detail?'high':'medium'],faces=m.f.map(f=>f.map(i=>m.v[i])),planes=[],sum=m.v.map(()=>[0,0,0]);
    for(let i=0;i<faces.length;i++){
      const [a,b,c]=faces[i],u=b.map((v,j)=>v-a[j]),v=c.map((x,j)=>x-a[j]),N=nrm([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);
      planes.push([...N,dot(N,a)]);for(const j of m.f[i])for(let k=0;k<3;k++)sum[j][k]+=N[k];
    }
    const s=skin(bounds({faces,planes,mat:'cosas',tint,ghost:true,ink:false}), 'pelaje');
    s.nrm=m.f.map((f,i)=>f.map(j=>{
      const N=nrm(sum[j]),guide=m.n?.[i];
      return nrm(N.map((v,k)=>guide?.length===3?.14*v+.23*planes[i][k]+.63*guide[k]:.42*v+.58*planes[i][k]));
    }));
    s.hints=m.f.map(f=>f.map(i=>m.w[i]));
    const maneOutline=[[478,330],[510,331],[548,347],[589,375],[624,405],[655,433],[675,450],[665,461],[650,448],[633,461],[620,437],[603,448],[584,414],[567,432],[548,397],[533,409],[515,374],[505,390],[491,350]];
    const inside=(x,y,poly)=>{let b=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],c=poly[j];if((a[1]>y)!==(c[1]>y)&&x<(c[0]-a[0])*(y-a[1])/(c[1]-a[1])+a[0])b=!b;}return b;};
    s.faceTint=faces.map((f,i)=>{
      const [x,y,z]=f.reduce((a,p)=>a.map((v,j)=>v+p[j]/3),[0,0,0]);
      if(saddled&&z>-.52&&z<.30&&y>1.36&&y<1.81&&(Math.abs(x)>.19||y>1.60)){
        const edge=y<1.42||z<-.44||z>.23;return edge?'#a88154':'#6f3931';
      }
      if(z>HZ(378)&&y>1.53)return mix('#8b6b51',.92+.10*(i%3));
      // Dark undercoat below the dimensional locks: no tan seams if a
      // facet intersects during neck deformation.
      if(inside(780-z*275,940-y*275,maneOutline))return '#47382f';
      const face=y>1.80&&z>1.07&&Math.abs(x)<.07;
      const n=planes[i],spot=(Y,Z,ry,rz)=>Math.exp(-(((y-Y)/ry)**2+((z-Z)/rz)**2));
      const shoulder=.11*spot(1.45,.56,.26,.23),flank=.075*spot(1.46,-.52,.23,.28);
      return mix(tint,(face?1.12:1)*(1+shoulder+flank+.07*n[1]-.025*Math.max(0,-n[1])));
    });
    return s;
  }
  function horseRig(o={}){const parts=[],body=detailedHorse(o.tint,parts,0,o.detail!==false);return {body,parts,hull:horseHull(o.tint,o.detail!==false,!!o.saddle)};}
  // Aparejo montable, independiente del tiro de la carreta. Manta curva,
  // silla de cuero con arzones, cincha y estribos de hierro huecos.
  function saddle(){
    const out=[],leather='#553723',
      beam=(a,b,w,h,c,mat='cuero')=>skin(F.beam(a,b,w,h,{ghost:true,tint:c,ink:false}),mat);
    // La manta se colorea en la piel soldada: no se superponen polígonos
    // que parpadeen o corten la tela en el pintor de la vista sencilla.
    for(let side of [-1,1])out.push(beam([side*.32,1.63,.04],[side*.37,1.32,.04],.08,.04,'#69432d'));
    // Arzones elevados y asiento hundido, volumen continuo en vez de tres
    // cajas rectangulares. El centro queda a la altura del anclaje del jinete.
    const rows=[[-.50,1.77,1.67,.13],[-.40,1.835,1.67,.238],
      [-.20,1.78,1.67,.238],[.035,1.778,1.69,.213],[.19,1.849,1.70,.192],[.28,1.78,1.70,.11]]
      .map(([z,a,b,w])=>mirrorRing([[0,a,z],[w*.72,a-.018,z],[w,(a+b)*.5,z],[w*.68,b+.012,z],[0,b,z]]));
    out.push(horseSmooth(rows,leather,'cuero'));
    return out;
  }
  function bridle(){
    const out=[],strap=(a,b,w=.03)=>skin(F.beam(a,b,w,.025,{ghost:true,tint:'#503624',ink:false}),'cuero');
    for(const s of [-1,1]){
      out.push(strap([s*.11,2.12,1.11],[s*.169,1.87,1.28]));
      out.push(strap([s*.169,1.87,1.28],[s*.116,1.74,1.47]));
      out.push(strap([s*.116,1.74,1.47],[0,1.76,1.51],.043));
      out.push(strap([s*.113,2.11,1.13],[0,2.13,1.12],.047));
    }
    return out;
  }
  const cargoSack=tint=>[lathe([[.19,0,'costal'],[.29,.22],[.10,.53],[0,.60]],{n:6,turns:1,tint})];
  const cargoBarrel=(r,h)=>[lathe([[r*.83,0,'barril'],[r,h*.5],[r*.83,h,'tapa'],[0,h]],{n:5,turns:1})];
  const wagonCargo = () => [...put(crate(.66,.60,'caja'),{x:-.38,y:.85,z:-.64}),...put(crate(.61,.47,'hierro'),{x:.36,y:.85,z:-.62}),...put(cargoBarrel(.30,.80),{x:-.35,y:.85,z:.31}),...put(cargoSack('#d9c8a3'),{x:.40,y:.85,z:.38})];
  // Hasta seis bultos representativos; nunca se dibuja un artículo que no figure en el manifiesto.
  const cargoKey=(m={})=>['raciones','sal','aceite'].map(id=>m[id]>6?2:m[id]>0?1:0).join('');
  function wagonCargoFor(m={}){
    const n=cargoKey(m).split('').map(Number),p=[];
    for(let i=0;i<n[0];i++)p.push(...put(cargoSack('#ddcbaa'),{x:.40-i*.73,y:.85,z:.88}));
    for(let i=0;i<n[1];i++)p.push(...put(crate(.59,.50,'caja'),{x:-.39+i*.75,y:.85,z:-.66}));
    for(let i=0;i<n[2];i++)p.push(...put(cargoBarrel(.28,.72),{x:-.37+i*.74,y:.85,z:.10}));
    return p;
  }
  function wagon(o,rig = null) {
    const board=(w,h,d,at)=>{const b=F.box(...at,w,h,d,0,{ghost:true,tint:'#ffffff'});return skin(F.solid(b.faces.filter((f,i)=>b.planes[i][1]>-.8 && (Math.abs(w-d)<.1||Math.abs(b.planes[i][w<d?2:0])<.8)),{ghost:true,tint:'#ffffff'}),'caja');};
    const p=[F.box(0,.25,0,1.68,1.30,2.65,0,{mat:'tabla',hidden:true}),slab(1.68,.13,2.65,'caja',{at:[0,.72,0]}),board(1.68,.52,.08,[0,.85,-1.28]),board(1.68,.36,.08,[0,.85,1.28])];
    for(const x of [-.82,.82]){
      p.push(board(.08,.52,2.65,[x,.85,0]),stick([x,.71,1.13],o.detail?[x*.49,1.10,3.44]:[x*.40,.99,3.0],.095));
      for(const z of [-.91,.91]){
        const X=x*1.20,Y=.52,r=.50;
        // Una llanta de ocho lados con agujero real y cuatro radios.
        const pieces=[],at=(k,rad,xx)=>[X+xx,Y+sin(k*TAU/8)*rad,z+cos(k*TAU/8)*rad];
        for(let k=0;k<8;k++){
          const j=(k+1)%8,A=at(k,r,-.045),B=at(j,r,-.045),C=at(j,r,.045),D=at(k,r,.045);
          const E=at(k,r-.09,-.045),G=at(j,r-.09,-.045),H=at(j,r-.09,.045),I=at(k,r-.09,.045);
          pieces.push(skin(F.solid([[A,B,G,E],[D,I,H,C],[A,D,C,B]],{ghost:true,tint:'#655849'}),'metal'));
        }
        // Dos radios diametrales, dos caras por radio.
        for(let k=0;k<2;k++){
          const a=k*2,b=a+4,angle=a*TAU/8,dy=cos(angle)*.034,dz=-sin(angle)*.034;
          const u=at(a,r-.045,0),v=at(b,r-.045,0),q=[[u[0],u[1]+dy,u[2]+dz],[u[0],u[1]-dy,u[2]-dz],[v[0],v[1]-dy,v[2]-dz],[v[0],v[1]+dy,v[2]+dz]];
          pieces.push(skin(F.solid([q,[...q].reverse()],{ghost:true,tint:'#8d6b43'}),'mango'));
        }
        const center=[[X,Y-.09,z],[X,Y,z+.09],[X,Y+.09,z],[X,Y,z-.09]],hub=[];
        for(let i=0;i<4;i++){const j=(i+1)%4;hub.push([center[i],center[j],[X-.10,Y,z]],[center[j],center[i],[X+.10,Y,z]]);}
        pieces.push(skin(F.solid(hub,{ghost:true,tint:'#554739'}),'metal'));
        if(rig)rig.push({kind:'wheel',pivot:[X,Y,z],radius:r,list:put(pieces,{x:-X,y:-Y,z:-z})});
        else p.push(...pieces);
      }
    }
    if(o.loaded!==false)p.push(...wagonCargo());
    if(o.horse!==false){
      p.push(...put(o.detail?detailedHorse(o.horseTint,rig,3.12,o.detail!=='medium'):draftHorse(o.horseTint,rig),{z:3.12}));
      // Las varas pasan a los lados del caballo y se amarran a las argollas de su collera (TiroL y TiroR del GLB).
      if(o.detail)for(const side of [-1,1])p.push(stick([side*.40,1.10,3.42],[side*.34,1.21,3.60],.045,'cuero',{tint:'#4a3325',ink:false}));
      else p.push(stick([-.39,1.01,2.75],[.39,1.01,2.75],.10,'cuero',{tint:'#4a3325'}));
    }
    return p;
  }
  // Mismo modelo del catálogo, separado en ocho pivotes para la marcha.
  // En reposo cada pieza vuelve exactamente a su posición original.
  function wagonRig(o={}){const parts=[],body=wagon({...o,loaded:false},parts);return {body,parts,...(o.detail&&o.horse!==false?{hull:horseHull(o.horseTint,o.detail!=='medium')}:null)};}
  /* Las carretas del camino sobre el mismo carro: cubierta de caravana, coche de nobles y carro militar. */
  function carromato(o) {
    const p = wagon({...o, horse: false, loaded: false}), lona = o.tint || '#d8ccae', aro = [[-.86, 1.35], [-.78, 1.95], [-.42, 2.28], [0, 2.38], [.42, 2.28], [.78, 1.95], [.86, 1.35]];
    for (let i = 0; i + 1 < aro.length; i++) { const [a, ya] = aro[i], [b, yb] = aro[i + 1], q = [[a, ya, -1.25], [b, yb, -1.25], [b, yb, 1.15], [a, ya, 1.15]]; p.push(skin(F.solid([q, [...q].reverse()], {ghost: true, tint: lona}), 'tela')); }
    for (const z of [-1.25, -.45, .35, 1.15]) for (let i = 0; i + 1 < aro.length; i++) p.push(stick([aro[i][0] * 1.02, aro[i][1] + .02, z], [aro[i + 1][0] * 1.02, aro[i + 1][1] + .02, z], .035, 'mango', {tint: '#6d5236'}));
    p.push(slab(.55, .42, .5, 'costal', {at: [-.4, .86, -.9], tint: '#e2cfa6'}), slab(.5, .45, .5, 'caja', {at: [.35, .86, -.8]}));
    return p;
  }
  function coche(o) {
    const p = wagon({...o, horse: false, loaded: false}), laca = o.tint || '#5b1f2c', oro = '#c9a23f';
    p.push(slab(1.5, 1.35, 1.75, 'caja', {at: [0, .86, -.25], tint: laca}), slab(1.72, .12, 1.98, 'caja', {at: [0, 2.21, -.25], tint: '#2b1c18'}), slab(1.3, .16, 1.5, 'caja', {at: [0, 2.33, -.25], tint: laca}));
    for (const y of [.9, 1.45, 2.16]) p.push(slab(1.54, .06, 1.79, 'laton', {at: [0, y, -.25], tint: oro}));
    for (const x of [-.76, .76]) { for (const z of [-.72, .22]) p.push(slab(.03, .5, .42, 'tapa', {at: [x, 1.58, z], tint: '#26333d'})); p.push(slab(.035, .95, .04, 'laton', {at: [x, .98, -.25], tint: oro}), slab(.06, .18, .14, 'laton', {at: [x * 1.04, 1.9, .68], tint: '#ffd98a'})); }
    p.push(slab(1.3, .14, .45, 'cuero', {at: [0, 1.2, 1.02], tint: '#3a2418'}), slab(1.3, .45, .08, 'caja', {at: [0, .86, 1.24], tint: laca}), slab(1.2, .35, .35, 'cuero', {at: [0, .86, -1.35], tint: '#4a2f1e'}));
    return p;
  }
  function militar(o) {
    const p = wagon({...o, horse: false, loaded: false}), tabla = '#5e4a34', fierro = '#4b4b50', pano = o.tint || '#7d2f2a';
    for (const x of [-.86, .86]) { p.push(slab(.12, .62, 2.62, 'caja', {at: [x, .95, 0], tint: tabla})); for (const z of [-1.2, -.4, .4, 1.2]) p.push(slab(.06, .92, .09, 'fierro', {at: [x * 1.09, .74, z], tint: fierro})); for (const z of [-.8, 0, .8]) p.push(slab(.06, .46, .42, 'fierro', {at: [x * 1.09, 1.1, z], tint: pano})); }
    p.push(slab(1.72, .62, .12, 'caja', {at: [0, .95, -1.3], tint: tabla}), stick([-.72, .9, -1.22], [-.72, 2.9, -1.22], .04, 'mango', {tint: '#5a4027'}), slab(.62, .5, .03, 'tela', {at: [-.4, 2.36, -1.22], tint: pano}));
    for (const x of [-.25, .15, .55]) p.push(stick([x, .9, -.9], [x * 1.1, 2.55, -1.18], .025, 'mango', {tint: '#8a6a44'}), slab(.07, .22, .03, 'fierro', {at: [x * 1.1, 2.55, -1.18]}));
    p.push(slab(.5, .6, .5, 'caja', {at: [.45, .86, .65], tint: tabla}), slab(.55, .45, .55, 'fierro', {at: [-.4, .86, .6], tint: fierro}));
    return p;
  }
  // Nave mercante de dos mástiles (18 m): casco afinado por cuadernas, cubierta
  // transitable, bordas, castillo de popa, aparejo y velas recogidas en puerto.
  function merchantShip(o) {
    const wood={mat:'tabla',tint:'#754b30'}, trim={mat:'tabla',tint:'#9b7247'}, iron={mat:'metal',tint:'#54483f'};
    const p=[], frames=[[-9,.25],[-7,1.55],[-4.5,2.65],[0,2.85],[4.5,2.5],[7,1.45],[9,.12]];
    for(let i=0;i<frames.length-1;i++){
      const [a,wa]=frames[i],[b,wb]=frames[i+1],mid=(a+b)/2,len=b-a;
      // Suelo sólido por tramos, ancho conservador en las puntas. El casco exterior no invade el agua fuera de su silueta.
      p.push(F.box(0,-.24,mid,2*Math.min(wa,wb),.24,len,0,trim));
      for(const side of [-1,1]){
        for(const [y,k,Y,K,t] of [[-1.35,.45,-.85,.68,'#533a29'],[-.85,.68,-.32,.88,'#65442e'],[-.32,.88,.21,1,'#8b603c']]){
          const f=[[side*wa*k,y,a],[side*wb*k,y,b],[side*wb*K,Y,b],[side*wa*K,Y,a]];
          p.push(F.solid([side===1?[...f].reverse():f],{mat:'tabla',tint:t,ghost:true}));
        }
        // Abertura para la pasarela en estribor en la sección central.
        if(!(side===1&&i===3))p.push(F.beam([side*wa,.1,a],[side*wb,.1,b],.14,.64,wood),F.beam([side*wa,.72,a],[side*wb,.72,b],.15,.13,trim));
      }
    }
    p.push(F.box(0,0,-5.5,3.55,1.08,2.5,0,wood),F.box(0,1.08,-5.5,3.8,.12,2.75,0,trim));
    for(const [z,h,w] of [[-2.1,9.5,7.1],[4,7.5,5.1]]){
      p.push(F.box(0,0,z,.29,h,.29,0,wood),F.beam([-w/2,h-.85,z],[w/2,h-.85,z],.18,.18,trim));
      p.push(F.beam([-w/2+.1,h-.98,z],[w/2-.1,h-.98,z],.35,.3,{mat:'yeso',tint:'#e9dcb5',ghost:true}));
      for(const side of [-1,1]){
        p.push(F.beam([side*2.05,.2,z-1],[0,h-.23,z],.055,.055,{mat:'tabla',tint:'#4c3527',ghost:true}),F.beam([side*2.05,.2,z+1],[0,h-.23,z],.055,.055,{mat:'tabla',tint:'#4c3527',ghost:true}));
      }
    }
    p.push(F.beam([0,.36,8],[0,1.48,10.5],.18,.2,trim),F.beam([0,1.3,10],[0,7.25,4],.055,.055,{...iron,ghost:true}));
    p.push(F.box(.1,9.25,-2.1,.08,.85,1.7,0,{mat:'yeso',tint:'#8e3c38',ghost:true}));
    return p;
  }
  // Lo que se pone en el mapa. tipo: cuál de sus variantes; si no se dice, la escoge el lugar y siempre es la misma.
  const things = {
    barco_mercante: o => put(merchantShip(o), at(o)),
    caballo: o => put(draftHorse(o.tint), at(o)),
    carreta_abasto: o => put(wagon(o), at(o)),
    carromato: o => put(carromato(o), at(o)),
    coche_noble: o => put(coche(o), at(o)),
    carro_militar: o => put(militar(o), at(o)),
    barrel: o => put([solid(o.r || .36, o.h || .95), ...barrel(o.r, o.h, o.tipo || pick(here(o), ['cerrado', 'cerrado', 'agua', 'manzanas', 'abierto']), pick(here(o) + 't', ['#ffffff', '#efe0cc', '#e8d2c4']))], at(o)),
    barril_caido: o => put([F.box(0, 0, 0, .7, .7, .95, 0, {mat: 'tabla', hidden: true}), ...put(barrel(.36, .95, 'abierto'), {tip: PI / 2, y: .355, z: -.47})], at(o)),
    crate: o => put(crate(o.s, o.h, o.tipo || pick(here(o), ['caja', 'caja', 'hierro']), pick(here(o) + 't', ['#ffffff', '#f3e2d0', '#e6cdb8'])), at(o)),
    costal: o => put([...sack(o.tint || pick(here(o), ['#ffffff', '#efe2cc', '#dccfb4']), o.trae)], at(o)),
    cubeta: o => put([...bucket(o.trae || null)], at(o)),
    vasija: o => { const s = o.s || 1; return put([...jug(s, o.tint)], at(o)); },
    tinaja: o => put([solid(.33, .7, 'piedra'), ...vat(o.tint || pick(here(o), ['#ffffff', '#f0dcc6', '#e6cdb8']))], at(o)),
    // Mesa baja para enseñar mercancía, con su mantel.
    mesa_venta: o => { const w = o.w || 2; return put([slab(w, .07, o.d || .56, 'tapa', {at: [0, .69, 0], ghost: false}), slab(w * .92, .012, (o.d || .56) + .03, 'tela', {at: [0, .752, 0], tint: o.tone || '#9c4a3c'}), slab(w * .92, .16, .012, 'tela', {at: [0, .60, (o.d || .56) / 2 + .012], tint: o.tone || '#9c4a3c'}), ...[-1, 1].flatMap(a => [-1, 1].map(b => slab(.08, .69, .08, 'mango', {at: [a * (w / 2 - .1), 0, b * .2], ghost: false})))], at(o)); },
    canasta: o => put([...basket(o.trae)], at(o)),
    arbusto: o => put([...bush(o.r, o.h, o.flor, o.tint)], at(o)),
    banco: o => { const w = o.w || 1.5, c = o.tint || '#4f9aa6', leg = m => slab(.11, .38, .38, 'mango', {at: [m * (w / 2 - .16), 0, -.01], tint: '#c9b48c'}), slat = (y, z, d, t) => slab(w, .05, d, 'pintada', {at: [0, y, z], tint: t}); return put([F.box(0, 0, 0, w, .45, .38, 0, {mat: 'tabla', hidden: true}), leg(-1), leg(1), slat(.40, .10, .17, c), slat(.40, -.09, .17, mix(c, .93)), ...[-1, 1].map(m => slab(.09, .52, .07, 'mango', {at: [m * (w / 2 - .16), .4, -.235], tint: '#c9b48c'})), ...[0, 1].map(i => slab(w, .17, .045, 'pintada', {at: [0, .54 + i * .21, -.19], tint: mix(c, 1 - i * .06)}))], at(o)); },
    heno: o => { const r = o.r || .9; return put([F.post(0, 0, 0, r * .8, r * .7, {mat: 'paja', hidden: true}, 8), lathe([[r, 0, 'heno'], [r * .92, r * .4], [r * .6, r * .85], [r * .2, r * 1.06], [0, r * 1.08]], {n: 11, turns: 3})], at(o)); },
    brazada: o => put([lathe([[.44, 0, 'heno'], [.38, .07], [.24, .15], [.08, .20], [0, .205]], {n: 9, turns: 2})], at(o)),
    paca: o => put([slab(.95, .5, .55, 'heno', {ghost: false}), ...[-.25, .25].map(k => slab(.04, .51, .56, 'soga', {at: [k, .003, 0], ink: false}))], at(o)),
    lena: o => { const out = [F.box(0, 0, 0, 1.3, .6, .5, 0, {mat: 'corteza', hidden: true})]; for (let j = 0; j < 3; j++) for (let i = 0; i < 6 - j; i++) out.push(...put(log(.5, .1, (i + j) % 2 ? '#ffffff' : '#e6d2bb'), {x: (i - (5 - j) / 2) * .205, y: j * .175})); return put(out, at(o)); },
    tocon: o => put([F.post(0, 0, 0, .27, .46, {mat: 'corteza', hidden: true}, 8), lathe([[.32, 0, 'mango'], [.26, .12], [.26, .46, 'corte'], [0, .46]], {n: 9, turns: 2, tint: '#a98d74', ink: [0, 2]}), ...(o.solo ? [] : put(log(.3, .085), {y: .46, tip: PI / 2, z: 0}).length ? [lathe([[.085, .46, 'mango'], [.085, .74, 'corte'], [0, .74]], {n: 7, turns: 1, ink: [0, 1]})] : [])], at(o)),
    yunque: o => put([F.post(0, 0, 0, .26, .55, {mat: 'corteza', hidden: true}, 8), F.box(0, .55, 0, .5, .24, .22, 0, {mat: 'metal', hidden: true}), lathe([[.29, 0, 'mango'], [.25, .1], [.25, .5, 'corte'], [0, .5]], {n: 9, turns: 2, tint: '#9c7f66', ink: [0, 2]}), slab(.34, .07, .24, 'metal', {at: [0, .5, 0], tint: '#8d929c'}), slab(.18, .1, .14, 'metal', {at: [0, .57, 0], tint: '#7c818c'}), slab(.42, .12, .2, 'metal', {at: [-.04, .67, 0], tint: '#a9afba'}), ...put([lathe([[.075, 0, 'metal'], [.05, .12], [.012, .24]], {n: 7, turns: 1, tint: '#a9afba'})], {roll: -PI / 2, x: .17, y: .72})], at(o)),
    amolar: o => put([F.box(0, 0, 0, .55, .95, .5, 0, {mat: 'piedra', hidden: true}), ...put(wheel(.36, .1, 'muela', 'muela'), {y: .62}), ...[-1, 1].flatMap(m => [stick([m * .13, 0, -.32], [m * .13, .66, 0], .07), stick([m * .13, 0, .32], [m * .13, .66, 0], .07)]), stick([-.24, .62, 0], [.26, .62, 0], .04, 'metal'), stick([.26, .62, 0], [.26, .42, 0], .03, 'metal'), slab(.34, .10, .5, 'cubeta', {at: [0, .12, 0]})], at(o)),
    abrevadero: o => put([block(1.5, .5, .55), slab(1.5, .5, .06, 'cubeta', {at: [0, 0, .245]}), slab(1.5, .5, .06, 'cubeta', {at: [0, 0, -.245]}), slab(.06, .5, .43, 'cubeta', {at: [.72, 0, 0]}), slab(.06, .5, .43, 'cubeta', {at: [-.72, 0, 0]}), slab(1.38, .02, .43, 'tela', {at: [0, .38, 0], tint: '#4fb4cc', ink: false})], at(o)),
    carretilla: o => put([F.box(0, 0, -.1, .7, .6, 1, 0, {mat: 'tabla', hidden: true}), slab(.62, .04, .9, 'caja', {at: [0, .3, -.1]}), slab(.04, .26, .9, 'caja', {at: [.31, .32, -.1]}), slab(.04, .26, .9, 'caja', {at: [-.31, .32, -.1]}), slab(.62, .26, .04, 'caja', {at: [0, .32, .33]}), slab(.62, .26, .04, 'caja', {at: [0, .32, -.53]}), ...[-1, 1].flatMap(m => [stick([m * .26, .28, .62], [m * .3, .42, -1.05], .05), stick([m * .28, .3, -.4], [m * .28, 0, -.46], .05)]), ...put(wheel(.24, .07), {y: .24, z: .62}), ...(o.trae ? [lathe([[.40, .5, FILL[o.trae][0]], [.24, .60], [0, .66]], {n: 8, turns: 1})] : [])], at(o)),
    escudos: o => put([F.box(0, 0, 0, 1.5, 1.1, .3, 0, {mat: 'tabla', hidden: true}), ...[-.7, .7].map(k => slab(.08, 1.15, .08, 'mango', {at: [k, 0, -.08]})), stick([-.75, .35, -.08], [.75, .35, -.08], .06), stick([-.75, 1.0, -.08], [.75, 1.0, -.08], .06), ...[-.42, .42].flatMap((k, i) => put([lathe([[0, 0, 'escudo'], [.36, .02, 'metal'], [.36, .05, 'escudo'], [.06, .09, 'metal'], [0, .13]].map((p, j) => j === 2 ? [.36, .0501, 'escudo'] : p), {n: 14, turns: 1, ink: [1], disc: .36})], {tip: PI / 2 + .12, x: k, y: .68, z: .0}))], at(o)),
    baul: o => put([F.box(0, 0, 0, .9, .5, .5, 0, {mat: 'tabla', hidden: true}), slab(.88, .34, .48, 'caja'), slab(.9, .13, .5, 'tapa', {at: [0, .34, 0]}), slab(.8, .05, .36, 'tapa', {at: [0, .47, 0]}), ...[-.3, .3].map(k => slab(.06, .485, .515, 'hierro', {at: [k, 0, 0]})), slab(.11, .13, .03, 'laton', {at: [0, .26, .25]})], at(o)),
    soporte: o => put([F.box(0, 0, 0, .3, 1.35, .3, 0, {mat: 'tabla', hidden: true}), slab(.5, .05, .09, 'mango'), slab(.09, .05, .42, 'mango'), stick([0, 0, 0], [0, 1.34, 0], .042), stick([-.17, 1.17, 0], [.17, 1.17, 0], .026)], at(o)),
    // Mesa de taller, con sus cosas encima.
    banco_taller: o => { const w = o.w || 1.5; return put([slab(w, .09, .62, 'tapa', {at: [0, .76, 0], ghost: false, mat_: 1}), ...[-1, 1].flatMap(a => [-1, 1].map(b => slab(.1, .76, .1, 'mango', {at: [a * (w / 2 - .1), 0, b * .23], ghost: false}))), slab(w - .2, .04, .5, 'mango', {at: [0, .2, 0]}), ...(o.trae || []).flatMap((t, i) => put(goods(t), {x: -w / 2 + .28 + i * (w - .5) / max(1, o.trae.length - 1), y: .85, z: (i % 2 ? .08 : -.08), yaw: i * .7}))], at(o)); }
  };
  // Mercancía suelta: lo que va en repisas, mostradores y mesas.
  const TONES = ['#7fb0cf', '#b9574c', '#79b46a', '#c79be0', '#e0b25a'];
  function goods(t) { const [k, n] = String(t).split(':'), i = +n || 0; if (k === 'botella') return bottle(i, TONES[(i * 3 + 1) % 5]); if (k === 'pan') return put([lathe([[.0, 0, 'pan'], [.07, .02], [.085, .13], [.07, .25], [0, .28]], {n: 8, turns: 1})], {roll: PI / 2, x: .14, y: .07}); if (k === 'hogaza') return [lathe([[.10, 0, 'pan'], [.13, .04], [.09, .10], [0, .12]], {n: 9, turns: 1})]; if (k === 'queso') return [lathe([[.11, 0, 'queso'], [.11, .09, 'queso'], [0, .09]], {n: 10, turns: 2, ink: [0, 1]})]; if (k === 'pez') return put(fish(.32), {y: .045}); if (k === 'vasija') return jug(.42); if (k === 'cubeta') return put(bucket(null, false), {size: .7}); if (k === 'libros') return [slab(.34, .24, .16, 'libros', {top: 'tela'})]; if (k === 'caja') return [slab(.24, .18, .2, i ? 'hierro' : 'caja')]; if (k === 'costal') return put(sack(), {size: .42}); if (k === 'col') return [lathe([[.05, 0, 'col'], [.11, .05], [.10, .12], [0, .17]], {n: 8, turns: 1})]; if (k === 'calabaza') return [lathe([[.06, 0, 'calabaza'], [.13, .05], [.12, .13], [.03, .17, 'mango'], [.015, .22], [0, .22]], {n: 10, turns: 1})]; if (k === 'canasta') return basket(['manzanas', 'pan', 'col', 'calabaza', 'queso'][i]); if (k === 'tela') return put([lathe([[0, 0, 'tela'], [.06, .001, 'tela'], [.06, .3], [0, .301]], {n: 8, turns: 1, tint: TONES[i % 5]})], {roll: PI / 2, x: .15, y: .06}); if (k === 'monedas') return [lathe([[.09, 0, 'monedas'], [.05, .035], [0, .045]], {n: 7, turns: 1})]; if (k === 'lingote') return [slab(.2, .05, .08, 'metal', {tint: i ? '#e8c65c' : '#aab2bd'})]; if (k === 'herradura') return [slab(.12, .02, .13, 'metal', {tint: '#7c828e'})]; return [slab(.2, .2, .16, 'caja')]; }
  const SHELF = {mixto: ['botella:0', 'libros', 'vasija', 'caja', 'botella:3', 'tela:1', 'cubeta', 'costal'], botellas: ['botella:0', 'botella:1', 'botella:2', 'botella:3', 'botella:4', 'vasija'], pan: ['hogaza', 'pan', 'canasta:1', 'pan', 'hogaza', 'costal'], libros: ['libros', 'libros', 'vasija', 'libros', 'botella:2'], herreria: ['lingote', 'caja:1', 'herradura', 'lingote', 'cubeta', 'caja:1'], casa: ['vasija', 'cubeta', 'hogaza', 'costal', 'botella:4', 'tela:0', 'queso'], barro: ['vasija', 'vasija', 'botella:4', 'vasija']};
  return {NAMES, COLS, ROWS, SIDE, uvOf, paint, lathe, slab, stick, wedge, skin, put, mix, barrel, crate, sack, bucket, jug, vat, bottle, bush, basket, fish, log, wheel, wagonCargo, wagonRig, horseRig, horseLeg, saddle, bridle, mirrorRing, horseHull, wagonCargoFor, cargoKey, goods, SHELF, FILL, LOOSE, things};
});
