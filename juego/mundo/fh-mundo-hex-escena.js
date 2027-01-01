/* Lumen · un HEX local como lugar del motor normal.
   Toma el terreno ya comprobado por fh-mundo-hex-local-exploration y lo convierte en la misma
   ficha de lugar que usan la villa o un tramo. No genera, no guarda y no toca el viaje. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FHMundoHexEscena = factory();
})(globalThis, function () {
  'use strict';
  const SIZE = 512, EDGE = 24; // el HEX mide 500 por 577 m: no cabe entero a lo alto
  /* Con plantas se abre solo lo que rodea a quien llega: levantar las 2,500 de un HEX boscoso de una vez
     congela el juego más de medio minuto. Recorrerlo por partes es de la etapa de bosques. */
  const WOODS = 192, REACH = 224; // el relieve certificado llega a 320 m del centro
  const NAMES = {1: 'Cumbres nevadas', 2: 'Bosque frío y tundra', 4: 'Desierto', 5: 'Pradera', 6: 'Bosque húmedo', 7: 'Matorral cálido', 8: 'Estepa'};
  const clone = v => JSON.parse(JSON.stringify(v));

  /* El clima es el del HEX, no el del lugar que se dejó. temperatureC es la media anual del atlas. */
  function climate(fact) {
    const t = fact?.temperatureC;
    if (!Number.isFinite(t)) throw new RangeError('Falta la temperatura del HEX');
    const zone = t <= 7 ? 'nieve' : [4, 7].includes(fact.code) || t >= 22 ? 'calor' : 'templado';
    return {zone, temperatureC: t, snow: t <= 0 ? .72 : 0};
  }

  // El cielo de quien viaja, sin la nieve ni el agua que traía encima su último lugar.
  function sky(saved, clock, fact) { return {...saved, clock: {...clock}, snow: climate(fact).snow, wet: 0}; }

  // Con sitio de interés, el cuadro se abre centrado en él. origin va a metros enteros del centro del HEX.
  function place(result, {origin: focus = null} = {}) {
    const grid = result?.grid, tiles = grid?.tiles, spawn = result?.spawn, center = grid?.ref?.center;
    if (!result?.ok || result.waterPilot || result.previewOnly || !Array.isArray(spawn) || tiles?.length !== 20 || !Array.isArray(center))
      throw new RangeError('Este HEX no se puede abrir en el motor normal');
    const first = tiles[0].landSpec, relief = first.regionalRelief, fact = result.localFact;
    const woods = wooded(result), size = woods ? WOODS : SIZE, HALF = size / 2;
    // Centrado en el HEX; solo se recorre si quien llega quedaría junto a la orilla. En metros enteros, para caer en las mismas muestras.
    const shift = (d, limit, most) => Math.abs(d) > limit ? Math.sign(d) * Math.min(most, Math.ceil(Math.abs(d) - limit)) : 0;
    const origin = focus ? focus.slice() : woods ? [0, 1].map(k => center[k] + shift(spawn[k * 2] - center[k], 0, REACH))
      : [center[0], center[1] + shift(spawn[2] - center[1], HALF - EDGE, 33)];
    const from = tiles[0].owner.center, local = p => [p[0] + from[0] - origin[0], p[1] + from[1] - origin[1]];
    const marks = (first.marks || []).map(m => ({...m, points: m.points.map(local)}));
    const things = [];
    for (const row of result.placements) {
      const o = tiles.find(t => t.owner.id === row.ownerId).owner.center, x = o[0] - origin[0], z = o[1] - origin[1];
      for (const t of row.things) {
        const u = t.x + x, v = t.z + z;
        if (Math.max(Math.abs(u), Math.abs(v)) < HALF - 2) things.push({...clone(t), x: u, z: v}); // las puntas del HEX quedan fuera del cuadro
      }
    }
    const at = [spawn[0] - origin[0], spawn[2] - origin[1]], air = climate(fact);
    return {
      id: 'hex-' + grid.cell.q + '_' + grid.cell.r, name: NAMES[fact.code] || 'Campo abierto', zone: air.zone,
      climateLocal: {climate: null, elevation: fact.elevationM, temperatureC: air.temperatureC},
      land: {size, step: 1, seed: first.seed, marks, regionalRelief: {...relief, originMetric: origin}},
      things, people: [], spots: {}, shops: {}, signs: [], routeExits: [], spawn: at, hexOrigin: origin
    };
  }
  const wooded = result => result.placements.some(p => p.things.length);
  return Object.freeze({SIZE, WOODS, climate, sky, wooded, place});
});
