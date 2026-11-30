/* Cuerpo pequeño en metros; el resultado procede de su cara superior en reposo. */
(function(root,factory){const node=typeof module==='object'&&module.exports;const api=factory(node?require('../../vendor/cannon-es-0.20.0.js'):root.FHDndCannon,node?require('./fh-dnd-d20-renderer.js'):root.FHDndD20Renderer);if(node)module.exports=api;else root.FHDndDicePhysics=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C,G){
 'use strict';const radius=.01,dt=1/240,mass=.004;
 function upperFace(q){
  let best=null;
  for(const f of G.faces){const n=new C.Vec3(...f.normal),out=new C.Vec3();q.vmult(n,out);if(!best||out.y>best.up)best={value:f.number,up:out.y};}
  return best;
 }
 function launch({random=Math.random,count=1,impulse={x:0,z:0},prepare=false}={}){
  if(![1,2].includes(count)||typeof random!=='function')throw Error('DND_DICE_LAUNCH_INVALID');
  const unit=()=>{const r=random();if(!Number.isFinite(r)||r<0||r>=1)throw Error('DND_DICE_RANDOM_INVALID');return r;},signed=()=>unit()*2-1;
  const worlds=[],bodies=[];
  for(let i=0;i<count;i++){
   const world=new C.World({gravity:new C.Vec3(0,-9.82,0),allowSleep:true});world.solver.iterations=20;world.solver.tolerance=1e-8;
   world.defaultContactMaterial.friction=.24;world.defaultContactMaterial.restitution=.62;
   const floor=new C.Body({mass:0,shape:new C.Plane()});floor.quaternion.setFromEuler(-Math.PI/2,0,0);world.addBody(floor);
   const angle=unit()*Math.PI*2,start=.025+unit()*.02,height=.025+unit()*.02;
   const shape=new C.ConvexPolyhedron({vertices:G.vertices.map(v=>new C.Vec3(...v.map(n=>n*radius))),faces:G.faces.map(f=>[...f.ids])});
   const b=new C.Body({mass,shape,position:new C.Vec3(Math.cos(angle)*start,height,Math.sin(angle)*start),linearDamping:.1,angularDamping:.2,allowSleep:false,sleepSpeedLimit:.04,sleepTimeLimit:.15});
   const u=unit(),a=unit()*Math.PI*2,v=unit()*Math.PI*2;b.quaternion.set(Math.sqrt(1-u)*Math.sin(a),Math.sqrt(1-u)*Math.cos(a),Math.sqrt(u)*Math.sin(v),Math.sqrt(u)*Math.cos(v));
   const speed=.65+unit()*.55,direction=angle+Math.PI+signed()*.35;
   b.velocity.set(Math.cos(direction)*speed,.15+unit()*.2,Math.sin(direction)*speed);
   b.angularVelocity.set(signed()*70,signed()*70,signed()*70);
   const tumble=Math.hypot(b.angularVelocity.x,b.angularVelocity.z);
   if(tumble<30){if(tumble>1e-8){b.angularVelocity.x*=30/tumble;b.angularVelocity.z*=30/tumble;}else{b.angularVelocity.x=30;b.angularVelocity.z=45;}}
   world.addBody(b);bodies.push(b);worlds.push(world);
  }
  let elapsed=0,phase='ready',values=null,accumulator=0;
  function snapshot(){return {phase,elapsed,dice:values?[...values]:null,radius,bodies:bodies.map(b=>({position:[b.position.x,b.position.y,b.position.z],quaternion:[b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w]}))};}
  function start(throwImpulse={x:0,z:0}){
   if(phase!=='ready')return snapshot();
   const bounded=n=>Math.max(-2,Math.min(2,Number.isFinite(n)?n:0));
   for(const b of bodies)b.applyImpulse(new C.Vec3(bounded(throwImpulse.x)*.0015,0,bounded(throwImpulse.z)*.0015));
   phase='rolling';return snapshot();
  }
  function step(seconds){
   if(phase!=='rolling')return snapshot();
   accumulator+=Math.max(0,Math.min(.1,Number.isFinite(seconds)?seconds:0));
   while(accumulator>=dt&&phase==='rolling'){
    worlds.forEach(world=>world.step(dt));accumulator-=dt;elapsed+=dt;
    bodies.forEach(b=>{b.allowSleep=upperFace(b.quaternion).up>.999;if(!b.allowSleep)b.wakeUp();});
    if(elapsed>.25&&bodies.every(b=>b.sleepState===C.Body.SLEEPING)){values=bodies.map(b=>upperFace(b.quaternion).value);phase='settled';}
    if(elapsed>=15&&phase==='rolling')phase='error';
   }return snapshot();
  }
  if(!prepare)start(impulse);
  return Object.freeze({start,step,snapshot});
 }
 return Object.freeze({launch,upperFace});
});
