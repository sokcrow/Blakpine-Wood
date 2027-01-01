'use strict';
/* Deterministic composition manifest, no coordinates, no physical placement.
 * Host must supply trustworthy official geography and persisted Hamlet selection.
 * Nothing here rolls existence, discovers a site, generates an atlas or grants a claim. */
const crypto=require('node:crypto'),{TABLE,VILLAGE_REQUIRED,HEX,DEFAULT,classify}=require('./villa-hybrid-hex-settlement-rules.cjs');
const id=v=>typeof v==='string'&&v.length>0&&v.length<256,finite=v=>typeof v==='number'&&Number.isFinite(v),fail=reason=>Object.freeze({ok:false,reason});
const freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
const unit=(...v)=>(crypto.createHash('sha256').update(JSON.stringify(v)).digest().readUInt32BE(0)+.5)/4294967296;
const table=k=>TABLE.find(t=>t.id===k),areaHa=HEX.areaHa;
const mix=Object.freeze({
 pradera:[.45,.22,.06,.03],bosque:[.17,.55,.05,.03],ribera:[.40,.26,.06,.03],costa:[.25,.20,.06,.03],colinas:[.22,.35,.05,.03],
 montana:[.08,.24,.04,.03],pantano:[.08,.20,.04,.03],desierto:[.04,.03,.05,.03],tundra:[.03,.05,.03,.03],taiga:[.06,.52,.04,.03],sabana:[.30,.12,.05,.03],selva:[.16,.58,.04,.03]
});
const role=(role,count=null,conditional=false)=>({role,count,conditional});
function services(kind,u,resourceCondition){
 if(kind==='Hamlet')return [role('pozo_o_fuente',null,true),role('granero_rural_o_almacen_familiar',null,true),role('hospitalidad_familiar_o_establo',null,true)];
 if(kind==='Village')return VILLAGE_REQUIRED.map(r=>({role:r.alternatives?r.alternatives[Math.floor(u*r.alternatives.length)]:r.role,requirement:r.role,count:r.min+Math.floor(u*(r.max-r.min+1)),...(r.distinctFrom?{distinctFrom:r.distinctFrom}:{})}));
 if(kind==='Town')return [role('mercado_fijo',1),role('consejo',1),role('guardia_profesional'),role('casa_guardia_o_cuartel'),role('granero_y_comercio')];
 if(kind==='City')return [role('distritos'),role('mercado'),role('muralla'),role('alcazar_o_ciudadela'),role('cuartel'),role('facciones_y_gremios')];
 return [role('distritos'),role('murallas_por_distrito'),role('mercados_especializados'),role('cuarteles'),role('infraestructura_de_abasto')];
}
function estimatePopulation(kind,u){const t=table(kind);if(!t)return null;if(kind==='Village')return DEFAULT.population;if(t.maxPopulationExclusive===null)return t.minPopulation;return t.minPopulation+Math.floor(u*(t.maxPopulationExclusive-t.minPopulation));}
function targetHa(c){const t=table(c.category);if(c.population===DEFAULT.population)return DEFAULT.urbanHectares;const [lo,hi]=t.urbanHectares;if(hi===null)return lo*c.population/t.minPopulation;return lo+(hi-lo)*(c.population-t.minPopulation)/(t.maxPopulationExclusive-t.minPopulation);}
function compose({worldId,hexId,seed,authority}={}){
 if(!id(worldId)||!id(hexId)||!(id(seed)||Number.isSafeInteger(seed))||typeof authority?.resolveComposition!=='function')return fail('trusted_host_required');
 let h;try{h=structuredClone(authority.resolveComposition(worldId,hexId));}catch{return fail('host_resolution_failed');}
 if(!h||h.worldId!==worldId||h.hexId!==hexId||!id(h.manifestId)||!Array.isArray(h.officialSites)||!Array.isArray(h.hiddenHamletOutcomes)||h.officialSites.length+h.hiddenHamletOutcomes.length>256||!h.geography||typeof h.geography.biome!=='string'||!Object.hasOwn(mix,h.geography.biome))return fail('invalid_host_composition');
 const g=h.geography,waterHa=g.waterHa??0,protectedHa=g.protectedHa??0,usable=g.urbanUsableHa??(areaHa-waterHa-protectedHa);
 if(![waterHa,protectedHa,usable].every(v=>finite(v)&&v>=0)||waterHa+protectedHa>areaHa+1e-8||usable>areaHa-waterHa-protectedHa+1e-8)return fail('invalid_area_budget');
 const occupiedIds=new Set(),rows=[],issues=[];
 function add(s,origin){
  if(!id(s?.id)||occupiedIds.has(s.id))return false;occupiedIds.add(s.id);
  if(origin==='generated'&&(s.outcome!=='selected'||!id(s.outcomeRef)||s.category!=='Hamlet')){issues.push({id:s.id,reason:'not_selected_persisted_hamlet'});return true;}
  const officialKind=origin==='official'?(s.category??s.type??(classify(s.population).ok?classify(s.population).category:null)):'Hamlet',sourceFields=origin==='official'?{sourceType:s.type??null,sourceCategory:s.category??null}:{};const u=unit(worldId,hexId,String(seed),s.id,'population-v1'),hasPop=s.population!==undefined;
  if(hasPop&&(!Number.isSafeInteger(s.population)||s.population<50))return false;
  const population=hasPop?s.population:estimatePopulation(officialKind,u);
  const unknownAlias=!table(officialKind)||(origin==='official'&&[s.category,s.type].some(v=>v!==undefined&&!table(v)));
  const distinctLabels=origin==='official'&&s.category!==undefined&&s.type!==undefined&&s.category!==s.type;
  if(unknownAlias||distinctLabels){
   const d=classify(population);issues.push({id:s.id,reason:unknownAlias?'unmapped_official_alias':'official_type_category_mismatch',...sourceFields});
   rows.push({id:s.id,origin,officialType:officialKind??null,...sourceFields,policyKind:d.ok?d.category:null,population:hasPop?population:null,sourcePopulation:hasPop?population:null,estimated:false,status:'discrepancy_no_allocation',discovered:s.discovered===true,knownMetadata:s.knownMetadata===true,...(id(s.name)?{name:s.name}:{})});return true;
  }
  // Shared endpoints default to the higher scale; explicit host label
  // at its shared upper endpoint is retained.
  const explicitSharedBoundary=table(officialKind)?.maxPopulationExclusive===population;const explicitHamletBoundary=explicitSharedBoundary&&officialKind==='Hamlet';
  const derived=explicitSharedBoundary?{ok:true,population,category:officialKind,houses:Math.round(population/5),urbanHectaresRange:table(officialKind).urbanHectares}:classify(population);
  if(!derived.ok)return false;
  const officialMismatch=officialKind!==derived.category;
  if(officialMismatch){issues.push({id:s.id,reason:'official_type_population_mismatch',officialKind,derivedKind:derived.category});rows.push({id:s.id,origin,officialType:officialKind,...sourceFields,policyKind:derived.category,population,sourcePopulation:hasPop?s.population:null,estimated:!hasPop,status:'discrepancy_no_allocation',discovered:s.discovered===true,knownMetadata:s.knownMetadata===true,...(id(s.name)?{name:s.name}:{})});return true;}
  const k=derived.category,urbanHaTarget=targetHa(derived),v=unit(worldId,hexId,String(seed),s.id,'services-v1');
  rows.push({id:s.id,origin,officialType:origin==='official'?officialKind:null,...sourceFields,policyKind:k,explicitSharedBoundary,explicitHamletBoundary,population,sourcePopulation:hasPop?s.population:null,estimated:!hasPop,houses:derived.houses,urbanHaTarget,urbanHaRange:derived.urbanHectaresRange,discovered:s.discovered===true,knownMetadata:s.knownMetadata===true,...(id(s.name)?{name:s.name}:{}),
   structures:{houses:derived.houses,architecture:k==='Hamlet'||k==='Village'?'humble_rural':'scale_specific',continuousWall:k==='Hamlet'||k==='Village'?false:k==='Town'?'simple_optional':true,services:services(k,v),conditionalResourcesOnly:k==='Hamlet'},status:'composition_only'});
  return true;
 }
 for(const s of [...h.officialSites].sort((a,b)=>String(a?.id).localeCompare(String(b?.id))))if(!add(s,'official'))return fail('invalid_or_duplicate_official_site');
 const suppressGenerated=rows.some(s=>s.origin==='official'&&s.officialType!=='Hamlet');
 for(const s of [...h.hiddenHamletOutcomes].sort((a,b)=>String(a?.id).localeCompare(String(b?.id)))){
  if(!id(s?.id)||occupiedIds.has(s.id))return fail('invalid_or_duplicate_hidden_site');
  if(suppressGenerated){occupiedIds.add(s.id);issues.push({id:s.id,reason:'marked_larger_settlement_no_hidden_allocation'});continue;}
  if(!add(s,'generated'))return fail('invalid_hidden_site');
 }
 const active=rows.filter(s=>s.status==='composition_only');let populationTotal=0,housingTotal=0;for(const s of rows){if(s.population!==null){if(!Number.isSafeInteger(s.population)||populationTotal>Number.MAX_SAFE_INTEGER-s.population)return fail('aggregate_population_overflow');populationTotal+=s.population;}}populationTotal=0;for(const s of active){if(populationTotal>Number.MAX_SAFE_INTEGER-s.population||housingTotal>Number.MAX_SAFE_INTEGER-s.houses)return fail('aggregate_population_or_housing_overflow');populationTotal+=s.population;housingTotal+=s.houses;}const urbanTarget=active.reduce((n,s)=>n+s.urbanHaTarget,0),localUrban=Math.min(urbanTarget,usable),share=urbanTarget>0?localUrban/urbanTarget:0;
 for(const s of active){s.urbanInHexHa=s.urbanHaTarget*share;s.urbanOverflowHa=s.urbanHaTarget-s.urbanInHexHa;s.minHexEquivalent=Math.ceil(s.urbanHaTarget/areaHa);s.physicalCertified=false;}
 const remainder=Math.max(0,areaHa-waterHa-protectedHa-localUrban),[ag,wood,paths,poi]=mix[g.biome],agriculture=remainder*ag,woods=remainder*wood,pathsReserve=g.hasRoadContext===true?remainder*paths:0,poiReserve=g.hasExistingPoi===true?remainder*poi:0,openNatural=remainder-agriculture-woods-pathsReserve-poiReserve;
 const allocations={urban:localUrban,water:waterHa,protected:protectedHa,agriculture,woods,pathsReserve,poiReserve,openNatural};const percentages=Object.fromEntries(Object.entries(allocations).map(([k,v])=>[k,v/areaHa*100]));
 return freeze({ok:true,internalOnly:true,worldId,hexId,manifestId:h.manifestId,seed:String(seed),status:'composition_targets_only',hexAreaHa:areaHa,biome:g.biome,physicalCertified:false,geometryKnown:false,sites:rows,issues,settlementCount:rows.length,allocatedSiteCount:active.length,populationTotal,housingTotal,sharedBoundaryRule:'200/900/5000/25000 default higher category unless explicit host lower-category designation at same shared endpoint',urbanTargetHa:urbanTarget,urbanOverflowHa:urbanTarget-localUrban,minHexEquivalent:urbanTarget>0?Math.ceil(urbanTarget/areaHa):0,allocations,percentages,indicativeBudgets:true,foodSelfSufficiencyCertified:false,probabilityRollPerformed:false});
}
function projectPlayer(m){if(!m?.ok||m.internalOnly!==true||!Array.isArray(m.sites))return fail('internal_manifest_required');return freeze({ok:true,hexId:m.hexId,sites:m.sites.filter(s=>s.discovered===true).map(s=>({id:s.id,...(s.name?{name:s.name}:{}),category:s.officialType??s.policyKind}))});}
module.exports={compose,projectPlayer};
if(require.main===module){
 const a=require('node:assert/strict'),base={worldId:'w',hexId:'h',manifestId:'synthetic',officialSites:[],hiddenHamletOutcomes:[],geography:{biome:'pradera',hasRoadContext:true}},run=(h=base,seed=7)=>compose({worldId:'w',hexId:'h',seed,authority:{resolveComposition:()=>h}});
 const v=run({...base,officialSites:[{id:'v',category:'Village',population:400,name:'Original',discovered:true}]});a.ok(v.ok);a.equal(v.housingTotal,80);a.equal(v.urbanTargetHa,2.9);a.equal(v.sites[0].structures.services.length,6);a.equal(v.sites[0].structures.continuousWall,false);a.deepEqual(run({...base,officialSites:[{id:'v',category:'Village',population:400,name:'Original',discovered:true}]}),v);
 const multi=run({...base,hiddenHamletOutcomes:[{id:'a',category:'Hamlet',population:50,outcome:'selected',outcomeRef:'ra'},{id:'b',category:'Hamlet',population:150,outcome:'selected',outcomeRef:'rb'}]});a.ok(multi.ok);a.equal(multi.settlementCount,2);a.equal(multi.populationTotal,200);a.equal(multi.housingTotal,40);a.equal(projectPlayer(multi).sites.length,0);a.ok(!('populationTotal'in projectPlayer(multi)));a.equal(multi.probabilityRollPerformed,false);
 const town=run({...base,officialSites:[{id:'t',category:'Town',population:4999}]});a.ok(town.urbanOverflowHa>0);a.ok(town.minHexEquivalent>=2);
 const city=run({...base,officialSites:[{id:'c',category:'City',population:5000}]});a.equal(city.urbanTargetHa,30);a.ok(city.urbanOverflowHa>0);const metro=run({...base,officialSites:[{id:'m',category:'Metropolis',population:25000}]});a.equal(metro.urbanTargetHa,150);a.equal(metro.minHexEquivalent,7);
 const estimate=run({...base,officialSites:[{id:'h',category:'Hamlet'}]});a.ok(estimate.sites[0].population>=50&&estimate.sites[0].population<200);a.deepEqual(estimate,run({...base,officialSites:[{id:'h',category:'Hamlet'}]}));
 const mixed=run({...base,officialSites:[{id:'a',category:'Town',population:100,name:'atlas'}]});a.equal(mixed.sites[0].officialType,'Town');a.equal(mixed.allocatedSiteCount,0);a.equal(mixed.issues.length,1);const unknown=run({...base,officialSites:[{id:'alias',category:'Small City',type:'ancienne',population:5000,name:'untouched'},{id:'valid',category:'Village',population:400}]});a.ok(unknown.ok);a.equal(unknown.allocatedSiteCount,1);a.equal(unknown.sites[0].sourceCategory,'Small City');a.equal(unknown.sites[0].sourceType,'ancienne');a.equal(unknown.sites[0].status,'discrepancy_no_allocation');const labelled=run({...base,officialSites:[{id:'label',category:'Town',type:'Hamlet',population:100}]});a.ok(labelled.ok);a.equal(labelled.sites[0].sourceCategory,'Town');a.equal(labelled.sites[0].sourceType,'Hamlet');a.equal(labelled.allocatedSiteCount,0);const explicit=run({...base,officialSites:[{id:'h200',category:'Hamlet',population:200}]});a.ok(explicit.ok);a.equal(explicit.sites[0].policyKind,'Hamlet');a.equal(explicit.housingTotal,40);a.equal(explicit.urbanTargetHa,2);a.equal(explicit.sites[0].explicitHamletBoundary,true);a.equal(classify(200).category,'Village');for(const [pop,lower,upper,area] of [[900,'Village','Town',5],[5000,'Town','City',25],[25000,'City','Metropolis',150]]){const lo=run({...base,officialSites:[{id:'boundary',category:lower,population:pop}]});a.ok(lo.ok);a.equal(lo.sites[0].policyKind,lower);a.equal(lo.urbanTargetHa,area);a.equal(lo.sites[0].explicitSharedBoundary,true);const def=run({...base,officialSites:[{id:'default-boundary',population:pop}]});a.ok(def.ok);a.equal(def.sites[0].policyKind,upper);a.equal(def.sites[0].sourceCategory,null);a.equal(classify(pop).category,upper);}const overflow=run({...base,officialSites:[{id:'a',category:'Metropolis',population:Number.MAX_SAFE_INTEGER},{id:'b',category:'Metropolis',population:25000}]});a.equal(overflow.ok,false);a.equal(overflow.reason,'aggregate_population_overflow');
 a.equal(run({...base,geography:{biome:'constructor'}}).ok,false);a.equal(run({...base,geography:{biome:'bosque',waterHa:30}}).ok,false);a.equal(run({...base,officialSites:[{id:'a',category:'Hamlet',population:49}]}).ok,false);
 a.ok(Math.abs(Object.values(v.allocations).reduce((x,y)=>x+y,0)-AREA())<1e-8);a.ok(Math.abs(Object.values(v.percentages).reduce((x,y)=>x+y,0)-100)<1e-8);a.equal(v.physicalCertified,false);a.equal(v.foodSelfSufficiencyCertified,false);
 function AREA(){return HEX.areaHa;}console.log(JSON.stringify({ok:true,village:{pop:v.populationTotal,houses:v.housingTotal,urbanHa:v.urbanTargetHa,services:v.sites[0].structures.services},multi:{pop:multi.populationTotal,houses:multi.housingTotal,count:multi.settlementCount},townOverflow:town.urbanOverflowHa,cityOverflow:city.urbanOverflowHa,metroHexEquivalent:metro.minHexEquivalent,estimatedHamlet:estimate.sites[0].population,physicalCertified:false}));
}


