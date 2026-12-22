// Muros mágicos, monstruos que agarran o tragan y transformaciones.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), D = '../juego/rules/dnd/';
const W = require(D + 'fh-dnd-walls.js'), G = require(D + 'fh-dnd-grab.js'), F = require(D + 'fh-dnd-forms.js'), combat = require(D + 'fh-dnd-combat.js'), bestiary = require(D + 'fh-dnd-bestiary.js'), participants = require(D + 'fh-dnd-participants.js'), heroes = require(D + 'fh-dnd-quick-heroes.js'), strings = require(D + 'fh-dnd-rules-strings.js'), texts = require(D + 'fh-dnd-bestiary-action-strings.js'), rules = require(D + 'fh-dnd-spell-rules.js'), kit = require(D + 'fh-dnd-class-actions.js');
const FT = .3048, at = (x, z = 0) => ({floor: 0, x: x * FT, z: z * FT});
function table(hero, foes, {random = () => .5} = {}) {
  let state = combat.initialState(heroes.create(hero[0], {level: hero[1], text: strings})), me = at(0), now = 100; const said = [];
  for (const [id, species, x, z] of foes) state = participants.place(state, {id, species, relation: 'hostile', position: at(x, z)}, {canOccupy: () => true});
  state.creatureTurns = {version: 1, order: ['player', ...foes.map(f => f[0])], at: 0, round: 1, active: true, startedAtRevision: 1};
  const shared = {read: () => state, commit: n => { state = n; }, combat, bestiary, player: () => me, who: id => state.actors[id], label: id => id, random: () => random(), now: () => now, notice: t => said.push(t), free: () => true, move: (id, p) => { if (id === 'player') me = p; else state.actors[id].mapParticipant.position = p; }, distance: participants.distance};
  return {get state() { return state; }, get me() { return me; }, set me(p) { me = p; }, wait: m => { now += m; }, said, walls: W.create(shared), grab: G.create({...shared, texts: () => texts, sizeOf: id => id === 'player' ? state.player.sizeNow || 'medium' : 'medium'})};
}
test('un muro sólido cierra el paso y el disparo, el de fuego solo la vista, y el de viento solo las flechas', () => {
  const line = spell => ({walls: [{id: 'w', spell, floor: 0, level: 6, side: 1, ...W.shape(spell, at(10), {angle: Math.PI / 2, feet: 30})}]}), a = at(0), b = at(20);
  for (const [spell, move, shot, sight, bolt] of [['wall-of-stone', false, false, false, false], ['wall-of-force', false, false, true, false], ['wall-of-fire', true, true, false, false], ['wind-wall', true, true, true, true]]) { const s = line(spell); assert.equal(W.open(s, a, b, 'move'), move, spell); assert.equal(W.open(s, a, b, 'shot'), shot, spell); assert.equal(W.open(s, a, b, 'sight'), sight, spell); assert.equal(W.deflects(s, a, b), bolt, spell); assert.equal(W.open(s, a, at(0, 30), 'move'), true); }
  const k = W.fraction(line('wall-of-stone'), a, b); assert.ok(k > .3 && k < .5, 'se queda antes del muro: ' + k); assert.equal(W.fraction(line('wall-of-fire'), a, b), 1);
});
test('levantar, cruzar y acabar junto al fuego hacen daño una vez por turno, y el muro cae con la concentración', () => {
  const t = table(['wizard', 13], [['f0', 'ogre', 10, 0], ['f1', 'orc', 30, 0]]); t.state.player.spellcasting.concentration = {spellId: 'wall-of-fire', actionId: 'a1', targets: ['player']};
  const r = t.walls.raise({spell: 'wall-of-fire', level: 4, dc: 30, side: 1, actionId: 'a1', ...W.shape('wall-of-fire', at(10), {angle: Math.PI / 2, feet: 30})}); assert.deepEqual(r.rows.map(x => x.id), ['f0']); assert.ok(r.rows[0].damage > 0);
  const hp = t.state.actors.f1.hp; t.walls.moved('f1', at(30), at(5)); const burnt = t.state.actors.f1.hp; assert.ok(burnt < hp); t.walls.moved('f1', at(5), at(30)); assert.equal(t.state.actors.f1.hp, burnt, 'solo la primera vez del turno');
  assert.ok(t.walls.risk(at(0), at(20)) > 20); assert.deepEqual(t.walls.sweep(), []); t.state.player.spellcasting.concentration = null; assert.equal(t.walls.sweep().length, 1); assert.equal(t.walls.any(), false);
});
test('el hielo se rompe por tramos, teme al fuego y deja aire helado', () => {
  const t = table(['wizard', 13], [['f0', 'ogre', 30, 0]]); t.walls.raise({spell: 'wall-of-ice', level: 6, dc: 30, ...W.shape('wall-of-ice', at(10), {angle: Math.PI / 2, feet: 30})});
  assert.equal(t.walls.open(at(0), at(20), 'move'), false); const spot = t.walls.between(at(0), at(20)); assert.ok(spot); assert.equal(t.walls.smash(spot, 10, 'fire').damage, 20); assert.equal(t.walls.smash(spot, 10, 'slashing').broke, true); assert.equal(t.walls.open(at(0), at(20), 'move'), true);
  const hp = t.state.player.hp; t.walls.moved('player', at(0), at(20)); assert.ok(t.state.player.hp < hp);
});
test('los muros se pagan aparte del daño: el conjuro queda como utilidad', () => { for (const id of Object.keys(W.SPELLS)) if (!W.SPELLS[id].weapon) assert.equal(rules.mode(id), 'utility', id); });
test('lee del bestiario quién agarra y quién traga', () => {
  const r = id => G.rules(id, texts); assert.deepEqual([r('giant-toad').grabs['action-0'].dc, r('giant-toad').swallow.max, r('giant-toad').swallow.dice], [13, 'medium', '3d6']); assert.equal(r('behir').swallow.spit.damage, 30); assert.equal(r('purple-worm').swallow.rider, 19); assert.equal(r('gelatinous-cube').swallow.dodge, 12); assert.equal(r('shambling-mound').grabs['action-1'].both, true); assert.equal(r('goblin').swallow, null);
  for (const id of ['behir', 'giant-frog', 'giant-toad', 'remorhaz', 'kraken', 'purple-worm', 'tarrasque', 'gelatinous-cube', 'shambling-mound']) assert.ok(r(id).swallow, id);
});
test('el sapo agarra, traga, digiere y suelta al morir', () => {
  const t = table(['fighter', 5], [['f0', 'giant-toad', 3, 0], ['f1', 'orc', 8, 0]]), hit = {actionId: 'action-0', attacks: [{actionId: 'action-0', hit: true}]};
  assert.match(t.grab.onHit('f0', 'player', hit), /sujeto/); assert.ok(t.state.player.conditions.includes('restrained')); assert.equal(combat.movementSpeed(t.state.player), 0); const p = t.grab.prey('f0', [{id: 'player', hp: 9, distanceFt: 3}]); assert.equal(p.targetId, 'player');
  t.grab.swallow('f0', 'player'); assert.equal(t.state.player.held.inside, true); assert.ok(t.state.player.conditions.includes('blinded')); assert.equal(t.grab.outOfReach('f1', 'player'), true); assert.equal(t.grab.outOfReach('player', 'f1'), true); assert.equal(t.grab.outOfReach('player', 'f0'), false);
  const hp = t.state.player.hp; t.grab.start('f0'); assert.ok(t.state.player.hp < hp); t.state.actors.f0.hp = 0; assert.deepEqual(t.grab.sweep(), ['player']); assert.equal(t.state.player.held, undefined); assert.ok(!t.state.player.conditions.some(c => ['grappled', 'restrained', 'blinded'].includes(c)));
});
test('bastante daño desde dentro la hace escupir, y zafarse es una tirada contra su CD', () => {
  const t = table(['fighter', 12], [['f0', 'behir', 3, 0]], {random: () => 0}); t.grab.swallow('f0', 'player'); t.grab.start('player'); t.state.actors.f0.hp -= 31; assert.equal(t.grab.end('player'), true); assert.equal(t.state.player.held, undefined); assert.ok(t.state.player.conditions.includes('prone'));
  const u = table(['fighter', 5], [['f0', 'crocodile', 3, 0]], {random: () => .5}); u.grab.onHit('f0', 'player', {actionId: 'action-0', attacks: [{actionId: 'action-0', hit: true}]}); assert.equal(u.grab.struggle('player', -5).ok, false); assert.ok(u.state.player.held); assert.equal(u.grab.struggle('player', 5).ok, true); assert.equal(u.state.player.held, undefined);
});
test('Forma salvaje: límites por nivel, conserva la mente, protege los PG y devuelve lo que sobra', () => {
  const s = combat.initialState(heroes.create('druid', {level: 5, text: strings})), list = F.options('wild', {level: 5}); assert.ok(list.length > 10 && list.every(f => f.cr <= .5)); assert.ok(!F.options('wild', {level: 5}).some(f => f.id === 'hawk')); assert.ok(F.options('wild', {level: 9}).some(f => f.id === 'brown-bear'));
  const row = kit.list(s, {now: 1}).find(r => r.id === 'wild-shape'); assert.equal(row.enabled, true); const n = kit.use(s, 'wild-shape', {now: 1, form: 'wolf'}).state, p = n.player; assert.ok(combat.validState(n)); assert.equal(p.maxHp, 11); assert.equal(p.abilities.wis, s.player.abilities.wis); assert.equal(p.abilities.str, 12); assert.equal(kit.list(n, {now: 1}).find(r => r.id === 'unshape').on, true);
  const back = F.drop(n, 'player'); assert.equal(back.player.hp, s.player.hp); assert.equal(back.player.maxHp, s.player.maxHp); assert.deepEqual(back.player.attacks, s.player.attacks); assert.equal(back.player.features.class.extraAttack, s.player.features.class.extraAttack);
});
test('Polimorfar cambia a la criatura entera y se deshace sin dejar rastro; el licántropo pasa a híbrido con sus PG', () => {
  const t = table(['wizard', 13], [['f0', 'ogre', 5, 0], ['f1', 'werewolf-human', 5, 9]]), was = t.state.actors.f0.hp; const n = F.take(t.state, 'f0', {form: 'frog', actionId: 'x'}); assert.equal(n.actors.f0.bestiaryId, 'frog'); assert.equal(n.actors.f0.hp, 1); const b = F.drop(n, 'f0'); assert.equal(b.actors.f0.bestiaryId, 'ogre'); assert.equal(b.actors.f0.hp, was); assert.equal(b.actors.f0.sizeNow, undefined);
  assert.equal(F.hybrid('werewolf-human'), 'werewolf-hybrid'); assert.equal(F.hybrid('ogre'), null); t.state.actors.f1.hp = 20; const m = F.morph(t.state, 'f1', 'werewolf-hybrid'); assert.equal(m.actors.f1.hp, 20); assert.equal(m.actors.f1.bestiaryId, 'werewolf-hybrid'); assert.equal(F.immune(m.actors.f1), true);
});
test('la bestia del jugador agarra con su golpe, con su alcance, y suelta al volver a su forma', () => {
  globalThis.FHDndCreatureTactics = require(D + 'fh-dnd-creature-tactics.js'); globalThis.FH_DND_BESTIARY_ACTION_TEXT = texts;
  try {
    const t = table(['wizard', 15], [['f0', 'orc', 5, 0]]); Object.assign(t.state, F.take(t.state, 'player', {form: 'tyrannosaurus-rex', actionId: 'x'})); assert.deepEqual(t.state.player.attacks.map(a => a.rangeFt), [10, 10]);
    const hit = {actionId: 'action-1', attacks: [{actionId: 'action-1', hit: true}]}; assert.match(t.grab.onHit('player', 'f0', hit), /queda sujeto y sin poder moverse/); assert.ok(t.state.actors.f0.conditions.includes('restrained')); assert.deepEqual(t.grab.sweep(), []);
    const back = F.drop(t.state, 'player'); for (const k of Object.keys(back)) t.state[k] = back[k]; assert.deepEqual(t.grab.sweep(), ['f0']); assert.ok(!t.state.actors.f0.conditions.includes('restrained'));
    const u = table(['fighter', 5], [['f0', 'giant-spider', 3, 0]]); Object.assign(u.state, F.take(u.state, 'f0', {form: 'giant-toad', kind: 'dm', actionId: 'y'})); u.grab.swallow('f0', 'player'); assert.equal(u.state.player.held.inside, true); assert.deepEqual(u.grab.sweep(), []);
    const spider = F.drop(u.state, 'f0'); for (const k of Object.keys(spider)) u.state[k] = spider[k]; assert.deepEqual(u.grab.sweep(), ['player']); assert.equal(u.state.player.held, undefined);
  } finally { delete globalThis.FHDndCreatureTactics; delete globalThis.FH_DND_BESTIARY_ACTION_TEXT; }
});
test('al volver a una partida guardada siguen la forma, la presa, los muros y los efectos', () => {
  const save = require(D + 'fh-dnd-save-adapter.js'), sheet = heroes.create('druid', {level: 9, text: strings}), t = table(['druid', 9], [['f0', 'giant-toad', 3, 0]]);
  t.grab.swallow('f0', 'player'); t.state.player.buffs = {bless: {owner: 'player', actionId: 'b', expires: 999}}; t.state.walls = [{id: 'w1', spell: 'wall-of-stone'}];
  let n = save.migrate(t.state, combat.initialState(sheet).player); assert.equal(n.player.held.inside, true); assert.ok(n.player.buffs.bless); assert.equal(n.walls.length, 1);
  const z = table(['druid', 9], [['f0', 'orc', 30, 0]]); lay(z, 'web', 0); z.walls.turn('player', 'start'); assert.ok(z.state.player.held?.zone); n = save.migrate(z.state, combat.initialState(sheet).player); assert.equal(n.player.held.zone, n.walls[0].id); delete z.state.walls; n = save.migrate(z.state, combat.initialState(sheet).player); assert.equal(n.player.held, undefined); assert.ok(!n.player.conditions.includes('restrained'));
  t.state.actors.f0.hp = 0; n = save.migrate(t.state, combat.initialState(sheet).player); assert.equal(n.player.held, undefined); assert.ok(!n.player.conditions.includes('restrained'));
  const u = combat.initialState(sheet), hurt = u.player.maxHp - 20; u.player.hp = hurt; const wild = kit.use(u, 'wild-shape', {now: 1, form: 'brown-bear'}).state; wild.player.hp = 7;
  n = save.migrate(wild, combat.initialState(sheet).player); assert.equal(n.player.hp, 7); assert.equal(n.player.maxHp, wild.player.maxHp); assert.deepEqual(n.player.attacks, wild.player.attacks); assert.equal(n.revision, wild.revision);
  const back = F.drop(n, 'player'); assert.equal(back.player.hp, hurt); assert.equal(back.player.features.class.extraAttack, u.player.features.class.extraAttack);
});
/* ---------- zonas que se quedan en el mapa ---------- */
const lay = (t, spell, x, z = 0, more = {}) => t.walls.raise({spell, level: more.level || W.SPELLS[spell].from, dc: 30, ...W.shape(spell, at(x, z), {level: more.level || W.SPELLS[spell].from}), ...more});
test('cada zona se paga aparte, tiene forma y dice qué hace', () => {
  const zones = Object.keys(W.SPELLS).filter(k => W.SPELLS[k].zone); assert.ok(zones.length >= 23, zones.length);
  for (const id of zones) { assert.equal(W.casts(id), !W.SPELLS[id].weapon, id); assert.ok(W.SPELLS[id].how.length > 10, id); const f = W.shape(id, at(10)); assert.ok(f.r > 0 || f.h > 0 || f.len > 0, id); }
  assert.ok(W.shape('fog-cloud', at(0), {level: 3}).r > W.shape('fog-cloud', at(0), {level: 1}).r, 'la niebla crece con el nivel');
});
test('Rayo de luna hiere al entrar y al empezar el turno ahí, una vez por turno, y se puede mover', () => {
  const t = table(['druid', 9], [['f0', 'ogre', 20, 0], ['f1', 'orc', 40, 0]]); t.state.player.spellcasting.concentration = {spellId: 'moonbeam', actionId: 'm', targets: []};
  const r = lay(t, 'moonbeam', 20, 0, {actionId: 'm'}), hp = id => t.state.actors[id].hp, full = hp('f0'); assert.equal(hp('f0'), full, 'al aparecer no hiere'); t.walls.turn('f0', 'start'); assert.ok(hp('f0') < full); assert.ok(t.said.some(x => /Rayo de luna: f0 \d+ PG/.test(x)), t.said.join());
  const orc = hp('f1'); t.walls.moved('f1', at(40), at(18)); const once = hp('f1'); assert.ok(once < orc); t.walls.moved('f1', at(18), at(30)); t.walls.moved('f1', at(30), at(20)); assert.equal(hp('f1'), once, 'solo la primera vez del turno');
  t.walls.guide(r.wall.id, at(200)); assert.equal(Math.round((t.state.walls[0].c.x) / FT), 80, 'avanza 60 pies como mucho'); assert.equal(t.walls.heat('f0', at(20), () => 1), 0);
  t.state.player.spellcasting.concentration = null; assert.equal(t.walls.sweep().length, 1);
});
test('Guardianes espirituales va con su dueño, frena y perdona a los suyos', () => {
  const t = table(['cleric', 9], [['f0', 'ogre', 10, 0], ['f1', 'orc', 10, 5]]); t.state.actors.f1.mapParticipant.relation = 'ally'; lay(t, 'spirit-guardians', 0);
  const hp = t.state.actors.f1.hp, mine = t.state.player.hp; for (const id of ['f0', 'f1', 'player']) t.walls.turn(id, 'start'); assert.ok(t.state.actors.f0.hp < t.state.actors.f0.maxHp); assert.equal(t.state.actors.f1.hp, hp); assert.equal(t.state.player.hp, mine);
  t.me = at(50); t.walls.sweep(); assert.equal(Math.round(t.state.walls[0].c.x / FT), 50); assert.ok(t.walls.drag('f0', at(40), at(45)) > 4.9); assert.equal(t.walls.drag('f1', at(40), at(45)), 0);
});
test('Telaraña enreda, cuesta el doble cruzarla, y quien se suelta o la pierde queda libre', () => {
  const t = table(['wizard', 5], [['f0', 'orc', 20, 0]]); t.state.player.spellcasting.concentration = {spellId: 'web', actionId: 'w', targets: []}; lay(t, 'web', 20, 0, {actionId: 'w'}); t.walls.turn('f0', 'start');
  const orc = () => t.state.actors.f0; assert.equal(orc().held.zone, t.state.walls[0].id); assert.ok(orc().conditions.includes('restrained')); assert.equal(combat.movementSpeed(orc()), 0); assert.deepEqual(t.grab.sweep(), []); assert.ok(t.walls.drag('f0', at(20), at(25)) > 4.9);
  assert.equal(t.grab.struggle('f0', -5).ok, false); assert.equal(t.grab.struggle('f0', 60).ok, true); assert.ok(!orc().conditions.includes('restrained'));
  t.wait(1); t.walls.turn('f0', 'start'); assert.ok(orc().held); t.state.player.spellcasting.concentration = null; t.walls.sweep(); assert.deepEqual(t.grab.sweep(), ['f0']); assert.ok(!orc().conditions.includes('restrained'));
});
test('la niebla tapa la vista, el silencio calla, las espinas hieren por cada paso y la nube aniquiladora avanza', () => {
  const t = table(['wizard', 9], [['f0', 'orc', 60, 0]]); lay(t, 'fog-cloud', 30); assert.equal(t.walls.open(at(0), at(60), 'sight'), false); assert.equal(t.walls.open(at(0), at(60), 'move'), true); assert.equal(t.walls.open(at(0), at(0, 60), 'sight'), true);
  const s = table(['wizard', 9], [['f0', 'orc', 60, 0]]); lay(s, 'silence', 30); assert.equal(s.walls.mute(at(30)), true); assert.equal(s.walls.mute(at(0)), false);
  const k = table(['wizard', 9], [['f0', 'ogre', 60, 0]]); lay(k, 'spike-growth', 30); const hp = k.state.actors.f0.hp; k.walls.moved('f0', at(60), at(49)); assert.equal(k.state.actors.f0.hp, hp); k.walls.moved('f0', at(49), at(39)); const two = hp - k.state.actors.f0.hp; assert.ok(two >= 4 && two <= 16, two);
  const c = table(['wizard', 9], [['f0', 'ogre', 60, 0]]); lay(c, 'cloudkill', 30); c.walls.turn('player', 'start'); assert.equal(Math.round(c.state.walls[0].c.x / FT), 40); const w = c.walls.owned('player'); assert.equal(w.length, 1);
});
test('Llamar al relámpago y Arma espiritual golpean cada turno; el arma se va con su dueño', () => {
  const t = table(['druid', 9], [['f0', 'ogre', 30, 0], ['f1', 'cult-fanatic', 40, 0]]), r = lay(t, 'call-lightning', 0), hp = t.state.actors.f0.hp; assert.deepEqual(t.walls.bolt(r.wall.id, at(30)).rows.map(x => x.id), ['f0']); assert.ok(t.state.actors.f0.hp < hp);
  const a = lay(t, 'spiritual-weapon', 38, 0, {owner: 'f1'}); const mine = t.state.player.hp, x = t.walls.swing(a.wall.id, 'player', {bonus: 30, modifier: 3, ac: 10}); assert.equal(x, null, 'demasiado lejos'); t.me = at(20); const y = t.walls.swing(a.wall.id, 'player', {bonus: 30, modifier: 3, ac: 10}); assert.equal(y.hit, true); assert.ok(t.state.player.hp < mine);
  t.state.actors.f1.hp = 0; assert.deepEqual(t.walls.sweep().map(w => w.spell), ['spiritual-weapon']);
});
test('los módulos se cargan antes que el motor y la mesa', () => {
  const hook = fs.readFileSync(require.resolve('../juego/core/fh-multimode-save-hook.js'), 'utf8'); for (const f of ['walls', 'grab', 'scenery', 'forms']) assert.ok(hook.indexOf('fh-dnd-' + f + '.js') > 0 && hook.indexOf('fh-dnd-' + f + '.js') < hook.indexOf('fh-dnd-engine.js'), f);
});
