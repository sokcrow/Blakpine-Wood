'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), E = require('../juego/mundo/fh-mundo-equipo.js'), P = require('../juego/mundo/fh-mundo-prenda.js'), Q = require('../juego/mundo/fh-mundo-alcoba.js'), Z = require('../juego/mundo/fh-mundo-sueno.js'), L = require('../juego/mundo/fh-mundo-lugar.js'), V = require('../juego/mundo/fh-mundo-villa.js'), R = require('../juego/mundo/fh-mundo-ruta.js'), M = require('../juego/mundo/fh-mundo-paso.js');
const at = (where, x = 0, z = 0) => ({map: 'villa', where, at: [x, 0, z], yaw: 0, name: 'aquí'}), mail = o => E.create({armorId: 'chain-mail', shield: true, ...o});

test('los tiempos completos son los de D&D: ligera 1 y 1, media 5 y 1, pesada 10 y 5', () => {
  for (const [id, on, off] of [['leather', 1, 1], ['breastplate', 5, 1], ['plate', 10, 5]]) { const g = E.create({armorId: id}), p = g.plan('comodo', 'mano'); assert.equal(p.minutes, off + E.WHERE.mano.put, id); assert.equal(p.ready, on, id); }
  assert.equal(E.create({armorId: 'none'}).plan('comodo', 'piso').minutes, 1);
});
test('preparado protege más, se viste antes y descansa un poco menos; con todo puesto es al revés', () => {
  const g = mail(), a = g.plan('comodo', 'orden', 12), b = g.plan('listo', 'orden', 12), c = g.plan('puesto', 'orden', 12);
  assert.ok(a.ac < b.ac && b.ac < c.ac && c.ac < c.full, 'el escudo también se deja'); assert.ok(a.ready > b.ready && b.ready > c.ready && c.ready === 0); assert.ok(a.quality > b.quality && b.quality > c.quality);
  const w = id => E.create({armorId: id}).plan('puesto', 'mano').quality; assert.ok(w('leather') > w('breastplate') && w('breastplate') > w('plate'));
});
test('dónde se deja cambia lo que cuesta acomodarlo y recuperarlo', () => { const g = mail(), p = k => g.plan('comodo', k); assert.ok(p('piso').minutes < p('mano').minutes && p('mano').minutes < p('orden').minutes); assert.ok(p('mano').ready < p('piso').ready && p('mano').ready < p('baul').ready); });
test('cada pieza está puesta o en un solo lugar: no se pierde ni se duplica', () => {
  const g = mail(), all = () => { const out = g.piles('villa').flatMap(p => p.parts); return E.PARTS.filter(p => !g.away[p]).concat(out).sort().join(); }, want = [...E.PARTS].sort().join();
  g.leave(['resto', 'armas'], at('mano')); assert.equal(all(), want); g.leave(['peto', 'resto'], at('piso', 5)); assert.equal(all(), want); assert.equal(g.away.resto.where, 'mano', 'lo que ya no se traía no se mueve de donde estaba');
  assert.deepEqual(g.near('villa', [0, 0, .5]).sort(), ['armas', 'resto']); assert.equal(g.take(['resto']), false, 'las hombreras no van sin peto'); assert.equal(g.near('campo', [0, 0, 0]).length, 0);
  assert.ok(g.take(['peto'])); assert.equal(g.level, 'media'); assert.ok(g.take(['resto', 'armas'])); assert.ok(g.full); assert.equal(all(), want);
});
test('acostado solo se alcanza lo que quedó a la mano', () => { const g = mail(); g.leave(E.PARTS, at('orden')); assert.equal(g.near('villa', [0, 0, 1], {hand: true}).length, 0); const h = mail(); h.leave(E.PARTS, at('mano')); assert.equal(h.near('villa', [0, 0, 1], {hand: true}).length, 3); });
test('se guarda y se carga igual; una ficha rota deja el equipo puesto', () => {
  const g = mail(); g.leave(E.PARTS, at('baul', 3, 4)); const h = mail({saved: JSON.parse(JSON.stringify(g.save()))}); assert.deepEqual(h.save(), g.save()); assert.equal(h.level, 'nada');
  for (const bad of [null, 5, {peto: 7}, {peto: {map: 'villa', where: 'luna', at: [0, 0, 0]}}, {armas: {map: 'villa', where: 'piso', at: [0, NaN, 0]}}]) assert.ok(mail({saved: bad}).full); assert.ok(mail({saved: {peto: at('piso')}}).away.resto, 'nunca hombreras sin peto');
});
test('dormir con armadura rinde menos, y nunca de más', () => { const left = ease => { const s = Z.create({saved: {awake: 960}}); s.drop(); for (let i = 0; i < 420; i++) s.pass(1, {pose: 'acostado', warm: true, ease}); return s.awake; }; assert.ok(left(1) < left(.65) && left(.65) < left(.5)); assert.ok(left(.5) < 960); });
const FULL = {name: 'x', body: {height: 1.7}, hair: {type: 'x'}, armor: {helmet: 'yelmo', chest: 'placas', shoulders: 'placas', arms: 'placas', legs: 'placas', hips: 'malla', color: '#fff'}, weapon: {type: 'espada', shield: true}, top: {type: 'camiseta'}, bottom: {type: 'ajustado'}, dress: {type: 'ninguno'}, outer: {type: 'capa'}, shoes: {type: 'escarpe'}, accessories: [{type: 'guantes'}, {type: 'aretes'}]};
test('quitarse la armadura deja a la vista la ropa elegida, sin tocar el cuerpo ni la ficha', () => {
  const copy = JSON.stringify(FULL), v = E.clothes({id: 'chaleco', shirt: '#112233', pants: '#445566'}), n = E.outfit(FULL, {level: 'nada', arms: false}, E.garments(v)), m = E.outfit(FULL, {level: 'media', arms: false});
  assert.equal(JSON.stringify(FULL), copy); assert.ok(['helmet', 'chest', 'shoulders', 'arms', 'legs', 'hips'].every(k => n.armor[k] === 'ninguno')); assert.equal(n.outer.type, 'ninguno'); assert.equal(n.weapon.type, 'ninguna'); assert.equal(n.weapon.shield, false);
  assert.equal(n.top.color, '#112233'); assert.equal(n.bottom.color, '#445566'); assert.equal(n.vest.type, 'sastre'); assert.deepEqual(n.accessories.map(a => a.type), ['aretes']); assert.deepEqual(n.body, FULL.body); assert.equal(m.armor.chest, 'placas'); assert.equal(m.armor.helmet, 'ninguno');
});
test('sin elegir se viste humilde y siempre igual; bajo la armadura no hay falda ni chaleco', () => {
  assert.equal(E.clothes(null, 'Bruna').id, 'humilde'); assert.deepEqual(E.clothes(null, 'Bruna'), E.clothes({id: 'nada', shirt: 'rojo'}, 'Bruna')); for (const c of E.CLOTHES) { const g = E.garments(E.clothes({id: c.id}), true); assert.ok(!/falda|short/.test(g.bottom.type), c.id); assert.ok(!g.vest, c.id); }
  assert.equal(E.own(FULL).top.type, 'camiseta', 'un guardia ya traía su ropa debajo'); assert.equal(E.own({...FULL, armor: {chest: 'ninguno'}}), null);
});

