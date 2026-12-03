'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const S=require('../juego/rules/dnd/fh-dnd-sheet.js'),F=require('../juego/rules/dnd/fh-dnd-scene-feats.js');
function actor(id){const p=S.createPilot();p.features.feats=[{id}];return p;}
const rolls=(...dice)=>()=>{assert.ok(dice.length);return (dice.shift()-.5)/20;};
test('Observador: exige ver la boca y entender lo hablado, no exige oír',()=>{
 const p=actor('observant');
 assert.equal(F.lipRead(p,{visible:true,language:'elvish'}),'understood');
 assert.equal(F.lipRead({...p,conditions:['blinded']},{visible:true,language:'elvish'}),'not-visible');
 assert.equal(F.lipRead(p,{visible:false,language:'elvish'}),'not-visible');
 assert.equal(F.lipRead(p,{visible:true,language:'draconic'}),'unknown-language');
 assert.equal(F.lipRead(p,{visible:true,language:''}),'unknown-language');
 assert.equal(F.lipRead(actor('actor'),{visible:true,language:'elvish'}),'no-feat');
});
test('Actor registra voz o sonido solo tras haberlo oído al menos un minuto',()=>{
 const p=actor('actor'),entry={kind:'voice',name:'  Vigía  ',seconds:60,heard:true};
 assert.deepEqual(F.study(p,entry),{kind:'voice',name:'Vigía'});
 assert.deepEqual(F.study(p,{...entry,kind:'sound'}),{kind:'sound',name:'Vigía'});
 assert.throws(()=>F.study(p,{...entry,seconds:59}),/DND_ACTOR_STUDY/);
 assert.throws(()=>F.study(p,{...entry,heard:false}),/DND_ACTOR_STUDY/);
 assert.throws(()=>F.study(actor('observant'),entry),/DND_ACTOR_STUDY/);
});
test('Actor: Engaño opuesto a Perspicacia, ventaja contextual y empate sin cambio',()=>{
 const p=actor('actor'),entry={kind:'voice',name:'Vigía'};
 p.abilities.cha=10;p.skillProficiencies.push('deception');
 const noAdv=F.contest(p,entry,{insight:3,random:rolls(11,10)});
 assert.equal(noAdv.outcome,'tie');assert.deepEqual(noAdv.deception.dice,[11]);
 const adv=F.contest(p,entry,{insight:3,impersonating:true,random:rolls(1,20,10)});
 assert.equal(adv.outcome,'convinced');assert.deepEqual(adv.deception.dice,[1,20]);
 assert.equal(F.contest(p,entry,{insight:3,random:rolls(2,10)}).outcome,'detected');
 assert.throws(()=>F.contest(p,null,{insight:3}),/DND_ACTOR_CONTEST/);
});
