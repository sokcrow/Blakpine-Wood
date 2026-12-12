'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const THREE=require('../juego/assets/vendor/three.min.js'),G=require('../juego/core/fh-spatial-area.js');
function setup(){
 const html=require('../juego/core/fh-multimode-save-hook.js').patch(require('./helpers/forest-engine.cjs')().html,'http://localhost/');
 const from=html.indexOf('spellLightModels:new Map()'),to=html.indexOf('zoneModels:new Map()',from),window={};
 vm.runInNewContext(fs.readFileSync(require.resolve('../juego/assets/fh-lights.js'),'utf8'),{window});
 const stories=[new THREE.Group(),new THREE.Group()],context=vm.createContext({THREE,window,stories,visibilityDirty:false,roomLightsDirty:false});
 return {world:vm.runInContext('({'+html.slice(from,to)+'})',context),lights:window.FHLights,stories,context,html};
}
test('puerto real: luz brillante y tenue, oclusión, movimiento, piso y limpieza',()=>{
 const {world,lights,stories,context}=setup(),lighting={fixtureLit:()=>false},spec={id:'spell',point:{floor:0,x:0,z:0},brightFt:30,dimFt:30};
 world.renderSpellLights([spec]);a.equal(stories[0].children.length,1);a.ok(context.visibilityDirty&&context.roomLightsDirty);
 let sources=lights.sourcesNear([],lighting,0,0,0,50);a.equal(sources.length,1);a.equal(sources[0].brightRadius,9.144);a.equal(sources[0].dimRadius,18.288);
 a.equal(lights.sourceStrength(sources[0],9,0,[],()=>true),1);a.ok(lights.sourceStrength(sources[0],12,0,[],()=>true)>0);a.equal(lights.sourceStrength(sources[0],19,0,[],()=>true),0);a.equal(lights.sourceStrength(sources[0],1,0,[],()=>false),0);
 const model=stories[0].children[0];world.renderSpellLights([{...spec,point:{floor:1,x:4,z:2}}]);a.equal(stories[0].children.length,0);a.equal(stories[1].children[0],model);a.equal(model.position.x,4);a.equal(lights.sourcesNear([],lighting,0,0,0,50).length,0);
 world.renderSpellLights([]);a.equal(stories[1].children.length,0);a.equal(world.spellLightModels.size,0);a.equal(lights.sourcesNear([],lighting,1,0,0,50).length,0);
});
test('luz sólo tenue admite cero brillante; las fuentes anteriores conservan sus límites',()=>{
 const {world,lights}=setup(),lighting={fixtureLit:()=>false};world.renderSpellLights([{id:'dim',point:{floor:0,x:0,z:0},brightFt:0,dimFt:30},{id:'wall',point:{floor:0,x:1,z:0},brightFt:60,dimFt:60}]);
 const sources=lights.sourcesNear([],lighting,0,0,0,60),dim=sources.find(s=>s.x===0),wall=sources.find(s=>s.x===1);a.equal(dim.brightRadius,0);a.ok(lights.sourceStrength(dim,1,0,[],()=>true)<1);a.equal(wall.dimRadius,36.576);
 lights.setDynamicSource('legacy',{floor:0,x:2,z:0,radius:100,brightRadius:100,dimRadius:100});const legacy=lights.sourcesNear([],lighting,0,0,0,100).find(s=>s.x===2);a.equal(legacy.brightRadius,24);a.equal(legacy.dimRadius,34);
 world.renderSpellLights([]);lights.removeDynamicSource('legacy');
});
test('el marcador del dragón se reconstruye al moverlo, sin dagas ajenas al conjuro',()=>{
 const {html}=setup(),from=html.indexOf('zoneModels:new Map()'),to=html.indexOf('handDoors(p)',from),stories=[new THREE.Group()];
 const context=vm.createContext({THREE,window:{FHSpatialArea:G},stories,currentFloor:0,floorElev:[0],performance:{now:()=>0}}),world=vm.runInContext('({'+html.slice(from,to)+'})',context);
 const z={id:'dragon',spellId:'xge-dragon-ilusorio',point:{floor:0,x:0,z:0},area:{shape:'sphere',origin:{x:0,y:0,z:0},size:2.286}};world.renderSpellZones([z]);a.equal(stories[0].children[0].children.length,1);const first=stories[0].children[0];
 z.point.x=5;z.area.origin.x=5;world.renderSpellZones([z]);a.equal(stories[0].children.length,1);a.notEqual(stories[0].children[0],first);a.equal(stories[0].children[0].userData.center.x,5);world.renderSpellZones([]);a.equal(stories[0].children.length,0);
});
test('armas persistentes: malla única, posición y piso; movimiento, expiración y limpieza',()=>{
 const {html}=setup(),from=html.indexOf('zoneModels:new Map()'),to=html.indexOf('handDoors(p)',from),stories=[new THREE.Group(),new THREE.Group()];
 const context=vm.createContext({THREE,window:{FHSpatialArea:G},stories,currentFloor:0,floorElev:[0,4],performance:{now:()=>5000}}),world=vm.runInContext('({'+html.slice(from,to)+'})',context);
 const z={id:'blade',spellId:'blade-of-disaster',weapon:true,point:{floor:0,x:4,z:2,y:1},area:{shape:'sphere',origin:{x:4,y:1,z:2},size:1.524}};
 world.renderSpellZones([z]);const first=stories[0].children[0];a.equal(first.children.length,3);a.equal(first.children[0].type,'Mesh');a.equal(first.position.x,4);a.equal(first.position.y,1.6);const before=first.children.map(c=>c.position.toArray());world.animateSpellZones();a.deepEqual(first.children.map(c=>c.position.toArray()),before);
 let disposed=0;first.traverse(o=>{if(o.geometry)o.geometry.addEventListener('dispose',()=>disposed++);});z.point={floor:1,x:9,z:3};world.renderSpellZones([z]);a.equal(disposed,3);a.equal(stories[0].children.length,0);a.equal(stories[1].children.length,1);a.equal(stories[1].children[0].visible,false);a.equal(stories[1].children[0].position.x,9);context.currentFloor=1;world.renderSpellZones([z]);a.equal(stories[1].children[0].visible,true);world.renderSpellZones([]);a.equal(stories[1].children.length,0);a.equal(world.zoneModels.size,0);
});
test('órbitas: una esfera por proyectil, movimiento sin recrear mallas y consumo visible',()=>{
 const {html}=setup(),from=html.indexOf('zoneModels:new Map()'),to=html.indexOf('handDoors(p)',from),stories=[new THREE.Group(),new THREE.Group()];
 const context=vm.createContext({THREE,window:{FHSpatialArea:G},stories,currentFloor:0,floorElev:[0,4],performance:{now:()=>5000}}),world=vm.runInContext('({'+html.slice(from,to)+'})',context);
 const z={id:'stars',spellId:'xge-corona-de-estrellas',point:{floor:0,x:4,z:2},orbs:7};world.renderSpellZones([z]);const first=stories[0].children[0],geometry=first.children[0].geometry;a.equal(first.children.length,7);a.ok(first.children.every(o=>o.type==='Mesh'));
 z.point={floor:1,x:9,z:3};world.renderSpellZones([z]);world.animateSpellZones();a.equal(stories[0].children.length,0);a.equal(stories[1].children[0],first);a.equal(first.children[0].geometry,geometry);a.ok(Math.abs(first.children[0].position.x-9)<=.5);a.equal(first.visible,false);
 let disposed=0;first.traverse(o=>{if(o.geometry)o.geometry.addEventListener('dispose',()=>disposed++);});z.orbs=3;world.renderSpellZones([z]);a.equal(disposed,7);a.equal(stories[1].children[0].children.length,3);world.renderSpellZones([]);a.equal(stories[1].children.length,0);
});
test('previsualización de dos impactos usa el puerto real y limpia toda la geometría',()=>{
 const {html}=setup(),from=html.indexOf('previewArea(spec)'),to=html.indexOf('spellLightModels:new Map()',from),scene=new THREE.Scene();
 const context=vm.createContext({THREE,window:{FHSpatialArea:G},scene}),world=vm.runInContext('({'+html.slice(from,to)+'})',context),areas=[0,3].map(x=>({shape:'sphere',origin:{x,y:0,z:0},size:1.524}));
 world.previewArea(areas);a.equal(scene.children.length,1);const model=scene.children[0];a.equal(model.geometry.attributes.position.count,areas.reduce((n,v)=>n+G.create(v).edges().length*2,0));world.previewArea(null);a.equal(scene.children.length,0);a.equal(world.areaPreview,null);
 world.previewArea({shape:'union',areas:[...areas,...areas]});a.equal(scene.children.length,1);a.equal(scene.children[0].geometry.attributes.position.count,areas.reduce((n,v)=>n+G.create(v).edges().length*4,0));world.previewArea(null);a.equal(scene.children.length,0);
});
