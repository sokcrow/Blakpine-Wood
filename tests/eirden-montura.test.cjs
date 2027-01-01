const test=require('node:test'),a=require('node:assert/strict');
const D='../juego/mundo/',F=require(D+'fh-mundo-forma'),M=require(D+'fh-mundo-paso'),L=require(D+'fh-mundo-lugar'),R=require(D+'fh-mundo-montura'),T=require(D+'fh-mundo-transporte'),C=require(D+'fh-mundo-cosas'),B=require(D+'fh-mundo-cuerpo'),THREE=require('../juego/assets/vendor/three.min');
const port=require(D+'fh-mundo-puerto');
const hold=(r,w,n,input={})=>{for(let i=0;i<n;i++)r.update(w,1/60,input);};
function setup({walls=[],water=()=>-100}={}){
 const space=F.space({ground:()=>({y:0,n:[0,1,0]})});space.water=water;space.flow=()=>[0,0];space.seats=[];
 const h={x:0,z:0,y:0,yaw:0,id:'caballo',rideable:true};h.solids=[R.solid(h)];space.add(h.solids);space.add(walls);
 const place={space,bound:40,animals:[h]},w=M.walker(space,M.traits({height:1.75,bound:40}),{at:[1,0,0]});space.bodies=()=>[w];
 return {place,h,w,r:R.create(place)};
}
test('montar en el puerto real, mover jinete/caballo, cambiar aire, frenar, desmontar y persistir',()=>{
 const place=L.place(port),h=place.animals[0],sign=port.signs.find(s=>s[0].startsWith('Monturas')),w=M.walker(place.space,M.traits({height:1.75,bound:place.bound}),{at:[sign[1],h.y,sign[2]]});place.space.bodies=()=>[w];
 const r=R.create(place);a.equal(r.near(w),h);a.ok(r.start(w));a.equal(w.mode,'mounted');a.equal(h.ridden,true);
 a.equal(r.change(),null);hold(r,w,65);a.equal(r.current.phase,'montado');const start=h.x,z=h.z;hold(r,w,60,{x:Math.sin(h.yaw),z:Math.cos(h.yaw)});
 a.ok(Math.hypot(h.x-start,h.z-z)>.5);a.ok(Math.hypot(w.pos[0]-h.x,w.pos[2]-h.z)<.16);a.equal(r.gait.id,'paso');
 a.equal(r.change().id,'trote');a.equal(r.change().id,'galope');a.equal(r.change().id,'paso');
 a.equal(r.stop(w).ok,false);hold(r,w,60);a.ok(r.stop(w).ok);hold(r,w,60);
 a.equal(w.mode,'ground');a.equal(h.ridden,false);a.equal(r.current,null);a.ok(Math.hypot(w.pos[0]-h.x,w.pos[2]-h.z)>.6);
 const saved=r.save(),again=L.place(port);R.create(again,saved);a.ok(Math.hypot(again.animals[0].x-h.x,again.animals[0].z-h.z)<.002);
});
test('un muro bloquea al caballo a galope; al rodear se mueve, no atraviesa al NPC',()=>{
 const wall=F.box(0,0,7,4,4,.35),{place,h,w,r}=setup({walls:[wall]});a.ok(r.start(w));hold(r,w,60);r.change();r.change();
 hold(r,w,180,{z:1});a.ok(h.z+1.38<=6.825+.02,'el hocico a escala conserva margen antes del muro');a.ok(h.z>1.5);a.equal(r.current.speed,0);a.equal(r.current.blocked,true);
 // Colisión actualizada, no deja caja invisible en el origen.
 const original=place.space.ray([-2,.9,0],[1,0,0],4);a.equal(original,null);
 const now=place.space.ray([h.x-2,h.y+.9,h.z],[1,0,0],4);a.ok(now?.s.hidden);
 hold(r,w,80,{x:1});a.ok(h.x>.4,'gira para apartarse');
 const npc={pos:[h.x+2,0,h.z],height:1.7};place.space.bodies=()=>[w,npc];const old=[...npc.pos];hold(r,w,150,{x:1});a.deepEqual(npc.pos,old);a.ok(h.x<npc.pos[0]-.55);
});
test('no monta a distancia, con arma desenvainada, ni bajo techo; agua impide avanzar',()=>{
 let {h,w,r,place}=setup({water:(x,z)=>z>3?.8:-100});w.put([4,0,0]);a.equal(r.near(w),null);a.equal(r.start(w,h),false);
 w.put([1,0,0]);w.draw=1;a.equal(r.start(w,h),false);w.draw=0;
 const roof=F.box(0,2.25,0,4,.3,4);place.space.add(roof);a.equal(r.start(w,h),false);place.space.drop(roof);
 a.ok(r.start(w));hold(r,w,60);r.change();r.change();hold(r,w,200,{z:1});a.ok(h.z<1.9,'no baja al agua');a.equal(r.current.speed,0);
});
test('desmontar exige suelo libre en un lateral y guardar a caballo conserva un punto de desembarque',()=>{
 const {place,h,w,r}=setup();a.ok(r.start(w));hold(r,w,60);const safe=r.safePlayer(w);a.ok(safe.every(Number.isFinite));a.ok(Math.abs(safe[0])>.56);
 const walls=[F.box(1.12,0,0,.9,3,4),F.box(-1.12,0,0,.9,3,4)];place.space.add(walls);a.equal(r.stop(w).ok,false);a.equal(w.mode,'mounted');place.space.drop(walls);a.ok(r.stop(w).ok);hold(r,w,60);a.equal(w.mode,'ground');
});
test('trote en diagonales y galope con suspensión: objetivos de IK alcanzables y fase según velocidad real',()=>{
 const legs=C.horseRig().parts.filter(p=>p.kind==='leg'),stance=(b,d)=>legs.map(p=>T.gait(p,{distance:d,stride:1,gaitMix:b}).stance);
 for(let d=0;d<2;d+=.013){const q=stance(1,d);a.equal(q[0],q[3]);a.equal(q[1],q[2]);}
 a.ok(Array.from({length:200},(_,i)=>stance(2,i*.012)).some(q=>q.every(x=>!x)));
 for(const p of legs)for(let m=0;m<=2;m+=.2)for(let d=0;d<2;d+=.017){
   const g=T.gait(p,{distance:d,stride:1,gaitMix:m}),pose=C.horseLeg(g.hip,p.front,g.z,g.lift);
   a.ok(Math.abs(pose.foot[1]-.105-g.lift)<.002&&Math.abs(pose.foot[2]-g.z)<.002);
 }
 let state={distance:0,stride:0},p={x:0,z:0,ridden:true};
 for(let i=0;i<60;i++){const q={x:0,z:p.z+5.5/60,ridden:true};state=T.motion(p,q,1/60,state);p=q;}
 a.ok(state.distance>5.49&&state.gaitMix>1.95);const d=state.distance;
 for(let i=0;i<60;i++)state=T.motion(p,p,1/60,state);
 a.equal(state.distance,d);a.ok(state.stride<.001);
});
test('silla y brida fijadas a huesos reales; el jinete monta a horcajadas y sujeta riendas',()=>{
 const scene=new THREE.Scene(),view={state:{shadows:true},model(){const n=new THREE.Group();scene.add(n);return n;},unmodel(n){scene.remove(n);}};
 const rig=T.buildHorse(view,C,{saddle:true});const torso=rig.armature.bones.find(b=>b.id==='lumbar'),head=rig.armature.bones.find(b=>b.id==='cabeza');
 a.ok(torso.bone.children.some(o=>o.isGroup)&&head.bone.children.some(o=>o.isGroup));a.equal(rig.reins.length,2);a.equal(rig.stirrups.length,2);
 const {place,h,w,r}=setup();r.start(w);hold(r,w,60);
 const home=[],parent=[],slot={};const add=(n,p,at)=>{slot[n]=home.length;home.push(at);parent.push(p?slot[p]:-1);};
 add('Hips',null,[0,.52,0]);add('Spine','Hips',[0,.08,0]);add('Chest','Spine',[0,.1,0]);add('Neck','Chest',[0,.13,0]);add('Head','Neck',[0,.05,0]);
 for(const [s,m] of [['L',1],['R',-1]]){add('Shoulder'+s,'Chest',[m*.03,.1,0]);add('UpperArm'+s,'Shoulder'+s,[m*.07,0,0]);add('Forearm'+s,'UpperArm'+s,[m*.03,-.16,0]);add('Hand'+s,'Forearm'+s,[m*.02,-.15,0]);add('Fingers'+s,'Hand'+s,[0,-.04,0]);add('Thumb'+s,'Hand'+s,[0,-.02,.02]);add('Thigh'+s,'Hips',[m*.05,-.02,0]);add('Shin'+s,'Thigh'+s,[0,-.23,0]);add('Foot'+s,'Shin'+s,[0,-.23,0]);add('Toes'+s,'Foot'+s,[0,-.03,.06]);}
 const now=new Float64Array(home.length*4),hip=[0,.52,0];for(let i=3;i<now.length;i+=4)now[i]=1;
 const b={rig:{slot,now,hip,home,parent,scale:1.75}},l=B.create(b,place.space,{height:1.75});l.set(w,w.pos,w.yaw,1/60);b.rig.pose();
 const Lf=l.where('FootL'),Rf=l.where('FootR'),hl=l.where('HandL'),hr=l.where('HandR'),pel=l.where('Hips');
 a.ok(Lf[0]>.35&&Rf[0]<-.35,'pies a ambos lados');
 a.ok(Lf[1]>.87&&Rf[1]>.87);a.ok(hl[0]>0&&hr[0]<0);a.ok(pel[1]>R.SEAT.y-.04&&pel[1]<R.SEAT.y+.09);T.poseRig(rig,h,h.y,1/60);T.reins(rig,[hr,hl],[Rf,Lf]);a.ok(rig.stirrups[0].loop.position.y>.85);a.ok(rig.reins.every(r=>r.nodes.every(n=>Number.isFinite(n.scale.z))));
});

