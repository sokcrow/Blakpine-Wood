'use strict';
/* Host-only recipe DEMAND. WorldSite must later consume a native placement plan;
 * this never claims A.plan.buildings, physical population, catalogue admission,
 * local coordinates, food production or settlement existence. */
const crypto=require('node:crypto'),{TABLE,HEX}=require('./villa-hybrid-hex-settlement-rules.cjs');
const id=v=>typeof v==='string'&&v.length>0&&v.length<256,freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.values(v).forEach(freeze);Object.freeze(v);}return v;},fail=reason=>Object.freeze({ok:false,reason}),digest=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex'),finite=v=>typeof v==='number'&&Number.isFinite(v),safe=v=>Number.isSafeInteger(v)&&v>=0;
const LIMIT=20000,roleId=(siteId,role,index,worldId)=>'demand:'+digest([worldId,siteId,role,index]).slice(0,40);
function build({worldId,hexId,manifestId,authority}={}){
 if(![worldId,hexId,manifestId].every(id)||typeof authority?.resolveApprovedComposition!=='function')return fail('trusted_composition_required');
 let m;try{m=structuredClone(authority.resolveApprovedComposition({worldId,hexId,manifestId}));}catch{return fail('composition_authority_failed');}
 if(!m?.ok||m.internalOnly!==true||m.status!=='composition_targets_only'||m.worldId!==worldId||m.hexId!==hexId||m.manifestId!==manifestId||!id(m.seed)||!id(m.biome)||m.physicalCertified!==false||m.probabilityRollPerformed!==false||!Array.isArray(m.sites)||m.sites.length>256||!safe(m.housingTotal))return fail('invalid_composition');
 const visited=new Set(),usedDemand=new Set(),settlements=[],skipped=[];let count=0,homes=0,missing=0;
 for(const s of [...m.sites].sort((a,b)=>String(a?.id).localeCompare(String(b?.id)))){
  if(!id(s?.id)||visited.has(s.id))return fail('duplicate_or_invalid_site');visited.add(s.id);
  if(s.status==='discrepancy_no_allocation'){skipped.push({id:s.id,reason:s.status});continue;}
  const band=TABLE.find(t=>t.id===s.policyKind);
  if(!band||s.status!=='composition_only'||!safe(s.population)||s.population<band.minPopulation||band.maxPopulationExclusive!==null&&s.population>band.maxPopulationExclusive||!safe(s.houses)||s.houses!==Math.round(s.population/5)||!finite(s.urbanHaTarget)||s.urbanHaTarget<=0||!finite(s.urbanInHexHa)||!finite(s.urbanOverflowHa)||s.urbanInHexHa<0||s.urbanOverflowHa<0||Math.abs(s.urbanInHexHa+s.urbanOverflowHa-s.urbanHaTarget)>1e-7||!Array.isArray(s.structures?.services)||s.structures.houses!==s.houses)return fail('invalid_typed_settlement_demand');
  const roles=new Set(['residential_family']),specs=[{role:'residential_family',count:s.houses,conditional:false}],optional=[];
  for(const row of s.structures.services){
   if(!id(row?.role)||roles.has(row.role))return fail('duplicate_service_role');roles.add(row.role);
   if(row.count===null){optional.push({role:row.role,count:null,conditional:row.conditional===true,status:'optional_not_instantiated'});continue;}
   if(!safe(row.count)||row.count<1)return fail('invalid_service_count');
   specs.push({role:row.role,count:row.count,conditional:row.conditional===true,...(id(row.requirement)?{requirement:row.requirement}:{}),...(id(row.distinctFrom)?{distinctFrom:row.distinctFrom}:{})});
  }
  const n=specs.reduce((sum,r)=>sum+r.count,0);if(!safe(n)||count>LIMIT-n)return fail('demand_expansion_limit_no_truncation');count+=n;homes+=s.houses;
  const typed={category:s.policyKind,population:s.population,houseTarget:s.houses,urbanAreaTargetM2:s.urbanHaTarget*10000,services:specs.slice(1),biome:m.biome,seed:m.seed};
  const demands=[],rolesSummary=[];for(const spec of specs){
   let recipe=null;const bind={worldId,hexId,manifestId,siteId:s.id,role:spec.role,category:s.policyKind,seed:m.seed};
   if(typeof authority.resolveNativeRecipe==='function'&&typeof authority.authorizeNativeRecipe==='function'){
    let candidate;try{candidate=authority.resolveNativeRecipe(bind);if(candidate&&candidate.role===spec.role&&candidate.category===s.policyKind&&id(candidate.recipeId)&&id(candidate.certificateId)&&candidate.nativeCertified===true&&authority.authorizeNativeRecipe({binding:bind,recipe:candidate})===true)recipe={recipeId:candidate.recipeId,certificateId:candidate.certificateId};}catch{recipe=null;}
   }
   const status=recipe?'catalogue_reference_available_not_placed':'missing_approved_native_catalogue';if(!recipe)missing+=spec.count;
   rolesSummary.push({role:spec.role,demandCount:spec.count,missingCatalogueCount:recipe?0:spec.count,placedCount:0,status,...(spec.distinctFrom?{distinctFrom:spec.distinctFrom}:{})});
   for(let i=0;i<spec.count;i++){const demandId=roleId(s.id,spec.role,i,worldId);if(usedDemand.has(demandId))return fail('duplicate_demand');usedDemand.add(demandId);demands.push({demandId,siteId:s.id,role:spec.role,ordinal:i+1,recipeId:recipe?.recipeId??null,certificateId:recipe?.certificateId??null,status,notPlaced:true});}
  }
  settlements.push({siteId:s.id,typedDemand:typed,demands,rolesSummary,optional,localUrbanReserveM2:s.urbanInHexHa*10000,overflowUrbanReserveM2:s.urbanOverflowHa*10000,minHexEquivalent:s.minHexEquivalent,placementScope:'settlement_global_allocations_unassigned',notPlaced:true});
 }
 if(homes!==m.housingTotal)return fail('composition_home_total_mismatch');
 return freeze({ok:true,internalOnly:true,status:'recipe_demand_only',worldId,hexId,manifestId,seed:m.seed,settlements,skipped,counts:{housingDemand:homes,serviceDemand:count-homes,totalDemand:count,missingApprovedNativeCatalogue:missing,placed:0},hexAreaM2:HEX.areaM2,urbanOverflowM2:m.urbanOverflowHa*10000,physicalPopulationCertified:false,probabilityRollPerformed:false,geometryGenerated:false,notPlaced:true});
}
module.exports={build};
if(require.main===module){
 const a=require('node:assert/strict'),M=require('./hex-settlement-composition-manifest.cjs'),worldId='synthetic',hexId='h',manifestId='fixture',seed=7;
 const compose=(category,population)=>M.compose({worldId,hexId,seed,authority:{resolveComposition:()=>({worldId,hexId,manifestId,officialSites:[{id:category+population,category,population}],hiddenHamletOutcomes:[],geography:{biome:'pradera'}})}});
 const run=(m,extra={})=>build({worldId,hexId,manifestId,authority:{resolveApprovedComposition:()=>m,...extra}});
 const h50=run(compose('Hamlet',50)),h150=run(compose('Hamlet',150)),v=run(compose('Village',400));
 for(const [q,n] of [[h50,10],[h150,30],[v,80]]){a.ok(q.ok,JSON.stringify(q));a.equal(q.counts.housingDemand,n);a.equal(q.counts.placed,0);a.equal(q.counts.missingApprovedNativeCatalogue,q.counts.totalDemand);a.equal(new Set(q.settlements[0].demands.map(d=>d.demandId)).size,q.counts.totalDemand);a.ok(q.settlements[0].demands.every(d=>d.notPlaced&&d.recipeId===null&&!('x'in d)&&!('z'in d)));}
 a.equal(h50.counts.serviceDemand,0);a.equal(h50.settlements[0].optional.length,3);a.ok(h50.settlements[0].optional.every(r=>r.count===null));a.equal(v.settlements[0].rolesSummary.length,7);a.ok(v.settlements[0].rolesSummary.some(r=>r.role==='almacen_general_comercial'&&r.demandCount===1));a.ok(v.settlements[0].rolesSummary.some(r=>r.role==='granero_tributo'));
 a.deepEqual(v,run(compose('Village',400)));const city=run(compose('City',5000));a.ok(city.urbanOverflowM2>0);a.equal(city.counts.housingDemand,1000);a.equal(city.settlements[0].placementScope,'settlement_global_allocations_unassigned');
 const syntheticCatalogue={resolveNativeRecipe:b=>b.role==='residential_family'?{role:b.role,category:b.category,recipeId:'synthetic-fixture',certificateId:'synthetic-cert',nativeCertified:true}:null,authorizeNativeRecipe:()=>true};const q=run(compose('Hamlet',50),syntheticCatalogue);a.equal(q.counts.missingApprovedNativeCatalogue,0);a.equal(q.counts.placed,0);a.equal(run(compose('Hamlet',50),{...syntheticCatalogue,authorizeNativeRecipe:()=>false}).counts.missingApprovedNativeCatalogue,10);
 a.equal(run(compose('Metropolis',200000)).reason,'demand_expansion_limit_no_truncation');
 console.log(JSON.stringify({ok:true,h50:h50.counts,h150:h150.counts,village:v.counts,villageRoles:v.settlements[0].rolesSummary,cityOverflowM2:city.urbanOverflowM2,physical:false,stable:true}));
}
