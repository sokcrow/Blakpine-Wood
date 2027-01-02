'use strict';
// Cuerpos de las criaturas de cueva: tamaño real, nada bajo el piso en ningún gesto, patas sin doblarse al revés y versión de lejos más ligera.
// node tools/bestias-test.cjs
const a = require('node:assert/strict'), path = require('node:path'), M = n => require(path.resolve(__dirname, '../juego/mundo/fh-mundo-bestias-' + n + '.js'));
const B = M('cuerpo'); M('aranas'); M('cienos'); M('cuadrupedos'); M('insectos'); M('enjambres'); M('laminas'); M('laminas2'); M('laminas3'); M('mimico'); const THREE = require('../juego/assets/vendor/three.min.js');
const report = {};
// Los puntos de todo lo que se ve, en el mundo. En Vista sencilla la piel ya viene calculada.
function points(rig) {
  const out = [], v = new THREE.Vector3(); rig.node.updateMatrixWorld(true);
  rig.node.traverseVisible(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) out.push(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray()); });
  return out;
}
const box = list => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of list) for (let k = 0; k < 3; k++) { a.ok(Number.isFinite(p[k]), 'punto roto'); lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } return {lo, hi, size: hi.map((v, k) => v - lo[k])}; };
// Lo que mide cada quien de pie: [ancho, alto, largo] mínimo y máximo, en metros. Caben en su espacio del SRD salvo alas, cola y ramas.
const SIZE = {'giant-spider': [[2.4, 3.05], [1.0, 1.35], [2.2, 3.05]], 'gelatinous-cube': [[2.9, 3.2], [2.9, 3.15], [2.9, 3.2]], 'gray-ooze': [[1.2, 1.8], [.4, 1.1], [1.2, 1.8]],
  'giant-rat': [[.3, .7], [.4, .65], [1.3, 1.75]], 'brown-bear': [[.85, 1.3], [1.35, 1.95], [2.3, 3.05]], 'black-bear': [[.55, .9], [.9, 1.35], [1.55, 2.1]],
  'giant-bat': [[2.8, 4.0], [.5, 1.9], [1.0, 2.0]], 'violet-fungus': [[1.6, 3.0], [1.4, 1.7], [1.6, 3.0]], 'otyugh': [[2.4, 4.4], [1.7, 2.5], [1.9, 3.6]],
  wolf: [[.4, .9], [1.0, 1.5], [1.6, 2.4]], 'giant-lizard': [[1.2, 2.2], [.6, 1.4], [2.8, 3.8]], 'giant-frog': [[1.0, 1.7], [.75, 1.2], [1.0, 1.7]], 'giant-wolf-spider': [[1.3, 1.9], [.5, 1.0], [1.2, 1.9]],
  'giant-fire-beetle': [[1.2, 1.6], [.6, 1.1], [1.2, 1.8]], 'giant-centipede': [[.7, 1.4], [.3, 1.1], [1.7, 2.4]], 'giant-crab': [[1.7, 2.5], [.9, 1.4], [1.2, 2.0]],
  stirge: [[.8, 1.4], [.25, .9], [.6, 1.0]], 'swarm-of-rats': [[1.0, 1.9], [.18, .45], [1.0, 1.9]], 'swarm-of-bats': [[1.0, 1.9], [.5, 1.7], [1.0, 1.9]],
  'ochre-jelly': [[2.0, 3.0], [1.0, 1.5], [1.8, 2.6]], 'black-pudding': [[2.1, 3.0], [1.1, 1.65], [2.0, 3.0]],
  'gibbering-mouther': [[1.2, 1.9], [.8, 1.25], [1.2, 1.9]], 'rust-monster': [[1.1, 1.8], [.9, 1.55], [2.2, 2.9]], chuul: [[2.4, 3.5], [1.4, 2.0], [2.5, 3.7]], xorn: [[1.6, 2.3], [1.25, 1.65], [1.2, 2.0]],
  darkmantle: [[.8, 1.5], [.5, 1.1], [.8, 1.5]], grick: [[.8, 1.7], [.8, 1.4], [1.5, 3.0]], mimic: [[.8, 1.1], [.55, .95], [.6, 1.3]], roper: [[2.2, 4.2], [2.5, 2.75], [1.6, 3.2]], cloaker: [[2.6, 3.6], [.4, 2.3], [2.4, 3.4]]};
