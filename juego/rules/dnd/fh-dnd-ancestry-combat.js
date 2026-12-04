/* D&D 2014 · aliento y rugido de dragónidos en una escena dirigida por el DM. */
(function(root,factory){
 const n=typeof module==='object'&&module.exports;
 const api=factory(n?require('./fh-dnd-combat'):root.FHDndCombat,n?require('./fh-dnd-capacities'):root.FHDndCapacities,
  n?require('./fh-dnd-bestiary'):root.FHDndBestiary,n?require('./fh-dnd-sheet'):root.FHDndSheet);
 if(n)module.exports=api;else root.FHDndAncestryCombat=api;
})(globalThis,function(B,C,E,S){
 'use strict';
 const key='race:breath';
 const has=p=>p.features?.feats?.some(f=>f.id==='dragon-fear')===true;
 const distance=(a,b)=>a?.floor===b?.floor?Math.hypot(a.x-b.x,a.z-b.z)/.3048:Infinity;
 function release(s,{mode,from,ids=[],aware=[],confirmed=false,now,random=Math.random}={}){
  const p=s.player,breath=p.features?.race?.breath,roar=mode==='fear';
  if(!B.validState(s)||!breath||!p.hp||p.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c))||
   !['fear','breath'].includes(mode)||roar&&!has(p)||!Number.isFinite(now)||!confirmed||
   !Array.isArray(ids)||ids.length>24||new Set(ids).size!==ids.length||!Array.isArray(aware)||
   s.creatureTurns&&!E.ownActionAvailable(s,'player'))throw Error('DND_DRACONIC');
  const range=roar?30:breath.rangeFt;
  if(ids.some(id=>!Object.hasOwn(s.actors,id)||!s.actors[id].hp||
   !(distance(from,s.actors[id].mapParticipant?.position)<=range+1e-8)))throw Error('DND_DRACONIC_RANGE');
  const next=JSON.parse(JSON.stringify(s)),dc=roar?8+S.proficiency(p.level)+S.modifier(p.abilities.cha):breath.dc;
  next.player=C.spend(p,key);const results=[];
  const rolled=roar||!ids.length?0:B.rollDamage(breath.damageCount,breath.damageDie,0,{random});
  for(const id of ids){
   const actor=next.actors[id];
   if(roar&&(!aware.includes(id)||actor.conditionImmunities?.includes('frightened'))){
    results.push({id,immune:true});continue;
   }
   const save=B.savingThrow(actor,roar?'wis':breath.save,dc,{random});
   if(roar){if(!save.success)actor.dragonFear={dc,expires:now+1};results.push({id,save,frightened:!save.success});}
   else{
    const result=B.resolveDamage(actor,[{type:breath.damageType,amount:save.success?Math.floor(rolled/2):rolled}],{random});
    B.copyDamageResult(actor,result);results.push({id,save,damage:result.damage});
   }
  }
  if(results.some(x=>x.save))B.breakFade(next.player);
  if(next.creatureTurns)next.creatureTurns.actionsUsed=[...(next.creatureTurns.actionsUsed||[]),'player'];
  next.revision++;next.actionSequence++;return {state:next,results,dc};
 }
 function expires(s,now){
  if(!Number.isFinite(now)||!Object.values(s.actors).some(a=>a.dragonFear&&(!a.hp||a.dragonFear.expires<=now)))return s;
  const n=JSON.parse(JSON.stringify(s));
  for(const a of Object.values(n.actors))if(a.dragonFear&&(!a.hp||a.dragonFear.expires<=now))delete a.dragonFear;
  n.revision++;return n;
 }
 return Object.freeze({has,key,release,expires});
});
