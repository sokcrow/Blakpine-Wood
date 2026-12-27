/* La mesa viva. El aparato de quien dirige es el servidor: tiene la partida, decide quién entra y pasa los mensajes de unos a otros.
 * Cada hilo ya viene con la identidad que comprobó Firebase, así que nadie firma por otro: el nombre y el origen los pone quien dirige. */
import {text, hero, sheet, freshNumber, UID, ID, MAPS} from './libro.js';
import {word} from './saludo.js';
export const SEATS = 12;
const plain = v => !!v && typeof v === 'object' && !Array.isArray(v), kind = k => typeof k === 'string' && /^[A-Za-z]{1,16}$/.test(k), PING = 5000, MUTE = 25000;
const brief = h => h && {name: text(h.name, 48), job: text(h.job, 60)};
const weight = o => { try { return JSON.stringify(o).length; } catch { return Infinity; } };
const merge = (old, patch) => { const next = {...old}; for (const k in patch) if (patch[k] === null) delete next[k]; else next[k] = patch[k]; return next; };

/* La sala del mapa, con las funciones que pide juego/mundo/fh-mundo-juntos.js. No sabe si detrás hay un hilo o la mesa misma. */
function mapRoom({send, bye}) {
  const mates = new Map(), kinds = new Map(), watchers = new Set(), lines = new Set(); let self = '', own = {}, live = false, over = false, people = [];
  const me = () => ({peer: self, sameTab: true, kind: 'viewer', presence: own}), roster = () => people = [me(), ...mates.values()], tell = (joined = [], left = []) => { roster(); for (const f of watchers) f({peers: people, joined, left}); };
  const room = {
    get id() { return self; }, connected: () => live, peers: () => people,
    on(k, f) { if (!kinds.has(k)) kinds.set(k, new Set()); kinds.get(k).add(f); return () => kinds.get(k).delete(f); },
    onPeers(f) { watchers.add(f); queueMicrotask(() => { if (watchers.has(f)) { roster(); f({peers: people, joined: people, left: []}); } }); return () => watchers.delete(f); },
    onConnection(f) { lines.add(f); queueMicrotask(() => lines.has(f) && f(live)); return () => lines.delete(f); },
    async emit(k, d) { if (live) send({t: 'k', k, d}); }, async presence(patch) { own = merge(own, patch); if (live) send({t: 'p', p: patch}); },
    close() { if (over) return; over = true; if (live) send({t: 'sale'}); live = false; watchers.clear(); kinds.clear(); lines.clear(); bye(); }
  };
  return {room, wire(on, id = self) { self = id; if (live === on) return; live = on; if (on) send({t: 'mapa', p: own}); else { const left = [...mates.values()]; mates.clear(); if (left.length) tell([], left); } for (const f of [...lines]) f(on); },
    feed(m) {
      if (over || m.de === self) return; const old = mates.get(m.de);
      if (m.t === 'entra') { const v = {peer: m.de, sameTab: false, kind: 'viewer', presence: plain(m.p) ? m.p : {}}; mates.set(m.de, v); tell(old ? [] : [v]); }
      else if (m.t === 'sale') { if (mates.delete(m.de)) tell([], [old]); }
      else if (m.t === 'p') { if (!old || !plain(m.p)) return; mates.set(m.de, {...old, presence: merge(old.presence, m.p)}); tell(); }
      else if (m.t === 'k' && kind(m.k)) for (const f of kinds.get(m.k) || []) f({peer: m.de, sameTab: false, kind: 'viewer', data: m.d});
    }};
}

