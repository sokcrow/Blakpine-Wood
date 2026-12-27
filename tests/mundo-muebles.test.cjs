'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), R = '../juego/mundo/';
const F = require(R + 'fh-mundo-forma.js'), C = require(R + 'fh-mundo-cosas.js'), M = require(R + 'fh-mundo-muebles.js'), L = require(R + 'fh-mundo-lugar.js');
const MAPS = ['odhar', 'villa', 'puerto'].map(k => require(R + 'fh-mundo-' + k + '.js')), tris = l => l.reduce((n, s) => n + (s.hidden ? 0 : s.faces.reduce((k, f) => k + f.length - 2, 0)), 0), o = {x: 3, y: 1, z: -2, yaw: .7, ground: () => ({y: 0})};

test('cada mueble tiene medidas válidas, pocas caras y una pintura por esquina', () => {
  for (const [k, make] of [...Object.entries(M.things), ['estante', M.shelf], ['fragua', M.forge], ['chimenea', v => M.hearth({...v, rise: [2.7]})]]) {
    const l = make(o); assert.ok(l.length && tris(l) < 1100, k + ' ' + tris(l));
    for (const s of l) { assert.ok([...s.lo, ...s.hi].every(Number.isFinite), k); for (const [i, f] of s.faces.entries()) { assert.ok(f.length > 2 && f.every(p => p.every(Number.isFinite)), k); if (s.uv) assert.equal(s.uv[i].length, f.length, k); if (s.nrm) assert.equal(s.nrm[i].length, f.length, k); if (s.uv) assert.ok(s.uv[i].flat().every(v => v >= 0 && v <= 1), k); } }
  }
});
test('lo que se ve no estorba y lo que choca no se ve', () => { for (const k in M.things) for (const s of M.things[k](o)) if (k !== 'pino') assert.ok(!!s.hidden !== !!s.ghost, k); });
test('mostrador, mesa, asientos y cama conservan la altura donde van la mercancía y el cuerpo', () => {
  const top = (k, more = {}) => { const s = F.space({}); s.add(L.things[k]({x: 0, y: 0, z: 0, ...more})); return s.floorAt(0, 0, 3).y; };
  for (const [k, h] of [['mostrador', .99], ['table', .77], ['banca', .45], ['cama', .46], ['altar', 1.03]]) assert.ok(Math.abs(top(k) - h) < .001, k + ' ' + top(k));
  const seen = l => Math.max(...l.filter(s => !s.hidden).map(s => s.hi[1])); assert.ok(Math.abs(seen(M.things.stool({x: 0, z: 0})) - .45) < .01); assert.ok(Math.abs(seen(M.things.table({x: 0, z: 0})) - .77) < .01);
});
test('el mismo mueble en dos casas sale de un solo molde', () => { const [a, b] = [0, 9].map(x => M.things.cama({x, z: 0, tint: '#7d3f38'}).find(s => !s.hidden)); assert.equal(a.uv, b.uv); assert.ok(b.lo[0] - a.lo[0] > 8.99); });
test('nada de la calle queda dentro de una casa, y la chimenea no atraviesa muebles', () => {
  for (const map of MAPS) { const P = L.place(map);
    for (const t of map.things) if (!['casa', 'block', 'ramp'].includes(t.kind) && t.x !== undefined) assert.ok(!P.within(t.x, t.z, 1), map.id + ' ' + t.kind + ' ' + t.x + ',' + t.z);
    for (const h of map.things.filter(t => t.kind === 'casa' && t.furnish && t.chimney !== false)) { const g = h.hogar || {x: -h.w / 2 + .9, z: h.d / 2 * .45, yaw: 0}, side = Math.abs(Math.sin(g.yaw)) > .7; for (const f of h.furnish) { if (!['estante', 'cama', 'tinaja', 'mostrador', 'barrel', 'baul'].includes(f.kind) || f.floor) continue; const turn = Math.abs(Math.sin(f.yaw || 0)) > .7, w = f.w || {estante: 1.6, cama: .95, tinaja: .7, mostrador: 2.4, barrel: .7, baul: .9}[f.kind], d = {estante: .4, cama: 2, tinaja: .7, mostrador: .6, barrel: .7, baul: .5}[f.kind], X = (turn ? d : w) / 2 + (side ? .5 : .62), Z = (turn ? w : d) / 2 + (side ? .62 : .5); assert.ok(Math.abs(f.x - g.x) > X - .06 || Math.abs(f.z - g.z) > Z - .06, map.id + ' ' + h.id + ' ' + f.kind); } } }
});
test('el almacén del puerto tiene mostrador, y quien atiende queda atrás viéndolo', () => { const P = L.place(MAPS[2]), s = P.spots['almacen.mostrador'], front = P.slots.filter(v => v.shop === 'almacen' && v.kind === 'mostrador'); assert.ok(front.length > 1); assert.ok(front.every(v => v.at[1] > s.at[1] + .4)); assert.equal(P.within(...s.at, s.y + .5).id, 'almacen'); assert.ok(s.y < .5); });
test('en tierra fría hay pinos, y siguen sirviendo para sacar leña', () => { const P = L.place(MAPS[0]); assert.ok(MAPS[0].things.filter(t => t.kind === 'tree').every(t => t.tipo === 'pino')); assert.ok(P.works.some(w => w.kind === 'tree')); });
