/* FHDndLocks: mecánica universal de cosas cerradas (SRD 5.1).
 * Todo lo que se cierra (puertas, rejas, cofres, armarios, cajones) tiene un PERFIL según su tipo:
 * qué métodos admite y si tiene argolla para candado. Encima puede llevar un CANDADO: un objeto
 * aparte que, una vez abierto con su llave o con herramientas de ladrón, va al inventario y se puede
 * volver a colocar en otra argolla. Forzar un candado lo rompe.
 *
 * Métodos (además de la llave, que siempre vale si coincide):
 *  pick  → DES con herramientas de ladrón (suma competencia si la ficha la tiene)
 *  force → FUE (Atletismo): derribar, romper la cerradura o el candado; hace ruido
 *  lift  → FUE (Atletismo): levantar una reja o portón; no hay cerradura que forzar
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndLocks=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const MIN=1,MAX=40;
 const dc=v=>Number.isInteger(v)&&v>=MIN&&v<=MAX?v:null;
 const METHODS=Object.freeze({
  pick:Object.freeze({kind:'tool',id:'thieves',ability:'dex'}),
  force:Object.freeze({kind:'skill',id:'athletics',ability:'str'}),
  lift:Object.freeze({kind:'skill',id:'athletics',ability:'str'})
 });
 // hasp: tiene argolla para candado. open: cómo se ve abierto (para el motor).
 const P=(label,methods,hasp,extra={})=>Object.freeze({label,methods:Object.freeze(methods),hasp,...extra});
 const PROFILES=Object.freeze({
  'door-wood':P('Puerta de madera',['pick','force'],true),
  'door-metal':P('Puerta metálica',['pick','force'],true),
  'door-glass':P('Puerta de cristal',['pick','force'],false),
  'door-electronic':P('Puerta electrónica',[],false,{note:'Sólo se abre con su tarjeta o código.'}),
  'door-cell':P('Puerta de celda',['pick','force'],true),
  'door-garage':P('Portón de cochera',['lift'],true),
  'portcullis':P('Rastrillo',['lift'],false,{note:'Una reja levadiza no tiene cerradura: se levanta a pulso o con su mecanismo.'}),
  chest:P('Cofre',['pick','force'],true),
  wardrobe:P('Armario',['pick','force'],true),
  drawer:P('Cajón',['pick','force'],false)
 });
 const PADLOCK=P('Candado',['pick','force'],false);
 const MODEL_PROFILES=[[/arcon|cofre|baul/,'chest'],[/armario|ropero/,'wardrobe'],[/comoda|cajon|buro|archivero/,'drawer']];
 /** Perfil de un objeto del mapa o de una puerta del motor. Explícito (lockProfile) o deducido. */
 function profileId(item){
  if(!item)return null;
  if(Object.hasOwn(PROFILES,item.lockProfile))return item.lockProfile;
  const door=['door','peephole_door'].includes(item.type)||['door','peephole_door'].includes(item.kind);
  if(door){
   const skin=String(item.architectureSkin||'');
   if(/electronica/.test(skin))return 'door-electronic';
   if(/reja|celda/.test(skin))return 'door-cell';
   if(item.family==='garage'||item.variant==='garage')return 'door-garage';
   if(item.variant==='glass'||item.variant==='storefront')return 'door-glass';
   if(item.variant==='metal')return 'door-metal';
   return 'door-wood';
  }
  const model=String(item.modelId||'');
  for(const [re,id] of MODEL_PROFILES)if(re.test(model))return id;
  return null;
 }
 const profile=item=>PROFILES[profileId(item)]||null;
 /** CDs de una capa: con una sola CD, vale para todos los métodos del perfil. */
 function dcs(source,methods){
  const pick=dc(source?.lockDC??source?.pickDC),force=dc(source?.breakDC);
  const out={};
  for(const m of methods){
   const v=m==='pick'?(pick??force):(force??pick);
   if(v!==null)out[m]=v;
  }
  return Object.freeze(out);
 }
 function padlockRecord(p){
  if(!p||typeof p!=='object')return null;
  return Object.freeze({id:typeof p.id==='string'&&p.id?p.id:null,name:typeof p.name==='string'&&p.name?p.name:'Candado',
   keyId:typeof p.keyId==='string'?p.keyId:'',pickDC:dc(p.pickDC??p.lockDC),breakDC:dc(p.breakDC)});
 }
 /** Capas cerradas, de fuera hacia dentro: primero el candado, luego la cerradura propia. */
 function layers(item,state={}){
  const prof=profile(item),out=[];
  const pad=padlockRecord(state.padlock===undefined?item?.padlock:state.padlock);
  if(pad)out.push(Object.freeze({kind:'padlock',keyId:pad.keyId,dcs:dcs(pad,PADLOCK.methods),padlock:pad}));
  const locked=state.locked===undefined?!!item?.locked:!!state.locked;
  if(locked&&prof)out.push(Object.freeze({kind:'builtin',keyId:item.keyId||'',dcs:dcs(item,prof.methods)}));
  return out;
 }
 /** Opciones de la jugadora frente a la capa exterior. */
 function options(layer,inventory=[]){
  if(!layer)return [];
  const out=[];
  if(layer.keyId&&inventory.includes(layer.keyId))out.push('key');
  for(const m of Object.keys(layer.dcs))out.push(m);
  return out;
 }
 /** Resultado de abrir una capa: qué pasa con el objeto y con el candado. */
 function outcome(layer,method,success){
  if(!success)return Object.freeze({ok:false,noise:method==='pick'?'faint':method==='key'?'none':'loud'});
  if(layer.kind==='padlock'){
   // Con llave o ganzúa el candado queda abierto y se guarda; forzado, se rompe.
   return Object.freeze({ok:true,removePadlock:true,toInventory:method!=='force',noise:method==='force'?'loud':'none'});
  }
  return Object.freeze({ok:true,unlock:true,broken:method==='force',open:method==='lift',noise:method==='pick'||method==='key'?'none':'loud'});
 }
 /** ¿Se puede colocar un candado? Hace falta argolla, que esté cerrado y sin otro candado. */
 function canPlacePadlock(item,state={}){
  const prof=profile(item);
  if(!prof?.hasp)return false;
  const pad=state.padlock===undefined?item?.padlock:state.padlock;
  return !pad&&!(state.open===undefined?item?.open:state.open);
 }
 // Mismas condiciones que impiden actuar en FHDndBestiary.canAct (0 PG o incapacitado).
 const DISABLING=Object.freeze(['incapacitated','paralyzed','stunned','unconscious','petrified']);
 const disabled=p=>!!p&&(p.hp<=0||!!p.conditions?.some(c=>DISABLING.includes(c)));
 /** Hace falta poder actuar. En combate por rondas cada intento gasta la acción del turno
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
  next.creatureTurns.actionsUsed=[...new Set([...(next.creatureTurns.actionsUsed||[]),'player'])];
  next.revision=(next.revision||0)+1;
  return next;
 }
 const TEXT=Object.freeze({
  method:{key:'Usar la llave',pick:'Abrir con herramientas de ladrón (DES)',force:'Forzar (FUE · Atletismo)',lift:'Levantar a pulso (FUE · Atletismo)'},
  padlockMethod:{key:'Abrir el candado con su llave',pick:'Abrir el candado con herramientas de ladrón (DES)',force:'Romper el candado (FUE · Atletismo)'},
  chooseTitle:'¿Cómo lo intentas?',
  untrained:' · sin competencia',
  open:'Abrir',close:'Cerrar',placePadlock:'Poner candado',
  notYourTurn:'Espera a tu turno para intentarlo.',actionUsed:'Ya usaste tu acción en este turno.',cannotAct:'No puedes actuar en tu estado actual.',
  cancelled:'Lo dejas cerrado.',
  locked:'Está cerrado con llave.',
  padlocked:'Tiene un candado.',
  noWay:'No tienes cómo abrirlo.',
  success:{key:'Abres la cerradura con la llave.',pick:'La cerradura cede sin hacer ruido.',force:'La cerradura salta con un golpe. Se oye el estruendo.',lift:'Levantas la reja con un esfuerzo enorme.'},
  padlockOpened:'Abres el candado y lo guardas en el inventario.',
  padlockBroken:'El candado se rompe con estruendo.',
  fail:{pick:'No logras abrirlo. Puedes volver a intentarlo; el roce de la ganzúa hace un ruido leve.',force:'Aguanta. El golpe retumba; puedes volver a intentarlo.',lift:'No consigues moverla. Puedes volver a intentarlo.'},
  padlockPlaced:name=>'Cierras con '+name.toLowerCase()+'.',
  inventoryFull:'El inventario está lleno: el candado se queda colgado.',
  padlockItem:'Candado abierto. Úsalo junto a una puerta, cofre o armario con argolla para cerrarlo.'
 });
 return Object.freeze({MIN,MAX,METHODS,PROFILES,PADLOCK,TEXT,profileId,profile,dcs,padlockRecord,layers,options,outcome,canPlacePadlock,actionState,spendAction});
});
