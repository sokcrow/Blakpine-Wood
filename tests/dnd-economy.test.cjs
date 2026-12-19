const test = require('node:test');
const assert = require('node:assert');
const E = require('../juego/rules/dnd/fh-dnd-economy.js');
test('valores y formato de monedas', () => {
  assert.equal(E.value({cp:3,sp:2,ep:1,gp:1,pp:1}), 3+20+50+100+1000);
  assert.equal(E.format({gp:2,sp:5}), '2 po, 5 pp');
  assert.equal(E.parsePrice('1 po 5 pp'), 150); assert.equal(E.parsePrice('2 pe'), 100);
});
test('comercio corriente cobra y da cambio, sin electro', () => {
  const r = E.pay({gp:1}, 35, 'market');
  assert.equal(E.value(r.purse), 65); assert.equal(r.purse.ep, 0); assert.deepEqual([r.change.sp,r.change.cp],[6,5]);
  assert.equal(E.pay({ep:4}, 100, 'market').error, 'currency');
});
test('los gremios solo aceptan electro', () => {
  assert.equal(E.pay({gp:50}, 100, 'artisan_guild').error, 'currency');
  const r = E.pay({ep:3}, 100, 'artificer_guild'); assert.equal(r.purse.ep, 1); assert.equal(r.lost, 0);
  const odd = E.pay({ep:1}, 30, 'artisan_guild'); assert.equal(odd.lost, 20, 'el gremio no da cambio menor que 1 pe');
  assert.equal(E.pay({ep:1}, 100, 'artisan_guild').error, 'funds');
});
test('cambista convierte oro a electro con comisión', () => {
  const r = E.exchange({gp:10}, 'gp', 'ep', 10);
  assert.equal(r.purse.gp, 0); assert.equal(r.got, 19); assert.equal(r.feeCp, 50); assert.equal(E.value(r.purse), 950);
  assert.equal(E.exchange({cp:5}, 'cp', 'ep', 5).error, 'small');
});
test('cultivo produce comida en el almacén, comer la consume y el trabajo paga', () => {
  const econ = E.create({stock:{alm:0}}), places=[{id:'f',kind:'field',x:0,z:0},{id:'alm',kind:'food',x:3,z:0}];
  E.step(econ, {actorId:'a', activity:'work', place:places[0], places, minutes:120});
  assert.equal(econ.stock.alm, 1); assert.equal(econ.wallet.a.cp, 4);
  assert.ok(E.hasFood(econ, places[1]));
  assert.equal(E.step(econ, {actorId:'a', activity:'eat', place:places[1], places, minutes:5})[0].kind, 'eat');
  assert.equal(econ.stock.alm, 0); assert.ok(!E.hasFood(econ, places[1]));
  E.step(econ, {actorId:'g', activity:'work', place:{id:'t',kind:'work',guild:true,x:0,z:0}, places, minutes:480});
  assert.equal(econ.wallet.g.ep, 1);
});
test('tienda: comprar y vender con las monedas del comercio', () => {
  const inv = {version:1, items:[{id:'torch',quantity:2,sources:['class']}], coins:{cp:0,sp:0,ep:0,gp:3,pp:0}};
  const r = E.buy(inv, 'hemp-rope-50ft', 1, {vendor:'market'});
  assert.equal(E.value(r.inventory.coins), 200); assert.equal(r.inventory.items.find(i=>i.id==='hemp-rope-50ft').quantity, 1);
  assert.equal(E.buy({items:[],coins:{gp:30}}, 'smiths-tools', 1, {vendor:'artisan_guild'}).error, 'currency');
  const g = E.buy({items:[],coins:{ep:50}}, 'smiths-tools', 1, {vendor:'artisan_guild'}); assert.equal(g.inventory.coins.ep, 10);
  const s = E.sell(g.inventory, 'smiths-tools', 1, {vendor:'artisan_guild'}); assert.equal(s.received.ep, 20); assert.equal(s.inventory.items.length, 0);
  assert.equal(E.priceFor('ink-pen', 'artificer_guild'), 50, 'gremio redondea al electro');
  assert.equal(E.buy(inv, 'smiths-tools', 1, {vendor:'market'}).error, 'goods');
});
