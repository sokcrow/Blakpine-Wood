/* Lumen · mundo sin cuadrícula — la mochila de otra persona. Lo de adentro solo lo tiene el aparato de su dueño, y solo él decide quién llegó primero: los demás piden y él contesta. Cualquiera que esté junto a ella la puede abrir.
 * Así dos no se la llevan a la vez y nada se repite. Cada quien publica una sola ficha: {m: su mochila en el suelo, w: la que trae puesta, p: lo que pide, r: lo que contesta, c: lo que enseña, o: lo que da, k: lo que ya recibió}. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoAjena = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {floor, abs} = Math, OUT = 'lumen.cosa', IN = 'lumen.cosas', MOST = 40, WAIT = 8000, text = (v, n = 40) => typeof v === 'string' && v.length > 0 && v.length <= n, int = (v, a = -1e7, b = 1e7) => Number.isSafeInteger(v) && v >= a && v <= b;
  // Un nombre corto para cada cosa, igual en todos los aparatos.
  const code = g => { let h = 2166136261; for (const c of String(g)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(36); };
  const bagOf = v => Array.isArray(v) && v.length === 9 && text(v[0], 12) && text(v[1], 60) && text(v[2], 20) && (v[3] === '' || text(v[3], 16)) && v.slice(4).every(n => int(n)) ? {id: v[0], tag: v[1], type: v[2], by: v[3] || null, at: [v[4] / 100, v[5] / 100, v[6] / 100], yaw: v[7] / 100, lb: v[8]} : null;
  function create({store, now = () => Date.now(), rnd = Math.random}) {
    const read = (k, d) => { try { return JSON.parse(store.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { store.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, fresh = () => floor(now()).toString(36) + floor(rnd() * 46656).toString(36);
    let gift = read(OUT, null); if (!gift || !text(gift.id, 16) || !text(gift.code, 10) || !int(gift.n, 1, 999) || !text(gift.name, 60)) gift = null;
    let mine = null, back = null, want = null, since = 0, answers = {}, open_ = null, got = {}, sent = '', mates = [], key = ''; const seen = new Map();
    const me = {
      get pending() { return gift && {...gift}; }, get asking() { return !!want; },
      // La que dejó en el suelo este jugador: {id, tag, type, by, at, yaw, lb} o null.
      show(v) { mine = v ? [v.id, v.tag, v.type, v.by || '', ...v.at.map(n => Math.round(n * 100)), Math.round((v.yaw || 0) * 100) % 629, Math.round(v.lb || 0)] : null; if (!v) open_ = null; },
      wears(v) { back = v || null; },
      // what: v, ayudarme con la armadura; h, meterle la mano a la puesta con [total de la tirada]; c, cargarla; d, dejarla en [x, y, z]; a, abrirla; t, tomar algo de adentro. Una petición a la vez.
      ask(to, what, arg = 0) { if (want) return false; want = [fresh(), to, what, arg]; since = now(); return true; },
      answer(from, rid, ok) { answers[from] = [rid, ok ? 1 : 0]; },
      // A quiénes se les enseña lo de adentro, y qué hay.
      reveal(to, list) { open_ = to?.length ? [to, list.slice(0, MOST).map(t => [code(t.good), t.n])] : null; },
      give(to, good, n, take) { if (gift || !int(n, 1, 999)) return false; const g = {id: fresh(), to: to.key, name: to.name, code: code(good), n}; if (!write(OUT, g)) return false; gift = g; take(); return true; },
      others: () => mates.map(m => { const b = bagOf(m.bag?.m); return b && {...b, owner: m.key, name: m.name}; }).filter(Boolean),
      wearers: () => mates.filter(m => text(m.bag?.w, 20)).map(m => ({owner: m.key, name: m.name, bag: m.bag.w})),
      inside: owner => { const c = mates.find(m => m.key === owner)?.bag?.c; return Array.isArray(c) && Array.isArray(c[0]) && c[0].includes(key) && Array.isArray(c[1]) ? c[1].slice(0, MOST).filter(t => Array.isArray(t) && text(t[0], 10) && int(t[1], 1, 999)).map(([code, n]) => ({code, n})) : null; },
      // Un paso: lee a los demás, dice lo que pasó y publica lo propio. link: {key, mates: [{key, name, bag}], put(ficha)}.
      step(link) {
        if (!link) { mates = []; sent = ''; if (want) { const w = want; want = null; return [{kind: 'res', what: w[2], to: w[1], ok: false, late: true}]; } return []; }
        const out = []; key = link.key; mates = link.mates.map(m => ({...m, bag: m.bag && typeof m.bag === 'object' ? m.bag : null})); const here = new Set(mates.map(m => m.key)); for (const k in answers) if (!here.has(k)) delete answers[k]; for (const k in got) if (!here.has(k)) delete got[k];
        for (const m of mates) {
          const p = m.bag?.p; if (Array.isArray(p) && p.length === 4 && text(p[0], 16) && p[1] === key && /^[cdathv]$/.test(p[2]) && seen.get(m.key) !== p[0]) { seen.set(m.key, p[0]); const arg = p[2] === 'd' ? Array.isArray(p[3]) && p[3].length === 3 && p[3].every(n => int(n)) ? p[3].map(n => n / 100) : null : p[2] === 'h' ? int(p[3], 1, 60) ? p[3] : null : p[2] === 't' ? text(p[3], 10) ? p[3] : null : 0; if (arg === null) me.answer(m.key, p[0], false); else out.push({kind: 'req', from: m.key, name: m.name, rid: p[0], what: p[2], arg}); }
          const r = want && m.key === want[1] && m.bag?.r?.[key]; if (Array.isArray(r) && r[0] === want[0]) { out.push({kind: 'res', what: want[2], to: want[1], ok: r[1] === 1}); want = null; }
          const o = m.bag?.o; if (Array.isArray(o) && o.length === 4 && text(o[0], 16) && o[1] === key && text(o[2], 10) && int(o[3], 1, 999) && got[m.key] !== o[0]) { const l = read(IN, []), list = Array.isArray(l) ? l : []; if (list.includes(o[0])) got[m.key] = o[0]; else if (write(IN, [...list.slice(-199), o[0]])) { got[m.key] = o[0]; out.push({kind: 'got', from: m.name, code: o[2], n: o[3]}); } }
        }
        if (want && (now() - since > (want[2] === 'v' ? 40000 : WAIT) || !here.has(want[1]))) { out.push({kind: 'res', what: want[2], to: want[1], ok: false, late: true}); want = null; }
        if (gift) { let m = mates.find(q => q.key === gift.to) || mates.find(q => q.name === gift.name); if (m && m.key !== gift.to) { gift.to = m.key; write(OUT, gift); } if (m?.bag?.k?.[key] === gift.id) { out.push({kind: 'done', name: gift.name, code: gift.code, n: gift.n}); gift = null; write(OUT, null); } }
        me.publish(link); return out;
      },
      publish(link) { const v = {...(mine && {m: mine}), ...(back && {w: back}), ...(want && {p: want}), ...(Object.keys(answers).length && {r: answers}), ...(open_ && {c: open_}), ...(gift && {o: [gift.id, gift.to, gift.code, gift.n]}), ...(Object.keys(got).length && {k: got})}, s = JSON.stringify(v); if (s === sent) return; sent = s; link.put(s === '{}' ? null : JSON.parse(s)); }
    };
    return me;
  }
  return {code, bagOf, create};
});
