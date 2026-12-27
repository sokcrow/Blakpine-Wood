'use strict';
// Gestos sueltos, frío según la ropa, ropa de invierno en el sorteo y tomar cosas.
const test = require('node:test'), a = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), G = require('../juego/mundo/fh-mundo-gesto.js');
const F = (() => { const g = globalThis, had = g.document; g.document = {createElement: () => ({getContext: () => ({})})}; (0, eval)(fs.readFileSync(path.join(__dirname, '../juego/personajes/fh-personajes.js'), 'utf8')); g.FHPersonajesFuente(); g.document = had; return g.FHPersonajes; })();
const run = (seed, c, secs = 600) => { const p = G.player(seed), seen = [], was = {n: null}; let on = 0; for (let i = 0; i < secs * 30; i++) { const o = p.step(1 / 30, {ok: true, L: true, R: true, speed: 0, talk: false, chill: 0, rain: false, heat: false, ...c}); if (o) { on++; if (o.name !== was.n) seen.push(o); } was.n = o?.name || null; } return {names: seen.map(o => o.name), sets: seen.map(o => o.set), share: on / secs / 30}; };
const JOBS = ['commoner', 'guard', 'bandit', 'noble', 'priest', 'scout', 'mage', 'veteran'], who = (i, b, o = {}) => F.roll({seed: 'v' + i, name: 'v' + i, beingId: b, ...o});

test('con frío la gente se viste para el frío, y sigue siendo la misma persona', () => {
  let cold = 0, light = 0, n = 0; for (const b of JOBS) for (let i = 0; i < 25; i++) { const x = who(i, b), y = who(i, b, {clima: 'frio'}); n++; light += G.warmth(x); cold += G.warmth(y); for (const k of ['face', 'hair', 'body', 'race', 'skin', 'weapon']) a.deepEqual(y[k], x[k], b + i + k); a.equal(y.armor.chest, x.armor.chest); a.ok(G.warmth(y) > .55, `${b} ${i}: ${G.warmth(y)}`); a.ok(!/sandalias|descalzo/.test(y.shoes.type)); a.ok(y.accessories.length <= 5); }
  a.ok(cold / n > .75 && light / n < .5, `${cold / n} ${light / n}`);
});
test('hay variedad de abrigos y los muertos no se abrigan', () => {
  const kinds = new Set(Array.from({length: 60}, (_, i) => { const s = who(i, 'commoner', {clima: 'frio'}); return [s.outer.type, s.outer.cape, s.over.type, s.top.type, s.accessories.some(q => q.type === 'bufanda')].join(); })); a.ok(kinds.size >= 5, [...kinds].join(' | '));
  for (const b of ['skeleton', 'zombie', 'ghost', 'iron-golem']) a.deepEqual(who(1, b, {clima: 'frio'}), who(1, b));
});
test('el abrigo quita el frío y sin frío no hay gesto de frío', () => {
  const sky = {temp: -6, wind: .3, flakes: .3}; a.ok(G.chill(sky, .2) > .6); a.ok(G.chill(sky, 1) < .15); a.equal(G.chill({temp: 15}, 0), 0); a.ok(!run('x', {}).sets.includes('frio'));
});
test('tiritar no es constante: hay pausas, menos frío abrigado y nunca el mismo gesto seguido', () => {
  const bare = run('ana', {chill: .9}), coat = run('ana', {chill: .08}), c = l => l.sets.filter(s => s === 'frio').length; a.ok(bare.share < .6, 'desabrigada ' + bare.share); a.ok(c(bare) > c(coat) * 2.5, `${c(bare)} ${c(coat)}`);
  a.ok(new Set(bare.names).size >= 8); for (const l of [bare.names, run('leo', {}).names]) for (let i = 1; i < l.length; i++) a.notEqual(l[i], l[i - 1]); a.notDeepEqual(run('ana', {}, 120).names, run('leo', {}, 120).names);
});
test('con una mano ocupada solo salen gestos de la otra, y con las dos, ninguno de manos', () => {
  for (const c of [{chill: .8}, {}, {talk: true}]) { const p = G.player('g'); for (let i = 0; i < 9000; i++) { const o = p.step(1 / 30, {ok: true, L: true, R: false, speed: 0, chill: 0, ...c}); a.ok(!o?.R); } const q = G.player('h'); for (let i = 0; i < 6000; i++) { const o = q.step(1 / 30, {ok: true, L: false, R: false, speed: 0, chill: 0, ...c}); a.ok(!o?.L && !o?.R); } }
});
test('todos los gestos dan números sanos para las dos manos', () => {
  for (const S of Object.values(G.SETS)) for (const [n, g] of Object.entries(S)) for (const m of [1, -1]) for (const u of [0, .3, .6, 1]) { const h = g.hand?.(m, u * g.T[1], u, m < 0); if (h) for (const v of [h.p, h.point, h.palm, h.pole, h.curl].filter(Boolean).flat()) a.ok(Number.isFinite(v), n); if (h?.p) a.ok(Math.hypot(...h.p) < .3, n); }
  for (const c of G.loose(3, 1, 0)) a.ok(c >= 0 && c <= 1);
});
test('tomar algo: pasa una sola vez al cerrar la mano, y se cancela si te vas', () => {
  const w = {pos: [0, 0, 0], yaw: 0, height: 1.75, mode: 'ground'}; let n = 0; a.ok(G.take(w, [0, .05, .5], {grab: () => n++})); a.ok(w.take.low > .9); a.equal(G.take(w, [0, 1, .5]), false); G.tick(w, .2); a.equal(n, 0); for (let i = 0; i < 90; i++) G.tick(w, 1 / 30); a.equal(n, 1); a.equal(w.take, null);
  G.take(w, [0, .9, .5], {grab: () => n++}); a.ok(w.take.low < .15); w.pos = [2, 0, 0]; for (let i = 0; i < 30; i++) G.tick(w, 1 / 30); a.equal(n, 1); a.equal(w.take, null);
});