test('el personaje real del motor, humano o mediano, conserva una pose montada válida',()=>{
 const fs=require('node:fs'),path=require('node:path'),A=require('../juego/rules/dnd/fh-dnd-actors.js'),S=require(D+'fh-mundo-funda'),Bulk=require(D+'fh-mundo-bulto');
 const had=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>({})})};
 (0,eval)(fs.readFileSync(path.join(__dirname,'../juego/personajes/fh-personajes.js'),'utf8'));globalThis.FHPersonajesFuente();globalThis.document=had;
 const hadPath=globalThis.Path2D;globalThis.Path2D=class{addPath(){}};
 const paint=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='getImageData'?()=>({data:new Uint8ClampedArray(64*64*4)}):()=>({addColorStop(){}}),set:(t,k,v)=>{t[k]=v;return true;}});
 const shop=globalThis.FHPersonajes.create({makeCanvas:s=>({width:s,height:s,getContext:()=>paint})});
 try{for(const speciesId of ['human','halfling']){
   const data=shop.actor(speciesId,{profile:{seed:'Montura-'+speciesId,classId:'fighter',speciesId,weaponId:'longsword'},size:64,clips:['Reposo']});
   const b=A.body(THREE,data),{place,h,r}=setup(),w=M.walker(place.space,M.traits({height:b.height,bound:40}),{at:[1,0,0]});
   b.sheath=S.fit(data);b.bulk=Bulk;if(b.sheath){const a=b.sheath;w.armed={side:a.side,two:a.two,focus:a.focus,time:a.time};b.scabbard=S.wear(THREE,b,a);}
   place.space.bodies=()=>[w];a.ok(r.start(w));hold(r,w,60);
   const l=B.create(b,place.space,{height:b.height});b.play('Reposo');
   for(let i=0;i<20;i++){l.set(w,w.pos,w.yaw,1/60);b.step(1/60);}
   const lf=l.where('FootL'),rf=l.where('FootR'),pel=l.where('Hips');
   a.ok([lf,rf,pel,l.where('HandL'),l.where('HandR')].flat().every(Number.isFinite));
   a.ok(lf[0]>.24&&rf[0]<-.24,'piernas abiertas');a.ok(pel[1]>R.SEAT.y-.04&&pel[1]<R.SEAT.y+.12);
   if(b.sheath){a.equal(typeof b.rig.gear,'function','la espada se mantiene en funda al montar');a.ok(b.rig.gear('Weapon'+b.sheath.side)?.p?.every(Number.isFinite));}
   b.dispose?.();
 }}finally{globalThis.Path2D=hadPath;}
});

