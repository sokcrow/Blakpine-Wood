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

  return Object.freeze({classifyExterior, profiles});
});
