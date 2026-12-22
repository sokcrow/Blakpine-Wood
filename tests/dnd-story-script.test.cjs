'use strict';
const {test} = require('node:test'), assert = require('node:assert/strict'), D = '../juego/rules/dnd/';
const S = require(D + 'fh-dnd-story.js'), G = require(D + 'fh-dnd-story-script.js'), T = require(D + 'fh-dnd-story-text.js'), Stage = require(D + 'fh-dnd-story-stage.js');
const rng = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const CAST = ['Marta', 'Berta', 'Hilario', 'Isaura', 'Rulfo', 'Nerea', 'Bruno'].map((name, i) => ({id: 'n' + i, name}));
const W = {minute: 500, hero: 'Aldren', npcs: CAST.map((c, i) => ({id: c.id, x: i * 3, z: i % 3 * 3, floor: 0})), player: {x: 5, z: 5, floor: 0, near: true}};
const idea = t => G.IDEAS.find(i => i.title === t), make = (g, seed = 1) => { const s = S.create(CAST, {guion: {...g, witness: 'n2', leader: 'n1', villain: 'n5'}, random: rng(seed)}); S.setSpots(s, [0, 1, 2, 3].map(x => ({x, z: 0}))); return s; };
const UNDEAD = /muert[oa]s?\b|tumba|ceniza|cad[aá]ver|nigromante/i, BROKEN = /[{}]|undefined|null|(?<!\p{L})(a|de) el(?!\p{L})|\s[,.]|\.\./u;
function drive(s, r) { const text = []; for (let i = 0; i < 80 && !s.ending; i++) { const p = S.think(s, W, {random: r}); if (!p) break; const o = S.act(s, W, {random: r}); text.push(...o.lines.map(l => l.text), ...o.notes); if (o.effects.some(e => ['attack', 'ambush'].includes(e.type))) return {text, end: 'pelea'}; if (o.effects.some(e => e.type === 'raid')) { text.push(...S.repelled(s).notes); break; } if (s.judge) return {text, end: 'juicio'}; } return {text: text.concat(s.journal.map(j => j.text)), end: s.ending}; }

test('las frases del DM se limpian y suenan en boca de cada quien', () => {
  const g = G.normalize({kind: 'secret', truth: 'Vende el grano.', seen: 'Vio luces en el pozo', place: 'En el pozo', motive: 'Para hacerse rico con su primo'});
  assert.equal(g.truth, 'vende el grano'); assert.equal(g.seen, 'luces en el pozo'); assert.equal(g.place, 'el pozo'); assert.equal(g.title, 'Lo del pozo');
  assert.equal(G.mine(g.motive), 'hacerme rico con mi primo'); assert.equal(G.slots(g).Q, 'luces en el pozo'); assert.equal(G.normalize({kind: 'secret', place: 'En Valdeniebla'}).place, 'Valdeniebla');
  assert.equal(T.tidy('Sería el viento de el pozo a el alba'), 'Sería el viento del pozo al alba');
});
test('avisa de lo que falta y no deja repetir persona', () => { assert.ok(G.problems({kind: 'secret'}).some(p => p.key === 'seen')); assert.ok(G.problems({...G.IDEAS[0], witness: 'a', villain: 'a'}).length); for (const i of G.IDEAS) assert.deepEqual(G.problems(i), [], i.title); });
test('cada idea se cuenta con sus propias palabras y sin restos de «El testigo»', () => { for (const i of G.IDEAS) for (let k = 1; k <= 6; k++) for (const t of drive(make(i, k), rng(k)).text) { assert.doesNotMatch(t, UNDEAD, i.title + ': ' + t); assert.doesNotMatch(t, BROKEN, i.title + ': ' + t); } });
test('las historias escritas por el DM avanzan solas hasta un desenlace', () => { for (const i of G.IDEAS) { let done = 0; const ends = new Set(); for (let k = 1; k <= 30; k++) { const r = drive(make(i, k), rng(k)); if (r.end) { done++; ends.add(r.end); } } assert.ok(done >= 27, i.title + ' ' + done); if (i.violent !== 'yes' && !(i.nature === 'evil' && i.reaction === 'fight')) assert.ok(ends.size >= 2, i.title + ' siempre acaba igual'); } });
test('en una disputa el jugador puede lograr un acuerdo entre las dos partes', () => { const s = make(idea('El pozo viejo')); s.known = true; assert.ok(S.options(s, s.witness).some(o => o.verb === 'mediate')); S.choose(s, s.witness, 'mediate', {success: true, random: rng(1)}); assert.equal(s.ending, null); S.choose(s, s.villain, 'mediate', {success: true, random: rng(1)}); assert.equal(s.ending, 'accord'); });
test('quien pierde una disputa violenta pelea, sea la parte que sea', () => { const losers = new Set(); for (let k = 1; k <= 30; k++) { const s = make(idea('La tierra del medio'), k); drive(s, rng(k)); losers.add(s.rebel === s.witness ? 'w' : 'v'); } assert.deepEqual([...losers].sort(), ['v', 'w']); });
test('ante una amenaza, convencer al pueblo cambia cómo llega', () => { const s = make(idea('Aullidos en la linde')); s.known = true; for (const id of ['n0', 'n1', 'n3', 'n4', 'n6']) s.minds[id].belief = 60; S.choose(s, s.leader, 'assembly', {random: rng(1)}); const p = S.think(s, W, {random: rng(1)}); assert.equal(p.action, 'ready'); const o = S.act(s, W, {random: rng(1)}); assert.deepEqual(o.effects.find(e => e.type === 'raid'), {type: 'raid', ready: true}); S.repelled(s); assert.equal(s.ending, 'held'); });
test('las pistas del DM salen tal cual en el mapa', () => { const s = make({...G.IDEAS[0], clues: ['Hay harina en las botas de {v}', '']}); const c = S.investigate(s, 'pista-1', {success: true}); assert.match(c.notes[0], /Hay harina en las botas/); assert.ok(s.spots.length >= 3); });
test('lo que añade el DM corre de boca en boca y mueve al pueblo', () => { const s = make(G.IDEAS[0]); const before = S.tracks(s).truth; assert.ok(S.twist(s, 'se quemó el granero', 1, rng(2))); assert.equal(s.facts[0].text, 'Se quemó el granero.'); assert.ok(S.tracks(s).truth >= before); const n = s.facts[0].known.length; const r = rng(4); for (let i = 0; i < 20 && !s.ending; i++) { if (!S.think(s, W, {random: r})) break; S.act(s, W, {random: r}); } assert.ok(s.facts[0].known.length > n); });
test('si quien avisaba falta por otra causa, alguien que le creía toma el relevo', () => { const s = make(G.IDEAS[0]); s.minds.n4.belief = 70; S.fallen(s, s.witness); assert.equal(s.ending, null); assert.equal(s.witness, 'n4'); });
test('hay rivales para cualquier nivel', () => { for (const g of Object.keys(G.GROUPS)) for (let l = 1; l <= 20; l++) { const m = G.muster(g, l); assert.equal(typeof m[1], 'string'); assert.ok(G.raiders(g, l).length >= 2); } });

