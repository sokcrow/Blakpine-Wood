'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createMetricRoutePhysics} = require('../juego/mundo/fh-mundo-lugar.js');
const {buildMetricRouteIndex, routeSectorWindow, createRouteArc} = require('../juego/mundo/fh-mundo-tramo.js');
const index = buildMetricRouteIndex({id:'curva',from:'a',to:'b',type:'terrestre',distanceKm:0.64});
const roadArc = createRouteArc([[0,0],[24,128],[0,256],[0,640]], {nominalMeters:640});
const windowAt = z => routeSectorWindow(index,z,0,{endpointHalo:true});
const options = {biome:'bosque',roadWidth:4,roadArc};

test('La calzada curva conserva altura y pintura al cambiar de ventana', () => {
  const physics = createMetricRoutePhysics(windowAt(64), options);
  const before = physics.sampler;
  const after = physics.replaceWindow(windowAt(192), [24,0,128]);
  for (const tile of before.tiles) {
    const next = after.tiles.find(t => t.tileId === tile.tileId);
    if (!next) continue;
    assert.deepEqual(next.land.Y, tile.land.Y);
    assert.deepEqual(next.land.tone, tile.land.tone);
  }
  const tile = after.tileAt(12,192);
  const row = (192 - tile.origin[1]) * tile.land.n;
  assert.equal(tile.land.tone[row + 12 - tile.origin[0]], 1);
  assert.notEqual(tile.land.tone[row - tile.origin[0]], 1);
  assert.throws(() => physics.replaceWindow({...windowAt(64),roadArc:{}}, [24,0,128]), RangeError);
  assert.equal(physics.sampler, after);
});

test('La física exige un arco estable y un ancho explícito', () => {
  for (const roadArc of [{points:options.roadArc.points},Object.freeze({points:Object.freeze([,Object.freeze([0,1])])})]) {
    assert.throws(() => createMetricRoutePhysics(windowAt(64), {...options,roadArc}), RangeError);
  }
  assert.throws(() => createMetricRoutePhysics(windowAt(64), {roadArc,biome:'bosque'}), RangeError);
});
