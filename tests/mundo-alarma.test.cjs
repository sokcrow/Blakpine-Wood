'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const R = path.join(__dirname, '..', 'juego', 'mundo') + '/', A = require(R + 'fh-mundo-alarma.js');

// Un pueblo de juguete: piso plano, y cada persona anota a dónde la mandan.
const person = (id, x, more = {}) => { const p = {id, w: {pos: [x, 0, 0], lying: false}, log: [], ...more}; p.mind = {send: (at, o) => { p.log.push('va'); p.goal = [...at]; p.order = o; }, release: () => p.log.push('vuelve'), scare: () => p.log.push('huye'), hear: () => p.log.push('oye')}; return p; };
function town(people, {city = true} = {}) {
  const log = [], law = {crime: (p, value) => { log.push(['delito', p.id, value]); return {value}; }, worsen: (f, v) => { if (v > f.value) { f.value = v; log.push(['peor', v]); } }, identify: (f, g) => log.push(['visto', g.id])};
  const h = {me: () => ({pos: [0, 0, 0]}), label: p => p.id, voice() {}, law: () => law, sees: () => false, inFight: () => false, fighting: () => false, busy: () => false, face() {}, join: p => log.push(['entra', p.id]), fight: g => log.push(['pelea', g.id]), surrender: () => log.push(['rinde']), revive: p => { p.down = null; log.push(['revive', p.id]); }, ask: (t, w, list) => log.push(['pregunta', t, list.map(v => v[0])]), arrest: g => log.push(['preso', g.id]), jail: () => log.push(['calabozo'])};
  return {log, alarm: A.create({people, map: {city}, place: {space: {floorAt: () => ({y: 0})}, houses: [{id: 'casa'}]}, h})};
}
const run = (alarm, s) => { for (let i = 0; i < s * 10; i++) alarm.step(.1); };

test('fuera de poblado no responde nadie', () => { const g = person('guardia', 5, {watch: true}), v = person('victima', 1), t = town([g, v], {city: false}); assert.equal(t.alarm.start([v]), false); run(t.alarm, 5); assert.deepEqual(t.log, []); assert.deepEqual(g.log, []); });

test('cada testigo reacciona según su carácter', () => {
  assert.equal(A.reaction({id: 'a', nature: {temper: {valor: 3}}}, {guard: true}), 'ayuda');
  assert.equal(A.reaction({id: 'a', nature: {temper: {valor: 3}}}, {down: true}), 'socorre');
  assert.equal(A.reaction({id: 'a', nature: {temper: {valor: 0}}}, {guard: true, home: true}), 'avisa');
  assert.equal(A.reaction({id: 'a', nature: {temper: {valor: -3}}}, {guard: true, home: true}), 'huye');
  assert.equal(A.reaction({id: 'a', nature: {temper: {valor: -3}}}, {}), 'esconde');
});

test('quien no lo vio ni lo oyó no se entera, y el guardia no aparece: viene caminando desde donde está', () => {
  const g = person('guardia', 30, {watch: true}), v = person('victima', 1), t = town([g, v]); t.alarm.start([v]); run(t.alarm, 3);
  assert.deepEqual(g.log, []); assert.deepEqual(g.w.pos, [30, 0, 0]);
});

test('el testigo corre a avisar, el guardia camina hasta ti y al llegar ofrece rendirse', () => {
  const g = person('guardia', 30, {watch: true}), w = person('testigo', 4, {nature: {temper: {valor: 0}}}), v = person('victima', 1), t = town([g, w, v]); t.alarm.start([v]); run(t.alarm, 1);
  assert.deepEqual(t.alarm.roles, [['testigo', 'avisa']]); assert.deepEqual(w.goal, [30, 0, 0]); assert.equal(t.log.filter(e => e[0] === 'pregunta').length, 0);
  w.w.pos = [29, 0, 0]; run(t.alarm, 1); assert.ok(g.log.includes('va')); assert.deepEqual(g.goal, [0, 0, 0]); assert.ok(t.log.some(e => e[0] === 'visto'));
  g.w.pos = [2, 0, 0]; run(t.alarm, 1); const ask = t.log.find(e => e[0] === 'pregunta'); assert.deepEqual(ask[2], ['Rendirte', 'Resistir', 'Echar a correr']);
  assert.equal(t.log.filter(e => e[0] === 'pregunta').length, 1, 'no repite la pregunta enseguida');
});

test('un guardia que lo ve identifica de inmediato, y el delito sube si alguien cae', () => {
  const g = person('guardia', 8, {watch: true}), v = person('victima', 1), t = town([g, v]); t.alarm.start([v]); run(t.alarm, 1);
  assert.ok(t.log.some(e => e[0] === 'visto' && e[1] === 'guardia')); v.down = {t: 100}; t.alarm.over({how: 'gana', fallen: [v]}); assert.deepEqual(t.log.find(e => e[0] === 'peor'), ['peor', A.WORTH.herido]);
});

test('perder ante la guardia acaba en el calabozo; perder sin guardia, no', () => {
  const v = person('victima', 1), g = person('guardia', 3, {watch: true}), a = town([v, g]); a.alarm.start([v]); run(a.alarm, 1); assert.equal(a.alarm.over({how: 'pierde'}), true); assert.ok(a.log.some(e => e[0] === 'calabozo'));
  const b = town([person('victima', 1)]); b.alarm.start([person('otra', 1)]); assert.equal(b.alarm.over({how: 'pierde'}), false);
});

test('el valiente socorre al caído y lo levanta cuando ya no hay pelea', () => {
  const v = person('victima', 1, {down: {t: 100}}), w = person('valiente', 2, {brave: 1}), t = town([v, w]); t.alarm.start([v]); run(t.alarm, 6);
  assert.ok(t.log.some(e => e[0] === 'revive' && e[1] === 'victima'));
});
