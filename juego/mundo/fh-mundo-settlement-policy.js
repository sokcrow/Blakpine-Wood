// Generated from tools/villa-hybrid-hex-settlement-rules.cjs SHA256 a923f3fab217d04f7daec3180bc190a653cefc1931f6e1d8fcc803e1ff4ef104. Do not hand edit.
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FHMundoSettlementPolicy=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';

// Synchronous SHA-256 solely for deterministic candidate rolls, never authentication.
// Matches Node digest().readUInt32BE(0) on UTF-8 bytes.
function sha256Word(text){
 const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
 const data=new TextEncoder().encode(text),size=Math.ceil((data.length+9)/64)*64,b=new Uint8Array(size),view=new DataView(b.buffer),bits=data.length*8;
 b.set(data);b[data.length]=128;view.setUint32(size-8,Math.floor(bits/4294967296));view.setUint32(size-4,bits>>>0);
 const H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],w=new Uint32Array(64),rot=(x,n)=>(x>>>n)|(x<<(32-n));
 for(let off=0;off<size;off+=64){
  for(let i=0;i<16;i++)w[i]=view.getUint32(off+i*4);
  for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2],s0=rot(a,7)^rot(a,18)^(a>>>3),s1=rot(b,17)^rot(b,19)^(b>>>10);w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0;}
  let [a,b,c,d,e,f,g,h]=H;
  for(let i=0;i<64;i++){const S1=rot(e,6)^rot(e,11)^rot(e,25),ch=(e&f)^(~e&g),t1=(h+S1+ch+K[i]+w[i])>>>0,S0=rot(a,2)^rot(a,13)^rot(a,22),maj=(a&b)^(a&c)^(b&c),t2=(S0+maj)>>>0;h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;}
  [a,b,c,d,e,f,g,h].forEach((v,i)=>{H[i]=(H[i]+v)>>>0;});
 }
 return H[0];
}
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
 const roll=(id,salt)=>(sha256Word(JSON.stringify([String(seed),hexId,id,salt]))+.5)/4294967296,ids=new Set(existingSites.map(s=>s.id)),rids=new Set(existingRoutes.map(r=>r.id)),ext=new Set(externalIds),ranked=[],rejected=[];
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
return Object.freeze({TABLE,VILLAGE_REQUIRED,HEX,DEFAULT,POI,classify,defaultVillage,validateHexSettlements,selectHexCandidates,projectDiscoveredPlayerHex});
});