test('reversa: sale recto de una pared sin giro de 180, frena, no desmonta en movimiento',()=>{
 const {h,w,r}=setup({walls:[F.box(0,0,5,4,4,.3)]});a.ok(r.start(w));hold(r,w,60);r.change();r.change();
 hold(r,w,180,{z:1});const at=h.z;a.ok(at>2);a.equal(r.current.blocked,true);a.equal(r.current.speed,0);
 hold(r,w,80,{z:-1});a.ok(h.z<at-.75);a.ok(Math.abs(h.yaw)<.001);a.ok(r.current.speed<-.8&&r.current.speed>=-R.REVERSE-.001);
 a.ok(w.mount.reversing);a.equal(w.mount.gait,'paso');a.equal(r.gait.id,'galope');a.ok(w.vel[2]<0&&w.speed>0);
 a.equal(r.stop(w).ok,false);hold(r,w,60);a.equal(r.current.speed,0);a.ok(r.stop(w).ok);
});
test('reversa no atraviesa un muro trasero y permite salir de una intrusión de NPC',()=>{
 const {h,w,r,place}=setup({walls:[F.box(0,0,-4,4,4,.3)]});a.ok(r.start(w));hold(r,w,60);
 hold(r,w,240,{z:-1});a.ok(h.z>-3);a.equal(r.current.speed,0);
 hold(r,w,120,{z:1});a.ok(h.z>-1);
 hold(r,w,60);const old=h.z,npc={pos:[h.x,0,h.z+1.2],height:1.7};place.space.bodies=()=>[w,npc];const before=npc.pos.slice();
 hold(r,w,45,{z:-1});a.ok(h.z<old-.35);a.deepEqual(npc.pos,before);
});
test('IK de marcha atrás: los apoyos compensan el desplazamiento negativo y no corren al quedar quieto',()=>{
 const legs=C.horseRig().parts.filter(p=>p.kind==='leg');let p={x:0,z:0,yaw:0,ridden:true},state={distance:0,stride:0};
 for(let i=0;i<180;i++){
   const q={...p,z:p.z-R.REVERSE/60},next=T.motion(p,q,1/60,state);
   if(i>60)for(const leg of legs){const a0=T.gait(leg,state),a1=T.gait(leg,next);if(a0.stance&&a1.stance)a.ok(Math.abs(q.z-p.z+a1.z-a0.z)<.0002);}
   state=next;p=q;
 }
 a.ok(state.reverse);a.ok(state.distance < -3.29);a.equal(state.gaitMix,0);
 const d=state.distance;for(let i=0;i<60;i++)state=T.motion(p,p,1/60,state);a.equal(state.distance,d);a.ok(state.stride<.001);
});

