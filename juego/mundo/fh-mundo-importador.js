/* Convierte píxeles en un borrador editable. Las coordenadas de los nodos son de celda. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FHMundoImportador = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function classify(r, g, b, a) {
    if (a < 32 || b > r * 1.15 && b >= g * 0.92 && b - r > 22) return 'agua';
    if (g > r * 1.12 && g - b > 15 && g > 45) return 'bosque';
    if (Math.max(r, g, b) - Math.min(r, g, b) < 22 && r >= 75 ||
        r >= g + 25 && g >= b + 15 && r + g + b < 420) return 'montana';
    return 'tierra';
  }

  function marker(r, g, b, a) {
    if (a < 224) return null;
    if (r > 220 && g < 65 && b < 65) return 'ciudad';
    if (r > 175 && b > 170 && g < 65) return 'fortaleza';
    if (r > 235 && g > 115 && g < 185 && b < 65) return 'puerto';
    return null;
  }

  // source: canvas o ImageData/{width,height,data}. Rojo, magenta y naranja
  // saturados son marcadores opcionales de ciudad, fortaleza y puerto.
  function fromImage(source, {resolution = 40, detectMarkers = true} = {}) {
    if (!Number.isInteger(resolution) || resolution < 16 || resolution > 64) {
      throw new RangeError('La resolución del borrador debe ser de 16 a 64 celdas.');
    }
    if (source && typeof source.getContext === 'function') {
      source = source.getContext('2d').getImageData(0, 0, source.width, source.height);
    }
    const {width, height, data} = source || {};
    if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
        width < 1 || height < 1 || !data || data.length !== 4 * width * height) {
      throw new TypeError('La imagen debe proporcionar dimensiones y cuatro canales RGBA por píxel.');
    }
    const cols = Math.max(12, Math.round(resolution * width / Math.max(width, height)));
    const rows = Math.max(12, Math.round(resolution * height / Math.max(width, height)));
    const cells = [], markers = new Map();
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const votes = {tierra: 0, agua: 0, bosque: 0, montana: 0};
      for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
        const px = Math.floor((x + (i + 0.5) / 5) * width / cols);
        const py = Math.floor((y + (j + 0.5) / 5) * height / rows);
        const offset = (py * width + px) * 4;
        const r = data[offset], g = data[offset + 1], b = data[offset + 2], a = data[offset + 3];
        const type = detectMarkers ? marker(r, g, b, a) : null;
        if (type) {
          markers.set(y * cols + x, type);
          votes.tierra++;
        } else votes[classify(r, g, b, a)]++;
      }
      cells.push(Object.keys(votes).reduce((best, k) => votes[k] > votes[best] ? k : best));
    }

    const majorNodes = [];
    for (const [start, type] of markers) {
      const group = [start];
      markers.delete(start);
      for (const cell of group) {
        const x = cell % cols, y = Math.floor(cell / cols);
        for (const next of [x > 0 ? cell - 1 : -1, x < cols - 1 ? cell + 1 : -1,
                            y > 0 ? cell - cols : -1, y < rows - 1 ? cell + cols : -1]) {
          if (markers.get(next) === type) { group.push(next); markers.delete(next); }
        }
      }
      const center = group[Math.floor(group.length / 2)];
      majorNodes.push({type, x: center % cols, y: Math.floor(center / cols)});
    }
    // El DM puede sustituir cells[y * cols + x] y editar majorNodes antes de generar.
    return {cols, rows, cells, majorNodes};
  }

  return {fromImage};
});
