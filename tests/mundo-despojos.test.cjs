'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), L = require('../juego/mundo/fh-mundo-despojos.js'), D = require('../juego/mundo/fh-mundo-duelo.js'), PT = require('../juego/mundo/fh-mundo-partida.js');
test('lo que lleva sale igual cada vez, y lo tomado no vuelve', () => {
  const a = L.belongings({id: 'x', stat: 'guard'}), b = L.belongings({id: 'x', stat: 'guard'}); assert.deepEqual(a, b); assert.ok(a.coins >= 50 && a.items.espada); const got = L.take(a, 'todo'); assert.equal(got.coins, b.coins); assert.ok(L.empty(a)); assert.ok(L.empty(L.belongings({id: 'y', beast: true})));
});
test('lo saqueado y el motivo del cautiverio se guardan en la partida', () => {
  const p = PT.place({loot: {x: {coins: 3, items: {pan: 1}}}, captive: {by: 'e', tries: 1, kind: 'comida'}}); assert.deepEqual(PT.place(p.save()).loot, {x: {coins: 3, items: {pan: 1}}}); assert.equal(PT.place(p.save()).captive.kind, 'comida');
});
test('amarrar: al caído sin tirada; al de pie, enfrentada', () => {
  const rolls = n => { const q = [...n]; return s => s === 20 ? q.shift() ?? 10 : 1; }, hero = {classId: 'fighter', level: 1, str: 16, dex: 10, con: 10, int: 10, wis: 10, cha: 10, hp: 10, ac: 12, weaponId: 'longsword'};
  const make = n => { const d = D.create({units: [{id: 'yo', name: 'tú', side: 'jugador', lead: true, ...D.hero(hero), resist: []}, {id: 'e', name: 'otro', side: 'enemigo', stat: 'commoner', resist: [], ...D.foe('commoner')}], roll: rolls(n)}); d.begin([]); d.by('yo').action = 1; return d; };
  let d = make([10, 10, 1, 20]); assert.equal(d.bind(d.by('yo'), d.by('e')).ok, false); d = make([10, 10, 20, 1]); assert.equal(d.bind(d.by('yo'), d.by('e')).ok, true); assert.equal(d.by('e').out, 'atado'); d = make([10, 10]); d.by('e').out = 'muriendo'; assert.equal(d.bind(d.by('yo'), d.by('e')).ok, true);
});
test('al derribarte deciden: dejarte, robarte, capturarte, rematarte o guardarte para comer', () => {
  const B = require('../juego/mundo/fh-mundo-botin.js'); assert.equal(B.decide({standing: 1}).goal, 'dejar'); assert.equal(B.decide({standing: 1, purse: 900}).goal, 'robar'); assert.equal(B.decide({standing: 2, dead: 1, bent: {sana: .6, miedo: 1.6}}).goal, 'capturar'); assert.equal(B.decide({standing: 3, dead: 2, bent: {sana: 2, miedo: .3}}).goal, 'matar'); assert.equal(B.decide({beast: 'arana'}).goal, 'comer');
});
