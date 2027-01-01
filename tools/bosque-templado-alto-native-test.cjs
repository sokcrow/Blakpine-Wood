'use strict';
const a=require('node:assert/strict'),crypto=require('node:crypto'),L=require('../juego/mundo/fh-mundo-lugar'),P=require('../juego/mundo/fh-mundo-paso'),S=require('../juego/mundo/fh-mundo-sitio'),M=require('../juego/mundo/fh-mundo-bosque-templado-alto');
const hash=v=>crypto.createHash('sha256').update(Buffer.from(v.buffer,v.byteOffset,v.byteLength)).digest('hex'),D=(x,z,p)=>Math.hypot(x-p[0],z-p[1]),road={points:[[0,-42],[0,42]],width:4},mark={kind:'camino',points:road.points,w:road.width,materialOnly:true},clearing={center:[21,19],radius:5},reserved={polygon:[[-30,-20],[-20,-20],[-20,-10],[-30,-10]]},landSpec={size:96,wave:.1,step:1,seed:117,marks:[mark]},land=L.terrain(landSpec),Y=hash(land.Y),T=hash(land.tone);
const old=[];for(let z=-39;z<=39;z+=8)for(let x=-39;x<=39;x+=8){if(Math.abs(x)<8||D(x,z,clearing.center)<9||x>-34&&x<-16&&z>-24&&z<-6)continue;old.push({kind:'tree',tipo:'roble',id:'fixture-oak-'+old.length,x,z,h:6.2,r:.24,seed:old.length+1});}
const context={Lugar:L,land,seed:117,biome:'bosque_templado',bounds:[-45,-45,45,45],roads:[road],clearings:[clearing],reservations:[reserved],existing:old,namespace:'synthetic-tall'},before=JSON.stringify({landSpec,old}),q=M.draft(context);
a.ok(q.ok,q.reason);a.ok(q.props.length>=8,JSON.stringify(q.diagnostics));a.deepEqual(M.draft(context),q);a.ok(M.draft({...context,seed:118}).ok);a.notDeepEqual(M.draft({...context,seed:118}).props,q.props);a.equal(M.draft({...context,biome:'desierto'}).props.length,0);a.equal(M.draft({...context,existing:[]}).props.length,0);a.equal(M.draft({...context,existing:[old[0],old[0]]}).ok,false);
a.equal(new Set(q.props.map(p=>p.id)).size,q.props.length);
const native=L.place({land:landSpec,things:[...old,...q.props],people:[],spawn:[0,-40]}),rad=q.reservations;
let minTop=Infinity,maxTop=0, trunks=0,leafGhost=0;
for(const [i,p] of q.props.entries()){
 const g=native.land.ground(p.x,p.z),r=rad[i],solids=L.things.tree({...p,ground:native.land.ground}),verts=solids.flatMap(s=>s.faces.flat()),top=Math.max(...verts.map(v=>v[1]))-g.y;
 a.equal(p.tipo,'roble');a.ok(top>=12.5&&top<20);a.ok(Math.abs(top-r.actualTopM)<1e-8);minTop=Math.min(minTop,top);maxTop=Math.max(maxTop,top);
 a.ok(old.filter(o=>D(p.x,p.z,[o.x,o.z])<16).length>=3,'broadleaf cluster');
 a.ok(Math.abs(p.x)>r.crownRadius+road.width/2+.4);a.ok(D(p.x,p.z,clearing.center)>clearing.radius+r.crownRadius+.35);
 const b=reserved.polygon,dx=Math.max(b[0][0]-p.x,0,p.x-b[1][0]),dz=Math.max(b[0][1]-p.z,0,p.z-b[2][1]);a.ok(Math.hypot(dx,dz)>r.crownRadius+.35);
 a.ok(L.certifyDryDisk({land:native.land,pools:[],x:p.x,z:p.z,r:r.physicalRadius+.35}));
 a.ok(L.certifySlopeDisk({land:native.land,x:p.x,z:p.z,r:r.physicalRadius+.35,minNormalY:Math.cos(34*Math.PI/180)}));
 const wood=solids.filter(s=>s.mat==='corteza'&&!s.ghost);a.ok(wood.some(s=>s.lo[1]<=g.y&&s.hi[1]>g.y+2));
 a.ok(S.blocked(native.space,p.x,p.z,.15,g.y+.15,g.y+1.72),'native trunk collides');trunks++;
 for(const s of solids.filter(s=>s.mat==='hoja')){a.ok(s.ghost);leafGhost++;}
 for(let j=0;j<i;j++)a.ok(D(p.x,p.z,[q.props[j].x,q.props[j].z])>=Math.max(5.4,r.crownRadius*.56+rad[j].crownRadius*.56,r.physicalRadius+rad[j].physicalRadius+.4)-1e-8);
}
const actor=P.walker(native.space,P.traits({height:1.72}),{at:[0,native.land.ground(0,-40).y,-40]});let frames=0,maxDy=0;
for(let i=0;i<3500&&actor.pos[2]<39.9;i++){const y=actor.pos[1];actor.step(1/60,{x:0,z:1,yielding:true});frames++;maxDy=Math.max(maxDy,Math.abs(actor.pos[1]-y));a.equal(actor.mode,'ground');}
a.ok(actor.pos[2]>=39.9,'native clear road');a.ok(maxDy<=.15);a.equal(hash(native.land.Y),Y);a.equal(hash(native.land.tone),T);a.equal(JSON.stringify({landSpec,old}),before);
const steepSpec={...landSpec,wave:20,marks:[]},steep=L.terrain(steepSpec),s=M.draft({...context,land:steep,roads:[]});a.ok(s.ok,s.reason);a.ok((s.diagnostics.rejections['grade-or-water']??0)>0,'native high slope/water rejection');
for(const [i,p] of s.props.entries()){const r=s.reservations[i];a.ok(L.certifyDryDisk({land:steep,pools:[],x:p.x,z:p.z,r:r.physicalRadius+.35}));a.ok(L.certifySlopeDisk({land:steep,x:p.x,z:p.z,r:r.physicalRadius+.35,minNormalY:Math.cos(34*Math.PI/180)}));}
console.log(JSON.stringify({ok:true,scope:'synthetic-native-temperate-canopy-opt-in',baseTrees:old.length,tall:q.props.length,minTop,maxTop,trunks,leafGhost,actualSolids:native.space.all.size,roadFrames:frames,maxDy,roadEnd:actor.pos,diagnostics:q.diagnostics,steepRejected:s.diagnostics.rejections['grade-or-water'],sourceTerrainUnchanged:true,defaultActivation:false}));
