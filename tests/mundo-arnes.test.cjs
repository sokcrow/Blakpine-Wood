'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), W = path.join(__dirname, '../juego/mundo'), A = require('../juego/mundo/fh-mundo-arnes.js'), E = require('../juego/mundo/fh-mundo-equipo.js'), K = require('../juego/mundo/fh-mundo-carga.js'), T = require('../juego/mundo/fh-mundo-rutina.js'), R = require('../juego/mundo/fh-mundo-razas.js');
test('las doce armaduras del manual se venden, pesan lo mismo que puestas y tienen foto', () => {
  assert.deepEqual([...A.IDS].sort(), Object.keys(E.ARMOR).filter(k => k !== 'none').sort());
  for (const id of A.IDS) { const g = A.good(id); assert.equal(A.of(g), id); assert.ok(T.GOODS[g].cost > 0 && T.GOODS[g].wear); assert.equal(K.thing(g).lb, K.ARMOR[id]); assert.ok(A.cell(id)); }
  assert.ok(fs.statSync(path.join(W, 'armaduras.webp')).size > 1e4); assert.equal(A.of('arnes-nada'), null); assert.equal(A.of('sueter'), null);
});
test('solo se pone la que se sabe usar; la de nacimiento siempre', () => {
  assert.ok(A.trained({classId: 'fighter', armorId: 'none'}, 'plate')); assert.ok(!A.trained({classId: 'wizard', speciesId: 'elf', armorId: 'none'}, 'leather')); assert.ok(A.trained({classId: 'wizard', speciesId: 'dwarf', subraceId: 'mountain', armorId: 'none'}, 'breastplate'));
  assert.ok(!A.trained({classId: 'rogue', armorId: 'leather'}, 'chain-mail')); assert.ok(A.trained({classId: 'wizard', armorId: 'none', nativa: 'chain-mail'}, 'plate'));
});
test('CA y minutos como en el manual', () => {
  const h = {dex: 16, shield: true}; assert.equal(A.ac(h, 'chain-mail'), 18); assert.equal(A.ac(h, 'breastplate'), 18); assert.equal(A.ac(h, 'leather', {up: false}), 14); assert.equal(A.ac(h, 'none', {armed: false}), 13);
  assert.equal(A.minutes('chain-mail', 'none'), 5); assert.equal(A.minutes('none', 'chain-mail'), 10); assert.equal(A.minutes('chain-mail', 'leather'), 6); assert.equal(A.minutes('none', 'none'), 0);
});
test('ir y venir deja a cada quien como empezó', () => {
  const b = {name: 'Bruna', classId: 'fighter', armorId: 'chain-mail', str: 16}, off = {...b, ...A.change(b, 'none')}, on = {...off, ...A.change(off, 'chain-mail')}; assert.equal(off.armorId, 'none'); assert.equal(off.plain, true); assert.equal(on.armorId, 'chain-mail'); assert.equal(on.nativa, 'chain-mail');
  const e = {name: 'Edda', classId: 'wizard', armorId: 'none', plain: false}, w = {...e, ...A.change(e, 'leather')}; assert.equal({...w, ...A.change(w, 'none')}.plain, false); // vuelve a su túnica
  assert.deepEqual(A.clean(JSON.parse(JSON.stringify(A.change(b, 'plate')))), A.change(b, 'plate')); assert.equal(A.clean({armorId: 'x'}), null); assert.equal(A.clean(null), null);
});
test('sin fuerza para la pesada se anda diez pies más lento, menos los enanos', () => {
  const h = {classId: 'fighter', speciesId: 'human', str: 10, dex: 10, con: 10, wis: 10, armorId: 'none'}, slow = {...h, ...A.change(h, 'plate')}; assert.equal(R.fit(slow).speed, R.fit(h).speed - 10); assert.equal(R.fit({...R.fit(slow), ...A.change(slow, 'none')}).speed, R.fit(h).speed); assert.equal(A.drags({str: 8, speciesId: 'dwarf'}, 'plate'), false);
});
test('con o sin armadura es la misma persona', async () => {
  const Z = await import('../juego/personajes/azar.js'), roll = h => Z.roll({seed: h.name, name: h.name, classId: h.classId, speciesId: 'human', armorId: h.armorId, weaponId: 'longsword'});
  for (const [h, id] of [[{name: 'Bruna', classId: 'fighter', armorId: 'chain-mail'}, 'none'], [{name: 'Edda', classId: 'wizard', armorId: 'none'}, 'leather'], [{name: 'Bruna', classId: 'fighter', armorId: 'chain-mail'}, 'plate']]) { const v = {...h, ...A.change(h, id)}, s = A.crossed(v) ? A.same(roll(v), roll(A.born(v))) : roll(v), was = roll(h); for (const k of ['body', 'face', 'hair', 'skin', 'tall']) assert.deepEqual(s[k], was[k], h.name + ' ' + k); assert.equal(s.armor.chest === 'ninguno', id === 'none'); }
});
