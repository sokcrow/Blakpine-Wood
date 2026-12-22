'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const R = '../juego/rules/dnd/', help = require(R + 'fh-dnd-spell-help.js'), data = require(R + 'fh-dnd-content-2014.js'), Buffs = require(R + 'fh-dnd-buffs.js');
test('cada resumen es de un conjuro que existe y se lee en una línea', () => {
  for (const id of help.ids) { assert.ok(data.spells[id], id); assert.ok(help.full(id).length <= 130, id); }
  for (const id of Object.keys(data.spells)) { const b = help.brief(id); assert.ok(b.length <= 93, id); assert.doesNotMatch(help.full(id), /\d m(?![\p{L}\d])|undefined/u, id); }
});
test('todo conjuro del catálogo se explica: con su resumen o con lo que automatiza la mesa', () => {
  const source = fs.readFileSync(path.join(__dirname, R, 'fh-dnd-buffs.js'), 'utf8'); assert.ok(Buffs);
  const missing = Object.keys(data.spells).filter(id => !help.full(id) && !new RegExp("['\"]?" + id + "['\"]?\\s*:").test(source)); assert.deepEqual(missing, []);
});
test('las distancias salen en pies', () => { assert.match(help.full('misty-step'), /30 pies/); });
test('el juego lo carga', () => { assert.match(fs.readFileSync(path.join(__dirname, '../juego/core/fh-multimode-save-hook.js'), 'utf8'), /fh-dnd-spell-help\.js/); });
