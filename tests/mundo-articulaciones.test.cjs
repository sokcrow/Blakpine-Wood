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
  const w = Paso.walker(space, Paso.traits({str: 16, dex: 12, height: b.height, girth: b.girth}), {at: [0, 0, 0]}), ik = Cuerpo.create(b, space, {height: b.height}), {slot, home, now, parent} = b.rig, q = n => [0, 1, 2, 3].map(i => now[slot[n] * 4 + i]), out = {wrist: 0, turn: 0, elbow: 0, knee: 0, jump: 0}; b.play('Reposo'); let prev = null;
  const spin = (r, axis) => { let a = 2 * Math.atan2(r[0] * axis[0] + r[1] * axis[1] + r[2] * axis[2], r[3]); a = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(a) * DEG; }, bend = (r, a, b2) => Math.acos(Math.max(-1, Math.min(1, rot(r, a).reduce((t, v, i) => t + v * b2[i], 0)))) * DEG;
  for (let t = 0; t < secs; t += 1 / 30) {
    w.step(1 / 30, input(t, w)); each(t, w); const pick = Actors.choose({speed: w.mode === 'ground' ? w.speed : w.script?.v || 0, armed: true}); b.play(pick.clip); ik.set(w, [w.pos[0], w.pos[1] - w.lift, w.pos[2]], w.yaw, 1 / 30); b.step(1 / 30, pick.rate); assert.ok(now.every(Number.isFinite));
    const all = {}; for (const s of ['L', 'R']) { { const v = spin(q('Hand' + s), unit(home[slot['Hand' + s]])); out.turn = Math.max(out.turn, v); out.wrist = Math.max(out.wrist, b.giro?.has(s) ? v / 3 : v); } out.elbow = Math.max(out.elbow, bend(q('Forearm' + s), unit(home[slot['Hand' + s]]), unit(home[slot['Forearm' + s]]))); out.knee = Math.max(out.knee, bend(q('Shin' + s), unit(home[slot['Foot' + s]]), unit(home[slot['Shin' + s]]))); for (const n of ['UpperArm', 'Forearm', 'Thigh', 'Shin']) all[n + s] = b.bones[slot[n + s]].quaternion.toArray(); }
    if (prev && t > .3) for (const n in all) out.jump = Math.max(out.jump, 2 * Math.acos(Math.min(1, Math.abs(all[n].reduce((a, v, i) => a + v * prev[n][i], 0)))) * DEG); prev = all;
  }
  ik.detach(); return out;
}
for (const [name, profile] of Object.entries(PEOPLE)) test(`${name}: trabajar y cargar no tuerce las muñecas ni dobla de más los codos`, () => {
  const b = person(profile); for (const work of ['barre', 'palea', 'lena', 'siembra', 'templa', 'ofrece']) { const r = worst(b, 4, {each: (t, w) => { w.work = t > .3 ? work : null; w.tool = O.MOVES[work]?.tool || null; }}); assert.ok(r.wrist < 32, `${work}: muñeca ${r.wrist.toFixed(0)}`); assert.ok(r.turn < 92, `${work}: giro ${r.turn.toFixed(0)}`); assert.ok(r.elbow < 153, `${work}: codo ${r.elbow.toFixed(0)}`); }
  b.dispose();
});
test('al pasar una barda la rodilla no da la vuelta y nada brinca de un cuadro al otro', () => {
  for (const name of ['adulta', 'goliat']) { const b = person(PEOPLE[name]), space = F.space({ground: () => ({y: 0, n: [0, 1, 0]})}); space.add([F.box(0, 0, 3, 6, .8, .3)]); let over = false; const r = worst(b, 4, {space, input: (t, w) => w.pos[2] < 6 ? {x: 0, z: 1} : {}, each: (t, w) => { over ||= w.script?.kind === 'pasar'; }}); assert.ok(over); assert.ok(r.knee < 153, 'rodilla ' + r.knee); assert.ok(r.jump < 95, 'salto ' + r.jump); b.dispose(); }
});

