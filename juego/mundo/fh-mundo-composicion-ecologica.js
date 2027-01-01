(function(root,factory){'use strict';if(typeof module==='object'&&module.exports)module.exports=factory(require('./fh-mundo-bioma-exterior'));else root.FHMundoComposicionEcologica=factory(root.FHMundoBiomaExterior);})(globalThis,function(E){
'use strict';
const DEFAULT_AREA_M2=216506.35094610965,keys=['settlement','agriculture','pasture','roads','water','protected'],finite=(v)=>Number.isFinite(v)&&v>=0,unit=v=>finite(v)&&v<=1;
const fail=reason=>({ok:false,reason,estimateOnly:true,internalOnly:true,audience:"host-dm"});
function estimate(input={}){
 const {areaM2=DEFAULT_AREA_M2,climate,biome,budgetsM2={},terrain={},mapWater,acceptedPOIs}=input;
 if(!E?.classifyClimate||!E?.deriveVegetationProfile||!finite(areaM2)||areaM2<=0||typeof biome!=='string'||!biome.trim()||!climate||!budgetsM2||typeof budgetsM2!=='object'||!terrain||typeof terrain!=='object')return fail('input');
 const c=E.classifyClimate(climate);if(!c.ok)return fail('climate');
 const budget={},missing=[];for(const k of keys){const n=budgetsM2[k];if(n===undefined||n===null){budget[k]=null;missing.push(k);}else if(finite(n))budget[k]=n;else return fail('budget_'+k);}
 const allocated=Object.values(budget).reduce((s,v)=>s+(v??0),0);if(allocated>areaM2+1e-6)return fail('budget_overflow');
 if(terrain.steepFraction!==undefined&&!unit(terrain.steepFraction)||terrain.bareFraction!==undefined&&!unit(terrain.bareFraction))return fail('terrain_fractions');
 // Map labels are host evidence, never inferred from climatic coast/wetland weight.
 if(mapWater!==undefined&&(!Array.isArray(mapWater)||mapWater.some(w=>!w||typeof w.id!=='string'||!w.id||!['river','lake','sea','coast','wetland','pond'].includes(w.kind))||new Set(mapWater.map(w=>w.id)).size!==mapWater.length))return fail('map_water');
 if(acceptedPOIs!==undefined&&(!Array.isArray(acceptedPOIs)||acceptedPOIs.some(p=>!p||typeof p.id!=='string'||!p.id||typeof p.kind!=='string'||!p.kind)||new Set(acceptedPOIs.map(p=>p.id)).size!==acceptedPOIs.length))return fail('accepted_pois');
 if(mapWater?.length===0&&budget.water>0)return fail('water_budget_without_map_water');
 const bare01=terrain.bareFraction??0,cliffFraction=terrain.steepFraction??0;
 // For aggregate habitat, use exact native low-slope and cliff endpoints, weighted by certified fraction.
 // Unknown fractions are explicitly conditional potential (no claims about actual terrain).
 const low=E.deriveVegetationProfile({...climate,slopeDeg:0,water:false,bare01,oasis:false}),high=E.deriveVegetationProfile({...climate,slopeDeg:37,water:false,bare01,oasis:false});if(!low.ok||!high.ok)return fail('vegetation');
 const mix=(a,b)=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k]*(1-cliffFraction)+b[k]*cliffFraction]));
 const speciesWeights=mix(low.speciesWeights,high.speciesWeights),coverWeights=mix(low.cobertura,high.cobertura),remainingM2=Math.max(0,areaM2-allocated);
 const potential=(m2)=>Object.fromEntries(Object.entries(coverWeights).map(([k,v])=>[k,{fraction:v,equivalentCoverM2:m2*v}]));
 const habitats={assetCountEstimate:null,assetCountReason:"native_generation_requires_spatial_masks_cluster_spacing_and_model_bounds",unallocatedPotentialM2:remainingM2,unallocatedPotentialHa:remainingM2/10000,protectedPotentialM2:budget.protected,coverPerHa:potential(10000),unallocatedPotentialCover:potential(remainingM2),protectedPotentialCover:budget.protected===null?null:potential(budget.protected),speciesWeights,unknownVisualSpecies:Object.keys(speciesWeights).filter(k=>k!=='pino'&&speciesWeights[k]>0)};
 return {ok:true,schema:'hex-ecological-composition-estimate-v1',estimateOnly:true,internalOnly:true,audience:'host-dm',areaM2,areaHa:areaM2/10000,authoritativeMapBiome:biome,climate:{dominant:c.dominant,temperatureC:c.temperatureC,weights:c.weights,snowPotential:c.snowPotential},budgetsM2:budget,budgetMissing:missing,budgetComplete:missing.length===0,allocatedM2:allocated,remainingM2,terrainAssumptions:{steepFraction:terrain.steepFraction??null,bareFraction:terrain.bareFraction??null,potentialOnly:terrain.steepFraction===undefined||terrain.bareFraction===undefined||missing.length>0},habitats,agriculture:{croplandM2:budget.agriculture,pastureM2:budget.pasture,authorizedByHostBudgetOnly:true,cropSpecies:null},water:{status:mapWater===undefined?'unknown':mapWater.length?'map_listed':'map_reports_none',features:mapWater===undefined?null:mapWater.map(w=>({id:w.id,kind:w.kind})),physicalAreaM2:budget.water},pois:{status:acceptedPOIs===undefined?'unknown':'host_outcomes',records:acceptedPOIs===undefined?null:acceptedPOIs.map(p=>({id:p.id,kind:p.kind})),rolled:false},limits:['Coverage equivalent is relative ecological potential, not count of trees/assets or physical map geometry.','Unknown budget excluded from allocation; unallocated habitat is upper potential, not certified dry or free area.','No locations, placement, water inference, population, inventory realization or new POI selection.','Host/DM only: never serialize this raw manifest to players; no public projection is provided.']};
}
return Object.freeze({estimate,DEFAULT_AREA_M2});
});


