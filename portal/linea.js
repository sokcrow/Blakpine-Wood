/* La línea: conecta cada aparato directo con el de quien dirige (WebRTC). Firebase solo presenta a los dos; lo demás va de aparato a aparato.
 * Si las dos redes no se dejan unir directo y hay relevo (relevo.js), el segundo intento va por ahí. detour: la dirección del relevo.
 * Los jugadores no se conectan entre ellos: nadie más que quien dirige ve la dirección de su red. */
import {thread} from './hilo.js';
import {word} from './saludo.js';
import {relay, RELAY} from './relevo.js';
const ICE = [{urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478']}], RENEW = 5 * 60e3, STALE = 2 * 60e3, BYE = 4000;
const settled = pc => new Promise(done => { if (pc.iceGatheringState === 'complete') return done(); const t = setTimeout(done, 2500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } }; });
const shut = pc => { try { pc.onconnectionstatechange = pc.ondatachannel = null; pc.close(); } catch { /* ya estaba cerrada */ } };
// Una red que se corta un momento suele volver sola: se le dan unos segundos antes de soltarla.
function guard(pc, lost) { let t = 0; pc.onconnectionstatechange = () => { const s = pc.connectionState; clearTimeout(t); if (s === 'failed' || s === 'closed') lost(); else if (s === 'disconnected') t = setTimeout(lost, 8000); }; return () => clearTimeout(t); }

/* Quien dirige. gate(uid, name) decide: 'pasa', 'espera', 'no' o 'llena'. arrive(uid, name, hilo) cuando alguien ya quedó conectado.
 * state: 'poniendo', 'puesta', 'sin-red', 'ajeno' (el número es de otra persona) u 'otra' (la misma partida se abrió en otro lado). */
export function hostLine({greet, number, title, gate, arrive, state, Peer = globalThis.RTCPeerConnection, ice = ICE, detour = '', Socket, renewal = RENEW, stale = STALE}) {
  const clave = word(), lines = new Map(), told = new Map(), waiting = new Map(), offs = []; let notes = new Map(), over = false, up = false, beat = 0, again = 0, replies = 0;
  // Contestar cuesta una escritura: nadie puede hacer que esta mesa las gaste todas.
  const calm = setInterval(() => { replies = 0; }, 60e3), answer = (who, v) => ++replies > 90 ? Promise.resolve() : greet.reply(number, who, v);
  const drop = who => { const l = lines.get(who); if (!l) return; lines.delete(who); clearTimeout(l.timer); l.calm?.(); l.wire?.close(); shut(l.pc); };
  async function hear(k) {
    if (over) return; const was = lines.get(k.uid); if (was?.turno === k.turno || replies > 90) return; const say = gate(k.uid, k.name);
    if (say !== 'pasa') { waiting.set(k.uid, k); if (told.get(k.uid) === say + (say === 'espera' ? k.turno : '')) return; told.set(k.uid, say + (say === 'espera' ? k.turno : '')); await answer(k.uid, {state: say, de: k.turno}); return; }
    waiting.delete(k.uid); told.delete(k.uid);
    // Un saludo viejo ya no sirve para conectar: se le pide otro.
    if (k.early || !k.offer) { await answer(k.uid, {state: 'pasa', de: k.turno}); return; }
    const round = k.offer === RELAY; if (round && !detour) return; const pc = round ? relay(detour, k.turno, 'dirige', Socket) : new Peer({iceServers: ice}), l = {pc, turno: k.turno, timer: 0, calm: null, wire: null}, old = was; lines.set(k.uid, l); replies++; clearTimeout(old?.timer);
    // El hilo anterior se queda hasta que el nuevo abra: un intento fallido no saca a quien ya estaba.
    const gone = () => { if (lines.get(k.uid) !== l) return shut(pc); drop(k.uid); if (!l.wire && old?.wire?.open) lines.set(k.uid, old); }; if (!round) l.calm = guard(pc, gone); l.timer = setTimeout(gone, 25000);
    const join = ch => { const start = () => { clearTimeout(l.timer); if (over || lines.get(k.uid) !== l) return; void greet.leave(number, k.uid); l.wire = thread(ch); arrive(k.uid, k.name, l.wire); if (old) setTimeout(() => { old.calm?.(); shut(old.pc); }, 1500); }; if (ch.label !== 'lumen') return ch.close(); if (ch.readyState === 'open') start(); else ch.onopen = start; };
    if (round) { pc.onclose = gone; join(pc); await answer(k.uid, {state: 'pasa', de: k.turno, answer: RELAY}); return; }
    pc.ondatachannel = e => join(e.channel);
    await pc.setRemoteDescription({type: 'offer', sdp: k.offer}); await pc.setLocalDescription(await pc.createAnswer()); await settled(pc); if (lines.get(k.uid) === l) await answer(k.uid, {state: 'pasa', de: k.turno, answer: pc.localDescription.sdp});
  }
  // El papelito trae la dirección de red de quien tocó. Quien sigue ahí lo renueva antes de un minuto; los que se quedaron viejos se borran.
  const sweep = all => Promise.all([...notes].filter(([, v]) => all || Date.now() - v.seen > stale).map(([who]) => { notes.delete(who); return greet.leave(number, who); }));
  const put = open => greet.put(number, {...title(), open, clave});
  async function renew() { clearTimeout(beat); if (over) return; try { if (!await put(true)) { stop(); state('ajeno'); return; } if (over) { void put(false).catch(() => {}); return; } if (!up) { up = true; again = 0; listen(); } state('puesta'); void sweep(); beat = setTimeout(renew, renewal); } catch { state('sin-red'); beat = setTimeout(renew, Math.min(30000, 2000 * 2 ** again++)); } }
  function listen() {
    offs.push(greet.knocks(number, k => { hear(k).catch(error => console.warn('[Lumen] saludo', error?.message || error)); }, () => retry(), v => { const was = notes; notes = new Map([...v].map(([who, turno]) => [who, was.get(who)?.turno === turno ? was.get(who) : {turno, seen: Date.now()}])); }));
    offs.push(greet.watch(number, v => { if (v?.open && v.clave !== clave) { stop(); state('otra'); } }, () => {}));
  }
  function retry() { if (over) return; for (const f of offs.splice(0)) f(); up = false; clearTimeout(beat); beat = setTimeout(renew, 4000); }
  const back = () => { if (!over && (document.visibilityState === 'visible')) void renew(); }, leave = () => { if (!over) greet.wave?.(number, clave, [...notes.keys()]); }, returned = e => { if (e.persisted) back(); };
  function stop() { if (over) return; over = true; clearTimeout(beat); clearInterval(calm); for (const f of offs.splice(0)) f(); for (const who of [...lines.keys()]) drop(who); globalThis.removeEventListener?.('pagehide', leave); globalThis.removeEventListener?.('pageshow', returned); globalThis.document?.removeEventListener('visibilitychange', back); globalThis.removeEventListener?.('online', back); }
  globalThis.addEventListener?.('pagehide', leave); globalThis.addEventListener?.('pageshow', returned); globalThis.document?.addEventListener('visibilitychange', back); globalThis.addEventListener?.('online', back);
  state('poniendo'); void renew();
  return {
    // Cambió el nombre, o ya se puede decidir algo de quien esperaba.
    renew: () => { if (up) void renew(); }, review(who) { const k = waiting.get(who); if (k) { told.delete(who); void hear({...k, early: true}).catch(() => {}); } }, drop,
    async close({free = false} = {}) { if (over) return; stop(); const bye = async () => { await put(false); await sweep(true); if (free) await greet.free(number); }; try { await Promise.race([bye(), new Promise(r => setTimeout(r, BYE))]); } catch { /* sin red: Firebase la da por levantada a los doce minutos */ } }
  };
}

/* Quien juega. Los estados son los que se ven en la pantalla:
 * 'buscando' 'no-existe' 'otra-persona' 'ausente' 'tocando' 'espera' 'conectando' 'desvio' 'dentro' 'cortada' 'no-contesta' 'fallo' 'no' 'llena' 'sin-red'. */
export function guestLine({greet, number, name, host = null, state, arrive, Peer = globalThis.RTCPeerConnection, ice = ICE, detour = '', Socket, waits = {answer: 12000, open: detour ? 12000 : 22000, door: 45000}}) {
  let over = false, info = null, turn = null, now = '', tries = 0, silent = 0, clock = 0, ear = null, around = false; const offs = [];
  const say = s => { if (over || s === now) return; now = s; state(s, info); }, later = (f, ms) => { clearTimeout(clock); clock = setTimeout(() => { if (!over) f(); }, ms); };
  const drop = () => { clearTimeout(clock); const t = turn; turn = null; if (t) { t.calm?.(); t.wire?.close(); shut(t.pc); } };
  const live = () => now === 'dentro';
  function seen(v) {
    if (over) return; const was = info; info = v; if (live()) return;
    if (!v) { drop(); return say('no-existe'); } if (host && v.host !== host) { drop(); return say('otra-persona'); } if (!v.open) { drop(); return say('ausente'); }
    if (['no', 'llena'].includes(now)) return;
    // Quien dirige volvió a su página (la renueva al regresar): no se espera al siguiente intento. Si lo último fue un fallo, quizá no eran las redes sino que se había ido.
    if (was?.open && was.clave === v.clave && v.at > was.at && ['no-contesta', 'fallo'].includes(now)) { silent = 0; tries = now === 'fallo' ? detour ? 1 : 2 : 0; return void knock(); }
    if (!was?.open || was.clave !== v.clave || ['', 'buscando', 'ausente', 'sin-red', 'no-existe'].includes(now)) { tries = silent = 0; void knock(); } else state(now, info);
  }
  async function knock() {
    drop(); if (over) return; if (!Peer && !detour) return say('fallo');
    // Primero directo. Si no se pudo, por el relevo; y si por ahí ya se entró una vez, se empieza por ahí.
    const turno = word(), round = !!detour && (!Peer || around !== (tries === 1)), pc = round ? relay(detour, turno, 'juega', Socket) : new Peer({iceServers: ice}), t = turn = {pc, turno, calm: null, wire: null}; if (!['cortada', 'no-contesta', 'espera'].includes(now)) say(tries ? 'desvio' : 'tocando');
    try {
      const ch = round ? pc : pc.createDataChannel('lumen'); ch.onopen = () => { if (turn !== t || over) return; clearTimeout(clock); tries = silent = 0; around = round; host = info?.host || host; t.wire = thread(ch, {most: 64e6, rate: 1e6, burst: 1e6}); arrive(t.wire, info); say('dentro'); };
      if (round) pc.onclose = () => { if (turn === t) lost(); };
      else { t.calm = guard(pc, () => { if (turn === t) lost(); }); await pc.setLocalDescription(await pc.createOffer()); await settled(pc); if (turn !== t) return; }
      if (!await greet.knock(number, {name: typeof name === 'function' ? name() : name, turno: t.turno, offer: round ? RELAY : pc.localDescription.sdp, para: info?.host || ''})) { if (turn === t) { drop(); say('ausente'); later(() => knock(), 45000); } return; }
      if (turn !== t) return; if (!ear) { ear = greet.heard(number, reply, () => { ear = null; }); offs.push(() => ear?.()); }
      if (!t.heard) later(() => { silent++; drop(); say('no-contesta'); later(knock, Math.min(60000, 8000 * silent)); }, waits.answer);
    } catch (error) { if (turn === t) { drop(); say(navigator.onLine === false ? 'sin-red' : 'no-contesta'); later(knock, 8000); } }
  }
  async function reply(v) {
    const t = turn; if (over || live() || !t || v.de !== t.turno) return; silent = 0; t.heard = true;
    if (v.state === 'espera') { say('espera'); return later(knock, waits.door); } if (v.state === 'no' || v.state === 'llena') { drop(); void greet.leave(number); return say(v.state); }
    if (!v.answer) return void knock(); if (t.pc.remoteDescription || t.asked) return; t.asked = true; say(tries ? 'desvio' : 'conectando');
    later(failed, waits.open); if (v.answer === RELAY) return; try { await t.pc.setRemoteDescription({type: 'answer', sdp: v.answer}); } catch { failed(); }
  }
  // Tres intentos y luego se dice la verdad: no hubo por dónde.
  function failed() { drop(); if (++tries < 3) return void knock(); void greet.leave(number); say('fallo'); }
  function lost() { const was = live(); drop(); if (!was) return failed(); say('cortada'); tries = silent = 0; later(knock, 400); }
  const back = e => { if (e?.type === 'online') around = false; if (['sin-red', 'no-contesta', 'cortada', 'ausente'].includes(now) && document.visibilityState === 'visible') void again(); };
  async function again() { if (over || live()) return; tries = silent = 0; if (!info?.open) { try { seen(await greet.look(number)); } catch { say('sin-red'); } return; } now = ''; await knock(); }
  globalThis.document?.addEventListener('visibilitychange', back); globalThis.addEventListener?.('online', back);
  say('buscando'); offs.push(greet.watch(number, seen, () => { if (!live()) say('sin-red'); }));
  return {
    get state() { return now; }, again: () => { now = ''; return again(); }, lost,
    close() { if (over) return; const open = now; over = true; clearTimeout(clock); for (const f of offs) f(); drop(); if (open !== 'dentro' && open !== 'no-existe') void greet.leave(number); globalThis.document?.removeEventListener('visibilitychange', back); globalThis.removeEventListener?.('online', back); }
  };
}