test('el GLB conserva las cuatro animaciones en vista sencilla y aplica Walk hacia atrás',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),ctx=vm.createContext({THREE,console,ArrayBuffer,Uint8Array,TextDecoder,TextEncoder,Promise});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../juego/assets/vendor/GLTFLoader.js'),'utf8'),ctx);
 const file=fs.readFileSync(path.join(__dirname,'../forest-horror/biblioteca/modelos_glb/caballo.glb')),buf=file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength);
 const glb=await new Promise((resolve,reject)=>new THREE.GLTFLoader().parse(buf,'',resolve,reject));
 const scene=new THREE.Scene(),view={state:{shadows:false},flat:true,model(){const n=new THREE.Group();scene.add(n);return n;},unmodel(n){scene.remove(n);}};
 const rig=T.buildHorse(view,C,{saddle:true});
 a.ok(T.attachHorseGLB(rig,glb,true));a.equal(rig.glbState,'ready');a.equal(rig.armature.skinNode.visible,false);
 a.equal(rig.glb.proxies.length,3,'cuerpo, silla y brida; sin arnés de tiro');a.ok(rig.glb.proxies.every(p=>p.mesh.isMesh&&!p.mesh.isSkinnedMesh&&!p.source.visible&&p.p.array.every(Number.isFinite)));
 const p=rig.glb.proxies[0],rest=p.p.array.slice();
 const pos={x:0,z:0,yaw:0,ridden:true};
 for(let i=0;i<7;i++){pos.z-=R.REVERSE*.06;T.poseRig(rig,pos,0,.06);}
 a.ok(rig.motion.reverse);a.equal(rig.glb.current.getClip().name,'Walk');a.ok(rig.glb.current.timeScale<0);
 a.ok(p.p.array.some((v,i)=>Math.abs(v-rest[i])>.01),'se deforma la piel del GLB, no una malla distinta');
 a.ok(p.p.array.every(Number.isFinite));
 const t=rig.glb.current.time;pos.z-=R.REVERSE*.06;T.poseRig(rig,pos,0,.06);a.ok(rig.glb.current.time<t||t<.12);
 T.removeRig(view,rig);a.equal(rig.glb.scene.parent,null);
});

