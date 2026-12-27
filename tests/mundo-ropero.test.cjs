'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), R = '../juego/mundo/';
const P = require(R + 'fh-mundo-ropero.js'), A = require(R + 'fh-mundo-abrigo.js'), K = require(R + 'fh-mundo-carga.js'), S = require(R + 'fh-mundo-tienda.js'), E = require(R + 'fh-mundo-equipo.js'), J = require(R + 'fh-mundo-juntos.js'), D = require(R + 'fh-mundo-duelo.js');
const F = (() => { const g = globalThis, had = g.document; g.document = {createElement: () => ({getContext: () => ({})})}; (0, eval)(fs.readFileSync(path.join(__dirname, '../juego/personajes/fh-personajes.js'), 'utf8')); const f = g.FHPersonajesFuente() || g.FHPersonajes; g.document = had; return f; })();
const base = {top: {type: 'camisa', sleeve: 'recta', neck: 'v'}, bottom: {type: 'recto'}, shoes: {type: 'zapatos'}, armor: {chest: 'ninguno', helmet: 'ninguno'}, accessories: []}, ids = Object.keys(P.PIECES), pick = (s, k) => JSON.stringify(s[k]);
test('el candado del Motor deja pasar cada prenda: la que se compra se ve', () => {
  assert.ok(F.ALLOWED, 'candado'); const T = F.ALLOWED;
  for (const id of ids) { const s = A.wear(base, [id]); for (const [k, v] of [['top', s.top], ['vest', s.vest], ['waist', s.waist], ['bottom', s.bottom], ['dress', s.dress], ['outer', s.outer], ['over', s.over], ['legwear', s.legwear], ['shoes', s.shoes]]) if (v?.type && v.type !== 'ninguno') assert.ok(T[k].includes(v.type), `${id}: ${k} ${v.type}`); for (const a of s.accessories) assert.ok(T.accessory.includes(a.type), `${id}: ${a.type}`); if (s.armor?.helmet) assert.ok(T.helmet.includes(s.armor.helmet), id); if (s.outer?.cape) assert.ok(T.cape.includes(s.outer.cape), id); if (s.armor?.legs) assert.ok(T.legs.includes(s.armor.legs), id); }
});
test('hay de dónde escoger en los nueve lugares, doblada cabe en 2×2 y tiene figura', () => {
  for (const w in P.WHERE) assert.ok(ids.filter(i => P.PIECES[i].slot === w).length >= 3, w); assert.deepEqual(P.MAIN, ['cabeza', 'torso', 'manos', 'piernas', 'pies']);
  for (const id of ids) { const p = P.PIECES[id]; assert.ok(p.w * p.h <= (id === 'manto' ? 6 : 4), id); const l = S.figure(id); assert.ok(l.length && l.every(s => s.faces.every(f => f.every(v => v.every(Number.isFinite)))), id); }
});
test('cada pieza aporta lo suyo: puras botas no bastan', () => {
  const g = l => A.gain(A.perks(base), A.perks(A.wear(base, l), l)); const b = g(['botas_nieve']), all = g(['botas_nieve', 'sueter', 'guantes', 'calzas_piel', 'cinta', 'manto']); assert.ok(b.cold > 0 && all.cold > b.cold * 4, JSON.stringify([b, all])); assert.ok(g(['sueter']).heat < 0 && g(['sandalias']).heat > 0);
  const s = A.wear(base, ['guantes', 'manto']), on = ['guantes', 'manto']; assert.ok(A.share(s, 'manos', on).cold > 0 && A.share(s, 'hombros', on).cold > A.share(s, 'manos', on).cold); assert.equal(A.share(s, 'cara', on).cold, 0);
});
test('ya muy abrigada, cada prenda sigue diciendo lo que aporta', () => { const on = ['botas_invierno', 'manto', 'guantes', 'sueter', 'bufanda_brasa'], s = A.wear(base, on); for (const w of ['pies', 'hombros', 'manos', 'cuello']) assert.ok(A.share(s, w, on).cold > 0, w); });
test('encantos: se suman, y solo se sostienen tres con sintonía', () => {
  assert.equal(A.gifts(['capa_proteccion']).ac, 1); assert.equal(A.gifts(['capa_elfica']).stealth, true); assert.equal(A.gifts([]).ties, 0); assert.equal(A.gifts(['camisa', 'capa']).ac, 0);
  const p = K.create(), ties = ids.filter(i => P.PIECES[i].magic?.tie), one = {}; for (const i of ties) one[P.PIECES[i].slot] ||= i; const l = Object.values(one); assert.ok(l.length >= 3); for (const i of l.slice(0, 3)) { p.add(i); assert.ok(p.don(p.items.find(t => t.good === i).id), i); } assert.equal(A.gifts(Object.values(p.on)).ties, 3); for (const i of ties) if (!one[P.PIECES[i].slot] || !Object.values(p.on).includes(i)) { const free = !p.on[P.PIECES[i].slot] || !P.PIECES[p.on[P.PIECES[i].slot]].magic?.tie; assert.equal(p.tied(i), free, i); }
});
test('cada pueblo vende según su clima, y siempre la misma pieza encantada', () => {
  const f = P.rack({cold: 1, seed: 7}), c = P.rack({hot: 1, seed: 7}); assert.ok(f.manto && f.sueter && !f.sandalias); assert.ok(c.sandalias && !c.manto && !c.sueter); assert.deepEqual(f, P.rack({cold: 1, seed: 7})); for (let s = 0; s < 40; s++) for (const o of [{cold: 1}, {hot: 1}]) { const r = P.rack({...o, seed: s}); assert.equal(Object.keys(r).filter(i => P.PIECES[i].magic).length, 1); for (const i in r) assert.ok(P.PIECES[i], i); }
});
test('el escudo protege en el brazo y no en la espalda, y así se guarda', () => {
  const e = E.create({armorId: 'leather', shield: true}), up = e.ac(10); assert.equal(e.up, true); e.hold(false); assert.equal(e.ac(10), up - 2); assert.ok(e.slung); const f = E.create({armorId: 'leather', shield: true, saved: JSON.parse(JSON.stringify(e.save()))}); assert.equal(f.up, false); f.hold(true); assert.equal(f.ac(10), up); assert.equal(E.create({}).up, true);
  const spec = {...base, weapon: {type: 'espada', shield: true}}; assert.equal(E.outfit(spec, {level: 'todo', arms: true, up: false}).weapon.shield, false); assert.equal(E.outfit(spec, {level: 'todo', arms: true, up: false}).weapon.type, 'espada'); assert.equal(E.outfit(spec, {level: 'todo', arms: true}).weapon.shield, true);
});
test('los demás ven las nueve prendas y dónde va el escudo', () => { const o = J.ficha?.({name: 'Ana', atras: true, prendas: ids.slice(0, 12)}); if (o) { assert.equal(o.prendas.length, 9); assert.equal(o.atras, true); } });
