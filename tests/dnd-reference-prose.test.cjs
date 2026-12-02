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
  ['Dura 5 (1d10) minutos; recupera 5 (1d10) puntos de golpe.','Dura 5 (1d10) minutos; recupera 1–10 PG.'],
  ['Aplica 1d4 al daño de sus armas.','Aplica 1d4 al daño de sus armas.'],
  ['Inflige 1d4 − 2 de daño contundente.','Inflige 0–2 de daño contundente.'],
  ['Perderá 5 (1d10) puntos de golpe; el daño causado por la herida aumenta en 5 (1d10).','Perderá 1–10 PG; el daño causado por la herida aumenta en 1–10.'],
  ['Cambia sus puntos de golpe máximos y ataca a 3 o 6 m.','Cambia sus PG máximos y ataca a 10 o 20 ft.'],
  ['A 1,5 m, cubre 9 metros cuadrados.','A 5 ft, cubre 100 ft².']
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

test('Los conjuros de curación usan el modificador real cuando está disponible',()=>{
 const text='Al tocar a una criatura recupera 1d8 + modificador de lanzamiento de PG.';
 equal(referenceDamageRanges(text,damageRange,{spellModifier:2}),'Al tocar a una criatura recupera 3–10 PG.');
 equal(referenceDamageRanges(text,damageRange,{spellModifier:-1}),'Al tocar a una criatura recupera 0–7 PG.');
 equal(referenceDamageRanges(text,damageRange),'Al tocar a una criatura recupera 1d8 + modificador de lanzamiento PG.');
});

test('Bendecir muestra el rango de bonificación, no un daño ni una duración',()=>{
 const {effects}=require('../juego/rules/dnd/fh-dnd-creature-spell-reference');
 equal(referenceDamageRanges(effects.bless,damageRange),'Hasta tres criaturas elegidas suman 1–4 a sus tiradas de ataque y de salvación mientras dure la concentración.');
 equal(referenceDamageRanges('Dura 1d4 turnos y suma 1d4 al daño del arma.',damageRange),'Dura 1d4 turnos y suma 1d4 al daño del arma.');
});
