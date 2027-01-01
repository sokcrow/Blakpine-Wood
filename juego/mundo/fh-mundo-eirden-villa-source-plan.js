/* Official Eirden node -> host-only procedural Villa demand and actual arterial
 * intake. No invented population, biome, road, geometry or settlement admission.
 * The source is opened and authenticated by the trusted host before this adapter. */
(function(root,factory){'use strict';const n=typeof module==='object'&&module.exports,api=factory(n?require('./fh-mundo-atlas-settlement-population'):root.FHMundoAtlasSettlementPopulation,n?require('./fh-mundo-bioma-exterior'):root.FHMundoBiomaExterior,n?require('../../tools/local-hex-partition-calibration.cjs'):null);if(n)module.exports=api;else root.FHMundoEirdenVillaSourcePlan=api;})(globalThis,function(P,E,Local){'use strict';
const EPS=1e-5,SCALE=4687.5,R=500/Math.sqrt(3),HEX=[[0,-R],[250,-R/2],[250,R/2],[0,R],[-250,R/2],[-250,-R/2]],pair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),edges=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]),inside=p=>edges(HEX).every(([a,b])=>cross(a,b,p)>=-EPS*D(a,b)),boundary=p=>inside(p)&&edges(HEX).some(([a,b])=>Math.abs(cross(a,b,p))/D(a,b)<=EPS),key=p=>p.map(v=>Math.round(v/EPS)).join(':'),fail=(reason,extra={})=>({ok:false,reason,internalOnly:true,admitted:false,physical:false,officialWorld:false,...extra});
function stableSeed(...parts){let n=2166136261;for(const c of JSON.stringify(parts)){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return n>>>0;}
function arterial(fragments,nodeLocal){
 if(!Array.isArray(fragments)||!pair(nodeLocal)||!inside(nodeLocal))return fail('arterial_input');
 const nodes=new Map(),segs=new Map();
 function node(p){const k=key(p),old=nodes.get(k);if(old){if(D(old.point,p)>EPS)return null;return old;}const v={key:k,point:p.slice(),edgeIds:new Set(),aliases:new Set()};nodes.set(k,v);return v;}
 for(const f of fragments){if(typeof f.id!=='string'||typeof f.sourceId!=='string'||!Number.isFinite(f.width)||f.width<=0||f.widthBasis!=='design_class_not_atlas_measurement'||!Array.isArray(f.pointsLocal)||f.pointsLocal.length<2||f.pointsLocal.some(p=>!pair(p)||!inside(p)))return fail('arterial_fragment');
 for(let i=1;i<f.pointsLocal.length;i++){const a=node(f.pointsLocal[i-1]),b=node(f.pointsLocal[i]);if(!a||!b||a===b||D(a.point,b.point)<EPS)return fail('arterial_segment');const k=[a.key,b.key].sort().join('|'),old=segs.get(k);if(old){old.aliases.add(f.sourceId);old.fragmentIds.add(f.id);old.width=Math.max(old.width,f.width);}else segs.set(k,{id:k,a:a.point,b:b.point,width:f.width,aliases:new Set([f.sourceId]),fragmentIds:new Set([f.id])});a.edgeIds.add(k);b.edgeIds.add(k);a.aliases.add(f.sourceId);b.aliases.add(f.sourceId);}
 }
 const terminals=[...nodes.values()].filter(n=>D(n.point,nodeLocal)<=EPS),entries=[...nodes.values()].filter(n=>boundary(n.point)),roads=[...segs.values()].map(s=>({id:s.id,points:[s.a.slice(),s.b.slice()],width:s.width,sourceIds:[...s.aliases].sort(),fragmentIds:[...s.fragmentIds].sort(),widthBasis:'design_class_max_for_exact_shared_segment'}));
 // Connected actual route graph, preserving original endpoints. A source node
 // may occur in the interior of an atlas segment; that case requires exact split.
 if(!roads.length)return {ok:true,roads,entries:[],anchors:[],sourceTerminal:null,reason:'source_road_missing',arterialReady:false};
 if(terminals.length!==1)return {ok:true,roads,entries:entries.map(e=>e.point),anchors:[],sourceTerminal:null,reason:'source_settlement_endpoint_unresolved',arterialReady:false};
 const terminal=terminals[0],reached=new Set([terminal.key]),todo=[terminal];for(let i=0;i<todo.length;i++)for(const id of todo[i].edgeIds){const s=segs.get(id),other=key(s.a)===todo[i].key?key(s.b):key(s.a);if(!reached.has(other)){reached.add(other);todo.push(nodes.get(other));}}
 const connected=entries.filter(e=>reached.has(e.key)),anchors=connected.map(e=>({id:'regional:'+e.key,point:e.point.slice(),kind:'regional_entry',exitAuthority:'source_boundary_only_not_gameplay_exit'}));
 if(connected.length===1&&!boundary(terminal.point))anchors.push({id:'internal:'+terminal.key,point:terminal.point.slice(),kind:'settlement_terminal',exitAuthority:false});
 return {ok:true,roads,entries:connected.map(e=>e.point.slice()),anchors,sourceTerminal:terminal.point.slice(),sourceTerminalKind:'official_settlement_node_not_materialized_plaza',singleEntrance:connected.length===1,arterialReady:connected.length>=1&&anchors.length>=2,reason:connected.length===0?'source_entry_unresolved':connected.length===1&&anchors.length!==2?'source_internal_terminal_unresolved':null,physicalCertified:false,regionalExitCount:connected.length,localBranchPolicy:'separate_native_local_branches_after_site_admission'};
}
async function prepare({worldMap,siteId,source,calibration,authorize,signal}={},deps={}){
 try{
 const C=deps.Local??Local;if(!C?.locate||!P?.classify||!P?.compose||!E?.classifyClimate||worldMap?.meta?.id!=='eirden'||worldMap.meta.version!==1||!Array.isArray(worldMap.nodes)||typeof siteId!=='string'||!source||source.ref?.worldId!=='eirden'||source.ref.internalOnly!==true||typeof source.prepare!=='function'||typeof authorize!=='function')return fail('official_input');
 const ns=worldMap.nodes.filter(n=>n.id===siteId),node=ns[0];if(ns.length!==1||!Number.isFinite(node.x)||!Number.isFinite(node.y))return fail('official_node');
 const host=(phase,extra={})=>authorize(Object.freeze({phase,worldMap,node,source,sourceRef:source.ref,...extra}));
 if(await host('settlement')!==true)return fail('host_denied');const policy=P.classify(node);
 if(!policy.ok||policy.policyKind!=='Village'||policy.status!=='demand_only'||policy.officialPopulation===null||policy.populationProvenance!=='official')return fail('official_villa_population_required',{policy});
 const point=[(node.x-80)*SCALE,(node.y-72)*SCALE],local=C.locate(calibration,{worldId:'eirden',atlasVersion:'1',partitionVersion:calibration.partitionVersion,calibrationId:calibration.calibrationId,x:point[0],z:point[1]}),composition=P.compose({hexId:local.localHexId,sites:[node]});if(!composition.ok)return fail('composition',{policy});
 const seed=stableSeed(source.ref.sourceSha256,local.localHexId,node.id),prepared=await source.prepare({localCell:local,signal,authorize:selection=>selection.localHexId===local.localHexId&&selection.localCalibrationId===local.calibrationId&&selection.internalOnly===true&&host('source',{localCell:local,selection})});
 if(!prepared.ok)return fail('source:'+prepared.reason,{policy,composition,seed});
 const center=[local.x,local.z],nodeLocal=point.map((v,i)=>v-center[i]);if(prepared.selection.localHexId!==local.localHexId||prepared.selection.center.some((v,i)=>v!==center[i]))return fail('prepared_identity',{policy,composition,seed});
 const plan=arterial(prepared.roadFragments,nodeLocal);if(!plan.ok)return fail(plan.reason,{policy,composition,seed});
 const climate=prepared.climateProxy?E.classifyClimate(prepared.climateProxy):null;let reason=null;
 if(prepared.water?.requiresNativeWater)reason='source_requires_native_water';
 else if(!prepared.relief)reason=prepared.reason??'unsupported_native_relief';
 else if(!prepared.readyForDryGrid||prepared.sourceBiome?.grid!=='pradera'||climate?.dominant!=='pradera')reason='native_full_owner_export_relief_pending';
 else if(!plan.arterialReady)reason=plan.reason??'source_road_missing';
 else reason='native_existing_arterial_intake_pending';
 return {ok:true,scope:'official_villa_source_plan_only',reason,internalOnly:true,admitted:false,physical:false,officialWorld:false,policy,composition,seed,localCell:local,officialNode:{id:node.id,name:node.name,type:node.type,category:node.category??null,population:node.population,pointWorld:point,pointLocal:nodeLocal},sourcePlan:{reason:prepared.reason,sourceBiome:prepared.sourceBiome,sourceCell:prepared.sourceCell,climateProxy:prepared.climateProxy,climateKind:climate?.dominant??null,water:prepared.water,roadFragments:prepared.roadFragments,arterial:plan,relief:prepared.relief,readyForDryGrid:prepared.readyForDryGrid},demand:{population:policy.officialPopulation,homes:policy.demand.homes,services:[...policy.demand.requiredServiceRoles]},generatorCalled:false,geometryCertified:false,officialAtlasMutation:false};
 }catch(e){return fail(String(e.message));}
}
return Object.freeze({prepare,arterial});
});