/* Blakpine Wood — economía D&D: monedas, comercios, gremios y flujo de comida.
 * Monedas (valor en piezas de cobre): pc 1 · pp(plata) 10 · pe(electro) 50 · po(oro) 100 · ppt(platino) 1000.
 * Comercio corriente: cobre, plata, oro y platino. Gremios de artesanos y artífices: solo electro.
 * Cambista: convierte monedas cobrando una comisión.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FHDndEconomy = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const COIN = Object.freeze({cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000});
  const UNITS = Object.freeze(['pp', 'gp', 'ep', 'sp', 'cp']); // de mayor a menor
  const NAMES = Object.freeze({cp: 'pc', sp: 'pp', ep: 'pe', gp: 'po', pp: 'ppt'});
  const LONG = Object.freeze({cp: 'cobre', sp: 'plata', ep: 'electro', gp: 'oro', pp: 'platino'});
  const VENDORS = Object.freeze({
    market: {name: 'Comercio', accepts: ['cp', 'sp', 'gp', 'pp']},
    tavern: {name: 'Taberna', accepts: ['cp', 'sp', 'gp', 'pp']},
    artisan_guild: {name: 'Gremio de artesanos', accepts: ['ep']},
    artificer_guild: {name: 'Gremio de artífices', accepts: ['ep']},
    changer: {name: 'Cambista', accepts: ['cp', 'sp', 'ep', 'gp', 'pp']}
  });

  const int = v => Number.isInteger(v) && v >= 0;
  function purse(coins) { const out = {}; for (const u of UNITS) out[u] = int(coins?.[u]) ? coins[u] : 0; return out; }
  const value = coins => UNITS.reduce((t, u) => t + purse(coins)[u] * COIN[u], 0);
  function format(coins) {
    const c = purse(coins), parts = UNITS.filter(u => c[u]).map(u => c[u] + ' ' + NAMES[u]);
    return parts.length ? parts.join(', ') : '0 pc';
  }
  /* Precio en texto: «2 po», «5 pe», «7 pp»… → piezas de cobre. */
  function parsePrice(text) {
    let total = 0, found = false;
    const re = /(\d+)\s*(ppt|pc|pp|pe|po|cp|sp|ep|gp|pt)\b/gi; let m;
    const map = {pc: 'cp', cp: 'cp', pp: 'sp', sp: 'sp', pe: 'ep', ep: 'ep', po: 'gp', gp: 'gp', ppt: 'pp', pt: 'pp'};
    while ((m = re.exec(String(text)))) { total += Number(m[1]) * COIN[map[m[2].toLowerCase()]]; found = true; }
    return found ? total : null;
  }
  /* Reparte una cantidad en las monedas permitidas, de mayor a menor. Devuelve {coins, rest}. */
  function split(amount, allowed = UNITS) {
    const coins = purse({}); let rest = Math.max(0, Math.floor(amount));
    for (const u of UNITS) if (allowed.includes(u)) { coins[u] = Math.floor(rest / COIN[u]); rest -= coins[u] * COIN[u]; }
    return {coins, rest};
  }
  const vendorOf = v => typeof v === 'string' ? VENDORS[v] || null : v && Array.isArray(v.accepts) ? v : null;
  const accepts = (vendor, unit) => !!vendorOf(vendor)?.accepts.includes(unit);

  /* Paga `price` (pc) en un comercio. Solo entrega monedas que el comercio acepta; el cambio
   * vuelve en monedas aceptadas por ese comercio (lo que no se puede devolver se queda el comercio).
   * Devuelve {purse, given, change, lost} o {error}. */
  function pay(coins, price, vendor = 'market') {
    const v = vendorOf(vendor); if (!v) return {error: 'vendor'};
    if (!int(price)) return {error: 'price'};
    const have = purse(coins), allowed = UNITS.filter(u => v.accepts.includes(u));
    const usable = allowed.reduce((t, u) => t + have[u] * COIN[u], 0);
    if (usable < price) return {error: value(have) >= price ? 'currency' : 'funds', usable, needed: price, accepts: allowed};
    const given = purse({}); let missing = price;
    // Primero sin pasarse, de mayor a menor; luego la moneda más pequeña que cubra el resto.
    for (const u of allowed) { const n = Math.min(have[u], Math.floor(missing / COIN[u])); given[u] += n; have[u] -= n; missing -= n * COIN[u]; }
    if (missing > 0) {
      const u = allowed.slice().reverse().find(k => have[k] > 0 && COIN[k] >= missing) || allowed.slice().reverse().find(k => have[k] > 0);
      while (missing > 0 && u && have[u] > 0) { given[u]++; have[u]--; missing -= COIN[u]; }
      if (missing > 0) return {error: 'funds', usable, needed: price, accepts: allowed};
    }
    const {coins: change, rest: lost} = split(-missing, allowed);
    for (const u of UNITS) have[u] += change[u];
    return {purse: have, given, change, lost};
  }

  /* Cambista: entrega `amount` monedas de `from` y recibe monedas `to` menos la comisión (por defecto 5 %).
   * Lo que sobra en valor se devuelve en plata y cobre. */
  function exchange(coins, from, to, amount, {fee = 0.05} = {}) {
    if (!COIN[from] || !COIN[to] || !int(amount) || amount === 0) return {error: 'input'};
    const have = purse(coins); if (have[from] < amount) return {error: 'funds'};
    const gross = amount * COIN[from], net = Math.floor(gross * (1 - Math.max(0, Math.min(0.5, fee))));
    const got = Math.floor(net / COIN[to]), rest = net - got * COIN[to];
    if (!got) return {error: 'small', minimum: Math.ceil(COIN[to] / (1 - fee) / COIN[from])};
    have[from] -= amount; have[to] += got;
    const back = split(rest, ['sp', 'cp']).coins; for (const u of UNITS) have[u] += back[u];
    return {purse: have, got, feeCp: gross - net};
  }

  /* ---------- flujo de comida de un asentamiento ----------
   * economy = {stock:{placeId: raciones}, wallet:{actorId: coins}, log:[]}
   * - Trabajar en un cultivo produce raciones en el almacén de comida más cercano.
   * - Comer consume una ración del lugar de comida; si no hay, la criatura busca otro.
   * - Cada hora de trabajo cobra el jornal en el monedero de la criatura. */
  const RULES = Object.freeze({rationsPerFieldHour: 0.5, rationsPerMeal: 1, wageCpPerHour: 2, guildWageCpPerHour: 50 / 8});
  function create(prev) {
    return {version: 1, stock: {...(prev?.stock || {})}, wallet: {...(prev?.wallet || {})}, work: {...(prev?.work || {})}};
  }
  const near = (places, at, kinds) => (places || []).filter(p => kinds.includes(p.kind)).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0] || null;
  /* Aplica `minutes` de actividad de una criatura. Devuelve los eventos producidos. */
  function step(econ, {actorId, activity, place, places, minutes, guild = false}) {
    const out = [], mins = Math.max(0, Number(minutes) || 0);
    if (!mins || !place) return out;
    if (activity === 'work') {
      const w = (econ.work[actorId] || 0) + mins, hours = Math.floor(w / 60);
      econ.work[actorId] = w - hours * 60;
      if (place.kind === 'field') {
        const store = near(places, place, ['food']) || place;
        econ.stock[store.id] = round((econ.stock[store.id] || 0) + RULES.rationsPerFieldHour * mins / 60);
        out.push({kind: 'produce', placeId: store.id, rations: RULES.rationsPerFieldHour * mins / 60});
      }
      if (hours) {
        const unit = guild || place.guild ? 'ep' : 'cp', per = guild || place.guild ? RULES.guildWageCpPerHour : RULES.wageCpPerHour;
        const wallet = purse(econ.wallet[actorId]), cp = Math.floor(per * hours);
        if (unit === 'ep') { const e = Math.floor(cp / 50); wallet.ep += e; wallet.cp += cp - e * 50; } else wallet.cp += cp;
        econ.wallet[actorId] = wallet;
        out.push({kind: 'wage', actorId, cp});
      }
    }
    if (activity === 'eat' && place.kind === 'food' && econ.stock[place.id] !== undefined) {
      const left = econ.stock[place.id] || 0;
      if (left >= RULES.rationsPerMeal) { econ.stock[place.id] = round(left - RULES.rationsPerMeal); out.push({kind: 'eat', placeId: place.id}); }
      else out.push({kind: 'empty', placeId: place.id});
    }
    return out;
  }
  const round = n => Math.round(n * 100) / 100;
  /* Un lugar de comida con almacén vacío no sirve para comer. */
  const hasFood = (econ, place) => place.kind !== 'food' || econ?.stock?.[place.id] === undefined || econ.stock[place.id] >= RULES.rationsPerMeal;

  /* ---------- tienda del jugador ---------- */
  // Precios SRD 5.1 en piezas de cobre.
  const PRICES = Object.freeze({
    'rations-day': 50, waterskin: 20, torch: 1, candle: 1, tinderbox: 50, 'hemp-rope-50ft': 100, 'silk-rope-50ft': 1000,
    backpack: 200, bedroll: 100, 'mess-kit': 20, crowbar: 200, hammer: 100, piton: 5, 'oil-flask': 10, 'hooded-lantern': 500,
    'healers-kit': 500, 'potion-of-healing': 5000, 'arrows-20': 100, 'crossbow-bolts-20': 100, 'ink-bottle': 1000, 'ink-pen': 2,
    dagger: 200, club: 10, quarterstaff: 20, handaxe: 500, spear: 100, shortsword: 1000, longsword: 1500, shortbow: 2500, 'light-crossbow': 2500,
    shield: 1000, 'leather-armor': 1000, 'studded-leather-armor': 4500, 'chain-shirt': 5000, 'scale-mail': 5000, 'chain-mail': 7500,
    'smiths-tools': 2000, 'carpenters-tools': 800, 'leatherworkers-tools': 500, 'masons-tools': 1000, 'tinkers-tools': 5000,
    'alchemists-supplies': 5000, 'thieves-tools': 2500, 'herbalism-kit': 500, 'component-pouch': 2500, 'arcane-focus-crystal': 1000,
    'alchemists-fire': 5000, acid: 2500, 'antitoxin': 5000, 'ale-mug': 4, 'bread-loaf': 2, 'inn-meal-modest': 30, 'inn-stay-modest': 50
  });
  const GOODS = Object.freeze({
    market: ['rations-day', 'waterskin', 'torch', 'candle', 'tinderbox', 'hemp-rope-50ft', 'backpack', 'bedroll', 'mess-kit', 'crowbar', 'hammer', 'piton', 'oil-flask', 'hooded-lantern', 'healers-kit', 'arrows-20', 'crossbow-bolts-20', 'dagger', 'club', 'quarterstaff', 'spear', 'shortbow'],
    tavern: ['ale-mug', 'bread-loaf', 'inn-meal-modest', 'inn-stay-modest', 'rations-day', 'waterskin'],
    artisan_guild: ['smiths-tools', 'carpenters-tools', 'leatherworkers-tools', 'masons-tools', 'shortsword', 'longsword', 'handaxe', 'shield', 'leather-armor', 'studded-leather-armor', 'chain-shirt', 'scale-mail', 'chain-mail', 'light-crossbow', 'silk-rope-50ft'],
    artificer_guild: ['tinkers-tools', 'alchemists-supplies', 'thieves-tools', 'herbalism-kit', 'component-pouch', 'arcane-focus-crystal', 'alchemists-fire', 'acid', 'antitoxin', 'potion-of-healing', 'ink-bottle', 'ink-pen'],
    changer: []
  });
  const SELL_RATE = 0.5;
  /* Precio en un comercio: los gremios redondean hacia arriba al electro entero. */
  function priceFor(id, vendor, {markup = 1} = {}) {
    const base = PRICES[id]; if (!base) return null;
    const v = vendorOf(vendor), cp = Math.max(1, Math.round(base * Math.max(0.1, Math.min(10, Number(markup) || 1))));
    if (v && v.accepts.length === 1) { const u = COIN[v.accepts[0]]; return Math.ceil(cp / u) * u; }
    return cp;
  }
  function sellPrice(id, vendor, opts) {
    const p = priceFor(id, vendor, opts); if (!p) return null;
    const v = vendorOf(vendor), cp = Math.floor(p * SELL_RATE);
    if (v && v.accepts.length === 1) { const u = COIN[v.accepts[0]]; return Math.floor(cp / u) * u; }
    return cp;
  }
  function goodsFor(shop) {
    const list = Array.isArray(shop?.goods) && shop.goods.length ? shop.goods : GOODS[shop?.vendor] || [];
    return list.filter(id => PRICES[id]).map(id => ({id, price: priceFor(id, shop.vendor, shop)}));
  }
  const clone = o => JSON.parse(JSON.stringify(o));
  /* Compra `qty` de `id`. inventory = {items:[{id,quantity,sources}], coins}. Devuelve {inventory, payment} o {error}. */
  function buy(inventory, id, qty, shop) {
    const n = Math.floor(qty); if (!(n >= 1 && n <= 99)) return {error: 'qty'};
    if (!goodsFor(shop).some(g => g.id === id)) return {error: 'goods'};
    const payment = pay(inventory?.coins, priceFor(id, shop.vendor, shop) * n, shop.vendor);
    if (payment.error) return payment;
    const inv = clone(inventory || {version: 1, items: [], coins: {}});
    inv.coins = payment.purse;
    const row = inv.items.find(i => i.id === id);
    if (row) { row.quantity += n; if (!row.sources?.includes('bought')) row.sources = [...(row.sources || []), 'bought']; }
    else inv.items.push({id, quantity: n, sources: ['bought']});
    return {inventory: inv, payment};
  }
  /* Vende al comercio la mitad del precio, pagado en las monedas que maneja ese comercio. */
  function sell(inventory, id, qty, shop) {
    if (!goodsFor(shop).some(g => g.id === id)) return {error: 'goods'};
    const n = Math.floor(qty), inv = clone(inventory || {items: [], coins: {}}), row = inv.items.find(i => i.id === id);
    if (!(n >= 1) || !row || row.quantity < n) return {error: 'qty'};
    const each = sellPrice(id, shop.vendor, shop); if (!each) return {error: 'goods'};
    const v = vendorOf(shop.vendor), {coins} = split(each * n, v.accepts.length === 1 ? v.accepts : ['gp', 'sp', 'cp']);
    row.quantity -= n; if (!row.quantity) inv.items = inv.items.filter(i => i !== row);
    const c = purse(inv.coins); for (const u of UNITS) c[u] += coins[u]; inv.coins = c;
    return {inventory: inv, received: coins};
  }

  return Object.freeze({PRICES, GOODS, SELL_RATE, priceFor, sellPrice, goodsFor, buy, sell, COIN, UNITS, NAMES, LONG, VENDORS, RULES, purse, value, format, parsePrice, split, accepts, pay, exchange, create, step, hasFood});
});
