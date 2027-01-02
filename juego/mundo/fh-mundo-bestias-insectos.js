/* Lumen · el cangrejo gigante. Su cuerpo se calcó de su lámina y vive en fh-mundo-bestias-laminas3.js; este archivo
 * conserva el nombre que piden las cuevas y dice qué más hay que cargar. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  factory(node ? require('./fh-mundo-bestias-cuerpo.js') : root.FHMundoBestiasCuerpo);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (B) {
  'use strict';
  B.later('giant-crab', {name: 'Cangrejo gigante', height: 1.1, radius: .9, speed: 1.4, view: 5.8}, [['laminas', 'otyugh'], ['laminas2', 'gray-ooze'], ['laminas3', 'giant-crab']]);
});
