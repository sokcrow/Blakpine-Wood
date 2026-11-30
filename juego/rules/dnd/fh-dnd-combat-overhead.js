/* Presentación de combate propia. No consulta actores ni escribe en la ficha. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndCombatOverhead=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=n=>Math.max(0,Math.min(100,n)),lead=450,follow=750,duration=lead+follow;
 function visible({ownerId,characterId,position,active}){return typeof ownerId==='string'&&ownerId.length>0&&characterId===ownerId&&active===true&&position&&Number.isFinite(position.x)&&Number.isFinite(position.y);}
 function frame(previous,current,change,time,reduced=false){
  const target=clamp(current.hp*100/current.maxHp),empty={red:target,white:target,green:target};
  if(!previous||change===null||reduced||previous.maxHp!==current.maxHp)return empty;
  const from=clamp(previous.hp*100/current.maxHp),elapsed=Math.max(0,time-change),progress=Math.max(0,Math.min(1,(elapsed-lead)/follow));
  if(target<from)return {...empty,white:from+(target-from)*progress};
  if(target>from){const green=from+(target-from)*Math.min(1,elapsed/lead),red=from+(target-from)*progress;return {red,white:red,green:Math.max(red,green)};}
  return empty;
 }
 function temporaryFrame(previous,current,change,time,reduced=false){
  const pool=c=>c?{hp:c.temporaryHp,maxHp:c.maxHp}:null,f=frame(pool(previous),pool(current),change,time,reduced);
  return {blue:f.red,trail:Math.max(f.white,f.green)};
 }
 function create({document:doc,ownerId,text,now=()=>performance.now(),reduced=()=>false}={}){
  if(!doc?.body||!ownerId||!text)throw Error('DND_OVERHEAD_INVALID');
  const el=(tag,cls)=>{const n=doc.createElement(tag);n.className=cls;return n;};
  const host=el('aside','dnd-combat-overhead');host.hidden=true;host.setAttribute('aria-label',text.title);
  const shield=el('div','dnd-oh-shield'),acLabel=el('small',''),ac=el('strong','');acLabel.textContent=text.ac;shield.append(acLabel,ac);
  const track=el('div','dnd-oh-track'),white=el('i','dnd-oh-white'),green=el('i','dnd-oh-green'),red=el('i','dnd-oh-red'),tempTrail=el('i','dnd-oh-temp-trail'),blue=el('i','dnd-oh-blue'),value=el('span','dnd-oh-value');
  track.append(white,green,red,tempTrail,blue,value);const row=el('div','dnd-oh-row');row.append(shield,track);host.append(row);doc.body.append(host);
  const requestFrame=doc.defaultView?.requestAnimationFrame?.bind(doc.defaultView),cancelFrame=doc.defaultView?.cancelAnimationFrame?.bind(doc.defaultView);
  let last=null,from=null,change=null,tempFrom=null,tempChange=null,current=null,animation=null,closed=false;
  function stopAnimation(){if(animation!==null){cancelFrame?.(animation);animation=null;}}
  function paint(t){
   if(!current)return;
   const f=frame(from,current,change,t,reduced()),b=temporaryFrame(tempFrom,current,tempChange,t,reduced()),target=clamp(current.hp*100/current.maxHp),temporary=clamp(current.temporaryHp*100/current.maxHp);
   red.style.width=f.red+'%';white.style.width=f.white+'%';green.style.width=f.green+'%';blue.style.width=b.blue+'%';tempTrail.style.width=b.trail+'%';
   white.hidden=f.white<=f.red;green.hidden=f.green<=f.red;blue.hidden=b.blue<=0;tempTrail.hidden=b.trail<=b.blue;
   const hpDone=f.red===target&&f.white===target&&f.green===target,tempDone=b.blue===temporary&&b.trail===temporary;
   if(hpDone)from=change=null;if(tempDone)tempFrom=tempChange=null;
   if(hpDone&&tempDone)stopAnimation();
   else if(requestFrame&&animation===null)animation=requestFrame(()=>{animation=null;if(!closed&&!host.hidden)paint(now());});
  }
  function hide(){stopAnimation();current=null;host.hidden=true;host.removeAttribute('aria-label');value.removeAttribute('data-pool');value.textContent=ac.textContent='';for(const layer of [red,white,green,blue,tempTrail]){layer.style.width='0%';layer.hidden=true;}last=from=change=tempFrom=tempChange=null;return false;}
  function update(input){
   if(closed)return false;
   if(input?.characterId!==ownerId)return hide();
   const c=input.character;
   if(!c||![c.hp,c.maxHp,c.temporaryHp,c.armorClass].every(Number.isFinite)||c.maxHp<=0||c.hp<0||c.hp>c.maxHp||c.temporaryHp<0)return hide();
   const snapshot=()=>({hp:c.hp,maxHp:c.maxHp,temporaryHp:c.temporaryHp});
   if(!visible({...input,ownerId})){hide();last=snapshot();return false;}
   const t=now();
   if(last&&(last.hp!==c.hp||last.maxHp!==c.maxHp)){
    const consecutive=from&&change!==null&&from.maxHp===c.maxHp&&last.maxHp===c.maxHp&&from.hp>last.hp&&c.hp<last.hp&&t-change<duration;
    if(!consecutive){from=last;change=t;}
   }
   if(last&&(last.temporaryHp!==c.temporaryHp||last.maxHp!==c.maxHp)){
    const consecutive=tempFrom&&tempChange!==null&&tempFrom.maxHp===c.maxHp&&last.maxHp===c.maxHp&&tempFrom.temporaryHp>last.temporaryHp&&c.temporaryHp<last.temporaryHp&&t-tempChange<duration;
    if(!consecutive){tempFrom=last;tempChange=t;}
   }
   current=snapshot();
   value.textContent=c.temporaryHp>0?(text.temporaryValue?.(c.temporaryHp)??String(c.temporaryHp)):c.hp+' / '+c.maxHp;
   value.setAttribute('data-pool',c.temporaryHp>0?'temporary':'hp');
   shield.hidden=input.showAc!==true;ac.textContent=input.showAc===true?String(c.armorClass):'';
   host.setAttribute('aria-label',text.summary(c,input.showAc===true));
   host.style.left=input.position.x+'px';host.style.top=input.position.y+'px';host.hidden=false;red.hidden=false;
   paint(t);last=snapshot();return true;
  }
  return Object.freeze({update,hide,close(){if(closed)return;closed=true;hide();host.remove();}});
 }
 return Object.freeze({visible,frame,temporaryFrame,create});
});
