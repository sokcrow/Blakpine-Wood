/* Agarre de mesa, D&D 2014. El DM confirma el estado y el resultado del rival. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=factory(node?require('./fh-dnd-sheet.js'):root.FHDndSheet,
  node?require('./fh-dnd-combat.js'):root.FHDndCombat,node?require('./fh-dnd-bestiary.js'):root.FHDndBestiary);
 if(node)module.exports=api;else root.FHDndGrapple=api;
})(globalThis,function(S,B,Bestiary){
 'use strict';
 const grabbed=actor=>actor?.conditions?.includes('grappled')===true;
 const options=['athletics','acrobatics'];
 const validTotal=n=>Number.isSafeInteger(n)&&n>=-30&&n<=100;
 const canEscape=state=>grabbed(state.player)&&state.player.hp>0&&state.player.classId!=='unassigned'&&
  !state.player.conditions.some(c=>['incapacitated','petrified','unconscious','paralyzed','stunned'].includes(c))&&
  (!state.creatureTurns||Bestiary.ownActionAvailable(state,'player'));
 function withGrapple(player,value){
  const conditions=player.conditions.filter(c=>c!=='grappled');
  if(value)conditions.push('grappled');
  // Velocidad 0 termina la defensa de Esquivar, aunque se suelte en ese mismo turno.
  const out={...player,conditions};if(value)delete out.dodging;
  return out;
 }
 function setGrapple(state,value){
  if(!B.validState(state)||typeof value!=='boolean'||state.player.classId==='unassigned'||value&&state.player.hp===0)
   throw Error('DND_GRAPPLE_INVALID');
  return {...state,player:withGrapple(state.player,value),revision:state.revision+1};
 }
 function escape(state,{skill,opposingTotal,chooseLuck,random=Math.random}={}){
  if(!B.validState(state)||!canEscape(state)||!options.includes(skill)||!validTotal(opposingTotal))throw Error('DND_GRAPPLE_ESCAPE_INVALID');
  const flags=S.testFlags(state.player,'skill',skill,{scene:'escape-grapple'});
  const actor={...state.player},die=B.ownFortune(actor,S.rollD20({...flags,random}),{advantage:flags.advantage,choose:chooseLuck,kind:'prueba',random}),bonus=S.bonus(state.player,'skill',skill),total=die.roll+bonus;
  const success=total>opposingTotal;
  const creatureTurns=state.creatureTurns?{...state.creatureTurns,actionsUsed:[...(state.creatureTurns.actionsUsed||[]),'player']}:null;
  return {...state,...(creatureTurns?{creatureTurns}:{}),player:success?withGrapple(actor,false):actor,
   revision:state.revision+1,actionSequence:state.actionSequence+1,
   lastGrappleEscape:{skill,...die,bonus,total,opposingTotal,success,tie:total===opposingTotal}};
 }
 return Object.freeze({grabbed,canEscape,setGrapple,escape});
});
