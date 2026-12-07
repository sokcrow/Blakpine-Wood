/* Pies y objetivos D&D; el puerto del mundo resuelve obstáculos. */
(function(root,factory){const n=typeof module==='object'&&module.exports,api=factory(n?require('../../core/fh-spatial-area.js'):root.FHSpatialArea,n?require('./fh-dnd-content-2014.js'):root.FHDndContent2014,n?require('./fh-dnd-spell-profile.js'):root.FHDndSpellProfile);if(n)module.exports=api;else root.FHDndSpellSpatial=api;})(globalThis,function(G,D,P){
 'use strict';const ft=.3048,fail=()=>{throw Error('DND_SPELL_SPATIAL');};
 const position=(s,id,world)=>id==='player'?world.playerPosition():s.actors[id]?.mapParticipant?.position;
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
 function resolve(state,request,world,reach){
  if(!world||['point','playerPosition','canSee','canAffect'].some(k=>typeof world[k]!=='function'))fail();
  const spell=D.spells[request.spellId],from=position(state,request.actorId,world);
  if(!spell||!from||from.inactive||from.sleeping||from.inElevator)fail();
  const caster=request.actorId==='player'?state.player:state.actors[request.actorId],profile=P.resolve(caster,spell,{slotLevel:request.slotLevel,metamagic:request.metamagic});
  const source=world.point(from),range=reach??profile.range.feet;
  if(!G.point(source))fail();
  if(spell.area_of_effect){
   const to=request.spatial?.point;if(!to)fail();
   if(spell.range!=='Self'&&(!Number.isFinite(range)||G.distance(source,world.point(to))>range*ft+1e-7||spell.requires_sight!==false&&world.canSee(from,to)!==true||world.canAffect(from,to)!==true))fail();
   const field=area(spell,from,to,world,profile),targets=[],contexts={};
   for(const id of ['player',...Object.keys(state.actors)]){
    const at=position(state,id,world);if(!at)continue;
    if(spell.range==='Self'&&id===request.actorId)continue;
    if(spell.followup?world.canSee(at,to)!==true:!field.volume.contains(world.point(at))||world.canAffect(field.origin,at)!==true)continue;
    const cover=world.cover?.(field.origin,at,id)??'none';if(cover==='full')continue;
    targets.push(id);contexts[id]={id,distance:G.distance(source,world.point(at))/ft,cover};
   }
   if(profile.targeting.selectInArea&&request.targets!==undefined){const chosen=request.targets;if(!Array.isArray(chosen)||chosen.length>profile.targeting.max||new Set(chosen).size!==chosen.length||chosen.some(id=>!targets.includes(id)))fail();return {targets:[...chosen],contexts:Object.fromEntries(chosen.map(id=>[id,contexts[id]])),area:field.spec};}
   return {targets,contexts,area:field.spec};
  }
  const targets=request.targets;if(!Array.isArray(targets)||!targets.length||targets.length>profile.targeting.max||new Set(targets).size!==targets.length)fail();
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
   if(!chained&&(spell.range!=='Self'&&spell.range!=='Touch'||rules.requiresSight)&&world.canSee(from,to)!==true)fail();
   if(spell.range==='Self'&&id!==request.actorId&&world.canAffect(from,to)!==true)fail();
   const cover=world.cover?.(origin,to,id)??'none';if(cover==='full')fail();
   if(rules.withinEachOtherFt&&targets.some(other=>G.distance(world.point(to),world.point(position(state,other,world)))/ft>rules.withinEachOtherFt+1e-7))fail();
   contexts[id]={id,distance,cover};
  }
  return {targets:[...targets],contexts,area:null};
 }
 return Object.freeze({area,resolve,position});
});
