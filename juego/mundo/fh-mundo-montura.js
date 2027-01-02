/* Eirden: caballo libre y jinete. No consume ni mueve las carretas del abasto. */
(function(root,factory){
 const api=Object.freeze(factory(typeof module==='object'&&module.exports?require('./fh-mundo-forma'):root.FHMundoForma,typeof module==='object'&&module.exports?require('./fh-mundo-sitio'):root.FHMundoSitio,typeof module==='object'&&module.exports?require('./fh-mundo-transporte'):root.FHMundoTransporte));
 if(typeof module==='object'&&module.exports)module.exports=api;root.FHMundoMontura=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(F,Site,Trans){
 'use strict';
 const {sin,cos,hypot,atan2,abs,PI,min,max}=Math,clamp=(v,a,b)=>min(b,max(a,v)),mix=(a,b,k)=>a+(b-a)*k,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
 const GAITS=[{id:'paso',name:'Paso',speed:1.65},{id:'trote',name:'Trote',speed:3.25},{id:'galope',name:'Galope',speed:5.5}];
 const SCALE=Trans.HORSE_RIG_SCALE,SAMPLES=[[-.69,.44],[-.05,.47],[.65,.40],[1.12,.26]], REVERSE=1.10, SEAT={y:1.78*SCALE,z:-.13*SCALE},turn=(a,b)=>atan2(sin(b-a),cos(b-a));
 function offset(p,x,z){return [p.x+cos(p.yaw)*x+sin(p.yaw)*z,p.z-sin(p.yaw)*x+cos(p.yaw)*z];}
 const solid=h=>F.box(h.x,h.y+.14,h.z,.88,1.41,2.38,h.yaw,{mat:'tabla',hidden:true});
 function bodyFree(space,who,x,y,z,r){
   return !(space.bodies?.()||[]).some(b=>b!==who&&b?.pos&&abs(b.pos[1]-y)<2.0&&hypot(b.pos[0]-x,b.pos[2]-z)<r+.29);
 }
 function create(place,saved={},options={}){
   const profile=options?.metricProfile,speeds=profile==='draft'?[1.016,2.032,4.064]:profile==='riding'?[1.524,3.048,6.096]:null;
   const gaits=speeds?GAITS.map((g,i)=>({...g,speed:speeds[i]})):GAITS;
   const space=place.space,list=place.animals||[],homes=new Map(list.map(h=>[h.id,{x:h.x,y:h.y,z:h.z,yaw:h.yaw}]));let ride=null;
   const own=(h,s)=>h.solids?.includes(s),want=h=>s=>!s.ghost&&!own(h,s);
   function clear(h,p,who=null,height=1.75,mounted=true,from=null,ignore=null,margin=0){
     if(![p.x,p.y,p.z,p.yaw].every(Number.isFinite)||max(abs(p.x),abs(p.z))>place.bound-1.9)return false;
     const W=s=>want(h)(s)&&!ignore?.has(s),samples=SAMPLES;
     for(let [z,r] of samples){
       const [x,zz]=offset(p,0,z),f=space.floorAt(x,zz,p.y+.27,W);
       if(abs(f.y-p.y)>.29||f.n[1]<.80||space.water(x,zz)>f.y+.22)return false;
       const top=p.y+(z>1?2.06:1.56);
       if(Site.blocked(space,x,zz,r+margin,p.y+.14,top,W))return false;
     }
     // Un NPC puede entrar después de montar. Permite únicamente salir de un
     // contacto ya existente, sin iniciar otro contacto ni mover al NPC.
     for(const b of space.bodies?.()||[]){
       if(b===who||!b?.pos||abs(b.pos[1]-p.y)>=2)continue;
       const depth=q=>max(0,...samples.map(([z,r])=>{const [x,zz]=offset(q,0,z);return r+.29+margin-hypot(b.pos[0]-x,b.pos[2]-zz);}));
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
       if(Site.blocked(space,x,z,.45,p.y+SEAT.y-.24,top,W)||space.roomAbove(x,p.y+SEAT.y+.14,z,4)<top-p.y-SEAT.y-.14)return false;
     }
     return true;
   }
   function apply(h,p){space.drop(h.solids||[]);Object.assign(h,p);h.solids=[solid(h)];space.add(h.solids);}
   for(const h of list){
     apply(h,{x:h.x,y:h.y,z:h.z,yaw:h.yaw});
     const q=saved?.[h.id];
     if(q&&[q.x,q.y,q.z,q.yaw].every(Number.isFinite)){
       if(clear(h,q,null,1.75,false))apply(h,{x:q.x,y:q.y,z:q.z,yaw:q.yaw});
       else {const safe=findSafe(h,q,null,1.75);if(safe)apply(h,safe);}
     }
     h.rideable=h.rideable!==false;h.ridden=false;
   }
   function near(me){
     if(!me||me.mode!=='ground'||me.prone>.05||me.lying||me.wet>.2||me.task||me.bench||me.work||me.cast||me.draw>.15)return null;
     let best=null,d=Infinity;
     for(const h of list)if(h.rideable&&!h.ridden&&abs(me.pos[1]-h.y)<.5&&!(h.jineteMax&&(me.height||1.75)>h.jineteMax)){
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
       if(Site.blocked(space,xx,zz,.28,f.y+.06,f.y+height-.02,want(h))||!bodyFree(space,who,xx,f.y,zz,.28))continue;
       const [sx,sz]=offset(h,.58*sign,z),dx=xx-sx,dz=zz-sz,d=hypot(dx,dz);
       if(space.ray([sx,h.y+.85,sz],[dx/(d||1),0,dz/(d||1)],d,{want:want(h)}))continue;
       return {pos:[xx,f.y,zz],yaw:h.yaw,side:sign};
     }
     return null;
   }
   // La carreta y el caballo tienen volúmenes completos, incluso sin jinete.
   function cartBodies(){return list.flatMap(h=>[-1.05,-.55,0,.55,1.05,1.40].map(z=>{const q=offset(h,0,z);return [q[0],h.y,q[1]];}));}
   function contactInitial(h,p){
     const nearby=[];space.near(p.x,p.z,2.3,s=>{if(want(h)(s))nearby.push(s);});
     return new Set(nearby.filter(s=>SAMPLES.some(([z,r])=>{
       const [x,zz]=offset(p,0,z);return Site.blocked(space,x,zz,r,p.y+.14,p.y+(z>1?2.06:1.56),x=>x===s);
     })));
   }
   function atGround(h,base,x,z,yaw=base.yaw){
     const f=space.floorAt(x,z,base.y+.27,s=>want(h)(s)&&!s.rideTraffic);return {x,y:f.y,z,yaw};
   }
   function canShift(h,who){
     for(const d of [-.32,.32]){
       const q=offset(h,0,d),p=atGround(h,h,q[0],q[1]);
       if(clear(h,p,who,who?.height||1.75,true))return true;
     }
     for(const a of [-.22,.22])if(clear(h,{x:h.x,y:h.y,z:h.z,yaw:h.yaw+a},who,who?.height||1.75,true))return true;
     return false;
   }
   const needsRecovery=(h,who)=>!clear(h,h,who,who?.height||1.75,true)||!canShift(h,who);
   function recoveryNear(me){
     if(!me||me.mode!=='ground'||me.prone>.05||me.lying||me.wet>.2||me.task||me.bench||me.work||me.cast||me.draw>.15)return null;
     let best=null,d=Infinity;
     for(const h of list)if(h.rideable&&!h.ridden&&abs(me.pos[1]-h.y)<.65){
       const dx=h.x-me.pos[0],dz=h.z-me.pos[2],len=hypot(dx,dz);
       if(len>3.1||len>=d||!needsRecovery(h,me))continue;
       const contact=contactInitial(h,h);
       // Se puede alcanzar la montura por cabeza, flanco o grupa, aun si la
       // propia carreta que la aprisiona tapa el centro.
       const visible=[0,-1,1.1].some(z=>{
         const [x,zz]=offset(h,0,z),a=x-me.pos[0],b=zz-me.pos[2],l=hypot(a,b);
         return l<3.35&&!space.ray([me.pos[0],me.pos[1]+.95,me.pos[2]],[a/(l||1),0,b/(l||1)],l,{want:s=>want(h)(s)&&!contact.has(s)});
       });
       if(visible){best=h;d=len;}
     }
     return best;
   }
   function findSafe(h,base,who,height,landingWho=who){
     const contact=contactInitial(h,base);
     for(let radius=.45;radius<=5.05;radius+=.45){
       for(let i=0;i<16;i++){
         const preferred=landingWho&&landingWho.mode!=='mounted'?atan2(landingWho.pos[0]-base.x,landingWho.pos[2]-base.z):base.yaw;
         const a=(i%2?1:-1)*Math.ceil(i/2)*PI/8+preferred;
         for(const turnBy of [0,PI/4,-PI/4,PI/2,-PI/2]){
           const q=atGround(h,base,base.x+sin(a)*radius,base.z+cos(a)*radius,base.yaw+turnBy);
           if(abs(q.y-base.y)>.35||!clear(h,q,who,height,true,null,null,.14))continue;
           // Guiar el caballo fuera de SU contacto inicial, sin pasar por
           // ninguna otra pared, carro, agua o cuerpo. El destino es estricto.
           const n=Math.ceil(radius/.25);let ok=true,prev=base;
           for(let j=1;j<n;j++){
             const k=j/n,p=atGround(h,base,base.x+(q.x-base.x)*k,base.z+(q.z-base.z)*k,base.yaw+turn(base.yaw,q.yaw)*k);
             if(abs(p.y-prev.y)>.29||!clear(h,p,who,height,false,prev,contact)){ok=false;break;}
             prev=p;
           }
           if(ok&&(!landingWho||landing({...h,...q},landingWho)))return q;
         }
       }
     }
     return null;
   }
   function mountedRecovery(me){
     return !!(ride&&ride.who===me&&ride.phase==='montado'&&abs(ride.speed)<=.28&&(!clear(ride.h,ride.h,me,me.height,true)||ride.stalled&&!canShift(ride.h,me)));
   }
   function action(me){
     if(ride)return mountedRecovery(me)?'Liberar caballo':'Desmontar';
     const trapped=recoveryNear(me);return trapped?'Liberar caballo':near(me)?'Montar':null;
   }
   function recover(me,h=ride?.h||recoveryNear(me)){
     const mounted=ride?.who===me;
     if(mounted&&(ride.phase!=='montado'||abs(ride.speed)>.28))return {ok:false,why:'Detén el caballo antes de liberarlo.'};
     if(!h||(!mounted&&recoveryNear(me)!==h)||mounted&&!mountedRecovery(me)&&landing(h,me))return {ok:false,why:'El caballo aún se puede mover normalmente.'};
     const height=me.height||1.75,base={x:h.x,y:h.y,z:h.z,yaw:h.yaw};
     // A pie no ocupar el cuerpo del PJ; montado la recuperación termina
     // desmontando en un lado comprobado. No modifica carga ni otro caballo.
     const who=mounted?me:null;let q=findSafe(h,base,who,height,me),returned=false;
     // Último recurso explícito: mismo caballo al punto de monturas de origen.
     // No se permite para una montura sana ni como medio de viajar.
     if(!q){
       const home=homes.get(h.id);
       if(home){q=clear(h,home,who,height,true,null,null,.14)&&landing({...h,...home},me)?home:findSafe(h,home,who,height,me);returned=!!q;}
     }
     if(!q)return {ok:false,why:'Sigue bloqueado: espera a que se aparte la carreta o los vecinos.'};
     const end=mounted?landing({...h,...q},me):null;
     if(mounted&&!end)return {ok:false,why:'No hay sitio seguro para bajar aquí.'};
     apply(h,q);
     if(mounted){h.ridden=false;delete me.mount;me.put(end.pos,end.yaw);ride=null;}
     return {ok:true,returned};
   }
   function start(me,h=near(me)){
     if(ride||!h||near(me)!==h||!clear(h,h,me,me.height,true))return false;
     const dx=me.pos[0]-h.x,dz=me.pos[2]-h.z,side=dx*cos(h.yaw)-dz*sin(h.yaw)<0?-1:1;
     me.releaseDoor?.();me.speed=0;me.vel=[0,0,0];me.drawn=false;me.draw=0;me.crouch=0;me.low=false;me.lean=0;me.mode='mounted';me.offer=null;
     h.ridden=true;ride={h,who:me,phase:'montando',t:0,side,origin:[...me.pos],yaw:me.yaw,speed:0,gear:0,blocked:false,lastSafe:[...me.pos]};
     sync(me,0);return true;
   }
   function sync(me,bob,saddle=null){
     const r=ride,h=r.h,talla=h.talla||1,even=t=>t*.6+smooth(t)*.4,p=r.phase==='montando'?even(r.t):r.phase==='desmontando'?1-even(r.t):1;
     const origin=r.phase==='desmontando'?r.end.pos:r.origin,dy=SEAT.y*talla-(me.height||1.75)*.50;
     const [x,z]=offset(h,0,SEAT.z*talla);
     const k=r.phase==='montando'?smooth((r.t-.15)/.85):r.phase==='desmontando'?1-smooth(r.t/.87):1;
     me.pos=[mix(origin[0],x,k),mix(origin[1],h.y+dy+bob,p),mix(origin[2],z,k)];me.yaw=r.phase==='montando'?r.yaw+turn(r.yaw,h.yaw)*smooth(r.t/.6):h.yaw;
     me.speed=abs(r.speed);me.vel=[sin(h.yaw)*r.speed,0,cos(h.yaw)*r.speed];me.mode='mounted';me.floor={y:h.y,n:[0,1,0],s:null};me.lift=0;me.offer=null;
     me.mount={blend:p,seatY:h.y+SEAT.y*talla+bob,seatZ:SEAT.z*talla,horseScale:SCALE*talla,horseY:h.y+bob,center:[h.x,h.z],yaw:h.yaw,gait:r.speed<-.03?'paso':GAITS[r.gear].id,speed:abs(r.speed),reversing:r.speed<-.03,phase:r.phase,side:r.side,...saddle,from:r.phase==='montando'?{pos:r.origin,yaw:r.yaw}:r.phase==='desmontando'?r.end:null};
   }
   function stop(me){
     if(!ride||ride.who!==me||ride.phase!=='montado')return {ok:false,why:'Espera a terminar de montar.'};
     if(abs(ride.speed)>.28)return {ok:false,why:'Detén el caballo antes de desmontar.'};
     const q=landing(ride.h,me);if(!q)return {ok:false,why:'No hay sitio seguro a los lados para desmontar.'};
     ride.phase='desmontando';ride.end=q;ride.side=q.side;ride.t=0;ride.speed=0;return {ok:true};
   }
   function change(){if(!ride||ride.phase!=='montado')return null;ride.gear=(ride.gear+1)%gaits.length;return gaits[ride.gear];}
   function update(me,dt,input={}){
     if(!ride||ride.who!==me)return null;
     if(me.mode!=='mounted'){ride.h.ridden=false;delete me.mount;ride=null;return null;}
     const r=ride,h=r.h;dt=clamp(dt,0,.1);r.blocked=false;
     if(r.phase!=='montado'){
       r.t=min(1,r.t+dt/(options.quick?.()?.475:.95));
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
     let ask=l>.07?(back?-REVERSE:gaits[r.gear].speed*(h.paso||1))*l*max(0,cos(turn(yaw,aim))):0;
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
     r.blocked=hit;if(hit){r.speed=0;r.stalled=true;}else if(hypot(last.x-h.x,last.z-h.z)>.005||abs(turn(h.yaw,last.yaw))>.005)r.stalled=false;
     if(hypot(last.x-h.x,last.z-h.z)>1e-6||abs(turn(h.yaw,last.yaw))>1e-6)apply(h,last);
     if(abs(r.speed)<.03)r.speed=0;r.check=(r.check||0)+dt;if(r.check>=.6){r.check=0;const q=landing(h,me);if(q)r.lastSafe=q.pos;}sync(me,0);return r;
   }
   function pose(me,bob,saddle){if(ride&&ride.who===me)sync(me,bob,saddle);}
   function save(){return Object.fromEntries(list.map(h=>[h.id,{x:+h.x.toFixed(3),y:+h.y.toFixed(3),z:+h.z.toFixed(3),yaw:+h.yaw.toFixed(4)}]));}
   function safePlayer(me){return ride?.who===me?(landing(ride.h,me)?.pos||ride.lastSafe):null;}
   // Un caballo que llega después de armado el lugar (recién comprado, o tuyo de otra parte).
   function adopta(h){h.solids=[];list.push(h);apply(h,{x:h.x,y:h.y,z:h.z,yaw:h.yaw});h.rideable=true;h.ridden=false;homes.set(h.id,{x:h.x,y:h.y,z:h.z,yaw:h.yaw});return h;}
   return {adopta,near,recoveryNear,mountedRecovery,action,recover,cartBodies,start,stop,change,update,pose,save,safePlayer,get current(){return ride;},get gait(){return ride?gaits[ride.gear]:null;}};
 }
 return {create,GAITS,REVERSE,SEAT,solid,offset};
});
