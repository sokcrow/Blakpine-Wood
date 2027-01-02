/* Lumen · mundo sin cuadrícula — el lugar: terreno con relieve, casas, árboles y cosas.
 * Un lugar es una lista de cosas con posición, giro y tamaño libres (datos, no código): así un editor podrá guardarlas igual.
 * Cada cosa se vuelve piezas sólidas (fh-mundo-forma): lo que se ve es exactamente lo que se toca. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(...(typeof module === 'object' && module.exports ? [require('./fh-mundo-forma.js'), require('./fh-mundo-puerta.js'), require('./fh-mundo-agua.js'), require('./fh-mundo-cosas.js'), require('./fh-mundo-oficios.js'), require('./fh-mundo-calor.js'), require('./fh-mundo-muebles.js'), require('./fh-mundo-taberna.js'), require('./fh-mundo-casas.js'), require('./fh-mundo-granja.js')] : [root.FHMundoForma, root.FHMundoPuerta, root.FHMundoAgua, root.FHMundoCosas, root.FHMundoOficios, root.FHMundoCalor, root.FHMundoMuebles, root.FHMundoTaberna, root.FHMundoCasas, root.FHMundoGranja || {things: {}}])));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoLugar = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (F, G, W, C, O, Q, M, B, K, Granja) {
  'use strict';
  const {sin, cos, hypot, min, max, abs, floor, PI} = Math, clamp = (v, a, b) => max(a, min(b, v)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hash = (x, y, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const noise = (x, y, s) => { const i = floor(x), j = floor(y), u = ease(0, 1, x - i), v = ease(0, 1, y - j), a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const line = (p, x, z) => { let best = 1e9; for (let i = 0; i + 1 < p.length; i++) { const [a, b] = p[i], [c, d] = p[i + 1], l = (c - a) ** 2 + (d - b) ** 2, t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / (l || 1), 0, 1); best = min(best, hypot(x - a - (c - a) * t, z - b - (d - b) * t)); } return best; };

  // Consulta optativa de una sola cadena H3, sin convertirla en marca de terreno.
  function riverDraftProfile(draft, x, z) {
    const {id, nodeIds, points, levels, widths, depths, speeds, kinds, basinId, unresolvedInlet, ready} = draft ?? {};
    const arrays = [nodeIds, points, levels, widths, depths, speeds, kinds];
    const validId = value => Number.isInteger(value) && value >= 0 && value < 262144;
    if (!Number.isFinite(x) || !Number.isFinite(z) || ready !== false || !validId(id) ||
        !Array.isArray(points) || points.length < 2 || points.length > 262144 ||
        !arrays.every(values => Array.isArray(values) && values.length === points.length) ||
        nodeIds[0] !== id || typeof unresolvedInlet !== 'boolean' ||
        (unresolvedInlet ? !validId(basinId) : basinId !== null))
      throw new RangeError('Borrador de río H3 inválido');

    const seen = new Set();
    const dryKinds = new Set(['plain', 'stream', 'transition', 'cascade', 'outlet']);
    let best = null;
    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      if (!arrays.every(values => Object.hasOwn(values, i)) || !validId(nodeIds[i]) || seen.has(nodeIds[i]) ||
          !Array.isArray(point) || point.length !== 2 || !Object.hasOwn(point, 0) || !Object.hasOwn(point, 1) ||
          !Number.isFinite(point[0]) || !Number.isFinite(point[1]) || !Number.isFinite(levels[i]))
        throw new RangeError('Nodo de borrador H3 inválido o repetido');
      seen.add(nodeIds[i]);

      const last = i === points.length - 1;
      const inlet = last && unresolvedInlet;
      if (inlet) {
        if (kinds[i] !== 'inlet' || widths[i] !== null || depths[i] !== null || speeds[i] !== null)
          throw new RangeError('Entrada de cuenca H3 inválida');
      } else if (!dryKinds.has(kinds[i]) || (!last && kinds[i] === 'outlet') ||
          !Number.isFinite(widths[i]) || widths[i] <= 0 || widths[i] > 8 ||
          !Number.isFinite(depths[i]) || depths[i] <= 0 || depths[i] > 2 ||
          !Number.isFinite(speeds[i]) || speeds[i] < 0 || speeds[i] > 6)
        throw new RangeError('Perfil de nodo H3 inválido');
      if (i === 0) continue;

      const index = i - 1;
      const [ax, az] = points[index], [bx, bz] = point;
      const dx = bx - ax, dz = bz - az, length2 = dx * dx + dz * dz;
      const dot = (x - ax) * dx + (z - az) * dz;
      if (levels[i] > levels[index] || !Number.isFinite(levels[index] - levels[i]) ||
          !Number.isFinite(length2) || length2 === 0 || !Number.isFinite(dot))
        throw new RangeError('Tramo de borrador H3 inválido');
      const t = clamp(dot / length2, 0, 1);
      const distance = t === 1 ? hypot(x - bx, z - bz) : hypot(x - ax - t * dx, z - az - t * dz);
      if (!Number.isFinite(distance)) throw new RangeError('Distancia H3 inválida');
      if (best && distance >= best.distance) continue;
      const length = hypot(dx, dz);
      best = {index, t, distance, flowDir: [dx / length, dz / length]};
    }

    const {index, t} = best;
    const interpolate = values => {
      const a = values[index], b = values[index + 1];
      return a === b ? a : (1 - t) * a + t * b;
    };
    // La cota de la cuenca es conocida, pero el tramo de entrada carece de dimensiones y velocidad.
    const unresolved = unresolvedInlet && index === points.length - 2;
    return {...best, level: interpolate(levels), width: unresolved ? null : interpolate(widths),
      depth: unresolved ? null : interpolate(depths), speedMps: unresolved ? null : interpolate(speeds),
      status: unresolved ? 'unresolved' : 'ok', basinId, unresolvedInlet};
  }

  // El terreno reutiliza los tramos validados en cada consulta.
  function riverProfile(mark, x, z) {
    return prepareRiver(mark)(x, z);
  }

  function prepareRiver(mark) {
    const {kind, points, levels, w: width, deep: depth, bank, profile} = mark ?? {};
    if (kind !== 'rio' || (profile !== 'U' && profile !== 'V') ||
        !Array.isArray(points) || points.length < 2 || !Array.isArray(levels) || levels.length !== points.length ||
        ![width, depth, bank].every(Number.isFinite) || width <= 0 || depth <= 0 || bank <= 0 || bank > width / 2)
      throw new RangeError('Perfil de río inválido');

    const segments = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (!Array.isArray(p) || p.length !== 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !Number.isFinite(levels[i]))
        throw new RangeError('Punto o nivel de río inválido');
      if (i === 0) continue;
      const [ax, az] = points[i - 1], dx = p[0] - ax, dz = p[1] - az;
      const start = levels[i - 1], end = levels[i];
      if (end > start) throw new RangeError('Nivel de río ascendente');
      if (dx === 0 && dz === 0) {
        if (end !== start) throw new RangeError('Cambio de nivel sin recorrido');
        continue;
      }
      const length2 = dx * dx + dz * dz;
      if (!Number.isFinite(length2) || length2 === 0)
        throw new RangeError('Proyección de río inválida');
      const length = hypot(dx, dz);
      segments.push({index: i - 1, ax, az, bx: p[0], bz: p[1], dx, dz, length2, start, end, flowDir: [dx / length, dz / length]});
    }
    if (!segments.length) throw new RangeError('Río sin recorrido');
    return function sample(x, z) {
      if (!Number.isFinite(x) || !Number.isFinite(z)) throw new RangeError('Perfil de río inválido');
      let best = null;
      for (const {index, ax, az, bx, bz, dx, dz, length2, start, end, flowDir} of segments) {
        const dot = (x - ax) * dx + (z - az) * dz;
        if (!Number.isFinite(dot)) throw new RangeError('Proyección de río inválida');
        const t = clamp(dot / length2, 0, 1);
        const distance = t === 1 ? hypot(x - bx, z - bz) : hypot(x - ax - t * dx, z - az - t * dz);
        if (!Number.isFinite(distance)) throw new RangeError('Distancia de río inválida');
        // En vértices y cruces gana el primer tramo en orden de recorrido.
        if (best && distance >= best.distance) continue;
        const level = start === end ? start : (1 - t) * start + t * end;
        best = {index, t, distance, level, width, depth, bank, flowDir};
      }
      return best;
    };
  }

  function inWater(m, x, z) {
    if (x < m.bounds[0] || x > m.bounds[2] || z < m.bounds[1] || z > m.bounds[3]) return false;
    let inside = false;
    for (let i=0,j=m.polygon.length-1;i<m.polygon.length;j=i++) {
      const [a,b]=m.polygon[i], [c,d]=m.polygon[j];
      if ((b>z)!==(d>z) && x<a+(c-a)*(z-b)/(d-b)) inside=!inside;
    }
    return inside;
  }

  /* Terreno: ondulación suave más rasgos (colina, hoyo, zanja, camino, llano). Se muestrea fino, pero nada se mueve por casillas. */
  function terrain({size = 96, seed = 1, wave = .5, marks = [], step = .75, exteriorRelief, regionalRelief, malla = null} = {}, {authorizeWater} = {}) {
    const materialRoads = new Set();
    for (const m of marks) {
      if (!('materialOnly' in m)) continue;
      if (!Object.hasOwn(m, 'materialOnly') || typeof m.materialOnly !== 'boolean' || m.kind !== 'camino')
        throw new RangeError('materialOnly requiere un booleano propio de camino');
      if (m.materialOnly) materialRoads.add(m);
    }
    const rivers = marks.filter(m => m.kind === 'rio');
    const riverSamples = new Map();
    for (const m of rivers) {
      if (Object.hasOwn(m, 'profile') || Object.hasOwn(m, 'levels')) riverSamples.set(m, prepareRiver(m));
    }
    // origin es el centro mundial. Los vecinos comparten perfil, semilla y paso.
    let exteriorHeight;
    let regionalOrigin;
    const regional = regionalRelief !== undefined;
    if (regional && exteriorRelief !== undefined) throw new RangeError('Perfiles de relieve incompatibles');
    if (regional || exteriorRelief !== undefined) {
      const relief = (regional ? regionalRelief : exteriorRelief) ?? {};
      const {biome} = relief, origin = regional ? relief.originMetric : relief.origin;
      if (!Number.isFinite(size) || size <= 0 || size > (regional ? 512 : 128) || !Number.isFinite(step) || step < (regional ? .5 : .25) ||
          !Number.isInteger(size / step) || size / step * step !== size || !Number.isFinite(seed) ||
          !Array.isArray(origin) || origin.length !== 2 || !Number.isFinite(origin[0]) || !Number.isFinite(origin[1])) {
        if (regional) throw new RangeError('Sector regional inválido: origen y semilla finitos, tamaño ≤ 512 m y paso ≥ 0.5 m que divida el tamaño');
        throw new RangeError('Sector exterior inválido: origen y semilla finitos, tamaño ≤ 128 m y paso ≥ 0.25 m que divida el tamaño');
      }
      // Amplitud en metros de cada capa, de mayor a menor longitud de onda.
      const profiles = {
        pradera: [1.6, .32, .06], bosque: [3.5, 1.3, .38], colinas: [9, 2.8, .55],
        montana: [18, 6, 1.3], costa: [1.1, .24, .05], ribera: [.8, .18, .04], pantano: [.45, .14, .035]
      };
      const key = biome === 'montaña' ? 'montana' : biome;
      if (typeof key !== 'string' || !Object.hasOwn(profiles, key)) throw new RangeError('Bioma exterior inválido');
      const [large, medium, small] = profiles[key], [ox, oz] = origin;
      const residual = (u, v) => {
        const broad = noise(u / 36, v / 36, seed) - .5;
        const ridge = key === 'montana' ? .5 - 2 * abs(broad) : broad;
        return large * ridge + medium * (noise(u / 12, v / 12, seed + 7) - .5) + small * (noise(u / 4, v / 4, seed + 13) - .5);
      };
      if (regional) {
        const {datumElevationM, sampleHeightMetric} = relief;
        if (!Number.isFinite(datumElevationM) || typeof sampleHeightMetric !== 'function')
          throw new RangeError('El relieve regional requiere un datum finito y un muestreador métrico');
        // Validar los mismos offsets que usa raw antes de muestrear la grilla.
        regionalOrigin = [ox, oz];
        const half = size / 2;
        for (const center of regionalOrigin) {
          let previous = center - half;
          const end = center + half;
          if (!Number.isFinite(previous) || !Number.isFinite(end) || !(previous < center && center < end))
            throw new RangeError('Límites regionales no representables');
          for (let i = 1; i <= size / step; i++) {
            const current = center + (i * step - half);
            if (!Number.isFinite(current) || current <= previous || current > end)
              throw new RangeError('Grilla regional no representable');
            previous = current;
          }
        }
        // Cota regional en metros y datum común a los vecinos. El detalle local es procedural.
        exteriorHeight = (x, z) => {
          const u = ox + x, v = oz + z, elevation = sampleHeightMetric(u, v);
          if (!Number.isFinite(elevation)) throw new RangeError('Cota regional inválida');
          const y = elevation - datumElevationM + residual(u, v);
          if (!Number.isFinite(Math.fround(y))) throw new RangeError('Altura regional fuera de rango');
          return y;
        };
      } else {
        exteriorHeight = (x, z) => residual(ox + x, oz + z);
      }
    }
    const n = Math.ceil(size / step) + 1, half = size / 2, Y = new Float32Array(n * n), tone = new Uint8Array(n * n);
    const noCarveMarks=marks.filter(m=>'noCarve' in m);
    let approvedWater=null;
    if(noCarveMarks.length){
      const m=noCarveMarks[0];
      if(noCarveMarks.length!==1||marks.some(o=>o!==m&&(o.kind==='rio'||o.kind==='agua_poligono'))||!Object.hasOwn(m,'noCarve')||m.noCarve!==true||m.kind!=='agua_poligono'||m.type!=='lake'||m.connectedBoundary!=='north'||m.deep!==0||!regional||!Number.isFinite(m.level)||typeof m.id!=='string'||!Array.isArray(m.polygon)||m.polygon.length<3||m.polygon.length>4096||!m.polygon.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||typeof authorizeWater!=='function')throw new RangeError('Native flood authorization required');
      const descriptor=Object.freeze({...m,polygon:Object.freeze(m.polygon.map(p=>Object.freeze(p.slice())))});
      if(authorizeWater(Object.freeze({kind:'native-connected-lake-no-carve',mark:m,descriptor,size,seed,step,regionalRelief}))!==true)throw new RangeError('Native flood denied');
      approvedWater=descriptor;
    }
    const polygonWaters = marks.filter(m => m.kind === 'agua_poligono').map(m => {
      if(m===noCarveMarks[0])m=approvedWater;
      const x=m.polygon.map(p=>p[0]), z=m.polygon.map(p=>p[1]);
      return {...m,shore:[...m.polygon,m.polygon[0]],bounds:[min(...x),min(...z),max(...x),max(...z)]};
    });
    // Pintura de parcelas/plazas: no modifica altura ni la física. Anillos en metros centrados, regla par/impar.
    const denseSurface = a => Array.isArray(a) && Array.from(a).every((_,i)=>Object.hasOwn(a,i));
    const surfaceCross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const surfaceSame=(a,b)=>a[0]===b[0]&&a[1]===b[1];
    const surfaceOn=(a,b,p)=>abs(surfaceCross(a,b,p))<1e-9&&p[0]>=min(a[0],b[0])-1e-9&&p[0]<=max(a[0],b[0])+1e-9&&p[1]>=min(a[1],b[1])-1e-9&&p[1]<=max(a[1],b[1])+1e-9;
    const surfaceIntersects=(a,b,c,d)=>{const p=surfaceCross(a,b,c),q=surfaceCross(a,b,d),r=surfaceCross(c,d,a),t=surfaceCross(c,d,b);return ((p>1e-9&&q< -1e-9||p< -1e-9&&q>1e-9)&&(r>1e-9&&t< -1e-9||r< -1e-9&&t>1e-9))||surfaceOn(a,b,c)||surfaceOn(a,b,d)||surfaceOn(c,d,a)||surfaceOn(c,d,b);};
    const surfaces = marks.flatMap(m=>{
      if(m.kind!=='superficie_poligono'||!['tierra','piedra'].includes(m.material)||!denseSurface(m.rings)||!m.rings.length) return [];
      const rings=[];for(const input of m.rings){
        if(!denseSurface(input)||input.length<3||!input.every(p=>denseSurface(p)&&p.length===2&&p.every(Number.isFinite))) return [];
        const polygon=surfaceSame(input[0],input[input.length-1])?input.slice(0,-1):input;
        if(polygon.length<3||polygon.length>4096)return [];
        for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length];if(surfaceSame(a,b))return [];
          for(let j=i+2;j<polygon.length;j++){if(i===0&&j===polygon.length-1)continue;if(surfaceIntersects(a,b,polygon[j],polygon[(j+1)%polygon.length]))return [];}
          for(const ring of rings)for(let j=0;j<ring.polygon.length;j++)if(surfaceIntersects(a,b,ring.polygon[j],ring.polygon[(j+1)%ring.polygon.length]))return [];
        }
        let bounds=[Infinity,Infinity,-Infinity,-Infinity],area=0;for(let i=0;i<polygon.length;i++){const [x,z]=polygon[i],[u,v]=polygon[(i+1)%polygon.length];bounds=[min(bounds[0],x),min(bounds[1],z),max(bounds[2],x),max(bounds[3],z)];area+=x*v-z*u;}
        if(!Number.isFinite(area)||abs(area)<1e-9)return [];rings.push({polygon,bounds});
      }
      return [{rings,value:m.material==='piedra'?2:1}];
    });
    // Índice espacial de pintura: candidato local por celda, sin tocar malla/altura.
    const surfaceBucket=16,buckets=new Map(),globalSurfaces=[],noSurfaces=[],side=Math.ceil((n-1)*step/surfaceBucket)+1,gridMax=(n-1)*step-half;
    if(surfaces.length)for(const surface of surfaces){
      let bx0=Infinity,bz0=Infinity,bx1=-Infinity,bz1=-Infinity;
      for(const ring of surface.rings){const [x0,z0,x1,z1]=ring.bounds;bx0=min(bx0,x0);bz0=min(bz0,z0);bx1=max(bx1,x1);bz1=max(bz1,z1);}
      if(bx1< -half||bz1< -half||bx0>gridMax||bz0>gridMax)continue;
      const i0=floor((max(-half,bx0)+half)/surfaceBucket),i1=floor((min(gridMax,bx1)+half)/surfaceBucket),j0=floor((max(-half,bz0)+half)/surfaceBucket),j1=floor((min(gridMax,bz1)+half)/surfaceBucket);
      if((i1-i0+1)*(j1-j0+1)>4096){globalSurfaces.push(surface);continue;}
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const key=j*side+i;let list=buckets.get(key);if(!list)buckets.set(key,list=[]);list.push(surface);}
    }
    const terrainMarks = marks.some(m=>m.kind==='superficie_poligono')?marks.filter(m=>m.kind!=='superficie_poligono'):marks;
    const gravelRoads = new Set();
    for (const m of terrainMarks) {
      if (m.kind !== 'camino') continue;
      const hasSurface = Object.hasOwn(m, 'surface');
      if (!hasSurface && !Object.hasOwn(m, "materialOnly")) continue;
      if (hasSurface && m.surface !== 'grava') throw new RangeError('Superficie de camino inválida');
      const {w, points} = m;
      if (!Number.isFinite(w) || w <= 0 || !Array.isArray(points) || points.length < 2)
        throw new RangeError('Ancho o trazado de camino de grava inválido');
      if (hasSurface && Object.hasOwn(m, 'stoneCenterWidth') &&
          (!Number.isFinite(m.stoneCenterWidth) || m.stoneCenterWidth <= 0 || m.stoneCenterWidth > w))
        throw new RangeError('Ancho central de piedra inválido');
      for (let i = 0; i < points.length; i++) {
        const point = points[i];
        if (!Object.hasOwn(points, i) || !Array.isArray(point) || point.length !== 2 ||
            !Object.hasOwn(point, 0) || !Object.hasOwn(point, 1) ||
            !Number.isFinite(point[0]) || !Number.isFinite(point[1]))
          throw new RangeError('Punto de camino de grava inválido');
        if (i > 0 && surfaceSame(points[i - 1], point))
          throw new RangeError('Segmento de camino de grava degenerado');
      }
      if (hasSurface) gravelRoads.add(m);
    }
    // El borde del camino comparte el espacio del relieve incluso en el margen de la ventana.
    const [roadX, roadZ] = regionalOrigin ?? exteriorRelief?.origin ?? [0, 0];
    const raw = (x, z) => {
      let roadInfluence = 0, engravingInfluence = 0;
      let y = exteriorHeight ? exteriorHeight(x, z) :
        (noise(x / 15, z / 15, seed) - .5) * 2.2 * wave + (noise(x / 5, z / 5, seed + 7) - .5) * .42 * wave;
      let path = 0, rock = 0, wet = 0, gravel = false;
      for (const m of terrainMarks) {
        if (m.kind === 'colina') { const d = hypot((x - m.x) / (m.rx || m.r), (z - m.z) / (m.rz || m.r)); if (d < 1) y += m.h * ease(0, 1, m.steep ? min(1, (1 - d) * m.steep) : 1 - d); }
        else if (m.kind === 'zanja') { const d = line(m.points, x, z); y -= m.h * (1 - ease(m.w / 2 - .35, m.w / 2 + .35, d)); if (d < m.w / 2 + .3) rock = 1; }
        else if (m.kind === 'camino') {
          const d = line(m.points, x, z) + (noise(roadX + x, roadZ + z, seed + 3) - .5) * .7;
          const influence = 1 - ease(m.w / 2 - .35, m.w / 2 + .35, d);
          roadInfluence = max(roadInfluence, influence);
          if (!materialRoads.has(m)) engravingInfluence = max(engravingInfluence, influence);
          path = max(path, roadInfluence);
          if (influence > .5 && gravelRoads.has(m)) gravel = true;
          // Sin grava se conserva la cobertura acumulada histórica de stone.
          if (Object.hasOwn(m, 'stoneCenterWidth')) {
            if (Number.isFinite(m.stoneCenterWidth) && m.stoneCenterWidth > 0 && m.stoneCenterWidth <= m.w && d <= m.stoneCenterWidth / 2) path = 2;
          } else if (m.stone && (gravelRoads.size ? influence : path) > .5) path = 2;
        }
      }
      y -= .06 * engravingInfluence;
      for (const m of terrainMarks) if (m.kind === 'llano') { const c = cos(m.yaw || 0), s = sin(m.yaw || 0), a = x - m.x, b = z - m.z, u = abs(a * c - b * s) - m.w / 2, v = abs(a * s + b * c) - m.d / 2, k = 1 - ease(0, m.soft || 2.5, hypot(max(0, u), max(0, v))); y += ((m.y || 0) - y) * k; if (m.path) path = max(path, k > .97 ? m.path * (m.stone ? 2 : 1) : 0); }
      if(surfaces.length){
        const key=floor((z+half)/surfaceBucket)*side+floor((x+half)/surfaceBucket);
        for(const surface of buckets.get(key)||noSurfaces) if(surface.rings.reduce((inside,ring)=>inside!==inWater(ring,x,z),false)) path=max(path,surface.value);
        for(const surface of globalSurfaces) if(surface.rings.reduce((inside,ring)=>inside!==inWater(ring,x,z),false)) path=max(path,surface.value);
      }
      // Un río: el lecho baja en talud suave, así que se entra y se sale caminando; donde haya muelle, se trepa.
      for (const m of rivers) {
        const sample = riverSamples.get(m);
        if (sample) {
          const {distance, level, width, depth, bank} = sample(x, z);
          if (distance >= width / 2) continue;
          const k = m.profile === 'U' ? 1 - ease(width / 2 - bank, width / 2, distance) : max(0, 1 - 2 * distance / width);
          y = min(y, y + (level - depth - y) * k);
          wet = max(wet, k);
          if (k > .02 && y < level + .3) rock = 3;
        } else {
          const k = 1 - ease(m.w / 2 - m.bank, m.w / 2, line(m.points, x, z));
          y += (m.level - m.deep - y) * k;
          wet = max(wet, k);
          if (k > .02 && y < m.level + .3) rock = 3;
        }
      }
      for (const m of polygonWaters) if (m.noCarve!==true&&inWater(m,x,z)) {
        y = min(y,m.level-m.deep*ease(0,4,line(m.shore,x,z)));
        wet = 1;
        rock = 3;
      }
      if (!exteriorHeight) {
        const edge = max(abs(x), abs(z)) - (half - 7);
        if (edge > 0) y += edge * edge * .10 * (1 - wet);
      }
      return [y, path, rock, gravel];
    };
    /* Un terreno ya calculado aparte (un distrito de poblado): se toma tal cual. {Y, tone}: n × n. */
    if (malla) { if (malla.Y?.length !== n * n || malla.tone?.length !== n * n) throw new RangeError('La malla no es del tamaño del terreno'); Y.set(malla.Y); tone.set(malla.tone); } else
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const [y, p, r, gravel] = raw(i * step - half, j * step - half);
      Y[j * n + i] = y;
      tone[j * n + i] = r ? r > 1 ? r : 2 : p > 1.5 ? 4 : gravel ? 5 : p > .5 ? 1 : 0;
    }
    const at = (i, j) => Y[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)];
    const nativeFlood=new Map();
    for(const mark of polygonWaters)if(mark.noCarve===true){
      const connected=new Uint8Array(n*n),queue=new Int32Array(n*n);let read=0,write=0;
      for(let i=0;i<n;i++){if(!(Y[i]<mark.level))throw new RangeError('Native north lake boundary not flooded');connected[i]=1;queue[write++]=i;}
      while(read<write){const k=queue[read++],i=k%n,j=floor(k/n);for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]]){const x=i+dx,z=j+dz,m=z*n+x;if(x<0||z<0||x>=n||z>=n||connected[m]||Y[m]>=mark.level)continue;connected[m]=1;queue[write++]=m;}}
      nativeFlood.set(mark,connected);
    }
    function polygonWet(mark,x,z){
      if(mark.inunda===true)return inWater(mark,x,z)&&ground(x,z).y<mark.level; // el agua llena lo que quede más bajo que su nivel
      const mask=nativeFlood.get(mark);if(!mask)return inWater(mark,x,z);
      if(abs(x)>half||abs(z)>half||!(ground(x,z).y<mark.level))return false;
      const u=clamp((x+half)/step,0,n-1),v=clamp((z+half)/step,0,n-1),i=min(floor(u),n-2),j=min(floor(v),n-2),k=j*n+i;
      return !!((u-i)+(v-j)<=1?mask[k]||mask[k+1]||mask[k+n]:mask[k+n+1]||mask[k+1]||mask[k+n]);
    }
    // La altura sale del mismo triángulo que se dibuja: el pie nunca flota ni se hunde.
    function ground(x, z) {
      const limit = exteriorHeight ? n - 1 : n - 1.001, u = clamp((x + half) / step, 0, limit), v = clamp((z + half) / step, 0, limit);
      const i = exteriorHeight ? min(floor(u), n - 2) : floor(u), j = exteriorHeight ? min(floor(v), n - 2) : floor(v);
      const a = u - i, b = v - j, p = at(i, j), q = at(i + 1, j), r = at(i, j + 1), s = at(i + 1, j + 1); let y, dx, dz; if (a + b <= 1) { dx = q - p; dz = r - p; y = p + dx * a + dz * b; } else { dx = s - r; dz = s - q; y = s - dx * (1 - a) - dz * (1 - b); } const l = hypot(dx / step, 1, dz / step); return {y, n: [-dx / step / l, 1 / l, -dz / step / l]}; }
    // El nivel del agua donde la hay, y hacia dónde corre. Sin agua: −∞.
    const wetAt = rivers.length ? Uint8Array.from({length: n * n}, (_, k) => { const x = (k % n) * step - half, z = floor(k / n) * step - half; return rivers.some(m => line(m.points, x, z) < m.w / 2 + 2) ? 1 : 0; }) : null;
    const nearRiver = (x, z) => wetAt && wetAt[clamp(Math.round((z + half) / step), 0, n - 1) * n + clamp(Math.round((x + half) / step), 0, n - 1)];
    function scalarSample(m, x, z) {
      let distance = 1e9, flowDir = null;
      for (let i = 0; i + 1 < m.points.length; i++) {
        const a = m.points[i], b = m.points[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]);
        if (!Number.isFinite(l) || l === 0) continue;
        const d = line([a, b], x, z);
        if (d < distance) {
          distance = d;
          flowDir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        }
      }
      return {distance, flowDir, level: m.level};
    }
    function current(mark, sample) {
      if (!sample?.flowDir || sample.distance >= mark.w / 2) return [0, 0];
      const k = (mark.speed ?? .3) * (1 - ease(mark.w * .15, mark.w / 2, sample.distance));
      return [sample.flowDir[0] * k, sample.flowDir[1] * k];
    }
    function wetMarkAt(x, z) {
      for (const mark of polygonWaters) if (polygonWet(mark, x, z)) return {mark, sample: null, level: mark.level};
      if (!nearRiver(x, z)) return null;
      const y = ground(x, z).y;
      for (const mark of rivers) {
        const profile = riverSamples.get(mark);
        const sample = profile ? profile(x, z) : scalarSample(mark, x, z);
        if (sample.distance < mark.w / 2 + (profile ? 0 : 1) && y < sample.level)
          return {mark, sample, level: sample.level};
      }
      return null;
    }
    const water = riverSamples.size ? (x, z) => wetMarkAt(x, z)?.level ?? -Infinity : (x, z) => {
      for (const m of polygonWaters) if (polygonWet(m,x,z)) return m.level;
      if (nearRiver(x, z)) for (const m of rivers) if (line(m.points, x, z) < m.w / 2 + 1 && ground(x, z).y < m.level) return m.level;
      return -Infinity;
    };
    const flow = riverSamples.size ? (x, z) => {
      const winner = wetMarkAt(x, z);
      return winner ? current(winner.mark, winner.sample) : [0, 0];
    } : (x, z) => {
      for (const m of rivers) {
        const sample = scalarSample(m, x, z);
        if (sample.distance < m.w / 2) return current(m, sample);
      }
      return [0, 0];
    };
    function getWaterInfo(x, z) {
      const dry = {type:'none', depth:0, flowDir:[0,0]};
      if (!Number.isFinite(x) || !Number.isFinite(z) || abs(x) > half || abs(z) > half) return dry;
      const winner = riverSamples.size ? wetMarkAt(x, z) : null;
      const level = riverSamples.size ? winner?.level : water(x, z);
      if (!Number.isFinite(level)) return dry;
      const depth = max(0, level - ground(x, z).y);
      if (!Number.isFinite(depth) || depth === 0) return dry;
      const polygon = winner ? winner.mark.kind === 'agua_poligono' : polygonWaters.find(m => polygonWet(m, x, z));
      const mark = winner ? winner.mark : polygon || rivers.find(m => m.level === level && line(m.points, x, z) < m.w / 2 + 1);
      const kind = mark?.type;
      let type = polygon ? 'lake' : 'river';
      if (['costa','puerto','mar_profundo','mar','sea'].includes(kind)) type = 'sea';
      else if (['rio','río','river','canal'].includes(kind)) type = 'river';
      else if (['lago','laguna','estanque','lake','pond'].includes(kind)) type = 'lake';
      const [vx, vz] = type === 'river' ? (winner ? current(mark, winner.sample) : flow(x, z)) : [0,0], speed = hypot(vx, vz);
      return {type, depth, flowDir: Number.isFinite(speed) && speed > 0 ? [vx / speed, vz / speed] : [0,0]};
    }
    // El clamp interno sólo protege los índices. La física exterior requiere un sector local.
    const local = sample => (x, z) => {
      if (!Number.isFinite(x) || !Number.isFinite(z) || abs(x) > half || abs(z) > half)
        throw new RangeError('Consulta fuera del sector exterior');
      return sample(x, z);
    };
    const land = {size, step, n, half, Y, tone, ground, rivers, polygonWaters, water, flow, getWaterInfo, noise: (x, z, s) => noise(x, z, seed + s)};
    if (exteriorHeight) {
      land.ground = local(ground);
      land.water = local(water);
      land.flow = local(flow);
    }
    return land;
  }

  // createRouteArc congela tanto la lista como sus pares XZ.
  const validatedRoads = new WeakSet();
  function roadPoints(arc) {
    const points = arc?.points;
    if (!Array.isArray(points) || points.length < 2 || points.length > 100000 || !Object.isFrozen(points))
      throw new RangeError('Arco de camino inválido');
    if (!validatedRoads.has(points)) {
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        if (!Array.isArray(p) || !Object.isFrozen(p) || p.length !== 2 ||
            !Number.isFinite(p[0]) || !Number.isFinite(p[1]))
          throw new RangeError('Puntos de camino inválidos');
        if (i === 0) continue;
        const [x,z] = points[i-1];
        if (p[1] <= z || hypot(p[0] - x, p[1] - z) > Number.MAX_SAFE_INTEGER)
          throw new RangeError('Segmento de camino inválido');
      }
      validatedRoads.add(points);
    }
    return points;
  }

  function roadMarks(points, [cx, cz], half, radius) {
    const last = points.length - 2;
    // Incluye ambos segmentos de una unión y conserva la tangente en los halos.
    function segmentAt(z, upper) {
      let lo = 0, hi = points.length;
      while (lo < hi) {
        const mid = floor((lo + hi) / 2), value = points[mid][1];
        if (value < z || (upper && value === z)) lo = mid + 1;
        else hi = mid;
      }
      return clamp(lo - 1, 0, last);
    }
    const reach = half + radius;
    const first = segmentAt(cz - reach, false), end = segmentAt(cz + reach, true);
    if (end - first + 1 > 256) throw new RangeError('Demasiados segmentos de camino por sector');
    const marks = [];
    function paint(polygon) {
      const local = polygon.map(([x,z]) => [x - cx, z - cz]);
      marks.push({kind:'superficie_poligono', material:'tierra', rings:[local]});
    }
    for (let i = first; i <= end; i++) {
      let [x,z] = points[i], [u,v] = points[i+1];
      const length = hypot(u - x, v - z), tx = (u - x) / length, tz = (v - z) / length;
      const nx = radius * tz, nz = -radius * tx;
      // Prolongación sólo visual hasta rebasar el sector físico extremo.
      if (i === 0 && cz - reach <= z) {
        const extra = hypot(cx - x, cz - z) + 2 * reach;
        x -= tx * extra;
        z -= tz * extra;
      }
      if (i === last && cz + reach >= v) {
        const extra = hypot(cx - u, cz - v) + 2 * reach;
        u += tx * extra;
        v += tz * extra;
      }
      if (max(x,u) < cx - reach || min(x,u) > cx + reach) continue;
      paint([[x+nx,z+nz],[x-nx,z-nz],[u-nx,v-nz],[u+nx,v+nz]]);
      // Disco inscrito independiente: los anillos de una marca se combinan por paridad.
      if (i < last && abs(u - cx) <= reach && abs(v - cz) <= reach) {
        paint(Array.from({length:24}, (_, k) => {
          const angle = k * PI / 12;
          return [u + radius * cos(angle), v + radius * sin(angle)];
        }));
      }
    }
    return marks;
  }

  function sampleSectorWindow(window, {biome, step = 1, roadWidth, roadArc} = {}) {
    if (roadWidth !== undefined && roadWidth !== 4) throw new RangeError('Ancho de camino métrico inválido');
    const input = window?.tiles;
    if (!Array.isArray(input) || input.length < 1 || input.length > 9)
      throw new RangeError('La ventana requiere de 1 a 9 sectores');
    const {size, seed} = input[0] ?? {};
    if (!Number.isInteger(size) || size < 1 || size > 128 || !Number.isFinite(seed))
      throw new RangeError('Tamaño o semilla de sector inválidos');

    const half = size / 2, ids = new Set(), cells = new Set();
    const aligned = index => Number.isSafeInteger(index) && Math.abs(index * size) <= Number.MAX_SAFE_INTEGER / 2 - size;
    const pair = p => Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);
    for (const tile of input) {
      const {tileId, ix, iz, origin, center} = tile ?? {};
      if (typeof tileId !== 'string' || !tileId || ids.has(tileId) || !aligned(ix) || !aligned(iz) ||
          cells.has(`${ix},${iz}`) || tile.size !== size || tile.seed !== seed ||
          !pair(origin) || !pair(center) || origin[0] !== ix * size - half || origin[1] !== iz * size ||
          center[0] !== ix * size || center[1] !== iz * size + half)
        throw new RangeError('Sector duplicado o desalineado en la ventana');
      ids.add(tileId);
      cells.add(`${ix},${iz}`);
    }

    const points = roadArc === undefined ? null : roadPoints(roadArc);
    const tiles = input.map(tile => {
      const [cx, cz] = tile.center;
      // Una cinta de tierra mundial, sin rebajar, aplanar ni cambiar el relieve.
      // Sobrepasa el borde longitudinal de la baldosa para pintar la costura.
      const marks = points && roadWidth !== undefined ? roadMarks(points, tile.center, half, roadWidth / 2) : [];
      if (!points && roadWidth !== undefined && cx + half >= -roadWidth / 2 && cx - half <= roadWidth / 2) {
        const left = -roadWidth / 2 - cx, right = roadWidth / 2 - cx, z = half + step;
        marks.push({kind:'superficie_poligono', material:'tierra', rings:[[[left,-z],[right,-z],[right,z],[left,z]]]});
      }
      const land = terrain({size, seed, step, marks, exteriorRelief: {origin: tile.center, biome}});
      const toLocal = (x, z) => [x - cx, z - cz];
      return {...tile, origin: [...tile.origin], center: [cx, cz], land, toLocal};
    });
    // En bordes gana el sector que empieza allí. Si falta, sólo cuentan
    // vecinos cuyo rectángulo cerrado contiene el punto exacto.
    const owners = tiles.slice().sort((a, b) => b.iz - a.iz || b.ix - a.ix);
    function tileAt(x, z) {
      if (!Number.isFinite(x) || !Number.isFinite(z)) throw new RangeError('Coordenadas no finitas');
      for (const tile of owners) {
        const [ox, oz] = tile.origin;
        if (x >= ox && x <= ox + size && z >= oz && z <= oz + size) return tile;
      }
      throw new RangeError('Consulta fuera de los sectores cargados');
    }
    const delegate = method => (x, z) => {
      const tile = tileAt(x, z);
      return tile.land[method](...tile.toLocal(x, z));
    };
    const result = {tiles, tileAt, ground: delegate('ground'), water: delegate('water'), flow: delegate('flow')};
    if (typeof tiles[0].land.getWaterInfo === 'function') result.getWaterInfo = delegate('getWaterInfo');
    return result;
  }

  function createMetricRoutePhysics(window, {biome, step = 1, roadWidth, roadArc} = {}) {
    if (roadArc !== undefined) {
      const data = (object,key) => Object.getOwnPropertyDescriptor(object,key);
      const plainFrozen = a => Array.isArray(a) && Object.getPrototypeOf(a)===Array.prototype && Object.isFrozen(a);
      const descriptor = roadArc && typeof roadArc==='object' ? data(roadArc,'points') : null;
      const points = descriptor?.value;
      if (roadWidth!==4 || !roadArc || !Object.isFrozen(roadArc) || !descriptor || !Object.hasOwn(descriptor,'value') || !plainFrozen(points) || points.length<2 || points.length>100000) throw new RangeError('Arco físico inmutable inválido');
      for(let i=0;i<points.length;i++) {
        const entry=data(points,i), p=entry?.value;
        if(!entry || !Object.hasOwn(entry,'value') || !plainFrozen(p) || p.length!==2 || ![0,1].every(k=>Object.hasOwn(data(p,k)??{},'value'))) throw new RangeError('Punto de arco inmutable inválido');
      }
      roadPoints(roadArc);
    }
    const edgeId = window?.edgeId;
    if (typeof edgeId !== 'string' || !edgeId.trim()) throw new RangeError('Tramo inválido');

    function build(candidate, previous) {
      if (candidate?.edgeId !== edgeId) throw new RangeError('Ventana de otro tramo');
      const {tiles} = candidate;
      if (!Array.isArray(tiles) || !tiles.length || tiles.length > 9) throw new RangeError('Ventana inválida');
      const {seed, size} = previous?.tiles[0] ?? tiles[0] ?? {};
      const expected = Object.entries({edgeId, seed, size, biome, step, roadWidth, roadArc});
      for (const part of [candidate, ...tiles]) {
        if (!part) throw new RangeError('Sector inválido');
        for (const [key, value] of expected) {
          if (Object.hasOwn(part, key) && part[key] !== value)
            throw new RangeError('Ventana incompatible: ' + key);
        }
      }
      const sampler = sampleSectorWindow(candidate, {biome, step, roadWidth, roadArc});
      if (candidate.world !== undefined) {
        if (!Array.isArray(candidate.world) || candidate.world.length !== 2)
          throw new RangeError('Posición de ventana inválida');
        sampler.tileAt(...candidate.world);
      }
      return sampler;
    }

    let active = build(window);
    const delegate = method => (x, z) => active[method](x, z);
    const space = F.space({ground: delegate('ground')});
    space.water = delegate('water');
    space.flow = delegate('flow');
    space.getWaterInfo = delegate('getWaterInfo');

    function replaceWindow(next, actorAt) {
      if (!Array.isArray(actorAt) || actorAt.length !== 3 || ![...actorAt].every(Number.isFinite))
        throw new RangeError('Posición del actor inválida');
      const [x, , z] = actorAt;
      const candidate = build(next, active);
      if (!candidate.tiles.some(tile => active.tiles.some(old =>
            old.tileId === tile.tileId && old.ix === tile.ix && old.iz === tile.iz)))
        throw new RangeError('Ventanas de terreno incompatibles o sin solapamiento');

      // El radio de Paso.walker debe tener suelo en ambas ventanas, incluso en costuras.
      for (const dx of [-.25, 0, .25]) for (const dz of [-.25, 0, .25]) {
        const before = active.ground(x + dx, z + dz);
        const after = candidate.ground(x + dx, z + dz);
        if (!Number.isFinite(after.y) || before.y !== after.y)
          throw new RangeError('Terreno discontinuo bajo el actor');
      }
      active = candidate;
      return active;
    }
    return {space, get sampler() { return active; }, replaceWindow};
  }

  // Sólo pendiente. Incluye ambas caras de cada celda, incluso en tangencias.
  function certifySlopeDisk(input) {
    const {land, x, z, r, minNormalY = .96} = input ?? {};
    const {size, half, step, n, Y} = land ?? {};
    if (![x, z, r, minNormalY, size, half, step].every(Number.isFinite) ||
        r <= 0 || minNormalY <= 0 || minNormalY > 1 ||
        half <= 0 || size / 2 !== half || step <= 0 ||
        !Number.isSafeInteger(n) || n < 2 || n > 4096 || n !== Math.ceil(size / step) + 1 ||
        !Number.isFinite((n - 1) * step) || !(Y instanceof Float32Array) || Y.length !== n * n ||
        r > half - max(abs(x), abs(z)) || max(abs(x), abs(z)) > half - r) return false;

    // Ampliar una celda a cada lado incluye las dos vecinas de una arista.
    const first = center => max(0, floor((center - r + half) / step) - 1);
    const last = center => min(n - 2, floor((center + r + half) / step) + 1);
    const i0 = first(x), i1 = last(x), j0 = first(z), j1 = last(z);
    if (i0 > i1 || j0 > j1 || (i1 - i0 + 1) * (j1 - j0 + 1) > 65536 ||
        !Y.every(Number.isFinite)) return false;

    const margin = 8 * Number.EPSILON * size;
    const acceptable = (dx, dz) => {
      const length = hypot(dx / step, 1, dz / step);
      return Number.isFinite(length) && 1 / length >= minNormalY;
    };
    for (let j = j0; j <= j1; j++) {
      const dz = max(0, j * step - half - z, z - ((j + 1) * step - half));
      for (let i = i0; i <= i1; i++) {
        const dx = max(0, i * step - half - x, x - ((i + 1) * step - half));
        if (hypot(dx, dz) > r + margin) continue;

        // Misma diagonal y gradientes que ground para a + b <= 1 y a + b > 1.
        const k = j * n + i;
        const p = Y[k], q = Y[k + 1], bottom = Y[k + n], s = Y[k + n + 1];
        if (!acceptable(q - p, bottom - p) || !acceptable(s - bottom, s - q)) return false;
      }
    }
    return true;
  }

  // Sólo certifica límites y agua potencial. La pendiente se comprueba aparte.
  function certifyDryDisk(input) {
    const {land, pools, x, z, r} = input ?? {};
    const {size, half, step, n, Y, rivers, polygonWaters} = land ?? {};
    const positive = value => Number.isFinite(value) && value > 0;
    if (!Number.isFinite(x) || !Number.isFinite(z) || !positive(r) ||
        !positive(size) || !positive(half) || size / 2 !== half || !positive(step) ||
        !Number.isSafeInteger(n) || n < 2 || n !== Math.ceil(size / step) + 1 ||
        !(Y instanceof Float32Array) || Y.length !== n * n || !Y.every(Number.isFinite) ||
        max(abs(x), abs(z)) + r > half ||
        !Array.isArray(rivers) || !Array.isArray(polygonWaters) || !Array.isArray(pools)) return false;

    const point = p => Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);
    function validPath(points, count) {
      if (!Array.isArray(points) || points.length < count) return false;
      let hasLength = false;
      for (const p of points) {
        if (!point(p)) return false;
        if (p[0] !== points[0][0] || p[1] !== points[0][1]) hasLength = true;
      }
      return hasLength;
    }
    // Ante redondeo en una tangencia, exigir separación comprobable.
    const clear = (distance, limit) => Number.isFinite(distance) &&
      distance - limit > 8 * Number.EPSILON * max(1, abs(x), abs(z), limit);
    for (const mark of polygonWaters) {
      if(mark?.noCarve===true)return false; // no spawn authority from a geometry-only connected flood
      const polygon = mark?.polygon;
      if (!validPath(polygon, 3) || ('kind' in mark && mark.kind !== 'agua_poligono')) return false;
      const shore = [...polygon, polygon[0]];
      if (!clear(line(shore, x, z), r)) return false;
      // Derivar la envolvente de los vértices, sin depender de cachés de la marca.
      let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity;
      let area = 0;
      for (let i = 0; i < polygon.length; i++) {
        const [a, b] = polygon[i], [c, d] = shore[i + 1];
        left = min(left, a);
        right = max(right, a);
        bottom = min(bottom, b);
        top = max(top, b);
        area += a * d - b * c;
      }
      if (!Number.isFinite(area) || area === 0 || inWater({polygon, bounds: [left, bottom, right, top]}, x, z)) return false;
    }
    for (const river of rivers) {
      if (!validPath(river?.points, 2) || ('kind' in river && river.kind !== 'rio')) return false;
      let width = 0;
      if ('w' in river) {
        if (!positive(river.w)) return false;
        width = river.w;
      }
      if ('widths' in river) {
        if (!Array.isArray(river.widths) || river.widths.length !== river.points.length) return false;
        for (const w of river.widths) {
          if (!positive(w)) return false;
          width = max(width, w);
        }
      }
      if ('profile' in river || 'levels' in river) {
        try {
          prepareRiver(river);
        } catch {
          return false;
        }
      }
      // El margen de un metro de los ríos clásicos también cubre los perfiles.
      if (!width || !clear(line(river.points, x, z), r + width / 2 + 1)) return false;
    }
    for (const pool of pools) {
      if (!Number.isFinite(pool?.x) || !Number.isFinite(pool.z) || !positive(pool.r) ||
          ('kind' in pool && !['pozo', 'fuente', 'taza', 'manantial'].includes(pool.kind)) ||
          !clear(hypot(x - pool.x, z - pool.z), r + pool.r)) return false;
    }
    return true;
  }

  // origin es el centro mundial del primer sector. La muestra [0,0] está en minCorner.
  // Las filas avanzan en +z y las columnas en +x. Sólo el perímetro regional drena al exterior.
  function sampleHydrologyRegion({origin, biome, seed, sectorSize = 128, step = 1, sectorCount = 3} = {}) {
    if (sectorSize !== 128 || step !== 1 || sectorCount !== 3)
      throw new RangeError('La región requiere 3 × 3 sectores de 128 m con paso de 1 m');
    const size = sectorSize * sectorCount, cells = sectorSize / step, width = size / step + 1;
    if (width * width > 262144) throw new RangeError('Región hidrológica demasiado grande');
    if (!Array.isArray(origin) || origin.length !== 2 || !Number.isFinite(seed))
      throw new RangeError('Se requieren un origen [x, z] y una semilla finitos');
    const [ox, oz] = origin;
    if (![ox, oz].every(v => Number.isFinite(v) && abs(v) <= Number.MAX_SAFE_INTEGER - size))
      throw new RangeError('Origen fuera del intervalo de muestreo');

    const heights = new Float32Array(width * width);
    for (let row = 0; row < sectorCount; row++) for (let col = 0; col < sectorCount; col++) {
      const center = [ox + col * sectorSize, oz + row * sectorSize];
      const {Y, n} = terrain({size: sectorSize, step, seed, marks: [], exteriorRelief: {origin: center, biome}});
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const y = Y[j * n + i], index = (row * cells + j) * width + col * cells + i;
        if (!Number.isFinite(y)) throw new RangeError('Altura exterior no finita');
        if ((row > 0 && j === 0) || (col > 0 && i === 0)) {
          if (heights[index] !== y) throw new RangeError('Alturas distintas en el borde compartido');
        } else heights[index] = y;
      }
    }
    const minCorner = [ox - sectorSize / 2, oz - sectorSize / 2];
    return {width, height: width, step, heights, origin: [ox, oz], minCorner, size, sectorSize, sectorCount};
  }

  // Un muro entre dos puntos con sus huecos: puertas y ventanas de verdad, por las que se pasa y se mira.
  function wall(a, b, y, h, t, holes = [], more = {}, trim) {
    const L = hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], yaw = Math.atan2(d[0], d[1]) - PI / 2, out = [], piece = (u0, u1, y0, y1, k = more, w = t) => { if (u1 - u0 < .02 || y1 - y0 < .02) return; const m = (u0 + u1) / 2; out.push(F.box(a[0] + d[0] * m, y0, a[1] + d[1] * m, u1 - u0, y1 - y0, w, yaw, k)); };
    let u = 0; for (const o of [...holes].sort((p, q) => p.at - q.at)) { const u0 = o.at - o.w / 2, u1 = o.at + o.w / 2, y0 = y + (o.y || 0), y1 = min(y + h, y0 + o.h); piece(u, u0, y, y + h); piece(u0, u1, y, y0); piece(u0, u1, y1, y + h); if (trim) { const e = .012; piece(u0 - .09, u0 + e, y0 + e, y1 + .1, trim, t + .08); piece(u1 - e, u1 + .09, y0 + e, y1 + .1, trim, t + .08); piece(u0 - .1, u1 + .1, y1 - e, y1 + .12, trim, t + .1); if (o.y) piece(u0 - .14, u1 + .14, y0 - .07, y0 + e, trim, t + .2); } u = u1; } piece(u, L, y, y + h); return out;
  }
  /* Casa de entramado. Se describe con medidas y opciones; devuelve sus partes por separado para poder abrirla como casa de muñecas. */
  const KEEPS = /^(baul|soporte|table|banco_taller)$/; // donde se puede dejar el equipo
  const trustedRawThresholdBuilders=new WeakSet();
  function house({thresholdSupports, adaptiveThreshold, privateWindows = false, x, z, y = 0, yaw = 0, w = 7, d = 6, floors = 1, high = 2.7, pitch = .78, doors = [{side: 0, at: .5}], windows = [], ivy = [], ladder = null, chimney = true, seed = 1, tone = '#d9c7a0', roof = '#8a5a3c', open = false, table = true, inside = 'plano', furnish = null, vuelo = 0, buhardas = [], cumbre = 'x', roseton = false, contrafuertes = [], postigos = true, hogar = null, tabiques = [], rooms = [], traje = null, hondo = 0, baja = null, pegada = [], adorno = null, humo = null, alza = null, torrecilla = false, espadana = false, caracol = null, mueve = null, escalera = true, id = null} = {}, thresholdTerrain, adaptiveBuilder) {
    if(adaptiveThreshold!==undefined&&(!trustedRawThresholdBuilders.has(adaptiveBuilder)||thresholdSupports!==undefined||floors!==1||adaptiveThreshold?.index!==0||doors[0]?.side!==0||doors[0]?.leaf===false))throw new RangeError("raw threshold native authorization");
    const leaves = [], inward = (A, B) => { const w = hypot(B[0] - A[0], B[1] - A[1]), n = [(B[1] - A[1]) / w, -(B[0] - A[0]) / w]; return (x - A[0]) * n[0] + (z - A[1]) * n[1] >= 0 ? 1 : -1; }; // opens: 'dentro', 'fuera' o los dos lados
    // Sin traje, la casa se levanta como siempre (fh-mundo-casas: viste() se lo pone).
    const T = traje, plano = T?.techo === 'azotea', party = s => pegada.includes(s);
    if (floors < 2) vuelo = 0; const dummies = [], shutters = [], P = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; }, t = .24, W = w / 2, D = d / 2, DV = D + vuelo, SH = T?.pinta || ['#4f6b52', '#7a4a3c', '#4d6480', '#8a6a3c'][seed % 4], raw = {mat: 'yeso', ink: false}, dark = {mat: 'yeso', tint: '#2f3a44', ghost: true}, corner = [[-W, -D], [W, -D], [W, D], [-W, D]], part = {shell: [], roof: [], floor: [], inside: []}, seats = [], stores = [], slots = [], keep = {}, spots = {}, stone = {mat: 'piedra', tint: '#a49c90'}, plaster = {mat: T ? 'encalado' : 'yeso', tint: T?.cal || tone}, beam = {mat: 'madera', tint: T?.viga || '#6d4a30', ghost: true}, sill = {mat: 'madera', tint: T?.viga || '#6d4a30'}, upper = [[-W, -D], [W, -D], [W, DV], [-W, DV]], top = y + floors * high;
    const selected = new Set();
    let sample;
    if (thresholdSupports !== undefined) {
      if (!thresholdTerrain || !Array.isArray(thresholdSupports) || !thresholdSupports.length ||
          !Array.isArray(doors) || ![x, y, z, yaw, w, d, floors].every(Number.isFinite) || w <= 0 || d <= 0 || floors < 1)
        throw new RangeError('thresholdSupports requiere una casa regional y una lista de puertas');
      for (let i = 0; i < thresholdSupports.length; i++) {
        const index = thresholdSupports[i];
        if (!Object.hasOwn(thresholdSupports, i) || !Number.isInteger(index) || index < 0 || index >= doors.length ||
            !Object.hasOwn(doors, index) || selected.has(index))
          throw new RangeError('Índice de thresholdSupports inválido o repetido');
        const o = doors[index], width = o?.w ?? 1.15, height = o?.h ?? 2.15;
        if (!o || !Number.isInteger(o.side) || o.side < 0 || o.side > 3 || o.leaf === false || o.inner ||
            !Number.isFinite(o.at) || !Number.isFinite(width) || width <= .05 || !Number.isFinite(height) || height <= .07 ||
            min(o.at, 1 - o.at) * (o.side % 2 ? d : w) < width / 2)
          throw new RangeError('thresholdSupports requiere una puerta exterior con hoja');
        selected.add(index);
      }
      sample = thresholdTerrain(x, y, z, yaw, w, d);
    }
    function threshold(leaf) {
      const [dx, dz] = leaf.dir, nx = dz, nz = -dx;
      const cx = leaf.hinge[0] + dx * leaf.w / 2, cz = leaf.hinge[1] + dz * leaf.w / 2;
      const at = (u, v) => sample(cx + nx * v + dx * u, cz + nz * v + dz * u);
      const topY = y + .09;
      let minGroundY = Infinity;
      for (const u of [-leaf.w / 2, 0, leaf.w / 2]) for (const v of [.325 - .4, .325, .325 + .4]) {
        const groundY = at(u, v);
        if (groundY >= topY) throw new RangeError('Umbral sin contacto con el terreno');
        minGroundY = min(minGroundY, groundY);
      }
      const baseY = minGroundY - .03, height = topY - baseY;
      if (!(height > 0 && height <= .4)) throw new RangeError('Altura de umbral inválida');
      return F.box(cx + nx * .325, baseY, cz + nz * .325, leaf.w, height, .8, Math.atan2(nx, nz), {...stone, tint: '#b3aa9c'});
    }
    const pie = max(.6, hondo); part.floor.push(F.box(x, y - pie, z, w + .16, pie + .06, d + .16, yaw, T ? {mat: 'mampuesto', tint: T.piedra} : {...stone, tint: '#8f877c'}), F.box(x, y + .04, z, w - .3, .05, d - .3, yaw, {mat: 'tabla', tint: T?.suelo || '#a9784c'}));
    for (let s = 0; s < 4; s++) {
      const face = q => { const a = q[s], b = q[(s + 1) % 4], long = hypot(b[0] - a[0], b[1] - a[1]), dir = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]; return {a, b, long, Pa: P(...a), Pb: P(...b), dir, out: [dir[1], -dir[0]]}; }, base = face(corner), {a, b, long, dir, out} = base;
      for (let f = 0; f < floors; f++) {
        const {a, b, long, Pa, Pb, dir, out} = f ? face(upper) : base;
        const y0 = y + .06 + f * high, H = high - .06 * (f ? 0 : 1) - (f ? 0 : 0), holes = [...(f ? [] : doors.filter(o => o.side === s).map(o => ({at: o.at * long, w: o.w || 1.15, y: 0, h: o.h || 2.15}))), ...windows.filter(o => o.side === s && (o.floor || 0) === f).map(o => ({at: o.at * long, w: o.w || .95, y: o.y ?? .95, h: o.h || 1.05}))];
        const kind = T && T.muro[min(f, T.muro.length - 1)], body = kind && K.pared(kind, T), marco = body ? body.marco : sill, skin = body ? {mat: body.mat, tint: body.tint} : plaster; if (T) for (const o of holes) { o.bottom = y0 + o.y; o.top = o.bottom + o.h; }
        const low = f ? 0 : .62; if (low) part.shell.push(...wall(Pa, Pb, y0, low, t + .08, holes.map(o => ({...o, h: o.y < low ? o.h : 0, y: o.y < low ? o.y : low})).filter(o => o.h > 0), T ? {mat: kind === 'adobe' ? 'encalado' : 'mampuesto', tint: kind === 'adobe' ? T.cal : T.piedra, ink: false} : {...stone, ink: false})); part.shell.push(...wall(Pa, Pb, y0 + low, y + (f + 1) * high - y0 - low, t, holes.map(o => ({...o, y: max(0, o.y - low), h: o.h - max(0, low - o.y)})), {...skin, ink: false, grip: f ? 'liso' : undefined}, marco));
        const supports = new Map(), adaptive = new Map();
        if (!f) {
          let doorIndex = 0;
          for (const [index, o] of doors.entries()) {
            if (o.side !== s) continue;
            const hole = holes[doorIndex++];
            if (o.leaf === false) continue;
            const u = o.at * long, w = (o.w || 1.15) - .05;
            const A = P(a[0] + dir[0] * (u - w / 2), a[1] + dir[1] * (u - w / 2));
            const B = P(a[0] + dir[0] * (u + w / 2), a[1] + dir[1] * (u + w / 2));
            const leaf = {hinge: A, dir: [(B[0] - A[0]) / w, (B[1] - A[1]) / w], ...(T && {tint: T.pinta}), y: y + .1, w, h: (o.h || 2.15) - .07, only: o.opens === 'dentro' ? inward(A, B) : o.opens === 'fuera' ? -inward(A, B) : 0, lock: o.lock || 0};
            leaves.push(leaf);
            if (selected.has(index)) supports.set(hole, leaf);
            if(adaptiveThreshold?.index===index)adaptive.set(hole,leaf);
          }
        }
        // Entramado: postes, travesaños y riostras por fuera; son adorno, no estorban.
        // Cada pieza sobresale distinto (riostra < poste < travesaño): así ninguna queda en el mismo plano que otra.
        const shut = o => postigos && o.y > low && o.w < 1.25 && o.w > .7 && o.at - o.w > .3 && o.at + o.w < long - .3, near = (u, m = .22) => holes.some(o => abs(u - o.at) < o.w / 2 + (shut(o) ? .52 : m)), at = (u, h, k = 0) => { const q = P(a[0] + dir[0] * u + out[0] * (t / 2 + k), a[1] + dir[1] * u + out[1] * (t / 2 + k)); return [q[0], h, q[1]]; }, wy = Math.atan2(Pb[0] - Pa[0], Pb[1] - Pa[1]) - PI / 2, slabAt = (u, y0, ww, h, thick, k, more) => { const q = at(u, y0, k); return F.box(q[0], y0, q[2], ww, h, thick, wy, more); }, yb = y0 + low, yt = y + (f + 1) * high, n = max(2, Math.round(long / 1.7)), step = long / n, bar = (u, v, h, tall, thick) => slabAt((u + v) / 2, h, v - u, tall, thick, 0, beam);
        const face_ = T && !party(s) ? {...K.lado({P, a, dir, out, long, t}), t} : null;
        if (face_) part.shell.push(...K.fachada(face_, {kind, T, holes, yb, yt, f, s, n, near, seed, low, privada: privateWindows}));
        if (!T) {
        for (let i = 0; i <= n; i++) { const u = clamp(long * i / n, .085, long - .085); if (!near(u)) part.shell.push(slabAt(u, yb, i % n ? .15 : .2, yt - yb - .02, .10, 0, beam)); }
        part.shell.push(bar(-.02, long + .02, yt - .2, .185, .14)); if (low) { let from = -.02; for (const o of [...holes.filter(o => o.y < low).sort((p, q) => p.at - q.at), {at: long + .02, w: 0}]) { const to = o.at - o.w / 2 - (o.w ? .09 : 0); if (to - from > .05) part.shell.push(bar(from, to, yb - .02, .14, .17)); from = o.at + o.w / 2 + .09; } } else part.shell.push(bar(-.02, long + .02, y + f * high - .10, .2, .17));
        // Riostras en las esquinas y un aspa donde el paño queda libre: cambia de una casa a otra.
        for (let i = 0; i < n; i++) { const u0 = i * step + .12, u1 = (i + 1) * step - .12, clear = [0, .25, .5, .75, 1].every(k => !near(u0 + (u1 - u0) * k, .16)); if (!clear || long < 3) continue; const lo = yb + .14, hi = yt - .2, brace = (p, q) => part.shell.push(F.beam(at(p[0], p[1]), at(q[0], q[1]), .055, .11, beam)); if (i === 0) brace([u0, lo], [u1, hi]); else if (i === n - 1) brace([u1, lo], [u0, hi]); else if ((i * 3 + seed + s) % 4 === 0) { const m = (lo + hi) / 2; brace([u0, lo], [u1, m]); brace([u1, m], [u0, hi]); } }
        }
        // Dos hojas de madera, travesaños y dos paños de lino plegado.
        for (const o of holes.filter(v => v.y > 0 && (privateWindows || shut(v)))) {
          const open = [], closed = [], baseY = y0 + o.y;
          const panel = (u, w, k, tint, ghost = true) => slabAt(u, baseY, w, o.h, .04, k, {mat: 'tabla', tint, ghost});
          closed.push(panel(o.at, o.w, -.07, SH, false));
          for (const side of [-1, 1]) {
            const u = o.at + side * o.w * .25;
            if (shut(o)) open.push(panel(o.at + side * (o.w / 2 + .28), .38, .05, SH));
            closed.push(panel(u, o.w * .49, -.025, SH)); if (face_) closed.push(K.calado(face_, u, baseY + o.h * .52, .0));
            for (const z of [.17, .8]) closed.push(slabAt(u, baseY + o.h*z, o.w*.47, .066, .04, .015, beam));
            for (let j = 0; j < 3; j++) {
              const cloth = {mat:'tela', tint:T ? j === 1 ? '#a4594a' : '#d0785a' : j === 1 ? '#874638' : '#af6042', ghost:true}, pano = T ? K.cortina : v => v;
              closed.push(pano(slabAt(o.at + side*(j+.5)*o.w/6, baseY-.05, o.w/6+.01, o.h+.1, .05, -.29-(j%2)*.035, cloth)));
              open.push(pano(slabAt(o.at + side*(o.w/2+.045*j), baseY-.05, .055, o.h+.1, .05, -.29-(j%2)*.035, cloth)));
            }
          }
          if (T?.vidrio && face_ && shut(o)) open.push(...K.vidriera(face_, o, baseY, T));
          shutters.push({open,closed,hole:o});
        }
        if (T?.vidrio && face_) for (const o of holes) if (o.y > low && !shut(o) && o.w <= 1.35 && o.at - o.w * .7 > .05 && o.at + o.w * .7 < long - .05) part.shell.push(...K.vidriera(face_, o, y0 + o.y, T));
        // Postigos abiertos y, arriba, macetas con flor.
        for (const o of holes) if (shut(o)) { if (!privateWindows) part.shell.push(...shutters.find(w => w.hole === o).open); if (T ? T.flores && face_ && (s === 2 || f) : f && s === 2) { if (T) part.shell.push(...K.jardinera(face_, o, y0 + o.y, T, seed)); else { part.shell.push(slabAt(o.at, y0 + o.y - .24, o.w, .17, .2, .15, {mat: 'tabla', tint: '#8f6238', ghost: true})); for (let i = 0; i < 4; i++) part.shell.push(slabAt(o.at + (i - 1.5) * o.w * .23, y0 + o.y - .07, .16, .12, .15, .15, {mat: 'hoja', tint: ['#c8503c', '#e0b34a', '#6d9645', '#c8503c'][(i + seed) % 4], ghost: true})); } } }
        if (face_ && !f && baja) for (const o of holes) if (o.y === 0) { const q = face_.at(o.at, 0, .5), drop = y - baja(q[0], q[2]); if (drop > .3) part.shell.push(...K.gradas(face_, o, y, drop, T)); }
        // Escalón de la puerta.
        if (!f) for (const o of holes) if (o.y === 0) part.shell.push(...(adaptive.has(o)?adaptiveBuilder({request:adaptiveThreshold,leaf:adaptive.get(o),base:part.floor[0],shell:part.shell,y}):[supports.has(o) ? threshold(supports.get(o)) : slabAt(o.at, y - .14, o.w + .3, .15, .5, .3, {...stone, ...(T && {mat: 'mampuesto'}), tint: T ? '#c6bcab' : '#b3aa9c', ghost: true})]));
        // El piso de arriba vuela sobre la calle: ménsulas que lo sostienen.
        if (f === 1 && s === 2 && vuelo) for (let i = 0; i <= n; i++) { const u = clamp(long * i / n, .16, long - .16), q = (k, h) => at(u, h, k - vuelo); part.shell.push(F.beam(q(.03, yb - .72), q(vuelo - .1, yb - .16), .1, .12, beam)); }
      }
      for (const v of ivy.filter(o => o.side === s)) { const u = v.at * long, m = P(a[0] + dir[0] * u + out[0] * (t / 2 + .09), a[1] + dir[1] * u + out[1] * (t / 2 + .09)); part.shell.push(F.box(m[0], y, m[1], v.w || 1.6, v.h || top - y + .1, .16, yaw + [0, -PI / 2, PI, PI / 2][s], {mat: 'hiedra', tint: '#5c7f3f', grip: 'hiedra'})); }
      // La escalera de mano va por fuera del alero y sus largueros siguen sobre el techo, para bajarse de ella con calma.
      if (ladder && ladder.side === s) { const u = ladder.at * long, roofY = s % 2 ? top + (D + vuelo / 2 - abs(u - D - vuelo / 2)) * pitch + .17 : top - .45 * pitch + .17, k = .45 + .07, m = P(a[0] + dir[0] * u + out[0] * k, a[1] + dir[1] * u + out[1] * k), o = F.turned(out[0], out[1], yaw), wy = Math.atan2(-o[0], -o[1]); part.shell.push(...things.ladder({x: m[0], z: m[1], y, h: (open ? top : roofY) - y, yaw: wy})); for (const h of [.9, .5 * (top - y) + .5, top - y - .5]) for (const q of [-.24, .24]) { const A = P(a[0] + dir[0] * (u + q) + out[0] * t / 2, a[1] + dir[1] * (u + q) + out[1] * t / 2), B = P(a[0] + dir[0] * (u + q) + out[0] * k, a[1] + dir[1] * (u + q) + out[1] * k); part.shell.push(F.beam([A[0], y + h, A[1]], [B[0], y + h, B[1]], .05, .05, {mat: 'madera', tint: '#6d4a30', ghost: true})); } }
    }
    // Entrepisos con hueco y una escalera pegada al muro del fondo.
    for (let f = 1; f < floors; f++) {
      const yy = y + f * high - .1, n = 14, run = .225, rise = (high + .03) / n;
      const x0 = W - 1.15, x1 = x0 - n * run, z1 = -D + 1.18, base = y + (f - 1) * high + .06;
      const tab = {mat: 'tabla', tint: T?.suelo || '#a9784c'};
      const slab = (a, b, c, e) => {
        const q = P((a + b) / 2, (c + e) / 2);
        part.floor.push(F.box(q[0], yy, q[1], b - a, .13, e - c, yaw, {...tab, level: f}));
      };
      if (!escalera) { slab(-W + .1, W - .1, -D + .1, D + vuelo - .1); continue; }
      slab(-W + .1, W - .1, z1, D + vuelo - .1);
      slab(-W + .1, x1, -D + .1, z1);
      // Con otro piso arriba hay que poder pararse donde arranca la siguiente escalera.
      if (f < floors - 1) slab(x0 + .03, W - .1, -D + .1, z1);
      for (let i = 0; i < n; i++) {
        const q = P(x0 - (i + .5) * run, (z1 - D + .12) / 2 - .02);
        const bajo = f > 1 ? max(0, rise * (i + 1) - .36) : 0; part.inside.push(F.box(q[0], base + bajo, q[1], run + .005, rise * (i + 1) - bajo, z1 + D - .16,
          yaw, {...tab, tint: '#b9814f', ink: false, stairTread: true}));
      }
      part.inside.push(...C.put(M.stairs({x0, run, rise, n, zb: -D + .12, zf: z1 - .04, base, ...(f > 1 && {aire: true})}), {x, z, yaw}));
    }
    /* Techo a dos aguas: dos losas por las que se puede caminar, y los triángulos de los lados. cumbre: hacia dónde corre el caballete.
       A lo largo (L) va el caballete; a lo ancho (A), las aguas, centradas en c por si el piso de arriba vuela. */
    const over = .45, turn = cumbre === 'z', L = turn ? DV : W, A = turn ? W : D + vuelo / 2, c = turn ? 0 : vuelo / 2, R = (l, q) => turn ? P(q + c, l) : P(l, q + c), ridge = plano ? .7 : A * pitch, V = (l, q, h) => { const p = R(l, q); return [p[0], h, p[1]]; }, sheet = (pts, up) => F.solid([pts, pts.map(p => [p[0], p[1] + up, p[2]]), ...pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return [p, q, [q[0], q[1] + up, q[2]], [p[0], p[1] + up, p[2]]]; })], T ? {mat: plano ? 'encalado' : T.techo, tint: T.tinte} : {mat: 'teja', tint: roof});
    let cima = null; const repique = [];
    if (T && !open) {
      const put = l => part.roof.push(...l);
      if (plano) put(K.azotea({P, W, D: D + vuelo / 2, c: vuelo / 2, top, T, yaw}));
      else {
        cima = K.techo({V, L, A, top, pitch, T, over, roseton, lados: pegada.length ? (turn ? {q: [party(3), party(1)], l: [party(0), party(2)]} : {l: [party(3), party(1)], q: [party(0), party(2)]}) : null}); put(cima.out); part.shell.push(...cima.luces); if (alza) { const q = K.oficios.alza({P, W, D, top, pitch, T, yaw, w: alza.w, sube: alza.sube, caida: alza.pitch, crucero: alza.crucero}); put(q.out); put(q.luces); } if (torrecilla) { const q = R(0, 0); put(K.oficios.torrecilla({x: q[0], z: q[1], y: cima.apex, yaw, T})); repique.push({at: [q[0], cima.apex + 1.98, q[1]], talla: .55}); } if (espadana) { const q = R(L - .05, 0); put(K.oficios.cosas.espadana({x: q[0], y: cima.apex - .75, z: q[1], yaw: yaw + (turn ? 0 : PI / 2), tint: T.piedra})); repique.push({at: [q[0], cima.apex + .27, q[1]], talla: .55}); }
        if (floors === 1 && !turn && !roseton) for (const o of doors) if (!(o.side % 2) && o.leaf !== false && T.zaguan && !T.corte) { const m = o.side === 2 ? 1 : -1; put(K.zaguan({V, A, top, pitch, T, l: (o.at - .5) * 2 * W * -m, m, th: cima.th})); }
      }
    }
    if (!open && !plano) {
      const th = cima ? cima.th : .17; if (!T) {
      const e = A + over, y0 = top - over * pitch, g = L + over; for (const m of [1, -1]) part.roof.push(sheet([V(-g, -m * e, y0), V(g, -m * e, y0), V(g, 0, top + ridge), V(-g, 0, top + ridge)], th)); part.roof.push(F.beam(V(-g - .02, 0, top + ridge + .18), V(g + .02, 0, top + ridge + .18), .24, .13, {mat: 'teja', tint: roof}));
      for (const m of [-1, 1]) {
        const i0 = m * (L - .12), i1 = m * (L + .12); part.roof.push(F.solid([[V(i0, -A, top), V(i0, A, top), V(i0, 0, top + ridge)], [V(i1, -A, top), V(i1, A, top), V(i1, 0, top + ridge)], [V(i0, -A, top), V(i1, -A, top), V(i1, A, top), V(i0, A, top)], [V(i0, -A, top), V(i1, -A, top), V(i1, 0, top + ridge), V(i0, 0, top + ridge)], [V(i0, A, top), V(i1, A, top), V(i1, 0, top + ridge), V(i0, 0, top + ridge)]], roseton ? {...plaster} : {mat: 'tabla', tint: '#9a7048'}));
        // Tablero del alero, y en el frontón un entramado con su ventanita.
        const f = m * (L + .14), k = m * (g + .03); for (const q of [-1, 1]) part.roof.push(F.beam(V(k, q * (e + .02), y0 + .03), V(k, 0, top + ridge + .05), .06, .22, beam)); if (roseton && m === 1) continue; const hy = v => top + (A - abs(v)) * pitch - .06; part.roof.push(F.beam(V(f, -A * .5, top + ridge * .5 - .05), V(f, A * .5, top + ridge * .5 - .05), .07, .15, beam)); for (const v of [-.5, .5]) part.roof.push(F.beam(V(f, v * A, top + .02), V(f, v * A, hy(v * A)), turn ? .13 : .05, turn ? .05 : .13, beam)); if (ridge > 1.8) { const lo = top + ridge * .5 + .12, p = V(f, 0, lo), yw = yaw + (turn ? 0 : PI / 2); part.roof.push(F.box(p[0], lo, p[2], .5, .5, .06, yw, dark)); for (const q of [-.29, .29]) { const b = V(f, q, lo); part.roof.push(F.box(b[0], lo - .06, b[2], .08, .62, .1, yw, beam)); } part.roof.push(F.box(p[0], lo + .5, p[2], .7, .08, .12, yw, beam)); }
      }
      // Canecillos: las puntas de las vigas asoman bajo el alero.
      const tails = max(3, Math.round(L * 2 / 1.1)); for (let i = 0; i <= tails; i++) for (const m of [-1, 1]) { const l = -L + .15 + (L * 2 - .3) * i / tails; part.roof.push(F.beam(V(l, m * (A + .13), top - .13 * pitch - .075), V(l, m * (e - .06), y0 + .06 * pitch - .075), .08, .11, beam)); }
      }
      // Buhardas: cuartitos con techo propio que salen del agua de enfrente. Su base sigue la pendiente, para no asomar adentro.
      for (const l of buhardas.map(v => (v - .5) * 2 * L)) { const q0 = A * .62, ww = .62, hh = 1.0, up = .5, at = q => top + (A - q) * pitch + th, y1 = at(q0) - .02, back = h => A - (h - top - th) / pitch, q1 = back(y1 + hh), q2 = back(y1 + hh + up), face = T ? {mat: 'encalado', tint: T.cal} : {...plaster}; part.roof.push(F.solid([[V(l - ww, q0, y1), V(l + ww, q0, y1), V(l + ww, q0, y1 + hh), V(l, q0, y1 + hh + up), V(l - ww, q0, y1 + hh)], [V(l - ww, q0, y1), V(l - ww, q1, y1 + hh), V(l - ww, q0, y1 + hh)], [V(l + ww, q0, y1), V(l + ww, q1, y1 + hh), V(l + ww, q0, y1 + hh)], [V(l - ww, q0, y1), V(l + ww, q0, y1), V(l + ww, q1, y1 + hh), V(l - ww, q1, y1 + hh)], [V(l - ww, q0, y1 + hh), V(l - ww, q1, y1 + hh), V(l, q2, y1 + hh + up), V(l, q0, y1 + hh + up)], [V(l + ww, q0, y1 + hh), V(l + ww, q1, y1 + hh), V(l, q2, y1 + hh + up), V(l, q0, y1 + hh + up)]], face));
        const o = .16, s1 = up / ww, y2 = y1 + hh - o * s1, y3 = y1 + hh + up; for (const m of [-1, 1]) part.roof.push(sheet([V(l + m * (ww + o), q0 + .22, y2), V(l, q0 + .22, y3), V(l, back(y3) - .05, y3), V(l + m * (ww + o), back(y2) - .05, y2)], .1)); const p = V(l, q0 + .02, y1), yw = yaw + (turn ? PI / 2 : 0); part.roof.push(F.box(p[0], y1 + .22, p[2], .56, .68, .05, yw, dark), F.box(p[0], y1 + .12, p[2], .84, .1, .16, yw, beam), F.box(p[0], y1 + .9, p[2], .84, .1, .12, yw, beam)); for (const m of [-1, 1]) { const b = V(l + m * .33, q0 + .02, y1); part.roof.push(F.box(b[0], y1 + .22, b[2], .1, .68, .1, yw, beam)); } }
      // Rosetón de vidrio en el frontón de la entrada.
      if (roseton && !alza) { const h = top + ridge * .22, rr = .92, z0 = L + .13, ring = (r0, r1, a0, a1, z, dz, more) => { const q = [[r0, a0], [r1, a0], [r1, a1], [r0, a1]].filter((v, i) => r0 || i !== 3).map(([k, a]) => [k * sin(a), h + k * cos(a)]), F1 = q.map(v => V(z, v[0], v[1])), F2 = q.map(v => V(z + dz, v[0], v[1])); part.roof.push(F.solid([F1, F2, ...q.map((_, i) => { const j = (i + 1) % q.length; return [F1[i], F1[j], F2[j], F2[i]]; })], {ghost: true, ...more})); }; for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, b = (i + 1) / 12 * 2 * PI; ring(.26, rr, a, b, z0, .05, {mat: 'yeso', tint: ['#c8503c', '#e0b34a', '#3f6d9c'][i % 3]}); ring(rr, rr + .2, a, b, z0, .13, {mat: 'piedra', tint: '#b3aa9c', ink: false}); ring(.02, .26, a, b, z0, .09, {mat: 'yeso', tint: '#ffd98a', ink: false}); } }
    }
    if (T && adorno) part.shell.push(...K.oficios.adornos({lista: adorno, P, W, D, y, hace: things}));
    if (T && humo) for (const g of humo) { const c = P(g.x, g.z); part.inside.push(...K.oficios.ducto({x: c[0], z: c[1], y, yaw, high, hasta: g.hasta, T})); part.roof.push(...K.tiro({x: c[0], z: c[1], yaw, top: top - .2, alto: ridge + .2, T})); }
    const moviles = [], usos = []; for (const q of repique) { moviles.push({kind: 'campana', ...q, yaw, list: K.oficios.cosas.campana({x: 0, y: 0, z: 0, s: q.talla})}); usos.push({kind: 'campana', ...q}); }
    for (const o of T && mueve || []) { const u = o.x ?? 0, p = P(u, o.z), g = yaw + (o.yaw || 0); moviles.push({...o, at: [p[0], y + o.y, p[1]], yaw: g, list: K.oficios.cosas[o.kind]({...o, x: 0, y: 0, z: 0, yaw: 0})}); if (o.kind === 'rastrillo') usos.push({kind: 'rastrillo', turno: o.turno !== false, at: [p[0], y + o.y, p[1]]}); else if (o.kind !== 'muela') usos.push({kind: 'molino', at: [p[0], y + o.y, p[1]]}); } if (T && caracol) { const q = K.oficios.caracol({P, W, D, y, high, yaw, T, ...caracol}); for (const k of ['inside', 'floor', 'roof', 'shell']) part[k].push(...q[k]); moviles.push(...q.moviles); usos.push(...q.usos); }
    for (const v of contrafuertes) for (const m of [-1, 1]) { const u = (v - .5) * 2 * L, H = top - y, bl = (k, w1, y0, h) => { const p = R(u, m * (A + .16 + k / 2)), q = turn ? [k, w1] : [w1, k]; part.shell.push(F.box(p[0], y0, p[1], q[0], h, q[1], yaw, {...stone})); }; bl(.85, .62, y - .5, H * .42 + .5); bl(.55, .54, y + H * .42, H * .38); }
    // Los sólidos de cierre quedan fuera de los grupos que recorta la cámara.
    const colliders = [], capBottom = top - .10, capTop = top + .08;
    if (floors > 1 && !open) {
      const [cx, cz] = P(0, vuelo / 2);
      colliders.push(F.box(cx, capBottom, cz, w, capTop - capBottom, d + vuelo, yaw,
        {mat: 'tabla', hidden: true, climbable: false}));
    }
    // Los tabiques visibles y sus puertas quedan en las medidas originales.
    for (const q of tabiques) { const f = q.floor || 0, y0 = y + f * high + (f ? .03 : .09), A = P(...q.a), B = P(...q.b), long = hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), dir = [(q.b[0] - q.a[0]) / long, (q.b[1] - q.a[1]) / long], ds = q.doors || [], wallHeight = high - (f ? .02 : .2); const portalHeight=o=>{if(o.portalHeight===undefined)return 2.06;const h=o.portalHeight;if(!Number.isFinite(h)||h<2.20||h>2.25||h>wallHeight-.05)throw new RangeError("invalid opt-in portalHeight");return h;}; part.inside.push(...wall(A, B, y0, wallHeight, q.t || .14, [...ds.map(o => ({at: o.at, w: o.w || 1, y: 0, h: portalHeight(o)})), ...(q.windows || [])], {...plaster, ink: false, climbable: false}, {...sill, climbable: false}));
      if (f > 0) {
        const invisible = {mat: 'yeso', climbable: false, hidden: true};
        const visibleTop = y0 + wallHeight;
        const limit = f === floors - 1 && !open ? capTop : y + (f + 1) * high;
        if (limit > visibleTop) {
          const join = visibleTop - .02;
          colliders.push(...wall(A, B, join, limit - join, q.t || .14, [], invisible));
        }
      }
      for (const o of ds) if (o.leaf !== false) { const w = (o.w || 1) - .05, a = P(q.a[0] + dir[0] * (o.at - w / 2), q.a[1] + dir[1] * (o.at - w / 2)), b = P(q.a[0] + dir[0] * (o.at + w / 2), q.a[1] + dir[1] * (o.at + w / 2)); leaves.push({hinge: a, dir: [(b[0] - a[0]) / w, (b[1] - a[1]) / w], y: y0 + .01, w, h: o.portalHeight===undefined?1.99:portalHeight(o)-.07, only: 0, lock: o.lock || 0, room: o.room || null, inner: true}); } }
    const glows = [], roomAt = (gx, gz, gy) => { if (!rooms.length) return null; const [a, b] = F.turned(gx - x, gz - z, -yaw), f = floor((gy - y + .4) / high); return rooms.find(r => r.floor === f && a > r.rect[0] && a < r.rect[1] && b > r.rect[2] && b < r.rect[3]) || null; };
    const hearths = [];
    if (chimney && !open) { const g = hogar || {x: -W + .9, z: D * .45, yaw: 0}, c = P(g.x, g.z), up = Array.from({length: floors - 1}, (_, f) => f + 1).filter(f => !(furnish || []).some(o => o.floor === f && o.kind !== 'sitio' && hypot(o.x - g.x + cos(g.yaw) * .6, o.z - g.z - sin(g.yaw) * .6) < (o.w || 1) * .5 + .5)); if (T) part.roof.push(...K.tiro({x: c[0], z: c[1], yaw, top: top - .2, alto: ridge + .2, T})); else { part.roof.push(F.box(c[0], top + .2, c[1], .75, ridge + .9, .75, yaw, {...stone})); part.roof.push(F.box(c[0], top + ridge + 1.1, c[1], .94, .16, .94, yaw, {...stone, tint: '#b3aa9c'})); for (const m of [-.18, .18]) { const q = P(g.x + m, g.z); part.roof.push(F.post(q[0], top + ridge + 1.26, q[1], .13, .34, {mat: 'yeso', tint: '#a8583c'}, 8, .1)); } } part.inside.push(...M.hearth({x: c[0], y: y + .09, z: c[1], yaw: yaw + g.yaw, gap: g.gap || .78, high: high - .09, rise: up.map(f => f * high - .06), tint: ['#b7aea1', '#a9a196', '#bfb39f'][seed % 3]})); hearths.push(Q.source('chimenea', c[0], y, c[1]), Q.source('tiro', c[0], top + ridge * .62, c[1], {vent: [c[0], top + ridge + 1.6, c[1]]})); }
    // Muebles con medidas de la casa: x, z desde su centro y en qué piso (floor). Los asientos y camas quedan registrados para usarse.
    if (furnish) for (const o of furnish) { const q = P(o.x, o.z), g = {...o, x: q[0], z: q[1], y: y + .09 + (o.floor || 0) * high + (o.floor ? -.06 : 0) + (o.y || 0), yaw: yaw + (o.yaw || 0)}; if (o.kind === 'lampara') { glows.push([g.x, g.y + 1.98, g.z]); continue; } if (o.kind === 'sitio') { spots[o.name] = {at: [g.x, g.z], y: g.y, yaw: g.yaw}; continue; } part.inside.push(...things[o.kind](g)); seats.push(...seatsOf(g)); slots.push(...slotsOf(g)); if (o.despensa) keep.larder = larderOf(g); if (o.kind === 'tinaja') keep.vat = {at: [g.x, g.z], y: g.y, yaw: g.yaw}; if (o.maniqui) dummies.push({shop: o.tienda, at: [g.x, g.y, g.z], yaw: g.yaw}); else if (KEEPS.test(o.kind)) stores.push({kind: o.kind, x: g.x, y: g.y, z: g.z, yaw: g.yaw}); }
    else if (table) { const c = P(-.2, .3); part.inside.push(...things.table({x: c[0], z: c[1], y: y + .09, yaw: yaw + .1})); for (const [a, b] of [[-1.15, .3], [.75, .35]]) { const q = P(a, b); const g = {kind: 'stool', x: q[0], z: q[1], y: y + .09, yaw: yaw + (a < 0 ? PI / 2 : -PI / 2)}; part.inside.push(...things.stool(g)); seats.push(...seatsOf(g)); } const q = P(-W + .75, -D + .75); part.inside.push(...things.crate({x: q[0], z: q[1], y: y + .09, s: .7, yaw: yaw + .2})); }
    if (T && furnish && T.adentro !== false) {
      const tall = {estante: 1.9, cama: 1, baul: .6, table: .8, mostrador: 1, banca: 1, stool: .5, tinaja: 1, mesa_venta: 1, lena: 1, soporte: 1.7, banco_taller: .9, biombo: 2, tapiz: 2.2, repisa: 2};
      const ocupa = (f, s) => { const z1 = D + (f ? vuelo : 0), long = s % 2 ? z1 + D : W * 2, along = (a, b) => s === 0 ? a + W : s === 1 ? b + D : s === 2 ? W - a : z1 - b, gap = (a, b) => s === 0 ? b + D : s === 1 ? W - a : s === 2 ? z1 - b : a + W, out = [];
        for (const o of [...(f ? [] : doors), ...windows.filter(o => (o.floor || 0) === f)]) if (o.side === s) { const u = o.at * long, r = (o.w || 1.05) / 2 + .5; out.push([u - r, u + r, 9]); }
        for (const o of furnish) if ((o.floor || 0) === f && o.kind !== 'sitio' && o.kind !== 'lampara') { const w = (o.w || {baul: .9, fogon: 2, fragua: 2, alberca: 3, tina: 1.8, confesionario: 1.8}[o.kind] || 1) / 2, d = (o.d || {cama: 2, fogon: 1.3, fragua: 1.5, alberca: 2, tina: 1}[o.kind] || .5) / 2, side = abs(sin(o.yaw || 0)) > .7, r = !!(s % 2) === side ? w : d, k = !!(s % 2) === side ? d : w, u = along(o.x, o.z); if (gap(o.x, o.z) - k < .42) out.push([u - r, u + r, tall[o.kind] ?? 1.9]); }
        for (const q of tabiques) if ((q.floor || 0) === f) for (const p of [q.a, q.b]) if (gap(...p) < .5) out.push([along(...p) - .2, along(...p) + .2, 9]);
        if (floors > 1 && s < 2) out.push(s ? [0, 1.5, 9] : [long - 4.6, long, 9]);
        if (chimney && hogar !== false) { const g = hogar || {x: -W + .9, z: D * .45}; if (gap(g.x, g.z) < 1.3) out.push([along(g.x, g.z) - .85, along(g.x, g.z) + .85, 9]); }
        return out; };
      const libre = (o, a, b) => o && abs(o.x) < W - a && abs(o.z) < D - b && !tabiques.some(q => (q.floor || 0) === (o.floor || 0) && max(min(q.a[0], q.b[0]) - o.x, o.x - max(q.a[0], q.b[0])) < a - .1 && max(min(q.a[1], q.b[1]) - o.z, o.z - max(q.a[1], q.b[1])) < b - .1), mesa = furnish.find(o => o.kind === 'table' && !o.floor && !o.yaw && libre(o, 1.2, 1)), cama = furnish.find(o => o.kind === 'cama' && !(o.yaw)), alcoba = cama && {x: cama.x - Math.sign(cama.x) * .95, z: cama.z + .2, floor: cama.floor, yaw: PI / 2};
      part.inside.push(...K.adentro({P, W, D, DV, y, high, floors, yaw, seed: T.adentro, T, ocupa, mesa, alcoba: libre(alcoba, .55, .75) ? alcoba : null}));
    }
    for (const s of seats) s.room = roomAt(s.at[0], s.at[1], s.y + .3)?.id || null; return {kind: 'casa', id, mirador: !!(T && caracol), moviles, usos, shutters, rooms, roomAt, glows, part, colliders, leaves, seats, stores, dummies, slots, keep, hearths, spots, center: [x, z], yaw, half: [W, D], vuelo, y, top, ridge: top + ridge, floors, high};
  }

  const wood = {mat: 'madera', tint: '#8a6440'}, plank = {mat: 'tabla', tint: '#a9784c'}, top = {mat: 'madera', tint: '#d8b27a'};
  // Un cerco de piedras: hueco por dentro.
  const ring = (x, z, r, t, y0, y1, n, k) => Array.from({length: n}, (_, i) => { const a = (i + .5) / n * 2 * PI; return F.box(x + sin(a) * r, y0, z + cos(a) * r, 2 * (r + t / 2) * Math.tan(PI / n) + .01, y1 - y0, t, a, k); });
  /* El agua de cada cosa: el hueco en el suelo (hole), los vasos (pools) y los chorros (falls). why: de dónde viene, en palabras. */
  function watersOf(o, y, rivers) {
    const {x, z} = o; if (o.kind === 'pozo') { const level = o.level ?? W.table(rivers, x, z, y), deep = o.deep || 1.9; return {make: {level, deep}, hole: {x, z, r: .84, y: level - deep - .1}, pools: [{kind: 'pozo', x, z, yaw: o.yaw || 0, mouth: y, r: .74, level, depth: deep, tone: 2.2, why: o.why, fed: o.fed}]}; }
    if (o.kind === 'fuente') { const r = o.r || 2.1, level = y + .36, up = y + 1.5, falls = []; for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 2 * PI; falls.push({a: [x + sin(a) * .83, up + .03, z + cos(a) * .83], b: [x + sin(a) * 1.12, level, z + cos(a) * 1.12], w: .15, k: .10}); } for (let i = 0; i < 4; i++) { const a = i / 4 * 2 * PI; falls.push({a: [x + sin(a) * .05, y + 1.98, z + cos(a) * .05], b: [x + sin(a) * .5, up, z + cos(a) * .5], w: .06, rise: .28, k: .06}); } return {hole: {x, z, r: r + .02, y: y - .5}, pools: [{kind: 'fuente', x, z, r: r - .1, level, depth: .48, why: o.why}, {kind: 'taza', dry: true, x, z, r: .76, level: up, depth: .3}], falls}; }
    if (o.kind === 'poza') return {hole: null, pools: [{kind: 'poza', x, z, r: o.r, level: o.level, depth: o.depth, why: o.why}]};
    if (o.kind === 'manantial') { const r = o.r || 1.7; return {hole: {x, z, r: r + .1, y: y - .72}, pools: [{kind: 'manantial', x, z, r: r + .12, level: y - .02, depth: .5, why: o.why}], falls: [{a: [x, y + 1.13, z - r + .58], b: [x, y - .02, z - r + 1.02], w: .42, k: .35}]}; } return null;
  }
  const RUNG = .3, things = {
    ...C.things, ...Granja.things,
    // Muñeco de práctica: poste, cuerpo y cabeza de paja, brazos de palo.
    farol: ({x, z, y = 0, yaw = 0, h = 2.5}) => { const [u, v] = F.turned(0, .5, yaw); return [F.post(x, y - .3, z, .07, h + .3, wood, 6), F.beam([x, y + h - .08, z], [x + u * 1.15, y + h - .08, z + v * 1.15], .06, .06, {...wood, ghost: true}), ...lantern(x + u, y + h - .34, z + v, yaw)]; },
    dummy: ({x, z, y = 0, yaw = 0}) => { const straw = {mat: 'paja', tint: '#d9b56a'}, [u, v] = F.turned(.62, 0, yaw); return [F.post(x, y, z, .06, 1, wood, 6), F.post(x, y + .72, z, .2, .72, straw, 9, .27), F.beam([x - u, y + 1.3, z - v], [x + u, y + 1.3, z + v], .09, .09, wood), F.post(x, y + 1.46, z, .1, .3, straw, 8, .17)]; },
    table: ({x, z, y = 0, yaw = 0, w = 1.5, d = .8}) => { const P = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; }; return [C.skin(F.box(x, y + .7, z, w, .07, d, yaw), 'mango', 'tapa'), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const q = P(i * (w / 2 - .1), j * (d / 2 - .1)); return F.box(q[0], y, q[1], .09, .7, .09, yaw, wood); })]; },
    stool: ({x, z, y = 0}) => [F.post(x, y, z, .19, .45, {...wood, ghost: true}, 7)],
    fence: ({points, y, h = 1.0, ground}) => { const out = []; for (let i = 0; i + 1 < points.length; i++) { const [a, b] = points[i], [c, d] = points[i + 1], L = hypot(c - a, d - b), n = max(1, Math.round(L / 1.6)), g = (u) => { const px = a + (c - a) * u, pz = b + (d - b) * u; return [px, y ?? ground(px, pz).y, pz]; }; for (let k = 0; k <= n; k++) { const p = g(k / n); out.push(F.box(p[0], p[1] - .2, p[2], .12, h + .3, .12, .1 * k, wood)); if (k < n) { const q = g((k + 1) / n); for (const v of [.42, .84]) out.push(F.beam([p[0], p[1] + h * v, p[2]], [q[0], q[1] + h * v, q[2]], .06, .13, wood)); } } } return out; },
    lowwall: ({points, h = .85, t = .42, ground, y}) => { const out = []; for (let i = 0; i + 1 < points.length; i++) { const [a, b] = points[i], [c, d] = points[i + 1], L = hypot(c - a, d - b), n = max(1, Math.ceil(L / 2)); for (let k = 0; k < n; k++) { const u = (k + .5) / n, px = a + (c - a) * u, pz = b + (d - b) * u, g = y ?? ground(px, pz).y; out.push(F.box(px, g - .4, pz, L / n + .02, h + .4 + .05 * ((k * 7 + i) % 3 - 1), t, Math.atan2(c - a, d - b) - PI / 2, {mat: 'piedra', tint: '#9a9286'})); } } return out; },
    // Peña para escalar: bloques de piedra encimados con salientes.
    crag: ({x, z, y = 0, w = 7, d = 5, h = 6, seed = 1, yaw = 0, grip = 'roca'}) => { const R = F.dice(seed), out = [], n = 5; for (let i = 0; i < n; i++) { const u = (i + .5) / n - .5, hh = h * (1 - abs(u) * R.between(.25, .7)), [a, b] = F.turned(u * w, R.between(-.25, .25), yaw), s = w / n * 1.32; const foot = F.round(x + a, z + b, 1, 7, R() * 3).map(([p, q]) => [x + a + (p - x - a) * s * .72, z + b + (q - z - b) * d * .5]); const slope = [R.between(-.1, .1), R.between(-.1, .1)]; out.push(F.prism(foot, y - .5, (p, q) => y + hh + (p - x - a) * slope[0] + (q - z - b) * slope[1], {mat: 'roca', tint: R.one(['#8f8a80', '#857f76', '#99948a']), grip})); } return out; },
    /* Cueva: una loma de roca hueca, con peñas encajadas en las paredes, la boca y las faldas para que no se vea cuadrada.
        cells son las casillas vacías [i, j] de lado s; la boca es la de mayor j. Cada vértice
       de la cuadrícula se corre y sube una sola vez, así que los bloques quedan pegados y la loma baja hasta el suelo. */
    cueva: ({x, z, y = 0, yaw = 0, cells, s = 2.6, seed = 1}) => {
      const open = new Set(cells.map(c => c.join())), mouth = max(...cells.map(c => c[1])), near = (i, j, r) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (open.has([i + a, j + b].join())) return true; return false; };
      const mound = new Set(), I = cells.map(c => c[0]), J = cells.map(c => c[1]); for (let j = min(...J) - 2; j <= mouth; j++) for (let i = min(...I) - 2; i <= max(...I) + 2; i++) if (near(i, j, 2)) mound.add([i, j].join());
      const at = new Map(), vertex = (i, j) => { const k = [i, j].join(); if (at.has(k)) return at.get(k); const R = F.dice('cueva' + seed + ':' + k), around = [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]].map(c => c.join()), hollow = around.some(c => open.has(c)), edge = around.filter(c => mound.has(c)).length < 4, front = j > mouth;
        const jig = hollow ? .14 : .32, [u, v] = F.turned((i + R.between(-jig, jig)) * s, (j + (front ? 0 : R.between(-jig, jig))) * s, yaw), p = [x + u, hollow ? y + R.between(3.7, 4.9) : edge ? y + (front ? R.between(.2, 1.6) : -.35) : y + R.between(2.1, 3.6), z + v]; at.set(k, p); return p; };
      const out = [], tints = ['#8f8a80', '#857f76', '#99948a', '#7d776e']; for (const k of mound) { const [i, j] = k.split(',').map(Number), R = F.dice('bloque' + seed + ':' + k), q = [vertex(i, j), vertex(i + 1, j), vertex(i + 1, j + 1), vertex(i, j + 1)], base = open.has(k) ? y + 2.95 : y - 1, one = R() < .5;
        for (const t of one ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) { const A = t.map(n => q[n]), B = A.map(p => [p[0], base, p[2]]); out.push(F.solid([A, B, ...[0, 1, 2].map(n => [B[n], B[(n + 1) % 3], A[(n + 1) % 3], A[n]])], {mat: 'roca', tint: R.one(tints), grip: 'roca'})); } }
      const Q = F.dice('penas' + seed), W = (i, j) => { const [u, v] = F.turned(i * s, j * s, yaw); return [x + u, z + v]; }, stone = (i, j, h, r, more = {}) => { const [px, pz] = W(i, j); out.push(F.rock(px, y + h, pz, r, seed + '·' + out.length, {mat: 'roca', tint: Q.one(tints), grip: 'roca', ...more}, Q.between(.7, .95), Q.between(.6, .9))); };
      const [mi] = cells.find(c => c[1] === mouth), front = mouth + 1, side = m => mi + .5 + m;
      // La boca: peñas a los lados que se comen las esquinas, y otras arriba que la cierran en arco.
      for (const m of [-1, 1]) { stone(side(m * .74), front + .02, .5, Q.between(.95, 1.15)); stone(side(m * .7), front - .12, 1.75, Q.between(.72, .86)); stone(side(m * .46), front - .1, 2.78, Q.between(.72, .84), {ghost: true}); stone(side(m * 1.35), front + .22, .35, Q.between(1, 1.4)); stone(side(m * 1.95), front + Q.between(0, .4), .15, Q.between(.8, 1.3)); stone(side(m * 1.15), front - .2, 2.3, Q.between(1, 1.35)); stone(side(m * .95), front + .75, .05, Q.between(.35, .6)); }
      stone(side(Q.between(-.12, .12)), front - .12, 3.3, Q.between(.8, .95), {ghost: true}); stone(side(Q.between(-.3, .3)), front - .5, 4.2, Q.between(1.1, 1.5));
      // El túnel y las faldas.
      for (const [i, j] of cells) for (const m of [-1, 1]) if (!open.has([i + m, j].join()) && j < mouth) for (const h of [.3, 1.5, 2.6]) { const r = Q.between(.6, .9); stone(i + .5 + m * (.5 + (r - Q.between(.12, .34)) / s), j + Q.between(.2, .8), h, r, {...(h > 2 && {ghost: true}), tint: mouth - j < 2 ? '#575049' : '#26221f'}); }
      // El fondo se pierde en lo negro: de lejos se ve un hueco y no una pared.
      for (const [i, j] of cells) if (j < mouth && !open.has([i, j - 1].join())) { const [px, pz] = W(i + .5, j + .1); out.push(F.box(px, y - .2, pz, s + .5, 3.6, .3, yaw, {mat: 'roca', tint: '#080706', ghost: true})); }
      for (const k of mound) { const [i, j] = k.split(',').map(Number); if (open.has(k) || j > mouth - 1 && abs(i - mi) < 2 || Q() < .35) continue; const a = vertex(i, j), b = vertex(i + 1, j + 1), r = Q.between(.8, 1.7); stone(i + .5, j + .5, (a[1] + b[1]) / 2 - y - r * .35, r); }
      return out; },
    /* Caverna: lo macizo alrededor de las casillas huecas de fh-mundo-cuevas. Cada casilla trae piso (f) y techo (c);
       part levanta solo un pedazo, para que la vista pueda esconder lo que no se ve. */
    caverna: ({x, z, y = 0, cells, s = 2.4, seed = 1, part, exits = [], bottom = -1, cap = null, twin = null}) => {
      const open = new Map(cells.map(c => [c.i + ',' + c.j, c])), above = twin && new Map(twin.map(c => [c.i + ',' + c.j, c])), at = new Map(), get = (i, j) => open.get(i + ',' + j), [p0, q0, n] = part, out = [], tints = ['#948f84', '#7f7970', '#a09a8e', '#6f6a62', '#8a8276'];
      /* Cada esquina de la cuadrícula se corre una sola vez y todos la comparten. Donde una casilla es distinta de las otras tres
         (la punta de una sala, el pico de una roca, la orilla de una fosa) la esquina se mete hacia ella: así nada queda a escuadra. */
      // La pared por donde se escala de un hoyo queda plana.
      const flat = new Set(exits.flatMap(([h, o]) => { const a = o[0] - h[0], b = o[1] - h[1]; return [-1, 1].map(m => (h[0] + .5 + a / 2 + b / 2 * m) + ',' + (h[1] + .5 + b / 2 + a / 2 * m)); }));
      const kindOf = c => c ? Math.round(c.f * 2) + (c.pit !== undefined && !c.under ? .1 : 0) : 'roca', spot = (i, j) => { const k = i + ',' + j; if (!at.has(k)) {
        const R = F.dice('caverna' + seed + ':' + k), corner = [[i, j], [i - 1, j], [i, j - 1], [i - 1, j - 1]], look = above && corner.some(([a, b]) => get(a, b)?.sky) ? (a, b) => above.get(a + ',' + b) : get, four = corner.map(([a, b]) => ({a, b, c: look(a, b)})), firm = flat.has(k) || four.some(o => o.c?.gap), climb = four.some(o => o.c?.shaft || o.c?.way === 'subida' || o.c?.way === 'bajada'), hall = four.some(o => o.c && o.c.room === undefined && o.c.pit === undefined && o.c.pond === undefined), g = firm ? 0 : climb ? .09 : hall ? .16 : .21;
        const names = four.map(o => kindOf(o.c)), odd = firm || climb ? null : four.find((o, n) => names.filter(v => v === names[n]).length === 1 && new Set(names).size === 2), pull = odd ? hall ? .24 : .31 : 0, u = odd ? (odd.a - i + .5) * 2 * pull : 0, v = odd ? (odd.b - j + .5) * 2 * pull : 0, q = odd ? .08 : g;
        at.set(k, [x + (i + u + R.between(-q, q)) * s, z + (j + v + R.between(-q, q)) * s]); } return at.get(k); };
      // Una losa de cuatro esquinas corridas puede quedar hundida: entonces se parte en dos triángulos.
      const slab = (f, y0, y1, more) => { const turn = f.map((p, n) => { const a = f[(n + 3) % 4], b = f[(n + 1) % 4]; return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]); }), n = f.length === 4 ? turn.findIndex(t => t <= .02) : -1; for (const t of n < 0 ? [f] : [[f[n], f[(n + 1) % 4], f[(n + 2) % 4]], [f[n], f[(n + 2) % 4], f[(n + 3) % 4]]]) out.push(F.prism(t, y0, y1, more)); };
      for (let j = q0; j < q0 + n; j++) for (let i = p0; i < p0 + n; i++) {
        const c = get(i, j); let top = -1e9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) top = max(top, get(i + a, j + b)?.c ?? -1e9); if (top < -1e8) continue;
        const R = F.dice('bloque' + seed + ':' + i + ',' + j), foot = [spot(i, j), spot(i + 1, j), spot(i + 1, j + 1), spot(i, j + 1)], rock = (y0, y1, f = foot) => slab(f, y + y0, y + y1, {mat: 'roca', tint: R.one(tints), grip: 'roca'});
        if (!c) { rock(bottom, cap ?? top + .8); continue; }
        if (!c.hole && c.f > bottom) rock(bottom, c.f); if (!c.sky) rock(c.c, cap ?? top + .8); // hole: sin piso, cae al sótano; sky: sin techo, es el hoyo visto desde abajo
        if (c.gap) { const X = x + i * s, Z = z + j * s, w = (s - c.gap) / 2, e = .02; for (const m of [0, 1]) { const u = m * (s - w); rock(c.f, c.c + .05, c.along === 'x' ? [[X - e, Z + u], [X + s + e, Z + u], [X + s + e, Z + u + w], [X - e, Z + u + w]] : [[X + u, Z - e], [X + u + w, Z - e], [X + u + w, Z + s + e], [X + u, Z + s + e]]); } }
        // La roca viva: peñas metidas en cada pared y en el techo, que asoman poco para no cerrar el paso. Donde se escala, la pared queda limpia.
        const X0 = x + i * s, Z0 = z + j * s, cliff = [-1, 0, 1].some(a => [-1, 0, 1].some(b => { const q = get(i + a, j + b); return q && q.pit !== undefined && !q.under; })), peg = (px, h, pz, r, more) => out.push(F.rock(px, y + c.f + h, pz, r, seed + '·' + i + ',' + j + '·' + out.length, {mat: 'roca', tint: R.one(tints), ...(!cliff && !more?.ghost && {grip: 'roca'}), ...more, ...(cliff && {ghost: true})}, R.between(.7, .95), R.between(.6, .9))), high = c.c - c.f, small = high < 1.6;
        // Junto a una fosa las peñas solo se ven: si fueran macizas, serían un alero que no deja salir escalando.
        // Dos huecos a distinta altura que no comparten aire son pared uno para el otro.
        const beside = (a, b) => { const q = get(i + a, j + b); return q && min(q.c, c.c) - max(q.f, c.f) > .4 ? q : undefined; };
        /* La orilla de una fosa o de una poza: lajas que salen al hueco, para que el borde sea roca rota y no una línea. */
        if (c.pit !== undefined && !c.under || c.pond !== undefined) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const q = beside(a, b); if (!q || q.f < c.f + 1 || q.shaft || exits.some(([h]) => h[0] === i && h[1] === j)) continue;
          for (let n = 0; n < 2; n++) { const r = R.between(.42, .78), u = (n ? 1 : -1) * R.between(.12, .42) * s, d = s / 2 + R.between(-.1, .22), px = X0 + s / 2 + a * d + (a ? 0 : u), pz = Z0 + s / 2 + b * d + (b ? 0 : u), w = R() * 6.28; if (exits.some(([h]) => hypot(x + (h[0] + .5) * s - px, z + (h[1] + .5) * s - pz) < s / 2 + r + .3)) continue; out.push(F.prism(Array.from({length: 6}, (_, m) => { const e = w + m * PI / 3, v = r * R.between(.74, 1); return [px + cos(e) * v, pz + sin(e) * v]; }), y + max(c.f - .1, bottom), y + q.f + R.between(.01, .05), {mat: 'roca', tint: R.one(tints), grip: 'roca'})); } }
        if (!c.gap) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const q = beside(a, b); if (q) { if (c.room !== undefined && q.link !== undefined && c.c - q.c > .5) for (const m of [-1, 1]) { const r = R.between(.6, .9), d = s / 2 + r - R.between(.32, .6), u = m * R.between(.12, .36) * s; peg(X0 + s / 2 + a * d + (a ? 0 : u), q.c - c.f + r * .75, Z0 + s / 2 + b * d + (b ? 0 : u), r, {ghost: true}); }
          if (!q.gap) if (q.link !== c.link || q.room !== c.room) { if (q.room !== undefined && c.link !== undefined && !small && Math.abs(q.f - c.f) < .1) for (const m of [-1, 1]) { const r = R.between(.62, .8), u = m * (s / 2 - .1); peg(X0 + s / 2 + a * s / 2 + (a ? 0 : u), high - .1, Z0 + s / 2 + b * s / 2 + (b ? 0 : u), r, {ghost: true}); peg(X0 + s / 2 + a * s / 2 + (a ? 0 : m * (s / 2 + .28)), .5, Z0 + s / 2 + b * s / 2 + (b ? 0 : m * (s / 2 + .28)), R.between(.55, .72)); } } continue; }
          if (c.shaft) continue; const tiers = small ? [high * .5] : [.35, 1.45, high - .35]; for (const h of tiers) { const r = small ? R.between(.4, .55) : R.between(.65, 1.05), out_ = small ? R.between(.06, .16) : c.room === undefined ? R.between(.14, .4) : h < 1 ? R.between(.2, .48) : h > 2 ? R.between(.4, .85) : R.between(.3, .62), u = R.between(-.36, .36) * s, d = s / 2 + r - out_; peg(X0 + s / 2 + a * d + (a ? 0 : u), h + R.between(-.15, .15), Z0 + s / 2 + b * d + (b ? 0 : u), r, h > 2 || small ? {ghost: true} : {}); } }
        if (c.room !== undefined && !c.shaft) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) if (!beside(a, 0) && !beside(0, b)) { const r = R.between(.8, 1.05); peg(X0 + s / 2 + a * (s / 2 + .12), .6, Z0 + s / 2 + b * (s / 2 + .12), r); peg(X0 + s / 2 + a * (s / 2), high - .5, Z0 + s / 2 + b * (s / 2), r, {ghost: true}); }
        if (!c.gap && !c.sky && !small && R() < .6) { const r = R.between(.8, 1.2); peg(X0 + R.between(.2, .8) * s, high + r * .55 - R.between(.05, .3), Z0 + R.between(.2, .8) * s, r, {ghost: true}); }
        if (c.room !== undefined && R() < .35) peg(X0 + R() * s, .02, Z0 + R() * s, R.between(.14, .3), {ghost: true});
        // Estalagmitas junto a las paredes de las salas; las del techo solo se ven.
        if (c.room !== undefined && !c.shaft && !c.sky) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (!beside(a, b) && R() < .3) { const px = x + (i + .5 + a * .34 + b * R.between(-.3, .3)) * s, pz = z + (j + .5 + b * .34 + a * R.between(-.3, .3)) * s, h = R.between(.4, 1.3), r = R.between(.12, .24); if (R() < .5) out.push(F.post(px, y + c.f - .1, pz, r, h, {mat: 'roca', tint: R.one(tints)}, 6, .03)); else out.push(F.post(px, y + c.c - h * .7, pz, .02, h * .7 + .1, {mat: 'roca', tint: R.one(tints), ghost: true}, 6, r)); }
      } return out; },
    // El agua quieta de una cueva la pone watersOf; aquí no hay nada macizo.
    poza: () => [],
    huesos: ({x, z, y = 0, seed = 1}) => { const R = F.dice('huesos' + seed), out = [], more = () => ({mat: 'cal', tint: R.one(['#e6dec8', '#d8cfb6', '#cfc5aa']), ghost: true}); for (let i = 0; i < 9; i++) { const a = R() * 6.28, d = R() * .62, w = R() * 3.14, l = R.between(.1, .24), px = x + cos(a) * d, pz = z + sin(a) * d; out.push(F.beam([px - cos(w) * l, y + .03, pz - sin(w) * l], [px + cos(w) * l, y + R.between(.03, .09), pz + sin(w) * l], .04, .04, more())); } out.push(F.rock(x + R.between(-.3, .3), y + .1, z + R.between(-.3, .3), .13, 'craneo' + seed, more(), .9, .7)); return out; },
    hongos: ({x, z, y = 0, seed = 1}) => { const R = F.dice('hongos' + seed), out = [], cap = R.one(['#8d6f9e', '#b9764f', '#7f9a86', '#c2a45c']); for (let i = 0; i < 6; i++) { const a = R() * 6.28, d = R() * .6, h = R.between(.12, .46), px = x + cos(a) * d, pz = z + sin(a) * d; out.push(F.post(px, y, pz, h * .13, h, {mat: 'cal', tint: '#d9cfb8', ghost: true}, 5), F.post(px, y + h * .86, pz, h * .46, h * .3, {mat: 'tela', tint: cap, ghost: true}, 7, h * .12)); } return out; },
    rocks: ({x, z, r = 2, n = 6, seed = 1, big = .8, ground}) => { const R = F.dice(seed), out = []; for (let i = 0; i < n; i++) { const a = R() * 2 * PI, d = r * Math.sqrt(R()), px = x + cos(a) * d, pz = z + sin(a) * d, s = R.between(.35, 1) * big; out.push(F.rock(px, ground(px, pz).y, pz, s, seed + '·' + i, {mat: 'roca', tint: R.one(['#8f8a80', '#99948a', '#7f7a72'])}, R.between(.35, .75))); } return out; },
    // tipo: 'pino' para lo frío, 'olivo' para lo seco; sin tipo, el de siempre.
    tree: ({x, z, y, h = 5.5, r = .24, seed = 1, limb = false, tipo, ground}) => { const R = F.dice('arbol' + seed), g = y ?? ground(x, z).y; if (tipo === 'pino') { const out = [F.post(x, g - .3, z, r, h * .34 + .3, {mat: 'corteza', tint: '#5c4634'}, 7, r * .8)], T = 4; for (let i = 0; i < T; i++) { const k = i / T, w = h * .25 * (1 - k * .74), y0 = g + h * (.2 + .195 * i); out.push(F.post(x + R.between(-.04, .04), y0, z + R.between(-.04, .04), w, h * (i === T - 1 ? .215 : .27), {mat: 'hoja', ghost: true, veil: true, tint: ['#3f5f48', '#486a50', '#3a5743'][(i + (seed | 0)) % 3]}, 9, i === T - 1 ? .03 : w * .34)); } return out; } const dry = tipo === 'olivo', out = [F.post(x, g - .3, z, r * 1.25, h * .62 + .3, {mat: 'corteza', tint: '#6f5238', grip: limb ? 'tronco' : undefined}, 7, r * .7)]; if (limb) for (const [a, k] of [[.4, .46], [2.6, .58]]) out.push(F.beam([x, g + h * k, z], [x + cos(a) * 2.1, g + h * k + .15, z + sin(a) * 2.1], .3, .3, {mat: 'corteza', tint: '#6f5238'})); const leaf = {mat: 'hoja', ghost: true, veil: true}; for (let i = 0; i < 7; i++) { const a = i * 2.4 + R() * .6, d = i ? h * (i < 4 ? .20 : .13) : 0, lift = i ? (i < 4 ? R.between(.60, .70) : R.between(.78, .88)) : .74; out.push(F.rock(x + cos(a) * d, g + h * lift, z + sin(a) * d, h * (i ? R.between(.17, .23) : .27), 'h' + seed + i, {...leaf, tint: R.one(dry ? ['#8a9a5c', '#7d8f55', '#98a468', '#86914f'] : ['#5f8a3c', '#6d9645', '#7aa24e', '#547d38'])}, .92, .85)); } return out; },
    ramp: ({x, z, y = 0, w = 2, h = 1, d = 3, yaw = 0, mat = 'tabla', tint = '#a9784c'}) => { const P = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; }, f = [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)]; return [F.solid([f.map(p => [p[0], y, p[1]]), [[f[0][0], y + .02, f[0][1]], [f[1][0], y + .02, f[1][1]], [f[2][0], y + h, f[2][1]], [f[3][0], y + h, f[3][1]]], [[f[2][0], y, f[2][1]], [f[3][0], y, f[3][1]], [f[3][0], y + h, f[3][1]], [f[2][0], y + h, f[2][1]]], [[f[0][0], y, f[0][1]], [f[3][0], y, f[3][1]], [f[3][0], y + h, f[3][1]], [f[0][0], y + .02, f[0][1]]], [[f[1][0], y, f[1][1]], [f[2][0], y, f[2][1]], [f[2][0], y + h, f[2][1]], [f[1][0], y + .02, f[1][1]]]], {mat, tint})]; },
    steps: ({x, z, y = 0, w = 2, n = 6, rise = .18, run = .32, yaw = 0, mat = 'piedra', tint = '#a49c90'}) => Array.from({length: n}, (_, i) => { const [a, b] = F.turned(0, i * run, yaw); return F.box(x + a, y - .2, z + b, w, rise * (i + 1) + .2, run + .01, yaw, {mat, tint}); }),
    block: ({x, z, y = 0, w = 2, h = 1, d = 2, yaw = 0, mat = 'piedra', tint = '#a49c90', grip, hidden}) => [F.box(x, y, z, w, h, d, yaw, {mat, tint, grip, hidden})],
    /* Escalera de mano: de frente (yaw) se sube. Los peldaños van cada 30 cm y los largueros siguen 80 cm sobre la llegada. */
    ladder: ({x, z, y = 0, h = 3, w = .5, yaw = 0, rails = .8}) => {
      const rail = {mat: 'madera', tint: '#8a6440', ghost: true}, P = q => { const [u, v] = F.turned(q, 0, yaw); return [x + u, z + v]; }, [nx, nz] = F.turned(0, -1, yaw), out = [F.box(x, y, z, w + .06, h - .05, .08, yaw, {grip: 'escalera', hidden: true, ladder: {at: [x, z], n: [nx, 0, nz], y0: y, y1: y + h, w, rails}})];
      for (const q of [-w / 2, w / 2]) { const p = P(q); out.push(F.beam([p[0], y - .1, p[1]], [p[0], y + h + rails, p[1]], .07, .07, rail)); } for (let r = RUNG; r < h + .02; r += RUNG) { const A = P(-w / 2), B = P(w / 2); out.push(F.beam([A[0], y + r, A[1]], [B[0], y + r, B[1]], .045, .045, rail)); } return out; },
    /* Muebles. Una cama tiene la cabecera hacia −z y se duerme boca arriba; una banca mira hacia +z. */
    cama: ({x, z, y = 0, yaw = 0, w = .95, d = 2, tint = '#7d3f38'}) => { const P = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; }, b = (a, c, y0, ww, h, dd, k) => { const q = P(a, c); return F.box(q[0], y + y0, q[1], ww, h, dd, yaw, k); }; return [b(0, 0, .12, w, .2, d, wood), b(0, 0, .32, w - .08, .14, d - .1, {mat: 'yeso', tint: '#e8dfc8'}), b(0, .34, .44, w + .04, .20, d * .60, {mat: 'yeso', tint, ghost: true}), b(0, -d / 2 + .27, .46, w * .62, .07, .34, {mat: 'yeso', tint: '#f3ecd9', ghost: true}), b(0, -d / 2 + .03, 0, w, .95, .07, plank), b(0, d / 2 - .03, 0, w, .55, .07, plank)]; },
    banca: ({x, z, y = 0, yaw = 0, w = 1.5}) => { const P = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; }; return [C.skin(F.box(x, y + .39, z, w, .06, .34, yaw), 'mango', 'pintada'), ...[-1, 1].map(m => { const q = P(m * (w / 2 - .14), 0); return F.box(q[0], y, q[1], .08, .39, .28, yaw, wood); })]; },
    mostrador: ({x, z, y = 0, yaw = 0, w = 2.4, d = .6}) => [F.box(x, y, z, w, .92, d - .1, yaw, {...plank, tint: '#8f6238'}), C.skin(F.box(x, y + .92, z, w + .12, .07, d, yaw, {tint: '#e6c9a0'}), 'mango', 'tapa')],
    estante: ({x, z, y = 0, yaw = 0, w = 1.6, h = 1.9, seed = 1, trae = 'mixto', vende, despensa}) => { const bare = !!(vende || despensa), R = F.dice('estante' + seed), P = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; }, stock = C.SHELF[trae] || C.SHELF.mixto, out = [F.box(x, y, z, w, h, .36, yaw, {hidden: true}), ...[-1, 1].map(m => { const q = P(m * (w / 2 - .03), 0); return F.box(q[0], y, q[1], .06, h, .34, yaw, {...wood, ghost: true}); })]; for (let i = 0; i < 4; i++) { const v = .12 + i * (h - .2) / 3.4; out.push(F.box(x, y + v, z, w - .06, .045, .32, yaw, {...plank, ghost: true})); if (i < 3 && !bare) for (let k = 0; k < 4; k++) { const q = P(-w / 2 + .24 + k * (w - .48) / 3, 0), kind = R.one(stock); out.push(...C.put(C.goods(kind), {x: q[0], y: y + v + .045, z: q[1], yaw: yaw + R.between(-.2, .2)})); } } return out; },
    // Puesto de mercado: mostrador con mercancía al frente (+z), cuatro postes y un toldo a rayas.
    puesto: ({x, z, y = 0, yaw = 0, w = 2.8, tone = '#b0503c', seed = 1, vende, trae = vende ? [] : ['canasta:0', 'canasta:2', 'vasija', 'canasta:3', 'costal']}) => { const R = F.dice('puesto' + seed), P = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; }, out = [...things.mostrador({x: P(0, .55)[0], z: P(0, .55)[1], y, yaw, w: w - .3, d: .7})]; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = P(a * w / 2, b > 0 ? .95 : -.85); out.push(F.box(q[0], y - .2, q[1], .09, b > 0 ? 2.35 : 2.65, .09, yaw, wood)); } const n = 6; for (let i = 0; i < n; i++) { const a = -w / 2 - .1 + (i + .5) * (w + .2) / n, p0 = P(a, -1.05), p1 = P(a, 1.35); out.push(F.beam([p0[0], y + 2.5, p0[1]], [p1[0], y + 2.02, p1[1]], (w + .2) / n + .005, .03, {mat: 'yeso', tint: i % 2 ? '#efe5cd' : tone, ghost: true})); } const n5 = trae.length; trae.forEach((k, i) => { const q = P(-w / 2 + .5 + i * (w - 1) / (n5 - 1), .55 + (i % 2 ? .05 : -.05)); out.push(...C.put(C.goods(k), {x: q[0], y: y + .99, z: q[1], yaw: yaw + R.between(-.3, .3)})); }); return out; },
    /* Fuente: un vaso hueco donde se entra a pie, su columna y la taza de arriba, que rebosa. */
    fuente: ({x, z, y = 0, r = 2.1}) => { const n = 10, stone = {mat: 'piedra', tint: '#a8a096'}, pale = {mat: 'piedra', tint: '#c4bba9'}; return [...ring(x, z, r, .3, y - .5, y + .5, n, stone), ...ring(x, z, r, .42, y + .5, y + .58, n, pale), F.post(x, y - .6, z, r + .1, .48, {...stone, tint: '#7fa3a0', ink: false}, 10), F.post(x, y - .14, z, .55, .3, stone, 8, .42), F.post(x, y + .16, z, .24, 1.2, pale, 8, .17), F.post(x, y + 1.24, z, .3, .16, stone, 10, .8), ...ring(x, z, .78, .12, y + 1.4, y + 1.54, 10, pale), F.post(x, y + 1.38, z, .8, .05, {...stone, tint: '#7fa3a0', ink: false}, 10), F.post(x, y + 1.4, z, .13, .5, pale, 7, .07), F.rock(x, y + 1.88, z, .13, 'pina', {...pale, ghost: true}, .9, .8)]; },
    /* Pozo: un tiro de piedra que baja hasta el agua del subsuelo, con brocal, garrucha, cubeta y peldaños de fierro por dentro para poder salir. */
    pozo: ({x, z, y = 0, yaw = 0, level = y - 3, deep = 1.9}) => { const P = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; }, A = P(-1, 0), B = P(1, 0), L = P(0, .62), low = level - deep, stone = {mat: 'piedra', tint: '#9a9286'}, iron = {mat: 'madera', tint: '#3b3230', ghost: true}, out = [...ring(x, z, .8, .2, low - .2, y - .1, 10, {...stone, tint: '#746d63', ink: false}), ...ring(x, z, .8, .2, y - .1, y + .66, 10, stone), ...ring(x, z, .8, .3, y + .66, y + .75, 10, {...stone, tint: '#b3aa9c'}), F.post(x, low - .3, z, .85, .3, {...stone, tint: '#4d5a5c'}, 10)];
      out.push(F.box(L[0], low, L[1], .5, y + .5 - low, .06, yaw, {grip: 'escalera', hidden: true, ladder: {at: L, n: [-sin(yaw), 0, -cos(yaw)], y0: low, y1: y + .5, w: .44, rails: .25}})); for (let v = low + .3; v < y + .6; v += .3) { const a = P(-.2, .60), b = P(.2, .60); out.push(F.beam([a[0], v, a[1]], [b[0], v, b[1]], .035, .035, iron)); for (const e of [-.2, .2]) { const c = P(e, .60), d = P(e, .72); out.push(F.beam([c[0], v, c[1]], [d[0], v, d[1]], .035, .035, {...iron, ink: false})); } }
      const lid = []; for (const q of [A, B]) out.push(F.box(q[0], y - .1, q[1], .12, 2.75, .12, yaw, wood)); const a = P(-1.12, 0), b = P(1.12, 0); lid.push(F.beam([a[0], y + 2.3, a[1]], [b[0], y + 2.3, b[1]], .13, .13, {...wood, ghost: true})); for (const k of [-1, 1]) { const p = P(-1.3, k * .42), q = P(1.3, k * .42), e = P(-1.3, 0), f = P(1.3, 0); lid.push(F.solid([[[e[0], y + 2.98, e[1]], [f[0], y + 2.98, f[1]], [P(1.3, k * .85)[0], y + 2.52, P(1.3, k * .85)[1]], [P(-1.3, k * .85)[0], y + 2.52, P(-1.3, k * .85)[1]]], [[e[0], y + 3.06, e[1]], [f[0], y + 3.06, f[1]], [P(1.3, k * .85)[0], y + 2.6, P(1.3, k * .85)[1]], [P(-1.3, k * .85)[0], y + 2.6, P(-1.3, k * .85)[1]]], ...[[0, 1], [1, 2], [2, 3], [3, 0]].map(([i, j]) => { const T = [e, f, P(1.3, k * .85), P(-1.3, k * .85)], h = [2.98, 2.98, 2.52, 2.52]; return [[T[i][0], y + h[i], T[i][1]], [T[j][0], y + h[j], T[j][1]], [T[j][0], y + h[j] + .08, T[j][1]], [T[i][0], y + h[i] + .08, T[i][1]]]; })], {mat: 'teja', tint: '#8a5a3c', ghost: true})); }
      // La garrucha. La soga y la cubeta se mueven: las pone fh-mundo-pozo.
      { const p = P(-.05, 0), q = P(.05, 0); lid.push(F.beam([p[0], y + 2.3, p[1]], [q[0], y + 2.3, q[1]], .25, .25, {...plank, tint: '#7c5533', ghost: true})); } return [...out, ...lid.map(s => Object.assign(s, {lid: true}))]; },
    // Manantial: de entre las peñas sale el agua y se junta en un charco hondo de rodilla.
    manantial: ({x, z, y = 0, r = 1.7, seed = 4}) => { const R = F.dice('manantial' + seed), out = [F.post(x, y - .75, z, r + .15, .25, {mat: 'roca', tint: '#6f8f86', ink: false}, 12)], n = 13; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, back = cos(a) < -.25, s = back ? R.between(.8, 1.25) : R.between(.3, .46); out.push(F.rock(x + sin(a) * (r + s * .35), y - .3, z + cos(a) * (r + s * .35), s, 'm' + seed + i, {mat: 'roca', tint: R.one(['#8f8a80', '#99948a', '#7f7a72'])}, back ? R.between(1, 1.5) : .8)); } out.push(F.box(x, y - .4, z - r + .02, .62, 1.55, .7, 0, {mat: 'roca', tint: '#857f76'}), F.box(x, y + 1.0, z - r + .3, .5, .12, .55, 0, {mat: 'roca', tint: '#6f8f86'})); return out; },
    // Fogón de herrero: brasas a la vista, yunque aparte. El horno de pan es una bóveda con su boca y no lleva yunque.
    fragua: ({x, z, y = 0, yaw = 0, horno = false, sola = false}) => { const at = {x, y, z, yaw}, stone = {mat: 'piedra', tint: '#7f776c'}, [u, v] = F.turned(1.5, .5, yaw); if (horno) return [F.box(x, y - .1, z, 1.5, .95, 1, yaw, stone), F.box(x, y + .85, z, 1.4, .8, .9, yaw, {mat: 'piedra', hidden: true}), ...C.put([C.lathe([[.70, .85, 'muela'], [.68, 1.15], [.5, 1.5], [.22, 1.68], [0, 1.72]], {n: 10, turns: 3, tint: '#c9a58a', ink: [0]}), C.slab(.62, .40, .12, 'muela', {at: [0, .85, .62], tint: '#a88c78'}), C.slab(.40, .28, .10, 'brasas', {at: [0, .86, .64], ink: false})], at)];
      return [F.box(x, y - .1, z, 1.5, .95, 1, yaw, stone), ...C.put([C.slab(1.3, .05, .84, 'brasas', {at: [0, .86, 0], ink: false}), ...[[-.3, .1, .2], [.12, -.12, .26], [.36, .14, .17], [-.08, .2, .15]].map(([a, b, r]) => C.put([C.lathe([[r, 0, 'brasas'], [r * .7, r * .4], [0, r * .52]], {n: 6, turns: 1, smooth: false})], {x: a, y: .90, z: b})).flat(), ...[[0, .46, 1.5, .1], [0, -.46, 1.5, .1]].map(([a, b, w, d]) => C.slab(w, .1, d, 'muela', {at: [a, .85, b], tint: '#8f857a'})), ...[-1, 1].map(m => C.slab(.1, .1, .82, 'muela', {at: [m * .7, .85, 0], tint: '#8f857a'}))], at), ...(sola ? [] : C.things.yunque({x: x + u, y, z: z + v, yaw}))]; },
    // Plantas de los biomas y la casa de campaña. Los juncos no chocan.
    arbusto: ({x, z, y = 0, s = 1, seed = 1, tono = '#5d7d3c'}) => [F.rock(x, y - .15 * s, z, .55 * s, 'arb' + seed, {mat: 'hojas', tint: tono, ghost: true}, 1.1, .8), F.rock(x + .35 * s, y - .1, z + .2 * s, .34 * s, 'arc' + seed, {mat: 'hojas', tint: tono, ghost: true}, 1, .8)],
    cactus: ({x, z, y = 0, h = 2, seed = 1}) => { const m = {mat: 'hojas', tint: '#5f8550'}; return [F.post(x, y - .2, z, .2, h + .2, m, 7, .16), F.beam([x, y + h * .45, z], [x + .45, y + h * .55, z], .16, .16, {...m, ghost: true}), F.post(x + .45, y + h * .5, z, .11, h * .35, {...m, ghost: true}, 6, .09)]; },
    juncos: ({x, z, y = 0, seed = 1}) => { const R = F.dice('juncos' + seed); return Array.from({length: 6}, () => { const a = x + R.between(-.5, .5), b = z + R.between(-.5, .5), h = R.between(.7, 1.3); return F.beam([a, y - .2, b], [a + R.between(-.1, .1), y + h, b + R.between(-.1, .1)], .035, .035, {mat: 'heno', tint: '#a3a05a', ghost: true}); }); },
    tocon: ({x, z, y = 0, r = .28}) => [F.post(x, y - .2, z, r, .55, {mat: 'corteza', tint: '#6b5138'}, 7, r * .9)],
    // Casa de campaña de una persona: dos faldones de lona sobre un caballete, con la entrada hacia +z girado yaw.
    carpa: ({x, z, y = 0, yaw = 0, tono = '#a8895c'}) => { const P = (a, h, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, y + h, z + v]; }, lona = {mat: 'yeso', tint: tono}, palo = {mat: 'corteza', tint: '#5a4030', ghost: true}, out = []; for (const m of [-1, 1]) for (let i = 0; i < 6; i++) { const b = -1.05 + (i + .5) * .35; out.push(F.beam(P(m * .85, .02, b), P(0, 1.25, b), .36, .04, lona)); } for (const b of [-1.12, 1.12]) out.push(F.beam(P(0, -.1, b), P(0, 1.3, b), .06, .06, palo)); out.push(F.beam(P(0, 1.29, -1.18), P(0, 1.29, 1.18), .07, .07, palo)); return out; },
    // Fogata: piedras en ronda, leños en punta y brasas. El brasero es una canasta de hierro con patas; se arrima a un puesto.
    fogata: ({x, z, y = 0, seed = 1}) => { const R = F.dice('fogata' + seed), out = [], n = 9; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + R.between(-.1, .1); out.push(F.rock(x + sin(a) * .56, y - .05, z + cos(a) * .56, R.between(.12, .17), 'fg' + seed + i, {mat: 'roca', tint: R.one(['#7d7870', '#8f8a80', '#6c675f'])}, .8)); } const legs = [0, 1, 2, 3, 4].map(i => { const a = i / 5 * 2 * PI + .3; return F.beam([x + sin(a) * .36, y + .03, z + cos(a) * .36], [x - sin(a) * .04, y + .46, z - cos(a) * .04], .085, .085, {mat: 'corteza', tint: i % 2 ? '#5a4030' : '#3c2c24', ghost: true}); }); return [...out, F.post(x, y - .1, z, .42, .5, {mat: 'piedra', hidden: true}, 8), ...legs, ...C.put([C.lathe([[.40, .03, 'brasas'], [.26, .10], [0, .13]], {n: 9, turns: 2, smooth: false, ink: []})], {x, y, z})]; },
    brasero: ({x, z, y = 0, yaw = 0}) => { const iron = {mat: 'madera', tint: '#3b3230', ghost: true}; return [F.post(x, y - .05, z, .26, .95, {mat: 'piedra', hidden: true}, 8), ...[0, 1, 2].map(i => { const a = yaw + i / 3 * 2 * PI; return F.beam([x + sin(a) * .30, y - .05, z + cos(a) * .30], [x + sin(a) * .16, y + .66, z + cos(a) * .16], .05, .05, iron); }), ...C.put([C.lathe([[.14, .60, 'metal'], [.27, .74], [.31, .90], [.27, .90], [0, .86]], {n: 10, turns: 2, tint: '#6a5f58', smooth: false}), C.lathe([[.27, .87, 'brasas'], [.16, .95], [0, .97]], {n: 9, turns: 2, smooth: false, ink: []})], {x, y, z, yaw})]; },
    // Surcos: camellones de tierra con lo que se sembró. Encima se camina.
    surcos: ({x, z, y = 0, yaw = 0, w = 4, d = 4, siembra = 'col', seed = 1}) => { const R = F.dice('surco' + seed), n = max(1, Math.round(w / .8)), out = [], half = d / 2; for (let i = 0; i < n; i++) { const a = -w / 2 + (i + .5) * w / n, sec = [[-.27, -.05], [-.12, .13], [.12, .13], [.27, -.05]]; for (let k = 0; k < 2; k++) { const z0 = -half + k * half, z1 = z0 + half, A = sec.map(([p, q]) => [a + p, q, z0]), B = sec.map(([p, q]) => [a + p, q, z1]); out.push(C.skin(F.solid([A, B, ...[0, 1, 2].map(j => [A[j], A[j + 1], B[j + 1], B[j]]), [A[3], A[0], B[0], B[3]]], {ghost: true, ink: false}), 'tierra')); }
      if (siembra !== 'nada') for (let k = 0, m = Math.round(d / (siembra === 'trigo' ? .34 : .55)); k < m; k++) { const b = -half + (k + .5) * d / m, s = R.between(.75, 1.15), h = R.between(.55, .78); out.push(...C.put(siembra === 'trigo' ? [C.lathe([[.03, 0, 'heno'], [.10, h * .7], [.13, h], [0, h + .06]], {n: 5, turns: 1})] : siembra === 'calabaza' && k % 3 !== 1 ? [C.lathe([[.17, 0, 'hojas'], [.2, .1], [0, .2]], {n: 6, turns: 1})] : C.goods(siembra), {x: a, y: .11, z: b, yaw: k, size: siembra === 'trigo' ? 1 : s * 1.25})); } } return C.put(out, {x, y, z, yaw}); },
    // Percha de herramientas. Cada una es una pieza aparte para que, si alguien se la lleva, se note.
    herramientas: ({x, z, y = 0, yaw = 0, trae = []}) => { const w = max(.9, trae.length * .3 + .2), at = {x, y, z, yaw}; return [F.box(...(q => [x + q[0], y, z + q[1]])(F.turned(0, 0, yaw)), w, 1.3, .22, yaw, {mat: 'madera', hidden: true}), ...C.put([...[-1, 1].map(m => C.slab(.09, 1.45, .09, 'mango', {at: [m * (w / 2 - .05), 0, -.06], tint: '#a88462'})), C.slab(w, .1, .05, 'mango', {at: [0, 1.12, -.05], tint: '#c9a57c'}), C.slab(w, .1, .05, 'mango', {at: [0, .34, -.05], tint: '#c9a57c'}), C.slab(w, .05, .3, 'mango', {at: [0, .02, .02], tint: '#a88462'})], at), ...trae.flatMap((id, i) => { const l = O.TOOLS[id].make(false), lo = min(...l.map(s => s.lo[1])), h = max(...l.map(s => s.hi[1])) - lo, big = h > .75; return C.put(C.put(C.put(l, {y: -lo, yaw: ['pico', 'guadana', 'hacha', 'hoz', 'martillo', 'azada', 'atizador', 'tenazas'].includes(id) ? PI / 2 : 0}), {tip: big ? -.05 : 0, x: -w / 2 + .25 + i * .3, y: big ? .08 : 1.28 - h, z: big ? .10 : .03}), at).map(s => ({...s, util: id})); })]; },
    altar: ({x, z, y = 0, yaw = 0}) => [F.box(x, y, z, 2, .95, .8, yaw, {mat: 'piedra', tint: '#c9c0b0'}), F.box(x, y + .95, z, 2.2, .08, .95, yaw, {mat: 'yeso', tint: '#efe6cf'}), ...[-.8, .8].map(m => { const [u, v] = F.turned(m, 0, yaw); return F.post(x + u, y + 1.03, z + v, .04, .3, {mat: 'yeso', tint: '#ffe9b0', ghost: true}, 6); })],
    velas: ({x, z, y = 0}) => { const iron = {mat: 'madera', tint: '#3b3230', ghost: true}; return [F.post(x, y, z, .16, .05, iron, 8), F.post(x, y + .05, z, .03, 1.15, iron, 6), F.box(x, y + 1.18, z, .62, .03, .08, 0, iron), ...[-.26, 0, .26].map((q, i) => F.post(x + q, y + 1.21, z, .026, .12 + (i % 2) * .05, {mat: 'yeso', tint: '#ffe9b0', ghost: true}, 6))]; },
    // Muelle y puente: tablas con sus pilotes hasta el fondo.
    muelle: ({x, z, y = 0, w = 2.6, d = 8, yaw = 0, down = 4, rail = false}) => { const P = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; }, out = [F.box(x, y - .16, z, w, .16, d, yaw, plank)], n = max(1, Math.round(d / 3)); for (let i = 0; i <= n; i++) for (const m of [-1, 1]) { const q = P(m * (w / 2 - .12), -d / 2 + .15 + i * (d - .3) / n); out.push(F.post(q[0], y - down, q[1], .11, down + (rail ? 1 : .35), wood, 6)); } if (rail) for (const m of [-1, 1]) { const a = P(m * (w / 2 - .12), -d / 2 + .1), b = P(m * (w / 2 - .12), d / 2 - .1); for (const h of [.5, .95]) out.push(F.beam([a[0], y + h, a[1]], [b[0], y + h, b[1]], .07, .1, wood)); } return out; },
    /* Muralla con adarve: se camina por arriba y el pretil protege por fuera (lado +n, a la izquierda de a→b). Sillares bien juntos: casi no hay de dónde agarrarse.
       Por fuera, talud, contrafuertes, saeteras y matacanes; por dentro, pilastras y una cornisa. */
    muralla: ({a, b, y = 0, h = 5, t = 2, crown = 1, out: face = 1, plain = false}) => {
      const L = hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [d[1] * face, -d[0] * face], yaw = Math.atan2(d[0], d[1]) - PI / 2, stone = {mat: 'piedra', tint: '#9d958a'}, trim = {mat: 'piedra', tint: '#b3aa9c'}, slot = {mat: 'yeso', tint: '#2a2622', ghost: true}, list = [], put = (u, k, y0, w, hh, dd, more) => list.push(F.box(a[0] + d[0] * u + n[0] * k, y0, a[1] + d[1] * u + n[1] * k, w, hh, dd, yaw, more)), kk = max(1, Math.ceil(L / 12)), T = t / 2;
      if (h > 0) for (let i = 0; i < kk; i++) put((i + .5) / kk * L, 0, y - 1, L / kk + .004, h + 1, t, {...stone, grip: 'liso', ink: false});
      if (h > 0 && !plain) { const F2 = (k0, k1, y0, y1) => { const q = (u, k, v) => [a[0] + d[0] * u + n[0] * k, v, a[1] + d[1] * u + n[1] * k]; list.push(F.solid([[q(0, k0, y0), q(L, k0, y0), q(L, k1, y0), q(0, k1, y0)], [q(0, k1, y0), q(L, k1, y0), q(L, k0, y1), q(0, k0, y1)], [q(0, k0, y0), q(L, k0, y0), q(L, k0, y1), q(0, k0, y1)], [q(0, k0, y0), q(0, k1, y0), q(0, k0, y1)], [q(L, k0, y0), q(L, k1, y0), q(L, k0, y1)]], {...stone, tint: '#8f877c'})); }; F2(T - .02, T + .5, y - 1, y + 1.5); put(L / 2, -T - .06, y + h - .34, L, .3, .16, trim); put(L / 2, T + .08, y + h - .34, L, .3, .2, trim);
        const m = max(1, Math.round(L / 7.3)); for (let i = 0; i < m; i++) { const u = (i + .5) / m * L; put(u, -T - .11, y - .3, .62, h - .02, .24, {...stone, tint: '#a8a094'}); if (i % 2 === 0) { put(u, T + .3, y - .8, 1.1, h * .74 + .8, .66, {...stone, tint: '#a8a094'}); put(u, T + .22, y + h * .74, .86, .3, .46, trim); } const v = u + L / m / 2; if (v < L - 1) { put(v, T + .012, y + 2.7, .13, 1.15, .06, slot); put(v, T + .02, y + 2.62, .5, .08, .14, trim); } } }
      if (crown) { const m = Math.round(L / 2.2), q = T - .17, plainStone = {...stone}; for (let i = 0; i < m; i++) { const u = (i + .5) / m * L; put(u, q, y + h, L / m + .004, .55, .34, {...plainStone, ink: false}); put(u, q, y + h + .55, L / m * .55, .6, .34, plainStone); put(u, q, y + h + 1.15, L / m * .55 + .1, .09, .44, trim); if (h > 0) for (const e of [-.25, .25]) put(u + e * L / m * 2 * .5, T + .1, y + h - .62, .2, .33, .3, {...trim, ghost: true}); } put(L / 2, q, y + h + .53, L, .07, .42, {...trim, ghost: true}); } return list; },
    // Torre redonda: arranque en talud, corona volada con almenas y, si se quiere, capirote de teja con su bandera.
    torre: ({x, z, y = 0, r = 2.6, h = 8, roof = null, flag = '#a8412f', n = 12}) => { const stone = {mat: 'piedra', tint: '#968e83'}, trim = {mat: 'piedra', tint: '#b3aa9c'}, slot = {mat: 'yeso', tint: '#2a2622', ghost: true}, out = [F.post(x, y - 1, z, r + .55, 2.6, {...stone, tint: '#8a8277'}, n, r + .02), F.post(x, y + 1.4, z, r, h - 1.45, {...stone, ink: false}, n), F.post(x, y + h * .52, z, r + .1, .22, trim, n), F.post(x, y + h - .7, z, r + .03, .69, trim, n, r + .41), F.post(x, y + h, z, r + .42, .3, stone, n)], step = 2 * PI / n, R = r + .27; for (let i = 0; i < n; i++) { const a = (i + .5) * step, l = 2 * R * Math.tan(step / 2) + .04; out.push(F.box(x + cos(a) * R, y + h + .3, z + sin(a) * R, l, .5, .3, PI / 2 - a, {...stone, ink: false})); if (i % 2) out.push(F.box(x + cos(a) * R, y + h + .8, z + sin(a) * R, l * .82, .62, .3, PI / 2 - a, stone)); if (i % 3 === 0) for (const v of [h * .3, h * .7]) out.push(F.box(x + cos(a) * (r * Math.cos(step / 2) + .01), y + v, z + sin(a) * (r * Math.cos(step / 2) + .01), .13, 1, .05, PI / 2 - a, slot)); }
      if (roof) { const y1 = y + h + 1.42; for (let i = 1; i < n; i += 2) { const a = (i + .5) * step; out.push(F.box(x + cos(a) * R, y1, z + sin(a) * R, .16, .75, .16, PI / 2 - a, {...wood, tint: '#6d4a30'})); } out.push(F.post(x, y1 + .7, z, r + .85, 4.2, {mat: 'teja', tint: roof}, n, .06), F.post(x, y1 + 4.8, z, .035, 1.5, {...wood, tint: '#3b3230', ghost: true}, 5)); out.push(F.box(x + .5, y1 + 5.6, z, .95, .55, .03, 0, {mat: 'yeso', tint: flag, ghost: true})); } return out; },
    // Campanario: tres cuerpos que se angostan, la campana a la vista y una aguja.
    campanario: ({x, z, y = 0, yaw = 0, w = 3.5, h = 11, roof = '#5f6470'}) => { const P = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; }, stone = {mat: 'piedra', tint: '#c4bba9'}, trim = {mat: 'piedra', tint: '#ddd4c2'}, slot = {mat: 'yeso', tint: '#2f3a44', ghost: true}, h1 = h * .42, h2 = h * .34, h3 = h - h1 - h2, w2 = w - .35, bx = (a, b, y0, ww, hh, dd, m) => { const p = P(a, b); return F.box(p[0], y0, p[1], ww, hh, dd, yaw, m); }, out = [bx(0, 0, y - .8, w + .3, 1.5, w + .3, {...stone, tint: '#a89f8f'}), bx(0, 0, y + .7, w, h1 - .7, w, stone), bx(0, 0, y + h1, w + .22, .24, w + .22, trim), bx(0, 0, y + h1 + .24, w2, h2 - .24, w2, stone), bx(0, 0, y + h1 + h2, w2 + .26, .26, w2 + .26, trim)], y3 = y + h1 + h2 + .26, k = w2 / 2 - .3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(bx(a * k, b * k, y3, .6, h3 - .26, .6, stone)); out.push(bx(0, 0, y + h - .34, w2 + .02, .36, w2 + .02, stone), bx(0, 0, y + h + .02, w2 + .4, .22, w2 + .4, trim)); for (const [a, b, q] of [[0, 1, 0], [0, -1, 0], [1, 0, 1], [-1, 0, 1]]) { const m = w / 2 + .012, m2 = w2 / 2 + .012; out.push(bx(a * m, b * m, y + h1 * .52, q ? .05 : .3, 1.5, q ? .3 : .05, slot), bx(a * m2, b * m2, y + h1 + h2 * .35, q ? .05 : .55, 1.6, q ? .55 : .05, slot), bx(a * (m2 + .02), b * (m2 + .02), y + h1 + h2 * .35 + 1.6, q ? .12 : .8, .16, q ? .8 : .12, trim)); }
      const p0 = P(0, 0); out.push(F.post(p0[0], y3 + h3 * .30, p0[1], .5, .62, {mat: 'madera', tint: '#a8873a', ghost: true}, 10, .26), F.post(p0[0], y3 + h3 * .30 + .62, p0[1], .05, h3 * .34, {mat: 'madera', tint: '#3b3230', ghost: true}, 5)); const s = w2 / 2 + .3, base = [[-s, -s], [s, -s], [s, s], [-s, s]].map(v => P(...v)), y4 = y + h + .24, tip = [[-.05, -.05], [.05, -.05], [.05, .05], [-.05, .05]].map(v => P(...v)), H = h * .5, A = base.map(v => [v[0], y4, v[1]]), B = tip.map(v => [v[0], y4 + H, v[1]]); out.push(F.solid([A, B, ...A.map((_, i) => { const j = (i + 1) % 4; return [A[i], A[j], B[j], B[i]]; })], {mat: 'teja', tint: roof})); for (const [i, m] of [-.16, 0, .16].entries()) { const q = P(m, 0); out.push(F.post(q[0], y4 + H - .05, q[1], .07, i === 1 ? .75 : .5, {mat: 'yeso', tint: '#ffc65a', ghost: true}, 6, .01)); } return out; },
    // La puerta de la ciudad: arco, rastrillo a medio subir y dos hojas abiertas contra el paso.
    porton: ({x, z, y = 0, w = 6, h = 5, t = 2}) => { const stone = {mat: 'piedra', tint: '#a8a094'}, trim = {mat: 'piedra', tint: '#b3aa9c'}, iron = {mat: 'madera', tint: '#3b3230', ghost: true}, out = [], n = 9, rise = 1.25, y0 = h - 2.2, arc = u => y + y0 + rise * Math.sqrt(max(0, 1 - (2 * u / w) ** 2)); for (let i = 0; i < n; i++) { const a = -w / 2 + i / n * w, b = a + w / n, A = min(arc(a), arc(b)), q = (u, v, k) => [u, v, z + k * (t / 2 + .003)]; const f = k => [q(a, arc(a), k), q(b, arc(b), k), q(b, y + h, k), q(a, y + h, k)]; const p = f(-1), r = f(1); out.push(F.solid([p, r, ...p.map((_, i) => { const j = (i + 1) % 4; return [p[i], p[j], r[j], r[i]]; })], {...stone, ink: false})); for (const k of [-1, 1]) { const m = 1.0, c = v => { const s = (2 * v / w), l = hypot(s, .7); return [v + s / l * .42 * m, arc(v) + .42 * m * .9]; }, g = [[a, arc(a)], [b, arc(b)], c(b), c(a)], G = g.map(v => q(v[0], v[1], k * 1.0)), H = g.map(v => [v[0], v[1], z + k * (t / 2 + .13)]); out.push(F.solid([G, H, ...G.map((_, i) => { const j = (i + 1) % 4; return [G[i], G[j], H[j], H[i]]; })], {...trim, ghost: true})); } }
      for (let i = 0; i < 11; i++) { const u = -w / 2 + .3 + i * (w - .6) / 10, b = y + y0 - .05; out.push(F.box(x + u, b, z - t * .28, .09, max(.2, arc(u) - b), .09, 0, iron), F.post(x + u, b - .22, z - t * .28, .01, .22, iron, 4, .06)); } for (const v of [.35, .85]) out.push(F.box(x, y + y0 + v - .1, z - t * .28 + .02, w * (v < .5 ? .98 : .82), .08, .06, 0, iron)); for (const m of [-1, 1]) { const px = x + m * (w / 2 - .1); out.push(F.box(px, y + .05, z + t / 2 + 1.45, .14, y0 - .1, 2.7, 0, {mat: 'tabla', tint: '#7d5632'})); for (const v of [.6, 2.1]) out.push(F.box(px - m * .08, y + v, z + t / 2 + 1.45, .03, .12, 2.5, 0, iron)); } return out; },
    lancha: ({x, z, y = 0, yaw = 0, l = 3.4}) => { const P = (a, b) => { const [u, v] = F.turned(a, b, yaw); return [x + u, z + v]; }, k = {...plank, tint: '#7d5632'}, out = [F.box(x, y - .18, z, 1.05, .08, l * .8, yaw, k)]; for (const m of [-1, 1]) { const a = P(m * .56, -l * .4), b = P(m * .56, l * .4), c = P(0, l * .5 + .15), e = P(0, -l * .5); out.push(F.beam([a[0], y + .04, a[1]], [b[0], y + .04, b[1]], .07, .42, k), F.beam([b[0], y + .06, b[1]], [c[0], y + .12, c[1]], .07, .42, k), F.beam([a[0], y + .04, a[1]], [e[0], y + .08, e[1]], .07, .42, k)); } for (const q of [-.6, .5]) { const v = P(0, q); out.push(F.box(v[0], y + .08, v[1], 1.05, .05, .24, yaw, {...plank, ghost: true})); } return out; },
    beam: ({a, b, w = .24, h = .2, over = .04, ground}) => { const e = p => p.length > 2 ? p : [p[0], ground(p[0], p[1]).y + over, p[1]]; return [F.beam(e(a), e(b), w, h, wood)]; }
  };

  // Los muebles con forma propia (fh-mundo-muebles) toman el lugar de los sencillos; chocan igual. Un árbol de tierra fría es un pino: {kind: 'tree', tipo: 'pino'}.
  { const {estante, fragua, tree} = things; Object.assign(things, M.things, B.things, K.oficios.cosas, {estante: o => [...estante(o), ...M.shelf(o)], fragua: o => o.horno ? fragua(o) : [...fragua(o), ...M.forge(o)], tree: o => o.tipo === 'pino' ? M.things.pino(o) : tree(o)}); }

  /* Dónde se sienta o se acuesta uno en cada mueble: at (cadera), y (piso), h (altura del asiento), yaw (hacia dónde mira; en la cama, de la cabeza a los pies). */
  function seatsOf(o) {
    const at = (a, b) => { const [u, v] = F.turned(a, b, o.yaw || 0); return [o.x + u, o.z + v]; }, seat = (a, b, h, kind, more) => ({kind, at: at(a, b), y: o.y || 0, h, yaw: o.yaw || 0, by: null, group: o.group || null, ...more});
    if (o.kind === 'stool') return [seat(0, 0, .45, 'sienta')]; if (['banca', 'banco'].includes(o.kind)) { const n = max(1, floor((o.w || 1.5) / .72)); return Array.from({length: n}, (_, i) => seat(((i + .5) / n - .5) * (o.w || 1.5), 0, .45, 'sienta')); } if (o.kind === 'cama') return [seat(0, .02, .46, 'acuesta', {half: (o.w || .95) / 2})]; return [];
  }

  /* Dónde se enseña la mercancía: cada lugar (slot) tiene un producto y hasta tres piezas. at: el centro; yaw: hacia dónde da. */
  function slotsOf(o) {
    const l = o.vende; if (!l) return []; const n = l.length, w = o.w || {estante: 1.6, puesto: 2.8, mostrador: 2.4}[o.kind] || 2, y = o.y || 0, P = (a, b) => { const [u, v] = F.turned(a, b, o.yaw || 0); return [o.x + u, o.z + v]; }, h = o.h || 1.9;
    return l.map((good, i) => { const edge = o.kind === 'puesto' ? .5 : .28, a = n > 1 ? -w / 2 + edge + i * (w - edge * 2) / (n - 1) : 0, b = o.kind === 'puesto' ? .55 : 0, c = P(a, b), top = o.kind === 'estante' ? null : o.kind === 'mesa_venta' ? .765 : .99; return {shop: o.tienda, good, kind: o.kind, at: c, y, yaw: o.yaw || 0, units: top === null ? [1, 2, 0].map(k => [c[0], y + .165 + k * (h - .2) / 3.4, c[1]]) : [[c[0], y + top, c[1]]]}; });
  }
  // La despensa de una casa: tres repisas de cuatro lugares y, bajo la de arriba, lo que se cuelga.
  function larderOf(o) { const w = o.w || 1.6, h = o.h || 1.9, y = o.y || 0, P = (a, b) => { const [u, v] = F.turned(a, b, o.yaw || 0); return [o.x + u, o.z + v]; }, row = (k, dy) => [0, 1, 2, 3].map(i => { const p = P(-w / 2 + .24 + i * (w - .48) / 3, 0); return [p[0], y + dy + .12 + k * (h - .2) / 3.4, p[1]]; }); return {at: [o.x, o.z], y, yaw: o.yaw || 0, arriba: row(2, .045), medio: row(1, .045), abajo: row(0, .045), cuelga: row(3, 0)}; }

  // El farol en sí: base, vidrio y tapa. Es adorno; la luz va aparte, en place.lamps.
  function lantern(x, y, z, yaw = 0) { const iron = {mat: 'madera', tint: '#3b3230', ghost: true}; return [F.box(x, y - .13, z, .17, .03, .17, yaw, iron), F.box(x, y - .10, z, .12, .19, .12, yaw, {mat: 'yeso', tint: '#ffd98a', ghost: true}), F.box(x, y + .09, z, .19, .04, .19, yaw, iron), F.box(x, y + .13, z, .03, .13, .03, yaw, iron)]; }
  // Cada casa tiene un farol junto a cada puerta y una lámpara adentro.
  function hangLamps(h, item, light) {
    const add = (list, p, wall, more) => { list.push(...lantern(...p, h.yaw)); if (wall) list.push(F.beam([wall[0], p[1] + .24, wall[1]], [p[0], p[1] + .24, p[2]], .04, .04, {mat: 'madera', tint: '#3b3230', ghost: true})); else list.push(F.beam([p[0], p[1] + .24, p[2]], [p[0], p[1] - 2.05 + h.high, p[2]], .022, .022, {mat: 'madera', tint: '#3b3230', ghost: true, ink: false})); /* cuelga del techo */ light(p, more); };
    for (const v of h.leaves) if (!v.inner) { const s = (v.hinge[0] + v.dir[0] * v.w / 2 - h.center[0]) * -v.dir[1] + (v.hinge[1] + v.dir[1] * v.w / 2 - h.center[1]) * v.dir[0] > 0 ? 1 : -1, n = [-v.dir[1] * s, v.dir[0] * s], a = [v.hinge[0] - v.dir[0] * .42, v.hinge[1] - v.dir[1] * .42]; add(h.part.shell, [a[0] + n[0] * .36, h.y + 1.95, a[1] + n[1] * .36], a); }
    for (let f = 0; f < h.floors; f++) { const [u, v] = F.turned(h.half[0] * .25, -h.half[1] * .1, h.yaw); add(h.part.inside, [h.center[0] + u, h.y + f * h.high + 2.05, h.center[1] + v], null, {house: h, short: .75}); }
    for (const p of h.glows) add(h.part.inside, p, null, {house: h, short: .6});
  }
  // El punto más alto del suelo bajo una casa: el piso va encima, para que no asome el pasto.
  function loAlto({x, z, yaw = 0, w = 7, d = 6}, land) { let hi = -Infinity; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const [u, v] = F.turned((i / 4 - .5) * w, (j / 4 - .5) * d, yaw), g = land.ground(x + u, z + v).y; if (Number.isFinite(g)) hi = max(hi, g); } return hi; }
  // Una casa en terreno disparejo: hasta dónde baja el pie y de dónde arrancan los peldaños.
  function enSuelo({x, z, yaw = 0, w = 7, d = 6, hondo = 0, aire}, y, land) { if (aire) return {}; let lo = y; for (const a of [-.5, 0, .5]) for (const b of [-.5, 0, .5]) { const [u, v] = F.turned(a * w, b * d, yaw), g = land.ground(x + u, z + v).y; if (Number.isFinite(g)) lo = min(lo, g); } return {hondo: max(hondo, y - lo > .55 ? y - lo + .25 : 0), baja: (x, z) => land.ground(x, z).y}; }
  /* Junta un lugar: things [{kind, ...}] en cualquier posición. Cada cosa sin y se posa en el terreno. */
  function place(spec, options) {
    const animals=[], stores = [], slots = [], homes = [], moviles = [], usos = [], land = terrain(spec.land), holes = [], pools = [], falls = [], canals = [], ground = (x, z) => { for (const h of holes) if (abs(x - h.x) < h.r && abs(z - h.z) < h.r && hypot(x - h.x, z - h.z) < h.r) return {y: h.y, n: [0, 1, 0]}; return land.ground(x, z); }, space = F.space({ground}), groups = [], houses = [], seats = [], spots = {...(spec.spots || {})}, grass = [], lamps = [], hearths = [], racks = [], plots = [], works = [], light = (p, more) => lamps.push({p, tone: [1, .62, .27], on: false, bright: 15 * .3048, dim: 45 * .3048, house: null, ...more}); let serial = 0;
    const opted=(spec.things||[]).filter(item=>item.adaptiveThreshold!==undefined),adaptiveProfiles=[];
    let adaptiveAPI=null,rawY=null,rawTone=null,adaptiveBuilder=null,activeItem=null;
    const admitted=(phase,item,request,native)=>options?.authorizeThreshold?.({phase,spec,item,request,land,native})===true;
    if(opted.length){
      if(typeof options?.authorizeThreshold!=="function"||opted.some(i=>i.kind!=="casa"||typeof i.id!=="string"||!i.id||spec.things.filter(t=>t.id===i.id).length!==1))throw new RangeError("raw threshold host admission");
      adaptiveAPI=typeof module==="object"&&module.exports?require("./fh-mundo-native-raw-threshold"):globalThis.FHMundoNativeRawThreshold;
      if(!adaptiveAPI?.build||!adaptiveAPI?.verify)throw new RangeError("raw threshold native helper unavailable");
      rawY=land.Y.slice();rawTone=land.tone.slice();
      adaptiveBuilder=args=>{const item=activeItem;if(!item||args.request!==item.adaptiveThreshold||!admitted("prepare",item,args.request))throw new RangeError("raw threshold host denied");const p=adaptiveAPI.build({...args,item,land,spec,certifyDryDisk});adaptiveProfiles.push(p);return p.solids;};trustedRawThresholdBuilders.add(adaptiveBuilder);
    }
    function thresholdTerrain(x, y, z, yaw, w, d) {
      const halo = land.step * (abs(cos(yaw)) + abs(sin(yaw)));
      const mark = spec.land?.marks?.find(m => m.kind === 'llano' && m.x === x && m.z === z &&
        (m.yaw === undefined ? 0 : m.yaw) === yaw && Number.isFinite(m.y) && abs(m.y - (y - .1)) <= 1e-6 &&
        Number.isFinite(m.w) && Number.isFinite(m.d) && m.w >= w + .16 + 2 * halo && m.d >= d + .16 + 2 * halo);
      if (spec.land?.regionalRelief === undefined || !mark) throw new RangeError('thresholdSupports requiere un llano regional que cubra la casa y su halo');
      return (px, pz) => {
        if (!Number.isFinite(px) || !Number.isFinite(pz) || abs(px) > land.half || abs(pz) > land.half)
          throw new RangeError('Umbral fuera del sector');
        const groundY = land.ground(px, pz).y;
        if (!Number.isFinite(groundY) || land.water(px, pz) !== -Infinity) throw new RangeError('Terreno de umbral inválido o mojado');
        return groundY;
      };
    }
    for (const item of spec.things || []) {
      if (item.kind === 'casa') { activeItem=item; const y = item.y ?? max(land.ground(item.x, item.z).y + .1, item.traje ? loAlto(item, land) + .03 : -Infinity), commercial = !!item.id && (!!spec.shops?.[item.id] || spec.people?.some(p => p.shop === item.id || p.staff === item.id)), privateWindows = !!item.id && !/templo|capilla|iglesia|cuartel|castillo/.test(item.id) && !item.rooms?.length && !commercial && (spec.people?.some(p => p.home === item.id) || spec.city && item.furnish?.some(f => f.kind === "cama")) && !spec.people?.some(p => p.watch && p.home === item.id), h = house({...item, y, ...(item.traje && enSuelo(item, y, land)), privateWindows: privateWindows || commercial}, thresholdTerrain, adaptiveBuilder); h.privateWindows = privateWindows; h.commercial = commercial; h.id = item.id || null; h.name = item.name; houses.push(h); for (const q of h.moviles) moviles.push({...q, id: h.id}); for (const q of h.usos) usos.push({...q, id: h.id}); for (const v of h.seats) seats.push(Object.assign(v, {house: h})); stores.push(...h.stores); for (const s of h.slots) slots.push(Object.assign(s, {house: h})); if (h.keep.vat) homes.push({id: h.id, house: h, ...h.keep}); for (const k in h.spots) spots[k] = h.spots[k]; for (const q of h.hearths) hearths.push(q.r ? Object.assign(q, {house: h}) : q); hangLamps(h, item, light); space.add(h.colliders); for (const v of h.leaves) space.doors.push(Object.assign(G.create(space, v), {house: h, room: v.room || null})); for (const k in h.part) if (h.part[k].length) { space.add(h.part[k]); groups.push({id: 'casa' + serial + k, list: h.part[k], house: h, part: k}); } serial++; continue; }
      if (item.kind === 'pasto') { grass.push(item); continue; }
      if (item.kind === 'puerta') { const [u, v] = F.turned(1, 0, item.yaw || 0), w = item.w || 1.1; space.doors.push(G.create(space, {...item, hinge: [item.x - u * w / 2, item.z - v * w / 2], dir: [u, v], y: item.y ?? land.ground(item.x, item.z).y})); continue; }
      // Canal: una zanja angosta de piedra a ras del suelo; el agua se ve, y encima se camina.
      if (item.kind === 'canal') { const w = item.w || .4, pts = []; for (let i = 0; i + 1 < item.points.length; i++) { const [a, b] = item.points[i], [c, d] = item.points[i + 1], n = max(1, Math.round(hypot(c - a, d - b) / .5)); for (let k = i ? 1 : 0; k <= n; k++) { const x = a + (c - a) * k / n, z = b + (d - b) * k / n, y = land.ground(x, z).y + .035; if (item.to !== undefined && pts.length && pts[pts.length - 1][1] <= item.to) continue; pts.push([x, item.to !== undefined ? max(item.to, y) : y, z]); } } canals.push({points: pts, w, speed: item.speed || .9}); const list = [], stone = {mat: 'piedra', tint: '#8f877c', ghost: true, ink: false}; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], l = hypot(b[0] - a[0], b[2] - a[2]), m = [-(b[2] - a[2]) / l * (w / 2 + .07), (b[0] - a[0]) / l * (w / 2 + .07)]; if (item.to !== undefined && a[1] <= item.to + .001) break; for (const k of [-1, 1]) list.push(F.beam([a[0] + m[0] * k, a[1], a[2] + m[1] * k], [b[0] + m[0] * k, b[1], b[2] + m[1] * k], .15, .07, {...stone, tint: i % 3 ? '#8f877c' : '#a49c90'})); if (list.length > 30 || i + 2 === pts.length) { groups.push({id: 'canal' + serial++, list: list.splice(0), house: null, part: null}); } } if (list.length) groups.push({id: 'canal' + serial++, list, house: null, part: null}); continue; }
      if(item.kind==='caballo'){
        const y=item.y??land.ground(item.x,item.z).y,horse={...item,y,yaw:item.yaw||0,id:item.id||'caballo'+serial++};
        horse.solids=C.put(C.horseRig({tint:horse.tint,detail:false}).body.filter(s=>!s.ghost),horse);space.add(horse.solids);animals.push(horse);continue;
      }
      const make = things[item.kind]; if (!make) throw Error('LUGAR_COSA_DESCONOCIDA: ' + item.kind); const y = item.y ?? (item.x !== undefined && !item.points && !item.a && !['tree', 'rocks'].includes(item.kind) ? land.ground(item.x, item.z).y : item.y), wet = watersOf(item, y, land.rivers), tag = item.kind + serial, list = make({...item, y, ground: land.ground, ...wet?.make}); if (wet) { if (wet.hole) holes.push(wet.hole); pools.push(...wet.pools); falls.push(...(wet.falls || []).map(f => ({...f, of: tag}))); } seats.push(...seatsOf({...item, y})); slots.push(...slotsOf({...item, y})); if (KEEPS.test(item.kind)) stores.push({kind: item.kind, x: item.x, y, z: item.z, yaw: item.yaw || 0}); if (item.kind === 'farol') { const [u, v] = F.turned(0, .5, item.yaw || 0); light([item.x + u, y + (item.h || 2.5) - .34, item.z + v]); } { const q = Q.of(item, y); if (q) { hearths.push(q); if (q.flame) light([item.x, y + q.y + .35, item.z], {fire: true, on: true, bright: q.flame * 8, dim: q.flame * 19}); } } if (item.kind === 'surcos') plots.push({w: 4, d: 4, ...item, y}); if (['heno', 'tocon', 'yunque', 'fragua', 'tree', 'crag', 'rocks'].includes(item.kind) && !item.horno) { const [u, v] = item.kind === 'fragua' ? F.turned(1.5, .5, item.yaw || 0) : [0, 0]; if (item.kind === 'rocks') for (const s of list) if (s.hi[1] - s.lo[1] > .35) works.push({kind: 'rocks', x: (s.lo[0] + s.hi[0]) / 2, y: s.lo[1], z: (s.lo[2] + s.hi[2]) / 2, r: (s.hi[0] - s.lo[0]) / 2}); if (item.kind !== 'rocks') works.push({kind: item.kind, x: item.x + u, y, z: item.z + v, r: item.kind === 'heno' ? item.r || .9 : item.kind === 'crag' ? (item.d || 4) / 2 + .6 : .35}); } space.add(list); if (item.kind === 'herramientas') { const id = 'percha' + serial; racks.push({id, x: item.x, y, z: item.z, yaw: item.yaw || 0, holds: item.trae || []}); for (const t of new Set(item.trae || [])) groups.push({id: id + ':' + t, list: list.filter(s => s.util === t), house: null, part: null}); } if (item.kind === 'herramientas') list.splice(0, list.length, ...list.filter(s => !s.util)); const lid = list.filter(s => s.lid); groups.push({id: item.kind + serial++, list: lid.length ? list.filter(s => !s.lid) : list, house: null, part: null}); if (lid.length) groups.push({id: 'tapa' + serial++, list: lid, house: null, part: null, over: wet?.hole || null});
    }
    for (const g of groups) { g.lo = [1e9, 1e9, 1e9]; g.hi = [-1e9, -1e9, -1e9]; for (const s of g.list) for (let k = 0; k < 3; k++) { g.lo[k] = min(g.lo[k], s.lo[k]); g.hi[k] = max(g.hi[k], s.hi[k]); } }
    const wells = pools.filter(w => !w.dry); space.water = (x, z) => W.inside(wells, x, z)?.level ?? land.water(x, z); space.flow = land.flow; space.seats = seats; for (const k in spots) { const s = spots[k]; if (s.y === undefined) s.y = space.floorAt(...s.at, land.ground(...s.at).y + 5.5, q => !q.ghost && !q.hidden).y; }
    const deep = (x, z) => { let h = 0; for (const g of grass) { const d = hypot(x - g.x, z - g.z); if (d < g.r) h = max(h, g.h || 1.1); } return h; };
    // El hueco de una cueva cuenta como bajo techo: a oscuras, sin lluvia y con la loma recortada para verse adentro.
    const caves = (spec.things || []).filter(t => t.kind === 'cueva').map(t => { const s = t.s || 2.6, y = t.y ?? land.ground(t.x, t.z).y, I = t.cells.map(c => c[0]), J = t.cells.map(c => c[1]), m = [(min(...I) + max(...I) + 1) / 2 * s, (min(...J) + max(...J) + 1) / 2 * s], [u, v] = F.turned(...m, t.yaw || 0), mouth = max(...J); return {id: t.id || null, name: t.name || 'Cueva', cave: true, center: [t.x + u, t.z + v], half: [(max(...I) - min(...I) + 1) / 2 * s + 2, (mouth - min(...J) + 1) / 2 * s], yaw: t.yaw || 0, y, high: 2.95, floors: 1, vuelo: 0, ridge: y + 5, rooms: [], seats: [], stores: [], slots: [], holds: (x, z) => { const [a, b] = F.turned(x - t.x, z - t.z, -(t.yaw || 0)), i = Math.floor(a / s), j = Math.floor(b / s); return j < mouth && t.cells.some(c => c[0] === i && c[1] === j); }}; });
    const hollow = (spec.things || []).find(t => t.kind === 'caverna'); if (hollow) { const t = hollow, cells = new Set(spec.things.filter(o => o.kind === 'caverna').flatMap(o => o.cells.map(c => c.i + ',' + c.j))), levels = spec.cave?.levels || 1; caves.push({id: spec.id || null, name: spec.name || 'Cueva', cave: true, center: [0, 0], half: [land.half, land.half], yaw: 0, y: t.y || 0, high: spec.cave?.high || 2.9, floors: 1, vuelo: 0, ridge: (t.y || 0) + (spec.cave?.high || 2.9 * levels) + 1, rooms: [], seats: [], stores: [], slots: [], holds: (x, z) => cells.has(Math.floor((x - t.x) / t.s) + ',' + Math.floor((z - t.z) / t.s))}); }
    // El drenaje entero cuenta como cueva y su techo va con quien camina: sube y baja con los túneles.
    if (spec.cave?.drenaje) caves.push({id: spec.id, name: spec.name, cave: true, drenaje: true, center: [0, 0], half: [land.half, land.half], yaw: 0, y: 0, high: 3, floors: 1, vuelo: 0, ridge: 1e3, rooms: [], seats: [], stores: [], slots: [], holds: () => true});
    const within = (x, z, y = 0) => caves.find(h => h.drenaje && (h.y = Math.floor(y * 4) / 4 - .5, true) || y > h.y - .5 && y < h.y + h.high * h.floors && h.holds(x, z)) || houses.find(h => { const [a, b] = F.turned(x - h.center[0], z - h.center[1], -h.yaw); return abs(a) < h.half[0] && b > -h.half[1] && b < h.half[1] + (y > h.y + h.high - .2 ? h.vuelo : 0) && y > h.y - .5 && y < h.ridge; }) || null;
    // Los letreros antiguos conservan sus destinos de viaje. Asignar los de
    // fachada a su edificio para anunciarlo al cruzar la puerta.
    const signs = spec.signs || [], assigned = new Set(), buildingNames = new Map();
    const distanceToHouse = (h, x, z) => {
      const [a, b] = F.turned(x - h.center[0], z - h.center[1], -h.yaw);
      return hypot(max(0, abs(a) - h.half[0]), max(0, abs(b) - h.half[1]));
    };
    for (const h of houses) {
      const shop = spec.shops?.[h.id];
      const front = spots[h.id]?.at;
      let sign = null, best = 5;
      for (const row of signs) {
        const [, x, z, target] = row;
        const gap = distanceToHouse(h, x, z);
        const belongs = spec.localPlan
          ? front && hypot(x - front[0], z - front[1]) < .01
          : target && distanceToHouse(h, ...target) === 0;
        if (belongs && gap < best) { sign = row; best = gap; }
      }
      if (sign) assigned.add(sign);
      const title = h.name || shop?.name || sign?.[0];
      if (title) buildingNames.set(h, {title});
    }
    const plan = spec.localPlan, districtContains = globalThis.FHMundoAsentamiento?.contains;
    const districts = districtContains && plan?.scale
      ? plan.geometry.districts.filter(d => d.name).map(d => ({title: d.name, polygon: d.polygon}))
      : [];
    const areas = signs.filter(s => !assigned.has(s)).map(([title, x, z, target]) => ({title, x, z, target}));
    function namedLocation([x, y, z], current) {
      const house = within(x, z, y + .25);
      if (buildingNames.has(house)) return buildingNames.get(house);
      if (districts.length) {
        const position = [x / plan.scale + .5, z / plan.scale + .5];
        const district = districts.find(d => districtContains(d.polygon, position));
        if (district) return district;
      }
      if (house) return null;
      // Los mapas escritos a mano indican zonas abiertas con un punto, no
      // un polígono. Dejar margen al salir para que el borde no parpadee.
      const distanceToArea = ({x: ax, z: az, target}) => target
        ? min(hypot(x - ax, z - az), hypot(x - target[0], z - target[1]))
        : hypot(x - ax, z - az);
      if (areas.includes(current) && distanceToArea(current) < 8) return current;
      let near = null, distance = 6;
      for (const area of areas) {
        const gap = distanceToArea(area);
        if (gap < distance) { near = area; distance = gap; }
      }
      return near;
    }
    const stands = O.workshops(space, spec.tasks, spots);
    const native={animals, stands, bound: land.half - 3.5, spec, land, stores, slots, moviles, usos, homes, holes, pools, falls, canals, space, groups, houses, lamps, hearths, seats, spots, doors: space.doors, racks, plots, works, grass, deep, within, spawn: spec.spawn || [0, 0], signs, namedLocation, people: spec.people || []};
    if(opted.length){
      trustedRawThresholdBuilders.delete(adaptiveBuilder);
      if(adaptiveProfiles.length!==opted.length||adaptiveProfiles.some(p=>!admitted("verify",p.item,p.request,native))||!rawY.every((v,i)=>v===land.Y[i])||!rawTone.every((v,i)=>v===land.tone[i]))throw new RangeError("raw threshold authority or terrain changed");
      native.adaptiveThresholdProfiles=adaptiveAPI.verify(native,adaptiveProfiles);
    }
    /* Poner y quitar piezas en un lugar que ya se está jugando, para poblados que se cargan por vista (fh-mundo-poblado-lugar).
       pieza: lo que da prepara() ya sin adornos sueltos; lo que se dibuja viene horneado en cada grupo (malla). Una casa quitada deja su hueco: los índices no se mueven. */
    const FUERA = {center: [1e7, 1e7], half: [.01, .01], yaw: 0, y: -1e4, high: 1, floors: 1, vuelo: 0, ridge: -1e4, rooms: [], seats: [], stores: [], slots: [], leaves: [], part: {shell: [], roof: [], floor: [], inside: []}};
    native.levanta = pieza => {
      const rec = {id: pieza.id, casa: null, grupos: [], puertas: [], luces: [], asientos: [], tiendas: [], huecos: [], lumbres: [], duros: [], hueco: -1}, dueña = pieza.de ? houses.find(h => h.lote === pieza.de) || null : null, h = pieza.casa || null;
      if (h) { h.lote = pieza.id; h.id = h.id || pieza.id; const P = h.rooms || []; h.roomAt = (gx, gz, gy) => { if (!P.length) return null; const [a, b] = F.turned(gx - h.center[0], gz - h.center[1], -h.yaw), f = floor((gy - h.y + .4) / h.high); return P.find(r => r.floor === f && a > r.rect[0] && a < r.rect[1] && b > r.rect[2] && b < r.rect[3]) || null; }; const k = houses.indexOf(FUERA); rec.hueco = k < 0 ? houses.length : k; houses[rec.hueco] = h; rec.casa = h; space.add(h.colliders || []); for (const v of h.leaves) { const d = Object.assign(G.create(space, v), {house: h, room: v.room || null}); space.doors.push(d); rec.puertas.push(d); } }
      const casa = h || dueña; for (const g of pieza.grupos) { space.add(g.list); rec.duros.push(...g.list); rec.grupos.push({...g, house: casa}); if (h) h.part[g.part] = g.list; }
      for (const l of pieza.luces || []) { const q = {p: l.p, tone: l.tone || [1, .62, .27], on: !!l.on, bright: l.bright || 15 * .3048, dim: l.dim || 45 * .3048, house: l.adentro ? casa : null, ...(l.fire && {fire: true}), ...(l.short && {short: l.short})}; if (q.house) q.room = houses.indexOf(q.house); lamps.push(q); rec.luces.push(q); }
      for (const s of pieza.asientos || []) { s.house = casa; seats.push(s); rec.asientos.push(s); } for (const s of pieza.stores || []) { stores.push(s); rec.tiendas.push(s); } for (const s of pieza.slots || []) { s.house = casa; slots.push(s); rec.huecos.push(s); } for (const q of pieza.hearths || []) { if (q.r) q.house = casa; hearths.push(q); rec.lumbres.push(q); } if (h && pieza.nombre) buildingNames.set(h, {title: pieza.nombre}); return rec;
    };
    native.tumba = rec => { const saca = (l, q) => { const i = l.indexOf(q); if (i >= 0) l.splice(i, 1); }; space.drop(rec.duros); if (rec.casa) { space.drop(rec.casa.colliders || []); houses[rec.hueco] = FUERA; } for (const d of rec.puertas) { space.drop([d.piece]); saca(space.doors, d); } for (const q of rec.luces) saca(lamps, q); for (const s of rec.asientos) saca(seats, s); for (const s of rec.tiendas) saca(stores, s); for (const s of rec.huecos) saca(slots, s); for (const s of rec.lumbres) saca(hearths, s); buildingNames.delete(rec.casa); };
    return native;
  }
  /* La casa completa con sus faroles, lista para mandarse desde otro hilo: lo duro para pisar y chocar, y todo lo que se dibuja aparte. */
  function prepara(item) { const h = house(item), luces = []; h.id = item.id || null; hangLamps(h, item, (p, more) => { const {house: de, ...o} = more || {}; luces.push({p, adentro: !!de, ...o}); }); return {h, luces}; }
  return {prepara, terrain, certifyDryDisk, certifySlopeDisk, riverProfile, riverDraftProfile, sampleHydrologyRegion, sampleSectorWindow, createMetricRoutePhysics, house, wall, things, place, noise};
});
