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
test('el cuerpo va parejo: ningún casco le da tirones al pisar ni al despegar, y al galope sí se mece', async () => {
  for (const [name, v] of [['paso', 1.65], ['trote', 3.25], ['galope', 5.5]]) {
    const h = await horse(), go = moving(h, {x: 0, z: 0, yaw: 0, ridden: true}, () => [v, 0]), y = []; for (let i = 0; i < 270; i++) { go(i / 60, 1 / 60); if (i > 200) y.push(h.rig.glb.node('Spine').getWorldPosition(V()).y * 100); }
    const d = y.slice(1).map((q, i) => q - y[i]), pull = Math.max(...d.slice(1).map((q, i) => Math.abs(q - d[i]))), sway = Math.max(...y) - Math.min(...y); if (process.env.MIDE) console.log(name, 'tirón', pull.toFixed(2), 'mece', sway.toFixed(1));
    assert.ok(pull < 1.2, `${name}: tirón de ${pull.toFixed(1)} cm`); if (name === 'galope') assert.ok(sway > 6, 'galope tieso');
  }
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

/* El jinete: el personaje de verdad sobre el caballo de verdad, en el orden en que los mueve el juego. Rodillas hacia adelante y afuera,
 * codos hacia abajo y atrás, nada gira sobre su eje ni brinca, asiento sobre la silla, pies a la altura del estribo y manos cerca de la cruz. */
function shop() {
  const A = require('../juego/rules/dnd/fh-dnd-actors.js'), S = require(D + 'fh-mundo-funda'), Bulk = require(D + 'fh-mundo-bulto'), had = globalThis.document; globalThis.document = {createElement: () => ({getContext: () => ({})})};
  (0, eval)(fs.readFileSync(path.join(__dirname, '../juego/personajes/fh-personajes.js'), 'utf8')); globalThis.FHPersonajesFuente(); globalThis.document = had; globalThis.Path2D = class { addPath() {} };
  const paint = new Proxy({}, {get: (t, k) => k in t ? t[k] : k === 'getImageData' ? () => ({data: new Uint8ClampedArray(64 * 64 * 4)}) : () => ({addColorStop() {}}), set: (t, k, v) => { t[k] = v; return true; }}), F = globalThis.FHPersonajes.create({makeCanvas: s => ({width: s, height: s, getContext: () => paint})});
  return speciesId => { const data = F.actor(speciesId, {profile: {seed: 'Montura-' + speciesId, classId: 'fighter', speciesId, weaponId: 'longsword'}, size: 64, clips: ['Reposo']}), b = A.body(THREE, data); b.sheath = S.fit(data); b.bulk = Bulk; if (b.sheath) b.scabbard = S.wear(THREE, b, b.sheath); return b; };
}
const body = shop(), F = require(D + 'fh-mundo-forma'), M = require(D + 'fh-mundo-paso'), R = require(D + 'fh-mundo-montura'), B = require(D + 'fh-mundo-cuerpo');
async function ridden(species, {slope = 0, tilt = 0} = {}) {
  const ground = (x, z) => z * slope + x * tilt, n = new THREE.Vector3(-tilt, 1, -slope).normalize().toArray(), space = F.space({ground: (x, z) => ({y: ground(x, z), n})}); space.water = () => -100; space.flow = () => [0, 0]; space.seats = [];
  const h = {x: 0, z: 0, y: 0, yaw: 0, id: 'caballo', rideable: true}; h.solids = [R.solid(h)]; space.add(h.solids); const b = body(species), w = M.walker(space, M.traits({height: b.height, bound: 400}), {at: [1, ground(1, 0), 0]}); space.bodies = () => [w];
  if (b.sheath) w.armed = {side: b.sheath.side, two: b.sheath.two, focus: b.sheath.focus, time: b.sheath.time};
  const r = R.create({space, bound: 400, animals: [h]}), limbs = B.create(b, space, {height: b.height}), {rig} = await horse({slope, tilt}); b.play('Reposo'); let last = null, t = 0;
  const all = {knee: [999, -999], out: 999, elbow: [999, -999], drop: -999, jump: 0, seat: 0, foot: 0, rein: 0, strap: [9, 0], twists: {}}, at = n => new THREE.Vector3(...limbs.where(n));
  function step(input = {}) {
    const dt = 1 / 60; r.update(w, dt, input); T.poseRig(rig, {...h, yaw: h.yaw}, h.y, dt); if (r.current) r.pose(w, rig.glb.bodyBob, T.saddle(rig)); limbs.set(w, w.pos, w.yaw, dt); b.step(dt); t += dt; if (!r.current) return; if (w.mount?.blend > .6) T.reins(rig, [limbs.where('HandR'), limbs.where('HandL')], [limbs.where('FootR'), limbs.where('FootL')]);
    const inv = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -w.yaw), now = {}; for (const s of ['L', 'R']) {
      const m = s === 'L' ? 1 : -1, dir = (a, b) => at(b).sub(at(a)).normalize().applyQuaternion(inv), th = dir('Thigh' + s, 'Shin' + s), sh = dir('Shin' + s, 'Foot' + s), up = dir('UpperArm' + s, 'Forearm' + s), fo = dir('Forearm' + s, 'Hand' + s); Object.assign(now, {['muslo' + s]: th, ['canilla' + s]: sh, ['brazo' + s]: up, ['antebrazo' + s]: fo});
      const knee = th.angleTo(sh) * deg, elbow = up.angleTo(fo) * deg, kp = th.clone().sub(sh), ep = up.clone().sub(fo); all.knee = [Math.min(all.knee[0], knee), Math.max(all.knee[1], knee)]; all.elbow = [Math.min(all.elbow[0], elbow), Math.max(all.elbow[1], elbow)];
      if (w.mount.blend > .95) { all.out = Math.min(all.out, knee > 12 ? kp.z : 9); all.drop = Math.max(all.drop, elbow > 12 ? ep.y : -9);
        const sad = rig.glb.node('Spine'), loop = rig.stirrups.find(o => o.side === m).loop.getWorldPosition(V()); all.foot = Math.max(all.foot, loop.distanceTo(at('Foot' + s)));
        const strap = rig.stirrups.find(o => o.side === m).strap; all.strap = [Math.min(all.strap[0], strap.scale.z), Math.max(all.strap[1], strap.scale.z)];
        const p = sad.worldToLocal(at('Hips')); all.hips ||= p.clone(); all.seat = Math.max(all.seat, p.distanceTo(all.hips) * rig.glb.scene.getWorldScale(V()).x); all.rein = Math.max(all.rein, at('Hand' + s).distanceTo(rig.glb.node(s === 'L' ? 'BocadoL' : 'BocadoR').getWorldPosition(V()))); }
    }
    // Giro de cada hueso sobre su propio eje, contra la postura de dibujo.
    if (w.mount.blend > .95) for (const s of ['L', 'R']) for (const [n, m] of [['Thigh', 'Shin'], ['Shin', 'Foot'], ['UpperArm', 'Forearm'], ['Forearm', 'Hand']]) { const i = b.rig.slot[n + s] * 4, q = b.rig.now, d = new THREE.Vector3(...b.rig.home[b.rig.slot[m + s]]).normalize(), g = Math.abs(2 * Math.atan2(q[i] * d.x + q[i + 1] * d.y + q[i + 2] * d.z, q[i + 3]) * deg), v = Math.min(g, 360 - g); const o = all.twists; o[n] = Math.max(o[n] || 0, v); }
    if (last) for (const k in now) { const a = now[k].angleTo(last[k]) * deg; if (a > all.jump) { all.jump = a; all.when = t.toFixed(2) + ' ' + k + ' ' + r.current.phase; } } last = now;
  }
  return {r, w, h, rig, limbs, all, step, b};
}
for (const species of ['human', 'halfling']) for (const [land, o] of LANDS) test(`jinete ${species} en ${land}: sube, anda a los tres aires, gira y baja sin torcer brazos ni piernas`, async () => {
  const q = await ridden(species, o), a = q.all; assert.ok(q.r.start(q.w)); for (let i = 0; i < 60 * 12; i++) { const t = i / 60, turn = t > 7.5 ? (t - 7.5) * .6 : 0; if (i === 245 || i === 395) q.r.change(); q.step(t > 1.5 && t < 10 ? {x: Math.sin(turn), z: Math.cos(turn)} : {}); }
  assert.ok(q.r.stop(q.w).ok); for (let i = 0; i < 66; i++) q.step(); assert.equal(q.w.mode, 'ground'); if (process.env.MIDE) console.log(species, land, JSON.stringify({...a, hips: undefined}));
  assert.ok(a.knee[1] < 125, 'rodilla doblada de más ' + a.knee[1]); assert.ok(a.out > .1, 'rodilla hacia atrás'); assert.ok(a.elbow[1] < 125, 'codo doblado de más ' + a.elbow[1]); assert.ok(a.drop < 0, 'codo hacia arriba'); assert.ok(a.jump < 30, `salto de ${a.jump.toFixed(1)}° en ${a.when}`);
  for (const [n, top] of Object.entries({Thigh: 50, Shin: 5, UpperArm: 60, Forearm: 30})) assert.ok(a.twists[n] < top, `${n} gira sobre su eje ${a.twists[n].toFixed(1)}°`);
  assert.ok(a.seat < .06, 'se despega de la silla ' + a.seat); assert.ok(a.foot < .08, 'el pie deja el estribo ' + a.foot); assert.ok(a.strap[1] - a.strap[0] < .2, 'la correa del estribo se estira ' + a.strap);
});
