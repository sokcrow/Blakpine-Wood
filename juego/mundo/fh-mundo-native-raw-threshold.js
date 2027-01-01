/* Opt-in native raw-land threshold: exact clipped triangle support, complete convex occupied-volume SAT, no private data or default activation. */
(function(root,factory){'use strict';const common=typeof module==='object'&&module.exports;const api=Object.freeze(factory(common?require('./fh-mundo-forma'):root.FHMundoForma,common?()=>require('./fh-mundo-asentamiento'):()=>root.FHMundoAsentamiento));if(common)module.exports=api;else root.FHMundoNativeRawThreshold=api;})(globalThis,function(F,getAsentamiento){'use strict';
const validHeightPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),RANGE_EPS=1e-8,area=p=>p.reduce((n,v,i)=>n+v[0]*p[(i+1)%p.length][1]-v[1]*p[(i+1)%p.length][0],0)/2;
const rangeCross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),bounds=p=>[Math.min(...p.map(v=>v[0])),Math.max(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[1]))];
const clip=(subject,a,b)=>{const r=[];for(let i=0;i<subject.length;i++){const p=subject[i],q=subject[(i+1)%subject.length],u=rangeCross(a,b,p),v=rangeCross(a,b,q),inside=u>=-RANGE_EPS,next=v>=-RANGE_EPS;if(inside)r.push(p);if(inside!==next){const t=u/(u-v);r.push(p.map((n,j)=>n+(q[j]-n)*t));}}return r;};
function triangleRange(land,poly){
 if(!Array.isArray(poly)||poly.length!==4||!poly.every(validHeightPoint)||area(poly)<=0)throw Error('oriented polygon');
 const {half,step,n,Y}=land,b=bounds(poly);if(b[0]<-half||b[1]>half||b[2]<-half||b[3]>half||!(Y instanceof Float32Array))throw Error('native extent');
 let min=Infinity,max=-Infinity,covered=0,triangles=0,vertices=0;
 for(let j=Math.max(0,Math.floor((b[2]+half)/step));j<Math.min(n-1,Math.ceil((b[3]+half)/step));j++)for(let i=Math.max(0,Math.floor((b[0]+half)/step));i<Math.min(n-1,Math.ceil((b[1]+half)/step));i++){
  const x=i*step-half,z=j*step-half,a=[x,z],b1=[x+step,z],c=[x,z+step],d=[x+step,z+step];
  for(const tri of [[a,b1,c],[b1,d,c]]){let p=tri;for(let k=0;k<poly.length&&p.length;k++)p=clip(p,poly[k],poly[(k+1)%poly.length]);if(p.length<3||Math.abs(area(p))<RANGE_EPS)continue;covered+=Math.abs(area(p));triangles++;vertices+=p.length;for(const v of p){const y=land.ground(...v).y;if(!Number.isFinite(y))throw Error('native height');min=Math.min(min,y);max=Math.max(max,y);}}
 }
 if(Math.abs(covered-area(poly))>1e-5||!Number.isFinite(min)||!triangles)throw Error('triangle coverage');
 return {lo:min,hi:max,covered,triangles,vertices};
}

