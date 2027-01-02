/* En campaña un personaje pasa por el director: quien juega lo crea y lo envía, o el director lo crea y se lo da.
 * Viaja solo el borrador (con él se arma el héroe igual en cualquier aparato) y se repite hasta que contestan. */
(function(root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api; else root.FHMundoEnvio = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function(root) {
  'use strict';
  const EVERY = 4000, MOST = 9000, KEY = 'lumen.envio';
  const mark = v => { let n = 2166136261; for (const c of JSON.stringify(v)) n = Math.imul(n ^ c.codePointAt(0), 16777619); return (n >>> 0).toString(36); };
  const sound = d => !!d && typeof d === 'object' && !Array.isArray(d) && typeof d.classId === 'string' && typeof d.speciesId === 'string' && typeof d.name === 'string' && JSON.stringify(d).length <= MOST;
  /* Lo que cambia las reglas. Cambiar solo el aspecto no necesita permiso. */
  const RULES = ['name', 'speciesId', 'subraceId', 'ancestry', 'tiny', 'classId', 'backgroundId', 'level', 'method', 'points', 'pick', 'skills', 'choices', 'armorId', 'weaponId', 'shield'];
  const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
  const sameRules = (a, b) => !!a && !!b && RULES.every(k => JSON.stringify(sorted(a[k]) ?? null) === JSON.stringify(sorted(b[k]) ?? null));

  /* send(paquete): lo manda a la mesa. self(): mi lugar en ella. director: si dirijo. got(tipo, dato): lo que hay que avisar. */
  function create({send, self, director, got = () => {}, now = () => Date.now(), storage = root.localStorage}) {
    const read = () => { try { const v = JSON.parse(storage.getItem(KEY)); if (v && typeof v === 'object') return v; } catch { /* sin almacén */ } return {}; };
    let kept = read(); const write = () => { try { storage.setItem(KEY, JSON.stringify(kept)); } catch { /* dura lo que la partida */ } };
    const asks = new Map(), answers = new Map(), gifts = new Map(); let last = -Infinity;
    const ask = () => kept.mine && !kept.mine.back && send({t: 'pide', id: kept.mine.id, d: kept.mine.d});
    return {
      /* quien juega */
      submit(d) { if (!sound(d)) return false; kept.mine = {id: mark([d, now()]), d}; write(); ask(); return true; },
      get mine() { return kept.mine || null; },
      drop() { delete kept.mine; write(); },
      /* quien dirige */
      get asks() { return [...asks.values()]; },
      answer(id, ok) { const a = asks.get(id); if (!a) return; asks.delete(id); answers.set(id, !!ok); send({t: 'resp', id, ok: !!ok}); },
      give(to, d) { if (!sound(d)) return false; const id = mark([to, d, now()]), p = {t: 'da', id, to, d}; gifts.set(id, p); send(p); return true; },
      pending: to => [...gifts.values()].some(p => p.to === to),
      receive(from, p) {
        if (!p || typeof p !== 'object' || typeof p.id !== 'string' || p.id.length > 20) return;
        if (p.t === 'pide' && director && sound(p.d)) {
          if (answers.has(p.id)) return send({t: 'resp', id: p.id, ok: answers.get(p.id)});
          const fresh = !asks.has(p.id); for (const [k, a] of asks) if (a.from === from && k !== p.id) asks.delete(k);
          asks.set(p.id, {id: p.id, from, d: p.d}); if (fresh) got('pide', p.d);
        } else if (p.t === 'resp' && !director && kept.mine?.id === p.id && !kept.mine.back) {
          const d = kept.mine.d; if (p.ok) delete kept.mine; else kept.mine.back = true; write(); got(p.ok ? 'aceptado' : 'devuelto', d);
        } else if (p.t === 'da' && !director && p.to === self() && sound(p.d)) {
          send({t: 'tengo', id: p.id}); const seen = kept.seen || []; if (seen.includes(p.id)) return;
          kept.seen = [...seen, p.id].slice(-20); write(); got('dado', p.d);
        } else if (p.t === 'tengo' && director) gifts.delete(p.id);
      },
      // Los avisos se pueden perder, o el director no estar todavía: se repite lo que no tiene respuesta.
      tick() { if (now() - last < EVERY) return; last = now(); ask(); for (const p of gifts.values()) send(p); }
    };
  }
  return Object.freeze({create, sameRules});
});
