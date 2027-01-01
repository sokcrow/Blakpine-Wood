'use strict';
const {classify,selectHexCandidates}=require('./villa-hybrid-hex-settlement-rules.cjs');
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
module.exports={ranges,atLeastOne,probability,selectHiddenHamlets};
if(require.main===module){
 const a=require('node:assert/strict'),r=500/Math.sqrt(3),hexBoundary=[[0,-r],[250,-r/2],[250,r/2],[0,r],[-250,r/2],[-250,-r/2]],rect=(x,z,w,d)=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]],proof={terrainRef:'t',waterRef:'w',routeRef:'r',reservationRef:'p'},candidates=[-160,-40,80].map((x,i)=>({id:'s'+i,population:100,polygon:rect(x,-40,80,80),weight:1,proof,entryRoute:{id:'entry'+i,from:'s'+i,to:'external'}}));
 const base={worldId:'synthetic',hexId:'h',manifestId:'fixture',existingSites:[],existingRoutes:[],externalIds:['external'],geometry:{certificationRef:'synthetic-only:fixture',hexBoundary,usableAreaM2:32000,siteFootprints:[],reservations:[]},candidates};
 const auth=(h=base,override={})=>({resolveHex:()=>h,resolveSite:(manifestId,siteId)=>({worldId:h.worldId,hexId:h.hexId,manifestId,siteId,...proof,spacingRef:'spacing',densityRef:'density',terrainType:'fertileRiparian',suitability:1,regionalDensityFactor:1,usableAreaM2:6400,maximumApproachGrade:.08,permanentWaterAccess:true,drySupport:true,routeConnected:true,spacingClear:true,protectedReservationsClear:true,...override})});
 const run=(seed,authority=auth())=>selectHiddenHamlets({worldId:'synthetic',hexId:'h',seed,authority});a.equal(run(1,{}).reason,'trusted_host_required');a.equal(atLeastOne([]),0);a.ok(Math.abs(atLeastOne(Array(6).fill(.04))-.217242210304)<1e-12);a.equal(probability(candidates[0],null).p,0);
 const zero=run(1,auth(base,{permanentWaterAccess:false}));a.ok(zero.ok);a.equal(zero.generatedIds.length,0);for(const terrainType of ['constructor','__proto__','toString','valueOf',null,{},[]]){const bad=run(1,auth(base,{terrainType}));a.ok(bad.ok);a.equal(bad.generatedIds.length,0);}a.equal(run(1,auth({...base,existingSites:[null]})).reason,'invalid_host_manifest');a.equal(run(1,auth({...base,existingRoutes:[null]})).reason,'invalid_host_manifest');a.equal(run(1,auth({...base,externalIds:[{}]})).reason,'invalid_host_manifest');const mismatch=run(1,auth(base,{worldId:'different'}));a.equal(mismatch.generatedIds.length,0);
 let many=null,none=null;for(let i=0;i<2000&&(!many||!none);i++){const q=run(i);a.ok(q.ok,JSON.stringify(q));if(q.generatedIds.length>=2&&!many)many={seed:i,q};if(q.generatedIds.length===0&&!none)none={seed:i,q};}a.ok(many&&none);a.deepEqual(run(many.seed).generatedIds,many.q.generatedIds);a.deepEqual(run(many.seed,auth({...base,candidates:[...candidates].reverse()})).generatedIds,many.q.generatedIds);
 const official={id:'official-village',name:'Official',category:'Village',population:400,origin:'preexisting'},supp=run(many.seed,auth({...base,existingSites:[official],geometry:undefined,candidates:[]}));a.equal(supp.reason,'geometry_context_required'); // existing geometry is always mandatory for selector
 const known={id:'official-village',name:'Official',category:'Village',population:400,origin:'preexisting'},supp2=run(many.seed,auth({...base,existingSites:[known],geometry:{...base.geometry,usableAreaM2:50000,siteFootprints:[{id:known.id,polygon:rect(-100,-60,200,150)}]}}));a.ok(supp2.ok,JSON.stringify(supp2));a.equal(supp2.generatedIds.length,0);a.equal(supp2.policyStatus,'suppressed_marked_village_or_larger');a.equal(supp2.sites[0].name,'Official');
 a.ok(many.q.sites.every(s=>s.discovered===false));console.log(JSON.stringify({ok:true,prob6x4:atLeastOne(Array(6).fill(.04)),noneSeed:none.seed,multipleSeed:many.seed,multipleCount:many.q.generatedIds.length,officialSuppressed:true,seedStable:true,physicalCertified:false}));
}

