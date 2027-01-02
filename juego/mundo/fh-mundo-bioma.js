/* Lumen · el motor de biomas: con la misma semilla, el mismo punto del mundo da siempre el mismo relieve, agua,
 * plantas y caminos. Las alturas, ríos, caminos y climas salen de los datos de Eirden (vía la carta); el detalle, de aquí.
 * zona(i, j) entrega un cuadro de tierra en el formato de FHMundoLugar.place; dos cuadros vecinos casan sin costura. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-mundo-carta-datos.js') : root.FHMundoCartaDatos));
  if (node) module.exports = api;
  root.FHMundoBioma = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (D) {
  'use strict';
  const {floor, min, max, abs, hypot, sin, cos, PI, round} = Math;
  const LADO = 96, PASO = 1.5, REJA = 6; // metros: cuadro, malla del suelo, siembra
  /* amp: cuánto sube y baja el detalle (400 m, 90 m, 23 m). arbol, roca, mata, pasto: de cada 1 celda de siembra. */
  const RASGOS = Object.freeze({
    artico:   {amp: [6, 2, .4],   arbol: .01, pino: 1,  roca: .05, mata: .02, planta: 'arbusto', tono: '#7d8a72', pasto: 0,   comida: 0, peligro: 2},
    costa:    {amp: [2, .5, .1],  arbol: .02, pino: 0,  roca: .07, mata: .08, planta: 'juncos',  tono: null,      pasto: .06, comida: 2, peligro: 1},
    desierto: {amp: [8, 2.5, .2], arbol: 0,   pino: 0,  roca: .06, mata: .04, planta: 'cactus',  tono: null,      pasto: 0,   comida: 0, peligro: 2},
    bosque:   {amp: [10, 3, .5],  arbol: .55, pino: .4, roca: .03, mata: .18, planta: 'arbusto', tono: '#4f7536', pasto: .05, comida: 3, peligro: 2},
    pradera:  {amp: [4, 1, .2],   arbol: .02, pino: 0,  roca: .01, mata: .04, planta: 'arbusto', tono: '#6f8f3f', pasto: .22, comida: 2, peligro: 1},
    colinas:  {amp: [28, 7, .8],  arbol: .08, pino: .3, roca: .07, mata: .08, planta: 'arbusto', tono: '#7a8040', pasto: .1,  comida: 2, peligro: 1},
    montana:  {amp: [90, 22, 2.5], arbol: .05, pino: 1, roca: .22, mata: .02, planta: 'arbusto', tono: '#66745a', pasto: .02, comida: 1, peligro: 3},
    pantano:  {amp: [.8, .4, .15], arbol: .09, pino: 0, roca: .01, mata: .3,  planta: 'juncos',  tono: null,      pasto: .15, comida: 2, peligro: 3},
    agua:     {amp: [1, .2, 0],   arbol: 0,   pino: 0,  roca: 0,   mata: 0,   planta: 'juncos',  tono: null,      pasto: 0,   comida: 2, peligro: 2}
  });
  const dado = (i, j, s) => { let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(s | 0, 1442695041); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const suave = t => t * t * (3 - 2 * t), tope = t => max(0, min(1, t));
  function ruido(x, z, s) { const i = floor(x), j = floor(z), u = suave(x - i), v = suave(z - j), a = dado(i, j, s), b = dado(i + 1, j, s), c = dado(i, j + 1, s), d = dado(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  // Distancia de un punto a un tramo y en qué parte de él queda.
  function aTramo(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], t = tope(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)); return [hypot(x - a[0] - dx * t, z - a[1] - dz * t), t]; }

  function crea(carta, {semilla = 'eirden'} = {}) {
    let s = 2166136261; for (const c of semilla) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
    // Altura sin detalle: entre los centros de las celdas del atlas.
    const hondo = c => !c ? -6 : !c.tierra ? -6 : c.lago ? c.alto - 4 : max(1.5, c.alto);
    function base(x, z, campo) {
      const ax = x / D.ESCALA + D.ORIGEN[0], ay = z / D.ESCALA + D.ORIGEN[1], i = floor(ax), j = floor(ay), u = suave(ax - i), v = suave(ay - j);
      let y = 0; for (const [a, b, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) { const c = carta.suelo(i + a, j + b); y += w * (campo ? campo(c) : hondo(c)); }
      return y;
    }
    // Ríos y caminos, en metros, repartidos en cajones de 6 km. El nivel de un río solo baja.
    const CAJON = 6000, rios = new Map(), caminos = new Map();
    function guarda(mapa, a, b, margen, dato) { for (let i = floor((min(a[0], b[0]) - margen) / CAJON); i <= floor((max(a[0], b[0]) + margen) / CAJON); i++) for (let j = floor((min(a[1], b[1]) - margen) / CAJON); j <= floor((max(a[1], b[1]) + margen) / CAJON); j++) { const k = i + ',' + j; if (!mapa.has(k)) mapa.set(k, []); mapa.get(k).push(dato); } }
    const enCajon = (mapa, x, z) => mapa.get(floor(x / CAJON) + ',' + floor(z / CAJON)) || [];
    for (const r of carta.vectores.rivers || []) {
      let pts = r.pts.map(p => D.metro(...p)); if (base(...pts[0]) < base(...pts.at(-1))) pts = pts.reverse();
      let nivel = Infinity; const niveles = pts.map(p => nivel = min(nivel, max(0, base(...p) - 1)));
      for (let i = 1; i < pts.length; i++) guarda(rios, pts[i - 1], pts[i], r.widthM / 2 + 200, {a: pts[i - 1], b: pts[i], w: r.widthM, na: niveles[i - 1], nb: niveles[i]});
    }
    for (const r of carta.vectores.roads || []) { const pts = r.pts.map(p => D.metro(...p)); for (let i = 1; i < pts.length; i++) guarda(caminos, pts[i - 1], pts[i], 200, {a: pts[i - 1], b: pts[i]}); }
    const pueblos = []; for (const v of new Set(carta.sitios.values())) for (const c of v.celdas) pueblos.push({p: D.centro(...c), sitio: v, r: {villa: 180, pueblo: 260, puerto: 260, fortaleza: 120}[v.tipo] || 420});

    const serpea = (x, z) => [x + (ruido(x / 700, z / 700, s + 11) - .5) * 260, z + (ruido(x / 700, z / 700, s + 12) - .5) * 260];
    function rio(x, z) {
      const [u, v] = serpea(x, z); let best = null;
      for (const t of enCajon(rios, u, v)) { const [d, k] = aTramo(u, v, t.a, t.b); if (!best || d - t.w / 2 < best.fuera) best = {fuera: d - t.w / 2, nivel: t.na + (t.nb - t.na) * k, t}; }
      return best;
    }
    function camino(x, z) { const [u, v] = serpea(x, z); let d = Infinity; for (const t of enCajon(caminos, u, v)) d = min(d, aTramo(u, v, t.a, t.b)[0]); return d; }
    // Lo que un asentamiento cercano le hace a la tierra. d: metros fuera de sus casas.
    function huella(x, z) {
      let best = null; for (const p of pueblos) { const dx = x - p.p[0], dz = z - p.p[1]; if (abs(dx) > 2600 || abs(dz) > 2600) continue; const d = hypot(dx, dz) - p.r; if (!best || d < best.d) best = {d, dx, dz, p}; }
      if (!best) return {d: Infinity, campo: false, vereda: false, monte: 1};
      const {d, dx, dz, p} = best, campo = d > 30 && d < 650 && dado(floor(x / 60), floor(z / 60), s + 21) < .45 && x - floor(x / 60) * 60 > 6 && z - floor(z / 60) * 60 > 6;
      let vereda = false; if (d > 0 && d < 1600) for (let i = 0; i < 4 && !vereda; i++) { const a = i * PI / 2 + dado(p.sitio.id.length, i, s + 22) * 1.2, u = dx * cos(a) + dz * sin(a), v = dz * cos(a) - dx * sin(a); vereda = u > 0 && abs(v + (ruido(u / 90, i, s + 23) - .5) * 30) < 1.2; }
      return {d, campo, vereda, monte: d <= 0 ? 0 : d < 650 ? .08 : tope(.08 + (d - 650) / 1400)};
    }
    function tipo(x, z) {
      const u = x + (ruido(x / 900, z / 900, s + 1) - .5) * 1600 + (ruido(x / 130, z / 130, s + 2) - .5) * 180, v = z + (ruido(x / 900, z / 900, s + 3) - .5) * 1600 + (ruido(x / 130, z / 130, s + 4) - .5) * 180;
      return carta.suelo(round(u / D.ESCALA + D.ORIGEN[0]), round(v / D.ESCALA + D.ORIGEN[1]))?.bioma || 'agua';
    }
    /* El suelo de un punto: altura y de qué es. Tonos del juego: 0 pasto, 1 tierra o arena, 2 roca, 3 orilla, 5 nieve. */
    function punto(x, z) {
      const liso = base(x, z), cam = camino(x, z), h = huella(x, z), r = rio(x, z);
      const amp = [0, 1, 2].map(k => base(x, z, c => RASGOS[c?.bioma || 'agua'].amp[k]));
      const llano = (cam < 14 ? .25 + .75 * tope((cam - 4) / 10) : 1) * (h.d < 120 ? .15 + .85 * tope(h.d / 120) : 1);
      let y = liso + llano * ((ruido(x / 400, z / 400, s + 5) - .5) * 2 * amp[0] + (ruido(x / 90, z / 90, s + 6) - .5) * 2 * amp[1]) + (ruido(x / 23, z / 23, s + 7) - .5) * 2 * amp[2] * llano;
      const b = tipo(x, z);
      if (liso > 1 && (b !== 'agua')) y = max(y, .4);
      // El piso va punto por punto, así los bordes entre biomas no dejan costura.
      const suelo = b === 'artico' || b === 'montana' && y > 1800 ? 5 : b === 'montana' && ruido(x / 35, z / 35, s + 8) > .45 ? 2 : b === 'desierto' || b === 'costa' ? 1 : 0;
      let tono = cam < 2.6 || h.vereda || h.campo ? (suelo === 1 || suelo === 5 ? 3 : 1) : suelo, agua = null;
      if (r && r.fuera < 150) {
        if (r.fuera < 0) { y = r.nivel - min(3, .4 - r.fuera * .12); agua = r.nivel; tono = 3; }
        else { y = min(y, r.nivel + .4 + r.fuera * .15); if (r.fuera < 30) y = max(y, r.nivel + .3); if (r.fuera < 4) tono = 3; }
      }
      if (y < 0 && agua === null) { agua = 0; tono = 3; } else if (y < .6 && agua === null) tono = 3;
      return {y, tono, bioma: b, agua, camino: cam, huella: h};
    }

    // El mar y los ríos de un cuadro de 2·half de lado centrado en (cx, cz), en metros locales.
    function marcas(cx, cz, half, mar) {
      const marks = [];
      if (mar) marks.push({kind: 'agua_poligono', type: 'mar', level: 0, polygon: [[-half, -half], [half, -half], [half, half], [-half, half]]});
      const vistos = new Set(); for (let x = cx - half; x <= cx + half + CAJON; x += CAJON) for (let z = cz - half; z <= cz + half + CAJON; z += CAJON) for (const t of enCajon(rios, min(x, cx + half), min(z, cz + half))) vistos.add(t);
      for (const t of vistos) { if (aTramo(cx, cz, t.a, t.b)[0] > t.w / 2 + half * 1.5 + 180) continue; const largo = hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]), pasos = max(2, round(largo / 200)), points = [], levels = []; for (let k = 0; k <= pasos; k++) { const f = k / pasos, x = t.a[0] + (t.b[0] - t.a[0]) * f, z = t.a[1] + (t.b[1] - t.a[1]) * f; let u = x, v = z; for (let m = 0; m < 3; m++) { const [a, b] = serpea(u, v); u += x - a; v += z - b; } if (abs(u - cx) > half + t.w / 2 + 400 || abs(v - cz) > half + t.w / 2 + 400) { if (points.length > 1) break; points.length = levels.length = 0; } points.push([u - cx, v - cz]); levels.push(t.na + (t.nb - t.na) * f); } if (points.length > 1) marks.push({kind: 'rio', type: 'rio', profile: 'U', w: t.w, deep: 3, bank: min(6, t.w / 2), points, levels}); }
      return marks;
    }
    /* El cuadro (i, j): de x = i·LADO a (i+1)·LADO. things va en metros locales, con el centro del cuadro en (0, 0). */
    function zona(i, j) {
      const cx = (i + .5) * LADO, cz = (j + .5) * LADO, n = LADO / PASO + 1, half = LADO / 2, Y = new Float32Array(n * n), tone = new Uint8Array(n * n);
      let mar = false;
      for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const p = punto(cx - half + a * PASO, cz - half + b * PASO), k = b * n + a; Y[k] = p.y; tone[k] = p.tono; if (p.y < 0) mar = true; }
      const alto = (x, z) => { const u = tope((x + half) / LADO) * (n - 1), v = tope((z + half) / LADO) * (n - 1), a = min(n - 2, floor(u)), b = min(n - 2, floor(v)), f = u - a, g = v - b, k = b * n + a; return (Y[k] * (1 - f) + Y[k + 1] * f) * (1 - g) + (Y[k + n] * (1 - f) + Y[k + n + 1] * f) * g; };
      const marks = [], things = [];
      marks.push(...marcas(cx, cz, half, mar));
      // Siembra: una reja de todo el mundo, así los vecinos no repiten ni dejan huecos.
      for (let a = floor((cx - half) / REJA); a <= floor((cx + half) / REJA); a++) for (let b = floor((cz - half) / REJA); b <= floor((cz + half) / REJA); b++) {
        const x = (a + .15 + .7 * dado(a, b, s + 31)) * REJA, z = (b + .15 + .7 * dado(a, b, s + 32)) * REJA, lx = x - cx, lz = z - cz;
        if (lx < -half || lx >= half || lz < -half || lz >= half) continue;
        const y = alto(lx, lz), t = tipo(x, z), R = RASGOS[t], h = huella(x, z), seed = (floor(dado(a, b, s + 33) * 1e6));
        if (y < .5 || camino(x, z) < 4 || h.vereda || h.campo || h.d <= 0) continue;
        const r = rio(x, z); if (r && r.fuera < 2) continue;
        const k = dado(a, b, s + 34), q = dado(a, b, s + 35);
        const arbol = R.arbol * h.monte * (.35 + 1.3 * ruido(x / 60, z / 60, s + 36));
        if (k < arbol) things.push({kind: 'tree', x: lx, z: lz, h: 4.5 + q * (t === 'montana' || t === 'artico' ? 3 : 5), seed, ...(q < R.pino || t === 'montana' || t === 'artico' ? {tipo: 'pino'} : {})});
        else if (h.monte < 1 && k < R.arbol * (1 - h.monte) * .5) things.push({kind: 'tocon', x: lx, z: lz, y});
        else if (k < arbol + R.roca) things.push({kind: 'rocks', x: lx, z: lz, r: 1.6, n: 1 + floor(q * 3), big: t === 'montana' ? 1.8 : .8, seed});
        else if (k < arbol + R.roca + R.mata) things.push({kind: R.planta, x: lx, z: lz, y, seed, ...(R.planta === 'arbusto' && {tono: R.tono, s: .7 + q * .7}), ...(R.planta === 'cactus' && {h: 1.2 + q * 1.8})});
        else if (k < arbol + R.roca + R.mata + R.pasto) things.push({kind: 'pasto', x: lx, z: lz, r: 1.5 + q * 2, h: .8});
      }
      return {id: `zona ${i},${j}`, i, j, centro: [cx, cz], spawn: [0, 0], land: {size: LADO, step: PASO, seed: 1, wave: 0, marks, malla: {Y, tone}}, things, signs: [], people: []};
    }
    /* Lo que las criaturas necesitarán saber de un lugar. comida y peligro van de 0 a 3. */
    function dato(q, r) {
      const f = carta.info(q, r); if (!f) return null;
      const R = RASGOS[f.bioma];
      return {bioma: f.bioma, clima: {nombre: f.clima, temperatura: f.temperatura, lluvia: f.lluvia}, agua: f.agua, comida: max(0, R.comida - (f.lluvia < 300 ? 1 : 0)), peligro: max(0, R.peligro - (f.asentamiento ? 2 : f.huella ? 1 : 0))};
    }
    return {zona, marcas, punto, tipo, dato, base};
  }
  return {crea, RASGOS, LADO, PASO};
});
