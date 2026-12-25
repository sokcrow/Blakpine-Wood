'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),T=require('../juego/mundo/fh-mundo-transporte'),L=require('../juego/mundo/fh-mundo-lugar');
const world=(minute,shipments=[],stock={puerto:{raciones:0}},nextCart=null)=>({minute,shipments,stock,nextCart,nextDepartures:{puerto:nextCart},nextLoads:{puerto:nextCart!=null?stock.puerto:{}}});
const trip=(from,to,road,depart,arrive,status='en_camino')=>({from,to,road,depart,arrive,unloadAt:arrive+30,status,cargo:{raciones:12,sal:6,aceite:3},id:road+'.1'});
test('el carro solo transporta carga real y sale del puerto durante los primeros 12 minutos',()=>{
 const t=trip('puerto','villa','camino-puerto-villa',100,220);
 a.equal(T.plan('puerto',world(97)).loaded,false);
 a.equal(T.plan('puerto',world(97,[],{puerto:{raciones:12}},3)).loaded,true);
 let p=T.plan('puerto',world(100,[t]));a.deepEqual(T.pose(p),{x:8,z:-7,yaw:Math.PI});a.equal(p.loaded,true);
 let q=T.plan('puerto',world(106,[t]));a.ok(T.pose(q).z< -17);
 a.equal(T.plan('puerto',world(112,[t])).visible,false);
 a.equal(T.plan('villa',world(214,[t])).path,T.routes.villa.in);
 a.equal(T.plan('villa',world(220,[{...t,status:'descargando'}])).k,1);
});
test('la carga no atraviesa a una persona, ni cambia su posición, y avanza cuando se aparta',()=>{
 const t=trip('puerto','villa','camino-puerto-villa',100,220);
 const cur=T.plan('puerto',world(100,[t])),dest=T.plan('puerto',world(112,[t])),body=[8,0,-11.7],original=body.slice();
 const safe=p=>!T.blocked({...p,y:0},[body]);
 a.deepEqual(T.step(cur,dest,.1,safe),cur);a.deepEqual(body,original);
 let next=T.step(cur,dest,.1,p=>!T.blocked({...p,y:0},[[15,0,-11.7]]));a.ok(next.k>0);a.equal(next.visible,true);
 for(let i=0;i<400;i++)next=T.step(next,dest,.1,()=>true);
 a.equal(next.k,1);a.equal(next.visible,false);
});
test('todos los trayectos de carreta atraviesan suelo libre del mapa nativo a intervalos regulares',()=>{
 for(const [tag,r] of Object.entries(T.routes)){
  const map=require('../juego/mundo/fh-mundo-'+tag),p=L.place(map);
  for(const key of ['in','out'].filter(k=>r[k]))for(let i=0;i<=100;i++){
   const q=T.sample(r[key],i/100);
   for(const [off,rad] of [[-1.1,1.1],[0,1.1],[1.1,.85],[2.2,.56],[3.2,.56],[4.2,.56]]){
    const x=q.x+Math.sin(q.yaw)*off,z=q.z+Math.cos(q.yaw)*off,y=p.land.ground(x,z).y;
    const b=[x,y,z];p.space.push(b,rad,[.3,1,1.6]);a.ok(Math.hypot(b[0]-x,b[2]-z)<.08,tag+' '+key+' '+i);
   }
  }
 }
});
test('estibadores del puerto tienen una rutina de carga y otra sin carga',()=>{
 const port=require('../juego/mundo/fh-mundo-puerto');const workers=port.people.filter(p=>p.supplyDay);
 a.equal(workers.length,2);for(const w of workers){a.equal(w.day[0].act,'platica');a.equal(w.supplyDay[0].act,'carga');a.ok(port.tasks[w.supplyDay[0].where].some(x=>x[1]==='levanta'));}
});