test('la mano da media vuelta sin estrangular el antebrazo: el giro se reparte del codo a la muñeca', () => {
  for (const name of ['adulta', 'enano']) {
    const b = person(PEOPLE[name]), ik = Cuerpo.create(b, F.space({ground: () => ({y: 0, n: [0, 1, 0]})}), {height: b.height}), {slot, home, parent} = b.rig, M = b.meshes[0], sk = M.skeleton, G = M.geometry.attributes, J = []; home.forEach((h, i) => { J[i] = parent[i] < 0 ? [...h] : h.map((v, k) => v + J[parent[i]][k]); });
    assert.ok(b.giro?.has('L') && b.giro.has('R')); assert.equal(sk.bones.length, home.length + 6); assert.equal(sk.boneInverses.length, sk.bones.length); assert.ok(b.meshes.every(m => m.skeleton === sk), 'la tinta usa los mismos huesos');
    for (let i = 0; i < G.skinIndex.count; i++) { let t = 0; for (let k = 0; k < 4; k++) { t += G.skinWeight.array[i * 4 + k]; assert.ok(G.skinIndex.array[i * 4 + k] < sk.bones.length); } assert.ok(t > 250 && t < 260); }
    // Cuánto adelgaza la muñeca al girar la mano de un extremo al otro: la piel mezcla el antebrazo con la mano, y si giran muy distinto se junta en el eje.
    const a = J[slot.ForearmL], h = J[slot.HandL], span = h.map((v, i) => v - a[i]), len = Math.hypot(...span), d = unit(span), spin = (v, p) => rot([...d.map(x => x * Math.sin(v / 2)), Math.cos(v / 2)], p);
    const off = c => { const s = c.reduce((m, x, k) => m + x * d[k], 0); return Math.hypot(...c.map((x, k) => x - d[k] * s)); };
    const width = shared => { let low = 1; for (let v = -1.48; v <= 1.49; v += .37) for (let i = 0; i < G.skinIndex.count; i++) {
      const p = [0, 1, 2].map(k => G.position.array[i * 3 + k] - a[k]), t = p.reduce((s, x, k) => s + x * d[k], 0) / len; if (t < .8 || t > 1 || off(p) < .008) continue; const out = [0, 0, 0]; let sum = 0, hand = false;
      for (let k = 0; k < 4; k++) { const o = G.skinIndex.array[i * 4 + k], w = G.skinWeight.array[i * 4 + k] / 255; if (!w) continue; let turn; if (o === slot.HandL) { turn = v; hand = true; } else if (o === slot.ForearmL) turn = 0; else if (o >= home.length && o < home.length + 3) turn = shared ? v * (o - home.length + 1) / 3 : 0; else { sum = 0; break; } spin(turn, p).forEach((x, n) => { out[n] += x * w; }); sum += w; }
      if (sum > .98 && hand) low = Math.min(low, off(out) / off(p)); } return low; };
    const now = width(true), before = width(false); assert.ok(now > .93, `${name}: la muñeca se adelgaza a ${now.toFixed(2)}`); assert.ok(before < .85, `${name}: antes ${before.toFixed(2)}`); ik.detach(); b.dispose();
  }
});

