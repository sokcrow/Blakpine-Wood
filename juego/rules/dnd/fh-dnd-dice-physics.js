/* La cara sale del reposo físico. No se modifica el cuaternión para elegir resultados. */
(function(root,factory){const node=typeof module==='object'&&module.exports;const api=factory(node?require('../../vendor/cannon-es-0.20.0.js'):root.FHDndCannon,node?require('./fh-dnd-d20-renderer.js'):root.FHDndD20Renderer);if(node)module.exports=api;else root.FHDndDicePhysics=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C,G){
 'use strict';const radius=.8,dt=1/120;
 function upperFace(q){
  let best=null;
  for(const f of G.faces){const n=new C.Vec3(...f.normal),out=new C.Vec3();q.vmult(n,out);if(!best||out.y>best.up)best={value:f.number,up:out.y};}
  return best;
 }
 function launch({random=Math.random,count=1,impulse={x:0,z:0}}={}){
  if(![1,2].includes(count)||typeof random!=='function')throw Error('DND_DICE_LAUNCH_INVALID');
  const unit=()=>{const r=random();if(!Number.isFinite(r)||r<0||r>=1)throw Error('DND_DICE_RANDOM_INVALID');return r;},signed=()=>unit()*2-1;
  // Independent flat throwing surfaces: no rim or neighbouring die can prop a body up.
  const worlds=[],bodies=[];
  const shape=new C.ConvexPolyhedron({vertices:G.vertices.map(v=>new C.Vec3(...v.map(n=>n*radius))),faces:G.faces.map(f=>[...f.ids])});
  for(let i=0;i<count;i++){
   const world=new C.World({gravity:new C.Vec3(0,-45,0),allowSleep:true});world.solver.iterations=20;world.solver.tolerance=.000001;
   world.defaultContactMaterial.friction=.55;world.defaultContactMaterial.restitution=.38;
   const floor=new C.Body({mass:0,shape:new C.Plane()});floor.quaternion.setFromEuler(-Math.PI/2,0,0);world.addBody(floor);
   const b=new C.Body({mass:1,shape,position:new C.Vec3(-1.4,1.6+unit()*.25,-.2+unit()*.4),linearDamping:.28,angularDamping:.35,allowSleep:false,sleepSpeedLimit:.08,sleepTimeLimit:.18});
   const u=unit(),a=unit()*Math.PI*2,v=unit()*Math.PI*2;b.quaternion.set(Math.sqrt(1-u)*Math.sin(a),Math.sqrt(1-u)*Math.cos(a),Math.sqrt(u)*Math.sin(v),Math.sqrt(u)*Math.cos(v));
   b.velocity.set(4.2+signed()+Math.max(-.8,Math.min(.8,impulse.x||0)),.2+unit()*.4,signed()*.5+Math.max(-.8,Math.min(.8,impulse.z||0)));
   b.angularVelocity.set(signed()*14,signed()*10,-12+signed()*6);
   // A throw starts tumbling, including degenerate RNG inputs; never adjust spin after landing.
   const tumble=Math.hypot(b.angularVelocity.x,b.angularVelocity.z);
   if(tumble<3){if(tumble>1e-8){b.angularVelocity.x*=3/tumble;b.angularVelocity.z*=3/tumble;}else{b.angularVelocity.x=3;b.angularVelocity.z=1.5;}}
   world.addBody(b);bodies.push(b);worlds.push(world);
  }
  let elapsed=0,phase='rolling',values=null,accumulator=0;
  function snapshot(){return {phase,elapsed,dice:values?[...values]:null,radius,bodies:bodies.map(b=>({position:[b.position.x,b.position.y,b.position.z],quaternion:[b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w]}))};}
  function step(seconds){
   if(phase!=='rolling')return snapshot();
   accumulator+=Math.max(0,Math.min(.1,Number.isFinite(seconds)?seconds:0));
   while(accumulator>=dt&&phase==='rolling'){
    worlds.forEach(world=>world.step(dt));accumulator-=dt;elapsed+=dt;
    // Sleep only after a real face has settled; never freeze an edge during the final wobble.
    bodies.forEach(b=>{b.allowSleep=upperFace(b.quaternion).up>.999;if(!b.allowSleep)b.wakeUp();});
    if(elapsed>.5&&bodies.every(b=>b.sleepState===C.Body.SLEEPING)){
     const faces=bodies.map(b=>upperFace(b.quaternion));
     values=faces.map(f=>f.value);phase='settled';
    }
    if(elapsed>=30&&phase==='rolling')phase='error';
   }return snapshot();
  }
  return Object.freeze({step,snapshot});
 }
 return Object.freeze({launch,upperFace});
});
