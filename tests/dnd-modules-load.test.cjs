'use strict';
// Los módulos del motor D&D no usan variables sin declarar (en el navegador eso deja la partida sin mesa)
// y un archivo cortado por la red se vuelve a pedir.
const {test} = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), J = path.join(__dirname, '../juego/');
const Hook = require(J + 'core/fh-multimode-save-hook.js');
test('la pantalla de historias declara todo lo que usa', () => {
  // `x = …` tras cerrar una lista de const era una variable nueva sin declarar.
  for (const f of fs.readdirSync(J + 'rules/dnd').filter(f => /^fh-dnd-(story|table|tongues|buffs)[\w-]*\.js$/.test(f))) {
    const src = fs.readFileSync(J + 'rules/dnd/' + f, 'utf8'); for (const m of src.matchAll(/\|\| null; (\w+) = root\./g)) assert.match(src, new RegExp('(let|var)[^;]*\\b' + m[1] + '\\b'), f + ': ' + m[1]);
  }
});
test('un archivo que falla se pide otra vez y en orden', () => {
  const asked = [], fails = 1, was = global.XMLHttpRequest; global.XMLHttpRequest = class { open(m, u, async) { this.u = u; assert.equal(async, false); } send() { asked.push(this.u); this.status = asked.length > fails ? 200 : 503; this.responseText = 'globalThis.__fhOtra=(globalThis.__fhOtra||0)+1'; } };
  try { assert.equal(Hook.retryScript({src: 'https://x/a.js?v=1'}), true); assert.equal(asked.length, 2); assert.equal(globalThis.__fhOtra, 1); } finally { global.XMLHttpRequest = was; delete globalThis.__fhOtra; }
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'); assert.equal((html.match(/onerror="fhRetryScript\(this\)" src="\.\/juego\/assets\/engine-/g) || []).length, 13); assert.ok(html.indexOf('window.fhRetryScript=') < html.indexOf('engine-00.js'));
});
test('todos los archivos del motor se piden otra vez si la red los corta', () => {
  const {html} = require('./helpers/forest-engine.cjs')(), out = Hook.patch(html, 'https://example.test/'), tags = out.match(/<script\b[^>]*\ssrc="[^"]*"[^>]*>/g); assert.ok(tags.length > 150, 'archivos: ' + tags.length);
  assert.deepEqual(tags.filter(t => !/onerror="fhRetryScript\(this\)"/.test(t) && !/type="module"/.test(t)), []); assert.ok(out.indexOf('window.fhRetryScript=') < out.search(/<script\b[^>]*\ssrc=/));
});