test('la marcha anima las cuatro ruedas por metros y cuatro patas con fases distintas, para al bloquearse',()=>{
 const C=require('../juego/mundo/fh-mundo-cosas'),r=C.wagonRig(),flat=C.things.carreta_abasto({x:0,y:0,z:0,loaded:false});
 a.equal(r.parts.filter(p=>p.kind==='wheel').length,4);a.equal(r.parts.filter(p=>p.kind==='leg').length,4);
 const rebuilt=[...r.body,...r.parts.flatMap(p=>C.put(p.list,{x:p.pivot[0],y:p.pivot[1],z:p.pivot[2]}))];
 const sig=x=>x.map(p=>JSON.stringify([p.lo.map(n=>Math.round(n*1e5)),p.hi.map(n=>Math.round(n*1e5)),p.mat])).sort();
 a.deepEqual(sig(rebuilt),sig(flat),'rig en reposo conserva silueta y proporciones');
 let state={distance:0,stride:0},p={x:8,z:-7};
 for(let i=0;i<10;i++){let q={x:p.x,z:p.z-.1};state=T.motion(p,q,.1,state);p=q;}
 a.ok(Math.abs(state.distance-1)<1e-8);a.ok(state.stride>.8);
 const wheel=r.parts.find(p=>p.kind==='wheel');a.ok(Math.abs(T.animation(wheel,state).angle-2)<1e-8);
 const legs=r.parts.filter(p=>p.kind==='leg').map(p=>T.animation(p,state).angle);
 a.equal(new Set(legs.map(x=>x.toFixed(3))).size,4);
 for(let i=0;i<20;i++)state=T.motion(p,p,.1,state);
 a.ok(Math.abs(T.animation(wheel,state).angle-2)<1e-8);a.ok(state.stride<1e-8);
 const jump=T.motion(p,{x:100,z:100},.1,state);a.equal(jump.distance,state.distance);
});
test('manifiesto visual y descarga no crean artículos que el registro no entregó',()=>{
 const C=require('../juego/mundo/fh-mundo-cosas'),t=trip('puerto','villa','camino-puerto-villa',100,220,'descargando');
 a.equal(C.wagonCargoFor({}).length,0);a.equal(C.cargoKey({raciones:12,sal:0,aceite:1}),'201');
 a.ok(C.wagonCargoFor({sal:1}).length<C.wagonCargoFor(t.cargo).length);
 for(const now of [220,225,235,249,250]){const {remaining,unloaded}=T.unload(t,now);for(const [id,n] of Object.entries(t.cargo))a.equal((remaining[id]||0)+(unloaded[id]||0),n);}
 a.deepEqual(T.unload(t,250).remaining,{});a.deepEqual(T.unload(t,250).unloaded,t.cargo);
});

test('un giro comprueba el espacio barrido por el caballo, no solo ambos extremos',()=>{
 const a0={x:0,z:0,yaw:0},a1={x:0,z:0,yaw:Math.PI/2},person=[2.4,0,2.4];
 const safe=p=>!T.blocked({...p,y:0},[person]);a.ok(safe(a0)&&safe(a1));a.equal(T.sweep(a0,a1,safe),false);
 a.equal(T.sweep(a0,a1,()=>true),true);
});
test('la integración usa pivotes reales de Three en la escena normal y no reconstruye mallas por cuadro',()=>{
 const THREE=require('../juego/assets/vendor/three.min'),C=require('../juego/mundo/fh-mundo-cosas'),scene=new THREE.Scene();let builds=0;
 const view={model(list){builds++;a.ok(list.length>0);const node=new THREE.Group();scene.add(node);return node;}};
 const rig=T.buildRig(view,C);a.equal(builds,6);a.equal(scene.children.length,1);a.equal(rig.node.children.length,6);a.equal(rig.armature.bones.length,28);
 T.poseRig(rig,{x:8,z:-7,yaw:Math.PI},0,.1);scene.updateMatrixWorld(true);
 const wh=rig.parts.find(p=>p.part.kind==='wheel'),offset=new THREE.Vector3(...wh.part.pivot).applyMatrix4(rig.node.matrixWorld);
 a.ok(offset.distanceTo(wh.mesh.getWorldPosition(new THREE.Vector3()))<1e-6);
 for(let i=1;i<=10;i++)T.poseRig(rig,{x:8,z:-7-i*.1,yaw:Math.PI},0,.1);
 scene.updateMatrixWorld(true);a.equal(builds,6);a.ok(Math.abs(wh.mesh.rotation.x-2)<1e-6);
 a.ok(rig.parts.filter(p=>p.part.kind==='leg').some(p=>Math.abs(p.mesh.rotation.x)>.05));
 a.ok(new THREE.Vector3(...wh.part.pivot).applyMatrix4(rig.node.matrixWorld).distanceTo(wh.mesh.getWorldPosition(new THREE.Vector3()))<1e-6);
});

