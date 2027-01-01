/* Opt-in native ruins. No discovery, dungeon activation, loot or campaign state. */
(function(root,factory){
 const api=factory(...(typeof module==='object'&&module.exports?[require('./fh-mundo-lugar'),require('./fh-mundo-asentamiento')]:[root.FHMundoLugar,root.FHMundoAsentamiento]));
 if(typeof module==='object'&&module.exports)module.exports=api;else root.FHMundoRuinasProceduralNative=api;
})(globalThis,function(L,A){
 'use strict';
 const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 const seg=(p,a,b)=>{const d=D(a,b),t=Math.max(0,Math.min(1,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/(d*d)));return D(p,[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);};
 const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
 const box=(p,r)=>[p[0]-r,p[1]-r,p[0]+r,p[1]+r], overlaps=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
 const bounds=q=>[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))];
 const inside=(p,poly)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
 const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);for(const v of Object.values(o))freeze(v);}return o;};
 function generate({seed,spec,terrain,owner,road,reservations,biome}={}){
  const fail=reason=>({ok:false,reason});
  try{
   if(!Number.isSafeInteger(seed)||!spec?.land||!Array.isArray(spec.things)||!terrain||typeof terrain.ground!=='function'||!owner?.id||!Array.isArray(owner.polygon)||owner.polygon.length<3||!owner.polygon.every(point)||!road?.id||!Array.isArray(road.points)||road.points.length<2||!road.points.every(point)||!road.points.slice(1).every((p,i)=>D(p,road.points[i])>0)||!Number.isFinite(road.width)||road.width<1.2||!Array.isArray(reservations)||!reservations.every(r=>typeof r.id==='string'&&Array.isArray(r.bounds)&&r.bounds.length===4&&r.bounds.every(Number.isFinite)&&r.bounds[0]<r.bounds[2]&&r.bounds[1]<r.bounds[3])||typeof biome!=='string'||!biome)return fail('invalid_inputs');
   // Existing road must be the actual declared mark; no disconnected nominal road.
   if(!(spec.land.marks||[]).some(m=>m.kind==='camino'&&m.w===road.width&&JSON.stringify(m.points)===JSON.stringify(road.points)))return fail('road_source_mismatch');
   const baseline=L.place(spec);
   if(!equal(baseline.land.Y,terrain.Y)||!equal(baseline.land.tone,terrain.tone))return fail('terrain_source_mismatch');
   const originals=[...baseline.space.all],baseBoxes=originals.map(m=>[m.lo[0],m.lo[2],m.hi[0],m.hi[2]]);
   let state=(seed>>>0)||1;const rng=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return(state>>>0)/4294967296;};
   const kind=(seed&1)?'ruined_temple':'ruined_tower',s=1+rng()*.3,ns='ruin:'+owner.id+':'+road.id+':'+seed,sideFirst=rng()<.5?-1:1;
   if(spec.things.some(x=>String(x.id).startsWith(ns+':')))return fail('duplicate_id');
   const dry=p=>{if(!inside(p,owner.polygon)||Math.abs(p[0])>=terrain.half-.8||Math.abs(p[1])>=terrain.half-.8||terrain.water(...p)!==-Infinity)return false;const g=terrain.ground(...p);return Number.isFinite(g?.y)&&g.n?.[1]>0&&Math.hypot(g.n[0],g.n[2])/g.n[1]<=.12;};
   const occupied=(p,r)=>[...reservations.map(q=>q.bounds),...baseBoxes].some(b=>overlaps(box(p,r),b));
   function corridor(a,b){if(!A.validateTerrainSegment(a,b,terrain,1.6).ok)return false;const n=Math.ceil(D(a,b)/.25);for(let i=0;i<=n;i++){const t=i/n,p=a.map((x,k)=>x+(b[k]-x)*t);for(const off of [-.8,0,.8]){const pp=[p[0]-(b[1]-a[1])/D(a,b)*off,p[1]+(b[0]-a[0])/D(a,b)*off];if(!dry(pp)||occupied(pp,.12))return false;}}return true;}
   let tries=0;
   for(let i=road.points.length-1;i>=1;i--){const a=road.points[i-1],b=road.points[i],d=D(a,b),f=b.map((x,k)=>(x-a[k])/d);
    for(const frac of [.85,.60,.35])for(const side of [sideFirst,-sideFirst])for(const offset of [9,12,15]){
     if(++tries>96)return fail('search_limit');
     const anchor=a.map((x,k)=>x+f[k]*d*frac),v=[-f[1]*side,f[0]*side],u=[v[1],-v[0]],center=anchor.map((x,k)=>x+v[k]*offset);
     const pt=(x,z)=>center.map((c,k)=>c+s*(u[k]*x+v[k]*z)),foot=[];
     for(let x=-3.65;x<=3.66;x+=.25)for(let z=-3.85;z<=3.86;z+=.25)foot.push(pt(x,z));
     const far=bounds([pt(-3.7,-3.9),pt(-3.7,3.9),pt(3.7,-3.9),pt(3.7,3.9)]);
     if(foot.some(p=>!dry(p)||occupied(p,.28)||road.points.slice(1).some((q,j)=>seg(p,road.points[j],q)<road.width/2+.48))||[...reservations.map(q=>q.bounds),...baseBoxes].some(q=>overlaps(far,q)))continue;
     const entry=pt(0,-3.75),interior=pt(0,.7),marker=pt(0,2.1);
     if(!corridor(anchor,entry)||!corridor(entry,interior))continue;
     const things=[],wall=(x,y,h,t=.45)=>{const a=pt(...x),b=pt(...y),p=a.map((v,k)=>(v+b[k])/2);things.push({id:ns+':wall:'+things.length,kind:'muralla',a,b,x:p[0],z:p[1],y:terrain.ground(...p).y,h:h*(.9+.2*rng()),t,plain:true,crown:0});};
     if(kind==='ruined_temple'){
      wall([-2.9,-3.2],[-2.9,-.5],2.6);wall([-2.9,-.5],[-2.9,1.35],.85);wall([-2.9,1.35],[-2,2.9],1.25);wall([-2,2.9],[0,3.3],1.7);wall([0,3.3],[2.1,2.9],.7);wall([2.9,-3.2],[2.9,-.65],2.15);wall([-2.9,-3.2],[-1.1,-3.2],1.5);wall([1.1,-3.2],[2.9,-3.2],.95);
     }else{
      const r=3.2,arc=j=>[r*Math.sin(j*Math.PI/6),-r*Math.cos(j*Math.PI/6)];
      for(let j=1;j<=10;j++)if(j!==4&&j!==8)wall(arc(j),arc(j+1),j%3===0?.65:2.5-(j%4)*.25);
     }
     things.push({id:ns+':sealed',kind:'altar',x:marker[0],z:marker[1],y:terrain.ground(...marker).y,yaw:Math.atan2(-u[1],u[0])});
     // Interrupted marks are visual evidence of a worn route; actual dry path remains connected.
     const along=t=>anchor.map((x,k)=>x+(entry[k]-x)*t),marks=[{kind:'camino',materialOnly:true,w:1.6,points:[anchor,along(.43)]},{kind:'camino',materialOnly:true,w:1.3,points:[along(.60),entry]}];
     const candidate={...spec,land:{...spec.land,marks:[...(spec.land.marks||[]),...marks]},things:[...spec.things,...things]},native=L.place(candidate);
     if(!equal(native.land.Y,terrain.Y))return fail('material_path_height_changed');
     const added=[...native.space.all].filter(m=>!m.ghost);
     // Actual generated mesh AABBs are compared through group tail, never guessed from prop type.
     const groups=native.groups.slice(baseline.groups.length),meshes=groups.flatMap(g=>g.list);
     if(groups.length!==things.length||!meshes.length||meshes.some(m=>originals.some(o=>m.lo.every((v,k)=>v<o.hi[k]&&m.hi[k]>o.lo[k]))))continue;
     if(meshes.some(m=>!inside([m.lo[0],m.lo[2]],owner.polygon)||!inside([m.hi[0],m.hi[2]],owner.polygon)))continue;
     const reserve=[{id:ns,bounds:far},{id:ns+':trail',bounds:bounds([anchor,entry].flatMap(p=>[[p[0]-.8,p[1]-.8],[p[0]+.8,p[1]+.8]]))}];
     return freeze({ok:true,id:ns,kind,biome,ownerId:owner.id,roadId:road.id,things,marks,reservations:reserve,entry,trail:[anchor,entry,interior],dungeonEntrance:{id:ns+':sealed',at:marker,configured:false,sealed:true},proof:{attempts:tries,groups:groups.length,solids:meshes.length,nativeCollisionChecked:true,terrainYUnchanged:true,actualDungeon:false}});
    }
   }
   return fail('no_safe_ruin_site');
  }catch(e){return fail('native_ruin:'+String(e.message));}
 }
 return Object.freeze({generate});
});
