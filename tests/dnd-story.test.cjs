'use strict';
const {test} = require('node:test'), assert = require('node:assert/strict'), D = '../juego/rules/dnd/';
const S = require(D + 'fh-dnd-story.js'), T = require(D + 'fh-dnd-story-text.js'), A = require('../juego/assets/fh-adventure-maps.js'), Hub = require('../juego/assets/fh-play-hub.js');
const rng = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const CAST = ['Marta', 'Berta', 'Hilario', 'Isaura', 'Rulfo', 'Nerea', 'Bruno'].map((name, i) => ({id: 'n' + i, name, role: {Berta: 'leader', Hilario: 'witness', Marta: 'gossip'}[name]}));
const world = (extra = {}) => ({minute: 500, hero: 'Aldren', npcs: CAST.map((c, i) => ({id: c.id, x: i * 3, z: i % 3 * 3, floor: 0})), player: {x: 90, z: 90, floor: 0}, ...extra});
const make = (seed = 1, truth = 'evil') => { const s = S.create(CAST, {random: rng(seed), truth, place: 'el claro'}); S.setSpots(s, [0, 1, 2, 3].map(i => ({x: i, z: 0}))); return s; };
const id = name => CAST.find(c => c.name === name).id;
function drive(s, r, limit = 60) { const seen = []; for (let i = 0; i < limit && !s.ending; i++) { const p = S.think(s, world(), {random: r}); if (!p) break; seen.push({...p}); const out = S.act(s, world(), {random: r}); s.last = out; if (out.effects.some(e => ['attack', 'ambush'].includes(e.type)) || s.judge) break; } return seen; }

