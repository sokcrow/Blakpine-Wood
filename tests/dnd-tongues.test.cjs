'use strict';
// Idiomas: qué entiende el personaje, runas en lo que no entiende, y conjuros en la charla.
const {test} = require('node:test'), assert = require('node:assert/strict'), D = '../juego/rules/dnd/';
const L = require(D + 'fh-dnd-tongues.js'), S = require(D + 'fh-dnd-story.js'), G = require(D + 'fh-dnd-story-script.js'), Stage = require(D + 'fh-dnd-story-stage.js'), data = require(D + 'fh-dnd-content-2014.js'), Npc = require(D + 'fh-dnd-npc.js'), B = require(D + 'fh-dnd-buffs.js');
const rng = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const CAST = ['Marta', 'Berta', 'Skarn', 'Isaura', 'Rulfo', 'Nerea', 'Bruno'].map((name, i) => ({id: 'n' + i, name})), far = G.IDEAS.find(i => i.title === 'Palabras de lejos');
const hero = (languages, buffs = {}) => ({name: 'Aldren', level: 1, languages, buffs}), one = (...languages) => ({npc: {name: 'X', languages}, creatureType: 'humanoid'});
const story = (seed = 1) => { const s = S.create(CAST, {guion: G.normalize({...far, witness: 'n2', leader: 'n1', villain: 'n5'}), random: rng(seed)}); for (const id in s.minds) s.minds[id].tongues = [id === 'n2' ? 'giant' : 'common']; return s; };
const node = tag => ({tag, attrs: {}, kids: [], className: '', setAttribute(k, v) { this.attrs[k] = v; }, append(...n) { this.kids.push(...n); }}), doc = {createElement: node, createElementNS: (_, t) => node(t), createTextNode: t => ({text: t})};
const dump = n => n.text ?? [n.className, ...Object.values(n.attrs), ...n.kids.map(dump)].join(' ');

test('cada criatura del bestiario habla idiomas que existen', () => {
  const list = Object.values(data.monsters); assert.ok(list.length > 300); let talk = 0;
  for (const m of list) { const l = L.ofSpecies(m.id, m.type); for (const id of l) assert.ok(L.ids.includes(id), m.id + ' ' + id); if (l.length) talk++; }
  assert.ok(talk > 100); assert.deepEqual(L.ofSpecies('goblin', 'humanoid'), ['common', 'goblin']); assert.deepEqual(L.ofSpecies('wolf', 'beast'), []); assert.deepEqual(L.ofSpecies('young-red-dragon', 'dragon'), ['common', 'draconic']);
});
test('entender y contestar dependen de los idiomas y de los conjuros', () => {
  const dwarf = one('dwarvish'); let l = L.link(hero(['common']), dwarf); assert.equal(l.hear, false); assert.equal(l.speak, false); assert.equal(l.language, 'dwarvish');
  l = L.link(hero(['common', 'dwarvish']), dwarf); assert.ok(l.hear && l.speak); l = L.link(hero(['common'], {'comprehend-languages': {}}), dwarf); assert.ok(l.hear); assert.equal(l.speak, false); l = L.link(hero(['common'], {tongues: {}}), dwarf); assert.ok(l.hear && l.speak);
  assert.equal(L.link(hero(['common']), {bestiaryId: 'wolf', creatureType: 'beast'}).mute, true); assert.ok(L.link({}, one()).hear, 'sin datos, todos hablan común');
  for (const id of ['comprehend-languages', 'tongues']) assert.ok(B.supports(id), id);
});
test('lo que no se entiende llega cambiado y nada delata el original', () => {
  const said = 'El tesoro está bajo la capilla de Marta.', h = L.hear(hero(['common']), one('elvish'), said); assert.equal(h.tongue, 'elvish');
  for (const w of ['tesoro', 'capilla', 'Marta', 'bajo']) assert.ok(!h.text.toLowerCase().includes(w.toLowerCase()), w);
  const seen = dump(L.draw(doc, h.text, h.tongue)); for (const w of ['tesoro', 'capilla', 'Marta', h.text.split(' ')[1]]) assert.ok(!seen.includes(w), w); assert.match(seen, /tb-runes/); assert.match(seen, /élfico/);
  assert.equal(L.hear(hero(['common', 'elvish']), one('elvish'), said).text, said); assert.equal(L.veil(said, 'elvish'), L.veil(said, 'elvish')); assert.notEqual(L.veil(said, 'elvish'), L.veil(said, 'dwarvish'));
});
test('cada escritura se dibuja distinta', () => { const by = {}; for (const id of L.ids) (by[L.script(id)] ||= []).push(id); assert.ok(Object.keys(by).length >= 7); const looks = new Set(Object.values(by).map(l => [...'abcdef'].map(c => L.glyph(c, l[0])).join())); assert.equal(looks.size, Object.keys(by).length); });
test('la persona del mapa guarda sus idiomas y descarta los que no existen', () => { assert.deepEqual(Npc.normalize({name: 'Thora', bestiaryId: 'commoner', languages: ['dwarvish', 'dwarvish', 'NO vale']}).languages, ['dwarvish']); assert.deepEqual(L.speaks(one('dwarvish', 'klingon')), ['dwarvish']); assert.deepEqual(L.speaks({...one('klingon'), bestiaryId: 'orc'}), ['common', 'orc']); });