// El taller de verdad, sin pantalla: solo importan las mallas.
function workshop(f) {
  const keep = {Path2D: globalThis.Path2D, FHPersonajes: globalThis.FHPersonajes, document: globalThis.document}; globalThis.Path2D = class { constructor() { return new Proxy(this, {get: () => () => {}}); } }; globalThis.document = {};
  try { require('../juego/personajes/fh-personajes.js'); globalThis.FHPersonajesFuente(); const any = () => new Proxy(() => {}, {get: () => () => {}}), ctx = new Proxy({}, {get: (t, k) => k in t ? t[k] : k === 'getImageData' ? () => ({data: new Uint8ClampedArray(64 * 64 * 4), width: 64, height: 64}) : any, set: (t, k, v) => (t[k] = v, true)}); f(globalThis.FHPersonajes.create({makeCanvas: () => ({getContext: () => ctx, width: 64, height: 64})})); }
  finally { for (const k in keep) if (keep[k] === undefined) delete globalThis[k]; else globalThis[k] = keep[k]; }
}
test('lo que se deja son las prendas propias: todas, una sola vez, sobre el piso y sin cuerpo', () => workshop(shop => {
  for (const [armorId, weaponId, classId, shield] of [['chain-mail', 'longsword', 'fighter', true], ['plate', 'greatsword', 'paladin', true], ['leather', 'shortbow', 'rogue', false], ['none', 'quarterstaff', 'wizard', false], ['hide', 'greataxe', 'barbarian', false]]) {
    const D = shop.actor('a', {profile: {seed: 'x', name: 'x', classId, speciesId: 'human', armorId, weaponId, shield}, size: 64, clips: []}), plain = D.spec.armor.chest === 'ninguno', sorts = D.parts.map(p => P.sort(p.name, plain)); assert.equal(D.parts.reduce((n, p) => n + p.n, 0) * 4, D.geometry.position.length / 3); let f = 0; const owner = []; D.parts.forEach((p, i) => { for (let k = 0; k < p.n; k++) owner[f++] = i; });
    assert.ok(D.parts.every((p, i) => !/^(Cuerpo|Cabello|Pantal)/.test(p.name) || !sorts[i])); assert.ok(sorts.includes('arma') && sorts.includes('botas') && sorts.includes(plain ? 'traje' : 'peto'), armorId);
    for (const where of Object.keys(E.WHERE)) {
      const {gear, sheath} = P.lay(D, {where, parts: [...E.PARTS]}), seen = new Set(gear.v), b = P.box(gear); assert.equal(seen.size, gear.v.length, 'nada repetido'); assert.ok(gear.pos.every(Number.isFinite)); assert.ok(b.lo[1] > -.03 && b.hi[1] < 1.95, `${armorId} ${where} ${b.lo[1]} ${b.hi[1]}`); assert.ok(b.hi[0] - b.lo[0] < 2.2 && b.hi[2] - b.lo[2] < 2.2, `${armorId} ${where} cabe`);
      if (where !== 'baul') sorts.forEach((s, i) => { if (s) assert.ok(gear.v.some(v => owner[v >> 2] === i), `${armorId} ${where}: falta ${D.parts[i].name}`); }); assert.equal(!!sheath, /sword/.test(weaponId), 'la espada, con su funda');
      const only = P.lay(D, {where, parts: ['armas']}).gear.v; assert.ok(only.every(v => ['arma', 'escudo'].includes(sorts[owner[v >> 2]])), 'las armas van aparte');
    }
  }
  const D = shop.actor('b', {profile: {seed: 'x', name: 'x', classId: 'fighter', speciesId: 'human', armorId: 'chain-mail', weaponId: 'longsword'}, under: E.garments(E.clothes({id: 'punto', shirt: '#5d7f9e'}), true), size: 64, clips: []}); assert.equal(D.spec.top.type, 'sueter'); assert.equal(D.spec.armor.chest, 'malla', 'la ropa no quita la armadura');
}));

