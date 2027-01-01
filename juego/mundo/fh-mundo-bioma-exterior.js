(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.FHMundoBiomaExterior = factory();
})(globalThis, function () {
  'use strict';

  // Densidad vegetal relativa y mezcla de cobertura en suelo apto (suma 1).
  function profile(density, trees, shrubs, grass, rock) {
    return Object.freeze({density, weights: Object.freeze({trees, shrubs, grass, rock})});
  }
  const profiles = Object.freeze({
    pradera: profile(.75, .08, .15, .72, .05),
    bosque:  profile(1,   .60, .22, .15, .03),
    colinas: profile(.62, .20, .25, .35, .20),
    montana: profile(.32, .12, .13, .15, .60),
    costa:   profile(.45, .08, .17, .40, .35),
    ribera:  profile(.95, .35, .30, .30, .05),
    pantano: profile(.80, .18, .32, .45, .05)
  });
  const aliases = new Map([
    ['llanura', 'pradera'], ['tierra', 'pradera'], ['valle', 'pradera'],
    ['prairie', 'pradera'], ['grassland', 'pradera'], ['praderas y bosque mixto', 'pradera'],
    ['forest', 'bosque'], ['bosques humedos', 'bosque'],
    ['hills', 'colinas'], ['colina', 'colinas'],
    ['mountain', 'montana'], ['montanas', 'montana'], ['nieve y cumbres', 'montana'],
    ['coast', 'costa'], ['costa templada', 'costa'], ['costa y estuario', 'costa'],
    ['riparian', 'ribera'], ['riberas y vegas', 'ribera'],
    ['swamp', 'pantano'], ['marsh', 'pantano'],
    ['estepas secas', 'pradera'], ['desiertos y salares', 'pradera']
  ]);
  const rockOnly = Object.freeze({trees: 0, shrubs: 0, grass: 0, rock: 1});
  const fail = reason => Object.freeze({ok: false, reason, density: 0, riparian: false,
    weights: Object.freeze({trees: 0, shrubs: 0, grass: 0, rock: 0})});

  function readNative(sample, x, z, altitude) {
    const ground = sample.ground(x, z);
    const n = ground?.n;
    if (!Number.isFinite(ground?.y) || !Array.isArray(n) || n.length !== 3 ||
        !n.every(Number.isFinite) || !(n[1] > 0)) return null;
    const level = sample.water(x, z);
    if (level !== -Infinity && !Number.isFinite(level)) return null;
    return {height: ground.y, slope: Math.hypot(n[0], n[2]) / n[1],
      water: level >= ground.y, altitude};
  }

  /**
   * x,z y wallDistance en metros físicos. Distancia firmada al límite real,
   * negativa en el interior. bounds = [minX,minZ,maxX,maxZ] inclusivos.
   * sample: datos o función pura (x,z) => {height, slope, water, altitude,
   * waterDistance?}. Alturas en metros, pendiente subida/avance, agua booleana,
   * distancia al agua en metros. Con sample = Lugar.terrain(...) pasar altitude
   * del punto por separado. dry opcional indica sequedad local.
   */
  function classifyExterior(input) {
    if (!input || typeof input !== 'object') return fail('invalid_input');
    const {x, z, wallDistance, bounds, biome, dry = false} = input;
    if (![x, z, wallDistance].every(Number.isFinite) || typeof dry !== 'boolean')
      return fail('invalid_input');
    if (!Array.isArray(bounds) || bounds.length !== 4) return fail('invalid_bounds');
    const [minX, minZ, maxX, maxZ] = bounds;
    if (![minX, minZ, maxX, maxZ].every(Number.isFinite) || minX >= maxX || minZ >= maxZ)
      return fail('invalid_bounds');
    if (x < minX || x > maxX || z < minZ || z > maxZ) return fail('out_of_bounds');
    if (wallDistance < 0) return fail('inside');
    if (typeof biome !== 'string') return fail('invalid_biome');
    const key = biome.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[_\s-]+/g, ' ');
    const name = aliases.get(key) || key;
    if (!Object.hasOwn(profiles, name)) return fail('invalid_biome');

    let data;
    try {
      const {sample} = input;
      if (typeof sample === 'function') data = sample(x, z);
      else if (typeof sample?.ground === 'function') {
        if (sample.half !== undefined) {
          if (!Number.isFinite(sample.half) || sample.half <= 0) return fail('invalid_bounds');
          if (Math.abs(x) > sample.half || Math.abs(z) > sample.half) return fail('out_of_bounds');
        }
        data = readNative(sample, x, z, input.altitude);
      } else data = sample;
    } catch {
      return fail('invalid_sample');
    }
    const {height, slope, water, altitude, waterDistance} = data || {};
    if (![height, slope, altitude].every(Number.isFinite) || slope < 0 ||
        typeof water !== 'boolean' || (waterDistance !== undefined &&
        (!Number.isFinite(waterDistance) || waterDistance < 0))) return fail('invalid_sample');

    // [0,150), [150,500], (500,+∞). La densidad solo afecta a la vegetación.
    const band = wallDistance < 150 ? 'inmediato' : wallDistance <= 500 ? 'transicion' : 'salvaje';
    const exposure = {inmediato: .35, transicion: .7, salvaje: 1}[band];
    const cliff = slope >= .75;
    const riparian = !water && (name === 'ribera' || waterDistance <= 12);
    const high = Math.max(.15, 1 - Math.max(0, altitude - 900) / 2000);
    const arid = dry || key === 'estepas secas' || key === 'desiertos y salares';
    const base = profiles[name];
    const density = water || cliff ? 0 : base.density * exposure * high * (arid ? .45 : 1);
    return Object.freeze({ok: true, band, biome: name, water, cliff, riparian, density,
      weights: water || cliff ? rockOnly : base.weights});
  }

  const inUnit = value => Number.isFinite(value) && value >= 0 && value <= 1;

  // Rampa cúbica de 0 a 1 con pendiente nula en ambos extremos.
  function smooth(value, low, high) {
    if (value <= low) return 0;
    if (value >= high) return 1;
    const t = (value - low) / (high - low);
    return t * t * (3 - 2 * t);
  }

  function classifyClimate(input) {
    const invalid = {ok: false, temperatureC: null, dominant: null, weights: null, snowPotential: false};
    if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid;
    const {temperatureSeaLevelC, humidity01, elevationM, coast01 = 0, wetland01 = 0} = input;
    if (!Number.isFinite(temperatureSeaLevelC) || !Number.isFinite(elevationM) ||
        ![humidity01, coast01, wetland01].every(inUnit)) return invalid;

    // Cota física en metros respecto al nivel del mar, incluida la cota negativa.
    const temperatureC = temperatureSeaLevelC - .0065 * elevationM;
    if (!Number.isFinite(temperatureC)) return invalid;

    // Bandas locales en °C: tundra → boreal → templada → tropical.
    const boreal = smooth(temperatureC, -8, 2);
    const temperate = smooth(temperatureC, 2, 12);
    const tropical = smooth(temperatureC, 18, 26);
    // Humedad: árido → herbáceo → arbolado → bosque húmedo.
    const grass = smooth(humidity01, .12, .32);
    const forest = smooth(humidity01, .42, .62);
    const wet = smooth(humidity01, .68, .88);

    // Costa y humedal comparten por igual su solapamiento. La alta montaña
    // toma una fracción del resto entre 1800 y 3400 m, sin imponer nieve.
    const overlap = coast01 * wetland01 / 2;
    const inland = (1 - coast01) * (1 - wetland01);
    const mountain = smooth(elevationM, 1800, 3400);
    const lowland = inland * (1 - mountain);
    const borealBand = lowland * (boreal - temperate);
    const mild = lowland * temperate;
    const weights = {
      tundra: lowland * (1 - boreal),
      taiga: borealBand * forest,
      bosque_templado: mild * (forest - wet) * (1 - tropical),
      bosque_humedo: mild * wet,
      pradera: borealBand * (grass - forest) + mild * (grass - forest) * (1 - tropical),
      sabana: mild * (grass - forest) * tropical + mild * (forest - wet) * tropical,
      desierto: borealBand * (1 - grass) + mild * (1 - grass),
      pantano: wetland01 - overlap,
      costa: coast01 - overlap,
      alta_montana: inland * mountain
    };

    // Las bandas reparten la unidad. Corregir el redondeo y desempatar por orden.
    let total = 0;
    let dominant = 'tundra';
    for (const key of Object.keys(weights)) {
      total += weights[key];
      if (weights[key] > weights[dominant]) dominant = key;
    }
    if (!Number.isFinite(total) || total <= 0) return invalid;
    for (const key of Object.keys(weights)) weights[key] /= total;
    return {ok: true, temperatureC, dominant, weights, snowPotential: temperatureC <= 0};
  }

  // Catálogo conceptual. Solo el pino tiene modelo exacto.
  const coverageSpecies = {
    trees: ['pino', 'abeto', 'roble', 'haya', 'abedul', 'ceiba', 'ficus',
      'acacia', 'olivo', 'cipres', 'palmera', 'sauce', 'manglar'],
    shrubs: ['arbusto_bajo', 'arbusto', 'matorral', 'cactus'],
    grass: ['musgo', 'liquen', 'helecho', 'pasto', 'junco', 'pasto_dunar'],
    rock: ['roca']
  };
  const species = Object.values(coverageSpecies).flat();
  const cliffSensitive = species.filter(key =>
    !['roca', 'musgo', 'liquen', 'arbusto_bajo'].includes(key));

  // Pesos relativos por cobertura. El llamador debe verificar agua dulce
  // antes de marcar oasis. unknownVisualSpecies enumera las presencias sin modelo exacto.
  function deriveVegetationProfile(input) {
    const climate = classifyClimate(input);
    const invalid = {ok: false, speciesWeights: null, treeWeight: 0, cobertura: null,
      unknownVisualSpecies: []};
    if (!climate.ok) return invalid;
    const {slopeDeg, water, bare01 = 0, oasis = false, coast01 = 0, elevationM} = input;
    if (!Number.isFinite(slopeDeg) || slopeDeg < 0 || slopeDeg > 90 || !inUnit(bare01) ||
        typeof water !== 'boolean' || typeof oasis !== 'boolean') return invalid;

    const speciesWeights = Object.fromEntries(species.map(key => [key, 0]));
    const cobertura = {trees: 0, shrubs: 0, grass: 0, rock: 0};
    if (water) return {ok: true, speciesWeights, treeWeight: 0, cobertura, unknownVisualSpecies: []};

    const {weights, temperatureC} = climate;
    const tropical = smooth(temperatureC, 18, 26);
    const temperate = smooth(temperatureC, 2, 12);
    const cold = 1 - temperate;
    const mangrove = coast01 * tropical;
    const palm = oasis ? .2 * tropical : 0;
    const prairieTrees = .05 * temperate * (1 - tropical);
    function blend(weight, mix) {
      for (const [key, fraction] of Object.entries(mix))
        speciesWeights[key] += weight * fraction;
    }

    blend(weights.tundra, {musgo: .45, liquen: .35, arbusto_bajo: .2});
    blend(weights.taiga, {pino: .55, abeto: .45});
    blend(weights.bosque_templado, {roble: .35, haya: .3, abedul: .2, arbusto: .15});
    blend(weights.bosque_humedo * (1 - tropical), {haya: .5, musgo: .25, helecho: .25});
    blend(weights.bosque_humedo * tropical, {ceiba: .4, ficus: .35, helecho: .25});
    blend(weights.pradera, {pasto: .85 - prairieTrees, arbusto: .15,
      roble: prairieTrees / 2, abedul: prairieTrees / 2});
    blend(weights.sabana, {acacia: .25, olivo: .15, cipres: .1, matorral: .5});
    blend(weights.desierto, {cactus: .35, roca: .65 - palm, palmera: palm});
    blend(weights.pantano, {sauce: .4 * (1 - mangrove), junco: .6, manglar: .4 * mangrove});
    blend(weights.costa, {pasto_dunar: .75, arbusto: .25});
    blend(weights.alta_montana, {roca: .7 - .3 * cold, musgo: .3, pino: .18 * cold, abeto: .12 * cold});

    // Límite arbóreo común a todas las mezclas, incluida la fracción de tierras bajas.
    const belowTreeline = smooth(temperatureC, -8, 2) * (1 - smooth(elevationM, 2600, 3200));
    let trees = 0;
    for (const key of coverageSpecies.trees) {
      trees += speciesWeights[key];
      speciesWeights[key] *= belowTreeline;
    }
    blend(trees * (1 - belowTreeline), {roca: .7, musgo: .3});

    const steep = smooth(slopeDeg, 30, 37);
    let removed = 0;
    for (const key of cliffSensitive) {
      removed += speciesWeights[key] * steep;
      speciesWeights[key] *= 1 - steep;
    }
    blend(removed, {roca: .5, musgo: .25, arbusto_bajo: .25});

    for (const [category, keys] of Object.entries(coverageSpecies)) {
      for (const key of keys) {
        speciesWeights[key] *= 1 - bare01;
        cobertura[category] += speciesWeights[key];
      }
    }
    speciesWeights.roca += bare01;
    cobertura.rock += bare01;
    const unknownVisualSpecies = species.filter(key => key !== 'pino' && speciesWeights[key] > 0);
    return {ok: true, speciesWeights, treeWeight: cobertura.trees, cobertura, unknownVisualSpecies};
  }

  function mix32(value) {
    value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
    value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
    return (value ^ (value >>> 16)) >>> 0;
  }

  function climateNoise(seed, salt) {
    // Incorporar también los bits altos y el signo de la semilla segura.
    const channel = mix32(seed ^ mix32(Math.floor(seed / 0x100000000) ^ salt));
    function lattice(x, y) {
      return mix32(channel ^ Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77))
        / 0xffffffff * 2 - 1;
    }
    const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a, b, t) => a + (b - a) * t;

    return function fbm(u, v) {
      let sum = 0;
      for (let frequency = 1; frequency <= 8; frequency *= 2) {
        const x = u * frequency;
        const y = v * frequency;
        const i = Math.floor(x);
        const j = Math.floor(y);
        const tx = fade(x - i);
        const ty = fade(y - j);
        const top = lerp(lattice(i, j), lattice(i + 1, j), tx);
        const bottom = lerp(lattice(i, j + 1), lattice(i + 1, j + 1), tx);
        sum += lerp(top, bottom, ty) / frequency;
      }
      return sum / (1 + .5 + .25 + .125);
    };
  }

  // Clima sintético para Generar. No representa mediciones de Eirden.
  function buildClimateFields({cols, rows, latitudeNorthDeg, latitudeSouthDeg,
    temperatureSeed, humiditySeed}) {
    if (![cols, rows].every(size => Number.isInteger(size) && size >= 24 && size <= 128))
      throw new RangeError('Dimensiones enteras de 24 a 128 requeridas');
    if (![latitudeNorthDeg, latitudeSouthDeg].every(lat => Number.isFinite(lat) && Math.abs(lat) <= 90) ||
        latitudeNorthDeg < latitudeSouthDeg)
      throw new RangeError('Latitudes inválidas o invertidas');
    if (![temperatureSeed, humiditySeed].every(Number.isSafeInteger))
      throw new TypeError('Las semillas deben ser enteros seguros');

    const fbmTemp = climateNoise(temperatureSeed, 0x54454d50);
    const fbmHumidity = climateNoise(humiditySeed, 0x48554d49);
    const n = cols * rows;
    const latitudeDeg = new Float64Array(n);
    const temperatureSeaLevelC = new Float64Array(n);
    const humidity01 = new Float64Array(n);
    for (let j = 0; j < rows; j++) {
      const v = (j + .5) / rows;
      const lat = latitudeNorthDeg + (latitudeSouthDeg - latitudeNorthDeg) * v;
      for (let i = 0; i < cols; i++) {
        const u = (i + .5) / cols;
        const index = j * cols + i;
        latitudeDeg[index] = lat;
        temperatureSeaLevelC[index] = 29 - .48 * Math.abs(lat) + 3 * fbmTemp(u, v);
        humidity01[index] = Math.max(0, Math.min(1, .5 + .75 * fbmHumidity(u, v)));
      }
    }
    return {cols, rows, latitudeDeg, temperatureSeaLevelC, humidity01};
  }

  function validateCoastalRelief(relief) {
    const {cols, rows, widthM, heightM, elevations, seaMask, coastMask,
      belowSeaEnclosed, metrics} = relief;
    if (![cols, rows].every(n => Number.isInteger(n) && n >= 24 && n <= 128))
      throw new RangeError('Dimensiones enteras de 24 a 128 requeridas');
    const {stepXM, stepZM} = metrics;
    const diagonal = Math.hypot(stepXM, stepZM);
    const maxDistance = Math.min(cols - 1, rows - 1) * diagonal +
      Math.max(cols - rows, 0) * stepXM + Math.max(rows - cols, 0) * stepZM;
    if (![widthM, heightM, widthM * heightM, stepXM, stepZM, stepXM * stepZM, diagonal, maxDistance]
        .every(n => Number.isFinite(n) && n > 0) ||
        widthM > 1e9 || heightM > 1e9 ||
        stepXM !== widthM / cols || stepZM !== heightM / rows)
      throw new RangeError('Geometría del relieve inválida');

    function validateCenters(step, count) {
      if (step / 2 === 0) throw new RangeError('Semipaso del relieve nulo');
      let previous = 0;
      for (let i = 0; i < count; i++) {
        const center = (i + 0.5) * step;
        if (!Number.isFinite(center) || center <= previous)
          throw new RangeError('Centros del relieve inválidos');
        previous = center;
      }
    }
    validateCenters(stepXM, cols);
    validateCenters(stepZM, rows);

    const size = cols * rows;
    if (!(elevations instanceof Float64Array) || elevations.length !== size ||
        ![seaMask, coastMask, belowSeaEnclosed].every(mask =>
          mask instanceof Uint8Array && mask.length === size))
      throw new TypeError('Alturas o máscaras de relieve inválidas');

    // Reconstruir el mar desde las alturas, sin confiar en las máscaras recibidas.
    const sea = new Uint8Array(size);
    const queue = new Uint32Array(size);
    let seaCount = 0, coastCount = 0, belowSeaEnclosedCount = 0;
    function visit(i) {
      if (!sea[i] && elevations[i] <= 0) {
        sea[i] = 1;
        queue[seaCount++] = i;
      }
    }
    for (let i = 0; i < size; i++) {
      if (!Number.isFinite(elevations[i])) throw new RangeError('Altura no finita');
      if (i < cols || i >= size - cols || i % cols === 0 || i % cols === cols - 1) {
        if (elevations[i] > 0) throw new RangeError('El borde del relieve debe ser marino');
        visit(i);
      }
    }
    for (let head = 0; head < seaCount; head++) {
      const i = queue[head];
      if (i % cols > 0) visit(i - 1);
      if (i % cols < cols - 1) visit(i + 1);
      if (i >= cols) visit(i - cols);
      if (i + cols < size) visit(i + cols);
    }
    for (let i = 0; i < size; i++) {
      // Toda celda positiva es interior, con sus cuatro vecinos definidos.
      const coast = elevations[i] > 0 && (sea[i - 1] || sea[i + 1] || sea[i - cols] || sea[i + cols]);
      const enclosed = elevations[i] <= 0 && !sea[i];
      if (seaMask[i] !== sea[i] || coastMask[i] !== Number(coast) ||
          belowSeaEnclosed[i] !== Number(enclosed))
        throw new RangeError('Máscaras incompatibles con las alturas');
      if (coast) coastCount++;
      if (enclosed) belowSeaEnclosedCount++;
    }
    const landAboveSeaCount = size - seaCount - belowSeaEnclosedCount;
    const counts = {sea: seaCount, coast: coastCount, belowSeaEnclosed: belowSeaEnclosedCount,
      landAboveSea: landAboveSeaCount};
    for (const [name, count] of Object.entries(counts)) {
      if (metrics[name + 'Count'] !== count || metrics[name + 'Ratio'] !== count / size)
        throw new RangeError('Métricas incompatibles con el relieve');
    }
    return diagonal;
  }

  /** Distancia octil entre centros de celdas y peso de la franja costera marina. */
  function buildCoastalEcotone({relief, coastBandM} = {}) {
    if (!Number.isFinite(coastBandM) || coastBandM <= 0)
      throw new RangeError('La franja costera debe ser positiva y finita');
    const diagonal = validateCoastalRelief(relief);
    const {cols, rows, metrics: {stepXM, stepZM}, coastMask, seaMask} = relief;
    const size = cols * rows;
    const coastDistanceM = new Float64Array(size);
    const coast01 = new Float64Array(size);
    for (let i = 0; i < size; i++) coastDistanceM[i] = coastMask[i] ? 0 : Infinity;

    // Cada barrido usa el vecino lateral previo y tres de la fila anterior.
    // El mar también transmite distancias hasta terminar ambos barridos.
    for (const direction of [1, -1]) {
      const stride = direction * cols;
      let i = direction === 1 ? 0 : size - 1;
      for (let z = 0; z < rows; z++) {
        for (let x = 0; x < cols; x++, i += direction) {
          let d = coastDistanceM[i];
          if (x > 0) d = Math.min(d, coastDistanceM[i - direction] + stepXM);
          if (z > 0) {
            const prev = i - stride;
            d = Math.min(d, coastDistanceM[prev] + stepZM);
            if (x > 0) d = Math.min(d, coastDistanceM[prev - direction] + diagonal);
            if (x < cols - 1) d = Math.min(d, coastDistanceM[prev + direction] + diagonal);
          }
          coastDistanceM[i] = d;
        }
      }
    }
    for (let i = 0; i < size; i++) {
      if (seaMask[i]) {
        coastDistanceM[i] = 0;
        continue;
      }
      const t = Math.min(1, coastDistanceM[i] / coastBandM);
      coast01[i] = 1 - t * t * (3 - 2 * t);
    }
    return {cols, rows, coastDistanceM, coast01};
  }

  function buildProceduralClimate({relief, latitudeNorthDeg, latitudeSouthDeg,
    temperatureSeed, humiditySeed, coastBandM} = {}) {
    const {cols, rows, coastDistanceM, coast01} = buildCoastalEcotone({relief, coastBandM});
    const fields = buildClimateFields({cols, rows, latitudeNorthDeg, latitudeSouthDeg,
      temperatureSeed, humiditySeed});
    const weightKeys = ['tundra', 'taiga', 'bosque_templado', 'bosque_humedo', 'pradera',
      'sabana', 'desierto', 'pantano', 'costa', 'alta_montana'];
    const n = cols * rows;
    const biomeWeights = new Float64Array(n * weightKeys.length);
    const dominant = new Array(n).fill(null);
    const snowPotential = new Uint8Array(n);
    const wetland01 = new Float64Array(n); // Pendiente de hidrología.
    const temperatureC = fields.temperatureSeaLevelC.slice();
    for (let i = 0; i < n; i++) {
      if (relief.seaMask[i]) continue;
      const climate = classifyClimate({
        temperatureSeaLevelC: fields.temperatureSeaLevelC[i],
        humidity01: fields.humidity01[i],
        elevationM: relief.elevations[i],
        coast01: coast01[i],
        wetland01: wetland01[i]
      });
      if (!climate.ok) throw new RangeError('Clima inválido en la celda ' + i);
      temperatureC[i] = climate.temperatureC;
      dominant[i] = climate.dominant;
      snowPotential[i] = Number(climate.snowPotential);
      const offset = i * weightKeys.length;
      for (let k = 0; k < weightKeys.length; k++)
        biomeWeights[offset + k] = climate.weights[weightKeys[k]];
    }
    return {...fields, source: 'procedural', temperatureC, coastDistanceM, coast01,
      wetland01, snowPotential, weightKeys, biomeWeights, dominant};
  }

  return Object.freeze({classifyExterior, profiles, classifyClimate, deriveVegetationProfile, buildClimateFields,
    buildCoastalEcotone, buildProceduralClimate});
});
