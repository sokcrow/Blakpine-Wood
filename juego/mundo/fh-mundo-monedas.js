/* Lumen · mundo sin cuadrícula — las monedas: en qué bolsa va cada una, cómo se paga con ellas y cómo pasan de una persona a otra.
 * El valor siempre se cuenta en piezas de cobre, en enteros. Nada de aquí crea ni borra dinero: lo que sale de un lado entra en otro. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoMonedas = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {floor, min, max, round, abs} = Math, VALE = Object.freeze({ppt: 1000, po: 100, pe: 50, pp: 10, pc: 1}), CLASES = Object.keys(VALE), NAMES = Object.freeze({ppt: 'platino', po: 'oro', pe: 'electro', pp: 'plata', pc: 'cobre'}), CABEN = Object.freeze({bolsita: 150, bolsa: 300}), LIBRA = 50, MOST = 1e9;
  const whole = v => Number.isFinite(v) ? min(MOST, max(0, round(v))) : 0;
  // Solo clases que existen y cantidades enteras.
  const clean = v => { const o = {}; if (v && typeof v === 'object') for (const k of CLASES) if (Number.isSafeInteger(v[k]) && v[k] > 0 && v[k] <= MOST) o[k] = v[k]; return o; };
  const value = c => CLASES.reduce((s, k) => s + (c?.[k] || 0) * VALE[k], 0), count = c => CLASES.reduce((s, k) => s + (c?.[k] || 0), 0);
  // Una cantidad en oro, plata y cobre, como dan cambio los tenderos.
  const split = cp => { const o = {}; for (const k of ['po', 'pp', 'pc']) { const n = floor(cp / VALE[k]); if (n) o[k] = n; cp -= n * VALE[k]; } return o; };
  const sum = (a, b) => { const o = {}; for (const k of CLASES) { const n = (a?.[k] || 0) + (b?.[k] || 0); if (n) o[k] = n; } return o; };
  /* Sacar cp de un puñado que vale por lo menos eso. Primero las monedas justas; si no hay, se rompe la más chica que alcance y vuelve el cambio. */
  function pay(c, cp) { const o = {...c}; let left = cp; for (const k of CLASES) { const n = min(o[k] || 0, floor(left / VALE[k])); if (n) { o[k] -= n; left -= n * VALE[k]; } } if (left) { const k = [...CLASES].reverse().find(q => o[q] > 0 && VALE[q] > left); if (!k) return null; o[k]--; return sum(o, split(VALE[k] - left)); } return sum(o, null); }

  /* Las bolsas de alguien. places(): dónde puede llevar monedas, en el orden en que paga. room(lugar): cuántas le caben. 'suelto': sin bolsa. */
  function purses({places, room}) {
    let all = {}; const have = s => value(all[s]), set = (s, c) => { if (count(c)) all[s] = c; else delete all[s]; }, order = () => [...places(), 'suelto'], cap = s => s === 'suelto' ? Infinity : room(s);
    // Meter monedas donde quepan, moneda por moneda de la más valiosa a la menos. first: la bolsa que se prefiere.
    function put(c, first = null) { const left = {...clean(c)}; for (const s of [...(first ? [first] : []), ...order()]) { let free = max(0, cap(s) - count(all[s])); const got = {}; for (const k of CLASES) { const n = min(left[k] || 0, free); if (n) { got[k] = n; left[k] -= n; free -= n; } } if (count(got)) set(s, sum(all[s], got)); if (!count(left)) return; } }
    // Lo que quedó en una bolsa que ya no está, o que ya no cabe, pasa a otra.
    function fit() { const ok = order(), out = []; for (const s of Object.keys(all)) { const lim = ok.includes(s) ? cap(s) : 0; let over = count(all[s]) - lim; if (over <= 0) continue; const c = {...all[s]}, go = {}; for (const k of [...CLASES].reverse()) { const n = min(c[k] || 0, max(0, over)); if (n) { c[k] -= n; go[k] = n; over -= n; } } set(s, sum(c, null)); out.push(go); } for (const c of out) put(c); }
    const total = () => Object.keys(all).reduce((s, k) => s + have(k), 0);
    function take(s, cp) { if (cp <= 0 || have(s) < cp) return false; const c = pay(all[s], cp); if (!c) return false; set(s, c); fit(); return true; }
    const me = {
      get total() { return total(); }, get count() { return Object.values(all).reduce((s, c) => s + count(c), 0); }, at: s => ({...all[s]}), value: have, number: s => count(all[s]), list: () => order().filter(s => all[s]), put, fit, take,
      // Que el total sea este: lo que falta entra y lo que sobra se paga, empezando por la cintura.
      settle(cp) { const want = whole(cp), now = total(); if (want > now) put(split(want - now)); else { let left = now - want; for (const s of order()) { const n = min(left, have(s)); if (n && take(s, n)) left -= n; if (!left) break; } } return total(); },
      // Pasar de una bolsa a otra. Lo que no cabe se queda donde estaba.
      move(a, b, cp) { if (a === b || have(a) < cp || cp <= 0) return 0; const was = copy(), c = split(cp); if (b !== 'suelto' && count(c) > cap(b) - count(all[b])) return 0; if (!take(a, cp)) { all = was; return 0; } set(b, sum(all[b], c)); return cp; },
      // Sacar todo lo de una bolsa, para soltarla o que se la lleven.
      empty(s) { const c = all[s] || {}; delete all[s]; return c; },
      // La que más trae, mirando primero la cintura: es la que se lleva un ladrón.
      fattest() { const l = me.list().filter(s => !/^bolsillo/.test(s)), w = l.filter(s => /^cintura/.test(s)); return (w.length ? w : l).sort((a, b) => have(b) - have(a))[0] || null; },
      save: () => { const o = {}; for (const s of Object.keys(all).sort()) o[s] = {...all[s]}; return o; }, load(v) { all = {}; if (v && typeof v === 'object') for (const s of Object.keys(v)) { const c = clean(v[s]); if (count(c)) { if (order().includes(s)) all[s] = c; else put(c); } } fit(); }, back(v) { all = v; }
    }; const copy = me.copy = () => Object.fromEntries(Object.entries(all).map(([k, c]) => [k, {...c}])); return me;
  }

  /* Dar monedas a otra persona. Quien da las aparta y las anuncia; quien recibe las suma una sola vez y lo confirma. Si se corta a la mitad quedan apartadas, y se entregan
   * cuando se vuelven a ver. link: {key, facts, fact(k, v), mates() → [{key, name}]}. store guarda lo apartado y los recibos. */
  function giving({store, get, set, now = () => Date.now(), rnd = Math.random}) {
    const read = (k, d) => { try { return JSON.parse(store.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { store.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, OUT = 'lumen.envio', IN = 'lumen.recibos';
    const ok = o => o && typeof o.id === 'string' && typeof o.name === 'string' && Number.isSafeInteger(o.cp) && o.cp > 0, was = read(OUT, null); // antes era uno solo; ahora hacen fila
    let line = (Array.isArray(was) ? was : [was]).filter(ok), sent = ''; const save = l => write(OUT, l.length ? l : null), drop = o => { line = line.filter(q => q !== o); save(line); };
    const queue = (to, cp, tag, take) => { if (!Number.isSafeInteger(cp) || cp < 1 || get() < cp || line.length >= 12) return false; const o = {id: floor(now()).toString(36) + floor(rnd() * 46656).toString(36), to: to.key, name: to.name, cp, ...(tag && {tag}), told: false}; while (line.some(q => q.id === o.id)) o.id += '+'; if (!save([...line, o])) return false; line.push(o); if (take) take(); else set(get() - cp); return true; };
    return {
      get pending() { return line[0] ? {...line[0]} : null; }, get waiting() { return line.map(o => ({...o})); },
      // tag: para qué es: el pedido de otra persona, o 'd' si es una devolución.
      give: (link, to, cp, take = null, tag = '') => !!link && queue(to, cp, tag, take), owe: (to, cp) => queue(to, cp, 'd'),
      /* Arrepentirse. Si nunca se anunció, regresa de inmediato. Si se anunció, quizá ya lo tomó: su aparato dice, y solo regresa si promete no tomarlo después. */
      recall(id) { const o = line.find(q => q.id === id); if (!o) return false; if (o.told === false) { drop(o); set(get() + o.cp); return 'ya'; } o.back = true; sent = ''; save(line); return 'espera'; },
      // Un paso: devuelve lo que acaba de pasar, {got, from, key, tag}, {done, to} o {back, to}, o null.
      step(link) {
        if (!link) { sent = ''; return null; }
        const rec = link.facts.get('rec.' + link.key)?.v, mates = link.mates(); for (const o of line) { if (rec === o.id) { drop(o); return {done: o.cp, to: o.name}; } if (rec === 'no.' + o.id) { drop(o); set(get() + o.cp); return {back: o.cp, to: o.name}; } }
        for (const o of line) if (!mates.some(m => m.key === o.to)) { const m = mates.find(m => m.name === o.name); if (m) { o.to = m.key; save(line); } }
        const o = line.find(q => mates.some(m => m.key === q.to)); if (o) { const say = [o.id, o.to, o.back ? -o.cp : o.cp, ...(o.tag ? [o.tag] : [])], k = link.key + say.join(); if (k !== sent) { if (o.told === false) { o.told = true; if (!save(line)) { o.told = false; return null; } } sent = k; link.fact('oro.' + link.key, say); } }
        for (const m of mates) {
          const v = link.facts.get('oro.' + m.key)?.v; if (!Array.isArray(v) || v[1] !== link.key || typeof v[0] !== 'string' || !Number.isSafeInteger(v[2]) || !v[2] || abs(v[2]) > MOST) continue; const no = 'no.' + v[0], now_ = link.facts.get('rec.' + m.key)?.v; if (now_ === v[0] || now_ === no) continue;
          const l = read(IN, []), seen = Array.isArray(l) ? l : [], took = seen.includes(v[0]), void_ = seen.includes(no), fresh = !took && !void_; if (fresh) { if (!write(IN, [...seen.slice(-199), v[2] > 0 ? v[0] : no])) continue; if (v[2] > 0) set(get() + v[2]); }
          link.fact('rec.' + m.key, took || fresh && v[2] > 0 ? v[0] : no); if (fresh && v[2] > 0) return {got: v[2], from: m.name, key: m.key, tag: typeof v[3] === 'string' ? v[3] : ''};
        }
        return null;
      }
    };
  }

  /* La compra entre varios: lo que puso cada quien se anota aparte. Si no se compra, o llega tarde, se le devuelve a cada uno. Al abrir el juego no hay compra en curso: todo lo anotado regresa. */
  function pot({store, giving: G, get}) {
    const KEY = 'lumen.vaca'; let parts = [], open = null; try { const v = JSON.parse(store.getItem(KEY)); if (Array.isArray(v)) parts = v.filter(p => p && typeof p.name === 'string' && Number.isSafeInteger(p.cp) && p.cp > 0); } catch {} const save = () => { try { store.setItem(KEY, JSON.stringify(parts)); } catch {} };
    const me = {
      get name() { return open?.name ?? null; }, get held() { return open ? parts.reduce((n, p) => n + (p.tag === open.id ? p.cp : 0), 0) : 0; },
      ask(id, name) { open = {id, name}; }, got(v) { if (!v.tag || v.tag === 'd') return false; parts.push({key: v.key, name: v.from, cp: v.got, tag: v.tag}); save(); return true; },
      // done: se compró; lo puesto ya se gastó. Si no, se devuelve.
      close(done = false) { if (open && done) { parts = parts.filter(p => p.tag !== open.id); save(); } open = null; },
      // Aparta una devolución. Si ya no alcanza, queda pendiente y se paga en cuanto haya.
      step() { const p = parts.find(p => p.tag !== open?.id && get() >= p.cp); if (!p || !G.owe({key: p.key, name: p.name}, p.cp)) return null; parts = parts.filter(q => q !== p); save(); return {name: p.name, cp: p.cp}; }
    };
    return me;
  }
  return {VALE, CLASES, NAMES, CABEN, LIBRA, clean, value, count, split, sum, pay, purses, giving, pot};
});
