/* Lumen · mundo sin cuadrícula — las armaduras como cosas: se compran, se cargan, se quedan en el piso y se cambian. Van encima de la ropa.
 * Van por piezas: el pecho (las doce del manual), casco, piernas, guantes y botas. Cómo se reparten la CA: fh-mundo-equipo.
 * Nombre, tipo y CA salen de fh-mundo-equipo; aquí está lo que cuestan, lo que ocupan, quién las sabe usar y cuánto se tarda uno en cambiárselas.
 * Precios, pesos, fuerza y entrenamiento: manual de 2014. `armaduras.webp` son sus fotos; se rehacen con herramientas/fotos-armadura.cjs. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, get = (path, name) => node ? require(path) : root[name], api = Object.freeze(factory(get('./fh-mundo-equipo.js', 'FHMundoEquipo'), get('./fh-mundo-conjuntos.js', 'FHMundoConjuntos'), get('../rules/dnd/fh-dnd-rules.js', 'FHDndRules'), get('../rules/dnd/fh-dnd-races.js', 'FHDndRaces')));
  if (node) module.exports = api;
  root.FHMundoArnes = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (E, Sets, R, Z) {
  'use strict';
  // [precio en cobres del juego completo, libras de pecho, piernas y cada una de las otras, ancho y alto del pecho, de qué está hecho]
  const L = {
    padded: [500, 4, 1, 1, 3, 2, 'Capas de tela acolchada y cosida.'], leather: [1000, 5, 2, 1, 3, 2, 'Cuero hervido, rígido donde hace falta.'], 'studded-leather': [4500, 8, 2, 1, 3, 2, 'Cuero flexible, reforzado con remaches.'], hide: [1000, 7, 2, 1, 3, 3, 'Pieles gruesas, sin refinar.'],
    'chain-shirt': [5000, 10, 4, 2, 3, 2, 'Anillos de metal entre capas de ropa.'], 'scale-mail': [5000, 24, 9, 4, 3, 3, 'Escamas de metal sobre cuero.'], breastplate: [40000, 10, 4, 2, 3, 3, 'Metal a la medida, con cuero flexible.'], 'half-plate': [75000, 20, 8, 4, 3, 3, 'Placas donde más pegan.'],
    'ring-mail': [3000, 20, 8, 4, 3, 3, 'Cuero con anillos pesados cosidos.'], 'chain-mail': [7500, 29, 11, 5, 3, 3, 'Anillos entrelazados, uno por uno.'], splint: [20000, 30, 12, 6, 3, 3, 'Tiras verticales de metal sobre cuero.'], plate: [150000, 34, 13, 6, 3, 3, 'Placas articuladas. Se hace a la medida.']
  }, {floor} = Math, SIZE = {casco: [2, 2], piernas: [2, 2], guantes: [2, 1], botas: [2, 2]};
  // El precio se reparte: la mitad el pecho, la quinta parte las piernas, la décima cada una de las otras. Lo que sobra queda en el pecho.
  const row = ({slot, id}) => { const [cost0, a, b, c, w, h, text0] = L[E.base(id)], set = Sets.get(id), cost = set?.cost || cost0, text = set?.text || text0, fifth = floor(cost / 5), tenth = floor(cost / 10); return slot === 'pecho' ? [cost - fifth - 3 * tenth, w, h, a, text] : [slot === 'piernas' ? fifth : tenth, ...SIZE[slot], slot === 'piernas' ? b : c, text]; };
  // El casco nasal y la capellina ya se vendían: son el de anillas y el de escamas.
  const OLD = {casco: {'ring-mail': 'casco_nasal', 'scale-mail': 'capellina'}};
  const IDS = Object.freeze(Object.keys(L)), SLOTS = Object.freeze(['casco', 'pecho', 'piernas', 'guantes', 'botas']), NAMES = Object.freeze({casco: 'Casco', pecho: 'Pecho', piernas: 'Piernas', guantes: 'Guantes', botas: 'Botas'}), KIND = {ligera: 'light', media: 'medium', pesada: 'heavy'}, own = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null, nude = t => t === 'ninguna' || !t;
  // Una pieza se nombra por su lugar y su clave. good: el artículo de la tienda; of: al revés.
  const good = (slot, id) => !own(L, E.base(id)) ? null : slot === 'pecho' ? 'arnes-' + id : own(own(OLD, slot), id) || (slot in SIZE ? `arnes-${slot}-${id}` : null), ALL = Object.freeze(SLOTS.slice().sort((a, b) => (b === 'pecho') - (a === 'pecho')).flatMap(slot => IDS.map(id => Object.freeze({slot, id})))), /* las de conjunto */ FINE = Object.freeze(Sets.ALL.flatMap(s => SLOTS.map(slot => Object.freeze({slot, id: s.id})))), BY = new Map([...ALL, ...FINE].map(p => [good(p.slot, p.id), p])), of = g => BY.get(g) || null;
  const type = (slot, id) => own(E.ARMOR, E.base(id))?.[0] || 'ninguna', name = (slot, id) => nude(type(slot, id)) ? slot === 'pecho' ? 'Sin armadura' : 'Nada' : slot === 'pecho' ? Sets.get(id)?.name || E.ARMOR[id][2] : E.called(slot, id);
  // Lo que trae en un lugar.
  const at = (h = {}, slot) => slot === 'pecho' ? nude(type('pecho', h.armorId)) ? null : E.chest(h.armorId, h.piezas) : E.pieces(h.armorId, h.piezas)[slot], all = h => Object.fromEntries(SLOTS.map(s => [s, at(h, s)])), any = h => SLOTS.some(s => at(h, s));
  // ¿Sabe usarla? Por su clase, por su raza, o porque ya es de las que trae desde que empezó.
  function trained(h = {}, slot, id) { const t = type(slot, id), k = KIND[t], first = type('pecho', h.nativa || h.armorId); if (!k) return true; const race = own(Z?.catalog, h.speciesId), sub = own(race?.variants, h.subraceId); return [R?.classes?.[h.classId]?.armor, race?.armor, sub?.armor].some(l => l?.includes(k)) || E.RANGO[first] >= E.RANGO[t]; }
  // Con menos fuerza de la que pide una armadura pesada se anda diez pies más lento. A los enanos no les pasa.
  const drags = (h = {}) => E.suit(h.armorId, h.piezas).str > (h.str ?? 10) && h.speciesId !== 'dwarf';
  // Minutos: quitarse la de antes y ponerse la nueva. Las cinco juntas dan los del manual. [pecho, piernas, cada una de las otras]
  const ON = {ligera: [.5, .2, .1], media: [2.5, 1, .5], pesada: [5, 2, 1]}, OFF = {ligera: [.5, .2, .1], media: [.5, .2, .1], pesada: [2.5, 1, .5]}, take = (T, slot, id) => own(T, type(slot, id))?.[slot === 'pecho' ? 0 : slot === 'piernas' ? 1 : 2] * (Sets.get(id)?.fx.quick ? .5 : 1) || 0, tidy = n => Math.round(n * 100) / 100;
  const minutes = (slot, was, id) => tidy(take(OFF, slot, was) + take(ON, slot, id)), strip = h => tidy(SLOTS.reduce((n, s) => n + take(OFF, s, at(h, s)), 0));
  // La CA que tendría así y lo demás igual. armed y up: el arma y el escudo.
  const ac = (h = {}, {armed = true, up = true} = {}) => E.create({saved: up ? null : {escudo: 'atras'}, armorId: h.armorId || 'none', piezas: h.piezas ?? null, shield: !!h.shield && armed, armed, natural: h.natural || null, bonus: h.armorBonus || 0}).ac(h.dex ?? 10);
  /* Lo que cambia en la ficha. plain: sin armadura, ¿va con su ropa o con el atuendo de su oficio? suelto guarda cómo era antes de tener armadura. */
  const change = (h, slot, id) => { const was = E.pieces(h.armorId, h.piezas), whole = slot === 'pecho' ? id || null : at(h, 'pecho'), piezas = E.mark(E.join(slot === 'pecho' ? was : {...was, [slot]: id || null}, whole), E.marks(h.piezas).filter(s => s !== slot)), chest = whole ? E.base(whole) : slot === 'pecho' ? 'none' : h.armorId || 'none', bare = nude(type('pecho', h.armorId)), none = nude(type('pecho', chest)), suelto = bare ? !!h.plain : h.suelto ?? true; return {armorId: none ? 'none' : chest, piezas, plain: none ? suelto : !!h.plain, suelto, nativa: h.nativa || (bare ? 'none' : h.armorId), ...(h.sincasco && {sincasco: true}), torpe: drags({...h, armorId: chest, piezas})}; };
  // Lo de la armadura de alguien tal como está, para guardarlo.
  const look = h => ({armorId: h.armorId || 'none', piezas: E.mark(E.join(E.pieces(h.armorId, h.piezas), at(h, 'pecho')), E.marks(h.piezas)), plain: !!h.plain, suelto: !!h.suelto, nativa: h.nativa || h.armorId || 'none', torpe: !!h.torpe});
  // Todo fuera, y el juego completo de un pecho.
  /* En qué orden se cambia: lo viejo sale de arriba a abajo y lo nuevo entra de abajo a arriba. Cada vuelta es [lugar, pieza o null]. */
  const ORDER = ['piernas', 'botas', 'pecho', 'guantes', 'casco'], turns = (h, where, id = null) => { const l = where === 'todo' || where === 'conjunto' ? ORDER : [where], out = [...l].reverse().filter(s => at(h, s)).map(s => [s, null]); return where === 'todo' || !id ? out : [...out, ...l.map(s => [s, id])]; };
  const off = h => ({...change(h, 'pecho', null), piezas: '-,-,-,-'}), full = (h, id) => ({...change(h, 'pecho', id), piezas: E.join(E.pieces(id), id)});
  // Las piezas, como las quiere la ficha del cuerpo (fh-mundo-equipo la viste). null: nada que cambiarle a lo que salió.
  const tag = h => h.piezas === undefined && nude(type('pecho', h.armorId)) ? null : {pecho: at(h, 'pecho'), ...E.pieces(h.armorId, h.piezas), ...(h.sincasco && {sin: true})};
  /* El sorteo del cuerpo mira si hay armadura: el mismo nombre con y sin ella sale con otra cara. Por eso la persona se toma de la ficha con la que nació y solo la ropa de la nueva.
     born: la ficha de nacimiento. crossed: ¿hace falta juntarlas? */
  const crossed = h => !!h?.nativa && (type('pecho', h.nativa) === 'ninguna') !== (type('pecho', h.armorId) === 'ninguna'), born = h => ({...h, armorId: h.nativa, plain: !!h.suelto}), SELF = ['name', 'skin', 'race', 'body', 'face', 'hair', 'cloth', 'weapon', 'tall'];
  const same = (now, first) => ({...now, ...Object.fromEntries(SELF.filter(k => first[k] !== undefined).map(k => [k, first[k]]))});
  // Lo guardado de alguien, si se entiende.
  const clean = v => v && typeof v === 'object' && (v.armorId === 'none' || own(L, v.armorId)) ? {armorId: v.armorId, plain: !!v.plain, suelto: !!v.suelto, nativa: own(E.ARMOR, v.nativa) ? v.nativa : 'none', torpe: !!v.torpe, ...(v.sincasco && {sincasco: true}), ...(typeof v.piezas === 'string' && {piezas: E.mark(E.join(E.pieces('none', v.piezas), E.chest(v.armorId, v.piezas)), E.marks(v.piezas))})} : null;
  const mine = [...ALL, ...FINE].filter(p => good(p.slot, p.id).startsWith('arnes-')); // las que no venían ya del ropero
  const goods = Object.freeze(Object.fromEntries(mine.map(p => [good(p.slot, p.id), Object.freeze({name: name(p.slot, p.id), cost: row(p)[0], wear: true, rare: row(p)[0] >= 40000})]))), things = Object.freeze(Object.fromEntries(mine.map(p => { const r = row(p); return [good(p.slot, p.id), [r[1], r[2], r[3], 1, r[4]]]; })));
  /* Lo que hace cada oficio (CONJUNTOS-DE-ARMADURA.md, sección 10). sells: las armaduras que vende y hace; fits: lo que sabe ajustar; only: si vende piezas sueltas de un solo lugar del cuerpo.
     Los conjuntos son los de esas mismas armaduras. bases: cuántas armaduras sencillas tiene a la vista cada semana; lo demás se encarga. */
  const IRON = ['ring-mail', 'chain-mail', 'chain-shirt', 'scale-mail', 'breastplate', 'half-plate', 'splint', 'plate'], SOFT = ['padded', 'leather', 'studded-leather', 'hide'];
  const TRADES = Object.freeze({sastre: {sells: ['padded'], fits: ['padded']}, peletero: {sells: ['hide'], fits: ['hide', 'padded']}, curtidor: {sells: ['leather', 'studded-leather'], fits: ['leather', 'studded-leather', 'hide']}, zapatero: {sells: ['leather', 'studded-leather', 'hide', 'chain-shirt', 'scale-mail'], fits: SOFT, only: 'botas'},
    herrero: {sells: ['ring-mail', 'chain-mail'], fits: IRON}, armero: {sells: ['chain-shirt', 'scale-mail', 'breastplate', 'half-plate', 'splint', 'plate'], fits: IRON, bases: 2}}), trade = k => own(TRADES, k) ? TRADES[k] : null;
  const sets = k => { const t = trade(k); return t && !t.only ? Sets.ALL.filter(s => s.works && t.sells.includes(s.base)).map(s => s.id) : []; };
  const rack = k => { const t = trade(k); return t ? Object.fromEntries([...t.sells, ...sets(k)].flatMap(id => (t.only ? [t.only] : SLOTS).map(s => [good(s, id), 1]))) : {}; }, /* lo que se puede mandar a hacer */ bespoke = k => Object.keys(rack(k));
  const fits = (k, g) => { const t = trade(k), o = of(g); return !!t && !!o && (!t.only || o.slot === t.only) && t.fits.includes(E.base(o.id)); };
  // Lo de esta semana en una tienda: dos conjuntos y sus armaduras sencillas. Sale del nombre del lugar y de la semana, así todos ven lo mismo, y con las semanas pasan todos.
  const turn = (l, shop, day, n = 2) => { if (l.length <= n) return [...l]; const w = Math.floor(Math.max(0, day) / 7); let h = 7; for (const c of String(shop)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const at = (h + w * n) % l.length; return Array.from({length: n}, (_, i) => l[(at + i) % l.length]); };
  const week = (k, shop, day = 0) => turn(sets(k), shop, day), bases = (k, shop, day = 0) => { const t = trade(k); return t ? turn(t.sells, shop, day, t.bases || t.sells.length) : []; };
  // La hoja de fotos: una por pieza, en el orden de ALL.
  const PICS = Object.freeze([...ALL, ...Object.entries(E.PROPIO).flatMap(([slot, l]) => Object.keys(l).map(id => Object.freeze({slot, id})))]), SHEET = Object.freeze({cols: 10, rows: Math.ceil(PICS.length / 10), cell: 160}), cell = p => { const find = id => PICS.findIndex(q => q.slot === p.slot && q.id === id), i = !p ? -1 : find(p.id) >= 0 ? find(p.id) : find(E.base(p.id)); return i < 0 ? null : [i % SHEET.cols * SHEET.cell, floor(i / SHEET.cols) * SHEET.cell, SHEET.cell]; };
  // Lo que pesa lo puesto: el pecho y sus piezas.
  const weigh = h => SLOTS.reduce((n, s) => { const id = at(h, s); return n + (id ? row({slot: s, id})[3] : 0); }, 0) * (E.suit(h.armorId, h.piezas).fx.light ? .5 : 1);
  return {IDS, SLOTS, NAMES, ALL, PICS, FINE, good, of, type, name, at, all, any, trained, drags, turns, bespoke, minutes, strip, ac, change, look, off, full, tag, crossed, born, same, clean, goods, things, TRADES, rack, week, bases, fits, weigh, SHEET, cell};
});
