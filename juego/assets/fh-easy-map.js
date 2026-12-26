/* Lumen — reglas del editor fácil: salas, puertas y borrado sobre la cuadrícula.
 * Funciones puras: reciben la lista de objetos de un piso y devuelven otra. Las coordenadas son
 * casillas de 5 ft y los objetos son los mismos que usan el editor avanzado y el motor 3D.
 */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHEasyMap = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const FLOORS = new Set(['cobblestone', 'concrete', 'wood_floor', 'tile_floor', 'carpet', 'hall', 'building']);
  const GROUNDS = new Set(['grass', 'dirt', 'water', 'gravel', 'outside', 'asphalt', 'alley', 'sidewalk', 'pavement', 'parking']);
  const WALLS = new Set(['wall', 'red_wall', 'half_wall', 'fence', 'property_wall']);
  const DOORS = new Set(['door', 'peephole_door', 'window', 'opening']);
  const isArea = it => FLOORS.has(it.type) || GROUNDS.has(it.type) || it.type === 'room';
  const clone = v => JSON.parse(JSON.stringify(v));
  const near = (a, b) => Math.abs(a - b) < .06;
  const rects = it => it.spans?.length ? it.spans : it.cells?.length ? it.cells.map(c => ({x: c.x, y: c.y, w: 1, h: 1})) : [it];
  const inside = (it, x, y) => rects(it).some(r => x >= r.x - 1e-6 && x <= r.x + r.w + 1e-6 && y >= r.y - 1e-6 && y <= r.y + r.h + 1e-6);

  // Un borde es el lado de una casilla: 'v' vertical en la línea x, 'h' horizontal en la línea y.
  const edgeKey = e => e.dir + ':' + e.x + ':' + e.y;
  const ends = e => e.dir === 'v' ? {a: {x: e.x, y: e.y}, b: {x: e.x, y: e.y + 1}} : {a: {x: e.x, y: e.y}, b: {x: e.x + 1, y: e.y}};
  const sides = e => e.dir === 'v' ? [[e.x - .5, e.y + .5], [e.x + .5, e.y + .5]] : [[e.x + .5, e.y - .5], [e.x + .5, e.y + .5]];
  /* Bordes que ocupa un tramo recto alineado a la cuadrícula; vacío si es diagonal o va por media casilla. */
  function edgesOf(it) {
    if (!it?.a || !it.b) return [];
    const vertical = near(it.a.x, it.b.x), horizontal = near(it.a.y, it.b.y); if (vertical === horizontal) return [];
    const line = Math.round(vertical ? it.a.x : it.a.y); if (!near(line, vertical ? it.a.x : it.a.y)) return [];
    const lo = Math.min(vertical ? it.a.y : it.a.x, vertical ? it.b.y : it.b.x), hi = Math.max(vertical ? it.a.y : it.a.x, vertical ? it.b.y : it.b.x), out = [];
    for (let k = Math.floor(lo + .06); k < hi - .06; k++) out.push(vertical ? {dir: 'v', x: line, y: k} : {dir: 'h', x: k, y: line});
    return out;
  }
  function edgeMap(items, types) {
    const map = new Map();
    for (const it of items) if (types.has(it.type)) for (const e of edgesOf(it)) map.set(edgeKey(e), it);
    return map;
  }
  /* Lo que queda de un tramo al quitarle un borde. */
  function cut(it, e, newId) {
    const vertical = e.dir === 'v', axis = vertical ? 'y' : 'x', from = e[axis], to = from + 1, forward = it.a[axis] <= it.b[axis];
    const lo = forward ? it.a[axis] : it.b[axis], hi = forward ? it.b[axis] : it.a[axis], out = [];
    const piece = (p, q, id) => { const w = clone(it); w.id = id; const s = {...it.a, [axis]: p}, t = {...it.a, [axis]: q}; w.a = forward ? s : t; w.b = forward ? t : s; return w; };
    if (from - lo > .06) out.push(piece(lo, from, it.id));
    if (hi - to > .06) out.push(piece(to, hi, out.length ? newId() : it.id));
    return out;
  }
  const covers = (it, e) => edgesOf(it).some(o => edgeKey(o) === edgeKey(e));
  const removeWallAt = (items, e, newId) => items.flatMap(it => WALLS.has(it.type) && covers(it, e) ? cut(it, e, newId) : [it]);
  const removeDoorAt = (items, e) => items.filter(it => !(DOORS.has(it.type) && covers(it, e)));

  const floorAt = (items, x, y) => { for (let i = items.length - 1; i >= 0; i--) if (FLOORS.has(items[i].type) && inside(items[i], x, y)) return items[i]; return null; };
  const roomed = (items, x, y) => !!floorAt(items, x, y) || items.some(it => it.type === 'room' && inside(it, x, y));

  /* Une bordes seguidos en muros largos. */
  function wallsFrom(edges, make) {
    const lines = new Map();
    for (const e of edges) { const line = e.dir + (e.dir === 'v' ? e.x : e.y), k = e.dir === 'v' ? e.y : e.x; if (!lines.has(line)) lines.set(line, {dir: e.dir, at: e.dir === 'v' ? e.x : e.y, ks: new Set()}); lines.get(line).ks.add(k); }
    const out = [];
    for (const {dir, at, ks} of lines.values()) {
      const sorted = [...ks].sort((a, b) => a - b);
      for (let i = 0; i < sorted.length;) { let j = i; while (sorted[j + 1] === sorted[j] + 1) j++; const p = sorted[i], q = sorted[j] + 1; out.push(dir === 'v' ? make({x: at, y: p}, {x: at, y: q}) : make({x: p, y: at}, {x: q, y: at})); i = j + 1; }
    }
    return out;
  }
  // Sillares grises junto a suelos de piedra; tablones (el muro normal del motor) junto a madera y alfombra.
  const STONE = {A: {preset: 'ladrillo', color: '#7D776C'}, B: {preset: 'ladrillo', color: '#7D776C'}};
  const wallItem = (newId, wood) => (a, b) => ({id: newId(), type: 'wall', a, b, heightFt: 10, widthFt: 0, ...(wood ? {} : {finish: clone(STONE)})});
  const isWood = type => type === 'wood_floor' || type === 'carpet';

  /* Dibujar una sala: suelo y muros alrededor. Si pisa otra sala se unen; si sólo la toca, comparten muro. */
  function addRoom(items, rect, {floor = 'cobblestone', newId, columns = Infinity, rows = Infinity} = {}) {
    const x0 = Math.max(0, rect.x), y0 = Math.max(0, rect.y), x1 = Math.min(columns, rect.x + rect.w), y1 = Math.min(rows, rect.y + rect.h);
    if (x1 - x0 < 1 || y1 - y0 < 1) return items;
    let next = items.slice();
    for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) {
      if (x > x0) { const e = {dir: 'v', x, y}; next = removeDoorAt(removeWallAt(next, e, newId), e); }
      if (y > y0) { const e = {dir: 'h', x, y}; next = removeDoorAt(removeWallAt(next, e, newId), e); }
    }
    const walls = edgeMap(next, WALLS), doors = edgeMap(next, DOORS), need = [];
    const border = (e, out) => { const k = edgeKey(e); if (!walls.has(k) && !doors.has(k) && !roomed(items, ...sides(e)[out])) need.push(e); };
    for (let y = y0; y < y1; y++) { border({dir: 'v', x: x0, y}, 0); border({dir: 'v', x: x1, y}, 1); }
    for (let x = x0; x < x1; x++) { border({dir: 'h', x, y: y0}, 0); border({dir: 'h', x, y: y1}, 1); }
    next.push({id: newId(), type: floor, x: x0, y: y0, w: x1 - x0, h: y1 - y0, label: ''}, ...wallsFrom(need, wallItem(newId, isWood(floor))));
    return next;
  }
  // El motor pinta cada sala con su propio acabado, por encima del suelo dibujado: aquí se igualan.
  const FINISH = {cobblestone: ['adoquin', '#7C776E'], concrete: ['concreto', '#85817A'], wood_floor: ['madera', '#8A6238'], tile_floor: ['baldosa', '#9A8F82'], carpet: ['alfombra', '#7A3F3F']};
  function finishRooms(items) {
    for (const room of items) if (room.type === 'room' && room.autoGenerated && (!room.surfaceStyle || room.surfaceStyle.auto)) {
      const area = {};
      for (const r of rects(room)) for (let x = Math.floor(r.x); x < r.x + r.w; x++) for (let y = Math.floor(r.y); y < r.y + r.h; y++) { const f = floorAt(items, x + .5, y + .5); if (FINISH[f?.type]) area[f.type] = (area[f.type] || 0) + 1; }
      const best = Object.keys(area).sort((a, b) => area[b] - area[a])[0]; if (!best) continue;
      room.surfaceStyle = {preset: FINISH[best][0], color: FINISH[best][1], pattern: null, auto: true};
    }
    return items;
  }
  function addGround(items, rect, {type = 'grass', newId, columns = Infinity, rows = Infinity, extra = {}} = {}) {
    const x = Math.max(0, rect.x), y = Math.max(0, rect.y), w = Math.min(columns, rect.x + rect.w) - x, h = Math.min(rows, rect.y + rect.h) - y;
    return w < 1 || h < 1 ? items : [...items, {id: newId(), type, x, y, w, h, label: '', ...extra}];
  }
  /* Muro recto entre dos esquinas de la cuadrícula; no tapa puertas ni repite muros. */
  function addWall(items, a, b, {newId}) {
    if (!near(a.x, b.x) && !near(a.y, b.y)) return items;
    const walls = edgeMap(items, WALLS), doors = edgeMap(items, DOORS), need = edgesOf({a, b}).filter(e => !walls.has(edgeKey(e)) && !doors.has(edgeKey(e)));
    if (!need.length) return items;
    const beside = need.flatMap(sides).map(q => floorAt(items, ...q)).filter(Boolean);
    return [...items, ...wallsFrom(need, wallItem(newId, beside.length > 0 && beside.every(it => isWood(it.type))))];
  }
  /* Borde más cercano al dedo, en casillas. */
  function nearestEdge(p) {
    const cx = Math.floor(p.x), cy = Math.floor(p.y), fx = p.x - cx, fy = p.y - cy;
    return [{e: {dir: 'v', x: cx, y: cy}, d: fx}, {e: {dir: 'v', x: cx + 1, y: cy}, d: 1 - fx}, {e: {dir: 'h', x: cx, y: cy}, d: fy}, {e: {dir: 'h', x: cx, y: cy + 1}, d: 1 - fy}].sort((a, b) => a.d - b.d);
  }
  function pickEdge(items, p, types, max = .75) {
    const map = edgeMap(items, types); let best = null;
    for (let x = Math.floor(p.x) - 1; x <= Math.floor(p.x) + 1; x++) for (let y = Math.floor(p.y) - 1; y <= Math.floor(p.y) + 1; y++) for (const {e} of nearestEdge({x: x + .5, y: y + .5})) {
      const it = map.get(edgeKey(e)); if (!it) continue;
      const {a, b} = ends(e), qx = Math.max(a.x, Math.min(b.x, p.x)), qy = Math.max(a.y, Math.min(b.y, p.y)), d = Math.hypot(p.x - qx, p.y - qy);
      if (d <= max && (!best || d < best.d - 1e-9)) best = {edge: e, item: it, d};
    }
    return best;
  }
  /* Puerta en el muro más cercano al toque. Devuelve null si no hay muro donde ponerla. */
  function addDoor(items, p, {newId, type = 'door'}) {
    const hit = pickEdge(items, p, WALLS); if (!hit) return null;
    const door = {id: newId(), type, ...ends(hit.edge), heightFt: 7, widthFt: type === 'door' ? 3 : 0, open: false, locked: false, doorRole: 'interior', label: type === 'door' ? 'Puerta' : 'Ventana'};
    return {items: [...removeWallAt(items, hit.edge, newId), door], door};
  }
  /* Quitar una puerta deja el muro entero otra vez. */
  function closeDoor(items, door, {newId}) {
    const edges = edgesOf(door), rest = items.filter(it => it !== door && it.id !== door.id);
    if (!edges.length) return rest;
    const next = items.find(it => WALLS.has(it.type) && it.a && edges.some(e => edgesOf(it).some(o => o.dir === e.dir && (o.dir === 'v' ? o.x === e.x && Math.abs(o.y - e.y) === 1 : o.y === e.y && Math.abs(o.x - e.x) === 1))));
    return [...rest, ...wallsFrom(edges, (a, b) => next ? {...clone(next), id: newId(), a, b} : wallItem(newId)(a, b))];
  }
  /* Borrar un suelo se lleva sus muros, puertas y muebles que ya no pertenecen a ninguna sala. */
  function removeFloor(items, area) {
    let rest = items.filter(it => it.id !== area.id);
    if (!FLOORS.has(area.type)) return {items: rest, bounds: null};
    const gone = (x, y) => inside(area, x, y) && !floorAt(rest, x, y);
    rest = rest.filter(it => {
      if (it.type === 'room') return !(FLOORS.has(area.type) && gone(it.x + it.w / 2, it.y + it.h / 2));
      return isArea(it) || it.a || !gone(it.x, it.y);
    });
    const alive = (x, y) => !!floorAt(rest, x, y);
    const dead = it => { const es = edgesOf(it); return es.length ? es.filter(e => { const s = sides(e); return s.some(q => inside(area, ...q)) && !s.some(q => alive(...q)); }) : []; };
    let n = 0; const newId = () => area.id + '_corte_' + (++n);
    for (const it of rest.slice()) if (WALLS.has(it.type) || DOORS.has(it.type)) for (const e of dead(it)) rest = DOORS.has(it.type) ? removeDoorAt(rest, e) : removeWallAt(rest, e, newId);
    return {items: rest, gone};
  }
  /* Casilla libre para empezar: el centro de la primera sala o del mapa. */
  function defaultSpawn(items, columns, rows) {
    const floor = items.find(it => FLOORS.has(it.type)) || items.find(it => GROUNDS.has(it.type) && it.type !== 'water');
    if (!floor) return {x: Math.floor(columns / 2) + .5, y: Math.floor(rows / 2) + .5};
    const r = rects(floor)[0], busy = items.filter(it => !isArea(it) && !it.a && it.type !== 'spawn'), cx = r.x + r.w / 2, cy = r.y + r.h / 2; let best = null;
    for (let x = Math.floor(r.x); x < r.x + r.w; x++) for (let y = Math.floor(r.y); y < r.y + r.h; y++) {
      const p = {x: x + .5, y: y + .5}; if (busy.some(it => Math.hypot(it.x - p.x, it.y - p.y) < .9)) continue;
      const d = Math.hypot(p.x - cx, p.y - cy); if (!best || d < best.d) best = {...p, d};
    }
    return best ? {x: best.x, y: best.y} : {x: Math.floor(cx) + .5, y: Math.floor(cy) + .5};
  }
  return {FLOORS, GROUNDS, WALLS, DOORS, isArea, rects, inside, edgesOf, edgeKey, FINISH, finishRooms, addRoom, addGround, addWall, addDoor, closeDoor, removeFloor, removeWallAt, pickEdge, floorAt, defaultSpawn};
});