const {hypot,max,min,abs}=Math,p3=p=>Array.isArray(p)&&p.length===3&&p.every(v=>Number.isFinite(v)&&abs(v)<=1e6);
const verts=s=>s.faces.flat(),edges=s=>s.faces.flatMap(f=>f.map((p,i)=>F.sub(f[(i+1)%f.length],p)));
const roundTol=(...v)=>64*Number.EPSILON*max(1,...v.map(abs));
function shape(s){
 if(!s||!p3(s.lo)||!p3(s.hi)||!Array.isArray(s.faces)||s.faces.length<4||s.faces.length>512||!Array.isArray(s.planes)||s.planes.length!==s.faces.length||s.faces.some(f=>!Array.isArray(f)||f.length<3||f.length>128||!f.every(p3)))return null;
 const V=verts(s),bounds=[0,1,2].map(i=>[min(...V.map(p=>p[i])),max(...V.map(p=>p[i]))]),tol=roundTol(...s.lo,...s.hi);
 if(bounds.some(([a,b],i)=>b-a<=tol||abs(a-s.lo[i])>tol||abs(b-s.hi[i])>tol))return null;
 // Require closed face boundaries; each undirected edge belongs to exactly two faces.
 const count=new Map(),key=p=>p.map(v=>Object.is(v,-0)?'0':String(v)).join(',');
 for(const f of s.faces)for(let i=0;i<f.length;i++){const a=key(f[i]),b=key(f[(i+1)%f.length]);if(a===b)return null;const k=a<b?a+'|'+b:b+'|'+a;count.set(k,(count.get(k)??0)+1);}
 if([...count.values()].some(n=>n!==2))return null;
 const E=edges(s),normals=[];for(let i=0;i<s.planes.length;i++){const p=s.planes[i];if(!Array.isArray(p)||p.length!==4||!p.every(Number.isFinite))return null;const n=p.slice(0,3),l=hypot(...n);if(l<1e-10)return null;const N=n.map(x=>x/l),plane=p[3]/l;
  const face=s.faces[i],q=face.map(v=>F.dot(v,N)-plane);if(q.some(v=>abs(v)>tol*8)||V.some(v=>F.dot(v,N)-plane>tol*8))return null;
  if(!face.slice(1,-1).some((v,j)=>hypot(...F.cross(F.sub(v,face[0]),F.sub(face[j+2],face[0])))>tol))return null;
  normals.push(N);
 }
 // Ensure at least one genuine 3D tetrahedron (not just coplanar faces).
 const origin=V[0],dv=V.slice(1).map(p=>F.sub(p,origin));let a=dv.find(v=>hypot(...v)>tol);if(!a)return null;let b=dv.find(v=>hypot(...F.cross(a,v))>tol);if(!b)return null;const n=F.cross(a,b);if(!dv.some(v=>abs(F.dot(n,v))>tol))return null;
 return {V,E,normals,bounds,tol};
}
function satPair(a,b){
 const A=shape(a),B=shape(b);if(!A||!B)return {ok:false,kind:'invalid_or_nonconvex_geometry'};
 const tol=max(A.tol,B.tol);
 for(let i=0;i<3;i++){const gap=max(B.bounds[i][0]-A.bounds[i][1],A.bounds[i][0]-B.bounds[i][1]);if(gap>tol)return {ok:true,kind:'disjoint_aabb',gap};}
 // Same complete SAT basis as native private overlap helpers.
 const axes=[...A.normals,...B.normals];for(const x of A.E)for(const y of B.E)axes.push(F.cross(x,y));
 let best=-Infinity,axis=null;for(const n of axes){const l=hypot(...n);if(l<1e-10)continue;const N=n.map(x=>x/l),p=A.V.map(v=>F.dot(v,N)),q=B.V.map(v=>F.dot(v,N)),gap=max(min(...q)-max(...p),min(...p)-max(...q));if(gap>best){best=gap;axis=N;}if(gap>tol)return {ok:true,kind:'disjoint_sat',gap};}
 if(axis===null)return {ok:false,kind:'invalid_axes'};
 // Only machine roundoff of coincident supporting planes counts as touching.
 // A positive-volume penetration, even smaller than the legacy 1e-7 epsilon,
 // is rejected once it exceeds the coordinate-scale floating-point bound.
 if(abs(best)<=tol)return {ok:true,kind:'support_plane_contact',gap:best,roundoffTolerance:tol,axis};
 return {ok:false,kind:'volumetric_overlap',penetration:-best,axis};
}

function collectNativeSolids(native){
 if(!(native?.space?.all instanceof Set)||!Array.isArray(native.groups)||native.groups.some(g=>!Array.isArray(g?.list))||!Array.isArray(native.doors))return null;
 const solids=new Set([...native.space.all,...native.groups.flatMap(g=>g.list)]);for(const d of native.doors)if(d?.piece)solids.add(d.piece);
 return {complete:true,includesHidden:true,solids};
}

