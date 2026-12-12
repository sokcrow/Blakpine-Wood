/* Catálogo mecánico SRD 5.1 y ejemplares independientes para encuentros del DM. */
(function(root,factory){const n=typeof module==='object'&&module.exports;const api=factory(n?require('./fh-dnd-content-2014.js'):root.FHDndContent2014,n?require('./fh-dnd-combat.js'):root.FHDndCombat,n?require('./fh-dnd-creature-traits.js'):root.FHDndCreatureTraits,n?require('./fh-dnd-capacities.js'):root.FHDndCapacities,n?require('./fh-dnd-starting-equipment.js'):root.FHDndStartingEquipment,n?require('./fh-dnd-rules.js'):root.FHDndRules,n?require('./fh-dnd-arms.js'):root.FHDndArms,n?require('./fh-dnd-sheet.js'):root.FHDndSheet);if(n)module.exports=api;else root.FHDndBestiary=api;})(globalThis,function(D,B,T,C,K,R,A,S){
 'use strict';const copy=v=>JSON.parse(JSON.stringify(v)),types=['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'];
 function damageRange(parts){let min=0,max=0;for(const d of parts||[]){if(/^\d+$/.test(String(d.dice))){const flat=Number(d.dice);if(!Number.isSafeInteger(flat)||flat>100000)throw Error('DND_DAMAGE_INVALID');min+=flat;max+=flat;continue;}const m=String(d.dice||'').replace(/\s/g,'').match(/^(\d+)d(\d+)([+-]\d+)?$/);if(!m||+m[1]<1||+m[1]>100||+m[2]<2||+m[2]>100)throw Error('DND_DAMAGE_INVALID');min+=Math.max(0,+m[1]+ +(m[3]||0));max+=Math.max(0,+m[1]*+m[2]+ +(m[3]||0));}return {min,max};}
 function rechargeProbability(usage,referenceLabel=''){
  if(usage?.type==='recharge on roll'){
   const die=typeof usage.dice==='string'&&/^1d([2-9]|[1-9]\d)$/.exec(usage.dice);
   const faces=die?Number(die[1]):0,min=usage.min_value;
   return Number.isInteger(min)&&min>=1&&min<=faces?(faces-min+1)/faces:null;
  }
  if(usage!=null)return null;
  // Algunas acciones manuales del SRD solo traen la recarga en su encabezado.
  const printed=referenceLabel.match(/\(\s*recarga\s+([1-6])(?:\s*[–-]\s*([1-6]))?\s*\)/i);
  if(!printed)return null;
  const min=Number(printed[1]),max=Number(printed[2]||printed[1]);
  return max>=min?(max-min+1)/6:null;
 }
 function attackPlan(actor,actionId){const actions=(actor.actions||[]).filter(a=>a.id!==actor.martialDisarmed),action=actions.find(a=>a.id===actionId);if(!action)throw Error('DND_MONSTER_ACTION_MANUAL');if(Number.isFinite(action.attack_bonus)&&action.damage?.length&&!action.usage)return [action];if(action.originalName!=='Multiattack'||action.multiattack_type!=='actions'||!action.actions?.length)throw Error('DND_MONSTER_ACTION_MANUAL');const plan=[];for(const part of action.actions){const item=actions.find(a=>a.originalName===part.action_name);if(!item||!Number.isSafeInteger(part.count)||part.count<1||part.count>10||!Number.isFinite(item.attack_bonus)||!item.damage?.length||item.usage)throw Error('DND_MONSTER_ACTION_MANUAL');for(let i=0;i<part.count;i++)plan.push(item);}if(plan.length>20)throw Error('DND_MONSTER_ACTION_MANUAL');return plan;}
 function damageParts(actor,action){return actor.bestiaryId==='aboleth'&&action.id==='action-1'?action.damage.filter(d=>d.type==='bludgeoning'):action.damage;}
 function rangeByType(actor,plan,{includeDice=false}={}){
  const ranges=new Map(),magical=T.magicAttack(actor);
  for(const action of plan)for(const part of damageParts(actor,action)){
   const isMagic=magical||action.magical===true||part.magical===true,key=part.type+'|'+isMagic;
   const row=ranges.get(key)||{type:part.type,magical:isMagic,min:0,max:0};
   const r=damageRange([part]);row.min+=r.min;row.max+=r.max;if(includeDice)(row.dice??=[]).push(String(part.dice).replace(/\s/g,''));ranges.set(key,row);
  }
  return [...ranges.values()];
 }
 function actionRange(actor,actionId){return damageRange(attackPlan(actor,actionId).flatMap(a=>damageParts(actor,a)));}
 function moistenSkin(state,id){if(!B.validState(state))throw Error('DND_ENCOUNTER_INVALID');const next=copy(state),actor=id==='player'?next.player:next.actors[id];if(!actor?.abolethDisease)throw Error('DND_ENCOUNTER_INVALID');actor.abolethDisease.drySeconds=0;next.revision++;return next;}
 function availableActions(actor){if(actor?.summonedMagic?.bond==='familiar'&&!actor.chainBond?.invested)return [];return (actor.actions||[]).filter(a=>{try{attackPlan(actor,a.id);return true;}catch{return false;}});}
 function recordObservation(state,monsterId,{notes='',actionId=null}={}){if(!B.validState(state)||!Object.hasOwn(D.monsters,monsterId)||typeof notes!=='string'||notes.length>4000)throw Error('DND_JOURNAL_INVALID');const next=copy(state),book=next.bestiary||(next.bestiary={carried:true,entries:{}});if(!book.entries||typeof book.entries!=='object'||Array.isArray(book.entries))throw Error('DND_JOURNAL_INVALID');const key='species-'+monsterId,old=Object.hasOwn(book.entries,key)?book.entries[key]:{};const entry={...old,monsterId,notes,attacks:{...old.attacks}};if(actionId!==null){const actor=instantiate(monsterId),plan=attackPlan(actor,actionId);entry.attacks[actionId]={actionId,count:plan.length,...actionRange(actor,actionId),byType:rangeByType(actor,plan)};}book.entries[key]=entry;next.revision++;return next;}
 function setEnvironment(state,id,underwater){if(!B.validState(state)||typeof underwater!=='boolean')throw Error('DND_ENCOUNTER_INVALID');const next=copy(state),actor=id==='player'?next.player:next.actors[id];if(!actor)throw Error('DND_ENCOUNTER_INVALID');actor.creatureEnvironment={underwater};next.revision++;return next;}
 function search({query='',type='',maxCr=30}={},names={}){const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return Object.values(D.monsters).filter(m=>(!type||m.type===type)&&m.cr<=Number(maxCr)&&norm(names[m.id]||m.id).includes(norm(query))).sort((a,b)=>(names[a.id]||a.id).localeCompare(names[b.id]||b.id,'es'));}
 function instantiate(id){const m=Object.hasOwn(D.monsters,id)?D.monsters[id]:null;if(!m)throw Error('DND_MONSTER_UNKNOWN');const clean=list=>list.filter(v=>types.includes(v));const p=B.combatant({hp:m.hp,armorClass:m.armorClass,abilities:m.abilities,speedFt:parseInt(m.speed.walk)||0,resistances:clean(m.resistances),immunities:clean(m.immunities),vulnerabilities:clean(m.vulnerabilities)});p.bestiaryId=id;p.creatureType=m.type;p.conditions=[];p.saveBonuses=Object.fromEntries(Object.entries(m.proficiencies).filter(([k])=>k.startsWith('saving-throw-')).map(([k,v])=>[k.slice(13),v]));p.conditionImmunities=[...m.conditionImmunities];p.conditionalDefenses={resistances:m.resistances.filter(v=>!types.includes(v)),immunities:m.immunities.filter(v=>!types.includes(v))};p.actions=copy(m.actions);return p;}
 function add(state,id,instanceId){if(!B.validState(state)||typeof instanceId!=='string'||!/^[A-Za-z0-9-]{1,80}$/.test(instanceId)||Object.hasOwn(state.actors,instanceId)||instanceId==='player')throw Error('DND_ENCOUNTER_INVALID');const next=copy(state);next.actors[instanceId]=instantiate(id);if(next.creatureTurns)next.creatureTurns.order.push(instanceId);next.revision++;return next;}
 function adjust(state,id,amount,healing=false,options={}){if(!B.validState(state)||!Number.isSafeInteger(amount)||amount<0||amount>100000)throw Error('DND_ENCOUNTER_INVALID');const next=copy(state),target=id==='player'?next.player:next.actors[id];if(!target)throw Error('DND_ENCOUNTER_INVALID');
  if(healing){if(!T.mayHeal(target))throw Error('DND_TRAIT_HEALING_BLOCKED');target.hp=Math.min(target.maxHp,target.hp+amount);}
  else if(options.type){const r=B.resolveTurnDamage(next,id,[{type:options.type,amount}],options);B.copyDamageResult(target,r);next.lastTraitEvent={id:'damage',targetId:id,...r,target:undefined};}
  else {const r=B.absorbDamage(target,amount);if(r.hp===0){const form=Object.values(target.warlockEffects||{}).find(e=>e.original&&e.beast);if(form)form.overflow=Math.max(0,amount-r.absorbed-target.hp);}target.hp=r.hp;target.temporaryHp=r.temporaryHp;}
  if(!B.dodgeEligible(target))delete target.dodging;
  if(target.hp===0&&target.spellcasting)target.spellcasting.concentration=null;next.revision++;return next;
 }
 const actorAt=(state,id)=>id==='player'?state.player:Object.hasOwn(state.actors,id)?state.actors[id]:null;
 const webAction=(actor,actionId)=>actor?.bestiaryId==='giant-spider'&&
  actor.actions?.find(a=>a.id===actionId&&a.originalName==='Web')||null;
 function canAct(actor){
  return !!actor&&!actor.jarDormant&&actor.jarBound?.phase!=='container'&&actor.hp>0&&!actor.shellDefense&&!['incapacitated','paralyzed','stunned','unconscious','petrified'].some(id=>actor.conditions?.includes(id));
 }
 function ownActionAvailable(state,id){
  const t=state.creatureTurns;
  return !!t?.active&&t.order[t.at]===id&&!t.surprised?.includes(id)&&!t.actionsUsed?.includes(id)&&canAct(actorAt(state,id))&&B.turnChoiceAllowed(state,id,'action')&&!(B.hasWarlockEffect(actorAt(state,id),'slow')&&t.bonusActionsUsed?.includes(id));
 }
 const canReact=(state,id)=>B.reactionAvailable(state,id);
 function consumeTurnResource(state,key,id){
  const t=state.creatureTurns;
  t[key]=[...new Set([...(t[key]||[]),id])];
 }
 const validEvent=(state,request)=>B.validState(state)&&request?.revision===state.revision&&typeof request.id==='string'&&request.id.length>0&&request.id.length<=120&&
  !(state.traitActions||[]).includes(request.id)&&!(state.encounterActions||[]).includes(request.id);
 function spendReaction(state,request){
  if(!validEvent(state,request)||!canReact(state,request.actorId))throw Error('DND_REACTION_UNAVAILABLE');
  const next=copy(state);
  consumeTurnResource(next,'reactionsUsed',request.actorId);
  next.revision++;
  next.traitActions=[...(next.traitActions||[]),request.id].slice(-200);
  return next;
 }
 const secondChanceKey='feat:second-chance';
 function secondChanceBalance(actor){return actor?.features?.feats?.some(f=>f.id==='second-chance')?
  C?.balances(actor).find(r=>r.key===secondChanceKey)?.remaining||0:0;}
 function attackHit(roll,bonus,ac){return roll===20||roll!==1&&roll+bonus>ac;}
 function duelistBonus(target){
  if(!(target.abilities?.dex>=13)||!target.features?.feats?.some(f=>f.id==='defensive-duelist'))return 0;
  const equipped=target.attacks?.find(weapon=>weapon.id===target.activeAttackId);
  if(!equipped?.proficient||equipped.natural||A?.canUse(target,equipped)===false)return 0;
  // Martial Arts can also set the sheet's finesse flag. That changes the ability,
  // not the properties of a catalog weapon. Manual weapons keep their own flag.
  const known=Object.hasOwn(K?.weapons||{},equipped.id)?K.weapons[equipped.id]:null;
  return (known?known.ability==='finesse':equipped.finesse===true)?R.proficiency(target.level):0;
 }
 function seesInvisible(actor,feet){
  const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;if(E?.statusFlag(actor,'seeInvisible')||Number.isFinite(feet)&&E?.truesightFt(actor)>0&&feet<=E.truesightFt(actor))return true;
  if(B.hasStyle(actor,'blind-fighting')&&Number.isFinite(feet)&&feet<=10+1e-8)return true;
  const senses=D.monsters[actor?.bestiaryId]?.senses;
  return Number.isFinite(feet)&&['blindsight','truesight'].some(key=>{
   const n=Number(String(senses?.[key]||'').match(/^([0-9]+) ft/)?.[1]);return n>0&&feet<=n+1e-8;
  });
 }
 function guardEligible(state,request,kind){
  const p=state.player,h=A?.held(p)||[],shield=p.features?.creation?.input?.shield===true;
  return canReact(state,'player')&&request.actorId!=='player'&&request.targetId!=='player'&&
   !!state.actors[request.targetId]?.mapParticipant&&request.context?.guardCanSee===true&&
   request.context?.guardNearAlly===true&&B.hasStyle(p,kind)&&
   (kind==='protection'?shield:shield||h.some(id=>id&&Object.hasOwn(K.weapons,id)));
 }
 function shieldReactionResource(actor){
  if(!S.valid(actor)||actor.arcaneDeflection||actor.warlockEffects?.shield)return null;
  const spells=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions;
  const grants=spells?.grants(actor).filter(g=>g.id==='shield'&&!g.ritualOnly)||[],balances=C.balances(actor);
  for(const g of grants){
   if(!g.ignoreComponents&&(actor.conditions?.includes('silenced')||A?.somaticHandsFull(actor)&&!actor.features?.feats?.some(f=>f.id==='war-caster')))continue;
   if(g.uses===null&&g.origin!=='class')return {key:null,level:1};
   const innate=balances.find(x=>x.key===g.resourceKey&&x.remaining>0);
   if(innate)return {key:innate.key,level:1};
   if(g.slotCasting===false||g.classSlotsOnly&&actor.classId!==g.classId)continue;
   const slot=balances.filter(x=>x.key.startsWith('class:slot:')&&x.remaining>0).sort((a,b)=>Number(a.key.split(':').at(-1))-Number(b.key.split(':').at(-1)))[0];
   if(slot)return {key:slot.key,level:Number(slot.key.split(':').at(-1))};
  }
  return null;
 }
 function rollAgainst(state,request,flags,bonus,source,target,{random,chooseReaction,chooseLuck,allyFortune,chooseGuard,melee=false,now,sanctuaryResolved=false,sanctuaryBlocked=false}){
  if(sanctuaryBlocked||!sanctuaryResolved&&!B.sanctuaryAllows(source,target,{random}))return {roll:0,dice:[],hit:false,bane:0};
  const rollFlags={...flags,disadvantage:flags.disadvantage||request.context?.underwaterDisadvantage===true||B.hiddenFrom(target,request.actorId)||source.martialGoad&&request.targetId!=='player'||source.martialFear&&request.context?.fearSourceVisible===true,targetSeesAttacker:request.context?.targetSeesAttacker===true,unseenAttacker:request.context?.unseenAttacker===true,distanceFt:request.context?.distanceFt,fearSourceVisible:request.context?.fearSourceVisible===true,
   attackerSeesTarget:request.context?.attackerSeesTarget===true||seesInvisible(source,request.context?.distanceFt),
   sourceSeen:request.context?.targetSeesAttacker===true,random};
  const guard=guardEligible(state,request,'protection')&&chooseGuard?.({kind:'protection'})===true;
  if(guard){rollFlags.disadvantage=true;consumeTurnResource(state,'reactionsUsed','player');}
  if(target.martialDistracted&&request.actorId!=='player'){rollFlags.advantage=true;delete target.martialDistracted;}
  const raw=B.rollAttack(source,target,{...rollFlags,allyFortune:(r,adv)=>allyFortune?.(state,request.actorId,r,adv,'ataque de aliado')||r});
  if(raw.guided)rollFlags.advantage=true;
  if(raw.disrupted)rollFlags.disadvantage=true;
  if(guard)raw.fightingGuard='protection';
  const first=request.targetId==='player'?B.incomingFortune(target,raw,{choose:chooseLuck,random}):raw;
  const extra=(target.evasiveAC||request.context?.evasiveAC||0)+(target.martialBait?.ac||0);
  const bane=B.attackPenalty(source,k=>B.rollDie(k,random)),net=bonus-bane;
  if(bane)first.bane=bane;
  const decoy=B.attackDecoy(source,target,{distanceFt:request.context?.distanceFt,canSee:request.context?.attackCannotSee!==true,now});
  if(decoy){const redirected=B.decoyResult(B.attackDecoy(source,target,{distanceFt:request.context?.distanceFt,canSee:request.context?.attackCannotSee!==true,now,face:B.rollDie(20,random)}),first.roll,net);if(redirected){B.consumeDecoy(target,redirected);return {...first,hit:false,decoy:redirected};}}
  const hit=attackHit(first.roll,net,B.armorClass(target)+extra);
  if(!hit||typeof chooseReaction!=='function')return {...first,hit};
  const paladin=state.player,glory=paladin.features?.class?.subclassId==='glory'&&paladin.level>=15&&canReact(state,'player')&&
   (request.targetId==='player'?request.context?.targetSeesAttacker===true:request.context?.gloryNearTarget===true&&request.context?.gloryTargetVisible===true)&&
   C.balances(paladin).some(x=>x.key==='class:glorious-defense'&&x.remaining>0);
  if(glory&&first.roll!==20){
   const acBonus=Math.max(1,R.modifier(paladin.abilities.cha));
   if(chooseReaction(Object.freeze({id:'glorious-defense',actorId:'player',attackerId:request.actorId,targetId:request.targetId,acBonus}))===true){
    paladin.features=C.spend(paladin,'class:glorious-defense').features;consumeTurnResource(state,'reactionsUsed','player');
    const stillHits=attackHit(first.roll,net,B.armorClass(target)+extra+acBonus);
    return {...first,hit:stillHits,reaction:{id:'glorious-defense',acBonus,prevented:!stillHits}};
   }
  }
  if(!canReact(state,request.targetId))return {...first,hit};
  const event={actorId:request.targetId,attackerId:request.actorId};
  const shieldResource=shieldReactionResource(target);
  if(shieldResource&&first.roll!==20&&chooseReaction(Object.freeze({...event,id:'shield',acBonus:5,slotLevel:shieldResource.level}))===true){
   if(shieldResource.key)target.features=C.spend(target,shieldResource.key).features;
   consumeTurnResource(state,'reactionsUsed',request.targetId);
   (target.warlockEffects||(target.warlockEffects={})).shield={owner:request.targetId,actionId:request.id+':shield',level:shieldResource.level,concentrating:false,expires:Number.isFinite(now)?now+.1:Number.MAX_SAFE_INTEGER,untilTurnStart:true};
   B.breakFade(target);B.breakSpellVeil(target);B.reveal(target);
   return {...first,hit:attackHit(first.roll,net,B.armorClass(target)+extra),reaction:{id:'shield',acBonus:5}};
  }
  if(target.features?.class?.subclassId==='war-magic'&&target.level>=2&&first.roll!==20&&
   chooseReaction(Object.freeze({...event,id:'arcane-deflection',acBonus:2}))===true){
   consumeTurnResource(state,'reactionsUsed',request.targetId);
   const turns=state.creatureTurns,at=turns.order.indexOf(request.targetId);
   target.arcaneDeflection={untilRound:turns.round+(at<=turns.at?1:0)};
   return {...first,hit:attackHit(first.roll,net,B.armorClass(target)+extra+2),reaction:{id:'arcane-deflection',acBonus:2}};
  }
  const acBonus=melee?duelistBonus(target):0;
  if(acBonus&&chooseReaction(Object.freeze({...event,id:'defensive-duelist',acBonus}))===true){
   consumeTurnResource(state,'reactionsUsed',request.targetId);
   return {...first,hit:attackHit(first.roll,net,B.armorClass(target)+extra+acBonus),reaction:{id:'defensive-duelist',acBonus}};
  }
  if(request.context?.targetSeesAttacker!==true||!secondChanceBalance(target)||
    chooseReaction(Object.freeze({...event,id:'second-chance'}))!==true)return {...first,hit};
  const second=B.rollAttack(source,target,rollFlags);
  target.features=C.spend(target,secondChanceKey).features;
  consumeTurnResource(state,'reactionsUsed',request.targetId);
  return {...second,hit:attackHit(second.roll,bonus-B.attackPenalty(source,k=>B.rollDie(k,random)),B.armorClass(target)+extra),reaction:{id:'second-chance',originalRoll:first.roll}};
 }
 // Las posiciones proceden del adaptador del mapa, no del catálogo.
 const position=p=>p&&Number.isInteger(p.floor)&&p.floor>=0&&Number.isFinite(p.x)&&Number.isFinite(p.z);
 const hasFeat=(actor,id)=>actor.features?.feats?.some(f=>f.id===id)===true;
 const sizes=['tiny','small','medium','large','huge','gargantuan'];
 const crusherAxes=[[0,-1,'Norte'],[1,-1,'Noreste'],[1,0,'Este'],[1,1,'Sureste'],
  [0,1,'Sur'],[-1,1,'Suroeste'],[-1,0,'Oeste'],[-1,-1,'Noroeste']];
 function crusherDestinations(state,target,from,result,{origin,canTraverse,isOccupied=()=>false}={}){
  if(!B.crusherHit(state,result)||state.creatureTurns.crusherUsed===true||!target?.hp||
   !position(origin)||!position(from)||origin.floor!==from.floor||typeof canTraverse!=='function')return [];
  const source=D.monsters[target.bestiaryId];
  const sourceSize=sizes.indexOf(state.player.features?.race?.size||'medium'),targetSize=sizes.indexOf(source?.size);
  if(sourceSize<0||targetSize<0||targetSize>sourceSize+1)return [];
  return crusherAxes.flatMap(([dx,dz,label],i)=>{
   const step=1.524/Math.hypot(dx,dz),to={floor:from.floor,x:from.x+dx*step,z:from.z+dz*step};
   return Math.hypot(origin.x-to.x,origin.z-to.z)>=.55&&isOccupied(to)!==true&&canTraverse(from,to,'forced')===true?
    [{id:String(i+1),label,to}]:[];
  });
 }
 function applyCrusherCritical(state,target,result){
  if(target.hp>0&&result.critical===true&&B.crusherHit(state,result))target.crusherAdvantage=true;
 }
 function opportunityWeapon(actor){
  const weapon=actor.attacks?.find(w=>w.id===actor.activeAttackId);
  if(!weapon||weapon.spellAttack||weapon.spellGenerated&&actor.warlockEffects?.[weapon.spellGenerated]?.dormant)return null;
  const meleeThrown=['dagger','handaxe','lightHammer','javelin','spear','trident'].includes(weapon.id);
  if(A?.canUse(actor,weapon)===false)return null;
  const reach=meleeThrown?5:!weapon.ranged&&!weapon.longRangeFt&&weapon.rangeFt<=10?weapon.rangeFt:null;
  return reach>0?{reach,meleeThrown,entry:hasFeat(actor,'polearm-master')&&['glaive','halberd','pike','quarterstaff','spear'].includes(weapon.id)}:null;
 }
 function reachCrossings(origin,from,to,reach){
  const x=from.x-origin.x,z=from.z-origin.z,dx=to.x-from.x,dz=to.z-from.z;
  const a=dx*dx+dz*dz,b=2*(x*dx+z*dz),c=x*x+z*z-(reach*.3048)**2;
  const disc=b*b-4*a*c;
  if(!(a>0&&disc>1e-12))return [];
  const q=Math.sqrt(disc);
  // Salir desde el borde (t=0) provoca; llegar y quedarse en el borde no es una salida.
  const entry=(-b-q)/(2*a),exit=(-b+q)/(2*a),epsilon=1e-9;
  return [
   ...(entry>epsilon&&entry<=1+epsilon?[{kind:'entry',t:Math.min(1,entry)}]:[]),
   ...(exit>=-epsilon&&exit<1-epsilon?[{kind:'exit',t:Math.max(0,exit)}]:[])
  ].map(({kind,t})=>({kind,t,position:{floor:from.floor,x:from.x+dx*t,z:from.z+dz*t}}));
 }
 function practiceCreature(state,id,where){
  if(!position(where)||state.creatureTurns||Object.keys(state.actors).length||!canAct(state.player)||state.player.classId==='unassigned')throw Error('DND_OPPORTUNITY_UNAVAILABLE');
  const next=add(state,'goblin',id);
  next.actors[id].opportunityPractice={position:{floor:where.floor,x:where.x,z:where.z},attitude:'hostile'};
  return next;
 }
 function reactWithMelee(next,mover,weapon,{random=Math.random,chooseSmite,chooseSmiteProne,chooseElven,choosePiercer,chooseSavage,chooseSlasher,chooseOrcFury,chooseLuck,choosePrecision,chooseWeaponReroll,now}={}){
  const reactor=next.player;
  const meleeActor=weapon.meleeThrown?{...reactor,attacks:reactor.attacks.map(a=>a.id===reactor.activeAttackId?{...a,ranged:false,rangeFt:5,longRangeFt:null}:a)}:reactor;
  const profile=B.attackProfile(meleeActor),roll=B.rollAttack(reactor,mover,{random,ability:profile.ability,chooseElven,chooseLuck,sourceSeen:seesInvisible(mover,weapon.reach),
   disadvantage:profile.disadvantage||B.waterWeapon(reactor,profile,weapon.reach).disadvantage});
  const picks=roll.roll!==1&&!B.attackCritical(mover,reactor,'player',roll.roll)?B.superiority(reactor,'precision-attack'):[];
  const key=picks.length?choosePrecision?.({roll:roll.roll,total:roll.roll+profile.attackBonus,sources:picks}):null;
  const precision=picks.some(x=>x.key===key)?B.spendManeuver(reactor,'precision-attack',{choose:()=>key,random}):null;
  const penalty=B.attackPenalty(reactor,k=>B.rollDie(k,random));
  const net=profile.attackBonus+(precision?.face||0)-penalty,eligible=B.attackDecoy(reactor,mover,{distanceFt:weapon.reach,now}),decoy=eligible?B.decoyResult(B.attackDecoy(reactor,mover,{distanceFt:weapon.reach,now,face:B.rollDie(20,random)}),roll.roll,net):null;if(decoy)B.consumeDecoy(mover,decoy);
  const hit=!decoy&&B.attackHits({...profile,attackBonus:net},mover,roll.roll,reactor,'player'),critical=hit&&B.attackCritical(mover,reactor,'player',roll.roll);
  let damage=0,piercerRerolled=false,savageUsed=false,orcFuryUsed=false,trigger=null,poison=null,smite=null;
  if(hit){
   const die=()=>B.rollDie(profile.damageDie,random);
   let rolled=Array.from({length:profile.damageCount},die);
   const savage=B.canRerollSavage(meleeActor,next,'player')?B.chooseSavageDamage(rolled,profile.damageDie,chooseSavage,die):null;
   if(savage){if(savage.useNew)rolled=savage.rolled;savageUsed=true;consumeTurnResource(next,'savageUsed','player');}
   if(B.weaponReroll(profile,reactor))rolled=rolled.map((face,index)=>face<=2&&chooseWeaponReroll?.({face,index,sides:profile.damageDie})===true?die():face);
   if(B.piercerCritical(reactor,profile,critical))rolled.push(die());
   if(B.canOrcFury(reactor,profile)&&chooseOrcFury?.()===true){
    rolled.push(die());reactor.features=C.spend(reactor,'feat:orcish-fury').features;orcFuryUsed=true;
   }
   if(typeof choosePiercer==='function'&&B.canRerollPiercer(reactor,profile,next,'player')){
    const index=B.choosePiercerDie(rolled,profile.damageDie,choosePiercer);
    if(index!==null){
     rolled[index]=die();piercerRerolled=true;consumeTurnResource(next,'piercerUsed','player');
    }
   }
   const base=critical?(profile.damageCount+(orcFuryUsed?1:0))*profile.damageDie:0;
   const weaponExtras=B.weaponSpellDice(reactor,profile),extraRolls=weaponExtras.map(d=>B.rollDamage(d.count,d.sides,0,{random,critical:critical&&d.sign>0})),sizeAt=weaponExtras.findIndex(d=>d.id==='enlarge-reduce'),sizeDamage=sizeAt<0?0:weaponExtras[sizeAt].sign*extraRolls[sizeAt];
   const raw=Math.max(sizeDamage<0?1:0,sizeDamage+rolled.reduce((sum,face)=>sum+face,base+profile.damageBonus+B.hexbladeDamage(mover,reactor,'player')));
   const packets=[{type:profile.damageType,amount:raw,rolledDice:true}];for(let i=0;i<weaponExtras.length;i++)if(weaponExtras[i].id!=='enlarge-reduce')packets.push({type:weaponExtras[i].type,amount:extraRolls[i],magical:true,rolledDice:true});
   if(B.hexDamageFrom(mover,reactor,'player'))packets.push({type:'necrotic',amount:B.rollDie(6,random)+(critical?6:0),magical:true});
   const spellActions=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions,riders=spellActions?.attackRiders(next,'player',mover.mapParticipant?.instanceId??Object.keys(next.actors).find(id=>next.actors[id]===mover),{weapon:true,melee:true,weaponType:profile.damageType,weaponId:profile.id,distanceFt:weapon.reach,critical,now,random});if(riders)packets.push(...riders.packets);
   const result=B.resolveDamage(mover,packets,{sourceActor:reactor,attack:true,magical:profile.magical===true,critical,random});
   B.copyDamageResult(mover,result);damage=result.damage;if(riders)spellActions.finishAttackRiders(next,'player',mover.mapParticipant?.instanceId??Object.keys(next.actors).find(id=>next.actors[id]===mover),riders,{now,random});
   trigger={hit,critical,damageType:profile.damageType,defeated:mover.hp===0};
   if(typeof chooseSlasher==='function'&&B.slasherSlowAvailable(next.player,next,trigger)&&chooseSlasher()===true)trigger.slasherSlow=true;
   B.applySlasher(next,mover,trigger);applyCrusherCritical(next,mover,trigger);
   smite=B.eldritchSmite(next,mover.mapParticipant?.instanceId,{weaponId:reactor.activeAttackId,hit,critical,
    size:D.monsters[mover.bestiaryId]?.size,choose:chooseSmite,chooseProne:chooseSmiteProne,random});
   if(smite)damage+=smite.damage;
   poison=B.consumePoisonHit(next,mover,{now,random});trigger.defeated=mover.hp===0;
  }
  B.breakFade(reactor);B.reveal(reactor);B.breakSpellVeil(reactor);B.syncSpellVeil(next,now);consumeTurnResource(next,'reactionsUsed','player');
  return {roll:roll.roll,hit,damage,trigger,...(smite?{smite}:{}),...(precision?{precision}:{}),...(roll.lucky?{lucky:roll.lucky}:{}),...(orcFuryUsed?{orcFuryUsed:true}:{}),...(poison?{poison}:{}),...(savageUsed?{savageUsed:true}:{}),...(piercerRerolled?{piercerRerolled:true}:{})};
 }
 function gloriousCounter(state,{origin,canSee,choose,...choices}={}){
  const attack=state.lastEncounterAction,p=state.player;
  if(!attack?.attacks?.some(a=>a.reaction?.id==='glorious-defense'&&a.reaction.prevented)||attack.gloriousCounter||!canAct(p))return state;
  const source=state.actors[attack.actorId],from=source?.mapParticipant?.position,weapon=opportunityWeapon(p);
  if(!source?.hp||!weapon||!position(origin)||!position(from)||from.floor!==origin.floor||
   Math.hypot(from.x-origin.x,from.z-origin.z)>.3048*weapon.reach+1e-8||typeof canSee!=='function'||!canSee(origin,from)||choose?.()!==true)return state;
  const next=copy(state),resolved=reactWithMelee(next,next.actors[attack.actorId],weapon,choices),{trigger,...result}=resolved;
  next.lastEncounterAction.gloriousCounter={targetId:attack.actorId,...result};next.revision++;next.actionSequence++;
  return next;
 }
 // Esta represalia no es un ataque de oportunidad; ocurre al terminar el ataque que la provocó.
 function sentinelRetaliation(state,{origin,canSee,choose,chooseCrusher,canTraverse,isOccupied,...choices}={}){
  const attack=state.lastEncounterAction,attacks=attack?.attacks,player=state.player;
  if(!attack||attacks?.length!==1||attack.targetId==='player'||!hasFeat(player,'sentinel')||!canReact(state,'player'))return state;
  const victim=actorAt(state,attack.targetId),source=actorAt(state,attack.actorId),
   from=source?.mapParticipant?.position,weapon=opportunityWeapon(player);
  if(!victim||!source?.hp||hasFeat(victim,'sentinel')||!weapon||!position(origin)||!position(from)||from.floor!==origin.floor||
   Math.hypot(from.x-origin.x,from.z-origin.z)>.3048*Math.min(5,weapon.reach)+1e-8||
   player.conditions?.includes('blinded')||B.invisible(source)||
   typeof canSee!=='function'||!canSee(origin,from)||typeof choose!=='function'||choose()!==true)return state;
  const next=copy(state),actor=next.actors[attack.actorId],resolved=reactWithMelee(next,actor,weapon,choices);
  const options=typeof chooseCrusher==='function'?crusherDestinations(next,actor,from,resolved.trigger,{origin,canTraverse,isOccupied}):[];
  if(options.length){
   const selected=chooseCrusher(options.map(({id,label})=>({id,label}))),move=options.find(o=>o.id===selected);
   if(move){actor.mapParticipant.position=move.to;next.creatureTurns.crusherUsed=true;}
  }
  const {trigger,...result}=resolved;
  next.lastEncounterAction.sentinelRetaliation={targetId:attack.actorId,...result};
  next.revision++;next.actionSequence++;
  return next;
 }
 // El DM dirige el lanzamiento; las áreas todavía se adjudican en mesa.
 // Sólo se calculan automáticamente salvaciones iniciales de daño directo.
 const directSaveSpells=new Set(['sacred-flame','poison-spray','burning-hands','thunderwave','fireball','lightning-bolt','cone-of-cold','flame-strike']);
 const mapSpellCatalog=new Map();
 function mapSpellOptions(actor,pending){
  if(!actor?.mapParticipant||!actor.hp)return [];
  const species=actor.bestiaryId;
  if(!mapSpellCatalog.has(species)){
   const ref=typeof module==='object'&&module.exports?require('./fh-dnd-creature-spell-reference.js'):globalThis.FHDndCreatureSpellReference;
   const references=ref?.forCreature(species)||[];
   const options=T.entries(species).flatMap(({id,spellcasting:c})=>(c?.spells||[]).flatMap(g=>{
    const s=D.spells[g.id],bonus=s?.casting_time==='1 bonus action';
    if(!s||!['1 action','1 bonus action'].includes(s.casting_time)||g.id==='misty-step')return [];
    const key=g.usage?.type==='per day'?id+':'+g.id:id+':slot:'+g.level;
    const max=g.usage?.type==='per day'?g.usage.times:g.usage?.type==='at will'||s.level===0?null:c.slots?.[g.level];
    if(max!==null&&!Number.isSafeInteger(max))return [];
    const direct=directSaveSpells.has(g.id)&&!!s.dc;
    const reference=references.find(x=>x.id===g.id&&x.sourceTrait===id)?.resolution;
    const saveAbility=Number.isSafeInteger(c.dc)?direct?s.dc.dc_type.index:
     reference?.kind==='save'&&reference.save.trigger==='initial'?reference.save.ability:null:null;
    return [Object.freeze({id:g.id,key,source:id,max,spell:s,level:g.level,dc:c.dc,casterLevel:c.casterLevel||c.level,bonus,direct,saveAbility})];
   }));
   mapSpellCatalog.set(species,options);
  }
  return mapSpellCatalog.get(species).filter(option=>option.max===null||(actor.mapSpellUses?.[option.key]||0)<option.max||
   pending?.kind==='creature'&&pending.spellId===option.id&&pending.source===option.source);
 }
 function mapSpell(state,request,{origin,canReach,confirmed=false,dice,random=Math.random,chooseLuck,chooseEndurance,chooseShield,chooseTomb,chooseTalisman,now,world=null}={}){
  const source=state.actors[request.actorId],from=source?.mapParticipant?.position;
  if(state.player.mountedOn?.id===request.actorId&&state.player.mountedOn.mode==='controlled')throw Error('DND_MAP_SPELL_UNAVAILABLE');
  const pending=B.delayedSpell(state,request.actorId),due=pending?.round===state.creatureTurns?.round?pending:null;
  const option=mapSpellOptions(source,due).find(x=>x.id===request.spellId&&x.source===request.source);
  if((source?.scenePlane??'material')!==(state.player.scenePlane??'material')||!confirmed||!validEvent(state,request)||!option||!(option.bonus?B.bonusActionAvailable(state,request.actorId):ownActionAvailable(state,request.actorId))||
   !position(origin)||!position(from)||from.floor!==origin.floor)throw Error('DND_MAP_SPELL_UNAVAILABLE');
  const distance=Math.hypot(from.x-origin.x,from.z-origin.z)/.3048,{spell,level,dc,key,saveAbility}=option;
  const P=typeof module==='object'&&module.exports?require('./fh-dnd-participants.js'):globalThis.FHDndParticipants;
  const mount=request.affectsMount===true?P?.riderMount?.(state):null;
  if(request.affectsMount===true&&(!mount||!option.direct||!spell.area_of_effect||saveAbility!=='dex'||
   P.distance(origin,mount.actor.mapParticipant.position)>1e-6))throw Error('DND_MAP_SPELL_TARGET');
  if(request.affectsPlayer||mount){
   const reach=spell.range==='Self'?spell.area_of_effect?.size:spell.range==='Touch'?5:Number(/^(\d+) feet?$/.exec(spell.range)?.[1])+(spell.area_of_effect?.size||0);
   if(!saveAbility||(request.affectsPlayer&&!state.player.hp)||(Number.isFinite(reach)&&distance>reach+1e-8)||
    (!spell.area_of_effect&&canReach?.(from,origin)!==true))throw Error('DND_MAP_SPELL_TARGET');
  }
  const next=copy(state),caster=next.actors[request.actorId],target=next.player;
  const identity={kind:'creature',spellId:spell.id,source:option.source},completing=!option.bonus&&B.completingSpell(state,request.actorId,identity);
  if(!option.bonus&&due)B.clearDelayedSpell(next,request.actorId);
  if(!option.bonus&&!completing&&B.hasWarlockEffect(caster,'slow')){
   const roll=B.rollDie(20,random);
   if(roll>=11){
    if(option.max!==null)caster.mapSpellUses={...caster.mapSpellUses,[key]:(caster.mapSpellUses?.[key]||0)+1};
    const delayed=B.delaySpell(next,request.actorId,identity,roll);
    B.breakSpellVeil(caster);B.syncSpellVeil(next);
    consumeTurnResource(next,'actionsUsed',request.actorId);
    next.revision++;next.actionSequence++;next.traitActions=[...(next.traitActions||[]),request.id].slice(-200);
    next.lastMapSpell={revision:next.revision,actorId:request.actorId,spellId:spell.id,delayed};
    return next;
   }
  }
  if(world){const M=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions,interrupt=M?.counterInterception?.(next,{...request,slotLevel:level,now},{world,random});if(interrupt){const r=interrupt.state;for(const [id,b]of [['player',r.player],...Object.entries(r.actors)]){const a=id==='player'?next.player:next.actors[id];for(const key of Object.keys(a))if(!Object.hasOwn(b,key))delete a[key];Object.assign(a,b);}for(const key of ['revision','actionSequence','spellActions','creatureTurns'])if(r[key]!==undefined)next[key]=r[key];if(interrupt.stopped){B.breakSpellVeil(caster);if(!completing&&option.max!==null)caster.mapSpellUses={...caster.mapSpellUses,[key]:(caster.mapSpellUses?.[key]||0)+1};if(spell.concentration&&caster.spellcasting)caster.spellcasting.concentration=null;consumeTurnResource(next,option.bonus?'bonusActionsUsed':'actionsUsed',request.actorId);next.revision++;next.actionSequence++;next.traitActions=[...(next.traitActions||[]),request.id].slice(-200);next.lastMapSpell={revision:next.revision,actorId:request.actorId,spellId:spell.id,countered:true,damage:0,manual:false};return next;}}}
  let save=null,damage=0,survival=null,damageBreakdown=[],shieldBlocked=false;
  const shield=hasFeat(target,'shield-master')&&target.features?.creation?.input?.shield===true;
  const immunity=(typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects);
  const playerImmune=immunity.spellImmune(target,spell.id);
  if(request.affectsPlayer&&!playerImmune){
   const advantage=hasFeat(target,'mage-slayer')&&distance<=5+1e-8;
   save=B.talismanRoll(next,'player','save',B.savingThrow(target,saveAbility,dc,{magical:true,advantage,random,chooseLuck,
    bonusModifier:shield&&saveAbility==='dex'&&!spell.area_of_effect&&request.onlyPlayer===true?2:0}),{choose:chooseTalisman,random});save.mageSlayer=advantage;
  }
  let mountResult=null,tomb=null;
  if(option.direct&&(save||mount)){
   const mountSave=mount&&!immunity.spellImmune(next.actors[mount.id],spell.id)?B.talismanRoll(next,mount.id,'save',B.savingThrow(next.actors[mount.id],saveAbility,dc,{magical:true,random}),{choose:chooseTalisman,random}):null;
   shieldBlocked=shield&&saveAbility==='dex'&&save?.success===true&&spell.dc.dc_success==='half'&&canReact(next,'player')&&chooseShield?.()===true;
   if(shieldBlocked)consumeTurnResource(next,'reactionsUsed','player');
   const packets=spell.damage.map(part=>{
    const table=part.damage_at_slot_level||part.damage_at_character_level,max=part.damage_at_slot_level?level:option.casterLevel||1;
    const expression=table[Math.max(...Object.keys(table).map(Number).filter(k=>k<=max))];
    const raw=dice(expression,0,random);
    return {type:part.type,raw};
   });
   const half=spell.dc.dc_success==='half';
   if(save){
    const own=packets.map(({type,raw})=>({type,amount:shieldBlocked?0:save.success?(half?Math.floor(raw/2):0):raw}));
    const outcome=B.resolveTurnDamage(next,'player',own,{sourceActor:caster,magical:true,spell:true,random,chooseLuck,chooseEndurance,chooseTomb,now});
    B.copyDamageResult(target,outcome);({damage,survival,damageBreakdown}=outcome);if(outcome.tomb)tomb=outcome.tomb;
   }
   if(mountSave){
    const mounted=next.actors[mount.id],parts=packets.map(({type,raw})=>({type,amount:mountSave.success&&!half?0:
     P.mountedDamageAfterSave(state,mount.id,{total:raw,ability:saveAbility,halfOnSuccess:half,success:mountSave.success})}));
    const outcome=B.resolveDamage(mounted,parts,{sourceActor:caster,magical:true,spell:true,random});
    B.copyDamageResult(mounted,outcome);
    mountResult={targetId:mount.id,save:mountSave,damage:outcome.damage,damageBreakdown:outcome.damageBreakdown};
   }
  }
  B.breakSpellVeil(caster);
  if(!completing&&option.max!==null)caster.mapSpellUses={...caster.mapSpellUses,[key]:(caster.mapSpellUses?.[key]||0)+1};
  if(spell.concentration){
   const span=/^Up to (\d+) (minute|hour)/i.exec(spell.duration);
   caster.spellcasting={...caster.spellcasting,concentration:{spellId:spell.id,duration:spell.duration,actionId:request.id,
    ...(span?{remainingSeconds:Number(span[1])*(span[2].toLowerCase()==='hour'?3600:60)}:{})}};
  }
  B.syncSpellVeil(next);
  consumeTurnResource(next,option.bonus?'bonusActionsUsed':'actionsUsed',request.actorId);
  next.revision++;next.actionSequence++;next.traitActions=[...(next.traitActions||[]),request.id].slice(-200);
  next.lastMapSpell={revision:next.revision,actorId:request.actorId,spellId:spell.id,save,damage,survival,damageBreakdown,shieldBlocked,...(tomb?{tomb}:{}),manual:!option.direct||!request.affectsPlayer&&!mountResult,...(mountResult?{mountResult}:{})};
  return next;
 }
 function mageSlayerReply(state,sourceId,{origin,canReach,choose,chooseCrusher,canTraverse,isOccupied,...choices}={}){
  const source=state.actors[sourceId],from=source?.mapParticipant?.position,weapon=opportunityWeapon(state.player);
  if(state.lastMapSpell?.delayed||state.lastMapSpell?.revision!==state.revision||state.lastMapSpell?.actorId!==sourceId||state.lastMapSpell.retaliation||!source?.hp||!position(origin)||!position(from)||
   origin.floor!==from.floor||Math.hypot(origin.x-from.x,origin.z-from.z)>.3048*Math.min(5,weapon?.reach||0)+1e-8||
   !hasFeat(state.player,'mage-slayer')||!canReact(state,'player')||canReach?.(origin,from)!==true||choose?.()!==true)return state;
  const next=copy(state),actor=next.actors[sourceId],{trigger,...result}=reactWithMelee(next,actor,weapon,choices);
  const options=typeof chooseCrusher==='function'?crusherDestinations(next,actor,from,trigger,{origin,canTraverse,isOccupied}):[];
  if(options.length){
   const selection=chooseCrusher(options.map(({id,label})=>({id,label}))),move=options.find(o=>o.id===selection);
   if(move){actor.mapParticipant.position=move.to;next.creatureTurns.crusherUsed=true;}
  }
  next.lastMapSpell.retaliation=result;next.revision++;next.actionSequence++;
  return next;
 }
 function moveCreature(state,request,{origin,canTraverse,canSee,choose,castOpportunity,chooseSmite,chooseSmiteProne,chooseElven,choosePiercer,chooseSavage,chooseSlasher,chooseCrusher,chooseOrcFury,chooseLuck,choosePrecision,chooseWeaponReroll,isOccupied,now,world=null,random=Math.random}={}){
  const t=state.creatureTurns,actor=state.actors?.[request.actorId],marker=actor?.mapParticipant?.version===1?'mapParticipant':'opportunityPractice',
   from=actor?.[marker]?.position,to=request.to,reactionMove=request.reactionMovement===true&&actor?.reactionRetreat?.remaining>0;
  if(!validEvent(state,request)||!t?.active||!reactionMove&&t.order[t.at]!==request.actorId||!canAct(actor)||
   !position(origin)||!position(from)||!position(to)||from.floor!==to.floor||origin.floor!==from.floor||
   actor.arcanaSeal||!['walk','forced','teleport'].includes(request.movement)||typeof canTraverse!=='function'||typeof canSee!=='function')throw Error('DND_OPPORTUNITY_UNAVAILABLE');
  const spellActions=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions,spellWorld=world??{point:p=>({x:p.x,y:p.floor*4+(p.y||0),z:p.z}),playerPosition:()=>origin,canSee,canAffect:(a,b)=>canTraverse(a,b,'attack')};if(request.movement==='walk'&&spellActions?.advancedMoveAllowed?.(state,request.actorId,from,to,spellWorld,now??0)===false)throw Error('DND_SPELL_UNAVAILABLE');
  const walking=request.movement==='walk',distance=Math.hypot(to.x-from.x,to.z-from.z)/.3048;
  if(walking&&(actor.dragonFear||actor.martialFear||((typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects)?.fearedSource(actor,'player')))&&(from.x-origin.x)*(to.x-from.x)+(from.z-origin.z)*(to.z-from.z)<-1e-8)throw Error('DND_DRAGON_FEAR_MOVE');
  const used=reactionMove?0:t.practiceMovedFt||0,cost=actor.conditions?.includes('prone')?2:1;
  if(distance<1e-7||distance>5.000001||walking&&(!reactionMove&&!B.turnChoiceAllowed(state,request.actorId,'move')||!reactionMove&&t.practiceStopped||(reactionMove?spellActions.reactionMoveCost(state,request.actorId,from,to):distance*cost+used)>(reactionMove?actor.reactionRetreat.remaining:B.movementSpeed(actor))+1e-7)||
   canTraverse(from,to,request.movement)!==true||Math.hypot(to.x-origin.x,to.z-origin.z)<.55)throw Error('DND_OPPORTUNITY_UNAVAILABLE');
  if(request.disengage&&(!walking||!ownActionAvailable(state,request.actorId)))throw Error('DND_OPPORTUNITY_UNAVAILABLE');
  let next=copy(state),mover=next.actors[request.actorId],turns=next.creatureTurns;const reactor=next.player;
  if(request.disengage){consumeTurnResource(next,'actionsUsed',request.actorId);turns.practiceDisengaged=true;}
  let ending=to,attack=null,walkEnd=null,proneAt=null;
  const weapon=opportunityWeapon(reactor),sentinel=hasFeat(reactor,'sentinel');
  const warCaster=marker==='mapParticipant'&&hasFeat(reactor,'war-caster')&&typeof castOpportunity==='function';
  if(walking&&!(typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects)?.statusFlag(mover,'ignoreOpportunityAttacks')&&(mover[marker].relation||mover[marker].attitude)==='hostile'&&(weapon||warCaster)&&canReact(next,'player')&&
   !reactor.conditions?.includes('blinded')&&!B.invisible(mover)){
   for(const event of reachCrossings(origin,from,to,weapon?.reach??5)){
    if(event.kind==='entry'&&!weapon?.entry||turns.practiceDisengaged&&!(sentinel&&event.kind==='exit')||!canSee(origin,event.position))continue;
    // La reacción ocurre justo antes de salir. La posición del conjuro es la del cruce,
    // no el destino del paso. No es un ataque de oportunidad a efectos de Centinela.
    if(event.kind==='exit'&&!turns.practiceDisengaged&&warCaster){
     const candidate=copy(next);candidate.actors[request.actorId][marker].position=event.position;
     const result=castOpportunity(candidate,request.actorId,event.position);
     if(result?.creatureTurns.reactionsUsed?.includes('player')&&result.lastSpell?.castingTime==='reaction'){
      next=result;mover=next.actors[request.actorId];turns=next.creatureTurns;
      const events=next.lastSpell.events;
      if(!canAct(mover)){ending=event.position;turns.practiceStopped=true;}
      attack={kind:event.kind,spellId:next.lastSpell.spellId,hit:events.some(e=>e.hit),damage:events.reduce((n,e)=>n+e.damage,0),stopped:ending!==to};
      break;
     }
    }
    if(!weapon||choose?.(Object.freeze({kind:event.kind,reach:weapon.reach,sentinel,polearm:event.kind==='entry'}))!==true)continue;
    const {trigger,...rolled}=reactWithMelee(next,mover,weapon,{random,now,chooseSmite,chooseSmiteProne,chooseElven,choosePiercer,chooseSavage,chooseSlasher,chooseOrcFury,chooseLuck,choosePrecision,chooseWeaponReroll});
    const crossed=Math.hypot(event.position.x-from.x,event.position.z-from.z)/.3048;
    if(rolled.smite?.prone)proneAt=crossed;
    let crusherMoved=false;
    if(rolled.hit){
     const options=typeof chooseCrusher==='function'?crusherDestinations(next,mover,event.position,trigger,{origin,canTraverse,isOccupied}):[];
     if(options.length){
      const selected=chooseCrusher(options.map(({id,label})=>({id,label}))),move=options.find(o=>o.id===selected);
      if(move){
       // Se interrumpe este paso. Lo empujado no se descuenta como movimiento propio ni provoca otra reacción.
       ending=move.to;walkEnd=event.position;turns.crusherUsed=true;crusherMoved=true;
      }
     }
     if(sentinel||mover.hp===0){if(!crusherMoved)ending=event.position;turns.practiceStopped=true;}
     else if(!crusherMoved&&(trigger.slasherSlow||proneAt!==null)){
      // La criatura ya alcanzó el límite al provocar. No deshacer movimiento gastado.
      const remaining=crossed+Math.max(0,(B.movementSpeed(mover)-used-cost*crossed)/(proneAt===null?cost:2));
      if(remaining<distance-1e-7){
       const fraction=remaining/distance;
       ending={floor:from.floor,x:from.x+(to.x-from.x)*fraction,z:from.z+(to.z-from.z)*fraction};
      }
     }
    }
    attack={kind:event.kind,...rolled,stopped:ending!==to,sentinel:sentinel&&rolled.hit,...(crusherMoved?{crusherMoved:true}:{})};
    break;
   }
  }
  mover[marker].position={floor:ending.floor,x:ending.x,z:ending.z};
  if(walking){
   const walked=Math.hypot((walkEnd||ending).x-from.x,(walkEnd||ending).z-from.z)/.3048;
   if(reactionMove){mover.reactionRetreat.spent=(mover.reactionRetreat.spent||0)+spellActions.reactionMoveCost(next,request.actorId,from,walkEnd||ending);mover.reactionRetreat.remaining=Math.max(0,B.movementSpeed(mover)-mover.reactionRetreat.spent);}else turns.practiceMovedFt=used+walked*cost+(proneAt===null?0:Math.max(0,walked-proneAt)*(2-cost));
  }
  next.revision++;next.actionSequence++;
  next.traitActions=[...(next.traitActions||[]),request.id].slice(-200);
  spellActions?.arcanaMove?.(next,request.actorId,from,mover[marker].position,request.movement,spellWorld,now??0,random);
  spellActions?.advancedMove?.(next,request.actorId,from,mover[marker].position,request.movement,spellWorld,now??0,random);
  next.lastOpportunity={targetId:request.actorId,previous:from,movement:request.movement,position:mover[marker].position,attack,hp:mover.hp};
  return next;
 }
 function endEncounter(state,request){
  if(!validEvent(state,request)||!state.creatureTurns||state.creatureTurns.active)throw Error('DND_TURN_INVALID');
  const next=copy(state);
  for(const a of [next.player,...Object.values(next.actors)])for(const key of ['fadeAway','phlegethos','bountifulLock']){
   const effect=a[key];if(!effect)continue;
   if(Number.isFinite(effect.until))effect.round=null;else delete a[key];
  }
  delete next.creatureTurns;
  for(const actor of [next.player,...Object.values(next.actors)]){B.endTomb(actor);delete actor.defensiveFlourish;delete actor.agileParry;if(actor.warlockEffects?.shield?.untilTurnStart)delete actor.warlockEffects.shield;delete actor.arcaneDeflection;}
  for(const actor of [next.player,...Object.values(next.actors)]){delete actor.dodging;delete actor.slasher;delete actor.crusherAdvantage;if(actor.poisonerEffect?.turnEnds)delete actor.poisonerEffect;}
  next.revision++;
  next.traitActions=[...(next.traitActions||[]),request.id].slice(-200);
  return next;
 }
 function rollWeb(state,request,{random=Math.random,confirmed=false,chooseReaction=null,chooseEndurance,chooseFade,chooseLuck,allyFortune,now}={}){
  if(!confirmed||!validEvent(state,request)||!ownActionAvailable(state,request.actorId))throw Error('DND_WEB_UNAVAILABLE');
  const source=actorAt(state,request.actorId),target=actorAt(state,request.targetId),action=webAction(source,request.actionId);
  const c=request.context;
  // El adaptador de partida suministra esta distancia y visibilidad, no la ficha.
  if(!action||source.webSpent||!target||source===target||target.hp===0||target.classId==='unassigned'||
    c?.visible!==true||!Number.isFinite(c.distanceFt)||c.distanceFt<0||c.distanceFt>60)throw Error('DND_WEB_UNAVAILABLE');
  const next=copy(state),victim=actorAt(next,request.targetId);
  const {roll,dice,hit,reaction,incomingLucky,bountiful}=rollAgainst(next,request,{disadvantage:c.distanceFt>30},action.attack_bonus,actorAt(next,request.actorId),victim,{random,chooseReaction,chooseLuck,allyFortune});
  const immune=target.conditionImmunities?.includes('restrained')===true;
  if(hit&&!immune&&!victim.webRestraint){victim.webRestraint={sourceId:request.actorId};delete victim.dodging;}
  actorAt(next,request.actorId).webSpent=true;B.breakSpellVeil(actorAt(next,request.actorId));B.syncSpellVeil(next,now);
  consumeTurnResource(next,'actionsUsed',request.actorId);
  next.revision++;next.actionSequence++;
  next.encounterActions=[...(next.encounterActions||[]),request.id].slice(-200);
  next.lastEncounterAction={id:request.id,actorId:request.actorId,targetId:request.targetId,actionId:action.id,roll,dice,hit,damage:0,...(incomingLucky?{incomingLucky}:{}),...(bountiful?{bountiful:true}:{}),...(reaction?{reaction}:{}),web:{applied:hit&&!immune,immune:hit&&immune}};
  return next;
 }
 function dodge(state,request,{random=Math.random,chooseHitDie=null,maximizeHealingDice=false}={}){
  if(!validEvent(state,request)||!ownActionAvailable(state,request.actorId))throw Error('DND_DODGE_UNAVAILABLE');
  const next=copy(state),actor=actorAt(next,request.actorId);
  if(B.dodgeEligible(actor))actor.dodging=true;
  else delete actor.dodging;
  let hitDie=null;
  if(actor.features?.feats?.some(f=>f.id==='dwarven-fortitude')&&actor.hitDice?.available>0&&actor.hp<actor.maxHp&&T.mayHeal(actor)&&
    typeof chooseHitDie==='function'&&chooseHitDie(Object.freeze({sides:actor.hitDice.sides,available:actor.hitDice.available}))===true){
   const {player,roll,mod,minimum,healed}=B.spendHitDie(actor,{random,dwarvenFortitude:true,maximizeHealingDice:request.actorId==='player'&&maximizeHealingDice===true});
   actor.hp=player.hp;actor.hitDice=player.hitDice;hitDie={roll,mod,minimum,healed};
  }
  consumeTurnResource(next,'actionsUsed',request.actorId);
  next.revision++;next.actionSequence++;
  next.traitActions=[...(next.traitActions||[]),request.id].slice(-200);
  next.lastDodge={actorId:request.actorId,active:B.dodgeActive(actor),hitDie};
  return next;
 }
 function escapeWeb(state,request,{random=Math.random,chooseLuck,allyFortune}={}){
  if(!validEvent(state,request)||!ownActionAvailable(state,request.actorId)||!actorAt(state,request.actorId)?.webRestraint)throw Error('DND_WEB_ESCAPE_UNAVAILABLE');
  const next=copy(state),actor=actorAt(next,request.actorId);
  const flags=S.testFlags(actor,'ability','str'),r=S.rollD20({...flags,random});
  const die=B.ownFortune(actor,allyFortune?.(next,request.actorId,r,flags.advantage,'prueba de aliado')||r,{...flags,choose:chooseLuck,kind:'prueba',random});
  const roll=die.roll,modifier=Math.floor((actor.abilities.str-10)/2),dc=12,success=roll+modifier>=dc;
  if(success)delete actor.webRestraint;
  consumeTurnResource(next,'actionsUsed',request.actorId);
  next.revision++;next.actionSequence++;
  next.traitActions=[...(next.traitActions||[]),request.id].slice(-200);
  next.lastWebEscape={actorId:request.actorId,roll,modifier,total:roll+modifier,dc,success};
  return next;
 }
 function validTurns(state){const t=state.creatureTurns;if(t===undefined)return true;return t&&t.version===1&&Array.isArray(t.order)&&t.order.length>0&&new Set(t.order).size===t.order.length&&t.order.every(id=>id==='player'?state.player.classId!=='unassigned':Object.hasOwn(state.actors,id))&&Number.isSafeInteger(t.at)&&t.at>=0&&t.at<t.order.length&&Number.isSafeInteger(t.round)&&t.round>=1&&typeof t.active==='boolean';}
 function turn(state,request,{random=Math.random,externalClock=false,initialOrder=null,fliesInRange,world=null}={}){if(!B.validState(state)||!validTurns(state)||request?.revision!==state.revision||!['start','end'].includes(request.phase)||typeof request.id!=='string'||!request.id||request.id.length>160||(state.traitActions||[]).includes(request.id))throw Error('DND_TURN_INVALID');
  if(request.environment!==undefined&&(!request.environment||Array.isArray(request.environment)||Object.entries(request.environment).some(([k,v])=>!['sunlight','runningWater'].includes(k)||typeof v!=='boolean')))throw Error('DND_TURN_INVALID');
  const next=copy(state);if(!next.creatureTurns){
   const order=initialOrder?[...initialOrder]:[...Object.keys(next.actors),...(next.player.classId==='unassigned'?[]:['player'])];
   next.creatureTurns={version:1,order,at:0,round:1,active:false};
   if(!validTurns(next))throw Error('DND_TURN_INVALID');
   for(const id of order){const actor=actorAt(next,id);if(actor.features?.feats?.some(f=>f.id==='second-chance')&&C)actor.features=C.recover(actor,'initiative').features;}
  }
  const t=next.creatureTurns,id=t.order[t.at];if(request.actorId!==undefined&&request.actorId!==id||request.phase==='start'&&t.active||request.phase==='end'&&!t.active)throw Error('DND_TURN_INVALID');
  const spellEffects=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
  spellEffects?.expire(next,{actorId:id,phase:request.phase,round:t.round});
  if(request.phase==='start'){delete t.eldritchSmiteUsed;delete next.lastWarlockTurn;const actor=id==='player'?next.player:next.actors[id],result=T.beginTurn(actor,request.environment);delete result.actor.dodging;delete result.actor.defensiveFlourish;delete result.actor.agileParry;delete result.actor.reactionUntil;if(result.actor.warlockEffects?.shield)delete result.actor.warlockEffects.shield;if(id==='player')next.player=result.actor;else next.actors[id]=result.actor;
   if(t.spellTimings?.[id])delete t.spellTimings[id];
   for(const key of ['actionsUsed','reactionsUsed','bonusActionsUsed'])if(t[key])t[key]=t[key].filter(used=>used!==id);
   delete t.martialPickedUp;delete t.defensiveFlourishUsed;delete t.levitationShift;delete t.piercerUsed;delete t.savageUsed;delete t.slasherUsed;delete t.crusherUsed;
   if(id==='player'){delete t.mountedShift;delete t.graspUsed;delete t.lanceUsed;delete next.player.martialBait;delete t.martialAttacks;delete t.martialHitTarget;for(const a of Object.values(next.actors)){delete a.martialDistracted;delete a.martialBait;}delete t.polearmPrimary;delete t.playerAttacked;delete t.tacticalMovement;delete t.dashAction;delete t.bonusDashAction;delete t.mobileProtected;delete t.playerDisengaged;delete t.weaponInteraction;delete t.weaponAttackCount;delete t.loadingShots;delete t.armsTriggers;delete t.greatWeaponFollowup;delete t.tavernTarget;for(const target of Object.values(next.actors)){delete target.slasher;delete target.crusherAdvantage;}}
   if(actor.opportunityPractice||actor.mapParticipant){delete t.mountDash;delete t.practiceMovedFt;delete t.practiceStopped;delete t.practiceDisengaged;}
   if(result.actor.webSpent===true&&result.actor.hp>0){
    const die=B.rollDie(6,random),success=die>=5;
    if(success)delete result.actor.webSpent;
    result.events.push({id:'web-recharge',die,success});
   }
   const activeActor=actorAt(next,id),curse=activeActor.warlockEffects?.['bestow-curse'];
   if(activeActor.hp>0)spellEffects?.refreshTurnTemporaryHp(activeActor);spellEffects?.readyTargetedAdvantage(next,id);
   const spellActions=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions;result.events.push(...(spellActions?.journeyTurn?.(next,id,'start',random,world)||[]));spellActions?.arcanaTurn?.(next,id,'start',world,request.now??0,random);spellActions?.advancedTurn?.(next,id,'start',world,request.now??0,random);spellActions?.applyTurnCommands(next,id);result.events.push(...(spellActions?.tickStatusDamage(next,id,'start',random)||[]));
   if(!canAct(next.player))delete next.player.cloakOfFlies;
   if(id!=='player'&&next.player.cloakOfFlies&&activeActor.hp>0&&activeActor.mapParticipant&&fliesInRange?.(id,next)===true){
    const poison=Math.max(0,R.modifier(next.player.abilities.cha));
    const damage=B.resolveDamage(activeActor,[{type:'poison',amount:poison}],{sourceActor:next.player,magical:true,random});
    B.copyDamageResult(activeActor,damage);
    result.events.push({id:'cloak-of-flies',targetId:id,damage:damage.damage});
   }
   delete t.warlockMotion;
   if(curse?.mode==='lost-action'){
    const save=B.savingThrow(activeActor,'wis',curse.dc,{magical:true,random});
    if(!save.success)t.actionsUsed=[...(t.actionsUsed||[]),id];
    result.events.push({id:'curse-action',roll:save.roll,total:save.roll+save.bonus,dc:curse.dc,lost:!save.success});
   }
   if(B.hasWarlockEffect(activeActor,'confusion')){
    const face=B.rollDie(10,random);
    if(face<=6&&!t.actionsUsed?.includes(id))t.actionsUsed=[...(t.actionsUsed||[]),id];
    if(face<=6&&!t.bonusActionsUsed?.includes(id))t.bonusActionsUsed=[...(t.bonusActionsUsed||[]),id];
    t.warlockMotion={id,kind:face===1?'random-move':face<=6?'none':face<=8?'random-melee':'normal',roll:face};
    if(face===1)t.warlockMotion.direction=B.rollDie(8,random);
    result.events.push({id:'confusion',roll:face,duty:t.warlockMotion.kind,direction:t.warlockMotion.direction});
   }
   t.active=true;next.lastTraitEvent={id:'start-turn',actorId:id,round:t.round,events:result.events};}
  else{
   const ending=actorAt(next,id);
   if(ending.arcaneDeflection?.untilRound<=t.round)delete ending.arcaneDeflection;
   if(ending.chainVenom?.repeat&&ending.hp>0&&B.savingThrow(ending,'con',ending.chainVenom.dc,{random}).success)
    B.endChainVenom(ending);
   if(ending.tombOfLevistus?.endRound<=t.round)B.endTomb(ending);
   B.expireTimed(ending,{round:t.round,hasTurns:true});
   const S=globalThis.FHDndSpellActions||(typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):null);
   const pending=B.delayedSpell(next,id);
   if(pending?.round===t.round)B.clearDelayedSpell(next,id);
   S?.tickStatusDamage(next,id,'end',random);
   S?.expireTurnStatuses(next,id,'end',t.round);
   const effects=S?.repeatWarlockSave(next,id,random)||[];
   if(effects.length)next.lastWarlockTurn={kind:'repeat',actorId:id,events:effects};else delete next.lastWarlockTurn;
   if(id==='player')for(const a of Object.values(next.actors))if(a.lanceLethargy?.untilRound<=t.round)delete a.lanceLethargy;
   if(id==='player'&&next.player.borrowedSenses?.round<=t.round)delete next.player.borrowedSenses;
   if(t.surprised)t.surprised=t.surprised.filter(k=>k!==id);
   if(id==='player')for(const target of Object.values(next.actors)){
    if(target.poisonerEffect?.turnEnds===1)delete target.poisonerEffect;
    else if(target.poisonerEffect?.turnEnds===2)target.poisonerEffect.turnEnds=1;
   }
   if(id==='player'){delete next.player.martialFeint;delete next.player.evasiveAC;for(const a of Object.values(next.actors))for(const k of ['martialGoad','martialFear'])if(a[k]?.round<=t.round)delete a[k];}
   S?.arcanaTurn?.(next,id,'end',world,request.now??0,random);S?.advancedTurn?.(next,id,'end',world,request.now??0,random);S?.journeyTurn?.(next,id,'end',random,world);t.active=false;t.at++;if(t.at>=t.order.length){t.at=0;t.round++;if(!externalClock)elapseEffects(next,6,random);}next.lastTraitEvent={id:'end-turn',actorId:id};}
  next.revision++;next.traitActions=[...(next.traitActions||[]),request.id].slice(-200);return next;
 }
 function remove(state,id){if(!B.validState(state)||!Object.hasOwn(state.actors,id))throw Error('DND_ENCOUNTER_INVALID');const next=copy(state),t=next.creatureTurns;if(t){const index=t.order.indexOf(id);if(t.active&&index===t.at)throw Error('DND_TURN_INVALID');B.clearDelayedSpell(next,id);t.order=t.order.filter(k=>k!==id);for(const key of ['actionsUsed','reactionsUsed','piercerUsed','bonusActionsUsed'])if(t[key])t[key]=t[key].filter(k=>k!==id);if(!t.order.length)delete next.creatureTurns;else if(index<t.at)t.at--;else if(t.at>=t.order.length){t.at=0;t.round++;}}(typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions)?.releaseTransitActor?.(next,id);delete next.actors[id];next.revision++;return next;}
 function save(state,request,{random=Math.random,chooseLegendary=null}={}){if(!B.validState(state)||request?.revision!==state.revision||typeof request.id!=='string'||!request.id||(state.traitActions||[]).includes(request.id))throw Error('DND_SAVE_INVALID');const next=copy(state),actor=next.actors[request.actorId];if(!actor)throw Error('DND_SAVE_INVALID');next.lastCreatureSave={actorId:request.actorId,...B.savingThrow(actor,request.ability,request.dc,{magical:request.magical===true,sunlight:request.sunlight===true,chooseLegendary,random})};next.revision++;next.traitActions=[...(next.traitActions||[]),request.id].slice(-200);return next;}
 function allyTest(state,request,{random=Math.random,allyFortune}={}){
  if(!validEvent(state,request)||!['check','save'].includes(request.kind)||!Number.isSafeInteger(request.dc)||
   request.dc<1||request.dc>100)throw Error('DND_ALLY_TEST');
  const next=copy(state),id=request.actorId,actor=next.actors[id];
  if(!actor?.hp||actor.mapParticipant?.relation!=='ally')throw Error('DND_ALLY_TEST');
  const key=request.ability,opts={advantage:request.advantage===true,disadvantage:request.disadvantage===true,random};
  const fortune=(r,adv)=>allyFortune?.(next,id,r,adv,request.kind==='save'?'salvación de aliado':'prueba de aliado')||r;
  let result;
  if(request.kind==='save')result=B.savingThrow(actor,key,request.dc,{...opts,allyFortune:fortune});
  else{
   const ability=S.SKILLS[key]||key;
   if(!S.ABILITIES.includes(ability))throw Error('DND_ALLY_TEST');
   const effectApi=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;opts.advantage=opts.advantage||effectApi?.statusFlag(actor,'allD20Advantage')===true||effectApi?.checkAdvantage(actor,ability)===true;opts.disadvantage=opts.disadvantage||actor.resurrectionExhausted===true||effectApi?.statusFlag(actor,'checkDisadvantage')===true||Object.values(actor.warlockEffects||{}).some(e=>e.checkDisadvantageAbilities?.includes(ability));
   const r=fortune(S.rollD20(opts),opts.advantage),skills=D.monsters[actor.bestiaryId]?.proficiencies||{};
   const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
   const bonus=(skills['skill-'+key.replace(/([A-Z])/g,'-$1').toLowerCase()]??S.modifier(actor.abilities[ability]))+(E?.rollModifier(actor,n=>B.rollDie(n,random),'check')||0);
   const roll=E?.checkFloor(actor,ability,r.roll)??r.roll;
   result={...r,roll,bonus,dc:request.dc,success:roll+bonus>=request.dc};
  }
  next.lastAllyTest={id,kind:request.kind,...result};next.revision++;
  next.traitActions=[...(next.traitActions||[]),request.id].slice(-200);
  return next;
 }
 function recover(state,id,kind){if(!B.validState(state)||!Object.hasOwn(state.actors,id)||state.creatureTurns?.active)throw Error('DND_TURN_INVALID');const next=copy(state);next.actors[id]=T.recover(next.actors[id],kind);if(kind==='long-rest'){delete next.actors[id].mapSpellUses;if(next.actors[id].revivalPenalty>0){next.actors[id].revivalPenalty--;if(!next.actors[id].revivalPenalty)delete next.actors[id].revivalPenalty;}delete next.actors[id].resurrectionExhausted;if(next.actors[id].spellcasting)next.actors[id].spellcasting.concentration=null;}next.revision++;return next;}

 function elapseEffects(state,seconds,random){const events=[];for(const [id,actor]of [['player',state.player],...Object.entries(state.actors)]){const c=actor.spellcasting?.concentration;
  if(Number.isFinite(c?.remainingSeconds)){c.remainingSeconds-=seconds;if(c.remainingSeconds<=0)actor.spellcasting.concentration=null;}
  if(actor.mucousCloud){actor.mucousCloud.remainingSeconds-=seconds;if(actor.mucousCloud.remainingSeconds<=0)delete actor.mucousCloud;}const disease=actor.abolethDisease;if(!disease)continue;const before=disease.elapsedSeconds;disease.elapsedSeconds=Math.min(31536000,before+seconds);if(disease.elapsedSeconds>=60)disease.active=true;if(actor.creatureEnvironment?.underwater){disease.drySeconds=0;continue;}const activeSeconds=Math.max(0,disease.elapsedSeconds-Math.max(60,before));let remaining=disease.drySeconds+activeSeconds;while(remaining>=600){remaining-=600;const result=B.resolveDamage(actor,[{type:'acid',amount:B.rollDie(12,random)}],{random});B.copyDamageResult(actor,result);events.push({targetId:id,type:'acid',damage:result.damage});}disease.drySeconds=remaining;}state.lastDiseaseEvents=events;}
 function advanceTime(state,seconds,{random=Math.random}={}){if(!B.validState(state)||!Number.isSafeInteger(seconds)||seconds<1||seconds>86400||state.creatureTurns?.active)throw Error('DND_TURN_INVALID');const next=copy(state);elapseEffects(next,seconds,random);next.revision++;return next;}
 function elapse(state,seconds,{random=Math.random}={}){if(!B.validState(state)||!Number.isFinite(seconds)||seconds<=0||seconds>86400)throw Error('DND_TURN_INVALID');const next=copy(state);elapseEffects(next,seconds,random);next.revision++;return next;}
 function mucousCloud(state,request,{random=Math.random,chooseLegendary=null}={}){
  if(!B.validState(state)||request?.revision!==state.revision||typeof request.id!=='string'||!request.id||request.id.length>160||(state.traitActions||[]).includes(request.id)||request.underwater!==true||!['touch','melee-hit'].includes(request.trigger)||request.trigger==='melee-hit'&&request.within5ft!==true)throw Error('DND_TRAIT_TRIGGER_INVALID');
  const next=copy(state),source=next.actors[request.actorId],target=request.targetId==='player'?next.player:next.actors[request.targetId];
  if(!source||!T.get(source,'mucous-cloud')||!target||target===source||source.hp===0||target.hp===0||request.targetId==='player'&&target.classId==='unassigned')throw Error('DND_TRAIT_TRIGGER_INVALID');
  const save=T.diseaseImmune(target)?{roll:null,dice:[],bonus:0,dc:14,success:true,immune:true}:B.savingThrow(target,'con',14,{random,chooseLegendary});let hours=0;if(!save.success&&!T.diseaseImmune(target)){hours=B.rollDie(4,random);target.mucousCloud={version:1,breathing:'water-only',remainingSeconds:Math.max(target.mucousCloud?.remainingSeconds||0,hours*3600)};}
  next.lastMucousCloud={actorId:request.actorId,targetId:request.targetId,...save,hours};next.revision++;next.traitActions=[...(next.traitActions||[]),request.id].slice(-200);return next;
 }

 function strikeOne(state,request,{chooseSanctuary,sanctuaryCandidates,random=Math.random,confirmed=false,chooseGuard,chooseManeuver,chooseReaction=null,chooseEndurance,chooseFade,chooseLuck,allyFortune,now,chooseTomb,chooseFamiliarResistance,repulsionDestination,world=null}={}){
  if(!confirmed||!B.validState(state)||request?.revision!==state.revision||typeof request.id!=='string'||!request.id||(state.encounterActions||[]).includes(request.id))throw Error('DND_ENCOUNTER_INVALID');
  const next=copy(state),actor=next.actors[request.actorId];let target=request.targetId==='player'?next.player:next.actors[request.targetId];if(!actor||!target||(actor.scenePlane??'material')!==(target.scenePlane??'material')||actor.hp===0||target.hp===0||actor===target||(typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects)?.charmedBy(actor,request.targetId))throw Error('DND_ENCOUNTER_INVALID');
  if(state.creatureTurns&&(request.departure===true||request.commanded===true?!canReact(state,request.actorId):(!state.creatureTurns.active||state.creatureTurns.order[state.creatureTurns.at]!==request.actorId)))throw Error('DND_TURN_INVALID');
  delete next.lastInvestmentSave;
  const invested=B.investedFamiliar(next,request.actorId);
  if(actor.summonedMagic?.bond==='familiar'&&!invested)throw Error('DND_FAMILIAR_ATTACK');
  if(actor.chainBond?.owner==='player'&&(!invested||actor.chainBond.attackOrder!==true||!state.creatureTurns||
   request.departure||request.commanded))throw Error('DND_CHAIN_INVESTMENT');
  if(invested)delete actor.chainBond.attackOrder;
  const control=actor.raisedUndead;
  if(control?.controlled){
   const order=control.order;
   if(order?.kind==='attack'?order.targetId!==request.targetId:
    order?.kind==='general'?request.confirmedUndeadOrder!==true:control.defendAgainst!==request.targetId)
    throw Error('DND_UNDYING_ORDER');
  }
  const conf=state.creatureTurns?.warlockMotion;
  if(conf?.id===request.actorId&&(conf.kind==='none'||conf.kind==='random-move'||conf.kind==='random-melee'&&conf.targetId!==request.targetId))throw Error('DND_CONFUSION_ACTION');
  const action=actor.actions?.find(a=>a.id===request.actionId);if(!action||!Number.isFinite(action.attack_bonus)||!action.damage.length||action.damage.some(d=>!d.dice||!types.includes(d.type))||action.usage)throw Error('DND_MONSTER_ACTION_MANUAL');
  const kind=T.actionKind(actor,action.id),melee=kind==='melee'||(kind==='both'&&request.context?.melee===true);
  if(request.departure===true&&(!melee||request.targetId!=='player'&&!(request.mountedTravel===true&&request.targetId===state.player.mountedOn?.id)))throw Error('DND_OPPORTUNITY_UNAVAILABLE');
  const eligible=sanctuaryCandidates?.(next,request)||[],redirect=B.sanctuaryTarget(actor,request.targetId,{targetAt:id=>id==='player'?next.player:next.actors[id],candidates:eligible.map(x=>x.id),choose:chooseSanctuary,random}),sanctuaryBlocked=redirect===null;
  if(redirect!==null&&redirect!==request.targetId){request={...request,targetId:redirect,context:eligible.find(x=>x.id===redirect).context};target=request.targetId==='player'?next.player:next.actors[request.targetId];}
  const flags=T.attackFlags(actor,target,{melee:kind==='melee'||request.context?.melee===true,allyWithin5ft:request.context?.allyWithin5ft===true,sunlight:request.context?.sunlight===true});
  if(request.context?.beastBondAdvantage===true&&actor.creatureType==='beast'&&actor.warlockEffects?.['beast-bond'])flags.advantage=true;
  if(melee){
   const id=({dagger:'dagger',javelin:'javelin',shortsword:'shortsword',spear:'spear',trident:'trident'})[String(action.name).toLowerCase()];
   const swims=(parseInt(D.monsters[actor.bestiaryId]?.speed?.swim)||0)>0;
   if(B.waterWeapon(actor,{id,ranged:false,swims},request.context?.distanceFt).disadvantage)
    request={...request,context:{...request.context,underwaterDisadvantage:true}};
  }
  let rolledAttack=rollAgainst(next,request,flags,action.attack_bonus,actor,target,{random,chooseReaction,chooseLuck,allyFortune,chooseGuard,melee,now,sanctuaryResolved:true,sanctuaryBlocked});if(rolledAttack.hit&&world){const M=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions,r=M.silveryInterception(next,request.actorId,{kind:'attack',face:rolledAttack.roll,modifier:action.attack_bonus-(rolledAttack.bane||0),dc:B.armorClass(target)+(rolledAttack.reaction?.acBonus||0)+(target.evasiveAC||0),success:true},world,now,random,request);rolledAttack={...rolledAttack,roll:r.face,hit:r.success};}
  const {roll,dice,hit,reaction,incomingLucky,bountiful,oneRerolled,fightingGuard,bane}=rolledAttack,critical=hit&&(roll===20||target.conditions?.includes('paralyzed')&&request.context?.distanceFt<=5+1e-8),packets=[];let damage=0,survival=null,healing=0,damageBreakdown=[],flare=null,fade=false,tomb=null;
  // Older saves include the tentacle's delayed disease damage in the attack array.
  // It is not impact damage: do not roll or apply that acid component here.
  if(hit)for(const d of damageParts(actor,action)){if(/^\d+$/.test(d.dice)){const flat=Number(d.dice);if(!Number.isSafeInteger(flat)||flat>100000)throw Error('DND_MONSTER_ACTION_MANUAL');packets.push({type:d.type,amount:flat,magical:d.magical===true});continue;}const x=d.dice.replace(/\s/g,'').match(/^(\d+)d(\d+)([+-]\d+)?$/);if(!x)throw Error('DND_MONSTER_ACTION_MANUAL');packets.push({type:d.type,amount:B.rollDamage(Number(x[1]),Number(x[2]),+(x[3]||0),{random,critical}),rolledDice:true,magical:d.magical===true});}
  if(hit&&melee&&actor.warlockEffects?.['enlarge-reduce']&&action.weapon_enlarge===true&&packets.length){const e=actor.warlockEffects['enlarge-reduce'];packets[0].amount=Math.max(e.sizeShift<0?1:0,packets[0].amount+e.sizeShift*B.rollDamage(1,4,0,{random,critical:critical&&e.sizeShift>0}));}
  if(hit&&B.curseDamageFrom(target,request.actorId))packets.push({type:'necrotic',amount:B.rollDie(8,random)+(critical?B.rollDie(8,random):0),magical:true});
  let investmentSave=null,venom=null;
  if(hit&&invested){
   for(const packet of packets)packet.magical=true;
   const id=actor.bestiaryId,k=action.id;
   const poison=({imp:k==='action-0'?{count:3,sides:6,half:true}:null,
    'poisonous-snake':k==='action-0'?{count:2,sides:4,half:true}:null,
    quasit:k==='action-0'?{count:2,sides:4,duration:1,repeat:true}:null,
    pseudodragon:k==='action-1'?{duration:60,sleepBy:5}:null,
    sprite:k==='action-1'?{duration:1,sleepTotal:5}:null})[id];
   if(poison){
    const dc=next.player.spellcasting.dc,save=B.savingThrow(target,'con',dc,{magical:false,random}),total=save.roll+save.bonus;
    investmentSave={...save,dc,total};
    if(poison.count){
     const raw=B.rollDamage(poison.count,poison.sides,0,{random});
     packets.push({type:'poison',amount:save.success?(poison.half?Math.floor(raw/2):0):raw});
    }
    if(poison.duration&&!save.success&&Number.isFinite(now))venom={dc,expires:now+poison.duration,repeat:poison.repeat,
     sleep:poison.sleepBy!=null&&total<=dc-poison.sleepBy||poison.sleepTotal!=null&&total<=poison.sleepTotal};
   }
   if(actor.bestiaryId==='flying-snake'&&action.id==='action-0'&&!packets.some(x=>x.type==='poison'))
    packets.push({type:'poison',amount:B.rollDamage(3,4,0,{random,critical}),rolledDice:true});
  }
  if(hit&&target.raisedUndead?.controlled)target.raisedUndead.defendAgainst=request.actorId;
  if(hit&&request.commanded===true&&Number.isSafeInteger(request.commandDie)&&request.commandDie>=1&&request.commandDie<=6&&packets.length)
   packets.push({type:packets[0].type,amount:request.commandDie+(critical?B.rollDie(6,random):0),rolledDice:true});
  if(investmentSave)next.lastInvestmentSave={actorId:request.actorId,targetId:request.targetId,...investmentSave};
  let intercepted=0,parry=0;
  if(hit&&packets.length&&guardEligible(next,request,'interception')&&chooseGuard?.({kind:'interception'})===true){
   let remaining=B.rollDie(10,random)+R.proficiency(next.player.level);
   consumeTurnResource(next,'reactionsUsed','player');
   for(const packet of packets){const amount=Math.min(packet.amount,remaining);packet.amount-=amount;remaining-=amount;intercepted+=amount;}
  }
  if(hit&&melee&&request.targetId==='player'&&packets.length&&canReact(next,'player')){
   const m=B.spendManeuver(target,'parry',{choose:chooseManeuver,random});
   if(m){let remaining=Math.max(0,m.face+R.modifier(target.abilities.dex));
    consumeTurnResource(next,'reactionsUsed','player');
    for(const packet of packets){const amount=Math.min(packet.amount,remaining);packet.amount-=amount;remaining-=amount;parry+=amount;}
   }
  }
  const burnOnHit=B.flamesActive(target);
  (typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects)?.consumeStatusFlag(actor,'sanctuaryWard');
  const spellActions=typeof module==='object'&&module.exports?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions,riders=hit?spellActions?.attackRiders(next,request.actorId,request.targetId,{weapon:['melee','ranged','both'].includes(kind),melee,weaponType:packets[0]?.type,distanceFt:request.context?.distanceFt,critical,now,random}):null;if(riders)packets.push(...riders.packets);
  if(packets.length){const r=B.resolveTurnDamage(next,request.targetId,packets,{...request.weaponProperties,chooseTomb,chooseFamiliarResistance,now,sourceActor:actor,critical,attack:true,magical:T.magicAttack(actor)||action.magical===true||request.weaponProperties?.magical===true,random,chooseEndurance,chooseLuck:request.targetId==='player'?chooseLuck:undefined});B.copyDamageResult(target,r);damage=r.damage;survival=r.survival;healing=r.healing;damageBreakdown=r.damageBreakdown;tomb=r.tomb;}
  if(riders)spellActions.finishAttackRiders(next,request.actorId,request.targetId,riders,{now,random});
  const reach=request.context?.distanceFt;
  if(hit&&melee&&Number.isFinite(reach)&&reach<=5+1e-8&&burnOnHit){
   const face=B.rollDie(4,random),r=B.resolveDamage(actor,[{type:'fire',amount:face}],{sourceActor:target,magical:true,random});
   B.copyDamageResult(actor,r);flare={roll:face,damage:r.damage};if(r.damage)B.breakFade(target);
  }
  let repulsion=null;
  if(hit&&melee&&request.targetId==='player'&&actor.hp>0&&canReact(next,'player')&&S.enchantedShield(target,'repulsion-shield')&&
   S.activeEnchantment(target,'repulsion-shield')?.charges>0&&actor.mapParticipant?.position&&typeof repulsionDestination==='function'){
   const from=actor.mapParticipant.position,plan=repulsionDestination(next,request.actorId);
   if(plan&&position(plan.to)&&plan.to.floor===from.floor&&Number.isFinite(plan.feet)&&plan.feet>0&&plan.feet<=15&&
     Math.abs(Math.hypot(plan.to.x-from.x,plan.to.z-from.z)-plan.feet*.3048)<1e-6){
    const charges=S.spendRepulsionShield(target);consumeTurnResource(next,'reactionsUsed','player');
    actor.mapParticipant.position=copy(plan.to);repulsion={feet:plan.feet,charges};
   }
  }
  if(request.targetId==='player'&&damage>0)fade=B.tryFade(next,'player',damage,{chooseFade,now});

  let diseaseSave=null;if(hit&&actor.bestiaryId==='aboleth'&&action.id==='action-1'&&target.hp>0&&!target.abolethDisease&&!T.diseaseImmune(target)){diseaseSave=B.savingThrow(target,'con',14,{random,chooseLuck:request.targetId==='player'?chooseLuck:undefined,
   allyFortune:(r,adv)=>allyFortune?.(next,request.targetId,r,adv,'salvación de aliado')||r});if(!diseaseSave.success)target.abolethDisease={version:1,elapsedSeconds:0,drySeconds:0,active:false};}
  if(venom)B.applyChainVenom(target,venom);
  let mucusSave=null;if(hit&&!T.diseaseImmune(actor)&&T.get(target,'mucous-cloud')&&target.creatureEnvironment?.underwater&&T.actionKind(actor,action.id)==='melee'&&Number.isFinite(request.context?.distanceFt)&&request.context.distanceFt>=0&&request.context.distanceFt<=5){mucusSave=B.savingThrow(actor,'con',14,{random});if(!mucusSave.success)actor.mucousCloud={version:1,breathing:'water-only',remainingSeconds:Math.max(actor.mucousCloud?.remainingSeconds||0,B.rollDie(4,random)*3600)};}
  B.breakSpellVeil(actor);B.syncSpellVeil(next,now);
  next.revision++;next.actionSequence++;next.encounterActions=[...(next.encounterActions||[]),request.id].slice(-200);next.lastEncounterAction={id:request.id,actorId:request.actorId,targetId:request.targetId,roll,dice,hit,critical,damage,survival,healing,damageBreakdown,diseaseSave,mucusSave,...(fightingGuard?{fightingGuard}:{}),...(tomb?{tomb}:{}),...(intercepted?{intercepted}:{}),...(parry?{parry}:{}),...(incomingLucky?{incomingLucky}:{}),...(bountiful?{bountiful:true}:{}),
   ...(oneRerolled?{oneRerolled}:{}),...(flare?{phlegethos:flare}:{}),...(fade?{fadeAway:true}:{}),...(reaction?{reaction}:{}),...(repulsion?{repulsion}:{})};return next;
 }
 function strike(state,request,options={}){if(request?.departure===true||request?.commanded===true||!options.confirmed||!B.validState(state)||!request||request.revision!==state.revision||typeof request.id!=='string'||!request.id||request.id.length>120||(state.encounterActions||[]).includes(request.id))throw Error('DND_ENCOUNTER_INVALID');const actor=state.actors[request.actorId];if(!actor||state.player.mountedOn?.id===request.actorId&&state.player.mountedOn.mode==='controlled')throw Error('DND_ENCOUNTER_INVALID');if(webAction(actor,request.actionId))return rollWeb(state,request,options);if(state.creatureTurns&&!ownActionAvailable(state,request.actorId))throw Error('DND_TURN_INVALID');const originalPlan=attackPlan(actor,request.actionId),plan=B.hasWarlockEffect(actor,'slow')?originalPlan.slice(0,1):originalPlan;let next=state;const attacks=[];for(let i=0;i<plan.length;i++){const target=request.targetId==='player'?next.player:next.actors[request.targetId];if(i&&(target?.hp===0||!next.actors[request.actorId]?.hp))break;
  if(i&&attacks.some(a=>a.repulsion)&&typeof options.afterRepulsionReach==='function'&&!options.afterRepulsionReach(next,request.actorId,request.targetId,plan[i].id))break;
  next=strikeOne(next,{...request,id:request.id+':'+i,revision:next.revision,actionId:plan[i].id},options);attacks.push(next.lastEncounterAction);}next.encounterActions=[...(next.encounterActions||[]),request.id].slice(-200);if(request.targetId==='player')next=recordObservation(next,actor.bestiaryId,{notes:next.bestiary?.entries?.['species-'+actor.bestiaryId]?.notes||'',actionId:request.actionId});if(next.creatureTurns)consumeTurnResource(next,'actionsUsed',request.actorId);next.lastEncounterAction={...next.lastEncounterAction,id:request.id,actionId:request.actionId,attacks,damage:attacks.reduce((n,a)=>n+a.damage,0),hit:attacks.some(a=>a.hit)};return next;}
 function commandStrike(state,request,{chooseManeuver,random=Math.random,...options}={}){
  const t=state.creatureTurns,ally=state.actors[request.actorId],p=state.player;
  if(!validEvent(state,request)||!options.confirmed||!B.bonusActionAvailable(state,'player')||
   ally?.mapParticipant?.relation!=='ally'||!canReact(state,request.actorId)||
   t.actionsUsed?.includes('player')&&!t.playerAttacked||
   (t.martialAttacks||0)>=Math.max(1,p.features?.class?.extraAttack||1))throw Error('DND_COMMAND');
  const next=copy(state),spent=B.spendManeuver(next.player,'commanders-strike',{choose:chooseManeuver,random});
  if(!spent)return state;
  const hit=strikeOne(next,{...request,commanded:true,commandDie:spent.face},{...options,random});
  const h=hit.creatureTurns;h.martialAttacks=(h.martialAttacks||0)+1;h.playerAttacked=true;
  if(!h.actionsUsed?.includes('player'))consumeTurnResource(hit,'actionsUsed','player');
  consumeTurnResource(hit,'bonusActionsUsed','player');consumeTurnResource(hit,'reactionsUsed',request.actorId);
  return hit;
 }
 function departureStrike(state,request,options){
  const t=state.creatureTurns,mounted=request.mountedTravel===true,
   rider=state.player.mountedOn,active=t?.order[t.at],reactionMove=request.reactionMovement===true&&state.player.reactionRetreat?.remaining>0,targetId=mounted?request.targetId:'player';
  if(!t?.active||!options?.confirmed||!canReact(state,request.actorId)||
    (mounted?(!rider||active!==rider.id||t.practiceDisengaged||targetId!=='player'&&targetId!==rider.id):!reactionMove&&active!=='player')||
    !mounted&&(!reactionMove&&(t.playerDisengaged||t.mobileProtected?.includes(request.actorId))||(typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects)?.statusFlag(state.player,'ignoreOpportunityAttacks')))throw Error('DND_OPPORTUNITY_UNAVAILABLE');
  const next=strikeOne(state,{...request,departure:true,targetId},options);
  consumeTurnResource(next,'reactionsUsed',request.actorId);
  return next;
 }
 return Object.freeze({search,webAction,seesInvisible,departureStrike,commandStrike,practiceCreature,crusherDestinations,applyCrusherCritical,movePracticeCreature:moveCreature,moveCreature,sentinelRetaliation,gloriousCounter,mapSpellOptions,mapSpell,mageSlayerReply,reachCrossings,canReact,spendReaction,endEncounter,ownActionAvailable,allyTest,dodge,escapeWeb,rechargeProbability,instantiate,add,adjust,strike,validTurns,turn,remove,recover,save,mucousCloud,advanceTime,damageRange,damageParts,rangeByType,attackPlan,availableActions,recordObservation,setEnvironment,elapse,actionRange,moistenSkin});
});
