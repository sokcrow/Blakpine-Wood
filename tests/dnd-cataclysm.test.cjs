// Conjuros que cambian el campo entero: ráfaga, gravedad, tormenta, terremoto, caparazón, muro prismático, jaula y telaraña que arde.
const test = require('node:test'), assert = require('node:assert/strict'), D = '../juego/rules/dnd/';
const W = require(D + 'fh-dnd-walls.js'), G = require(D + 'fh-dnd-grab.js'), C = require(D + 'fh-dnd-cataclysm.js'), combat = require(D + 'fh-dnd-combat.js'), bestiary = require(D + 'fh-dnd-bestiary.js'), participants = require(D + 'fh-dnd-participants.js'), heroes = require(D + 'fh-dnd-quick-heroes.js'), strings = require(D + 'fh-dnd-rules-strings.js'), texts = require(D + 'fh-dnd-bestiary-action-strings.js'), rules = require(D + 'fh-dnd-spell-rules.js'), look = require(D + 'fh-dnd-scenery.js');
const FT = .3048, at = (x, z = 0) => ({floor: 0, x: x * FT, z: z * FT}), feet = p => [Math.round(p.x / FT), Math.round(p.z / FT)];
function table(hero, foes, {random = () => .5, ...more} = {}) {
  let state = combat.initialState(heroes.create(hero[0], {level: hero[1], text: strings})), me = at(0), now = 100; const said = [], gone = [];
  for (const [id, species, x, z = 0, relation = 'hostile'] of foes) state = participants.place(state, {id, species, relation, position: at(x, z)}, {canOccupy: () => true});
  state.creatureTurns = {version: 1, order: ['player', ...foes.map(f => f[0])], at: 0, round: 1, active: true, startedAtRevision: 1};
  const shared = {read: () => state, commit: n => { state = n; }, combat, bestiary, player: () => me, who: id => state.actors[id], label: id => id, random: () => random(), now: () => now, notice: t => said.push(t), free: () => true, move: (id, p) => { if (id === 'player') me = p; else state.actors[id].mapParticipant.position = p; }, distance: participants.distance, exile: id => gone.push(id), ...more};
  const t = {get state() { return state; }, get me() { return me; }, set me(p) { me = p; }, a: id => id === 'player' ? state.player : state.actors[id], pos: id => feet(id === 'player' ? me : state.actors[id].mapParticipant.position), set luck(f) { random = f; }, wait: m => { now += m; }, said, gone, walls: W.create(shared), grab: G.create({...shared, texts: () => texts, sizeOf: () => 'medium'})};
  t.go = (id, x, z = 0) => { const from = id === 'player' ? me : state.actors[id].mapParticipant.position; shared.move(id, at(x, z)); return t.walls.moved(id, from, at(x, z)); };
  t.turn = (id, phase = 'start') => { state.creatureTurns.at = state.creatureTurns.order.indexOf(id); if (phase === 'start') state.creatureTurns.round += .001; t.walls.turn(id, phase); };
  t.hold = spell => { state.player.spellcasting.concentration = {spellId: spell, actionId: 'c', targets: []}; };
  t.cast = (spell, x, z = 0, o = {}) => { if (o.actionId) t.hold(spell); return t.walls.raise({spell, level: W.SPELLS[spell].from, dc: 30, ...W.shape(spell, at(x, z), o), ...o}); };
  return t;
}
test('los siete se pagan aparte, dicen qué hacen y tienen dibujo', () => {
  for (const id of Object.keys(C.SPELLS)) { assert.equal(rules.mode(id), 'utility', id); assert.ok(W.casts(id), id); assert.ok(W.SPELLS[id].how.length > 40, id); assert.ok(look.LOOK[id] || look.ZONE[id], id); }
});
test('Ráfaga de viento empuja en su dirección, frena contra el viento, sigue a su dueño y se gira', () => {
  const t = table(['druid', 5], [['f0', 'orc', 20], ['f1', 'orc', 20, 20]]), z = t.cast('gust-of-wind', 0, 0, {angle: 0, actionId: 'c'}).wall;
  assert.equal(W.inside(z, at(59)), true); assert.equal(W.inside(z, at(63)), false); assert.equal(W.inside(z, at(20, 8)), false); assert.equal(W.inside(z, at(-4)), false);
  t.turn('f0'); assert.deepEqual(t.pos('f0'), [35, 0]); t.turn('f1'); assert.deepEqual(t.pos('f1'), [20, 20]); t.turn('player'); assert.deepEqual(t.pos('player'), [0, 0], 'a quien la lanza no');
  assert.ok(t.walls.drag('f0', at(35), at(25)) > 9.9, 'cada pie contra el viento cuesta dos'); assert.equal(t.walls.drag('f0', at(25), at(35)), 0); assert.ok(t.go('f0', 25) > 9.9);
  t.me = at(0, 20); t.walls.sweep(); assert.equal(t.walls.owned('player')[0].c.z, 20 * FT); t.walls.guide(z.id, at(0, 60)); assert.ok(Math.abs(t.walls.owned('player')[0].dir - Math.PI / 2) < 1e-6);
  t.luck = () => .99; const u = table(['druid', 5], [['f0', 'orc', 20]], {random: () => .99}); u.cast('gust-of-wind', 0, 0, {angle: 0, dc: 5}); u.turn('f0'); assert.deepEqual(u.pos('f0'), [20, 0], 'quien salva se queda');
});
test('el viento no atraviesa una pared, se lleva la nube y suelta su concentración', () => {
  const t = table(['druid', 5], [['f0', 'orc', 20], ['f1', 'mage', 50, 20]], {free: (id, p) => p.x < 28 * FT}); t.a('f1').spellcasting = {...t.a('f1').spellcasting, concentration: {spellId: 'cloudkill', actionId: 'k'}};
  t.walls.raise({spell: 'cloudkill', owner: 'f1', level: 5, dc: 15, actionId: 'k', ...W.shape('cloudkill', at(40))}); t.cast('gust-of-wind', 0, 0, {angle: 0, actionId: 'c'}); assert.deepEqual(t.state.walls.map(w => w.spell), ['gust-of-wind']); assert.equal(t.a('f1').spellcasting.concentration, null);
  t.turn('f0'); assert.ok(t.pos('f0')[0] <= 28 && t.pos('f0')[0] > 24, String(t.pos('f0')));
});
test('empujar a alguien contra otra zona también le duele', () => {
  const t = table(['druid', 9], [['f0', 'ogre', 20]]); t.walls.raise({spell: 'moonbeam', level: 2, dc: 30, ...W.shape('moonbeam', at(35))}); t.cast('gust-of-wind', 0, 0, {angle: 0}); const hp = t.a('f0').hp; t.turn('f0'); assert.ok(t.a('f0').hp < hp);
});
test('Invertir la gravedad los levanta, los deja sin pasos ni golpes a mano y los suelta de golpe', () => {
  const t = table(['druid', 13], [['f0', 'ogre', 60], ['f1', 'orc', 200]]); t.cast('reverse-gravity', 60, 0, {actionId: 'c'}); const a = () => t.a('f0'); assert.equal(a().held.aloft, 100); assert.equal(t.a('player').held, undefined); assert.equal(combat.movementSpeed(a()), 0);
  assert.equal(t.walls.rise('player', 'f0'), 100); assert.ok(t.walls.stretch(5, 'player', 'f0') > 100); assert.equal(t.walls.rise('f1', 'player'), 0); assert.deepEqual(t.grab.sweep(), [], 'no es un enredo'); assert.equal(a().held.aloft, 100);
  const hp = a().hp; t.a('player').spellcasting.concentration = null; t.walls.sweep(); assert.equal(a().held, undefined); assert.ok(a().hp < hp - 10); assert.ok(a().conditions.includes('prone')); assert.ok(t.said.some(x => /cae desde 100 pies/.test(x)));
});
test('bajo techo la caída es corta, y solo salva quien tiene algo fijo a mano', () => {
  const t = table(['druid', 13], [['f0', 'ogre', 60]], {roof: () => 10, random: () => .99}), hp = t.a('f0').hp; t.cast('reverse-gravity', 60, 0, {actionId: 'c', dc: 5}); assert.equal(t.a('f0').held.aloft, 10, 'sin nada fijo no hay salvación'); assert.ok(t.a('f0').hp >= hp - 6 && t.a('f0').hp < hp);
  const u = table(['druid', 13], [['f0', 'ogre', 60]], {fixed: () => true, random: () => .99}); u.cast('reverse-gravity', 60, 0, {dc: 5}); assert.equal(u.a('f0').held, undefined);
  const v = table(['druid', 13], [['f0', 'ogre', 60]], {flies: () => true}); v.cast('reverse-gravity', 60); assert.equal(v.a('f0').held, undefined, 'quien vuela no cae');
});
test('Tormenta de venganza empeora cada turno, respeta a quien la lanza y acaba tapando la vista y las flechas', () => {
  const t = table(['druid', 18], [['f0', 'stone-giant', 60], ['f1', 'stone-giant', 90], ['k', 'stone-giant', 20, 20, 'ally']]), hp = id => t.a(id).hp, mine = hp('player'); t.cast('storm-of-vengeance', 0, 0, {actionId: 'c'}); assert.ok(t.a('f0').conditions.includes('deafened')); assert.ok(hp('k') < t.a('k').maxHp, 'a los aliados sí');
  let was = hp('f0'); t.turn('player'); assert.ok(hp('f0') < was && hp('f0') >= was - 6, 'ácido'); was = hp('f0'); const ally = hp('k'); t.turn('player'); assert.ok(hp('f0') < was - 20, 'rayos'); assert.equal(hp('k'), ally, 'los rayos solo buscan enemigos'); assert.equal(t.walls.open(at(60), at(90), 'sight'), true);
  t.turn('player'); t.turn('player'); assert.equal(t.state.walls[0].stage, 5); assert.equal(t.walls.open(at(60), at(90), 'sight'), false); assert.equal(t.walls.deflects(at(60), at(90)), true); assert.ok(t.walls.drag('f0', at(60), at(70)) > 9.9); assert.equal(hp('player'), mine);
});
test('Terremoto derriba cada turno, rompe la concentración y abre grietas de las que hay que trepar', () => {
  const t = table(['cleric', 15], [['f0', 'mage', 60], ['f1', 'ogre', 70]]); t.a('f0').spellcasting = {...t.a('f0').spellcasting, concentration: {spellId: 'fly', actionId: 'v'}}; t.cast('earthquake', 60, 0, {actionId: 'c'});
  assert.ok(t.a('f0').conditions.includes('prone')); assert.equal(t.a('f0').spellcasting.concentration, null); assert.equal(t.a('player').spellcasting.concentration.actionId, 'c', 'la suya no la pierde'); t.a('f1').conditions = []; t.turn('player', 'end'); assert.ok(t.a('f1').conditions.includes('prone'));
  t.turn('player'); const z = t.state.walls[0]; assert.ok(z.cracks.length >= 1 && z.cracks.length <= 6); const down = ['f0', 'f1'].find(id => t.a(id).held?.pit); assert.ok(down, t.said.join('\n')); const deep = t.a(down).held.pit; assert.equal(combat.movementSpeed(t.a(down)), 0); assert.equal(t.walls.rise('player', down), deep);
  for (let k = 0; k < 12 && t.a(down).held; k++) t.turn(down); assert.equal(t.a(down).held, undefined); assert.ok(t.said.some(x => /trepa por la grieta y sale/.test(x)));
});
test('Caparazón antivida no deja pasar a los vivos, sí a los muertos, y se rompe si te echas encima', () => {
  const t = table(['druid', 9], [['f0', 'orc', 20], ['f1', 'zombie', 0, 20], ['f2', 'wolf', 6]]); t.cast('antilife-shell', 0, 0, {actionId: 'c'}); assert.equal(t.walls.barred('f0', at(20), at(5)), true); assert.equal(t.walls.barred('f1', at(0, 20), at(0, 5)), false); assert.equal(t.walls.barred('f2', at(6), at(20)), true, 'quien quedó dentro no sale'); assert.equal(t.walls.barred('f0', at(20), at(14)), false);
  assert.equal(t.walls.open(at(0), at(20), 'shot'), true); t.me = at(1); t.walls.sweep(); assert.equal(t.state.walls.length, 1); t.me = at(12); t.walls.sweep(); assert.equal(t.state.walls, undefined); assert.equal(t.a('player').spellcasting.concentration, null);
});
test('Muro prismático: los tuyos lo cruzan, a los demás los ciega y casi los mata', () => {
  const t = table(['wizard', 17], [['f0', 'storm-giant', 25], ['f1', 'orc', 60], ['k', 'orc', 5, 5, 'ally']]); t.cast('prismatic-wall', 15, 0, {angle: Math.PI / 2, dc: 25}); assert.ok(t.a('f0').conditions.includes('blinded')); assert.ok(!t.a('f1').conditions?.includes('blinded')); assert.ok(!t.a('k').conditions?.includes('blinded')); assert.ok(!t.a('player').conditions?.includes('blinded'));
  assert.equal(t.walls.open(at(0), at(25), 'shot'), false); assert.equal(t.walls.open(at(0), at(25), 'move'), true); assert.ok(t.walls.risk(at(25), at(5), () => 1, 'f0') > 500); assert.equal(t.walls.risk(at(5), at(25), () => 1, 'player'), 0);
  const mine = t.a('player').hp; t.go('player', 20); assert.equal(t.a('player').hp, mine); t.go('player', 0); const hp = t.a('f0').hp; t.go('f0', 5); assert.ok(t.a('f0').hp < hp - 80, String(hp - t.a('f0').hp)); assert.ok(t.a('f0').prism && t.a('f0').rift);
  t.turn('f0'); assert.deepEqual(t.gone, ['f0'], 'el violeta lo manda a otro plano'); for (let k = 0; k < 3; k++) t.turn('f0', 'end'); assert.ok(t.a('f0').conditions.includes('petrified')); assert.ok(!t.a('f0').conditions.includes('restrained'));
});
test('Jaula de fuerza encierra sin concentración, pero deja pasar flechas y conjuros', () => {
  const t = table(['wizard', 13], [['f0', 'ogre', 40]]); t.cast('forcecage', 40); assert.equal(t.walls.open(at(40), at(0), 'move'), false); assert.equal(t.walls.open(at(40), at(0), 'shot'), true); assert.equal(t.walls.open(at(40), at(0), 'sight'), true); assert.ok(t.walls.fraction(at(40), at(0)) < .3); assert.equal(t.walls.nearest(at(31)), null, 'no se rompe a golpes'); t.wait(59); assert.equal(t.walls.sweep().length, 0); t.wait(2); assert.equal(t.walls.sweep().length, 1);
});
test('la telaraña arde con cualquier fuego, quema a quien sigue ahí y desaparece', () => {
  const t = table(['wizard', 9], [['f0', 'ogre', 20], ['f1', 'orc', 60]]); t.cast('web', 20, 0, {actionId: 'c'}); t.turn('f0'); assert.ok(t.a('f0').held?.zone); t.turn('player'); t.walls.sweep();
  t.state.lastMapSpell = {revision: 900, spellId: 'fire-bolt', events: [{targetId: 'f1', damage: 5, damageBreakdown: [{type: 'fire'}]}]}; t.walls.sweep(); assert.ok(!t.state.walls[0].lit, 'lejos no prende'); t.state.lastMapSpell = {revision: 901, spellId: 'fire-bolt', events: [{targetId: 'f0', damage: 5, damageBreakdown: [{type: 'fire'}]}]}; t.walls.sweep(); assert.equal(t.state.walls[0].lit, 'player'); assert.equal(t.a('player').spellcasting.concentration, null);
  const hp = t.a('f0').hp; t.turn('f0'); assert.ok(t.a('f0').hp < hp && t.a('f0').hp >= hp - 8); t.turn('player'); assert.equal(t.state.walls, undefined); globalThis.FHDndWalls = W; t.grab.sweep(); assert.equal(t.a('f0').held, undefined);
  const u = table(['wizard', 9], [['f0', 'ogre', 20]]); u.cast('web', 20); u.walls.raise({spell: 'wall-of-fire', level: 4, dc: 15, side: 1, ...W.shape('wall-of-fire', at(20), {angle: 0, feet: 40})}); assert.ok(u.state.walls.find(w => w.spell === 'web').lit, 'un muro de fuego encima también la prende');
});
test('los héroes rápidos de nivel alto traen los nuevos', () => {
  const has = (c, l) => heroes.create(c, {level: l, text: strings}).spellcasting.spells.map(s => s.id); for (const [c, l, id] of [['druid', 9, 'antilife-shell'], ['druid', 17, 'storm-of-vengeance'], ['druid', 13, 'reverse-gravity'], ['wizard', 17, 'prismatic-wall'], ['cleric', 15, 'earthquake']]) assert.ok(has(c, l).includes(id), c + ' ' + id);
});
