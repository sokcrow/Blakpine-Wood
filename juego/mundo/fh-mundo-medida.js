/* Lumen · mundo sin cuadrícula — a la medida: lo que se encarga en una tienda y el ajuste de talla.
 * Encargo: se paga la mitad y lo demás al recoger, a los 3, 7 o 14 días según sea ligera, media o pesada. No caduca.
 * Talla: una pieza de conjunto hecha para otra persona no da su bono hasta ajustarla, por el 10 % de su precio. Lo que no está anotado se toma como propio. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-mundo-arnes.js') : root.FHMundoArnes, node ? require('./fh-mundo-equipo.js') : root.FHMundoEquipo, node ? require('./fh-mundo-conjuntos.js') : root.FHMundoConjuntos));
  if (node) module.exports = api;
  root.FHMundoMedida = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Ar, E, Sets) {
  'use strict';
  const {ceil, max, min, floor} = Math, KEY = 'lumen.medida', DAY = 1440, DAYS = Object.freeze({ligera: 3, media: 7, pesada: 14}), MOST = 12, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const days = good => { const a = Ar.of(good); return a ? DAYS[E.ARMOR[E.base(a.id)][0]] || 0 : 0; }, half = cost => ceil(cost / 2), fee = cost => max(1, ceil(cost / 10)), set = good => !!Sets.get(Ar.of(good)?.id);
  const order = o => o && typeof o.id === 'string' && typeof o.tag === 'string' && typeof o.shop === 'string' && Array.isArray(o.goods) && o.goods.length && o.goods.every(g => Ar.of(g)) && Number.isInteger(o.rest) && o.rest >= 0 && Number.isFinite(o.ready);
  function create({store, tag}) {
    const read = () => { try { return obj(JSON.parse(store.getItem(KEY))); } catch { return {}; } }, write = v => { try { store.setItem(KEY, JSON.stringify(v)); return true; } catch { return false; } };
    const first = read(); let orders = (Array.isArray(first.orders) ? first.orders : []).filter(order), fit = Object.fromEntries(Object.entries(obj(first.fit)).map(([g, v]) => [g, Object.fromEntries(Object.entries(obj(v)).filter(([, n]) => Number.isInteger(n) && n > 0))]).filter(([g]) => set(g)));
    const save = () => write({orders, fit}), add = (g, k, n) => { const v = fit[g] ||= {}; if (!n) return; v[k] = (v[k] || 0) + n; if (v[k] < 1) delete v[k]; if (!Object.keys(v).length) delete fit[g]; }, other = (g, size) => Object.entries(fit[g] || {}).reduce((n, [k, v]) => n + (k === size ? 0 : v), 0);
    const me = {
      // ---- encargos. purse: {get, set}: la mitad sale al pedir y el resto al recoger, nunca dos veces.
      /* Si el reloj retrocede (otra mesa), nunca falta más de lo acordado. */ here(shop, now = NaN) { let moved = false; const l = orders.filter(o => o.tag === tag && o.shop === shop); for (const o of l) { const most = now + max(...o.goods.map(days)) * DAY; if (o.ready > most) { o.ready = most; moved = true; } } if (moved) save(); return l; }, ready: (o, now) => now >= o.ready, left: (o, now) => max(0, ceil((o.ready - now) / DAY)),
      order({shop, goods, cost, now, pay}) {
        const wait = max(0, ...goods.map(days)); if (!wait || !(cost > 0)) return {ok: false, why: 'Eso no se hace por encargo.'}; if (orders.length >= MOST) return {ok: false, why: 'Ya tienes muchos encargos. Recoge alguno primero.'};
        const part = half(cost), o = {id: floor(now).toString(36) + '.' + orders.length + goods[0], tag, shop, goods: [...goods], rest: cost - part, ready: now + wait * DAY}; while (orders.some(q => q.id === o.id)) o.id += '+'; if (!pay(part)) return {ok: false, why: 'Te falta dinero para la mitad.'}; orders.push(o); save(); return {ok: true, paid: part, days: wait, order: o};
      },
      collect(id, {now, pay}) { const o = orders.find(q => q.id === id && q.tag === tag); if (!o) return {ok: false, why: 'Ese encargo ya se entregó.'}; if (now < o.ready) return {ok: false, why: `Falta${me.left(o, now) > 1 ? 'n' : ''} ${me.left(o, now)} día${me.left(o, now) > 1 ? 's' : ''}.`}; if (!pay(o.rest)) return {ok: false, why: 'Te falta dinero para el resto.'}; orders = orders.filter(q => q !== o); save(); return {ok: true, goods: o.goods, cost: o.rest}; },
      // ---- talla. size: 'small' o 'medium'; 'x': hecha para otra persona.
      made(good, size, n = 1) { if (set(good)) { add(good, size, n); save(); } }, /* have: las que ya había aquí; si no queda ninguna propia, su nota se borra. */ got(good, n = 1, have = Infinity) { if (set(good)) { for (const k of Object.keys(fit[good] || {})) if (k !== 'x' && fit[good][k] > have) add(good, k, have - fit[good][k]); add(good, 'x', n); save(); } },
      // De n que se traen, cuántas no son de su talla.
      loose: (good, n, size) => set(good) ? max(0, min(other(good, size), n - (fit[good]?.[size] || 0))) : 0,
      // Se pone una de n: primero la que le queda. Dice si va sin ajustar.
      wear(good, n, size) { if (!set(good)) return false; const bad = me.loose(good, n, size) >= n; if (!bad) { if (fit[good]?.[size]) add(good, size, -1); } else { const k = Object.keys(fit[good]).find(k => k !== size); add(good, k, -1); } save(); return bad; },
      doff(good, size, bad) { if (bad) me.got(good); else me.made(good, size); },
      adjust(good, size) { const k = Object.keys(fit[good] || {}).find(k => k !== size); if (!k) return false; add(good, k, -1); add(good, size, 1); save(); return true; }
    };
    return me;
  }
  return {create, days, half, fee, set, DAYS};
});
