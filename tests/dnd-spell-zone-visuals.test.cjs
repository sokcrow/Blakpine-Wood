'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const THREE=require('../juego/assets/vendor/three.min.js'),G=require('../juego/core/fh-spatial-area.js');
test('adaptador real: modelo de dagas, animación, piso, restauración visual y eliminación de recursos Three.js',()=>{
 const hook=require('../juego/core/fh-multimode-save-hook.js'),html=hook.patch(require('./helpers/forest-engine.cjs')().html,'http://localhost/');
 const from=html.indexOf('zoneModels:new Map()'),to=html.indexOf('handDoors(p)',from);assert.ok(from>0&&to>from);
 let time=0;const stories=[new THREE.Group(),new THREE.Group()],context=vm.createContext({THREE,window:{FHSpatialArea:G},floorElev:[0,4],currentFloor:0,stories,performance:{now:()=>time}});
 const world=vm.runInContext('({'+html.slice(from,to)+'})',context),point={floor:0,x:3,y:0,z:0},area={shape:'cube',origin:{x:3,y:0,z:-.762},direction:{x:0,y:0,z:1},size:1.524,width:1.524,height:1.524},zone={id:'cloud',spellId:'cloud-of-daggers',point,area};
 world.renderSpellZones([zone]);assert.equal(stories[0].children.length,1);const group=stories[0].children[0];assert.equal(group.children.length,9);assert.ok(group.children.every(o=>o.geometry&&o.material));
 const blade=group.children[1],before=blade.position.clone();time=1000;world.animateSpellZones();assert.ok(before.distanceTo(blade.position)>.1);
 world.renderSpellZones([zone]);assert.equal(stories[0].children[0],group);
 context.currentFloor=1;world.renderSpellZones([zone]);assert.equal(group.visible,false);context.currentFloor=0;world.renderSpellZones([zone]);assert.equal(group.visible,true);
 let disposed=0;group.children.forEach(o=>{o.geometry.addEventListener('dispose',()=>disposed++);o.material.addEventListener('dispose',()=>disposed++);});world.renderSpellZones([]);assert.equal(stories[0].children.length,0);assert.equal(world.zoneModels.size,0);assert.equal(disposed,18);
 world.renderSpellZones([JSON.parse(JSON.stringify(zone))]);assert.equal(stories[0].children.length,1);assert.notEqual(stories[0].children[0],group);world.renderSpellZones([]);
});