const point=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
function conservativeBounds(s){
 if(!s||!point(s.lo)||!point(s.hi)||!Array.isArray(s.faces)||!s.faces.length||s.faces.length>512||s.faces.some(f=>!Array.isArray(f)||f.length<3||f.length>128||!f.every(point)))return null;
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let count=0;
 for(const f of s.faces)for(const p of f){count++;for(let i=0;i<3;i++){lo[i]=min(lo[i],p[i]);hi[i]=max(hi[i],p[i]);}}
 const tol=roundTol(...lo,...hi,...s.lo,...s.hi);
 for(let i=0;i<3;i++)if(s.lo[i]>s.hi[i]||s.lo[i]>lo[i]+tol||s.hi[i]<hi[i]-tol)return null;
 // Never use a too-tight claim even within roundoff; widen to union of claims and computed extrema.
 return {lo:lo.map((v,i)=>min(v,s.lo[i])-tol),hi:hi.map((v,i)=>max(v,s.hi[i])+tol),tol,verticesChecked:count};
}
function pairAuthorized(a,b,A,B){
 const tol=max(A.tol,B.tol);
 for(let axis=0;axis<3;axis++){const gap=max(B.lo[axis]-A.hi[axis],A.lo[axis]-B.hi[axis]);if(gap>tol)return {ok:true,kind:'disjoint_authoritative_bounds',axis,gap,verticesChecked:B.verticesChecked};}
 // No special treatment of material, group, ID, hidden, ghost, or previously-known geometry.
 return satPair(a,b);
}
function checkPlacement({candidate,obstacles}={},hostAuthorize){
 if(typeof hostAuthorize!=='function'||!candidate||!Array.isArray(obstacles)||obstacles.includes(candidate))return {ok:false,reason:'missing_authoritative_snapshot'};
 try{
  // Complete snapshot identity authority is required BEFORE bounds shortcut.
  const manifest=hostAuthorize({candidate,obstacles});if(!manifest||manifest.complete!==true||manifest.includesHidden!==true||!(manifest.solids instanceof Set)||manifest.solids.size!==obstacles.length||new Set(obstacles).size!==obstacles.length||obstacles.some(s=>!manifest.solids.has(s))||manifest.solids.has(candidate))return {ok:false,reason:'incomplete_solid_snapshot'};
  const A=conservativeBounds(candidate);if(!A||satPair(candidate,candidate).kind!=='volumetric_overlap')return {ok:false,reason:'invalid_candidate_geometry'};
  let checked=0,boundsDisjoint=0,exactChecked=0,verticesChecked=A.verticesChecked;const contacts=[];
  for(const [index,s] of obstacles.entries()){const B=conservativeBounds(s);if(!B)return {ok:false,reason:'invalid_authoritative_bounds',index,hidden:s?.hidden===true,checked,boundsDisjoint,exactChecked};verticesChecked+=B.verticesChecked;const r=pairAuthorized(candidate,s,A,B);checked++;
   if(r.kind==='disjoint_authoritative_bounds')boundsDisjoint++;else exactChecked++;
   if(!r.ok)return {ok:false,reason:r.kind,index,hidden:s?.hidden===true,checked,boundsDisjoint,exactChecked,detail:r};
   if(r.kind==='support_plane_contact')contacts.push({index,hidden:s?.hidden===true,detail:r});
  }
  return {ok:true,checked,boundsDisjoint,exactChecked,verticesChecked,contacts};
 }catch(e){return {ok:false,reason:'authority_or_geometry_error',detail:String(e?.message??e)};}
}

