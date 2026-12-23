/* Lumen · mundo sin cuadrícula — lo que se trae puesto, y dónde queda lo que uno se quita.
 * El equipo va en tres piezas: 'peto' (lo principal), 'resto' (casco, hombreras, brazos y piernas) y 'armas' (con su escudo).
 * Cada pieza está puesta (null) o en un solo lugar del mundo. Como no hay lista aparte, no se puede perder ni duplicar.
 * Tiempos de ponerse y quitarse: SRD 5.2.1 (D&D 2024; iguales a los de 2014). Partirlos por piezas, la CA a medias y el mal dormir son reglas de la casa. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(...(node ? [require('./fh-mundo-cosas.js'), require('./fh-mundo-forja.js')] : [root.FHMundoCosas, root.FHMundoForja])));
  if (node) module.exports = api;
  root.FHMundoEquipo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, J) {
  'use strict';
  const {min, max, floor, hypot, PI} = Math, PARTS = Object.freeze(['peto', 'resto', 'armas']);
  // on y off: minutos de ponerse y quitarse todo. half: los del 'resto' solo. sleep: cuánto rinde dormir con todo, o a medias.
  const TYPES = Object.freeze({
    ninguna: {name: 'Ropa de viaje', on: 1, off: 1, halfOn: 0, halfOff: 0, sleep: .95, half: .95, dex: 99},
    ligera: {name: 'Armadura ligera', on: 1, off: 1, halfOn: 0, halfOff: 0, sleep: .9, half: .95, dex: 99},
    media: {name: 'Armadura media', on: 5, off: 1, halfOn: 2, halfOff: 1, sleep: .65, half: .85, dex: 2},
    pesada: {name: 'Armadura pesada', on: 10, off: 5, halfOn: 4, halfOff: 2, sleep: .5, half: .8, dex: 0}
  });
  const ARMOR = Object.freeze({none: ['ninguna', 10, 'Sin armadura'], padded: ['ligera', 11, 'Acolchada'], leather: ['ligera', 11, 'Cuero'], 'studded-leather': ['ligera', 12, 'Cuero tachonado'], hide: ['media', 12, 'Pieles'], 'chain-shirt': ['media', 13, 'Camisa de malla'], 'scale-mail': ['media', 14, 'Escamas'], breastplate: ['media', 14, 'Coraza'], 'half-plate': ['media', 15, 'Media armadura'], 'ring-mail': ['pesada', 14, 'Anillas'], 'chain-mail': ['pesada', 16, 'Cota de malla'], splint: ['pesada', 17, 'Bandas'], plate: ['pesada', 18, 'Placas']});
  // put: minutos de acomodarlo. get: minutos de más al recuperarlo. reach: desde dónde se alcanza.
  const WHERE = Object.freeze({
    mano: {name: 'A la mano', info: 'junto a tu cabeza; lo alcanzas sin levantarte', put: 1, get: 0, reach: 2.4},
    piso: {name: 'En el piso', info: 'lo sueltas donde caiga; luego hay que juntarlo', put: 0, get: 1, reach: 1.8},
    orden: {name: 'Acomodado a un lado', info: 'ordenado contra la pared', put: 2, get: 0, reach: 1.8},
    baul: {name: 'En el baúl', info: 'guardado; hay que abrirlo', put: 1, get: 1, reach: 1.9}, soporte: {name: 'En el soporte', info: 'cada pieza en su lugar', put: 2, get: 0, reach: 1.9}, mesa: {name: 'Sobre la mesa', info: 'a la vista', put: 1, get: 0, reach: 2}
  });
  const MODES = Object.freeze({comodo: {name: 'Cómodo', off: ['peto', 'resto', 'armas']}, listo: {name: 'Preparado', off: ['resto', 'armas']}, puesto: {name: 'Con toda la armadura', off: ['armas']}});
  const mod = v => floor(((v ?? 10) - 10) / 2), place = v => v && typeof v === 'object' && WHERE[v.where] && typeof v.map === 'string' && Array.isArray(v.at) && v.at.length === 3 && v.at.every(Number.isFinite) ? {map: v.map, where: v.where, at: v.at.map(n => +n.toFixed(3)), yaw: Number.isFinite(v.yaw) ? +v.yaw.toFixed(3) : 0, name: String(v.name || '').slice(0, 60)} : null;

  function create({saved = null, armorId = 'none', shield = false, armed = true} = {}) {
    const [type, base, title] = ARMOR[armorId] || ARMOR.none, T = TYPES[type], plain = type === 'ninguna', away = {peto: place(saved?.peto), resto: plain ? null : place(saved?.resto), armas: armed ? place(saved?.armas) : null};
    // Sin peto no se queda uno con las hombreras: si una ficha guardada viene así, el resto está con el peto.
    if (away.peto && !plain && !away.resto) away.resto = {...away.peto};
    const has = p => p === 'armas' ? armed : p !== 'resto' || !plain, worn = (p, a = away) => has(p) && !a[p], level = (a = away) => worn('peto', a) ? plain || worn('resto', a) ? 'todo' : 'media' : 'nada';
    const ac = (dex, a = away) => { const l = level(a), kept = l === 'todo' ? base : l === 'media' ? 10 + floor((base - 10) * .6) : 10, d = mod(dex); return kept + (l === 'nada' ? d : min(T.dex, d)) + (shield && worn('armas', a) ? 2 : 0); };
    const quality = (a = away) => ({todo: T.sleep, media: T.half, nada: 1})[level(a)];
    // Minutos de armadura entre un estado y otro; las armas no cuentan, son una acción.
    const dress = (list, a = away) => { const p = list.includes('peto') && a.peto, r = list.includes('resto') && a.resto; return p && (r || plain) ? T.on : p ? T.on - T.halfOn : r ? T.halfOn : 0; }, strip = (list, a = away) => { const p = list.includes('peto') && worn('peto', a), r = list.includes('resto') && worn('resto', a); return p ? T.off - (r || plain ? 0 : T.halfOff) : r ? T.halfOff : 0; };
    const fetch_ = (list, a) => max(0, ...list.filter(p => p !== 'armas' && a[p]).map(p => WHERE[a[p].where].get));
    const me = {
      type, title, armed, shield, plain, get away() { return {...away}; }, get level() { return level(); }, get full() { return PARTS.every(p => !away[p]); }, get armsOn() { return worn('armas'); }, ac: dex => ac(dex), get quality() { return quality(); },
      // Cómo se puede dormir con lo que se trae puesto ahora. Lo que ya está lejos no se vuelve a quitar.
      modes() { const l = level(), out = []; if (l !== 'nada' || worn('armas')) out.push('comodo'); if (!plain && l !== 'nada') out.push('listo'); if (l === 'todo') out.push('puesto'); return out; },
      /* Lo que pasaría: piezas que se quita, minutos, CA al despertar y minutos para volver a estar completo. */
      plan(mode, where, dex = 10) {
        const drop = MODES[mode].off.filter(p => worn(p)), next = {...away}; for (const p of drop) next[p] = {where}; const need = PARTS.filter(p => next[p]), quick = need.every(p => p === 'armas');
        return {mode, where, drop, minutes: strip(drop) + (drop.length ? WHERE[where].put : 0), ac: ac(dex, next), full: ac(dex, {}), ready: quick ? 0 : dress(need, next) + fetch_(need, next), arms: !!next.armas, quality: quality(next), level: level(next)};
      },
      leave(list, where) { const p = place(where); if (!p) throw Error('EQUIPO_SIN_LUGAR'); for (const k of list) if (worn(k)) away[k] = {...p}; return me; },
      // Lo que se puede tomar desde aquí. hand: acostado o sentado, solo lo que quedó a la mano.
      near(map, at, {hand = false} = {}) { return PARTS.filter(p => { const a = away[p]; return a && a.map === map && (!hand || a.where === 'mano') && hypot(a.at[0] - at[0], a.at[2] - at[2]) <= WHERE[a.where].reach && Math.abs(a.at[1] - at[1]) < 1.3; }); },
      cost: list => dress(list) + fetch_(list, away),
      // El resto va sobre el peto: sin peto no se pone.
      can: list => list.length > 0 && !(list.includes('resto') && away.peto && !list.includes('peto')),
      take(list) { if (!me.can(list)) return false; for (const k of list) away[k] = null; return true; },
      move(p, at) { if (away[p]) away[p] = place({...away[p], ...at}) || away[p]; },
      // Montones de este mapa: lo que quedó junto se dibuja junto.
      piles(map) { const all = new Map(); for (const p of PARTS) { const a = away[p]; if (!a || a.map !== map) continue; const k = a.where + a.at.join(); if (!all.has(k)) all.set(k, {...a, parts: []}); all.get(k).parts.push(p); } return [...all.values()]; },
      where() { const names = [...new Set(PARTS.filter(p => away[p]).map(p => away[p].name).filter(Boolean))]; return names.join(' y '); },
      save: () => ({...away})
    };
    return me;
  }

  // ---- Cómo se ve: la misma ficha del Motor, con menos encima
  const BARE = {helmet: 'ninguno', shoulders: 'ninguno', arms: 'ninguno', legs: 'ninguno', hips: 'ninguno'}, HUMBLE = [['#e9dfc8', '#6b5442'], ['#d8cdb4', '#5a6a4a'], ['#efe6d2', '#5d5768'], ['#cfd3c4', '#7a5a3a']], GEAR = /guant|carcaj|correa|bolsa|hombrera|brazal|capucha|sombrero|casco|funda|mochila|cinturon/;
  function outfit(spec, {level = 'todo', arms = true} = {}, seed = '') {
    const s = structuredClone(spec); if (!arms) s.weapon = {...s.weapon, type: 'ninguna', shield: false}; if (level === 'todo') return s; const gone = {type: 'ninguno'};
    if (level === 'media') { s.armor = {...s.armor, ...BARE}; s.outer = {...s.outer, ...gone}; if (s.shoes?.type === 'escarpe') s.shoes = {...s.shoes, type: 'bota_medieval', color: '#5a3d2c'}; return s; }
    let h = 0; for (const c of String(seed)) h = (h * 31 + c.codePointAt(0)) >>> 0; const [shirt, pants] = HUMBLE[h % HUMBLE.length];
    return {...s, armor: {...s.armor, ...BARE, chest: 'ninguno'}, outer: {...s.outer, ...gone}, dress: {...s.dress, ...gone}, vest: {...s.vest, ...gone}, waist: {...s.waist, ...gone}, legwear: {...s.legwear, ...gone}, top: {...s.top, type: 'blusa', sleeve: 'recta', neck: 'v', color: shirt, color2: pants, pattern: 'liso', shirt: false}, bottom: {...s.bottom, type: 'holgado', color: pants, color2: '#4a3a2c', pattern: 'liso'}, shoes: {...s.shoes, type: 'descalzo'}, accessories: (s.accessories || []).filter(a => !GEAR.test(a.type))};
  }

  // ---- El montón: peto, casco, botas y arma, con los colores de lo que se quitó
  const BLADE = /espada|espadon|estoque|cimitarra|daga|cuchillo|katana/, AXE = /hacha/, BLUNT = /garrote|maza|martillo|lucero|mazo|clava|pico/, POLE = /baston|baculo|lanza|asta|alabarda|jabalina|tridente|guja/;
  function weapon(type = '', size = 1) {
    if (!type || type === 'ninguna') return []; if (BLADE.test(type)) { const l = /daga|cuchillo/.test(type) ? .3 : /espadon/.test(type) ? 1.15 : /corta/.test(type) ? .6 : .85; return [C.slab(.045, l, .012, 'filo', {at: [0, .16, 0]}), C.slab(.2, .03, .035, 'metal', {at: [0, .13, 0]}), C.slab(.03, .13, .03, 'cuero', {at: [0, 0, 0]})]; }
    if (AXE.test(type)) return C.put(J.tool('hacha').filter(p => p.faces), {y: .3 * size, size}); if (BLUNT.test(type)) return C.put(J.tool('martillo').filter(p => p.faces), {y: .15, size: size * 1.2}); if (/arco|ballesta/.test(type)) return [C.stick([0, 0, 0], [.14, .35, 0], .03), C.stick([.14, .35, 0], [.14, .75, 0], .035), C.stick([.14, .75, 0], [0, 1.1, 0], .03), C.stick([0, 0, 0], [0, 1.1, 0], .008, 'soga')];
    return [C.stick([0, 0, 0], [0, POLE.test(type) ? 1.6 : 1, 0], .04), ...(/lanza|asta|alabarda|jabalina|tridente|guja/.test(type) ? [C.slab(.06, .2, .015, 'filo', {at: [0, 1.6, 0]})] : [])];
  }
  /* pile: {where, parts}; look: ficha completa del cuerpo. Devuelve piezas para view.model, alrededor de (0,0,0) y con el frente a +z. */
  function shape(pile, look = {}, type = 'ninguna') {
    const w = pile.where, parts = pile.parts, a = look.armor || {}, on = v => v && v.type !== 'ninguno' && v.color, tint = {ninguna: on(look.dress) || on(look.outer) || on(look.top) || on(look.vest) || '#e9dfc8', ligera: '#a08672'}[type] || a.color || '#c4cad0', cell = {ninguna: 'tela', ligera: 'cuero', media: 'metal', pesada: 'acero'}[type], out = [], shut = w === 'baul', loose = w === 'piso', hung = w === 'soporte', top = w === 'mesa' ? .77 : 0, soft = type === 'ninguna';
    const trunk = () => soft && hung ? [C.slab(.4, .55, .08, 'tela', {tint, at: [0, -.12, 0]}), ...[-1, 1].map(m => C.slab(.1, .4, .07, 'tela', {tint, at: [m * .24, .02, 0]}))] : soft ? [C.slab(.36, .06, .28, 'tela', {tint}), C.slab(.32, .05, .25, 'tela', {at: [0, .06, 0], tint: look.bottom?.color || '#6b5442'})] : [C.lathe([[.0, .02, cell], [.13, 0], [.165, .1], [.15, .22], [.185, .36], [.13, .46], [.075, .48]], {n: 9, turns: 2, tint, ink: [1, 5]}), C.lathe([[.152, .19, 'cuero'], [.152, .225]], {n: 9, turns: 2, ink: [0, 1]})];
    const helm = () => a.helmet && a.helmet !== 'ninguno' ? [C.lathe([[.115, 0, cell], [.125, .1], [.095, .2], [0, .25]], {n: 9, turns: 2, tint, ink: [0]}), C.slab(.19, .025, .03, 'hierro', {at: [0, .1, .108]})] : [], boot = () => [C.lathe([[.055, 0, 'cuero'], [.06, .16], [.07, .28], [.045, .28]], {n: 7, turns: 1, ink: [2]}), C.slab(.09, .07, .13, 'cuero', {at: [0, 0, .07]})], pad = () => [C.lathe([[.1, 0, cell], [.08, .07], [0, .1]], {n: 7, turns: 1, tint, ink: [0]})];
    const put = (list, o) => out.push(...C.put(list, o));
    if (!shut) {
      if (parts.includes('peto')) { if (loose) put(trunk(), soft ? {yaw: .5} : {tip: PI / 2 - .25, y: .14, z: -.2, yaw: .4}); else put(trunk(), {y: hung ? .82 : top}); if (soft) for (const m of [-1, 1]) put(boot(), loose ? {x: .34 + m * .08, z: .2 * m, tip: m > 0 ? PI / 2 : 0, y: m > 0 ? .06 : 0, yaw: m} : {x: .32 + m * .08, y: 0, z: .04}); }
      if (parts.includes('resto')) { put(helm(), loose ? {x: -.34, z: .2, yaw: -.7, roll: .5, y: .04} : hung ? {y: 1.4} : parts.includes('peto') && !top ? {y: .46} : {x: -.32, y: top}); for (const m of [-1, 1]) { put(pad(), loose ? {x: .3 + m * .1, z: .26 * m, yaw: m} : hung ? {x: m * .2, y: 1.2, roll: -m * .5} : {x: .34, y: top, z: m * .11}); put(boot(), loose ? {x: -.1 + m * .22, z: .42 + m * .06, tip: m > 0 ? PI / 2 : 0, y: m > 0 ? .06 : 0, yaw: m * .8} : {x: (hung ? 0 : -.02) + m * .09, y: 0, z: .34}); } }
    }
    if (parts.includes('armas')) { const type_ = look.weapon?.type, big = /espadon|_dos|gran|hacha$/.test(type_ || '') ? 1.25 : 1, W = weapon(type_, big), lean = ['orden', 'soporte', 'baul'].includes(w); if (W.length) put(W, lean ? {x: shut ? .62 : .46, z: .02, tip: hung ? 0 : -.16, yaw: .1, roll: hung ? .3 : 0} : w === 'mesa' ? {x: -.5, y: .8, z: .2, roll: -PI / 2} : {x: -.45, y: .03, z: loose ? -.32 : .3, roll: -PI / 2, yaw: loose ? .35 : 0});
      if (look.weapon?.shield) put([C.lathe([[0, 0, 'escudo'], [.28, .02, 'metal'], [.28, .0401, 'escudo'], [.05, .08, 'metal'], [0, .11]], {n: 12, turns: 1, ink: [1], disc: .28})], loose ? {x: .1, z: -.5, y: .01} : {x: shut ? .82 : .5, y: .28, z: lean ? .06 : .1, tip: PI / 2 - .18}); }
    return out;
  }
  const kindOf = v => ({table: 'mesa', banco_taller: 'mesa', baul: 'baul', soporte: 'soporte'})[v] || null;
  return {PARTS, TYPES, ARMOR, WHERE, MODES, create, outfit, shape, kindOf};
});
