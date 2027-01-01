// Generated from tools/hex-hidden-hamlet-probability.cjs SHA256 513031d7e27743a297ceb3193733a8acd802e07ba51f40cf04a74e9c9ad292e2. Do not hand edit.
// HOST-ONLY policy: never pass hidden site data or host manifest to player.
// Injected authority and persistent authenticated seed must be behind trusted host boundary.
(function(root,factory){
 'use strict';
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./fh-mundo-settlement-policy.js'));
 else root.FHMundoHiddenHamletProbability=factory(root.FHMundoSettlementPolicy);
})(typeof globalThis==='object'?globalThis:this,function(policy){
 'use strict';
 if(!policy||typeof policy.classify!=='function'||typeof policy.selectHexCandidates!=='function')throw Error('settlement_policy_dependency_required');
 const {classify,selectHexCandidates}=policy;
const ranges=Object.freeze({fertileRiparian:Object.freeze([.06,.10]),woodlandEdge:Object.freeze([.03,.06]),denseForest:Object.freeze([.005,.02]),harsh:Object.freeze([0,.01])});
const larger=new Set(['village','town','market town','markettown','city','citadel','city/citadel','metropolis','large city','small city','big city']);
const okID=x=>typeof x==='string'&&x.length>0&&x.length<256,unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const fail=reason=>Object.freeze({ok:false,reason,physicalCertified:false});
function atLeastOne(ps){if(!Array.isArray(ps)||ps.some(p=>!unit(p)))throw Error('invalid probability list');return 1-ps.reduce((a,p)=>a*(1-p),1);}
function probability(candidate,context){
 const c=classify(candidate?.population);
 if(!c.ok||c.category!=='Hamlet'||!context||context.siteId!==candidate.id||typeof context.terrainType!=='string'||!Object.hasOwn(ranges,context.terrainType)||!unit(context.suitability)||!unit(context.regionalDensityFactor)||!Number.isFinite(context.usableAreaM2)||context.usableAreaM2<5000||!Number.isFinite(context.maximumApproachGrade)||context.maximumApproachGrade<0||context.maximumApproachGrade>.15||context.permanentWaterAccess!==true||context.drySupport!==true||context.routeConnected!==true||context.spacingClear!==true||context.protectedReservationsClear!==true||!['terrainRef','waterRef','routeRef','reservationRef','spacingRef','densityRef'].every(k=>okID(context[k]))||!['terrainRef','waterRef','routeRef','reservationRef'].every(k=>candidate.proof?.[k]===context[k]))return {p:0,reason:'hard_fail_or_unverified_context'};
 const [min,max]=ranges[context.terrainType];return {p:(min+(max-min)*context.suitability)*context.regionalDensityFactor,reason:'proposed_house_rule'};
}
// The host adapter is dependency injected, not implemented here. It must return
// an authenticated, persistent world/hex/site manifest from actual source evidence.
// If the caller is untrusted, this cannot be a security boundary; do not expose it.
function selectHiddenHamlets({worldId,hexId,seed,authority}={}){
 if(!okID(worldId)||!okID(hexId)||(typeof seed!=='string'&&!Number.isSafeInteger(seed))||!authority||typeof authority.resolveHex!=='function'||typeof authority.resolveSite!=='function')return fail('trusted_host_required');
 let h;try{h=authority.resolveHex(worldId,hexId);}catch{return fail('authority_failed');}
 if(!h||h.worldId!==worldId||h.hexId!==hexId||!okID(h.manifestId)||!Array.isArray(h.existingSites)||!Array.isArray(h.candidates)||!Array.isArray(h.existingRoutes)||!Array.isArray(h.externalIds)||h.candidates.length>256||h.existingSites.length>256||h.existingSites.some(s=>!s||typeof s!=='object'||!okID(s.id))||h.existingRoutes.some(r=>!r||typeof r!=='object'||!okID(r.id))||h.externalIds.some(id=>!okID(id)))return fail('invalid_host_manifest');
 const inputs={hexId,seed:JSON.stringify([worldId,String(seed)]),existingSites:h.existingSites,existingRoutes:h.existingRoutes,externalIds:h.externalIds,geometry:h.geometry};
 const seen=new Set(h.existingSites.map(s=>s.id));for(const c of h.candidates){if(!okID(c?.id)||seen.has(c.id))return fail('duplicate_or_invalid_candidate_id');seen.add(c.id);}
 const suppress=h.existingSites.some(s=>{const c=classify(s.population);return [s.category,s.type,s.sourceCategory,s.sourceType,c.ok?c.category:null].some(v=>typeof v==='string'&&larger.has(v.toLowerCase().trim()));});
 // Existing official labels are never overwritten by the probability layer.
 if(suppress){const selected=selectHexCandidates({...inputs,candidates:[]});return selected.ok?{...selected,policyStatus:'suppressed_marked_village_or_larger',internalOnly:true,preConflictChanceAtLeastOne:0}:selected;}
 const candidates=[],chance=[];for(const c of h.candidates){
 let ev;try{ev=authority.resolveSite(h.manifestId,c.id);}catch{return fail('authority_failed');}
 const bound=ev&&ev.manifestId===h.manifestId&&ev.worldId===worldId&&ev.hexId===hexId;
 const r=probability(c,bound?ev:null);chance.push({id:c.id,...r});if(r.p>0)candidates.push({...c,probability:r.p});
 }
 const chosen=selectHexCandidates({...inputs,candidates});return chosen.ok?{...chosen,internalOnly:true,policyStatus:'proposed_probability_fixture_only',probabilityBySite:chance,preConflictChanceAtLeastOne:atLeastOne(chance.map(c=>c.p)),physicalCertified:false}:chosen;
}
return Object.freeze({ranges,atLeastOne,probability,selectHiddenHamlets});
});
