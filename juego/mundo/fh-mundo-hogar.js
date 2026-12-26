/* Lumen · mundo sin cuadrícula — la casa por dentro: cuánta agua queda en la tinaja y qué hay en la despensa.
 * El agua no aparece sola: alguien la saca del pozo y la vacía. La comida se guarda según lo que es, se come primero lo que se va a echar a perder y lo que se pasa, se tira.
 * Puro: sin cuerpos ni dibujo. fh-mundo-vida lo usa para decidir y fh-mundo-tienda lo dibuja. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoHogar = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {min, max, floor, round} = Math, DAY = 1440;
  // En litros. Una cubeta del manual son 3 galones; una persona bebe un galón al día y gasta otro tanto en cocinar y lavarse.
  const CUBETA = 11, TINAJA = 44, BEBE = 1, COCINA = 4, POCA = .28, BASTA = .8, CABEN = 12;
  /* Cómo se guarda cada cosa. dias: lo que aguanta; sal: los días que aguanta salado; en: dónde va (repisa de arriba, de en medio, de abajo o colgado). */
  const GUARDA = Object.freeze({
    pan: {dias: 4, en: 'arriba', como: 'envuelto, en la repisa seca'}, pastel: {dias: 2, en: 'arriba', como: 'tapado, para comerse pronto'}, queso: {dias: 30, en: 'arriba', como: 'en rueda, en la repisa seca'},
    fruta: {dias: 6, en: 'medio', como: 'en canasta, sin encimarse'}, huevos: {dias: 12, en: 'medio', como: 'en canasta con paja'}, raciones: {dias: 60, en: 'medio', como: 'secas, en su bolsa'},
    verdura: {dias: 8, en: 'abajo', como: 'en lo fresco, junto al piso'}, harina: {dias: 60, en: 'abajo', como: 'en costal cerrado'},
    pescado: {dias: 1, sal: 20, en: 'cuelga', como: 'colgado'}, carne: {dias: 2, sal: 30, en: 'cuelga', como: 'colgada'}
  });
  const seedOf = id => { let h = 17; for (const c of String(id)) h = (h * 37 + c.codePointAt(0)) >>> 0; return () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296; };

  /* homes: [{id, bocas}]. minute: el minuto del juego al empezar. */
  function create({homes = [], saved = null, minute = 0} = {}) {
    const all = {}, num = (v, a, b, d) => Number.isFinite(v) ? max(a, min(b, v)) : d; let changes = 0;
    const load = l => Array.isArray(l) ? l.filter(f => f && GUARDA[f.good] && Number.isFinite(f.hasta)).slice(0, CABEN).map(f => ({good: f.good, hasta: f.hasta, sal: !!f.sal})) : null;
    for (const h of homes) { const r = seedOf(h.id), was = saved?.[h.id], v = all[h.id] = {id: h.id, bocas: h.bocas || 3, sola: !!h.sola, fuera: 0, agua: num(was?.agua, 0, TINAJA, TINAJA * (.35 + r() * .5)), sal: num(was?.sal, 0, 60, 6 + floor(r() * 10)), comida: load(was?.comida) || []}; if (!was) for (const g of ['pan', 'queso', 'verdura', 'pescado', 'huevos', 'fruta', 'pan', 'carne', 'harina']) if (r() < .62) put(v, g, minute - r() * DAY * .5); }
    function put(h, good, at) { const G = GUARDA[good]; if (!G || h.comida.length >= CABEN) return false; const sal = !!G.sal && h.sal > 0; if (sal) h.sal--; h.comida.push({good, sal, hasta: at + (sal ? G.sal : G.dias) * DAY}); changes++; return true; }
    const eats = h => h.comida.filter(f => f.good !== 'harina').sort((a, b) => a.hasta - b.hasta)[0] || null, drop = (h, f) => { h.comida.splice(h.comida.indexOf(f), 1); changes++; }, wet = (h, l) => { const was = round(h.agua / 2); h.agua = max(0, min(TINAJA, h.agua + l)); if (round(h.agua / 2) !== was) changes++; };
    const me = {
      homes: all, get changes() { return changes; }, has: id => !!all[id], level: id => (all[id]?.agua || 0) / TINAJA, food: id => all[id] ? all[id].comida.filter(f => f.good !== 'harina').length : 0,
      // ¿Hace falta ir por agua? Si otro de la casa ya fue, no.
      dry: id => !!all[id] && me.level(id) < POCA && !all[id].fuera, enough: id => me.level(id) >= BASTA,
      take: id => { if (all[id]) { all[id].fuera++; changes++; } }, leave: id => { if (all[id]?.fuera) { all[id].fuera--; changes++; } }, pour: (id, l = CUBETA) => { if (all[id]) wet(all[id], l); },
      drink: (id, l = BEBE) => { const h = all[id]; if (!h || h.agua < l) return false; wet(h, -l); return true; },
      // Lo que falta en casa: lo que no hay va primero. Llena, nada.
      // sabe y sal: lo que recuerda quien compra; sin eso, lo que hay de verdad.
      wants: (id, sabe = null, sal = null) => { const h = all[id]; if (!h) return []; const has = sabe || h.comida.map(f => f.good); if (has.length >= CABEN - 2) return []; const n = g => has.filter(f => f === g).length, l = Object.keys(GUARDA).filter(g => g !== 'raciones').sort((a, b) => n(a) - n(b)); return (sal ?? h.sal) < 3 ? ['sal', ...l] : l; },
      remove: (id, f) => { if (all[id]?.comida.includes(f)) drop(all[id], f); },
      store: (id, good, at) => { const h = all[id]; if (!h) return false; if (good === 'sal') { h.sal = min(60, h.sal + 10); return true; } return put(h, good, at); },
      // Se come primero lo que está por pasarse. Con agua en la tinaja, también se bebe.
      eat: id => { const h = all[id]; if (!h) return null; const f = eats(h); if (f) drop(h, f); return f ? f.good : null; },
      // El gasto de todos los días y lo que se echó a perder. En las casas de los que no se ven, alguien también surte.
      pass(minutes, now) { if (!(minutes > 0)) return; for (const id in all) { const h = all[id]; wet(h, -h.bocas * COCINA * minutes / DAY); for (const f of [...h.comida]) if (f.hasta < now) drop(h, f); if (h.sola) supply(h, now); } },
      // Pasaron horas de golpe: se bebió, se comió y alguien fue por más.
      skip(minutes, now) { if (!(minutes > 0)) return; me.pass(minutes, now); for (const id in all) { const h = all[id]; h.fuera = 0; wet(h, -h.bocas * BEBE * 4 * minutes / DAY); for (let n = floor(h.bocas * 2 * min(3 * DAY, minutes) / DAY); n > 0; n--) { const f = eats(h); if (f) drop(h, f); } supply(h, now); } },
      // Para leerlo: cuántos hay de cada cosa, cómo está guardada y cuánto le queda.
      list: (id, now) => { const h = all[id], by = {}; if (!h) return []; for (const f of h.comida) { const k = f.good + (f.sal ? '+' : ''), v = by[k] ||= {good: f.good, sal: f.sal, n: 0, dias: 1e9, como: GUARDA[f.good].como}; v.n++; v.dias = min(v.dias, max(0, floor((f.hasta - now) / DAY))); } return Object.values(by).sort((a, b) => a.dias - b.dias); },
      say: id => { const k = me.level(id); return k < .04 ? 'vacía' : k < POCA ? 'casi vacía' : k < .62 ? 'a la mitad' : k < .9 ? 'casi llena' : 'llena'; },
      save: () => Object.fromEntries(Object.values(all).map(h => [h.id, {agua: round(h.agua * 10) / 10, sal: h.sal, comida: h.comida}]))
    };
    function supply(h, now) { if (h.agua < TINAJA * POCA) wet(h, CUBETA * 2); if (h.comida.length < h.bocas + 1) for (const g of me.wants(h.id).filter(g => GUARDA[g]).slice(0, 3)) put(h, g, now); }
    return me;
  }
  return {create, GUARDA, CUBETA, TINAJA, CABEN, POCA, BASTA};
});
