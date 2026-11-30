/* Presentación de combate propia. No consulta actores ni escribe en la ficha. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndCombatOverhead=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=n=>Math.max(0,Math.min(100,n));
 function visible({ownerId,characterId,position,active}){return typeof ownerId==='string'&&ownerId.length>0&&characterId===ownerId&&active===true&&position&&Number.isFinite(position.x)&&Number.isFinite(position.y);}
 function frame(previous,current,change,time,reduced=false){
  const target=clamp(current.hp*100/current.maxHp),empty={red:target,white:target,green:target};
  if(!previous||change===null||reduced||previous.maxHp!==current.maxHp)return empty;
  const from=clamp(previous.hp*100/current.maxHp),elapsed=Math.max(0,time-change);
  if(target<from)return {...empty,white:elapsed<2000?from:from+(target-from)*Math.min(1,(elapsed-2000)/500)};
  if(target>from){const green=from+(target-from)*Math.min(1,elapsed/250),red=from+(target-from)*Math.max(0,Math.min(1,(elapsed-300)/450));return {red,white:red,green:Math.max(red,green)};}
  return empty;
 }
 function create({document:doc,ownerId,text,now=()=>performance.now(),reduced=()=>false}={}){
  if(!doc?.body||!ownerId||!text)throw Error('DND_OVERHEAD_INVALID');
  const el=(tag,cls)=>{const n=doc.createElement(tag);n.className=cls;return n;};
  const host=el('aside','dnd-combat-overhead');host.hidden=true;host.setAttribute('aria-label',text.title);
  const shield=el('div','dnd-oh-shield'),acLabel=el('small',''),ac=el('strong','');acLabel.textContent=text.ac;shield.append(acLabel,ac);
  const track=el('div','dnd-oh-track'),white=el('i','dnd-oh-white'),green=el('i','dnd-oh-green'),red=el('i','dnd-oh-red'),blue=el('i','dnd-oh-blue'),value=el('span','dnd-oh-value'),temp=el('span','dnd-oh-temp');
  track.append(white,green,red,blue,value);const row=el('div','dnd-oh-row');row.append(shield,track,temp);host.append(row);doc.body.append(host);
  const requestFrame=doc.defaultView?.requestAnimationFrame?.bind(doc.defaultView),cancelFrame=doc.defaultView?.cancelAnimationFrame?.bind(doc.defaultView);
  let last=null,from=null,change=null,current=null,animation=null,closed=false;
  function stopAnimation(){if(animation!==null){cancelFrame?.(animation);animation=null;}}
  function paint(t){
   if(!current)return;
   const f=frame(from,current,change,t,reduced()),target=clamp(current.hp*100/current.maxHp);
   red.style.width=f.red+'%';white.style.width=f.white+'%';green.style.width=f.green+'%';
   white.hidden=f.white<=f.red;green.hidden=f.green<=f.red;
   if(f.red===target&&f.white===target&&f.green===target){from=change=null;stopAnimation();}
   else if(requestFrame&&animation===null)animation=requestFrame(()=>{animation=null;if(!closed&&!host.hidden)paint(now());});
  }
  function hide(){stopAnimation();current=null;host.hidden=true;host.removeAttribute('aria-label');value.textContent=temp.textContent=ac.textContent='';for(const layer of [red,white,green,blue])layer.style.width='0%';last=from=change=null;return false;}
  function update(input){
   if(closed)return false;
   // Denegar por defecto: ningún dato ajeno llega al DOM, ni siquiera oculto.
   if(input?.characterId!==ownerId)return hide();
   const c=input.character;
   if(!c||![c.hp,c.maxHp,c.temporaryHp,c.armorClass].every(Number.isFinite)||c.maxHp<=0||c.hp<0||c.hp>c.maxHp||c.temporaryHp<0)return hide();
   if(!visible({...input,ownerId})){hide();last={hp:c.hp,maxHp:c.maxHp};return false;}
   const t=now();
   if(last&&(last.hp!==c.hp||last.maxHp!==c.maxHp)){
    // More damage updates the destination, without extending the original two-second hold.
    const consecutiveDamage=from&&change!==null&&from.maxHp===c.maxHp&&last.maxHp===c.maxHp&&from.hp>last.hp&&c.hp<last.hp&&t-change<2500;
    if(!consecutiveDamage){from=last;change=t;}
   }
   current={hp:c.hp,maxHp:c.maxHp};
   blue.style.width=clamp(c.temporaryHp/c.maxHp*100)+'%';blue.hidden=temp.hidden=c.temporaryHp===0;
   temp.textContent=c.temporaryHp?'+'+c.temporaryHp:'';value.textContent=c.hp+' / '+c.maxHp;
   shield.hidden=input.showAc!==true;ac.textContent=input.showAc===true?String(c.armorClass):'';
   host.setAttribute('aria-label',text.summary(c,input.showAc===true));
   host.style.left=input.position.x+'px';host.style.top=input.position.y+'px';host.hidden=false;
   paint(t);last={hp:c.hp,maxHp:c.maxHp};return true;
  }
  return Object.freeze({update,hide,close(){if(closed)return;hide();host.remove();closed=true;}});
 }
 return Object.freeze({visible,frame,create});
});
