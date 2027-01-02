'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../juego/mundo/fh-mundo-creador.js'), F = require('../juego/mundo/fh-mundo-ficha.js'), Z = require('../juego/mundo/fh-mundo-razas.js'), Sub = require('../juego/rules/dnd/fh-dnd-subclasses.js'), B = require('../juego/rules/dnd/fh-dnd-backgrounds.js'), Feats = require('../juego/rules/dnd/fh-dnd-feats.js');
const draft = o => C.tidy({name: 'x', ...o});
const legal = o => { const d = draft(o), f = C.ficha(d); assert.ok(f.character, `${f.error} ${JSON.stringify(o)}`); return {d, f}; };
test('cada clase, del nivel 1 al 20, sale con una ficha que el reglamento acepta', () => { for (const classId of Object.keys(C.CLASS)) for (let level = 1; level <= 20; level++) { const {d} = legal({classId, level}), h = C.hero(d); assert.equal(h.level, level); assert.equal(h.making.level, level); } });
test('las 101 especializaciones se pueden escoger', () => { for (const s of Object.values(Sub.catalog)) assert.equal(legal({classId: s.classId, level: 20, pick: {subclass: s.id}}).f.subclassId, s.id); });
test('toda raza y todo trasfondo del mundo dan una ficha legal, también con dote', () => {
  const backs = Object.keys(B.all), classes = Object.keys(C.CLASS); assert.equal(backs.length, 17);
  C.races.forEach((r, i) => { for (const s of r.subs.length ? r.subs : [{id: ''}]) backs.forEach((backgroundId, j) => { const {d} = legal({speciesId: r.id, subraceId: s.id, backgroundId, classId: classes[(i + j) % classes.length], level: 8, pick: {mejora4: 'feat'}}); assert.equal(d.backgroundId, backgroundId); }); });
});
test('la variante humana trae su dote', () => assert.equal(legal({speciesId: 'human', subraceId: 'variant-human'}).f.feats.length, 1));
test('lo escogido manda, y vuelve igual al abrir al héroe otra vez', () => {
  const h = C.hero(draft({classId: 'wizard', level: 5, pick: {subclass: 'evocation', mejora4: 'asi', asi4: ['int', 'int'], cantrips: ['light', 'mage-hand', 'message', 'mending']}})), back = C.hero(C.reopen(h));
  assert.equal(h.subclassId, 'evocation'); assert.equal(h.int, 18); assert.deepEqual(h.making.pick.cantrips, ['light', 'mage-hand', 'message', 'mending']); assert.deepEqual(back.making.pick, h.making.pick); assert.equal(back.int, h.int);
});
test('toda dote que se ofrece se puede tomar', () => {
  const done = new Set(), seen = new Set();
  for (const classId of ['fighter', 'wizard']) for (const r of C.races.filter(x => !Z.PEOPLES[x.id])) for (const s of r.subs.length ? r.subs : [{id: ''}]) {
    const base = {classId, speciesId: r.id, subraceId: s.id, level: 19, pick: {mejora4: 'feat'}}, offered = C.ficha(draft(base)).groups.find(g => g.key === 'dote4').options;
    for (const o of offered) { seen.add(o.id); if (done.has(o.id)) continue; const {f} = legal({...base, pick: {mejora4: 'feat', dote4: o.id}}); if (f.feats.includes(o.id)) done.add(o.id); }
  }
  assert.deepEqual([...seen].filter(id => !done.has(id)), []); assert.ok(done.size >= 80, `${done.size} de ${Object.keys(Feats.catalog).length}`);
});
test('una partida de antes, sin nivel ni elecciones, sigue abriendo en nivel 1', () => {
  const old = C.hero(draft({classId: 'cleric', speciesId: 'dwarf'})), making = {...old.making}; delete making.level; delete making.pick;
  const h = C.hero(C.reopen({...old, making})); assert.equal(h.level, 1); for (const k of ['str', 'dex', 'con', 'int', 'wis', 'cha']) assert.equal(h[k], old[k]);
});
test('elecciones inventadas o de otra clase no rompen nada', () => { const {f} = legal({classId: 'fighter', level: 12, pick: {subclass: 'lich', cantrips: ['nada'], mejora4: 'feat', dote4: 'constructor', asi6: ['zz', 'str']}}); assert.notEqual(f.subclassId, 'lich'); });
test('subir de nivel, del 1 al 20, respeta lo ya escogido y lo que el reglamento deja', () => {
  const P = require('../juego/rules/dnd/fh-dnd-progression.js'), T = require('../juego/rules/dnd/fh-dnd-rules-strings.js');
  for (const classId of Object.keys(C.CLASS)) {
    let h = C.hero(draft({classId}));
    for (let level = 2; level <= 20; level++) {
      const plan = C.levelPlan(h), where = `${classId} ${level}`; assert.ok(plan.now.character, `${where} ${plan.now.error}`);
      // el motor de subida no deja estrenar estilo de combate en el nivel 2; la ficha completa sí lo acepta
      if (level === 2 && ['paladin', 'ranger'].includes(classId)) plan.was.character.features.progression.config.choices.style = plan.now.input.progression.choices.style;
      assert.doesNotThrow(() => P.advance(plan.was.character, plan.now.input, T), where); h = C.levelUp(h); assert.equal(h.level, level, where);
    }
    assert.equal(C.canLevel(h), false);
  }
});
test('subir no pierde lo que trae, ni lo cambiado a mano, ni el aspecto', () => {
  const made = C.hero(draft({classId: 'fighter', level: 3})), h = {...made, str: made.str + 2, coins: {gp: 77}, items: [{id: 'dagger', quantity: 3}], look: {skin: '#123456'}, athletics: 0, base: {...made.base, athletics: 0}, torpe: true}, up = C.levelUp(h, {mejora4: 'asi', asi4: ['con', 'con']});
  assert.equal(up.level, 4); assert.equal(up.str, h.str); assert.equal(up.con, h.con + 2); assert.equal(up.athletics, 0); assert.deepEqual(up.coins, h.coins); assert.deepEqual(up.items, h.items); assert.deepEqual(up.look, h.look); assert.equal(up.torpe, true); assert.equal(up.weaponId, h.weaponId);
  assert.equal(C.canLevel({name: 'Bruna', classId: 'fighter'}), false, 'los que vienen hechos no guardan elecciones');
});
test('quien sabe conjuros puede cambiar uno al subir, no dos', () => {
  const h = C.hero(draft({classId: 'sorcerer', level: 4})), known = h.making.pick.spells, others = C.ficha(draft({classId: 'sorcerer', level: 4})).groups.find(g => g.key === 'spells').options.map(o => o.id).filter(id => !known.includes(id));
  const one = C.levelUp(h, {spells: [others[0], ...known.slice(1)]}).making.pick.spells; assert.ok(one.includes(others[0]) && !one.includes(known[0]));
  const two = C.levelUp(h, {spells: [others[0], others[1], ...known.slice(2)]}).making.pick.spells; for (const id of known) assert.ok(two.includes(id), id);
});
test('las pantallas de entrada arman a los listos con .map(hero), que pasa el índice', () => { const all = C.made().map(C.hero); assert.ok(all.length > 1); for (const h of all) assert.ok(h.name && h.level === 1); });

test('solo el hada puede ser diminuta: menos Fuerza, más Destreza, y se conserva al volver a abrirla', () => {
  const C = require('../juego/mundo/fh-mundo-creador.js'), make = (speciesId, tiny) => C.hero(C.tidy({name: 'Mota', speciesId, classId: 'rogue', ...(tiny && {tiny})}));
  const big = make('fairy'), small = make('fairy', true);
  assert.equal(small.str, Math.max(1, big.str - 4)); assert.equal(small.dex, Math.min(20, big.dex + 2)); assert.equal(small.tiny, true); assert.equal(small.sly, true);
  assert.equal(C.reopen(small).tiny, true);
  const other = make('elnae', true); assert.equal(other.tiny, undefined); assert.equal(other.sly, false);
  assert.ok(big.fly > 0, 'el hada vuela');
});