test('caballo detallado: silueta orgánica, normales sanas, límites por nivel de detalle',()=>{
 const C=require('../juego/mundo/fh-mundo-cosas');
 const r=C.horseRig({detail:true}),m=C.horseRig({detail:false}),tri=l=>l.reduce((n,s)=>n+s.faces.reduce((n,f)=>n+f.length-2,0),0);
 const all=r=>[...r.body,...r.parts.flatMap(p=>p.list)];
 // Presupuesto de lo que se renderiza: la escultura sustituye, no
 // duplica, las secciones de construcción.
 const visible=r=>[r.hull,...r.parts.flatMap(p=>['breath','shoulder','leg','shin'].includes(p.kind)?[]:['neck','head'].includes(p.kind)?p.list.slice(1):p.list)];
 a.ok(tri(visible(r))<2200&&tri(visible(m))<1650&&tri(visible(r))>tri(visible(m)));
 for(const k of ['leg','shin','hoof'])a.equal(r.parts.filter(p=>p.kind===k).length,4);
 for(const k of ['head','neck','breath','tail'])a.equal(r.parts.filter(p=>p.kind===k).length,1);
 for(const s of all(r).filter(s=>!s.hidden)){
   a.equal(s.ink,false,'sin líneas negras de alambre');
   a.ok(s.lo.every(Number.isFinite)&&s.hi.every(Number.isFinite));
   a.ok(s.nrm.every(f=>f.every(q=>Math.abs(Math.hypot(...q)-1)<1e-5)));
   a.ok(s.planes.every(q=>Math.abs(Math.hypot(...q.slice(0,3))-1)<1e-5));
   a.ok(s.uv.every(f=>f.every(p=>p.every(v=>v>=0&&v<=1))));
 }
});
test('cuatro apoyos: durante apoyo la pezuña no patina; recoge la pata en vuelo',()=>{
 const C=require('../juego/mundo/fh-mundo-cosas'),r=C.horseRig(),legs=r.parts.filter(p=>p.kind==='leg');
 a.equal(new Set(legs.map(p=>p.phase)).size,4);
 for(const p of legs){
   const rest=C.horseLeg(p.hip,p.front);if(p.front)a.ok(Math.abs(rest.upper)<.20&&Math.abs(rest.lower)<.20,'manos casi rectas en reposo');
   let previous=null,raised=false;
   for(let t=0;t<3;t+=.005){
     const g=T.gait(p,{distance:t,stride:1}),pose=C.horseLeg(g.hip,p.front,g.z,g.lift);
     a.ok(pose.foot[1]>=.1049);
     a.ok(Math.abs(Math.hypot(...pose.knee.map((x,i)=>x-g.hip[i]))-p.A)<1e-6);
     a.ok(Math.abs(Math.hypot(...pose.foot.map((x,i)=>x-pose.knee[i]))-p.B)<1e-6);
     if(g.stance&&previous?.stance){a.ok(Math.abs(pose.foot[2]+t-previous.world)<1e-6,'sin patinaje durante apoyo');a.ok(Math.abs(pose.foot[1]-.105)<1e-6);}
     if(g.lift>.16)raised=true;
     previous={stance:g.stance,world:pose.foot[2]+t};
   }
   a.ok(raised);
 }
});
test('reposo respira y mueve cabeza y cola; al alejarse se libera sin perder colisión',()=>{
 const THREE=require('../juego/assets/vendor/three.min'),C=require('../juego/mundo/fh-mundo-cosas'),L=require('../juego/mundo/fh-mundo-lugar'),P=require('../juego/mundo/fh-mundo-puerto'),place=L.place(P),scene=new THREE.Scene();
 const view={state:{shadows:false},model(){const n=new THREE.Group();scene.add(n);return n;},unmodel(n){scene.remove(n);}};
 a.equal(place.animals.length,1);const h=place.animals[0],animals=T.animals(view,C,place.animals);
 const hit=place.space.ray([h.x-3,h.y+1,h.z],[1,0,0],6);a.ok(hit?.s.hidden);
 animals.step([h.x,h.y,h.z-4],.1);a.equal(animals.active.size,1);a.equal(scene.children.length,1);
 const rig=animals.active.get(h.id),head=rig.parts.find(x=>x.part.kind==='head').mesh,tail=rig.parts.find(x=>x.part.kind==='tail').mesh,was=[head.rotation.x,tail.rotation.y];
 for(let i=0;i<20;i++)animals.step([h.x,h.y,h.z-4],.1);
 a.notDeepEqual([head.rotation.x,tail.rotation.y],was);a.equal(rig.motion.distance,0);
 for(const x of rig.armature.bones.filter(x=>x.id.endsWith('_casco')))a.ok(Math.abs(x.pose.elements[13]-.105)<1e-6);
 animals.step([h.x+60,h.y,h.z],.1);a.equal(animals.active.size,0);a.equal(scene.children.length,0);
 a.ok(place.space.ray([h.x-3,h.y+1,h.z],[1,0,0],6)?.s.hidden);
 animals.step([h.x,h.y,h.z-4],.1);a.equal(animals.active.size,1);animals.dispose();a.equal(scene.children.length,0);
});

