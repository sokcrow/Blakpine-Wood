/* D&D 2014: manos, interacción y munición de ballestas para la partida local. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndArms=api;
})(globalThis,function(){
 'use strict';
 const has=(p,id)=>p?.features?.feats?.some(f=>f.id===id)===true;
 const gamePowderId='dnd-fantasy-powder',gameAmmoId='dnd-fantasy-ammo';
 const conjuredPactId='dnd-pact-weapon',pactFormsRanged=Object.freeze({shortbow:320,longbow:600,lightCrossbow:320,heavyCrossbow:400});
 const formId=w=>w?.id===conjuredPactId?w.pactForm:w?.id;
 const isGamePowder=w=>w?.id===gamePowderId;
 const num=(v,lo,hi)=>Number.isSafeInteger(v)&&v>=lo&&v<=hi;
 const validGamePowder=w=>isGamePowder(w)&&w?.tableProfile===true&&w.ability==='dex'&&w.ranged===true&&w.damageType==='piercing'&&
  typeof w.name==='string'&&w.name.length>0&&w.name.length<=48&&num(w.damageCount,1,4)&&[4,6,8,10,12].includes(w.damageDie)&&
  num(w.rangeFt,5,300)&&num(w.longRangeFt,w.rangeFt,1000)&&typeof w.loading==='boolean'&&typeof w.twoHanded==='boolean';
 const style=(p,id)=>p.features?.class?.styles?.includes(id)||p.features?.feats?.some(f=>f.style===id);
 const managed=p=>!!p?.attacks&&(p.features?.class?.subclassId==='kensei'||has(p,'dual-wielder')||has(p,'crossbow-expert')||style(p,'thrown-weapon-fighting')||style(p,'unarmed-fighting')||p.attacks.some(w=>isGamePowder(w)||w.id===conjuredPactId)||Array.isArray(p.hands));
 const shield=p=>p.features?.creation?.input?.shield===true;
 const thrownRange=Object.freeze({dagger:[20,60],handaxe:[20,60],lightHammer:[20,60],javelin:[30,120],spear:[20,60],trident:[20,60],dart:[20,60]});
 const throwRange=w=>w?.spellGenerated==='xge-hoja-sombria'?[20,60]:w&&Object.hasOwn(thrownRange,w.id)?thrownRange[w.id]:null;
 const crossbows=new Set(['lightCrossbow','handCrossbow','heavyCrossbow']);
 const weapon=(p,id)=>p.attacks?.find(w=>w.id===id);
 const item=(p,id)=>p.inventory?.items?.find(x=>x.id===id)||(weapon(p,id)?.spellGenerated?{id,quantity:p.warlockEffects?.[weapon(p,id).spellGenerated]?.dormant?0:1,sources:[]}:null);
 const requiresTwo=w=>w?.twoHanded===true||formId(w)==='lance'; // El montaje aún no está conectado al mapa.
 const handheld=w=>!!w&&w.id!=='unarmed'&&!w.natural&&!w.improvised&&!isGamePowder(w)&&!requiresTwo(w);
 const melee=w=>handheld(w)&&!w.ranged&&!w.longRangeFt&&w.rangeFt<=10;
 function held(p){
  const h=p.hands;
  if(Array.isArray(h)&&h.length===2){
   const result=h.map(id=>weapon(p,id)&&id!=='unarmed'&&weapon(p,id).natural!==true&&item(p,id)?.quantity?id:null);
   if(shield(p)||requiresTwo(weapon(p,result[0]))||requiresTwo(weapon(p,result[1]))||
    result[0]&&result[0]===result[1]&&item(p,result[0]).quantity<2)result[1]=null;
   if(shield(p)&&requiresTwo(weapon(p,result[0])))result[0]=null;
   return result;
  }
  const w=weapon(p,p.activeAttackId);
  return [w&&!w.natural&&w.id!=='unarmed'&&(!shield(p)||!requiresTwo(w))?w.id:null,null];
 }
 const handOf=(p,id)=>held(p).indexOf(id);
 const canUse=(p,w)=>!!w&&(!managed(p)||w.id==='unarmed'||w.natural===true||handOf(p,w.id)!==-1);
 const armorBonus=p=>!shield(p)&&has(p,'dual-wielder')&&held(p).every(id=>melee(weapon(p,id)))?1:0;
 const freeHand=(p,id)=>{
  const h=held(p);return !shield(p)&&h.filter(w=>w!==null).length===1&&h.includes(id);
 };
 function hasBolt(p){return (item(p,'crossbow-bolt')?.quantity||0)>0;}
 function grantGamePowder(s,{name,damageCount,damageDie,rangeFt,longRangeFt,loading,twoHanded,ammo,confirmed=false}={}){
  const p=s.player,profile={id:gamePowderId,name:typeof name==='string'?name.trim():'',tableProfile:true,ability:'dex',ranged:true,
   damageType:'piercing',damageCount,damageDie,rangeFt,longRangeFt,loading,twoHanded,proficient:false};
  if(s.creatureTurns||!p?.inventory||p.hp<=0||p.classId==='unassigned'||confirmed!==true||!num(ammo,0,999)||
   !validGamePowder(profile))throw Error('DND_FANTASY_GEAR');
  const n=JSON.parse(JSON.stringify(s)),a=n.player;
  a.attacks=a.attacks.filter(x=>!isGamePowder(x));a.attacks.push(profile);
  const rows=a.inventory.items.filter(x=>x.id!==gamePowderId&&x.id!==gameAmmoId);
  rows.push({id:gamePowderId,quantity:1,sources:['dm']},{id:gameAmmoId,quantity:ammo,sources:['dm']});
  a.inventory.items=rows;
  if(Array.isArray(a.hands)&&twoHanded&&a.hands.includes(gamePowderId)){
   a.hands=a.hands.map(id=>id===gamePowderId?null:id);
   if(a.activeAttackId===gamePowderId)a.activeAttackId=a.hands.find(Boolean)||a.attacks.find(w=>w.id==='unarmed')?.id||a.attacks[0].id;
  }
  n.revision++;return n;
 }
 function carryGamePowder(previous,next){
  const w=previous.attacks?.find(validGamePowder),owns=item(previous,gamePowderId);
  if(!w||owns?.quantity!==1||!owns.sources?.includes('dm')||!next.inventory)return next;
  const a=JSON.parse(JSON.stringify(next));
  a.inventory.items=a.inventory.items.filter(x=>x.id!==gamePowderId&&x.id!==gameAmmoId);
  a.inventory.items.push({id:gamePowderId,quantity:1,sources:['dm']},
   {id:gameAmmoId,quantity:item(previous,gameAmmoId)?.quantity||0,sources:['dm']});
  a.attacks=a.attacks.filter(x=>!isGamePowder(x));a.attacks.push({...w,proficient:false});
  if(Array.isArray(previous.hands)&&previous.hands.includes(gamePowderId)){
   const h=previous.hands.map(id=>a.attacks.some(x=>x.id===id)&&item(a,id)?.quantity?id:null);
   if(!w.twoHanded||!shield(a))a.hands=h;
   if(previous.activeAttackId===gamePowderId&&held(a).includes(gamePowderId))a.activeAttackId=gamePowderId;
  }
  return a;
 }
 function fireAllowed(p,w){
  if(!canUse(p,w))return false;
  if(isGamePowder(w))return validGamePowder(w)&&item(p,gamePowderId)?.quantity===1&&item(p,gameAmmoId)?.quantity>0&&
   (requiresTwo(w)?!shield(p)&&held(p).filter(Boolean).length===1:freeHand(p,w.id));
    if(w.id===conjuredPactId&&['shortbow','longbow'].includes(formId(w)))return !!item(p,'arrow')?.quantity;
  return !managed(p)||!crossbows.has(formId(w))||(w.id===conjuredPactId&&requiresTwo(w)?!shield(p)&&held(p).filter(Boolean).length===1:freeHand(p,w.id))&&hasBolt(p);
 }
 function expend(p,w){
  const usesBow=w?.id===conjuredPactId&&['shortbow','longbow'].includes(formId(w));
  if(!managed(p)||!w||!crossbows.has(formId(w))&&!isGamePowder(w)&&!usesBow)return;
  if(!fireAllowed(p,w))throw Error('DND_CROSSBOW_UNAVAILABLE');
  const row=item(p,isGamePowder(w)?gameAmmoId:usesBow?'arrow':'crossbow-bolt');
  if(row.quantity===1)p.inventory.items=p.inventory.items.filter(x=>x!==row);
  else row.quantity--;
 }
 function removeThrown(s,w,to){
  const p=s.player,h=held(p),i=h.indexOf(w.id),row=item(p,w.id);
  if(i<0||!row?.quantity||!throwRange(w))throw Error('DND_THROW_UNAVAILABLE');
  h[i]=null;p.hands=h;
  if(w.spellGenerated){const e=p.warlockEffects?.[w.spellGenerated];if(e)e.dormant=true;if(p.activeAttackId===w.id)p.activeAttackId=e?.previousAttackId??p.attacks.find(x=>!x.spellGenerated)?.id;return;}
  if(row.quantity===1)p.inventory.items=p.inventory.items.filter(x=>x!==row);
  else row.quantity--;
  if(h.some(Boolean))p.activeAttackId=h.find(Boolean);
  if(to)s.droppedWeapons=[...(s.droppedWeapons||[]),{id:w.id,floor:to.floor,x:to.x,z:to.z,sources:[...row.sources]}];
 }
 function recover(s,index,here,clear){
  const r=s.droppedWeapons?.[index],t=s.creatureTurns,p=s.player;
  if(!r||!weapon(p,r.id)||!p.inventory||!p.hp||p.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c))||
    r.floor!==here.floor||Math.hypot(r.x-here.x,r.z-here.z)>.3048*5+1e-8||clear(here,r)!==true||
    t&&(!t.active||t.order[t.at]!=='player'||t.surprised?.includes('player')||t.weaponInteraction))throw Error('DND_HANDS');
  const n=JSON.parse(JSON.stringify(s)),row=item(n.player,r.id);
  if(row)row.quantity++;else n.player.inventory.items.push({id:r.id,quantity:1,sources:[...r.sources]});
  n.droppedWeapons.splice(index,1);
  if(t)n.creatureTurns.weaponInteraction=true;
  n.revision++;return n;
 }
 function attackLimit(p,w){
  if(p.warlockEffects?.slow||w?.spellAttack)return 1;
  const thr=p.features?.class?.choices?.invocations?.includes('thirsting-blade')||p.features?.feats?.some(f=>f.invocation==='thirsting-blade');
  const amount=Math.max(p.features?.class?.extraAttack??1,thr&&w?.id&&p.pactWeaponId===w.id?2:1);
  return Number.isInteger(amount)&&amount>=1&&amount<=4?amount:1;
 }
 const usingLoading=(p,w)=>crossbows.has(formId(w))?!(has(p,'crossbow-expert')&&w.proficient===true):
  isGamePowder(w)&&w.loading&&!has(p,'gunner');
 function canAttackMore(p,t,w){
  return managed(p)&&!!t?.weaponAttackCount&&t.weaponAttackCount<attackLimit(p,w)&&
   (!usingLoading(p,w)||!t.loadingShots?.includes(w.id));
 }
 function recordAttack(p,t,w){
  if(!managed(p))return;
  t.weaponAttackCount=(t.weaponAttackCount||0)+1;
  if(usingLoading(p,w))t.loadingShots=[...(t.loadingShots||[]),w.id];
  if(handheld(w)){const h=handOf(p,w.id);if(h!==-1)t.armsTriggers=[...(t.armsTriggers||[]),{id:w.id,hand:h}];}
 }
 function bonusWeapon(p,t,mode){
  if(!managed(p)||weapon(p,p.activeAttackId)?.spellAttack)return null;
  const h=held(p),marks=t?.armsTriggers||[];
  if(mode==='hand-crossbow-bonus')return has(p,'crossbow-expert')&&marks.some(x=>handheld(weapon(p,x.id)))&&
   h.includes('handCrossbow')&&fireAllowed(p,weapon(p,'handCrossbow'))?weapon(p,'handCrossbow'):null;
  if(!['two-weapon','throw-offhand'].includes(mode))return null;
  const qualifies=w=>melee(w)&&(w.light===true||has(p,'dual-wielder'));
  const trigger=marks.find(x=>qualifies(weapon(p,x.id))&&qualifies(weapon(p,h[1-x.hand])));
  const w=trigger?weapon(p,h[1-trigger.hand]):null;return mode!=='throw-offhand'||throwRange(w)?w:null;
 }
 function usablePrimary(p,id){
  const w=weapon(p,id);return canUse(p,w);
 }
 function drawToThrow(s,id,{technique=false}={}){
  const p=s.player,h=held(p),w=weapon(p,id),t=s.creatureTurns;
  if(!technique&&!style(p,'thrown-weapon-fighting')||!throwRange(w)||!item(p,id)?.quantity||!p.hp||
   t&&(!t.active||t.order[t.at]!=='player'||t.surprised?.includes('player')))throw Error('DND_THROW_UNAVAILABLE');
  if(h.includes(id))return {...JSON.parse(JSON.stringify(s)),player:{...JSON.parse(JSON.stringify(p)),activeAttackId:id}};
  const index=h.findIndex((v,i)=>v===null&&(i===0||!shield(p)&&!h[0]||!shield(p)&&!requiresTwo(weapon(p,h[0]))));
  if(index<0)throw Error('DND_HANDS');
  h[index]=id;
  const n=JSON.parse(JSON.stringify(s));n.player.hands=h;n.player.activeAttackId=id;return n;
 }
 function configure(s,{change,hand,planned,spendAction=false}={}){
  const p=s.player,t=s.creatureTurns,h=held(p);
  if(!p.inventory||!p.hp||p.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c))||
   !['draw','stow'].includes(change)||![0,1,2].includes(hand)||!Array.isArray(planned)||planned.length!==2||
   hand===2&&!has(p,'dual-wielder')||
   t&&(!t.active||t.order[t.at]!=='player'||t.surprised?.includes('player')||
    (spendAction?t.actionsUsed?.includes('player'):t.weaponInteraction===true)))throw Error('DND_HANDS');
  const hands=hand===2?[0,1]:[hand];
  for(const i of hands){
   if(change==='draw'){
    const id=planned[i],w=weapon(p,id);
    if(h[i]!==null||!w||w.natural||id==='unarmed'||w.improvised||!item(p,id)?.quantity||
     hand===2&&requiresTwo(w))throw Error('DND_HANDS');
    h[i]=id;
   }else{
    if(h[i]===null||hand===2&&requiresTwo(weapon(p,h[i])))throw Error('DND_HANDS');
    h[i]=null;
   }
  }
  if(h[1]!==null&&shield(p)||h.every(Boolean)&&(h.some(id=>requiresTwo(weapon(p,id)))||h[0]===h[1]&&item(p,h[0]).quantity<2)||
   h[1]!==null&&requiresTwo(weapon(p,h[1]))||h[0]!==null&&shield(p)&&requiresTwo(weapon(p,h[0])))throw Error('DND_HANDS');
  const n=JSON.parse(JSON.stringify(s));n.player.hands=h;
  if(!usablePrimary(n.player,n.player.activeAttackId))n.player.activeAttackId=h.find(Boolean)||n.player.attacks.find(a=>a.id==='unarmed')?.id||n.player.activeAttackId;
  if(t){if(spendAction)n.creatureTurns.actionsUsed=[...(t.actionsUsed||[]),'player'];else n.creatureTurns.weaponInteraction=true;}
  n.revision++;return n;
 }
 const somaticHandsFull=p=>{const h=held(p);return shield(p)?h.some(Boolean):h.every(Boolean);};
 return Object.freeze({conjuredPactId,pactFormsRanged,gamePowderId,gameAmmoId,isGamePowder,validGamePowder,grantGamePowder,carryGamePowder,somaticHandsFull,managed,held,canUse,usablePrimary,armorBonus,crossbows,fireAllowed,expend,canAttackMore,recordAttack,bonusWeapon,configure,drawToThrow,throwRange,removeThrown,recover});
});
