'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../juego/rules/dnd/fh-dnd-dice-physics.js'),G=require('../juego/rules/dnd/fh-dnd-d20-renderer.js'),C=require('../juego/vendor/cannon-es-0.20.0.js');
const sheet=require('../juego/rules/dnd/fh-dnd-sheet.js'),Combat=require('../juego/rules/dnd/fh-dnd-combat.js'),Engine=require('../juego/rules/dnd/fh-dnd-engine.js');
const seeded=start=>{let seed=start;return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);};
function rest(simulation){let state;for(let i=0;i<3700;i++){state=simulation.step(1/120);if(state.phase!=='rolling')return state;}assert.fail('No terminó la simulación');}
function top(body){return G.faces.map(f=>({number:f.number,up:G.rotateQuaternion(f.normal,body.quaternion)[1]})).sort((a,b)=>b.up-a.up)[0];}
test('1500 lanzamientos terminan sobre una cara, sin repetir ni consumir más azar al asentarse',()=>{
 const random=seeded(8291),seen=new Set(),times=[];
 for(let i=0;i<1500;i++){
  let draws=0;const count=i%2+1,source=i<10?()=>i/10:random;
  const sim=P.launch({random:()=>{draws++;return source();},count,impulse:{x:i%5-2,z:i%7-3}}),initialDraws=draws;
  assert.equal(initialDraws,12*count);
  const state=rest(sim);times.push(state.elapsed);assert.equal(state.phase,'settled','Lanzamiento '+i);assert.equal(draws,initialDraws,'No se vuelve a lanzar');
  state.bodies.forEach((b,j)=>{
   const upper=top(b);assert.ok(upper.up>.999);assert.equal(state.dice[j],upper.number);seen.add(upper.number);
   const heights=G.vertices.map(v=>G.rotateQuaternion(v.map(n=>n*state.radius),b.quaternion)[1]+b.position[1]).sort((a,b)=>a-b);
   assert.ok(heights[0]>-.0001&&heights[2]<.0001,'Debe apoyar una cara completa en el suelo');
  });
  assert.deepEqual(sim.step(1),state,'La postura final no se modifica');
 }
 times.sort((a,b)=>a-b);assert.ok(times[750]<1.6);assert.ok(times[1425]<2.3);assert.ok(times.at(-1)<3.5);
 assert.equal(seen.size,20);
});
test('los 120 casos de la bandeja anterior, incluidos sus atascos, ahora se asientan',()=>{
 const random=seeded(8291);
 for(let i=0;i<120;i++)assert.equal(rest(P.launch({random,count:i%2+1,impulse:{x:i%3-1,z:i%5-2}})).phase,'settled','Caso anterior '+i);
});
test('entrada simétrica y fuerte impulso opuesto conservan giro y apoyan una cara',()=>{
 for(const count of [1,2]){
  const sim=P.launch({random:()=>.5,count,impulse:{x:-1.5,z:0}}),state=rest(sim);
  assert.equal(state.phase,'settled');assert.ok(state.bodies.every(b=>top(b).up>.999));
 }
});
test('dos dados tienen superficies y vistas independientes sin superponerse',()=>{
 const state=rest(P.launch({random:seeded(91),count:2}));assert.equal(state.phase,'settled');
 const scene=G.physicalScene(state);assert.equal(scene.views.length,2);
 for(let i=0;i<2;i++){
  const view=scene.views[i];assert.deepEqual(view.clip,[180*i,0,180,270]);
  assert.ok(view.faces.some(f=>f.upper&&f.number===state.dice[i]));
  const own=G.physicalScene({...state,viewFraction:.5,bodies:[state.bodies[i]],dice:[state.dice[i]]});
  assert.deepEqual(view.faces.map(f=>f.normal),own.faces.map(f=>f.normal));
 }
 const clips=[],attrs={},ctx=new Proxy({rect:(...args)=>clips.push(args)},{get:(obj,key)=>obj[key]||(()=>{})});
 const canvas={style:{},getContext:()=>ctx,setAttribute:(k,v)=>attrs[k]=v},host={append(){}};
 const renderer=G.create({document:{createElement:()=>canvas},host,size:360});const before=JSON.stringify(state);
 renderer.draw({state});assert.deepEqual(clips,[[0,0,180,270],[180,0,180,270]]);assert.equal(attrs['data-face'],state.dice.join(','));assert.equal(JSON.stringify(state),before);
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
test('el lanzamiento recorre el suelo y rebota después de caer, sin que la cámara lo recentre',()=>{
 const sim=P.launch({random:seeded(19)});let previous=sim.snapshot(),delta=0,bounced=false;
 for(let i=0;i<300;i++){
  const state=sim.step(1/120),next=state.bodies[0].position[1]-previous.bodies[0].position[1];
  if(delta<-.0001&&next>.0001)bounced=true;delta=next;previous=state;if(state.phase!=='rolling')break;
 }
 assert.equal(bounced,true);assert.ok(Math.hypot(previous.bodies[0].position[0],previous.bodies[0].position[2])>.015);
 const state=rest(sim),left=structuredClone(state),right=structuredClone(state);left.bodies[0].position=[-.0125,.008125,0];right.bodies[0].position=[.01,.008125,0];
 const center=s=>{const fs=G.physicalScene(s).faces;return fs.reduce((n,f)=>n+f.center[0],0)/fs.length;};assert.ok(center(right)-center(left)>50,'El movimiento debe verse contra el suelo fijo');
});
test('la cámara mantiene visibles las caras mientras avanzan y rebotan uno o dos dados',()=>{
 for(let i=1;i<=25;i++){
  const sim=P.launch({random:seeded(i),count:i%2+1,impulse:{x:2,z:-2}});
  for(let j=0;j<400;j++){
   const state=sim.step(1/120);
   if(j%15===0||state.phase==='settled')for(const view of G.physicalScene(state).views||[G.physicalScene(state)]){
    const [x,y,w,h]=view.clip||[0,0,360,270];
    const xs=view.faces.flatMap(f=>f.points.map(p=>p[0]));assert.ok(Math.max(...xs)-Math.min(...xs)>50,'La cara debe permanecer legible');
    for(const face of view.faces)for(const p of face.points){assert.ok(p[0]>=x&&p[0]<=x+w);assert.ok(p[1]>=y&&p[1]<=y+h);}
   }
   if(state.phase!=='rolling')break;
  }
 }
});
test('preparación inmóvil: posición/cara diversas, el mismo cuerpo sale al pulsar y no consume más azar',()=>{
 const random=seeded(19283),faces=new Set(),quadrants=new Set();
 for(let i=0;i<60;i++){
  let calls=0;const sim=P.launch({random:()=>{calls++;return random();},prepare:true,count:1}),ready=sim.snapshot(),draws=calls;
  assert.equal(ready.phase,'ready');assert.equal(ready.radius,.01);assert.deepEqual(sim.step(1),ready);
  const b=ready.bodies[0];faces.add(top(b).number);quadrants.add(Math.sign(b.position[0])+':'+Math.sign(b.position[2]));
  const started=sim.start({x:.5,z:-.5});assert.equal(started.phase,'rolling');assert.deepEqual(started.bodies,ready.bodies);assert.equal(calls,draws);
  sim.step(.1);const after=sim.snapshot();assert.notDeepEqual(after.bodies,ready.bodies);assert.deepEqual(sim.start({x:2,z:2}),after,'No se relanza un cuerpo en movimiento');assert.equal(calls,draws);
 }
 assert.ok(faces.size>15);assert.equal(quadrants.size,4);
});
test('dados pequeños salen con varios rebotes medibles, no con una caída amortiguada',()=>{
 const random=seeded(913);
 for(let k=0;k<50;k++){
  const sim=P.launch({random});let last=sim.snapshot().bodies[0].position[1],delta=0,bottom=null,bounces=0;
  for(let i=0;i<1200;i++){
   const state=sim.step(1/240),y=state.bodies[0].position[1],next=y-last;
   if(delta<0&&next>0)bottom=last;
   if(delta>0&&next<=0&&bottom!==null){if(last-bottom>.002)bounces++;bottom=null;}
   delta=next;last=y;if(state.phase!=='rolling')break;
  }
  assert.ok(bounces>=2,'Cada lanzamiento de la muestra debe tener varios rebotes de más de 2 mm');
 }
});
