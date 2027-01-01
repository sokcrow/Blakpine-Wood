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
  random=Math.random,time=null,practiceMap=null,teleportWorld=null,participantMap=null,readYaw=()=>null,readHead=()=>null,focusDirector=null,readActorHead=()=>null,readTargetHead=()=>null,readWebContext=()=>null,chooseReaction=typeof window==='undefined'?null:event=>window.confirm(event.id==='shield'?'Te dan con '+event.total+'. ¿Lanzar Escudo? +5 a la CA hasta tu próximo turno; gasta un espacio de nivel '+event.level+' y tu reacción.':event.id==='defensive-duelist'?'¿Usar Duelista defensivo y gastar tu reacción para sumar +'+event.acBonus+' a la CA contra este ataque?':'¿Usar Segunda oportunidad y gastar tu reacción para que el atacante repita la tirada?')}={}){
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
  let table=null;const plainNotice=notice;notice=(text,ms)=>{plainNotice(text,ms);try{table?.record(text);}catch{}};
  // Los muros mágicos y las presas tragadas mandan sobre la vista, el paso y el alcance que da el mapa.
  let walls=null,grab=null,possess=null,control=null;
  const through=(world,rules)=>{if(!world)return world;return new Proxy(Object.isFrozen(world)?{...world}:world,{get(t,k){const f=t[k],r=Object.hasOwn(rules,k)?rules[k]:null;return r&&typeof f==='function'?function(...a){const v=f.apply(this,a);return v&&walls?.any()&&!r(...a)?false:v;}:f;}});};
  teleportWorld=through(teleportWorld,{canSee:(a,b)=>walls.open(a,b,'sight'),canOccupy:p=>!walls.stands(p.floor,p.x,p.z)});
  practiceMap=through(practiceMap,{canSee:(a,b)=>walls.open(a,b,'sight')&&walls.open(a,b,'shot'),canTraverse:(a,b,mode)=>mode==='teleport'?!walls.stands(b.floor,b.x,b.z):['walk','move','forced','jump'].includes(mode)?walls.fraction(a,b)>=1-1e-6:walls.open(a,b,'shot')});
  participantMap=through(participantMap,{canReach:(a,b)=>walls.open(a,b,'shot')});
  let closed=false,hud=null,clockHud=null,keenMind=null,sequence=0,restWindow=null,stopEncounter=()=>{},closeFeyPicker=null;
  function startFeyStep(choice){
   const fey=globalThis.FHDndFeyStep;
   const resource=typeof choice==='string'?choice:hud?.feyMethod?.value||fey?.key;
   if(closed||!fey||!teleportWorld||!fey.options(state.player).some(x=>x.key===resource))return;
   if(state.player.held?.inside){notice('Desde dentro no ves adónde saltar.',2200);return;}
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
     undo=world.move(target);state.player=plan.player;combat.reveal(state.player);globalThis.FHDndGrab?.release(state.player);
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
  const expanded=typeof module==='object'&&module.exports?require('./fh-dnd-expanded-feats.js'):globalThis.FHDndExpandedFeats,expandedText=typeof module==='object'&&module.exports?require('./fh-dnd-expanded-feat-strings.js'):globalThis.FH_DND_EXPANDED_FEAT_TEXT;
  if(expanded&&globalThis.FHDndContent2014)expanded.installContent(globalThis.FHDndContent2014,globalThis.FH_DND_BESTIARY_TEXT,globalThis.FH_DND_BESTIARY_ACTION_TEXT,globalThis.FHDndCreatureTraitData);
  let expandedDestination=null,expandedPanel=null;
  function expandedEnvironment(snapshot=state){
   const position=id=>id==='player'?(snapshot.player.expandedFeats?.pendingPosition||player()):snapshot.actors[id]?.mapParticipant?.position;
   const see=(from,to)=>{const a=position(from),b=position(to);return !!a&&!!b&&a.floor===b.floor&&teleportWorld?.canSee(a,b)===true&&!combat.invisible(to==='player'?snapshot.player:snapshot.actors[to]);};
   const occupy=(to,id,ignoreIds=[])=>!!teleportWorld?.canOccupy(to)&&!Object.entries(snapshot.actors).some(([key,a])=>key!==id&&!ignoreIds.includes(key)&&a.hp>0&&a.mapParticipant&&expanded.distance(to,a.mapParticipant.position)<2.3)&&
    (id==='player'||ignoreIds.includes('player')||expanded.distance(to,position('player'))>=2.3);
   return {now:readMinute(),random,yaw:readYaw(),position,canSee:see,canSeePoint:(from,to)=>teleportWorld?.canSee(from,to)===true,
    canOccupy:occupy,canTraverse:(from,to)=>practiceMap?.canTraverse(from,to,'forced')===true,
    forState:expandedEnvironment,
    destination:range=>expandedDestination&&expanded.distance(position('player'),expandedDestination)<=range+1e-8&&occupy(expandedDestination,'player')&&teleportWorld?.canSee(position('player'),expandedDestination)?expandedDestination:null,
    chooseChaosTarget:()=>{const ids=['player',...Object.keys(snapshot.actors)].filter(id=>id==='player'||snapshot.actors[id].hp>0&&see('player',id));const n=Number(doc.defaultView?.prompt?.(expandedText.names['cohort-of-chaos']+'\n'+ids.map((id,i)=>(i+1)+' · '+(id==='player'?expandedText.labels.own:creatureLabel(snapshot.actors[id]))).join('\n'),''));return ids[n-1]||null;},
    choose:(id,data)=>{
     const L=expandedText?.labels;if(!L)return false;
     if(id==='adept-of-the-white-robes'){
      const options=data.slots,n=Number(doc.defaultView?.prompt?.(L.ward+'\n'+options.map((x,i)=>(i+1)+' · '+globalThis.FH_DND_CONTENT_TEXT.slots(x.key.split(':').at(-1))).join('\n'),''));return options[n-1]?.key;
     }
     const label=({'gift-of-the-metallic-dragon':L.wings,'gift-of-the-chromatic-dragon':L.resistance,'righteous-heritor':L.soothe,'guile-of-the-cloud-giant':L.cloud,'gift-of-the-gem-dragon':L.gem,'fury-of-the-frost-giant':L.frost,'vigor-of-the-hill-giant':L.bulwark,'storm-save':expandedText.names['soul-of-the-storm-giant']+' · '+L.use})[id];
     return !!label&&doc.defaultView?.confirm?.(label)===true;
    }
   };
  }
  function moveExpanded(next){
   const to=next.player.expandedFeats?.pendingPosition;if(!to)return ()=>{};
   const undo=teleportWorld.move(to);delete next.player.webRestraint;delete next.player.expandedFeats.pendingPosition;expandedDestination=null;return undo;
  }
  function pickExpandedDestination(done,range=30){
   if(!teleportWorld||!globalThis.FHDndFeyStep)return;
   closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
   const origin=player();closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,player,to=>{
    const env=expandedEnvironment();if(expanded.distance(origin,to)>range+1e-8||!env.canOccupy(to,'player')||!env.canSeePoint(origin,to))return expandedText.labels.unavailable;
    done(to);return null;
   },{title:expandedText.labels.teleport,prompt:expandedText.labels.target,cancelLabel:expandedText.labels.cancel,quickDistances:[5,10,30]});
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
 function commitRest(next,{opening=false,spent=false,support,expireHexblade=false}={}){
  const priorPlayer=state.player,priorRevision=state.revision,priorWindow=restWindow,priorSupport=state.partySupport,priorActors=state.actors;
  try{
   if(opening&&expanded?.get(next,'vigor-of-the-hill-giant')){next.expandedFeats??={};next.expandedFeats.shortRest={spent:false,used:false};}
   if(spent&&next.expandedFeats?.shortRest)next.expandedFeats.shortRest.spent=true;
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
  const mapActor=id=>participants?.participant(state,id),M5=a=>globalThis.FHDndContent2014?.monsters?.[a.bestiaryId];
  const creatureFor=id=>id===practiceId?practiceActor():mapActor(id);
  const mapIds=()=>participants?.ids(state)||[];
  // Lo que lee el jugador: el nombre solo si ya se lo dijeron; si no, lo que su personaje ve («Guardia», «Aldeana»).
  // `real` es el nombre de verdad, para el DM y para la historia (los vecinos sí se conocen entre ellos).
  const creatureLabel=(p,real=false)=>(globalThis.FHDndNpc?.[real===true?'label':'seenAs'](p,globalThis.FH_DND_BESTIARY_TEXT?.names)||globalThis.FH_DND_BESTIARY_TEXT?.names?.[p.bestiaryId]||p.bestiaryId)+(p.possessed?' (posesión)':Object.values(p.warlockEffects||{}).some(e=>e.kind==='thrall')?' (bajo control)':'');
  function occupied(floor,x,z){return mapIds().some(id=>{const a=mapActor(id),p=a.mapParticipant.position;
   return a.hp>0&&(!a.held?.inside||a.held.orb)&&p.floor===floor&&Math.hypot(x-p.x,z-p.z)<.62;
  });}
  // Quién le cierra el paso al personaje. Los aliados nunca, y fuera de combate nadie que no sea hostil (5e: se puede
  // pasar por el espacio de una criatura no hostil); y si quedó encima de alguien, siempre puede apartarse.
  function blocks(floor,x,z){const at=player?.();return mapIds().some(id=>{const a=mapActor(id),p=a.mapParticipant.position,d=Math.hypot(x-p.x,z-p.z);
   if(!(a.hp>0)||a.held?.inside&&!a.held.orb||p.floor!==floor||d>=.62||a.mapParticipant.relation==='ally'||!state.creatureTurns&&a.mapParticipant.relation!=='hostile')return false;
   return !(at&&at.floor===floor&&Math.hypot(at.x-p.x,at.z-p.z)<.62&&d>=Math.hypot(at.x-p.x,at.z-p.z));
  });}
  let mapRenderKey=null;
  // Lo que se ve del personaje: su clase, su especie y lo que de verdad lleva puesto y en la mano.
  function heroLook(){const p=state.player,host=p.jar?.host&&state.actors[p.jar.host];if(host){const v=globalThis.FHDndNpc?.publicView(host);return {seed:v?.name||p.jar.host,name:v?.name||'',beingId:host.bestiaryId};}const made=p.features?.creation?.input,held=p.attacks?.find(a=>a.id===p.activeAttackId),pick=globalThis.FHDndArms?.held?.(p)?.find(Boolean),id=held&&!held.natural&&held.id!=='unarmed'?held.id:pick;return {seed:p.name||'héroe',name:p.name||'',classId:p.classId||'',speciesId:p.speciesId||made?.speciesId||made?.raceId||'human',subraceId:made?.subraceId||'',ancestry:made?.raceChoices?.ancestry||made?.ancestry||'',armorId:made?.armorId||'none',weaponId:id||'',shield:made?.shield===true};}
  // Regla principal: tu personaje solo percibe lo que tiene en línea de visión, con luz o visión en la oscuridad, y visible.
  function perceives(a,p=player()){try{if(!a||!p)return false;const q=a.mapParticipant.position;if(teleportWorld?.canSee(p,q)!==true||combat.invisible(a)&&bestiary.seesInvisible?.(state.player,participants.distance(p,q))!==true)return false;
   // Explorando, un hilo de vista por la rendija de una puerta no basta: hay que verle también un costado.
   const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);if(state.creatureTurns||d<4)return true;const k=.34/d;
   return teleportWorld.canSee(p,{...q,x:q.x-dz*k,z:q.z+dx*k})===true||teleportWorld.canSee(p,{...q,x:q.x+dz*k,z:q.z-dx*k})===true;}catch{return false;}}
  const lifeSeen=new Set();
  // El personaje aprende cómo se llama alguien porque se lo dice.
  function meet(id){const a=mapActor(id);if(!a?.npc||a.npc.met)return false;const n=JSON.parse(JSON.stringify(state));n.actors[id].npc.met=true;n.revision++;commitCreature(n);refreshMap();return true;}
  function refreshMap(){
   if(!participants)return;
   const M=globalThis.FHDndSpellActions,p=player(),now=readMinute(),spectral=M?.ghostGazeActive(state,now)===true;
   // Regla principal: solo se dibuja lo que tu personaje percibe (línea de visión, luz o visión en la oscuridad, invisibilidad).
   const sees=a=>perceives(a,p);
   const rows=mapIds().filter(id=>!mapActor(id).held?.ghost).map(id=>{const a=mapActor(id),view=sees(a),npc=globalThis.FHDndNpc?.publicView(a);return {id,...a.mapParticipant,species:a.bestiaryId,type:M5(a)?.type,size:M5(a)?.size,alive:a.hp>0,...(npc?{name:npc.name,...(npc.color?{color:npc.color}:{})}:{}),...(a.held?.aloft||a.held?.pit?{lift:a.held.aloft?2.3:-.95}:{}),
    spectral:spectral&&M.ghostSight(state,id,p,now)&&(!view||a.mapParticipant.cover==='full'),seen:view};}).map(r=>({...r,seen:r.seen||r.spectral}));lifeSeen.clear();for(const r of rows)if(r.seen)lifeSeen.add(r.id);
   const up=spectral?{x:p.x,z:p.z,floor:p.floor}:null;
   const key=JSON.stringify([rows,up]);// Un tropiezo al dibujar no puede deshacer lo que ya pasó en la partida.
   if(key!==mapRenderKey){mapRenderKey=key;try{participantMap.render(rows,up);}catch(error){console.error('[DnD mapa]',error);}}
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
   const flat=target&&p.floor===target.floor?Math.hypot(p.x-target.x,p.z-target.z)/.3048:null;return flat===null||!walls?.tall()?flat:walls.stretch(flat,'player',id);
  }
  function canTarget(id,p,reach){
   if(!creatureFor(id))return targetPort.canAttack(id,p,reach);
   const target=readTarget(id),distance=targetDistance(id,p);
   return mapActor(id)?.mapParticipant.cover!=='full'&&!grab?.outOfReach('player',id)&&!!target&&!p.inactive&&!p.sleeping&&!p.inElevator&&typeof distance==='number'&&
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
   return {id,distance,cover:mapActor(id)?.mapParticipant.cover||'none',adjacentHostile:adjacentHostile(),attackCannotSee:borrowed===false,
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
    return {actor:state.player,target:{...actual,attackCover:actual.mapParticipant?.cover||'none',attackDistance:targetDistance(target.id,player()),attackAttackerSeen:bestiary.seesInvisible(actual,targetDistance(target.id,player())),
     attackCannotSee:borrowedSight(target.id)===false,attackMountedAdvantage:!ranged&&(participants?.mountedMeleeAdvantage(state,target.id)===true||!!state.player.reckless&&weapon?.ability==='str'),rangedBeyondNormal:ranged&&targetDistance(target.id,player())>(thrown?.[0]||weapon.rangeFt)+1e-8,mapRangedDisadvantage:ranged&&adjacentHostile()}};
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
    img.src=new URL('./juego/assets/dnd-icons/'+folder+(folder==='' && id==='con' ? 'constitution' : id)+'.png',doc.baseURI).href;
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
    for(const balance of balances){if(expanded?.catalog[balance.key.split(':')[1]])continue;if(teleportWorld&&[globalThis.FHDndFeyStep?.key,globalThis.FHDndFeyStep?.touchedKey].includes(balance.key)||balance.key===capacities.telepathicThoughtsKey||balance.key==='race:breath'&&participants)continue;const row=el('div','dnd-sheet-detail-line'),name=(balance.id.startsWith('spell-slot-')?CT?.slots(balance.id.slice(11)):(balance.id.startsWith('arcanum-')?CT?.arcanum+' · '+CT?.level+' '+balance.id.slice(8):CT?.resources[balance.id])||(balance.id.startsWith('primal-awareness-')?CT?.spellNames[balance.id.slice(17)]:null))||FT.names[balance.id]||FT.spells[balance.id]||RT?.spellNames[balance.id]||RT?.traits[balance.id]?.[0]||balance.id;const use=el('button','',FT.use);use.type='button';use.disabled=!balance.remaining;use.setAttribute('aria-label',FT.use+' · '+name);use.onclick=()=>commitCapacity(p=>capacities.spend(p,balance.key));row.append(el('span','',name),el('strong','',FT.available(balance.remaining,balance.max)));if(!['class:hexblade-curse','invocation:undying-servitude','invocation:ghostly-gaze','invocation:gift-of-the-protectors','class:talisman-checks','invocation:protection-of-the-talisman','invocation:bond-of-the-talisman','feat:second-chance','feat:orcish-fury','race:relentless-endurance','feat:fade-away','feat:lucky','feat:martial-adept','feat:fighting-initiate','feat:metamagic-adept'].includes(balance.key)&&!/^feat:(?:magic-initiate|artificer-initiate|fey-touched|shadow-touched|wood-elf-magic):/.test(balance.key))row.append(use);capacityDetails.append(row);}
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
       commitRest(kind==='long-rest'?combat.longRestVitals(next):next,{opening:kind==='short-rest',expireHexblade:true});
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
       commitRest(next,{expireHexblade:true});notice('Descanso largo completado después de 8 horas en vigilia.');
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
   expandedPanel?.update();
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
   clockHud?.update();keenMind?.update();refreshMap();hud.partyPanel?.update();hud.poisonPanel?.update();hud.healerPanel?.update();hud.shovePanel?.update();hud.expeditionPanel?.update();hud.armsPanel?.update();hud.ancestryPanel?.update();hud.motionPanel?.update();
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
   const targets=listTargets().filter(t=>!mapActor(t.id)||perceives(mapActor(t.id))||t.id===hud.select.value&&state.creatureTurns?.active),key=targets.map(value=>value.id).join('\u0000');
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
    g.away.disabled=!moving;g.near.disabled=!moving||!!actor?.dragonFear;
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
   expanded?.removeEffect(p,'cloud-strike');
   arms?.expend(p,usedWeapon);
   let poison=null,smite=null,classBonus=[];
   const intentFlags=target.type==='creature'?(()=>{try{const w=world(intent);return combat.attackRollFlags(state.player,w.target,{disadvantage:combat.attackProfile(state.player,{attackMode:intent.attackMode,state}).disadvantage});}catch{return null;}})():null;
   if(result.luckyUsed)combat.usedLuck(p);
   if(result.magicBalance)expanded?.spend(p,'adept-of-the-red-robes');
   if(result.precision)p.features=capacities.spend(p,result.precision.key).features;
   if(result.maneuver)p.features=capacities.spend(p,result.maneuver.key).features;
   if(result.feintUsed)delete p.martialFeint;
   if(prep)delete p.martialPrepared;
   if(result.orcFuryUsed)p.features=capacities.spend(p,'feat:orcish-fury').features;
   if(mapActor(id)&&usedWeapon&&!sheet.rangedAttack(usedWeapon)&&!isThrow)
    motion?.protect(state,id,true);
   motion?.resetStraight(state);
   if(target.type==='training_dummy'){
    if(result.defeated!==false)throw Error('DND_APPLY_INVALID');
    // El puerto es el único escritor del Dummy; nunca descontar PG ni invocar defeat().
    targetPort.receiveHit(id,result);
   }else{
    const actor=creatureFor(id),pools=combat.absorbDamage(actor,result.damage);
    if(result.defeated!==(pools.hp===0)||result.hpDamage!==pools.hpDamage||result.temporaryHpDamage!==pools.absorbed)
     throw Error('DND_APPLY_INVALID');
    if(result.damage>0)combat.awakenChainVenom(actor);
    if(actor.warlockEffects?.polymorph&&pools.hp===0)actor.warlockEffects.polymorph.overflow=Math.max(0,result.overkill||0);
    const before={hp:actor.hp,temporaryHp:actor.temporaryHp,maxHp:actor.maxHp,conditions:actor.conditions};
    actor.hp=pools.hp;actor.temporaryHp=pools.temporaryHp;
    const savedByPage=combat.saveProtector(state,id,before,actor,result.damageBeforePool);
    if(savedByPage){result={...result,defeated:false,hpDamage:Math.max(0,before.hp-1),damage:Math.max(0,result.damage-1)};notice('Don de los protectores: '+creatureLabel(actor)+' queda en 1 PG.',2200);}
    if(result.hit&&actor.hp>0&&actor.mapParticipant){
     smite=combat.eldritchSmite(state,id,{weaponId:usedWeapon?.id,hit:true,critical:result.critical,
      size:globalThis.FHDndContent2014?.monsters?.[actor.bestiaryId]?.size,random,
      choose:chooseSmite,chooseProne:chooseSmiteProne});
     if(smite)state.lastEldritchSmite={targetId:id,...smite};
    }
    const kit=globalThis.FHDndClassActions;
    if(kit&&result.hit&&actor.hp>0&&actor.mapParticipant){
     const near=mapIds().some(k=>k!==id&&state.actors[k].hp>0&&state.actors[k].mapParticipant.relation==='ally'&&participants.distance(state.actors[k].mapParticipant.position,actor.mapParticipant.position)<=5+1e-6);
     const flags=intentFlags||{};classBonus=kit.onHit(state,id,{critical:result.critical,weapon:usedWeapon,flags,allyAdjacent:near,now:readMinute(),random});
     const plus=classBonus.reduce((n,e)=>n+e.damage,0);if(plus)result={...result,damage:result.damage+plus,defeated:actor.hp===0};
    }
    if(expanded){const more=expanded.onHit(state,id,{...result,thrown:isThrow},{now:readMinute(),weapon:usedWeapon,env:expandedEnvironment(),random});if(more.length){state.lastExpandedFeat={id:'impact',events:more};const extra=more.reduce((n,e)=>n+(e.damage||0),0);result={...result,damage:result.damage+extra,defeated:actor.hp===0};}}
    if(expanded)expanded.mascotAfterDamage(state,id,expandedEnvironment());
    if(result.maneuver)resolveMartialHit(actor,id,result.maneuver,result);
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
     t.playerAttacked=true;if(usedWeapon?.id==='doubleBladedScimitar')t.expandedBladePrimary=true;t.martialAttacks=(t.martialAttacks||0)+1;arms?.recordAttack(p,t,usedWeapon);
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
   if(expanded){if(state.player.expandedFeats?.prepared?.['squire-of-solamnia'])expanded.used(state,'squire-of-solamnia',readMinute());expanded.clearAttack(state.player);expanded.chaos(state,'player',intent.dice?.magicBalance?.original??result.roll,'attack',expandedEnvironment());}
   combat.breakFade(state.player);combat.reveal(state.player,{ranged:sheet.rangedAttack(usedWeapon)||isThrow,hit:result.hit,targetId:id});combat.breakSpellVeil(state.player);combat.syncSpellVeil(state,readMinute());
   if(isThrow)arms.removeThrown(state,usedWeapon,target);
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
   if(classBonus.length)notice(classBonus.map(e=>e.label+': +'+e.damage+' PG').join(' · '),2300);
   if(result.hit&&String(usedWeapon?.id).startsWith('beast-form-')&&state.actors[id]?.hp>0)try{formBite(id,usedWeapon,result);}catch(e){console.warn('[DnD forma]',e);}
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
   return mapIds().some(k=>{
    const other=state.actors[k],p=other.mapParticipant.position;
    if(k===id||other.hp<=0||p.floor!==b.floor||other.held?.inside&&!other.held.orb||other.held?.by===id||state.actors[id]?.held?.by===k)return false;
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
  const BCommands=p=>combat.maneuvers(p).length>0;
  function canPlayerWeapon(followup){
   const p=state.player,w=p.attacks.find(a=>a.id===p.activeAttackId),t=state.creatureTurns;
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
    (arms?.canAttackMore(p,t,w)===true||t.playerAttacked&&(BCommands(p)||!arms?.managed(p))&&(t.martialAttacks||0)<Math.max(1,p.features?.class?.extraAttack||1));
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
   const target=candidate.map(value=>readTarget(value.id)).find(value=>value&&canTarget(value.id,p,reachFt));
   if(!target){notice(t?.empty||'',1500);return null;}
   if(control?.charmed('player',target.id)){notice('Estás bajo su encanto: no puedes hacerle daño.',2200);return null;}
   const targetIdChosen=target.id;selectedTargetId=targetIdChosen;
   const mode=()=>isHandFollowup(followup)||followup==='throw-weapon'||followup==='orcish-reaction'||followup==='charger-hit'||followup==='martial-prepared'?followup:followup==='polearm'?'polearm-butt':followup==='great-weapon'?
    (selectedAttackMode()==='great-weapon-master'?'great-weapon-bonus-power':'great-weapon-bonus'):selectedAttackMode();
   const attackMode=mode();
   const intent={sessionId,rulesetId:'dnd',actionId:sessionId+':player:'+(++sequence),...(attackMode?{attackMode}:{}),
    revision:state.revision,action:'attack',actor:{kind:'player',id:playerId},
    target:{kind:target.type,id:targetIdChosen}};
   try{return vfxNote('player',targetIdChosen,session.requestAttack(intent,{
    authorize:()=>!closed&&mode()===attackMode&&state.player.hp>0&&actionAvailable()&&canTarget(targetIdChosen,player(),range()||activeMeleeReach()),
    chooseElven,choosePiercer,chooseSavage,chooseSlasher,chooseOrcFury,chooseLuck,choosePrecision,chooseHitManeuver,chooseWeaponReroll,chooseCrusher:result=>chooseCrusher(crusherOptions(result)),
    execute:()=>null
   }),state.player.activeAttackId);}catch(error){notice(t?.unknown||'',1500);return null;}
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
   const previous=JSON.parse(JSON.stringify(state)),undo=moveExpanded(next);try{
   combat.syncSpellVeil(next,readMinute());syncCurses(next,readMinute());for(const key of Object.keys(state))if(!Object.hasOwn(next,key))delete state[key];Object.assign(state,next);save();updateHud();return next;}catch(error){undo();for(const key of Object.keys(state))if(!Object.hasOwn(previous,key))delete state[key];Object.assign(state,previous);throw error;}}
  function chooseLuck(info){
   const view=doc?.defaultView,dice=info.dice.join(' / ');
   if(info.phase==='balance')return view?.confirm?.(expandedText.labels.balance)===true;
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
   if(out.lucky||out.magicBalance){state.player=actor;state.revision++;try{save();}catch{}updateHud();}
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
  function creatureAction(request){
   if(closed)throw Error('DND_ENGINE_CLOSED');dmTakesControl(request?.actorId);
   const web=bestiary.webAction(state.actors[request.actorId],request.actionId);
   // Telaraña en el mapa sólo usa posiciones y visibilidad de su adaptador.
   const sight=request.targetId==='player'?(mapActor(request.actorId)?
    {visible:request.context?.targetSeesAttacker===true}:readWebContext(request.actorId,request.targetId,player())):null;
   const spatial={context:{...(web?{}:request.context),...(web&&sight?sight:{}),targetSeesAttacker:sight?.visible===true}};
   const revision=state.revision;
   let resolved=bestiary.strike(state,{...request,...spatial,id:request.id||sessionId+':creature:'+(++sequence),revision:request.revision??revision},{confirmed:true,expandedEnv:expandedEnvironment(),random,chooseEndurance,chooseTomb,chooseFamiliarResistance,chooseFade,chooseLuck,allyFortune,now:readMinute(),chooseManeuver,chooseGuard:({kind})=>doc?.defaultView?.confirm?.(kind==='protection'?'Protección: ¿gastar tu reacción para imponer desventaja a este ataque contra esa criatura?':'Intercepción: ¿gastar la reacción para reducir el daño a esa criatura?'),chooseReaction:event=>event.actorId==='player'&&chooseReaction?.(event)});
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
   if(request.targetId==='player'&&request.context?.melee&&next.lastEncounterAction.attacks?.some(a=>!a.hit)&&bestiary.canReact(state,'player')&&mapActor(request.actorId)?.hp>0&&canTarget(request.actorId,player(),activeMeleeReach())&&combat.superiority(state.player,'riposte').length)
    preparedManeuver('riposte',request.actorId);
   if(next.lastEncounterAction.attacks?.some(a=>a.targetId==='player'&&a.survival?.id==='relentless-endurance'))offerOrcReply();
   if(web&&request.targetId==='player')notice(next.lastEncounterAction.web.applied?'Apresado por telaraña.':'La telaraña no te apresa.',2600);
   const duel=next.lastEncounterAction.attacks?.find(a=>a.targetId==='player'&&a.reaction?.id==='defensive-duelist');
   if(next.lastEncounterAction.attacks?.some(a=>a.targetId==='player'&&a.reaction?.id==='shield'))notice('Escudo: el golpe rebota. +5 a la CA hasta tu próximo turno.',2600);
   if(duel)notice(duel.hit?'Duelista defensivo: el ataque todavía impacta.':'Duelista defensivo: evitaste el impacto.',2600);
   return next;
  }
  function escapeWeb(){
   if(closed)throw Error('DND_ENGINE_CLOSED');
   const next=commitCreature(bestiary.escapeWeb(state,{actorId:'player',id:sessionId+':escape:'+(++sequence),revision:state.revision},{random,chooseLuck,allyFortune}));
   const result=next.lastWebEscape;
   notice((result.success?'Te soltaste de la telaraña.':'Seguís apresado.')+' Fuerza '+result.total+' / CD '+result.dc,2500);
   return result;
  }
  function creatureTurn(request,{advanceClock=true,auto=false}={}){if(closed)throw Error('DND_ENGINE_CLOSED');if(!auto)dmTakesControl(request?.actorId||request?.id);const round=state.creatureTurns?.round||1,next=bestiary.turn(state,{...request,id:request.id||sessionId+':turn:'+(++sequence),revision:request.revision??state.revision},{random,externalClock:!!time,fliesInRange,expandedEnv:expandedEnvironment()});if(request.phase==='start'&&next.creatureTurns.order[next.creatureTurns.at]==='player'&&combat.hasStyle(next.player,'unarmed-fighting')&&next.player.grappleLink){
   const actor=next.actors[next.player.grappleLink.targetId];
   if(actor?.hp>0&&doc.defaultView?.confirm?.('Combate sin armas: ¿infligir 1–4 PG contundentes a la criatura que ya tienes agarrada?')===true){
    const result=combat.resolveDamage(actor,[{type:'bludgeoning',amount:combat.rollDie(4,random)}],{sourceActor:next.player,random});
    combat.copyDamageResult(actor,result);notice(creatureLabel(actor)+': '+result.damage+' PG contundentes por el agarre.',2300);
   }
  }
  const order=next.creatureTurns,conf=order.warlockMotion,actorId=order.order[order.at];
  if(request.phase==='start'&&actorId==='player')delete next.player.reckless;
  if(request.phase==='start')globalThis.FHDndBuffs?.startTurn(next,actorId);
  if(request.phase==='start'&&next.actors[actorId])delete next.actors[actorId].legendSpent;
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
  // El final de cada efecto lo cuenta su propio aviso; aquí solo lo que sigue.
  const told=(next.lastWarlockTurn?.events||[]).filter(e=>!(e.ended&&control));
  if(next.lastWarlockTurn?.kind==='repeat'&&told.length){
   const labels=globalThis.FH_DND_CONTENT_TEXT?.spellNames||{};
   notice((next.lastWarlockTurn.actorId==='player'?'':creatureLabel(next.actors[next.lastWarlockTurn.actorId]||{})+': ')+told.map(e=>(labels[e.spell]||e.spell)+': '+(e.ended?'termina':'continúa')+' ('+e.total+' contra CD '+e.dc+')').join(' · '),3000);
  }
  commitCreature(next);if(advanceClock&&time&&next.creatureTurns.round>round){if(time.view().mode==='rounds')time.endRound();else time.action();save();updateHud();}if(request.phase==='start')scheduleAiTurn();return state;}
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
   if(!simpleMapStrikeCache.has(actor)){
    const existing=participants.simpleMelee(actor,globalThis.FH_DND_BESTIARY_ACTION_TEXT);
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
  function mapStrikeContext(actorId,targetId,actionId,dmUnseen=false,row=null){
   const actor=mapActor(actorId);
   if(!actor||!targetId||!actionId||actorId===targetId)return null;
   const action=row||simpleMapStrikes(actor).find(a=>a.id===actionId),from=actor.mapParticipant.position,
    to=targetId==='player'?player():mapActor(targetId)?.hp>0?readTarget(targetId):null;
   if(!action||!to||to.inactive||to.sleeping||to.inElevator||from.floor!==to.floor)return null;
   const flat=participants.distance(from,to),distanceFt=walls?.tall()?walls.stretch(flat,actorId,targetId):flat;
   if(distanceFt>action.reach+1e-8||!practiceMap.canTraverse(from,to,'attack')||grab?.outOfReach(actorId,targetId))return null;
   if(action.ranged&&walls?.any()&&arrows(actor,actionId)&&walls.deflects(from,to))return null;
   const playerTarget=targetId==='player',blindSense=playerTarget&&!dmUnseen&&combat.hasStyle(state.player,'blind-fighting')&&distanceFt<=10+1e-8,
    visible=playerTarget&&!dmUnseen&&(borrowedSight(actorId)??(blindSense||!state.player.conditions?.includes('blinded')&&!combat.invisible(actor)&&teleportWorld.canSee(to,from)===true));
   return {melee:!action.ranged,distanceFt,targetSeesAttacker:visible,unseenAttacker:playerTarget&&(!visible||!!state.player.reckless),
    fearSourceVisible:!!(actor.dragonFear||actor.martialFear)&&canSeeFearSource(actor),
    guardNearAlly:!playerTarget&&!!state.actors[targetId]?.mapParticipant&&participants.distance(player(),to)<=5+1e-8,
    guardCanSee:(!state.player.conditions?.includes('blinded')||combat.hasStyle(state.player,'blind-fighting')&&participants.distance(player(),from)<=10+1e-8)&&
     (!combat.invisible(actor)||bestiary.seesInvisible(state.player,participants.distance(player(),from)))&&
     (teleportWorld.canSee(player(),from)===true||combat.hasStyle(state.player,'blind-fighting')&&participants.distance(player(),from)<=10+1e-8&&practiceMap.canTraverse(player(),from,'attack'))};
  }
  // Flechas, virotes y dagas: el muro de viento las desvía; rocas de gigante y rayos no.
  function arrows(actor,actionId){const a=(actor.actions||[]).find(x=>x.id===actionId);return !!a&&a.id!=='kit-bolt'&&!/roca|rock/i.test((a.originalName||'')+(a.name||''))&&['piercing','slashing','bludgeoning'].includes(a.damage?.[0]?.type);}
  function canSeeFearSource(actor){
   return !actor?.conditions?.includes('blinded')&&!combat.invisible(state.player)&&
    actor?.mapParticipant?.position&&teleportWorld?.canSee(actor.mapParticipant.position,player())===true;
  }
  function expireReactiveFeats(){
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
  // Sigilo sin dote: sigues oculto mientras no te vean, y puedes recorrer hasta 15 pies a la vista para sorprender.
  function keepsHidden(a,b){
   const h=state.player.hiddenFrom;if(!h?.sneak)return false;
   const seen=h.ids.some(id=>{const c=mapActor(id);return c?.hp>0&&practiceMap?.canSee?.(c.mapParticipant.position,b)===true;});
   h.exposed=seen?(h.exposed||0)+participants.distance(a,b):0;return h.exposed<=15;
  }
  function trackWalk(a,b){
   if(state.player.warlockShroud&&a&&b&&(a.x!==b.x||a.z!==b.z||a.floor!==b.floor)){delete state.player.warlockShroud;state.revision++;try{save();}catch{}}
   if(state.player.hiddenFrom&&!hideTile(b)&&!keepsHidden(a,b)){combat.reveal(state.player);state.revision++;}
   if(!motion?.record(state,a,b))return;
   const last=currentWalk.at(-1);
   if(last){
    const x=last.to.x-last.from.x,z=last.to.z-last.from.z,dx=b.x-a.x,dz=b.z-a.z;
    if(Math.abs(x*dz-z*dx)<1e-8&&x*dx+z*dz>0){last.to=b;return;}
   }
   currentWalk.push({from:a,to:b});
  }
  function finishWalk(from,to){
   if(walls?.any()){const extra=walls.moved('player',from,to);if(extra&&state.creatureTurns?.tacticalMovement){const n=JSON.parse(JSON.stringify(state)),m=n.creatureTurns.tacticalMovement;m.escapeFeet=(m.escapeFeet||0)+extra;n.revision++;commitCreature(n);}}
   const route=currentWalk;currentWalk=[];
   if(!motion||!motion.enabled(state)||!state.creatureTurns||!route.length)return;
   const seen=(actor,a,b)=>!actor.conditions?.includes('blinded')&&!combat.hiddenFrom(state.player,actor.mapParticipant?.instanceId)&&
    (!combat.invisible(state.player)||bestiary.seesInvisible(actor,participants.distance(a,b)))&&practiceMap.canTraverse(a,b,'attack');
   const departed=route.flatMap(step=>motion.departures(state,step.from,step.to,simpleMapStrikes,seen)),done=new Set();
   if(!state.creatureTurns.playerDisengaged){
   for(const item of departed){
    const actor=mapActor(item.id);
    if(done.has(item.id)||!actor?.hp||!state.player.hp||!seen(actor,actor.mapParticipant.position,item.at))continue;
    done.add(item.id);
    if(doc?.defaultView?.confirm?.(creatureLabel(actor)+' puede gastar su reacción al salir de su alcance. ¿Ataque de oportunidad?')!==true)continue;
    try{
     const p=actor.mapParticipant.position,distanceFt=participants.distance(p,item.at),visible=!state.player.conditions?.includes('blinded')&&!combat.invisible(actor);
     const n=bestiary.departureStrike(state,{actorId:item.id,actionId:item.action.id,id:sessionId+':departure:'+(++sequence),revision:state.revision,
      context:{melee:true,distanceFt,evasiveAC:state.player.evasiveAC||0,targetSeesAttacker:visible,unseenAttacker:!visible,fearSourceVisible:!!(actor.dragonFear||actor.martialFear)&&canSeeFearSource(actor)}},
      {confirmed:true,random,chooseEndurance,chooseTomb,chooseFade,chooseLuck,allyFortune,now:readMinute(),chooseReaction:event=>event.actorId==='player'&&chooseReaction?.(event)});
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
    list.setAttribute('aria-label','Criatura aliada');mode.setAttribute('aria-label','Tipo de tirada');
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
   const dash=button('Correr (acción)',()=>{commitCreature(motion.dash(state));return 'Correr amplió el movimiento de este turno.';});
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
    dash.disabled=!active||!bestiary.ownActionAvailable(state,'player')||r.limit<=0;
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
     commitRest(next,{support:plan.state.partySupport});time.wait(480);return plan.count+' bocados preparados al terminar el descanso largo.';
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
     {origin,canReach,confirmed:true,dice:globalThis.FHDndSpellActions.dice,random,chooseLuck,chooseEndurance,chooseTomb,chooseTalisman,now:readMinute(),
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
  function moveMapCreatureTo(id,to,disengage,origin=player(),from=mapActor(id)?.mapParticipant.position,revision=state.revision){
    const occupied=(b,a=b)=>mapPositionOccupied(id,b,a),shut=(a,b)=>!!walls?.any()&&walls.barred(id,a,b);
    const next=bestiary.moveCreature(state,{actorId:id,to,movement:'walk',disengage,revision,id:sessionId+':map-move:'+(++sequence)},{
     origin,canTraverse:(a,b,mode)=>!occupied(b,a)&&!shut(a,b)&&practiceMap.canTraverse(a,b,mode),canSee:teleportWorld.canSee,
     choose:({kind,sentinel,polearm})=>doc.defaultView?.confirm?.((polearm?'Maestro de armas de asta: ':sentinel?'Centinela: ':'')+'La criatura '+(kind==='entry'?'entra en':'sale de')+' tu alcance. ¿Gastar tu reacción en un ataque de oportunidad?'),
     castOpportunity:castMapOpportunity,expandedEnv:expandedEnvironment(),random,now:readMinute(),chooseSmite,chooseSmiteProne,chooseElven,choosePiercer,chooseSavage,chooseSlasher,chooseOrcFury,chooseLuck,choosePrecision,chooseWeaponReroll,chooseCrusher,isOccupied:p=>occupied(p)||isPracticePositionOccupied(p)
    });
    if(closed||state.revision!==revision)throw Error();
    if(next.lastOpportunity?.attack?.poison)next.lastPoison={id,...next.lastOpportunity.attack.poison};
    const move=commitCreature(next).lastOpportunity;
    const reach=activeMeleeReach();
    if(move.hp>0&&mapActor(id).mapParticipant.relation==='hostile'&&Number.isFinite(reach)&&reach<=10&&
     participants.distance(origin,from)>reach+1e-8&&participants.distance(origin,move.position)<=reach+1e-8&&
     bestiary.canReact(state,'player')&&teleportWorld.canSee(origin,move.position)&&!combat.invisible(mapActor(id))&&combat.superiority(state.player,'brace').length)
     preparedManeuver('brace',id);
   if(walls?.any()){const extra=walls.moved(id,from,mapActor(id).mapParticipant.position);if(extra&&state.creatureTurns){const n=JSON.parse(JSON.stringify(state));n.creatureTurns.practiceMovedFt=(n.creatureTurns.practiceMovedFt||0)+extra;n.revision++;commitCreature(n);}}
   grab?.follow(id);
   return move;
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
    const move=moveMapCreatureTo(id,to,disengage,origin,from,revision);
    result.textContent=(disengage?'La criatura se destrabó. ':'')+'Criatura: '+move.hp+'/'+actor.maxHp+' PG.'+
     (move.attack?(move.attack.spellId?' Lanzador de guerra: ':' Reacción: ')+(move.attack.hit?'impacto, '+move.attack.damage+' PG.':'fallo.'):'')+
     (move.attack?.smite?' Castigo sobrenatural: '+move.attack.smite.damage+' PG de fuerza'+(move.attack.smite.prone?' y derribada.':'.'):'');
   }catch(e){result.textContent=e.message==='DND_DRAGON_FEAR_MOVE'?'Está Asustada y no puede acercarse a ti voluntariamente.':'La criatura no puede dar ese paso. Revisa el turno, la velocidad y los obstáculos.';}
  }
  // Muros mágicos y monstruos que agarran o tragan.
  const pointOf=id=>id==='player'?player():mapActor(id)?.mapParticipant?.position,nullAt=p=>!!walls?.any()&&walls.nulled(p);
  // ¿Lo protege un globo, o alguno de los dos está en un campo antimagia? Devuelve el porqué, o ''.
  function warded(by,id,spell){if(!spell||by==='dm'||by===id&&!nullAt(pointOf(by))||!walls?.any())return '';const how=walls.ward(pointOf(by),pointOf(id),globalThis.FHDndContent2014?.spells?.[spell]?.level??0);return how==='globe'?'está a salvo en el globo':how==='null'?nullAt(pointOf(by))?'no recibe magia: estás en un campo antimagia':'está en un campo antimagia':'';}
  const choices={chooseLuck,chooseEndurance,chooseTomb};
  const standFree=(id,p)=>{try{return teleportWorld.canOccupy(p)!==false&&!mapPositionOccupied(id,p)&&(id==='player'||participants.distance(p,player())>2);}catch{return false;}};
  function shiftTo(id,p){if(id==='player'){teleportWorld.move(p);if(!closed)try{save();}catch{}}else{const n=JSON.parse(JSON.stringify(state));n.actors[id].mapParticipant.position={...n.actors[id].mapParticipant.position,floor:p.floor,x:p.x,z:p.z};n.revision++;commitCreature(n);}}
  if(participants&&teleportWorld){
   const shared={read:()=>state,commit:n=>commitCreature(n),combat,bestiary,player,who:mapActor,label:id=>creatureLabel(mapActor(id)||{}),random,now:readMinute,notice:(text,ms)=>notice(text,ms),free:standFree,move:shiftTo,choices,distance:participants.distance,flies:id=>id!=='player'&&!!M5(state.actors[id]||{})?.speed?.fly&&!state.actors[id]?.conditions?.includes('prone'),
    // Algo fijo a mano (pared, reja, mueble) y cuánto mide el techo: lo piden la gravedad invertida y sus caídas.
    fixed:p=>{const W=globalThis.FHDndLifeWorld;return !!W?.walkable&&[0,1,2,3,4,5,6,7].some(k=>!W.walkable(p.floor,p.x+Math.cos(k*Math.PI/4)*1.2,p.z+Math.sin(k*Math.PI/4)*1.2));},
    roof:f=>{let ft=null;try{ft=globalThis.FHDndLifeWorld?.ceiling?.(f.floor,f.c.x,f.c.z);}catch{}return ft>=5?Math.round(ft):globalThis.FHDndCataclysm.SKY;},
    exile:(id,dc)=>control?.cast({by:'dm',dc,sure:true,rule:{...globalThis.FHDndControl.SPELLS.banishment,key:'banishment',minutes:id==='player'?1:60},targets:[id]})};
   walls=globalThis.FHDndWalls?.create(shared)||null;
   grab=globalThis.FHDndGrab?.create({...shared,texts:()=>globalThis.FH_DND_BESTIARY_ACTION_TEXT,sizeOf:id=>id==='player'?state.player.sizeNow||participants.sizeOfPlayer(state.player):String(state.actors[id]?.sizeNow||M5(mapActor(id)||{})?.size||'medium').toLowerCase(),canReach:(a,b)=>practiceMap?.canTraverse(a,b,'forced')!==false})||null;
   possess=globalThis.FHDndPossess?.create({...shared,texts:()=>globalThis.FH_DND_BESTIARY_ACTION_TEXT,spill:(by,id,prone)=>grab?.spill(by,id,prone),swings:bodySwings,
    free:(id,p)=>id==='player'?teleportWorld.canOccupy(p)!==false&&!occupied(p.floor,p.x,p.z)&&practiceMap?.canTraverse(player(),p,'move')!==false:standFree(id,p),
    path:(from,to)=>{const W=globalThis.FHDndLifeWorld,L=globalThis.FHDndLife;if(!L?.path)return null;try{return L.path(from,to,(x,z)=>(W?.walkable?W.walkable(from.floor,x,z):teleportWorld.canOccupy({floor:from.floor,x,z}))&&(Math.hypot(x-to.x,z-to.z)<1||!occupied(from.floor,x,z))&&!walls?.near(from.floor,x,z),{cell:.762,maxNodes:4000})?.slice(1)||null;}catch{return null;}}})||null;
  }
  // Dominar, confundir, desterrar y lo parecido.
  if(participants&&teleportWorld)control=globalThis.FHDndControl?.create({read:()=>state,commit:n=>commitCreature(n),combat,player,who:mapActor,label:id=>creatureLabel(mapActor(id)||{}).replace(' (bajo control)',''),random,now:readMinute,notice:(text,ms)=>notice(text,ms),move:shiftTo,choices,distance:participants.distance,texts:()=>globalThis.FH_DND_BESTIARY_ACTION_TEXT,
   free:(id,p)=>id==='player'?teleportWorld.canOccupy(p)!==false&&!occupied(p.floor,p.x,p.z)&&practiceMap?.canTraverse(player(),p,'move')!==false:standFree(id,p),
   loosen:id=>{for(const c of grab?.captives(id)||[])grab.spill(id,c.id);},shove:(id,dir,feet)=>walls?.shove(id,dir,feet)||0,ward:warded,nulled:id=>nullAt(pointOf(id)),puppet:(side,only)=>possess?.puppet(side,only)||[],
   stroll:(id,to)=>{const a=pointOf(id),b=pointOf(to);if(!a||!b)return false;const x=a.x,z=a.z;if(id==='player')possess?.walk(b,5);else aiMove(id,to,5,false);const c=pointOf(id);return Math.hypot(c.x-x,c.z-z)>.1;}})||null;
  // Recipiente mágico: tu alma en el cuerpo de otro.
  const jar=participants&&teleportWorld?globalThis.FHDndJar?.create({read:()=>state,commit:n=>commitCreature(n),combat,player,who:mapActor,label:id=>creatureLabel(mapActor(id)||{}),random,now:readMinute,notice:(text,ms)=>notice(text,ms),move:shiftTo,choices,distance:participants.distance,ward:warded,loosen:id=>{for(const c of grab?.captives(id)||[])grab.spill(id,c.id);}})||null:null;
  // Lo que pega en un turno, para saber a quién conviene dominar.
  const punchOf=k=>{if(k==='player'){const a=bodySwings()[0],m=/^(\d+)d(\d+)(?:([+-]\d+))?$/.exec(a?.dice||'');return m?+m[1]*(+m[2]+1)/2+(+m[3]||0):3;}return Math.max(1,...aiStrikes(mapActor(k)).map(x=>x.average||0));};
  // Con qué golpea el cuerpo del personaje cuando lo mueve otro: el arma en mano, sin su competencia.
  function bodySwings(){
   const p=state.player,own=globalThis.FHDndForms?.now(p),less=own?0:Math.ceil(p.level/4)+1;
   return (sheet.overview(p).attacks||[]).filter(a=>arms?.usablePrimary?.(p,a.id)!==false).map(a=>({name:a.weaponName,bonus:a.attackBonus-less,dice:String(a.range?.dice||'1d4').toLowerCase().replace(/\s/g,'').replace(/[−–]/g,'-').match(/^\d+d\d+(?:[+-]\d+)?/)?.[0]||'1d4',type:a.damageType||'bludgeoning',reach:a.ranged?Math.min(30,a.rangeFt||30):a.rangeFt||5,active:a.id===p.activeAttackId})).sort((a,b)=>(b.active?1:0)-(a.active?1:0));
  }
  // El personaje se zafa (Atletismo o Acrobacias) o sale de dentro a pura Fuerza; gasta su acción.
  function gripInfo(){
   const h=state.player.held;if(!h)return null;const p=state.player,plus=(k,id)=>{try{return sheet.bonus(p,k,id);}catch{return 0;}},might=[{name:'Fuerza',bonus:plus('ability','str')},{name:'Destreza',bonus:plus('ability','dex')}],best=h.zone?h.ability==='best'?might.sort((a,b)=>b.bonus-a.bonus)[0]:might[0]:h.inside?{name:'Fuerza',bonus:plus('ability','str')}:[{name:'Atletismo',bonus:plus('skill','athletics')},{name:'Acrobacias',bonus:plus('skill','acrobatics')}].sort((a,b)=>b.bonus-a.bonus)[0];
   return {...best,text:h.dc?'CD '+h.dc+' · '+best.name+' '+(best.bonus>=0?'+':'')+best.bonus:'Mátalo o hiérelo',why:!h.dc?'Hiérelo desde dentro hasta que te escupa.':bestiary.ownActionAvailable(state,'player')?'':'Ya usaste tu acción.'};
  }
  function breakFree(){
   const t=gripInfo();if(!t)return;if(t.why)throw Error(t.why);const by=state.player.held.zone?(state.player.held.label||'la zona').toLowerCase():creatureLabel(mapActor(state.player.held.by)||{}),n=JSON.parse(JSON.stringify(state));n.creatureTurns.actionsUsed=[...new Set([...(n.creatureTurns.actionsUsed||[]),'player'])];n.revision++;commitCreature(n);
   const r=grab.struggle('player',t.bonus);notice(t.name+' '+r.total+' contra CD '+r.dc+': '+(r.ok?'te sueltas de '+by+'.':by[0].toUpperCase()+by.slice(1)+' no te suelta.'),3000);
  }
  function hitWall(spot,weaponId){
   const row=(sheet.overview(state.player).attacks||[]).find(a=>a.id===weaponId)||sheet.overview(state.player).attacks[0];if(!row||!bestiary.ownActionAvailable(state,'player'))throw Error('Ya usaste tu acción.');
   const n=JSON.parse(JSON.stringify(state));n.creatureTurns.actionsUsed=[...new Set([...(n.creatureTurns.actionsUsed||[]),'player'])];n.revision++;commitCreature(n);
   const text=strikeWall(spot,row.attackBonus,Math.max(1,state.player.features?.class?.extraAttack||1),[{dice:String(row.range?.dice||'1d4').toLowerCase().replace(/\s/g,'').replace(/[−–]/g,'-').match(/^\d+d\d+(?:[+-]\d+)?/)?.[0]||'1d4',type:row.damageType||'bludgeoning'}]);return text[0].toUpperCase()+text.slice(1)+'.';
  }
  // Transformaciones: el DM, un conjuro o la Forma salvaje.
  function transform(id,opts){const F=globalThis.FHDndForms;if(!F)throw Error('Ahora no se puede.');commitCreature(F.take(state,id,opts));grab?.sweep?.();updateHud();}
  function unform(id){if(id==='player'&&jar?.busy()){notice(jar.leave({force:true}),3200);updateHud();return;}const F=globalThis.FHDndForms;if(F?.now(id==='player'?state.player:state.actors[id])){commitCreature(F.drop(state,id));updateHud();}}
  function aiShift(id){
   const F=globalThis.FHDndForms,to=F?.hybrid(mapActor(id)?.bestiaryId);if(!to||!bestiary.ownActionAvailable(state,id))return null;const n=F.morph(state,id,to);n.creatureTurns.actionsUsed=[...new Set([...(n.creatureTurns.actionsUsed||[]),id])];commitCreature(n);
   const t=aiSnapshot(id,[]).targets.filter(x=>x.hp>0).sort((a,b)=>a.distanceFt-b.distanceFt)[0];const near=t&&aiMove(id,t.id,5,false);return ['¡se transforma en '+creatureLabel(mapActor(id)).toLowerCase()+'!',...(near?['se acerca']:[])];
  }
  const feels=a=>type=>a?.immunities?.includes(type)?0:a?.resistances?.includes(type)?.5:a?.vulnerabilities?.includes(type)?2:1;
  // Empieza o acaba un turno: muros que queman, ácido del estómago y presas escupidas.
  function turnEdge(id,phase){try{if(phase==='start'){walls?.turn(id,'start');grab?.start(id);}else{grab?.end(id);walls?.turn(id,'end');}}catch(e){console.warn('[DnD turno]',e);}}
  function sweepHazards(){if(closed||aiRunning)return;try{for(const w of walls?.sweep()||[])notice('Se desvanece: '+(globalThis.FHDndWalls.SPELLS[w.spell]?.name||'muro').toLowerCase()+'.',2200);if(possess?.busy())possess.sweep();if(jar?.busy())jar.sweep();if(control?.busy())control.sweep();if(state.player.held&&!state.player.held.exile||Object.values(state.actors).some(a=>a.held&&!a.held.ghost))grab?.sweep();}catch(e){console.warn('[DnD barrido]',e);}}
  // GOAP de criaturas D&D: decide con FHDndGoap y ejecuta con las mismas reglas que los botones del DM.
  const AI_KEY='fh_dnd_creature_ai_v1';
  let aiTimer=0,aiRunning=false,aiLast=null;const aiFleeing=new Set();
  // El DM toma el control: si hace una acción manual con una criatura en combate, la IA deja de jugarla
  // hasta que termine ese combate.
  const aiYield=new Set();
  function dmTakesControl(id){if(aiRunning||!id||id==='player'||!state.creatureTurns?.active)return;if(!aiYield.has(id)){aiYield.add(id);clearTimeout(aiTimer);}}
  function aiEnabled(){try{return doc.defaultView?.localStorage?.getItem(AI_KEY)!=='0';}catch{return true;}}
  function setAiEnabled(on){try{doc.defaultView?.localStorage?.setItem(AI_KEY,on?'1':'0');}catch{}if(on)scheduleAiTurn();updateHud();}
  function aiControlled(id){const a=mapActor(id);return !!a&&a.hp>0&&!a.held?.ghost&&['hostile','ally'].includes(a.mapParticipant?.relation);}
  function aiSnapshot(id,own=null){
   const actor=mapActor(id),t=state.creatureTurns,from=actor.mapParticipant.position,rel=actor.mapParticipant.relation;
   const see=to=>{try{return teleportWorld.canSee(from,to)===true;}catch{return false;}};
   const targets=[],far=(feet,other)=>walls?.tall()?walls.stretch(feet,id,other):feet;
   // Al cuerpo poseído no lo atacan los del fantasma: ahora pelea con ellos.
   if(rel==='hostile'&&state.player.hp>0&&!state.player.possessed&&!(control?.lost()==='thrall'&&mapIds().some(k=>k!==id&&mapActor(k).hp>0&&mapActor(k).mapParticipant.relation==='ally'&&!mapActor(k).held?.exile))){const p=player();if(p&&!p.inactive&&!p.inElevator&&p.floor===from.floor)
    targets.push({id:'player',hp:state.player.hp,maxHp:state.player.maxHp||state.player.hp,distanceFt:far(participants.distance(from,p),'player'),visible:see(p)&&!combat.invisible(state.player)});}
   let allies=0;
   for(const other of mapIds()){
    if(other===id)continue;const a=mapActor(other);if(!a||a.hp<=0)continue;
    const at=a.mapParticipant.position,r=a.mapParticipant.relation;if(at.floor!==from.floor)continue;
    if(r===rel){allies++;continue;}
    if(rel==='hostile'?r==='ally':r==='hostile')targets.push({id:other,hp:a.hp,maxHp:a.maxHp||a.hp,distanceFt:far(participants.distance(from,at),other),visible:see(at)&&!combat.invisible(a)});
   }
   if(grab)for(let i=targets.length;i--;)if(grab.outOfReach(id,targets[i].id)||control?.charmed(id,targets[i].id))targets.splice(i,1);
   // A quien bajó las armas o duerme por un conjuro lo dejan en paz mientras quede alguien más peleando.
   if(control?.busy()){const up=targets.filter(t=>t.hp>0&&t.visible&&!control.spared(t.id));if(up.length&&up.length<targets.length)for(let i=targets.length;i--;)if(control.spared(targets[i].id))targets.splice(i,1);}
   const strikes=aiStrikes(actor).map(x=>{let average=x.average??0;if(x.average===undefined)try{const r=bestiary.actionRange(actor,x.id);average=((r.min||0)+(r.max||0))/2;}catch{}return {id:x.id,reach:x.reach,ranged:!!x.ranged,average};});
   const kind=M5(actor)?.type;
   const self={id,name:creatureLabel(actor),x:from.x,z:from.z,floor:from.floor,mindless:!!actor.possessed||['construct','ooze','plant'].includes(kind)||kind==='undead'&&(actor.abilities?.int??10)<8,hp:actor.hp,maxHp:actor.maxHp||actor.hp,int:(actor.possessed&&mapActor(actor.possessed.by)||actor).abilities?.int??10,relation:rel,
    speedLeftFt:Math.max(0,combat.movementSpeed(actor)-(t?.practiceMovedFt||0)),actionAvailable:bestiary.ownActionAvailable(state,id),
    frightened:!!actor.conditions?.includes('frightened'),strikes,attackBonus:Math.max(...(actor.actions||[]).map(a=>Number.isFinite(a.attack_bonus)?a.attack_bonus:-9),-9)};
   if(self.attackBonus<-8)self.attackBonus=4;
   const base={self,targets,allies};try{return aiInsight(id,actor,base,see,own);}catch(e){console.warn('[DnD kit]',e);return base;}
  }
  // Su kit completo (alientos, miradas, conjuros, curas) y lo que le sopla el Director.
  const aiMemory=new Map(),aiLastTarget={},directorLog=[];
  function kitView(id,from,see){
   const a=id==='player'?state.player:mapActor(id),at=aiPoint(id);if(!a||!at)return null;const saves={};
   for(const k of sheet.ABILITIES)try{saves[k]=id==='player'?sheet.bonus(a,'save',k):a.saveBonuses?.[k]??Math.floor(((a.abilities?.[k]??10)-10)/2);}catch{saves[k]=0;}
   let ac=13;try{ac=combat.armorClass(a);}catch{}
   return {id,name:id==='player'?a.name||'el aventurero':creatureLabel(a),hp:a.hp,maxHp:a.maxHp||a.hp,x:at.x,z:at.z,floor:at.floor,ac,saves,type:id==='player'?'humanoid':a.creatureType||M5(a)?.type,conditions:a.conditions||[],
    conditionImmunities:a.conditionImmunities||[],immunities:a.immunities||[],resistances:a.resistances||[],vulnerabilities:a.vulnerabilities||[],steeled:a.steeled||[],concentrating:!!a.spellcasting?.concentration,visible:see(at)&&!combat.invisible(a)};
  }
  // Dentro de un silencio mágico no salen los conjuros con palabras.
  const hushed=(actor,o)=>walls?.any()&&(nullAt(actor.mapParticipant?.position)||(o.spell?.components||['V']).includes('V')&&walls.mute(actor.mapParticipant?.position));
  function kitRows(actor){
   const K=globalThis.FHDndCreatureKit;if(!K||actor.possessed)return []; // El fantasma no sabe usar los dones de su víctima.
   const own=K.rows(actor,globalThis.FH_DND_BESTIARY_ACTION_TEXT).filter(r=>K.ready(actor,r)),c=globalThis.FHDndCreatureTraits?.entries(actor.bestiaryId)?.find(e=>e.spellcasting)?.spellcasting;
   return c?own.concat(K.spellRows(bestiary.mapSpellOptions(actor).filter(o=>!walls||!globalThis.FHDndWalls.casts(o.id)&&!hushed(actor,o)),{attackBonus:c.attackBonus,modifier:Math.floor(((actor.abilities?.[c.ability]??10)-10)/2),names:globalThis.FH_DND_CONTENT_TEXT?.spellNames})):own;
  }
  // No gasta un conjuro contra quien está dentro de un globo o de un campo antimagia.
  function heeded(id,plays){
   if(!walls?.any())return plays;return plays.flatMap(p=>{const spell=p.row?.spellId||p.row?.spell;if(!spell||p.kind==='wall')return [p];if(p.targetId&&p.targetId!==id&&warded(id,p.targetId,spell))return [];const hits=(p.hits||[]).filter(k=>!warded(id,k,spell));return !p.hits?.length||hits.length===p.hits.length?[p]:hits.length?[{...p,hits,value:p.value*hits.length/p.hits.length}]:[];}).sort((a,b)=>b.value-a.value);
  }
  function aiInsight(id,actor,base,see,own=null){
   const K=globalThis.FHDndCreatureKit,D=globalThis.FHDndDirector,rel=base.self.relation,round=state.creatureTurns?.round||1;
   const views=['player',...mapIds()].filter(k=>k!==id).map(k=>kitView(k,base.self,see)).filter(v=>v&&v.floor===base.self.floor&&!grab?.outOfReach(id,v.id));
   const side=k=>k==='player'?'ally':mapActor(k)?.mapParticipant?.relation,enemy=k=>rel==='hostile'?side(k)==='ally':side(k)==='hostile',foes=views.filter(v=>enemy(v.id)&&base.targets.some(t=>t.id===v.id)),friends=views.filter(v=>side(v.id)===rel);
   for(const t of base.targets){const v=foes.find(f=>f.id===t.id);if(v){t.ac=v.ac;const types=(actor.actions||[]).filter(a=>Number.isFinite(a.attack_bonus)).flatMap(a=>(a.damage||[]).slice(0,1).map(d=>d.type));
    t.soak=types.length?types.reduce((n,x)=>n+(v.immunities.includes(x)?0:v.resistances.includes(x)?.5:v.vulnerabilities.includes(x)?2:1),0)/types.length:1;}}
   if(own)return {...base,foes,friends,plays:own.length&&K?heeded(id,K.plays(own,{self:base.self,foes,friends:friends.filter(f=>f.hp>0),speedFt:0,memory:{},concentrating:!!actor.spellcasting?.concentration,invisible:combat.invisible(actor),insight:{}})):[]};
   const rows=K&&!actor.chainBond?kitRows(actor):[];
   const hints=D&&vigiaEnabled()?D.advise({self:{...base.self,hasArea:rows.some(r=>r.kind==='save'&&r.shape!=='one'),hasSave:rows.some(r=>r.kind==='save'),hasStrong:rows.some(r=>r.usage||r.cost>=3)},foes,friends,facts:{round,lastTarget:aiLastTarget},mood:{pressure:vigia?.tension||0}},{random:directorRandom}):[];
   const advice=D?D.digest(hints):null,used=aiMemory.get(id)||{},memory=Object.fromEntries(Object.entries(used).map(([k,n])=>[k,round-n]));
   const plays=rows.length&&base.self.actionAvailable?K.plays(rows,{self:base.self,foes,friends:friends.filter(f=>f.hp>0),speedFt:base.self.speedLeftFt,memory,concentrating:!!actor.spellcasting?.concentration,invisible:combat.invisible(actor),insight:{knowsDefenses:advice?.knowsDefenses},focus:Object.keys(advice?.bias||{})}):[];
   if(base.self.actionAvailable&&!actor.chainBond&&!actor.possessed)try{plays.push(...wallPlays(id,base,foes,friends),...zonePlays(id,base,foes,friends),...controlPlays(id,base,foes,friends,memory));plays.sort((a,b)=>b.value-a.value);}catch(e){console.warn('[DnD muros]',e);}
   return {...base,plays:heeded(id,plays),hints,advice};
  }
  // El azar del Director no gasta los dados de la partida.
  let directorSeed=(sessionId.length*7919+17)>>>0;function directorRandom(){directorSeed=(directorSeed*1664525+1013904223)>>>0;return directorSeed/4294967296;}
  function spendKit(caster,row){
   if(row.usage?.kind==='recharge')caster.kitSpent={...caster.kitSpent,[row.use]:row.usage.min};
   else if(row.usage?.kind==='day')caster.kitUses={...caster.kitUses,[row.use]:(caster.kitUses?.[row.use]||0)+1};
   else if(row.spellId&&row.max!==null&&row.max!==undefined)caster.mapSpellUses={...caster.mapSpellUses,[row.use]:(caster.mapSpellUses?.[row.use]||0)+1};
  }
  // Recarga 5–6: al empezar su turno, un d6 por cada aliento gastado.
  function rechargeKit(id){
   const a=mapActor(id);if(!a?.kitSpent||!Object.keys(a.kitSpent).length)return;
   const n=JSON.parse(JSON.stringify(state)),spent=n.actors[id].kitSpent;for(const [k,min] of Object.entries(spent))if(combat.rollDie(6,random)>=min)delete spent[k];
   if(!Object.keys(spent).length)delete n.actors[id].kitSpent;n.revision++;commitCreature(n);
  }
  const STATE_TEXT={prone:'derribado',paralyzed:'paralizado',stunned:'aturdido',poisoned:'envenenado',frightened:'asustado',blinded:'cegado',restrained:'apresado',unconscious:'inconsciente',incapacitated:'incapacitado'};
  function kitUse(id,play){
   const K=globalThis.FHDndCreatureKit,row=play.row,actor=mapActor(id);if(!K||!actor||!bestiary.ownActionAvailable(state,id))return null;
   if(play.kind==='wall')return aiRaise(id,play);
   if(play.kind==='control')return aiControl(id,play);
   const from=actor.mapParticipant.position,label=row.label.toLowerCase(),actionId=sessionId+':kit:'+(++sequence),who=k=>k==='player'?'tú':creatureLabel(mapActor(k)||{});
   const see=to=>{try{return teleportWorld.canSee(from,to)===true;}catch{return false;}},aim=aiPoint(play.targetId);
   if(!aim)return null;if(row.spellId&&nullAt(from))return null;
   if(row.kind==='bolt'){if(warded(id,play.targetId,row.spellId))return null;
    // Un ataque de conjuro pasa por el mismo camino que cualquier golpe: Escudo, reacciones y críticos incluidos.
    const temp={id:'kit-bolt',originalName:row.label,attack_bonus:row.attackBonus,damage:row.damage.map(d=>({type:d.type,dice:d.dice}))},before=actor.actions;
    const context=mapStrikeContext(id,play.targetId,temp.id,false,{id:temp.id,reach:row.range,ranged:row.ranged});if(!context)return null;
    state.actors[id].actions=[...before,temp];let act=null;
    try{act=creatureAction({actorId:id,targetId:play.targetId,actionId:temp.id,context}).lastEncounterAction;}finally{const a=state.actors[id];if(a)a.actions=a.actions.filter(x=>x.id!==temp.id);}
    const n=JSON.parse(JSON.stringify(state));if(n.actors[id])spendKit(n.actors[id],row);n.revision++;commitCreature(n);
    return label+' '+(act.hit?'impacta ('+act.damage+' PG)':'falla')+(play.targetId==='player'?' contra ti':' contra '+who(play.targetId));
   }
   const n=JSON.parse(JSON.stringify(state)),caster=n.actors[id],get=k=>k==='player'?n.player:n.actors[k],events=[],out=[];let breakdown=[];
   const roll=dice=>{const m=/^(\d+)d(\d+)([+-]\d+)?$/.exec(dice);return Math.max(0,combat.rollDamage(+m[1],+m[2],+(m[3]||0),{random}));};
   if(row.kind==='heal'){
    if(play.targetId!==id&&participants.distance(from,aim)>row.range+.5)return null;
    const t=get(play.targetId),amount=Math.min(t.maxHp-t.hp,roll(row.dice));t.hp+=amount;events.push({targetId:play.targetId,healing:amount});out.push(play.targetId===id?'se cura '+amount+' PG':'cura '+amount+' PG a '+(play.targetId==='player'?'ti':who(play.targetId)));
   }else if(row.kind==='veil'){
    const now=readMinute();caster.spellcasting={...caster.spellcasting,concentration:{spellId:'invisibility',duration:'Up to 1 hour',actionId,targets:[id],expires:now+60,remainingSeconds:3600}};caster.spellVeil={owner:id,actionId};out.push('se vuelve invisible');
   }else if(row.kind==='blink'){
    let to=null;for(let k=0;k<12&&!to;k++){const a=k*Math.PI/6,p={floor:from.floor,x:aim.x+Math.cos(a)*1.3,z:aim.z+Math.sin(a)*1.3};if(teleportWorld.canOccupy?.(p)&&!mapPositionOccupied(id,p,from)&&participants.distance(from,p)<=row.range)to=p;}
    if(!to)return null;caster.mapParticipant.position=to;out.push('se teletransporta junto a '+(play.targetId==='player'?'ti':who(play.targetId)));
   }else{
    const all=['player',...mapIds()].filter(k=>k!==id&&get(k)?.hp>0).map(k=>({id:k,...aiPoint(k)})).filter(p=>Number.isFinite(p.x)&&p.floor===from.floor&&!p.inactive&&!grab?.outOfReach(id,p.id));
    const inside=row.kind==='sure'||row.shape==='one'?all.filter(p=>p.id===play.targetId&&participants.distance(from,p)<=row.range+.5):K.covered(row,from,{...aim,id:play.targetId},all),selective=/Presencia aterradora|Rostro|Nimbo|Chillido|Gemido/i.test(row.label),rel=actor.mapParticipant.relation;
    const hit=inside.filter(p=>see(p)&&!(row.spellId&&warded(id,p.id,row.spellId))&&!(selective&&(p.id==='player'?'ally':mapActor(p.id)?.mapParticipant?.relation)===rel));
    if(!hit.length)return null;
    const packets=(row.damage||[]).map(d=>({type:d.type,raw:roll(d.dice)}));
    for(const p of hit){
     const t=get(p.id),view={type:p.id==='player'?'humanoid':t.creatureType};if(row.only&&!row.only.includes(view.type)||row.except?.includes(view.type)||row.once&&t.steeled?.includes(actor.bestiaryId+':'+row.use))continue;
     let save=null;if(row.kind==='save')save=combat.savingThrow(t,row.ability,row.dc,{magical:!!row.magic||row.once,random,...(p.id==='player'?{chooseLuck}:{}),preventsPoisoned:row.condition==='poisoned'});
     let damage=0;
     if(packets.length){
      const evasion=row.half&&row.ability==='dex'&&p.id==='player'&&['rogue','monk'].includes(t.classId)&&t.level>=7;
      const parts=packets.map(x=>({type:x.type,amount:save?.success?evasion?0:row.half?Math.floor(x.raw/2):0:evasion?Math.floor(x.raw/2):x.raw}));
      const d=combat.resolveTurnDamage(n,p.id,parts,{sourceActor:caster,magical:true,spell:!!row.spellId,random,chooseEndurance,...(p.id==='player'?{chooseLuck,chooseTomb}:{}),now:readMinute()});combat.copyDamageResult(t,d);damage=d.damage;if(d.damageBreakdown?.length)breakdown=d.damageBreakdown;
     }
     let note=p.id==='player'?'te':who(p.id);const failed=!save||!save.success;
     if(save?.success&&row.once)t.steeled=[...new Set([...(t.steeled||[]),actor.bestiaryId+':'+row.use])];
     const lands=row.condition&&failed&&t.hp>0&&!t.conditionImmunities?.includes(row.condition)&&!t.conditions?.includes(row.condition);
     if(lands){t.conditions=[...(t.conditions||[]),row.condition];delete t.dodging;
      if(row.rounds)t.lingering=[...(t.lingering||[]).filter(e=>e.condition!==row.condition),{condition:row.condition,ability:row.ability,dc:row.dc,rounds:row.rounds,...(row.repeat?{}:{save:false}),...(row.wakes?{wakeHp:t.hp}:{}),...(row.concentration?{by:id,actionId}:{})}];}
     events.push({targetId:p.id,saved:save?.success||false,hit:!save||!save.success,damage,damageBreakdown:packets.length?[{type:packets[0].type}]:[]});
     const total=save?(save.automatic?'falla':(save.roll+save.bonus)+' contra CD '+row.dc):'';
     out.push((p.id==='player'?'a ti':'a '+note)+(damage?': '+damage+' PG':'')+(lands?(damage?', ':': ')+STATE_TEXT[row.condition]:'')+(save?' (salvación '+total+(save.success?', bien':'')+')':''));
    }
    if(!events.length)return null;
    if(row.concentration)caster.spellcasting={...caster.spellcasting,concentration:{spellId:row.spellId,duration:'Up to 1 minute',actionId,remainingSeconds:60}};
   }
   if(row.kind!=='veil')combat.breakSpellVeil?.(caster);
   spendKit(caster,row);
   n.creatureTurns.actionsUsed=[...new Set([...(n.creatureTurns.actionsUsed||[]),id])];
   n.revision++;n.actionSequence++;n.traitActions=[...(n.traitActions||[]),actionId].slice(-200);
   n.lastMapSpell={revision:n.revision,actorId:id,spellId:row.spellId||'kit-'+({cone:'cone',line:'line',burst:'burst'}[row.shape]||'aura'),events,point:{floor:aim.floor,x:aim.x,z:aim.z},damageBreakdown:breakdown,manual:false};
   commitCreature(n);
   return row.kind==='heal'||row.kind==='veil'||row.kind==='blink'?label+': '+out[0]:label+' '+out.join('; ');
  }
  // Ataques que la IA puede usar: los del texto del SRD (cuerpo a cuerpo, a distancia y múltiple).
  const aiStrikeCache=new WeakMap();
  function aiStrikes(actor){
   const K=globalThis.FHDndCreatureTactics,texts=globalThis.FH_DND_BESTIARY_ACTION_TEXT;
   if(!K||!texts||actor?.chainBond)return simpleMapStrikes(actor);
   let rows=aiStrikeCache.get(actor);
   if(!rows){const full=K.complete(actor,texts);if(full){actor.actions=full;simpleMapStrikeCache.delete(actor);}rows=K.strikes(actor,texts);if(!rows.length)rows=simpleMapStrikes(actor);aiStrikeCache.set(actor,rows);}
   return rows;
  }
  // Efecto añadido del golpe (veneno, derribo, parálisis…): salvación y consecuencia, una vez por acción.
  function applyRider(id,targetId,actionId,act=state.lastEncounterAction){
   const K=globalThis.FHDndCreatureTactics,actor=id==='player'?{...state.player,bestiaryId:state.player.warlockEffects?.polymorph?.beast}:mapActor(id);if(!K||!actor?.bestiaryId)return '';
   const hits=(act?.attacks||[]).filter(a=>a.hit);if(!hits.length)return '';
   const done=new Set(),out=[];
   for(const h of hits){
    const key=h.actionId||actionId;if(done.has(key)||id!=='player'&&grab?.rule(id)?.swallow?.action===key)continue;done.add(key);
    const r=K.rider(actor,key,globalThis.FH_DND_BESTIARY_ACTION_TEXT);if(!r)continue;
    const n=JSON.parse(JSON.stringify(state)),target=targetId==='player'?n.player:n.actors[targetId];if(!target?.hp)break;
    if(r.except?.some(x=>target.creatureType===x||String(target.speciesId||'').includes(x)))continue;
    if(r.condition&&(target.conditionImmunities?.includes(r.condition)||target.conditions?.includes(r.condition))&&!r.dice)continue;
    let save;try{save=combat.savingThrow(target,r.ability,r.dc,{random,preventsPoisoned:r.condition==='poisoned'});}catch{continue;}
    const total=(save.roll||0)+(save.bonus||0),who=targetId==='player'?'Tu salvación':'Salvación de '+creatureLabel(target);
    let text=who+' ('+total+' contra CD '+r.dc+') '+(save.success?'tiene éxito':'falla');
    if(r.dice){
     const m=/^(\d+)d(\d+)([+-]\d+)?$/.exec(r.dice),raw=combat.rollDamage(+m[1],+m[2],+(m[3]||0),{random}),amount=save.success?(r.half?Math.floor(raw/2):0):raw;
     if(amount>0){const d=combat.resolveDamage(target,[{type:r.type,amount}],{sourceActor:actor,random,chooseEndurance});combat.copyDamageResult(target,d);text+=': '+d.damage+' PG de '+(globalThis.FH_DND_TARGET_TEXT?.types?.[r.type]||r.type).toLowerCase();}
    }
    if(r.condition&&!save.success&&target.hp>0){
     target.conditions=[...new Set([...(target.conditions||[]),r.condition])];
     if(r.repeat)target.lingering=[...(target.lingering||[]).filter(e=>e.condition!==r.condition),{condition:r.condition,ability:r.ability,dc:r.dc,rounds:10}];
     text+=': '+({prone:'derribado',paralyzed:'paralizado',stunned:'aturdido',poisoned:'envenenado'})[r.condition];
    }
    n.revision++;commitCreature(n);out.push(text+'.');
   }
   const caught=grab?.onHit(id,targetId,{...act,actionId:act?.actionId||actionId});if(caught)out.push(caught+(/[!)]$/.test(caught)&&/^[¡]/.test(caught)?'':'.'));
   return out.join(' ');
  }
  // Lo que añade el golpe de tu forma: el segundo daño, el derribo o el veneno, y el agarre.
  function formBite(id,weapon,result){
   const a=state.player.actions?.[+weapon.id.slice(11)];if(!a)return;const out=[],more=a.damage?.[1],m=/^(\d+)(?:d(\d+)([+-]\d+)?)?$/.exec(more?.dice||'');
   if(m){const n=JSON.parse(JSON.stringify(state)),t=n.actors[id],amount=m[2]?combat.rollDamage((result.critical?2:1)*+m[1],+m[2],+(m[3]||0),{random}):+m[1],d=combat.resolveDamage(t,[{type:more.type,amount}],{sourceActor:n.player,random});combat.copyDamageResult(t,d);n.revision++;commitCreature(n);if(d.damage)out.push('+'+d.damage+' PG de '+(globalThis.FH_DND_TARGET_TEXT?.types?.[more.type]||more.type).toLowerCase()+'.');}
   if(state.actors[id]?.hp>0){const extra=applyRider('player',id,a.id,{actionId:a.id,attacks:[{hit:true,actionId:a.id}]});if(extra)out.push(extra);}
   if(out.length)notice(out.join(' '),3000);
  }
  // Al final de su turno, quien sufre un estado con salvación repetida lo intenta otra vez.
  function lingeringSaves(id){
   const who=id==='player'?state.player:state.actors[id];if(!who?.lingering?.length)return;
   const n=JSON.parse(JSON.stringify(state)),a=id==='player'?n.player:n.actors[id],keep=[],lines=[];
   for(const e of a.lingering){
    const lost=e.by&&!(n.actors[e.by]?.hp>0&&n.actors[e.by].spellcasting?.concentration?.actionId===e.actionId)||Number.isFinite(e.wakeHp)&&a.hp<e.wakeHp;
    let ok=lost;if(!ok&&a.hp>0&&e.save!==false)try{ok=combat.savingThrow(a,e.ability,e.dc,{random}).success;}catch{}
    if(ok||e.rounds<=1||a.hp<=0){a.conditions=(a.conditions||[]).filter(c=>c!==e.condition);lines.push(e.condition);}else keep.push({...e,rounds:e.rounds-1});
   }
   if(keep.length)a.lingering=keep;else delete a.lingering;
   n.revision++;commitCreature(n);
   if(lines.length)notice((id==='player'?'Te libras del efecto':creatureLabel(a)+' se libra del efecto')+'.',2000);
  }
  // Un efecto sostenido por concentración, o un sueño, se corta en cuanto cae su causa.
  function sweepEffects(){
   const gone=(a,e)=>e.by&&!(state.actors[e.by]?.hp>0&&state.actors[e.by].spellcasting?.concentration?.actionId===e.actionId)||Number.isFinite(e.wakeHp)&&a.hp<e.wakeHp;
   if(![state.player,...Object.values(state.actors)].some(a=>a.lingering?.some(e=>gone(a,e))))return;
   const n=JSON.parse(JSON.stringify(state));
   for(const a of [n.player,...Object.values(n.actors)])if(a.lingering){const out=a.lingering.filter(e=>gone(a,e)).map(e=>e.condition);if(!out.length)continue;a.lingering=a.lingering.filter(e=>!out.includes(e.condition));a.conditions=(a.conditions||[]).filter(c=>!out.includes(c));if(!a.lingering.length)delete a.lingering;}
   n.revision++;commitCreature(n);
  }
  function aiPoint(targetId){return targetId==='player'?player():mapActor(targetId)?.mapParticipant.position||null;}
  function aiMove(id,targetId,stopAtFt,away){
   let moved=false,route=null;if(!away)stopAtFt=Math.max(2.5,stopAtFt-.75);
   const around=(from,point)=>{const W=globalThis.FHDndLifeWorld,L=globalThis.FHDndLife,who=mapActor(id);if(!L?.path)return null;const open=(x,z)=>(W?.walkable?W.walkable(from.floor,x,z):teleportWorld.canOccupy({floor:from.floor,x,z}))&&!mapPositionOccupied(id,{floor:from.floor,x,z},from),near=wary(who)?1:0;
    return (near&&walls?.any()?L.path(from,point,(x,z)=>open(x,z)&&!walls.near(from.floor,x,z,true,id),{cell:.762,maxNodes:4000}):null)?.slice(1)||L.path(from,point,(x,z)=>open(x,z)&&!walls?.near(from.floor,x,z,false,id),{cell:.762,maxNodes:4000})?.slice(1)||null;};
   // Con un muro sólido en medio, da el rodeo desde el principio.
   if(!away&&walls?.any()){const from=mapActor(id)?.mapParticipant.position,point=aiPoint(targetId);if(from&&point&&!walls.open(from,point,'move'))route=around(from,point);}
   for(let i=0;i<60;i++){
    const t=state.creatureTurns,actor=mapActor(id),point=aiPoint(targetId);
    if(!actor||actor.hp<=0||t?.order[t.at]!==id||!point)break;
    const from=actor.mapParticipant.position,left=Math.max(0,combat.movementSpeed(actor)-(t.practiceMovedFt||0))/(actor.conditions?.includes('prone')?2:1);
    const d=participants.distance(from,point);if(left<=1e-6||!away&&d<=stopAtFt+1e-6)break;
    let to=null;
    if(route){while(route.length&&Math.hypot(route[0].x-from.x,route[0].z-from.z)<.05)route.shift();const w=route[0];if(!w)break;const len=Math.hypot(w.x-from.x,w.z-from.z),q=Math.min(1,Math.min(5,left)*.3048/len);to={floor:from.floor,x:from.x+(w.x-from.x)*q,z:from.z+(w.z-from.z)*q};}
    else to=globalThis.FHDndGoap.destination(from,point,{stopAtFt,budgetFt:Math.min(5,left),away});
    if(!to)break;
    const adjacent=d<=5+1e-6,disengage=away&&adjacent&&bestiary.ownActionAvailable(state,id);
    // Delante hay fuego o cuchillas: rodea si puede; si no hay otro camino, solo cruza quien puede aguantarlo.
    if(walls?.any()&&wary(actor)){const hurt=walls.risk(from,to,feels(actor),id);if(hurt>actor.hp*.12){if(away)break;if(!route&&(route=around(from,point)))continue;if(hurt>actor.hp*.5)break;}}
    try{moveMapCreatureTo(id,to,disengage);moved=true;}
    catch{
     // Camino directo bloqueado: rodea muebles y abre puertas sin llave.
     const W=globalThis.FHDndLifeWorld,L=globalThis.FHDndLife;
     if(route){if(W?.openDoorNear?.(from.floor,to.x,to.z)&&i<40)continue;break;}
     if(away||!W?.walkable||!L?.path)break;
     route=around(from,point);
     if(!route)break;
    }
   }
   return moved;
  }
  // Quien no piensa no esquiva el fuego.
  const wary=a=>!['construct','ooze','plant'].includes(M5(a)?.type)&&!(M5(a)?.type==='undead'&&(a.abilities?.int??10)<8);
  // Acaba el turno en el borde de las llamas: se aparta si le queda paso y no tiene a nadie encima.
  function aiLeaveHeat(id,floor=.12){
   const a=mapActor(id),from=a?.mapParticipant.position;if(!from||!walls?.any()||!wary(a))return false;const hurt=walls.heat(id,from,feels(a)),quiet=walls.mute(from)&&caster(id);
   if(!quiet&&hurt<=a.hp*floor||a.held)return false;const left=Math.max(0,combat.movementSpeed(a)-(state.creatureTurns?.practiceMovedFt||0));
   for(let ft=5;ft<=left+1e-6;ft+=5)for(let k=0;k<12;k++){const to={floor:from.floor,x:from.x+Math.cos(k*Math.PI/6)*ft*.3048,z:from.z+Math.sin(k*Math.PI/6)*ft*.3048};if(ft+walls.drag(id,from,to)>left+1e-6||walls.heat(id,to,feels(a))>0||quiet&&walls.mute(to)||walls.near(to.floor,to.x,to.z,false,id)||walls.barred(id,from,to)||walls.risk(from,to,feels(a),id)>a.hp*.3||!walls.open(from,to,'move')||!standFree(id,to))continue;
    try{for(let at=5;at<=ft;at+=5){const here=mapActor(id).mapParticipant.position,k2=Math.min(1,5/((ft-at)+5));moveMapCreatureTo(id,{floor:from.floor,x:here.x+(to.x-here.x)*k2,z:here.z+(to.z-here.z)*k2},false);}}catch{}
    const now=mapActor(id);return !!now&&now.hp>0&&walls.heat(id,now.mapParticipant.position,feels(now))===0;}
   return false;
  }
  // Un muro de hielo o de piedra le cierra el paso: golpea el tramo que tiene delante.
  function aiBreakWall(id,targetId){
   const a=mapActor(id),from=a?.mapParticipant.position,aim=aiPoint(targetId);if(!from||!aim||!walls?.any()||!bestiary.ownActionAvailable(state,id))return null;const spot=walls.between(from,aim);if(!spot)return null;
   const rows=aiStrikes(a).filter(s=>!s.ranged&&s.reach+1>=spot.feet).sort((x,y)=>y.average-x.average),row=rows[0],bite=(a.actions||[]).filter(x=>Number.isFinite(x.attack_bonus)&&x.damage?.length).map(x=>({x,avg:x.damage.reduce((n,d)=>n+(globalThis.FHDndCreatureKit?.average(d.damage_dice||d.dice)||0),0)})).sort((p,q)=>q.avg-p.avg)[0];if(!row||!bite)return null;
   const text=strikeWall(spot,bite.x.attack_bonus,Math.max(1,Math.round(row.average/Math.max(1,bite.avg))),bite.x.damage.map(d=>({dice:String(d.damage_dice||d.dice).replace(/\s/g,''),type:d.type})));
   const n=JSON.parse(JSON.stringify(state));n.creatureTurns.actionsUsed=[...new Set([...(n.creatureTurns.actionsUsed||[]),id])];n.revision++;commitCreature(n);return text;
  }
  function strikeWall(spot,bonus,times,packs){
   const info=globalThis.FHDndWalls.SPELLS[spot.wall.spell],ac=spot.wall.ac||info.ac;let sum=0,hits=0,last=null;
   for(let i=0;i<times;i++){const die=combat.rollDie(20,random);if(die===1||die!==20&&die+bonus<ac)continue;hits++;for(const p of packs){const m=/^(\d+)d(\d+)([+-]\d+)?$/.exec(p.dice);if(!m)continue;last=walls.smash(spot,combat.rollDamage(+m[1]*(die===20?2:1),+m[2],+(m[3]||0),{random}),p.type);sum+=last?.damage||0;}}
   return hits?'golpea el '+info.name.toLowerCase()+' ('+sum+' PG)'+(last?.broke?' y abre un hueco':''):'no logra romper el '+info.name.toLowerCase();
  }
  // Enredado en una zona y sin nadie a mano: gasta su acción en soltarse.
  function aiStruggle(id){
   const a=mapActor(id),h=a?.held;if(!h?.zone||h.aloft||h.pit||!bestiary.ownActionAvailable(state,id))return null;const near=aiSnapshot(id,[]).targets.some(t=>t.hp>0&&t.visible&&t.distanceFt<=Math.max(5,...aiStrikes(a).filter(s=>!s.ranged).map(s=>s.reach||5))+.5),far=aiStrikes(a).some(s=>s.ranged);if(near||far&&walls.heat(id,a.mapParticipant.position,feels(a))<=a.hp*.3)return null;
   const mod=k=>Math.floor(((a.abilities?.[k]??10)-10)/2),n=JSON.parse(JSON.stringify(state));n.creatureTurns.actionsUsed=[...new Set([...(n.creatureTurns.actionsUsed||[]),id])];n.revision++;commitCreature(n);
   const r=grab.struggle(id,h.ability==='best'?Math.max(mod('str'),mod('dex')):mod('str'));return [r.ok?'se suelta de '+h.label.toLowerCase():'forcejea y sigue enredado'];
  }
  /* Zonas que extiende una criatura, o que ya tiene y puede guiar. */
  const caster=id=>!!(id==='player'?state.player.spellcasting?.spells?.length:state.actors[id]&&bestiary.mapSpellOptions(state.actors[id]).length>1);
  function zonePlays(id,base,foes,friends){
   const W=globalThis.FHDndWalls,actor=mapActor(id),me=base.self,seen=foes.filter(f=>f.hp>0&&f.visible),out=[];if(!W||!walls||!seen.length||hushed(actor,{}))return out;
   const soak=(t,type)=>t.immunities.includes(type)?0:t.resistances.includes(type)?.5:1,ago=use=>{const r=aiMemory.get(id)?.[use];return r!==undefined&&(state.creatureTurns?.round||1)-r<=2;},nameOf=k=>globalThis.FH_DND_CONTENT_TEXT?.spellNames?.[k]||W.SPELLS[k].name;
   for(const w of walls.owned(id)){
    const s=W.SPELLS[w.spell];if(s.bolt)for(const t of seen)if(Math.hypot(t.x-w.c.x,t.z-w.c.z)<=w.r&&!friends.some(f=>f.hp>0&&participants.distance(t,f)<=6))out.push({id:'zone:bolt',use:'zone:bolt',kind:'wall',label:'un relámpago',value:Math.min(t.hp,W.mean(W.pack(w,'bolt').dice)*.78*soak(t,'lightning')),targetId:t.id,hits:[t.id],guide:{zone:w.id,bolt:true,to:{x:t.x,z:t.z}},row:{use:'zone:bolt',cost:0,label:'un relámpago'}});
    if(s.move?.cost==='action')for(const t of seen)if(!W.inside(w,t)&&Math.hypot(t.x-w.c.x,t.z-w.c.z)<=s.move.feet*.3048&&!friends.some(f=>f.hp>0&&W.inside({...w,c:{x:t.x,z:t.z}},f)))out.push({id:'zone:move',use:'zone:move',kind:'wall',label:s.name,value:Math.min(t.hp,W.mean(W.pack(w,'touch').dice)*.7*soak(t,s.touch[1])),targetId:t.id,hits:[t.id],guide:{zone:w.id,to:{x:t.x,z:t.z}},row:{use:'zone:move',cost:0,label:s.name}});
   }
   if(actor.spellcasting?.concentration||(state.walls||[]).some(w=>w.owner===id))return out;
   for(const o of bestiary.mapSpellOptions(actor)){
    const s=W.casts(o.id)?W.SPELLS[o.id]:null;
    // El globo le conviene a quien se mide con otros lanzadores.
    if(s?.globe&&!ago(o.key)){const mages=seen.filter(f=>caster(f.id)).length,cost=o.max===null?0:o.level,worth=mages*15+friends.filter(f=>f.hp>0&&participants.distance(me,f)<=10).length*3-cost*1.1,level=Math.max(o.level||0,s.from);if(mages&&worth>2)out.push({id:'wall:'+o.id,use:o.key,kind:'wall',label:nameOf(o.id),value:worth,targetId:id,hits:[id],form:W.shape(o.id,{floor:me.floor,x:me.x,z:me.z},{level}),row:{use:o.key,spellId:o.id,max:o.max,cost,level,dc:o.dc||13,usage:null,label:nameOf(o.id)}});}
    if(!s?.zone||s.globe||s.null||o.bonus||s.here||s.wards||s.beam||s.quake||s.lift)continue;const level=Math.max(o.level||0,s.from),range=s.aura?0:SpellRange(o.spell),form=p=>W.shape(o.id,{floor:me.floor,x:p.x,z:p.z},{level}),spots=s.aura?[me]:[...seen,...seen.flatMap((a,i)=>seen.slice(i+1).map(b=>({x:(a.x+b.x)/2,z:(a.z+b.z)/2,floor:me.floor})))];
    if(ago(o.key))continue;let best=null;
    for(const p of spots){
     if(!s.aura&&participants.distance(me,{...p,floor:me.floor})>range)continue;const w={spell:o.id,level,...form(p)},under=t=>W.inside(w,t);if(!s.aura&&under(me))continue;
     const worth=t=>{if(s.bolt)return participants.distance(t,{...p,floor:me.floor})<=5?Math.min(t.hp,W.mean(W.pack(w,'bolt').dice)*.78*soak(t,'lightning'))*1.3:0;const mute=s.mute&&state.creatureTurns&&caster(t.id)?16:0,k=W.pack(w,'make'),hit=mute+(k?W.mean(k.dice)*.78*soak(t,k.type):0),stay=W.peril(w,type=>soak(t,type));return Math.min(t.hp*1.2,hit+stay*(k?.5:1.1)+(s.tread?5:0)+(k&&s.snare?7:0)+(k&&s.prone?2:0));},gets=seen.filter(t=>under(t)&&!warded(id,t.id,o.id));
     const value=gets.reduce((n,t)=>n+worth(t),0)-(s.foes?0:friends.filter(f=>f.hp>0&&under(f)).reduce((n,t)=>n+worth(t),0)*1.4);if(gets.length&&(!best||value>best.value))best={value,targetId:gets[0].id,hits:gets.map(t=>t.id),form:form(p),to:{x:p.x,z:p.z}};
    }
    const cost=o.max===null?0:o.level,value=best?best.value-(cost||0)*1.1:0,label=nameOf(o.id);if(value>2)out.push({id:'wall:'+o.id,use:o.key,kind:'wall',label,value,targetId:best.targetId,hits:best.hits,form:best.form,to:best.to,row:{use:o.key,spellId:o.id,max:o.max,cost,level,dc:o.dc||13,usage:null,label}});
   }
   return out;
  }
  function aiGuide(id,play){
   const g=play.guide,w=(state.walls||[]).find(x=>x.id===g.zone);if(!w)return null;const n=JSON.parse(JSON.stringify(state));n.creatureTurns.actionsUsed=[...new Set([...(n.creatureTurns.actionsUsed||[]),id])];n.revision++;commitCreature(n);
   const r=g.bolt?walls.bolt(w.id,g.to):walls.guide(w.id,g.to);return (g.bolt?'llama un relámpago':'mueve '+play.label.toLowerCase())+(r?.text?' ('+r.text+')':'');
  }
  // Arma espiritual: la crea si aún no la tiene y no lanzó otro conjuro, y golpea cada turno con la acción adicional.
  function aiSpirit(id,cast){
   const W=globalThis.FHDndWalls;if(!W||!walls||!combat.bonusActionAvailable(state,id))return null;const actor=mapActor(id),me=actor.mapParticipant.position;let w=walls.owned(id).find(x=>W.SPELLS[x.spell].weapon);
   const o=w||cast||hushed(actor,{})?null:bestiary.mapSpellOptions(actor).filter(x=>x.bonus&&W.SPELLS[x.id]?.weapon&&(x.max===null||actor.spellSlots?.[x.level]===undefined||actor.spellSlots[x.level]>0)).sort((a,b)=>a.level-b.level)[0];if(!w&&!o)return null;
   const from=w?w.c:me,reach=(w?W.SPELLS[w.spell].weapon.feet+5:60)*.3048,t=aiSnapshot(id,[]).targets.filter(x=>x.hp>0&&x.visible).map(x=>({x,p:aiPoint(x.id)})).filter(q=>q.p&&q.p.floor===me.floor&&Math.hypot(q.p.x-from.x,q.p.z-from.z)<=reach).sort((a,b)=>a.x.hp-b.x.hp)[0];if(!t)return null;
   const n=JSON.parse(JSON.stringify(state));n.creatureTurns.bonusActionsUsed=[...new Set([...(n.creatureTurns.bonusActionsUsed||[]),id])];if(o)spendKit(n.actors[id],{use:o.key,spellId:o.id,max:o.max,cost:o.max===null?0:o.level,level:o.level,usage:null});n.revision++;commitCreature(n);
   if(!w){const gap=Math.hypot(t.p.x-me.x,t.p.z-me.z)||1;w=walls.raise({spell:o.id,owner:id,level:o.level,dc:o.dc||13,...W.shape(o.id,{floor:me.floor,x:t.p.x-(t.p.x-me.x)/gap*1.2,z:t.p.z-(t.p.z-me.z)/gap*1.2},{level:o.level})})?.wall;if(!w)return null;}
   const dc=w.dc||13,trait=(actor.spellcasting?.attackBonus??dc-8),mod=Math.max(...['wis','cha','int'].map(k=>Math.floor(((actor.abilities?.[k]??10)-10)/2))),r=walls.swing(w.id,t.x.id,{bonus:trait,modifier:mod,ac:combat.armorClass(t.x.id==='player'?state.player:mapActor(t.x.id))});
   return (o?'crea un arma espiritual, que ':'su arma espiritual ')+(r?.hit?'impacta ('+r.damage+' PG)':'falla')+(t.x.id==='player'?' contra ti':' contra '+creatureLabel(state.actors[t.x.id]||{}));
  }
  // Lo que se guía con la acción adicional: la esfera embiste cada turno.
  function aiNudge(id){
   const W=globalThis.FHDndWalls,w=walls?.owned(id).find(x=>W.SPELLS[x.spell].move?.cost==='bonus');if(!w||!combat.bonusActionAvailable(state,id))return null;const t=aiSnapshot(id,[]).targets.filter(x=>x.hp>0&&x.visible).map(x=>({x,p:aiPoint(x.id)})).filter(o=>o.p).sort((a,b)=>Math.hypot(a.p.x-w.c.x,a.p.z-w.c.z)-Math.hypot(b.p.x-w.c.x,b.p.z-w.c.z))[0];if(!t)return null;
   const n=JSON.parse(JSON.stringify(state));n.creatureTurns.bonusActionsUsed=[...new Set([...(n.creatureTurns.bonusActionsUsed||[]),id])];n.revision++;commitCreature(n);const r=walls.guide(w.id,t.p);return 'mueve '+W.SPELLS[w.spell].name.toLowerCase()+(r?.text?' ('+r.text+')':'');
  }
  /* El personaje usa su zona: la mueve, llama otro rayo o golpea con el arma espiritual. */
  function zoneAct(zoneId,{to=null,targetId=null}={}){
   const W=globalThis.FHDndWalls,w=(state.walls||[]).find(x=>x.id===zoneId&&x.owner==='player'),s=W?.SPELLS[w?.spell],way=s?.bolt||s?.move||s?.weapon;if(!way)throw Error('Ese conjuro ya no está.');const t=state.creatureTurns,bonus=way.cost==='bonus';
   if(t&&t.order[t.at]!=='player')throw Error('Espera tu turno.');if(t&&(bonus?!combat.bonusActionAvailable(state,'player'):!bestiary.ownActionAvailable(state,'player')))throw Error(bonus?'Ya usaste tu acción adicional.':'Ya usaste tu acción.');
   const aim=s.weapon?pointOf(targetId):to;if(!aim)throw Error('Toca a un enemigo.');const far=Math.hypot(aim.x-w.c.x,aim.z-w.c.z)/.3048;if(s.weapon&&far>s.weapon.feet+5+1e-6)throw Error('El arma espiritual está a '+Math.round(far)+' pies y solo avanza '+s.weapon.feet+'.');if(s.bolt&&far>s.r+1e-6)throw Error('Ese punto queda fuera de la nube.');
   if(t){const n=JSON.parse(JSON.stringify(state)),key=bonus?'bonusActionsUsed':'actionsUsed';n.creatureTurns[key]=[...new Set([...(n.creatureTurns[key]||[]),'player'])];n.revision++;commitCreature(n);}
   if(s.weapon){const c=state.player.spellcasting,mod=Math.floor(((state.player.abilities?.[c?.ability]??10)-10)/2),target=mapActor(targetId),r=walls.swing(zoneId,targetId,{bonus:(c?.dc||8+mod+Math.ceil(state.player.level/4)+1)-8,modifier:mod,ac:combat.armorClass(target)});return r?'Arma espiritual ('+r.total+') contra '+creatureLabel(target)+': '+(r.hit?(r.critical?'¡crítico! ':'')+r.damage+' PG.':'falla.'):'El arma espiritual no llega.';}
   const r=s.bolt?walls.bolt(zoneId,aim):walls.guide(zoneId,aim);return s.name+(s.bolt?': cae otro rayo':' se mueve')+(r?.text?': '+r.text:'')+'.';
  }
  /* Muros que levanta una criatura: dónde le convienen. */
  function wallPlays(id,base,foes,friends){
   const W=globalThis.FHDndWalls,actor=mapActor(id),K=globalThis.FHDndCreatureKit;if(!W||!walls||!K||(state.walls||[]).some(w=>w.owner===id))return [];const seen=foes.filter(f=>f.hp>0&&f.visible),me=base.self,out=[];if(!seen.length)return [];
   const rows=actor.spellcasting?.concentration?[]:bestiary.mapSpellOptions(actor).filter(o=>W.casts(o.id)&&!W.SPELLS[o.id].zone&&!o.bonus&&!hushed(actor,o)).map(o=>({use:o.key,spellId:o.id,max:o.max,cost:o.max===null?0:o.level,level:o.level,dc:o.dc||13,range:SpellRange(o.spell),usage:null}));
   if(actor.bestiaryId==='ice-devil'){const row={use:'action-4',usage:{kind:'recharge',min:6}};if(K.ready(actor,row))rows.push({...row,spellId:'wall-of-ice',cost:0,level:6,dc:17,range:60,own:{ac:5,len:30,r:10*.3048,minutes:1}});}
   for(const row of rows){
    const info=W.SPELLS[row.spellId],name=globalThis.FH_DND_CONTENT_TEXT?.spellNames?.[row.spellId]||info.name;let best=null;
    if(row.spellId==='wall-of-force'){
     // Encierra al más fuerte para pelear con el resto; nunca deja al personaje sin nada que hacer.
     if(seen.length<2)continue;const big=seen.filter(f=>f.id!=='player').sort((a,b)=>b.hp-a.hp)[0];if(!big||participants.distance(me,big)>row.range||[me,...seen.filter(f=>f!==big),...friends].some(f=>participants.distance(big,f)<12.5))continue;best={value:Math.min(24,big.hp*.35),targetId:big.id,form:W.shape(row.spellId,big,{ring:true})};
    }else{
     const pack=info.make||info.touch;if(!pack)continue;const mean=W.mean(W.pack({spell:row.spellId,level:row.level},info.make?'make':'touch').dice)*(info.make?.78:.6);
     for(const aim of seen){if(participants.distance(me,aim)>row.range)continue;for(let k=0;k<12;k++){
      const form=W.shape(row.spellId,aim,{angle:k*Math.PI/12,feet:Math.min(row.own?.len||60,info.len)}),wall={spell:row.spellId,...form,side:1},under=p=>W.inside(wall,p,.5);if(under(me))continue;
      const hurt=t=>Math.min(t.hp,mean*(t.immunities.includes(pack[1])?0:t.resistances.includes(pack[1])?.5:1)),gets=seen.filter(under);let value=gets.reduce((n,t)=>n+hurt(t),0)-friends.filter(f=>f.hp>0&&under(f)).reduce((n,t)=>n+hurt(t),0)*1.4;
      let side=1;if(info.side){const hot=s=>seen.filter(f=>W.hot({...wall,side:s},f)).length-friends.filter(f=>W.hot({...wall,side:s},f)).length*1.5-(W.hot({...wall,side:s},me)?2:0);side=hot(1)>=hot(-1)?1:-1;value+=Math.max(0,hot(side))*4;}
      if(!best||value>best.value)best={value,targetId:aim.id,hits:gets.map(t=>t.id),form:{...form,side}};
     }}
    }
    if(!best)continue;const ago=aiMemory.get(id)?.[row.use];if(ago!==undefined&&(state.creatureTurns?.round||1)-ago<=2)continue;const value=best.value-(row.cost||0)*1.1;if(value>2)out.push({id:'wall:'+row.spellId,use:row.use,kind:'wall',label:name,value,targetId:best.targetId,hits:best.hits||[best.targetId],form:best.form,row:{...row,label:name}});
   }
   return out;
  }
  const INERT=['animated-armor','flying-sword','rug-of-smothering'];
  const SpellRange=s=>Number(/^(\d+)/.exec(s?.range||'')?.[1])||60;
  function aiRaise(id,play){
   if(play.guide)return walls&&bestiary.ownActionAvailable(state,id)?aiGuide(id,play):null;
   const row=play.row,actor=mapActor(id);if(!walls||!bestiary.ownActionAvailable(state,id))return null;const actionId=sessionId+':wall:'+(++sequence),info=globalThis.FHDndWalls.SPELLS[row.spellId],n=JSON.parse(JSON.stringify(state)),caster=n.actors[id];combat.breakSpellVeil?.(caster);
   const holds=!info.zone||globalThis.FHDndContent2014?.spells?.[row.spellId]?.concentration!==false;if(!row.own&&holds)caster.spellcasting={...caster.spellcasting,concentration:{spellId:row.spellId,duration:'Up to '+info.min+' minute'+(info.min>1?'s':''),actionId,remainingSeconds:info.min*60}};
   spendKit(caster,{...row,spellId:row.own?null:row.spellId});n.creatureTurns.actionsUsed=[...new Set([...(n.creatureTurns.actionsUsed||[]),id])];n.revision++;n.actionSequence++;commitCreature(n);
   const r=walls.raise({spell:row.spellId,owner:id,level:row.level,dc:row.dc,...(row.own?{tied:true,ac:row.own.ac,minutes:row.own.minutes}:holds?{actionId}:{}),...play.form});
   if(info.zone){const strike=info.bolt&&r?.wall&&play.to?walls.bolt(r.wall.id,play.to):null,text=strike?.text||r?.text;return 'lanza '+play.label.toLowerCase()+(text?' ('+text+')':'');}
   return 'levanta '+play.label.toLowerCase()+(r?.rows.length?' ('+r.rows.map(x=>(x.id==='player'?'a ti':creatureLabel(state.actors[x.id]||{}))+' '+x.damage+' PG').join(', ')+')':'');
  }
  /* Tragar a quien ya tiene sujeto, o engullirlo sin más si es un cubo gelatinoso. */
  function aiSwallow(id){
   if(!grab||!bestiary.ownActionAvailable(state,id))return null;const view=aiSnapshot(id,[]),p=grab.prey(id,view.targets);if(!p)return null;const name=k=>k==='player'?'ti':creatureLabel(state.actors[k]||{});
   if(p.dodge){
    const t=view.targets.find(x=>x.id===p.targetId);if(!t||t.distanceFt>view.self.speedLeftFt+5)return null;if(t.distanceFt>5&&!aiMove(id,p.targetId,5,false))return null;if(participants.distance(mapActor(id).mapParticipant.position,aiPoint(p.targetId))>7)return ['se acerca'];
    const n=JSON.parse(JSON.stringify(state));n.creatureTurns.actionsUsed=[...new Set([...(n.creatureTurns.actionsUsed||[]),id])];n.revision++;commitCreature(n);return ['se echa encima de '+name(p.targetId),grab.engulf(id,p.targetId)];
   }
   const rows=aiStrikes(mapActor(id)).filter(s=>s.parts===1&&!s.ranged&&(p.bite?/mordisco/i.test(s.label):s.id===p.action)),row=rows[0],context=row&&mapStrikeContext(id,p.targetId,row.id,false,row);if(!context)return null;
   const act=creatureAction({actorId:id,targetId:p.targetId,actionId:row.id,context}).lastEncounterAction;let text=act.hit?(p.targetId==='player'?'te muerde':'muerde a '+name(p.targetId))+' ('+act.damage+' PG)':p.targetId==='player'?'intenta tragarte':'intenta tragarse a '+name(p.targetId);const alive=p.targetId==='player'?state.player.hp>0:state.actors[p.targetId]?.hp>0;
   if(act.hit&&alive)text+=(p.bite?' y '+grab.swallow(id,p.targetId):(x=>x?', '+x:'')(applyRider(id,p.targetId,row.id)));return [text];
  }
  /* Dominar, confundir, desterrar… con conjuro o con un don propio: qué le conviene y a quién. */
  function controlPlays(id,base,foes,friends,memory={}){
   const C=globalThis.FHDndControl,K=globalThis.FHDndCreatureKit,actor=mapActor(id);if(!control||!C||!K||!foes.length)return [];
   const g=control.gift(id),busy=!!actor.spellcasting?.concentration,rows=bestiary.mapSpellOptions(actor).filter(o=>C.casts(o.id)&&!o.bonus&&!hushed(actor,o)&&!(busy&&C.holds(o.id,o.level)&&actor.spellcasting.concentration.spellId!=='telekinesis')).filter(o=>!busy||!C.holds(o.id,o.level)||o.id==='telekinesis').map(o=>{const level=o.level||C.SPELLS[o.id].from,again=busy&&o.id==='telekinesis';if(again)return {again,use:'again:telekinesis',spell:o.id,label:globalThis.FH_DND_CONTENT_TEXT?.spellNames?.[o.id]||o.id,rule:{...C.SPELLS[o.id],key:o.id},radius:0,dc:o.dc||13,range:C.SPELLS[o.id].range,level,max:null,cost:0,usage:null};return {use:o.key,spell:o.id,label:globalThis.FH_DND_CONTENT_TEXT?.spellNames?.[o.id]||o.id,rule:{...C.SPELLS[o.id],key:o.id},radius:C.radius(o.id,level),dc:o.dc||13,range:C.SPELLS[o.id].range,level,max:o.max,cost:o.max===null?0:level,usage:null};});
   if(g&&K.ready(actor,g))rows.push({use:g.use,label:g.label,rule:g,radius:g.area||0,self:!!g.area,dc:g.dc,range:g.range,level:0,max:null,cost:0,usage:g.usage});
   if(!rows.length)return [];return control.plays(id,rows,{me:base.self,foes,friends,punch:punchOf,speed:base.self.speedLeftFt}).map(p=>{const ago=memory[p.row.use],k=!Number.isFinite(ago)?1:ago<=1?.4:ago===2?.65:ago===3?.85:1;return {...p,id:'control:'+p.row.use,use:p.row.use,kind:'control',label:p.row.label,value:p.value*k};}).filter(p=>p.value>2);
  }
  function aiControl(id,play){
   const row=play.row,actor=mapActor(id);if(!control||!bestiary.ownActionAvailable(state,id))return null;const from=actor.mapParticipant.position,hits=play.hits.filter(k=>{const p=aiPoint(k);return p&&participants.distance(from,p)<=(row.self?row.radius:row.range+row.radius)+1;});if(!hits.length)return null;
   const actionId=sessionId+':control:'+(++sequence),n=JSON.parse(JSON.stringify(state)),caster=n.actors[id],aim=aiPoint(play.targetId)||from;combat.breakSpellVeil?.(caster);spendKit(caster,{...row,spellId:row.spell});
   n.creatureTurns.actionsUsed=[...new Set([...(n.creatureTurns.actionsUsed||[]),id])];n.revision++;n.actionSequence++;n.lastMapSpell={revision:n.revision,actorId:id,spellId:row.spell||'kit-aura',events:hits.map(k=>({targetId:k})),point:{floor:aim.floor,x:aim.x,z:aim.z},damageBreakdown:[],manual:false};commitCreature(n);
   const r=control.cast({by:id,...(row.spell?{spell:row.spell}:{rule:row.rule}),targets:hits,level:row.level,dc:row.dc,actionId:row.again?actor.spellcasting?.concentration?.actionId||actionId:actionId,again:!!row.again,mode:row.rule.kind==='curse'?'lost-action':play.mode||null});return (row.spell?'lanza ':'usa ')+row.label.toLowerCase()+': '+r.text;
  }
  /* La confusión o la canción de una arpía deciden por la criatura: devuelve lo que hizo, o null si manda ella. */
  function aiOdd(id){
   const me0=mapActor(id);if(nullAt(pointOf(id))&&(INERT.includes(me0?.bestiaryId)||me0?.summon))return [me0.summon?'se desvanece mientras dure el campo antimagia':'cae inerte en el campo antimagia'];
   const how=control?.lost(id);if(how==='lure'){const by=control.effects(id).find(([,e])=>e.kind==='lure')[1].owner;return [globalThis.FHDndControl&&aiPoint(by)&&participants.distance(aiPoint(id),aiPoint(by))>5.5&&aiMove(id,by,5,false)?'camina hacia la canción':'escucha la canción'];}
   const mark=kind=>control?.effects(id).find(([,e])=>e.kind===kind)?.[1];if(!bestiary.canAct(mapActor(id)))return mark('gaze')?.mode==='sleep'?['duerme profundamente']:null;const name=k=>k==='player'?'ti':creatureLabel(mapActor(k)||{}).replace(' (bajo control)','');
   if(how==='orb')return ['golpea la esfera desde dentro sin romperla'];
   if(how==='urge'&&mark('urge').mode!=='go')return ['espera con las armas abajo'];
   if(how==='urge'||how==='panic'){const by=mark(how==='urge'?'urge':'gaze').owner,from=aiPoint(by)?by:'player',went=aiMove(id,from,0,true),out=[how==='urge'?went?'se marcha':'busca por dónde irse':went?'huye con pánico':'tiembla contra la pared'];out.away=true;return out;}
   if(how==='march'){
    // Puede golpear antes de que los pies se le vayan.
    const out=[],near=aiSnapshot(id).targets.filter(t=>t.hp>0&&t.visible).sort((a,b)=>a.distanceFt-b.distanceFt)[0],hit=near&&aiStrike(id,near.id,true);if(hit)out.push(hit.hit?'golpea ('+hit.damage+' PG) a '+name(near.id):'falla contra '+name(near.id));
    const ft=aiMarch(id,mark('march')?.heading||0);control.marched(id);return [...out,ft?'camina '+ft+' pies sin querer':'algo le cierra el paso'];
   }
   if(how==='crown'){const k=control.beside(id),hit=k&&aiStrike(id,k,false),out=[hit?(hit.hit?'la corona le hace golpear ('+hit.damage+' PG) a '+name(k):'la corona le hace atacar a '+name(k)+' y falla'):'forcejea con la corona'],foe=aiSnapshot(id).targets.filter(t=>t.hp>0&&t.visible).sort((a,b)=>a.distanceFt-b.distanceFt)[0];if(foe&&foe.distanceFt>5&&aiMove(id,foe.id,5,false))out.push('se acerca');return out;}
   if(mark('dance')&&bestiary.ownActionAvailable(state,id)){
    // Lista y con alguien a mano, a veces le conviene pegar igual; si no, intenta parar.
    const a=mapActor(id),odds=Math.max(0,Math.min(1,(21+(a.saveBonuses?.wis??Math.floor(((a.abilities?.wis??10)-10)/2))-mark('dance').dc)/20)),reach=aiSnapshot(id).targets.some(t=>t.hp>0&&t.visible&&aiStrikes(a).some(x=>t.distanceFt<=x.reach+1e-6));
    if(!reach||(a.abilities?.int??10)>=6&&odds>=.3){const v=control.stand(id);return [v.ok?'logra dejar de bailar ('+v.text+')':'baila sin poder parar ('+v.text+')'];}
   }
   if(how!=='daze')return null;const m=control.motion(id);if(m.kind==='random-move'){const ft=control.wander(id,m.direction);return [ft?'camina '+ft+' pies sin rumbo':'choca con algo y no avanza'];}
   if(m.kind==='random-melee'&&m.targetId){const hit=aiStrike(id,m.targetId,false),name=m.targetId==='player'?'ti':creatureLabel(mapActor(m.targetId)||{});return [hit?(hit.hit?'golpea ('+hit.damage+' PG) a '+name:'falla contra '+name)+' en plena confusión':'golpea al aire'];}
   return ['murmura y no hace nada'];
  }
  // Compulsión: gasta todo su paso hacia donde le ordenaron. Provoca ataques de oportunidad, pero no entra en un peligro evidente.
  function aiMarch(id,heading){
   const a0=mapActor(id).mapParticipant.position,x=a0.x,z=a0.z;
   for(let i=0;i<30;i++){const t=state.creatureTurns,a=mapActor(id);if(!a||a.hp<=0||t?.order[t.at]!==id)break;const from=a.mapParticipant.position,left=Math.max(0,combat.movementSpeed(a)-(t.practiceMovedFt||0))/(a.conditions?.includes('prone')?2:1);if(left<1)break;
    const q=Math.min(5,left)*.3048,to={floor:from.floor,x:from.x+Math.cos(heading)*q,z:from.z+Math.sin(heading)*q};if(walls?.any()&&walls.risk(from,to,feels(a),id)>0)break;try{moveMapCreatureTo(id,to,false);}catch{break;}}
   const b=mapActor(id)?.mapParticipant.position;return b?Math.round(Math.hypot(b.x-x,b.z-z)/.3048/5)*5:0;
  }
  // Sacude a un compañero dormido por una mirada, si pelea tan bien como ella.
  function aiWake(id){
   if(!control?.busy()||!bestiary.ownActionAvailable(state,id)||(mapActor(id).abilities?.int??10)<5)return null;const me=mapActor(id),rel=me.mapParticipant.relation,left=Math.max(0,combat.movementSpeed(me)-(state.creatureTurns?.practiceMovedFt||0));
   const k=['player',...mapIds()].filter(o=>o!==id&&(o==='player'?rel==='ally':mapActor(o).mapParticipant.relation===rel)&&control.effects(o).some(([,e])=>e.kind==='gaze'&&e.mode==='sleep')&&participants.distance(me.mapParticipant.position,aiPoint(o))<=left+5).sort((a,b)=>punchOf(b)-punchOf(a))[0];if(!k||punchOf(k)<punchOf(id)*.7)return null;
   if(participants.distance(me.mapParticipant.position,aiPoint(k))>5&&!aiMove(id,k,5,false)||participants.distance(mapActor(id).mapParticipant.position,aiPoint(k))>5.5)return null;
   const n=JSON.parse(JSON.stringify(state));n.creatureTurns.actionsUsed=[...new Set([...(n.creatureTurns.actionsUsed||[]),id])];n.revision++;commitCreature(n);control.wake(k);return ['despierta a '+(k==='player'?'tu personaje':creatureLabel(mapActor(k)))];
  }
  /* El fantasma entra en un humanoide si le rinde más que golpear. */
  function aiPossess(id){
   if(!possess||!bestiary.ownActionAvailable(state,id))return null;const actor=mapActor(id),r=possess.rule(id);if(!r||!globalThis.FHDndCreatureKit?.ready(actor,r))return null;
   const view=aiSnapshot(id,[]),reach=view.self.speedLeftFt+r.reach,average=punchOf;
   const touch=Math.max(0,...view.self.strikes.map(x=>x.average))*.65,p=possess.prey(id,(view.foes||[]).filter(f=>view.targets.some(t=>t.id===f.id)).map(f=>({...f,distanceFt:view.targets.find(t=>t.id===f.id).distanceFt,punch:average(f.id)})).filter(f=>f.distanceFt<=reach),{punch:touch*(.75+directorRandom()*.5)});
   if(!p)return null;const lines=[],near=()=>participants.distance(mapActor(id).mapParticipant.position,aiPoint(p.targetId))<=r.reach+1e-6;if(!near()){if(!aiMove(id,p.targetId,r.reach,false))return null;if(!near())return null;lines.push('se acerca');}
   return [...lines,possess.attempt(id,p.targetId)];
  }
  // VFX: registro de ataques del jugador (las criaturas dejan lastEncounterAction en el estado).
  const vfxLog=[];let vfxSeq=0;
  function vfxNote(actorId,targetId,result,weaponId){
   try{if(result&&typeof result==='object'&&typeof result.hit==='boolean'){vfxLog.push({seq:++vfxSeq,actorId,targetId,hit:result.hit,critical:result.critical===true,damage:Number(result.damage)||0,weapon:String(weaponId||'')});if(vfxLog.length>20)vfxLog.shift();}}catch{}
   return result;
  }
  // Lo que se dibuja sin ser una zona de verdad: la esfera que encierra a alguien y el cuerpo que dejó el recipiente mágico.
  function marks(){
   const out=[],p=player();for(const [id,a] of [['player',state.player],...Object.entries(state.actors)])if(a.held?.orb&&a.hp>0){const c=pointOf(id);if(c&&(id==='player'||perceives(a,p)))out.push({mark:true,id:'esfera-'+id,spell:'resilient-sphere',floor:c.floor,c:{x:c.x,z:c.z},r:1.15});}
   const j=state.player.jar;if(j?.host)out.push({mark:true,id:'cuerpo',spell:'magic-jar',floor:j.body.floor,c:{x:j.body.x,z:j.body.z},r:.8});return out;
  }
  function setWeather(kind,intensity=.6){
   if(closed)return null;const ok=['clear','rain','storm','snow','fog','embers','fireflies','dust'];
   state.weather={kind:ok.includes(kind)?kind:'clear',intensity:Math.max(0,Math.min(1,Number(intensity)||0))};state.revision++;try{save();}catch{}
   return state.weather;
  }
  function vfxSnapshot(){
   if(closed)return null;
   const p=player(),pos=id=>id==='player'?p:mapActor(id)?.mapParticipant?.position||null;
   const actors=mapIds().map(id=>{const a=mapActor(id);return {id,pos:a.mapParticipant.position,hp:a.hp,form:a.warlockEffects?.polymorph?.beast||'',conditions:[...(a.conditions||[])],seen:!a.held?.ghost&&perceives(a,p),concentrating:!!a.concentration};});
   if(p)actors.push({id:'player',pos:p,hp:state.player.hp,form:state.player.warlockEffects?.polymorph?.beast||'',conditions:[...(state.player.conditions||[])],seen:true,concentrating:!!state.player.spellcasting?.concentration});
   const spell=s=>s?{id:s.id??s.revision,spellId:s.spellId,actorId:s.actorId||'player',point:s.point||s.center||null,
    events:(s.events||s.scene?.events||[]).map(e=>({targetId:e.targetId,hit:e.hit,saved:e.saved,damage:e.damage||0,healing:e.healing||0,type:e.damageBreakdown?.[0]?.type||null})),
    damage:s.damage||0,type:s.damageBreakdown?.[0]?.type||null}:null;
   const ea=state.lastEncounterAction;
   return {revision:state.revision,weather:(state.walls||[]).some(w=>w.spell==='storm-of-vengeance')?{kind:'storm',intensity:.95}:state.weather||null,actors,positions:Object.fromEntries(actors.map(a=>[a.id,a.pos])),
    lastSpell:spell(state.lastSpell),lastMapSpell:spell(state.lastMapSpell),
    encounter:ea?{id:ea.id,actorId:ea.actorId,targetId:ea.targetId,hit:ea.hit,damage:ea.damage||0,actionId:ea.actionId,from:pos(ea.actorId),to:pos(ea.targetId)}:null,
    attacks:vfxLog.map(x=>({...x,from:pos(x.actorId),to:pos(x.targetId)}))};
  }
  function aiStrike(id,targetId,preferRanged){
   const actor=mapActor(id);if(!actor||!bestiary.ownActionAvailable(state,id))return null;
   const close=participants.distance(actor.mapParticipant.position,aiPoint(targetId)||{})<=5+1e-6;
   const options=aiStrikes(actor).map(x=>({...x,context:mapStrikeContext(id,targetId,x.id,false,x)})).filter(x=>x.context);
   if(!options.length)return null;
   options.sort((a,b)=>(preferRanged&&!close?(b.ranged?1:0)-(a.ranged?1:0):(a.ranged?1:0)-(b.ranged?1:0))||(b.average||0)-(a.average||0));
   for(const o of options)try{
    const act=creatureAction({actorId:id,targetId,actionId:o.id,context:o.context}).lastEncounterAction;
    let extra='';try{extra=applyRider(id,targetId,o.id);}catch(e){console.warn('[DnD efecto]',e);}
    return {...act,label:o.label,extra};
   }catch{}
   return null;
  }
  function standUp(id){const a=mapActor(id);if(!a?.conditions?.includes('prone'))return;try{commitCreature(participants.stand(state,id));}catch{}}
  function aiTurn(id=state.creatureTurns?.order[state.creatureTurns.at]){
   if(closed||aiRunning||aiYield.has(id)||!state.creatureTurns?.active||state.creatureTurns.order[state.creatureTurns.at]!==id||!aiControlled(id)||!globalThis.FHDndGoap)return null;
   aiRunning=true;const name=creatureLabel(mapActor(id)),lines=[];
   try{
    const broke=bestiary.canAct(mapActor(id))?control?.defy(id):'';if(broke)lines.push(broke);
    const odd=state.creatureTurns.surprised?.includes(id)||!(mapActor(id)?.hp>0)?null:aiOdd(id),stunned=!!odd||!bestiary.canAct(mapActor(id))||state.creatureTurns.surprised?.includes(id);if(odd)lines.push(...odd);
    if(!stunned){standUp(id);rechargeKit(id);}
    // Primero sale de lo que le hiere o le calla, y desde ahí decide.
    if(!stunned&&walls?.any())try{const quiet=walls.mute(mapActor(id).mapParticipant.position);if(aiLeaveHeat(id,.25))lines.push(quiet?'sale del silencio':'sale de la zona');}catch(e){console.warn('[DnD zona]',e);}
    const view=stunned?null:aiSnapshot(id);
    if(view?.hints?.length){for(const h of view.hints)directorLog.unshift({round:state.creatureTurns.round,to:name,int:view.self.int,text:h.text});directorLog.length=Math.min(24,directorLog.length);}
    const decision=stunned?{goal:'hold',reason:odd?'no manda en sí':state.creatureTurns.surprised?.includes(id)?'sorprendida':'no puede actuar',steps:[]}:globalThis.FHDndGoap.decide(view);if(decision.targetId&&decision.goal==='attack')aiLastTarget[id]=decision.targetId;
    let gulped=null;if(!stunned&&decision.goal!=='survive')try{gulped=(mapActor(id).possessed?null:aiShift(id))||aiWake(id)||aiStruggle(id)||aiSwallow(id)||aiPossess(id);}catch(e){console.warn('[DnD tragar]',e);}if(gulped)lines.push(...gulped);
    for(const step of gulped?[]:decision.steps){
     if(!mapActor(id)||mapActor(id).hp<=0)break;
     if(step.do==='approach'){if(aiMove(id,step.targetId,step.stopAtFt,false))lines.push('se acerca');}
     else if(step.do==='retreat'){const from=step.fromId?aiPoint(step.fromId):null;if(from&&aiMove(id,step.fromId,0,true))lines.push('retrocede');}
     else if(step.do==='use'){
      let text=null;try{text=kitUse(id,decision.play);}catch(e){console.warn('[DnD kit]',e);}
      if(text){lines.push(text);aiMemory.set(id,{...aiMemory.get(id),[decision.play.use]:state.creatureTurns?.round||1});}
      else{const target=aiSnapshot(id).targets.filter(x=>x.visible&&x.hp>0).sort((a,b)=>a.distanceFt-b.distanceFt)[0],hit=target&&(aiStrike(id,target.id,true)||(aiMove(id,target.id,5,false)&&aiStrike(id,target.id,false)));
       if(hit)lines.push((hit.label?hit.label.replace(/\s*\([^)]*\)/g,'').toLowerCase()+' ':'')+(hit.hit?'impacta ('+hit.damage+' PG)':'falla')+(target.id==='player'?' contra ti':' contra '+creatureLabel(state.actors[target.id]||{})));}
     }
     else if(step.do==='strike'){
      let hit=aiStrike(id,step.targetId,step.preferRanged);
      if(!hit&&!lines.includes('se acerca')&&aiMove(id,step.targetId,5,false)){lines.push('se acerca');hit=aiStrike(id,step.targetId,false);}
      if(hit){lines.push((hit.label?hit.label.replace(/\s*\([^)]*\)/g,'').toLowerCase()+' ':'')+(hit.hit?'impacta ('+hit.damage+' PG)':'falla')+(step.targetId==='player'?' contra ti':' contra '+creatureLabel(state.actors[step.targetId]||{})));if(hit.extra)lines.push(hit.extra.replace(/\.$/,''));}
     }
     else if(step.do==='dodge'){try{commitCreature(bestiary.dodge(state,{actorId:id,id:sessionId+':ai-dodge:'+(++sequence),revision:state.revision},{random}));lines.push('esquiva');}catch{}}
    }
    // Acorralada: si no pudo huir ni hacer nada más, pelea.
    if(!lines.length&&!stunned&&bestiary.ownActionAvailable(state,id)&&mapActor(id)?.hp>0){
     const target=aiSnapshot(id).targets.filter(x=>x.visible&&x.hp>0).sort((a,b)=>a.distanceFt-b.distanceFt)[0],hit=target&&aiStrike(id,target.id,false);
     if(hit){lines.push((hit.label?hit.label.replace(/\s*\([^)]*\)/g,'').toLowerCase()+' ':'')+(hit.hit?'impacta ('+hit.damage+' PG)':'falla')+(target.id==='player'?' contra ti':' contra '+creatureLabel(state.actors[target.id]||{})));if(hit.extra)lines.push(hit.extra.replace(/\.$/,''));}
    }
    if(!stunned&&mapActor(id)?.hp>0&&!mapActor(id).possessed){try{const spirit=aiSpirit(id,lines.some(l=>l.startsWith('lanza ')));if(spirit)lines.push(spirit);}catch(e){console.warn('[DnD arma espiritual]',e);}}
    if(!stunned&&walls?.any()&&mapActor(id)?.hp>0){
     // Un muro entre los dos: lo rodea, lo rompe o espera a que caiga.
     if(decision.goal!=='survive'&&bestiary.ownActionAvailable(state,id)){const t=aiSnapshot(id).targets.filter(x=>x.hp>0).sort((a,b)=>a.distanceFt-b.distanceFt)[0];
      if(t){if(t.distanceFt>5&&aiMove(id,t.id,5,false)&&!lines.includes('se acerca'))lines.push('busca por dónde pasar');const hit=aiStrike(id,t.id,false);if(hit)lines.push((hit.label?hit.label.replace(/\s*\([^)]*\)/g,'').toLowerCase()+' ':'')+(hit.hit?'impacta ('+hit.damage+' PG)':'falla')+(t.id==='player'?' contra ti':' contra '+creatureLabel(state.actors[t.id]||{})));else{const broke=aiBreakWall(id,t.id);if(broke)lines.push(broke);}}}
     const push=aiNudge(id);if(push)lines.push(push);
     if(aiLeaveHeat(id))lines.push('se aparta del peligro');
    }
    if((decision.goal==='survive'||odd?.away)&&!mapActor(id)?.held?.aloft&&!mapActor(id)?.held?.pit)aiFleeing.add(id);else aiFleeing.delete(id);
    aiLast={id,goal:decision.goal,reason:decision.reason,done:lines};
    notice(name+': '+(lines.length?(lines.join(', ')+'.').replace(/!\.$/,'!'):decision.steps.length?'espera.':decision.reason+'.'),2600);
   }finally{aiRunning=false;}
   if(!closed&&state.creatureTurns?.active&&state.creatureTurns.order[state.creatureTurns.at]===id)finishClockRound();
   updateHud();
   return aiLast;
  }
  /* ---------- acciones y resistencia legendarias ---------- */
  let legendLast=null,legendSeq=0;const legendMemory=new Map();
  const legendRows=a=>globalThis.FHDndLegendary?.rows(a,globalThis.FH_DND_BESTIARY_ACTION_TEXT,globalThis.FHDndCreatureKit)||[];
  function legendInfo(id){
   const a=mapActor(id),L=globalThis.FHDndLegendary,rows=a?legendRows(a):[],resist=a?globalThis.FHDndCreatureTraits?.get(a,'legendary-resistance'):null;if(!rows.length&&!resist)return null;
   return {rows,left:rows.length?L.left(a):0,max:rows.length?L.POINTS:0,resistLeft:resist?globalThis.FHDndCreatureTraits.remaining(a,'legendary-resistance'):0,resistMax:resist?.usage?.times||0};
  }
  function legendBlocked(id){
   const t=state.creatureTurns,a=mapActor(id);if(!t?.active||!t.order.includes(id))return 'Solo en combate.';if(t.order[t.at]===id)return 'En su propio turno no: espera al de otra criatura.';
   if(!bestiary.canAct(a)||['urge','exile'].includes(control?.lost(id)))return 'No puede actuar.';if(t.surprised?.includes(id))return 'Está sorprendida.';return '';
  }
  // Actúa fuera de su turno con las mismas reglas que en él: se le presta el turno y luego se devuelve tal cual.
  function borrowTurn(id,run,{feet=0,sly=false}={}){
   const kept=JSON.parse(JSON.stringify(state.creatureTurns)),owner=kept.order[kept.at],speed=combat.movementSpeed(mapActor(id));
   const lend=JSON.parse(JSON.stringify(state)),t=lend.creatureTurns;t.at=t.order.indexOf(id);t.actionsUsed=(t.actionsUsed||[]).filter(k=>k!==id);t.bonusActionsUsed=(t.bonusActionsUsed||[]).filter(k=>k!==id);
   for(const k of ['practiceStopped','practiceDisengaged','mountDash'])delete t[k];t.practiceMovedFt=Math.max(0,speed-feet);if(sly)t.reactionsUsed=[...new Set([...(t.reactionsUsed||[]),...t.order.filter(k=>k!==id)])];
   lend.revision++;const was=aiRunning;aiRunning=true;
   try{commitCreature(lend);return run();}
   finally{
    if(!closed&&state.creatureTurns){
     const back=JSON.parse(JSON.stringify(state)),now=back.creatureTurns,order=now.order,reacted=sly?kept.reactionsUsed:now.reactionsUsed;
     back.creatureTurns={...kept,order,at:Math.max(0,order.indexOf(owner))};if(reacted)back.creatureTurns.reactionsUsed=reacted;else delete back.creatureTurns.reactionsUsed;
     back.revision++;commitCreature(back);
    }
    aiRunning=was;
   }
  }
  function legendStrike(id,targetId,actionId){
   const row=aiStrikes(mapActor(id)).find(s=>s.id===actionId),context=row&&mapStrikeContext(id,targetId,actionId,false,row);if(!context)return null;
   const act=creatureAction({actorId:id,targetId,actionId,context}).lastEncounterAction;let extra='';try{extra=applyRider(id,targetId,actionId);}catch(e){console.warn('[DnD efecto]',e);}
   return (act.hit?'impacta ('+act.damage+' PG)':'falla')+(targetId==='player'?' contra ti':' contra '+creatureLabel(state.actors[targetId]||{}))+(extra?', '+extra.replace(/\.$/,''):'');
  }
  const legendRow=(row,save)=>({id:row.id,use:row.id,label:row.label,kind:'save',...save,usage:null});
  const HELD=['grappled','restrained','incapacitated','paralyzed','stunned','unconscious'];
  // Cada opción con su provecho en este momento y a quién apunta.
  function legendOptions(id){
   const K=globalThis.FHDndCreatureKit,actor=mapActor(id),rows=legendRows(actor),view=aiSnapshot(id,[]),foes=view.foes||[],near=(view.targets||[]).filter(t=>t.visible&&t.hp>0).sort((a,b)=>a.distanceFt-b.distanceFt),out=[];
   const plays=list=>list.length?aiSnapshot(id,list).plays||[]:[],kit=K?.rows(actor,globalThis.FH_DND_BESTIARY_ACTION_TEXT)||[],strikes=view.self.strikes,reach=Math.max(5,...strikes.filter(s=>!s.ranged).map(s=>s.reach));
   for(const row of rows){
    const add=(value,extra)=>out.push({id:row.id,row,cost:row.cost,value,...extra});
    if(row.kind==='strike'){
     let best=null;
     for(const s of strikes.filter(s=>row.strikes.includes(s.id)))for(const t of near){
      if(t.distanceFt>s.reach+1e-6||row.held&&!(t.id==='player'?state.player:state.actors[t.id])?.conditions?.some(c=>HELD.includes(c)))continue;
      const bonus=(actor.actions||[]).find(a=>a.id===s.id)?.attack_bonus??view.self.attackBonus,value=Math.min(t.hp+4,s.average||1)*Math.max(.05,Math.min(.95,(21+bonus-(t.ac||13))/20))*(t.soak??1);
      if(!best||value>best.value)best={value,targetId:t.id,actionId:s.id};
     }
     const use=plays(kit.filter(r=>row.uses.includes(r.use)&&K.ready(actor,r)))[0];if(use&&(!best||use.value>best.value))best={value:use.value,targetId:use.targetId,play:use};if(best)add(best.value,best);
    }
    else if(row.kind==='use'){const p=plays([legendRow(row,row.save)])[0];if(p)add(p.value,{targetId:p.targetId,play:p});}
    else if(row.kind==='spell'){const p=plays(kitRows(actor).filter(r=>r.spellId&&(row.cantrip?r.level===0:r.level>0)))[0];if(p)add(p.value,{targetId:p.targetId,play:p});}
    else if(row.kind==='heal'){const missing=actor.maxHp-actor.hp;if(missing>0&&actor.hp<=actor.maxHp*.6)add(Math.min(missing,K.average(row.dice)),{targetId:id});}
    else if(row.kind==='blink'){const t=near[0],hurt=actor.hp<=actor.maxHp*.35;if(t&&!hurt&&t.distanceFt>reach+view.self.speedLeftFt&&t.distanceFt<=row.range)add(7,{targetId:t.id});}
    else if(row.kind==='move'){const t=near[0],hurt=row.sly&&actor.hp<=actor.maxHp*.3;if(t&&hurt&&t.distanceFt<=10)add(9,{targetId:t.id,away:true});else if(t&&t.distanceFt>reach)add(6,{targetId:t.id});}
    else if(row.kind==='detect'){if(state.player.hiddenFrom?.ids?.includes(id)&&view.self.relation==='hostile')add(8,{targetId:'player'});}
   }
   return out;
  }
  function legendRun(id,option){
   const row=option.row,actor=mapActor(id),who=k=>k==='player'?'ti':creatureLabel(mapActor(k)||{}),speed=combat.movementSpeed(actor);let text=null;
   if(row.kind==='dm')text='úsala según su texto: '+row.text;
   else if(row.kind==='detect'){
    const m=M5(actor),bonus=(Number(m?.senses?.passive_perception)||10)-10,roll=combat.rollDie(20,random)+bonus,h=state.player.hiddenFrom;
    if(h?.ids?.includes(id)&&roll>=h.score){const n=JSON.parse(JSON.stringify(state)),ids=h.ids.filter(k=>k!==id);if(ids.length)n.player.hiddenFrom={...h,ids};else delete n.player.hiddenFrom;n.revision++;commitCreature(n);text='te encuentra (Percepción '+roll+')';}else text='mira alrededor (Percepción '+roll+')';
   }
   else borrowTurn(id,()=>{
    if(option.actionId)text=legendStrike(id,option.targetId,option.actionId);
    else if(option.play){
     text=kitUse(id,option.play);if(text)text=text.replace(new RegExp('^'+option.play.row.label.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+':?\\s*'),row.kind==='spell'||row.kind==='strike'?m=>m:'');
     if(text&&row.then){const t=aiSnapshot(id,[]).targets.filter(x=>x.visible&&x.hp>0).sort((a,b)=>a.distanceFt-b.distanceFt)[0];if(t&&t.distanceFt>10&&aiMove(id,t.id,5,false))text+=' y vuela hacia '+who(t.id);}
    }
    else if(row.kind==='heal'||row.kind==='blink')text=kitUse(id,{targetId:option.targetId,row:{id:row.id,use:row.id,label:row.label,kind:row.kind,range:row.range||5,dice:row.dice,usage:null}})?.replace(/^[^:]*:\s*/,'');
    else if(row.kind==='move')text=aiMove(id,option.targetId,5,!!option.away)?option.away?'se aparta de '+who(option.targetId):'avanza hacia '+who(option.targetId):null;
   },{feet:row.kind==='move'?Math.min(speed,row.feet||speed*(row.share||1)):row.then?speed*row.then:0,sly:!!row.sly||!!row.then});
   if(!text)return null;
   if(state.actors[id]){const n=JSON.parse(JSON.stringify(state));n.actors[id].legendSpent=Math.min(3,(n.actors[id].legendSpent||0)+row.cost);n.revision++;commitCreature(n);}
   legendMemory.set(id,row.id);legendLast={seq:++legendSeq,id,label:row.label,text,at:Date.now(),left:mapActor(id)?globalThis.FHDndLegendary.left(mapActor(id)):0};
   notice('★ '+creatureLabel(actor)+', '+row.label.toLowerCase()+': '+text+(/[.!]$/.test(text)?'':'.'),3400);return legendLast;
  }
  // Al terminar el turno de otra criatura, cada legendaria decide si gasta puntos y en qué.
  function legendaryAfter(ended){
   const L=globalThis.FHDndLegendary,t=state.creatureTurns;if(!L||!t?.active||!aiEnabled()||aiRunning)return;
   for(const id of [...t.order]){
    if(id===ended||aiYield.has(id)||!aiControlled(id)||legendBlocked(id)||!legendRows(mapActor(id)).length)continue;
    const points=L.left(mapActor(id));if(!points)continue;
    const order=state.creatureTurns.order;let turns=0;for(let k=state.creatureTurns.at,n=0;n<order.length&&order[k]!==id;k=(k+1)%order.length,n++)if(order[k]==='player'?state.player.hp>0:mapActor(order[k])?.hp>0)turns++;
    const options=legendOptions(id);
    while(options.length){const o=L.pick(options,{points,turns:Math.max(1,turns),last:legendMemory.get(id)});if(!o)break;const done=legendRun(id,options.find(x=>x.id===o.id));if(done)break;options.splice(options.findIndex(x=>x.id===o.id),1);}
   }
  }
  // El DM la usa a mano. Sin blanco claro, la opción se gasta y el DM cuenta lo que pasa.
  function legendUse(id,rowId){
   const why=legendBlocked(id);if(why)throw Error(why);const actor=mapActor(id),row=legendRows(actor).find(r=>r.id===rowId);if(!row)throw Error('No tiene esa acción.');
   if(globalThis.FHDndLegendary.left(actor)<row.cost)throw Error('No le quedan puntos para eso.');const o=row.kind==='dm'||row.kind==='detect'?{row,targetId:'player'}:legendOptions(id).find(x=>x.id===rowId);
   if(!o)throw Error('Ahora no tiene a quién.');const done=legendRun(id,o);if(!done)throw Error('Ahora no puede.');return done;
  }
  // Una salvación fallada: la criatura que juega sola decide si la convierte en éxito.
  combat.setLegendaryPolicy?.((target,info)=>{
   if(closed||!aiEnabled()||!target?.mapParticipant||!['hostile','ally'].includes(target.mapParticipant.relation)||!state.creatureTurns)return false;
   const K=globalThis.FHDndCreatureKit,s=info.stakes,D=globalThis.FHDndContent2014,level=s?D?.spells?.[s.spellId]?.level:undefined,damage=(s?.dice||[]).reduce((n,x)=>n+(K?.average(String(x).replace(/\s/g,''))||0),0);
   const use=globalThis.FHDndLegendary?.resist({ability:info.ability,stakes:s?{...s,level,damage}:null,hp:target.hp,maxHp:target.maxHp||target.hp,int:target.abilities?.int??10,left:info.remaining})===true;
   if(use)notice('★ '+creatureLabel(target)+' falla la salvación, pero su Resistencia legendaria la supera. '+(info.remaining>1?'Le quedan '+(info.remaining-1)+'.':'Era la última.'),3600);
   return use;
  });
  function scheduleAiTurn(){
   clearTimeout(aiTimer);
   const t=state.creatureTurns,id=t?.active?t.order[t.at]:null;
   if(!t?.active)aiYield.clear();if(!t){aiFleeing.clear();aiMemory.clear();for(const k of Object.keys(aiLastTarget))delete aiLastTarget[k];}
   if(closed||!id||id==='player'||!aiEnabled()||aiYield.has(id))return;
   if(!aiControlled(id)){if(mapActor(id)?.mapParticipant?.relation==='neutral'||mapActor(id)?.hp<=0||mapActor(id)?.held?.ghost)aiTimer=setTimeout(()=>{try{if(state.creatureTurns?.active&&state.creatureTurns.order[state.creatureTurns.at]===id&&!aiYield.has(id))finishClockRound();}catch{}},350);return;}
   aiTimer=setTimeout(()=>{try{aiTurn(id);}catch(e){console.warn('[DnD GOAP]',e);}},Date.now()-(legendLast?.at||0)<400?3000:1500);
  }
  // La Vigía (director IA de D&D, fase 1): mide la tensión y la muestra solo al DM. No mueve a nadie.
  const VIGIA_KEY='fh_dnd_vigia_v1';
  let vigia=null,vigiaUi=null,vigiaNoises=[],vigiaSeenSeq=0,vigiaSeenAction;
  function vigiaEnabled(){try{return doc.defaultView?.localStorage?.getItem(VIGIA_KEY)!=='0';}catch{return true;}}
  function setVigiaEnabled(on){try{doc.defaultView?.localStorage?.setItem(VIGIA_KEY,on?'1':'0');}catch{}vigiaPaint();}
  function vigiaNoise(level,at=player()){
   if((level!=='loud'&&level!=='faint')||!at||!Number.isFinite(at.x)||!Number.isFinite(at.z))return;
   vigiaNoises.push({floor:at.floor,x:at.x,z:at.z,level});if(vigiaNoises.length>20)vigiaNoises.shift();
  }
  function vigiaWorld(){
   const p=player(),players=[],hostiles=[];
   if(p&&!p.inactive&&Number.isFinite(p.x)&&Number.isFinite(p.z))players.push({id:'player',floor:p.floor,x:p.x,z:p.z,hp:state.player.hp,maxHp:state.player.maxHp||state.player.hp});
   const hidden=combat.invisible(state.player);
   for(const id of mapIds()){
    const a=mapActor(id);if(!a||a.hp<=0||a.mapParticipant?.relation!=='hostile')continue;
    const at=a.mapParticipant.position;let sees=false;
    if(players.length&&!hidden&&at.floor===p.floor)try{sees=teleportWorld.canSee(at,p)===true;}catch{}
    hostiles.push({id,floor:at.floor,x:at.x,z:at.z,seesPlayer:sees});
   }
   // Los golpes de la partida también hacen ruido (ataques del personaje y de las criaturas).
   for(const v of vfxLog)if(v.seq>vigiaSeenSeq){vigiaSeenSeq=v.seq;vigiaNoise('loud',v.actorId==='player'?p:mapActor(v.actorId)?.mapParticipant?.position);}
   const ea=state.lastEncounterAction,eaId=ea?.id??null;
   if(vigiaSeenAction!==undefined&&eaId!==null&&eaId!==vigiaSeenAction)vigiaNoise('loud',mapActor(ea.actorId)?.mapParticipant?.position);
   vigiaSeenAction=eaId;
   const noises=vigiaNoises;vigiaNoises=[];
   return {players,hostiles,noises,combat:!!state.creatureTurns?.active};
  }
  function vigiaPaint(){
   const V=globalThis.FHDndVigia;if(!vigiaUi||!V)return;
   const on=vigiaEnabled(),v=V.view(vigia||V.create());
   vigiaUi.meter.value=v.tension;vigiaUi.toggle.checked=on;
   vigiaUi.text.textContent=on?v.text:'Vigía en pausa: no mide la tensión.';
  }
  function vigiaTick(nowMs=Date.now()){
   const V=globalThis.FHDndVigia;if(closed||!V)return null;
   if(!vigiaEnabled()){vigiaNoises=[];vigiaPaint();return null;}
   vigia=V.observe(vigia||V.create(),vigiaWorld(),nowMs);vigiaPaint();
   return V.view(vigia);
  }
  // Vida en exploración: necesidades, horario y rutas (FHDndLife). Fuera de combate solamente.
  // Historia viva: quién va a hablar con quién, pistas y giros (FHDndStory).
  let stageWarned=false,ambient=0;const stage=globalThis.FHDndStoryStage?.create({state,random,now:()=>Date.now(),actorIds:()=>mapIds(),actor:mapActor,player,minute:readMinute,label:id=>id==='player'?state.player.name||'Tú':creatureLabel(mapActor(id),true),
   turns:()=>!!state.creatureTurns,commit:next=>{commitCreature(next);refreshMap();},save:()=>save(),storage:(()=>{try{return doc?.defaultView?.localStorage||null;}catch{return null;}})(),
   canSee:(a,b)=>{try{return teleportWorld?.canSee(a,b)===true;}catch{return false;}},canStand:p=>{try{return !!teleportWorld?.canOccupy(p)&&(globalThis.FHDndLifeWorld?.walkable?globalThis.FHDndLifeWorld.walkable(p.floor,p.x,p.z)!==false:true)&&!mapPositionOccupied(null,p);}catch{return false;}},
   speaks:a=>globalThis.FHDndTongues?.speaks(a),link:a=>globalThis.FHDndTongues?.link(state.player,a)||{hear:true,speak:true},hear:(a,text)=>globalThis.FHDndTongues?.hear(state.player,a,text)||{text,tongue:null},nameFor:(id,taken)=>globalThis.FHDndTongues.nameFor(id,taken,random),
   place:(next,row)=>participants.place(next,row,teleportWorld),mapStory:()=>globalThis.FHDndLifeWorld?.story?.()||null,places:()=>{try{return globalThis.FHDndLifeWorld?.places?.()||[];}catch{return [];}},asleep:id=>lifeMemory.get(id)?.activity==='sleep'})||null;
  const lifeMemory=new Map(),lifeRoutes=new Map();let lifeLastSave=0,lifeUnsaved=0,lifeDoorsAt=0;const npcFloorsDone=new Set();
  function lifeActors(){
   const L=globalThis.FHDndLife;if(!L||state.creatureTurns?.active)return [];
   // Solo viven solos los pobladores (Poblar aldea) y las criaturas a las que el DM asignó vida
   // (rol, casa, trabajo, puesto o grupo). Lo demás que coloca el DM se queda donde está.
   const assigned=l=>!!l&&l.enabled!==false&&(l.enabled===true||['role','home','work','post','group'].some(k=>l[k]!==undefined&&l[k]!==null&&l[k]!==''));
   // Paralizada, aturdida, inconsciente, petrificada o incapacitada: no camina ni abre puertas.
   return mapIds().filter(id=>{const a=mapActor(id);return a&&bestiary.canAct(a)&&assigned(a.life)&&L.roleFor(a)&&!(a.mapParticipant.relation==='hostile'&&a.life?.role===undefined&&a.creatureType!=='beast');});
  }
  const LIFE_ROUTES_PER_TICK=2,LIFE_SAVE_MS=20000,LIFE_BEAT_MS=150000;let lifeCache=null,lifeTurn=0;const lifePause=new Map(),lifePace=new Map();
  // Pausa variable sin gastar Math.random (los dados del juego lo usan).
  const lifeJitter=(id,t)=>{let h=2166136261^Math.floor(t);for(const c of String(id))h=Math.imul(h^c.charCodeAt(0),16777619);return ((h>>>0)%1000)/1000;};
  /* Vida diaria. Cada quien piensa de vez en cuando (no en cada llamada), camina solo si su rutina o la historia
   * le dan un destino, y quien no está a la vista avanza una vez por segundo: así el pueblo casi no gasta. */
  function lifeTick(nowMs=Date.now()){
   const L=globalThis.FHDndLife,W=globalThis.FHDndLifeWorld;if(closed||!L||!globalThis.FHDndGoap)return 0;
   if(!state.creatureTurns){try{autoPopulate();}catch(error){state.populated=true;console.warn('[DnD pobladores]',error);}try{placeMapNpcs();}catch{}}
   const before=state.revision;try{stage?.tick(nowMs);}catch(error){if(!stageWarned){stageWarned=true;console.warn('[DnD historia]',error);}}
   ambient+=state.revision-before;
   const ids=lifeActors();if(!ids.length)return 0;
   const minute=readMinute();
   // Lugares y casillas transitables se reutilizan un rato: el mapa casi no cambia entre llamadas.
   if(!lifeCache||nowMs-lifeCache.at>(walls?.any?.()?2000:12000)||nowMs<lifeCache.at)lifeCache={at:nowMs,places:W?.places?.()||[],walk:new Map(),guards:null};
   const E=globalThis.FHDndEconomy,allPlaces=lifeCache.places;let routeBudget=LIFE_ROUTES_PER_TICK,moved=0,near=0,changed=0;const tickStart=performance.now();
   let placesNow=null;const places=()=>{if(placesNow)return placesNow;
    if(E){const econ=state.economy=E.create(state.economy);for(const p of allPlaces)if(p.kind==='food'&&Number.isFinite(p.stock)&&econ.stock[p.id]===undefined)econ.stock[p.id]=Math.max(0,p.stock);}
    return placesNow=E?allPlaces.filter(p=>E.hasFood(state.economy,p)):allPlaces;};
   if(!lifeCache.guards||lifeCache.count!==ids.length){lifeCache.count=ids.length;const guards=lifeCache.guards={};for(const id of ids){const a=mapActor(id);if(L.roleFor(a)==='guard'){const g=a.life?.group||'_';(guards[g]=guards[g]||[]).push(id);}}for(const g of Object.values(guards))g.sort();}
   let othersNow=null;const others=()=>othersNow||=ids.map(id=>{const a=mapActor(id),p=a.mapParticipant.position;return {id,x:p.x,z:p.z,floor:p.floor,hp:a.hp,role:L.roleFor(a),diet:L.dietFor(a)};});
   // Turno rotatorio: cada llamada empieza por una criatura distinta, así el presupuesto de rutas se reparte.
   lifeTurn=(lifeTurn+1)%ids.length;
   for(const id of [...ids.slice(lifeTurn),...ids.slice(0,lifeTurn)]){
    let pace=lifePace.get(id);if(!pace)lifePace.set(id,pace={step:nowMs,think:0,minute,hold:0});
    const inView=lifeSeen.has(id),gap=nowMs-pace.step;if(gap>=0&&gap<(inView?0:900)&&pace.think)continue;
    const seconds=Math.min(inView?1:2,Math.max(0,gap/1000)),dm=Math.max(0,minute-pace.minute);pace.step=nowMs;pace.minute=minute;
    const a=mapActor(id),at=a.mapParticipant.position;
    let mem=lifeMemory.get(id);if(!mem){mem=L.initMemory(a);if(!mem.anchor)mem.anchor={x:at.x,z:at.z,floor:at.floor};lifeMemory.set(id,mem);}
    if(dm>0){mem=L.decay(mem,dm,mem.activity);changed++;}
    const walk=(x,z)=>{const k=(Math.round(x*50)+20000)*100003+Math.round(z*50)+20000+at.floor*1e11;let v=lifeCache.walk.get(k);if(v===undefined){try{v=(W?.walkable?!!W.walkable(at.floor,x,z):!!teleportWorld.canOccupy({floor:at.floor,x,z}))&&!walls?.near(at.floor,x,z);}catch{v=false;}lifeCache.walk.set(k,v);}return v;};
    const g=lifeCache.guards[a.life?.group||'_'],gi=g?g.indexOf(id):-1;
    if(!pace.plan||nowMs>=pace.think||nowMs<pace.think-60000||dm>=1){
     pace.think=nowMs+(inView?1500:4000)+lifeJitter(id,nowMs)*700;
     pace.plan=L.decide({actor:a,memory:mem,minute,at,places:places(),others:L.roleFor(a)==='beast'?others().filter(o=>o.id!==id&&o.floor===at.floor):[],guards:gi>=0?{index:gi,count:g.length}:null,walkable:p=>walk(p.x,p.z),beat:Math.floor(nowMs/LIFE_BEAT_MS+lifeJitter(id,7))+Math.floor(lifeJitter(id,3)*5)});
    }
    let d=pace.plan;
    // La historia viva manda un momento: ir a hablar con alguien o quedarse a escuchar. En lo suave (juntarse en la plaza) manda la rutina.
    const told=stage?.direct(id);if(told&&(!told.soft||d.leisure)){d={...d,activity:'story',placeId:null,target:told.stay?null:{x:told.x,z:told.z,floor:told.floor},reason:told.soft?'Se junta con los demás.':'Tiene algo que contar.',face:told.look||null};if(told.face){const q=told.face==='player'?player():mapActor(told.face)?.mapParticipant?.position;if(q&&Math.hypot(q.x-at.x,q.z-at.z)>.2){const f=Math.atan2(q.x-at.x,q.z-at.z);if(Math.abs(f-(a.mapParticipant.facing||0))>.12)a.mapParticipant.facing=f;}}}
    // En cada punto de la ronda el guardia se detiene a mirar antes de seguir.
    if(d.activity==='patrol'&&!d.target&&d.placeId&&allPlaces.some(p=>p.id===d.placeId&&p.kind==='patrol')){if(!pace.hold)pace.hold=nowMs+12000+lifeJitter(id,nowMs)*14000;else if(nowMs>=pace.hold){pace.hold=0;pace.think=0;mem={...mem,waypoint:(mem.waypoint||0)+1};}}
    if(d.activity==='sleep'&&!mem.restSpot)mem={...mem,restSpot:{x:at.x,z:at.z,floor:at.floor}};
    if(mem.activity!==d.activity||mem.last!==d)mem={...mem,activity:d.activity,last:d};lifeMemory.set(id,mem);
    if(E&&dm>0&&d.placeId&&(d.activity==='work'||d.activity==='eat')){places();
     const place=allPlaces.find(p=>p.id===d.placeId),ev=E.step(state.economy,{actorId:id,activity:d.activity,place,places:allPlaces,minutes:dm});
     if(ev.some(e=>e.kind==='empty')){lifeMemory.set(id,{...mem,activity:'idle'});pace.think=0;}
    }
    // Ya en el corro: mira al centro, como los demás.
    if(d.face&&!d.target){const f=Math.atan2(d.face.x-at.x,d.face.z-at.z);if(!(Math.abs(Math.atan2(Math.sin(f-(a.mapParticipant.facing||0)),Math.cos(f-(a.mapParticipant.facing||0))))<.2)){a.mapParticipant.facing=f;if(inView)near++;}}
    if(!d.target||seconds<=0)continue;
    // Ya está en su sitio: no hace falta ruta. La clave del destino se redondea a 1,5 m para que
    // pequeñas variaciones del objetivo no obliguen a recalcular el camino en cada llamada.
    if(Math.hypot(d.target.x-at.x,d.target.z-at.z)<.8&&!d.target.wander)continue;
    // Las bestias pastan un buen rato entre paseo y paseo.
    if(d.target.wander&&lifePause.get(id)>nowMs)continue;
    const key=Math.round(d.target.x/1.5)+','+Math.round(d.target.z/1.5);let r=lifeRoutes.get(id);
    // Como mucho LIFE_ROUTES_PER_TICK búsquedas por llamada; el resto espera su turno sin moverse.
    // Una ruta fallida o bloqueada se reintenta pasado un tiempo, no en cada llamada.
    if(!r||r.key!==key||(!r.route.length&&r.retryAt&&nowMs>=r.retryAt)){
     // Sin presupuesto: sigue la ruta que ya tenía (si la tiene) y recalcula en otra llamada.
     if(routeBudget<=0||performance.now()-tickStart>4){if(!r?.route.length)continue;}else{routeBudget--;
     // Si ya chocó con alguien, busca un camino que rodee a quienes están parados.
     const bumps=r?.key===key?r.bumps||0:0,round=bumps?ids.filter(k=>k!==id).map(k=>mapActor(k).mapParticipant.position).filter(q=>q.floor===at.floor&&Math.hypot(q.x-at.x,q.z-at.z)<6):null;
     const route=(round&&L.path(at,d.target,(x,z)=>walk(x,z)&&!round.some(q=>Math.hypot(q.x-x,q.z-z)<.8),{cell:1.524/2,maxNodes:900}))||L.path(at,d.target,walk,{cell:1.524/2,maxNodes:3000});r={key,route:route?route.slice(1):[],retryAt:route?0:nowMs+9000,bumps:r?.key===key?r.bumps||0:0};lifeRoutes.set(id,r);}}
    const stroll=()=>{lifePause.set(id,nowMs+9000+lifeJitter(id,nowMs)*16000);pace.think=0;};
    if(!r.route.length){if(d.target.wander){lifeMemory.set(id,{...mem,wanderSeed:(mem.wanderSeed||1)+7});lifeRoutes.delete(id);stroll();}continue;}
    const speed=(combat.movementSpeed?.(a)||a.speed||30)*0.3048/6*(d.activity==='hunt'?2:d.activity==='story'?1.1:0.7);
    const step=L.advance(at,r.route,speed*seconds),next={floor:at.floor,x:step.at.x,z:step.at.z};
    // Alguien ocupa el paso: espera un momento. Luego rodea; si insiste sin éxito, lo intenta más tarde.
    if(mapPositionOccupied(id,next,at)){r.route=[];r.bumps=(r.bumps||0)+1;r.retryAt=nowMs+(r.bumps>4?12000:1200)+lifeJitter(id,nowMs)*1500;if(r.bumps>4&&Math.hypot(d.target.x-at.x,d.target.z-at.z)<1.6)r.retryAt=0;continue;}
    // Puerta cerrada sin llave en el camino: la abre y cruza en la llamada siguiente.
    if(W?.passable&&!W.passable(at.floor,next.x,next.z)){if(W.openDoorNear?.(at.floor,next.x,next.z))continue;r.route=[];r.retryAt=nowMs+1500;continue;}
    r.route=step.route;if(!r.route.length){pace.think=0;if(d.target.wander){lifeMemory.set(id,{...mem,wanderSeed:(mem.wanderSeed||1)+13});stroll();}}
    a.mapParticipant.position={...at,x:next.x,z:next.z};
    if(Math.abs(next.x-at.x)>1e-6||Math.abs(next.z-at.z)>1e-6)a.mapParticipant.facing=Math.atan2(next.x-at.x,next.z-at.z);
    moved++;if(inView)near++;
   }
   lifeUnsaved+=moved+changed;
   // Guardar escribe toda la partida: por solo caminar, cada 20 segundos basta. Lo que hace el jugador se guarda al momento.
   if(nowMs-lifeLastSave>LIFE_SAVE_MS&&lifeUnsaved){lifeLastSave=nowMs;lifeUnsaved=0;
    for(const id of ids){const m=lifeMemory.get(id),a=mapActor(id);if(m&&a)a.lifeNeeds={hunger:Math.round(m.hunger),energy:Math.round(m.energy),...(m.anchor?{anchor:{x:+m.anchor.x.toFixed(2),z:+m.anchor.z.toFixed(2),floor:m.anchor.floor}}:{})};}
    state.revision++;ambient++;try{save();}catch{}}
   // Las puertas que abrieron se cierran cuando ya nadie está en el umbral.
   if(moved||nowMs-lifeDoorsAt>1000){lifeDoorsAt=nowMs;try{W?.closeDoors?.(performance.now(),[...ids.map(id=>mapActor(id)?.mapParticipant?.position).filter(Boolean),player()].filter(Boolean));}catch{}}
   if(near)refreshMap();
   return moved;
  }
  const LIFE_ROLES=[['','Automático (según especie)'],['villager','Aldeano'],['guard','Guardia'],['beast','Bestia'],['none','Sin vida (lo mueve el DM)']];
  function setLife(id,patch){
   const a=mapActor(id);if(!a)throw Error('Sin criatura');
   const n=JSON.parse(JSON.stringify(state)),t=n.actors[id],life={...(t.life||{})};
   for(const [k,v] of Object.entries(patch)){if(v===''||v==null)delete life[k];else life[k]=v;}
   if(life.role==='none'){delete life.role;life.enabled=false;}else if('role' in patch)delete life.enabled;
   if(Object.keys(life).length)t.life=life;else delete t.life;
   n.revision++;commitCreature(n);lifeRoutes.delete(id);lifePace.delete(id);
   const m=lifeMemory.get(id);if(m)lifeMemory.set(id,{...m,restSpot:null});
   return t.life||null;
  }
  // Tienda y cambista del jugador (FHDndEconomy). shop = {vendor, goods?, markup?, fee?}
  const SHOP_NAMES={'ale-mug':'Jarra de cerveza','bread-loaf':'Hogaza de pan','inn-meal-modest':'Comida modesta en la posada','inn-stay-modest':'Noche modesta en la posada',
   'silk-rope-50ft':'Cuerda de seda (50 pies)','potion-of-healing':'Poción de curación','alchemists-fire':'Fuego de alquimista',acid:'Ácido (vial)',antitoxin:'Antitoxina',
   'arrows-20':'Flechas (20)','tinkers-tools':'Herramientas de hojalatero','alchemists-supplies':'Suministros de alquimista','thieves-tools':'Herramientas de ladrón','smiths-tools':'Herramientas de herrero','carpenters-tools':'Herramientas de carpintero','leatherworkers-tools':'Herramientas de peletero','masons-tools':'Herramientas de albañil','herbalism-kit':'Útiles de herborista','component-pouch':'Bolsa de componentes','crossbow-bolts-20':'Virotes (20)','arcane-focus-crystal':'Foco arcano (cristal)','healers-kit':'Equipo de sanador'};
  let shopBox=null;
  function closeShop(){shopBox?.remove();shopBox=null;}
  function openShop(shop,label){
   const E=globalThis.FHDndEconomy;if(closed||!E||!state.player?.inventory)return false;
   const vendor=E.VENDORS[shop?.vendor]?shop.vendor:'market',cfg={...shop,vendor},V=E.VENDORS[vendor];
   const KT=globalThis.FH_DND_KIT_TEXT,name=id=>SHOP_NAMES[id]||(KT?.name?KT.name(id):null)||id;
   const mk=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
   closeShop();
   const box=shopBox=mk('div',null,'fh-dnd-shop');box.setAttribute('role','dialog');box.setAttribute('aria-label',label||V.name);
   box.style.cssText='position:fixed;inset:6% 50% auto auto;transform:translateX(50%);width:min(560px,94vw);max-height:84vh;overflow:auto;z-index:99999;background:#14110d;color:#eadfc8;border:1px solid #6b5a3a;border-radius:10px;padding:14px;font:14px Georgia,serif;box-shadow:0 10px 40px #000a';
   const wallet=mk('p'),status=mk('p');status.setAttribute('role','status');
   const accepts=V.accepts.map(u=>E.LONG[u]).join(', ');
   const head=mk('div');head.style.cssText='display:flex;justify-content:space-between;gap:8px;align-items:center';
   const close=mk('button','Cerrar');close.type='button';close.onclick=closeShop;
   head.append(mk('strong',label||V.name),close);
   box.append(head,mk('small',V.accepts.length===1?'Solo acepta '+accepts+'. Si no llevas, ve al cambista.':'Acepta: '+accepts+'.'),wallet);
   const commit=inv=>{const prev=state.player,rev=state.revision;state.player={...prev,inventory:inv};state.revision++;try{save();}catch(e){state.player=prev;state.revision=rev;status.textContent='No se pudo guardar; no se cobró nada.';throw e;}updateHud();};
   const why=r=>r.error==='currency'?'Tienes dinero, pero no en '+accepts+'.':r.error==='funds'?'No te alcanza.':r.error==='small'?'Cantidad demasiado pequeña para cambiar.':'No se pudo.';
   const list=mk('div'),sellList=mk('div');
   function draw(){
    wallet.textContent='Tu bolsa: '+E.format(state.player.inventory.coins);
    list.replaceChildren();sellList.replaceChildren();
    for(const g of E.goodsFor(cfg)){
     const row=mk('div');row.style.cssText='display:grid;grid-template-columns:1fr 90px auto;align-items:center;gap:8px;padding:3px 0;border-bottom:1px solid #2c261c';
     const b=mk('button','Comprar');b.type='button';b.setAttribute('aria-label','Comprar '+name(g.id));
     b.onclick=()=>{const r=E.buy(state.player.inventory,g.id,1,cfg);if(r.error){status.textContent=why(r);return;}try{commit(r.inventory);}catch{return;}
      status.textContent='Compraste '+name(g.id)+' por '+E.format(r.payment.given)+(E.value(r.payment.change)?' · cambio: '+E.format(r.payment.change):'')+(r.payment.lost?' · el comercio se queda '+r.payment.lost+' pc de cambio':'')+'.';draw();};
     row.append(mk('span',name(g.id)),mk('span',E.format(E.split(g.price,V.accepts.length===1?V.accepts:E.UNITS.filter(u=>u!=='ep')).coins)),b);list.append(row);
    }
    for(const it of state.player.inventory.items||[]){
     if(!E.goodsFor(cfg).some(g=>g.id===it.id))continue;const each=E.sellPrice(it.id,vendor,cfg);if(!each)continue;
     const row=mk('div');row.style.cssText='display:grid;grid-template-columns:1fr 90px auto;align-items:center;gap:8px;padding:3px 0';
     const b=mk('button','Vender');b.type='button';b.setAttribute('aria-label','Vender '+name(it.id));
     b.onclick=()=>{const r=E.sell(state.player.inventory,it.id,1,cfg);if(r.error){status.textContent=why(r);return;}try{commit(r.inventory);}catch{return;}status.textContent='Vendiste '+name(it.id)+' por '+E.format(r.received)+'.';draw();};
     row.append(mk('span',name(it.id)+' ×'+it.quantity),mk('span',E.format(E.split(each,V.accepts.length===1?V.accepts:['gp','sp','cp']).coins)),b);sellList.append(row);
    }
   }
   if(vendor==='changer'){
    const from=mk('select'),to=mk('select'),amount=mk('input'),go=mk('button','Cambiar');go.type='button';
    from.setAttribute('aria-label','Moneda que entregas');to.setAttribute('aria-label','Moneda que recibes');amount.setAttribute('aria-label','Cantidad');
    for(const u of E.UNITS){const a=mk('option',E.LONG[u]+' ('+E.NAMES[u]+')');a.value=u;from.append(a);const b=a.cloneNode(true);to.append(b);}
    from.value='gp';to.value='ep';amount.type='number';amount.min=1;amount.value=1;
    const fee=Number.isFinite(cfg.fee)?Math.max(0,Math.min(.5,cfg.fee)):.05;
    go.onclick=()=>{const r=E.exchange(state.player.inventory.coins,from.value,to.value,Math.floor(Number(amount.value)||0),{fee});
     if(r.error){status.textContent=r.error==='small'?'Necesitas al menos '+r.minimum+' '+E.NAMES[from.value]+' para recibir 1 '+E.NAMES[to.value]+'.':r.error==='funds'?'No llevas tantas monedas.':'Cantidad no válida.';return;}
     try{commit({...state.player.inventory,coins:r.purse});}catch{return;}status.textContent='Recibes '+r.got+' '+E.NAMES[to.value]+' · comisión '+r.feeCp+' pc.';draw();};
    const row=mk('div');row.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center';
    row.append(amount,from,mk('span','→'),to,go);
    box.append(mk('p','Comisión del cambista: '+Math.round(fee*100)+' %.'),row);
   }else box.append(mk('h4','Comprar'),list,mk('h4','Vender (mitad de precio; solo lo que este comercio trabaja)'),sellList);
   box.append(status);draw();doc.body.append(box);time?.action?.();
   return true;
  }
  // Coloca a los pobladores que trae el mapa (aldea generada) en sus casas, con su vida ya asignada.
  // NPC del mapa (fase 1): los objetos con «NPC de D&D» del editor aparecen junto a su objeto.
  // Se intenta una vez por piso y sesión; los que ya existen (vivos o caídos) no se repiten.
  function placeMapNpcs(force=false){
   const N=globalThis.FHDndNpc,W=globalThis.FHDndLifeWorld;
   if(closed||!N||!participants||!teleportWorld||state.creatureTurns||typeof W?.npcSpots!=='function')return {placed:0,skipped:0};
   let list;try{list=W.npcSpots()||[];}catch{return {placed:0,skipped:0};}
   const floor=list[0]?.floor;
   if(!list.length||(!force&&npcFloorsDone.has(floor)))return {placed:0,skipped:0};
   npcFloorsDone.add(floor);
   const isFree=(p,s)=>teleportWorld.canOccupy(p)&&!Object.keys(s.actors||{}).some(k=>{const a=s.actors[k],q=a?.mapParticipant?.position;return a?.hp>0&&q&&q.floor===p.floor&&Math.hypot(q.x-p.x,q.z-p.z)<.9;});
   const r=N.placeAll(JSON.parse(JSON.stringify(state)),list,{isFree,place:(s,row)=>participants.place(s,row,teleportWorld)});
   if(r.placed){commitCreature(r.state);refreshMap();}
   return {placed:r.placed,skipped:r.skipped};
  }
  function populate(){
   const W=globalThis.FHDndLifeWorld,list=W?.population?.()||[],places=W?.places?.()||[];
   if(closed||!participants||!teleportWorld||state.creatureTurns||!list.length)return {placed:0,skipped:list.length};
   let placed=0,skipped=0,n=JSON.parse(JSON.stringify(state));
   const floor=readPlayer()?.floor??places[0]?.floor??0;
   const free=(p,ids)=>{try{return teleportWorld.canOccupy(p)&&!Object.keys(n.actors).some(k=>{const a=n.actors[k],q=a?.mapParticipant?.position;return a?.hp>0&&q&&q.floor===p.floor&&Math.hypot(q.x-p.x,q.z-p.z)<.9;});}catch{return false;}};
   list.forEach((row,i)=>{
    const id='aldea-'+(i+1);if(Object.hasOwn(n.actors,id)){skipped++;return;}
    const at=Number.isFinite(row.pos?.x)&&Number.isFinite(row.pos?.z)?row.pos:places.find(p=>p.id===row.at);if(!at){skipped++;return;}
    let spot=null;
    for(let r=0;r<=4&&!spot;r++)for(let k=0;k<Math.max(1,r*8)&&!spot;k++){const a=k/(Math.max(1,r*8))*Math.PI*2,p={floor,x:at.x+Math.cos(a)*r*.76,z:at.z+Math.sin(a)*r*.76};if(free(p))spot=p;}
    if(!spot){skipped++;return;}
    try{n=participants.place(n,{id,species:row.bestiaryId,relation:['neutral','ally','hostile'].includes(row.relation)?row.relation:'neutral',position:spot},teleportWorld);
     // Un jefe aguanta más: casi todos los PG que permiten sus dados, no el promedio.
     if(row.tough===true&&!n.actors[id].hitDice)n.actors[id].hp=n.actors[id].maxHp=Math.round(n.actors[id].maxHp*1.6);
     if(row.life&&typeof row.life==='object')n.actors[id].life=JSON.parse(JSON.stringify(row.life));
     const npc=globalThis.FHDndNpc?.normalize?.({...row.npc,bestiaryId:row.bestiaryId,relation:row.relation});
     if(row.npc?.name&&npc){n.actors[id].npc={version:1,name:npc.name,sourceItem:id};for(const k of ['color','greeting','dmNote','languages','trade'])if(npc[k])n.actors[id].npc[k]=npc[k];}
     placed++;}
    catch{skipped++;}
   });
   n.populated=true;
   if(placed||!state.populated){commitCreature(n);refreshMap();}
   return {placed,skipped};
  }
  // La gente del mapa aparece sola la primera vez; después sólo si el DM lo pide con el botón.
  function autoPopulate(){
   if(state.populated||state.creatureTurns||!(globalThis.FHDndLifeWorld?.population?.()||[]).length)return;
   populate();
  }
  function lifeSnapshot(id){const m=lifeMemory.get(id);return m?{hunger:Math.round(m.hunger),energy:Math.round(m.energy),activity:m.activity,reason:m.last?.reason||'',role:m.last?.role||null}:null;}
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
  function startMapEncounter(rollInitiative,{only=null,surprised=[]}={}){
   const panel=hud?.mapEncounter;
   const next=participants.start(state,sessionId+':map-start:'+(++sequence),{only,rollInitiative,surprise:panel?.surprise.checked===true,expandedEnv:expandedEnvironment(),random,chooseLuck,allyFortune,chooseManeuver,fliesInRange,now:readMinute()});
   if(panel)panel.surprise.checked=false;
   for(const a of Object.values(next.actors))delete a.legendSpent;
   if(surprised.length)next.creatureTurns.surprised=[...new Set([...(next.creatureTurns.surprised||[]),...surprised.filter(id=>next.creatureTurns.order.includes(id))])];
   commitCreature(next);time.setMode('rounds');scheduleAiTurn();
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
  // Corriente: el agua honda con corriente arrastra al final del turno (Rondas) o poco a poco (Exploración).
  function waterPush(id,meters){
   const R=globalThis.FHWaterRuntime,W=globalThis.FHWaterBodies;if(!R||!W)return 0;
   const isPlayer=id==='player',a=isPlayer?null:mapActor(id),at=isPlayer?player():a?.mapParticipant?.position;
   if(!at||(!isPlayer&&!(a.hp>0)))return 0;
   const info=R.at(at.floor,at.x,at.z);if(!info?.deep||!info.flowFtPerRound)return 0;
   const want=meters??info.flowFtPerRound*.3048,steps=Math.max(1,Math.ceil(want/.25));let moved=0,cur={...at};
   for(let i=0;i<steps;i++){const len=Math.min(.25,want-moved),next={floor:at.floor,x:cur.x+info.flow.x*len,z:cur.z+info.flow.y*len};
    let ok=false;try{ok=isPlayer?teleportWorld.canOccupy(next):teleportWorld.canOccupy(next)&&!mapPositionOccupied(id,next,cur);}catch{}
    if(!ok)break;cur=next;moved+=len;}
   if(moved<=0)return 0;
   if(isPlayer)teleportWorld.move(cur);else{a.mapParticipant.position={...a.mapParticipant.position,x:cur.x,z:cur.z};refreshMap();}
   return moved;
  }
  function waterDrift(id){
   const m=waterPush(id);if(m>0){state.revision++;try{save();}catch{}
    notice((id==='player'?'La corriente te arrastra ':creatureLabel(mapActor(id))+': la corriente lo arrastra ')+Math.round(m/.3048)+' ft.',2200);}
   return m;
  }
  let waterLastMs=0;
  function waterTick(nowMs){
   const R=globalThis.FHWaterRuntime;if(closed||!R?.any||state.creatureTurns?.active){waterLastMs=nowMs;return;}
   const dt=Math.min(.5,waterLastMs?(nowMs-waterLastMs)/1000:0);waterLastMs=nowMs;if(dt<=0)return;
   for(const id of ['player',...mapIds()]){const at=id==='player'?player():mapActor(id)?.mapParticipant?.position;const info=at&&R.at(at.floor,at.x,at.z);
    if(info?.deep&&info.flowFtPerRound)waterPush(id,info.flowFtPerRound*.3048/6*dt);}
  }
  // El paso de turno lo da el reloj, no el DM: la IA conserva a sus criaturas.
  function finishClockRound(){
   if(closed)return;
   if(practiceActor()){advancePractice();return;}
   if(state.creatureTurns?.active&&state.creatureTurns.order.some(id=>mapActor(id))){
    const oldRound=state.creatureTurns.round,current=state.creatureTurns.order[state.creatureTurns.at];
    if(current==='player'&&state.player.possessed&&state.player.hp>0)try{possess?.body();}catch(e){console.warn('[DnD posesión]',e);}
    else if(current==='player'&&control?.lost())try{control.body();}catch(e){console.warn('[DnD control]',e);}
    try{waterDrift(current);}catch{}try{sweepEffects();lingeringSaves(current);control?.end(current);}catch(e){console.warn('[DnD efecto]',e);}turnEdge(current,'end');sweepHazards();
    try{legendaryAfter(current);}catch(e){console.warn('[DnD legendarias]',e);}
    if(!state.creatureTurns?.active||state.creatureTurns.order[state.creatureTurns.at]!==current)return;
    creatureTurn({actorId:current,phase:'end'},{advanceClock:false,auto:true});
    let remaining=state.creatureTurns.order.length;
    while(remaining--&&state.creatureTurns.order[state.creatureTurns.at]!=='player'&&
      (!state.actors[state.creatureTurns.order[state.creatureTurns.at]]?.hp||state.actors[state.creatureTurns.order[state.creatureTurns.at]].held?.ghost)){
     const id=state.creatureTurns.order[state.creatureTurns.at];
     creatureTurn({actorId:id,phase:'start'},{advanceClock:false,auto:true});creatureTurn({actorId:id,phase:'end'},{advanceClock:false,auto:true});
    }
    if(state.creatureTurns.round>oldRound)time.endRound();
    creatureTurn({actorId:state.creatureTurns.order[state.creatureTurns.at],phase:'start'},{advanceClock:false,auto:true});
    if(state.creatureTurns?.active)turnEdge(state.creatureTurns.order[state.creatureTurns.at],'start');sweepHazards();
    // Si la zona lo mató al empezar su turno, el turno sigue de largo.
    {const t=state.creatureTurns,now=t?.order[t.at];if(t?.active&&now!=='player'&&(!(mapActor(now)?.hp>0)||mapActor(now)?.held?.ghost))scheduleAiTurn();}return;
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
   return !lift||lift.feet===0||levitationSupport?.id===id&&levitationSupport.feet===lift.feet&&levitationSupport.expiry===lift.expires&&levitationSupport.turn===(state.creatureTurns?.round??null);
  }
  function mountSceneMagic(host){
   const M=globalThis.FHDndSpellActions,grants=M?.grants(state.player).filter(g=>M.sceneSpell(g.id,g.origin));
   if(!participants||!teleportWorld||!grants?.length)return null;
   const D=globalThis.FHDndContent2014;
   const names=globalThis.FH_DND_CONTENT_TEXT?.spellNames||{};
   const schools={abjuration:'Abjuración',conjuration:'Conjuración',divination:'Adivinación',enchantment:'Encantamiento',evocation:'Evocación',illusion:'Ilusión',necromancy:'Nigromancia',transmutation:'Transmutación'};
   const el=(tag,copy)=>{const n=doc.createElement(tag);if(copy)n.textContent=copy;return n;};
   const field=(copy,n)=>{const l=el('label',copy);n.setAttribute('aria-label',copy);l.append(n);return l;};
   const check=()=>{const n=el('input');n.type='checkbox';return n;};
   const box=el('details'),prep=el('select'),target=el('select'),magicTarget=el('select'),metaSelect=el('select'),hexMethod=el('select'),hexFocus=check(),components=check(),hand=check();
   const readout=el('p'),result=el('p');result.setAttribute('role','status');box.className='dnd-sheet-details dnd-scene-magic';
   const view=doc.defaultView,name=id=>id==='player'?'Tu personaje':mapActor(id)?creatureLabel(mapActor(id))+' · '+id:M.propAt(state,id)?.name||id;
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
     teleportWorld.canSee(p,to)&&!combat.invisible(a)};
   };
   const moveHex=button('Trasladar Maleficio (acción adicional)',()=>{
    const id=target.value;
    try{
     const n=M.transferHex(state,{id,...canSeeHex(id),now:readMinute()});
     commitCreature(n);if(!state.creatureTurns)time?.action();
     return 'Maleficio pasa a '+name(id)+'. Conserva su característica y duración; no gasta otro espacio.';
    }catch(e){if(e.message!=='DND_HEX_TRANSFER')throw e;return 'El blanco anterior debe caer a 0 PG y debes poder gastar la acción adicional en un turno posterior. El nuevo blanco debe ser visible a 90 ft.';}
   });
   const cast=button('Lanzar magia de dote',()=>{
    const g=selected();
    if(!g)return 'Elige un conjuro.';
    const metamagic=g.origin==='feat:drow-high-magic'?(metaSelect.value||undefined):undefined;
    if(!components.checked&&metamagic!=='subtle')return 'Primero confirma voz, gestos y materiales requeridos.';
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
      ...spatial,targetConfirmed:true,components:{verbal:true,somatic:true,material:true,materialHand:hand.checked,pactFocus:!hexFocus.parentElement.hidden&&hexFocus.checked}},{dm:true,random});
     commitCreature(n);if(!state.creatureTurns)time?.action();
     return 'Maleficio sobre '+name(id)+' · '+ability.toUpperCase()+' en pruebas · concentración hasta '+n.lastSpell.scene.duration+' min.';
    }
    if(M.advancedInvocation(g.id,g.origin)){
     const rule=M.controlInvocations[g.id],p=player(),mode=M.invocationCastMode(state.player,g,state);
     if(g.pactRequired&&(!mode.pact||!mode.remaining))throw Error('DND_INVOCATION_PACT');
     const rows=['player',...mapIds()].filter(id=>g.id==='speak-with-dead'?id!=='player'&&mapActor(id)?.hp===0:id==='player'||mapActor(id)?.hp>0).flatMap(id=>{
      const to=coords(id),distance=to?participants.distance(p,to):Infinity;
      if(distance>rule.range+1e-8||id!=='player'&&!participantMap.canReach(p,to))return [];
      return [{id,distance,visible:id==='player'||teleportWorld.canSee(p,to)&&!combat.invisible(mapActor(id))}];
     });
     const max=g.id==='water-breathing'?10:g.id==='bane'?2+mode.level:g.id==='slow'?6:['compulsion','confusion'].includes(g.id)?24:1;
     let ids=[g.selfOnly||['alter-self','arcane-eye','conjure-elemental'].includes(g.id)?'player':target.value];
     if(max>1){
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
     const areaConfirmed=!['slow','confusion'].includes(g.id)||view.confirm(g.id==='slow'?'¿Todos están en un mismo cubo de 40 ft dentro del alcance?':'¿Todos están en el radio de 10 ft del punto elegido?');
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
       actorId:'player',targetId:ids[0],spellId:g.id,origin:g.origin,now:readMinute(),targetConfirmed:true,affected,
       areaConfirmed,curseMode,curseAbility,point,pointDistance,beast,bodyFits,canSpeak:corpse,...form,...options,
       components:{verbal:true,somatic:true,material:true,materialHand:hand.checked}},{dm:true,random});
      commitCreature(n);if(!state.creatureTurns)time?.action();
      if(n.lastSpell.delayed)return delayText(n.lastSpell.delayed);
      if(corpse)return 'Puedes hacer cinco preguntas al cadáver durante 10 min. La respuesta la decide el DM.';
      if(g.id==='conjure-elemental'){advanceMinutes(1);return 'Elemental aliado colocado durante hasta una hora. Si pierdes concentración, se vuelve hostil.';}
      if(g.id==='water-breathing')return n.lastSpell.scene.events.filter(e=>e.applied).map(e=>name(e.targetId)).join(', ')+': respiran bajo el agua durante 24 h.';
      if(g.id==='freedom-of-movement')return 'Libertad de movimiento dura una hora y no requiere concentración.';
      if(g.id==='arcane-eye')return 'Ojo arcano colocado. Usa su vista y muévelo hasta 30 ft por acción.';
      if(g.id==='alter-self')return form.form==='aquatic'?'Adaptación acuática: respiras bajo el agua y nadas a tu velocidad.':
       form.form==='weapons'?'Garras mágicas disponibles en Ataques.':'Nuevo aspecto: '+form.appearance+'.';
      return n.lastSpell.scene.events.map(e=>name(e.targetId)+': '+(e.applied?'afectado':e.immune?'inmune':'resistió')+
       (e.save?' ('+(e.save.roll===null?'salvación automática':e.save.roll+e.save.bonus+' contra CD '+e.save.dc)+')':'')).join(' / ');
     };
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
       if(d>90+1e-8||!teleportWorld.canSee(player(),to))return 'Elige un punto visible hasta 90 ft.';
       try{result.textContent=apply(to,d,{elemental,elementConfirmed:true,canPlace:x=>teleportWorld.canOccupy(x)&&!mapPositionOccupied(null,x)});return null;}
       catch{return 'Ese punto está ocupado o no hay un espacio de Pacto disponible.';}
      },{title:'Colocar elemental invocado',prompt:'Elige un punto visible cercano al elemento.',cancelLabel:'Cancelar invocación',quickDistances:[5,25,30]});return null;
     }
     if(g.id==='arcane-eye'){
      closeFeyPicker?.();globalThis.FHPlayerMenu?.close?.(false);
      closeFeyPicker=globalThis.FHDndFeyStep.picker(doc,teleportWorld,readPlayer,to=>{
       const d=participants.distance(player(),to);if(d>30+1e-8||!participantMap.canReach(player(),to))return 'Elige un punto libre a 30 ft o menos.';
       try{result.textContent=apply(to,d);return null;}catch{return 'No se pudo colocar el ojo.';}
      },{title:'Colocar Ojo arcano',prompt:'Escoge su posición inicial.',cancelLabel:'Cancelar ojo',quickDistances:[5,25,30]});return null;
     }
     return apply();
    }
    if(M.invocationSpell(g.id,g.origin)){
     const message=g.id==='disguise-self'?view.prompt('Describe el disfraz. Conserva el tipo de cuerpo y no cambies más de 1 ft de estatura.',''):
       g.id==='silent-image'?view.prompt('Describe una imagen visual dentro de un cubo de 15 ft, sin sonido, olor ni tacto.',''):null;
     if(['disguise-self','silent-image'].includes(g.id)&&!message?.trim())return;
     const invoke=(point,distance)=>{
      const n=M.castSceneMagic(state,{id:sessionId+':invoke:'+(++sequence),revision:state.revision,actorId:'player',targetId:'player',
       origin:g.origin,spellId:g.id,slotLevel:D.spells[g.id].level,now:readMinute(),targetConfirmed:true,
       components:{verbal:true,somatic:true,material:true,materialHand:hand.checked},description:message?.trim().slice(0,240),point,distance},
       {dm:true,random,chooseTemporaryHp:({current,amount})=>view.confirm('Tienes '+current+' PG temporales. ¿Reemplazar por '+amount+'?')});
      commitCreature(n);if(!n.creatureTurns)time?.action();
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
      if(d>60+1e-8||!participantMap.canReach(player(),to))return 'Punto fuera de 60 ft o tras cobertura total.';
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
     slotLevel:spell.level,innate:g.uses!=null,now:readMinute(),targetId:id,effectId:chosen?.id,distance,weightLb,feet,willing,visible,
     targetConfirmed:true,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:hand.checked}},{dm:true,random});
    commitCreature(n);if(!state.creatureTurns)time?.action();
    if(n.lastSpell.delayed)return delayText(n.lastSpell.delayed);
    const x=n.lastSpell.scene;
    if(x.kind==='detect')return 'Detectar magia activo durante hasta '+x.duration+' min. Pulsa Sentir magia o Leer auras.';
    if(x.kind==='levitate')return x.lifted?name(id)+' queda a '+x.feet+' ft. Al terminar, desciende suavemente.':'El blanco no se eleva'+(x.save?' (superó su salvación de CON).':'.');
    return x.results.length?x.results.map(v=>(names[v.name]||v.name)+': '+(v.ended?'disipado':'sigue activo')+(v.roll===null?' (automático)':' ('+v.total+' contra CD '+v.dc+')')).join(' / '):'No termina ningún conjuro. Disipar magia no destruye objetos mágicos.';
   });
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
   prep.onchange=target.onchange=magicTarget.onchange=()=>updateHud();
   box.append(el('summary','Magia de dote · Escena'),el('p','Alcance y cobertura desde el mapa. El DM confirma barreras, peso y altura; el motor no cambia de piso por Levitar.'),
    field('Conjuro de dote',prep),field('Participante o blanco',target),field('Efecto concreto para Disipar magia',magicTarget),field('Metamagia de escena',metaSelect),
    field('Cómo lanzar Maleficio',hexMethod),field('Usar mi arma del Pacto como foco de Maleficio',hexFocus),field('Confirmo los componentes requeridos',components),field('El material o foco ya está en la mano',hand),cast,moveHex,readout,
    button('Sentir magia',()=>aura(false)),button('Leer auras (acción)',()=>aura(true)),register,prop,raise,hold,illusion,moveImage,talk,question,alter,seeEye,moveEye,compulsion,walkSpell,result);
   host.append(box);
   return {update(){
    const bal=capacities.balances(state.player);
    syncMapSelect(prep,grants.map(g=>({id:g.origin+'|'+g.id,label:(names[g.id]||g.id)+' · '+(g.pactRequired?(bal.find(b=>b.key===g.resourceKey)?.remaining??0)+'/1 y espacio de Pacto':g.perTarget?'1 por blanco':g.uses==null?'a voluntad':(bal.find(b=>b.key===g.resourceKey)?.remaining??0)+'/1')})),'Elige un conjuro');
    const chosen=selected(),namesMeta=globalThis.FH_DND_FEAT_TEXT?.metamagics||{};
    const options=chosen?.origin==='feat:drow-high-magic'?M.metamagicOptions(state.player,chosen.id).filter(o=>['extended','distant','subtle','quickened'].includes(o.id)):[];
    syncMapSelect(metaSelect,options.map(o=>({id:o.id,label:(namesMeta[o.id]||o.id)+' · '+o.cost+' pts'})),'Sin metamagia');
    metaSelect.parentElement.hidden=!options.length;
    for(const o of metaSelect.options){
     const option=options.find(x=>x.id===o.value),pending=combat.delayedSpell(state,'player');
     o.disabled=!!option&&option.remaining<option.cost&&!(pending?.metamagic===o.value&&pending.spellId===chosen.id);
    }
    const props=(state.sceneMagic||[]).filter(e=>e.targetId==='prop').map(e=>'prop:'+e.id);
    syncMapSelect(target,[{id:'player',label:name('player')},...[...mapIds(),...props].map(id=>({id,label:name(id)}))],'Elige un blanco');
    const effects=sources();const dispel=selected()?.id==='dispel-magic';
    syncMapSelect(magicTarget,dispel?effects.filter(e=>Number.isInteger(e.level)).map(e=>({id:e.id,label:(names[e.name]||e.name)+' · '+name(e.targetId)})):[],'Sin efecto concreto: elige a la criatura');
    magicTarget.parentElement.hidden=!dispel;
    const lifted=['player',...mapIds(),...props].flatMap(id=>{const v=M.liftInfo(state,id,readMinute());return v?[name(id)+' levita a '+v.feet+' ft']:[];});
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
    cast.textContent=completing?'Completar magia de dote retrasada':'Lanzar magia de dote';
    const marks=['player',...mapIds()].flatMap(id=>Object.entries((id==='player'?state.player:mapActor(id))?.warlockEffects||{}).map(([spell])=>name(id)+': '+(names[spell]||spell)));
    readout.textContent=[...(c?.spellId==='detect-magic'&&c.expires>readMinute()?['Detectar magia: '+Math.ceil(c.expires-readMinute())+' min restantes']:[]),...lifted,...marks,...(matches?[delayText(delayed)]:[])].join(' · ');
    raise.hidden=!M.liftInfo(state,target.value,readMinute());hold.hidden=raise.hidden||!!M.propAt(state,target.value);
    moveImage.hidden=!M.invocationIllusion(state.player,'silent-image',readMinute());
    illusion.hidden=moveImage.hidden&&!M.invocationIllusion(state.player,'disguise-self',readMinute());
    talk.hidden=!(state.player.invocationEffects?.['speak-with-animals']?.expires>readMinute());
    question.hidden=!mapActor(target.value)?.warlockEffects?.['speak-with-dead'];
    alter.hidden=!state.player.warlockEffects?.['alter-self'];
    seeEye.hidden=moveEye.hidden=!state.player.warlockEffects?.['arcane-eye'];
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
   if(!M||!participants||!teleportWorld||!M.knowsInvocation(state.player,'undying-servitude')&&!mapIds().some(id=>mapActor(id)?.raisedUndead?.controlled))return null;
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
   panel.append(e('summary','Servidumbre inmortal'),summary,registerBones,field('Restos humanoides del mapa',corpse),field('Forma no muerta',rising),summon,renew,
    field('Sirviente no muerto',undead),field('Blanco de la orden',enemy),attack,general,defend,
    e('p','La orden persiste hasta cumplirse o cambiarse. Sin una orden se defiende de quien lo ataque. Al expirar, el sirviente no desaparece: el DM dirige su conducta.'),result);
   host.append(panel);
   return {update(){
    const options=(ids)=>ids.map(id=>({id,label:name(id)})),ids=ready();
    const qty=capacities.balances(state.player).find(x=>x.key==='invocation:undying-servitude')?.remaining||0;
    const remain=state.undeadBones||[];
    syncMapSelect(corpse,[...options(mapIds().filter(id=>!mapActor(id).hp&&mapActor(id).creatureType==='humanoid')),
     ...remain.map((x,i)=>({id:'bones:'+x.id,label:'Pila de huesos '+(i+1)}))],'Elige restos');
    syncMapSelect(undead,options(ids),'Elige un sirviente');
    syncMapSelect(enemy,options(mapIds().filter(id=>id!==undead.value&&mapActor(id).hp)),'Elige blanco');
    summary.textContent=qty+'/1 usos por descanso largo. '+ids.map(id=>name(id)+' · '+Math.ceil(mapActor(id).raisedUndead.expires-readMinute())+' min').join(' · ');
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
    const base=sheet.testD20(state.player,kind,id,{dc,random,...options});
    const bonus=kind==='skill'&&id==='stealth'&&traceActive('player')?10:0;
    let raw=bonus?{...base,modifier:base.modifier+bonus,total:base.total+bonus,success:base.total+bonus>=dc}:base;
    const buffs=state.player.buffs,plus=kind==='save'&&buffs?.bless||kind!=='save'&&buffs?.guidance?combat.rollDie(4,random):0;
    if(plus){raw={...raw,modifier:raw.modifier+plus,total:raw.total+plus,success:raw.total+plus>=dc};if(kind!=='save'){delete state.player.buffs.guidance;const c=state.player.spellcasting?.concentration;if(c?.spellId==='guidance')state.player.spellcasting.concentration=null;state.revision++;try{save();}catch{}}}
    const fate=pcFortune(raw,sheet.testFlags(state.player,kind,id,options),kind==='save'?'salvación':'prueba');
    let result=fate===raw?raw:{...fate,total:fate.roll+raw.modifier,success:fate.roll+raw.modifier>=raw.dc};
    const m=kind==='skill'&&combat.skillManeuver(id)?combat.spendManeuver(state.player,combat.skillManeuver(id),{choose:chooseManeuver,random}):null;
    if(m){
     const total=result.total+m.face;
     result={...result,modifier:result.modifier+m.face,total,success:total>=dc};
     state.revision++;try{save();}catch{}updateHud();
    }
    result=combat.talismanRoll(state,'player',kind==='save'?'save':'check',result,{choose:chooseTalisman,random});
    if(result.talisman){state.revision++;try{save();}catch{}updateHud();}
    if(kind!=='save'&&expanded){const after=expanded.counsel(state.player,result,{now:readMinute(),random,choose:()=>doc?.defaultView?.confirm?.(expandedText.labels.counselAsk)===true});if(after!==result){result=after;state.revision++;save();}}
    if(kind==='save')expanded?.chaos(state,'player',result.roll,'save',expandedEnvironment());
    const label=testLabel(kind,id,options);
    if(!options.focus){notice(globalThis.FH_DND_TEXT?.automaticResult?.(result)||'',1800);rollUI?.show?.(label,result);}
    return result;
   }catch(error){notice(globalThis.FH_DND_TEXT?.invalidTest||'',1500);return null;}
  }
  // Cerraduras universales (FHDndLocks): una tirada por intento; en Rondas gasta la acción.
  function lockCheck(method,dcValue,options={}){
   const L=globalThis.FHDndLocks,m=L?.METHODS?.[method];
   if(closed||!m||!Number.isInteger(dcValue)||!sheet.valid(state.player))return false;
   const gate=L.actionState(state);
   if(gate==='cannot-act'||gate==='not-your-turn'||gate==='action-used'){notice(gate==='cannot-act'?L.TEXT.cannotAct:gate==='action-used'?L.TEXT.actionUsed:L.TEXT.notYourTurn,2200);return true;}
   let settled=false;
   const finish=result=>{
    if(settled||!result)return;settled=true;
    if(gate==='action'&&L.actionState(state)==='action')commitCreature(L.spendAction(state));
    vigiaNoise(result.success===true?(method==='pick'||method==='key'?'none':'loud'):(method==='pick'?'faint':method==='key'?'none':'loud'));
    options.done?.(Object.freeze({ok:result.success===true,method,roll:result.roll,total:result.total,dc:dcValue}));
   };
   const r=requestTest(m.kind,m.id,dcValue,{ability:m.ability,knownDifficulty:false,onResult:finish});
   if(r&&typeof r==='object')finish(r);
   return r!==null;
  }
  function chooseLock(list,onChoose,onCancel){
   if(closed||!rollUI?.choose)return false;
   return rollUI.choose(list,onChoose,onCancel,globalThis.FHDndLocks?.TEXT?.chooseTitle)===true;
  }
  // Puertas cerradas del mapa con CD: ganzúa (DES + herramientas de ladrón) o forzar (FUE, Atletismo).
  function doorCheck(door,options={}){
   const D=globalThis.FHDndDoors,need=D?.spec(door);
   if(closed||!need||!sheet.valid(state.player))return false;
   const gate=D.actionState(state),done=typeof options==='function'?options:options.done;
   if(gate==='cannot-act'||gate==='not-your-turn'||gate==='action-used'){notice(gate==='cannot-act'?D.TEXT.cannotAct:gate==='action-used'?D.TEXT.actionUsed:D.TEXT.notYourTurn,2200);return true;}
   const attempt=method=>{
    const m=D.METHODS[method];if(!m)return false;
    let settled=false;
    const finish=result=>{
     if(settled||!result)return;settled=true;
     if(gate==='action'&&D.actionState(state)==='action')commitCreature(D.spendAction(state));
     const ok=result.success===true;vigiaNoise(D.noise(method,ok));
     notice(ok?(method==='force'?D.TEXT.forced:D.TEXT.picked):(method==='force'?D.TEXT.failForce:D.TEXT.failPick),2800);
     done?.(Object.freeze({ok,method,noise:D.noise(method,ok),roll:result.roll,total:result.total,dc:need[method]}));
    };
    const r=requestTest(m.kind,m.id,need[method],{ability:m.ability,knownDifficulty:false,onResult:finish});
    if(r&&typeof r==='object')finish(r);
    return r!==null;
   };
   if(options.method)return attempt(options.method);
   if(!rollUI?.choose)return attempt('pick');
   return rollUI.choose(Object.entries(D.METHODS).map(([id,m])=>({id,label:m.label+(id==='pick'&&!sheet.trainedTool(state.player,'thieves')?' · sin competencia':'')})),attempt,()=>notice(D.TEXT.cancelled,1600))===true;
  }
  function requestTest(kind,id,dc=12,options={}){
   if(closed)return null;if(!rollUI){if(doc?.defaultView){notice(globalThis.FH_DND_TEXT?.rollUnavailable||'',1800);return null;}return rollTest(kind,id,dc,options);}
   try{
    // La gente del mapa sigue viviendo mientras se tira: sus pasos no invalidan la tirada.
    const revision=state.revision-ambient,modifier=sheet.bonus(state.player,kind,id,options);
    const testOptions=sheet.testFlags(state.player,kind,id,options);
    const label=testLabel(kind,id,options);
    globalThis.FHPlayerMenu?.close?.(false);
    return rollUI.request({label,icon:kind==='skill'&&doc.baseURI?new URL('./juego/assets/dnd-icons/skills/'+id.replace(/[A-Z]/g,c=>'_'+c.toLowerCase())+'.png',doc.baseURI).href:null,modifier,dc,knownDifficulty:options.knownDifficulty!==false,outcomeOnly:options.focus===true,onCancel:options.onCancel,...testOptions},physicalDice=>{
     if(closed||state.revision-ambient!==revision||sheet.bonus(state.player,kind,id,options)!==modifier){notice(globalThis.FH_DND_ROLL_TEXT.invalid,1800);options.onCancel?.();return null;}
     const result=rollTest(kind,id,dc,{...testOptions,ability:options.ability,focus:options.focus===true,...(physicalDice?{dice:physicalDice}:{})});options.onResult?.(result);return result;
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
    for(const ev of ['pointerdown','keydown','change'])details.addEventListener(ev,()=>{const t=state.creatureTurns;if(t?.active)dmTakesControl(t.order[t.at]);},true);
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
    const aiToggle=make('input');aiToggle.type='checkbox';aiToggle.checked=aiEnabled();aiToggle.setAttribute('aria-label','Criaturas hostiles y aliadas con IA (GOAP)');
    aiToggle.onchange=()=>setAiEnabled(aiToggle.checked);
    const aiNow=control('Jugar el turno de la criatura con IA',()=>{const r=aiTurn();result.textContent=r?'IA: '+r.reason:'Ahora no es el turno de una criatura con IA.';});
    const aiInfo=make('p','dnd-target-info','Con la IA activa, cada criatura hostil o aliada juega su turno sola: elige blanco, se acerca, ataca, esquiva o huye si está malherida. Las neutrales siguen en manos del DM.');
    details.insertBefore(field('Criaturas hostiles y aliadas con IA (GOAP)',aiToggle),initiative);details.insertBefore(aiNow,initiative);details.insertBefore(aiInfo,initiative);
    if(globalThis.FHDndVigia){
     const vigiaPanel=make('details','dnd-map-vigia'),meter=make('meter'),text=make('p','dnd-target-info'),toggle=make('input');
     const V=globalThis.FHDndVigia.view();meter.min=0;meter.max=100;meter.low=V.low;meter.high=V.high;meter.optimum=0;
     meter.setAttribute('aria-label','Tensión de la partida');text.setAttribute('role','status');
     toggle.type='checkbox';toggle.onchange=()=>setVigiaEnabled(toggle.checked);
     vigiaPanel.append(make('summary','','Vigía · DM'),
      make('p','dnd-target-info','La Vigía ve todo lo que pasa y mide la tensión de 0 a 100: sube con criaturas hostiles cerca, si te ven, con heridas y con ruido. Por ahora solo mide; no mueve criaturas. Los jugadores no deben verla.'),
      field('Tensión de la partida',meter),text,field('Vigía activa',toggle));
     vigiaUi={meter,text,toggle};vigiaPaint();
     details.insertBefore(vigiaPanel,initiative);
    }
    if(globalThis.FHDndLife){
     const lifePanel=make('details','dnd-map-life'),who=make('select'),role=make('select'),tag=make('input'),group=make('input'),diet=make('select'),home=make('select'),work=make('select'),lifeInfo=make('p','dnd-target-info');
     lifeInfo.setAttribute('role','status');
     who.setAttribute('aria-label','Criatura a configurar');role.setAttribute('aria-label','Rol de vida');tag.setAttribute('aria-label','Nombre o etiqueta de la criatura');
     group.setAttribute('aria-label','Grupo de guardias');diet.setAttribute('aria-label','Dieta');home.setAttribute('aria-label','Casa o guarida');work.setAttribute('aria-label','Trabajo o puesto');
     tag.placeholder='p. ej. ana_herrera';group.placeholder='p. ej. muralla_norte';tag.maxLength=group.maxLength=60;
     for(const [v,t] of LIFE_ROLES)addOption(role,v,t);
     for(const [v,t] of [['','Según especie'],['herbivore','Herbívora'],['carnivore','Carnívora']])addOption(diet,v,t);
     const KIND_NAMES={home:'Casa',work:'Trabajo',food:'Comida',field:'Cultivo',bed:'Cama',den:'Guarida',post:'Puesto',patrol:'Patrulla',barracks:'Cuartel',water:'Agua'};
     const places=()=>{try{return globalThis.FHDndLifeWorld?.places?.()||[];}catch{return [];}};
     const placeName=p=>(KIND_NAMES[p.kind]||p.kind)+' · '+(p.label||p.owner||String(p.id).slice(-4));
     const clean=v=>String(v||'').trim().replace(/\s+/g,'_').replace(/[^\w.:-]/g,'').slice(0,60);
     function fill(select,kinds,value,empty){select.replaceChildren();addOption(select,'',empty);
      for(const p of places().filter(p=>kinds.includes(p.kind)))addOption(select,p.id,placeName(p));
      if(value&&![...select.options].some(o=>o.value===value))addOption(select,value,'(lugar no encontrado en este piso)');select.value=value||'';}
     function refreshLife(){
      const keep=who.value;who.replaceChildren();
      const ids=mapIds().filter(id=>mapActor(id)?.hp>0);
      if(!ids.length)addOption(who,'','No hay criaturas en el mapa');
      for(const id of ids){const a=mapActor(id);addOption(who,id,(a.life?.tag?a.life.tag+' · ':'')+creatureLabel(a,true));}
      who.value=ids.includes(keep)?keep:ids[0]||'';
      const a=mapActor(who.value),L=globalThis.FHDndLife,life=a?.life||{};
      for(const el of [role,tag,group,diet,home,work])el.disabled=!a;
      if(!a){lifeInfo.textContent='';npcInfo.hidden=true;return;}
      role.value=life.enabled===false?'none':life.role||'';tag.value=life.tag||'';group.value=life.group||'';diet.value=life.diet||'';
      const r=life.enabled===false?null:L.roleFor(a);
      fill(home,r==='beast'?['den','home']:r==='guard'?['barracks','home']:['home','bed'],life.home,'Automático (la más cercana libre)');
      fill(work,r==='guard'?['post']:['work','field'],r==='guard'?life.post:life.work,r==='guard'?'Automático (ruta de patrulla del grupo)':'Automático (el trabajo más cercano)');
      const show=(el,on)=>{el.parentElement.hidden=!on;el.parentElement.style.display=on?'':'none';};show(group,r==='guard');show(diet,r==='beast');show(work,r&&r!=='beast');show(home,!!r);
      const snap=lifeSnapshot(who.value),own=L.belongings(a,places());
      const roleName=Object.fromEntries(LIFE_ROLES)[r||'none']||r;
      lifeInfo.textContent=(r?'Rol: '+roleName:'Sin vida propia: la mueve el DM.')+
       (snap?' · Hambre '+snap.hunger+' · Energía '+snap.energy+' · '+snap.reason:'')+
       (globalThis.FHDndEconomy&&state.economy?.wallet?.[who.value]?' · Monedero: '+globalThis.FHDndEconomy.format(state.economy.wallet[who.value]):'')+
       (own.length?' · Reconoce: '+own.map(o=>(KIND_NAMES[o.kind]||o.kind)+(o.why==='group'?' (grupo)':o.why==='owner'?' (suyo)':'')).join(', '):r?' · Sin lugares propios: usará los libres más cercanos.':'');
      const npc=globalThis.FHDndNpc?.dmView(a);
      npcInfo.textContent=npc?'NPC: '+npc.name+(npc.greeting?' · Dice: «'+npc.greeting+'»':'')+(npc.dmNote?' · Nota del DM: '+npc.dmNote:''):'';
      npcInfo.hidden=!npc;
     }
     const apply=patch=>{try{setLife(who.value,patch);}catch{lifeInfo.textContent='No se pudo guardar.';return;}refreshLife();};
     who.onchange=refreshLife;
     role.onchange=()=>apply({role:role.value});
     tag.onchange=()=>apply({tag:clean(tag.value)});
     group.onchange=()=>apply({group:clean(group.value)});
     diet.onchange=()=>apply({diet:diet.value});
     home.onchange=()=>apply({home:home.value});
     work.onchange=()=>{const a=mapActor(who.value);apply(globalThis.FHDndLife.roleFor(a)==='guard'?{post:work.value}:{work:work.value});};
     lifePanel.addEventListener('toggle',()=>{if(lifePanel.open)refreshLife();});
     const lifeRefresh=control('Actualizar estado',refreshLife);
     const npcInfo=make('p','dnd-target-info');npcInfo.hidden=true;
     const npcPlace=control('Colocar NPC del mapa (del editor)',()=>{const r=placeMapNpcs(true);lifeInfo.textContent=r.placed?'Colocados '+r.placed+' NPC junto a sus objetos'+(r.skipped?' · '+r.skipped+' omitidos (ya estaban o sin sitio libre)':'')+'.':'No hay NPC nuevos que colocar en este piso'+(r.skipped?' ('+r.skipped+' ya estaban o sin sitio)':'')+'.';refreshLife();});
     const lifePopulate=control('Poblar aldea (pobladores del mapa)',()=>{const r=populate();lifeInfo.textContent=r.placed?'Colocados '+r.placed+' pobladores en sus casas'+(r.skipped?' · '+r.skipped+' omitidos (ya estaban o sin sitio libre)':'')+'.':'No hay pobladores nuevos que colocar'+(r.skipped?' ('+r.skipped+' ya estaban o sin sitio)':'')+'.';refreshLife();});
     lifePanel.append(make('summary','','Vida de la criatura · DM'),make('p','dnd-target-info','Fuera de combate cada criatura vive sola. Asígnale casa y trabajo, o déjalo en automático. Los lugares se marcan en el editor («Lugar para la IA»).'),
      field('Criatura a configurar',who),field('Rol de vida',role),field('Nombre o etiqueta de la criatura',tag),field('Casa o guarida',home),field('Trabajo o puesto',work),
      field('Grupo de guardias',group),field('Dieta',diet),lifeRefresh,npcPlace,lifePopulate,npcInfo,lifeInfo);
     details.insertBefore(lifePanel,initiative);
     const weatherPanel=make('details','dnd-map-weather'),weatherKind=make('select'),weatherPower=make('input');
     for(const [v,l] of [['clear','Despejado'],['rain','Lluvia'],['storm','Tormenta'],['snow','Nieve'],['fog','Niebla'],['dust','Polvo en el aire'],['fireflies','Luciérnagas'],['embers','Ascuas']])weatherKind.append(Object.assign(doc.createElement('option'),{value:v,textContent:l}));
     weatherPower.type='range';weatherPower.min='0';weatherPower.max='1';weatherPower.step='0.1';
     const syncWeather=()=>{const w=state.weather||{kind:globalThis.FHVfxRuntime?.weather?.kind||'clear',intensity:globalThis.FHVfxRuntime?.weather?.intensity??.6};weatherKind.value=w.kind;weatherPower.value=String(w.intensity);};
     const applyWeather=()=>setWeather(weatherKind.value,Number(weatherPower.value));
     weatherKind.addEventListener('change',applyWeather);weatherPower.addEventListener('change',applyWeather);syncWeather();
     weatherPanel.append(make('summary','','Clima y ambiente · DM'),field('Clima',weatherKind),field('Intensidad',weatherPower));
     details.insertBefore(weatherPanel,initiative);

    }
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
      {confirmed:true,random,chooseEndurance,chooseTomb,chooseFade,chooseLuck,allyFortune,now:readMinute(),chooseReaction:event=>event.actorId==='player'&&chooseReaction?.(event)});
     if(!next.player.hp||!next.actors[riding.id].hp){
      stop=e.position;next.actors[riding.id].mapParticipant.position=stop;next.player.mountedOn.point=stop;
      next.creatureTurns.practiceMovedFt=(t.practiceMovedFt||0)+participants.distance(origin,stop)+
       participants.mountTerrainCost(origin,stop,p=>motion?.rough(state,p));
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
      const origin=player(),roughCost=participants.mountTerrainCost(origin,to,p=>motion?.rough(state,p));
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
    }
   }
   stopEncounter=globalThis.FHDndEncounterUI?.mount({host:sidebar,document:doc,read:()=>state,write:next=>{const old=JSON.parse(JSON.stringify(state));try{const spell=globalThis.FHDndSpellActions?.attackRange(next.player,next.lastSpell?.spellId);
    if(spell?.ranged===false)for(const e of next.lastSpell.events||[])motion?.protect(next,e.targetId,true);
    const cast=old.lastSpell?.id!==next.lastSpell?.id;
    if(cast){motion?.resetStraight(next);repelFromEldritchBlast(next);}moveExpanded(next);combat.syncSpellVeil(next,readMinute());syncCurses(next,readMinute());Object.assign(state,next);save();
    if(cast&&next.lastSpell?.ritual)advanceMinutes(next.lastSpell.ritualMinutes||10);else if(cast&&['1 action','1 bonus action'].includes(next.lastSpell?.castingTime))time?.action();updateHud();}catch(e){Object.assign(state,old);throw e;}},notice,dm:false,chooseElven,choosePiercer,chooseFlamesDie,chooseLuck,allyFortune,chooseTomb,chooseFamiliarResistance,chooseTalisman,readPlayerPosition:player,readExpandedEnvironment:expandedEnvironment,readMinute,spellAttackContext})||(()=>{});
   clockHud=globalThis.FHDndClock?.mount({clock:time,host:sidebar,document:doc,text:t.time,onMode:clockControl,onRound:finishClockRound});
   expandedPanel=globalThis.FHDndExpandedFeatUI?.mount({document:doc,host:sidebar,read:()=>state,commit:commitCreature,env:expandedEnvironment,now:readMinute,advance:advanceMinutes,onAction:()=>time?.action(),pick:pickExpandedDestination,chooseDestination:to=>{expandedDestination=to;}});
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
   const expeditionPanel=mountExpeditionFeats(sidebar),armsPanel=mountArms(sidebar),ancestryPanel=mountAncestry(sidebar),motionPanel=mountMovement(sidebar),luckPanel=mountLuck(sidebar);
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
   hud={box,status,stats,select,weapon,mapEncounter,mountPanel,fantasyGear,invocationSenses,undyingPanel,sceneMagic,woodRitual,skulker,martialPanel,partyPanel,poisonPanel,healerPanel,shovePanel,expeditionPanel,armsPanel,ancestryPanel,motionPanel,luckPanel,handFollowups,grapple,claws,fey,feyBalance,feyMethod,power,powerField,cover,button,escape,polearm,greatWeaponBonus,practice,dodge:dodgeButton,dodgeStatus,skillSelect,actorOption,impersonation,targetsKey:null,weaponKey:null,targetInfo:targetInfoNode};updateHud();
   setStatusView?.(host=>{host.querySelector?.('.fh-section-title')?.remove();host.append(box);});
   if(participants&&teleportWorld&&globalThis.FHDndTable)try{
    table=globalThis.FHDndTable.create({document:doc,state,combat,bestiary,sheet,capacities,participants,arms,motion,time,practiceMap,participantMap,random,notice,save,heroId:playerId,
     player,mapIds,mapActor,perceives,occupied,blocks,pick:(x,y)=>teleportWorld.pick?.(x,y)||null,project:p=>teleportWorld.project?.(p)||null,yaw:()=>Number(readYaw?.())||0,canTarget,canPlayerWeapon,playerAttack,commitCreature,commitRest,startMapEncounter,finishClockRound,creatureTurn,rollTest,requestTest,readMinute,
     directorLog:()=>directorLog,legend:{info:legendInfo,use:legendUse,blocked:legendBlocked,last:()=>legendLast},story:stage,fighting:()=>!!state.creatureTurns,mistyStep:startFeyStep,fleeing:()=>aiFleeing,restEligible,hitDieWindow,placeMapCreature,aiEnabled,setAiEnabled,label:p=>creatureLabel(p),trueLabel:p=>creatureLabel(p,true),meet,sidebar:()=>sidebar,nextId:kind=>sessionId+':'+kind+':'+(++sequence),
     selectTarget:id=>{selectedTargetId=id;if(hud&&[...hud.select.options].some(o=>o.value===id))hud.select.value=id;},castSpell:request=>{if(nullAt(player()))throw Error('Estás en un campo antimagia: aquí no sale ningún conjuro.');const safe=(request.targets||[]).filter(k=>warded('player',k,request.id));if(safe.length){const left=request.targets.filter(k=>!safe.includes(k));if(!left.length)throw Error((safe[0]==='player'?'Tu personaje':creatureLabel(mapActor(safe[0])||{}))+' '+warded('player',safe[0],request.id)+'.');request={...request,targets:left};}return stopEncounter.cast?.(request)===true;},warded,walls,grab,possess,control,jar,gripInfo,breakFree,hitWall,zoneAct,transform,unform});
   }catch(error){console.warn('[Mesa D&D]',error);}
  }
  return Object.freeze({
   // Lo que hay que dibujar además de las fichas: muros en pie y el que se está colocando.
  scene:()=>closed?null:{fight:!!state.creatureTurns,look:heroLook(),walls:[...(state.walls||[]),...marks(),...(table?.placing?.()?[table.placing()]:[])],form:(b=>b?{id:b,size:M5({bestiaryId:b})?.size,type:M5({bestiaryId:b})?.type}:null)(state.player.hp>0&&(!state.player.held?.inside||state.player.held.orb)&&!state.player.jar?.host&&state.player.warlockEffects?.polymorph?.beast),inside:!!state.player.held?.inside&&!state.player.held.orb,lift:state.player.held?.aloft?2.3:state.player.held?.pit?-.95:0,down:!state.player.held?.aloft&&(state.player.hp<=0||state.player.conditions?.includes('prone')===true)},
   tableTick:now=>{if(state.walls||state.player.held||state.creatureTurns||possess?.busy()||jar?.busy()||control?.busy())sweepHazards();table?.tick(now);},gaze:()=>closed?null:table?.gaze?.()||null,steer:(at,manual)=>closed?null:table?.steer(at,manual)||null,table:()=>table,control:()=>control,story:()=>stage,
   tick(){if(!closed){if(expanded?.expire(state,{now:readMinute()})){state.revision++;try{save();}catch{}}expanded?.spatial(state,expandedEnvironment());expireExplorationPoison();expireMageHand();expireThoughts();expireDragonFear();expireReactiveFeats();expireWoodMagic();if(combat.syncSpellVeil(state,readMinute())){state.revision++;try{save();}catch{}}syncMapGrapple();
   resolveRidingState();
   updateHud();}},
   attack:requestAttack,targetInfo,creatureAction,creatureTurn,escapeWeb,
   legendInfo,legendUse,vfxSnapshot,setWeather,lifeTick,waterTick,waterDrift,lifeSnapshot,setLife,populate,refreshVisibility:()=>{if(!closed)refreshMap();},openShop,closeShop,aiTurn,aiSnapshot:id=>closed||!mapActor(id)?null:aiSnapshot(id),aiEnabled,setAiEnabled,aiLast:()=>aiLast,
   vigiaTick,vigiaView:()=>closed||!globalThis.FHDndVigia?null:globalThis.FHDndVigia.view(vigia||globalThis.FHDndVigia.create()),vigiaEnabled,setVigiaEnabled,vigiaNoise,
   explorationScale:p=>closed?1:(globalThis.FHDndMovementFeats?.explorationScale(state,p)??Math.max(0,combat.movementSpeed(state.player))/30),
   walkFraction:(a,b)=>participants?.riderMount(state)?0:Math.min(walls?.any()?walls.fraction(a,b):1,motion?.fraction(state,a,b)??1),walkStep:trackWalk,walkFinish:finishWalk,
   canMove:()=>!closed&&liftAccess('player')&&combat.movementSpeed(state.player)>0&&!state.creatureTurns?.surprised?.includes('player')&&
    (!state.creatureTurns||!motion?.enabled(state)||motion.own(state)&&motion.budget(state).left>1e-7),occupied:blocks,
   canReact:id=>!closed&&bestiary.canReact(state,id),
   endEncounter:()=>commitCreature(bestiary.endEncounter(state,{id:sessionId+':end-encounter:'+(++sequence),revision:state.revision})),
   spendReaction:(actorId,id)=>commitCreature(bestiary.spendReaction(state,{actorId,id:id||sessionId+':reaction:'+(++sequence),revision:state.revision})),
   addCreature:(monsterId,id)=>commitCreature(bestiary.add(state,monsterId,id)),
   observeCreature:(monsterId,notes)=>commitCreature(bestiary.recordObservation(state,monsterId,{notes})),rollSave:(id,dc,options)=>rollTest('save',id,dc,options),
   rollSkill:(id,dc,options)=>requestTest('skill',id,dc,options),
   doorCheck,doorSpec:door=>globalThis.FHDndDoors?.spec(door)??null,
   // Sin poder actuar (0 PG o incapacitado) no se usan puertas, cerraduras ni muebles con cerradura.
   canInteract:()=>!closed&&(globalThis.FHDndDoors||globalThis.FHDndLocks)?.actionState?.(state)!=='cannot-act',
   cannotActText:()=>(globalThis.FHDndDoors||globalThis.FHDndLocks)?.TEXT?.cannotAct||'',
   lockCheck,chooseLock,trainedTool:id=>!closed&&sheet.trainedTool(state.player,id),
   toggleStats(){if(closed)return false;statsVisible=!statsVisible;updateOverhead();return statsVisible;},
   getStatus:()=>Object.freeze({connected:!closed,closed,rulesetId:'dnd',characterId:playerId,statsVisible:!closed&&statsVisible}),
   close(){if(closed)return;closed=true;table?.close();closeFeyPicker?.();participantMap?.clear?.();session.close();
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