/* La tarjeta gráfica suma los cuatro pesos de cada punto; la Vista sencilla (fh-soft-renderer) para en el primer peso vacío. Las dos deben dar el mismo cuerpo. */
const GENTE = {...PEOPLE, niña: {beingId: 'commoner', seed: 'n2', age: 'nina'}, mediano: {speciesId: 'halfling', seed: 'm1'}, kobold: {beingId: 'kobold', seed: 'k'}, orco: {speciesId: 'half-orc', seed: 'o1'}, draconido: {speciesId: 'dragonborn', seed: 'd1'}, guardia: {beingId: 'guard', seed: 'g'}, caballero: {beingId: 'knight', seed: 'c'}, mago: {beingId: 'mage', seed: 'm'}, cura: {beingId: 'priest', seed: 'p'}, bandido: {beingId: 'bandit', seed: 'b'}, abrigada: {beingId: 'commoner', seed: 'a3'}};
function puntos(b, geo, first) {
  const mesh = b.meshes[0], G = geo.attributes; b.group.updateMatrixWorld(true); mesh.skeleton.update(); const B = mesh.skeleton.boneMatrices, P = G.position.array, I = G.skinIndex.array, W = G.skinWeight.array, out = new Float32Array(P.length), inv = mesh.matrixWorld.clone(); inv.invert ? inv.invert() : inv.getInverse(mesh.matrixWorld); const e = inv.elements;
  for (let v = 0; v < P.length / 3; v++) { let x = 0, y = 0, z = 0; for (let k = v * 4; k < v * 4 + 4; k++) { const q = W[k] / 255; if (!q) { if (first) break; continue; } const a = I[k] * 16, p = P[v * 3], r = P[v * 3 + 1], s = P[v * 3 + 2]; x += q * (B[a] * p + B[a + 4] * r + B[a + 8] * s + B[a + 12]); y += q * (B[a + 1] * p + B[a + 5] * r + B[a + 9] * s + B[a + 13]); z += q * (B[a + 2] * p + B[a + 6] * r + B[a + 10] * s + B[a + 14]); } out[v * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[v * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[v * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
  return out;
}
test('ningún punto de la piel o la ropa se sale del cuerpo, ni en 3D ni en la Vista sencilla, de cerca y de lejos', () => {
  const Gentio = require('../juego/mundo/fh-mundo-gentio.js'), space = F.space({ground: () => ({y: 0, n: [0, 1, 0]})});
  for (const [name, profile] of Object.entries(GENTE)) {
    const b = person(profile), tall = b.height / b.rig.scale, w = Paso.walker(space, Paso.traits({str: 16, dex: 12, height: b.height, girth: b.girth}), {at: [0, 0, 0]}), before = b.meshes[0].geometry.attributes.skinIndex.array.slice(), weight = b.meshes[0].geometry.attributes.skinWeight.array.slice(), ik = Cuerpo.create(b, space, {height: b.height}); b.play('Reposo');
    // El motor trae unos pocos puntos con un peso de 1/255 después de un hueco: no se notan.
    const geos = new Set(b.meshes.map(m => m.geometry)); for (const g of b.far?.geos || []) geos.add(g);
    for (const g of geos) { const W = g.attributes.skinWeight.array; for (let i = 0; i < W.length; i += 4) for (let k = 1; k < 4; k++) assert.ok(W[i + k] < 3 || W[i + k - 1], `${name}: peso vacío en medio, punto ${i / 4}`); }
    for (let t = 0; t < 3; t += 1 / 30) {
      w.tool = 'pala'; w.work = t > .3 ? 'palea' : null; w.step(1 / 30, {}); ik.set(w, w.pos, w.yaw, 1 / 30); b.step(1 / 30, 1); if (Math.round(t * 30) % 15) continue;
      for (const g of geos) { const full = puntos(b, g, false), soft = puntos(b, g, true); for (let i = 0; i < full.length; i++) assert.ok(Math.abs(full[i] - soft[i]) < .01 * tall, `${name}: la Vista sencilla pone el punto ${i / 3 | 0} en otro lado`); }
      // Contra la piel sin reparto: a lo más se mueve lo ancho de un brazo con su manga.
      const g = b.meshes[0].geometry, now = puntos(b, g, false), old = puntos(b, {attributes: {position: g.attributes.position, skinIndex: {array: before}, skinWeight: {array: weight}}}, false); for (let v = 0; v < now.length / 3; v++) { const d = Math.hypot(now[v * 3] - old[v * 3], now[v * 3 + 1] - old[v * 3 + 1], now[v * 3 + 2] - old[v * 3 + 2]); assert.ok(d < .16 * tall, `${name}: el punto ${v} se aleja ${d.toFixed(2)}`); }
    }
    ik.detach(); b.dispose();
  }
});
test('el escudo chico cuelga pegado a la cadera aunque el antebrazo tenga sus huesos de giro', () => {
  const Mochila = require('../juego/mundo/fh-mundo-mochila.js'), space = F.space({ground: () => ({y: 0, n: [0, 1, 0]})});
  for (const [name, profile] of Object.entries(GENTE)) for (const small of [true, false]) {
    const b = person(profile), hang = () => { const o = {group: new THREE.Group()}; o.group.add(new THREE.Mesh(new THREE.BoxGeometry(.34, .34, .06))); Mochila.sling(THREE, b, o, {small}); const p = o.group.position.clone(); o.group.parent.remove(o.group); return p; };
    const before = hang(), ik = Cuerpo.create(b, space, {height: b.height}), after = hang(); assert.ok(before.distanceTo(after) * b.rig.scale < .005, `${name}: se separa ${(before.distanceTo(after) * b.rig.scale * 100).toFixed(1)} cm`); ik.detach(); b.dispose();
  }
});
