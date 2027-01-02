/* Moon System: la mesa compartida. Cada aparato manda solo lo que eligió su personaje; el turno lo calcula cada quien y sale igual.
 *
 * Todo viaja como presencia (lo último que dice cada quien), así que un aviso perdido no deja a nadie atorado y quien llega tarde se pone al día:
 * con la semilla de la pelea y la lista de turnos ya jugados se rehace el combate entero.
 *  · Cuando un aparato ve que todos están listos, arranca en ese momento: no espera a que nadie le mande el resultado.
 *  · Lleva la lista quien entró primero (ancla). Si se va, la toma el siguiente.
 *  · Lugar sin jugador, o jugador que se desconecta: ese personaje va en automático.
 *  · Quien tarda: a los ESPERA segundos de que el primero apretó Listo, el ancla sigue con ese personaje en automático.
 * room: la sala de claude.ai (presence, peers, onPeers) o cualquier objeto igual; null para jugar solo. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('../rules/moon-system/fh-moon-batalla.js') : root.FHMoonBatalla, node ? require('../rules/moon-system/fh-moon-banda.js') : root.FHMoonBanda));
  if (node) module.exports = api;
  root.FHMoonMesa = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (B, G) {
  'use strict';
  const ESPERA = 30, DM = 'dm', LUGARES = [...G.HEROES.map(h => h.id), DM], ORDEN = [...G.HEROES, ...G.RIVALES].map(u => u.id), LETRA = 'abcdefghijklmnop';
  const nueva = semilla => B.crea({heroes: G.HEROES, rivales: G.RIVALES, semilla});
  // Un turno cabe en 12 letras: por cada quien, qué hace y contra quién.
  const cifra = planes => ORDEN.map(id => { const p = planes[id]; return !p ? '--' : (p.accion === 'defensa' ? 'd' : p.accion ? 'y' : 'x') + LETRA[max0(ORDEN.indexOf(p.meta))]; }).join('');
  const max0 = v => v < 0 ? 0 : v, lee = t => { const o = {}; if (typeof t !== 'string' || t.length !== ORDEN.length * 2) return null; ORDEN.forEach((id, i) => { const a = t[i * 2], m = ORDEN[LETRA.indexOf(t[i * 2 + 1])]; if (a !== '-' && m) o[id] = {accion: a === 'd' ? 'defensa' : a === 'y' ? 1 : 0, meta: m}; }); return o; };
  const suyas = (E, rol) => E.unidades.filter(u => rol === DM ? u.lado === 'rival' : u.id === rol).map(u => u.id);
  // Lo que llega es de otro aparato: solo vale si ese lugar maneja a ese personaje y la jugada es posible.
  function limpia(E, rol, planes) { const o = {}; for (const id of suyas(E, rol)) { const p = planes?.[id], u = B.de(E, id); if (!p || !B.puede(u)) continue; if (p.accion === 'defensa') { o[id] = {accion: 'defensa', meta: id}; continue; } const m = B.de(E, p.meta); if (p.accion !== 0 && p.accion !== 1 || !B.viva(m) || m.lado === u.lado) continue; o[id] = {accion: p.accion, meta: p.meta}; } return o; }
  // El turno completo: lo que eligieron los jugadores y, para los demás, la mejor jugada. Mismos datos, misma respuesta en todos.
  function completa(E, elegidos) { const orden = {}; for (const id of ORDEN) if (elegidos[id]) orden[id] = elegidos[id]; return {...E.planes, ...B.sugiere(E, orden), ...orden}; }

  function create({room = null, rol, semilla = 1, ahora = () => Date.now(), clave = Math.floor(Math.random() * 1e9).toString(36), corre = () => {}, salta = () => {}, cambia = () => {}, libre = () => true}) {
    const desde = ahora(), yo = {rol, desde, clave}; let j = clave + '.0', s = semilla, L = [], H = [], E = nueva(s), mios = {}, listo = false, gente = [], primero = null, pide = 0, quieto = 0, cerrada = false, off = null, dicho = '';
    const antes = (a, b) => a.desde - b.desde || (a.clave < b.clave ? -1 : 1);
    function oye(peers) { gente = []; for (const p of peers || []) { const v = p.presence; if (p.sameTab || p.kind === 'agent' || !v || typeof v.k !== 'string' || !Number.isFinite(v.d) || !LUGARES.includes(v.r) && v.r !== 'mira') continue; gente.push({peer: p.peer, clave: v.k.slice(0, 12), desde: v.d, rol: v.r, n: v.n, planes: lee(v.p) || {}, listo: v.y === 1, j: v.j, s: v.s, L: Array.isArray(v.L) ? v.L.filter(t => typeof t === 'string').slice(0, 200) : null, pide: v.q | 0, u: typeof v.u === 'string' && lee(v.u) ? v.u : null}); } gente.sort(antes); revisa(); }
    const todos = () => [...gente, yo].sort(antes), ancla = () => todos()[0], duenos = () => { const o = {}; for (const g of todos()) if (g.rol !== 'mira' && !o[g.rol]) o[g.rol] = g; return o; };
    function di() { const soy = ancla() === yo, v = {k: clave, d: desde, r: yo.rol, n: L.length, j, s, p: cifra(mios), y: listo ? 1 : 0, L: soy ? L : null, u: L.length ? L[L.length - 1] : null, q: pide}; const t = JSON.stringify(v); if (t === dicho || !room) return; dicho = t; Promise.resolve(room.presence(v)).catch(() => { dicho = ''; }); }
    // Quiénes faltan: solo cuenta quien está conectado y tiene a alguien que pueda actuar.
    function cuenta() { const D = duenos(), o = []; if (!E.fin) for (const r of LUGARES) { const g = D[r]; if (!g || !suyas(E, r).some(id => B.puede(B.de(E, id)))) continue; o.push({rol: r, yo: g === yo, listo: g === yo ? listo : g.j === j && g.n === L.length && g.listo}); } return o; }
    function elegidos(solo = false) { const D = duenos(), o = {}; for (const r of LUGARES) { const g = D[r]; if (!g) continue; if (g === yo) { if (!solo || listo) Object.assign(o, limpia(E, r, mios)); } else if (g.j === j && g.n === L.length && (!solo || g.listo)) Object.assign(o, limpia(E, r, g.planes)); } return o; }
    function avanza(texto) { const planes = lee(texto), base = E, r = B.resuelve(E, planes); L.push(texto); H.push(r.eventos); E = r.estado; mios = {}; listo = false; primero = null; quieto = 0; corre({antes: base, planes, eventos: r.eventos, estado: E}); }
    function rehace(lista, id, sem) { const otra = id !== j; j = id; s = sem; L = []; E = nueva(s); H = []; for (const t of lista) { const p = lee(t); if (!p || E.fin) break; const r = B.resuelve(E, p); E = r.estado; H.push(r.eventos); L.push(t); } mios = {}; listo = false; primero = null; salta({estado: E, nueva: otra, eventos: H}); }
    function revisa() {
      if (cerrada) return; const a = ancla();
      if (a !== yo && a.L && typeof a.j === 'string' && Number.isFinite(a.s)) {
        if (a.j !== j || a.L.some((t, i) => i < L.length && t !== L[i])) rehace(a.L, a.j, a.s); else while (a.L.length > L.length && !E.fin) avanza(a.L[L.length]);
      } else if (a === yo && gente.some(g => g.j === j && g.pide > pide)) { pide = Math.max(...gente.map(g => g.pide)); otra(); return; }
      // Alguien ya vio listos a todos y arrancó: su aviso trae ese turno, así nadie se queda atrás aunque se haya perdido uno.
      for (let g; !E.fin && (g = gente.find(g => g.j === j && g.u && g.rol !== 'mira' && g.n === L.length + 1));) avanza(g.u);
      const C = cuenta(); if (!E.fin) {
        if (C.length && C.every(c => c.listo)) avanza(cifra(completa(E, elegidos(true))));
        else if (C.some(c => c.listo)) { primero ??= ahora(); if (a === yo && ahora() - primero >= ESPERA * 1000) avanza(cifra(completa(E, elegidos(true)))); } else primero = null;
        // Nadie puede actuar: el ancla deja pasar el turno cuando acabó de verse el anterior.
        if (!C.length && a === yo && libre()) { quieto ||= ahora(); if (ahora() - quieto > 900) avanza(cifra(completa(E, {}))); } else if (C.length) quieto = 0;
      }
      di(); cambia();
    }
    function otra() { if (ancla() !== yo) { pide++; di(); return; } j = clave + '.' + (Number(j.split('.')[1]) + 1 || 1) + Math.floor(ahora() % 1e6).toString(36); s = Math.floor(ahora() % 1e9); rehace([], j, s); salta({estado: E, nueva: true}); di(); cambia(); }
    if (room) off = room.onPeers(({peers}) => oye(peers), () => { gente = []; room = null; revisa(); });
    const api = {
      ESPERA, revisa, otra, get estado() { return E; }, get turnos() { return L.length; }, get historia() { return H; }, get rol() { return yo.rol; }, get listo() { return listo; }, get mios() { return mios; }, get juego() { return j; }, get semilla() { return s; }, cuenta, suyas: () => yo.rol === 'mira' ? [] : suyas(E, yo.rol), elegidos: () => elegidos(false), completa: () => completa(E, elegidos(false)), get jugadores() { return gente.length + 1; }, duenos,
      get repetido() { const D = duenos(); return yo.rol !== 'mira' && D[yo.rol] !== yo; }, get resta() { return primero === null ? null : Math.max(0, Math.ceil(ESPERA - (ahora() - primero) / 1000)); }, get ancla() { return ancla() === yo; },
      cambiaRol(r) { yo.rol = r; mios = {}; listo = false; revisa(); }, elige(p) { if (listo) return; mios = limpia(E, yo.rol, p); revisa(); }, listo_() { if (listo || E.fin) return false; listo = true; revisa(); return true; }, cierra() { cerrada = true; off?.(); }
    }; di(); return api;
  }
  return {create, cifra, lee, limpia, completa, LUGARES, DM, ESPERA, ORDEN};
});
