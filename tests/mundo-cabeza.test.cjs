'use strict';
// Lo que sale sobre las cabezas: vida, dado, ojos y globos.
const test = require('node:test'), assert = require('node:assert/strict'), C = require('../juego/mundo/fh-mundo-cabeza.js');

test('la vida: al pegar cae el rojo de una vez y lo perdido se va después; al curar se pinta primero lo ganado', () => {
  assert.deepEqual(C.frame(100, 60, 0), {red: 60, lost: 100, won: 60}); assert.equal(C.frame(100, 60, C.LEAD).lost, 100); assert.equal(C.frame(100, 60, C.LEAD + C.FOLLOW / 2).lost, 80); assert.equal(C.frame(100, 60, 5000).lost, 60);
  const h = C.frame(20, 70, C.LEAD); assert.equal(h.red, 20); assert.equal(h.won, 70); assert.deepEqual(C.frame(20, 70, 9999), {red: 70, lost: 70, won: 70}); assert.ok(C.STAY > C.LEAD + C.FOLLOW);
});
test('lo largo se dice en varias hojas, sin perder ni una palabra', () => {
  const t = 'Este refugio lo levantaron los clanes: quien llega en invierno, come. Hace setenta y siete años la guarnición cerró la puerta porque solo quedaba comida para cuarenta días. Y ese invierno se quedaron afuera trescientos cuarenta.', p = C.pages(t);
  assert.ok(p.length > 1 && p.every(x => x.length <= 170)); assert.equal(p.join(' '), t); assert.deepEqual(C.pages('Buenas.'), ['Buenas.']); assert.equal(C.pages('x'.repeat(400)).join(''), 'x'.repeat(400)); assert.ok(C.readTime('a'.repeat(100)) > 6);
});
test('un globo nunca sale del espacio libre ni tapa el dado', () => {
  const room = {left: 8, top: 8, right: 440}; let k = C.settle({x: 430, y: 200, w: 200, h: 80}, room); assert.equal(k.x + 100, 440); assert.ok(k.tail > 0 && k.tail <= 80); k = C.settle({x: 200, y: 30, w: 200, h: 80}, room); assert.equal(k.y - 80, 8);
  const die = {x0: 130, x1: 220, y0: 100, y1: 200}; k = C.settle({x: 260, y: 205, w: 160, h: 70}, room, [die]); assert.ok(k.x - 80 >= die.x1 || k.y <= die.y0); assert.ok(k.x + 80 <= 440);
});
test('los ojos dicen qué tanto te notan', () => {
  assert.equal(C.gaze({}), null); assert.equal(C.gaze({seen: .5}).id, 'nota'); assert.equal(C.gaze({seen: .3, missed: true}).word, 'No te nota'); assert.equal(C.gaze({seen: 1, sure: true}).word, 'Te vio'); assert.equal(C.gaze({chase: true, sure: true}).id, 'caza'); assert.equal(C.gaze({heard: true}).id, 'oye');
});
