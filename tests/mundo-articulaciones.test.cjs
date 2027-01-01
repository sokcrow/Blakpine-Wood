'use strict';
// Brazos y piernas que no se tuercen: se corre el cuerpo de verdad y se miden sus articulaciones cuadro por cuadro.
const test = require('node:test'), assert = require('node:assert/strict');
const THREE = require('../juego/assets/vendor/three.min.js'), Actors = require('../juego/rules/dnd/fh-dnd-actors.js'), Cuerpo = require('../juego/mundo/fh-mundo-cuerpo.js'), F = require('../juego/mundo/fh-mundo-forma.js'), Paso = require('../juego/mundo/fh-mundo-paso.js'), O = require('../juego/mundo/fh-mundo-oficios.js');
globalThis.document = {}; globalThis.Path2D = class { constructor() { return new Proxy(this, {get: () => () => {}}); } };
require('../juego/personajes/fh-personajes.js'); globalThis.FHPersonajesFuente();
const noop = new Proxy(() => {}, {get: () => () => {}}), ctx = new Proxy({}, {get: (o, k) => o[k] ?? (() => noop)}), motor = globalThis.FHPersonajes.create({makeCanvas: size => ({width: size, height: size, getContext: () => ctx})});
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], rot = (q, v) => { const t = cross(q, v).map(x => x * 2), c = cross(q, t); return v.map((x, i) => x + t[i] * q[3] + c[i]); }, unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, DEG = 180 / Math.PI;
const PEOPLE = {adulta: {beingId: 'commoner', seed: 'commoner'}, niño: {beingId: 'commoner', seed: 'n1', age: 'nino'}, enano: {speciesId: 'dwarf', seed: 'e1'}, goliat: {speciesId: 'goliath', seed: 'g1'}};
function person(profile) { const b = Actors.body(THREE, motor.actor(profile.beingId || 'x' + profile.seed, {profile, size: 32, clips: ['Reposo', 'Caminar', 'Correr']})); b.girth = Cuerpo.girth(b); return b; }
// Corre un rato y devuelve lo peor que se vio: giro de muñeca, codo y rodilla (grados) y el mayor salto de un hueso entre dos cuadros de 1/30.
function worst(b, secs, {space = F.space({ground: () => ({y: 0, n: [0, 1, 0]})}), input = () => ({}), each = () => {}} = {}) {
  const w = Paso.walker(space, Paso.traits({str: 16, dex: 12, height: b.height, girth: b.girth}), {at: [0, 0, 0]}), ik = Cuerpo.create(b, space, {height: b.height}), {slot, home, now, parent} = b.rig, q = n => [0, 1, 2, 3].map(i => now[slot[n] * 4 + i]), out = {wrist: 0, elbow: 0, knee: 0, jump: 0}; b.play('Reposo'); let prev = null;
  const spin = (r, axis) => { let a = 2 * Math.atan2(r[0] * axis[0] + r[1] * axis[1] + r[2] * axis[2], r[3]); a = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(a) * DEG; }, bend = (r, a, b2) => Math.acos(Math.max(-1, Math.min(1, rot(r, a).reduce((t, v, i) => t + v * b2[i], 0)))) * DEG;
  for (let t = 0; t < secs; t += 1 / 30) {
    w.step(1 / 30, input(t, w)); each(t, w); const pick = Actors.choose({speed: w.mode === 'ground' ? w.speed : w.script?.v || 0, armed: true}); b.play(pick.clip); ik.set(w, [w.pos[0], w.pos[1] - w.lift, w.pos[2]], w.yaw, 1 / 30); b.step(1 / 30, pick.rate); assert.ok(now.every(Number.isFinite));
    const all = {}; for (const s of ['L', 'R']) { out.wrist = Math.max(out.wrist, spin(q('Hand' + s), unit(home[slot['Hand' + s]]))); out.elbow = Math.max(out.elbow, bend(q('Forearm' + s), unit(home[slot['Hand' + s]]), unit(home[slot['Forearm' + s]]))); out.knee = Math.max(out.knee, bend(q('Shin' + s), unit(home[slot['Foot' + s]]), unit(home[slot['Shin' + s]]))); for (const n of ['UpperArm', 'Forearm', 'Thigh', 'Shin']) all[n + s] = b.bones[slot[n + s]].quaternion.toArray(); }
    if (prev && t > .3) for (const n in all) out.jump = Math.max(out.jump, 2 * Math.acos(Math.min(1, Math.abs(all[n].reduce((a, v, i) => a + v * prev[n][i], 0)))) * DEG); prev = all;
  }
  ik.detach(); return out;
}
for (const [name, profile] of Object.entries(PEOPLE)) test(`${name}: trabajar y cargar no tuerce las muñecas ni dobla de más los codos`, () => {
  const b = person(profile); for (const work of ['barre', 'palea', 'lena', 'siembra', 'templa', 'ofrece']) { const r = worst(b, 4, {each: (t, w) => { w.work = t > .3 ? work : null; w.tool = O.MOVES[work]?.tool || null; }}); assert.ok(r.wrist < 60, `${work}: muñeca ${r.wrist.toFixed(0)}`); assert.ok(r.elbow < 153, `${work}: codo ${r.elbow.toFixed(0)}`); }
  b.dispose();
});
test('al pasar una barda la rodilla no da la vuelta y nada brinca de un cuadro al otro', () => {
  for (const name of ['adulta', 'goliat']) { const b = person(PEOPLE[name]), space = F.space({ground: () => ({y: 0, n: [0, 1, 0]})}); space.add([F.box(0, 0, 3, 6, .8, .3)]); let over = false; const r = worst(b, 4, {space, input: (t, w) => w.pos[2] < 6 ? {x: 0, z: 1} : {}, each: (t, w) => { over ||= w.script?.kind === 'pasar'; }}); assert.ok(over); assert.ok(r.knee < 153, 'rodilla ' + r.knee); assert.ok(r.jump < 95, 'salto ' + r.jump); b.dispose(); }
});
