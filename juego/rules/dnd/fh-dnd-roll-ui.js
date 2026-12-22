/* Dado manual y resultado propio: presenta valores; el reglamento resuelve. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./fh-dnd-rules.js'):root.FHDndRules);if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndRollUI=api;})(typeof globalThis!=='undefined'?globalThis:this,function(R){
 'use strict';let opened=0;
 const hue=percent=>Math.max(0,Math.min(100,percent))*1.2;
 function preview(spec){
  if(!Number.isSafeInteger(spec.modifier)||spec.modifier< -100||spec.modifier>100)throw Error('DND_ROLL_PREVIEW_INVALID');
  if(spec.knownDifficulty!==true)return {modifier:spec.modifier,dc:null,chance:null};
  return {modifier:spec.modifier,dc:spec.dc,chance:R.d20Chance(spec)};
 }
 function create({document:doc,text:T,readHead=()=>null,now=()=>performance.now(),reduced=()=>doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true,physics=globalThis.FHDndDicePhysics,launchRandom=Math.random}={}){
  if(!doc?.body||!T)throw Error('DND_ROLL_UI_INVALID');
  const el=(tag,cls,txt)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=String(txt);return n;};
  const result=el('aside','dnd-roll-result'),badge=el('strong','dnd-roll-result-die'),outcome=el('span','dnd-roll-outcome');
  result.hidden=true;result.setAttribute('role','status');result.append(badge,outcome);doc.body.append(result);
  let dialog=null,choice=null,until=0,closed=false,resultPosition=null;
  function tick(){
   if(closed)return;
   if(dialog?.phase==='rolling'){
    const d=dialog,elapsed=now()-d.lastPhysics;d.lastPhysics=now();
    let state=d.simulation.step(elapsed/1000);
    if(reduced())for(let i=0;i<3601&&state.phase==='rolling';i++)state=d.simulation.step(1/120);
    d.physical=state;d.die3d?.draw({state,elapsed:state.elapsed*1000});
    if(state.phase==='error'){d.phase='error';d.error.textContent=T.physicsError;}
    if(state.phase==='settled'){
     d.phase='settling';
     try{const value=d.execute([...state.dice]);if(!value){d.phase='error';d.error.textContent=T.invalid;}else{
      d.value=value;d.revealed=now();d.phase='resolved';const success=value.success??value.hit;
      d.panel.className='dnd-roll-panel '+(success?'is-success':'is-failure');
      if(d.die3d)d.die3d.draw({state,success,elapsed:0});else d.roll.textContent=String(value.roll);
      d.formula.textContent=T.result(d.spec.label||T.title,{...value,modifier:value.modifier??value.total-value.roll});
      d.hint.textContent=success?T.success:T.failure;d.cancel.textContent=T.close;
     }}catch{d.phase='error';d.error.textContent=T.invalid;}
    }
   }
   if(dialog?.phase==='resolved'){dialog.die3d?.draw({state:dialog.physical,success:dialog.value.success??dialog.value.hit,elapsed:now()-dialog.revealed});if(reduced()||now()-dialog.revealed>=1200)finish();}
   const p=resultPosition?resultPosition():readHead(),visible=now()<until&&p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
   result.hidden=!visible;if(visible){result.style.left=p.x+'px';result.style.top=(p.y-48)+'px';}
  }
  function show(label,value,{outcomeOnly=false,position=null}={}){
   if(closed||!value||typeof(value.success??value.hit)!=='boolean')return;
   const success=value.success??value.hit;
   result.className='dnd-roll-result '+(success?'is-success':'is-failure');
   resultPosition=position;badge.hidden=outcomeOnly;badge.textContent=outcomeOnly?'':String(value.total);outcome.textContent=(success?'✓ ':'✕ ')+(success?T.success:T.failure);
   until=now()+3800;tick();
  }
  function dismiss(){
   if(!dialog)return;
   const {overlay,previous,overflow,key}=dialog;doc.removeEventListener('keydown',key,true);overlay.remove();doc.body.style.overflow=overflow;
   dialog=null;opened--;previous?.focus?.();
  }
  function finish(){if(!dialog)return;const d=dialog;dismiss();if(d.value)show(d.spec.label||T.title,d.value,{outcomeOnly:d.spec.outcomeOnly===true});}
  function cancelRoll(){if(dialog?.phase==='resolved')finish();else {const cancel=dialog?.spec.onCancel;dismiss();cancel?.();}}
  function request(spec,execute){
   if(closed||dialog||choice||opened)return false;
   const p=preview(spec),previous=doc.activeElement,overflow=doc.body.style.overflow;
   const overlay=el('div','dnd-roll-overlay'),panel=el('section','dnd-roll-panel'),title=el('h2','',spec.label||T.title),formula=el('p','dnd-roll-formula','D20 '+(p.modifier>=0?'+':'')+p.modifier);
   panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',T.title);
   if(spec.icon){const art=el('img','dnd-roll-icon');art.alt='';art.src=spec.icon;art.onerror=()=>art.remove();panel.append(art);}
   panel.append(title,formula);
   if(spec.advantage!==spec.disadvantage)panel.append(el('p','',spec.advantage?T.advantage:T.disadvantage));
   panel.append(el('p','dnd-roll-dc',p.dc===null?T.unknown:T.dc+' '+p.dc));
   if(p.chance!==null){const percent=p.chance.toLocaleString('es',{maximumFractionDigits:2})+' %',chance=el('p','dnd-roll-chance',percent);chance.setAttribute('aria-label',T.chance+': '+percent);chance.style.color='hsl('+hue(p.chance)+' 70% 65%)';panel.append(chance);}
   const roll=el('button','dnd-roll-die','D20'),cancel=el('button','dnd-roll-cancel',T.cancel),hint=el('p','dnd-roll-hint',T.hint),error=el('p','dnd-roll-error');
   error.setAttribute('role','alert');roll.type=cancel.type='button';roll.setAttribute('aria-label',T.roll);
   const die3d=globalThis.FHDndD20Renderer?.create({document:doc,host:roll,size:360,pixelRatio:doc.defaultView?.devicePixelRatio||1})||null;
   let simulation=null;
   try{simulation=physics?.launch?.({count:spec.advantage!==spec.disadvantage?2:1,random:launchRandom,prepare:true});}catch{}
   const ready=simulation?.snapshot?.();if(ready)die3d?.draw({state:ready});
   let down=null,suppressClick=false,impulse={x:0,z:0};
   function startThrow(){
    if(!dialog||roll.disabled)return;
    if(!physics?.launch){error.textContent=T.unavailable;return;}
    if(!dialog.simulation){error.textContent=T.unavailable;return;}
    try{dialog.simulation.start?.(impulse);}catch{error.textContent=T.unavailable;return;}
    roll.disabled=true;dialog.phase='rolling';dialog.lastPhysics=now();panel.className='dnd-roll-panel is-rolling';hint.textContent=T.rolling;cancel.focus();tick();
   }
   roll.addEventListener('pointerdown',e=>{if(!roll.disabled){suppressClick=false;down={x:e.clientX,y:e.clientY};roll.setPointerCapture?.(e.pointerId);}});
   roll.addEventListener('pointerup',e=>{if(!down)return;const dx=e.clientX-down.x,dz=e.clientY-down.y;down=null;impulse={x:dx/60,z:dz/60};if(Math.hypot(dx,dz)>8){suppressClick=true;e.preventDefault();startThrow();}});
   roll.addEventListener('pointercancel',()=>{down=null;});
   roll.addEventListener('click',e=>{if(suppressClick&&e?.detail!==0){suppressClick=false;return;}startThrow();});
   cancel.addEventListener('click',cancelRoll);panel.append(roll,hint,error,cancel);overlay.append(panel);
   const key=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();cancelRoll();}else if(e.key==='Tab'){e.preventDefault();(roll.disabled?cancel:doc.activeElement===roll?cancel:roll).focus();}};
   dialog={overlay,previous,overflow,key,phase:'ready',simulation,die3d,panel,roll,formula,hint,error,cancel,spec,execute};opened++;doc.addEventListener('keydown',key,true);doc.body.style.overflow='hidden';doc.body.append(overlay);roll.focus();return true;
  }
  function choose(options,onChoose,onCancel=()=>{},title=T.choice){
   if(closed||dialog||choice||opened||!Array.isArray(options)||!options.length)return false;
   const overlay=el('div','dnd-roll-overlay'),panel=el('section','dnd-roll-panel'),select=el('select','dnd-choice-select'),confirm=el('button','',T.continue),cancel=el('button','',T.cancel);
   panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',title||T.choice);
   select.setAttribute('aria-label',T.skill);
   for(const option of options){const node=el('option','',option.label);node.value=option.id;select.append(node);}
   select.value=options[0].id;confirm.type=cancel.type='button';
   const previous=doc.activeElement,overflow=doc.body.style.overflow;
   function dismissChoice(){doc.removeEventListener('keydown',key,true);overlay.remove();doc.body.style.overflow=overflow;choice=null;opened--;previous?.focus?.();}
   function cancelChoice(){dismissChoice();onCancel();}
   const key=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();cancelChoice();}else if(e.key==='Tab'){e.preventDefault();const order=[select,confirm,cancel],i=order.indexOf(doc.activeElement);order[(i+(e.shiftKey?2:1))%3].focus();}};
   confirm.addEventListener('click',()=>{const id=select.value;dismissChoice();onChoose(id);});cancel.addEventListener('click',cancelChoice);
   panel.append(el('h2','',title||T.choice),select,confirm,cancel);overlay.append(panel);
   choice={cancel:cancelChoice};opened++;doc.addEventListener('keydown',key,true);doc.body.style.overflow='hidden';doc.body.append(overlay);select.focus();return true;
  }
  return Object.freeze({request,choose,show,tick,close(){if(closed)return;choice?.cancel();if(dialog?.phase!=='resolved')dialog?.spec.onCancel?.();dismiss();closed=true;result.remove();}});
 }
 return Object.freeze({create,preview,hue,isOpen:()=>opened>0});
});