test('recuperar una montura atrapada por la carreta después de desmontar sin perderla',()=>{
 const {h,w,r,place}=setup();a.ok(r.start(w));hold(r,w,60);a.ok(r.stop(w).ok);hold(r,w,60);
 const orig={x:h.x,z:h.z},cart=T.solids({x:0,z:0,yaw:0},0,F);
 place.space.add(cart);
 a.equal(r.start(w,h),false,'el arranque antiguo rechaza el volumen ocupado');
 a.ok(r.recoveryNear(w)===h,'la montura sigue alcanzable aunque no pueda montarse');
 const result=r.recover(w,h);
 a.ok(result.ok);a.equal(h.id,'caballo');a.equal(place.animals.length,1);a.ok(Math.hypot(h.x-orig.x,h.z-orig.z)>.4);
 a.ok(!T.blocked({x:0,z:0,yaw:0,y:0},r.cartBodies(),.56));
 const pos=r.save();a.equal(pos.caballo.x,h.x.toFixed(3)*1);
});

test('la carreta espera al caballo estacionado, y reanuda sin atraparlo cuando se retira',()=>{
 const {h,w,r}=setup();w.put([10,0,10]);const p={x:0,z:-4.1,y:0,yaw:0};
 a.ok(T.blocked(p,r.cartBodies(),.56),'el volumen de enganche alcanza al caballo aunque no tenga jinete');
 h.x=8; a.equal(T.blocked(p,r.cartBodies(),.56),false);
});
test('rescate de jinete con carro superpuesto, preserva identidad y deja un sitio de montar y bajar',()=>{
 const {h,w,r,place}=setup();a.ok(r.start(w));hold(r,w,60);
 const cart=T.solids({x:0,z:0,yaw:0},0,F);place.space.add(cart);
 a.equal(r.action(w),'Liberar caballo');
 const q=r.recover(w);
 a.ok(q.ok);a.equal(w.mode,'ground');a.equal(h.ridden,false);a.equal(r.current,null);a.equal(place.animals.length,1);
 a.ok(!T.blocked({x:0,z:0,y:0,yaw:0},r.cartBodies(),.56));
 a.ok(r.near(w)===h,'recupera también el sitio para montar sin perder el caballo');
 a.ok(r.start(w));hold(r,w,60);a.equal(r.current.phase,'montado');
});
test('no permite llamar a un caballo normal ni recuperar desde lejos',()=>{
 const {h,w,r}=setup();a.equal(r.recoveryNear(w),null);a.equal(r.recover(w,h).ok,false);
 w.put([10,0,10]);a.equal(r.recoveryNear(w),null);a.equal(r.recover(w,h).ok,false);
});
test('un guardado antiguo con caballo dentro del volumen del carro se restaura a un punto libre',()=>{
 const {place,h,w}=setup();w.put([12,0,12]);const saved={caballo:{x:5,y:0,z:0,yaw:0}};
 place.space.add(T.solids({x:5,z:0,yaw:0},0,F));
 const r=R.create(place,saved);
 a.ok(Math.hypot(h.x-5,h.z)>.3);
 a.equal(T.blocked({x:5,y:0,z:0,yaw:0},r.cartBodies(),.56),false);
 a.equal(h.id,'caballo');a.equal(place.animals.length,1);
});
test('mapa nativo: caballo superpuesto con geometría de una carreta estática se recupera por acción contextual',()=>{
 const map={...port,things:[...port.things,{kind:'carreta_abasto',x:13,z:-6,yaw:0,horse:false,loaded:false}]};
 const place=L.place(map),h=place.animals[0],w=M.walker(place.space,M.traits({height:1.75,bound:place.bound}),{at:[11.4,0,-6]});place.space.bodies=()=>[w];const r=R.create(place);
 a.equal(r.action(w),'Liberar caballo');
 a.ok(r.recover(w).ok);
 for(const s of [-1,1]){
   const [x,z]=R.offset(h,s*1.05,0);w.put([x,place.space.floorAt(x,z,h.y+.3).y,z]);
   if(r.near(w)===h)break;
 }
 a.equal(r.action(w),'Montar');a.ok(r.start(w));hold(r,w,60);a.equal(r.current.phase,'montado');a.equal(place.animals.length,1);
});

