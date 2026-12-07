/* Selección transitoria: sólo confirmar ejecuta la transacción del conjuro. */
(function(root){'use strict';
 function open({document:doc,world,read,request,confirm,resolvePlan=null,closeMenu=()=>{}}){
  const T=root.FH_DND_SPELL_TEXT,W=root.FHDndSpellSpatial,M=root.FHDndSpellActions;
  const overlay=doc.createElement('div'),bar=doc.createElement('div'),accept=doc.createElement('button'),cancel=doc.createElement('button'),status=doc.createElement('p'),height=doc.createElement('input');
  const previous=doc.activeElement;let selected=null,closed=false,weaponChoices=[];
  const selectedPoints=[],pointCount=request.pointCount??1;
  if(!Number.isInteger(pointCount)||pointCount<1||pointCount>10)throw Error('DND_SPELL_ALLOCATION');
  const attacks=doc.createElement('div');
  const previousPoint=doc.createElement('button');previousPoint.type='button';previousPoint.textContent=T.previousImpact;previousPoint.disabled=true;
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
    const point={...selected,y:y*.3048},state=read(),plan=resolvePlan?resolvePlan(state,point,selectedPoints):W.resolve(state,{...request,spatial:{point}},world,M.spellReach(state.player,request.spellId,request.metamagic));
    world.previewArea(plan.area);
    if(plan.weaponTargets){const old=weaponChoices.map(s=>s.value);attacks.textContent='';weaponChoices=[];
     for(let i=0;i<plan.weaponTargets.count;i++){const select=doc.createElement('select'),label=doc.createElement('label'),empty=doc.createElement('option');empty.value='';empty.textContent=T.noAttack;select.append(empty);
      for(const candidate of plan.weaponTargets.candidates){const option=doc.createElement('option');option.value=candidate.id;option.textContent=candidate.label;select.append(option);}
      select.value=plan.weaponTargets.candidates.some(c=>c.id===old[i])?old[i]:'';select.setAttribute('aria-label',T.weaponAttack(i+1));label.append(doc.createTextNode(T.weaponAttack(i+1)),select);attacks.append(label);weaponChoices.push(select);
     }
    }
    accept.disabled=false;status.textContent=pointCount>1?T.impactNumber(selectedPoints.length+1,pointCount):'';
   }catch{status.textContent=T.invalid;}
  }
  height.oninput=preview;
  overlay.onclick=e=>{if(e.target===overlay){selected=world.pick(e.clientX,e.clientY);preview();}};
  if(pointCount>1)accept.textContent=T.nextImpact;
  accept.onclick=()=>{if(closed||accept.disabled)return;try{const point={...selected,y:Number(height.value)*.3048};
   if(selectedPoints.length+1<pointCount){selectedPoints.push(point);selected=null;previousPoint.disabled=false;accept.disabled=true;accept.textContent=selectedPoints.length+1<pointCount?T.nextImpact:T.confirm;status.textContent=T.impactNumber(selectedPoints.length+1,pointCount);return;}
   confirm({point,...(request.pointCount?{points:[...selectedPoints,point]}:{}),...(weaponChoices.length?{weaponTargets:weaponChoices.map(s=>s.value).filter(Boolean)}:{})});close();}catch{status.textContent=T.invalid;}};
  previousPoint.onclick=()=>{if(!selectedPoints.length)return;selected=selectedPoints.pop();height.value=String((selected.y||0)/.3048);previousPoint.disabled=!selectedPoints.length;accept.textContent=selectedPoints.length+1<pointCount?T.nextImpact:T.confirm;preview();};
  cancel.onclick=close;bar.append(status,heightLabel,attacks,accept,cancel);if(pointCount>1)bar.append(previousPoint);overlay.append(bar);
  for(const name of ['pointerdown','pointerup','click','wheel','touchstart','touchend'])overlay.addEventListener(name,e=>e.stopPropagation());
  doc.addEventListener('keydown',key,true);closeMenu();doc.body.append(overlay);cancel.focus();return close;
 }
 root.FHDndSpellPicker=Object.freeze({open});
})(globalThis);
