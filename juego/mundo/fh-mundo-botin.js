/* Lumen · qué hacen contigo los que te vencen: robarte y largarse, dejarte ahí, capturarte, llevarte por rescate, rematarte o, si son arañas, guardarte para comer. Lo que más les convenga.
 * Es el mismo planificador GOAP de los monstruos: cada meta tiene un plan con pasos y costo; gana la que deja más, en piezas de cobre.
 * Regla de la casa: rematar no borra la partida. Te dan por muerto y alguien te encuentra con 1 PG. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(...(node ? [require('../rules/dnd/fh-dnd-goap.js'), require('./fh-mundo-rutina.js')] : [root.FHDndGoap, root.FHMundoRutina])));
  if (node) module.exports = api;
  root.FHMundoBotin = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Goap, Rutina) {
  'use strict';
  const {min, max, round} = Math, KEEP = ['mochila', 'morral', 'bolsa', 'costal', 'farol', 'zurron', 'armazon', 'cartera', 'bolsita', 'estuche', 'carcaj'], WORTH = 20;
  // Lo que vale la pena cargar: lo caro, nunca las bolsas ni la comida de a centavo.
  function goods(bag = {}) { const out = {}; for (const g in bag) if (bag[g] > 0 && Rutina.GOODS[g]?.cost >= WORTH && !KEEP.includes(g)) out[g] = bag[g]; return out; }
  const value = bag => Object.keys(bag).reduce((n, g) => n + Rutina.GOODS[g].cost / 2 * bag[g], 0);
  const ransom = level => 800 * max(1, level);
  // Los pasos. cost: minutos ahí parados, con el riesgo de que llegue alguien.
  const STEPS = [
    {id: 'registrar', name: 'registrarte', pre: {caido: true}, effects: {botin: true}, cost: 1}, {id: 'atar', name: 'atarte', pre: {caido: true, pareja: true}, effects: {atado: true}, cost: 2},
    {id: 'cargar', name: 'cargarte', pre: {atado: true}, effects: {preso: true}, cost: 5}, {id: 'rematar', name: 'rematarte', pre: {caido: true}, effects: {callado: true}, cost: 1}, {id: 'dejar', name: 'dejarte ahí', pre: {caido: true}, effects: {dejado: true}, cost: 0}
  ], GOALS = {robar: {botin: true}, secuestrar: {botin: true, preso: true}, matar: {botin: true, callado: true}, dejar: {dejado: true}, capturar: {botin: true, preso: true}};
  /* standing: cuántos quedan de pie. fallen: cuántos les tumbaste. again: cuántas veces ya los enfrentaste. fame: qué tanto te conocen quienes pagarían.
   * payer: si hay quien pague. guard: si hay guardia cerca. bent: {codicia, sana, miedo}, de 0 a 2, según quién manda. */
  function decide({standing = 1, fallen = 0, again = 0, purse = 0, bag = {}, level = 1, fame = 0, payer = false, guard = false, bent = {}, dead = 0, beast = ''} = {}) {
    // A quien teje no le importa tu bolsa: te envuelve y te guarda para después.
    if (beast === 'arana') return {goal: 'comer', steps: ['atar', 'cargar'], why: 'eres comida para después', take: 0, list: []};
    const {codicia = 1, sana = 1, miedo = 1} = bent, take = purse + value(goods(bag)), chance = payer ? min(.9, .15 + .12 * fame) : 0, risk = (guard ? 120 : 40) * miedo;
    const gain = {robar: 0, secuestrar: ransom(level) * chance * codicia / (1 + take / 3000) - 500, matar: ((fallen + dead * 2) * 1500 + again * 700) * sana - (2500 + 200 * fame + (guard ? 800 : 0)) * miedo, dejar: take <= 0 && !dead ? 1 : -Infinity, capturar: dead > 0 ? dead * 2000 - 600 * sana : -Infinity};
    const list = Object.keys(GOALS).map(id => { const p = Goap.plan({caido: true, pareja: standing > 1, botin: take <= 0, atado: false, preso: false, callado: false}, GOALS[id], STEPS); return {id, steps: p ? p.steps.map(s => s.id) : null, value: p && gain[id] > -Infinity ? round((id === 'dejar' ? 0 : take * codicia) + gain[id] - p.cost * risk) : -Infinity}; }).sort((a, b) => b.value - a.value), best = list[0];
    const why = best.id === 'dejar' ? 'no traes nada y no vale la pena' : best.id === 'capturar' ? 'quieren que respondas por los suyos' : best.id === 'robar' ? take > 0 ? 'con lo que traes ya ganaron el día' : 'no traes nada y no vales la molestia' : best.id === 'secuestrar' ? 'te conocen: alguien pagará por ti' : fallen > 1 ? 'les tumbaste a los suyos' : 'ya vuelves demasiado';
    return {goal: best.id, steps: best.steps, why, take, list};
  }
  return {decide, goods, value, ransom};
});