const EPS=1e-7,MAX_HEIGHT=1.2,DEPTH=.45,LANDING=.65,JOIN=.18;
const pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),polyGood=p=>Array.isArray(p)&&p.length>=3&&p.length<=32&&p.every(pt)&&p.reduce((sum,a,i)=>sum+a[0]*p[(i+1)%p.length][1]-a[1]*p[(i+1)%p.length][0],0)>EPS&&p.every((a,i)=>p.every(v=>cross(a,p[(i+1)%p.length],v)>=-EPS)),inside=(p,poly)=>poly.every((a,i)=>cross(a,poly[(i+1)%poly.length],p)>=-EPS);
const eq=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<EPS;
function build({land,spec,item,request,leaf,base,shell,y,certifyDryDisk}){
 if(!item||!spec.things?.includes(item)||!getAsentamiento()?.validateTerrainSegment||!land||!(land.Y instanceof Float32Array)||!spec?.land?.regionalRelief||spec.land.marks?.some(m=>m.kind==='llano')||!Array.isArray(spec.things)||!spec.things.length||spec.people?.length||!request||request.index!==0||!polyGood(request.owner)||!polyGood(request.reserve)||!Array.isArray(request.road)||request.road.length!==2||!request.road.every(pt)||!Array.isArray(request.branch)||request.branch.length!==2||!request.branch.every(pt)||!eq(request.road[1],request.branch[0]))throw Error('raw threshold authority/geometry');
 if(!getAsentamiento().validateTerrainSegment(...request.road,land,2.6).ok||!getAsentamiento().validateTerrainSegment(...request.branch,land,1.3).ok)throw Error('raw threshold actual branch grade');
 if(!(leaf.w>1)||!(leaf.y>y+.095)||!base?.faces||!shell?.length)throw Error('raw threshold native leaf/base');
 const side=leaf.dir,out=[side[1],-side[0]],origin=leaf.hinge.map((v,i)=>v+side[i]*leaf.w/2),project=(p,d)=>(p[0]-origin[0])*d[0]+(p[2]-origin[1])*d[1],to=(v,u)=>origin.map((p,i)=>p+out[i]*v+side[i]*u);
 const extent=(s,d)=>[Math.min(...s.faces.flat().map(p=>project(p,d))),Math.max(...s.faces.flat().map(p=>project(p,d)))],start=extent(base,out)[1],top=y+.09;
 if(!(start>0&&start<.25)||top>leaf.y-.005||Math.abs(base.hi[1]-(y+.06))>EPS)throw Error('raw threshold unexpected foundation');
 const walls=shell.filter(s=>s.mat==='piedra'&&s.lo[1]<top+EPS&&s.hi[1]>top-EPS&&extent(s,out)[0]<=start+EPS&&extent(s,out)[1]>=start-EPS).map(s=>extent(s,side));
 const l=Math.max(...walls.filter(p=>p[1]<0).map(p=>p[1])),r=Math.min(...walls.filter(p=>p[0]>0).map(p=>p[0])),width=Math.min(leaf.w-.05,2*(Math.min(-l,r)-.01)),half=width/2;
 if(!Number.isFinite(width)||width<.9)throw Error('raw threshold real jamb projection');
 const end=request.branch[1],endProjection=(end[0]-origin[0])*out[0]+(end[1]-origin[1])*out[1],lateral=(end[0]-origin[0])*side[0]+(end[1]-origin[1])*side[1],N=Math.round((endProjection-start-LANDING-JOIN)/DEPTH),outer=start+LANDING+N*DEPTH;
 if(N<1||N>8||Math.abs(lateral)>EPS||Math.abs(endProjection-outer-JOIN)>EPS)throw Error('raw threshold reserve fit');
 const rect=(a,b,h=half)=>[to(b,-h),to(b,h),to(a,h),to(a,-h)],range=(a,b,h)=>{const p=rect(a,b,h);if(!p.every(v=>inside(v,request.reserve)&&inside(v,request.owner)&&Math.abs(v[0])<land.half&&Math.abs(v[1])<land.half))throw Error('raw threshold outside reserve');return triangleRange(land,p);},join=range(outer,outer+JOIN,half+.13),rise=(top-(join.lo+join.hi)/2)/(N+1);
 if(!(rise>.015&&rise<=.145+EPS))throw Error('raw threshold excess riser');
 const rows=[],solids=[],yaw=Math.atan2(-side[1],side[0]);
 for(let i=0;i<=N;i++){
  const a=start+(i?LANDING+(i-1)*DEPTH:0),b=start+LANDING+i*DEPTH,t=top-i*rise,g=range(a,b,half),bottom=g.lo-.03,center=to((a+b)/2,0);
  if(g.hi>t-.012||t-g.lo>MAX_HEIGHT||t>leaf.y-.005||!certifyDryDisk({land,pools:[],x:center[0],z:center[1],r:Math.hypot(half,(b-a)/2)}))throw Error('raw threshold unsupported/wet');
  const s=F.box(center[0],bottom,center[1],width,t-bottom,b-a,yaw,{mat:'piedra',tint:'#b3aa9c',ink:false,stairTread:true,thresholdTread:true});solids.push(s);rows.push({i,a,b,top:t,bottom,ground:g,center,polygon:rect(a,b)});
 }
 if(Math.abs(rows.at(-1).top-join.lo)>.145+EPS||Math.abs(rows.at(-1).top-join.hi)>.145+EPS)throw Error('raw threshold outer rise');
 return {solids,rows,width,join,rise,start,top,origin,side,out,leafBottom:leaf.y,land,item,request};
}
function verify(native,profiles){
 const snap=collectNativeSolids(native);if(!snap||!Array.isArray(profiles)||!profiles.length||profiles.length>native.houses.length)throw Error('raw threshold complete native snapshot');return profiles.map(p=>{
 if(native.land!==p.land||!native.houses.some(h=>h.id===p.item.id)||native.pools.length||p.solids.some(s=>!snap.solids.has(s)))throw Error('raw threshold materialization authority');
 let contacts=0,checked=0;for(const s of p.solids){const obstacles=[...snap.solids].filter(v=>v!==s),proof=checkPlacement({candidate:s,obstacles},()=>({complete:true,includesHidden:true,solids:new Set(obstacles)}));if(!proof.ok)throw Error('raw threshold SAT '+JSON.stringify(proof));contacts+=proof.contacts.length;checked+=proof.checked;}
 let probes=0;for(let i=0;i<p.rows.length;i++){const row=p.rows[i];for(const u of [-p.width*.30,0,p.width*.30]){const v=(row.a+row.b)/2,x=p.origin[0]+p.out[0]*v+p.side[0]*u,z=p.origin[1]+p.out[1]*v+p.side[1]*u,f=native.space.floorAt(x,z,row.top+.02);if(f.s!==p.solids[i]||Math.abs(f.y-row.top)>EPS)throw Error('raw threshold actual floor support');probes++;}}
 if(!contacts)throw Error('raw threshold no positive support contact');return {houseId:p.item.id,width:p.width,join:p.join,rise:p.rise,start:p.start,top:p.top,origin:p.origin,side:p.side,out:p.out,rows:p.rows,checked,contacts,probes};});
}

return {build,verify,triangleRange};
});
