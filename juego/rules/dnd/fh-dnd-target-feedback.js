/* Public target presentation. Never receives secret CA or absolute HP. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndTargetFeedback=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 function health({hp,maxHp,known=false}={}){
  if(!Number.isSafeInteger(hp)||!Number.isSafeInteger(maxHp)||maxHp<1||hp<0||hp>maxHp)return null;
  // Ceil preserves the distinction between a living target and 0%.
  const percent=Math.ceil(hp*100/maxHp);
  return Object.freeze(known===true?{percent,hp,maxHp}:{percent});
 }
 function observe(previous,event){
  const state={lower:previous?.lower??1,upper:previous?.upper??100};
  // Natural 1/20 bypass CA and reveal no threshold information.
  if(!event||!Number.isSafeInteger(event.total)||typeof event.hit!=='boolean'||event.roll===1||event.roll===20)return Object.freeze(state);
  if(event.hit&&event.total<=1||!event.hit&&event.total>100)return Object.freeze(state);
  if(event.hit)state.upper=Math.min(state.upper,event.total-1);
  else state.lower=Math.max(state.lower,event.total);
  // Contradiction means equipment/CA changed; discard older evidence.
  if(state.lower>state.upper)return observe(null,event);
  return Object.freeze(state);
 }
 function clue(bounds){
  if(!bounds)return null;
  if(bounds.lower===bounds.upper)return {value:bounds.lower,sign:''};
  if(bounds.lower>1)return {value:bounds.lower-1,sign:'>'};
  if(bounds.upper<100)return {value:bounds.upper+1,sign:'<'};
  return null;
 }
 const colors=Object.freeze({bludgeoning:'#fff',piercing:'#fff',slashing:'#fff',fire:'#ff8b40',cold:'#85d9ff',lightning:'#ffe36b',acid:'#b8ed63',poison:'#a9cd5c',necrotic:'#c69bea',psychic:'#ed9bdc',radiant:'#fff2a0',force:'#e6c3ff',thunder:'#a6b6ff'});
 function create({document:doc,text:T,readHead,now=()=>performance.now(),reduced=()=>doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true}={}){
  if(!doc?.body||!T||typeof readHead!=='function')throw Error('DND_TARGET_UI_INVALID');
  const el=(tag,cls)=>{const n=doc.createElement(tag);n.className=cls;return n;};
  const panel=el('aside','dnd-target-status'),bar=el('div','dnd-target-hp'),fill=el('span','dnd-target-hp-fill'),value=el('span','dnd-target-hp-value'),armor=el('button','dnd-target-ac'),tip=el('span','dnd-target-tip');
  const acNumber=el('strong',''),acSign=el('span','dnd-target-ac-sign');armor.type='button';tip.hidden=true;armor.append(acNumber,acSign,tip);bar.append(fill,value);panel.append(bar,armor);panel.hidden=true;doc.body.append(panel);
  const evidence=new Map(),flyouts=[];let target=null,closed=false;
  armor.addEventListener('click',()=>{tip.hidden=!tip.hidden;});armor.addEventListener('blur',()=>{tip.hidden=true;});
  function update(view){target=view;if(!view)tip.hidden=true;tick();}
  function present(event){
   if(closed||typeof event?.targetId!=='string'||typeof event.hit!=='boolean')return false;
   evidence.set(event.targetId,observe(evidence.get(event.targetId),event));
   const n=el('span','dnd-target-float'+(event.hit?'':' is-miss')+(event.hit&&event.magical===true?' is-magical':''));
   if(event.hit){if(!Number.isSafeInteger(event.damage)||event.damage<0)return false;n.textContent=String(event.damage);n.style.color=colors[event.damageType]||'#fff';n.setAttribute('aria-label',T.damage(event.damage,T.types[event.damageType]||T.physical,event.magical===true));}
   else n.textContent=T.miss;
   // No attack total, CA or damage formula is stored on the flyout node.
   n.setAttribute('role','status');doc.body.append(n);flyouts.push({node:n,id:event.targetId,start:now(),side:flyouts.length%2===0?1:-1});
   while(flyouts.length>24)flyouts.shift().node.remove();tick();return true;
  }
  function tick(){
   if(closed)return;const time=now();
   for(let i=flyouts.length-1;i>=0;i--){const f=flyouts[i],t=(time-f.start)/1100;
    if(t>=1){f.node.remove();flyouts.splice(i,1);continue;}
    const p=readHead(f.id);f.node.hidden=!point(p);if(!point(p))continue;
    const dx=reduced()?0:f.side*30*t,dy=reduced()?0:-72*t+42*t*t;
    f.node.style.left=(p.x+dx)+'px';f.node.style.top=(p.y+dy)+'px';f.node.style.opacity=String(t<.65?1:(1-t)/.35);
   }
   const p=target&&readHead(target.id);panel.hidden=!target||!point(p);
   if(panel.hidden)return;
   panel.style.left=p.x+'px';panel.style.top=(p.y-50)+'px';
   const hp=target.health;bar.hidden=!hp;
   if(hp){fill.style.width=hp.percent+'%';value.textContent=Number.isSafeInteger(hp.hp)?hp.hp+' / '+hp.maxHp:hp.percent+' %';bar.setAttribute('aria-label',T.health(value.textContent));}
   const c=Number.isSafeInteger(target.knownArmorClass)?{value:target.knownArmorClass,sign:''}:clue(evidence.get(target.id));
   armor.hidden=!c;
   if(c){armor.setAttribute('aria-label',T.armor(c.value,c.sign));armor.title=T.armor(c.value,c.sign);acNumber.textContent=String(c.value);acSign.textContent=c.sign;tip.textContent=T.armor(c.value,c.sign);}
  }
  return Object.freeze({update,present,tick,close(){if(closed)return;closed=true;panel.remove();for(const f of flyouts)f.node.remove();flyouts.length=0;evidence.clear();}});
 }
 return Object.freeze({health,observe,clue,colors,create});
});
