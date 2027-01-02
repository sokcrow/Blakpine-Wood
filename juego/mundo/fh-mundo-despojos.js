/* Lumen · lo que lleva encima quien cae. Se decide por quién es, sale igual cada vez y lo tomado ya no vuelve (mismo principio que las pertenencias de Luminos).
 * Puro: sin pantalla ni guardado. Los bienes son los de fh-mundo-rutina; el dinero, en piezas de cobre. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoDespojos = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {floor} = Math;
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const rng = seed => () => (seed = (Math.imul(seed ^ seed >>> 15, 2246822507) + 0x6D2B79F5) >>> 0) / 4294967296;
  // Lo que cualquiera trae en los bolsillos, y lo que trae quien va armado. [bien, probabilidad, máximo]
  const ANY = [['pan', .5, 2], ['queso', .2, 1], ['fruta', .25, 2], ['antorcha', .15, 2], ['sal', .1, 1], ['cuerda', .08, 1], ['vendas', .15, 2], ['ganzuas', .03, 1]];
  const ARMS = {guard: [['espada', 1, 1]], veteran: [['espada_larga', 1, 1]], bandit: [['daga', 1, 1]], thug: [['martillo', .6, 1], ['daga', .6, 1]], scout: [['daga', 1, 1], ['flechas', .8, 1]]};
  // Quién no trae bolsa: las bestias y los monstruos.
  const PURSE = {commoner: [5, 150], guard: [50, 600], veteran: [200, 1500], bandit: [20, 900], thug: [20, 700], scout: [30, 500], noble: [500, 5000]};
  function belongings({id = '', stat = 'commoner', beast = false} = {}) {
    if (beast) return {coins: 0, items: {}};
    const r = rng(hash(id + '·' + stat)), [lo, hi] = PURSE[stat] || PURSE.commoner, items = {};
    for (const [g, p, n] of [...(ARMS[stat] || []), ...ANY]) if (n && r() < p) items[g] = 1 + floor(r() * n);
    return {coins: lo + floor(r() * (hi - lo + 1)), items};
  }
  const empty = l => !l.coins && !Object.keys(l.items).length;
  /* Toma algo: what = 'monedas', un bien, o 'todo'. Devuelve lo tomado y cambia lo que queda. */
  function take(left, what) {
    const got = {coins: 0, items: {}};
    if (what === 'monedas' || what === 'todo') { got.coins = left.coins; left.coins = 0; }
    for (const g of what === 'todo' ? Object.keys(left.items) : [what]) if (left.items[g] > 0) { got.items[g] = left.items[g]; delete left.items[g]; }
    return got;
  }

  /* ---- Arrastrar y cargar. Arrastrando se va 50% más lento, 5 puntos menos por cada punto de Atletismo. Devuelve cuánto de su paso le queda. */
  const pace = athletics => 1 - Math.max(0, Math.min(.75, .5 - .05 * (athletics || 0)));
  // Cargar: Atletismo CD 13 + el peso del cuerpo, uno por cada 25 kg (una persona: 2 o 3; un goliat: 4).
  const weight = height => Math.max(1, Math.round(22 * height * height / 25)), liftDC = height => 13 + weight(height);

  /* ---- Las tiradas sobre un cuerpo, con las acciones y CD de Luminos. Sin competencia en la habilidad, la CD sube 8. */
  const SKILLS = {investigation: ['Investigación', 'int'], sleightOfHand: ['Juego de manos', 'dex'], survival: ['Supervivencia', 'wis'], arcana: ['Conocimiento arcano', 'int'], athletics: ['Atletismo', 'str'], medicine: ['Medicina', 'wis'], religion: ['Religión', 'int'], history: ['Historia', 'int']};
  const ARCANE = ['fey', 'aberration', 'elemental', 'monstrosity', 'dragon', 'undead'];
  const study = type => type === 'construct' ? {id: 'desmontar', name: 'Desmontar', skill: 'arcana', dc: 10} : type === 'celestial' ? {id: 'celestial', name: 'Estudio celestial', skill: 'religion', dc: 12} : ARCANE.includes(type) ? {id: 'arcano', name: 'Estudio arcano', skill: 'arcana', dc: 12} : {id: 'autopsia', name: 'Autopsia', skill: 'medicine', dc: 12};
  /* Qué se le puede intentar. searched: ya se sabe lo que lleva. */
  function actions({dead = false, type = 'humanoid'} = {}) {
    const out = [{id: 'buscar', name: 'Buscar', skill: 'investigation', dc: 10}, {id: 'sustraer', name: 'Sustraer', skill: 'sleightOfHand', dc: 10}, {id: 'examinar', name: 'Examinar', skill: 'investigation', dc: 10}];
    if (type !== 'humanoid') out.push({id: 'recordar', name: 'Recordar criatura', skill: 'history', dc: 10});
    if (dead) {
      out.push(study(type)); const made = type === 'construct';
      // Cosechar y extraer solo de lo que no es gente.
      if (type !== 'humanoid') out.push({id: 'cosechar', name: 'Cosechar', skill: made || type === 'elemental' ? 'athletics' : 'survival', dc: 10}, {id: 'extraer', name: 'Extraer', skill: made || type === 'elemental' ? 'arcana' : 'medicine', dc: 12});
    }
    return out;
  }
  const ability = v => floor(((v ?? 10) - 10) / 2);
  function check(hero, action, d20) {
    const [label, ab] = SKILLS[action.skill], trained = !!hero[action.skill], mod = ability(hero[ab]) + (trained ? hero.prof || 2 : 0), dc = action.dc + (trained ? 0 : 8), total = d20 + mod;
    return {label, mod, dc, total, ok: total >= dc, margin: total - dc, trained};
  }
  // Lo que da el cuerpo, con las cantidades de Luminos según el tamaño.
  const SIZE = {tiny: .25, small: .6, medium: 1, large: 2, huge: 4, gargantuan: 8};
  const PARTS = {cosechar: {beast: [['carne', 2, 4], ['piel_cruda', 1, 1], ['hueso', 1, 3]], dragon: [['carne', 2, 4], ['piel_cruda', 1, 1], ['hueso', 1, 3]], monstrosity: [['carne', 2, 4], ['hueso', 1, 3]], construct: [['hierro', 1, 3]], elemental: [['piedra', 1, 3]], ooze: [['gelatina', 2, 4]]}, extraer: {beast: [['organo', 1, 2], ['glandula', 0, 1]], dragon: [['organo', 1, 2], ['glandula', 0, 1]], monstrosity: [['organo', 1, 2], ['glandula', 0, 1]], aberration: [['organo', 1, 2]], construct: [['pieza', 1, 2]]}};
  function harvest({id = '', action, type = 'beast', size = 'medium'} = {}) {
    const r = rng(hash(id + '·' + action)), k = SIZE[String(size).toLowerCase()] || 1, out = {};
    for (const [g, lo, hi] of PARTS[action]?.[type] || []) { const a = lo ? Math.max(1, floor(lo * k)) : 0, b = Math.max(a, Math.ceil(hi * k)), n = a + floor(r() * (b - a + 1)); if (n) out[g] = n; }
    return out;
  }
  return {belongings, take, empty, pace, weight, liftDC, actions, check, harvest, SKILLS};
});
