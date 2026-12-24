/* Proyección local de los envíos: trayectos sobre el terreno, velocidad y paso seguro.
 * El libro sigue siendo autoridad de carga y reloj; los cuerpos nunca se trasladan por el carro. */
(function(root,factory){
 const api=Object.freeze(factory());
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.FHMundoTransporte=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const {hypot,atan2,sin,cos,PI}=Math,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const routes={
  puerto:{park:[8,-7,PI],out:[[8,-7],[8,-10],[4,-13],[0,-17],[0,-43],[0,-49]],road:'camino-puerto-villa'},
  villa:{park:[10,-70,PI/2],in:[[0,-78],[0,-74],[4,-70],[10,-70]],out:[[10,-70],[5,-70],[0,-74],[0,-78]],road:'camino-villa-odhar',inRoad:'camino-puerto-villa'},
  odhar:{park:[18,16,0],in:[[0,5],[0,7],[10,7],[15,7],[18,12],[18,16]],inRoad:'camino-villa-odhar'}
 };
 const length=pts=>pts.slice(1).reduce((n,p,i)=>n+hypot(p[0]-pts[i][0],p[1]-pts[i][1]),0);
 function sample(pts,k){let d=clamp(k,0,1)*length(pts);
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],n=hypot(dx,dz);if(d<=n||i===pts.length-1){const t=clamp(d/n,0,1);return {x:a[0]+dx*t,z:a[1]+dz*t,yaw:atan2(dx,dz)};}d-=n;}
 }
 // Cuerpo del carro [ancho 2.3; z ±1.4], tiro [z 1 a 4.85]. Se comprueba todo el volumen, no solo el eje.
 function footprint(p,r=.45){return [{x:p.x,z:p.z,yaw:p.yaw,w:1.13+r,min:-1.45-r,max:1.45+r},{x:p.x,z:p.z,yaw:p.yaw,w:.47+r,min:1.25-r,max:4.88+r}];}
 function blocked(p,bodies,r=.45){const c=cos(p.yaw),s=sin(p.yaw);return bodies.some(b=>{if(!b||b[1]<p.y-1||b[1]>p.y+2.7)return false;const dx=b[0]-p.x,dz=b[2]-p.z,u=dx*c-dz*s,v=dx*s+dz*c;return footprint(p,r).some(f=>Math.abs(u)<=f.w&&v>=f.min&&v<=f.max);});}
 // Comprueba también el arco del caballo cuando el eje cambia de dirección.
 function sweep(a,b,safe){
   const angle=Math.atan2(sin(b.yaw-a.yaw),cos(b.yaw-a.yaw)),n=Math.max(1,Math.ceil(Math.abs(angle)/.12),Math.ceil(hypot(b.x-a.x,b.z-a.z)/.15));
   for(let i=1;i<=n;i++){const t=i/n;if(!safe({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,yaw:a.yaw+angle*t}))return false;}
   return true;
 }
 const last=(qs,f)=>qs.filter(f).sort((a,b)=>b.depart-a.depart)[0];
 const localMinutes=12;
 const positive=c=>Object.values(c||{}).some(n=>n>0);
 // Durante la descarga, no queda la misma carga flotando en carro y muelle.
 function unload(t,minute){
   if(!t)return {remaining:{},unloaded:{}};
   const f=t.status==='descargando'?clamp((minute-t.arrive)/Math.max(1,t.unloadAt-t.arrive),0,1):0;
   const rows=Object.entries(t.cargo||{}),remaining={},unloaded={};
   for(const [id,n] of rows){const done=Math.floor(n*f);if(n-done>0)remaining[id]=n-done;if(done>0)unloaded[id]=done;}
   return {remaining,unloaded};
 }
 function plan(tag,world){
  const map=routes[tag];if(!map)return null;
  const {minute,shipments,stock}=world, out=last(shipments,t=>t.road===map.road&&t.from===tag&&t.status!=='perdido'&&t.status!=='entregado'), incoming=last(shipments,t=>t.road===map.inRoad&&t.to===tag&&['en_camino','descargando'].includes(t.status));
  if(out&&minute>=out.depart){const k=clamp((minute-out.depart)/localMinutes,0,1);return {path:map.out,k,id:out.id+'-salida',cargo:out.cargo||{},loaded:positive(out.cargo),visible:k<1,park:map.park};}
  if(incoming){
   const k=clamp(1-(incoming.arrive-minute)/localMinutes,0,1);
   if(k>0)return {path:map.in,k,id:incoming.id+'-entrada',visible:true,cargo:unload(incoming,minute).remaining,loaded:positive(unload(incoming,minute).remaining),park:map.park};
  }
  // Un vehículo local vacío espera; el libro decide cuándo hay carga reservada.
  const cargo=world.nextLoads?.[tag]||{};
  return {path:null,k:0,id:tag+'-local',visible:true,cargo,loaded:positive(cargo),park:map.park};
 }
 function pose(plan){return plan.path?sample(plan.path,plan.k):{x:plan.park[0],z:plan.park[1],yaw:plan.park[2]};}
 // El seguimiento de ruta suaviza saltos de reloj y no cruza un cuerpo o suelo no apto.
 // Si se carga muy tarde o no hay observador próximo se puede aplicar directamente la proyección.
 function step(current,target,dt,safe,rate=1.7){
  if(!current||!target||current.id!==target.id)return null;
  const k=target.path?Math.min(target.k,current.k+rate*dt/Math.max(1,length(target.path))):0;
  const next={...target,k,visible:target.visible||k<1};return sweep(pose(current),pose(next),safe)?next:{...current,cargo:target.cargo,loaded:target.loaded};
 }
 function solids(p,y,F){const horse=F.turned(0,3.12,p.yaw);return [F.box(p.x,y+.25,p.z,2.26,1.30,2.65,p.yaw,{hidden:true}),F.box(p.x+horse[0],y+.5,p.z+horse[1],.85,1.33,2.5,p.yaw,{hidden:true})];}
 // Marcha a partir de metros recorridos, nunca del reloj de pared.
 function motion(prev,next,dt,state={distance:0,stride:0}) {
   const delta=prev&&next?hypot(next.x-prev.x,next.z-prev.z):0;
   const moved=delta<=Math.max(.25,Math.max(0,dt)*2.4)?delta:0;
   const wanted=dt>0?clamp(moved/dt/1.1,0,1):0;
   return {distance:state.distance+moved,stride:state.stride+(wanted-state.stride)*clamp(dt*8,0,1),moved};
 }
 function animation(part,state){
   if(part.kind==='wheel')return {angle:state.distance/part.radius%(2*PI),lift:0};
   const phase=state.distance/1.42*2*PI+(part.phase||0)*2*PI;
   const swing=sin(phase);return {angle:swing*.32*state.stride,lift:Math.max(0,cos(phase))*.09*state.stride};
 }
 // Marcha de cuatro tiempos. El tramo de apoyo recorre exactamente los
 // metros del caballo: la pezuña permanece fija en el suelo, y al despegar
 // pasa de atrás hacia delante con arco. Suavizamos el arranque y reposo.
 const horseBob=state=>state.stride*(-.10+.013*cos(state.distance/1.48*4*PI));
 function gait(part,state){
   const cycle=1.48,stance=.61,u=((state.distance/cycle+(part.phase||0))%1+1)%1,half=cycle*stance/2;
   const k=u<stance?u/stance:(u-stance)/(1-stance),s=k*k*(3-2*k);
   const z=u<stance?half-cycle*u:-half+2*half*s;
   const lift=u<stance?0:.22*sin(PI*k)**2;
   const hip=[part.hip[0],part.hip[1]+horseBob(state),part.hip[2]];
   return {hip,z:hip[2]+z*state.stride,lift:lift*state.stride,stance:u<stance};
 }
 function mount(view,spec,solver){
   const node=view.model(spec.body,{priority:true});
   const parts=spec.parts.map(part=>{const mesh=view.model(part.list);mesh.position.set(...part.pivot);node.add(mesh);return {part,mesh};});
   // Sombra suave de contacto, también disponible en vista sencilla.
   let shadow=null;if(view.blob){shadow=view.blob();shadow.position.set(0,.028,spec.parts.some(p=>p.kind==='wheel')?3.12:0);shadow.rotation.x=-PI/2;shadow.scale.set(1.45,2.8,1);shadow.material.opacity=.52;node.add(shadow);}
   return {node,parts,solver,shadow,prev:null,clock:0,motion:{distance:0,stride:0}};
 }
 function removeRig(view,rig){rig.shadow?.material?.dispose();view.unmodel(rig.node);
 }
 function buildRig(view,C){return mount(view,C.wagonRig({horseTint:'#885a3a',detail:view.state?.shadows===false?'medium':true}),C.horseLeg);}
 function buildHorse(view,C,o={}){return mount(view,C.horseRig(o),C.horseLeg);}
 function poseRig(rig,p,y,dt){
   rig.motion=motion(rig.prev,p,dt,rig.motion);rig.prev={...p};rig.clock+=Math.max(0,dt);
   rig.node.position.set(p.x,y,p.z);rig.node.rotation.y=p.yaw;
   const walk=rig.motion.distance/1.48*2*PI,t=rig.clock,v=rig.motion.stride;
   // El mismo cálculo cinemático mueve articulaciones y pezuña del mismo lado.
   const legs=new Map();
   for(const {part,mesh} of rig.parts){
     if(part.kind==='wheel'){mesh.rotation.x=animation(part,rig.motion).angle;continue;}
     if(part.hip){
       const id=part.hip.join(',');let pose=legs.get(id);
       if(!pose){const g=gait(part,rig.motion);pose={...rig.solver(g.hip,part.front,g.z,g.lift),hip:g.hip};legs.set(id,pose);}
       if(part.kind==='leg'){mesh.position.set(...pose.hip);mesh.rotation.x=pose.upper;}
       else if(part.kind==='shin'){mesh.position.set(...pose.knee);mesh.rotation.x=pose.lower;}
       else if(part.kind==='hoof'){mesh.position.set(...pose.foot);mesh.rotation.x=0;}
       continue;
     }
     mesh.position.y=part.pivot[1]+horseBob(rig.motion);
     if(part.kind==='breath'){mesh.scale.x=1+.018*sin(t*1.7);mesh.scale.y=1+.009*sin(t*1.7);}
     else if(part.kind==='head'){
       mesh.rotation.x=.027*sin(t*1.15)+v*.07*sin(walk*2);
       mesh.rotation.y=.065*sin(t*.63)*(1-v);
     }else if(part.kind==='tail'){
       mesh.rotation.y=.20*sin(t*1.5)+.12*v*sin(walk);mesh.rotation.x=.06*sin(t*1.33+1);
     }
   }
 }
 // Los caballos del mapa conservan colisión local y reciben cuerpo animado
 // solo cuando el jugador se acerca. Se liberan mallas al alejarse.
 function animals(view,C,list){
   const active=new Map(),range=42,far=49;
   function step(me,dt){
     if(!me)return;
     for(const h of list){
       const d=hypot(h.x-me[0],h.z-me[2]);let rig=active.get(h.id);
       if(d>far&&rig){active.delete(h.id);removeRig(view,rig);continue;}
       if(d<range&&!rig){rig=buildHorse(view,C,{tint:h.tint,detail:view.state?.shadows!==false});rig.clock=h.id.length*.79;active.set(h.id,rig);}
       if(rig){poseRig(rig,h,h.y,dt);rig.node.visible=true;}
     }
   }
   return {step,active,dispose(){for(const rig of active.values())removeRig(view,rig);active.clear();}};
 }
 return {routes,length,sample,footprint,blocked,plan,pose,step,solids,motion,animation,unload,sweep,buildRig,buildHorse,poseRig,gait,animals,removeRig};
});
