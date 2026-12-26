// Íconos de Lumen: formas llenas con remate en cuña, como la L del emblema. 24 × 24, dentro del código para no pedir otro archivo.
const SHAPES = {
  'vela': '<path d="M8 13h8v8H8z"/><path d="M5 21h14l-2 2H7z"/><path class="flama" d="M12.4 1c.5 3.200 3.300 4.600 3.300 7.500A3.700 3.700 0 0 1 12 12a3.700 3.700 0 0 1-3.700-3.600C8.300 5.500 11.500 4.400 12.400 1Z"/>',
  'vela-apagada': '<path d="M8 13h8v8H8z"/><path d="M5 21h14l-2 2H7z"/><path d="M11.300 9h1.400v4h-1.400z"/>',
  'compartir': '<path d="M13 3l8 7-8 7v-4.200C8.500 12.800 5.500 14.500 3 19c.3-6 3.500-11 10-11.600Z"/>',
  'copiar': '<path d="M8 2h13v14h-3V5H8z"/><path d="M3 7h13v15H3z"/>',
  'puerta': '<path fill-rule="evenodd" d="M5 22V9c0-4 3-7 7-7s7 3 7 7v13Zm9.500-9.500a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600Z"/>',
  'puerta-abierta': '<path fill-rule="evenodd" d="M5 22V9c0-4 3-7 7-7s7 3 7 7v13h-3V9.500C16 7 14.300 5 12 5v17Z"/>',
  'atras': '<path d="M14 4l3 2.500L11.500 12l5.500 5.500L14 20l-8-8z"/>',
  'mas': '<path d="M10.500 4h3v6.500H20v3h-6.500V20h-3v-6.500H4v-3h6.500z"/>',
  'ojo': '<path fill-rule="evenodd" d="M1.500 12S5.500 5 12 5s10.500 7 10.500 7-4 7-10.500 7S1.500 12 1.500 12ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><circle cx="12" cy="12" r="2"/>',
  'lapiz': '<path d="M16.500 2.500l5 5L8 21l-6 1 1-6z"/>',
  'mapa': '<path d="M2 5l6-2v16l-6 2zM9.500 3l5 2v16l-5-2zM16 5l6-2v16l-6 2z"/>'
};
export const icon = id => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${SHAPES[id] || ''}</svg>`;
