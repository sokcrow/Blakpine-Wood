/* Host/DM-only atlas settlement population policy; no placement, discovery, storage or atlas writes. */
(function(root,factory){'use strict';const api=Object.freeze(factory());if(typeof module==='object'&&module.exports)module.exports=api;else root.FHMundoAtlasSettlementPopulation=api;})(globalThis,function(){'use strict';
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){for(const v of Object.values(o))freeze(v);Object.freeze(o);}return o;};
const TABLE=freeze([{kind:'Hamlet',min:50,max:200},{kind:'Village',min:200,max:900},{kind:'Town',min:900,max:5000},{kind:'City',min:5000,max:25000},{kind:'Metropolis',min:25000,max:null}]);
const ROLES=freeze(['posada','almacen','herreria','templo','granero','administrador']);
const aliases=Object.freeze({hamlet:'Hamlet',aldea:'Hamlet',village:'Village',villa:'Village',town:'Town',pueblo:'Town',city:'City',ciudad:'City',metropolis:'Metropolis'});
const functional=new Set(['puerto','port','harbor','fortaleza','fortress','posta','poste','post','waystation']);
const key=s=>typeof s==='string'?s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''):'';
const kindOf=s=>Object.hasOwn(aliases,key(s))?aliases[key(s)]:null;
const fail=(reason,extra={})=>freeze({ok:false,reason,internalOnly:true,audience:'host-dm',...extra});
function classify(node){
 if(!node||typeof node.id!=='string'||!node.id||node.id.length>128||Object.hasOwn(node,'type')&&(typeof node.type!=='string'||!node.type)||Object.hasOwn(node,'category')&&(typeof node.category!=='string'||!node.category)||Object.hasOwn(node,'name')&&typeof node.name!=='string')return fail('invalid_source_node');
 const sourceType=node.type??null,sourceCategory=node.category??null,sourcePopulation=node.population??null;
 if(sourcePopulation!==null&&(!Number.isSafeInteger(sourcePopulation)||sourcePopulation<0))return fail('invalid_source_population',{id:node.id});
 const officialPopulation=sourcePopulation>0?sourcePopulation:null,labelType=kindOf(sourceType),labelCategory=kindOf(sourceCategory),functionalType=functional.has(key(sourceType))?sourceType:null;
 const base={ok:true,internalOnly:true,audience:'host-dm',id:node.id,name:node.name??null,sourceType,sourceCategory,sourcePopulation,officialPopulation,functionalType,policyKind:null,effectivePopulation:null,populationProvenance:officialPopulation===null?'unknown':'official',demand:null,physicalCertified:false,officialAtlasMutation:false,selectedHiddenOutcomes:false};
 const no=(status,reason)=>freeze({...base,status,reason});
 if(labelType&&labelCategory&&labelType!==labelCategory)return no('discrepancy','conflicting_official_categories');
 if(sourceCategory!==null&&!labelCategory)return no('unallocated','unrecognized_official_category');
 if(sourceType!==null&&!labelType&&!functionalType)return no('unallocated','unrecognized_official_type');
 const policyKind=labelCategory??labelType;
 if(!policyKind)return no('unallocated',functionalType?'functional_type_not_settlement_category':'no_explicit_settlement_category');
 const rule=TABLE.find(r=>r.kind===policyKind);
 if(officialPopulation!==null&&(officialPopulation<rule.min||rule.max!==null&&officialPopulation>rule.max))return no('discrepancy','official_category_population_conflict');
 if(officialPopulation===null&&policyKind!=='Village')return freeze({...base,policyKind,status:'unallocated',reason:'population_unknown_no_estimate'});
 const effectivePopulation=officialPopulation??400,populationProvenance=officialPopulation===null?'procedural_estimate':'official';
 return freeze({...base,policyKind,effectivePopulation,populationProvenance,status:'demand_only',reason:officialPopulation===null?'explicit_village_default_400':null,sharedBoundary:rule.max!==null&&effectivePopulation===rule.max,demand:{homes:Math.round(effectivePopulation/5),requiredServiceRoles:policyKind==='Village'?ROLES:null,placementsCertified:false}});
}
function compose({hexId,sites}={}){
 if(typeof hexId!=='string'||!hexId||!Array.isArray(sites)||sites.length>4096)return fail('invalid_hex_manifest_input');
 const seen=new Set(),rows=[];for(const node of sites){const row=classify(node);if(!row.ok)return fail(row.reason,{id:row.id??null});if(seen.has(row.id))return fail('duplicate_source_node',{id:row.id});seen.add(row.id);rows.push(row);}
 let knownPopulationTotal=0,estimatedPopulationTotal=0,allocatedPopulationTotal=0,homeDemandTotal=0;for(const r of rows){knownPopulationTotal+=r.officialPopulation??0;if(r.populationProvenance==='procedural_estimate')estimatedPopulationTotal+=r.effectivePopulation;if(r.demand){allocatedPopulationTotal+=r.effectivePopulation;homeDemandTotal+=r.demand.homes;}if(![knownPopulationTotal,estimatedPopulationTotal,allocatedPopulationTotal,homeDemandTotal].every(Number.isSafeInteger))return fail('aggregate_population_overflow');}
 return freeze({ok:true,internalOnly:true,audience:'host-dm',hexId,sites:rows,siteCount:rows.length,unknownOfficialPopulationCount:rows.filter(r=>r.officialPopulation===null).length,knownPopulationTotal,estimatedPopulationTotal,allocatedPopulationTotal,homeDemandTotal,allocatedSiteCount:rows.filter(r=>r.demand!==null).length,issues:rows.filter(r=>r.status!=='demand_only').map(r=>({id:r.id,reason:r.reason})),physicalCertified:false,geometryKnown:false,officialAtlasMutation:false,probabilityRollPerformed:false});
}
return {TABLE,ROLES,classify,compose};
});