/* Lado de quien dirige. line(opciones) abre la línea (linea.js o la de prueba). change() cuando algo que se ve cambió; news({type, name, uid}) para avisar. */
export function hostTable({book, id, me, line, change = () => {}, news = () => {}, release = async () => null}) {
  const seats = new Map(), refused = new Set(), asking = new Map(); let away = false, status = 'poniendo', wire = null, over = false, room = null, note = 0; const mine = word();
  const game = () => book.game(id), all = o => { for (const s of seats.values()) s.wire.send(o); }, others = (o, not, light) => { for (const s of seats.values()) if (s !== not && s.in) s.wire.send(o, light); };
  const people = () => { const g = game(); return [{uid: me.uid, name: me.name, dm: true, here: true, hero: g.hero}, ...Object.entries(g.people).map(([uid, p]) => ({uid, name: p.name, dm: false, here: seats.has(uid), out: !!p.out, mute: !!p.mute, hero: p.hero, at: p.at})).sort((a, b) => a.at - b.at)]; };
  // Lo que se le cuenta a cada jugador: lo que ve en la pantalla y nada más.
  const view = () => { const g = game(); return {id, name: g.name, ruleset: g.ruleset, number: g.number, table: g.table?.open ? {open: true, map: g.table.map, name: g.table.name || '', release: g.table.release || ''} : null, people: people().filter(p => !p.out).map(p => ({uid: p.uid, name: p.name, dm: p.dm, here: p.here, hero: brief(p.hero)}))}; };
  const share = () => { clearTimeout(note); note = setTimeout(() => { if (over || !game()) return; const v = view(); for (const [uid, s] of seats) s.wire.send({t: 'mesa', v, tu: uid, yo: s.peer}); }, 30); change(); };
  // Dos con el mismo nombre se confunden, y alguien podría ponerse el de quien dirige.
  function named(uid, wanted) { const used = new Set(people().filter(p => p.uid !== uid).map(p => p.name.toLowerCase())), base = text(wanted, 32) || 'Alguien'; let name = base; for (let n = 2; used.has(name.toLowerCase()); n++) name = base.slice(0, 28) + ' ' + n; return name; }
  function gate(uid, wanted) {
    const g = game(); if (!g || !UID.test(uid) || uid === me.uid) return 'no'; const p = g.people[uid]; if (p?.out || refused.has(uid)) return 'no'; if (!seats.has(uid) && seats.size >= SEATS) return 'llena';
    if (p) return 'pasa'; if (Object.keys(g.people).length >= 60) return 'llena';
    if (!g.door && !asking.get(uid)?.ok) { if (!asking.has(uid) && asking.size < 20) { asking.set(uid, {uid, name: named(uid, wanted), ok: false}); news({type: 'toca', uid, name: asking.get(uid).name}); change(); } return 'espera'; }
    const name = named(uid, wanted); asking.delete(uid); book.edit(id, v => { v.people[uid] = {name, hero: null, at: Date.now()}; }); return 'pasa';
  }
  function arrive(uid, wanted, w) {
    const p = game()?.people[uid]; if (over || !p || p.out) return w.close(); const old = seats.get(uid); if (old) { leaveMap(old); old.wire.send({t: 'otro'}); setTimeout(() => old.wire.close(), 400); }
    const s = {uid, wire: w, peer: word(), in: false, presence: {}, heard: Date.now()}; seats.set(uid, s);
    w.onclose = () => { if (seats.get(uid) !== s) return; leaveMap(s); seats.delete(uid); wire?.drop(uid); news({type: 'sale', uid, name: game()?.people[uid]?.name || ''}); share(); };
    w.onmessage = m => { s.heard = Date.now(); try { hear(s, m); } catch (error) { if (/NO_ROOM/.test(error.message)) w.send({t: 'aviso', que: 'sin-lugar'}); else console.warn('[Lumen] mesa', error.message); } };
    if (away) w.send({t: 'lejos', si: true}); if (!old) news({type: 'entra', uid, name: p.name}); share();
  }
  function leaveMap(s) { if (!s.in) return; s.in = false; s.presence = {}; others({t: 'sale', de: s.peer}, s); room?.feed({t: 'sale', de: s.peer}); }
  function hear(s, m) {
    const {t} = m;
    // Lo que hace trabajar o escribir a este aparato va contado: sesenta por minuto alcanzan de sobra.
    if (!['p', 'k', 'late'].includes(t)) { const now = Date.now(); if (now - (s.since || 0) > 60e3) { s.since = now; s.work = 0; } if (++s.work > 60) return; }
    if (t === 'p' || t === 'k') {
      if (!s.in || weight(m) > 20000) return;
      if (t === 'p') { if (!plain(m.p)) return; const next = merge(s.presence, m.p); if (Object.keys(next).length > 32 || weight(next) > 24000) return; s.presence = next; const o = {t, de: s.peer, p: m.p}; others(o, s, Object.keys(m.p).join() === 'e'); room?.feed(o); }
      else if (kind(m.k)) { const o = {t, de: s.peer, k: m.k, d: m.d}; others(o, s); room?.feed(o); }
    } else if (t === 'mapa') {
      leaveMap(s); if (!game().table?.open || !plain(m.p) || weight(m.p) > 24000 || Object.keys(m.p).length > 32) return; s.in = true; s.presence = m.p; const o = {t: 'entra', de: s.peer, p: m.p}; others(o, s); room?.feed(o);
      for (const q of seats.values()) if (q !== s && q.in) s.wire.send({t: 'entra', de: q.peer, p: q.presence}); if (room) s.wire.send({t: 'entra', de: mine, p: room.own()});
    } else if (t === 'sale') leaveMap(s);
    else if (t === 'soy') { const h = hero(m.hero); if (h) { book.edit(id, g => { g.people[s.uid].hero = h; }); share(); } }
    else if (t === 'nombre') { const name = named(s.uid, m.name); if (name.length >= 2) { book.edit(id, g => { g.people[s.uid].name = name; }); share(); } }
    else if (t === 'adios') { s.wire.close(); }
    else if (t === 'hojas') hojas(s);
    else if (t === 'hoja') {
      // Cada quien propone sus hojas y nada más; una ya revisada no se cambia sola.
      const old = book.sheets(id).find(r => r.id === m.r?.id), all = book.sheets(id).filter(r => r.ownerUid === s.uid), r = sheet({...m.r, ownerUid: s.uid, status: 'pending'}); if (!r || game().people[s.uid].mute || old && (old.ownerUid !== s.uid || old.status === 'approved') || !old && all.length >= 10) return hojas(s);
      book.keepSheet(id, r); hojas(s); change();
    } else if (t === 'pieza') { if (Date.now() - (s.asked || 0) < 4000) return; s.asked = Date.now(); const g = game(); if (g.ruleset === 'legacy' && g.table?.open) release(g.table.release).then(v => { if (v && seats.get(s.uid) === s) s.wire.send({t: 'pieza', v}); }); }
  }
  const hojas = s => s.wire.send({t: 'hojas', list: book.sheets(id).filter(r => r.ownerUid === s.uid), can: !game().people[s.uid]?.mute});
  const pulse = setInterval(() => { for (const s of [...seats.values()]) if (Date.now() - s.heard > MUTE * 2) s.wire.close(); else s.wire.send({t: 'late'}); }, PING);
  pulse.unref?.();
  const off = book.on(() => { if (!over) { if (!game()) api.close(); else change(); } });
  // El número se aparta al poner la mesa. Si justo ya es de alguien más, se toma otro.
  function begin(tries = 0) {
    const g = game(); if (!g.number) book.number(id, freshNumber()); const number = game().number;
    wire = line({number, title: () => ({name: game().name, dm: me.name}), gate, arrive, state: s => { if (over) return; if (s === 'ajeno') { if (tries > 4) { status = 'sin-red'; change(); return; } book.number(id, freshNumber()); if (g.people && Object.keys(g.people).length) news({type: 'numero'}); begin(tries + 1); return; } status = s; if (s === 'otra') for (const v of [...seats.values()]) v.wire.close(); share(); }});
  }
  const api = {
    id, get state() { return status; }, get asking() { return [...asking.values()].filter(a => !a.ok); }, people, get count() { return seats.size; },
    start: () => begin(), share,
    light(table) { book.edit(id, g => { g.table = {...table, open: true}; }); share(); },
    dim() { book.edit(id, g => { if (g.table) g.table.open = false; }); for (const s of seats.values()) leaveMap(s); share(); },
    rename(name) { book.rename(id, name); wire?.renew(); share(); }, name(name) { me = {...me, name}; wire?.renew(); share(); },
    door(open) { book.edit(id, g => { g.door = !!open; }); if (open) for (const a of [...asking.values()]) api.let(a.uid, true); change(); },
    let(uid, yes) { const a = asking.get(uid); if (yes) { if (!a) return; a.ok = true; } else { asking.delete(uid); refused.add(uid); } wire?.review(uid); change(); },
    // Sacar también cierra la puerta: si no, bastaría con volver a entrar con otro nombre.
    remove(uid) { const was = game().door; book.edit(id, g => { if (g.people[uid]) { g.people[uid].out = true; g.door = false; } }); const s = seats.get(uid); if (s) { s.wire.send({t: 'fuera'}); leaveMap(s); seats.delete(uid); setTimeout(() => { s.wire.close(); wire?.drop(uid); }, 250); } share(); return was; },
    restore(uid, door) { refused.delete(uid); book.edit(id, g => { delete g.people[uid]?.out; if (door !== undefined) g.door = door; }); share(); },
    async number() { const old = wire; wire = null; const n = freshNumber(); book.number(id, n); all({t: 'numero', n}); await new Promise(r => setTimeout(r, 200)); for (const s of [...seats.values()]) { leaveMap(s); s.wire.close(); } seats.clear(); await old?.close({free: true}); begin(); share(); return game().number; },
    hero(h) { const v = hero(h); if (v) { book.edit(id, g => { g.hero = v; }); share(); } },
    sheets: {list: () => book.sheets(id), save(r) { book.keepSheet(id, r); const s = seats.get(r.ownerUid); if (s) hojas(s); change(); }, mute(uid, on) { book.edit(id, g => { if (g.people[uid]) g.people[uid].mute = !!on; }); const s = seats.get(uid); if (s) hojas(s); }},
    room() { let own = {}; const r = mapRoom({bye: () => { others({t: 'sale', de: mine}); room = null; }, send(o) { if (o.t === 'sale') return; if (o.t === 'mapa') { own = o.p; others({t: 'entra', de: mine, p: own}); return; } if (o.t === 'p') own = merge(own, o.p); others({...o, de: mine}, null, o.t === 'p' && Object.keys(o.p).join() === 'e'); }}); room = {feed: r.feed, own: () => own}; r.wire(true, mine); for (const s of seats.values()) if (s.in) r.feed({t: 'entra', de: s.peer, p: s.presence}); return r.room; },
    // Quien dirige se fue a otra app: el teléfono puede dormir esta página en cualquier momento, así que se avisa al salir.
    away(on) { if (away === on) return; away = on; all({t: 'lejos', si: on}); },
    // La página se está cerrando: se avisa sin esperar nada.
    wave() { for (const s of seats.values()) s.wire.send({t: 'pausa'}); },
    async close({free = false} = {}) { if (over) return; over = true; clearInterval(pulse); clearTimeout(note); off(); for (const s of seats.values()) s.wire.send({t: 'pausa'}); const w = wire; wire = null; await new Promise(r => setTimeout(r, 60)); for (const s of [...seats.values()]) s.wire.close(); seats.clear(); await w?.close({free}); }
  };
  return api;
}

