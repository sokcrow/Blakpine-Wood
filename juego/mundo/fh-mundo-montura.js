/* Eirden: caballo libre y jinete. No consume ni mueve las carretas del abasto. */
(function(root,factory){
 const api=Object.freeze(factory(typeof module==='object'&&module.exports?require('./fh-mundo-forma'):root.FHMundoForma,typeof module==='object'&&module.exports?require('./fh-mundo-sitio'):root.FHMundoSitio));
 if(typeof module==='object'&&module.exports)module.exports=api;root.FHMundoMontura=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(F,Site){
 'use strict';
 const {sin,cos,hypot,atan2,abs,PI,min,max}=Math,clamp=(v,a,b)=>min(b,max(a,v)),mix=(a,b,k)=>a+(b-a)*k,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
 const GAITS=[{id:'paso',name:'Paso',speed:1.65},{id:'trote',name:'Trote',speed:3.25},{id:'galope',name:'Galope',speed:5.5}];
 const REVERSE=1.10, SEAT={y:1.78,z:-.13},turn=(a,b)=>atan2(sin(b-a),cos(b-a));
 function offset(p,x,z){return [p.x+cos(p.yaw)*x+sin(p.yaw)*z,p.z-sin(p.yaw)*x+cos(p.yaw)*z];}
 const solid=h=>F.box(h.x,h.y+.18,h.z,1.06,1.61,2.58,h.yaw,{mat:'tabla',hidden:true});
 function bodyFree(space,who,x,y,z,r){
   return !(space.bodies?.()||[]).some(b=>b!==who&&b?.pos&&abs(b.pos[1]-y)<2.0&&hypot(b.pos[0]-x,b.pos[2]-z)<r+.29);
 }
 function create(place,saved={}){
   const space=place.space,list=place.animals||[];let ride=null;
   const own=(h,s)=>h.solids?.includes(s),want=h=>s=>!s.ghost&&!own(h,s);
   function clear(h,p,who=null,height=1.75,mounted=true,from=null){
     if(![p.x,p.y,p.z,p.yaw].every(Number.isFinite)||max(abs(p.x),abs(p.z))>place.bound-1.9)return false;
     const W=want(h),samples=[[-.69,.49],[-.05,.55],[.65,.47],[1.27,.26]];
     for(let [z,r] of samples){
       const [x,zz]=offset(p,0,z),f=space.floorAt(x,zz,p.y+.27,W);
       if(abs(f.y-p.y)>.29||f.n[1]<.80||space.water(x,zz)>f.y+.22)return false;
       const top=p.y+(z>1?2.28:1.81);
       if(Site.blocked(space,x,zz,r,p.y+.14,top,W))return false;
     }
     // Un NPC puede entrar después de montar. Permite únicamente salir de un
     // contacto ya existente, sin iniciar otro contacto ni mover al NPC.
     for(const b of space.bodies?.()||[]){
       if(b===who||!b?.pos||abs(b.pos[1]-p.y)>=2)continue;
       const depth=q=>max(0,...samples.map(([z,r])=>{const [x,zz]=offset(q,0,z);return r+.29-hypot(b.pos[0]-x,b.pos[2]-zz);}));
       const after=depth(p);
       if(after>0){
         const before=from?depth(from):0;
         // Si el intruso quedó DENTRO del volumen, apartar el centro puede
         // aumentar un círculo extremo momentáneamente: solo vale alejarnos,
         // nunca cruzar el centro del intruso ni iniciar otro contacto.
         const away=from&&hypot(b.pos[0]-p.x,b.pos[2]-p.z)>hypot(b.pos[0]-from.x,b.pos[2]-from.z)+1e-6;
         if(!before||(!away&&after>=before-1e-6))return false;
       }
     }
     if(mounted){
       const [x,z]=offset(p,0,SEAT.z),top=p.y+SEAT.y+height*.57+.13;
       if(Site.blocked(space,x,z,.48,p.y+1.45,top,W)||space.roomAbove(x,p.y+1.88,z,4)<top-p.y-1.88)return false;
     }
     return true;
   }
   function apply(h,p){space.drop(h.solids||[]);Object.assign(h,p);h.solids=[solid(h)];space.add(h.solids);}
   for(const h of list){
     const q=saved?.[h.id];
     if(q&&[q.x,q.y,q.z,q.yaw].every(Number.isFinite)&&clear(h,q,null,1.75,false))apply(h,{x:q.x,y:q.y,z:q.z,yaw:q.yaw});
     h.rideable=h.rideable!==false;h.ridden=false;
   }
   function near(me){
     if(!me||me.mode!=='ground'||me.prone>.05||me.lying||me.wet>.2||me.task||me.bench||me.work||me.cast||me.draw>.15)return null;
     let best=null,d=Infinity;
     for(const h of list)if(h.rideable&&!h.ridden&&abs(me.pos[1]-h.y)<.5){
       const dx=me.pos[0]-h.x,dz=me.pos[2]-h.z,c=cos(h.yaw),s=sin(h.yaw),u=dx*c-dz*s,v=dx*s+dz*c;
       const len=hypot(dx,dz);if(abs(u)>.56&&abs(u)<1.55&&abs(v)<1.12&&len<d){
         const ray=space.ray([me.pos[0],me.pos[1]+.9,me.pos[2]],[-dx/(len||1),0,-dz/(len||1)],len,{want:want(h)});
         if(!ray){best=h;d=len;}
       }
     }
     return best;
   }
   function landing(h,who){
     const side=ride?.side||1;
     for(const sign of [side,-side])for(const z of [SEAT.z,-.55,.4])for(const x of [.91,1.18,1.40]){
       const [xx,zz]=offset(h,x*sign,z),f=space.floorAt(xx,zz,h.y+.38,want(h));
       if(abs(f.y-h.y)>.35||f.n[1]<.75||space.water(xx,zz)>f.y+.08||max(abs(xx),abs(zz))>place.bound-.5)continue;
       const height=who.height||1.75;
       if(Site.blocked(space,xx,zz,.28,f.y+.06,f.y+height-.02)||!bodyFree(space,who,xx,f.y,zz,.28))continue;
       const [sx,sz]=offset(h,.58*sign,z),dx=xx-sx,dz=zz-sz,d=hypot(dx,dz);
       if(space.ray([sx,h.y+.85,sz],[dx/(d||1),0,dz/(d||1)],d,{want:want(h)}))continue;
       return {pos:[xx,f.y,zz],yaw:h.yaw,side:sign};
     }
     return null;
   }
   function start(me,h=near(me)){
     if(ride||!h||near(me)!==h||!clear(h,h,me,me.height,true))return false;
     const dx=me.pos[0]-h.x,dz=me.pos[2]-h.z,side=dx*cos(h.yaw)-dz*sin(h.yaw)<0?-1:1;
     me.releaseDoor?.();me.speed=0;me.vel=[0,0,0];me.drawn=false;me.draw=0;me.crouch=0;me.low=false;me.lean=0;me.mode='mounted';me.offer=null;
     h.ridden=true;ride={h,who:me,phase:'montando',t:0,side,origin:[...me.pos],yaw:me.yaw,speed:0,gear:0,blocked:false,lastSafe:[...me.pos]};
     sync(me,0);return true;
   }
   function sync(me,bob){
     const r=ride,h=r.h,p=r.phase==='montando'?smooth(r.t):r.phase==='desmontando'?1-smooth(r.t):1;
     const origin=r.phase==='desmontando'?r.end.pos:r.origin,dy=SEAT.y-(me.height||1.75)*.50;
     const [x,z]=offset(h,0,SEAT.z);
     const k=r.phase==='montando'?smooth((r.t-.15)/.85):r.phase==='desmontando'?1-smooth(r.t/.87):1;
     me.pos=[mix(origin[0],x,k),mix(origin[1],h.y+dy+bob,p),mix(origin[2],z,k)];me.yaw=r.phase==='montando'?r.yaw+turn(r.yaw,h.yaw)*p:h.yaw;
     me.speed=abs(r.speed);me.vel=[sin(h.yaw)*r.speed,0,cos(h.yaw)*r.speed];me.mode='mounted';me.floor={y:h.y,n:[0,1,0],s:null};me.lift=0;me.offer=null;
     me.mount={blend:p,seatY:h.y+SEAT.y+bob,horseY:h.y+bob,center:[h.x,h.z],yaw:h.yaw,gait:r.speed<-.03?'paso':GAITS[r.gear].id,speed:abs(r.speed),reversing:r.speed<-.03,phase:r.phase,side:r.side};
   }
   function stop(me){
     if(!ride||ride.who!==me||ride.phase!=='montado')return {ok:false,why:'Espera a terminar de montar.'};
     if(abs(ride.speed)>.28)return {ok:false,why:'Detén el caballo antes de desmontar.'};
     const q=landing(ride.h,me);if(!q)return {ok:false,why:'No hay sitio seguro a los lados para desmontar.'};
     ride.phase='desmontando';ride.end=q;ride.side=q.side;ride.t=0;ride.speed=0;return {ok:true};
   }
   function change(){if(!ride||ride.phase!=='montado')return null;ride.gear=(ride.gear+1)%GAITS.length;return GAITS[ride.gear];}
   function update(me,dt,input={}){
     if(!ride||ride.who!==me)return null;
     if(me.mode!=='mounted'){ride.h.ridden=false;delete me.mount;ride=null;return null;}
     const r=ride,h=r.h;dt=clamp(dt,0,.1);r.blocked=false;
     if(r.phase!=='montado'){
       r.t=min(1,r.t+dt/(r.phase==='montando'?.88:.72));
       if(r.phase==='desmontando'&&r.t>=1){
         const q=landing(h,me);if(!q||hypot(q.pos[0]-r.end.pos[0],q.pos[2]-r.end.pos[2])>.24){r.phase='montado';r.t=1;sync(me,0);return r;}
         h.ridden=false;delete me.mount;me.put(q.pos,q.yaw);ride=null;return null;
       }
       if(r.t>=1)r.phase='montado';sync(me,0);return r;
     }
     const x=Number(input.x)||0,z=Number(input.z)||0,l=clamp(hypot(x,z),0,1);
     const heading=l>.07?atan2(x,z):h.yaw,alignment=cos(turn(h.yaw,heading));
     const back=l>.07&&(alignment<-.63||r.speed<-.03&&alignment<-.26);
     const aim=heading+(back?PI:0),dyaw=l>.07?turn(h.yaw,aim):0;
     const rate=mix(2.7,1.2,clamp(abs(r.speed)/5.5,0,1)),yaw=h.yaw+clamp(dyaw,-dt*rate,dt*rate);
     let ask=l>.07?(back?-REVERSE:GAITS[r.gear].speed)*l*max(0,cos(turn(yaw,aim))):0;
     // Antes de invertir el sentido, frenar; la marcha atrás siempre es paso.
     if(ask*r.speed<0)ask=0;
     const delta=ask-r.speed,accel=abs(ask)>abs(r.speed)?3.4:7;
     r.speed+=clamp(delta,-dt*accel,dt*accel);
     const d=r.speed*dt,base={x:h.x,z:h.z,y:h.y,yaw:h.yaw};
     // Resolver la traslación y el giro por subpasos y probar alternativas
     // sin atravesar obstáculos. El giro puede fallar pero la retirada recta no.
     function attempt(a,dist){
       const n=max(1,Math.ceil(max(abs(dist)/.10,abs(turn(base.yaw,a))/.10)));let last=base,hit=false;
       for(let i=1;i<=n;i++){
         const k=i/n,p={x:base.x+sin(a)*dist*k,z:base.z+cos(a)*dist*k,yaw:base.yaw+turn(base.yaw,a)*k};
         p.y=space.floorAt(p.x,p.z,last.y+.27,want(h)).y;
         if(!clear(h,p,me,me.height,true,last)){hit=true;break;}
         last=p;
       }
       return {last,hit};
     }
     let {last,hit}=attempt(yaw,d);
     if(hit&&last===base&&abs(d)>1e-6){
       const straight=attempt(base.yaw,d);
       if(straight.last!==base){last=straight.last;hit=straight.hit;}
       else if(abs(turn(base.yaw,yaw))>1e-6){const spin=attempt(yaw,0);last=spin.last;hit=true;}
     }
     r.blocked=hit;if(hit)r.speed=0;
     if(hypot(last.x-h.x,last.z-h.z)>1e-6||abs(turn(h.yaw,last.yaw))>1e-6)apply(h,last);
     if(abs(r.speed)<.03)r.speed=0;r.check=(r.check||0)+dt;if(r.check>=.6){r.check=0;const q=landing(h,me);if(q)r.lastSafe=q.pos;}sync(me,0);return r;
   }
   function pose(me,bob){if(ride&&ride.who===me)sync(me,bob);}
   function save(){return Object.fromEntries(list.map(h=>[h.id,{x:+h.x.toFixed(3),y:+h.y.toFixed(3),z:+h.z.toFixed(3),yaw:+h.yaw.toFixed(4)}]));}
   function safePlayer(me){return ride?.who===me?(landing(ride.h,me)?.pos||ride.lastSafe):null;}
   return {near,start,stop,change,update,pose,save,safePlayer,get current(){return ride;},get gait(){return ride?GAITS[ride.gear]:null;}};
 }
 return {create,GAITS,REVERSE,SEAT,solid,offset};
});