const city = L.place(V), map = R.map(city.space, M.traits({str: 10, dex: 10, height: 1.75}));
test('en toda cama se puede dejar el equipo donde luego se puede ir a recoger', () => {
  const beds = city.seats.filter(s => s.kind === 'acuesta'); assert.ok(beds.length > 8); let chests = 0;
  for (const b of beds) { const o = Q.spots(city, map.stand, [b.at[0], b.y, b.at[1]], {yaw: b.yaw, bed: true}); assert.ok(o.piso && o.mano, `${b.house?.id} ${b.at}`); chests += !!(o.baul || o.soporte); for (const k of ['piso', 'mano']) assert.equal(map.stand(...o[k].at), 1, `${b.house?.id} ${k}`); }
  assert.ok(chests >= 3, 'la posada y el cuartel tienen baúl o soporte');
});
test('las calles quedan libres: nada con qué chocar sobre el camino', () => {
  const S = V.streets, bad = []; assert.ok(S); const links = S.links.map(([a, b]) => [S.points[a], S.points[b]]);
  for (const [a, b] of links) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .4); for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n, y = city.space.floorAt(x, z, 2.2).y; if (!map.stand(x, y, z)) bad.push([x.toFixed(1), z.toFixed(1)]); } } assert.deepEqual(bad, []);
});
