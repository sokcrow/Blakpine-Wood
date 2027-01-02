/* Lumen · la carta en pantalla: el continente con zoom. Se consulta, no vive en la pantalla, y pide traer un mapa. */
(function (root) {
  'use strict';
  const D = root.FHMundoCartaDatos, {max, min, hypot, sqrt, PI, sin, cos} = Math;
  const R = D.HEX_M / sqrt(3), ESQUINAS = Array.from({length: 6}, (_, i) => [cos(PI / 6 + i * PI / 3), sin(PI / 6 + i * PI / 3)]);
  const COLOR = {artico: '#cfdde2', costa: '#d9c58c', desierto: '#d8a95a', bosque: '#3f6b3a', pradera: '#8fae57', colinas: '#9a9150', montana: '#8b8078', pantano: '#5d7360', agua: '#3d6d8c'};
  const LUGAR = {caserio: '⌂', abandonado: '⌂', ruina: '∏', estanque: '≈', cueva: '◗'};
  const URBE = {villa: 1, pueblo: 2, puerto: 2, ciudad: 3, ciudad_chica: 3, ciudad_grande: 4, metropolis: 5, fortaleza: 2};
  const TIPO = {villa: 'Villa', pueblo: 'Pueblo', puerto: 'Puerto', ciudad: 'Ciudad', ciudad_chica: 'Ciudad', ciudad_grande: 'Gran ciudad', metropolis: 'Metrópolis', fortaleza: 'Fortaleza', caserio: 'Caserío', abandonado: 'Caserío abandonado', ruina: 'Ruinas', estanque: 'Estanque', cueva: 'Cueva'};
  const FONDO = '#17130f', ORO = '#d9b45a';

  const CSS = `.carta{position:absolute;inset:0;background:${FONDO};color:#f3e7cf;font:500 15px/1.35 "Alegreya Sans",system-ui,sans-serif;overflow:hidden;touch-action:none;user-select:none;z-index:40}
.carta canvas{position:absolute;inset:0;width:100%;height:100%}
.carta header{position:absolute;left:max(10px,env(safe-area-inset-left));top:6px;display:flex;gap:12px;align-items:baseline;padding:4px 14px 6px;background:#0b0907e0;border-bottom:1px solid #8a6a41;border-radius:3px;pointer-events:none}
.carta header b{font:600 26px/1 "Grenze Gotisch",Georgia,serif;color:#f4d493}
.carta header span{font-size:13px;color:#bfae8c}
.carta button{font:800 16px/1.15 "Alegreya Sans",system-ui,sans-serif;color:#f3e7cf;background:#1a120bf2;border:1px solid #8a6a41;border-radius:3px;box-shadow:inset 0 0 0 3px #1a120b,inset 0 0 0 4px #8a6a4166;min-width:44px;min-height:44px;padding:4px 12px;cursor:pointer;touch-action:manipulation}
.carta button:active{background:#3a2a17}.carta button:focus-visible{outline:3px solid #f4d493;outline-offset:2px}
.carta button.si{color:#180f06;background:#d9ad61;border-color:#f4d493;box-shadow:inset 0 0 0 3px #d9ad61,inset 0 0 0 4px #180f0666}
.carta .zoom{position:absolute;right:max(10px,env(safe-area-inset-right));bottom:10px;display:flex;flex-direction:column;gap:6px}
.carta .zoom button{width:48px;min-height:48px;padding:0;font-size:24px;color:#f4d493}
.carta .cerrar{position:absolute;right:max(10px,env(safe-area-inset-right));top:8px}
.carta .ficha{position:absolute;left:max(10px,env(safe-area-inset-left));bottom:10px;width:min(300px,46vw);max-height:calc(100% - 64px);box-sizing:border-box;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;background:#0b0907f2;border:1px solid #8a6a41;border-top:2px solid #d9ad61;border-radius:4px;padding:10px;scrollbar-width:thin;scrollbar-color:#8a6a41 transparent}
.carta .ficha h3{margin:0 0 4px;font:600 28px/1.05 "Grenze Gotisch",Georgia,serif;color:#f4d493}
.carta .ficha p{margin:3px 0}
.carta .ficha small{color:#bfae8c}
.carta .ficha button{display:block;width:100%;margin:8px 0 0}
.carta .ficha.lista{display:grid;grid-template-columns:1fr 1fr;gap:6px;align-content:start}.carta .ficha.lista button{margin:0;padding:4px 6px}`;
  function estilos(doc) { if (doc.getElementById('carta-css')) return; const s = doc.createElement('style'); s.id = 'carta-css'; s.textContent = CSS; doc.head.append(s); }

  /* Pinta lo que se sabe. s: pixeles por metro; (cx, cz): metro al centro. */
  function pinta(g, w, h, {carta, mem, lugares, mapas, costa, geo, yo, rumbo = 0, cx, cz, s, elegido, inicio = false}) {
    g.fillStyle = FONDO; g.fillRect(0, 0, w, h);
    const X = x => (x - cx) * s + w / 2, Z = z => (z - cz) * s + h / 2, r = R * s, ancho = D.HEX_M * s, fino = ancho < 7;
    const forma = (x, z, k) => { g.beginPath(); ESQUINAS.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * k, z + b * k)); g.closePath(); };
    const geologicos = mapas.filter(p => p.tipo === 'mapa_geologico'), iconos = [], celdas = new Map();
    for (const [q, rr] of mem.todos()) celdas.set(q + ',' + rr, [q, rr]);
    const lam = i => g.drawImage(i, X(-D.ORIGEN[0] * D.ESCALA), Z(-D.ORIGEN[1] * D.ESCALA), 1536 * D.ESCALA * s, 1024 * D.ESCALA * s);
    if (costa) lam(costa); // el continental: dónde hay tierra y dónde mar
    for (const {tipo, zona} of mapas) if (tipo === 'mapa' && zona) for (let a = -zona.radio; a <= zona.radio; a++) for (let b = Math.max(-zona.radio, -a - zona.radio); b <= Math.min(zona.radio, zona.radio - a); b++) celdas.set((zona.q + a) + ',' + (zona.r + b), [zona.q + a, zona.r + b]);
    // De cerca, el mapa geológico se pinta HEX por HEX; de lejos, con la lámina de todo el mundo.
    if (geologicos.length && !fino) { const j0 = Math.floor((cz - h / 2 / s) / D.ROW_M) - 1, j1 = Math.ceil((cz + h / 2 / s) / D.ROW_M) + 1; for (let j = j0; j <= j1; j++) for (let i = Math.floor((cx - w / 2 / s) / D.HEX_M - j / 2) - 1, n = Math.ceil((cx + w / 2 / s) / D.HEX_M - j / 2) + 1; i <= n; i++) if (D.cubre(mapas, 'mapa_geologico', i, j)) celdas.set(i + ',' + j, [i, j]); }
    if (geo && fino) {
      g.save(); if (geologicos.every(p => p.zona)) { g.beginPath(); for (const p of geologicos) { const [mx, mz] = D.centro(p.zona.q, p.zona.r), x = X(mx), z = Z(mz); g.moveTo(x + (p.zona.radio + .5) * ancho, z); g.arc(x, z, (p.zona.radio + .5) * ancho, 0, PI * 2); } g.clip(); }
      lam(geo); g.restore();
    }
    for (const [q, rr] of celdas.values()) {
      const [mx, mz] = D.centro(q, rr), x = X(mx), z = Z(mz); if (x < -r || z < -r || x > w + r || z > h + r) continue;
      const f = carta.info(q, rr), v = D.ve(mem, mapas, q, rr); if (!f || !v.suelo) continue;
      g.globalAlpha = v.alfa; g.fillStyle = COLOR[f.bioma];
      if (fino) { g.fillRect(x - max(ancho, 2) / 2, z - max(ancho, 2) / 2, max(ancho, 2), max(ancho, 2)); g.globalAlpha = 1; continue; }
      forma(x, z, r + .5); g.fill();
      if (v.todo && f.huella && !f.asentamiento) { g.strokeStyle = '#c9a85c'; g.lineWidth = max(1, r / 14); g.beginPath(); for (let i = -1; i <= 1; i++) { g.moveTo(x - r * .42, z + i * r * .26); g.lineTo(x + r * .42, z + i * r * .26 - r * .18); } g.stroke(); }
      else if (ancho > 20) adorno(g, f.bioma, x, z, r);
      g.globalAlpha = 1; forma(x, z, r); g.strokeStyle = '#0004'; g.lineWidth = 1; g.stroke();
    }
    // Asentamientos: los de HEX pisados y los que delata un mapa de locaciones.
    for (const [k, sitio] of carta.sitios) { const [q, rr] = k.split(',').map(Number); if (!D.ve(mem, mapas, q, rr).sitio(sitio)) continue; const [mx, mz] = D.centro(q, rr), x = X(mx), z = Z(mz); if (x > -r && z > -r && x < w + r && z < h + r) iconos.push({x, z, sitio}); }
    // Ríos y caminos: solo los tramos dentro de lo explorado.
    for (const [lista, color, grueso] of [[carta.vectores.rivers, '#6fb4d6', 1.7], [carta.vectores.roads, '#5b3f22', 1.1]]) {
      g.strokeStyle = color; g.lineWidth = max(1, min(7, ancho / 16)) * grueso; g.lineCap = g.lineJoin = 'round'; g.beginPath();
      for (const v of lista || []) { let antes = null; for (const [ax, ay] of v.pts) { const m = D.metro(ax, ay), p = mem.estado(...D.hex(...m)) ? [X(m[0]), Z(m[1])] : null; if (p && antes) { g.moveTo(...antes); g.lineTo(...p); } antes = p; } }
      g.stroke();
    }
    // Un dibujo por cada HEX que ocupan y el nombre una vez.
    const puestos = new Set();
    for (const {x, z, sitio} of iconos) casas(g, x, z, max(inicio ? 11 : 4, min(r * .7, 22)), URBE[sitio.tipo] || 1);
    g.font = '13px "Alegreya Sans",sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
    const rotulo = (t, x, z) => { g.lineWidth = 3; g.strokeStyle = '#000b'; g.strokeText(t, x, z); g.fillStyle = '#fff4d6'; g.fillText(t, x, z); };
    for (const {x, z, sitio} of iconos) if (!puestos.has(sitio.id) && (inicio || ancho > 14 || URBE[sitio.tipo] >= 4)) { puestos.add(sitio.id); rotulo(sitio.nombre, x, z + max(14, r * .75)); }
    if (ancho > 16) for (const p of lugares) { if (mem.estado(p.q, p.r) !== 2) continue; const [mx, mz] = D.centro(p.q, p.r), x = X(mx), z = Z(mz), k = max(6, min(r * .34, 13)); g.beginPath(); g.arc(x, z, k, 0, PI * 2); g.fillStyle = '#241d15'; g.fill(); g.strokeStyle = ORO; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#fff4d6'; g.font = `${k * 1.4}px "Alegreya Sans",sans-serif`; g.textBaseline = 'middle'; g.fillText(LUGAR[p.kind] || '•', x, z + 1); g.textBaseline = 'alphabetic'; }
    if (elegido && ancho >= 7) { const [mx, mz] = D.centro(...elegido); forma(X(mx), Z(mz), r); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); }
    // Tú.
    if (inicio) return;
    g.save(); g.translate(X(yo[0]), Z(yo[1])); g.rotate(rumbo); g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 8); g.lineTo(0, 4); g.lineTo(-8, 8); g.closePath(); g.fillStyle = '#c8322b'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.restore();
  }
  function adorno(g, b, x, z, r) {
    g.strokeStyle = g.fillStyle = '#0000003a'; g.lineWidth = max(1, r / 16); g.beginPath();
    const u = r / 10;
    if (b === 'bosque') for (const [a, c] of [[-3, 2], [3, 1], [0, -3]]) { g.moveTo(x + a * u, z + (c - 2.5) * u); g.lineTo(x + (a + 2) * u, z + (c + 1.5) * u); g.lineTo(x + (a - 2) * u, z + (c + 1.5) * u); g.closePath(); }
    else if (b === 'montana') { g.moveTo(x - 6 * u, z + 3 * u); g.lineTo(x - u, z - 5 * u); g.lineTo(x + 2 * u, z); g.lineTo(x + 3.5 * u, z - 2 * u); g.lineTo(x + 6.5 * u, z + 3 * u); g.stroke(); return; }
    else if (b === 'colinas') { g.arc(x - 2.5 * u, z + 2 * u, 3 * u, PI, 0); g.moveTo(x + u, z); g.arc(x + 3.5 * u, z, 2.5 * u, PI, 0); g.stroke(); return; }
    else if (b === 'pantano' || b === 'agua') { for (const c of [-2, 2]) { g.moveTo(x - 4 * u, z + c * u); g.quadraticCurveTo(x - 2 * u, z + (c - 1.5) * u, x, z + c * u); g.quadraticCurveTo(x + 2 * u, z + (c + 1.5) * u, x + 4 * u, z + c * u); } g.stroke(); return; }
    else if (b === 'desierto') { g.moveTo(x - 5 * u, z + u); g.quadraticCurveTo(x - u, z - 3 * u, x + 3 * u, z + u); g.stroke(); return; }
    else return;
    g.fill();
  }
  function casas(g, x, z, k, n) {
    const uno = (a, b, t) => { g.beginPath(); g.moveTo(a - t / 2, b + t / 2); g.lineTo(a - t / 2, b - t / 8); g.lineTo(a, b - t / 2 - t / 8); g.lineTo(a + t / 2, b - t / 8); g.lineTo(a + t / 2, b + t / 2); g.closePath(); g.fillStyle = '#f2e3b8'; g.fill(); g.strokeStyle = '#3a2a16'; g.lineWidth = 1.5; g.stroke(); };
    if (n < 3) uno(x, z, k); else { uno(x - k * .36, z + k * .1, k * .66); uno(x + k * .38, z + k * .14, k * .6); uno(x, z - k * .16, k * .82); }
  }

  const el = (doc, tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function lienzo(canvas) { const dpr = root.devicePixelRatio || 1, w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); } const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return [g, w, h]; }

  // Láminas de todo el mundo, a una celda de cada dos: la geológica (biomas) y la continental (tierra y mar).
  function lamina(doc, carta, color) {
    const c = el(doc, 'canvas'); c.width = 768; c.height = 512; const g = c.getContext('2d');
    for (let y = 0; y < 512; y++) for (let x = 0; x < 768; x++) { const b = carta.suelo(x * 2, y * 2)?.bioma, t = b && color(b); if (t) { g.fillStyle = t; g.fillRect(x, y, 1, 1); } }
    return c;
  }
  let geologia = null, continente = null;

  /* La carta. estado(): {yo: [x, z], rumbo, lugares, mapas}. Sin ningún mapa en el inventario devuelve null. */
  function abre(doc, host, {carta, mem, estado, cerrar, inicio = null}) {
    const {yo, lugares = [], mapas = []} = estado();
    if (!mapas.length) return null;
    estilos(doc);
    const caja = el(doc, 'div', 'carta'), c = el(doc, 'canvas'), cab = el(doc, 'header'), ficha = el(doc, 'div', 'ficha'), zoom = el(doc, 'div', 'zoom'), x = el(doc, 'button', 'cerrar', 'Cerrar');
    cab.append(el(doc, 'b', '', inicio ? '¿Dónde empieza tu aventura?' : 'Eirden'), el(doc, 'span', 'escala')); caja.append(c, cab, x, zoom, ficha); host.append(caja);
    // Al empezar solo se escoge: se ve el terreno de todo Eirden y sus ciudades principales.
    if (inicio) { x.hidden = true; carta = {...carta, vectores: {}, sitios: new Map([...carta.sitios].filter(([, v]) => inicio.ciudades.some(k => k.id === v.id)))}; } else mem.pisa(...D.hex(...yo));
    const geo = mapas.some(p => p.tipo === 'mapa_geologico') ? geologia ||= lamina(doc, carta, b => b !== 'agua' && COLOR[b]) : null;
    const costa = mapas.some(p => p.tipo === 'mapa_continental') ? continente ||= lamina(doc, carta, b => b === 'agua' ? '#27414f' : '#8a7c5a') : null;
    let cx = yo[0], cz = yo[1], ancho = 46, elegido = inicio ? null : D.hex(...yo), pendiente = 0, ciudad = null;
    const s = () => ancho / D.HEX_M;
    const pide = () => { pendiente ||= root.requestAnimationFrame(dibuja); };
    function dibuja() {
      pendiente = 0; const q = estado(), [g, w, h] = lienzo(c);
      pinta(g, w, h, {carta, mem, lugares, mapas, costa, geo, yo: q.yo, rumbo: q.rumbo, cx, cz, s: s(), elegido, inicio: !!inicio});
      cab.lastChild.textContent = `100 px = ${D.metros(100 / s())}`;
    }
    function detalle() {
      if (inicio) return escoge();
      ficha.textContent = ''; ficha.hidden = !elegido; if (!elegido) return;
      const [q, r] = elegido, v = D.ve(mem, mapas, q, r), f = carta.info(q, r), lejos = D.distancia(estado().yo, q, r);
      const aqui = String(D.hex(...estado().yo)) === String(elegido), p = (t, cls) => ficha.append(el(doc, cls || 'p', '', t)), a = f && v.sitio(f.asentamiento) ? f.asentamiento : null;
      if (!f || !v.suelo && !a) { p('Sin explorar', 'h3'); p(`A ${D.metros(lejos)} en línea recta.`); return; }
      p(a ? a.nombre : f.nombre, 'h3');
      p(aqui ? 'Estás aquí' : `A ${D.metros(lejos)} en línea recta`);
      if (v.suelo) { p(a ? `${f.nombre} · ${f.clima}` : f.clima); if (f.agua.length) p(`Agua: ${f.agua.join(', ')}`); }
      if (v.todo && f.camino) p('Pasa un camino');
      if (a) { p(`${TIPO[a.tipo] || 'Poblado'}${a.reino ? ' · ' + a.reino : ''}`); if (a.especies.length) p(`Viven: ${a.especies.join(', ')}`); }
      else if (v.todo && f.huella) p(`Tala y campos de ${f.huella}`);
      if (v.todo) for (const l of lugares.filter(l => l.q === q && l.r === r)) p(`◆ ${l.name} (${(TIPO[l.kind] || l.kind).toLowerCase()}) · ${D.metros(lejos)}`);
      else if (v.e === 1) p('Visto de lejos: no sabes qué hay dentro.', 'small');
    }
    const boton = (t, f) => { const b = el(doc, 'button', '', t); b.type = 'button'; b.onclick = f; return b; };
    function escoge() {
      ficha.textContent = ''; ficha.hidden = false; ficha.classList.toggle('lista', !ciudad);
      if (!ciudad) { for (const k of inicio.ciudades) ficha.append(boton(k.nombre, () => mira(k))); return; }
      ficha.append(el(doc, 'h3', '', ciudad.nombre), el(doc, 'p', '', `${TIPO[ciudad.tipo] || 'Ciudad'}${ciudad.reino ? ' · ' + ciudad.reino : ''}`));
      if (ciudad.especies.length) ficha.append(el(doc, 'p', '', `Viven: ${ciudad.especies.join(', ')}`));
      const va = boton('Empezar aquí', async () => { va.disabled = true; va.textContent = 'Preparando…'; try { await inicio.elige(ciudad.id); } catch (e) { va.disabled = false; va.textContent = 'No se pudo. Otra vez'; console.warn('[Lumen carta]', e); } });
      va.className = 'si'; ficha.append(va, boton('Ver otra ciudad', () => { ciudad = null; elegido = null; todas(); }));
    }
    function mira(k) { ciudad = k; ancho = max(ancho, 9); elegido = D.hex(...k.pos); const [, w] = lienzo(c); [cx, cz] = k.pos; cx -= (w > 520 ? 90 : 60) / s(); escoge(); pide(); }
    function todas() {
      const xs = inicio.ciudades.map(k => k.pos[0]), zs = inicio.ciudades.map(k => k.pos[1]), [, w, h] = lienzo(c), lista = min(300, w * .46) + 80, botones = 110, libre = w - lista - botones;
      ancho = max(.3, min(libre / (max(...xs) - min(...xs) || 1), (h - 120) / (max(...zs) - min(...zs) || 1)) * D.HEX_M);
      cx = (max(...xs) + min(...xs)) / 2 - (lista - botones) / 2 / s(); cz = (max(...zs) + min(...zs)) / 2; escoge(); pide();
    }
    function acerca(k, px, py) {
      const [, w, h] = lienzo(c), nuevo = min(120, max(inicio ? .3 : .7, ancho * k)), mx = cx + (px - w / 2) / s(), mz = cz + (py - h / 2) / s(); ancho = nuevo; cx = mx - (px - w / 2) / s(); cz = mz - (py - h / 2) / s(); pide();
    }
    for (const [t, f] of [['+', () => acerca(2, c.clientWidth / 2, c.clientHeight / 2)], ['−', () => acerca(.5, c.clientWidth / 2, c.clientHeight / 2)], ['◎', () => { if (inicio) { ciudad = null; elegido = null; return todas(); } [cx, cz] = estado().yo; ancho = 46; elegido = D.hex(cx, cz); detalle(); pide(); }], ...(D.amplio(mapas) && !inicio ? [['Continente', () => { const [, w, h] = lienzo(c); cx = 768 * D.ESCALA - 80 * D.ESCALA; cz = 512 * D.ESCALA - 72 * D.ESCALA; ancho = min(w / 1536, h / 1024) * D.HEX_M / D.ESCALA; elegido = null; detalle(); pide(); }]] : [])]) { const b = el(doc, 'button', '', t); b.type = 'button'; b.onclick = f; zoom.append(b); }
    const dedos = new Map(); let movido = 0;
    const local = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    c.onpointerdown = e => { c.setPointerCapture(e.pointerId); dedos.set(e.pointerId, local(e)); if (dedos.size === 1) movido = 0; };
    c.onpointermove = e => {
      const a = dedos.get(e.pointerId); if (!a) return; const b = local(e), otro = [...dedos].find(([id]) => id !== e.pointerId)?.[1];
      movido += hypot(b[0] - a[0], b[1] - a[1]); dedos.set(e.pointerId, b);
      if (otro) { const d0 = hypot(a[0] - otro[0], a[1] - otro[1]), d1 = hypot(b[0] - otro[0], b[1] - otro[1]); movido += 20; if (d0 > 8) acerca(d1 / d0, (b[0] + otro[0]) / 2, (b[1] + otro[1]) / 2); return; }
      cx -= (b[0] - a[0]) / s(); cz -= (b[1] - a[1]) / s(); pide();
    };
    c.onpointerup = c.onpointercancel = e => {
      if (!dedos.delete(e.pointerId) || dedos.size || movido > 8 || e.type !== 'pointerup') return;
      const [px, py] = local(e);
      if (inicio) { const lejos = k => hypot((k.pos[0] - cx) * s() + c.clientWidth / 2 - px, (k.pos[1] - cz) * s() + c.clientHeight / 2 - py), k = [...inicio.ciudades].sort((a, b) => lejos(a) - lejos(b))[0]; if (lejos(k) < 30) mira(k); return; }
      elegido = D.hex(cx + (px - c.clientWidth / 2) / s(), cz + (py - c.clientHeight / 2) / s()); detalle(); pide();
    };
    c.onwheel = e => { e.preventDefault(); acerca(e.deltaY < 0 ? 1.25 : .8, ...local(e)); };
    const quita = () => { root.cancelAnimationFrame(pendiente); caja.remove(); };
    x.type = 'button'; x.onclick = () => { quita(); cerrar?.(); };
    if (inicio) todas(); else detalle(); dibuja();
    return {quita, dibuja, acerca};
  }

  /* Trae los datos de Eirden. base: la carpeta data/. */
  async function carga(base, fetch_ = root.fetch.bind(root)) {
    const pide = async f => { const r = await fetch_(new URL(f, base)); if (!r.ok) throw new Error('No se pudo cargar ' + f); return r; };
    const E = 'worlds/eirden/';
    const [mundo, pueblos, vectores, geo, terreno, clim, gentes] = await Promise.all([
      pide(E + 'world_map.json').then(r => r.json()), pide(E + 'settlement_cells.json').then(r => r.json()), pide(E + 'local_geo_v1_vectors.json').then(r => r.json()),
      pide(E + 'local_geo_v1_manifest.json').then(r => r.json()), pide(E + 'terrain.bin').then(r => r.arrayBuffer()), pide(E + 'local_geo_v1_climate.bin').then(r => r.arrayBuffer()), pide(E + 'especies.json').then(r => r.json())]);
    const losas = await Promise.all(geo.tiles.map(async t => new DataView(await new Response(new Blob([clim.slice(t.offset, t.offset + t.length)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())));
    const porLosa = new Map(geo.tiles.map((t, i) => [t.ty * 12 + t.tx, losas[i]]));
    const climas = (x, y) => { const v = porLosa.get((y >> 7) * 12 + (x >> 7)), i = ((y % 128) * 128 + x % 128) * 3; return v ? [v.getInt8(i), v.getUint16(i + 1, true)] : null; };
    return D.crea({terreno: new Uint8Array(terreno), climas, nodos: mundo.nodes, pueblos: pueblos.sites, facciones: mundo.factions, vectores, especies: gentes.lugares});
  }

  root.FHMundoCarta = Object.freeze({abre, carga, pinta, COLOR});
})(typeof globalThis !== 'undefined' ? globalThis : this);
