/* Eirden dry rural ruin rehearsal. Only trusted host may request this proof;
 * not a hidden-site outcome, discovery, dungeon, loot or world-save operation. */
(function(root,factory){'use strict';const n=typeof module==='object'&&module.exports,api=factory(n?require('./fh-mundo-hex-local-calibration'):root.FHMundoHexLocalCalibration,n?require('./fh-mundo-hex-owner-grid-native'):root.FHMundoHexOwnerGridNative,n?require('./fh-mundo-atlas-ecology-policy'):root.FHMundoAtlasEcologyPolicy,n?require('./fh-mundo-ruinas-procedural-native'):root.FHMundoRuinasProceduralNative,n?require('./fh-mundo-lugar'):root.FHMundoLugar);if(n)module.exports=api;else root.FHMundoEirdenRuinNative=api;})(globalThis,function(Local,Grid,Ec,R,L){'use strict';
const fail=reason=>({ok:false,reason,internalOnly:true,officialWorld:false,admitted:false}),pair=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),same=(a,b)=>a.length===b.length&&a.every((v,i)=>Object.is(v,b[i])),D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),segment=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],n=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/n));return D(p,[a[0]+dx*t,a[1]+dz*t]);},inside=(p,poly)=>poly.every((a,i)=>{const b=poly[(i+1)%poly.length];return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>=-1e-7;});
const worldBoxToLocal=(b,c)=>[b[0]-c[0],b[1]-c[1],b[2]-c[0],b[3]-c[1]];

