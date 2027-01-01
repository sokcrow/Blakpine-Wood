'use strict';
const assert=require('node:assert/strict'),L=require('../juego/mundo/fh-mundo-lugar'),P=require('../juego/mundo/fh-mundo-paso'),R=require('../juego/mundo/fh-mundo-ruinas-procedural-native');
const rows=[];
for(const seed of [137,204]){
 const road={id:'regional:'+seed,points:[[-27,-13],[-10,-8],[16,-3]],width:3},owner={id:'fixture:'+seed,polygon:[[-40,-40],[40,-40],[40,40],[-40,40]]},spec={id:'ruin-fixture:'+seed,land:{size:96,seed,wave:.035,step:.5,marks:[{kind:'camino',materialOnly:true,w:road.width,points:road.points}]},things:[{id:'old:rock',kind:'muralla',a:[-28,20],b:[-25,20],x:-26.5,z:20,y:0,h:1,t:.4,crown:0,plain:true}],people:[]},terrain=L.terrain(spec.land),before=JSON.stringify(spec),reservations=[{id:'existing-plot',bounds:[-35,-35,-18,-20]}],cfg={seed,spec,terrain,owner,road,reservations,biome:seed%2?'bosque_templado':'pradera'};
 const r=R.generate(cfg);assert.ok(r.ok,r.reason);assert.deepEqual(r,R.generate(cfg));assert.equal(JSON.stringify(spec),before);assert.equal(r.dungeonEntrance.configured,false);
 const p=L.place({...spec,land:{...spec.land,marks:[...spec.land.marks,...r.marks]},things:[...spec.things,...r.things]});
 assert.deepEqual(p.land.Y,terrain.Y);assert.ok(p.land.tone.some((v,i)=>v!==terrain.tone[i]));assert.equal(p.groups.length,r.things.length+1);
 const [start,entry,interior]=r.trail,at=[start[0],p.land.ground(...start).y,start[1]],body=P.walker(p.space,P.traits(),{at,yaw:0});let frames=0,maxDy=0,distance=0;
 for(const q of [entry,interior,entry,start]){
  let reached=false;for(let i=0;i<1800;i++){const dx=q[0]-body.pos[0],dz=q[1]-body.pos[2],d=Math.hypot(dx,dz);if(d<.075){reached=true;break;}const old=body.pos.slice();body.step(1/60,{x:dx/d,z:dz/d});assert.equal(body.mode,'ground');maxDy=Math.max(maxDy,Math.abs(body.pos[1]-old[1]));distance+=Math.hypot(body.pos[0]-old[0],body.pos[2]-old[2]);frames++;}
  assert.ok(reached,'native route blocked '+JSON.stringify({kind:r.kind,target:q,pos:body.pos}));
 }
 const marker=r.dungeonEntrance.at,d=[marker[0]-interior[0],marker[1]-interior[1]],len=Math.hypot(...d),hit=p.space.ray([interior[0],p.land.ground(...interior).y+.5,interior[1]],[d[0]/len,0,d[1]/len],len+.2,{want:s=>!s.ghost});assert.ok(hit,'sealed entrance marker missing');
 assert.equal(R.generate({...cfg,road:{...road,width:4}}).ok,false);assert.equal(R.generate({...cfg,reservations:[{id:'all',bounds:[-50,-50,50,50]}]}).ok,false);
 assert.ok(maxDy<.15);
 rows.push({seed,kind:r.kind,props:r.things.length,solids:r.proof.solids,frames,distance,maxDy,terrainYUnchanged:true,actualDungeon:false});
}
assert.notEqual(rows[0].kind,rows[1].kind);console.log(JSON.stringify({ok:true,rows,production:false}));
