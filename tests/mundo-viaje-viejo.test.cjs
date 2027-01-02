'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs');
const src = fs.readFileSync(require.resolve('../juego/mundo/fh-mundo-juego.js'), 'utf8');

test('un viaje HEX viejo ya no se retoma, y visitar el mundo a pie no borra el registro', () => {
  assert.match(src, /const saved = viejo \? null : leido;/);
  assert.match(src, /if \(!session && id !== 'mundo'\) root\.localStorage\.removeItem\(PT\.WORLD_ACTIVE\)/);
});
