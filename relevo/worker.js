/* El relevo de Lumen (Cloudflare Workers). Une dos aparatos que no pudieron conectarse directo y les pasa los mensajes. No guarda ni lee nada.
 * Una sala por saludo, con dos lugares: quien dirige y quien juega. Cuando están los dos, avisa con «!». */
import {DurableObject} from 'cloudflare:workers';
const PATH = /^\/v1\/([a-f0-9]{16})\/(dirige|juega)$/, MOST = 200000, RATE = 60, BURST = 400;
export default {
  async fetch(request, env) {
    const m = PATH.exec(new URL(request.url).pathname); if (!m) return new Response('Lumen', {status: 404});
    if (!env.ORIGENES.split(' ').includes(request.headers.get('origin') || '')) return new Response(null, {status: 403});
    if (request.headers.get('upgrade') !== 'websocket') return new Response(null, {status: 426});
    return env.SALA.get(env.SALA.idFromName(m[1])).fetch(request);
  }
};
export class Sala extends DurableObject {
  pace = new Map();
  fetch(request) {
    const side = PATH.exec(new URL(request.url).pathname)[2]; if (this.ctx.getWebSockets(side).length) return new Response(null, {status: 409});
    const [client, server] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(server, [side]);
    if (this.ctx.getWebSockets().length === 2) for (const w of this.ctx.getWebSockets()) w.send('!');
    return new Response(null, {status: 101, webSocket: client});
  }
  other(ws) { return this.ctx.getWebSockets().find(w => w !== ws); }
  webSocketMessage(ws, data) {
    const now = Date.now(), p = this.pace.get(ws) || {left: BURST, at: now}; p.left = Math.min(BURST, p.left + (now - p.at) * RATE / 1000) - 1; p.at = now; this.pace.set(ws, p);
    const to = this.other(ws); if (typeof data !== 'string' || data.length > MOST || p.left < 0 || !to) return ws.close(1008); try { to.send(data); } catch { ws.close(1001); }
  }
  webSocketClose(ws) { this.end(ws); }
  webSocketError(ws) { this.end(ws); }
  end(ws) { this.pace.delete(ws); try { ws.close(1000); } catch { /* ya estaba cerrado */ } try { this.other(ws)?.close(1000); } catch { /* ya estaba cerrado */ } }
}
