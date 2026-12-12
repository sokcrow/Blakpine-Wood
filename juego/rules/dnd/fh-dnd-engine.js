/* DnD 2024: ficha, pruebas d20 y ataques al blanco de entrenamiento. */
(function(root,factory){
 'use strict';
 const coordinator=typeof module==='object'&&module.exports
  ?require('../../core/fh-session-coordinator.js'):root.FHSessionCoordinator;
 const combat=typeof module==='object'&&module.exports
  ?require('./fh-dnd-combat.js'):root.FHDndCombat;
 const sheet=typeof module==='object'&&module.exports
  ?require('./fh-dnd-sheet.js'):root.FHDndSheet;
 const capacities=typeof module==='object'&&module.exports?require('./fh-dnd-capacities.js'):root.FHDndCapacities;
 const arms=typeof module==='object'&&module.exports?require('./fh-dnd-arms.js'):root.FHDndArms;
 const bestiary=typeof module==='object'&&module.exports?require('./fh-dnd-bestiary.js'):root.FHDndBestiary;
 const api=factory(coordinator,combat,sheet,capacities,bestiary,arms);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FHDndEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(coordinator,combat,sheet,capacities,bestiary,arms){
 'use strict';
 // La ficha activa DnD pertenece al reglamento, nunca a recursos/scores Legacy.
 function readStats(player){return sheet.overview(player);}
 function create({targetPort,gameState,identity,sessionId,readPlayer,readMinute,
  save,notice,setStatusView,document:doc=typeof document!=='undefined'?document:null,
  random=Math.random,time=null,practiceMap=null,teleportWorld=null,participantMap=null,readYaw=()=>null,readHead=()=>null,focusDirector=null,readActorHead=()=>null,readTargetHead=()=>null,readWebContext=()=>null,chooseReaction=typeof window==='undefined'?null:event=>window.confirm(['defensive-duelist','arcane-deflection','shield','glorious-defense'].includes(event.id)?'¿Usar '+(event.id==='shield'?'Escudo (nivel '+event.slotLevel+')':event.id==='arcane-deflection'?'Desvío Arcano':event.id==='glorious-defense'?'Defensa Gloriosa':'Duelista defensivo')+' y gastar tu reacción para sumar +'+event.acBonus+' a la CA contra este ataque?':'¿Usar Segunda oportunidad y gastar tu reacción para que el atacante repita la tirada?')}={}){
  if(!targetPort||typeof targetPort.read!=='function'||
   typeof targetPort.list!=='function'||typeof targetPort.canAttack!=='function'||
   typeof targetPort.receiveHit!=='function'||!gameState||
   typeof readPlayer!=='function'||typeof readMinute!=='function'||
   typeof save!=='function'||typeof notice!=='function'||
   typeof identity?.characterId!=='string'||identity.rulesetId!=='dnd'||
   typeof sessionId!=='string'||!sessionId||!coordinator?.create)
   throw Error('DND_ENGINE_INVALID');
  if(!gameState.dnd)gameState.dnd=combat.initialState();
  if(!combat.validState(gameState.dnd))throw Error('DND_STATE_INVALID');
  const state=gameState.dnd,playerId=identity.characterId;
  let closed=false,hud=null,clockHud=null,keenMind=null,sequence=0,restWindow=null,stopEncounter=()=>{},closeFeyPicker=null;
  function startFeyStep(){
   const fey=globalThis.FHDndFeyStep;
   const resource=hud?.feyMethod?.value||fey?.key;
   if(closed||!fey||!teleportWorld||!fey.options(state.player).some(x=>x.key===resource))return;
   closeFeyPicker?.();
   globalThis.FHPlayerMenu?.close?.(false);
   const world={...teleportWorld,canOccupy:target=>teleportWorld.canOccupy(target)&&!Object.values(state.actors).some(a=>{
    const p=a.mapParticipant?.position||a.opportunityPractice?.position;
    return a.hp>0&&p?.floor===target.floor&&Math.hypot(p.x-target.x,p.z-target.z)<.7;
   })};
   closeFeyPicker=fey.picker(doc,world,readPlayer,target=>{
    let plan;
    try{plan=fey.prepare(state,readPlayer(),target,world,resource);}catch(e){return e.message;}
    const snapshot={player:state.player,turns:state.creatureTurns,revision:state.revision};
    let undo=()=>{};
    try{
     undo=world.move(target);state.player=plan.player;combat.reveal(state.player);
     if(plan.turns)state.creatureTurns=plan.turns;
     state.revision++;save();
    }catch{
     undo();state.player=snapshot.player;state.revision=snapshot.revision;
     if(snapshot.turns)state.creatureTurns=snapshot.turns;else delete state.creatureTurns;
     return 'No se pudo guardar el destino; no se gastó el uso.';
    }
    // Lanzar Paso brumoso termina Invisibilidad sobre su propio blanco, no Desvanecerse.
    if(combat.syncSpellVeil(state,readMinute())){state.revision++;try{save();}catch{}}
    time?.action();updateHud();notice('Paso brumoso: cambiaste de posición.',2000);
    return null;
   });
  }
  function toggleClaws(){
   const p=state.player;
   if(closed||!p.features?.feats?.some(f=>f.id==='dragon-hide')||!p.attacks.some(a=>a.id==='dragon-claws'))return;
   const next={...p,features:{...p.features,dragonClawsExtended:!sheet.dragonClawsExtended(p)}};
   if(!next.features.dragonClawsExtended&&next.activeAttackId==='dragon-claws'){
    const fallback=next.attacks.find(a=>a.id!=='dragon-claws');if(!fallback)return;
    next.activeAttackId=fallback.id;
   }
   const revision=state.revision;state.player=next;state.revision++;
   try{save();}catch{state.player=p;state.revision=revision;notice('No se guardó el cambio de las garras.');}
   updateHud();
  }
  const maximizeHealingDice=()=>globalThis.FHDndSpellActions?.livingGift(state,player())===true;
  const restEligible=()=>!closed&&!state.creatureTurns&&time?.view().mode!=='rounds'&&state.player.classId!=='unassigned'&&state.player.hp>0;
 const hitDieWindow=()=>restEligible()&&restWindow!==null&&restWindow.revision===state.revision&&restWindow.minute===readMinute();
 function prepareDefensiveEnchantments(next){
  const view=doc?.defaultView,now=readMinute(),existing=next.features?.defenseEnchantments||{},selection={};
  if(!view||!Number.isFinite(now))return next;
  const names=globalThis.FH_DND_RULES_TEXT;
  for(const [kind,label]of [['forge','Bendición de la Forja'],['enhanced-defense','Defensa Mejorada'],['repulsion-shield','Escudo Repulsor']]){
   const items=sheet.enchantmentOptions(next,kind).filter(id=>!Object.values(selection).includes(id));
   if(!items.length)continue;
   const old=existing[kind]?.itemId,chosen=view.prompt?.(label+'\n0 · Ninguno\n'+items.map((id,i)=>(i+1)+' · '+(names?.weaponNames?.[id]||names?.armorNames?.[id]||id)).join('\n'),String(items.includes(old)?items.indexOf(old)+1:0));
   if(chosen==null){if(items.includes(old)&&kind!=='forge')selection[kind]=old;continue;}
   if(/^\d+$/.test(chosen)&&items[Number(chosen)-1])selection[kind]=items[Number(chosen)-1];
  }
  return sheet.enchantAtRest(next,selection,now);
 }
 function commitRest(next,{opening=false,spent=false,support,expireHexblade=false,longRest=false}={}){
  if(longRest)next=prepareDefensiveEnchantments(next);
  const priorPlayer=state.player,priorRevision=state.revision,priorWindow=restWindow,priorSupport=state.partySupport,priorActors=state.actors;
  try{
   state.player=next;state.revision++;
   if(expireHexblade&&Object.values(state.actors).some(a=>a.warlockEffects?.['hexblade-curse'])){
    state.actors=JSON.parse(JSON.stringify(state.actors));
    globalThis.FHDndSpellActions?.syncHexblade(state,readMinute()+1);
   }
   if(support!==undefined)state.partySupport=support;
   restWindow=opening?{revision:state.revision,minute:readMinute(),spent,mealUsed:spent&&priorWindow?.mealUsed===true}:null;
   save();
  }catch(error){state.player=priorPlayer;state.revision=priorRevision;state.actors=priorActors;restWindow=priorWindow;if(priorSupport===undefined)delete state.partySupport;else state.partySupport=priorSupport;throw error;}
  updateHud();
 }
 const publicRolls=new Map();
  const classic=()=>state.preferences?.damageNotation==='dice';
  const rollUI=doc&&globalThis.FHDndRollUI&&globalThis.FH_DND_ROLL_TEXT?
   globalThis.FHDndRollUI.create({document:doc,text:globalThis.FH_DND_ROLL_TEXT,readHead}):null;
  const overhead=doc&&globalThis.FHDndCombatOverhead&&globalThis.FH_DND_OVERHEAD_TEXT?
   globalThis.FHDndCombatOverhead.create({document:doc,ownerId:playerId,text:globalThis.FH_DND_OVERHEAD_TEXT,
    reduced:()=>doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true}):null;
  let selectedTargetId=null,encounterRevision=-1;
  const practiceId='opportunity-goblin';
  let practiceMarker=null;
  const practiceActor=()=>state.actors?.[practiceId]?.opportunityPractice?state.actors[practiceId]:null;
  const participants=participantMap?globalThis.FHDndParticipants:null;
  const motion=participants?globalThis.FHDndMovementFeats:null;
  const mapActor=id=>participants?.participant(state,id);
  const creatureFor=id=>id===practiceId?practiceActor():mapActor(id);
  const mapIds=()=>participants?.ids(state)||[];
  const creatureLabel=p=>globalThis.FH_DND_SPELL_TEXT?.summonForms?.[p.bestiaryId]||globalThis.FH_DND_BESTIARY_TEXT?.names?.[p.bestiaryId]||p.bestiaryId;
  function occupied(floor,x,z){return mapIds().some(id=>{const a=mapActor(id),p=a.mapParticipant.position;
   return a.hp>0&&p.floor===floor&&Math.hypot(x-p.x,z-p.z)<.62;
  });}
  const zones=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones;
  const zoneWorld=teleportWorld?{...teleportWorld,playerPosition:player}:null;
  if(zoneWorld&&practiceMap){
   zoneWorld.reactionCanStep=(s,id,a,b)=>!mapPositionOccupied(id,b,a)&&practiceMap.canTraverse(a,b,'walk')===true;
   zoneWorld.reactionStep=(s,id,to,{now,random,from})=>{
    const text=globalThis.FH_DND_SPELL_TEXT;
    if(id==='player'){let n=s,point=to;const departures=motion.departures(s,from,to,actor=>simpleMapStrikes(actor).filter(action=>!action.ranged),(actor,a,b)=>practiceMap.canSee(a,b),{reaction:true});for(const item of departures){if(!n.player.hp)break;if(doc.defaultView?.confirm?.(text.retreatOpportunity)!==true)continue;n=bestiary.departureStrike(n,{id:sessionId+':retreat-oa:'+(++sequence),revision:n.revision,actorId:item.id,actionId:item.action.id,reactionMovement:true,context:{melee:true,distanceFt:participants.distance(n.actors[item.id].mapParticipant.position,item.at)}},{confirmed:true,random,now,world:zoneWorld,chooseEndurance,chooseTomb,chooseLuck,chooseReaction});if(!n.player.hp)point=item.at;}n.player.transitReturn={point,plane:n.player.scenePlane??'material',ready:true};n.player.reactionRetreat.spent+=globalThis.FHDndSpellActions.reactionMoveCost(n,'player',from,point);n.player.reactionRetreat.remaining=Math.max(0,combat.movementSpeed(n.player)-n.player.reactionRetreat.spent);return n;}
    return bestiary.moveCreature(s,{id:sessionId+':retreat:'+(++sequence),revision:s.revision,actorId:id,to,movement:'walk',reactionMovement:true},{origin:player(),world:zoneWorld,canTraverse:(a,b,mode)=>!mapPositionOccupied(id,b,a)&&practiceMap.canTraverse(a,b,mode),canSee:teleportWorld.canSee,choose:()=>doc.defaultView?.confirm?.(text.retreatOpportunity),castOpportunity:castMapOpportunity,random,now,chooseSmite,chooseSmiteProne,chooseElven,choosePiercer,chooseSavage,chooseSlasher,chooseCrusher,chooseOrcFury,chooseLuck,choosePrecision,chooseWeaponReroll,isOccupied:p=>mapPositionOccupied(id,p)});
   };
  }
  if(zoneWorld)zoneWorld.chooseCounterspell=({state:pending,request})=>{const M=globalThis.FHDndSpellActions,ST=globalThis.FH_DND_SPELL_TEXT;if(!M||!ST||request.actorId==='player'||!combat.reactionAvailable(pending,'player',{now:request.now,exploration:true}))return null;const grant=M.grants(pending.player).find(g=>g.id==='counterspell'),from=player(),to=pending.actors[request.actorId]?.mapParticipant?.position;if(!grant||!to||participants.distance(from,to)>60||zoneWorld.canSee(from,to)!==true)return null;const modes=M.controlCastModes(pending.player,grant,pending);if(!modes.length||doc.defaultView?.confirm?.(ST.arcanaCounterOffer)!==true)return null;const raw=doc.defaultView?.prompt?.(ST.projectionChoose(modes.map(m=>ST.controlSlot(m.level,m.remaining))),'1'),mode=modes[Number(raw)-1];return mode?{actorId:'player',origin:grant.origin,slotLevel:mode.level,components:{somatic:true}}:null;};

  let zoneRenderKey=null,lightRenderKey=null;
  if(zoneWorld)zoneWorld.chooseSilveryBarbs=({state:pending,subjectId,casting})=>{const M=globalThis.FHDndSpellActions,ST=globalThis.FH_DND_SPELL_TEXT,subject=pending.actors[subjectId],grant=M?.grants(pending.player).find(g=>g.id==='silvery-barbs'),to=subject?.mapParticipant?.position;if(!grant||!subject?.hp||!to||!combat.reactionAvailable(pending,'player',{now:readMinute(),exploration:true})||participants.distance(player(),to)>60||zoneWorld.canSee(player(),to)!==true)return null;const modes=M.controlCastModes(pending.player,grant,pending).filter(m=>m.remaining>(casting?.actorId==='player'&&casting.slotLevel===m.level?1:0));if(!modes.length||doc.defaultView?.confirm?.(ST.arcanaBarbsOffer)!==true)return null;const raw=doc.defaultView?.prompt?.(ST.projectionChoose(modes.map(m=>ST.controlSlot(m.level,m.remaining))),'1'),mode=modes[Number(raw)-1];if(!mode)return null;const ids=['player',...Object.keys(pending.actors)].filter(id=>id!==subjectId&&(id==='player'?pending.player.hp:pending.actors[id].hp)>0),who=doc.defaultView?.prompt?.(ST.projectionChoose(ids.map(id=>id==='player'?pending.player.name:creatureLabel(pending.actors[id]))),'1');return ids[Number(who)-1]?{actorId:'player',origin:grant.origin,slotLevel:mode.level,beneficiary:ids[Number(who)-1],components:{verbal:true}}:null;};
  function renderSpellZones(){
   const lights=globalThis.FHDndSpellActions?.spellLights(state,zoneWorld,readMinute())||[],lightKey=JSON.stringify(lights);
   if(lightKey!==lightRenderKey){zoneWorld?.renderSpellLights?.(lights);lightRenderKey=lightKey;}
   if(!zoneWorld?.renderSpellZones||!zones)return;
   const list=zones.visuals(state,readMinute());if(zoneWorld)list.push(...(globalThis.FHDndSpellOrbs?.visuals(state,zoneWorld,readMinute())||[]));if(zoneWorld)list.push(...(globalThis.FHDndSpellWeapons?.visuals(state,zoneWorld,readMinute())||[]));for(const [id,a]of [['player',state.player],...Object.entries(state.actors)]){const c=a.spellcasting?.concentration;if(c?.dragon&&c.expires>readMinute()){const p=c.dragon.point;list.push({id:c.actionId,spellId:c.spellId,point:p,area:{shape:'sphere',origin:zoneWorld.point(p),size:2.286}});}}const key=JSON.stringify(list);
   if(key!==zoneRenderKey){zoneWorld.renderSpellZones(list);zoneRenderKey=key;}
   zoneWorld.animateSpellZones?.();
  }
  function syncSpellZones(next,route=null){
   if(!zones||!zoneWorld)return false;
   const options={world:zoneWorld,now:readMinute(),random,chooseTomb,chooseFamiliarResistance,chooseLuck,chooseEndurance,chooseZoneHeal:({owner,targetId,remaining})=>owner==='player'?doc.defaultView?.confirm?.(globalThis.FH_DND_SPELL_TEXT.zoneHealChoice(targetId==='player'?next.player.name:next.actors[targetId]?.name||globalThis.FH_DND_BESTIARY_TEXT?.names[next.actors[targetId]?.bestiaryId]||targetId,remaining))===true:targetId===owner||next.actors[owner]?.mapParticipant?.relation===(targetId==='player'?'ally':next.actors[targetId]?.mapParticipant?.relation)};
   let changed=globalThis.FHDndSpellActions?.syncAuras(next,zoneWorld,readMinute(),{random})===true;
   const utilities=globalThis.FHDndSpellActions?.syncUtility(next,zoneWorld,readMinute(),route,random);if(utilities?.changed)changed=true;if(utilities?.alarms.some(e=>e.detected&&(e.signal==='audible'||e.owner==='player')))notice(globalThis.FH_DND_SPELL_TEXT.utilityAlarm,2500);
   if(route)changed=zones.sync(next,{...options,route}).changed||changed;
   else if(next!==state){
    if(next.lastOpportunity&&JSON.stringify(next.lastOpportunity)!==JSON.stringify(state.lastOpportunity)){
     const m=next.lastOpportunity;
     changed=zones.sync(next,{...options,route:{id:m.targetId,from:m.previous,to:m.position,kind:m.movement}}).changed;
    }
    if(next.lastSpell?.id!==state.lastSpell?.id)for(const m of next.lastSpell?.moves||[])
     if(zones.sync(next,{...options,route:{...m,kind:m.kind||'forced'}}).changed)changed=true;
   }
   const spells=globalThis.FHDndSpellActions;if(route)changed=spells?.arcanaMove?.(next,route.id,route.from,route.to,route.kind,zoneWorld,readMinute(),random)||changed;if(route)changed=spells?.advancedMove?.(next,route.id,route.from,route.to,route.kind,zoneWorld,readMinute(),random)||changed;changed=spells?.syncAdvanced?.(next,zoneWorld,readMinute(),random)||changed;
   const result=zones.sync(next,options).changed||changed;if(next===state&&next.player.transitReturn?.ready){teleportWorld.move(next.player.transitReturn.point);delete next.player.transitReturn;return true;}return result;
  }
  let mapRenderKey=null;
  function refreshMap(){
   if(!participants)return;
   const M=globalThis.FHDndSpellActions,p=player(),now=readMinute(),spectral=M?.ghostGazeActive(state,now)===true;
   const rows=mapIds().map(id=>{const a=mapActor(id);return {id,...a.mapParticipant,alive:a.hp>0,sizeShift:a.warlockEffects?.['enlarge-reduce']?.sizeShift??0,
    spectral:spectral&&M.ghostSight(state,id,p,now)&&(!teleportWorld?.canSee(p,a.mapParticipant.position)||a.mapParticipant.cover==='full')};});
   const up=spectral?{x:p.x,z:p.z,floor:p.floor}:null;
   const key=JSON.stringify([rows,up]);if(key!==mapRenderKey){participantMap.render(rows,up);mapRenderKey=key;}
  }
  function syncMapGrapple(){
   if(!participants||!state.player.grappleLink)return;
   const next=participants.checkLink(state,readPlayer());
   if(next!==state)try{commitCreature(next);}catch{}
  }
  function placeMapCreature(species,relation,result){
   if(!participants||!teleportWorld||!species||!relation||state.creatureTurns)return;
   closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
   closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{
    const at=readPlayer(),near=participants.distance(at,to);
    if(!Number.isFinite(near)||near<2.5||near>30+1e-8||!teleportWorld.canSee(at,to))
      return 'Elige un punto visible y libre en este piso, entre 2.5 y 30 ft.';
    let number=1;while(Object.hasOwn(state.actors,'map-creature-'+number))number++;
    try{commitCreature(participants.place(state,{id:'map-creature-'+number,species,relation,position:to},teleportWorld));}
    catch{return 'No se pudo colocar una criatura en ese punto.';}
    result.textContent='Criatura colocada.';return null;
   },{title:'Colocar criatura del mapa',prompt:'Elige suelo visible y libre. La relación se guarda con la criatura.',cancelLabel:'Cancelar colocación',quickDistances:[5,25,30]});
  }
  function readTarget(id){
   const actor=creatureFor(id);
   if(!actor){const dummy=targetPort.read(id);return dummy?{...dummy,type:'training_dummy'}:null;}
   const pos=actor.mapParticipant?.position||actor.opportunityPractice?.position;
   if(actor.hp<=0||!pos)return null;
   return {id,type:'creature',...pos,label:actor.mapParticipant?creatureLabel(actor)+' · '+participants.relations[actor.mapParticipant.relation]+' · '+id:'Goblin de práctica'};
  }
  function targetDistance(id,p){
   if(!creatureFor(id))return targetPort.distanceFt?.(id,p);
   const target=readTarget(id);
   return target&&p.floor===target.floor?Math.hypot(p.x-target.x,p.z-target.z)/.3048:null;
  }
  function canTarget(id,p,reach){
   if(!creatureFor(id))return targetPort.canAttack(id,p,reach);
   const target=readTarget(id),distance=targetDistance(id,p);
   return mapActor(id)?.mapParticipant.cover!=='full'&&!!target&&!p.inactive&&!p.sleeping&&!p.inElevator&&typeof distance==='number'&&
    distance<=(reach??(mapActor(id)?(combat.attackProfile(state.player).longRangeFt||combat.attackProfile(state.player).rangeFt):combat.attackProfile(state.player).rangeFt))+1e-8&&(mapActor(id)?participantMap.canReach(p,target):practiceMap?.canSee(p,target))===true;
  }
  function listTargets(p,reach){
   const list=targetPort.list(p,reach);
   const creatures=[...mapIds(),...(practiceActor()?[practiceId]:[])].map(readTarget)
    .filter(t=>t&&(!p||canTarget(t.id,p,reach)));
   return [...list,...creatures];
  }
  function targetHealth(id){
   const actor=creatureFor(id);
   return actor?{hp:actor.hp,maxHp:actor.maxHp}:targetPort.health?.(id);
  }
  const targetFeedback=doc&&globalThis.FHDndTargetFeedback&&globalThis.FH_DND_TARGET_TEXT?globalThis.FHDndTargetFeedback.create({document:doc,text:globalThis.FH_DND_TARGET_TEXT,readHead:id=>id===practiceId?practiceMap?.readHead?.():mapActor(id)?participantMap.readHead(id):readTargetHead(id)}):null;
  let statsVisible=false;
  function updateOverhead(){
   if(!overhead)return;
   const p=player();
   overhead.update({characterId:playerId,character:state.player,position:readHead(),
    active:!closed&&statsVisible&&!p.sleeping&&!p.inElevator,showAc:statsVisible});
  }
  function player(){
   const value=readPlayer()||{};
   return {...value,inactive:state.player.hp===0||value.inactive===true};
  }
  function context(){
   return {sessionId,playerId,rulesetId:'dnd',revision:state.revision,minute:readMinute(),
    player:player(),state};
  }
  function adjacentHostile(){
   const p=player();
   if(combat.ignoresNearRangePenalty(state.player))return false;
   return mapIds().some(id=>{
    const actor=mapActor(id);
    return actor?.mapParticipant.relation==='hostile'&&!actor.conditions?.some(c=>['blinded','incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c))&&
     (!combat.invisible(state.player)||bestiary.seesInvisible(actor,targetDistance(id,p)))&&canTarget(id,p,5);
   });
  }
  // null conserva la visión normal; booleano describe la línea de visión prestada.
  function borrowedSight(id){
   const M=globalThis.FHDndSpellActions,projection=M?.projections(state,readMinute()).find(e=>e.projection.owner==='player'&&e.projection.borrowing&&['project-image','mislead'].includes(e.name));
   if(projection){const to=readTarget(id),from=M.projectionPoint(state,projection,zoneWorld);return !!from&&!!to&&!combat.invisible(mapActor(id))&&teleportWorld.canSee(from,to)===true;}
   const subject=globalThis.FHDndSpellActions?.gazeSubject(state,readMinute());
   if(!subject)return null;
   const from=mapActor(subject)?.mapParticipant?.position,to=readTarget(id),a=mapActor(id);
   if(!from||!to||mapActor(subject)?.conditions?.includes('blinded')||!Number.isFinite(participants.distance(from,to)))return false;
   return (!combat.invisible(a)||bestiary.seesInvisible(mapActor(subject),participants.distance(from,to)))&&teleportWorld.canSee(from,to);
  }
  function spellAttackContext(spellId,id,checkRange=false,metamagic=null){
   if(['invisibility','longstrider'].includes(spellId)){
    const feet=metamagic==='distant'?30:5,p=player();
    if(id==='player')return {id,distance:0,cover:'none'};
    return mapActor(id)&&canTarget(id,p,feet)?{id,distance:targetDistance(id,p),cover:mapActor(id)?.mapParticipant.cover||'none'}:null;
   }
   if(spellId==='pass-without-trace')return id==='player'||mapActor(id)?.hp>0&&participants.distance(player(),mapActor(id).mapParticipant.position)<=30+1e-8?{id}:null;
   const attack=globalThis.FHDndSpellActions?.attackRange(state.player,spellId,metamagic),def=globalThis.FHDndContent2014?.spells[spellId];
   if(!attack){
    if(metamagic==='distant'&&def&&!def.area_of_effect){
     const p=player(),feet=globalThis.FHDndSpellActions.spellReach(state.player,spellId,metamagic);
     if(id==='player')return {id,distance:0,cover:'none'};
     return canTarget(id,p,feet)?{id,distance:targetDistance(id,p),cover:mapActor(id)?.mapParticipant.cover||'none'}:null;
    }
    if((!checkRange&&def?.range!=='Touch')||!def||def.area_of_effect||id==='player')return undefined;
    if(def.range==='Self')return null;
    const feet=def.range==='Touch'?5:Number(/^(\d+) feet?$/.exec(def.range)?.[1]);
    return Number.isFinite(feet)&&!canTarget(id,player(),feet)?null:undefined;
   }
   if(id==='player')return {id,distance:0,cover:'none',adjacentHostile:adjacentHostile()};
   const p=player(),target=readTarget(id),distance=targetDistance(id,p);
   const borrowed=borrowedSight(id);
   if(!target||!Number.isFinite(distance)||!canTarget(id,p,attack.feet??1000)||spellId==='thorn-whip'&&!(borrowed??teleportWorld?.canSee?.(p,target)))return null;
   return {id,distance,cover:mapActor(id)?.mapParticipant.cover||'none',adjacentHostile:adjacentHostile(),attackCannotSee:borrowed===false||zones?.obscures(state,p,target,zoneWorld,state.player,readMinute())===true,
    mountedAdvantage:attack.ranged===false&&participants?.mountedMeleeAdvantage(state,id),
    targetSeesCaster:bestiary.seesInvisible(mapActor(id),distance)};
  }
  function world(intent){
   if(intent.actor.kind!=='player')return null;
   const target=readTarget(intent.target.id);
   if(!target||target.type!==intent.target.kind)return null;
   if(target.type==='creature'){
    const actual=creatureFor(target.id),weapon=combat.handBonusWeapon(state.player,state,intent.attackMode)||
     state.player.attacks.find(a=>a.id===state.player.activeAttackId);
    const thrown=['throw-weapon','throw-offhand'].includes(intent.attackMode)||intent.attackMode==='martial-prepared'&&state.player.martialPrepared?.id==='quick-toss'?arms?.throwRange(weapon):null;
    const ranged=(!!thrown||sheet.rangedAttack(weapon))&&!!mapActor(target.id);
    return {actor:state.player,now:readMinute(),target:{...actual,attackCover:ranged&&globalThis.FHDndSpellActions?.prismBlocks?.(state,player(),actual.mapParticipant?.position,zoneWorld,readMinute(),{magical:combat.attackProfile(state.player).magical})?'full':actual.mapParticipant?.cover||'none',attackDistance:targetDistance(target.id,player()),attackAttackerSeen:bestiary.seesInvisible(actual,targetDistance(target.id,player())),
     visualLight:teleportWorld?.lightLevel?.(actual.mapParticipant?.position)??null,attackCannotSee:borrowedSight(target.id)===false,attackMountedAdvantage:!ranged&&participants?.mountedMeleeAdvantage(state,target.id)===true,rangedBeyondNormal:ranged&&targetDistance(target.id,player())>(thrown?.[0]||weapon.rangeFt)+1e-8,mapRangedDisadvantage:ranged&&adjacentHostile(),terrainRangedDisadvantage:ranged&&zones?.rangedObstruction(state,player(),actual.mapParticipant?.position,zoneWorld,readMinute())===true}};
   }
   // Sólo blanco indestructible de entrenamiento; usa CA 10 para las tiradas.
   return {actor:state.player,target:{type:'training_dummy',hp:1,maxHp:1,
    armorClass:combat.defaults.trainingAc,resistances:[],vulnerabilities:[],immunities:[]}};
  }
  function damageNode(range){
   const node=doc.createElement('button');node.type='button';node.className='dnd-damage-value';
   const numeric=range.min+' – '+range.max,primary=classic()?range.dice:numeric,secondary=classic()?numeric:range.dice;
   node.textContent=primary;node.title=secondary;node.setAttribute('aria-label',primary+' · '+secondary);
   const tooltip=doc.createElement('span');tooltip.className='dnd-damage-tooltip';tooltip.setAttribute('role','tooltip');tooltip.textContent=secondary;tooltip.hidden=true;
   node.append(tooltip);node.addEventListener('click',()=>{tooltip.hidden=!tooltip.hidden;});
   node.addEventListener('blur',()=>{tooltip.hidden=true;});return node;
  }
  // Presentación D&D separada del cálculo de hoja: sólo trabaja con readStats().
  function renderDndSheet(host,stats){
   const T=globalThis.FH_DND_TEXT||{},U=T.ui||{};
   const el=(tag,cls,txt)=>{
    const node=doc.createElement(tag);if(cls)node.className=cls;
    if(txt!==undefined)node.textContent=String(txt);return node;
   };
   const image=(folder,id,size,className)=>{
    const img=el('img',className);img.alt='';img.loading='lazy';img.decoding='async';
    img.setAttribute('width',String(size));img.setAttribute('height',String(size));
    img.src=new URL('./juego/assets/dnd-icons/'+folder+id+'.png',doc.baseURI).href;
    return img;
   };
   const signed=n=>(n>=0?'+':'')+n;
   const card=(icon,name,value,small)=>{
    const node=el('div','dnd-stat-card');
    const pict=icon.startsWith('stat:')?
     image('',icon.slice(5),32,'dnd-stat-icon dnd-stat-icon-image'):el('span','dnd-stat-icon',icon);
    node.append(pict,el('span','dnd-stat-label',name),
     el('strong','dnd-stat-value',value));
    if(small!==undefined)node.append(el('small','dnd-stat-detail',small));
    return node;
   };
   const header=el('header','dnd-sheet-header');
   header.append(el('strong','dnd-sheet-name',stats.name||U.character),el('span','dnd-sheet-origin',
    (globalThis.FH_DND_CHARACTER_TEXT?.classes?.[stats.classId]||stats.classId)+' · '+U.level+' '+stats.level));
   const vital=el('div','dnd-sheet-vitals');
   vital.append(card('♥',U.hp,stats.hp+'/'+stats.maxHp),
    card('⬡',U.ac,stats.armorClass),
    card('➤',U.speed,stats.speedFt+' '+U.feet),
    card('✦',U.proficiency,signed(stats.proficiency)));
   const attrs=el('div','dnd-sheet-abilities');
   for(const [id,entry]of Object.entries(stats.abilities)){
    const attribute=el('div','dnd-stat-card dnd-ability-card');
    attribute.append(image('',id,32,'dnd-stat-icon dnd-stat-icon-image'),
     el('span','dnd-stat-label',T.saveName?.(id)||id),
     el('strong','dnd-stat-value',signed(entry.modifier)),
     el('small','dnd-modifier-label',U.modifier),
     el('small','dnd-stat-detail',U.score+' '+entry.score));
    attrs.append(attribute);
   }
   const group=(title,values,format,kind)=>{
    const details=el('details','dnd-sheet-details');
    const summary=el('summary','',title);
    const grid=el('div','dnd-sheet-detail-grid');
    for(const [id,value] of Object.entries(values)){
     const row=el('div','dnd-sheet-detail-line');
     // El reglamento usa camelCase; los archivos originales usan snake_case.
     const filename=id.replace(/[A-Z]/g,c=>'_'+c.toLowerCase());
     row.append(image(kind==='skill'?'skills/':'',filename,24,'dnd-detail-icon'),
      el('span','',format(id)),el('strong','',signed(value)));grid.append(row);
    }
    details.append(summary,grid);return details;
   };
   const details=el('div','dnd-sheet-breakdown');
   details.append(group(U.saves,stats.saves,id=>T.saveName?.(id)||id,'save'),
    group(U.skills,stats.skills,id=>T.skillName?.(id)||id,'skill'));
   const attacks=el('div','dnd-sheet-attacks');
   attacks.append(el('strong','dnd-group-title',U.attacks));
   const damageUI=globalThis.FHDndDamageUI;
   const typed=(id,fallback,magical=false)=>damageUI?.label(doc,id,fallback,{magical})??el('span','',fallback||id);
   for(const attack of stats.attacks){
    const row=el('div','dnd-attack-row'),weapon=el('div','dnd-weapon'),bonus=el('div','dnd-attack-bonus');
    weapon.append(el('strong','',attack.weaponName),el('small','',U.damage),damageNode(attack.range),el('small','',T.saveName?.(attack.ability)||attack.ability),typed(attack.damageType,T.damageTypes?.[attack.damageType],attack.magical));
    if(attack.disadvantage)weapon.append(el('small','',U.heavyDisadvantage));
    if(attack.offHand)weapon.append(el('small','',U.offHand),damageNode(attack.offHand.range));
    bonus.append(el('span','',U.attackBonus),el('strong','',signed(attack.attackBonus)));
    row.append(el('span','dnd-stat-icon','⚔'),weapon,bonus);attacks.append(row);
   }
   for(const entry of stats.damageEntries){const row=el('div','dnd-attack-row dnd-effect-row'),content=el('div','dnd-weapon');const caption=el('small','',(entry.kind==='spell'?U.spell:U.trait)+' · ');caption.append(typed(entry.damageType,T.damageTypes?.[entry.damageType]||U.damage,entry.magical));content.append(el('strong','',entry.name),caption,damageNode(entry.range));row.append(content);attacks.append(row);}
   const racial=stats.features?.race,RT=globalThis.FH_DND_RACE_TEXT;
   let raceDetails=null;
   if(racial?.edition==='2014'&&RT){
    raceDetails=el('details','dnd-sheet-details');raceDetails.append(el('summary','',RT.title+' · '+RT.races[racial.speciesId]+(racial.subraceId?' · '+RT.variants[racial.subraceId]:'')));
    raceDetails.append(el('p','',RT.size+': '+RT.sizes[racial.size]),el('p','',RT.darkvision+': '+racial.darkvisionFt+' '+U.feet),el('p','',RT.languages+': '+racial.languages.map(id=>RT.languageNames[id]||id).join(', ')));
    const resistance=el('p','',RT.resistances+': ');if(damageUI&&racial.resistances.length)damageUI.appendTypes(resistance,racial.resistances,RT.damageTypes);else resistance.textContent+=racial.resistances.map(id=>RT.damageTypes[id]||id).join(', ')||RT.noResistance;raceDetails.append(resistance);
    for(const id of racial.traits){const trait=RT.traits[id];if(trait)raceDetails.append(el('strong','',trait[0]),el('p','',trait[1]));}
    for(const spell of racial.spells||[])raceDetails.append(el('p','',RT.spells+': '+(RT.spellNames[spell.id]||spell.id)+' · '+RT.dc+' '+spell.dc+' · '+RT.dm));
    if(racial.breath)raceDetails.append(el('p','',RT.breath+': '+racial.breath.damageCount+'d'+racial.breath.damageDie+' · '+RT.dc+' '+racial.breath.dc+' · '+RT.dm));
    raceDetails.append(el('p','',RT.scope));
   }
   const background=stats.features?.background,BT=globalThis.FH_DND_BACKGROUND_TEXT;
   let backgroundDetails=null;
   if(background?.edition==='2014'&&BT){
    backgroundDetails=el('details','dnd-sheet-details');const feature=BT.features[background.feature];
    backgroundDetails.append(el('summary','',BT.title+' · '+BT.names[background.id]),el('strong','',feature[0]+' · '+BT.dm),el('p','',feature[1]),el('p','',BT.equipment+': '+background.equipment.map(id=>BT.items[id]||BT.toolNames[id]).join(', ')),el('p','',BT.gold+': '+(globalThis.FH_DND_KIT_TEXT?.balance({cp:0,sp:0,ep:0,gp:background.goldGp,pp:0,...background.coins})||background.goldGp+' PO')),el('p','',BT.scope));
   }
   let possessions=null;const KT=globalThis.FH_DND_KIT_TEXT;
   if(stats.inventory&&KT){possessions=el('details','dnd-sheet-details');const coins=stats.inventory.coins;possessions.append(el('summary','',KT.bag+' · '+KT.balance(coins)),el('p','',KT.wallet(coins)));const list=el('div','dnd-sheet-detail-grid');for(const item of stats.inventory.items){const row=el('div','dnd-sheet-detail-line');row.append(el('span','',KT.name(item.id)),el('strong','',item.quantity));list.append(row);}possessions.append(list,el('p','',KT.scope));}
   for(const spell of background?.spells||[])if(backgroundDetails)backgroundDetails.append(el('p','',(RT?.spellNames[spell.id]||spell.id)+' · '+(T.saveName?.(spell.ability)||spell.ability)+' · '+(RT?.dc||'CD')+' '+spell.dc+' · '+BT.dm));
   let classDetails=null;const CT=globalThis.FH_DND_CONTENT_TEXT,SC=globalThis.FH_DND_SUBCLASS_TEXT;const cls=stats.features?.class;if(cls&&CT){classDetails=el('details','dnd-sheet-details');classDetails.append(el('summary','',CT.classFeatures+(cls.subclassId?' · '+SC?.[cls.subclassId]:'')),el('p','',CT.attacksPerAction(cls.extraAttack)),el('p','',CT.classScope));for(const f of cls.optional||[])classDetails.append(el('strong','',CT.optionalNames[f.id]),el('p','',CT.optionalCopy[f.id]));if(stats.spellcasting){classDetails.append(el('strong','',CT.classMagic+' · '+CT.spellDc+' '+stats.spellcasting.dc));for(const spell of stats.spellcasting.spells||[])classDetails.append(el('p','',CT.spellNames[spell.id]+' · '+CT.level+' '+spell.spellLevel));}}
   let featDetails=null,capacityDetails=null;const FT=globalThis.FH_DND_FEAT_TEXT;
   if(FT&&(stats.features?.feats||[]).length){featDetails=el('details','dnd-sheet-details');featDetails.append(el('summary','',FT.feats));for(const feat of stats.features.feats){featDetails.append(el('strong','',FT.names[feat.id]),el('p','',FT.copy[feat.id]));if(feat.style)featDetails.append(el('p','',FT.styles[feat.style]));if(feat.invocation)featDetails.append(el('p','',FT.invocations[feat.invocation]));for(const id of feat.metamagic||[])featDetails.append(el('p','',FT.metamagics[id]));for(const spell of feat.spells||[])featDetails.append(el('p','',(FT.spells[spell.id]||RT?.spellNames[spell.id]||spell.id)+' · '+RT.dc+' '+spell.dc));}featDetails.append(el('p','',FT.scope));}
   if(FT&&capacities){const balances=capacities.balances(state.player);if(balances.length){
    capacityDetails=el('details','dnd-sheet-details');capacityDetails.append(el('summary','',FT.active),el('p','',FT.spellScope));
    const commitCapacity=change=>{const previous=state.player,revision=state.revision;try{state.player=change(previous);state.revision++;save();notice(FT.used);updateHud();}catch(error){state.player=previous;state.revision=revision;notice(FT.errors[error.message]||FT.storageError);}};
    for(const balance of balances){if(teleportWorld&&[globalThis.FHDndFeyStep?.key,globalThis.FHDndFeyStep?.touchedKey].includes(balance.key)||balance.key===capacities.telepathicThoughtsKey||balance.key==='race:breath'&&participants)continue;const row=el('div','dnd-sheet-detail-line'),name=(balance.id.startsWith('spell-slot-')?CT?.slots(balance.id.slice(11)):(balance.id.startsWith('arcanum-')?CT?.arcanum+' · '+CT?.level+' '+balance.id.slice(8):CT?.resources[balance.id])||(balance.id.startsWith('primal-awareness-')?CT?.spellNames[balance.id.slice(17)]:null))||FT.names[balance.id]||FT.spells[balance.id]||RT?.spellNames[balance.id]||RT?.traits[balance.id]?.[0]||balance.id;const use=el('button','',FT.use);use.type='button';use.disabled=!balance.remaining;use.setAttribute('aria-label',FT.use+' · '+name);use.onclick=()=>commitCapacity(p=>capacities.spend(p,balance.key));row.append(el('span','',name),el('strong','',FT.available(balance.remaining,balance.max)));if(!['class:hexblade-curse','invocation:undying-servitude','invocation:ghostly-gaze','invocation:gift-of-the-protectors','class:talisman-checks','invocation:protection-of-the-talisman','invocation:bond-of-the-talisman','feat:second-chance','feat:orcish-fury','race:relentless-endurance','feat:fade-away','feat:lucky','feat:martial-adept','feat:fighting-initiate','feat:metamagic-adept'].includes(balance.key)&&!/^feat:(?:magic-initiate|artificer-initiate|fey-touched|shadow-touched|wood-elf-magic):/.test(balance.key))row.append(use);capacityDetails.append(row);}
   }}
   let restDetails=null;
   if(FT&&capacities&&state.player.classId!=='unassigned'){
    restDetails=el('details','dnd-sheet-details');
    restDetails.append(el('summary','','Descansos'),el('p','',FT.restHelp));
    for(const [kind,label]of [['short-rest',FT.shortRest],['long-rest',FT.longRest]]){
     const rest=el('button','',label);rest.type='button';rest.disabled=!restEligible();
     rest.onclick=()=>{
      if(!restEligible())return;
      try{const next=capacities.recover(state.player,kind);
       delete next.inspiredByLeader;delete next.healerTreated;
       commitRest(kind==='long-rest'?combat.longRestVitals(next):next,{opening:kind==='short-rest',expireHexblade:true,longRest:kind==='long-rest'});
       notice(kind==='short-rest'?'Descanso corto confirmado. Podés gastar dados de golpe.':'Descanso largo confirmado.');
      }catch{notice(FT.storageError);}
     };
     restDetails.append(rest);
    }
    if(combat.aspectOfMoon(state.player)){
     const vigil=el('button','','Aspecto de la Luna: descanso en vigilia (8 h)');vigil.type='button';
     const canVigil=()=>restEligible()&&!player().sleeping&&!player().inactive&&
      !state.player.conditions?.some(c=>['unconscious','incapacitated','stunned','paralyzed','petrified'].includes(c));
     vigil.disabled=!canVigil();
     vigil.onclick=()=>{
      if(!canVigil())return;
      const minute=readMinute();
      if(!Number.isFinite(minute)||minute+480-(state.player.lastAspectRest??-Infinity)<1440){
       notice('Todavía no puedes completar otro descanso largo en el reloj de partida.');return;
      }
      if(!doc.defaultView?.confirm?.('DM: ¿puede completar 8 horas de actividad ligera sin interrupciones que invaliden el descanso largo?'))return;
      try{
       if(!time.wait(480))return;
       const next=combat.longRestVitals(capacities.recover(state.player,'long-rest'));
       delete next.inspiredByLeader;delete next.healerTreated;next.lastAspectRest=readMinute();
       commitRest(next,{expireHexblade:true,longRest:true});notice('Descanso largo completado después de 8 horas en vigilia.');
      }catch{notice(FT.storageError);}
     };
     restDetails.append(vigil);
    }
    if(hitDieWindow()){
     const hp=state.player;
     const use=el('button','','Gastar un dado de golpe (d'+hp.hitDice.sides+')');
     use.type='button';use.disabled=!hp.hitDice.available||hp.hp===hp.maxHp;
     use.onclick=()=>{
      if(!hitDieWindow())return;
      try{
       const {player:next,roll,mod,minimum,healed}=combat.spendHitDie(state.player,{random,maximizeHealingDice:maximizeHealingDice()});
       commitRest(next,{opening:true,spent:true});
       const duro=minimum>roll+mod?' · Duro: mínimo '+minimum:'';
       notice('Dado de golpe: '+roll+' '+(mod<0?'−':'+')+' '+Math.abs(mod)+duro+' · '+healed+' PG recuperados.',2600);
      }catch(error){notice(error.message==='DND_HIT_DIE_UNAVAILABLE'?'No podés curarte con dados de golpe ahora.':FT.storageError);}
     };
     const finish=el('button','','Cerrar recuperación');finish.type='button';finish.onclick=()=>{restWindow=null;updateHud();};
     restDetails.append(el('p','',hp.hitDice.available+' / '+hp.hitDice.total+' dados de golpe disponibles'),use,finish);
    }
   }
   const languages=Array.isArray(state.player.languages)?state.player.languages:[];
   const languageDetails=languages.length?el('details','dnd-sheet-details dnd-known-languages'):null;
   if(languageDetails)languageDetails.append(el('summary','','Idiomas conocidos'),el('p','',languages.map(id=>RT?.languageNames?.[id]||id).join(', ')));
   const open=Array.from(host.querySelectorAll('details'),node=>node.open);
   host.replaceChildren(header,vital,el('h5','dnd-group-title',U.abilities),attrs,
    details,attacks,...(languageDetails?[languageDetails]:[]),...(raceDetails?[raceDetails]:[]),...(backgroundDetails?[backgroundDetails]:[]),...(possessions?[possessions]:[]),...(classDetails?[classDetails]:[]),...(featDetails?[featDetails]:[]),...(capacityDetails?[capacityDetails]:[]),...(restDetails?[restDetails]:[]));
   host.querySelectorAll('details').forEach((node,index)=>{node.open=!!open[index]});
  }
  function activeMeleeReach(){
   const weapon=state.player.attacks?.find(a=>a.id===state.player.activeAttackId);
   // Las fichas antiguas no siempre tienen `ranged`. No convertir su alcance
   // de proyectil/lanzamiento en alcance cuerpo a cuerpo.
   return weapon&&weapon.ranged!==true&&!weapon.longRangeFt&&weapon.rangeFt<=10?weapon.rangeFt:null;
  }
  function updateHud(){
   if(state.revision!==encounterRevision){stopEncounter.refresh?.();encounterRevision=state.revision;}
   rollUI?.tick();
   for(const ui of publicRolls.values())ui.tick();
   updateOverhead();
   updatePractice();
   if(!hud){
    if(targetFeedback){const id=selectedTargetId,book=state.bestiary,entry=book?.carried===true?book.entries?.[id]:null;
     targetFeedback.update(id&&canTarget(id,player(),activeMeleeReach())?{id,health:globalThis.FHDndTargetFeedback.health(targetHealth(id)),knownArmorClass:entry?.armorClass}:null);}
    return;
   }
   clockHud?.update();keenMind?.update();refreshMap();hud.partyPanel?.update();hud.poisonPanel?.update();hud.healerPanel?.update();hud.shovePanel?.update();hud.expeditionPanel?.update();hud.armsPanel?.update();hud.ancestryPanel?.update();hud.motionPanel?.update();hud.bladesongPanel?.update();hud.shellPanel?.update();
   const t=globalThis.FH_DND_TEXT;
   const web=!!state.player.webRestraint,restrained=sheet.restrained(state.player),grabbed=globalThis.FHDndGrapple?.grabbed(state.player);
   hud.status.textContent=(t?.status(state.player.hp,state.player.maxHp)||'')+(restrained?' · Apresado':'')+(grabbed?' · Agarrado':'')+(state.creatureTurns?.surprised?.includes('player')?' · Sorprendido':'')+
    (state.player.hiddenFrom?.ids.length?' · Oculto ante '+state.player.hiddenFrom.ids.length+' criatura(s)':'')+(state.player.fadeAway?' · Invisible (Desvanecerse)':'')+(state.player.spellVeil?' · Invisible (conjuro)':'')+(combat.flamesActive(state.player)?' · Llamas: luz brillante 30 ft y tenue 30 ft más':'');
   hud.escape.hidden=!web;
   hud.escape.style.display=web?'':'none';
   hud.escape.disabled=closed||!bestiary.ownActionAvailable(state,'player');
   hud.dodge.hidden=!state.creatureTurns;hud.dodge.style.display=hud.dodge.hidden?'none':'';
   hud.dodge.disabled=closed||!bestiary.ownActionAvailable(state,'player');
   hud.dodgeStatus.hidden=!sheet.dodgeActive(state.player);
   hud.dodgeStatus.style.display=hud.dodgeStatus.hidden?'none':'';
   hud.actorOption.hidden=!sheet.canUseActor(state.player,hud.skillSelect.value);
   hud.actorOption.style.display=hud.actorOption.hidden?'none':'';
   if(hud.actorOption.hidden)hud.impersonation.checked=false;
   if(hud.grapple){
    const stateText=grabbed?'Agarrado · 0 ft':'Sin agarre';
    if(hud.grapple.status.textContent!==stateText)hud.grapple.status.textContent=stateText;
    hud.grapple.apply.disabled=closed||grabbed||state.player.hp<=0||state.player.classId==='unassigned';
    hud.grapple.release.disabled=closed||!grabbed;
    hud.grapple.check.disabled=closed||!globalThis.FHDndGrapple.canEscape(state);
   }
   const overview={...readStats(state.player),speedFt:combat.movementSpeed(state.player)},statsKey=JSON.stringify([overview,classic(),restEligible(),hitDieWindow()]);
   if(statsKey!==hud.statsKey){renderDndSheet(hud.stats,overview);hud.statsKey=statsKey;}
   const targets=listTargets(),key=targets.map(value=>value.id).join('\u0000');
   if(key!==hud.targetsKey){
    const previous=hud.select.value;
    const options=targets.map(value=>{
     const item=doc.createElement('option');
     item.value=value.id;item.textContent=value.label||t?.target?.(value.id)||value.id;
     return item;
    });
    hud.select.replaceChildren(...options);
    if(targets.some(value=>value.id===previous))hud.select.value=previous;
    hud.targetsKey=key;
   }
   hud.select.disabled=closed||targets.length===0;
   const weapons=(state.player.attacks||[]).filter(a=>(a.id!=='dragon-claws'||sheet.dragonClawsExtended(state.player))&&arms?.usablePrimary(state.player,a.id)!==false),weaponKey=weapons.map(a=>a.id).join('\u0000');
   if(weaponKey!==hud.weaponKey){
    const options=weapons.map(attack=>{
     const item=doc.createElement('option');
     item.value=attack.id;item.textContent=attack.name||attack.id;return item;
    });
    hud.weapon.replaceChildren(...options);hud.weaponKey=weaponKey;
   }
   const extended=sheet.dragonClawsExtended(state.player);
   hud.claws.textContent=extended?'Retraer garras dracónicas':'Extender garras dracónicas';
   hud.claws.setAttribute('aria-pressed',String(extended));
   const step=globalThis.FHDndFeyStep,picks=step?.options(state.player)||[];
   const touched=step?.touched(state.player),fey=step?.balance(state.player);
   if(hud.feyMethod){
    syncMapSelect(hud.feyMethod,picks.map(x=>({id:x.key,label:x.key===step.key?'Teletransportación feérica · uso gratis':
     x.key===step.touchedKey?'Toque feérico · uso gratis':'Espacio de nivel '+x.key.split(':').at(-1)+' ('+x.remaining+' disponibles)'})),'Elige cómo lanzar');
    if(!hud.feyMethod.value&&picks.length)hud.feyMethod.value=picks[0].key;
    hud.feyMethod.disabled=!picks.length;
   }
   hud.fey.disabled=closed||!picks.length||!!state.creatureTurns&&!combat.bonusActionAvailable(state,'player');
   const touchedBalance=touched&&capacities.balances(state.player).find(x=>x.key===step.touchedKey);
   hud.feyBalance.textContent=[fey?fey.remaining+' / '+fey.max+' uso del alto elfo · descanso corto o largo':'',
    touchedBalance?touchedBalance.remaining+' / '+touchedBalance.max+' uso de Toque feérico · descanso largo':''].filter(Boolean).join(' · ');
   hud.weapon.value=state.player.activeAttackId;
   hud.weapon.disabled=closed||weapons.length<=1;
   const powerAllowed=combat.canPowerAttack(state.player)||combat.canSharpshoot(state.player);
   const powerLabel=(combat.canSharpshoot(state.player)?'Tirador de primera':'Maestro de armas a dos manos')+': −5 al ataque, +10 al daño';
   if(hud.powerField.children[0]&&hud.powerField.children[0].textContent!==powerLabel)hud.powerField.children[0].textContent=powerLabel;
   if(hud.powerLabel!==powerLabel){hud.powerLabel=powerLabel;hud.power.setAttribute('aria-label',powerLabel);}
   hud.powerField.hidden=!powerAllowed;hud.powerField.style.display=powerAllowed?'':'none';
   hud.power.disabled=!powerAllowed;
   if(!powerAllowed)hud.power.checked=false;
   const id=hud.select.value,p=player(),reachFt=activeMeleeReach(),reachable=!!id&&canTarget(id,p,reachFt);
   hud.cover.disabled=!mapActor(id);
   hud.cover.value=mapActor(id)?.mapParticipant.cover||'none';
   if(targetFeedback){const book=state.bestiary,entry=book?.carried===true?book.entries?.[id]:null;
    targetFeedback.update(reachable?{id,health:globalThis.FHDndTargetFeedback.health(targetHealth(id)),knownArmorClass:entry?.armorClass}:null);}
   hud.button.disabled=closed||state.player.hp===0||!reachable||!canPlayerWeapon();
   for(const [mode,btn] of Object.entries(hud.handFollowups)){
    const range=handFollowupRange(mode);btn.hidden=!range;btn.style.display=range?'':'none';btn.disabled=!range||!id||!canTarget(id,p,range)||!canPlayerWeapon(mode);
   }
   if(hud.mapEncounter){
    const g=hud.mapEncounter,selected=!!mapActor(id)&&canTarget(id,p,5);
    const text=state.creatureTurns?.active?'Turno: '+(state.creatureTurns.order[state.creatureTurns.at]==='player'?'tu personaje':
     (readTarget(state.creatureTurns.order[state.creatureTurns.at])?.label||'criatura fuera de combate')):'Sin turnos activos';
    if(g.turn.textContent!==text)g.turn.textContent=text;
    g.place.disabled=closed||!!state.creatureTurns;
    for(const mode of ['grab','pin','bonus'])g[mode].disabled=!selected||!participants.check(state,id,p,mode);
    g.drop.disabled=!state.player.grappleLink;
    const t=state.creatureTurns,actor=state.actors[t?.order[t.at]];
    g.initiative.disabled=closed||!!t||!mapIds().some(id=>state.actors[id].hp>0);
    g.surprise.disabled=!!t;
    const initiative=t?.initiative?.map(row=>(row.id==='player'?'Tu personaje':creatureLabel(state.actors[row.id]))+': '+row.roll+
     (row.modifier>=0?' + ':' − ')+Math.abs(row.modifier)+(row.alert?' + 5 Alerta':'')+(row.ambush?' + '+row.ambush+' Emboscada':'')+' = '+row.total).join(' · ')||'';
    const textInitiative=initiative+(t?.alertPreventedSurprise?' · Alerta: no te sorprenden.':t?.surprised?.includes('player')?' · Sorprendido hasta que acabe tu primer turno.':'');
    if(g.order.textContent!==textInitiative)g.order.textContent=textInitiative;
    const moving=!closed&&t?.active&&participants.riderMount(state)?.id!==actor?.mapParticipant?.instanceId&&actor?.mapParticipant&&actor.hp>0&&!t.practiceStopped&&combat.movementSpeed(actor)>(t.practiceMovedFt||0)+1e-7;
    g.away.disabled=!moving;g.near.disabled=!moving||!!actor?.dragonFear||globalThis.FHDndSpellEffects?.fearedSource(actor,'player')===true;
    g.rearm.hidden=!actor?.martialDisarmed;g.rearm.disabled=!t?.active||!actor?.hp||t.martialPickedUp===actor?.mapParticipant?.instanceId;
    g.stand.hidden=!actor?.conditions?.includes('prone');g.stand.disabled=!moving;
    g.disengage.disabled=!moving||!bestiary.ownActionAvailable(state,t.order[t.at]);
    const actorId=actor?.mapParticipant?.instanceId;
    const effects=actor?.mapParticipant?'Velocidad: '+(t?.practiceStopped&&t.active?0:combat.movementSpeed(actor))+' ft'+(actor.slasher?.disadvantage?' · Desventaja en ataques':'')+
     (actor.crusherAdvantage?' · Ventaja al atacarla':'')+(sheet.poisoned(actor)?' · Envenenada':'')+(actor.dragonFear?' · Asustada por ti':''):'';
    if(g.effects.textContent!==effects)g.effects.textContent=effects;
    const actions=actorId?simpleMapStrikes(actor):[];
    const targets=actorId?mapStrikeTargets(actorId):[];
    syncMapSelect(g.strikes,actions,'Ataque cuerpo a cuerpo');
    syncMapSelect(g.strikeTargets,targets,'Blanco confirmado por el DM');
    const delayed=actorId&&combat.delayedSpell(state,actorId),due=delayed?.round===t?.round?delayed:null;
    const riding=participants.riderMount(state),controlled=riding?.id===actorId&&riding?.mode==='controlled';
    const spells=controlled?[]:bestiary.mapSpellOptions(actor,due);
    syncMapSelect(g.npcSpells,spells.map(x=>({id:x.source+'|'+x.id,label:globalThis.FH_DND_CONTENT_TEXT?.spellNames?.[x.id]||x.id})),'Conjuro de esta criatura');
    const option=spells.find(x=>x.source+'|'+x.id===g.npcSpells.value);
    g.npcSpellPanel.hidden=spells.length===0;
    const finishing=due?.kind==='creature'&&option?.id===due.spellId&&option?.source===due.source;
    g.npcCast.textContent=finishing?'Completar conjuro retrasado de criatura':'Resolver conjuro de criatura';
    g.npcCast.disabled=!option||!(option.bonus?combat.bonusActionAvailable(state,actorId):bestiary.ownActionAvailable(state,actorId));
    g.npcAffects.disabled=!option?.saveAbility;
    g.npcMount.disabled=!riding||!option?.direct||option.saveAbility!=='dex'||!option.spell.area_of_effect;
    if(g.npcMount.disabled)g.npcMount.checked=false;
    g.npcMount.parentElement.hidden=!riding;
    g.strike.disabled=controlled||!actorId||!bestiary.ownActionAvailable(state,actorId)||
     !mapStrikeContext(actorId,g.strikeTargets.value,g.strikes.value,g.unseen.checked);
   }
   const polearm=!!combat.polearmBonusWeapon(state.player);
   hud.polearm.hidden=!polearm;hud.polearm.style.display=polearm?'':'none';
   hud.polearm.disabled=closed||!reachable||!combat.canPolearmFollowup(state.player,state);
   const greatWeaponReady=combat.canGreatWeaponFollowup(state.player,state);
   hud.greatWeaponBonus.hidden=!greatWeaponReady;hud.greatWeaponBonus.style.display=greatWeaponReady?'':'none';
   hud.greatWeaponBonus.disabled=closed||!reachable||!greatWeaponReady;
   const distance=reachFt===null||reachable||!id?null:targetDistance(id,p);
   hud.motionPanel?.update();hud.luckPanel?.update();hud.martialPanel?.update();hud.skulker?.update();hud.woodRitual?.update();hud.sceneMagic?.update();hud.invocationSenses?.update();hud.undyingPanel?.update();hud.mountPanel?.update();hud.fantasyGear?.update();
   hud.targetInfo.textContent=reachFt!==null&&typeof distance==='number'&&distance>reachFt+1e-8?'Fuera de alcance ('+reachFt+' ft)':targetInfo(id)?.text||'';
  }
  function show(result){
   if(closed)return;
   const t=globalThis.FH_DND_TEXT;
   const message=result.hit?t?.hit(result.roll,result.total,result.damage,result.critical):t?.miss(result.roll,result.total);
   if(result.hexNecrotic)notice('Maleficio: '+result.hexNecrotic+' PG necróticos.',2000);
   if(result.pactNecrotic)notice('Bebedor de vida: '+result.pactNecrotic+' PG necróticos.',2000);
   if(result.precision)notice('Ataque de precisión: +'+result.precision.face+' (total '+result.total+').',2000);
   if(targetFeedback)targetFeedback.present(result);
   else {if(message)notice(message,2400);rollUI?.show?.('',result);}
   updateHud();
  }
  function apply(result,intent){
   const id=intent.target.id,target=readTarget(id);
   if(closed||intent.actor.kind!=='player'||!target||target.type!==intent.target.kind||result.targetId!==id)
    throw Error('DND_APPLY_INVALID');
   const p=state.player,prep=intent.attackMode==='martial-prepared'?p.martialPrepared:null,isThrow=prep?.id==='quick-toss'||['throw-weapon','throw-offhand'].includes(intent.attackMode),usedWeapon=combat.handBonusWeapon(p,state,intent.attackMode)||p.attacks.find(a=>a.id===p.activeAttackId);
   if(p.bladesong&&usedWeapon&&(usedWeapon.twoHanded===true||sheet.attack(p,usedWeapon.id).twoHanded===true))delete p.bladesong;
   if(!result.blocked)arms?.expend(p,usedWeapon);
   if(mapActor(id))result=globalThis.FHDndSpellActions?.lightningArrowResult?.(state,'player',id,usedWeapon,result,zoneWorld,readMinute(),random)??result;
   let poison=null,smite=null;
   if(result.defensiveFlourish){
     const f=result.defensiveFlourish;if(f.key)p.features=capacities.spend(p,f.key).features;
     p.defensiveFlourish={face:f.face};state.creatureTurns.defensiveFlourishUsed=true;
     notice('Floritura defensiva: +'+f.face+' CA',2200);
    }
    if(result.luckyUsed)combat.usedLuck(p);
   if(result.precision)p.features=capacities.spend(p,result.precision.key).features;
   if(result.maneuver)p.features=capacities.spend(p,result.maneuver.key).features;
   if(result.feintUsed)delete p.martialFeint;
   if(prep&&!result.blocked)delete p.martialPrepared;
   if(result.orcFuryUsed)p.features=capacities.spend(p,'feat:orcish-fury').features;
   if(mapActor(id)&&usedWeapon&&!sheet.rangedAttack(usedWeapon)&&!isThrow)
    motion?.protect(state,id,true);
   motion?.resetStraight(state);
   if(target.type==='training_dummy'){
    if(result.defeated!==false)throw Error('DND_APPLY_INVALID');
    // El puerto es el único escritor del Dummy; nunca descontar PG ni invocar defeat().
    targetPort.receiveHit(id,result);
   }else{
    const actor=creatureFor(id),elemental=combat.elementalBaneDamage(actor,result.elementalBanePackets||[],combat.damageTurnKey(state,readMinute()),random);if(elemental?.applied>0){const total=(result.damageBeforePool??result.damage)+elemental.applied,pools=combat.absorbDamage(actor,total);result={...result,damage:Math.min(total,actor.hp+(actor.temporaryHp||0)),damageBeforePool:total,...(result.overkill!==undefined?{overkill:Math.max(0,total-actor.hp-(actor.temporaryHp||0))}:{}),temporaryHpDamage:pools.absorbed,hpDamage:pools.hpDamage,defeated:pools.hp===0};}if(result.decoy)combat.consumeDecoy(actor,result.decoy);const pools=combat.absorbDamage(actor,result.damage);
    if(result.defeated!==(pools.hp===0)||result.hpDamage!==pools.hpDamage||result.temporaryHpDamage!==pools.absorbed)
     throw Error('DND_APPLY_INVALID');
    if(result.damage>0)combat.awakenChainVenom(actor);
    if(pools.hp===0){const form=Object.values(actor.warlockEffects||{}).find(e=>e.original&&e.beast);if(form)form.overflow=Math.max(0,result.overkill||0);}
    const before={hp:actor.hp,temporaryHp:actor.temporaryHp,maxHp:actor.maxHp,conditions:actor.conditions};
    actor.hp=pools.hp;actor.temporaryHp=pools.temporaryHp;
    const savedByPage=combat.saveProtector(state,id,before,actor,result.damageBeforePool);
    if(savedByPage){result={...result,defeated:false,hpDamage:Math.max(0,before.hp-1),damage:Math.max(0,result.damage-1)};notice('Don de los protectores: '+creatureLabel(actor)+' queda en 1 PG.',2200);}
    if(result.hit){const A=globalThis.FHDndSpellActions,riders=A?.attackRiders(state,'player',id,{weapon:usedWeapon?.id!=='unarmed'&&!usedWeapon?.spellAttack,melee:!isThrow&&!sheet.rangedAttack(usedWeapon),weaponType:result.damageType,weaponId:usedWeapon?.id,distanceFt:mapActor(id)?targetDistance(id,player()):Infinity,critical:result.critical,now:readMinute(),random});if(riders){if(riders.packets.length&&actor.hp>0){const r=combat.resolveTurnDamage(state,id,riders.packets,{sourceActor:p,attack:true,magical:true,critical:result.critical,now:readMinute(),random});combat.copyDamageResult(actor,r);result={...result,damage:result.damage+r.damage,damageBeforePool:result.damageBeforePool+r.damage,temporaryHpDamage:result.temporaryHpDamage+r.temporaryHpDamage,hpDamage:result.hpDamage+r.hpDamage,defeated:actor.hp===0};}A.finishAttackRiders(state,'player',id,riders,{now:readMinute(),random,world:zoneWorld});}}
    if(result.hit&&actor.hp>0&&actor.mapParticipant){
     smite=combat.eldritchSmite(state,id,{weaponId:usedWeapon?.id,hit:true,critical:result.critical,
      size:actor.size??globalThis.FHDndContent2014?.monsters?.[actor.bestiaryId]?.size,random,
      choose:chooseSmite,chooseProne:chooseSmiteProne});
     if(smite)state.lastEldritchSmite={targetId:id,...smite};
    }
    if(result.maneuver)resolveMartialHit(actor,id,result.maneuver,result);
    combat.afterStatusDamage(actor,result.damage,random,globalThis.FHDndSpellEffects?.damageSources(state,state.player)||['player']);
    const fearSave=combat.afterFearDamage(actor,result.damage,random);
    if(fearSave)state.lastDragonRecovery={id,success:fearSave.success,total:fearSave.roll+fearSave.bonus,dc:fearSave.dc};
    combat.applySlasher(state,actor,result);
    bestiary.applyCrusherCritical(state,actor,result);
    if(result.hit)poison=combat.consumePoisonHit(state,actor,{now:readMinute(),weaponId:usedWeapon?.id,random});
    if(result.crusherDirection){
     const move=crusherOptions(result).find(option=>option.id===result.crusherDirection);
     if(move){
      const marker=actor.mapParticipant||actor.opportunityPractice;
      marker.position=move.to;
      state.creatureTurns.crusherUsed=true;
      if(participants&&actor.mapParticipant){
       const check=participants.checkLink(state,player());
       if(check!==state){state.player=check.player;state.actors=check.actors;}
      }
     }
    }
   }
   if(['great-weapon-master','great-weapon-bonus-power','sharpshooter'].includes(intent.attackMode)&&hud)hud.power.checked=false;
   if(state.creatureTurns){
    const t=state.creatureTurns;
    if(prep?.id==='brace'||prep?.id==='riposte')t.reactionsUsed=[...(t.reactionsUsed||[]),'player'];
    else if(prep?.id==='quick-toss')t.bonusActionsUsed=[...(t.bonusActionsUsed||[]),'player'];
    else if(intent.attackMode==='orcish-reaction'){t.reactionsUsed=[...(t.reactionsUsed||[]),'player'];delete state.orcishReply;}
    else if(combat.isBonusWeaponAttack(intent.attackMode))t.bonusActionsUsed=[...(t.bonusActionsUsed||[]),'player'];
    else{
     if(!t.actionsUsed?.includes('player'))t.actionsUsed=[...(t.actionsUsed||[]),'player'];
     if(!usedWeapon?.spellAttack){t.playerAttacked=true;t.martialAttacks=(t.martialAttacks||0)+1;arms?.recordAttack(p,t,usedWeapon);}
      if(p.features?.class?.subclassId==='kensei'&&usedWeapon?.id==='unarmed'&&t.active&&t.order[t.at]==='player'){
       p.agileParry=true;if(!sheet.kenseiParryActive(p))delete p.agileParry;
      }
     const weapon=combat.polearmBonusWeapon(state.player);
     if(weapon)t.polearmPrimary=weapon;else delete t.polearmPrimary;
     if(combat.grantsGreatWeaponFollowup(state.player,state,result))t.greatWeaponFollowup=true;
    }
    if(result.hit&&!result.defeated&&mapActor(id)&&!isThrow&&!sheet.rangedAttack(usedWeapon))t.martialHitTarget=id;
    if(result.hit&&!result.defeated&&mapActor(id)&&state.player.features?.feats?.some(f=>f.id==='tavern-brawler')&&
      (state.player.activeAttackId==='unarmed'||state.player.attacks.some(a=>a.id===state.player.activeAttackId&&a.improvised)))t.tavernTarget=id;
    if((result.defeated||poison&&state.actors[id]?.hp===0)&&state.player.grappleLink?.targetId===id){delete state.player.grappleLink;delete state.actors[id].heldByPlayer;delete state.actors[id].pinnedByPlayer;}
    if(result.savageUsed)t.savageUsed=[...(t.savageUsed||[]),'player'];
    if(result.piercerRerolled)t.piercerUsed=[...(t.piercerUsed||[]),'player'];
   }
   if(!result.blocked&&mapActor(id)){globalThis.FHDndSpellEffects?.consumeAttack(state.actors[id]);globalThis.FHDndSpellEffects?.consumeTargetedAdvantage(state.player,state.actors[id]);}if(!result.blocked)globalThis.FHDndSpellEffects?.consumeStatusFlag(state.player,'sanctuaryWard');
   if(!result.blocked){globalThis.FHDndSpellEffects?.consumeAttackPenalty(state.player,'weapon');globalThis.FHDndSpellEffects?.consumeD20Edge(state.player);}
   if(!result.blocked){combat.breakFade(state.player);combat.reveal(state.player,{ranged:sheet.rangedAttack(usedWeapon)||isThrow,hit:result.hit,targetId:id});combat.breakSpellVeil(state.player);}combat.syncSpellVeil(state,readMinute());
   if(isThrow&&!result.blocked)arms.removeThrown(state,usedWeapon,target);
   const WS=typeof module==='object'&&module.exports?require('./fh-dnd-weapon-spells.js'):globalThis.FHDndWeaponSpells;WS?.consume(state,'player',usedWeapon?.id,{blocked:result.blocked,thrown:isThrow});
   if(poison)recordPoison(id,poison);
   syncCurses(state,readMinute());
   state.revision++;
   time?.action();
   try{save();}catch(error){
    // La acción ya fue aplicada: nunca reintentar por fallo de persistencia.
    console.error('[DnD] No se pudo guardar el combate:',error);
   }
   const after=smite?{...result,damage:result.damage+smite.damage,defeated:state.actors[id]?.hp===0}:result;
   show(after);
   if(smite)notice('Castigo sobrenatural: +'+smite.damage+' PG de fuerza'+(smite.prone?' y criatura derribada.':'.'),2300);
   return null;
  }
  const session=coordinator.create().bindDndCombat({sessionId,playerId,rulesAdapter:combat,
   readContext:context,readWorld:world,apply,
   roll:sides=>combat.rollDie(sides,random)});
  function isPracticePositionOccupied(to){
   return targetPort.list().some(t=>t.floor===to.floor&&Math.hypot(t.x-to.x,t.z-to.z)<.55);
  }
  function mapPositionOccupied(id,b,a=b){
   if(zones?.movementFraction(state,id,a,b,zoneWorld,readMinute())<1-1e-7)return true;
   return mapIds().some(k=>{
    const other=state.actors[k],p=other.mapParticipant.position;
    if(k===id||other.hp<=0||p.floor!==b.floor)return false;
    const dx=b.x-a.x,dz=b.z-a.z,span=dx*dx+dz*dz,f=span?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/span)):0;
    return Math.hypot(p.x-a.x-f*dx,p.z-a.z-f*dz)<.762-1e-8;
   });
  }
  function crusherOptions(result){
   const id=result.targetId,target=creatureFor(id),point=target?.mapParticipant?.position||target?.opportunityPractice?.position;
   if(!point||!practiceMap)return [];
   return bestiary.crusherDestinations(state,target,point,result,{
    origin:player(),canTraverse:(a,b,mode)=>!mapPositionOccupied(id,b,a)&&practiceMap.canTraverse(a,b,mode),
    isOccupied:p=>mapPositionOccupied(id,p)||isPracticePositionOccupied(p)
   });
  }
  function chooseCrusher(options){
   if(!options.length)return null;
   const directions=options.map(({id,label})=>id+' · '+label).join('\n');
   return doc?.defaultView?.prompt?.('Triturador: elige una dirección libre para mover a la criatura 5 ft.\n'+directions,'')?.trim()||null;
  }
  function chooseSmite({level,count}){
   return doc.defaultView?.confirm?.('Castigo sobrenatural: ¿gastar un espacio de Pacto de nivel '+level+' para añadir '+count+'–'+(count*8)+' PG de fuerza?')===true;
  }
  function chooseSmiteProne(){
   return doc.defaultView?.confirm?.('Castigo sobrenatural: ¿también derribar a la criatura?')===true;
  }
  function chooseSlasher(){
   return doc?.defaultView?.confirm?.('Rebanador: ¿Reducir la velocidad de la criatura en 10 ft hasta el inicio de tu próximo turno?')===true;
  }
  function chooseSavage({phase,original,rolled}){
   const sum=values=>values.reduce((total,value)=>total+value,0),first=sum(original);
   const message=phase==='offer'?'Atacante salvaje: tus dados de arma suman '+first+'. ¿Volver a tirarlos?':
    'Atacante salvaje: original '+first+' | nueva tirada '+sum(rolled)+'. Acepta para usar la nueva; cancela para conservar la original.';
   return doc?.defaultView?.confirm?.(message)===true;
  }
  function chooseElven(dice){
   const selected=doc?.defaultView?.prompt?.('Precisión élfica: elige qué dado de ventaja repetir (o cancela).\n1 · '+dice[0]+'\n2 · '+dice[1],'')?.trim();
   return selected==='1'?0:selected==='2'?1:null;
  }
  function choosePiercer({value,sides,rolled}){
   const view=doc?.defaultView;
   if(rolled.length===1)return view?.confirm?.('¿Usar Perforador y volver a tirar el '+value+' (d'+sides+')? Se usa el nuevo resultado aunque sea menor.')===true;
   const choice=view?.prompt?.('Usar Perforador: elige un dado para volverlo a tirar. Se usa el nuevo resultado aunque sea menor.\n'+
    rolled.map((face,i)=>(i+1)+' · '+face+' (d'+sides+')').join('\n'),'')?.trim();
   return /^\d+$/.test(choice||'')?Number(choice)-1:null;
  }
  const isHandFollowup=mode=>['two-weapon','hand-crossbow-bonus','throw-offhand'].includes(mode);
  function handFollowupRange(mode){
   if(mode==='martial-prepared')try{const profile=combat.attackProfile(state.player,{attackMode:mode,state});return profile.longRangeFt||profile.rangeFt;}catch{return null;}
   if(mode==='throw-weapon'){
    const w=state.player.attacks.find(w=>w.id===state.player.activeAttackId);return arms?.managed(state.player)&&arms.canUse(state.player,w)?arms.throwRange(w)?.[1]||null:null;
   }
   const weapon=combat.handBonusWeapon(state.player,state,mode);
   if(!weapon)return null;
   const profile=sheet.attack(state.player,weapon.id);
   return mode==='throw-offhand'?arms.throwRange(weapon)[1]:profile.longRangeFt||profile.rangeFt;
  }
  const BCommands=p=>combat.maneuvers(p).length>0||p.features?.class?.subclassId==='kensei';
  function canPlayerWeapon(followup){
   const p=state.player,w=p.attacks.find(a=>a.id===p.activeAttackId),t=state.creatureTurns;
   if(!followup&&!combat.turnChoiceAllowed(state,'player','action'))return false;
   if(p.shellDefense||w?.spellGenerated&&p.warlockEffects?.[w.spellGenerated]?.dormant)return false;
   if(w?.spellAttack&&(followup||t?.actionsUsed?.includes('player')))return false;
   if(t&&BCommands(p)&&!followup&&t.playerAttacked&&(t.martialAttacks||0)>=Math.max(1,p.features?.class?.extraAttack||1))return false;
   if(followup==='charger-hit')return combat.chargerReady(p,state)&&!!w&&!sheet.rangedAttack(w)&&arms?.canUse(p,w)!==false;
   if(followup==='martial-prepared'){const id=p.martialPrepared?.id;return id==='quick-toss'?combat.bonusActionAvailable(state,'player'):id==='brace'||id==='riposte'?bestiary.canReact(state,'player'):id==='lunging-attack'&&!!state.creatureTurns&&canPlayerWeapon();}
   if(followup==='orcish-reaction')return combat.canOrcReply(state)&&arms?.fireAllowed(p,w)!==false;
   if(isHandFollowup(followup))return !!combat.handBonusWeapon(p,state,followup);
   if(arms?.fireAllowed(p,w)===false)return false;
   if(followup==='polearm')return combat.canPolearmFollowup(p,state);
   if(followup==='great-weapon')return combat.canGreatWeaponFollowup(p,state);
   return !t||bestiary.ownActionAvailable(state,'player')||t.active&&t.order[t.at]==='player'&&
    !t.surprised?.includes('player')&&p.hp>0&&!p.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c))&&
    (arms?.canAttackMore(p,t,w)===true||BCommands(p)&&t.playerAttacked&&(t.martialAttacks||0)<Math.max(1,p.features?.class?.extraAttack||1));
  }
  function chooseSanctuary({candidates}){
   const T=globalThis.FH_DND_SPELL_TEXT,answer=doc?.defaultView?.prompt?.(T.sanctuaryRedirect+'\n'+candidates.map((id,i)=>(i+1)+' · '+(id==='player'?state.player.name:(state.actors[id]?creatureLabel(state.actors[id]):id))).join('\n'),'');
   return candidates[Number(answer)-1]??null;
  }
  function playerAttack(targetId,followup){
   const conf=state.creatureTurns?.warlockMotion;
   if(conf?.id==='player'&&conf.kind==='random-melee'&&conf.targetId!==targetId){notice('Confusión obliga a atacar al blanco elegido por el dado.',2200);return null;}

   if(closed)return null;
   if(!followup&&state.player.activeAttackId==='dart'&&combat.hasStyle(state.player,'thrown-weapon-fighting'))followup='throw-weapon';
   const p=player(),t=globalThis.FH_DND_TEXT;
   const actionAvailable=()=>canPlayerWeapon(followup);
   const range=()=>handFollowupRange(followup);
   if((isHandFollowup(followup)||followup==='throw-weapon')&&!range())return null;
   if(p.inactive||p.sleeping||p.inElevator||state.player.hp===0||!actionAvailable()){
    notice(t?.unavailable||'',1500);return null;
   }
   const reachFt=range()||activeMeleeReach();
   const candidate=targetId?[readTarget(targetId)].filter(Boolean):listTargets(p,reachFt);
   let target=candidate.map(value=>readTarget(value.id)).find(value=>value&&canTarget(value.id,p,reachFt));
   if(!target){notice(t?.empty||'',1500);return null;}
   const originalTarget=target,wardTarget=combat.sanctuaryTarget(state.player,target.id,{targetAt:id=>creatureFor(id)||{hp:1},candidates:listTargets(p,reachFt).map(t=>t.id),choose:chooseSanctuary,random});
   if(wardTarget!==null)target=readTarget(wardTarget);
   const targetIdChosen=target.id;selectedTargetId=targetIdChosen;
   const mode=()=>isHandFollowup(followup)||followup==='throw-weapon'||followup==='orcish-reaction'||followup==='charger-hit'||followup==='martial-prepared'?followup:followup==='polearm'?'polearm-butt':followup==='great-weapon'?
    (selectedAttackMode()==='great-weapon-master'?'great-weapon-bonus-power':'great-weapon-bonus'):selectedAttackMode();
   const attackMode=mode();
   const intent={sessionId,rulesetId:'dnd',actionId:sessionId+':player:'+(++sequence),...(attackMode?{attackMode}:{}),
    revision:state.revision,action:'attack',actor:{kind:'player',id:playerId},
    target:{kind:target.type,id:targetIdChosen}};
   if(wardTarget===null){const profile=combat.attackProfile(state.player,{attackMode,state});apply({rulesetId:'dnd',actionId:intent.actionId,actorId:playerId,targetId:originalTarget.id,blocked:true,hit:false,critical:false,roll:0,total:0,damage:0,damageBeforePool:0,temporaryHpDamage:0,hpDamage:0,defeated:false,damageType:profile.damageType},intent);return null;}
   try{return session.requestAttack(intent,{
    authorize:()=>!closed&&mode()===attackMode&&state.player.hp>0&&actionAvailable()&&canTarget(targetIdChosen,player(),range()||activeMeleeReach()),
    chooseElven,choosePiercer,chooseSavage,chooseSlasher,chooseOrcFury,chooseLuck,choosePrecision,chooseHitManeuver,chooseDefensiveFlourish:({choices})=>{
     const free=choices.find(x=>x.key===null),paid=choices.find(x=>x.key!==null);
     if(free&&paid){const answer=doc?.defaultView?.prompt?.('Floritura defensiva: 1 · gastar inspiración (d'+paid.sides+'), 2 · d6 sin gastar','2');return answer==='1'?paid:answer==='2'?free:null;}
     const pick=choices[0];return doc?.defaultView?.confirm?.('¿Usar Floritura defensiva (d'+pick.sides+(pick.key?', gastar inspiración':'')+')?')===true?pick:null;
    },chooseWeaponReroll,chooseCrusher:result=>chooseCrusher(crusherOptions(result)),
    execute:()=>null
   });}catch(error){notice(t?.unknown||'',1500);return null;}
  }
  function chooseHitManeuver({menu}){
   const names=globalThis.FH_DND_FEAT_TEXT?.maneuvers||{};
   const selected=Number(doc.defaultView?.prompt?.('Impacto. Elige una maniobra, o cancela.\n'+menu.map((m,i)=>(i+1)+' · '+(names[m.id]||m.id)+' ('+m.key.split(':')[1]+')').join('\n'),''));
   const m=menu[selected-1];if(!m)return null;
   const score=state.player.abilities,def=score.str>=score.dex?'FUE':'DES';
   const c=doc.defaultView?.prompt?.('Para la CD de la maniobra, elige FUE o DES.',def)?.trim().toUpperCase();
   return c==='FUE'||c==='DES'?{...m,ability:c==='FUE'?'str':'dex'}:null;
  }
  function resolveMartialHit(actor,id,m,attack){
   const names=globalThis.FH_DND_FEAT_TEXT?.maneuvers||{},label=names[m.id]||m.id;
   const defense=['goading-attack','menacing-attack'].includes(m.id)?'wis':
    ['trip-attack','pushing-attack','disarming-attack'].includes(m.id)?'str':null;
   const size=globalThis.FHDndContent2014?.monsters?.[actor.bestiaryId]?.size?.toLowerCase();
   const turns=state.creatureTurns,expires=turns.round+(turns.order.indexOf('player')<=turns.at?1:0);
   const smallEnough=!['huge','gargantuan'].includes(size);
   const save=actor.hp>0&&defense&&(!['trip-attack','pushing-attack'].includes(m.id)||smallEnough)?
    combat.savingThrow(actor,defense,m.dc,{random}):null;
   let effect='';
   if(m.id==='sweeping-attack'){
    const options=mapIds().filter(k=>k!==id&&mapActor(k)?.hp>0&&participants.distance(actor.mapParticipant.position,mapActor(k).mapParticipant.position)<=5+1e-8&&canTarget(k,player(),activeMeleeReach()));
    if(options.length){
     const select=Number(doc.defaultView?.prompt?.('Elige otra criatura a 5 ft del blanco que esté también a tu alcance. '+options.map((k,i)=>(i+1)+' · '+readTarget(k).label).join(' / '),''));
     const secondId=options[select-1],second=mapActor(secondId);
     if(second&&attack.roll!==1&&(attack.roll===20||attack.total>combat.armorClass(second)+combat.coverBonus(second.mapParticipant.cover))){
      const resolved=combat.resolveDamage(second,[{type:attack.damageType,amount:m.face}],{sourceActor:state.player,attack:true,magical:attack.magical,random});
      combat.copyDamageResult(second,resolved);effect=creatureLabel(second)+' recibe '+resolved.damage+' PG';
     }
    }
   }
   if(actor.hp>0&&m.id==='distracting-strike'){actor.martialDistracted=true;effect='ventaja para el siguiente ataque de otro combatiente';}
   if(save&&!save.success){
    if(m.id==='trip-attack'&&!actor.conditionImmunities?.includes('prone')){
     actor.conditions=[...new Set([...(actor.conditions||[]),'prone'])];effect='Derribada';
    }
    if(m.id==='goading-attack'){actor.martialGoad={round:expires};effect='desventaja si ataca a otro blanco';}
    if(m.id==='menacing-attack'&&!actor.conditionImmunities?.includes('frightened')){
     actor.martialFear={round:expires};effect='Asustada por ti';
    }
    if(m.id==='pushing-attack'){
     const to=actor.mapParticipant.position,p=player(),len=Math.hypot(to.x-p.x,to.z-p.z);
     const pick=doc.defaultView?.prompt?.('El objetivo falló la salvación. ¿Cuántos ft quieres empujarlo, de 0 a 15?','15'),feet=Number(pick);
     if(len>0&&Number.isFinite(feet)&&feet>0&&feet<=15){
      const dest={floor:to.floor,x:to.x+(to.x-p.x)/len*feet*.3048,z:to.z+(to.z-p.z)/len*feet*.3048};
      if(!mapPositionOccupied(id,dest,to)&&practiceMap?.canTraverse(to,dest,'forced')){actor.mapParticipant.position=dest;effect='empujada '+feet+' ft';}
     }
    }
    if(m.id==='disarming-attack'){
     const grabbed=doc.defaultView?.prompt?.('El blanco soltó un objeto. Elige su nombre para registrar dónde cayó.','')?.trim();
     if(grabbed){actor.martialDropped={item:grabbed.slice(0,90),position:{...actor.mapParticipant.position}};
      const used=simpleMapStrikes(actor);
      if(used.length&&doc.defaultView?.confirm?.('¿El objeto era el arma que usa en '+used[0].label+'?')===true){actor.martialDisarmed=used[0].id;}
      effect=actor.martialDropped.item+' cae a sus pies';
     }
    }
   }
   if(m.id==='maneuvering-attack'){
    const allies=mapIds().filter(k=>mapActor(k)?.mapParticipant?.relation==='ally'&&bestiary.canReact(state,k)&&
     mapActor(k).mapParticipant.position.floor===player().floor);
    if(allies.length){
     const pick=Number(doc.defaultView?.prompt?.('El DM confirma que el aliado elegido puede verte u oírte y acepta gastar su reacción. '+allies.map((k,i)=>(i+1)+' · '+creatureLabel(mapActor(k))).join(' / '),''));
     const ally=mapActor(allies[pick-1]),id=allies[pick-1];
     if(ally){
      const limit=combat.movementSpeed(ally)/2,options={arriba:[0,-1],derecha:[1,0],abajo:[0,1],izquierda:[-1,0]};
      const ask=doc.defaultView?.prompt?.('Desplazamiento, hasta '+limit+' ft. Escribe distancia y dirección (por ejemplo, 5 derecha). El blanco de la maniobra no provoca oportunidad; el DM dirige las de otros.','');
      const match=/^(\d+(?:\.\d+)?)\s+(arriba|derecha|abajo|izquierda)$/i.exec(ask?.trim()||'');
      if(match&&+match[1]>0&&+match[1]<=limit){
       const from=ally.mapParticipant.position,[x,z]=options[match[2].toLowerCase()],to={floor:from.floor,x:from.x+x*+match[1]*.3048,z:from.z+z*+match[1]*.3048};
       if(!mapPositionOccupied(id,to,from)&&participants.distance(to,player())>2.3&&practiceMap.canTraverse(from,to,'move')){
        ally.mapParticipant.position=to;turns.reactionsUsed=[...(turns.reactionsUsed||[]),id];effect=creatureLabel(ally)+' gasta reacción y avanza '+match[1]+' ft';
       }
      }
     }
    }
   }
   state.lastMartial={id:m.id,die:m.face,save,effect};
   notice(label+': +'+m.face+' al daño'+(save?' · '+(save.roll+save.bonus)+' contra CD '+m.dc:'')+(effect?' · '+effect:''),3200);
  }
  function chooseManeuver({id,sources}){
   const label=globalThis.FH_DND_FEAT_TEXT?.maneuvers?.[id]||id,view=doc?.defaultView;
   if(sources.length===1)return view?.confirm?.(label+': ¿gastar un dado de superioridad?')===true?sources[0].key:null;
   const index=Number(view?.prompt?.(label+': elige dado, o cancela. '+sources.map((s,i)=>(i+1)+' · '+s.key.split(':')[1]).join(' / '),''));
   return sources[index-1]?.key??null;
  }
  function choosePrecision({roll,total,sources}){
   const view=doc?.defaultView;
   if(sources.length===1)return view?.confirm?.('Ataque de precisión: '+roll+' para '+total+'. ¿Gastar un dado de superioridad y sumarlo al ataque?')===true?sources[0].key:null;
   const labels=sources.map((d,i)=>(i+1)+' · '+(globalThis.FH_DND_FEAT_TEXT?.names[d.id]||d.id)).join(' / ');
   const n=Number(view?.prompt?.('Ataque de precisión: '+total+'. Elige el dado de superioridad o cancela. '+labels,''));
   return sources[n-1]?.key??null;
  }
  const chooseWeaponReroll=({face,index,sides})=>doc.defaultView?.confirm?.('Combate con armas a dos manos: dado '+(index+1)+' de '+sides+' caras sacó '+face+'. ¿Repetirlo y usar el nuevo?')===true;
  function resolveRidingState(){
   const p=player(),link=state.player.mountedOn;if(!link||!participants||!teleportWorld||!practiceMap)return;
   const a=mapActor(link.id),at=a?.mapParticipant.position;
   if(!at||p.floor!==at.floor){
    delete state.player.mountedOn;state.revision++;try{save();}catch{};return;
   }
   const distance=participants.distance(p,at),prone=state.player.conditions?.includes('prone');
   if(distance>1e-4&&participants.distance(at,link.point)<1e-4){
    // El jinete salió del asiento (por ejemplo, con un teletransporte propio).
    delete state.player.mountedOn;state.revision++;try{save();}catch{};return;
   }
   // Desplazarse desde el control de Monturas ya dejó a ambos en la misma posición.
   const cause=!a.hp||a.conditions?.includes('prone')?'mount-prone':
    distance>1e-4?'forced':prone&&!link.proneCheck?'rider-prone':null;
   if(!cause){
    if(!prone&&link.proneCheck){delete link.proneCheck;state.revision++;try{save();}catch{}}
    return;
   }
   const landing=[...Array(8)].map((_,i)=>({floor:at.floor,x:at.x+Math.cos(i*Math.PI/4)*1.524,z:at.z+Math.sin(i*Math.PI/4)*1.524}));
   if(distance>1.81&&distance<=5+1e-8)landing.unshift({x:p.x,z:p.z,floor:p.floor});
   try{
    const plan=participants.settleMount(state,{cause,riderPoint:p,landing,random,chooseLuck,
     clear:(from,to,id)=>teleportWorld.canOccupy(to)&&!mapPositionOccupied(id,to,from)&&practiceMap.canTraverse(from,to,'walk'),
     chooseReaction:()=>doc.defaultView?.confirm?.('Tu montura cayó. ¿Gastar la reacción para desmontar y aterrizar de pie?')});
    const undo=teleportWorld.move(plan.to);
    try{commitCreature(plan.state);}catch(error){undo();throw error;}
    notice(plan.stayed?'Salvación DES CD 10: sigues montado.':plan.prone?'Caíste de la montura y quedaste derribado.':'Desmontaste y aterrizaste de pie.',2500);
   }catch{
    // No desplazar al personaje a través de una pared, a otro piso o a una casilla ocupada.
    delete state.player.mountedOn;state.player.conditions=[...new Set([...(state.player.conditions||[]),'prone'])];state.revision++;
    try{save();}catch{};notice('La montura cayó o se movió. El DM adjudica una casilla libre para el jinete derribado.',2500);
   }
  }
  function syncCurses(next,now){
   const M=globalThis.FHDndSpellActions;
   let expired=combat.expireTomb(next.player,now);
   if(globalThis.FHDndSpellEffects?.expire(next,{now}))expired=true;
   if(sheet.rechargeRepulsionShield(next.player,now,sides=>combat.rollDie(sides,random)))expired=true;
   for(const a of Object.values(next.actors))if(combat.expireTomb(a,now))expired=true;
   const helped=M?.syncHexblade(next,now,{
    origin:player(),canSee:teleportWorld?.canSee,
    chooseTransfer:ids=>{
     const view=doc?.defaultView,names=ids.map((id,i)=>(i+1)+' '+creatureLabel(next.actors[id]));
     const answer=view?.prompt?.('Maestro de maldiciones: elige un nuevo blanco a 30 ft o cancela para recuperar PG. '+names.join(' · '),'');
     const index=Number(answer);
     return Number.isInteger(index)&&index>0?ids[index-1]:null;
    },onHeal:hp=>notice('Maldición de la Espada Maldita: recuperas '+hp+' PG.',2400)
   });
   return M?.syncWarlockEffects(next,now)===true||helped===true||expired;
  }
  function commitCreature(next){if(closed)throw Error('DND_ENGINE_CLOSED');
   if(next.player.hp===0||next.player.conditions?.some(c=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(c)))delete next.player.cloakOfFlies;
   if(state.player.warlockShroud&&next.player.warlockShroud){
    const t=state.creatureTurns,n=next.creatureTurns;
    if(state.lastSpell?.id!==next.lastSpell?.id||(!t?.actionsUsed?.includes('player')&&n?.actionsUsed?.includes('player'))||
       (!t?.reactionsUsed?.includes('player')&&n?.reactionsUsed?.includes('player')))delete next.player.warlockShroud;
   }
   syncSpellZones(next);combat.syncSpellVeil(next,readMinute());syncCurses(next,readMinute());zones?.expire(next,readMinute());if(next.player.transitReturn?.ready){teleportWorld.move(next.player.transitReturn.point);delete next.player.transitReturn;}for(const key of Object.keys(state))if(!Object.hasOwn(next,key))delete state[key];Object.assign(state,next);save();renderSpellZones();updateHud();return next;}
  function chooseLuck(info){
   const view=doc?.defaultView,dice=info.dice.join(' / ');
   if(info.phase==='race')return view?.confirm?.('Suerte de mediano ('+info.kind+'): '+dice+'. ¿Repetir un 1 natural? Debes conservar el nuevo dado.')===true;
   if(info.phase==='ally'){
    const name=mapActor(info.id)?creatureLabel(mapActor(info.id)):'la criatura aliada';
    return view?.confirm?.('Suerte abundante: '+name+' obtuvo un 1 natural ('+dice+'). ¿Gastar tu reacción para repetirlo? La suerte de mediano queda suspendida hasta el fin de tu próximo turno.')===true;
   }
   if(info.phase==='offer')return view?.confirm?.('Afortunado · '+info.kind+': '+dice+'. ¿Gastar un punto y tirar un d20 adicional antes de resolver el resultado?')===true;
   if(info.phase==='pick'){
    const menu=info.dice.map((n,i)=>(i+1)+': '+n).join(' · '),v=view?.prompt?.('Afortunado · '+info.kind+'. Elige el dado: '+menu,String(info.dice.indexOf(info.original)+1));
    return /^[1-9]$/.test(v||'')?Number(v)-1:null;
   }
   return false;
  }
  function allyFortune(next,id,r,advantage,kind){
   const actor=participants?.participant(next,id),from=player(),to=actor?.mapParticipant.position;
   const visible=!!to&&!from.inactive&&!from.sleeping&&!from.inElevator&&!state.player.conditions?.includes('blinded')&&
    !combat.invisible(actor)&&participants.distance(from,to)<=30+1e-8&&teleportWorld?.canSee(from,to)===true;
   return combat.tryBountiful(next,id,r,{advantage,visible,kind,choose:chooseLuck,now:readMinute(),random});
  }
  function pcFortune(r,flags,kind='prueba'){
   const base=state.player,actor={...base};
   const out=combat.ownFortune(actor,r,{advantage:flags?.advantage===true,choose:chooseLuck,random,kind});
   if(out.lucky){state.player=actor;state.revision++;try{save();}catch{}updateHud();}
   return out;
  }
  const chooseOrcFury=()=>doc?.defaultView?.confirm?.('Furia orca: ¿gastar un uso para sumar un dado de daño de esta arma?');
  const chooseFade=()=>doc?.defaultView?.confirm?.('Desvanecerse: ¿gastar tu reacción y el uso para volverte Invisible?');
  const chooseFlamesDie=({index,sides})=>doc?.defaultView?.confirm?.('Llamas de Phlegethos: dado '+(index+1)+' de '+sides+' caras salió 1. ¿Repetirlo una vez?');
  function chooseTalisman({kind,total,dc}){
   return doc?.defaultView?.confirm?.('Falló la '+(kind==='save'?'salvación':'prueba')+' ('+total+' contra CD '+dc+'). ¿Gastar un uso del talismán para sumar 1–4?')===true;
  }
  function chooseFamiliarResistance({id,damage}){
   return doc?.defaultView?.confirm?.(creatureLabel(mapActor(id))+' va a recibir '+damage+' PG. ¿Gastar tu reacción de Maestro de la Cadena para darle resistencia contra este daño?')===true;
  }
  function chooseTomb({damage,temporaryHp,current}){
   return doc.defaultView?.confirm?.('Tumba de Levistus: ¿gastar tu reacción ante '+damage+' PG de daño y '+(current?'reemplazar tus '+current+' PG temporales por ':'recibir ')+temporaryHp+' PG temporales? Quedas incapacitado y vulnerable al fuego después de este daño hasta el fin de tu próximo turno.')===true;
  }
  function fliesInRange(id,s){
   const to=s.actors[id]?.mapParticipant?.position,from=player();
   return !!to&&!from.inactive&&!from.sleeping&&!from.inElevator&&s.actors[id].mapParticipant.cover!=='full'&&
    participants.distance(from,to)<=5+1e-8&&participantMap.canReach(from,to);
  }
  const chooseEndurance=()=>doc?.defaultView?.confirm?.('Aguante incansable: ¿gastar el uso para quedar con 1 PG en vez de caer a 0?');
  function offerOrcReply(){
   if(!state.player.features?.feats?.some(f=>f.id==='orcish-fury'))return;
   state.orcishReply=state.revision;
   try{
    if(!canPlayerWeapon('orcish-reaction'))return;
    const options=listTargets(player(),activeMeleeReach()).filter(x=>mapActor(x.id));
    if(!options.length||doc?.defaultView?.confirm?.('Furia orca: ¿gastar tu reacción para hacer un ataque con el arma que empuñas?')!==true)return;
    let target=options[0];
    if(options.length>1){
     const choice=doc.defaultView?.prompt?.('Elige el blanco de Furia orca:\n'+options.map((x,i)=>(i+1)+' · '+x.label).join('\n'),'');
     target=options[Number(choice)-1];
    }
    if(target)playerAttack(target.id,'orcish-reaction');
   }finally{delete state.orcishReply;}
  }
  function repulsionDestination(next,id){
   const a=next.actors[id],from=a?.mapParticipant?.position,origin=player();
   if(!from||!origin||from.floor!==origin.floor||!practiceMap)return null;
   const dx=from.x-origin.x,dz=from.z-origin.z,len=Math.hypot(dx,dz);if(len<1e-8)return null;
   const entry=sheet.activeEnchantment(next.player,'repulsion-shield');
   const raw=doc?.defaultView?.prompt?.('Escudo Repulsor · '+entry.charges+'/4 cargas. Empujar de 1 a 15 ft (reacción).','15');
   const feet=Number(raw);if(raw==null||!Number.isFinite(feet)||feet<=0||feet>15)return null;
   const to={floor:from.floor,x:from.x+dx/len*feet*.3048,z:from.z+dz/len*feet*.3048};
   if(!practiceMap.canTraverse(from,to,'forced')||mapPositionOccupied(id,to,from)||isPracticePositionOccupied(to)||teleportWorld?.canOccupy?.(to)===false)return null;
   return {to,feet};
  }
  function afterRepulsionReach(next,id,targetId,actionId){
   const actor=next.actors[id],from=actor?.mapParticipant?.position,to=targetId==='player'?player():next.actors[targetId]?.mapParticipant?.position;
   const action=simpleMapStrikes(actor).find(a=>a.id===actionId);
   return !!from&&!!to&&!!action&&from.floor===to.floor&&participants.distance(from,to)<=action.reach+1e-8&&practiceMap.canTraverse(from,to,'attack');
  }
  function creatureAction(request){
   if(closed)throw Error('DND_ENGINE_CLOSED');
   const source=mapActor(request.actorId),summon=source?.summonedMagic;if(summon?.uncontrolled&&summon.attackNearest){const from=source.mapParticipant.position,def=globalThis.FHDndContent2014,forms=def.spells[summon.spellId]?.summoning?.forms||[];const targets=['player',...mapIds()].filter(id=>id!==request.actorId&&(id==='player'?state.player.hp>0:mapActor(id)?.hp>0&&!forms.includes(mapActor(id).bestiaryId))).map(id=>({id,d:participants.distance(from,id==='player'?player():mapActor(id).mapParticipant.position)}));const chosen=targets.find(x=>x.id===request.targetId);if(!chosen||chosen.d>Math.min(...targets.map(x=>x.d))+1e-7)throw Error('DND_ENCOUNTER_INVALID');}
   const web=bestiary.webAction(state.actors[request.actorId],request.actionId);
   // Telaraña en el mapa sólo usa posiciones y visibilidad de su adaptador.
   const sight=request.targetId==='player'?(mapActor(request.actorId)?
    {visible:request.context?.targetSeesAttacker===true}:readWebContext(request.actorId,request.targetId,player())):null;
   const spatial={context:{...(web?{}:request.context),...(web&&sight?sight:{}),targetSeesAttacker:sight?.visible===true}};
   const revision=state.revision;
   let resolved=bestiary.strike(state,{...request,...spatial,id:request.id||sessionId+':creature:'+(++sequence),revision:request.revision??revision},{confirmed:true,world:zoneWorld,random,chooseSanctuary,sanctuaryCandidates:(s,r)=>['player',...mapIds()].flatMap(id=>{const c=id!==r.actorId&&mapStrikeContext(r.actorId,id,r.actionId,false);return c?[{id,context:c}]:[];}),chooseEndurance,chooseTomb,chooseFamiliarResistance,chooseFade,chooseLuck,allyFortune,now:readMinute(),chooseManeuver,chooseGuard:({kind})=>doc?.defaultView?.confirm?.(kind==='protection'?'Protección: ¿gastar tu reacción para imponer desventaja a este ataque contra esa criatura?':'Intercepción: ¿gastar la reacción para reducir el daño a esa criatura?'),chooseReaction:event=>event.actorId==='player'&&chooseReaction?.(event),repulsionDestination,afterRepulsionReach});
   if(mapActor(request.actorId)&&practiceMap&&teleportWorld){
    const before=resolved.lastRebuke?.attackId;
    resolved=globalThis.FHDndSpellActions?.rebukeTalisman(resolved,{origin:player(),now:readMinute()},{
     canSee:teleportWorld.canSee,canMove:(a,b,id)=>teleportWorld.canOccupy(b)&&!mapPositionOccupied(id,b,a)&&
      !isPracticePositionOccupied(b)&&practiceMap.canTraverse(a,b,'forced'),
     choose:({amount})=>{
      if(!doc.defaultView?.confirm?.('Reprimenda del Talismán: ¿gastar tu reacción para infligir '+amount+' PG psíquicos al atacante?'))return false;
      const raw=doc.defaultView?.prompt?.('Distancia opcional de empuje, alejándose del portador: 0, 5 o 10 ft.','0');
      return ['0','5','10'].includes(raw)?+raw:0;
     },random
    })||resolved;
    if(resolved.lastRebuke?.attackId!==before){const r=resolved.lastRebuke;notice('Reprimenda del Talismán: '+r.damage+' PG psíquicos'+(r.pushed?' y '+r.pushed+' ft de empuje.':'.'),2600);}
    const id=request.actorId,occupied=(b,a=b)=>mapPositionOccupied(id,b,a);
    resolved=bestiary.gloriousCounter(resolved,{origin:player(),canSee:(a,b)=>teleportWorld.canSee(a,b)&&practiceMap.canTraverse(a,b,'attack'),
     choose:()=>doc?.defaultView?.confirm?.('Defensa Gloriosa: ¿contraatacar?')===true,
     random,now:readMinute(),chooseSmite,chooseSmiteProne,chooseElven,choosePiercer,chooseSavage,chooseSlasher,chooseOrcFury,chooseLuck,choosePrecision,chooseWeaponReroll});
    resolved=bestiary.sentinelRetaliation(resolved,{
     origin:player(),canSee:teleportWorld.canSee,
     choose:()=>doc?.defaultView?.confirm?.('Centinela: la criatura atacó a otro blanco. ¿Gastar tu reacción para atacarla?'),
     random,now:readMinute(),chooseSmite,chooseSmiteProne,chooseElven,choosePiercer,chooseSavage,chooseSlasher,chooseOrcFury,chooseLuck,choosePrecision,chooseWeaponReroll,chooseCrusher,
     canTraverse:(a,b,mode)=>!occupied(b,a)&&practiceMap.canTraverse(a,b,mode),isOccupied:p=>occupied(p)||isPracticePositionOccupied(p)
    });
   }
   if(closed||state.revision!==revision)throw Error('DND_ACTION_REVOKED');
   const retaliation=resolved.lastEncounterAction?.sentinelRetaliation;
   if(retaliation?.poison)resolved.lastPoison={id:retaliation.targetId,...retaliation.poison};
   const next=commitCreature(resolved);
   const repulse=next.lastEncounterAction.attacks?.find(a=>a.repulsion)?.repulsion;
   if(repulse)notice('Escudo Repulsor: '+repulse.feet+' ft · '+repulse.charges+'/4 cargas',2200);
   if(request.targetId==='player'&&request.context?.melee&&next.lastEncounterAction.attacks?.some(a=>!a.hit)&&bestiary.canReact(state,'player')&&mapActor(request.actorId)?.hp>0&&canTarget(request.actorId,player(),activeMeleeReach())&&combat.superiority(state.player,'riposte').length)
    preparedManeuver('riposte',request.actorId);
   if(next.lastEncounterAction.attacks?.some(a=>a.targetId==='player'&&a.survival?.id==='relentless-endurance'))offerOrcReply();
   if(web&&request.targetId==='player')notice(next.lastEncounterAction.web.applied?'Apresado por telaraña.':'La telaraña no te apresa.',2600);
   const duel=next.lastEncounterAction.attacks?.find(a=>a.targetId==='player'&&['defensive-duelist','arcane-deflection','shield'].includes(a.reaction?.id));
   if(duel){const name={'defensive-duelist':'Duelista defensivo','arcane-deflection':'Desvío Arcano',shield:'Escudo'}[duel.reaction.id];notice(name+(duel.hit?': el ataque todavía impacta.':': evitaste el impacto.'),2600);}
   return next;
  }
  function escapeWeb(){
   if(closed)throw Error('DND_ENGINE_CLOSED');
   const next=commitCreature(bestiary.escapeWeb(state,{actorId:'player',id:sessionId+':escape:'+(++sequence),revision:state.revision},{random,chooseLuck,allyFortune}));
   const result=next.lastWebEscape;
   notice((result.success?'Te soltaste de la telaraña.':'Seguís apresado.')+' Fuerza '+result.total+' / CD '+result.dc,2500);
   return result;
  }
  function creatureTurn(request,{advanceClock=true}={}){request={now:readMinute(),...request};if(closed)throw Error('DND_ENGINE_CLOSED');const round=state.creatureTurns?.round||1,next=bestiary.turn(state,{...request,id:request.id||sessionId+':turn:'+(++sequence),revision:request.revision??state.revision},{random,externalClock:!!time,fliesInRange,world:zoneWorld});if(request.phase==='start'&&next.creatureTurns.order[next.creatureTurns.at]==='player'&&combat.hasStyle(next.player,'unarmed-fighting')&&next.player.grappleLink){
   const actor=next.actors[next.player.grappleLink.targetId];
   if(actor?.hp>0&&doc.defaultView?.confirm?.('Combate sin armas: ¿infligir 1–4 PG contundentes a la criatura que ya tienes agarrada?')===true){
    const result=combat.resolveDamage(actor,[{type:'bludgeoning',amount:combat.rollDie(4,random)}],{sourceActor:next.player,random});
    combat.copyDamageResult(actor,result);notice(creatureLabel(actor)+': '+result.damage+' PG contundentes por el agarre.',2300);
   }
  }
  const order=next.creatureTurns,conf=order.warlockMotion,actorId=order.order[order.at];
  if(request.phase==='start'&&conf?.kind==='random-melee'){
   const source=actorId==='player'?player():mapActor(actorId)?.mapParticipant.position;
   const candidates=['player',...mapIds()].filter(id=>id!==actorId&&(id==='player'?next.player.hp:next.actors[id]?.hp)>0).filter(id=>{
    const at=id==='player'?player():mapActor(id)?.mapParticipant.position;
    return source&&at&&participants.distance(source,at)<=5+1e-8&&practiceMap.canTraverse(source,at,'attack');
   });
   if(candidates.length)conf.targetId=candidates[combat.rollDie(candidates.length===1?2:candidates.length,random)%candidates.length];
   else {order.actionsUsed=[...new Set([...(order.actionsUsed||[]),actorId])];conf.kind='none';}
  }
  const flies=next.lastTraitEvent?.events?.find(e=>e.id==='cloak-of-flies');
  if(flies)notice('Manto de moscas: '+creatureLabel(next.actors[flies.targetId])+': '+flies.damage+' PG de veneno.',2300);
  if(next.lastWarlockTurn?.kind==='repeat'&&next.lastWarlockTurn.events?.length){
   const labels=globalThis.FH_DND_CONTENT_TEXT?.spellNames||{};
   notice(next.lastWarlockTurn.events.map(e=>(labels[e.spell]||e.spell)+': '+(e.ended?'termina':'continúa')+' ('+e.total+' contra CD '+e.dc+')').join(' · '),3000);
  }
  commitCreature(next);if(advanceClock&&time&&next.creatureTurns.round>round){if(time.view().mode==='rounds')time.endRound();else time.action();save();updateHud();}return state;}
  function updatePractice(){
   const actor=practiceActor(),pos=actor?.opportunityPractice.position,key=pos||null;
   if(key!==practiceMarker){practiceMap?.render(pos||null);practiceMarker=key;}
   if(!hud?.practice)return;
   const panel=hud.practice,t=state.creatureTurns,moversTurn=!!t?.active&&t.order[t.at]===practiceId;
   panel.start.hidden=!!actor;
   panel.start.disabled=!!t||state.player.hp===0||state.player.classId==='unassigned'||Object.keys(state.actors).length>0;
   for(const button of panel.moves){button.hidden=!actor;button.disabled=!moversTurn||actor.hp===0||button.dataset.walk==='1'&&(!!t.practiceStopped||combat.movementSpeed(actor)<=(t.practiceMovedFt||0)+1e-7)||button.dataset.disengage==='1'&&!bestiary.ownActionAvailable(state,practiceId);}
   panel.advance.hidden=panel.finish.hidden=!actor;
   panel.advance.disabled=!(actor?.hp>0);
   const result=actor&&state.lastOpportunity;
   const text=actor?(actor.hp===0?'Criatura derrotada':moversTurn?'Turno de la criatura':'Tu turno')+' · criatura: '+actor.hp+'/'+actor.maxHp+' PG'+
    (result?.attack?(result.attack.hit?' · Reacción: impacto, '+result.attack.damage+' PG':' · Reacción: fallo')+(result.attack.sentinel?' · Centinela: movimiento detenido':''):''):'';
   const effect=actor?.slasher,details=(effect?.slow?' · Velocidad: '+combat.movementSpeed(actor)+' ft (−10 ft)':'')+
    (effect?.disadvantage?' · Desventaja en ataques':'')+(actor?.crusherAdvantage?' · Ventaja al atacarla':'');
   if(panel.status.textContent!==text+details)panel.status.textContent=text+details;
  }
  function startPractice(){
   if(!practiceMap||closed)return;
   const p=player(),where=practiceMap.start(p);
   if(!where||p.inactive||p.sleeping||p.inElevator)throw Error('DND_OPPORTUNITY_UNAVAILABLE');
   const actor=bestiary.practiceCreature(state,practiceId,where);
   delete actor.lastOpportunity;
   const next=bestiary.turn(actor,{phase:'start',actorId:practiceId,revision:actor.revision,id:sessionId+':oa-start:'+(++sequence)},{random,externalClock:true});
   commitCreature(next);time?.setMode('rounds');
  }
  function stepPractice(direction,movement='walk',disengage=false){
   const actor=practiceActor(),from=actor?.opportunityPractice.position,origin=player(),revision=state.revision;
   if(!from||origin.inactive||origin.sleeping||origin.inElevator)throw Error('DND_OPPORTUNITY_UNAVAILABLE');
   const x=from.x-origin.x,z=from.z-origin.z,length=Math.hypot(x,z),step=direction>0?1.524:Math.min(1.524,length-.65);
   if(length<=1e-7||step<=1e-7)throw Error('DND_OPPORTUNITY_UNAVAILABLE');
   const to={floor:from.floor,x:from.x+direction*x/length*step,z:from.z+direction*z/length*step};
   const next=bestiary.movePracticeCreature(state,{actorId:practiceId,to,movement,disengage,revision,id:sessionId+':oa-move:'+(++sequence)},{
    origin,canTraverse:practiceMap.canTraverse,canSee:practiceMap.canSee,random,now:readMinute(),chooseElven,choosePiercer,chooseSavage,chooseSlasher,chooseOrcFury,chooseLuck,choosePrecision,chooseWeaponReroll,chooseCrusher,isOccupied:isPracticePositionOccupied,
    choose:({kind,sentinel,polearm})=>doc.defaultView?.confirm?.((polearm?'Maestro de armas de asta: la criatura entra en tu alcance. ':sentinel?'Centinela: la criatura sale de tu alcance. ':'La criatura sale de tu alcance. ')+'¿Gastar tu reacción en un ataque de oportunidad?')
   });
   if(!closed&&state.revision===revision){if(next.lastOpportunity?.attack?.poison)next.lastPoison={id:practiceId,...next.lastOpportunity.attack.poison};commitCreature(next);}
  }
  const simpleMapStrikeCache=new WeakMap();
  function simpleMapStrikes(actor){
   if(actor?.summonedMagic?.bond==='familiar'&&!actor.chainBond?.invested)return [];
   if(!simpleMapStrikeCache.has(actor)){
    const existing=participants.simpleMelee(actor,globalThis.FH_DND_BESTIARY_ACTION_TEXT);
    if(actor.spellSpirit)for(const a of bestiary.availableActions(actor)){if(Number.isFinite(a.spiritRangeFt))existing.push({id:a.id,label:a.id==='spirit-multiattack'?globalThis.FH_DND_SPELL_TEXT.summonMultiattack:globalThis.FH_DND_SPELL_TEXT.summonAttack,reach:a.spiritRangeFt,ranged:a.spiritRangeFt>5});}
    if(actor?.chainBond?.invested)for(const a of actor.actions||[]){
     if(!Number.isFinite(a.attack_bonus)||!a.damage?.length||a.usage||existing.some(x=>x.id===a.id))continue;
     const ranged=actor.bestiaryId==='sprite'&&a.id==='action-1';
     existing.push({id:a.id,label:globalThis.FH_DND_BESTIARY_ACTION_TEXT?.[actor.bestiaryId]?.actions?.[a.id]?.[0]||a.originalName,reach:ranged?40:5,ranged});
    }
    simpleMapStrikeCache.set(actor,existing);
   }
   return simpleMapStrikeCache.get(actor);
  }
  function mapStrikeTargets(actorId){
   return [...(state.player.hp>0?[{id:'player',label:'Tu personaje'}]:[]),...mapIds().filter(id=>id!==actorId)
    .map(readTarget).filter(Boolean)];
  }
  function syncMapSelect(select,rows,placeholder){
   const key=JSON.stringify(rows.map(({id,label})=>[id,label]));
   if(select.dataset.options===key)return;
   const old=select.value;
   select.replaceChildren();select.dataset.options=key;
   for(const [id,label]of [['',placeholder],...rows.map(({id,label})=>[id,label])]){
    const option=doc.createElement('option');option.value=id;option.textContent=label;select.append(option);
   }
   if(rows.some(r=>r.id===old))select.value=old;
  }
  function mapStrikeContext(actorId,targetId,actionId,dmUnseen=false){
   const actor=mapActor(actorId);
   if(!actor||!targetId||!actionId||actorId===targetId)return null;
   const action=simpleMapStrikes(actor).find(a=>a.id===actionId),from=actor.mapParticipant.position,
    to=targetId==='player'?player():mapActor(targetId)?.hp>0?readTarget(targetId):null;
   if(!action||!to||to.inactive||to.sleeping||to.inElevator||from.floor!==to.floor)return null;
   const distanceFt=participants.distance(from,to);
   if(distanceFt>action.reach+1e-8||!practiceMap.canTraverse(from,to,'attack'))return null;
   const playerTarget=targetId==='player',blindSense=playerTarget&&!dmUnseen&&combat.hasStyle(state.player,'blind-fighting')&&distanceFt<=10+1e-8,
    visible=playerTarget&&!dmUnseen&&(borrowedSight(actorId)??(blindSense||!state.player.conditions?.includes('blinded')&&!combat.invisible(actor)&&teleportWorld.canSee(to,from)===true));
   return {melee:!action.ranged,distanceFt,targetSeesAttacker:visible,unseenAttacker:playerTarget&&!visible,
    beastBondAdvantage:globalThis.FHDndSpellActions?.beastBondAdvantage(state,actorId,targetId,readMinute(),zoneWorld)===true,
    fearSourceVisible:!!(actor.dragonFear||actor.martialFear||globalThis.FHDndSpellEffects?.fearedSource(actor,'player'))&&canSeeFearSource(actor),
    gloryNearTarget:!playerTarget&&player().floor===to.floor&&participants.distance(player(),to)<=10+1e-8,
     gloryTargetVisible:!playerTarget&&!state.player.conditions?.includes('blinded')&&!combat.invisible(state.actors[targetId])&&teleportWorld.canSee(player(),to)===true,
     guardNearAlly:!playerTarget&&!!state.actors[targetId]?.mapParticipant&&participants.distance(player(),to)<=5+1e-8,
    guardCanSee:(!state.player.conditions?.includes('blinded')||combat.hasStyle(state.player,'blind-fighting')&&participants.distance(player(),from)<=10+1e-8)&&
     (!combat.invisible(actor)||bestiary.seesInvisible(state.player,participants.distance(player(),from)))&&
     (teleportWorld.canSee(player(),from)===true||combat.hasStyle(state.player,'blind-fighting')&&participants.distance(player(),from)<=10+1e-8&&practiceMap.canTraverse(player(),from,'attack'))};
  }
  function canSeeFearSource(actor){
   return !actor?.conditions?.includes('blinded')&&!combat.invisible(state.player)&&
    actor?.mapParticipant?.position&&teleportWorld?.canSee(actor.mapParticipant.position,player())===true;
  }
  function expireReactiveFeats(){
   if(globalThis.FHDndSpellEffects?.expire(state,{now:readMinute()})){state.revision++;try{save();}catch{}}
   const p=state.player;if(!p.fadeAway&&!p.phlegethos&&!p.bountifulLock)return;
   if(combat.expireTimed(p,{now:readMinute(),hasTurns:!!state.creatureTurns})){
    state.revision++;try{save();}catch{}
   }
  }
  function expireDragonFear(){
   const adjusted=globalThis.FHDndAncestryCombat?.expires(state,readMinute());
   if(adjusted&&adjusted!==state)try{commitCreature(adjusted);}catch{}
  }
  function expireMageHand(){
   if(state.mageHand&&participants&&!participants.activeHand(state,player(),readMinute())){
    delete state.mageHand;state.revision++;try{save();}catch{}
   }
  }
  function expireThoughts(){
   const x=state.player.spellcasting?.concentration;
   if(x?.origin==='feat:telepathic'&&!globalThis.FHDndExpeditionFeats?.active(state,readMinute())){
    state.player.spellcasting.concentration=null;state.revision++;try{save();}catch{}
   }
  }
  let currentWalk=[];
  function trackWalk(a,b){
   if(syncSpellZones(state,{id:'player',from:a,to:b,kind:'walk'})){state.revision++;try{save();}catch{}renderSpellZones();}
   if(state.player.warlockShroud&&a&&b&&(a.x!==b.x||a.z!==b.z||a.floor!==b.floor)){delete state.player.warlockShroud;state.revision++;try{save();}catch{}}
   if(state.player.hiddenFrom&&!hideTile(b)){combat.reveal(state.player);state.revision++;}
   if(!motion?.record(state,a,b))return;
   const last=currentWalk.at(-1);
   if(last){
    const x=last.to.x-last.from.x,z=last.to.z-last.from.z,dx=b.x-a.x,dz=b.z-a.z;
    if(Math.abs(x*dz-z*dx)<1e-8&&x*dx+z*dz>0){last.to=b;return;}
   }
   currentWalk.push({from:a,to:b});
  }
  function finishWalk(from,to){
   const route=currentWalk;currentWalk=[];
   if(!motion||!motion.enabled(state)||!state.creatureTurns||!route.length)return;
   const seen=(actor,a,b)=>!actor.conditions?.includes('blinded')&&!combat.hiddenFrom(state.player,actor.mapParticipant?.instanceId)&&
    (!combat.invisible(state.player)||bestiary.seesInvisible(actor,participants.distance(a,b)))&&practiceMap.canTraverse(a,b,'attack');
   const departed=route.flatMap(step=>motion.departures(state,step.from,step.to,simpleMapStrikes,seen)),done=new Set();
   if(!state.creatureTurns.playerDisengaged&&!globalThis.FHDndSpellEffects?.statusFlag(state.player,'ignoreOpportunityAttacks')){
   for(const item of departed){
    const actor=mapActor(item.id);
    if(done.has(item.id)||!actor?.hp||!state.player.hp||!seen(actor,actor.mapParticipant.position,item.at))continue;
    done.add(item.id);
    if(doc?.defaultView?.confirm?.(creatureLabel(actor)+' puede gastar su reacción al salir de su alcance. ¿Ataque de oportunidad?')!==true)continue;
    try{
     const p=actor.mapParticipant.position,distanceFt=participants.distance(p,item.at),visible=!state.player.conditions?.includes('blinded')&&!combat.invisible(actor);
     const n=bestiary.departureStrike(state,{actorId:item.id,actionId:item.action.id,id:sessionId+':departure:'+(++sequence),revision:state.revision,
      context:{melee:true,distanceFt,evasiveAC:state.player.evasiveAC||0,targetSeesAttacker:visible,unseenAttacker:!visible,fearSourceVisible:!!(actor.dragonFear||actor.martialFear||globalThis.FHDndSpellEffects?.fearedSource(actor,'player'))&&canSeeFearSource(actor)}},
      {confirmed:true,random,chooseEndurance,chooseTomb,chooseFade,chooseLuck,allyFortune,now:readMinute(),chooseReaction:event=>event.actorId==='player'&&chooseReaction?.(event),repulsionDestination,afterRepulsionReach});
     if(!n.player.hp)teleportWorld.move(item.at);
     const result=commitCreature(n).lastEncounterAction;
     if(result.survival?.id==='relentless-endurance')offerOrcReply();
     notice(creatureLabel(actor)+(result.hit?' hizo '+result.damage+' PG de oportunidad.':' falló su oportunidad.'),2400);
    }catch{}
   }
   }
   if(state.player.evasiveAC){delete state.player.evasiveAC;state.revision++;try{save();}catch{}}
  }
  const hideCell=p=>p&&Number.isInteger(p.floor)&&Number.isFinite(p.x)&&Number.isFinite(p.z)?
   p.floor+':'+Math.floor((p.x+1e-7)/1.524)+':'+Math.floor((p.z+1e-7)/1.524):null;
  function hideTile(p){const cell=hideCell(p);return cell&&(state.hideGround||[]).find(x=>x.cell===cell)?.kind;}
  function mountSkulker(host){
   if(!participants||!state.player.features?.feats?.some(f=>f.id==='skulker'))return null;
   const el=(tag,text)=>{const node=doc.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
   const field=(name,x)=>{const l=el('label',name);x.setAttribute('aria-label',name);l.append(x);return l;};
   const panel=el('details'),kind=el('select'),enemies=el('fieldset'),info=el('p',''),result=el('p','');panel.className='dnd-sheet-details dnd-skulker';
   result.setAttribute('role','status');let key='';
   for(const [v,label]of [['light','Ocultación ligera (penumbra, follaje o niebla)'],['heavy','Ocultación intensa'],['none','Quitar marca']]){
    const o=el('option',label);o.value=v;kind.append(o);
   }
   const button=(name,run)=>{const x=el('button',name);x.type='button';x.onclick=()=>{try{run();}catch{result.textContent='No se pudo aplicar: revisa posición, ocultación y turno.';}};return x;};
   const mark=button('Marcar ocultación efectiva en tu casilla · DM',()=>{
    const cell=hideCell(player());if(!cell)throw Error();
    const n=JSON.parse(JSON.stringify(state)),kindAt=kind.value;
    n.hideGround=(n.hideGround||[]).filter(x=>x.cell!==cell);
    if(kindAt!=='none'){if(n.hideGround.length>=128)throw Error();n.hideGround.push({cell,kind:kindAt});}
    else combat.reveal(n.player);
    n.revision++;commitCreature(n);result.textContent='Casilla: '+(kindAt==='light'?'ocultación ligera':kindAt==='heavy'?'ocultación intensa':'sin marca')+'.';
   });
   const hide=button('Ocultarte ante las criaturas elegidas',()=>{
    const cell=hideTile(player()),t=state.creatureTurns,
     ids=[...enemies.querySelectorAll('input:checked')].map(x=>x.value).filter(id=>mapActor(id)?.hp>0&&mapActor(id).mapParticipant.position.floor===player().floor);
    if(!cell||!state.player.hp||!ids.length||t&&!bestiary.ownActionAvailable(state,'player'))throw Error();
    const roll=rollTest('skill','stealth',1,{focus:true});if(!roll)throw Error();
    const found=ids.filter(id=>{const a=mapActor(id),m=globalThis.FHDndContent2014?.monsters?.[a.bestiaryId];
     const passive=Number(m?.senses?.passive_perception)||10+Math.floor((a.abilities.wis-10)/2);
     return roll.total>passive;
    });
    const n=JSON.parse(JSON.stringify(state));if(found.length)n.player.hiddenFrom={ids:found,score:roll.total};else combat.reveal(n.player);
    if(n.creatureTurns)n.creatureTurns.actionsUsed=[...(n.creatureTurns.actionsUsed||[]),'player'];
    n.revision++;commitCreature(n);time?.action();
    result.textContent='Sigilo '+roll.total+'. '+(found.length?'Oculto ante '+found.map(id=>creatureLabel(mapActor(id))).join(', ')+'.':'Las criaturas te detectaron.');
   });
   const remove=button('Revelar tu posición · DM',()=>{if(!state.player.hiddenFrom)return;const n=JSON.parse(JSON.stringify(state));combat.reveal(n.player);n.revision++;commitCreature(n);result.textContent='Tu posición es conocida.';});
   panel.append(el('summary','Merodeador · Ocultación y Sigilo'),
    el('p','Marca sólo la ocultación efectiva frente a las criaturas que eliges. El DM toma en cuenta sentidos, luz y ruido. Si sales a suelo sin marca, te descubren.'),
    field('Ocultación efectiva · DM',kind),mark,enemies,hide,remove,info,result);host.append(panel);
   return {update(){
    const ids=mapIds().filter(id=>mapActor(id)?.hp>0&&mapActor(id).mapParticipant.relation==='hostile'),k=ids.join('|');
    if(k!==key){
     const previous=new Set([...enemies.querySelectorAll('input:checked')].map(x=>x.value));
     enemies.replaceChildren(...ids.map(id=>{const x=el('input');x.type='checkbox';x.value=id;x.checked=previous.has(id);return field(creatureLabel(mapActor(id))+' · '+id,x);}));key=k;
    }
    const msg=state.player.hiddenFrom?.ids.length?'Oculto: '+state.player.hiddenFrom.ids.map(id=>creatureLabel(mapActor(id))).join(', ')+'.':'No estás oculto.';
    if(info.textContent!==msg)info.textContent=msg;
    hide.disabled=!hideTile(player())||!ids.length||!!state.creatureTurns&&!bestiary.ownActionAvailable(state,'player');
    remove.disabled=!state.player.hiddenFrom;
   }};
  }
  function preparedManeuver(id,targetId,weaponId=null){
   const previous=state.player,alive=mapActor(targetId)?.hp>0;
   if(!alive||!combat.superiority(previous,id).length)return null;
   let n=JSON.parse(JSON.stringify(state));
   try{
    if(id==='quick-toss')n=arms.drawToThrow(n,weaponId,{technique:true});
    const source=BSource(n.player,id);if(!source)return null;
    n.player.martialPrepared={id,face:source.face,targetId};state.player=n.player;
    const attack=playerAttack(targetId,'martial-prepared');
    if(!attack)state.player=previous;
    return attack;
   }catch{state.player=previous;return null;}
  }
  const BSource=(p,id)=>combat.spendManeuver(p,id,{choose:chooseManeuver,random});
  function mountShellDefense(host){
   if(!state.player.features?.race?.traits?.includes('tortle-shell'))return null;
   const button=doc.createElement('button');button.type='button';host.append(button);
   const allowed=()=>{const p=state.player;return p.hp>0&&!p.conditions?.some(c=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(c))&&(!state.creatureTurns||(p.shellDefense?combat.bonusActionAvailable(state,'player',{exitShell:true}):bestiary.ownActionAvailable(state,'player')));};
   const update=()=>{button.textContent=state.player.shellDefense?'Salir del caparazón (acción adicional)':'Retraerse en el caparazón (acción)';button.disabled=!allowed();};
   button.onclick=()=>{if(!allowed())return;const n=JSON.parse(JSON.stringify(state)),p=n.player,t=n.creatureTurns;
    if(p.shellDefense){delete p.shellDefense;if(t)t.bonusActionsUsed=[...new Set([...(t.bonusActionsUsed||[]),'player'])];}
    else{p.shellDefense=true;p.conditions=[...new Set([...(p.conditions||[]),'prone'])];delete p.dodging;if(t)t.actionsUsed=[...new Set([...(t.actionsUsed||[]),'player'])];}
    n.revision++;commitCreature(n);update();};
   update();return {update};
  }
  function mountBladesong(host){
   if(state.player.features?.class?.subclassId!=='bladesinging')return null;
   const b=doc.createElement('button');b.type='button';host.append(b);
   const canStart=()=>{const p=state.player,o=p.features?.creation?.input,a=globalThis.FHDndRules?.armor[o?.armorId];return p.hp>0&&!o?.shield&&!['medium','heavy'].includes(a?.type)&&!p.conditions?.some(x=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(x))&&(!state.creatureTurns||combat.bonusActionAvailable(state,'player'))&&capacities.balances(p).some(x=>x.key==='class:bladesong'&&x.remaining>0)&&Number.isFinite(readMinute());};
   const update=()=>{const active=sheet.bladesongActive(state.player);b.textContent=active?'Terminar Canto de Espadas':'Canto de Espadas (acción adicional)';b.disabled=!active&&!canStart();};
   b.onclick=()=>{const n=JSON.parse(JSON.stringify(state));if(sheet.bladesongActive(n.player))delete n.player.bladesong;else{if(!canStart())return;n.player=capacities.spend(n.player,'class:bladesong');n.player.bladesong={expires:readMinute()+1};if(n.creatureTurns)n.creatureTurns.bonusActionsUsed=[...new Set([...(n.creatureTurns.bonusActionsUsed||[]),'player'])];}n.revision++;commitCreature(n);update();};
   update();return {update};
  }
  function mountMartial(host){
   if(!participants||!combat.maneuvers(state.player).length)return null;
   const el=(tag,value)=>{const n=doc.createElement(tag);if(value)n.textContent=value;return n;};
   const panel=el('details'),target=el('select'),status=el('p');panel.className='dnd-sheet-details dnd-martial';status.setAttribute('role','status');
   const label=el('label','Blanco de la maniobra');target.setAttribute('aria-label','Blanco de la maniobra');label.append(target);
   panel.append(el('summary','Maniobras · Dados de superioridad'),label);
   const actions={};
   const button=(id,name,run)=>{
    if(!combat.maneuvers(state.player).includes(id))return;
    const b=el('button',name);b.type='button';
    b.onclick=()=>{try{status.textContent=run()||'No se gastó el dado.';}catch{status.textContent='No se aplicó. Revisa alcance, turno y recurso.';}};
    actions[id]=b;panel.append(b);
   };
   function apply(id,operation){
    const n=JSON.parse(JSON.stringify(state));if(!combat.bonusActionAvailable(n,'player'))throw Error();
    const a=n.actors[target.value],where=a?.mapParticipant?.position;if(!a?.hp||!where)throw Error();
    const plan=operation(a,where);
    const used=combat.spendManeuver(n.player,id,{choose:chooseManeuver,random});if(!used)return;
    const result=plan(n,used);n.creatureTurns.bonusActionsUsed=[...(n.creatureTurns.bonusActionsUsed||[]),'player'];n.revision++;
    commitCreature(n);return result;
   }
   button('grappling-strike','Golpe de agarre (acción adicional)',()=>{
    const id=target.value,confirm=doc.defaultView?.confirm?.('Confirma que tienes una mano libre para agarrar al blanco que golpeaste.')===true;
    if(!confirm)return;
    const opp=doc.defaultView?.prompt?.('¿El blanco se defiende con Atletismo (1) o Acrobacias (2)?','1');
    if(!['1','2'].includes(opp))return;
    const next=participants.attempt(state,{targetId:id,position:player(),mode:'martial-grab',freeHand:true,
     opponentSkill:opp==='2'?'acrobatics':'athletics',chooseLuck,allyFortune,chooseManeuver,random});
    const r=commitCreature(next).lastMapGrapple;return 'Superioridad +'+r.superiority+': '+(r.success?'la criatura queda agarrada.':'no lograste agarrarla.');
   });
   button('lunging-attack','Ataque de acometida contra este blanco',()=>{
    const r=preparedManeuver('lunging-attack',target.value);return r?(r.hit?'Impacto de '+r.damage+' PG.':'Fallo; dado gastado.'):null;
   });
   let quick=null;
   if(combat.maneuvers(state.player).includes('quick-toss')){
    quick=el('select');quick.setAttribute('aria-label','Arma de Lanzamiento rápido');panel.append(quick);
    button('quick-toss','Lanzamiento rápido (acción adicional)',()=>{
     const r=preparedManeuver('quick-toss',target.value,quick.value);return r?(r.hit?'Impacto de '+r.damage+' PG.':'Fallo; dado gastado.'):null;
    });
   }
   button('feinting-attack','Finta (acción adicional)',()=>apply('feinting-attack',(a,where)=>{
    if(!canTarget(target.value,player(),5))throw Error();
    return (n,m)=>{n.player.martialFeint={targetId:target.value,face:m.face};return 'Ventaja en el siguiente ataque contra ese blanco este turno.';};
   }));
   button('rally','Reagrupar (acción adicional)',()=>apply('rally',(a,where)=>{
    if(a.mapParticipant.relation!=='ally'||doc.defaultView?.confirm?.('El DM confirma que el aliado puede verte u oírte.')!==true)throw Error();
    return (n,m)=>{const amount=Math.max(0,m.face+Math.floor((n.player.abilities.cha-10)/2)),old=a.temporaryHp||0;
     if(!old||doc.defaultView?.confirm?.(creatureLabel(a)+' tiene '+old+' PG temporales. ¿Conservar en su lugar los '+amount+' de Reagrupar?')===true){delete a.invocationEffects?.['false-life'];a.temporaryHp=amount;}
     return creatureLabel(a)+': '+(a.temporaryHp||0)+' PG temporales.';
    };
   }));
   button('evasive-footwork','Preparar juego de pies evasivo',()=>{
    if(!bestiary.ownActionAvailable(state,'player')&&!motion?.own(state)||state.player.evasiveAC)throw Error();
    const n=JSON.parse(JSON.stringify(state)),m=combat.spendManeuver(n.player,'evasive-footwork',{choose:chooseManeuver,random});
    if(!m)return;n.player.evasiveAC=m.face;n.revision++;commitCreature(n);return 'CA +'+m.face+' mientras dure tu próximo desplazamiento.';
   });
   button('bait-and-switch','Cambiar de lugar con un aliado',()=>{
    if(!motion?.own(state)||motion.budget(state).left<5)throw Error();
    const id=target.value,a=mapActor(id),from=player(),to=a?.mapParticipant?.position;
    if(a?.mapParticipant?.relation!=='ally'||!a.hp||a.conditions?.some(x=>['incapacitated','unconscious','paralyzed','stunned','petrified'].includes(x))||
     participants.distance(from,to)>5+1e-8||!practiceMap.canTraverse(from,to,'walk')||!teleportWorld.canOccupy(to)||
     doc.defaultView?.confirm?.('¿El aliado acepta el intercambio?')!==true)throw Error();
    const shield=doc.defaultView?.prompt?.('¿Quién suma el dado a la CA hasta tu próximo turno? 1: tú, 2: aliado','1');
    if(!['1','2'].includes(shield))return;
    const n=JSON.parse(JSON.stringify(state)),m=combat.spendManeuver(n.player,'bait-and-switch',{choose:chooseManeuver,random});
    if(!m)return;
    const t=n.creatureTurns,w=t.tacticalMovement||(t.tacticalMovement={feet:0,crawlFeet:0,roughFeet:0,straight:0});
    w.feet+=5;motion.resetStraight(n);n.actors[id].mapParticipant.position={floor:from.floor,x:from.x,z:from.z};
    (shield==='1'?n.player:n.actors[id]).martialBait={ac:m.face};n.revision++;
    const undo=teleportWorld.move(to);try{commitCreature(n);}catch(err){undo();throw err;}
    return 'Posiciones intercambiadas sin provocar. CA +'+m.face+'.';
   });
   button('commanders-strike','Ordenar ataque del aliado',()=>{
    const id=target.value,a=mapActor(id),victim=hud?.select.value,source=a?.mapParticipant?.position,to=readTarget(victim);
    if(a?.mapParticipant?.relation!=='ally'||!source||!to||id===victim)throw Error();
    const available=simpleMapStrikes(a).filter(x=>participants.distance(source,to)<=x.reach+1e-8&&practiceMap.canTraverse(source,to,'attack'));
    if(!available.length||doc.defaultView?.confirm?.(creatureLabel(a)+' puede usar su reacción contra '+readTarget(victim).label+'. ¿Confirma el aliado?')!==true)return;
    let chosen=available[0];if(available.length>1){
     const n=Number(doc.defaultView?.prompt?.('Elige ataque del aliado. '+available.map((x,i)=>(i+1)+' · '+x.label).join(' / '),'1'));chosen=available[n-1];
    }
    if(!chosen)return;
    const n=bestiary.commandStrike(state,{actorId:id,actionId:chosen.id,targetId:victim,id:sessionId+':command:'+(++sequence),revision:state.revision,
     context:{distanceFt:participants.distance(source,to),melee:true}},{confirmed:true,chooseManeuver,random});
    if(n===state)return;const result=commitCreature(n).lastEncounterAction;
    return creatureLabel(a)+(result.hit?' impactó e infligió '+result.damage+' PG.':' falló.');
   });
   panel.append(status);host.append(panel);
   return {update(){
    syncMapSelect(target,mapIds().filter(id=>mapActor(id)?.hp>0).map(readTarget),'Elige un participante');
    if(quick)syncMapSelect(quick,state.player.attacks.filter(w=>arms.throwRange(w)&&state.player.inventory?.items?.some(i=>i.id===w.id&&i.quantity>0)).map(w=>({id:w.id,label:w.name})),'Elige arma');
    for(const [id,b] of Object.entries(actions))
     b.disabled=!combat.superiority(state.player,id).length||(['evasive-footwork','bait-and-switch'].includes(id)?!motion?.own(state)||id==='evasive-footwork'&&!!state.player.evasiveAC:id==='lunging-attack'?!state.creatureTurns||!canPlayerWeapon():!combat.bonusActionAvailable(state,'player'));
   }};
  }
  function mountLuck(host){
   if(!participants||!state.player.features?.feats?.some(f=>f.id==='bountiful-luck'))return null;
   const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
   const field=(name,n)=>{const l=el('label');n.setAttribute('aria-label',name);l.append(el('span',name),n);return l;};
   const panel=el('details'),list=el('select'),mode=el('select'),abil=el('select'),dc=el('input'),bits=el('select'),out=el('p',''),info=el('p','');
   panel.className='dnd-sheet-details dnd-ally-luck';out.setAttribute('role','status');dc.type='number';dc.value='12';dc.min='1';dc.max='100';
    sel.setAttribute('aria-label','Criatura para montar');mode.setAttribute('aria-label','Modo de la montura');
   syncMapSelect(mode,[{id:'check',label:'Prueba'},{id:'save',label:'Salvación'}],'Elige tirada');mode.value='check';
   syncMapSelect(bits,[{id:'normal',label:'Normal'},{id:'advantage',label:'Ventaja'},{id:'disadvantage',label:'Desventaja'}],'Elige condición');bits.value='normal';
   const updateKind=()=>{
    const labels=globalThis.FH_DND_TEXT,rows=sheet.ABILITIES.map(id=>({id,label:labels?.saveName?.(id)||id}));
    if(mode.value==='check')for(const id of Object.keys(sheet.SKILLS))rows.push({id,label:labels?.skillName?.(id)||id});
    syncMapSelect(abil,rows,'Elige característica o habilidad');
   };mode.onchange=updateKind;updateKind();
   const b=el('button','Tirar por la criatura aliada');b.type='button';
   b.onclick=()=>{
    try{
     const r=bestiary.allyTest(state,{id:sessionId+':ally-luck:'+(++sequence),revision:state.revision,actorId:list.value,
      kind:mode.value,ability:abil.value,dc:Number(dc.value),advantage:bits.value==='advantage',disadvantage:bits.value==='disadvantage'},{random,allyFortune});
     const q=commitCreature(r).lastAllyTest;time?.action();
     out.textContent=(q.bountiful?'Suerte abundante: 1 → '+q.dice[q.oneRerolled.index]+'. ':'')+
      'Resultado '+(q.roll+q.bonus)+' contra CD '+q.dc+(q.success?': éxito.':': fallo.');
    }catch{out.textContent='Elige una criatura aliada, tirada, característica y dificultad.';}
   };
   panel.append(el('summary','Suerte abundante · Tiradas de aliados'),info,el('p','El DM indica qué está resolviendo. Puedes ofrecer Suerte abundante ante un 1 de un aliado visible hasta 30 ft si tienes reacción.'),
    field('Aliado que hace la tirada',list),field('Clase de tirada del aliado',mode),field('Característica o habilidad del aliado',abil),
    field('CD del aliado',dc),field('Ventaja o desventaja del aliado',bits),b,out);
   host.append(panel);const update=()=>{
    syncMapSelect(list,mapIds().filter(id=>mapActor(id)?.hp>0&&mapActor(id).mapParticipant.relation==='ally').map(id=>({id,label:readTarget(id).label})),'Selecciona un aliado');
    info.textContent=state.player.bountifulLock?'Suerte de mediano suspendida hasta terminar tu próximo turno.':'Suerte de mediano disponible.';
   };update();return {update};
  }
  function mountMovement(host){
   if(!motion||!teleportWorld?.walkFeet)return null;
   const el=(tag,txt)=>{const n=doc.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;};
   const panel=el('details'),info=el('p',''),result=el('p',''),buttons=[];panel.className='dnd-sheet-details dnd-tactical-movement';
   result.setAttribute('role','status');
   panel.append(el('summary','Movimiento táctico · DM'),info,
    el('p','Puedes caminar con los controles normales o dar pasos de hasta 5 ft en el plano. El DM marca las casillas de terreno difícil o agua. Correr usa una acción.'));
   const button=(label,run)=>{
    const b=el('button',label);b.type='button';b.onclick=()=>{try{const t=run();if(t)result.textContent=t;}catch{result.textContent='No se aplicó. Revisa turno, movimiento y alcance.';}};
    panel.append(b);return b;
   };
   const dash=button('Correr',()=>{const bonus=globalThis.FHDndSpellEffects?.statusFlag(state.player,'bonusDash')&&combat.bonusActionAvailable(state,'player');commitCreature(motion.dash(state,{bonus}));return 'Correr amplió el movimiento de este turno.';});
   const disengage=button('Destrabarse (acción)',()=>{
    if(!bestiary.ownActionAvailable(state,'player'))throw Error();
    const n=JSON.parse(JSON.stringify(state));n.creatureTurns.actionsUsed=[...(n.creatureTurns.actionsUsed||[]),'player'];
    n.creatureTurns.playerDisengaged=true;motion.resetStraight(n);n.revision++;commitCreature(n);return 'Tus pasos no provocan oportunidades este turno.';
   });
   const ground=button('Marcar o quitar terreno difícil en mi casilla',()=>{
    const p=player();if(p.inactive||p.sleeping||p.inElevator)throw Error();
    const n=commitCreature(motion.changeGround(state,p,true));return motion.rough(n,p)?'Casilla marcada como terreno difícil.':'Casilla sin terreno difícil.';
   });
   const water=button('Marcar o quitar agua en mi casilla · DM',()=>{
    const p=player();if(p.inactive||p.sleeping||p.inElevator)throw Error();
    const n=commitCreature(motion.changeGround(state,p,true,'waterGround'));
    return motion.water(n,p)?'Casilla marcada como agua.':'Casilla sin agua.';
   });
   const dive=button('Marcar o quitar inmersión completa · DM',()=>{
    const next=!combat.submerged(state.player);commitCreature(bestiary.setEnvironment(state,'player',next));
    return next?'Inmersión completa: se aplican las reglas de ataque bajo el agua.':'Fuera de inmersión completa.';
   });
   const escapeFree=button('Zafarte con Libertad de movimiento (5 ft)',()=>{
    const kinds=[...(state.player.conditions?.includes('grappled')?['table']:[]),...(state.player.webRestraint?['web']:[]),
     ...(state.player.conditions?.includes('restrained')?['restraint']:[])];
    const labels={table:'agarre',web:'telaraña',restraint:'atadura'};
    const raw=kinds.length>1?doc.defaultView?.prompt?.('¿De qué sujeción te liberas? '+kinds.map((k,i)=>(i+1)+' · '+labels[k]).join(' / '),'1'):'1';
    const kind=kinds[Number(raw)-1];
    if(!kind||!doc.defaultView?.confirm?.('DM: ¿'+labels[kind]+' no mágico?'))return;
    commitCreature(motion.escapeFreedom(state,kind,{nonmagical:true}));
    return 'Te zafaste sin tirar ni gastar una acción. Usaste 5 ft.';
   });
   for(const [label,x,z] of [['derecha',5,0],['izquierda',-5,0],['arriba',0,-5],['abajo',0,5]])
    buttons.push(button('Caminar hasta 5 ft: '+label,()=>{
     if(!motion.enabled(state)||!motion.own(state))throw Error();
     const moved=teleportWorld.walkFeet(x,z);
     if(!moved)throw Error();try{save();}catch{}updateHud();return 'Avanzaste '+(Math.round(moved/.3048*100)/100)+' ft.';
    }));
   const athlete=state.player.features?.feats?.some(f=>f.id==='athlete');
   const stand=button('Levantarte del suelo',()=>{const x=motion.stand(state);commitCreature(x.state);return 'Te levantaste gastando '+x.cost+' ft.';});
   let climb,fall,jumpLong,jumpHigh,jumpFeet,jumpDirection,approve;
   if(athlete){
    fall=button('El DM confirma que caíste al suelo',()=>{
     if(!state.creatureTurns||!state.player.hp)throw Error();
     const n=JSON.parse(JSON.stringify(state));n.player.conditions=[...new Set([...(n.player.conditions||[]),'prone'])];
     motion.resetStraight(n);n.revision++;commitCreature(n);return 'Tu personaje queda Derribado.';
    });
    climb=button('Marcar o quitar tramo de trepa en tu casilla · DM',()=>{
     const p=player(),n=motion.changeGround(state,p,true,'climbGround');commitCreature(n);return motion.climbing(n,p)?'Tramo de trepa marcado. Atleta sólo gasta la distancia real.':'Tramo de trepa quitado.';
    });
    const field=(name,n)=>{const l=el('label',name);n.setAttribute('aria-label',name);l.append(n);return l;};
    jumpFeet=el('input');jumpFeet.type='number';jumpFeet.min='0.5';jumpFeet.max='40';jumpFeet.step='0.5';jumpFeet.value='5';
    jumpDirection=el('select');const dirs={arriba:[0,-1],derecha:[1,0],abajo:[0,1],izquierda:[-1,0]};
    for(const id of Object.keys(dirs)){const o=el('option',id);o.value=id;jumpDirection.append(o);}
    approve=el('input');approve.type='checkbox';
    panel.append(field('Distancia o altura del salto en ft',jumpFeet),field('Dirección de la carrera',jumpDirection),field('El DM confirma que el salto y el aterrizaje son posibles',approve));
    const go=kind=>{
     const from=player(),[dx,dz]=dirs[jumpDirection.value],jump=motion.jump(state,{from,kind,dx,dz,feet:Number(jumpFeet.value),confirmed:approve.checked,
      clear:(a,b)=>practiceMap.canTraverse(a,b,'jump'),
      occupy:p=>teleportWorld.canOccupy(p)&&!mapIds().some(id=>{const a=mapActor(id),b=a.mapParticipant.position;return a.hp>0&&b.floor===p.floor&&participants.distance(b,p)<2.3;})});
     if(kind==='long'){
      const undo=teleportWorld.move(jump.to);
      try{
       if(!hideTile(jump.to))combat.reveal(jump.state.player);
       commitCreature(jump.state);
      }catch(e){undo();throw e;}
      currentWalk=[{from,to:jump.to}];finishWalk(from,jump.to);
     }else commitCreature(jump.state);
     approve.checked=false;
     return (kind==='high'?'Altura de ':'Distancia de ')+jump.feet+' ft '+(jump.running?'con carrera':'desde parado')+'; máximo '+jump.limit+' ft.';
    };
    jumpLong=button('Saltar en longitud',()=>go('long'));
    jumpHigh=button('Resolver salto de altura · DM',()=>go('high'));
   }
   const charger=state.player.features?.feats?.some(f=>f.id==='charger'),moves=[];
   if(charger){
    const hit=button('Atacar de Cargador (acción adicional)',()=>playerAttack(hud.select.value||undefined,'charger-hit')&&'Ataque de Cargador resuelto.');
    const defense=el('select');
    for(const [id,label]of [['athletics','Atletismo'],['acrobatics','Acrobacias']]){const o=el('option',label);o.value=id;defense.append(o);}
    const field=el('label');field.className='dnd-field';defense.setAttribute('aria-label','Defensa contra empujón de Cargador');field.append(el('span','Defensa de la criatura'),defense);panel.append(field);
    const shove=(choice,feet)=>{
     const id=hud.select.value,from=player();
     const r=participants.maneuver(state,id,{mode:'charger',choice,pushFt:feet,skill:defense.value,from,random,
      canSee:(a,b)=>practiceMap.canTraverse(a,b,'touch'),canMove:(a,b)=>!mapPositionOccupied(id,b,a)&&practiceMap.canTraverse(a,b,'forced')});
     commitCreature(r.state);return r.prone?'La criatura queda Derribada.':r.moved?'Empujaste '+r.pushed+' ft sin provocar oportunidad.':'La criatura no cambia de posición.';
    };
    moves.push({b:hit,kind:'hit'},{b:button('Derribar con Cargador (acción adicional)',()=>shove('knock')),kind:'shove'},
     {b:button('Empujar 5 ft con Cargador (acción adicional)',()=>shove('away',5)),kind:'shove'},
     {b:button('Empujar 10 ft con Cargador (acción adicional)',()=>shove('away',10)),kind:'long'});
   }
   panel.append(result);host.append(panel);
   return {update(){
    const p=player(),r=motion.budget(state),active=motion.enabled(state)&&motion.own(state),live=!!state.creatureTurns;
    const free=combat.freedomOfMovement(state.player);
    water.disabled=dive.disabled=!state.player.hp;escapeFree.hidden=!(free&&(state.player.webRestraint||state.player.conditions?.some(c=>c==='grappled'||c==='restrained')));
    escapeFree.disabled=!motion.own(state);
    const standing=state.player.conditions?.includes('prone');stand.hidden=!standing;stand.disabled=!active||r.left<(athlete?5:combat.movementSpeed(state.player)/2);
    if(athlete){fall.disabled=!live||standing;jumpLong.disabled=jumpHigh.disabled=!active||standing;climb.disabled=!state.player.hp;}
    info.textContent=(live?'Movimiento: '+(Math.round(r.used*100)/100)+' de '+r.limit+' ft gastados. ':'')+
     (motion.rough(state,p)?'Estás en terreno difícil. ':'')+
     (motion.water(state,p)?'Casilla de agua. ':'')+(combat.submerged(state.player)?'Inmersión completa. ':'')+(combat.swimsAtWalkSpeed(state.player)?'Nado: '+combat.movementSpeed(state.player)+' ft. ':'')+
     (combat.breathesUnderwater(state.player)?'Puedes respirar bajo el agua. ':'')+(free?'Libertad de movimiento activa. ':'')+(motion.climbing(state,p)?'Tramo de trepa. ':'')+
     (athlete&&active?'Carrera recta: '+Math.round((state.creatureTurns.tacticalMovement?.run||0)*100)/100+' ft. ':'')+
     (charger&&state.creatureTurns?.dashAction?'Tramo recto tras Correr: '+Math.round(r.straight*100)/100+' ft.':'')+
     (state.creatureTurns?.mobileProtected?.length?' Móvil evita oportunidades de '+state.creatureTurns.mobileProtected.length+' criatura(s) atacada(s).':'');
    dash.disabled=!active||!bestiary.ownActionAvailable(state,'player')&&!(globalThis.FHDndSpellEffects?.statusFlag(state.player,'bonusDash')&&combat.bonusActionAvailable(state,'player'))||r.limit<=0;
    disengage.disabled=!active||!bestiary.ownActionAvailable(state,'player');
    for(const b of buttons)b.disabled=!active||r.left<=1e-7;
    const id=hud?.select.value,ready=combat.chargerReady(state.player,state);
    for(const {b,kind}of moves)b.disabled=!ready||!id||(kind==='hit'?!canPlayerWeapon('charger-hit')||!canTarget(id,p,activeMeleeReach()):
      !mapActor(id)||!canTarget(id,p,5)||kind==='long'&&!combat.chargeRun(state));
   }};
  }
  function mountAncestry(host){
   const A=globalThis.FHDndAncestryCombat,b=state.player.features?.race?.breath;
   if(!A||!b||!participants||!time)return null;
   const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
   const flag=(label,input)=>{const n=el('label');n.className='dnd-field';n.append(el('span',label),input);input.setAttribute('aria-label',label);return n;};
   const panel=el('details'),list=el('select'),confirmed=el('input'),heard=el('input'),balance=el('p',''),result=el('p','');
   list.multiple=true;list.size=4;heard.type=confirmed.type='checkbox';panel.className='dnd-sheet-details dnd-draconic';result.setAttribute('role','status');
   panel.append(el('summary',A.has(state.player)?'Miedo dracónico · DM':'Aliento dracónico · DM'),balance,
    el('p','El rugido afecta sólo a las criaturas que elijas a 30 ft. Con el aliento, el DM selecciona a todas las criaturas en el '+(b.shape==='line'?'trazo de 30 × 5 ft':'cono de 15 ft')+'. Las dos opciones gastan el mismo uso.'),
    flag('Criaturas alcanzadas por el efecto dracónico',list),
    flag('El DM confirma blancos y área',confirmed),
    flag('Las criaturas elegidas oyen el rugido aunque no me vean',heard));
   const btn=(name,mode)=>{
    const b=el('button',name);b.type='button';b.onclick=()=>{
     try{
      const from=player();if(from.inactive||from.sleeping||from.inElevator)throw Error();
      const ids=Array.from(list.selectedOptions,o=>o.value),aware=ids.filter(id=>canSeeFearSource(mapActor(id))||heard.checked&&!mapActor(id)?.conditions?.includes('deafened'));
      const plan=A.release(state,{mode,from,ids,aware,confirmed:confirmed.checked,now:readMinute(),random});
      commitCreature(plan.state);time.action();updateHud();
      result.textContent='CD '+plan.dc+'. '+plan.results.map(row=>creatureLabel(mapActor(row.id))+': '+
       (row.immune?'sin efecto':mode==='fear'?(row.frightened?'Asustada':'supera SAB'):(row.damage+' PG'))).join(' · ');
      confirmed.checked=false;heard.checked=false;
     }catch(e){result.textContent=e.message==='DND_DRACONIC_RANGE'?'Algún blanco está fuera de alcance.':'Confirma la escena y revisa la acción y el uso de aliento.';}
    };
    panel.append(b);return b;
   };
   const buttons=[btn('Exhalar aliento dracónico','breath')];if(A.has(state.player))buttons.push(btn('Rugir con Miedo dracónico','fear'));
   const recovery=el('p','');panel.append(result,recovery);host.append(panel);
   let last=null;
   const update=()=>{
    const available=capacities.balances(state.player).find(x=>x.key===A.key)?.remaining||0;
    balance.textContent=available+' / 1 uso · descanso corto o largo';
    for(const b of buttons)b.disabled=!available||!!state.creatureTurns&&!bestiary.ownActionAvailable(state,'player');
    const rows=mapIds().filter(id=>mapActor(id).hp>0).map(id=>[id,readTarget(id).label]),key=JSON.stringify(rows);
    if(key!==last){
     const selected=new Set(Array.from(list.selectedOptions,o=>o.value));
     list.replaceChildren(...rows.map(([id,name])=>{const o=el('option',name);o.value=id;o.selected=selected.has(id);return o;}));
     last=key;
    }
    const r=state.lastDragonRecovery;
    recovery.textContent=r&&mapActor(r.id)?creatureLabel(mapActor(r.id))+': repetición por daño ('+r.total+' contra CD '+r.dc+'), '+(r.success?'ya no está Asustada.':'sigue Asustada.'):'';
   };update();return {update};
  }
  function mountFantasyGear(host){
   if(!arms||!state.player.inventory)return null;
   const el=(tag,copy)=>{const n=doc.createElement(tag);if(copy)n.textContent=copy;return n;};
   const panel=el('details'),notice=el('p');notice.setAttribute('role','status');panel.className='dnd-sheet-details dnd-fantasy-gear';
   const field=(label,n)=>{const box=el('label',label);n.setAttribute('aria-label',label);box.append(n);return box;};
   const number=(max)=>{const n=el('input');n.type='number';n.step='1';n.min='0';n.max=String(max);return n;};
   const name=el('input');name.maxLength=48;name.placeholder='Nombre en la ficha';
   const count=number(4),die=el('select'),range=number(300),long=number(1000),ammo=number(999),loading=el('input'),two=el('input');
   for(const n of [loading,two])n.type='checkbox';
   for(const k of [4,6,8,10,12]){const o=el('option','d'+k);o.value=String(k);die.append(o);}
   const grant=el('button','Entregar ficha de arma ficticia (DM)');grant.type='button';
   grant.onclick=()=>{
    if(!doc.defaultView?.confirm?.('¿El DM confirma que esta ficha y el saldo se entregan en la partida? No forman parte del equipo inicial.'))return;
    try{
     commitCreature(arms.grantGamePowder(state,{name:name.value,damageCount:Number(count.value),damageDie:Number(die.value),rangeFt:Number(range.value),
      longRangeFt:Number(long.value),ammo:Number(ammo.value),loading:loading.checked,twoHanded:two.checked,confirmed:true}));
     notice.textContent='Ficha entregada. Equípala desde Armas empuñadas y munición.';
    }catch{notice.textContent='Revisa los números de la ficha y sal de Rondas para entregar equipo.';}
   };
   panel.append(el('summary','Equipo opcional de pólvora · DM'),
    el('p','Configura la ficha del objeto ficticio en D&D. Artillero no añade equipo ni munición, y la propiedad Cargar no es lo mismo que el saldo de munición.'),
    field('Nombre del arma ficticia',name),field('Cantidad de dados de daño',count),field('Dado de daño del juego',die),
    field('Alcance normal en ft',range),field('Alcance largo en ft',long),field('Unidades de munición ficticia',ammo),
    field('Propiedad Cargar',loading),field('Propiedad Dos manos',two),grant,notice);
   host.append(panel);return {update(){grant.disabled=closed||!!state.creatureTurns||state.player.hp===0;}};
  }
  function mountArms(host){
   if(!arms||!state.player.inventory)return null;
   const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
   const field=(text,n)=>{const l=el('label');l.className='dnd-field';n.setAttribute('aria-label',text);l.append(el('span',text),n);return l;};
   const panel=el('details'),status=el('p',''),loadout=el('p',''),spent=el('input');spent.type='checkbox';
   panel.className='dnd-sheet-details dnd-arms';status.setAttribute('role','status');
   const selects=[el('select'),el('select')],buttons=[];
   panel.append(el('summary','Armas empuñadas y munición'),loadout,
    el('p','Durante tu turno puedes desenfundar o guardar con una interacción. Si ya la gastaste, puedes dedicar tu acción si está disponible. La ballesta de mano requiere la otra mano libre para usar un virote.'),
    field('Elige arma para mano principal',selects[0]),field('Elige arma para mano secundaria',selects[1]),
    field('Usar mi acción en vez de la interacción',spent));
   for(const [change,verb] of [['draw','Desenfundar'],['stow','Guardar']])for(const [hand,label] of [[0,'mano principal'],[1,'mano secundaria'],[2,'las dos armas']]){
    const b=el('button',verb+' '+label);b.type='button';
    b.onclick=()=>{
     try{commitCreature(arms.configure(state,{change,hand,planned:selects.map(s=>s.value),spendAction:spent.checked}));spent.checked=false;status.textContent='Equipo actualizado.';}
     catch{status.textContent='No puedes hacer ese cambio: revisa tus manos, armas en inventario y recursos del turno.';}
    };
    buttons.push({hand,b});panel.append(b);
   }
   let gripButton=null;
   if(combat.hasStyle(state.player,'great-weapon-fighting')){
    gripButton=el('button','Cambiar agarre del arma versátil');gripButton.type='button';
    gripButton.onclick=()=>{
     const p=state.player,id=p.activeAttackId,h=arms.held(p);
     if(!sheet.versatile[id]||p.features?.creation?.input?.shield||h.filter(Boolean).length!==1||!h.includes(id))return;
     const next=JSON.parse(JSON.stringify(state));
     if(p.twoHandGrip===id)delete next.player.twoHandGrip;else next.player.twoHandGrip=id;
     next.revision++;commitCreature(next);status.textContent=next.player.twoHandGrip?'Sujetas el arma con las dos manos.':'Sujetas el arma a una mano.';
    };
    panel.append(gripButton);
   }
   let throwSelect=null,throwButton=null;
   if(combat.hasStyle(state.player,'thrown-weapon-fighting')){
    throwSelect=el('select');throwButton=el('button','Desenfundar y arrojar · estilo');throwButton.type='button';
    throwButton.onclick=()=>{
     const id=hud?.select.value,previous=state.player;
     try{
      const next=arms.drawToThrow(state,throwSelect.value),weapon=next.player.attacks.find(w=>w.id===throwSelect.value);
      if(!id||!canTarget(id,player(),arms.throwRange(weapon)[1]))throw Error();
      state.player=next.player;
      const result=playerAttack(id,'throw-weapon');
      if(!result){state.player=previous;throw Error();}
      status.textContent='Arma arrojada sin gastar interacción para desenfundarla.';
     }catch{state.player=previous;status.textContent='Revisa mano libre, alcance e inventario.';}
     updateHud();
    };
    panel.append(field('Arma arrojadiza del inventario',throwSelect),throwButton);
   }
   const update=()=>{
    const p=state.player,h=arms.held(p),name=id=>p.attacks.find(w=>w.id===id)?.name||'libre';
    const bolts=p.inventory.items.find(item=>item.id==='crossbow-bolt')?.quantity||0;
    const ammo=p.inventory.items.find(item=>item.id===arms.gameAmmoId)?.quantity||0;
    const fantasy=p.attacks.some(arms.isGamePowder);
    panel.hidden=!arms.managed(p)&&!combat.hasStyle(p,'great-weapon-fighting')&&!p.attacks.some(w=>arms.crossbows.has(w.id));
    if(gripButton)gripButton.disabled=!sheet.versatile[p.activeAttackId]||!!p.features?.creation?.input?.shield||h.filter(Boolean).length!==1||!h.includes(p.activeAttackId);
    if(throwSelect){
     syncMapSelect(throwSelect,p.attacks.filter(w=>arms.throwRange(w)&&p.inventory.items.some(i=>i.id===w.id&&i.quantity>0)).map(w=>({id:w.id,label:w.name})),'Elige arma arrojadiza');
     throwButton.disabled=!!state.creatureTurns&&!bestiary.ownActionAvailable(state,'player')&&!arms.canAttackMore(p,state.creatureTurns,p.attacks.find(w=>w.id===throwSelect.value));
    }
    const value='Principal: '+name(h[0])+' · Secundaria: '+(p.features?.creation?.input?.shield?'escudo':name(h[1]))+
      ' · Virotes: '+bolts+(fantasy?' · Munición de ficha: '+ammo:'')+(arms.armorBonus(p)?' · +1 CA por Combatiente con dos armas':'');
    if(loadout.textContent!==value)loadout.textContent=value;
    const dual=p.features?.feats?.some(f=>f.id==='dual-wielder');
    for(const {hand,b} of buttons)if(hand===2){b.hidden=!dual;b.style.display=dual?'':'none';}
    const choices=p.attacks.filter(w=>!w.natural&&!w.improvised&&w.id!=='unarmed'&&p.inventory.items.some(it=>it.id===w.id&&it.quantity>0));
    for(const select of selects)syncMapSelect(select,choices.map(w=>({id:w.id,label:w.name})),'Selecciona un arma');
    const drops=(state.droppedWeapons||[]).flatMap((w,index)=>w.floor===player().floor?[{id:String(index),label:name(w.id)+' · '+Math.round(participants.distance(player(),w)*10)/10+' ft'}]:[]);
    syncMapSelect(fallen,drops,'Selecciona un arma en el suelo');recover.disabled=!fallen.value;
   };
   const fallen=el('select'),recover=el('button','Recoger el arma lanzada');recover.type='button';
   panel.append(field('Arma lanzada en el suelo',fallen),recover,status);
   recover.onclick=()=>{
    try{if(!fallen.value)throw Error();commitCreature(arms.recover(state,Number(fallen.value),player(),teleportWorld.canSee));status.textContent='Arma recuperada en el inventario.';}
    catch{status.textContent='Acércate a 5 ft del arma y reserva una interacción.';}
   };
   fallen.onchange=update;host.append(panel);update();return {update};
  }
  function mountExpeditionFeats(host){
   return globalThis.FHDndExpeditionFeats?.mount({document:doc,host,read:()=>state,now:readMinute,random,
    rows:()=>{
     const from=player();
     return mapIds().flatMap(id=>{
      const a=mapActor(id),to=readTarget(id);
      if(!to)return [];
      const feet=participants.distance(from,to),seen=!from.inactive&&!from.sleeping&&!from.inElevator&&
       !state.player.conditions?.includes('blinded')&&!combat.invisible(a)&&teleportWorld?.canSee(from,to)===true;
      return [{id,feet,seen,label:to.label}];
     });
    },
    commit:commitCreature,chooseEndurance,chooseTomb,chooseTalisman,onEndurance:offerOrcReply,chooseFade,chooseLuck,allyFortune,advance:()=>{time?.action();updateHud();}});
  }
  function mountShoveFeats(host){
   const useShield=state.player.features?.feats?.some(f=>f.id==='shield-master'),useMind=participants?.handRange(state.player)>0;
   if(!time||!participants||!teleportWorld||!(useShield||useMind))return null;
   const el=(tag,txt='')=>{const n=doc.createElement(tag);n.textContent=txt;return n;};
   const panel=el('details');panel.className='dnd-sheet-details dnd-shove-feats';
   panel.append(el('summary',useShield&&useMind?'Maestro de escudos y Telequinético':useShield?'Maestro de escudos':'Telequinético'));
   const feedback=el('p');feedback.setAttribute('role','status');
   const placeField=(name,input)=>{
    const label=el('label');input.setAttribute('aria-label',name);label.append(el('span',name+' '),input);panel.append(label,el('br'));return input;
   };
   const picker=(name,items)=>{const select=el('select');syncMapSelect(select,items.map(([id,label])=>({id,label})),name);return placeField(name,select);};
   const toggle=name=>{const e=el('input');e.type='checkbox';return placeField(name,e);};
   const number=(name,value,max)=>{const e=el('input');e.type='number';e.min='0';e.max=String(max);e.value=String(value);return placeField(name,e);};
   const button=(name,run)=>{const b=el('button',name);b.type='button';b.onclick=()=>{
    try{feedback.textContent=run()||'';}catch{feedback.textContent='No se aplicó. Revisa alcance, requisitos y acciones disponibles.';}
   };panel.append(b);return b;};
   const targets=picker('Blanco del empujón',[]);
   let shieldPush=null,mentalPush=null,defend=null,cast=null,move=null,moveDoor=null,doors=null,doorButton=null,handStatus=null;
   const push=(mode,choice,skill,willing)=>{
    const id=targets.value,source=player(),plan=participants.maneuver(state,id,{mode,choice,skill,willing,from:source,random,chooseLuck,allyFortune,
     canSee:(a,b)=>mode==='shield'?practiceMap?.canTraverse(a,b,'touch')===true:teleportWorld.canSee(a,b),
     canMove:(a,b)=>Math.hypot(source.x-b.x,source.z-b.z)>=.62&&!mapPositionOccupied(id,b,a)&&practiceMap?.canTraverse(a,b,'forced')===true
    });
    motion?.protect(plan.state,id,mode==='shield');motion?.resetStraight(plan.state);commitCreature(plan.state);time.action();
    const score=mode==='telekinetic'?(willing?'El blanco falla voluntariamente. ':'FUE '+plan.total+' contra CD '+plan.opposing+'. '):
     (plan.opposing===null?'':'Atletismo '+plan.total+' contra '+plan.opposing+'. ');
    return score+(plan.prone?'La criatura queda Derribada.':plan.moved?'La criatura se movió 5 ft, sin provocar oportunidad.':plan.success?'La criatura no cambió de posición.':'La criatura resiste.');
   };
   if(useShield){
    const mode=picker('Embestida con escudo',[['away','Alejar 5 ft'],['knock','Derribar']]);
    const skill=picker('Prueba que elige el blanco',[['athletics','Atletismo'],['acrobatics','Acrobacias']]);
    mode.value='away';skill.value='athletics';
    shieldPush=button('Empujar con escudo (acción adicional)',()=>push('shield',mode.value,skill.value,false));
    panel.append(el('p','Salvación de DES contra un efecto de mesa confirmado por el DM.'));
    const dc=number('CD de la salvación de DES',14,30),damage=number('Daño antes de la salvación',10,1000);
    const types=picker('Tipo de daño del efecto',[['fire','Fuego'],['acid','Ácido'],['cold','Frío'],['lightning','Rayo'],
     ['thunder','Trueno'],['force','Fuerza'],['piercing','Perforante'],['bludgeoning','Contundente'],
     ['slashing','Cortante'],['poison','Veneno'],['necrotic','Necrótico'],['psychic','Psíquico'],['radiant','Radiante']]);
    types.value='fire';
    const only=toggle('El efecto me tiene como único blanco'),half=toggle('Si salvo, recibo la mitad del daño');
    defend=button('Resolver salvación con escudo',()=>{
     const plan=participants.shieldCheck(state,{dc:Number(dc.value),amount:Number(damage.value),type:types.value,onlyYou:only.checked,half:half.checked,
      random,chooseEndurance,chooseTomb,chooseFade,chooseLuck,allyFortune,now:readMinute(),chooseReaction:()=>doc.defaultView?.confirm?.('Maestro de escudos: ¿Gastar la reacción para no recibir el medio daño?')===true});
     commitCreature(plan.state);if(plan.survival?.id==='relentless-endurance')offerOrcReply();
     return 'DES '+(plan.save.roll+plan.save.bonus)+(plan.extra?' (incluye +2 del escudo)':'')+' contra CD '+plan.save.dc+
      (plan.save.success?': éxito. ':': fallo. ')+(plan.blocked?'Reacción: ':'')+plan.damage+' PG de daño.';
    });
   }
   if(useMind){
    const direction=picker('Dirección telequinética',[['away','Alejar 5 ft'],['toward','Acercar 5 ft']]);
    direction.value='away';
    const willing=toggle('El blanco elige fallar la salvación de FUE');
    mentalPush=button('Empujar con Telequinético (acción adicional)',()=>push('telekinetic',direction.value,null,willing.checked));
    handStatus=el('p');handStatus.className='dnd-hand-status';panel.append(handStatus);
    const openHand=(mode,interact=false)=>{
     globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker?.();
     const revision=state.revision;
     closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{
      if(closed||state.revision!==revision)return 'La partida cambió; vuelve a intentarlo.';
      try{
       const next=participants.handAction(state,{mode,from:player(),to,now:readMinute(),
        clear:(a,b)=>practiceMap?.canTraverse(a,b,'spell')===true});
       let door=null;
       if(interact){
        const choices=teleportWorld.handDoors?.(to)||[];
        if(!choices.length)return 'No hay una puerta desbloqueada al alcance de la mano en ese punto.';
        if(choices.length===1)door=choices[0];
        else{
         const answer=doc.defaultView?.prompt?.('Puerta a accionar:\n'+choices.map((d,i)=>(i+1)+' · '+d.label).join('\n'),'')?.trim();
         door=/^\d+$/.test(answer||'')?choices[Number(answer)-1]:null;
         if(!door)return 'No elegiste la puerta.';
        }
       }
       commitCreature(next);
       if(door&&!teleportWorld.handDoor?.(to,door.id))throw Error();
       time.action();
       feedback.textContent=door?(door.open?'La mano se desplazó y cerró la puerta.':'La mano se desplazó y abrió la puerta.'):
        mode==='cast'?'Mano de mago invisible invocada, sin componentes.':'Mano de mago desplazada.';
       return null;
      }catch{return 'No es posible llegar: revisa la distancia, el paso libre y la acción.';}
     },{title:'Punto de Mano de mago',prompt:'Elige un punto libre. Alcance desde ti: '+participants.handRange(state.player)+' ft; cada movimiento hasta 30 ft.',
      cancelLabel:'Cancelar Mano de mago',quickDistances:[5,25,30,...(participants.handRange(state.player)===60?[40]:[])]});
    };
    cast=button('Invocar Mano de mago invisible',()=>openHand('cast'));
    move=button('Mover Mano de mago',()=>openHand('move'));
    moveDoor=button('Mover la mano y accionar una puerta',()=>openHand('move',true));
    doors=picker('Puerta desbloqueada cerca de la mano',[]);
    doorButton=button('Abrir o cerrar con Mano de mago',()=>{
     const hand=participants.activeHand(state,player(),readMinute()),d=teleportWorld.handDoors?.(hand?.position)?.find(x=>x.id===doors.value);
     if(!d)throw Error();
     const next=participants.handAction(state,{mode:'use',from:player(),now:readMinute()});
     commitCreature(next);
     if(!teleportWorld.handDoor?.(hand.position,d.id))throw Error();
     time.action();return d.open?'La mano cerró la puerta.':'La mano abrió la puerta.';
    });
    const objects=toggle('El DM confirma un objeto de hasta 10 lb (sin activar objetos mágicos) en el punto de la mano');
    button('Manipular un objeto de mesa con Mano de mago',()=>{
     if(!objects.checked)throw Error();
     commitCreature(participants.handAction(state,{mode:'use',from:player(),now:readMinute()}));
     time.action();objects.checked=false;return 'Se gastó la acción. El DM resuelve qué sucede con el objeto.';
    });
   }
   panel.append(feedback);host.append(panel);
   return {update(){
    syncMapSelect(targets,mapIds().map(readTarget).filter(Boolean),'Elige una criatura');
    if(shieldPush){shieldPush.disabled=!participants.shield(state.player)||!state.creatureTurns?.playerAttacked||!combat.bonusActionAvailable(state,'player');defend.disabled=!participants.shield(state.player);}
    if(mentalPush){
     const h=participants.activeHand(state,player(),readMinute()),cap=participants.handRange(state.player);
     mentalPush.disabled=!!state.creatureTurns&&!combat.bonusActionAvailable(state,'player');
     cast.disabled=!!state.creatureTurns&&!bestiary.ownActionAvailable(state,'player');
     move.disabled=moveDoor.disabled=!h||cast.disabled;
     const text='Mano de mago: '+(h?'activa e invisible':'sin invocar')+' · alcance '+cap+' ft.';
     if(handStatus.textContent!==text)handStatus.textContent=text;
     const eligible=h?teleportWorld.handDoors?.(h.position)||[]:[];
     syncMapSelect(doors,eligible,'Elige puerta');
     doorButton.disabled=move.disabled||!eligible.length;
    }
   }};
  }
  function recordPoison(id,poison){state.lastPoison={id,...poison};}
  function expireExplorationPoison(){
   const now=readMinute();
   let changed=false;
   for(const a of Object.values(state.actors)){
    if(Number.isFinite(a.poisonerEffect?.until)&&a.poisonerEffect.until<=now){delete a.poisonerEffect;changed=true;}
   }
   if(changed){state.revision++;try{save();}catch{}}
  }
  function mountHealer(host){
   if(!time||!state.player.features?.feats?.some(f=>f.id==='healer'))return null;
   const el=(tag,txt)=>{const n=doc.createElement(tag);n.textContent=txt;return n;};
   const panel=el('details','');panel.className='dnd-sheet-details dnd-healer';
   const choice=el('select','');choice.setAttribute('aria-label','Paciente');
   const status=el('p',''),uses=el('p','');status.setAttribute('role','status');
   const alive=el('input','');alive.type='checkbox';
   const label='El DM confirma que el paciente a 0 PG sigue vivo';alive.setAttribute('aria-label',label);
   const aliveLabel=el('label','');aliveLabel.append(alive,doc.createTextNode(' '+label));
   const action=(text,fn)=>{
    const b=el('button',text);b.type='button';b.onclick=()=>{try{status.textContent=fn();}catch(e){
     status.textContent=e.message==='DND_HEALER_GOLD'?'Faltan 5 PO en la bolsa.':'No se aplicó. Revisa el alcance, el kit, el descanso del paciente y tu acción.';
    }};return b;
   };
   const buy=action('Comprar kit de sanador (5 PO, 10 usos)',()=>{
    if(!restEligible())throw Error();
    commitCreature(participants.buyKit(state,{approved:true}));return 'Kit de sanador comprado: 10 usos.';
   });
   const reach=id=>{
    if(id==='player')return true;
    const from=player(),to=mapActor(id)?.mapParticipant?.position;
    return participants.distance(from,to)<=5+1e-8&&practiceMap?.canTraverse?.(from,to,'touch')===true;
   };
   const treat=mode=>{
    const id=choice.value,plan=participants.useKit(state,id,mode,{inReach:reach(id),aliveAtZero:alive.checked,random,maximizeHealingDice:maximizeHealingDice()});
    commitCreature(plan.state);time.action();alive.checked=false;
    return mode==='first-aid'?'Estabilización: '+plan.amount+' PG recuperado.':
     'Curación: '+plan.amount+' PG (dado '+plan.rolled+' + 4 + '+plan.hd+' DG máximos).';
   };
   const aid=action('Estabilizar con el kit',()=>treat('first-aid')),heal=action('Curar con el kit',()=>treat('heal'));
   const rest=action('Confirmar descanso del paciente',()=>{
    if(!restEligible())throw Error();
    commitCreature(participants.recoverTreatment(state,choice.value));return 'El paciente puede volver a recibir esta curación.';
   });
   panel.append(el('summary','Sanador'),uses,choice,aliveLabel,buy,aid,heal,rest,status);host.append(panel);
   return {update(){
    const available=participants.healerUses(state),txt='Usos del kit: '+available;
    if(uses.textContent!==txt)uses.textContent=txt;
    syncMapSelect(choice,[{id:'player',label:'Tu personaje'},...mapIds().map(id=>({id,label:creatureLabel(mapActor(id))+' · '+id}))],'Elige paciente');
    buy.disabled=!restEligible();
    aid.disabled=heal.disabled=!available||!!state.creatureTurns&&!bestiary.ownActionAvailable(state,'player');
    rest.disabled=!restEligible();
   }};
  }
  function mountPoisoner(host){
   if(!time||!state.player.features?.feats?.some(f=>f.id==='poisoner'))return null;
   const el=(tag,txt)=>{const n=doc.createElement(tag);n.textContent=txt;return n;};
   const panel=el('details','');panel.className='dnd-sheet-details dnd-poisoner';
   const supplies=el('input','');supplies.type='checkbox';
   const label='El DM confirma acceso a útiles de envenenador y materiales de juego';
   supplies.setAttribute('aria-label',label);
   const check=el('label','');check.append(supplies,doc.createTextNode(' '+label));
   const balance=el('p',''),status=el('p',''),impact=el('p','');
   status.setAttribute('role','status');impact.className='dnd-poison-impact';
   const craft=el('button','Preparar dosis (1 h y 50 PO)'),coat=el('button','Aplicar una dosis (acción adicional)');
   craft.type=coat.type='button';
   craft.onclick=()=>{
    try{
     if(!restEligible())throw Error('DND_POISON_SUPPLIES');
     const plan=combat.craftPoison(state,{confirmed:supplies.checked,now:readMinute()});
     commitCreature(plan.state);time.wait(60);status.textContent=plan.count+' dosis preparadas. Se gastaron 50 PO.';
    }catch(e){status.textContent=e.message==='DND_POISON_GOLD'?'Faltan 50 PO en la bolsa.':'Confirma los útiles y materiales durante la exploración.';}
   };
   coat.onclick=()=>{
    try{
     const weapon=state.player.attacks.find(w=>w.id===state.player.activeAttackId);
     commitCreature(combat.coatPoison(state,readMinute()));time.action();
     status.textContent=(weapon.ranged?'Proyectil del arma activa':'Arma activa')+' preparado hasta el primer impacto o 1 min.';
    }catch{status.textContent='No se aplicó. Revisa la dosis, el arma y tu acción adicional.';}
   };
   panel.append(el('summary','Envenenador'),check,craft,coat,balance,status,impact);host.append(panel);
   return {update(){
    const b=combat.poisonBalance(state,readMinute()),w=state.player.attacks.find(x=>x.id===state.player.activeAttackId),
     coated=w&&Object.hasOwn(b.coats,w.id);
    const text='Dosis: '+b.doses+(coated?' · Preparado: '+(w.name||w.id):'');
    if(balance.textContent!==text)balance.textContent=text;
    craft.disabled=!restEligible();
    coat.disabled=!b.doses||!combat.poisonable(w)||coated||!!state.creatureTurns&&!combat.bonusActionAvailable(state,'player');
    const last=state.lastPoison;
    if(last){
     const result=last.skipped?'Dosis consumida por el impacto.':last.save?.success?'CON '+(last.save.roll+last.save.bonus)+' contra CD 14: éxito; sin efecto.':
      'CON '+(last.save.roll+last.save.bonus)+' contra CD 14: fallo. '+last.damage+' PG de veneno.'+(last.immune?' Inmune al daño.':'')+(last.poisoned?' Envenenada.':'');
     if(impact.textContent!==result)impact.textContent=result;
    }
   }};
  }
  function mountPartyFeats(host){
   const F=globalThis.FHDndPartyFeats,leader=F?.has(state,'inspiring-leader'),chef=F?.has(state,'chef');
   if(!time||!F||!(leader||chef))return null;
   const el=(tag,text)=>{const n=doc.createElement(tag);if(text)n.textContent=text;return n;};
   const section=el('details');section.className='dnd-sheet-details dnd-party-feats';
   section.append(el('summary',leader&&chef?'Líder inspirador y Chef':leader?'Líder inspirador':'Chef'));
   const all=el('fieldset'),feedback=el('p'),counts=el('p');
   all.append(el('legend','Participantes que el DM confirma'));feedback.setAttribute('role','status');feedback.className='dnd-target-info';
   section.append(all,counts);
   const selected=()=>Array.from(all.querySelectorAll('input:checked'),n=>n.value);
   const option=text=>{
    const label=el('label'),input=el('input');input.type='checkbox';input.setAttribute('aria-label',text);
    label.append(input,doc.createTextNode(' '+text));section.append(label,el('br'));return input;
   };
   const button=(label,run)=>{
    const n=el('button',label);n.type='button';n.onclick=()=>{
     try{feedback.textContent=run();}
     catch{feedback.textContent='No se aplicó. Revisa los participantes, los requisitos y el turno.';}
    };
    section.append(n);return n;
   };
   const label=id=>id==='player'?'Tu personaje':readTarget(id)?.label||id;
   const reach=id=>participants?.distance(readPlayer(),readTarget(id))<=30+1e-8;
   let inspire=null,recover=null,recoverLong=null,meal=null,hour=null,long=null,eat=null,key=null;
   if(leader){
    const willing=option('El DM confirma que son amistosos, quieren escuchar y pueden verme u oírme y entenderme');
    inspire=button('Dar discurso de 10 min',()=>{
     if(!restEligible())throw Error();
     const ids=selected(),plan=F.inspire(state,ids,{confirmed:willing.checked,inReach:reach,
      choose:({id,current,offered})=>doc.defaultView?.confirm?.(label(id)+' tiene '+current+' PG temporales. ¿Reemplazarlos por los '+offered+' del discurso? Cancela para conservar los de antes.')===true?'replace':'keep'});
     commitCreature(plan.state);time.wait(10);
     return plan.results.map(x=>label(x.id)+(x.accepted?' recibe ':' conserva ')+x.temporaryHp+' PG temporales.').join(' ');
    });
    const rested=(long=false)=>{
     const ids=selected();if(!restEligible())throw Error();
     commitCreature(F.rested(state,ids,{long}));
     return 'Queda registrado su descanso '+(long?'largo':'corto')+'; pueden volver a beneficiarse del discurso.';
    };
    recover=button('Confirmar descanso corto de criaturas',()=>rested());
    recoverLong=button('Confirmar descanso largo de criaturas',()=>rested(true));
   }
   if(chef){
    const supplies=option('El DM confirma ingredientes y útiles de cocinero');
    const spent=option('El DM confirma que las criaturas elegidas comieron y gastaron un dado de golpe en este descanso');
    meal=button('Servir comida del descanso corto',()=>{
     const ids=selected(),prior=restWindow,plan=F.meal(state,ids,{confirmed:supplies.checked&&spent.checked,
      window:hitDieWindow(),playerSpent:prior?.spent===true,already:prior?.mealUsed===true,random,maximizeHealingDice:maximizeHealingDice()});
     commitCreature(plan.state);
     restWindow={...prior,revision:state.revision,mealUsed:true};
     updateHud();
     return plan.results.map(x=>label(x.id)+': '+x.healed+' PG recuperados (dado: '+x.rolled+')').join(' · ');
    });
    hour=button('Preparar bocados (1 h)',()=>{
     if(!restEligible())throw Error();const plan=F.bake(state,readMinute(),{confirmed:supplies.checked});
     commitCreature(plan.state);time.wait(60);return plan.count+' bocados preparados. Duran 8 h desde que terminas.';
    });
    long=button('Descansar 8 h y preparar bocados',()=>{
     if(!restEligible())throw Error();const plan=F.bake(state,readMinute()+480,{confirmed:supplies.checked,mode:'rest'});
     const next=combat.longRestVitals(capacities.recover(state.player,'long-rest'));delete next.inspiredByLeader;delete next.healerTreated;
     commitRest(next,{support:plan.state.partySupport,longRest:true});time.wait(480);return plan.count+' bocados preparados al terminar el descanso largo.';
    });
    eat=button('Comer un bocado (acción adicional)',()=>{
     const ids=selected();if(ids.length!==1)throw Error();
     const id=ids[0],plan=F.eat(state,id,readMinute(),{choose:({current,offered})=>{
      const pick=doc.defaultView?.prompt?.(label(id)+' tiene '+current+' PG temporales. El bocado da '+offered+'.\n1 · Comer y reemplazar\n2 · Comer y conservar\nCancela para no comer.','')?.trim();
      return pick==='1'?'replace':pick==='2'?'keep':'cancel';
     }});
     if(plan.choice==='cancel')return 'No se comió el bocado. No se gastó la acción adicional.';
     commitCreature(plan.state);time.action();
     return label(id)+(plan.choice==='keep'?' come y conserva ':' recibe ')+plan.temporaryHp+' PG temporales.';
    });
   }
   host.append(section);section.append(feedback);
   return {update(){
    const ids=['player',...mapIds().filter(id=>state.actors[id].hp>0)];
    const rows=ids.map(id=>[id,label(id)]),newKey=JSON.stringify(rows);
    if(newKey!==key){
     const previous=new Set(selected());
     for(const child of Array.from(all.children).slice(1))child.remove();
     for(const [id,name] of rows){
      const item=el('label'),box=el('input');box.type='checkbox';box.value=id;box.checked=previous.has(id);
      box.setAttribute('aria-label',name);item.append(box,doc.createTextNode(' '+name));all.append(item,el('br'));
     }
     key=newKey;
    }
    const total=chef?F.batches(state,readMinute()).reduce((n,x)=>n+x.count,0):0;
    const text=chef?'Bocados disponibles: '+total+'. Caducan 8 h después de la preparación.':'Hasta seis participantes a 30 ft o menos (puedes incluirte).';
    if(counts.textContent!==text)counts.textContent=text;
    if(inspire)inspire.disabled=recover.disabled=recoverLong.disabled=!restEligible();
    if(meal)meal.disabled=!hitDieWindow()||restWindow?.mealUsed===true;
    if(hour)hour.disabled=long.disabled=!restEligible();
    if(eat)eat.disabled=!total;
   }};
  }
  function mapCreatureStrike(panel){
   const t=state.creatureTurns,actorId=t?.order[t.at],original=panel.strikeTargets.value,actionId=panel.strikes.value;
   const initial=mapStrikeContext(actorId,original,actionId,panel.unseen.checked);
   try{
    if(!initial||!bestiary.ownActionAvailable(state,actorId))throw Error();
    const targetId=participants.redirectMountAttack(state,original,()=>doc.defaultView?.confirm?.('Combatiente montado: ¿hacer que el ataque te elija a ti en lugar de tu montura?'));
    const context=targetId===original?initial:mapStrikeContext(actorId,targetId,actionId,panel.unseen.checked);
    if(!context)throw Error();
    const order=mapActor(actorId)?.raisedUndead?.order;
    const confirmedUndeadOrder=order?.kind==='general'&&doc.defaultView?.confirm?.('DM: ¿este ataque cumple la orden «'+order.description+'»?')===true;
    const next=creatureAction({actorId,targetId,actionId,context,confirmedUndeadOrder}),hit=next.lastEncounterAction;
    const reaction=hit.reaction?.id==='defensive-duelist'?'Duelista defensivo: CA +'+hit.reaction.acBonus+' sólo contra este ataque. ':
     hit.reaction?.id==='second-chance'?'Segunda oportunidad: '+hit.reaction.originalRoll+' → '+hit.roll+'. ':'';
    const sentinel=hit.sentinelRetaliation,investment=next.lastInvestmentSave;panel.unseen.checked=false;
    panel.result.textContent=(targetId!==original?'Ataque desviado al jinete. ':'')+reaction+'Tirada: '+(hit.dice||[hit.roll]).join(' y ')+'. '+(hit.hit?'Impacto: '+hit.damage+' PG.':'Fallo.')+
     (hit.incomingLucky?' Afortunado: se usó '+hit.roll+'.':'')+(hit.bountiful?' Suerte abundante: 1 repetido.':'')+
     (hit.fightingGuard?' Protección: desventaja.':'')+(hit.intercepted?' Intercepción: −'+hit.intercepted+' PG.':'')+(hit.parry?' Parada: −'+hit.parry+' PG.':'')+
     (hit.phlegethos?' Llamas: '+hit.phlegethos.damage+' PG de fuego al atacante.':'')+(hit.fadeAway?' Desvanecerse: Invisible.':'')+
     (investment?' Familiar: salvación '+investment.total+' contra CD '+investment.dc+'.':'')+(sentinel?' Centinela: '+(sentinel.hit?'impacto de '+sentinel.damage+' PG.':'fallo.'):'');
   }catch{panel.result.textContent='No se pudo ejecutar ese ataque. Revisa alcance, obstáculos y turno.';}
  }
  function mapCreatureSpell(panel){
   const t=state.creatureTurns,id=t?.order[t.at],origin=player(),revision=state.revision;
   const [source,spellId]=panel.npcSpells.value.split('|'),actor=mapActor(id);
   const pending=id&&combat.delayedSpell(state,id),due=pending?.round===t?.round?pending:null;
   const option=bestiary.mapSpellOptions(actor,due).find(x=>x.id===spellId&&x.source===source);
   if(!option)return;
   const label=globalThis.FH_DND_CONTENT_TEXT?.spellNames?.[spellId]||spellId;
   const affectsPlayer=!!option.saveAbility&&panel.npcAffects.checked,affectsMount=!panel.npcMount.disabled&&panel.npcMount.checked;
   const canReach=(a,b)=>participantMap.canReach(a,b);
   try{
    if(!doc.defaultView?.confirm?.(affectsPlayer||affectsMount?
     label+': el DM confirma componentes, alcance y que el área alcanza '+(affectsPlayer&&affectsMount?'al jinete y a la montura':affectsMount?'a la montura':'al personaje')+'.':
     label+': el DM confirma que puede lanzarlo. Los efectos de mesa se aplican sólo al completarlo.'))return;
    const onlyPlayer=affectsPlayer&&option.saveAbility==='dex'&&!option.spell.area_of_effect&&participants.shield(state.player)&&
     doc.defaultView?.confirm?.('Maestro de escudos: ¿es tu personaje el único blanco del conjuro?')===true;
    let next=bestiary.mapSpell(state,{id:sessionId+':map-spell:'+(++sequence),revision,actorId:id,source,spellId,affectsPlayer,affectsMount,onlyPlayer},
     {origin,world:zoneWorld,canReach,confirmed:true,dice:globalThis.FHDndSpellActions.dice,random,chooseLuck,chooseEndurance,chooseTomb,chooseTalisman,now:readMinute(),
      chooseShield:()=>doc.defaultView?.confirm?.('Maestro de escudos: ya salvaste. ¿Gastar la reacción para evitar también el medio daño?')});
    if(next.lastMapSpell.damage>0&&combat.tryFade(next,'player',next.lastMapSpell.damage,{now:readMinute(),chooseFade}))next.lastMapSpell.fadeAway=true;
    const occupied=(b,a=b)=>mapPositionOccupied(id,b,a);
    next=bestiary.mageSlayerReply(next,id,{origin,canReach,
     choose:()=>doc.defaultView?.confirm?.('Asesino de magos: el conjuro ya se resolvió. ¿Gastar tu reacción para atacar al lanzador?'),
     random,now:readMinute(),chooseSmite,chooseSmiteProne,chooseElven,choosePiercer,chooseSavage,chooseSlasher,chooseOrcFury,chooseLuck,choosePrecision,chooseWeaponReroll,chooseCrusher,
     canTraverse:(a,b,mode)=>!occupied(b,a)&&practiceMap.canTraverse(a,b,mode),isOccupied:p=>occupied(p)||isPracticePositionOccupied(p)});
    if(closed||state.revision!==revision)throw Error();
    const result=commitCreature(next).lastMapSpell;
    panel.npcAffects.checked=false;panel.npcMount.checked=false;
    if(result.delayed){
     panel.result.textContent=label+': Ralentizar ('+result.delayed.roll+' en el d20). Reserva la acción de su siguiente turno para completarlo.';
     return;
    }
    panel.result.textContent=label+' resuelto. '+(result.save?
     (result.save.mageSlayer?'Asesino de magos: ventaja por lanzador a 5 ft o menos. ':'')+
     'Salvación '+result.save.dice.join('/')+' contra CD '+result.save.dc+': '+(result.save.success?'éxito. ':'fallo. ')+
     (result.manual?'El DM aplica el efecto. ':result.damage+' PG. '):result.mountResult?'':'Efecto adjudicado por el DM. ')+
     (result.mountResult?'Montura: '+(result.mountResult.save.success?'éxito':'fallo')+' en DES; '+result.mountResult.damage+' PG. ':'')+
     (result.shieldBlocked?'Maestro de escudos: anulaste el daño. ':'')+(result.retaliation?'Reacción: '+(result.retaliation.hit?result.retaliation.damage+' PG al lanzador.':'fallo.'):'');
    if(result.survival?.id==='relentless-endurance')offerOrcReply();
   }catch{panel.result.textContent='No se pudo lanzar el conjuro. Revisa turno, componentes, espacio y alcance.';}
  }
  function castMapOpportunity(candidate,id,where){
   const M=globalThis.FHDndSpellActions,D=globalThis.FHDndContent2014,origin=player(),source=candidate.actors[id];
   const distance=Math.hypot(origin.x-where.x,origin.z-where.z)/.3048,cover=source.mapParticipant.cover||'none';
   if(cover==='full'||!participantMap.canReach(origin,where))return null;
   const balances=capacities.balances(candidate.player),available=key=>balances.some(x=>x.key===key&&x.remaining>0);
   const picks=M.grants(candidate.player).flatMap(grant=>{
    const spell=D.spells[grant.id],reach=M.opportunityRange(candidate.player,grant.id);
    if(reach===null||distance>reach+1e-8||grant.ritualOnly)return [];
    if(spell.level===0||grant.uses===null&&grant.origin!=='class')return [{grant,level:spell.level}];
    return [...(available(grant.resourceKey)?[{grant,level:spell.level,innate:true}]:[]),
     ...(grant.slotCasting===false||grant.classSlotsOnly&&candidate.player.classId!==grant.classId?[]:
      balances.filter(b=>b.remaining>0&&b.key.startsWith('class:slot:')&&Number(b.key.split(':').at(-1))>=spell.level)
       .map(b=>({grant,level:Number(b.key.split(':').at(-1))})))];
   });
   if(!picks.length)return null;
   const names=globalThis.FH_DND_CONTENT_TEXT?.spellNames||{};
   const choice=doc.defaultView?.prompt?.('Lanzador de guerra: elige un conjuro como reacción contra la criatura que sale. Cancela para considerar un ataque normal.\n'+
    picks.map(({grant,level,innate},i)=>(i+1)+' · '+(names[grant.id]||grant.id)+(level?' · nivel '+level:' · truco')+(innate?' · uso propio':'')).join('\n'),'');
   const pick=picks[Number(choice)-1];if(!pick)return null;
   const {grant,level,innate}=pick,spell=D.spells[grant.id];
   if(!grant.ignoreComponents&&!doc.defaultView?.confirm?.('Confirma los componentes de '+(names[grant.id]||grant.id)+
    ' ('+spell.components.join(', ')+'). Lanzador de guerra permite gestos con armas o escudo, pero no sustituye voz ni materiales'+
    (spell.materialGp?' (coste: '+spell.materialGp+' PO)':'')+(spell.consumed?', que se consumen.':'.')))return null;
   const ignite=candidate.player.features?.feats?.some(f=>f.id==='flames-phlegethos')&&spell.damage?.some(d=>d.type==='fire')&&doc.defaultView?.confirm?.('¿Encender Llamas de Phlegethos?');
   try{
    return M.cast(candidate,{id:sessionId+':wc:'+(++sequence),revision:candidate.revision,actorId:'player',spellId:grant.id,origin:grant.origin,
     slotLevel:level,innate,targets:[id],targetConfirmed:true,components:{verbal:true,somatic:true,material:true,costlyMaterial:true,consumedMaterial:true},
     ...(ignite?{ignite:true,now:readMinute()}:{})},
     {random,chooseElven,choosePiercer,chooseFlamesDie,chooseLuck,allyFortune,opportunity:{
      id,distance,cover,adjacentHostile:(distance<=5+1e-8&&source.hp>0&&!source.conditions?.some(c=>['blinded','incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c))&&
       (!combat.invisible(candidate.player)||bestiary.seesInvisible(source,distance)))||adjacentHostile(),
      targetSeesCaster:bestiary.seesInvisible(source,distance)
     }});
   }catch{return null;}
  }
  function stepMapCreature(direction,disengage,result){
   try{
    const t=state.creatureTurns,id=t?.order[t.at],actor=mapActor(id),from=actor?.mapParticipant.position,origin=player(),revision=state.revision;
    if(closed||!from||!practiceMap||origin.inactive||origin.sleeping||origin.inElevator||!liftAccess(id))throw Error();
    const x=from.x-origin.x,z=from.z-origin.z,length=Math.hypot(x,z),
     step=Math.min(1.524,Math.max(0,combat.movementSpeed(actor)-(t.practiceMovedFt||0))*.3048/(actor.conditions?.includes('prone')?2:1),
      direction>0?Infinity:length-.77);
    if(step<=1e-7||length<=1e-7)throw Error();
    const to={floor:from.floor,x:from.x+direction*x/length*step,z:from.z+direction*z/length*step};
    const occupied=(b,a=b)=>mapPositionOccupied(id,b,a);
    const next=bestiary.moveCreature(state,{actorId:id,to,movement:'walk',disengage,revision,id:sessionId+':map-move:'+(++sequence)},{
     origin,world:zoneWorld,canTraverse:(a,b,mode)=>!occupied(b,a)&&practiceMap.canTraverse(a,b,mode),canSee:teleportWorld.canSee,
     choose:({kind,sentinel,polearm})=>doc.defaultView?.confirm?.((polearm?'Maestro de armas de asta: ':sentinel?'Centinela: ':'')+'La criatura '+(kind==='entry'?'entra en':'sale de')+' tu alcance. ¿Gastar tu reacción en un ataque de oportunidad?'),
     castOpportunity:castMapOpportunity,random,now:readMinute(),chooseSmite,chooseSmiteProne,chooseElven,choosePiercer,chooseSavage,chooseSlasher,chooseOrcFury,chooseLuck,choosePrecision,chooseWeaponReroll,chooseCrusher,isOccupied:p=>occupied(p)||isPracticePositionOccupied(p)
    });
    if(closed||state.revision!==revision)throw Error();
    if(next.lastOpportunity?.attack?.poison)next.lastPoison={id,...next.lastOpportunity.attack.poison};
    const move=commitCreature(next).lastOpportunity;
    const reach=activeMeleeReach();
    if(move.hp>0&&mapActor(id).mapParticipant.relation==='hostile'&&Number.isFinite(reach)&&reach<=10&&
     participants.distance(origin,from)>reach+1e-8&&participants.distance(origin,move.position)<=reach+1e-8&&
     bestiary.canReact(state,'player')&&teleportWorld.canSee(origin,move.position)&&!combat.invisible(mapActor(id))&&combat.superiority(state.player,'brace').length)
     preparedManeuver('brace',id);
    result.textContent=(disengage?'La criatura se destrabó. ':'')+'Criatura: '+move.hp+'/'+actor.maxHp+' PG.'+
     (move.attack?(move.attack.spellId?' Lanzador de guerra: ':' Reacción: ')+(move.attack.hit?'impacto, '+move.attack.damage+' PG.':'fallo.'):'')+
     (move.attack?.smite?' Castigo sobrenatural: '+move.attack.smite.damage+' PG de fuerza'+(move.attack.smite.prone?' y derribada.':'.'):'');
   }catch(e){result.textContent=e.message==='DND_DRAGON_FEAR_MOVE'?'Está Asustada y no puede acercarse a ti voluntariamente.':'La criatura no puede dar ese paso. Revisa el turno, la velocidad y los obstáculos.';}
  }
  function advancePractice(){
   if(!practiceActor()||!state.creatureTurns?.active)return;
   creatureTurn({phase:'end'});
   creatureTurn({phase:'start'});
  }
  function finishPractice(){
   if(!practiceActor())return;
   if(state.creatureTurns?.active)creatureTurn({phase:'end'},{advanceClock:false});
   if(state.creatureTurns)commitCreature(bestiary.endEncounter(state,{revision:state.revision,id:sessionId+':oa-end:'+(++sequence)}));
   const next=bestiary.remove(state,practiceId);delete next.lastOpportunity;
   commitCreature(next);time?.setMode('exploration');
  }
  // Los controles del reloj sólo conducen turnos de práctica local de un jugador.
  // Un encuentro con otras unidades mantiene su propio director y orden.
  function soloTurn(){
   const order=state.creatureTurns?.order;
   return order?.length===1&&order[0]==='player';
  }
  function startSoloTurn(){
   if(!state.creatureTurns&&Object.keys(state.actors).length===0&&state.player.classId!=='unassigned'&&state.player.hp>0)
    creatureTurn({actorId:'player',phase:'start'});
  }
  function startMapEncounter(rollInitiative){
   const panel=hud?.mapEncounter;
   const next=participants.start(state,sessionId+':map-start:'+(++sequence),{rollInitiative,surprise:panel?.surprise.checked===true,random,chooseLuck,allyFortune,chooseManeuver,fliesInRange,now:readMinute()});
   if(panel)panel.surprise.checked=false;
   commitCreature(next);time.setMode('rounds');
  }
  function clockControl(mode){
   if(closed)return;
   if(practiceActor()&&mode==='exploration'){finishPractice();return;}
   if(mode==='rounds'){
    if(!state.creatureTurns&&mapIds().some(id=>state.actors[id].hp>0)){
     try{startMapEncounter(false);}catch{return;}
    }else startSoloTurn();
    time.setMode('rounds');
    return;
   }
   if(soloTurn()||state.creatureTurns?.order?.some(id=>mapActor(id))){
    if(state.creatureTurns.active)creatureTurn({actorId:state.creatureTurns.order[state.creatureTurns.at],phase:'end'},{advanceClock:false});
    commitCreature(bestiary.endEncounter(state,{id:sessionId+':end-encounter:'+(++sequence),revision:state.revision}));
   }
   time.setMode('exploration');
  }
  function finishClockRound(){
   if(closed)return;
   if(practiceActor()){advancePractice();return;}
   if(state.creatureTurns?.active&&state.creatureTurns.order.some(id=>mapActor(id))){
    const oldRound=state.creatureTurns.round,current=state.creatureTurns.order[state.creatureTurns.at];
    creatureTurn({actorId:current,phase:'end'},{advanceClock:false});
    let remaining=state.creatureTurns.order.length;
    while(remaining--&&state.creatureTurns.order[state.creatureTurns.at]!=='player'&&
      !state.actors[state.creatureTurns.order[state.creatureTurns.at]]?.hp){
     const id=state.creatureTurns.order[state.creatureTurns.at];
     creatureTurn({actorId:id,phase:'start'},{advanceClock:false});creatureTurn({actorId:id,phase:'end'},{advanceClock:false});
    }
    if(state.creatureTurns.round>oldRound)time.endRound();
    creatureTurn({actorId:state.creatureTurns.order[state.creatureTurns.at],phase:'start'},{advanceClock:false});return;
   }
   if(!soloTurn()){if(time.endRound())startSoloTurn();return;}
   if(state.creatureTurns.active)creatureTurn({actorId:'player',phase:'end'});
   creatureTurn({actorId:'player',phase:'start'});
  }
  // Estas tiradas usan el mismo reglamento que ataques y no consumen PE.
  function toolName(id){return globalThis.FH_DND_BACKGROUND_TEXT?.toolNames?.[id]||id;}
  function testLabel(kind,id,options){
   const text=globalThis.FH_DND_TEXT;
   if(kind==='tool')return toolName(id)+' ('+(text?.saveName?.(options.ability)||options.ability)+')';
   return kind==='save'?(text?.saveName?.(id)||id):(text?.skillName?.(id)||id);
  }
  function traceActive(id){
   const c=state.player.spellcasting?.concentration;
   return c?.spellId==='pass-without-trace'&&c.expires>readMinute()&&state.player.hp>0&&
    !state.player.conditions?.some(x=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(x))&&
    c.targets.includes(id)&&(id==='player'||mapActor(id)?.hp>0&&participants.distance(player(),mapActor(id).mapParticipant.position)<=30+1e-8);
  }
  function advanceMinutes(minutes){
   if(!time||!Number.isFinite(minutes))return;
   while(minutes>480){if(!time.wait(480))return;minutes-=480;}
   if(minutes>0)time.wait(minutes);
  }
  function expireWoodMagic(){
   const now=readMinute(),M=globalThis.FHDndSpellActions;let changed=M?.expireInvocations(state,now)===true;
   if(syncCurses(state,now))changed=true;
   for(const actor of [state.player,...Object.values(state.actors)])if(actor.longstride&&actor.longstride.expires<=now){delete actor.longstride;changed=true;}
   const c=state.player.spellcasting?.concentration;
   if(['pass-without-trace','detect-magic','levitate'].includes(c?.spellId)&&c.expires<=now){state.player.spellcasting.concentration=null;changed=true;}
   if(changed){state.revision++;try{save();}catch{}}
  }
  let levitationSupport=null;
  function liftAccess(id){
   const lift=globalThis.FHDndSpellActions?.liftInfo(state,id,readMinute());
   return !lift||['flight','cloud'].includes(lift.journeyKind)||lift.feet===0||levitationSupport?.id===id&&levitationSupport.feet===lift.feet&&levitationSupport.expiry===lift.expires&&levitationSupport.turn===(state.creatureTurns?.round??null);
  }
  function mountSceneMagic(host){
   const M=globalThis.FHDndSpellActions;let grants=M?.grants(state.player).filter(g=>M.sceneSpell(g.id,g.origin));
   if(!participants||!teleportWorld||!grants?.length)return null;
   const D=globalThis.FHDndContent2014,ST=globalThis.FH_DND_SPELL_TEXT,standardScene=grants.some(g=>M.sceneResource(g.id,g.origin));
   const names=globalThis.FH_DND_CONTENT_TEXT?.spellNames||{};
   const schools={abjuration:'Abjuración',conjuration:'Conjuración',divination:'Adivinación',enchantment:'Encantamiento',evocation:'Evocación',illusion:'Ilusión',necromancy:'Nigromancia',transmutation:'Transmutación'};
   const el=(tag,copy)=>{const n=doc.createElement(tag);if(copy)n.textContent=copy;return n;};
   const field=(copy,n)=>{const l=el('label',copy);n.setAttribute('aria-label',copy);l.append(n);return l;};
   const check=()=>{const n=el('input');n.type='checkbox';return n;};
   const box=el('details'),prep=el('select'),target=el('select'),magicTarget=el('select'),metaSelect=el('select'),controlMethod=el('select'),hexMethod=el('select'),hexFocus=check(),components=check(),hand=check(),sceneCost=check();
   const readout=el('p'),result=el('p');result.setAttribute('role','status');box.className='dnd-sheet-details dnd-scene-magic';
   const view=doc.defaultView,name=id=>id==='player'?'Tu personaje':mapActor(id)?creatureLabel(mapActor(id))+' · '+id:(M.propAt(state,id)?.object?.label||ST.utilityResource(M.propAt(state,id)?.utilityEffect?.resource)||names[M.propAt(state,id)?.name]||M.propAt(state,id)?.name)||id;
   const coords=id=>id==='player'?player():mapActor(id)?.mapParticipant?.position||M.propAt(state,id)?.point;
   const sources=()=>M.sceneEffects(state,readMinute());
   const effect=v=>sources().find(x=>x.id===v);
   const selected=()=>grants.find(g=>g.origin+'|'+g.id===prep.value);
   function button(label,run){const n=el('button',label);n.type='button';n.onclick=()=>{
    try{const m=run();if(typeof m==='string')result.textContent=m;}
    catch(e){result.textContent=({'DND_SPELL_SLOT':'El uso gratuito ya se gastó; se recupera con un descanso largo.','DND_SCENE_TARGET':'El blanco no es válido, está fuera del alcance o supera el peso permitido.','DND_SPELL_UNAVAILABLE':'No puedes lanzar el conjuro en este turno.','DND_SPELL_COMPONENTS':'Confirma que puedes aportar los componentes requeridos.','DND_SCENE_DETECT':'Primero lanza Detectar magia y mantén la concentración.','DND_SCENE_LIFT':'No puedes cambiar esa altura ahora.','DND_INVOCATION_ARMOR':'Armadura de sombras exige que no lleves armadura.',
     'DND_INVOCATION_PACT':'Necesitas un espacio del Pacto disponible y el uso de la invocación. El uso de invocación vuelve en descanso largo.',
     'DND_INVOCATION_TARGET':'Cadenas de Carceri sólo afecta a un celestial, elemental o infernal y una vez por objetivo antes del descanso largo.',
     'DND_INVOCATION_PENDING':'Este efecto todavía no tiene una resolución jugable completa.'})[e.message]||'No se pudo completar. Revisa el blanco y la confirmación del DM.';}
   };return n;}
   const alterForm=()=>{
    const raw=view.prompt('Alterar aspecto: 1 respiración acuática y nado; 2 cambiar apariencia; 3 garras mágicas de 1–6 PG con +1 al ataque y daño.','1');
    if(raw===null)return null;
    const form={1:'aquatic',2:'appearance',3:'weapons'}[raw];
    if(!form)return null;
    const appearance=form==='appearance'?view.prompt('Describe otra apariencia sin cambiar tamaño ni tipo corporal.',''):'';
    if(appearance===null||form==='appearance'&&!appearance.trim())return null;
    return {form,appearance:appearance.trim().slice(0,240)};
   };
   const delayText=d=>'Ralentizar ('+d.roll+' en el d20): vuelve a seleccionar '+(names[d.spellId]||d.spellId)+' y usa la acción del siguiente turno para completarlo.';
   const canSeeHex=id=>{
    const a=mapActor(id),p=player(),to=a?.mapParticipant?.position;
    return {distance:participants.distance(p,to),visible:!!to&&!p.inactive&&!p.sleeping&&!p.inElevator&&!state.player.conditions?.includes('blinded')&&
     teleportWorld.canSee(p,to)&&!zones?.obscures(state,p,to,zoneWorld,state.player,readMinute())&&!combat.invisible(a)};
   };
   const moveHex=button('Trasladar Maleficio (acción adicional)',()=>{
    const id=target.value;
    try{
     const n=M.transferHex(state,{id,...canSeeHex(id),now:readMinute()});
     commitCreature(n);if(!state.creatureTurns)time?.action();
     return 'Maleficio pasa a '+name(id)+'. Conserva su característica y duración; no gasta otro espacio.';
    }catch(e){if(e.message!=='DND_HEX_TRANSFER')throw e;return 'El blanco anterior debe caer a 0 PG y debes poder gastar la acción adicional en un turno posterior. El nuevo blanco debe ser visible a 90 ft.';}
   });
   const runTeleport=(g,mode,metamagic,repeat=false)=>{
    const rule=D.spells[g.id].teleport,ids=rule.mode==='self'?['player']:rule.mode==='passenger'?['player',...(target.value&&target.value!=='player'?[target.value]:[])]:rule.mode==='group'?Array.from(target.options).filter(o=>o.selected).map(o=>o.value).filter(Boolean):[target.value];
    if(!ids.length||ids.some(id=>id!=='player'&&!mapActor(id))||rule.mode==='group'&&ids.length>rule.count)return ST.teleportInvalid;
    const willingTargets=ids.filter(id=>id==='player'||view.confirm(ST.teleportWilling(name(id))));if(rule.mode==='passenger'&&willingTargets.length!==ids.length)return ST.teleportInvalid;
    const request={id:sessionId+':teleport:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode?.level??state.player.spellcasting?.concentration?.slotLevel,innate:mode?.innate===true,metamagic,now:readMinute(),teleportTargets:ids,willingTargets,targetConfirmed:true,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked}};
    const points=[],world=zoneWorld;
    const pick=()=>{closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{
      const destinations=[...points,to],r={...request,destinations};try{if(state.revision!==request.revision)return ST.teleportStale;M.teleportPlan(state,r,world,{partial:destinations.length<ids.length});if(destinations.length<ids.length){points.push(to);pick();return null;}
       const n=repeat?M.teleportAction(state,r,{world,random}):M.castSceneMagic(state,r,{dm:true,world,random}),move=n.lastSpell?.moves?.find(m=>m.id==='player'),old=JSON.parse(JSON.stringify(state));let undo=null;
       try{if(move)undo=teleportWorld.move(move.to);motion?.resetStraight(n);commitCreature(n);}catch(error){undo?.();for(const key of Object.keys(state))if(!Object.hasOwn(old,key))delete state[key];Object.assign(state,old);throw error;}
       if(!n.creatureTurns)time?.action();result.textContent=n.lastSpell.delayed?delayText(n.lastSpell.delayed):n.lastSpell.scene?.collision?ST.teleportCollision:ST.teleportComplete;return null;
      }catch{return ST.teleportInvalid;}
     },{title:ST.teleportDestination(name(ids[points.length])),prompt:ST.teleportDestination(name(ids[points.length])),cancelLabel:ST.cancelLight,quickDistances:[5,30,60]});};
    pick();return null;
   };
   const runTransform=(g,mode,metamagic,repeat=false)=>{
     const def=M.spellDefinition(g.id,g.origin),rule=def.transform,ids=rule.self?['player']:Array.from(target.options).filter(o=>o.selected&&o.value).map(o=>o.value);if(!ids.length||ids.length>rule.count)return ST.summonInvalid;
     const forms=[],labels=globalThis.FH_DND_BESTIARY_TEXT?.names||{};
     for(const id of ids){const actor=id==='player'?state.player:mapActor(id),choices=M.transformOptions(actor,g.id,{repeat});if(!choices.length)return ST.summonInvalid;const raw=choices.length===1?'1':view.prompt(ST.projectionChoose(choices.map(x=>labels[x]||x)),'1');if(raw===null)return;const form=choices[Number(raw)-1];if(!form)return ST.summonInvalid;const bodyFits=view.confirm(ST.transformFits);if(!bodyFits)return;const willing=id==='player'||!rule.save&&!rule.willing||view.confirm(ST.connectionWilling(name(id))),seen=!rule.seen||view.confirm(ST.transformSeen);forms.push({id,form,bodyFits,willing,seen});}
     const request={id:sessionId+':transform:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode.level,innate:mode.innate,metamagic,now:readMinute(),forms,targetConfirmed:true,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked,costlyMaterial:sceneCost.checked,consumedMaterial:sceneCost.checked}};const n=repeat?M.transformAction(state,request,{world:zoneWorld,random}):M.castSceneMagic(state,request,{world:zoneWorld,random,dm:true});commitCreature(n);if(!n.creatureTurns)time?.action();return n.lastSpell.delayed?delayText(n.lastSpell.delayed):ST.transformComplete(n.lastSpell.scene.targets.length);
   };
   const farStep=button(ST.teleportAgain,()=>{const c=state.player.spellcasting?.concentration,g=grants.find(g=>g.id===c?.spellId);if(!g)return ST.teleportInvalid;if(D.spells[g.id]?.transform?.repeat)return runTransform(g,{level:c.slotLevel},undefined,true);return runTeleport(g,{level:c.slotLevel},undefined,true);});
   const cast=button(standardScene?ST.controlCast:'Lanzar magia de dote',()=>{
    const g=selected();
    if(!g)return 'Elige un conjuro.';
    const metamagic=g.origin==='feat:drow-high-magic'||M.sceneResource(g.id,g.origin)?(metaSelect.value||undefined):undefined;
    const mode=M.sceneResource(g.id,g.origin)&&!M.classControl(g.id,g.origin)?M.controlCastModes(state.player,g,state).find(m=>m.id===controlMethod.value):null;
    if(M.sceneResource(g.id,g.origin)&&!M.classControl(g.id,g.origin)&&!mode)return ST.noControlResource;
    if(mode?.ritual&&metamagic)return ST.ritualNoMeta;

    if(!components.checked&&metamagic!=='subtle')return 'Primero confirma voz, gestos y materiales requeridos.';
    if(g.origin==='wish'&&!D.spells[g.id].scene_cast)return runWishPlain(g,mode);
    if(g.id==='hex'){
     const id=target.value,spatial=canSeeHex(id);
     if(!spatial.visible||spatial.distance>90+1e-8)return 'Elige una criatura visible a no más de 90 ft.';
     if(!hexMethod.value)return 'Elige un uso o espacio de conjuro disponible.';
     const raw=view.prompt('Elige característica para sus pruebas: 1 FUE, 2 DES, 3 CON, 4 INT, 5 SAB, 6 CAR. No afecta salvaciones ni ataques.','5');
     if(raw===null)return;
     const ability={1:'str',2:'dex',3:'con',4:'int',5:'wis',6:'cha'}[raw];
     if(!ability)return 'La característica no es válida.';
     const n=M.castSceneMagic(state,{id:sessionId+':hex:'+(++sequence),revision:state.revision,actorId:'player',
      spellId:'hex',targetId:id,origin:g.origin,now:readMinute(),curseAbility:ability,hexMethod:hexMethod.value,
      ...spatial,targetConfirmed:true,components:{verbal:true,somatic:true,material:true,materialHand:hand.checked,pactFocus:!hexFocus.parentElement.hidden&&hexFocus.checked}},{dm:true,random,world:zoneWorld});
     commitCreature(n);if(!state.creatureTurns)time?.action();
     return 'Maleficio sobre '+name(id)+' · '+ability.toUpperCase()+' en pruebas · concentración hasta '+n.lastSpell.scene.duration+' min.';
    }
    if(M.advancedInvocation(g.id,g.origin)){
     const rule=M.controlInvocations[g.id],p=player(),standard=M.classControl(g.id,g.origin),mode=standard?M.controlCastModes(state.player,g,state).find(m=>m.id===controlMethod.value):M.invocationCastMode(state.player,g,state);
     if(!mode)return ST.noControlResource;const reach=standard?M.spellReach(state.player,g.id,metamagic)??0:rule.range;
     if(g.pactRequired&&(!mode.pact||!mode.remaining))throw Error('DND_INVOCATION_PACT');
     const rows=['player',...mapIds()].filter(id=>g.id==='speak-with-dead'?id!=='player'&&mapActor(id)?.hp===0:id==='player'||mapActor(id)?.hp>0).flatMap(id=>{
      const to=coords(id),distance=to?participants.distance(p,to):Infinity;
      if(distance>reach+1e-8||id!=='player'&&!participantMap.canReach(p,to))return [];
      return [{id,distance,visible:id==='player'||teleportWorld.canSee(p,to)&&!combat.invisible(mapActor(id))}];
     });
     const max=g.id==='water-breathing'?10:g.id==='bane'?2+mode.level:g.id==='slow'?6:['compulsion','confusion'].includes(g.id)?(standard?50:24):1;
     let ids=[g.selfOnly||['alter-self','arcane-eye','conjure-elemental'].includes(g.id)||standard&&g.id==='confusion'?'player':target.value];
     if(max>1&&!(standard&&g.id==='confusion')){
      const list=rows.map((x,i)=>(i+1)+' · '+name(x.id)+(x.id===target.value?' (seleccionado)':''));
      const selected=view.prompt('Elige hasta '+max+' blancos, separados por comas.'+String.fromCharCode(10)+list.join(String.fromCharCode(10)),String(rows.findIndex(x=>x.id===target.value)+1||''));
      if(selected===null)return;
      ids=selected.split(',').map(n=>rows[Number(n.trim())-1]?.id);
     }
     const affected=ids.map(id=>rows.find(x=>x.id===id));if(affected.some(x=>!x))return 'Elige blancos en alcance.';
     if(g.id==='water-breathing'){
      if(!view.confirm('DM: ¿todos los blancos elegidos están dispuestos y visibles?'))return;
      for(const x of affected)x.willing=true;
     }
     const areaConfirmed=standard&&g.id==='confusion'||!['slow','confusion'].includes(g.id)||view.confirm(g.id==='slow'?'¿Todos están en un mismo cubo de 40 ft dentro del alcance?':'¿Todos están en el radio de 10 ft del punto elegido?');
     if(!areaConfirmed)return;
     if(g.id==='compulsion'&&!view.confirm('¿Los blancos te oyen? Excluye a quienes no puedan oírte.'))return;
     let curseMode,curseAbility;
     if(g.id==='bestow-curse'){
      const raw=view.prompt('Maldición: 1 desventaja en pruebas y salvaciones de una característica; 2 desventaja de ataques contra ti; 3 salvación SAB o pierde acción; 4 +1–8 PG necróticos de tus ataques y conjuros.','1');
      if(raw===null)return;
      curseMode={1:'ability',2:'attacks',3:'lost-action',4:'damage'}[raw];
      if(curseMode==='ability'){curseAbility=view.prompt('Característica (str, dex, con, int, wis o cha).','wis');if(curseAbility===null)return;}
     }
     let beast,bodyFits;
     if(g.id==='polymorph'){
      const original=ids[0]==='player'?state.player:mapActor(ids[0]),limit=ids[0]==='player'?original.level:D.monsters[original?.bestiaryId]?.cr;
      const choices=Object.values(D.monsters).filter(m=>m.type==='beast'&&m.cr<=limit);
      const labels=globalThis.FH_DND_BESTIARY_TEXT?.names||{},raw=view.prompt('Elige forma de bestia (CR máximo '+limit+'): '+
       choices.map((m,i)=>(i+1)+' '+(labels[m.id]||m.id)).join(' · '),'');
      if(raw===null)return;beast=choices[Number(raw)-1]?.id;if(!beast)return;
      bodyFits=view.confirm('DM: ¿la forma cabe y el blanco no es cambiaformas?');if(!bodyFits)return;
      affected[0].willing=ids[0]==='player'||view.confirm('¿El blanco está dispuesto? Si no, hace salvación de SAB.');
     }
     const form=g.id==='alter-self'?alterForm():null;if(g.id==='alter-self'&&!form)return;
     const corpse=g.id==='speak-with-dead';
     if(corpse&&!view.confirm('¿El cadáver conserva su boca y puede responder? No puede ser un no muerto.'))return;
     const apply=(point,pointDistance,options={})=>{
      const n=M.castSceneMagic(state,{id:sessionId+':warlock-invocation:'+(++sequence),revision:state.revision,
       actorId:'player',targetId:ids[0],spellId:g.id,origin:g.origin,now:readMinute()+(standard&&g.id==='conjure-elemental'?1:0),targetConfirmed:true,affected,
       areaConfirmed,curseMode,curseAbility,point,pointDistance,beast,bodyFits,canSpeak:corpse,...(standard?{controlMethod:mode.id,slotLevel:mode.level,metamagic,hearingConfirmed:g.id==='compulsion',castingCompleted:g.id==='conjure-elemental'}:{}),...form,...options,
       components:{verbal:true,somatic:true,material:true,materialHand:hand.checked}},{dm:true,random,world:zoneWorld});
      commitCreature(n);if(!state.creatureTurns&&!(standard&&g.id==='conjure-elemental'))time?.action();
      if(n.lastSpell.delayed)return delayText(n.lastSpell.delayed);
      if(corpse)return standard?ST.corpseReady:'Puedes hacer cinco preguntas al cadáver durante 10 min. La respuesta la decide el DM.';
      if(g.id==='conjure-elemental'){advanceMinutes(1);return standard?ST.elementalSummoned:'Elemental aliado colocado durante hasta una hora. Si pierdes concentración, se vuelve hostil.';}
      if(g.id==='water-breathing')return n.lastSpell.scene.events.filter(e=>e.applied).map(e=>name(e.targetId)).join(', ')+': respiran bajo el agua durante 24 h.';
      if(g.id==='freedom-of-movement')return 'Libertad de movimiento dura una hora y no requiere concentración.';
      if(g.id==='arcane-eye')return standard?ST.eyePlaced:'Ojo arcano colocado. Usa su vista y muévelo hasta 30 ft por acción.';
      if(g.id==='alter-self')return form.form==='aquatic'?'Adaptación acuática: respiras bajo el agua y nadas a tu velocidad.':
       form.form==='weapons'?'Garras mágicas disponibles en Ataques.':'Nuevo aspecto: '+form.appearance+'.';
      return n.lastSpell.scene.events.map(e=>name(e.targetId)+': '+(e.applied?'afectado':e.immune?'inmune':'resistió')+
       (e.save?' ('+(e.save.roll===null?'salvación automática':e.save.roll+e.save.bonus+' contra CD '+e.save.dc)+')':'')).join(' / ');
     };
     if(standard&&g.id==='confusion'){
      closeFeyPicker?.();closeFeyPicker=globalThis.FHDndSpellPicker.open({document:doc,world:zoneWorld,read:()=>state,request:{actorId:'player',spellId:g.id,slotLevel:mode.level,metamagic},confirm:spatial=>{result.textContent=apply(null,null,{spatial});},closeMenu:()=>globalThis.FHPlayerMenu?.close?.(false)});return null;
     }
     if(g.id==='conjure-elemental'){
      if(state.creatureTurns)return 'Invocar elemental tarda un minuto; sal de Rondas antes de lanzarlo.';
      const opts=Object.values(D.monsters).filter(x=>x.type==='elemental'&&x.cr<=mode.level),names=globalThis.FH_DND_BESTIARY_TEXT?.names||{};
      const raw=view.prompt('Confirma el tipo elemental: '+opts.map((m,i)=>(i+1)+' '+(names[m.id]||m.id)).join(' · '),'1');
      if(raw===null)return;const elemental=opts[Number(raw)-1]?.id;if(!elemental)return;
      const yes=view.confirm('¿Hay un cubo de 10 ft del elemento correspondiente y un espacio libre cercano?');
      if(!yes)return;
      closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
      closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{
       const d=participants.distance(player(),to);
       if(d>reach+1e-8||!teleportWorld.canSee(player(),to))return ST.controlPointRange(reach);
       try{result.textContent=apply(to,d,{elemental,elementConfirmed:true,canPlace:x=>teleportWorld.canOccupy(x)&&!mapPositionOccupied(null,x)});return null;}
       catch{return 'Ese punto está ocupado o no hay un espacio de Pacto disponible.';}
      },{title:'Colocar elemental invocado',prompt:'Elige un punto visible cercano al elemento.',cancelLabel:'Cancelar invocación',quickDistances:[5,25,30]});return null;
     }
     if(g.id==='arcane-eye'){
      closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
      closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{
       const d=participants.distance(player(),to);if(d>reach+1e-8||!participantMap.canReach(player(),to))return ST.controlPointRange(reach);
       try{result.textContent=apply(to,d);return null;}catch{return 'No se pudo colocar el ojo.';}
      },{title:'Colocar Ojo arcano',prompt:'Escoge su posición inicial.',cancelLabel:'Cancelar ojo',quickDistances:[5,25,30]});return null;
     }
     return apply();
    }
    if(D.spells[g.id]?.scene_cast==='transform')return runTransform(g,mode,metamagic);
    if(D.spells[g.id]?.scene_cast==='summon'){
     const def=M.spellDefinition(g.id,g.origin),rule=def.summoning,origin=player(),revision=state.revision,level=mode.level;
     if(def.automatic_long_cast&&(state.creatureTurns||!view.confirm(ST.longCastComplete(def.automatic_long_cast))))return;
     const confirmedNight=!rule.nightOnly||view.confirm(ST.summonNight);if(!confirmedNight)return;
     let group=0,summonRoll;if(rule.randomGroup){summonRoll=combat.rollDie(6,random);group=Math.floor((summonRoll-1)/2);}else if(rule.groups){const options=M.summonOptions(state.player,g.id,level).rule.groups.map((_,i)=>M.summonOptions(state.player,g.id,level,i));const raw=view.prompt(ST.summonGroups(options,globalThis.FH_DND_BESTIARY_TEXT?.names||{}),'1');if(raw===null)return;group=Number(raw)-1;if(!Number.isInteger(group)||!options[group])return;}
     const plan=M.summonOptions(state.player,g.id,level,group),labels={...globalThis.FH_DND_BESTIARY_TEXT?.names,...ST.summonForms};
     const finish=(summons,corpseIds=[],renewSummons=[],spiritType=undefined)=>{
      if(state.revision!==revision)return ST.teleportStale;
      const n=M.castSceneMagic(state,{id:sessionId+':summon:'+(++sequence),revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:level,innate:mode.innate,ritual:mode.ritual===true,metamagic,now:readMinute(),summonGroup:group,...(summonRoll?{summonRoll}:{}),trueName:rule.controlSave?view.confirm(ST.summonTrueName):false,summons,corpseIds,renewSummons,spiritType,confirmedNight,confirmedSummon:true,castingCompleted:!!def.automatic_long_cast,targetConfirmed:true,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked,costlyMaterial:sceneCost.checked,consumedMaterial:sceneCost.checked}},{world:zoneWorld,random,dm:true});
      commitCreature(n);sceneTiming(n);return n.lastSpell.delayed?delayText(n.lastSpell.delayed):ST.summonComplete(n.lastSpell.scene.created.length,n.lastSpell.scene.renewed.length);
     };
     if(rule.mode==='objects'){
      const rows=(state.sceneMagic||[]).filter(p=>p.mundane&&p.object?.animationSize&&M.utilityObject(state,'prop:'+p.id,readMinute())).map(p=>({id:'prop:'+p.id,prop:p}));if(!rows.length)return ST.summonInvalid;
      const raw=view.prompt(ST.summonChooseBodies(rows.map(r=>r.prop.object.label||r.prop.name),plan.count),'1');if(raw===null)return;const chosen=raw.split(',').map(v=>rows[Number(v.trim())-1]);if(chosen.some(v=>!v))return ST.summonInvalid;
      const summons=chosen.map(r=>({sourceId:r.id,species:plan.forms.find(id=>rule.objectForms[id].size===r.prop.object.animationSize)}));if(summons.some(u=>!u.species))return ST.summonInvalid;return finish(summons);
     }
     if(rule.mode==='corpse'){
      const choice=rule.renew&&view.confirm(ST.summonRenew),selectedIds=choice?mapIds().filter(id=>mapActor(id)?.hp&&mapActor(id).raisedUndead?.owner==='player'&&mapActor(id).raisedUndead?.controlled&&!mapActor(id).summonedMagic&&plan.forms.includes(mapActor(id).bestiaryId)):[...mapIds().filter(id=>{const a=mapActor(id);return a.hp===0&&!a.summonDismissed&&(!rule.types||rule.types.includes(a.creatureType));}),...(rule.bones?(state.undeadBones||[]).map(x=>'bones:'+x.id):[])];
      const raw=view.prompt(ST.summonChooseBodies(selectedIds.map(id=>id.startsWith('bones:')?ST.summonBones:name(id)),choice?plan.rule.renew:plan.count),'1');if(raw===null)return;
      const chosen=raw.split(',').map(x=>selectedIds[Number(x.trim())-1]);if(chosen.some(x=>!x))return ST.summonInvalid;
      if(choice)return finish([],[],chosen);
      const summons=[];for(const id of chosen){const raw=id.startsWith('bones:')?'1':plan.forms.length===1?'1':view.prompt(ST.summonCorpseOptions(plan.forms.map(id=>labels[id]||id)),String(Math.min(2,plan.forms.length)));if(raw===null)return;const species=plan.forms[Number(raw)-1];if(!species)return ST.summonInvalid;summons.push({species});}
      return finish(summons,chosen);
     }
     let spiritType=rule.spiritTypes?.[0];if(rule.spiritTypes?.length>1){const raw=view.prompt(ST.summonSpirit,'2');if(raw===null)return;spiritType=rule.spiritTypes[Number(raw)-1];if(!spiritType)return ST.summonInvalid;}
     const choices=plan.forms,chosen=[];if(!choices.length)return ST.summonInvalid;
     const raw=view.prompt(ST.summonChooseForms(choices.map(id=>labels[id]||id),plan.count),'1');if(raw===null)return;
     const selectedForms=raw.split(',').map(x=>choices[Number(x.trim())-1]);if(selectedForms.some(x=>!x)||selectedForms.length!==1&&selectedForms.length!==plan.count)return ST.summonInvalid;
     const species=selectedForms.length===1?Array(plan.count).fill(selectedForms[0]):selectedForms;
     closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
     const pick=()=>{closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,player,to=>{
      if(state.revision!==revision)return ST.teleportStale;
      if(!M.summonPointValid(state,'player',to,zoneWorld,M.spellReach(state.player,g.id,metamagic),chosen.map(x=>x.point),rule.mode!=='bond'))return ST.summonInvalid;
      const unit={species:species[chosen.length],point:to};
      if(chosen.length+1===plan.count){try{result.textContent=finish([...chosen,unit],[],[],spiritType);return null;}catch{return ST.summonInvalid;}}
      chosen.push(unit);pick();return null;
     },{title:ST.summonPosition(chosen.length+1,plan.count,labels[species[chosen.length]]||species[chosen.length]),prompt:ST.summonFree,cancelLabel:ST.summonCancel,quickDistances:[5,10,20]});};pick();return null;
    }
    if(D.spells[g.id]?.scene_cast==='arcana')return runArcana(g,mode,metamagic);
    if(D.spells[g.id]?.scene_cast==='advanced')return runAdvanced(g,mode,metamagic);
    if(D.spells[g.id]?.scene_cast==='transit'){
     const def=M.spellDefinition(g.id,g.origin),rule=def.transit,kind=rule.kind;
     if(def.automatic_long_cast&&(state.creatureTurns||!view.confirm(ST.longCastComplete(def.automatic_long_cast))))return;
     const ids=[...new Set(['player',...Array.from(target.options).filter(o=>o.selected&&o.value&&!o.value.startsWith('prop:')).map(o=>o.value)])];
     const request={id:sessionId+':transit:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode.level,innate:mode.innate,metamagic,now:readMinute(),transitTargets:ids,willingTargets:[],targetConfirmed:true,castingCompleted:!!def.automatic_long_cast,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked,costlyMaterial:sceneCost.checked,consumedMaterial:sceneCost.checked}};
     if(kind==='recall'){const raw=view.prompt(ST.projectionChoose(ST.transitRecallMode),'1');if(raw===null)return;request.operation=raw==='2'?'dedicate':raw==='1'?'recall':null;if(!request.operation)return;if(request.operation==='dedicate'){request.consecrated=view.confirm(ST.transitConsecrated);if(!request.consecrated)return;}}
     if(kind==='teleport'){
      if(target.value.startsWith('prop:')){request.objectTarget=target.value;if(M.utilityObject(state,target.value,readMinute())?.object?.carried)request.carrierWilling=view.confirm(ST.transitCarrier);}
      const choices=Object.keys(ST.transitFamiliarity),raw=view.prompt(ST.projectionChoose(choices.map(k=>ST.transitFamiliarity[k])),'3');if(raw===null)return;request.familiarity=choices[Number(raw)-1];if(!request.familiarity)return;
      if(request.familiarity==='circle'){request.sigilKnown=view.confirm(ST.transitSigil);if(!request.sigilKnown)return;}if(request.familiarity==='object'){request.associatedObjectRecent=view.confirm(ST.transitAssociated);if(!request.associatedObjectRecent)return;}
     }
     if(kind==='circle'){request.sigilKnown=view.confirm(ST.transitSigil);if(!request.sigilKnown)return;}
     if(kind==='shift'||kind==='gate'){const raw=view.prompt(ST.transitPlane,'');if(raw===null||!raw.trim())return;request.destinationPlane=raw.trim();}
     if(kind==='shift'){request.tuningForkAttuned=view.confirm(ST.transitFork);if(!request.tuningForkAttuned)return;const raw=view.prompt(ST.projectionChoose(ST.transitShiftMode),'1');if(raw===null)return;if(raw==='2'){if(!state.actors[target.value]?.hp)return ST.taskInvalid;request.unwillingTarget=target.value;}else if(raw==='1'){request.linkedHands=view.confirm(ST.transitHands);if(!request.linkedHands)return;}else return;}
     if(kind==='plants'){request.entryObject=chooseTransitPlant(target.value);if(!request.entryObject)return;request.exitObject=chooseTransitPlant('');if(!request.exitObject)return;request.familiar=view.confirm(ST.transitPlantKnown);if(!request.familiar)return;}
     if(kind==='arcane'){request.groundSurfaces=view.confirm(ST.transitGround);if(!request.groundSurfaces)return;}
     if(kind==='gate'){const raw=view.prompt(ST.transitDiameter,'10');if(raw===null||!raw.trim())return;request.diameterFt=Number(raw);request.deityAllows=view.confirm(ST.transitDeity);if(view.confirm(ST.transitSummon)){if(!state.actors[target.value]?.hp)return ST.taskInvalid;request.summonTarget=target.value;request.trueNameKnown=view.confirm(ST.transitTrueName);if(!request.trueNameKnown)return;}}
     if(kind==='room'){
      const rooms=(state.transitRooms||[]).filter(r=>r.kind==='room'),raw=view.prompt(ST.projectionChoose([ST.transitNewRoom,...rooms.map(r=>r.name)]),'1');if(raw===null)return;const index=Number(raw)-1;if(!Number.isInteger(index)||index<0||index>rooms.length)return;if(index){request.realmId=rooms[index-1].id;request.knownStructure=rooms[index-1].owner==='player'||view.confirm(ST.transitStructure);if(!request.knownStructure)return;}
     }
     if(kind==='room'&&!request.realmId||kind==='mansion'){const raw=view.prompt(ST.transitRoomName,names[g.id]||ST.transitNewRoom);if(raw===null||!raw.trim())return;request.roomName=raw.trim();if(kind==='mansion')request.invitedTargets=ids;}
     if(['teleport','recall','shift'].includes(kind)&&request.operation!=='dedicate'&&!request.objectTarget&&!request.unwillingTarget){request.willingTargets=ids.filter(id=>id==='player'||view.confirm(ST.connectionWilling(name(id))));if(request.willingTargets.length!==ids.length)return ST.taskInvalid;}
     const finish=()=>{const n=M.castSceneMagic(state,request,{world:zoneWorld,random,dm:true}),move=n.lastSpell.moves?.find(m=>m.id==='player'),before=JSON.parse(JSON.stringify(state));let undo=null;
      try{if(move)undo=teleportWorld.move(move.to);motion?.resetStraight(n);commitCreature(n);}catch(error){undo?.();for(const key of Object.keys(state))if(!Object.hasOwn(before,key))delete state[key];Object.assign(state,before);throw error;}
      sceneTiming(n);return n.lastSpell.delayed?delayText(n.lastSpell.delayed):n.lastSpell.scene.pending?ST.transitPending:n.lastSpell.scene.dedicated?ST.transitDedicated:ST.transitComplete;};
     if(['recall','stride','plants'].includes(kind))return finish();
     const picks=[],count=['arcane','gate'].includes(kind)?2:1,pick=()=>{closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{try{picks.push(to);if(picks.length<count){pick();return null;}if(kind==='arcane')request.points=picks;else if(kind==='gate'){request.entryPoint=picks[0];request.point=picks[1];}else if(['room','mansion'].includes(kind))request.entryPoint=to;else request.point=to;result.textContent=finish();return null;}catch{picks.pop();return ST.taskInvalid;}},{title:picks.length===0&&['arcane','gate','room','mansion'].includes(kind)?ST.transitEntry:ST.transitExit,prompt:ST.utilityPlace,cancelLabel:ST.cancelLight,quickDistances:[5,10,30,60]});};pick();return null;
    }
    if(D.spells[g.id]?.scene_cast==='journey'){
     const def=M.spellDefinition(g.id,g.origin),rule=def.journey;
     if(def.automatic_long_cast&&(state.creatureTurns||!view.confirm(ST.longCastComplete(def.automatic_long_cast))))return;
     let ids=['blink','stone','time'].includes(rule.kind)||rule.kind==='ethereal'&&mode.level===7?['player']:Array.from(target.options).filter(o=>o.selected&&o.value).map(o=>o.value);
     if(rule.kind==='cloud')ids=[...new Set(['player',...ids])];
     const request={id:sessionId+':journey:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode.level,innate:mode.innate,ritual:mode.ritual===true,metamagic,now:readMinute(),targetId:target.value,journeyTargets:ids,targetConfirmed:true,castingCompleted:!!def.automatic_long_cast,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked,costlyMaterial:sceneCost.checked,consumedMaterial:sceneCost.checked}};
     if(['flight','cloud','ethereal'].includes(rule.kind)){request.willingTargets=ids.filter(id=>id==='player'||view.confirm(ST.connectionWilling(name(id))));if(request.willingTargets.length!==ids.length)return;}
     if(rule.kind==='fall'){request.triggerConfirmed=view.confirm(ST.journeyFalling);if(!request.triggerConfirmed)return;request.fallingTargets=ids;const raw=view.prompt(ST.journeyHeight,'60');if(raw===null||!raw.trim())return;request.heightFt=Number(raw);}
     if(rule.kind==='ethereal'){request.borderEthereal=view.confirm(ST.journeyBorder);if(!request.borderEthereal)return;}
     const finish=()=>{const n=M.castSceneMagic(state,request,{world:zoneWorld,random,dm:true});commitCreature(n);sceneTiming(n);return n.lastSpell.delayed?delayText(n.lastSpell.delayed):n.lastSpell.scene.turns?ST.journeyTurns(n.lastSpell.scene.turns):ST.taskDone;};
     if(rule.kind!=='gravity')return finish();
     request.grabTargets=['player',...mapIds()].filter(id=>view.confirm(ST.journeyGrab(name(id))));closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{try{request.point=to;result.textContent=finish();return null;}catch{return ST.taskInvalid;}},{title:ST.area,prompt:ST.utilityPlace,cancelLabel:ST.cancelLight,quickDistances:[5,30,60]});return null;
    }
    if(D.spells[g.id]?.scene_cast==='task'){
     const def=M.spellDefinition(g.id,g.origin),taskMode=def.task.mode;
     if(def.automatic_long_cast&&(state.creatureTurns||!view.confirm(ST.longCastComplete(def.automatic_long_cast))))return;
     const request={id:sessionId+':task:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode.level,innate:mode.innate,ritual:mode.ritual===true,metamagic,now:readMinute(),targetId:target.value,targetConfirmed:true,castingCompleted:!!def.automatic_long_cast,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked,costlyMaterial:sceneCost.checked,consumedMaterial:sceneCost.checked}};
     const text=key=>{const raw=view.prompt(ST[key],'');if(raw===null||!raw.trim())return false;return raw;},number=(key,value)=>{const raw=view.prompt(ST[key],String(value));return raw===null||!raw.trim()?null:Number(raw);};
     if(['thoughts','memory','dream','strand'].includes(taskMode)){request.description=text('taskDescription');if(request.description===false)return;}
     if(taskMode==='thoughts'){request.speaksLanguage=view.confirm(ST.taskSpeaks);if(!request.speaksLanguage)return;}
     if(taskMode==='memory'){request.memoryAgeMinutes=number('taskMemoryAge',0);request.memoryLengthMinutes=number('taskMemoryLength',1);if(request.memoryAgeMinutes===null||request.memoryLengthMinutes===null)return;request.understands=view.confirm(ST.taskUnderstands);if(!request.understands)return;request.fighting=view.confirm(ST.taskFighting);}
     if(taskMode==='dream'){request.familiar=view.confirm(ST.taskFamiliar);request.samePlane=view.confirm(ST.samePlane);request.sleeps=view.confirm(ST.taskSleeps);if(!request.familiar||!request.samePlane||!request.sleeps)return;request.nightmare=view.confirm(ST.taskNightmare);request.materialConnection=request.nightmare&&view.confirm(ST.taskConnection);}
     if(taskMode==='messenger'){request.foodOffered=view.confirm(ST.taskFood);request.familiar=view.confirm(ST.taskFamiliar);if(!request.foodOffered||!request.familiar)return;for(const [key,label]of [['message','taskMessage'],['destination','taskDestination'],['recipient','taskRecipient']]){request[key]=text(label);if(request[key]===false)return;}request.distanceMiles=number('taskMiles',1);if(request.distanceMiles===null)return;}
     if(taskMode==='path'){request.familiar=view.confirm(ST.taskFamiliar);request.samePlane=view.confirm(ST.samePlane);request.specificLocation=view.confirm(ST.taskSpecific);request.destinationObject=view.confirm(ST.taskDestinationObject);if(!request.familiar||!request.samePlane||!request.specificLocation||!request.destinationObject)return;request.destination=text('taskDestination');if(request.destination===false)return;}
     if(taskMode==='chest'){request.replicaPresent=view.confirm(ST.taskReplica);request.nonlivingContents=view.confirm(ST.taskNonliving);if(!request.replicaPresent||!request.nonlivingContents)return;request.contentsCubicFt=number('taskVolume',0);if(request.contentsCubicFt===null)return;}
     if(taskMode==='passage'){for(const [key,label,value]of [['depthFt','taskDepth',20],['widthFt','taskWidth',5],['heightFt','taskHeight',8]]){request[key]=number(label,value);if(request[key]===null)return;}}
     const finish=()=>{const n=M.castSceneMagic(state,request,{world:zoneWorld,random,dm:true});commitCreature(n);sceneTiming(n);if(n.lastSpell.delayed)return delayText(n.lastSpell.delayed);return n.lastSpell.scene.saved||n.lastSpell.scene.blocked?ST.taskSaved:n.lastSpell.scene.description||ST.taskDone;};
     if(!['path','passage'].includes(taskMode))return finish();
     closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{try{request.point=to;result.textContent=finish();return null;}catch{return ST.taskInvalid;}},{title:ST.teleportDestination(taskMode==='path'?request.destination:ST.taskActions.cross),prompt:ST.utilityPlace,cancelLabel:ST.cancelLight,quickDistances:[5,10,20]});return null;
    }
    if(D.spells[g.id]?.scene_cast==='utility'){
     const def=M.spellDefinition(g.id,g.origin),rule=def.utility;
     if(def.automatic_long_cast&&(state.creatureTurns||!view.confirm(ST.longCastComplete(def.automatic_long_cast))))return;
     const request={id:sessionId+':utility:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode.level,innate:mode.innate,ritual:mode.ritual===true,metamagic,now:readMinute(),targetId:target.value,targetConfirmed:true,castingCompleted:!!def.automatic_long_cast,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked,costlyMaterial:sceneCost.checked,consumedMaterial:sceneCost.checked}};
     if(rule.mode==='weather'){request.outdoors=view.confirm(ST.weatherOutdoors);if(!request.outdoors)return;request.weatherCurrent=weatherStages(null);if(!request.weatherCurrent)return;request.weatherDesired=weatherStages(request.weatherCurrent);if(!request.weatherDesired)return;}
     if(rule.mode==='material'){
      const ops=Object.keys(rule.operations),raw=view.prompt(ST.projectionChoose(ops.map(k=>ST.materialOps[k])),'1');if(raw===null)return;request.operation=ops[Number(raw)-1];const op=rule.operations[request.operation];if(!op)return;
      if(op.create){const types=Object.keys(op.lifetimes),mat=view.prompt(ST.projectionChoose(types.map(k=>ST.materialTypes[k])),'1');if(mat===null)return;request.material=types[Number(mat)-1];const size=view.prompt(ST.materialSize,'1');if(size===null)return;request.sizeFt=Number(size);request.familiar=view.confirm(ST.materialFamiliar);if(!request.familiar)return;}
      if(op.create||op.craft||op.textKey){request.description=view.prompt(ST.materialDescription,'');if(!request.description?.trim())return;}
      if(op.craft){request.complexCraft=view.confirm(ST.materialComplex);request.craftProficient=!request.complexCraft||view.confirm(ST.materialProficient);if(!request.craftProficient)return;}
     }
     if(rule.mode==='water'){const raw=view.prompt(ST.utilityWaterMode,'1');if(raw===null)return;request.operation=({1:'create',2:'destroy'})[raw];if(!request.operation)return;}
     if(['lock','alarm'].includes(rule.mode)){const ids=['player',...mapIds()],raw=view.prompt(ST.utilityAllowed(ids.map(name)),'');if(raw===null)return;request.allowed=raw.trim()?raw.split(',').map(x=>ids[Number(x.trim())-1]):[];if(request.allowed.some(x=>!x)||new Set(request.allowed).size!==request.allowed.length)return ST.utilityInvalid;}
     if(rule.mode==='lock'){const raw=view.prompt(ST.utilityPassword,'');if(raw===null)return;request.password=raw;}
     if(rule.mode==='alarm'){const raw=view.prompt(ST.utilitySignal,'1');if(raw===null)return;request.signal=({1:'mental',2:'audible'})[raw];if(!request.signal)return;}
     const finish=()=>{const n=M.castSceneMagic(state,request,{world:zoneWorld,random,dm:true});commitCreature(n);sceneTiming(n);if(n.lastSpell.delayed)return delayText(n.lastSpell.delayed);return ST.utilityResult(n.lastSpell.scene);};
     if(['water','repair','lock','unlock','weather'].includes(rule.mode)||rule.mode==='material'&&!rule.operations[request.operation].moveFt&&!rule.operations[request.operation].create)return finish();
     closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{try{request.point=to;result.textContent=finish();return null;}catch{return ST.utilityInvalid;}},{title:ST.utilityPlace,prompt:ST.utilityPlace,cancelLabel:ST.cancelLight,quickDistances:[5,10,30]});return null;
    }
    if(D.spells[g.id]?.scene_cast==='projection'){
     const def=M.spellDefinition(g.id,g.origin),rule=def.projection;
     if(def.automatic_long_cast&&(state.creatureTurns||!view.confirm(ST.longCastComplete(def.automatic_long_cast))))return;
     const request={id:sessionId+':projection:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode.level,innate:mode.innate,ritual:mode.ritual===true,metamagic,now:readMinute(),targetId:target.value,targetConfirmed:true,castingCompleted:!!def.automatic_long_cast,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked,costlyMaterial:sceneCost.checked,consumedMaterial:sceneCost.checked}};
     if(['aura','conceal'].includes(rule.mode)){if(!M.propAt(state,request.targetId)&&request.targetId!=='player'&&!mapActor(request.targetId)?.hp)return ST.projectionInvalid;request.willingTargets=request.targetId==='player'||M.propAt(state,request.targetId)||view.confirm(ST.connectionWilling(name(request.targetId)))?[request.targetId]:[];if(!request.willingTargets.length)return;
      if(rule.mode==='aura'){const schools=['unchanged','mundane',...rule.auraSchools],type=['none',...rule.auraTypes];const x=view.prompt(ST.projectionChoose(schools.map(k=>ST.auraSchools[k]||k)),'1'),y=view.prompt(ST.projectionChoose(type.map(k=>ST.auraTypes[k]||k)),'1');if(x===null||y===null)return;request.auraSchool=schools[Number(x)-1];request.auraType=type[Number(y)-1];if(request.auraType==='none')request.auraType=null;}
      else{const condition=view.prompt(ST.sequesterCondition,'');if(condition===null)return;request.releaseCondition=condition.trim()||null;}}
     if(rule.senses){request.sense=rule.senses.length===1?rule.senses[0]:rule.senses[Number(view.prompt(rule.sensor?ST.sensorSense:ST.projectionSense,'1'))-1];if(!request.sense)return;
      if(!rule.sensor&&!rule.selfDescription){request.description=view.prompt(ST.projectionDescribe(rule.maxWords),'');if(!request.description?.trim())return;}}
     if(rule.knownLocation){request.knownLocation=view.confirm(ST.sensorKnown);if(!request.knownLocation)return;}
     if(rule.mode==='scry'){request.samePlane=view.confirm(ST.samePlane);if(!request.samePlane)return;request.scryMode=view.confirm(ST.scryCreature)?'creature':'location';if(request.scryMode==='creature'){if(!mapActor(request.targetId)?.hp)return ST.projectionInvalid;const k=view.prompt(ST.scryKnowledge,'2'),c=view.prompt(ST.scryConnection,'1');request.knowledge=Object.keys(rule.knowledge)[Number(k)-1];request.connection=Object.keys(rule.connections)[Number(c)-1];if(!request.knowledge||!request.connection)return ST.projectionInvalid;request.willingTargets=view.confirm(ST.connectionWilling(name(request.targetId)))?[request.targetId]:[];}else{request.knownLocation=view.confirm(ST.sensorSeen);if(!request.knownLocation)return;}}
     if(rule.sizeFt&&request.sense!=='sound'){request.fits=view.confirm(ST.projectionFits(rule.sizeFt));if(!request.fits)return;}
     if(rule.familiar){request.familiar=view.confirm(ST.locateFamiliar);request.samePlane=view.confirm(ST.samePlane);if(!request.familiar||!request.samePlane)return;}
     if(rule.trigger){request.trigger=view.prompt(ST.projectionTrigger,'');if(!request.trigger?.trim())return;if(rule.optionalRepeat)request.repeat=view.confirm(ST.projectionRepeat);}
     if(rule.read){request.alternate=view.prompt(ST.projectionAlternate,'');if(!request.alternate?.trim())return;const ids=mapIds(),raw=view.prompt(ST.projectionReaders(ids.map(name)),'');if(raw===null)return;request.readers=raw.trim()?raw.split(',').map(x=>ids[Number(x.trim())-1]):[];if(request.readers.some(id=>!id)||new Set(request.readers).size!==request.readers.length)return ST.projectionInvalid;}
     if(rule.mode==='creatures'){request.projectionTargets=Array.from(target.options).filter(o=>o.selected&&o.value).map(o=>o.value);if(!request.projectionTargets.length)return;request.bodyFits=view.confirm(ST.projectionBody);if(!request.bodyFits)return;request.willingTargets=request.projectionTargets.filter(id=>id==='player'||view.confirm(ST.connectionWilling(name(id))));}
     const finish=()=>{const n=M.castSceneMagic(state,request,{world:zoneWorld,random,dm:true});commitCreature(n);sceneTiming(n);return n.lastSpell.delayed?delayText(n.lastSpell.delayed):ST.projectionCreated(n.lastSpell.scene.created.length);};
     if(rule.mode==='creatures'||rule.mode==='object'||rule.mode==='self'||['aura','conceal'].includes(rule.mode)||request.scryMode==='creature')return finish();
     const count=rule.mode==='lights'?Number(view.prompt(ST.projectionLightCount,'4')):1;if(!Number.isSafeInteger(count)||count<1||count>(rule.count||1))return;
     const points=[],pick=()=>{closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{try{
      if(state.revision!==request.revision)return ST.teleportStale;
      if(points.length+1<count){points.push(to);pick();return null;}
      request.points=[...points,to];request.point=to;result.textContent=finish();return null;
     }catch{return ST.projectionInvalid;}},{title:ST.projectionPoint,prompt:ST.projectionPoint,cancelLabel:ST.cancelLight,quickDistances:[5,30,60]});};pick();return null;
    }
    if(['revive','influence'].includes(D.spells[g.id]?.scene_cast)){
     const def=M.spellDefinition(g.id,g.origin),rule=def.revival||def.influence,isRevive=!!def.revival;
     if(def.automatic_long_cast&&(state.creatureTurns||!view.confirm(ST.longCastComplete(def.automatic_long_cast))))return;
     const request={id:sessionId+':scene-effect:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode.level,innate:mode.innate,ritual:mode.ritual===true,metamagic,now:readMinute(),targetId:target.value,targetConfirmed:true,castingCompleted:!!def.automatic_long_cast,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked,costlyMaterial:sceneCost.checked,consumedMaterial:sceneCost.checked}};
     const finish=()=>{const n=M.castSceneMagic(state,request,{world:zoneWorld,random,dm:true});commitCreature(n);sceneTiming(n);if(n.lastSpell.delayed)return delayText(n.lastSpell.delayed);const out=n.lastSpell.scene;return isRevive?(out.preserved?ST.revivePreserved:ST.reviveResult(out.hp)):ST.influenceResult(out.targets.length);};
     if(isRevive){
      if(rule.reincarnate){const raw=view.prompt(ST.projectionChoose(ST.reincarnationNames),'1');if(raw===null)return;request.raceForm=Number(raw)-1;if(!Number.isSafeInteger(request.raceForm)||request.raceForm<0||request.raceForm>=M.reincarnationForms.length)return ST.reviveInvalid;}
      const a=state.actors[target.value];if(!M.deadForRevival(a))return ST.reviveInvalid;
      if(M.corpseAge(a,request.now)===null){const raw=view.prompt(ST.reviveAge,'0');if(raw===null||!raw.trim())return;request.deathAgeMinutes=Number(raw);if(!Number.isFinite(request.deathAgeMinutes)||request.deathAgeMinutes<0)return ST.reviveInvalid;}
      if(!rule.preserve){request.soulWilling=view.confirm(ST.reviveSoul);if(!request.soulWilling)return;request.soulFree=view.confirm(ST.reviveFree);if(!request.soulFree)return;request.oldAge=view.confirm(ST.reviveOldAge);if(request.oldAge&&!rule.reincarnate)return;request.vitalParts=!rule.vitalParts||view.confirm(ST.reviveVital);if(!request.vitalParts)return;}
      if(rule.bodyOptional&&(!a.mapParticipant||a.spellDefeatState==='disintegrated')){closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{try{request.point=to;result.textContent=finish();return null;}catch{return ST.reviveInvalid;}},{title:ST.revivePosition,prompt:ST.revivePosition,cancelLabel:ST.cancelLight,quickDistances:[5]});return null;}
     }else{
      request.influenceTargets=rule.count>1?Array.from(target.options).filter(o=>o.selected&&o.value).map(o=>o.value):[target.value];
      if(!request.influenceTargets.length||request.influenceTargets.length>rule.count)return ST.influenceInvalid;
      if(rule.awaken){request.language=view.prompt(ST.influenceLanguage,'');if(!request.language?.trim())return;}
      else{request.command=view.prompt(ST.influenceCommand,'');if(!request.command?.trim())return;request.safeCommand=view.confirm(ST.influenceSafe);if(!request.safeCommand)return;}
      if(rule.hearing){request.understands=request.influenceTargets.filter(id=>view.confirm(ST.influenceUnderstands(name(id))));if(request.understands.length!==request.influenceTargets.length)return;}
      if(rule.binding){request.inRangeThroughout=view.confirm(ST.influenceBinding);if(!request.inRangeThroughout)return;}
     }
     return finish();
    }
    if(['message','consult'].includes(D.spells[g.id]?.scene_cast)){
     const def=M.spellDefinition(g.id,g.origin),rule=def.consult||def.message,isConsult=!!def.consult;
     if(def.automatic_long_cast&&(state.creatureTurns||!view.confirm(ST.longCastComplete(def.automatic_long_cast))))return;
     const request={id:sessionId+':scene-query:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode.level,innate:mode.innate,ritual:mode.ritual===true,metamagic,now:readMinute(),targetId:target.value,targetConfirmed:true,castingCompleted:!!def.automatic_long_cast,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked,costlyMaterial:sceneCost.checked,consumedMaterial:sceneCost.checked}};
     if(isConsult){
      request.questions=[];
      if(rule.kind==='nature'){
       const raw=view.prompt(ST.consultNaturePlace,'1');if(raw===null)return;request.environment=({1:'outdoors',2:'underground',3:'constructed'})[raw];if(!request.environment)return ST.consultInvalid;
       const topics=view.prompt(ST.consultNatureTopics,'1,2,3');if(topics===null)return;
       request.questions=topics.split(',').map(x=>ST.natureTopics[Number(x.trim())-1]?.id);if(request.questions.length!==3||request.questions.some(x=>!x)||new Set(request.questions).size!==3)return ST.consultInvalid;
      }else{
       for(let i=0;i<rule.count;i++){const q=view.prompt(ST.consultQuestion(rule.kind,i+1,rule.count),'');if(q===null)return;if(!q.trim())break;request.questions.push(q);}
       if(!request.questions.length)return;
       if(rule.kind==='legend')request.legendary=view.confirm(ST.consultLegendary);
      }
     }else{
      if(!target.value||target.value==='player')return ST.communicationInvalid;
      request.message=view.prompt(ST.messagePrompt(rule.maxWords),'');if(request.message===null||!request.message.trim())return;
      if(rule.familiar){request.familiar=view.confirm(ST.locateFamiliar);if(!request.familiar)return;request.samePlane=view.confirm(ST.samePlane);}
      if(rule.barriers){const to=coords(target.value),from=player();if(!to)return ST.communicationInvalid;if(zoneWorld.canAffect(from,to)!==true){request.familiar=view.confirm(ST.locateFamiliar);if(!request.familiar)return;request.knownBeyond=view.confirm(ST.messageBeyond);if(!request.knownBeyond)return;if(!zoneWorld.senseBarriers)request.clearMessagePath=view.confirm(ST.messageClearPath);}}
     }
     let n=M.castSceneMagic(state,request,{world:zoneWorld,random,dm:true}),scene=n.lastSpell.scene;
     if(n.lastSpell.delayed){commitCreature(n);sceneTiming(n);return delayText(n.lastSpell.delayed);}
     if(scene.kind==='message'&&scene.delivered){
      const reply=view.prompt(ST.messageReply(rule.maxWords),'');if(reply?.trim()&&(!rule.maxWords||reply.trim().split(/\s+/).length<=rule.maxWords))n=M.answerScene(n,{revision:n.revision,actionId:n.lastSpell.id,answers:[reply]});else n=M.answerScene(n,{revision:n.revision,actionId:n.lastSpell.id,answers:[]});
     }else if(scene.kind==='consult'&&!scene.answered){
      const answers=[],shortPhrases=[];for(let i=0;i<scene.questions.length;i++){
       const q=rule.kind==='nature'?ST.natureTopics.find(x=>x.id===scene.questions[i])?.label:scene.questions[i];
       const raw=view.prompt(ST.consultAnswer(rule.kind,q,scene.unreliable,scene.radiusFt),'');if(raw===null||!raw.trim())break;
       const value=rule.kind==='omen'?ST.omenIds[Number(raw)-1]:raw.trim();if(!value)break;if(rule.kind==='word'&&value.split(/\s+/).length!==1){if(!view.confirm(ST.consultShortPhrase))break;shortPhrases.push(i);}answers.push(value);
      }
      if(answers.length===scene.questions.length)n=M.answerScene(n,{revision:n.revision,actionId:n.lastSpell.id,answers,shortPhrases});
     }
     commitCreature(n);sceneTiming(n);scene=n.lastSpell.scene;
     if(scene.kind==='message')return scene.delivered?(scene.reply?name(scene.targetId)+': '+scene.reply:ST.communicationSent):ST.messageLost;
     if(scene.failed)return ST.consultFailure(scene.damage);
     return scene.answers?.length?scene.answers.map(a=>ST.omenLabels[a]||a).join(' · '):ST.consultNoAnswer;
    }
    if(['survey','connection'].includes(D.spells[g.id]?.scene_cast)){
     const def=M.spellDefinition(g.id,g.origin),rule=def.connection,ids=rule?.mode==='group'?Array.from(target.options).filter(o=>o.selected&&o.value).map(o=>o.value):[target.value];
     const needsFamiliar=def.survey?.kind==='locate'||rule?.familiar, familiar=needsFamiliar?view.confirm(ST.locateFamiliar):false;if(needsFamiliar&&!familiar)return;
     let species;if(def.survey?.kind==='nature'){const raw=view.prompt(ST.surveySpecies,'');if(raw===null||!raw.trim())return;const normalize=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();const labels=globalThis.FH_DND_BESTIARY_TEXT?.names||{};species=Object.keys(D.monsters).find(id=>def.survey.types.includes(D.monsters[id].type)&&(normalize(id)===normalize(raw)||typeof labels[id]==='string'&&normalize(labels[id])===normalize(raw)))||raw.trim();}
     const samePlane=!rule?.unlimited||view.confirm(ST.samePlane);if(!samePlane)return;
     const willingTargets=rule?.willing||rule?.telepathy?ids.filter(id=>id==='player'||view.confirm(ST.connectionWilling(name(id)))):[];
     if(def.automatic_long_cast&&!view.confirm(ST.longCastComplete(def.automatic_long_cast)))return;
     const n=M.castSceneMagic(state,{id:sessionId+':scene-link:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode?.level??def.level,innate:mode?.innate===true,ritual:mode?.ritual===true,metamagic,now:readMinute(),targetId:target.value,connectionTargets:ids,willingTargets,familiar,samePlane,...(species?{species}:{}),castingCompleted:!!def.automatic_long_cast,targetConfirmed:true,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked,costlyMaterial:sceneCost.checked,consumedMaterial:sceneCost.checked}},{world:zoneWorld,random,dm:true});
     commitCreature(n);sceneTiming(n);if(n.lastSpell.delayed)return delayText(n.lastSpell.delayed);
     return n.lastSpell.scene?.rows?surveyText(n.lastSpell.scene.rows):def.survey?surveyText(M.sceneSurvey(state,{now:readMinute()},zoneWorld)):ST.connectionActive;
    }
    if(D.spells[g.id]?.scene_cast==='teleport')return runTeleport(g,mode,metamagic);
    if(D.spells[g.id]?.scene_cast==='light'){
     const apply=(id,to)=>{const p=player(),distance=participants.distance(p,to),willing=id==='player'||!mapActor(id)||g.id!=='light'||view.confirm(ST.lightWilling);const n=M.castSceneMagic(state,{id:sessionId+':scene-light:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode.level,innate:mode.innate,metamagic,now:readMinute(),targetId:id,point:to,distance,willing,targetConfirmed:true,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked,costlyMaterial:sceneCost.checked,consumedMaterial:sceneCost.checked}},{dm:true,random,world:zoneWorld});commitCreature(n);sceneTiming(n);return n.lastSpell.delayed?delayText(n.lastSpell.delayed):n.lastSpell.scene.saved?ST.lightSaved:ST.lightApplied;};
     if(g.id==='daylight'&&!target.value){closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{try{result.textContent=apply('point',to);return null;}catch{return ST.controlPointRange(M.spellReach(state.player,g.id,metamagic));}},{title:ST.daylightPoint,prompt:ST.daylightPoint,cancelLabel:ST.cancelLight,quickDistances:[5,30,60]});return null;}
     const id=target.value,to=coords(id);if(!to)return ST.lightTarget;return apply(id,to);
    }
    if(M.sceneInvocation(g.id,g.origin)){
     const message=g.id==='disguise-self'?view.prompt('Describe el disfraz. Conserva el tipo de cuerpo y no cambies más de 1 ft de estatura.',''):
       g.id==='silent-image'?view.prompt('Describe una imagen visual dentro de un cubo de 15 ft, sin sonido, olor ni tacto.',''):null;
     if(['disguise-self','silent-image'].includes(g.id)&&!message?.trim())return;
     const invoke=(point,distance)=>{
      const n=M.castSceneMagic(state,{id:sessionId+':invoke:'+(++sequence),revision:state.revision,actorId:'player',targetId:'player',
       origin:g.origin,spellId:g.id,slotLevel:mode?.level??D.spells[g.id].level,innate:mode?.innate===true,ritual:mode?.ritual===true,metamagic,now:readMinute(),targetConfirmed:true,
       components:{verbal:components.checked||metamagic==='subtle',somatic:components.checked,material:components.checked,materialHand:hand.checked},description:message?.trim().slice(0,240),point,distance},
       {dm:true,random,world:zoneWorld,chooseTemporaryHp:({current,amount})=>view.confirm('Tienes '+current+' PG temporales. ¿Reemplazar por '+amount+'?')});
      commitCreature(n);sceneTiming(n);
      if(n.lastSpell.delayed)return delayText(n.lastSpell.delayed);
      return g.id==='mage-armor'?'Armadura de sombras: CA '+sheet.effectiveArmorClass(n.player)+' durante hasta 8 h sin armadura.':
       g.id==='false-life'?'PG temporales actuales: '+n.player.temporaryHp+'.':
       g.id==='speak-with-animals'?'Habla bestial: durante 10 min puedes hablar con bestias; el DM responde según lo que sepan.':
       (names[g.id]||g.id)+' activo: '+message+'.';
     };
     if(g.id!=='silent-image')return invoke(undefined,0);
     closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
     closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{
      const d=participants.distance(player(),to);
      if(d>M.spellReach(state.player,g.id,metamagic)+1e-8||!participantMap.canReach(player(),to))return ST.controlPointRange(M.spellReach(state.player,g.id,metamagic));
      try{result.textContent=invoke(to,d);return null;}catch{return 'No puedes colocar la ilusión en este momento.';}
     },{title:'Colocar Imagen silenciosa',prompt:'Elige el punto de la imagen, sin alterar el mapa.',cancelLabel:'Cancelar imagen',quickDistances:[5,25,30]});return null;
    }
    const spell=D.spells[g.id],p=player();let id=g.id==='detect-magic'||g.selfOnly?'player':target.value, chosen=null;
    if(g.id==='dispel-magic'&&magicTarget.value){chosen=effect(magicTarget.value);if(!chosen)return 'Ese efecto ya no está activo.';id=chosen.targetId;}
    const to=chosen?.point||coords(id),distance=to?participants.distance(p,to):Infinity;
    const s=g.id==='levitate';let weightLb,willing,feet;
    if(g.id!=='detect-magic'&&(!to||!Number.isFinite(distance)||distance>M.spellReach(state.player,g.id,metamagic)+1e-8||id!=='player'&&!participantMap?.canReach(p,to)))return 'Blanco fuera del alcance o con cobertura total.';
    if(s){
     const weight=view.prompt('Peso total del blanco en libras (máximo 500 lb), confirmado por el DM.','');
     if(weight===null||!weight.trim())return;
     weightLb=Number(weight);
     const high=view.prompt('Altura inicial, de 1 a 20 ft (considera el techo).','20');if(high===null)return;feet=Number(high);
     willing=id==='player'||!!M.propAt(state,id)||view.confirm('¿El blanco está dispuesto? Si no, hace salvación de CON.');
    }
    const visible=id==='player'||teleportWorld.canSee(p,to)&&!combat.invisible(mapActor(id));
    const n=M.castSceneMagic(state,{id:sessionId+':scene-magic:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,metamagic,
     slotLevel:mode?.level??spell.level,innate:mode?mode.innate:g.uses!=null,ritual:mode?.ritual===true,now:readMinute(),targetId:id,effectId:chosen?.id,distance,weightLb,feet,willing,visible,
     targetConfirmed:true,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked}},{dm:true,random,world:zoneWorld});
    commitCreature(n);sceneTiming(n);
    if(n.lastSpell.delayed)return delayText(n.lastSpell.delayed);
    const x=n.lastSpell.scene;
    if(x.kind==='detect')return 'Detectar magia activo durante hasta '+x.duration+' min. Pulsa Sentir magia o Leer auras.';
    if(x.kind==='levitate')return x.lifted?name(id)+' queda a '+x.feet+' ft. Al terminar, desciende suavemente.':'El blanco no se eleva'+(x.save?' (superó su salvación de CON).':'.');
    return x.results.length?x.results.map(v=>(names[v.name]||v.name)+': '+(v.ended?'disipado':'sigue activo')+(v.roll===null?' (automático)':' ('+v.total+' contra CD '+v.dc+')')).join(' / '):'No termina ningún conjuro. Disipar magia no destruye objetos mágicos.';
   });
   const surveyText=rows=>rows.length?rows.map(r=>r.danger!==undefined?ST.surveyDanger(r.danger):r.bearing!==undefined?ST.locateBearing(r.bearing,r.floorDelta)+(Number.isFinite(r.distanceFt)?ST.surveyDistance(r.distanceFt):''):r.afflictions?name(r.targetId)+': '+r.afflictions.map(a=>ST.afflictions[a]).join(', '):r.type?name(r.targetId)+': '+(ST.surveyTypes[r.type]||r.type):name(r.targetId)+': '+(names[r.spellId]||r.spellId)).join(' · '):ST.surveyNone;
   const survey=button(ST.surveyAction,()=>surveyText(M.sceneSurvey(state,{now:readMinute()},zoneWorld)));
   const linkHeal=button(ST.vitalityHeal,()=>{const n=M.connectionAction(state,{spellId:'aura-of-vitality',targetId:target.value,now:readMinute(),revision:state.revision},{world:zoneWorld,random});commitCreature(n);if(!n.creatureTurns)time?.action();return ST.vitalityResult(name(n.lastConnection.targetId),n.lastConnection.healing);});
   const linkSense=button(ST.beastSense,()=>{const e=M.connectionActive(state,'player','beast-sense',readMinute()),n=M.connectionAction(state,{spellId:'beast-sense',enable:!e?.borrowing,now:readMinute(),revision:state.revision},{world:zoneWorld,random});commitCreature(n);if(!n.creatureTurns&&n.lastConnection.borrowing)time?.action();return n.lastConnection.borrowing?ST.beastSenseOn:ST.beastSenseOff;});
   const objectConfigure=button(ST.utilityConfigure,()=>{const id=target.value,p=M.utilityObject(state,id,readMinute());if(!p||p.utilityEffect)return ST.utilityInvalid;const o=p.object||{},kind=view.prompt(ST.utilityObjectKinds,'1');if(kind===null)return;let object={};const number=(label,defaultValue)=>{const raw=view.prompt(label,String(defaultValue));return raw===null||!raw.trim()?NaN:Number(raw);};
    if(kind==='1')object={weightLb:number(ST.utilityWeight,o.weightLb??0),breakFt:number(ST.utilityBreak,o.breakFt??0),missingPieces:view.confirm(ST.utilityMissing)};
    else if(kind==='2')object={capacity:number(ST.utilityCapacity,o.capacity??10),water:number(ST.utilityWater,o.water??0),open:view.confirm(ST.utilityOpen),contaminated:view.confirm(ST.utilityContaminated),weightLb:number(ST.utilityWeight,o.weightLb??0)};
    else if(kind==='3')object={food:number(ST.utilityFood,o.food??1),weightLb:number(ST.utilityWeight,o.weightLb??1),contaminated:view.confirm(ST.utilityContaminated)};
    else if(kind==='4')object={lockable:true,locks:number(ST.utilityLocks,o.locks??1),jammed:view.confirm(ST.utilityJammed),weightLb:number(ST.utilityWeight,o.weightLb??0)};
    else if(kind==='6'){const sizes=['tiny','small','medium','large','huge'],raw=view.prompt(ST.projectionChoose(sizes.map(k=>ST.animationSizes[k])),'1');if(raw===null||!sizes[Number(raw)-1])return;object={animationSize:sizes[Number(raw)-1],sizeFt:number(ST.materialSize,o.sizeFt??1),carried:view.confirm(ST.animationCarried)};}
    else if(kind==='5'){const types=Object.keys(ST.materialTypes),raw=view.prompt(ST.projectionChoose(types.map(k=>ST.materialTypes[k])),String(Math.max(1,types.indexOf(o.material)+1)));if(raw===null||!types[Number(raw)-1])return;const material=types[Number(raw)-1];object={material,sizeFt:number(ST.materialSize,o.sizeFt??1),raw:view.confirm(ST.materialRaw)};if(material==='plant'){const species=view.prompt(ST.surveySpecies,o.plantSpecies||'');if(species===null||!species.trim())return;object.plantSpecies=species.trim();object.living=view.confirm(ST.transitLiving);}if(material==='flame')Object.assign(object,{lit:view.confirm(ST.materialLit),brightFt:number(ST.materialBright,o.brightFt??20),dimFt:number(ST.materialDim,o.dimFt??20)});}else return;
    if(Object.values(object).some(v=>typeof v==='number'&&!Number.isFinite(v)))return;commitCreature(M.configureUtilityObject(state,{revision:state.revision,id,object,now:readMinute(),confirmed:true}));return ST.utilityDone;});
   function weatherStages(current){const keys=['precipitation','temperature','wind'],result={};for(const key of keys){const raw=view.prompt(ST.weatherStage(key),String(current?.[key]??3));if(raw===null||!Number.isInteger(Number(raw))||Number(raw)<1||Number(raw)>(key==='temperature'?6:5))return null;result[key]=Number(raw);}return result;}
   function sceneTiming(n){if(!n.creatureTurns){if(n.lastSpell.ritual)advanceMinutes(n.lastSpell.ritualMinutes||10);else if(n.lastSpell.castingMinutes)advanceMinutes(n.lastSpell.castingMinutes);else time?.action();}}
   function arcanaAnchor(){const rows=(state.sceneMagic||[]).filter(p=>M.utilityObject(state,'prop:'+p.id,readMinute()));if(!rows.length)return null;const raw=view.prompt(ST.projectionChoose(rows.map(p=>p.object?.label||p.name)),'1');return raw===null?null:rows[Number(raw)-1]?'prop:'+rows[Number(raw)-1].id:null;}
   function runWishPlain(g,mode){
    const request={id:sessionId+':wish-copy:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode.level,now:readMinute(),components:{verbal:components.checked},targets:[target.value||'player'],targetConfirmed:true,touchConfirmed:[target.value||'player'],nearConfirmed:[target.value||'player']};
    const profile=globalThis.FHDndSpellProfile.resolve(state.player,g.id,{slotLevel:mode.level,ability:g.ability}),choices=profile.effects.find(e=>e.choices)?.choices;
    if(choices){const raw=view.prompt(ST.projectionChoose(choices),'1');if(raw===null||!choices[Number(raw)-1])return;request.effectChoice=choices[Number(raw)-1];}
    const finish=spatial=>{const n=M.cast(state,{...request,...(spatial?{spatial}:{})},{world:zoneWorld,dm:true,random});commitCreature(n);sceneTiming(n);return ST.wishResult;};
    if(D.spells[g.id].area_of_effect||D.spells[g.id].spell_weapon||D.spells[g.id].spell_orbs){closeFeyPicker?.();closeFeyPicker=globalThis.FHDndSpellPicker.open({document:doc,world:zoneWorld,read:()=>state,request,confirm:spatial=>{result.textContent=finish(spatial);},closeMenu:()=>globalThis.FHPlayerMenu?.close?.(false)});return null;}return finish();
   }
   function wishSpell(prompt){const query=view.prompt(prompt,'')?.trim();if(!query)return null;if(D.spells[query])return query;const choices=Object.keys(D.spells).filter(id=>(names[id]||id).toLocaleLowerCase().includes(query.toLocaleLowerCase()));if(choices.length===1)return choices[0];if(!choices.length)return null;const raw=view.prompt(ST.projectionChoose(choices.map(id=>names[id]||id)),'1');return raw===null?null:choices[Number(raw)-1];}
   function configureWish(request){
    const modes=Object.keys(ST.wishModes),raw=view.prompt(ST.projectionChoose(modes.map(k=>ST.wishModes[k])),'1');if(raw===null||!modes[Number(raw)-1])return false;request.wishMode=modes[Number(raw)-1];
    if(request.wishMode==='duplicate'){const spellId=wishSpell(ST.wishSpell);if(!spellId||!D.spells[spellId])return false;const level=advancedNumber(ST.wishLevel,D.spells[spellId].level);if(level===null)return false;const n=M.prepareWish(state,{revision:state.revision,spellId,level,now:readMinute(),confirmed:true});commitCreature(n);prep.value='wish|'+spellId;updateHud();result.textContent=ST.wishReady;return false;}
    if(['restore','resistance','immunity'].includes(request.wishMode))request.wishTargets=[...target.selectedOptions].map(o=>o.value).filter(Boolean);
    if(request.wishMode==='resistance'){request.damageType=view.prompt(ST.wishType,'fire')?.trim();if(!request.damageType)return false;}
    if(request.wishMode==='immunity'){request.immuneEffect=wishSpell(ST.wishImmune);if(!D.spells[request.immuneEffect])return false;}
    if(request.wishMode==='object'){request.objectName=view.prompt(ST.wishObject,'');request.valueGp=advancedNumber(ST.wishValue,1);request.dimensionsFt=[0,1,2].map(()=>advancedNumber(ST.wishDimension,5));request.nonmagical=request.groundConfirmed=view.confirm(ST.wishGround);if(!request.objectName?.trim()||request.valueGp===null||request.dimensionsFt.includes(null)||!request.groundConfirmed)return false;}
    if(request.wishMode==='custom'){request.description=view.prompt(ST.wishDescription,'');request.adjudication=view.prompt(ST.wishAdjudication,'');request.dmApproved=view.confirm(ST.wishApproved);if(!request.description?.trim()||!request.adjudication?.trim()||!request.dmApproved)return false;}
    if(request.wishMode==='reroll'){const kinds=['attack','save','check'],raw=view.prompt(ST.projectionChoose(kinds.map(k=>ST.arcanaRollKinds[k])),'1');if(raw===null||!kinds[Number(raw)-1])return false;const age=advancedNumber(ST.wishRollAge,0);request.recentRoll={kind:kinds[Number(raw)-1],face:advancedNumber(ST.arcanaFace,10),modifier:advancedNumber(ST.arcanaModifier,0),dc:advancedNumber(ST.arcanaDC,10),at:request.now-age*.1};if(age===null||Object.values(request.recentRoll).includes(null))return false;request.advantage=view.confirm(ST.wishAdvantage);request.disadvantage=view.confirm(ST.wishDisadvantage);}
    return true;
   }
   function runArcana(g,mode,metamagic){
    const def=M.spellDefinition(g.id,g.origin),kind=def.arcana.kind;if(def.automatic_long_cast&&(state.creatureTurns||!view.confirm(ST.longCastComplete(def.automatic_long_cast))))return;
    const request={id:sessionId+':arcana:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode.level,innate:mode.innate,metamagic,now:readMinute(),targetId:target.value||'player',targetConfirmed:true,castingCompleted:!!def.automatic_long_cast,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked,costlyMaterial:sceneCost.checked,consumedMaterial:sceneCost.checked}};
    if(kind==='wish'&&!configureWish(request))return;
    if(kind==='jar'&&g.origin!=='wish'){request.anchorId=arcanaAnchor();request.containerConfirmed=view.confirm(ST.jarContainer);if(!request.anchorId||!request.containerConfirmed)return;}
    if(['counter','barbs','cage'].includes(kind)){request.triggerConfirmed=view.confirm(ST.arcanaTrigger[kind]);if(!request.triggerConfirmed)return;}
    if(kind==='counter'){request.observedLevel=advancedNumber(ST.arcanaSpellLevel,3);request.castingVisible=view.confirm(ST.arcanaCastingVisible);if(request.observedLevel===null||!request.castingVisible)return;}
    if(kind==='barbs'){const modes=['attack','check','save'],raw=view.prompt(ST.projectionChoose(modes.map(k=>ST.arcanaRollKinds[k])),'1');if(raw===null||!modes[Number(raw)-1])return;request.observedRoll={kind:modes[Number(raw)-1],face:advancedNumber(ST.arcanaFace,15),modifier:advancedNumber(ST.arcanaModifier,0),dc:advancedNumber(ST.arcanaDC,10),success:true};const ids=['player',...mapIds()].filter(id=>id!==request.targetId),who=view.prompt(ST.projectionChoose(ids.map(name)),'1');if(who===null)return;request.beneficiary=ids[Number(who)-1];if(!request.beneficiary)return;}
    if(['cage','clone','contingency','prison'].includes(kind)&&!(kind==='clone'&&g.origin==='wish')){request.anchorId=arcanaAnchor();if(!request.anchorId)return;}
    if(kind==='cage'){request.deathConfirmed=view.confirm(ST.arcanaDeath);request.cageConfirmed=view.confirm(ST.arcanaCage);if(!request.deathConfirmed||!request.cageConfirmed)return;}
    if(kind==='clone'&&g.origin==='wish'){request.fleshConfirmed=request.vesselConfirmed=request.soulWilling=true;}
    if(kind==='clone'&&g.origin!=='wish'){request.fleshConfirmed=view.confirm(ST.arcanaFlesh);request.vesselConfirmed=view.confirm(ST.arcanaVessel);request.soulWilling=view.confirm(ST.arcanaSoulWilling);request.younger=view.confirm(ST.arcanaYounger);if(!request.fleshConfirmed||!request.vesselConfirmed||!request.soulWilling)return;}
    if(kind==='contingency'){const options=M.grants(state.player).filter(x=>{const d=D.spells[x.id];return d?.level>=1&&d.level<=5&&d.casting_time==='1 action'&&!d.scene_cast&&!d.area_of_effect&&!d.targeting?.excludeSelf;});const raw=view.prompt(ST.projectionChoose(options.map(x=>names[x.id]||x.id)),'1');if(raw===null)return;const choice=options[Number(raw)-1];if(!choice)return;request.storedSpell=choice.id;request.storedOrigin=choice.origin;request.storedLevel=advancedNumber(ST.arcanaStoredLevel,D.spells[choice.id].level);request.condition=view.prompt(ST.arcanaCondition,'');request.statuetteCarried=view.confirm(ST.arcanaStatuette);if(request.storedLevel===null||!request.condition?.trim()||!request.statuetteCarried)return;}
    if(['astral','veil'].includes(kind)){request.group=[...new Set(['player',...[...target.selectedOptions].map(o=>o.value).filter(Boolean)])];request.willing=view.confirm(ST.arcanaGroupConsent);request.materialPerCreature=view.confirm(kind==='astral'?ST.arcanaAstralCost(request.group.length):ST.arcanaToken);if(!request.willing||!request.materialPerCreature)return;if(kind==='veil'){request.sleepEligible=view.confirm(ST.arcanaSleep);request.destinationKnown=view.confirm(ST.arcanaKnownWorld);request.foreignToken=view.confirm(ST.arcanaToken);request.destinationWorld=view.prompt(ST.arcanaDestination,'');if(!request.sleepEligible||!request.destinationKnown||!request.foreignToken||!request.destinationWorld?.trim())return;}}
    if(kind==='prison'){const forms=['burial','chains','hedge','gem','slumber'],raw=view.prompt(ST.projectionChoose(forms.map(k=>ST.arcanaPrisons[k])),'1');if(raw===null||!forms[Number(raw)-1])return;request.prisonForm=forms[Number(raw)-1];request.targetHitDice=advancedNumber(ST.arcanaHitDice,1);if(request.targetHitDice===null)return;request.componentValueConfirmed=view.confirm(ST.arcanaPrisonCost(request.targetHitDice*500));request.releaseCondition=view.prompt(ST.arcanaReleaseCondition,'');request.conditionReasonable=view.confirm(ST.arcanaReasonable);if(!request.componentValueConfirmed||!request.releaseCondition?.trim()||!request.conditionReasonable)return;}
    if(kind==='simulacrum'){request.snowAndBodyPart=view.confirm(ST.arcanaSnow);request.presentThroughout=view.confirm(ST.arcanaPresent);if(!request.snowAndBodyPart||!request.presentThroughout)return;}
    if(kind==='prism'){const raw=view.prompt(ST.projectionChoose([ST.arcanaWall,ST.arcanaSphere]),'1');if(!['1','2'].includes(raw))return;request.shape=raw==='1'?'wall':'sphere';request.sizeFt=advancedNumber(ST.arcanaSize,request.shape==='wall'?90:30);request.heightFt=request.shape==='wall'?advancedNumber(ST.arcanaHeight,30):30;if(request.sizeFt===null||request.heightFt===null)return;const ids=['player',...mapIds()],ex=view.prompt(ST.arcanaExempt(ids.map(name)),'1');if(ex===null)return;request.allowed=ex.trim()?ex.split(',').map(x=>ids[Number(x.trim())-1]):['player'];}
    const finish=()=>{const n=M.castSceneMagic(state,request,{world:zoneWorld,random,dm:true,chooseWishReroll:info=>view.confirm(ST.wishOriginal(info))});commitCreature(n);sceneTiming(n);return n.lastSpell.countered?ST.arcanaCountered:n.lastSpell.scene.mode==='counter'?n.lastSpell.scene.success?ST.arcanaCountered:ST.arcanaCounterFailed:n.lastSpell.scene.mode==='barbs'?ST.arcanaRollResult(n.lastSpell.scene.total,n.lastSpell.scene.success):ST.advancedDone;};
    if(kind==='prism'){let origin;const pick=()=>{closeFeyPicker?.();closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{try{if(!origin){origin=to;request.point=to;if(request.shape==='sphere'){request.direction={...to,x:to.x+1};result.textContent=finish();return null;}pick();return null;}request.direction=to;result.textContent=finish();return null;}catch{return ST.taskInvalid;}},{title:origin?ST.arcanaOrientation:ST.area,prompt:ST.utilityPlace,cancelLabel:ST.cancelLight,quickDistances:[5,30,60]});};pick();return null;}
    if(kind==='wish'&&request.wishMode==='object')return advancedPick(request,finish);
    if(['veil','simulacrum'].includes(kind))return advancedPick(request,finish);return finish();
   }
   function runArcanaControl(e){
    const t=e.taskEffect,id=['prism','astral','veil'].includes(t.kind)?target.value||'player':'player',actions=M.arcanaActions(state,e,id);if(!actions.length)return ST.taskInvalid;const raw=actions.length===1?'1':view.prompt(ST.projectionChoose(actions.map(k=>ST.arcanaActions[k])),'1');if(raw===null)return;const kind=actions[Number(raw)-1];if(!kind)return;const request={revision:state.revision,effectId:e.id,actorId:id,targetId:target.value,kind,now:readMinute(),confirmed:true};
    if(kind==='light-day'){request.lightActivityCompleted=view.confirm(ST.wishLightDay);if(!request.lightActivityCompleted)return;}
    if(kind==='transfer'){request.soulFree=view.confirm(ST.arcanaSoulFree);request.soulWilling=view.confirm(ST.arcanaSoulWilling);if(!request.soulFree||!request.soulWilling)return;}
    if(kind==='trigger'){request.triggerSatisfied=view.confirm(ST.arcanaTriggerSatisfied(e.taskEffect.data.condition));if(!request.triggerSatisfied)return;}
    if(kind==='question'){request.question=view.prompt(ST.arcanaQuestion,'');request.answer=view.prompt(ST.arcanaAnswer,'');if(!request.question?.trim()||!request.answer?.trim())return;}
    if(kind==='view'){request.familiarLocation=view.confirm(ST.arcanaFamiliarLocation);if(!request.familiarLocation)return;}
    if(kind==='return-all'){request.actorId='player';delete request.targetId;}else if(t.kind==='astral')request.targetId=id;
    if(kind==='sever'){request.specificCordEffect=view.confirm(ST.arcanaSever);if(!request.specificCordEffect)return;}
    if(kind==='body-damage'){request.damage=advancedNumber(ST.damage,1);if(request.damage===null)return;}
    if(kind==='materialize'){request.destinationPlane=view.prompt(ST.transitPlane,'');if(!request.destinationPlane?.trim())return;}
    if(kind==='travel'){request.destinationConfirmed=view.confirm(ST.arcanaTravelConfirmed);if(!request.destinationConfirmed)return;}
    if(kind==='release-condition'){request.conditionSatisfied=view.confirm(ST.arcanaTriggerSatisfied(t.data.condition));if(!request.conditionSatisfied)return;}
    if(kind==='dispel'){request.dispelLevel=advancedNumber(ST.arcanaDispelLevel,9);if(request.dispelLevel===null)return;}
    if(kind==='repair'){request.hp=advancedNumber(ST.arcanaRepairHP,1);request.laboratory=view.confirm(ST.arcanaLaboratory);if(request.hp===null||!request.laboratory)return;}
    if(kind==='cross'){request.reachesWall=view.confirm(ST.arcanaReaches);if(!request.reachesWall)return;}
    if(kind==='layer'){const index=t.data.layers.findIndex(Boolean),methods=['cold','wind','force','passwall','fire','daylight','dispel'];request.method=methods[index];if(!view.confirm(ST.arcanaLayerConfirmed(index)))return;if([0,2,4].includes(index)){request.damage=advancedNumber(ST.damage,[25,0,60,0,25][index]);if(request.damage===null)return;}else request.effectLevel=advancedNumber(ST.arcanaSpellLevel,index===3?5:3);}
    const finish=()=>{const n=M.arcanaAction(state,request,{world:zoneWorld,random});commitCreature(n);if(!n.creatureTurns&&['possess','to-container','return-body','heal','borrow','view','question','return','return-all'].includes(kind))time?.action();return n.lastTask.events.find(x=>x.answer)?.answer||ST.advancedDone;};
    if(['view','materialize'].includes(kind))return advancedPick(request,finish);return finish();
   }

   function advancedNumber(text,value){const raw=view.prompt(text,String(value));return raw===null||!raw.trim()?null:Number(raw);}
   function advancedWeaponChoice(){const ws=state.player.attacks.filter(w=>w.id!=='unarmed'&&!w.natural&&!w.spellAttack);const raw=view.prompt(ST.projectionChoose(ws.map(w=>w.name)),'1');return raw===null?null:ws[Number(raw)-1]?.id;}
   function advancedPick(request,finish,{count=1,pillars=false}={}){const points=[];const pick=()=>{closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{try{if(points.length+1<count){points.push(to);pick();return null;}request.point=to;if(pillars)request.pillars=[...points,to].map(point=>({point,heightFt:request.heightFt,pin:request.pin}));result.textContent=finish();return null;}catch{return ST.taskInvalid;}},{title:ST.area,prompt:ST.utilityPlace,cancelLabel:ST.cancelLight,quickDistances:[5,30,60,120]});};pick();return null;}
   function runAdvanced(g,mode,metamagic){
    const def=M.spellDefinition(g.id,g.origin),kind=def.advanced.kind;if(def.automatic_long_cast&&(state.creatureTurns||!view.confirm(ST.longCastComplete(def.automatic_long_cast))))return;const request={id:sessionId+':advanced:'+(++sequence),revision:state.revision,actorId:'player',spellId:g.id,origin:g.origin,slotLevel:mode.level,innate:mode.innate,ritual:mode.ritual===true,metamagic,now:readMinute(),targetId:target.value||'player',targetConfirmed:true,castingCompleted:!!def.automatic_long_cast,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked,costlyMaterial:sceneCost.checked,consumedMaterial:sceneCost.checked}};
    if(['booming','green','arrow','quiver'].includes(kind)){request.weaponId=advancedWeaponChoice();if(!request.weaponId)return;if(['booming','green'].includes(kind)){request.weaponWorthConfirmed=view.confirm(ST.advancedWeaponWorth);if(!request.weaponWorthConfirmed)return;}if(kind==='quiver'){request.quiverHasAmmo=view.confirm(ST.advancedQuiver);if(!request.quiverHasAmmo)return;}if(kind==='green'&&view.confirm(ST.advancedSecondary)){const ids=['player',...mapIds()].filter(id=>id!==request.targetId);const raw=view.prompt(ST.projectionChoose(ids.map(name)),'1');if(raw===null)return;request.secondaryTarget=ids[Number(raw)-1];if(!request.secondaryTarget)return;}}
    if(kind==='breath'){request.willing=view.confirm(ST.connectionWilling(name(request.targetId)));request.hasMouth=view.confirm(ST.advancedMouth);const types=['acid','cold','fire','lightning','poison'],raw=view.prompt(ST.projectionChoose(types.map(k=>ST.effectChoices[k])),'3');if(raw===null)return;request.damageType=types[Number(raw)-1];if(!request.damageType||!request.willing||!request.hasMouth)return;}
    if(kind==='ceremony'){const modes=['atonement','water','age','dedication','funeral','wedding'],raw=view.prompt(ST.projectionChoose(modes.map(k=>ST.advancedCeremonies[k])),'1');if(raw===null)return;request.ceremony=modes[Number(raw)-1];if(!request.ceremony)return;if(request.ceremony==='atonement'){request.originalAlignment=view.prompt(ST.advancedAlignment,'');if(!request.originalAlignment?.trim())return;}request.ceremonyTargets=[request.targetId];if(request.ceremony==='wedding'){const ids=['player',...mapIds()],raw=view.prompt(ST.advancedParticipants(ids.map(name)),'1,2');if(raw===null)return;request.ceremonyTargets=raw.split(',').map(x=>ids[Number(x.trim())-1]);}request.willing=view.confirm(ST.advancedConsent);request.eligible=view.confirm(ST.advancedEligible[request.ceremony]);if(!request.willing||!request.eligible)return;}
    if(kind==='pillars'||kind==='fortress'){request.groundConfirmed=view.confirm(ST.advancedGround);if(!request.groundConfirmed)return;if(kind==='fortress'){request.spaceConfirmed=view.confirm(ST.advancedFortress);if(!request.spaceConfirmed)return;}else {request.heightFt=advancedNumber(ST.advancedPillarHeight,30);if(request.heightFt===null)return;request.pin=view.confirm(ST.advancedCeiling);}}
    if(kind==='affinity'){const raw=view.prompt(ST.projectionChoose([ST.advancedAntipathy,ST.advancedSympathy]),'1');if(raw===null||!['1','2'].includes(raw))return;request.affinity=raw==='1'?'antipathy':'sympathy';request.creatureKind=view.prompt(ST.advancedCreatureKind,'');if(!request.creatureKind?.trim())return;request.cubeFt=advancedNumber(ST.advancedCube,200);if(request.cubeFt===null)return;request.targetId=null;}
    const finish=()=>{const n=M.castSceneMagic(state,request,{world:zoneWorld,random,dm:true}),move=n.lastSpell.moves?.find(m=>m.id==='player'),undo=move?teleportWorld.move(move.to):null;try{commitCreature(n);}catch(err){undo?.();throw err;}sceneTiming(n);return n.lastSpell.delayed?delayText(n.lastSpell.delayed):ST.advancedDone;};
    if(kind==='pillars'){const count=advancedNumber(ST.advancedPillarCount(6+2*(mode.level-6)),1);if(!Number.isInteger(count)||count<1||count>6+2*(mode.level-6))return;return advancedPick(request,finish,{count,pillars:true});}
    if(['bead','fortress','affinity'].includes(kind))return advancedPick(request,finish);return finish();
   }
   function runAdvancedControl(e){
    const t=e.taskEffect,id=['breath','pillars','affinity','bead'].includes(t.kind)?target.value||'player':'player',actions=M.advancedActions(state,e,id);if(!actions.length)return ST.taskInvalid;const raw=actions.length===1?'1':view.prompt(ST.projectionChoose(actions.map(k=>ST.advancedActions[k])),'1');if(raw===null)return;const kind=actions[Number(raw)-1];if(!kind)return;
    const request={effectId:e.id,revision:state.revision,actorId:id,targetId:target.value,kind,confirmed:true,now:readMinute()};
    if(kind==='breathe'){request.hasMouth=view.confirm(ST.advancedMouth);if(!request.hasMouth)return;}
    if(kind==='volley'){request.quiverHeld=view.confirm(ST.advancedQuiverHeld);if(!request.quiverHeld)return;const ids=['player',...mapIds()].filter(x=>x!=='player'),raw=view.prompt(ST.advancedVolley(ids.map(name)),'1,1');if(raw===null)return;request.attackTargets=raw.split(',').map(x=>ids[Number(x.trim())-1]);}
    if(['damage-pillar','clear'].includes(kind)){const n=advancedNumber(ST.advancedPillarIndex,1);if(n===null)return;request.pillarIndex=n-1;if(kind==='damage-pillar'){request.damage=advancedNumber(ST.damage,1);request.damageConfirmed=view.confirm(ST.advancedDamage);if(!request.damageConfirmed||request.damage===null)return;}else {request.clearingCompleted=view.confirm(ST.advancedClear);if(!request.clearingCompleted)return;}}
    if(kind==='escape'){const raw=view.prompt(ST.projectionChoose([ST.effectChoices.str,ST.effectChoices.dex]),'1');if(!['1','2'].includes(raw))return;request.ability=raw==='1'?'str':'dex';}
    const finish=()=>{const n=M.advancedAction(state,request,{world:zoneWorld,random}),move=n.lastTask.moves?.find(m=>m.id==='player'),undo=move?teleportWorld.move(move.to):null;try{commitCreature(n);}catch(err){undo?.();throw err;}if(!n.creatureTurns&&['breathe','shoot','volley','escape'].includes(kind))time?.action();return ST.advancedDone;};
    if(['breathe','touch'].includes(kind))return advancedPick(request,finish);return finish();
   }

   function chooseTransitPlant(preferred){const rows=(state.sceneMagic||[]).filter(p=>M.utilityObject(state,'prop:'+p.id,readMinute())&&p.object?.material==='plant'&&p.object.sizeFt>=10&&p.object.living!==false);if(preferred&&rows.some(p=>'prop:'+p.id===preferred))return preferred;if(!rows.length)return null;const raw=view.prompt(ST.projectionChoose(rows.map(p=>p.object.label||p.object.plantSpecies||ST.transitPlant)),'1');if(raw===null)return null;return rows[Number(raw)-1]?'prop:'+rows[Number(raw)-1].id:null;}
   const taskControl=button(ST.taskControl,()=>{
    const g=selected(),rows=M.taskEffects(state,readMinute(),g?.id);if(!g||!rows.length)return ST.taskInvalid;
    const e=rows.length===1?rows[0]:rows[Number(view.prompt(ST.projectionChoose(rows.map(x=>name(x.taskEffect.targetId||x.taskEffect.anchor||'player'))),'1'))-1];if(!e)return;
    const t=e.taskEffect;if(t.mode==='arcana')return runArcanaControl(e);if(t.mode==='advanced')return runAdvancedControl(e);const inside=(target.value==='player'?state.player:state.actors[target.value])?.scenePocket===e.id;
    const actions=M.transitActions(state,e,target.value||'player')??M.journeyActions(state,e,target.value||'player',readMinute())??({messenger:['deliver'],thoughts:['focus','probe','search','escape'],dream:[t.contact?'wake':'contact','dismiss'],strand:['read'],path:['direction'],summons:['recall'],chest:[t.hidden?'recall':'hide','dismiss'],passage:['cross','dismiss'],pocket:inside?['exit','rope']:['enter']}[t.mode]||[]);
    const kind=actions.length===1?actions[0]:actions[Number(view.prompt(ST.projectionChoose(actions.map(k=>t.mode==='transit'?ST.transitActions[k]:t.mode==='journey'?({body:ST.journeyBody,cloud:ST.journeyCloud,altitude:ST.journeyAltitude,land:ST.journeyLand,return:ST.journeyReturn,'phase-move':ST.journeyMove,escape:ST.journeyEscape}[k]||ST.taskActions[k]):ST.taskActions[k])),'1'))-1];if(!kind)return;
    const request={revision:state.revision,effectId:e.id,kind,actorId:(t.mode==='transit'&&['cross','meal','resolve'].includes(kind)||t.mode==='journey'&&kind!=='dismiss')||['enter','exit','cross','rope','read','escape'].includes(kind)?target.value||'player':'player',targetId:target.value,now:readMinute(),confirmed:true};
    if(t.mode==='transit'&&kind==='stride'){request.entryObject=chooseTransitPlant(target.value);if(!request.entryObject)return;request.exitObject=chooseTransitPlant('');if(!request.exitObject)return;}
    if(t.mode==='transit'&&kind==='cross'&&t.kind==='arcane'){request.approachFront=view.confirm(ST.transitFront);if(!request.approachFront)return;}
    if(t.mode==='transit'&&kind==='resolve'){request.equivalentDestination=view.confirm(ST.transitEquivalent);if(!request.equivalentDestination)return;}
    if(t.mode==='journey'&&kind==='altitude'){const raw=view.prompt(ST.journeyHeight,String(t.altitudes[request.actorId]));if(raw===null||!raw.trim())return;request.heightFt=Number(raw);}
    if(kind==='deliver'){request.recipientMatches=view.confirm(ST.taskRecipientMatches);if(!request.recipientMatches)return;}
    if(kind==='contact'){request.asleep=view.confirm(ST.taskAsleep);if(!request.asleep)return;}
    if(t.mode==='thoughts'&&['focus','probe'].includes(kind)){request.speaksLanguage=view.confirm(ST.taskSpeaks);if(!request.speaksLanguage)return;request.description=view.prompt(ST.taskDescription,'');if(!request.description?.trim())return;}
    if(t.mode==='thoughts'&&kind==='search')request.speakingTargets=['player',...mapIds()].filter(id=>id!=='player'&&view.confirm(name(id)+' · '+ST.taskSpeaks));
    if(kind==='read'){request.touch=view.confirm(ST.taskTouch);if(!request.touch)return;}
    if(t.mode==='chest'){request.replicaPresent=view.confirm(ST.taskReplica);if(!request.replicaPresent)return;}
    if(t.mode==='summons'){request.gemPresent=view.confirm(ST.taskGem);if(!request.gemPresent)return;const p=M.propAt(state,t.anchor);if(p?.object?.carried||p?.sceneStorage){request.holder=view.prompt(ST.taskHolder,'');request.location=view.prompt(ST.taskLocation,'');if(!request.holder?.trim()||!request.location?.trim())return;}}
    const finish=()=>{const n=(t.mode==='transit'?M.transitAction:t.mode==='journey'?M.journeyAction:M.taskAction)(state,request,{world:zoneWorld,random}),out=n.lastTask,move=out.moves?.find(m=>m.id==='player');let undo=null;
    try{if(move&&move.kind!=='phase')undo=teleportWorld.move(move.to);if(out.moves?.length)motion?.resetStraight(n);commitCreature(n);}catch(error){undo?.();throw error;}
    if(!n.creatureTurns&&['focus','probe','search','escape','read','recall','hide'].includes(kind))time?.action();
    return out.mode==='transit'?(out.open!==undefined?out.open?ST.transitOpen:ST.transitClosed:out.meals!==undefined?ST.transitMeals(out.meals):ST.transitComplete):out.mode==='journey'?(out.fall?out.fall.safe?ST.journeySafe:ST.journeyDamage(out.fall.damage):out.until?ST.journeyTransition:out.heightFt!==undefined?ST.journeyHeight+': '+out.heightFt:kind==='escape'?out.success?ST.journeyEscaped:ST.journeyTrapped:ST.taskDone):out.description||out.detected?.map(name).join(' · ')||(out.distanceFt!==undefined?ST.locateBearing(out.bearing,0)+ST.surveyDistance(out.distanceFt):out.lost?ST.taskLost:out.saved?ST.taskSaved:out.success?ST.taskReadingLost:out.holder?out.holder+' · '+out.location:out.recalled?ST.taskRecalled:out.hidden?ST.taskHidden:out.ropeUp!==undefined?out.ropeUp?ST.taskRopeUp:ST.taskRopeDown:kind==='enter'?ST.taskPocketIn:kind==='exit'?ST.taskPocketOut:ST.taskDone);};
    if(t.mode==='transit'&&kind==='resolve'){closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{try{request.point=to;result.textContent=finish();return null;}catch{return ST.taskInvalid;}},{title:ST.transitExit,prompt:ST.utilityPlace,cancelLabel:ST.cancelLight,quickDistances:[5,30,60]});return null;}
    if(t.mode==='journey'&&['return','phase-move'].includes(kind)){closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,()=>t.origins[request.actorId],to=>{try{request.point=to;result.textContent=finish();return null;}catch{return ST.taskInvalid;}},{title:ST.journeyReturn,prompt:ST.utilityPlace,cancelLabel:ST.cancelLight,quickDistances:[5,10,30]});return null;}return finish();
   });
   const utilityControl=button(ST.utilityControl,()=>{const g=selected(),rule=D.spells[g?.id]?.utility,rows=M.utilityEffects(state,readMinute(),g?.id).filter(e=>!e.utilityEffect.crafted);if(!rule||!rows.length)return ST.utilityInvalid;
    const e=rows.length===1?rows[0]:rows[Number(view.prompt(ST.projectionChoose(rows.map(x=>ST.utilityResource(x.utilityEffect.resource)||names[x.name]||x.name)),'1'))-1];if(!e)return;
    const actions=rule.mode==='supply'?['consume']:rule.mode==='lock'?['password']:['hand','servant'].includes(rule.mode)?['move','load','unload','use','dismiss']:rule.mode==='disk'?['load','unload']:rule.mode==='weather'?['alter']:rule.mode==='material'&&!e.utilityEffect.crafted?[...(rule.repeat?['alter']:[]),'dismiss']:[];if(!actions.length)return;
    const kind=actions.length===1?actions[0]:actions[Number(view.prompt(ST.projectionChoose(actions.map(x=>ST.utilityActions[x])),'1'))-1];if(!kind)return;
    const request={revision:state.revision,effectId:e.id,actorId:'player',now:readMinute(),targetId:target.value,kind,confirmed:true};
    if(kind==='consume'&&state.actors[target.value]?.hp>0)request.actorId=target.value;
    if(kind==='consume'&&e.utilityEffect.resource!=='berries'){const raw=view.prompt(ST.utilityConsume(e.utilityEffect.remaining),String(Math.min(1,e.utilityEffect.remaining)));if(raw===null)return;request.amount=Number(raw);}
    if(kind==='alter'&&rule.mode==='weather'){request.outdoors=view.confirm(ST.weatherOutdoors);if(!request.outdoors)return;request.weatherDesired=weatherStages(M.weatherState(state,readMinute())?.stages);if(!request.weatherDesired)return;}
    if(kind==='alter'&&rule.mode==='material'){const ops=Object.keys(rule.operations),raw=view.prompt(ST.projectionChoose(ops.map(k=>ST.materialOps[k])),'1');if(raw===null)return;request.operation=ops[Number(raw)-1];const op=rule.operations[request.operation];if(!op)return;if(rule.sameAnchor)request.targetId=e.utilityEffect.anchor;if(op.textKey){request.description=view.prompt(ST.materialDescription,'');if(!request.description?.trim())return;}}
    if(kind==='password'){const raw=view.prompt(ST.utilityPassword,'');if(raw===null)return;request.password=raw;}
    if(kind==='use'){const doors=teleportWorld.handDoors?.(e.point)||[];if(!doors.length)return ST.utilityInvalid;const raw=view.prompt(ST.projectionChoose(doors.map(x=>x.label)),'1');if(raw===null)return;const door=doors[Number(raw)-1];if(!door)return;const n=M.utilityAction(state,request,{world:zoneWorld});if(!teleportWorld.handDoor?.(e.point,door.id))return ST.utilityInvalid;commitCreature(n);if(!n.creatureTurns)time?.action();return ST.utilityDone;}
    const finish=()=>{const n=M.utilityAction(state,request,{world:zoneWorld,random});commitCreature(n);if(!n.creatureTurns&&(['hand','servant','material','weather'].includes(rule.mode)||e.utilityEffect.resource==='berries'))time?.action();return ST.utilityActionResult(n.lastUtility);};
    if(kind!=='move'&&!(kind==='alter'&&rule.operations?.[request.operation]?.moveFt))return finish();closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,()=>e.point,to=>{try{request.point=to;result.textContent=finish();return null;}catch{return ST.utilityInvalid;}},{title:ST.utilityPlace,prompt:ST.utilityPlace,cancelLabel:ST.cancelLight,quickDistances:[5,10,30]});return null;
   });
   const projectionControl=button(ST.projectionControl,()=>{
    const g=selected(),rule=D.spells[g?.id]?.projection,rows=M.projections(state,readMinute(),g?.id);if(!rule||!rows.length)return ST.projectionInvalid;
    const e=rows.length===1?rows[0]:rows[Number(view.prompt(ST.projectionChoose(rows.map(x=>name(x.targetId==='prop'?'prop:'+x.id:x.targetId))),'1'))-1];if(!e)return;
    const actions=[...(rule.move?['move']:[]),...(rule.examine||rule.trueSight?['examine']:[]),...(rule.trigger?['trigger']:[]),...(rule.read||rule.readSky?['read']:[]),...(rule.damageEnds?['damage']:[]),...(rule.veilTarget&&e.projection.releaseCondition?['release']:[]),...(rule.borrow?[...(e.projection.borrowing?['observe']:[]),...(rule.sensor&&!rule.switchSense?[]:['sense'])]:[])],kind=actions.length===1?actions[0]:actions[Number(view.prompt(ST.projectionChoose(actions.map(x=>ST.projectionActions[x])),'1'))-1];if(!kind)return;
    const request={revision:state.revision,effectId:e.id,actorId:'player',now:readMinute(),kind,confirmed:true};
    if(['examine','trigger','read'].includes(kind)&&!rule.readSky){const ids=['player',...mapIds()],raw=view.prompt(ST.projectionChoose(ids.map(name)),'2');if(raw===null)return;request.actorId=ids[Number(raw)-1];if(!request.actorId)return;if(kind==='examine')request.touched=rule.touchReveals&&view.confirm(ST.projectionTouch);if(kind==='trigger'){request.triggerMatched=view.confirm(e.projection.trigger);if(!request.triggerMatched)return;const raw=view.prompt(ST.projectionPlayback(rule.playMinutes),String(rule.playMinutes));if(raw===null)return;request.durationMinutes=Number(raw);if(!(request.durationMinutes>0)||request.durationMinutes>rule.playMinutes)return ST.projectionInvalid;}if(kind==='read')request.trueSight=view.confirm(ST.projectionTrueSight);}
    if(kind==='release'){request.triggerMatched=view.confirm(e.projection.releaseCondition);if(!request.triggerMatched)return;}
    if(kind==='damage'){request.damage=Number(view.prompt(ST.projectionDamage,'1'));if(!(request.damage>0))return;}
    if(kind==='sense'){if(rule.switchSense)request.sense=rule.senses.find(x=>x!==e.projection.sense);else request.enable=!e.projection.borrowing;}
    const finish=()=>{const n=M.projectionAction(state,request,{world:zoneWorld,random});commitCreature(n);if(!n.creatureTurns&&['move','sense','examine'].includes(kind)&&!request.touched)time?.action();const out=n.lastProjection;return out.rows?out.rows.length?out.rows.map(x=>ST.sensorResult(name(x.targetId),x.seen,x.heard)).join(' · '):ST.sensorEmpty:out.description??(kind==='examine'?(out.success?ST.projectionRevealed:ST.projectionNotRevealed):ST.projectionDone);};
    if(kind!=='move')return finish();if(rule.mode!=='lights'&&!rule.selfDescription&&e.projection.sense==='multisensory'){const description=view.prompt(ST.projectionMovement,e.projection.description);if(description===null)return;if(description.trim())request.description=description;}const points=[],count=rule.mode==='lights'?e.projection.points.length:1,pick=()=>{closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{try{if(points.length+1<count){points.push(to);pick();return null;}request.points=[...points,to];request.point=to;result.textContent=finish();return null;}catch{return ST.projectionInvalid;}},{title:ST.projectionPoint,prompt:ST.projectionPoint,cancelLabel:ST.cancelLight,quickDistances:[5,30,60]});};pick();return null;
   });
   const resolveInfluence=button(ST.influenceResolve,()=>{const id=target.value||Array.from(target.options).find(o=>o.selected&&o.value)?.value,g=selected(),rule=D.spells[g?.id]?.influence;if(!rule)return ST.influenceInvalid;let kind=rule.suggestion?'complete':rule.geas?(view.confirm(ST.influenceViolate)?'violate':view.confirm(ST.influenceDismiss)?'dismiss':null):null;if(!kind||!view.confirm(ST.influenceConfirm))return;const n=M.influenceAction(state,{revision:state.revision,targetId:id,spellId:g.id,now:readMinute(),kind,confirmed:true},{random});commitCreature(n);if(kind==='dismiss'&&!n.creatureTurns)time?.action();return kind==='violate'?ST.influenceDamage(n.lastInfluence.damage):ST.influenceEnded;});
   const communicate=button(ST.communicationAction,()=>{const id=target.value;if(!state.actors[id]?.hp)return ST.communicationInvalid;const now=readMinute(),to=coords(id),from=player(),link=M.connectionActive(state,'player','telepathy',now),remoteLink=!to&&(link?.members.includes(id)||M.connectionActive(state,'player','telepathic-bond',now)?.members.includes(id)),samePlane=!remoteLink||view.confirm(ST.samePlane);if(!samePlane&&link?.members.includes(id)){commitCreature(M.endSeparatedTelepathy(state,{revision:state.revision,targetId:id,now,confirmed:true}));return ST.communicationInvalid;}const telepathy=M.communication(state,{speakerId:'player',listenerId:id,mode:'telepathy',now,samePlane,world:zoneWorld}),heard=!!to&&(zoneWorld.canHear?.(from,to)??(participants.distance(from,to)<=30&&zoneWorld.canAffect(from,to)));const language=telepathy?'':view.prompt(ST.communicationLanguage,'common');if(language===null)return;const outgoing=telepathy||M.communication(state,{speakerId:'player',listenerId:id,language,mode:'speech',now,heard}),incoming=telepathy||M.communication(state,{speakerId:id,listenerId:'player',language,mode:'speech',now,heard});if(!incoming&&!outgoing)return ST.communicationInvalid;const msg=outgoing?view.prompt(ST.communicationSay,''):'';if(msg===null)return;const reply=incoming?view.prompt(ST.communicationReply,''):'';if(reply===null)return;return incoming?name(id)+': '+reply:ST.communicationSent;});
   const aura=flag=>{
    const p=player();
    const context=e=>{
     const to=e.point||coords(e.targetId);if(!to)return null;
     const distance=participants.distance(p,to);if(distance>30+1e-8)return null;
     const visible=e.targetId==='player'||teleportWorld.canSee(p,to)&&!combat.invisible(mapActor(e.targetId));
     const blocked=!visible&&!participantMap?.canReach(p,to)&&view.confirm('DM: ¿hay una barrera que bloquee Detectar magia hacia «'+(names[e.name]||e.name)+'»? 1 ft de piedra, 1 pulgada de metal común, lámina de plomo o 3 ft de madera/tierra.');
     return {distance,visible,barriers:blocked?[{material:'lead',inches:.01}]:[]};
    };
    let detected=M.senseSceneMagic(state,{now:readMinute(),aura:flag,context});
    if(!flag)return detected?'Sientes magia a 30 ft o menos. Aún no sabes dónde.':'No sientes magia a 30 ft o menos.';
    if(state.creatureTurns&&!bestiary.ownActionAvailable(state,'player'))return 'Leer auras requiere tu acción.';
    const n=JSON.parse(JSON.stringify(state));n.revision++;
    if(n.creatureTurns)n.creatureTurns.actionsUsed=[...(n.creatureTurns.actionsUsed||[]),'player'];
    commitCreature(n);if(!n.creatureTurns)time?.action();
    return detected.length?detected.map(e=>name(e.targetId)+': '+(e.school?schools[e.school]||e.school:'aura de escuela desconocida')).join(' / '):'No ves auras de criaturas u objetos visibles en alcance.';
   };
   const register=button('Registrar fuente mágica (DM)',()=>{
    const id=target.value;if(!coords(id)||M.propAt(state,id))return 'Selecciona un participante. Usa Colocar objeto para un objeto de escena.';
    const label=view.prompt('Nombre del conjuro o fuente mágica en este participante.','');if(!label?.trim())return;
    const listed=Object.entries(names).find(([,val])=>val.toLocaleLowerCase('es')===label.trim().toLocaleLowerCase('es'));
    const known=listed&&D.spells[listed[0]];
    const raw=view.prompt('Nivel de conjuro de 0 a 9, incluyendo espacio superior. Deja vacío si no es un conjuro.',''+(known?.level??''));if(raw===null)return;
    const school=known?.school||null;
    commitCreature(M.recordSceneMagic(state,{id:sessionId+':magic-reg:'+(++sequence),name:known?.id||label.trim().slice(0,80),targetId:id,level:raw.trim()?Number(raw):null,school},true));
    return 'Fuente registrada por el DM. Todavía no la has detectado.';
   });
   const prop=button('Colocar objeto (DM)',()=>{
    const label=view.prompt('Nombre del objeto de escena (no se agrega al inventario).','');if(!label?.trim())return;
    const magical=view.confirm('¿El objeto tiene un aura mágica?');
    const raw=magical?view.prompt('Nivel de conjuro activo, 0 a 9. Vacío si es un rasgo inherente.',''):'';
    if(raw===null||raw.trim()&&(!Number.isInteger(Number(raw))||Number(raw)<0||Number(raw)>9))return 'Elige un nivel de conjuro de 0 a 9.';
    closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
    closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{
     if(!teleportWorld.canSee(player(),to))return 'Elige un punto visible del piso actual.';
     const id=sessionId+':magic-prop:'+(++sequence);
     commitCreature(M.recordSceneMagic(state,{id,name:label.trim().slice(0,80),targetId:'prop',point:to,mundane:!magical,level:raw.trim()?Number(raw):null},true));
     target.value='prop:'+id;result.textContent='Objeto registrado en el piso. Selecciónalo para usar un conjuro.';return null;
    },{title:'Colocar objeto en la escena',prompt:'Selecciona una casilla del mapa.',cancelLabel:'Cancelar colocación',quickDistances:[5,25,30]});
    return null;
   });
   const raise=button('Cambiar altura de Levitar',()=>{
    const id=target.value,v=M.liftInfo(state,id,readMinute());if(!v)return 'El blanco no está levitando.';
    const raw=view.prompt('Cambio de −20 a +20 ft. El DM confirma el techo y la posición.','');if(raw===null||!raw.trim())return;
    const next=M.shiftLift(state,{id,now:readMinute(),delta:Number(raw),confirmed:true,moveLeft:motion?.budget(state).left??combat.movementSpeed(state.player)});commitCreature(next);
    return 'Altura actual: '+M.liftInfo(next,id,readMinute()).feet+' ft.';
   });
   const hold=button('Confirmar apoyo fijo (DM)',()=>{
    const id=target.value,v=M.liftInfo(state,id,readMinute());if(!v)return 'El blanco no está levitando.';
    if(!view.confirm('¿Puede el blanco empujarse o tirar de una superficie fija a su alcance? El DM vela por esa distancia durante el desplazamiento.'))return;
    levitationSupport={id,feet:v.feet,expiry:v.expires,turn:state.creatureTurns?.round??null};updateHud();
    return 'Apoyo confirmado para este turno. Sólo puede moverse junto al apoyo.';
   });
   const illusion=button('Examinar ilusión (DM)',()=>{
    const id=target.value,who=mapActor(id),c=state.player.spellcasting?.concentration;
    const active=M.invocationIllusion(state.player,'silent-image',readMinute())?'silent-image':'disguise-self';
    const point=active==='silent-image'?c?.point:player(),position=who?.mapParticipant?.position;
    if(!position||!point||!teleportWorld.canSee(position,point))return 'Selecciona un observador que pueda ver la ilusión.';
    const touch=participants.distance(position,point)<=5+1e-8&&view.confirm('¿Interactúa físicamente con la ilusión? Si no, usa su acción para examinarla.');
    const r=M.examineIllusion(state,{id:active,observerId:id,now:readMinute(),touched:touch,confirmed:true},{random});commitCreature(r.state);
    return name(id)+(r.success?' descubre':' no descubre')+' la ilusión'+(touch?' por contacto.':' ('+r.total+' contra CD '+r.dc+').');
   });
   const moveImage=button('Mover Imagen silenciosa',()=>{
    if(!M.invocationIllusion(state.player,'silent-image',readMinute()))return 'No tienes una Imagen silenciosa activa.';
    closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
    closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{
     try{
      const p=player(),d=participants.distance(p,to);
      if(!participantMap.canReach(p,to))return 'Elige un punto sin cobertura total.';
      commitCreature(M.moveIllusion(state,{point:to,distance:d,confirmed:true,now:readMinute()}));if(!state.creatureTurns)time?.action();
      result.textContent='Imagen trasladada. Ajusta su aspecto para que el movimiento parezca natural.';return null;
     }catch{return 'Elige un punto a 60 ft o menos y reserva una acción.';}
    },{title:'Mover Imagen silenciosa',prompt:'Elige la posición a la que se desplaza la imagen.',cancelLabel:'Cancelar movimiento',quickDistances:[5,25,30]});return null;
   });
   const talk=button('Hablar con la bestia',()=>{
    const id=target.value,a=mapActor(id),e=state.player.invocationEffects?.['speak-with-animals'];
    if(!a||a.creatureType!=='beast'||!(e?.expires>readMinute()))return 'Usa Habla bestial y selecciona una bestia.';
    if(!view.confirm('DM: ¿la bestia y el personaje pueden oírse?'))return;
    const spoken=view.prompt('¿Qué le preguntas o dices a la bestia?','');if(!spoken?.trim())return;
    const reply=view.prompt('Respuesta del DM según lo que sabe y cómo reacciona la bestia.','');if(reply===null)return;
    const n=JSON.parse(JSON.stringify(state));const talk=n.player.invocationEffects['speak-with-animals'];talk.lastExchange={id,spoken:spoken.slice(0,240),reply:reply.slice(0,240)};n.revision++;commitCreature(n);
    return name(id)+': '+(reply||'No responde.');
   });
   const question=button('Preguntar al cadáver',()=>{
    const id=target.value,e=mapActor(id)?.warlockEffects?.['speak-with-dead'];
    if(!e||!(e.expires>readMinute())||e.asked?.length>=5)return 'No hay preguntas disponibles para este cadáver.';
    const text=view.prompt('Formula una pregunta. El cadáver sólo sabe lo que conocía en vida.','');if(!text?.trim())return;
    const answer=view.prompt('Respuesta del DM (puede ser breve, críptica o engañosa).','');if(answer===null)return;
    const r=M.communeCorpse(state,{targetId:id,now:readMinute(),question:text.slice(0,240),answer:answer.slice(0,480),confirmed:true});
    commitCreature(r.state);return (answer||'No responde')+' · Quedan '+r.left+' preguntas.';
   });
   const alter=button('Cambiar adaptación (acción)',()=>{
    const form=alterForm();if(!form)return;
    commitCreature(M.changeAlterForm(state,{now:readMinute(),...form}));if(!state.creatureTurns)time?.action();
    return form.form==='aquatic'?'Respiras bajo el agua y nadas a tu velocidad.':form.form==='weapons'?'Garras mágicas disponibles.':'Nuevo aspecto: '+form.appearance+'.';
   });
   const seeEye=button('Examinar desde el Ojo arcano',()=>{
    const eye=state.player.warlockEffects?.['arcane-eye'],id=target.value,to=coords(id);
    if(!eye||!to)return 'Selecciona un blanco para examinar.';
    const distance=participants.distance(eye.point,to);
    if(!Number.isFinite(distance)||!teleportWorld.canSee(eye.point,to)||combat.invisible(mapActor(id)))return 'El ojo no tiene visión directa del blanco.';
    return name(id)+' queda a '+Math.round(distance)+' ft del ojo. Su visión en la oscuridad llega a 30 ft. El DM confirma la iluminación.';
   });
   const moveEye=button('Mover Ojo arcano (acción)',()=>{
    const eye=state.player.warlockEffects?.['arcane-eye'];if(!eye)return 'No hay un ojo activo.';
    closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
    closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,()=>eye.point,to=>{
     try{
      const distance=participants.distance(eye.point,to),accessible=teleportWorld.canSee(eye.point,to)||view.confirm('¿Hay una ruta libre o un hueco de al menos 1 pulgada? No atraviesa materia sólida.');
      if(!accessible)return 'El camino está bloqueado.';
      commitCreature(M.moveArcaneEye(state,{now:readMinute(),point:to,distance,accessible,confirmed:true}));
      if(!state.creatureTurns)time?.action();result.textContent='Ojo trasladado.';return null;
     }catch{return 'Máximo 30 ft por acción y en el mismo piso.';}
    },{title:'Mover Ojo arcano',prompt:'Elige una posición que el ojo pueda alcanzar.',cancelLabel:'Cancelar movimiento',quickDistances:[5,25,30]});return null;
   });
   const directionNames=['norte','noreste','este','sureste','sur','suroeste','oeste','noroeste'];
   const dismissElemental=button(ST.dismissElemental,()=>{const n=M.dismissElemental(state,{targetId:target.value,now:readMinute()});commitCreature(n);if(!state.creatureTurns)time?.action();return ST.elementalDismissed;});
   const familiarSense=button(ST.familiarSense,()=>{const id=target.value,enable=!(state.player.borrowedSenses?.spellFamiliar&&state.player.borrowedSenses.targetId===id);const n=M.familiarSpellSense(state,{targetId:id,revision:state.revision,now:readMinute(),enable},{world:zoneWorld});commitCreature(n);return enable?ST.familiarSense:ST.beastSenseOff;});
   const compulsion=button('Marcar rumbo de Compulsión (acción adicional)',()=>{
    const raw=view.prompt('Número de rumbo: '+directionNames.map((x,i)=>(i+1)+' '+x).join(' · '),'1');if(raw===null)return;
    const direction=Number(raw);
    commitCreature(M.compelDirection(state,{direction,confirmed:true}));
    return 'En su próximo turno, los afectados se desplazan hacia '+directionNames[direction-1]+'.';
   });
   const walkSpell=button('Resolver desplazamiento del conjuro (DM)',()=>{
    const t=state.creatureTurns,id=t?.order[t.at],a=id==='player'?state.player:mapActor(id);
    const c=t?.warlockMotion,e=a?.warlockEffects?.compulsion;
    const direction=e?.pending?e.direction:c?.id===id&&c.kind==='random-move'?c.direction:0;
    if(!direction||!t.active)return 'No hay un movimiento impuesto por el conjuro en este turno.';
    const limit=id==='player'?motion?.budget(state).left??combat.movementSpeed(a):Math.max(0,combat.movementSpeed(a)-(t.practiceMovedFt||0));
    const d=directionNames[direction-1],from=id==='player'?player():a.mapParticipant.position;
    const raw=view.prompt('Movimiento hacia '+d+': confirma distancia segura libre, hasta '+Math.floor(limit)+' ft. 0 si no hay paso.',''+Math.floor(limit));
    if(raw===null||!raw.trim())return;
    const ft=Number(raw);if(!Number.isFinite(ft)||ft<0||ft>limit+1e-8)return 'La distancia no es válida.';
    const theta=(direction-1)*Math.PI/4,to={floor:from.floor,x:from.x+Math.sin(theta)*ft*.3048,z:from.z-Math.cos(theta)*ft*.3048};
    if(ft&&(!practiceMap.canTraverse(from,to,'walk')||mapPositionOccupied(id,to,from)))return 'Trayecto bloqueado. Reduce la distancia hasta el obstáculo.';
    let n=JSON.parse(JSON.stringify(state)),undo=null;
    if(ft){
     if(id==='player'){motion?.record(n,from,to);undo=teleportWorld.move(to);}
     else {n.actors[id].mapParticipant.position=to;n.creatureTurns.practiceMovedFt=(t.practiceMovedFt||0)+ft;}
    }
    try{
     if(e?.pending){const r=M.finishCompelledWalk(n,{id,confirmed:true,random});commitCreature(r.state);return name(id)+(r.save.success?' termina Compulsión.':' sigue bajo Compulsión.');}
     delete n.creatureTurns.warlockMotion;n.revision++;commitCreature(n);
    }catch(error){undo?.();throw error;}
    return 'Movimiento de Confusión resuelto.';
   });
   prep.onchange=target.onchange=magicTarget.onchange=controlMethod.onchange=()=>updateHud();
   box.append(el('summary',standardScene?ST.controlPanel:'Magia de dote · Escena'),
    field(standardScene?ST.controlSpell:'Conjuro de dote',prep),field(ST.controlMethod,controlMethod),field('Participante o blanco',target),field('Efecto concreto para Disipar magia',magicTarget),field('Metamagia de escena',metaSelect),
    field('Cómo lanzar Maleficio',hexMethod),field('Usar mi arma del Pacto como foco de Maleficio',hexFocus),field('Confirmo los componentes requeridos',components),field('El material o foco ya está en la mano',hand),field(ST.sceneCost,sceneCost),cast,farStep,moveHex,readout,
    button('Sentir magia',()=>aura(false)),button('Leer auras (acción)',()=>aura(true)),register,prop,raise,hold,illusion,moveImage,talk,question,alter,seeEye,moveEye,dismissElemental,familiarSense,compulsion,walkSpell,survey,linkHeal,linkSense,communicate,resolveInfluence,projectionControl,objectConfigure,utilityControl,taskControl,result);
   host.append(box);
   return {update(){
    grants=M.grants(state.player).filter(g=>M.sceneSpell(g.id,g.origin));
    const bal=capacities.balances(state.player);
    syncMapSelect(prep,grants.map(g=>({id:g.origin+'|'+g.id,label:(names[g.id]||g.id)+' · '+(g.pactRequired?(bal.find(b=>b.key===g.resourceKey)?.remaining??0)+'/1 y espacio de Pacto':g.perTarget?'1 por blanco':M.sceneResource(g.id,g.origin)?(g.origin==='class'?ST.controlClass:ST.controlSpell):g.uses==null?'a voluntad':(bal.find(b=>b.key===g.resourceKey)?.remaining??0)+'/1')})),'Elige un conjuro');
    const chosen=selected(),controlModes=M.controlCastModes(state.player,chosen,state);controlMethod.parentElement.hidden=!chosen||!M.sceneResource(chosen.id,chosen.origin);sceneCost.parentElement.hidden=!chosen||!D.spells[chosen.id]?.materialGp||!['light','survey','summon','message','consult','connection','revive','influence','projection','utility','task','journey','transit','advanced','arcana'].includes(D.spells[chosen.id]?.scene_cast);syncMapSelect(controlMethod,controlModes.map(m=>({id:m.id,label:m.ritual?ST.sceneRitual:m.id==='cantrip'||m.id==='will'?ST.sceneAtWill:m.innate?ST.controlFree:ST.controlSlot(m.level,m.remaining)})),ST.noControlResource);if(!controlMethod.value&&controlMethod.options.length>1)controlMethod.selectedIndex=1;
    const namesMeta=globalThis.FH_DND_FEAT_TEXT?.metamagics||{};
    const options=chosen?.origin==='feat:drow-high-magic'||chosen&&M.sceneResource(chosen.id,chosen.origin)?M.metamagicOptions(state.player,chosen.id).filter(o=>['extended','distant','subtle','quickened'].includes(o.id)):[];
    syncMapSelect(metaSelect,options.map(o=>({id:o.id,label:(namesMeta[o.id]||o.id)+' · '+o.cost+' pts'})),'Sin metamagia');
    metaSelect.parentElement.hidden=!options.length;
    for(const o of metaSelect.options){
     const option=options.find(x=>x.id===o.value),pending=combat.delayedSpell(state,'player');
     o.disabled=!!option&&option.remaining<option.cost&&!(pending?.metamagic===o.value&&pending.spellId===chosen.id);
    }
    const activeProjections=new Set(M.projections(state,readMinute()).map(e=>e.id)),activeUtilities=new Set(M.utilityEffects(state,readMinute()).map(e=>e.id)),props=(state.sceneMagic||[]).filter(e=>e.targetId==='prop'&&!e.sceneStorage&&(e.expires==null||e.expires>readMinute())&&(!e.projection||activeProjections.has(e.id))&&(!e.utilityEffect||activeUtilities.has(e.id))).map(e=>'prop:'+e.id);
    const tp=D.spells[selected()?.id]?.teleport,wasMultiple=target.multiple;target.multiple=['wish','astral','veil'].includes(D.spells[selected()?.id]?.arcana?.kind)||['teleport','recall','shift','mansion'].includes(D.spells[selected()?.id]?.transit?.kind)||['flight','cloud','fall','ethereal'].includes(D.spells[selected()?.id]?.journey?.kind)||tp?.mode==='group'||D.spells[selected()?.id]?.connection?.mode==='group'||(D.spells[selected()?.id]?.influence?.count||1)>1||D.spells[selected()?.id]?.projection?.mode==='creatures'||(D.spells[selected()?.id]?.transform?.count||1)>1;if(wasMultiple!==target.multiple){target.dataset.options='';target.size=target.multiple?Math.min(12,D.spells[selected()?.id]?.influence?.count||D.spells[selected()?.id]?.connection?.count||D.spells[selected()?.id]?.projection?.count||D.spells[selected()?.id]?.transform?.count||5):1;}
    const selectedDef=D.spells[selected()?.id],remote=selectedDef?.connection?.unlimited||selectedDef?.message&&!selectedDef.message.distance||['cage','clone'].includes(selectedDef?.arcana?.kind)||selectedDef?.revival?.bodyOptional||selectedDef?.task?.mode==='dream'||selectedDef?.transit?.kind==='gate';syncMapSelect(target,[{id:'player',label:name('player')},...[...(remote?Object.keys(state.actors).filter(id=>selectedDef?.arcana?.kind==='cage'?state.actors[id].hp===0:selectedDef?.revival?M.deadForRevival(state.actors[id]):state.actors[id].hp>0):mapIds()),...(tp||selectedDef?.connection||selectedDef?.message?[]:props)].map(id=>({id,label:state.actors[id]&&!mapActor(id)?creatureLabel(state.actors[id]):name(id)}))],selected()?.id==='daylight'?ST.daylightPoint:tp?.mode==='passenger'?ST.teleportSolo:'Elige un blanco');
    const activeTransform=state.player.spellcasting?.concentration,repeatTransform=!!D.spells[activeTransform?.spellId]?.transform?.repeat;farStep.hidden=!((activeTransform?.spellId==='xge-paso-lejano'||repeatTransform&&selected()?.id===activeTransform.spellId)&&activeTransform.expires>readMinute());farStep.textContent=repeatTransform?ST.transformAgain:ST.teleportAgain;
    const effects=sources();const dispel=selected()?.id==='dispel-magic';
    syncMapSelect(magicTarget,dispel?effects.filter(e=>Number.isInteger(e.level)).map(e=>({id:e.id,label:(names[e.name]||e.name)+(e.kind==='zone'?'':' · '+name(e.targetId))})):[],'Sin efecto concreto: elige a la criatura');
    magicTarget.parentElement.hidden=!dispel;
    const lifted=['player',...mapIds(),...props].flatMap(id=>{const v=M.liftInfo(state,id,readMinute());return v&&!v.journeyEffect?[name(id)+' levita a '+v.feet+' ft']:[];});
    const c=state.player.spellcasting?.concentration;
    const delayed=combat.delayedSpell(state,'player'),g=selected();
    hexMethod.parentElement.hidden=g?.id!=='hex';
    syncMapSelect(hexMethod,M.hexMethods(state.player,g).map(x=>({id:x.id,label:x.id==='free'?'Uso gratuito':'Espacio de nivel '+x.level})),'Elige un uso');
    if(!hexMethod.value&&hexMethod.options.length===2)hexMethod.selectedIndex=1;
    hexFocus.parentElement.hidden=g?.id!=='hex'||!M.pactFocus(state.player,g,D.spells.hex);
    if(hexFocus.parentElement.hidden)hexFocus.checked=false;
    moveHex.hidden=c?.spellId!=='hex'||!c.hexDrop;
    const matches=delayed?.kind==='spell'&&g?.id===delayed.spellId&&g?.origin===delayed.origin;
    const completing=matches&&combat.completingSpell(state,'player',{kind:'spell',spellId:g.id,origin:g.origin});
    cast.textContent=g&&M.sceneResource(g.id,g.origin)?completing?ST.controlComplete:ST.controlCast:completing?'Completar magia de dote retrasada':'Lanzar magia de dote';
    const marks=['player',...mapIds()].flatMap(id=>Object.entries((id==='player'?state.player:mapActor(id))?.warlockEffects||{}).map(([spell])=>name(id)+': '+(names[spell]||spell)));
    readout.textContent=[...(c?.spellId==='detect-magic'&&c.expires>readMinute()?['Detectar magia: '+Math.ceil(c.expires-readMinute())+' min restantes']:[]),...lifted,...marks,...(matches?[delayText(delayed)]:[])].join(' · ');
    const selectedLift=M.liftInfo(state,target.value,readMinute());raise.hidden=!selectedLift||!!selectedLift.journeyEffect;hold.hidden=raise.hidden||!!M.propAt(state,target.value);
    moveImage.hidden=!M.invocationIllusion(state.player,'silent-image',readMinute());
    illusion.hidden=moveImage.hidden&&!M.invocationIllusion(state.player,'disguise-self',readMinute());
    talk.hidden=!(state.player.invocationEffects?.['speak-with-animals']?.expires>readMinute());
    survey.hidden=!(D.spells[c?.spellId]?.survey&&c.expires>readMinute());linkHeal.hidden=!M.connectionActive(state,'player','aura-of-vitality',readMinute());const beastLink=M.connectionActive(state,'player','beast-sense',readMinute());linkSense.hidden=!beastLink;linkSense.textContent=beastLink?.borrowing?ST.beastSenseStop:ST.beastSense;communicate.hidden=!['comprehend-languages','tongues','telepathic-bond','telepathy','beast-bond','speak-with-plants'].some(id=>M.connectionActive(state,'player',id,readMinute()))&&!M.connectionActive(state,target.value,'tongues',readMinute());
    question.hidden=!mapActor(target.value)?.warlockEffects?.['speak-with-dead'];const ur=D.spells[chosen?.id]?.utility;objectConfigure.hidden=!(ur&&['water','repair','lock','unlock','purify','hand','disk','material'].includes(ur.mode)||D.spells[chosen?.id]?.summoning?.mode==='objects'||D.spells[chosen?.id]?.task||D.spells[chosen?.id]?.arcana||D.spells[chosen?.id]?.advanced?.kind==='ceremony'||D.spells[chosen?.id]?.journey?.kind==='stone'||['plants','stride','teleport'].includes(D.spells[chosen?.id]?.transit?.kind))||!M.utilityObject(state,target.value,readMinute())||!!M.utilityObject(state,target.value,readMinute())?.utilityEffect;utilityControl.hidden=!ur||!['supply','lock','hand','disk','servant','material','weather'].includes(ur.mode)||!M.utilityEffects(state,readMinute(),chosen.id).length;projectionControl.hidden=!chosen||!D.spells[chosen.id]?.projection||!M.projections(state,readMinute(),chosen.id).length;taskControl.hidden=!chosen||!D.spells[chosen.id]?.task&&!D.spells[chosen.id]?.journey&&!D.spells[chosen.id]?.transit&&!D.spells[chosen.id]?.advanced&&!D.spells[chosen.id]?.arcana||D.spells[chosen.id]?.task?.mode==='memory'||!M.taskEffects(state,readMinute(),chosen.id).length;const ir=D.spells[chosen?.id]?.influence;resolveInfluence.hidden=!(ir&&(ir.geas||ir.suggestion)&&M.influenceEntry(state,target.value,chosen.id,readMinute())?.owner==='player');
    alter.hidden=!state.player.warlockEffects?.['alter-self'];
    seeEye.hidden=moveEye.hidden=!state.player.warlockEffects?.['arcane-eye'];
    dismissElemental.hidden=!mapActor(target.value)?.summonedMagic||mapActor(target.value).summonedMagic.owner!=='player'||mapActor(target.value).summonedMagic.uncontrolled;dismissElemental.textContent=mapActor(target.value)?.summonedMagic?.spellId?ST.summonDismiss:ST.dismissElemental;familiarSense.hidden=!(mapActor(target.value)?.hp&&mapActor(target.value)?.summonedMagic?.bond==='familiar'&&mapActor(target.value).summonedMagic.owner==='player');familiarSense.textContent=state.player.borrowedSenses?.spellFamiliar&&state.player.borrowedSenses.targetId===target.value?ST.beastSenseStop:ST.familiarSense;
    compulsion.hidden=state.player.spellcasting?.concentration?.spellId!=='compulsion';
    const t=state.creatureTurns,id=t?.order[t.at],unit=id==='player'?state.player:mapActor(id);
    walkSpell.hidden=!unit?.warlockEffects?.compulsion?.pending&&!(t?.warlockMotion?.kind==='random-move'&&t?.warlockMotion?.id===id);
    const disguise=M.invocationIllusion(state.player,'disguise-self',readMinute());
    if(disguise)readout.textContent+=' Disfraz activo: '+disguise.description+'.';
    const image=M.invocationIllusion(state.player,'silent-image',readMinute());
    if(image)readout.textContent+=' Imagen activa: '+image.description+'.';

   }};
  }
  function mountUndying(host){
   const M=globalThis.FHDndSpellActions;
   if(!M||!participants||!teleportWorld||!M.knowsInvocation(state.player,'undying-servitude')&&!M.grants(state.player).some(g=>['animate-dead','xge-danza-macabra'].includes(g.id))&&!mapIds().some(id=>mapActor(id)?.raisedUndead?.controlled))return null;
   const legacyUndying=M.knowsInvocation(state.player,'undying-servitude'),ST=globalThis.FH_DND_SPELL_TEXT;
   const e=(tag,text)=>{const n=doc.createElement(tag);if(text)n.textContent=text;return n;};
   const field=(name,n)=>{const label=e('label',name);n.setAttribute('aria-label',name);label.append(n);return label;};
   const panel=e('details'),corpse=e('select'),rising=e('select'),undead=e('select'),enemy=e('select'),result=e('p'),summary=e('p');
   panel.className='dnd-sheet-details dnd-undying';result.setAttribute('role','status');
   syncMapSelect(rising,[{id:'zombie',label:'Zombi: cadáver'},{id:'skeleton',label:'Esqueleto: huesos'}],'Elige una forma');
   const view=doc.defaultView,name=id=>creatureLabel(mapActor(id))+' · '+id;
   const button=(label,run)=>{const b=e('button',label);b.type='button';b.onclick=()=>{
    try{const text=run();if(typeof text==='string')result.textContent=text;}
    catch(err){result.textContent=({'DND_UNDYING_ORDER':'Revisa el alcance de 60 ft y que aún tengas una acción adicional.',
     'DND_UNDYING_RENEW':'Los sirvientes deben estar bajo control y a 10 ft cuando termine el lanzamiento.',
     'DND_UNDYING_CORPSE':'Elige restos humanoides pequeños o medianos, accesibles a 10 ft.'})[err.message]||'No se gasta el uso: necesitas componentes, espacio libre y un minuto fuera de Rondas.';}
   };return b;};
   const ready=()=>mapIds().filter(id=>{const a=mapActor(id);return a?.hp&&a.raisedUndead?.controlled&&a.raisedUndead.owner==='player';});
   const choose=(ids,line,cap)=>{
    if(!ids.length)return null;
    const raw=view.prompt(line+' '+ids.map((id,i)=>(i+1)+' '+name(id)).join(' · '),'1');
    if(raw===null)return null;
    const nums=raw.split(',').map(x=>Number(x.trim()));
    if(nums.length>cap||nums.some(x=>!Number.isInteger(x)||x<1||x>ids.length)||new Set(nums).size!==nums.length)throw Error('DND_UNDYING_ORDER');
    return nums.map(i=>ids[i-1]);
   };
   const picked=()=>corpse.value.startsWith('bones:')?corpse.value.slice(6):null;
   const bounds={canPlace:p=>teleportWorld.canOccupy(p)&&!mapPositionOccupied(null,p),
    canReach:(a,b)=>practiceMap?.canTraverse(a,b,'touch')===true};
   const registerBones=button('Marcar pila de huesos · DM',()=>{
    if(!view.confirm('¿Hay huesos de un humanoide pequeño o mediano en el suelo?'))return;
    closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
    closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,player,at=>{
     try{commitCreature(M.registerUndeadBones(state,{origin:player(),position:at,confirmed:true,id:'bones-'+state.revision},bounds));return null;}
     catch{return 'Elige espacio libre a 10 ft de ti. No se registró otro montón.';}
    },{title:'Pila de huesos humanoides',prompt:'Marca el suelo ocupado por los restos en el mapa.',cancelLabel:'Cancelar marcado de huesos',quickDistances:[5,10]});
   });
   const cast=(ids=[])=>{
    const bonesId=ids.length?null:picked(),body=ids.length||bonesId?null:corpse.value,kind=bonesId?'skeleton':rising.value;
    if(!ids.length&&(!body&&!bonesId||!kind))return 'Elige restos y su forma.';
    const checks=view.confirm(ids.length?'DM: ¿puedes aportar los componentes y concentrarte durante un minuto sin interrupciones?':
     'DM: ¿son restos de un humanoide pequeño o mediano '+(kind==='zombie'?'que conserva el cadáver':'reducido a huesos')+'? Confirma componentes y un minuto de concentración sin interrupciones.');
    if(!checks)return;
    const n=M.undeadSummon(state,{corpseId:body,bonesId,kind,renew:ids,origin:player(),now:readMinute(),confirmed:true},bounds);
    commitCreature(n);advanceMinutes(1);
    return ids.length?'Control renovado por 24 h, sin curar ni gastar un espacio.':
     name(n.lastUndying.created)+' se alza aliado por 24 h. No se gastó espacio de conjuro.';
   };
   const order=(kind,ids)=>{
    if(!ids?.length)return 'Elige sirvientes bajo tu control.';
    const description=kind==='general'?view.prompt('Escribe una orden general. El DM dirige sus acciones conforme a ella.','Vigilar este paso.'):undefined;
    if(kind==='general'&&!description?.trim())return;
    commitCreature(M.undeadOrder(state,{ids,kind,origin:player(),targetId:enemy.value,description,now:readMinute()}));if(!state.creatureTurns)time?.action();
    return 'Orden vigente para '+ids.map(name).join(', ')+'.';
   };
   const summon=button('Animar restos (1 minuto)',()=>cast()),renew=button('Renovar control (1 minuto)',()=>{const ids=choose(ready(),'Elige hasta cuatro sirvientes.',4);if(ids) return cast(ids);});
   const attack=button('Ordenar ataque (acción adicional)',()=>order('attack',[undead.value].filter(Boolean)));
   const general=button('Dar orden general (acción adicional)',()=>order('general',choose(ready(),'Elige sirvientes que recibirán la misma orden.',24)));
   const defend=button('Ordenar defensa (acción adicional)',()=>order('defend',[undead.value].filter(Boolean)));
   panel.append(e('summary',legacyUndying?'Servidumbre inmortal':ST.undeadOrders),summary);
   if(legacyUndying)panel.append(registerBones,field('Restos humanoides del mapa',corpse),field('Forma no muerta',rising),summon,renew);
   panel.append(field('Sirviente no muerto',undead),field('Blanco de la orden',enemy),attack,general,defend,result);
   host.append(panel);
   return {update(){
    const options=(ids)=>ids.map(id=>({id,label:name(id)})),ids=ready();
    const qty=capacities.balances(state.player).find(x=>x.key==='invocation:undying-servitude')?.remaining||0;
    const remain=state.undeadBones||[];
    syncMapSelect(corpse,[...options(mapIds().filter(id=>!mapActor(id).hp&&mapActor(id).creatureType==='humanoid')),
     ...remain.map((x,i)=>({id:'bones:'+x.id,label:'Pila de huesos '+(i+1)}))],'Elige restos');
    syncMapSelect(undead,options(ids),'Elige un sirviente');
    syncMapSelect(enemy,options(mapIds().filter(id=>id!==undead.value&&mapActor(id).hp)),'Elige blanco');
    summary.textContent=(legacyUndying?qty+'/1 usos por descanso largo. ':'')+ids.map(id=>name(id)+' · '+Math.ceil(mapActor(id).raisedUndead.expires-readMinute())+' min').join(' · ');
    summon.disabled=!!state.creatureTurns||!qty;renew.disabled=summon.disabled||!ids.length;
    attack.disabled=defend.disabled=general.disabled=!ids.length||!!state.creatureTurns&&!combat.bonusActionAvailable(state,'player');
   }};
  }
  function mountInvocationSenses(host){
   const M=globalThis.FHDndSpellActions,known=id=>M?.knowsInvocation(state.player,id);
   if(!M)return null;
   const eyes=known('eyes-of-rune-keeper'),gaze=known('gaze-of-two-minds'),sight=known('devils-sight'),witch=known('witch-sight'),chain=known('voice-of-the-chain-master'),shade=known('one-with-shadows'),blade=state.player.classId==='warlock'&&state.player.features?.class?.choices?.pact==='blade';
   const cloak=known('cloak-of-flies'),tomb=known('tomb-of-levistus'),gift=known('gift-of-the-ever-living-ones');
   const investment=M.canInvestFamiliar(state.player);
   const hexblade=state.player.classId==='warlock'&&state.player.features?.class?.subclassId==='hexblade';
   const talisman=combat.talismanWearer(state)!==null;
   const protectors=M.protectorsPage(state.player),scribe=M.scribePage(state.player);
   const ghost=known('ghostly-gaze');
   const maddening=known('maddening-hex'),relentless=known('relentless-hex'),curse=maddening||relentless||hexblade;
   if(!eyes&&!gaze&&!sight&&!blade&&!witch&&!chain&&!shade&&!cloak&&!tomb&&!gift&&!curse&&!ghost&&!investment&&!protectors&&!talisman&&!scribe&&!combat.aspectOfMoon(state.player))return null;
   const el=(tag,copy)=>{const n=doc.createElement(tag);if(copy)n.textContent=copy;return n;};
   const field=(copy,n)=>{const l=el('label',copy);n.setAttribute('aria-label',copy);l.append(n);return l;};
   const box=el('details'),target=el('select'),status=el('p'),result=el('p');
   box.className='dnd-sheet-details dnd-invocation-senses';result.setAttribute('role','status');
   const label=id=>(mapActor(id)?creatureLabel(mapActor(id)):'Criatura')+' · '+id,view=doc.defaultView;
   const button=(copy,run)=>{const n=el('button',copy);n.type='button';n.onclick=()=>{try{
    const text=run();if(typeof text==='string')result.textContent=text;
   }catch(e){result.textContent=e.message==='DND_SPELL_UNAVAILABLE'?'Necesitas poder gastar tu acción.':'La invocación no se puede aplicar en estas condiciones.';}};return n;};
   box.append(el('summary',cloak||tomb||gift||curse||ghost||investment||protectors||talisman||scribe?'Invocaciones sobrenaturales':'Invocaciones · Lectura y sentidos'),status);
   if(combat.aspectOfMoon(state.player))box.append(el('p','Aspecto de la Luna: no necesitas dormir y no te pueden obligar a hacerlo. La vigilia de 8 horas está en Descansos.'));
   let toggleFlies=null;
   if(cloak){
    toggleFlies=button('Activar Manto de moscas (acción adicional)',()=>{
     const enabled=!state.player.cloakOfFlies;
     commitCreature(combat.setCloakOfFlies(state,enabled));if(!state.creatureTurns)time?.action();
     return enabled?'Aura de 5 ft activa. Afecta también a aliados al empezar su turno.':'Aura disipada.';
    });
    box.append(toggleFlies);
   }
   if(gaze||sight||witch||chain||gift||curse||investment)box.append(field('Criatura para invocación',target));
   let summonFamiliar=null,attackOrder=null,travelFamiliar=null;
   if(investment){
    const form=el('select'),medium=el('select'),method=el('select');
    syncMapSelect(form,M.familiarForms.filter(id=>globalThis.FHDndContent2014.monsters[id]).map(id=>({id,label:globalThis.FH_DND_BESTIARY_TEXT?.names?.[id]||id})),'Elige forma');
    syncMapSelect(medium,[{id:'fly',label:'Vuelo'},{id:'swim',label:'Nado'}],'Elige movimiento');
    const spells=()=>[{id:'ritual',label:'Ritual · 70 min'},...capacities.balances(state.player).filter(x=>x.key.startsWith('class:slot:')&&x.remaining).map(x=>({id:x.key,label:'Espacio nivel '+x.key.split(':').at(-1)+' · 60 min'}))];
    syncMapSelect(method,spells(),'Elige método');method.value='ritual';
    summonFamiliar=button('Encontrar e investir familiar',()=>{
     if(!form.value||!medium.value||!method.value)return 'Elige forma, movimiento y método.';
     if(!view.confirm('DM: ¿confirmas los componentes consumibles valorados en 10 PO, brasero, manos libres y el tiempo de concentración sin interrupciones?'))return;
     const options={form:form.value,medium:medium.value,ritual:method.value==='ritual',slotKey:method.value};
     closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
     closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,player,at=>{
      try{
       const id='chain-familiar-'+state.revision;
       const n=M.investFamiliar(state,{...options,id,origin:player(),position:at,confirmed:true},{
        canPlace:p=>teleportWorld.canOccupy(p)&&!mapPositionOccupied(state.player.chainFamiliarId,p),canReach:(a,b)=>practiceMap?.canTraverse(a,b,'touch')===true
       });
       commitCreature(n);advanceMinutes(n.lastInvestment.castingMinutes);
       result.textContent=label(id)+' queda vinculado al Pacto, con '+(options.medium==='fly'?'vuelo':'nado')+' de 40 ft.';
       return null;
      }catch(err){return err.message==='DND_CHAIN_MATERIAL'?'Faltan 10 PO para los componentes.':'Revisa el espacio libre a 10 ft, los componentes y que estés fuera de Rondas.';}
     },{title:'Posición del familiar de la Cadena',prompt:'Elige suelo libre a 10 ft.',cancelLabel:'Cancelar Encontrar familiar',quickDistances:[5,10]});
    });
    attackOrder=button('Ordenar al familiar que ataque (acción adicional)',()=>{
     commitCreature(M.commandFamiliar(state));return 'El familiar puede usar su acción de Ataque en su turno.';
    });
    travelFamiliar=button('Alternar marcha y velocidad concedida del familiar · DM',()=>{
     const a=mapActor(state.player.chainFamiliarId),granted=a?.chainBond?.activeMode==='walk';
     if(granted&&!view.confirm('DM: ¿el familiar puede '+(a.chainBond.medium==='fly'?'volar':'nadar')+' por el tramo? Sólo se mueve en el piso actual.'))return;
     commitCreature(M.familiarTravelMode(state,granted));return granted?'Velocidad concedida utilizable: 40 ft.':'Movimiento terrestre normal.';
    });
    const settings=e=>{if(e)syncMapSelect(method,spells(),'Elige método');};
    summonFamiliar.onfocus=()=>settings(true);
    box.append(field('Forma de familiar',form),field('Velocidad concedida al familiar',medium),field('Método de Encontrar familiar',method),summonFamiliar,attackOrder,travelFamiliar,
     button('Sacudir a criatura dormida por el familiar (acción)',()=>{
      const id=target.value,from=player(),to=mapActor(id)?.mapParticipant?.position;
      const touch=participants.distance(from,to)<=5+1e-8&&practiceMap.canTraverse(from,to,'touch');
      commitCreature(M.wakeFamiliarVenom(state,id,{touch}));if(!state.creatureTurns)time?.action();
      return 'Despierta; el veneno no termina por despertarla.';
     }));
   }
   let wearerMenu=null,bondPlayer=null,bondWearer=null;
   if(talisman){
    wearerMenu=el('select');box.append(field('Nuevo portador del talismán',wearerMenu));
    box.append(button('Pasar o recuperar el talismán',()=>{
     const id=wearerMenu.value,holder=combat.talismanWearer(state),origin=player();
     const accessible=k=>{
      const at=mapActor(k)?.mapParticipant?.position;
      return k==='player'||!!at&&participants.distance(origin,at)<=5+1e-8&&practiceMap.canTraverse(origin,at,'touch');
     };
     if(!accessible(holder)||!accessible(id)||!view.confirm('DM: ¿la persona que lo lleva y quien lo recibe están al alcance y dispuestos?'))return;
     commitCreature(M.assignTalisman(state,id,{touch:true,confirmed:true}));return 'Talismán entregado: sólo protege a su portador actual.';
    }));
   }
   if(talisman&&M.knowsInvocation(state.player,'bond-of-the-talisman')){
    const jump=mover=>{
     const origin=player();
     if(!view.confirm('DM: ¿ambos están en el mismo plano? Se usa la casilla libre más cercana en el piso jugable actual.'))return;
     const n=M.bondTalisman(state,{origin,mover,confirmed:true,canOccupy:(pos,id)=>teleportWorld.canOccupy(pos)&&
      !mapPositionOccupied(id,pos)&&participants.distance(origin,pos)>=2.5-1e-8});
     const undo=mover==='player'?teleportWorld.move(n.lastTalismanBond.to):null;
     try{commitCreature(n);}catch(err){undo?.();throw err;}
     if(!state.creatureTurns)time?.action();
     return 'Vínculo del Talismán: llegó sin caminar a la casilla libre más cercana.';
    };
    bondPlayer=button('Vínculo del Talismán: ir al portador (acción)',()=>jump('player'));
    bondWearer=button('Vínculo del Talismán: traer al portador (su acción)',()=>jump(combat.talismanWearer(state)));
    box.append(bondPlayer,bondWearer);
   }
   let writeName=null,eraseName=null,pageList=null;
   if(protectors){
    pageList=el('select');box.append(field('Nombre para la página de protectores',pageList));
    writeName=button('Escribir nombre en la página (acción del firmante)',()=>{
     const id=pageList.value,to=mapActor(id)?.mapParticipant?.position,from=player();
     const touch=id==='player'||!!to&&participants.distance(from,to)<=5+1e-8&&practiceMap.canTraverse(from,to,'touch');
     if(!touch||!view.confirm('DM: ¿la criatura está dispuesta y tienes el Libro de las Sombras a su alcance?'))return;
     commitCreature(M.editProtector(state,{id,touch,confirmed:true}));if(!state.creatureTurns)time?.action();
     return 'Nombre escrito. La página protege al primer firmante que caería a 0 PG sin morir al instante.';
    });
    eraseName=button('Borrar nombre de la página (acción del brujo)',()=>{
     if(!view.confirm('¿Tienes el Libro de las Sombras al alcance para borrar este nombre?'))return;
     commitCreature(M.editProtector(state,{id:pageList.value,erase:true,confirmed:true}));if(!state.creatureTurns)time?.action();
     return 'Nombre borrado.';
    });
    box.append(writeName,eraseName);
   }
   let scribeTarget=null,letterId=null,scribeLetter=null;
   if(scribe){
    scribeTarget=el('select');letterId=el('select');
    const text=el('input'),reply=el('input'),cross=el('input');
    text.maxLength=reply.maxLength=800;cross.type='checkbox';scribeLetter=el('p');scribeLetter.setAttribute('aria-live','polite');
    box.append(field('Nombre para Escriba lejano',scribeTarget),
     button('Firmar página de Escriba lejano (acción del firmante)',()=>{
      const id=scribeTarget.value,to=mapActor(id)?.mapParticipant?.position,from=player();
      const touch=!!to&&participants.distance(from,to)<=5+1e-8&&practiceMap.canTraverse(from,to,'touch');
      if(!touch||!view.confirm('DM: ¿la criatura acepta firmar y tiene el Libro de las Sombras al alcance?'))return;
      commitCreature(M.editScribe(state,{id,touch,confirmed:true}));if(!state.creatureTurns)time?.action();
      return 'Firma anotada.';
     }),
     button('Borrar firma de Escriba lejano (acción del brujo)',()=>{
      const id=scribeTarget.value;if(!id||!view.confirm('¿Estás tocando el Libro de las Sombras?'))return;
      commitCreature(M.editScribe(state,{id,erase:true,touch:true,confirmed:true}));if(!state.creatureTurns)time?.action();
      return 'Firma borrada.';
     }),field('Mensaje escrito (máximo 25 palabras)',text),field('El destinatario está en otro plano · DM',cross),
     button('Enviar por el Libro de las Sombras (acción)',()=>{
      const id=scribeTarget.value;
      if(!id||!view.confirm('DM: ¿tienes el libro y el brujo puede hacer los componentes verbales y somáticos de Enviar?'))return;
      commitCreature(M.sendScribe(state,{id,message:text.value,now:readMinute(),otherPlane:cross.checked,confirmed:true},random));
      if(!state.creatureTurns)time?.action();text.value='';
      return 'Mensaje escrito. El DM dirige su recepción y respuesta.';
     }),scribeLetter,field('Intercambio para responder',letterId),field('Respuesta inmediata · DM (máximo 25 palabras)',reply),
     button('Anotar la respuesta inmediata · DM',()=>{
      const sequence=+letterId.value;
      if(!sequence||!view.confirm('DM: ¿es la respuesta inmediata y voluntaria de la criatura?'))return;
      commitCreature(M.replyScribe(state,{sequence,reply:reply.value,now:readMinute(),confirmed:true}));reply.value='';
      return 'Respuesta anotada en el Libro de las Sombras.';
     }));
   }
   let gazeStart=null,gazeStop=null;
   if(ghost){
    gazeStart=button('Activar Mirada fantasmal (acción)',()=>{
     if(state.player.spellcasting?.concentration&&!view.confirm('¿Abandonas tu concentración actual para usar Mirada fantasmal?'))return;
     commitCreature(M.startGhostGaze(state,readMinute()));
     if(!state.creatureTurns)time?.action();
     return 'Vista espectral y visión en la oscuridad a 30 ft por un minuto. Las paredes siguen dando cobertura.';
    });
    gazeStop=button('Terminar Mirada fantasmal',()=>{commitCreature(M.endGhostGaze(state));return 'Terminaste tu concentración.';});
    box.append(gazeStart,gazeStop);
   }
   if(hexblade)box.append(button('Maldecir con la Espada Maldita (acción adicional)',()=>{
    const id=target.value,n=M.startHexblade(state,{id,origin:player(),now:readMinute()},{canSee:teleportWorld?.canSee});
    commitCreature(n);if(!state.creatureTurns)time?.action();
    return label(id)+' queda bajo Maldición de la Espada Maldita durante 1 minuto, sin concentración.';
   }));
   if(curse){
    const prepare=(kind,id,options={})=>M.hexInvocation(state,{kind,id,now:readMinute(),origin:player(),...options},{
     canSee:(a,b)=>teleportWorld.canSee(a,b),
     canOccupy:p=>teleportWorld.canOccupy(p)&&!mapPositionOccupied(null,p)&&!isPracticePositionOccupied(p),
     chooseTomb,random
    });
    if(maddening)box.append(button('Maldición enloquecedora (acción adicional)',()=>{
     const id=target.value,anchor=M.hexAnchor(state,id,readMinute());
     if(!anchor)return 'Elige una criatura con una de tus maldiciones activas.';
     const at=anchor.mapParticipant.position;
     const ids=['player',...mapIds().filter(k=>k!==id&&mapActor(k).hp>0)].filter(k=>
      participants.distance(at,k==='player'?player():mapActor(k).mapParticipant.position)<=5+1e-8);
     let selected=[];
     if(ids.length){
      const raw=view.prompt('Reciben daño la criatura maldita y los blancos que elijas hasta 5 ft de ella. Escribe sus números separados por comas o deja vacío: '+ids.map((k,i)=>(i+1)+' '+(k==='player'?'Tú':label(k))).join(' · '),'');
      if(raw===null)return;
      if(raw.trim()){
       const picks=raw.split(',').map(x=>Number(x.trim()));
       if(picks.some(i=>!Number.isInteger(i)||i<1||i>ids.length)||new Set(picks).size!==picks.length)return 'La selección no es válida; no se gastó la acción.';
       selected=picks.map(i=>ids[i-1]);
      }
     }
     const n=prepare('maddening-hex',id,{selected});
     commitCreature(n);if(!state.creatureTurns)time?.action();
     return n.lastHexInvocation.events.map(x=>(x.id==='player'?'Tú':label(x.id))+': '+x.damage+' PG psíquicos').join(' · ');
    }));
    if(relentless)box.append(button('Maldición implacable (acción adicional)',()=>{
     const id=target.value;if(!M.hexAnchor(state,id,readMinute()))return 'Elige una criatura con una de tus maldiciones activas.';
     closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
     closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,player,to=>{
      let n;
      try{n=prepare('relentless-hex',id,{destination:to});}
      catch(e){return e.message==='DND_HEX_ANCHOR'?'No ves al blanco con tu maldición activa o falta la acción adicional.':'Elige suelo visible y libre a 30 ft de ti y a 5 ft de la criatura maldita.';}
      const prior=JSON.parse(JSON.stringify(state));let undo;
      try{undo=teleportWorld.move(to);commitCreature(n);}
      catch{undo?.();for(const k of Object.keys(state))if(!Object.hasOwn(prior,k))delete state[k];Object.assign(state,prior);return 'No se guardó el salto; no se gastó la acción.';}
      if(!state.creatureTurns)time?.action();notice('Maldición implacable: cambiaste de posición.',2000);
      return null;
     },{title:'Destino de Maldición implacable',prompt:'Elige suelo visible y libre a 30 ft de ti y a 5 ft del blanco maldito.',cancelLabel:'Cancelar Maldición implacable',quickDistances:[5,10,25,30]});
    }));
   }
   if(blade){
    const form=el('select');form.setAttribute('aria-label','Forma del arma del Pacto');
    syncMapSelect(form,M.pactForms(state.player).map(id=>({id,label:globalThis.FH_DND_TEXT?.weaponNames?.[id]||id})),'Elige una forma');
    const f=el('label','Forma del arma del Pacto');f.append(form);
    box.append(f,button('Manifestar arma del Pacto',()=>{
     if(!form.value)return 'Elige una forma. Deja una mano libre.';
     commitCreature(M.manifestPactWeapon(state,{form:form.value,confirmed:true}));
     return 'Arma manifestada; no se entregó un objeto de inventario permanente.';
    }),button('Vincular arma mágica del inventario (DM)',()=>{
     const id=state.player.activeAttackId,w=state.player.attacks.find(x=>x.id===id);
     if(!w?.magical||w.id===arms?.conjuredPactId)return 'Selecciona un arma mágica que estés empuñando.';
     if(!view.confirm('¿El DM confirma que terminaste el ritual de una hora para vincular esta arma?'))return;
     commitCreature(M.bondPactWeapon(state,{id,confirmed:true}));
     return 'Arma mágica vinculada: '+w.name+'.';
    }));
   }
   if(shade)box.append(button('Fundirse con las sombras (acción)',()=>{
    const raw=view.prompt('Iluminación confirmada por el DM: 1 luz tenue, 2 oscuridad.','1');
    if(!['1','2'].includes(raw))return;
    commitCreature(M.oneWithShadows(state,{light:raw==='1'?'dim':'dark',confirmed:true}));
    return 'Estás invisible hasta que te muevas o tomes una acción o reacción.';
   }));
   if(chain||gift){
    box.append(button('Vincular a tu familiar',()=>{
      if(!view.confirm('¿El aliado seleccionado es tu familiar invocado del Pacto de la Cadena?'))return;
      commitCreature(M.bindFamiliar(state,{id:target.value,confirmed:true}));return 'Familiar vinculado.';
     }));
   }
   if(chain){
    box.append(button('Percibir mediante tu familiar (acción)',()=>{
      if(!view.confirm('¿Tu familiar está consciente en el mismo plano?'))return;
      commitCreature(M.hearFamiliar(state,{now:readMinute(),samePlane:true,confirm:true,receive:true}));if(!state.creatureTurns)time?.action();
      return 'Percibes desde la posición de '+label(state.player.chainFamiliarId)+', con sus sentidos.';
     }),
     button('Hablar con la voz del familiar',()=>{
      if(!view.confirm('¿Está en el mismo plano y sigues percibiendo mediante él?'))return;
      const spoken=view.prompt('¿Qué dices con tu propia voz a través del familiar?','');if(!spoken?.trim())return;
      commitCreature(M.hearFamiliar(state,{now:readMinute(),samePlane:true,confirm:true,spoken:spoken.trim().slice(0,240)}));
      return label(state.player.chainFamiliarId)+' transmite: '+spoken+'.';
     }));
   }
   if(witch)box.append(button('Ver forma verdadera',()=>{
    const targetId=target.value,p=player(),a=mapActor(targetId),to=a?.mapParticipant?.position;
    if(!a||!to||!teleportWorld.canSee(p,to)||combat.invisible(a)||participants.distance(p,to)>30+1e-8)return 'Necesitas una criatura visible en 30 ft.';
    if(!view.confirm('DM: ¿es cambiaformas o está ocultando su forma con ilusión o transmutación?'))return 'No se revela un cambio de forma.';
    const actualForm=view.prompt('Forma verdadera confirmada por el DM.','');if(!actualForm?.trim())return;
    commitCreature(M.witchSight(state,{targetId,distance:participants.distance(p,to),visible:true,actualForm:actualForm.trim().slice(0,240),confirmed:true}));
    return 'Forma verdadera: '+actualForm+'.';
   }));
   if(eyes)box.append(button('Leer escritura visible',()=>{
    if(!view.confirm('¿El personaje ve los trazos de la escritura? No activa ni desactiva sus efectos mágicos.'))return;
    const original=view.prompt('Texto o descripción de la escritura visible.','');if(!original?.trim())return;
    const meaning=view.prompt('El DM escribe su significado literal. La invocación no revela una clave o significado oculto.','');if(!meaning?.trim())return;
    commitCreature(M.transcribeWriting(state,{original:original.slice(0,800),meaning:meaning.slice(0,800),visible:true,confirmed:true}));
    return 'Lectura sin tirada: '+meaning+'.';
   }));
   if(gaze){
    const use=extend=>{
     const id=extend?M.gazeSubject(state,readMinute()):target.value;
     if(!id||!mapActor(id))return 'Selecciona un humanoide dispuesto. Para iniciar debes tocarlo.';
     const p=player(),to=mapActor(id).mapParticipant.position,distance=participants.distance(p,to);
     if(!extend&&(!canTarget(id,p,5)||!view.confirm('¿El humanoide está dispuesto y puedes tocarlo?')))return;
     commitCreature(M.borrowSenses(state,{targetId:id,distance,now:readMinute(),consent:true,extend}));if(!state.creatureTurns)time?.action();
     return 'Percibes mediante '+label(id)+'. No ves ni oyes con tus propios sentidos mientras mantienes el vínculo.';
    };
    box.append(button('Tomar prestados los sentidos (acción)',()=>use(false)),button('Mantener vínculo (acción)',()=>use(true)),
     button('Percibir mediante el humanoide',()=>{
      const id=M.gazeSubject(state,readMinute()),x=target.value,from=mapActor(id)?.mapParticipant?.position,to=mapActor(x)?.mapParticipant?.position;
      if(!id||!from||!to)return 'Primero mantén el vínculo y selecciona qué explorar desde el humanoide.';
      const d=participants.distance(from,to),can=Number.isFinite(d)&&teleportWorld.canSee(from,to)&&!combat.invisible(mapActor(x));
      return can?label(id)+' tiene línea de visión hacia '+label(x)+' a '+Math.round(d)+' ft. El DM confirma qué distingue con sus sentidos.':
       label(id)+' no tiene visión directa de ese blanco.';
     }));
   }
   if(sight)box.append(button('Comprobar Visión del diablo',()=>{
    const id=target.value,p=player(),to=mapActor(id)?.mapParticipant?.position;if(!to)return 'Elige un blanco en la escena.';
    const distance=participants.distance(p,to);
    if(!Number.isFinite(distance)||!teleportWorld.canSee(p,to)||combat.invisible(mapActor(id)))return 'No hay línea de visión: la invocación no atraviesa barreras ni quita invisibilidad.';
    const light=view.prompt('Iluminación confirmada por el DM: 1 oscuridad normal, 2 oscuridad mágica, 3 luz tenue.','1');
    if(light===null)return;
    if(light==='3')return 'La luz tenue no se vuelve luz plena por esta invocación.';
    if(!['1','2'].includes(light))return 'Elige el tipo de oscuridad.';
    return M.invocationSight(state.player,{light:light==='2'?'magical-dark':'dark',distance})?
     'Ves normalmente a '+label(id)+' en esa oscuridad ('+Math.round(distance)+' ft).':'El blanco está más allá de 120 ft.';
   }));
   box.append(result);host.append(box);
   return {update(){
    if(gaze||sight||witch||chain||gift||curse||investment)syncMapSelect(target,mapIds().filter(id=>mapActor(id)?.hp>0).map(id=>({id,label:label(id)})),'Elige una criatura');
    const available=id=>capacities.balances(state.player).find(b=>b.key==='invocation:'+id)?.remaining||0;
    if(toggleFlies){
     toggleFlies.textContent=state.player.cloakOfFlies?'Disipar Manto de moscas (acción adicional)':'Activar Manto de moscas (acción adicional)';
     toggleFlies.disabled=(!state.player.cloakOfFlies&&!available('cloak-of-flies'))||!!state.creatureTurns&&!combat.bonusActionAvailable(state,'player');
    }
    if(wearerMenu){
     const h=combat.talismanWearer(state);
     syncMapSelect(wearerMenu,[{id:'player',label:'Tú'},...mapIds().filter(id=>mapActor(id)?.hp>0).map(id=>({id,label:label(id)}))].filter(x=>x.id!==h),'Elige nuevo portador');
    }
    if(pageList){
     const listed=state.player.protectorsPage?.ids||[];
     syncMapSelect(pageList,[{id:'player',label:'Tú'+(listed.includes('player')?' · inscrito':'')},
      ...mapIds().map(id=>({id,label:label(id)+(listed.includes(id)?' · inscrito':'')}))],'Elige firmante');
    }
    if(scribeTarget){
     const page=state.player.scribePage,ids=page?.ids||[];
     syncMapSelect(scribeTarget,mapIds().filter(id=>mapActor(id)?.hp>0||ids.includes(id)).map(id=>({id,label:label(id)+(ids.includes(id)?' · firma':'')})),'Elige una criatura');
     const live=(page?.messages||[]).filter(e=>e.expires>readMinute());
     syncMapSelect(letterId,live.filter(e=>e.delivered&&!e.replied&&mapActor(e.id)?.hp>0).map(e=>({id:String(e.sequence),label:label(e.id)+' · intercambio '+e.sequence})),'Elige un intercambio');
     scribeLetter.textContent=live.map(e=>label(e.id)+': '+e.message+(e.delivered?(e.reply?' · Respuesta: '+e.reply:''):' · No llegó al otro plano.')).join(' | ')||'No hay escritura activa.';
    }
    const owned=investment&&combat.investedFamiliar(state,state.player.chainFamiliarId);
    if(summonFamiliar)summonFamiliar.disabled=!!state.creatureTurns;
    if(attackOrder)attackOrder.disabled=!owned||!combat.bonusActionAvailable(state,'player');
    if(travelFamiliar)travelFamiliar.disabled=!owned||!!state.creatureTurns&&state.creatureTurns.order[state.creatureTurns.at]!==state.player.chainFamiliarId;
    const seeingGhost=ghost&&M.ghostGazeActive(state,readMinute());
    if(gazeStart){gazeStart.disabled=!available('ghostly-gaze')||!!state.creatureTurns&&!bestiary.ownActionAvailable(state,'player');gazeStop.hidden=!seeingGhost;}
    const link=M.gazeSubject(state,readMinute()),writing=state.player.invocationWriting;
    const pages=state.player.protectorsPage?.ids||[];
    const bearer=combat.talismanWearer(state),left=capacities.balances(state.player).find(x=>x.key==='class:talisman-checks');
    if(bondPlayer){
     const ready=!!bearer&&bearer!=='player'&&mapActor(bearer)?.hp>0&&available('bond-of-the-talisman')>0;
     bondPlayer.disabled=!ready||!!state.creatureTurns&&!bestiary.ownActionAvailable(state,'player');
     bondWearer.disabled=!ready||!!state.creatureTurns&&!bestiary.ownActionAvailable(state,bearer);
    }
    status.textContent=[...(wearerMenu?[bearer==='player'?'Llevas el talismán.':bearer?'Talismán: '+label(bearer)+'.':'Sin portador.',
     'Pruebas: '+(left?.remaining??0)+'/'+(left?.max??0)+' · salvaciones: '+available('protection-of-the-talisman')+(bondPlayer?' · traslados: '+available('bond-of-the-talisman'):'')+'.']:[]),...(protectors?['Don de los protectores: '+pages.length+'/'+sheet.proficiency(state.player.level)+' nombres · '+available('gift-of-the-protectors')+'/1.']:[]),...(ghost?[seeingGhost?'Mirada fantasmal activa · 30 ft, concentración.':'Mirada fantasmal · '+available('ghostly-gaze')+'/1 por descanso corto o largo.']:[]),...(link?['Vínculo con '+label(link)]:[]),...(writing?['Última lectura: '+writing.meaning]:[]),
     ...(gift?[M.livingGift(state,player())?'Don de los que viven eternamente: dados de tus curaciones al máximo.':'Don de los que viven eternamente: requiere familiar vinculado a 100 ft o menos.']:[]),
     ...(cloak?[state.player.cloakOfFlies?'Manto de moscas: aura de 5 ft, ventaja en Intimidación y desventaja en las otras pruebas de CAR.':'Manto de moscas: '+available('cloak-of-flies')+'/1 por descanso corto o largo.']:[]),
     ...(tomb?[state.player.tombOfLevistus?'Tumba de Levistus: hielo activo; velocidad 0, incapacitado y vulnerable al fuego.':'Tumba de Levistus: '+available('tomb-of-levistus')+'/1; se ofrece al recibir daño con reacción disponible, también en exploración.']:[])].join(' · ');
   }};
  }
  function mountRitualAndWood(host){
   const M=globalThis.FHDndSpellActions,el=(name,value)=>{const n=doc.createElement(name);if(value)n.textContent=value;return n;};
   const button=(title,run)=>{const b=el('button',title);b.type='button';b.onclick=run;return b;};
   const field=(name,input)=>{const label=el('label',name);input.setAttribute('aria-label',name);label.append(input);return label;};
   const name=id=>globalThis.FH_DND_CONTENT_TEXT?.spellNames?.[id]||id;
   if(!M)return null;
   const book=M.ritualBook(state.player);let known,rituals,confirm,copy,group,allies,check,dc,tracks,memo,groupResult;
   if(book){
    const box=el('details');box.className='dnd-sheet-details dnd-ritual-book';known=el('p');rituals=el('select');confirm=el('input');confirm.type='checkbox';
    const notice=el('p');notice.setAttribute('role','status');
    copy=button('Copiar ritual al libro',()=>{
     try{const r=M.copyRitual(state,rituals.value,{written:confirm.checked});
      commitCreature(r.state);advanceMinutes(r.minutes);confirm.checked=false;notice.textContent='Copiado: '+r.cost+' PO y '+r.minutes/60+' h.';
     }catch(e){notice.textContent=e.message==='DND_RITUAL_GOLD'?'No tienes suficientes monedas.':'El DM debe confirmar una fuente escrita; sólo se copia fuera de Rondas.';}
    });
    rituals.onchange=confirm.onchange=()=>updateHud();
    box.append(el('summary',book.klass==='any'?'Libro de secretos antiguos':'Libro de Lanzador ritual'),known,field('Ritual de fuente escrita',rituals),field('El DM confirma una fuente escrita y tiempo para copiar',confirm),copy,notice);host.append(box);
   }
   if(state.player.features?.feats?.some(f=>f.id==='wood-elf-magic')){
    group=el('details');group.className='dnd-sheet-details dnd-trace-group';
    allies=el('fieldset');dc=el('input');dc.type='number';dc.min='1';dc.max='100';dc.value='15';tracks=el('p');groupResult=el('p');groupResult.setAttribute('role','status');
    check=button('Tirar Sigilo del grupo',()=>{
     const value=Number(dc.value),ids=[...allies.querySelectorAll('input:checked')].map(n=>n.value);
     if(!Number.isSafeInteger(value)||value<1||value>100||!ids.length){groupResult.textContent='Elige participantes y la CD de Sigilo.';return;}
     let successes=0;
     const rows=ids.map(id=>{
      const covered=traceActive(id),who=id==='player'?state.player:mapActor(id),bonus=covered?10:0;
      const pc=id==='player'?rollTest('skill','stealth',value,{focus:true}):null;
      const nominal=globalThis.FHDndContent2014?.monsters?.[who.bestiaryId]?.proficiencies?.['skill-stealth']??Math.floor((who.abilities.dex-10)/2);
      const die=()=>combat.rollDie(20,random),rolls=pc?pc.dice:[die(),...(sheet.poisoned(who)?[die()]:[])];
      const total=pc?.total??Math.min(...rolls)+nominal+bonus;
      if(total>=value)successes++;
      return (id==='player'?'Tu personaje':creatureLabel(who))+' '+total+(covered?' (+10)':'')+' · '+(total>=value?'éxito':'fallo');
     });
     groupResult.textContent=(successes*2>=ids.length?'El grupo supera la CD. ':'El grupo no supera la CD. ')+rows.join(' / ')+'.';
    });
    group.append(el('summary','Pasar sin rastro · Sigilo del grupo'),tracks,allies,field('CD de Sigilo del grupo',dc),check,groupResult);host.append(group);
   }
   return {update(){
    if(known){
     const b=M.ritualBook(state.player);known.textContent='Libro de '+(b.klass==='any'?'rituales de todas las clases':globalThis.FH_DND_CONTENT_TEXT?.classNames?.[b.klass]||b.klass)+
      ': '+b.known.concat(b.copied).map(name).join(', ')+'. Nivel máximo para copiar: '+b.level+'.';
     syncMapSelect(rituals,b.options.map(x=>({id:x.id,label:name(x.id)+' · '+x.level*50+' PO · '+x.level*2+' h'})),'Elige un ritual escrito');
     copy.disabled=!!state.creatureTurns||!rituals.value||!confirm.checked;
    }
    if(group){
     const ids=['player',...mapIds().filter(id=>mapActor(id)?.hp>0)],key=ids.join('|');
     if(key!==memo){
      const previous=new Set([...allies.querySelectorAll('input:checked')].map(n=>n.value));
      allies.replaceChildren(...ids.map(id=>{const n=el('input');n.type='checkbox';n.value=id;n.checked=memo===undefined?id==='player':previous.has(id);
       return field(id==='player'?'Tu personaje':creatureLabel(mapActor(id))+' · '+id,n);}));
      memo=key;
     }
     const names=ids.filter(traceActive).map(id=>id==='player'?'Tu personaje':creatureLabel(mapActor(id)));
     tracks.textContent=names.length?names.join(', ')+': +10 a Sigilo. Sólo dejan rastros por medios mágicos.':'No hay participantes cubiertos por el conjuro.';
    }
   }};
  }
  function rollTest(kind,id,dc=12,options={}){
   if(closed||!sheet.valid(state.player))return null;
   try{
    const beforeEffects=JSON.stringify(state.player.warlockEffects),base=sheet.testD20(state.player,kind,id,{dc,random,...options});
    if(beforeEffects!==JSON.stringify(state.player.warlockEffects)){syncCurses(state,readMinute());state.revision++;try{save();}catch{}updateHud();}
    const bonus=kind==='skill'&&id==='stealth'&&traceActive('player')?10:0;
    const raw=bonus?{...base,modifier:base.modifier+bonus,total:base.total+bonus,success:base.total+bonus>=dc}:base;
    const fate=pcFortune(raw,sheet.testFlags(state.player,kind,id,options),kind==='save'?'salvación':'prueba');
    let result=fate===raw?raw:{...fate,total:fate.roll+raw.modifier,success:fate.roll+raw.modifier>=raw.dc};
    if(kind!=='save'){const ability=kind==='skill'?sheet.SKILLS[id]:kind==='tool'?options.ability:id,roll=globalThis.FHDndSpellEffects?.checkFloor(state.player,ability,result.roll)??result.roll;result={...result,roll,total:roll+result.modifier,success:roll+result.modifier>=dc};}
    const m=kind==='skill'&&combat.skillManeuver(id)?combat.spendManeuver(state.player,combat.skillManeuver(id),{choose:chooseManeuver,random}):null;
    if(m){
     const total=result.total+m.face;
     result={...result,modifier:result.modifier+m.face,total,success:total>=dc};
     state.revision++;try{save();}catch{}updateHud();
    }
    result=combat.talismanRoll(state,'player',kind==='save'?'save':'check',result,{choose:chooseTalisman,random});
    if(result.talisman){state.revision++;try{save();}catch{}updateHud();}
    const label=testLabel(kind,id,options);
    if(!options.focus){notice(globalThis.FH_DND_TEXT?.automaticResult?.(result)||'',1800);rollUI?.show?.(label,result);}
    return result;
   }catch(error){notice(globalThis.FH_DND_TEXT?.invalidTest||'',1500);return null;}
  }
  function requestTest(kind,id,dc=12,options={}){
   options={subjectId:hud?.select?.value,...options};
   if(closed)return null;if(!rollUI){if(doc?.defaultView){notice(globalThis.FH_DND_TEXT?.rollUnavailable||'',1800);return null;}return rollTest(kind,id,dc,options);}
   try{
    const revision=state.revision,modifier=sheet.bonus(state.player,kind,id,options);
    const testOptions=sheet.testFlags(state.player,kind,id,options);
    const label=testLabel(kind,id,options);
    globalThis.FHPlayerMenu?.close?.(false);
    return rollUI.request({label,modifier,dc,knownDifficulty:options.knownDifficulty!==false,outcomeOnly:options.focus===true,onCancel:options.onCancel,...testOptions},physicalDice=>{
     if(closed||state.revision!==revision||sheet.bonus(state.player,kind,id,options)!==modifier){notice(globalThis.FH_DND_ROLL_TEXT.invalid,1800);options.onCancel?.();return null;}
     const result=rollTest(kind,id,dc,{...testOptions,ability:options.ability,subjectId:options.subjectId,focus:options.focus===true,...(physicalDice?{dice:physicalDice}:{})});options.onResult?.(result);return result;
    });
   }catch{notice(globalThis.FH_DND_TEXT?.invalidTest||'',1500);return null;}
  }
  // Only explicit bestiary knowledge authorizes a percentage. Never infer hidden CA.
  function selectedAttackMode(){return hud?.power.checked?(combat.canSharpshoot(state.player)?'sharpshooter':combat.canPowerAttack(state.player)?'great-weapon-master':undefined):undefined;}
  function targetInfo(targetId){
   if(!targetId||!readTarget(targetId))return null;
   const book=state.bestiary,entry=book?.carried===true&&Object.hasOwn(book.entries||{},targetId)?book.entries[targetId]:null;
   const profile=combat.attackProfile(state.player,{attackMode:selectedAttackMode()}),T=globalThis.FH_DND_TEXT;
   if(!Number.isSafeInteger(entry?.armorClass)||entry.armorClass<1||entry.armorClass>100)return Object.freeze({known:false,text:T?.unknownTarget||''});
   const probability=sheet.hitChance(profile.attackBonus,entry.armorClass,combat.attackRollFlags(state.player,null,{disadvantage:profile.disadvantage}).disadvantage);
   return Object.freeze({known:true,chance:probability,text:T?.hitChance?.(probability)||''});
  }
  function receiveFocus(spec,settle){
   if(!rollUI||closed)return false;
   const revision=state.revision;
   const run=id=>{
    if(closed||state.revision!==revision||!spec.choices.includes(id)){settle(null);return false;}
    const ok=requestTest('skill',id,spec.dc,{...spec,focus:true,onCancel:()=>settle(null),onResult:r=>settle(r?.success)});
    if(ok!==true)settle(null);return ok;
   };
   if(spec.choices.length===1)return run(spec.choices[0]);
   const ok=rollUI?.choose?.(spec.choices.map(id=>({id,label:globalThis.FH_DND_TEXT?.skillName?.(id)||id})),run,()=>settle(null));
   return ok===true;
  }
  function observeFocus(event){
   if(closed||event.characterId===playerId||!doc||!globalThis.FHDndRollUI)return;
   let ui=publicRolls.get(event.characterId);
   if(!ui){ui=globalThis.FHDndRollUI.create({document:doc,text:globalThis.FH_DND_ROLL_TEXT,readHead:()=>readActorHead(event.characterId)});publicRolls.set(event.characterId,ui);}
   ui.show('',{success:event.success},{outcomeOnly:true});
  }
  const detachFocus=focusDirector?.register(playerId,{receive:receiveFocus,observe:observeFocus});
  function requestAttack(targetId){return playerAttack(targetId);}
  function onKey(event){
   if(event.key?.toLowerCase()!=='f'||event.repeat||event.altKey||event.ctrlKey||
    event.metaKey||/^(input|textarea|select)$/i.test(event.target?.tagName||''))return;
   if(event.target?.isContentEditable)return;
   event.preventDefault();requestAttack(hud?.select.value||undefined);
  }
  if(doc?.body&&typeof doc.createElement==='function'){
   const box=doc.createElement('section'),title=doc.createElement('h4'),
    status=doc.createElement('span'),stats=doc.createElement('div'),select=doc.createElement('select'),
    weapon=doc.createElement('select'),button=doc.createElement('button'),help=doc.createElement('small'),
    dc=doc.createElement('input'),saveSelect=doc.createElement('select'),
    skillSelect=doc.createElement('select'),saveButton=doc.createElement('button'),
    skillButton=doc.createElement('button');
   const t=globalThis.FH_DND_TEXT||{},U=t.ui||{};
   box.setAttribute('aria-label',t.title||'Combate DnD');
   box.className='fh-dnd-status';
   title.className='dnd-sheet-kicker';
   status.className='dnd-sr-only';
   stats.className='fh-dnd-stats';
   title.textContent=t.title||'Combate DnD';button.type='button';button.textContent=t.attack||'Atacar';
   help.textContent=t.hint||'';select.setAttribute('aria-label',t.selectTarget||'Seleccionar blanco');
   weapon.setAttribute('aria-label',t.selectAttack||'Ataque o arma DnD');
   dc.type='number';dc.min='1';dc.max='100';dc.value='12';
   dc.setAttribute('aria-label',t.dc||'Dificultad (CD)');
   saveSelect.setAttribute('aria-label',t.saveSelect||'Salvación');
   skillSelect.setAttribute('aria-label',t.skillSelect||'Habilidad');
   for(const ability of sheet.ABILITIES){
    const option=doc.createElement('option');
    option.value=ability;option.textContent=t.saveName?.(ability)||ability;
    saveSelect.append(option);
   }
   for(const skill of Object.keys(sheet.SKILLS)){
    const option=doc.createElement('option');
    option.value=skill;option.textContent=t.skillName?.(skill)||skill;
    skillSelect.append(option);
   }
   saveSelect.value='dex';skillSelect.value='perception';
   saveButton.type='button';saveButton.textContent=t.rollSave||'Tirar salvación';
   skillButton.type='button';skillButton.textContent=t.rollSkill||'Tirar habilidad';
   const make=(tag,cls,text)=>{const node=doc.createElement(tag);node.className=cls;
    if(text!==undefined)node.textContent=text;return node;};
   const field=(label,control)=>{const node=make('label','dnd-field');
    node.append(make('span','dnd-field-label',label),control);return node;};
   const layout=make('div','dnd-sheet-layout'),sidebar=make('aside','dnd-sheet-tools');
   const action=make('section','dnd-action-panel'),tests=make('details','dnd-test-panel');
   const targetInfoNode=make('p','dnd-target-info');targetInfoNode.setAttribute('role','status');
   const notation=doc.createElement('select');notation.setAttribute('aria-label',U.damageNotation);
   for(const [value,label]of [['range',U.rangeNotation],['dice',U.diceNotation]]){const option=make('option','',label);option.value=value;notation.append(option);}
   notation.value=classic()?'dice':'range';notation.addEventListener('change',()=>{state.preferences={...state.preferences,damageNotation:notation.value==='dice'?'dice':'range'};try{save();}catch{}updateHud();});
   const power=make('input','dnd-power-attack');power.type='checkbox';
   const powerField=field('Maestro de armas a dos manos: −5 al ataque, +10 al daño',power);
   const cover=make('select','dnd-target-cover');cover.setAttribute('aria-label','Cobertura del blanco frente a ti · DM');
   for(const [id,text]of [['none','Sin cobertura'],['half','Media cobertura (+2 a CA)'],['three-quarters','Tres cuartos (+5 a CA)'],['full','Total: impide apuntar']]){
    const option=make('option','',text);option.value=id;cover.append(option);
   }
   cover.onchange=()=>{
    const actor=mapActor(select.value);if(!actor)return;
    actor.mapParticipant.cover=cover.value;state.revision++;
    try{save();}catch{}updateHud();
   };
   power.addEventListener('change',updateHud);
   action.append(make('h5','dnd-group-title',U.combat),field(t.selectAttack,weapon),powerField,
    field(t.selectTarget,select),field('Cobertura del blanco frente a ti · DM',cover),targetInfoNode,button,field(U.damageNotation,notation));
   button.className='dnd-attack-button';
   const escape=make('button','dnd-web-escape','Soltarse de la telaraña · Fuerza CD 12');
   escape.type='button';escape.hidden=true;
   escape.addEventListener('click',()=>{try{escapeWeb();}catch{notice('Solo podés soltarte con una acción disponible en tu turno.',2000);}});
   const dodgeButton=make('button','dnd-dodge','Esquivar');dodgeButton.type='button';
   dodgeButton.onclick=()=>{
    if(closed)return;const revision=state.revision;
    try{
     const next=bestiary.dodge(state,{revision,actorId:'player',id:sessionId+':dodge:'+(++sequence)},{
      random,maximizeHealingDice:maximizeHealingDice(),chooseHitDie:({sides})=>doc.defaultView?.confirm?.('¿Gastar un dado de golpe (d'+sides+') para curarte con Fortaleza enana?')
     });
     if(closed||state.revision!==revision)return;
     const result=commitCreature(next).lastDodge;
     const healed=result.hitDie?' Fortaleza enana: recuperaste '+result.hitDie.healed+' PG.':'';
     notice((result.active?'Esquivás hasta el inicio de tu próximo turno.':'Gastaste tu acción en Esquivar, pero no obtenés la defensa.')+healed,2700);
    }catch{notice('No tenés una acción disponible para Esquivar.',2000);}
   };
   const dodgeStatus=make('small','dnd-dodge-status','Esquivando hasta tu próximo turno');
   const polearm=make('button','dnd-polearm-butt','Golpear con el extremo del arma (acción adicional)');
   polearm.type='button';polearm.onclick=()=>playerAttack(select.value||undefined,'polearm');
   const greatWeaponBonus=make('button','dnd-great-weapon-bonus','Atacar de nuevo (acción adicional)');
   greatWeaponBonus.type='button';greatWeaponBonus.title='Maestro de armas a dos manos';
   greatWeaponBonus.onclick=()=>playerAttack(select.value||undefined,'great-weapon');
   const handFollowups={};
   for(const [mode,label] of [['two-weapon','Atacar con la otra arma (acción adicional)'],['hand-crossbow-bonus','Disparar ballesta de mano (acción adicional)'],['throw-weapon','Lanzar arma empuñada'],['throw-offhand','Lanzar la otra arma (acción adicional)']]){
    const btn=make('button','dnd-hand-followup',label);btn.type='button';btn.hidden=true;
    btn.onclick=()=>playerAttack(select.value||undefined,mode);handFollowups[mode]=btn;
   }
   const claws=make('button','','Extender garras dracónicas');
   claws.type='button';claws.onclick=toggleClaws;
   if(state.player.features?.feats?.some(f=>f.id==='dragon-hide'))action.append(claws);
   action.append(polearm,greatWeaponBonus,...Object.values(handFollowups),escape,dodgeButton,dodgeStatus);
   const saveRow=make('div','dnd-roll-row'),skillRow=make('div','dnd-roll-row');
   saveRow.append(field(t.saveSelect,saveSelect),saveButton);
   skillRow.append(field(t.skillSelect,skillSelect),skillButton);
   const impersonation=make('input','dnd-impersonation');impersonation.type='checkbox';
   const actorOption=field('Actor: me hago pasar por otra persona',impersonation);
   const visualDim=make('input');visualDim.type='checkbox';
   const dimField=field('Percepción visual en luz tenue',visualDim);
   visualDim.setAttribute('aria-label','Percepción visual en luz tenue');
   skillRow.append(actorOption,dimField);
   tests.append(make('summary','',U.tests),field(t.dc,dc),saveRow,skillRow,help);
   skillSelect.addEventListener('change',updateHud);
   let practice=null;
   if(practiceMap){
    const panel=make('details','dnd-opportunity-practice'),status=make('p','','');
    status.setAttribute('role','status');
    panel.append(make('summary','','Práctica de oportunidades'),make('p','','Ensayo local: mueve a la criatura hostil y decide si reaccionar. En tu turno también puedes elegirla como blanco.'));
    const control=(label,fn)=>{
     const b=make('button','',label);b.type='button';
     b.addEventListener('click',()=>{try{fn();}catch{notice('Ese paso no es válido: comprobá el turno, la distancia y los obstáculos.',2400);}});
     panel.append(b);return b;
    };
    const start=control('Iniciar práctica de oportunidades',startPractice);
    const moves=[control('Acercar criatura 5 ft',()=>stepPractice(-1)),control('Alejar criatura 5 ft',()=>stepPractice(1)),
     control('Destrabarse y alejar 5 ft',()=>stepPractice(1,'walk',true)),control('Empujar criatura 5 ft',()=>stepPractice(1,'forced')),
     control('Teleportar criatura 5 ft',()=>stepPractice(1,'teleport'))];
    for(const b of moves.slice(0,3))b.dataset.walk='1';
    moves[2].dataset.disengage='1';
    const advance=control('Pasar turno de práctica',advancePractice),finish=control('Finalizar práctica',finishPractice);
    panel.append(status);sidebar.append(panel);practice={start,moves,advance,finish,status};
   }
   const poisonContext=make('input');poisonContext.type='checkbox';
   poisonContext.setAttribute('aria-label','Esta salvación evita quedar Envenenado');
   if(sheet.infernalPoisonSave(state.player,true))tests.append(field('Esta salvación evita quedar Envenenado',poisonContext));
   sidebar.append(action,tests);
   let mapEncounter=null;
   if(participants&&teleportWorld&&globalThis.FHDndFeyStep){
    const details=make('details','dnd-sheet-details dnd-map-participants'),catalog=make('select'),relation=make('select'),
     turn=make('p','dnd-target-info'),result=make('p','dnd-target-info');
    result.setAttribute('role','status');
    function addOption(list,id,text){const o=make('option','',text);o.value=id;list.append(o);}
    catalog.setAttribute('aria-label','Criatura de D&D');relation.setAttribute('aria-label','Relación de la criatura');
    addOption(catalog,'','Elige una criatura');addOption(relation,'','Elige una relación');
    const names=globalThis.FH_DND_BESTIARY_TEXT?.names||{};
    for(const m of bestiary.search({},names))addOption(catalog,m.id,names[m.id]||m.id);
    for(const [id,name]of Object.entries(participants.relations))addOption(relation,id,name);
    const control=(text,run)=>{const b=make('button','',text);b.type='button';b.onclick=run;return b;};
    const place=control('Colocar criatura en el mapa',()=>{
     if(!catalog.value||!relation.value){result.textContent='Elige especie y relación.';return;}
     placeMapCreature(catalog.value,relation.value,result);
    });
    const free=make('input');free.type='checkbox';free.setAttribute('aria-label','El DM confirma una mano libre');
    const oppose=make('select');oppose.setAttribute('aria-label','Defensa de la criatura');
    addOption(oppose,'athletics','Atletismo');addOption(oppose,'acrobatics','Acrobacias');
    function tryHold(mode){
     try{
      if(!canTarget(hud.select.value,readPlayer(),5))throw Error();
      const plan=participants.attempt(state,{targetId:hud.select.value,position:readPlayer(),mode,freeHand:free.checked,opponentSkill:oppose.value,chooseLuck,allyFortune,fearSourceVisible:canSeeFearSource(mapActor(hud.select.value)),random});
      motion?.protect(plan,hud.select.value,true);motion?.resetStraight(plan);
      const resolved=commitCreature(plan).lastMapGrapple;
      const scores=resolved.player?'Atletismo '+resolved.player.total+' contra '+resolved.opponent.total+'. ':'La criatura no puede oponerse. ';
      result.textContent=scores+(resolved.success?(mode==='pin'?'Ambos quedan Apresados.':'La criatura queda Agarrada.'):'No cambió el agarre.');
     }catch{result.textContent='Necesitas una criatura válida, en alcance y una acción disponible. Confirma una mano libre para agarrar.';}
    }
    const grab=control('Agarrar criatura',()=>tryHold('grab')),
     pin=control('Inmovilizar a la criatura agarrada',()=>tryHold('pin')),
     bonus=control('Agarrar como acción adicional',()=>tryHold('bonus')),
     drop=control('Soltar criatura',()=>{try{commitCreature(participants.drop(state));result.textContent='Soltaste a la criatura.';}catch{}});
    details.append(make('summary','','Criaturas del mapa · DM'),turn,field('Criatura de D&D',catalog),
     field('Relación de la criatura',relation),place,make('p','dnd-target-info','Selecciona el blanco en Combate. El DM confirma una mano libre y elige Atletismo o Acrobacias para la criatura.'),
     field('El DM confirma una mano libre',free),field('Defensa de la criatura',oppose),grab);
    if(state.player.features?.feats?.some(f=>f.id==='grappler'))details.append(pin);
    if(state.player.features?.feats?.some(f=>f.id==='tavern-brawler'))details.append(bonus);
    const near=control('Acercar criatura del turno',()=>stepMapCreature(-1,false,result)),
     away=control('Alejar criatura del turno',()=>stepMapCreature(1,false,result)),
     disengage=control('Destrabarse y alejar criatura del turno',()=>stepMapCreature(1,true,result));
    const effects=make('p','dnd-target-info'),strikes=make('select'),strikeTargets=make('select');
    const strike=control('Ejecutar ataque de criatura',()=>mapCreatureStrike(mapEncounter));
    strikes.setAttribute('aria-label','Ataque de la criatura del turno');
    strikeTargets.setAttribute('aria-label','Blanco del ataque de criatura');
    strikes.onchange=strikeTargets.onchange=updateHud;
    const surprise=make('input'),unseen=make('input'),order=make('p','dnd-initiative-result');
    surprise.type=unseen.type='checkbox';
    surprise.setAttribute('aria-label','El DM confirma que mi personaje no detectó la emboscada');
    unseen.setAttribute('aria-label','El DM confirma que mi personaje no ve a este atacante');
    const initiative=control('Tirar iniciativa y empezar combate',()=>{
     try{startMapEncounter(true);}catch{result.textContent='Coloca una criatura con PG antes de empezar.';}
    });
    const rearm=control('Recoger arma soltada · DM',()=>{
     const t=state.creatureTurns,id=t?.order[t.at],a=mapActor(id),p=a?.martialDropped?.position;
     if(!t?.active||!a?.martialDisarmed||t.martialPickedUp===id||participants.distance(p,a.mapParticipant.position)>5+1e-8)return;
     const n=JSON.parse(JSON.stringify(state));delete n.actors[id].martialDisarmed;delete n.actors[id].martialDropped;n.creatureTurns.martialPickedUp=id;
     n.revision++;commitCreature(n);result.textContent='El arma está de nuevo empuñada.';
    });
    const stand=control('Levantar criatura derribada',()=>{try{commitCreature(participants.stand(state,state.creatureTurns.order[state.creatureTurns.at]));result.textContent='Se levantó usando la mitad de su velocidad.';}catch{result.textContent='No puede levantarse en este turno.';}});
    details.append(drop,stand,rearm,field('El DM confirma que mi personaje no detectó la emboscada',surprise),initiative,order,near,away,disengage,effects,field('Ataque de la criatura del turno',strikes),
     field('Blanco del ataque de criatura',strikeTargets),field('El DM confirma que mi personaje no ve a este atacante',unseen),strike,result);sidebar.append(details);
    const npcSpellPanel=make('details','dnd-map-spells'),npcSpells=make('select'),npcAffects=make('input'),npcMount=make('input');
    npcSpells.setAttribute('aria-label','Conjuro de la criatura del turno');npcAffects.type=npcMount.type='checkbox';
    npcAffects.setAttribute('aria-label','Resolver salvación de mi personaje contra este conjuro');
    npcMount.setAttribute('aria-label','Resolver salvación de la montura contra el área');
    npcSpells.onchange=()=>{npcAffects.checked=false;npcMount.checked=false;updateHud();};
    const npcCast=control('Resolver conjuro de criatura',()=>mapCreatureSpell(mapEncounter));
    npcSpellPanel.append(make('summary','','Conjuros de criatura · DM'),field('Conjuro de la criatura del turno',npcSpells),
     field('Resolver salvación de mi personaje contra este conjuro',npcAffects),field('Resolver salvación de la montura contra el área',npcMount),npcCast);
    details.insertBefore(npcSpellPanel,result);
    mapEncounter={npcSpellPanel,npcSpells,npcAffects,npcMount,npcCast,rearm,turn,place,grab,pin,bonus,drop,near,away,disengage,effects,strikes,strikeTargets,strike,result,surprise,unseen,initiative,order,stand};
   }

   let grapple=null;
   if(globalThis.FHDndGrapple){
    const G=globalThis.FHDndGrapple,section=make('details','dnd-sheet-details dnd-grapple');
    section.append(make('summary','','Agarre de mesa'));
    const grabStatus=make('p','dnd-target-info',''),result=make('p','dnd-target-info','');result.setAttribute('role','status');
    const skill=make('select');skill.setAttribute('aria-label','Habilidad para zafarse');
    for(const id of ['athletics','acrobatics']){const opt=make('option','',t.skillName?.(id)||id);opt.value=id;skill.append(opt);}
    const rival=make('input');rival.type='number';rival.min='-30';rival.max='100';rival.step='1';rival.setAttribute('aria-label','Total de Atletismo del rival');
    const set=value=>{try{commitCreature(G.setGrapple(state,value));result.textContent=value?'El agarre impide que te muevas.':'El agarre terminó.';}catch{result.textContent='No se guardó el cambio de agarre.';}};
    const apply=make('button','','El DM confirma el agarre'),release=make('button','','El DM da por terminado el agarre'),check=make('button','','Zafarse del agarre');
    for(const b of [apply,release,check])b.type='button';
    apply.onclick=()=>set(true);release.onclick=()=>set(false);
    check.onclick=()=>{
     if(rival.value===''){result.textContent='El DM indica el total de la prueba de Atletismo de quien te agarra.';return;}
     try{
      const next=G.escape(state,{skill:skill.value,opposingTotal:Number(rival.value),random,chooseLuck});
      const resolved=commitCreature(next).lastGrappleEscape;
      time?.action();
      result.textContent=(t.skillName?.(resolved.skill)||resolved.skill)+': '+resolved.dice.join('/')+
       (resolved.dice.length>1?' → '+resolved.roll:'')+(resolved.bonus<0?' − ':' + ')+Math.abs(resolved.bonus)+' = '+resolved.total+
       ' contra '+resolved.opposingTotal+'. '+(resolved.success?'Te zafaste.':resolved.tie?'Empate: sigues agarrado.':'Sigues agarrado.');
     }catch{result.textContent='Necesitas una acción disponible y un total válido del rival.';}
    };
    section.append(make('p','dnd-target-info','El DM confirma un agarre de la escena. Para zafarte, usa una acción y supera el Atletismo de quien te agarra.'),
     grabStatus,apply,release,field('Habilidad para zafarse',skill),field('Total de Atletismo del rival',rival),check,result);
    sidebar.append(section);grapple={status:grabStatus,apply,release,check};
   }

   const fey=make('button','','Paso brumoso · Elegir destino'),feyBalance=make('p','dnd-fey-balance','');
   let feyMethod=null;const step=globalThis.FHDndFeyStep,hasTouched=step?.touched(state.player);
   fey.type='button';fey.onclick=startFeyStep;
   if(teleportWorld&&(step?.balance(state.player)||hasTouched)){
    const section=make('details','dnd-sheet-details dnd-fey-step');
    section.append(make('summary','',hasTouched?'Toque feérico · Paso brumoso':'Teletransportación feérica'),feyBalance);
    if(hasTouched){
     feyMethod=make('select');feyMethod.setAttribute('aria-label','Cómo lanzar Paso brumoso');
     section.append(field('Cómo lanzar Paso brumoso',feyMethod));
    }
    section.append(fey);sidebar.append(section);
   }

   keenMind=globalThis.FHDndKeenMind?.mount({document:doc,host:sidebar,readActor:()=>state.player,
    readClock:()=>time?.view(),readYaw,cycle:()=>globalThis.FHNaturalLight?.daylightCycle,
    scope:[identity.mapId,playerId]});
   const toolIds=[...new Set([...(globalThis.FHDndSupplements?.tools||[]),...(Array.isArray(state.player.tools)?state.player.tools:[])])];
   if(toolIds.length){
    const tools=make('details','dnd-sheet-details dnd-tool-check'),tool=make('select'),ability=make('select'),roll=make('button','','Tirar con herramienta');
    const toolDc=make('input'),summary=make('p','dnd-target-info','');
    toolDc.type='number';toolDc.min='1';toolDc.max='100';toolDc.value='12';
    tool.setAttribute('aria-label','Herramienta');
    ability.setAttribute('aria-label','Característica de la prueba');
    toolDc.setAttribute('aria-label','Dificultad de herramienta (CD)');
    const addOption=(list,id,label)=>{const option=make('option','',label);option.value=id;list.append(option);};
    addOption(tool,'','Elige una herramienta');
    addOption(ability,'','Elige la característica');
    for(const id of toolIds.sort((a,b)=>toolName(a).localeCompare(toolName(b),'es')))addOption(tool,id,toolName(id));
    for(const id of sheet.ABILITIES)addOption(ability,id,t.saveName?.(id)||id);
    roll.type='button';roll.disabled=true;
    const update=()=>{
     roll.disabled=!tool.value||!ability.value;
     summary.textContent=tool.value?(sheet.trainedTool(state.player,tool.value)?'Con competencia':'Sin competencia'):'';
    };
    tool.onchange=ability.onchange=update;
    roll.onclick=()=>requestTest('tool',tool.value,Number(toolDc.value),{ability:ability.value});
    tools.append(make('summary','','Pruebas con herramientas'),
     make('p','dnd-target-info','El DM confirma que tienes acceso a la herramienta y decide qué característica y dificultad usar. Solo se aplica una competencia.'),
     field('Herramienta',tool),field('Característica de la prueba',ability),field('Dificultad de herramienta (CD)',toolDc),summary,roll);
    sidebar.append(tools);
   }
   globalThis.FHDndSceneFeats?.mount({document:doc,host:sidebar,readActor:()=>state.player,authorId:playerId,random,fortune:pcFortune});
   globalThis.FHDndCiphers?.mount({document:doc,host:sidebar,actor:state.player,authorId:playerId,random});
   function mountDepartures(plan,origin){
    const riding=participants.riderMount(state),t=state.creatureTurns;
    if(!riding||!t?.active||t.practiceDisengaged)return plan;
    const events=mapIds().flatMap(id=>{
     const actor=mapActor(id),at=actor.mapParticipant.position;
     if(actor.mapParticipant.relation!=='hostile'||origin.floor!==at.floor||!bestiary.canReact(state,id)||actor.conditions?.includes('blinded'))return [];
     return simpleMapStrikes(actor).flatMap(action=>bestiary.reachCrossings(at,origin,plan.to,action.reach)
      .filter(e=>e.kind==='exit'&&practiceMap.canTraverse(at,e.position,'attack')).map(e=>({id,action,...e})));
    }).sort((a,b)=>a.t-b.t),done=new Set(),view=doc.defaultView;
    let next=plan.state,stop=plan.to;
    for(const e of events){
     if(done.has(e.id)||!bestiary.canReact(next,e.id))continue;
     done.add(e.id);
     const npc=next.actors[e.id],at=npc.mapParticipant.position,n=creatureLabel(npc);
     if(view?.confirm?.(n+' puede hacer un ataque de oportunidad al salir de su alcance. ¿Gastar su reacción?')!==true)continue;
     const seePC=(!combat.invisible(next.player)||bestiary.seesInvisible(npc,e.action.reach))&&!combat.hiddenFrom(next.player,e.id);
     let targetId=seePC&&view?.confirm?.('¿Atacar al jinete? Si no, el blanco será la montura.')===true?'player':riding.id;
     targetId=participants.redirectMountAttack(next,targetId,()=>view?.confirm?.('Combatiente montado: ¿recibir tú el ataque en lugar de la montura?'));
     const visible=targetId==='player'?!next.player.conditions?.includes('blinded')&&!combat.invisible(npc):
      !next.actors[riding.id].conditions?.includes('blinded')&&!combat.invisible(npc);
     next=bestiary.departureStrike(next,{actorId:e.id,targetId,actionId:e.action.id,id:sessionId+':mount-oa:'+(++sequence),revision:next.revision,mountedTravel:true,
      context:{melee:true,distanceFt:participants.distance(at,e.position),targetSeesAttacker:visible,unseenAttacker:!visible}},
      {confirmed:true,random,chooseEndurance,chooseTomb,chooseFade,chooseLuck,allyFortune,now:readMinute(),chooseReaction:event=>event.actorId==='player'&&chooseReaction?.(event),repulsionDestination,afterRepulsionReach});
     if(!next.player.hp||!next.actors[riding.id].hp){
      stop=e.position;next.actors[riding.id].mapParticipant.position=stop;next.player.mountedOn.point=stop;
      next.creatureTurns.practiceMovedFt=(t.practiceMovedFt||0)+participants.distance(origin,stop)+
       Math.min(participants.distance(origin,stop),participants.mountTerrainCost(origin,stop,p=>motion?.manualRough(state,p))+(zones?.terrainExtra(state,origin,stop,'rough')||0))+(zones?.terrainExtra(state,origin,stop,'special')||0);
      break;
     }
    }
    return {...plan,state:next,to:stop,feet:participants.distance(origin,stop)};
   }
   function mountRidingPanel(host){
    if(!participants||!teleportWorld||!practiceMap)return null;
    const panel=make('details','dnd-sheet-details dnd-mount'),sel=make('select'),mode=make('select'),line=make('p','dnd-target-info'),result=make('p','dnd-target-info');
    result.setAttribute('role','status');
    function btn(name,run){
     const b=make('button','',name);b.type='button';b.onclick=()=>{try{const message=run();if(message)result.textContent=message;}catch{result.textContent='No se pudo. Revisa turno, distancia, espacio libre y movimiento disponible.';}};return b;
    }
    function use(plan,move){
     const snapshot=JSON.parse(JSON.stringify(state));let undo=()=>{};
     try{if(move)undo=teleportWorld.move(plan.to);commitCreature(plan.state);}
     catch(error){
      undo();for(const key of Object.keys(state))if(!Object.hasOwn(snapshot,key))delete state[key];
      Object.assign(state,snapshot);throw error;
     }
    }
    const left=()=>state.creatureTurns?motion?.budget(state).left??combat.movementSpeed(state.player):combat.movementSpeed(state.player);
    const clear=(from,to,id)=>teleportWorld.canOccupy(to)&&!mapPositionOccupied(id,to,from)&&practiceMap.canTraverse(from,to,'walk');
    const choosePoint=(title,point,apply)=>{
     closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
     closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,point,apply,
      {title,prompt:'Elige suelo accesible en este piso.',cancelLabel:'Cancelar',quickDistances:[5]});
    };
    const ride=btn('Montar criatura',()=>{
     const mountId=sel.value,unit=mapActor(mountId),riderPoint=player();
     if(!unit||participants.distance(riderPoint,unit.mapParticipant.position)>5+1e-8)return 'Elige una criatura dispuesta a 5 ft o menos.';
     const ask=mode.value==='controlled'?'¿Acepta al jinete, tiene anatomía apta y está entrenada para llevarlo?':'¿Acepta al jinete y tiene anatomía apta? La criatura mantiene su iniciativa y sus acciones.';
     if(!doc.defaultView?.confirm?.(ask))return;
     const plan=participants.mounting(state,{mountId,mode:mode.value,riderPoint,remainingFt:left(),consent:true,bodyFits:true,trained:mode.value==='controlled',
      canOccupy:(to,from,id)=>!mapPositionOccupied(id,to,from)&&practiceMap.canTraverse(from,to,'walk')});
     use(plan,true);return 'Montaste a '+creatureLabel(unit)+' (costó '+plan.cost+' ft de tu movimiento).';
    });
    const off=btn('Desmontar',()=>choosePoint('Elegir casilla al desmontar',player,to=>{
     try{
      const mount=participants.riderMount(state),riderPoint=player();
      const plan=participants.mounting(state,{mountId:null,to,riderPoint,remainingFt:left(),canOccupy:(p,f)=>clear(f,p,mount?.id)});
      use(plan,true);result.textContent='Desmontaste (costó '+plan.cost+' ft de tu movimiento).';return null;
     }catch{return 'Elige suelo libre a 5 ft o menos y reserva la mitad de tu velocidad.';}
    }));
    const walk=btn('Mover la montura y al jinete',()=>choosePoint('Elegir destino de la montura',player,to=>{
     try{
      const origin=player(),roughCost=Math.min(participants.distance(origin,to),participants.mountTerrainCost(origin,to,p=>motion?.manualRough(state,p))+(zones?.terrainExtra(state,origin,to,'rough')||0))+(zones?.terrainExtra(state,origin,to,'special')||0);
      const plan=mountDepartures(participants.mountTravel(state,{riderPoint:origin,to,confirmed:true,canTraverse:clear,roughCost}),origin);
      use(plan,true);result.textContent='La montura y el jinete avanzaron '+Math.round(plan.feet*100)/100+' ft.';return null;
     }catch{return 'No hay paso o falta movimiento en el turno de la montura.';}
    }));
    const acts=[['dash','Correr con la montura'],['disengage','Destrabarse con la montura'],['dodge','Esquivar con la montura']].map(([id,label])=>btn(label,()=>{
     use(participants.mountTravel(state,{riderPoint:player(),action:id,confirmed:true}),false);return 'La montura gastó su acción.';
    }));
    sel.setAttribute('aria-label','Criatura para montar');mode.setAttribute('aria-label','Modo de la montura');
    syncMapSelect(mode,[{id:'controlled',label:'Controlada (entrenada)'},{id:'independent',label:'Independiente'}],'Elige el modo');
    panel.append(make('summary','','Monturas · DM'),field('Criatura para montar',sel),field('Modo de la montura',mode),ride,off,walk,...acts,line,result);
    host.append(panel);
    return {update(){
     const link=participants.riderMount(state),t=state.creatureTurns,own=!t||t.active&&t.order[t.at]==='player'&&!t.mountedShift,
      mountTurn=!t||t.active&&t.order[t.at]===link?.id&&!(t.mountTurnNotBefore>t.round);
     const mapReady=mapIds().some(id=>mapActor(id).hp>0&&mapActor(id).mapParticipant.relation!=='hostile');
     panel.hidden=!link&&!mapReady;
     syncMapSelect(sel,mapIds().filter(id=>mapActor(id).hp>0&&mapActor(id).mapParticipant.relation!=='hostile').map(id=>({id,label:creatureLabel(mapActor(id))+' · '+id})),'Elige una criatura');
     ride.disabled=!!link||!own;off.disabled=!link||!own;walk.disabled=!link||!mountTurn;
     for(const a of acts)a.disabled=!t||!mountTurn||link?.mode!=='controlled'||!bestiary.ownActionAvailable(state,link.id);
     line.textContent=link?'Montura: '+creatureLabel(link.actor)+' · '+(link.mode==='controlled'?'controlada':'independiente')+' · '+combat.movementSpeed(link.actor)+' ft.':'Sin montura.';
    }};
   }
   function repelFromEldritchBlast(next){
    const from=player(),M=globalThis.FHDndSpellActions;
    for(const [i,e] of (next.lastSpell?.events||[]).entries()){
     if(e.lethargyHit&&!next.creatureTurns?.lanceUsed&&next.actors[e.targetId]?.hp>0&&
      doc.defaultView?.confirm?.('Lanza del letargo: ¿reducir 10 ft la velocidad de '+creatureLabel(next.actors[e.targetId])+' hasta el final de tu siguiente turno?'))
      M.applyLethargy(next,i,true);
     if(e.hadarGrasp&&practiceMap){
      const plan=M.graspDestination(next,i,from);
      if(plan&&doc.defaultView?.confirm?.('Abrazo de Hadar: ¿atraer a '+creatureLabel(next.actors[e.targetId])+' 10 ft en línea recta?')){
       const moved=M.applyGrasp(next,i,from,({targetId,from:p,to})=>
        !mapPositionOccupied(targetId,to,p)&&!isPracticePositionOccupied(to)&&
        !Object.entries(next.actors).some(([id,a])=>id!==targetId&&a.hp>0&&a.mapParticipant&&participants.distance(to,a.mapParticipant.position)<2)&&
        practiceMap.canTraverse(p,to,'forced'));
       if(moved)(next.lastSpell.moves||(next.lastSpell.moves=[])).push({id:plan.targetId,from:plan.from,to:plan.to,feet:10});
       if(!moved)notice('El trayecto de Abrazo de Hadar está bloqueado.');
      }
     }
     if(!e.repelling||!mapActor(e.targetId)||!next.actors[e.targetId]?.hp)continue;
     const a=next.actors[e.targetId],p=a.mapParticipant.position,d=participants.distance(from,p);
     if(!Number.isFinite(d)||d<.01)continue;
     const raw=doc.defaultView?.prompt?.('Descarga repelente: empuja a '+creatureLabel(a)+' en línea recta hasta 10 ft. 0 o cancelar para dejarlo.','10');
     if(raw==null||!raw.trim())continue;
     const feet=Number(raw);if(!Number.isFinite(feet)||feet<=0||feet>10)continue;
     const to={x:p.x+(p.x-from.x)*feet/d,z:p.z+(p.z-from.z)*feet/d,floor:p.floor};
     if(mapPositionOccupied(e.targetId,to,p)||Object.entries(next.actors).some(([id,q])=>id!==e.targetId&&q.hp>0&&q.mapParticipant&&participants.distance(to,q.mapParticipant.position)<2)||!practiceMap.canTraverse(p,to,'forced')){notice('El empuje solicitado está bloqueado.');continue;}
     a.mapParticipant.position=to;e.pushedFt=feet;
     (next.lastSpell.moves||(next.lastSpell.moves=[])).push({id:e.targetId,from:p,to,feet});
    }
   }
   stopEncounter=globalThis.FHDndEncounterUI?.mount({host:sidebar,document:doc,read:()=>state,write:next=>{const old=JSON.parse(JSON.stringify(state));let undoSpellMove=null;try{const spell=globalThis.FHDndSpellActions?.attackRange(next.player,next.lastSpell?.spellId);
    if(spell?.ranged===false)for(const e of next.lastSpell.events||[])motion?.protect(next,e.targetId,true);
    const cast=old.lastSpell?.id!==next.lastSpell?.id;
    if(cast){const move=next.lastSpell?.moves?.find(m=>m.id==='player');if(move)undoSpellMove=teleportWorld.move(move.to);motion?.resetStraight(next);repelFromEldritchBlast(next);}syncSpellZones(next);combat.syncSpellVeil(next,readMinute());syncCurses(next,readMinute());zones?.expire(next,readMinute());for(const key of Object.keys(state))if(!Object.hasOwn(next,key))delete state[key];Object.assign(state,next);save();renderSpellZones();
    if(cast&&next.lastSpell?.ritual)advanceMinutes(next.lastSpell.ritualMinutes||10);else if(cast&&next.lastSpell?.castingMinutes&&(['regenerate','heroes-feast'].includes(next.lastSpell.spellId)||zones?.supported(next.lastSpell.spellId)))advanceMinutes(next.lastSpell.castingMinutes);else if(cast&&['1 action','1 bonus action'].includes(next.lastSpell?.castingTime))time?.action();else if(!next.creatureTurns&&next.lastSpellEscape&&old.lastSpellEscape?.revision!==next.lastSpellEscape.revision)time?.action();updateHud();}catch(e){undoSpellMove?.();Object.assign(state,old);throw e;}},notice,dm:false,chooseElven,choosePiercer,chooseFlamesDie,chooseLuck,allyFortune,chooseTomb,chooseFamiliarResistance,chooseTalisman,readPlayerPosition:player,readMinute,spellAttackContext,
    spellWorld:teleportWorld?{...zoneWorld,playerPosition:player,canMove:(from,to,id,next)=>{
     if(!practiceMap?.canTraverse(from,to,'forced')||!teleportWorld.canOccupy(to)||isPracticePositionOccupied(to))return false;
     if(id!=='player'&&participants.distance(to,player())<2)return false;
     return !Object.entries(next.actors).some(([other,a])=>other!==id&&a.hp>0&&a.mapParticipant&&participants.distance(to,a.mapParticipant.position)<2);
    }}:null,
    pickSpellArea:teleportWorld&&globalThis.FHDndSpellPicker?(request,confirm)=>{
     closeFeyPicker?.();closeFeyPicker=globalThis.FHDndSpellPicker.open({document:doc,world:{...teleportWorld,playerPosition:player},read:()=>state,request,confirm,resolvePlan:request.zoneMove?(s,point)=>zones.movePlan(s,{...request,point,now:readMinute()},zoneWorld):request.multiArea?(s,point,previous=[])=>{const W=globalThis.FHDndSpellSpatial;return W.resolve(s,{...request,spatial:{points:[...previous,point]}},zoneWorld,globalThis.FHDndSpellActions.spellReach(s.player,request.spellId,request.metamagic),{preview:true});}:request.orbMode?(s,point,previous=[])=>{const plan=globalThis.FHDndSpellOrbs.plan(s,{...request,orbPoints:[...previous,point]},zoneWorld,{initial:request.orbMode==='create',partial:true});return {area:plan.areas};}:request.weaponMode?(s,point)=>{const H=globalThis.FHDndSpellWeapons,p=H.plan(s,{...request,...(request.weaponMode==='create'?{spatial:{point}}:{destination:point}),targets:[]},zoneWorld,{initial:request.weaponMode==='create',rangeFt:globalThis.FHDndSpellActions.spellReach(s.player,request.spellId,request.metamagic)});return {area:p.area,weaponTargets:{count:globalThis.FHDndContent2014.spells[p.spellId].spell_weapon.attacks,candidates:p.candidates.map(id=>({id,label:id==='player'?s.player.name:s.actors[id].name||globalThis.FH_DND_BESTIARY_TEXT?.names[s.actors[id].bestiaryId]||id}))}};}:request.dragonMode?(s,point)=>{const M=globalThis.FHDndSpellActions,plan=M.dragonPlan(s,{actorId:request.actorId,...(request.dragonMode==='move'?{destination:point}:{destination:request.destination,direction:point})},{...teleportWorld,playerPosition:player});return {area:plan.area??{shape:'sphere',origin:teleportWorld.point(plan.point),size:2.286}};}:null,closeMenu:()=>globalThis.FHPlayerMenu?.close?.(false)});
    }:null})||(()=>{});
   clockHud=globalThis.FHDndClock?.mount({clock:time,host:sidebar,document:doc,text:t.time,onMode:clockControl,onRound:finishClockRound});
   const mountPanel=mountRidingPanel(sidebar),fantasyGear=mountFantasyGear(sidebar),partyPanel=mountPartyFeats(sidebar),poisonPanel=mountPoisoner(sidebar),healerPanel=mountHealer(sidebar),shovePanel=mountShoveFeats(sidebar);
   const invocationSenses=mountInvocationSenses(sidebar),undyingPanel=mountUndying(sidebar),sceneMagic=mountSceneMagic(sidebar),woodRitual=mountRitualAndWood(sidebar),skulker=mountSkulker(sidebar),martialPanel=mountMartial(sidebar);
   if(state.player.classId!=='unassigned'){
    const box=doc.createElement('details'),summary=doc.createElement('summary'),help=doc.createElement('p'),input=doc.createElement('input'),result=doc.createElement('p');
    box.className='dnd-sheet-details dnd-forced-sleep';summary.textContent='Sueño impuesto · DM';
    help.textContent='Sólo si un efecto de mesa causa sueño. No representa caída a 0 PG ni otras causas de inconsciencia.';
    input.type='number';input.min='0.1';input.max='1440';input.step='0.1';input.value='1';input.setAttribute('aria-label','Minutos de sueño impuesto');
    result.setAttribute('role','status');
    const control=(text,run)=>{const b=doc.createElement('button');b.type='button';b.textContent=text;b.onclick=run;return b;};
    box.append(summary,help,input,control('Resolver sueño impuesto por un efecto · DM',()=>{
     if(!doc.defaultView?.confirm?.('DM: ¿el efecto ya se resolvió y obliga al personaje a dormir?'))return;
     const n=JSON.parse(JSON.stringify(state));
     try{
      if(!combat.forcedSleep(n.player,{now:readMinute(),duration:+input.value})){
       result.textContent=combat.aspectOfMoon(n.player)?'Aspecto de la Luna impide el sueño.':'El personaje resiste el sueño.';return;
      }
      n.revision++;commitCreature(n);result.textContent='Sueño impuesto aplicado.';
     }catch{result.textContent='No se pudo aplicar el sueño impuesto.';}
    }),control('Terminar sueño impuesto · DM',()=>{
     const n=JSON.parse(JSON.stringify(state));if(!combat.endForcedSleep(n.player))return;
     n.revision++;commitCreature(n);result.textContent='Terminó el sueño impuesto.';
    }),result);sidebar.append(box);
   }
   const shellPanel=mountShellDefense(sidebar),bladesongPanel=mountBladesong(sidebar),expeditionPanel=mountExpeditionFeats(sidebar),armsPanel=mountArms(sidebar),ancestryPanel=mountAncestry(sidebar),motionPanel=mountMovement(sidebar),luckPanel=mountLuck(sidebar);
   const glossaryText=globalThis.FH_DND_RULES_TEXT;
   if(glossaryText){
    const glossary=make('details','dnd-glossary');glossary.append(make('summary','',glossaryText.glossary));
    for(const entry of Object.values(glossaryText.terms)){
     glossary.append(make('h5','dnd-group-title',entry.name),make('p','',entry.description),make('p','',entry.formula));
    }sidebar.append(glossary);
   }
   layout.append(stats,sidebar);box.append(title,status,layout);
   weapon.addEventListener('change',()=>{
    if(closed||!state.player.attacks.some(a=>a.id===weapon.value)||weapon.value==='dragon-claws'&&!sheet.dragonClawsExtended(state.player)||arms?.usablePrimary(state.player,weapon.value)===false)return;
    if(state.player.features?.class?.subclassId==='kensei'&&!Array.isArray(state.player.hands))state.player.hands=arms.held(state.player);
    state.player.activeAttackId=weapon.value;power.checked=false;
    state.revision++;try{save();}catch(error){console.error('[DnD] Guardado de arma:',error);}
    updateHud();
   });
   button.addEventListener('click',()=>requestAttack(select.value||undefined));
   saveButton.addEventListener('click',()=>{
    rollTest('save',saveSelect.value,Number(dc.value),{preventsPoisoned:poisonContext.checked});
    poisonContext.checked=false;
   });
   skillButton.addEventListener('click',()=>requestTest('skill',skillSelect.value,Number(dc.value),{scene:!actorOption.hidden&&impersonation.checked?'impersonation':null,visualLight:skillSelect.value==='perception'&&visualDim.checked?'dim':null}));
   doc.addEventListener('keydown',onKey);
   hud={box,status,stats,select,weapon,mapEncounter,mountPanel,fantasyGear,invocationSenses,undyingPanel,sceneMagic,woodRitual,skulker,martialPanel,partyPanel,poisonPanel,healerPanel,shovePanel,expeditionPanel,armsPanel,ancestryPanel,motionPanel,bladesongPanel,shellPanel,luckPanel,handFollowups,grapple,claws,fey,feyBalance,feyMethod,power,powerField,cover,button,escape,polearm,greatWeaponBonus,practice,dodge:dodgeButton,dodgeStatus,skillSelect,actorOption,impersonation,targetsKey:null,weaponKey:null,targetInfo:targetInfoNode};updateHud();
   setStatusView?.(host=>{host.querySelector?.('.fh-section-title')?.remove();host.append(box);});
  }
  return Object.freeze({
   tick(){if(!closed){if(syncSpellZones(state)){state.revision++;try{save();}catch{}}renderSpellZones();expireExplorationPoison();expireMageHand();expireThoughts();expireDragonFear();expireReactiveFeats();expireWoodMagic();if(combat.syncSpellVeil(state,readMinute())){state.revision++;try{save();}catch{}}syncMapGrapple();
   resolveRidingState();
   updateHud();}},
   attack:requestAttack,targetInfo,creatureAction,creatureTurn,escapeWeb,
   walkFraction:(a,b)=>participants?.riderMount(state)||globalThis.FHDndSpellActions?.advancedMoveAllowed?.(state,'player',a,b,zoneWorld,readMinute())===false?0:Math.min(motion?.fraction(state,a,b)??1,zones?.movementFraction(state,'player',a,b,zoneWorld,readMinute())??1),walkStep:trackWalk,walkFinish:finishWalk,
   canMove:()=>!closed&&liftAccess('player')&&combat.movementSpeed(state.player)>0&&!state.creatureTurns?.surprised?.includes('player')&&
    (!state.creatureTurns||!motion?.enabled(state)||motion.own(state)&&motion.budget(state).left>1e-7),occupied,
   canReact:id=>!closed&&bestiary.canReact(state,id),
   endEncounter:()=>commitCreature(bestiary.endEncounter(state,{id:sessionId+':end-encounter:'+(++sequence),revision:state.revision})),
   spendReaction:(actorId,id)=>commitCreature(bestiary.spendReaction(state,{actorId,id:id||sessionId+':reaction:'+(++sequence),revision:state.revision})),
   addCreature:(monsterId,id)=>commitCreature(bestiary.add(state,monsterId,id)),
   observeCreature:(monsterId,notes)=>commitCreature(bestiary.recordObservation(state,monsterId,{notes})),rollSave:(id,dc,options)=>rollTest('save',id,dc,options),
   rollSkill:(id,dc,options)=>requestTest('skill',id,dc,options),
   toggleStats(){if(closed)return false;statsVisible=!statsVisible;updateOverhead();return statsVisible;},
   getStatus:()=>Object.freeze({connected:!closed,closed,rulesetId:'dnd',characterId:playerId,statsVisible:!closed&&statsVisible}),
   close(){if(closed)return;closed=true;closeFeyPicker?.();zoneWorld?.renderSpellZones?.([]);zoneWorld?.renderSpellLights?.([]);participantMap?.clear?.();session.close();
    detachFocus?.();stopEncounter();
    for(const ui of publicRolls.values())ui.close();publicRolls.clear();
    targetFeedback?.close();
    overhead?.close();
    practiceMap?.render(null);
    rollUI?.close();
    clockHud?.close();
    if(hud){setStatusView?.(null);hud.box.remove();doc.removeEventListener('keydown',onKey);}}
  });
 }
 return Object.freeze({create,readStats});
});
