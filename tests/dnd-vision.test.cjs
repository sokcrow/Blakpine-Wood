'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const V=require('../juego/rules/dnd/fh-dnd-vision.js');
const elf={senses:{darkvisionFt:60}},human={senses:{darkvisionFt:0}};

test('visión en la oscuridad: oscuridad dentro del alcance se ve en grises, fuera no se ve',()=>{
 assert.deepEqual(V.perceive(elf,'dark',55),{visible:true,color:false,light:'dim'});
 assert.equal(V.perceive(elf,'dark',65).visible,false);
 assert.equal(V.perceive(human,'dark',5).visible,false);
});
test('penumbra dentro del alcance cuenta como luz brillante y conserva el color',()=>{
 assert.deepEqual(V.perceive(elf,'dim',30),{visible:true,color:true,light:'bright'});
 assert.equal(V.perceive(human,'dim',30).light,'dim');
});
test('Vista del diablo ve en color en la oscuridad; cegado no ve nada',()=>{
 assert.equal(V.perceive({senses:{devilsSightFt:120}},'dark',100).color,true);
 assert.equal(V.perceive({...elf,conditions:['blinded']},'bright',5).visible,false);
});
test('alcances en unidades del mundo según metros por casilla',()=>{
 assert.equal(V.radii(elf,1.524).dark,18.288);
 assert.equal(V.radii({senses:{darkvisionFt:120}},1.5).dark,36);
 assert.equal(V.radii({senses:{darkvisionFt:'x'}}).dark,0);
});
test('el hook carga el módulo y desatura la máscara de visión sin luz',()=>{
 const hook=fs.readFileSync(path.join(__dirname,'../juego/core/fh-multimode-save-hook.js'),'utf8');
 assert.match(hook,/rules\/dnd\/fh-dnd-vision\.js/);
 assert.match(hook,/fhBaseSightParameters/);
 assert.match(hook,/fhSat=clamp/);
});
