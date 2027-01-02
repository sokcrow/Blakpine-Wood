/* Lumen · mundo sin cuadrícula — lo que se dibuja.
 * Solo se arma y se dibuja lo que tu personaje alcanza a ver: lo demás ni ocupa memoria. Lo ya visto queda en penumbra.
 * Al entrar a una casa, se abre como casa de muñecas; lo que estorba entre la cámara y tú se vuelve transparente. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(root));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoVista = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const {sin, cos, hypot, min, max, abs, floor, atan2, PI} = Math, TAU = PI * 2, RAYS = 256, Ojos = root.FHMundoOjos || (typeof require === 'function' ? require('./fh-mundo-ojos.js') : null), FAR = Ojos.FAR, clamp = (v, a, b) => max(a, min(b, v));
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);

  // ---- materiales dibujados a mano, sin descargar imágenes
  const PAINT = {
    // Caricatura: pocos tonos planos, bordes limpios y ningún grano. La luz en escalones pone el resto.
    piedra: (g, r) => { fill(g, '#6f675e'); for (let y = 0; y < 4; y++) { const cut = [0]; while (cut[cut.length - 1] < 96) cut.push(cut[cut.length - 1] + 26 + floor(r() * 3) * 8); cut.push(128); const shift = y % 2 * 14; for (let i = 0; i + 1 < cut.length; i++) { const x = cut[i] + shift, w = cut[i + 1] - cut[i], t = ['#d6d0c5', '#cbc4b8', '#e0dbd0'][floor(r() * 3)]; for (const o of [0, -128]) { g.fillStyle = shade(t, .86); block(g, x + o + 1.5, y * 32 + 1.5, w - 3, 29, 5); g.fillStyle = t; block(g, x + o + 1.5, y * 32 + 1.5, w - 3, 24, 5); } } } },
    roca: (g, r) => { fill(g, '#cdc8c0'); for (let i = 0; i < 9; i++) { g.fillStyle = shade('#cdc8c0', i % 2 ? .87 : 1.1); poly(g, r, r() * 128, r() * 128, 14 + r() * 18); } g.strokeStyle = 'rgba(70,60,54,.6)'; g.lineWidth = 2.4; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const x = r() * 100, y = r() * 100; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 12, y + 7); g.lineTo(x + 17, y + 19); g.stroke(); } },
    yeso: (g, r) => { fill(g, '#efe9dc'); g.fillStyle = '#e3dccb'; for (let i = 0; i < 5; i++) cloud(g, r, 20 + r() * 88, 20 + r() * 88, 7 + r() * 8); g.strokeStyle = 'rgba(150,132,100,.55)'; g.lineWidth = 2; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const x = 20 + r() * 80, y = 20 + r() * 80; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9, y); g.moveTo(x + 5, y + 5); g.lineTo(x + 14, y + 5); g.stroke(); } },
    madera: (g, r) => { fill(g, '#d8cdbd'); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#c6b9a6' : '#e4dbcd'; g.fillRect(0, i * 32 + 6 + floor(r() * 8), 128, 7); } g.strokeStyle = 'rgba(80,56,38,.65)'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { const y = 10 + i * 25 + r() * 6, x = r() * 60; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 34 + r() * 30, y); g.stroke(); } },
    tabla: (g, r) => { for (let i = 0; i < 6; i++) { const y = i * 21.34, t = ['#dccfbb', '#cfc0a9', '#e6dbc9'][floor(r() * 3)]; g.fillStyle = t; g.fillRect(0, y, 128, 22); g.fillStyle = shade(t, .86); g.fillRect(0, y + 16, 128, 5.4); g.fillStyle = '#5b4433'; g.fillRect(0, y, 128, 2.4); const x = 14 + r() * 100; g.fillRect(x, y, 2.4, 21); g.fillRect(x - 6, y + 9, 2.6, 2.6); g.fillRect(x + 6, y + 9, 2.6, 2.6); } },
    teja: (g, r) => { fill(g, '#5a4840'); for (let y = 7; y >= 0; y--) for (let x = -1; x < 6; x++) { const t = ['#e0d2c6', '#cfbfb1', '#efe4da'][floor((((x + 6) % 6) * 7 + y * 5) % 3)], X = x * 21.34 + (y % 2) * 10.67, Y = y * 16; for (const [c, h] of [['#5a4840', 0], [shade(t, .8), 2], [t, 6]]) { g.fillStyle = c; g.beginPath(); g.moveTo(X + (h ? 1.4 : 0), Y - 4); g.lineTo(X + 21.34 - (h ? 1.4 : 0), Y - 4); g.lineTo(X + 21.34 - (h ? 1.4 : 0), Y + 13 - h); g.quadraticCurveTo(X + 10.67, Y + 21 - h, X + (h ? 1.4 : 0), Y + 13 - h); g.closePath(); g.fill(); } } },
    paja: (g, r) => { fill(g, '#d9ccae'); g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = r() * 128, y = r() * 128, a = (r() - .5) * .5; g.lineWidth = 3; g.strokeStyle = i % 2 ? '#b9a98a' : '#f0e6cb'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * 22, y + Math.cos(a) * 22); g.stroke(); } g.fillStyle = '#6a4a2e'; g.fillRect(0, 40, 128, 6); g.fillRect(0, 100, 128, 6); },
    corteza: (g, r) => { fill(g, '#d0c4b6'); for (let i = 0; i < 8; i++) { const x = i * 16 + r() * 5; g.fillStyle = i % 2 ? '#a99a88' : '#e0d6ca'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, 0); g.lineTo(x + 8, 64); g.lineTo(x + 6, 128); g.lineTo(x, 128); g.lineTo(x + 3, 64); g.fill(); } },
    hiedra: (g, r) => { fill(g, '#7f9070'); for (let i = 0; i < 64; i++) { g.fillStyle = ['#c9d8b4', '#a9bd92', '#e6f0d4'][i % 3]; g.strokeStyle = '#46573a'; g.lineWidth = 1.6; leaf(g, r() * 128, r() * 128, 15 + r() * 5, r() * TAU); } },
    hoja: (g, r) => { fill(g, '#c2d2b0'); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#dbe8ca' : '#a9bd96'; cloud(g, r, r() * 128, r() * 128, 7 + r() * 7); } },
    adoquin: (g, r) => { fill(g, '#7d7468'); for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) { const w = 25.6, X = x * w + (y % 2 ? w / 2 : 0), t = ['#d9d2c6', '#cbc3b5', '#e4ded3'][(x * 5 + y * 3 + (x * y) % 2) % 3]; for (const o of [0, -128]) { g.fillStyle = shade(t, .84); block(g, X + o + 1.6, y * 21.34 + 1.6, w - 3.2, 18.4, 6); g.fillStyle = t; block(g, X + o + 1.6, y * 21.34 + 1.6, w - 3.2, 14.6, 6); } } },
    // ---- los de fh-mundo-casas. Cada uno dibujado a pulso: piezas de tamaños distintos y orillas chuecas.
    mampuesto: (g, r) => { fill(g, '#645b53'); const rows = [0, 27, 50, 80, 103, 128]; for (let j = 0; j < 5; j++) { let x = -r() * 18; const x0 = x, h = rows[j + 1] - rows[j]; while (x < 128 + x0) { let w = 17 + r() * 27; if (128 + x0 - x - w < 15) w = 128 + x0 - x; const t = ['#d9d1c3', '#c4bbad', '#e4ddd0', '#cfc2ab', '#b9b2a8'][floor(r() * 5)], j1 = r() * 4, j2 = r() * 4, j3 = r() * 4, j4 = r() * 4; for (const o of [0, 128]) { const stone = (c, d) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + o + 3 + j1, rows[j] + 2); g.lineTo(x + o + w - 4 - j2, rows[j] + 1.5 + j3 * .4); g.quadraticCurveTo(x + o + w - .5, rows[j] + 3, x + o + w - 1.5, rows[j] + h * .5); g.lineTo(x + o + w - 3 - j4, rows[j] + h - 1.5 - d); g.quadraticCurveTo(x + o + w * .5, rows[j] + h - .5 - d, x + o + 3 + j3, rows[j] + h - 2 - d); g.quadraticCurveTo(x + o + .8, rows[j] + h * .6, x + o + 3 + j1, rows[j] + 2); g.fill(); }; stone(shade(t, .8), 0); stone(t, 4.5); g.fillStyle = shade(t, 1.1); g.fillRect(x + o + 6 + j1, rows[j] + 4, max(3, w * .35), 2.4); } x += w; } } },
    encalado: (g, r) => { fill(g, '#efe8d9'); for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#e6dcc8' : '#f6f0e3'; const x = r() * 128, y = r() * 128, s = 12 + r() * 14; for (const a of [0, -128, 128]) cloud(g, () => .5, x + a, y, s); } g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const x = r() * 110, y = r() * 124; g.strokeStyle = i % 3 ? 'rgba(160,138,104,.35)' : 'rgba(255,255,248,.8)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 9, y + (r() - .5) * 7, x + 18, y + 1); g.stroke(); } },
    ladrillo: (g, r) => { fill(g, '#cdbfa8'); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const X = x * 32 + (y % 2) * 16, t = ['#e6c9b2', '#d3b094', '#f0dac6', '#c49a80'][floor(r() * 4)], w = 29.5 - r() * 1.5; for (const o of [0, -128]) { g.fillStyle = shade(t, .82); block(g, X + o + 1, y * 16 + 1.2, w, 13.4, 2.4); g.fillStyle = t; block(g, X + o + 1, y * 16 + 1.2, w, 10.4, 2.4); } } },
    tronco: (g, r) => { for (let i = 0; i < 4; i++) { const y = i * 32; for (const [a, h, c] of [[0, 32, '#8a7460'], [3, 26, '#cdb79b'], [5, 15, '#e6d6bf'], [7, 5, '#f4e9d8']]) { g.fillStyle = c; g.fillRect(0, y + a, 128, h); } g.fillStyle = '#3f2c20'; g.fillRect(0, y + 29, 128, 3); g.strokeStyle = 'rgba(92,62,38,.6)'; g.lineWidth = 1.8; g.lineCap = 'round'; for (let k = 0; k < 4; k++) { const x = r() * 90, v = y + 9 + r() * 16; g.beginPath(); g.moveTo(x, v); g.lineTo(x + 16 + r() * 26, v + r() - .5); g.stroke(); } const x = 20 + r() * 90; g.fillStyle = '#7a5638'; g.beginPath(); g.ellipse(x, y + 15, 4.6, 3, 0, 0, TAU); g.fill(); g.fillStyle = '#4b3222'; g.beginPath(); g.ellipse(x, y + 15, 2, 1.3, 0, 0, TAU); g.fill(); } },
    balago: (g, r) => { fill(g, '#cfc2a4'); g.lineCap = 'round'; for (let i = 0; i < 150; i++) { const x = r() * 128, y = r() * 128, l = 18 + r() * 26, c = ['#efe6cc', '#b5a888', '#ddd1b3', '#a39676', '#e6dabb'][floor(r() * 5)], k = (r() - .5) * 4; g.strokeStyle = c; g.lineWidth = 1.8 + r() * 1.8; for (const a of [0, -128]) for (const b of [0, -128]) { g.beginPath(); g.moveTo(x + a, y + b); g.lineTo(x + a + k, y + b + l); g.stroke(); } } for (const y of [60, 124]) { g.strokeStyle = 'rgba(96,78,52,.55)'; g.lineWidth = 3; g.beginPath(); for (let x = -4; x <= 132; x += 8) g.lineTo(x, y + (x / 8 % 2 ? 2.5 : -1)); g.stroke(); } },
    tejamanil: (g, r) => { fill(g, '#4b3c31'); for (let j = 5; j >= 0; j--) { const y = j * 21.34; let x = -r() * 14; const x0 = x; while (x < 128 + x0) { let w = 9 + r() * 14; if (128 + x0 - x - w < 8) w = 128 + x0 - x; const t = ['#e2d3c0', '#c8b7a2', '#d6c4ad', '#b5a490', '#efe2d0'][floor(r() * 5)], d = r() * 5; for (const o of [0, 128]) { g.fillStyle = shade(t, .74); g.fillRect(x + o + .8, y - 3, w - 1.6, 23 + d); g.fillStyle = t; g.fillRect(x + o + .8, y - 3, w - 1.6, 19.5 + d); g.fillStyle = shade(t, .88); g.fillRect(x + o + w * .5, y + 1, 1.5, 11 + d); } x += w; } g.fillStyle = 'rgba(40,26,18,.28)'; g.fillRect(0, y, 128, 3); } },
    pizarra: (g, r) => { fill(g, '#3e4046'); for (let j = 7; j >= 0; j--) for (let i = -1; i < 7; i++) { const X = i * 18.29 + (j % 2) * 9.14, Y = j * 16, t = ['#d2d4da', '#bcc0c8', '#e2e4e8', '#aeb0b6', '#c9c4c4'][((i + 7) % 7 * 3 + j * 5 + (i + 7) % 7 * j) % 5]; for (const [c, h] of [[shade(t, .76), 0], [t, 3]]) { g.fillStyle = c; g.beginPath(); g.moveTo(X + 1, Y - 4); g.lineTo(X + 17.3, Y - 4); g.lineTo(X + 17.3, Y + 11 - h); g.lineTo(X + 13, Y + 17 - h); g.lineTo(X + 5, Y + 17 - h); g.lineTo(X + 1, Y + 11 - h); g.fill(); } } },
    canal: (g, r) => { fill(g, '#5f3f30'); for (let j = 4; j >= 0; j--) for (let i = 0; i < 6; i++) { const X = i * 21.34, Y = j * 32 + (i % 2) * 7, t = ['#e9d2c0', '#d5b8a3', '#f2e0d0', '#c6a48e'][floor(r() * 4)]; for (const o of [0, -128]) { for (const [a, w, c] of [[1, 15, shade(t, .68)], [2.5, 11.5, t], [4.5, 4, shade(t, 1.14)]]) { g.fillStyle = c; g.beginPath(); g.moveTo(X + a, Y + o - 2); g.lineTo(X + a + w, Y + o - 2); g.lineTo(X + a + w, Y + o + 27); g.quadraticCurveTo(X + a + w / 2, Y + o + 34, X + a, Y + o + 27); g.fill(); } } } },
    cesped: (g, r) => { fill(g, '#bcc49a'); g.lineCap = 'round'; for (let i = 0; i < 60; i++) { const x = r() * 128, y = r() * 128; g.strokeStyle = ['#e3e8c2', '#98a674', '#d3daa8', '#86935f'][i % 4]; g.lineWidth = 2.6; for (const o of [0, -128]) { g.beginPath(); g.moveTo(x + o, y + 8); g.quadraticCurveTo(x + o - 1, y + 3, x + o + (r() - .5) * 7, y); g.stroke(); } } for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#f4efe0' : '#f0cf78'; g.beginPath(); g.arc(r() * 128, r() * 128, 1.8, 0, TAU); g.fill(); } },
    vidriera: g => { fill(g, '#bfe0df'); g.fillStyle = '#9cc9cc'; g.beginPath(); g.moveTo(0, 128); g.lineTo(128, 20); g.lineTo(128, 128); g.fill(); g.fillStyle = '#e9f7f2'; g.beginPath(); g.moveTo(20, 60); g.lineTo(70, 12); g.lineTo(86, 12); g.lineTo(20, 78); g.fill(); g.strokeStyle = '#4a4a50'; g.lineWidth = 3.4; for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 128, 128); g.moveTo(i * 32 + 128, 0); g.lineTo(i * 32, 128); g.stroke(); } g.strokeStyle = '#ffffff'; g.lineWidth = 15; g.strokeRect(6, 6, 116, 116); g.strokeStyle = '#3a2a20'; g.lineWidth = 3; g.strokeRect(14, 14, 100, 100); g.strokeRect(1, 1, 126, 126); },
    agua: (g, r) => { fill(g, '#dfeaec'); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const x = r() * 100, y = 8 + i * 17; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 12, y - 5, x + 24, y); g.stroke(); } },
    suelo: (g, r) => { fill(g, '#dcdcd4'); g.fillStyle = '#e8e8df'; for (let i = 0; i < 5; i++) cloud(g, r, 16 + r() * 96, 16 + r() * 96, 7 + r() * 7); g.lineCap = 'round'; g.lineWidth = 2.6; g.strokeStyle = '#bcc0ad'; for (let i = 0; i < 13; i++) { const x = 6 + r() * 110, y = 14 + r() * 106; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y - 7); g.moveTo(x + 4, y); g.lineTo(x + 5, y - 9); g.moveTo(x + 8, y); g.lineTo(x + 12, y - 6); g.stroke(); } }
  };
  const block = (g, x, y, w, h, q) => { g.beginPath(); g.moveTo(x + q, y); g.lineTo(x + w - q, y); g.quadraticCurveTo(x + w, y, x + w, y + q); g.lineTo(x + w, y + h - q); g.quadraticCurveTo(x + w, y + h, x + w - q, y + h); g.lineTo(x + q, y + h); g.quadraticCurveTo(x, y + h, x, y + h - q); g.lineTo(x, y + q); g.quadraticCurveTo(x, y, x + q, y); g.fill(); };
  const cloud = (g, r, x, y, s) => { g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * 1.7, d = i ? s * .8 : 0; g.moveTo(x + cos(a) * d + s, y + sin(a) * d * .6); g.arc(x + cos(a) * d, y + sin(a) * d * .6, s * (i ? .7 : 1), 0, TAU); } g.fill(); };
  const fill = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, 128, 128); }, shade = (c, k) => { const [a, b, d] = rgb(c).map(v => Math.round(clamp(v * k, 0, 1) * 255)); return `rgb(${a},${b},${d})`; };
  const poly = (g, r, x, y, s) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, k = s * (.6 + r() * .5); g.lineTo(x + cos(a) * k, y + sin(a) * k); } g.closePath(); g.fill(); }, leaf = (g, x, y, s, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -s / 2); g.quadraticCurveTo(s * .55, 0, 0, s / 2); g.quadraticCurveTo(-s * .55, 0, 0, -s / 2); g.fill(); g.stroke(); g.restore(); };
  const METRES = {mampuesto: 2.1, encalado: 3.4, ladrillo: 1.25, tronco: 1.68, balago: 1.7, tejamanil: 1.7, pizarra: 1.5, canal: 1.45, cesped: 2.2, vidriera: 1, paja: .8, piedra: 1.7, roca: 2.6, yeso: 2.6, madera: 1, tabla: 1.25, teja: 1.5, corteza: 1.1, hiedra: 1.2, hoja: 1.7, suelo: 2.4};

  /* Cuánto alcanza la vista en cada dirección, a la altura de los ojos. Es lo mismo que decide qué se carga y a quién ves. */
  function sight(space, {stableWant = false, sectorHalf = null, sectorBounds = null, sectorContains = null} = {}) {
    const half = Number.isFinite(sectorHalf) && sectorHalf > 0 ? sectorHalf : null, dynamic = sectorBounds !== null, bounded = dynamic || half !== null;
    if (dynamic && (half !== null || typeof sectorBounds !== 'function')) throw new TypeError('Límites de vista incompatibles');
    let rect = null;
    const inside = (x,z) => Number.isFinite(x) && Number.isFinite(z) && (dynamic ? !!rect && x >= rect[0] && x < rect[2] && z >= rect[1] && z < rect[3] && (!sectorContains || sectorContains(x,z)) : abs(x) <= half && abs(z) <= half);
    const exit = (p,dir,axis) => { if (dir === 0) return Infinity; if (!dynamic) return (half - Math.sign(dir) * p) / abs(dir) * (1 - 4 * Number.EPSILON); const edge = dir > 0 ? rect[axis+2] : rect[axis], margin = max(1e-7, 8*Number.EPSILON*max(abs(edge),abs(p),1)); return max(0,(edge-Math.sign(dir)*margin-p)/dir); };
    const reach = new Float32Array(RAYS).fill(8), shown = new Float32Array(RAYS).fill(8), eye = [0, 1.6, 0]; let from = 0, calm = 0;
    const refresh = () => {
      let b;
      try { b = sectorBounds(); } catch (_) { b = null; }
      if (!Array.isArray(b) || b.length !== 4 || ![...b].every(Number.isFinite) ||
          ![128,256,384].includes(b[2]-b[0]) || ![128,256,384].includes(b[3]-b[1])) { rect = null; shown.fill(0); reach.fill(0); return false; }
      if (!rect || !rect.every((v,i) => v === b[i])) { rect = Object.freeze([...b]); shown.fill(0); reach.fill(0); }
      return true;
    };
    const validEye = () => inside(eye[0], eye[2]) && Number.isFinite(eye[1]); const wide = s => !s.ghost && (!s.hidden || s.door) && s.hi[1] > eye[1] && (s.door || max(s.hi[0] - s.lo[0], s.hi[2] - s.lo[2]) > 1.1);
    function look(p, height, all = false) { /* parado se ve lo mismo: basta repasar de a poco, por si alguien abre una puerta */ calm = hypot(p[0] - eye[0], p[1] + height - eye[1], p[2] - eye[2]) < .004 ? calm + 1 : 0; eye[0] = p[0]; eye[1] = p[1] + height; eye[2] = p[2]; if ((dynamic && !refresh()) || (bounded && !validEye())) { reach.fill(0); shown.fill(0); return; } const rayOptions = stableWant ? {want: wide, stableWant: true} : {want: wide}; const skip = all || bounded ? 1 : calm > 8 ? 16 : 4, n = RAYS / skip; for (let k = 0; k < n; k++) { const i = (from + k * skip) % RAYS, a = i / RAYS * TAU, dx = cos(a), dz = sin(a); let top = -9, far = !bounded ? FAR : min(FAR, exit(eye[0], dx, 0), exit(eye[2], dz, 1)), gap = 0, up = 0; if (dynamic) shown[i] = min(shown[i], max(0, far)); for (let d = 1.2; d <= far; d += d < 16 ? 1.2 : 2.4) { const gx = eye[0] + dx * d, gz = eye[2] + dz * d; if (bounded && !inside(gx, gz)) { if(sectorContains)far=max(0,d-(d<=16?1.2:2.4)); break; } const w = space.water ? space.water(gx, gz) : -Infinity, e = (max(space.ground(gx, gz).y + .25, w < eye[1] + .3 ? min(w, eye[1] - .02) : -1e9) - eye[1]) / d; /* el agua no esconde la otra orilla */ if (e >= top) { top = e; gap = 0; if (e > 0) up = e; } else { const seen = e + 1.2 / d > top - .02; /* un escalón bajo no esconde lo de atrás */ if (!gap && !seen) gap = d; else if (seen) gap = 0; } if (gap && d - gap > 4) { far = gap; break; } } if (far <= 0) { reach[i] = 0; continue; } const h = space.ray(eye, [dx, 0, dz], far, rayOptions), l = up ? hypot(1, up) : 1, v = up ? space.ray(eye, [dx / l, up / l, dz / l], far * l, rayOptions) : null; reach[i] = min(far, h ? h.t : FAR, v ? v.t / l : FAR); } from = (from + 1) % skip; }
    function settle(dt) { const k = min(1, dt * 7); for (let i = 0; i < RAYS; i++) shown[i] += (reach[i] - shown[i]) * k; }
    const far = (x, z) => { const a = atan2(z - eye[2], x - eye[0]) / TAU * RAYS, i = ((Math.round(a) % RAYS) + RAYS) % RAYS; return max(reach[i], min(reach[(i + 1) % RAYS], reach[(i + RAYS - 1) % RAYS]) ); };
    const sees = (x, z, slack = .7) => { if (bounded && (!validEye() || !inside(x, z))) return false; const d = hypot(x - eye[0], z - eye[2]); return d < 2 || d <= far(x, z) + slack; };
    // Una caja se ve si alguna de sus esquinas o su centro queda a la vista.
    const box = (lo, hi) => { if (bounded) {
      if (!validEye()) return false; for (let i = 0; i < 3; i++) if (!Number.isFinite(lo?.[i]) || !Number.isFinite(hi?.[i]) || lo[i] > hi[i]) return false;
      if (dynamic) { if (hi[0] < rect[0] || hi[2] < rect[1] || lo[0] >= rect[2] || lo[2] >= rect[3]) return false; lo = [max(rect[0],lo[0]),lo[1],max(rect[1],lo[2])]; hi = [min(rect[2],hi[0]),hi[1],min(rect[3],hi[2])]; } else { lo = [max(-half, lo[0]), lo[1], max(-half, lo[2])]; hi = [min(half, hi[0]), hi[1], min(half, hi[2])]; }
      if (lo[0] > hi[0] || lo[2] > hi[2]) return false;
    } if (eye[0] > lo[0] - 1.5 && eye[0] < hi[0] + 1.5 && eye[2] > lo[2] - 1.5 && eye[2] < hi[2] + 1.5) return true; const mx = (lo[0] + hi[0]) / 2, mz = (lo[2] + hi[2]) / 2; for (const x of [lo[0], mx, hi[0]]) for (const z of [lo[2], mz, hi[2]]) if (sees(x, z, 1.2)) return true; if (hi[1] > eye[1] + 1.2) { const d = [mx - eye[0], hi[1] - .2 - eye[1], mz - eye[2]], l = hypot(...d), dir = d.map(v => v / l), limit = !bounded ? l : min(l, exit(eye[0], dir[0],0), exit(eye[2], dir[2],1)); if (dynamic && limit < l - 1e-7) return false; if(sectorContains){if(!inside(mx,mz))return false;for(let k=1;k<l;k+=1)if(!inside(eye[0]+dir[0]*k,eye[2]+dir[2]*k))return false;} const h = space.ray(eye, dir, limit, {want: s => !s.ghost && !s.hidden}); if (!h || h.t > l - max(hi[0] - lo[0], hi[2] - lo[2]) * .6 - .5) return true; } return false; };
    return {look, settle, sees, box, eye, reach, shown};
  }

  const SHADER = {uniforms: 'uniform sampler2D fhFan;uniform vec3 fhEye;uniform vec3 fhCam;uniform vec3 fhMe;uniform vec4 fhCut;uniform vec4 fhBox;uniform vec2 fhSize;uniform float fhNight;uniform float fhGap;uniform vec4 fhSight;uniform sampler2D fhMemo;uniform vec2 fhMemoAt;uniform vec2 fhMemoOrigin;uniform vec4 fhMemoBounds;uniform float fhMemoStrict;uniform float fhAlto;uniform vec3 fhVoid;varying vec3 fhW;float fhLit=0.;float fhIndoor=0.;float fhAlb=0.;\n',
    /* Lo que ves con luz va a color; lo que ves por visión en la oscuridad, en grises; lo que dejaste de ver, en gris apagado mientras te acuerdes; lo demás no está. */
    body: solid => `
 { vec2 v=fhW.xz-fhEye.xz; float d=length(v), a=atan(v.y,v.x)/6.2831853; float r=texture2D(fhFan,vec2(fract(a+1.),.5)).r*${FAR.toFixed(1)}; float seen=max(1.-smoothstep(r+.55,r+2.1,d),1.-smoothstep(1.2,2.2,d));${solid ? 'seen=max(seen,smoothstep(1.2,2.4,fhW.y-fhEye.y)*fhAlto);' : ''}
  float x=fhIndoor>.5?fhSight.y:fhSight.x,color=seen*max(1.-smoothstep(x-min(x*.14,3.),x+.55,d),smoothstep(.015,.05,fhLit)),grey=fhSight.z>.1?seen*(1.-smoothstep(fhSight.z*.88,fhSight.z,d)):0.;
  vec2 memoUV=(fhW.xz+fhN.xz*.55+fhMemoAt.x)/fhMemoAt.y;if(fhMemoStrict>.5) memoUV=(fhW.xz-fhMemoOrigin+fhN.xz*.55+fhMemoAt.x)/fhMemoAt.y;float memo=texture2D(fhMemo,memoUV).r,g=pow(max(fhAlb*(.72+.2*fhN.y+.12*fhN.x),0.),.4545);
  gl_FragColor.rgb=mix(mix(mix(fhVoid,vec3(g*mix(.62,.34,fhSight.w)+.03),memo),vec3(g*(.78-.25*d/max(fhSight.z,1.))),grey),gl_FragColor.rgb,color);
 }`,
    cut: solid => `
 { vec2 q=fhW.xz-fhBox.xy; float c=cos(fhBox.w),s=sin(fhBox.w); vec2 l=abs(vec2(q.x*c-q.y*s,q.x*s+q.y*c)); if(fhSize.x>0.&&l.x<fhSize.x&&l.y<fhSize.y&&(dot(fhCut.xyz,fhW)>fhCut.w&&(fhN.y<.5||fhW.y>fhMe.y+.2)||fhW.y>fhBox.z))discard;
 ${solid ? ` vec3 to=fhMe-fhCam; float L=length(to); vec3 dir=to/L; float t=dot(fhW-fhCam,dir); vec3 near=fhW-fhCam-dir*t; float w=(1.05*smoothstep(0.,L*.6,t)+.25)*fhGap; if(fhGap>.02&&t<L-.75&&t>0.&&dot(near,near)<w*w&&fhW.y>fhMe.y-.35){ float k=mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*2.,4.); if(k<${solid === 2 ? '3.' : '3.'}||dot(near,near)<w*w*.72)discard; }` : ''} }`};

  function dialogueCamera(camera, cam, space) {
    // Plano de dos. El seguimiento normal conserva su órbita y su distancia de
    // colisión. La toma se mezcla encima, sin escribir en yaw, pitch ni far.
    let shot = null;
    const mixPoint = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    function clearLens(a, b, margin = .2) {
      const d = b.map((v,i) => v - a[i]), length = hypot(...d);
      if (length < .001) return true;
      return !space.ray(a, d.map(v => v / length), length + margin, {land:true});
    }
    function clearPath(from, to) {
      // Margen lateral para que las esquinas del plano cercano no rocen un marco.
      const r = camera.near;
      return clearLens(from, to) && [[r,0,0], [-r,0,0], [0,r,0], [0,-r,0], [0,0,r], [0,0,-r]].every(offset =>
        clearLens(from.map((v,i) => v + offset[i]), to.map((v,i) => v + offset[i]), 0));
    }
    function compose(hero, npc, base, start) {
      const center = mixPoint(hero, npc, .5);
      const dx = npc[0] - hero[0], dz = npc[2] - hero[2], gap = hypot(dx, dz);
      const axis = atan2(dx, dz) + PI, side = sin(cam.yaw - axis) < 0 ? -1 : 1;
      const narrow = camera.aspect < .85, angle = narrow ? .61 : 1.02;
      const span = 2 * Math.tan(camera.fov * PI / 360);
      // Ajustar a la separación real de las caras, incluso a través de una barra.
      const reach = turn => max(2.1 / span, gap * abs(sin(turn)) / (.58 * camera.aspect * span) + gap * .35,
        abs(hero[1] - npc[1]) * 2.6 / span, gap * .5 + 1.35);
      const target = (at, zoom) => {
        const x = at[0] - center[0], z = at[2] - center[2], yaw = atan2(x, z);
        const scale = span * hypot(x, at[1] - center[1], z) / zoom;
        const offset = narrow ? 0 : min(.36, scale * camera.aspect * .073);
        return {at, zoom, aim:[center[0] + cos(yaw) * offset,
          center[1] - scale * (narrow ? .235 : .17), center[2] - sin(yaw) * offset]};
      };
      // Elegir una sola vez el hombro visible. Comprobar ambas miradas y
      // también el recorrido de la lente, incluidas vigas y puertas finas.
      for (const turn of [angle, 1.38, -angle, -1.38]) {
        const yaw = axis + side * turn;
        if (cos(yaw - cam.yaw) < -.32) continue;
        const distance = reach(turn);
        const at = [center[0] + sin(yaw) * distance, center[1] + .28,
          center[2] + cos(yaw) * distance];
        if (clearLens(hero, at) && clearLens(npc, at) && clearPath(base, at) && (base === start || clearPath(start, at))) return target(at, 1);
      }
      // En una estancia con techo recortado la vista original puede estar
      // fuera del edificio. Acercar con la óptica sin cruzar el techo.
      const far = hypot(...base.map((v,i) => v - center[i]));
      return target(base, clamp(far / reach(angle), 1, 2.25));
    }
    return function conversation(eyes, dt) {
      if (!eyes && !shot) return;
      const base = camera.position.toArray(), focus = cam.aim.toArray();
      if (eyes && (!shot || shot.leaving || shot.id !== eyes.id || shot.aspect !== camera.aspect)) {
        const goal = compose(eyes.hero, eyes.npc, base, shot?.current.at || base);
        shot = {id:eyes.id, aspect:camera.aspect, goal, t:0, zoom:shot?.zoom ?? camera.zoom,
          start:shot?.current || {at:base, aim:focus, zoom:1}};
      }
      if (!eyes && !shot.leaving) {
        shot.leaving = true;
        shot.start = shot.current;
        shot.t = 0;
      }
      const s = shot, end = eyes ? s.goal : {at:base, aim:focus, zoom:1};
      s.t = min(1, s.t + dt / (eyes ? .68 : .52));
      const k = 1 - (1 - s.t) ** 3;
      const at = mixPoint(s.start.at, end.at, k), aim = mixPoint(s.start.aim, end.aim, k);
      const zoom = s.start.zoom + (end.zoom - s.start.zoom) * k;
      s.current = {at, aim, zoom};
      camera.position.set(...at);
      camera.lookAt(...aim);
      if (camera.zoom !== zoom * s.zoom) {
        camera.zoom = zoom * s.zoom;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
      if (!eyes && s.t === 1) shot = null;
    };
  }

  /* De sólidos a listas de vértices, sin tocar la pantalla: se puede hacer en otro hilo y mandar ya hecho. plana: sin 3D, la tinta va en líneas sueltas. */
  function amasa(list, plana = false) {
      const by = {}, ink = [], linear = c => plana ? c : Math.pow(c, 2.2);
      for (const s of list) {
        if (s.hidden) continue; const b = by[s.mat] ||= {p: [], n: [], c: [], t: []}, col = rgb(s.tint || '#ffffff').map(linear), m = METRES[s.mat] || 1.5, tall = max(.01, s.hi[1] - s.lo[1]);
        s.faces.forEach((f, i) => { if (s.skip?.includes(i)) return; const fc=s.faceTint?.[i]?rgb(s.faceTint[i]).map(linear):col, P = s.planes[i], N = [P[0], P[1], P[2]], ay = abs(N[1]) > .8, L = ay ? [1, 0, 0] : [N[2] / (hypot(N[0], N[2]) || 1), 0, -N[0] / (hypot(N[0], N[2]) || 1)], V = ay ? [0, 0, 1] : [L[1] * N[2] - L[2] * N[1], L[2] * N[0] - L[0] * N[2], L[0] * N[1] - L[1] * N[0]].map(v => -v), uv = p => [(p[0] * L[0] + p[1] * L[1] + p[2] * L[2]) / m, -(p[0] * V[0] + p[1] * V[1] + p[2] * V[2]) / m];
          for (let k = 1; k + 1 < f.length; k++) for (const j of [0, k, k + 1]) { const p = f[j]; b.p.push(p[0], p[1], p[2]); b.n.push(...(s.nrm ? s.nrm[i][j] : N)); const low = s.mat === 'hoja' ? .62 + .5 * (p[1] - s.lo[1]) / tall : tall > .5 ? .80 + .20 * min(1, (p[1] - s.lo[1]) / .7) : 1; b.c.push(fc[0] * low, fc[1] * low, fc[2] * low); b.t.push(...(s.uv ? s.uv[i][j] : uv(p))); }
          if (s.mat !== 'hoja' && s.mat !== 'hiedra' && s.ink !== false && !s.edges) for (let k = 0; k < f.length; k++) { const p = f[k], q = f[(k + 1) % f.length]; if (p[0] + p[1] * 7 + p[2] * 3 < q[0] + q[1] * 7 + q[2] * 3) ink.push(p[0] + N[0] * .004, p[1] + N[1] * .004, p[2] + N[2] * .004, q[0] + N[0] * .004, q[1] + N[1] * .004, q[2] + N[2] * .004); } });
        for (const [p, q] of s.edges || []) ink.push(...p, ...q);
      }
      for (const k in by) for (const q of ['p', 'n', 'c', 't']) by[k][q] = new Float32Array(by[k][q]);
      if (!ink.length) return {by, ink: null}; if (plana) return {by, ink: {p: new Float32Array(ink)}};
      const n = ink.length / 6, p = new Float32Array(n * 12), q = new Float32Array(n * 12), m = new Float32Array(n * 4), ix = new Uint32Array(n * 6), O = [0, 1, 2, 2, 1, 3]; for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) { const a = i * 6 + (k > 1 ? 3 : 0), b = i * 6 + (k > 1 ? 0 : 3); for (let e = 0; e < 3; e++) { p[i * 12 + k * 3 + e] = ink[a + e]; q[i * 12 + k * 3 + e] = ink[b + e]; } m[i * 4 + k] = k === 0 || k === 3 ? 1 : -1; } for (let k = 0; k < 6; k++) ix[i * 6 + k] = i * 4 + O[k]; }
      return {by, ink: {p, q, m, ix}};
  }
  /* Vista sencilla: lo que se quita de enfrente para que nada tape la pantalla. Junto al personaje basta un hueco de un metro; hacia la cámara se abre como embudo,
     porque un muro pegado a la lente la cubre entera. cubierto: está dentro de una casa o algo lo tapa; si no, solo se quita lo que roza la lente. */
  function estorbo(cam, me, cubierto) {
    const to = me.map((v, i) => v - cam[i]), L = hypot(...to) || 1, d = to.map(v => v / L);
    return (x, y, z) => {
      const a = x - cam[0], b = y - cam[1], c = z - cam[2], t = a * d[0] + b * d[1] + c * d[2];
      if (t < .9) return true; if (!cubierto || t > L - .75) return false;
      const r = max(1.05, (L * .62 - t) * 1.6); return (a - d[0] * t) ** 2 + (b - d[1] * t) ** 2 + (c - d[2] * t) ** 2 < r * r;
    };
  }

  function create({THREE, canvas, place, win = root, doc = root.document, quality, renderer: given, forceSoft = false, fogCone = false, fogConeStable = false, metricFogBounds = null, metricPhysics = null, nativeOwnerWindow = null} = {}) {
    const stableCone = fogCone === true && fogConeStable === true;

    /* Un lugar grande (un poblado entero) no cabe de una vez: la memoria de lo visto, el techo y el suelo siguen a quien juega en una ventana de 256 m. */
    const porVista = place?.spec?.land?.porVista === true, ventana = (x, z) => { const a = Math.round(x / 32) * 32, b = Math.round(z / 32) * 32; return Object.freeze([a - 128, b - 128, a + 128, b + 128]); };
    if (porVista) metricFogBounds = ventana(place.spawn[0], place.spawn[1]);
    const metric = metricPhysics !== null, ownerMode=nativeOwnerWindow!==null, ownerWet=ownerMode&&nativeOwnerWindow.waterMode===true, metricFog = metricFogBounds !== null || metric || ownerMode;
    let ownerIds=[],ownerRects=[],ownerGeneration=-1,ownerStage=null;
    const sameOwners=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
    const polygonPlanes=poly=>{if(!Array.isArray(poly)||poly.length<3||poly.length>6||poly.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))throw new RangeError('owner polygon');const org=poly[0];let a=0;for(let i=1;i+1<poly.length;i++)a+=(poly[i][0]-org[0])*(poly[i+1][1]-org[1])-(poly[i][1]-org[1])*(poly[i+1][0]-org[0]);if(!(a>0))throw new RangeError('owner polygon order');const planes=poly.flatMap((p,i)=>{const q=poly[(i+1)%poly.length],dx=q[0]-p[0],dz=q[1]-p[1],l=hypot(dx,dz);return l>1e-9?[[-dz/l,dx/l,(dz*p[0]-dx*p[1])/l]]:[];});if(planes.length<3)throw new RangeError('owner polygon edges');return planes;};
    const inPlanes=(x,z,planes)=>planes.every(p=>p[0]*x+p[1]*z+p[2]>=-1e-7);
    function clipPoly(vertices,planes,x=0,z=0){let out=vertices;for(const p of planes){const prev=out;out=[];if(!prev.length)break;const d=v=>p[0]*(v[0]+x)+p[1]*(v[2]+z)+p[2];for(let i=0;i<prev.length;i++){const a=prev[i],b=prev[(i+1)%prev.length],da=d(a),db=d(b),A=da>=-1e-8,B=db>=-1e-8;if(A)out.push(a);if(A!==B){const t=clamp(da/(da-db),0,1);out.push(a.map((v,j)=>v+(b[j]-v)*t));}}}return out;}
    const ownerBounds=rects=>Object.freeze([min(...rects.map(t=>t.center[0]-64)),min(...rects.map(t=>t.center[1]-64)),max(...rects.map(t=>t.center[0]+64)),max(...rects.map(t=>t.center[1]+64))]);
    const ownerContains=(x,z)=>nativeOwnerWindow.inside(x,z)===true;
    function checkOwnerRecords(ids,rects){if(!Array.isArray(ids)||![2,3].includes(ids.length)||new Set(ids).size!==ids.length||!Array.isArray(rects)||rects.length!==ids.length||rects.some((r,i)=>r?.id!==ids[i]||!Array.isArray(r.center)||r.center.length!==2||!r.center.every(Number.isFinite)||!polygonPlanes(r.polygon)))throw new RangeError('native owner records');}
    function ownerSnapshot(){const snap=nativeOwnerWindow.snapshot(),rects=nativeOwnerWindow.activeOwnerRects;checkOwnerRecords(snap.activeOwnerIds,rects);if(!Number.isSafeInteger(snap.generation)||snap.officialWorld!==false||snap.houses||snap.doors||snap.seats||nativeOwnerWindow.structureMode!==false)throw new RangeError('native owner dry foliage only');if(ownerWet!==!!snap.waterMode||ownerWet&&(typeof nativeOwnerWindow.getWaterInfo!=='function'||typeof nativeOwnerWindow.flow!=='function'||snap.wetSeams<=0||snap.waterReceipt?.officialWaterLevel!==false||snap.waterReceipt?.officialBathymetry!==false||snap.waterReceipt?.bridgeMaterialized!==false))throw new RangeError('native owner water authority');return {ids:snap.activeOwnerIds,rects,generation:snap.generation};}
    if(ownerMode){if(metric||metricFogBounds!==null||!fogCone||!nativeOwnerWindow?.space||typeof nativeOwnerWindow.terrainForOwner!=='function'||typeof nativeOwnerWindow.inside!=='function')throw new RangeError('incompatible native owner view');const q=ownerSnapshot();ownerIds=q.ids;ownerRects=q.rects;ownerGeneration=q.generation;metricFogBounds=ownerBounds(ownerRects);const first=nativeOwnerWindow.nativeTile(ownerIds[0]);if(!first||(!ownerWet&&first.land.rivers?.length)||ownerWet&&first.land.rivers?.length!==1||first.land.polygonWaters?.length||first.pools?.length)throw new RangeError('native owner terrain/water required');place={...first,space:nativeOwnerWindow.space,land:{...first.land,ground:nativeOwnerWindow.ground,...(ownerWet?{rivers:[],water:nativeOwnerWindow.water,flow:nativeOwnerWindow.flow,getWaterInfo:nativeOwnerWindow.getWaterInfo}:{})},groups:[],houses:[],doors:[],seats:[],grass:[],lamps:[],holes:[],pools:[],falls:[],canals:[],within:()=>null};}

    const rectFor = sampler => {
      const tiles = sampler?.tiles;
      if (!Array.isArray(tiles) || !tiles.length || tiles.length > 9 || tiles.some(t => t?.size !== 128 || !Array.isArray(t.origin) || !Number.isFinite(t.origin[0]) || !Number.isFinite(t.origin[1]))) throw new RangeError('Ventana métrica inválida');
      const rect = [min(...tiles.map(t=>t.origin[0])),min(...tiles.map(t=>t.origin[1])),max(...tiles.map(t=>t.origin[0]+128)),max(...tiles.map(t=>t.origin[1]+128))];
      if ((rect[2]-rect[0])*(rect[3]-rect[1]) !== tiles.length*128**2) throw new RangeError('Ventana métrica incompleta');
      return rect;
    };
    let activeSampler = metric ? metricPhysics.sampler : null;
    if (metric) {
      if (metricFogBounds !== null || place.space !== metricPhysics.space || typeof metricPhysics.replaceWindow !== 'function' || [place.houses,place.groups,place.grass,place.land.rivers,place.land.polygonWaters,place.pools,place.falls].some(a=>a?.length)) throw new RangeError('Escena métrica seca inválida');
      metricFogBounds = rectFor(activeSampler);
    }
    if (metricFog && (!Array.isArray(metricFogBounds) || metricFogBounds.length !== 4 || ![...metricFogBounds].every(Number.isFinite) ||
        ![128, 256, 384].includes(metricFogBounds[2] - metricFogBounds[0]) || ![128, 256, 384].includes(metricFogBounds[3] - metricFogBounds[1])))
      throw new RangeError('Límites de niebla métricos inválidos');
    let bounds = metricFog ? Object.freeze([...metricFogBounds]) : [0, 0, 0, 0],
      origin = metricFog ? [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2] : [0, 0],
      memoHalf = metricFog ? max(bounds[2] - bounds[0], bounds[3] - bounds[1]) / 2 : place.land.half,
      loaded = (x, z) => ownerMode ? ownerContains(x,z) : !metricFog || x >= bounds[0] && x < bounds[2] && z >= bounds[1] && z < bounds[3];
    const soft = !given && root.FHSoftRenderer, renderer = given || (soft ? root.FHSoftRenderer.create(THREE, {canvas, antialias: true, powerPreference: 'high-performance'}, {force: forceSoft}) : new THREE.WebGLRenderer({canvas, antialias: true})), flat = renderer.isSoftRenderer === true, linear = c => flat ? c : Math.pow(c, 2.2);
    const pix = {value: new THREE.Vector3(1, .0011, .01)}, wind = {value: 0}, gust = {value: 1}, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, .12, 130), eyes = sight(place.space, {stableWant: stableCone, sectorHalf: !metric && !ownerMode && (place.spec?.land?.exteriorRelief !== undefined || place.spec?.land?.regionalRelief !== undefined) ? place.land.half : null, sectorBounds: metric || ownerMode ? () => bounds : null, sectorContains: ownerMode ? ownerContains : null}), sky = '#a9c4d6'; renderer.setClearColor?.(sky); if (flat) renderer.reach = 26; else { renderer.outputEncoding = THREE.sRGBEncoding; scene.fog = new THREE.Fog(sky, 34, 84); }
    const phone = quality ? quality === 'low' : min(win.innerWidth || 1200, (win.innerHeight || 800) * 1.6) < 820 || (win.navigator?.deviceMemory || 8) <= 4; const state = {shadows: !flat && !phone, ratio: 1, inside: null, drawn: 0, total: 0, built: 0, fps: 60};
    if (!flat) { const g = new THREE.SphereGeometry(110, 24, 12), m = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {t: {value: 0}, zen: {value: new THREE.Vector3(.30, .52, .76)}, hor: {value: new THREE.Vector3(.66, .77, .84)}, sunAt: {value: new THREE.Vector3(0, 1, 0)}, sunTone: {value: new THREE.Vector3(1, .94, .82)}, cover: {value: .3}, stars: {value: 0}, moon: {value: new THREE.Vector2(0, 0)}, day: {value: 1}, none: {value: new THREE.Vector3(.3, .33, .36)}, thick: {value: 0}}, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 v;uniform float t;uniform vec3 zen;uniform vec3 hor;uniform vec3 sunAt;uniform vec3 sunTone;uniform float cover;uniform float stars;uniform vec2 moon;uniform float day;uniform vec3 none;uniform float thick;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec3 d=normalize(v);float y=max(d.y,0.);float yb=y*9.;yb=(floor(yb)+smoothstep(.35,.65,fract(yb)))/9.;vec3 c=mix(hor,zen,smoothstep(0.,.55,mix(y,yb,.55)));float s=dot(d,sunAt);
c+=sunTone*(pow(max(s,0.),6.)*.16+pow(max(s,0.),60.)*.3)*day*(1.-cover*.85);c=mix(c,vec3(1.,.97,.88),smoothstep(.9988,.9993,s)*day);
if(stars>.01){vec2 g=d.xz/(y+.35)*46.;vec2 i=floor(g),f=fract(g)-.5;float r=h(i);c+=vec3(.85,.9,1.)*step(.955,r)*smoothstep(.16,.02,length(f-vec2(h(i+3.)-.5,h(i+7.)-.5)*.6))*(.55+.45*sin(t*2.+r*90.))*stars*smoothstep(.03,.25,y);}
if(day<.5&&moon.x>.02){vec3 e=normalize(cross(sunAt,vec3(0.,1.,0.)));vec2 q=vec2(dot(d,e),dot(d,cross(e,sunAt)))/.034;float r2=dot(q,q);if(r2<1.&&s>0.){float z=sqrt(1.-r2);float a=moon.y*6.2831853;vec3 L=vec3(sin(a),0.,-cos(a));float lit=smoothstep(-.05,.12,dot(vec3(q,z),L));c=mix(c,vec3(.95,.95,.88)*(.86+.14*n(q*3.+4.)),lit*(1.-day)*.98);}c+=vec3(.5,.58,.75)*pow(max(s,0.),180.)*.35*moon.x*(1.-day);}
vec2 p=d.xz/(y+.18)*1.5+t*.01;float k=n(p)*.6+n(p*2.3)*.3+n(p*5.)*.1;float edge=mix(.74,.16,cover);vec3 puff=mix(hor*1.02+.03,vec3(.97,.96,.93),day*(1.-smoothstep(.55,1.,cover)))*mix(1.,.80+.28*k,cover);{float body=smoothstep(edge+.02,edge+.045,k),lit=smoothstep(edge+.10,edge+.125,k);vec3 dim=mix(puff,hor,.42);c=mix(c,mix(dim,puff,lit),body*smoothstep(.02,.12,y)*.96);}c=mix(c,none,max(smoothstep(.01,-.05,d.y),thick*(1.-smoothstep(.0,.5,d.y))));gl_FragColor=vec4(c,1.);}`}), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -10; o.onBeforeRender = () => { o.position.copy(camera.position); m.uniforms.t.value = wind.value; }; state.air = m.uniforms; scene.add(o); state.sky = o; }
    const hemi = new THREE.HemisphereLight(0xe9f1ff, 0x8d8468, .78), sun = new THREE.DirectionalLight(0xfff0d2, .72); sun.position.set(9, 16, 6); scene.add(hemi, sun, sun.target);
    if (!flat) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; sun.castShadow = state.shadows; Object.assign(sun.shadow.camera, {left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50}); sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03; }
    const fan = new THREE.DataTexture(new Uint8Array(RAYS * 4), RAYS, 1, THREE.RGBAFormat); fan.wrapS = THREE.RepeatWrapping; fan.minFilter = fan.magFilter = THREE.LinearFilter;
    // Lo que se recuerda del lugar, como un dibujo visto desde arriba.
    const makeMemo = (rect, org, half) => {
      // Acotar la escala para que el redondeo quede por debajo del margen.
      const safe = value => Number.isFinite(value) && abs(value) <= 1e7;
      function houseGrid(houses) {
        if (!Array.isArray(houses)) return null;
        const grid = new Map(), epsilon = 1e-7;
        let remaining = 65536; // Límite total de inserciones, incluidos solapamientos.
        for (let i = 0; i < houses.length; i++) {
          const h = houses[i];
          if (!Array.isArray(h?.center) || !Array.isArray(h.half)) return null;
          const [x, z] = h.center, [hx, hz] = h.half;
          if (!safe(x) || !safe(z) || !safe(h.yaw) || !safe(hx) || !safe(hz) || hx <= 0 || hz <= 0) return null;
          const c = abs(cos(h.yaw)), s = abs(sin(h.yaw));
          const dx = c * hx + s * hz, dz = s * hx + c * hz;
          const x0 = floor((x - dx - epsilon) / 8), x1 = floor((x + dx + epsilon) / 8);
          const z0 = floor((z - dz - epsilon) / 8), z1 = floor((z + dz + epsilon) / 8);
          remaining -= (x1 - x0 + 1) * (z1 - z0 + 1);
          if (remaining < 0) return null;
          for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
            const key = ix + ',' + iz;
            if (!grid.has(key)) grid.set(key, []);
            grid.get(key).push(i);
          }
        }
        return grid;
      }
      if (porVista) { const m = Ojos.map(half, () => -1, 1, {origin: org}); place.houses.forEach((h, i) => pintaCasa(h, i, m, org)); return m; }
      const grid = place.spec?.memoHouseGrid === true ? houseGrid(place.houses) : null;
      return Ojos.map(half, (x, z) => {
        if (metricFog && !(x >= rect[0] && x < rect[2] && z >= rect[1] && z < rect[3])) return -1;
        const contains = h => {
          const [a, b] = root.FHMundoForma.turned(x - h.center[0], z - h.center[1], -h.yaw);
          return abs(a) < h.half[0] && abs(b) < h.half[1];
        };
        if (!grid || !safe(x) || !safe(z)) return place.houses.findIndex(contains);
        const candidates = grid.get(floor(x / 8) + ',' + floor(z / 8));
        if (candidates) for (const i of candidates) if (contains(place.houses[i])) return i;
        return -1;
      }, 1, metricFog ? {origin: org} : undefined);
    };
    function pintaCasa(h, v, m = memo, org = origin) { const {n, step, half, room} = m, [ox, oz] = org, R = hypot(...h.half) + 1, F_ = root.FHMundoForma; for (let j = max(0, floor((h.center[1] - R - oz + half) / step)); j < min(n, (h.center[1] + R - oz + half) / step); j++) for (let i = max(0, floor((h.center[0] - R - ox + half) / step)); i < min(n, (h.center[0] + R - ox + half) / step); i++) { const x = ox + (i + .5) * step - half, z = oz + (j + .5) * step - half, [a, b] = F_.turned(x - h.center[0], z - h.center[1], -h.yaw); if (abs(a) < h.half[0] && abs(b) < h.half[1]) room[j * n + i] = v; } }
    // El techo de la ventana, por renglones para que mover la ventana no se sienta: 2 m por cuadro, de suelo −2 a suelo +62.
    const tapa = s => !s.hidden && (!s.ghost || s.mat === 'hoja'), alto = (x, z) => { const f = place.space.floorAt(x, z, 1e9, tapa); return f.s ? min(f.y, f.s.hi[1]) : f.y; };
    function renglones(t, j0, j1) { for (let j = j0; j < j1; j++) for (let i = 0; i < 128; i++) t.H[j * 128 + i] = alto(t.bounds[0] + i * 2 + 1, t.bounds[1] + j * 2 + 1); }
    function techo(rect, hecho = true) { const t = {n: 128, H: new Float32Array(128 * 128), lo: place.land.ground((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2).y - 22, span: 84, bounds: rect, origin: [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2], widthMeters: 256, depthMeters: 256, top: (x, z) => t.H[clamp(floor((z - rect[1]) / 2), 0, 127) * 128 + clamp(floor((x - rect[0]) / 2), 0, 127)], covered: (p, over = 1) => place.space.floorAt(p[0], p[2], 1e9, tapa).y > p[1] + over}; if (hecho) renglones(t, 0, 128); return t; }
    function ownerRoof(rect,inside,space){const H=new Float32Array(128**2),w=rect[2]-rect[0],d=rect[3]-rect[1],want=s=>!s.hidden&&(!s.ghost||s.mat==='hoja');let lo=Infinity,hi=-Infinity;for(let j=0;j<128;j++)for(let i=0;i<128;i++){const x=rect[0]+(i+.5)*w/128,z=rect[1]+(j+.5)*d/128;if(!inside(x,z)){H[j*128+i]=NaN;continue;}const f=space.floorAt(x,z,1e9,want),y=f.s?min(f.y,f.s.hi[1]):f.y;if(!Number.isFinite(y))throw new RangeError('Techo nativo invalido');H[j*128+i]=y;lo=min(lo,y);hi=max(hi,y);}if(!Number.isFinite(lo))throw new RangeError('Techo nativo vacio');for(let i=0;i<H.length;i++)if(!Number.isFinite(H[i]))H[i]=hi;return ownerRoofResult(rect,inside,space,H,lo,hi);}
    function ownerRoofResult(r,inside,space,H,lo,hi){const w=r[2]-r[0],d=r[3]-r[1];return {n:128,H,lo,span:max(1,hi-lo),origin:Object.freeze([(r[0]+r[2])/2,(r[1]+r[3])/2]),bounds:r,widthMeters:w,depthMeters:d,top:(x,z)=>{if(!inside(x,z))throw new RangeError('Techo fuera del propietario');return H[min(127,floor((z-r[1])/d*128))*128+min(127,floor((x-r[0])/w*128))];},covered:(p,over=1)=>{if(!inside(p[0],p[2]))return true;return space.floorAt(p[0],p[2],1e9,s=>!s.hidden&&(!s.ghost||s.mat==='hoja')).y>p[1]+over;}};}
    let memo = makeMemo(bounds, origin, memoHalf), memoMap = new THREE.DataTexture(memo.pic, memo.n, memo.n, THREE.RGBAFormat); memoMap.minFilter = memoMap.magFilter = THREE.LinearFilter; for (const l of place.lamps) if (l.house) l.room = place.houses.indexOf(l.house);
    let memoTime = 0;
    let sight0 = {out: 1e3, in: 1e3, dark: 0, dim: 0, black: 0, shut: 0, keep: FAR}, mindful = 10;
    const U = {fhSight: {value: new THREE.Vector4(1e3, 1e3, 0, 0)}, fhMemo: {value: memoMap}, fhMemoAt: {value: new THREE.Vector2(memo.half, memo.n * memo.step)}, fhMemoOrigin: {value: new THREE.Vector2(...origin)}, fhMemoBounds: {value: new THREE.Vector4(...bounds)}, fhMemoStrict: {value: metricFog ? 1 : 0}, /* Lo alto se ve por encima de los muros: techos y torres. En un recinto bajo tierra no: todo muro llega al techo. */ fhAlto: {value: place.spec?.cave?.tipo ? 0 : .8}, fhVoid: {value: new THREE.Vector3(0, 0, 0)}, fhFan: {value: fan}, fhEye: {value: new THREE.Vector3()}, fhCam: {value: new THREE.Vector3()}, fhMe: {value: new THREE.Vector3()}, fhCut: {value: new THREE.Vector4(0, 1, 0, 999)}, fhBox: {value: new THREE.Vector4()}, fhSize: {value: new THREE.Vector2()}, fhNight: {value: 0}, fhGap: {value: 0}}; let roof = ownerMode ? ownerRoof(bounds,ownerContains,place.space) : metric ? root.FHMundoCielo.canopyWorld(place.space,{bounds}) : porVista ? techo(bounds) : root.FHMundoCielo.canopy(place); const storm = root.FHMundoClima.create({THREE, scene, roof, phone, flat, house: {fhBox: U.fhBox, fhSize: U.fhSize}}), K = root.FHMundoClima.SKIN; Object.assign(U, storm.U);
    function dress(m, solid = 1, sway = false, holes = [], tibio = 0) { m.onBeforeCompile = s => { Object.assign(s.uniforms, U, {fhWind: wind, fhGust: gust}); s.vertexShader = 'varying vec3 fhW;varying vec3 fhN;uniform float fhWind;uniform float fhGust;\n' + s.vertexShader.replace('#include <project_vertex>', `${sway ? '#ifdef USE_INSTANCING\n vec4 fhB=instanceMatrix*vec4(0.,0.,0.,1.); float fhK=position.y*position.y; transformed.x+=(sin(fhWind*1.7+fhB.x*.7+fhB.z*.5)*.10+max(0.,fhGust-1.)*.16)*fhK*fhGust; transformed.z+=cos(fhWind*1.3+fhB.x*.4)*.07*fhK*fhGust;\n#endif\n' : ''}#include <project_vertex>\n vec4 fhP=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n fhP=instanceMatrix*fhP;\n#endif\n fhW=(modelMatrix*fhP).xyz; fhN=mat3(modelMatrix)*normal;`); s.fragmentShader = SHADER.uniforms + K.head + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + K.skin(sway, tibio)).replace('#include <envmap_fragment>', K.fire + '\n#include <envmap_fragment>').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + SHADER.cut(solid) + holes.map(h => ` if(distance(fhW.xz,vec2(${h.x.toFixed(3)},${h.z.toFixed(3)}))<${(h.r - .03).toFixed(3)})discard;`).join('\n')).replace('#include <fog_fragment>', SHADER.body(solid) + '\n#include <fog_fragment>\nif(fhMemoStrict>.5 && (any(lessThan(fhW.xz,fhMemoBounds.xy))||any(greaterThanEqual(fhW.xz,fhMemoBounds.zw))))gl_FragColor.rgb=vec3(0.);'); }; m.customProgramCacheKey = () => 'mundo' + solid + sway + holes.length + tibio; return m; }
    const maps = {}, mats = {}, random = seed => { let s = seed * 9301 + 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
    const Cosas = root.FHMundoCosas; function texture(name) { if (maps[name]) return maps[name]; const c = doc.createElement('canvas'); if (name === 'cosas') { const side = phone ? 128 : 256; c.width = Cosas.COLS * side; c.height = Cosas.ROWS * side; Cosas.paint(c.getContext('2d'), side); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return maps[name] = t; } c.width = c.height = 128; const g = c.getContext('2d'); (PAINT[name] || PAINT.yeso)(g, random(name.length * 31 + name.charCodeAt(0))); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = phone ? 2 : 4; return maps[name] = t; }
    // Suelos que guardan calor: la nieve los deja a la vista en manchones.
    const TIBIO = {adoquin: .8, paja: .45}, material = name => mats[name] ||= dress(new THREE.MeshLambertMaterial({map: texture(name), vertexColors: true, side: name === 'hoja' ? THREE.DoubleSide : THREE.FrontSide}), name === 'hoja' ? 2 : name === 'suelo' || name === 'adoquin' ? 0 : 1, false, name === 'suelo' || name === 'adoquin' ? place.holes || [] : [], TIBIO[name] || 0), inkMat = dress(flat ? new THREE.LineBasicMaterial({color: 0x2a1f1a, transparent: true, opacity: .55}) : new THREE.MeshBasicMaterial({color: 0x241913, side: THREE.DoubleSide}), 1);
    // El trazo tiene cuerpo: cada arista es una cinta que siempre da la cara, más gruesa de cerca. En una pieza chica adelgaza, para no taparla.
    const RIBBON = ` {vec4 E=projectionMatrix*modelViewMatrix*vec4(other,1.);vec4 P=gl_Position;float w=max(P.w,.05),e=max(E.w,.05);vec2 d=(E.xy/e-P.xy/w)*vec2(fhPix.x,1.);float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);float k=clamp(.0095*projectionMatrix[1][1]/w,fhPix.y,fhPix.z);k=min(k,max(fhPix.y*.4,l*.045));gl_Position.xy+=vec2(-d.y/fhPix.x,d.x)*side*k*w;gl_Position.z-=.00035*w;}`, RIBHEAD = 'attribute vec3 other;attribute float side;uniform vec3 fhPix;\n';
    // La luz de adentro vista desde la calle: de día, un hueco oscuro; de noche se ve desde lejos.
    if (!flat) { const m = material('vidriera'), base = m.onBeforeCompile; m.onBeforeCompile = s => { base(s); s.fragmentShader = s.fragmentShader.replace(/}\s*$/, ` { vec2 v=fhW.xz-fhEye.xz; float d=length(v),r=texture2D(fhFan,vec2(fract(atan(v.y,v.x)/6.2831853+1.),.5)).r*${FAR.toFixed(1)},see=max(max(1.-smoothstep(r+.9,r+2.4,d),1.-smoothstep(1.2,2.2,d)),smoothstep(1.2,2.4,fhW.y-fhEye.y)*.8); gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.72,.32),see*(1.-smoothstep(24.,60.,fhSight.x))*(vUv.x>1.5?1.:vUv.x<-.5?0.:.30)); }\n}`); }; m.customProgramCacheKey = () => 'vidriera'; }
    if (!flat) { const base = inkMat.onBeforeCompile; inkMat.onBeforeCompile = s => { base(s); s.uniforms.fhPix = pix; s.vertexShader = RIBHEAD + s.vertexShader.replace('fhN=mat3(modelMatrix)*normal;', 'fhN=vec3(0.);\n' + RIBBON); }; inkMat.customProgramCacheKey = () => 'tinta'; }

    // El empedrado termina en una curva limpia, no en los cuadros del terreno.
    if (!flat) { const m = material('adoquin'), base = m.onBeforeCompile; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2; m.onBeforeCompile = s => { base(s); s.vertexShader = 'attribute float firm;varying float fhFirm;\n' + s.vertexShader.replace('void main() {', 'void main() { fhFirm=firm;'); s.fragmentShader = 'varying float fhFirm;\n' + s.fragmentShader.replace('void main() {', 'void main() { if(fhFirm+.07*sin(fhW.x*5.1+sin(fhW.z*3.3))*sin(fhW.z*4.7)<.5)discard;'); }; m.customProgramCacheKey = () => 'adoquin'; }

    // ---- de piezas a mallas, agrupadas por material
    function build(list) { return cuece(amasa(list, flat)); }
    function cuece({by, ink}) {
      const out = new THREE.Group();
      for (const k in by) { const b = by[k], g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', b.p, 3], ['normal', b.n, 3], ['color', b.c, 3], ['uv', b.t, 2]]) g.setAttribute(n, new THREE.BufferAttribute(a, s)); const o = new THREE.Mesh(g, material(k)); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; out.add(o); }
      if (ink) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(ink.p, 3)); if (!ink.ix) { const o = new THREE.LineSegments(g, inkMat); o.matrixAutoUpdate = false; out.add(o); } else { g.setAttribute('other', new THREE.BufferAttribute(ink.q, 3)); g.setAttribute('side', new THREE.BufferAttribute(ink.m, 1)); g.setIndex(new THREE.BufferAttribute(ink.ix, 1)); const o = new THREE.Mesh(g, inkMat); o.matrixAutoUpdate = false; out.add(o); } } out.matrixAutoUpdate = false; return out;
    }
    // Una pieza suelta que se mueve (una herramienta en la mano, un pez en el anzuelo).
    function model(list, {priority = false} = {}) { const o = build(list); o.matrixAutoUpdate = true; o.traverse(m => { m.frustumCulled = false; }); scene.add(o); if(flat && priority) { /* presupuesto de caras de la vista sencilla: el transporte cercano no queda detrás de todo el terreno. El pintor sigue ordenando por profundidad. */ scene.children.splice(scene.children.indexOf(o),1); scene.children.unshift(o); } return o; }
    function unmodel(o) { o.traverse(m => { m.geometry?.dispose(); }); scene.remove(o); }
    /* La vitrina: una cosa sola, sin mundo alrededor, para verla de cerca en la mochila. Usa la misma pintura, pero ni la niebla ni la vista la tapan. */
    const show = {scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(26, 1, .05, 20), mats: {}, pix: {value: new THREE.Vector3(1, .004, .012)}, box: null};
    { const h = new THREE.HemisphereLight(0xfff2dc, 0x6b5a4c, flat ? .9 : .78), d = new THREE.DirectionalLight(0xffe6bd, flat ? .7 : .85); d.position.set(-2, 3.2, 3); show.scene.add(h, d); }
    function exhibit(list) {
      const o = build(list), lo = [9, 9, 9], hi = [-9, -9, -9]; for (const s of list) for (let i = 0; i < 3; i++) { lo[i] = min(lo[i], s.lo[i]); hi[i] = max(hi[i], s.hi[i]); } const size = hi.map((v, i) => v - lo[i]), box = new THREE.Group(), turn = new THREE.Group();
      o.traverse(m => { if (!m.material) return; const name = m.material === inkMat ? 'tinta' : Object.keys(mats).find(k => mats[k] === m.material); m.castShadow = m.receiveShadow = m.frustumCulled = false; m.material = show.mats[name] ||= name === 'tinta' ? flat ? new THREE.LineBasicMaterial({color: 0x2a1f1a}) : (() => { const k = new THREE.MeshBasicMaterial({color: 0x120b08, side: THREE.DoubleSide}); k.onBeforeCompile = s => { s.uniforms.fhPix = show.pix; s.vertexShader = RIBHEAD + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + RIBBON); }; k.customProgramCacheKey = () => 'tinta-vitrina'; return k; })() : new THREE.MeshLambertMaterial({map: texture(name), vertexColors: true, side: name === 'hoja' ? THREE.DoubleSide : THREE.FrontSide}); });
      o.matrixAutoUpdate = true; o.position.set(...lo.map((v, i) => -(v + hi[i]) / 2)); turn.rotation.y = size[2] > size[0] * 1.15 ? PI / 2 : 0; turn.add(o); box.add(turn); return {box, size, long: max(size[0], size[2]), tall: size[1], free() { o.traverse(m => m.geometry?.dispose()); }};
    }
    const stand = (x, aspect, spin, tip, roll = 0, grow = 1) => { const c = show.camera, r = hypot(...x.size) / 2 * grow, t = Math.tan(c.fov * PI / 360) * min(1, aspect); c.aspect = aspect; c.position.set(0, sin(tip) * r / t * 1.06, cos(tip) * r / t * 1.06); c.up.set(sin(roll), cos(roll), 0); c.lookAt(0, 0, 0); { const d = r / t * 1.06; c.near = max(.01, d - r * 1.2); c.far = d + r * 1.2; } /* muy justo: así dos telas casi pegadas no se pelean */ c.updateProjectionMatrix(); x.box.rotation.y = spin; if (show.box !== x) { if (show.box) show.scene.remove(show.box.box); show.scene.add(x.box); show.box = x; } show.scene.updateMatrixWorld(true); };
    // Un dibujo fijo de la cosa, para su cuadro. w y h: cuadros que ocupa. Sin tarjeta de video no hay dibujo y el cuadro lleva su nombre.
    function icon(list, w, h, px = 72) {
      const c = doc.createElement('canvas'); if (flat) return null; const x = list.box ? list : exhibit(list), W = c.width = w * px, H = c.height = h * px, side = min(512, max(W, H) * 1.5 | 0), t = new THREE.WebGLRenderTarget(side, side, {encoding: THREE.sRGBEncoding}), data = new Uint8Array(side * side * 4), old = renderer.getClearColor(new THREE.Color()), oldA = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate; t.texture.encoding = THREE.sRGBEncoding;
      const lies = x.long > x.tall * 1.25, up = h > w && lies; show.pix.value.set(1, 1.6 / side, .012); stand(x, 1, max(w, h) > 2 * min(w, h) - .1 ? .1 : .42, lies ? .95 : .42, up ? PI / 2 - .06 : 0); renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(t); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(show.scene, show.camera); renderer.readRenderTargetPixels(t, 0, 0, side, side, data); renderer.setRenderTarget(null); renderer.setClearColor(old, oldA); renderer.shadowMap.autoUpdate = auto; t.dispose(); show.scene.remove(x.box); show.box = null; x.free();
      // Se recorta a lo que sí tiene dibujo y se acomoda en su cuadro.
      let a = side, b = side, e = -1, f = -1; for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) if (data[(j * side + i) * 4 + 3] > 20) { a = min(a, i); e = max(e, i); b = min(b, j); f = max(f, j); } if (e < 0) return null; const raw = doc.createElement('canvas'); raw.width = raw.height = side; const g = raw.getContext('2d'), im = g.createImageData(side, side); for (let j = 0; j < side; j++) im.data.set(data.subarray((side - 1 - j) * side * 4, (side - j) * side * 4), j * side * 4); g.putImageData(im, 0, 0);
      const sw = e - a + 1, sh = f - b + 1, k = min(W * .88 / sw, H * .88 / sh), q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(raw, a, side - 1 - f, sw, sh, (W - sw * k) / 2, (H - sh * k) / 2, sw * k, sh * k); return c;
    }
    // Lo escogido, girando, en el hueco que le deja la pantalla. rect: [x, y, ancho, alto] en puntos, desde arriba. El mundo no se dibuja mientras tanto.
    function showcase(x, rect, spin, tip = .34) {
      const H = canvas.clientHeight || win.innerHeight, W = canvas.clientWidth || win.innerWidth, [a, b, w, h] = rect, back = renderer.getClearColor ? renderer.getClearColor(new THREE.Color()) : null; if (w < 4 || h < 4) return; renderer.setClearColor?.(0x0d0906); if (flat) { stand(x || {size: [1, 1, 1], box: new THREE.Group()}, W / H, spin, tip, 0, H / h); show.camera.setViewOffset(W, H, W / 2 - a - w / 2, H / 2 - b - h / 2, W, H); show.camera.updateProjectionMatrix(); renderer.skip = null; renderer.render(show.scene, show.camera); show.camera.clearViewOffset(); if (back) renderer.setClearColor(back); return; }
      const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setScissorTest(false); renderer.clear(); if (x) { show.pix.value.set(w / h, 1.5 / h, .009); stand(x, w / h, spin, tip); renderer.setViewport(a, H - b - h, w, h); renderer.setScissor(a, H - b - h, w, h); renderer.setScissorTest(true); renderer.render(show.scene, show.camera); renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); } renderer.shadowMap.autoUpdate = auto; if (back) renderer.setClearColor(back);
    }
    /* El espejo: el cuerpo de verdad, con lo que trae puesto, en el hueco de una pantalla. Se pasa un momento a la vitrina y se regresa. */
    function mirror(b, rect, yaw) {
      const [a, y, w, h] = rect, G = b.group, home = G.parent; if (w < 4 || h < 4) return; const at = G.position.clone(), turn = G.quaternion.clone(), seen = G.visible, H = canvas.clientHeight || win.innerHeight, W = canvas.clientWidth || win.innerWidth, back = renderer.getClearColor ? renderer.getClearColor(new THREE.Color()) : null, tones = [], c = show.camera, tall = b.height || 1.75;
      G.traverse(o => { if (o.material?.isMeshBasicMaterial && !o.userData.own) { tones.push([o.material, o.material.color.clone()]); o.material.color.setRGB(1, 1, 1); } }); if (show.box) { show.scene.remove(show.box.box); show.box = null; }
      show.scene.add(G); G.visible = true; G.position.set(0, 0, 0); G.rotation.set(0, yaw, 0); G.updateMatrixWorld(true); const t = Math.tan(c.fov * PI / 360), far = max(tall * .585 / t, tall * .36 / (t * w / h)); c.aspect = w / h; c.up.set(0, 1, 0); c.position.set(0, tall * .62, far); c.lookAt(0, tall * .51, 0); c.near = max(.05, far - 1.6 * tall); c.far = far + 2 * tall; c.updateProjectionMatrix(); c.updateMatrixWorld();
      renderer.setClearColor?.(0x0d0906); if (flat) { c.aspect = W / H; c.setViewOffset(W, H, W / 2 - a - w / 2, H / 2 - y - h / 2, W, H); c.position.z = far * H / h; c.lookAt(0, tall * .51, 0); c.updateProjectionMatrix(); c.updateMatrixWorld(); renderer.skip = null; renderer.render(show.scene, c); c.clearViewOffset(); } else { const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setScissorTest(false); renderer.clear(); renderer.setViewport(a, H - y - h, w, h); renderer.setScissor(a, H - y - h, w, h); renderer.setScissorTest(true); renderer.render(show.scene, c); renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.shadowMap.autoUpdate = auto; }
      if (back) renderer.setClearColor(back); for (const [m, q] of tones) m.color.copy(q); G.position.copy(at); G.quaternion.copy(turn); G.visible = seen; home ? home.add(G) : show.scene.remove(G); G.updateMatrixWorld(true);
    }
    // ---- terreno por tramos
    const COLOR = [['#7f9b4e', '#6d8a42', '#93a85c'], ['#b8986a', '#a98a5e', '#c2a478'], ['#8f8a80', '#827c72', '#99938a'], ['#a8946c', '#8f7f5e', '#b5a37c'], ['#a39a8c', '#958c7f', '#b0a798'], ['#e3eaee', '#d5dee4', '#f1f5f7']].map((l, i) => (place.spec?.land?.tonos?.[i] || l).map(c => rgb(c).map(linear))); // tonos: el pasto y el camino propios de una zona
    function patch(i0, j0, n, land = place.land, exact = null) {
      const firm = [], twin = new Map(), g = new THREE.BufferGeometry(), w = min(n, land.n - 1 - i0), d = min(n, land.n - 1 - j0), p = [], q = [], c = [], t = [], ix = [], paved = []; for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++) { const a = i0 + i, b = j0 + j, x = a * land.step - land.half, z = b * land.step - land.half, y = land.Y[b * land.n + a], N = [0, 1, 0], l = land.Y[b * land.n + max(0, a - 1)], r = land.Y[b * land.n + min(land.n - 1, a + 1)], u = land.Y[max(0, b - 1) * land.n + a], v = land.Y[min(land.n - 1, b + 1) * land.n + a], nx = (l - r) / (2 * land.step), nz = (u - v) / (2 * land.step), L = hypot(nx, 1, nz); N[0] = nx / L; N[1] = 1 / L; N[2] = nz / L; let tone = land.tone[b * land.n + a]; firm.push(tone === 4 ? 1 : 0); if (tone === 4 && !flat) for (const [e, f] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) { const o = land.tone[(b + f) * land.n + a + e]; if (o !== undefined && o !== 4) { tone = o; break; } } const steep = N[1] < .78 && tone !== 3 ? 2 : tone, m = land.noise(x / 6, z / 6, 11), C = COLOR[steep], A = C[0], B = m > .5 ? C[1] : C[2], k = abs(m - .5) * 2; p.push(x, y, z); q.push(...N); c.push(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k); t.push(x / METRES.suelo, z / METRES.suelo); }
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + 1, e = a + w + 1, f = e + 1, T = land.tone, k = (j0 + j) * land.n + i0 + i, q4 = [T[k], T[k + 1], T[k + land.n], T[k + land.n + 1]].filter(t => t === 4).length; if (flat) { (q4 === 4 ? paved : ix).push(a, e, b, b, e, f); continue; } if (q4 < 4) ix.push(a, e, b, b, e, f); if (!q4) continue;
        const same = v => { if (!twin.has(v)) { twin.set(v, p.length / 3); const m = land.noise(p[v * 3] / 6, p[v * 3 + 2] / 6, 11), A = COLOR[4][0], B = COLOR[4][m > .5 ? 1 : 2], u = abs(m - .5) * 2; for (const [l, n] of [[p, 3], [q, 3], [t, 2]]) for (let h = 0; h < n; h++) l.push(l[v * n + h]); c.push(...A.map((x, h) => x + (B[h] - x) * u)); firm.push(firm[v]); } return twin.get(v); }; paved.push(...[a, e, b, b, e, f].map(same)); }
      if(exact?.clip){const lists=[ix,paved],out=[[],[]],P=[],Q=[],C=[],T=[],F=[];for(let h=0;h<2;h++)for(let a=0;a<lists[h].length;a+=3){const vertices=lists[h].slice(a,a+3).map(i=>[...p.slice(i*3,i*3+3),...q.slice(i*3,i*3+3),...c.slice(i*3,i*3+3),...t.slice(i*2,i*2+2),firm[i]]);const poly=clipPoly(vertices,exact.planes,...exact.center);for(let k=1;k+1<poly.length;k++){for(const v of [poly[0],poly[k],poly[k+1]]){out[h].push(P.length/3);P.push(...v.slice(0,3));Q.push(...v.slice(3,6));C.push(...v.slice(6,9));T.push(...v.slice(9,11));F.push(v[11]);}}}p.splice(0,p.length,...P);q.splice(0,q.length,...Q);c.splice(0,c.length,...C);t.splice(0,t.length,...T);firm.splice(0,firm.length,...F);ix.splice(0,ix.length,...out[0]);paved.splice(0,paved.length,...out[1]);}
      for (const [k, a, s] of [['position', p, 3], ['normal', q, 3], ['color', c, 3], ['uv', t, 2], ['firm', firm, 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), s)); g.setIndex([...ix, ...paved]); if (paved.length) { g.addGroup(0, ix.length, 0); g.addGroup(ix.length, paved.length, 1); } const o = new THREE.Mesh(g, paved.length ? [material('suelo'), material('adoquin')] : material('suelo')); o.receiveShadow = true; o.matrixAutoUpdate = false; if(exact){o.position.set(...[exact.center[0],0,exact.center[1]]);o.updateMatrix();} return o;
    }
    const blade = (() => { const p = [], c = [], ix = [], n = [], r = random(5); for (let k = 0; k < 9; k++) { const a = k * 2.4 + r() * .6, d = .03 + r() * .15, x = cos(a) * d, z = sin(a) * d, w = .026 + r() * .018, h = .72 + r() * .42, lx = cos(a) * (.06 + r() * .16), lz = sin(a) * (.06 + r() * .16), sx = -sin(a) * w, sz = cos(a) * w, b = p.length / 3; for (const [u, y, q] of [[-1, 0, 0], [1, 0, 0], [-.8, .55, .4], [.8, .55, .4], [0, 1, 1]]) { p.push(x + sx * u + lx * q, y * h, z + sz * u + lz * q); const t = .40 + .62 * y; c.push(t * .92, t, t * .6); n.push(0, 1, 0); } ix.push(b, b + 1, b + 3, b, b + 3, b + 2, b + 2, b + 3, b + 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c), 3)); g.setIndex(ix); return g; })(), grassMat = dress(new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide}), 2, true);
    function meadow(item) { const r = random(Math.round(abs(item.x * 13 + item.z * 7)) + 3), n = Math.round(item.r * item.r * (item.thin || 13) * (phone ? .6 : 1)), o = new THREE.InstancedMesh(blade, grassMat, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), C = new THREE.Color(), up = new THREE.Vector3(0, 1, 0); for (let i = 0; i < n; i++) { const a = r() * TAU, d = item.r * Math.sqrt(r()), x = item.x + cos(a) * d, z = item.z + sin(a) * d, s = (item.h || 1.1) * (.72 + r() * .4); M.compose(new THREE.Vector3(x, place.land.ground(x, z).y - .04, z), Q.setFromAxisAngle(up, r() * TAU), new THREE.Vector3(1.1, s, 1.1)); o.setMatrixAt(i, M); C.setRGB(.42 + r() * .22, .56 + r() * .2, .26 + r() * .1); o.setColorAt(i, C); } o.frustumCulled = false; o.receiveShadow = true; const g = new THREE.Group(); g.add(o); return g; }

    // El agua (fh-mundo-agua): río, vasos, canales y chorros comparten la luz del cielo y los aros que deja quien se mueve en ella.
    const A = {lum: {value: new THREE.Vector3(1, 1, 1)}, hor: {value: new THREE.Vector3(.66, .77, .84)}, zen: {value: new THREE.Vector3(.3, .52, .76)}, sunAt: {value: new THREE.Vector3(0, 1, 0)}, sunTone: {value: new THREE.Vector3(1, .94, .82)}, haze: {value: new THREE.Vector2(34, 84)}, rough: {value: 0}, fhRing: {value: Array.from({length: 12}, () => new THREE.Vector4(0, 0, -99, 0))}, fhWind: wind};
    const water = root.FHMundoAgua.create({THREE, scene, place, uniforms: U, air: A, SHADER, head: K.head, flat, phone}), {ripple} = water;

    // ---- lo que entra y sale de la escena
    const descriptor = (id, lo, hi, make, more) => ({id, lo, hi, make, node: null, seenAt: -1e9, on: false, ...more});
    const peeked = new Map();
    const units = []; const unit = (...args) => units.push(descriptor(...args));
    const N = 16, tramos = new Map(); let tramoAt = '', mudanza = null;
    // El suelo de un lugar grande: solo los tramos de 16 m que alcanzan a verse.
    function tramosDe(x, z) {
      const s = place.land.step * N, h = place.land.half, a = floor((x + h) / s), b = floor((z + h) / s); if (tramoAt === a + ',' + b) return; tramoAt = a + ',' + b; const R = Math.ceil(84 / s), top = (place.land.n - 1) / N, fuera = new Set();
      for (const [k, u] of tramos) if (abs(u.ti - a) > R + 1 || abs(u.tj - b) > R + 1) { if (u.node) free(u); fuera.add(u); tramos.delete(k); } if (fuera.size) for (let i = units.length - 1; i >= 0; i--) if (fuera.has(units[i])) units.splice(i, 1);
      for (let j = max(0, b - R); j <= min(top - 1, b + R); j++) for (let i = max(0, a - R); i <= min(top - 1, a + R); i++) { const k = j * 65536 + i; if (tramos.has(k)) continue; let lo = 1e9, hi = -1e9; for (let v = j * N; v <= (j + 1) * N; v += 2) for (let w = i * N; w <= (i + 1) * N; w += 2) { const y = place.land.Y[v * place.land.n + w]; lo = min(lo, y); hi = max(hi, y); } const u = descriptor('suelo' + i * N + '·' + j * N, [i * s - h, lo - .3, j * s - h], [(i + 1) * s - h, hi + .3, (j + 1) * s - h], () => patch(i * N, j * N, N), {land: true, ti: i, tj: j}); tramos.set(k, u); units.push(u); } state.total = units.length;
    }
    /* La ventana se muda cuando quien juega se aleja 44 m de su centro; el techo nuevo se arma de a poco y luego se cambia todo junto. */
    function muda(x, z) {
      if (!place.spec.land.oculto) tramosDe(x, z); const d = max(abs(x - origin[0]), abs(z - origin[1])); if (!mudanza && d > 44) mudanza = {t: techo(ventana(x, z), false), j: 0}; if (!mudanza) return;
      const t = mudanza.t, c = [(t.bounds[0] + t.bounds[2]) / 2, (t.bounds[1] + t.bounds[3]) / 2]; if (max(abs(x - c[0]), abs(z - c[1])) > 90) { mudanza = null; return; } const de = performance.now(); do { renglones(t, mudanza.j, mudanza.j + 2); mudanza.j += 2; } while (mudanza.j < 128 && (d > 100 || performance.now() - de < 1.6)); if (mudanza.j < 128) return; mudanza = null;
      const m = makeMemo(t.bounds, c, 128), dx = c[0] - origin[0], dz = c[1] - origin[1]; for (let j = max(0, -dz); j < min(256, 256 - dz); j++) for (let i = max(0, -dx); i < min(256, 256 - dx); i++) m.when[j * 256 + i] = memo.when[(j + dz) * 256 + i + dx];
      const nm = new THREE.DataTexture(m.pic, 256, 256, THREE.RGBAFormat); nm.minFilter = nm.magFilter = THREE.LinearFilter; nm.needsUpdate = true; memoMap.dispose(); memoMap = nm; memo = m; roof = t; bounds = t.bounds; origin = c; pintaTecho();
      storm.U.fhRoofAt.value.set(0, 1, t.lo, t.span); storm.U.fhRoofRect.value.set(...bounds); U.fhMemo.value = memoMap; U.fhMemoAt.value.set(128, 256); U.fhMemoOrigin.value.set(...c); U.fhMemoBounds.value.set(...bounds); turnAt = -Infinity;
    }
    const byte = y => min(255, max(0, Math.round((y - roof.lo) / roof.span * 255)));
    function pintaTecho() { const P = storm.U.fhRoof.value.image.data; for (let i = 0; i < roof.H.length; i++) P[i * 4] = byte(roof.H[i]); storm.U.fhRoof.value.needsUpdate = true; }
    function parcha(rec) { if (!porVista) return; for (const t of mudanza ? [roof, mudanza.t] : [roof]) { let toca = false; for (const g of rec.grupos) { if (g.part === 'inside') continue; for (let j = max(0, floor((g.lo[2] - t.bounds[1]) / 2)); j <= min(127, floor((g.hi[2] - t.bounds[1]) / 2)); j++) for (let i = max(0, floor((g.lo[0] - t.bounds[0]) / 2)); i <= min(127, floor((g.hi[0] - t.bounds[0]) / 2)); i++) { const k = j * 128 + i; t.H[k] = alto(t.bounds[0] + i * 2 + 1, t.bounds[1] + j * 2 + 1); if (t === roof) { storm.U.fhRoof.value.image.data[k * 4] = byte(t.H[k]); toca = true; } } } if (toca) storm.U.fhRoof.value.needsUpdate = true; } }
    if (!metric && !ownerMode && !porVista) for (let j = 0; j < place.land.n - 1; j += N) for (let i = 0; i < place.land.n - 1; i += N) { const s = place.land.step, x = i * s - place.land.half, z = j * s - place.land.half; let lo = 1e9, hi = -1e9; for (let b = j; b <= min(j + N, place.land.n - 1); b++) for (let a = i; a <= min(i + N, place.land.n - 1); a++) { const y = place.land.Y[b * place.land.n + a]; lo = min(lo, y); hi = max(hi, y); } unit('suelo' + i + '·' + j, [x, lo, z], [x + N * s, hi, z + N * s], () => patch(i, j, N), {land: true}); }
    // Ventana opcional. La lista nueva toma posesión de los tramos compartidos.
    function metricTerrainUnits(sampler, previous = []) {
      const tiles = sampler?.tiles, ids = new Set();
      if (!Array.isArray(tiles) || !tiles.length || tiles.length > 9) throw new RangeError('Ventana inválida');
      for (const {tileId, center, land} of tiles) {
        if (typeof tileId !== 'string' || !tileId || ids.has(tileId) ||
            !Array.isArray(center) || center.length !== 2 || !Object.prototype.hasOwnProperty.call(center, 0) || !Object.prototype.hasOwnProperty.call(center, 1) || !Number.isFinite(center[0]) || !Number.isFinite(center[1]) ||
            land?.step !== 1 || land.half !== 64 || land.n !== 129 ||
            !(land.Y instanceof Float32Array) || !(land.tone instanceof Uint8Array) || land.Y.length !== 129 ** 2 || land.tone.length !== land.Y.length ||
            typeof land.noise !== 'function' || !land.Y.every(Number.isFinite) ||
            !land.tone.every(t => Number.isInteger(t) && COLOR[t]))
          throw new RangeError('Sector de terreno inválido');
        ids.add(tileId);
      }
      const old = new Map(previous.map(u => [u.id, u])), next = [];
      for (const {tileId, center: [cx, cz], seed, land} of tiles) {
        // El muestreador regenera los arreglos incluso en sectores compartidos.
        const prior = old.get(tileId + ':suelo:0:0')?.terrain;
        const reuse = prior && prior.cx === cx && prior.cz === cz && prior.seed === seed &&
          land.Y.every((y, k) => y === prior.land.Y[k] && land.tone[k] === prior.land.tone[k]);
        const terrain = {cx, cz, seed, land};
        for (let j = 0; j < 128; j += N) for (let i = 0; i < 128; i += N) {
          const id = tileId + ':suelo:' + i + ':' + j;
          if (reuse && old.has(id)) {
            next.push(old.get(id));
            old.delete(id);
            continue;
          }
          const x = cx + i - land.half, z = cz + j - land.half;
          let lo = Infinity, hi = -Infinity;
          for (let b = j; b <= j + N; b++) for (let a = i; a <= i + N; a++) {
            const y = land.Y[b * land.n + a];
            lo = min(lo, y);
            hi = max(hi, y);
          }
          const u = descriptor(id, [x, lo, z], [x + N, hi, z + N], () => {
            if (!u.node) {
              u.node = patch(i, j, N, land);
              u.node.position.set(cx, 0, cz);
              u.node.updateMatrix();
            }
            return u.node;
          }, {land: true, terrain});
          next.push(u);
        }
      }
      for (const u of old.values()) if (u.node) free(u);
      return next;
    }

    function nativeWaterPatch(i0,j0,land,center,planes){
      const mark=land.rivers[0],w=16,vertices=[],positions=[],depths=[],run=[],swift=[],indices=[],lengths=[0];
      for(let i=1;i<mark.points.length;i++)lengths.push(lengths.at(-1)+hypot(mark.points[i][0]-mark.points[i-1][0],mark.points[i][1]-mark.points[i-1][1]));
      for(let j=0;j<=w;j++)for(let i=0;i<=w;i++){const x=i0+i-64,z=j0+j-64,k=(j0+j)*129+i0+i,q=root.FHMundoLugar.riverProfile(mark,x,z),a=mark.points[q.index],b=mark.points[q.index+1],dx=b[0]-a[0],dz=b[1]-a[1],L=hypot(dx,dz),ax=a[0]+dx*q.t,az=a[1]+dz*q.t,side=(x-ax)*(-q.flowDir[1])+(z-az)*q.flowDir[0],info=land.getWaterInfo(x,z),level=info.type==='river'?land.water(x,z):q.level,deep=info.type==='river'?info.depth:level-land.Y[k];vertices.push([x,level,z,deep,lengths[q.index]+q.t*L,side,(mark.speed??.3)*1.7,mark.w/2-q.distance]);}
      const scalar=(poly,k)=>{const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],A=a[k]>=0,B=b[k]>=0;if(A)out.push(a);if(A!==B){const t=a[k]/(a[k]-b[k]);out.push(a.map((v,j)=>v+(b[j]-v)*t));}}return out;};
      for(let j=0;j<w;j++)for(let i=0;i<w;i++){const a=j*(w+1)+i,b=a+1,c=a+w+1,d=c+1;for(const tri of [[a,c,b],[b,c,d]]){let poly=scalar(tri.map(k=>vertices[k]),7);if(poly.length<3)continue;poly=scalar(poly,3);if(poly.length<3)continue;poly=clipPoly(poly,planes,...center);for(let k=1;k+1<poly.length;k++){const vs=[poly[0],poly[k],poly[k+1]],twice=(vs[1][0]-vs[0][0])*(vs[2][2]-vs[0][2])-(vs[1][2]-vs[0][2])*(vs[2][0]-vs[0][0]);if(abs(twice)<1e-10)continue;for(const v of vs){indices.push(positions.length/3);positions.push(v[0],v[1],v[2]);depths.push(v[7]<=1e-5?0:max(0,v[3]));run.push(v[4],v[5]);swift.push(v[6]);}}}}
      if(!indices.length)return new THREE.Group();const mesh=water.nativeOwnerMesh({positions,depths,run,swift,indices});mesh.position.set(center[0],0,center[1]);mesh.updateMatrix();return mesh;
    }
    function ownerTasks(rects,terrain,groups){
      const tasks=[];
      for(const r of rects){const t=terrain(r.id);if(!t||t.id!==r.id||t.land.n!==129||t.land.step!==1||t.land.half!==64||!(t.land.Y instanceof Float32Array)||!(t.land.tone instanceof Uint8Array))throw new RangeError('native owner terrain');const planes=polygonPlanes(r.polygon);if(ownerWet&&(!Array.isArray(t.land.rivers)||t.land.rivers.length!==1||typeof t.land.getWaterInfo!=='function'||typeof water.nativeOwnerMesh!=='function'))throw new RangeError('native owner wet terrain');
        for(let j=0;j<128;j+=N)for(let i=0;i<128;i+=N){const x=r.center[0]-64+i,z=r.center[1]-64+j,corners=[[x,0,z],[x+N,0,z],[x+N,0,z+N],[x,0,z+N]],intersection=clipPoly(corners,planes);if(intersection.length<3)continue;const id=r.id+':land:'+i+':'+j,clip=!corners.every(p=>inPlanes(p[0],p[2],planes));tasks.push({id,make:()=>{let lo=Infinity,hi=-Infinity;for(let b=j;b<=j+N;b++)for(let a=i;a<=i+N;a++){const y=t.land.Y[b*129+a];lo=min(lo,y);hi=max(hi,y);}const xs=intersection.map(p=>p[0]),zs=intersection.map(p=>p[2]);return descriptor(id,[min(...xs),lo,min(...zs)],[max(...xs),hi,max(...zs)],()=>patch(i,j,N,t.land,{center:r.center,planes,clip}),{land:true,nativeOwner:r.id,ownerPolygon:r.polygon});}});if(ownerWet){let wet=false;for(let b=j;b<=j+N&&!wet;b++)for(let a=i;a<=i+N&&!wet;a++)if(t.land.getWaterInfo(a-64,b-64).type==='river')wet=true;if(wet){const m=t.land.rivers[0],ys=m.levels,xs=intersection.map(p=>p[0]),zs=intersection.map(p=>p[2]),wid=r.id+':water:'+i+':'+j;tasks.push({id:wid,make:()=>descriptor(wid,[min(...xs),min(...ys)-.1,min(...zs)],[max(...xs),max(...ys)+.1,max(...zs)],()=>nativeWaterPatch(i,j,t.land,r.center,planes),{land:true,nativeOwner:r.id,nativeOwnerWater:true,ownerPolygon:r.polygon})});}}}
      }
      for(const g of groups){if(g.house||!Array.isArray(g.list)||!g.list.length)throw new RangeError('unsupported native render group');tasks.push({id:g.id,make:()=>{const lo=[0,1,2].map(k=>min(...g.list.map(s=>s.lo[k]))),hi=[0,1,2].map(k=>max(...g.list.map(s=>s.hi[k])));return descriptor(g.id,lo,hi,()=>build(g.list),{nativeOwnerProp:true});}});}
      if(new Set(tasks.map(t=>t.id)).size!==tasks.length)throw new RangeError('duplicate native render descriptor');return tasks;
    }
    if(ownerMode)units.push(...ownerTasks(ownerRects,id=>nativeOwnerWindow.terrainForOwner(id),nativeOwnerWindow.renderGroups).map(t=>t.make()));
    if (metric) units.push(...metricTerrainUnits(activeSampler));
    water.units(unit);
    for (const g of place.groups) unit(g.id, g.lo, g.hi, () => build(g.list), {house: g.house, part: g.part, over: g.over});
    const hojaDe = (id, d) => unit(id, [d.hinge[0] - d.w, d.y, d.hinge[1] - d.w], [d.hinge[0] + d.w, d.y + d.h, d.hinge[1] + d.w], () => { const o = build(root.FHMundoPuerta.leaf(d)); o.matrixAutoUpdate = true; o.position.set(d.hinge[0], d.y, d.hinge[1]); o.rotation.y = d.yaw; return o; }, {door: d});
    const shells = place.spec?.staticShutterCull === true ? new Map() : null;
    if (shells) for (const u of units) if (u.part === 'shell' && u.house) shells.set(u.house.id, u);
    // Una herramienta que alguien se llevó de su percha ya no se ve colgada ahí.
    const util = (id, gone) => { const u = units.find(v => v.id === id); if (u) { u.gone = gone; if (u.node) u.node.visible = !gone && u.on; } };
    // Cada puerta es su propia pieza: se arma en su bisagra y solo gira.
    place.doors.forEach((d, i) => unit('puerta' + i, [d.hinge[0] - d.w, d.y, d.hinge[1] - d.w], [d.hinge[0] + d.w, d.y + d.h, d.hinge[1] + d.w], () => { const o = build(root.FHMundoPuerta.leaf(d)); o.matrixAutoUpdate = true; o.position.set(d.hinge[0], d.y, d.hinge[1]); o.rotation.y = d.yaw; return o; }, {door: d}));
    place.grass.forEach((g, i) => { const y = place.land.ground(g.x, g.z).y; unit('pasto' + i, [g.x - g.r, y, g.z - g.r], [g.x + g.r, y + 1.4, g.z + g.r], () => meadow(g), {}); }); state.total = units.length;
    const facades = new Map(), exteriorDoors = units.filter(u => u.door?.house && !u.door.room);
    for (const u of units) if (u.house && (u.part === 'shell' || u.part === 'roof')) facades.set(u.house, {...facades.get(u.house), [u.part]: u});
    const ready = u => u.on && u.node?.visible && !(u.reveal?.uniform.value < 1);
    const reveals = new Set();
    // Bayer 4x4 en pantalla. La tinta y la superficie conservan los mismos píxeles.
    const revealCut = `
      vec2 fhCell = mod(floor(gl_FragCoord.xy), 4.0);
      vec2 fhLow = mod(fhCell, 2.0);
      vec2 fhHigh = floor(fhCell * 0.5);
      float fhRank = 4.0 * (2.0 * mod(fhLow.x + fhLow.y, 2.0) + fhLow.y)
                   + 2.0 * mod(fhHigh.x + fhHigh.y, 2.0) + fhHigh.y;
      if (fhReveal * 16.0 < fhRank + 0.5) discard;
    `;
    function revealMaterial(base, uniform) {
      const m = base.clone();
      m.customProgramCacheKey = () => base.customProgramCacheKey() + ':fhReveal4';
      m.onBeforeCompile = (shader, renderer) => {
        base.onBeforeCompile(shader, renderer);
        shader.uniforms.fhReveal = uniform;
        shader.fragmentShader = 'uniform float fhReveal;\n' + shader.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, main => main + revealCut);
      };
      return m;
    }
    function startReveal(u, now) {
      if (u.reveal || stableCone && u.revealed) return;
      const uniform = {value: 0}, clones = new Map(), meshes = [];
      u.node.traverse(o => {
        if (!o.isMesh) return;
        const base = o.material;
        if (!clones.has(base)) clones.set(base, revealMaterial(base, uniform));
        meshes.push([o, base, o.castShadow]);
        o.material = clones.get(base);
        o.castShadow = false;
      });
      u.reveal = {start: now, uniform, clones, meshes};
      reveals.add(u);
      if (stableCone) u.revealed = true;
    }
    function endReveal(u) {
      if (!reveals.delete(u)) return;
      for (const [o, base, cast] of u.reveal.meshes) {
        o.material = base;
        o.castShadow = cast;
      }
      for (const m of u.reveal.clones.values()) m.dispose();
      u.reveal = null;
    }
    function stepReveals(now) {
      for (const u of reveals) {
        if (u.gone || u.over && u.over === state.shaft) u.node.visible = false;
        const t = (now - u.reveal.start) / 180;
        if (!u.node.visible || t >= 1) endReveal(u);
        else u.reveal.uniform.value = max(0, t);
      }
    }
    function free(u) {
      endReveal(u);
      if (stableCone) u.revealed = false;
      u.node?.traverse(o => { if (o.geometry && o.geometry !== blade) o.geometry.dispose(); o.dispose?.(); });
      if (u.node) scene.remove(u.node);
      u.node = null;
    }
    /* Qué se tiene armado: lo que se ve con la luz que hay y lo que se recuerda dentro del alcance de la vista. Lo demás se suelta. */
    let sectors, direction;
    function conePlan(E) {
      const selector = root.FHMundoSectores;
      if (typeof selector?.selectViewPlan !== 'function') return null;
      if (!sectors) {
        sectors = [];
        direction = new THREE.Vector3();
        for (const u of units) {
          if (!u.house && !u.door && !/^(tree|rocks|arbusto|surcos|banco|barrel|puesto)[0-9]+$/.test(u.id)) continue;
          const bounds = [u.lo[0], u.lo[2], u.hi[0], u.hi[2]];
          if (!bounds.every(Number.isFinite) || bounds[0] >= bounds[2] || bounds[1] >= bounds[3]) continue;
          u.sector = String(sectors.length);
          sectors.push({id: u.sector, bounds});
        }
      }
      const {x, y, z} = camera.position, {x: dx, z: dz} = camera.getWorldDirection(direction);
      const halfAngle = Math.atan(Math.tan(camera.fov * Math.PI / 360) / camera.zoom * camera.aspect);
      const far = FAR + hypot(x - E[0], y - E[1], z - E[2]);
      const view = {role: 'player', x, z, dx, dz, halfAngle, far};
      const select = views => selector.selectViewPlan({sectors, views, marginAngle: 0, marginDistance: 0});
      const valid = plan => plan?.valid && Array.isArray(plan.visible) && Array.isArray(plan.preload);
      const plan = select([view]);
      if (!valid(plan)) return null;
      const step = PI / 3, preloadHalf = min(PI / 2, max(halfAngle, step));
      const preload = select([0, -step, step].map(angle => ({
        ...view, halfAngle: preloadHalf,
        dx: dx * cos(angle) - dz * sin(angle),
        dz: dx * sin(angle) + dz * cos(angle)
      })));
      if (!valid(preload)) return null;
      return {visible: new Set(plan.visible), preload: new Set([...preload.visible, ...plan.visible])};
    }
    // Solo compiten las piezas que ya habrían vencido a los 5 s. En empate
    // de distancia gana la más reciente y luego el orden fijo de las unidades.
    const extraLimit = 32, retained = stableCone ? [] : null;
    function retainHidden(u, far) {
      let i = retained.length;
      while (i > 0) {
        const prev = retained[i - 1];
        if (prev.keepDistance < far || prev.keepDistance === far && prev.seenAt >= u.seenAt) break;
        i--;
      }
      if (i === extraLimit) { free(u); return; }
      if (retained.length === extraLimit) free(retained.pop());
      u.keepDistance = far;
      for (let j = retained.length; j > i; j--) retained[j] = retained[j - 1];
      retained[i] = u;
    }
    let turnAt = 0;

    const nativeOwnerRenderStage=()=>ownerStage?{ids:[...ownerStage.ids],generation:ownerStage.generation,ready:ownerStage.ready,remaining:ownerStage.tasks.length-ownerStage.next}:null;
    function cancelNativeOwnerRender(){if(!ownerStage)return false;ownerStage=null;return true;}
    function beginNativeOwnerRender(){
      if(!ownerMode)return null;const p=nativeOwnerWindow.preparedView;if(!p||p.houses.length||p.doors.length)return null;checkOwnerRecords(p.ids,p.ownerRects);if(ownerStage?.generation===p.generation&&sameOwners(ownerStage.ids,p.ids))return nativeOwnerRenderStage();
      const tasks=ownerTasks(p.ownerRects,id=>p.terrainForOwner(id),p.renderGroups),old=new Map(units.map(u=>[u.id,u])); ownerStage={ids:[...p.ids],generation:p.generation,groups:[...p.renderGroups],tasks,next:0,old,units:[],ready:false};return nativeOwnerRenderStage();
    }
    function prepareNativeOwnerRenderSlice({maxWork=16}={}){
      if(!ownerStage)return null;const a=ownerStage,p=nativeOwnerWindow.preparedView;if(!p||a.generation!==p.generation||!sameOwners(a.ids,p.ids)){cancelNativeOwnerRender();return null;}if(!Number.isInteger(maxWork)||maxWork<1||maxWork>64)throw new RangeError('native render budget');for(let n=0;n<maxWork&&a.next<a.tasks.length;n++){const task=a.tasks[a.next++];a.units.push(a.old.get(task.id)||task.make());}a.ready=a.next===a.tasks.length;return nativeOwnerRenderStage();
    }
    function syncNativeOwnerWindow(){
      if(!ownerMode)return false;const q=ownerSnapshot();if(q.generation===ownerGeneration&&sameOwners(q.ids,ownerIds))return false;const a=ownerStage;if(!a?.ready||a.generation!==q.generation||!sameOwners(a.ids,q.ids)||!a.groups.every((g,i)=>g===nativeOwnerWindow.renderGroups[i])||a.groups.length!==nativeOwnerWindow.renderGroups.length)throw new RangeError('native render requires prepared matching generation');
      const rect=ownerBounds(q.rects),org=[(rect[0]+rect[2])/2,(rect[1]+rect[3])/2],half=max(rect[2]-rect[0],rect[3]-rect[1])/2,nextMemo=makeMemo(rect,org,half),nextRoof=ownerRoof(rect,ownerContains,place.space);
      for(const t of q.rects)if(ownerIds.includes(t.id)){const planes=polygonPlanes(t.polygon),ox=origin[0]-memo.half,oz=origin[1]-memo.half,nx=org[0]-half,nz=org[1]-half;for(let z=t.center[1]-64;z<t.center[1]+64;z++)for(let x=t.center[0]-64;x<t.center[0]+64;x++)if(inPlanes(x+.5,z+.5,planes))nextMemo.when[(z-nz)*nextMemo.n+x-nx]=memo.when[(z-oz)*memo.n+x-ox];}
      const nextMap=new THREE.DataTexture(nextMemo.pic,nextMemo.n,nextMemo.n,THREE.RGBAFormat);nextMap.minFilter=nextMap.magFilter=THREE.LinearFilter;nextMap.needsUpdate=true;
      const keep=new Set(a.units);for(const u of units)if(!keep.has(u)&&u.node)free(u);const pic=storm.U.fhRoof.value.image.data;for(let i=0;i<nextRoof.H.length;i++)pic[i*4]=min(255,max(0,Math.round((nextRoof.H[i]-nextRoof.lo)/nextRoof.span*255)));storm.U.fhRoof.value.needsUpdate=true;storm.U.fhRoofAt.value.set(0,1,nextRoof.lo,nextRoof.span);storm.U.fhRoofRect.value.set(...rect);
      memoMap.dispose();memoMap=nextMap;memo=nextMemo;roof=nextRoof;bounds=rect;origin=org;memoHalf=half;ownerIds=q.ids;ownerRects=q.rects;ownerGeneration=q.generation;ownerStage=null;U.fhMemo.value=memoMap;U.fhMemoAt.value.set(memo.half,memo.n*memo.step);U.fhMemoOrigin.value.set(...org);U.fhMemoBounds.value.set(...rect);units.splice(0,units.length,...a.units);sectors=null;turnAt=-Infinity;state.total=units.length;return true;
    }
    function syncMetricWindow() {

      if (!metric || activeSampler === metricPhysics.sampler) return false;
      const sampler = metricPhysics.sampler, rect = Object.freeze(rectFor(sampler)), org = [(rect[0]+rect[2])/2,(rect[1]+rect[3])/2], half = max(rect[2]-rect[0],rect[3]-rect[1])/2;
      const nextMemo = makeMemo(rect,org,half), nextRoof = root.FHMundoCielo.canopyWorld(place.space,{bounds:rect});
      for(let j=0;j<nextMemo.n;j++) for(let i=0;i<nextMemo.n;i++) {
        const x=org[0]+i+.5-half,z=org[1]+j+.5-half;
        if(x>=rect[0]&&x<rect[2]&&z>=rect[1]&&z<rect[3]&&loaded(x,z)) nextMemo.when[j*nextMemo.n+i]=memo.when[memo.at(x,z)];
      }
      nextMemo.look(memoTime,[rect[2],0,rect[3]],sight0,[],()=>false,mindful);
      const nextMap = new THREE.DataTexture(nextMemo.pic,nextMemo.n,nextMemo.n,THREE.RGBAFormat); nextMap.minFilter=nextMap.magFilter=THREE.LinearFilter; nextMap.needsUpdate=true;
      const terrainUnits=metricTerrainUnits(sampler,units.filter(u=>u.terrain)), others=units.filter(u=>!u.terrain);
      const roofPic=storm.U.fhRoof.value.image.data;
      for(let i=0;i<nextRoof.H.length;i++) roofPic[i*4]=min(255,max(0,Math.round((nextRoof.H[i]-nextRoof.lo)/nextRoof.span*255)));
      storm.U.fhRoof.value.needsUpdate=true; storm.U.fhRoofAt.value.set(0,1,nextRoof.lo,nextRoof.span); storm.U.fhRoofRect.value.set(...rect);
      memoMap.dispose(); memoMap=nextMap; memo=nextMemo; roof=nextRoof; bounds=rect; origin=org; memoHalf=half; activeSampler=sampler;
      U.fhMemo.value=memoMap; U.fhMemoAt.value.set(memo.half,memo.n*memo.step); U.fhMemoOrigin.value.set(...org); U.fhMemoBounds.value.set(...rect);
      units.splice(0,units.length,...terrainUnits,...others); sectors=null; turnAt=-Infinity; state.total=units.length;
      return true;
    }
    function load(now, all, lamps = []) {
      const E = eyes.eye, missing = []; memoTime = now / 1000; memo.look(memoTime, E, sight0, lamps, (x, z) => loaded(E[0], E[2]) && loaded(x, z) && eyes.sees(x, z, .9), mindful); memoMap.needsUpdate = true; state.drawn = state.built = 0; const deep = new Set(); { const {n, step, half, room} = memo, [ox, oz] = origin; for (let j = max(0, floor((E[2] - oz - FAR + half) / step)); j < min(n, (E[2] - oz + FAR + half) / step); j++) for (let i = max(0, floor((E[0] - ox - FAR + half) / step)); i < min(n, (E[0] - ox + FAR + half) / step); i++) { const k = room[j * n + i]; if (k < 0 || deep.has(k)) continue; const x = ox + (i + .5) * step - half, z = oz + (j + .5) * step - half, h = place.houses[k], [a, b] = root.FHMundoForma.turned(x - h.center[0], z - h.center[1], -h.yaw); if (abs(a) < h.half[0] * .75 && abs(b) < h.half[1] * .75 && memo.sees(x, z)) deep.add(k); } }
      const plan = fogCone === true && conePlan(E), visible = [], preload = [];
      const keepRadius = stableCone && plan ? min(sight0.keep, FAR) : 0;
      /* Una cueva con sótano son dos mapas encimados que solo se ven por sus hoyos: del otro se dibuja nada más lo que rodea al hoyo que tienes a la vista. */
      const split = place.spec?.cave?.split, below = split && E[1] < split.y, wells = split ? split.wells.filter(w => { const d = hypot(w[0] - E[0], w[2] - E[2]), y = below ? 3.2 : w[1] + .5; if (d < 4 || d < 16 && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const v = [w[0] + a - E[0], y - E[1], w[2] + b - E[2]], l = hypot(...v); return !place.space.ray(E, v.map(q => q / l), l, {want: s => !s.ghost}); })) peeked.set(w, now); return now - (peeked.get(w) ?? -1e9) < 700; }) : [];
      for (const u of units) {
        if (split && ((u.lo[1] + u.hi[1]) / 2 < split.y) !== below && !wells.some(w => hypot(max(u.lo[0] - w[0], 0, w[0] - u.hi[0]), max(u.lo[2] - w[2], 0, w[2] - u.hi[2])) < 5)) { u.on = false; continue; }
        const far = hypot(max(u.lo[0] - E[0], 0, E[0] - u.hi[0]), max(u.lo[2] - E[2], 0, E[2] - u.hi[2])), q = memo.box(u.lo, u.hi), inner = u.part === 'inside' && state.inside !== u.house; let see = q === 2 || far < sight0.out && far < sight0.keep && sight0.black < .5 && u.hi[1] > E[1] + 1.2 && eyes.box(u.lo, u.hi); if (inner) see = see && deep.has(place.houses.indexOf(u.house));
        const controlled = plan && u.sector != null;
        let want = see || q === 1 && !inner && far < sight0.keep;
        if (controlled) {
          if (see && q === 2) see = eyes.box(u.lo, u.hi);
          want = see && plan.preload.has(u.sector);
          see = see && plan.visible.has(u.sector);
        }
        u.on = see;
        if (want) {
          u.seenAt = now;
          const queue = controlled ? (see ? visible : preload) : missing;
          if (!u.node) queue.push([far - (u.land ? 6 : inner ? -4 : 0), u]);
        }
        if (!u.node) continue;
        if (!want && now - u.seenAt > 5000) {
          if (controlled && !see && !u.gone && far < keepRadius && now - u.seenAt <= 15000) {
            u.node.visible = false;
            if (u.reveal) endReveal(u);
            retainHidden(u, far);
          } else free(u);
          continue;
        }
        const wasVisible = u.node.visible;
        u.node.visible = controlled ? see : want || now - u.seenAt < 900 && !inner;
        if (u.over && u.over === state.shaft || u.gone) u.node.visible = false;
        if (u.reveal && (!controlled || !u.node.visible)) endReveal(u);
        if (controlled && !flat && !wasVisible && u.node.visible) startReveal(u, now);
        if (u.node.visible) state.drawn++;
        state.built++;
      }
      if (retained) {
        state.built += retained.length;
        retained.length = 0;
      }
      // Lo que falta se arma de lo más cercano a lo más lejano, unas pocas piezas por vuelta; el suelo, un poco antes.
      const nearest = (a, b) => a[0] - b[0];
      const builds = all ? missing : missing.sort(nearest).slice(0, 4);
      builds.push(...visible.sort(nearest).concat(preload.sort(nearest)).slice(0, 4));
      for (const [, u] of builds) {
        u.node = u.make();
        u.node.userData.unit = u.id;
        if (plan && u.sector != null) {
          u.node.visible = u.on && !u.gone && !(u.over && u.over === state.shaft);
          if (!flat && u.node.visible) startReveal(u, now);
        }
        scene.add(u.node);
        if (u.node.visible) state.drawn++;
        state.built++;
      }
    }
    // ¿Cómo ve el jugador a alguien parado ahí? 'color', 'gris' o null. lit: función que dice si le da un farol (solo se pregunta si hace falta).
    function knows(p, lit = () => false) { const E = eyes.eye, d = hypot(p[0] - E[0], p[2] - E[2]); if (d > FAR || !eyes.sees(p[0], p[2], 1)) return null; const room = !!place.within(p[0], p[2], p[1] + .5), o = {room, body: .5}, q = Ojos.looks(sight0, d, o); return q === 'color' ? q : lit() ? 'color' : q; }
    // ---- cámara que gira alrededor
    const cam = {yaw: PI, pitch: .42, far: 6.2, at: new THREE.Vector3(), aim: new THREE.Vector3(), ready: false}, tmp = new THREE.Vector3();
    const bajo = !!place.spec?.cave?.tipo; // recinto bajo tierra: se ve desde adentro, sin corte de casa de muñecas
    function follow(p, dt, height) { const goal = tmp.set(p[0], p[1] + height * .82, p[2]); if (!cam.ready) { cam.aim.copy(goal); cam.ready = true; } cam.aim.x += (goal.x - cam.aim.x) * min(1, dt * 12); cam.aim.z += (goal.z - cam.aim.z) * min(1, dt * 12); cam.aim.y += (goal.y - cam.aim.y) * min(1, dt * 7); /* Dentro de un pozo se mira desde arriba, por la boca. */ const pit = (place.holes || []).find(h => hypot(p[0] - h.x, p[2] - h.z) < h.r && p[1] < place.land.ground(h.x, h.z).y - .6) || null; state.shaft = pit; cam.dive = (cam.dive || 0) + ((pit ? 1 : 0) - (cam.dive || 0)) * min(1, dt * 4); /* En un recinto la cámara nunca sale de la obra: baja con el techo y se acerca si topa con un muro. */ let alza = cam.pitch; if (bajo) { const A = cam.aim, obra = {want: s => s.obra && !s.ghost}, atras = place.space.ray([A.x, A.y, A.z], [sin(cam.yaw), 0, cos(cam.yaw)], cam.far, obra)?.t ?? cam.far; let alto = 9; /* el techo más bajo de aquí a la cámara: el dintel de una puerta cuenta */ for (const k of [0, .7, 1.4, 2.1, 2.8, 3.5]) if (k < atras - .1) alto = min(alto, place.space.ray([A.x + sin(cam.yaw) * k, A.y, A.z + cos(cam.yaw) * k], [0, 1, 0], 6, obra)?.t ?? 9); const libre = Math.asin(min(1, max(.1, alto - .25) / cam.far)); if (alza > libre) alza = libre + (alza - libre) * .2; cam.alza = cam.alza === undefined ? alza : alza = cam.alza + (alza - cam.alza) * min(1, dt * 6); cam.alza = alza; } const tip = alza + (1.42 - alza) * cam.dive, c = cos(tip), out = [sin(cam.yaw) * c, sin(tip), cos(cam.yaw) * c], mira = d => place.space.ray([cam.aim.x, cam.aim.y, cam.aim.z], d, cam.far + .3, {want: s => !s.ghost && (s.obra && !s.hidden || s.door && bajo) || !s.ghost && !s.hidden && s.hi[1] - s.lo[1] > 1.5 && min(s.hi[0] - s.lo[0], s.hi[2] - s.lo[2]) > .9}), /* En un recinto la cámara tiene grueso: también topa con la jamba que le quedaría a un lado. */ wall = state.inside && !bajo || pit ? null : bajo ? [0, .1, -.1].map(k => { const d = [out[0] + cos(cam.yaw) * k, out[1], out[2] - sin(cam.yaw) * k], l = hypot(...d); return mira(d.map(v => v / l)); }).reduce((a, b) => !a || b && b.t < a.t ? b : a) : mira(out), clear = f => state.inside || !place.within(cam.aim.x + out[0] * f, cam.aim.z + out[2] * f, cam.aim.y + out[1] * f); let room = wall ? max(bajo ? .7 : 2.3, min(cam.far, wall.t - .3)) : pit ? max(cam.far, place.land.ground(pit.x, pit.z).y - p[1] + 3.4) : cam.far; while (room > 2.4 && !clear(room + .3)) room -= .35; cam.now = cam.now ? cam.now + (room - cam.now) * min(1, dt * (room < cam.now ? 14 : 3)) : room; const f = cam.now; camera.position.set(cam.aim.x + sin(cam.yaw) * c * f, cam.aim.y + sin(tip) * f, cam.aim.z + cos(cam.yaw) * c * f); const g = ownerMode&&!ownerContains(camera.position.x,camera.position.z)?-Infinity:place.space.ground(camera.position.x, camera.position.z).y + .35; if (camera.position.y < g) camera.position.y = g; camera.lookAt(cam.aim);
      // Con un muro pegado a la espalda la cámara queda encima: se asoma por el hombro que tenga lugar, para no taparte la sala.
      if (bajo) { const cerca = min(1, max(0, (2 - f) / 1.1)), lado = m => !place.space.ray([cam.aim.x, cam.aim.y, cam.aim.z], [cos(cam.yaw) * m, 0, -sin(cam.yaw) * m], .75, {want: s => s.obra && !s.ghost}), goal = cerca < .05 ? 0 : cerca * .46 * (lado(1) ? 1 : lado(-1) ? -1 : 0); cam.hombro = (cam.hombro || 0) + (goal - (cam.hombro || 0)) * min(1, dt * 5); camera.position.x += cos(cam.yaw) * cam.hombro; camera.position.z -= sin(cam.yaw) * cam.hombro; }
      if (state.shake > 0) { const k = state.shake * .5, t = win.performance?.now?.() ?? 0; camera.position.x += sin(t * .071) * k; camera.position.y += sin(t * .093 + 1) * k; camera.rotation.z += sin(t * .083) * k * .08; } camera.updateMatrixWorld(); }
    const conversation = dialogueCamera(camera, cam, place.space);
    const shadowKit = () => new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, skinning: true});
    function person(b) { const m = b.meshes?.[0]; if (m && !flat) { m.castShadow = true; m.customDepthMaterial = shadowKit(); m.frustumCulled = false; b.meshes[1].frustumCulled = false; } scene.add(b.group); return b; }
    const spot = (() => { const c = doc.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    function blob() { const o = new THREE.Mesh(new THREE.PlaneGeometry(.95, .95), new THREE.MeshBasicMaterial({map: spot, transparent: true, depthWrite: false})); o.rotation.order = 'YXZ'; o.renderOrder = 1; scene.add(o); return o; }
    let slow = 0, since = 0, fx = null;
    // La hora y el clima, puestos en la luz, el aire y el cielo.
    const lit = (o, c) => o.color.setRGB(...c), lead = new THREE.Vector3(9, 16, 6).normalize();
    function weather(v, p, lamps, warm) {
      lit(hemi, v.skyTone); hemi.groundColor.setRGB(...v.groundTone); hemi.intensity = v.skyPower; lit(sun, v.elevation > 0 ? v.sunTone : [.55, .68, 1]); sun.intensity = v.sunPower; lead.set(v.dir[0], max(.3, v.dir[1]), v.dir[2]).normalize();
      const h = v.horizon.map(c => min(1, c)); if (scene.fog) { scene.fog.color.setRGB(...h); const back = (cam.now || cam.far) * .9; const R = sight0.keep + (FAR - sight0.keep) * sight0.dim; scene.fog.near = min(v.reach[0], R * .7) + back; scene.fog.far = min(v.reach[1], R + 1) + back; } { const k = sight0.dim; U.fhVoid.value.set(0, 0, 0); if (state.air) { state.air.none.value.set(...scene.fog.color.toArray()); state.air.thick.value = (1 - k) * min(1, max(0, (30 - sight0.keep) / 16)); } } renderer.setClearColor?.(new THREE.Color(...h)); { const k = (1 - v.night * .75) * (flat ? 1 : .11); inkMat.color.setRGB(.165 * k, .115 * k, .09 * k); }
      gust.value = .7 + v.wind * 1.2; { const e = v.skyPower * .72; A.lum.value.set(...v.skyTone.map((c, i) => min(1.1, c * e + v.sunTone[i] * v.sunPower * .5 + .03))); A.hor.value.set(...h); A.zen.value.set(...v.zenith); A.sunAt.value.set(...v.dir); A.sunTone.value.set(...v.sunTone); A.rough.value = clamp((v.wind - .5) * 1.4 + v.rain * .5, 0, 1); if (scene.fog) A.haze.value.set(scene.fog.near, scene.fog.far); } const a = state.air; if (a) { a.zen.value.set(...v.zenith); a.hor.value.set(...h); a.sunAt.value.set(...v.dir); a.sunTone.value.set(...v.sunTone); a.cover.value = max(v.cloud, min(1, v.fog * .5)); a.stars.value = v.stars; a.moon.value.set(v.moon.lit * (1 - v.cloud * .8), v.moon.age); a.day.value = 1 - v.night; }
      storm.step({sky: v, lamps, warm, houses: place.houses, eye: p, camera, high: renderer.domElement?.height || 800});
    }
    /* La vista sale de donde está la cabeza: al subir una escalera, en cuanto los ojos pasan el piso ya se ve el cuarto de arriba.
       Con los ojos justo a la altura de la losa se toma lo de encima, para no quedarse viendo madera. */
    function head(y, me, height) { const low = me.prone || 0, rest = me.rest ? me.rest.low || 0 : 0; let e = max(.7 - .4 * low, height * (.93 - .36 * me.crouch) * (1 - low) + .2 * height * low) * (1 - rest * .55); const h = state.inside; if (h && h.floors > 1) for (let f = 1; f < h.floors; f++) { const k = y + e - (h.y + f * h.high); if (k > -.24 && k < .1) e += .1 - k; } return e; }
    function frame({now, dt, me, height, playerFixedCamera = false, dialogue = null, air = null, lamps = [], warm = [], dark = 0, passive = 10, int = 10, blurred = false, fog = FAR, beforeDraw = null}) {
      if(ownerMode&&nativeOwnerWindow.snapshot().generation!==ownerGeneration){renderer.setClearColor?.(0x000000);renderer.clear?.();return false;} syncMetricWindow(); if (porVista) muda(me.pos[0], me.pos[2]); mindful = int; if (air) { const l = sight0 = Ojos.light(air, {passive, darkvision: dark, blurred, fog}); U.fhSight.value.set(l.out + (1 - l.dim) * 40, l.in + (1 - l.shut) * 40, l.dark, l.dim); }
      const p = me.pos; state.inside = place.within(p[0], p[2], p[1] + .5); const tall_ = head(p[1], me, height); { const o = me.shift?.() || [0, 0, 0], low = me.prone || 0; eyes.look([p[0] + o[0], p[1], p[2] + o[2]], tall_, !since); }; eyes.settle(since ? dt : 9); since++; if (state.sky) { state.sky.position.copy(camera.position); state.sky.updateMatrixWorld(); } { const o = me.shift?.() || [0, 0, 0]; if (playerFixedCamera && !flat && !dialogue) cam.far = 4; follow([p[0] + o[0], p[1] - me.lift, p[2] + o[2]], dt, height * (1 - .25 * me.crouch - .4 * (me.prone || 0) - .3 * (me.rest?.low || 0))); };
      conversation(dialogue, dt);
      for (const u of units) if (u.door && u.node) u.node.rotation.y = u.door.yaw;
      if (now - turnAt > 140 || since < 3) { turnAt = now; load(now, since < 3, lamps); } wind.value = now / 1000; if (air) weather(air, p, lamps, warm);
      const F = fan.image.data; for (let i = 0; i < RAYS; i++) F[i * 4] = min(255, eyes.shown[i] / FAR * 255); fan.needsUpdate = true; U.fhEye.value.set(...eyes.eye); U.fhCam.value.copy(camera.position); U.fhMe.value.set(p[0], p[1] + height * .55, p[2]);
      // El hueco en el muro solo se abre si algo tapa de veras al personaje, no por tener una pared al lado.
      { const e = camera.position, x = cos(cam.yaw) * .24, z = -sin(cam.yaw) * .24; let hid = 0; for (const [k, o] of [[.92, 0], [.6, 1], [.6, -1], [.25, 0]]) { const v = [p[0] + x * o - e.x, p[1] + height * k - e.y, p[2] + z * o - e.z], l = hypot(...v); if (place.space.ray([e.x, e.y, e.z], v.map(c => c / l), l - .5, {want: s => !s.ghost})) hid++; } state.gap = state.shaft ? 0 : hid > 1 ? 1 : hid ? state.gap || 0 : 0; const g = U.fhGap; g.value += (state.gap - g.value) * min(1, dt * 8); }
      // Casa de muñecas: un corte inclinado hacia la cámara quita techo y muro de enfrente.
      const h = bajo || state.inside?.mirador && p[1] > state.inside.y + state.inside.high - .3 ? null : state.inside; if (h) { const up = 1, tilt = .62, v = [sin(cam.yaw) * tilt, up, cos(cam.yaw) * tilt], l = hypot(...v), n = v.map(a => a / l), c = [p[0] - sin(cam.yaw) * .1, p[1] + height * 1.12, p[2] - cos(cam.yaw) * .1]; U.fhCut.value.set(n[0], n[1], n[2], n[0] * c[0] + n[1] * c[1] + n[2] * c[2]); U.fhBox.value.set(h.center[0], h.center[1], h.y + (floor(max(0, p[1] + tall_ - h.y) / h.high) + 1) * h.high - .16, h.yaw); U.fhSize.value.set(h.half[0] + .8, h.half[1] + .8 + (h.vuelo || 0)); } else U.fhSize.value.set(0, 0);
      if (flat) { const C = U.fhCut.value, B = U.fhBox.value, S = U.fhSize.value, cs = cos(B.w), sn = sin(B.w), k = camera.position, m = U.fhMe.value, tapa = estorbo([k.x, k.y, k.z], [m.x, m.y, m.z], !!state.gap || !!state.inside); renderer.skip = (x, y, z, o) => { if (o.fhNever) return false; if (S.x > 0) { const a = x - B.x, b = z - B.y; if (abs(a * cs - b * sn) < S.x && abs(a * sn + b * cs) < S.y && (y > B.z || C.x * x + C.y * y + C.z * z > C.w)) return true; } if (o.userData.unit?.startsWith?.('suelo') || y < m.y - .35) return false; return tapa(x, y, z); }; }
      if (state.shadows) { sun.target.position.set(p[0], p[1], p[2]); sun.position.set(p[0] + lead.x * 22, p[1] + lead.y * 22, p[2] + lead.z * 22); } else if (lead.lengthSq()) sun.position.copy(lead).multiplyScalar(20);
      if (!flat) water.step(dt, p, (x, z) => eyes.sees(x, z, 1)); state.shake = fx ? fx.step(dt, camera) : 0;
      if (reveals.size) stepReveals(now);
      function draw() {
        const gateDoors = playerFixedCamera && fogCone === true && !flat && !dialogue;
        if (!beforeDraw && !shells && !gateDoors) return renderer.render(scene, camera);
        const visibility = new Map();
        function hide(node) {
          if (!visibility.has(node)) visibility.set(node, node.visible);
          node.visible = false;
        }
        try {
          beforeDraw?.({camera, flat, shadows: state.shadows, hide});
          if (gateDoors) for (const {door, node} of exteriorDoors) {
            const {shell, roof} = facades.get(door.house) || {};
            if (node?.visible && shell && state.inside !== door.house && (!ready(shell) || roof?.on === true && !ready(roof))) hide(node);
          }
          if (shells) for (const node of scene.children) {
            const id = node.userData?.shutterHouse;
            if (id == null || !node.visible) continue;
            const shell = shells.get(id);
            if (!shell?.node?.visible || shell.gone) hide(node);
          }
          renderer.render(scene, camera);
        } finally {
          for (const [node, visible] of visibility) node.visible = visible;
        }
      }
      draw();
      // Si el teléfono no alcanza, primero se quitan sombras y luego nitidez. Nunca al revés del que juega.
      state.fps += ((dt ? 1 / dt : 60) - state.fps) * .04; if (since > 90 && !flat && !given) { slow = state.fps < 34 ? slow + dt : 0; if (slow > 2.5) { slow = 0; if (state.shadows) { state.shadows = sun.castShadow = false; for (const k in mats) mats[k].needsUpdate = true; } else if (state.ratio > .6) { state.ratio -= .2; size(); /* cambiar de tamaño borra el lienzo: sin esto se ve un cuadro negro */ draw(); } } }
    }
    function size(w = canvas.clientWidth || win.innerWidth, h = canvas.clientHeight || win.innerHeight) { camera.aspect = w / max(1, h); camera.fov = camera.aspect < .8 ? 58 : 46; camera.updateProjectionMatrix(); pix.value.set(camera.aspect, 1.15 / max(240, h), .0065); renderer.setPixelRatio?.(min(win.devicePixelRatio || 1, phone ? 1.6 : 2) * state.ratio); renderer.setSize(w, h, false); water.size(h * (renderer.getPixelRatio?.() || 1) / (2 * Math.tan(camera.fov * PI / 360))); }
    const screen = p => { tmp.set(...p).project(camera); return tmp.z < 1 ? [(tmp.x * .5 + .5), (.5 - tmp.y * .5)] : null; };
    // ¿Está en un piso que ahora no se dibuja, porque el jugador anda abajo?
    const above = p => { const S = U.fhSize.value, B = U.fhBox.value; if (!(S.x > 0) || p[1] < B.z - .5) return false; const a = p[0] - B.x, b = p[2] - B.y, c = cos(B.w), s = sin(B.w); return abs(a * c - b * s) < S.x && abs(a * s + b * c) < S.y; };
    /* Lo que entra y sale mientras se juega (place.levanta / place.tumba). Un cuarto nuevo se apunta en el mapa de lo visto para que su interior solo se vea desde adentro. */
    function suma(rec) { const de = units.length; for (const g of rec.grupos) unit(g.id, g.lo, g.hi, () => g.malla ? cuece(g.malla) : build(g.list), {house: g.house || undefined, part: g.part, over: g.over}); rec.puertas.forEach((d, i) => hojaDe(rec.id + 'puerta' + i, d)); rec.unidades = units.slice(de); parcha(rec); for (const u of rec.unidades) if (u.door?.house && !u.door.room) exteriorDoors.push(u); if (rec.casa) { pintaCasa(rec.casa, rec.hueco); for (const u of rec.unidades) if (u.part === 'shell' || u.part === 'roof') facades.set(rec.casa, {...facades.get(rec.casa), [u.part]: u}); } state.total = units.length; }
    function quita(rec) { const fuera = new Set(rec.unidades || []); for (const u of fuera) if (u.node) free(u); for (let i = units.length - 1; i >= 0; i--) if (fuera.has(units[i])) units.splice(i, 1); if (rec.casa) { pintaCasa(rec.casa, -1); facades.delete(rec.casa); for (let i = exteriorDoors.length - 1; i >= 0; i--) if (fuera.has(exteriorDoors[i])) exteriorDoors.splice(i, 1); } parcha(rec); state.total = units.length; }
    return {suma, quita, above, model, unmodel, exhibit, icon, showcase, mirror, util, knows, get memo() { return memo; }, get sight() { return sight0; }, ripple, water, effects(f) { fx = f; return f; }, scene, camera, renderer, cam, eyes, state, frame, size, person, blob, screen, units, metricTerrainUnits, syncMetricWindow, beginNativeOwnerRender, prepareNativeOwnerRenderSlice, syncNativeOwnerWindow, cancelNativeOwnerRender, nativeOwnerRenderStage, load, flat, get roof() { return roof; }, storm, dispose() { cancelNativeOwnerRender(); storm.dispose(); water.dispose(); for (const u of units) free(u); memoMap.dispose(); renderer.dispose?.(); }};
  }
  return {create, estorbo, amasa, dialogueCamera, sight, PAINT, METRES, RAYS, FAR};
});
