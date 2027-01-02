/* Lumen · el mundo abierto a pie. Una ventana de 4 km que se llena sola alrededor de quien juega: primero el suelo
 * y después lo que crece encima, un cuadro de 96 m cada vez, sin pantallas de carga. Lo lejano se suelta.
 * Lo que se guarda va en metros del mundo, no de la ventana. Todavía no levanta poblados. */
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

  /* La ventana alrededor de un punto del mundo, lista para FHMundoLugar.place. */
  function ventana(motor, [x, z]) {
    const i0 = round(x / C) - CUADROS / 2, j0 = round(z / C) - CUADROS / 2, cx = (i0 + CUADROS / 2) * C, cz = (j0 + CUADROS / 2) * C;
    const Y = new Float32Array(N * N).fill(max(0, motor.punto(x, z).y)), tone = new Uint8Array(N * N), llenos = new Map();
    const llena = (i, j) => {
      const k = i + ',' + j; if (llenos.has(k)) return llenos.get(k);
      const q = motor.zona(i, j), a = (i - i0) * POR, b = (j - j0) * POR;
      for (let v = 0; v <= POR; v++) for (let u = 0; u <= POR; u++) { const d = (b + v) * N + a + u, o = v * (POR + 1) + u; Y[d] = q.land.malla.Y[o]; tone[d] = q.land.malla.tone[o]; }
      llenos.set(k, q.things); return q.things;
    };
    for (const [i, j] of alrededor(x, z, SUELO)) llena(i, j);
    let mar = false; for (let a = -8; a <= 8 && !mar; a++) for (let b = -8; b <= 8 && !mar; b++) mar = motor.base(cx + a * LADO / 16, cz + b * LADO / 16) < 0;
    const spec = {id: 'mundo', name: 'Eirden', spawn: [x - cx, z - cz], land: {size: LADO, step: PASO, seed: 1, wave: 0, porVista: true, marks: motor.marcas(cx, cz, LADO / 2, mar), malla: {Y, tone}}, things: [], signs: [], people: [], spots: {}, shops: {}, routeExits: []};
    // No se enumera: es la maquinaria de la ventana, no parte del mapa.
    Object.defineProperty(spec, 'abierto', {value: {origen: [cx, cz], llena, llenos, motor}});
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
  function vida({spec, place, view, store}) {
    const {origen: [cx, cz], llena, llenos} = spec.abierto, puestas = new Map(), Y = place.land.Y, tone = place.land.tone;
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
    return {paso, guarda: (x, z) => recuerda(store, [x + cx, z + cz]), lejos: (x, z) => abs(x) > BORDE || abs(z) > BORDE, get cuenta() { return puestas.size; }, origen: [cx, cz]};
  }

  /* Trae los datos de Eirden y deja el motor listo. mapa() arma la ventana donde se quedó quien juega. */
  let motor = null, inicio = [0, 0];
  async function carga(base, carta_ = globalThis.FHMundoCarta) {
    const carta = await carta_.carga(base); motor = B.crea(carta);
    // La primera vez se empieza a un lado de Beinn Odhar, o del primer asentamiento que haya.
    const s = carta.sitios.values().next().value; if (s) { const p = D.centro(...s.celdas[0]); inicio = [p[0] + 900, p[1] + 200]; }
    return motor;
  }
  const mapa = (store = globalThis.localStorage) => motor ? ventana(motor, posicion(store, inicio)) : null;

  return {ventana, vida, carga, mapa, posicion, recuerda, LADO, BORDE, DONDE};
});
