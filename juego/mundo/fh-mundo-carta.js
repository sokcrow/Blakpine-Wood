/* Lumen · la carta en pantalla: el continente con zoom y el minimapa. Solo dibuja lo explorado. */
(function (root) {
  'use strict';
  const D = root.FHMundoCartaDatos, {max, min, hypot, sqrt, PI, sin, cos} = Math;
  const R = D.HEX_M / sqrt(3), ESQUINAS = Array.from({length: 6}, (_, i) => [cos(PI / 6 + i * PI / 3), sin(PI / 6 + i * PI / 3)]);
  const COLOR = {artico: '#cfdde2', costa: '#d9c58c', desierto: '#d8a95a', bosque: '#3f6b3a', pradera: '#8fae57', colinas: '#9a9150', montana: '#8b8078', pantano: '#5d7360', agua: '#3d6d8c'};
  const LUGAR = {caserio: '⌂', abandonado: '⌂', ruina: '∏', estanque: '≈', cueva: '◗'};
  const URBE = {villa: 1, pueblo: 2, puerto: 2, ciudad: 3, ciudad_chica: 3, ciudad_grande: 4, metropolis: 5, fortaleza: 2};
  const TIPO = {villa: 'Villa', pueblo: 'Pueblo', puerto: 'Puerto', ciudad: 'Ciudad', ciudad_chica: 'Ciudad', ciudad_grande: 'Gran ciudad', metropolis: 'Metrópolis', fortaleza: 'Fortaleza', caserio: 'Caserío', abandonado: 'Caserío abandonado', ruina: 'Ruinas', estanque: 'Estanque', cueva: 'Cueva'};
  const FONDO = '#17130f', ORO = '#d9b45a';

  const CSS = `.carta{position:absolute;inset:0;background:${FONDO};color:#eadfc4;font:13px/1.35 Georgia,serif;overflow:hidden;touch-action:none;user-select:none;z-index:40}
.carta canvas{position:absolute;inset:0;width:100%;height:100%}
.carta header{position:absolute;left:10px;top:8px;display:flex;gap:10px;align-items:center;text-shadow:0 1px 3px #000}
.carta header b{font-size:16px;color:${ORO}}
.carta button{font:inherit;color:#eadfc4;background:#241d15ee;border:1px solid #6d5a34;border-radius:8px;min-width:42px;min-height:42px;padding:0 10px}
.carta .zoom{position:absolute;right:10px;bottom:10px;display:flex;flex-direction:column;gap:6px}
.carta .cerrar{position:absolute;right:10px;top:8px}
.carta .ficha{position:absolute;left:10px;bottom:10px;width:min(270px,46vw);max-height:calc(100% - 62px);overflow:auto;background:#241d15f2;border:1px solid #6d5a34;border-radius:10px;padding:8px 10px}
.carta .ficha h3{margin:0 0 4px;font-size:15px;color:${ORO}}
.carta .ficha p{margin:2px 0}
.carta .ficha small{color:#b8a985}
.minicarta{position:relative;width:118px;height:118px;border-radius:50%;overflow:hidden;border:2px solid #b8944a;background:${FONDO};box-shadow:0 2px 8px #0008;padding:0;cursor:pointer}
.minicarta canvas{width:100%;height:100%;display:block}
.minipie{font:11px/1.25 Georgia,serif;color:#eadfc4;text-align:center;text-shadow:0 1px 3px #000,0 0 3px #000;margin-top:3px;width:140px;margin-left:-11px}`;
  function estilos(doc) { if (doc.getElementById('carta-css')) return; const s = doc.createElement('style'); s.id = 'carta-css'; s.textContent = CSS; doc.head.append(s); }

  /* Pinta lo explorado. s: pixeles por metro; (cx, cz): metro al centro. */
  function pinta(g, w, h, {carta, mem, lugares, yo, rumbo = 0, cx, cz, s, elegido, mini, silueta}) {
    g.fillStyle = FONDO; g.fillRect(0, 0, w, h);
    const X = x => (x - cx) * s + w / 2, Z = z => (z - cz) * s + h / 2, r = R * s, ancho = D.HEX_M * s, fino = ancho < 7;
    const forma = (x, z, k) => { g.beginPath(); ESQUINAS.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * k, z + b * k)); g.closePath(); };
    const iconos = [];
    // Opcional: la forma del continente, sin nada de lo que hay en él.
    if (silueta) g.drawImage(silueta, X(-D.ORIGEN[0] * D.ESCALA), Z(-D.ORIGEN[1] * D.ESCALA), 1536 * D.ESCALA * s, 1024 * D.ESCALA * s);
    for (const [q, rr, e] of mem.todos()) {
      const [mx, mz] = D.centro(q, rr), x = X(mx), z = Z(mz); if (x < -r || z < -r || x > w + r || z > h + r) continue;
      const f = carta.info(q, rr); if (!f) continue;
      g.globalAlpha = e === 2 ? 1 : .55; g.fillStyle = COLOR[f.bioma];
      if (fino) { g.fillRect(x - max(ancho, 2) / 2, z - max(ancho, 2) / 2, max(ancho, 2), max(ancho, 2)); g.globalAlpha = 1; continue; }
      forma(x, z, r + .5); g.fill();
      if (f.huella && !f.asentamiento) { g.strokeStyle = '#c9a85c'; g.lineWidth = max(1, r / 14); g.beginPath(); for (let i = -1; i <= 1; i++) { g.moveTo(x - r * .42, z + i * r * .26); g.lineTo(x + r * .42, z + i * r * .26 - r * .18); } g.stroke(); }
      else if (ancho > 20) adorno(g, f.bioma, x, z, r);
      g.globalAlpha = 1; forma(x, z, r); g.strokeStyle = '#0004'; g.lineWidth = 1; g.stroke();
      if (f.asentamiento) iconos.push({x, z, sitio: f.asentamiento, e});
    }
    // Ríos y caminos: solo los tramos dentro de lo explorado.
    for (const [lista, color, grueso] of [[carta.vectores.rivers, '#6fb4d6', 1.7], [carta.vectores.roads, '#5b3f22', 1.1]]) {
      g.strokeStyle = color; g.lineWidth = max(1, min(7, ancho / 16)) * grueso; g.lineCap = g.lineJoin = 'round'; g.beginPath();
      for (const v of lista || []) { let antes = null; for (const [ax, ay] of v.pts) { const m = D.metro(ax, ay), p = mem.estado(...D.hex(...m)) ? [X(m[0]), Z(m[1])] : null; if (p && antes) { g.moveTo(...antes); g.lineTo(...p); } antes = p; } }
      g.stroke();
    }
    // Asentamientos: un punto por cada HEX que ocupan y el nombre una vez.
    const puestos = new Set();
    for (const {x, z, sitio} of iconos) casas(g, x, z, max(4, min(r * .7, 22)), URBE[sitio.tipo] || 1);
    g.font = `${mini ? 9 : 13}px Georgia,serif`; g.textAlign = 'center'; g.lineJoin = 'round';
    const rotulo = (t, x, z) => { g.lineWidth = 3; g.strokeStyle = '#000b'; g.strokeText(t, x, z); g.fillStyle = '#fff4d6'; g.fillText(t, x, z); };
    for (const {x, z, sitio} of iconos) if (!puestos.has(sitio.id) && !mini && (ancho > 14 || URBE[sitio.tipo] >= 4)) { puestos.add(sitio.id); rotulo(sitio.nombre, x, z + max(14, r * .75)); }
    if (ancho > (mini ? 8 : 16)) for (const p of lugares) { if (!mem.estado(p.q, p.r)) continue; const [mx, mz] = D.centro(p.q, p.r), x = X(mx), z = Z(mz), k = max(6, min(r * .34, 13)); g.beginPath(); g.arc(x, z, k, 0, PI * 2); g.fillStyle = '#241d15'; g.fill(); g.strokeStyle = ORO; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#fff4d6'; g.font = `${k * 1.4}px Georgia,serif`; g.textBaseline = 'middle'; g.fillText(LUGAR[p.kind] || '•', x, z + 1); g.textBaseline = 'alphabetic'; }
    if (elegido && ancho >= 7) { const [mx, mz] = D.centro(...elegido); forma(X(mx), Z(mz), r); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); }
    // Tú.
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

  /* Minimapa. estado(): {yo: [x, z], rumbo, lugares}. Tocarlo abre la carta. */
  function mini(doc, host, {carta, mem, estado, abrir}) {
    estilos(doc);
    const caja = el(doc, 'div'), b = el(doc, 'button', 'minicarta'), c = el(doc, 'canvas'), pie = el(doc, 'div', 'minipie'); b.type = 'button'; b.setAttribute('aria-label', 'Abrir el mapa'); b.append(c); b.onclick = () => abrir?.(); caja.append(b, pie); host.append(caja);
    function paso() {
      const {yo, rumbo, lugares = []} = estado(), [g, w, h] = lienzo(c); mem.pisa(...D.hex(...yo));
      pinta(g, w, h, {carta, mem, lugares, yo, rumbo, cx: yo[0], cz: yo[1], s: w / (D.HEX_M * 4.2), mini: true});
      const f = carta.info(...D.hex(...yo)), cerca = D.conocidos({carta, mem, lugares, yo})[0];
      pie.textContent = ''; pie.append(el(doc, 'div', '', f ? f.asentamiento?.nombre || f.nombre : ''), ...(cerca && cerca.m > 500 ? [el(doc, 'div', '', `${cerca.nombre} · ${D.metros(cerca.m)}`)] : []));
    }
    paso();
    return {paso, quita: () => caja.remove()};
  }

  function costas(doc, carta) {
    const c = el(doc, 'canvas'); c.width = 1536; c.height = 1024; const g = c.getContext('2d'), img = g.createImageData(1536, 1024);
    for (let y = 0; y < 1024; y++) for (let x = 0; x < 1536; x++) if (carta.celda(x, y).tierra) img.data.set([52, 45, 34, 255], (y * 1536 + x) * 4);
    g.putImageData(img, 0, 0); return c;
  }
  let tierra = null;

  /* La carta completa. */
  function abre(doc, host, {carta, mem, estado, cerrar, silueta}) {
    estilos(doc);
    const caja = el(doc, 'div', 'carta'), c = el(doc, 'canvas'), cab = el(doc, 'header'), ficha = el(doc, 'div', 'ficha'), zoom = el(doc, 'div', 'zoom'), x = el(doc, 'button', 'cerrar', 'Cerrar');
    cab.append(el(doc, 'b', '', 'Eirden'), el(doc, 'span', 'escala')); caja.append(c, cab, x, zoom, ficha); host.append(caja);
    const {yo, lugares = []} = estado(); let cx = yo[0], cz = yo[1], ancho = 46, elegido = D.hex(...yo), pendiente = 0;
    const s = () => ancho / D.HEX_M;
    const pide = () => { pendiente ||= root.requestAnimationFrame(dibuja); };
    function dibuja() {
      pendiente = 0; const q = estado(), [g, w, h] = lienzo(c);
      pinta(g, w, h, {carta, mem, lugares, yo: q.yo, rumbo: q.rumbo, cx, cz, s: s(), elegido, silueta: silueta && (tierra ||= costas(doc, carta))});
      cab.lastChild.textContent = `100 px = ${D.metros(100 / s())}`;
    }
    function detalle() {
      ficha.textContent = ''; ficha.hidden = !elegido; if (!elegido) return;
      const [q, r] = elegido, e = mem.estado(q, r), f = e ? carta.info(q, r) : null, lejos = D.distancia(estado().yo, q, r);
      const p = (t, cls) => ficha.append(el(doc, cls || 'p', '', t));
      if (!f) { p('Sin explorar', 'h3'); p(`A ${D.metros(lejos)} en línea recta.`); return; }
      p(f.asentamiento ? f.asentamiento.nombre : f.nombre, 'h3');
      p(lejos < D.HEX_M / 2 ? 'Estás aquí' : `A ${D.metros(lejos)} en línea recta`);
      p(f.asentamiento ? `${f.nombre} · ${f.clima}` : f.clima);
      if (f.agua.length) p(`Agua: ${f.agua.join(', ')}`);
      if (f.camino) p('Pasa un camino');
      const a = f.asentamiento;
      if (a) { p(`${TIPO[a.tipo] || 'Poblado'}${a.reino ? ' · ' + a.reino : ''}`); p(`Especie: ${a.especie || 'por definir'}`); }
      else if (f.huella) p(`Tala y campos de ${e === 2 || mem.estado(q, r) ? f.huella : 'un poblado'}`);
      const aqui = lugares.filter(l => l.q === q && l.r === r);
      for (const l of aqui) p(`◆ ${l.name} (${(TIPO[l.kind] || l.kind).toLowerCase()}) · ${D.metros(lejos)}`);
      if (e === 1) p('Visto de lejos: no sabes qué hay dentro.', 'small');
    }
    function acerca(k, px, py) {
      const [, w, h] = lienzo(c), nuevo = min(120, max(.7, ancho * k)), mx = cx + (px - w / 2) / s(), mz = cz + (py - h / 2) / s(); ancho = nuevo; cx = mx - (px - w / 2) / s(); cz = mz - (py - h / 2) / s(); pide();
    }
    for (const [t, f] of [['+', () => acerca(2, c.clientWidth / 2, c.clientHeight / 2)], ['−', () => acerca(.5, c.clientWidth / 2, c.clientHeight / 2)], ['◎', () => { [cx, cz] = estado().yo; ancho = 46; elegido = D.hex(cx, cz); detalle(); pide(); }], ['Continente', () => { const [, w, h] = lienzo(c); cx = 768 * D.ESCALA - 80 * D.ESCALA; cz = 512 * D.ESCALA - 72 * D.ESCALA; ancho = min(w / 1536, h / 1024) * D.HEX_M / D.ESCALA; elegido = null; detalle(); pide(); }]]) { const b = el(doc, 'button', '', t); b.type = 'button'; b.onclick = f; zoom.append(b); }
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
      const [px, py] = local(e); elegido = D.hex(cx + (px - c.clientWidth / 2) / s(), cz + (py - c.clientHeight / 2) / s()); detalle(); pide();
    };
    c.onwheel = e => { e.preventDefault(); acerca(e.deltaY < 0 ? 1.25 : .8, ...local(e)); };
    const quita = () => { root.cancelAnimationFrame(pendiente); caja.remove(); };
    x.type = 'button'; x.onclick = () => { quita(); cerrar?.(); };
    detalle(); dibuja();
    return {quita, dibuja, acerca};
  }

  /* Trae los datos de Eirden. base: la carpeta data/. */
  async function carga(base, fetch_ = root.fetch.bind(root)) {
    const pide = async f => { const r = await fetch_(new URL(f, base)); if (!r.ok) throw new Error('No se pudo cargar ' + f); return r; };
    const E = 'worlds/eirden/';
    const [mundo, pueblos, vectores, geo, terreno, clim] = await Promise.all([
      pide(E + 'world_map.json').then(r => r.json()), pide(E + 'settlement_cells.json').then(r => r.json()), pide(E + 'local_geo_v1_vectors.json').then(r => r.json()),
      pide(E + 'local_geo_v1_manifest.json').then(r => r.json()), pide(E + 'terrain.bin').then(r => r.arrayBuffer()), pide(E + 'local_geo_v1_climate.bin').then(r => r.arrayBuffer())]);
    const losas = await Promise.all(geo.tiles.map(async t => new DataView(await new Response(new Blob([clim.slice(t.offset, t.offset + t.length)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())));
    const porLosa = new Map(geo.tiles.map((t, i) => [t.ty * 12 + t.tx, losas[i]]));
    const climas = (x, y) => { const v = porLosa.get((y >> 7) * 12 + (x >> 7)), i = ((y % 128) * 128 + x % 128) * 3; return v ? [v.getInt8(i), v.getUint16(i + 1, true)] : null; };
    return D.crea({terreno: new Uint8Array(terreno), climas, nodos: mundo.nodes, pueblos: pueblos.sites, facciones: mundo.factions, vectores});
  }

  root.FHMundoCarta = Object.freeze({mini, abre, carga, pinta, COLOR});
})(typeof globalThis !== 'undefined' ? globalThis : this);
