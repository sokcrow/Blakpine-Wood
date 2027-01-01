'use strict';
// El caballo no se tuerce: cada articulación dobla solo hacia su lado, ninguna pata gira sobre su eje,
// no hay saltos entre cuadros, y los cascos ni se hunden ni patinan. MIDE=1 imprime lo medido.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const D = '../juego/mundo/', T = require(D + 'fh-mundo-transporte'), C = require(D + 'fh-mundo-cosas'), THREE = require('../juego/assets/vendor/three.min'), deg = 180 / Math.PI;
const ctx = vm.createContext({THREE, console, ArrayBuffer, Uint8Array, TextDecoder, TextEncoder, Promise});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../juego/assets/vendor/GLTFLoader.js'), 'utf8'), ctx);
const file = fs.readFileSync(path.join(__dirname, '../forest-horror/biblioteca/modelos_glb/caballo.glb')), buf = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
const load = () => new Promise((ok, no) => new THREE.GLTFLoader().parse(buf.slice(0), '', ok, no));
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
async function horse({slope = 0, tilt = 0, seed = 'moro', saddle = true, tiro = false} = {}) {
  const ground = (x, z) => z * slope + x * tilt, n = new THREE.Vector3(-tilt, 1, -slope).normalize(), view = {model: () => new THREE.Group(), state: {shadows: true}};
  const rig = T.buildHorse(view, C, {saddle, floorAt: (x, z) => ({y: ground(x, z), n: n.toArray()})}); rig.seed = seed; rig.tiro = tiro; assert.ok(T.attachHorseGLB(rig, await load(), false)); return {rig, ground};
}
/* Lo que se mide en cada cuadro, todo respecto al cuerpo del caballo:
 * doblez de cada articulación con signo (positivo: hacia atrás), giro del hueso sobre su propio eje y qué tanto se sale de su plano. */
function measure({rig, ground}, last, dt) {
  const inv = rig.node.getWorldQuaternion(Q()).invert(), out = {bend: {}, twist: 0, aside: 0, jump: 0, sunk: 0, slip: 0, over: 0, feet: []};
  for (const f of rig.glb.ik.feet) {
    const p = f.chain.map(b => b.getWorldPosition(V()).applyQuaternion(inv)), q = f.chain.map(b => inv.clone().multiply(b.getWorldQuaternion(Q()))), dir = [0, 1, 2].map(i => p[i + 1].clone().sub(p[i]).normalize()), ang = dir.map(d => Math.atan2(-d.z, -d.y)), name = f.front ? ['codo', 'rodilla'] : ['babilla', 'corvejon'];
    const turn = a => Math.atan2(Math.sin(a), Math.cos(a)) * deg;
    name.forEach((n, i) => { const v = turn(ang[i + 1] - ang[i]), o = out.bend[n] ||= [999, -999]; o[0] = Math.min(o[0], v); o[1] = Math.max(o[1], v); });
    const toe = new THREE.Vector3(0, 0, 1).applyQuaternion(q[3]), pitch = Math.atan2(-toe.y, toe.z), pastern = turn(pitch - ang[2]), o = out.bend.menudillo ||= [999, -999]; o[0] = Math.min(o[0], pastern); o[1] = Math.max(o[1], pastern);
    q.forEach((r, i) => { const side = new THREE.Vector3(1, 0, 0).applyQuaternion(r); out.twist = Math.max(out.twist, Math.abs(Math.atan2(side.z, side.x)) * deg); if (i < 3) out.aside = Math.max(out.aside, Math.abs(Math.asin(dir[i].x)) * deg); });
    const sole = f.foot.localToWorld(f.soleLocal.clone()); out.sunk = Math.max(out.sunk, ground(sole.x, sole.z) - sole.y); out.over = Math.max(out.over, f.foot.getWorldPosition(V()).distanceTo(f.target)); const e = {sole, q, on: f.stance}; out.feet.push(e);
    const w = last?.feet[f.index]; if (w) { q.forEach((r, i) => { const j = 2 * Math.acos(Math.min(1, Math.abs(r.dot(w.q[i])))) * deg / dt / 60; if (j > out.jump) { out.jump = j; out.where = f.chain[i].name; } }); if (w.on && e.on) out.slip = Math.max(out.slip, Math.hypot(sole.x - w.sole.x, sole.z - w.sole.z)); }
  }
  return out;
}
const LIMIT = {codo: [-85, 0], rodilla: [5, 125], babilla: [30, 115], corvejon: [-110, -10], menudillo: [-75, 75]};
function watch(h, run, {seconds = 8, label = ''} = {}) {
  const dt = 1 / 60, all = {bend: {}, twist: 0, aside: 0, jump: 0, sunk: 0, slip: 0, over: 0}; let last = null; for (let i = 0; i < seconds * 60; i++) {
    run(i * dt, dt); const m = measure(h, last, dt); last = m; if (i < 2) continue; for (const k of ['twist', 'aside', 'jump', 'sunk', 'slip', 'over']) { if (m[k] > all[k]) { all[k] = m[k]; if (k === 'jump') all.when = `${(i * dt).toFixed(2)} ${m.where} ${h.rig.glb.doing}`; } }
    for (const k in m.bend) { const o = all.bend[k] ||= [999, -999]; o[0] = Math.min(o[0], m.bend[k][0]); o[1] = Math.max(o[1], m.bend[k][1]); }
  }
  if (process.env.MIDE) console.log(label.padEnd(20), Object.entries(all.bend).map(([k, v]) => k + ' ' + v.map(Math.round).join('/')).join('  '), ' giro', all.twist.toFixed(1), 'lado', all.aside.toFixed(1), 'salto', all.jump.toFixed(1), all.when, 'hunde', (all.sunk * 100).toFixed(1), 'patina', (all.slip * 100).toFixed(2), 'error', (all.over * 100).toFixed(1));
  return all;
}
function sane(a, label, {slip = .002} = {}) {
  for (const k in LIMIT) { assert.ok(a.bend[k][0] >= LIMIT[k][0], `${label}: ${k} se dobla al revés (${a.bend[k][0].toFixed(1)})`); assert.ok(a.bend[k][1] <= LIMIT[k][1], `${label}: ${k} se dobla de más (${a.bend[k][1].toFixed(1)})`); }
  assert.ok(a.twist < 12, `${label}: una pata gira sobre su eje ${a.twist.toFixed(1)}°`); assert.ok(a.aside < 17, `${label}: una pata se abre ${a.aside.toFixed(1)}°`);
  assert.ok(a.jump < 20, `${label}: salto de ${a.jump.toFixed(1)}° en un cuadro, en ${a.when}`); assert.ok(a.sunk < .012, `${label}: casco hundido ${(a.sunk * 100).toFixed(1)} cm`); assert.ok(a.slip < slip, `${label}: casco patina ${(a.slip * 100).toFixed(2)} cm por cuadro`); assert.ok(a.over < .01, `${label}: la pata no llega ${(a.over * 100).toFixed(1)} cm`);
}
const moving = (h, pos, plan) => (t, dt) => { const [v, w] = plan(t); pos.yaw += w * dt; pos.x += Math.sin(pos.yaw) * v * dt; pos.z += Math.cos(pos.yaw) * v * dt; pos.y = h.ground(pos.x, pos.z); T.poseRig(h.rig, pos, pos.y, dt); };
const LANDS = [['plano', {}], ['cuesta', {slope: .16}], ['ladera', {tilt: .12}]];

