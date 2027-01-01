/* Ported native rural service recipes. Geometry and furniture only; caller
 * must certify the terrain foundation, access and lot reservations. No census,
 * stock/tribute ledger, warehouse dispatch, or default registry activation. */
(function(root,factory){'use strict';const api=Object.freeze(factory());if(typeof module==='object'&&module.exports)module.exports=api;else root.FHMundoVillaServiciosNative=api;})(globalThis,function(){'use strict';
 const roles=Object.freeze(['granero','administrador']),PI=Math.PI;
 const dims=Object.freeze({granero:Object.freeze({w:9,d:7.2}),administrador:Object.freeze({w:9.4,d:7.6})});
 function key(role){if(role==='jefe'||role==='headman')return 'administrador';if(role==='granary')return 'granero';if(!roles.includes(role))throw Error('villa_service_role');return role;}
 function dimensions(role){return {...dims[key(role)]};}
 function descriptor({role,id,origin=[0,0],yaw=0,y=0,seed=57}={}){
  role=key(role);if(typeof id!=='string'||!id||!Array.isArray(origin)||origin.length!==2||!origin.every(Number.isFinite)||![yaw,y].every(Number.isFinite)||!Number.isInteger(seed))throw Error('villa_service_input');
  const {w,d}=dimensions(role),W=w/2,D=d/2;
  const base={kind:'casa',id,serviceRole:role,x:origin[0],z:origin[1],y,yaw,w,d,floors:1,seed,table:false,postigos:false,cumbre:'x',rooms:[{id:id+':interior',floor:0,rect:[-W+.18,W-.18,-D+.18,D-.18]}]};
  if(role==='granero')return {...base,name:'Granero comunal de tributo',high:3,pitch:.68,tone:'#b59a70',roof:'#89734e',chimney:false,
   doors:[{side:0,at:.5,w:1.8,h:2.25,opens:'fuera'}],
   windows:[{side:2,at:.25,w:.52,h:.52,y:2.2},{side:2,at:.75,w:.52,h:.52,y:2.2}],
   furnish:[
    {kind:'estante',x:-3.85,z:.85,w:3,h:1.65,yaw:PI/2,trae:'comida',seed},
    {kind:'estante',x:3.85,z:.85,w:3,h:1.65,yaw:-PI/2,trae:'comida',seed:seed+1},
    {kind:'crate',x:-2.8,z:2.65,s:.85,h:.72,tipo:'caja'},{kind:'crate',x:-1.65,z:2.65,s:.85,h:.72,tipo:'caja'},
    {kind:'barrel',x:2.8,z:2.65,r:.36,h:.95,tipo:'cerrado'},{kind:'barrel',x:1.65,z:2.65,r:.36,h:.95,tipo:'cerrado'},
    {kind:'costal',x:-3.2,z:-2.15,trae:'trigo'},{kind:'costal',x:3.2,z:-2.15,trae:'trigo'}
   ]};
  return {...base,name:'Casa del jefe y salón comunal',high:2.95,pitch:.57,tone:'#d8c3a4',roof:'#a08155',chimney:false,
   doors:[{side:0,at:.5,w:1.4,h:2.2,opens:'fuera'}],
   windows:[{side:0,at:.19,w:.78,h:.8,y:1.05},{side:0,at:.81,w:.78,h:.8,y:1.05},{side:1,at:.35,w:.85,h:.84,y:1.05},{side:3,at:.35,w:.85,h:.84,y:1.05},{side:2,at:.25,w:.78,h:.8,y:1.1},{side:2,at:.75,w:.78,h:.8,y:1.1}],
   furnish:[
    {kind:'banca',x:-3.55,z:-.25,w:3.15,yaw:PI/2},{kind:'banca',x:3.55,z:-.25,w:3.15,yaw:-PI/2},
    {kind:'table',x:0,z:2.25,w:3.25,d:.9},{kind:'banca',x:0,z:3.20,w:3.05,yaw:PI},
    {kind:'baul',x:3.5,z:2.85,yaw:PI},{kind:'estante',x:-3.65,z:2.85,w:1.25,h:1.45,yaw:PI,despensa:true}
   ]};
 }
 function catalogue(seed=57){return Object.fromEntries(roles.map((role,i)=>[role,descriptor({role,id:'villa-service-template-'+role,seed:seed+i})]));}
 return {roles,dimensions,descriptor,catalogue,siteAuthorityRequired:true,registryAdmission:false,recipeId:'villa-native-services-v1'};
});
