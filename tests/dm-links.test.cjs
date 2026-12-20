'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const L=require('../juego/assets/fh-dm-links.js');
const door={id:'puerta',type:'door',a:{x:2,y:5},b:{x:2,y:6},locked:true,keyId:'llave_a'};
const chest={id:'cofre',type:'misc',x:12,y:9,storage:{slots:8,initialItems:[{id:'llave_a',qty:1}]}};
const button={id:'boton',type:'misc',x:5,y:3,interact:{id:'i',effects:[{type:'toggleDoor',id:'puerta2'},{type:'setFlag',id:'pinchos_off',value:true}]}};
const door2={id:'puerta2',type:'door',a:{x:14,y:2},b:{x:15,y:2}};
const trap={id:'trampa',type:'misc',x:10,y:4,interact:{id:'t',conditions:[{flag:'pinchos_off',is:false}],effects:[]}};

test('la puerta apunta a quien guarda su llave; si la llave se mueve, la línea la sigue',()=>{
 let r=L.compute([door,chest]);
 assert.deepEqual(r.links.map(l=>[l.kind,l.from,l.to]),[['key','puerta','cofre']]);
 const npc={id:'npc',type:'misc',x:8,y:8,inventory:['llave_a']};
 r=L.compute([door,{...chest,storage:{initialItems:[]}},npc]);
 assert.deepEqual(r.links.map(l=>l.to),['npc']);
 r=L.compute([door,{...chest,storage:{initialItems:[]}}],{inventory:['llave_a']});
 assert.equal(r.links[0].to,'player');
});
test('llave sin dueño queda marcada como pendiente',()=>{
 const r=L.compute([door]);
 assert.equal(r.links.length,0);assert.equal(r.missing[0].key,'llave_a');
});
test('botón que abre puerta y señal compartida con la trampa',()=>{
 const r=L.compute([button,door2,trap]);
 assert.deepEqual(r.links.map(l=>[l.kind,l.from,l.to]),[['trigger','boton','puerta2'],['flag','boton','trampa']]);
 assert.equal(L.linksFor('trampa',r).length,1);
});
test('candado y condición hasItem también piden llave; la interacción que la entrega la tiene',()=>{
 const giver={id:'altar',type:'misc',x:1,y:1,interact:{id:'g',effects:[{type:'giveItem',id:'llave_c'}]}};
 const r=L.compute([{id:'baul',type:'misc',x:3,y:3,padlock:{keyId:'llave_c'}},giver]);
 assert.equal(r.links[0].to,'altar');assert.match(r.links[0].text,/candado/);
});
test('centro de segmentos y de objetos',()=>{
 assert.deepEqual(L.center(door),{x:2,y:5.5});assert.deepEqual(L.center(chest),{x:12,y:9});
});
