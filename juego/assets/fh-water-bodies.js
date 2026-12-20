/* Blakpine Wood — agua natural: ríos, lagos, estanques y costas.
 * Un cuerpo de agua es un área del mapa: {type:'water', x, y, w, h, waterKind, depthFt, flow?:{x,y}, flowFtPerRound?, label?}
 * en casillas (x,y = esquina). Un camino o suelo construido encima (empedrado, madera, hormigón…) o un objeto con
 * bridge:true hace de puente: allí no hay agua.
 *
 * Reglas (D&D 5e, criatura Mediana):
 *  - Agua baja (hasta 3 ft): terreno difícil; te hundes hasta la profundidad del agua.
 *  - Agua honda (más de 3 ft): nadar (cada pie cuesta 1 extra sin velocidad de nado); te hundes hasta media figura.
 *  - Ríos con corriente: al final de cada ronda en agua honda arrastran `flowFtPerRound` en su dirección.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FHWaterBodies = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const FT = 0.3048;
  const SHALLOW_MAX_FT = 3;
  const KINDS = Object.freeze({
    river: {label: 'Río', depthFt: 5, color: [0.13, 0.33, 0.38], deep: [0.05, 0.16, 0.22], flowFtPerRound: 10},
    lake: {label: 'Lago', depthFt: 8, color: [0.12, 0.30, 0.36], deep: [0.03, 0.11, 0.17], flowFtPerRound: 0},
    pond: {label: 'Estanque', depthFt: 2, color: [0.18, 0.33, 0.27], deep: [0.08, 0.18, 0.15], flowFtPerRound: 0},
    sea: {label: 'Mar', depthFt: 12, color: [0.10, 0.31, 0.40], deep: [0.02, 0.10, 0.18], flowFtPerRound: 0},
    ford: {label: 'Vado', depthFt: 1.5, color: [0.20, 0.36, 0.36], deep: [0.10, 0.22, 0.24], flowFtPerRound: 0}
  });
  const BRIDGE_TYPES = new Set(['cobblestone', 'wood_floor', 'concrete', 'pavement', 'asphalt', 'sidewalk', 'alley', 'gravel', 'building', 'room', 'hall']);
  const num = (v, a, b, d) => Number.isFinite(Number(v)) ? Math.max(a, Math.min(b, Number(v))) : d;

  function normalize(it) {
    const k = KINDS[it?.waterKind] ? it.waterKind : 'lake', def = KINDS[k];
    const fx = Number(it?.flow?.x) || 0, fy = Number(it?.flow?.y) || 0, fl = Math.hypot(fx, fy);
    const flow = fl > 0 ? {x: fx / fl, y: fy / fl} : k === 'river' ? (Number(it.w) >= Number(it.h) ? {x: 1, y: 0} : {x: 0, y: 1}) : {x: 0, y: 0};
    return {id: it.id, kind: k, label: it.label || def.label, x: Number(it.x), y: Number(it.y), w: Number(it.w), h: Number(it.h),
      depthFt: num(it.depthFt, 0.5, 60, def.depthFt), flow, flowFtPerRound: num(it.flowFtPerRound, 0, 60, def.flowFtPerRound)};
  }
  const isWater = it => it?.type === 'water' && [it.x, it.y, it.w, it.h].every(v => Number.isFinite(Number(v))) && it.w > 0 && it.h > 0;
  const isBridge = (it, water) => it !== water && (it?.bridge === true || BRIDGE_TYPES.has(it?.type)) && [it.x, it.y, it.w, it.h].every(v => Number.isFinite(Number(v)));

  /* Información de agua en el punto de casilla (cx, cy). Puede ser fraccionario. */
  function infoAt(items, cx, cy) {
    let best = null;
    for (const it of items || []) {
      if (!isWater(it) || cx < it.x || cy < it.y || cx > it.x + it.w || cy > it.y + it.h) continue;
      const b = normalize(it);
      // Orillas: los primeros 0.6 casillas desde el borde son siempre agua baja.
      const edge = Math.min(cx - b.x, cy - b.y, b.x + b.w - cx, b.y + b.h - cy);
      const depthFt = b.kind === 'sea' || b.kind === 'lake' || b.kind === 'river' ? Math.min(b.depthFt, Math.max(0.8, edge * 5 * 0.6 + 0.8)) : b.depthFt;
      if (!best || depthFt > best.depthFt) best = {...b, depthFt};
    }
    if (!best) return null;
    for (const it of items || []) if (isBridge(it) && cx >= it.x && cy >= it.y && cx <= it.x + it.w && cy <= it.y + it.h) return null;
    return {...best, deep: best.depthFt > SHALLOW_MAX_FT};
  }

  /* Cuánto se hunde una figura (metros) según el agua y su altura visual. */
  function sinkM(info, figureHeightM = 1.7) {
    if (!info) return 0;
    const half = figureHeightM * 0.5;
    return info.deep ? half : Math.min(half, info.depthFt * FT * 0.9);
  }

  /* Coste extra de movimiento (multiplicador sobre la distancia) para una criatura. */
  function moveCost(info, {swimSpeedFt = 0, walkSpeedFt = 30} = {}) {
    if (!info) return 1;
    if (info.deep) return swimSpeedFt >= walkSpeedFt ? 1 : 2;
    return 2; // terreno difícil
  }

  /* Arrastre de la corriente al final de una ronda en agua honda, en metros. */
  function drift(info) {
    if (!info?.deep || !info.flowFtPerRound) return {x: 0, z: 0};
    const d = info.flowFtPerRound * FT;
    return {x: info.flow.x * d, z: info.flow.y * d};
  }

  /* Runtime por mapa: consultas en metros sobre el piso actual. */
  function create(data, cell = 1.524) {
    const floors = (data?.floors || []).map(f => (f.items || []).filter(it => isWater(it) || isBridge(it)));
    const any = floors.some(list => list.some(isWater));
    const at = (floor, xm, zm) => Number.isInteger(floor) && floors[floor] ? infoAt(floors[floor], xm / cell, zm / cell) : null;
    return Object.freeze({any, at, bodies: floor => (floors[floor] || []).filter(isWater).map(normalize),
      sinkM: (floor, xm, zm, h) => sinkM(at(floor, xm, zm), h), deepAt: (floor, xm, zm) => !!at(floor, xm, zm)?.deep,
      shallowAt: (floor, xm, zm) => { const i = at(floor, xm, zm); return !!i && !i.deep; }});
  }

  return Object.freeze({FT, SHALLOW_MAX_FT, KINDS, BRIDGE_TYPES, normalize, isWater, infoAt, sinkM, moveCost, drift, create});
});
