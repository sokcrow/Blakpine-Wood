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
 const last=(qs,f)=>qs.filter(f).sort((a,b)=>b.depart-a.depart)[0];
 const localMinutes=12;
 function plan(tag,world){
  const map=routes[tag];if(!map)return null;
  const {minute,shipments,stock}=world, out=last(shipments,t=>t.road===map.road&&t.from===tag&&t.status!=='perdido'&&t.status!=='entregado'), incoming=last(shipments,t=>t.road===map.inRoad&&t.to===tag&&['en_camino','descargando'].includes(t.status));
  if(out&&minute>=out.depart){const k=clamp((minute-out.depart)/localMinutes,0,1);return {path:map.out,k,id:out.id+'-salida',loaded:true,visible:k<1,park:map.park};}
  if(incoming){
   const k=clamp(1-(incoming.arrive-minute)/localMinutes,0,1);
   if(k>0)return {path:map.in,k,id:incoming.id+'-entrada',visible:true,loaded:true,park:map.park};
  }
  // Un vehículo local vacío espera; el libro decide cuándo hay carga reservada.
  const loaded=tag==='puerto'&&world.nextDepartures?.puerto!=null&&Object.values(stock.puerto||{}).some(n=>n>0);
  return {path:null,k:0,id:tag+'-local',visible:true,loaded,park:map.park};
 }
 function pose(plan){return plan.path?sample(plan.path,plan.k):{x:plan.park[0],z:plan.park[1],yaw:plan.park[2]};}
 // El seguimiento de ruta suaviza saltos de reloj y no cruza un cuerpo o suelo no apto.
 // Si se carga muy tarde o no hay observador próximo se puede aplicar directamente la proyección.
 function step(current,target,dt,safe,rate=1.7){
  if(!current||!target||current.id!==target.id)return null;
  const k=target.path?Math.min(target.k,current.k+rate*dt/Math.max(1,length(target.path))):0;
  const next={...target,k,visible:target.visible||k<1};return safe(pose(next))?next:current;
 }
 function solids(p,y,F){const horse=F.turned(0,3.12,p.yaw);return [F.box(p.x,y+.25,p.z,2.26,1.30,2.65,p.yaw,{hidden:true}),F.box(p.x+horse[0],y+.5,p.z+horse[1],.85,1.33,2.5,p.yaw,{hidden:true})];}
 return {routes,length,sample,footprint,blocked,plan,pose,step,solids};
});
