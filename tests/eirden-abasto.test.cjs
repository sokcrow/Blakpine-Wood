'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R='../juego/mundo/',C=require(R+'fh-mundo-cosas.js'),L=require(R+'fh-mundo-lugar.js'),O=require(R+'fh-mundo-odhar.js'),N=require(R+'fh-mundo-vecinos.js'),T=require(R+'fh-mundo-rutina.js');
const place=L.place(O);
test('caballo y carreta de abasto: geometría finita, cuatro ruedas, carga y colisión en el mapa',()=>{
 const horse=C.things.caballo({x:0,z:0}),cart=C.things.carreta_abasto({x:0,z:0}),bare=C.things.carreta_abasto({x:0,z:0,horse:false});
 const tris=l=>l.reduce((n,s)=>n+s.faces.reduce((k,f)=>k+f.length-2,0),0);
 assert.ok(cart.length>bare.length && horse.length>10);
 assert.ok(tris(horse)<700&&tris(cart)<700&&tris(bare)<700);
 const rig=C.wagonRig();
 assert.equal(rig.parts.filter(p=>p.kind==='wheel').length,4);
 assert.equal(rig.parts.filter(p=>p.kind==='leg').length,4);
 assert.ok(horse.some(s=>s.hi[1]>2)&&cart.some(s=>s.hi[2]>4));
 assert.ok(C.wagonCargo().length>=4);
 for(const s of [...horse,...cart]) {assert.ok(s.lo.every(Number.isFinite)&&s.hi.every(Number.isFinite));assert.ok(s.faces.every(f=>f.length>=3&&f.every(p=>p.every(Number.isFinite))));}
 assert.ok(cart.some(s=>s.hidden&&!s.ghost)); assert.ok(horse.some(s=>s.hidden&&!s.ghost));
 const X=require(R+'fh-mundo-transporte.js'),F=require(R+'fh-mundo-forma.js'),o=X.pose({park:X.routes.odhar.park}); const y=place.land.ground(o.x,o.z).y,shapes=X.solids(o,y,F);
 place.space.add(shapes);const r=place.space.ray([o.x-2,y+1,o.z],[1,0,0],4);assert.ok(r&&shapes.includes(r.s),'colisión lateral real del carro dinámico');
 place.space.drop(shapes); const empty=place.space.ray([o.x-2,y+1,o.z],[1,0,0],4);assert.ok(!empty||!shapes.includes(empty.s),'sin colisión fantasma al liberar');
});
test('dos guardias nuevos con cama individual y turnos en Beinn Odhar',()=>{
 const guards=O.people.filter(p=>p.stream&&p.watch);assert.equal(guards.length,2);assert.equal(O.people.filter(p=>p.watch).length,6);
 const beds=place.seats.filter(s=>s.kind==='acuesta'&&s.house?.id==='cuartel-refuerzo');assert.equal(beds.length,2);
 assert.notEqual(guards[0].bed,guards[1].bed);
 for(const p of guards)for(const e of p.day)assert.ok(e.where==='casa'||place.houses.some(h=>h.id===e.where)||place.spots[e.where]||O.rounds[e.where]||place.seats.some(s=>s.group===e.where),e.where);
 const active=guards.filter(p=>!['duerme','descansa'].includes(T.at(p.day,570).act));assert.ok(active.length>0);
});
test('presupuesto de área no aumenta al retener conversación o persecución; posiciones ausentes no fallan',()=>{
 const p={id:'p',at:[0,0]},bad={id:'bad'},far={id:'far',at:[95,0],w:{pos:[95,0,0]}};
 const all=[p,bad,far],me=[0,0,0];
 assert.equal(N.pick(all,[far],me,570,place,1,()=>true).next,null);
 assert.deepEqual(N.pick(all,[far],me,570,place,1,()=>true).gone,[]);
 assert.equal(N.pick(all,[far],me,570,place,1).next,p);
 assert.equal(N.pick([bad],[],me,570,place,1).next,null);
 const omitted=O.people.slice(14);
 assert.ok(omitted.some(x=>N.whereabouts(x,570,place).at));
});
