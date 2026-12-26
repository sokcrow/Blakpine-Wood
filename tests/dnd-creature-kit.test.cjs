'use strict';
const {test} = require('node:test'), assert = require('node:assert/strict'), D = '../juego/rules/dnd/';
const K = require(D + 'fh-dnd-creature-kit.js'), Dir = require(D + 'fh-dnd-director.js'), G = require(D + 'fh-dnd-goap.js'), data = require(D + 'fh-dnd-content-2014.js'), T = require(D + 'fh-dnd-bestiary-action-strings.js'), traits = require(D + 'fh-dnd-creature-traits.js');
const rows = id => K.rows({bestiaryId: id, actions: data.monsters[id].actions}, T), M = .3048;
const foe = (id, x, z = 0, extra = {}) => ({id, hp: 60, maxHp: 60, x: x * M, z: z * M, floor: 0, ac: 14, saves: {str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0}, type: 'humanoid', visible: true, ...extra});
const me = extra => ({id: 'm', hp: 100, maxHp: 100, int: 14, x: 0, z: 0, floor: 0, ...extra});
test('los alientos y miradas del SRD salen del texto con su área, CD, daño y recarga', () => {
  const breath = rows('young-red-dragon').find(r => r.kind === 'save'); assert.deepEqual([breath.shape, breath.size, breath.ability, breath.dc, breath.damage[0].dice, breath.damage[0].type, breath.half, breath.usage.min], ['cone', 30, 'dex', 17, '16d6', 'fire', true, 5]);
  assert.equal(rows('adult-brass-dragon').filter(r => r.use === breath.use || /Aliento/.test(r.label)).length, 2, 'dragón metálico: dos alientos'); assert.equal(rows('storm-giant')[0].shape, 'burst'); assert.equal(rows('storm-giant')[0].range, 500);
  const gaze = rows('adult-red-dragon').find(r => r.condition === 'frightened'); assert.ok(gaze.once && gaze.repeat && gaze.size === 120);
});
test('el cono alcanza lo que tiene delante y no lo de atrás ni lo muy abierto', () => { const r = {shape: 'cone', size: 30}; assert.deepEqual(K.covered(r, me(), foe('a', 20), [foe('a', 20), foe('b', 20, 8), foe('c', 10, 18), foe('d', -10), foe('e', 45)]).map(x => x.id), ['a', 'b']); });
test('recarga y usos por día', () => { const breath = rows('young-red-dragon').find(r => r.kind === 'save'), day = rows('deva').find(r => r.kind === 'heal'); assert.ok(K.ready({}, breath)); assert.ok(!K.ready({kitSpent: {[breath.use]: 5}}, breath)); assert.ok(K.ready({kitUses: {[day.use]: 2}}, day)); assert.ok(!K.ready({kitUses: {[day.use]: 3}}, day)); });
test('no hace spam: lo recién usado vale menos', () => {
  const list = [rows('adult-red-dragon').find(r => r.damage)], fresh = K.plays(list, {self: me(), foes: [foe('p', 20)], speedFt: 30})[0], tired = K.plays(list, {self: me(), foes: [foe('p', 20)], speedFt: 30, memory: {[list[0].use]: 1}})[0]; assert.ok(tired.value < fresh.value * .6);
});
test('una mente lista no baña de fuego a los suyos', () => { const list = [rows('young-red-dragon').find(r => r.kind === 'save')], pal = foe('amigo', 22, 0, {hp: 60}); assert.ok(K.plays(list, {self: me(), foes: [foe('p', 20)], friends: [], speedFt: 0}).length); assert.equal(K.plays(list, {self: me(), foes: [foe('p', 20)], friends: [pal], speedFt: 0}).length, 0); });
test('los conjuros del mago se convierten en jugadas', () => {
  const c = traits.entries('mage').find(e => e.spellcasting).spellcasting, options = c.spells.map(g => ({id: g.id, key: 's:' + g.level, source: 'spellcasting', max: g.level ? 3 : null, spell: data.spells[g.id], level: g.level, dc: c.dc, casterLevel: 9})), list = K.spellRows(options, {attackBonus: c.attackBonus});
  const by = id => list.find(r => r.spellId === id); assert.equal(by('fire-bolt').kind, 'bolt'); assert.equal(by('fire-bolt').damage[0].dice, '2d10'); assert.equal(by('fireball').shape, 'burst'); assert.equal(by('magic-missile').kind, 'sure'); assert.equal(by('greater-invisibility').kind, 'veil'); assert.equal(by('cone-of-cold').shape, 'cone'); assert.ok(!by('light'));
});
test('GOAP: prefiere su aliento a la garra si vale más, y vuelve a golpear cuando no', () => {
  const base = {self: {id: 'm', hp: 100, maxHp: 100, int: 14, speedLeftFt: 30, actionAvailable: true, attackBonus: 8, strikes: [{id: 'g', reach: 5, ranged: false, average: 15}]}, targets: [{id: 'p', hp: 60, maxHp: 60, distanceFt: 5, visible: true, ac: 15}], allies: 0};
  assert.equal(G.decide({...base, plays: [{id: 'b', kind: 'save', value: 40, targetId: 'p', row: {}}]}).steps[0].do, 'use'); assert.equal(G.decide({...base, plays: [{id: 'b', kind: 'save', value: 3, targetId: 'p', row: {}}]}).steps[0].do, 'strike');
});
test('el Director sopla más a quien tiene más INT, y nada a una bestia', () => {
  const foes = [{...foe('p', 10), hp: 10, name: 'Ana', concentrating: true, saves: {str: -1, dex: 0, con: 0, wis: 0}, ac: 11}, {...foe('q', 12), name: 'Beto'}], ask = int => Dir.advise({self: me({int, relation: 'hostile', hasArea: true}), foes, friends: [], facts: {round: 1}}, {random: () => 0}).length;
  assert.deepEqual([2, 10, 14, 18, 22].map(ask), [0, 1, 2, 3, 4]); assert.ok(Dir.advise({self: me({int: 10, relation: 'hostile'}), foes, facts: {round: 1}}, {random: () => .9}).length === 0, 'a veces entiende mal');
});
test('una pista cambia a quién ataca', () => {
  const snap = {self: {id: 'm', hp: 50, maxHp: 50, int: 12, speedLeftFt: 30, actionAvailable: true, strikes: [{id: 'g', reach: 5, average: 8}]}, targets: [{id: 'cerca', hp: 30, maxHp: 30, distanceFt: 10, visible: true}, {id: 'mago', hp: 30, maxHp: 30, distanceFt: 20, visible: true}]};
  assert.equal(G.chooseTarget(snap).id, 'cerca'); assert.equal(G.chooseTarget({...snap, advice: Dir.digest([{kind: 'break', targetId: 'mago'}])}).id, 'mago');
});
test('las lanzas del guardia llegan al cuaderno sin romper el golpe', () => {
  const B = require(D + 'fh-dnd-bestiary.js'), C = require(D + 'fh-dnd-creature-tactics.js'), S = require(D + 'fh-dnd-combat.js'), P = require(D + 'fh-dnd-participants.js');
  let st = P.place(S.initialState(require(D + 'fh-dnd-quick-heroes.js').create('fighter', {text: require(D + 'fh-dnd-rules-strings.js')})), {id: 'g', species: 'guard', relation: 'hostile', position: {floor: 0, x: 1.4, z: 0}}, {canOccupy: () => true}); st.actors.g.actions = C.complete(st.actors.g, T);
  const next = B.strike(st, {id: 'x', revision: st.revision, actorId: 'g', targetId: 'player', actionId: 'action-0', context: {melee: true, distanceFt: 5, targetSeesAttacker: true}}, {confirmed: true, random: () => .9}); assert.equal(next.lastEncounterAction.hit, true); assert.ok(next.player.hp < st.player.hp);
});
