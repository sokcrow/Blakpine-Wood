/* Efectos temporales serializables. La fase se refiere al turno del lanzador. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndSpellEffects=api;})(globalThis,function(){
 'use strict';const kinds=['speed-reduction','no-healing','no-reactions','next-attack-advantage','undead-disadvantage','next-attack-disadvantage','next-weapon-disadvantage','next-save-penalty','weapon-resistance'];
 const entries=a=>Array.isArray(a?.spellEffects)?a.spellEffects:[];
 const has=(a,kind)=>entries(a).some(e=>e.kind===kind);
 function apply(state,targetId,{kind,spellId,owner,actionId,now,phase='start',amount=0,turn='owner'}){
  const target=targetId==='player'?state.player:state.actors[targetId],t=state.creatureTurns;
  if(!target||!kinds.includes(kind)||!Number.isFinite(now)||!['start','end'].includes(phase)||!['owner','target'].includes(turn))throw Error('DND_SPELL_EFFECT');
  const turnActor=turn==='target'?targetId:owner,at=t?.order.indexOf(turnActor),untilRound=t&&at>=0?t.round+(at<=t.at?1:0):null;
  // No se acumulan varias copias del mismo conjuro sobre una criatura.
  target.spellEffects=[...entries(target).filter(e=>e.spellId!==spellId||e.kind!==kind),{version:1,kind,spellId,owner,actionId,expires:now+.1,phase,untilRound,amount,...(turn==='target'?{turnActor}: {})}];
 }
 function consumeKinds(target,kinds){
  const old=entries(target),used=old.filter(e=>kinds.includes(e.kind));
  if(used.length){target.spellEffects=old.filter(e=>!kinds.includes(e.kind));if(!target.spellEffects.length)delete target.spellEffects;}
  return used;
 }
 const consumeAttack=target=>consumeKinds(target,['next-attack-advantage']).length>0;
 const attackKinds=kind=>kind==='spell'?['next-attack-disadvantage']:['next-attack-disadvantage','next-weapon-disadvantage'];
 const attackDisadvantage=(actor,kind='weapon')=>entries(actor).some(e=>attackKinds(kind).includes(e.kind));
 const consumeAttackPenalty=(actor,kind='weapon')=>consumeKinds(actor,attackKinds(kind)).length>0;
 function consumeSavePenalty(actor,roll){const used=consumeKinds(actor,['next-save-penalty']);return used.length?roll(Math.max(...used.map(e=>e.amount))):0;}
 function expire(state,{now=null,actorId=null,phase=null,round=null}={}){
  let changed=false;
  for(const a of [state.player,...Object.values(state.actors)]){
   const old=entries(a);if(!old.length)continue;
   const next=old.filter(e=>{
    if(e.owner!=='player'&&!Object.hasOwn(state.actors,e.owner))return false;
    if(Number.isFinite(now)&&(!state.creatureTurns||e.untilRound===null)&&now+1e-8>=e.expires)return false;
    return !(actorId===(e.turnActor??e.owner)&&phase===e.phase&&(e.untilRound===null||Number.isFinite(round)&&round>=e.untilRound));
   });
   if(next.length!==old.length){changed=true;if(next.length)a.spellEffects=next;else delete a.spellEffects;}
  }
  return changed;
 }
 function validConcentration(c){
  if(c?.survey!==undefined&&(!c.survey||!Number.isFinite(c.survey.starts)||c.survey.targetId!==undefined&&(typeof c.survey.targetId!=='string'||!c.survey.targetId)))return false;
  if(c?.borrowTarget!==undefined&&(c.spellId!=='beast-sense'||typeof c.borrowTarget!=='string'||!c.borrowTarget))return false;
  if(c?.lastTeleportAt!==undefined&&(c.spellId!=='xge-paso-lejano'||!Number.isFinite(c.lastTeleportAt)))return false;
  if(c?.socialTarget!==undefined&&(typeof c.socialTarget!=='string'||!c.socialTarget))return false;
  if(c?.dragon===undefined)return true;
  const d=c.dragon,p=d?.point;
  return c.spellId==='xge-dragon-ilusorio'&&Number.isFinite(c.expires)&&p&&Number.isSafeInteger(p.floor)&&p.floor>=0&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&(p.y===undefined||Number.isFinite(p.y))&&['acid','cold','fire','lightning','necrotic','poison'].includes(d.type)&&Number.isSafeInteger(d.dc)&&d.dc>=1&&d.dc<=100&&(d.lastUsedAt===undefined||Number.isFinite(d.lastUsedAt))&&Array.isArray(d.disbelieved)&&d.disbelieved.length<=501&&d.disbelieved.every(id=>typeof id==='string'&&id.length>0&&id.length<=160);
 }
 function validScheduledStatus(e){const num=v=>Number.isFinite(v)&&v>=0,ability=v=>['str','dex','con','int','wis','cha'].includes(v),type=v=>['acid','cold','fire','lightning','thunder'].includes(v);if(e.singleTurnChoice!==undefined&&(typeof e.singleTurnChoice!=='boolean'||e.choiceRound!==null&&(!Number.isSafeInteger(e.choiceRound)||e.choiceRound<1)))return false;if(e.periodicSave!==undefined){const p=e.periodicSave;if(!p||!ability(p.ability)||!Number.isFinite(p.minutes)||p.minutes<=0||!num(p.nextAt)||!Number.isSafeInteger(e.dc)||e.dc<1||e.dc>100)return false;}if(e.elementalBane!==undefined){const b=e.elementalBane;if(!b||!type(b.type)||b.lastTurn!==null&&(typeof b.lastTurn!=='string'||b.lastTurn.length>100))return false;}if(e.deferredDamage!==undefined){const d=e.deferredDamage;if(!d||d.type!=='acid'||!num(d.at)||d.round!==null&&(!Number.isSafeInteger(d.round)||d.round<1)||typeof d.formula!=='string'||!/^\d+d\d+$/.test(d.formula))return false;const m=/^(\d+)d(\d+)$/.exec(d.formula);if(+m[1]<1||+m[1]>100||+m[2]<2||+m[2]>100)return false;}if(e.escapeSave!==undefined&&!ability(e.escapeSave))return false;return true;}
 function validSceneTasks(state){
  const rows=state?.sceneMagic??[];
  if(!Array.isArray(rows))return false;
  const modes={'magic-jar':'arcana',wish:'arcana','counterspell':'arcana','silvery-barbs':'arcana','xge-encarcelar-alma':'arcana','clone':'arcana','contingency':'arcana','astral-projection':'arcana','imprisonment':'arcana','simulacrum':'arcana','dream-of-the-blue-veil':'arcana','prismatic-wall':'arcana','booming-blade':'advanced','green-flame-blade':'advanced','lightning-arrow':'advanced','swift-quiver':'advanced','xge-aliento-de-dragon':'advanced','delayed-blast-fireball':'advanced','xge-ceremonia':'advanced','xge-huesos-de-la-tierra':'advanced','xge-fortaleza-imponente':'advanced','antipathy-sympathy':'advanced',teleport:'transit','teleportation-circle':'transit','word-of-recall':'transit','transport-via-plants':'transit','tree-stride':'transit','arcane-gate':'transit',gate:'transit','plane-shift':'transit',demiplane:'transit','magnificent-mansion':'transit',fly:'journey','feather-fall':'journey','wind-walk':'journey',blink:'journey',etherealness:'journey','meld-into-stone':'journey',maze:'journey','reverse-gravity':'journey','time-stop':'journey','animal-messenger':'messenger','detect-thoughts':'thoughts',dream:'dream','encode-thoughts':'strand','modify-memory':'memory','find-the-path':'path','instant-summons':'summons','secret-chest':'chest',passwall:'passage','rope-trick':'pocket'},actors={player:state?.player,...state?.actors};
  const text=v=>typeof v==='string'&&v.length>0&&v.length<=2000,point=p=>p&&Number.isSafeInteger(p.floor)&&p.floor>=0&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&(p.y===undefined||Number.isFinite(p.y)),ids=v=>Array.isArray(v)&&v.length<=100&&new Set(v).size===v.length&&v.every(id=>typeof id==='string'&&Object.hasOwn(actors,id)&&actors[id]),num=v=>Number.isFinite(v)&&v>=0;
  const plane=v=>typeof v==='string'&&v.trim().length>0&&v.length<=200;
  if(state?.transitRooms!==undefined&&(!Array.isArray(state.transitRooms)||state.transitRooms.length>100||new Set(state.transitRooms.map(r=>r?.id)).size!==state.transitRooms.length||state.transitRooms.some(r=>!r||!plane(r.id)||!text(r.owner)||!text(r.name)||!point(r.point)||!['room','mansion'].includes(r.kind)||r.kind==='room'&&r.sizeFt!==30||r.kind==='mansion'&&(r.cubes!==50||r.cubeFt!==10||!Number.isSafeInteger(r.meals)||r.meals<0||r.meals>100||r.servants!==100))))return false;
  const taskRows=rows.filter(e=>e?.taskEffect);if(taskRows.length>100||new Set(taskRows.map(e=>e.id)).size!==taskRows.length)return false;
  for(const e of rows){
   const t=e?.taskEffect;if(!t)continue;
   if(!text(e.id)||!point(e.point)||modes[e.name]!==t.mode||!Object.hasOwn(actors,t.owner)||!actors[t.owner]||!num(t.starts)||typeof t.concentrating!=='boolean'||!Number.isSafeInteger(t.dc)||t.dc<1||t.dc>100||(e.expires!==null&&(!num(e.expires)||e.expires<t.starts))||!Number.isSafeInteger(e.level)||e.level<0||e.level>9)return false;
   if(['messenger','thoughts','memory','dream'].includes(t.mode)&&!actors[t.targetId])return false;
   if(['summons','chest','passage','pocket'].includes(t.mode)&&!rows.some(p=>'prop:'+p.id===t.anchor))return false;
   if(t.mode==='messenger'&&(!text(t.message)||t.message.trim().split(/\s+/).length>25||!text(t.destination)||!text(t.recipient)||!num(t.arrivalAt)||typeof t.delivered!=='boolean'))return false;
   if(t.mode==='thoughts'&&(!ids(t.detected)||!ids(t.speakers)||!text(t.description)||typeof t.probing!=='boolean'))return false;
   if(t.mode==='memory'&&(!text(t.description)||!num(t.completes)||t.completes!==t.starts+1||!num(t.memoryAgeMinutes)||!num(t.memoryLengthMinutes)||t.memoryLengthMinutes<=0||t.memoryLengthMinutes>10))return false;
   if(t.mode==='dream'&&(!actors[t.messengerId]||!text(t.description)||typeof t.contact!=='boolean'||typeof t.nightmare!=='boolean'||typeof t.materialConnection!=='boolean'||t.failed!==undefined&&typeof t.failed!=='boolean'))return false;
   if(t.mode==='strand'&&!text(t.description)||t.mode==='path'&&(!text(t.destination)||!point(t.destinationPoint)))return false;
   if(t.mode==='summons'&&typeof t.gemIntact!=='boolean'||t.mode==='chest'&&(typeof t.hidden!=='boolean'||!Number.isSafeInteger(t.daysChecked)||t.daysChecked<0||!num(t.contentsCubicFt)||t.contentsCubicFt>12))return false;
   if(t.mode==='passage'&&(!point(t.exitPoint)||!num(t.depthFt)||t.depthFt<=0||t.depthFt>20||!num(t.widthFt)||t.widthFt<=0||t.widthFt>5||!num(t.heightFt)||t.heightFt<=0||t.heightFt>8))return false;
   if(t.mode==='arcana'){
    const kinds={'magic-jar':'jar',wish:'wish',counterspell:'counter','silvery-barbs':'barbs','xge-encarcelar-alma':'cage',clone:'clone',contingency:'contingency','astral-projection':'astral',imprisonment:'prison',simulacrum:'simulacrum','dream-of-the-blue-veil':'veil','prismatic-wall':'prism'},d=t.data;
    if(t.kind!==kinds[e.name]||!plane(t.plane)||!ids(t.members)||!d||typeof d!=='object'||Array.isArray(d))return false;
    if(['jar','cage','clone','contingency','prison'].includes(t.kind)&&!rows.some(p=>'prop:'+p.id===d.anchor))return false;
    if(t.kind==='wish'&&!['object','restore','resistance','immunity','reroll','custom'].includes(d.wishMode))return false;
    if(t.kind==='jar'&&(!['container','host'].includes(d.phase)||!point(d.bodyPoint)||!plane(d.bodyPlane)||!point(d.anchorPoint)||!point(d.soulPoint)||!d.body||!Number.isInteger(d.body.hp)||d.body.hp<0||!Number.isInteger(d.body.armorClass)||d.body.armorClass<1||d.body.armorClass>100||!Number.isInteger(d.body.speedFt)||d.body.speedFt<0||d.body.speedFt>1000||!Number.isInteger(d.body.maxHp)||d.body.maxHp<1||d.body.hp>d.body.maxHp||!d.body.abilities||['str','dex','con','int','wis','cha'].some(k=>!Number.isInteger(d.body.abilities[k])||d.body.abilities[k]<1||d.body.abilities[k]>30)||!Array.isArray(d.body.conditions)||!d.resisted||typeof d.resisted!=='object'||Array.isArray(d.resisted)||Object.entries(d.resisted).some(([id,v])=>!actors[id]||!num(v))||actors[t.owner].jarBound?.effectId!==e.id||actors[t.owner].jarBound?.phase!==d.phase||d.phase==='host'&&(!actors[d.hostId]||actors[d.hostId].jarDormant!==e.id)))return false;
    if(t.kind==='cage'&&(!Number.isInteger(d.remaining)||d.remaining<1||d.remaining>6||t.members.length!==1||d.sensor!==undefined&&(!point(d.sensor)||!num(d.sensorUntil))))return false;
    if(t.kind==='clone'&&(!num(d.matures)||d.matures!==t.starts+172800||typeof d.younger!=='boolean'||d.willing!==true||t.members.length!==1))return false;
    if(t.kind==='contingency'&&(!text(d.spellId)||!text(d.origin)||!Number.isInteger(d.level)||d.level<1||d.level>5||!text(d.condition)||!d.payload||typeof d.triggered!=='boolean'||typeof d.carried!=='boolean'))return false;
    if(t.kind==='astral'&&(!d.bodies||Array.isArray(d.bodies)||t.members.some(id=>{const b=d.bodies[id];return !b||!point(b.point)||!plane(b.plane)||!Number.isInteger(b.hp)||b.hp<0||b.hp>100000||!Array.isArray(b.conditions);})||Object.keys(d.bodies).some(id=>!t.members.includes(id))))return false;
    if(t.kind==='veil'&&(!point(d.destination)||!plane(d.destinationPlane)||d.readyAt!==t.starts+360||!d.initialHp||t.members.some(id=>!Number.isInteger(d.initialHp[id])||d.initialHp[id]<1)||d.pending!==undefined&&typeof d.pending!=='boolean'))return false;
    if(t.kind==='prison'&&(!['burial','chains','hedge','gem','slumber'].includes(d.form)||!point(d.origin)||!plane(d.originPlane)||!text(d.condition)||!Number.isInteger(d.hitDice)||d.hitDice<1||d.hitDice>100||t.members.length!==1||actors[t.members[0]].arcanaSeal!==e.id||actors[t.members[0]].arcanaIsolated!==!['chains','slumber'].includes(d.form)))return false;
    if(t.kind==='simulacrum'&&(!actors[d.copyId]||actors[d.copyId].simulacrum?.actionId!==e.id||t.members.length!==1||t.members[0]!==d.copyId))return false;
    if(t.kind==='prism'&&(!['wall','sphere'].includes(d.shape)||!point(d.direction)||!num(d.sizeFt)||d.sizeFt<=0||d.sizeFt>(d.shape==='wall'?90:30)||!num(d.heightFt)||d.heightFt<=0||d.heightFt>30||!Array.isArray(d.layers)||d.layers.length!==7||d.layers.some(v=>typeof v!=='boolean')||!Array.isArray(d.damage)||d.damage.length!==7||d.damage.some(v=>!num(v))||!ids(d.allowed)||!d.seen))return false;
   }
   if(t.mode==='advanced'){
    const kinds={'booming-blade':'booming','green-flame-blade':'green','lightning-arrow':'arrow','swift-quiver':'quiver','xge-aliento-de-dragon':'breath','delayed-blast-fireball':'bead','xge-ceremonia':'ceremony','xge-huesos-de-la-tierra':'pillars','xge-fortaleza-imponente':'fortress','antipathy-sympathy':'affinity'},d=t.data;
    if(t.kind!==kinds[e.name]||!plane(t.plane)||!ids(t.members)||!d||typeof d!=='object'||Array.isArray(d))return false;
    if(['booming','green','arrow','quiver'].includes(t.kind)&&(!text(t.weaponId)||!actors[t.owner].attacks?.some(w=>w.id===t.weaponId)))return false;
    if(t.kind==='booming'&&(!point(d.origin)||!num(d.feet)||!Number.isInteger(d.dice)||d.dice<1||d.dice>4||d.untilRound!==null&&(!Number.isInteger(d.untilRound)||d.untilRound<1)))return false;
    if(t.kind==='breath'&&(t.members.length!==1||!['acid','cold','fire','lightning','poison'].includes(d.type)))return false;
    if(t.kind==='bead'&&(!Number.isInteger(d.dice)||d.dice<12||d.dice>14||!Number.isInteger(d.charges)||d.charges<0||d.charges>30||!num(d.clock)))return false;
    if(t.kind==='pillars'&&(!Array.isArray(d.pillars)||!d.pillars.length||d.pillars.length>12||d.pillars.some(p=>!point(p.point)||!num(p.heightFt)||p.heightFt<=0||p.heightFt>30||!Number.isInteger(p.hp)||p.hp<0||p.hp>30||p.ac!==5||typeof p.rubble!=='boolean'||typeof p.pin!=='boolean'||!ids(p.occupants)||p.cleared!==undefined&&typeof p.cleared!=='boolean')))return false;
    if(t.kind==='fortress'&&(!Number.isInteger(d.meals)||d.meals<0||d.meals>100||d.servants!==100||d.widthFt!==120||d.wallsFt!==20||d.towersFt!==30||!Number.isInteger(d.casts)||d.casts<1||!num(d.lastCast)||!num(d.firstCast)||d.firstCast>d.lastCast||!Number.isInteger(d.mealDay)||d.mealDay<0))return false;
    if(t.kind==='ceremony'&&(!['atonement','water','age','dedication','funeral','wedding'].includes(d.ceremony)||d.ceremony==='water'&&!rows.some(p=>'prop:'+p.id===d.anchor)))return false;
    if(t.kind==='affinity'&&(!['antipathy','sympathy'].includes(d.affinity)||!text(d.creatureKind)||!num(d.cubeFt)||d.cubeFt<=0||d.cubeFt>200||!d.records||typeof d.records!=='object'||Array.isArray(d.records)||Object.entries(d.records).some(([id,r])=>!actors[id]||!r||typeof r.affected!=='boolean'||!num(r.immuneUntil)||!num(r.nextSave))))return false;
   }
   if(t.mode==='transit'){
    const kinds={teleport:'teleport','teleportation-circle':'circle','word-of-recall':'recall','transport-via-plants':'plants','tree-stride':'stride','arcane-gate':'arcane',gate:'gate','plane-shift':'shift',demiplane:'room','magnificent-mansion':'mansion'};
    if(t.kind!==kinds[e.name]||!Array.isArray(t.points)||t.points.length<1||t.points.length>2||!t.points.every(point)||!Array.isArray(t.planes)||t.planes.length!==t.points.length||!t.planes.every(plane)||typeof t.open!=='boolean'||!ids(t.allowed))return false;
    if(t.pending!==undefined&&t.pending!==true||t.pending&&(!Array.isArray(t.members)||t.members.length>9||new Set(t.members).size!==t.members.length||t.members.some(id=>!Object.hasOwn(actors,id)&&!rows.some(p=>'prop:'+p.id===id))||!point(t.destination)||!plane(t.destinationPlane)||e.expires!==null))return false;
    if(!t.pending&&t.kind!=='stride'&&t.points.length!==2)return false;
    if(t.anchors!==undefined&&(!Array.isArray(t.anchors)||t.anchors.length!==2||t.anchors.some(id=>!rows.some(p=>'prop:'+p.id===id))))return false;
    if(t.room!==undefined&&(!plane(t.room)||!(state.transitRooms||[]).some(room=>room.id===t.room)))return false;
    if(t.stepKey!==undefined&&typeof t.stepKey!=='string'&&typeof t.stepKey!=='number'||t.facing!==undefined&&(!Number.isInteger(t.facing)||t.facing<0||t.facing>3))return false;
   }
   if(t.mode==='journey'){
    const kinds={fly:'flight','feather-fall':'fall','wind-walk':'cloud',blink:'blink',etherealness:'ethereal','meld-into-stone':'stone',maze:'maze','reverse-gravity':'gravity','time-stop':'time'};
    if(t.kind!==kinds[e.name]||!ids(t.members)||!ids(t.phased)||t.phased.some(id=>!t.members.includes(id)||actors[id].scenePocket!==e.id)||!t.altitudes||!t.origins||!t.forms||!t.changes)return false;
    if(Object.entries(t.altitudes).some(([id,v])=>!t.members.includes(id)||!num(v)||v>100000)||t.members.some(id=>!num(t.altitudes[id])||!point(t.origins[id])||!['body','cloud'].includes(t.forms[id])))return false;
    if(Object.entries(t.changes).some(([id,c])=>!t.members.includes(id)||!c||!['body','cloud'].includes(c.form)||!num(c.until)))return false;
    if(t.kind==='time'&&(!Number.isSafeInteger(t.remaining)||t.remaining<1||t.remaining>5||typeof t.started!=='boolean'||!point(t.origin)||typeof t.observed!=='string'))return false;
    if(t.kind==='stone'&&(!text(t.anchor)||!rows.some(p=>'prop:'+p.id===t.anchor)))return false;
    if(t.kind==='gravity'&&(!t.area||t.area.shape!=='cylinder'||!num(t.area.size)||Math.abs(t.area.size-50*.3048)>1e-8||!num(t.area.height)||Math.abs(t.area.height-100*.3048)>1e-8))return false;
    if(t.returnUntil!==undefined&&!t.members.includes(t.returnUntil))return false;
   }
   if(t.mode==='pocket'&&(!ids(t.members)||t.members.length>8||typeof t.ropeUp!=='boolean'||t.members.some(id=>actors[id].scenePocket!==e.id)))return false;
  }
  for(const [id,a]of Object.entries(actors)){
   if(Object.values(a?.warlockEffects||{}).some(e=>!validScheduledStatus(e)))return false;
   if(a?.reactionRetreat!==undefined&&(!a.reactionRetreat||!Number.isFinite(a.reactionRetreat.remaining)||a.reactionRetreat.remaining<0||a.reactionRetreat.remaining>1000))return false;
   if(Object.values(a?.warlockEffects||{}).some(e=>e.spellImmunities!==undefined&&(!Array.isArray(e.spellImmunities)||e.spellImmunities.length>20||e.spellImmunities.some(v=>!text(v)))))return false;
   if(a?.wishLost!==undefined&&typeof a.wishLost!=='boolean'||a?.pendingWish!==undefined&&(!text(a.pendingWish.spellId)||!Number.isInteger(a.pendingWish.level)||a.pendingWish.level<0||a.pendingWish.level>8||!num(a.pendingWish.at))||a?.wishFatigue!==undefined&&(!a.wishFatigue||typeof a.wishFatigue.spellDamage!=='boolean'||!num(a.wishFatigue.lastLightDay)||a.wishFatigue.until!==undefined&&!num(a.wishFatigue.until)))return false;
   if(a?.jarBound!==undefined&&!rows.some(e=>e.id===a.jarBound.effectId&&e.taskEffect?.kind==='jar'&&e.taskEffect.owner===id&&e.taskEffect.data.phase===a.jarBound.phase)||a?.jarDormant!==undefined&&!rows.some(e=>e.id===a.jarDormant&&e.taskEffect?.kind==='jar'&&e.taskEffect.data.hostId===id))return false;

   if(a?.arcanaIsolated!==undefined&&(typeof a.arcanaIsolated!=='boolean'||!a.arcanaSeal)||a?.arcanaSeal!==undefined&&!rows.some(e=>e.id===a.arcanaSeal&&e.taskEffect?.kind==='prison'&&e.taskEffect.members.includes(id))||a?.imprisonmentImmunity!==undefined&&(!Array.isArray(a.imprisonmentImmunity)||a.imprisonmentImmunity.length>100||a.imprisonmentImmunity.some(id=>typeof id!=='string'))||a?.cloneRebirth!==undefined&&(!text(a.cloneRebirth.actionId)||typeof a.cloneRebirth.younger!=='boolean')||a?.simulacrum!==undefined&&(!text(a.simulacrum.owner)||!text(a.simulacrum.actionId)||!text(a.simulacrum.original)))return false;
   if(a?.ceremonyHistory!==undefined&&(!Array.isArray(a.ceremonyHistory)||a.ceremonyHistory.some(k=>!['age','dedication'].includes(k)))||a?.corpseWardUntil!==undefined&&!num(a.corpseWardUntil)||a?.alignmentRestored!==undefined&&typeof a.alignmentRestored!=='boolean')return false;
   if(a?.scenePlane!==undefined&&!plane(a.scenePlane)||a?.recallSanctuary!==undefined&&(!point(a.recallSanctuary?.point)||!plane(a.recallSanctuary?.plane))||a?.transitReturn!==undefined&&(!point(a.transitReturn?.point)||!plane(a.transitReturn?.plane)||typeof a.transitReturn?.ready!=='boolean'))return false;
   if(a?.safeDescent!==undefined&&(!num(a.safeDescent?.feet)||!num(a.safeDescent?.until)))return false;
   if(a?.reincarnation!==undefined&&(!a.reincarnation||!text(a.reincarnation.speciesId)||typeof a.reincarnation.subraceId!=='string'&&a.reincarnation.subraceId!==null||!a.reincarnation.race))return false;
   if(a?.scenePocket!==undefined&&!rows.some(e=>e.id===a.scenePocket&&(e.taskEffect?.mode==='pocket'&&e.taskEffect.members.includes(id)||e.taskEffect?.mode==='journey'&&e.taskEffect.phased.includes(id))))return false;
   if(a?.sceneTaskAt!==undefined&&!num(a.sceneTaskAt)||a?.nightmareRest!==undefined&&typeof a.nightmareRest!=='boolean')return false;
   if(a?.alteredMemories!==undefined&&(!Array.isArray(a.alteredMemories)||a.alteredMemories.length>50||a.alteredMemories.some(m=>!text(m.description)||!num(m.ageMinutes)||!num(m.lengthMinutes)||m.lengthMinutes>10||!text(m.owner))))return false;
  }return true;
 }
 function valid(value){return value===undefined||Array.isArray(value)&&value.length<=100&&value.every(e=>e&&e.version===1&&kinds.includes(e.kind)&&typeof e.owner==='string'&&typeof e.spellId==='string'&&typeof e.actionId==='string'&&(e.turnActor===undefined||typeof e.turnActor==='string'&&e.turnActor.length>0)&&Number.isFinite(e.expires)&&['start','end'].includes(e.phase)&&(e.untilRound===null||Number.isSafeInteger(e.untilRound)&&e.untilRound>=1)&&Number.isFinite(e.amount)&&e.amount>=0&&e.amount<=100&&(e.kind!=='next-save-penalty'||Number.isSafeInteger(e.amount)&&e.amount>=2));}
 function undeadDisadvantage(actor,target){const id=target?.mapParticipant?.instanceId||(target?.classId?'player':null);return actor?.creatureType==='undead'&&entries(actor).some(e=>e.kind==='undead-disadvantage'&&e.owner===id);}
 // El registro antiguo de Perdición sigue siendo compatible con las partidas guardadas.
 function rollModifiers(actor,scope='attack'){
  return Object.entries(actor?.warlockEffects||{}).flatMap(([id,e])=>{
   const rule=e.rollModifier??(id==='bane'?{sides:4,sign:-1}:null);
   return rule&&(rule.scopes||['attack','save','concentration']).includes(scope)&&Number.isSafeInteger(rule.sides)&&rule.sides>=2&&rule.sides<=100&&[-1,1].includes(rule.sign)?[rule]:[];
  });
 }
 function rollModifier(actor,roll,scope='attack'){const rules=rollModifiers(actor,scope);const total=rules.reduce((sum,r)=>sum+r.sign*roll(r.sides),0)-(actor?.revivalPenalty||0);for(const [id,e]of Object.entries(actor?.warlockEffects||{}))if(e.rollModifier?.once&&rules.includes(e.rollModifier))removeStatus(actor,id);return total;}
 function modifierBounds(actor){
  return rollModifiers(actor).reduce((v,r)=>({min:v.min+(r.sign===1?1:-r.sides),max:v.max+(r.sign===1?r.sides:-1)}),{min:-(actor?.revivalPenalty||0),max:-(actor?.revivalPenalty||0)});
 }
 const resistanceSuppressed=(actor,type)=>Object.values(actor?.warlockEffects||{}).some(e=>e.suppressedResistances?.includes(type));
 const armorBonus=actor=>Object.values(actor?.warlockEffects||{}).reduce((total,e)=>total+(Number.isFinite(e.armorBonus)?e.armorBonus:0),0);
 const resistance=(actor,type,{magical=false,attack=false}={})=>Object.values(actor?.warlockEffects||{}).some(e=>e.resistances?.includes(type)||!magical&&(e.nonmagicalResistances?.includes(type)||attack&&e.nonmagicalAttackResistances?.includes(type))||Array.isArray(e.resistAllExcept)&&!e.resistAllExcept.includes(type));
 const immunity=(actor,type)=>Object.values(actor?.warlockEffects||{}).some(e=>e.immunities?.includes(type));
 const wardedAgainst=(actor,source)=>Object.values(actor?.warlockEffects||{}).some(e=>e.wardedTypes?.includes(source?.creatureType));
 const conditionImmune=(actor,condition,source)=>actor?.conditionImmunities?.includes(condition)===true||Object.values(actor?.warlockEffects||{}).some(e=>e.conditionImmunities?.includes(condition)||e.wardedTypes?.includes(source?.creatureType)&&e.wardedConditions?.includes(condition));
 const checkFloor=(actor,ability,roll)=>Math.max(roll,...Object.values(actor?.warlockEffects||{}).filter(e=>e.checkFloor?.ability===ability).map(e=>e.checkFloor.minimum));
 const fearOwners=actor=>Object.values(actor?.warlockEffects||{}).some(e=>e.suppressConditions?.includes('frightened'))?[]:Object.values(actor?.warlockEffects||{}).filter(e=>statusConditions(e).includes('frightened')).map(e=>e.owner);
 const fearedSource=(actor,sourceId)=>fearOwners(actor).includes(sourceId);
 const checkAdvantage=(actor,ability)=>Object.values(actor?.warlockEffects||{}).some(e=>e.checkAdvantage?.includes(ability));
 const saveDisadvantage=(actor,ability)=>Object.values(actor?.warlockEffects||{}).some(e=>e.saveDisadvantage?.includes(ability));
 const travelSpeed=actor=>{const speeds=Object.values(actor?.warlockEffects||{}).filter(e=>e.flying&&Number.isFinite(e.flightSpeed)&&e.flightSpeed>0).map(e=>e.flightSpeed);return speeds.length?Math.max(...speeds):null;};
 const speedBonus=actor=>Object.values(actor?.warlockEffects||{}).reduce((n,e)=>n+(Number.isFinite(e.speedBonus)?e.speedBonus:0),0);
 const attackDisadvantageAbility=(actor,ability)=>Object.values(actor?.warlockEffects||{}).some(e=>e.attackDisadvantageAbilities?.includes(ability));
 const attackAdvantageAbility=(actor,ability)=>Object.values(actor?.warlockEffects||{}).some(e=>e.attackAdvantageAbilities?.includes(ability));
 const duelDisadvantage=(actor,targetId)=>typeof targetId==='string'&&Object.values(actor?.warlockEffects||{}).some(e=>e.duelDisadvantage&&e.owner!==targetId);
 function selectHpPool(targets,budget,eligible=()=>true){const selected=[];for(const {id,actor}of targets.filter(t=>t.actor?.hp>0&&eligible(t.actor,t.id)).sort((a,b)=>a.actor.hp-b.actor.hp)){if(actor.hp>budget)break;selected.push(id);budget-=actor.hp;}return selected;}
 const speedMultiplier=actor=>Math.max(1,...Object.values(actor?.warlockEffects||{}).map(e=>Number.isFinite(e.speedMultiplier)?e.speedMultiplier:1))*(Object.values(actor?.warlockEffects||{}).some(e=>e.halfSpeed)?0.5:1);
 function attackRiderSources(actor,target,actorId,{weapon=false,melee=false,distanceFt=Infinity,now,weaponId=null,ownerAt=null}={},catalog){const valid=(e,id,marked)=>{const rule=catalog[id]?.attack_rider;if(!rule||!!(rule.scope==='marked')!==marked||(rule.scope!=='granted'&&e.owner!==actorId)||rule.boundWeapon&&(!weaponId||e.boundWeaponId!==weaponId)||e.riderSpent||Number.isFinite(now)&&Number.isFinite(e.expires)&&now>=e.expires||e.concentrating&&(rule.scope==='granted'?(ownerAt?ownerAt(e.owner):e.owner===actorId?actor:null):actor)?.spellcasting?.concentration?.actionId!==e.actionId||rule.weapon&&!weapon||rule.melee&&!melee||rule.ranged&&melee||Number.isFinite(rule.withinFt)&&distanceFt>rule.withinFt)return false;return true;};return [...Object.entries(actor?.warlockEffects||{}).filter(([id,e])=>valid(e,id,false)).map(([id,e])=>({id,e,marked:false})),...Object.entries(target?.warlockEffects||{}).filter(([id,e])=>valid(e,id,true)).map(([id,e])=>({id,e,marked:true}))];}
 const darkvisionFt=actor=>Math.max(actor?.senses?.darkvisionFt||0,...Object.values(actor?.warlockEffects||{}).map(e=>e.darkvisionFt||0));
 const targetedAdvantage=(actor,target)=>{const e=Object.values(target?.warlockEffects||{}).find(e=>e.nextTurnAttackAdvantage&&e.attackReady&&!e.attackUsed&&actor?.spellcasting?.concentration?.actionId===e.actionId);return !!e;};
 function consumeTargetedAdvantage(actor,target){const entry=Object.entries(target?.warlockEffects||{}).find(([,e])=>e.nextTurnAttackAdvantage&&e.attackReady&&!e.attackUsed&&actor?.spellcasting?.concentration?.actionId===e.actionId);if(!entry)return false;removeStatus(target,entry[0]);actor.spellcasting.concentration=null;return true;}
 function readyTargetedAdvantage(state,id){const source=id==='player'?state.player:state.actors[id];for(const a of [state.player,...Object.values(state.actors)])for(const e of Object.values(a.warlockEffects||{}))if(e.nextTurnAttackAdvantage&&e.owner===id&&source?.spellcasting?.concentration?.actionId===e.actionId)e.attackReady=true;}
 function allocateHealing(targets,total,shares=null){
  if(shares!==null){if(!Array.isArray(shares)||shares.length!==targets.length||shares.some((n,i)=>!Number.isSafeInteger(n)||n<0||n>Math.max(0,targets[i].maxHp-targets[i].hp))||shares.reduce((n,x)=>n+x,0)>total)throw Error('DND_SPELL_ALLOCATION');return [...shares];}
  let left=total;return targets.map(a=>{const amount=Math.min(left,Math.max(0,a.maxHp-a.hp));left-=amount;return amount;});
 }
 const skillProficiency=(actor,skill)=>Object.values(actor?.warlockEffects||{}).some(e=>e.skillProficiency===skill);
 const skillDisadvantage=(actor,skill,subjectId)=>Object.values(actor?.warlockEffects||{}).some(e=>e.skillDisadvantage?.includes(skill)&&(!e.skillDisadvantageExceptOwner||subjectId!==e.owner));
 const truesightFt=actor=>Math.max(0,...Object.values(actor?.warlockEffects||{}).map(e=>e.truesightFt||0));
 function advanceSaveProgress(effect,success){const p=effect.saveProgress;if(!p)return null;const k=success?'successes':'failures';effect.saveCounts={successes:0,failures:0,...effect.saveCounts};effect.saveCounts[k]++;return effect.saveCounts.successes>=p.successes?'end':effect.saveCounts.failures>=p.failures?'transform':'continue';}
 const skillExpertise=(actor,skill)=>actor?.skillProficiencies?.includes(skill)===true&&Object.values(actor?.warlockEffects||{}).some(e=>e.skillExpertise===skill);
 const sizeAllowed=(actor,maxSize)=>{if(!maxSize)return true;const sizes=['tiny','small','medium','large','huge','gargantuan'],size=String(actor?.size??actor?.features?.race?.size??'medium').toLowerCase();return sizes.includes(size)&&sizes.indexOf(size)<=sizes.indexOf(maxSize);};
 const speedCap=actor=>Math.min(Infinity,...Object.values(actor?.warlockEffects||{}).map(e=>Number.isFinite(e.speedCap)?e.speedCap:Infinity));
 const weaponDamageFraction=(actor,ability)=>ability==='str'?Math.min(1,...Object.values(actor?.warlockEffects||{}).map(e=>Number.isFinite(e.strengthWeaponDamageFraction)?e.strengthWeaponDamageFraction:1)):1;
 function refreshTurnTemporaryHp(actor){const amount=Math.max(0,...Object.values(actor?.warlockEffects||{}).map(e=>e.turnTemporaryHp||0));if(amount<=(actor.temporaryHp||0))return false;if(actor.tombOfLevistus)actor.tombOfLevistus.ownsPool=false;delete actor.invocationEffects?.['false-life'];actor.temporaryHp=amount;return true;}
 const saveAdvantage=(actor,ability)=>Object.values(actor?.warlockEffects||{}).some(e=>e.saveAdvantage?.includes(ability));
 function statusConditions(effect){return effect.conditions??(effect.condition?[effect.condition]:[]);}
 function applyAbilityOverrides(actor,e,overrides){e.originalAbilities={};for(const [key,value]of Object.entries(overrides)){if(!Number.isSafeInteger(actor.abilities?.[key])||!Number.isSafeInteger(value)||value<1||value>30)continue;e.originalAbilities[key]=actor.abilities[key];actor.abilities[key]=value;}}
 function decoyPlan(target,face,now){
  if(!Number.isSafeInteger(face)||face<1||face>20)return null;
  for(const [id,e]of Object.entries(target?.warlockEffects||{})){
   const d=e.decoys;if(!d||!Number.isSafeInteger(d.remaining)||d.remaining<1||d.remaining>3||Number.isFinite(now)&&e.expires<=now)continue;
   const threshold=d.thresholds?.[d.remaining];if(!Number.isSafeInteger(threshold)||face<threshold)continue;
   return {id,actionId:e.actionId,remaining:d.remaining,ac:d.armorBase+Math.floor(((target.abilities?.dex??10)-10)/2)};
  }return null;
 }
 function decoyResult(plan,roll,bonus){return plan?{...plan,destroyed:roll===20||roll!==1&&roll+bonus>=plan.ac}:null;}
 function consumeDecoy(target,result){
  const e=target?.warlockEffects?.[result?.id];if(!e||e.actionId!==result.actionId||e.decoys?.remaining!==result.remaining||!result.destroyed)return false;
  if(--e.decoys.remaining===0)removeStatus(target,result.id);return true;
 }
 function removeStatus(actor,id){
  const effect=actor.warlockEffects?.[id];if(!effect)return false;
  if(effect.previousRelation&&actor.mapParticipant?.relation==='neutral')actor.mapParticipant.relation=effect.previousRelation;
  if(effect.suppressedConditions){for(const c of effect.suppressedConditions){const sources=effect.suppressedSources?.[c]||[];if(!sources.length||sources.some(key=>actor.warlockEffects?.[key]&&statusConditions(actor.warlockEffects[key]).includes(c)))actor.conditions=[...new Set([...(actor.conditions||[]),c])];}}
  if(effect.hostileOnEnd){if(effect.owner==='player'&&actor.mapParticipant)actor.mapParticipant.relation='hostile';actor.socialHostility={owner:effect.owner,spellId:id};}
  for(const condition of statusConditions(effect)){
   if(effect.hadConditions?.includes(condition)||!effect.conditions&&effect.hadCondition)continue;
   const other=Object.entries(actor.warlockEffects||{}).find(([key,e])=>key!==id&&statusConditions(e).includes(condition));
   if(other){if(other[1].conditions)other[1].hadConditions=(other[1].hadConditions||[]).filter(c=>c!==condition);else other[1].hadCondition=false;}
   else actor.conditions=(actor.conditions||[]).filter(c=>c!==condition);
  }
  if(Number.isFinite(effect.maxHpBoost)&&effect.maxHpBoost>0){actor.maxHp=Math.max(1,actor.maxHp-effect.maxHpBoost);actor.hp=Math.max(0,Math.min(actor.maxHp,actor.hp-(effect.maxHpClampOnly?0:effect.maxHpBoost)));}
  if(Number.isFinite(effect.maxHpReduction)&&effect.maxHpReduction>0)actor.maxHp+=effect.maxHpReduction;
  if(effect.originalAbilities)for(const [key,value]of Object.entries(effect.originalAbilities))actor.abilities[key]=value;
  if(effect.sizeShift){if(effect.originalSize===null)delete actor.size;else actor.size=effect.originalSize;}
  if(effect.generatedAttackId){const attackId=effect.generatedAttackId;actor.attacks=actor.attacks.filter(w=>w.id!==attackId);if(Array.isArray(actor.hands))actor.hands=actor.hands.map(w=>w===attackId?null:w);if(actor.activeAttackId===attackId)actor.activeAttackId=actor.attacks.find(w=>w.id===effect.previousAttackId)?.id??actor.attacks[0]?.id;}
  delete actor.warlockEffects[id];return true;
 }
 function onDamage(actor,amount,save,sourceIds=[]){
  if(!amount)return false;let changed=false;
  for(const [id,e] of Object.entries(actor.warlockEffects||{})){
   if(e.endOnDamage||e.endOnSourceDamage&&sourceIds.includes(e.owner)||e.saveOnDamage&&save(e)){removeStatus(actor,id);changed=true;}
  }return changed;
 }
 const charmedBy=(actor,id)=>typeof id==='string'&&!Object.values(actor?.warlockEffects||{}).some(e=>e.suppressConditions?.includes('charmed'))&&Object.values(actor?.warlockEffects||{}).some(e=>e.owner===id&&statusConditions(e).includes('charmed'));
 const maxHpDelta=actor=>Object.values(actor?.warlockEffects||{}).reduce((n,e)=>n+(e.maxHpBoost||0)-(e.maxHpReduction||0),0);
 function damageSources(state,source){
  const entries=[['player',state.player],...Object.entries(state.actors||{})];
  const id=entries.find(([id,a])=>a===source)?.[0]??source?.mapParticipant?.instanceId;
  if(!id)return [];
  const relation=id==='player'?'ally':source?.mapParticipant?.relation;
  return entries.filter(([key,a])=>key===id||relation&&relation!=='neutral'&&(key==='player'?'ally':a.mapParticipant?.relation)===relation).map(([key])=>key);
 }
 const formEntry=actor=>Object.values(actor?.warlockEffects||{}).find(e=>e.original&&e.beast);
 const statusFlag=(actor,flag)=>Object.values(actor?.warlockEffects||{}).some(e=>e[flag]===true);
 function consumeStatusFlag(actor,flag){const id=Object.keys(actor?.warlockEffects||{}).find(key=>actor.warlockEffects[key][flag]===true);return id!==undefined&&removeStatus(actor,id);}
 const jumpMultiplier=actor=>Math.max(1,...Object.values(actor?.warlockEffects||{}).map(e=>e.jumpMultiplier||1),actor?.warlockEffects?.jump?3:1);
 const speedPenalty=a=>Math.max(0,...entries(a).filter(e=>e.kind==='speed-reduction').map(e=>e.amount));
 function push(state,id,origin,feet,world,{toward=false,stopWithinFt=0}={}){
  const from=id==='player'?world.playerPosition():state.actors[id]?.mapParticipant?.position;
  if(!from||!origin||origin.floor!==from.floor||typeof world.canMove!=='function')return null;
  const dx=from.x-origin.x,dz=from.z-origin.z,d=Math.hypot(dx,dz);if(d<1e-7)return null;
  const limit=toward?Math.min(feet,Math.max(0,d/.3048-stopWithinFt)):feet,sign=toward?-1:1;
  for(let distance=limit;distance>=.000001;distance-=.5){
   const to={...from,x:from.x+sign*dx/d*distance*.3048,z:from.z+sign*dz/d*distance*.3048};
   if(world.canMove(from,to,id,state)!==true)continue;
   if(id!=='player')state.actors[id].mapParticipant.position=to;
   return {id,from:{...from},to,feet:distance};
  }
  return null;
 }
 const d20Edge=a=>Object.values(a?.warlockEffects||{}).some(e=>e.nextD20===true);
 function consumeD20Edge(a){for(const [id,e]of Object.entries(a?.warlockEffects||{}))if(e.nextD20)removeStatus(a,id);}
 const spellImmune=(a,id)=>Object.values(a?.warlockEffects||{}).some(e=>e.spellImmunities?.some(v=>v.toLowerCase()===id.toLowerCase()));
 return Object.freeze({spellImmune,d20Edge,consumeD20Edge,validSceneTasks,entries,has,apply,expire,consumeAttack,attackDisadvantage,consumeAttackPenalty,consumeSavePenalty,rollModifier,modifierBounds,resistance,resistanceSuppressed,armorBonus,immunity,wardedAgainst,conditionImmune,checkFloor,fearOwners,fearedSource,saveAdvantage,saveDisadvantage,checkAdvantage,speedCap,travelSpeed,speedBonus,attackDisadvantageAbility,attackAdvantageAbility,duelDisadvantage,selectHpPool,speedMultiplier,skillExpertise,skillProficiency,darkvisionFt,targetedAdvantage,consumeTargetedAdvantage,readyTargetedAdvantage,allocateHealing,attackRiderSources,skillDisadvantage,truesightFt,advanceSaveProgress,sizeAllowed,weaponDamageFraction,refreshTurnTemporaryHp,formEntry,statusFlag,statusConditions,applyAbilityOverrides,decoyPlan,decoyResult,consumeDecoy,removeStatus,onDamage,charmedBy,maxHpDelta,damageSources,jumpMultiplier,consumeStatusFlag,validConcentration,valid,undeadDisadvantage,speedPenalty,push});
});
