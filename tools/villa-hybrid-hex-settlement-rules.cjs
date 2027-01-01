'use strict';
// Pure official population and HEX metadata. No atlas relabeling, placement or runtime.
const assert=require('node:assert/strict');
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
const TABLE=freeze([
 {id:'Hamlet',minPopulation:50,maxPopulationExclusive:200,approxHouses:[10,40],urbanHectares:[.5,2],commerce:{goldPO:{approx:25},availability:'produccion basica'},features:{basicProduction:true,largeGuilds:false,university:false,fixedGarrison:false}},
 {id:'Village',minPopulation:200,maxPopulationExclusive:900,approxHouses:[40,180],urbanHectares:[2,5],commerce:{goldPO:{range:[100,200]},availability:'autosuficiencia y excedente'},features:{selfSufficient:true,surplus:true,tributeInKind:true,partialMilitia:true,continuousStoneWall:false,largeGuilds:false,university:false,fixedGarrison:false}},
 {id:'Town',minPopulation:900,maxPopulationExclusive:5000,approxHouses:[180,1000],urbanHectares:[6,25],commerce:{goldPO:{approx:1000},availability:'mercado fijo'},features:{fixedMarket:true,council:true,professionalGuard:true}},
 {id:'City',minPopulation:5000,maxPopulationExclusive:25000,approxHouses:[1000,5000],urbanHectares:[30,150],commerce:{availability:'especializado; magia poco comun'},features:{districts:true,walls:true,factions:true}},
 {id:'Metropolis',minPopulation:25000,maxPopulationExclusive:null,approxHouses:[5000,null],urbanHectares:[150,null],commerce:{availability:'bienes mundanos y rarezas por encargo'},features:{}}
]);
const VILLAGE_REQUIRED=freeze([
 {role:'posada',min:1,max:1},
 {role:'almacen_general_comercial',min:1,max:1,distinctFrom:'granero_tributo'},
 {role:'herreria',min:1,max:1},
 {role:'templo_pequeno',min:1,max:1},
 {role:'granero_tributo',min:1,max:2,distinctFrom:'almacen_general_comercial'},
 {role:'casa_jefe_o_salon_comunal',min:1,max:1,alternatives:['casa_jefe','salon_comunal']}
]);
const HEX=freeze({flatToFlatM:500,apothemM:250,circumradiusM:500/Math.sqrt(3),areaM2:Math.sqrt(3)/2*500**2,areaHa:Math.sqrt(3)/2*500**2/10000,nominalBands:[{id:'urban',fromM:0,toM:100},{id:'agricultural',fromM:100,toM:190},{id:'wild',fromM:190,to:'actual_hex_boundary'}],bandsAreFunctionalNotRigid:true,terrainAndRoutesTakePrecedence:true});
const DEFAULT=freeze({population:400,urbanHectares:2.9,organicForm:true});
const POI=freeze({preferredLocation:'exterior_hacia_frontera',rumorRequiresRealFact:true,rumorAutoDiscovers:false,rumorAutoLoads:false,knownMetadataDistinctFromDiscoveryAndEntry:true});
function classify(population){
 if(!Number.isSafeInteger(population)||population<0)return freeze({ok:false,reason:'invalid_population'});
 if(population<50)return freeze({ok:false,reason:'category_below_50_undefined',population});
 const type=TABLE.find(t=>population>=t.minPopulation&&(t.maxPopulationExclusive===null||population<t.maxPopulationExclusive));const houses=Math.round(population/5);
 return freeze({ok:true,population,category:type.id,houses,urbanHectaresRange:type.urbanHectares,urbanHectaresTarget:population===DEFAULT.population?DEFAULT.urbanHectares:null,organicForm:true,commerce:type.commerce,features:type.features,requiredBuildings:type.id==='Village'?VILLAGE_REQUIRED:null,hex:HEX,poi:POI});
}
function defaultVillage(){return classify(DEFAULT.population);}
const pt=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e7);
const EPS=1e-7,edges=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function dp(p,a,b){const l=(b[0]-a[0])**2+(b[1]-a[1])**2,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/l)):0;return Math.hypot(p[0]-a[0]-t*(b[0]-a[0]),p[1]-a[1]-t*(b[1]-a[1]));}
function touch(a,b,c,d){return cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0||dp(a,c,d)<=EPS||dp(b,c,d)<=EPS||dp(c,a,b)<=EPS||dp(d,a,b)<=EPS;}
function area(p){return Math.abs(edges(p).reduce((n,[a,b])=>n+a[0]*b[1]-a[1]*b[0],0)/2);}
function validPoly(p){if(!Array.isArray(p)||p.length<3||p.length>256||!p.every(pt)||area(p)<=EPS)return false;const e=edges(p);for(let i=0;i<e.length;i++){if(Math.hypot(e[i][0][0]-e[i][1][0],e[i][0][1]-e[i][1][1])<=EPS)return false;for(let j=i+2;j<e.length;j++)if(!(i===0&&j===e.length-1)&&touch(...e[i],...e[j]))return false;}return true;}
function inside(p,poly){let b=false;for(const [a,c] of edges(poly)){if(dp(p,a,c)<=EPS)return true;if((a[1]>p[1])!==(c[1]>p[1])&&p[0]<(c[0]-a[0])*(p[1]-a[1])/(c[1]-a[1])+a[0])b=!b;}return b;}
function overlaps(a,b){return a.some(p=>inside(p,b))||b.some(p=>inside(p,a))||edges(a).some(x=>edges(b).some(y=>touch(...x,...y)));}
function hexOK(p){if(!validPoly(p)||p.length!==6||Math.abs(area(p)-HEX.areaM2)>.01)return false;const l=HEX.circumradiusM,c=[p.reduce((n,x)=>n+x[0],0)/6,p.reduce((n,x)=>n+x[1],0)/6];return p.every(x=>Math.abs(Math.hypot(x[0]-c[0],x[1]-c[1])-l)<1e-4)&&edges(p).every(([a,b])=>Math.abs(Math.hypot(a[0]-b[0],a[1]-b[1])-l)<1e-4);}
const validId=id=>typeof id==='string'&&id.length>0;
const invalid=(reason,detail=null)=>freeze({ok:false,reason,detail,physicalCertified:false});
function validateHexSettlements({hexId,sites,routes=[],externalIds=[],geometry}={}){
 if(!validId(hexId)||!Array.isArray(sites)||!Array.isArray(routes)||!Array.isArray(externalIds)||externalIds.some(id=>!validId(id)))return invalid('invalid_hex_metadata');
 const ids=new Set(),results=[];for(const s of sites){
  if(!s||!validId(s.id)||ids.has(s.id))return invalid('duplicate_or_invalid_site_id',s?.id);ids.add(s.id);
  if(s.connectionIds!==undefined&&(!Array.isArray(s.connectionIds)||s.connectionIds.some(id=>!validId(id))||new Set(s.connectionIds).size!==s.connectionIds.length))return invalid('invalid_connection_ids',s.id);
  const dem=classify(s.population);if(!dem.ok)return invalid(dem.reason,s.id);
  const own=k=>Object.hasOwn(s,k),official=s.origin==='preexisting'||s.origin!=='generated'&&['name','category','type','sourceName','sourceType','sourceCategory','position','routes','houses'].some(own);
  const source={};if(official){try{for(const k of ['name','type','category','sourceName','sourceType','sourceCategory','position','routes','houses'])if(own(k))source[k]=structuredClone(s[k]);}catch{return invalid('invalid_official_metadata',s.id);}
   if(!own('sourceName')&&own('name'))source.sourceName=structuredClone(s.name);if(!own('sourceType')&&own('type'))source.sourceType=structuredClone(s.type);if(!own('sourceCategory')&&own('category'))source.sourceCategory=structuredClone(s.category);
   if(own('houses')&&(!Number.isSafeInteger(s.houses)||s.houses<0))return invalid('invalid_official_housing',s.id);}
  const label=official?(own('category')?source.category:own('sourceCategory')?source.sourceCategory:null):dem.category,houseCount=official&&own('houses')?s.houses:dem.houses,discrepancies=[];
  if(official&&label!==null&&label!==dem.category)discrepancies.push({field:'category',source:label,policy:dem.category});
  if(official&&own('sourceCategory')&&source.sourceCategory!==label&&source.sourceCategory!==dem.category)discrepancies.push({field:'sourceCategory',source:source.sourceCategory,policy:dem.category});
  if(official&&houseCount!==dem.houses)discrepancies.push({field:'houses',source:houseCount,policy:dem.houses});
  results.push({...source,id:s.id,category:label,policyKind:dem.category,population:s.population,houses:houseCount,policyHouses:dem.houses,origin:s.origin??(official?'preexisting':'unspecified'),connectionIds:[...(s.connectionIds??[])],knownMetadata:s.knownMetadata===true,discovered:s.discovered===true,policyDiscrepancies:discrepancies});
 }
 const ext=new Set(externalIds);if(ext.size!==externalIds.length||externalIds.some(id=>ids.has(id)))return invalid('invalid_external_nodes');
 const rm=new Map();for(const r of routes){if(!r||!validId(r.id)||rm.has(r.id)||r.from===r.to||![r.from,r.to].every(id=>ids.has(id)||ext.has(id))||![r.from,r.to].some(id=>ids.has(id)))return invalid('invalid_route_reference',r?.id);rm.set(r.id,r);}
 for(const s of results)for(const rid of s.connectionIds){const r=rm.get(rid);if(!r||r.from!==s.id&&r.to!==s.id)return invalid('invalid_route_endpoint',{site:s.id,rid});}
 for(const r of rm.values())for(const id of [r.from,r.to])if(ids.has(id)&&!results.find(s=>s.id===id).connectionIds.includes(r.id))return invalid('missing_reciprocal_local_route',{site:id,rid:r.id});
 const totals=results.reduce((a,s)=>({population:a.population+s.population,houses:a.houses+s.houses}),{population:0,houses:0});if(!Number.isSafeInteger(totals.population)||!Number.isSafeInteger(totals.houses))return invalid('invalid_aggregate_size');
 const policyDiscrepancies=results.filter(s=>s.policyDiscrepancies.length).map(s=>({id:s.id,discrepancies:s.policyDiscrepancies})),response={ok:true,hexId,sites:results,routes:structuredClone(routes),totals,siteCount:results.length,physicalCertified:false,oneCategoryPerHex:false,internalOnly:true,policyDiscrepancies};
 if(geometry===undefined)return freeze({...response,status:'metadata_only',geometryConsistencyChecked:false});if(policyDiscrepancies.length)return invalid('official_policy_discrepancy_requires_resolution',policyDiscrepancies);
 if(!geometry||!validId(geometry.certificationRef)||!hexOK(geometry.hexBoundary)||!Number.isFinite(geometry.usableAreaM2)||geometry.usableAreaM2<0||geometry.usableAreaM2>HEX.areaM2+EPS||!Array.isArray(geometry.siteFootprints)||geometry.siteFootprints.length!==sites.length||!Array.isArray(geometry.reservations))return invalid('invalid_geometry_context');
 const fm=new Map();for(const f of geometry.siteFootprints){if(!f||!ids.has(f.id)||fm.has(f.id)||!validPoly(f.polygon)||!f.polygon.every(p=>inside(p,geometry.hexBoundary)))return invalid('invalid_site_footprint',f?.id);fm.set(f.id,f.polygon);}
 if(geometry.reservations.some(p=>!validPoly(p)))return invalid('invalid_reservation');
 let used=0;const placed=[];for(const s of results){const p=fm.get(s.id),m2=area(p),range=classify(s.population).urbanHectaresRange;if(m2+EPS<range[0]*10000||range[1]!==null&&m2-EPS>range[1]*10000)return invalid('area_out_of_category_range',s.id);if(placed.some(q=>overlaps(q,p)))return invalid('overlapping_site_footprints',s.id);if(geometry.reservations.some(q=>overlaps(q,p)))return invalid('overlapping_reservation',s.id);placed.push(p);used+=m2;}
 if(used>geometry.usableAreaM2+EPS)return invalid('insufficient_usable_area',{usedM2:used,usableM2:geometry.usableAreaM2});
 return freeze({...response,status:'provided_geometry_consistency_checked',geometryConsistencyChecked:true,sourceCertificationRef:geometry.certificationRef,usedUrbanAreaM2:used,usableAreaM2:geometry.usableAreaM2});
}
// Deterministic selection over producer-certified candidate references only.
// Pure geometry check does not authenticate or issue physical certificates.
function selectHexCandidates({hexId,seed,existingSites=[],existingRoutes=[],externalIds=[],geometry,candidates=[]}={}){
 if(typeof seed!=='string'&&(!Number.isSafeInteger(seed))||!Array.isArray(candidates)||!Array.isArray(existingSites))return invalid('invalid_selector_input');
 const prior=validateHexSettlements({hexId,sites:existingSites,routes:existingRoutes,externalIds,geometry});if(!prior.ok)return prior;
 if(!geometry){if(existingSites.length||candidates.length)return invalid('geometry_context_required');return freeze({...prior,selectionStatus:'no_candidates',generatedIds:[]});}
 const crypto=require('node:crypto'),roll=(id,salt)=>{const b=crypto.createHash('sha256').update(JSON.stringify([String(seed),hexId,id,salt])).digest();return (b.readUInt32BE(0)+.5)/4294967296;},ids=new Set(existingSites.map(s=>s.id)),rids=new Set(existingRoutes.map(r=>r.id)),ext=new Set(externalIds),ranked=[],rejected=[];
 for(const c of candidates){if(!c||!validId(c.id)||ids.has(c.id)||ext.has(c.id))return invalid('duplicate_or_invalid_candidate_id',c?.id);ids.add(c.id);
  if(!classify(c.population).ok||!validPoly(c.polygon)||!Number.isFinite(c.weight)||c.weight<=0||!Number.isFinite(c.probability)||c.probability<0||c.probability>1||!c.proof||!['terrainRef','waterRef','routeRef','reservationRef'].every(k=>validId(c.proof[k]))||!c.entryRoute||!validId(c.entryRoute.id)||c.entryRoute.from!==c.id||!ext.has(c.entryRoute.to)){rejected.push({id:c.id,reason:'unverified_candidate_context'});continue;}
  if(rids.has(c.entryRoute.id))return invalid('duplicate_candidate_route_id',c.entryRoute.id);rids.add(c.entryRoute.id);
  if(roll(c.id,'include')>=c.probability){rejected.push({id:c.id,reason:'seeded_not_selected'});continue;}
  ranked.push({c,priority:-Math.log(roll(c.id,'priority'))/c.weight});
 }
 ranked.sort((a,b)=>a.priority-b.priority||(a.c.id<b.c.id?-1:a.c.id>b.c.id?1:0));let sites=[...existingSites],routes=[...existingRoutes],footprints=[...geometry.siteFootprints];const generatedIds=[];
 for(const {c} of ranked){const candidateSite={id:c.id,population:c.population,origin:'generated',connectionIds:[c.entryRoute.id],knownMetadata:false,discovered:false},nextSites=[...sites,candidateSite],nextRoutes=[...routes,{...c.entryRoute}],nextFootprints=[...footprints,{id:c.id,polygon:c.polygon}];
  const v=validateHexSettlements({hexId,sites:nextSites,routes:nextRoutes,externalIds,geometry:{...geometry,siteFootprints:nextFootprints}});if(!v.ok){rejected.push({id:c.id,reason:v.reason});continue;}sites=nextSites;routes=nextRoutes;footprints=nextFootprints;generatedIds.push(c.id);
 }
 const out=validateHexSettlements({hexId,sites,routes,externalIds,geometry:{...geometry,siteFootprints:footprints}});return freeze({...out,selectionStatus:'candidate_selection_only',generatedIds,rejected,seed:String(seed),physicalCertified:false});
}
// Only a trusted host may project its per-player discovery state into validateHexSettlements.
// No site IDs, hidden counts, source metadata, route endpoints, or undiscovered aggregates are sent.
function projectDiscoveredPlayerHex(internal){
 if(!internal?.ok||internal.internalOnly!==true||!Array.isArray(internal.sites))return invalid('invalid_internal_hex');
 return freeze({ok:true,hexId:internal.hexId,sites:internal.sites.filter(s=>s.discovered===true).map(s=>({id:s.id,...(typeof s.name==='string'?{name:s.name}:typeof s.sourceName==='string'?{name:s.sourceName}:{}),...(typeof s.category==='string'?{category:s.category}:{})}))});
}
function officialMetadataTests(){
 const official={id:'official-1',origin:'preexisting',name:'Original',category:'Town',type:'legacy-town',population:100,position:[12,34],routes:[{id:'historic',to:'external-1'}],knownMetadata:true};
 const unknown={id:'hidden-2',origin:'preexisting',name:'Hidden',category:'Hamlet',population:100};
 const input={hexId:'official-fixture',sites:[official,unknown]},before=JSON.stringify(input),q=validateHexSettlements(input);assert.ok(q.ok);const o=q.sites[0];assert.equal(o.name,'Original');assert.equal(o.category,'Town');assert.equal(o.sourceName,'Original');assert.equal(o.sourceType,'legacy-town');assert.equal(o.sourceCategory,'Town');assert.deepEqual(o.position,official.position);assert.deepEqual(o.routes,official.routes);assert.equal(o.policyKind,'Hamlet');assert.equal(o.policyDiscrepancies[0].field,'category');assert.equal(q.internalOnly,true);assert.equal(q.policyDiscrepancies.length,1);assert.equal(JSON.stringify(input),before);assert.ok(Object.isFrozen(o.routes[0]));
 assert.equal(validateHexSettlements({...input,geometry:{}}).reason,'official_policy_discrepancy_requires_resolution');
 const p=projectDiscoveredPlayerHex(q);assert.deepEqual(p.sites,[]);assert.ok(!JSON.stringify(p).includes('official-1')&&!JSON.stringify(p).includes('hidden-2'));
 const visible=validateHexSettlements({...input,sites:[{...official,discovered:true},unknown]}),proj=projectDiscoveredPlayerHex(visible);assert.deepEqual(proj.sites,[{id:'official-1',name:'Original',category:'Town'}]);assert.ok(!JSON.stringify(proj).includes('hidden-2')&&!JSON.stringify(proj).includes('historic'));
 console.log(JSON.stringify({officialMetadata:'PASS',sourceCategory:o.category,policyKind:o.policyKind,discrepancy:q.policyDiscrepancies.length,undiscoveredProjection:p.sites.length,discoveredProjection:proj.sites.length,sourceIntact:true}));
}
function multiHexTests(){
 const sites=[{id:'hamlet-a',population:100,connectionIds:['ab'],knownMetadata:true},{id:'hamlet-b',population:150,connectionIds:['ab','bc']},{id:'hamlet-c',population:180,connectionIds:['bc']}],routes=[{id:'ab',from:'hamlet-a',to:'hamlet-b'},{id:'bc',from:'hamlet-b',to:'hamlet-c'}],input={hexId:'hex-demo',sites,routes};const q=validateHexSettlements(input);assert.ok(q.ok);assert.equal(q.siteCount,3);assert.deepEqual(q.totals,{population:430,houses:86});assert.ok(q.sites.every(s=>s.category==='Hamlet'));assert.equal(q.status,'metadata_only');assert.equal(q.physicalCertified,false);assert.equal(q.sites[0].knownMetadata,true);assert.equal(q.sites[1].knownMetadata,false);assert.equal(q.sites[0].discovered,false);
 assert.equal(validateHexSettlements({...input,sites:[sites[0],sites[0],sites[2]]}).reason,'duplicate_or_invalid_site_id');assert.equal(validateHexSettlements({...input,routes:[routes[0],{...routes[1],to:'unknown'}]}).reason,'invalid_route_reference');
 const r=HEX.circumradiusM,h=r/2,hexBoundary=[[0,-r],[250,-h],[250,h],[0,r],[-250,h],[-250,-h]],rect=(x,z,w,d)=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]],siteFootprints=[{id:'hamlet-a',polygon:rect(-160,-30,80,80)},{id:'hamlet-b',polygon:rect(-40,-40,80,100)},{id:'hamlet-c',polygon:rect(80,-40,100,100)}],geometry={certificationRef:'synthetic-only:fixture',hexBoundary,usableAreaM2:30000,siteFootprints,reservations:[]},before=JSON.stringify({input,geometry});const v=validateHexSettlements({...input,geometry});assert.ok(v.ok,JSON.stringify(v));assert.equal(v.usedUrbanAreaM2,24400);assert.equal(v.physicalCertified,false);assert.equal(v.geometryConsistencyChecked,true);
 assert.equal(validateHexSettlements({...input,geometry:{...geometry,usableAreaM2:24000}}).reason,'insufficient_usable_area');const overlap=structuredClone(geometry);overlap.siteFootprints[1].polygon=rect(-100,-40,80,100);assert.equal(validateHexSettlements({...input,geometry:overlap}).reason,'overlapping_site_footprints');assert.equal(validateHexSettlements({...input,geometry:{...geometry,reservations:[rect(90,-30,10,10)]}}).reason,'overlapping_reservation');assert.equal(JSON.stringify({input,geometry}),before);
 const candidates=sites.map((s,i)=>({id:s.id,population:s.population,weight:i+1,probability:1,proof:{terrainRef:'synthetic:t',waterRef:'synthetic:w',routeRef:'synthetic:r',reservationRef:'synthetic:p'},polygon:siteFootprints[i].polygon,entryRoute:{id:'ext-'+i,from:s.id,to:'region-route'}})),sel={hexId:'hex-demo',seed:77,externalIds:['region-route'],geometry:{...geometry,siteFootprints:[]},candidates};
 const many=selectHexCandidates(sel);assert.ok(many.ok,JSON.stringify(many));assert.equal(many.generatedIds.length,3);assert.equal(many.physicalCertified,false);assert.deepEqual(selectHexCandidates({...sel,candidates:[...candidates].reverse()}).generatedIds,many.generatedIds);assert.equal(selectHexCandidates({...sel,candidates:[]}).generatedIds.length,0);assert.equal(selectHexCandidates({...sel,candidates:[candidates[0]]}).generatedIds.length,1);assert.equal(selectHexCandidates({...sel,candidates:candidates.map(c=>({...c,probability:0}))}).generatedIds.length,0);
 const blocked=structuredClone(sel);delete blocked.candidates[0].proof.waterRef;assert.equal(selectHexCandidates(blocked).generatedIds.length,2);assert.equal(selectHexCandidates({...sel,existingSites:[{id:'official',origin:'preexisting',population:100}],geometry:undefined}).reason,'geometry_context_required');
 console.log(JSON.stringify({multiHex:'PASS',siteCount:q.siteCount,totals:q.totals,metadataIsPhysical:q.physicalCertified,geometryConsistency:v.geometryConsistencyChecked,usedUrbanM2:v.usedUrbanAreaM2,seedSelection:'0/1/N and input-order invariant; no physical claim'}));
}
function tests(){
 const cases=[[49,null],[50,'Hamlet'],[199,'Hamlet'],[200,'Village'],[899,'Village'],[900,'Town'],[4999,'Town'],[5000,'City'],[24999,'City'],[25000,'Metropolis'],[100000,'Metropolis']];
 for(const [p,id] of cases){const q=classify(p);assert.equal(q.ok,!!id);if(id){assert.equal(q.category,id);assert.equal(q.houses,Math.round(p/5));}}
 for(const p of [-1,1.5,NaN,Infinity,'400',undefined])assert.equal(classify(p).reason,'invalid_population');
 const v=defaultVillage();assert.equal(v.category,'Village');assert.equal(v.houses,80);assert.equal(v.urbanHectaresTarget,2.9);assert.deepEqual(v.urbanHectaresRange,[2,5]);assert.equal(classify(401).urbanHectaresTarget,null);assert.equal(v.requiredBuildings.length,6);
 const store=v.requiredBuildings.find(x=>x.role==='almacen_general_comercial'),grain=v.requiredBuildings.find(x=>x.role==='granero_tributo');assert.equal(store.distinctFrom,grain.role);assert.equal(grain.distinctFrom,store.role);assert.deepEqual([grain.min,grain.max],[1,2]);
 assert.equal(v.features.fixedGarrison,false);assert.equal(v.features.continuousStoneWall,false);assert.equal(v.features.tributeInKind,true);assert.equal(v.features.partialMilitia,true);assert.equal(v.organicForm,true);assert.ok(Math.abs(HEX.areaHa-21.6506350946)<1e-9);assert.ok(Math.abs(HEX.circumradiusM-288.675134595)<1e-9);assert.equal(HEX.apothemM,250);assert.equal(POI.rumorAutoDiscovers,false);assert.equal(POI.rumorAutoLoads,false);assert.ok(Object.isFrozen(v.requiredBuildings[0]));assert.equal(classify(49).reason,'category_below_50_undefined');
 console.log(JSON.stringify({status:'PASS',boundaryCases:cases.length,invalidCases:6,default:{population:v.population,houses:v.houses,urbanHa:v.urbanHectaresTarget,requiredBuildings:v.requiredBuildings.length},hex:{areaHa:HEX.areaHa,borderM:[HEX.apothemM,HEX.circumradiusM]},precedence:'new rules only; no atlas changes'}));
}
if(require.main===module){tests();multiHexTests();officialMetadataTests();}
module.exports={TABLE,VILLAGE_REQUIRED,HEX,DEFAULT,POI,classify,defaultVillage,validateHexSettlements,selectHexCandidates,projectDiscoveredPlayerHex};
