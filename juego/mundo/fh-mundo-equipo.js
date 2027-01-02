/* Lumen · mundo sin cuadrícula — lo que se trae puesto, y dónde queda lo que uno se quita.
 * El equipo va en tres piezas: 'peto' (lo principal), 'resto' (casco, hombreras, brazos y piernas) y 'armas' (con su escudo).
 * Cada pieza está puesta (null) o en un solo lugar del mundo. Como no hay lista aparte, no se puede perder ni duplicar.
 * Tiempos de ponerse y quitarse: SRD 5.2.1 (D&D 2024; iguales a los de 2014). Partirlos por piezas, la CA a medias y el mal dormir son reglas de la casa. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-mundo-conjuntos.js') : root.FHMundoConjuntos));
  if (node) module.exports = api;
  root.FHMundoEquipo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Sets) {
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
  /* La armadura por piezas: pecho, piernas, casco, guantes y botas. Cada una da puntos enteros y las cinco suman la CA del manual (reparto de la casa, ver CONJUNTOS-DE-ARMADURA.md).
     Una pieza se nombra por su lugar y la armadura de la que es: casco de 'plate'. */
  const LUGARES = Object.freeze(['casco', 'piernas', 'guantes', 'botas']), ORDEN = Object.freeze(['pecho', 'piernas', 'casco', 'guantes', 'botas']), PUNTOS = Object.freeze({
    padded: [1, 0, 0, 0, 0], leather: [1, 0, 0, 0, 0], 'studded-leather': [1, 1, 0, 0, 0], hide: [1, 1, 0, 0, 0], 'chain-shirt': [2, 1, 0, 0, 0], 'scale-mail': [2, 1, 1, 0, 0], breastplate: [2, 1, 1, 0, 0], 'half-plate': [2, 1, 1, 0, 1],
    'ring-mail': [2, 1, 1, 0, 0], 'chain-mail': [2, 1, 1, 1, 1], splint: [3, 1, 1, 1, 1], plate: [4, 1, 1, 1, 1]
  }), FUERZA = Object.freeze({'chain-mail': [1, 1, 1, 1, 1], splint: [3, 1, 1, 1, 1], plate: [3, 1, 1, 1, 1]}), /* copos: lo que abriga cada pieza. El metal solo no abriga. */ COPOS = Object.freeze({padded: [1, 1, 1, 0, 0], leather: [0, 0, 0, 1, 1], 'studded-leather': [0, 0, 0, 1, 1], hide: [1, 1, 1, 1, 1]}), RUIDO = /^(padded|scale-mail|half-plate|ring-mail|chain-mail|splint|plate)$/;
  // Cómo se ve cada juego en la ficha del Motor: casco, piernas, guantes, botas. Y cómo se dice.
  const LOOK = {
    padded: ['capucha', 'cuero', 'cuero', 'cuero', 'de tela acolchada'], leather: ['capucha', 'cuero', 'cuero', 'cuero', 'de cuero'], 'studded-leather': ['nasal', 'cuero', 'cuero', 'cuero', 'de cuero tachonado'], hide: ['gorro_piel', 'pieles', 'pieles', 'piel', 'de pieles'],
    'chain-shirt': ['capellina', 'malla', 'cuero', 'cuero', 'de malla ligera'], 'scale-mail': ['capellina', 'cuero', 'cuero', 'cuero', 'de escamas'], breastplate: ['barbuta', 'cuero', 'cuero', 'cuero', 'de coraza'], 'half-plate': ['barbuta', 'placas', 'placas', 'placas', 'de media armadura'],
    'ring-mail': ['nasal', 'cuero', 'cuero', 'cuero', 'de anillas'], 'chain-mail': ['nasal', 'malla', 'malla', 'cuero', 'de malla'], splint: ['capellina', 'malla', 'placas', 'cuero', 'de bandas'], plate: ['visera', 'placas', 'placas', 'placas', 'de placas']
  }, DICE = {pecho: 'Peto', casco: 'Casco', piernas: 'Perneras', guantes: 'Guantes', botas: 'Botas'}, own_ = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const PIEZAS = Object.freeze(Object.fromEntries(LUGARES.map((s, i) => [s, Object.freeze(Object.fromEntries(Object.keys(PUNTOS).map(id => [id, Object.freeze([ARMOR[id][0], `${DICE[s]} ${LOOK[id][4]}`, LOOK[id][i]])])))]))), RANGO = {ninguna: 0, ligera: 1, media: 2, pesada: 3};
  // La armadura de la que es una pieza, sin su conjunto, y si existe.
  const base = Sets.base, known = id => own_(PUNTOS, base(id)), called = (slot, id) => Sets.get(id) ? `${DICE[slot]} ${Sets.get(id).short}` : own_(PUNTOS, id) ? `${DICE[slot]} ${LOOK[id][4]}` : '';
  // Las mallas salen con casco abierto. La capucha de malla es solo del conjunto hecho para el frío.
  const PROPIO = Object.freeze({casco: Object.freeze({'chain-mail.ventisca': 'cofia_malla'})}), forma = (slot, id) => own_(PROPIO[slot] || {}, id) ? PROPIO[slot][id] : PIEZAS[slot][base(id)][2];
  const snow = (slot, id) => COPOS[base(id)]?.[ORDEN.indexOf(slot)] || 0;
  // Se guardan con dos letras, para que quepan en lo que viaja entre aparatos. VIEJAS: los nombres de antes.
  const LETRAS = {padded: 'ac', leather: 'cu', 'studded-leather': 'ta', hide: 'pi', 'chain-shirt': 'cm', 'scale-mail': 'es', breastplate: 'co', 'half-plate': 'me', 'ring-mail': 'an', 'chain-mail': 'ma', splint: 'ba', plate: 'pl'}, VIEJAS = {nasal: 'ring-mail', capellina: 'scale-mail', malla: 'chain-mail', barbuta: 'half-plate', yelmo: 'plate', cuero: 'leather', placas: 'plate'}, LEE = {...VIEJAS, ...Object.fromEntries(Object.entries(LETRAS).map(([k, v]) => [v, k]))};
  // Las piezas de alguien, como objeto. text: lo guardado; si no hay, el juego completo de su pecho.
  // Con un número al final, el conjunto: 'ma2'. Un quinto lugar dice el del pecho.
  const read = v => { const m = /^([a-z]+)([1-9])$/.exec(v || ''), b = m && own_(LEE, m[1]) ? LEE[m[1]] : null; return b ? Sets.nth(b, +m[2])?.id || b : own_(PUNTOS, v) ? v : own_(LEE, v) ? LEE[v] : null; };
  const pieces = (armorId, text) => { const whole = typeof text !== 'string', l = whole ? [] : text.split(','), o = {}; LUGARES.forEach((s, i) => { o[s] = whole ? known(armorId) ? armorId : null : read(l[i]); }); return o; };
  const chest = (armorId, text) => known(armorId) ? Sets.get(armorId)?.id || Sets.nth(armorId, +(typeof text === 'string' && text.split(',')[4]) || 0)?.id || armorId : null, /* Las piezas que no son de su talla van al final: 'xpc' = pecho y casco. Mientras, el conjunto no da su bono. */ SIN = {pecho: 'p', piernas: 'r', casco: 'c', guantes: 'g', botas: 'b'}, marks = text => { const m = typeof text === 'string' && /,x([prcgb]{1,5})$/.exec(text); return m ? ORDEN.filter(s => m[1].includes(SIN[s])) : []; }, mark = (text, slots) => { if (typeof text !== 'string') return text; const l = text.replace(/,x[prcgb]*$/, '').split(','), x = ORDEN.filter(s => slots.includes(s)).map(s => SIN[s]).join(''); if (!x) { while (l.length > 4 && !l[4]) l.pop(); return l.join(); } while (l.length < 5) l.push(''); return [...l.slice(0, 5), 'x' + x].join(); }, join = (o, pecho = null) => LUGARES.map(s => LETRAS[base(o[s])] ? LETRAS[base(o[s])] + (Sets.get(o[s])?.n || '') : '-').join() + (Sets.get(pecho) ? ',' + Sets.get(pecho).n : '');
  // El conjunto del que más piezas hay: cuáles faltan y si ya da su bono.
  function wearing(p) { let best = null; for (const s of ORDEN) { const S = Sets.get(p?.[s]); if (S && !(best?.set === S)) { const on = ORDEN.filter(q => p[q] === S.id); if (!best || on.length > best.on.length) best = {set: S, on, missing: ORDEN.filter(q => p[q] !== S.id), full: on.length === 5}; } } return best; }
  /* Lo que da todo junto. each: puntos por lugar. type: el más pesado de lo puesto, que es el que limita la destreza; limit: las piezas que la limitan.
     str: la fuerza que pide. noisy: las piezas que estorban al esconderse (basta el pecho, o dos de las demás). */
  function suit(armorId, text) {
    const p = {pecho: chest(armorId, text), ...pieces(armorId, text)}, on = ORDEN.filter(s => p[s]), kind = s => ARMOR[base(p[s])][0], rank = max(0, ...on.map(s => RANGO[kind(s)])), type = Object.keys(RANGO).find(t => RANGO[t] === rank), val = (T, s) => T[base(p[s])]?.[ORDEN.indexOf(s)] || 0;
    const each = Object.fromEntries(ORDEN.map(s => [s, val(PUNTOS, s)])), heavy = on.reduce((n, s) => n + val(FUERZA, s), 0), loud = on.filter(s => RUIDO.test(base(p[s]))), set = wearing(p), loose = set ? marks(text).filter(s => p[s] === set.set.id) : [], fx = set?.full && !loose.length ? set.set.fx : {}; if (set) set.loose = loose;
    return {pieces: p, each, chest: each.pecho, type, points: on.reduce((n, s) => n + each[s], 0), limit: rank > 1 ? on.filter(s => RANGO[kind(s)] === rank) : [], str: heavy ? 8 + heavy : 0, set, fx, noisy: fx.quiet ? [] : loud.includes('pecho') || loud.length > 1 ? loud : []};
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
    const quality = (a = away) => ({todo: whole.fx.sleep ? 1 : T.sleep, media: T.half, nada: 1})[level(a)];
    // Minutos de armadura entre un estado y otro; las armas no cuentan, son una acción.
    const dress = (list, a = away) => { const p = list.includes('peto') && a.peto, r = list.includes('resto') && a.resto; return p && (r || plain) ? T.on : p ? T.on - T.halfOn : r ? T.halfOn : 0; }, strip = (list, a = away) => { const p = list.includes('peto') && worn('peto', a), r = list.includes('resto') && worn('resto', a); return p ? T.off - (r || plain ? 0 : T.halfOff) : r ? T.halfOff : 0; };
    const fetch_ = (list, a) => max(0, ...list.filter(p => p !== 'armas' && a[p]).map(p => WHERE[a[p].where].get));
    const me = {
      type, title, armed, shield, plain, get away() { return {...away}; }, get level() { return level(); }, get loud() { const l = level(); return l === 'todo' ? whole.noisy.length > 0 : l === 'media' && whole.noisy.includes('pecho'); }, /* el bono del conjunto, solo con todo puesto */ get fx() { return level() === 'todo' ? whole.fx : {}; }, get full() { return PARTS.every(p => !away[p]); }, get armsOn() { return worn('armas'); }, get up() { return !shield || up; }, hold(v) { up = !!v; return me; }, get slung() { return shield && !up && worn('armas'); }, ac: dex => ac(dex), get quality() { return quality(); },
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
    const p = s?.arnes; if (!p) return s; const a = {...s.armor}, own = (a.chest || 'ninguno') !== 'ninguno', out = {...s, armor: a, debajo: {shoes: s.shoes, accessories: s.accessories, armor: s.armor}}, look = k => p[k] ? forma(k, p[k]) : null, legs = look('piernas'), arms = look('guantes'), feet = look('botas'), steel = [legs, arms, feet].some(v => /malla|placas/.test(v || '')) || /visera|barbuta|nasal|capellina|malla/.test(look('casco') || '');
    a.legs = legs || 'ninguno'; a.arms = arms || 'ninguno'; if (p.casco && !p.sin) a.helmet = look('casco'); else if (own && !p.sin) a.helmet = 'ninguno';
    // Todo el metal comparte color con el pecho; sin pecho, el de cada material.
    if (!p.pecho && !own && (p.casco || p.piernas || p.guantes)) Object.assign(a, steel ? {color: STEEL, color2: '#5a3d2c', color3: '#c9ccd0'} : {color: HIDE, color2: '#3a2519', color3: '#d8b25a'});
    const dyed = Sets.get(p.pecho) || (!p.pecho && !own ? Sets.get(p.piernas) || Sets.get(p.casco) || Sets.get(p.guantes) : null); if (dyed) Object.assign(a, {color: dyed.color, color2: dyed.color2});
    if (arms) out.accessories = [{type: 'guantes', color: arms !== 'placas' && arms !== 'malla' ? '#5a3d2c' : a.color || STEEL, color2: '#3a2a1e'}, ...(s.accessories || []).filter(q => !HAND.test(q.type))].slice(0, 5);
    if (feet) out.shoes = feet === 'piel' ? {type: 'bota_piel', color: '#6a5038', color2: '#d8dadd'} : feet === 'placas' ? {type: 'escarpe', color: STEEL, color2: '#5a3d2c'} : {type: 'bota_alta', color: '#4a3020', color2: '#8a8f94'}; else if (s.shoes?.type === 'escarpe') out.shoes = {...s.shoes, type: 'bota_medieval', color: '#5a3d2c', color2: '#8a6a4a'};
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
  /* A medio vestir: solo se ven las piezas de on ('casco', 'pecho', …). Debajo queda su ropa, siempre. */
  function partes(spec, on, {arms = true, up = true} = {}, wear = garments(clothes(null, spec.name))) {
    const o = {arms, up}, all = ['casco', 'pecho', 'piernas', 'guantes', 'botas']; if (all.every(s => on.includes(s))) return outfit(spec, {level: 'todo', ...o}, wear);
    const chest = on.includes('pecho'), full = outfit(spec, {level: 'todo', ...o}, wear), less = outfit(spec, {level: chest ? 'media' : 'nada', ...o}, wear), s = structuredClone(less), A = s.armor = {...less.armor}; const keep = k => { if (full.armor?.[k] !== undefined) A[k] = full.armor[k]; };
    if (on.includes('casco')) keep('helmet'); if (on.includes('guantes')) keep('arms'); if (on.includes('piernas')) { keep('legs'); keep('hips'); } if (on.includes('botas') && full.shoes) s.shoes = {...full.shoes}; if (chest) keep('shoulders'); return s;
  }
  return {PROPIO, marks, mark, partes, LUGARES, ORDEN, PIEZAS, PUNTOS, RANGO, base, chest, wearing, called, snow, pieces, join, suit, cover, beneath, PARTS, TYPES, ARMOR, WHERE, MODES, create, outfit, CLOTHES, SHIRTS, PANTS, clothes, garments, armored, own, kindOf};
});
