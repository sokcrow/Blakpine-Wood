/* Selección transitoria: sólo confirmar ejecuta la transacción del conjuro. */
(function(root){'use strict';
 function open({document:doc,world,read,request,confirm,resolvePlan=null,closeMenu=()=>{}}){
  const T=root.FH_DND_SPELL_TEXT,W=root.FHDndSpellSpatial,M=root.FHDndSpellActions;
  const overlay=doc.createElement('div'),bar=doc.createElement('div'),accept=doc.createElement('button'),cancel=doc.createElement('button'),status=doc.createElement('p'),height=doc.createElement('input');
  const previous=doc.activeElement;let selected=null,closed=false;
  overlay.className='dnd-fey-picker';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-label',T.area);overlay.setAttribute('aria-modal','true');
  overlay.style.cssText='position:fixed;inset:0;z-index:99999;touch-action:none;cursor:crosshair';
  bar.className='dnd-sheet-details';bar.style.cssText='position:absolute;inset:auto 0 0;background:#111015;padding:12px;cursor:default';
  accept.type=cancel.type='button';accept.textContent=T.confirm;cancel.textContent=T.cancel;accept.disabled=true;
  height.type='number';height.min='0';height.max='1000';height.step='5';height.value='0';height.setAttribute('aria-label',T.height);
  const heightLabel=doc.createElement('label');heightLabel.append(doc.createTextNode(T.height),height);
  status.setAttribute('role','status');
  function close(){if(closed)return;closed=true;world.previewArea(null);doc.removeEventListener('keydown',key,true);overlay.remove();previous?.focus?.();}
  function key(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}}
  function preview(){
   accept.disabled=true;world.previewArea(null);if(!selected)return;
   try{const y=Number(height.value);if(!Number.isFinite(y)||y<0||y>1000)throw Error();
    const point={...selected,y:y*.3048},state=read(),plan=resolvePlan?resolvePlan(state,point):W.resolve(state,{...request,spatial:{point}},world,M.spellReach(state.player,request.spellId,request.metamagic));
    world.previewArea(plan.area);accept.disabled=false;status.textContent='';
   }catch{status.textContent=T.invalid;}
  }
  height.oninput=preview;
  overlay.onclick=e=>{if(e.target===overlay){selected=world.pick(e.clientX,e.clientY);preview();}};
  accept.onclick=()=>{if(closed||accept.disabled)return;try{confirm({point:{...selected,y:Number(height.value)*.3048}});close();}catch{status.textContent=T.invalid;}};
  cancel.onclick=close;bar.append(status,heightLabel,accept,cancel);overlay.append(bar);
  for(const name of ['pointerdown','pointerup','click','wheel','touchstart','touchend'])overlay.addEventListener(name,e=>e.stopPropagation());
  doc.addEventListener('keydown',key,true);closeMenu();doc.body.append(overlay);cancel.focus();return close;
 }
 root.FHDndSpellPicker=Object.freeze({open});
})(globalThis);
