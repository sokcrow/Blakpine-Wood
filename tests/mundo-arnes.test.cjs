'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), W = path.join(__dirname, '../juego/mundo'), A = require('../juego/mundo/fh-mundo-arnes.js'), E = require('../juego/mundo/fh-mundo-equipo.js'), K = require('../juego/mundo/fh-mundo-carga.js'), T = require('../juego/mundo/fh-mundo-rutina.js'), R = require('../juego/mundo/fh-mundo-razas.js');
test('las doce armaduras del manual se venden, pesan lo mismo que puestas y tienen foto', () => {
  assert.deepEqual([...A.IDS].sort(), Object.keys(E.ARMOR).filter(k => k !== 'none').sort());
  for (const p of A.ALL) { const g = A.good(p.slot, p.id); assert.equal(A.of(g), p); assert.ok(T.GOODS[g].cost > 0 && T.GOODS[g].wear && K.thing(g).text && A.cell(p) && A.name(p.slot, p.id) && A.type(p.slot, p.id) !== 'ninguna', g); }
  // El juego completo cuesta, pesa y protege como en el manual.
  const COST = {padded: 5, leather: 10, 'studded-leather': 45, hide: 10, 'chain-shirt': 50, 'scale-mail': 50, breastplate: 400, 'half-plate': 750, 'ring-mail': 30, 'chain-mail': 75, splint: 200, plate: 1500};
  for (const id of A.IDS) { const h = {armorId: id, dex: 10}, set = A.SLOTS.map(s => A.at(h, s) && A.good(s, A.at(h, s))).filter(Boolean); assert.equal(set.reduce((n, g) => n + T.GOODS[g].cost, 0), COST[id] * 100, id); assert.equal(A.weigh(h), K.ARMOR[id], id); assert.equal(A.ac(h), E.ARMOR[id][1], id); assert.deepEqual(E.suit(id).lack, []); }
  assert.ok(fs.statSync(path.join(W, 'armaduras.webp')).size > 1e4); assert.equal(A.of('arnes-nada'), null); assert.equal(A.of('sueter'), null);
});
test('solo se pone la que se sabe usar; la de nacimiento siempre', () => {
  assert.ok(A.trained({classId: 'fighter', armorId: 'none'}, 'pecho', 'plate')); assert.ok(!A.trained({classId: 'wizard', speciesId: 'elf', armorId: 'none'}, 'pecho', 'leather')); assert.ok(A.trained({classId: 'wizard', speciesId: 'dwarf', subraceId: 'mountain', armorId: 'none'}, 'pecho', 'breastplate'));
  assert.ok(!A.trained({classId: 'rogue', armorId: 'leather'}, 'pecho', 'chain-mail')); assert.ok(A.trained({classId: 'wizard', armorId: 'none', nativa: 'chain-mail'}, 'pecho', 'plate')); assert.ok(A.trained({classId: 'rogue', armorId: 'leather'}, 'casco', 'nasal')); assert.ok(!A.trained({classId: 'rogue', armorId: 'leather'}, 'guantes', 'placas'));
});
test('cada pieza cuenta: la que falta o es más floja quita, el casco suma, y nunca se pasa del tope de su tipo', () => {
  const b = {armorId: 'chain-mail', dex: 16}, put = (h, s, id) => ({...h, ...A.change(h, s, id)}), ac = h => A.ac(h); assert.equal(ac(b), 16); assert.equal(ac(put(b, 'guantes', null)), 15); assert.equal(ac(put(b, 'piernas', 'cuero')), 15); assert.equal(ac(put(b, 'piernas', 'placas')), 16); assert.equal(ac(put(b, 'casco', 'nasal')), 17); assert.equal(ac(put(b, 'botas', 'placas')), 16);
  const p = {armorId: 'plate', dex: 10}; assert.equal(ac(put(p, 'casco', 'yelmo')), 18); assert.equal(ac(put(put(p, 'casco', 'yelmo'), 'botas', null)), 18); // tope
  const n = {armorId: 'leather', dex: 18}; assert.equal(ac(n), 15); assert.equal(ac(put(n, 'casco', 'nasal')), 16); assert.equal(ac(put(n, 'guantes', 'placas')), 11); // lo pesado le quita la destreza
  const k = {armorId: 'none', dex: 14, natural: {base: 15, dex: false}}; assert.equal(ac(put(k, 'casco', 'nasal')), 15); assert.equal(ac(put({armorId: 'none', dex: 14}, 'casco', 'nasal')), 13);
  for (const id of ['none', ...A.IDS]) for (const casco of [null, 'nasal', 'barbuta', 'yelmo']) for (const g of [null, 'cuero', 'malla', 'placas']) for (const bo of [null, 'placas']) { const S = E.suit(id, E.join({casco, piernas: g, guantes: g, botas: bo})); assert.ok(S.points <= {ninguna: 0, ligera: 2, media: 5, pesada: 8}[S.type], id); }
});
test('CA y minutos como en el manual', () => {
  const h = {dex: 16, shield: true}; assert.equal(A.ac({...h, armorId: 'chain-mail'}), 18); assert.equal(A.ac({...h, armorId: 'breastplate'}), 18); assert.equal(A.ac({...h, armorId: 'leather'}, {up: false}), 14); assert.equal(A.ac({...h, armorId: 'none'}, {armed: false}), 13);
  assert.equal(A.strip({armorId: 'chain-mail'}), 5); assert.equal(A.minutes('pecho', null, 'chain-mail') + 4, 10); assert.equal(A.minutes('pecho', 'chain-mail', null), 3); assert.equal(A.minutes('casco', null, 'nasal'), 1); assert.equal(A.strip({armorId: 'none'}), 0);
});
test('ir y venir deja a cada quien como empezó', () => {
  const b = {name: 'Bruna', classId: 'fighter', armorId: 'chain-mail', str: 16}, off = {...b, ...A.off(b)}, on = {...off, ...A.change(off, 'pecho', 'chain-mail')}; assert.equal(off.armorId, 'none'); assert.equal(off.plain, true); assert.ok(!A.any(off)); assert.equal(on.armorId, 'chain-mail'); assert.equal(on.nativa, 'chain-mail'); assert.equal(A.ac(on), 14); assert.deepEqual(A.all({...on, ...A.change({...on, ...A.change(on, 'piernas', 'malla')}, 'guantes', 'malla')}), A.all(b));
  const e = {name: 'Edda', classId: 'wizard', armorId: 'none', plain: false}, w = {...e, ...A.change(e, 'pecho', 'leather')}; assert.equal({...w, ...A.change(w, 'pecho', null)}.plain, false); // vuelve a su túnica
  const v = A.change({...b, ...A.change(b, 'casco', 'yelmo')}, 'pecho', 'plate'); assert.deepEqual(A.clean(JSON.parse(JSON.stringify(v))), v); assert.equal(A.clean({armorId: 'x'}), null); assert.equal(A.clean(null), null); assert.equal(A.clean({...v, piezas: 'oro,<b>,malla'}).piezas, '-,-,malla,-'); assert.equal(A.clean({armorId: 'plate'}).piezas, undefined);
});
test('las piezas se ven encima de la ropa, y la ropa de abajo sigue abrigando', () => {
  const B = require('../juego/mundo/fh-mundo-abrigo.js'), s = {top: {type: 'camisa', sleeve: 'recta'}, bottom: {type: 'recto'}, shoes: {type: 'zapatos'}, accessories: [], armor: {helmet: 'ninguno', chest: 'malla', arms: 'malla', legs: 'malla', hips: 'malla', color: '#aabbcc'}}, h = {armorId: 'chain-mail', piezas: 'yelmo,-,placas,placas'}, on = ['botas_nieve', 'guantes', 'gorro_lana'], o = B.wear({...s, arnes: A.tag(h)}, on);
  assert.equal(o.armor.helmet, 'visera'); assert.equal(o.armor.legs, 'ninguno'); assert.equal(o.armor.arms, 'placas'); assert.equal(o.shoes.type, 'escarpe'); assert.equal(o.armor.chest, 'malla'); assert.deepEqual(B.perks(o, on), B.perks(B.wear(s, on), on)); for (const w of ['pies', 'manos', 'cabeza', 'torso']) assert.deepEqual(B.share(o, w, on), B.share(B.wear(s, on), w, on), w); assert.equal(E.outfit({...s, name: 'x', arnes: A.tag(h)}, {level: 'nada'}).arnes, undefined); assert.equal(A.tag({armorId: 'leather'}), null); assert.ok(A.tag({armorId: 'chain-mail'}));
  const p = K.create({saved: {on: {cabeza: 'casco_nasal', pies: 'botas'}, items: [], bags: {espalda: 'mochila'}}}); assert.equal(p.count().casco_nasal, 1); assert.deepEqual(p.on, {pies: 'botas'}); // un casco guardado como ropa no se pierde
});
test('sin fuerza para la pesada se anda diez pies más lento, menos los enanos', () => {
  const h = {classId: 'fighter', speciesId: 'human', str: 10, dex: 10, con: 10, wis: 10, armorId: 'none'}, slow = {...h, ...A.change(h, 'pecho', 'plate')}; assert.equal(R.fit(slow).speed, R.fit(h).speed - 10); assert.equal(R.fit({...R.fit(slow), ...A.change(slow, 'pecho', null)}).speed, R.fit(h).speed); assert.equal(A.drags({str: 8, speciesId: 'dwarf'}, 'plate'), false);
});
test('con o sin armadura es la misma persona', async () => {
  const Z = await import('../juego/personajes/azar.js'), roll = h => Z.roll({seed: h.name, name: h.name, classId: h.classId, speciesId: 'human', armorId: h.armorId, weaponId: 'longsword'});
  for (const [h, id] of [[{name: 'Bruna', classId: 'fighter', armorId: 'chain-mail'}, 'none'], [{name: 'Edda', classId: 'wizard', armorId: 'none'}, 'leather'], [{name: 'Bruna', classId: 'fighter', armorId: 'chain-mail'}, 'plate']]) { const v = {...h, ...A.change(h, 'pecho', id === 'none' ? null : id)}, s = A.crossed(v) ? A.same(roll(v), roll(A.born(v))) : roll(v), was = roll(h); for (const k of ['body', 'face', 'hair', 'skin', 'tall']) assert.deepEqual(s[k], was[k], h.name + ' ' + k); assert.equal(s.armor.chest === 'ninguno', id === 'none'); }
});
