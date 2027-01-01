/* Lumen · mundo sin cuadrícula — el agua: de dónde viene, hasta dónde llega y cómo se dibuja.
 * Toda agua tiene origen. El río pasa por el mapa; un pozo baja hasta el agua del subsuelo, que está más honda mientras más lejos queda del río;
 * una fuente o un pilón reciben la suya de otro lado (feed) y la que sobra se va por un canal hasta el río.
 * El dibujo es de caricatura: tonos planos, líneas blancas que se mueven y espuma en todo lo que toca el agua. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoAgua = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {hypot, max, min, abs, sin, cos, sqrt, floor, round, PI} = Math, clamp = (v, a, b) => max(a, min(b, v));
  const away = (points, x, z) => { let best = 1e9; for (let i = 0; i + 1 < points.length; i++) { const [a, b] = points[i], [c, d] = points[i + 1], l = (c - a) ** 2 + (d - b) ** 2, t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / (l || 1), 0, 1); best = min(best, hypot(x - a - (c - a) * t, z - b - (d - b) * t)); } return best; };
  /* A qué altura está el agua bajo tierra: junto al río, a su nivel; de ahí baja 3.5 cm por metro. Sin río, a 3.4 m de hondo. */
  function table(rivers, x, z, y = 0) {
    let best = null;
    for (const m of rivers || []) {
      if (Object.hasOwn(m, 'profile') || Object.hasOwn(m, 'levels')) {
        const Lugar = typeof module === 'object' && module.exports ? require('./fh-mundo-lugar.js') : globalThis.FHMundoLugar;
        const {distance, level, width} = Lugar.riverProfile(m, x, z);
        const v = level - max(0, distance - width / 2) * .035; if (best === null || v > best) best = v;
        continue;
      }
      const d = max(0, away(m.points, x, z) - m.w / 2), v = m.level - d * .035; if (best === null || v > best) best = v;
    }
    return min(best ?? y - 3.4, y - 1.6);
  }

  /* El agua quieta en vasos redondos (pozo, fuente, pilón, manantial) y su nivel en un punto. */
  const inside = (pools, x, z) => { for (const w of pools) if (hypot(x - w.x, z - w.z) < w.r) return w; return null; };
  // Por dónde cae un chorro: del labio al vaso, en parábola.
  const arc = (a, b, k, rise = 0) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k * k + rise * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k];

  // Alturas originales en metros, por filas. El perímetro completo drena al exterior.
  function buildHydrology(options = {}) {
    const {width, height, step, heights, stepX, stepZ, oceanMask} = options;
    const coastal = 'stepX' in options || 'stepZ' in options || 'oceanMask' in options;
    const positive = value => Number.isFinite(value) && value > 0;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 3 || height < 3 ||
        width * height > 262144 || (!coastal && !positive(step)))
      throw new RangeError('Dimensiones o paso inválidos');
    const n = width * height;
    if (coastal) {
      if ('step' in options || !positive(stepX) || !positive(stepZ) ||
          !positive(stepX * stepZ * n))
        throw new RangeError('Pasos costeros inválidos');
      if (!(oceanMask instanceof Uint8Array) || oceanMask.length !== n)
        throw new TypeError('Se requiere una máscara oceánica Uint8Array por celda');
    }
    if (!(Array.isArray(heights) || ArrayBuffer.isView(heights)) || heights.length !== n)
      throw new TypeError('Se requiere una altura por celda');
    const filled = new Float64Array(n), depth = new Float64Array(n);
    const downstream = new Int32Array(n), accumulation = new Uint32Array(n);
    const order = new Int32Array(n), heap = new Int32Array(n), seen = new Uint8Array(n);
    const offsets = [-width-1, -width, -width+1, -1, 1, width-1, width, width+1];
    const border = i => i < width || i >= n - width || i % width === 0 || i % width === width - 1;
    const before = (a, b) => filled[a] < filled[b] || (filled[a] === filled[b] && a < b);
    let size = 0;
    function push(i, parent) {
      seen[i] = 1;
      downstream[i] = parent;
      if (!coastal || !oceanMask[i]) {
        filled[i] = parent < 0 ? heights[i] : max(heights[i], filled[parent]);
        depth[i] = filled[i] - heights[i];
      }
      let k = size++;
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (!before(i, heap[p])) break;
        heap[k] = heap[p];
        k = p;
      }
      heap[k] = i;
    }
    function pop() {
      const first = heap[0], last = heap[--size];
      let k = 0;
      while (2 * k + 1 < size) {
        let child = 2 * k + 1;
        if (child + 1 < size && before(heap[child + 1], heap[child])) child++;
        if (!before(heap[child], last)) break;
        heap[k] = heap[child];
        k = child;
      }
      heap[k] = last;
      return first;
    }
    let minHeight = Infinity, maxHeight = -Infinity;
    for (let i = 0; i < n; i++) {
      if (!Number.isFinite(heights[i])) throw new TypeError('Altura no finita');
      minHeight = min(minHeight, heights[i]);
      maxHeight = max(maxHeight, heights[i]);
    }
    if (!Number.isFinite(maxHeight - minHeight)) throw new RangeError('Rango de alturas no finito');
    let landCount = n;
    const seaDepthM = coastal ? new Float64Array(n) : null;
    if (coastal) {
      // El borde entero es mar conectado. Reutilizamos order como cola del flood4.
      let tail = 0;
      for (let i = 0; i < n; i++) {
        if (oceanMask[i] > 1 || (oceanMask[i] && heights[i] > 0))
          throw new RangeError('Celda oceánica inválida');
        if (!border(i)) continue;
        if (!oceanMask[i]) throw new RangeError('El borde debe ser oceánico');
        seen[i] = 1;
        order[tail++] = i;
      }
      const cardinal = [-width, -1, 1, width];
      for (let k = 0; k < tail; k++) {
        for (const delta of cardinal) {
          const j = order[k] + delta;
          // Los extremos de fila ya están marcados por ser borde.
          if (j >= 0 && j < n && !seen[j] && heights[j] <= 0) {
            seen[j] = 1;
            order[tail++] = j;
          }
        }
      }
      landCount = n - tail;
      for (let i = 0; i < n; i++) {
        if (seen[i] !== oceanMask[i]) throw new RangeError('Máscara incompatible con la costa');
        if (seen[i]) seaDepthM[i] = -heights[i];
        else accumulation[i] = 1;
      }
      seen.fill(0);
    }
    for (let i = 0; i < n; i++) if (coastal ? oceanMask[i] : border(i)) push(i, -1);
    for (let k = 0; k < n; k++) {
      const i = order[k] = pop();
      for (const delta of offsets) {
        const j = i + delta;
        if (j >= 0 && j < n && !seen[j] && abs(j % width - i % width) <= 1) push(j, i);
      }
    }

    // Cada destino inferior ya salió del montón. En plano se conserva el padre, también anterior.
    if (!coastal) accumulation.fill(1);
    const distances = coastal ? offsets.map(delta => {
      const dz = round(delta / width);
      const distance = hypot((delta - dz * width) * stepX, dz * stepZ);
      if (!positive(distance)) throw new RangeError('Distancia costera inválida');
      return distance;
    }) : null;
    for (let k = n - 1; k >= 0; k--) {
      const i = order[k];
      if (downstream[i] < 0) continue;
      let best = -1;
      for (let d = 0; d < offsets.length; d++) {
        const delta = offsets[d];
        const j = i + delta;
        if (filled[j] >= filled[i]) continue;
        // El paso común se cancela. Los vecinos se recorren por índice ascendente.
        const diagonal = abs(delta) !== 1 && abs(delta) !== width;
        const slope = (filled[i] - filled[j]) / (coastal ? distances[d] : diagonal ? Math.SQRT2 : 1);
        if (coastal && !positive(slope)) throw new RangeError('Pendiente costera inválida');
        if (slope > best) {
          best = slope;
          downstream[i] = j;
        }
      }
      accumulation[downstream[i]] += accumulation[i];
    }

    // La primera celda extraída de cada componente D8 desagua fuera de él.
    const basins = [];
    seen.fill(0);
    for (const start of order) {
      if (!depth[start] || seen[start]) continue;
      const level = filled[start], cells = [start];
      seen[start] = 1;
      for (let k = 0; k < cells.length; k++) {
        for (const delta of offsets) {
          const j = cells[k] + delta;
          if (!seen[j] && depth[j] > 0 && filled[j] === level) {
            seen[j] = 1;
            cells.push(j);
          }
        }
      }
      basins.push({level, cells, spill: {from: start, to: downstream[start]}});
    }
    const result = {filled, depth, downstream, accumulation, basins};
    if (coastal) Object.assign(result, {oceanMask: new Uint8Array(oceanMask), stepX, stepZ, seaDepthM, landCount});
    return result;
  }

  // Perfil por celda sobre H1. Sólo un descenso real puede iniciar un cauce.
  function deriveChannelProfile(options = {}) {
    const {width, height, step, stepX, stepZ, heights, hydrology} = options;
    const coastal = 'stepX' in options || 'stepZ' in options || 'heights' in options;
    const minCatchmentM2 = !coastal && options.minCatchmentM2 === undefined ? 64 : options.minCatchmentM2;
    const positive = value => Number.isFinite(value) && value > 0;
    const n = width * height, area = coastal ? stepX * stepZ : step * step;
    const diagonal = coastal ? hypot(stepX, stepZ) : Math.SQRT2;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 3 || height < 3 ||
        n > 262144 || !positive(area) || !positive(area * n) || !positive(minCatchmentM2) ||
        (!coastal && !positive(step)))
      throw new RangeError('Dimensiones, paso o área de captación inválidos');
    const {filled, depth, downstream, accumulation} = hydrology ?? {};
    if (!(filled instanceof Float64Array) || !(depth instanceof Float64Array) ||
        !(downstream instanceof Int32Array) || !(accumulation instanceof Uint32Array) ||
        [filled, depth, downstream, accumulation].some(a => a.length !== n))
      throw new TypeError('Se requieren los cuatro arreglos de H1 con una entrada por celda');

    const incoming = new Uint8Array(n), queue = new Int32Array(n);
    const computed = new Uint32Array(n).fill(1);
    const catchmentM2 = new Float64Array(n);
    const terminalCatchmentM2 = coastal ? new Float64Array(n) : null;
    const {oceanMask, seaDepthM, landCount} = coastal ? hydrology : {};
    const offsets = coastal ? [-width-1, -width, -width+1, -1, 1, width-1, width, width+1] : null;
    const distances = coastal ? [diagonal, stepZ, diagonal, stepX, stepX, diagonal, stepZ, diagonal] : null;
    const border = i => i < width || i >= n - width || i % width === 0 || i % width === width - 1;
    if (coastal) {
      if ('step' in options || !positive(stepX) || !positive(stepZ) || !positive(diagonal) ||
          hydrology.stepX !== stepX || hydrology.stepZ !== stepZ)
        throw new RangeError('Pasos incompatibles con H1');
      if (!(Array.isArray(heights) || ArrayBuffer.isView(heights)) || heights.length !== n ||
          !(oceanMask instanceof Uint8Array) || oceanMask.length !== n ||
          !(seaDepthM instanceof Float64Array) || seaDepthM.length !== n)
        throw new TypeError('Se requieren alturas, máscara y batimetría por celda');

      // Reconstruir sólo la conectividad cardinal del mar. incoming sirve de marca temporal.
      let tail = 0;
      for (let i = 0; i < n; i++) {
        if (!Number.isFinite(heights[i]) || oceanMask[i] > 1)
          throw new RangeError('Altura o máscara inválida');
        if (!border(i)) continue;
        if (heights[i] > 0) throw new RangeError('El borde debe ser oceánico');
        incoming[i] = 1;
        queue[tail++] = i;
      }
      const cardinal = [-width, -1, 1, width];
      for (let k = 0; k < tail; k++) {
        // Ambos extremos de cada fila ya están marcados.
        for (const delta of cardinal) {
          const j = queue[k] + delta;
          if (j >= 0 && j < n && !incoming[j] && heights[j] <= 0) {
            incoming[j] = 1;
            queue[tail++] = j;
          }
        }
      }
      if (landCount !== n - tail) throw new RangeError('Conteo de tierra incoherente');
      for (let i = 0; i < n; i++) {
        if (incoming[i] !== oceanMask[i]) throw new RangeError('Máscara incompatible con la costa');
        if (oceanMask[i]) {
          if (filled[i] !== 0 || depth[i] !== 0 || seaDepthM[i] !== -heights[i] || downstream[i] !== -1)
            throw new RangeError('Datos oceánicos incoherentes');
        } else if (seaDepthM[i] !== 0 || depth[i] !== filled[i] - heights[i]) {
          throw new RangeError('Profundidad terrestre incoherente');
        }
      }
      incoming.fill(0);
    }
    for (let i = 0; i < n; i++) {
      const j = downstream[i], x = i % width;
      if (coastal && oceanMask[i]) {
        computed[i] = 0;
        terminalCatchmentM2[i] = accumulation[i] * area;
        continue;
      }
      if (!Number.isFinite(filled[i]) || !Number.isFinite(depth[i]) || depth[i] < 0 ||
          accumulation[i] < 1 || accumulation[i] > n)
        throw new RangeError('Datos de celda inválidos');
      catchmentM2[i] = accumulation[i] * area;
      if (border(i)) {
        if (j !== -1) throw new RangeError('El borde debe drenar al exterior');
        continue;
      }
      if (j < 0 || j >= n || j === i || abs(j % width - x) > 1 ||
          abs(floor(j / width) - floor(i / width)) > 1 ||
          filled[j] > filled[i] || !Number.isFinite(filled[i] - filled[j]))
        throw new RangeError('Destino D8 inválido');
      if (coastal) {
        // El borde oceánico garantiza ocho vecinos reales en el orden de desempate de H1.
        let lowest = Infinity, best = 0, target = -1;
        for (let d = 0; d < offsets.length; d++) {
          const neighbor = i + offsets[d], level = filled[neighbor];
          if (!Number.isFinite(level)) throw new RangeError('Nivel vecino no finito');
          lowest = min(lowest, level);
          if (level >= filled[i]) continue;
          const slope = (filled[i] - level) / distances[d];
          if (!positive(slope)) throw new RangeError('Pendiente costera inválida');
          if (slope > best) {
            best = slope;
            target = neighbor;
          }
        }
        if (filled[i] !== max(heights[i], lowest)) throw new RangeError('Relleno costero incoherente');
        if (target === -1 ? filled[j] !== filled[i] : j !== target)
          throw new RangeError('Destino costero incoherente con H1');
      }
      incoming[j]++;
    }

    // De cabeceras a salidas: un plano sólo continúa el cauce que recibe.
    const mask = new Uint8Array(n), kind = new Array(n).fill(null);
    const dirX = new Float64Array(n), dirZ = new Float64Array(n), slopeDeg = new Float64Array(n);
    const widthM = new Float64Array(n), depthM = new Float64Array(n), speedMps = new Float64Array(n);
    const capM = coastal ? min(1000, .25 * min(stepX, stepZ)) : null;
    if (coastal && !positive(capM)) throw new RangeError('Límite de ancho costero inválido');
    let count = 0, terminalCount = 0;
    for (let i = 0; i < n; i++) if (!incoming[i]) queue[count++] = i;
    for (let k = 0; k < count; k++) {
      const i = queue[k], j = downstream[i];
      if (accumulation[i] !== computed[i])
        throw new RangeError('Acumulación incoherente con el drenaje');
      if (coastal && oceanMask[i]) {
        terminalCount += computed[i];
        continue;
      }
      if (j !== -1) computed[j] += computed[i];
      const drop = j === -1 ? 0 : filled[i] - filled[j];
      const channel = depth[i] === 0 && catchmentM2[i] >= minCatchmentM2 && (drop > 0 || mask[i]);
      if (channel) {
        mask[i] = 1;
        if (j === -1) {
          // Fin conectado en el perímetro, sin inventar pendiente ni dirección exterior.
          kind[i] = 'outlet';
        } else {
          const dx = (j % width - i % width) * (coastal ? stepX : 1);
          const dz = (floor(j / width) - floor(i / width)) * (coastal ? stepZ : 1);
          const distance = hypot(dx, dz);
          dirX[i] = dx / distance;
          dirZ[i] = dz / distance;
          const angle = slopeDeg[i] = Math.atan2(drop, coastal ? distance : step * distance) * 180 / PI;
          // [0,5) llanura, [5,25) rápidos, [25,60] transición, (60,90] cascada.
          kind[i] = angle < 5 ? 'plain' : angle < 25 ? 'stream' : angle <= 60 ? 'transition' : 'cascade';
          if (depth[j] === 0 && (!coastal || !oceanMask[j])) mask[j] = 1;
        }
        // Estimaciones provisionales de tamaño y velocidad, sin aforo de caudal.
        if (coastal) {
          widthM[i] = min(capM, .4 + .0002 * sqrt(catchmentM2[i]));
          depthM[i] = min(10, .25 * widthM[i], .08 + .30 * sqrt(widthM[i]));
          speedMps[i] = min(6, .1 + .04 * Math.log1p(catchmentM2[i] / 1e6) + .08 * slopeDeg[i]);
          if (!positive(widthM[i]) || !positive(depthM[i]) || !positive(speedMps[i]))
            throw new RangeError('Ancho, profundidad o velocidad de cauce costero inválidos');
        } else {
          const scale = Math.log1p(catchmentM2[i]);
          widthM[i] = min(8, .4 + .55 * scale);
          depthM[i] = min(2, .08 + .09 * scale);
          speedMps[i] = min(6, .1 + .04 * scale + .08 * slopeDeg[i]);
        }
      } else {
        mask[i] = 0;
      }
      if (j !== -1 && --incoming[j] === 0) queue[count++] = j;
    }
    if (count !== n) throw new RangeError('Ciclo en el drenaje');
    const profile = {mask, kind, catchmentM2, dirX, dirZ, slopeDeg, widthM, depthM, speedMps};
    if (coastal) {
      if (terminalCount !== landCount) throw new RangeError('Captación terminal incoherente');
      profile.terminalCatchmentM2 = terminalCatchmentM2;
    }
    return profile;
  }

  // H3. Los identificadores son índices por filas. El relleno sólo indica lagos potenciales.
  function extractChannelNetwork(options = {}) {
    const {width, height, step, origin, hydrology} = options;
    const coastal = 'stepX' in options || 'stepZ' in options || 'heights' in options;
    if (coastal && ('step' in options || 'profile' in options))
      throw new TypeError('La red costera requiere pasos por eje y perfil interno');
    const stepX = coastal ? options.stepX : step, stepZ = coastal ? options.stepZ : step;
    const n = width * height;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 3 || height < 3 ||
        n > 262144 || !Number.isFinite(stepX) || stepX <= 0 || !Number.isFinite(stepZ) || stepZ <= 0 ||
        stepX * stepZ === 0 || !Number.isFinite(stepX * stepZ * n) || !Array.isArray(origin) || origin.length !== 2 ||
        !Number.isFinite(origin[0]) || !Number.isFinite(origin[1]))
      throw new RangeError('Dimensiones, paso u origen inválidos');
    const [minX, minZ] = origin;
    for (const [start, count, spacing] of [[minX, width, stepX], [minZ, height, stepZ]]) {
      let previous = start;
      for (let k = 1; k < count; k++) {
        const offset = k * spacing, current = start + offset;
        const tolerance = min(2 * Number.EPSILON * max(abs(previous), abs(current), offset), spacing * 1e-6);
        if (!Number.isFinite(current) || current <= previous || abs(current - previous - spacing) > tolerance)
          throw new RangeError('Paso no representable en coordenadas del mundo');
        previous = current;
      }
    }
    const profile = coastal ? deriveChannelProfile({width, height, stepX, stepZ, hydrology,
      heights: options.heights, minCatchmentM2: options.minCatchmentM2}) : options.profile;
    const {downstream, filled, depth, basins} = hydrology ?? {};
    const ocean = coastal ? hydrology.oceanMask : null;
    const point = i => ({id: i, x: minX + i % width * stepX, z: minZ + floor(i / width) * stepZ,
      surfaceY: filled[i]});
    const {mask, kind, widthM, depthM, slopeDeg, speedMps} = profile ?? {};
    if (!(downstream instanceof Int32Array) || !(mask instanceof Uint8Array) ||
        !Array.isArray(basins) || !Array.isArray(kind) || basins.length > n ||
        [downstream, mask, kind].some(a => a.length !== n) ||
        [filled, depth, widthM, depthM, slopeDeg, speedMps].some(a => !(a instanceof Float64Array) || a.length !== n))
      throw new TypeError('Arreglos de H1 o H2 inválidos');

    const basinMask = new Uint8Array(n), indegree = new Uint8Array(n);
    const widthCap = coastal ? min(1000, .25 * min(stepX, stepZ)) : 8;
    const edges = [], nodes = [], chains = [], spillAnchors = [];
    const kinds = new Set(['plain', 'stream', 'transition', 'cascade']);
    for (let i = 0; i < n; i++) {
      const j = downstream[i], x = i % width;
      const border = i < width || i >= n - width || x === 0 || x === width - 1;
      if (!Number.isFinite(filled[i]) || !Number.isFinite(depth[i]) || depth[i] < 0 ||
          (border && depth[i] > 0) || mask[i] > 1 ||
          !Number.isFinite(widthM[i]) || !Number.isFinite(depthM[i]) ||
          !Number.isFinite(slopeDeg[i]) || !Number.isFinite(speedMps[i]) ||
          widthM[i] < 0 || depthM[i] < 0 || slopeDeg[i] < 0 || slopeDeg[i] > 90 || speedMps[i] < 0)
        throw new RangeError('Datos de celda inválidos');
      if (border || ocean?.[i]) {
        if (j !== -1) throw new RangeError('El borde debe drenar al exterior');
      } else if (j < 0 || j >= n || j === i || abs(j % width - x) > 1 ||
          abs(floor(j / width) - floor(i / width)) > 1 ||
          filled[j] > filled[i] || !Number.isFinite(filled[i] - filled[j]))
        throw new RangeError('Destino D8 inválido');
      basinMask[i] = depth[i] > 0 ? 1 : 0;
      if (!mask[i]) continue;
      if (basinMask[i] || ocean?.[i] || widthM[i] === 0 || widthM[i] > widthCap ||
          depthM[i] === 0 || depthM[i] > (coastal ? min(10, .25 * widthM[i]) : 2) ||
          speedMps[i] > 6 ||
          (border ? kind[i] !== 'outlet' : !kinds.has(kind[i])))
        throw new RangeError('Perfil de cauce inválido');
      if (j === -1) continue;
      if (!mask[j] && depth[j] === 0 && !ocean?.[j]) throw new RangeError('Cauce interrumpido');
      edges.push({from: i, to: j});
      indegree[j]++;
    }

    // Validar también los planos fuera de la máscara, sin recursión.
    const state = new Uint8Array(n);
    for (let start = 0; start < n; start++) {
      let i = start;
      while (i !== -1 && !state[i]) {
        state[i] = 1;
        i = downstream[i];
      }
      if (i !== -1 && state[i] === 1) throw new RangeError('Ciclo en el drenaje');
      for (i = start; i !== -1 && state[i] === 1; i = downstream[i]) state[i] = 2;
    }

    const basinId = new Int32Array(n).fill(-1), regions = [], split = new Uint8Array(n);
    const offsets = [-width-1, -width, -width+1, -1, 1, width-1, width, width+1];
    if (coastal) state.fill(0);
    for (const {level, cells, spill} of basins) {
      const from = spill?.from, to = spill?.to;
      if (!Array.isArray(cells) || !cells.length || cells.length > n ||
          !Number.isInteger(from) || !basinMask[from] || basinId[from] !== -1 ||
          (coastal && cells[0] !== from) || downstream[from] !== to || !Number.isInteger(to) || depth[to] !== 0)
        throw new RangeError('Vertedero inválido');
      const id = coastal ? cells.reduce((lowest, i) => min(lowest, i), from) : from;
      for (const i of cells) {
        if (!Number.isInteger(i) || !basinMask[i] || filled[i] !== level || basinId[i] !== -1)
          throw new RangeError('Celda de cuenca inválida');
        basinId[i] = id;
      }
      if (basinId[from] !== id) throw new RangeError('Vertedero fuera de la cuenca');
      if (coastal) {
        // El borde es mar. Cada componente D8 de igual nivel debe coincidir con una sola cuenca.
        const queue = [from];
        state[from] = 1;
        for (let k = 0; k < queue.length; k++) {
          for (const delta of offsets) {
            const j = queue[k] + delta;
            if (!basinMask[j] || filled[j] !== level) continue;
            if (basinId[j] !== id) throw new RangeError('Cuenca fragmentada');
            if (state[j]) continue;
            state[j] = 1;
            queue.push(j);
          }
        }
        if (queue.length !== cells.length) throw new RangeError('Cuenca desconectada');
      }
      regions.push({id, level, cells: cells.slice(), spill: {from, to}});
      spillAnchors.push(coastal ? {from, to, source: point(from), saddle: point(to), tentative: true} :
        {from, to, wet: point(from), saddle: point(to), pending: !mask[to]});
      split[to] = 1;
    }
    regions.sort((a, b) => a.id - b.id);
    spillAnchors.sort((a, b) => a.from - b.from);

    // Un vertedero puede cortar un tramo aun con una sola entrada de cauce.
    for (let i = 0; i < n; i++) {
      if (basinMask[i] && basinId[i] === -1) throw new RangeError('Falta la cuenca');
      if (!mask[i] && !indegree[i]) continue;
      if (ocean?.[i]) {
        // Centro de la celda receptora, pendiente de localizar la línea de costa.
        nodes.push({...point(i), indegree: indegree[i], basinId: null, kind: 'coast_mouth',
          widthM: null, depthM: null, slopeDeg: null, speedMps: null, pendingShoreline: true});
        continue;
      }
      const wet = !!basinMask[i];
      const inlet = coastal ? 'potential_basin_inlet' : 'inlet';
      nodes.push({...point(i), indegree: indegree[i], basinId: wet ? basinId[i] : null,
        kind: wet ? inlet : kind[i], widthM: wet ? null : widthM[i], depthM: wet ? null : depthM[i],
        slopeDeg: wet ? null : slopeDeg[i], speedMps: wet ? null : speedMps[i]});
      if (wet || downstream[i] === -1 || (indegree[i] === 1 && !split[i])) continue;
      const nodeIds = [i];
      let j = i;
      do {
        j = downstream[j];
        nodeIds.push(j);
      } while (mask[j] && downstream[j] !== -1 && indegree[j] === 1 && !split[j]);
      chains.push({id: i, nodeIds});
    }
    if (coastal) return {version: 'coastal-v1', nodes, edges, chains, indegree,
      potentialBasinMask: basinMask, potentialBasins: regions, spillAnchors};
    return {nodes, edges, chains, indegree, lakeMask: basinMask, basins: regions, spillAnchors};
  }

  // H3 conserva la topología. Una entrada húmeda aún carece de perfil hidráulico.
  function buildRiverMarkDrafts(network) {
    const {nodes, edges, chains, basins, spillAnchors, indegree, lakeMask} = network ?? {};
    if (![nodes, edges, chains, basins, spillAnchors].every(Array.isArray))
      throw new TypeError('Red H3 incompleta');
    if ((indegree !== undefined || lakeMask !== undefined) &&
        (!(indegree instanceof Uint8Array) || !(lakeMask instanceof Uint8Array) ||
         indegree.length !== lakeMask.length || indegree.length > 262144))
      throw new TypeError('Máscaras H3 inválidas');

    const validId = id => Number.isInteger(id) && id >= 0 && id < (lakeMask?.length ?? 262144);
    const validPoint = p => validId(p?.id) && [p.x, p.z, p.surfaceY].every(Number.isFinite);
    const basinByCell = new Map(), basinById = new Map();
    for (const basin of basins) {
      const {id, level, cells, spill} = basin;
      if (!validId(id) || !Number.isFinite(level) || !Array.isArray(cells) || !cells.includes(id) ||
          spill?.from !== id || !validId(spill.to) || basinById.has(id))
        throw new RangeError('Cuenca H3 inválida');
      basinById.set(id, basin);
      for (const cell of cells) {
        if (!validId(cell) || basinByCell.has(cell) || (lakeMask && lakeMask[cell] !== 1))
          throw new RangeError('Celda de cuenca inválida o repetida');
        basinByCell.set(cell, basin);
      }
    }

    const byId = new Map(), kinds = new Set(['plain', 'stream', 'transition', 'cascade', 'outlet']);
    for (const node of nodes) {
      const {id, kind, basinId, widthM, depthM, speedMps, slopeDeg} = node;
      const basin = basinByCell.get(id);
      if (!validPoint(node) || byId.has(id) || !Number.isInteger(node.indegree) ||
          node.indegree < 0 || node.indegree > 8 || (indegree && indegree[id] !== node.indegree))
        throw new RangeError('Nodo H3 inválido o repetido');
      if (basin) {
        if (kind !== 'inlet' || !node.indegree || basinId !== basin.id || node.surfaceY !== basin.level ||
            [widthM, depthM, speedMps, slopeDeg].some(value => value !== null))
          throw new RangeError('Entrada de cuenca inválida');
      } else if (basinId !== null || (lakeMask && lakeMask[id] !== 0) || !kinds.has(kind) ||
          ![widthM, depthM, speedMps, slopeDeg].every(Number.isFinite) ||
          widthM <= 0 || widthM > 8 || depthM <= 0 || depthM > 2 ||
          speedMps < 0 || speedMps > 6 || slopeDeg < 0 || slopeDeg > 90)
        throw new RangeError('Perfil de nodo inválido');
      byId.set(id, node);
    }

    const splits = new Set(), anchored = new Set();
    function matchesNode(point) {
      const node = byId.get(point.id);
      return !node || (node.x === point.x && node.z === point.z && node.surfaceY === point.surfaceY);
    }
    const anchors = spillAnchors.map(({from, to, wet, saddle, pending}) => {
      const basin = basinById.get(from);
      if (!basin || anchored.has(from) || basin.spill.to !== to || basinByCell.has(to) ||
          !validPoint(wet) || !validPoint(saddle) || wet.id !== from || saddle.id !== to ||
          wet.surfaceY !== basin.level || saddle.surfaceY > wet.surfaceY ||
          !Number.isFinite(wet.surfaceY - saddle.surfaceY) || !matchesNode(wet) || !matchesNode(saddle) ||
          pending !== !byId.has(to) || (lakeMask && lakeMask[to] !== 0))
        throw new RangeError('Ancla de vertedero inválida');
      anchored.add(from);
      splits.add(to);
      return {from, to, wet: {...wet}, saddle: {...saddle}, pending};
    });
    if (anchored.size !== basins.length) throw new RangeError('Falta un vertedero');

    const next = new Map(), incoming = new Map();
    for (const {from, to} of edges) {
      const a = byId.get(from), b = byId.get(to);
      if (!a || !b || from === to || next.has(from) || a.kind === 'inlet' || a.kind === 'outlet' ||
          b.surfaceY > a.surfaceY || !Number.isFinite(a.surfaceY - b.surfaceY) ||
          !Number.isFinite(hypot(b.x - a.x, b.z - a.z)) || (a.x === b.x && a.z === b.z))
        throw new RangeError('Arista H3 inválida o repetida');
      next.set(from, to);
      incoming.set(to, (incoming.get(to) ?? 0) + 1);
    }
    if (indegree) {
      for (let i = 0; i < indegree.length; i++) {
        if ((indegree[i] && !byId.has(i)) || lakeMask[i] !== Number(basinByCell.has(i)))
          throw new RangeError('Máscaras incoherentes con la red');
      }
    }
    const starts = new Set();
    for (const {id, kind, indegree: count} of nodes) {
      if ((incoming.get(id) ?? 0) !== count || next.has(id) !== (kind !== 'inlet' && kind !== 'outlet'))
        throw new RangeError('Grado de nodo incoherente');
      if (next.has(id) && (count !== 1 || splits.has(id))) starts.add(id);
    }

    // Un ciclo plano puede atravesar confluencias o volver por un vertedero.
    const visited = new Set(), path = new Set();
    for (const node of nodes) {
      let current = node.id;
      while (byId.has(current) && !visited.has(current)) {
        if (path.has(current)) throw new RangeError('Ciclo en la red H3');
        path.add(current);
        current = next.get(current) ?? basinByCell.get(current)?.spill.to;
      }
      for (const id of path) visited.add(id);
      path.clear();
    }

    // Eliminar cada salida de una copia local detecta tanto omisiones como repeticiones.
    const drafts = chains.map(({id, nodeIds}) => {
      if (!Array.isArray(nodeIds) || nodeIds.length < 2 || nodeIds[0] !== id || !starts.has(id))
        throw new RangeError('Inicio de tramo inválido');
      const points = [], levels = [], widths = [], depths = [], speeds = [], kinds = [];
      let last;
      for (let i = 0; i < nodeIds.length; i++) {
        const current = nodeIds[i];
        if (i > 0 && (!next.has(last.id) || next.get(last.id) !== current ||
            (i < nodeIds.length - 1 && starts.has(current))))
          throw new RangeError('Tramo interrumpido o arista repetida');
        if (i > 0) next.delete(last.id);
        last = byId.get(current);
        points.push([last.x, last.z]);
        levels.push(last.surfaceY);
        widths.push(last.widthM);
        depths.push(last.depthM);
        speeds.push(last.speedMps);
        kinds.push(last.kind);
      }
      if (last.kind !== 'inlet' && last.kind !== 'outlet' && !starts.has(last.id))
        throw new RangeError('Tramo incompleto');
      return {id, nodeIds: nodeIds.slice(), points, levels, widths, depths, speeds, kinds,
        basinId: last.basinId, unresolvedInlet: last.kind === 'inlet', ready: false};
    });
    if (next.size) throw new RangeError('Faltan aristas en los tramos');
    return {ready: false, drafts, spillAnchors: anchors};
  }

  // Propuesta solo para QA. Cada nodo conserva sus propias dimensiones.
  function draftRiverMark(draft, options) {
    const {explicitQa, origin, bankFraction, profile} = options ?? {};
    const validPair = p => Array.isArray(p) && p.length === 2 && Object.hasOwn(p, 0) &&
      Object.hasOwn(p, 1) && Number.isFinite(p[0]) && Number.isFinite(p[1]);
    if (explicitQa !== true || !validPair(origin) || !Number.isFinite(bankFraction) ||
        bankFraction <= 0 || bankFraction > .5 || (profile !== 'U' && profile !== 'V'))
      throw new RangeError('Opciones de marca de río QA inválidas');

    const {id, nodeIds, points, levels, widths, depths, speeds, kinds, basinId, unresolvedInlet, ready} = draft ?? {};
    const arrays = [nodeIds, points, levels, widths, depths, speeds, kinds];
    const validId = value => Number.isInteger(value) && value >= 0 && value < 262144;
    if (ready !== false || unresolvedInlet !== false || basinId !== null || !validId(id) ||
        !Array.isArray(points) || points.length < 2 || points.length > 262144 ||
        !arrays.every(values => Array.isArray(values) && values.length === points.length) || nodeIds[0] !== id)
      throw new RangeError('Se requiere un tramo H4 seco y resuelto');

    const seen = new Set(), local = [], banks = [];
    const dryKinds = new Set(['plain', 'stream', 'transition', 'cascade', 'outlet']);
    const [ox, oz] = origin;
    for (let i = 0; i < points.length; i++) {
      if (!arrays.every(values => Object.hasOwn(values, i)) || !validId(nodeIds[i]) || seen.has(nodeIds[i]) ||
          !validPair(points[i]) || !Number.isFinite(levels[i]) || !dryKinds.has(kinds[i]) ||
          (kinds[i] === 'outlet' && i !== points.length - 1) ||
          !Number.isFinite(widths[i]) || widths[i] <= 0 || widths[i] > 8 ||
          !Number.isFinite(depths[i]) || depths[i] <= 0 || depths[i] > 2 ||
          !Number.isFinite(speeds[i]) || speeds[i] < 0 || speeds[i] > 6)
        throw new RangeError('Nodo seco H4 inválido o repetido');
      seen.add(nodeIds[i]);

      const [x, z] = points[i], lx = x - ox, lz = z - oz;
      const bank = widths[i] * bankFraction;
      if (!Number.isFinite(lx) || !Number.isFinite(lz) || lx + ox !== x || lz + oz !== z || bank <= 0)
        throw new RangeError('Pérdida de precisión en la marca de río');
      if (i > 0) {
        const dx = lx - local[i - 1][0], dz = lz - local[i - 1][1];
        const length2 = dx * dx + dz * dz;
        if (dx !== x - points[i - 1][0] || dz !== z - points[i - 1][1] ||
            !Number.isFinite(length2) || length2 === 0 || levels[i] > levels[i - 1] ||
            !Number.isFinite(levels[i - 1] - levels[i]))
          throw new RangeError('Tramo local de río inválido');
      }
      local.push([lx, lz]);
      banks.push(bank);
    }
    return {ready: false, id, nodeIds: nodeIds.slice(), kind: 'rio', profile, points: local,
      levels: levels.slice(), widths: widths.slice(), depths: depths.slice(), speeds: speeds.slice(), banks};
  }

  // ---- dibujo
  const NOISE = `float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
// Celdas que respiran: la distancia a la frontera entre dos dibuja la red de líneas.
float cell(vec2 p,float t){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),k=i+g,o=.5+.42*sin(t*.55+6.2831*vec2(h2(k),h2(k+17.3)));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
`;
  const VARY = 'varying float vD;varying vec2 vR;varying float vS;varying vec3 fhW;varying vec3 fhN;';
  function create({THREE, scene, place, uniforms: U, air: A, SHADER, head, flat, phone}) {
    const rings = A.fhRing.value, shared = {...U, ...A}; let ringAt = 0;
    const ripple = (x, z, k = .5) => rings[ringAt++ % rings.length].set(x, z, A.fhWind.value, k);
    /* Mapa de lo que toca el agua (postes, pilares, brocales): a qué distancia queda, para rodearlo de espuma. */
    const N = phone ? 384 : 512, half = place.land.half, px = half * 2 / N, near = new Uint8Array(N * N * 4), REACH = 1.1; for (let k = 0; k < N * N; k++) near[k * 4] = 255;
    if (!flat) for (const g of place.groups) for (const s of g.list) {
      if (s.hidden || s.mat === 'agua') continue; const cx = (s.lo[0] + s.hi[0]) / 2, cz = (s.lo[2] + s.hi[2]) / 2, l = [[cx, cz], [s.lo[0], s.lo[2]], [s.hi[0], s.lo[2]], [s.lo[0], s.hi[2]], [s.hi[0], s.hi[2]]].map(v => place.space.water(v[0], v[1])).find(v => v > s.lo[1] - .1 && v < s.hi[1] + .1); if (l === undefined) continue;
      const c = v => clamp(floor((v + half) / px), 0, N - 1); for (let j = c(s.lo[2] - REACH); j <= c(s.hi[2] + REACH); j++) for (let i = c(s.lo[0] - REACH); i <= c(s.hi[0] + REACH); i++) { const x = (i + .5) * px - half, z = (j + .5) * px - half; let d = 0; for (const P of s.planes) { const side = hypot(P[0], P[2]); if (side > .5) d = max(d, (P[0] * x + P[1] * l + P[2] * z - P[3]) / side); } const v = clamp(d / REACH, 0, 1) * 255, k = (j * N + i) * 4; if (v < near[k]) near[k] = v; }
    }
    const nearMap = new THREE.DataTexture(near, N, N, THREE.RGBAFormat); nearMap.minFilter = nearMap.magFilter = THREE.LinearFilter; nearMap.needsUpdate = true; shared.fhTouch = {value: nearMap}; shared.fhTouchAt = {value: new THREE.Vector2(half, half * 2)};

    const top = flat ? new THREE.MeshLambertMaterial({color: 0x3FB8AF, transparent: true, opacity: .85}) : new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: shared,
      vertexShader: `attribute float deep;attribute vec2 run;attribute float swift;${VARY}void main(){fhN=vec3(0.,1.,0.);vD=deep;vR=run;vS=swift;vec4 w=modelMatrix*vec4(position,1.);fhW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: SHADER.uniforms + head + `varying float vD;varying vec2 vR;varying float vS;uniform float fhWind;uniform vec3 lum;uniform vec3 hor;uniform vec3 sunAt;uniform vec3 sunTone;uniform vec2 haze;uniform float rough;uniform vec4 fhRing[${rings.length}];uniform sampler2D fhTouch;uniform vec2 fhTouchAt;
${NOISE}void main(){float t=fhWind,far=distance(fhCam,fhW),crisp=1.-smoothstep(26.,52.,far);vec2 q=vR-vec2(t*vS,0.);q+=vec2(sin(q.y*.9+t*.5),cos(q.x*.8+t*.42))*.16+(vec2(n2(q*1.3+3.),n2(q*1.3+31.))-.5)*.85;
// Somera #3FB8AF, profunda #144B82 y espuma #F4FCFF.
const vec3 shallowColor=vec3(63.,184.,175.)/255.,deepColor=vec3(20.,75.,130.)/255.,foamColor=vec3(244.,252.,255.)/255.;
float d=vD+(n2(q*.55+t*.06)-.5)*.5,deepMask=step(.6,d);vec3 c=mix(shallowColor,deepColor,deepMask);
// Red de líneas: una sombra azul y encima el trazo blanco, en manchones que van y vienen.
float big=step(.35,vD),size=mix(1.35,.40,big),patchy=n2(q*.17+vec2(t*.03,9.));float w1=cell(q*size,t),w2=cell(q*size+vec2(.16,.12),t);float gap=n2(q*1.05+7.),fat=mix(.085,.052,big);float line=(1.-step(fat*(.5+gap),w1))*step(.36,gap),dark=(1.-step(fat*1.7*(.6+gap),w2))*step(.30,gap);
c=mix(c,c*vec3(.72,.84,.93),dark*.85*crisp);c=mix(c,foamColor,line*step(.42,patchy)*crisp*.95);c=mix(c,mix(c,foamColor,.5),line*(1.-step(.42,patchy))*crisp*.35);
// Trazos largos que corren con la corriente.
{vec2 s=vec2(q.x*.34,vR.y*2.1+.35*sin(q.x*.7));float k=n2(s+vec2(-t*vS*.5,4.));c=mix(c,foamColor,step(.86-.1*rough,k)*step(.1,vS)*crisp*.9);}
// Espuma: pegada a la orilla, una ola delgada que llega y se deshace, y un cerco en cada poste o muro.
float wob=(n2(vR*2.3+t*.3)-.5)*.10+.03*sin(vR.x*2.6+t*1.3),e=vD+wob*.9,foam=step(e,.2);for(int i=0;i<2;i++){float u=fract(t*.11+float(i)*.5),at=mix(.46,.05,u);foam=max(foam,step(abs(e-at),.030*(1.-abs(u*2.-1.))+.004)*step(.03,u));}
float z=texture2D(fhTouch,(fhW.xz+fhTouchAt.x)/fhTouchAt.y).r*${REACH.toFixed(1)}+wob*.8;foam=max(foam,step(z,.2));foam=max(foam,step(abs(z-.34-.10*sin(t*1.2)),.032));
for(int i=0;i<${rings.length};i++){float u=t-fhRing[i].z;if(u<2.4&&u>=0.){float r=length(fhW.xz-fhRing[i].xy),k=1.-u/2.4;foam=max(foam,step(abs(r-u*1.2*(.6+fhRing[i].w*.5)-.12+wob*.3),(.075*k+.008)*(.5+fhRing[i].w))*step(.06,fhRing[i].w*k));}}
c=mix(c,foamColor,foam);
// Destellos de estrella donde pega el sol o la luna.
{vec2 g=vR*.42,i=floor(g),f=fract(g)-.5;float r=h2(i),k=max(0.,sin(t*1.6+r*40.)-.55)*2.2;f=abs(f-(vec2(h2(i+3.),h2(i+7.))-.5)*.6)*2.4;float star=step(f.x*f.y*90.+(f.x+f.y)*1.1,k*.55);c=mix(c,vec3(1.),star*step(.80,r)*step(.08,sunAt.y)*crisp);}
c*=lum;vec3 lamp=fhGlow(fhW,vec3(0.,1.,0.));c+=lamp*(.16+.45*max(line,foam));fhLit=dot(lamp,vec3(.3,.55,.15));fhAlb=.10+.12*dark+.45*max(line*.6,foam);
float al=clamp(.72+deepMask*.24+foam*.3,0.,.98)*step(0.,vD);gl_FragColor=vec4(c,al);${SHADER.body(0)}
gl_FragColor.rgb=mix(gl_FragColor.rgb,hor,smoothstep(haze.x,haze.y,far));}`});
    // Lo que cae: una cinta con franjas que bajan, bordes mordidos y espuma al pie.
    const drop = flat ? new THREE.MeshBasicMaterial({color: 0xF4FCFF, transparent: true, opacity: .8, side: THREE.DoubleSide}) : new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: shared,
      vertexShader: `attribute vec2 run;varying vec2 vR;varying vec3 fhW;varying vec3 fhN;void main(){fhN=vec3(0.,1.,0.);vR=run;vec4 w=modelMatrix*vec4(position,1.);fhW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: SHADER.uniforms + head + `varying vec2 vR;uniform float fhWind;uniform vec3 lum;uniform vec3 hor;uniform vec2 haze;${NOISE}void main(){float t=fhWind,u=vR.x,v=vR.y,L=floor(v),k=v-L;float edge=abs(u)+.22*(n2(vec2(u*3.+L*7.,k*5.-t*5.))-.3)*k;if(edge>1.)discard;float s=n2(vec2(u*3.2+L*13.,k*2.4-t*3.4));if(s<.16+.18*k&&k>.35)discard;
vec3 c=mix(vec3(.45,.86,.93),vec3(.20,.68,.88),step(.45,s));c=mix(c,vec3(.97,1.,1.),max(step(.66,s),step(.80,edge)));c=mix(c,vec3(1.),step(.86+.1*(s-.5),k));c*=lum;vec3 lamp=fhGlow(fhW,vec3(0.));c+=lamp*.4;fhLit=dot(lamp,vec3(.3,.55,.15));fhAlb=.3;gl_FragColor=vec4(c,.92);${SHADER.body(0)}
gl_FragColor.rgb=mix(gl_FragColor.rgb,hor,smoothstep(haze.x,haze.y,distance(fhCam,fhW)));}`});

    function mesh(p, q, r, s, ix, m = top) { const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', p, 3], ...(q ? [['deep', q, 1]] : []), ['run', r, 2], ...(s ? [['swift', s, 1]] : [])]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); g.setIndex(ix); if (flat) g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.renderOrder = m === top ? 2 : 3; o.matrixAutoUpdate = false; return o; }
    const grid = (rows, cols) => { const ix = []; for (let j = 0; j < rows; j++) for (let c = 0; c < cols; c++) { const e = j * (cols + 1) + c, f = e + 1, g = e + cols + 1; ix.push(e, f, g, f, g + 1, g); } return ix; };
    // Un tramo de río. En las curvas, los tramos se juntan a media esquina, sin dejar hueco.
    // Sólo para dibujo: saltar puntos repetidos sin renumerar los tramos ni sus offsets.
    function riverSegments(points) {
      const segments = [];
      for (let i = 0; i + 1 < points.length; i++) {
        const a = points[i], b = points[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = hypot(dx, dz);
        if (L === 0) continue;
        segments.push({i, a, b, L, d: [dx / L, dz / L]});
      }
      return segments;
    }
    // La fila entera pertenece al mismo tramo, incluso en cruces y esquinas.
    function riverLevel(m, i, t) {
      const {levels} = m;
      return levels ? (1 - t) * levels[i] + t * levels[i + 1] : m.level;
    }
    function sheet(m, segments, index, k0, k1) {
      const {i, a, L, d} = segments[index], n = [-d[1], d[0]];
      function miter(neighbor) {
        if (!neighbor) return n;
        const s = [n[0] - neighbor.d[1], n[1] + neighbor.d[0]], k = s[0] * n[0] + s[1] * n[1];
        return abs(k) < 1e-10 ? n : [s[0] / k, s[1] / k];
      }
      const n0 = miter(segments[index - 1]), n1 = miter(segments[index + 1]);
      const rows = max(1, round((k1 - k0) / 1.4)), cols = 18, p = [], q = [], r = [], s = [], w = m.w + 2;
      for (let j = 0; j <= rows; j++) {
        const u = k0 + (k1 - k0) * j / rows, t = u / L, level = riverLevel(m, i, t);
        for (let c = 0; c <= cols; c++) {
          const v = (c / cols - .5) * w;
          const x = a[0] + d[0] * u + (n0[0] + (n1[0] - n0[0]) * t) * v;
          const z = a[1] + d[1] * u + (n0[1] + (n1[1] - n0[1]) * t) * v;
          p.push(x, level, z);
          q.push(level - place.land.ground(x, z).y);
          r.push(u + (m.off?.[i] || 0), v);
          s.push((m.speed ?? .3) * 1.7);
        }
      }
      return mesh(p, q, r, s, grid(rows, cols));
    }
    function polygonSheet(water) {
      const p = [], q = [], r = [], s = [];
      const vertices = water.polygon.map(([x,z]) => new THREE.Vector2(x,z));
      for (const {x,y:z} of vertices) {
        p.push(x,water.level,z); q.push(water.deep); r.push(x,z); s.push(water.speed || 0);
      }
      const indices = THREE.ShapeUtils.triangulateShape(vertices, []).flatMap(([a,b,c]) => [a,c,b]);
      return mesh(p,q,r,s,indices);
    }
    // Un vaso redondo: hondo al centro y con espuma en el borde.
    function disc(w) { const n = 24, D = w.tone ?? w.depth, p = [w.x, w.level, w.z], q = [D], r = [w.x, w.z], s = [0], ix = []; for (const [k, d] of [[max(.3, 1 - .42 / w.r), D * .9], [1, -.02]]) for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, x = w.x + sin(a) * w.r * k, z = w.z + cos(a) * w.r * k; p.push(x, w.level, z); q.push(d); r.push(x, z); s.push(0); } for (let i = 0; i < n; i++) { const a = i + 1, b = (i + 1) % n + 1; ix.push(0, a, b, a, a + n, b, b, a + n, b + n); } return mesh(p, q, r, s, ix); }
    function strip(c) { const p = [], q = [], r = [], s = [], n = c.points.length; let u = 0; for (let i = 0; i < n; i++) { const a = c.points[max(0, i - 1)], b = c.points[min(n - 1, i + 1)], o = c.points[i], l = hypot(b[0] - a[0], b[2] - a[2]) || 1, m = [-(b[2] - a[2]) / l, (b[0] - a[0]) / l]; if (i) u += hypot(...o.map((v, k) => v - c.points[i - 1][k])); for (const k of [-1, 0, 1]) { p.push(o[0] + m[0] * k * c.w / 2, o[1], o[2] + m[1] * k * c.w / 2); q.push(k ? .07 : .30); r.push(u, k * c.w / 2); s.push(c.speed || .8); } } return mesh(p, q, r, s, grid(n - 1, 2)); }
    function fall(list) { const p = [], r = [], ix = [], n = 9; list.forEach((f, e) => { const l = hypot(f.b[0] - f.a[0], f.b[2] - f.a[2]) || 1, m = f.side || [-(f.b[2] - f.a[2]) / l, (f.b[0] - f.a[0]) / l], at = p.length / 3; for (let i = 0; i <= n; i++) { const k = i / n, c = arc(f.a, f.b, k, f.rise), w = f.w * (.5 + .22 * k); for (const h of [-1, 1]) { p.push(c[0] + m[0] * w * h, c[1], c[2] + m[1] * w * h); r.push(h, e % 7 + k * .995); } if (i < n) { const o = at + i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } }); return mesh(p, null, r, null, ix, drop); }

    // ---- salpicaduras: gotas de caricatura, blancas con sombra azul, que suben, caen y dejan su aro.
    const M = phone ? 110 : 200, P = new Float32Array(M * 3), Z = new Float32Array(M), drops = Array.from({length: M}, () => ({t: 1, life: 0, v: [0, 0, 0], size: 0, y: -99})), dots = new THREE.BufferGeometry(); let dropAt = 0; dots.setAttribute('position', new THREE.BufferAttribute(P, 3)); dots.setAttribute('size', new THREE.BufferAttribute(Z, 1));
    const spray = flat ? null : new THREE.Points(dots, new THREE.ShaderMaterial({transparent: true, depthWrite: false, fog: false, uniforms: {...shared, tall: {value: 700}}, vertexShader: 'attribute float size;uniform float tall;varying float k;void main(){vec4 v=viewMatrix*vec4(position,1.);k=size;gl_PointSize=size*tall/max(.4,-v.z);gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform vec3 lum;varying float k;void main(){vec2 p=gl_PointCoord-.5;float r=length(p);if(r>.5||k<=0.)discard;vec3 c=r>.36?vec3(.13,.55,.80):vec3(.97,1.,1.);if(length(p-vec2(.1,.12))<.16&&r<=.36)c=vec3(.62,.90,.97);gl_FragColor=vec4(c*min(vec3(1.),lum+.12),1.);}'})); if (spray) { spray.frustumCulled = false; spray.renderOrder = 4; scene.add(spray); }
    const toss = (x, y, z, v, size, sea) => { const i = dropAt++ % M, o = drops[i]; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; o.v = v; o.t = 0; o.life = 1.6; o.size = size; o.y = sea; };
    /* k: de 0 (un paso) a 1.5 (un clavado). */
    function splash(x, y, z, k = .5) { ripple(x, z, .4 + k * .7); if (k > .5) ripple(x, z, .9); const n = round(5 + k * 30); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + Math.random() * .5, r = .10 + .22 * k, out = (.5 + Math.random() * .8) * (.6 + k), up = (1.5 + Math.random() * 2.2) * (.7 + k * .9); toss(x + sin(a) * r, y + .02, z + cos(a) * r, [sin(a) * out, up, cos(a) * out], (.05 + Math.random() * .075) * (.7 + k * .9), y); } }
    // Donde cae un chorro siempre hay espuma: gotas y aros mientras alguien esté cerca para verlo.
    const mouths = []; for (const f of place.falls || []) mouths.push({p: f.b, k: f.k ?? .3, t: Math.random()}); for (const w of place.pools || []) if (w.kind === 'manantial') mouths.push({p: [w.x, w.level, w.z], k: .2, t: 0});
    function step(dt, me, sees) {
      for (const w of place.pools || []) if (w.sheet && Math.abs(w.sheet.position.y - (w.level - w.drawn)) > .002) { const d = w.level - w.drawn - w.sheet.position.y; w.sheet.position.y += abs(d) > .3 ? d : d * min(1, dt * 1.5); w.sheet.updateMatrix(); w.sheet.updateMatrixWorld(true); }
      for (const m of mouths) { if (hypot(m.p[0] - me[0], m.p[2] - me[2]) > 24 || !sees(m.p[0], m.p[2])) continue; if ((m.t -= dt) > 0) continue; m.t = .16 + Math.random() * .14; if (Math.random() < .16) ripple(m.p[0], m.p[2], m.k); for (let i = 0; i < 2; i++) { const a = Math.random() * 2 * PI; toss(m.p[0] + sin(a) * .05, m.p[1] + .02, m.p[2] + cos(a) * .05, [sin(a) * .5, .8 + Math.random() * .8, cos(a) * .5], .025 + Math.random() * .03, m.p[1]); } }
      for (let i = 0; i < M; i++) { const o = drops[i]; if (o.t >= o.life) { Z[i] = 0; continue; } o.t += dt; o.v[1] -= 7.5 * dt; for (let k = 0; k < 3; k++) P[i * 3 + k] += o.v[k] * dt; if (o.v[1] < 0 && P[i * 3 + 1] < o.y) o.t = o.life; Z[i] = o.t >= o.life ? 0 : o.size * min(1, (o.life - o.t) * 4); } dots.attributes.position.needsUpdate = dots.attributes.size.needsUpdate = true;
    }
    /* Lo que hay que tener armado, por tramos, para que la vista lo cargue solo cuando se ve. */
    function units(add) {
      for (const [i,w] of (place.land.polygonWaters || []).entries()) {
        const [a,b,c,d]=w.bounds;
        add('aguacosta'+i,[a,w.level-.1,b],[c,w.level+.1,d],() => polygonSheet(w),{land:true});
      }
      for (const [r, m] of (place.land.rivers || []).entries()) {
        if (Object.hasOwn(m, 'profile') || Object.hasOwn(m, 'levels')) {
          const Lugar = typeof module === 'object' && module.exports ? require('./fh-mundo-lugar.js') : globalThis.FHMundoLugar;
          Lugar.riverProfile(m, m.points?.[0]?.[0], m.points?.[0]?.[1]);
        }
        const segments = riverSegments(m.points);
        for (const [index, {i, a, b, L}] of segments.entries()) {
          const n = max(1, round(L / 20));
          const at = u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], h = m.w / 2;
          for (let k = 0; k < n; k++) {
            const k0 = L * k / n, k1 = L * (k + 1) / n, p = at(k / n), q = at((k + 1) / n);
            const y0 = riverLevel(m, i, k0 / L), y1 = riverLevel(m, i, k1 / L);
            add('agua' + r + '·' + i + '·' + k,
              [min(p[0], q[0]) - h * abs(b[1] - a[1]) / L, min(y0, y1) - .1, min(p[1], q[1]) - h * abs(b[0] - a[0]) / L],
              [max(p[0], q[0]) + h * abs(b[1] - a[1]) / L, max(y0, y1) + .1, max(p[1], q[1]) + h * abs(b[0] - a[0]) / L],
              () => sheet(m, segments, index, k0, k1), {land: true});
          }
        }
      }
      (place.pools || []).forEach((w, i) => add('vaso' + i, [w.x - w.r, w.level - .1, w.z - w.r], [w.x + w.r, w.level + .1, w.z + w.r], () => { w.drawn = w.level; return w.sheet = disc(w); }));
      const by = {}; (place.falls || []).forEach(f => (by[f.of || 'x'] ||= []).push(f)); for (const k in by) { const l = by[k], c = i => l.flatMap(f => [f.a[i], f.b[i]]); add('chorro' + k, [0, 1, 2].map(i => min(...c(i)) - .1), [0, 1, 2].map(i => max(...c(i)) + .3), () => fall(l)); }
      (place.canals || []).forEach((c, e) => { const n = 8; for (let i = 0; i + 1 < c.points.length; i += n) { const l = c.points.slice(i, i + n + 1); add('canal' + e + '·' + i, [0, 1, 2].map(k => min(...l.map(p => p[k])) - .3), [0, 1, 2].map(k => max(...l.map(p => p[k])) + .3), () => strip({...c, points: l})); } });
    }
    const nativeOwnerMesh=({positions,depths,run,swift,indices}={})=>{const n=positions?.length/3;if(!Number.isInteger(n)||n<3||depths?.length!==n||run?.length!==2*n||swift?.length!==n||!Array.isArray(indices)||indices.length%3||![positions,depths,run,swift].every(v=>Array.isArray(v)&&v.every(Number.isFinite))||indices.some(i=>!Number.isInteger(i)||i<0||i>=n))throw new RangeError('native owner water mesh');return mesh(positions,depths,run,swift,indices);};
    return {ripple, splash, step, units, top, drop, nativeOwnerMesh, size: h => { if (spray) spray.material.uniforms.tall.value = h; }, dispose() { nearMap.dispose(); dots.dispose(); top.dispose(); drop.dispose(); if (spray) { scene.remove(spray); spray.material.dispose(); } }};
  }
  return {table, inside, arc, away, create, buildHydrology, deriveChannelProfile, extractChannelNetwork,
    buildRiverMarkDrafts, draftRiverMark};
});
