/* Lumen · el mundo abierto a pie. Una ventana de 4 km que se llena sola alrededor de quien juega: primero el suelo
 * y después lo que crece encima, un cuadro de 96 m cada vez, sin pantallas de carga. Lo lejano se suelta.
 * Lo que se guarda va en metros del mundo, no de la ventana. Los poblados entran completos cuando quedan a menos de 1 km. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, en = (n, f) => node ? require(f) : root[n];
  const api = Object.freeze(factory(en('FHMundoBioma', './fh-mundo-bioma.js'), en('FHMundoCartaDatos', './fh-mundo-carta-datos.js'), en('FHMundoLugar', './fh-mundo-lugar.js')));
  if (node) module.exports = api;
  root.FHMundoAbierto = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (B, D, L) {
  'use strict';
  const {floor, round, hypot, min, max, abs} = Math;
  const C = B.LADO, CUADROS = 42, LADO = C * CUADROS, PASO = B.PASO, N = round(LADO / PASO) + 1, POR = round(C / PASO);
  const SUELO = 220, PLANTAS = 130, SUELTA = 190, BORDE = 1500, DONDE = 'lumen.mundo.pos';

  const posicion = (store, si) => { try { const v = JSON.parse(store?.getItem(DONDE) || 'null'); if (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)) return v; } catch { /* se empieza de nuevo */ } return si; };
  const recuerda = (store, p) => { try { store?.setItem(DONDE, JSON.stringify(p.map(v => round(v * 100) / 100))); } catch { /* sin almacén */ } };

  /* Los poblados: cada uno se levanta donde marca su nodo, redondeado a la reja de cuadros para no mover ni una pieza. */
  const CERCA = 1000, ANCLA = 1300, FALDA = 200;
  const poblados = carta => [...new Set(carta.sitios.values())].filter(v => !['fortaleza', 'posta'].includes(v.tipo)).map(v => ({id: v.id, ancla: v.pos.map(m => round(m / C) * C)}));
  const cercano = (lista, [x, z], r) => { let mejor = null, d = r; for (const p of lista) { const e = hypot(p.ancla[0] - x, p.ancla[1] - z); if (e < d) { mejor = p; d = e; } } return mejor; };
  /* Lo que fh-mundo-poblado-sitio necesita para saber qué sitio es; el mismo trazo que ya tenía en el viaje. */
  function sitio(carta, S, id) {
    const celda = v => { const c = carta.pueblos[v.id]?.cells; return c ? {q: c[0][0], r: c[0][1]} : {q: 1e7 + carta.nodos.indexOf(v), r: 0}; };
    return S.busca(carta.nodos, carta.pueblos, celda(carta.nodos.find(v => v.id === id)), celda);
  }

  /* La ventana alrededor de un punto del mundo, lista para FHMundoLugar.place. obra: un poblado ya armado
   * ({id, ancla, lugar, piezas}); la ventana se centra en él y su suelo manda donde está. */
  function ventana(motor, [x, z], obra = null) {
    const [ax, az] = obra ? obra.ancla : [x, z];
    const i0 = round(ax / C) - CUADROS / 2, j0 = round(az / C) - CUADROS / 2, cx = (i0 + CUADROS / 2) * C, cz = (j0 + CUADROS / 2) * C;
    let mar = false; for (let a = -8; a <= 8 && !mar; a++) for (let b = -8; b <= 8 && !mar; b++) mar = motor.base(cx + a * LADO / 16, cz + b * LADO / 16) < 0;
    // El poblado trae sus alturas desde su propio cero: el campo de alrededor se baja hasta él (la costa ya coincide).
    const t = obra?.lugar.land, medio = t ? t.size / 2 : 0, nt = t ? round(t.size / t.step) + 1 : 0;
    const enPueblo = (px, pz) => { const u = min(nt - 1.001, max(0, (px + medio) / t.step)), v = min(nt - 1.001, max(0, (pz + medio) / t.step)), i = floor(u), j = floor(v), a = u - i, b = v - j, k = j * nt + i, h = t.malla.Y; return [(h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + nt] * (1 - a) + h[k + nt + 1] * a) * b, t.malla.tone[round(v) * nt + round(u)]]; };
    const baja = t && !mar ? max(0, motor.punto(cx, cz).y - enPueblo(0, 0)[0]) : 0;
    const Y = new Float32Array(N * N).fill(max(0, motor.punto(x, z).y - baja)), tone = new Uint8Array(N * N), llenos = new Map();
    const llena = (i, j) => {
      const k = i + ',' + j; if (llenos.has(k)) return llenos.get(k);
      const q = motor.zona(i, j), a = (i - i0) * POR, b = (j - j0) * POR;
      for (let v = 0; v <= POR; v++) for (let u = 0; u <= POR; u++) {
        const d = (b + v) * N + a + u, o = v * (POR + 1) + u; let y = q.land.malla.Y[o] - baja, tono = q.land.malla.tone[o];
        if (t) { const px = (a + u) * PASO - LADO / 2, pz = (b + v) * PASO - LADO / 2, f = max(abs(px), abs(pz)) - medio; if (f < FALDA) { const [h, tp] = enPueblo(px, pz), w = f <= 0 ? 1 : 1 - (f / FALDA) ** 2 * (3 - 2 * f / FALDA); y = h * w + y * (1 - w); if (f <= 0) tono = tp; } }
        Y[d] = y; tone[d] = tono;
      }
      // Dentro del poblado crece solo lo que él planta.
      const cosas = t ? q.things.filter(o => max(abs(i * C + C / 2 + o.x - cx), abs(j * C + C / 2 + o.z - cz)) > medio) : q.things;
      llenos.set(k, cosas); return cosas;
    };
    for (const [i, j] of alrededor(x, z, SUELO)) llena(i, j);
    let marks = motor.marcas(cx, cz, LADO / 2, mar).map(m => baja && m.levels ? {...m, levels: m.levels.map(h => h - baja)} : m);
    // Los ríos del campo no cruzan el poblado: ahí manda su agua.
    if (t) marks = [...marks.filter(m => !m.points || !m.points.some(p => max(abs(p[0]), abs(p[1])) < medio + FALDA)), ...t.marks];
    const spec = {id: 'mundo', name: obra ? obra.lugar.name : 'Eirden', spawn: [x - cx, z - cz], land: {size: LADO, step: PASO, seed: 1, wave: 0, porVista: true, marks, malla: {Y, tone}}, things: [], signs: [], people: [], spots: {}, shops: {}, routeExits: []};
    if (obra) Object.assign(spec, {poblado: obra.lugar.poblado, piezas: obra.piezas});
    // No se enumera: es la maquinaria de la ventana, no parte del mapa.
    Object.defineProperty(spec, 'abierto', {value: {origen: [cx, cz], llena, llenos, motor, ancla: obra?.id || null}});
    return spec;
  }
  function alrededor(x, z, r) {
    const out = [];
    for (let i = floor((x - r) / C); i <= floor((x + r) / C); i++) for (let j = floor((z - r) / C); j <= floor((z + r) / C); j++) { const d = hypot(max(i * C - x, 0, x - (i + 1) * C), max(j * C - z, 0, z - (j + 1) * C)); if (d < r) out.push([i, j, d]); }
    return out.sort((a, b) => a[2] - b[2]);
  }

  /* Lo que crece en un cuadro, en tandas chicas: las de cerca entre sí van juntas, para dibujar solo lo que se ve. */
  const TANDA = 12;
  function tandas(cosas) {
    const montones = [[], [], [], []]; for (const t of cosas) montones[(t.x < 0 ? 0 : 1) + (t.z < 0 ? 0 : 2)].push(t);
    return montones.flatMap(m => Array.from({length: Math.ceil(m.length / TANDA)}, (_, k) => m.slice(k * TANDA, (k + 1) * TANDA)));
  }
  function pieza(id, cosas, dx, dz, suelo) {
    const list = cosas.flatMap(t => { const x = t.x + dx, z = t.z + dz, kind = t.kind === 'pasto' ? 'juncos' : t.kind; return L.things[kind]({...t, x, z, y: kind === 'tree' ? undefined : suelo(x, z).y, ground: suelo, seed: t.seed ?? round(x * 7 + z * 13)}); });
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const s of list) for (let m = 0; m < 3; m++) { lo[m] = min(lo[m], s.lo[m]); hi[m] = max(hi[m], s.hi[m]); }
    return {id, lo, hi, list, part: 'shell'};
  }

  /* Quien llama a paso en cada cuadro de dibujo hace como mucho un trabajo por vez. */
  function vida({spec, place, view, store, prepara = cambio}) {
    const {origen: [cx, cz], llena, llenos, ancla} = spec.abierto, puestas = new Map(), Y = place.land.Y, tone = place.land.tone;
    // El lugar copió la malla: lo que se llene después se pasa a la suya.
    const pasa = (i, j) => { const a = (i - floor(cx / C) + CUADROS / 2) * POR, b = (j - floor(cz / C) + CUADROS / 2) * POR, m = spec.land.malla; for (let v = 0; v <= POR; v++) { const d = (b + v) * N + a; Y.set(m.Y.subarray(d, d + POR + 1), d); tone.set(m.tone.subarray(d, d + POR + 1), d); } };
    const dentro = i => abs(i * C + C / 2 - cx) < LADO / 2, fuera = (i, j, x, z) => hypot(i * C + C / 2 - x, j * C + C / 2 - z);
    function paso(x, z) {
      const wx = x + cx, wz = z + cz;
      for (const [i, j] of alrededor(wx, wz, SUELO)) if (!llenos.has(i + ',' + j)) { llena(i, j); pasa(i, j); return 'suelo'; }
      for (const [i, j] of alrededor(wx, wz, PLANTAS)) {
        const k = i + ',' + j; if (!dentro(i)) continue;
        let v = puestas.get(k); if (!v) puestas.set(k, v = {i, j, recs: [], faltan: tandas(llenos.get(k))});
        if (!v.faltan.length) continue;
        const g = pieza(`mundo ${k} ${v.recs.length}`, v.faltan.pop(), i * C + C / 2 - cx, j * C + C / 2 - cz, place.land.ground), rec = place.levanta({id: g.id, grupos: [g]});
        view?.suma(rec); v.recs.push(rec); return 'plantas';
      }
      for (const [k, v] of puestas) if (fuera(v.i, v.j, wx, wz) > SUELTA) { for (const rec of v.recs) { view?.quita(rec); place.tumba(rec); } puestas.delete(k); return 'suelta'; }
      return null;
    }
    // Hace falta otra ventana: se avisa solo cuando ya está todo listo para armarla.
    let pedida = false, lista = false;
    function lejos(x, z) {
      if (!pedida && (abs(x) > BORDE || abs(z) > BORDE || toca([x + cx, z + cz], ancla))) { pedida = true; prepara([x + cx, z + cz]).then(() => lista = true, e => { pedida = false; console.warn('[Lumen mundo]', e); }); }
      return lista;
    }
    return {paso, lejos, guarda: (x, z) => recuerda(store, [x + cx, z + cz]), get cuenta() { return puestas.size; }, origen: [cx, cz]};
  }

  /* Trae los datos de Eirden y deja el motor listo. El poblado que toca se traza aparte, en el obrero. */
  let motor = null, carta = null, lista = [], base = null, obra = null, inicio = [0, 0];
  const toca = (p, ancla) => { const c = cercano(lista, p, CERCA); if (!c || c.id === ancla) return false; const a = lista.find(v => v.id === ancla); return !a || hypot(a.ancla[0] - p[0], a.ancla[1] - p[1]) > hypot(c.ancla[0] - p[0], c.ancla[1] - p[1]) + FALDA; };
  async function cambio(p) {
    const c = cercano(lista, p, ANCLA); if (!c) { obra = null; return; } if (obra?.id === c.id) return;
    // El motor de poblados se baja hasta que hace falta; lo demás lo carga su obrero.
    if (!globalThis.FHMundoPobladoSitio) await new Promise((ok, no) => { const e = globalThis.document.createElement('script'); e.src = new URL('fh-mundo-poblado-sitio.js', base).href; e.onload = ok; e.onerror = () => no(new Error('No se pudo cargar el motor de poblados')); globalThis.document.head.append(e); });
    const S = globalThis.FHMundoPobladoSitio, d = await S.abre(sitio(carta, S, c.id), 0, base);
    obra = {...c, ...d};
  }
  async function carga(datos, modulos, carta_ = globalThis.FHMundoCarta, store = globalThis.localStorage) {
    carta = await carta_.carga(datos); motor = B.crea(carta); lista = poblados(carta); base = modulos;
    // La primera vez se empieza a un lado del primer asentamiento.
    const s = lista[0]; if (s) inicio = [s.ancla[0] + 900, s.ancla[1] + 200];
    await cambio(posicion(store, inicio)); return motor;
  }
  const mapa = (store = globalThis.localStorage) => motor ? ventana(motor, posicion(store, inicio), obra) : null;

  /* Dónde empieza la aventura: una de las ciudades principales, dentro de sus calles, con el mapa de su zona. */
  const INICIO = 'lumen.mundo.inicio', MAPAS = 'lumen.mundo.mapas', PRINCIPAL = {metropolis: 0, ciudad_grande: 1, ciudad_chica: 2};
  const ciudades = (carta_ = carta) => [...new Map([...carta_.sitios.values()].filter(v => v.tipo in PRINCIPAL).map(v => [v.id, v])).values()].sort((a, b) => PRINCIPAL[a.tipo] - PRINCIPAL[b.tipo] || a.nombre.localeCompare(b.nombre));
  async function empieza(id, store = globalThis.localStorage) {
    const p = lista.find(v => v.id === id); if (!p) throw new Error('No hay ciudad ' + id);
    await cambio(p.ancla);
    const s = obra?.id === id ? obra.lugar.spawn : null, en = s ? [p.ancla[0] + s[0], p.ancla[1] + s[1]] : p.ancla, [q, r] = D.hex(...en);
    recuerda(store, en);
    try { store.setItem(INICIO, id); store.setItem(MAPAS, JSON.stringify([{tipo: 'mapa', zona: {q, r, radio: 6}}])); } catch { /* sin almacén dura la sesión */ }
  }
  const mapas = (store = globalThis.localStorage) => { try { const v = JSON.parse(store.getItem(MAPAS) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  const datos = () => carta;

  return {INICIO, ciudades, empieza, mapas, datos, ventana, vida, carga, mapa, poblados, cercano, sitio, posicion, recuerda, LADO, BORDE, DONDE};
});
