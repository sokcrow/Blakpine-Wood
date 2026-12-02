'use strict';
const {test}=require('node:test');
const {deepEqual,equal}=require('node:assert/strict');
const {referenceSegments}=require('../juego/rules/dnd/fh-dnd-damage-ui');
test('Las ayudas de la ficha conservan el texto y distinguen cada término D&D',()=>{
 const source='Una criatura hechizada recibe 10 (3d6) de daño psíquico. Recupera puntos de golpe y PG temporales. Daño Cortante, perforante y contundente; 8d6 de fuego o 3d4 de frío. El fuego ilumina el agua y el veneno está en un frasco.';
 const parts=referenceSegments(source);
 equal(parts.map(x=>x.text).join(''),source);
 deepEqual(parts.filter(x=>x.kind).map(x=>[x.kind,x.id,x.text]),[
  ['status','charmed','hechizada'],['damage','psychic','psíquico'],['hp','hp','puntos de golpe'],['hp','hp','PG temporales'],['damage','slashing','Cortante'],['damage','piercing','perforante'],['damage','bludgeoning','contundente'],['damage','fire','fuego'],['damage','cold','frío']
 ]);
 deepEqual(referenceSegments('PGA, frío de madrugada y veneno.').filter(x=>x.kind),[]);
});
