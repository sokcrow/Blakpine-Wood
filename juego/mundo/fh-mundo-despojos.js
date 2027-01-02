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
  return {belongings, take, empty};
});
