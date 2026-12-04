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
 function start(s,id,{rollInitiative=false,surprise=false,random=Math.random}={}){
  if(s.creatureTurns||!ids(s).some(k=>s.actors[k].hp>0)||s.player.hp<=0||s.player.classId==='unassigned')
   fail('DND_PARTICIPANT_TURNS');
  let order=['player',...ids(s).filter(k=>s.actors[k].hp>0)];
  const initiative=rollInitiative?order.map(id=>{
   const a=id==='player'?s.player:s.actors[id],roll=B.rollDie(20,random),
    modifier=S.modifier(a.abilities.dex),alert=has(a,'alert')?5:0;
   return {id,roll,modifier,alert,total:roll+modifier+alert};
  }).sort((a,b)=>b.total-a.total):null;
  if(initiative)order=initiative.map(row=>row.id);
  const next=E.turn(s,{id,actorId:order[0],phase:'start',revision:s.revision},{externalClock:true,initialOrder:order});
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
  }else if(!E.ownActionAvailable(s,'player'))return false;
  if(mode==='pin')return has(s.player,'grappler')&&s.player.grappleLink?.targetId===id&&!a.pinnedByPlayer&&!a.conditionImmunities?.includes('restrained');
  const size=String(D.monsters[a.bestiaryId]?.size||'medium').toLowerCase(),pSize=sizes.indexOf(sizeOfPlayer(s.player));
  return !held(s)&&pSize>=0&&sizes.indexOf(size)>=0&&sizes.indexOf(size)<=pSize+1;
 }
 function attempt(s,{targetId,position,mode='grab',freeHand,opponentSkill,random=Math.random}={}){
  if(!['grab','bonus','pin'].includes(mode)||!check(s,targetId,position,mode)||
   (mode!=='pin'&&freeHand!==true)||!['athletics','acrobatics'].includes(opponentSkill))fail('DND_GRAPPLE_ATTACK');
  const next=JSON.parse(JSON.stringify(s)),p=next.player,a=next.actors[targetId],t=next.creatureTurns;
  let player=null,opponent=null;
  if(canFight(a)){
   const f=S.testFlags(p,'skill','athletics'),d=S.rollD20({...f,random}),e=S.rollD20({random,disadvantage:S.poisoned(a)});
   player={...d,total:d.roll+S.bonus(p,'skill','athletics')};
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
  const used=mode==='bonus'?'bonusActionsUsed':'actionsUsed';
  t[used]=[...(t[used]||[]),'player'];next.revision++;next.actionSequence++;
  next.lastMapGrapple={mode,targetId,success,player,opponent};
  return next;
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
 return Object.freeze({healerUses,buyKit,useKit,recoverTreatment,relations,participant,ids,place,simpleMelee,start,drop,checkLink,check,attempt,distance});
});
