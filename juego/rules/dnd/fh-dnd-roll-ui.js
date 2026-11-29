/* Dado manual y resultado propio: presenta valores; el reglamento resuelve. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./fh-dnd-rules.js'):root.FHDndRules);if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndRollUI=api;})(typeof globalThis!=='undefined'?globalThis:this,function(R){
 'use strict';let opened=0;
 const hue=percent=>Math.max(0,Math.min(100,percent))*1.2;
 function preview(spec){
  if(!Number.isSafeInteger(spec.modifier)||spec.modifier< -100||spec.modifier>100)throw Error('DND_ROLL_PREVIEW_INVALID');
  if(spec.knownDifficulty!==true)return {modifier:spec.modifier,dc:null,chance:null};
  return {modifier:spec.modifier,dc:spec.dc,chance:R.d20Chance(spec)};
 }
 function create({document:doc,text:T,readHead=()=>null,now=()=>performance.now()}={}){
  if(!doc?.body||!T)throw Error('DND_ROLL_UI_INVALID');
  const el=(tag,cls,txt)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=String(txt);return n;};
  const result=el('aside','dnd-roll-result'),badge=el('strong','dnd-roll-result-die'),outcome=el('span','dnd-roll-outcome'),detail=el('small','dnd-roll-detail');
  result.hidden=true;result.setAttribute('role','status');result.append(badge,outcome,detail);doc.body.append(result);
  let dialog=null,until=0,closed=false;
  function tick(){
   if(closed)return;
   const p=readHead(),visible=now()<until&&p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
   result.hidden=!visible;if(visible){result.style.left=p.x+'px';result.style.top=(p.y-48)+'px';}
  }
  function show(label,value){
   if(closed||!value||typeof(value.success??value.hit)!=='boolean')return;
   const success=value.success??value.hit;
   result.className='dnd-roll-result '+(success?'is-success':'is-failure');
   badge.textContent=String(value.total);outcome.textContent=(success?'✓ ':'✕ ')+(success?T.success:T.failure);
   detail.textContent=T.result(label,{...value,modifier:value.modifier??value.total-value.roll});until=now()+3800;tick();
  }
  function dismiss(){
   if(!dialog)return;
   const {overlay,previous,overflow,key}=dialog;doc.removeEventListener('keydown',key,true);overlay.remove();doc.body.style.overflow=overflow;
   dialog=null;opened--;previous?.focus?.();
  }
  function request(spec,execute){
   if(closed||dialog||opened)return false;
   const p=preview(spec),previous=doc.activeElement,overflow=doc.body.style.overflow;
   const overlay=el('div','dnd-roll-overlay'),panel=el('section','dnd-roll-panel'),title=el('h2','',spec.label||T.title),formula=el('p','dnd-roll-formula','D20 '+(p.modifier>=0?'+':'')+p.modifier);
   panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',T.title);
   panel.append(title,formula,el('small','',T.includes));
   if(spec.advantage!==spec.disadvantage)panel.append(el('p','',spec.advantage?T.advantage:T.disadvantage));
   panel.append(el('p','dnd-roll-dc',p.dc===null?T.unknown:T.dc+' '+p.dc));
   const chance=el('p','dnd-roll-chance',p.chance===null?T.unknownChance:T.chance+': '+p.chance.toLocaleString('es',{maximumFractionDigits:2})+' %');
   if(p.chance!==null)chance.style.color='hsl('+hue(p.chance)+' 70% 65%)';panel.append(chance);
   const roll=el('button','dnd-roll-die','D20'),cancel=el('button','dnd-roll-cancel',T.cancel),hint=el('p','dnd-roll-hint',T.hint),error=el('p','dnd-roll-error');
   error.setAttribute('role','alert');roll.type=cancel.type='button';roll.setAttribute('aria-label',T.roll);
   roll.addEventListener('click',()=>{if(!dialog||roll.disabled)return;roll.disabled=true;try{const value=execute();if(value){dismiss();show(spec.label||T.title,value);}else error.textContent=T.invalid;}catch{error.textContent=T.invalid;}});
   cancel.addEventListener('click',dismiss);panel.append(roll,hint,error,cancel);overlay.append(panel);
   const key=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();dismiss();}else if(e.key==='Tab'){e.preventDefault();(doc.activeElement===roll?cancel:roll).focus();}};
   dialog={overlay,previous,overflow,key};opened++;doc.addEventListener('keydown',key,true);doc.body.style.overflow='hidden';doc.body.append(overlay);roll.focus();return true;
  }
  return Object.freeze({request,show,tick,close(){if(closed)return;dismiss();closed=true;result.remove();}});
 }
 return Object.freeze({create,preview,hue,isOpen:()=>opened>0});
});
