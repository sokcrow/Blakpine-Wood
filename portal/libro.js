// El libro: las partidas guardadas en este aparato. Es el único lugar donde viven; a Firebase no se manda ninguna.
// partidas: las que diriges, completas. lugares: las mesas ajenas a las que ya entraste, solo lo necesario para volver.
import {makeNumber, NUMBER} from './number-model.js';
import {campaignName, availableRuleset} from './campaign-model.js';

const KEY = 'lumen-libro.', FILE = 'lumen-partida-completa', MOST = 262144, PEOPLE = 60, SHEETS = 80;
export const ID = /^[A-Za-z0-9]{20}$/, UID = /^[A-Za-z0-9_-]{1,128}$/, MAPS = Object.freeze(['odhar', 'villa', 'puerto']);
const own = () => { try { return globalThis.localStorage; } catch { return null; } }, plain = v => !!v && typeof v === 'object' && !Array.isArray(v), num = v => typeof v === 'number' && Number.isFinite(v);
// Lo que escribe otra persona llega aquí: sin signos raros, sin renglones nuevos y con tope.
export const text = (v, most) => (typeof v === 'string' ? v : '').normalize('NFC').replace(/[<>\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, '').replace(/\s+/gu, ' ').trim().slice(0, most);
export function newId(random = globalThis.crypto) { const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; let out = ''; while (out.length < 20) for (const b of random.getRandomValues(new Uint8Array(32))) if (b < 248 && out.length < 20) out += abc[b % 62]; return out; }
export function hero(h) { if (!plain(h) || typeof h.name !== 'string' || !text(h.name, 48)) return null; try { const o = JSON.parse(JSON.stringify(h)); return JSON.stringify(o).length <= 8000 ? {...o, name: text(o.name, 48), job: text(o.job, 60)} : null; } catch { return null; } }
export function sheet(r) {
  if (!plain(r) || typeof r.id !== 'string' || !/^[a-f0-9-]{36}$/.test(r.id) || !UID.test(r.ownerUid || '') || typeof r.sheetJson !== 'string' || r.sheetJson.length < 2 || r.sheetJson.length > MOST || !text(r.name, 100)) return null;
  return {id: r.id, ownerUid: r.ownerUid, name: text(r.name, 100), sheetJson: r.sheetJson, status: ['pending', 'approved', 'rejected'].includes(r.status) ? r.status : 'pending', at: num(r.at) ? r.at : 0};
}
// Una partida leída del almacén o de un archivo: lo que no tiene la forma esperada se queda fuera.
export function game(p) {
  if (!plain(p) || !ID.test(p.id || '') || !text(p.name, 80) || !['legacy', 'dnd'].includes(p.ruleset)) return null;
  const people = {}; if (plain(p.people)) for (const u of Object.keys(p.people).slice(0, PEOPLE)) { const m = p.people[u]; if (UID.test(u) && plain(m)) people[u] = {name: text(m.name, 32) || 'Alguien', hero: hero(m.hero), at: num(m.at) ? m.at : 0, ...(m.out && {out: true}), ...(m.mute && {mute: true})}; }
  const t = plain(p.table) ? p.table : null;
  return {id: p.id, name: text(p.name, 80), ruleset: p.ruleset, number: NUMBER.test(p.number || '') ? p.number : null, door: p.door !== false, created: num(p.created) ? p.created : 0, touched: num(p.touched) ? p.touched : 0, archived: !!p.archived,
    table: t && (p.ruleset === 'dnd' ? MAPS.includes(t.map) : typeof t.map === 'string') ? {open: !!t.open, map: text(t.map, 256), ...(t.name && {name: text(t.name, 160)}), ...(typeof t.release === 'string' && {release: t.release.slice(0, 64)})} : null, hero: hero(p.hero), people};
}
const seat = s => plain(s) && NUMBER.test(s.number || '') && UID.test(s.host || '') ? {number: s.number, host: s.host, id: ID.test(s.id || '') ? s.id : null, name: text(s.name, 80), dm: text(s.dm, 32), ruleset: s.ruleset === 'legacy' ? 'legacy' : 'dnd', map: MAPS.includes(s.map) ? s.map : null, hero: hero(s.hero), at: num(s.at) ? s.at : 0} : null;

export function openBook(uid, {store = own(), now = Date.now} = {}) {
  let copy = null; const listeners = new Set(), at = KEY + uid;
  function read() {
    let raw = copy; try { raw = store.getItem(at) ?? null; } catch { /* sin almacén dura lo que la visita */ }
    if (raw === copy && typeof raw === 'string' || !raw) return parse(copy = raw || '{}'); return parse(copy = raw);
  }
  function parse(raw) { let v; try { v = JSON.parse(raw); } catch { v = {}; } const out = {games: {}, seats: {}}; if (plain(v?.games)) for (const k in v.games) { const g = game(v.games[k]); if (g && g.id === k) out.games[k] = g; } if (plain(v?.seats)) for (const k in v.seats) { const s = seat(v.seats[k]); if (s && s.number === k) out.seats[k] = s; } return out; }
  function write(book) { const raw = JSON.stringify(book); copy = raw; if (store) try { store.setItem(at, raw); } catch (error) { if (/quota/i.test(error?.name || '')) throw Error('NO_ROOM'); } for (const f of [...listeners]) f(); }
  const change = f => { const b = read(), r = f(b); write(b); return r; }, mine = (b, id) => { const g = b.games[id]; if (!g) throw Error('NO_GAME'); return g; };
  const heard = e => { if (e.key === at) for (const f of [...listeners]) f(); }; globalThis.addEventListener?.('storage', heard);
  const sheetsAt = id => 'lumen-hojas.' + uid + '.' + id;
  const api = {
    uid, on(f) { listeners.add(f); return () => listeners.delete(f); }, close() { globalThis.removeEventListener?.('storage', heard); listeners.clear(); },
    games: () => Object.values(read().games), game: id => read().games[id] || null, seats: () => Object.values(read().seats), seat: n => read().seats[n] || null,
    create({name, ruleset, id = newId(), created = now()}) { return change(b => { b.games[id] = {id, name: campaignName(name), ruleset: availableRuleset(ruleset), number: null, door: true, created, touched: now(), archived: false, table: null, hero: null, people: {}}; return id; }); },
    edit(id, f) { return change(b => { const g = mine(b, id), r = f(g); g.touched = now(); return r; }); },
    rename: (id, name) => api.edit(id, g => { g.name = campaignName(name); }), archive: (id, on = true) => api.edit(id, g => { g.archived = !!on; if (on && g.table) g.table.open = false; }), number: (id, n) => api.edit(id, g => { g.number = n; }),
    sit(s) { const v = seat({...s, at: now()}); if (v) change(b => { b.seats[v.number] = v; const all = Object.values(b.seats).sort((a, c) => c.at - a.at); for (const o of all.slice(40)) delete b.seats[o.number]; }); return v; },
    stand: n => change(b => { const s = b.seats[n]; delete b.seats[n]; return s; }), put: s => change(b => { b.seats[s.number] = s; }),
    // Las hojas pesan más que la partida: van en su propio cajón.
    sheets(id) { let v; try { v = JSON.parse(store.getItem(sheetsAt(id))); } catch { v = []; } return Array.isArray(v) ? v.map(sheet).filter(Boolean) : []; },
    keepSheet(id, r) { const v = sheet({...r, at: now()}); if (!v) throw Error('SHEET_INVALID'); const all = api.sheets(id).filter(o => o.id !== v.id); if (all.length >= SHEETS) throw Error('NO_ROOM'); try { store.setItem(sheetsAt(id), JSON.stringify([...all, v])); } catch { throw Error('NO_ROOM'); } for (const f of [...listeners]) f(); return v; },
    /* La partida en un archivo: para guardarla aparte o pasarla a otro teléfono. world es lo que pasó en los mapas. */
    file(id, world = null) { const g = api.game(id); if (!g) throw Error('NO_GAME'); return JSON.stringify({kind: FILE, v: 1, saved: new Date(now()).toISOString(), game: g, sheets: api.sheets(id), world}); },
    open(raw) {
      if (typeof raw !== 'string' || raw.length > 12e6) throw Error('FILE_INVALID'); let f; try { f = JSON.parse(raw); } catch { throw Error('FILE_INVALID'); } if (!plain(f) || f.kind !== FILE) throw Error('FILE_INVALID'); if (f.v !== 1) throw Error('FILE_NEWER');
      const g = game(f.game); if (!g) throw Error('FILE_INVALID'); const was = api.game(g.id), sheets = api.sheets(g.id); if (g.table) g.table.open = false; delete g.people[uid]; g.archived = false;
      change(b => { b.games[g.id] = g; }); const put = list => { try { store.setItem(sheetsAt(g.id), JSON.stringify(list)); } catch { throw Error('NO_ROOM'); } }; put((Array.isArray(f.sheets) ? f.sheets : []).slice(0, SHEETS).map(sheet).filter(Boolean));
      const world = plain(f.world) ? Object.fromEntries(Object.entries(f.world).filter(([k, v]) => /^lumen\.[\w.·-]{1,60}$/.test(k) && typeof v === 'string' && v.length < 3e6)) : null;
      return {id: g.id, name: g.name, world, undo: () => { change(b => { if (was) b.games[g.id] = was; else delete b.games[g.id]; }); put(sheets); }};
    }
  };
  return api;
}
export const freshNumber = makeNumber;
// La misma forma que leía el editor de mapas cuando la partida estaba en Firebase.
export const asCampaign = (book, id) => { const g = book.game(id); return {exists: () => !!g, data: () => ({ownerId: book.uid, ruleset: g.ruleset, status: g.archived ? 'archived' : 'active', name: g.name})}; };
