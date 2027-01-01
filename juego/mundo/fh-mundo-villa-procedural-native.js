/* Native road-first Village procedural, opt-in. No world/atlas/default activation. */
(function(root,factory){'use strict';const node=typeof module==='object'&&module.exports,api=factory(node?require('./fh-mundo-forma'):root.FHMundoForma,node?require('./fh-mundo-lugar'):root.FHMundoLugar,node?require('./fh-mundo-asentamiento'):root.FHMundoAsentamiento,node?require('./fh-astra-hamlet-family-native-spec'):root.FHAstraHamletFamilyNativeSpec);if(node)module.exports=api;else root.FHMundoVillaProceduralNative=api;})(globalThis,function(F,L,A,Family){
'use strict';
const E=1e-7,tri=Math.SQRT2,D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),pair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),edge=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]),segments=p=>p.slice(1).map((b,i)=>[p[i],b]),cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),area=p=>p.reduce((n,a,i)=>{const b=p[(i+1)%p.length];return n+a[0]*b[1]-a[1]*b[0];},0)/2,inside=(p,poly)=>edge(poly).every(([a,b])=>cross(a,b,p)>=-E),dp=(p,a,b)=>{const x=b[0]-a[0],z=b[1]-a[1],n=x*x+z*z,t=n?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/n)):0;return D(p,[a[0]+t*x,a[1]+t*z]);},sd=(a,b,c,d)=>cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0?0:Math.min(dp(a,c,d),dp(b,c,d),dp(c,a,b),dp(d,a,b)),overlap=(a,b)=>a.some(p=>inside(p,b))||b.some(p=>inside(p,a))||edge(a).some(x=>edge(b).some(y=>sd(...x,...y)<=E)),sweep=(p,r,poly)=>p.some(v=>inside(v,poly))||segments(p).some(x=>edge(poly).some(y=>sd(...x,...y)<=r+E)),rect=(o,y,b)=>[[b[0],b[2]],[b[1],b[2]],[b[1],b[3]],[b[0],b[3]]].map(p=>F.turned(...p,y).map((v,i)=>v+o[i]));
const clip=(subject,a,b)=>{const r=[];for(let i=0;i<subject.length;i++){const p=subject[i],q=subject[(i+1)%subject.length],u=cross(a,b,p),v=cross(a,b,q),inP=u>=-E,inQ=v>=-E;if(inP)r.push(p);if(inP!==inQ){const t=u/(u-v);r.push(p.map((n,j)=>n+(q[j]-n)*t));}}return r;};
function range(land,poly){let lo=Infinity,hi=-Infinity,covered=0;const bounds=[Math.min(...poly.map(p=>p[0])),Math.max(...poly.map(p=>p[0])),Math.min(...poly.map(p=>p[1])),Math.max(...poly.map(p=>p[1]))],{half,step,n}=land;if(bounds.some(v=>Math.abs(v)>half))return null;
for(let j=Math.max(0,Math.floor((bounds[2]+half)/step));j<Math.min(n-1,Math.ceil((bounds[3]+half)/step));j++)for(let i=Math.max(0,Math.floor((bounds[0]+half)/step));i<Math.min(n-1,Math.ceil((bounds[1]+half)/step));i++){const x=i*step-half,z=j*step-half,a=[x,z],b=[x+step,z],c=[x,z+step],d=[x+step,z+step];for(const t of [[a,b,c],[b,d,c]]){let p=t;for(const [u,v] of edge(poly)){if(!p.length)break;p=clip(p,u,v);}if(p.length<3||Math.abs(area(p))<E)continue;covered+=Math.abs(area(p));for(const v of p){const y=land.ground(...v).y;if(!Number.isFinite(y))return null;lo=Math.min(lo,y);hi=Math.max(hi,y);}}}
return Number.isFinite(lo)&&Math.abs(covered-area(poly))<1e-4?{lo,hi}:null;}
const seeded=(id,...parts)=>{let h=2166136261;for(const c of JSON.stringify([id,...parts]))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h/2**32;};
function stations(points,step=8){const lengths=[0];for(const [a,b] of segments(points))lengths.push(lengths.at(-1)+D(a,b));const sample=d=>{d=Math.max(0,Math.min(lengths.at(-1),d));let i=1;while(i<lengths.length-1&&lengths[i]<d)i++;const t=(d-lengths[i-1])/(lengths[i]-lengths[i-1]);return points[i-1].map((v,j)=>v+(points[i][j]-v)*t);};const out=[];for(let d=8;d<lengths.at(-1)-8;d+=step){const a=sample(d-3),b=sample(d+3),len=D(a,b);if(len<4)continue;out.push({d,at:sample(d),normal:[-(b[1]-a[1])/len,(b[0]-a[0])/len]});}return out;}
const mandatory=['posada','almacen','herreria','templo','granero','administrador'];
function generate(input,deps={}){
const Lugar=deps.Lugar??L,Asentamiento=deps.Asentamiento??A,Familia=deps.Familia??Family;const fail=(reason,more={})=>({ok:false,reason,physical:false,...more});
const {id,seed,population=400,land,roadBoundaries,ownerPolygon,protectedPolygons=[],serviceCatalogue={},frontageRecovery=false,adaptiveThresholdRecovery=false,singleArterial=null,singleArterialLotRecovery=false,singleArterialInfill=false}=input??{};if(typeof singleArterialInfill!=='boolean'||singleArterialInfill&&(!singleArterialLotRecovery||!adaptiveThresholdRecovery)||typeof singleArterialLotRecovery!=='boolean'||singleArterialLotRecovery&&singleArterial===null||typeof adaptiveThresholdRecovery!=='boolean'||adaptiveThresholdRecovery&&(!frontageRecovery||typeof deps.authorizeAdaptiveThreshold!=='function')||typeof frontageRecovery!=='boolean'||typeof id!=='string'||!id||!Number.isSafeInteger(seed)||!Number.isInteger(population)||population<200||population>900||!land||land.step!==1||land.size>512||land.size<128||!Array.isArray(roadBoundaries)||roadBoundaries.length<(singleArterial===null?2:1)||roadBoundaries.length>8||roadBoundaries.some(x=>typeof x?.id!=='string'||!pair(x.point))||new Set(roadBoundaries.map(x=>x.id)).size!==roadBoundaries.length||!Array.isArray(protectedPolygons)||protectedPolygons.some(x=>!Array.isArray(x)||x.length<3||!x.every(pair)||area(x)<=0)||land.marks?.some(m=>m.kind!=='camino'||m.materialOnly!==true))return fail('invalid_input');
const nHomes=Math.round(population/5),raw=Lugar.terrain(land),half=raw.half,poly=ownerPolygon??[[-half,-half],[half,-half],[half,half],[-half,half]];if(!Array.isArray(poly)||poly.length<3||!poly.every(pair)||area(poly)<=0||!Familia?.descriptor)return fail('owner_or_family_contract');
const contained=(p,r=0)=>inside(p,poly)&&Math.max(Math.abs(p[0]),Math.abs(p[1]))+r<half&&edge(poly).every(([a,b])=>dp(p,a,b)>=r-E);
const roads=[],valid=(a,b,w)=>D(a,b)>E&&contained(a,w/2+tri)&&contained(b,w/2+tri)&&!protectedPolygons.some(p=>sweep([a,b],w/2+tri,p))&&(w===3?Asentamiento.validateTerrainSegment(a,b,raw,w,{roadClass:'primary'}):Asentamiento.validateTerrainSegment(a,b,raw,w)).ok;
const trace=(start,end,w)=>Asentamiento.traceTerrainPath({start,end,bounds:[-half+3,-half+3,half-3,half-3],step:8,maxNodes:2048,validateEdge:(a,b)=>valid(a,b,w)});
function addRoad(start,end,w,roadId){const t=trace(start,end,w);if(!t?.ok)return false;const points=[t.path[0]];for(let i=0;i<t.path.length-1;){let j=t.path.length-1;while(j>i+1&&(D(t.path[i],t.path[j])>32||!valid(t.path[i],t.path[j],w)))j--;points.push(t.path[j]);i=j;}roads.push({id:roadId,width:w,points,boundaryIds:[]});return true;}
const unmetBoundaries=[];let arterialProof=null;
if(singleArterial!==null){
 const a=singleArterial,points=a?.points,width=a?.width,terminal=points?.at(-1),entry=points?.[0];
 if(typeof deps.authorizeSingleArterial!=='function'||roadBoundaries.length!==1||typeof a?.id!=='string'||!a.id||typeof a.terminalId!=='string'||!a.terminalId||!Array.isArray(a.sourceIds)||!a.sourceIds.length||a.sourceIds.some(v=>typeof v!=='string'||!v)||!Array.isArray(points)||points.length<2||points.length>128||points.some(p=>!pair(p)||!inside(p,poly))||!Number.isFinite(width)||width<1.3||width>3||D(entry,roadBoundaries[0].point)>E||edge(poly).every(([x,y])=>dp(entry,x,y)>1e-5)||!contained(terminal,width/2+tri)||deps.authorizeSingleArterial({input,arterial:a})!==true)return fail('single_arterial_authority');
 // The real regional centerline may begin at the actual rim. Its material-only
 // corridor is verified against the raw native samples; no second rim invented.
 if(segments(points).some(([u,v],i)=>D(u,v)<=E||i>0&&!contained(u,width/2+tri)||!contained(v,width/2+tri)||Math.max(Math.abs(u[0]),Math.abs(u[1]))+width/2+tri>=half||protectedPolygons.some(p=>sweep([u,v],width/2+tri,p))||!(width===3?Asentamiento.validateTerrainSegment(u,v,raw,width,{roadClass:'primary'}):Asentamiento.validateTerrainSegment(u,v,raw,width)).ok))return fail('single_arterial_native_route');
 roads.push({id:id+':road:0',width,points:points.map(p=>p.slice()),boundaryIds:[roadBoundaries[0].id],kind:'source_arterial',sourceIds:[...a.sourceIds],terminalId:a.terminalId});
 const rotate=(v,t)=>[v[0]*Math.cos(t)-v[1]*Math.sin(t),v[0]*Math.sin(t)+v[1]*Math.cos(t)],unit=(v)=>{const l=Math.hypot(...v);return v.map(x=>x/l);};
 // Local streets are separately typed, attached to the existing terminal or
 // an exact native trunk station. No grid of roads; bounded contour routes.
 function localBranch(start,direction,lengths,angles,parent,kind){
  for(const length of lengths)for(const angle of angles){const dir=rotate(direction,angle),end=start.map((v,i)=>v+dir[i]*length);if(!contained(end,2.6/2+tri+2))continue;
   const t=trace(start,end,2.6);if(!t?.ok||t.path.length<2)continue;
   let travelled=0,overlapRoad=false;for(const [p,q] of segments(t.path)){const l=D(p,q),from=Math.max(0,8-travelled);travelled+=l;if(from>=l)continue;const u=p.map((v,i)=>v+(q[i]-v)*from/l);if(roads.some(r=>segments(r.points).some(z=>sd(u,q,...z)<(2.6+r.width)/2+.25))){overlapRoad=true;break;}}
   if(overlapRoad)continue;
   const path=[t.path[0]];for(let i=0;i<t.path.length-1;){let j=t.path.length-1;while(j>i+1&&(D(t.path[i],t.path[j])>32||!valid(t.path[i],t.path[j],2.6)))j--;path.push(t.path[j]);i=j;}
   // Recheck compressed path against every already accepted road away from
   // its legitimate junction (compressed segment may differ from trace).
   travelled=0;overlapRoad=false;for(const [p,q] of segments(path)){const l=D(p,q),from=Math.max(0,8-travelled);travelled+=l;if(from>=l)continue;const u=p.map((v,i)=>v+(q[i]-v)*from/l);if(roads.some(r=>segments(r.points).some(z=>sd(u,q,...z)<(2.6+r.width)/2+.25))){overlapRoad=true;break;}}
   if(overlapRoad)continue;
   const road={id:id+':road:'+roads.length,width:2.6,points:path,boundaryIds:[],kind,parentRoadId:parent.id,junction:start.slice(),terminalKind:'local_residential_frontage'};roads.push(road);return road;
  }return null;
 }
 const dir=unit(terminal.map((v,i)=>v-points.at(-2)[i])),trunk=localBranch(terminal,dir,[160,144,128,112,96],[0,Math.PI/6,-Math.PI/6,Math.PI/3,-Math.PI/3],roads[0],'local_trunk');
 let plannedBranches=0;if(trunk){const ss=stations(trunk.points,8),fractions=population<=400?[.25,.5,.75]:[.2,.4,.6,.8];for(const f of fractions){if(!ss.length)break;const s=ss[Math.min(ss.length-1,Math.max(0,Math.round(f*(ss.length-1))))];for(const side of [-1,1])if(localBranch(s.at,s.normal.map(v=>v*side),[96,80,64,48],[0,Math.PI/12,-Math.PI/12,Math.PI/6,-Math.PI/6],trunk,'local_branch'))plannedBranches++;}}
 arterialProof={sourceRoadId:roads[0].id,regionalEntryCount:1,terminalId:a.terminalId,terminal:terminal.slice(),sourceIds:[...a.sourceIds],sourcePoints:points.map(p=>p.slice()),localTrunk:!!trunk,plannedBranches,localRoadsNotRegionalExits:true};
}else{const endpoints=roadBoundaries.map(x=>({...x,point:[...x.point]}));let pairBest=null;for(let i=0;i<endpoints.length;i++)for(let j=i+1;j<endpoints.length;j++){const d=D(endpoints[i].point,endpoints[j].point);if(!pairBest||d>pairBest.d)pairBest={i,j,d};}const first=endpoints[pairBest.i],last=endpoints[pairBest.j];
if(!addRoad(first.point,last.point,3,id+':road:0'))return fail('no_primary_native_route',{counts:{targetHomes:nHomes,placedHomes:0},deficits:{housing:nHomes,services:mandatory}});
roads[0].boundaryIds=[first.id,last.id];
for(const e of endpoints.filter(r=>r!==first&&r!==last)){const candidates=roads.flatMap(r=>r.points).sort((a,b)=>D(e.point,a)-D(e.point,b)).slice(0,4);let joined=false;for(const p of candidates){if(D(p,e.point)<8)continue;if(addRoad(e.point,p,2.6,id+':road:'+roads.length)){roads.at(-1).boundaryIds=[e.id];joined=true;break;}}if(!joined)unmetBoundaries.push(e.id);}
}
const targets=[...mandatory.map(role=>({role,template:serviceCatalogue[role]})),...Array.from({length:nHomes},(_,i)=>({role:'home',ordinal:i}))],res=[],things=[],accesses=[],deficits={housing:0,services:[],boundaries:unmetBoundaries},rejects={},bump=k=>rejects[k]=(rejects[k]??0)+1;
const allRoads=[...roads,...(land.marks??[]).map((m,i)=>({id:'existing:'+i,width:m.w,points:m.points}))];
const allStations=roads.flatMap((r,ri)=>stations(r.points,8).map((s,j)=>({...s,ri,j})));
function template(t){if(t.role==='home')return Familia.descriptor({id:id+':home:'+t.ordinal,origin:[0,0],yaw:0,y:0,capacity:5});const v=t.template;if(!v||v.kind!=='casa'||!Number.isFinite(v.w)||!Number.isFinite(v.d)||!Array.isArray(v.doors))return null;return {...v,id:id+':service:'+t.role};}
const homeCandidates=[],serviceCandidates=new Map();
function candidates(proto,role,recovery=false,stationOverride=null){const door=proto.doors.find(d=>[0,2].includes(d.side)&&d.leaf!==false&&!d.inner);if(!door)return [];const bx=door.side===0?(door.at-.5)*proto.w:(.5-door.at)*proto.w,bz=(door.side===0?-1:1)*proto.d/2,w=proto.w,d=proto.d,dir=door.side===0?-1:1,frontWidth=role==='home'?1.3:Math.max(1.3,door.w??1.15),rows=[];
const stationsFor=stationOverride??(recovery?roads.flatMap((r,ri)=>stations(r.points,4).map((s,j)=>({...s,ri,j}))):allStations);
let tested=0;
for(const s of stationsFor)for(const side of [-1,1])for(const off of (recovery?[9,12,15]:[8,10,12,14,16]))for(const delta of (recovery?[-Math.PI/6,-Math.PI/12,Math.PI/12,Math.PI/6]:[0])){
 if(recovery&&++tested>6500)break;
 const frontageNormal=s.normal.map(v=>-v*side),baseYaw=Math.atan2(frontageNormal[0]*dir,frontageNormal[1]*dir),yaw=recovery?baseYaw+delta:baseYaw,normal=recovery?F.turned(0,dir,yaw):frontageNormal,threshold=s.at.map((v,i)=>v-frontageNormal[i]*off),local=F.turned(bx,bz,yaw),origin=threshold.map((v,i)=>v-local[i]),apron=threshold.map((v,i)=>v+normal[i]*2.6),access=[s.at,apron,threshold],env=rect(origin,yaw,[-w/2-.85,w/2+.85,-d/2-.85,d/2+.85]),parcel=rect(origin,yaw,[-w/2-1,w/2+1,-d/2-(dir<0?2.6:1),d/2+(dir>0?2.6:1)]),footing=rect(origin,yaw,[-w/2-.08,w/2+.08,-d/2-.08,d/2+.08]),aPoly=rect(origin,yaw,[bx-frontWidth/2,bx+frontWidth/2,Math.min(bz,bz+dir*2.6),Math.max(bz,bz+dir*2.6)]);
if(parcel.some(p=>!contained(p,tri))||allRoads.some(r=>sweep(r.points,r.width/2+.25+tri,parcel))||protectedPolygons.some(p=>overlap(p,parcel)||sweep(access,frontWidth/2+tri,p))){bump('spatial_mask');continue;}
 if(recovery&&conflict({parcel,access,frontWidth})){bump('recovery_existing_reservation');continue;}
 if(recovery){const vals=p=>p.map(v=>raw.ground(...v).y),f0=Math.max(...vals([...footing,origin])),a0=Math.min(...vals([...aPoly,apron,threshold]));if(f0+.065-a0>.15+E){bump('recovery_proven_threshold_lower_bound');continue;}}
if(!segments(access).every(([a,b])=>Asentamiento.validateTerrainSegment(a,b,raw,frontWidth).ok)){bump('access_grade');continue;}
const r=Math.max(...env.map(p=>D(p,origin)));if(!Lugar.certifyDryDisk({land:raw,pools:[],x:origin[0],z:origin[1],r})||!Lugar.certifySlopeDisk({land:raw,x:origin[0],z:origin[1],r,minNormalY:1/Math.hypot(1,.12-1e-9)})){bump('dry_support');continue;}
const f=range(raw,footing),a=range(raw,aPoly);if(!f||!a)continue;const y=f.hi-.025,fy=y+.09;if(!(y-.6<f.lo&&y+.06>f.hi&&fy-a.lo<=.15+E&&fy>a.hi)){bump('threshold_rise');continue;}rows.push({origin,yaw,y,threshold,access,frontWidth,parcel,env,footing,apron:aPoly,normal,...(recovery?{recovery:true,orientationDelta:delta}:{}),score:fy-a.lo+seeded(id,seed,s.ri,s.j,side,off,role)*.09});}
return rows.sort((a,b)=>a.score-b.score);}
function conflictWith(list,c){return list.some(q=>overlap(q.parcel,c.parcel)||sweep(q.access,q.frontWidth/2+tri,c.parcel)||sweep(c.access,c.frontWidth/2+tri,q.parcel)||segments(q.access).some(x=>segments(c.access).some(y=>sd(...x,...y)<(q.frontWidth+c.frontWidth)/2+tri)));}function conflict(c){return conflictWith(res,c);}
let homeRows=null;const missingHomes=[];
for(const t of targets){const proto=template(t);if(!proto){if(t.role==='home')deficits.housing++;else deficits.services.push({role:t.role,reason:'missing_native_catalogue'});continue;}let rows;if(t.role==='home'){homeRows??=candidates(proto,'home');rows=homeRows;}else rows=candidates(proto,t.role);const c=rows.find(v=>!conflict(v));if(!c){if(t.role==='home'){deficits.housing++;if(frontageRecovery)missingHomes.push(t);}else deficits.services.push({role:t.role,reason:'no_certified_plot'});continue;}const h=t.role==='home'?Familia.descriptor({id:proto.id,origin:c.origin,yaw:c.yaw,y:c.y,capacity:5}):{...proto,x:c.origin[0],z:c.origin[1],yaw:c.yaw,y:c.y};things.push(h);res.push({...c,id:h.id,role:t.role});accesses.push({id:h.id,role:t.role,points:c.access,width:c.frontWidth,threshold:c.threshold});}
if(frontageRecovery&&missingHomes.length){
 const rows=candidates(template(missingHomes[0]),'home',true);
 for(const t of missingHomes){const c=rows.find(v=>!conflict(v));if(!c)continue;const h=Familia.descriptor({id:id+':home:'+t.ordinal,origin:c.origin,yaw:c.yaw,y:c.y,capacity:5});things.push(h);res.push({...c,id:h.id,role:t.role});accesses.push({id:h.id,role:t.role,points:c.access,width:c.frontWidth,threshold:c.threshold});deficits.housing--;}
}
const adaptiveRecords=new Map(),adaptiveStats={probes:0,preflights:0,admitted:0,rejected:{}};
function runAdaptive(adaptiveStats,override=null,fit=null){
 if(deficits.housing<=0)return;
 const missing=missingHomes.filter(t=>!things.some(h=>h.id===id+':home:'+t.ordinal)),base=template(missing[0]),w=base.w,d=base.d,stationsFor=override??roads.flatMap((r,ri)=>stations(r.points,4).map((s,j)=>({...s,ri,j}))).sort((a,b)=>seeded(id,seed,'adaptive',a.ri,a.j)-seeded(id,seed,'adaptive',b.ri,b.j));
 const reject=k=>adaptiveStats.rejected[k]=(adaptiveStats.rejected[k]??0)+1,validLand=new WeakSet();
 function authorized(ctx,expected,item,request,stage){if(ctx.spec!==expected||ctx.item!==item||ctx.request!==request||!['prepare','verify'].includes(ctx.phase)||ctx.phase==='verify'&&!ctx.native)return false;if(!validLand.has(ctx.land)){if(ctx.land.Y.length!==raw.Y.length||ctx.land.Y.some((v,i)=>v!==raw.Y[i]))return false;validLand.add(ctx.land);}return deps.authorizeAdaptiveThreshold({input,stage,context:ctx})===true;}
 adaptive:for(const s of stationsFor)for(const side of [-1,1])for(const off of [12,15,18,21])for(const delta of [0,-Math.PI/12,Math.PI/12,-Math.PI/6,Math.PI/6]){
 if(adaptiveStats.admitted>=missing.length||adaptiveStats.probes>=5000||adaptiveStats.preflights>=32)break adaptive;adaptiveStats.probes++;
 const frontage=s.normal.map(v=>-v*side),yaw=Math.atan2(-frontage[0],-frontage[1])+delta,normal=F.turned(0,-1,yaw),threshold=s.at.map((v,i)=>v-frontage[i]*off),origin=threshold.map((v,i)=>v-normal[i]*d/2),at=(x,z)=>F.turned(x,z,yaw).map((v,i)=>v+origin[i]),env=rect(origin,yaw,[-w/2-.85,w/2+.85,-d/2-.85,d/2+.85]),footing=rect(origin,yaw,[-w/2-.08,w/2+.08,-d/2-.08,d/2+.08]),apronPoly=rect(origin,yaw,[-.65,.65,-d/2-2.6,-d/2]),baseParcel=rect(origin,yaw,[-w/2-1,w/2+1,-d/2-2.6,d/2+1]),frontWidth=1.3;
 const preliminary={parcel:baseParcel,access:[s.at,at(0,-d/2-2.6),threshold],frontWidth};
 if(fit&&!fit(preliminary)||baseParcel.some(p=>!contained(p,tri))||allRoads.some(r=>sweep(r.points,r.width/2+.25+tri,baseParcel))||protectedPolygons.some(p=>overlap(p,baseParcel)||sweep(preliminary.access,frontWidth/2+tri,p))||conflict(preliminary)){reject('base_reservation');continue;}
 const r=Math.max(...env.map(p=>D(p,origin)));if(!Lugar.certifyDryDisk({land:raw,pools:[],x:origin[0],z:origin[1],r})||!Lugar.certifySlopeDisk({land:raw,x:origin[0],z:origin[1],r,minNormalY:1/Math.hypot(1,.12-1e-9)})){reject('dry_support');continue;}
 const f=range(raw,footing),a=range(raw,apronPoly);if(!f||!a){reject('range');continue;}const y=f.hi-.025,fy=y+.09;if(!(y-.6<f.lo&&y+.06>f.hi&&fy-a.lo>.15+E)){reject('not_old_threshold_failure');continue;}
 const road=roads[s.ri],seg=segments(road.points).find(([a,b])=>dp(s.at,a,b)<1e-6&&Math.min(D(s.at,a),D(s.at,b))>1e-6)??segments(road.points).find(([a,b])=>dp(s.at,a,b)<1e-6);if(!seg){reject('road_segment_missing');continue;}const roadStart=D(seg[0],s.at)>1?seg[0]:seg[1],roadPair=[roadStart,s.at];if(!Asentamiento.validateTerrainSegment(...roadPair,raw,2.6).ok){reject('road_grade');continue;}
 let draft=null;
 for(let N=1;N<=8;N++){
  const start=d/2+.08,outer=start+.65+N*.45,outerPoint=at(0,-outer-.18),reserve=rect(origin,yaw,[-.78,.78,-outer-.4,-start]),parcel=rect(origin,yaw,[-w/2-1,w/2+1,-outer-.45,d/2+1]),join=range(raw,rect(origin,yaw,[-.78,.78,-outer-.18,-outer])),branch=[s.at,outerPoint];if(!join)continue;
  const rise=(fy-(join.lo+join.hi)/2)/(N+1);if(!(rise>.015&&rise<=.145))continue;
  const access=[s.at,outerPoint,threshold];if(fit&&!fit({parcel,access,frontWidth})||parcel.some(p=>!contained(p,tri))||allRoads.some(r=>sweep(r.points,r.width/2+.25+tri,parcel))||protectedPolygons.some(p=>overlap(p,parcel)||sweep(access,frontWidth/2+tri,p))||conflict({parcel,access,frontWidth})||!Asentamiento.validateTerrainSegment(...branch,raw,frontWidth).ok)continue;
  let ok=true;for(let j=0;j<=N;j++){const a=start+(j?.65+(j-1)*.45:0),b=start+.65+j*.45,top=fy-j*rise,g=range(raw,rect(origin,yaw,[-.65,.65,-b,-a]));if(!g||g.hi>top-.012||top-g.lo>1.2){ok=false;break;}}
  if(!ok||Math.abs(fy-N*rise-join.lo)>.145||Math.abs(fy-N*rise-join.hi)>.145)continue;draft={N,reserve,parcel,outerPoint,branch,rise};break;
 }
 if(!draft){reject('no_supported_stair_reserve');continue;}
 const t=missing[adaptiveStats.admitted],h=Familia.descriptor({id:id+':home:'+t.ordinal,origin,yaw,y,capacity:5}),shape=Lugar.house(h),leaf=shape.leaves.find(v=>!v.inner),sideVec=leaf?.dir;if(!sideVec||!shape.part.floor[0]){reject('native_leaf_missing');continue;}
 const out=[sideVec[1],-sideVec[0]],center=leaf.hinge.map((v,i)=>v+sideVec[i]*leaf.w/2),start=Math.max(...shape.part.floor[0].faces.flat().map(p=>(p[0]-center[0])*out[0]+(p[2]-center[1])*out[1]));
 const exactEnd=center.map((v,i)=>v+out[i]*(start+.65+draft.N*.45+.18));if(D(exactEnd,draft.outerPoint)>1e-6){reject('native_threshold_mismatch');continue;}
 const request={index:0,owner:poly,reserve:draft.reserve,road:roadPair,branch:[s.at,exactEnd]};h.adaptiveThreshold=request;
 const preSpec={id:id+':threshold-preflight',worldNodeId:id,worldType:'villa',seed,land,things:[h],people:[],spots:{},shops:{},routeExits:[],spawn:roadStart};adaptiveStats.preflights++;
 let pre;try{pre=Lugar.place(preSpec,{authorizeThreshold:ctx=>authorized(ctx,preSpec,h,request,'preflight')});}catch(e){reject('native_preflight:'+String(e.message).split(' {')[0]);continue;}
 const proof=pre.adaptiveThresholdProfiles?.[0];if(!proof||proof.houseId!==h.id||proof.rows.length!==draft.N+1||pre.houses[0].seats.filter(s=>s.kind==='acuesta').length!==5){reject('native_preflight_profile');continue;}
 const walkAccess=[s.at,exactEnd,...proof.rows.slice().reverse().map(row=>row.center),center],reservation={id:h.id,role:'home',origin,yaw,y,threshold:center,access:walkAccess,frontWidth,parcel:draft.parcel,env,footing,apron:draft.reserve,normal,recovery:true,adaptiveThreshold:true,orientationDelta:delta};
 if(fit&&!fit(reservation)||conflict(reservation)){reject('final_reservation');continue;}
 things.push(h);res.push(reservation);accesses.push({id:h.id,role:'home',points:walkAccess,paintPoints:[s.at,exactEnd],width:frontWidth,threshold:center,adaptiveThreshold:true});adaptiveRecords.set(h.id,{item:h,request,proof,authorized});adaptiveStats.admitted++;deficits.housing--;
 }
}
if(adaptiveThresholdRecovery&&deficits.housing>0)runAdaptive(adaptiveStats);
if(singleArterialLotRecovery&&arterialProof){
 const baseline={things:JSON.stringify(things),reservations:JSON.stringify(res),accesses:JSON.stringify(accesses),roads:JSON.stringify(roads),n:things.length,m:roads.length,homes:things.filter(t=>res.find(r=>r.id===t.id)?.role==='home').length},stats={proposals:0,accepted:0,homesAdded:0,baselineHomes:baseline.homes,baselineServices:baseline.n-baseline.homes,baselinePreserved:false,rejected:{},addedRoadIds:[],addedHomeIds:[],areaCapM2:50000};
 const reject=k=>stats.rejected[k]=(stats.rejected[k]??0)+1,ring=p=>{const q=[...p].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),side=v=>{const s=[];for(const x of v){while(s.length>1&&cross(s.at(-2),s.at(-1),x)<=E)s.pop();s.push(x);}return s;};return q.length<3?q:[...side(q).slice(0,-1),...side([...q].reverse()).slice(0,-1)];};
 const square=(p,r)=>[[-r,-r],[r,-r],[r,r],[-r,r]].map(v=>v.map((x,i)=>x+p[i])),envelope=(rs,rsRoads)=>Math.abs(area(ring([...rs.flatMap(r=>[...r.parcel,...r.access.flatMap(p=>square(p,r.frontWidth/2))]),...rsRoads.filter(r=>r.kind!=='source_arterial').flatMap(r=>r.points.flatMap(p=>square(p,r.width/2)))])));
 stats.baselineUrbanEnvelopeM2=envelope(res,roads);const usage=r=>accesses.some(a=>segments(r.points).some(([p,q])=>dp(a.points[0],p,q)<1e-5)),dirs=[];
 for(const parent of roads.filter(r=>r.kind!=='source_arterial'&&usage(r))){const start=parent.points.at(-1),v=start.map((x,i)=>x-parent.points.at(-2)[i]),len=Math.hypot(...v);if(len<=E)continue;const u=v.map(x=>x/len);for(const angle of [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2])for(const length of [72,56]){const d=[u[0]*Math.cos(angle)-u[1]*Math.sin(angle),u[0]*Math.sin(angle)+u[1]*Math.cos(angle)],end=start.map((x,i)=>x+d[i]*length);if(!contained(end,2.6/2+tri+2)||res.some(r=>inside(end,r.parcel)))continue;const clearance=Math.min(...res.flatMap(r=>r.parcel.map(p=>D(p,end))),100);dirs.push({parent,start,end,score:clearance-length*.025});}}
 dirs.sort((a,b)=>b.score-a.score||a.parent.id.localeCompare(b.parent.id)||a.end[0]-b.end[0]||a.end[1]-b.end[1]);const proposals=[];for(const d of dirs){if(proposals.length>=8)break;if(proposals.some(p=>D(p.end,d.end)<20))continue;proposals.push(d);}
 if(deficits.housing>0&&stats.baselineUrbanEnvelopeM2<=stats.areaCapM2){
 for(const d of proposals){if(stats.accepted>=4||deficits.housing===0)break;stats.proposals++;const w=2.6,freeEdge=(a,b)=>valid(a,b,w)&&!res.some(r=>sweep([a,b],w/2+.25+tri,r.parcel)||segments(r.access).some(x=>sd(a,b,...x)<(w+r.frontWidth)/2+tri));
  const t=Asentamiento.traceTerrainPath({start:d.start,end:d.end,bounds:[-half+3,-half+3,half-3,half-3],step:8,maxNodes:2048,validateEdge:freeEdge});if(!t?.ok||t.path.length<2){reject('native_route');continue;}
  let path=[t.path[0]];for(let i=0;i<t.path.length-1;){let j=t.path.length-1;while(j>i+1&&(D(t.path[i],t.path[j])>32||!freeEdge(t.path[i],t.path[j])))j--;path.push(t.path[j]);i=j;}
  let travelled=0,overlapRoad=false;for(const [p,q] of segments(path)){const l=D(p,q),from=Math.max(0,8-travelled);travelled+=l;if(from>=l)continue;const a=p.map((v,i)=>v+(q[i]-v)*from/l);if(roads.some(r=>segments(r.points).some(x=>sd(a,q,...x)<(w+r.width)/2+.25))){overlapRoad=true;break;}}
  if(overlapRoad||travelled<24){reject('road_overlap_or_short');continue;}
  const road={id:id+':road:'+roads.length,width:w,points:path,boundaryIds:[],kind:'local_lot_recovery',parentRoadId:d.parent.id,junction:d.start.slice(),terminalKind:'local_residential_frontage'};
  roads.push(road);allRoads.push(road);
  if(envelope(res,roads)>stats.areaCapM2){roads.pop();allRoads.pop();reject('urban_envelope');continue;}
  const missing=missingHomes.filter(t=>!things.some(h=>h.id===id+':home:'+t.ordinal));if(!missing.length){roads.pop();allRoads.pop();reject('missing_identity');continue;}
  const proto=template(missing[0]),ri=roads.length-1,stationRows=step=>stations(path,step).map((s,j)=>({...s,ri,j})),rows=[...candidates(proto,'home',false,stationRows(8)),...candidates(proto,'home',true,stationRows(4))],chosen=[];
  for(const c of rows){if(chosen.length>=missing.length||chosen.length>=deficits.housing)break;if(conflict(c)||conflictWith(chosen,c)||envelope([...res,...chosen,c],roads)>stats.areaCapM2)continue;chosen.push(c);}
  if(!chosen.length){roads.pop();allRoads.pop();reject('no_certified_new_frontage');continue;}
  stats.accepted++;stats.addedRoadIds.push(road.id);
  for(const [i,c] of chosen.entries()){const h=Familia.descriptor({id:id+':home:'+missing[i].ordinal,origin:c.origin,yaw:c.yaw,y:c.y,capacity:5});things.push(h);res.push({...c,id:h.id,role:'home',localLotRecovery:true});accesses.push({id:h.id,role:'home',points:c.access,width:c.frontWidth,threshold:c.threshold});deficits.housing--;stats.homesAdded++;stats.addedHomeIds.push(h.id);}
 }
 }else if(deficits.housing>0)reject('baseline_urban_envelope');
 stats.finalUrbanEnvelopeM2=envelope(res,roads);stats.occupiedParcelAreaM2=res.reduce((n,r)=>n+Math.abs(area(r.parcel)),0);
 stats.baselinePreserved=JSON.stringify(things.slice(0,baseline.n))===baseline.things&&JSON.stringify(res.slice(0,baseline.n))===baseline.reservations&&JSON.stringify(accesses.slice(0,baseline.n))===baseline.accesses&&JSON.stringify(roads.slice(0,baseline.m))===baseline.roads;
 if(!stats.baselinePreserved)return fail('lot_recovery_baseline_changed');arterialProof.lotRecovery=stats;
}
if(singleArterialInfill&&arterialProof){
 const baseline={things:JSON.stringify(things),reservations:JSON.stringify(res),accesses:JSON.stringify(accesses),roads:JSON.stringify(roads),n:things.length,homes:things.filter(t=>res.find(r=>r.id===t.id)?.role==='home').length},stats={baselineHomes:baseline.homes,baselineServices:baseline.n-baseline.homes,baselinePreserved:false,directAdded:0,adaptiveAdded:0,stationCount:0,addedHomeIds:[],adaptive:{probes:0,preflights:0,admitted:0,rejected:{}}};
 const ring=p=>{const q=[...p].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),side=v=>{const s=[];for(const x of v){while(s.length>1&&cross(s.at(-2),s.at(-1),x)<=E)s.pop();s.push(x);}return s;};return q.length<3?q:[...side(q).slice(0,-1),...side([...q].reverse()).slice(0,-1)];},square=(p,r)=>[[-r,-r],[r,-r],[r,r],[-r,r]].map(v=>v.map((x,i)=>x+p[i]));
 const used=new Set([roads[0].id]);for(const r of roads)if(accesses.some(a=>segments(r.points).some(([p,q])=>dp(a.points[0],p,q)<1e-5)))used.add(r.id);for(let i=roads.length-1;i>0;i--)if(used.has(roads[i].id))used.add(roads[i].parentRoadId);
 const envelope=()=>ring([...res.flatMap(r=>[...r.parcel,...r.access.flatMap(p=>square(p,r.frontWidth/2))]),...roads.filter(r=>r.kind!=='source_arterial'&&used.has(r.id)).flatMap(r=>r.points.flatMap(p=>square(p,r.width/2)))]);
 const hull=envelope(),fit=c=>hull.length>=3&&c.parcel.every(p=>inside(p,hull))&&c.access.flatMap(p=>square(p,c.frontWidth/2)).every(p=>inside(p,hull));stats.baselineUrbanEnvelopeM2=Math.abs(area(hull));
 if(deficits.housing>0&&hull.length>=3&&stats.baselineUrbanEnvelopeM2<=50000){
  const stationPool=roads.flatMap((r,ri)=>used.has(r.id)?stations(r.points,2).map((s,j)=>({...s,ri,j})):[]);for(const s of stationPool)s.clearance=Math.min(...accesses.map(a=>D(s.at,a.points[0])),50);
  const stationRows=stationPool.filter(s=>inside(s.at,hull)&&s.clearance>=2.5).sort((a,b)=>b.clearance-a.clearance||a.ri-b.ri||a.j-b.j).slice(0,125);stats.stationCount=stationRows.length;
  const missing=missingHomes.filter(t=>!things.some(h=>h.id===id+':home:'+t.ordinal)),proto=missing.length?template(missing[0]):null;
  if(proto){const rows=[...candidates(proto,'home',false,stationRows),...candidates(proto,'home',true,stationRows)];let next=0;
   for(const c of rows){if(next>=missing.length||deficits.housing===0)break;if(!fit(c)||conflict(c))continue;const t=missing[next++],h=Familia.descriptor({id:id+':home:'+t.ordinal,origin:c.origin,yaw:c.yaw,y:c.y,capacity:5});things.push(h);res.push({...c,id:h.id,role:'home',localInfill:true});accesses.push({id:h.id,role:'home',points:c.access,width:c.frontWidth,threshold:c.threshold});deficits.housing--;stats.directAdded++;stats.addedHomeIds.push(h.id);}
  }
  if(deficits.housing>0){const before=things.length;runAdaptive(stats.adaptive,stationRows,fit);stats.adaptiveAdded=things.length-before;stats.addedHomeIds.push(...things.slice(before).map(h=>h.id));}
 }
 stats.finalUrbanEnvelopeM2=Math.abs(area(envelope()));stats.occupiedParcelAreaM2=res.reduce((n,r)=>n+Math.abs(area(r.parcel)),0);
 stats.baselinePreserved=JSON.stringify(things.slice(0,baseline.n))===baseline.things&&JSON.stringify(res.slice(0,baseline.n))===baseline.reservations&&JSON.stringify(accesses.slice(0,baseline.n))===baseline.accesses&&JSON.stringify(roads)===baseline.roads;
 if(!stats.baselinePreserved||stats.finalUrbanEnvelopeM2>stats.baselineUrbanEnvelopeM2+1e-4)return fail('infill_baseline_or_envelope_changed');arterialProof.infill=stats;
}
if(arterialProof){
 // Retain a local road only if actual admitted access uses it, or a used
 // child depends on it. No purposeless dead-end decorations.
 const used=new Set([roads[0].id]);for(const r of roads)if(accesses.some(a=>segments(r.points).some(([p,q])=>dp(a.points[0],p,q)<1e-5)))used.add(r.id);
 for(let i=roads.length-1;i>0;i--)if(used.has(roads[i].id))used.add(roads[i].parentRoadId);
 const kept=roads.filter(r=>used.has(r.id));arterialProof.localRoads=kept.filter(r=>r.kind!=='source_arterial').length;arterialProof.unusedLocalRoadsPruned=roads.length-kept.length;roads.splice(0,roads.length,...kept);
}
const spec={id,worldNodeId:id,worldType:'villa',seed,land:{...land,marks:[...(land.marks??[]),...roads.map(r=>({kind:'camino',materialOnly:true,w:r.width,points:r.points})),...accesses.map(a=>({kind:'camino',materialOnly:true,w:a.width,points:a.paintPoints??a.points}))]},things,people:[],spots:{},shops:{},routeExits:[],spawn:roads[0].points[0]};
let native;try{native=adaptiveRecords.size?Lugar.place(spec,{authorizeThreshold:ctx=>{const r=adaptiveRecords.get(ctx.item.id);return !!r&&r.authorized(ctx,spec,r.item,r.request,'final');}}):Lugar.place(spec);}catch(e){return fail('native_materialization',{detail:String(e.message),spec,roads,reservations:res,accesses,deficits});}
if(native.land.Y.length!==raw.Y.length||native.land.Y.some((v,i)=>v!==raw.Y[i]))return fail('terrain_mutated');if(adaptiveRecords.size){const expected=Lugar.terrain(spec.land);if(expected.tone.length!==native.land.tone.length||expected.tone.some((v,i)=>v!==native.land.tone[i])||native.adaptiveThresholdProfiles?.length!==adaptiveRecords.size||native.adaptiveThresholdProfiles.some(p=>JSON.stringify(p.rows)!==JSON.stringify(adaptiveRecords.get(p.houseId)?.proof.rows)))return fail('native_adaptive_parity');}
const nativeHomes=native.houses.filter(h=>res.find(r=>r.id===h.id)?.role==='home'),counts={targetHomes:nHomes,placedHomes:nativeHomes.length,placedServices:native.houses.length-nativeHomes.length,physicalHouses:native.houses.length,doors:native.doors.length,bedSlots:nativeHomes.reduce((n,h)=>n+h.seats.filter(s=>s.kind==='acuesta').length,0),population:0};
return {ok:deficits.housing===0&&deficits.services.length===0&&deficits.boundaries.length===0,physical:true,spec,native,roads,reservations:res,accesses,counts,deficits,rejects,...(adaptiveThresholdRecovery?{adaptiveStats,adaptiveProfiles:native.adaptiveThresholdProfiles??[]}:{}),...(arterialProof?{arterialProof}:{}),rawTerrainPreserved:true,doorAccessVerified:false};
}
return Object.freeze({generate,mandatory:Object.freeze(mandatory),version:'village-native-road-first-v1'});
});