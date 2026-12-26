// El hilo: un canal entre dos aparatos. Parte lo grande en pedazos, no se atasca y no confía en lo que llega.
const PIECE = 14000, HIGH = 1 << 20, LOW = 1 << 18;
export function thread(raw, {most = 400e3, rate = 90, burst = 400} = {}) {
  let hear = () => {}, ended = () => {}, over = false, tokens = burst, stamp = Date.now(), n = 0, sending = false; const queue = [], parts = new Map(), wait = [];
  const size = () => raw.bufferedAmount || 0;
  const push = t => { try { raw.send(t); return true; } catch { return false; } };
  async function flush() { if (sending) return; sending = true; while (queue.length && !over) { if (size() > HIGH) { await new Promise(done => { raw.bufferedAmountLowThreshold = LOW; raw.onbufferedamountlow = done; setTimeout(done, 500); }); continue; } push(queue.shift()); } sending = false; }
  function finish() { if (over) return; over = true; queue.length = 0; parts.clear(); ended(); }
  raw.onclose = finish; raw.onerror = () => {};
  raw.onmessage = e => {
    if (over || typeof e.data !== 'string' || e.data.length > PIECE * 2) return;
    // Quien manda de más se queda sin turno; quien insiste, sin canal.
    const now = Date.now(); tokens = Math.min(burst, tokens + (now - stamp) * rate / 1000); stamp = now; if (--tokens < 0) { if (tokens < -burst) api.close(); return; }
    let o; try { o = JSON.parse(e.data); } catch { return; } if (!o || typeof o !== 'object' || Array.isArray(o)) return;
    if (typeof o.c === 'number') {
      if (!Number.isInteger(o.n) || o.n < 1 || o.n * PIECE > most + PIECE || o.i !== (parts.get(o.c)?.length || 0) || typeof o.s !== 'string') { parts.delete(o.c); return; }
      if (!parts.has(o.c)) { if (parts.size > 2) return; parts.set(o.c, []); } const p = parts.get(o.c); p.push(o.s); if (p.length < o.n) return; parts.delete(o.c); try { o = JSON.parse(p.join('')); } catch { return; } if (!o || typeof o !== 'object' || Array.isArray(o)) return;
    }
    if (typeof o.t === 'string') hear(o);
  };
  const api = {
    get open() { return !over; }, set onmessage(f) { hear = f; for (const o of wait.splice(0)) f(o); }, set onclose(f) { ended = f; if (over) f(); },
    // light: lo que caduca enseguida, como un paso. Si el canal va atrasado se tira en vez de formarse.
    send(o, light = false) { if (over) return false; const t = JSON.stringify(o); if (light && size() > LOW) return false; if (t.length <= PIECE) { if (size() > HIGH * 4) return false; return push(t); } const id = ++n, all = Math.ceil(t.length / PIECE); for (let i = 0; i < all; i++) queue.push(JSON.stringify({c: id, i, n: all, s: t.slice(i * PIECE, (i + 1) * PIECE)})); void flush(); return true; },
    close() { if (over) return; try { raw.close(); } catch { /* ya estaba cerrado */ } finish(); }
  };
  hear = o => { if (wait.length < 40) wait.push(o); };
  return api;
}
// Dos hilos unidos en la misma página: para la página de prueba y las pruebas.
export function pair() { const side = () => ({bufferedAmount: 0, readyState: 'open'}), a = side(), b = side(), join = (x, y) => { x.send = d => queueMicrotask(() => y.readyState === 'open' && y.onmessage?.({data: d})); x.close = () => { if (x.readyState !== 'open') return; x.readyState = y.readyState = 'closed'; queueMicrotask(() => { x.onclose?.(); y.onclose?.(); }); }; }; join(a, b); join(b, a); return [a, b]; }
