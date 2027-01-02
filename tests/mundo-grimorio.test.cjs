'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('node:path');
const R = path.join(__dirname, '..', 'juego', 'mundo') + '/', G = require(R + 'fh-mundo-grimorio.js');
const ids = h => G.of(h).map(s => s.id);

test('cada quien tiene solo los conjuros de su clase y de su nivel', () => {
  assert.deepEqual(ids({classId: 'fighter', prof: 3}), []);
  assert.deepEqual(ids({classId: 'rogue', prof: 3}), []);
  const nuevo = ids({classId: 'wizard', prof: 2}), alto = ids({classId: 'wizard', prof: 3});
  assert.ok(nuevo.includes('luz') && nuevo.includes('misil') && !nuevo.includes('abrir') && !nuevo.includes('bola') && !nuevo.includes('curar'));
  assert.ok(alto.includes('abrir') && alto.includes('bola'));
  const clerigo = ids({classId: 'cleric', prof: 2});
  assert.ok(clerigo.includes('curar') && clerigo.includes('palabra') && clerigo.includes('taumaturgia') && !clerigo.includes('misil'));
});
test('un linaje trae su truco aunque la clase no conjure', () => { assert.deepEqual(ids({classId: 'fighter', speciesId: 'aasimar'}), ['luz']); assert.deepEqual(ids({classId: 'rogue', speciesId: 'moonfae'}), ['taumaturgia']); });
test('todos dicen para qué sirven y piden blanco; lo que lastima es agresión', () => {
  for (const s of G.of({classId: 'wizard', prof: 4}).concat(G.of({classId: 'cleric', prof: 4}))) {
    assert.ok(s.use, s.id); assert.ok(['persona', 'puerta', 'lugar', 'dano'].includes(s.blanco), s.id); assert.ok(s.reach > 0, s.id); assert.equal(!!s.harm, s.blanco === 'dano', s.id);
  }
});
test('los de área alcanzan a quien esté en su forma, sea quien sea', () => {
  const people = [{who: 'frente', pos: [0, 0, 3]}, {who: 'lado', pos: [3, 0, 0]}, {who: 'atras', pos: [0, 0, -3]}, {who: 'junto', pos: [.8, 0, 8]}, {who: 'lejos', pos: [0, 0, 20]}, {who: 'arriba', pos: [0, 6, 3]}];
  assert.deepEqual(G.reached('cono', [0, 0, 0], [0, 1, 4], people), ['frente']);
  assert.deepEqual(G.reached('bola', [0, 0, 0], [0, 0, 8], people).sort(), ['frente', 'junto']);
  assert.deepEqual(G.reached('relampago', [0, 0, 0], [0, 1, 4], people).sort(), ['frente', 'junto', 'lejos']);
  assert.deepEqual(G.reached('trueno', [0, 0, 0], [0, 1, 1], people).sort(), ['frente', 'lado']);
  assert.deepEqual(G.reached('curar', [0, 0, 0], [0, 1, 1], people), []);
});
test('curar suma el modificador y nunca baja de 1', () => { const s = G.entry('curar'); assert.equal(G.heal(s, 3, () => 5), 8); assert.equal(G.heal(s, -2, () => 1), 1); });
test('las tres páginas del mundo cargan los conjuros antes del juego', () => {
  for (const page of ['index.html', 'mesa.html', 'juntos.html']) { const h = fs.readFileSync(R + page, 'utf8'), at = n => h.indexOf(n); assert.ok(at('fh-mundo-duelo.js') < at('fh-mundo-grimorio.js') && at('fh-mundo-grimorio.js') < at('fh-mundo-juego.js') && at('fh-mundo-lanzar.js') > 0, page); }
});
test('sin magia en la ficha no hay conjuros; con elecciones, solo los escogidos', () => {
  const D = require('../juego/mundo/fh-mundo-duelo.js'), G = require('../juego/mundo/fh-mundo-grimorio.js');
  for (const classId of ['fighter', 'barbarian', 'rogue', 'monk']) assert.equal(G.of({classId, speciesId: 'human', level: 5}).length, 0, classId);
  const mine = G.of({classId: 'wizard', speciesId: 'human', level: 5, making: {pick: {cantrips: ['ray-of-frost', 'light'], spellbook: ['fireball', 'magic-missile'], prepared: ['magic-missile']}}}).map(s => s.id);
  assert.deepEqual(mine.sort(), ['escarcha', 'luz', 'misil']);
  assert.deepEqual([...D.chosen({spellIds: ['fireball']})], ['bola']);
});
