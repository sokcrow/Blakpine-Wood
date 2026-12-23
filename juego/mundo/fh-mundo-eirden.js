/* Lumen · mundo sin cuadrícula — el modelo de mundo de Eirden: de qué tamaño es un lugar, de qué vive su gente y qué cuesta lo que se vende.
 * Las cifras salen de los datos del autor (Poblados, Abasto, Oficios, Milicias, Mercancias, Moneda, Historias); lo que ahí no viene se marca «de la casa».
 * Un mapa es un trozo de un lugar: aquí se sabe cuántas casas, guardias y puestos le tocan a ese trozo. Puro. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoEirden = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {round, max, min} = Math;
  // Habitantes de cada tipo de lugar, de menor a mayor. hogar, puesto y murada son de la casa: personas por casa, habitantes por puesto de mercado, y si se amuralla.
  const SIZES = Object.freeze({
    caserio: {name: 'Caserío', from: 40, to: 300, hogar: 5, puesto: 150, muralla: false}, aldea: {name: 'Aldea', from: 900, to: 1500, hogar: 5, puesto: 110, muralla: false}, fortaleza: {name: 'Fortaleza', from: 1200, to: 1500, hogar: 6, puesto: 160, muralla: true},
    villa: {name: 'Villa', from: 1800, to: 2500, hogar: 5, puesto: 90, muralla: true}, ciudad: {name: 'Ciudad', from: 4500, to: 62000, hogar: 6, puesto: 75, muralla: true}
  });
  // Por reino: de qué trabaja la gente (%), y qué parte está en armas todo el tiempo y en leva.
  const REALMS = Object.freeze({ARE: {name: 'Corona de Arven', people: ['humanos', 'orcos', 'halflings', 'gnomos'], faith: 'Las Tres Llamas', trades: {labranza: 48, pan: 12, talleres: 15, muelles: 13, gremios: 7, caballos: 5}, activos: 900, leva: 4100, enArmas: 6.1, guard: 'Lanza larga y escudo'}});
  const PLACES = Object.freeze({'PB-ARE1': {name: 'Ardgarth', realm: 'ARE', kind: 'villa', people: 2500, lives: 'Trigo y caballos'}, 'PB-ARE2': {name: 'Treforan', realm: 'ARE', kind: 'villa', people: 1800, lives: 'Frontera sur con Elathar'}, 'PB-ARE3': {name: 'Penvarren', realm: 'ARE', kind: 'aldea', people: 1500, lives: 'Huertas del río'}});
  const DAILY = Object.freeze({food: .8, water: 30}); // kg y litros por persona y día
  const kindOf = people => people < 900 ? 'caserio' : people < 1700 ? 'aldea' : people < 4500 ? 'villa' : 'ciudad';
  /* Lo que le toca a un lugar de tantos habitantes. activos: soldados del reino repartidos por población; de noche y de día hacen turnos. */
  function settle(people, {realm = 'ARE', kind = kindOf(people)} = {}) {
    const s = SIZES[kind], r = REALMS[realm], total = r.activos + r.leva, active = r.enArmas / 100 * r.activos / total, guards = max(s.muralla ? 8 : 2, round(people * active)), trades = {}; for (const k in r.trades) trades[k] = round(people * .55 * r.trades[k] / 100); // de la casa: trabaja algo más de la mitad
    return {kind, name: s.name, people, houses: round(people / s.hogar), stalls: max(1, round(people / s.puesto)), guards, watch: max(1, round(guards / 3)), levy: round(people * r.enArmas / 100), inns: max(1, round(people / 700)), temples: max(1, round(people / 1200)), trades, food: round(people * DAILY.food), water: round(people * DAILY.water), wall: s.muralla};
  }
  // Un mapa muestra solo un trozo: la proporción sale de las casas que dibuja.
  function extract(people, houses, o) { const all = settle(people, o), k = min(1, houses / all.houses); return {...all, share: k, here: {people: round(people * k), guards: max(2, round(all.guards * k)), stalls: max(1, round(all.stalls * k))}}; }

  // Precios en piezas de cobre (10 pc = 1 pp, 50 = 1 pe, 100 = 1 po) y quién vende o compra cada cosa.
  const COINS = Object.freeze({pc: 1, pp: 10, pe: 50, po: 100, ppt: 1000});
  const TRADE = Object.freeze({
    trigo: {name: 'Trigo y cebada', cost: 1, unit: 'libra', from: ['ARE', 'ORD', 'GWE', 'ELA']}, harina: {name: 'Harina', cost: 2, unit: 'libra', from: ['ARE']}, pescadoseco: {name: 'Pescado seco', cost: 4, unit: 'libra', from: ['MUI', 'AGU', 'COR']}, vino: {name: 'Vino', cost: 20, unit: 'jarra'}, sal: {name: 'Sal', cost: 5, unit: 'libra'},
    hierro: {name: 'Hierro', cost: 10, unit: 'libra'}, madera: {name: 'Tablón', cost: 10, unit: 'tablón'}, hierbas: {name: 'Hierbas medicinales', cost: 50, unit: 'manojo'}, cera: {name: 'Cera', cost: 20, unit: 'libra'}, lana: {name: 'Lana', cost: 10, unit: 'libra'}, cuero: {name: 'Cuero', cost: 100, unit: 'pieza'}, tejidos: {name: 'Tejidos', cost: 50, unit: 'yarda'}, herramientas: {name: 'Herramientas', cost: 200, unit: 'pieza'}, ceramica: {name: 'Cerámica', cost: 20, unit: 'pieza'}
  });
  // Lo que producen aquí sale barato; lo que viene de lejos, caro. De la casa: 10 % menos y 25 % más.
  const priced = (good, realm = 'ARE') => { const g = TRADE[good]; return g ? max(1, round(g.cost * (!g.from ? 1 : g.from.includes(realm) ? .9 : 1.25))) : null; };

  // Lo que se cuenta en Arven: la versión que oiría cualquiera, nunca lo que el mundo guarda en secreto.
  const HEARSAY = Object.freeze([
    'cuando la fiebre de Treforan, la ayuda de Dúnaren tardó dos meses, y los del Alba llegaron primero.', 'en Cobhrenn todavía cuentan los once que el rey Cadwal colgó en el muelle por no pagarles.', 'la caravana que iba a Brynhallt llevaba 63 de los nuestros. No volvió nadie.', 'los de Aerthenach van a pedir leva antes de la cosecha, como siempre.', 'en Penvarren las huertas dieron el doble, y aquí ni nabos.', 'en Ardgarth un caballo ya cuesta setenta y cinco piezas de oro.', 'los asaltos en Craiglethan empezaron porque los carros iban sin escolta.'
  ]);
  return {SIZES, REALMS, PLACES, DAILY, COINS, TRADE, HEARSAY, kindOf, settle, extract, priced};
});
