/* Proyección local de los envíos: trayectos sobre el terreno, velocidad y paso seguro.
 * El libro sigue siendo autoridad de carga y reloj; los cuerpos nunca se trasladan por el carro. */
(function(root,factory){
 const api=Object.freeze(factory(typeof module==='object'&&module.exports?require('../assets/vendor/three.min.js'):root.THREE));
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.FHMundoTransporte=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(THREE){
 'use strict';
 const {hypot,atan2,sin,cos,PI}=Math,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const routes={
  puerto:{park:[8,-7,PI],out:[[8,-7],[8,-10],[4,-13],[0,-17],[0,-43],[0,-49]],road:'camino-puerto-villa'},
  villa:{park:[10,-70,PI/2],in:[[0,-78],[0,-74],[4,-70],[10,-70]],out:[[10,-70],[4,-70],[0,-74],[0,-78]],road:'camino-villa-odhar',inRoad:'camino-puerto-villa'},
  odhar:{park:[18,16,0],in:[[0,5],[0,7],[10,7],[15,7],[18,12],[18,16]],inRoad:'camino-villa-odhar'}
 };
 const length=pts=>pts.slice(1).reduce((n,p,i)=>n+hypot(p[0]-pts[i][0],p[1]-pts[i][1]),0);
 function sample(pts,k){let d=clamp(k,0,1)*length(pts);
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],n=hypot(dx,dz);if(d<=n||i===pts.length-1){const t=clamp(d/n,0,1);return {x:a[0]+dx*t,z:a[1]+dz*t,yaw:atan2(dx,dz)};}d-=n;}
 }
 // Cuerpo del carro [ancho 2.3; z ±1.4], tiro [z 1 a 4.85]. Se comprueba todo el volumen, no solo el eje.
 function footprint(p,r=.45){return [{x:p.x,z:p.z,yaw:p.yaw,w:1.13+r,min:-1.45-r,max:1.45+r},{x:p.x,z:p.z,yaw:p.yaw,w:.56+r,min:1.25-r,max:4.88+r}];}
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
 // Punto a pie junto al eje del carro; nunca dentro de su volumen ni del tiro.
 // La elección de lado tiene histéresis en el juego y se comprueba el camino
 // antes de dar una orden de caminar. La función no mueve al PJ.
 function escortPoint(p,player,safe,prefer=0){
   if(!p||!player||!Number.isFinite(p.yaw))return null;
   const c=cos(p.yaw),s=sin(p.yaw),sides=prefer?[prefer,-prefer]:[-1,1];
   const choices=sides.map(side=>({side,x:p.x+c*side*3.4-s*1.7,z:p.z-s*side*3.4-c*1.7}));
   if(!prefer)choices.sort((a,b)=>hypot(a.x-player[0],a.z-player[2])-hypot(b.x-player[0],b.z-player[2]));
   return choices.find(q=>safe(q))||null;
 }
 // El seguimiento de ruta suaviza saltos de reloj y no cruza un cuerpo o suelo no apto.
 // Si se carga muy tarde o no hay observador próximo se puede aplicar directamente la proyección.
 function step(current,target,dt,safe,rate=1.7){
  if(!current||!target||current.id!==target.id)return null;
  const k=target.path?Math.min(target.k,current.k+rate*dt/Math.max(1,length(target.path))):0;
  const next={...target,k,visible:target.visible||k<1};return sweep(pose(current),pose(next),safe)?next:{...current,cargo:target.cargo,loaded:target.loaded};
 }
 function solids(p,y,F){const horse=F.turned(0,3.12,p.yaw);return [F.box(p.x,y+.25,p.z,2.26,1.30,2.65,p.yaw,{hidden:true,rideTraffic:true}),F.box(p.x+horse[0],y+.5,p.z+horse[1],1.12,1.33,2.5,p.yaw,{hidden:true,rideTraffic:true})];}
 // Marcha a partir de metros recorridos, nunca del reloj de pared.
 function motion(prev,next,dt,state={distance:0,stride:0}) {
   const delta=prev&&next?hypot(next.x-prev.x,next.z-prev.z):0,
     fast=!!next?.ridden,moved=delta<=Math.max(.25,Math.max(0,dt)*(fast?6.8:2.4))?delta:0,
     speed=dt>0?moved/dt:0,reverse=moved>1e-6&&fast&&Number.isFinite(next.yaw)?(next.x-prev.x)*sin(next.yaw)+(next.z-prev.z)*cos(next.yaw)<0:!!state.reverse,wanted=clamp(speed/1.1,0,1),to=fast&&!reverse?speed<1.65?0:speed<3.25?clamp((speed-1.65)/1.45,0,1):1+clamp((speed-3.4)/1.65,0,1):0;
   return {distance:state.distance+(reverse?-moved:moved),reverse,stride:state.stride+(wanted-state.stride)*clamp(dt*8,0,1),gaitMix:(state.gaitMix||0)+(to-(state.gaitMix||0))*clamp(dt*5,0,1),moved};
 }
 function animation(part,state){
   if(part.kind==='wheel')return {angle:state.distance/part.radius%(2*PI),lift:0};
   const phase=state.distance/1.42*2*PI+(part.phase||0)*2*PI;
   const swing=sin(phase);return {angle:swing*.32*state.stride,lift:Math.max(0,cos(phase))*.09*state.stride};
 }
 // Paso de cuatro tiempos, trote de dos diagonales y galope a tres
 // tiempos con suspensión. Cada tramo de apoyo compensa la distancia real.
 const AIRES=[{cycle:1.10,stance:.61,lift:.18},{cycle:1.35,stance:.48,lift:.24},{cycle:1.65,stance:.34,lift:.32}];
 const mixGait=state=>clamp(state.gaitMix||0,0,2);
 const horseBob=state=>{
   const g=mixGait(state),w=-.080+.003*cos(state.distance/1.10*4*PI),t=-.092+.013*cos(state.distance/1.35*4*PI),c=-.094+.025*cos(state.distance/1.65*2*PI);
   return state.stride*(g<=1?w+(t-w)*g:t+(c-t)*(g-1));
 };
 function singleGait(part,state,id){
   const {cycle,stance,lift:H}=AIRES[id],left=part.hip[0]<0,front=part.front;
   const phase=id===0?(part.phase||0):id===1?(left===front?0:.5):front?(left?.57:.43):(left?0:.16);
   const u=((state.distance/cycle+phase)%1+1)%1,half=cycle*stance/2,k=u<stance?u/stance:(u-stance)/(1-stance),s=k*k*(3-2*k);
   return {z:u<stance?half-cycle*u:-half+2*half*s,lift:u<stance?0:H*sin(PI*k)**2,stance:u<stance};
 }
 function gait(part,state){
   const g=mixGait(state),i=Math.min(1,Math.floor(g)),u=g-i,a=singleGait(part,state,i),b=singleGait(part,state,i+1),
     hip=[part.hip[0],part.hip[1]+horseBob(state),part.hip[2]];
   return {hip,z:(part.footZ??hip[2])+(a.z+(b.z-a.z)*u)*state.stride,lift:(a.lift+(b.lift-a.lift)*u)*state.stride,stance:u<.001?a.stance:u>.999?b.stance:a.stance&&b.stance};
 }
 // Armadura equina única. Los huesos tienen jerarquía real; la malla
 // continua conserva hasta dos pesos por vértice. Aplicamos las matrices
 // en CPU para que también se deforme en la vista sencilla sin WebGL.
 const vec=a=>new THREE.Vector3(...a), quat=(x=0,y=0,z=0)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,'YXZ'));
 const scale1=new THREE.Vector3(1,1,1),eye=new THREE.Matrix4();
 const lerp=(a,b,u)=>a+(b-a)*u, angle=(a,b)=>atan2(sin(b-a),cos(b-a));
 function tailPhysics(state,dt,drive={}){
   const next=state||Array.from({length:5},()=>({x:0,y:0,vx:0,vy:0}));
   const steps=Math.max(1,Math.ceil(dt/.012)),h=Math.min(dt,.15)/steps;
   for(let k=0;k<steps;k++)for(let i=0;i<next.length;i++){
     const o=next[i],prev=next[i-1],s=1-i*.10;
     // Aceleración longitudinal y giros imparten momento; la gravedad
     // recupera la caída, el amortiguamiento disipa energía de la cadena.
     const pitch=i===0?clamp(-(drive.accel||0)*.045+(drive.stride||0)*.07,-.23,.23):prev.x*.44;
     const yaw=i===0?clamp((drive.swish||0)-(drive.turn||0)*.13,-.48,.48):prev.y*.60;
     o.vx+=(22*s*(pitch-o.x)-6.4*o.vx)*h;o.vy+=(19*s*(yaw-o.y)-5.2*o.vy)*h;
     o.x=clamp(o.x+o.vx*h,-.35,.35);o.y=clamp(o.y+o.vy*h,-.44,.44);
   }
   return next;
 }
 const TAIL_BENDS=[[0,0,0],[0,-.16,-.13],[0,-.40,-.20],[0,-.66,-.24],[0,-.91,-.28]];
 function makeArmature(view,node,spec,C){
   const horse=spec.parts.filter(p=>p.kind!=='wheel'),P=horse.find(p=>p.kind==='breath'),offset=P.pivot[2];
   const bones=[],by=new Map(),M=()=>new THREE.Matrix4(),Q=quat(),V=new THREE.Vector3();
   const add=(id,p,parent=null,rx=0)=>{
     const bone=new THREE.Bone();bone.name=id;
     const rest=M().compose(vec(p),quat(rx),scale1),prev=parent?by.get(parent):null,local=prev?M().copy(prev.rest).invert().multiply(rest):rest;
     local.decompose(bone.position,bone.quaternion,bone.scale);
     (prev?.bone||node).add(bone);
     const o={id,bone,parent:prev,rest:rest.clone(),inverse:rest.clone().invert(),pose:rest.clone(),skin:M(),p:[...p],i:bones.length};bones.push(o);by.set(id,o);return o;
   };
   add('pelvis',[0,1.63,offset-.50]);add('lumbar',[0,1.53,offset-.12],'pelvis');add('torax',[0,1.56,offset+.57],'lumbar');
   const neck=horse.find(p=>p.kind==='neck'),head=horse.find(p=>p.kind==='head'),tail=horse.find(p=>p.kind==='tail');
   add('cuello0',neck.pivot,'torax');add('cuello1',[0,1.73,offset+.85],'cuello0');add('cuello2',[0,1.96,offset+.99],'cuello1');add('cabeza',head.pivot,'cuello2');
   TAIL_BENDS.forEach((d,i)=>add('cola'+i,d.map((v,k)=>v+tail.pivot[k]),i?'cola'+(i-1):'pelvis'));
   const legID=p=>(p.front?'mano':'pie')+(p.hip[0]<0?'I':'D');
   const ids={shoulder:'escapula',leg:'brazo',shin:'cana',hoof:'casco'};
   for(const p of horse.filter(p=>p.hip)){
     const id=legID(p),name=id+'_'+ids[p.kind],parent=p.kind==='shoulder'?(p.front?'torax':'pelvis'):id+'_'+ids[{leg:'shoulder',shin:'leg',hoof:'shin'}[p.kind]];
     add(name,p.pivot,parent,p.rest||0);
   }
   const boneFor=p=>p.hip?legID(p)+'_'+ids[p.kind]:({breath:'lumbar',neck:'cuello0',head:'cabeza',tail:'cola0'}[p.kind]);
   const rigParts=horse.map(part=>({part,mesh:by.get(boneFor(part)).bone}));
   const blends=(v,anchors,ids)=>{
     let k=0;while(k+1<anchors.length&&v>anchors[k+1])k++;
     if(k===anchors.length-1)return [[by.get(ids[k]).i,1]];
     const u=clamp((v-anchors[k])/(anchors[k+1]-anchors[k]),0,1);
     return [[by.get(ids[k]).i,1-u],[by.get(ids[k+1]).i,u]];
   };
   const weights=(p,world,local)=>{
     if(p.kind==='breath')return blends(world[2]-offset,[-.50,-.12,.57],['pelvis','lumbar','torax']);
     if(p.kind==='neck')return blends(world[1],[1.57,1.73,1.96],['cuello0','cuello1','cuello2']);
     if(p.kind==='tail')return blends(-local[1],[0,.16,.40,.66,.91],['cola0','cola1','cola2','cola3','cola4']);
     if(p.hip){const name=boneFor(p),b=by.get(name),child=p.kind==='leg'?legID(p)+'_cana':p.kind==='shin'?legID(p)+'_casco':null;
       if(child){const l=p.kind==='leg'?p.A:p.B,u=clamp((-local[1]-(l-.11))/.22,0,.5);if(u)return [[b.i,1-u],[by.get(child).i,u]];}
       if(p.kind==='shin'&&local[1]>-.10){const u=clamp((local[1]+.10)/.24,0,.5);return [[b.i,1-u],[b.parent.i,u]];}
     }
     return [[by.get(boneFor(p)).i,1]];
   };
   const lists=[],wts=[];
   const localPoint=(p,v)=>{const x=v[0]-p.pivot[0],y=v[1]-p.pivot[1],z=v[2]-p.pivot[2],r=-(p.rest||0);return [x,y*cos(r)-z*sin(r),y*sin(r)+z*cos(r)];};
   function hullWeight(h,v){
     const [a,b,u]=h,map=new Map();
     for(const [i,k] of [[a,1-u],[b,u]])if(k>0){const p=horse[i];for(const [bone,w] of weights(p,v,localPoint(p,v)))map.set(bone,(map.get(bone)||0)+w*k);}
     const near=[...map].sort((a,b)=>b[1]-a[1]).slice(0,2),sum=near.reduce((n,a)=>n+a[1],0)||1;
     return near.map(([i,w])=>[i,w/sum]);
   }
   if(spec.hull){
     const s=C.put([spec.hull],{z:offset})[0];
     for(let i=0;i<s.faces.length;i++){const f=s.faces[i];for(let k=1;k+1<f.length;k++)for(const v of [0,k,k+1])wts.push(hullWeight(s.hints[i][v],f[v]));}
     lists.push(s);
   }
   for(const p of horse){
     const source=spec.hull?['breath','shoulder','leg','shin'].includes(p.kind)?[]:['neck','head'].includes(p.kind)?p.list.slice(1):p.list:p.list;
     const list=C.put(source,{x:p.pivot[0],y:p.pivot[1],z:p.pivot[2],tip:p.rest||0});
     for(let i=0;i<list.length;i++){
       const s=list[i],original=source[i];
       for(let j=0;j<s.faces.length;j++){const f=s.faces[j],local=original.faces[j];for(let k=1;k+1<f.length;k++)for(const v of [0,k,k+1])wts.push(weights(p,f[v],local[v]));}
       lists.push(s);
     }
   }
   const skinNode=view.model(lists,{priority:true});node.add(skinNode);
   const skin=skinNode.children.find(o=>o.geometry?.attributes?.position),g=skin?.geometry,a=g?.attributes;
   let data=null;
   if(a){
     if(a.position.count!==wts.length)throw Error('Caballo: pesos y vértices no coinciden');
     const indices=new Uint16Array(wts.length*2),weight=new Float32Array(wts.length*2);
     for(let i=0;i<wts.length;i++)for(let j=0;j<wts[i].length;j++){indices[2*i+j]=wts[i][j][0];weight[2*i+j]=wts[i][j][1];}
     data={g,position:a.position,normal:a.normal,rest:a.position.array.slice(),normals:a.normal.array.slice(),indices,weight};
     a.position.setUsage?.(THREE.DynamicDrawUsage);a.normal.setUsage?.(THREE.DynamicDrawUsage);
   }
   const put=(id,p,q=Q.identity(),s=scale1)=>{
     const b=by.get(id);b.pose.compose(vec(p),q,s);
     const local=M().copy(b.parent?b.parent.pose:eye).invert().multiply(b.pose);local.decompose(b.bone.position,b.bone.quaternion,b.bone.scale);
     b.skin.copy(b.pose).multiply(b.inverse);
   };
   function skinPose(){
     if(!data)return;
     const {position,normal,rest,normals,indices,weight,g}=data,P=position.array,N=normal.array;
     for(let i=0;i<position.count;i++){
       const k=i*3,x=rest[k],y=rest[k+1],z=rest[k+2],nx=normals[k],ny=normals[k+1],nz=normals[k+2];let X=0,Y=0,Z=0,NX=0,NY=0,NZ=0;
       for(let j=0;j<2;j++){const w=weight[i*2+j];if(!w)continue;const m=bones[indices[i*2+j]].skin.elements;
         X+=w*(m[0]*x+m[4]*y+m[8]*z+m[12]);Y+=w*(m[1]*x+m[5]*y+m[9]*z+m[13]);Z+=w*(m[2]*x+m[6]*y+m[10]*z+m[14]);
         NX+=w*(m[0]*nx+m[4]*ny+m[8]*nz);NY+=w*(m[1]*nx+m[5]*ny+m[9]*nz);NZ+=w*(m[2]*nx+m[6]*ny+m[10]*nz);
       }
       const len=hypot(NX,NY,NZ)||1;P[k]=X;P[k+1]=Y;P[k+2]=Z;N[k]=NX/len;N[k+1]=NY/len;N[k+2]=NZ/len;
     }
     position.needsUpdate=true;normal.needsUpdate=true;g.computeBoundingSphere();
   }
   const rootPoint=(id,bob)=>{const p=by.get(id).p;return [p[0],p[1]+bob,p[2]];};
   const follow=(id,parent,rot)=>{const b=by.get(id),a=by.get(parent),q=new THREE.Quaternion().setFromRotationMatrix(a.pose),d=vec(b.p).sub(vec(a.p)).applyQuaternion(q),p=V.setFromMatrixPosition(a.pose).clone().add(d);put(id,p.toArray(),q.multiply(rot));};
   function step(state,t,dt,drive){
     const bob=horseBob(state),g=mixGait(state),walk=state.distance/(1.10+g*.275)*2*PI,v=state.stride,breath=1+.014*sin(t*1.7);
     put('pelvis',rootPoint('pelvis',bob),quat(0,.014*v*sin(walk)));put('lumbar',rootPoint('lumbar',bob),quat(),new THREE.Vector3(breath,1,1));put('torax',rootPoint('torax',bob),quat(0,-.014*v*sin(walk)));
     const n=.022*sin(t*1.1)+v*(.042+.028*g)*sin(walk*(g>1.5?1:2));
     follow('cuello0','torax',quat(n*.38,.028*sin(t*.55)));follow('cuello1','cuello0',quat(n*.35,.020*sin(t*.64)));follow('cuello2','cuello1',quat(n*.33,0));follow('cabeza','cuello2',quat(-n*.25,.023*sin(t*.61)*(1-v)));
     const physics=tailPhysics(drive.tail,dt,{accel:drive.accel,turn:drive.turn,swish:.15*sin(t*.90),stride:v});drive.tail=physics;
     for(let i=0;i<5;i++){const o=physics[i];follow('cola'+i,i?'cola'+(i-1):'pelvis',quat(o.x,o.y));}
     for(const p of horse.filter(p=>p.kind==='leg')){
       const g=gait(p,state),pose=C.horseLeg(g.hip,p.front,g.z,g.lift),id=legID(p),shoulder=id+'_escapula',s=rootPoint(shoulder,bob);
       put(shoulder,s,quat((pose.upper-(p.rest||0))*.26));put(id+'_brazo',g.hip,quat(pose.upper));put(id+'_cana',pose.knee,quat(pose.lower));put(id+'_casco',pose.foot,quat());
     }
     if(skinNode.visible)skinPose();
   }
   // Bind completo en pose de referencia antes del primer fotograma.
   for(const b of bones)b.skin.identity();
   return {bones,skeleton:new THREE.Skeleton(bones.map(b=>b.bone),bones.map(b=>b.inverse)),parts:rigParts,data,step,skinNode};
 }

 function mount(view,spec,C){
   const node=view.model(spec.body,{priority:true});
   const wheels=spec.parts.filter(p=>p.kind==='wheel').map(part=>{const mesh=view.model(part.list);mesh.position.set(...part.pivot);node.add(mesh);return {part,mesh};});
   const armature=makeArmature(view,node,spec,C),parts=[...wheels,...armature.parts];
   let shadow=null;if(view.blob){shadow=view.blob();shadow.position.set(0,.028,wheels.length?3.12:0);shadow.rotation.x=-PI/2;shadow.scale.set(1.45,2.8,1);shadow.material.opacity=.52;node.add(shadow);}
   return {node,parts,armature,shadow,prev:null,clock:0,drive:{speed:0,tail:null},motion:{distance:0,stride:0}};
 }
 // El GLB de Codex se carga como mejora opcional, nunca como requisito
 // para abrir el mundo. En vista sencilla se deforma la misma malla en CPU.
 const horseURL=typeof document!=='undefined' && document.currentScript?.src
   ? new URL('../../forest-horror/biblioteca/modelos_glb/caballo.glb?v=20270101b',document.currentScript.src).href : null;
 // Dimensiones en metros del GLB (tools/caballo/esculpir.py): 2.18 m de oreja, escala uniforme .96;
 // la malla de respaldo y su aparejo, a .86. El de la carreta va a escala 1: es de tiro, un poco más grande.
 const HORSE_RIG_SCALE=.86,GLB_SCALE=.96;
 // Metros por ciclo, cuánto dura el apoyo, cuánto se levanta el casco y cuándo pisa cada pata.
 const GLB_GAITS=[
   {meters:1.58*GLB_SCALE,stance:.61,lift:.070,starts:[.25,.75,0,.50],far:.12},
   {meters:2.15*GLB_SCALE,stance:.43,lift:.115,starts:[0,.50,.50,0],far:.22},
   {meters:3.70*GLB_SCALE,stance:.26,lift:.210,starts:[.36,.51,0,.14],far:.46}
 ];
 function glbFootPhase(index,state,i){
   const d=GLB_GAITS[i],u=((state.distance/d.meters-d.starts[index])%1+1)%1,half=d.meters*d.stance*.5;
   if(u<d.stance)return {z:half-d.meters*u,lift:0,pitch:0,stance:true,late:u/d.stance};
   const t=(u-d.stance)/(1-d.stance),smooth=t*t*(3-2*t);
   // El casco no va y viene como pistón: sale hacia atrás, se recoge, se estira adelante y ya viene de regreso cuando pisa.
   const far=state.reverse?0:d.meters*(1-d.stance)*d.far*(index<2?t>.5?1.3:.8:1)*t*(1-t)*(1-2*t);
   return {z:-half+2*half*smooth-far,lift:d.lift*sin(PI*t**(index<2?1.12:.80))**2*(index<2?1:.8),pitch:(state.reverse?.35:.95+.5*d.far)*sin(PI*Math.min(1,t*1.12))**2*(1-.7*t),stance:false,late:t<.5?1:0};
 }
 // Una pata son tres tramos en el plano del caballo, en (y,z). Se doblan juntos, cada articulación hacia
 // su lado, hasta dar la distancia; luego todo apunta al pie. Devuelve el giro de cada tramo.
 const turned2=(a,v)=>{const c=Math.cos(a),s=sin(a);return [v[0]*c-v[1]*s,v[0]*s+v[1]*c];};
 function legAngles(seg,front,y,z,x=0){
   const k1=front?-.75:1,k2=front?.95:-.15,d=hypot(y,z,x);let lo=front?0:-.42,hi=front?1.7:1.15,ey=0,ez=0,m=0;
   for(let i=0;i<15;i++){m=(lo+hi)/2;const b=turned2(k1*m,seg[1]),c=turned2(k2*m,seg[2]);ey=seg[0][0]+b[0]+c[0];ez=seg[0][1]+b[1]+c[1];if(hypot(ey,ez)>d)lo=m;else hi=m;}
   const t=atan2(z,y)-atan2(ez,ey);return [t,t+k1*m,t+k2*m];
 }
 function makeGLBFeet(rig,scene,skinned){
   const V=()=>new THREE.Vector3(),Q=()=>new THREE.Quaternion(),M=()=>new THREE.Matrix4();
   const root=rig.node,bones=skinned[0].skeleton.bones,by=new Map(bones.map(b=>[b.name,b])),origin=by.get('Root'),home=origin?.position.clone();
   root.updateMatrixWorld(true);
   const rootQ=root.getWorldQuaternion(Q()),invRoot=rootQ.clone().invert(),up=new THREE.Vector3(0,1,0),X=new THREE.Vector3(1,0,0),axes=[
     ['ShoulderL','ForearmL','CarpusL','ForeHoofL'],['ShoulderR','ForearmR','CarpusR','ForeHoofR'],
     ['ThighL','ShinL','HockL','HindHoofL'],['ThighR','ShinR','HockR','HindHoofR']
   ];
   const local=b=>root.worldToLocal(b.getWorldPosition(V()));
   const feet=axes.map((names,index)=>{
     const chain=names.map(n=>by.get(n));if(chain.some(b=>!b))throw Error('Esqueleto del caballo incompleto: '+names.join('/'));
     const foot=chain[3],pos=foot.getWorldPosition(V()),vertices=[];
     // La suela real del GLB: no confundir la articulación (0.205 m) con el suelo.
     for(const n of skinned){
       const g=n.geometry.attributes,a=g.position,j=g.skinIndex,w=g.skinWeight;if(!j||!w)continue;
       for(let i=0;i<a.count;i++){
         let total=0;for(let k=0;k<4;k++)if(n.skeleton.bones[j.getComponent?.(i,k)??j.array[i*4+k]]===foot)total+=[w.getX(i),w.getY(i),w.getZ(i),w.getW(i)][k]/(w.normalized?255:1);
         if(total<.80)continue;
         const v=V().fromBufferAttribute(a,i).applyMatrix4(n.matrixWorld);
         if(v.y<pos.y)vertices.push(v);
       }
     }
     const minY=Math.min(...vertices.map(v=>v.y));if(!Number.isFinite(minY))throw Error('Suela sin geometría: '+foot.name);
     const soleVertices=vertices.filter(v=>v.y<=minY+.005),sole=soleVertices.reduce((v,p)=>v.add(p),V()).multiplyScalar(1/soleVertices.length);
     const at=chain.map(local),seg=[0,1,2].map(i=>[at[i+1].y-at[i].y,at[i+1].z-at[i].z]),half=chain.slice(0,3).map(b=>invRoot.clone().multiply(b.getWorldQuaternion(Q())));
     const lengths=seg.map(s=>hypot(...s)*root.getWorldScale(V()).y);
     return {index,front:index<2,chain,foot,seg,half,lengths,span:lengths.reduce((a,b)=>a+b,0),soleLocal:foot.worldToLocal(sole.clone()),soleRig:root.worldToLocal(sole.clone()),
       restQ:invRoot.clone().multiply(foot.getWorldQuaternion(Q())),restAt:chain[0].position.clone(),home:at[3],plant:null,air:0,from:V(),clipAt:V(),clipQ:Q(),slip:V(),target:V(),sole:V(),normal:up.clone(),q:Q(),stance:true};
   });
   const anchors=['Spine','Head'].map((name,i)=>{const b=by.get(name),aux=rig.armature.bones.find(q=>q.id===(i?'cabeza':'lumbar'));
     return {b,aux,rest:M().copy(root.matrixWorld).invert().multiply(b.matrixWorld).invert()};});
   const setWorldQ=(b,q)=>{b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q));b.updateMatrixWorld(true);};
   const point=(b)=>b.getWorldPosition(V());
   function solve(f,yaw){
     const a=local(f.chain[0]),t=root.worldToLocal(f.target.clone()),turn=legAngles(f.seg,f.front,t.y-a.y,t.z-a.z,t.x-a.x);
     for(let i=0;i<3;i++)setWorldQ(f.chain[i],yaw.clone().multiply(Q().setFromAxisAngle(X,turn[i])).multiply(f.half[i]));
     // Lo que falte de costado (piso ladeado) se corrige girando la pata entera, sin estirarla.
     const top=f.chain[0],p=point(top),cur=point(f.foot).sub(p).normalize(),aim=f.target.clone().sub(p).normalize();
     setWorldQ(top,Q().setFromUnitVectors(cur,aim).multiply(top.getWorldQuaternion(Q())));
     // En apoyo la suela es tangente al terreno; en vuelo el casco se dobla hacia atrás.
     setWorldQ(f.foot,f.q);
     f.actual=f.foot.localToWorld(f.soleLocal.clone());f.error=f.actual.distanceTo(f.sole);
   }
   let wasStill=null,sunk=0;
   // add(k): lo que el caballo agrega a la animación (mirar, orejas, aliento, peso al frenar); va antes de acomodar las patas.
   function step(state,speed,dt=0,add=null,pace=1,calm=1){
     origin.position.copy(home);for(const f of feet)f.chain[0].position.copy(f.restAt);root.updateMatrixWorld(true);
     const yaw=root.getWorldQuaternion(Q()),inv=yaw.clone().invert(),forward=new THREE.Vector3(0,0,1).applyQuaternion(yaw),right=new THREE.Vector3(1,0,0).applyQuaternion(yaw);
     const g=state.reverse?0:mixGait(state),i=Math.min(1,Math.floor(g)),blend=g-i,halt=speed<.05,stride=halt?0:state.stride;
     if(halt)for(const f of feet){f.clipAt.copy(local(f.foot)).sub(f.home);f.clipQ.copy(inv).multiply(f.foot.getWorldQuaternion(Q()));if(calm<1){f.clipAt.multiplyScalar(calm*calm);f.clipQ.slerp(f.restQ,1-calm*calm);}}
     add?.();root.updateMatrixWorld(true);
     // Un casco que pisa se queda donde pisó, aunque el cuerpo avance, gire o frene. Lo que se haya corrido
     // respecto a la marcha se corrige en el aire, y si ya no alcanza da un paso extra.
     if(wasStill!==halt){for(const f of feet)if(f.plant===null||wasStill===null)f.plant=null;else{if(halt)f.plant=f.sole.clone();f.off=null;f.fresh=!halt;}wasStill=halt;}
     const busy=feet.filter(f=>f.air>0),hurry=Math.min(1.7,1+Math.abs(rig.drive.turn||0)*.5);let next=null,far=.055;
     for(const f of feet){
       let lift=0,pitch=0;
       if(halt){
         const lead=(rig.drive.turn||0)*.16,out=f.soleRig.clone().applyAxisAngle(up,lead),aim=root.localToWorld(out).addScaledVector(forward,f.clipAt.z*root.scale.z),up_=Math.max(0,f.clipAt.y*root.scale.y);f.acts=up_>.012;
         if(!f.plant||f.plant.distanceTo(aim)>1.1){f.plant=aim.clone();f.air=0;}
         if(f.acts&&!f.air)f.plant.lerp(aim,Math.min(1,dt*14));
         if(f.air>0){f.air=Math.min(1,f.air+dt*hurry/.32);const t=f.air,e=t*t*(3-2*t),d=f.from.distanceTo(aim);f.plant.lerpVectors(f.from,aim,e);lift=(.035+.16*Math.min(.5,d))*sin(PI*t);pitch=.5*sin(PI*t)*(1-t);if(t>=1)f.air=0;}
         else{const d=hypot(f.plant.x-aim.x,f.plant.z-aim.z);if(!f.acts&&d>far&&!busy.some(o=>o.front===f.front||(o.index%2)===(f.index%2))){far=d;next=f;}}
         f.sole.copy(f.plant);f.stance=!f.air&&!f.acts;lift+=f.acts?up_:0;
       }else{
         const a=glbFootPhase(f.index,state,i),b=glbFootPhase(f.index,state,i+1);
         const z=(a.z+(b.z-a.z)*blend)*pace;lift=(a.lift+(b.lift-a.lift)*blend)*Math.max(.6,stride);pitch=(a.pitch+(b.pitch-a.pitch)*blend)*Math.max(.6,stride);
         const on=blend<.001?a.stance:blend>.999?b.stance:a.stance&&b.stance,reach=GLB_GAITS[i].meters*GLB_GAITS[i].stance*.5*pace+.05+speed*dt*1.3;
         // En curva, pisa donde va a estar el cuerpo y no donde está: así la pata no se abre ni se cruza.
         const bend=clamp((rig.drive.turn||0)*z/Math.max(.5,speed),-.40,.40)*(state.reverse?-1:1),aim=root.localToWorld(f.soleRig.clone().applyAxisAngle(up,bend)).addScaledVector(forward,z).addScaledVector(right,z*bend*.5);f.acts=false;f.late=(a.late||0)+((b.late||0)-(a.late||0))*blend;
         if(f.plant===null){f.plant=aim.clone();f.air=0;}if(!f.off)f.off=f.plant.clone().sub(aim).setY(0);if(f.fresh){f.fresh=false;if(!on&&!f.air){f.air=.001;f.from.copy(f.plant);}}
         if(f.air>0){f.air=Math.min(1,f.air+dt/.27);const t=f.air,e=t*t*(3-2*t);f.sole.lerpVectors(f.from,aim,e);lift=lift*e+.07*sin(PI*t)*(1-e*.6);pitch*=e;f.stance=false;if(t>=1)f.air=0;f.plant.copy(f.sole);f.off=V();}
         else if(on){
           f.sole.copy(f.plant);f.off=f.plant.clone().sub(aim).setY(0);f.stance=true;
           const d=f.sole.clone().sub(root.localToWorld(f.soleRig.clone())),w=Math.abs(d.dot(right)),l=d.dot(forward)*(state.reverse?-1:1);if(l<-reach||l>reach+.1||w>.19){f.air=.001;f.from.copy(f.plant);}
         }else{
           f.off.multiplyScalar(Math.exp(-dt*9));f.sole.copy(aim).add(f.off);lift+=Math.min(.07,f.off.length()*.3);f.stance=false;f.plant.copy(f.sole);
         }
       }
       const ground=rig.floorAt?.(f.sole.x,f.sole.z);
       const y=Number.isFinite(ground?.y)?ground.y:root.getWorldPosition(V()).y;
       f.normal.fromArray(ground?.n||[0,1,0]).normalize();
       f.sole.y=y+lift;f.high=lift;f.groundY=y;f.plant.y=y;
       f.q.copy(Q().setFromUnitVectors(up,f.normal)).multiply(yaw).multiply(halt?f.clipQ:f.restQ);
       f.tip=(f.tip||0)+(pitch-(f.tip||0))*(f.stance&&!halt?1:Math.min(1,dt*20));if(Math.abs(f.tip)>.001)f.q.premultiply(Q().setFromAxisAngle(right,f.tip));
       const footScale=f.foot.getWorldScale(V()),off=f.soleLocal.clone().multiply(footScale).applyQuaternion(halt&&f.acts?Q().setFromUnitVectors(up,f.normal).multiply(yaw).multiply(f.restQ):f.q);f.target.copy(f.sole).sub(off);
       // La paleta acompaña a la mano: adelanta el hombro sin estirar huesos.
       if(f.front){const z=f.sole.clone().sub(root.localToWorld(f.soleRig.clone())).dot(forward),p=point(f.chain[0]).addScaledVector(forward,z*.20);p.y-=Math.abs(z)*.05;f.chain[0].position.copy(f.chain[0].parent.worldToLocal(p));f.chain[0].updateMatrixWorld(true);}
     }
     if(next&&busy.length<(far>.11?2:1)){next.air=.001;next.from.copy(next.plant);}
     // Durante el apoyo baja el tronco lo necesario para que la pata alcance el suelo. La que va en el aire pesa menos entre más
     // alta va, y la que ya se va despega en vez de jalarlo: así el cuerpo llega y se va parejo, sin dar tirones cada vez que pisa o despega un casco.
     let need=0;
     for(const f of feet){const d=point(f.chain[0]).sub(f.target),horizontal=hypot(d.x,d.z),r=f.span*(f.front?.988:.955),t=clamp(f.high/.11,0,1),e=clamp((.96-(f.late||0))/.26,0,1),w=halt?1:(1-t*t*(3-2*t))*e*e*(3-2*e);
       if(d.y>0&&horizontal<r)need=Math.max(need,(d.y-Math.sqrt(r*r-horizontal*horizontal))*w);
     }
     sunk=Math.max(need,sunk*Math.exp(-dt*5));const down=sunk;
     if(down>0){const pos=point(origin);pos.y-=Math.min(.26,down);origin.position.copy(origin.parent.worldToLocal(pos));origin.updateMatrixWorld(true);}
     // Y la que va en el aire nunca jala al cuerpo: se queda hasta donde da.
     if(!halt)for(const f of feet)if(!f.stance||f.late>.6){const a=point(f.chain[0]),d=f.target.clone().sub(a),r=f.span*(f.front?.988:.955),n=d.length();if(n>r){f.target.copy(a).addScaledVector(d,r/n);if(n>r+.001)f.stance=false;}}
     for(const f of feet)solve(f,yaw);
     // El aparejo y el asiento siguen el mismo tronco/cabeza del GLB,
     // en lugar de un segundo esqueleto con otra fase de carrera.
     root.updateMatrixWorld(true);
     let bob=0;
     for(const {b,aux,rest} of anchors){
       const delta=M().copy(root.matrixWorld).invert().multiply(b.matrixWorld).multiply(rest);
       aux.skin.copy(delta);
       const desired=M().copy(root.matrixWorld).multiply(delta).multiply(aux.rest),local=M().copy(aux.bone.parent.matrixWorld).invert().multiply(desired);
       local.decompose(aux.bone.position,aux.bone.quaternion,aux.bone.scale);aux.bone.updateMatrixWorld(true);
       if(aux.id==='lumbar')bob=(new THREE.Vector3(0,1.78,-.13).applyMatrix4(delta).y-1.78)*HORSE_RIG_SCALE;
     }
     return Math.max(-.30,Math.min(.24,bob));
   }
   // Cuánto sube el piso de las patas de atrás a las de adelante: el cuerpo se acomoda a la cuesta.
   const grade=()=>{const y=feet.map(f=>f.groundY);if(!y.every(Number.isFinite))return null;const L=Math.abs(feet[0].soleRig.z-feet[2].soleRig.z)*root.scale.z;return atan2((y[0]+y[1]-y[2]-y[3])/2,L);};
   return {step,feet,grade};
 }
 // Mismo dibujo que las personas: color plano con sombra de un corte y contorno de tinta. El tono del
 // día y de los faroles lo pone fh-mundo-juego.js con tint(), igual que a los vecinos.
 const SKIN=`mat4 fhS=skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW;fhNo=mat3(modelMatrix)*(bindMatrixInverse*fhS*bindMatrix*vec4(normal,0.)).xyz;`;
 function coat(){
   const skin=new THREE.MeshBasicMaterial({vertexColors:true,skinning:true}),ink=new THREE.MeshBasicMaterial({skinning:true,side:THREE.BackSide});
   skin.onBeforeCompile=s=>{
     s.vertexShader='varying vec3 fhNo;\n'+s.vertexShader.replace('#include <skinning_vertex>','#include <skinning_vertex>\n'+SKIN);
     s.fragmentShader='varying vec3 fhNo;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat fhL=dot(normalize(fhNo),vec3(.45,.80,.39));diffuseColor.rgb*=mix(vec3(.60,.52,.60),vec3(1.),smoothstep(-.02,.03,fhL))*(1.+.16*smoothstep(.80,.84,fhL));');
   };skin.customProgramCacheKey=()=>'caballo';
   ink.onBeforeCompile=s=>{
     s.vertexShader='attribute float _ink;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+normal*_ink*clamp(length((modelViewMatrix*vec4(position,1.)).xyz)*.0018,.007,.06);');
     s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=vec3(.017,.010,.007);');
   };ink.customProgramCacheKey=()=>'caballo-tinta';
   return {skin,ink,shade:new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,skinning:true})};
 }
 // ---- Carácter: qué hace un caballo cuando nadie lo mueve. Cada uno trae su propia suerte, así que dos nunca van a la par.
 const ACTS={Shake:1,Snort:1.5,Paw:.8,Stomp:1,Flank:.7,Look:1.3,Toss:0},RIDDEN={Snort:1,Toss:1.5,Paw:.5,Look:.8,Stomp:.5,Shake:.3},WORK={Snort:1,Shake:.5,Stomp:1,Look:1,Toss:.5};
 function luck(text){let h=2166136261;for(const c of String(text))h=Math.imul(h^c.charCodeAt(0),16777619);return ()=>{h=Math.imul(h^h>>>15,h|1);h^=h+Math.imul(h^h>>>7,h|61);return ((h^h>>>14)>>>0)/4294967296;};}
 function temper(id='caballo'){
   const r=luck(id),t={pose:'Idle',act:null,hold:2+r()*8,gap:1.5+r()*5,last:'',ears:[{x:0,y:0,X:0,Y:0,t:r()},{x:0,y:0,X:0,Y:0,t:r()}],blink:1+r()*3,lid:0,tired:0,look:[0,0],lean:0,push:0,sway:r()*9,warm:0};
   // mood: {moving, ridden, tiro, food, near (metros a quien está cerca), fast}
   t.step=(dt,mood)=>{
     t.sway+=dt;t.tired=clamp(t.tired+(mood.fast?dt/9:-dt/16),0,1);
     if(mood.moving){t.act=null;t.pose='Idle';t.hold=3+r()*6;t.gap=1.2+r()*3;}
     else{
       t.hold-=dt;if(!t.act)t.gap-=dt;const shy=mood.near<2.4,calm=!mood.ridden&&!shy;
       if(t.pose==='Eat'&&(!mood.food||!calm)||t.pose.startsWith('Rest')&&(mood.near<3.2||mood.ridden)){t.pose='Idle';t.hold=3+r()*5;t.gap=Math.max(t.gap,.8);}
       else if(t.hold<=0&&!t.act){
         const u=r();t.pose=calm&&mood.food&&t.pose!=='Eat'&&u<.75?'Eat':calm&&mood.near>3.5&&!mood.tiro&&t.pose==='Idle'&&u<.9?(r()<.5?'RestL':'RestR'):'Idle';
         t.hold=t.pose==='Eat'?12+r()*16:t.pose==='Idle'?6+r()*9:11+r()*16;t.gap=Math.max(t.gap,2.5);
       }
       if(!t.act&&t.gap<=0){
         const set=mood.ridden?RIDDEN:mood.tiro?WORK:ACTS,names=Object.keys(set).filter(n=>n!==t.last&&(t.pose==='Idle'||n==='Stomp'||n==='Snort'&&t.pose!=='Eat'));
         let u=r()*names.reduce((a,n)=>a+set[n],0);if(names.length)t.last=t.act=names.find(n=>(u-=set[n])<=0)||names[0];t.gap=(t.pose==='Idle'?4:8)+r()*9;
       }
     }
     // Orejas: cada una por su lado, con sacudidas cortas. Ojos: parpadeos sueltos, a veces dobles.
     t.ears.forEach((e,i)=>{e.t-=dt;if(e.t<=0){const k=r();e.t=k<.25?.10+r()*.1:.7+r()*3.4;e.X=k<.25?-.55:r()*.34-.22;e.Y=(r()*.9-.35)*(i?-1:1);}const w=1-Math.exp(-dt*(e.X<-.4?26:11));e.x+=(e.X-e.x)*w;e.y+=(e.Y-e.y)*w;});
     t.blink-=dt;if(t.blink<-.13){t.blink=r()<.18?.12:t.pose.startsWith('Rest')?.9+r()*1.6:1.6+r()*4;}t.lid=t.blink<0?1:0;
     return t;
   };
   return t;
 }
 /* El pelaje: cambia el rojizo del cuerpo por el color pedido, conservando sus sombras, y tiñe crin y cola.
    Lo claro (hocico y calzados) y los cascos se quedan. Con mancha, parches según dónde cae cada vértice. */
 function pinta(g,{base,crin,mancha}){
   const p=g.attributes.position,c=g.attributes.color,lin=h=>new THREE.Color(h).convertSRGBToLinear(),B=lin(base),M=mancha&&lin(mancha),K=lin(crin);
   for(let i=0;i<c.count;i++){
     const r=c.getX(i),v=c.getY(i),y=p.getY(i),z=p.getZ(i),x=p.getX(i);
     if(r>.1&&v<r*.42){const t=M&&Math.sin(x*5+z*3.1)+Math.sin(y*4.3-z*5.7)>.55?M:B,k=Math.min(1.25,r/.48);c.setXYZ(i,t.r*k,t.g*k,t.b*k);}
     else if(r>.03&&r<=.1&&v<r*.6&&y>.9)c.setXYZ(i,K.r,K.g,K.b);
   }
   c.needsUpdate=true;
 }
 const GEAR={monta:['Silla','Brida'],tiro:['Arnes','Brida'],suelto:[]};
 function attachHorseGLB(rig,{scene,animations},flat=false){
   const mixer=new THREE.AnimationMixer(scene),clips=['Idle','Walk','Trot','Gallop'].map(name=>THREE.AnimationClip.findByName(animations,name)),extra=new Map(['Idle','Eat','RestL','RestR',...Object.keys(ACTS)].map(name=>[name,THREE.AnimationClip.findByName(animations,name)]));
   const materials=new Set(),skeletons=new Set(),geometries=new Set(),skinned=[],proxies=[];
   scene.traverse(n=>{
     if(!n.isMesh)return;
     for(const m of Array.isArray(n.material)?n.material:[n.material])if(m)materials.add(m);
     geometries.add(n.geometry);
     if(n.skeleton){skeletons.add(n.skeleton);skinned.push(n);}
     n.frustumCulled=false;n.castShadow=true;
   });
   let disposed=false;
   function dispose(){
     if(disposed)return;disposed=true;
     mixer.stopAllAction();mixer.uncacheRoot(scene);scene.parent?.remove(scene);
     materials.forEach(m=>m.dispose());skeletons.forEach(s=>s.dispose?.());geometries.forEach(g=>g.dispose());
   }
   const spare=on=>{rig.armature.skinNode.visible=on;for(const n of rig.spare||[])n.visible=on;};
   function fail(err){dispose();rig.glb=null;rig.glbState='error';if(!rig.removed)spare(true);console.warn('Se conserva el caballo local',err);}
   if(rig.removed){dispose();return false;}
   try{
     if(!clips.every(Boolean)||![...extra.values()].every(Boolean)||!skinned.length)throw Error('El GLB debe tener esqueleto, los cuatro aires y lo que hace parado.');
     if(rig.pelaje)for(const n of skinned)if(n.name==='Caballo_Mesh')pinta(n.geometry,rig.pelaje);
     const cart=!!rig.offset,gearOf=()=>GEAR[cart||rig.tiro?'tiro':rig.reins?'monta':'suelto'];let worn=gearOf();
     scene.scale.setScalar(cart?1:GLB_SCALE/HORSE_RIG_SCALE);scene.position.z=rig.offset||0;
     for(const n of skinned)if(n.name!=='Caballo_Mesh')n.visible=worn.includes(n.name);
     if(flat)for(const n of skinned){
       if(!worn.includes(n.name)&&n.name!=='Caballo_Mesh')continue;
       const g=n.geometry.clone(),p=g.attributes.position,mesh=new THREE.Mesh(g,n.material);
       mesh.position.copy(n.position);mesh.quaternion.copy(n.quaternion);mesh.scale.copy(n.scale);
       mesh.frustumCulled=false;
       n.parent.add(mesh);n.visible=false;geometries.add(g);p.setUsage(THREE.DynamicDrawUsage);
       proxies.push({source:n,mesh,p});
     }else{
       const paint=coat();for(const m of Object.values(paint))materials.add(m);
       for(const n of skinned){
         n.material=paint.skin;n.customDepthMaterial=paint.shade;n.castShadow=n.name==='Caballo_Mesh';
         const rim=new THREE.SkinnedMesh(n.geometry,paint.ink);rim.bind(n.skeleton,n.bindMatrix);rim.frustumCulled=false;n.add(rim);
       }
     }
     rig.node.add(scene);rig.node.updateMatrixWorld(true);const back=scene.getObjectByName('Spine').matrixWorld.clone().invert().multiply(rig.node.matrixWorld);const ik=makeGLBFeet(rig,scene,skinned),actions=clips.map(clip=>mixer.clipAction(clip)),v=new THREE.Vector3();
     const acts=new Map([...extra].map(([name,clip])=>[name,mixer.clipAction(clip)]));for(const name of Object.keys(ACTS)){const a=acts.get(name);a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;}
     const bone=n=>scene.getObjectByName(n),B=Object.fromEntries(['Pelvis','Spine','Neck','Poll','Head','Ribs','EarL','EarR','LidL','LidR','Tail0','Tail1','Tail2','Tail3','Tail4'].map(n=>[n,bone(n)])),lids=[B.LidL,B.LidR].map(b=>b?.position.x||0),tq=new THREE.Quaternion(),te=new THREE.Euler();
     const twist=(b,x,y,z)=>{if(b)b.quaternion.multiply(tq.setFromEuler(te.set(x,y,z,'YXZ')));},mind=rig.temper||=temper(rig.seed);
     // Lo que no cabe en una animación fija: respira, mira a quien se acerca, se inclina en las curvas, se carga atrás al frenar.
     function alive(dt){
       const t=mind,D=rig.drive,still=D.speed<.05,g=mixGait(rig.motion)*rig.motion.stride,ease=k=>1-Math.exp(-dt*k),free=still&&!rig.prev?.ridden&&!t.act&&t.pose==='Idle';
       const sees=free&&rig.seen&&rig.seen.far<6.5,want=sees?rig.seen.turn:0,ok=sees&&Math.abs(want)<2.0;
       t.look[0]+=((ok?clamp(want,-1.15,1.15):0)-t.look[0])*ease(3.2);t.look[1]+=((ok?clamp((1.7-rig.seen.far)*.10,-.08,.16):0)-t.look[1])*ease(3);
       t.lean+=(clamp((D.turn||0)*(.25+D.speed*.16),-.7,.7)-t.lean)*ease(5);t.push+=(clamp((D.accel||0)*.030,-.16,.10)-t.push)*ease(D.accel?7:4);
       const slope=ik.grade(),hill=t.hill=slope===null?t.hill||0:t.leveled?t.hill+(slope-t.hill)*ease(7):slope;t.leveled=slope!==null;
       const wob=sin(t.sway*.83)*.5+sin(t.sway*1.37+2)*.5,n=still?0:.030*wob;
       const breath=sin(t.sway*(1.5+4.2*t.tired))*(.012+.022*t.tired);B.Ribs?.scale.set(1+breath*2.2,1+breath*.8,1);
       B.Pelvis.position.y+=Math.tan(hill)*B.Pelvis.position.z;twist(B.Pelvis,-t.push*.7-hill,0,-t.lean*.10*Math.min(1,D.speed/3));twist(B.Spine,t.push*.25+(still?breath*.25:0),t.lean*.10,-t.lean*.04);
       twist(B.Neck,t.push*-.5+hill*.7+n-t.look[1]*.4+(still?breath*.5:0),t.look[0]*.34+t.lean*.22+n*.6,0);twist(B.Poll,0,t.look[0]*.33+t.lean*.16,0);twist(B.Head,t.push*.9-n*.5+t.look[1],t.look[0]*.33+t.lean*.10,t.look[0]*.06);
       const calm=(t.act?.35:1)*(1-.8*Math.min(1,Math.max(0,g-1)))*(t.pose==='Idle'||!still?1:.45);
       [B.EarL,B.EarR].forEach((b,i)=>{const e=t.ears[i];twist(b,(e.x+(ok?.16:0))*calm,ok?e.y*.3+(i?-.15:.15):e.y*calm,0);});
       if(B.LidL)[B.LidL,B.LidR].forEach((b,i)=>{b.position.x=lids[i]+(t.lid?(i?1:-1)*.045:0);});
       const tail=D.tail;if(tail)for(let i=0;i<5;i++)twist(B['Tail'+i],tail[i].x*.35*(still?.5:1),0,tail[i].y*.55);
       return t;
     }
     // El mezclador no vuelve a escribir un hueso si su clip no cambió: se le devuelve como él lo dejó antes de avanzar.
     const joints=skinned[0].skeleton.bones,kept=joints.map(b=>({q:b.quaternion.clone(),p:b.position.clone()})),bind=kept.map(k=>({q:k.q.clone(),p:k.p.clone()}));
     // Al entrar un clip, el mezclador guarda la pose de ese momento y la regresa al salir: que guarde la de reposo, no la ya acomodada.
     const settle=()=>joints.forEach((b,i)=>{b.quaternion.copy(bind[i].q);b.position.copy(bind[i].p);});
     const advance=dt=>{joints.forEach((b,i)=>{b.quaternion.copy(kept[i].q);b.position.copy(kept[i].p);});mixer.update(dt);joints.forEach((b,i)=>{kept[i].q.copy(b.quaternion);kept[i].p.copy(b.position);});};
     let paint=Infinity,run=0,ran=0; // run: metros de marcha; en cuesta los pasos son más cortos y más seguidos
     const skinFlat=()=>{
       rig.node.updateMatrixWorld(true);
       for(const {source,mesh,p} of proxies){
         const rest=source.geometry.attributes.position;
         for(let i=0;i<p.count;i++){
           v.fromBufferAttribute(rest,i);source.boneTransform(i,v);p.setXYZ(i,v.x,v.y,v.z);
         }
         p.needsUpdate=true;mesh.geometry.computeBoundingSphere();
       }
     };
     // play: para la página de muestra; en el juego decide el carácter.
     rig.glb={scene,back,rise:0,dispose,proxies,ik,bodyBob:0,mind,node:bone,names:[...acts.keys()],get doing(){return mind.act||mind.pose;},play(name){mind.gap=6;mind.hold=30;if(name in ACTS){mind.pose='Idle';mind.act=name;this.again=true;}else{mind.act=null;mind.pose=name;}},step(dt){
       if(disposed)return;
       try{
         const speed=rig.drive.speed,backwards=rig.motion.reverse,still=speed<.05,i=still?0:backwards?1:1+Math.round(mixGait(rig.motion)),h=rig.prev||{},t=mind;
         if(worn!==gearOf()&&!flat){worn=gearOf();for(const n of skinned)if(n.name!=='Caballo_Mesh')n.visible=worn.includes(n.name);}
         t.step(Math.max(0,dt),{moving:!still,ridden:!!h.ridden,tiro:cart||!!rig.tiro,food:!!rig.graze,near:rig.seen?.far??99,fast:speed>4});
         const next=i?actions[i]:acts.get(t.act||t.pose);
         if(t.act&&this.current===next&&next.time>=next.getClip().duration-.02)t.act=null;
         else if(this.current!==next||this.again){
           this.soft=!this.current?0:!still||!this.still?.24:t.act?.34:t.pose==='Idle'?.9:1.3;this.blend=0;this.again=false;
           if(!next.w){next.reset();next.w=0;if(!i&&!t.act&&!this.current)next.time=(t.sway*1.7)%next.getClip().duration;}else if(t.act)next.time=0;
           settle();next.paused=false;next.enabled=true;next.play();this.current=next;
         }
         // Suave de principio a fin: lo demás cede su parte en la misma medida.
         {const smooth=u=>u*u*(3-2*u),was=smooth(this.blend),u=this.blend=this.soft?Math.min(1,this.blend+Math.max(0,dt)/this.soft):1,k=was<1?(smooth(u)-was)/(1-was):1;
         for(const a of [...actions,...acts.values()]){if(a===next)a.w=(a.w||0)+(1-(a.w||0))*k;else if(a.w){a.w*=1-k;if(a.w<.002){a.w=0;a.stop();}}a.weight=a.w||0;}}
         this.still=still;
         // El cuerpo va en la misma fase que las patas: la da la distancia, no el reloj.
         const pace=1-1.7*Math.min(.24,Math.abs(t.hill||0));run+=(rig.motion.distance-ran)/pace;ran=rig.motion.distance;
         if(i){next.timeScale=backwards?-1:1;const u=run/GLB_GAITS[i-1].meters;this.rise=i===2&&!backwards?Math.max(0,Math.sin(u*2*PI)):0;advance(Math.max(0,dt));next.time=(u-Math.floor(u))*clips[i].duration;advance(0);}
         else{this.rise=0;next.timeScale=1;advance(Math.max(0,dt));}
         this.bodyBob=ik.step({...rig.motion,distance:run},speed,Math.max(0,dt),()=>alive(Math.max(0,dt)),pace,1-actions.slice(1).reduce((n,a)=>n+(a.w||0),0));
         if(flat&&(paint+=Math.max(0,dt))>=.05){paint=0;skinFlat();}
       }catch(err){fail(err);}
     }};
     rig.glb.step(.16);
     if(!rig.glb)return false;
     spare(false);rig.glbState='ready';return true;
   }catch(err){fail(err);return false;}
 }
 // Enganche: dónde se amarra lo que jala el caballo (arado, carreta), en metros del mundo.
 // TiroL y TiroR son las argollas de la collera; LomoL y LomoR, las de la lomera.
 function hitch(rig){
   const at=n=>{const o=rig.glb?.node(n);return o?o.getWorldPosition(new THREE.Vector3()).toArray():null;};
   return rig.glb?{tiro:[at('TiroL'),at('TiroR')],lomo:[at('LomoL'),at('LomoR')]}:null;
 }
 // Lomo: lleva un punto de la silla (en metros del caballo quieto) a donde está ahora, con lo que se mece y se inclina. rise: el jinete se levanta una vez por tranco al trote.
 function saddle(rig){
   const g=rig?.glb,spine=g?.node('Spine');if(!spine)return null;spine.updateWorldMatrix(true,false);return {saddle:spine.matrixWorld.clone().multiply(g.back).elements,rise:g.rise};
 }
 function loadHorse(rig,flat){
   rig.glbState='loading';
   const fail=err=>{if(rig.removed)return;rig.glbState='error';rig.armature.skinNode.visible=true;console.warn('Se conserva el caballo local',err);};
   try{new THREE.GLTFLoader().load(horseURL,g=>attachHorseGLB(rig,g,flat),undefined,fail);}catch(err){fail(err);}
 }
 function removeRig(view,rig){rig.removed=true;rig.glb?.dispose();rig.shadow?.material?.dispose();view.unmodel(rig.node);}
 function buildRig(view,C){const rig=mount(view,C.wagonRig({horseTint:'#bd8150',detail:view.state?.shadows===false?'medium':true}),C);rig.offset=3.12;if(horseURL&&THREE.GLTFLoader)loadHorse(rig,!!view.flat);return rig;}
 function buildHorse(view,C,o={}){
   const rig=mount(view,C.horseRig(o),C);rig.node.scale.setScalar(HORSE_RIG_SCALE*(o.talla||1));rig.floorAt=o.floorAt;rig.pelaje=o.pelaje;
   if(o.saddle||o.riendas){ // el de tiro lleva brida y riendas, sin silla
     for(const [id,list] of [...(o.saddle?[['lumbar',C.saddle()]]:[]),['cabeza',C.bridle()]]){
       const b=rig.armature.bones.find(b=>b.id===id),p=b.p,node=view.model(C.put(list,{x:-p[0],y:-p[1],z:-p[2]}),{priority:true});b.bone.add(node);(rig.spare||=[]).push(node);
     }
     rig.reins=[-1,1].map(side=>({side,nodes:Array.from({length:3},()=>{
       const n=view.model([C.stick([0,0,0],[0,0,1],.022,'cuero',{tint:'#513724',ink:false})],{priority:true});
       rig.node.add(n);return n;
     })}));
     if(o.saddle)rig.stirrups=[-1,1].map(side=>{
       const rail=(a,b)=>C.stick(a,b,.026,'metal',{tint:'#89867a',ink:false});
       const loop=view.model([rail([-.081,0,0],[.081,0,0]),rail([-.081,0,0],[-.062,.12,0]),rail([.081,0,0],[.062,.12,0]),rail([-.062,.12,0],[.062,.12,0])],{priority:true}),
         strap=view.model([C.stick([0,0,0],[0,0,1],.032,'cuero',{h:.02,tint:'#523724',ink:false})],{priority:true});
       rig.node.add(loop,strap);return {side,loop,strap};
     });
   }
   if(horseURL&&THREE.GLTFLoader)loadHorse(rig,!!view.flat);
   return rig;
 }
 // Riendas: segmentos reutilizados, desde el filete deformado de la
 // cabeza hasta las manos del jinete; en reposo cuelgan de la silla.
 function reins(rig,hands=null,feet=null){
   if(!rig.reins)return;
   const head=rig.armature.bones.find(b=>b.id==='cabeza');rig.node.updateMatrixWorld(true);
   for(const {side,nodes} of rig.reins){
     const bit=rig.glb?.node(side<0?'BocadoL':'BocadoR'),a=bit?rig.node.worldToLocal(bit.getWorldPosition(new THREE.Vector3())):new THREE.Vector3(side*.115,1.74,1.47).applyMatrix4(head.skin),
       b=hands?.[side<0?0:1]?rig.node.worldToLocal(new THREE.Vector3(...hands[side<0?0:1])):new THREE.Vector3(side*.18,1.86+horseBob(rig.motion),.20);
     const points=[a,a.clone().lerp(b,.34),a.clone().lerp(b,.70),b];points[1].y-=.065;points[2].y-=.075;
     for(let i=0;i<3;i++){const d=points[i+1].clone().sub(points[i]),n=nodes[i];n.position.copy(points[i]);n.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),d.clone().normalize());n.scale.set(1,1,Math.max(.001,d.length()));}
   }
   const lomo=saddle(rig),on=lomo&&rig.node.matrixWorld.clone().invert().multiply(new THREE.Matrix4().fromArray(lomo.saddle)),ride=(v,bob)=>on?v.applyMatrix4(on):v.setY(v.y+bob);
   for(const {side,loop,strap} of rig.stirrups||[]){
     const k=side<0?0:1,bob=horseBob(rig.motion),
       p=feet?.[k]?rig.node.worldToLocal(new THREE.Vector3(...feet[k])).add(new THREE.Vector3(0,-.065,.015)):ride(new THREE.Vector3(side*.44,1.04,-.06),bob);
     loop.position.copy(p);
     const a=ride(new THREE.Vector3(side*(rig.glb?.36:.26),rig.glb?1.52:1.66,-.09),bob),d=p.clone().add(new THREE.Vector3(0,.12,0)).sub(a);
     strap.position.copy(a);strap.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),d.clone().normalize());strap.scale.set(1,1,Math.max(.001,d.length()));
   }
 }
 function poseRig(rig,p,y,dt){
   const prev=rig.prev;
   rig.motion=motion(prev,p,dt,rig.motion);rig.prev={...p};rig.clock+=Math.max(0,dt);
   rig.node.position.set(p.x,y,p.z);rig.node.rotation.y=p.yaw;
   for(const {part,mesh} of rig.parts)if(part.kind==='wheel')mesh.rotation.x=animation(part,rig.motion).angle;
   const speed=dt>0?rig.motion.moved/dt:0;rig.drive.accel=dt>0?clamp((speed-rig.drive.speed)/dt,-5,5):0;rig.drive.speed=speed;
   rig.drive.turn=dt>0&&prev?clamp(angle(prev.yaw,p.yaw)/dt,-3,3):0;
   rig.armature.step(rig.motion,rig.clock,dt,rig.drive);rig.glb?.step(dt);reins(rig);
 }
 // Los caballos del mapa conservan colisión local y reciben cuerpo animado
 // solo cuando el jugador se acerca. Se liberan mallas al alejarse.
 // Hay de comer si tiene heno enfrente o pisa suelo sin empedrar. Cuándo bajar la cabeza lo decide su carácter.
 function grazes(h,soft){const at=[h.x+sin(h.yaw)*.62,0,h.z+Math.cos(h.yaw)*.62];return !h.tiro&&(!!h.pasto&&hypot(h.pasto[0]-at[0],h.pasto[1]-at[2])<.8||!!soft?.(at));}
 const sees=(h,me)=>{const x=me[0]-h.x,z=me[2]-h.z;return {far:hypot(x,z),turn:angle(h.yaw,atan2(x,z))};};
 function animals(view,C,list,floorAt,soft){
   const active=new Map(),range=42,far=49;
   function step(me,dt){
     if(!me)return;
     for(const h of list){
       const d=hypot(h.x-me[0],h.z-me[2]);let rig=active.get(h.id);
       if(d>far&&rig){active.delete(h.id);removeRig(view,rig);continue;}
       if(d<range&&!rig){rig=buildHorse(view,C,{tint:h.tint,talla:h.talla,pelaje:h.pelaje,detail:view.state?.shadows!==false,saddle:h.rideable!==false,riendas:!!h.riendas,floorAt:floorAt?(x,z)=>floorAt(x,z,h):null});rig.clock=h.id.length*.79;rig.seed=h.id;active.set(h.id,rig);}
       if(rig){rig.graze=grazes(h,soft);rig.tiro=!!h.tiro;rig.seen=sees(h,me);poseRig(rig,h,h.y,dt);rig.node.visible=true;}
     }
   }
   return {step,active,dispose(){for(const rig of active.values())removeRig(view,rig);active.clear();}};
 }
 return {routes,escortPoint,length,sample,footprint,blocked,plan,pose,step,solids,motion,animation,unload,sweep,buildRig,buildHorse,attachHorseGLB,poseRig,gait,animals,grazes,sees,temper,hitch,saddle,legAngles,removeRig,tailPhysics,horseBob,AIRES,reins,HORSE_RIG_SCALE,GLB_SCALE,GLB_GAITS,glbFootPhase};
});
