'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const V=require('../juego/rules/dnd/fh-dnd-vigia.js');
const FT=.3048;
const pc=(hp=20)=>({id:'player',floor:0,x:0,z:0,hp,maxHp:20});
const foe=(ft,sees=false,floor=0)=>({id:'lobo',floor,x:ft*FT,z:0,seesPlayer:sees});
// Corre la Vigía `seconds` segundos, medio segundo cada vez, con el mismo mundo.
function run(state,world,seconds,start=0){
 let s=state,t=start;
 for(let i=0;i<=seconds*2;i++){s=V.observe(s,world,t);t+=500;}
 return {s,t};
}

test('sin criaturas cerca la tensión se queda en calma',()=>{
 const {s}=run(V.create(),{players:[pc()],hostiles:[foe(200)]},10);
 assert.equal(s.tension,0);assert.equal(s.phase,'calm');
 assert.match(V.view(s).text,/^Calma · 0\/100/);
});
test('una criatura cerca que te ve sube la tensión a Acecho; en otro piso no cuenta',()=>{
 const near=run(V.create(),{players:[pc()],hostiles:[foe(10,true)]},10).s;
 assert.ok(near.tension>35,'tensión '+near.tension);assert.equal(near.phase,'stalk');
 assert.match(V.view(near).text,/te ve/);
 const other=run(V.create(),{players:[pc()],hostiles:[foe(10,true,1)]},10).s;
 assert.equal(other.tension,0);
});
test('la tensión baja sola cuando la criatura se va',()=>{
 const up=run(V.create(),{players:[pc()],hostiles:[foe(5,true)]},10);
 const down=run(up.s,{players:[pc()],hostiles:[]},5,up.t).s;
 assert.ok(down.tension<up.s.tension-10);
 const gone=run(down,{players:[pc()],hostiles:[]},30,up.t+6000).s;
 assert.equal(gone.tension,0);assert.equal(gone.phase,'calm');
});
test('perder PG y oír un golpe suben la tensión un rato',()=>{
 let s=V.observe(V.create(),{players:[pc(20)],hostiles:[]},0);
 s=V.observe(s,{players:[pc(12)],hostiles:[],noises:[{floor:0,x:1,z:1,level:'loud'}]},500);
 const after=run(s,{players:[pc(12)],hostiles:[]},4,1000).s;
 assert.ok(after.tension>20,'tensión '+after.tension);
 assert.match(V.view(after).text,/heridas recientes, ruido reciente/i);
 const later=run(after,{players:[pc(12)],hostiles:[]},40,6000).s;
 assert.equal(later.events.length,0);assert.equal(later.tension,0);
});
test('un ruido lejos de los personajes no cuenta',()=>{
 const s=run(V.observe(V.create(),{players:[pc()],hostiles:[],noises:[{floor:0,x:200*FT,z:0,level:'loud'}]},0),{players:[pc()],hostiles:[]},2,500).s;
 assert.equal(s.tension,0);
});
test('tensión alta sostenida en exploración pide un respiro; en combate solo observa',()=>{
 const world={players:[pc()],hostiles:[foe(5,true),{...foe(5,true),id:'lobo2'},{...foe(10,true),id:'lobo3'}]};
 const explore=run(V.create(),world,V.CONFIG.peakSeconds+15).s;
 assert.equal(explore.phase,'rest');assert.match(V.view(explore).text,/^Respiro/);
 const fight=run(V.create(),{...world,combat:true},V.CONFIG.peakSeconds+15).s;
 assert.equal(fight.phase,'stalk');
 const rested=run(explore,{players:[pc()],hostiles:[]},V.CONFIG.restSeconds+1,999999).s;
 assert.equal(rested.phase,'calm');
});
test('una pausa larga (pestaña dormida) no cuenta como tiempo de juego',()=>{
 const w={players:[pc()],hostiles:[foe(5,true),{...foe(5,true),id:'b'},{...foe(5,true),id:'c'}]};
 const first=V.observe(V.create(),w,0);
 const late=V.observe(first,w,10*60*1000),short=V.observe(first,w,V.CONFIG.maxGapSeconds*1000);
 assert.equal(late.tension,short.tension);assert.equal(late.peakFor,short.peakFor);
 assert.ok(late.peakFor<=V.CONFIG.maxGapSeconds);assert.notEqual(late.phase,'rest');
});
test('la Vigía es pura, no usa el azar de los dados y el motor la carga',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../juego/rules/dnd/fh-dnd-vigia.js'),'utf8');
 assert.doesNotMatch(src,/Math\.random|document\.|FHShadowAI|localStorage/);
 const hook=fs.readFileSync(path.join(__dirname,'../juego/core/fh-multimode-save-hook.js'),'utf8');
 assert.match(hook,/rules\/dnd\/fh-dnd-vigia\.js/);assert.match(hook,/vigiaTick/);
 const engine=fs.readFileSync(path.join(__dirname,'../juego/rules/dnd/fh-dnd-engine.js'),'utf8');
 assert.match(engine,/globalThis\.FHDndVigia/);assert.match(engine,/V\.observe\(vigia/);assert.match(engine,/Vigía · DM/);
});
