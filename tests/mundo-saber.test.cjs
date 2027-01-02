'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..', 'juego', 'mundo') + '/', D = require(R + 'fh-mundo-duelo.js'), S = require(R + 'fh-mundo-saber.js'), G = require(R + 'fh-mundo-grimorio.js'), C = require('../juego/rules/dnd/fh-dnd-content-2014.js');
const hero = (classId, level) => ({classId, level, str: 10, dex: 14, con: 12, int: 16, wis: 16, cha: 16});
const max_ = s => s, low = () => 1;

test('cada clase lanzadora tiene en la pelea los conjuros de rules/dnd hasta su nivel', () => {
  const wizard = D.spellsOf(hero('wizard', 5)); for (const id of ['misil', 'bola', 'fire-bolt', 'shatter', 'scorching-ray']) assert.ok(wizard.includes(id), id);
  assert.ok(!wizard.includes('fireball'), 'la bola del campo no se repite'); assert.ok(!wizard.includes('cone-of-cold'), 'nivel 5 no alcanza');
  assert.ok(D.spellsOf(hero('cleric', 1)).includes('guiding-bolt')); assert.ok(D.spellsOf(hero('warlock', 1)).includes('eldritch-blast')); assert.deepEqual(D.spellsOf(hero('fighter', 5)), []);
  for (const s of S.spells) { assert.ok(s.name && s.name !== s.id, s.id); assert.ok(S.effects.find(e => e.id === s.id).shape, s.id); const q = s.roll(20, 9); assert.ok(q.n * q.die + q.plus > 0, s.id); assert.ok(G.entry(s.id).use); }
});

test('los dados del manual: trucos por nivel de personaje, conjuros por espacio, rayos y curación', () => {
  const of = id => S.spells.find(s => s.id === id);
  assert.deepEqual(of('fire-bolt').roll(1, 0), {n: 1, die: 10, plus: 0}); assert.deepEqual(of('fire-bolt').roll(11, 0), {n: 3, die: 10, plus: 0});
  assert.equal(of('guiding-bolt').roll(1, 2).n, 5); assert.equal(of('eldritch-blast').rays(11, 0), 3); assert.equal(of('scorching-ray').rays(3, 2), 3); assert.equal(of('healing-word').bonus, true);
});

test('se lanzan: rayo con ataque, área con salvación y palabra curativa con la acción adicional', () => {
  const unit = (id, side, h) => { const s = D.hero(h); return {id, side, hp: 40, max: 40, ac: 10, dex: 10, con: 10, wis: 10, str: 10, int: 10, saves: [], prof: 2, spell: s.spell, level: s.level, attacks: s.attacks}; };
  const d = D.create({units: [unit('yo', 'jugador', hero('cleric', 3)), {...unit('a', 'enemigo', hero('fighter', 1)), attacks: []}], roll: s => s === 20 ? 15 : 2});
  d.begin(); const me = d.by('yo'), a = d.by('a'); me.action = me.bonus = 1;
  const hit = d.cast(me, 'guiding-bolt', [[a, {}]], 1); assert.equal(hit[0].damage, 8); assert.equal(a.hp, 32);
  me.action = 0; me.hp = 10; assert.ok(d.cast(me, 'healing-word', [[me, {}]], 1)[0].heal > 0); assert.equal(me.bonus, 0);
});

test('poderes de paladín, explorador, brujo y monje', () => {
  for (const [c, ids] of [['paladin', ['manos', 'castigo']], ['ranger', ['marca']], ['warlock', ['maleficio']], ['monk', ['rafaga', 'defensa']]]) assert.deepEqual(D.hero(hero(c, 3)).powers, ids);
  const life = D.vida(hero('paladin', 3)), d = D.create({units: [{id: 'yo', side: 'jugador', hp: 5, max: 28, level: 3, ac: 16, dex: 10, attacks: []}, {id: 'a', side: 'enemigo', hp: 40, ac: 5, dex: 10, attacks: []}], roll: s => s === 20 ? 10 : 3});
  d.begin(); const u = d.by('yo'); u.action = 1; assert.equal(d.power(u, 'manos', life).heal, 15); assert.equal(life.left('manos'), 0);
  u.action = 1; d.power(u, 'castigo', life); assert.equal(u.smite, 2); assert.deepEqual(life.slots, [2]);
  const r = d.attack(u, d.by('a'), {bonus: 5, count: 1, die: 8, mod: 2, type: 'cortante'}); assert.equal(r.smite, 6); assert.equal(u.smite, 0);
});

