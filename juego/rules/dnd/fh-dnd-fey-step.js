/* Paso brumoso del Alto Elfo (Teletransportación feérica, D&D 2014). */
(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=factory(node?require('./fh-dnd-capacities.js'):root.FHDndCapacities,
  node?require('./fh-dnd-combat.js'):root.FHDndCombat);
 if(node)module.exports=api;else root.FHDndFeyStep=api;
})(globalThis,function(C,B){
 'use strict';
 const key='feat:fey-teleportation:misty-step',range=30*.3048;
 const touchedKey='feat:fey-touched:misty-step',envoyKey='feat:outlands-envoy:misty-step';
 const balance=actor=>C.balances(actor).find(r=>r.key===key);
 const touched=actor=>actor.features?.feats?.some(f=>['fey-touched','outlands-envoy'].includes(f.id)&&f.spells?.some(s=>s.id==='misty-step'))===true;
 const knows=actor=>actor.spellcasting?.spells?.some(s=>s.id==='misty-step')===true;
 function options(actor){
  return C.balances(actor).filter(x=>x.remaining&&(x.key===key||touched(actor)&&(x.key===touchedKey||x.key===envoyKey)||(touched(actor)||knows(actor))&&x.key.startsWith('class:slot:')&&+x.key.split(':').at(-1)>=2));
 }
 const point=p=>p&&Number.isInteger(p.floor)&&Number.isFinite(p.x)&&Number.isFinite(p.z);
 function reason(state,from,to,world,resource=key){
  const p=state.player;
  if(!options(p).some(x=>x.key===resource))return 'No queda ese uso o espacio de Paso brumoso.';
  if(!point(from)||from.inactive||from.inElevator||from.sleeping||from.anchored||p.hp<=0||
   p.conditions?.some(c=>['blinded','incapacitated','paralyzed','stunned','petrified','unconscious','silenced'].includes(c)))
   return 'No puedes lanzar Paso brumoso en esta situación.';
  if(state.creatureTurns&&!B.bonusActionAvailable(state,'player'))return 'No tienes una acción adicional disponible en tu turno.';
  if(!point(to)||to.floor!==from.floor)return 'Elige suelo del piso que estás jugando.';
  const distance=Math.hypot(to.x-from.x,to.z-from.z);
  if(distance<.10||distance>range+1e-7)return 'Elige otro punto a no más de 30 ft.';
  if(!world?.canSee(from,to))return 'No puedes ver el destino.';
  if(!world?.canOccupy(to))return 'El destino está ocupado o no tiene suelo libre.';
  return null;
 }
 function prepare(state,from,to,world,resource=key){
  const error=reason(state,from,to,world,resource);if(error)throw Error(error);
  const player=C.spend(state.player,resource);delete player.webRestraint;delete player.expandedEffects?.['cloud-strike'];B.breakSpellVeil(player);
  const turns=state.creatureTurns?{...state.creatureTurns,bonusActionsUsed:[...(state.creatureTurns.bonusActionsUsed||[]),'player']}:null;
  return {player,turns};
 }
 function picker(doc,world,readFrom,tryDestination,{title="Destino de Paso brumoso",prompt="Toca un punto visible y libre, a no más de 30 ft.",cancelLabel="Cancelar Paso brumoso",quickDistances=[5]}={}){
  const el=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
  const overlay=el('div');overlay.className='dnd-fey-picker';overlay.style.cssText='position:fixed;inset:0;z-index:99999;touch-action:none;cursor:crosshair';
  overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',title);
  const bar=el('div');bar.style.cssText='position:absolute;inset:auto 0 0;background:#161b2b;color:white;padding:8px 12px max(8px,env(safe-area-inset-bottom));cursor:default';
  const message=el('p',prompt);message.setAttribute('role','status');
  const quick=el('div');quick.style.cssText='display:flex;gap:4px;flex-wrap:wrap';
  const prior=doc.activeElement;
  const close=()=>{if(!overlay.isConnected)return;doc.removeEventListener('keydown',escape,true);overlay.remove();prior?.focus?.();};
  const escape=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}};
  function choose(to){
   if(!to){message.textContent='No seleccionaste suelo.';return;}
   const error=tryDestination(to);
   if(error)message.textContent=error;else close();
  }
  const button=(text,run)=>{const e=el('button',text);e.type='button';e.style.minHeight='44px';e.onclick=run;return e;};
  for(const ft of quickDistances)for(const [name,x,z]of [['arriba',0,-1],['derecha',1,0],['abajo',0,1],['izquierda',-1,0]]){
   quick.append(button(ft+' ft '+name+' en el plano',()=>{
    const at=readFrom();choose({floor:at.floor,x:at.x+x*ft*.3048,z:at.z+z*ft*.3048});
   }));
  }
  const cancel=button(cancelLabel,close);
  bar.append(message,quick,cancel);overlay.append(bar);
  overlay.onclick=e=>{if(e.target===overlay)choose(world.pick(e.clientX,e.clientY));};
  for(const name of ['pointerdown','pointerup','click','wheel','touchstart','touchend'])overlay.addEventListener(name,e=>e.stopPropagation());
  doc.addEventListener('keydown',escape,true);doc.body.append(overlay);cancel.focus();
  return close;
 }
 return Object.freeze({key,touchedKey,balance,touched,options,reason,prepare,picker});
});