test('esculpido por media sección: vértices y triángulos reflejados de torso',()=>{
 const C=require('../juego/mundo/fh-mundo-cosas'),r=C.horseRig(),torso=r.parts.find(p=>p.kind==='breath').list[0];
 const sig=f=>f.map(p=>p.map(n=>Math.round(n*1e6)).join(',')).sort().join(';');
 const set=new Set(torso.faces.map(sig));
 for(const f of torso.faces)a.ok(set.has(sig(f.map(([x,y,z])=>[-x,y,z]))),'topología reflejada exacta');
 a.ok(torso.hi[0]>.36&&torso.hi[0]<.42&&torso.hi[1]-torso.lo[1]>.80);
});
test('huesos y piel: esqueleto jerárquico, pesos normalizados, malla continua deformada',()=>{
 const THREE=require('../juego/assets/vendor/three.min'),C=require('../juego/mundo/fh-mundo-cosas'),scene=new THREE.Scene();
 const view={state:{shadows:false},model(list){const n=new THREE.Group(),P=[],N=[];for(const s of list)if(!s.hidden)for(let i=0;i<s.faces.length;i++){const f=s.faces[i];for(let k=1;k+1<f.length;k++)for(const j of [0,k,k+1]){P.push(...f[j]);N.push(...(s.nrm?.[i][j]||s.planes[i].slice(0,3)));}}if(P.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));n.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial()));}scene.add(n);return n;}};
 const rig=T.buildHorse(view,C),arm=rig.armature,D=arm.data;
 a.ok(arm.skeleton instanceof THREE.Skeleton&&arm.bones.length===28);
 const by=id=>arm.bones.find(b=>b.id===id);a.equal(by('cuello2').bone.parent,by('cuello1').bone);a.equal(by('cola4').bone.parent,by('cola3').bone);a.equal(by('manoI_casco').bone.parent,by('manoI_cana').bone);
 a.ok(D&&D.position.count>1000);for(let i=0;i<D.position.count;i++)a.ok(Math.abs(D.weight[i*2]+D.weight[i*2+1]-1)<1e-6);
 T.poseRig(rig,{x:0,z:0,yaw:0},0,.05);const before=D.position.array.slice();
 for(let i=1;i<=20;i++)T.poseRig(rig,{x:0,z:i*.07,yaw:i*.005},0,.05);
 a.ok(D.position.array.some((v,i)=>Math.abs(v-before[i])>.04));
 a.ok(D.position.array.every(Number.isFinite)&&D.normal.array.every(Number.isFinite)); 
 a.ok(D.g.boundingSphere.radius<3);
});
test('cola con inercia: se propaga desde la raíz y amortigua tras parar',()=>{
 let state;
 for(let i=0;i<60;i++)state=T.tailPhysics(state,1/60,{turn:1.8,accel:1,stride:1});
 const root=state[0].y,last=state[4].y;a.ok(Math.abs(root)>.1&&Math.abs(last)>0&&Math.abs(last)<Math.abs(root));
 for(let i=0;i<360;i++)state=T.tailPhysics(state,1/60,{});
 a.ok(state.every(o=>Math.abs(o.x)+Math.abs(o.y)+Math.abs(o.vx)+Math.abs(o.vy)<.006));
});

