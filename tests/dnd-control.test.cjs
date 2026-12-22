// Dominar, confundir, desterrar y sus parientes (5e 2014).
const test = require('node:test'), assert = require('node:assert/strict'), D = '../juego/rules/dnd/';
const C = require(D + 'fh-dnd-control.js'), P = require(D + 'fh-dnd-possess.js'), combat = require(D + 'fh-dnd-combat.js'), bestiary = require(D + 'fh-dnd-bestiary.js'), spells = require(D + 'fh-dnd-spell-actions.js'), participants = require(D + 'fh-dnd-participants.js'), heroes = require(D + 'fh-dnd-quick-heroes.js'), strings = require(D + 'fh-dnd-rules-strings.js'), texts = require(D + 'fh-dnd-bestiary-action-strings.js'), save = require(D + 'fh-dnd-save-adapter.js'), kit = require(D + 'fh-dnd-creature-kit.js');
const at = (x, z = 0) => ({floor: 0, x: x * .3048, z: z * .3048});
function table(hero, foes, {random = () => 0, round = 1} = {}) {
  let state = combat.initialState(heroes.create(hero[0], {level: hero[1], text: strings})), me = at(0), now = 100, luck = random; const said = [], loose = [];
  for (const [id, species, x, z, relation = 'hostile'] of foes) state = participants.place(state, {id, species, relation, position: at(x, z)}, {canOccupy: () => true});
  state.creatureTurns = {version: 1, order: ['player', ...foes.map(f => f[0])], at: 0, round, active: true, startedAtRevision: 1};
  // Como el motor: cada cambio repasa caducidades y concentraciones.
  const shared = {read: () => state, commit: n => { spells.syncWarlockEffects(n, now); state = n; }, combat, bestiary, player: () => me, who: id => state.actors[id], label: id => id, random: () => luck(), now: () => now, notice: t => said.push(t), free: () => true, move: (id, p) => { if (id === 'player') me = {...p}; else state.actors[id].mapParticipant.position = {...state.actors[id].mapParticipant.position, ...p}; }, texts: () => texts, distance: participants.distance};
  const possess = P.create({...shared, spill() {}, swings: () => [{bonus: 5, dice: '1d8+3', type: 'slashing', reach: 5}]}), control = C.create({...shared, loosen: id => loose.push(id), puppet: possess.puppet, stroll: (id, to) => { shared.move(id, state.actors[to].mapParticipant.position); return true; }});
  const cast = (spell, targets, opts = {}) => { const by = opts.by || 'player', o = by === 'player' ? state.player : state.actors[by], actionId = 'c' + state.revision; o.spellcasting = {...o.spellcasting, concentration: {spellId: spell, actionId, targets: []}}; return control.cast({by, spell, targets, level: C.SPELLS[spell].from, dc: 15, actionId, ...opts}); };
  return {get state() { return state; }, set state(s) { state = s; }, get me() { return me; }, dice: f => { luck = f; }, pass: m => { now += m; }, said, loose, control, possess, cast, get foes() { return state.actors; }};
}
const pair = [['a', 'knight', 20, 0], ['b', 'veteran', 24, 0]], sides = t => Object.fromEntries(Object.entries(t.foes).map(([k, a]) => [k, a.mapParticipant.relation]));
test('dominar persona: el enemigo pelea de tu lado, y solo sirve con humanoides', () => {
  const t = table(['bard', 9], [...pair, ['o', 'ogre', 30, 0]]); assert.match(t.control.refuses('dominate-person', 'o', 'player'), /no es humanoide/); const r = t.cast('dominate-person', ['a']); assert.match(r.text, /a te obedece/); assert.deepEqual(sides(t), {a: 'ally', b: 'hostile', o: 'hostile'}); assert.ok(combat.validState(t.state));
  assert.equal(t.state.player.spellcasting.concentration.targets[0], 'a'); assert.match(t.control.refuses('dominate-person', 'a', 'player'), /ya obedece/);
  t.state.player.spellcasting.concentration = null; t.state.revision++; t.control.sweep(); t.foes.b.hp--; t.control.calm(); const n = JSON.parse(JSON.stringify(t.state)); spells.syncWarlockEffects(n, 100); assert.equal(n.actors.a.mapParticipant.relation, 'hostile'); assert.ok(!n.actors.a.conditions?.includes('charmed'));
});
test('si se resiste no gastas concentración, y ya en plena pelea salva con ventaja', () => {
  const t = table(['bard', 9], pair); t.dice(() => .99); assert.match(t.cast('dominate-person', ['a']).text, /se resiste/); assert.equal(t.state.player.spellcasting.concentration, null); assert.equal(sides(t).a, 'hostile');
  let rolls = 0; const u = table(['bard', 9], pair, {round: 3}); u.dice(() => { rolls++; return 0; }); u.cast('dominate-person', ['a']); assert.equal(rolls, 2);
});
test('cada golpe que recibe el dominado le da otra salvación', () => {
  const t = table(['bard', 9], pair); t.cast('dominate-person', ['a']); t.foes.a.hp -= 5; t.control.sweep(); assert.equal(sides(t).a, 'ally'); assert.match(t.said.at(-1), /sigue bajo el influjo/); t.control.sweep(); assert.equal(t.said.length, 1, 'un solo intento por golpe');
  t.foes.a.hp -= 5; t.dice(() => .99); t.control.sweep(); assert.equal(sides(t).a, 'hostile'); assert.match(t.said.at(-1), /recupera su voluntad/); assert.equal(t.state.player.spellcasting.concentration, null, 'sin víctima no queda nada que sostener');
});
test('cuando solo quedan los que te obedecen, se rinden', () => {
  const t = table(['bard', 9], pair); t.cast('dominate-person', ['a']); t.foes.b.hp = 0; assert.deepEqual(t.control.thralls(), ['a']); assert.deepEqual(t.control.settle(), ['a']); assert.equal(sides(t).a, 'neutral'); assert.equal(t.control.busy(), false);
});
test('un aliado dominado te ataca y, si lo tumbas, no muere', () => {
  const t = table(['fighter', 9], [['r', 'rakshasa', 20, 0], ['k', 'knight', 5, 0, 'ally']]); assert.match(t.cast('dominate-person', ['k'], {by: 'r'}).text, /k obedece a r/); assert.equal(sides(t).k, 'hostile'); t.foes.k.hp = 0; t.control.end('k'); t.state.revision++; const n = JSON.parse(JSON.stringify(t.state)); spells.syncWarlockEffects(n, 100); assert.equal(n.actors.k.mapParticipant.relation, 'ally'); assert.equal(n.actors.k.spared, true);
});
test('dominado, tu cuerpo golpea a los tuyos; a solas se queda quieto; al acabar repites la salvación', () => {
  const t = table(['fighter', 9], [['r', 'rakshasa', 20, 0], ['k', 'knight', 5, 0, 'ally']]); t.cast('dominate-person', ['player'], {by: 'r'}); assert.equal(t.control.lost(), 'thrall'); assert.ok(t.state.player.conditions.includes('incapacitated')); const hp = t.foes.k.hp, seq = [.95, .5]; t.dice(() => seq.shift() ?? 0); assert.match(t.control.body().text, /mueve tu cuerpo: golpea a k/); assert.ok(t.foes.k.hp < hp);
  t.foes.k.hp = 0; assert.match(t.control.body().text, /quedarte quieto/); t.control.end('player'); assert.equal(t.control.lost(), 'thrall'); let n = 0; t.dice(() => { n++; return .95; }); t.control.end('player'); assert.equal(n, 2, 'la segunda vez con ventaja'); assert.equal(t.control.lost(), ''); assert.ok(!t.state.player.conditions.includes('incapacitated'));
});
test('la elfa salva con ventaja contra el dominio', () => { let n = 0; const t = table(['wizard', 9], [['r', 'rakshasa', 20, 0]]); t.dice(() => { n++; return 0; }); t.cast('dominate-person', ['player'], {by: 'r'}); assert.equal(n, 2); });
test('destierro: sale del mapa, nadie lo alcanza y vuelve al acabar', () => {
  const t = table(['cleric', 9], pair); assert.match(t.cast('banishment', ['a']).text, /desaparece del mundo/); assert.ok(C.away(t.foes.a)); assert.deepEqual(t.loose, ['a']); assert.deepEqual(t.control.banished(), ['a']); t.pass(.5); t.control.sweep(); assert.ok(C.away(t.foes.a)); assert.equal(sides(t).a, 'hostile', 'sigue contando como enemigo');
  t.control.pass(); assert.equal(t.foes.a.held, undefined); assert.match(t.said.at(-1), /vuelve al mundo/); assert.deepEqual(t.control.departed(), []);
});
test('quien es de otro plano no vuelve si aguantas el minuto; si te rompen la concentración, sí', () => {
  const t = table(['cleric', 9], [['i', 'imp', 10, 0], ['b', 'veteran', 24, 0]]); t.cast('banishment', ['i']); t.control.pass(); assert.deepEqual(t.control.departed(), ['i']);
  const u = table(['cleric', 9], [['i', 'imp', 10, 0], ['b', 'veteran', 24, 0]]); u.cast('banishment', ['i']); const n = JSON.parse(JSON.stringify(u.state)); n.player.spellcasting.concentration = null; spells.syncWarlockEffects(n, 100.3); u.state = n; u.control.sweep(); assert.equal(u.foes.i.held, undefined); assert.deepEqual(u.control.departed(), []);
});
test('si te destierran y caen los tuyos, vuelves', () => {
  const t = table(['fighter', 9], [['m', 'archmage', 20, 0], ['k', 'knight', 5, 0, 'ally']]); t.cast('banishment', ['player'], {by: 'm'}); assert.equal(t.control.lost(), 'exile'); t.control.sweep(); assert.equal(t.control.lost(), 'exile'); t.foes.k.hp = 0; t.control.sweep(); assert.equal(t.control.lost(), ''); assert.equal(t.state.player.held, undefined);
});
test('confusión: el d10 decide el turno', () => {
  const t = table(['druid', 9], pair); t.cast('confusion', ['a', 'player']); const turn = (id, die, n = t.state) => { const s = JSON.parse(JSON.stringify(n)); s.creatureTurns.at = s.creatureTurns.order.indexOf(id); s.creatureTurns.active = false; let first = true; return bestiary.turn(s, {id: 'x' + die, phase: 'start', actorId: id, revision: s.revision}, {random: () => { if (first) { first = false; return (die - 1) / 10; } return 0; }}); };
  const kinds = [1, 4, 7, 9].map(d => turn('a', d).creatureTurns.warlockMotion.kind); assert.deepEqual(kinds, ['random-move', 'none', 'random-melee', 'normal']);
  const walk = turn('player', 1); assert.ok(!JSON.stringify(turn('player', 4).lastTraitEvent).includes('direction')); assert.ok(!turn('player', 4).lastTraitEvent.events.some(e => 'direction' in e && e.direction === undefined), 'un campo vacío rompía el ataque siguiente'); t.state = walk; assert.equal(t.control.lost(), 'daze'); assert.match(t.control.body().text, /sin rumbo/); assert.ok(t.me.x > at(20).x);
  t.state = turn('player', 9); assert.equal(t.control.lost(), '');
});
test('los dones de los monstruos salen de su texto', () => {
  const t = table(['fighter', 9], [['ab', 'aboleth', 20, 0], ['go', 'stone-golem', 8, 100], ['ha', 'harpy', 40, 0], ['su', 'succubus-incubus', 20, 20], ['dr', 'dryad', 20, 40], ['va', 'vampire-vampire', 20, 60], ['or', 'orc', 10, 80]]), g = id => t.control.gift(id);
  assert.deepEqual([g('ab').dc, g('ab').usage], [14, {kind: 'day', max: 3}]); assert.deepEqual([g('go').kind, g('go').dc, g('go').usage.min], ['slow', 17, 5]); assert.deepEqual([g('ha').kind, g('ha').dc], ['lure', 11]); assert.deepEqual(['su', 'dr', 'va'].map(k => g(k).kind), ['thrall', 'friend', 'friend']); assert.equal(g('or'), null);
  for (const k of ['ab', 'go', 'ha', 'su', 'dr', 'va']) assert.ok(!kit.rows(t.foes[k], texts).some(r => r.id === g(k).use), k + ' no lo repite en su kit');
});
test('la arpía te arrastra; al resistirte quedas a salvo de ella', () => {
  const t = table(['fighter', 3], [['ha', 'harpy', 40, 0], ['k', 'knight', 5, 0, 'ally']]), rule = t.control.gift('ha'); t.control.cast({by: 'ha', rule, targets: ['player', 'k'], dc: rule.dc}); assert.equal(t.control.lost(), 'lure'); assert.equal(t.control.lost('k'), 'lure'); assert.match(t.control.body().text, /hacia la canción/); assert.equal(t.me.x, at(40).x);
  t.dice(() => .99); t.control.end('player'); assert.equal(t.control.lost(), ''); assert.match(C.refuses(t.state, rule, 'player', 'ha', 101), /ya se resistió/); t.foes.ha.hp = 0; const n = JSON.parse(JSON.stringify(t.state)); spells.syncWarlockEffects(n, 100); assert.equal(n.actors.k.warlockEffects['gift-lure'], undefined, 'muerta la arpía, calla la canción'); assert.ok(!n.actors.k.conditions.includes('incapacitated'));
});
test('bajo el encanto de una dríade no puedes dañarla', () => { const t = table(['fighter', 5], [['dr', 'dryad', 20, 0], ['b', 'wolf', 9, 0]]), rule = t.control.gift('dr'); t.control.cast({by: 'dr', rule, targets: ['player'], dc: rule.dc}); assert.equal(t.control.charmed('player', 'dr'), true); assert.equal(t.control.charmed('player', 'b'), false); assert.equal(t.control.lost(), ''); });
test('la IA domina al que más pega, no destierra a su único rival y no gasta en quien es inmune', () => {
  const t = table(['fighter', 9], [['m', 'archmage', 20, 0], ['k', 'knight', 10, 0, 'ally'], ['c', 'commoner', 12, 12, 'ally']]), view = (id, x) => ({id, hp: 50, x: at(x).x, z: 0, floor: 0, visible: true, saves: {wis: 0, cha: 0}}), row = k => ({use: k, rule: {...C.SPELLS[k], key: k}, dc: 17, range: 60, radius: C.radius(k, C.SPELLS[k].from), cost: 4}), base = {me: at(20), friends: [], punch: id => ({k: 20, c: 2, player: 9}[id])}, foes = [view('player', 0), view('k', 10), view('c', 12)];
  assert.equal(t.control.plays('m', [row('dominate-person')], {...base, foes}).sort((a, b) => b.value - a.value)[0].targetId, 'k'); assert.equal(t.control.plays('m', [row('banishment')], {...base, foes: [foes[0]]}).length, 0); assert.ok(t.control.plays('m', [row('banishment')], {...base, foes}).length); t.foes.k.conditionImmunities = ['charmed']; assert.notEqual(t.control.plays('m', [row('dominate-person')], {...base, foes})[0].targetId, 'k');
});
test('Disipar magia y Quitar maldición', () => {
  const t = table(['cleric', 9], [['m', 'archmage', 20, 0], ['k', 'knight', 5, 0, 'ally']]); t.cast('dominate-person', ['k'], {by: 'm', level: 5}); assert.deepEqual(t.control.undoable('k', 'dispel-magic'), ['dominate-person']); assert.deepEqual(t.control.undoable('k', 'remove-curse'), []); t.dice(() => .2); assert.match(t.control.undo('k', 'dispel-magic', 3, 4), /no cede/); assert.equal(sides(t).k, 'hostile'); assert.match(t.control.undo('k', 'dispel-magic', 5, 4), /se deshace/); assert.equal(sides(t).k, 'ally');
  t.dice(() => 0); t.cast('bestow-curse', ['player'], {by: 'm', mode: 'attacks'}); assert.equal(t.state.player.warlockEffects['bestow-curse'].mode, 'attacks'); t.control.undo('player', 'remove-curse', 3, 0); assert.equal(t.state.player.warlockEffects['bestow-curse'], undefined);
});
test('todo sigue al volver a una partida guardada, y se limpia si ya no está quien lo sostiene', () => {
  const t = table(['fighter', 9], [['m', 'archmage', 20, 0], ['k', 'knight', 5, 0, 'ally']]), sheet = () => heroes.create('fighter', {level: 9, text: strings}); t.cast('banishment', ['player'], {by: 'm'}); const raw = JSON.parse(JSON.stringify(t.state)), again = save.migrate(raw, sheet()); assert.equal(again.player.warlockEffects.banishment.owner, 'm'); assert.equal(again.player.held.exile, true);
  delete raw.actors.m; raw.creatureTurns.order = ['player', 'k']; const lone = save.migrate(raw, sheet()); assert.equal(lone.player.held, undefined); assert.ok(!lone.player.conditions.includes('incapacitated'));
});
