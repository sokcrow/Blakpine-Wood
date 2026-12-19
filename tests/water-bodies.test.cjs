const test = require('node:test');
const assert = require('node:assert');
const W = require('../juego/assets/fh-water-bodies.js');
const river = {id:'r',type:'water',waterKind:'river',x:0,y:10,w:40,h:6,depthFt:6};
const bridge = {id:'p',type:'cobblestone',x:18,y:8,w:3,h:10};
test('orilla baja y centro hondo', () => {
  const edge = W.infoAt([river], 5, 10.2), mid = W.infoAt([river], 5, 13);
  assert.ok(edge && !edge.deep && edge.depthFt <= 3); assert.ok(mid.deep); assert.equal(mid.depthFt, 6);
  assert.equal(W.infoAt([river], 5, 5), null);
});
test('un camino encima hace de puente', () => {
  assert.equal(W.infoAt([river, bridge], 19, 13), null);
  assert.ok(W.infoAt([river, bridge], 25, 13));
  assert.ok(W.infoAt([river, {type:'grass',x:0,y:0,w:64,h:64}], 25, 13), 'la hierba no es puente');
});
test('hundirse: agua honda hasta media figura, baja según profundidad', () => {
  assert.equal(W.sinkM(W.infoAt([river], 5, 13), 1.8), 0.9);
  const pond = W.infoAt([{type:'water',waterKind:'pond',x:0,y:0,w:4,h:4,depthFt:1}], 2, 2);
  assert.ok(Math.abs(W.sinkM(pond, 1.8) - 1*0.3048*0.9) < 1e-9);
});
test('coste de movimiento y corriente del río', () => {
  const deep = W.infoAt([river], 5, 13), shallow = W.infoAt([river], 5, 10.2);
  assert.equal(W.moveCost(shallow), 2); assert.equal(W.moveCost(deep), 2); assert.equal(W.moveCost(deep, {swimSpeedFt:30}), 1);
  const d = W.drift(deep); assert.ok(Math.abs(d.x - 10*0.3048) < 1e-9 && d.z === 0);
  assert.deepEqual(W.drift(shallow), {x:0,z:0});
});
test('runtime en metros por piso', () => {
  const rt = W.create({floors:[{items:[river,bridge]}]}, 1.524);
  assert.ok(rt.any); assert.ok(rt.deepAt(0, 5*1.524, 13*1.524)); assert.ok(!rt.deepAt(0, 19*1.524, 13*1.524)); assert.ok(!rt.deepAt(1, 0, 0));
});
