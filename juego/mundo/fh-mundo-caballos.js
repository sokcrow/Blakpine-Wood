/* Lumen · los caballos que se venden: raza (D&D 5e), pelaje y tamaño. Cada animal sale con sus propias
 * estadísticas y de ellas sale su precio. Con la misma semilla, el establo ofrece los mismos. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoCaballos = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {round, floor, max} = Math;
  // vel: pies por turno; dados: [cuántos, caras, más]; carga en libras; precio en po del libro.
  const RAZAS = Object.freeze({
    monta: {nombre: 'Caballo de monta', fue: 16, des: 10, con: 12, ca: 10, vel: 60, dados: [2, 10, 2], carga: 480, precio: 75, talla: 1},
    guerra: {nombre: 'Caballo de guerra', fue: 18, des: 12, con: 13, ca: 11, vel: 60, dados: [3, 10, 3], carga: 540, precio: 400, talla: 1.08},
    tiro: {nombre: 'Caballo de tiro', fue: 18, des: 10, con: 12, ca: 10, vel: 40, dados: [3, 10, 3], carga: 540, precio: 50, talla: 1.14},
    poni: {nombre: 'Poni', fue: 15, des: 10, con: 13, ca: 10, vel: 40, dados: [2, 8, 2], carga: 225, precio: 30, talla: .8},
  });
  // base: el cuerpo; crin: crin y cola; mancha: lo blanco de un pinto.
  const PELAJES = Object.freeze({
    bayo: {nombre: 'Bayo', base: '#8a4526', crin: '#17120f'}, alazan: {nombre: 'Alazán', base: '#b0622c', crin: '#8c4318'},
    castano: {nombre: 'Castaño', base: '#4e2a1a', crin: '#241610'}, negro: {nombre: 'Negro', base: '#26211f', crin: '#0d0b0a'},
    tordo: {nombre: 'Tordo', base: '#9d9b97', crin: '#d9d6ce'}, palomino: {nombre: 'Palomino', base: '#c99a4e', crin: '#efe3c0'},
    pinto: {nombre: 'Pinto', base: '#7d4527', crin: '#2a1a12', mancha: '#e8e2d6'},
  });
  function suerte(texto) { let h = 2166136261; for (const c of String(texto)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, h | 1); h ^= h + Math.imul(h ^ h >>> 7, h | 61); return ((h ^ h >>> 14) >>> 0) / 4294967296; }; }
  function animal(raza, semilla) {
    const R = RAZAS[raza], r = suerte(raza + '|' + semilla), dado = n => 1 + floor(r() * n), de = l => l[floor(r() * l.length)];
    const [n, caras, mas] = R.dados; let pg = mas; for (let i = 0; i < n; i++) pg += dado(caras);
    const vel = R.vel + de([-5, 0, 0, 0, 5, 10]), fue = R.fue + de([-1, 0, 0, 1]), pelaje = de(Object.keys(PELAJES)), talla = round(R.talla * (.95 + r() * .1) * 100) / 100;
    // La velocidad pesa al cuadrado: es lo que más se paga.
    const medio = n * (caras + 1) / 2 + mas, precio = max(5, round(R.precio * (vel / R.vel) ** 2 * (pg / medio) ** .5 * (fue / R.fue) / 5) * 5);
    return {id: raza + '-' + semilla, raza, nombre: R.nombre, pelaje, talla, pg, ca: R.ca, fue, des: R.des, con: R.con, vel, carga: R.carga, precio};
  }
  // Lo que hay hoy en un establo: dos de monta, uno de tiro y un poni; de guerra, solo donde se cría.
  const oferta = (semilla, {guerra = false} = {}) => ['monta', 'monta', 'tiro', 'poni', ...(guerra ? ['guerra'] : [])].map((raza, i) => animal(raza, semilla + '.' + i));
  // Cuánto más corre (o menos) que un caballo de 60 pies: multiplica paso, trote y galope.
  const paso = a => a.vel / 60;
  /* Los que ya son tuyos, con dónde quedó cada uno en metros del mundo. */
  const STORE = 'lumen.caballos';
  const propios = store => { try { const v = JSON.parse(store?.getItem(STORE) || '[]'); return Array.isArray(v) ? v.filter(a => RAZAS[a?.raza] && PELAJES[a.pelaje] && Array.isArray(a.en) && a.en.every(Number.isFinite)) : []; } catch { return []; } };
  const escribe = (store, l) => { try { store?.setItem(STORE, JSON.stringify(l)); } catch { /* sin almacén dura la sesión */ } };
  const compra = (store, a, en) => escribe(store, [...propios(store).filter(b => b.id !== a.id), {...a, en}]);
  // Lo que se pone en el lugar: origen es dónde queda en el mundo su (0, 0).
  const montura = (a, [ox, oz], y) => ({id: a.id, x: a.en[0] - ox, y, z: a.en[1] - oz, yaw: a.en[2] || 0, talla: a.talla, pelaje: PELAJES[a.pelaje], paso: paso(a), jineteMax: a.raza === 'poni' ? 1.4 : null});
  function guarda(store, animales, [ox, oz]) {
    const l = propios(store); if (!l.length) return;
    for (const a of l) { const h = animales.find(v => v.id === a.id); if (h) a.en = [Math.round((h.x + ox) * 100) / 100, Math.round((h.z + oz) * 100) / 100, Math.round(h.yaw * 100) / 100]; }
    escribe(store, l);
  }
  return {RAZAS, PELAJES, STORE, animal, oferta, paso, propios, compra, montura, guarda};
});