test('la escultura soldada es cerrada, simétrica y conserva pesos de ambos lados',()=>{
 const M=require('../juego/mundo/fh-mundo-caballo-malla'),C=require('../juego/mundo/fh-mundo-cosas');
 for(const [name,m] of Object.entries(M)){
   const set=new Set(m.v.map(v=>v.join(','))),edge=new Map();
   for(const [x,y,z] of m.v)a.ok(set.has([-x,y,z].join(',')));
   for(const f of m.f)for(let j=0;j<3;j++){const k=[f[j],f[(j+1)%3]].sort((a,b)=>a-b).join(',');edge.set(k,(edge.get(k)||0)+1);}
   a.ok([...edge.values()].every(n=>n===2));a.ok(m.f.length<(name==='high'?1300:900));
   a.ok(m.w.every(([a,b,u])=>a>=0&&a<20&&b>=0&&b<20&&u>=0&&u<=.5));
   const s=C.horseHull('#bd8150',name==='high');a.equal(s.faces.length,m.f.length);
   a.equal(s.hints.length,s.faces.length);a.ok(s.nrm.every(f=>f.every(n=>Math.abs(Math.hypot(...n)-1)<1e-5)));
 }
});


test('anatomía: carpo, caña, antebrazo y muslo mantienen volumen en ambas resoluciones',()=>{
 const M=require('../juego/mundo/fh-mundo-caballo-malla');
 function width(m,y,front){
   const x=[];
   for(const f of m.f)for(let i=0;i<3;i++){
     const a=m.v[f[i]],b=m.v[f[(i+1)%3]];
     if((a[1]-y)*(b[1]-y)>=0)continue;
     const t=(y-a[1])/(b[1]-a[1]),px=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t;
     if(px>.08&&(front?z>0:z<0))x.push(px);
   }
   return Math.max(...x)-Math.min(...x);
 }
 for(const m of Object.values(M)){
   for(const front of [false,true]){
     const cannon=width(m,.34,front),joint=width(m,.61,front),muscle=width(m,.94,front);
     a.ok(cannon>=.092,'caña robusta');
     a.ok(joint>=.112,'carpo/corvejón definido');
     a.ok(muscle>joint*1.30,'masa muscular sobre la articulación');
   }
   // Todos los vértices pertenecen a la misma superficie soldada.
   const edges=m.v.map(()=>[]);
   for(const f of m.f)for(let i=0;i<3;i++){const a=f[i],b=f[(i+1)%3];edges[a].push(b);edges[b].push(a);}
   const seen=new Set([0]),pending=[0];while(pending.length){for(const b of edges[pending.pop()])if(!seen.has(b)){seen.add(b);pending.push(b);}}
   a.equal(seen.size,m.v.length);
 }
});

