'use strict';
// Acciones y resistencia legendarias: leerlas del texto, repartir los puntos y decidir cuándo gastar.
const {test} = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), D = '../juego/rules/dnd/';
const L = require(D + 'fh-dnd-legendary.js'), K = require(D + 'fh-dnd-creature-kit.js'), texts = require(D + 'fh-dnd-bestiary-action-strings.js'), data = require(D + 'fh-dnd-content-2014.js'), combat = require(D + 'fh-dnd-combat.js');
const T = require(D + 'fh-dnd-creature-traits.js'), participants = require(D + 'fh-dnd-participants.js'), heroes = require(D + 'fh-dnd-quick-heroes.js'), strings = require(D + 'fh-dnd-rules-strings.js'), TEXTS = texts, bosses = Object.keys(TEXTS).filter(id => TEXTS[id].legendary?.length);
const actor = id => ({bestiaryId: id, actions: data.monsters[id].actions || []});

test('hay jefes con opciones y cada una cuesta de 1 a 3 puntos', () => {
  assert.ok(bosses.length >= 30); for (const id of bosses) { const rows = L.rows(actor(id), TEXTS, K); assert.ok(rows.length >= 2, id); for (const r of rows) { assert.ok(r.label && r.text && r.cost >= 1 && r.cost <= 3, id); assert.ok(['strike', 'use', 'move', 'blink', 'heal', 'spell', 'detect', 'dm'].includes(r.kind), id + ' ' + r.kind); } }
  assert.deepEqual(L.rows({bestiaryId: 'goblin'}, TEXTS, K), []);
});
test('el dragón rojo lee su cola, su percepción y sus alas', () => {
  const rows = L.rows(actor('adult-red-dragon'), TEXTS, K), wing = rows.find(r => /alas/i.test(r.label)); assert.deepEqual(rows.map(r => r.cost).sort(), [1, 1, 2]); assert.equal(rows.find(r => /colet/i.test(r.label)).kind, 'strike'); assert.equal(rows.find(r => /detect/i.test(r.label)).kind, 'detect');
  assert.equal(wing.kind, 'use'); assert.equal(wing.cost, 2); assert.equal(wing.save.ability, 'dex'); assert.equal(wing.save.dc, 22); assert.equal(wing.save.condition, 'prone'); assert.equal(wing.then, .5);
});
test('los puntos se gastan y nunca bajan de cero', () => { assert.equal(L.left({}), 3); assert.equal(L.left({legendSpent: 2}), 1); assert.equal(L.left({legendSpent: 9}), 0); });
test('reparte los puntos según los turnos que quedan', () => {
  const tail = {id: 'tail', cost: 1, value: 10}, wing = {id: 'wing', cost: 2, value: 26};
  assert.equal(L.pick([tail, wing], {points: 3, turns: 1}).id, 'wing'); assert.equal(L.pick([tail], {points: 1, turns: 3}).id, 'tail'); assert.equal(L.pick([wing], {points: 1, turns: 2}), null); assert.equal(L.pick([], {}), null); assert.equal(L.pick([{id: 'x', cost: 1, value: 0}], {}), null);
  assert.equal(L.pick([tail, {id: 'claw', cost: 1, value: 9}], {points: 1, turns: 1, last: 'tail'}).id, 'claw', 'no repite si hay algo parecido');
});
test('la resistencia se guarda para lo que importa', () => {
  const dragon = {ability: 'wis', hp: 250, maxHp: 256, int: 16, left: 3}; assert.equal(L.resist({...dragon, stakes: {spellId: 'hold-monster', level: 5, damage: 0}}), true); assert.equal(L.resist({...dragon, stakes: {spellId: 'sacred-flame', level: 0, damage: 18}}), false);
  assert.equal(L.resist({...dragon, stakes: {spellId: 'bane', level: 1, damage: 0}}), false); assert.equal(L.resist({...dragon, stakes: {spellId: 'fireball', level: 3, damage: 28}}), false); assert.equal(L.resist({...dragon, hp: 20, stakes: {spellId: 'fireball', level: 3, damage: 28}}), true); assert.equal(L.resist({...dragon, left: 0, stakes: {spellId: 'hold-monster', level: 5}}), false);
});
test('sin nadie que decida, una salvación fallada sigue fallada; con política, puede superarse', () => {
  const state = participants.place(combat.initialState(heroes.create('fighter', {level: 5, text: strings})), {id: 'd', species: 'adult-red-dragon', relation: 'hostile', position: {floor: 0, x: 3, z: 0}}, {canOccupy: () => true}), a = state.actors.d;
  assert.ok(T.get(a, 'legendary-resistance')); const roll = () => combat.savingThrow(a, 'wis', 99, {random: () => .1, stakes: {spellId: 'hold-monster'}}).success;
  assert.equal(roll(), false); let seen = null; combat.setLegendaryPolicy((t, info) => { seen = info; return true; }); try { assert.equal(roll(), true); assert.equal(seen.stakes.spellId, 'hold-monster'); assert.equal(seen.remaining, 3); assert.equal(T.remaining(a, 'legendary-resistance'), 2); } finally { combat.setLegendaryPolicy(null); } assert.equal(roll(), false);
});
test('el motor las usa al acabar el turno de otro y el juego carga el módulo', () => {
  const engine = fs.readFileSync(require.resolve(D + 'fh-dnd-engine.js'), 'utf8'), hook = fs.readFileSync(require.resolve('../juego/core/fh-multimode-save-hook.js'), 'utf8'); assert.ok(hook.indexOf('fh-dnd-legendary.js') > hook.indexOf('fh-dnd-creature-kit.js')); assert.ok(hook.indexOf('fh-dnd-legendary.js') < hook.indexOf('fh-dnd-engine.js'));
  const end = engine.slice(engine.indexOf('function finishClockRound')); assert.ok(end.indexOf('legendaryAfter(current)') < end.indexOf("phase:'end'}"));
});
test('Desintegrar alcanza a una sola criatura', () => { require(D + 'fh-dnd-spell-rules.js'); assert.equal(data.spells.disintegrate.area_of_effect, undefined); const row = K.spellRows([{id: 'disintegrate', source: 'x', key: 'x:disintegrate', spell: data.spells.disintegrate, dc: 20, level: 6, max: 1}], {})[0]; assert.equal(row.shape, 'one'); assert.equal(row.damage[0].dice, '10d6+40'); });
