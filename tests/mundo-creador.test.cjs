'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), C = require('../juego/mundo/fh-mundo-creador.js'), E = require('../juego/mundo/fh-mundo-equipo.js');
const css = fs.readFileSync(path.join(__dirname, '../juego/mundo/fh-mundo.css'), 'utf8');
test('los personajes listos se pueden jugar tal cual, con lo que su clase da', () => {
  const all = C.made(); assert.ok(all.length >= 12); assert.equal(new Set(all.map(d => d.name)).size, all.length); assert.equal(new Set(all.map(d => d.classId)).size, Object.keys(C.CLASS).length, 'hay uno de cada clase');
  for (const d of all) { const h = C.hero(d), k = C.kit(d); assert.ok(h.armorId === 'none' || k.armors.includes(h.armorId), h.name); assert.ok(h.weaponId === null || k.weapons.includes(h.weaponId), h.name); assert.ok(E.ARMOR[h.armorId], h.name); assert.equal(h.prof, 2); assert.deepEqual(Object.values(d.points).sort((a, b) => b - a), [...C.SET].sort((a, b) => b - a)); }
});
test('una clase, una raza o un kit inventados se corrigen', () => { const d = C.tidy({classId: 'constructor', speciesId: 'nada', armorId: 'plate', weaponId: 'bazuca', points: {str: 99}}); assert.equal(d.classId, 'fighter'); assert.notEqual(d.weaponId, 'bazuca'); assert.ok(C.kit(d).armors.includes(d.armorId)); assert.ok(Object.values(d.points).every(n => C.SET.includes(n))); });
test('la ficha de una imagen trae aspecto y ropa, nunca números ni equipo', () => {
  const d = C.sheet('Aquí está: ' + JSON.stringify({name: 'Prueba', race: {type: 'tiefling', horns: 'curvos'}, body: {build: 'atleta'}, top: {type: 'camisa'}, over: {type: 'banda'}, weapon: {type: 'espadon'}, str: 30, armorId: 'plate'}) + ' listo', C.tidy({classId: 'wizard'})), h = C.hero(d);
  assert.equal(h.speciesId, 'tiefling'); assert.equal(h.body, 'fem'); assert.equal(h.classId, 'wizard'); assert.equal(h.armorId, 'none'); assert.equal(h.look.race.horns, 'curvos'); assert.equal(h.outfit.over.type, 'banda'); assert.equal(h.outfit.weapon, undefined); assert.ok(h.str < 20);
  assert.equal(C.reopen(h).outfit.over.type, 'banda', 'al volver a abrirlo conserva su ropa');
});
test('una ficha rota avisa en vez de tronar', () => { for (const t of ['', '{', 'hola', '[]', '{"name":"x"}', 'null', '{"body":3}', 'x'.repeat(50000)]) assert.throws(() => C.sheet(t), /ficha/, t.slice(0, 20)); });
test('cambiar de conjunto y volver a abrir a alguien conserva lo elegido', () => { const d = C.tidy({...C.made()[1], style: 'banda', tint: 5}), back = C.reopen(C.hero(d)); assert.equal(back.style, 'banda'); assert.equal(back.tint, 5); assert.equal(back.plain, false); });
test('con el creador abierto no queda ningún botón del mundo a la vista', () => { assert.match(css, /\.m-hud:has\(>\.m-maker:not\(\[hidden\]\)\)>:not\(\.m-panel\)\{visibility:hidden\}/); });