/* Lado de quien juega. state(estado) dice en qué va la conexión; change() cuando la mesa cambió. */
export function guestTable({number, name, host = null, seat = null, line, change = () => {}, news = () => {}}) {
  let away = false, status = 'buscando', info = null, wire = null, data = seat ? {id: seat.id, name: seat.name, ruleset: seat.ruleset, number, table: null, people: []} : null, tu = null, yo = '', over = false, room = null, heard = 0, link = null, mine = seat?.hero || null, sheets = {list: [], can: true}, piece = null; const asks = new Set(); let ended = false;
  // Lo que manda el otro aparato también se revisa: solo se guarda lo que tiene la forma esperada.
  function clean(v) {
    if (!plain(v) || !ID.test(v.id || '') || !text(v.name, 80)) return null; const legacy = v.ruleset === 'legacy', t = plain(v.table) && v.table.open === true && (legacy || MAPS.includes(v.table.map)) ? {open: true, map: text(v.table.map, 256), name: text(v.table.name, 160), release: text(v.table.release, 64)} : null;
    return {id: v.id, name: text(v.name, 80), ruleset: legacy ? 'legacy' : 'dnd', number, table: t, people: (Array.isArray(v.people) ? v.people : []).slice(0, 61).filter(p => plain(p) && UID.test(p.uid || '')).map(p => ({uid: p.uid, name: text(p.name, 32) || 'Alguien', dm: p.dm === true, here: p.here === true, hero: plain(p.hero) ? brief(p.hero) : null}))};
  }
  function hear(m) {
    heard = Date.now(); const {t} = m;
    if (t === 'mesa') { const v = clean(m.v); if (!v) return; const first = !yo; data = v; tu = typeof m.tu === 'string' ? m.tu : null; if (typeof m.yo === 'string' && /^[a-f0-9]{16}$/.test(m.yo) && yo !== m.yo) { yo = m.yo; if (room && v.table) room.wire(true, yo); } if (first && mine) wire.send({t: 'soy', hero: mine}); if (!v.table && room) room.wire(false); else if (room && yo) room.wire(true, yo); change(); }
    else if (['entra', 'sale', 'p', 'k'].includes(t)) { if (typeof m.de === 'string') room?.feed(m); }
    else if (t === 'hojas') { sheets = {list: (Array.isArray(m.list) ? m.list : []).slice(0, 20).map(sheet).filter(Boolean), can: m.can !== false}; for (const f of asks) f(); }
    else if (t === 'pieza') { piece?.(m.v); piece = null; } else if (t === 'aviso') news({type: 'sin-lugar'});
    else if (t === 'lejos') { away = m.si === true; change(); } else if (t === 'numero') { if (/^[0-9]{8}$/.test(m.n || '')) { over = true; stop(); news({type: 'mudanza', number: m.n}); } }
    else if (t === 'otro') { status = 'otra-pestana'; ended = true; cut(); link.close(); change(); }
    else if (t === 'fuera') { status = 'no'; cut(); link.close(); change(); } else if (t === 'pausa') { const w = wire; cut(); w?.close(); link.lost(); change(); }
  }
  function cut() { room?.wire(false); wire = null; yo = ''; if (data) data = {...data, table: null, people: data.people.map(p => ({...p, here: false}))}; piece?.(null); piece = null; }
  function arrive(w, v) { away = false; info = v || info; wire = w; heard = Date.now(); w.onclose = () => { if (wire !== w) return; cut(); link.lost(); change(); }; w.onmessage = hear; if (asks.size) w.send({t: 'hojas'}); }
  const pulse = setInterval(() => { if (!wire) return; if (Date.now() - heard > MUTE) { const w = wire; w.close(); return; } wire.send({t: 'late'}); }, PING);
  pulse.unref?.();
  const stop = () => { clearInterval(pulse); const w = wire; cut(); w?.close(); link?.close(); };
  const api = {
    number, get state() { return status; }, get away() { return away; }, get info() { return info; }, get data() { return data; }, get uid() { return tu; }, get hero() { return mine; }, get host() { return info?.host || host; },
    start() { link = line({number, name: () => name, host, arrive, state: (s, v) => { if (over) return; if (v) info = v; if (ended || status === 'no' && s !== 'buscando') return; status = s; change(); }}); }, again() { status = 'buscando'; if (ended) { ended = false; api.start(); } else link.again(); },
    setHero(h) { const v = hero(h); if (!v) return; mine = v; wire?.send({t: 'soy', hero: v}); change(); }, rename(n) { name = n; wire?.send({t: 'nombre', name: n}); },
    room() { const r = mapRoom({send: o => wire?.send(o, o.t === 'p' && Object.keys(o.p).join() === 'e'), bye: () => { room = null; }}); room = r; if (wire && yo) r.wire(true, yo); return r.room; },
    sheets: {list: () => sheets.list, can: () => sheets.can, save(r) { if (!wire) throw Error('TABLE_OFF'); wire.send({t: 'hoja', r}); }, on(f) { asks.add(f); wire?.send({t: 'hojas'}); return () => asks.delete(f); }},
    piece: () => new Promise((done, bad) => { if (!wire) return bad(Error('PLAY_CLOSED')); piece?.(null); const t = setTimeout(() => { piece = null; bad(Error('PLAY_TIMEOUT')); }, 40000); piece = v => { clearTimeout(t); v ? done(v) : bad(Error('PLAY_CLOSED')); }; wire.send({t: 'pieza'}); }),
    wave() { wire?.send({t: 'adios'}); }, close() { if (over) return; over = true; api.wave(); stop(); }
  };
  return api;
}