test('guía de Sok: articulaciones alcanzan sus puntos de perfil y las normales son compatibles',()=>{
 const C=require('../juego/mundo/fh-mundo-cosas'),M=require('../juego/mundo/fh-mundo-caballo-malla');
 const px=p=>[780-p[2]*275,940-p[1]*275];
 for(const p of C.horseRig().parts.filter(p=>p.kind==='leg')){
   const pose=C.horseLeg(p.hip,p.front),k=px(pose.knee);
   const goal=p.front?[644,778]:[996,766];
   a.ok(Math.hypot(k[0]-goal[0],k[1]-goal[1])<14,'articulación próxima al trazado');
   for(let stride=0;stride<=1.001;stride+=.1)for(let t=0;t<2;t+=.025){
     const g=T.gait(p,{distance:t,stride}),q=C.horseLeg(g.hip,p.front,g.z,g.lift);
     a.ok(Math.abs(q.foot[2]-g.z)<1e-6&&Math.abs(q.foot[1]-(.105+g.lift))<1e-6,'objetivo de apoyo alcanzable');
   }
 }
 for(const m of Object.values(M)){
   a.equal(m.n.length,m.f.length);a.ok(m.n.filter(Boolean).length>m.f.length*.45);
   for(let i=0;i<m.n.length;i++)if(m.n[i]){
     const n=m.n[i];a.ok(Math.abs(Math.hypot(...n)-1)<.001);
     const [A,B,C]=m.f[i].map(j=>m.v[j]),u=B.map((v,j)=>v-A[j]),v=C.map((v,j)=>v-A[j]),c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...c);
     a.ok(c.reduce((s,x,j)=>s+x*n[j]/l,0)>.45,'normal coherente con la escultura');
   }
 }
});

test('el punto de escolta queda al lateral del carro y nunca manda al PJ cruzar un lado bloqueado',()=>{
 const T=require('../juego/mundo/fh-mundo-transporte'),p={x:3,z:-7,yaw:Math.PI*.25,y:0};
 const q=T.escortPoint(p,[5,0,-9],v=>!T.blocked(p,[[v.x,0,v.z]]));a.ok(q);a.equal(T.blocked(p,[[q.x,0,q.z]]),false);
 const alternate=T.escortPoint(p,[5,0,-9],v=>v.side!==q.side,q.side);a.equal(alternate.side,-q.side);
 a.equal(T.escortPoint(p,[5,0,-9],()=>false),null);
});

test('el viajero puede salir por el portón norte de Vado y andar hasta la explanada de descarga sin caída ficticia',()=>{
 const M=require('../juego/mundo/fh-mundo-paso'),p=L.place(require('../juego/mundo/fh-mundo-villa')),events=[];
 const actor=M.walker(p.space,M.traits({str:16,dex:12,height:1.72,bound:p.bound}),{at:[0,0,-52],yaw:Math.PI,tell:e=>events.push(e)});
 for(let i=0;i<620;i++)actor.step(1/60,{x:0,z:-1});
 a.ok(actor.pos[2]<-69&&actor.pos[2]>-71);
 for(let i=0;i<360;i++)actor.step(1/60,{x:1,z:0});
 a.ok(Math.hypot(actor.pos[0]-10,actor.pos[2]+70)<1);
 a.equal(actor.mode,'ground');
 a.equal(events.some(e=>e.kind==='orilla'||e.kind==='caida'),false);
});
