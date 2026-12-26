// El fantasma: entra en un cuerpo, lo controla y sale (5e 2014).
const test = require('node:test'), assert = require('node:assert/strict'), D = '../juego/rules/dnd/';
const P = require(D + 'fh-dnd-possess.js'), G = require(D + 'fh-dnd-grab.js'), combat = require(D + 'fh-dnd-combat.js'), bestiary = require(D + 'fh-dnd-bestiary.js'), participants = require(D + 'fh-dnd-participants.js'), heroes = require(D + 'fh-dnd-quick-heroes.js'), strings = require(D + 'fh-dnd-rules-strings.js'), texts = require(D + 'fh-dnd-bestiary-action-strings.js'), kit = require(D + 'fh-dnd-class-actions.js'), save = require(D + 'fh-dnd-save-adapter.js'), buffs = require(D + 'fh-dnd-buffs.js');
const at = (x, z = 0) => ({floor: 0, x: x * .3048, z: z * .3048});
function table(hero, foes, {random = () => 0} = {}) {
  let state = combat.initialState(heroes.create(hero[0], {level: hero[1], text: strings})), me = at(0), now = 100, luck = random; const said = [];
  for (const [id, species, x, z, relation = 'hostile'] of foes) state = participants.place(state, {id, species, relation, position: at(x, z)}, {canOccupy: () => true});
  state.creatureTurns = {version: 1, order: ['player', ...foes.map(f => f[0])], at: 0, round: 1, active: true, startedAtRevision: 1};
  const shared = {read: () => state, commit: n => { state = n; }, combat, bestiary, player: () => me, who: id => state.actors[id], label: id => id, random: () => luck(), now: () => now, notice: t => said.push(t), free: () => true, move: (id, p) => { if (id === 'player') me = p; else state.actors[id].mapParticipant.position = p; }, distance: participants.distance, texts: () => texts};
  const grab = G.create({...shared, sizeOf: () => 'medium'}), possess = P.create({...shared, spill: grab.spill, swings: () => [{bonus: 5, dice: '1d8+3', type: 'slashing', reach: 5}]});
  return {get state() { return state; }, set state(s) { state = s; }, get me() { return me; }, dice: f => { luck = f; }, said, grab, possess};
}
const party = [['g', 'ghost', 4, 0], ['ally', 'knight', 8, 0, 'ally'], ['orc', 'orc', 12, 0]];
test('solo el fantasma posee, y solo a humanoides que no estén protegidos ni ya se hayan resistido', () => {
  const t = table(['cleric', 9], [...party, ['wolf', 'wolf', 6, 9, 'ally']]), r = t.possess.rule('g'); assert.deepEqual([r.dc, r.reach, r.usage.min], [13, 5, 6]); assert.equal(t.possess.rule('orc'), null);
  assert.match(t.possess.refuses('wolf', 'g'), /humanoide/); assert.equal(t.possess.refuses('ally', 'g'), ''); t.state.actors.ally.buffs = {'protection-from-evil-and-good': {}}; assert.match(t.possess.refuses('ally', 'g'), /protegido/);
  t.dice(() => .99); assert.match(t.possess.attempt('g', 'player'), /rechazas/); assert.match(t.possess.refuses('player', 'g'), /resistió/); assert.ok(t.state.creatureTurns.actionsUsed.includes('g')); assert.equal(t.state.actors.g.kitSpent['action-3'], 6);
});
test('un aliado poseído cambia de bando, el fantasma no se puede tocar y al caer el cuerpo sale sin matarlo', () => {
  const t = table(['fighter', 6], party); assert.match(t.possess.attempt('g', 'ally'), /toma el control/); const a = () => t.state.actors.ally; assert.equal(a().mapParticipant.relation, 'hostile'); assert.equal(t.grab.outOfReach('player', 'g'), true); assert.equal(t.grab.outOfReach('player', 'ally'), false);
  a().mapParticipant.position = at(20); t.possess.sweep(); assert.equal(t.state.actors.g.mapParticipant.position.x, at(20).x, 'va con su víctima'); assert.ok(combat.validState(t.state));
  a().hp = 0; assert.deepEqual(t.possess.sweep(), ['ally']); assert.equal(a().mapParticipant.relation, 'ally'); assert.equal(t.state.actors.g.held, undefined); assert.equal(a().spared, true); assert.match(t.possess.refuses('ally', 'g'), /cayó/);
  delete t.state.creatureTurns; t.possess.sweep(); assert.equal(a().hp, 1); assert.equal(t.possess.busy(), false);
});
test('tu cuerpo poseído busca a los tuyos y los golpea, y repites la salvación al acabar', () => {
  const t = table(['fighter', 6], [['g', 'ghost', 4, 0], ['ally', 'knight', 25, 0, 'ally']]); 
  t.possess.attempt('g', 'player'); assert.ok(t.state.player.conditions.includes('incapacitated')); assert.equal(bestiary.ownActionAvailable(t.state, 'player') && bestiary.canAct(t.state.player), false);
  const hp = t.state.actors.ally.hp, seq = [.95, .5, .01]; t.dice(() => seq.shift() ?? 0); let r = t.possess.body(); assert.match(r.text, /golpea a ally/); assert.equal(r.freed, false); assert.ok(t.state.actors.ally.hp < hp); assert.ok(t.me.x > at(15).x); assert.equal(t.state.player.possessed.tries, 1);
  t.dice(() => .95); r = t.possess.body(); assert.equal(r.freed, true); assert.ok(!t.state.player.conditions.includes('incapacitated')); assert.equal(t.state.player.possessed, undefined); assert.match(t.possess.refuses('player', 'g'), /resistió/);
});
test('sin nadie a quien golpear se hiere a sí mismo, y si cae el fantasma sale', () => {
  const t = table(['fighter', 6], [['g', 'ghost', 4, 0]]); t.possess.attempt('g', 'player'); t.state.player.hp = 1; const seq = [.95, .5]; t.dice(() => seq.shift() ?? 0); const r = t.possess.body(); assert.match(r.text, /te hieres/); assert.equal(t.state.player.hp, 0); assert.equal(r.freed, true); assert.equal(t.state.actors.g.held, undefined);
});
test('lo sacan Expulsar muertos vivientes y Disipar el bien y el mal', () => {
  const t = table(['cleric', 9], party); t.possess.attempt('g', 'ally'); t.state = kit.use(t.state, 'turn-undead', {distance: id => id === 'g' ? 8 : 50, random: () => 0, now: 100}).state; assert.equal(t.state.actors.g.expelled, true); assert.deepEqual(t.possess.sweep(), ['ally']); assert.equal(t.state.actors.ally.mapParticipant.relation, 'ally'); assert.ok(t.state.actors.g.conditions.includes('frightened')); assert.equal(t.state.actors.ally.spared, undefined);
  const u = table(['cleric', 9], [['g', 'ghost', 4, 0], ['ally', 'knight', 0, 4, 'ally']]); u.possess.attempt('g', 'ally'); assert.throws(() => u.possess.dispel()); u.state = buffs.apply(u.state, {id: 'dispel-evil-and-good', now: 100}).state; assert.equal(u.possess.reachable(), 'ally'); assert.match(u.possess.dispel(), /rompe la posesión/); assert.equal(u.state.player.buffs['dispel-evil-and-good'], undefined); assert.equal(u.state.actors.ally.possessed, undefined);
});
test('protegido, los muertos vivientes te atacan con desventaja', () => {
  const t = table(['cleric', 9], party), foe = t.state.actors; assert.equal(combat.attackRollFlags(foe.g, t.state.player).disadvantage, false); t.state.player.buffs = {'protection-from-evil-and-good': {}}; assert.equal(combat.attackRollFlags(foe.g, t.state.player).disadvantage, true); assert.equal(combat.attackRollFlags(foe.orc, t.state.player).disadvantage, false);
});
test('la posesión sigue al volver a una partida guardada', () => {
  const t = table(['fighter', 6], party); t.possess.attempt('g', 'player'); const again = save.migrate(JSON.parse(JSON.stringify(t.state)), heroes.create('fighter', {level: 6, text: strings})); assert.equal(again.player.possessed?.by, 'g'); assert.ok(again.player.conditions.includes('incapacitated')); assert.equal(again.actors.g.held.ghost, true);
});
