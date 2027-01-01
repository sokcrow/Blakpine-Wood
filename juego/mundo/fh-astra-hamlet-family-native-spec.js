/* Portable ordinary native house spec; exact one-story bedrooms, full-size single
 * native furnish.cama per berth, no post-place injection. Requires audited opt-in
 * Lugar portalHeight provider (2.23m interior portals) and retained default semantics.
 * Host supplies approved terrain foundation, lot/reservations and approach separately. */
(function(root,factory){'use strict';const api=Object.freeze(factory());if(typeof module==='object'&&module.exports)module.exports=api;else root.FHAstraHamletFamilyNativeSpec=api;})(globalThis,function(){'use strict';
const BED={w:.95,d:2.1,z:3.10,yaw:Math.PI},PI=Math.PI;
const variants=Object.freeze({4:{w:11,d:8.6,left:[-3.5,-1.7],right:[1.7,3.5]},5:{w:11.8,d:8.6,left:[-4.6,-3,-1.4],right:[1.7,3.5]},6:{w:12.8,d:8.6,left:[-4.9,-3.2,-1.5],right:[1.5,3.2,4.9]}});
function descriptor({id,origin,yaw,y,capacity}={}){
 const v=variants[capacity];if(typeof id!=='string'||!id||!Array.isArray(origin)||origin.length!==2||!origin.every(Number.isFinite)||![yaw,y].every(Number.isFinite)||!Number.isInteger(capacity)||!v)throw Error('family_native_spec_input');
 const W=v.w/2,D=v.d/2,room=n=>id+':'+n,tint=['#89784f','#8d6d5c','#7d855c','#798567','#a18a69','#7f8794'],leftDoor=-3.5,rightDoor=3,tableX=3.35,tableW=capacity===6?2.4:2.1;
 const beds=[...v.left,...v.right].map((x,i)=>({kind:'cama',x,z:BED.z,w:BED.w,d:BED.d,yaw:BED.yaw,tint:tint[i]}));
 const stools=capacity===4?[tableX-.45]:capacity===5?[tableX-.50,tableX+.47]:[tableX-.72,tableX,tableX+.72];
 return {kind:'casa',id,name:'Casa rural familiar',x:origin[0],z:origin[1],y,yaw,w:v.w,d:v.d,floors:1,high:2.7,pitch:.55,cumbre:'x',seed:73,tone:'#d2bda0',roof:'#ad935f',table:false,
 doors:[{side:0,at:.5,w:1.2,h:2.2,opens:'fuera'}],
 windows:[{side:0,at:.18,w:.75,h:.8,y:1.15},{side:0,at:.82,w:.75,h:.8,y:1.15},{side:1,at:.72,w:.72,h:.78,y:1.15},{side:3,at:.29,w:.72,h:.78,y:1.15}],
 tabiques:[{a:[-W+.12,0],b:[W-.12,0],t:.17,doors:[{at:leftDoor+W-.12,w:1.2,portalHeight:2.23,room:room('dormitorio-1')},{at:rightDoor+W-.12,w:1.2,portalHeight:2.23,room:room('dormitorio-2')}]},{a:[0,.085],b:[0,D-.12],t:.17,doors:[]}],
 rooms:[{id:room('sala'),floor:0,rect:[-W+.18,W-.18,-D+.18,-.085]},{id:room('dormitorio-1'),floor:0,rect:[-W+.18,-.085,.085,D-.18]},{id:room('dormitorio-2'),floor:0,rect:[.085,W-.18,.085,D-.18]}],
 hogar:{x:-W+1.05,z:-2.50,yaw:0},furnish:[{kind:'table',x:tableX,z:-2.95,w:tableW,d:.80},{kind:'banca',x:tableX,z:-1.88,w:2.16,yaw:PI,respaldo:true},
 ...stools.map(x=>({kind:'stool',x,z:-3.85})),
 {kind:'mostrador',x:-2.90,z:-3.65,w:1.35,d:.55,yaw:0},{kind:'estante',x:-W+1.48,z:-3.67,w:.85,h:1.4,despensa:true,trae:'mixto',yaw:0},{kind:'lena',x:-W+.80,z:-.70,w:1,yaw:PI/2},
 {kind:'baul',x:-W+.72,z:1.05,yaw:PI/2},{kind:'baul',x:W-.82,z:1.05,yaw:-PI/2},...beds]};
}
return {descriptor,provider:'fh-mundo-lugar.js',providerBlob:'9881823f8ba9186658f73a38283eb8062fab94b9',recipeId:'astra:hamlet-native-singles:portal-height:v1',capacityVariants:Object.freeze([4,5,6]),siteAuthorityRequired:true,registryAdmission:false};
});