for (const [land, o] of LANDS) test(`parado en ${land}: cada animación y su entrada y salida`, async () => {
  const h = await horse(o), pos = {x: 0, z: 0, yaw: 0, ridden: false}; for (const name of h.rig.glb.names) { h.rig.glb.play('Idle'); moving(h, pos, () => [0, 0])(0, .6); let asked = false; const a = watch(h, (t, dt) => { if (t > .4 && !asked) { h.rig.glb.play(name); asked = true; } if (t > 5.2 && asked !== 2) { h.rig.glb.play('Idle'); asked = 2; } moving(h, pos, () => [0, 0])(t, dt); }, {seconds: 7, label: land + ' ' + name}); sane(a, land + ' ' + name); }
});
for (const [land, o] of LANDS) test(`andando en ${land}: paso, trote, galope, arrancar, frenar, girar y reversa`, async () => {
  const PLANS = {paso: t => [1.65 * Math.min(1, t * 2), 0], trote: t => [Math.min(3.25, t * 3.4), 0], galope: t => [Math.min(5.5, t * 3.4), 0], frenar: t => [t < 3 ? Math.min(5.5, t * 3.4) : Math.max(0, 5.5 - (t - 3) * 7), 0], vuelta: t => [1.65, .9], 'vuelta al trote': t => [3.25, Math.sin(t) * 1.3], 'girar parado': t => [0, t < 3 ? 1.1 : -.8], reversa: t => [-1.1 * Math.min(1, t * 2), 0], 'parar y seguir': t => [Math.sin(t * 1.1) > 0 ? 1.65 : 0, 0]};
  for (const k in PLANS) { const h = await horse(o), a = watch(h, moving(h, {x: 0, z: 0, yaw: 0, ridden: true}, PLANS[k]), {seconds: 7, label: land + ' ' + k}); sane(a, land + ' ' + k); }
});
test('jalando el arado: paso lento, vuelta amplia y arnés puesto', async () => {
  const h = await horse({saddle: false, tiro: true}), a = watch(h, moving(h, {x: 0, z: 0, yaw: 0}, t => [t > 6 ? 0 : .85, t > 3 && t < 6 ? .35 : 0]), {seconds: 9, label: 'arado'}); sane(a, 'arado');
  assert.equal(h.rig.glb.node('Arnes').visible, true); assert.equal(h.rig.glb.node('Silla').visible, false); const k = T.hitch(h.rig); assert.ok(k.tiro.flat().every(Number.isFinite)); assert.ok(Math.abs(k.tiro[0][1] - k.tiro[1][1]) < .08);
});
test('dos caballos no van a la par, y nadie repite lo mismo dos veces seguidas', () => {
  const run = id => { const t = T.temper(id), seen = []; let was = null; for (let i = 0; i < 60 * 180; i++) { t.step(1 / 60, {near: 99, food: true}); const now = t.act || t.pose; if (now !== was) seen.push([i, now]); was = now; if (t.act && i % 150 === 0) t.act = null; } return seen; };
  const a = run('moro'), b = run('montura-puerto'); assert.notDeepEqual(a, b); assert.ok(new Set(a.map(x => x[1])).size >= 6, 'hace de todo'); const acts = a.map(x => x[1]).filter(n => !/Idle|Eat|Rest/.test(n)); assert.ok(acts.every((n, i) => !i || n !== acts[i - 1]));
  const t = T.temper('x'); for (let i = 0; i < 60 * 60; i++) { t.step(1 / 60, {near: 99, food: true, ridden: true}); assert.ok(!/Eat|Rest/.test(t.pose), 'montado no come ni dormita'); if (t.act && i % 150 === 0) t.act = null; }
});
