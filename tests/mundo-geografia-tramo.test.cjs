'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../juego/mundo/fh-mundo-tramo.js');
const L = require('../juego/mundo/fh-mundo-lugar.js');
const Trans = require('../juego/mundo/fh-mundo-transporte.js');
const world = require('../juego/mundo/data/worlds/eirden/world_map.json');

function scene(edge, window) {
  const options = T.routeGeography(edge, window);
  const geometry = T.buildRouteGeometry(edge, options);
  const sample = L.terrain({...geometry.land, seed:geometry.seed});
  const spec = T.buildRoutePlaceSpec(edge, {...options, vegetation:true, sample});
  assert.deepEqual(spec.land, {...geometry.land, seed:geometry.seed});
  return {sample, spec};
}

test('La escolta comparte suelo, calzada y agua en todo el solape de dos sectores', () => {
  const edge = {edgeId:Trans.routes.puerto.road, from:'puerto', to:'villa',
    type:'terrestre', distanceKm:8, travelDays:.25};
  assert.equal(edge.edgeId, Trans.routes.villa.inRoad);
  const index = T.buildMetricRouteIndex(edge, {sectorSize:100});
  const at = meters => {
    const sector = index.sectorAt(meters);
    return scene(edge, {base:sector.startMeters, span:sector.size, width:4});
  };
  const a = at(99).sample, b = at(100).sample;
  assert.equal(a.rivers[0].id, b.rivers[0].id);
  assert.ok(a.ground(-48,50).y > 3);
  for (let z = 38; z <= 62; z++) {
    assert.equal(a.ground(0,z).y, 0);
    assert.equal(a.water(0,z), -Infinity);
    for (let x = -62; x <= 62; x++) {
      assert.equal(a.ground(x,z).y, b.ground(x,z-100).y);
      assert.equal(a.water(x,z), b.water(x,z-100));
      assert.equal(a.tone[(z+62)*a.n+x+62], b.tone[(z-38)*b.n+x+62]);
    }
  }
  const lake = b.polygonWaters[0];
  const [x,z] = lake.polygon[0];
  assert.equal(b.getWaterInfo(x-13,z).type, 'lake');
  assert.ok(b.rivers[0].points.some(([x,z]) => Math.abs(z)<50 && b.getWaterInfo(x,z).type==='river'));
});

test('Las dos salidas del atlas comparten relieve y cambian el sentido de marcha', () => {
  const atlas = world.edges.find(e => e.id === 'R01:1');
  const edge = {...atlas, edgeId:atlas.id};
  const options = {world, span:104, width:4.5};
  const a = scene(edge, options).spec;
  const b = scene({...edge, from:edge.to, to:edge.from}, options).spec;
  assert.deepEqual(a.land, b.land);
  assert.deepEqual(a.things, b.things);
  assert.deepEqual(a.spawn, b.spots.exit.at);
  assert.equal(a.route.distanceKm, atlas.distanceKm);
  assert.equal(a.land.marks[1].w, options.width);
  assert.throws(() => T.routeGeography({...edge, to:'puerto'}, options), RangeError);
});
