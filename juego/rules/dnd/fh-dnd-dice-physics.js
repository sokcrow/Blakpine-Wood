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
  const world=new C.World({gravity:new C.Vec3(0,-9.82,0),allowSleep:true});world.solver.iterations=20;world.solver.tolerance=.00001;
  const material=new C.Material('dice-tray');world.defaultContactMaterial.friction=.45;world.defaultContactMaterial.restitution=.32;
  function box(x,y,z,hx,hy,hz){const b=new C.Body({mass:0,material,shape:new C.Box(new C.Vec3(hx,hy,hz)),position:new C.Vec3(x,y,z)});world.addBody(b);}
  box(0,-.15,0,3.2,.15,2.4);box(-3.3,2.5,0,.1,2.5,2.5);box(3.3,2.5,0,.1,2.5,2.5);box(0,2.5,-2.5,3.3,2.5,.1);box(0,2.5,2.5,3.3,2.5,.1);
  const shape=new C.ConvexPolyhedron({vertices:G.vertices.map(v=>new C.Vec3(...v.map(n=>n*radius))),faces:G.faces.map(f=>[...f.ids])});
  const bodies=[];
  for(let i=0;i<count;i++){
   const b=new C.Body({mass:1,material,shape,position:new C.Vec3(count===1?-.9:(i?1.1:-1.1),2.4+unit()*.6,-.6+unit()*1.2),linearDamping:.12,angularDamping:.18,allowSleep:true,sleepSpeedLimit:.12,sleepTimeLimit:.6});
   const u=unit(),a=unit()*Math.PI*2,v=unit()*Math.PI*2;b.quaternion.set(Math.sqrt(1-u)*Math.sin(a),Math.sqrt(1-u)*Math.cos(a),Math.sqrt(u)*Math.sin(v),Math.sqrt(u)*Math.cos(v));
   b.velocity.set(1.5+signed()*2+Math.max(-2,Math.min(2,impulse.x||0)),.5+unit()*1.5,signed()*2+Math.max(-2,Math.min(2,impulse.z||0)));
   b.angularVelocity.set(signed()*15,signed()*15,signed()*15);world.addBody(b);bodies.push(b);
  }
  let elapsed=0,phase='rolling',values=null,accumulator=0;
  function snapshot(){return {phase,elapsed,dice:values?[...values]:null,radius,bodies:bodies.map(b=>({position:[b.position.x,b.position.y,b.position.z],quaternion:[b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w]}))};}
  function step(seconds){
   if(phase!=='rolling')return snapshot();
   accumulator+=Math.max(0,Math.min(.1,Number.isFinite(seconds)?seconds:0));
   while(accumulator>=dt&&phase==='rolling'){
    world.step(dt);accumulator-=dt;elapsed+=dt;
    if(elapsed>.5&&bodies.every(b=>b.sleepState===C.Body.SLEEPING)){
     const faces=bodies.map(b=>upperFace(b.quaternion));
     if(faces.every(f=>f.up>.985)){values=faces.map(f=>f.value);phase='settled';}else phase='cocked';
    }
    if(elapsed>=15&&phase==='rolling')phase='cocked';
   }return snapshot();
  }
  return Object.freeze({step,snapshot});
 }
 return Object.freeze({launch,upperFace});
});
