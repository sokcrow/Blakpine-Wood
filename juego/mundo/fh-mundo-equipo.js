/* Lumen · mundo sin cuadrícula — lo que se trae puesto, y dónde queda lo que uno se quita.
 * El equipo va en tres piezas: 'peto' (lo principal), 'resto' (casco, hombreras, brazos y piernas) y 'armas' (con su escudo).
 * Cada pieza está puesta (null) o en un solo lugar del mundo. Como no hay lista aparte, no se puede perder ni duplicar.
 * Tiempos de ponerse y quitarse: SRD 5.2.1 (D&D 2024; iguales a los de 2014). Partirlos por piezas, la CA a medias y el mal dormir son reglas de la casa. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory());
  if (node) module.exports = api;
  root.FHMundoEquipo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {min, max, floor, hypot} = Math, PARTS = Object.freeze(['peto', 'resto', 'armas']);
  // on y off: minutos de ponerse y quitarse todo. half: los del 'resto' solo. sleep: cuánto rinde dormir con todo, o a medias.
  const TYPES = Object.freeze({
    ninguna: {name: 'Ropa de viaje', on: 1, off: 1, halfOn: 0, halfOff: 0, sleep: .95, half: .95, dex: 99},
    ligera: {name: 'Armadura ligera', on: 1, off: 1, halfOn: 0, halfOff: 0, sleep: .9, half: .95, dex: 99},
    media: {name: 'Armadura media', on: 5, off: 1, halfOn: 2, halfOff: 1, sleep: .65, half: .85, dex: 2},
    pesada: {name: 'Armadura pesada', on: 10, off: 5, halfOn: 4, halfOff: 2, sleep: .5, half: .8, dex: 0}
  });
  const ARMOR = Object.freeze({none: ['ninguna', 10, 'Sin armadura'], padded: ['ligera', 11, 'Acolchada'], leather: ['ligera', 11, 'Cuero'], 'studded-leather': ['ligera', 12, 'Cuero tachonado'], hide: ['media', 12, 'Pieles'], 'chain-shirt': ['media', 13, 'Camisa de malla'], 'scale-mail': ['media', 14, 'Escamas'], breastplate: ['media', 14, 'Coraza'], 'half-plate': ['media', 15, 'Media armadura'], 'ring-mail': ['pesada', 14, 'Anillas'], 'chain-mail': ['pesada', 16, 'Cota de malla'], splint: ['pesada', 17, 'Bandas'], plate: ['pesada', 18, 'Placas']});
  /* La armadura por piezas: el pecho es la de la tabla; casco, piernas, guantes y botas van aparte. Reparto de la casa: con su juego completo da la CA del manual.
     JUEGO: [lo que da el pecho solo, lo que piden las otras (1 cuero, 2 malla, 3 placas), lo que trae quien empieza con ella: casco,piernas,guantes,botas]. Cada pieza que pide y falta, o es más floja, quita 1.
     El casco suma 1 aparte, sin pasar de lo mejor que da su tipo en el manual: ligera 12, media 15, pesada 18. */
  const LUGARES = Object.freeze(['casco', 'piernas', 'guantes', 'botas']), JUEGO = Object.freeze({
    padded: [1, {}, '-,-,-,-'], leather: [1, {}, '-,-,-,-'], 'studded-leather': [1, {piernas: 1}, '-,cuero,-,-'], hide: [2, {}, '-,-,-,-'], 'chain-shirt': [3, {}, '-,-,-,-'], 'scale-mail': [2, {piernas: 1, guantes: 1}, '-,cuero,cuero,-'], breastplate: [4, {}, '-,-,-,-'], 'half-plate': [3, {piernas: 1, guantes: 1}, '-,cuero,placas,-'],
    'ring-mail': [2, {piernas: 1, guantes: 1}, '-,cuero,cuero,-'], 'chain-mail': [4, {piernas: 2, guantes: 2}, '-,malla,malla,-'], splint: [4, {piernas: 2, guantes: 2, botas: 1}, '-,malla,malla,cuero'], plate: [5, {piernas: 3, guantes: 3, botas: 3}, '-,placas,placas,placas']
  });
  // Cada pieza: [tipo, nombre, qué tan firme es, cómo se ve en la ficha del Motor]
  const PIEZAS = Object.freeze({
    casco: {nasal: ['ligera', 'Casco nasal', 1, 'nasal'], capellina: ['ligera', 'Capellina', 1, 'capellina'], malla: ['media', 'Cofia de malla', 2, 'cofia_malla'], barbuta: ['media', 'Barbuta', 3, 'barbuta'], yelmo: ['pesada', 'Yelmo', 3, 'visera']},
    piernas: {cuero: ['ligera', 'Perneras de cuero', 1], malla: ['media', 'Calzas de malla', 2], placas: ['pesada', 'Grebas de placas', 3]},
    guantes: {cuero: ['ligera', 'Guantes de cuero', 1], malla: ['media', 'Guantes de malla', 2], placas: ['pesada', 'Guanteletes', 3]},
    botas: {cuero: ['ligera', 'Botas reforzadas', 1], placas: ['pesada', 'Escarpes', 3]}
  }), RANGO = {ninguna: 0, ligera: 1, media: 2, pesada: 3}, TOPE = [0, 2, 5, 8];
  // Las piezas de alguien, como objeto. text: lo guardado; si no hay, las que trae su armadura de siempre.
  const pieces = (armorId, text) => { const l = (typeof text === 'string' ? text : JUEGO[armorId]?.[2] || '').split(','), o = {}; LUGARES.forEach((s, i) => { o[s] = Object.prototype.hasOwnProperty.call(PIEZAS[s], l[i] || '') ? l[i] : null; }); return o; }, join = o => LUGARES.map(s => o[s] || '-').join();
  // Lo que da todo junto: puntos sobre 10, y el tipo más pesado de lo puesto, que es el que limita la destreza.
  function suit(armorId, text) {
    const p = pieces(armorId, text), [chest, need] = JUEGO[armorId] || [0, {}], types = [(ARMOR[armorId] || ARMOR.none)[0], ...LUGARES.filter(s => p[s]).map(s => PIEZAS[s][p[s]][0])], rank = max(...types.map(t => RANGO[t])), lack = LUGARES.filter(s => need[s] && !(p[s] && PIEZAS[s][p[s]][2] >= need[s]));
    return {pieces: p, chest, lack, type: types.find(t => RANGO[t] === rank), points: min(TOPE[rank], chest + Object.keys(need).length - lack.length + (p.casco ? 1 : 0))};
  }
  // put: minutos de acomodarlo. get: minutos de más al recuperarlo. reach: desde dónde se alcanza.
  const WHERE = Object.freeze({
    mano: {name: 'A la mano', info: 'junto a tu cabeza; lo alcanzas sin levantarte', put: 1, get: 0, reach: 2.4},
    piso: {name: 'En el piso', info: 'lo sueltas donde caiga; luego hay que juntarlo', put: 0, get: 1, reach: 1.8},
    orden: {name: 'Acomodado a un lado', info: 'ordenado contra la pared', put: 2, get: 0, reach: 1.8},
    baul: {name: 'En el baúl', info: 'guardado; hay que abrirlo', put: 1, get: 1, reach: 1.9}, soporte: {name: 'En el soporte', info: 'cada pieza en su lugar', put: 2, get: 0, reach: 1.9}, mesa: {name: 'Sobre la mesa', info: 'a la vista', put: 1, get: 0, reach: 2}
  });
  const MODES = Object.freeze({comodo: {name: 'Cómodo', off: ['peto', 'resto', 'armas']}, listo: {name: 'Preparado', off: ['resto', 'armas']}, puesto: {name: 'Con toda la armadura', off: ['armas']}});
  const mod = v => floor(((v ?? 10) - 10) / 2), place = v => v && typeof v === 'object' && WHERE[v.where] && typeof v.map === 'string' && Array.isArray(v.at) && v.at.length === 3 && v.at.every(Number.isFinite) ? {map: v.map, where: v.where, at: v.at.map(n => +n.toFixed(3)), yaw: Number.isFinite(v.yaw) ? +v.yaw.toFixed(3) : 0, name: String(v.name || '').slice(0, 60)} : null;

  function create({saved = null, armorId = 'none', piezas = null, shield = false, armed = true, natural = null, bonus = 0} = {}) {
    const [type, , title] = ARMOR[armorId] || ARMOR.none, whole = suit(armorId, piezas), T = TYPES[type], plain = type === 'ninguna', away = {peto: place(saved?.peto), resto: plain ? null : place(saved?.resto), armas: armed ? place(saved?.armas) : null};
    // El escudo va al brazo, o a la espalda: ahí no protege, pero deja la mano libre.
    let up = saved?.escudo !== 'atras';
    // Sin peto no se queda uno con las hombreras: si una ficha guardada viene así, el resto está con el peto.
    if (away.peto && !plain && !away.resto) away.resto = {...away.peto};
    const has = p => p === 'armas' ? armed : p !== 'resto' || !plain, worn = (p, a = away) => has(p) && !a[p], level = (a = away) => worn('peto', a) ? plain || worn('resto', a) ? 'todo' : 'media' : 'nada';
    const ac = (dex, a = away) => { const l = level(a), kept = 10 + (l === 'todo' ? whole.points : l === 'media' ? whole.chest : 0), d = mod(dex), bare = l === 'nada' || plain, skin = natural && (bare || natural.always) && !(natural.bare && shield && up && worn('armas', a)) ? natural.base + (natural.dex ? d : 0) : 0; /* piel, caparazón o defensa de su clase: vale si es mejor que lo puesto */ return max(skin, kept + (l === 'nada' ? d : min(l === 'todo' ? TYPES[whole.type].dex : T.dex, d))) + bonus + (shield && up && worn('armas', a) ? 2 : 0); };
    const quality = (a = away) => ({todo: T.sleep, media: T.half, nada: 1})[level(a)];
    // Minutos de armadura entre un estado y otro; las armas no cuentan, son una acción.
    const dress = (list, a = away) => { const p = list.includes('peto') && a.peto, r = list.includes('resto') && a.resto; return p && (r || plain) ? T.on : p ? T.on - T.halfOn : r ? T.halfOn : 0; }, strip = (list, a = away) => { const p = list.includes('peto') && worn('peto', a), r = list.includes('resto') && worn('resto', a); return p ? T.off - (r || plain ? 0 : T.halfOff) : r ? T.halfOff : 0; };
    const fetch_ = (list, a) => max(0, ...list.filter(p => p !== 'armas' && a[p]).map(p => WHERE[a[p].where].get));
    const me = {
      type, title, armed, shield, plain, get away() { return {...away}; }, get level() { return level(); }, get full() { return PARTS.every(p => !away[p]); }, get armsOn() { return worn('armas'); }, get up() { return !shield || up; }, hold(v) { up = !!v; return me; }, get slung() { return shield && !up && worn('armas'); }, ac: dex => ac(dex), get quality() { return quality(); },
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
      save: () => ({...away, ...(!up && {escudo: 'atras'})})
    };
    return me;
  }

  // ---- La ropa: una cosa es la armadura y otra lo que va debajo
  const top = (type, sleeve, neck, more) => ({type, sleeve, neck, pattern: 'liso', shirt: false, ...more}), low = type => ({type, pattern: 'liso'});
  const CLOTHES = Object.freeze([
    {id: 'humilde', name: 'Humilde', info: 'Blusa suelta y pantalón holgado', top: top('blusa', 'recta', 'v'), bottom: low('holgado')},
    {id: 'trabajo', name: 'De trabajo', info: 'Camisa remangada y pantalón recto', top: top('camisa', 'remangada', 'camisa_abierta'), bottom: low('recto'), waist: 'cinturon'},
    {id: 'chaleco', name: 'Con chaleco', info: 'Camisa de manga ancha y chaleco', top: top('camisa', 'holgada', 'camisa'), bottom: low('vestir'), vest: 'sastre'},
    {id: 'punto', name: 'De punto', info: 'Suéter abrigador', top: top('sueter', 'recta', 'alto'), bottom: low('recto')},
    {id: 'cruzada', name: 'Cruzada', info: 'Prenda cruzada con fajín', top: top('cruzada', 'holgada', 'v'), bottom: low('holgado'), waist: 'fajin'},
    {id: 'fresca', name: 'Fresca', info: 'Sin mangas y pantalón corto', top: top('sin_mangas', 'ninguna', 'redondo'), bottom: low('short')},
    {id: 'falda', name: 'Con falda', info: 'Blusa de manga farol y falda', top: top('blusa', 'farol', 'cuadrado'), bottom: low('falda_media')}
  ]);
  const SHIRTS = Object.freeze({Lino: '#e9dfc8', Arena: '#d8b98a', Terracota: '#b5654a', Vino: '#7a2f3a', Oliva: '#7d8451', Salvia: '#a9bfa0', Azul: '#5d7f9e', Grafito: '#4a4b52'}), PANTS = Object.freeze({Tierra: '#6b5442', Musgo: '#5a6a4a', Pizarra: '#5d5768', Cuero: '#7a5a3a', Marino: '#3b4a63', Carbón: '#3b3530', Crudo: '#b8a98a', Granate: '#5a2a30'});
  const HUMBLE = [['Lino', 'Tierra'], ['Arena', 'Musgo'], ['Lino', 'Pizarra'], ['Salvia', 'Cuero']], hash = t => { let h = 0; for (const c of String(t)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; }, hex = c => /^#[0-9a-f]{6}$/i.test(c);
  // La ropa de alguien. Si no ha elegido, humilde, con colores que salen de su nombre.
  function clothes(v, seed = '') { const [a, b] = HUMBLE[hash(seed) % HUMBLE.length]; return {id: CLOTHES.some(c => c.id === v?.id) ? v.id : 'humilde', shirt: hex(v?.shirt) ? v.shirt : SHIRTS[a], pants: hex(v?.pants) ? v.pants : PANTS[b]}; }
  const NONE = {type: 'ninguno'};
  /* Las prendas, como las pide el Motor. armor: van bajo la armadura; ahí no caben falda, chaleco ni cinto. */
  function garments(v, armor = false) {
    const m = CLOTHES.find(c => c.id === v.id), leather = '#4a3a2c'; const out = {top: {...m.top, color: v.shirt, color2: v.pants}, bottom: {...m.bottom, color: v.pants, color2: leather}}; if (armor) { if (/^falda|short/.test(m.bottom.type)) out.bottom.type = 'ajustado'; return out; }
    return {...out, vest: m.vest ? {type: m.vest, color: v.pants, color2: '#c9b88f', pattern: 'liso'} : NONE, waist: m.waist ? {type: m.waist, color: leather, color2: '#c9a24a'} : NONE};
  }
  const armored = spec => !!spec?.armor?.chest && spec.armor.chest !== 'ninguno';
  // La ropa que un vecino ya traía bajo la armadura; null si lo que se ve es su atuendo.
  const own = spec => armored(spec) && spec.dress?.type === 'ninguno' && spec.top?.type !== 'ninguno' && spec.bottom?.type !== 'ninguno' ? {top: spec.top, bottom: spec.bottom, vest: NONE, waist: NONE} : null;

  // ---- Cómo se ve: la misma ficha del Motor, con menos encima. wear: lo que da garments().
  const BARE = {helmet: 'ninguno', shoulders: 'ninguno', arms: 'ninguno', legs: 'ninguno', hips: 'ninguno'}, GEAR = /guant|carcaj|correa|bolsa|hombrera|brazal|capucha|sombrero|casco|funda|mochila|cinturon/;
  /* Las piezas van encima de lo demás. spec.arnes: las que trae puestas; sin eso se ve como salió de la ficha. debajo: lo que tapan, que sigue abrigando. */
  const STEEL = '#b4bac2', HIDE = '#6a4630', HAND = /^(guantes|manoplas|vendas|guantelete|brazales)$/;
  function cover(s) {
    const p = s?.arnes; if (!p) return s; const a = {...s.armor}, need = JUEGO[p.pecho]?.[1] || {}, own = (a.chest || 'ninguno') !== 'ninguno', out = {...s, armor: a, debajo: {shoes: s.shoes, accessories: s.accessories, armor: s.armor}}, steel = Object.values(p).some(v => v && v !== 'cuero');
    if (p.casco) a.helmet = PIEZAS.casco[p.casco][3]; if (p.piernas) a.legs = p.piernas; else if (need.piernas) a.legs = 'ninguno'; if (p.guantes) a.arms = p.guantes; else if (need.guantes) a.arms = 'ninguno';
    // Todo el metal comparte color con el pecho; sin pecho, el de cada material.
    if (!p.pecho && !own && (p.casco || p.piernas || p.guantes)) Object.assign(a, steel || p.casco ? {color: STEEL, color2: '#5a3d2c', color3: '#c9ccd0'} : {color: HIDE, color2: '#3a2519', color3: '#d8b25a'});
    if (p.guantes) out.accessories = [{type: 'guantes', color: p.guantes === 'cuero' ? '#5a3d2c' : a.color || STEEL, color2: '#3a2a1e'}, ...(s.accessories || []).filter(q => !HAND.test(q.type))].slice(0, 5);
    if (p.botas) out.shoes = p.botas === 'placas' ? {type: 'escarpe', color: STEEL, color2: '#5a3d2c'} : {type: 'bota_alta', color: '#4a3020', color2: '#8a8f94'}; else if (s.shoes?.type === 'escarpe') out.shoes = {...s.shoes, type: 'bota_medieval', color: '#5a3d2c', color2: '#8a6a4a'};
    return out;
  }
  // Lo que trae debajo de las piezas, para contar lo que abriga.
  const beneath = s => s?.debajo ? {...s, ...s.debajo, debajo: null} : s;
  function outfit(spec, {level = 'todo', arms = true, up = true} = {}, wear = garments(clothes(null, spec.name))) {
    const s = structuredClone(spec); if (level !== 'todo') delete s.arnes; if (!arms) s.weapon = {...s.weapon, type: 'ninguna', shield: false}; else if (!up && s.weapon) s.weapon = {...s.weapon, shield: false}; if (level === 'todo') return s;
    if (level === 'media') { s.armor = {...s.armor, ...BARE}; s.outer = {...s.outer, ...NONE}; s.over = {...s.over, ...NONE}; if (s.shoes?.type === 'escarpe') s.shoes = {...s.shoes, type: 'bota_medieval', color: '#5a3d2c'}; return s; }
    return {...s, armor: {...s.armor, ...BARE, chest: 'ninguno'}, over: {...s.over, ...NONE}, outer: {...s.outer, ...NONE}, dress: {...s.dress, ...NONE}, legwear: {...s.legwear, ...NONE}, ...structuredClone(wear), shoes: {...s.shoes, type: 'descalzo'}, accessories: (s.accessories || []).filter(a => !GEAR.test(a.type))};
  }

  const kindOf = v => ({table: 'mesa', banco_taller: 'mesa', baul: 'baul', soporte: 'soporte'})[v] || null;
  return {LUGARES, PIEZAS, JUEGO, RANGO, pieces, join, suit, cover, beneath, PARTS, TYPES, ARMOR, WHERE, MODES, create, outfit, CLOTHES, SHIRTS, PANTS, clothes, garments, armored, own, kindOf};
});
