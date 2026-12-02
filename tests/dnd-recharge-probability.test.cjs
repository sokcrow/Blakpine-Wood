'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {rechargeProbability,attackPlan,instantiate}=require('../juego/rules/dnd/fh-dnd-bestiary');
const {monsters}=require('../juego/rules/dnd/fh-dnd-content-2014');
test('Recarga por dado: usa la probabilidad exacta y redondea solo para lectura',()=>{
 const read=n=>rechargeProbability({type:'recharge on roll',dice:'1d6',min_value:n});
 assert.equal(read(5),1/3);
 assert.equal(read(4),1/2);
 assert.equal(read(6),1/6);
 assert.equal(read(7),null);
 const actions=Object.values(monsters).flatMap(monster=>monster.actions).filter(a=>a.usage?.type==='recharge on roll');
 assert.equal(actions.length,65);
 assert.deepEqual([...new Set(actions.map(a=>Math.round(rechargeProbability(a.usage)*100)))].sort((a,b)=>a-b),[17,33,50]);
});
test('Recargas manuales de referencia, por descanso y usos diarios no se mezclan',()=>{
 assert.equal(rechargeProbability(undefined,'Muro de hielo (recarga 6)'),1/6);
 assert.equal(rechargeProbability(undefined,'Telaraña (Recarga 5–6)'),1/3);
 assert.equal(rechargeProbability(undefined,'Estocada (recarga 6–5)'),null);
 assert.equal(rechargeProbability(undefined,'Animar cadenas (se recarga tras un descanso corto o largo)'),null);
 assert.equal(rechargeProbability({type:'per day',times:3},'Rugido (3/día)'),null);
 const actor=instantiate('giant-spider'),action=actor.actions.find(x=>x.originalName==='Web');
 assert.throws(()=>attackPlan(actor,action.id),/DND_MONSTER_ACTION_MANUAL/);
});
