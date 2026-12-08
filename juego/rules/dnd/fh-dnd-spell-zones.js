/* Zonas D&D persistentes. Usa el volumen neutral y la resolución de daño existente. */
(function(root,factory){const n=typeof module==='object'&&module.exports;if(n)require('./fh-dnd-extra-spell-data.js');const api=factory(n?require('../../core/fh-spatial-area.js'):root.FHSpatialArea,n?require('./fh-dnd-content-2014.js'):root.FHDndContent2014,()=>n?require('./fh-dnd-combat.js'):root.FHDndCombat,n?require('./fh-dnd-creature-traits.js'):root.FHDndCreatureTraits,n?require('./fh-dnd-spell-profile.js'):root.FHDndSpellProfile);if(n)module.exports=api;else root.FHDndSpellZones=api;})(globalThis,function(G,D,combat,T,P){
 'use strict';
 const copy=v=>JSON.parse(JSON.stringify(v)),own=(m,id)=>Object.hasOwn(m,id)?m[id]:null;
 const set=(m,id,v)=>Object.defineProperty(m,id,{value:v,enumerable:true,writable:true,configurable:true});
 const actor=(s,id)=>id==='player'?s.player:own(s.actors,id),ids=s=>['player',...Object.keys(s.actors)];
 const position=(s,id,w)=>id==='player'?w.playerPosition():actor(s,id)?.mapParticipant?.position;
 const point=p=>p&&Number.isSafeInteger(p.floor)&&p.floor>=0&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&(p.y===undefined||Number.isFinite(p.y));
 const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const triggers=id=>D.spells[id]?.zone_triggers??(id==='cloud-of-daggers'?['entry','start']:[]);
 const supported=id=>triggers(id).length>0;
 const maintains=a=>a?.hp>0&&!a.conditions?.some(k=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(k));
 const cache=new WeakMap(),volume=z=>{if(!cache.has(z))cache.set(z,G.create(z.area));return cache.get(z);};
 function turnKey(s,now){const t=s.creatureTurns;if(!t)return 'e:'+Math.floor(now*10+1e-7);if(!Number.isSafeInteger(t.zoneEpoch))t.zoneEpoch=s.revision;return 't:'+t.zoneEpoch+':'+t.round+':'+t.at;}
 function valid(zones){
  if(zones===undefined)return true;
  if(!Array.isArray(zones)||zones.length>32||new Set(zones.map(z=>z?.id)).size!==zones.length)return false;
  return zones.every(z=>{
   if(!z||z.version!==1||!supported(z.spellId)||typeof z.id!=='string'||!z.id||z.id.length>160||typeof z.owner!=='string'||!z.owner||!Number.isSafeInteger(z.level)||z.level<D.spells[z.spellId].level||z.level>9||D.spells[z.spellId].level===0&&z.level!==0||!point(z.point)||!Number.isFinite(z.createdAt)||!Number.isFinite(z.expires)||z.expires<=z.createdAt||z.expires>z.createdAt+Math.max(P.resolve({level:1},z.spellId,{slotLevel:z.level,metamagic:'extended'}).duration.minutes,0)+1e-7||!Number.isFinite(z.nextPulse)||z.nextPulse<z.createdAt+.099999||z.nextPulse>z.expires+.100001||!['rounds','exploration'].includes(z.mode)||typeof z.turnSeen!=='string')return false;
   const def=P.resolve({level:1},z.spellId,{slotLevel:z.level}).area,near=(a,b)=>Number.isFinite(a)&&Math.abs(a-b*.3048)<1e-8;
   if(!def||!z.area||z.area.shape!==def.shape||!near(z.area.size,def.sizeFt)||!G.point(z.area.origin)||!G.point(z.area.direction)||(['cube','line','cylinder'].includes(def.shape)&&!near(z.area.height,def.heightFt))||(['cube','line'].includes(def.shape)&&!near(z.area.width,def.widthFt))||z.dc!==undefined&&(!Number.isSafeInteger(z.dc)||z.dc<1||z.dc>100)||D.spells[z.spellId].dc&&z.dc===undefined||z.lastEndEvent!==undefined&&typeof z.lastEndEvent!=='string')return false;
   try{volume(z);}catch{return false;}
   return ['lastEntry','lastStart','positions'].every(k=>plain(z[k])&&Object.keys(z[k]).length<=501&&Object.values(z[k]).every(v=>k==='positions'?point(v):typeof v==='string'&&v.length<=100));
  });
 }
 function expire(s,now){
  if(!s.spellZones?.length)return false;
  const old=s.spellZones;s.spellZones=old.filter(z=>{
   const a=actor(s,z.owner),c=a?.spellcasting?.concentration;
   const held=maintains(a);
   const time=Number.isFinite(now)&&now+1e-8>=z.expires;
   const active=held&&!time&&c?.actionId===z.id&&c.spellId===z.spellId;
   if(!active&&c?.actionId===z.id&&(!held||time))a.spellcasting.concentration=null;
   return active;
  });
  if(!s.spellZones.length)delete s.spellZones;
  return old.length!==(s.spellZones?.length||0);
 }
 function create(s,request,area,world,{dc,random=Math.random,...choices}={}){
  if(!supported(request.spellId)||!area||!world||!Number.isFinite(request.now))throw Error('DND_SPELL_ZONE');
  const a=actor(s,request.actorId),c=a?.spellcasting?.concentration;if(c?.actionId!==request.id||!Number.isFinite(c.expires))throw Error('DND_SPELL_ZONE');
  expire(s,request.now);
  const positions=Object.fromEntries(ids(s).flatMap(id=>{const at=position(s,id,world);return point(at)?[[id,copy(at)]]:[];}));
  const z={version:1,id:request.id,spellId:request.spellId,owner:request.actorId,level:request.slotLevel??D.spells[request.spellId].level,point:copy(request.spatial.point),area:copy(area),createdAt:request.now,expires:c.expires,nextPulse:request.now+.1,mode:s.creatureTurns?'rounds':'exploration',turnSeen:turnKey(s,request.now),positions,lastEntry:{},lastStart:{},...(D.spells[request.spellId].dc?{dc}:{}),...(s.lastTraitEvent?.id==='end-turn'&&s.traitActions?.length?{lastEndEvent:s.traitActions.at(-1)}:{})};
  const next=[...(s.spellZones||[]),z];if(!valid(next))throw Error('DND_SPELL_ZONE');s.spellZones=next;
  const events=[];
  if(triggers(z.spellId).includes('creation'))for(const id of ids(s))if(inside(s,z,id,world)){const e=strike(s,z,id,'creation',z.turnSeen,request.now,{random,...choices},world);if(e)events.push(e);}
  expire(s,request.now);return events;
 }
 function inside(s,z,id,world,at=position(s,id,world)){
  return point(at)&&at.floor===z.point.floor&&volume(z).contains(world.point(at))&&world.canAffect(z.point,at)===true;
 }
 function strike(s,z,id,trigger,key,now,options,world,at=position(s,id,world)){
  const owner=actor(s,z.owner);if(!maintains(owner)||owner.spellcasting?.concentration?.actionId!==z.id)return null;
  const a=actor(s,id);if(!a||a.creatureTraitState?.dead||!T.acceptsSpell(a,z.level))return null;
  if(!triggers(z.spellId).includes(trigger))return null;
  const marks=trigger==='entry'?z.lastEntry:z.lastStart,keyed=trigger==='creation'||trigger==='end'?trigger+':'+key:key;if(own(marks,id)===keyed)return null;set(marks,id,keyed);
  const peers=(s.spellZones||[]).filter(other=>other.spellId===z.spellId&&inside(s,other,id,world,at));
  const strongest=peers.reduce((best,item)=>!best||item.level>=best.level?item:best,null);
  if(strongest&&strongest!==z)return null;
  const spell=D.spells[z.spellId],profile=P.resolve(owner,z.spellId,{slotLevel:z.level}),rule=spell.zone_rules?.[trigger]||{},B=combat(),E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
  if(spell.zone_max_size&&!E.sizeAllowed({...a,size:a.size??D.monsters?.[a.bestiaryId]?.size},spell.zone_max_size))return null;
  if(rule.skipPoisonImmune&&(a.immunities?.includes('poison')||E.immunity(a,'poison')))return null;
  const ability=rule.save===false?null:spell.dc?.dc_type?.index,held=rule.autoFailIfRestrained&&a.warlockEffects?.[z.spellId]?.actionId===z.id;
  const saved=ability&&!held?B.savingThrow(a,ability,z.dc,{magical:true,conditions:(spell.on_impact||[]).flatMap(e=>e.conditions??(e.condition?[e.condition]:[])),disadvantage:spell.save_disadvantage_shapechangers===true&&(a.shapechanger===true||D.monsters?.[a.bestiaryId]?.traitNames?.includes('Shapechanger')),random:options.random,chooseLuck:id==='player'?options.chooseLuck:undefined}).success:false;
  if(!saved&&rule.consumeAction&&s.creatureTurns?.active&&s.creatureTurns.order[s.creatureTurns.at]===id)s.creatureTurns.actionsUsed=[...new Set([...(s.creatureTurns.actionsUsed||[]),id])];
  if(!saved&&rule.condition&&a.hp>0&&!E.conditionImmune(a,rule.condition,owner)){a.conditions=[...new Set([...(a.conditions||[]),rule.condition])];if(!B.dodgeEligible(a))delete a.dodging;}
  const packets=profile.damage.filter(p=>!rule.damageTypes||rule.damageTypes.includes(p.type)).map(part=>{if(!part.known)throw Error('DND_SPELL_ZONE_DAMAGE');const raw=P.rollDice(part,t=>B.rollDamage(t.count,t.sides,0,{random:options.random}));return {type:part.type,amount:ability?Math.floor(raw*T.saveDamage(a,{ability,halfOnSuccess:spell.dc.dc_success==='half',success:saved,magical:true})):raw,rolledDice:true};});
  let damage=0,damageBreakdown=[];
  if(packets.length){const result=B.resolveTurnDamage(s,id,packets,{sourceActor:owner,magical:true,spell:true,now,random:options.random,chooseTomb:options.chooseTomb,chooseFamiliarResistance:options.chooseFamiliarResistance,chooseLuck:id==='player'?options.chooseLuck:undefined,chooseEndurance:id==='player'?options.chooseEndurance:undefined});B.copyDamageResult(a,result);damage=result.damage;damageBreakdown=result.damageBreakdown;}
  if(!saved&&rule.status!==false&&owner.spellcasting?.concentration?.actionId===z.id&&a.hp>0){const A=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions;for(const effect of profile.effects.filter(e=>e.kind==='status')){if(a.warlockEffects?.[z.spellId]?.actionId===z.id)continue;if(A?.applyStatus(s,id,spell,effect,{owner:z.owner,actionId:z.id,level:z.level,now,dc:z.dc,duration:{...profile.duration,minutes:Math.min(profile.duration.minutes,z.expires-now)},random:options.random})){const c=owner.spellcasting.concentration;c.targets=[...new Set([...(c.targets||[]),id])];}}}
  return {zoneId:z.id,spellId:z.spellId,targetId:id,trigger,saved,damage,damageBreakdown};
 }
 function sync(s,{world,now,route=null,random=Math.random,...choices}={}){
  let changed=expire(s);const events=[];
  if(!s.spellZones?.length)return {changed,events};
  if(!world||!Number.isFinite(now))throw Error('DND_SPELL_ZONE');
  const key=turnKey(s,now),mode=s.creatureTurns?'rounds':'exploration',options={random,...choices};
  for(const z of [...s.spellZones]){
   if(!s.spellZones?.includes(z))continue;
   if(z.mode!==mode){z.mode=mode;z.nextPulse=now+.1;changed=true;}
   if(now+1e-8<z.createdAt)continue;
   const live=now+1e-8<z.expires,start=live&&!!s.creatureTurns?.active&&z.turnSeen!==key;
   const endId=s.lastTraitEvent?.id==='end-turn'&&s.creatureTurns&&!s.creatureTurns.active?s.lastTraitEvent.actorId:null,endEvent=endId?s.traitActions?.at(-1):null;
   if(live&&endEvent&&endEvent!==z.lastEndEvent){z.lastEndEvent=endEvent;changed=true;if(inside(s,z,endId,world)){const e=strike(s,z,endId,'end',endEvent,now,options,world);if(e)events.push(e);}}
   if(start){z.turnSeen=key;changed=true;}
   for(const id of route?[route.id]:ids(s)){
    const at=route?.id===id?route.to:position(s,id,world),before=route?.id===id?route.from:own(z.positions,id);
    if(!point(at))continue;
    const isInside=inside(s,z,id,world,at),wasInside=before&&inside(s,z,id,world,before);
    if(!isInside&&actor(s,id)?.warlockEffects?.[z.spellId]?.actionId===z.id&&actor(s,id).warlockEffects[z.spellId].zoneBound){const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;E.removeStatus(actor(s,id),z.spellId);changed=true;}
    let crossed=isInside&&!wasInside,entryPoint=at;
    if(!wasInside&&before&&before.floor===at.floor&&at.floor===z.point.floor&&route?.id===id&&route.kind!=='teleport'){
     const hit=volume(z).segmentEntry(world.point(before),world.point(at));
     if(hit){const entry={floor:at.floor,x:hit.x,z:hit.z,y:(before.y||0)+((at.y||0)-(before.y||0))*hit.fraction};crossed=world.canAffect(z.point,entry)===true;entryPoint=entry;}
    }
    if(live&&crossed&&(!D.spells[z.spellId].zone_continuous||isInside)){const e=strike(s,z,id,'entry',key,now,options,world,entryPoint);if(e){events.push(e);changed=true;}}
    if(start&&s.creatureTurns.order[s.creatureTurns.at]===id&&isInside){const e=strike(s,z,id,'start',key,now,options,world);if(e){events.push(e);changed=true;}}
    if(!before||JSON.stringify(own(z.positions,id))!==JSON.stringify(at)){set(z.positions,id,copy(at));changed=true;}
   }
   if(mode==='exploration'&&now+1e-8>=z.nextPulse){
    const last=Math.min(now,z.expires-1e-7);let count=0;
    while(z.nextPulse<=last+1e-8&&count++<20){
     const pulseKey='e:'+Math.floor(z.nextPulse*10+1e-7);
     for(const id of ids(s))if(inside(s,z,id,world)){const phases=D.spells[z.spellId].zone_rules?.start&&D.spells[z.spellId].zone_rules?.end?['start','end']:[triggers(z.spellId).includes('start')?'start':'end'];for(const phase of phases){const e=strike(s,z,id,phase,pulseKey,z.nextPulse,options,world);if(e)events.push(e);}}
     z.nextPulse+=.1;
    }
    changed=true;
   }
   for(const map of [z.positions,z.lastEntry,z.lastStart])for(const id of Object.keys(map))if(!actor(s,id)){delete map[id];changed=true;}
   if(expire(s,now))changed=true;
  }
  // Efectos ambientales continuos: restablecer de inmediato si se sale de una zona superpuesta.
  for(const id of route?[route.id]:ids(s)){
   const a=actor(s,id);if(!a||!a.hp)continue;
   const at=route?.id===id?route.to:position(s,id,world),bySpell=new Map();
   for(const z of s.spellZones||[]){const spell=D.spells[z.spellId];if(!spell.zone_continuous||z.createdAt>now+1e-8||z.expires<=now||!inside(s,z,id,world,at))continue;const previous=bySpell.get(z.spellId);if(!previous||z.level>=previous.level)bySpell.set(z.spellId,z);}
   for(const [spellId,z] of bySpell){if(a.warlockEffects?.[spellId]?.actionId===z.id)continue;const A=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions,source=actor(s,z.owner),spell=D.spells[spellId],profile=P.resolve(source,spellId,{slotLevel:z.level});for(const effect of profile.effects.filter(e=>e.kind==='status'))if(A.applyStatus(s,id,spell,effect,{owner:z.owner,actionId:z.id,level:z.level,now,dc:z.dc,duration:{...profile.duration,minutes:Math.min(profile.duration.minutes,z.expires-now)},random})){const c=source.spellcasting.concentration;c.targets=[...new Set([...(c.targets||[]),id])];changed=true;}}
  }
  if(events.length)s.lastZoneEvents=events.slice(-100);
  return {changed,events};
 }
 function stop(state,owner='player'){
  const s=copy(state),a=actor(s,owner);if(!a?.spellcasting?.concentration)throw Error('DND_SPELL_CONCENTRATION');
  a.spellcasting.concentration=null;expire(s);s.revision++;return s;
 }
 const visuals=(s,now)=>(s.spellZones||[]).filter(z=>!Number.isFinite(now)||z.expires>now).map(z=>({id:z.id,spellId:z.spellId,point:z.point,area:z.area}));
 return Object.freeze({supported,valid,create,expire,sync,stop,visuals});
});