for (const kind of B.kinds()) {
  const R = report[kind] = {}; const make = () => B.create({kind, seed: 'prueba', flat: true});
  const rig = make(); let z = 0, x = 0;
  const run = (secs, s = {}, check) => { for (let t = 0; t < secs; t += 1 / 30) { z += (s.v || 0) / 30; rig.step(1 / 30, {x, z, yaw: 0, far: s.far || 0, techo: s.techo, posado: s.posado}); check?.(t); } };
  run(1); const stand = box(points(rig)); R.mide = stand.size.map(v => +v.toFixed(2));
  SIZE[kind].forEach(([lo, hi], k) => a.ok(stand.size[k] >= lo && stand.size[k] <= hi, `${kind} mide ${R.mide}`));
  let low = 0; const floor = name => () => { const y = box(points(rig)).lo[1]; low = Math.min(low, y); a.ok(y > -.03, `${kind} ${name}: se hunde ${y.toFixed(3)}`); };
  run(2, {}, floor('quieto')); run(3, {v: 1.5}, floor('caminar'));
  if (kind === 'giant-spider') {
    // al andar: la rodilla siempre arriba de la cadera y del tobillo, y las puntas apoyadas no se quedan flotando
    run(3, {v: 1.5}, () => { for (const L of rig.parts.legs) { const w = i => new THREE.Vector3().setFromMatrixPosition(rig.parts.rig.bones[L.ids[i]].matrixWorld); const hip = w(0), knee = w(1), ankle = w(2); a.ok(knee.y > hip.y + .05 && knee.y > ankle.y + .1, 'rodilla al revés en ' + L.i); const out = Math.hypot(knee.x - x, knee.z - z); a.ok(out > Math.hypot(hip.x - x, hip.z - z), 'pata cruzada por dentro'); } });
    run(1, {}, null); for (const L of rig.parts.legs) a.ok(!L.up, 'pata en el aire estando quieta');
  }
  for (const g of ['atacar', 'golpe']) { a.equal(rig.play(g), true); a.equal(rig.doing !== null, true); run(2, {}, floor(g)); a.equal(rig.doing, 'quieto', g + ' no termina'); }
  a.ok(rig.impact > .3 && rig.impact < 1.2); a.equal(rig.strike(), true); run(2, {}, floor('atacar'));
  a.equal(rig.play('caer'), true); run(4, {}, floor('caer')); a.equal(rig.down, true); a.equal(rig.play('atacar'), false, 'ataca estando caído');
  const fallen = box(points(rig)); R.caido = fallen.size.map(v => +v.toFixed(2)); // cómo se nota que cayó, según el cuerpo
  const up = i => new THREE.Vector3(0, 1, 0).applyQuaternion(rig.parts.rig.bones[i].getWorldQuaternion(new THREE.Quaternion())).y;
  if (/spider|beetle|stirge|rust/.test(kind)) a.ok(up(0) < -.85, kind + ' no queda panza arriba');
  else if (/^giant-(rat|lizard|frog)$|bear|wolf$|xorn/.test(kind)) a.ok(up(0) < .35, kind + ' no queda de costado');
  else if (kind === 'giant-centipede') a.ok(up(1) < -.6 && fallen.size[2] < stand.size[2] * .7, 'el ciempiés no se enrosca');
  else if (kind === 'swarm-of-rats') a.ok(rig.parts.who.filter((q, i) => up(q.body) < 0).length > rig.parts.who.length * .8, 'las ratas siguen de pie');
  else if (/cube|ooze|jelly|pudding|mouther/.test(kind)) a.ok(fallen.hi[1] < stand.hi[1] * .45, kind + ' no se derrite: ' + fallen.hi[1]);
  else a.ok(fallen.hi[1] < stand.hi[1] * .85, kind + ' no cae: ' + fallen.hi[1] + ' de ' + stand.hi[1]);
  a.ok(fallen.lo[1] < .06, kind + ' caído flota ' + fallen.lo[1]);
  rig.play('levantar'); run(2, {}, floor('levantar')); a.ok(box(points(rig)).hi[1] > stand.hi[1] * .9, 'no se levanta');
  // haciéndose pasar por otra cosa (colgado, cofre, piedra, tela): tampoco se hunde
  if (/darkmantle|mimic|roper|cloaker/.test(kind)) { run(2, {posado: true, techo: 2.8}, floor('posado')); const p = box(points(rig)); R.posado = p.size.map(v => +v.toFixed(2)); if (kind === 'darkmantle') a.ok(p.hi[1] > 2.6 && p.hi[1] < 2.82, 'no cuelga del techo: ' + p.hi[1]); run(1); }
  // de lejos pesa menos
  run(.3, {far: 30}); a.equal(rig.lod, 1); const [near, far] = rig.parts.tris; R.triangulos = [near, far]; a.ok(near < 6000 && far < near * (kind === 'mimic' ? 1 : .6), kind + " pesado: " + near + ' / ' + far);
  if (kind === 'gelatinous-cube') { run(1, {techo: 2.8}); const h = box(points(rig)).hi[1]; a.ok(h < 2.8, 'no pasa bajo el techo: ' + h); R.bajo_techo_2_8 = +h.toFixed(2); }
  // piso con escalón y giro: tampoco se hunde
  const hill = B.create({kind, seed: 'loma', flat: true, floorAt: (x, z) => z * .15}); for (let t = 0, z = 0, yaw = 0; t < 3; t += 1 / 30) { yaw = Math.sin(t) * .5; z += .03; hill.step(1 / 30, {x: 0, z, yaw, far: 0}); } R.minimo_y = +low.toFixed(3);
  // con tarjeta gráfica arma sus huesos sin reventar
  const gpu = B.create({kind, seed: 'gpu'}); gpu.step(.1, {x: 1, z: 1, yaw: 1, far: 5}); gpu.play('atacar'); gpu.step(.3, {x: 1, z: 1, yaw: 1, far: 20}); gpu.dispose(); hill.dispose(); rig.dispose();
}
// El mímico imita varios muebles: posado mide exactamente lo mismo que el mueble, y en ningún gesto se hunde.
const Muebles = require('../juego/mundo/fh-mundo-muebles.js'), Cosas = require('../juego/mundo/fh-mundo-cosas.js');
for (const pieza of ['baul', 'table', 'stool', 'banca', 'barrel']) {
  const m = B.create({kind: 'mimic', pieza, seed: pieza, flat: true}), go = (secs, s = {}, check) => { for (let t = 0; t < secs; t += 1 / 30) { m.step(1 / 30, {x: 0, z: 0, yaw: 0, far: 0, ...s}); check?.(); } }, low = () => a.ok(box(points(m)).lo[1] > -.03, pieza + ' se hunde');
  const real = (Muebles.things[pieza] || Cosas.things[pieza])({x: 0, y: 0, z: 0, yaw: 0, tipo: 'cerrado'}).filter(s => !s.hidden), want = box(real.flatMap(s => s.faces.flat()));
  go(1, {posado: true}); const got = box(points(m)); got.size.forEach((v, k) => a.ok(Math.abs(v - want.size[k]) < .005, `${pieza} posado no es igual: ${got.size} / ${want.size}`));
  go(1); for (const g of ['atacar', 'golpe', 'caer']) { m.play(g); go(3, {}, low); }
}
// Skins: repintan sin tocar la malla de los demás, cambian la talla y prenden o apagan piezas.
{ const tint = rig => { const out = []; rig.node.traverse(o => { if (o.isMesh && o.geometry.attributes.color) out.push(...o.geometry.attributes.color.array); }); return out; };
  for (const [kind, skin] of [['giant-rat', 'fuego'], ['giant-crab', 'chico']]) {
    const base = B.create({kind, seed: 's', flat: true}), other = B.create({kind, seed: 's', flat: true, skin}), before = tint(base);
    const coat = rig => [...rig.parts.rig.lods[0].geo.attributes.color.array]; a.notDeepEqual(coat(other), coat(base), `${skin}: no repinta`);
    const again = B.create({kind, seed: 's', flat: true}); a.deepEqual(tint(again), before, `${skin}: manchó la criatura normal`);
    base.vestir(skin); base.vestir(null); a.deepEqual(tint(base), before, `${skin}: no se quita`);
    base.dispose(); other.dispose(); again.dispose();
  }
  a.ok(B.create({kind: 'giant-crab', flat: true, skin: 'chico'}).height < .6, 'el cangrejo chico no encoge');
  const fire = B.create({kind: 'giant-rat', flat: true, skin: 'fuego'}); a.ok(fire.piezas().llama_lomo); a.ok(fire.pieza('llama_lomo', false)); a.equal(fire.piezas().llama_lomo, false);
  const crab = B.create({kind: 'giant-crab', flat: true}); a.deepEqual(crab.piezas(), {percebes: true, coral: true});
  a.throws(() => B.create({kind: 'giant-crab', skin: 'no-existe'}), RangeError);
}
console.log(JSON.stringify({ok: true, ...report}));
