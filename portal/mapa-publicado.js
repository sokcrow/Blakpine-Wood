// El mapa de Blakpine Wood que se está jugando: se guarda empacado en este aparato y viaja a cada jugador por la línea directa.
import {packMap, unpackMap, validManifest} from './play-session.js';
const NAME = 'lumen-mapa-en-juego';
const open = () => new Promise((done, fail) => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore('mapas'); r.onsuccess = () => done(r.result); r.onerror = () => fail(Error('NO_ROOM')); });
const run = async (mode, f) => { const db = await open(); try { return await new Promise((done, fail) => { const t = db.transaction('mapas', mode), q = f(t.objectStore('mapas')); t.oncomplete = () => done(q.result); t.onerror = t.onabort = () => fail(Error('NO_ROOM')); }); } finally { db.close(); } };
export function mapBox() {
  const memory = new Map();
  return {
    async put(id, cartridge, context, mapId, validate) { const p = await packMap(cartridge, context, mapId, validate), v = {manifest: p.manifest, chunks: p.chunks}; await run('readwrite', s => s.put(v, id)); memory.set(id, v); return {map: p.manifest.mapId, name: p.manifest.mapName, release: p.manifest.sha256}; },
    async get(id, release) { const v = memory.get(id) || await run('readonly', s => s.get(id)); if (!v || v.manifest.sha256 !== release) return null; memory.set(id, v); return v; }
  };
}
// Lo que pide game-room.js: cargar el mapa y avisar si la mesa se apaga o cambia de mapa.
export function roomStore({read, piece, context, on}) {
  const same = r => { const t = read(); return !!t && t.release === r; };
  return {
    async load(id, validate) { const t = read(); if (!t) throw Error('PLAY_CLOSED'); const v = await piece(t.release), c = context(); if (!v || !validManifest(v.manifest) || v.manifest.sha256 !== t.release || !Array.isArray(v.chunks)) throw Error('PLAY_INVALID'); const payload = await unpackMap(v.manifest, v.chunks, c, validate); if (!same(t.release)) throw Error('PLAY_CHANGED'); return {context: c, session: {releaseId: t.release}, payload, manifest: v.manifest}; },
    watch(id, c, session, invalid) { let live = true; const off = on(() => { if (live && !same(session.releaseId)) { live = false; off(); invalid(); } }); return () => { live = false; off(); }; }
  };
}
