'use strict';
const {test} = require('node:test'), assert = require('node:assert/strict');
const X = require('../juego/mundo/fh-mundo-edificios.js'), G = require('../juego/mundo/fh-mundo-gremios.js'), {K, L, F, perdidos, encimados, expuestos, estorbos} = require('./ayuda/casas.cjs');
const OFICIOS = {obrador: [...Object.keys(X.OFICIOS), ...Object.keys(X.SERV)], herreria: [null, 'armero'], concejo: [null, 'gremio'], mercado: [null, 'pescado']}, VAR = {molino: ['viento', 'agua'], iglesia: ['parroquia', 'fuerte']};
const todos = function* (semillas) { for (const uso of [...Object.keys(X.USOS), 'cementerio', 'faro']) for (const oficio of OFICIOS[uso] || [null]) for (const variante of VAR[uso] || [null]) for (const tam of ['chica', 'mediana', 'grande']) for (let s = 1; s <= semillas; s++) yield {id: 'c', uso, oficio, variante, tam, ...(oficio === 'gremio' && {duerme: 'aparte'}), clima: ['templado', 'nieve', 'calor', 'costa'][(s + tam.length) % 4], seed: s * 7 + tam.length, pueblo: 'p' + s}; };
const nombre = o => [o.uso, o.oficio, o.variante, o.tam].filter(Boolean).join(' ');
test('la misma semilla da el mismo edificio', () => { for (const o of todos(1)) assert.equal(JSON.stringify(K.arma(o)), JSON.stringify(K.arma({...o}))); });
test('a cada cama, sitio, patio y piso de un edificio se llega caminando desde la calle', () => { const malas = []; for (const o of todos(1)) { const q = K.arma(o); assert.ok(q.ok, nombre(o) + ' ' + q.reason); malas.push(...perdidos(q, nombre(o))); } assert.deepEqual([...new Set(malas)].slice(0, 20), []); });
test('en los edificios los muebles no se enciman, ni estorban la escalera, ni se salen', () => { const malas = []; for (const o of todos(3)) { const {casa} = K.arma(o); if (casa) malas.push(...encimados(casa, nombre(o))); } assert.deepEqual([...new Set(malas)].slice(0, 20), []); });
test('lo íntimo no se ve desde la puerta, y cada mueble tiene sitio para usarse', () => { const malas = []; for (const o of todos(1)) { const q = K.arma(o); malas.push(...expuestos(q, nombre(o)), ...estorbos(q, nombre(o))); } assert.deepEqual([...new Set(malas)].slice(0, 20), []); });
/* Nada de bulto sin entrada: lo que se levanta más de 3 m junto a un edificio es una casa con puerta a la que se llega (eso lo ve perdidos), y cada torre, campana, faro o molino tiene el sitio desde donde se sube o se mueve. */
test('ninguna torre, campanario, faro, molino o cripta es de adorno', () => {
  const malas = [], SITIO = {campana: '.cuerda', faro: '.fuego', molino: '.freno'}; for (const o of todos(1)) {
    const q = K.arma(o), n = nombre(o), p = L.place({id: 'p', land: {half: 60, step: 4, wild: 0}, people: [], things: q.things});
    for (const t of q.things) if (t.kind !== 'casa') { const list = (L.things[t.kind]?.({...t, y: t.y || 0}) || []); for (const s of Array.isArray(list) ? list : []) { if (!s?.faces || s.ghost || s.hidden) continue; const v = s.faces.flat(), f = k => Math.max(...v.map(a => a[k])) - Math.min(...v.map(a => a[k])); if (f(1) > 3 && f(0) > 1.6 && f(2) > 1.6) malas.push(n + ' bulto sin entrada ' + t.kind); } }
    for (const u of p.usos) if (!p.spots[u.id + SITIO[u.kind]]) malas.push(n + ' sin ' + u.kind); for (const t of q.things) if (t.caracol && !(t.id + '.alto' in q.puntos)) malas.push(n + ' no se sube a ' + t.id);
    for (const [re, k] of [[/^(iglesia|catedral|capilla|concejo|academia)/, 'campana'], [/^molino/, 'molino'], [/^faro/, 'faro']]) if (re.test(n) && !p.usos.some(u => u.kind === k)) malas.push(n + ' le falta ' + k);
  } assert.deepEqual([...new Set(malas)].slice(0, 20), []); });
