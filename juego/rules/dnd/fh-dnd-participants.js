/* Participantes de la partida D&D local, separados del maniquí y de la práctica. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=factory(node?require('./fh-dnd-bestiary'):root.FHDndBestiary,node?require('./fh-dnd-combat'):root.FHDndCombat,node?require('./fh-dnd-sheet'):root.FHDndSheet,node?require('./fh-dnd-content-2014'):root.FHDndContent2014);
 if(node)module.exports=api;else root.FHDndParticipants=api;
})(globalThis,function(E,B,S,D){
 'use strict';
 const relations=Object.freeze({ally:'Aliada',neutral:'Neutral',hostile:'Hostil'});
 const sizes=['tiny','small','medium','large','huge','gargantuan'];
 const has=(p,id)=>p.features?.feats?.some(f=>f.id===id)===true;
 const fail=code=>{throw Error(code);};
 const point=p=>p&&Number.isInteger(p.floor)&&p.floor>=0&&Number.isFinite(p.x)&&Number.isFinite(p.z);
 const pos=p=>({floor:p.floor,x:p.x,z:p.z});
 const distance=(a,b)=>point(a)&&point(b)&&a.floor===b.floor?Math.hypot(a.x-b.x,a.z-b.z)/.3048:Infinity;
 function participant(s,id){
  const a=Object.hasOwn(s.actors,id)?s.actors[id]:null,p=a?.mapParticipant;
  return a&&!a.jarDormant&&!a.arcanaIsolated&&(a.scenePlane??'material')===(s.player.scenePlane??'material')&&p?.version===1&&point(p.position)&&Object.hasOwn(relations,p.relation)?a:null;
 }
 const ids=s=>Object.keys(s.actors).filter(id=>participant(s,id));
 function place(s,{id,species,relation,position},world,{summoning=false}={}){
  if(s.creatureTurns&&!summoning||!point(position)||!Object.hasOwn(relations,relation)||(summoning?ids(s).filter(id=>participant(s,id).hp>0).length:ids(s).length)>=(summoning?64:24)||
   !world?.canOccupy(position)||ids(s).some(k=>{const a=participant(s,k);return a.hp>0&&distance(a.mapParticipant.position,position)<2.5;}))
   fail('DND_PARTICIPANT_PLACEMENT');
  const next=E.add(s,species,id);next.actors[id].mapParticipant={version:1,position:pos(position),relation,instanceId:id};
  return next;
 }
 // Alcance de acciones simples descritas por el SRD traducido; las acciones con
 // efectos secundarios, multiataque y selección a distancia siguen en manos del DM.
 function simpleMelee(actor,refs){
  return E.availableActions(actor).flatMap(a=>{
   const [label,rule]=refs?.[actor.bestiaryId]?.actions?.[a.id]||[];
   const m=rule?.match(/^Ataque con arma cuerpo a cuerpo(?: o a distancia)?: [+-]\d+ a impactar, alcance (\d+(?:,\d+)?) m(?: o \d+\/\d+ m a distancia)?, un objetivo\. Impacto: [^.]+\.$/i);
   if(!m)return [];
   const ft=Number(m[1].replace(',','.'))/.3;
   return Number.isInteger(ft)&&ft>0&&ft<=60?[{id:a.id,label,reach:ft}]:[];
  });
 }
 function start(s,id,{rollInitiative=false,surprise=false,random=Math.random,chooseLuck,allyFortune,chooseManeuver,fliesInRange,now}={}){
  if(s.creatureTurns||!ids(s).some(k=>s.actors[k].hp>0)||s.player.hp<=0||s.player.classId==='unassigned')
   fail('DND_PARTICIPANT_TURNS');
  const riding=riderMount(s),controlled=riding?.mode==='controlled'?riding.id:null;
  let order=['player',...ids(s).filter(k=>s.actors[k].hp>0&&k!==controlled)];
  const basis=rollInitiative?JSON.parse(JSON.stringify(s)):s;
  const initiative=rollInitiative?order.map(id=>{
   const a=id==='player'?basis.player:basis.actors[id],first=B.rollDie(20,random),raw={roll:first,dice:[first]},
    fate=id==='player'?B.ownFortune(a,raw,{choose:chooseLuck,kind:'iniciativa',random}):allyFortune?.(basis,id,raw,false,'iniciativa de aliado')||raw,
    roll=fate.roll,
    modifier=S.modifier(a.abilities.dex),alert=has(a,'alert')?5:0;
   const ambush=id==='player'?B.spendManeuver(a,'ambush',{choose:chooseManeuver,random}):null;
   return {id,roll,modifier,alert,...(ambush?{ambush:ambush.face}:{}),total:roll+modifier+alert+(ambush?.face||0)};
  }).sort((a,b)=>b.total-a.total):null;
  if(initiative){
   order=initiative.map(row=>row.id);
   if(basis.player.bountifulLock&&!s.player.bountifulLock)basis.player.bountifulLock.round=1;
  }
  if(controlled){
   const z=order.indexOf('player');
   order.splice(z+1,0,controlled);
   if(initiative){const pc=initiative[z];initiative.splice(z+1,0,{id:controlled,roll:pc.roll,modifier:pc.modifier,alert:pc.alert,total:pc.total,mountInitiative:true});}
  }
  for(const spiritId of [...order]){const spirit=basis.actors[spiritId]?.spellSpirit??(basis.actors[spiritId]?.simulacrum?{owner:basis.actors[spiritId].simulacrum.owner,initiativeWithOwner:true}:null),owner=spirit?.owner;if(!spirit?.initiativeWithOwner||!order.includes(owner)||owner===spiritId)continue;order.splice(order.indexOf(spiritId),1);const at=order.indexOf(owner);order.splice(at+1,0,spiritId);if(initiative){const row=initiative.find(x=>x.id===owner);initiative.splice(initiative.findIndex(x=>x.id===spiritId),1);initiative.splice(at+1,0,{...row,id:spiritId});}}
  const next=E.turn(basis,{id,actorId:order[0],phase:'start',revision:s.revision},{externalClock:true,initialOrder:order,fliesInRange,random});
  const protectedByAlert=surprise&&has(s.player,'alert')&&!s.player.conditions?.includes('unconscious');
  next.creatureTurns.startedAtRevision=s.revision;
  for(const id of next.creatureTurns.order){
   const a=id==='player'?next.player:next.actors[id],t=a?.tombOfLevistus;
   if(Number.isFinite(t?.endMinute)){delete t.endMinute;t.endRound=next.creatureTurns.round;}
  }
  if(initiative)next.creatureTurns.initiative=initiative;
  // Una reacción de exploración no se recupera al iniciar las rondas de otro actor.
  if(Number.isFinite(now))for(const id of order){
   if(id===order[0])continue;
   const a=id==='player'?next.player:next.actors[id];
   if(Number.isFinite(a.reactionUntil)&&now+1e-8<a.reactionUntil)B.markReaction(next,id,now);
  }
  if(surprise&&!protectedByAlert&&!(typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects)?.statusFlag(next.player,'cannotBeSurprised'))next.creatureTurns.surprised=['player'];
  if(protectedByAlert)next.creatureTurns.alertPreventedSurprise=true;
  return next;
 }
 const canFight=(p)=>!!p&&p.hp>0&&!p.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c));
 const held=s=>s.player.grappleLink&&participant(s,s.player.grappleLink.targetId);
 function drop(s){
  const actor=held(s);if(!actor)return s;
  const targetId=s.player.grappleLink.targetId,player={...s.player},target={...actor};
  delete player.grappleLink;delete target.heldByPlayer;delete target.pinnedByPlayer;
  return {...s,player,actors:{...s.actors,[targetId]:target},revision:s.revision+1};
 }
 function checkLink(s,playerPosition){
  const a=held(s);
  return a&&(!canFight(s.player)||a.hp<=0||distance(playerPosition,a.mapParticipant.position)>5+1e-8)?drop(s):s;
 }
 function sizeOfPlayer(p){
  return p.size||p.features?.race?.size||(p.speciesId==='halfling'||p.speciesId==='gnome'?'small':'medium');
 }
 function check(s,id,point,mode='grab'){
  const a=participant(s,id),t=s.creatureTurns;
  if(!a||!canFight(s.player)||a.hp<=0||a.conditionImmunities?.includes('grappled')||
   distance(point,a.mapParticipant.position)>5+1e-8)return false;
  if(!s.creatureTurns?.active||t.order[t.at]!=='player')return false;
  if(mode==='bonus'){
   if(!has(s.player,'tavern-brawler')||t.tavernTarget!==id||!B.bonusActionAvailable(s,'player'))return false;
  }else if(mode==='martial-grab'){
   if(t.martialHitTarget!==id||!B.superiority(s.player,'grappling-strike').length||!B.bonusActionAvailable(s,'player'))return false;
  }else if(!E.ownActionAvailable(s,'player'))return false;
  if(mode==='pin')return has(s.player,'grappler')&&s.player.grappleLink?.targetId===id&&!a.pinnedByPlayer&&!a.conditionImmunities?.includes('restrained');
  const size=String(a.size??D.monsters[a.bestiaryId]?.size??'medium').toLowerCase(),pSize=sizes.indexOf(sizeOfPlayer(s.player));
  return !held(s)&&pSize>=0&&sizes.indexOf(size)>=0&&sizes.indexOf(size)<=pSize+1;
 }
 function attempt(s,{targetId,position,mode='grab',freeHand,opponentSkill,fearSourceVisible=false,chooseLuck,allyFortune,chooseManeuver,random=Math.random}={}){
  if(!['grab','bonus','pin','martial-grab'].includes(mode)||!check(s,targetId,position,mode)||
   (mode!=='pin'&&freeHand!==true)||!['athletics','acrobatics'].includes(opponentSkill))fail('DND_GRAPPLE_ATTACK');
  const next=JSON.parse(JSON.stringify(s)),p=next.player,a=next.actors[targetId],t=next.creatureTurns;
  const martial=mode==='martial-grab'?B.spendManeuver(p,'grappling-strike',{choose:chooseManeuver,random}):null;
  if(mode==='martial-grab'&&!martial)fail('DND_GRAPPLE_ATTACK');
  let player=null,opponent=null;
  if(canFight(a)){
   const f=S.testFlags(p,'skill','athletics'),d=B.ownFortune(p,S.rollD20({...f,random}),{advantage:f.advantage,choose:chooseLuck,random,kind:'prueba'}),
    raw=S.rollD20({...S.testFlags(a,'skill',opponentSkill,{fearSourceVisible}),random}),
    e=allyFortune?.(next,targetId,raw,false,'prueba de aliado')||raw;
   player={...d,total:d.roll+S.bonus(p,'skill','athletics')+(martial?.face||0)};
   const training=D.monsters[a.bestiaryId]?.proficiencies?.['skill-'+opponentSkill];
   opponent={...e,total:e.roll+(training??S.modifier(a.abilities[S.SKILLS[opponentSkill]]))};
  }
  // En un empate permanece el estado anterior.
  const success=!opponent||player.total>opponent.total;
  if(success){
   p.grappleLink={targetId,pinned:mode==='pin'};a.heldByPlayer=true;
   delete a.dodging;
   if(mode==='pin'){a.pinnedByPlayer=true;delete p.dodging;}
  }
  const used=['bonus','martial-grab'].includes(mode)?'bonusActionsUsed':'actionsUsed';
  t[used]=[...(t[used]||[]),'player'];B.breakFade(p);B.reveal(p);B.breakSpellVeil(p);B.syncSpellVeil(next);next.revision++;next.actionSequence++;
  next.lastMapGrapple={mode,targetId,success,player,opponent,...(martial?{superiority:martial.face}:{})};
  return next;
 }
 const shield=p=>has(p,'shield-master')&&p.features?.creation?.input?.shield===true&&
  !p.attacks.find(w=>w.id===p.activeAttackId)?.twoHanded;
 const kin=p=>p.features?.feats?.find(f=>f.id==='telekinetic')?.spells?.find(s=>s.id==='mage-hand')?.ability;
 function maneuver(s,id,{mode,from,choice,pushFt,skill='athletics',willing=false,canSee=()=>false,canMove=()=>false,chooseLuck,allyFortune,random=Math.random}={}){
  const actor=participant(s,id),to=actor?.mapParticipant.position,range=distance(from,to),p=s.player,k=kin(p);
  const brute=mode==='shield'||mode==='charger',charge=mode==='charger',allowed=brute?5:30;
  if(!B.validState(s)||!actor?.hp||range<=1e-8||range>allowed+1e-8||!canFight(p)||!['shield','telekinetic','charger'].includes(mode)||
   !canSee(from,to)||s.creatureTurns&&!B.bonusActionAvailable(s,'player')||
   (brute?((charge?!B.chargerReady(p,s):!shield(p)||!s.creatureTurns?.playerAttacked)||!['knock','away'].includes(choice)||
    pushFt!==undefined&&!(charge&&B.chargeRun(s)&&pushFt===10||pushFt===5)||
    !['athletics','acrobatics'].includes(skill)||sizes.indexOf(String((actor.size??D.monsters[actor.bestiaryId]?.size)).toLowerCase())>sizes.indexOf(sizeOfPlayer(p))+1):
    (!['int','wis','cha'].includes(k)||!['toward','away'].includes(choice))))fail('DND_SHOVE');
  const n=JSON.parse(JSON.stringify(s)),mover=n.actors[id],t=n.creatureTurns;
  let total=null,opposing=null,success=false;
  if(brute){
   const flags=S.testFlags(n.player,'skill','athletics'),raw=S.rollD20({...flags,random});
   const roll=B.ownFortune(n.player,raw,{advantage:flags.advantage,choose:chooseLuck,kind:'prueba',random});
   total=roll.roll+S.bonus(p,'skill','athletics');
   if(!canFight(actor))success=true;
   else{
    const test=S.rollD20({...S.testFlags(actor,'skill',skill,{fearSourceVisible:canSee(to,from)}),random});
    opposing=test.roll+(D.monsters[actor.bestiaryId]?.proficiencies?.['skill-'+skill]??S.modifier(actor.abilities[S.SKILLS[skill]]));
    success=total>opposing;
   }
  }else{
   opposing=8+S.proficiency(p.level)+S.modifier(p.abilities[k]);
   const save=willing?null:B.savingThrow(mover,'str',opposing,{random,
    allyFortune:(r,adv)=>allyFortune?.(n,id,r,adv,'salvación de aliado')||r});
   total=save?save.roll+save.bonus:null;success=!save||!save.success;
  }
  let moved=false,prone=false,pushed=0;
  if(success){
   if(choice==='knock'){
    if(!mover.conditionImmunities?.includes('prone')){mover.conditions=[...new Set([...(mover.conditions||[]),'prone'])];prone=true;}
   }else{
    const factor=(choice==='away'?1:-1)*(pushFt||5)/range,target={floor:to.floor,x:to.x+(to.x-from.x)*factor,z:to.z+(to.z-from.z)*factor};
    if(canMove(to,target)===true){mover.mapParticipant.position=target;moved=true;pushed=pushFt||5;}
   }
  }
  if(t)t.bonusActionsUsed=[...(t.bonusActionsUsed||[]),'player'];
  B.breakFade(n.player);if(brute){B.reveal(n.player);B.breakSpellVeil(n.player);B.syncSpellVeil(n);}n.revision++;
  return {state:n,total,opposing,success,moved,prone,pushed};
 }
 // Montura de partida, no criatura decorativa: la relación guarda el ID real de mapa.
 const creatureSize=a=>sizes.indexOf(String(a?.size??D.monsters[a?.bestiaryId]?.size??'').toLowerCase());
 function riderMount(s){
  const link=s.player.mountedOn,a=link&&participant(s,link.id);
  return a?.hp&&['controlled','independent'].includes(link.mode)?{...link,actor:a}:null;
 }
 function mounting(s,{mountId,mode,riderPoint,to,remainingFt,consent,bodyFits,trained,canOccupy}={}){
  const t=s.creatureTurns,prev=riderMount(s),gettingOff=mountId===null;
  const mount=gettingOff?prev?.actor:participant(s,mountId);
  const cost=B.movementSpeed(s.player)/2;
  if(!B.validState(s)||!canFight(s.player)||s.player.conditions?.includes('prone')||s.player.grappleLink||
   !mount?.hp||cost<=0||!Number.isFinite(remainingFt)||remainingFt<cost||
   t&&(!t.active||t.order[t.at]!=='player'||t.surprised?.includes('player')||t.mountedShift))fail('DND_MOUNT');
  const here=mount.mapParticipant.position;
  if(gettingOff){
   const step=distance(here,to);
   if(distance(here,riderPoint)>1e-6||step<1.81||step>5+1e-8||canOccupy?.(to,here)!==true)fail('DND_MOUNT_DESTINATION');
  }else if(prev||mount.mapParticipant.relation==='hostile'||!canFight(mount)||mount.conditions?.includes('prone')||
   !['controlled','independent'].includes(mode)||mode==='controlled'&&trained!==true||consent!==true||bodyFits!==true||
   creatureSize(mount)<=sizeOfPlayer(s.player)||distance(riderPoint,here)>5+1e-8||canOccupy?.(here,riderPoint,mountId)!==true)
   fail('DND_MOUNT');
  const n=JSON.parse(JSON.stringify(s)),turn=n.creatureTurns;
  if(gettingOff)delete n.player.mountedOn;
  else n.player.mountedOn={id:mountId,mode,point:pos(here)};
  if(turn){
   if(!gettingOff&&mode==='controlled'){
    const alreadyActed=turn.order.indexOf(mountId)<turn.at;
    turn.order=turn.order.filter(id=>id!==mountId);
    turn.at=turn.order.indexOf('player');turn.order.splice(turn.at+1,0,mountId);
    if(alreadyActed)turn.mountTurnNotBefore=turn.round+1;
   }
   turn.mountedShift=true;
   const m=turn.tacticalMovement||(turn.tacticalMovement={feet:0,roughFeet:0,straight:0,run:0});
   m.standFeet=(m.standFeet||0)+cost;m.straight=m.run=0;
  }
  n.revision++;
  return {state:n,to:pos(gettingOff?to:here),cost};
 }
 function mountTerrainCost(from,to,isDifficult){
  const feet=distance(from,to);
  if(!Number.isFinite(feet)||feet<=0||feet>300||typeof isDifficult!=='function')return 0;
  const cuts=[0,1],grid=1.524;
  for(const axis of ['x','z']){
   const a=from[axis],b=to[axis],d=b-a;
   if(Math.abs(d)<1e-9)continue;
   for(let k=Math.floor(Math.min(a,b)/grid)+1;k*grid<Math.max(a,b);k++){
    const t=(k*grid-a)/d;if(t>0&&t<1)cuts.push(t);
   }
  }
  cuts.sort((a,b)=>a-b);
  return cuts.slice(1).reduce((sum,t,i)=>{
   const begin=cuts[i],at=(begin+t)/2;
   return sum+(isDifficult({floor:from.floor,x:from.x+(to.x-from.x)*at,z:from.z+(to.z-from.z)*at})?(t-begin)*feet:0);
  },0);
 }
 function mountTravel(s,{riderPoint,to,action=null,confirmed=false,canTraverse,roughCost=0}={}){
  const mount=riderMount(s),t=s.creatureTurns;
  if(!mount||!canFight(s.player)||!canFight(mount.actor)||mount.actor.conditions?.includes('prone')||confirmed!==true||
   distance(riderPoint,mount.actor.mapParticipant.position)>1e-6||
   t&&(!t.active||t.order[t.at]!==mount.id||t.practiceStopped||t.mountTurnNotBefore>t.round)||
   action!==null&&(!t||mount.mode!=='controlled'||!['dash','disengage','dodge'].includes(action)||!E.ownActionAvailable(s,mount.id)))fail('DND_MOUNT_TRAVEL');
  const point=mount.actor.mapParticipant.position,feet=to?distance(point,to):0;
  if(!to&&!action||to&&(!Number.isFinite(feet)||feet<1e-7||canTraverse?.(point,to,mount.id)!==true)||
   !Number.isFinite(roughCost)||roughCost<0||roughCost>3*feet+1e-8)fail('DND_MOUNT_TRAVEL');
  const limit=B.movementSpeed(mount.actor)*(action==='dash'||t?.mountDash?2:1);
  if((t?.practiceMovedFt||0)+feet+roughCost>limit+1e-8)fail('DND_MOUNT_TRAVEL');
  const n=JSON.parse(JSON.stringify(s)),turn=n.creatureTurns;
  if(to){n.actors[mount.id].mapParticipant.position=pos(to);n.player.mountedOn.point=pos(to);}
  if(turn){
   turn.practiceMovedFt=(turn.practiceMovedFt||0)+feet+roughCost;
   if(action){
    turn.actionsUsed=[...(turn.actionsUsed||[]),mount.id];
    if(action==='dash')turn.mountDash=true;
    if(action==='disengage')turn.practiceDisengaged=true;
    if(action==='dodge')n.actors[mount.id].dodging=true;
   }
  }
  n.revision++;return {state:n,to:pos(to||point),feet,limit};
 }
 function settleMount(s,{cause,riderPoint,landing=[],clear,random=Math.random,chooseReaction,chooseLuck}={}){
  const link=s.player.mountedOn,actor=link&&participant(s,link.id),here=actor?.mapParticipant.position;
  if(!here||!['mount-prone','rider-prone','forced'].includes(cause)||!point(riderPoint)||riderPoint.floor!==here.floor||
   cause==='mount-prone'&&actor.hp>0&&!actor.conditions?.includes('prone')||
   cause==='rider-prone'&&!s.player.conditions?.includes('prone')||
   cause==='forced'&&distance(riderPoint,here)<1e-6)fail('DND_MOUNT_FALL');
  let save=null;
  if(cause!=='mount-prone'&&s.player.hp>0)save=B.savingThrow(s.player,'dex',10,{random,chooseLuck});
  const candidate=JSON.parse(JSON.stringify(s)),t=candidate.creatureTurns;
  if(save?.success){
   candidate.player.mountedOn.point=pos(here);
   if(cause==='rider-prone')candidate.player.mountedOn.proneCheck=true;
   candidate.revision++;return {state:candidate,to:pos(here),stayed:true,save,prone:candidate.player.conditions?.includes('prone')===true};
  }
  const safe=landing.find(p=>distance(p,here)>=1.81&&distance(p,here)<=5+1e-8&&clear?.(here,p,link.id)===true);
  if(!safe)fail('DND_MOUNT_FALL_SPACE');
  const standing=cause==='mount-prone'&&E.canReact(s,'player')&&chooseReaction?.()===true;
  if(standing)t.reactionsUsed=[...(t.reactionsUsed||[]),'player'];
  else candidate.player.conditions=[...new Set([...(candidate.player.conditions||[]),'prone'])];
  delete candidate.player.mountedOn;candidate.revision++;
  return {state:candidate,to:pos(safe),stayed:false,save,prone:!standing};
 }
 function mountedMeleeAdvantage(s,targetId){
  const mount=riderMount(s),target=participant(s,targetId);
  return !!(mount&&canFight(s.player)&&has(s.player,'mounted-combatant')&&target?.hp&&targetId!==mount.id&&
   !target.mountedOn&&creatureSize(target)>=0&&creatureSize(target)<creatureSize(mount.actor));
 }
 function redirectMountAttack(s,targetId,choose){
  const mount=riderMount(s);
  return mount?.id===targetId&&canFight(s.player)&&has(s.player,'mounted-combatant')&&choose?.()===true?'player':targetId;
 }
 function mountedDamageAfterSave(s,targetId,{total,ability,halfOnSuccess,success}={}){
  if(!Number.isSafeInteger(total)||total<0||typeof success!=='boolean')fail('DND_MOUNT_DAMAGE');
  if(riderMount(s)?.id===targetId&&canFight(s.player)&&has(s.player,'mounted-combatant')&&ability==='dex'&&halfOnSuccess===true)
   return success?0:Math.floor(total/2);
  return success&&halfOnSuccess===true?Math.floor(total/2):total;
 }
 function stand(s,id){
  const actor=participant(s,id),t=s.creatureTurns,cost=B.movementSpeed(actor)/2;
  if(!actor?.conditions?.includes('prone')||!t?.active||t.order[t.at]!==id||!canFight(actor)||!cost||
   t.practiceStopped||cost+(t.practiceMovedFt||0)>B.movementSpeed(actor))fail('DND_STAND');
  const n=JSON.parse(JSON.stringify(s));
  n.actors[id].conditions=n.actors[id].conditions.filter(c=>c!=='prone');
  n.creatureTurns.practiceMovedFt=(t.practiceMovedFt||0)+cost;n.revision++;return n;
 }
 function shieldCheck(s,{dc,amount,type,onlyYou=false,half=false,random=Math.random,chooseReaction,chooseEndurance,chooseFade,chooseLuck,now,chooseTomb}={}){
  if(!B.validState(s)||!shield(s.player)||s.player.hp<=0||!Number.isInteger(dc)||dc<1||dc>30||
   !Number.isInteger(amount)||amount<0||amount>1000)fail('DND_SHIELD');
  const n=JSON.parse(JSON.stringify(s)),bonusModifier=onlyYou?2:0;
  const save=B.savingThrow(n.player,'dex',dc,{random,bonusModifier,chooseLuck});
  let damage=save.success?(half?Math.floor(amount/2):0):amount;
  const blocked=save.success&&half&&damage>0&&E.canReact(n,'player')&&chooseReaction?.()===true;
  if(blocked){n.creatureTurns.reactionsUsed=[...(n.creatureTurns.reactionsUsed||[]),'player'];damage=0;}
  const result=B.resolveTurnDamage(n,'player',[{type,amount:damage}],{random,chooseEndurance,chooseLuck,chooseTomb});
  B.copyDamageResult(n.player,result);B.tryFade(n,'player',result.damage,{chooseFade,now});n.revision++;
  return {state:n,save,extra:bonusModifier,blocked,damage:result.damage,survival:result.survival};
 }
 function handRange(p){if(!kin(p))return 0;return [p.spellcasting?.spells,p.features?.race?.spells,p.features?.background?.spells,
  ...(p.features?.feats||[]).filter(f=>f.id!=='telekinetic').map(f=>f.spells)].some(list=>list?.some(s=>s.id==='mage-hand'))?60:30;}
 function activeHand(s,from,now){
  const h=s.mageHand;
  return h&&Number.isFinite(now)&&h.expires>now&&distance(from,h.position)<=(h.rangeFt??handRange(s.player))+1e-8?h:null;
 }
 function handAction(s,{mode,from,to,now,clear=()=>false}={}){
  const h=activeHand(s,from,now),range=mode==='cast'?handRange(s.player):h?.rangeFt??handRange(s.player);
  if(!B.validState(s)||!range||!Number.isFinite(now)||!canFight(s.player)||!['cast','move','use'].includes(mode)||
   s.creatureTurns&&!E.ownActionAvailable(s,'player')||mode!=='cast'&&!h||
   mode!=='use'&&(distance(from,to)>range+1e-8||!clear(mode==='cast'?from:h.position,to)||
    mode==='move'&&distance(h.position,to)>30+1e-8))fail('DND_MAGE_HAND');
  const n=JSON.parse(JSON.stringify(s));
  if(mode==='cast'){n.mageHand={position:pos(to),expires:now+1,invisible:true};B.breakSpellVeil(n.player);B.syncSpellVeil(n,now);}
  if(mode==='move')n.mageHand.position=pos(to);
  if(n.creatureTurns)n.creatureTurns.actionsUsed=[...(n.creatureTurns.actionsUsed||[]),'player'];
  n.revision++;return n;
 }
 const healerUses=s=>Number.isSafeInteger(s.healerKitUses)&&s.healerKitUses>=0?s.healerKitUses:0;
 function buyKit(s,{approved=false}={}){
  if(!B.validState(s)||!has(s.player,'healer')||!approved||s.creatureTurns||!canFight(s.player)||healerUses(s)>99990)fail('DND_HEALER');
  const paid=B.spendCoins(s.player.inventory?.coins,500);
  if(!paid)fail('DND_HEALER_GOLD');
  const n=JSON.parse(JSON.stringify(s));n.player.inventory.coins=paid;n.healerKitUses=healerUses(s)+10;n.revision++;return n;
 }
 function useKit(s,id,mode,{inReach=false,aliveAtZero=false,random=Math.random,maximizeHealingDice=false}={}){
  const a=id==='player'?s.player:participant(s,id),canHeal=mode==='heal',inCombat=!!s.creatureTurns;
  if(!B.validState(s)||!has(s.player,'healer')||!canFight(s.player)||!a||!inReach||!healerUses(s)||
   (inCombat&&!E.ownActionAvailable(s,'player'))||!['first-aid','heal'].includes(mode)||
   (a.hp===0&&!aliveAtZero)||(!canHeal&&a.hp!==0)||
   (canHeal&&(a.hp>=a.maxHp||a.healerTreated===true)))fail('DND_HEALER');
  const hd=id==='player'?a.hitDice?.total:parseInt(D.monsters[a.bestiaryId]?.hitDice,10);
  if(canHeal&&!(hd>0))fail('DND_HEALER');
  const n=JSON.parse(JSON.stringify(s)),target=id==='player'?n.player:n.actors[id],
   rolled=canHeal?(id==='player'&&maximizeHealingDice===true?6:B.rollDie(6,random)):null,amount=canHeal?rolled+4+hd:1;
  const heal=globalThis.FHDndCreatureTraits||(typeof module==='object'&&module.exports?require('./fh-dnd-creature-traits'):null);
  if(heal?.mayHeal(target)!==false)target.hp=Math.min(target.maxHp,target.hp+amount);
  if(target.hp>0&&a.hp===0){
   target.conditions=(target.conditions||[]).filter(c=>c!=='unconscious');
   if(target.deathSaves)target.deathSaves={successes:0,failures:0};
  }
  if(canHeal)target.healerTreated=true;
  n.healerKitUses=healerUses(s)-1;
  if(inCombat)n.creatureTurns.actionsUsed=[...(n.creatureTurns.actionsUsed||[]),'player'];
  n.revision++;
  return {state:n,amount:target.hp-a.hp,rolled,hd:canHeal?hd:null};
 }
 function recoverTreatment(s,id){
  if(!B.validState(s)||!has(s.player,'healer')||s.creatureTurns||!participant(s,id)?.hp)fail('DND_HEALER');
  const n=JSON.parse(JSON.stringify(s));delete n.actors[id].healerTreated;n.revision++;return n;
 }
 return Object.freeze({riderMount,mounting,mountTravel,mountTerrainCost,settleMount,mountedMeleeAdvantage,redirectMountAttack,mountedDamageAfterSave,shield,kin,maneuver,stand,shieldCheck,handRange,activeHand,handAction,healerUses,buyKit,useKit,recoverTreatment,relations,participant,ids,place,simpleMelee,start,drop,checkLink,check,attempt,distance});
});
