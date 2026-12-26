'use strict';
// El motor entra al juego con candado: lo que se prueba es el paquete que corre en la página.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const F = (() => { const g = globalThis, had = g.document; g.document = {createElement: () => ({getContext: () => ({})})}; (0, eval)(fs.readFileSync(path.join(__dirname, '../juego/personajes/fh-personajes.js'), 'utf8')); g.FHPersonajesFuente(); g.document = had; return g.FHPersonajes; })();
const paint = new Proxy({}, {get: (t, k) => k in t ? t[k] : k === 'getImageData' ? (x, y, w, h) => ({data: new Uint8ClampedArray(w * h * 4)}) : /^create.*Gradient$/.test(String(k)) ? () => ({addColorStop() {}}) : () => ({addColorStop() {}}), set: (t, k, v) => { t[k] = v; return true; }});
const draw = (o, shop = F.create({makeCanvas: s => ({width: s, height: s, getContext: () => paint})})) => { const had = globalThis.Path2D; globalThis.Path2D = class { addPath() {} }; try { return shop.actor('p', {size: 32, clips: [], ...o}); } finally { globalThis.Path2D = had; } };
const A = F.ALLOWED, hero = {seed: 'x', name: 'x', classId: 'fighter', speciesId: 'human', armorId: 'chain-mail', weaponId: 'longsword'}, STYLES = F.guide({speciesId: 'human'}).styles.map(s => s.id);

test('una ficha pegada no mete al juego nada fuera de la mesa', () => {
  const d = draw({spec: {body: {build: 'reloj', bust: 9, head: 4}, top: {type: 'bikini'}, bottom: {type: 'ninguno'}, dress: {type: 'sirvienta'}, shoes: {type: 'plataforma'}, under: {top: 'encaje', detail: 'encaje'}, swim: {type: 'bikini'}, over: {type: 'inventado'}, armor: {chest: 'exo', side: 'arriba'}, weapon: {type: 'pistola'}, accessories: [{type: 'halo'}, {type: 'medallon'}]}, profile: hero}), s = d.spec;
  assert.equal(s.swim.type, 'ninguno'); assert.equal(s.under.detail, 'liso'); assert.ok(A.dress.includes(s.dress.type)); assert.ok(A.shoes.includes(s.shoes.type)); assert.equal(s.over.type, 'ninguno'); assert.equal(s.armor.chest, 'ninguno'); assert.equal(s.armor.side, 'ambos');
  assert.ok(A.weapon.includes(s.weapon.type)); assert.deepEqual(s.accessories.map(a => a.type), ['medallon']); assert.ok(s.body.bust <= 1.3 && s.body.head <= 1.08);
});
test('nadie queda sin ropa: mujeres, menores y gente pequeña van siempre cubiertos', () => {
  for (const [build, race] of [['atleta', 'humano'], ['nino', 'humano'], ['adolescente', 'humano'], ['esbelto', 'mediano'], ['esbelta', 'lanae']]) for (const chest of ['ninguno', 'huesos', 'correas']) {
    const s = draw({spec: {race: {type: race}, body: {build, ...(race !== 'humano' && {height: 1})}, top: {type: 'ninguno'}, bottom: {type: 'ninguno'}, armor: {chest, hips: 'taparrabo'}}}).spec;
    assert.ok(s.top.type !== 'ninguno' || s.dress.type !== 'ninguno' || !/^(ninguno|huesos|correas)$/.test(s.armor.chest), `${build} ${race} ${chest}`); assert.notEqual(s.bottom.type, 'ninguno', build);
  }
});
test('quien juega es una persona adulta', () => { assert.doesNotMatch(draw({spec: {body: {build: 'nino', mix: 'adolescente', mixAmount: 1}}, profile: hero}).spec.body.build, /nino|adolescente/); });
test('cada conjunto pasa el candado y respeta la armadura del kit', () => {
  assert.ok(STYLES.length >= 12);
  for (const style of STYLES) for (const [armorId, chest] of [['none', 'ninguno'], ['leather', 'cuero'], ['chain-mail', 'malla'], ['plate', 'placas']]) for (const body of ['fem', 'masc']) {
    const s = F.roll({...hero, seed: style + body, style, armorId, body, tint: 3}), t = `${style} ${armorId} ${body}`; assert.equal(s.armor.chest, chest, t); assert.ok(A.vest.includes(s.vest.type) && A.over.includes(s.over.type) && A.legwear.includes(s.legwear.type), t); assert.ok(s.bottom.type !== 'ninguno', t);
  }
});
test('los colores se escogen por número y lo demás no cambia', () => { const a = F.roll({...hero, style: 'viaje', tint: 1}), b = F.roll({...hero, style: 'viaje', tint: 14}); assert.notEqual(a.vest.color, b.vest.color); assert.deepEqual(a.face, b.face); assert.deepEqual(a.hair, b.hair); });
test('la ropa de una imagen se respeta por capas, pero la armadura es la que trae el kit', () => {
  const look = {race: {type: 'humano'}, body: {build: 'esbelta'}, skin: '#e8b893'}, outfit = {top: {type: 'camisa', color: '#112233'}, vest: {type: 'jubon', color: '#445566'}, over: {type: 'esclavina', color: '#aa3344'}, bottom: {type: 'ajustado', color: '#222222'}, armor: {chest: 'placas', shoulders: 'laminas', color: '#7a5a3a'}};
  const free = F.person(F.roll({...hero, armorId: 'none'}), look, {...hero, armorId: 'none', outfit}); assert.equal(free.armor.chest, 'ninguno', 'sin armadura en el kit no hay coraza gratis'); assert.equal(free.armor.shoulders, 'laminas'); assert.equal(free.over.type, 'esclavina'); assert.equal(free.top.color, '#112233');
  const mail = F.person(F.roll(hero), look, {...hero, outfit}); assert.ok(['malla', 'placas'].includes(mail.armor.chest)); const light = F.person(F.roll({...hero, armorId: 'leather'}), look, {...hero, armorId: 'leather', outfit}); assert.equal(light.armor.chest, 'cuero');
});
test('los vecinos varían de ropa dentro de su oficio y siguen saliendo siempre iguales', () => {
  const guards = Array.from({length: 24}, (_, i) => F.roll({seed: 'g' + i, name: 'g' + i, beingId: 'guard'})); assert.ok(new Set(guards.map(g => g.over.type)).size >= 2); assert.ok(guards.every(g => !/cuerno|halo/.test(JSON.stringify(g.accessories)))); assert.deepEqual(F.roll({seed: 'g3', name: 'g3', beingId: 'guard'}), guards[3]);
});
