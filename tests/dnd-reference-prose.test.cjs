'use strict';
const {test}=require('node:test');
const {deepEqual,equal}=require('node:assert/strict');
const {referenceSegments,referenceDamageRanges}=require('../juego/rules/dnd/fh-dnd-damage-ui');
test('Las ayudas de la ficha conservan el texto y distinguen cada término D&D',()=>{
 const source='Una criatura hechizada recibe 10 (3d6) de daño psíquico. Recupera puntos de golpe y PG temporales. Daño Cortante, perforante y contundente; 8d6 de fuego o 3d4 de frío. El fuego ilumina el agua y el veneno está en un frasco.';
 const parts=referenceSegments(source);
 equal(parts.map(x=>x.text).join(''),source);
 deepEqual(parts.filter(x=>x.kind).map(x=>[x.kind,x.id,x.text]),[
  ['status','charmed','hechizada'],['damage','psychic','psíquico'],['hp','hp','puntos de golpe'],['hp','hp','PG temporales'],['damage','slashing','Cortante'],['damage','piercing','perforante'],['damage','bludgeoning','contundente'],['damage','fire','fuego'],['damage','cold','frío']
 ]);
 deepEqual(referenceSegments('PGA, frío de madrugada y veneno.').filter(x=>x.kind),[]);
});

const {damageRange}=require('../juego/rules/dnd/fh-dnd-bestiary');
test('La ficha muestra límites por componente sin presentar el promedio como daño',()=>{
 const examples=[
  ['Recibe 10 (3d6) de daño psíquico.','Recibe 3–18 de daño psíquico.'],
  ['Inflige 10 (2d6 + 3) de daño cortante más 3 (1d6) de daño de ácido.','Inflige 5–15 de daño cortante más 1–6 de daño de ácido.'],
  ['Inflige 8d6 de fuego o la mitad al superar la salvación.','Inflige 8–48 de fuego o la mitad al superar la salvación.'],
  ['1 punto de daño perforante.','1 punto de daño perforante.'],
  ['Dura 5 (1d10) minutos; recupera 5 (1d10) puntos de golpe.','Dura 5 (1d10) minutos; recupera 5 (1d10) puntos de golpe.'],
  ['Aplica 1d4 al daño de sus armas.','Aplica 1d4 al daño de sus armas.'],
  ['Inflige 1d4 − 2 de daño contundente.','Inflige 0–2 de daño contundente.']
 ];
 for(const [source,result] of examples)equal(referenceDamageRanges(source,damageRange),result);
 equal(referenceSegments('8–48 de fuego').find(x=>x.kind==='damage').id,'fire');
});
test('El detalle de dados respeta cada tipo sin cambiar lo guardado en el diario',()=>{
 const B=require('../juego/rules/dnd/fh-dnd-bestiary');
 const actor=B.instantiate('ankheg'),action=actor.actions.find(a=>a.originalName==='Bite'),plan=B.attackPlan(actor,action.id);
 const normal=B.rangeByType(actor,plan),withDice=B.rangeByType(actor,plan,{includeDice:true});
 deepEqual(withDice.map(({dice,...part})=>part),normal);
 deepEqual(withDice.map(({dice})=>dice),[['2d6+3'],['1d6']]);
});
