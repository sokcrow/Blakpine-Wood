'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../juego/rules/dnd/fh-dnd-dice-physics.js'),G=require('../juego/rules/dnd/fh-dnd-d20-renderer.js'),C=require('../juego/vendor/cannon-es-0.20.0.js');
const sheet=require('../juego/rules/dnd/fh-dnd-sheet.js'),Combat=require('../juego/rules/dnd/fh-dnd-combat.js'),Engine=require('../juego/rules/dnd/fh-dnd-engine.js');
const seeded=start=>{let seed=start;return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);};
function rest(simulation){let state;for(let i=0;i<1900;i++){state=simulation.step(1/120);if(state.phase!=='rolling')return state;}assert.fail('No terminó la simulación');}
function top(body){return G.faces.map(f=>({number:f.number,up:G.rotateQuaternion(f.normal,body.quaternion)[1]})).sort((a,b)=>b.up-a.up)[0];}
test('120 lanzamientos con choques: no atraviesan el suelo/bordes, cara superior real o repetición manual',()=>{
 const random=seeded(8291),seen=new Set();let settled=0,cocked=0;
 for(let i=0;i<120;i++){
  const sim=P.launch({random,count:i%2+1,impulse:{x:i%3-1,z:i%5-2}});let state;
  for(let f=0;f<1900;f++){
   state=sim.step(1/120);
   for(const b of state.bodies){assert.ok(b.position[1]>0);assert.ok(Math.abs(b.position[0])<3.4);assert.ok(Math.abs(b.position[2])<2.7);}
   if(state.phase!=='rolling')break;
  }
  if(state.phase==='settled'){
   settled++;state.bodies.forEach((b,j)=>{const upper=top(b);assert.ok(upper.up>.985);assert.equal(state.dice[j],upper.number);seen.add(upper.number);});
  }else{cocked++;assert.equal(state.phase,'cocked');assert.equal(state.dice,null);}
  assert.deepEqual(sim.step(1),state,'La postura final no se modifica');
 }
 assert.ok(settled>90);assert.ok(cocked>0);assert.equal(seen.size,20);
});
test('misma entrada reproduce física; impulsos distintos cambian la trayectoria, sin bucle prefijado',()=>{
 const a=P.launch({random:seeded(23)}),b=P.launch({random:seeded(23)}),c=P.launch({random:seeded(23),impulse:{x:2,z:-1}});
 for(let i=0;i<50;i++){const x=a.step(1/120);assert.deepEqual(b.step(1/120),x);c.step(1/120);}
 assert.notDeepEqual(a.snapshot().bodies,c.snapshot().bodies);assert.deepEqual(rest(a),rest(b));
 assert.throws(()=>P.launch({random:()=>1}));assert.throws(()=>P.launch({count:3}));
});
test('proyección usa el mismo cuaternión del sólido y no gira la cara al revelar',()=>{
 const state=rest(P.launch({random:seeded(23)}));assert.equal(state.phase,'settled');const original=JSON.stringify(state),scene=G.physicalScene(state);
 assert.equal(JSON.stringify(state),original);assert.ok(scene.faces.some(f=>f.upper&&f.number===state.dice[0]));
 const b=state.bodies[0],q=new C.Quaternion(...b.quaternion),v=new C.Vec3(.3,.4,.5),out=new C.Vec3();q.vmult(v,out);
 const rendered=G.rotateQuaternion([.3,.4,.5],b.quaternion);assert.ok(Math.hypot(...rendered.map((n,i)=>n-[out.x,out.y,out.z][i]))<1e-12);
});
test('habilidad/salvación usan caras físicas, incluida ventaja, sin consumir otro D20',()=>{
 const p=sheet.createPilot(),random=()=>{throw Error('Segunda tirada prohibida');};
 for(const kind of ['skill','save']){const id=kind==='skill'?'perception':'str';
  assert.equal(sheet.testD20(p,kind,id,{dc:15,dice:[7],random}).roll,7);
  assert.deepEqual(sheet.testD20(p,kind,id,{dc:15,dice:[2,19],advantage:true,random}).dice,[2,19]);
  assert.equal(sheet.testD20(p,kind,id,{dc:15,dice:[2,19],advantage:true,random}).roll,19);
  assert.equal(sheet.testD20(p,kind,id,{dc:15,dice:[2,19],disadvantage:true,random}).roll,2);
  assert.throws(()=>sheet.testD20(p,kind,id,{dc:15,dice:[21],random}));
  assert.throws(()=>sheet.testD20(p,kind,id,{dc:15,dice:[2],advantage:true,random}));
 }
});
test('motor: cara física llega a prueba y ataque; solo daño usa RNG; revisión/alcance se revalidan',()=>{
 let prepared,calls=0,hits=0,writes=0,reachable=true;
 globalThis.FHDndRollUI={create:()=>({request:(spec,run)=>{prepared={spec,run};return true;},tick(){},close(){}})};globalThis.FH_DND_ROLL_TEXT={invalid:'Inválido'};
 const state={dnd:Combat.initialState(sheet.createPilot())};
 const session=Engine.create({document:{},gameState:state,identity:{characterId:'self',rulesetId:'dnd'},sessionId:'physical',readPlayer:()=>({}),readMinute:()=>0,save(){writes++;},notice(){},random:()=>{calls++;return .5;},targetPort:{read:id=>id==='dummy'?{id,type:'training_dummy'}:null,list:()=>[{id:'dummy',type:'training_dummy'}],canAttack:()=>reachable,receiveHit(){hits++;}}});
 try{
  session.rollSkill('perception',15);const skill=prepared.run([17]);assert.equal(skill.roll,17);assert.equal(calls,0);
  session.rollSave('str',15,{advantage:true});assert.equal(prepared.run([3,18]).roll,18);assert.equal(calls,0);
  session.attack('dummy');const miss=prepared.run([1]);assert.equal(miss.roll,1);assert.equal(miss.hit,false);assert.equal(calls,1);
  session.attack('dummy');const hit=prepared.run([19]);assert.equal(hit.roll,19);assert.equal(hit.hit,true);assert.equal(calls,2);assert.equal(hits,2);
  session.attack('dummy');const critical=prepared.run([20]);assert.equal(critical.roll,20);assert.equal(critical.critical,true);assert.equal(calls,4);assert.equal(hits,3);
  session.attack('dummy');reachable=false;assert.equal(prepared.run([20]),null);assert.equal(calls,4);const before=writes;
  session.rollSkill('perception',15);state.dnd.revision++;assert.equal(prepared.run([20]),null);assert.equal(calls,4);assert.equal(writes,before);
 }finally{session.close();delete globalThis.FHDndRollUI;delete globalThis.FH_DND_ROLL_TEXT;}
});
test('build de navegador carga vendor, geometría y física sin require ni CDN',()=>{
 const vm=require('node:vm'),fs=require('node:fs'),context=vm.createContext({performance});
 for(const file of ['juego/vendor/cannon-es-0.20.0.js','juego/rules/dnd/fh-dnd-d20-renderer.js','juego/rules/dnd/fh-dnd-dice-physics.js'])vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
 const state=rest(context.FHDndDicePhysics.launch({random:seeded(23)}));assert.equal(state.phase,'settled');assert.equal(state.dice[0],top(state.bodies[0]).number);
});
