'use strict';
const assert=require('node:assert/strict'),crypto=require('crypto'),L=require('../juego/mundo/fh-mundo-lugar'),F=require('../juego/mundo/fh-mundo-forma'),P=require('../juego/mundo/fh-mundo-paso'),A=require('../juego/mundo/fh-mundo-asentamiento'),Site=require('../juego/mundo/fh-mundo-sitio'),M=require('../juego/mundo/fh-mundo-villa-servicios-native');
const hash=l=>crypto.createHash('sha256').update(Buffer.from(l.Y.buffer)).digest('hex'),reports=[];
assert.deepEqual(M.roles,['granero','administrador']);assert.equal(M.dimensions('jefe').w,9.4);
for(const [index,role] of M.roles.entries()){
 const yaw=index?Math.PI/3:-Math.PI/6,at=(a,b)=>F.turned(a,b,yaw),h=M.descriptor({role,id:'service-'+role,origin:[0,0],yaw,y:.03,seed:71+index}),mark={kind:'camino',w:2.6,materialOnly:true,points:[at(-15,-8),at(15,-8)]};
 const landSpec={size:64,step:1,wave:0,seed:73,marks:[mark]},raw=L.terrain(landSpec),Y=hash(raw),before=JSON.stringify(landSpec);
 assert.ok(A.validateTerrainSegment(...mark.points,raw,mark.w).ok);assert.ok(A.validateTerrainSegment(at(0,-8),at(0,-h.d/2),raw,1.3).ok);
 const source={land:landSpec,things:[h],people:[],spawn:at(0,-8)},native=L.place(source),house=native.houses[0],space=native.space,fy=house.y+.09;
 assert.equal(native.houses.length,1);assert.equal(native.doors.length,1);assert.equal(house.floors,1);assert.equal(house.rooms.length,1);assert.equal(house.id,h.id);assert.equal(house.seats.filter(s=>s.kind==='acuesta').length,0);
 const support=house.part.floor.find(s=>s.mat==='piedra'&&s.lo[1]<0);assert.ok(support&&support.hi[1]>0);
 const faces=new Map();for(const s of house.part.inside){const k=JSON.stringify(s.faces);if(!faces.has(k))faces.set(k,[]);faces.get(k).push(s);}
 const actual=new Set();for(const f of h.furnish){const [x,z]=at(f.x,f.z),g={...f,x,z,y:fy+(f.y||0),yaw:yaw+(f.yaw||0)},parts=L.things[f.kind](g);assert.ok(parts.length>0);for(const p of parts){const m=faces.get(JSON.stringify(p.faces));assert.ok(m&&m.length===1,'exact furniture '+f.kind);assert.ok(space.all.has(m[0]));actual.add(m[0]);}}
 assert.ok(actual.size>0&&actual.size<=house.part.inside.length); // native house adds non-furniture interior trim
 if(role==='granero'){assert.equal(h.furnish.filter(f=>['crate','barrel','costal'].includes(f.kind)).length,6);assert.equal(h.furnish.filter(f=>f.kind==='estante').length,2);assert.equal(house.seats.length,0);}
 else {assert.equal(house.seats.filter(s=>s.kind==='sienta').length,12);assert.ok(h.furnish.some(f=>f.kind==='table')&&h.furnish.some(f=>f.kind==='baul'));}
 const [door]=native.doors;assert.ok(door.turn(door.only*Math.PI/2));let headroom=Infinity,clear=0;
 const end=role==='granero'?1.6:1.2,half=Math.min(.48,h.doors[0].w/2-.40);let supportSteps=0;
 // Test a body diameter of .48m across the actual door-clearance band.
 // A .09m native plinth shoulder is a physical walkable step, not an obstruction:
 // verify its identity and rise plus a second uninterrupted body-height query.
 for(let z=-h.d/2-.3;z<=end;z+=.3)for(const x of [-half,0,half]){
  const p=at(x,z),f=space.floorAt(...p,fy+.15),blocked=Site.blocked(space,...p,.24,f.y+.05,f.y+1.72);
  let walkY=f.y;
  if(blocked){assert.equal(blocked,support,'unexpected obstruction '+role+' '+x+','+z);assert.ok(blocked.hi[1]-f.y<=.15+1e-7,'plinth shoulder too high');walkY=blocked.hi[1];assert.ok(!Site.blocked(space,...p,.24,walkY+.001,walkY+1.72),'blocked above support');supportSteps++;}
  const above=space.roomAbove(p[0],walkY+.03,p[1])+.03;headroom=Math.min(headroom,above);clear++;
 }
 assert.ok(headroom>2.05,'headroom '+headroom);
 const spawn=at(0,-8),m=P.walker(space,P.traits({height:1.72}),{at:[spawn[0],native.land.ground(...spawn).y,spawn[1]]});let frames=0,maxStep=0;
 function go(points){for(const l of points){const [x,z]=at(...l);let ok=false;for(let k=0;k<1800;k++){const dx=x-m.pos[0],dz=z-m.pos[2],d=Math.hypot(dx,dz);if(d<.055){ok=true;break;}const y=m.pos[1];m.step(1/60,{x:dx/d,z:dz/d,yielding:true});frames++;maxStep=Math.max(maxStep,Math.abs(m.pos[1]-y));assert.equal(m.mode,'ground');}assert.ok(ok,JSON.stringify({role,l,pos:m.pos}));}}
 const route=[[0,-5.5],[0,-3],[0,0],[0,end],[1.8,end],[-1.8,end],[0,end],[0,0],[0,-3],[0,-5.5],[0,-8]];go(route);assert.ok(maxStep<=.15+1e-7);assert.equal(hash(native.land),Y);assert.equal(JSON.stringify(landSpec),before);assert.ok(door.turn(0));
 reports.push({role,dimensions:[h.w,h.d],physicalFurnitureParts:actual.size,doors:native.doors.length,benchSeats:house.seats.length,clearAisleSamples:clear,certifiedSupportShoulderSamples:supportSteps,headroom,groundFrames:frames,maxStep,rawYUnchanged:true});
 console.log(JSON.stringify(reports.at(-1)));
}
const templates=M.catalogue();assert.deepEqual(Object.keys(templates),M.roles);assert.notDeepEqual(templates.granero.furnish,templates.administrador.furnish);assert.notEqual(M.catalogue().granero,templates.granero);
console.log(JSON.stringify({ok:true,recipeId:M.recipeId,reports,siteAuthorityRequired:true,registryAdmission:false,physicalStockVisualOnly:true,warehouseLedger:false}));
