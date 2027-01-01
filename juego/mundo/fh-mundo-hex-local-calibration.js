(function(root,factory){
 'use strict';
 if(typeof module==='object'&&module.exports){
  const crypto=require('crypto');
  module.exports=factory(require('./fh-mundo-hex.js'),x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex'));
 }else{
  root.FHMundoHexLocalCalibration=factory(root.FHMundoHex,null,async x=>{
   if(root.isSecureContext!==true||!root.crypto?.subtle||typeof root.TextEncoder!=='function')throw new RangeError('local_calibration_crypto_unavailable');
   const bytes=new root.TextEncoder().encode(JSON.stringify(x));
   const digest=await root.crypto.subtle.digest('SHA-256',bytes);
   return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  });
 }
})(typeof globalThis==='object'?globalThis:this,function(Coarse,hashSync,hashAsync){
// Candidate pure local partition calibration. No implicit Eirden origin, no atlas writes,
// no physical settlement placement. Regional 4828.032m travel lattice is separate.
'use strict';
const SPACING=500,ROW=Math.sqrt(3)/2*SPACING,RADIUS=SPACING/Math.sqrt(3),AREA=Math.sqrt(3)/2*SPACING**2,LIMIT=Coarse.AXIAL_LIMIT,EPS_CELLS=2e-10;
const id=x=>typeof x==='string'&&x.length>0&&x.length<256,finite=x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1e7,zero=x=>x===0?0:x,fail=x=>{throw new RangeError(x);};
const tickets=new WeakSet(),pair=x=>Array.isArray(x)&&x.length===2&&finite(x[0])&&finite(x[1]);
function prepare({worldId,atlasVersion,partitionVersion,originMetric,orientationRad,centerSpacingM,authorize}={}){
 if(![worldId,atlasVersion,partitionVersion].every(id)||!pair(originMetric)||!Number.isFinite(orientationRad)||Math.abs(orientationRad)>Math.PI*2||centerSpacingM!==SPACING||typeof authorize!=='function')fail('explicit_local_calibration_required');
 const contract=Object.freeze({schema:'local-hex-partition-calibration-v1',worldId,atlasVersion,partitionVersion,originMetric:Object.freeze(originMetric.map(zero)),orientationRad:zero(orientationRad),centerSpacingM:SPACING,shape:'pointy',areaM2:AREA,areaHa:AREA/10000,nestsRegionalHex:false,maxAbsoluteMetricM:1e7,tiePolicy:'cube-round-nearest-positive-half-then-q-r-s-priority_with_2e-10_cell_tolerance',physicalCertified:false,proposalOnly:true});
 return {contract,authorize};
}
function admit({contract,authorize},calibrationId){
 if(authorize(Object.freeze({...contract,calibrationId}))!==true)fail('local_calibration_not_authorized');
 const c=Object.freeze({...contract,calibrationId});tickets.add(c);return c;
}
function checked(c){if(!tickets.has(c))fail('local_calibration_capability');}
function identity(c,p){checked(c);if(!p||p.worldId!==c.worldId||p.atlasVersion!==c.atlasVersion||p.partitionVersion!==c.partitionVersion||p.calibrationId!==c.calibrationId)fail('local_partition_identity');}
function axial(q,r){if(!Number.isSafeInteger(q)||!Number.isSafeInteger(r)||Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))>LIMIT)fail('local_axial_range');return{q:zero(q),r:zero(r)};}
const nearHalf=v=>{const half=Math.floor(v)+.5;return Math.abs(v-half)<=EPS_CELLS?half:v;};
// Same cube rounding/restoration as existing Coarse.metricToAxial, made explicit
// at local scale: orientation inversion can perturb exact shared edges at machine precision.
// The declared tolerance resolves ties identically, not by cell lookup order.
function rounded(q0,r0){const s0=-q0-r0,q=nearHalf(q0),r=nearHalf(r0),s=nearHalf(s0),qi=Math.round(q),ri=Math.round(r),si=Math.round(s),dq=Math.abs(qi-q),dr=Math.abs(ri-r),ds=Math.abs(si-s),m=Math.max(dq,dr,ds);if(m-dq<=EPS_CELLS)return axial(-ri-si,ri);if(m-dr<=EPS_CELLS)return axial(qi,-qi-si);return axial(qi,ri);}
function pointIdentity(c){return{worldId:c.worldId,atlasVersion:c.atlasVersion,partitionVersion:c.partitionVersion,calibrationId:c.calibrationId};}
function center(c,q,r){checked(c);axial(q,r);const x=SPACING*(q+r/2),z=ROW*r,a=Math.cos(c.orientationRad),b=Math.sin(c.orientationRad),X=zero(c.originMetric[0]+x*a-z*b),Z=zero(c.originMetric[1]+x*b+z*a);if(!finite(X)||!finite(Z))fail('local_center_range');return Object.freeze({...pointIdentity(c),q:zero(q),r:zero(r),x:X,z:Z,localHexId:JSON.stringify(['local500',c.worldId,c.atlasVersion,c.partitionVersion,c.calibrationId,zero(q),zero(r)]),load3D:false});}
function locate(c,p){identity(c,p);if(!finite(p.x)||!finite(p.z))fail('local_point_range');const dx=p.x-c.originMetric[0],dz=p.z-c.originMetric[1],a=Math.cos(c.orientationRad),b=Math.sin(c.orientationRad),x=dx*a+dz*b,z=-dx*b+dz*a,r=z/ROW,q=x/SPACING-r/2;const cell=rounded(q,r);return center(c,cell.q,cell.r);}
function groupRefs(c,refs,authorizeRef){checked(c);if(!Array.isArray(refs)||refs.length>20000||typeof authorizeRef!=='function')fail('local_ref_authority');const ids=new Set(),groups=new Map();for(const ref of refs){if(!id(ref?.id)||ids.has(ref.id)||!pair(ref.metricPosition))fail('local_ref_invalid');const input=Object.freeze({id:ref.id,metricPosition:Object.freeze(ref.metricPosition.map(zero)),...pointIdentity(c)});if(authorizeRef(input)!==true)fail('local_ref_denied');ids.add(ref.id);const cell=locate(c,{...pointIdentity(c),x:input.metricPosition[0],z:input.metricPosition[1]});if(!groups.has(cell.localHexId))groups.set(cell.localHexId,{cell,refs:[]});groups.get(cell.localHexId).refs.push(input);}
 return Object.freeze([...groups.values()].sort((a,b)=>a.cell.q-b.cell.q||a.cell.r-b.cell.r).map(g=>Object.freeze({cell:g.cell,refs:Object.freeze(g.refs.sort((a,b)=>a.id.localeCompare(b.id))),load3D:false,physicalCertified:false})));
}
function calibrate(options){
 if(!hashSync)return calibrateAsync(options);
 const proposal=prepare(options);
 return admit(proposal,hashSync(proposal.contract));
}
async function calibrateAsync(options){
 const proposal=prepare(options);
 return admit(proposal,hashSync?hashSync(proposal.contract):await hashAsync(proposal.contract));
}
return {calibrate,calibrateAsync,center,locate,groupRefs,SPACING,AREA,RADIUS};
});
