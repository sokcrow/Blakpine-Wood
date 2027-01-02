/* Lumen · la carta: qué se sabe de cada HEX. Un HEX es solo información: distancia, bioma, clima, agua,
 * asentamiento y lugares conocidos. Aquí no se genera ni se carga terreno, y lo no explorado no contesta nada. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoCartaDatos = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {abs, max, min, round, hypot, sqrt, floor} = Math;
  const HEX_M = 4828.032, ROW_M = sqrt(3) / 2 * HEX_M, ESCALA = 4687.5, ORIGEN = [80, 72], W = 1536, H = 1024, LADO = 128;

  const metro = (x, y) => [(x - ORIGEN[0]) * ESCALA, (y - ORIGEN[1]) * ESCALA];       // atlas → metros
  const atlas = (mx, mz) => [mx / ESCALA + ORIGEN[0], mz / ESCALA + ORIGEN[1]];       // metros → atlas
  const centro = (q, r) => [HEX_M * (q + r / 2), ROW_M * r];
  function hex(mx, mz) {
    const r = mz / ROW_M, q = mx / HEX_M - r / 2, s = -q - r;
    let a = round(q), b = round(r); const c = round(s), da = abs(a - q), db = abs(b - r), dc = abs(c - s);
    if (da >= db && da >= dc) a = -b - c; else if (db >= dc) b = -a - c;
    return [a || 0, b || 0];
  }
  const VECINOS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], clave = (q, r) => q + ',' + r;

  /* Los ocho biomas de la carta (subterráneo sale de las cuevas, urbano de los poblados; submarino, después). */
  const BIOMAS = Object.freeze({artico: 'Ártico', costa: 'Costa', desierto: 'Desierto', bosque: 'Bosque', pradera: 'Pradera', colinas: 'Colinas', montana: 'Montaña', pantano: 'Pantano', agua: 'Mar'});
  /* code: bioma del atlas; alto y salto (desnivel con los vecinos) en metros; temp: media anual °C. */
  function bioma({code, bosque, alto, salto, temp}) {
    if (code === 0) return 'agua';
    if (code === 10) return 'costa';
    if (code === 9) return 'pantano';
    if (salto >= 190 || alto >= 1900) return 'montana';
    if (code === 1) return temp < 0 ? 'artico' : 'montana';
    if (code === 4) return 'desierto';
    if (bosque || code === 6) return 'bosque';
    if (code === 2 && temp < 4) return 'artico';
    return salto >= 75 ? 'colinas' : 'pradera';
  }
  const clima = (temp, lluvia) => (temp < 0 ? 'Helado' : temp < 7 ? 'Frío' : temp < 17 ? 'Templado' : temp < 24 ? 'Cálido' : 'Ardiente') + (lluvia < 300 ? ' y seco' : lluvia > 1400 ? ' y muy lluvioso' : lluvia > 800 ? ' y lluvioso' : '');

  /* terreno: terrain.bin. climas: función (x, y) → [temp, lluvia] o null. vectores: ríos y caminos en atlas. */
  function crea({terreno, climas = () => null, nodos = [], pueblos = {}, facciones = [], vectores = {}, especies = {}}) {
    function celda(x, y) {
      if (x < 0 || y < 0 || x >= W || y >= H) return null;
      const i = (floor(y / LADO) * (W / LADO) + floor(x / LADO)) * LADO * LADO * 4 + ((y % LADO) * LADO + x % LADO) * 4, f = terreno[i + 3];
      return {alto: (terreno[i] | terreno[i + 1] << 8) / 8, code: terreno[i + 2], tierra: !!(f & 1), bosque: !!(f & 2), lago: f >> 2};
    }
    // Los ríos y caminos, por HEX que tocan.
    const rios = new Map(), caminos = new Map();
    for (const [lista, mapa] of [[vectores.rivers, rios], [vectores.roads, caminos]]) for (const v of lista || []) for (const [x, y] of v.pts) { const k = clave(...hex(...metro(x, y))); if (!mapa.has(k)) mapa.set(k, new Set()); mapa.get(k).add(v.id); }
    // Los asentamientos, por HEX. Una ciudad ocupa varios.
    const sitios = new Map(), nombres = new Map(facciones.map(f => [f.id, f.name]));
    for (const n of nodos) {
      if (n.type === 'posta' || !Number.isFinite(n.x)) continue;
      const celdas = pueblos[n.id]?.cells || [hex(...metro(n.x, n.y))], s = {id: n.id, nombre: n.name, tipo: pueblos[n.id]?.size || n.type, reino: nombres.get(n.factionId) || null, especie: especies[n.factionId] || null, celdas};
      for (const c of celdas) sitios.set(clave(...c), s);
    }
    // El bioma de una celda del atlas, con sus vecinas: lo usan la carta y el terreno.
    const hechas = new Map();
    function suelo(x, y) {
      const k = y * W + x; let v = hechas.get(k); if (v !== undefined) return v;
      const c = celda(x, y); if (!c) return null;
      let bajo = c.alto, sube = c.alto, orilla = false;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const n = celda(x + i, y + j); if (!n) continue; if (!n.tierra) { orilla = true; continue; } bajo = min(bajo, n.alto); sube = max(sube, n.alto); }
      const [temp, lluvia] = climas(x, y) || [12, 700];
      v = {alto: c.alto, tierra: c.tierra, lago: c.lago, orilla, temp, lluvia, bioma: c.tierra ? bioma({code: c.code || 5, bosque: c.bosque, alto: c.alto, salto: sube - bajo, temp}) : 'agua'};
      hechas.set(k, v); return v;
    }
    function info(q, r) {
      const [x, y] = atlas(...centro(q, r)).map(round), c = suelo(x, y); if (!c) return null;
      const {orilla, temp, lluvia, bioma: tipo} = c, k = clave(q, r), sitio = sitios.get(k) || null;
      const agua = [c.lago && 'lago', rios.has(k) && 'río', c.tierra && orilla && 'costa', tipo === 'pantano' && 'ciénaga'].filter(Boolean);
      // Un asentamiento aquí o al lado cambia la tierra: tala, campos y veredas.
      const cerca = sitio || VECINOS.map(([a, b]) => sitios.get(clave(q + a, r + b))).find(Boolean) || null;
      return {q, r, bioma: tipo, nombre: c.lago ? 'Lago' : BIOMAS[tipo], altura: round(c.alto), temperatura: temp, lluvia, clima: clima(temp, lluvia), agua, camino: caminos.has(k), asentamiento: sitio, huella: cerca && tipo !== 'agua' ? cerca.nombre : null};
    }
    return {info, celda, suelo, sitios, vectores};
  }

  /* Lo explorado: 2 = pisado, 1 = visto de lejos. Se guarda aparte de la partida vieja. */
  const STORE = 'lumen.carta';
  function memoria(storage, lugares = []) {
    const m = new Map();
    try { const v = JSON.parse(storage?.getItem(STORE) || 'null'); if (v?.v === 1) { for (const k of v.vistos || []) m.set(k, 1); for (const k of v.pisados || []) m.set(k, 2); } } catch { /* sin almacén dura la sesión */ }
    const ver = (q, r) => { const k = clave(q, r); if (!m.has(k)) m.set(k, 1); };
    const guarda = () => { try { storage?.setItem(STORE, JSON.stringify({v: 1, vistos: [...m].filter(e => e[1] === 1).map(e => e[0]), pisados: [...m].filter(e => e[1] === 2).map(e => e[0])})); } catch { /* lleno */ } };
    function pisa(q, r, calla) { if (m.get(clave(q, r)) === 2) return false; m.set(clave(q, r), 2); for (const [a, b] of VECINOS) ver(q + a, r + b); if (!calla) guarda(); return true; }
    // Partidas anteriores: donde ya se descubrió algo, se estuvo.
    for (const p of lugares) pisa(p.q, p.r, true);
    return {pisa, guarda, estado: (q, r) => m.get(clave(q, r)) || 0, todos: () => [...m].map(([k, e]) => [...k.split(',').map(Number), e])};
  }

  const distancia = (yo, q, r) => { const [x, z] = centro(q, r); return hypot(x - yo[0], z - yo[1]); };
  /* Lo que el jugador conoce, del más cercano al más lejano. lugares: [{q, r, kind, name}]. */
  function conocidos({carta, mem, lugares = [], yo}) {
    const out = [], vistos = new Set();
    for (const p of lugares) if (mem.estado(p.q, p.r)) out.push({q: p.q, r: p.r, clase: p.kind, nombre: p.name, m: distancia(yo, p.q, p.r)});
    for (const [k, s] of carta.sitios) { if (vistos.has(s.id)) continue; const [q, r] = k.split(',').map(Number); if (!mem.estado(q, r)) continue; vistos.add(s.id); const c = s.celdas.filter(c => mem.estado(...c)).sort((a, b) => distancia(yo, ...a) - distancia(yo, ...b))[0]; out.push({q: c[0], r: c[1], clase: s.tipo, nombre: s.nombre, m: distancia(yo, ...c)}); }
    return out.sort((a, b) => a.m - b.m);
  }
  const metros = m => m < 1000 ? `${round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;

  return {HEX_M, ROW_M, ESCALA, ORIGEN, VECINOS, BIOMAS, STORE, metro, atlas, centro, hex, bioma, clima, crea, memoria, distancia, conocidos, metros};
});
