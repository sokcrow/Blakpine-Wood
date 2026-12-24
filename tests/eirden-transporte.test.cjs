'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),T=require('../juego/mundo/fh-mundo-transporte'),L=require('../juego/mundo/fh-mundo-lugar');
const world=(minute,shipments=[],stock={puerto:{raciones:0}},nextCart=null)=>({minute,shipments,stock,nextCart,nextDepartures:{puerto:nextCart}});
const trip=(from,to,road,depart,arrive,status='en_camino')=>({from,to,road,depart,arrive,status,id:road+'.1'});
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
   for(const [off,rad] of [[-1.1,1.1],[0,1.1],[1.1,.85],[2.2,.45],[3.2,.45],[4.2,.45]]){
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
