/* Lumen · mundo sin cuadrícula — las armaduras como cosas: se compran, se cargan, se quedan en el piso y se cambian. Van encima de la ropa.
 * Van por piezas: el pecho (las doce del manual), casco, piernas, guantes y botas. Cómo se reparten la CA: fh-mundo-equipo.
 * Nombre, tipo y CA salen de fh-mundo-equipo; aquí está lo que cuestan, lo que ocupan, quién las sabe usar y cuánto se tarda uno en cambiárselas.
 * Precios, pesos, fuerza y entrenamiento: manual de 2014. `armaduras.webp` son sus fotos; se rehacen con herramientas/fotos-armadura.cjs. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, get = (path, name) => node ? require(path) : root[name], api = Object.freeze(factory(get('./fh-mundo-equipo.js', 'FHMundoEquipo'), get('../rules/dnd/fh-dnd-rules.js', 'FHDndRules'), get('../rules/dnd/fh-dnd-races.js', 'FHDndRaces')));
  if (node) module.exports = api;
  root.FHMundoArnes = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (E, R, Z) {
  'use strict';
  // El pecho. [precio en cobres, ancho, alto, libras, fuerza que pide, texto]. Con las piezas que trae su juego suma el precio y el peso del manual.
  const L = {
    padded: [500, 3, 2, 8, 0, 'Capas de tela acolchada y cosida.'], leather: [1000, 3, 2, 10, 0, 'Peto y hombreras de cuero hervido.'], 'studded-leather': [4000, 3, 2, 10, 0, 'Cuero flexible, reforzado con remaches.'],
    hide: [1000, 3, 3, 12, 0, 'Pieles gruesas, sin refinar.'], 'chain-shirt': [5000, 3, 2, 20, 0, 'Anillos de metal entre capas de ropa.'], 'scale-mail': [4200, 3, 3, 40, 0, 'Escamas de metal sobre cuero.'], breastplate: [40000, 3, 3, 20, 0, 'Pecho de metal a la medida. Deja libres brazos y piernas.'], 'half-plate': [59500, 3, 3, 31, 0, 'Placas de metal con hombreras.'],
    'ring-mail': [2200, 3, 3, 35, 0, 'Cuero con anillos pesados cosidos.'], 'chain-mail': [5000, 3, 3, 38, 13, 'Anillos entrelazados, del cuello a los muslos.'], splint: [17000, 3, 3, 40, 15, 'Tiras verticales de metal sobre cuero.'], plate: [95000, 3, 3, 35, 15, 'Peto, espaldar y hombreras. Se hace a la medida.']
  };
  // Las demás. [artículo, precio, ancho, alto, libras, texto]. El casco nasal y la capellina ya se vendían: son los mismos.
  const P = {
    casco: {nasal: ['casco_nasal'], capellina: ['capellina'], malla: ['arnes-cofia', 1000, 2, 1, 4, 'Cubre cabeza y cuello. Se ve bajo cualquier capucha.'], barbuta: ['arnes-barbuta', 3000, 2, 2, 5, 'De una pieza, con una ranura al frente.'], yelmo: ['arnes-yelmo', 5000, 2, 2, 6, 'Cerrado, con visera que sube y baja.']},
    piernas: {cuero: ['arnes-piernas-cuero', 500, 2, 2, 3, 'Cuero cocido al frente del muslo y la espinilla.'], malla: ['arnes-piernas-malla', 1500, 2, 2, 11, 'Anillos de la cintura al tobillo.'], placas: ['arnes-piernas-placas', 30000, 2, 3, 16, 'Muslera, rodillera y greba, articuladas.']},
    guantes: {cuero: ['arnes-guantes-cuero', 300, 2, 1, 2, 'Con brazal hasta el codo.'], malla: ['arnes-guantes-malla', 1000, 2, 1, 6, 'Mangas de anillos y guante acolchado.'], placas: ['arnes-guantes-placas', 15000, 2, 2, 6, 'Dedo por dedo, con brazal y codera.']},
    botas: {cuero: ['arnes-botas-cuero', 500, 2, 2, 3, 'Caña alta con láminas cosidas.'], placas: ['arnes-botas-placas', 10000, 2, 2, 8, 'Láminas de la punta al tobillo.']}
  };
  const IDS = Object.freeze(Object.keys(L)), SLOTS = Object.freeze(['casco', 'pecho', 'piernas', 'guantes', 'botas']), NAMES = Object.freeze({casco: 'Casco', pecho: 'Pecho', piernas: 'Piernas', guantes: 'Guantes', botas: 'Botas'}), KIND = {ligera: 'light', media: 'medium', pesada: 'heavy'}, own = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null, {floor} = Math, nude = t => t === 'ninguna' || !t;
  // Una pieza se nombra por su lugar y su clave. good: el artículo de la tienda; of: al revés.
  const good = (slot, id) => slot === 'pecho' ? own(L, id) ? 'arnes-' + id : null : own(own(P, slot), id)?.[0] || null, ALL = Object.freeze([...IDS.map(id => Object.freeze({slot: 'pecho', id})), ...Object.keys(P).flatMap(slot => Object.keys(P[slot]).map(id => Object.freeze({slot, id})))]), BY = new Map(ALL.map(p => [good(p.slot, p.id), p])), of = g => BY.get(g) || null;
  const type = (slot, id) => (slot === 'pecho' ? E.ARMOR[id]?.[0] : own(own(E.PIEZAS, slot), id)?.[0]) || 'ninguna', name = (slot, id) => (slot === 'pecho' ? E.ARMOR[id]?.[2] : own(own(E.PIEZAS, slot), id)?.[1]) || (slot === 'pecho' ? 'Sin armadura' : 'Nada'), strength = id => L[id]?.[4] || 0;
  // Lo que trae en un lugar.
  const at = (h = {}, slot) => slot === 'pecho' ? nude(type('pecho', h.armorId)) ? null : h.armorId : E.pieces(h.armorId, h.piezas)[slot], all = h => Object.fromEntries(SLOTS.map(s => [s, at(h, s)])), any = h => SLOTS.some(s => at(h, s));
  // ¿Sabe usarla? Por su clase, por su raza, o porque ya es de las que trae desde que empezó.
  function trained(h = {}, slot, id) { const t = type(slot, id), k = KIND[t], first = type('pecho', h.nativa || h.armorId); if (!k) return true; const race = own(Z?.catalog, h.speciesId), sub = own(race?.variants, h.subraceId); return [R?.classes?.[h.classId]?.armor, race?.armor, sub?.armor].some(l => l?.includes(k)) || E.RANGO[first] >= E.RANGO[t]; }
  // Con menos fuerza de la que pide una armadura pesada se anda diez pies más lento. A los enanos no les pasa.
  const drags = (h = {}, id) => strength(id) > (h.str ?? 10) && h.speciesId !== 'dwarf';
  // Minutos: quitarse la de antes y ponerse la nueva. El pecho se lleva casi todo; las otras, uno cada una.
  const half = (t, k) => t === 'ninguna' ? 0 : Math.max(1, E.TYPES[t][k] - E.TYPES[t][k === 'on' ? 'halfOn' : 'halfOff']), minutes = (slot, was, id) => slot === 'pecho' ? half(type(slot, was), 'off') + half(type(slot, id), 'on') : was || id ? 1 : 0, strip = h => at(h, 'pecho') ? E.TYPES[type('pecho', h.armorId)].off : any(h) ? 1 : 0;
  // La CA que tendría así y lo demás igual. armed y up: el arma y el escudo.
  const ac = (h = {}, {armed = true, up = true} = {}) => E.create({saved: up ? null : {escudo: 'atras'}, armorId: h.armorId || 'none', piezas: h.piezas ?? null, shield: !!h.shield && armed, armed, natural: h.natural || null, bonus: h.armorBonus || 0}).ac(h.dex ?? 10);
  /* Lo que cambia en la ficha. plain: sin armadura, ¿va con su ropa o con el atuendo de su oficio? suelto guarda cómo era antes de tener armadura. */
  const change = (h, slot, id) => { const was = E.pieces(h.armorId, h.piezas), chest = slot === 'pecho' ? id || 'none' : h.armorId || 'none', bare = nude(type('pecho', h.armorId)), none = nude(type('pecho', chest)), suelto = bare ? !!h.plain : h.suelto ?? true; return {armorId: none ? 'none' : chest, piezas: E.join(slot === 'pecho' ? was : {...was, [slot]: id || null}), plain: none ? suelto : !!h.plain, suelto, nativa: h.nativa || (bare ? 'none' : h.armorId), torpe: drags(h, chest)}; };
  // Todo fuera, y el juego completo de un pecho.
  const off = h => ({...change(h, 'pecho', null), piezas: '-,-,-,-'}), full = (h, id) => ({...change(h, 'pecho', id), piezas: E.JUEGO[id]?.[2] || '-,-,-,-'});
  // Las piezas, como las quiere la ficha del cuerpo (fh-mundo-equipo la viste). null: nada que cambiarle a lo que salió.
  const tag = h => h.piezas === undefined && !E.JUEGO[h.armorId]?.[2].match(/[a-z]/) ? null : {pecho: at(h, 'pecho'), ...E.pieces(h.armorId, h.piezas)};
  /* El sorteo del cuerpo mira si hay armadura: el mismo nombre con y sin ella sale con otra cara. Por eso la persona se toma de la ficha con la que nació y solo la ropa de la nueva.
     born: la ficha de nacimiento. crossed: ¿hace falta juntarlas? */
  const crossed = h => !!h?.nativa && (type('pecho', h.nativa) === 'ninguna') !== (type('pecho', h.armorId) === 'ninguna'), born = h => ({...h, armorId: h.nativa, plain: !!h.suelto}), SELF = ['name', 'skin', 'race', 'body', 'face', 'hair', 'cloth', 'weapon', 'tall'];
  const same = (now, first) => ({...now, ...Object.fromEntries(SELF.filter(k => first[k] !== undefined).map(k => [k, first[k]]))});
  // Lo guardado de alguien, si se entiende.
  const clean = v => v && typeof v === 'object' && (v.armorId === 'none' || own(L, v.armorId)) ? {armorId: v.armorId, plain: !!v.plain, suelto: !!v.suelto, nativa: own(E.ARMOR, v.nativa) ? v.nativa : 'none', torpe: !!v.torpe, ...(typeof v.piezas === 'string' && {piezas: E.join(E.pieces('none', v.piezas))})} : null;
  const mine = ALL.filter(p => good(p.slot, p.id).startsWith('arnes-')), row = p => p.slot === 'pecho' ? L[p.id] : P[p.slot][p.id].slice(1); // las que no venían ya del ropero
  const goods = Object.freeze(Object.fromEntries(mine.map(p => [good(p.slot, p.id), Object.freeze({name: name(p.slot, p.id), cost: row(p)[0], wear: true, rare: row(p)[0] >= 40000})]))), things = Object.freeze(Object.fromEntries(mine.map(p => { const r = row(p); return [good(p.slot, p.id), [r[1], r[2], r[3], 1, r[r.length - 1]]]; })));
  // Lo que tiene una tienda. war: almacén de tropa; si no, lo que se vende en un pueblo.
  const KNIT = {'arnes-piernas-cuero': 2, 'arnes-guantes-cuero': 2, 'arnes-botas-cuero': 2, 'arnes-cofia': 1, casco_nasal: 1, capellina: 1}, WAR = {'arnes-padded': 2, 'arnes-leather': 2, 'arnes-hide': 1, 'arnes-chain-shirt': 2, 'arnes-scale-mail': 1, 'arnes-breastplate': 1, 'arnes-ring-mail': 1, 'arnes-chain-mail': 2, 'arnes-splint': 1, 'arnes-plate': 1, ...KNIT, 'arnes-barbuta': 2, 'arnes-yelmo': 1, 'arnes-piernas-malla': 2, 'arnes-guantes-malla': 2, 'arnes-piernas-placas': 1, 'arnes-guantes-placas': 1, 'arnes-botas-placas': 1}, TOWN = {'arnes-padded': 1, 'arnes-leather': 2, 'arnes-studded-leather': 1, 'arnes-hide': 1, 'arnes-chain-shirt': 1, 'arnes-ring-mail': 1, ...KNIT};
  const rack = (war = false) => ({...(war ? WAR : TOWN)});
  // La hoja de fotos: una por pieza, en el orden de ALL.
  const SHEET = Object.freeze({cols: 5, rows: Math.ceil(ALL.length / 5), cell: 160}), cell = p => { const i = p ? ALL.findIndex(q => q.slot === p.slot && q.id === p.id) : -1; return i < 0 ? null : [i % SHEET.cols * SHEET.cell, floor(i / SHEET.cols) * SHEET.cell, SHEET.cell]; };
  // Lo que pesa lo puesto: el pecho y sus piezas.
  const weigh = h => SLOTS.reduce((n, s) => { const id = at(h, s), r = id && (s === 'pecho' ? L[id] : P[s][id]?.length > 1 ? P[s][id].slice(1) : [0, 0, 0, 5]); return n + (r ? r[3] : 0); }, 0);
  return {IDS, SLOTS, NAMES, ALL, good, of, type, name, strength, at, all, any, trained, drags, minutes, strip, ac, change, off, full, tag, crossed, born, same, clean, goods, things, rack, weigh, SHEET, cell};
});
