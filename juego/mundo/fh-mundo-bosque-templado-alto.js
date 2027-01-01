/* Opt-in native supplementary canopy; never changes original terrain, props or default ecology. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHMundoBosqueTempladoAlto=api;})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),finite=Number.isFinite;
  function seg(p,a,b){const x=b[0]-a[0],z=b[1]-a[1],n=x*x+z*z,t=n?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/n)):0;return D(p,[a[0]+x*t,a[1]+z*t]);}
  function pathGap(p,q){return Math.min(...q.slice(1).map((b,i)=>seg(p,q[i],b)));}
  function signedPoly(p,q){let inside=false;for(let i=0,j=q.length-1;i<q.length;j=i++)if((q[i][1]>p[1])!==(q[j][1]>p[1])&&p[0]<(q[j][0]-q[i][0])*(p[1]-q[i][1])/(q[j][1]-q[i][1])+q[i][0])inside=!inside;const d=Math.min(...q.map((a,i)=>seg(p,a,q[(i+1)%q.length])));return inside?-d:d;}
  function zone(o){if(point(o?.p??o?.center)&&finite(o?.r??o?.radius)&&(o.r??o.radius)>0)return p=>D(p,o.p??o.center)-(o.r??o.radius);if(Array.isArray(o?.polygon)&&o.polygon.length>=3&&o.polygon.every(point))return p=>signedPoly(p,o.polygon);if(Array.isArray(o?.path)&&o.path.length>=2&&o.path.every(point)&&finite(o.width)&&o.width>0)return p=>pathGap(p,o.path)-o.width/2;return null;}
  const norm=s=>typeof s==='string'?s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[ -]+/g,'_'):'';
  function draft({Lugar,land,seed,biome,bounds,originMetric=[0,0],roads=[],clearings=[],reservations=[],existing=[],namespace='forest-canopy'}={}){
    const fail=reason=>({ok:false,reason,props:[],diagnostics:null}),empty=reason=>({ok:true,reason,props:[],diagnostics:{attempts:0,added:0,profile:'temperate-tall-v1'}});
    if(!['bosque_templado','bosque_templado_caducifolio','temperate','temperate_forest','bosque_mixto_templado'].includes(norm(biome)))return empty('not_explicit_temperate_forest');
    if(!Lugar?.things?.tree||typeof Lugar.noise!=='function'||typeof Lugar.certifyDryDisk!=='function'||typeof Lugar.certifySlopeDisk!=='function'||!land?.ground||!land?.water||!finite(land.half)||!Number.isSafeInteger(seed)||!point(originMetric)||!Array.isArray(bounds)||bounds.length!==4||!bounds.every(finite)||bounds[0]>=bounds[2]||bounds[1]>=bounds[3]||Math.max(...bounds.map(Math.abs))>land.half||typeof namespace!=='string'||!namespace||namespace.length>64||!Array.isArray(roads)||!Array.isArray(clearings)||!Array.isArray(reservations)||!Array.isArray(existing))return fail('invalid_context');
    if(roads.some(o=>!Array.isArray(o?.points)||o.points.length<2||!o.points.every(point)||!finite(o.width)||o.width<=0)||existing.some(o=>!o||typeof o.id!=='string'||!o.id||!finite(o.x)||!finite(o.z)||typeof Lugar.things[o.kind]!=='function')||new Set(existing.map(o=>o.id)).size!==existing.length)return fail('invalid_native_reservation');
    const exclusions=[...clearings,...reservations].map(zone);if(exclusions.some(v=>!v))return fail('invalid_clearing');
    const eff=seed+7001;if(!Number.isSafeInteger(eff))return fail('invalid_seed');const [x0,z0,x1,z1]=bounds,[ox,oz]=originMetric,ds=4.4,i0=Math.ceil((x0+ox)/ds),i1=Math.floor((x1+ox)/ds),j0=Math.ceil((z0+oz)/ds),j1=Math.floor((z1+oz)/ds);if(![i0,i1,j0,j1].every(Number.isSafeInteger)||(i1-i0+1)*(j1-j0+1)>4096)return fail('candidate_window_too_large');
    function rand(i,j,s){let n=Math.imul(eff^s,0x9e3779b1)^Math.imul(i,73856093)^Math.imul(j,19349663);n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296;}
    function geom(o){const solids=Lugar.things[o.kind]({...o,ground:land.ground});if(!Array.isArray(solids)||!solids.length)throw Error('native_model_missing');const vs=solids.flatMap(s=>s.faces.flat()),ground=land.ground(o.x,o.z).y,rad=Math.max(...vs.map(v=>D([o.x,o.z],[v[0],v[2]]))),physical=solids.filter(s=>!s.ghost),pr=Math.max(0,...physical.flatMap(s=>s.faces.flat().map(v=>D([o.x,o.z],[v[0],v[2]])))),top=Math.max(...vs.map(v=>v[1]))-ground;if(![ground,rad,pr,top].every(finite))throw Error('native_model_invalid');return {o,rad,pr,top,physical,solids};}
    try{
      const old=existing.map(geom),oldTrees=old.filter(v=>v.o.kind==='tree'&&v.o.tipo==='roble'),used=new Set(existing.map(o=>o.id)),canopy=[],rejections={};let attempts=0;const reject=k=>{rejections[k]=(rejections[k]??0)+1;};
      if(!oldTrees.length)return empty('no_native_broadleaf_context');
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
        const x=i*ds-ox+(rand(i,j,1)-.5)*3.2,z=j*ds-oz+(rand(i,j,2)-.5)*3.2,p=[x,z];
        if(x<x0||x>x1||z<z0||z>z1)continue;
        const neighbors=oldTrees.filter(v=>D([v.o.x,v.o.z],p)<16).length,g=land.ground(x,z),slope=Math.atan2(Math.hypot(g.n[0],g.n[2]),g.n[1])*180/Math.PI,cluster=.63*Lugar.noise((x+ox+13)/30,(z+oz-21)/30,eff)+.25*Lugar.noise((x+ox)/12,(z+oz)/12,eff+7)+.12*Lugar.noise((x+ox)/5,(z+oz)/5,eff+11),interior=neighbors>=3&&cluster>.36;
        if(!interior||rand(i,j,3)>Math.min(.88,.32+cluster*.7))continue;
        attempts++;const roll=rand(i,j,4),h=12.5+roll*5.5,r=.34+roll*.26,t={kind:'tree',tipo:'roble',id:`${namespace}:${eff}:${i}:${j}`,x,z,h,r,seed:1+Math.floor(rand(i,j,8)*2147483645)};
        if(used.has(t.id)){reject('stable_id_exists');continue;}const m=geom(t);
        if(slope>34||!Lugar.certifyDryDisk({land,pools:[],x,z,r:m.pr+.35})||!Lugar.certifySlopeDisk({land,x,z,r:m.pr+.35,minNormalY:Math.cos(34*Math.PI/180)})){reject('grade-or-water');continue;}
        if(!m.physical.some(s=>s.mat==='corteza'&&s.lo[1]<=g.y&&s.hi[1]>g.y+2)||m.solids.filter(s=>s.mat==='hoja').some(s=>!s.ghost)){reject('native-support');continue;}
        if(x-m.rad<x0||x+m.rad>x1||z-m.rad<z0||z+m.rad>z1||roads.some(o=>pathGap(p,o.points)<=m.rad+o.width/2+.4)||exclusions.some(d=>d(p)<=m.rad+.35)){reject('road-glade-bounds');continue;}
        if(old.some(v=>D(p,[v.o.x,v.o.z])<=m.pr+v.pr+.4)||canopy.some(v=>D(p,[v.o.x,v.o.z])<Math.max(5.4,m.rad*.56+v.rad*.56,m.pr+v.pr+.4))){reject('native-spacing');continue;}
        used.add(t.id);canopy.push(m);
      }
      return {ok:true,reason:null,props:canopy.map(v=>v.o),diagnostics:{profile:'temperate-tall-v1',attempts,added:canopy.length,rejections,nativeMeshTopRangeM:canopy.length?[Math.min(...canopy.map(v=>v.top)),Math.max(...canopy.map(v=>v.top))]:null},reservations:canopy.map(v=>({id:v.o.id,center:[v.o.x,v.o.z],crownRadius:v.rad,physicalRadius:v.pr,actualTopM:v.top}))};
    }catch{return fail('native_geometry_failed');}
  }
  return Object.freeze({draft});
});