/* ---------- varias a la vez ---------- */
function board(extra = {}) {
  let now = 1000; const actors = Object.fromEntries(CAST.map((c, i) => [c.id, {hp: 4, maxHp: 4, creatureType: 'humanoid', bestiaryId: 'commoner', npc: {name: c.name}, life: {role: 'villager'}, mapParticipant: {relation: 'neutral', position: {x: i * 2, z: i % 3 * 2, floor: 0}}}]));
  const state = {revision: 0, populated: true, player: {name: 'Aldren', level: 1}, actors}, heard = [], r = rng(5), store = {};
  const st = Stage.create({state, actorIds: () => Object.keys(state.actors), actor: id => state.actors[id], player: () => ({x: 5, z: 3, floor: 0}), minute: () => 600, random: r, canSee: () => true, canStand: () => true, commit: n => Object.assign(state, n), place: (n, {id, species, relation, position}) => { n.actors[id] = {hp: 10, maxHp: 10, bestiaryId: species, creatureType: 'humanoid', mapParticipant: {relation, position}}; return n; }, save() {}, label: id => state.actors[id]?.npc?.name || id, turns: () => false, storage: {getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }}, asleep: () => false, now: () => now, ...extra});
  st.listen(e => heard.push(e)); return {st, state, heard, run(sec, each) { for (let i = 0; i < sec * 5; i++) { now += 200; st.tick(now); for (const [id, a] of Object.entries(state.actors)) { const d = st.direct(id); if (d && !d.stay) { const p = a.mapParticipant.position, k = Math.hypot(d.x - p.x, d.z - p.z) || 1, s = Math.min(1, .3 / k); p.x += (d.x - p.x) * s; p.z += (d.z - p.z) * s; } } each?.(); } }};
}
test('el Director lleva varias historias y nadie está en dos sitios a la vez', () => {
  const b = board(); for (const k of [0, 4, 7]) assert.equal(b.st.begin({guion: G.IDEAS[k]}), null); assert.equal(b.st.stories().length, 3); assert.equal(new Set(b.st.stories().flatMap(s => [s.witness, s.villain])).size, 6, 'protagonistas distintos');
  let clash = 0, boil = 0; b.run(240, () => { const busy = b.st.stories().flatMap(s => s.plan ? [s.plan.who, s.plan.targetId].filter(x => x && x !== 'player') : []); if (new Set(busy).size !== busy.length) clash++; if (b.st.stories().filter(s => s.showdown && !s.ending).length > 1) boil++; });
  assert.equal(clash, 0); assert.equal(boil, 0); for (const s of b.st.stories()) assert.ok(s.beat >= 4, s.title + ' b' + s.beat); assert.ok(b.heard.filter(e => e.type === 'line').length > 20);
});
test('cada tema se habla por separado y no se adelanta lo que el jugador no sabe', () => {
  const b = board(); b.st.begin({guion: G.IDEAS[0]}); b.st.begin({guion: G.IDEAS[4]}); const [a, c] = b.st.stories(), folk = Object.keys(a.minds).find(id => ![a.witness, a.villain, c.witness, c.villain].includes(id)); let t = b.st.topics(folk); assert.equal(t.length, 1); assert.equal(t[0].label, '¿Algo nuevo?');
  b.st.choose(a.witness, 'rumors', {}, a.sid); b.st.choose(c.witness, 'rumors', {}, c.sid); t = b.st.topics(folk); assert.deepEqual(t.map(x => x.label).sort(), ['Lo del agua del pozo viejo', 'Lo del molino']); assert.ok(b.st.options(folk, c.sid).some(o => /Hablar a favor/.test(o.title))); assert.equal(b.st.view, undefined);
});
test('una historia puede esperar a que termine otra, pausarse y borrarse', () => {
  const b = board(); b.st.begin({guion: G.IDEAS[0]}); b.st.begin({guion: {...G.IDEAS[4], starts: 'after'}}); const [a, c] = b.st.stories(); assert.equal(c.waiting, 'after'); b.run(5); assert.equal(b.st.stories()[1].beat, 0); b.st.stories()[0].ending = 'fled'; b.run(1); assert.equal(b.st.stories()[1].waiting, undefined); b.st.pause(c.sid, true); assert.equal(b.st.dmViews()[1].state, 'paused'); b.st.drop(a.sid); assert.equal(b.st.stories().length, 1); b.st.drop(); b.run(8); assert.equal(b.st.stories().length, 0, 'no vuelve a empezar sola');
});
test('las partidas guardadas con una sola historia siguen funcionando', () => { const old = S.create(CAST, {random: rng(3)}); S.setSpots(old, [0, 1, 2, 3].map(x => ({x, z: 0, floor: 0}))); old.hub = {x: 0, z: 0, floor: 0}; const b = board(); b.state.story = old; b.run(30); assert.equal(b.state.story, undefined); assert.equal(b.st.stories().length, 1); assert.ok(b.st.stories()[0].beat > 0); });
test('quienes se juntan en la plaza forman un corro: parten encimados y acaban separados, quietos y mirando al centro', () => {
  const b = board(), hub = {x: 0, z: 0, floor: 0}; b.st.begin({guion: G.IDEAS[0]}); const s = b.st.stories()[0]; s.hub = hub; s.plan = null; b.st.stories()[0].paused = false;
  const ids = Object.keys(b.state.actors); ids.forEach((id, i) => Object.assign(b.state.actors[id].mapParticipant.position, {x: .1 * i, z: 0}));
  for (let i = 0; i < 400; i++) for (const id of ids) { s.plan = null; const d = b.st.direct(id), p = b.state.actors[id].mapParticipant.position; assert.ok(d.soft, 'no interrumpe la rutina'); if (d.stay) continue; const k = Math.hypot(d.x - p.x, d.z - p.z) || 1, m = Math.min(1, .3 / k); p.x += (d.x - p.x) * m; p.z += (d.z - p.z) * m; }
  const at = ids.map(id => b.state.actors[id].mapParticipant.position); at.forEach((p, i) => at.slice(i + 1).forEach(q => assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= 1.1, 'sin encimarse')));
  for (const id of ids) { const d = b.st.direct(id); assert.equal(d.stay, true); assert.deepEqual(d.look, {x: 0, z: 0}); }
});
test('la gente se junta en el punto de reunión más cercano, no a media calle', () => {
  const b = board({places: () => [{id: 'banco', kind: 'social', x: 14, z: 9, floor: 0}, {id: 'lejos', kind: 'social', x: 90, z: 9, floor: 0}, {id: 'pozo', kind: 'water', x: 5, z: 2, floor: 0}]}); b.st.begin({guion: G.IDEAS[0]});
  assert.deepEqual(b.st.stories()[0].hub, {floor: 0, x: 14, z: 9});
});