test('el reparto respeta los papeles del mapa y esconde al culpable entre los demás', () => { const s = make(4); assert.equal(s.witness, id('Hilario')); assert.equal(s.leader, id('Berta')); assert.ok(!['n0', 'n1', 'n2'].includes(s.villain)); assert.equal(S.create(CAST.slice(0, 3)), null); });
test('la misma semilla cuenta la misma historia', () => { const a = make(9), b = make(9); drive(a, rng(3)); drive(b, rng(3)); assert.deepEqual(a, b); });
test('cada quien actúa según lo que quiere: el testigo cuenta, el culpable siembra dudas, los demás comentan', () => {
  const by = {}; for (let k = 1; k <= 30; k++) { const s = make(k); for (const p of drive(s, rng(k))) (by[p.who === s.witness ? 'w' : p.who === s.villain ? 'v' : 'o'] ??= new Set()).add(p.action); }
  assert.ok(by.w.has('tell') && by.w.has('seek')); assert.ok(by.v.has('deny') && by.v.has('discredit') && by.v.has('threaten')); assert.ok(by.o.has('gossip')); assert.ok(!by.w.has('deny') && !by.o.has('threaten'));
});
test('sin jugadores la trama también avanza y termina', () => { let ended = 0; for (let k = 1; k <= 60; k++) { const s = make(k, S.TRUTHS[k % 3]); drive(s, rng(k)); if (s.ending || s.judge || s.last.effects.some(e => ['attack', 'ambush'].includes(e.type))) ended++; } assert.ok(ended >= 57, ended + ' de 60'); });
test('quien tira mejor mueve lo que cree la gente', () => {
  const s = make(2), k = id('Rulfo') === s.villain ? id('Nerea') : id('Rulfo'), m = s.minds[k]; m.belief = 0; s.plan = {who: s.witness, action: 'tell', targetId: k}; const good = [.99, 0, .5, .5, .5]; S.act(s, world(), {random: () => good.shift() ?? .5}); const up = m.belief;
  s.plan = {who: s.villain, action: 'deny', targetId: k}; S.act(s, world(), {random: () => .5}); assert.notEqual(m.belief, up);
});
test('el Director sopla más a quien va perdiendo', () => { const s = make(3); for (const k of Object.keys(s.minds)) if (![s.witness, s.villain].includes(k)) s.minds[k].belief = -60; S.think(s, world(), {random: rng(1)}); const w = s.hints.filter(h => h.side === 'testigo').length, v = s.hints.filter(h => h.side === 'culpable').length; assert.ok(w >= 1 && w >= v, w + ' contra ' + v); });
test('el jugador puede redimir, pactar o forzar, y cada verdad cambia el final', () => {
  const end = (truth, verb) => { const s = make(5, truth); s.unmasked = true; const out = S.choose(s, s.villain, verb, {random: rng(1), success: true}); return s.ending || (s.judge ? 'juicio' : out.effects.find(e => e.type === 'attack')?.type); };
  assert.equal(end('evil', 'redeem'), 'redeemed'); assert.equal(end('guardian', 'redeem'), 'guardian'); assert.equal(end('evil', 'pact'), 'pact'); assert.equal(end('evil', 'force'), 'attack'); assert.equal(end('guardian', 'force'), 'guardian'); assert.equal(end('grief', 'force'), 'juicio');
});
test('las pistas señalan a quien es y abren opciones nuevas', () => {
  const s = make(6); assert.ok(!S.options(s, s.villain).some(o => o.verb === 'redeem')); assert.ok(!S.options(s, s.leader).some(o => o.verb === 'assembly'));
  for (const p of s.spots) S.investigate(s, p.id, {success: true}); assert.equal(s.clues.length, 4); assert.ok(s.clues.some(c => c.text.includes(s.minds[s.villain].name))); assert.ok(S.options(s, s.villain).some(o => o.verb === 'redeem')); assert.ok(S.options(s, s.leader).some(o => o.verb === 'assembly'));
  assert.ok(S.difficulty(s, s.leader, 'support') < S.difficulty(make(6), s.leader, 'support'), 'con pruebas cuesta menos');
});
test('lo que hace el jugador se vuelve chisme y cambia el trato', () => { const s = make(7), k = id('Bruno'); S.deed(s, {kind: 'attack', on: 'Marta', witnesses: [k], weight: -2.5}); assert.match(S.greeting(s, k, () => 0), /Marta/); assert.ok(S.difficulty(s, k, 'support') > S.difficulty(make(7), k, 'support')); });
test('las frases salen completas y sin contracciones rotas', () => {
  for (const k of Object.keys(T.LINES)) { if (k === 'after') continue; for (let i = 0; i < 12; i++) { const t = T.say(k, {a: 'Ada', b: 'Bruno', w: 'Hilario', v: 'Isaura', s: 'Isaura', p: 'el claro', t: 'anoche', f: 'Marta', h: 'Aldren', o: 'Rulfo', distort: i % 3}, rng(i * 7 + 1)); assert.ok(t.length > 2); assert.doesNotMatch(t, /[{}]|undefined|\ba el\b|\bde el\b/, k + ': ' + t); } }
  assert.doesNotMatch(JSON.stringify(T.LINES), /—/);
});
test('la aventura «El testigo» trae gente, pistas y sitio en la pantalla de jugar', () => {
  const m = Hub.buildMap({kind: 'witness', seed: 'a', level: 2}, {FHAdventureMaps: A}); assert.equal(m.dndPopulation.length, 7); assert.equal(m.dndStory.spots.length, 4); assert.deepEqual(m, A.witness({seed: 'a', level: 2})); assert.ok(Hub.MAPS.some(x => x.id === 'witness')); const ids = m.floors[0].items.map(i => i.id); assert.equal(new Set(ids).size, ids.length);
});
test('si el testigo cae pero el culpable también, el final lo cuenta sin contradecirse', () => {
  const a = make(3, 'evil'); a.lost = true; const won = S.fallen(a, a.villain); assert.equal(a.ending, 'vindicated'); assert.match(won.notes[0], /no vivió/);
  const b = make(4, 'evil'); b.showdown = 'ambush'; const gone = S.fallen(b, b.witness); assert.equal(b.ending, 'silenced'); assert.match(gone.notes[0], /pero tarde/); assert.doesNotMatch(gone.notes[0], /sigue sonriendo| de el | a el /);
});
