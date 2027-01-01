/* Host-only Eirden source ecological dispatch. The atlas canopy/category remains authoritative.
 * humidity01 is a compatibility proxy for the existing native classifier, never measured humidity.
 */
(function(root,factory){'use strict';if(typeof module==='object'&&module.exports)module.exports=factory(require('./fh-mundo-bioma-exterior'),require('./fh-mundo-bosque-procedural-native'));else root.FHMundoAtlasEcologyPolicy=factory(root.FHMundoBiomaExterior,root.FHMundoBosqueProceduralNative);})(globalThis,function(E,B){'use strict';
const SOURCE='9e7cb3e05c39d3dd98326c3c32fc83baca57516a6b398c2a8c7c6e487d17a969',MANIFEST='3bbea8b8901639619b1801161f5639ef3969a48216b7123919aeb22633bee8d2',POLICY='eirden21-canopy-aridity-compatibility-v1';
const clamp=x=>Math.max(0,Math.min(1,x)),linear=(x,a,b,c,d)=>c+(d-c)*clamp((x-a)/(b-a)),fail=(reason,more={})=>({ok:false,reason,gridEligible:false,officialWorld:false,internalOnly:true,...more});
/* Original biomas_nat.py defines aridity P/PET and RANGO for codes 4,5,6,7,8.
 * The source forest bit splits mixed code 5; native compatibility bands follow
 * fh-mundo-bioma-exterior grass/forest/wet breakpoints (.32/.42/.62/.68/.88).
 * This is an explicit categorical proxy, NOT a calibrated humidity observation.
 */
function moisture(code,forest,a){switch(code){case 2:return forest?linear(a,.56,1.05,.58,.66):linear(a,.23,.95,.23,.42);case 4:return linear(a,.02,.19,.02,.12);case 5:return forest?linear(a,.56,.95,.58,.66):linear(a,.56,.95,.32,.42);case 6:return linear(a,1.05,3.5,.78,.90);case 7:return linear(a,.36,.60,.22,.40);case 8:return linear(a,.23,.46,.20,.38);default:return null;}}
function resolve({source,authorize}={}){
 if(!source?.ok||source.internalOnly!==true||source.officialWorld!==false||source.selection?.sourceSha256!==SOURCE||source.selection.manifestSha256!==MANIFEST||typeof authorize!=='function'||!E?.classifyClimate||!B?.planClimate)return fail('source_authority');
 const c=source.sourceCell,p=source.sourceBiome;if(!c||!p||!Number.isFinite(c.temperatureMeanC)||!Number.isFinite(c.annualPrecipitationMm)||c.annualPrecipitationMm<0||!Number.isFinite(c.elevationMeters)||!Number.isInteger(c.biome)||c.biome<0||c.biome>10||p.code!==c.biome||p.forest!==c.forest||typeof c.forest!=='boolean'||typeof c.land!=='boolean'||!Number.isInteger(c.lake)||!Number.isInteger(c.atlasX)||!Number.isInteger(c.atlasY))return fail('source_cell_schema');
 const fact=Object.freeze({policy:POLICY,sourceSha256:SOURCE,manifestSha256:MANIFEST,localHexId:source.selection.localHexId,atlasX:c.atlasX,atlasY:c.atlasY,code:c.biome,forest:c.forest,land:c.land,lake:c.lake,temperatureMeanC:c.temperatureMeanC,annualPrecipitationMm:c.annualPrecipitationMm,elevationM:c.elevationMeters,waterRequired:source.water?.requiresNativeWater===true,humidityMeasured:false});
 if(authorize(fact)!==true)return fail('ecology_host_denied');
 const P=fact.annualPrecipitationMm,T=fact.temperatureMeanC,Z=fact.elevationM,PET=Math.max(120,250+55*T),aridity=P/PET,H=moisture(fact.code,fact.forest,aridity),evidence={fact,aridityRatio:aridity,potentialEvaporationMm:PET,humidity01Proxy:H,humidityBasis:'source_category_canopy_and_aridity_native_compatibility_not_measured'};
 if(!fact.land||fact.lake!==0||fact.waterRequired||[0,3,9,10].includes(fact.code))return fail('native_water_or_riparian_required',evidence);
 if(H===null)return fail('native_category_unsupported',evidence);
 const climate=Object.freeze({temperatureSeaLevelC:T+.0065*Z,humidity01:H,elevationM:Z,coast01:0,wetland01:0}),native=E.classifyClimate(climate);const base={...evidence,climate,nativeDominant:native.dominant,temperatureMeanC:T};
 if(!native.ok||Math.abs(native.temperatureC-T)>1e-10)return fail('native_climate_invalid',base);
 if(fact.code===5&&!fact.forest){if(native.dominant!=='pradera'||p.grid!=='pradera'||!source.relief)return fail('native_pradera_climate_incompatible',base);return {...base,ok:true,gridEligible:true,terrainMode:'pradera',nativeSpecies:[],officialWorld:false,internalOnly:true};}
 if(fact.code===5&&fact.forest){if(native.dominant!=='bosque_templado'||p.grid!=='bosque'||!source.relief)return fail('source_forest_native_profile_incompatible',base);const plan=B.planClimate(climate);if(!plan.ok||plan.nativeSpecies.some(s=>s!=='roble'))return fail('native_broadleaf_unavailable',base);return {...base,ok:true,gridEligible:true,terrainMode:'bosque',nativeSpecies:plan.nativeSpecies,unmaterializedSpecies:plan.unmaterializedSpecies,officialWorld:false,internalOnly:true};}
 if(fact.code===2&&fact.forest&&native.dominant==='taiga'){const plan=B.planClimate(climate,{allowPartialTaiga:true});return fail('taiga_partial_requires_grid_opt_in',{...base,nativeSpecies:plan.ok?plan.nativeSpecies:[],partialNativeSpecies:plan.ok===true,unmaterializedSpecies:plan.unmaterializedSpecies??[]});}
 return fail('native_category_unsupported',base);
}
return Object.freeze({resolve,policy:POLICY});
});