test('el mago recupera espacios al descansar un rato', () => { const life = D.vida(hero('wizard', 4)); life.slots.fill(0); life.rest(false, () => 3); assert.deepEqual(life.slots, [0, 1]); });

test('las 334 criaturas tienen hoja para pelear', () => {
  const ids = Object.keys(C.monsters); assert.equal(ids.length, 334);
  for (const id of ids) { const f = D.foe(id); if (!/^(skeleton|zombie|ghoul|mummy)$/.test(id)) assert.equal(f.hp, C.monsters[id].hp, id); /* esos cuatro usan la ficha del Motor: mundo-duelo.test */ assert.ok(f.attacks.length && f.attacks.every(k => k.die >= 1 && Number.isFinite(k.bonus) && Number.isFinite(k.mod)), id); }
  assert.match(D.foe('wolf').attacks[0].name, /^Mord(isco|ida)$/); assert.equal(D.foe('guard').hp, 11); assert.equal(D.foe('no-existe').hp, 4);
});

test('las páginas cargan el contenido antes del saber', () => {
  for (const page of ['index.html', 'mesa.html', 'juntos.html']) { const html = fs.readFileSync(R + page, 'utf8'), at = f => { const i = html.indexOf(f + '.js'); assert.ok(i > 0, page + ' ' + f); return i; }; const order = ['fh-dnd-content-2014', 'fh-dnd-extra-spell-data', 'fh-dnd-spell-rules', 'fh-dnd-content-strings', 'fh-mundo-duelo', 'fh-mundo-saber', 'fh-mundo-grimorio']; order.reduce((last, f) => { assert.ok(at(f) > last, page + ' ' + f); return at(f); }, 0); }
});

test('los espacios son los del manual, clase por clase y nivel por nivel', () => {
  for (const [id, levels] of Object.entries(C.levels)) for (const row of Object.values(levels)) {
    const want = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => row.casting?.['spell_slots_level_' + n] || 0), got = D.slotsOf(id, row.level);
    assert.deepEqual(want.map((_, i) => got[i] || 0), want, id + ' ' + row.level);
  }
  for (const [c, sub] of [['fighter', 'eldritch-knight'], ['rogue', 'arcane-trickster']]) {
    assert.deepEqual(D.slotsOf(c, 2, sub), []); assert.deepEqual(D.slotsOf(c, 3, sub), [2]); assert.deepEqual(D.slotsOf(c, 7, sub), [4, 2]); assert.deepEqual(D.slotsOf(c, 19, sub), [4, 3, 3, 1]);
  }
});

test('los arquetipos: dos lanzan con la lista del mago y otros regalan conjuros', () => {
  const knight = {...hero('fighter', 3), subclassId: 'eldritch-knight'};
  assert.deepEqual(D.spellsOf(hero('fighter', 3)), []); assert.ok(D.spellsOf(knight).includes('fire-bolt') && D.spellsOf(knight).includes('misil')); assert.equal(D.hero(knight).spell.key, 'int'); assert.ok(G.of(knight).some(s => s.id === 'mano'));
  assert.ok(!D.spellsOf(hero('cleric', 5)).includes('bola')); assert.ok(D.spellsOf({...hero('cleric', 5), subclassId: 'light-domain'}).includes('bola'));
  assert.ok(D.spellsOf({...hero('warlock', 1), progression: {subclassId: 'fiend'}}).includes('cono'));
});

test('cada conjuro tiene su efecto y su gesto, y todos se pueden dibujar', () => {
  for (const e of S.effects) { assert.ok(['rayo', 'dardos', 'bola', 'linea', 'cono', 'onda', 'cae', 'nube', 'mano', 'mente', 'curar'].includes(e.shape), e.id); assert.ok(['lanza', 'toque', 'dos', 'cielo', 'voz'].includes(e.gesture), e.id); }
  const of = id => S.effects.find(e => e.id === id); assert.equal(of('scorching-ray').count, 3); assert.equal(of('inflict-wounds').gesture, 'toque'); assert.equal(of('healing-word').gesture, 'voz'); assert.equal(of('cone-of-cold').gesture, 'dos'); assert.equal(of('flame-strike').gesture, 'cielo');
});
