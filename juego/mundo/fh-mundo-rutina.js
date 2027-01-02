/* Lumen · mundo sin cuadrícula — el día de cada quien: a qué hora se levanta, dónde trabaja, dónde come y cuándo duerme; y el comercio que eso mueve.
 * Son datos y cuentas, sin cuerpo ni dibujo: fh-mundo-vida pregunta «¿qué le toca ahora?» y se encarga de que llegue y lo haga. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-mundo-ropero.js') : root.FHMundoRopero, node ? require('./fh-mundo-economia.js') : root.FHMundoEconomia, node ? require('./fh-mundo-arnes.js') : root.FHMundoArnes));
  if (node) module.exports = api;
  root.FHMundoRutina = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Ropero, Economia, Arnes) {
  'use strict';
  const {hypot, min, max, floor, round, abs} = Math, DAY = 1440;
  /* Cada cosa que se puede hacer: con qué cuerpo (work), si se hace sentado o acostado (rest), y si la lluvia la corta (open). */
  const ACTS = Object.freeze({
    misa: {work:'reza', name:'oficia la misa'}, asiste: {rest:'sienta', name:'escucha la misa'},
    duerme: {rest: 'acuesta', name: 'duerme'}, come: {rest: 'sienta', act: 'come', name: 'come'}, bebe: {free: true, rest: 'sienta', act: 'bebe', name: 'bebe en la posada'}, descansa: {free: true, rest: 'sienta', name: 'descansa'}, labora: {rest: 'sienta', name: 'trabaja en lo suyo'}, despacha: {rest: 'sienta', name: 'atiende los asuntos del lugar'}, oye: {free: true, rest: 'sienta', name: 'reza en silencio'}, platica: {free: true, rest: 'sienta', name: 'platica en la plaza', open: true},
    vende: {work: 'ofrece', name: 'atiende su puesto', sells: true}, forja: {work: 'forja', name: 'trabaja en la forja', sells: true}, amasa: {work: 'amasa', name: 'amasa el pan'}, cocina: {work: 'cuida', name: 'cocina'}, atiende: {work: 'ofrece', name: 'atiende las mesas'}, cava: {work: 'cava', name: 'trabaja la tierra', open: true}, pesca: {work: 'pesca', name: 'pesca', open: true}, reza: {work: 'reza', name: 'reza'}, cuida: {work: 'cuida', name: 'cuida el templo'}, carga: {work: 'carga', name: 'trabaja', open: true}, entrena: {work: 'entrena', name: 'entrena'},
    pasea: {name: 'anda por la calle', open: true, stroll: true}, fuera: {name: 'vuelve a su casa', away: true},
    compra: {free: true, name: 'hace sus compras', open: true}, guardia: {duty: true, name: 'está de guardia'}, ronda: {duty: true, name: 'hace su ronda'}, corre: {name: 'corre por los techos', open: true}, casa: {name: 'se resguarda'},
    ganado: {name: 'cuida a los animales', care: true},
    toca: {work: 'saca', name: 'toca la campana'},
    acarrea: {name: 'acarrea agua', open: true, haul: true}, toma: {work: 'toma', name: 'toma agua'}, fuente: {work: 'toma', name: 'bebe en la fuente', open: true}
  });
  // Lee un día escrito como ['6:30 come casa', '7:30 forja fragua', …] y lo deja en orden.
  function day(list) { return list.map(t => { const [h, act, ...where] = t.split(' '), [a, b = 0] = h.split(':').map(Number); if (!ACTS[act]) throw Error('RUTINA_DESCONOCIDA: ' + act); return Object.freeze({at: a * 60 + b, act, where: where.join(' ') || 'casa', ...ACTS[act]}); }).sort((a, b) => a.at - b.at); }
  // Lo que toca a esa hora. Antes de la primera del día sigue valiendo la última de ayer.
  function at(plan, minutes) { const m = ((minutes % DAY) + DAY) % DAY; let e = plan[plan.length - 1]; for (const v of plan) if (v.at <= m) e = v; return e; }
  // La convocatoria comparte reloj con los vecinos simulados a distancia.
  const MISA = {inicio: 600, fin: 640, partes: [
    [0, 'Sean bienvenidos. Recordemos a quienes hoy no pudieron venir.'],
    [8, 'Quien tenga pan de sobra, que lo comparta con su vecino.'],
    [18, 'Inclinemos la cabeza. Pidamos amparo para quienes andan por los caminos.'],
    [30, 'Que no falte abrigo en nuestras casas ni consuelo en las horas difíciles.'],
    [37, 'Vayan en paz. Que sus manos lleven alivio a quien lo necesite.']
  ]};
  function convocar(place, gente) {
    for (const casa of ['templo','capilla']) {
      const altar = casa + '.altar';
      if (!place.spots[altar]) continue;
      const guia = gente.find(p => p.home === casa && p.day?.some(e => e.act === 'reza' && e.where === altar));
      if (!guia) continue;
      guia.misa = {at:MISA.inicio-20, act:'misa', where:altar, ...ACTS.misa};
      const libres = gente.filter(p => p !== guia && p.day?.length && p.home && !p.watch && !p.shop && !p.staff && !p.target && !p.stray &&
        !['duerme','corre','despacha','acarrea','cocina','atiende'].includes(at(p.day,MISA.inicio).act));
      const habitual = p => p.devout || p.day.some(e => e.act === 'oye' && e.where === casa);
      libres.sort((a,b) => Number(habitual(b))-Number(habitual(a)));
      const bancos = place.seats.filter(s => s.house?.id === casa && s.kind === 'sienta');
      libres.slice(0, Math.min(4,bancos.length)).forEach((p,i) => {
        p.misa = {at:MISA.inicio-30+i*3, act:'asiste', where:casa, ...ACTS.asiste};
      });
    }
  }
  function agenda(p, minutes, late = 0) {
    const m = ((minutes % DAY) + DAY) % DAY;
    return p.misa && m >= p.misa.at && m < MISA.fin ? p.misa : at(p.day, minutes+late);
  }
  // Nadie es un reloj: cada quien se adelanta o se atrasa siempre lo mismo, hasta 12 minutos.
  function slack(id) { let h = 7; for (const c of String(id)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h % 25 - 12; }

  /* Las calles: puntos y tramos. way() da por dónde ir de un lado a otro sin explorar toda la ciudad. */
  function streets({points = [], links = []} = {}) {
    const next = points.map(() => []); for (const [a, b] of links) { const l = hypot(points[a][0] - points[b][0], points[a][1] - points[b][1]); next[a].push([b, l]); next[b].push([a, l]); }
    const d2 = (p, q) => hypot(p[0] - q[0], p[1] - q[1]);
    function way(from, to, {least = 20} = {}) {
      if (!points.length || d2(from, to) < least) return []; const cost = points.map(p => { const d = d2(p, from); return d < 26 ? d * 1.15 : 1e9; }), back = points.map(() => -1), done = points.map(() => false); if (cost.every(c => c >= 1e9)) { let k = 0; points.forEach((p, i) => { if (d2(p, from) < d2(points[k], from)) k = i; }); cost[k] = d2(points[k], from); }
      for (;;) { let k = -1; for (let i = 0; i < points.length; i++) if (!done[i] && cost[i] < 1e9 && (k < 0 || cost[i] < cost[k])) k = i; if (k < 0) break; done[k] = true; for (const [n, l] of next[k]) if (cost[k] + l < cost[n]) { cost[n] = cost[k] + l; back[n] = k; } }
      let end = -1, best = 1e9; points.forEach((p, i) => { const d = d2(p, to), c = cost[i] + d * 1.15; if (cost[i] < 1e9 && d < 30 && c < best) { best = c; end = i; } }); if (end < 0) points.forEach((p, i) => { const c = cost[i] + d2(p, to) * 3; if (cost[i] < 1e9 && c < best) { best = c; end = i; } }); if (end < 0) return [];
      const out = []; for (let k = end; k >= 0; k = back[k]) out.unshift(points[k]); while (out.length > 1 && d2(from, out[1]) < d2(out[0], out[1])) out.shift(); while (out.length > 1 && d2(to, out[out.length - 2]) < d2(out[out.length - 1], out[out.length - 2])) out.pop(); return out;
    }
    return {points, links, way};
  }

  /* Por dónde se pasea la gente: las calles sin lo que cae cerca de una emboscada. exits: las orillas por donde se entra y se sale del pedazo dibujado. */
  const strolls = new WeakMap();
  function promenade(spec = {}) {
    if (strolls.has(spec)) return strolls.get(spec);
    const {points = [], links = []} = spec.streets || {}, calm = points.map(p => !(spec.encounters || []).some(e => hypot(p[0] - e.at[0], p[1] - e.at[1]) < e.r + 14)), next = points.map(() => []);
    for (const [a, b] of links) if (calm[a] && calm[b]) { next[a].push(b); next[b].push(a); }
    // Solo el tramo que se junta con el centro: lo que queda del otro lado de la emboscada no cuenta.
    const seen = new Set(); let core = []; points.forEach((p, i) => { if (!calm[i] || seen.has(i)) return; const part = [i]; seen.add(i); for (const k of part) for (const n of next[k]) if (!seen.has(n)) { seen.add(n); part.push(n); } if (part.length > core.length) core = part; });
    // El corazón del pueblo es donde están las bancas de la plaza o del patio: ahí pasa más gente que en las orillas.
    const seats = (spec.things || []).filter(t => t.group === 'plaza' || t.group === 'patio'), heart = seats.length ? [seats.reduce((n, t) => n + t.x, 0) / seats.length, seats.reduce((n, t) => n + t.z, 0) / seats.length] : (spec.spawn || [0, 0]).slice(0, 2), l = core.map(i => points[i]), busy = l.flatMap(p => { const d = hypot(p[0] - heart[0], p[1] - heart[1]); return Array(d < 20 ? 4 : d < 38 ? 2 : 1).fill(p); });
    const out = {points: l, busy, heart, exits: core.filter(i => next[i].length < 2).map(i => points[i])}; if (!out.exits.length) out.exits = out.points.slice(0, 1);
    strolls.set(spec, out); return out;
  }
  // Dónde anda a esa hora quien pasea y nadie ve: cambia de esquina cada pocos minutos, y siempre sale lo mismo.
  function wander(spec, id, minutes) { const l = promenade(spec).busy; if (!l.length) return null; let h = 2166136261; for (const c of id + '/' + floor(minutes / 6)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 15; return l[(h >>> 0) % l.length]; }

  /* Lo que se compra y se vende, en piezas de cobre. Precios del SRD 5.1; lo que ahí no viene (fruta, pescado, huevos) es de la casa. */
  const GOODS = Object.freeze({
    // Lo que se saca de un cuerpo (fh-mundo-despojos).
    piel_cruda: {name: 'Piel cruda', cost: 100}, hueso: {name: 'Huesos', cost: 5}, organo: {name: 'Órgano en frasco', cost: 150}, glandula: {name: 'Glándula', cost: 300}, gelatina: {name: 'Gelatina de cieno', cost: 20}, pieza: {name: 'Pieza de autómata', cost: 250},
    pan: {name: 'Hogaza de pan', cost: 2, food: 1}, pastel: {name: 'Pastel de carne', cost: 8, food: 1}, fruta: {name: 'Fruta de temporada', cost: 1, food: 1}, verdura: {name: 'Verdura', cost: 1, food: 1}, queso: {name: 'Trozo de queso', cost: 10, food: 1}, huevos: {name: 'Media docena de huevos', cost: 6, food: 1}, pescado: {name: 'Pescado fresco', cost: 5, food: 1}, carne: {name: 'Trozo de carne', cost: 30, food: 1},
    cerveza: {name: 'Tarro de cerveza', cost: 4, now: 1}, vino: {name: 'Jarra de vino', cost: 20, now: 1}, comida: {name: 'Comida del día', cost: 30, now: 1}, cuarto: {name: 'Cuarto privado', cost: 50, now: 1, sleep: 1}, cuarto_lujo: {name: 'Cuarto de lujo', cost: 200, now: 1, sleep: 1},
    ganzuas: {name: 'Kit de ladrón', cost: 500},
    raciones: {name: 'Raciones de un día', cost: 50}, antorcha: {name: 'Antorcha', cost: 1}, aceite: {name: 'Frasco de aceite', cost: 10}, cuerda: {name: 'Cuerda de cáñamo, 50 pies', cost: 100}, mochila: {name: 'Mochila', cost: 200}, morral: {name: 'Morral de cuero', cost: 100}, bolsa: {name: 'Bolsa de cintura', cost: 50}, costal: {name: 'Costal', cost: 1}, zurron: {name: 'Zurrón de cazador', cost: 150}, armazon: {name: 'Mochila de carga', cost: 400}, cartera: {name: 'Cartera de estudioso', cost: 250}, bolsita: {name: 'Bolsita de cordón', cost: 20}, estuche: {name: 'Estuche de frascos', cost: 100}, carcaj: {name: 'Carcaj', cost: 100}, saco: {name: 'Saco de dormir', cost: 100}, farol: {name: 'Farol con capucha', cost: 500}, pocion: {name: 'Poción de curación', cost: 5000},
    harina: {name: 'Libra de harina', cost: 2}, sal: {name: 'Libra de sal', cost: 5}, cera: {name: 'Libra de cera', cost: 20}, ceramica: {name: 'Vasija de barro', cost: 20}, hierbas: {name: 'Manojo de hierbas medicinales', cost: 50}, tejidos: {name: 'Yarda de tejido', cost: 50}, // precios de Eirden
    daga: {name: 'Daga', cost: 200}, martillo: {name: 'Martillo', cost: 100}, clavos: {name: 'Diez pitones de hierro', cost: 100}, flechas: {name: 'Veinte flechas', cost: 100}, virotes: {name: 'Veinte virotes', cost: 100}, flecha: {name: 'Flecha', cost: 5}, virote: {name: 'Virote', cost: 5}, herradura: {name: 'Herradura', cost: 20}, lena: {name: 'Brazada de leña', cost: 4}, heno: {name: 'Paca de heno', cost: 4}, piedra: {name: 'Piedra labrada', cost: 6}, espada: {name: 'Espada corta', cost: 1000},
    acero: {name: 'Barra de acero', cost: 80, rare: true},
    espada_larga: {name: 'Espada larga', cost: 1500, rare: true},
    ...Economia.goods,
    ...Ropero.goods, // la ropa: fh-mundo-ropero
    ...Arnes.goods // las armaduras: fh-mundo-arnes
  });
  const coins = cp => { const g = floor(cp / 100), s = floor(cp % 100 / 10), c = cp % 10; return [g && g + ' po', s && s + ' pp', c && c + ' pc'].filter(Boolean).join(' ') || '0 pc'; };
  /* El mercado: tiendas con existencias y caja. Los vecinos también compran, así que lo que se llevan ya no está; cada madrugada se resurte. */
  function market(shops = {}, {saved = null, purse = 1500, supplyManaged = {}, settlement = null, regional = false, worldTrade = null} = {}) {
    const all = {}, ok = saved && typeof saved === 'object' ? saved : {};
    const economy = settlement ? Economia.create(ok.economy, settlement) : null;
    const permits = good => worldTrade ? worldTrade.catalog.includes(good) : Economia.canBlacksmithCraft(good);
    if (economy && worldTrade) Object.defineProperty(economy, 'stock', {
      enumerable: true, get: () => worldTrade.local().stock
    });
    const warGoods = ['acero', 'espada_larga'];
    for (const [id, s] of Object.entries(shops)) {
      /* moved: lo de vestir que esta tienda le dejó a los oficios; en una partida vieja se va de su estante una sola vez */ const old = ok.shops?.[id], was = old && s.moved && !old.v ? {...old, stock: Object.fromEntries(Object.entries(old.stock || {}).filter(([g]) => !GOODS[g]?.wear || Object.hasOwn(s.goods, g)))} : old, full = id === 'herreria' ? Object.fromEntries([...Object.entries(Economia.tools).filter(([good]) => permits(good)), ...Object.entries(s.goods || {}).filter(([good]) => Arnes.of(good))]) : {...s.goods};
      if (id !== 'herreria' && s.goods.cuerda) full.ganzuas = 2;
      const stock = Object.fromEntries(Object.entries(full).map(([g, n]) => [g, was?.stock?.[g] ?? n]));
      if (id !== 'herreria') {
        for (const [g, n] of Object.entries(was?.stock || {})) {
          if (Object.hasOwn(GOODS, g) && !(g in stock) && !Object.hasOwn(Economia.imports, g)) stock[g] = n;
        }
      }
      if (economy && id === 'almacen') {
        for (const g of [...Object.keys(Economia.imports), ...Object.values(Economia.supplies)]) {
          if (!(g in stock)) stock[g] = was?.stock?.[g] ?? 0;
        }
      }
      if (worldTrade && (id === 'almacen' || id === 'herreria')) for (const good of warGoods) {
        if ((id === 'herreria') !== permits(good)) continue;
        Object.defineProperty(stock, good, {
          enumerable: true,
          get: () => worldTrade.local().goods[good] || 0,
          set: n => { worldTrade.local().goods[good] = n; }
        });
      }
      all[id] = {id, name: s.name, front: s.front, craft: s.craft || null, coins: was?.coins ?? s.coins ?? 2000, full, stock};
    }
    const me = {shops: all, purse: ok.purse ?? purse, bag: {...(ok.bag || {})}, day: ok.day ?? null, sales: 0, economy};
    const category = good => Economia.category(good, GOODS[good]);
    const adjust = (good, n) => Economia.change(economy, category(good), n);
    const multiplier = good => Economia.getPriceMultiplier(economy, category(good));
    me.price = (good, k = 1) => max(1, round(GOODS[good].cost * k * multiplier(good)));
    me.worth = good => floor(GOODS[good].cost * multiplier(good) / 2);
    me.receive = (good, n) => adjust(good, n * 2);
    // El herrero solo trata herramientas y, si las hace, armaduras de hierro.
    const smith = good => permits(good) || !!all.herreria && !!Arnes.of(good) && Object.hasOwn(all.herreria.full, good); me.smithAllows = smith;
    const toolKey = (id, source) => source + ':' + id;
    me.toolWear = (id, source) => economy && Object.hasOwn(Economia.repairable, id) ? economy.wear[toolKey(id, source)] || 0 : 0;
    me.wearTool = (id, source) => {
      if (!economy || !Object.hasOwn(Economia.repairable, id)) return false;
      const key = toolKey(id, source), previous = me.toolWear(id, source);
      economy.wear[key] = min(100, previous + 20);
      return economy.wear[key] !== previous;
    };
    me.repairCost = (id, source) => me.toolWear(id, source) ? max(1, round(Economia.repairable[id] * multiplier(id))) : 0;
    me.repair = (id, source) => {
      const smith = all.herreria, cost = me.repairCost(id, source);
      if (!smith || !cost) return {ok: false, why: 'No hay una herramienta gastada que pueda reparar.'};
      if (me.purse < cost) return {ok: false, why: 'No te alcanza para la reparación.'};
      me.purse -= cost;
      smith.coins += cost;
      delete economy.wear[toolKey(id, source)];
      return {ok: true, cost};
    };
    me.caravan = () => {
      if (!economy || !all.almacen) return false;
      for (const [g, n] of Object.entries(Economia.delivery(economy))) {
        const stock = all.almacen.stock;
        stock[g] = Object.hasOwn(Economia.imports, g) ? max(stock[g] || 0, n) : (stock[g] || 0) + n;
      }
      return true;
    };
    me.economyDay = n => {
      if (!economy || economy.day !== null && n <= economy.day) return false;
      const previous = economy.day;
      economy.day = n;
      const cadence = settlement === 'pueblo' ? 2 : 3;
      if (!regional && all.almacen && economy.nextCaravanDay === null) economy.nextCaravanDay = (previous ?? n) + cadence;
      // Las reservas están acotadas. Limita la simulación al recuperar un calendario muy antiguo.
      const firstDay = max(previous === null ? n + 1 : previous + 1, n - 365);
      if (economy.nextCaravanDay !== null && economy.nextCaravanDay < firstDay) {
        economy.nextCaravanDay += Math.ceil((firstDay - economy.nextCaravanDay) / cadence) * cadence;
      }
      for (let day = firstDay; day <= n; day++) {
        Economia.consumeDay(economy);
        if (!regional && economy.nextCaravanDay === day) {
          me.caravan();
          economy.nextCaravanDay += cadence;
        }
      }
      return true;
    };
    me.dawn = n => {
      if (me.day !== null && n <= me.day) return false;
      const first = me.day === null;
      me.day = n;
      if (!regional) me.economyDay(n);
      if (first) return !!economy;
      for (const [id, shop] of Object.entries(all)) {
        for (const g in shop.full) {
          if (GOODS[g].rare || supplyManaged[id]?.includes(g) || Object.hasOwn(Economia.imports, g)) continue;
          if (economy && category(g) && economy.stock[category(g)] < 30) continue;
          shop.stock[g] = max(shop.stock[g] || 0, shop.full[g]);
        }
        shop.coins = max(shop.coins, shops[id].coins ?? 2000);
      }
      return true;
    };
    me.buy = (id, good, k = 1, requested = 1) => {
      const shop = all[id], c = GOODS[good] && me.price(good, k);
      if (!shop || !c || !(shop.stock[good] > 0) || id === 'herreria' && !smith(good)) return {ok: false, why: 'Ya no queda.'};
      const n = min(max(1, floor(requested)), shop.stock[good], floor(me.purse / c));
      if (!n) return {ok: false, why: `Te falta dinero: cuesta ${coins(c)}.`};
      me.purse -= c * n;
      shop.coins += c * n;
      shop.stock[good] -= n;
      if (!GOODS[good].now) me.bag[good] = (me.bag[good] || 0) + n;
      if (!Object.hasOwn(Economia.imports, good)) adjust(good, -2 * n);
      return {ok: true, cost: c * n, n};
    };
    // Varias cosas de una vez, todas o ninguna, con el precio de este momento.
    me.buyAll = (id, goods, k = 1) => {
      const shop = all[id]; if (!shop || id === 'herreria' && !goods.every(smith) || !goods.length || new Set(goods).size !== goods.length || goods.some(g => !GOODS[g] || !(shop.stock[g] > 0))) return {ok: false, why: 'Ya no está completo.'};
      const c = goods.reduce((n, g) => n + me.price(g, k), 0); if (me.purse < c) return {ok: false, why: `Te falta dinero: cuesta ${coins(c)}.`};
      me.purse -= c; shop.coins += c; for (const g of goods) { shop.stock[g]--; me.bag[g] = (me.bag[g] || 0) + 1; adjust(g, -2); } return {ok: true, cost: c, n: goods.length};
    };
    me.sell = (id, good) => {
      const shop = all[id];
      if (!shop || !GOODS[good] || !(me.bag[good] > 0)) return {ok: false, why: 'No traes de eso.'};
      if (id === 'herreria' && !smith(good)) return {ok: false, why: 'Aquí solo compro herramientas y materiales de trabajo.'};
      const c = me.worth(good);
      if (c < 1) return {ok: false, why: 'Eso no vale nada aquí.'};
      if (shop.coins < c) return {ok: false, why: 'No tiene con qué pagarte.'};
      me.purse += c;
      shop.coins -= c;
      if (!--me.bag[good]) delete me.bag[good];
      shop.stock[good] = (shop.stock[good] || 0) + 1;
      if (!Object.hasOwn(Economia.imports, good)) me.receive(good, 1);
      return {ok: true, cost: c};
    };
    me.visit = (id, rnd = Math.random, wants = null, most = Infinity) => {
      const shop = all[id];
      if (!shop) return null;
      const list = Object.keys(shop.stock).filter(g => GOODS[g] && shop.stock[g] > 0 && !GOODS[g].sleep && !GOODS[g].wear && (GOODS[g].food || GOODS[g].cost <= 10) && me.price(g) <= most);
      const options = wants ? wants.filter(g => list.includes(g)).slice(0, 3) : list;
      if (!options.length) return null;
      const good = options[floor(rnd() * options.length)], cost = me.price(good);
      shop.stock[good]--;
      shop.coins += cost;
      me.sales++;
      return {good, cost, name: GOODS[good].name};
    };
    me.save = () => ({purse: me.purse, bag: me.bag, day: me.day, ...(economy && {economy}), shops: Object.fromEntries(Object.entries(all).map(([k, s]) => [k, {coins: s.coins, stock: s.stock, v: 1}]))});
    return me;
  }
  return {ACTS, MISA, convocar, agenda, day, at, slack, streets, promenade, wander, GOODS, coins, market, DAY};
});
