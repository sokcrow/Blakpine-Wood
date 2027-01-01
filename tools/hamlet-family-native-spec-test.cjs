'use strict';
const assert=require('node:assert/strict'),crypto=require('crypto'),fs=require('fs'),L=require('../juego/mundo/fh-mundo-lugar'),F=require('../juego/mundo/fh-mundo-forma'),P=require('../juego/mundo/fh-mundo-paso'),A=require('../juego/mundo/fh-mundo-asentamiento'),Site=require('../juego/mundo/fh-mundo-sitio'),M=require('../juego/mundo/fh-astra-hamlet-family-native-spec');
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');assert.equal(blob(Buffer.from(fs.readFileSync('juego/mundo/'+M.provider,'utf8').replace(/\r\n/g,'\n'),'utf8')),M.providerBlob);
const reports=[];
for(const capacity of M.capacityVariants){
 const yaw=Math.PI/6,at=(a,b)=>F.turned(a,b,yaw),mark={kind:'camino',w:2.6,materialOnly:true,points:[at(-15,-8),at(15,-8)]},landSpec={size:64,step:1,wave:0,seed:73,marks:[mark]},raw=L.terrain(landSpec),sha=l=>crypto.createHash('sha256').update(Buffer.from(l.Y.buffer)).digest('hex'),Y=sha(raw),before=JSON.stringify(landSpec);
 assert.ok(A.validateTerrainSegment(...mark.points,raw,mark.w).ok);assert.ok(A.validateTerrainSegment(at(0,-8),at(0,-4.3),raw,1.3).ok);
 const h=M.descriptor({id:'family-native-'+capacity,origin:[0,0],yaw,y:raw.ground(0,0).y+.03,capacity}),source={land:landSpec,things:[h],people:[],spawn:at(0,-8)},native=L.place(source),house=native.houses[0],space=native.space,fy=house.y+.09,beds=h.furnish.filter(o=>o.kind==='cama'),slots=house.seats.filter(s=>s.kind==='acuesta');
 assert.equal(native.houses.length,1);assert.equal(house.floors,1);assert.equal(house.rooms.length,3);assert.equal(native.doors.length,3);assert.equal(beds.length,capacity);assert.equal(slots.length,capacity);assert.equal(new Set(slots).size,capacity);assert.ok(slots.every(s=>s.by===null&&s.house===house&&native.seats.includes(s)));
 const support=house.part.floor.find(s=>s.mat==='piedra'&&s.lo[1]<0);assert.ok(support&&support.hi[1]>0);
 const nativeFaces=new Map();for(const s of house.part.inside){const k=JSON.stringify(s.faces);if(!nativeFaces.has(k))nativeFaces.set(k,[]);nativeFaces.get(k).push(s);}
 const actualMattresses=new Set();for(const [i,b] of beds.entries()){
  const [x,z]=at(b.x,b.z),actual=L.things.cama({...b,x,z,y:fy,yaw:yaw+b.yaw}),seat=slots[i],p=at(b.x,b.z-.02);assert.ok(Math.hypot(seat.at[0]-p[0],seat.at[1]-p[1])<1e-7);assert.ok(seat.room?.endsWith(b.x<0?'dormitorio-1':'dormitorio-2'));
  assert.equal(b.w,.95);assert.equal(b.d,2.1);const mattress=actual[1],matches=nativeFaces.get(JSON.stringify(mattress.faces));assert.equal(matches?.length,1,'exact native mattress geometry');assert.ok(space.all.has(matches[0]));actualMattresses.add(matches[0]);assert.ok(Math.abs(mattress.lo[1]-fy-.32)<1e-7&&Math.abs(mattress.hi[1]-fy-.46)<1e-7,'native mattress support elevation');assert.ok(actual.some(s=>Math.abs(s.lo[1]-fy)<1e-7),'native bed touches floor');
 }
 assert.equal(actualMattresses.size,capacity);
 const [outer]=native.doors.filter(d=>!d.room),children=native.doors.find(d=>d.room?.endsWith('dormitorio-1')),parents=native.doors.find(d=>d.room?.endsWith('dormitorio-2'));
 assert.ok(outer.turn(outer.only*Math.PI/2));assert.ok(children.turn(Math.PI/2));assert.ok(parents.turn(-Math.PI/2));
 let headroom=Infinity,headSamples=0;for(const x of [0,-3.5,3])for(const u of [-.35,0,.35])for(const z of x===0?[-4.25,-4.1]:[-.08,0,.08]){const p=at(x+u,z),f=space.floorAt(...p,fy+.15),roomAbove=space.roomAbove(p[0],f.y+.03,p[1])+.03;headroom=Math.min(headroom,roomAbove);headSamples++;}assert.ok(headroom>2.05,'headroom '+headroom);
 const spawn=at(0,-8),make=()=>P.walker(space,P.traits({height:1.72}),{at:[spawn[0],native.land.ground(...spawn).y,spawn[1]]});let frames=0,rest=0,wake=0,maxStep=0;
 function go(m,points){for(const l of points){const [x,z]=at(...l);let ok=false;for(let i=0;i<1600;i++){const dx=x-m.pos[0],dz=z-m.pos[2],d=Math.hypot(dx,dz);if(d<.055){ok=true;break;}const y=m.pos[1];m.step(1/60,{x:dx/d,z:dz/d,yielding:true});frames++;maxStep=Math.max(maxStep,Math.abs(m.pos[1]-y));assert.equal(m.mode,'ground',JSON.stringify({capacity,l,pos:m.pos}));}assert.ok(ok,JSON.stringify({capacity,l,pos:m.pos}));}}
 const actors=[];for(const [i,b] of beds.entries()){const s=slots[i],door=b.x<0?-3.5:3,side=b.x+(b.x<0?.75:-.75),route=[[0,-5.5],[0,-3.5],[0,-.65],[door,-.65],[door,.65],...(b.x<0?[[side,.85]]:[[door,1.5],[side,1.5]]),[side,3.08]],m=make();go(m,route);
  const dx=s.at[0]-m.pos[0],dz=s.at[1]-m.pos[2],d=Math.hypot(dx,dz);assert.equal(m.offerAt(dx/d,dz/d).seat,s,'native bed '+capacity+':'+i);assert.ok(m.sit(s));for(let j=0;j<230;j++){m.step(1/60,{});rest++;}assert.equal(m.mode,'rest');assert.equal(s.by,m);actors.push({m,s,route});
 }
 assert.equal(new Set(slots.map(s=>s.by)).size,capacity);
 for(const a of [...actors].reverse()){a.m.rise();for(let j=0;j<240&&a.m.mode==='rest';j++){a.m.step(1/60,{});wake++;}assert.equal(a.m.mode,'ground');go(a.m,[...a.route.slice(0,-1).reverse(),[0,-8]]);}
 assert.ok(slots.every(s=>s.by===null));const bedFrames=frames,dining=house.seats.filter(s=>s.kind==='sienta');assert.equal(dining.length,capacity);const cook=make(),cookX=h.hogar.x+1.05;go(cook,[[0,-5.5],[0,-3.5],[-1.5,-2.55],[cookX,-2.50]]);assert.ok(!Site.blocked(space,...at(cookX,-2.5),.25,fy+.05,1.89));go(cook,[[-1.5,-2.55],[0,-3.5],[0,-5.5],[0,-8]]);assert.ok(maxStep<=.15+1e-7);assert.equal(sha(native.land),Y);assert.equal(JSON.stringify(landSpec),before);
 reports.push({capacity,slots:slots.length,actualMattresses:actualMattresses.size,rooms:house.rooms.length,diningSeats:dining.length,doors:native.doors.length,dimensions:[h.w,h.d],bedFrames,rest,wake,kitchenFrames:frames-bedFrames,headroom,headSamples,maxStep,sourceUnchanged:true,Y,actualPeople:0});console.log(JSON.stringify(reports.at(-1)));
}
// Recertification from exact prior provider 5dcb7840c4d2d49589d0c0bbeae042d36727a483.
// This receipt preserves the old physical results with no connected-lake mark.
const oldPhysical=[[4,4,4,3,4,3,11,8.6,4412,920,692,573],[5,5,5,3,5,3,11.8,8.6,5496,1150,865,601],[6,6,6,3,6,3,12.8,8.6,6617,1380,1038,635]];
assert.deepEqual(reports.map(r=>[r.capacity,r.slots,r.actualMattresses,r.rooms,r.diningSeats,r.doors,...r.dimensions,r.bedFrames,r.rest,r.wake,r.kitchenFrames]),oldPhysical);
assert.ok(reports.every(r=>r.Y==='c249719ac31c0da999dbf5836a62d7ac7f0615c9cb15015df632e5134299298e'&&r.headroom===2.1879999999999997&&r.headSamples===24&&r.maxStep===0.09000000000000008&&r.sourceUnchanged===true&&r.actualPeople===0));
console.log(JSON.stringify({ok:true,recipeId:M.recipeId,reports,portableSpecOnly:true,siteAuthorityRequired:true,registryAdmission:false,production:false}));