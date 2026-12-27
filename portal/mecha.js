/* La mecha: cómo va la conexión, sin leer nada. La vela de la izquierda es la tuya; el fuego corre por la mecha hasta la vela de quien dirige.
 * Si algo falla, la mecha se corta donde se quedó. */
const HOW = {buscando: [.12, 'va'], tocando: [.42, 'va'], espera: [.55, 'late'], conectando: [.82, 'va'], desvio: [.88, 'va'], dentro: [1, 'lista'], ausente: [.12, 'quieta'], 'no-contesta': [.55, 'late'], cortada: [.42, 'late'], 'otra-pestana': [.42, 'rota'], fallo: [.6, 'rota'], 'sin-red': [.08, 'rota'], 'no-existe': [.3, 'rota'], 'otra-persona': [.3, 'rota'], no: [.55, 'rota'], llena: [.55, 'rota']};
const candle = '<svg viewBox="0 0 40 64" aria-hidden="true"><path class="cera" d="M11 28c6-3 12-3 18 0v30H11z"/><path class="plato" d="M5 57h30l-4 6H9z"/><path class="pabilo" d="M19 20h2v8h-2z"/><path class="fuego" d="M20.500 1c1 7 7 10 7 16.500A7.500 7.500 0 0 1 20 25a7.500 7.500 0 0 1-7.500-7.500C12.500 11 18.500 8 20.500 1Z"/></svg>';
export function fuse(el) {
  el.className = 'mecha'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = `<div class="punta tuya">${candle}<b></b></div><div class="cuerda"><i class="ceniza"></i><i class="chispa"></i></div><div class="punta suya">${candle}<b></b></div>`;
  const [you, dm] = el.querySelectorAll('b');
  return {set(state, names) { const [k, mode] = HOW[state] || HOW.buscando; el.dataset.modo = mode; el.style.setProperty('--va', k); if (you.textContent !== names.you) you.textContent = names.you; if (dm.textContent !== names.dm) dm.textContent = names.dm; }};
}
