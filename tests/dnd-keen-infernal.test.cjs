'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const K=require('../juego/rules/dnd/fh-dnd-keen-mind'),N=require('../juego/assets/fh-natural-light'),
 S=require('../juego/rules/dnd/fh-dnd-sheet'),B=require('../juego/rules/dnd/fh-dnd-combat');
const at=(year,month,day,hour=0,minute=0,second=0)=>({year,month,day,hour,minute,second});
test('Mente aguda: horas al próximo umbral solar, incluso al cruzar medianoche',()=>{
 const solar=N.daylightCycle;
 assert.deepEqual(K.timeUntil(at(20,6,1,5),solar),{sunrise:42,sunset:852});
 assert.deepEqual(K.timeUntil(at(20,6,1,23,59),solar),{sunrise:343,sunset:1153});
 assert.equal(N.lightAt(solar.sunrise).sun,0);
 assert.ok(N.lightAt(solar.sunrise+1).sun>0);
 assert.equal(N.lightAt(solar.sunset).sun,0);
});
test('Mente aguda: orientación relativa, no hay norte sin referencia',()=>{
 assert.equal(K.northInView(null,0),null);
 assert.equal(K.northInView('up',0).text,'al frente');
 assert.equal(K.northInView('up',Math.PI/2).text,'a la derecha');
 assert.equal(K.northInView('up',Math.PI).text,'atrás');
 assert.equal(K.northInView('right',-Math.PI/2).text,'al frente');
});
test('Mente aguda: un mes de calendario, ajuste por febrero y exclusión futura',()=>{
 const now=at(2024,3,31,12);
 assert.ok(K.inLastMonth(now,at(2024,2,29,12)));
 assert.equal(K.inLastMonth(now,at(2024,2,29,11,59,59)),false);
 assert.equal(K.inLastMonth(now,at(2024,3,31,12,0,1)),false);
 assert.ok(K.inLastMonth(at(2025,1,1),at(2024,12,1)));
 assert.equal(K.inLastMonth(now,at(2024,2,30)),false);
});
test('Constitución infernal: ventaja solo contra la condición Envenenado; no por tipo de daño',()=>{
 const p=S.createPilot();p.features.feats=[{id:'infernal-constitution'}];
 assert.deepEqual(S.testD20(p,'save','con',{dc:12,preventsPoisoned:true,dice:[2,19]}).dice,[2,19]);
 assert.deepEqual(S.testD20(p,'save','con',{dc:12,preventsPoisoned:true,disadvantage:true,dice:[8]}).dice,[8]);
 assert.throws(()=>S.testD20(p,'save','con',{dc:12,damageType:'poison',dice:[2,19]}),/DND_PHYSICAL_DICE_INVALID/);
 assert.equal(S.testFlags(p,'skill','athletics',{preventsPoisoned:true}).advantage,false);
 assert.equal(S.testFlags(S.createPilot(),'save','con',{preventsPoisoned:true}).advantage,false);
 const seq=()=>{const values=[.05,.95];return ()=>values.shift();};
 assert.deepEqual(B.savingThrow(p,'con',12,{preventsPoisoned:true,random:seq()}).dice,[2,20]);
 assert.deepEqual(B.savingThrow(p,'con',12,{random:seq()}).dice,[2]);
});
