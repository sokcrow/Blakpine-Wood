'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), T = require('../juego/mundo/fh-mundo-trapo.js');
const POSE = {cadera: [0, 1, 0], pecho: [0, 1.45, 0], cabeza: [0, 1.75, 0], hL: [.18, 1.4, 0], cL: [.22, 1.12, 0], mL: [.24, .85, 0], hR: [-.18, 1.4, 0], cR: [-.22, 1.12, 0], mR: [-.24, .85, 0], iL: [.1, .95, 0], rL: [.1, .52, 0], pL: [.1, .08, 0], iR: [-.1, .95, 0], rR: [-.1, .52, 0], pR: [-.1, .08, 0]};
const fall = (opt) => { const r = T.create(POSE, () => 0, opt); for (let i = 0; i < 400; i++) r.step(1 / 60); return r; };
test('cae al suelo sin hundirse ni estirarse', () => {
  const r = fall({from: [0, 0, 1]}), P = r.points; for (const k in P) assert.ok(P[k].p[1] >= 0 && P[k].p[1] < .6, k); const d = (a, b) => Math.hypot(...P[a].p.map((v, i) => v - P[b].p[i])); assert.ok(Math.abs(d('iL', 'rL') - .43) < .05); assert.ok(r.asleep);
});
test('no atraviesa una pared', () => {
  // pared en z = -0.5; lo empujan hacia ella (from +z = el golpe viene de adelante)
  const ray = (o, d, l) => { if (d[2] >= 0 || o[2] < -.5) return null; const k = (-.5 - o[2]) / d[2]; return k <= l ? o.map((v, i) => v + d[i] * k) : null; };
  const r = fall({from: [0, 0, 1], ray}); for (const k in r.points) assert.ok(r.points[k].p[2] >= -.5, k + ' ' + r.points[k].p[2]);
});
