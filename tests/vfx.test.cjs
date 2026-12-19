'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const V=require('../juego/assets/fh-vfx.js');
const P=(x,z)=>({floor:0,x,z});
const snap=(o={})=>({revision:1,actors:[{id:'player',pos:P(0,0),hp:20,conditions:[],seen:true},{id:'orc',pos:P(5,0),hp:15,conditions:[],seen:true},{id:'hidden',pos:P(30,0),hp:10,conditions:[],seen:false}],
 positions:{player:P(0,0),orc:P(5,0),hidden:P(30,0)},lastSpell:null,lastMapSpell:null,encounter:null,attacks:[],...o});
test('sin instantánea previa no hay eventos',()=>{assert.deepEqual(V.diff(null,snap()),[]);});
test('conjuro nuevo del jugador produce evento con blancos visibles y tipo',()=>{
 const n=snap({lastSpell:{id:'s1',spellId:'fire-bolt',actorId:'player',events:[{targetId:'orc',hit:true,damage:7,type:'fire'},{targetId:'hidden',hit:true,damage:3}]}});
 n.actors[1]={...n.actors[1],hp:8};
 const ev=V.diff(snap(),n),s=ev.find(e=>e.kind==='spell');
 assert.equal(s.spellId,'fire-bolt');assert.equal(s.targets.length,1);assert.equal(s.type,'fire');
 const d=ev.find(e=>e.kind==='damage');assert.equal(d.amount,7);assert.equal(d.type,'fire');
 assert.equal(V.diff(n,n).length,0,'el mismo conjuro no se repite');
});
test('ataques del jugador: a distancia es flecha, fallo marcado; criaturas ocultas no generan VFX',()=>{
 const n=snap({attacks:[{seq:1,actorId:'player',targetId:'orc',hit:false,critical:false,weapon:'longbow',from:P(0,0),to:P(5,0)},{seq:2,actorId:'player',targetId:'hidden',hit:true,weapon:'longbow',from:P(0,0),to:P(30,0)}]});
 const ev=V.diff(snap(),n).filter(e=>e.kind==='attack');
 assert.equal(ev.length,1);assert.equal(ev[0].arrow,true);assert.equal(ev[0].hit,false);
});
test('ataque de criatura cuerpo a cuerpo y crítico del jugador',()=>{
 const n=snap({encounter:{id:'e1',actorId:'orc',targetId:'player',hit:true,actionId:'greataxe',from:P(1,0),to:P(0,0)},attacks:[{seq:1,actorId:'player',targetId:'orc',hit:true,critical:true,weapon:'longsword',from:P(0,0),to:P(1,0)}]});
 const ev=V.diff(snap(),n).filter(e=>e.kind==='attack');
 assert.equal(ev.length,2);assert.ok(ev.every(e=>!e.ranged));assert.ok(ev.some(e=>e.critical));
});
test('curación, caída y estado nuevo',()=>{
 const n=snap();n.actors[0]={...n.actors[0],hp:25};n.actors[1]={...n.actors[1],hp:0,conditions:['poisoned']};
 const kinds=V.diff(snap(),n).map(e=>e.kind).sort();
 assert.deepEqual(kinds,['condition','damage','fall','heal']);
});
test('auras solo de lo visible, con concentración',()=>{
 const n=snap();n.actors[1].conditions=['frightened'];n.actors[2].conditions=['poisoned'];n.actors[0].concentrating=true;
 const a=V.aurasFor(n).map(x=>x.id+':'+x.kind).sort();
 assert.deepEqual(a,['orc:frightened','player:concentrating']);
});
test('catálogos: estilos por tipo de daño, conjuros conocidos y climas',()=>{
 for(const t of ['fire','cold','lightning','acid','necrotic','radiant','healing'])assert.ok(V.STYLES[t]);
 for(const s of Object.values(V.SPELLS))if(s.type)assert.ok(V.STYLES[s.type],s.type);
 assert.deepEqual([...V.WEATHER].sort(),['clear','dust','embers','fireflies','fog','rain','snow','storm']);
});
test('el motor y el hook cargan y alimentan los VFX',()=>{
 const hook=fs.readFileSync(path.join(__dirname,'../juego/core/fh-multimode-save-hook.js'),'utf8');
 assert.match(hook,/'assets\/fh-vfx\.js'/);assert.match(hook,/FHVfx\.diff\(frame\.fhVfxPrev,snap\)/);
 const eng=fs.readFileSync(path.join(__dirname,'../juego/rules/dnd/fh-dnd-engine.js'),'utf8');
 assert.match(eng,/vfxSnapshot,setWeather,/);
});
