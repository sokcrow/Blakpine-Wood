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
test('arrastrar frena la mitad, menos con Atletismo; cargar es CD 13 más el peso', () => {
  assert.equal(L.pace(0), .5); assert.equal(Math.round(L.pace(4) * 100), 70); assert.equal(L.pace(-9), .25); assert.equal(L.liftDC(1.75), 16); assert.ok(L.liftDC(2.2) > L.liftDC(1.1));
});
test('las tiradas sobre un cuerpo usan las CD de Luminos', () => {
  const hero = {int: 14, wis: 10, dex: 10, prof: 2, investigation: 1}, a = L.actions({dead: false}); assert.deepEqual(a.map(v => v.id), ['buscar', 'sustraer', 'examinar']);
  assert.equal(L.check(hero, a[0], 8).dc, 10); assert.ok(L.check(hero, a[0], 8).ok); assert.equal(L.check(hero, a[1], 8).dc, 18);
  const b = L.actions({dead: true, type: 'beast'}).map(v => v.id); assert.ok(['autopsia', 'cosechar', 'extraer', 'recordar'].every(v => b.includes(v))); assert.ok(!L.actions({dead: true}).some(v => v.id === 'cosechar'));
  assert.ok(L.harvest({id: 'x', action: 'cosechar', type: 'beast', size: 'large'}).carne >= 4);
});
