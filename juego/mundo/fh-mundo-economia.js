/* Reservas del asentamiento. Las unidades vendibles siguen en el mercado. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoEconomia = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const supplies = Object.freeze({
    comida: 'pescado', madera_combustible: 'lena',
    metal_herramientas: 'clavos', bienes_comercio: 'tejidos'
  });
  const categories = Object.keys(supplies);
  const tools = Object.freeze({martillo: 3, hacha: 2, pico: 2, clavos: 5, herradura: 4, anzuelos: 6, bisagras: 4, hierro: 4});
  const repairable = Object.freeze({martillo: 15, hacha: 20, pico: 20});
  const imports = Object.freeze({espada: 1, sal_refinada: 3});
  const names = Object.freeze({comida: 'Comida', madera_combustible: 'Leña y madera', metal_herramientas: 'Metal y herramientas', bienes_comercio: 'Bienes de comercio'});
  const goods = Object.freeze({
    hacha: {name: 'Hacha de leñador', cost: 500}, pico: {name: 'Pico', cost: 200},
    anzuelos: {name: 'Anzuelos de hierro', cost: 10}, bisagras: {name: 'Bisagras de hierro', cost: 35},
    hierro: {name: 'Barra de hierro', cost: 25},
    sal_refinada: {name: 'Sal refinada', cost: 25}
  });
  const own = (o, k) => Object.hasOwn(o, k);
  const clamp = n => Math.min(100, Math.max(0, Math.round(n)));
  function create(saved, type) {
    const initial = {comida: 55, madera_combustible: 80, metal_herramientas: 45, bienes_comercio: 36};
    const stock = Object.fromEntries(categories.map(k => [k, Number.isFinite(saved?.stock?.[k]) ? clamp(saved.stock[k]) : initial[k]]));
    return {type, stock, day: Number.isSafeInteger(saved?.day) ? saved.day : null, nextCaravanDay: Number.isSafeInteger(saved?.nextCaravanDay) ? saved.nextCaravanDay : null, wear: {...saved?.wear}};
  }
  function category(id, good) {
    if (!good || good.sleep || good.now && id !== 'comida') return null;
    if (good.food || ['comida', 'sal', 'raciones', 'harina'].includes(id)) return 'comida';
    if (['lena', 'antorcha', 'aceite'].includes(id)) return 'madera_combustible';
    return own(tools, id) ? 'metal_herramientas' : 'bienes_comercio';
  }
  function getPriceMultiplier(state, key) {
    const n = state?.stock[key];
    return n < 30 ? 1.5 : n > 70 ? 0.8 : 1;
  }
  function change(state, key, units) {
    if (state && own(state.stock, key)) state.stock[key] = clamp(state.stock[key] + units);
  }
  function consumeDay(state) {
    const use = state.type === 'pueblo' ? [4, 3, 2, 4] : [3, 2, 3, 4];
    categories.forEach((k, i) => change(state, k, -use[i]));
  }
  function delivery(state) {
    const incoming = {};
    categories.forEach((k, i) => {
      if (state.stock[k] >= 30) return;
      change(state, k, [30, 25, 35, 20][i]);
      incoming[supplies[k]] = [4, 3, 3, 2][i];
    });
    return {...incoming, ...imports};
  }
  function canBlacksmithCraft(id) { return own(tools, id); }
  return {create, category, change, consumeDay, delivery, getPriceMultiplier, canBlacksmithCraft, supplies, names, goods, tools, imports, repairable};
});
