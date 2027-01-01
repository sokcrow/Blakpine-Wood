'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), R = '../juego/mundo/';
const L = require(R + 'fh-mundo-lugar.js'), M = require(R + 'fh-mundo-paso.js'), B = require(R + 'fh-mundo-vida.js'), T = require(R + 'fh-mundo-rutina.js'), V = require(R + 'fh-mundo-villa.js'), O = require(R + 'fh-mundo-odhar.js'), A = require(R + 'fh-mundo-aldea.js');
const villa = L.place(V), odhar = L.place(O);
function town(map, place) {
  const people = map.people.map(p => ({...p})), heard = [];
  const market = T.market(map.shops), streets = T.streets(map.streets);
  T.convocar(place,people);
  for (const p of people) {
    p.w = M.walker(place.space, M.traits({...B.sheet(p), height:1.72, bound:place.bound}), {at:[0,0,0]});
    p.mind = B.mind(p,place,{crew:people,market,streets,rnd:()=>.4,say(...args){heard.push(args)}});
  }
  for (const p of people) p.mind.settle(610);
  for (let i=0;i<15;i++) for (const p of people) {
    p.w.step(1/15,p.mind.step(1/15,{minutes:610+i/900,me:{pos:[0,0,-300]},think:50}));
  }
  return {people,heard,who:id=>people.find(p=>p.id===id)};
}
for (const [map, place, id, casa] of [[V,villa,'alba','templo'],[O,odhar,'sorcha','capilla']]) {
  test(id + ' dirige la misa y los vecinos escuchan sentados', () => {
    const sim = town(map,place);
    const guia = sim.who(id), fieles = sim.people.filter(p => p.misa?.act === 'asiste');
    assert.equal(guia.w.work,'bendice');
    assert.equal(sim.heard.filter(([s]) => s === T.MISA.partes[1][1]).length,1);
    assert.ok(fieles.length >= 2);
    assert.equal(new Set(fieles.map(p => p.w.rest?.seat)).size,fieles.length);
    for (const p of fieles) {
      assert.equal(p.w.rest?.seat.house.id,casa);
      assert.ok(!p.watch && !p.shop && !p.staff);
    }
    for (const p of [guia,...fieles]) {
      assert.notEqual(T.agenda(p,p.misa.at-1,0),p.misa);
      assert.equal(T.agenda(p,600,-10),p.misa);
      assert.equal(T.agenda(p,640,0),T.at(p.day,640));
      assert.equal(T.agenda(p,2040,0),p.misa);
    }
    guia.mind.step(.1,{minutes:620,me:{pos:[0,0,-300]},think:50});
    assert.equal(guia.w.work,'reza');
  });
}
test('al rezar junta las manos antes de inclinarse y completa el ciclo', () => {
  const {oracion} = require(R+'fh-mundo-cuerpo.js');
  assert.equal(oracion(2).junta,1);
  assert.equal(oracion(2).inclina,0);
  assert.equal(oracion(4).inclina,1);
  assert.equal(oracion(4).abre,0);
  assert.ok(oracion(0,true).abre > oracion(0).abre);
  assert.deepEqual(oracion(8),oracion(0));
});
test('la aldea generada convoca a sus propios vecinos', () => {
  const map = A.create({zone:'nieve',size:'mediana',seed:11});
  const people = map.people.map(p => ({...p}));
  T.convocar(L.place(map),people);
  assert.ok(people.some(p => p.misa?.act === 'misa'));
  assert.ok(people.some(p => p.misa?.act === 'asiste'));
});
test('junto al altar se cargan oficiante y oyentes antes que los transeúntes', () => {
  const vecinos = require(R+'fh-mundo-vecinos.js');
  const [x,z] = villa.spots['templo.altar'].at;
  const people = V.people.map(p => ({...p}));
  T.convocar(villa,people);
  const lista = [{id:'pasante',at:[x,z]}, ...people.filter(p=>p.misa)];
  const activos = [];
  for (const act of ['misa','asiste','asiste']) {
    const {next} = vecinos.pick(lista,activos,[x,0,z],620,villa,3);
    assert.equal(next.misa?.act,act);
    activos.push(next);
  }
});
