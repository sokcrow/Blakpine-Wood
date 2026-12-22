/* FHDndDoors: puertas cerradas que se abren con una tirada (SRD 5.1).
 * Editor de mapas: lockDC = CD para abrir la cerradura (DES con herramientas de ladrón);
 * breakDC = CD para forzarla (prueba de FUE, Atletismo). Si sólo hay una, vale para ambas.
 * Se puede reintentar. Forzar siempre hace ruido; fallar con la ganzúa hace un ruido leve.
 * En combate por rondas cada intento gasta la acción del turno. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndDoors=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const MIN=1,MAX=40;
 const dc=v=>Number.isInteger(v)&&v>=MIN&&v<=MAX?v:null;
 /** CDs de una puerta del mapa, o null si sólo se abre con llave. */
 function spec(door){
  if(!door?.locked)return null;
  const pick=dc(door.lockDC),force=dc(door.breakDC);
  if(pick===null&&force===null)return null;
  return Object.freeze({pick:pick??force,force:force??pick});
 }
 const METHODS=Object.freeze({
  pick:Object.freeze({kind:'tool',id:'thieves',ability:'dex',label:'Abrir la cerradura (DES · herramientas de ladrón)'}),
  force:Object.freeze({kind:'skill',id:'athletics',ability:'str',label:'Forzar la puerta (FUE · Atletismo)'})
 });
 // Mismas condiciones que impiden actuar en FHDndBestiary.canAct (0 PG o incapacitado).
 const DISABLING=Object.freeze(['incapacitated','paralyzed','stunned','unconscious','petrified']);
 const disabled=p=>!!p&&(p.hp<=0||!!p.conditions?.some(c=>DISABLING.includes(c)));
 /** Hace falta poder actuar; en combate por rondas, además, que sea tu turno y tener la acción libre
  * (con Lentitud no hay acción si ya usaste la acción adicional). */
 function actionState(state){
  if(disabled(state?.player))return 'cannot-act';
  const t=state?.creatureTurns;
  if(!t?.active)return 'free';
  if(t.order?.[t.at]!=='player'||t.surprised?.includes('player'))return 'not-your-turn';
  if(t.actionsUsed?.includes('player'))return 'action-used';
  if(state.player?.warlockEffects?.slow&&t.bonusActionsUsed?.includes('player'))return 'action-used';
  return 'action';
 }
 function spendAction(state){
  const next=JSON.parse(JSON.stringify(state));
  const t=next.creatureTurns;
  t.actionsUsed=[...new Set([...(t.actionsUsed||[]),'player'])];
  next.revision=(next.revision||0)+1;
  return next;
 }
 /** Qué oye el entorno tras el intento. */
 function noise(method,success){
  if(method==='force')return 'loud';
  return success?'none':'faint';
 }
 const TEXT=Object.freeze({
  choose:'Puerta cerrada. ¿Cómo intentas abrirla?',
  notYourTurn:'Espera a tu turno para intentar abrir la puerta.',
  actionUsed:'Ya usaste tu acción en este turno.',
  cannotAct:'No puedes actuar en tu estado actual.',
  cancelled:'Dejas la puerta cerrada.',
  picked:'Abres la cerradura sin hacer ruido.',
  forced:'La puerta cede con un golpe. Se oye el estruendo.',
  failPick:'La cerradura resiste. Puedes volver a intentarlo; el roce de la ganzúa hace un ruido leve.',
  failForce:'La puerta aguanta. El golpe retumba; puedes volver a intentarlo.'
 });
 return Object.freeze({MIN,MAX,METHODS,TEXT,spec,actionState,spendAction,noise});
});
