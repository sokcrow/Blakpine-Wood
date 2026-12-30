/* Contrato de un tramo directo del mapa mundial, sin cargar escenas. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FHMundoTramo = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function resolveEdge(map, originId, destinationId, {canTraverse = () => true} = {}) {
    if (originId === destinationId) return null;
    const origin = map?.nodeById?.get(originId);
    const destination = map?.nodeById?.get(destinationId);
    if (!origin || !destination) return null;
    const step = map.edgesByNode.get(originId)?.find(({nodeId, edge}) =>
      nodeId === destinationId && canTraverse(origin, destination, edge));
    if (!step) return null;
    const {edge, travelDays} = step;
    const waypoints = [...(edge.waypoints || [])];
    if (originId !== edge.from) waypoints.reverse();
    return {edgeId: edge.id, from: originId, to: destinationId, travelDays,
      distanceKm: edge.distanceKm ?? null, type: edge.type, waypoints};
  }

  function routeSeed(identity) {
    let seed = 2166136261;
    for (const char of identity) seed = Math.imul(seed ^ char.codePointAt(0), 16777619) >>> 0;
    return seed;
  }

  // Eje canónico en metros. Una ventana sólo traslada los rasgos que la alcanzan.
  function routeGeography(edge, {world, base = 0, span, width} = {}) {
    const atlas = world?.edges.find(e => e.id === edge.edgeId);
    const from = atlas ? world.nodes.find(n => n.id === atlas.from) : null;
    const to = atlas ? world.nodes.find(n => n.id === atlas.to) : null;
    if (world && (!from || !to || atlas.type !== 'terrestre' ||
        !(from.id === edge.from && to.id === edge.to || from.id === edge.to && to.id === edge.from)))
      throw new RangeError('Extremos de atlas incompatibles');
    const identity = JSON.stringify([world?.meta.id ?? 'local', edge.edgeId,
      from?.id ?? edge.from, to?.id ?? edge.to]);
    const seed = routeSeed(edge.edgeId);
    const center = base + span / 2;
    if (!Number.isSafeInteger(base) || base < 0 || !Number.isSafeInteger(span) || span < 96 || span > 104 ||
        !Number.isSafeInteger(center * 2) || !Number.isFinite(width) || width <= 0 || width > 6)
      throw new RangeError('Ventana geográfica inválida');
    // El atlas usa unidades de mapa. La escala sólo ancla el ruido del corredor visual.
    const origin = from ? [from.x * 128, from.y * 128 + center] : [0, center];
    const biome = /montaña|cumbre|sierra/i.test(from?.biome) ? 'montana' : 'bosque';
    return {min:span, max:span, width, exteriorRelief:{biome, origin},
      geography:{identity, seed, center, from:from?.id ?? edge.from}};
  }

  function geographicMarks({identity, center}, half) {
    const marks = [];
    const low = center - half, high = center + half;
    // Los vértices vecinos se incluyen más allá del borde para conservar la tangente.
    const points = [];
    for (let i = Math.floor((low - 8) / 32); i <= Math.ceil((high + 8) / 32); i++) {
      points.push([13 + routeSeed(identity + '/rio/' + i) % 10, i * 32 - center]);
    }
    marks.push({kind:'rio', type:'rio', id:identity + '/rio', w:5, bank:2, deep:1,
      level:-.4, speed:.3, points});
    // Crestas solapadas y cubetas separadas del firme. El índice pertenece al camino entero.
    for (let i = Math.floor((low - 64) / 80); i <= Math.ceil((high + 64) / 80); i++) {
      const id = identity + '/cresta/' + i, key = routeSeed(id);
      const z = i * 80 + key % 24 - center;
      if (Math.abs(z) < half + 62)
        marks.push({kind:'colina', id, x:-45 - key % 9, z, rx:36, rz:62, h:12 + key % 12});
    }
    const offset = 90 + routeSeed(identity + '/lagos') % 60;
    for (let i = Math.ceil((low - 24 - offset) / 360); i <= Math.floor((high + 24 - offset) / 360); i++) {
      const z = i * 360 + offset - center;
      const polygon = Array.from({length:24}, (_, j) => {
        const angle = j * Math.PI / 12;
        return [39 + 13 * Math.cos(angle), z + 20 * Math.sin(angle)];
      });
      marks.push({kind:'llano', x:39, z, w:27, d:41, y:0, soft:4});
      marks.push({kind:'agua_poligono', type:'lago', id:identity + '/lago/' + i,
        level:-.2, deep:2.5, speed:0, polygon});
    }
    return marks;
  }

  function buildRouteGeometry(edge, options = {}) {
    const id = value => typeof value === 'string' && value.trim().length > 0;
    if (!edge || !id(edge.edgeId) || !id(edge.from) || !id(edge.to) || edge.from === edge.to ||
        edge.type !== 'terrestre' || !Number.isFinite(edge.distanceKm) || edge.distanceKm <= 0) {
      throw new RangeError('Tramo terrestre o distancia inválidos');
    }
    if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('Opciones inválidas');
    const {metersPerKm = 6, min = 96, max = 180, width = 3, margin = 12, exteriorRelief} = options;
    if (![metersPerKm, min, max, width, margin].every(n => Number.isFinite(n) && n > 0) ||
        min > max || width > min || margin < width) throw new RangeError('Escala o dimensiones inválidas');
    const scaled = edge.distanceKm * metersPerKm;
    const visualMeters = Math.max(min, Math.min(max, scaled));
    const size = visualMeters + 2 * margin, {biome, origin} = exteriorRelief ?? {};
    if (!Number.isFinite(scaled) || !Number.isFinite(size)) throw new RangeError('Distancia visual inválida');
    if (exteriorRelief !== undefined && (!Number.isInteger(size) || size > 128 ||
        !['pradera', 'bosque', 'colinas', 'montana', 'montaña', 'costa', 'ribera', 'pantano'].includes(biome) ||
        !Array.isArray(origin) || origin.length !== 2 || !Number.isFinite(origin[0]) || !Number.isFinite(origin[1])))
      throw new RangeError('Sector exterior inválido: tamaño entero ≤ 128 m, origen finito y bioma válido');
    const {geography} = options;
    const seed = geography?.seed ?? routeSeed(edge.edgeId);
    const canonical = [[0, -visualMeters / 2], [0, 0], [0, visualMeters / 2]];
    const forward = geography ? edge.from === geography.from : edge.from < edge.to;
    const centerline = (forward ? canonical : [...canonical].reverse()).map(p => [...p]);
    const yaw = Math.atan2(centerline[1][0] - centerline[0][0], centerline[1][1] - centerline[0][1]);
    const spot = at => ({at: [...at], yaw});
    const sign = (name, at) => [name, ...at, [...at]];
    return {
      edgeId: edge.edgeId, seed, distanceKm: edge.distanceKm, metersPerKm, visualMeters,
      land: {size, step: 1, wave: 0, ...(exteriorRelief !== undefined && {exteriorRelief: {biome, origin: origin.slice()}}), marks: [
        {kind: 'llano', x: 0, z: 0, w: width + 2, d: geography ? size : visualMeters + margin, yaw: 0, y: 0, soft: 2},
        {kind: 'camino', points: geography ? [[0,-size/2],[0,size/2]] : canonical, w: width},
        ...(geography ? geographicMarks(geography, size / 2) : [])
      ]},
      centerline,
      streets: {points: canonical.map(p => [...p]), links: [[0, 1], [1, 2]]},
      spawn: [...centerline[0]],
      spots: {entry: spot(centerline[0]), exit: spot(centerline[centerline.length - 1])},
      signs: [sign('Inicio del camino', centerline[0]), sign('Fin del camino', centerline[centerline.length - 1])]
    };
  }

  function buildRoutePlaceSpec(resolvedEdge, options = {}) {
    const geometry = buildRouteGeometry(resolvedEdge, options);
    const {edgeId, seed, distanceKm, metersPerKm, visualMeters, land, centerline,
      spawn, spots, signs, streets} = geometry;
    const {from, to, type, travelDays} = resolvedEdge;
    const localName = value => {
      const name = typeof value === 'string' ? value.trim() : '';
      const words = name.split(/[^\p{L}\p{N}_:-]+/u);
      return [edgeId, from, to].some(id => name === id || words.includes(id)) ? '' : name;
    };
    const fromName = localName(options.fromName);
    const toName = localName(options.toName);
    if (fromName) signs[0][0] = fromName;
    if (toName) signs[1][0] = toName;

    const {vegetation = false, river = false, sample} = options;
    const roadHalf = land.marks[1].w / 2;
    let riverEdge = options.geography ? 25 : -Infinity;
    if (river === true) {
      // El cauce queda entre el llano y los pinos incluso si sample aún no incluye el río.
      const half = land.size / 2;
      const x = Math.max(7, roadHalf + 5), w = 4, bend = .5;
      riverEdge = x + bend + w / 2;
      if (riverEdge > half) throw new RangeError('Sin espacio lateral para el río');
      land.marks.push({kind: 'rio', w, bank: 1.5, deep: .8, level: -.2, speed: .3,
        points: [[x, -half], [x, -half * .75], [x + bend, -half / 2], [x - bend, 0], [x, half * .75], [x, half]]});
    }
    const things = [];
    if (vegetation === true && ['bosque', 'colinas'].includes(land.exteriorRelief?.biome) &&
        typeof sample?.ground === 'function' && typeof sample.water === 'function') {
      // La copa del pino nativo alcanza .235 * 1.08 * h. Muestreamos el disco máximo.
      const radius = 1.25;
      const offsets = [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius]];
      const suitable = (x, z) => {
        try {
          const {y, n} = sample.ground(x, z);
          const level = sample.water(x, z);
          return Number.isFinite(y) && Number.isFinite(n[1]) && n[1] >= .96 && n[1] <= 1 &&
            (level === -Infinity || Number.isFinite(level) && level < y);
        } catch {
          return false;
        }
      };
      let state = options.geography ? routeSeed(options.geography.identity + '/arboles/' + options.geography.center) : seed;
      const random = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
      };
      // Cuatro grupos en el eje canónico. Cada candidato consume su semilla aunque se descarte.
      for (const fraction of [-.34, -.12, .12, .34]) {
        const side = random() < .5 ? -1 : 1;
        const center = fraction * visualMeters;
        for (const dz of [-6.5, 0, 6.5]) {
          const x = side * (12 + random() * 6);
          const z = center + dz + random() - .5;
          const h = 3.5 + random();
          const treeSeed = state;
          if (Math.abs(x) <= roadHalf + radius + 1 || Math.abs(x) + radius + 1 >= land.size / 2 ||
              (x > 0 && x <= riverEdge + radius + 1) ||
              Math.abs(z) + radius + 1 >= visualMeters / 2 ||
              things.some(t => Math.hypot(t.x - x, t.z - z) < 2 * radius + 3) ||
              !offsets.every(([dx, dz]) => suitable(x + dx, z + dz))) continue;
          things.push({kind: 'tree', tipo: 'pino', x, z, h, r: .24, seed: treeSeed});
        }
      }
    }

    return {
      id: 'tramo:' + edgeId,
      name: localName(options.name) || (toName ? 'Camino a ' + toName : 'Camino'),
      route: {edgeId, from, to, type, travelDays, distanceKm, metersPerKm, visualMeters, centerline},
      seed, spawn, yaw: spots.entry.yaw,
      land: {...land, seed},
      spots, signs, streets,
      things, people: [], tasks: []
    };
  }

  // El orden from → to del atlas fija el eje +Z. Cada consulta crea una sola baldosa.
  function buildMetricRouteIndex(edge, options = {}) {
    if (!options || typeof options !== 'object' || Array.isArray(options))
      throw new TypeError('Opciones inválidas');
    const {sectorSize = 128} = options;
    const {id, edgeId = id, from, to, type, distanceKm} = edge ?? {};
    const totalMeters = Number.isFinite(distanceKm) ? distanceKm * 1000 : NaN;
    if (![edgeId, from, to].every(value => typeof value === 'string' && value.trim()) ||
        from === to || type !== 'terrestre' ||
        !(totalMeters > 0 && totalMeters <= Number.MAX_SAFE_INTEGER) ||
        !Number.isSafeInteger(sectorSize) || sectorSize <= 0)
      throw new RangeError('Tramo métrico o tamaño de sector inválido');

    const count = Math.ceil(totalMeters / sectorSize);
    if (!Number.isSafeInteger(count * sectorSize))
      throw new RangeError('Extensión física fuera de rango');

    function sectorAt(progressMeters, direction = 1) {
      if (!Number.isFinite(progressMeters) || progressMeters < 0 || progressMeters > totalMeters)
        throw new RangeError('Progreso fuera del tramo');
      const reverse = direction === -1 || direction === 'reverse';
      if (!reverse && direction !== 1 && direction !== 'forward')
        throw new RangeError('Sentido inválido');

      const meters = reverse ? totalMeters - progressMeters : progressMeters;
      let index = Math.min(Math.floor(meters / sectorSize), count - 1);
      // La resta inversa puede redondear al otro lado de una frontera exacta.
      if (reverse && index > 0 && progressMeters > totalMeters - index * sectorSize) index--;
      else if (reverse && index + 1 < count && progressMeters <= totalMeters - (index + 1) * sectorSize) index++;

      const startMeters = index * sectorSize;
      const endMeters = Math.min(startMeters + sectorSize, totalMeters);
      const tileId = edgeId + ':' + index;
      const seed = routeSeed(tileId);
      return {
        index, tileId, seed, startMeters, endMeters, spanMeters: endMeters - startMeters,
        size: sectorSize, origin: [-sectorSize / 2, startMeters], center: [0, startMeters + sectorSize / 2]
      };
    }

    return {edgeId, from, to, totalMeters, sectorSize, count, sectorAt};
  }

  function routeSectorWindow(index, progressMeters, lateralMeters = 0, options = {}) {
    if (!options || typeof options !== 'object' || Array.isArray(options))
      throw new TypeError('Opciones inválidas');
    const {reverse = false, endpointHalo = false} = options;
    if (typeof reverse !== 'boolean' || typeof endpointHalo !== 'boolean') throw new TypeError('Sentido o halo inválido');
    const {edgeId, from, to, sectorSize: size, count, totalMeters} = index ?? {};
    if (![edgeId, from, to].every(value => typeof value === 'string' && value.trim()) ||
        from === to || !Number.isFinite(totalMeters) || totalMeters <= 0 ||
        !Number.isSafeInteger(size) || size <= 0 || !Number.isSafeInteger(count) ||
        count !== Math.ceil(totalMeters / size) || !Number.isSafeInteger(count * size) ||
        typeof index.sectorAt !== 'function')
      throw new RangeError('Índice métrico inválido');
    if (!Number.isFinite(lateralMeters)) throw new RangeError('Desplazamiento lateral inválido');

    // sectorAt valida el progreso y resuelve las fronteras en ambos sentidos.
    const {index: iz} = index.sectorAt(progressMeters, reverse ? -1 : 1);
    if (!Number.isSafeInteger(iz) || iz < 0 || iz >= count)
      throw new RangeError('Sector fuera del tramo');
    const half = size / 2;
    let ix = Math.floor((lateralMeters + half) / size);
    // La suma también puede redondear un lateral justo por debajo del límite.
    if (lateralMeters < ix * size - half) ix--;
    else if (lateralMeters >= ix * size + half) ix++;
    if (!Number.isSafeInteger(ix) || (Math.abs(ix) + 1) * size > Number.MAX_SAFE_INTEGER - Math.ceil(half))
      throw new RangeError('Ventana lateral fuera de rango');

    // El relieve comparte una semilla por tramo incluso al cambiar de ventana.
    const seed = routeSeed(edgeId);
    const tiles = [];
    let current;
    const first = endpointHalo && iz === 0 ? -1 : Math.max(0, iz - 1);
    const last = endpointHalo && iz === count - 1 ? count : Math.min(count - 1, iz + 1);
    if (!Number.isSafeInteger((last + 1) * size)) throw new RangeError('Halo fuera de rango');
    // Los halos sólo aportan soporte físico fuera de la ruta, nunca progreso.
    for (let z = first; z <= last; z++) {
      const physicalStart = z * size, halo = z < 0 || z >= count;
      const startMeters = halo ? (z < 0 ? 0 : totalMeters) : physicalStart;
      const endMeters = halo ? startMeters : Math.min(startMeters + size, totalMeters);
      // El último sector conserva su tamaño físico aunque el tramo termine antes.
      for (let x = ix - 1; x <= ix + 1; x++) {
        const tile = {
          tileId: edgeId + ':' + x + ':' + z, ix: x, iz: z, seed, size,
          origin: [x * size - half, physicalStart], center: [x * size, physicalStart + half],
          startMeters, endMeters, spanMeters: endMeters - startMeters, ...(halo && {halo:true})
        };
        tiles.push(tile);
        if (x === ix && z === iz) current = tile;
      }
    }
    const world = [lateralMeters, reverse ? totalMeters - progressMeters : progressMeters];
    const local = [world[0] - current.center[0], world[1] - current.center[1]];
    return {edgeId, ix, iz, world, local, current, tiles};
  }

  // Arco horizontal canónico: el atlas conserva su longitud nominal en Z.
  // project sólo acepta el vecino más cercano si puede certificarlo localmente.
  function createRouteArc(polyline, options = {}) {
    const {nominalMeters, startX = 0, endX = 0} = options ?? {};
    const finite = Number.isFinite;
    if (!options || typeof options !== 'object' || Array.isArray(options) ||
        !finite(nominalMeters) || nominalMeters <= 0 || !finite(startX) || !finite(endX) ||
        !Array.isArray(polyline) || polyline.length < 2 || polyline.length > 100000 ||
        ![...polyline].every(p => Array.isArray(p) && p.length === 2 && [...p].every(finite))) throw new RangeError('Polilínea métrica inválida');
    const points = Object.freeze(polyline.map(p => Object.freeze([...p]))), n = points.length;
    if (points[0][0] !== startX || points[0][1] !== 0 || points[n-1][0] !== endX || points[n-1][1] !== nominalMeters) throw new RangeError('Extremos métricos inválidos');
    const cumulative = new Float64Array(n), lengths = new Float64Array(n-1);
    for (let i=1; i<n; i++) {
      const [x,z]=points[i], [u,v]=points[i-1], length=Math.hypot(x-u,z-v), total=cumulative[i-1]+length;
      if (!(z>v && finite(total) && total>cumulative[i-1] && total<=Number.MAX_SAFE_INTEGER)) throw new RangeError('Tramo de arco inválido');
      lengths[i-1]=length; cumulative[i]=total;
    }
    const arcMeters=cumulative[n-1];
    const upper = (value, get) => { let lo=0,hi=n; while(lo<hi){const mid=Math.floor((lo+hi)/2);if(get(mid)<=value)lo=mid+1;else hi=mid;}return lo; };
    const reverseFlag = opts => { if (!opts || typeof opts!=='object' || Array.isArray(opts) || (opts.reverse!==undefined && typeof opts.reverse!=='boolean')) throw new TypeError('Sentido de arco inválido'); return opts.reverse===true; };
    function positionAt(progressMeters, opts={}) {
      const reverse=reverseFlag(opts);
      if (!finite(progressMeters) || progressMeters<0 || progressMeters>arcMeters) throw new RangeError('Progreso fuera del arco');
      let canonical=reverse?arcMeters-progressMeters:progressMeters;
      let i=Math.min(n-2,Math.max(0,upper(canonical,k=>cumulative[k])-1));
      if (reverse) {
        // La resta inversa puede cruzar una unión sólo por redondeo.
        for (const k of [i,i+1]) if (progressMeters===arcMeters-cumulative[k]) { canonical=cumulative[k]; i=Math.max(0,Math.min(n-2,k-1)); break; }
      }
      const a=points[i], b=points[i+1], dx=b[0]-a[0], dz=b[1]-a[1];
      const t=canonical===cumulative[i]?0:canonical===cumulative[i+1]?1:Math.max(0,Math.min(1,(canonical-cumulative[i])/lengths[i]));
      const point=t===0?[...a]:t===1?[...b]:[a[0]+dx*t,a[1]+dz*t];
      return {point,yaw:Math.atan2(reverse?-dx:dx,reverse?-dz:dz),segmentIndex:i,canonicalMeters:canonical,progressMeters,atEnd:progressMeters===arcMeters};
    }
    function project(x,z,opts={}) {
      const reverse=reverseFlag(opts), {maxDistance=16}=opts;
      if (!finite(x) || !finite(z) || !finite(maxDistance) || maxDistance<=0 || maxDistance>128) throw new RangeError('Consulta de arco inválida');
      if (z<0 || z>nominalMeters) return null;
      const center=Math.min(n-2,Math.max(0,upper(z,k=>points[k][1])-1));
      let left=center-1,right=center+1,checks=0,best=null,ambiguous=false;
      const tieEps=1e-9;
      const lower=i=>i<0||i>=n-1?Infinity:Math.max(0,points[i][1]-z,z-points[i+1][1]);
      function test(i) {
        const a=points[i],b=points[i+1],dx=b[0]-a[0],dz=b[1]-a[1],length=lengths[i];
        const dot=(x-a[0])*(dx/length)+(z-a[1])*(dz/length);
        const snap=Math.min(length*1e-8,32*Number.EPSILON*Math.max(1,Math.abs(dot),length));
        const t=(x===a[0]&&z===a[1])||dot<=snap?0:(x===b[0]&&z===b[1])||dot>=length-snap?1:Math.max(0,Math.min(1,dot/length));
        const px=t===0?a[0]:t===1?b[0]:a[0]+dx*t,pz=t===0?a[1]:t===1?b[1]:a[1]+dz*t;
        const distance=Math.hypot(x-px,z-pz),canonical=t===0?cumulative[i]:t===1?cumulative[i+1]:cumulative[i]+t*length;
        if (distance<=maxDistance) {
          if (!best || distance<best.distance-tieEps) { best={canonical,distance}; ambiguous=false; }
          else if (Math.abs(distance-best.distance)<=tieEps) {
            if (canonical!==best.canonical) ambiguous=true;
            if (distance<best.distance) best={canonical,distance};
          }
        }
        checks++;
      }
      test(center);
      while(Math.min(lower(left),lower(right))<=Math.min(maxDistance,best?best.distance+tieEps:Infinity)) {
        if(checks>=64)return null; // No adivinar si un vecino fuera del presupuesto puede ganar.
        if(lower(left)<=lower(right))test(left--);else test(right++);
      }
      if(!best||ambiguous)return null;
      const progress=reverse?arcMeters-best.canonical:best.canonical, result=positionAt(progress,{reverse}), end=points[reverse?0:n-1];
      return {...result,distance:best.distance,atEnd:x===end[0]&&z===end[1],checks};
    }
    return Object.freeze({points,nominalMeters,arcMeters,positionAt,project});
  }

  return Object.freeze({resolveEdge, routeGeography, buildRouteGeometry, buildRoutePlaceSpec, buildMetricRouteIndex, routeSectorWindow, createRouteArc});
});
