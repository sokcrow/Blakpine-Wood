/* Lumen · mundo sin cuadrícula — las armaduras como cosas: se compran, se cargan, se quedan en el piso y se cambian. Van encima de la ropa.
 * Nombre, tipo y CA salen de fh-mundo-equipo; aquí está lo que cuestan, lo que ocupan, quién las sabe usar y cuánto se tarda uno en cambiárselas.
 * Precios, pesos, fuerza y entrenamiento: manual de 2014. `armaduras.webp` son sus fotos; se rehacen con herramientas/fotos-armadura.cjs. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, get = (path, name) => node ? require(path) : root[name], api = Object.freeze(factory(get('./fh-mundo-equipo.js', 'FHMundoEquipo'), get('../rules/dnd/fh-dnd-rules.js', 'FHDndRules'), get('../rules/dnd/fh-dnd-races.js', 'FHDndRaces')));
  if (node) module.exports = api;
  root.FHMundoArnes = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (E, R, Z) {
  'use strict';
  // [precio en cobres, ancho, alto, libras, fuerza que pide, texto]
  const L = {
    padded: [500, 3, 2, 8, 0, 'Capas de tela acolchada y cosida.'], leather: [1000, 3, 2, 10, 0, 'Peto y hombreras de cuero hervido.'], 'studded-leather': [4500, 3, 2, 13, 0, 'Cuero flexible, reforzado con remaches.'],
    hide: [1000, 3, 3, 12, 0, 'Pieles gruesas, sin refinar.'], 'chain-shirt': [5000, 3, 2, 20, 0, 'Anillos de metal entre capas de ropa.'], 'scale-mail': [5000, 3, 3, 45, 0, 'Escamas de metal sobre cuero.'], breastplate: [40000, 3, 3, 20, 0, 'Pecho de metal a la medida. Deja libres brazos y piernas.'], 'half-plate': [75000, 3, 4, 40, 0, 'Placas de metal en casi todo el cuerpo.'],
    'ring-mail': [3000, 3, 3, 40, 0, 'Cuero con anillos pesados cosidos.'], 'chain-mail': [7500, 3, 4, 55, 13, 'Anillos entrelazados, de pies a cabeza.'], splint: [20000, 3, 4, 60, 15, 'Tiras verticales de metal sobre cuero.'], plate: [150000, 4, 4, 65, 15, 'Placas articuladas. Cada una se hace a la medida.']
  };
  const IDS = Object.freeze(Object.keys(L)), KIND = {ligera: 'light', media: 'medium', pesada: 'heavy'}, own = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null, {floor} = Math;
  const good = id => own(L, id) ? 'arnes-' + id : null, of = g => typeof g === 'string' && g.startsWith('arnes-') && own(L, g.slice(6)) ? g.slice(6) : null, type = id => E.ARMOR[id]?.[0] || 'ninguna', name = id => E.ARMOR[id]?.[2] || 'Sin armadura', strength = id => L[id]?.[4] || 0;
  // ¿Sabe usarla? Por su clase, por su raza, o porque ya es de las que trae desde que empezó.
  function trained(h = {}, id) { const k = KIND[type(id)]; if (!k) return true; const race = own(Z?.catalog, h.speciesId), sub = own(race?.variants, h.subraceId), from = own(E.ARMOR, h.nativa || h.armorId); return [R?.classes?.[h.classId]?.armor, race?.armor, sub?.armor].some(l => l?.includes(k)) || !!from && type(h.nativa || h.armorId) === type(id); }
  // Con menos fuerza de la que pide una armadura pesada se anda diez pies más lento. A los enanos no les pasa.
  const drags = (h = {}, id) => strength(id) > (h.str ?? 10) && h.speciesId !== 'dwarf';
  // Minutos: quitarse la de antes y ponerse la nueva.
  const minutes = (was, id) => (type(was) === 'ninguna' ? 0 : E.TYPES[type(was)].off) + (type(id) === 'ninguna' ? 0 : E.TYPES[type(id)].on);
  // La CA que tendría con esa puesta y lo demás igual. armsOn y up: el arma y el escudo.
  const ac = (h = {}, id = 'none', {armed = true, up = true} = {}) => E.create({saved: up ? null : {escudo: 'atras'}, armorId: id, shield: !!h.shield && armed, armed, natural: h.natural || null, bonus: h.armorBonus || 0}).ac(h.dex ?? 10);
  /* Lo que cambia en la ficha. plain: sin armadura, ¿va con su ropa o con el atuendo de su oficio? suelto guarda cómo era antes de tener armadura. */
  const change = (h, id) => { const bare = type(h.armorId) === 'ninguna', suelto = bare ? !!h.plain : h.suelto ?? true; return {armorId: type(id) === 'ninguna' ? 'none' : id, plain: type(id) === 'ninguna' ? suelto : !!h.plain, suelto, nativa: h.nativa || (bare ? 'none' : h.armorId), torpe: drags(h, id)}; };
  /* El sorteo del cuerpo mira si hay armadura: el mismo nombre con y sin ella sale con otra cara. Por eso la persona se toma de la ficha con la que nació y solo la ropa de la nueva.
     born: la ficha de nacimiento. crossed: ¿hace falta juntarlas? */
  const crossed = h => !!h?.nativa && (type(h.nativa) === 'ninguna') !== (type(h.armorId) === 'ninguna'), born = h => ({...h, armorId: h.nativa, plain: !!h.suelto}), SELF = ['name', 'skin', 'race', 'body', 'face', 'hair', 'cloth', 'weapon', 'tall'];
  const same = (now, first) => ({...now, ...Object.fromEntries(SELF.filter(k => first[k] !== undefined).map(k => [k, first[k]]))});
  // Lo guardado de alguien, si se entiende.
  const clean = v => v && typeof v === 'object' && (v.armorId === 'none' || own(L, v.armorId)) ? {armorId: v.armorId, plain: !!v.plain, suelto: !!v.suelto, nativa: own(E.ARMOR, v.nativa) ? v.nativa : 'none', torpe: !!v.torpe} : null;
  const goods = Object.freeze(Object.fromEntries(IDS.map(id => [good(id), Object.freeze({name: name(id), cost: L[id][0], wear: true, rare: L[id][0] >= 40000})]))), things = Object.freeze(Object.fromEntries(IDS.map(id => [good(id), [L[id][1], L[id][2], L[id][3], 1, L[id][5]]])));
  // Lo que tiene una tienda. war: almacén de tropa; si no, lo que se vende en un pueblo.
  const WAR = {padded: 2, leather: 2, hide: 1, 'chain-shirt': 2, 'scale-mail': 1, breastplate: 1, 'ring-mail': 1, 'chain-mail': 2, splint: 1, plate: 1}, TOWN = {padded: 1, leather: 2, 'studded-leather': 1, hide: 1, 'chain-shirt': 1, 'ring-mail': 1};
  const rack = (war = false) => Object.fromEntries(Object.entries(war ? WAR : TOWN).map(([k, n]) => [good(k), n]));
  // La hoja de fotos.
  const SHEET = Object.freeze({cols: 4, rows: 3, cell: 160}), cell = id => { const i = IDS.indexOf(id); return i < 0 ? null : [i % SHEET.cols * SHEET.cell, floor(i / SHEET.cols) * SHEET.cell, SHEET.cell]; };
  return {IDS, good, of, type, name, strength, trained, drags, minutes, ac, change, crossed, born, same, clean, goods, things, rack, SHEET, cell};
});
