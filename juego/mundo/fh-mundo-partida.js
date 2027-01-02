/* Lumen · la partida guardada: lo que cambió en cada lugar, los sucesos, y el cartucho que se descarga.
 * El mundo no se guarda: se vuelve a armar igual. Solo se guarda lo que pasó. Un cartucho dañado se rechaza sin tocar lo que ya había. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoPartida = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const KIND = 'lumen-partida', PRE = 'lumen.', LIMIT = 3e6, KEYS = /^lumen\.[\w.·-]{1,60}$/, plain = v => !!v && typeof v === 'object' && !Array.isArray(v), num = v => typeof v === 'number' && Number.isFinite(v);
  const sum = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return (h >>> 0).toString(16); };
  const body = data => JSON.stringify(Object.keys(data).sort().map(k => [k, data[k]]));
  function pack(store, {name = '', place = '', when = ''} = {}) { const data = {}; for (let i = 0; i < store.length; i++) { const k = store.key(i); if (KEYS.test(k)) data[k] = store.getItem(k); } return {kind: KIND, v: 1, name, place, when, sum: sum(body(data)), data}; }
  function read(text) {
    const no = why => ({ok: false, why}); if (typeof text !== 'string' || !text.length) return no('El archivo está vacío.'); if (text.length > LIMIT) return no('El archivo es demasiado grande para ser una partida.'); let c; try { c = JSON.parse(text); } catch { return no('El archivo está dañado.'); }
    if (!plain(c) || c.kind !== KIND) return no('Ese archivo no es una partida de Lumen.'); if (c.v !== 1) return no('La partida es de una versión más nueva.'); if (!plain(c.data)) return no('El archivo está dañado.');
    for (const k of Object.keys(c.data)) if (!KEYS.test(k) || typeof c.data[k] !== 'string') return no('El archivo está dañado.'); if (sum(body(c.data)) !== c.sum) return no('El archivo está dañado o alguien lo cambió.'); return {ok: true, name: String(c.name || '').slice(0, 60), place: String(c.place || '').slice(0, 60), data: c.data};
  }
  const mine = store => { const l = []; for (let i = 0; i < store.length; i++) if (store.key(i).startsWith(PRE)) l.push(store.key(i)); return l; };
  // Todo o nada: si algo no cabe, regresa lo de antes.
  function load(store, data) { const old = mine(store).map(k => [k, store.getItem(k)]); try { for (const [k] of old) store.removeItem(k); for (const k in data) store.setItem(k, data[k]); return true; } catch { for (const k of mine(store)) store.removeItem(k); for (const [k, v] of old) store.setItem(k, v); return false; } }

  /* Lo que cambió en un lugar: dónde quedó el jugador, qué fue de quien ya no está, y los sucesos con su causa, fecha y testigos. */
  function place(saved) {
    const ok = plain(saved) ? saved : {}, me = {at: Array.isArray(ok.at) && ok.at.length === 3 && ok.at.every(num) ? ok.at.slice() : null, yaw: num(ok.yaw) ? ok.yaw : 0, fates: {}, encounters: {}, events: [], jobs: plain(ok.jobs) ? ok.jobs : null, stash: null, loot: {}, captive: null, bienes: plain(ok.bienes) ? ok.bienes : null, debt: num(ok.debt) && ok.debt > 0 ? ok.debt : 0};
    if (plain(ok.fates)) for (const k in ok.fates) if (typeof ok.fates[k] === 'string') me.fates[k] = ok.fates[k]; if (plain(ok.encounters)) for (const k in ok.encounters) if (typeof ok.encounters[k] === 'string') me.encounters[k] = ok.encounters[k];
    if (Array.isArray(ok.events)) me.events = ok.events.filter(e => plain(e) && typeof e.what === 'string' && num(e.minute)).slice(-200).map(e => ({what: e.what, where: String(e.where || ''), minute: e.minute, who: Array.isArray(e.who) ? e.who.map(String) : [], text: String(e.text || '')}));
    if (plain(ok.stash)) { const s = ok.stash; me.stash = {purse: num(s.purse) && s.purse > 0 ? s.purse : 0, bag: {}}; if (plain(s.bag)) for (const g in s.bag) if (num(s.bag[g]) && s.bag[g] > 0) me.stash.bag[g] = Math.floor(s.bag[g]); }
    if (plain(ok.loot)) for (const k in ok.loot) { const l = ok.loot[k]; if (!plain(l)) continue; const items = {}; if (plain(l.items)) for (const g in l.items) if (num(l.items[g]) && l.items[g] > 0) items[g] = Math.floor(l.items[g]); me.loot[k] = {coins: num(l.coins) && l.coins > 0 ? Math.floor(l.coins) : 0, items, ...(l.seen === true && {seen: true}), ...(plain(l.tried) && {tried: {...l.tried}})}; }
    if (plain(ok.captive) && typeof ok.captive.by === 'string') me.captive = {by: ok.captive.by, tries: num(ok.captive.tries) ? ok.captive.tries : 0, ...(typeof ok.captive.kind === 'string' && {kind: ok.captive.kind})};
    me.happen = e => { me.events.push({who: [], text: '', where: '', ...e}); if (me.events.length > 200) me.events.shift(); }; me.save = () => ({v: 1, at: me.at, yaw: me.yaw, fates: me.fates, encounters: me.encounters, events: me.events, jobs: me.jobs, stash: me.stash, loot: me.loot, captive: me.captive, debt: me.debt, bienes: me.bienes}); return me;
  }
  const WORLD_ACTIVE = 'lumen.mundo.abierto.activo';
  const worldKey = id => 'lumen.mundo.abierto.' + sum(id);
  function worldRead(store, id) {
    try {
      id ??= store.getItem(WORLD_ACTIVE);
      if (!id) return null;
      const record = JSON.parse(store.getItem(worldKey(id)));
      return record?.worldId === id ? record : null;
    } catch { return null; }
  }
  function worldSave(store, record, active = true) {
    const key = worldKey(record.worldId);
    let previous;
    try {
      previous = store.getItem(key);
      store.setItem(key, JSON.stringify(record));
      if (active) store.setItem(WORLD_ACTIVE, record.worldId);
      return true;
    } catch (error) {
      console.warn('[Lumen partida] Guardado mundial local rechazado', {worldId: record.worldId, name: error.name, message: error.message});
      if (previous !== undefined) try {
        if (previous === null) store.removeItem(key);
        else store.setItem(key, previous);
      } catch { /* El guardado no está disponible en este navegador. */ }
      return false;
    }
  }
  return {pack, read, load, place, sum, worldRead, worldSave, WORLD_ACTIVE};
});