test('GLB visible: escala de 2,04 m, galope de cuatro apoyos, IK y suela tangente al piso inclinado',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),ctx=vm.createContext({THREE,console,ArrayBuffer,Uint8Array,TextDecoder,TextEncoder,Promise});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../juego/assets/vendor/GLTFLoader.js'),'utf8'),ctx);
 const file=fs.readFileSync(path.join(__dirname,'../forest-horror/biblioteca/modelos_glb/caballo.glb')),buf=file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength);
 const glb=await new Promise((resolve,reject)=>new THREE.GLTFLoader().parse(buf,'',resolve,reject));
 const view={model(){return new THREE.Group();},state:{shadows:true}};
 const n=new THREE.Vector3(0,1,-.035).normalize(),ground=z=>z*.035;
 const rig=T.buildHorse(view,C,{floorAt:(x,z)=>({y:ground(z),n:n.toArray()})});
 a.ok(T.attachHorseGLB(rig,glb,false));a.ok(Math.abs(rig.node.scale.y*rig.glb.scene.scale.y-T.GLB_SCALE)<1e-6);
 const size=new THREE.Box3().setFromObject(rig.glb.scene).getSize(new THREE.Vector3());a.ok(size.y>2&&size.y<2.1);
 const pos={x:0,y:0,z:0,yaw:0,ridden:true},dt=1/60,last=new Map();
 let suspension=0,contacts=0,maxError=0,starts=new Set();
 for(let i=0;i<320;i++){
   pos.z+=5.5*dt;pos.y=ground(pos.z);T.poseRig(rig,pos,pos.y,dt);if(i<100)continue;
   const f=rig.glb.ik.feet;if(f.every(p=>!p.stance))suspension++;
   for(const p of f){
     if(p.stance){
       const up=new THREE.Vector3(0,1,0).applyQuaternion(p.foot.getWorldQuaternion(new THREE.Quaternion()).multiply(p.restQ.clone().invert()));
       a.ok(up.dot(n)>.9999,'la suela mantiene la normal, aunque el corvejón se doble');
       a.ok(Math.abs(p.actual.y-ground(p.actual.z))<.009,'la suela no flota ni atraviesa');
       if(last.get(p)?.on)a.ok(Math.abs(p.actual.z-last.get(p).z)<.014,'apoyo estable durante el avance');
       if(last.get(p)&&!last.get(p).on)starts.add(p.index);
       maxError=Math.max(maxError,p.error);contacts++;
     }
     last.set(p,{on:p.stance,z:p.actual.z});
   }
 }
 a.ok(suspension>10);a.ok(contacts>200);a.equal(starts.size,4);a.ok(maxError<.010);
});
