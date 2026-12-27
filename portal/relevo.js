/* El relevo: el camino de repuesto cuando dos redes no se dejan unir directo. Los dos aparatos llaman a un mismo punto (relevo/worker.js) y ese punto pasa lo que mandan.
 * Se porta como el canal directo, así que hilo.js no nota la diferencia. La sala es el turno del saludo: solo lo conocen quien tocó y quien dirige. */
export const RELAY = 'relevo';
const READY = '!', BATCH = 60, FULL = 60000;
export function relay(base, room, side, WS = globalThis.WebSocket) {
  let ws, timer = 0, held = [], size = 0;
  const raw = {label: 'lumen', readyState: 'connecting', get bufferedAmount() { return size + (ws?.bufferedAmount || 0); }, onopen: null, onclose: null, onerror: null, onmessage: null, bufferedAmountLowThreshold: 0, onbufferedamountlow: null,
    // Lo de unos milisegundos viaja junto: menos mensajes, y rinde más lo gratis.
    send(t) { if (raw.readyState !== 'open') throw Error('CLOSED'); held.push(t); size += t.length; if (size > FULL) flush(); else if (!timer) timer = setTimeout(flush, BATCH); },
    close() { if (raw.readyState === 'closed') return; flush(); try { ws?.close(1000); } catch { /* ya estaba cerrado */ } ended(); }};
  function flush() { clearTimeout(timer); timer = 0; if (!held.length) return; const t = held.join('\n'); held = []; size = 0; try { if (ws?.readyState === 1) ws.send(t); } catch { /* se está cerrando */ } }
  function ended() { if (raw.readyState === 'closed') return; raw.readyState = 'closed'; clearTimeout(timer); held = []; size = 0; queueMicrotask(() => raw.onclose?.()); }
  try { ws = new WS(`${base}/v1/${room}/${side}`); } catch { ended(); return raw; }
  ws.onclose = ws.onerror = ended;
  ws.onmessage = e => { if (typeof e.data !== 'string') return; if (raw.readyState === 'connecting') { if (e.data === READY) { raw.readyState = 'open'; raw.onopen?.(); } return; } for (const t of e.data.split('\n')) if (raw.readyState === 'open') raw.onmessage?.({data: t}); };
  return raw;
}