test('sin idioma común nadie le cree hasta que alguien traduce', () => {
  const s = story(); s.deaf = ['n2']; s.mute = ['n2']; assert.deepEqual(S.options(s, 'n2').map(o => o.verb), ['gesture', 'read']); assert.ok(!S.options(s, 'n0').some(o => o.verb === 'translate'));
  const out = S.choose(s, 'n2', 'gesture', {success: true, random: rng(2)}); assert.ok(out.notes.length || out.lines.length); assert.equal(s.ending, null);
  s.deaf = []; s.known = true; assert.ok(S.options(s, 'n0').some(o => o.verb === 'translate')); const was = s.minds.n0.belief; S.choose(s, 'n0', 'translate', {random: rng(3)}); assert.ok(s.minds.n0.belief > was); assert.ok(!S.options(s, 'n0').some(o => o.verb === 'translate'), 'una vez basta');
});
test('Hechizar persona ayuda una hora y luego pasa factura', () => {
  const s = story(), before = S.difficulty(s, 'n0', 'support'); S.magic(s, 'n0', 'charm-person', {success: true, random: rng(1)}); assert.ok(S.difficulty(s, 'n0', 'support') < before); const trust = s.minds.n0.trust.player || 0;
  s.minute += 59; assert.deepEqual(S.wearOff(s), []); s.minute += 2; assert.deepEqual(S.wearOff(s), ['Marta']); assert.ok(s.minds.n0.trust.player < trust); assert.equal(S.difficulty(story(), 'n0', 'support'), before);
});
test('Sugestión hace que lo siguiente salga bien, una sola vez; si falla, se ofende', () => {
  const s = story(); s.known = true; S.magic(s, 'n0', 'suggestion', {success: true}); const was = s.minds.n0.belief; S.choose(s, 'n0', 'support', {success: false, random: rng(1)}); assert.ok(s.minds.n0.belief > was); assert.ok(!s.minds.n0.compelled);
  const t = story(); S.magic(t, 'n0', 'suggestion', {success: false}); assert.ok(t.minds.n0.trust.player < 0);
});
test('Zona de la verdad convence al pueblo y no se puede repetir para ganar PX', () => {
  const s = story(), xp = o => o.effects.filter(e => e.type === 'xp').length, was = s.minds.n3.belief, a = S.magic(s, 'n2', 'zone-of-truth', {success: true}); assert.equal(xp(a), 1); assert.ok(s.minds.n3.belief > was); assert.equal(xp(S.magic(s, 'n2', 'zone-of-truth', {success: true})), 0);
});
test('las historias en otro idioma también llegan a un final', () => {
  const W = {minute: 500, hero: 'Aldren', npcs: CAST.map((c, i) => ({id: c.id, x: i * 3, z: i % 3 * 3, floor: 0})), player: {x: 5, z: 5, floor: 0, near: true}}; let ended = 0;
  for (let k = 1; k <= 30; k++) { const s = story(k), r = rng(k); for (let i = 0; i < 90 && !s.ending; i++) { if (!S.think(s, W, {random: r})) break; const o = S.act(s, W, {random: r}); for (const l of o.lines) assert.doesNotMatch(l.text, /[{}]|undefined/); if (o.effects.some(e => ['attack', 'ambush', 'raid'].includes(e.type))) { ended++; break; } } if (s.ending) ended++; }
  assert.ok(ended >= 24, ended + ' de 30');
});
test('no poder hablar con el pueblo le cuesta la disputa a quien viene de fuera', () => {
  const W = {minute: 500, hero: 'Aldren', npcs: CAST.map((c, i) => ({id: c.id, x: i * 3, z: i % 3 * 3, floor: 0})), player: {x: 5, z: 5, floor: 0, near: true}}, g = G.normalize({...G.IDEAS.find(i => i.title === 'El martillo ajeno'), witness: 'n2', leader: 'n1', villain: 'n5'});
  const wins = foreign => { let n = 0; for (let k = 1; k <= 30; k++) { const s = S.create(CAST, {guion: g, random: rng(k)}), r = rng(k); if (foreign) for (const id in s.minds) s.minds[id].tongues = [id === 'n2' ? 'dwarvish' : 'common']; for (let i = 0; i < 90 && !s.ending; i++) { if (!S.think(s, W, {random: r})) break; S.act(s, W, {random: r}); } if (s.ending === 'sideA') n++; } return n; };
  assert.ok(wins(true) < wins(false));
});
test('por señas se sacan solo unas palabras sueltas', () => { const g = L.gist('Bajé de la montaña con un aviso y aquí nadie me entiende. El paso se cerró: algo grande camina allá arriba.'); assert.ok(g.length > 1 && g.length <= 4); assert.ok(g.includes('montaña')); assert.deepEqual(L.gist(''), []); });
