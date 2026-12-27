/* Perfil ambiental puro. En navegador se usa después de fh-mundo-mapa.js. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fh-mundo-mapa.js'));
  else root.FHMundoClimaLocal = factory(root.FHMundoMapa);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Mapa) {
  'use strict';
  const profiles = {
    frio: [5, ['madera', 'piedra'], ['tejados_inclinados', 'chimeneas']],
    templado: [16, ['madera', 'piedra'], ['huertos', 'praderas']],
    calido: [28, ['madera', 'caña'], ['patios', 'aleros']],
    arido: [31, ['adobe', 'piedra'], ['cisternas', 'sombra']]
  };

  function resolve(node) {
    const {climate, elevation} = Mapa.geography(node);
    // Temperaturas de referencia al nivel del mar y gradiente medio de 6,5 °C/km.
    const base = climate;
    const temperatureC = Math.round((profiles[base][0] - elevation * 0.0065) * 10) / 10;
    return {climate, elevation, temperatureC};
  }

  function environment(node) {
    const local = resolve(node);
    const [, materials, traits] = profiles[local.climate];
    const features = new Set(traits);
    if (local.elevation >= 1500) features.add('terrazas');
    if (local.temperatureC <= 7) features.add('chimeneas');
    if (local.temperatureC <= 0) features.add('nieve');
    return {...local, materials: [...materials], traits: [...features]};
  }

  return Object.freeze({resolve, environment});
});
