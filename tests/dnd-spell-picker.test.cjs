'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const W=require('../juego/rules/dnd/fh-dnd-spell-spatial.js'),M=require('../juego/rules/dnd/fh-dnd-spell-actions.js'),T=require('../juego/rules/dnd/fh-dnd-spell-strings.js');
class Element{
 constructor(tag){this.tag=tag;this.style={};this.children=[];this.attributes={};this.isConnected=true;}
 append(...children){this.children.push(...children);}
 setAttribute(k,v){this.attributes[k]=v;}
 addEventListener(){}
 remove(){this.isConnected=false;}
 focus(){}
}
function setup(extra={}){
 const document={createElement:tag=>new Element(tag),createTextNode:text=>text,body:new Element('body'),activeElement:{focus(){}},addEventListener(k,cb){this.key=cb;},removeEventListener(){this.key=null;}};
 const context=vm.createContext({FHDndSpellSpatial:W,FHDndSpellActions:M,FH_DND_SPELL_TEXT:T});vm.runInContext(fs.readFileSync(require.resolve('../juego/rules/dnd/fh-dnd-spell-picker.js'),'utf8'),context);
 const origin={floor:0,x:0,z:0},state={player:{features:{}},actors:{foe:{mapParticipant:{position:{floor:0,x:3,z:0}}}}},previews=[];let confirmed=0;
 const world={playerPosition:()=>origin,point:p=>p?{x:p.x,y:p.y||0,z:p.z}:null,canSee:()=>true,canAffect:()=>true,pick:()=>({floor:0,x:3,z:0}),previewArea:a=>previews.push(a)};
 const close=context.FHDndSpellPicker.open({document,world,read:()=>state,request:{actorId:'player',spellId:'fireball'},confirm:()=>{confirmed++;},...extra});
 const overlay=document.body.children[0],bar=overlay.children[0],[accept,cancel]=bar.children.filter(e=>e.tag==='button');
 return {document,world,previews,overlay,accept,cancel,close,confirmed:()=>confirmed};
}
test('seleccionar y previsualizar no ejecuta; cancelar y Escape limpian la geometría',()=>{
 for(const escape of [false,true]){const s=setup();assert.equal(s.accept.disabled,true);s.overlay.onclick({target:s.overlay,clientX:2,clientY:3});assert.equal(s.accept.disabled,false);assert.equal(s.confirmed(),0);assert.ok(s.previews.at(-1));
  if(escape)s.document.key({key:'Escape',preventDefault(){},stopImmediatePropagation(){}});else s.cancel.onclick();
  assert.equal(s.previews.at(-1),null);assert.equal(s.confirmed(),0);assert.equal(s.overlay.isConnected,false);assert.equal(s.document.key,null);
 }
});
test('confirmar ejecuta una sola vez y retira la selección',()=>{
 const s=setup();s.overlay.onclick({target:s.overlay,clientX:2,clientY:3});s.accept.onclick();s.accept.onclick();assert.equal(s.confirmed(),1);assert.equal(s.overlay.isConnected,false);assert.equal(s.previews.at(-1),null);
});
test('selección de dos ataques conserva el orden y permite repetir blanco o no atacar',()=>{
 let result=null;const s=setup({resolvePlan:()=>({area:{shape:'sphere'},weaponTargets:{count:2,candidates:[{id:'foe',label:'Ogro'}]}}),confirm:r=>{result=r;}});
 s.overlay.onclick({target:s.overlay,clientX:2,clientY:3});const choices=s.overlay.children[0].children.find(e=>e.tag==='div').children.map(label=>label.children.find(e=>e.tag==='select'));
 assert.equal(choices.length,2);choices[0].value=choices[1].value='foe';assert.equal(result,null);s.accept.onclick();assert.deepEqual(Array.from(result.weaponTargets),['foe','foe']);
 const cancelled=setup({resolvePlan:()=>({area:{},weaponTargets:{count:1,candidates:[]}})});cancelled.overlay.onclick({target:cancelled.overlay,clientX:2,clientY:3});cancelled.cancel.onclick();assert.equal(cancelled.confirmed(),0);
});
