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
  return a&&p?.version===1&&point(p.position)&&Object.hasOwn(relations,p.relation)?a:null;
 }
 const ids=s=>Object.keys(s.actors).filter(id=>participant(s,id));
 function place(s,{id,species,relation,position},world){
  if(s.creatureTurns||!point(position)||!Object.hasOwn(relations,relation)||ids(s).length>=24||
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
 function start(s,id,{rollInitiative=false,surprise=false,random=Math.random,chooseLuck,allyFortune,chooseManeuver}={}){
  if(s.creatureTurns||!ids(s).some(k=>s.actors[k].hp>0)||s.player.hp<=0||s.player.classId==='unassigned')
   fail('DND_PARTICIPANT_TURNS');
  let order=['player',...ids(s).filter(k=>s.actors[k].hp>0)];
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
  const next=E.turn(basis,{id,actorId:order[0],phase:'start',revision:s.revision},{externalClock:true,initialOrder:order});
  const protectedByAlert=surprise&&has(s.player,'alert')&&!s.player.conditions?.includes('unconscious');
  if(initiative)next.creatureTurns.initiative=initiative;
  if(surprise&&!protectedByAlert)next.creatureTurns.surprised=['player'];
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
  return p.features?.race?.size||(p.speciesId==='halfling'||p.speciesId==='gnome'?'small':'medium');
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
  const size=String(D.monsters[a.bestiaryId]?.size||'medium').toLowerCase(),pSize=sizes.indexOf(sizeOfPlayer(s.player));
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
    raw=S.rollD20({random,disadvantage:S.poisoned(a)||!!a.dragonFear&&fearSourceVisible===true}),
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
    !['athletics','acrobatics'].includes(skill)||sizes.indexOf(String(D.monsters[actor.bestiaryId]?.size).toLowerCase())>sizes.indexOf(sizeOfPlayer(p))+1):
    (!['int','wis','cha'].includes(k)||!['toward','away'].includes(choice))))fail('DND_SHOVE');
  const n=JSON.parse(JSON.stringify(s)),mover=n.actors[id],t=n.creatureTurns;
  let total=null,opposing=null,success=false;
  if(brute){
   const flags=S.testFlags(n.player,'skill','athletics'),raw=S.rollD20({...flags,random});
   const roll=B.ownFortune(n.player,raw,{advantage:flags.advantage,choose:chooseLuck,kind:'prueba',random});
   total=roll.roll+S.bonus(p,'skill','athletics');
   if(!canFight(actor))success=true;
   else{
    const test=S.rollD20({disadvantage:S.poisoned(actor)||!!actor.dragonFear&&canSee(to,from),random});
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
 function stand(s,id){
  const actor=participant(s,id),t=s.creatureTurns,cost=B.movementSpeed(actor)/2;
  if(!actor?.conditions?.includes('prone')||!t?.active||t.order[t.at]!==id||!canFight(actor)||!cost||
   t.practiceStopped||cost+(t.practiceMovedFt||0)>B.movementSpeed(actor))fail('DND_STAND');
  const n=JSON.parse(JSON.stringify(s));
  n.actors[id].conditions=n.actors[id].conditions.filter(c=>c!=='prone');
  n.creatureTurns.practiceMovedFt=(t.practiceMovedFt||0)+cost;n.revision++;return n;
 }
 function shieldCheck(s,{dc,amount,type,onlyYou=false,half=false,random=Math.random,chooseReaction,chooseEndurance,chooseFade,chooseLuck,now}={}){
  if(!B.validState(s)||!shield(s.player)||s.player.hp<=0||!Number.isInteger(dc)||dc<1||dc>30||
   !Number.isInteger(amount)||amount<0||amount>1000)fail('DND_SHIELD');
  const n=JSON.parse(JSON.stringify(s)),bonusModifier=onlyYou?2:0;
  const save=B.savingThrow(n.player,'dex',dc,{random,bonusModifier,chooseLuck});
  let damage=save.success?(half?Math.floor(amount/2):0):amount;
  const blocked=save.success&&half&&damage>0&&E.canReact(n,'player')&&chooseReaction?.()===true;
  if(blocked){n.creatureTurns.reactionsUsed=[...(n.creatureTurns.reactionsUsed||[]),'player'];damage=0;}
  const result=B.resolveDamage(n.player,[{type,amount:damage}],{random,chooseEndurance,chooseLuck});
  B.copyDamageResult(n.player,result);B.tryFade(n,'player',result.damage,{chooseFade,now});n.revision++;
  return {state:n,save,extra:bonusModifier,blocked,damage:result.damage,survival:result.survival};
 }
 function handRange(p){if(!kin(p))return 0;return [p.spellcasting?.spells,p.features?.race?.spells,p.features?.background?.spells,
  ...(p.features?.feats||[]).filter(f=>f.id!=='telekinetic').map(f=>f.spells)].some(list=>list?.some(s=>s.id==='mage-hand'))?60:30;}
 function activeHand(s,from,now){
  const h=s.mageHand;
  return h&&Number.isFinite(now)&&h.expires>now&&distance(from,h.position)<=handRange(s.player)+1e-8?h:null;
 }
 function handAction(s,{mode,from,to,now,clear=()=>false}={}){
  const range=handRange(s.player),h=activeHand(s,from,now);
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
 function useKit(s,id,mode,{inReach=false,aliveAtZero=false,random=Math.random}={}){
  const a=id==='player'?s.player:participant(s,id),canHeal=mode==='heal',inCombat=!!s.creatureTurns;
  if(!B.validState(s)||!has(s.player,'healer')||!canFight(s.player)||!a||!inReach||!healerUses(s)||
   (inCombat&&!E.ownActionAvailable(s,'player'))||!['first-aid','heal'].includes(mode)||
   (a.hp===0&&!aliveAtZero)||(!canHeal&&a.hp!==0)||
   (canHeal&&(a.hp>=a.maxHp||a.healerTreated===true)))fail('DND_HEALER');
  const hd=id==='player'?a.hitDice?.total:parseInt(D.monsters[a.bestiaryId]?.hitDice,10);
  if(canHeal&&!(hd>0))fail('DND_HEALER');
  const n=JSON.parse(JSON.stringify(s)),target=id==='player'?n.player:n.actors[id],
   rolled=canHeal?B.rollDie(6,random):null,amount=canHeal?rolled+4+hd:1;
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
 return Object.freeze({shield,kin,maneuver,stand,shieldCheck,handRange,activeHand,handAction,healerUses,buyKit,useKit,recoverTreatment,relations,participant,ids,place,simpleMelee,start,drop,checkLink,check,attempt,distance});
});
