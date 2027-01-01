/* Lumen · mundo sin cuadrícula — villas que se levantan solas, según el clima de la zona.
 * Una villa tiene un presupuesto. Primero paga lo que ahí hace falta para vivir y, con lo que sobra, lo bonito. Con frío, el calor sale caro y casi no queda para lujos.
 * De una receta (zona, tamaño y número) sale siempre la misma villa: un lugar igual a los escritos a mano (fh-mundo-lugar). Puro. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(...(node ? [require('./fh-mundo-rutina.js'), require('./fh-mundo-eirden.js'), require('../rules/dnd/fh-dnd-soul.js'), require('./fh-mundo-villa.js'), require('./fh-mundo-calor.js'), require('./fh-mundo-ropero.js'), require('./fh-mundo-taberna.js'), require('./fh-mundo-casas.js')] : [root.FHMundoRutina, root.FHMundoEirden, root.FHDndSoul, root.FHMundoVilla, root.FHMundoCalor, root.FHMundoRopero, root.FHMundoTaberna, root.FHMundoCasas])));
  if (node) module.exports = api;
  root.FHMundoAldea = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Rutina, Eirden, Soul, Villa, Calor, Ropero, Taberna, Casas) {
  'use strict';
  const {sin, cos, hypot, atan2, min, max, abs, floor, round, PI} = Math, sat = v => min(1, max(0, v)), lerp = (a, b, k) => a + (b - a) * k;
  // temp: los grados que suele hacer. month: el mes en que empieza si no se viene de otro lugar.
  const ZONES = Object.freeze({
    nieve: {name: 'Nieve', temp: -6, month: 11, snow: .72, tree: 'pino', ground: [['#8d9472', '#7d8566', '#9a9f7e'], ['#a3947c', '#94866f', '#b0a28a']], tones: ['#b9b3a6', '#aaa79d', '#c2b9a6', '#b0a898'], roofs: ['#5f6470', '#565b61', '#6a665c'], names: [['Peña', 'Cumbre', 'Sierra', 'Loma', 'Cañada'], ['Helada', 'Blanca', 'del Lobo', 'Fría', 'del Cierzo', 'de la Ventisca']]},
    templado: {name: 'Templado', temp: 15, month: 5, snow: 0, tones: ['#dccaa2', '#cdb89a', '#d8c4b0', '#c9c3a4', '#e0d2b4'], roofs: ['#94593a', '#7d4c36', '#8a6a4a', '#6f6a52'], names: [['Prado', 'Fuente', 'Soto', 'Arroyo', 'Vega'], ['del Roble', 'Mansa', 'de la Encina', 'del Molino', 'Clara', 'del Tordo']]},
    calor: {name: 'Calor', temp: 31, month: 7, snow: 0, tree: 'olivo', ground: [['#b9a768', '#a89a5e', '#c8b679'], ['#cda673', '#bd9764', '#d8b482']], tones: ['#efe6d0', '#e8dcc0', '#f0e2c8', '#e6d2ae'], roofs: ['#b9764a', '#a8683f', '#c08a58'], names: [['Pozo', 'Llano', 'Barranco', 'Palmar', 'Cerro'], ['Seco', 'del Sol', 'Rojo', 'de la Sal', 'Tostado', 'de la Cigarra']]}
  });
  const SIZES = Object.freeze({chica: {name: 'Chica', homes: 6, r: 34, with: []}, mediana: {name: 'Mediana', homes: 10, r: 44, with: ['herreria', 'templo']}, grande: {name: 'Grande', homes: 16, r: 54, with: ['herreria', 'templo', 'panaderia'], wall: true}});
  // Lo que suele hacer cada mes en el clima de siempre. Una zona conserva sus grados todo el año; las estaciones apenas la mueven.
  const USUAL = {invierno: -.3, primavera: 10.6, verano: 24.4, otono: 8.3}, chill = (zone, month) => { const u = USUAL[month === 12 || month <= 2 ? 'invierno' : month <= 5 ? 'primavera' : month <= 8 ? 'verano' : 'otono']; return u - ZONES[zone].temp - .25 * (u - 10.7); };
  const zones = Object.keys(ZONES), sizes = Object.keys(SIZES), MOST = 10000;
  // La receta cabe en un nombre («aldea-nieve-chica-7») y en un número, para guardarla o mandarla.
  const id = (zone, size, seed) => `aldea-${zone}-${size}-${seed}`, read = s => { const [k, zone, size, n, more] = String(s || '').split('-'), seed = Number(n); return k === 'aldea' && more === undefined && zones.includes(zone) && sizes.includes(size) && /^\d{1,4}$/.test(n) ? {zone, size, seed} : null; };
  const code = s => { const r = read(s); return r ? (zones.indexOf(r.zone) * sizes.length + sizes.indexOf(r.size)) * MOST + r.seed : -1; }, decode = n => { const k = floor(n / MOST); return Number.isInteger(n) && n >= 0 && k < zones.length * sizes.length ? id(zones[floor(k / sizes.length)], sizes[k % sizes.length], n % MOST) : null; };
  const dice = text => { let h = 2166136261; for (const c of String(text)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } const f = () => { h = (h + 0x6D2B79F5) >>> 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.one = l => l[floor(f() * l.length)]; f.in = (a, b) => a + (b - a) * f(); return f; };

  /* Lo que el clima le pide a una villa. Todo sale de los grados, no del nombre de la zona. */
  function logic(temp) {
    const cold = sat((12 - temp) / 16), hot = sat((temp - 20) / 10); return {cold, hot, gap: lerp(4.2, 1.9, cold) - .8 * hot, pitch: .78 + .36 * cold - .24 * hot, windows: cold > .5 ? 1 : 3, piles: round(2 * cold), posts: cold > .3};
  }
  // En qué se gasta, qué tanto importa (0 a 1) y qué cuesta. Se compra de lo más urgente a lo menos.
  function needs(L, n) {
    const {cold, hot} = L, calm = 1 - max(cold, hot); return [
      {id: 'pozo', name: 'Pozo', worth: .97, cost: 8}, {id: 'puestos', name: 'Fuego en cada puesto de guardia', worth: cold ? .6 + .38 * cold : 0, cost: 8}, {id: 'comun', name: 'Hoguera del común', worth: .95 * cold, cost: 8}, {id: 'lena', name: 'Leña y leñador', worth: .15 + .78 * cold, cost: 8 + n}, {id: 'ronda', name: 'Braseros en las calles', worth: .85 * cold, cost: 4 + n * .6}, {id: 'viento', name: 'Bardas contra el viento', worth: .72 * cold, cost: 10},
      {id: 'sombra', name: 'Árboles de sombra', worth: .9 * hot + .2 * calm, cost: 8}, {id: 'pozo2', name: 'Segundo pozo', worth: .85 * hot + .12, cost: 8}, {id: 'huerta', name: 'Huerta', worth: .66 * (1 - cold), cost: 9}, {id: 'faroles', name: 'Faroles en las calles', worth: .50, cost: 5 + n * .5}, {id: 'mercado', name: 'Puesto de fruta', worth: .46 * (1 - cold), cost: 8}, {id: 'bancos', name: 'Bancos en la plaza', worth: .40, cost: 4}, {id: 'fuente', name: 'Fuente', worth: .36 * calm, cost: 12}, {id: 'jardines', name: 'Flores y setos', worth: .30, cost: 6 + n * .4}
    ].filter(v => v.worth > .1).sort((a, b) => b.worth - a.worth);
  }
  function spend(L, n, purse) { /* si algo no alcanza, tampoco se compra lo que importa menos */ const got = [], left = []; let rest = purse; let on = true; for (const v of needs(L, n)) if (on = on && v.cost <= rest) { rest -= v.cost; got.push(v); } else left.push(v); return {got, left, rest, has: k => got.some(v => v.id === k)}; }

  // ---- solares: rectángulos girados que no se enciman
  const turn = (x, z, yaw) => [x * cos(yaw) + z * sin(yaw), z * cos(yaw) - x * sin(yaw)];
  const lotAt = (x, z, yaw, [x0, x1, z0, z1], more = {}) => ({x, z, yaw, box: [x0, x1, z0, z1], corners: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([a, b]) => { const [u, v] = turn(a, b, yaw); return [x + u, z + v]; }), ...more});
  function apart(A, B, gap) { for (const yaw of [A.yaw, B.yaw]) for (const [u, v] of [turn(1, 0, yaw), turn(0, 1, yaw)]) { const span = L => { const p = L.corners.map(c => c[0] * u + c[1] * v); return [min(...p), max(...p)]; }, [a0, a1] = span(A), [b0, b1] = span(B); if (a0 - b1 > gap || b0 - a1 > gap) return true; } return false; }
  const edge = (L, step = 1.2) => { const out = [[L.x, L.z]]; for (let i = 0; i < 4; i++) { const a = L.corners[i], b = L.corners[(i + 1) % 4], n = max(1, round(hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return out; };
  const toLine = (l, x, z) => { let best = 1e9; for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], [c, d] = l[i + 1], q = (c - a) ** 2 + (d - b) ** 2, t = sat(((x - a) * (c - a) + (z - b) * (d - b)) / (q || 1)); best = min(best, hypot(x - a - (c - a) * t, z - b - (d - b) * t)); } return best; };

  const PLAN = Object.fromEntries(Villa.things.filter(t => t.kind === 'casa').map(t => [t.id, t])), WAREHOUSE = {...PLAN.tienda, furnish: PLAN.tienda.furnish.map(f => ({...f, ...(f.name?.startsWith('tienda.') && {name: 'almacen' + f.name.slice('tienda'.length)}), ...(f.tienda === 'tienda' && {tienda: 'almacen'})}))}, FORJA = PLAN.herreria, YARD = Villa.things.filter(t => /^(fragua|barrel|herramientas|amolar|escudos|mesa_venta)$/.test(t.kind) && t.x > 14.5 && t.x < 17.2 && t.z < -2 && t.z > -15);
  // Un plano ya probado puesto en otro lado, con las ventanas, el techo y los colores que pide el clima.
  function build(from, name, lot, L, zone, n, o = PLAN[from]) {
    const tag = s => typeof s === 'string' && s.startsWith(from + '.') ? name + s.slice(from.length) : s, windows = L.windows > 2 ? o.windows : o.windows.filter((w, i, l) => l.findIndex(q => (q.floor || 0) === (w.floor || 0)) === i || from === 'templo');
    return {...o, id: name, x: lot.x, z: lot.z, yaw: lot.yaw, seed: n + 3, ladder: undefined, tone: zone.tones[n % zone.tones.length], roof: zone.roofs[n % zone.roofs.length], pitch: from === 'templo' ? o.pitch : L.pitch, windows, postigos: from !== 'templo', ivy: L.cold || L.hot ? [] : n % 4 ? [] : [{side: 3, at: .5}], furnish: o.furnish.map(f => ({...f, ...(f.name && {name: tag(f.name)})}))};
  }
  const d = (...l) => Rutina.day(l);
  const FEM = ['Aldonza', 'Brisa', 'Candela', 'Delfina', 'Estrella', 'Fabiola', 'Graciela', 'Hortensia', 'Irene', 'Lorenza', 'Magdalena', 'Nieves', 'Olalla', 'Pilar', 'Remedios', 'Soledad'], MASC = ['Abelardo', 'Bruno', 'Cipriano', 'Diego', 'Efraín', 'Fermín', 'Genaro', 'Hernán', 'Ignacio', 'Joaquín', 'Lisandro', 'Marcial', 'Néstor', 'Ovidio', 'Plácido', 'Rodrigo'];

  const made = new Map(); // la última que se pidió: armarla dos veces da lo mismo
  const homePlan = (i, twoFloors) => twoFloors && i % 4 === 3 ? 'a1' : i % 2 ? 'casa-rosa' : 'casa-lia';

  function create({zone = 'nieve', size = 'chica', seed = 1, forge = false} = {}) {
    const key = id(zone, size, seed) + (forge && size === 'chica' ? '.forja' : ''); if (made.has(key)) return made.get(key); let spec; const shape = SIZES[size], G = forge && size === 'chica' ? {...shape, with: ['herreria']} : shape, whole = 4 + G.homes + G.with.length;
    // Si no caben todas las casas, el terreno crece un poco y se vuelve a trazar.
    for (let room = 0; room < 8; room++) { spec = raise(key, zone, size, seed, room * 2.5, G); if (spec.things.filter(t => t.kind === 'casa').length === whole) break; }
    made.clear(); made.set(key, spec); return spec;
  }
  function raise(key, zone, size, seed, room, G) {
    const Z = ZONES[zone], r = dice(key), L = logic(Z.temp), R = round(G.r * lerp(1, .86, L.cold) + room), P = 8.6, HALF = 1.7;
    const buy = spend(L, G.homes, round(G.homes * 3.6) + 31 + round(r() * 9)), has = buy.has, things = [], spots = {}, lots = [], signs = [], name = Z.names.map(l => r.one(l)).join(' ');
    // Calles: una de norte a sur con sus vueltas, y otra que la cruza en la plaza.
    const bend = (n, far, side) => Array.from({length: n + 1}, (_, i) => { const t = (i / n) * 2 - 1, k = t * far, s = abs(t) < .01 ? 0 : side[i % 2] * sat((abs(k) - P) / 14) * (1 - sat((abs(k) - far + 6) / 6)); return [s, k]; }), sway = [r.in(-4, 4), r.in(-4, 4)], lean = r.in(-7, 7), main = bend(8, R + 3, sway), cross = bend(6, R - 6, [r.in(-3.5, 3.5), r.in(-3.5, 3.5)]).map(([a, b]) => [b, a + b / R * lean * sat((abs(b) - P) / 12)]), roads = [main, cross];
    // Las más grandes tienen además un callejón que rodea una o dos manzanas.
    const alley = (i, m) => { const a = main[i], b = cross[m > 0 ? 5 : 1], s = Math.sign(a[1]); return [a, [m * R * .34, s * R * .64], [m * R * .60, s * R * .52], b]; }, turn_ = r() < .5 ? 1 : -1; if (size !== 'chica') roads.push(alley(6, turn_)); if (size === 'grande') roads.push(alley(2, -turn_));
    const points = [], links = [], idOf = p => { const k = points.findIndex(q => hypot(q[0] - p[0], q[1] - p[1]) < .2); return k < 0 ? points.push(p) - 1 : k; }, RING = [[0, -5.6], [5.6, 0], [0, 5.6], [-5.6, 0]]; const ring = RING.map(idOf); ring.forEach((a, i) => links.push([a, ring[(i + 1) % 4]]));
    for (const [road, a, b] of [[main, 0, 2], [cross, 3, 1]]) { const far = road.filter(p => hypot(...p) > P - 1), k = far.findIndex(p => (road === main ? p[1] : p[0]) > 0), one = far.slice(0, k), two = far.slice(k); one.map(idOf).concat(ring[a]).reduce((q, w) => { links.push([q, w]); return w; }); [ring[b], ...two.map(idOf)].reduce((q, w) => { links.push([q, w]); return w; }); }

    for (const l of roads.slice(2)) l.map(idOf).reduce((q, w) => { links.push([q, w]); return w; });

    const H = R + 4, clear = (lot, gap, road = HALF + .5) => edge(lot).every(([x, z]) => abs(x) < R && abs(z) < R && hypot(x, z) > P + .4 && roads.every(l => toLine(l, x, z) > road)) && lots.every(q => apart(lot, q, gap));
    // Los sitios posibles de una fachada: alrededor de la plaza y a los dos lados de cada calle.
    const fronts = []; for (let i = 0; i < 36; i++) { const a = i / 36 * 2 * PI; fronts.push({p: [sin(a) * (P + .6), cos(a) * (P + .6)], n: [sin(a), cos(a)], plaza: true}); }
    for (const l of roads) for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], s = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / s, (b[1] - a[1]) / s]; for (let k = .8; k < s; k += 1.3) for (const m of [1, -1]) { const n = [t[1] * m, -t[0] * m]; fronts.push({p: [a[0] + t[0] * k + n[0] * (HALF + .6), a[1] + t[1] * k + n[1] * (HALF + .6)], n}); } }
    function settle(from, box, want, more = {}) {
      let best = null, top = 1e9; for (const f of fronts) { const yaw = atan2(-f.n[0], -f.n[1]), out = box[3] + (more.back || 0), x = f.p[0] + f.n[0] * out, z = f.p[1] + f.n[1] * out, s = hypot(x - want[0], z - want[1]) + (f.plaza ? -3 : 0); if (s >= top) continue; const lot = lotAt(x, z, yaw, box, {from, ...more}); if (clear(lot, L.gap)) { best = lot; top = s; } }
      if (best) lots.push(best); return best;
    }
    // Lo que no es casa: se busca un claro cerca de donde hace falta.
    function patch(from, box, want, gap = 1.4, yaw = 0) { for (let k = 0; k < 260; k++) { const a = k * 2.4, q = .55 * Math.sqrt(k) * 1.9, lot = lotAt(want[0] + sin(a) * q, want[1] + cos(a) * q, yaw, box, {from}); if (clear(lot, gap)) { lots.push(lot); return lot; } } return null; }
    const box = (o, front = 1.5, side = 0) => [-o.w / 2 - side, o.w / 2 + side, -o.d / 2 - .4, o.d / 2 + (o.vuelo || 0) + front], houses = [], inn = size === 'chica' ? Taberna.meson('posada', {chico: true}) : L.cold > .5 ? Taberna.refugio('posada') : Taberna.meson('posada'), planOf = from => from === 'posada' ? inn : from === 'almacen' ? WAREHOUSE : PLAN[from], put = (from, name, want, front, side) => { const lot = settle(from, box(planOf(from), front, side), want); if (!lot) return null; const h = build(from, name, lot, L, Z, houses.length, planOf(from)); houses.push(h); things.push(h); lot.id = name; lot.half = [h.w / 2, h.d / 2]; return h; };

    put('posada', 'posada', [-P, 0]); put('tienda', 'tienda', [P, 0]); put('cuartel', 'cuartel', [0, -R + 8]); const warehouse = put('almacen', 'almacen', [-P - 8, P + 12], 1.8);
    if (warehouse) { const outside = (x, z) => { const [u, v] = turn(x, z, warehouse.yaw); return [warehouse.x + u, warehouse.z + v]; }, setSpot = (key, x, z, yaw) => { const at = outside(x, z); spots[key] = {at, yaw: warehouse.yaw + yaw}; }; setSpot('descarga', 0, warehouse.d / 2 + 2.2, PI); setSpot('descarga.b', -1.8, warehouse.d / 2 + 2.2, PI); setSpot('descarga.c', 1.8, warehouse.d / 2 + 2.2, PI); for (const [x, z, kind] of [[-3.4,warehouse.d/2+1.05,'crate'],[-2.6,warehouse.d/2+1.05,'crate'],[2.8,warehouse.d/2+1.05,'costal'],[3.5,warehouse.d/2+1.05,'barrel']]) { const [u, v] = outside(x, z); things.push({kind, x: u, z: v, yaw: warehouse.yaw, s: .8, trae: kind === 'costal' ? 'raciones' : undefined}); } }
    if (G.with.includes('templo')) put('templo', 'templo', [4, P + 8], 2);
    if (G.with.includes('herreria')) {
      // La fragua va al aire libre, frente a la casa del herrero: el solar incluye las dos.
      const lot = settle('herreria', [-11.2, 4.4, -3.7, 7.2], [-P - 6, P + 10]); if (lot) { const h = build('herreria', 'herreria', lot, L, Z, houses.length), off = lot.yaw - FORJA.yaw; houses.push(h); things.push(h); lot.id = 'herreria'; lot.half = [h.w / 2, h.d / 2]; const to = (x, z) => { const [u, v] = turn(x - FORJA.x, z - FORJA.z, off); return [lot.x + u, lot.z + v]; }; for (const t of YARD) { const [x, z] = to(t.x, t.z); things.push({...t, x, z, yaw: (t.yaw || 0) + off}); } for (const k of ['fragua', 'fragua.agua', 'fragua.brasas', 'fragua.rueda', 'fragua.frente']) { const s = Villa.spots[k]; spots[k] = {at: to(...s.at), yaw: s.yaw + off}; } }
    }
    if (G.with.includes('panaderia')) put('panaderia', 'panaderia', [P + 4, -P - 4]);
    // Las casas, de la plaza hacia afuera. Con frío se arriman unas a otras y cada una guarda su leña en el costado.
    const side = L.piles ? .95 : 0; for (let i = 0; i < G.homes; i++) { const a = i * 2.4, q = L.cold > .5 ? 6 : 10 + i * 1.6, h = put(homePlan(i, size !== 'chica'), 'casa-' + (i + 1), [sin(a) * q, cos(a) * q], undefined, side); if (!h) continue; for (let k = 0; k < L.piles; k++) { const m = k ? 1 : -1, [u, v] = turn(m * (h.w / 2 + .62), -.6, h.yaw); things.push({kind: 'lena', x: h.x + u, z: h.z + v, yaw: h.yaw + PI / 2}); } }
    const has_ = k => houses.some(h => h.id === k), homes = houses.filter(h => /^casa-/.test(h.id));

    // ---- la plaza: al centro va lo que más importa ahí
    const well = (x, z, k) => { things.push({kind: 'pozo', x, z, yaw: .3, fed: L.cold > .4 || L.hot > .5 ? 'hondo' : 'lluvia', why: L.hot > .5 ? 'Aquí el agua está honda: viene de un río subterráneo y todo el lugar vive de este pozo.' : undefined}, {kind: 'herramientas', x, z: z - 1.55, yaw: PI, trae: ['cubeta', 'regadera']}); spots[k] = {at: [x + .6, z + 1.2], yaw: PI - .4}; spots[k + '.b'] = {at: [x - 1.3, z + .8], yaw: 2.2}; wells.push(k, k + '.b'); }, wells = [], bench = (x, z) => things.push({kind: 'banco', x, z, yaw: atan2(-x, -z), group: 'plaza', tint: undefined}), core = has('comun') ? 'comun' : has('fuente') ? 'fuente' : 'pozo';
    if (core === 'comun') { things.push({kind: 'fogata', x: 0, z: 0, seed: seed % 50}); for (let i = 0; i < (has('bancos') ? 5 : 3); i++) { const a = i / (has('bancos') ? 5 : 3) * 2 * PI + .5; bench(sin(a) * 2.7, cos(a) * 2.7); } well(-5.9, -5.0, 'pozo'); }
    else { if (core === 'fuente') { things.push({kind: 'fuente', x: 0, z: 0, why: 'El agua llega por un tubo de barro desde un manantial cercano.'}); spots.fuente = {at: [-2.7, -.2], yaw: 1.5}; spots['fuente.2'] = {at: [2.7, .2], yaw: -1.64}; wells.push('fuente', 'fuente.2'); well(-5.9, -5.0, 'pozo'); } else well(0, 0, 'pozo'); for (const [x, z] of [[4.9, 4.2], [-4.9, 4.2], ...(has('bancos') ? [[4.9, -4.2], [-6.6, 2.6]] : [])]) bench(x, z); }
    if (has('sombra')) for (const [x, z] of [[6.3, 5.6], [-6.3, 5.6], [6.6, -5.8]]) things.push({kind: 'tree', tipo: Z.tree, x, z, h: 5.6, seed: seed + x * 3});
    if (has('mercado')) { things.push({kind: 'puesto', x: 3.9, z: -6.6, yaw: 0, tone: '#b0503c', seed: 1, vende: ['fruta', 'verdura', 'fruta', 'verdura', 'fruta'], tienda: 'fruta'}); spots['puesto.fruta'] = {at: [3.9, -7.1], yaw: 0}; spots['puesto.fruta.frente'] = {at: [3.6, -4.8], yaw: PI}; }
    if (has('pozo2')) { const q = patch('pozo', [-1.9, 1.9, -1.6, 2.1], [r.in(-10, 10), R * .55]); if (q) well(q.x, q.z, 'pozo.2'); }

    // ---- la guardia: un puesto en cada entrada y una ronda por las calles
    const gate = -(G.wall ? H : R), post = (k, x, z, yaw) => { spots[k] = {at: [x, z], yaw}; }; post('puerta', 2.3, gate + 3.4, PI); if (!G.wall) post('puerta.sur', -2.3, R - 3.4, 0);
    const street = (l, k) => { const p = l[k]; return [p[0], p[1]]; }, loop = [street(main, 1), street(main, 2), [0, -5.6], street(cross, 1), street(cross, 2), [0, 5.6], street(main, 6), street(main, 7), [5.6, 0], street(cross, 4), street(cross, 5), [0, -5.6]].map(p => [...p]);
    if (has('puestos')) for (const k of Object.keys(spots).filter(k => k.startsWith('puerta'))) { const s = spots[k], m = s.at[0] > 0 ? 1 : -1; things.push({kind: 'brasero', x: s.at[0] + 1.55 * m, z: s.at[1] + (s.yaw ? .4 : -.4)}); }
    if (has('ronda')) for (const p of [street(main, 2), street(main, 6), street(cross, 1), street(cross, 5)]) { const l = p[0] === 0 || abs(p[1]) > abs(p[0]) ? [2.5, 0] : [0, 2.5]; for (const m of [1, -1]) { const x = p[0] + l[0] * m, z = p[1] + l[1] * m, lot = lotAt(x, z, 0, [-.35, .35, -.35, .35], {from: 'brasero'}); if (roads.every(q => toLine(q, x, z) > 2) && lots.every(q => apart(lot, q, .5))) { lots.push(lot); things.push({kind: 'brasero', x, z}); break; } } }
    if (G.wall) { const part = (a, b) => { const n = max(1, round(hypot(b[0] - a[0], b[1] - a[1]) / 20)), p = k => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]; for (let i = 0; i < n; i++) things.push({kind: 'muralla', a: p(i), b: p(i + 1), y: 0, out: 1}); }; part([-H, -H], [-3, -H]); part([3, -H], [H, -H]); part([H, -H + 1], [H, H - 1]); part([H, H], [-H, H]); part([-H, H - 1], [-H, -H + 1]); things.push({kind: 'muralla', a: [-3, -H], b: [3, -H], y: 5, h: 0, out: 1}, {kind: 'porton', x: 0, y: 0, z: -H}, ...[[-H, -H], [H, -H], [-H, H], [H, H]].map(([x, z]) => ({kind: 'torre', x: x + Math.sign(x) * 2, z: z + Math.sign(z) * 2, y: 0, r: 3, h: 7.6, roof: Z.roofs[0]}))); }
    else if (has('viento')) things.push({kind: 'lowwall', points: [[-R + 5, -R - .5], [-R * .5, -R - 1.8], [-4.2, -R - 1]], h: 1.15}, {kind: 'lowwall', points: [[4.6, -R - 1], [R * .5, -R - 1.8], [R - 5, -R - .5]], h: 1.15});

    // ---- el trabajo de afuera
    const yard = has('lena') ? patch('lena', [-2.6, 6, -1.6, 3.2], [R * .5, R * .45]) : null; if (yard) { const at = (x, z) => [yard.x + x, yard.z + z]; const add = (kind, x, z, more) => { const p = at(x, z); things.push({kind, x: p[0], z: p[1], ...more}); }; add('tocon', 0, 0); add('lena', 2.4, 2, {yaw: .1}); add('lena', 4.4, 2.2, {yaw: .05}); add('herramientas', -1.9, .2, {yaw: PI / 2, trae: ['hacha']}); spots.lena = {at: at(0, .95), yaw: PI}; spots['lena.b'] = {at: at(2.4, .7), yaw: 0}; spots['lena.c'] = {at: at(4.4, .9), yaw: 0}; }
    const farm = has('huerta') ? patch('huerta', [-4, 4, -3.2, 3.2], [-R * .55, R * .55]) : null; if (farm) { things.push({kind: 'surcos', x: farm.x, z: farm.z + 1.75, w: 7, d: 2.3, siembra: L.hot > .5 ? 'calabaza' : 'col', seed}, {kind: 'surcos', x: farm.x, z: farm.z - 1.75, w: 7, d: 2.3, siembra: L.hot > .5 ? 'trigo' : 'calabaza', seed: seed + 1}); spots.huerta = {at: [farm.x - 1.6, farm.z], yaw: PI}; spots['huerta.b'] = {at: [farm.x + 1.8, farm.z], yaw: 0}; }
    // ---- faroles, flores y árboles
    const free = (x, z, k = .7) => roads.every(l => toLine(l, x, z) > HALF + .25) && lots.every(q => apart(lotAt(x, z, 0, [-.2, .2, -.2, .2]), q, k)) && Object.values(spots).every(s => hypot(s.at[0] - x, s.at[1] - z) > 1.1);
    const lamp = (x, z, to) => { if (free(x, z, .2)) things.push({kind: 'farol', x, z, yaw: atan2(to[0] - x, to[1] - z)}); }; for (const [x, z] of [[7.4, -2.6], [-7.6, -1.6]]) lamp(x, z, [0, 0]); if (has('faroles')) for (const l of roads) for (let i = 1; i < l.length - 1; i++) { const p = l[i]; if (hypot(...p) < P + 4) continue; const m = i % 2 ? 1 : -1, q = l === main ? [p[0] + 2.4 * m, p[1]] : [p[0], p[1] + 2.4 * m]; lamp(q[0], q[1], p); }
    if (has('jardines')) for (const h of homes) for (const m of [-1, 1]) { const [u, v] = turn(m * (h.w / 2 - .7), h.d / 2 + .75, h.yaw); if (r() < .75) things.push({kind: 'arbusto', x: h.x + u, z: h.z + v, flor: r() < .7, r: r.in(.38, .5), h: r.in(.55, .8), tint: '#eef4d8'}); }
    const out = G.wall ? H + 6 : R + 4, woods = round(lerp(18, 7, L.hot)); for (let i = 0, k = 0; i < woods && k < 200; k++) { const a = r() * 2 * PI, q = r.in(out, out + 16), x = sin(a) * q * 1.08, z = cos(a) * q * 1.08; if (abs(x) < out && abs(z) < out || abs(x) < 6 || max(abs(x), abs(z)) > out + 18) continue; things.push({kind: 'tree', tipo: Z.tree, x, z, h: r.in(4.8, 7), seed: i + seed}); i++; }

    // ---- la gente que la villa no puede no tener; las demás casas las llenan los vecinos de siempre
    const people = [], used = new Set(), call = fem => { const l = (fem ? FEM : MASC).filter(n => !used.has(n)), n = r.one(l); used.add(n); return n; }, someone = (k, oficio, home, bed, day, more = {}) => { if (!has_(home)) return null; const fem = more.fem ?? r() < .5, n = call(fem), job = Array.isArray(oficio) ? oficio[fem ? 1 : 0] : oficio; const p = {id: k, name: `${n}, ${job.toLowerCase()}`, beingId: 'commoner', seed: `${key}/${k}/${n}`, dc: 10 + floor(r() * 4), home, bed, fem, body: fem ? 'fem' : 'masc', oficio: job, rango: 0, wits: {int: 9 + floor(r() * 5), wis: 9 + floor(r() * 5)}, day, ...more}; people.push(p); return p; };
    const south = spots['puerta.sur'] ? 'puerta.sur' : 'puerta', guard = {beingId: 'guard', watch: true, passive: 12, lantern: true};
    someone('guardia-dia', 'Guardia', 'cuartel', 0, d('5:00 come cuartel', '5:35 guardia puerta', '18:00 come posada', '19:30 bebe posada', '21:15 duerme'), {...guard, rango: 2, passive: 14}); someone('guardia-noche', 'Guardia', 'cuartel', 1, d('17:00 come cuartel', '17:35 guardia puerta', '6:00 come cuartel', '7:00 duerme', '14:30 descansa cuartel', '16:00 platica plaza'), {...guard, rango: 1}); someone('guardia-ronda', 'Guardia', 'cuartel', 2, d('5:10 come cuartel', '5:45 ronda calles', '12:00 come posada', '12:40 ronda calles', '18:10 platica plaza', '19:20 come cuartel', '21:00 duerme'), guard); if (south !== 'puerta') someone('guardia-sur', 'Guardia', 'cuartel', 3, d('4:30 come cuartel', '5:10 guardia puerta.sur', '20:30 come posada', '21:40 duerme'), {...guard, rango: 1}); if (G.wall) someone('guardia-vela', 'Guardia', 'cuartel', 4, d('17:10 come cuartel', '17:50 ronda calles', '5:40 come cuartel', '6:40 duerme', '15:00 platica plaza'), guard);
    someone('posada', ['Posadero', 'Posadera'], 'posada', 0, d('7:00 come posada', '7:40 vende posada.barra', '15:00 come posada', '15:40 vende posada.barra', '23:00 duerme'), {shop: 'posada'}); { // la cocina y las mesas: en una aldea chica atiende una sola persona
      const TURN = [['cocina', ['Cocinero', 'Cocinera']], ['manana', ['Mesero', 'Mesera']], ...(size === 'chica' ? [] : [['tarde', ['Mesero', 'Mesera']]])]; TURN.forEach(([turno, oficio], i) => { const [base] = Taberna.gente('posada', [{turno, id: 'x', name: 'x'}]); someone('posada-' + turno, oficio, 'posada', 1 + i, base.day, {staff: 'posada'}); }); }
    someone('tienda', ['Tendero', 'Tendera'], 'tienda', 0, d('7:00 come casa', '8:00 vende tienda.mostrador', '13:00 come casa', '13:45 vende tienda.mostrador', '19:00 come posada', '20:30 duerme'), {shop: 'tienda'});
    someone('almacen', ['Almacenero', 'Almacenera'], 'almacen', 0, d('6:00 come casa', '7:00 carga descarga', '12:00 come posada', '13:00 carga descarga', '17:00 vende almacen.mostrador', '19:00 come casa', '21:00 duerme'), {shop: 'almacen'});
    someone('herreria', ['Herrero', 'Herrera'], 'herreria', 0, d('6:10 come casa', '7:00 forja fragua', '12:30 come posada', '13:20 forja fragua', '18:00 bebe posada', '20:40 duerme'), {shop: 'herreria', look: {classId: 'artificer', weaponId: null, armorId: 'none'}}); someone('panaderia', ['Panadero', 'Panadera'], 'panaderia', 0, d('4:30 amasa panaderia.horno', '7:30 vende panaderia.mostrador', '13:00 come casa', '14:00 vende panaderia.mostrador', '18:00 platica plaza', '19:00 come casa', '20:30 duerme'), {shop: 'panaderia'}); someone('templo', ['Monje', 'Monja'], 'templo', 0, d('5:30 reza templo.altar', '6:10 cuida templo.altar', '7:15 come posada', '8:15 cuida templo.altar', '12:15 come posada', '13:15 cuida templo.altar', '17:30 platica plaza', '19:45 come posada', '21:10 duerme'), {beingId: 'priest', devout: true});
    someone('mando', ['Alcalde', 'Alcaldesa'], 'casa-1', 0, d('7:00 come casa', '8:30 platica plaza', '10:30 compra mercado', '12:30 come posada', '14:00 descansa casa', '16:00 platica plaza', '19:00 come casa', '21:30 duerme')); if (yard) someone('lena', ['Leñador', 'Leñadora'], 'casa-2', 0, d('6:00 come casa', '7:00 carga lena', '12:20 come posada', '13:20 carga lena', '17:00 bebe posada', '19:30 come casa', '21:00 duerme'), {brave: 1}); if (farm) someone('huerta', ['Granjero', 'Granjera'], 'casa-3', 0, d('5:20 come casa', '6:20 cava huerta', '12:15 come casa', '13:20 cava huerta', '17:20 platica plaza', '18:40 come casa', '20:20 duerme')); if (has('mercado')) someone('fruta', ['Frutero', 'Frutera'], 'casa-4', 0, d('6:30 come casa', '7:30 vende puesto.fruta', '13:00 come posada', '14:00 vende puesto.fruta', '18:00 platica plaza', '19:20 come casa', '21:00 duerme'), {shop: 'fruta'});
    for (const p of people) Soul.attach(p, {give: p.watch ? {bond: 'companeros'} : {bond: 'pueblo'}});

    const T = Villa.tasks, tasks = {...Taberna.oficio('posada'), 'posada.barra': T['posada.barra'], 'tienda.mostrador': T['tienda.mostrador'], 'almacen.mostrador': [['almacen.mostrador', 'ofrece', 16], ['almacen.estante', 'cuida', 7], ['almacen.mostrador', 'limpia', 7]], descarga: T.descarga, ...(has_('templo') && {'templo.altar': T['templo.altar']}), ...(has_('herreria') && {fragua: T.fragua}), ...(has_('panaderia') && {'panaderia.horno': T['panaderia.horno'], 'panaderia.mostrador': T['panaderia.mostrador']}), ...(has('mercado') && {'puesto.fruta': T['puesto.fruta']}), ...(yard && {lena: [['lena', 'lena', 15], ['lena.b', 'levanta', 2], ['lena.c', 'deja', 2], ['lena', 'corta', 12]]}), ...(farm && {huerta: [['huerta', 'cava', 15], ['huerta.b', 'siembra', 11], ['huerta', 'riega', 12]]})};
    // En la tienda se nota dónde se está: abrigo en la nieve, sandalias en el calor.
    const wear = Ropero.rack({cold: L.cold, hot: L.hot, seed}), V = Villa.shops, shops = {posada: {...V.posada, goods: {...V.posada.goods, cuarto: inn.rooms.filter(r => r.tier === 'cuarto').length, cuarto_lujo: inn.rooms.filter(r => r.tier === 'cuarto_lujo').length}, name: 'Posada de ' + name}, tienda: {...V.tienda, name: 'Tienda de ' + name, goods: Object.fromEntries(Object.entries({...Object.fromEntries(Object.entries(V.tienda.goods).filter(e => !Rutina.GOODS[e[0]].wear)), ...wear}).filter(e => e[1] > 0))}, almacen: {...Villa.shops.almacen, name: 'Almacén de ' + name}, ...(has_('herreria') && {herreria: V.herreria}), ...(has_('panaderia') && {panaderia: V.panaderia}), ...(has('mercado') && {fruta: V.fruta})};
    const label = {posada: 'Posada', tienda: 'Tienda', almacen: 'Almacén', cuartel: 'Cuartel', templo: 'Templo', herreria: 'Herrería', panaderia: 'Panadería'}; signs.push([G.wall ? 'Puerta de ' + name : 'Entrada norte', 0, gate + 6, [0, gate - 8]], ['Plaza', 0, -6.8, [0, 0]]); for (const h of houses) if (label[h.id]) { const [u, v] = turn(0, h.d / 2 + 2.2, h.yaw); signs.push([label[h.id], h.x + u, h.z + v, [h.x, h.z]]); } if (yard) signs.push(['Leña del común', yard.x, yard.z + 1.4, [yard.x + 2, yard.z + 2]]); if (farm) signs.push(['Huerta', farm.x, farm.z, [farm.x, farm.z + 2]]);
    const who = k => people.find(p => p.id === k), news = [{text: L.cold > .5 ? 'aquí nadie presume su casa: el dinero se va en leña.' : L.hot > .5 ? 'quien cuida el pozo manda más que quien cobra los impuestos.' : 'este año sobró para adornar la plaza.', who: ['mando', 'posada']}, {text: L.cold > .5 ? 'el guardia que deja apagar su brasero no llega al relevo.' : 'por el camino del norte casi no pasa nadie.', who: ['guardia-dia', 'guardia-noche']}], guiones = [{kind: 'dispute', title: L.cold > .5 ? 'La leña del común' : 'El turno del pozo', issue: L.cold > .5 ? 'la leña del común' : 'el turno del pozo', witness: 'tienda', wantA: 'repartir por familia', villain: 'posada', wantB: 'cobrar a quien gasta más', right: 'both', place: 'la plaza', leader: 'mando', violent: 'no'}];
    const jobs = [...(yard ? [{id: 'lena', who: 'posada', good: 'lena', n: 2, pays: 30, ask: 'Se me acaba la leña y la noche viene fría.', how: 'Hay un hacha junto al tocón, donde la leña del común.', thanks: 'Con esto no se apaga el fogón.'}] : []), {id: 'costales', who: 'tienda', shift: 'athletics', ask: 'Tengo costales que mover y nadie que me ayude.'}], refuge = houses.find(h => h.id === (has_('templo') ? 'templo' : 'posada')), people_ = houses.length * Eirden.SIZES.caserio.hogar;
    const half = (G.wall ? H + 24 : R + 22), hills = Array.from({length: 7}, (_, i) => { const a = (i + r.in(.2, .8)) / 7 * 2 * PI, q = half + 4, x = sin(a) * q, z = cos(a) * q; return abs(x) < 26 ? null : {kind: 'colina', x, z, r: r.in(16, 24), h: r.in(4, 7) * (1 + 1.1 * L.cold), steep: 1.4}; }).filter(Boolean);
    return Casas.visteLugar({
      id: key, name, city: true, aldea: true, zone, size, seed, settlement: {people: people_, realm: 'ARE', kind: 'caserio'}, spawn: [0, gate + (G.wall ? 7 : 5)], yaw: 0, tempo: 'vivo', sky: .3525, chill: chill(zone, Z.month), start: {clock: {year: 1492, month: Z.month, day: 3, minutes: 570}, ...(Z.snow && {snow: Z.snow})}, refuge: refuge && {at: [refuge.x, refuge.z], yaw: refuge.yaw, name: has_('templo') ? 'el templo' : 'la posada'},
      land: {size: half * 2, seed: seed % 997 + 3, wave: .8, ...(Z.ground && {tonos: Z.ground}), marks: [...hills, {kind: 'llano', x: 0, z: 0, w: (G.wall ? H + 6 : R + 1) * 2, d: (G.wall ? H + 6 : R + 1) * 2, y: 0, soft: 7}, {kind: 'camino', w: 3.4, points: [[main[0][0], -half - 4], ...main, ...(G.wall ? [] : [[main[8][0], half + 4]])]}, ...roads.slice(1).map(points => ({kind: 'camino', w: 3, points})), {kind: 'llano', x: 0, z: 0, w: P * 1.72, d: P * 1.72, y: 0, soft: .6, path: 1, stone: true}]},
      streets: {points, links}, things, spots, wells, rounds: {calles: loop}, shops, tasks, signs, people, jobs, news, guiones, oficios: ['tejido', 'talla', 'cesto', 'mandados', ...(has_('templo') ? ['costura', 'retiro'] : [])], budget: {got: buy.got.map(v => v.name), left: buy.left.map(v => v.name)}, plan: {r: R, half: G.wall ? H : R, wall: !!G.wall, plaza: P, roads, lots}
    }, {clima: zone});
  }
  const roots = {
    R: ['Ar', 'Bel', 'Cor', 'Dun', 'El', 'Fen', 'Glen', 'Kel', 'Mor', 'Tor'],
    P: ['Ald', 'Bran', 'Cal', 'Dor', 'Er', 'Fal', 'Gal', 'Lor', 'Or', 'Val'],
    S: ['An', 'Ber', 'Car', 'Del', 'Eld', 'Fin', 'Gar', 'Lin', 'Mel', 'Nor'],
    T: ['Bal', 'Cer', 'Dal', 'Ed', 'Fer', 'Gil', 'Mar', 'Sol', 'Tar', 'Var']
  };
  const stems = ['an', 'ar', 'al', 'am', 'en', 'er', 'el', 'em', 'in', 'ir', 'il', 'is', 'on', 'or', 'ol', 'un'];
  const endings = ['a', 'al', 'ara', 'as', 'ath', 'ea', 'el', 'en', 'era', 'eth', 'ia', 'iel', 'in', 'is', 'on', 'or', 'ora', 'un'];
  function worldSiteName(node, worldId) {
    if (worldId !== 'eirden' || node.type !== 'posta' || node.name !== node.id) return node.name;
    const match = /^([RPST])(\d\d)-(\d\d)$/.exec(node.id);
    if (!match) return node.name;
    const [, group, route, stop] = match, starts = roots[group];
    if (+route < 1 || +route > 37 || +stop < 1 || +stop > 70) return node.name;
    // Hasta 37 rutas de 70 postas por grupo. El paso coprimo con 2880 permuta las combinaciones sin repetirlas.
    const index = ((Number(route) - 1) * 70 + Number(stop) - 1) * 173;
    return starts[index % starts.length] + stems[floor(index / starts.length) % stems.length] +
      endings[floor(index / (starts.length * stems.length)) % endings.length];
  }
  function siteParams(node, plan) {
    const {environment} = plan;
    const {climate,temperatureC,traits} = environment;
    const zone = temperatureC <= 7 ? 'nieve' : ['arido','calido'].includes(climate) ? 'calor' : 'templado';
    const cold = traits.includes('nieve'), upland = traits.includes('terrazas');
    const seed = Number.isInteger(node.variantSeed) ? node.variantSeed % MOST : floor(dice(plan.key)() * MOST);
    return {zone,cold,upland,seed};
  }
  function regionalLand(node, plan, relief, villa=false) {
    const {key,geometry,environment,scale,urbanAreaTargetM2,actualAreaM2}=plan;
    if (node?.type!==(villa?'villa':'pueblo') || typeof node.id!=='string' || !node.id ||
        (!villa && node.id==='PB-JAU3') ||
        node.cityLayoutId!=null || !Array.isArray(node.waterIds) || node.waterIds.length ||
        !Array.isArray(geometry?.water) || geometry.water.length || geometry.roadGraph!=null ||
        typeof key!=='string' || !Number.isFinite(environment?.elevation) ||
        typeof environment.climate!=='string' || !Array.isArray(environment.traits))
      throw new RangeError(villa?'El relieve regional requiere una villa seca procedural':'El relieve regional requiere un pueblo seco procedural');
    let identity;
    try { identity=JSON.parse(key); } catch { throw new RangeError('Clave regional inválida'); }
    if (!Array.isArray(identity) || identity.length!==(villa?10:11))
      throw new RangeError('Identidad regional inválida');
    const [worldId,id,variant,climate,elevation,layout,biome,type,population,template,meta]=identity;
    if (worldId!=='eirden' || id!==node.id || variant!==(node.variantSeed??null) ||
        climate!==environment.climate || elevation!==environment.elevation || layout!==null ||
        biome!==(node.biome??null) || type!==node.type || population!==(node.population??null) || template!==false)
      throw new RangeError(villa?'El plan regional no corresponde a la villa':'El plan regional no corresponde al pueblo');
    if (villa) {
      // El piloto sólo entrega terreno crudo, sin certificar la huella urbana.
      if (!node.id.trim() || key!==JSON.stringify(identity) || scale!==170 ||
          urbanAreaTargetM2!==undefined || actualAreaM2!==undefined ||
          !Array.isArray(geometry.walls) || geometry.walls.length ||
          !Array.isArray(geometry.gates) || geometry.gates.length ||
          [node,plan,geometry].some(source=>source.cityLayoutId!=null || source.cityLayout!=null ||
            source.template || source.authored || source.authorOverride || source.layoutOverride))
        throw new RangeError('Villa regional no procedural o escala inválida');
    } else {
      if (!Number.isInteger(scale) || scale<=0 || scale+32>512 ||
          !Number.isInteger(urbanAreaTargetM2) || urbanAreaTargetM2<80000 || urbanAreaTargetM2>250000 ||
          !meta || typeof meta!=='object' || Array.isArray(meta) || Object.keys(meta).length!==2 ||
          !Object.hasOwn(meta,'urbanAreaTargetM2') || !Object.hasOwn(meta,'scale') ||
          meta.urbanAreaTargetM2!==urbanAreaTargetM2 || meta.scale!==scale)
        throw new RangeError('Escala regional inválida');

      // Comprueba la escala del perímetro que ya validó el planificador.
      const {walls}=geometry;
      const ring=Array.isArray(walls) && walls.length===1 && Object.hasOwn(walls,0) && walls[0]?.points;
      if (!Array.isArray(ring) || ring.length<4 || ring.length>1025)
        throw new RangeError('Perímetro regional inválido');
      let twiceArea=0;
      for (let i=0;i<ring.length;i++) {
        const p=ring[i];
        if (!Object.hasOwn(ring,i) || !Array.isArray(p) || p.length!==2 ||
            !Object.hasOwn(p,0) || !Object.hasOwn(p,1) ||
            !p.every(v=>Number.isFinite(v) && v>=0 && v<=1))
          throw new RangeError('Punto regional inválido');
        if (i) twiceArea+=ring[i-1][0]*p[1]-ring[i-1][1]*p[0];
      }
      const area=Math.abs(twiceArea)/2;
      if (ring[0][0]!==ring.at(-1)[0] || ring[0][1]!==ring.at(-1)[1] ||
          !(area>0 && area<=1) || scale!==Math.ceil(Math.sqrt(urbanAreaTargetM2/area)) ||
          !Number.isFinite(actualAreaM2) || Math.abs(area*scale*scale-actualAreaM2)>actualAreaM2*1e-9)
        throw new RangeError('Área regional incoherente');
    }
    const size=scale+32;

    const {originMetric,datumElevationM,sampleHeightMetric}=relief??{};
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y) ||
        !Array.isArray(originMetric) || originMetric.length!==2 ||
        !Number.isFinite(originMetric[0]) || !Number.isFinite(originMetric[1]) ||
        originMetric[0]!== (node.x-80)*4687.5 || originMetric[1]!== (node.y-72)*4687.5 ||
        !Number.isFinite(datumElevationM) || typeof sampleHeightMetric!=='function' ||
        !['pradera','bosque','colinas','montana','montaña','costa','ribera','pantano'].includes(relief.biome))
      throw new RangeError(villa?'Relieve regional inválido para el origen de la villa':'Relieve regional inválido para el origen del pueblo');
    const {seed}=siteParams(node,plan);
    return {size,seed,step:1,marks:[],regionalRelief:relief};
  }
  function siteDraft(node, plan) {
    const {scale} = plan;
    const {zone,cold,upland,seed} = siteParams(node,plan);
    const base=create({zone,size:node.type==='ciudad'?'grande':'mediana',seed});
    return {zone,cold,upland,seed,base,land:{...base.land,size:(scale/2+16)*2,step:scale>300?1.6:1,wave:upland?1.7:.6,marks:[]}};
  }
  // Terreno nativo antes de calles, solares o agua. El piloto excluye nodos húmedos.
  function landDraft(node, plan, options={}) {
    if (Object.hasOwn(options,'regionalVillaV1') && options.regionalVillaV1===true) {
      if (!Object.hasOwn(options,'regionalRelief')) throw new RangeError('Falta el relieve regional de la villa');
      return regionalLand(node,plan,options.regionalRelief,true);
    }
    if (Object.hasOwn(options,'regionalRelief')) return regionalLand(node,plan,options.regionalRelief);
    if (node.waterIds?.length || plan.geometry?.water?.length) return null;
    return siteDraft(node,plan).land;
  }
  function siteParts(upland) {
    const things=[], marks=[], spots={}, signs=[];
    const add=(kind,[x,z],more={})=>things.push({kind,x,z,...more});
    const sign=(name,at)=>signs.push([name,...at,at]);
    const point=(name,at,yaw=0)=>{ spots[name]={at,yaw}; return at; };
    const flat=([x,z],w,d,yaw=0)=>marks.push({kind:'llano',x,z,w,d,yaw,y:0,soft:upland?1.4:3});
    return {things,marks,spots,signs,add,sign,point,flat};
  }
  function marketScope(node, plan) {
    const {key,geometry,environment,urbanAreaTargetM2,scale}=plan;
    if (node?.type!=='pueblo' || node.cityLayoutId!=null || !Array.isArray(node.waterIds) || node.waterIds.length ||
        !Array.isArray(geometry?.water) || geometry.water.length || typeof key!=='string' ||
        !Number.isInteger(urbanAreaTargetM2) || urbanAreaTargetM2<80000 || urbanAreaTargetM2>250000 ||
        !Number.isFinite(scale) || scale<=0) return false;
    let identity;
    try { identity=JSON.parse(key); } catch { return false; }
    if (!Array.isArray(identity) || identity.length!==11) return false;
    const [worldId,id,seed,climate,elevation,layout,biome,type,population,template,area]=identity;
    return worldId==='eirden' && id===node.id && seed===(node.variantSeed??null) &&
      climate===environment?.climate && elevation===environment?.elevation && layout==null &&
      biome===(node.biome??null) && type==='pueblo' && population===(node.population??null) &&
      template===false && area?.urbanAreaTargetM2===urbanAreaTargetM2 && area.scale===scale;
  }
  function reservedMarket({geometry,scale}) {
    const {marketReserve:m,protectedAreas:areas,roadGraph:g}=geometry;
    const pair=a=>Array.isArray(a) && a.length===2 && Object.hasOwn(a,0) && Object.hasOwn(a,1);
    const normalized=p=>pair(p) && p.every(v=>Number.isFinite(v) && v>=0 && v<=1);
    const same=(p,q)=>normalized(p) && normalized(q) && p[0]===q[0] && p[1]===q[1];
    const matches=(ring,expected)=>Array.isArray(ring) && ring.length===4 &&
      expected.every((p,i)=>Object.hasOwn(ring,i) && same(ring[i],p));
    const sites=geometry.landmarks.filter(l=>l.type==='mercado');
    if (m?.type!=='mercado' || sites.length!==1 || !same(m.landmark,sites[0].position) ||
        !Number.isFinite(scale) || scale<=0 || geometry.blocked || !normalized(g?.plazaCenter) ||
        !Array.isArray(g.links) || !Array.isArray(g.points) || !Array.isArray(areas) || areas.length<3 ||
        !pair(m.access) || !pair(m.accessExclusions) || m.access[0]?.link===m.access[1]?.link) return null;

    // Reconstruir el cuadrado y las franjas con el mismo orden de esquinas que U6c.
    const [x,z]=m.landmark.map(v=>(v-.5)*scale), norm=p=>p.map(v=>v/scale+.5);
    const square=[[x-10,z-10],[x-10+20,z-10],[x-10+20,z-10+20],[x-10,z-10+20]].map(norm);
    if (!matches(m.polygon,square) || !matches(areas.at(-3),square)) return null;
    const [dx,dz]=g.plazaCenter.map(v=>(v-.5)*scale);
    const axis=abs(dx-x)>=abs(dz-z)?0:1, sign=Math.sign(axis===0?dx-x:dz-z);
    if (!sign) return null;
    const valid=[13.5,14.5,15.5].some(depth=>[-6,6].every((offset,i)=>{
      const a=m.access[i];
      if (a?.widthMeters!==2 || !Number.isSafeInteger(a.link) || a.link<0 || a.link>=g.links.length) return false;
      const edge=g.links[a.link];
      if (!pair(edge) || !edge.every(k=>Number.isSafeInteger(k) && k>=0 && k<g.points.length && normalized(g.points[k])) ||
          same(g.points[edge[0]],g.points[edge[1]]) || !edge.some(k=>same(g.points[k],a.from))) return false;
      // Desde fuera cruza el borde a 10 m y termina 3 m dentro de la reserva.
      const at=d=>axis===0?[x+sign*d,z+offset]:[x+offset,z+sign*d];
      const from=at(depth), to=at(7);
      const corner=(p,delta)=>{
        const q=[...p];
        q[1-axis]+=delta;
        return norm(q);
      };
      const strip=[corner(to,-1),corner(from,-1),corner(from,1),corner(to,1)];
      return same(a.from,norm(from)) && same(a.to,norm(to)) &&
        matches(m.accessExclusions[i],strip) && matches(areas[areas.length-2+i],strip);
    }));
    return valid?m:null;
  }
  function siteObstacles(node, plan, {project,segments}, opts={}) {
    const {geometry,scale,environment} = plan;
    const marketPilot=plan.cacheKey==='graph-area-market-v1:'+plan.key;
    const market=marketPilot && marketScope(node,plan) && reservedMarket(plan);
    if (marketPilot && !market) throw new TypeError('invalid_market_reservation');
    const {zone,cold,upland,seed} = opts.draft ?? siteParams(node,plan);
    const {huesar} = opts;
    const Z=ZONES[zone], L=logic(environment.temperatureC), to=p=>p.map(v=>(v-.5)*scale);
    const {things,marks,spots,signs,add,sign,point,flat}=siteParts(upland);
    const gates=geometry.gates.map(g=>({...g,at:to(g.position)}));
    for (const {points} of geometry.walls) for (const [a,b] of segments(points.map(to))) {
      const length=hypot(b[0]-a[0],b[1]-a[1]);
      if (!length) continue;
      const at=t=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
      const gaps=gates.map(g=>project(g.at,a,b)).filter(g=>g.d<4).map(g=>g.t).sort((x,y)=>x-y);
      const section=(start,end)=>{
        const n=Math.ceil((end-start)*length/18);
        for(let i=0;i<n;i++) things.push({kind:'muralla',a:at(lerp(start,end,i/n)),b:at(lerp(start,end,(i+1)/n)),y:0});
      };
      let start=0;
      for(const gap of gaps) {
        section(start,sat(gap-2.7/length));
        start=sat(gap+2.7/length);
      }
      section(start,1);
    }
    for(const [i,g] of gates.entries()) {
      sign(g.name,point(i?'puerta.'+i:'puerta',g.at));
      add('farol',[g.at[0]+2.4,g.at[1]+1.6]);
    }
    function bridge(a,b) {
      add('muelle',[(a[0]+b[0])/2,(a[1]+b[1])/2],{
        w:3,d:hypot(a[0]-b[0],a[1]-b[1])+.3,y:.1,yaw:atan2(b[0]-a[0],b[1]-a[1]),rail:true
      });
    }
    for(const b of geometry.bridges) {
      const route=b.points.map(to);
      for(const [a,z] of segments(route)) bridge(a,z);
      sign(b.name,route[0]);
    }
    for(const [i,l] of geometry.landmarks.entries()) {
      const at=to(l.position);
      sign(l.name,point('hito.'+i,at));
      if (l.type==='muelle') add('muelle',at,{y:.1,w:3,d:8});
      else if (['castillo','ciudadela','fortaleza','torre'].includes(l.type)) add('torre',at,{r:3.7,h:11,roof:Z.roofs[0]});
      else if (l.type==='mercado') {
        if (market) {
          const [a,b]=market.access.map(entry=>to(entry.from));
          const dx=(a[0]+b[0])/2-at[0], dz=(a[1]+b[1])/2-at[1], length=hypot(dx,dz);
          const nx=dx/length, nz=dz/length, yaw=atan2(nx,nz);
          marks.push({kind:'superficie_poligono',material:'piedra',rings:[market.polygon.map(to)]});
          for (const [j,offset] of [-6,0,6].entries()) {
            const x=at[0]-6.5*nx-offset*nz, z=at[1]-6.5*nz+offset*nx;
            const name='puesto.mercado.'+(j+1);
            add('puesto',[x,z],{yaw,seed:i+j+1,vende:['fruta','verdura']});
            point(name,[x-.5*nx,z-.5*nz],yaw);
            point(name+'.frente',[x+1.8*nx,z+1.8*nz],yaw+PI);
          }
          continue;
        }
        const n=node.type==='ciudad'?5:3;
        for(let j=0;j<n;j++) add('puesto',[at[0]+(j-(n-1)/2)*2.8,at[1]],{yaw:0,seed:i+j+1,vende:['fruta','verdura']});
      } else if (l.type==='granja') {
        for(const dz of [-4,0,4]) add('surcos',[at[0],at[1]+dz],{w:12,d:3,siembra:cold?'col':'calabaza'});
      } else if (l.type==='templo') {
        const [x,z]=at;
        things.push(build('templo','templo-hito-'+i,{x,z,yaw:0},L,Z,i));
        flat(at,8,10);
      } else if (['jardin','cementerio'].includes(l.type)) {
        add('tree',at,{tipo:Z.tree,h:5,seed:i+seed});
        add('banco',[at[0]+2,at[1]+1]);
      } else if (['plaza','patio','gremio','aduana','taller'].includes(l.type)) {
        flat(at,10,10);
        if (l.type==='plaza' && huesar) {
          const fuente=[at[0]+5.5,at[1]];
          flat(fuente,6,6);
          add('fuente',fuente);
        } else add(l.type==='plaza'?'fuente':'banco',at);
      }
    }
    return {things,marks,spots,signs,gates,...(market && {marketAccess:market.access})};
  }
  function regionalVillaNativeContext(input) {
    try {
      const {node,plan,regionalRelief,Lugar,api}=input??{};
      if (typeof api?.validateTerrainSegment!=='function' || typeof Lugar?.certifySlopeDisk!=='function' ||
          typeof Lugar?.certifyDryDisk!=='function') return null;
      const raw=landDraft(node,plan,{regionalVillaV1:true,regionalRelief});
      const sceneScale=plan.scale, sampler=Lugar.terrain(raw);
      if (typeof sampler?.ground!=='function' || typeof sampler.water!=='function' ||
          sampler.size!==raw.size) return null;
      const {temperatureC,materials}=plan.environment;
      if (!Number.isFinite(temperatureC) || !Array.isArray(materials)) return null;
      const L=logic(temperatureC), Z=ZONES[siteParams(node,plan).zone];
      const nativeKits={}, footprints={};
      for (const service of ['home','posada','herreria']) {
        const lot={x:0,z:0,yaw:0,type:'residencial',service:service==='home'?undefined:service};
        const {w,d,doors}=siteHouse(lot,0,false,L,Z,materials);
        const front=doors.find(o=>o.side===2);
        if (!front) return null;
        const {side,at,w:width=1.15}=front;
        if (![w,d,at,width].every(Number.isFinite) || w<=0 || d<=0 || width<=0 || width>2 ||
            width/2>Math.min(at,1-at)*w) return null;
        nativeKits[service]={w,d,door:{side,at,w:width}};
        footprints[service]=siteFootprint(node,plan,Lugar,service,{graph:true,type:lot.type});
        if (!footprints[service]) return null;
      }
      function certifyCore(x,z,r,minNormalY) {
        return Number.isFinite(minNormalY) && minNormalY>0 && minNormalY<=1 &&
          Lugar.certifySlopeDisk({land:sampler,x,z,r,minNormalY})===true &&
          Lugar.certifyDryDisk({land:sampler,x,z,r,pools:[]})===true;
      }
      function clearCorridor(points,scale,clearance) {
        const {widthMain,approachMeters=0}=clearance??{};
        if (scale!==sceneScale || !Array.isArray(points) || points.length<2 ||
            !Number.isFinite(widthMain) || widthMain<=0 || approachMeters!==0) return false;
        let prev;
        for (const p of points) {
          if (!Array.isArray(p) || p.length!==2 ||
              ![...p].every(v=>Number.isFinite(v) && v>=0 && v<=1)) return false;
          const next=p.map(v=>(v-.5)*scale);
          if (prev && api.validateTerrainSegment(prev,next,sampler,widthMain)?.ok!==true) return false;
          prev=next;
        }
        return true;
      }
      const dryMask=(x,z)=>Number.isFinite(x) && Number.isFinite(z) &&
        Math.max(Math.abs(x),Math.abs(z))<=sampler.half && sampler.water(x,z)===-Infinity;
      const roadContext={sampler,dryMask,certifyCore,certifyCorridorDisk:certifyCore,clearCorridor};
      return {raw,sampler,nativeKits,footprints,roadContext,clearCorridor};
    } catch {
      return null;
    }
  }
  function draftRegionalVilla(input) {
    const ctx=regionalVillaNativeContext(input);
    const {atlas,node,plan,edgeId,Lugar,api,maxLots=5}=input??{};
    if (!ctx || typeof api.draftVillaLots!=='function') return null;
    const {sampler,roadContext,nativeKits,footprints,clearCorridor}=ctx;
    const {step,half}=sampler;
    if (step!==1 || !Number.isFinite(half) || half<=0 || half>256) return null;

    function certifyLot({kind,x,z,yaw,envelope}) {
      const kit=nativeKits[kind];
      if (!kit || ![x,z,yaw].every(Number.isFinite) || !Array.isArray(envelope) ||
          envelope.length!==4 || !envelope.every(Number.isFinite)) return false;
      const {w,d}=kit, c=cos(yaw), s=sin(yaw), halo=step*(abs(c)+abs(s));
      const hw=(w+.16+2*halo)/2, hd=(d+.16+2*halo)/2, soft=.35;
      const rx=abs(c)*hw+abs(s)*hd+soft, rz=abs(s)*hw+abs(c)*hd+soft;
      if (abs(x)+rx>half || abs(z)+rz>half) return false;

      // Cota minimax de los vértices crudos, incluida la frontera de la transición.
      let low=Infinity, high=-Infinity;
      const i0=Math.ceil(x-rx+half), i1=floor(x+rx+half);
      const j0=Math.ceil(z-rz+half), j1=floor(z+rz+half);
      for (let j=j0; j<=j1; j++) {
        for (let i=i0; i<=i1; i++) {
          const px=i-half, pz=j-half;
          const a=px-x, b=pz-z;
          const u=abs(a*c-b*s)-hw, v=abs(a*s+b*c)-hd;
          if (hypot(max(0,u),max(0,v))>soft) continue;
          const height=sampler.ground(px,pz).y;
          if (!Number.isFinite(height)) return false;
          low=min(low,height);
          high=max(high,height);
        }
      }
      const padY=(low+high)/2, y=padY+.10;
      if (!Number.isFinite(y)) return false;
      // El selector ya separó la envolvente de las zonas protegidas y las vías.
      function clearPad(mark) {
        const [left,right,back,front]=envelope;
        return mark.w/2+mark.soft<=min(-left,right) && mark.d/2+mark.soft<=min(-back,front) &&
          Lugar.certifyDryDisk({land:sampler,x,z,r:hypot(mark.w/2,mark.d/2)+mark.soft,pools:[]})===true;
      }
      const q=localFoundationMark({house:{x,z,w,d,yaw,y},land:sampler,clearPad,soft,maxCutFillM:.35});
      return q.ok ? {ok:true,y,foundationMark:q.mark} : false;
    }
    try {
      const draft=api.draftVillaLots({atlas,node,plan,edgeId,roadContext,footprints,nativeKits,
        clearCorridor,certifyLot,maxLots,candidateBudget:2048});
      if (!Array.isArray(draft?.buildings) || !Array.isArray(draft.foundationMarks) ||
          draft.buildings.length!==draft.foundationMarks.length || !draft.deficits) return null;
      return {...draft,land:ctx.raw,context:ctx};
    } catch {
      return null;
    }
  }
  function prepareRegionalVillaSpec(input) {
    const draft=draftRegionalVilla(input), fail=reason=>({ok:false,reason});
    const {route,buildings,foundationMarks}=draft??{};
    if (!route?.ok || route.ready!==true || route.fullCorridorV1!==true || route.provisional ||
        !Array.isArray(route.path) || route.path.length<2) return fail(draft?.reason||'invalid_route');
    const services=buildings.filter(b=>b.service).map(b=>b.service);
    if (services.length!==2 || !services.includes('posada') || !services.includes('herreria') ||
        buildings.length<5) return fail('insufficient_lots');
    if (!draft.ok) return fail(draft.reason||'invalid_draft');
    const {node,plan,sessionKey,Lugar,api}=input, {scale,environment}=plan;
    const {zone,seed,base,cold}=siteDraft(node,plan), L=logic(environment.temperatureC);
    const things=[], points=[], links=[], cuts=route.path.slice(1).map(()=>[]);
    const road=(points,w)=>({kind:'camino',materialOnly:true,w,points});
    const roadMarks=[road(route.path,3)];
    const index=p=>{
      const i=points.findIndex(q=>hypot(q[0]-p[0],q[1]-p[1])<1e-8);
      return i<0?points.push(p)-1:i;
    };
    index(route.path[0]);
    let homes=0;
    for (const [i,lot] of buildings.entries()) {
      const {yaw,y,access}=lot, {path,link,doorWidth}=access;
      const [x,z]=lot.position.map(v=>(v-.5)*scale);
      const h=siteHouse({...lot,x,z},0,false,L,ZONES[zone],environment.materials);
      const mark=foundationMarks[i], halo=abs(cos(yaw))+abs(sin(yaw));
      if (mark?.kind!=='llano' || ![x,z,y,mark.x,mark.z].every(Number.isFinite) ||
          hypot(mark.x-x,mark.z-z)>1e-8 || mark.yaw!==yaw ||
          mark.y!==y-.10 || mark.w!==h.w+.16+2*halo || mark.d!==h.d+.16+2*halo ||
          mark.soft!==.35) return fail('invalid_foundation');
      // Recuperar los metros certificados tras el redondeo de position.
      const door=h.doors.findIndex(o=>o.side===2 && !o.inner && o.leaf!==false);
      const [at,apron,end]=path;
      if (door<0 || path.length!==3 || access.width!==2 || (h.doors[door].w??1.15)!==doorWidth)
        return fail('invalid_door');
      const [dx,dz]=turn((.5-h.doors[door].at)*h.w,h.d/2,yaw);
      if (!(hypot(mark.x+dx-end[0],mark.z+dz-end[1])<=1e-8)) return fail('invalid_threshold');
      if (!lot.service) h.id='casa-'+(++homes);
      things.push({...h,x:mark.x,z:mark.z,y,thresholdSupports:[door]});
      roadMarks.push(road([at,apron],2),road([apron,end],doorWidth));
      if (!Number.isInteger(link) || !cuts[link]) return fail('invalid_link');
      const [a,b]=route.path.slice(link,link+2), u=b[0]-a[0], v=b[1]-a[1];
      const f=((at[0]-a[0])*u+(at[1]-a[1])*v)/(u*u+v*v);
      if (!(f>=0 && f<=1) || hypot(a[0]+u*f-at[0],a[1]+v*f-at[1])>1e-8) return fail('invalid_link');
      cuts[link].push({f,at});
      links.push([index(at),index(apron)],[index(apron),index(end)]);
    }
    cuts.forEach((row,i)=>{
      let prev=index(route.path[i]);
      for (const p of [...row.sort((a,b)=>a.f-b.f).map(c=>c.at),route.path[i+1]]) {
        const next=index(p);
        if (prev!==next) links.push([prev,next]);
        prev=next;
      }
    });
    const land={...draft.land,marks:[...foundationMarks,...roadMarks]};
    const sampler=Lugar.terrain(land);
    for (const {access:{path}} of buildings) {
      if (api.validateTerrainSegment(path[0],path[1],sampler,2)?.ok!==true) return fail('invalid_terrain');
    }
    for (const h of things) {
      if (!(abs(sampler.ground(h.x,h.z).y-h.y+.10)<1e-6)) return fail('invalid_floor');
    }
    for (let i=1;i<route.path.length;i++) {
      if (!api.validateTerrainSegment(route.path[i-1],route.path[i],sampler,3,{roadClass:'primary'}).ok)
        return fail('invalid_terrain');
    }
    const spec={id:sessionKey,name:worldSiteName(node,'eirden'),worldNodeId:node.id,worldType:'villa',
      zone,seed,spawn:route.path[0],routeExits:[],things,spots:{},signs:[],people:[],shops:{},waterSites:[],
      jobs:[],news:[],guiones:[],wells:[],rounds:{calles:[]},streets:{points,links},land,
      start:{...base.start,snow:cold?.72:0},climateLocal:environment,localPlan:plan};
    try {
      Lugar.place(spec);
    } catch {
      return fail('native_materialization');
    }
    return {ok:true,spec,draft};
  }
  function roadContext(node, plan, api, Lugar, options={}) {
    const raw=landDraft(node,plan);
    if (!raw) return null;
    const {sampleStep=.1}=options;
    if (!Number.isFinite(sampleStep) || sampleStep<.1 || sampleStep>.5) {
      throw new RangeError('sampleStep debe estar entre 0.1 y 0.5 m');
    }
    const sceneScale=plan.scale;
    const sampler=Lugar.terrain(raw);
    const {marks,things,spots,signs}=siteObstacles(node,plan,api);
    const {land,space}=Lugar.place({land:{...raw,marks},things,spots,signs});
    const solid=s=>!s.ghost && !s.hidden;
    const heights=[.25,.9,1.7];
    function inside(o) {
      let hit=false;
      space.near(o[0],o[2],.001,s=>{
        if (!hit && solid(s) && s.planes.every(p=>p[0]*o[0]+p[1]*o[1]+p[2]*o[2]<=p[3]+1e-7)) hit=true;
      });
      return hit;
    }
    function section(x,z,dx,dz,half) {
      const y=land.ground(x,z).y;
      if (!Number.isFinite(y)) return false;
      for (const h of heights) {
        const o=[x,y+h,z];
        if (inside(o)) return false;
        for (const sign of [-1,1]) {
          const hit=space.ray(o,[-sign*dz,0,sign*dx],half,{want:solid});
          if (hit && (!Number.isFinite(hit.t) || hit.t<half-1e-8)) return false;
        }
      }
      return true;
    }
    // Comprueba sólo las secciones muestreadas, sin inferir el espacio entre ellas.
    function clearCorridor(points,scale,clearance) {
      const {widthMain:width,approachMeters=3}=clearance??{};
      if (!Array.isArray(points) || points.length<2 || !Number.isFinite(scale) || scale<=0 ||
          scale!==sceneScale || !Number.isFinite(width) || width<=0 ||
          !Number.isFinite(approachMeters) || approachMeters<0 || approachMeters>3) return false;
      const half=width/2;
      const world=[];
      for (const p of points) {
        if (!Array.isArray(p) || p.length!==2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) ||
            p[0]<0 || p[0]>1 || p[1]<0 || p[1]>1) return false;
        world.push([(p[0]-.5)*scale,(p[1]-.5)*scale]);
      }
      // Cuatro diámetros en los giros y extremos.
      for (const [x,z] of world) for (let i=0;i<4;i++) {
        const angle=i*PI/4;
        if (!section(x,z,cos(angle),sin(angle),half)) return false;
      }
      for (let i=1;i<world.length;i++) {
        const [x,z]=world[i-1], dx=world[i][0]-x, dz=world[i][1]-z;
        const length=hypot(dx,dz);
        if (!Number.isFinite(length) || length<=0) return false;
        const tx=dx/length, tz=dz/length;
        const start=i===1?-approachMeters:0, end=i===world.length-1?length+approachMeters:length;
        const count=Math.ceil((end-start)/sampleStep);
        if (!Number.isSafeInteger(count) || count<1) return false;
        for (let j=0;j<=count;j++) {
          const d=lerp(start,end,j/count);
          if (!section(x+tx*d,z+tz*d,tx,tz,half)) return false;
        }
      }
      return true;
    }
    return {sampler,clearCorridor};
  }
  function streetPatrol(graph,to) {
    const nodes=graph.points.map(to), adjacent=nodes.map(()=>[]);
    for(const [edge,[a,b]] of graph.links.entries()) {
      if(hypot(nodes[a][0]-nodes[b][0],nodes[a][1]-nodes[b][1])<1e-7) continue;
      adjacent[a].push([edge,b]);
      adjacent[b].push([edge,a]);
    }
    // Retirar sólo las puertas terminales, sin desplazar cruces ni agotar el tramo.
    for(const i of graph.entrances) {
      if(adjacent[i].length!==1) continue;
      const j=adjacent[i][0][1], [x,z]=nodes[i], [nx,nz]=nodes[j];
      const length=hypot(nx-x,nz-z);
      if(length>2+1e-7) nodes[i]=[x+2*(nx-x)/length,z+2*(nz-z)/length];
    }
    const used=new Set(), route=[];
    function visit(i) {
      route.push(nodes[i]);
      for(const [edge,j] of adjacent[i]) {
        if(used.has(edge)) continue;
        used.add(edge);
        visit(j);
        route.push(nodes[i]);
      }
    }
    visit(graph.main[0]);
    // La ronda es cíclica: el último enlace de regreso lo cierra el guardia.
    route.pop();
    return route;
  }
  const localSites = new Map();
  function siteHouse(lot,i,huesar,L,Z,materials) {
    const id=lot.service||'casa-'+(i+1);
    const source=huesar && !lot.service && !lot.compact && lot.type==='residencial' ? homePlan(i,true) :
      ['almacen','gremio','aduana'].includes(id)?'tienda':PLAN[id]?id:lot.type==='noble'?'a1':'casa-rosa';
    const blueprint=id==='posada'?(L.cold>.5?Taberna.refugio(id):Taberna.meson(id,{chico:true})):
      id==='almacen'?WAREHOUSE:PLAN[source];
    const h=build(source,id,lot,L,Z,i,blueprint);
    if (materials.includes('adobe')) {h.tone='#bd9469';h.roof='#a27952';h.pitch=.28;}
    if (materials.includes('caña')) h.roof='#ad925b';
    if (materials.includes('piedra') && L.cold>.5) h.tone='#a5a6a0';
    const conserva = {...(materials.includes('caña') && {techo:'balago',tinte:h.roof})};
    return Casas.viste({...h,traje:null}, {clima:L.cold>.4?'nieve':L.hot>.4?'calor':'templado', ...(materials.includes('adobe') && {cultura:'llano'}), pueblo:lot.pueblo || 'lumen', n:i, conserva});
  }
  function smithYard(h,graph,add,point) {
    const angle=h.yaw-FORJA.yaw+(graph?PI:0);
    const move=(a,b)=>{ const [u,v]=turn(a-FORJA.x,b-FORJA.z,angle);return [h.x+u,h.z+v]; };
    for(const t of YARD) {
      const [u,v]=move(t.x,t.z);
      add(t.kind,[u,v],{...t,x:u,z:v,yaw:(t.yaw||0)+angle});
    }
    if(point) for(const [key,s] of Object.entries(Villa.spots)) if (key.startsWith('fragua')) point(key,move(...s.at),s.yaw+angle);
  }
  // En Villa los tres elementos del patio siguen al cuartel y están en coordenadas de mundo.
  const barracks=PLAN.cuartel, yardStart=Villa.things.indexOf(barracks)+1;
  const [dummyA,dummyB,rail]=Villa.things.slice(yardStart,yardStart+3);
  function barracksYard(h,add,point) {
    const angle=h.yaw-barracks.yaw;
    const move=(x,z)=>{
      const [u,v]=turn(x-barracks.x,z-barracks.z,angle);
      return [h.x+u,h.z+v];
    };
    for(const t of [dummyA,dummyB]) {
      const [x,z]=move(t.x,t.z);
      add(t.kind,[x,z],{...t,x,z,yaw:t.yaw+angle});
    }
    const points=rail.points.map(p=>move(...p));
    add(rail.kind,points[0],{...rail,points});
    if(point) for(const key of ['patio','patio.2']) {
      const s=Villa.spots[key];
      point(key,move(...s.at),s.yaw+angle);
    }
  }
  function siteExterior(h,i,L,upland,climate,seed,front,add) {
    if(L.cold>.5) add('lena',front(h.w/2+.65,0),{yaw:h.yaw+PI/2});
    if(upland && i%2===0) add('tree',front(h.w/2+2.5,2),{tipo:'pino',h:4.8,seed:seed+i});
    if(climate==='arido' && i%5===0) add('pozo',front(h.w/2+1.5,0),{fed:'hondo',why:'Cisterna del barrio'});
  }
  // Un rectángulo o una lista con halo incluido. Tanto las áreas como las huellas
  // usan [minX,minZ,maxX,maxZ] en metros centrados. alwaysLoaded guarda índices originales.
  function selectSiteThings(spec, bounds, footprintOf) {
    if (!Array.isArray(spec?.things) || typeof footprintOf !== 'function')
      throw new TypeError('Se requieren spec.things y footprintOf');
    const finiteBox = box => Array.isArray(box) && box.length === 4 &&
      [0,1,2,3].every(i => Object.hasOwn(box, i) && Number.isFinite(box[i]));
    const areas = finiteBox(bounds) ? [bounds] : bounds;
    if (!Array.isArray(areas) || !areas.length) throw new TypeError('Faltan áreas activas');
    for (const area of areas) {
      if (!finiteBox(area) || area[0] >= area[2] || area[1] >= area[3])
        throw new TypeError('Área activa inválida');
    }

    const things = [], indices = [], alwaysLoaded = [];
    spec.things.forEach((thing, index) => {
      const box = footprintOf(thing, index);
      if (!finiteBox(box) || box[0] > box[2] || box[1] > box[3]) {
        alwaysLoaded.push(index);
      } else if (!areas.some(([x0,z0,x1,z1]) =>
        box[0] <= x1 && box[2] >= x0 && box[1] <= z1 && box[3] >= z0)) return;
      things.push(thing);
      indices.push(index);
    });
    return {things, indices, alwaysLoaded};
  }

  // clearPad certifica el llano completo, incluida la transición, frente a agua,
  // zonas protegidas, caminos y otras huellas. La cota del piso ya está fijada.
  function localFoundationMark(input) {
    const fail = reason => ({ok:false, reason});
    try {
      const {house, land, clearPad, maxCutFillM=.35, soft=.35, maxSamples=100000} = input;
      const {x,z,w,d,yaw,y} = house;
      const {n,step,half,Y,size} = land;
      if (![x,z,w,d,yaw,y,soft,maxCutFillM].every(Number.isFinite) || w<=0 || d<=0 ||
          soft<=0 || soft>.35 || maxCutFillM<0 || maxCutFillM>.35 ||
          !Number.isSafeInteger(maxSamples) || maxSamples<1 || typeof clearPad!=='function') return fail('invalid-input');
      if (!Number.isFinite(half) || half<=0 || half*2>512 || (size!==undefined && size!==half*2) ||
          !Number.isFinite(step) || step<.5 || step>512 || n!==Math.ceil(2*half/step)+1 ||
          !(Y instanceof Float32Array || Y instanceof Float64Array || Array.isArray(Y)) ||
          Y.length!==n*n) return fail('invalid-grid');

      // Un paso proyectado en cada eje cubre los vértices de los triángulos bajo la casa.
      const c=cos(yaw), s=sin(yaw), halo=step*(abs(c)+abs(s));
      const mark={kind:'llano', x,z,yaw, w:w+.16+2*halo, d:d+.16+2*halo, y:y-.10, soft};
      const rx=abs(c)*mark.w/2+abs(s)*mark.d/2+soft;
      const rz=abs(s)*mark.w/2+abs(c)*mark.d/2+soft;
      if (abs(x)+rx>half || abs(z)+rz>half) return fail('outside-grid');

      const i0=Math.ceil((x-rx+half)/step), i1=floor((x+rx+half)/step);
      const j0=Math.ceil((z-rz+half)/step), j1=floor((z+rz+half)/step);
      if ((i1-i0+1)*(j1-j0+1)>maxSamples) return fail('sample-limit');
      if (clearPad({...mark})!==true) return fail('blocked');

      let peak=0, samples=0;
      for (let j=j0; j<=j1; j++) for (let i=i0; i<=i1; i++) {
        const a=i*step-half-x, b=j*step-half-z;
        const u=abs(a*c-b*s)-mark.w/2, v=abs(a*s+b*c)-mark.d/2;
        const dist=hypot(max(0,u),max(0,v));
        if (dist>=soft) continue;
        const height=Y[j*n+i];
        if (!Number.isFinite(height)) return fail('invalid-height');
        const t=dist/soft, k=1-t*t*(3-2*t);
        const delta=abs((mark.y-height)*k);
        if (!Number.isFinite(delta) || delta>maxCutFillM) return fail('cut-fill');
        peak=max(peak,delta);
        samples++;
      }
      if (!samples) return fail('empty');
      return {ok:true, reason:'ok', mark, maxCutFillM:peak, samples};
    } catch {
      return fail('invalid-input');
    }
  }

  // Metros locales [minX,maxX,minZ,maxZ]. El selector gira la caja una sola vez.
  // Sin índice se reserva la unión de las variantes posibles antes de asignar solares.
  function siteFootprint(node,plan,Lugar,service,options={}) {
    const {graph=true,index,type,compact}=options;
    if(compact || node.waterIds?.length || plan.geometry?.water?.length || !Lugar?.place ||
       !['home','posada','tienda','almacen','cuartel','herreria','gremio','aduana'].includes(service) ||
       (index!==undefined && (!Number.isSafeInteger(index) || index<0))) return null;
    const {temperatureC,materials,climate}=plan.environment;
    const {zone,upland,seed}=siteParams(node,plan);
    const L=logic(temperatureC), Z=ZONES[zone];
    const huesar=graph && node.id==='PB-JAU3' && JSON.parse(plan.key)[0]==='eirden';
    const types=service==='home' && type===undefined ? ['residencial','noble'] : [type];
    // homePlan se repite cada cuatro solares y la cisterna cada cinco.
    const period=climate==='arido'?20:4;
    const indices=index===undefined?Array.from({length:period},(_,i)=>i):[index];
    const box=[Infinity,-Infinity,Infinity,-Infinity];
    for(const district of types) for(const i of indices) {
      const lot={x:0,z:0,yaw:0,type:district,service:service==='home'?undefined:service};
      const h=siteHouse(lot,i,huesar,L,Z,materials);
      const {things,add}=siteParts(upland);
      things.push(h);
      if(service==='herreria') smithYard(h,graph,add);
      if(service==='cuartel' && graph) barracksYard(h,add);
      siteExterior(h,i,L,upland,climate,seed,(x,z)=>[x,z],add);
      const {space}=Lugar.place({things,land:{wave:0},city:true,shops:{[service]:{}}});
      let found=false;
      for(const s of space.all) {
        if(s.ghost || s.hidden) continue;
        found=true;
        box[0]=Math.min(box[0],s.lo[0]);
        box[1]=Math.max(box[1],s.hi[0]);
        box[2]=Math.min(box[2],s.lo[2]);
        box[3]=Math.max(box[3],s.hi[2]);
      }
      if(!found) return null;
    }
    return box.every(Number.isFinite)?box:null;
  }
  // Metros centrados. El disco completo debe librar edificios, calles y puertas.
  function gardenKit(reservation, scale, {zone, seed = 1, clearFootprint, border = false, heightAt} = {}) {
    const empty = reason => ({props: [], marks: [], reason});
    const {id, type, position, polygon, boundsMeters: bounds, areaM2, entry, access} = reservation?.garden || {};
    const dense = (a, n) => Array.isArray(a) && a.length === n && Array.from(a).every((_, i) => Object.hasOwn(a, i));
    const point = p => dense(p, 2) && p.every(v => Number.isFinite(v) && v >= 0 && v <= 1);
    if (reservation?.ok !== true || type !== 'jardin' || typeof id !== 'string' || !id.trim()) return empty('invalid_reservation');
    if (!zones.includes(zone) || !Number.isFinite(seed) || !Number.isFinite(scale) || scale <= 0) return empty('invalid_options');
    if (typeof clearFootprint !== 'function') return empty('missing_clearFootprint');
    if (!dense(polygon, 4) || !polygon.every(point) || !point(position) || !point(entry)) return empty('invalid_geometry');
    if (!point(access?.point) || access.widthMeters !== 2 || !Number.isInteger(access.link) || access.link < 0) return empty('invalid_access');
    const meters = p => p.map(v => (v - .5) * scale), near = (a,b) => abs(a-b) < 1e-6;
    const [cx,cz] = meters(position), [ax,az] = meters(access.point), [ux,uz] = meters(entry), half = [256,324,400].includes(areaM2) ? Math.sqrt(areaM2) / 2 : 0;
    if (!half || !dense(bounds,4) || ![cx-half,cz-half,cx+half,cz+half].every((v,i) => Number.isFinite(bounds[i]) && near(v,bounds[i]))) return empty('invalid_bounds');
    const ring = polygon.map(meters);
    const corners = ring.map(([x,z]) => [x-cx,z-cz]);
    if (new Set(corners.map(([x,z]) => 2 * (z > 0) + (x > 0))).size !== 4) return empty('invalid_square');
    if (corners.some(([x,z],i) => !near(abs(x),half) || !near(abs(z),half) || !near(hypot(x-corners[(i+1)%4][0],z-corners[(i+1)%4][1]),2*half))) return empty('invalid_square');
    const dx = ux-cx, dz = uz-cz, len = hypot(dx,dz);
    if (!near(max(abs(dx),abs(dz)),half) || !near(min(abs(dx),abs(dz)),0)) return empty('invalid_entry');
    if (max(abs(ax-cx),abs(az-cz)) <= half + 1e-6) return empty('invalid_access');
    const ex = dx/len, ez = dz/len, corridor = [[ax,az],[ux,uz],[cx,cz]];
    const props = [4,-4].map(d => ({kind:'banca', w:1.5, x:cx-d*ez, z:cz+d*ex, yaw:atan2(d*ez,-d*ex)}));
    props.push({kind:'tree', tipo:ZONES[zone].tree, h:4.8, seed, x:cx-4.8*ex, z:cz-4.8*ez});
    const disks = props.map(({x,z,kind}) => ({x,z,kind,zoneId:id,r:(kind === 'tree' ? 2.4 : 1.2) + .6}));
    for (const [i,{x,z,r}] of disks.entries()) {
      if (toLine([...ring,ring[0]],x,z) < r || toLine(corridor,x,z) <= r+1) return empty('blocked_access');
      if (disks.slice(0,i).some(p => hypot(x-p.x,z-p.z) <= r+p.r)) return empty('overlap');
    }
    try {
      if (!disks.every(disk => clearFootprint(disk) === true)) return empty('blocked_footprint');
    } catch { return empty('clearance_error'); }
    const side = (x,z,d) => [max(bounds[0],min(bounds[2],x-d*ez)), max(bounds[1],min(bounds[3],z+d*ex))];
    const strip = [side(ux,uz,1), side(ux,uz,-1), side(cx,cz,-1), side(cx,cz,1)];
    const marks = [{kind:'superficie_poligono', material:'tierra', rings:[strip]}];
    function borderWalls() {
      const walls = [], t = .35, r = hypot(1,t/2) + .6;
      const at = (d, offset = 0) => [ux-(2+offset)*ex-d*ez, uz-(2+offset)*ez+d*ex];
      for (const d of [3.5,-3.5]) {
        const [x,z] = at(d);
        if (max(abs(x-cx),abs(z-cz)) + r > half || toLine(corridor,x,z) <= r+1) return [];
        if (disks.some(p => hypot(x-p.x,z-p.z) <= r+p.r)) return [];
        const disk = {x,z,kind:'muralla',zoneId:id,r};
        if (clearFootprint({...disk}) !== true) return [];
        disks.push(disk);
        let low = Infinity, high = -Infinity;
        for (let u = -1; u <= 1; u += .25) {
          for (const offset of [-t/2,0,t/2]) {
            const y = heightAt(...at(d+u,offset));
            if (!Number.isFinite(y)) return [];
            low = min(low,y);
            high = max(high,y);
          }
        }
        if (high > low + .15) return [];
        walls.push({kind:'muralla', a:at(d-1), b:at(d+1), y:low-.05, h:.5, t, crown:0, plain:true});
      }
      return walls;
    }
    if (border === true && typeof heightAt === 'function') {
      try { props.push(...borderWalls()); } catch { /* Conservar el jardín sin borde. */ }
    }
    return {props, marks, reason: null};
  }
  // clearFootprint({x,z,r,zoneId,kind}) incluye en r la holgura solicitada.
  function zoneKits(zones, {seed, zone, clearFootprint, clearance = .6, clustered = false, natureTerrain} = {}) {
    const props = [], marks = [], placed = [], paths = [];
    const empty = reason => ({props: [], marks: [], reason});
    if (typeof clearFootprint !== 'function') return empty('missing_clearFootprint');
    if (!Number.isFinite(clearance) || clearance < 0) return empty('invalid_clearance');
    if (!Array.isArray(zones) || seed == null || !Object.hasOwn(ZONES, zone)) return empty('missing_zone_data');

    const dense = a => Array.isArray(a) && Array.from(a).every((_, i) => Object.hasOwn(a, i));
    const point = p => dense(p) && p.length === 2 && p.every(Number.isFinite);
    if (!dense(zones) || zones.some(area => !area || typeof area !== 'object')) return empty('missing_zone_data');
    const kits = {huerto: 2.1, arboleda: 2.4, plaza: 3.5, plaza_tierra: 3.5, paso: 1.8};
    // Las 49 muestras de agua y pendiente no prueban continuidad ni descartan agua entre puntos.
    function terrainFits(kind, x, z, r) {
      if (kind !== 'arboleda' || natureTerrain === undefined) return true;
      try {
        const {biome, sampler} = natureTerrain;
        if (biome !== 'bosque' && biome !== 'colinas') return false;
        if (natureTerrain.clearDisk({x, z, r}) !== true) return false;
        for (let ring = 0; ring <= 3; ring++) {
          const distance = r * (ring / 3), samples = max(1, 8 * ring);
          for (let i = 0; i < samples; i++) {
            const angle = i * 2 * PI / samples;
            const px = x + distance * cos(angle), pz = z + distance * sin(angle);
            if (!Number.isFinite(px) || !Number.isFinite(pz) || sampler.water(px, pz) !== -Infinity) return false;
            const {y, n} = sampler.ground(px, pz);
            if (!Number.isFinite(y) || !Number.isFinite(n[0]) || !Number.isFinite(n[1]) ||
                !Number.isFinite(n[2]) || n[1] < .96 || n[1] > 1) return false;
          }
        }
        return true;
      } catch {
        return false;
      }
    }
    // También se protege el acceso de las reservas y de las zonas vecinas.
    for (const area of zones) {
      if (!area.access && area.accessVerified !== true) continue;
      const accesses = Array.isArray(area.access) ? area.access : [area.access];
      if (!dense(accesses)) return empty('missing_access_geometry');
      for (const access of accesses) {
        const {entry, at, path = []} = access || {};
        if (!point(entry) || !point(at) || !dense(path) || !path.every(point)) return empty('missing_access_geometry');
        if (path.length) {
          const same = (a,b) => hypot(a[0]-b[0], a[1]-b[1]) < 1e-6;
          if (path.length < 2 || !(same(path[0],entry) || same(path[path.length-1],entry)) || !path.some(p=>same(p,at))) return empty('missing_access_geometry');
        }
        paths.push(path.length ? path : [entry, at]);
      }
    }

    // El centro y la distancia a cada arista bastan incluso con concavidades e islas interiores.
    function fits(rings, x, z, r, wantInside = true) {
      let inside = false;
      for (const ring of rings) {
        if (toLine([...ring, ring[0]], x, z) <= r) return false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [a,b] = ring[i], [c,d] = ring[j];
          if ((b > z) !== (d > z) && x < a + (c-a)*(z-b)/(d-b)) inside = !inside;
        }
      }
      return inside === wantInside;
    }

    const plazas = clustered === true ? zones.filter(a => a.kind === 'plaza' || a.kind === 'plaza_tierra') : [];
    const groups = [];
    const validRings = rings => dense(rings) && rings.length && rings.every(ring => dense(ring) && ring.length >= 3 && ring.every(point));
    if (plazas.some(a => !validRings(a.rings))) return empty('missing_zone_geometry');
    for (const {id, kind, rings, accessVerified, access} of zones) {
      if (!Object.hasOwn(kits, kind) || accessVerified !== true) continue;
      if (kind === 'paso') continue; // los pasos se materializan desde el grafo peatonal, no como props aislados
      if (!access || Array.isArray(access) && !access.length) return empty('missing_access_geometry');
      if (id == null || !validRings(rings)) return empty('missing_zone_geometry');
      const random = dice(JSON.stringify([seed, id]));
      const xs = rings[0].map(p => p[0]), zs = rings[0].map(p => p[1]);
      const left = min(...xs), right = max(...xs), top = min(...zs), bottom = max(...zs);
      const radius = kits[kind], r = radius + clearance;
      const nature = kind === 'huerto' || kind === 'arboleda';
      const count = nature ? min(12, 1 + floor((right-left)*(bottom-top)/(12*r*r))) : 1;
      // Reservar primero todos los puntos legacy, incluso los de zonas posteriores.
      const start = placed.length;
      let attempts = 0;
      for (let remaining = count; attempts < 80 && remaining; attempts++) {
        const x = random.in(left, right), z = random.in(top, bottom);
        if (!fits(rings, x, z, r) || paths.some(path => toLine(path, x, z) <= r + 1)) continue;
        if (placed.some(p => hypot(p.x-x, p.z-z) <= p.radius + r)) continue;
        let clear; try { clear = clearFootprint({x, z, r, zoneId: id, kind}); } catch { return empty('clearance_error'); }
        if (clear !== true) continue;
        if (!terrainFits(kind, x, z, r)) continue;
        placed.push({x, z, radius});
        remaining--;
        const variant = floor(random() * MOST) + 1;
        if (kind === 'huerto') props.push({kind:'surcos', x, z, w:3.2, d:2.2, siembra:zone === 'nieve' ? 'col' : 'calabaza', seed:variant});
        else if (kind === 'arboleda') props.push({kind:'tree', x, z, tipo:ZONES[zone].tree, h:4.8, seed:variant});
        else marks.push({kind:'llano', x, z, w:4, d:4, y:0, soft:.6, path:1});
      }
      if (clustered === true && nature && placed.length > start) {
        groups.push({id, kind, rings, radius, r, random, attempts, start, end:placed.length, firstProp:props.length - (placed.length - start)});
      }
    }

    const excluded = new Set();
    for (const {id, kind, rings, radius, r, random, attempts, start, end, firstProp} of groups) {
      const inPlaza = (x,z) => plazas.some(a => !fits(a.rings, x, z, r, false));
      const centers = [];
      let left = 80 - attempts;
      for (let i = start; i < end; i++) {
        const disk = placed[i], prop = props[firstProp + i - start];
        const tries = Math.ceil(left / (end - i));
        for (let j = 0; centers.length && j < tries; j++) {
          left--;
          const center = random.one(centers), angle = random() * 2 * PI;
          const distance = random.in(radius + r, 2.25 * r);
          const x = center.x + cos(angle) * distance, z = center.z + sin(angle) * distance;
          if (placed.some(p => p !== disk && hypot(p.x-x, p.z-z) <= p.radius + r)) continue;
          if (!fits(rings, x, z, r) || inPlaza(x,z) || paths.some(path => toLine(path, x, z) <= r + 1)) continue;
          let clear; try { clear = clearFootprint({x, z, r, zoneId: id, kind}); } catch { return empty('clearance_error'); }
          if (clear !== true) continue;
          if (!terrainFits(kind, x, z, r)) continue;
          disk.x = prop.x = x;
          disk.z = prop.z = z;
          break;
        }
        // Sólo se descarta un punto legacy si invade una plaza y no se pudo reubicar.
        if (inPlaza(disk.x, disk.z)) excluded.add(prop);
        else centers.push(disk);
      }
    }
    return {props:excluded.size ? props.filter(p => !excluded.has(p)) : props, marks, reason:null};
  }

  // QA en metros locales. Lugar usa -Infinity para terreno seco y entierra
  // la base un metro bajo y. Se mide cada sólido sin modificar el relieve.
  function perimeterThings(draft, options={}) {
    const fail=reason=>({ok:false,reason,things:[]});
    const {heightAt,waterAt,wallHeight=4,towerHeight=8,clearFootprint}=options??{};
    const {towerRadius:r=3,wallThickness:t=1.6,overlap=.2,minGateWidth=6}=options??{};
    if(typeof heightAt!=='function' || typeof waterAt!=='function' ||
       (clearFootprint!==undefined && typeof clearFootprint!=='function') ||
       ![wallHeight,towerHeight,r,t,overlap,minGateWidth].every(Number.isFinite) ||
       wallHeight<=2.2 || towerHeight<wallHeight || r<=0 || t<=0 || t>=2*r || overlap<0 || minGateWidth<6)
      return fail('invalid_options');

    const things=[], step=.25;
    let budget=4000000;
    function foundation(sample) {
      let low=Infinity, high=-Infinity;
      function check(x,z) {
        if(--budget<0) throw new RangeError();
        const y=heightAt(x,z);
        if(!Number.isFinite(y) || waterAt(x,z)!==-Infinity) return false;
        low=min(low,y);
        high=max(high,y);
        return high-low<=.5;
      }
      return sample(check) ? low : null;
    }
    function disk(x,z,r) {
      return foundation(check=>{
        if(!check(x,z)) return false;
        const rings=Math.ceil(r/step);
        for(let i=1;i<=rings;i++) {
          const radius=r*i/rings, count=4*Math.ceil(PI*radius/(2*step));
          for(let j=0;j<count;j++) {
            const angle=2*PI*j/count;
            if(!check(x+radius*cos(angle),z+radius*sin(angle))) return false;
          }
        }
        return true;
      });
    }
    function strip(a,b,half) {
      const dx=b[0]-a[0], dz=b[1]-a[1], length=hypot(dx,dz);
      const rows=Math.ceil(length/step), lanes=Math.ceil(half/step);
      return foundation(check=>{
        for(let i=0;i<=rows;i++) {
          const x=a[0]+dx*i/rows, z=a[1]+dz*i/rows;
          for(let j=-lanes;j<=lanes;j++) {
            const offset=half*j/lanes;
            if(!check(x-dz/length*offset,z+dx/length*offset)) return false;
          }
        }
        return true;
      });
    }
    const eps=1e-7, base=r+.55, reach=Math.sqrt(r*r-(t/2)**2)-overlap;
    const pair=p=>Array.isArray(p) && p.length===2 && Object.hasOwn(p,0) && Object.hasOwn(p,1);
    const point=p=>pair(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);
    const segment=s=>pair(s) && point(s[0]) && point(s[1]);
    const dist=(a,b)=>hypot(b[0]-a[0],b[1]-a[1]);
    const {towers,walls}=draft??{};
    const multi=Object.hasOwn(draft??{},'gates');
    const gates=multi ? draft.gates : [draft?.gate];
    if(draft?.ok!==true || draft.reason!==null || !Number.isFinite(reach) || reach<=0 ||
       !Number.isFinite(draft.reach) || abs(draft.reach-reach)>eps ||
       multi===Object.hasOwn(draft,'gate') || !Array.isArray(gates) || gates.length<1 || gates.length>2 ||
       !Array.isArray(towers) || towers.length<3 || towers.length>64+2*gates.length ||
       !Array.isArray(walls) || walls.length!==towers.length-gates.length)
      return fail('invalid_draft');
    const dense=(list,valid)=>[...list].every((v,i)=>Object.hasOwn(list,i) && valid(v));
    if(!dense(towers,point) || !dense(walls,segment) ||
       !dense(gates,g=>point(g?.position) && segment(g.ends) && Number.isFinite(g.width) &&
         (!multi || pair(g.towerIndices)))) return fail('invalid_draft');
    if(multi && new Set(gates.flatMap(g=>g.towerIndices)).size!==2*gates.length)
      return fail('invalid_gate');
    for(const {ends:[left,right],width,position} of gates) {
      if(width+eps<minGateWidth+1.1 || abs(dist(left,right)-width)>eps ||
         dist(position,[lerp(left[0],right[0],.5),lerp(left[1],right[1],.5)])>eps)
        return fail('invalid_gate');
    }
    for(const [i,p] of towers.entries()) {
      if(towers.slice(i+1).some(q=>dist(p,q)<=2*base)) return fail('tower_overlap');
    }

    // Las puertas completan el ciclo. Cada extremo debe apuntar a su única torre.
    const neighbors=towers.map(()=>new Set()), spans=[];
    function connect([a,b],offset,indices) {
      const length=dist(a,b);
      if(!Number.isFinite(length) || length<=eps) return false;
      const ux=(b[0]-a[0])/length, uz=(b[1]-a[1])/length;
      function owner(p,sign) {
        const matches=towers.filter(q=>abs(dist(p,q)-offset)<=eps);
        if(matches.length!==1) return null;
        const q=matches[0];
        return hypot(q[0]-p[0]-sign*offset*ux,q[1]-p[1]-sign*offset*uz)<=eps ? q : null;
      }
      const start=owner(a,-1), end=owner(b,1);
      if(!start || !end || start===end) return false;
      const i=towers.indexOf(start), j=towers.indexOf(end);
      if(indices && (indices[0]!==i || indices[1]!==j)) return false;
      if(neighbors[i].has(j)) return false;
      neighbors[i].add(j);
      neighbors[j].add(i);
      for(const p of towers) {
        if(p===start || p===end) continue;
        const along=max(0,min(length,(p[0]-a[0])*ux+(p[1]-a[1])*uz));
        if(hypot(p[0]-a[0]-along*ux,p[1]-a[1]-along*uz)<=base+t/2) return false;
      }
      // Proyectar ambos rectángulos sobre sus ejes para detectar cruces y solapes.
      const span={a,b,length,ux,uz};
      function separated(p,q) {
        const dx=q.a[0]-p.a[0]+(q.length*q.ux-p.length*p.ux)/2;
        const dz=q.a[1]-p.a[1]+(q.length*q.uz-p.length*p.uz)/2;
        const cosine=abs(p.ux*q.ux+p.uz*q.uz), sine=abs(p.ux*q.uz-p.uz*q.ux);
        return 2*abs(dx*p.ux+dz*p.uz)>p.length+q.length*cosine+t*sine ||
          2*abs(dz*p.ux-dx*p.uz)>t*(1+cosine)+q.length*sine;
      }
      if(spans.some(s=>!separated(s,span) && !separated(span,s))) return false;
      spans.push(span);
      return dist(start,end);
    }
    const gateClearMetersByGate=[];
    for(const gate of gates) {
      const gateDistance=connect(gate.ends,r,multi ? gate.towerIndices : undefined);
      if(!gateDistance) return fail('invalid_gate');
      const clear=gateDistance-2*base;
      if(clear+eps<minGateWidth) return fail('narrow_gate');
      gateClearMetersByGate.push(clear);
    }
    const gateClearMeters=Math.min(...gateClearMetersByGate);
    if(!walls.every(w=>connect(w,reach)) || neighbors.some(s=>s.size!==2)) return fail('invalid_wall');
    const seen=new Set([0]);
    for(const i of seen) for(const j of neighbors[i]) seen.add(j);
    if(seen.size!==towers.length) return fail('disconnected');

    try {
      for(const [x,z] of towers) {
        const y=disk(x,z,base);
        if(y===null) return fail('unsafe_tower');
        if(clearFootprint && clearFootprint({kind:'torre',x,z,r:base})!==true) return fail('blocked_footprint');
        things.push({kind:'torre',x,z,y,r,h:towerHeight,n:16,roof:null});
      }
      for(const {a:start,b:end,length,ux,uz} of spans.slice(gates.length)) {
        const count=Math.ceil((length-.02)/17.98) || 1;
        const at=d=>[start[0]+ux*d,start[1]+uz*d];
        for(let i=0;i<count;i++) {
          const a=i ? at(length*i/count-.01) : [...start];
          const b=i+1<count ? at(length*(i+1)/count+.01) : [...end];
          const y=strip(a,b,t/2);
          if(y===null) return fail('unsafe_wall');
          if(clearFootprint && clearFootprint({kind:'muralla',a:[...a],b:[...b],t})!==true) return fail('blocked_footprint');
          things.push({kind:'muralla',a,b,y,h:wallHeight,t,crown:0,plain:true});
        }
      }
      return {ok:true,reason:null,things,gateClearMeters,...(multi ? {gateClearMetersByGate} : {})};
    } catch {
      return fail(budget<0?'sample_limit':'terrain_error');
    }
  }

  // El DTO sólo referencia el recinto ya construido. Comprobar en metros, con los
  // accesos y exteriores definitivos, antes de añadir sólidos a la escena.
  function siteTowers(plan, {project,segments,contains}, things, marks, exits, roof) {
    const {geometry:g,scale,key,buildings}=plan, d=g.defenses;
    const point=p=>Array.isArray(p) && p.length===2 && [...p].every(v=>Number.isFinite(v) && v>=0 && v<=1);
    const positive=v=>Number.isFinite(v) && v>0;
    const same=(a,b)=>point(a) && point(b) && a[0]===b[0] && a[1]===b[1];
    const to=p=>p.map(v=>(v-.5)*scale);
    if(d?.ok!==true || d.type!=='pueblo' || d.reason!==null || g.blocked || !positive(scale) ||
       !Array.isArray(d.towers) || !Array.isArray(d.walls) || !Array.isArray(d.gates) ||
       !g.walls.length || !g.gates.length || d.walls.length!==g.walls.length || d.gates.length!==g.gates.length ||
       !g.gates.every((gate,i)=>same(gate.position,d.gates[i]?.position))) return;

    const edges=[];
    for(const [i,wall] of g.walls.entries()) {
      const copy=d.walls[i]?.points;
      if(!Array.isArray(copy) || copy.length!==wall.points.length || copy.length<2 ||
         !wall.points.every((p,j)=>same(p,copy[j]))) return;
      for(const [a,b] of segments(wall.points.map(to))) {
        if(!hypot(a[0]-b[0],a[1]-b[1])) return;
        edges.push({a,b,i});
      }
    }
    const roads=marks.filter(m=>m.kind==='camino' || m.kind==='rio');
    const graph=g.roadGraph;
    if(graph) {
      if(!Array.isArray(graph.links) || !graph.links.length || !Array.isArray(graph.points) ||
         !Array.isArray(graph.main) || graph.main.length<2) return;
      for(const [i,link] of graph.links.entries()) {
        if(!Array.isArray(link) || link.length!==2 || !link.every(j=>Number.isInteger(j) && point(graph.points[j]))) return;
        roads.push({points:link.map(j=>to(graph.points[j])),w:i<graph.main.length-1?graph.widthMain:graph.widthBranch});
      }
    }
    for(const e of exits) roads.push({points:[e.inside,e.at],w:e.width});
    for(const b of g.bridges) roads.push({points:b.points.map(to),w:max(3,b.width??3)});
    if(roads.some(r=>!positive(r.w) || r.points.length<2 || !r.points.flat().every(Number.isFinite)) ||
       buildings.some(l=>!point(l.position) || !positive(l.radius) || (l.access && !point(l.access.point))) ||
       g.water.some(w=>w.polygon.length<3 || !w.polygon.every(point)) ||
       g.landmarks.some(l=>!point(l.position) || !positive(l.radius??1))) return;

    // La base de Lugar sobresale .55 m. Reservar los 4 m del planner más 1 m de margen.
    const clearance=3, seen=new Set();
    for(const t of d.towers) {
      if(t?.type!=='decorative' || t.heightMeters!==5 || !point(t.position) ||
         !Number.isSafeInteger(t.wallIndex) || !g.walls[t.wallIndex] || typeof t.id!=='string') continue;
      const prefix='torre:'+key+':'+t.wallIndex+':';
      const index=Number(t.id.slice(prefix.length));
      if(!Number.isSafeInteger(index) || index<0 || t.id!==prefix+index || seen.has(t.id)) continue;
      const p=to(t.position), [x,z]=p;
      const near=(q,r)=>hypot(x-q[0],z-q[1])<=clearance+r;
      const touches=(points,r)=>segments(points).some(([a,b])=>project(p,a,b).d<=clearance+r);
      const contacts=edges.filter(e=>project(p,e.a,e.b).d<=clearance+1);
      if(contacts.length!==1 || contacts[0].i!==t.wallIndex ||
         project(p,contacts[0].a,contacts[0].b).d>1e-7 ||
         near(contacts[0].a,1) || near(contacts[0].b,1)) continue;
      if(g.gates.some(gate=>near(to(gate.position),6.7)) ||
         roads.some(r=>touches(r.points,r.w/2)) ||
         buildings.some(l=>near(to(l.position),l.radius*scale) ||
           (l.access && touches([to(l.position),to(l.access.point)],1.5))) ||
         g.landmarks.some(l=>near(to(l.position),max(6,l.radius??0))) ||
         marks.some(m=>m.kind==='llano' && near([m.x,m.z],hypot(m.w,m.d)/2))) continue;
      if(g.water.some(w=>{
        const ring=w.polygon.map(to);
        return contains(ring,p) || touches([...ring,ring[0]],0);
      })) continue;
      const footprint=lotAt(x,z,0,[-clearance,clearance,-clearance,clearance]);
      if(things.some(o=>{
        if(o.kind==='muralla') return o.plain && project(p,o.a,o.b).d<=clearance+o.t/2;
        if(o.kind==='casa') return !apart(footprint,lotAt(o.x,o.z,o.yaw,[-o.w/2,o.w/2,-o.d/2,o.d/2]),1);
        return near([o.x,o.z],max(3,o.r??0));
      })) continue;
      seen.add(t.id);
      things.push({kind:'torre',id:t.id,x,z,y:0,r:1.45,h:t.heightMeters,roof});
    }
  }

  function fitsBarracksYard(node,plan,lot,index) {
    const {terrainLotDraft,terrainRoadDraft,geometry,buildings}=plan;
    const box=lot.footprintMeters, Lugar=globalThis.FHMundoLugar;
    if(terrainLotDraft?.reason!==null || buildings!==terrainLotDraft.buildings ||
       !geometry.roadGraph || geometry.roadGraph!==terrainRoadDraft?.graph ||
       lot.compact!==false || node.waterIds?.length || geometry.water.length ||
       !Array.isArray(box) || box.length!==4 || ![...box].every(Number.isFinite) ||
       box[0]>=box[1] || box[2]>=box[3] || typeof Lugar?.place!=='function') return false;
    const tolerance=1e-8;
    try {
      const bounds=siteFootprint(node,plan,Lugar,'cuartel',{graph:true,index,type:lot.type});
      return bounds && box[0]<=bounds[0]+tolerance && box[1]>=bounds[1]-tolerance &&
        box[2]<=bounds[2]+tolerance && box[3]>=bounds[3]-tolerance;
    } catch {
      return false;
    }
  }

  function mainRoadLinks(type,graph) {
    if(!['villa','pueblo','ciudad'].includes(type)) throw new TypeError('invalid_road_surface_type');
    const {points,main,links,widthMain,widthBranch}=graph || {};
    const index=i=>Number.isInteger(i) && i>=0 && i<points.length;
    const pair=(a,b)=>min(a,b)+':'+max(a,b);
    const invalid=()=>{throw new TypeError('invalid_road_graph');};
    if(!Array.isArray(points) || !Array.isArray(main) || main.length<2 || !Array.isArray(links) ||
       ![widthMain,widthBranch].every(w=>Number.isFinite(w) && w>0)) invalid();
    for(const p of points) if(!Array.isArray(p) || p.length!==2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) invalid();
    const chain=new Set();
    if(new Set(main).size!==main.length) invalid();
    for(const [i,v] of main.entries()) {
      if(!index(v)) invalid();
      if(i) chain.add(pair(main[i-1],v));
    }
    const seen=new Set(), principal=[];
    for(const link of links) {
      if(!Array.isArray(link) || link.length!==2 || !index(link[0]) || !index(link[1]) || link[0]===link[1]) invalid();
      const key=pair(...link);
      if(seen.has(key)) invalid();
      seen.add(key);
      principal.push(chain.has(key));
    }
    for(const key of chain) if(!seen.has(key)) invalid();
    return principal;
  }

  function worldSite(node, waters, sessionKey, plan, api) {
    if (plan.cacheKey==='graph-area-market-v1:'+plan.key &&
        (!Array.isArray(waters) || waters.length || !marketScope(node,plan))) {
      throw new TypeError('invalid_market_reservation');
    }
    // plan.key conserva la semilla. El prefijo separa las variantes de las claves JSON originales.
    const {cacheKey} = plan;
    if (cacheKey != null && (typeof cacheKey !== 'string' || !cacheKey.trim())) throw new TypeError('cacheKey debe ser una cadena no vacía');
    const siteKey = cacheKey == null ? plan.key : 'variant:' + JSON.stringify([plan.key, cacheKey]);
    const pilot=plan.geometry.defenses!==undefined && node.type==='pueblo' &&
      plan.key===JSON.stringify(['eirden',node.id,node.variantSeed??null,plan.environment.climate,plan.environment.elevation,
        node.cityLayoutId??null,node.biome??null,node.type,node.population??null,false]);
    // La clave sobrevive a JSON, pero la identidad de los borradores se pierde.
    const roadSurface=plan.geometry.roadSurfaceProfile;
    // La clave del plan no incluye la política de pintura.
    const hasPolicy=roadSurface!=null && 'policy' in Object(roadSurface);
    const cacheable=!hasPolicy && !pilot && !(plan.geometry.roadGraph && plan.buildings.some(lot=>lot.service==='cuartel'));
    if (cacheable && localSites.has(siteKey)) return localSites.get(siteKey);
    const {contains,project,segments}=api;
    const [worldId] = JSON.parse(plan.key);
    const displayName = worldSiteName(node, worldId);
    const {scale,geometry,environment,buildings} = plan;
    const graph=!geometry.blocked && buildings.every(lot=>lot.access) && geometry.roadGraph;
    let principal=null;
    if(hasPolicy) {
      if(typeof roadSurface!=='object' || Array.isArray(roadSurface) || !Object.hasOwn(roadSurface,'policy') || roadSurface.policy!=='hierarchy-v1')
        throw new TypeError('invalid_road_surface_policy');
      principal=mainRoadLinks(node.type,graph);
    }
    const {climate,temperatureC,traits,materials} = environment;
    const draft=siteDraft(node,plan);
    const {zone,cold,upland,seed,base,land} = draft;
    const Z=ZONES[zone], L=logic(temperatureC), to=p=>p.map(v=>(v-.5)*scale);
    const {things,marks,spots,signs,add,sign,point,flat}=siteParts(upland);
    const people=[], shops={}, homes=[], points=[], links=[], waterSites=[];
    let yardReady=false;
    const huesar=worldId==='eirden' && node.id==='PB-JAU3' && graph;
    const plazaCenter=!huesar && graph?.plazaCenter;
    const indexOf=p=>{
      const i=graph?points.findIndex(q=>hypot(q[0]-p[0],q[1]-p[1])<1e-7):-1;
      return i<0?points.push(p)-1:i;
    };
    const mainStone=graph && roadSurface && Number.isFinite(roadSurface.mainStoneCenterWidth) && roadSurface.mainStoneCenterWidth>0 && roadSurface.mainStoneCenterWidth<=graph.widthMain ? roadSurface.mainStoneCenterWidth : null;
    const path=(a,b,w=2.1,surface=null)=>{
      const from=indexOf(a), end=indexOf(b);
      if(from===end) return;
      marks.push({kind:'camino',points:[points[from],points[end]],w,...surface});
      links.push([from,end]);
    };
    if(graph) {
      const nodes=graph.points.map(to);
      // Las dos aceras pueden compartir la misma proyección sobre el eje.
      for(const [i,[from,end]] of graph.links.entries()) {
        const a=nodes[from], b=nodes[end], width=i<graph.main.length-1?graph.widthMain:graph.widthBranch;
        const cuts=buildings.filter(lot=>lot.access.link===i).map(lot=>to(lot.access.point));
        cuts.sort((p,q)=>project(p,a,b).t-project(q,a,b).t);
        // Solo cambia la pintura. El ancho físico conserva el orden original de links.
        let surface=null;
        if(principal) {
          if(node.type==='ciudad') surface={stone:true};
          else if(node.type==='pueblo' && principal[i]) surface={stoneCenterWidth:min(2.5,width/2)};
        } else if(i<graph.main.length-1 && mainStone) surface={stoneCenterWidth:mainStone};
        for(const [start,finish] of segments([a,...cuts,b])) path(start,finish,width,surface);
      }
      if(!plazaCenter) {
        const [x,z]=nodes[graph.plaza];
        marks.push({kind:'llano',x,z,w:10,d:10,y:0,soft:.6,path:1,stone:true});
      }
    }
    const polygons=geometry.water.map(w=>({
      ...w,kind:'agua_poligono',polygon:w.polygon.map(to),level:-.55,deep:w.type==='costa'?4:2.7,speed:w.type==='rio'?.25:.02
    }));
    marks.push(...polygons);
    const wet=p=>polygons.some(w=>contains(w.polygon,p));
    const obstacles=siteObstacles(node,plan,api,{draft,huesar});
    if (obstacles.marketAccess) {
      if (!graph) throw new TypeError('invalid_market_reservation');
      for (const access of obstacles.marketAccess) path(to(access.from),to(access.to),2);
    }
    if(plazaCenter) {
      const [x,z]=to(plazaCenter);
      const plaza=obstacles.marks.find(m=>m.kind==='llano' && m.w===10 && m.d===10 && hypot(m.x-x,m.z-z)<1e-7);
      if(plaza) Object.assign(plaza,{soft:.6,path:1,stone:true});
      else marks.push({kind:'llano',x,z,w:10,d:10,y:0,soft:.6,path:1,stone:true});
    }
    const {gates}=obstacles;
    things.push(...obstacles.things);
    marks.push(...obstacles.marks);
    Object.assign(spots,obstacles.spots);
    signs.push(...obstacles.signs);
    const labels={posada:'Posada',tienda:'Tienda',almacen:'Almacén',cuartel:'Cuartel',gremio:'Gremio',aduana:'Aduana',
      herreria:plan.smith==='city_swordsmith'?'Espadero':'Herrería'};
    const lotIndices=new Set();
    for(const [localIndex,lot] of buildings.entries()) {
      const i=lot.globalIndex===undefined?localIndex:lot.globalIndex;
      if(!Number.isSafeInteger(i) || i<0) throw new RangeError('globalIndex inválido en lote '+localIndex);
      if(lotIndices.has(i)) throw new Error('Índice de lote duplicado: '+i);
      lotIndices.add(i);
      const at=to(lot.position), [x,z]=at;
      // Los solares estrechos usan casetas sólidas sin interiores ni servicios.
      if(lot.compact) {
        add('muralla',at,{a:[x-1.7,z],b:[x+1.7,z],y:0,h:2.1,t:2.4,plain:true});
        continue;
      }
      const h=siteHouse({...lot,x,z,pueblo:node.id},i,huesar,L,Z,materials);
      const {id}=h;
      things.push(h);
      flat(at,h.w+.8,h.d+1.4,h.yaw);
      const front=(u,v)=>{ const [a,b]=turn(u,v,h.yaw);return [x+a,z+b]; };
      const street=graph?to(lot.access.point):front(0,h.d/2+2.8);
      path(front(0,h.d/2+1.25),street);
      homes.push({id,at:street,district:lot.district});
      if (lot.service) {
        sign(labels[id],point(id,street));
        if(base.shops[id]) shops[id]={...base.shops[id],name:labels[id]+' de '+displayName};
        if(id==='almacen') for(const [key,dx] of [['descarga',0],['descarga.b',-1.8],['descarga.c',1.8]]) point(key,front(dx,h.d/2+2.2));
        if(id==='herreria') smithYard(h,graph,add,point);
        if(id==='cuartel' && graph && fitsBarracksYard(node,plan,lot,i)) {
          barracksYard(h,add,point);
          yardReady=!!(spots.patio && spots['patio.2']);
        }
      }
      siteExterior(h,i,L,upland,climate,seed,front,add);
    }
    for(const [i,district] of geometry.districts.entries()) {
      const home=homes.find(h=>h.district===i);
      if(home) sign(district.name,home.at);
    }
    for(const p of base.people) {
      const home=homes.find(h=>h.id===p.home);
      if(!home || people.length>=plan.count) continue;
      const person={...p,at:home.at,...(p.id==='herreria' && plan.smith==='city_swordsmith' && {oficio:'Espadero',name:'Espadero de '+displayName})};
      if(yardReady && (p.id==='guardia-noche' || p.id==='guardia-ronda')) {
        const [training]=Rutina.day([p.id==='guardia-noche'?'16:00 entrena patio':'18:10 entrena patio.2']);
        person.day=p.day.map(e=>e.at===training.at && e.act==='platica' && e.where==='plaza' ? training : e);
      }
      people.push(person);
    }
    const roles={puerto:'Pescador',militar:'Guardia',artesanal:'Artesano',mercado:'Mercader',
      noble:'Vecino',residencial:node.type==='villa'?'Labrador':'Vecino'};
    const spawn=homes.find(h=>h.id==='posada')?.at||homes[0]?.at||gates[0]?.at||[0,0];
    for(let i=people.length;i<plan.count;i++) {
      const home=homes[i%homes.length], type=geometry.districts[home?.district]?.type||'residencial', oficio=roles[type], fem=i%2===1;
      const p={id:'vecino-local-'+i,seed:seed+i,name:(fem?FEM:MASC)[i%FEM.length]+' '+(i+1),
        oficio,fem,body:fem?'fem':'masc',at:home?.at||spawn,home:home?.id,beingId:type==='militar'?'guard':'commoner',
        day:d('7:30 come casa','9:00 platica casa','15:00 descansa casa','21:30 duerme')};
      Soul.attach(p,{give:{bond:'pueblo'}});
      people.push(p);
    }
    if(plan.cacheKey==='graph-area-market-v1:'+plan.key) {
      const stands=['puesto.mercado.1','puesto.mercado.2','puesto.mercado.3'];
      const locations=new Set(), reserved=new Set();
      for(const name of stands) {
        for(const key of [name,name+'.frente']) {
          const spot=spots[key], at=spot?.at;
          if(!Object.hasOwn(spots,key) || !Array.isArray(at) || at.length!==2 ||
              !Number.isFinite(at[0]) || !Number.isFinite(at[1]) || !Number.isFinite(spot.yaw) ||
              locations.has(at.join(','))) throw new TypeError('invalid_market_spots');
          reserved.add(key);
          locations.add(at.join(','));
        }
      }
      const ids=new Set(), merchants=[];
      for(const p of people) {
        if(!p.id || ids.has(p.id) || p.day.some(e=>reserved.has(e.where))) {
          throw new TypeError('invalid_market_roster');
        }
        ids.add(p.id);
        if(merchants.length===stands.length || p.oficio!=='Mercader' || p.beingId!=='commoner' ||
            p.shop || p.watch || !p.home || !homes.some(h=>h.id===p.home)) continue;
        const morning=p.day.filter(e=>e.at===540);
        if(morning.length===1 && morning[0].act==='platica') merchants.push(p);
      }
      if(merchants.length!==stands.length) throw new TypeError('invalid_market_roster');
      for(const [i,p] of merchants.entries()) {
        const [shift]=Rutina.day(['9:00 vende '+stands[i]]);
        p.day=p.day.map(e=>e.at===shift.at ? shift : e);
      }
    }
    let edge=land.size/2;
    for(const [i,water] of waters.entries()) {
      const coast=['costa','mar_profundo'].includes(water.type);
      const polygon=polygons.find(w=>w.name===water.name)||polygons.find(w=>coast?['puerto','costa'].includes(w.type):w.type===water.type);
      const candidates=polygon?segments([...polygon.polygon,polygon.polygon[0]]).flatMap(([a,b])=>{
        const len=hypot(b[0]-a[0],b[1]-a[1]);
        if(len<5) return [];
        const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,normal=[-(b[1]-a[1])/len,(b[0]-a[0])/len];
        const side=contains(polygon.polygon,[x+normal[0],z+normal[1]])?1:-1;
        const shore=[x-normal[0]*side*3,z-normal[1]*side*3];
        if(wet(shore)||shore.some(v=>abs(v)>scale*.5+4)||things.some(t=>t.kind==='casa'&&hypot(t.x-shore[0],t.z-shore[1])<8)) return [];
        return [{x:x+normal[0]*side*5,z:z+normal[1]*side*5,shore}];
      }):[];
      candidates.sort((a,b)=>hypot(a.shore[0]-spawn[0],a.shore[1]-spawn[1])-hypot(b.shore[0]-spawn[0],b.shore[1]-spawn[1]));
      let site=candidates[0];
      if(!site) {
        const w=coast?19:12,z=scale/2+25+i*28,x=i%2?13:-13;
        marks.push({kind:'rio',type:water.type,w,bank:3.2,deep:coast?4:2.6,level:-.8,speed:coast?.025:.25,points:[[x-8,z],[x+8,z]]});
        site={x,z,shore:[x,z-w/2-1.5]};
        edge=max(edge,z+w/2+10);
      }
      add('herramientas',site.shore,{yaw:0,trae:['cana']});
      sign(water.name,site.shore);
      waterSites.push({id:water.id,x:site.x,z:site.z,type:water.type});
    }
    const routeExits=[];
    if(worldId==='eirden' && node.id==='M3') {
      routeExits.push({edgeId:'R01:1',to:'R01-01',at:[85,-43.067626646],inside:[80,-42.723568],normal:[1,0],width:4.5});
    } else if(worldId==='eirden' && node.id==='R01-01') {
      const exit={edgeId:'R01:1',to:'M3',at:[-65,0],inside:[-60,0],normal:[-1,0],width:4.5};
      routeExits.push(exit);
      const access=[exit.at,exit.inside,[-50,-8],[-48,-42],[-43,-46],[-33.961195631,-46],[-33.961195631,-44.140816965]];
      const indices=access.map(p=>{const i=points.findIndex(q=>hypot(q[0]-p[0],q[1]-p[1])<.01);return i>=0?i:indexOf(p);});
      for(let i=1;i<indices.length;i++) {
        const from=indices[i-1], to=indices[i];
        if(from===to || links.some(([a,b])=>(a===from && b===to) || (a===to && b===from))) continue;
        links.push([from,to]);
      }
      marks.push({kind:'camino',points:access,w:exit.width});
    }
    if(pilot) siteTowers(plan,api,things,marks,routeExits,Z.roofs[0]);
    let rondas=[];
    if(huesar) {
      const line=graph.main.map(i=>to(graph.points[i]));
      const last=line.length-1;
      for(const [i,j] of [[0,1],[last,last-1]]) {
        const [x,z]=line[i], [nx,nz]=line[j];
        const t=2/hypot(nx-x,nz-z);
        line[i]=[x+(nx-x)*t,z+(nz-z)*t];
      }
      rondas=[...line,...line.slice(1,-1).reverse()];
    } else if(plazaCenter) {
      rondas=streetPatrol(graph,to);
    }
    // El planificador entrega rectángulos disjuntos en metros centrados. Son pintura, no física ni rutas GOAP.
    const surfacePlan=geometry.surfacePlan;let surfaceStatus;
    if(surfacePlan!==undefined){
      const dense=a=>Array.isArray(a)&&Array.from(a).every((_,i)=>Object.hasOwn(a,i));
      const rs=surfacePlan?.rectangles;const valid=surfacePlan?.units==='meters-centered'&&dense(rs)&&rs.every(r=>r&&['tierra','piedra'].includes(r.material)&&dense(r.bounds)&&r.bounds.length===4&&r.bounds.every(Number.isFinite)&&r.bounds[0]<r.bounds[2]&&r.bounds[1]<r.bounds[3]&&r.bounds.every(v=>abs(v)<=edge));
      if(valid)for(const {material,bounds:[x0,z0,x1,z1]} of rs)marks.push({kind:'superficie_poligono',material,rings:[[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]]});
      surfaceStatus={reason:valid?null:'invalid_surface_plan',count:valid?rs.length:0};
    }
    const spec={...base,id:sessionKey,name:displayName,worldNodeId:node.id,worldType:node.type,zone,seed,spawn,routeExits,...(surfaceStatus?{surfaceStatus}:{}) ,
      things,spots,signs,people,shops,waterSites,jobs:[],news:[],guiones:[],wells:[],rounds:{calles:rondas},streets:{points,links},
      settlement:{...base.settlement,kind:node.type,people:node.population||people.length},
      land:{...land,size:edge*2,marks},
      start:{...base.start,snow:cold?.72:0},climateLocal:environment,localPlan:plan};
    if(!cacheable) return spec;
    if(localSites.size>=6) localSites.delete(localSites.keys().next().value);
    localSites.set(siteKey,spec);
    return spec;
  }

  const from = s => { const q = read(s); return q ? create(q) : null; };
  // La villa vista desde arriba, para enseñarla antes de entrar. Medidas en metros.
  function sketch(spec) {
    const p = spec.plan, f = v => v.toFixed(1), path = l => 'M' + l.map(q => f(q[0]) + ' ' + f(q[1])).join('L'), poly = (x, z, yaw, w, h) => path([[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => { const [u, v] = turn(a, b, yaw); return [x + u, z + v]; })) + 'Z', houses = spec.things.filter(t => t.kind === 'casa'), dots = (kinds, r) => spec.things.filter(t => kinds.includes(t.kind)).map(t => `M${f(t.x - r)} ${f(t.z)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join('');
    return {box: [-p.half - 4, -p.half - 4, p.half * 2 + 8, p.half * 2 + 8], layers: [{as: 'calle', d: p.roads.map(path).join('')}, {as: 'plaza', d: `M${-p.plaza} 0a${p.plaza} ${p.plaza} 0 1 0 ${2 * p.plaza} 0a${p.plaza} ${p.plaza} 0 1 0 ${-2 * p.plaza} 0`}, ...(p.wall ? [{as: 'muro', d: `M-3 ${-p.half}H${-p.half}V${p.half}H${p.half}V${-p.half}H3`}] : []), {as: 'verde', d: dots(['arbusto'], .8) + dots(['tree'], 1.6)}, {as: 'casa', d: houses.filter(h => /^casa-/.test(h.id)).map(h => poly(h.x, h.z, h.yaw, h.w / 2, h.d / 2)).join('')}, {as: 'oficio', d: houses.filter(h => !/^casa-/.test(h.id)).map(h => poly(h.x, h.z, h.yaw, h.w / 2, h.d / 2)).join('')}, {as: 'agua', d: dots(['pozo', 'fuente'], 1.5)}, {as: 'fuego', d: dots(['fogata'], 1.9) + dots(['brasero'], 1.2) + dots(['fragua'], 1.2)}]};
  }
  return {ZONES, SIZES, MOST, chill, id, read, code, decode, logic, needs, spend, create, worldSiteName, zoneKits, gardenKit, worldSite, selectSiteThings, siteObstacles, siteFootprint, localFoundationMark, landDraft, roadContext, regionalVillaNativeContext, draftRegionalVilla, prepareRegionalVillaSpec, perimeterThings, from, sketch, cold: spec => Calor.cold(Object.keys(spec.spots).filter(k => k.startsWith('puerta')).map(k => spec.spots[k]), spec.things.filter(t => t.kind === 'brasero' || t.kind === 'fogata').map(t => Calor.of(t, 0)))};
});
