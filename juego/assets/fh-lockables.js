/* FHLockables: une FHDndLocks con el motor 3D.
 * - Estado por objeto en GameState.locks[id] = {open, locked, broken, padlock}.
 * - Candados en el inventario: id «candado_N» y datos en GameState.padlocks[id].
 * - Sin sesión D&D (Legacy) sólo valen llaves y poner/quitar candados con su llave.
 * - Las piezas móviles del GLB (TAPA_PIVOTE, HOJA_IZQ, HOJA_DER, CAJON) se animan al abrir/cerrar.
 */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.FHLockables=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
 'use strict';
 const Locks=()=>root.FHDndLocks||(typeof require==='function'?require('../rules/dnd/fh-dnd-locks.js'):null);
 const FURNITURE=new Set(['chest','wardrobe','drawer']);
 const PADLOCK_PREFIX='candado_';
 const MAX_SLOTS=8;
 const slots=inv=>[...new Set(inv||[])].length;

 // ---------- estado ----------
 function ensure(state){
  if(!state.locks||typeof state.locks!=='object')state.locks={};
  if(!state.padlocks||typeof state.padlocks!=='object')state.padlocks={};
  return state;
 }
 function record(state,item){
  ensure(state);
  let rt=state.locks[item.id];
  if(!rt){
   const L=Locks(),pad=L.padlockRecord(item.padlock);
   rt=state.locks[item.id]={open:!!item.open,locked:!!item.locked,broken:false,padlock:pad?{...pad}:null};
  }
  return rt;
 }
 const handles=item=>!!item&&FURNITURE.has(Locks()?.profileId(item));

 /** Los muebles con cerradura necesitan una interacción para que el motor los ofrezca. */
 function upgradeMap(data){
  let changed=0;
  for(const floor of data?.floors||[])for(const item of floor.items||[]){
   if(!handles(item)||item.interact)continue;
   item.interact={id:'lock_'+item.id,verb:'open',label:'Abrir',once:false,cooldownSec:0,conditions:[],effects:[]};changed++;
  }
  return changed;
 }

 // ---------- candados en el inventario ----------
 function padlockDef(id,pad){
  const L=Locks();
  return {id,name:pad.name||'Candado',kind:'tool',description:L.TEXT.padlockItem,icon:'🔒'};
 }
 function registerDefs(state,defs){
  ensure(state);
  for(const [id,pad] of Object.entries(state.padlocks))if(!defs.some(d=>d.id===id))defs.push(padlockDef(id,pad));
 }
 function nextPadlockId(state){
  ensure(state);let n=1;
  const used=new Set([...Object.keys(state.padlocks),...state.inventory,...Object.values(state.locks).map(r=>r?.padlock?.id).filter(Boolean)]);
  while(used.has(PADLOCK_PREFIX+n))n++;
  return PADLOCK_PREFIX+n;
 }
 function stowPadlock(state,defs,pad){
  const id=pad.id&&!state.inventory.includes(pad.id)?pad.id:nextPadlockId(state);
  state.padlocks[id]={name:pad.name||'Candado',keyId:pad.keyId||'',pickDC:pad.pickDC??null,breakDC:pad.breakDC??null};
  state.inventory.push(id);
  if(!defs.some(d=>d.id===id))defs.push(padlockDef(id,state.padlocks[id]));
  return id;
 }
 const carriedPadlocks=state=>(state.inventory||[]).filter(id=>Object.hasOwn(ensure(state).padlocks,id));
 function placePadlock(state,id,rt){
  const pad=state.padlocks[id];if(!pad)return null;
  const at=state.inventory.indexOf(id);if(at>=0)state.inventory.splice(at,1);
  delete state.padlocks[id];
  rt.padlock={id,...pad};
  return rt.padlock;
 }

 // ---------- intentos ----------
 /** Decide entre opciones: una sola se aplica directa; varias abren el selector de la sesión D&D. */
 function choose(ctx,list,run){
  if(!list.length)return false;
  if(list.length===1){run(list[0].id);return true;}
  const ask=ctx.session?.chooseLock;
  if(typeof ask==='function'&&ask(list,run,()=>ctx.notice(Locks().TEXT.cancelled,1600))!==false)return true;
  run(list[0].id);return true;
 }
 /** Intenta abrir la capa exterior. onOpen(outcome) aplica el resultado al objeto concreto. */
 function attempt(ctx,item,layer,onOpen){
  const L=Locks(),T=L.TEXT,state=ctx.state,session=ctx.session;
  let opts=L.options(layer,state.inventory);
  if(!session?.lockCheck)opts=opts.filter(m=>m==='key');
  if(!opts.length){
   const prof=layer.kind==='padlock'?null:L.profile(item);
   ctx.notice(prof?.note||(layer.kind==='padlock'?T.padlocked:T.locked)+' '+T.noWay,2600);return true;
  }
  const labels=layer.kind==='padlock'?T.padlockMethod:T.method;
  const list=opts.map(id=>({id,label:labels[id]+(id==='pick'&&session?.trainedTool&&!session.trainedTool('thieves')?T.untrained:'')}));
  return choose(ctx,list,method=>{
   if(layer.kind==='padlock'&&method!=='force'&&slots(state.inventory)>=MAX_SLOTS){ctx.notice(T.inventoryFull,2600);return;}
   const finish=ok=>{
    const out=L.outcome(layer,method,ok);
    if(!ok){ctx.notice(T.fail[method]||T.noWay,2800);ctx.onNoise?.(out.noise,item);return;}
    if(layer.kind==='padlock'){
     const rt=ctx.runtime;const pad=rt.padlock;rt.padlock=null;syncPadlock(item.id,false);
     if(out.toInventory){stowPadlock(state,ctx.defs,pad);ctx.notice(T.padlockOpened,2400);}
     else ctx.notice(T.padlockBroken,2400);
    }else ctx.notice(T.success[method],2400);
    ctx.onNoise?.(out.noise,item);
    onOpen(out);
    ctx.renderInventory?.();ctx.save?.();
   };
   if(method==='key')return finish(true);
   const started=session.lockCheck(method,layer.dcs[method],{done:r=>finish(r.ok)});
   if(!started)ctx.notice(T.noWay,1800);
  });
 }

 // ---------- muebles: cofres, armarios, cajones ----------
 function useFurniture(item,ctx){
  if(!handles(item))return null;
  const L=Locks(),T=L.TEXT,state=ctx.state,rt=record(state,item);
  ctx={...ctx,runtime:rt};
  const outer=L.layers(item,rt)[0];
  if(outer){
   attempt(ctx,item,outer,out=>{if(outer.kind==='builtin'){rt.locked=false;if(out.broken)rt.broken=true;}});
   return {ok:true,pending:true};
  }
  if(rt.open){
   rt.open=false;ctx.animate?.(item.id,false);ctx.notice(T.close+': '+(L.profile(item).label).toLowerCase()+'.',1500);ctx.save?.();
   return {ok:true,open:false};
  }
  const open=()=>{rt.open=true;ctx.animate?.(item.id,true);ctx.contents?.(item);ctx.save?.();};
  const pads=carriedPadlocks(state);
  if(pads.length&&L.canPlacePadlock(item,rt)){
   choose(ctx,[{id:'open',label:T.open},...pads.map(id=>({id:'pad:'+id,label:T.placePadlock+' · '+(state.padlocks[id].name||'Candado')}))],pick=>{
    if(pick==='open')return open();
    const pad=placePadlock(state,pick.slice(4),rt);
    if(pad){syncPadlock(item.id,true);ctx.notice(T.padlockPlaced(pad.name||'Candado'),2200);ctx.renderInventory?.();ctx.save?.();}
   });
   return {ok:true,pending:true};
  }
  open();
  return {ok:true,open:true};
 }

 // ---------- puertas ----------
 /** Antes de la lógica normal de la puerta: candado puesto o poner uno. true = ya se atendió. */
 function door(d,ctx){
  const L=Locks();if(!L)return false;
  const T=L.TEXT,state=ctx.state,rt=record(state,{id:d.id,padlock:d.padlock,locked:d.locked,open:d.open});
  ctx={...ctx,runtime:rt};
  if(rt.padlock){
   const layer=L.layers({...d,locked:false},{padlock:rt.padlock,locked:false})[0];
   attempt(ctx,d,layer,()=>{});
   return true;
  }
  const pads=carriedPadlocks(state);
  if(!d.open&&pads.length&&L.canPlacePadlock(d,{padlock:null,open:false})){
   choose(ctx,[{id:'door',label:T.open},...pads.map(id=>({id:'pad:'+id,label:T.placePadlock+' · '+(state.padlocks[id].name||'Candado')}))],pick=>{
    if(pick==='door')return ctx.continueDoor?.();
    const pad=placePadlock(state,pick.slice(4),rt);
    if(pad){syncPadlock(d.id,true);ctx.notice(T.padlockPlaced(pad.name||'Candado'),2200);ctx.renderInventory?.();ctx.save?.();}
   });
   return true;
  }
  return false;
 }
 /** Puerta con cerradura propia y sin la llave: tirada según su perfil (las electrónicas, sólo llave). */
 function lockedDoor(d,ctx){
  const L=Locks();if(!L||!ctx.session?.lockCheck)return false;
  const layer=L.layers({...d,padlock:null},{padlock:null,locked:true})[0];
  if(!layer||!Object.keys(layer.dcs).length){
   const note=L.profile(d)?.note;if(note){ctx.notice(note,2600);return true;}
   return false;
  }
  const rt=record(ctx.state,{id:d.id,padlock:d.padlock,locked:d.locked,open:d.open});
  attempt({...ctx,runtime:rt},d,{...layer,keyId:''},out=>ctx.unlockDoor?.(out));
  return true;
 }

 // ---------- visual ----------
 const POSE={TAPA_PIVOTE:['rotation','x',-1.25],HOJA_IZQ:['rotation','y',-1.6],HOJA_DER:['rotation','y',1.6],CAJON:['position','z',.3]};
 const visuals=new Map();
 function register(id,group){if(!id||!group)return;if(!visuals.has(id))visuals.set(id,new Set());visuals.get(id).add(group);}
 function pose(group,open,t=1){
  for(const [name,[kind,axis,amount]] of Object.entries(POSE)){
   const node=group.getObjectByName?.(name);if(!node)continue;
   node.userData.fhRest??=node[kind][axis];
   const from=node[kind][axis],to=node.userData.fhRest+(open?amount:0);
   node[kind][axis]=from+(to-from)*t;
  }
 }
 function animate(id,open){
  const groups=visuals.get(id);if(!groups)return;
  const start=Date.now(),raf=root.requestAnimationFrame;
  const step=()=>{const t=Math.min(1,(Date.now()-start)/350);for(const g of groups)pose(g,open,t<1?t*.35:1);if(t<1&&raf)raf(step);};
  if(raf)raf(step);else for(const g of groups)pose(g,open,1);
 }
 /** El GLB llega después del estado guardado: aplicar abierto/cerrado sin animación. */
 function applyVisual(id,group,state,item=null){
  register(id,group);
  const rt=state?.locks?.[id];
  if(rt?rt.open:item?.open)pose(group,true,1);
  showPadlock(group,!!(rt?rt.padlock:item?.padlock));
 }
 /** Candado visible colgado del nodo ARGOLLA del modelo. */
 const PADLOCK_MODEL='candado_hierro_medieval';
 function showPadlock(group,on){
  const hasp=group?.getObjectByName?.('ARGOLLA');if(!hasp)return;
  const current=hasp.getObjectByName?.('fh-padlock');
  if(!on){if(current)hasp.remove(current);hasp.userData.fhPadlockWanted=false;return;}
  hasp.userData.fhPadlockWanted=true;
  if(current||hasp.userData.fhPadlockLoading)return;
  const make=root.FHAssets?.instance;if(typeof make!=='function')return;
  hasp.userData.fhPadlockLoading=true;
  make(PADLOCK_MODEL).then(model=>{
   hasp.userData.fhPadlockLoading=false;
   if(!hasp.userData.fhPadlockWanted||hasp.getObjectByName('fh-padlock'))return;
   model.name='fh-padlock';hasp.add(model);
  }).catch(()=>{hasp.userData.fhPadlockLoading=false;});
 }
 function syncPadlock(id,on){for(const g of visuals.get(id)||[])showPadlock(g,on);}
 /** Diagnóstico: cuántas copias del modelo hay, cuántas llevan candado y el ángulo de la tapa. */
 function inspect(id){const groups=[...(visuals.get(id)||[])];return {groups:groups.length,padlocks:groups.filter(g=>g.getObjectByName?.('fh-padlock')).length,lid:groups[0]?.getObjectByName?.('TAPA_PIVOTE')?.rotation.x??null};}
 return Object.freeze({PADLOCK_PREFIX,ensure,record,handles,upgradeMap,registerDefs,stowPadlock,carriedPadlocks,placePadlock,useFurniture,door,lockedDoor,register,animate,applyVisual,pose,showPadlock,syncPadlock,inspect});
});
