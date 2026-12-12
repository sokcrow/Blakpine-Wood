/* Pies y objetivos D&D; el puerto del mundo resuelve obstáculos. */
(function(root,factory){const n=typeof module==='object'&&module.exports,api=factory(n?require('../../core/fh-spatial-area.js'):root.FHSpatialArea,n?require('./fh-dnd-content-2014.js'):root.FHDndContent2014,n?require('./fh-dnd-spell-profile.js'):root.FHDndSpellProfile);if(n)module.exports=api;else root.FHDndSpellSpatial=api;})(globalThis,function(G,D,P){
 'use strict';const ft=.3048,fail=()=>{throw Error('DND_SPELL_SPATIAL');};
 const position=(s,id,world)=>(id==='player'?s.player:s.actors[id])?.jarDormant||(id==='player'?s.player:s.actors[id])?.arcanaIsolated||(id==='player'?s.player:s.actors[id])?.scenePocket||(id==='player'?s.player:s.actors[id])?.transitReturn?.ready===false||((id==='player'?s.player:s.actors[id])?.scenePlane??'material')!==(s.player.scenePlane??'material')?null:id==='player'?world.playerPosition():s.actors[id]?.mapParticipant?.position;
 function area(spell,from,to,world,profile=null){
  const def=(profile||P.resolve({level:1},spell)).area;if(!def)return null;
  const source=world.point(from),destination=world.point(to);
  if(!G.point(source)||!G.point(destination))fail();
  const self=spell.range==='Self',shape=def.shape;
  const direction=def.anchor==='center'?{x:0,y:0,z:1}:{x:destination.x-source.x,y:destination.y-source.y,z:destination.z-source.z};
  const origin=def.anchor==='center'?{...destination,z:destination.z-def.sizeFt*ft/2}:self?source:destination;
  if(!['sphere','cone','cube','line','cylinder'].includes(shape))fail();
  const spec={shape,origin,direction:shape==='sphere'||shape==='cylinder'?{x:0,y:0,z:1}:direction,size:def.sizeFt*ft};
  if(['line','cube','cylinder'].includes(shape)){
   if(!Number.isFinite(def.heightFt)||def.heightFt<=0)fail();spec.height=def.heightFt*ft;
   if(shape!=='cylinder')spec.width=def.widthFt*ft;
  }
  return {spec,volume:G.create(spec),origin:self?from:to};
 }
 function reaches(field,to,world,aroundCorners=false){
  if(world.canAffect(field.origin,to)===true)return true;
  if(!aroundCorners||field.origin.floor!==to.floor)return false;
  const step=2.5*ft,origin=field.origin;
  if(!field.spreadPoints){
   const queue=[{...origin}],seen=new Set(['0,0']),cells=[[0,0]],points=[];
   for(let at=0;at<queue.length;at++){
    const p=queue[at],[x,z]=cells[at];points.push(p);
    for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
     const nx=x+dx,nz=z+dz,key=nx+','+nz;if(seen.has(key))continue;
     const q={...origin,x:origin.x+nx*step,z:origin.z+nz*step};
     if(!field.volume.contains(world.point(q)))continue;
     if(world.canAffect(p,q)!==true)continue;
     seen.add(key);queue.push(q);cells.push([nx,nz]);
    }
   }
   field.spreadPoints=points;
  }
  return field.spreadPoints.some(p=>Math.hypot(p.x-to.x,p.z-to.z)<=step*Math.SQRT2+1e-7&&world.canAffect(p,to)===true);
 }
 function selection(spell,profile,points,world,{preview=false}={}){
  const rule=spell.area_selection;
  if(!Array.isArray(points)||!points.length||points.length>rule.max||!preview&&points.length<rule.min)fail();
  const first=world.point(points[0]);if(!G.point(first))fail();
  const normalized=points.map(p=>{
   if(!G.point(world.point(p)))fail();
   if(!rule.snap)return {...p};
   const size=profile.area.sizeFt*ft,anchor=points[0];
   return {...p,x:anchor.x+Math.round((p.x-anchor.x)/size)*size,z:anchor.z+Math.round((p.z-anchor.z)/size)*size,y:(anchor.y||0)+Math.round(((p.y||0)-(anchor.y||0))/size)*size};
  });
  const absolute=normalized.map(p=>world.point(p));
  if(absolute.some((p,i)=>absolute.slice(0,i).some(q=>G.distance(p,q)<=1e-7)))fail();
  if(rule.adjacentFaces&&!preview&&points.length>1){
   const size=profile.area.sizeFt*ft;
   const adjacent=(p,q)=>{const delta=['x','y','z'].map(k=>Math.abs(p[k]-q[k]));return delta.filter(d=>d<1e-7).length===2&&delta.some(d=>Math.abs(d-size)<1e-7);};
   if(absolute.some((p,i)=>!absolute.some((q,j)=>i!==j&&adjacent(p,q))))fail();
  }
  return normalized;
 }
 function resolve(state,request,world,reach,{preview=false}={}){
  if(!world||['point','playerPosition','canSee','canAffect'].some(k=>typeof world[k]!=='function'))fail();
  const spell=D.spells[request.spellId],from=position(state,request.actorId,world);
  if(!spell||!from||from.inactive||from.sleeping||from.inElevator)fail();
  const caster=request.actorId==='player'?state.player:state.actors[request.actorId],profile=P.resolve(caster,spell,{slotLevel:request.slotLevel,metamagic:request.metamagic});
  const source=world.point(from),range=reach??profile.range.feet;
  if(!G.point(source))fail();
  if(spell.area_of_effect){
   if(request.sparePlants!==undefined&&(!spell.spare_plants||typeof request.sparePlants!=='boolean'))fail();
   const points=spell.area_selection?selection(spell,profile,request.spatial?.points,world,{preview}):[request.spatial?.point];
   const fields=points.map(to=>{
    if(!to||!G.point(world.point(to))||spell.zone_requires_space&&world.canOccupy?.(to)!==true)fail();
    if(spell.range!=='Self'&&(profile.range.kind!=='sight'&&(!Number.isFinite(range)||G.distance(source,world.point(to))>range*ft+1e-7)||spell.requires_sight!==false&&world.canSee(from,to)!==true||world.canAffect(from,to)!==true))fail();
    return area(spell,from,to,world,profile);
   }),field=fields[0],to=points[0],targets=[],contexts={};
   const spec=spell.area_selection?{shape:'union',areas:fields.map(f=>f.spec)}:field.spec;
   for(const id of ['player',...Object.keys(state.actors)]){
    const at=position(state,id,world);if(!at)continue;
    if(spell.range==='Self'&&id===request.actorId)continue;
    const actor=id==='player'?state.player:state.actors[id];if(request.sparePlants&&actor.creatureType==='plant')continue;
    const applicable=fields.filter(f=>spell.followup?world.canSee(at,to)===true:f.volume.contains(world.point(at))&&reaches(f,at,world,spell.spreads_around_corners));
    const covers=applicable.map(f=>world.cover?.(f.origin,at,id)??'none').filter(c=>c!=='full');if(!covers.length)continue;
    const cover=covers.includes('none')?'none':covers.includes('half')?'half':covers[0];
    targets.push(id);contexts[id]={id,distance:G.distance(source,world.point(at))/ft,cover};
   }
   if(profile.targeting.selectInArea&&request.targets!==undefined){const chosen=request.targets;if(!Array.isArray(chosen)||chosen.length>profile.targeting.max||new Set(chosen).size!==chosen.length||chosen.some(id=>!targets.includes(id)))fail();return {targets:[...chosen],contexts:Object.fromEntries(chosen.map(id=>[id,contexts[id]])),area:field.spec};}
   return {targets,contexts,area:spec};
  }
  const targets=request.targets;if(!Array.isArray(targets)||!targets.length||targets.length>profile.targeting.max||new Set(targets).size!==targets.length)fail();
  const Z=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones;
  const contexts={},first=profile.targeting.withinFirstTargetFt?position(state,targets[0],world):null;
  if(profile.targeting.withinFirstTargetFt&&!first)fail();
  for(const id of targets){
   const to=position(state,id,world),target=id==='player'?state.player:state.actors[id],rules=profile.targeting;if(!to||!target||rules.excludeSelf&&id===request.actorId)fail();
   const creatureType=target.creatureType||(id==='player'?'humanoid':null);
   if(rules.creatureTypes&&!rules.creatureTypes.includes(creatureType)||rules.excludedCreatureTypes?.includes(creatureType))fail();
   const distance=G.distance(source,world.point(to))/ft;
   const chained=first&&id!==targets[0],origin=chained?first:from;
   if(chained){if(G.distance(world.point(first),world.point(to))/ft>rules.withinFirstTargetFt+1e-7||world.canAffect(first,to)!==true)fail();}
   else if(spell.range==='Self'?(rules.selfRadiusFt?distance>rules.selfRadiusFt+1e-7:rules.additionalRangeFt?distance>rules.additionalRangeFt+1e-7:!rules.socialFocus&&id!==request.actorId):!Number.isFinite(range)||distance>range+1e-7||world.canAffect(from,to)!==true)fail();
   if(!chained&&(spell.range!=='Self'&&spell.range!=='Touch'||rules.requiresSight)&&(world.canSee(from,to)!==true||(!spell.attack_type&&spell.requires_sight!==false||rules.requiresSight)&&Z?.obscures(state,from,to,world,caster,request.now)))fail();
   if(spell.range==='Self'&&id!==request.actorId&&world.canAffect(from,to)!==true)fail();
   const cover=world.cover?.(origin,to,id)??'none';if(cover==='full')fail();
   if(rules.withinEachOtherFt&&targets.some(other=>G.distance(world.point(to),world.point(position(state,other,world)))/ft>rules.withinEachOtherFt+1e-7))fail();
   contexts[id]={id,distance,cover,...(spell.attack_type&&Z?.obscures(state,from,to,world,caster,request.now)?{attackCannotSee:true}:{})};
  }
  return {targets:[...targets],contexts,area:null};
 }
 return Object.freeze({area,resolve,position});
});
