/* Cocina y discurso de los reglamentos 2014/Tasha en el estado de una partida local. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports,
  api=factory(node?require('./fh-dnd-combat'):root.FHDndCombat,node?require('./fh-dnd-rules'):root.FHDndRules,
   node?require('./fh-dnd-creature-traits'):root.FHDndCreatureTraits);
 if(node)module.exports=api;else root.FHDndPartyFeats=api;
})(globalThis,function(B,R,T){
 'use strict';
 const fail=()=>{throw Error('DND_PARTY_FEAT_UNAVAILABLE');};
 const has=(s,id)=>s.player?.features?.feats?.some(f=>f.id===id)===true;
 const get=(s,id)=>id==='player'?s.player:Object.hasOwn(s.actors,id)?s.actors[id]:null;
 const alive=(s,id)=>{const a=get(s,id);return a?.hp>0&&(id==='player'||a.mapParticipant?.version===1);};
 const snapshot=s=>{if(!B.validState(s))fail();const n=JSON.parse(JSON.stringify(s));n.partySupport??={version:1};n.revision++;return n;};
 const pb=s=>R.proficiency(s.player.level);
 const batches=(s,now)=>(Number.isFinite(now)&&Array.isArray(s.partySupport?.snacks)?s.partySupport.snacks:[])
  .filter(b=>Number.isFinite(b.expires)&&b.expires>now&&Number.isSafeInteger(b.count)&&b.count>0&&b.count<=6&&Number.isInteger(b.bonus)&&b.bonus>=2&&b.bonus<=6)
  .sort((a,b)=>a.expires-b.expires);
 function ready(s,ids,cap){return Array.isArray(ids)&&ids.length>0&&ids.length<=cap&&new Set(ids).size===ids.length&&ids.every(id=>alive(s,id));}
 function inspire(s,ids,{confirmed=false,inReach=()=>false,choose}={}){
  if(s.creatureTurns||!alive(s,'player')||!has(s,'inspiring-leader')||s.player.abilities.cha<13||!confirmed||
   !ready(s,ids,6)||ids.some(id=>get(s,id).inspiredByLeader===true||
    id!=='player'&&(get(s,id).mapParticipant.relation==='hostile'||!inReach(id))))fail();
  const n=snapshot(s),bonus=s.player.level+R.modifier(s.player.abilities.cha),results=[];
  for(const id of ids){
   const a=get(n,id),current=a.temporaryHp;
   const accepted=!current||choose?.(Object.freeze({id,current,offered:bonus}))==='replace';
   if(accepted){delete a.invocationEffects?.['false-life'];if(a.tombOfLevistus)a.tombOfLevistus.ownsPool=false;a.temporaryHp=bonus;a.inspiredByLeader=true;}
   results.push({id,accepted,temporaryHp:a.temporaryHp});
  }
  return {state:n,bonus,results};
 }
 function rested(s,ids,{long=false}={}){
  if(s.creatureTurns||!has(s,'inspiring-leader')||!ready(s,ids,24)||ids.includes('player'))fail();
  const n=snapshot(s);for(const id of ids){const a=get(n,id);delete a.inspiredByLeader;if(long)a.temporaryHp=0;}return n;
 }
 function meal(s,ids,{confirmed=false,window=false,playerSpent=false,already=false,random=Math.random,maximizeHealingDice=false}={}){
  if(s.creatureTurns||!alive(s,'player')||!has(s,'chef')||!confirmed||!window||already||
   !ready(s,ids,4+pb(s))||ids.includes('player')&&!playerSpent)fail();
  const n=snapshot(s),results=[];
  for(const id of ids){
   const a=get(n,id),rolled=id==='player'&&maximizeHealingDice===true?8:B.rollDie(8,random),before=a.hp;
   if(T.mayHeal(a))a.hp=Math.min(a.maxHp,a.hp+rolled);
   results.push({id,rolled,healed:a.hp-before});
  }
  return {state:n,results};
 }
 function bake(s,now,{confirmed=false,mode='hour'}={}){
  if(s.creatureTurns||!alive(s,'player')||!has(s,'chef')||!confirmed||!Number.isFinite(now)||!['hour','rest'].includes(mode))fail();
  const n=snapshot(s),bonus=pb(s),expires=now+(mode==='hour'?60:0)+480;
  n.partySupport.snacks=[...batches(s,now),{count:bonus,bonus,expires}];
  return {state:n,count:bonus};
 }
 function eat(s,id,now,{choose}={}){
  if(!has(s,'chef')||!alive(s,id)||s.creatureTurns&&!B.bonusActionAvailable(s,id))fail();
  const active=batches(s,now);if(!active.length)fail();
  const n=snapshot(s),a=get(n,id),[first,...remaining]=active,bonus=first.bonus;
  const current=a.temporaryHp,choice=current?choose?.(Object.freeze({id,current,offered:bonus})):'replace';
  if(choice!=='replace'&&choice!=='keep')return {state:s,bonus,choice:'cancel',temporaryHp:current};
  if(choice==='replace'){delete a.invocationEffects?.['false-life'];if(a.tombOfLevistus)a.tombOfLevistus.ownsPool=false;a.temporaryHp=bonus;}
  n.partySupport.snacks=first.count===1?remaining:[{...first,count:first.count-1},...remaining];
  if(n.creatureTurns)n.creatureTurns.bonusActionsUsed=[...(n.creatureTurns.bonusActionsUsed||[]),id];
  return {state:n,bonus,choice,temporaryHp:a.temporaryHp};
 }
 return Object.freeze({has,batches,inspire,rested,meal,bake,eat});
});