const provenance=new WeakMap(),windowSources=new WeakMap(),freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const y of Object.values(x))freeze(y);Object.freeze(x);}return x;},copy=x=>structuredClone(x);
function landRecipe(land){const relief=land.regionalRelief;return freeze({...copy({...land,regionalRelief:undefined}),regionalRelief:{...copy({...relief,sampleHeightMetric:undefined}),sampleHeightMetric:relief.sampleHeightMetric}});}
function shape(s){return Object.fromEntries(Object.keys(s).filter(k=>k!=='seen').sort().map(k=>[k,s[k]]));}
function nativeGeometry(native,things,polygon){
 if(!native||!Array.isArray(native.groups)||!(native.space?.all instanceof Set)||native.groups.length!==things.length||!eq(native.spec.things,things)||native.houses.length||native.doors.length||native.seats.length)return null;
 const solidRefs=native.groups.flatMap(g=>g.list),set=new Set(solidRefs);if(set.size!==solidRefs.length||set.size!==native.space.all.size||solidRefs.some(s=>!native.space.all.has(s))||new Set(things.map(t=>t.id)).size!==things.length)return null;
 const groups=native.groups.map((g,i)=>{const t=things[i];if(g.id!==t.kind+i||g.house||!['muralla','altar'].includes(t.kind)||!Array.isArray(g.list)||!g.list.length)throw Error('ruin native group');for(const s of g.list)if(!Array.isArray(s.faces)||s.faces.some(f=>f.some(p=>!inside([p[0],p[2]],polygon))))throw Error('ruin native footprint');return {groupId:g.id,sourceId:t.id,solidCount:g.list.length,solids:g.list.map(shape)};});
 if(new Set(groups.map(g=>g.groupId)).size!==groups.length)return null;
 return {groups,shapeJSON:JSON.stringify(groups),solidCount:solidRefs.length};
}
const rowSignature=t=>JSON.stringify({owner:t.owner,localCenter:t.localCenter,polygon:t.polygon,roadFragments:t.roadFragments,reservations:t.reservations,landSpec:t.landSpec});
function capture(candidate){
 const {grid,native,owner,spec}=candidate,things=copy(spec.things),geometry=nativeGeometry(native,things,owner.polygon);if(!geometry)throw Error('native ruin geometry identity');
 const tiles=grid.tiles.map(t=>{const cap=Grid.terrainFor(t.terrainOnly);if(!cap.ok||cap.land!==t.land||cap.landSpec!==t.landSpec||cap.ownerId!==t.owner.id)throw Error('native owner source capability');return {tile:t,cap:t.terrainOnly,land:t.land,landSpec:t.landSpec,sampler:t.landSpec.regionalRelief.sampleHeightMetric,signature:rowSignature(t)};});
 const selected=tiles.find(t=>t.tile.owner.id===candidate.ownerId);if(!selected||tiles.length!==20||!same(selected.land.Y,native.land.Y)||selected.land.n!==native.land.n)throw Error('native ruin owner');
 const record={candidate,grid,tiles,selected,geometryJSON:geometry.shapeJSON,solidCount:geometry.solidCount,nativeY:native.land.Y.slice(),nativeTone:native.land.tone.slice(),specIdentity:spec,landRecipe:landRecipe(spec.land),things:freeze(things),sourceSignature:JSON.stringify({sourceSelection:candidate.sourceSelection,sourceCell:candidate.sourceCell,sourceRoadId:candidate.sourceRoadId,coincidentRoadIds:candidate.coincidentRoadIds,ownerId:candidate.ownerId,owner:candidate.owner,road:candidate.road,ruin:candidate.ruin,routeWorld:candidate.routeWorld,reservedWorld:candidate.reservedWorld,proof:candidate.proof}),gridSignature:JSON.stringify({ref:grid.ref,cell:grid.cell,ownerCount:grid.ownerCount,coverageM2:grid.coverageM2,seamVertices:grid.seamVertices}),sampler:spec.land.regionalRelief.sampleHeightMetric,revoked:false};
 const metadata=freeze({kind:'RuinWindowSource-v1',ownerId:candidate.ownerId,localHexId:grid.ref.localHexId,sourceSha256:candidate.sourceSelection.sourceSha256,manifestSha256:candidate.sourceSelection.manifestSha256,sourceRoadId:candidate.sourceRoadId,coincidentRoadIds:copy(candidate.coincidentRoadIds),ruinId:candidate.ruin.id,ruinKind:candidate.ruin.kind,ownerCount:20,solidCount:geometry.solidCount,groupIds:geometry.groups.map(g=>({groupId:g.groupId,sourceId:g.sourceId,solidCount:g.solidCount})),discovery:false,loot:false,actualDungeon:false,officialWorld:false,internalOnly:true,explicitRuinProbe:true});
 record.metadata=metadata;return record;
}
function valid(record){
 if(!record||record.revoked)return false;
 try{
 const c=record.candidate,g=record.grid,n=c.native,geometry=nativeGeometry(n,record.things,c.owner.polygon);
 if(c.grid!==g||c.spec!==record.specIdentity||n.spec!==c.spec||c.spec.land.regionalRelief.sampleHeightMetric!==record.sampler||!eq(c.spec.land,record.landRecipe)||!eq(c.spec.things,record.things)||JSON.stringify({sourceSelection:c.sourceSelection,sourceCell:c.sourceCell,sourceRoadId:c.sourceRoadId,coincidentRoadIds:c.coincidentRoadIds,ownerId:c.ownerId,owner:c.owner,road:c.road,ruin:c.ruin,routeWorld:c.routeWorld,reservedWorld:c.reservedWorld,proof:c.proof})!==record.sourceSignature||JSON.stringify({ref:g.ref,cell:g.cell,ownerCount:g.ownerCount,coverageM2:g.coverageM2,seamVertices:g.seamVertices})!==record.gridSignature||!geometry||geometry.shapeJSON!==record.geometryJSON||!same(n.land.Y,record.nativeY)||!same(n.land.tone,record.nativeTone)||g.tiles.length!==20)throw Error('ruin evidence changed');
 for(let i=0;i<20;i++){const v=record.tiles[i],t=g.tiles[i],cap=Grid.terrainFor(v.cap);if(t!==v.tile||t.terrainOnly!==v.cap||t.land!==v.land||t.landSpec!==v.landSpec||t.landSpec.regionalRelief.sampleHeightMetric!==v.sampler||!cap.ok||cap.land!==v.land||cap.landSpec!==v.landSpec||rowSignature(t)!==v.signature)throw Error('owner source changed');}
 const selected=record.selected.land,k=selected.n;if(!same(record.nativeY,selected.Y)||record.nativeTone.some((v,i)=>(i%k===0||i%k===k-1||i<k||i>=k*(k-1))&&v!==selected.tone[i]))throw Error('ruin seam changed');
 return true;
 }catch(_){record.revoked=true;return false;}
}
function mintWindowSource({candidate,ownerId,authorize}={}){
 const r=provenance.get(candidate);if(!r||ownerId!==r.metadata.ownerId||typeof authorize!=='function'||!valid(r))return fail('ruin_window_source_authority');
 if(authorize(Object.freeze({phase:'mint_ruin_window_source',candidate,metadata:r.metadata}))!==true||!valid(r))return fail('ruin_window_source_denied');
 const ticket=Object.freeze({...r.metadata});windowSources.set(ticket,r);return ticket;
}
function readWindowSource(ticket,{ownerId,authorize}={}){
 const r=windowSources.get(ticket);if(!r||ownerId!==r.metadata.ownerId||typeof authorize!=='function'||!valid(r))return fail('ruin_window_source_authority');
 if(authorize(Object.freeze({phase:'admit_ruin_window_source',ticket,metadata:r.metadata}))!==true||!valid(r))return fail('ruin_window_source_denied');
 const rows=r.tiles.map(v=>{const t=v.tile,isRuin=t.owner.id===ownerId;return Object.freeze({id:t.owner.id,center:freeze(copy(t.owner.center)),localCenter:freeze(copy(t.localCenter)),polygon:freeze(copy(t.owner.ownership[0].polygon)),landSpec:isRuin?r.landRecipe:landRecipe(t.landSpec),Y:(isRuin?r.nativeY:t.land.Y).slice(),tone:(isRuin?r.nativeTone:t.land.tone).slice(),things:isRuin?r.things:Object.freeze([]),ruinOwner:isRuin});});
 let seams=0;for(const a of rows)for(const b of rows){const dx=b.localCenter[0]-a.localCenter[0],dz=b.localCenter[1]-a.localCenter[1];if(dx===128&&dz===0||dz===128&&dx===0)for(let k=0;k<129;k++){const i=dx===128?k*129+128:128*129+k,j=dx===128?k*129:k;if(!Object.is(a.Y[i],b.Y[j])||a.tone[i]!==b.tone[j])return fail('ruin_window_seam');seams++;}}
 if(seams!==3999||rows.filter(t=>t.ruinOwner).length!==1)return fail('ruin_window_coverage');
 return Object.freeze({ok:true,internalOnly:true,officialWorld:false,admitted:false,ref:freeze(copy(r.grid.ref)),cell:freeze(copy(r.grid.cell)),metadata:r.metadata,rows:Object.freeze(rows),seams,coverageM2:r.grid.coverageM2,sourceRoad:freeze(copy(r.candidate.road)),routeWorld:freeze(copy(r.candidate.routeWorld)),ruinReservationWorld:freeze(copy(r.candidate.reservedWorld)),geometryJSON:r.geometryJSON});
}
function verifyWindowNative(ticket,{ownerId,native}={}){
 const r=windowSources.get(ticket);if(!r||ownerId!==r.metadata.ownerId||!valid(r))return false;
 try{const g=nativeGeometry(native,r.things,r.candidate.owner.polygon);return !!g&&g.shapeJSON===r.geometryJSON&&same(native.land.Y,r.nativeY)&&same(native.land.tone,r.nativeTone)&&native.spec.land.regionalRelief.sampleHeightMetric===r.sampler&&eq(native.spec.land,r.landRecipe);}catch(_){return false;}
}
function generate({LocalCalibration=Local,calibration,localCell,source,seed,ruinSeed,officialRefs,reservations=[],authorize}={}){
 if(!LocalCalibration?.center||!Grid?.generate||!Ec?.resolve||!R?.generate||!L?.place||typeof authorize!=='function'||!Number.isSafeInteger(seed)||!Number.isSafeInteger(ruinSeed)||!Array.isArray(officialRefs)||officialRefs.length||!Array.isArray(reservations)||reservations.some(r=>typeof r.id!=='string'||!Array.isArray(r.boundsWorld)||r.boundsWorld.length!==4||!r.boundsWorld.every(Number.isFinite)||r.boundsWorld[0]>=r.boundsWorld[2]||r.boundsWorld[1]>=r.boundsWorld[3]))return fail('explicit_unpopulated_ruin_probe_required');
 try{
 const cell=LocalCalibration.center(calibration,localCell.q,localCell.r),center=[cell.x,cell.z];
 if(!eq(cell,localCell)||cell.worldId!=='eirden'||cell.atlasVersion!=='1'||calibration.orientationRad!==0||!eq(calibration.originMetric,[0,0])||!calibration.proposalOnly||!source?.ok||!source.internalOnly||source.officialWorld!==false||source.admitted!==false||source.selection?.worldId!=='eirden'||source.selection.localHexId!==cell.localHexId||source.selection.localCalibrationId!==cell.calibrationId||!eq(source.selection.center,center)||!source.readyForDryGrid||source.water?.requiresNativeWater!==false||source.water?.rasterWet!==false||source.relief?.biome!=='pradera'||!eq(source.relief.originMetric,center)||typeof source.relief.sampleHeightMetric!=='function'||!Array.isArray(source.roadFragments)||!source.roadFragments.length||source.roadFragments.some(r=>typeof r.sourceId!=='string'||r.widthBasis!=='design_class_not_atlas_measurement'||!Array.isArray(r.pointsWorld)||r.pointsWorld.length<2||!r.pointsWorld.every(pair)))return fail('verified_eirden_dry_pradera_required');
 const permit=(phase,detail)=>authorize(Object.freeze({phase,detail,localCell,source,seed,ruinSeed,officialRefs,reservations,officialWorld:false,explicitRuinProbe:true}))===true;
 if(!permit('ruin_probe',source.selection))return fail('host_probe_denied');
 const ecology=Ec.resolve({source,authorize:fact=>permit('source_ecology',fact)});if(!ecology.ok||!ecology.gridEligible||ecology.terrainMode!=='pradera')return fail('native_pradera_policy_required');
 const roads=source.roadFragments.map(({id,width,pointsWorld})=>({id,width,pointsWorld})),grid=Grid.generate({calibration,q:cell.q,r:cell.r,authorize:ref=>permit('owner_grid',ref),seed,climate:ecology.climate,datumElevationM:source.relief.datumElevationM,sampleHeightMetric:source.relief.sampleHeightMetric,roads,terrainMode:'pradera'},{Local:LocalCalibration});
 if(!grid.ok)return fail('native_owner_grid:'+grid.reason);
 // Preserve full declared paint path; use clipped fragments only to rank/support the actual owner location.
 const candidates=grid.tiles.flatMap(t=>t.roadFragments.map(f=>({t,f}))).filter(({f})=>f.lengthM>12).sort((a,b)=>Math.abs(b.f.lengthM-a.f.lengthM)>1e-5?b.f.lengthM-a.f.lengthM:b.f.width-a.f.width||a.t.owner.id.localeCompare(b.t.owner.id)||a.f.id.localeCompare(b.f.id));
 let probes=0;const attempted=new Set();
 for(const {t,f} of candidates){
  const key=t.owner.id+'|'+f.sourceRoadId;if(attempted.has(key))continue;attempted.add(key);if(++probes>24)break;
  const cap=Grid.terrainFor(t.terrainOnly),sourceRoad=source.roadFragments.find(r=>r.id===f.sourceRoadId),localPoints=sourceRoad?.pointsWorld.map(p=>grid.toLocal(t.owner.id,p));if(!cap.ok||cap.land!==t.land||cap.landSpec!==t.landSpec||!sourceRoad||!localPoints)return fail('native_terrain_authority');
  const road={id:sourceRoad.id,width:sourceRoad.width,points:localPoints},owner={id:t.owner.id,polygon:t.owner.ownership[0].polygon.map(p=>grid.toLocal(t.owner.id,p))},spec={id:t.owner.id+':explicit-ruin-probe',land:t.landSpec,things:[],people:[],spots:{},shops:{},routeExits:[],spawn:[0,0]};
  if(!spec.land.marks.some(m=>m.kind==='camino'&&m.materialOnly&&m.w===road.width&&eq(m.points,road.points)))return fail('authentic_paint_route_missing');
  const rsv=reservations.map(r=>({id:r.id,bounds:worldBoxToLocal(r.boundsWorld,t.owner.center)}));
  // Coextensive route IDs can share a single road; use its widest actual corridor.
  const fragments=t.roadFragments.filter(a=>a.sourceRoadId===f.sourceRoadId),sameSegment=(a,b)=>D(a[0],b[0])<1e-5&&D(a[1],b[1])<1e-5||D(a[0],b[1])<1e-5&&D(a[1],b[0])<1e-5,coincident=t.roadFragments.filter(a=>a.sourceRoadId!==f.sourceRoadId&&fragments.some(b=>sameSegment(a.pointsLocal,b.pointsLocal)));if(coincident.some(a=>a.width>road.width))continue;
  // Other real roads retain their width; conservative bounded segments protect against accidental occupation.
  for(const other of t.roadFragments.filter(a=>a.sourceRoadId!==f.sourceRoadId&&!coincident.includes(a))){const [a,b]=other.pointsLocal,n=Math.max(1,Math.ceil(D(a,b)/3)),w=other.width/2+.3;for(let i=0;i<n;i++){const p=a.map((v,k)=>v+(b[k]-v)*i/n),q=a.map((v,k)=>v+(b[k]-v)*(i+1)/n);rsv.push({id:other.id+':'+i,bounds:[Math.min(p[0],q[0])-w,Math.min(p[1],q[1])-w,Math.max(p[0],q[0])+w,Math.max(p[1],q[1])+w]});}}
  if(!permit('owner_ruin_candidate',Object.freeze({ownerId:owner.id,roadId:road.id,sourceRoadId:sourceRoad.sourceId,capability:t.terrainOnly})))continue;
  const ruin=R.generate({seed:ruinSeed,spec,terrain:t.land,owner,road,reservations:rsv,biome:'pradera'});if(!ruin.ok)continue;
  const anchor=ruin.trail[0];if(!fragments.some(a=>segment(anchor,...a.pointsLocal)<1e-5)||ruin.trail.some(p=>!inside(p,owner.polygon))||ruin.dungeonEntrance.configured!==false||ruin.dungeonEntrance.sealed!==true)continue;
  const candidate={...spec,land:{...spec.land,marks:[...spec.land.marks,...ruin.marks]},things:[...ruin.things]},native=L.place(candidate);
  if(!same(native.land.Y,t.land.Y))return fail('native_ruin_altered_height');const n=t.land.n;if(native.land.n!==n||native.land.tone.some((v,i)=>(i%n===0||i%n===n-1||i<n||i>=n*(n-1))&&v!==t.land.tone[i]))continue;if(native.groups.length!==ruin.things.length||!native.space.all.size||!native.land.tone.some((v,i)=>v!==t.land.tone[i]))continue;
  const mesh=new Set([...native.space.all,...native.groups.flatMap(g=>g.list)]);
  if([...mesh].some(m=>!Array.isArray(m.faces)||m.faces.some(face=>face.some(v=>!inside([v[0],v[2]],owner.polygon)))))continue;
  const routeWorld=ruin.trail.map(p=>grid.toWorld(owner.id,p)),reservedWorld=ruin.reservations.map(r=>({id:r.id,boundsWorld:r.bounds.map((v,i)=>v+t.owner.center[i%2])}));
  if(!permit('ruin_geometry_ready',Object.freeze({ownerId:owner.id,sourceRoadId:sourceRoad.sourceId,ruinId:ruin.id,routeWorld})))return fail('host_geometry_denied');
  const result=Object.freeze({ok:true,internalOnly:true,officialWorld:false,admitted:false,explicitRuinProbe:true,discovery:false,officialProbabilitySelected:false,actualDungeon:false,loot:false,sourceCell:source.sourceCell,sourceSelection:source.selection,sourceRoadId:sourceRoad.sourceId,coincidentRoadIds:[...new Set(coincident.map(r=>source.roadFragments.find(s=>s.id===r.sourceRoadId)?.sourceId))],ownerId:owner.id,grid,owner,road,ruin,spec:candidate,native,routeWorld,reservedWorld,proof:Object.freeze({ownerCount:grid.ownerCount,seams:grid.seamVertices,probes,solidCount:mesh.size,heightUnchanged:true,edgeToneUnchanged:true,paintOnlyTrail:true,footprintInsideOwner:true,sourceRoadAnchor:true})});
  provenance.set(result,capture(result));return result;
 }
 return fail('no_safe_real_road_ruin_site');
 }catch(e){return fail('native_eirden_ruin:'+String(e.message));}
}
return Object.freeze({generate,mintWindowSource,readWindowSource,verifyWindowNative});
});