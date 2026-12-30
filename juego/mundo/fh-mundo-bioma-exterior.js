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

  function classifyClimate(input) {
    const invalid = {ok: false, temperatureC: null, dominant: null, weights: null, snowPotential: false};
    if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid;
    const {temperatureSeaLevelC, humidity01, elevationM, coast01 = 0, wetland01 = 0} = input;
    const inUnit = value => Number.isFinite(value) && value >= 0 && value <= 1;
    if (!Number.isFinite(temperatureSeaLevelC) || !Number.isFinite(elevationM) ||
        ![humidity01, coast01, wetland01].every(inUnit)) return invalid;

    // Cota física en metros respecto al nivel del mar, incluida la cota negativa.
    const temperatureC = temperatureSeaLevelC - .0065 * elevationM;
    if (!Number.isFinite(temperatureC)) return invalid;

    // Rampa cúbica de 0 a 1 con pendiente nula en ambos extremos.
    function smooth(value, low, high) {
      if (value <= low) return 0;
      if (value >= high) return 1;
      const t = (value - low) / (high - low);
      return t * t * (3 - 2 * t);
    }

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

  return Object.freeze({classifyExterior, profiles, classifyClimate});
});
