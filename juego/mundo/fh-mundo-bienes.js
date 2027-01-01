/* Lumen · lo que tiene cada vecino: su bolsa, su arcón y lo que recuerda de su despensa. Y lo que se robó, hasta que alguien lo nota.
 * Nadie sabe de lejos qué falta en su casa: compra según lo último que vio al estar ahí. Un robo se descubre cuando el dueño mira.
 * Puro: sin cuerpos ni dibujo. Dinero en cobre. Ingresos de la casa, a partir de los jornales del SRD 5.1. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-mundo-rutina.js') : root.FHMundoRutina));
  if (node) module.exports = api;
  root.FHMundoBienes = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Rutina) {
  'use strict';
  const {floor, max, min, round} = Math, {GOODS} = Rutina, plain = v => !!v && typeof v === 'object' && !Array.isArray(v), num = v => Number.isFinite(v) && v >= 0 ? floor(v) : 0, mod = v => floor(((v ?? 10) - 10) / 2);
  // Lo que gana al día según lo que es, y lo que suele guardar.
  const DAY = p => p.beingId === 'noble' ? 600 : p.shop ? 100 : p.watch ? 60 : p.beingId === 'priest' ? 40 : 20, SPEND = .7, KEEPS = {noble: ['vino', 'tejidos', 'pocion'], priest: ['cera', 'hierbas', 'pocion'], guard: ['daga', 'raciones'], commoner: ['tejidos', 'ceramica', 'daga', 'cera']};
  const seed = id => { let h = 23; for (const c of String(id)) h = (h * 41 + c.codePointAt(0)) >>> 0; return () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296; };
  const bag = v => { const o = {}; if (plain(v)) for (const g in v) if (GOODS[g] && num(v[g])) o[g] = num(v[g]); return o; };
  const LOCK = 13, FORCE = 15, NOTICE = 14;
  function create({people = [], hogar = null, saved = null, rnd = Math.random} = {}) {
    const all = {}, s = plain(saved) ? saved : {}, was = plain(s.all) ? s.all : {}; const me = {all, cases: Array.isArray(s.cases) ? s.cases.filter(plain) : [], thefts: Array.isArray(s.thefts) ? s.thefts.filter(t => plain(t) && t.from && t.good).slice(-60) : [], loot: {}, fine: num(s.fine), changes: 0};
    if (plain(s.loot)) for (const k in s.loot) { const b = bag(s.loot[k]); if (Object.keys(b).length) me.loot[k] = b; }
    for (const p of people) if (p.day && p.home) { const r = seed(p.id), v = was[p.id], d = DAY(p), o = all[p.id] = {id: p.id, home: p.home, gana: d, bolsa: num(v?.bolsa ?? d * (.4 + r() * .8)), arca: num(v?.arca ?? d * (4 + r() * 12)), cosas: v ? bag(v.cosas) : {}, abierta: !!v?.abierta, sabe: Array.isArray(v?.sabe) ? v.sabe.filter(g => GOODS[g]) : null, sal: num(v?.sal)}; if (!v) for (const g of KEEPS[p.beingId] || KEEPS.commoner) if (r() < .4) o.cosas[g] = 1; if (!o.sabe) remember(o); }
    // De quien hoy no está cargado (el teléfono trae a menos gente) se guarda lo suyo tal cual.
    const rest = {}; for (const id of Object.keys(was).slice(0, 80)) if (!all[id] && plain(was[id])) rest[id] = was[id];
    function remember(o) { const h = hogar?.homes[o.home]; o.sabe = h ? h.comida.map(f => f.good) : []; o.sal = h?.sal || 0; }
    const hot = (from, good, n = 1) => { (me.loot[from] ||= {})[good] = (me.loot[from][good] || 0) + n; };
    Object.assign(me, {
      // Lo que cree que falta: según lo que recuerda, no según lo que hay.
      wants(p) { const o = all[p.id]; return !hogar ? null : o ? hogar.wants(o.home, o.sabe, o.sal) : hogar.wants(p.home); },
      purse: p => all[p.id] ? all[p.id].bolsa : Infinity, pay(p, n) { const o = all[p.id]; if (o) { o.bolsa = max(0, o.bolsa - n); me.changes++; } },
      /* Está en su casa y mira: se acuerda de lo que hay, rellena su bolsa y, si falta algo robado, puede que lo note. Devuelve lo que notó. */
      look(p, minute = 0) {
        const o = all[p.id]; if (!o) return []; remember(o); if (o.bolsa < o.gana * .5 && o.arca > 0) { const n = min(o.arca, o.gana); o.arca -= n; o.bolsa += n; } const mine = me.thefts.filter(t => !t.known && (t.owner ? t.owner === p.id : t.from === o.home || t.shop && t.from === p.shop) && !(t.tried || []).includes(p.id)); if (!mine.length) return [];
        const box = mine.some(t => t.owner), sure = box || floor(rnd() * 20) + 1 + mod(p.wits?.wis) >= NOTICE - 2 * mine.length; me.changes++; for (const t of mine) if (sure) { t.known = true; t.noticed = minute; } else (t.tried ||= []).push(p.id); return sure ? mine : [];
      },
      // Tomar algo ajeno. Devuelve si había.
      takeFood(home, good, sal, minute) { const h = hogar?.homes[home], f = h?.comida.filter(f => f.good === good && !!f.sal === !!sal).sort((a, b) => a.hasta - b.hasta)[0]; if (!f) return false; hogar.remove(home, f); me.thefts.push({from: home, good, minute}); hot(home, good); me.changes++; return true; },
      takeShelf(shop, good, market, minute) { const s = market.shops[shop]; if (!(s?.stock[good] > 0)) return false; s.stock[good]--; me.thefts.push({from: shop, shop: true, good, minute}); hot(shop, good); me.changes++; return true; },
      takeChest(id, minute) { const o = all[id]; if (!o) return null; const got = {coins: o.arca, bag: {...o.cosas}}; if (!got.coins && !Object.keys(got.bag).length) return null; o.arca = 0; o.cosas = {}; me.thefts.push({from: o.home, owner: id, good: 'arcón', coins: got.coins, minute}); for (const g in got.bag) hot(o.home, g, got.bag[g]); me.changes++; return got; },
      open(id, v = true) { if (all[id]) { all[id].abierta = v; me.changes++; } },
      worth: list => list.reduce((n, t) => n + (t.coins || 0) + (GOODS[t.good]?.cost || 0), 0), charge(value) { me.fine += max(50, round(value * 2)); me.changes++; return me.fine; },
      // Lo robado que todavía se trae encima, para devolverlo.
      stolen(have) { const o = {}; for (const k in me.loot) for (const g in me.loot[k]) o[g] = min(have[g] || 0, (o[g] || 0) + me.loot[k][g]); for (const g in o) if (!o[g]) delete o[g]; return o; }, clear() { for (const c of me.cases) if (c.state === 'identificado') c.state = 'pagado'; me.fine = 0; me.loot = {}; me.thefts = me.thefts.filter(t => !t.known); me.changes++; },
      dawn() { for (const o of Object.values(all)) { o.bolsa += o.gana; o.arca += max(0, o.bolsa - o.gana * 1.5) * (1 - SPEND) | 0; o.bolsa = min(o.bolsa, floor(o.gana * 1.5)); } me.changes++; },
      save: () => ({cases: me.cases.map(c => ({...c})), all: {...rest, ...Object.fromEntries(Object.values(all).map(({id, bolsa, arca, cosas, abierta, sabe, sal}) => [id, {bolsa, arca, cosas, abierta, sabe, sal}]))}, thefts: me.thefts.slice(-60), loot: me.loot, fine: me.fine})
    }); return me;
  }
  return {create, LOCK, FORCE, NOTICE, DAY};
});
