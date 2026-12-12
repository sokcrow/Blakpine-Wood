/* Acciones mágicas 2014: transacción pura, recursos y resolución explícita del DM. */
(function(root,factory){const n=typeof module==='object'&&module.exports;if(n)require('./fh-dnd-extra-spell-data.js');const api=factory(n?require('./fh-dnd-content-2014.js'):root.FHDndContent2014,n?require('./fh-dnd-capacities.js'):root.FHDndCapacities,n?require('./fh-dnd-combat.js'):root.FHDndCombat,n?require('./fh-dnd-sheet.js'):root.FHDndSheet,n?require('./fh-dnd-creature-traits.js'):root.FHDndCreatureTraits,n?require('./fh-dnd-spell-profile.js'):root.FHDndSpellProfile);if(n)module.exports=api;else root.FHDndSpellActions=api;})(globalThis,function(D,C,B,S,T,P){
 'use strict';const copy=v=>JSON.parse(JSON.stringify(v)),fail=c=>{throw Error(c);},int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 const aliases={'purify-food-drink':'purify-food-and-drink','detect-evil-good':'detect-evil-and-good','protection-evil-good':'protection-from-evil-and-good','create-destroy-water':'create-or-destroy-water','tashas-hideous-laughter':'hideous-laughter'};
 const armorSpells=new Set(['mage-armor','shield-of-faith','barkskin','haste','warding-bond','shield']);
 const orbs=()=>typeof module==='object'&&module.exports?require('./fh-dnd-spell-orbs.js'):globalThis.FHDndSpellOrbs;
 function orbAction(state,request,options={}){
  let cost=0,rerolled=0;
  const next=orbs().action(state,request,{...options,attackRiders,finishAttackRiders,prepare:(actor,o)=>{
   const after=typeof options.chooseEmpowered==='function'?(faces,sides)=>{
    const cap=Math.min(faces.length,Math.max(1,Math.floor((actor.abilities.cha-10)/2))-rerolled);
    if(cap<=0||!rerolled&&!metamagicOptions(actor,o.spellId,o.slotLevel).some(m=>m.id==='empowered'&&m.remaining>=1))return faces;
    const picks=options.chooseEmpowered({faces:[...faces],sides,cap});
    if(!Array.isArray(picks)||!picks.length||picks.length>cap||new Set(picks).size!==picks.length||picks.some(i=>!int(i,0,faces.length-1)))return faces;
    if(!rerolled){Object.assign(actor,payMetamagic(actor,1));cost++;}rerolled+=picks.length;return faces.map((v,i)=>picks.includes(i)?B.rollDie(sides,options.random??Math.random):v);
   }:null;
   return {rollSpec:(d,r,c=false)=>rollSpec(d,r,c,actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)?2:1,d.type==='fire'&&has(actor,'flames-phlegethos')&&typeof options.chooseFlamesDie==='function'?options.chooseFlamesDie:null,after),canSeek:a=>metamagicOptions(a,o.spellId,o.slotLevel).some(m=>m.id==='seeking'&&m.remaining>=2),spendSeeking:a=>{cost+=2;return payMetamagic(a,2);}};
  }});
  if(cost)next.lastSpell.metamagicCost=cost;syncWarlockEffects(next,request.now);return next;
 }
 const weapons=()=>typeof module==='object'&&module.exports?require('./fh-dnd-spell-weapons.js'):globalThis.FHDndSpellWeapons;
 function weaponAction(state,request,options={}){const w=Array.isArray(state?.spellWeapons)?state.spellWeapons.find(w=>w.id===request?.weaponId):null;const next=weapons().action(state,request,{...options,attackRiders,finishAttackRiders,rollSpec,canSeek:a=>!!w&&metamagicOptions(a,w.spellId,w.slotLevel).some(o=>o.id==='seeking'&&o.remaining>=2),spendSeeking:a=>payMetamagic(a,2)});syncWarlockEffects(next,request.now);return next;}
 const weaponSpells=()=>typeof module==='object'&&module.exports?require('./fh-dnd-weapon-spells.js'):globalThis.FHDndWeaponSpells;
 const automatic=new Set(Object.values(D.spells).filter(s=>s.automaticResolution===true).map(s=>s.id));
 function spellReach(p,id,metamagic=null){
  const spell=D.spells[id];if(!spell)return null;const result=P.range(spell,p,{metamagic});return result.kind==='self'?null:result.feet;
 }
 function attackRange(p,id,metamagic=null){
  const spell=D.spells[id],attack=spell?.attack_type;
  return attack?{ranged:attack==='ranged',feet:spellReach(p,id,metamagic)??spell.targeting?.additionalRangeFt??null}:null;
 }
 function grants(p){const out=[...(p.spellcasting?.spells||[]).map(s=>({...s,origin:'class',...(p.features?.class?.choices?.arcanum?.[s.spellLevel]===s.id?{resourceKey:'class:arcanum-'+s.spellLevel,slotCasting:false,uses:1}:{})}))];for(const [origin,ss]of [['race',p.features?.race?.spells],['background',p.features?.background?.spells],...(p.features?.feats||[]).map(f=>['feat:'+f.id,f.spells])])for(const s of ss||[])out.push({...s,id:aliases[s.id]||s.id,origin,resourceKey:origin+':'+s.id});if(p.classId==='wizard')for(const id of p.spellcasting?.spellbook||[])if(D.spells[id]?.ritual&&!out.some(s=>s.id===id))out.push({id,ability:'int',dc:p.spellcasting.dc,attackBonus:p.spellcasting.attackBonus,origin:'class',ritualOnly:true});
  for(const g of out)if(g.origin==='feat:magic-initiate'){
   const klass=p.features.feats.find(f=>f.id==='magic-initiate').choices?.magicClass;
   g.slotCasting=p.classId===klass&&(!['wizard','cleric','druid'].includes(klass)||p.spellcasting?.spells?.some(k=>k.id===g.id));
  }
  for(const g of out)if(p.features?.class?.choices?.optionalFeatures?.includes('primal-awareness')&&['speak-with-animals','beast-sense','speak-with-plants','locate-creature','commune-with-nature'].includes(g.id)&&g.origin==='class'){g.resourceKey='class:primal-awareness-'+g.id;g.uses=1;}
  if(p.classId==='warlock'&&p.level>=5&&p.features?.class?.choices?.invocations?.includes('sign-of-ill-omen')){
   const feat=typeof module==='object'&&module.exports?require('./fh-dnd-feats.js'):globalThis.FHDndFeats;
   const curse=feat?.restrictedSpell('sign-of-ill-omen');
   if(curse)out.push({...curse,origin:'invocation:sign-of-ill-omen',resourceKey:'invocation:sign-of-ill-omen'});
  }
  const book=ritualBook(p);
  if(book)for(const id of book.copied)out.push({id,origin:book.origin,ability:book.ability,spellLevel:D.spells[id].level,ritualOnly:true,slotCasting:false});
  const wish=out.find(g=>g.id==='wish');if(wish&&p.pendingWish&&!p.wishLost)out.push({id:p.pendingWish.spellId,origin:'wish',ability:wish.ability,dc:wish.dc,attackBonus:wish.attackBonus,ignoreComponents:true,uses:null,slotCasting:false,wishLevel:p.pendingWish.level});
  return out.filter(s=>Object.hasOwn(D.spells,s.id));}
 function dice(formula,mod,random,critical=false,minFace=1,one=null,after=null){
  let spec;try{spec=P.parseDice(formula,mod);}catch{fail('DND_SPELL_EFFECT_MANUAL');}
  return rollSpec(spec,random,critical,minFace,one,after);
 }
 function rollSpec(spec,random,critical=false,minFace=1,one=null,after=null){
  if(!spec||spec.known===false)fail('DND_SPELL_EFFECT_MANUAL');
  return P.rollDice(spec,({count:n,sides})=>{
   if(!one&&!after)return B.rollDamage(n,sides,0,{random,critical,minFace});
   const faces=Array.from({length:n},(_,index)=>{const v=B.rollDie(sides,random);return v===1&&one?.({index,sides})===true?B.rollDie(sides,random):v;});
   return B.damageTotal(after?.(faces,sides)||faces,sides,0,{critical,minFace});
  });
 }
 function formula(table,level){const result=P.threshold(table,level);if(result===null)fail('DND_SPELL_EFFECT_MANUAL');return result;}
 function mitigate(target,raw,type,options={}){return B.mitigateDamage(target,raw,type,{magical:true,spell:true,...options});}
 function ritualBook(p){
  const tome=p.features?.feats?.find(f=>f.id==='eldritch-adept'&&f.invocation==='book-of-ancient-secrets');
  const feat=tome||p.features?.feats?.find(f=>f.id==='ritual-caster'),klass=tome?'any':feat?.choices?.magicClass;
  if(!feat||!['any','bard','cleric','druid','sorcerer','warlock','wizard'].includes(klass))return null;
  const known=(feat.spells||[]).map(x=>x.id),level=Math.ceil(p.level/2);
  const candidates=Object.values(D.spells).filter(x=>x.ritual&&x.level>0&&x.level<=level&&(tome||x.classes.includes(klass)));
  const entries=tome?p.tomeRitualCopies:p.ritualCopies;
  const copied=[...new Set(Array.isArray(entries)?entries:[])].filter(id=>!known.includes(id)&&candidates.some(x=>x.id===id));
  return {klass,origin:tome?'feat:eldritch-adept':'feat:ritual-caster',level,ability:feat.spells?.[0]?.ability,known,copied,options:candidates.filter(x=>!known.includes(x.id)&&!copied.includes(x.id))};
 }
 function copyRitual(state,id,{written=false}={}){
  const book=ritualBook(state.player),spell=book?.options.find(r=>r.id===id);
  if(!B.validState(state)||state.creatureTurns||!state.player.hp||!written||!spell)fail('DND_RITUAL_BOOK');
  const coins=B.spendCoins(state.player.inventory?.coins,spell.level*5000);
  if(!coins)fail('DND_RITUAL_GOLD');
  const next=copy(state);next.player[book.klass==='any'?'tomeRitualCopies':'ritualCopies']=[...book.copied,id];next.player.inventory.coins=coins;next.revision++;
  return {state:next,minutes:120*spell.level,cost:50*spell.level};
 }
 const initiate=grant=>['feat:magic-initiate','feat:artificer-initiate','feat:fey-touched','feat:shadow-touched','feat:wood-elf-magic'].includes(grant?.origin);
 function initiateMethods(p,grant){
  if(!initiate(grant))return [];
  const level=D.spells[grant.id]?.level,balances=C.balances(p);
  if(level===0)return [{id:'cantrip',level,remaining:null}];
  if(!(level>=1&&level<=9))return [];
  const free=balances.find(b=>b.key===grant.resourceKey);
  return [...(free?.remaining?[{id:'free',level,remaining:free.remaining}]:[]),
   ...(grant.slotCasting===false?[]:balances.filter(b=>b.remaining&&b.key.startsWith('class:slot:')&&+b.key.split(':').at(-1)>=level)
    .map(b=>({id:b.key,level:+b.key.split(':').at(-1),remaining:b.remaining})))];
 }
 const has=(p,id)=>p.features?.feats?.some(f=>f.id===id)===true;
 const needsMaterial=(p,grant,spell)=>!grant.ignoreComponents&&!grant.ignoreMaterial&&
  (spell.components.includes('M')||p.classId==='artificer'&&grant.origin==='class');
 function artisanFocus(p,grant){
  const tool=p.features?.feats?.find(f=>f.id==='artificer-initiate')?.choices?.tool,spell=D.spells[grant?.id];
  return tool&&grant?.ability==='int'&&spell&&p.tools?.includes(tool)&&needsMaterial(p,grant,spell)&&!(spell.materialGp>0||spell.consumed)?tool:null;
 }

 function opportunityRange(actor,id){
  const s=D.spells[id];
  if(!s||s.spell_weapon||s.casting_time!=='1 action'||s.area_of_effect||!automatic.has(id)||['acid-splash','mass-cure-wounds'].includes(id))return null;
  const feet=attackRange(actor,id)?.feet??(s.range==='Touch'?5:Number(/^(\d+) feet?$/.exec(s.range)?.[1]));
  return Number.isFinite(feet)&&feet>0?feet:null;
 }
 // Los datos del DM representan efectos de la escena, no nuevos objetos de inventario.
 const sceneSchools=['abjuration','conjuration','divination','enchantment','evocation','illusion','necromancy','transmutation'];
 const sceneOrigins=['feat:drow-high-magic','feat:eldritch-adept'];
 const invocationSpell=(id,origin)=>origin==='feat:eldritch-adept'&&['mage-armor','false-life','speak-with-animals','disguise-self','silent-image'].includes(id);
 const sceneInvocation=(id,origin)=>D.spells[id]?.scene_cast==='invocation'||invocationSpell(id,origin);
 const classControl=(id,origin)=>origin==='class'&&D.spells[id]?.control_spell===true;
 const advancedInvocation=(id,origin)=>classControl(id,origin)||id==='bestow-curse'&&origin==='invocation:sign-of-ill-omen'||origin==='feat:eldritch-adept'&&['bane','slow','hold-monster','compulsion','confusion','bestow-curse','polymorph','conjure-elemental','jump','speak-with-dead','alter-self','arcane-eye','freedom-of-movement','water-breathing'].includes(id);
 const legacyFey=(id,origin)=>id==='misty-step'&&['feat:fey-touched','feat:fey-teleportation'].includes(origin);
 const sceneResource=(id,origin)=>origin==='wish'||!(id==='mage-hand'&&origin==='feat:telekinetic')&&(classControl(id,origin)||!!D.spells[id]?.scene_cast&&!legacyFey(id,origin)&&!(origin==='feat:eldritch-adept'&&invocationSpell(id,origin))&&!(origin==='feat:drow-high-magic'&&['detect-magic','levitate','dispel-magic'].includes(id)));
 function controlCastModes(actor,grant,state,actorId='player'){
  if(grant?.origin==='wish')return actor.pendingWish&&!actor.wishLost?[{id:'wish-copy',level:grant.wishLevel,innate:false,remaining:1}]:[];
  if(grant?.id==='wish'&&actor.wishLost)return [];
  if(!grant||!sceneResource(grant.id,grant.origin))return [];
  const pending=state&&B.delayedSpell(state,actorId);
  if(pending?.kind==='spell'&&pending.spellId===grant.id&&pending.origin===grant.origin&&B.completingSpell(state,actorId,{kind:'spell',spellId:grant.id,origin:grant.origin}))return [{id:pending.innate?'free':'class:slot:'+pending.level,level:pending.level,innate:pending.innate===true,remaining:1,completing:true,pact:null}];
  const balances=C.balances(actor);
  const spell=D.spells[grant.id];
  if(spell.scene_cast){
   const ritual=spell.ritual&&!state?.creatureTurns&&!initiate(grant)&&(grant.ritualOnly||['wizard','cleric','druid','bard','artificer'].includes(actor.classId)||spell.id==='find-familiar'&&actor.classId==='warlock'&&actor.features?.class?.choices?.pact==='chain')?[{id:'ritual',level:spell.level,innate:false,ritual:true,remaining:null}]:[];
   if(grant.ritualOnly)return ritual;
   if(spell.level===0)return [{id:'cantrip',level:0,innate:false,remaining:null}];
   if(grant.origin!=='class'&&grant.uses===null)return [{id:'will',level:spell.level,innate:false,remaining:null},...ritual];
   if(initiate(grant))return initiateMethods(actor,grant).map(m=>({...m,innate:m.id==='free'}));
   const free=grant.resourceKey&&balances.find(b=>b.key===grant.resourceKey&&b.remaining>0);
   const slots=grant.slotCasting===false||grant.classSlotsOnly&&actor.classId!==grant.classId?[]:balances.filter(b=>b.key.startsWith('class:slot:')&&b.remaining>0&&Number(b.key.split(':').at(-1))>=spell.level).map(b=>({id:b.key,level:Number(b.key.split(':').at(-1)),innate:false,remaining:b.remaining})).sort((a,b)=>a.level-b.level);
   return [...(free?[{id:'free',level:spell.level,innate:true,remaining:free.remaining}]:[]),...slots,...ritual];
  }
  if(grant.slotCasting===false){const free=balances.find(b=>b.key===grant.resourceKey&&b.remaining>0);return free?[{id:'free',level:D.spells[grant.id].level,innate:true,remaining:free.remaining,pact:null}]:[];}
  return balances.filter(b=>b.key.startsWith('class:slot:')&&b.remaining>0&&Number(b.key.split(':').at(-1))>=D.spells[grant.id].level).map(b=>({id:b.key,level:Number(b.key.split(':').at(-1)),innate:false,remaining:b.remaining,pact:null})).sort((a,b)=>a.level-b.level);
 }
 function invocationCastMode(actor,grant,state,actorId='player'){
  if(grant&&classControl(grant.id,grant.origin))return controlCastModes(actor,grant,state,actorId)[0]??null;
  if(!grant)return null;
  const pending=state&&B.delayedSpell(state,actorId);
  if(grant.pactRequired&&pending?.kind==='spell'&&pending.spellId===grant.id&&pending.origin===grant.origin&&
    B.completingSpell(state,actorId,{kind:'spell',spellId:grant.id,origin:grant.origin}))
   return {level:pending.level,pact:pending.pact,remaining:1,completing:true};
  if(!grant.pactRequired)return {level:D.spells[grant.id]?.level??0,pact:null,remaining:grant.uses==null?null:C.balances(actor).find(b=>b.key===grant.resourceKey)?.remaining??0};
  const slots=actor.classId==='warlock'&&actor.spellcasting?.recovery==='short-or-long-rest'?C.balances(actor).filter(b=>b.key.startsWith('class:slot:')&&+b.key.split(':').at(-1)>=D.spells[grant.id].level):[];
  const free=C.balances(actor).find(b=>b.key===grant.resourceKey),slot=slots.find(b=>b.remaining>0);
  return {level:slot?+slot.key.split(':').at(-1):D.spells[grant.id].level,pact:slot?.key??null,remaining:free?.remaining??0};
 }
 const sceneSpell=(id,origin)=>origin==='wish'||!!D.spells[id]?.scene_cast&&!legacyFey(id,origin)&&!(id==='mage-hand'&&origin==='feat:telekinetic')||id==='hex'||invocationSpell(id,origin)||advancedInvocation(id,origin)||sceneOrigins.includes(origin)&&['detect-magic','levitate','dispel-magic'].includes(id);
 const actorAt=(state,id)=>id==='player'?state.player:Object.hasOwn(state.actors,id)?state.actors[id]:null;
 const heldConcentration=a=>!!a?.hp&&!a.conditions?.some(x=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(x));
 function senseBlocked(barriers){
  if(!Array.isArray(barriers)||barriers.some(x=>!x||!['stone','metal','lead','wood','dirt','other'].includes(x.material)||!Number.isFinite(x.inches)||x.inches<0))fail('DND_SCENE_BARRIER');
  return barriers.some(({material,inches})=>material==='lead'&&inches>0||inches>=({stone:12,metal:1,wood:36,dirt:36}[material]??Infinity));
 }
 const propAt=(state,id)=>typeof id==='string'&&id.startsWith('prop:')?(state.sceneMagic||[]).find(x=>x?.targetId==='prop'&&x.id===id.slice(5)):null;
 function sceneEffects(state,now){
  const Z=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones;
  const active=Z?.magicalEffects?.(state,now)||[];
  for(const item of Array.isArray(state.sceneMagic)?state.sceneMagic:[]){
   if(!item||typeof item.id!=='string'||typeof item.name!=='string'||(!actorAt(state,item.targetId)&&item.targetId!=='prop')||item.expires!=null&&item.expires<=now)continue;
   if(item.projection&&(!projectionActive(state,item,now)||item.projection.starts>now))continue;
   if(item.taskEffect&&!taskActive(state,item,now))continue;
   if(item.utilityEffect&&(!utilityActive(state,item,now)||item.utilityEffect.starts>now))continue;
   if(!item.mundane)active.push(item.targetId==='prop'?{...item,targetId:'prop:'+item.id}:item);
  }
  for(const [who,a] of [['player',state.player],...Object.entries(state.actors)]){
   const c=a.spellcasting?.concentration,spell=D.spells[c?.spellId];
   if(heldConcentration(a)&&spell&&!spell.projection&&Array.isArray(c.targets)&&(c.expires==null||c.expires>now))
    for(const id of c.targets){const prop=propAt(state,id);if(actorAt(state,id)||prop)active.push({id:'concentration:'+who+':'+id,name:spell.id,school:spell.school,targetId:id,level:c.slotLevel||spell.level,owner:who,actionId:c.actionId,kind:'concentration',...(prop?{point:prop.point}:c.point?{point:c.point}:{})});}
   for(const [key,e] of Object.entries(a.invocationEffects||{}))if(e.expires>now&&D.spells[key]&&!D.spells[key].concentration)active.push({id:'invocation:'+key+':'+who,name:key,targetId:who,school:D.spells[key].school,level:e.slotLevel??D.spells[key].level,kind:'invocation'});
   for(const [key,e] of Object.entries(a.warlockEffects||{}))if((e.expires>now||e.original&&e.beast&&e.expires===null)&&D.spells[key]&&!e.concentrating)
    active.push({id:'warlock:'+key+':'+who,name:key,targetId:who,school:D.spells[key].school,
     level:e.level??D.spells[key].level,kind:'warlock'});
   if(a.longstride?.expires>now)active.push({id:'stride:'+who,name:'longstrider',targetId:who,school:'transmutation',level:1,kind:'stride'});
  }
  return active;
 }
 function recordSceneMagic(state,{id,name,targetId,level=null,school=null,expires=null,point=null,mundane=false}={},confirmed=false){
  if(!B.validState(state)||confirmed!==true||typeof id!=='string'||!id||id.length>120||!name||typeof name!=='string'||name.length>80||
     (!actorAt(state,targetId)&&!(targetId==='prop'&&point&&['x','z','floor'].every(k=>Number.isFinite(point[k]))))||
     level!==null&&!int(level,0,9)||school!==null&&!sceneSchools.includes(school)||
     expires!==null&&!Number.isFinite(expires)||(state.sceneMagic||[]).some(m=>m.id===id)||(state.sceneMagic||[]).length>=100)fail('DND_SCENE_MAGIC');
  if(mundane&&(targetId!=='prop'||level!==null||school!==null))fail('DND_SCENE_MAGIC');
  const n=copy(state);n.sceneMagic=[...(n.sceneMagic||[]),{id,name,targetId,level,school,expires,...(mundane?{mundane:true}:{}),...(targetId==='prop'?{point:copy(point),...(state.player.scenePlane&&state.player.scenePlane!=='material'?{object:{plane:state.player.scenePlane}}:{})}:{})}];n.revision++;
  return n;
 }
 function divinationBlocked(state,id,now,world=null){const a=actorAt(state,id),Z=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones;return Z?.divinationBlocked?.(state,id,world,now)===true|| Object.values(a?.warlockEffects||{}).some(e=>e.divinationProtected&&(e.expires==null||e.expires>now))||projections(state,now).some(e=>e.projection.concealTarget===id);}
 function perceivedType(state,id,now){const p=projections(state,now).filter(e=>e.projection.auraTarget===id&&e.projection.auraType).at(-1);return p?.projection.auraType??actorAt(state,id)?.creatureType??(id==='player'?'humanoid':null);}
 function perceivedMagic(state,now){
  const active=sceneEffects(state,now),auras=projections(state,now).filter(e=>e.projection.auraTarget);
  let rows=active.filter(e=>!auras.some(a=>a.id===e.id));
  for(const e of auras){const p=e.projection;if(p.auraSchool==='unchanged')continue;rows=rows.filter(x=>x.targetId!==p.auraTarget);if(p.auraSchool!=='mundane')rows.push({id:e.id,name:e.name,targetId:p.auraTarget,school:p.auraSchool,level:e.level,...(propAt(state,p.auraTarget)?{point:propAt(state,p.auraTarget).point}:{})});}
  return rows.filter(e=>!divinationBlocked(state,e.targetId,now));
 }
 function senseSceneMagic(state,{actorId='player',now,aura=false,context}={}){
  const a=actorAt(state,actorId),c=a?.spellcasting?.concentration;
  if(!Number.isFinite(now)||!heldConcentration(a)||c?.spellId!=='detect-magic'||!Number.isFinite(c.expires)||c.expires<=now||typeof context!=='function')fail('DND_SCENE_DETECT');
  const nearby=perceivedMagic(state,now).filter(e=>{
   if(e.actionId===c.actionId&&e.owner===actorId)return false;
   if(divinationBlocked(state,e.targetId,now)&&e.targetId!==actorId)return false;
   const g=context(e);
   return g&&Number.isFinite(g.distance)&&g.distance>=0&&g.distance<=30+1e-8&&!senseBlocked(g.barriers||[])&&(!aura||g.visible===true);
  });
  return aura?nearby.map(({id,name,targetId,school})=>({id,name,targetId,school})):nearby.length>0;
 }
 function removeSceneMagic(state,e){
  if(e.taskEffect){endTask(state,e);return;}
  if(e.kind==='zone'){const Z=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones;Z.dispelZone(state,e.actionId);return;}
  if(e.utilityEffect?.mode==='hand'&&state.mageHand?.actionId===e.id)delete state.mageHand;
  if(e.utilityEffect?.concentrating){const u=e.utilityEffect,owner=actorAt(state,u.owner);if(owner?.spellcasting?.concentration?.actionId===(u.actionId??e.id))owner.spellcasting.concentration=null;}
  if(e.projection){const owner=actorAt(state,e.projection.owner),c=owner?.spellcasting?.concentration;if(e.projection.concentrating&&c?.actionId===e.projection.actionId)owner.spellcasting.concentration=null;if(e.projection.auraTarget){const holder=actorAt(state,e.projection.auraTarget)??propAt(state,e.projection.auraTarget);if(holder)delete holder.auraCastHistory;}const concealed=actorAt(state,e.projection.concealTarget);if(concealed?.warlockEffects?.[e.name]?.actionId===e.id)removeWarlockEffect(concealed,e.name);}
  if(e.kind==='invocation'){const actor=actorAt(state,e.targetId);delete actor.invocationEffects?.[e.name];if(e.name==='false-life')actor.temporaryHp=0;return;}
  if(e.kind==='warlock'){removeWarlockEffect(actorAt(state,e.targetId),e.name);return;}
  if(e.kind==='stride'){delete actorAt(state,e.targetId).longstride;return;}
  if(e.kind==='concentration'){
   const owner=actorAt(state,e.owner),c=owner.spellcasting.concentration;
   if(c.targets.length<=1)owner.spellcasting.concentration=null;
   else c.targets=c.targets.filter(id=>id!==e.targetId);
   const target=actorAt(state,e.targetId);
   if(target?.spellVeil?.actionId===e.actionId)delete target.spellVeil;
   return;
  }
  state.sceneMagic=(state.sceneMagic||[]).filter(x=>x.id!==e.id);
 }
 function castInvocation(state,request,{random,chooseTemporaryHp,world=null}){
  const {actorId,spellId,targetId,now,description,point,distance}=request;
  const actor=actorAt(state,actorId),armored=actor?.features?.creation?.input?.armorId,def=D.spells[spellId];
  if(targetId!==actorId||spellId==='mage-armor'&&armored&&armored!=='none')fail('DND_INVOCATION_ARMOR');
  if(['disguise-self','silent-image'].includes(spellId)&&(!description||typeof description!=='string'||description.length>240))fail('DND_INVOCATION_DESCRIPTION');
  if(spellId==='silent-image'&&(!point||!['x','z','floor'].every(k=>Number.isFinite(point[k]))||!Number.isFinite(distance)||distance<0||distance>spellReach(actor,spellId,request.metamagic)+1e-8))fail('DND_SCENE_TARGET');
  if(spellId==='silent-image'&&world){const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial,G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea,from=W.position(state,actorId,world);if(!from||!G.point(world.point(point))||G.distance(world.point(from),world.point(point))>spellReach(actor,spellId,request.metamagic)*.3048+1e-7||world.canAffect(from,point)!==true)fail('DND_SCENE_TARGET');}
  const next=cast(state,{...request,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{random,dm:true,scene:true});
  if(next.lastSpell.delayed)return next;
  const a=actorAt(next,actorId),flags=a.invocationEffects||(a.invocationEffects={});
  const standard=sceneResource(spellId,request.origin),grant=grants(actor).find(g=>g.id===spellId&&g.origin===request.origin),profile=P.resolve(actor,spellId,{slotLevel:request.slotLevel,metamagic:request.metamagic}),start=now+(request.ritual?10.1:0),dc=grant.dc??8+Math.floor((actor.abilities[grant.ability]-10)/2)+Math.ceil(actor.level/4)+1;
  let result={kind:'invocation',spellId};
  if(spellId==='false-life'){
   const current=a.temporaryHp||0,amount=B.rollDie(4,random)+4,replace=!current||chooseTemporaryHp?.({current,amount})===true;
   if(replace){if(a.tombOfLevistus)a.tombOfLevistus.ownsPool=false;a.temporaryHp=amount;flags[spellId]={expires:now+60};}
   result={...result,temporaryHp:a.temporaryHp,replaced:replace};
  }else if(spellId==='silent-image'){
   Object.assign(a.spellcasting.concentration,{expires:start+profile.duration.minutes,point:copy(point),description,seenThrough:[],...(standard?{dc}:{})});
  }else {
   flags[spellId]={expires:start+profile.duration.minutes,...(standard?{slotLevel:profile.slotLevel}:{}),...(description?{description,seenThrough:[],...(standard?{dc}:{})}:{})};
   if(spellId==='mage-armor'&&a.warlockEffects)delete a.warlockEffects['mage-armor'];
  }
  if(standard)next.lastSpell.manual=false;
  next.lastSpell.scene=result;return next;
 }
 const knowsInvocation=(actor,id)=>actor?.features?.feats?.some(f=>f.invocation===id)||actor?.features?.class?.choices?.invocations?.includes(id)||false;
 function gazeSubject(state,now){
  const link=connectionActive(state,'player','beast-sense',now);if(link?.borrowing&&actorAt(state,link.borrowTarget)?.hp>0)return link.borrowTarget;
  const e=state.player.borrowedSenses,t=state.creatureTurns;
  return e&&heldConcentration(state.player)&&heldConcentration(actorAt(state,e.targetId))&&(!e.spellFamiliar||actorAt(state,e.targetId)?.summonedMagic?.bond==='familiar'&&actorAt(state,e.targetId).summonedMagic.owner==='player')&&
   (t?Number.isFinite(e.round)&&e.round>=t.round:e.round==null&&e.expires>now)?e.targetId:null;
 }
 function borrowSenses(state,{targetId,distance,now,consent=false,extend=false}){
  const who=actorAt(state,targetId),t=state.creatureTurns;
  if(!knowsInvocation(state.player,'gaze-of-two-minds')||!heldConcentration(state.player)||!heldConcentration(who)||who.creatureType!=='humanoid'||!consent||
   !Number.isFinite(now)||!extend&&(!Number.isFinite(distance)||distance<0||distance>5+1e-8)||
   extend&&gazeSubject(state,now)!==targetId)fail('DND_INVOCATION_GAZE');
  if(t&&(!t.active||t.order[t.at]!=='player'||t.actionsUsed?.includes('player')||t.surprised?.includes('player')))fail('DND_SPELL_UNAVAILABLE');
  const n=copy(state);n.player.borrowedSenses={targetId,round:t?t.round+1:null,expires:now+(extend ? .17 : .27)};
  if(t)n.creatureTurns.actionsUsed=[...(t.actionsUsed||[]),'player'];
  n.revision++;return n;
 }
 function transcribeWriting(state,{original,meaning,visible=false,confirmed=false}){
  if(!knowsInvocation(state.player,'eyes-of-rune-keeper')||!heldConcentration(state.player)||
     !visible||!confirmed||typeof original!=='string'||!original.trim()||typeof meaning!=='string'||!meaning.trim()||
     original.length>800||meaning.length>800)fail('DND_INVOCATION_RUNES');
  const n=copy(state);n.player.invocationWriting={original,meaning};n.revision++;return n;
 }
 function pactForms(p){
  const K=typeof module==='object'&&module.exports?require('./fh-dnd-starting-equipment.js'):globalThis.FHDndStartingEquipment;
  const A=typeof module==='object'&&module.exports?require('./fh-dnd-arms.js'):globalThis.FHDndArms;
  const maybeRanged=knowsInvocation(p,'improved-pact-weapon');
  return Object.entries(K?.weapons||{}).filter(([id,w])=>!w.noDamage&&
   (w.range<=10&&!w.ranged||maybeRanged&&Object.hasOwn(A.pactFormsRanged,id))).map(([id])=>id);
 }
 function pactProfile(p,form){
  const A=typeof module==='object'&&module.exports?require('./fh-dnd-arms.js'):globalThis.FHDndArms;
  const K=typeof module==='object'&&module.exports?require('./fh-dnd-starting-equipment.js'):globalThis.FHDndStartingEquipment;
  if(p.classId!=='warlock'||p.level<3||p.features?.class?.choices?.pact!=='blade'||!pactForms(p).includes(form))return null;
  const def=K.weapons[form],r=Object.hasOwn(A.pactFormsRanged,form);
  return {id:A.conjuredPactId,pactForm:form,name:'Arma del Pacto · '+(globalThis.FH_DND_TEXT?.weaponNames?.[form]||form),
   ability:def.ability==='finesse'?'str':def.ability,finesse:def.ability==='finesse',damageCount:def.count||1,damageDie:def.die,
   damageType:def.type,rangeFt:def.range,...(r?{longRangeFt:A.pactFormsRanged[form]}:{}),ranged:r,
   twoHanded:def.twoHanded===true||form==='lance'&&!p.mountedOn,heavy:def.heavy===true,light:def.light===true,proficient:true,magical:true};
 }
 // Rehidrata una manifestación válida sin ejecutar otra acción ni confiar en estadísticas guardadas.
 function restorePactWeapon(previous,p){
  const A=typeof module==='object'&&module.exports?require('./fh-dnd-arms.js'):globalThis.FHDndArms,id=A.conjuredPactId;
  if(!p.inventory)return;
  const saved=previous.attacks?.find(w=>w.id===id);
  const rows=previous.inventory?.items?.filter(x=>x.id===id);
  const weapon=rows?.length===1&&rows[0].quantity===1&&rows[0].sources?.includes('pact')?pactProfile(p,saved?.pactForm):null;
  p.inventory.items=p.inventory.items.filter(x=>x.id!==id);
  p.attacks=p.attacks.filter(w=>w.id!==id);
  if(weapon){
   p.attacks.push(weapon);p.inventory.items.push({id,quantity:1,sources:['pact']});
   if(Array.isArray(previous.hands)&&previous.hands.includes(id)){
    const available=w=>p.attacks.some(x=>x.id===w)&&p.inventory.items.some(x=>x.id===w&&x.quantity>0);
    const h=previous.hands.map(w=>available(w)?w:null);
    const fallback=A.held(p);
    p.hands=h;
    if(!A.held(p).includes(id))p.hands=fallback;
   }
   if(previous.activeAttackId===id&&A.held(p).includes(id))p.activeAttackId=id;
  }
  const bound=previous.pactWeaponId,pact=p.classId==='warlock'&&p.level>=3&&p.features?.class?.choices?.pact==='blade';
  const w=p.attacks.find(x=>x.id===bound),owns=p.inventory.items.some(x=>x.id===bound&&x.quantity>0);
  if(pact&&owns&&w&&!w.natural&&!w.improvised&&(bound===id||!S.rangedAttack(w)||knowsInvocation(p,'improved-pact-weapon')))
   p.pactWeaponId=bound;
 }
 function manifestPactWeapon(state,{form,confirmed=false}={}){
  const A=typeof module==='object'&&module.exports?require('./fh-dnd-arms.js'):globalThis.FHDndArms;
  const p=state.player,t=state.creatureTurns,id=A.conjuredPactId,h=A.held(p).map(x=>x===id?null:x),weapon=pactProfile(p,form);
  if(!weapon||!heldConcentration(p)||!p.inventory||confirmed!==true)fail('DND_INVOCATION_BLADE');
  if(t&&(!t.active||t.order[t.at]!=='player'||t.actionsUsed?.includes('player')||t.surprised?.includes('player')||
   B.hasWarlockEffect(p,'slow')&&t.bonusActionsUsed?.includes('player')))fail('DND_SPELL_UNAVAILABLE');
  const shield=p.features?.creation?.input?.shield===true;
  if(h.every(Boolean)||shield&&h[0]||weapon.twoHanded&&(shield||h.some(Boolean))||p.attacks.some(w=>h.includes(w.id)&&(w.twoHanded||w.id==='lance'&&!p.mountedOn)))fail('DND_INVOCATION_BLADE');
  const n=copy(state),a=n.player;
  a.attacks=[...a.attacks.filter(w=>w.id!==id),weapon];
  a.inventory.items=[...a.inventory.items.filter(i=>i.id!==id),{id,quantity:1,sources:['pact']}];
  h[h[0]===null?0:1]=id;a.hands=h;a.activeAttackId=id;a.pactWeaponId=id;
  if(t)n.creatureTurns.actionsUsed=[...(t.actionsUsed||[]),'player'];
  n.revision++;return n;
 }
 function pactFocus(actor,grant,spell){
  const A=typeof module==='object'&&module.exports?require('./fh-dnd-arms.js'):globalThis.FHDndArms;
  return !!(actor.classId==='warlock'&&grant.origin==='class'&&actor.features?.class?.choices?.pact==='blade'&&
   knowsInvocation(actor,'improved-pact-weapon')&&actor.pactWeaponId&&A?.held(actor).includes(actor.pactWeaponId)&&
   spell.components.includes('M')&&!spell.materialGp&&!spell.consumed);
 }
 function bondPactWeapon(state,{id,confirmed}){
  const a=state.player,t=state.creatureTurns,arms=typeof module==='object'&&module.exports?require('./fh-dnd-arms'):globalThis.FHDndArms;
  const w=a.attacks?.find(x=>x.id===id);
  if(a.classId!=='warlock'||a.features?.class?.choices?.pact!=='blade'||!w||
   !arms?.held(a).includes(id)||w.natural||w.improvised||S.rangedAttack(w)&&!knowsInvocation(a,'improved-pact-weapon')||confirmed!==true)fail('DND_INVOCATION_BLADE');
  if(t&&(!t.active||t.order[t.at]!=='player'||t.actionsUsed?.includes('player')))fail('DND_SPELL_UNAVAILABLE');
  const n=copy(state);n.player.pactWeaponId=id;
  if(t)n.creatureTurns.actionsUsed=[...(t.actionsUsed||[]),'player'];n.revision++;return n;
 }
 const familiarForms=Object.freeze(['bat','cat','crab','frog','hawk','lizard','octopus','owl','poisonous-snake','fish-quipper','rat','raven','sea-horse','spider','weasel','imp','pseudodragon','quasit','sprite','quipper']);
 function bindFamiliar(state,{id,confirmed}){
  const a=actorAt(state,id),caster=state.player;
  const forms=familiarForms;
  if(!['voice-of-the-chain-master','gift-of-the-ever-living-ones'].some(id=>knowsInvocation(caster,id))||caster.features?.class?.choices?.pact!=='chain'||
   !a?.hp||a.mapParticipant?.relation!=='ally'||!forms.includes(a.bestiaryId)||confirmed!==true)fail('DND_INVOCATION_FAMILIAR');
  const n=copy(state);n.player.chainFamiliarId=id;n.revision++;return n;
 }
 function protectorsPage(p){
  return p.classId==='warlock'&&p.level>=9&&p.features?.class?.choices?.pact==='tome'&&knowsInvocation(p,'gift-of-the-protectors');
 }
 function editProtector(state,{id,erase=false,touch,confirmed}){
  const p=state.player,t=state.creatureTurns,ids=p.protectorsPage?.ids||[],a=actorAt(state,id),writer=erase?'player':id,actor=erase?p:a;
  if(!protectorsPage(p)||!heldConcentration(actor)||confirmed!==true||erase&&!ids.includes(id)||
   !erase&&(!a?.hp||touch!==true||ids.includes(id)||ids.length>=S.proficiency(p.level))||
   t&&(!t.active||t.order[t.at]!==writer||t.actionsUsed?.includes(writer)||t.surprised?.includes(writer)))fail('DND_PROTECTORS_PAGE');
  const n=copy(state);n.player.protectorsPage={ids:erase?ids.filter(k=>k!==id):[...ids,id]};
  if(t)n.creatureTurns.actionsUsed=[...(t.actionsUsed||[]),writer];
  n.revision++;return n;
 }
 function scribePage(p){
  return p.classId==='warlock'&&p.level>=5&&p.features?.class?.choices?.pact==='tome'&&knowsInvocation(p,'far-scribe');
 }
 function bookAction(state,id){
  const a=actorAt(state,id),t=state.creatureTurns;
  return heldConcentration(a)&&(!t||t.active&&t.order[t.at]===id&&!t.actionsUsed?.includes(id)&&
   !t.surprised?.includes(id)&&!(B.hasWarlockEffect(a,'slow')&&t.bonusActionsUsed?.includes(id)));
 }
 function editScribe(state,{id,erase=false,touch,confirmed}={}){
  const p=state.player,ids=p.scribePage?.ids||[],writer=erase?'player':id;
  if(!scribePage(p)||!bookAction(state,writer)||touch!==true||confirmed!==true||
   (erase?!ids.includes(id):id==='player'||ids.includes(id)||ids.length>=S.proficiency(p.level)))fail('DND_SCRIBE_PAGE');
  const n=copy(state);n.player.scribePage={ids:erase?ids.filter(k=>k!==id):[...ids,id],messages:n.player.scribePage?.messages||[]};
  if(n.creatureTurns)n.creatureTurns.actionsUsed=[...(n.creatureTurns.actionsUsed||[]),writer];
  n.revision++;return n;
 }
 const scribeWords=raw=>typeof raw==='string'&&raw.length<=800&&raw.trim()&&raw.trim().split(/\s+/u).length<=25?raw.trim():null;
 function sendScribe(state,{id,message,now,otherPlane=false,confirmed}={},random=Math.random){
  const p=state.player,text=scribeWords(message);
  if(!scribePage(p)||!bookAction(state,'player')||!p.scribePage?.ids?.includes(id)||
   !actorAt(state,id)?.hp||!Number.isFinite(now)||!text||confirmed!==true)fail('DND_SCRIBE_MESSAGE');
  const n=copy(state),page=n.player.scribePage,delivered=!otherPlane||B.rollDie(100,random)>5;
  const entry={id,message:text,expires:now+1,sequence:n.revision+1,delivered,replied:false};
  page.messages=[...page.messages.filter(e=>e.expires>now),entry].slice(-32);
  if(n.creatureTurns)n.creatureTurns.actionsUsed=[...(n.creatureTurns.actionsUsed||[]),'player'];
  B.breakSpellVeil(n.player);B.syncSpellVeil(n);
  n.revision++;return n;
 }
 function replyScribe(state,{sequence,reply,now,confirmed}={}){
  const text=scribeWords(reply),e=state.player.scribePage?.messages?.find(e=>e.sequence===sequence);
  if(!scribePage(state.player)||!e?.delivered||e.replied||!heldConcentration(actorAt(state,e.id))||!Number.isFinite(now)||
   e.expires<=now||!text||confirmed!==true)fail('DND_SCRIBE_REPLY');
  const n=copy(state),row=n.player.scribePage.messages.find(e=>e.sequence===sequence);
  row.replied=true;row.reply=text;n.revision++;return n;
 }
 function canInvestFamiliar(p){
  return p.classId==='warlock'&&p.level>=3&&p.features?.class?.choices?.pact==='chain'&&knowsInvocation(p,'investment-of-the-chain-master');
 }
 function investFamiliar(state,{form,medium,ritual=true,slotKey,origin,position,id,confirmed},{canPlace,canReach}={}){
  const actor=state.player,A=typeof module==='object'&&module.exports?require('./fh-dnd-arms.js'):globalThis.FHDndArms;
  if(!canInvestFamiliar(actor)||!heldConcentration(actor)||actor.conditions?.includes('silenced')||A?.somaticHandsFull(actor)||
   state.creatureTurns||!familiarForms.includes(form)||!D.monsters[form]||!['swim','fly'].includes(medium)||confirmed!==true||
   hexFeet(origin,position)>10+1e-8||hexFeet(origin,position)<2.5||canReach?.(origin,position)!==true)
   fail('DND_CHAIN_INVESTMENT');
  const coins=B.spendCoins(actor.inventory?.coins,1000);
  if(!coins)fail('DND_CHAIN_MATERIAL');
  const n=copy(state),older=n.actors[actor.chainFamiliarId];
  if(older?.chainBond?.owner==='player')delete n.actors[actor.chainFamiliarId];
  if(!ritual&&(!slotKey?.startsWith('class:slot:')||!C.balances(actor).some(x=>x.key===slotKey&&x.remaining)))fail('DND_SPELL_SLOT');
  n.player=ritual?n.player:C.spend(n.player,slotKey);
  if(n.player.spellcasting)n.player.spellcasting.concentration=null;
  n.player.inventory.coins=coins;n.player.chainFamiliarId=id;
  B.breakSpellVeil(n.player);delete n.player.warlockShroud;
  const P=typeof module==='object'&&module.exports?require('./fh-dnd-participants.js'):globalThis.FHDndParticipants;
  const placed=P.place(n,{id,species:form,relation:'ally',position},{canOccupy:canPlace});
  const f=placed.actors[id];f.chainBond={owner:'player',invested:true,medium,activeMode:'walk',nativeFt:parseInt(D.monsters[form]?.speed?.[medium])||0};
  placed.lastInvestment={id,form,medium,castingMinutes:ritual?70:60};
  return placed;
 }
 function commandFamiliar(state){
  const p=state.player,t=state.creatureTurns,id=p.chainFamiliarId,f=actorAt(state,id);
  if(!canInvestFamiliar(p)||!B.investedFamiliar(state,id)||!f?.hp||
   !B.bonusActionAvailable(state,'player')||!t.order.includes(id))fail('DND_CHAIN_INVESTMENT');
  const n=copy(state);
  n.creatureTurns.bonusActionsUsed=[...(t.bonusActionsUsed||[]),'player'];
  n.actors[id].chainBond.attackOrder=true;
  n.revision++;return n;
 }
 function wakeFamiliarVenom(state,id,{touch}={}){
  const p=state.player,t=state.creatureTurns,target=actorAt(state,id);
  if(id==='player'||!heldConcentration(p)||touch!==true||!target?.hp||!target.chainVenom?.ownsSleep||
   t&&(!t.active||t.order[t.at]!=='player'||t.actionsUsed?.includes('player')))fail('DND_CHAIN_INVESTMENT');
  const n=copy(state);B.awakenChainVenom(actorAt(n,id));
  if(t)n.creatureTurns.actionsUsed=[...(t.actionsUsed||[]),'player'];
  n.revision++;return n;
 }
 function familiarTravelMode(state,enabled){
  const p=state.player,id=p.chainFamiliarId,f=actorAt(state,id),t=state.creatureTurns;
  if(!B.investedFamiliar(state,id)||typeof enabled!=='boolean'||t&&(!t.active||t.order[t.at]!==id))fail('DND_CHAIN_INVESTMENT');
  const n=copy(state),e=n.actors[id].chainBond;
  e.activeMode=enabled&&!(e.medium==='fly'&&f.warlockEffects?.['xge-amarrar-a-la-tierra']?.grounded)?e.medium:'walk';n.revision++;return n;
 }
 // El familiar no necesita línea de visión: sólo vínculo vivo y distancia.
 function livingGift(state,origin){
  const caster=state.player;
  if(!knowsInvocation(caster,'gift-of-the-ever-living-ones')||caster.features?.class?.choices?.pact!=='chain'||!caster.chainFamiliarId)return false;
  const familiar=actorAt(state,caster.chainFamiliarId),to=familiar?.mapParticipant?.position;
  if(!familiar?.hp||familiar.mapParticipant?.relation!=='ally'||!origin||!to||origin.floor!==to.floor)return false;
  const coordinates=[origin.x,origin.z,to.x,to.z];
  return coordinates.every(Number.isFinite)&&Math.hypot(origin.x-to.x,origin.z-to.z)/.3048<=100+1e-8;
 }
 function hearFamiliar(state,{now,samePlane,receive=false,spoken=null,confirm=false}){
  const caster=state.player,a=actorAt(state,caster.chainFamiliarId),t=state.creatureTurns;
  if(!knowsInvocation(caster,'voice-of-the-chain-master')||!heldConcentration(caster)||!a?.hp||samePlane!==true||!confirm||!Number.isFinite(now)||
   (spoken!=null&&(typeof spoken!=='string'||!spoken.trim()||spoken.length>240)))fail('DND_INVOCATION_FAMILIAR');
  if(receive&&t&&(!t.active||t.order[t.at]!=='player'||t.actionsUsed?.includes('player')))fail('DND_SPELL_UNAVAILABLE');
  const n=copy(state);
  if(receive){
   n.player.borrowedSenses={targetId:caster.chainFamiliarId,round:t?t.round:null,expires:now+.27,familiar:true};
   if(t)n.creatureTurns.actionsUsed=[...(t.actionsUsed||[]),'player'];
  }else if(spoken!=null&&gazeSubject(state,now)!==caster.chainFamiliarId)fail('DND_INVOCATION_FAMILIAR');
  if(spoken!=null)n.player.lastFamiliarSpeech=spoken;
  n.revision++;return n;
 }
 function oneWithShadows(state,{light,confirmed}){
  const a=state.player,t=state.creatureTurns;
  if(!knowsInvocation(a,'one-with-shadows')||!heldConcentration(a)||!confirmed||!['dim','dark','magical-dark'].includes(light))fail('DND_INVOCATION_SHADOWS');
  if(t&&(!t.active||t.order[t.at]!=='player'||t.surprised?.includes('player')||t.actionsUsed?.includes('player')))fail('DND_SPELL_UNAVAILABLE');
  const n=copy(state);n.player.warlockShroud={light};
  if(t)n.creatureTurns.actionsUsed=[...(t.actionsUsed||[]),'player'];
  n.revision++;return n;
 }
 function witchSight(state,{targetId,distance,visible,actualForm,confirmed}){
  const a=actorAt(state,targetId);
  if(!knowsInvocation(state.player,'witch-sight')||!a||a.hp===0||visible!==true||confirmed!==true||
   !Number.isFinite(distance)||distance<0||distance>30+1e-8||typeof actualForm!=='string'||!actualForm.trim()||actualForm.length>240)fail('DND_INVOCATION_SIGHT');
  const n=copy(state);n.player.lastWitchSight={targetId,actualForm};n.revision++;return n;
 }
 function invocationSight(actor,{light,distance}={}){
  const devils=knowsInvocation(actor,'devils-sight');
  return devils&&['dark','magical-dark'].includes(light)&&Number.isFinite(distance)&&distance>=0&&distance<=120+1e-8;
 }
 function invocationIllusion(a,id,now){
  const e=id==='silent-image'?a?.spellcasting?.concentration:a?.invocationEffects?.['disguise-self'];
  return e&&e.expires>now&&e.description&&(id!=='silent-image'||e.spellId===id&&heldConcentration(a))?e:null;
 }
 function examineIllusion(state,{id,observerId,now,touched=false,confirmed=false},{random=Math.random}={}){
  const who=actorAt(state,observerId),e=invocationIllusion(state.player,id,now);
  if(!e||!heldConcentration(who)||!confirmed||observerId==='player'||e.seenThrough?.includes(observerId))fail('DND_INVOCATION_ILLUSION');
  const n=copy(state),t=n.creatureTurns,next=invocationIllusion(n.player,id,now);
  if(t&&(!t.active||t.order[t.at]!==observerId||t.actionsUsed?.includes(observerId)))fail('DND_SPELL_UNAVAILABLE');
  const grant=grants(state.player).find(x=>x.id===id&&x.origin==='feat:eldritch-adept');
  const dc=e.dc??grant?.dc??8+Math.floor((state.player.abilities.cha-10)/2)+Math.ceil(state.player.level/4)+1;
  const die=touched?null:B.rollDie(20,random),mod=who.skills?.investigation??D.monsters[who.bestiaryId]?.proficiencies?.['skill-investigation']??Math.floor((who.abilities.int-10)/2);
  const total=die==null?null:die+mod,success=touched||total>=dc;
  if(success)next.seenThrough=[...(next.seenThrough||[]),observerId];
  if(t&&!touched)t.actionsUsed=[...(t.actionsUsed||[]),observerId];
  n.revision++;return {state:n,die,total,dc,success};
 }
 function moveIllusion(state,{now,point,distance,confirmed}){
  const e=invocationIllusion(state.player,'silent-image',now);
  if(!e||!confirmed||!point||!['x','z','floor'].every(k=>Number.isFinite(point[k]))||!Number.isFinite(distance)||distance<0||distance>60+1e-8)fail('DND_INVOCATION_ILLUSION');
  const n=copy(state),t=n.creatureTurns;
  if(t&&(!t.active||t.order[t.at]!=='player'||t.actionsUsed?.includes('player')))fail('DND_SPELL_UNAVAILABLE');
  if(t)t.actionsUsed=[...(t.actionsUsed||[]),'player'];
  n.player.spellcasting.concentration.point=copy(point);n.revision++;return n;
 }
 function expireInvocations(state,now){
  let changed=false;
  const page=state.player.scribePage;
  if(page?.messages?.some(e=>e.expires<=now)){page.messages=page.messages.filter(e=>e.expires>now);changed=true;}
  if(state.player.borrowedSenses&&!gazeSubject(state,now)){delete state.player.borrowedSenses;changed=true;}
  for(const a of [state.player,...Object.values(state.actors)]){
   if(a.forcedSleep?.expires<=now&&B.endForcedSleep(a))changed=true;
   for(const [key,e] of Object.entries(a.invocationEffects||{})){
    if(e.expires>now&&(key!=='mage-armor'||!a.features?.creation?.input?.armorId||a.features.creation.input.armorId==='none'))continue;
    delete a.invocationEffects[key];if(key==='false-life')a.temporaryHp=0;changed=true;
   }
   const c=a.spellcasting?.concentration;
   if(['silent-image','detect-magic','levitate'].includes(c?.spellId)&&c.expires<=now){a.spellcasting.concentration=null;changed=true;}
  }
  return changed;
 }
 const controlInvocations={
  bane:{save:'cha',range:30,duration:1},slow:{save:'wis',range:120,duration:1,repeat:true},
  'hold-monster':{save:'wis',range:90,duration:1,repeat:true,condition:'paralyzed'},
  compulsion:{save:'wis',range:30,duration:1,condition:null},confusion:{save:'wis',range:90,duration:1,repeat:true},
  'bestow-curse':{save:'wis',range:5,duration:1},polymorph:{save:'wis',range:60,duration:60},
  'conjure-elemental':{range:90,duration:60},jump:{range:5,duration:1},'speak-with-dead':{range:10,duration:10},
  'alter-self':{range:0,duration:60},'arcane-eye':{range:30,duration:60},
  'freedom-of-movement':{range:0,duration:60},'water-breathing':{range:30,duration:1440}
 };
 function warlockEffect(actor,id){return actor.warlockEffects?.[id]||null;}
 function alterWeapon(actor,mode){
  if(!Array.isArray(actor.attacks))return;
  const id='altered-natural-weapon';
  if(mode==='weapons'){
   if(!actor.attacks.some(w=>w.id===id))
    actor.attacks.push({id,name:'Garras de Alterar el propio aspecto',ability:'str',natural:true,magical:true,altered:true,proficient:true,damageCount:1,damageDie:6,damageType:'slashing',rangeFt:5});
  }else{
   actor.attacks=actor.attacks.filter(w=>w.id!==id);
   if(actor.activeAttackId===id)actor.activeAttackId=actor.attacks[0]?.id;
  }
 }
 const beastKeys=['abilities','armorClass','maxHp','hp','speedFt','resistances','immunities','vulnerabilities','conditionImmunities',
  'conditionalDefenses','actions','creatureType','bestiaryId','saveBonuses','attacks','activeAttackId','saveProficiencies','skillProficiencies','expertise'];
 function takeBeastForm(a,id,form,provided=null){
  const E=typeof module==='object'&&module.exports?require('./fh-dnd-bestiary'):globalThis.FHDndBestiary,beast=provided??E.instantiate(id);
  const sheetActor=S.valid(a),original=Object.fromEntries(beastKeys.map(k=>[k,Object.hasOwn(a,k)?copy(a[k]):null]));
  for(const k of beastKeys)if(Object.hasOwn(beast,k))a[k]=copy(beast[k]);
  if(sheetActor&&original.attacks){
   const names=globalThis.FH_DND_BESTIARY_TEXT?.names;
   const attacks=provided&&S.valid(provided)?copy(provided.attacks):(beast.actions||[]).flatMap((x,i)=>{
    if(!Number.isFinite(x.attack_bonus)||!x.damage?.length)return [];
    const r=x.damage[0],m=r.dice?.match(/^(\d+)d(\d+)([+-]\d+)?$/);
    if(!m)return [];
    return [{id:'beast-form-'+i,name:(names?.[id]||id)+' · '+(x.name||'Ataque salvaje'),ability:'str',natural:true,
     rangeFt:5,proficient:true,damageCount:+m[1],damageDie:+m[2],damageType:r.type,formAttack:x.attack_bonus,formDamage:+(m[3]||0)}];
   });
   if(!attacks.length)fail('DND_INVOCATION_FORM');
   a.attacks=attacks;a.activeAttackId=attacks[0].id;a.saveProficiencies=[];a.skillProficiencies=[];a.expertise=[];
  }
  if(form.retainsMind){for(const ability of ['int','wis','cha'])a.abilities[ability]=original.abilities[ability];for(const key of ['saveProficiencies','skillProficiencies','expertise'])if(original[key]!==null)a[key]=copy(original[key]);}
  if(form.temporaryPool){a.temporaryHp=beast.maxHp;a.hp=original.hp;a.maxHp=original.maxHp;}
  form.original=original;form.beast=id;form.overflow=0;
 }
 function revertBeastForm(a,e){
  const original=e.original;if(!original)return;
  const currentHp=a.hp;if(e.originalRelation&&a.mapParticipant)a.mapParticipant.relation=e.originalRelation;
  for(const k of beastKeys){
   if(original[k]===null)delete a[k];
   else a[k]=copy(original[k]);
  }
  if(e.temporaryPool){a.hp=Math.min(a.maxHp,currentHp);a.temporaryHp=0;}else a.hp=Math.max(0,a.hp-(e.overflow||0));
 }
 function removeWarlockEffect(actor,id){
  const e=warlockEffect(actor,id);if(!e)return;
  const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
  if(id==='alter-self')alterWeapon(actor,null);
  if(e.original&&e.beast)revertBeastForm(actor,e);
  E.removeStatus(actor,id);
 }
 function applyStatus(state,targetId,spell,rule,{owner,actionId,level,now,dc,duration,choice,random,maxHpBoost=null,casterModifier=0,saveOptions={},effectPlane=null}){
  const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
  if(rule.statusChoices){if(!Object.hasOwn(rule.statusChoices,choice))fail('DND_SPELL_EFFECT_CHOICE');rule={...rule,...rule.statusChoices[choice]};delete rule.choices;}
  const a=actorAt(state,targetId),source=actorAt(state,owner);
  if(a&&source&&(a.scenePlane??'material')!==(effectPlane??source.scenePlane??'material'))return false;
  if(rule.hpBands){const band=rule.hpBands.find(b=>a?.hp>=b.minHp&&a.hp<=b.maxHp);if(!band)return false;rule={...rule,...band};}
  const condition=rule.condition??(rule.choices&&!rule.resistanceChoice&&!rule.abilityChoice&&!rule.suppressResistanceChoice&&!rule.skillExpertiseChoice&&!rule.skillProficiencyChoice?choice:null),conditions=(rule.conditions??(condition?[condition]:[])).filter(c=>!rule.keepOtherEffects||!E.conditionImmune(a,c,source));
  if(!a||E.spellImmune(a,spell.id)||rule.bindActiveWeapon&&!a.activeAttackId||rule.maxSize&&!E.sizeAllowed({...a,size:a.size??D.monsters?.[a.bestiaryId]?.size},rule.maxSize)||(!a.hp&&!rule.maxHpBoost&&!spell.aura&&!(rule.healPerTurn&&T.mayHeal(a)&&!(a.deathSaves?.failures>=3)))||Number.isFinite(rule.maxTargetHp)&&a.hp>rule.maxTargetHp||rule.excludedConditionImmunities?.some(c=>E.conditionImmune(a,c,source))||conditions.some(c=>E.conditionImmune(a,c,source)||['paralyzed','restrained'].includes(c)&&B.freedomOfMovement(a)))return false;
  if(rule.save&&B.savingThrow(a,rule.save,dc,{...saveOptions,advantage:saveOptions.advantage===true||rule.saveAdvantageMinSize==='large'&&!E.sizeAllowed({...a,size:a.size??D.monsters?.[a.bestiaryId]?.size},'medium'),magical:true,conditions,preventsPoisoned:condition==='poisoned',random}).success)return false;
  const minutes=rule.durationMinutes??duration.minutes;
  if(!rule.untilSave&&(!Number.isFinite(minutes)||minutes<=0))fail('DND_SPELL_EFFECT_MANUAL');
  const previous=a.warlockEffects?.[spell.id];
  if(rule.maxHpBoost&&(!Number.isSafeInteger(maxHpBoost)||maxHpBoost<=0))fail('DND_SPELL_EFFECT_MANUAL');
  if(rule.maxHpBoost&&previous?.maxHpBoost>maxHpBoost)return false;
  if(rule.maxHpBoost&&previous?.maxHpBoost){const increase=maxHpBoost-previous.maxHpBoost;a.maxHp+=increase;a.hp+=increase;delete a.warlockEffects[spell.id];}
  else{removeWarlockEffect(a,spell.id);if(rule.maxHpBoost){a.maxHp+=maxHpBoost;a.hp+=maxHpBoost;}}
  const e={owner,actionId,level,expires:rule.untilSave?null:now+minutes,concentrating:duration.concentration,...(rule.healPerTurn?{healClock:now}:{}),
   ...(rule.rollModifier?{rollModifier:copy(rule.rollModifier)}:{}),...(rule.nextD20?{nextD20:true}:{}),...(rule.arcanaSleep?{arcanaSleep:true}:{}),...(rule.unwakeable?{unwakeable:true}:{}),...(spell.attack_rider||rule.sanctuaryWard||rule.escapeAbility||rule.escapeSkill||rule.escapeSave||rule.periodicSave?{dc}:{}),...(rule.bindActiveWeapon?{boundWeaponId:a.activeAttackId}:{}),
   ...(rule.maxHpBoost?{maxHpBoost}:{}),...(rule.jumpMultiplier?{jumpMultiplier:rule.jumpMultiplier}:{}),
   ...(rule.resistanceChoice?{resistances:[choice]}:rule.resistances?{resistances:[...rule.resistances]}:{}),
   ...(rule.saveAdvantage?{saveAdvantage:[...rule.saveAdvantage]}:{}),...(rule.suppressResistanceChoice?{suppressedResistances:[choice]}:{}),...(Number.isFinite(rule.armorBonus)?{armorBonus:rule.armorBonus}:{}),
   ...(rule.abilityChoice?{checkAdvantage:[choice]}:{}),...(rule.skillExpertiseChoice?{skillExpertise:choice}:{}),...(rule.skillProficiencyChoice?{skillProficiency:choice}:{}),...(rule.turnTemporaryHp?{turnTemporaryHp:Math.max(0,casterModifier)}:{}),
   ...Object.fromEntries(['escapeSave','spellImmunities','flightSpeed','immunities','conditionImmunities','wardedTypes','wardedConditions','nonmagicalResistances','nonmagicalAttackResistances','resistAllExcept','checkFloor','saveDisadvantage','speedCap','strengthWeaponDamageFraction','speedMultiplier','damageOnTurn','speedBonus','attackAdvantageAbilities','truesightFt','skillDisadvantage','saveProgress','suppressConditions','attackDisadvantageAbilities','commandTurn','riderDamageType','darkvisionFt','checkAdvantage','conditionSaveAdvantage','sizeShift','checkDisadvantageAbilities','healPerTurn','escapeAbility','escapeSkill','decoys'].filter(key=>rule[key]!==undefined).map(key=>[key,copy(rule[key])])),
   ...(rule.repeatSave||rule.saveOnDamage?{...(rule.repeatSave?{repeatSave:true}:{}),save:typeof rule.repeatSave==='string'?rule.repeatSave:spell.dc?.dc_type?.index,dc}:{}),
   ...(rule.saveOnDamageAdvantage===false?{saveOnDamageAdvantage:false}:{}),
   ...Object.fromEntries(['singleTurnChoice','escapeKeepsConcentration','flying','safeFall','visualDisadvantage','allDamageImmunity','poisonSaveAdvantage','maximizeHealing','deathSaveAdvantage','speedZero','endOnDamage','saveOnDamage','revealed','tracked','seeInvisible','mindProtected','truthProtected','feignedDeath','endOnSourceDamage','allD20Advantage','attacksAgainstDisadvantage','cannotBeSurprised','ignoreStoneTerrain','preventDeath','rangedAttacksAgainstDisadvantage','attackDisadvantage','checkDisadvantage','attacksAgainstAdvantage','damageOnFailedRepeat','cannotAttack','cannotCast','weaponAttackAdvantage','preventMaxHpReduction','diseaseImmune','zoneBound','ignoreOpportunityAttacks','duelDisadvantage','magicalSaveAdvantage','magicalSaveNoHalfDamage','skillDisadvantageExceptOwner','seeMark','noHealing','noReaction','divinationProtected','bonusDash','nextTurnAttackAdvantage','sanctuaryWard','hostileOnEnd','repeatWithoutSight','silenced','climbAtWalkSpeed','walkOnWater','obscured','truthBound','halfSpeed','grounded','maxHpClampOnly','escapeSelfOnly','forcedDashAway','confusedTargets','vulnerableAll','disease','stunOnDamage'].filter(key=>rule[key]===true).map(key=>[key,true])),
   ...(rule.conditions?{conditions:[...conditions],hadConditions:conditions.filter(c=>a.conditions?.includes(c))}:condition?{condition,hadCondition:a.conditions?.includes(condition)===true}:{})};
  const t=state.creatureTurns,expiryActor=rule.turnExpiryTarget?targetId:owner,at=t?.order.indexOf(expiryActor);
  if(rule.turnExpiry&&t&&at>=0)e.turnExpiry={phase:rule.turnExpiry,round:t.round+(at<=t.at?1:0),...(rule.turnExpiryTarget?{actorId:targetId}:{})};
  if(rule.singleTurnChoice)e.choiceRound=e.turnExpiry?.round??null;
  if(rule.periodicSave)e.periodicSave={ability:rule.periodicSave.ability,minutes:rule.periodicSave.minutes,nextAt:now+rule.periodicSave.minutes};
  if(rule.elementalBaneChoice)e.elementalBane={type:choice,lastTurn:null};
  if(rule.deferredDamage){const ruleDamage=rule.deferredDamage,at=t?.order.indexOf(targetId);e.deferredDamage={type:ruleDamage.type,formula:P.scaledFormula(ruleDamage,{slotLevel:level,baseLevel:spell.level,characterLevel:source?.level??1,modifier:casterModifier}),at:now+.1,round:t&&at>=0?t.round+(at<=t.at?1:0):null};if(t&&at>=0)e.turnExpiry={actorId:targetId,phase:'end',round:e.deferredDamage.round};}
  if(conditions.length){a.conditions=[...new Set([...(a.conditions||[]),...conditions])];if(!B.dodgeEligible(a))delete a.dodging;}
  if(rule.abilityOverrides)E.applyAbilityOverrides(a,e,rule.abilityOverrides);
  if(rule.sizeShift){const original=a.size??a.features?.race?.size??D.monsters?.[a.bestiaryId]?.size??'medium',sizes=weaponSpells().sizes;e.originalSize=a.size??null;e.baseSize=String(original).toLowerCase();a.size=sizes[Math.max(0,Math.min(sizes.length-1,sizes.indexOf(e.baseSize)+rule.sizeShift))];}
  if(rule.suppressConditions){e.suppressedConditions=rule.suppressConditions.filter(c=>a.conditions?.includes(c));e.suppressedSources=Object.fromEntries(e.suppressedConditions.map(c=>[c,Object.keys(a.warlockEffects||{}).filter(id=>E.statusConditions(a.warlockEffects[id]).includes(c))]));a.conditions=(a.conditions||[]).filter(c=>!rule.suppressConditions.includes(c));}
  if(rule.neutralRelation&&a.mapParticipant?.relation==='hostile'){e.previousRelation=a.mapParticipant.relation;a.mapParticipant.relation='neutral';}
  (a.warlockEffects||(a.warlockEffects={}))[spell.id]=e;
  if(rule.grounded&&a.chainBond?.activeMode==='fly')a.chainBond.activeMode='walk';
  return true;
 }
 function cleanseCondition(target,choice,level){
  if(choice==='insanity'){removeWarlockEffect(target,'contact-other-plane');return;}
  if(choice==='ability-reduction'){const entry=Object.entries(target.warlockEffects||{}).find(([,e])=>e.originalAbilities);if(entry)removeWarlockEffect(target,entry[0]);return;}
  if(choice==='exhaustion'){target.exhaustion=Math.max(0,(target.exhaustion||0)-1);return;}
  if(choice==='max-hp-reduction'){const entry=Object.entries(target.warlockEffects||{}).find(([,e])=>e.maxHpReduction>0);if(entry)removeWarlockEffect(target,entry[0]);return;}
  if(choice==='curse'||choice==='curse-one'){delete target.alteredMemories;const entries=Object.keys(target.warlockEffects||{}).filter(id=>['hex','bestow-curse','geas'].includes(id));for(const id of choice==='curse-one'?entries.slice(0,1):entries)removeWarlockEffect(target,id);return;}
  if(choice==='disease'){
   delete target.mucousCloud;if(!target.abolethDisease?.active||level>=6)delete target.abolethDisease;
   for(const [id,e]of Object.entries(target.warlockEffects||{}))if(e.maxHpReduction||e.disease||e.saveProgress?.status?.disease)removeWarlockEffect(target,id);
   return;
  }
  for(const [id,e]of Object.entries(target.warlockEffects||{}))if(e.condition===choice||e.conditions?.includes(choice))removeWarlockEffect(target,id);
  if(choice==='poisoned'){if(target.chainVenom)B.endChainVenom(target);delete target.poisonerEffect;}
  target.conditions=(target.conditions||[]).filter(c=>c!==choice);
 }
 function expireTurnStatuses(state,actorId,phase,round){
  for(const a of [state.player,...Object.values(state.actors)])for(const [id,e]of Object.entries(a.warlockEffects||{})){
   if((e.turnExpiry?.actorId??e.owner)===actorId&&e.turnExpiry?.phase===phase&&round>=e.turnExpiry.round)removeWarlockEffect(a,id);
  }
 }
 function syncWarlockEffects(state,now,random=Math.random){
  const periodic=syncScheduledSpellEffects(state,now,random);
  let mutated=syncSceneTasks(state,null,now)||periodic;
  if(Number.isFinite(now)&&state.sceneMagic?.some(e=>e.projection&&!projectionActive(state,e,now))){state.sceneMagic=state.sceneMagic.filter(e=>!e.projection||projectionActive(state,e,now));mutated=true;}
  for(const a of [state.player,...Object.values(state.actors)]){
   const c=a.spellcasting?.concentration;
   if(c&&(!heldConcentration(a)||c.spellId==='friends'&&actorAt(state,c.socialTarget)?.warlockEffects?.friends?.actionId!==c.actionId||D.spells[c.spellId]?.on_impact?.some(e=>e.rollModifier?.once)&&!c.targets?.some(id=>actorAt(state,id)?.warlockEffects?.[c.spellId]?.actionId===c.actionId)||Number.isFinite(now)&&Number.isFinite(c.expires)&&now+1e-8>=c.expires)){
    if(heldConcentration(a)&&Number.isFinite(now)&&Number.isFinite(c.expires)&&now>=c.expires)for(const targetId of c.targets||[]){const effect=actorAt(state,targetId)?.warlockEffects?.[c.spellId];if(effect?.actionId===c.actionId&&effect.permanentOnFullDuration){effect.concentrating=false;effect.expires=null;}}
    a.spellcasting.concentration=null;mutated=true;
   }
  }
  const hx=state.player.spellcasting?.concentration;
  if(hx?.spellId==='ghostly-gaze'&&(!heldConcentration(state.player)||Number.isFinite(now)&&hx.expires<=now)){
   state.player.spellcasting.concentration=null;mutated=true;
  }
  if(hx?.spellId==='hex'){
   if(!heldConcentration(state.player)||Number.isFinite(now)&&hx.expires<=now){
    state.player.spellcasting.concentration=null;mutated=true;
   }else if(!hx.hexDrop&&actorAt(state,hx.targets?.[0])?.hp===0){
    const t=state.creatureTurns;
    hx.hexDrop={round:t?.round??null,encounter:t?.startedAtRevision??null,own:t?.order[t.at]==='player',minute:Number.isFinite(now)?now:null};mutated=true;
   }
  }
  for(const [id,a] of [['player',state.player],...Object.entries(state.actors)]){
   if(a.chainBond?.invested&&(state.player.chainFamiliarId!==id||!canInvestFamiliar(state.player))){
    a.chainBond.invested=false;a.chainBond.activeMode='walk';delete a.chainBond.attackOrder;mutated=true;
   }
   if(a.chainVenom&&Number.isFinite(now)&&a.chainVenom.expires<=now){B.endChainVenom(a);mutated=true;}
   if(a.raisedUndead?.controlled&&Number.isFinite(now)&&a.raisedUndead.expires<=now&&a.summonedMagic?.loss!=='corpse'){
    a.raisedUndead.controlled=false;delete a.raisedUndead.order;
    a.mapParticipant.relation='neutral';mutated=true;
   }
   if(a.bladesong&&(!S.bladesongActive(a)||Number.isFinite(now)&&a.bladesong.expires<=now)){delete a.bladesong;mutated=true;}
   const summon=a.summonedMagic,owner=summon&&actorAt(state,summon.owner);
   if(summon?.fadeMinutes&&Number.isFinite(now)&&!summon.fading&&a.hp>0&&(summon.expires<=now||summon.endsOnDamage&&a.hp<a.maxHp)){summon.fading=true;summon.expires=now+summon.fadeMinutes;a.speedFt=0;a.actions=[];mutated=true;}
   const lost=summon?.concentrating!==false&&summon&&(!heldConcentration(owner)||owner?.spellcasting?.concentration?.actionId!==summon.actionId);
   if(summon?.uncontrolled&&summon.lingerMinutes&&!summon.lingering&&a.hp>0&&Number.isFinite(now)&&(lost||summon.expires<=now)){summon.lingering=true;summon.concentrating=false;summon.expires=now+summon.lingerMinutes;mutated=true;}
   if(summon&&(Number.isFinite(summon.expires)&&Number.isFinite(now)&&summon.expires<=now||summon.spellId&&a.hp===0)){vanishSummon(state,id,{restoreCorpse:summon.loss==='corpse'});mutated=true;continue;
   }else if(summon&&lost&&(!summon.uncontrolled||!summon.lingering&&summon.loss==='vanish')){
    if(summon.loss==='vanish'||summon.loss==='corpse'){vanishSummon(state,id,{restoreCorpse:summon.loss==='corpse'});mutated=true;continue;}
    summon.uncontrolled=true;if(a.mapParticipant)a.mapParticipant.relation='hostile';mutated=true;
   }
   for(const [key,e]of Object.entries(a.warlockEffects||{})){
    const owner=actorAt(state,e.owner),c=owner?.spellcasting?.concentration;
    if(Number.isFinite(now)&&Number.isSafeInteger(e.healPerTurn)&&e.healPerTurn>0&&Number.isFinite(e.healClock)&&Number.isFinite(e.expires)){
     const until=Math.min(now,e.expires-1e-7),ticks=Math.max(0,Math.floor((until-e.healClock)*10+1e-7));
     if(ticks>0){e.healClock+=ticks/10;mutated=true;if(!state.creatureTurns&&T.mayHeal(a)&&!(a.deathSaves?.failures>=3)){const amount=Math.min(a.maxHp-a.hp,ticks*e.healPerTurn);if(amount>0){a.hp+=amount;if(a.deathSaves)a.deathSaves={successes:0,failures:0};}}}
    }
    if(e.original&&e.beast&&(a.hp===0||e.temporaryPool&&!a.temporaryHp)||key==='mage-armor'&&a.features?.creation?.input?.armorId&&a.features.creation.input.armorId!=='none'||key==='warding-bond'&&(!owner?.hp||!a.hp)||Number.isFinite(now)&&Number.isFinite(e.expires)&&e.expires<=now&&!(key==='shield'&&e.untilTurnStart&&state.creatureTurns)&&!(e.turnExpiry&&state.creatureTurns)||e.concentrating&&(!heldConcentration(owner)||c?.actionId!==e.actionId||!c?.targets?.includes(id))){
     removeWarlockEffect(a,key);mutated=true;
    }
   }
  }
  mutated=weaponSpells().sync(state)||mutated;
  const expiredOrbs=orbs().expire(state,now);return weapons().expire(state,now)||expiredOrbs||mutated;
 }
 function dragonPlan(state,request,world){
  const source=actorAt(state,request.owner??request.actorId),c=source?.spellcasting?.concentration,dragon=c?.dragon;
  if(c?.spellId!=='xge-dragon-ilusorio'||!dragon||!heldConcentration(source)||!world)fail('DND_SPELL_FOLLOWUP');
  const G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea;
  const point=request.destination??dragon.point,from=world.point(dragon.point),to=world.point(point);
  if(!G.point(to)||point.floor!==dragon.point.floor||G.distance(from,to)>D.spells[c.spellId].followup.moveFt*.3048+1e-7||world.canOccupy?.(point)===false||world.canAffect(dragon.point,point)!==true)fail('DND_SPELL_SPATIAL');
  if(!request.direction)return {point};
  const aim=world.point(request.direction),profile=P.followup(source,c.spellId,{slotLevel:c.slotLevel});
  if(!G.point(aim))fail('DND_SPELL_SPATIAL');
  const area={shape:profile.area.shape,origin:to,direction:{x:aim.x-to.x,y:aim.y-to.y,z:aim.z-to.z},size:profile.area.sizeFt*.3048};
  return {point,area,volume:G.create(area),profile};
 }
 function dragonAction(state,request,{world,random=Math.random,chooseLuck,chooseTomb,chooseFamiliarResistance}={}){
  if(!B.validState(state)||request.revision!==state.revision||typeof request.id!=='string'||!request.id||request.id.length>160||(state.spellActions||[]).includes(request.id)||!Number.isFinite(request.now))fail('DND_SPELL_STALE');
  const next=copy(state),owner=request.owner??request.actorId,source=actorAt(next,owner),c=source?.spellcasting?.concentration;
  if(c?.expires<=request.now)fail('DND_SPELL_FOLLOWUP');
  const plan=dragonPlan(next,request,world),events=[],examining=request.examine===true,actor=actorAt(next,request.actorId);
  if(!heldConcentration(actor)||examining&&request.actorId===owner)fail('DND_SPELL_UNAVAILABLE');
  if(examining){
   const K=typeof module==='object'&&module.exports?require('./fh-dnd-bestiary.js'):globalThis.FHDndBestiary;
   const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial;
   if(next.creatureTurns&&!K.ownActionAvailable(next,request.actorId)||world.canSee(W.position(next,request.actorId,world),c.dragon.point)!==true)fail('DND_SPELL_UNAVAILABLE');
   const check=S.valid(actor)?S.testD20(actor,'skill','investigation',{dc:c.dragon.dc,random}):{success:B.rollDie(20,random)+(D.monsters[actor.bestiaryId]?.proficiencies?.['skill-investigation']??Math.floor((actor.abilities.int-10)/2))>=c.dragon.dc};
   if(check.success)c.dragon.disbelieved=[...new Set([...(c.dragon.disbelieved||[]),request.actorId])];
   if(next.creatureTurns)next.creatureTurns.actionsUsed=[...(next.creatureTurns.actionsUsed||[]),request.actorId];
   events.push({targetId:request.actorId,disbelieved:check.success});
  }else{
   if(request.actorId!==owner||next.creatureTurns&&!B.bonusActionAvailable(next,owner)||!next.creatureTurns&&Number.isFinite(c.dragon.lastUsedAt)&&request.now<c.dragon.lastUsedAt+.1-1e-8)fail('DND_BONUS_ACTION_UNAVAILABLE');
   c.dragon.point=copy(plan.point);c.dragon.lastUsedAt=request.now;
   if(plan.volume){
    const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial,raw=rollSpec(plan.profile.damage[0],random);
    for(const id of ['player',...Object.keys(next.actors)]){const target=actorAt(next,id),at=W.position(next,id,world);if(!at||at.floor!==plan.point.floor||!plan.volume.contains(world.point(at))||world.canAffect(plan.point,at)!==true||target.creatureTraitState?.dead||!T.acceptsSpell(target,c.slotLevel))continue;
     const saved=B.savingThrow(target,'int',c.dragon.dc,{magical:true,advantage:c.dragon.disbelieved?.includes(id),random,chooseLuck:id==='player'?chooseLuck:undefined}).success;
     const amount=Math.floor(raw*T.saveDamage(target,{ability:'int',halfOnSuccess:true,success:saved,magical:true}));
     const damage=B.resolveTurnDamage(next,id,[{type:c.dragon.type,amount,rolledDice:true}],{sourceActor:source,spell:true,magical:true,now:request.now,random,chooseTomb,chooseFamiliarResistance,chooseLuck:id==='player'?chooseLuck:undefined});B.copyDamageResult(target,damage);events.push({targetId:id,saved,damage:damage.damage,damageBreakdown:damage.damageBreakdown});
    }
   }
   if(next.creatureTurns)next.creatureTurns.bonusActionsUsed=[...(next.creatureTurns.bonusActionsUsed||[]),owner];
  }
  next.revision++;next.actionSequence++;next.spellActions=[...(next.spellActions||[]),request.id].slice(-200);next.lastSpell={id:request.id,spellId:c.spellId,events,castingTime:examining?'1 action':'1 bonus action',followup:true,...(plan.area?{area:plan.area}:{})};syncWarlockEffects(next,request.now);
  if(!B.validState(next))fail('DND_SPELL_INVALID');return next;
 }
 function spellLights(state,world,now){
  if(!world)return [];
  const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial,lights=[],seen=new Set();
  const add=(id,spellId,point)=>{const rule=D.spells[spellId]?.light;if(!rule||!point||seen.has(id))return;seen.add(id);lights.push({id,point:{...point},brightFt:rule.brightFt,dimFt:rule.dimFt});};
  for(const [id,a]of [['player',state.player],...Object.entries(state.actors)])for(const [spell,e]of Object.entries(a.warlockEffects||{})){
   if(e.dormant||Number.isFinite(e.expires)&&e.expires<=now||e.concentrating&&actorAt(state,e.owner)?.spellcasting?.concentration?.actionId!==e.actionId)continue;
   const ownerLight=D.spells[spell]?.light?.owner,anchor=ownerLight?e.owner:id;
   add(e.actionId+':'+anchor,spell,W.position(state,anchor,world));
  }
  for(const e of state.sceneMagic||[]){if(!e.lightOwner||!D.spells[e.name]?.scene_light||e.expires!==null&&e.expires<=now)continue;const p=e.targetId==='prop'?e.point:W.position(state,e.targetId,world),rule=D.spells[e.name].scene_light;if(p&&!seen.has(e.id)){seen.add(e.id);lights.push({id:e.id,point:{...p},brightFt:rule.brightFt,dimFt:rule.dimFt});}}
  for(const z of state.spellZones||[])if(z.expires>now&&actorAt(state,z.owner)?.spellcasting?.concentration?.actionId===z.id)add(z.id,z.spellId,z.point);
  for(const e of projections(state,now)){const rule=D.spells[e.name].projection;if(rule.dimFt)for(const [i,p]of e.projection.points.entries())lights.push({id:e.id+':'+i,point:copy(p),brightFt:0,dimFt:rule.dimFt});}
  for(const e of state.sceneMagic||[]){if(e.targetId!=='prop'||e.object?.material!=='flame')continue;const m=materialState(state,'prop:'+e.id,now);if(m?.lit===true&&Number.isFinite(m.brightFt)&&Number.isFinite(m.dimFt))lights.push({id:e.id+':flame',point:copy(e.point),brightFt:m.brightFt,dimFt:m.dimFt});}
  for(const e of arcanaRows(state,'prism'))if(taskActive(state,e,now)&&e.taskEffect.plane===(state.player.scenePlane??'material'))lights.push({id:e.id,point:copy(e.point),brightFt:100,dimFt:100});
  lights.push(...orbs().lights(state,world,now));return lights;
 }
 function syncAuras(state,world,now,{random=Math.random}={}){
  if(!world||!Number.isFinite(now))return false;
  const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial;
  const all=[['player',state.player],...Object.entries(state.actors)],relation=(id,a)=>id==='player'?'ally':a.mapParticipant?.relation;
  let changed=syncWarlockEffects(state,now);
  for(const [at,a]of all)for(const e of Object.values(a.warlockEffects||{}))if(e.repeatWithoutSight){const c=actorAt(state,e.owner)?.spellcasting?.concentration,p=W.position(state,at,world),canRepeat=!!p&&!!c?.dragon&&world.canSee(p,c.dragon.point)!==true;if(e.canRepeatSave!==canRepeat){e.canRepeatSave=canRepeat;changed=true;}}
  const active=new Map();
  for(const [owner,source]of all){
   const c=source.spellcasting?.concentration,spell=D.spells[c?.spellId],rule=spell?.aura,from=W.position(state,owner,world);
   if(!rule||!from||!heldConcentration(source))continue;
   const recipients=[];
   for(const [id,a]of all){const at=W.position(state,id,world);if(!at||at.floor!==from.floor||Math.hypot(at.x-from.x,at.z-from.z,(at.y||0)-(from.y||0))>rule.radiusFt*.3048+1e-7||world.canAffect(from,at)!==true)continue;
    const ownRelation=relation(owner,source),targetRelation=relation(id,a);
    if(rule.allies&&id!==owner&&targetRelation!==ownRelation&&targetRelation!=='neutral')continue;
    recipients.push(id);const key=spell.id+':'+id,previous=active.get(key);
    if(!previous||c.slotLevel>previous.c.slotLevel)active.set(key,{id,a,owner,c,spell});
   }
   if(JSON.stringify(c.targets)!==JSON.stringify(recipients)){c.targets=recipients;changed=true;}
  }
  for(const [id,a]of all)for(const [spell,e]of Object.entries(a.warlockEffects||{}))if(D.spells[spell]?.aura&&!active.has(spell+':'+id)){removeWarlockEffect(a,spell);changed=true;}
  for(const {id,a,owner,c,spell}of active.values())if(a.warlockEffects?.[spell.id]?.actionId!==c.actionId){
   const source=actorAt(state,owner),grant=grants(source).find(g=>g.id===spell.id),dc=grant?.dc||source.spellcasting?.dc||8;
   for(const effect of spell.on_impact||[])if(effect.kind==='status')applyStatus(state,id,spell,effect,{owner,actionId:c.actionId,level:c.slotLevel,now,dc,duration:{minutes:Math.max(.000001,c.expires-now),concentration:true},random});
   changed=true;
  }
  return changed;
 }
 function burstDamage(state,sourceId,targetId,rule,parts,{world,random=Math.random,dc,level,now,roll=null}={}){
  const source=actorAt(state,sourceId),target=actorAt(state,targetId);if(!source||!target)return [];
  const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial,G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea;
  const at=world?W.position(state,targetId,world):target.mapParticipant?.position,raw=parts.map(p=>({type:p.type,amount:roll?roll(p):rollSpec(p,random),rolledDice:true})),events=[];
  for(const id of ['player',...Object.keys(state.actors)]){const a=actorAt(state,id),pos=world?W.position(state,id,world):a.mapParticipant?.position;
   if(!a||a.creatureTraitState?.dead||!T.acceptsSpell(a,level)||id!==targetId&&(!at||!pos||pos.floor!==at.floor||(world?G.distance(world.point(at),world.point(pos)):Math.hypot(at.x-pos.x,at.z-pos.z))>rule.radiusFt*.3048+1e-7||world&&world.canAffect(at,pos)!==true))continue;
   const saved=B.savingThrow(a,rule.save,dc,{magical:true,random}).success,factor=T.saveDamage(a,{ability:rule.save,halfOnSuccess:rule.half===true,success:saved,magical:true}),packets=raw.map(p=>({...p,amount:Math.floor(p.amount*factor)}));
   const result=B.resolveTurnDamage(state,id,packets,{sourceActor:source,spell:true,magical:true,now,random});B.copyDamageResult(a,result);events.push({targetId:id,hit:true,saved,damage:result.damage,damageBreakdown:result.damageBreakdown,burst:true,healing:0});
  }return events;
 }
 function attackRiders(state,sourceId,targetId,{weapon=false,melee=false,weaponType=null,weaponId=null,distanceFt=Infinity,critical=false,now,random=Math.random}={}){
  const actor=actorAt(state,sourceId),target=actorAt(state,targetId),E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;if(!actor||!target)return {packets:[],effects:[]};const packets=[],effects=[];
  for(const {id,e,marked}of E.attackRiderSources(actor,target,sourceId,{weapon,melee,distanceFt,now,weaponId,ownerAt:id=>actorAt(state,id)},D.spells)){const spell=D.spells[id],rule=spell.attack_rider,p=P.resolve(actor,id,{slotLevel:e.level});for(const part of rule.deferredDamage?[]:p.damage){const type=e.riderDamageType??(part.type==='weapon'?weaponType:part.type);if(!type)continue;packets.push({type,amount:rollSpec(part,random,critical),magical:true,rolledDice:true});}effects.push({id,rule,e:{...e},marked});if(rule.once)e.riderSpent=true;}return {packets,effects};
 }
 function finishAttackRiders(state,sourceId,targetId,riders,{now,random=Math.random,world=null}={}){const actor=actorAt(state,sourceId),target=actorAt(state,targetId),E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;if(!actor||!target)return;for(const {id,rule,e,marked}of riders.effects){const spell=D.spells[id],status=rule.status,clock=Number.isFinite(now)?now:0,dc=e.dc??actor.spellcasting?.dc??8,concentration=actor.spellcasting?.concentration,active=concentration?.actionId===e.actionId;
   if(rule.burst){const events=burstDamage(state,sourceId,targetId,rule.burst,P.resolve(actor,id,{slotLevel:e.level}).damage,{world,random,dc,level:e.level,now:clock});state.lastSpellRider={spellId:id,events};}
   if(rule.proneSave&&target.hp>0&&!E.conditionImmune(target,'prone',actor)&&!B.savingThrow(target,rule.proneSave,dc,{magical:true,random}).success){target.conditions=[...new Set([...(target.conditions||[]),'prone'])];delete target.dodging;}
   let applied=false;if(status&&target.hp>0){const duration={minutes:Math.max(.000001,(e.expires??clock+.1)-clock),concentration:!status.nonconcentrating&&e.concentrating===true};applied=applyStatus(state,targetId,spell,status,{owner:sourceId,actionId:e.actionId,level:e.level,now:clock,dc,duration,random});if(applied&&duration.concentration&&active)concentration.targets=[...new Set([...(concentration.targets||[]),targetId])];}
   if(rule.once){E.removeStatus(marked?target:actor,id);if(active){concentration.targets=concentration.targets.filter(x=>x!==sourceId);if(!applied||status?.nonconcentrating)actor.spellcasting.concentration=null;}}
  }}
 function applyTurnCommands(state,id){const a=actorAt(state,id),t=state.creatureTurns;if(!a||!t)return false;let applied=false;for(const e of Object.values(a.warlockEffects||{})){if(!e.commandTurn||e.commandApplied)continue;e.commandApplied=true;applied=true;t.actionsUsed=[...new Set([...(t.actionsUsed||[]),id])];t.bonusActionsUsed=[...new Set([...(t.bonusActionsUsed||[]),id])];e.speedZero=true;if(e.commandTurn==='grovel'&&!a.conditions?.includes('prone'))a.conditions=[...(a.conditions||[]),'prone'];e.turnExpiry={phase:'end',round:t.round,actorId:id};}return applied;}
 function randomImpact(rule,part,{random=Math.random,critical=false}={}){
  if(!rule||!part?.known)fail('DND_SPELL_DAMAGE_VARIANT');
  if(rule.mode==='damage-dice'){const rolls=part.terms.flatMap(t=>Array.from({length:t.count},()=>({sides:t.sides,value:B.rollDie(t.sides,random)}))),faces=rolls.filter(r=>r.sides===rule.sides).map(r=>r.value),type=rule.types[faces[0]-1];if(!type||faces.length<2)fail('DND_SPELL_DAMAGE_VARIANT');return {packets:[{type,amount:Math.max(0,part.flat+rolls.reduce((n,r)=>n+r.value+(critical?r.sides:0),0)),rolledDice:true}],statuses:[],chain:faces[0]===faces[1],faces};}
  const first=B.rollDie(rule.sides,random),faces=first===rule.extraFace?[B.rollDie(rule.sides-1,random),B.rollDie(rule.sides-1,random)]:[first],packets=[],statuses=[];
  for(const face of faces){const type=rule.types[face-1];if(type)packets.push({type,amount:rollSpec(part,random,critical),rolledDice:true});else if(rule.statuses?.[face])statuses.push(copy(rule.statuses[face]));}
  return {packets,statuses,faces};
 }
 function chainCandidate(state,owner,fromId,seen,rule,world){if(!world)return null;const from=scenePoint(state,fromId,world);if(!from)return null;return ['player',...Object.keys(state.actors)].filter(id=>id!==owner&&!seen.includes(id)&&actorAt(state,id)?.hp&&scenePoint(state,id,world)&&sceneDistance(world,from,scenePoint(state,id,world))<=rule.chainFt+1e-7&&world.canAffect(from,scenePoint(state,id,world))===true).sort((a,b)=>sceneDistance(world,from,scenePoint(state,a,world))-sceneDistance(world,from,scenePoint(state,b,world)))[0]??null;}
 function reactionMoveCost(state,id,from,to){const Z=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones,a=actorAt(state,id),distance=Math.hypot(to.x-from.x,to.z-from.z)/.3048;return distance*(a.conditions?.includes('prone')?2:1)+(B.freedomOfMovement(a)?0:Z.terrainExtra(state,from,to,'rough')+Z.terrainExtra(state,from,to,'special'));}
 function retreatPath(state,id,origin,from,feet,world,now){
  const Z=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones,step=5*.3048,angle=Math.atan2(from.z-origin.z,from.x-origin.x),dirs=Array.from({length:8},(_,i)=>({x:Math.cos(angle+i*Math.PI/4),z:Math.sin(angle+i*Math.PI/4)}));
  const distance=p=>Math.hypot(p.x-origin.x,p.z-origin.z),key=p=>Math.round((p.x-from.x)/(step/2))+':'+Math.round((p.z-from.z)/(step/2));
  const canStep=(a,b)=>!teleportOccupied(state,b,id,world)&&world.canOccupy?.(b)!==false&&(world.reactionCanStep?world.reactionCanStep(state,id,a,b):world.canTraverse?world.canTraverse(a,b,'walk'):world.canAffect(a,b))===true&&Z.reactionSafe(state,a,b,world,now)&&advancedMoveAllowed(state,id,a,b,world,now)!==false;
  const cost=(a,b)=>reactionMoveCost(state,id,a,b);
  let direct={point:from,path:[],cost:0};while(direct.cost<feet-1e-7){let to={...from,x:direct.point.x+dirs[0].x*step,z:direct.point.z+dirs[0].z*step},n=cost(direct.point,to);if(direct.cost+n>feet+1e-7){let lo=0,hi=1;for(let i=0;i<24;i++){const f=(lo+hi)/2,p={...from,x:direct.point.x+dirs[0].x*step*f,z:direct.point.z+dirs[0].z*step*f};if(direct.cost+cost(direct.point,p)<=feet)lo=f;else hi=f;}to={...from,x:direct.point.x+dirs[0].x*step*lo,z:direct.point.z+dirs[0].z*step*lo};n=cost(direct.point,to);}if(n<1e-6||!canStep(direct.point,to))break;direct={point:to,path:[...direct.path,to],cost:direct.cost+n};}if(direct.cost>=feet-1e-5)return direct.path;
  const queue=[{point:from,path:[],cost:0}],seen=new Map([[key(from),0]]);let best=direct;
  for(let visits=0;queue.length&&visits<1024;visits++){queue.sort((a,b)=>a.cost-b.cost);const current=queue.shift();if(distance(current.point)>distance(best.point)+1e-7)best=current;
   for(const d of dirs){const to={...from,x:current.point.x+d.x*step,z:current.point.z+d.z*step},n=current.cost+cost(current.point,to),k=key(to);if(n>feet+1e-7||seen.has(k)&&seen.get(k)<=n+1e-7||!canStep(current.point,to))continue;seen.set(k,n);queue.push({point:to,path:[...current.path,to],cost:n});}
  }return best.path;
 }
 function mergeReactionState(state,other){for(const [id,b]of [['player',other.player],...Object.entries(other.actors)]){const a=actorAt(state,id);if(a){for(const key of Object.keys(a))if(!Object.hasOwn(b,key))delete a[key];Object.assign(a,b);}else state.actors[id]=b;}for(const key of Object.keys(other))if(!['player','actors'].includes(key))state[key]=other[key];}
 function reactionRetreat(state,id,sourceId,world,now,random=Math.random){const a=actorAt(state,id);if(!a?.hp||!B.reactionAvailable(state,id,{now,exploration:true}))return [];if(!world)fail('DND_SPELL_SPATIAL');const from=scenePoint(state,id,world),origin=scenePoint(state,sourceId,world);if(!from||!origin)return [];B.markReaction(state,id,now);const feet=B.movementSpeed(a),path=retreatPath(state,id,origin,from,feet,world,now),moves=[];a.reactionRetreat={remaining:feet,spent:0};let current=from;
  for(const to of path){if(!a.hp||!heldConcentration(a)||B.movementSpeed(a)<=0)break;if(a.reactionRetreat.remaining+1e-7<reactionMoveCost(state,id,current,to))break;const previous=copy(current),oldDisengaged=state.creatureTurns?.practiceDisengaged,oldStopped=state.creatureTurns?.practiceStopped,oldMoved=state.creatureTurns?.practiceMovedFt;let stop=false;
   if(world.reactionStep&&state.creatureTurns?.active){delete state.creatureTurns.practiceDisengaged;const n=world.reactionStep(state,id,to,{now,random,from:previous});mergeReactionState(state,n);current=copy(id==='player'?state.player.transitReturn.point:actorAt(state,id).mapParticipant.position);if(oldDisengaged===undefined)delete state.creatureTurns.practiceDisengaged;else state.creatureTurns.practiceDisengaged=oldDisengaged;stop=state.lastOpportunity?.attack?.stopped===true;if(oldStopped===undefined)delete state.creatureTurns.practiceStopped;else state.creatureTurns.practiceStopped=oldStopped;if(oldMoved===undefined)delete state.creatureTurns.practiceMovedFt;else state.creatureTurns.practiceMovedFt=oldMoved;}
   else {current=copy(to);a.reactionRetreat.spent+=reactionMoveCost(state,id,previous,to);a.reactionRetreat.remaining=Math.max(0,B.movementSpeed(a)-a.reactionRetreat.spent);if(id==='player')a.transitReturn={point:copy(to),plane:planeOf(state,id),ready:true};else a.mapParticipant.position=copy(to);arcanaMove(state,id,previous,to,'walk',world,now,random);advancedMove(state,id,previous,to,'walk',world,now,random);}
   moves.push({id,from:previous,to:copy(current),kind:'walk',reaction:true});const Z=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones;Z.sync(state,{world:id==='player'?{...world,playerPosition:()=>current}:world,now,random,route:{id,from:previous,to:current,kind:'walk'}});if(stop||sceneDistance(world,current,to)>1e-6)break;
  }delete a.reactionRetreat;return moves;
 }
 function deferredSpellDamage(state,id,spell,e,random){const target=actorAt(state,id),source=actorAt(state,e.owner),d=e.deferredDamage;if(!target||!d)return null;const spec=P.parseDice(d.formula),amount=P.rollDice(spec,t=>B.rollDamage(t.count,t.sides,0,{random}));delete e.deferredDamage;const out=B.resolveTurnDamage(state,id,[{type:d.type,amount,rolledDice:true}],{sourceActor:source,magical:true,spell:true,now:d.at,random});B.copyDamageResult(target,out);removeWarlockEffect(target,spell);return {id:spell,targetId:id,damage:out.damage};}
 function syncScheduledSpellEffects(state,now,random=Math.random){if(!Number.isFinite(now))return false;let changed=false;for(const [id,a]of [['player',state.player],...Object.entries(state.actors)])for(const [spell,e]of Object.entries(a.warlockEffects||{})){
  if(!state.creatureTurns&&e.deferredDamage&&now+1e-8>=e.deferredDamage.at){deferredSpellDamage(state,id,spell,e,random);changed=true;continue;}
  const p=e.periodicSave;if(!p||a.hp<=0)continue;let count=0;while(a.warlockEffects?.[spell]===e&&now+1e-8>=p.nextAt&&count++<100){p.nextAt+=p.minutes;changed=true;if(B.savingThrow(a,p.ability,e.dc,{magical:true,random}).success){removeWarlockEffect(a,spell);break;}}
 }return changed;}
 function tickStatusDamage(state,id,phase,random=Math.random){
  const target=actorAt(state,id),events=[];if(!target||target.creatureTraitState?.dead)return events;
  if(phase==='end')for(const [spell,e]of Object.entries(target.warlockEffects||{}))if(e.deferredDamage&&(!state.creatureTurns||e.deferredDamage.round===null||state.creatureTurns.round>=e.deferredDamage.round)){const event=deferredSpellDamage(state,id,spell,e,random);if(event)events.push(event);}
  if(phase==='start'&&T.mayHeal(target)&&!(target.deathSaves?.failures>=3)){for(const [spell,e] of Object.entries(target.warlockEffects||{})){if(!Number.isSafeInteger(e.healPerTurn)||e.healPerTurn<=0)continue;const amount=Math.min(e.healPerTurn,target.maxHp-target.hp);if(amount>0){target.hp+=amount;if(target.deathSaves)target.deathSaves={successes:0,failures:0};events.push({id:spell,targetId:id,healing:amount});}}}
  if(phase==='start'&&target.hp===0&&target.warlockEffects?.['aura-of-life']&&T.mayHeal(target)){target.hp=1;events.push({id:'aura-of-life',targetId:id,healing:1});}
  for(const [spell,e]of Object.entries(target.warlockEffects||{})){if(e.damageOnTurn!==phase)continue;const source=actorAt(state,e.owner);if(!source||e.concentrating&&(!heldConcentration(source)||source.spellcasting?.concentration?.actionId!==e.actionId)){removeWarlockEffect(target,spell);continue;}const parts=P.resolve(source,spell,{slotLevel:e.level}).damage,packets=parts.map(p=>({type:p.type,amount:P.rollDice(p,t=>B.rollDamage(t.count,t.sides,0,{random})),rolledDice:true}));const result=B.resolveTurnDamage(state,id,packets,{sourceActor:source,magical:true,spell:true,random});B.copyDamageResult(target,result);events.push({id:spell,targetId:id,damage:result.damage});}return events;
 }
 function repeatWarlockSave(state,id,random=Math.random){
  const actor=actorAt(state,id);if(!actor||actor.hp===0)return [];
  const events=[];
  const summon=actor.summonedMagic;if(summon?.controlSave&&!summon.uncontrolled){const check=B.savingThrow(actor,summon.controlSave,summon.dc,{magical:true,disadvantage:summon.trueName===true,random});if(check.success){summon.uncontrolled=true;if(actor.mapParticipant)actor.mapParticipant.relation='hostile';}events.push({spell:summon.spellId,ended:check.success,roll:check.roll,total:check.roll+check.bonus,dc:summon.dc});}
  for(const [spell,e] of Object.entries(actor.warlockEffects||{})){
   if(!e.repeatSave&&!controlInvocations[spell]?.repeat||e.repeatWithoutSight&&e.canRepeatSave!==true)continue;
   const source=actorAt(state,e.owner);
   if(e.concentrating&&(!heldConcentration(source)||source?.spellcasting?.concentration?.actionId!==e.actionId)){removeWarlockEffect(actor,spell);continue;}
   const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
   const save=B.savingThrow(actor,e.save,e.dc,{magical:true,conditions:E.statusConditions(e),random}),progress=E.advanceSaveProgress(e,save.success);
   let ended=save.success&&!progress||progress==='end';
   if(ended)removeWarlockEffect(actor,spell);
   if(progress==='transform'&&e.saveProgress.status){const status=e.saveProgress.status;removeWarlockEffect(actor,spell);applyStatus(state,id,D.spells[spell],status,{owner:e.owner,actionId:e.actionId,level:e.level,now:0,dc:e.dc,duration:{minutes:1,concentration:e.concentrating},random});const replacement=actor.warlockEffects?.[spell];if(replacement){replacement.expires=status.untilSave?null:e.expires;}}
   else if(progress==='transform'){const condition=e.saveProgress.condition,immune=E.conditionImmune(actor,condition,source);removeWarlockEffect(actor,spell);if(immune)ended=true;else{const hadCondition=actor.conditions?.includes(condition)===true;actor.conditions=[...new Set([...(actor.conditions||[]),condition])];delete actor.dodging;const replacement={owner:e.owner,actionId:e.actionId,level:e.level,expires:e.saveProgress.permanent?null:e.expires,concentrating:e.concentrating,condition,hadCondition,permanentOnFullDuration:e.saveProgress.permanentOnFullDuration===true};(actor.warlockEffects||(actor.warlockEffects={}))[spell]=replacement;}}
   let damage=0;
   if(!save.success&&e.damageOnFailedRepeat&&source&&actor.hp>0){const packets=P.resolve(source,spell,{slotLevel:e.level}).damage.map(p=>({type:p.type,amount:P.rollDice(p,t=>B.rollDamage(t.count,t.sides,0,{random})),rolledDice:true}));const result=B.resolveTurnDamage(state,id,packets,{sourceActor:source,magical:true,spell:true,random});B.copyDamageResult(actor,result);damage=result.damage;}
   events.push({spell,ended,roll:save.roll,total:save.roll+save.bonus,dc:e.dc,...(e.damageOnFailedRepeat?{damage}:{})});
  }
  return events;
 }
 // Ancla: únicamente la maldición activa que lanzó este brujo; nunca una marca manual.
 function hexAnchor(state,id,now){
  const a=typeof id==='string'&&id!=='player'?actorAt(state,id):null,caster=state.player;
  if(!a?.hp||!a.mapParticipant?.position||!Number.isFinite(now))return null;
  const c=caster.spellcasting?.concentration;
  return ['hex','bestow-curse','hexblade-curse'].some(key=>{
   const e=warlockEffect(a,key);
   return e?.owner==='player'&&e.expires>now&&(key!=='hexblade-curse'||B.hexblade(a,caster,'player'))&&(!e.concentrating||
    heldConcentration(caster)&&c?.actionId===e.actionId&&c?.targets?.includes(id));
  })?a:null;
 }
 const hexPoint=p=>Number.isInteger(p?.floor)&&Number.isFinite(p.x)&&Number.isFinite(p.z);
 const hexFeet=(a,b)=>hexPoint(a)&&hexPoint(b)&&a.floor===b.floor?Math.hypot(a.x-b.x,a.z-b.z)/.3048:Infinity;
 function hexInvocation(state,{kind,id,now,origin,selected=[],destination},{canSee,canOccupy,chooseTomb,random=Math.random}={}){
  const p=state.player,a=hexAnchor(state,id,now),at=a?.mapParticipant.position,t=state.creatureTurns;
  if(!['maddening-hex','relentless-hex'].includes(kind)||p.classId!=='warlock'||p.level<(kind==='maddening-hex'?5:7)||
   !knowsInvocation(p,kind)||!heldConcentration(p)||!a||!hexPoint(origin)||origin.inactive||origin.sleeping||origin.inElevator||
   p.conditions?.includes('blinded')||B.invisible(a)||a.mapParticipant.cover==='full'||!Number.isFinite(hexFeet(origin,at))||
   canSee?.(origin,at)!==true||t&&!B.bonusActionAvailable(state,'player'))fail('DND_HEX_ANCHOR');
  if(kind==='maddening-hex'){
   if(hexFeet(origin,at)>30+1e-8||!Array.isArray(selected)||selected.length>64||new Set(selected).size!==selected.length||selected.includes(id)||
    selected.some(key=>{const b=actorAt(state,key);return !b?.hp||hexFeet(at,key==='player'?origin:b.mapParticipant?.position)>5+1e-8;}))fail('DND_HEX_TARGET');
  }else{
   if(origin.anchored||p.mountedOn||hexFeet(origin,destination)<.1||hexFeet(origin,destination)>30+1e-8||
    hexFeet(at,destination)>5+1e-8||canSee?.(origin,destination)!==true||canOccupy?.(destination)!==true)fail('DND_HEX_DESTINATION');
  }
  const n=copy(state),events=[];
  if(t)n.creatureTurns.bonusActionsUsed=[...(t.bonusActionsUsed||[]),'player'];
  if(kind==='maddening-hex'){
   const amount=Math.max(1,Math.floor((p.abilities.cha-10)/2));
   for(const key of [id,...selected]){
    const target=actorAt(n,key),damage=B.resolveTurnDamage(n,key,[{type:'psychic',amount}],{magical:true,chooseTomb,now,random,sourceActor:n.player});
    B.copyDamageResult(target,damage);
    events.push({id:key,damage:damage.damage});
   }
  }else{delete n.player.webRestraint;B.reveal(n.player);}
  n.lastHexInvocation={kind,id,events,...(destination&&kind==='relentless-hex'?{destination:copy(destination)}:{})};
  n.revision++;
  return n;
 }
 function assignTalisman(state,id,{touch,confirmed}={}){
  const p=state.player,t=state.creatureTurns,old=B.talismanWearer(state),recipient=id==='player'?p:actorAt(state,id);
  if(old==null||id===old||!recipient?.hp||!heldConcentration(p)||touch!==true||confirmed!==true||
   t&&(!t.active||t.order[t.at]!=='player'||t.weaponInteraction))fail('DND_TALISMAN');
  const n=copy(state);n.player.talismanWearer=id;
  if(t)n.creatureTurns.weaponInteraction=true;
  n.revision++;return n;
 }
 function bondTalisman(state,{origin,mover,confirmed,canOccupy}={}){
  const p=state.player,t=state.creatureTurns,bearer=B.talismanWearer(state),a=actorAt(state,bearer),
   key='invocation:bond-of-the-talisman',other=a?.mapParticipant?.position,
   moving=mover==='player'?p:a,anchor=mover==='player'?other:origin;
  if(!bearer||bearer==='player'||(mover!=='player'&&mover!==bearer)||!a||a.creatureTraitState?.dead||p.creatureTraitState?.dead||
   !heldConcentration(moving)||!hexPoint(origin)||!hexPoint(other)||origin.floor!==other.floor||
   (origin.inactive||origin.sleeping)&&mover==='player'||origin.inElevator||p.mountedOn&&mover==='player'||confirmed!==true||
   !C.balances(p).some(x=>x.key===key&&x.remaining>0)||
   t&&(!t.active||t.order[t.at]!==mover||t.actionsUsed?.includes(mover)||t.surprised?.includes(mover)||
    B.hasWarlockEffect(moving,'slow')&&t.bonusActionsUsed?.includes(mover)))fail('DND_TALISMAN_BOND');
  const space=1.524,candidates=[];
  for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++){
   if(i||j)candidates.push({i,j,distance:i*i+j*j});
  }
  candidates.sort((a,b)=>a.distance-b.distance||a.j-b.j||a.i-b.i);
  let to=null;
  for(const step of candidates){
   const dest={floor:anchor.floor,x:anchor.x+step.i*space,z:anchor.z+step.j*space};
   const initial=mover==='player'?origin:other;
   if(hexFeet(initial,dest)<2.5)continue;
   if(canOccupy?.(dest,mover)===true){to=dest;break;}
  }
  if(!to)fail('DND_TALISMAN_BOND_DESTINATION');
  const n=copy(state);n.player=C.spend(n.player,key);
  if(mover!=='player')n.actors[mover].mapParticipant.position=to;
  if(t)n.creatureTurns.actionsUsed=[...(t.actionsUsed||[]),mover];
  delete (mover==='player'?n.player:n.actors[mover]).webRestraint;
  n.lastTalismanBond={mover,to};n.revision++;return n;
 }
 function rebukeTalisman(state,{origin,feet=0,now},{canSee,canMove,choose,random=Math.random}={}){
  const p=state.player,t=state.creatureTurns,attack=state.lastEncounterAction,holder=B.talismanWearer(state),
   source=attack&&actorAt(state,attack.actorId),from=source?.mapParticipant?.position,
   held=holder==='player'?origin:actorAt(state,holder)?.mapParticipant?.position;
  if(!holder||attack?.targetId!==holder||attack.hit!==true||!attack.id||attack.attacks?.length>1||state.lastRebuke?.attackId===attack.id||
   !knowsInvocation(p,'rebuke-of-the-talisman')||!heldConcentration(p)||!t?.active||!t.order.includes('player')||
   t.reactionsUsed?.includes('player')||t.surprised?.includes('player')||B.hasWarlockEffect(p,'slow')||B.hasWarlockEffect(p,'confusion')||
   origin?.inactive||origin?.sleeping||origin?.inElevator||p.conditions?.includes('blinded')||!source?.hp||
   B.invisible(source)||B.hiddenFrom(source,'player')||hexFeet(origin,from)>30+1e-8||canSee?.(origin,from)!==true||!hexPoint(held))
   return state;
  const amount=S.proficiency(p.level);
  const plan=typeof choose==='function'?choose({actorId:attack.actorId,targetId:holder,amount}):feet;
  if(plan===false||plan===null||!Number.isFinite(plan)||plan<0||plan>10)return state;
  const n=copy(state),target=n.actors[attack.actorId];
  n.creatureTurns.reactionsUsed=[...(t.reactionsUsed||[]),'player'];
  const outcome=B.resolveTurnDamage(n,attack.actorId,[{type:'psychic',amount}],{magical:true,now,random,sourceActor:n.player});
  B.copyDamageResult(target,outcome);
  const dx=from.x-held.x,dz=from.z-held.z,m=Math.hypot(dx,dz);
  let pushed=0;
  if(plan&&target.hp>0&&m>1e-8){
   for(let ft=plan;ft>0;ft=Math.floor((ft-.001)/5)*5){
    const destination={floor:from.floor,x:from.x+dx/m*ft*.3048,z:from.z+dz/m*ft*.3048};
    if(canMove?.(from,destination,attack.actorId)===true){target.mapParticipant.position=destination;pushed=ft;break;}
   }
  }
  n.lastRebuke={attackId:attack.id,attackerId:attack.actorId,holderId:holder,damage:outcome.damage,pushed};n.revision++;
  return n;
 }
 function ghostGazeActive(state,now){
  const p=state.player,c=p.spellcasting?.concentration;
  return p.classId==='warlock'&&p.level>=7&&knowsInvocation(p,'ghostly-gaze')&&heldConcentration(p)&&
   !p.conditions?.includes('blinded')&&c?.spellId==='ghostly-gaze'&&Number.isFinite(now)&&c.expires>now;
 }
 function ghostSight(state,id,origin,now){
  if(!ghostGazeActive(state,now)||origin?.inactive||origin?.sleeping||origin?.inElevator)return false;
  const a=actorAt(state,id);
  return !!a?.hp&&!B.invisible(a)&&!B.hiddenFrom(a,'player')&&hexFeet(origin,a.mapParticipant?.position)<=30+1e-8;
 }
 function startGhostGaze(state,now){
  const p=state.player,t=state.creatureTurns,key='invocation:ghostly-gaze';
  if(!heldConcentration(p)||p.conditions?.includes('blinded')||!knowsInvocation(p,'ghostly-gaze')||!Number.isFinite(now)||
   !C.balances(p).some(x=>x.key===key&&x.remaining>0)||t&&(!t.active||t.order[t.at]!=='player'||t.surprised?.includes('player')||
    t.actionsUsed?.includes('player')||B.hasWarlockEffect(p,'slow')&&t.bonusActionsUsed?.includes('player')))fail('DND_GHOSTLY_GAZE');
  const n=copy(state);n.player=C.spend(n.player,key);
  n.player.spellcasting={...n.player.spellcasting,concentration:{spellId:'ghostly-gaze',targets:[],expires:now+1}};
  if(t)n.creatureTurns.actionsUsed=[...(t.actionsUsed||[]),'player'];
  delete n.player.warlockShroud;
  syncWarlockEffects(n,now);
  n.revision++;return n;
 }
 function endGhostGaze(state){
  if(state.player.spellcasting?.concentration?.spellId!=='ghostly-gaze')fail('DND_GHOSTLY_GAZE');
  const n=copy(state);n.player.spellcasting.concentration=null;n.revision++;return n;
 }
 function hexbladeTarget(state,id,origin,canSee){
  const a=typeof id==='string'&&id!=='player'&&actorAt(state,id),p=state.player,point=a?.mapParticipant?.position;
  return !!(a?.hp&&point&&hexFeet(origin,point)<=30+1e-8&&a.mapParticipant.cover!=='full'&&!B.invisible(a)&&
   !origin?.inactive&&!origin?.sleeping&&!origin?.inElevator&&!p.conditions?.includes('blinded')&&canSee?.(origin,point)===true);
 }
 function startHexblade(state,{id,origin,now},{canSee}={}){
  const p=state.player,t=state.creatureTurns;
  if(p.classId!=='warlock'||p.features?.class?.subclassId!=='hexblade'||!heldConcentration(p)||!Number.isFinite(now)||
   !hexbladeTarget(state,id,origin,canSee)||t&&!B.bonusActionAvailable(state,'player')||
   Object.values(state.actors).some(a=>a.warlockEffects?.['hexblade-curse']?.owner==='player'&&a.warlockEffects['hexblade-curse'].expires>now)||
   !C.balances(p).some(x=>x.key==='class:hexblade-curse'&&x.remaining>0))fail('DND_HEXBLADE');
  const n=copy(state);n.player=C.spend(n.player,'class:hexblade-curse');
  const a=n.actors[id];a.warlockEffects={...a.warlockEffects,'hexblade-curse':{owner:'player',expires:now+1,concentrating:false}};
  if(t)n.creatureTurns.bonusActionsUsed=[...(t.bonusActionsUsed||[]),'player'];
  n.revision++;
  return n;
 }
 function syncHexblade(state,now,{origin,canSee,chooseTransfer,onHeal}={}){
  const p=state.player;
  let changed=false;
  for(const [id,a] of Object.entries(state.actors)){
   const e=warlockEffect(a,'hexblade-curse');
   if(e?.owner!=='player')continue;
   if(!B.hexblade(a,p,'player')||e.expires<=now){removeWarlockEffect(a,'hexblade-curse');changed=true;continue;}
   if(a.hp!==0)continue;
   removeWarlockEffect(a,'hexblade-curse');changed=true;
   const options=p.level<14?[]:Object.keys(state.actors).filter(k=>k!==id&&hexbladeTarget(state,k,origin,canSee));
   const nextId=options.length?chooseTransfer?.(options):null;
   if(options.includes(nextId)){
    const next=state.actors[nextId];next.warlockEffects={...next.warlockEffects,'hexblade-curse':e};
   }else if(T.mayHeal(p)){
    const healed=Math.min(p.maxHp-p.hp,Math.max(1,p.level+Math.floor((p.abilities.cha-10)/2)));
    p.hp+=healed;if(healed)onHeal?.(healed);
   }
  }
  return changed;
 }
 const undyingKey='invocation:undying-servitude';
 function registerUndeadBones(state,{origin,position,id,confirmed},{canPlace,canReach}={}){
  if(state.creatureTurns||!heldConcentration(state.player)||!knowsInvocation(state.player,'undying-servitude')||
   confirmed!==true||typeof id!=='string'||!id||id.length>160||hexFeet(origin,position)>10+1e-8||hexFeet(origin,position)<2.5||
   canPlace?.(position)!==true||canReach?.(origin,position)!==true)fail('DND_UNDYING_CORPSE');
  const bones=state.undeadBones||[];
  if(bones.length>=24||bones.some(x=>x.id===id||hexFeet(x.position,position)<2.5))fail('DND_UNDYING_CORPSE');
  const n=copy(state);n.undeadBones=[...bones,{id,position:copy(position)}];n.revision++;return n;
 }
 function undeadSummon(state,{corpseId,bonesId,origin,now,kind,renew=[],confirmed=false},{canPlace,canReach}={}){
  const p=state.player,resources=C.balances(p),rule=C.definitions(p).some(x=>x.key===undyingKey);
  if(!rule||!knowsInvocation(p,'undying-servitude')||!heldConcentration(p)||p.conditions?.includes('silenced')||!Number.isFinite(now)||state.creatureTurns||
   !hexPoint(origin)||origin.inactive||origin.sleeping||origin.inElevator||confirmed!==true||
   !resources.some(x=>x.key===undyingKey&&x.remaining))fail('DND_UNDYING');
  const n=copy(state),complete=now+1;
  if(Array.isArray(renew)&&renew.length){
   if(corpseId||bonesId||renew.length>4||new Set(renew).size!==renew.length||
    renew.some(id=>{
     const a=actorAt(n,id),point=a?.mapParticipant?.position;
     return a?.hp<=0||a?.raisedUndead?.owner!=='player'||!a.raisedUndead.controlled||a.raisedUndead.expires<=complete||
      hexFeet(origin,point)>10+1e-8||canReach?.(origin,point)!==true;
    }))fail('DND_UNDYING_RENEW');
   for(const id of renew)n.actors[id].raisedUndead.expires=complete+1440;
   n.lastUndying={renewed:[...renew],expires:complete+1440};
  }else{
   const a=typeof corpseId==='string'?actorAt(n,corpseId):null,stack=(n.undeadBones||[]).find(x=>x.id===bonesId);
   const at=a?.mapParticipant?.position||stack?.position;
   if((stack?!!corpseId||kind!=='skeleton':a?.hp!==0||corpseProtected(a,complete)||(a.corpseWardUntil??0)>complete||a.creatureType!=='humanoid'||!['small','medium'].includes(D.monsters[a.bestiaryId]?.size?.toLowerCase()))||
    !['skeleton','zombie'].includes(kind)||hexFeet(origin,at)>10+1e-8||canReach?.(origin,at)!==true)fail('DND_UNDYING_CORPSE');
   if(stack)n.undeadBones=n.undeadBones.filter(x=>x.id!==bonesId);else delete n.actors[corpseId];
   const P=typeof module==='object'&&module.exports?require('./fh-dnd-participants'):globalThis.FHDndParticipants;
   let index=1;while(Object.hasOwn(n.actors,'undead-'+index))index++;
   const id='undead-'+index,result=P.place(n,{id,species:kind,relation:'ally',position:at},{canOccupy:canPlace});
   Object.assign(n,result);
   n.actors[id].raisedUndead={owner:'player',controlled:true,expires:complete+1440,order:null};
   n.lastUndying={created:id,kind,expires:complete+1440};
  }
  n.player=C.spend(n.player,undyingKey);
  if(n.player.spellcasting)n.player.spellcasting.concentration=null;
  B.breakSpellVeil(n.player);B.reveal(n.player);delete n.player.warlockShroud;
  n.revision++;return n;
 }
 function undeadOrder(state,{ids,origin,now,kind,targetId,description}){
  const p=state.player,t=state.creatureTurns,n=copy(state);
  if(!heldConcentration(p)||!Number.isFinite(now)||!hexPoint(origin)||origin.inactive||origin.sleeping||origin.inElevator||
   !Array.isArray(ids)||!ids.length||ids.length>24||new Set(ids).size!==ids.length||
   !['defend','general','attack'].includes(kind)||kind==='attack'&&(!actorAt(state,targetId)?.hp||ids.includes(targetId))||
   kind==='general'&&(typeof description!=='string'||!description.trim()||description.length>180)||
   t&&!B.bonusActionAvailable(state,'player'))fail('DND_UNDYING_ORDER');
  for(const id of ids){
   const a=actorAt(n,id),e=a?.raisedUndead;
   if(!a?.hp||e?.owner!=='player'||!e.controlled||e.expires<=now||hexFeet(origin,a.mapParticipant?.position)>60+1e-8)fail('DND_UNDYING_ORDER');
   e.order={kind,...(kind==='attack'?{targetId}:kind==='general'?{description:description.trim()}:{} )};
  }
  if(t)n.creatureTurns.bonusActionsUsed=[...(t.bonusActionsUsed||[]),'player'];
  n.revision++;return n;
 }
 function hexMethods(actor,grant){
  if(!grant||grant.id!=='hex')return [];
  if(initiate(grant))return initiateMethods(actor,grant);
  const balances=C.balances(actor),choices=[];
  if(grant.uses&&balances.some(b=>b.key===grant.resourceKey&&b.remaining))choices.push({id:'free',level:1});
  if(grant.slotCasting!==false)for(const b of balances)if(b.key.startsWith('class:slot:')&&b.remaining)choices.push({id:b.key,level:+b.key.split(':').at(-1)});
  return choices;
 }
 function canHexTarget(state,id,distance,visible){
  const a=id!=='player'&&actorAt(state,id);
  return a?.hp>0&&a.mapParticipant?.position&&visible===true&&!B.invisible(a)&&a.mapParticipant.cover!=='full'&&
   Number.isFinite(distance)&&distance>=0&&distance<=90+1e-8;
 }
 function castHex(state,request,random,world=null){
  const {id,targetId,distance,visible,now,curseAbility}=request;
  if(request.actorId!=='player'||!canHexTarget(state,targetId,distance,visible)||!S.ABILITIES.includes(curseAbility))fail('DND_SCENE_TARGET');
  if(world){const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial;W.resolve(state,{...request,targets:[targetId]},world,90);}
  const p=state.player,g=grants(p).find(x=>x.id==='hex'&&x.origin===request.origin);
  const method=hexMethods(p,g).find(x=>x.id===request.hexMethod);
  if(!method)fail('DND_SPELL_SLOT');
  const n=cast(state,{...request,slotLevel:method.level,innate:method.id==='free',targets:[targetId],manual:true,
   sceneTargets:true,outcomes:[{targetId}]},{random,dm:true,scene:true});
  if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  const c=n.player.spellcasting?.concentration,duration=P.resolve(p,'hex',{slotLevel:method.level,metamagic:request.metamagic}).duration.minutes;
  Object.assign(c,{expires:now+duration,ability:curseAbility});syncWarlockEffects(n,now);
  if(!n.lastSpell.events[0]?.blocked){
   const a=actorAt(n,targetId);
   a.warlockEffects={...a.warlockEffects,hex:{owner:'player',actionId:id,expires:c.expires,level:method.level,ability:curseAbility,concentrating:true}};
  }else n.player.spellcasting.concentration=null;
  n.lastSpell.manual=false;n.lastSpell.scene={kind:'hex',duration,ability:curseAbility};
  return n;
 }
 function transferHex(state,{id,distance,visible,now}){
  const n=copy(state);syncWarlockEffects(n,now);
  const p=n.player,c=p.spellcasting?.concentration,t=n.creatureTurns,drop=c?.hexDrop;
  if(c?.spellId!=='hex'||!drop||!Number.isFinite(now)||!heldConcentration(p)||!canHexTarget(n,id,distance,visible)||
   id===c.targets[0]||t&&(!B.bonusActionAvailable(n,'player')||drop.own&&drop.encounter===(t.startedAtRevision??null)&&drop.round===t.round)||
   !t&&Number.isFinite(drop.minute)&&now<=drop.minute)fail('DND_HEX_TRANSFER');
  const a=actorAt(n,id);
  c.targets=[id];delete c.hexDrop;
  syncWarlockEffects(n,now);
  a.warlockEffects={...a.warlockEffects,hex:{owner:'player',actionId:c.actionId,expires:c.expires,level:c.slotLevel,ability:c.ability,concentrating:true}};
  if(t)t.bonusActionsUsed=[...(t.bonusActionsUsed||[]),'player'];
  n.revision++;
  return n;
 }
 function controlPlan(state,request,mode,world){
  if(!world||typeof world.point!=='function'||typeof world.playerPosition!=='function'||typeof world.canAffect!=='function'||typeof world.canSee!=='function')fail('DND_SPELL_SPATIAL');
  const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial;
  const spell=D.spells[request.spellId],ids=spell.id==='confusion'?undefined:(request.affected?.map(x=>x.id)??[request.targetId]);
  if(['alter-self','arcane-eye','conjure-elemental'].includes(spell.id)&&(ids?.length!==1||ids[0]!==request.actorId))fail('DND_SCENE_TARGET');
  const plan=W.resolve(state,{...request,slotLevel:mode.level,...(ids?{targets:ids}:{})},world,spellReach(actorAt(state,request.actorId),spell.id,request.metamagic));
  const from=W.position(state,request.actorId,world);
  if(['arcane-eye','conjure-elemental'].includes(spell.id)){
   const p=request.point,a=world.point(from),b=p&&world.point(p),limit=spellReach(actorAt(state,request.actorId),spell.id,request.metamagic);
   if(!p||!Number.isSafeInteger(p.floor)||p.floor<0||!a||!b||!['x','y','z'].every(k=>Number.isFinite(a[k])&&Number.isFinite(b[k]))||Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>limit*.3048+1e-7||world.canAffect(from,p)!==true||spell.id==='conjure-elemental'&&(world.canSee(from,p)!==true||typeof world.canOccupy!=='function'||world.canOccupy(p)!==true))fail('DND_SPELL_SPATIAL');
  }
  return {area:plan.area,choices:plan.targets.filter(id=>spell.id!=='confusion'||actorAt(state,id).hp>0||S.valid(actorAt(state,id))&&actorAt(state,id).deathSaves.failures<3&&!actorAt(state,id).creatureTraitState?.dead).map(id=>({id,distance:plan.contexts[id].distance,visible:true,willing:request.affected?.find(x=>x.id===id)?.willing??request.willing,hears:world.canHear?world.canHear(from,W.position(state,id,world)):request.hearingConfirmed===true}))};
 }
 function castWarlockInvocation(state,request,{random,world=null}){
  const caster=actorAt(state,request.actorId),grant=caster&&grants(caster).find(g=>g.id===request.spellId&&g.origin===request.origin),rule=controlInvocations[request.spellId];
  const standard=grant&&classControl(grant.id,grant.origin);
  if(!grant||!standard&&!grant.warlockInvocation||!rule)fail('DND_SPELL_UNKNOWN');
  const {spellId,actorId,now}=request,modes=standard?controlCastModes(caster,grant,state,actorId):[];
  const mode=standard?modes.find(m=>request.controlMethod?m.id===request.controlMethod:request.slotLevel!==undefined?m.level===request.slotLevel:m===modes[0]):invocationCastMode(caster,grant,state,actorId);
  if(standard&&!mode)fail('DND_SPELL_SLOT');
  const checked=standard?controlPlan(state,request,mode,world):null;
  if(!mode||grant.pactRequired&&(!mode.pact||!mode.remaining))fail('DND_INVOCATION_PACT');
  if(grant.uses!=null&&!mode.remaining)fail('DND_SPELL_SLOT');
  const choices=checked?.choices||request.affected||[{id:request.targetId,distance:request.distance,visible:request.visible,willing:request.willing}];
  const max=spellId==='water-breathing'?10:spellId==='bane'?2+mode.level:spellId==='slow'?6:['compulsion','confusion'].includes(spellId)?(standard?50:24):1;
  if(!Array.isArray(choices)||!choices.length||choices.length>max||new Set(choices.map(x=>x.id)).size!==choices.length||
    choices.some(x=>!actorAt(state,x.id)||!Number.isFinite(x.distance)||x.distance<0||!standard&&x.distance>rule.range+1e-8||
      !standard&&spellId!=='bane'&&x.visible!==true||grant.selfOnly&&x.id!==actorId||spellId==='water-breathing'&&(!actorAt(state,x.id).hp||x.willing!==true)))fail('DND_SCENE_TARGET');
  if(!standard&&['slow','confusion'].includes(spellId)&&request.areaConfirmed!==true)fail('DND_INVOCATION_AREA');
  if(standard&&spellId==='compulsion'&&request.hearingConfirmed!==true&&typeof world?.canHear!=='function')fail('DND_SCENE_TARGET');
  if(standard&&spellId==='conjure-elemental'&&request.castingCompleted!==true)fail('DND_SPELL_UNAVAILABLE');
  if(spellId==='conjure-elemental'&&state.creatureTurns)fail('DND_SPELL_UNAVAILABLE');
  if(spellId==='polymorph'){
   const form=D.monsters[request.beast],target=actorAt(state,choices[0].id),cr=target?.classId?target.level:D.monsters[target?.bestiaryId]?.cr;
   if(!form||form.type!=='beast'||!Number.isFinite(cr)||form.cr>cr||target.hp===0||standard&&T.get(target,'shapechanger')||Object.values(target.warlockEffects||{}).some(e=>e.original&&e.beast)||request.bodyFits!==true)fail('DND_INVOCATION_FORM');
  }
  if(spellId==='conjure-elemental'){
   const monster=D.monsters[request.elemental],allowed=mode.level,point=request.point;
   if(!monster||monster.type!=='elemental'||monster.cr>allowed||!point||!['x','z','floor'].every(k=>Number.isFinite(point[k]))||
    !Number.isFinite(request.pointDistance)||request.pointDistance<0||request.pointDistance>(standard?spellReach(caster,spellId,request.metamagic):90)+1e-8||
    request.elementConfirmed!==true||typeof request.canPlace!=='function'||!request.canPlace(point))fail('DND_INVOCATION_SUMMON');
  }
  if(grant.perTarget&&choices.some(x=>!['celestial','fiend','elemental'].includes(actorAt(state,x.id).creatureType)||caster.invocationTargets?.[grant.warlockInvocation]?.includes(x.id)))fail('DND_INVOCATION_TARGET');
  if(spellId==='bestow-curse'&&(!['ability','attacks','lost-action','damage'].includes(request.curseMode)||request.curseMode==='ability'&&!S.ABILITIES.includes(request.curseAbility)))fail('DND_SCENE_TARGET');
  if(spellId==='speak-with-dead'&&(choices[0].id===actorId||actorAt(state,choices[0].id).hp>0||actorAt(state,choices[0].id).creatureType==='undead'||
    request.canSpeak!==true||actorAt(state,choices[0].id).lastCorpseTalk>now-14400))fail('DND_INVOCATION_CORPSE');
  if(spellId==='alter-self'&&(!['aquatic','appearance','weapons'].includes(request.form)||request.form==='appearance'&&
   (typeof request.appearance!=='string'||!request.appearance.trim()||request.appearance.length>240)))fail('DND_INVOCATION_FORM');
  if(spellId==='arcane-eye'&&(!request.point||!['x','z','floor'].every(k=>Number.isFinite(request.point[k]))||
     !Number.isFinite(request.pointDistance)||request.pointDistance>(standard?spellReach(caster,spellId,request.metamagic):30)+1e-8||request.pointDistance<0))fail('DND_SCENE_TARGET');
  const ids=choices.map(x=>x.id),outcomes=ids.map(targetId=>({targetId}));
  const n=cast(state,{...request,slotLevel:mode.level,innate:standard?mode.innate:grant.uses!=null,manual:true,sceneTargets:true,targets:ids,outcomes},{random,dm:true,scene:true});
  if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  const owner=actorAt(n,actorId),spell=spellDefinition(spellId,request),dc=grant.dc??8+Math.floor((caster.abilities[grant.ability]-10)/2)+Math.ceil(caster.level/4)+1;
  const lifetime=P.resolve(caster,spell,{slotLevel:mode.level,metamagic:request.metamagic}).duration,duration=lifetime.minutes,concentrating=lifetime.concentration;
  if(!Number.isFinite(duration)&&!lifetime.permanent)fail('DND_SPELL_EFFECT_MANUAL');
  if(standard)syncWarlockEffects(n,now);
  const events=choices.map((x,i)=>{
   const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
   const a=actorAt(n,x.id),immune=!!(n.lastSpell.events[i]?.blocked||rule.condition&&(E.conditionImmune(a,rule.condition,caster)||['paralyzed','restrained'].includes(rule.condition)&&B.freedomOfMovement(a))||spellId==='compulsion'&&(E.conditionImmune(a,'charmed',caster)||standard&&(a.conditions?.includes('deafened')||x.hears!==true)));
   const saves=rule.save&&!(spellId==='polymorph'&&x.willing===true)&&!immune;
   const save=saves?B.savingThrow(a,rule.save,dc,{magical:true,random}):null;
   const applied=!immune&&!save?.success;
   if(applied){
    removeWarlockEffect(a,spellId);a.warlockEffects=a.warlockEffects||{};
    const e={owner:actorId,actionId:request.id,save:rule.save||null,dc,level:mode.level,expires:lifetime.permanent?null:now+duration,concentrating,
     ...(spellId==='speak-with-dead'?{asked:[]}:{...(['arcane-eye','conjure-elemental'].includes(spellId)?{point:copy(request.point)}:{})}),
     ...(spellId==='alter-self'?{form:request.form,appearance:request.appearance??''}:{}),
     ...(spellId==='bestow-curse'?{mode:request.curseMode,...(request.curseMode==='ability'?{ability:request.curseAbility}:{})}:{})};
    if(rule.condition){e.condition=rule.condition;e.hadCondition=a.conditions?.includes(rule.condition)===true;
     a.conditions=[...new Set([...(a.conditions||[]),rule.condition])];}
    a.warlockEffects[spellId]=e;
    if(spellId==='speak-with-dead')a.lastCorpseTalk=now;
    if(spellId==='alter-self')alterWeapon(a,e.form);
    if(spellId==='polymorph')takeBeastForm(a,request.beast,e);
   }
   return {targetId:x.id,applied,immune,...(save?{save}:{})};
  });
  if(grant.perTarget){
   const ledger=owner.invocationTargets||{};owner.invocationTargets={...ledger,[grant.warlockInvocation]:[...new Set([...(ledger[grant.warlockInvocation]||[]),...ids])].slice(-100)};
  }
  if(concentrating){
   const applied=events.filter(x=>x.applied).map(x=>x.targetId);
   if(applied.length)Object.assign(owner.spellcasting.concentration,{expires:now+duration,targets:applied,...(spellId==='arcane-eye'?{point:copy(request.point)}:{})});
   else owner.spellcasting.concentration=null;
  }
  syncWarlockEffects(n,now);
  let result=n;
  if(spellId==='conjure-elemental'){
   const P=typeof module==='object'&&module.exports?require('./fh-dnd-participants'):globalThis.FHDndParticipants;
   let i=1;while(Object.hasOwn(n.actors,'summoned-elemental-'+i))i++;
   const id='summoned-elemental-'+i;
   result=P.place(n,{id,species:request.elemental,relation:'ally',position:request.point},{canOccupy:request.canPlace});
   const summoned=result.actors[id];summoned.summonedMagic={owner:actorId,actionId:request.id,expires:now+duration,uncontrolled:false};
  }
  result.lastSpell.scene={kind:standard?'control':'warlock',spellId,slotSpent:standard?(mode.innate?grant.resourceKey:mode.id):mode.pact,events,duration};if(standard){result.lastSpell.manual=false;if(checked.area)result.lastSpell.area=checked.area;}
  if(!B.validState(result))fail('DND_SPELL_INVALID');
  return result;
 }
 function dismissElemental(state,{actorId='player',targetId,now}){
  if(!B.validState(state)||!Number.isFinite(now))fail('DND_INVOCATION_SUMMON');
  const caster=actorAt(state,actorId),target=actorAt(state,targetId),summon=target?.summonedMagic,combat=typeof module==='object'&&module.exports?require('./fh-dnd-bestiary.js'):globalThis.FHDndBestiary;
  if(!heldConcentration(caster)||!summon||summon.owner!==actorId||summon.uncontrolled||Number.isFinite(summon.expires)&&summon.expires<=now||summon.concentrating!==false&&caster.spellcasting?.concentration?.actionId!==summon.actionId||state.creatureTurns&&!combat.ownActionAvailable(state,actorId))fail('DND_INVOCATION_SUMMON');
  const next=copy(state),unit=actorAt(next,targetId);if(summon.fadeMinutes){if(summon.fading)fail('DND_INVOCATION_SUMMON');unit.summonedMagic.fading=true;unit.summonedMagic.expires=now+summon.fadeMinutes;unit.speedFt=0;unit.actions=[];}else if(summon.spellId)vanishSummon(next,targetId,{restoreCorpse:summon.loss==='corpse'});else{unit.hp=0;delete unit.summonedMagic;}if(summon.concentrating!==false)actorAt(next,actorId).spellcasting.concentration=null;
  if(next.creatureTurns)next.creatureTurns.actionsUsed=[...(next.creatureTurns.actionsUsed||[]),actorId];syncWarlockEffects(next,now);next.revision++;return next;
 }
 function compelDirection(state,{direction,confirmed=false}){
  const c=state.player.spellcasting?.concentration;
  if(c?.spellId!=='compulsion'||!int(direction,1,8)||!confirmed||!B.bonusActionAvailable(state,'player'))fail('DND_INVOCATION_COMPULSION');
  const n=copy(state);
  for(const id of c.targets){
   const e=actorAt(n,id)?.warlockEffects?.compulsion;
   if(e?.actionId===c.actionId){e.direction=direction;e.pending=true;}
  }
  n.creatureTurns.bonusActionsUsed=[...(n.creatureTurns.bonusActionsUsed||[]),'player'];n.revision++;return n;
 }
 function finishCompelledWalk(state,{id,confirmed,random=Math.random}){
  const a=actorAt(state,id),t=state.creatureTurns,e=a?.warlockEffects?.compulsion;
  if(!confirmed||!e?.pending||!t?.active||t.order[t.at]!==id)fail('DND_INVOCATION_COMPULSION');
  const n=copy(state),target=actorAt(n,id);const save=B.savingThrow(target,'wis',e.dc,{magical:true,random});
  if(save.success)removeWarlockEffect(target,'compulsion');else target.warlockEffects.compulsion.pending=false;
  n.revision++;return {state:n,save};
 }
 function communeCorpse(state,{targetId,now,question,answer,confirmed}){
  const a=actorAt(state,targetId),e=a?.warlockEffects?.['speak-with-dead'];
  if(!e||e.expires<=now||e.asked.length>=5||confirmed!==true||typeof question!=='string'||!question.trim()||question.length>240||typeof answer!=='string'||answer.length>480)fail('DND_INVOCATION_CORPSE');
  const n=copy(state),next=actorAt(n,targetId).warlockEffects['speak-with-dead'];
  next.asked.push({question,answer});n.revision++;return {state:n,left:5-next.asked.length};
 }
 function moveArcaneEye(state,{now,point,distance,accessible,confirmed}){
  const a=state.player,e=a.warlockEffects?.['arcane-eye'];
  if(!e||a.spellcasting?.concentration?.actionId!==e.actionId||e.expires<=now||e.point.floor!==point?.floor||
   !Number.isFinite(distance)||distance<0||distance>30+1e-8||!['x','z','floor'].every(k=>Number.isFinite(point[k]))||accessible!==true||confirmed!==true)fail('DND_INVOCATION_EYE');
  const n=copy(state),t=n.creatureTurns;
  if(t&&(!t.active||t.order[t.at]!=='player'||t.actionsUsed?.includes('player')))fail('DND_SPELL_UNAVAILABLE');
  if(t)t.actionsUsed=[...(t.actionsUsed||[]),'player'];
  n.player.warlockEffects['arcane-eye'].point=copy(point);n.player.spellcasting.concentration.point=copy(point);n.revision++;return n;
 }
 function changeAlterForm(state,{now,form,appearance=''}){
  const a=state.player,e=a.warlockEffects?.['alter-self'],t=state.creatureTurns;
  if(!e||!(e.expires>now)||!['aquatic','appearance','weapons'].includes(form)||e.actionId!==a.spellcasting?.concentration?.actionId||
   typeof appearance!=='string'||appearance.length>240||form==='appearance'&&!appearance.trim())fail('DND_INVOCATION_FORM');
  if(t&&(!t.active||t.order[t.at]!=='player'||t.actionsUsed?.includes('player')))fail('DND_SPELL_UNAVAILABLE');
  const n=copy(state);n.player.warlockEffects['alter-self']={...e,form,appearance};alterWeapon(n.player,form);
  if(t)n.creatureTurns.actionsUsed=[...(t.actionsUsed||[]),'player'];
  n.revision++;return n;
 }
 function castSceneLight(state,request,random,world){
  const {actorId,spellId,targetId,now}=request,caster=actorAt(state,actorId),spell=spellDefinition(spellId,request),rule=spell.scene_light,actual=actorAt(state,targetId),prop=propAt(state,targetId);
  const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial;
  const fixed=rule.point&&targetId==='point',point=fixed?request.point:prop?.point??(actual&&world?W.position(state,targetId,world):null);
  const from=world&&W.position(state,actorId,world),reach=spellReach(caster,spellId,request.metamagic);
  if(!world||!from||!point||!Number.isSafeInteger(point.floor)||point.floor<0||!Number.isFinite(point.x)||!Number.isFinite(point.z)||point.y!==undefined&&!Number.isFinite(point.y)||!Number.isFinite(reach)||!Number.isFinite(request.distance)||request.distance<0||request.distance>reach+1e-8||!world.canAffect(from,point)||fixed&&world.canSee(from,point)!==true||spellId==='light'&&actual&&targetId!==actorId&&typeof request.willing!=='boolean')fail('DND_SCENE_TARGET');
  const G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea;
  if(G.distance(world.point(from),world.point(point))>reach*.3048+1e-7)fail('DND_SCENE_TARGET');
  const grant=grants(caster).find(g=>g.id===spellId&&g.origin===request.origin);if(!grant)fail('DND_SPELL_UNKNOWN');
  const profile=P.resolve(caster,spellId,{slotLevel:request.slotLevel,metamagic:request.metamagic});
  const next=cast(state,{...request,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{random,dm:true,scene:true});
  if(next.lastSpell.delayed)return next;
  const dc=grant.dc??8+Math.floor((caster.abilities[grant.ability]-10)/2)+Math.ceil(caster.level/4)+1;
  const saved=spellId==='light'&&actual&&targetId!==actorId&&!request.willing&&B.savingThrow(actual,'dex',dc,{magical:true,random}).success;
  next.sceneMagic=(next.sceneMagic||[]).filter(e=>!(e.lightOwner&&((e.expires!==null&&e.expires<=now)||(rule.single&&e.lightOwner===actorId&&e.name===spellId))));
  if(!saved){
   if(next.sceneMagic.length>=100)fail('DND_SCENE_MAGIC');
   next.sceneMagic.push({id:request.id,name:spellId,targetId:actual?targetId:'prop',level:profile.slotLevel,school:spell.school,expires:profile.duration.permanent?null:now+profile.duration.minutes,lightOwner:actorId,...(actual?{}:{point:copy(point)})});
  }
  next.lastSpell.manual=false;next.lastSpell.scene={kind:'light',spellId,saved,brightFt:rule.brightFt,dimFt:rule.dimFt};
  if(!B.validState(next))fail('DND_SPELL_INVALID');return next;
 }
 function teleportPlan(state,request,world,{partial=false}={}){
  const spell=D.spells[request.spellId],rule=spell?.teleport,source=actorAt(state,request.actorId);
  if(!rule||!source?.hp||!world||!Array.isArray(request.teleportTargets)||!Array.isArray(request.destinations)||!Array.isArray(request.willingTargets)||!Number.isFinite(request.now))fail('DND_SPELL_DESTINATION');
  const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial,G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea;
  const from=W.position(state,request.actorId,world),validPoint=p=>p&&Number.isSafeInteger(p.floor)&&p.floor>=0&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&(p.y===undefined||Number.isFinite(p.y))&&G.point(world.point(p));
  if(!validPoint(from)||from.inactive||from.anchored||from.sleeping||from.inElevator)fail('DND_SPELL_DESTINATION');
  const distance=(a,b)=>G.distance(world.point(a),world.point(b))/.3048;
  const ids=request.teleportTargets,targets=ids.map(id=>actorAt(state,id)),points=request.destinations,owner=request.actorId;
  if(new Set(ids).size!==ids.length||!ids.length||points.length>ids.length||!partial&&points.length!==ids.length||targets.some(a=>!a?.hp||a.arcanaSeal))fail('DND_SPELL_DESTINATION');
  if(rule.mode==='self'&&(ids.length!==1||ids[0]!==owner)||rule.mode==='target'&&(ids.length!==1||ids[0]===owner)||rule.mode==='passenger'&&(ids.length>2||ids[0]!==owner)||rule.mode==='group'&&ids.length>rule.count)fail('DND_SPELL_DESTINATION');
  const reach=P.resolve(source,spell,{slotLevel:request.slotLevel,metamagic:request.metamagic}).range.feet,max=rule.distanceFromRange?reach:rule.distance,positions=ids.map(id=>W.position(state,id,world));
  const sizes=['tiny','small','medium','large','huge','gargantuan'],size=a=>sizes.indexOf(String(a.size??a.features?.race?.size??D.monsters?.[a.bestiaryId]?.size??'medium').toLowerCase());
  for(let i=0;i<ids.length;i++){
   const id=ids[i],a=targets[i],p=positions[i];
   if(!validPoint(p)||p.inactive||p.sleeping||p.inElevator||p.anchored||p.floor!==from.floor||a.mountedOn||a.heldByPlayer||a.grappleLink)fail('DND_SPELL_DESTINATION');
   if(id!==owner){
    if(rule.mode==='passenger'&&(distance(from,p)>5+1e-7||size(a)>size(source)||!request.willingTargets.includes(id)))fail('DND_SPELL_DESTINATION');
    if(['target','group'].includes(rule.mode)&&(distance(from,p)>reach+1e-7||source.conditions?.includes('blinded')||world.canSee(from,p)!==true||world.canAffect(from,p)!==true||B.invisible(a)))fail('DND_SPELL_DESTINATION');
   }
  }
  let collision=false;
  for(let i=0;i<points.length;i++){
   const p=points[i],id=ids[i];
   if(!validPoint(p)||p.floor!==from.floor||distance(from,p)>max+1e-7||rule.sight&&(source.conditions?.includes('blinded')||world.canSee(from,p)!==true))fail('DND_SPELL_DESTINATION');
   if(rule.mode==='passenger'&&i===1&&distance(points[0],p)>5+1e-7||points.slice(0,i).some(q=>distance(q,p)<2.5))fail('DND_SPELL_DESTINATION');
   const occupied=teleportOccupied(state,p,id,world);
   if(occupied){if(!rule.collisionDamage)fail('DND_SPELL_DESTINATION');collision=true;}
  }
  return {spell,rule,source,from,ids,positions,points,collision};
 }
 function castSceneTeleport(state,request,{world,random=Math.random,repeat=false}={}){
  if(!B.validState(state)||request.revision!==state.revision||typeof request.id!=='string'||!request.id||request.id.length>160||(state.spellActions||[]).includes(request.id)||request.targetConfirmed!==true)fail('DND_SPELL_STALE');
  const plan=teleportPlan(state,request,world),{spell,rule,source,ids,positions,points,from,collision}=plan,owner=request.actorId;
  let next,level=request.slotLevel;
  const grant=grants(source).find(g=>g.id===spell.id&&g.origin===request.origin);
  if(repeat){
   const c=source.spellcasting?.concentration;
   if(!rule.repeat||c?.spellId!==spell.id||!heldConcentration(source)||!Number.isFinite(c.expires)||c.expires<=request.now||state.creatureTurns&&!B.bonusActionAvailable(state,owner)||!state.creatureTurns&&request.now<(c.lastTeleportAt??-Infinity)+.1-1e-8)fail('DND_SPELL_UNAVAILABLE');
   level=c.slotLevel;next=copy(state);actorAt(next,owner).spellcasting.concentration.lastTeleportAt=request.now;
   if(next.creatureTurns)next.creatureTurns.bonusActionsUsed=[...(next.creatureTurns.bonusActionsUsed||[]),owner];
   next.revision++;next.actionSequence++;next.spellActions=[...(next.spellActions||[]),request.id].slice(-200);
  }else{
   if(!grant)fail('DND_SPELL_UNKNOWN');
   next=cast(state,{...request,targets:[owner],manual:true,outcomes:[{targetId:owner}]},{random,dm:true,scene:true});
   if(next.lastSpell.delayed)return next;
   if(rule.repeat&&actorAt(next,owner).spellcasting?.concentration)actorAt(next,owner).spellcasting.concentration.lastTeleportAt=request.now;
  }
  const caster=actorAt(next,owner),profile=P.resolve(source,spell.id,{slotLevel:level,metamagic:request.metamagic,ability:grant?.ability}),dc=grant?.dc??source.spellcasting?.dc??8+Math.floor((source.abilities[grant?.ability??'int']-10)/2)+Math.ceil(source.level/4)+1;
  const events=[],moves=[];
  if(!repeat&&next.lastSpell.events?.[0]?.blocked)return next;
  const damage=(id,packets,saved=false)=>{const result=B.resolveTurnDamage(next,id,packets,{sourceActor:caster,magical:true,spell:true,now:request.now,random});B.copyDamageResult(actorAt(next,id),result);events.push({targetId:id,saved,damage:result.damage,damageBreakdown:result.damageBreakdown});};
  if(collision){const part=profile.damage[0],raw=rollSpec(part,random);for(const id of ids)damage(id,[{type:part.type,amount:raw,rolledDice:true}]);}
  else{
   for(let i=0;i<ids.length;i++){
    const id=ids[i],target=actorAt(next,id),saved=rule.save&&!request.willingTargets.includes(id)&&B.savingThrow(target,rule.save,dc,{magical:true,random}).success;
    const Z=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones,warded=!saved&&Z?.teleportChecks(next,id,positions[i],points[i],world,request.now).some(check=>!check.save||!B.savingThrow(target,check.save,check.dc,{magical:true,random}).success);
    if(saved||warded||id!==owner&&!T.acceptsSpell(target,profile.slotLevel)){events.push({targetId:id,saved:!!saved,blocked:!saved});continue;}
    const to=copy(points[i]);if(id!=='player')target.mapParticipant.position=to;delete target.webRestraint;
    moves.push({id,from:copy(positions[i]),to,kind:'teleport'});events.push({targetId:id,saved:false,moved:true});
   }
   if(rule.burstFt){const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial,G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea,rolls=profile.damage.map(part=>({type:part.type,amount:rollSpec(part,random),rolledDice:true}));for(const id of ['player',...Object.keys(state.actors)]){const at=W.position(state,id,world),a=actorAt(next,id);if(ids.includes(id)||!at||!a?.hp||!T.acceptsSpell(a,profile.slotLevel)||G.distance(world.point(from),world.point(at))>rule.burstFt*.3048+1e-7||world.canAffect(from,at)!==true)continue;const saved=B.savingThrow(a,rule.burstSave,dc,{magical:true,random}).success;damage(id,rolls.map(p=>({...p,amount:Math.floor(p.amount*T.saveDamage(a,{ability:rule.burstSave,halfOnSuccess:true,success:saved,magical:true}))})),saved);}}
  }
  next.lastSpell={...(!repeat?next.lastSpell:{}),id:request.id,spellId:spell.id,manual:false,events,moves,castingTime:repeat?'1 bonus action':spell.casting_time,followup:repeat,scene:{kind:'teleport',collision}};
  syncWarlockEffects(next,request.now);if(!B.validState(next))fail('DND_SPELL_INVALID');return next;
 }
 function escapeSpellStatus(state,{actorId,targetId,spellId,now,confirmed},{world,random=Math.random}={}){
  const a=actorAt(state,actorId),target=actorAt(state,targetId),e=target?.warlockEffects?.[spellId],t=state.creatureTurns;
  if(!B.validState(state)||!confirmed||!heldConcentration(a)||!(e?.escapeAbility||e?.escapeSkill||e?.escapeSave)||!Number.isFinite(now)||e.expires<=now||t&&(!t.active||t.order[t.at]!==actorId||t.actionsUsed?.includes(actorId)||!B.turnChoiceAllowed(state,actorId,'action')))fail('DND_SPELL_UNAVAILABLE');
  if(actorId!==targetId){if(e.escapeSelfOnly)fail('DND_SPELL_TARGET');const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial,G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea,from=world&&W.position(state,actorId,world),to=world&&W.position(state,targetId,world);if(!from||!to||G.distance(world.point(from),world.point(to))>5*.3048+1e-7||world.canAffect(from,to)!==true)fail('DND_SPELL_TARGET');}
  const next=copy(state);taskSpend(next,actorId,now);const actor=actorAt(next,actorId),victim=actorAt(next,targetId),check=e.escapeSave?B.savingThrow(actor,e.escapeSave,e.dc,{magical:true,random}):S.valid(actor)?S.testD20(actor,e.escapeSkill?'skill':'ability',e.escapeSkill??e.escapeAbility,{dc:e.dc,random}):{success:B.rollDie(20,random)+(e.escapeSkill?D.monsters[actor.bestiaryId]?.proficiencies?.['skill-'+e.escapeSkill]??Math.floor((actor.abilities.int-10)/2):Math.floor((actor.abilities[e.escapeAbility]-10)/2))>=e.dc};
  if(check.success){removeWarlockEffect(victim,spellId);const source=actorAt(next,e.owner);if(e.concentrating&&source?.spellcasting?.concentration?.actionId===e.actionId){if(e.escapeKeepsConcentration)source.spellcasting.concentration.targets=source.spellcasting.concentration.targets.filter(id=>id!==targetId);else source.spellcasting.concentration=null;}}
  next.revision++;next.lastSpellEscape={targetId,spellId,success:check.success,revision:next.revision};return next;
 }
 function scenePoint(state,id,world){
  const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial;
  const prop=propAt(state,id);if(actorAt(state,id)?.arcanaIsolated)return null;return prop?(planeOf(state,id)===(state.player.scenePlane??'material')?prop.point:null):W.position(state,id,world);
 }
 function sceneDistance(world,a,b){
  const G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea;
  return a&&b?G.distance(world.point(a),world.point(b))/.3048:Infinity;
 }
 const speciesKey=value=>typeof value==='string'?value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/[\s_]+/g,'-'):'';
 function surveyBearing(from,to){const dx=to.x-from.x,dz=to.z-from.z,angle=(Math.atan2(dx,-dz)*180/Math.PI+360)%360;return {bearing:Math.hypot(dx,dz)>1e-7?Math.round(angle/45)%8:null,floorDelta:to.floor-from.floor};}
 function surveyResults(state,{actorId='player',now,spellId=null,targetId=null,species=null,metamagic=null}={},world){
  const caster=actorAt(state,actorId),c=caster?.spellcasting?.concentration,id=spellId??c?.spellId,rule=D.spells[id]?.survey;
  if(!world||!rule||!Number.isFinite(now)||!heldConcentration(caster))fail('DND_SCENE_SURVEY');
  if(!rule.instant&&rule.kind!=='identify'&&(c?.spellId!==id||!Number.isFinite(c.expires)||c.expires<=now||c.survey?.starts>now))fail('DND_SCENE_SURVEY');
  const from=scenePoint(state,actorId,world),distance=to=>sceneDistance(world,from,to);
  if(!from)fail('DND_SCENE_SURVEY');
  const blocked=(to,type)=>{const barriers=world.senseBarriers?.(from,to)||[];if(type==='lead')return barriers.some(b=>b.material==='lead'&&b.inches>0);if(type==='running-water')return world.crossesRunningWater?.(from,to,10)===true;return senseBlocked(barriers);};
  const candidates=[['player',state.player],...Object.entries(state.actors)],rows=[];
  const reachable=(to,limit,barrier)=>distance(to)<=limit+1e-8&&!blocked(to,barrier);
  if(rule.kind==='nature'){
   const key=speciesKey(species);if(!key||key.length>80)fail('DND_SCENE_SURVEY');
   const entries=candidates.filter(([,a])=>a.hp>0&&rule.types.includes(a.creatureType??D.monsters[a.bestiaryId]?.type)&&!a.warlockEffects?.nondetection).map(([id,a])=>({point:scenePoint(state,id,world),species:a.bestiaryId??a.species}));
   for(const e of state.sceneMagic||[])if(e.targetId==='prop'&&e.mundane&&e.object?.plantSpecies&&(e.expires==null||e.expires>now))entries.push({point:e.point,species:e.object.plantSpecies});
   const extra=world.surveyNature?.()??[];if(!Array.isArray(extra))fail('DND_SCENE_SURVEY');for(const e of extra)if(e&&rule.types.includes(e.type))entries.push(e);
   const nearest=entries.filter(e=>e.point&&speciesKey(e.species)===key).map(e=>({point:e.point,distanceFt:distance(e.point)})).filter(e=>Number.isFinite(e.distanceFt)&&e.distanceFt<=rule.rangeFt+1e-8).sort((a,b)=>a.distanceFt-b.distanceFt)[0];
   return nearest?[{...surveyBearing(from,nearest.point),distanceFt:nearest.distanceFt}]:[];
  }
  if(rule.kind==='traps'){
   if(caster.conditions?.includes('blinded'))return [];
   const Z=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones;
   const reach=spellReach(caster,id,metamagic)??rule.rangeFt,entries=Z?.traps(state,now)??[];
   for(const e of state.sceneMagic||[])if(e.targetId==='prop'&&e.mundane&&e.object?.trapDanger&&e.object.trapArmed===true&&(e.expires==null||e.expires>now))entries.push({point:e.point,danger:e.object.trapDanger});
   const extra=world.surveyTraps?.()??[];if(!Array.isArray(extra))fail('DND_SCENE_SURVEY');for(const e of extra)if(e?.armed===true)entries.push(e);
   const dangers=new Set();for(const e of entries)if(e.point&&typeof e.danger==='string'&&e.danger.trim()&&e.danger.length<=80&&distance(e.point)<=reach+1e-8&&world.canSee(from,e.point)===true&&!Z?.obscures(state,from,e.point,world,caster,now))dangers.add(e.danger);
   return [...dangers].sort().map(danger=>({danger}));
  }
  if(rule.kind==='locate'){
   const sought=c.survey?.targetId,prop=propAt(state,sought),target=actorAt(state,sought),to=scenePoint(state,sought,world);
   if(!to||rule.target==='prop'&&!prop||rule.target==='creature'&&(!target||!target.hp)||divinationBlocked(state,sought,now,world)||Object.values(target?.warlockEffects||{}).some(e=>e.original&&e.beast)||!reachable(to,rule.rangeFt,rule.blockedBy))return [];
   return [{targetId:sought,...surveyBearing(from,to)}];
  }
  if(rule.kind==='identify'){
   const to=scenePoint(state,targetId,world);if(!to||distance(to)>rule.rangeFt+1e-8||world.canAffect(from,to)!==true)fail('DND_SCENE_SURVEY');
   return sceneEffects(state,now).filter(x=>x.targetId===targetId&&(!x.expires||x.expires>now)&&!divinationBlocked(state,targetId,now,world)).map(x=>({targetId,spellId:x.name,school:x.school,level:x.level}));
  }
  for(const [targetId,a]of candidates){const to=scenePoint(state,targetId,world);if(!to||!a.hp||!reachable(to,rule.rangeFt)||divinationBlocked(state,targetId,now,world))continue;
   const type=perceivedType(state,targetId,now)??(S.valid(a)?'humanoid':null);
   if(rule.kind==='creature-types'&&rule.types.includes(type))rows.push({targetId,type});
   if(rule.kind==='afflictions'){const afflictions=[];if(a.conditions?.includes('poisoned')||a.poisonerEffect||a.chainVenom)afflictions.push('poison');if(a.abolethDisease||a.mucousCloud)afflictions.push('disease');if(type==='beast'&&a.actions?.some(x=>x.damage?.some(p=>p.type==='poison')))afflictions.push('venom');if(afflictions.length)rows.push({targetId,afflictions});}
  }
  if(rule.kind==='creature-types')for(const e of projections(state,now)){const id=e.projection.auraTarget,type=e.projection.auraType,to=propAt(state,id)?.point;if(to&&rule.types.includes(type)&&!divinationBlocked(state,id,now,world)&&reachable(to,rule.rangeFt))rows.push({targetId:id,type});}
  return rows;
 }
 function sceneSurvey(state,{actorId='player',now}={},world){return surveyResults(state,{actorId,now},world);}
 function castSceneSurvey(state,request,{world,random}){
  const {actorId,spellId,targetId,now}=request,spell=spellDefinition(spellId,request),rule=spell.survey,caster=actorAt(state,actorId);
  if(!world||!heldConcentration(caster))fail('DND_SCENE_SURVEY');
  if(rule.kind==='locate'){
   const target=rule.target==='prop'?propAt(state,targetId):actorAt(state,targetId);
   if(!target||request.familiar!==true||targetId===actorId)fail('DND_SCENE_TARGET');
  }
  if(rule.kind==='identify'||rule.instant)surveyResults(state,{actorId,now,spellId,targetId,species:request.species,metamagic:request.metamagic},world);
  const n=cast(state,{...request,sceneTargets:true,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{dm:true,scene:true,random});
  if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  const a=actorAt(n,actorId),c=a.spellcasting?.concentration,profile=P.resolve(caster,spellId,{slotLevel:request.slotLevel,metamagic:request.metamagic});
  const start=now+(request.ritual?10+(spell.automatic_long_cast??.1):spell.automatic_long_cast??0);
  if(c?.spellId===spellId){c.expires=start+profile.duration.minutes;c.survey={starts:start,...(rule.kind==='locate'?{targetId}:{})};}
  n.lastSpell.manual=false;n.lastSpell.scene={kind:'survey',spellId,...(rule.kind==='identify'||rule.instant?{rows:surveyResults(n,{actorId,now:start,spellId,targetId,species:request.species,metamagic:request.metamagic},world)}:{})};
  return n;
 }
 function connectionActive(state,actorId,spellId,now){
  const a=actorAt(state,actorId),entry=a?.warlockEffects?.[spellId],rule=D.spells[spellId]?.connection;
  if(!entry||!rule||!Number.isFinite(now)||!Number.isFinite(entry.expires)||entry.starts>now||entry.expires<=now)return null;
  if(entry.concentrating){const owner=actorAt(state,entry.owner);if(!heldConcentration(owner)||owner.spellcasting?.concentration?.actionId!==entry.actionId)return null;}
  return entry;
 }
 function castSceneConnection(state,request,{world,random}){
  const {actorId,spellId,now}=request,spell=spellDefinition(spellId,request),rule=spell.connection,caster=actorAt(state,actorId);
  if(!world||!heldConcentration(caster))fail('DND_SCENE_TARGET');
  const ids=rule.mode==='self'?[actorId]:rule.mode==='group'?request.connectionTargets:[request.targetId];
  if(!Array.isArray(ids)||!ids.length||ids.length>(rule.count||1)||new Set(ids).size!==ids.length)fail('DND_SCENE_TARGET');
  const from=scenePoint(state,actorId,world),willing=request.willingTargets||[];
  for(const id of ids){const a=actorAt(state,id),to=scenePoint(state,id,world);
   if(!a?.hp||rule.paired&&id===actorId||!rule.unlimited&&(!from||!to||rule.mode!=='self'&&(sceneDistance(world,from,to)>(rule.rangeFt??spellReach(caster,spellId,request.metamagic)??5)+1e-8||world.canAffect(from,to)!==true))||rule.unlimited&&request.samePlane!==true||rule.familiar&&request.familiar!==true||rule.visible&&(!world.canSee(from,to)||caster.conditions?.includes('blinded')||B.invisible(a))||rule.creatureType&&a.creatureType!==rule.creatureType||rule.minIntelligence&&a.abilities.int<rule.minIntelligence||rule.maxIntelligence&&a.abilities.int>rule.maxIntelligence||(rule.willing||rule.telepathy)&&id!==actorId&&!willing.includes(id))fail('DND_SCENE_TARGET');
  }
  const n=cast(state,{...request,sceneTargets:true,targets:ids,manual:true,outcomes:ids.map(targetId=>({targetId}))},{dm:true,scene:true,random});
  if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  const a=actorAt(n,actorId),c=a.spellcasting?.concentration,profile=P.resolve(caster,spellId,{slotLevel:request.slotLevel,metamagic:request.metamagic}),start=now+(request.ritual?10.1:0);
  const accepted=ids.filter(id=>!n.lastSpell.events.find(x=>x.targetId===id)?.blocked);
  const recipients=rule.borrow?[actorId]:rule.paired&&accepted.length?[actorId,...accepted]:accepted;
  if(c?.spellId===spellId){c.expires=start+profile.duration.minutes;c.targets=[...new Set([...accepted,...recipients])];if(rule.borrow&&accepted.length)c.borrowTarget=accepted[0];if(!accepted.length)a.spellcasting.concentration=null;}
  for(const id of recipients){if(!accepted.length)break;const target=actorAt(n,id);target.warlockEffects={...target.warlockEffects,[spellId]:{owner:actorId,actionId:request.id,level:profile.slotLevel,starts:start,expires:start+profile.duration.minutes,concentrating:profile.duration.concentration,...(rule.telepathy?{members:[...new Set(rule.paired?[actorId,...accepted]:accepted)]}:{}),...(rule.borrow?{borrowTarget:accepted[0]}:{})}};}
  n.lastSpell.manual=false;n.lastSpell.scene={kind:'connection',spellId,targets:accepted};
  syncWarlockEffects(n,now);if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function linkedSight(state,entry,world){
  if(!world)return false;
  const source=actorAt(state,entry.owner),id=entry.members.find(x=>x!==entry.owner),target=actorAt(state,id),from=scenePoint(state,entry.owner,world),to=scenePoint(state,id,world);
  return !!source?.hp&&!!target?.hp&&!!from&&!!to&&!source.conditions?.includes('blinded')&&!B.invisible(target)&&world.canSee(from,to)===true;
 }
 function beastBondAdvantage(state,actorId,targetId,now,world){
  const e=connectionActive(state,actorId,'beast-bond',now);
  if(!e||e.owner===actorId||!linkedSight(state,e,world))return false;
  const a=scenePoint(state,e.owner,world),b=scenePoint(state,targetId,world);return sceneDistance(world,a,b)<=5+1e-8;
 }
 function endSeparatedTelepathy(state,{revision,actorId='player',targetId,now,confirmed}={}){
  const a=connectionActive(state,actorId,'telepathy',now),b=connectionActive(state,targetId,'telepathy',now);
  if(!B.validState(state)||revision!==state.revision||confirmed!==true||!a||!b||a.actionId!==b.actionId||!a.members.includes(targetId)||actorId===targetId)fail('DND_SCENE_TARGET');
  const n=copy(state);for(const id of a.members){const target=actorAt(n,id);if(target?.warlockEffects?.telepathy?.actionId===a.actionId)removeWarlockEffect(target,'telepathy');}n.revision++;return n;
 }
 function communication(state,{speakerId,listenerId,language,mode='speech',now,touch=false,heard=false,samePlane=false,world=null}={}){
  const speaker=actorAt(state,speakerId),listener=actorAt(state,listenerId);if(!speaker?.hp||!listener?.hp||!Number.isFinite(now)||speaker.conditions?.includes('unconscious')||listener.conditions?.includes('unconscious'))return false;
  if(speaker.warlockEffects?.['contact-other-plane']||listener.warlockEffects?.['contact-other-plane'])return false;
  if(mode==='telepathy')return samePlane&&['telepathic-bond','telepathy','beast-bond'].some(id=>{
   const a=connectionActive(state,speakerId,id,now),b=connectionActive(state,listenerId,id,now);return !!a&&!!b&&a.actionId===b.actionId&&a.members.includes(listenerId)&&(!D.spells[id].connection.visible||linkedSight(state,a,world));
  });
  if(mode==='speech'&&heard&&world&&(speaker.creatureType==='plant'&&connectionActive(state,listenerId,'speak-with-plants',now)||listener.creatureType==='plant'&&connectionActive(state,speakerId,'speak-with-plants',now))&&sceneDistance(world,scenePoint(state,speakerId,world),scenePoint(state,listenerId,world))<=30+1e-8&&!listener.conditions?.includes('deafened'))return true;
  const understands=connectionActive(state,listenerId,'comprehend-languages',now),tongues=connectionActive(state,listenerId,'tongues',now),speaks=connectionActive(state,speakerId,'tongues',now);
  if(mode==='writing')return touch&&!!understands||Array.isArray(listener.languages)&&listener.languages.includes(language);
  if(mode!=='speech'||!heard||listener.conditions?.includes('deafened')||Object.values(speaker.warlockEffects||{}).some(e=>e.silenced)||Object.values(listener.warlockEffects||{}).some(e=>e.silenced))return false;
  return !!understands||!!tongues||!!speaks&&(listener.languages?.length>0)||!!listener.languages?.includes(language);
 }
 function connectionAction(state,{actorId='player',spellId,targetId,now,enable=true,revision}={}, {world,random=Math.random}={}){
  const entry=connectionActive(state,actorId,spellId,now),rule=D.spells[spellId]?.connection,actor=actorAt(state,actorId),t=state.creatureTurns;
  if(!entry||!rule||!B.validState(state)||revision!==state.revision||!heldConcentration(actor))fail('DND_SPELL_UNAVAILABLE');
  if(rule.heal){
   if(!world)fail('DND_SPELL_UNAVAILABLE');
   const target=actorAt(state,targetId),from=scenePoint(state,actorId,world),to=scenePoint(state,targetId,world);
   if(!world||!target||target.creatureTraitState?.dead||target.deathSaves?.failures>=3||!T.mayHeal(target)||sceneDistance(world,from,to)>rule.heal.radiusFt+1e-8||world.canAffect(from,to)!==true||t&&!B.bonusActionAvailable(state,actorId)||!t&&now<(entry.lastUsedAt??-Infinity)+.1-1e-8)fail('DND_SPELL_UNAVAILABLE');
   const n=copy(state),a=actorAt(n,actorId),v=actorAt(n,targetId),amount=Math.min(v.maxHp-v.hp,rollSpec(P.connectionHealing(actor,spellId,{slotLevel:entry.level}),random));v.hp+=amount;if(v.hp>0&&v.deathSaves)v.deathSaves={successes:0,failures:0};a.warlockEffects[spellId].lastUsedAt=now;if(n.creatureTurns)n.creatureTurns.bonusActionsUsed=[...(n.creatureTurns.bonusActionsUsed||[]),actorId];n.revision++;n.actionSequence++;n.lastConnection={spellId,targetId,healing:amount};return n;
  }
  if(rule.borrow){const target=actorAt(state,entry.borrowTarget);if(typeof enable!=='boolean'||enable&&!target?.hp||enable&&t&&(!t.active||t.order[t.at]!==actorId||t.actionsUsed?.includes(actorId)))fail('DND_SPELL_UNAVAILABLE');const n=copy(state),a=actorAt(n,actorId);a.warlockEffects[spellId].borrowing=!!enable;if(enable&&n.creatureTurns)n.creatureTurns.actionsUsed=[...(n.creatureTurns.actionsUsed||[]),actorId];n.revision++;n.lastConnection={spellId,targetId:entry.borrowTarget,borrowing:!!enable};return n;}
  fail('DND_SPELL_UNAVAILABLE');
 }
 function transformOptions(actor,spellId,{repeat=false}={}){
  if(repeat&&actor?.warlockEffects?.[spellId]?.original){const original=actor.warlockEffects[spellId].original;actor={...actor,...Object.fromEntries(Object.entries(original).filter(([,v])=>v!==null))};}
  const rule=D.spells[spellId]?.transform;if(!rule||!actor?.hp)return [];
  const limit=rule.maxCr??(rule.maxByTarget?(actor.classId?actor.level:D.monsters[actor.bestiaryId]?.cr):Infinity),sizes=['tiny','small','medium','large','huge','gargantuan'];
  if(rule.sourceForms){const source=rule.sourceForms[actor.bestiaryId];return source&&D.monsters[source.form]?[source.form]:[];}
  if(!Number.isFinite(limit))return [];
  return Object.values(D.monsters).filter(m=>m.cr<=limit&&(!rule.types||rule.types.includes(m.type))&&!rule.excludeTypes?.includes(m.type)&&(!rule.maxSize||sizes.indexOf(m.size.toLowerCase())<=sizes.indexOf(rule.maxSize))&&(!actor.classId||m.actions?.some(x=>Number.isFinite(x.attack_bonus)&&/^\d+d\d+([+-]\d+)?$/.test(x.damage?.[0]?.dice)))).map(m=>m.id);
 }
 function transformPlan(state,request,world,{repeat=false}={}){
  const spell=D.spells[request.spellId],rule=spell?.transform,owner=actorAt(state,request.actorId),units=request.forms;
  if(!rule||!world||!heldConcentration(owner)||!Array.isArray(units)||!units.length||units.length>rule.count||new Set(units.map(u=>u?.id)).size!==units.length||rule.self&&(units.length!==1||units[0].id!==request.actorId))fail('DND_INVOCATION_FORM');
  const from=scenePoint(state,request.actorId,world),reach=spellReach(owner,spell.id,request.metamagic),sourceCounts={};let sourceType=null;
  for(const u of units){const target=actorAt(state,u?.id),at=scenePoint(state,u?.id,world),existing=Object.entries(target?.warlockEffects||{}).find(([,v])=>v.original&&v.beast);
   const original=repeat&&existing?{...target,...Object.fromEntries(Object.entries(existing[1].original).filter(([,v])=>v!==null))}:target;
   if(!target?.hp||!at||!from||u.bodyFits!==true||!transformOptions(original,spell.id).includes(u.form)||existing&&(!repeat||existing[0]!==spell.id||existing[1].owner!==request.actorId)||repeat&&!existing||!repeat&&rule.save&&T.get?.(target,'shapechanger')||rule.willing&&u.willing!==true||rule.seen&&u.seen!==true||!rule.self&&(sceneDistance(world,from,at)>reach+1e-8||world.canAffect(from,at)!==true||world.canSee(from,at)!==true))fail('DND_INVOCATION_FORM');
   if(rule.sourceForms){const species=original.bestiaryId,source=rule.sourceForms[species];if(sourceType&&sourceType!==species||!source)fail('DND_INVOCATION_FORM');sourceType=species;sourceCounts[species]=(sourceCounts[species]||0)+1;if(sourceCounts[species]>source.count)fail('DND_INVOCATION_FORM');}
  }
  return {spell,rule,owner,units};
 }
 function castSceneTransform(state,request,{world,random,repeat=false}){
  const {spell,rule,owner,units}=transformPlan(state,request,world,{repeat}),{actorId,now}=request,grant=grants(owner).find(g=>g.id===spell.id&&g.origin===request.origin),profile=P.resolve(owner,spell.id,{slotLevel:request.slotLevel,metamagic:request.metamagic,ability:grant?.ability}),dc=grant?.dc??8+profile.modifier+Math.ceil(owner.level/4)+1;
  if(!Number.isFinite(now)||!B.validState(state)||request.revision!==state.revision||request.targetConfirmed!==true||!grant)fail('DND_INVOCATION_FORM');
  let n;
  if(repeat){const concentration=owner.spellcasting?.concentration,t=state.creatureTurns;if(!rule.repeat||concentration?.spellId!==spell.id||concentration.expires<=now||t&&(!t.active||t.order[t.at]!==actorId||t.actionsUsed?.includes(actorId))||!t&&now<(concentration.lastTransformAt??-Infinity)+.1-1e-8)fail('DND_SPELL_UNAVAILABLE');n=copy(state);actorAt(n,actorId).spellcasting.concentration.lastTransformAt=now;if(n.creatureTurns)n.creatureTurns.actionsUsed=[...(n.creatureTurns.actionsUsed||[]),actorId];n.revision++;n.actionSequence++;}
  else {n=cast(state,{...request,sceneTargets:true,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{dm:true,scene:true,random});if(n.lastSpell.delayed||n.lastSpell.countered)return n;}
  const caster=actorAt(n,actorId),concentration=caster.spellcasting?.concentration,events=[],accepted=[];
  for(const u of units){const target=actorAt(n,u.id),blocked=!T.acceptsSpell(target,profile.slotLevel),saved=!repeat&&!blocked&&rule.save&&u.willing!==true&&B.savingThrow(target,rule.save,dc,{magical:true,random}).success;if(blocked||saved){events.push({targetId:u.id,blocked:!!blocked,saved:!!saved});continue;}
   const prior=repeat?target.warlockEffects[spell.id]:null,previousHp=target.hp;removeWarlockEffect(target,spell.id);
   const effect={owner:actorId,actionId:repeat?prior.actionId:request.id,level:profile.slotLevel,expires:repeat?prior.expires:now+profile.duration.minutes,concentrating:true,...(rule.permanentOnFullDuration?{permanentOnFullDuration:true}:{}),...(rule.retainsMind?{retainsMind:true}:{}),...(rule.allowsSpellcasting?{allowsSpellcasting:true}:{}),...(rule.temporaryPool?{temporaryPool:true}:{})};
   if(rule.sourceForms&&target.mapParticipant){effect.originalRelation=target.mapParticipant.relation;target.mapParticipant.relation='ally';}
   takeBeastForm(target,u.form,effect);if(repeat&&rule.retainsMind&&!rule.willing)target.hp=Math.min(previousHp,target.maxHp);(target.warlockEffects||(target.warlockEffects={}))[spell.id]=effect;accepted.push(u.id);events.push({targetId:u.id,applied:true,saved:false});
  }
  if(concentration?.spellId===spell.id){concentration.targets=repeat?[...new Set([...concentration.targets,...accepted])]:accepted;concentration.lastTransformAt=now;if(!concentration.targets.length)caster.spellcasting.concentration=null;}
  n.lastSpell={...(!repeat?n.lastSpell:{}),id:request.id,spellId:spell.id,manual:false,events,castingTime:'1 action',scene:{kind:'transform',targets:accepted}};if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function summonObjectPlan(state,actorId,units,rule,count,world,reach,now){
  if(!Array.isArray(units)||!units.length||new Set(units.map(u=>u.sourceId)).size!==units.length)fail('DND_INVOCATION_SUMMON');
  let spent=0;const points=[];
  for(const unit of units){const source=utilityObject(state,unit.sourceId,now),form=rule.objectForms?.[unit.species],size=source?.object?.sizeFt;
   if(!source?.mundane||source.utilityEffect||!form||!Number.isFinite(size)||size<=0||size>form.maxFt||source.object.animationSize!==form.size||source.object.carried===true||!summonPointValid(state,actorId,source.point,world,reach,points,false))fail('DND_INVOCATION_SUMMON');
   points.push(source.point);spent+=form.cost;
  }
  if(spent>count)fail('DND_INVOCATION_SUMMON');return spent;
 }
 function summonOptions(actor,spellId,slotLevel,group=0){
  const profile=P.resolve(actor,spellId,{slotLevel}),rule=profile.summoning;if(!rule)fail('DND_INVOCATION_SUMMON');
  const chosen=rule.groups?rule.groups[group]:{count:rule.count,maxCr:rule.maxCr};if(!chosen)fail('DND_INVOCATION_SUMMON');
  const forms=chosen.forms??(rule.forms?[...rule.forms,...(actor.features?.class?.choices?.pact==='chain'?rule.chainForms||[]:[])]:Object.values(D.monsters).filter(x=>rule.types?.includes(x.type)&&(!Number.isFinite(chosen.maxCr)||x.cr<=chosen.maxCr)).map(x=>x.id));
  return {...chosen,forms:forms.filter(id=>Object.hasOwn(D.monsters,id)&&(!Number.isFinite(chosen.maxCr)||D.monsters[id].cr<=chosen.maxCr)),rule:{...rule,renew:D.spells[spellId].summoning.renew===true?chosen.count:rule.renew}};
 }
 function summonPointValid(state,actorId,point,world,range,points=[],visible=true){
  const from=scenePoint(state,actorId,world),G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea;
  return !!from&&!!point&&Number.isSafeInteger(point.floor)&&point.floor>=0&&G.point(world.point(point))&&sceneDistance(world,from,point)<=range+1e-7&&sceneDistance(world,from,point)>=2.5-1e-7&&world.canOccupy?.(point)===true&&world.canAffect(from,point)===true&&(!visible||world.canSee(from,point)===true)&&points.every(p=>sceneDistance(world,p,point)>=2.5-1e-7)&&Object.entries(state.actors).every(([id,a])=>!a.hp||!a.mapParticipant||sceneDistance(world,a.mapParticipant.position,point)>=2.5-1e-7);
 }
 function vanishSummon(state,id,{restoreCorpse=false}={}){
  const a=actorAt(state,id),e=a?.summonedMagic;if(!a||!e)return false;
  if(e.sourceProp){const prop=copy(e.sourceProp);if(a.mapParticipant?.position)prop.point=copy(a.mapParticipant.position);state.sceneMagic=[...(state.sceneMagic||[]).filter(x=>x.id!==prop.id),prop];}
  if(restoreCorpse&&e.corpse){const pos=a.mapParticipant?.position,original=copy(e.corpse);original.hp=0;if(original.mapParticipant&&pos)original.mapParticipant.position=copy(pos);state.actors[id]=original;}
  else{a.hp=0;a.temporaryHp=0;delete a.mapParticipant;delete a.summonedMagic;delete a.raisedUndead;a.summonDismissed=true;}
  for(const owner of [state.player,...Object.values(state.actors)]){if(owner.mountedOn?.id===id)delete owner.mountedOn;if(owner.chainFamiliarId===id)delete owner.chainFamiliarId;}
  return true;
 }
 function familiarSpellSense(state,{targetId,now,revision,enable=true},{world}={}){
  const owner=state.player,a=actorAt(state,targetId),t=state.creatureTurns,K=typeof module==='object'&&module.exports?require('./fh-dnd-bestiary.js'):globalThis.FHDndBestiary;
  if(!B.validState(state)||revision!==state.revision||!Number.isFinite(now)||typeof enable!=='boolean'||!heldConcentration(owner)||!a?.hp||a.summonedMagic?.bond!=='familiar'||a.summonedMagic.owner!=='player'||!world||enable&&(sceneDistance(world,scenePoint(state,'player',world),scenePoint(state,targetId,world))>100+1e-7||t&&!K.ownActionAvailable(state,'player')))fail('DND_INVOCATION_FAMILIAR');
  const n=copy(state);
  if(enable){n.player.borrowedSenses={targetId,round:t?t.round:null,expires:now+.1,spellFamiliar:true};if(n.creatureTurns)n.creatureTurns.actionsUsed=[...(n.creatureTurns.actionsUsed||[]),'player'];}
  else if(n.player.borrowedSenses?.targetId===targetId&&n.player.borrowedSenses.spellFamiliar)delete n.player.borrowedSenses;
  n.revision++;return n;
 }
 function castSceneSummon(state,request,{world,random}){
  const {actorId,spellId,now}=request,caster=actorAt(state,actorId),spell=spellDefinition(spellId,request);
  if(!world||!heldConcentration(caster)||!Number.isFinite(now)||request.confirmedSummon!==true)fail('DND_INVOCATION_SUMMON');
  const grant=grants(caster).find(g=>g.id===spellId&&g.origin===request.origin),level=request.slotLevel??spell.level,profile=P.resolve(caster,spellId,{slotLevel:level,metamagic:request.metamagic,ability:grant?.ability}),{rule,count,forms}=summonOptions(caster,spellId,level,request.summonGroup??0);
  if(rule.randomGroup&&(!int(request.summonRoll,1,6)||Math.floor((request.summonRoll-1)/2)!==(request.summonGroup??0)))fail('DND_INVOCATION_SUMMON');
  const from=scenePoint(state,actorId,world),reach=profile.range.feet,mode=rule.mode,renew=request.renewSummons||[],units=request.summons||[],bodyIds=request.corpseIds||[];
  if(!grant||!from||!Number.isFinite(reach)||rule.nightOnly&&request.confirmedNight!==true||!Array.isArray(units)||units.some(x=>!x||typeof x.species!=='string')||!Array.isArray(bodyIds)||!Array.isArray(renew)||new Set(renew).size!==renew.length||new Set(bodyIds).size!==bodyIds.length)fail('DND_INVOCATION_SUMMON');
  const complete=now+(spell.automatic_long_cast||0)+(request.ritual?10:0),expires=profile.duration.minutes>0?complete+profile.duration.minutes:null;
  if(rule.onlyOne&&Object.values(state.actors).some(a=>a.hp>0&&a.summonedMagic?.owner===actorId&&a.summonedMagic?.bond===rule.bond))fail('DND_INVOCATION_SUMMON');
  if(mode==='objects'){if(renew.length||bodyIds.length)fail('DND_INVOCATION_SUMMON');summonObjectPlan(state,actorId,units,rule,count,world,reach,now);if(Object.values(state.actors).filter(a=>a.hp&&a.mapParticipant).length+units.length>64)fail('DND_PARTICIPANT_PLACEMENT');}
  else if(mode==='corpse'){
   if(renew.length){if(!rule.renew||renew.length>rule.renew||units.length||bodyIds.length||renew.some(id=>{const a=actorAt(state,id),e=a?.raisedUndead,to=scenePoint(state,id,world);return !a?.hp||e?.owner!==actorId||!e.controlled||e.expires<=complete||a.summonedMagic||!forms.includes(a.bestiaryId)||sceneDistance(world,from,to)>reach+1e-7||world.canAffect(from,to)!==true;}))fail('DND_UNDYING_RENEW');}
   else{
    if(!bodyIds.length||bodyIds.length>count||units.length!==bodyIds.length||bodyIds.some(id=>typeof id!=='string'))fail('DND_UNDYING_CORPSE');
    for(const [i,id] of bodyIds.entries()){
     const a=actorAt(state,id),bone=rule.bones&&id.startsWith('bones:')?(state.undeadBones||[]).find(x=>x.id===id.slice(6)):null,to=bone?.position??a?.mapParticipant?.position;
     if(!to||!forms.includes(units[i].species)||bone&&units[i].species!=='skeleton'||!bone&&(!a||a.hp!==0||corpseProtected(a,complete)||(a.corpseWardUntil??0)>complete||a.summonDismissed||a.summonedMagic||a.spellDefeatState==='disintegrated'||rule.types&&!rule.types.includes(a.creatureType)||!rule.sizes.includes(D.monsters[a.bestiaryId]?.size?.toLowerCase()))||sceneDistance(world,from,to)>reach+1e-7||world.canAffect(from,to)!==true||world.canOccupy?.(to)!==true)fail('DND_UNDYING_CORPSE');
    }
   }
  }else{
   if(renew.length||bodyIds.length||units.length!==count||units.some((unit,i)=>!forms.includes(unit.species)||!summonPointValid(state,actorId,unit.point,world,reach,units.slice(0,i).map(x=>x.point),mode!=='bond'))||rule.spiritTypes&&!rule.spiritTypes.includes(request.spiritType??rule.spiritTypes[0]))fail('DND_INVOCATION_SUMMON');
   const active=Object.values(state.actors).filter(a=>a.hp&&a.mapParticipant).length;if(active+units.length>64)fail('DND_PARTICIPANT_PLACEMENT');
  }
  const n=cast(state,{...request,sceneTargets:true,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{dm:true,scene:true,random});
  if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  const owner=actorAt(n,actorId),c=owner.spellcasting?.concentration,K=typeof module==='object'&&module.exports?require('./fh-dnd-bestiary.js'):globalThis.FHDndBestiary,Q=typeof module==='object'&&module.exports?require('./fh-dnd-participants.js'):globalThis.FHDndParticipants;
  if(c?.spellId===spellId&&profile.duration.concentration){c.expires=expires;c.targets=[actorId];}
  syncWarlockEffects(n,now);
  const created=[];
  if(rule.hpCost){const amount=rollSpec(P.parseDice(rule.hpCost),random),pool=B.absorbDamage(owner,amount);owner.hp=pool.hp;owner.temporaryHp=pool.temporaryHp;if(!owner.hp&&owner.spellcasting)owner.spellcasting.concentration=null;}
  if(renew.length){for(const id of renew)n.actors[id].raisedUndead.expires=complete+rule.controlMinutes;}
  else{
   if(rule.bond)for(const [id,a]of Object.entries(n.actors))if(a.summonedMagic?.owner===actorId&&a.summonedMagic.bond===rule.bond)vanishSummon(n,id);
   for(const [i,unit]of units.entries()){
    const body=mode==='corpse'?bodyIds[i]:null,corpse=body&&actorAt(n,body),bone=body?.startsWith('bones:')?(n.undeadBones||[]).find(x=>x.id===body.slice(6)):null;
    let id=corpse?body:null;if(!id){let k=1;while(Object.hasOwn(n.actors,'spell-summon-'+k))k++;id='spell-summon-'+k;}
    const sourceProp=mode==='objects'?utilityObject(n,unit.sourceId,now):null,at=corpse?.mapParticipant?.position??bone?.position??sourceProp?.point??unit.point;
    if(sourceProp)n.sceneMagic=n.sceneMagic.filter(x=>x.id!==sourceProp.id);
    if(corpse){n.actors[id]=K.instantiate(unit.species);n.actors[id].mapParticipant={version:1,instanceId:id,relation:'ally',position:copy(at)};if(n.creatureTurns&&!n.creatureTurns.order.includes(id))n.creatureTurns.order.push(id);}
    else{const placed=Q.place(n,{id,species:unit.species,relation:rule.relation??(rule.uncontrolled?'hostile':'ally'),position:at},world,{summoning:true});Object.assign(n,placed);}
    if(bone)n.undeadBones=n.undeadBones.filter(x=>x.id!==bone.id);
    const a=n.actors[id];
    const spirit=rule.spiritForms?.[unit.species];if(spirit){
     a.hp=a.maxHp=spirit.hp;a.armorClass=spirit.armorClass;
     const attack=spirit.attack,bonus=grant.attackBonus??caster.spellcasting?.attackBonus??(8+profile.modifier+Math.ceil(caster.level/4)+1-8);
     a.actions=[{id:'spirit-attack',originalName:'Spirit attack',attack_bonus:bonus,magical:attack.magical,spiritRangeFt:attack.rangeFt,damage:[{type:attack.type,dice:attack.formula},...attack.extra]}];
     if(spirit.attacks>1)a.actions.push({id:'spirit-multiattack',originalName:'Multiattack',multiattack_type:'actions',actions:[{action_name:'Spirit attack',count:spirit.attacks}],spiritRangeFt:attack.rangeFt});
     a.spellSpirit={spellId,slotLevel:profile.slotLevel,form:unit.species,owner:actorId,initiativeWithOwner:rule.initiativeWithOwner===true};
     if(n.creatureTurns&&rule.initiativeWithOwner){const t=n.creatureTurns,at=t.order.indexOf(actorId);t.order.splice(t.order.indexOf(id),1);t.order.splice(at+1,0,id);if(t.initiative){const row=t.initiative.find(x=>x.id===actorId);if(row)t.initiative.splice(at+1,0,{...row,id});}}
    }
    if(rule.spiritTypes)a.creatureType=request.spiritType??rule.spiritTypes[0];
    if(rule.minIntelligence)a.abilities.int=Math.max(a.abilities.int,rule.minIntelligence);
    if(mode==='corpse'){
     a.raisedUndead={owner:actorId,controlled:true,expires:rule.controlMinutes?complete+rule.controlMinutes:expires,order:null};
     if(rule.casterBonus){a.actions=a.actions.map(x=>({...x,...(Number.isFinite(x.attack_bonus)?{attack_bonus:x.attack_bonus+profile.modifier}:{}),damage:x.damage?.map((y,i)=>{if(i!==0||!Number.isFinite(x.attack_bonus))return y;const spec=P.parseDice(y.dice),flat=spec.flat+profile.modifier,dice=spec.terms.map(t=>t.count+'d'+t.sides).join('+');return {...y,dice:dice?dice+(flat>0?'+'+flat:flat<0?String(flat):''):String(Math.max(0,flat))};})}));}
    }
    if(rule.loss||rule.bond)a.summonedMagic={owner:actorId,actionId:request.id,spellId,expires,uncontrolled:rule.uncontrolled===true,loss:rule.loss??'vanish',concentrating:profile.duration.concentration,...(rule.attackNearest?{attackNearest:true}:{}),...(rule.controlSave?{controlSave:rule.controlSave,dc:grant.dc??8+profile.modifier+Math.ceil(caster.level/4),trueName:request.trueName===true,lingerMinutes:B.rollDie(rule.lingerRounds,random)*.1}:{}),...(rule.fadeMinutes?{fadeMinutes:rule.fadeMinutes,endsOnDamage:rule.endsOnDamage===true}:{}),...(rule.bond?{bond:rule.bond}:{}),...(sourceProp?{sourceProp:copy(sourceProp)}:{}),...(rule.negotiated?{negotiated:true}:{}),...(rule.loss==='corpse'?{corpse:copy(corpse)}:{})};
    if(rule.bond==='familiar'&&actorId==='player'&&caster.features?.class?.choices?.pact==='chain')owner.chainFamiliarId=id;
    created.push(id);
   }
  }
  if(c?.spellId===spellId&&profile.duration.concentration)c.targets=[actorId,...created];
  n.lastSpell.manual=false;n.lastSpell.scene={kind:'summon',spellId,created,renewed:[...renew],expires};
  if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 const omens=['good','bad','mixed','neutral'],natureTopics=['terrain','life','powerful-creatures','planes','structures'];
 function sceneWords(value,maxWords=Infinity){
  if(typeof value!=='string'||value.trim().length===0||value.length>2000||value.trim().split(/\s+/).length>maxWords)fail('DND_SCENE_MESSAGE');
  return value.trim();
 }
 function castSceneMessage(state,request,{world,random}){
  const {actorId,spellId,targetId,now}=request,spell=spellDefinition(spellId,request),rule=spell.message,caster=actorAt(state,actorId),target=actorAt(state,targetId);
  if(!heldConcentration(caster)||!target?.hp||actorId===targetId||rule.minIntelligence&&target.abilities.int<rule.minIntelligence||rule.familiar&&request.familiar!==true||!rule.distance&&typeof request.samePlane!=='boolean')fail('DND_SCENE_TARGET');
  const message=sceneWords(request.message,rule.maxWords);
  if(rule.distance){
   const from=world&&scenePoint(state,actorId,world),to=world&&scenePoint(state,targetId,world),reach=spellReach(caster,spellId,request.metamagic);
   if(!from||!to||sceneDistance(world,from,to)>reach+1e-8||target.conditions?.includes('silenced')||Object.values(target.warlockEffects||{}).some(e=>e.silenced))fail('DND_SCENE_TARGET');
   const direct=world.canAffect(from,to)===true,barriers=world.senseBarriers?.(from,to);
   if(!direct&&(request.familiar!==true||request.knownBeyond!==true||!Array.isArray(barriers)&&request.clearMessagePath!==true)||Array.isArray(barriers)&&barriers.some(({material,inches})=>material==='lead'&&inches>0||inches>=({stone:12,metal:1,wood:36}[material]??Infinity)))fail('DND_SCENE_TARGET');
  }
  const n=cast(state,{...request,sceneTargets:true,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{dm:true,scene:true,random});
  if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  const delivered=!rule.otherPlaneChance||request.samePlane||B.rollDie(20,random)>1;
  n.lastSpell.manual=false;n.lastSpell.scene={kind:'message',spellId,targetId,message,delivered,reply:null,answered:false};return n;
 }
 function castSceneConsult(state,request,{random}){
  const {actorId,spellId,now}=request,spell=spellDefinition(spellId,request),rule=spell.consult,caster=actorAt(state,actorId),questions=request.questions;
  if(!heldConcentration(caster)||!Array.isArray(questions)||!questions.length||questions.length>rule.count||rule.kind==='nature'&&(questions.length!==3||new Set(questions).size!==questions.length||questions.some(q=>!natureTopics.includes(q))||!['outdoors','underground','constructed'].includes(request.environment)))fail('DND_SCENE_CONSULT');
  const prompts=questions.map(q=>sceneWords(q));
  if(rule.kind==='legend'&&typeof request.legendary!=='boolean')fail('DND_SCENE_CONSULT');
  const n=cast(state,{...request,sceneTargets:true,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{dm:true,scene:true,random});
  if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  const a=actorAt(n,actorId),used=a.divinationUses?.[spellId]||0;
  let unreliable=false,failed=false,damage=0,answers=null;
  if(rule.repeatRisk){unreliable=used>0&&random()<Math.min(1,used*rule.repeatRisk);a.divinationUses={...a.divinationUses,[spellId]:Math.min(4,used+1)};}
  if(rule.save&&!B.savingThrow(a,rule.save.ability,rule.save.dc,{random,magical:true}).success){
   failed=true;const profile=P.resolve(a,spellId,{slotLevel:request.slotLevel}),packets=profile.damage.map(p=>({type:p.type,amount:rollSpec(p,random),rolledDice:true}));
   const result=B.resolveTurnDamage(n,actorId,packets,{magical:true,spell:true,now,random,sourceActor:a});B.copyDamageResult(a,result);damage=result.damage;
   removeWarlockEffect(a,spellId);const hadCondition=a.conditions?.includes('incapacitated')===true;
   a.conditions=[...new Set([...(a.conditions||[]),'incapacitated'])];
   (a.warlockEffects||(a.warlockEffects={}))[spellId]={owner:actorId,actionId:request.id,level:profile.slotLevel,expires:null,concentrating:false,condition:'incapacitated',hadCondition,cannotCast:true,cannotAttack:true};
   if(a.spellcasting)a.spellcasting.concentration=null;
  }
  if(failed||unreliable&&rule.noAnswerOnRisk||rule.kind==='nature'&&request.environment==='constructed'||rule.kind==='legend'&&!request.legendary)answers=[];
  else if(unreliable&&rule.kind==='omen')answers=[omens[B.rollDie(4,random)-1]];
  n.lastSpell.manual=false;n.lastSpell.scene={kind:'consult',spellId,questions:prompts,unreliable,failed,damage,answers,answered:answers!==null,...(rule.kind==='nature'?{radiusFt:request.environment==='underground'?rule.undergroundFt:rule.outdoorsFt}:{})};return n;
 }
 function answerScene(state,{revision,actionId,answers,shortPhrases=[]}={}){
  const last=state.lastSpell,scene=last?.scene,spell=D.spells[last?.spellId];
  if(!B.validState(state)||revision!==state.revision||last?.id!==actionId||!scene||scene.answered||!Array.isArray(answers))fail('DND_SCENE_ANSWER');
  const rule=spell?.consult;
  let values;
  if(scene.kind==='message'&&scene.delivered&&answers.length<=1)values=answers.map(a=>sceneWords(a,spell.message.maxWords));
  else if(scene.kind==='consult'&&rule&&answers.length===scene.questions.length){
   if(!Array.isArray(shortPhrases)||new Set(shortPhrases).size!==shortPhrases.length||shortPhrases.some(i=>!int(i,0,answers.length-1)))fail('DND_SCENE_ANSWER');
   values=answers.map((a,i)=>sceneWords(a,rule.kind==='word'&&!shortPhrases.includes(i)?1:Infinity));
   if(rule.kind==='omen'&&values.some(a=>!omens.includes(a)))fail('DND_SCENE_ANSWER');
  }else fail('DND_SCENE_ANSWER');
  const n=copy(state),out=n.lastSpell.scene;out.answered=true;if(scene.kind==='message')out.reply=values[0]??null;else out.answers=values;n.revision++;return n;
 }
 function deadForRevival(a){
  return !!a&&a.hp===0&&!a.summonDismissed&&!a.summonedMagic&&(!S.valid(a)||a.creatureTraitState?.dead===true||a.deathSaves?.failures>=3);
 }
 function corpseAge(a,now){
  const d=a?.deathClock;if(!d||!Number.isFinite(d.age)||!Number.isFinite(d.at)||now<d.at)return null;
  return d.age+Math.max(0,now-d.at-Math.max(0,Math.min(now,d.preservedUntil??d.at)-d.at));
 }
 function corpseProtected(a,now){return Number.isFinite(a?.deathClock?.preservedUntil)&&a.deathClock.preservedUntil>now;}
 const reincarnationForms=[['dragonborn',null],['dwarf','hill'],['dwarf','mountain'],['elf','high'],['elf','wood'],['gnome','forest'],['gnome','rock'],['half-elf',null],['half-orc',null],['halfling','lightfoot'],['halfling','stout'],['human',null],['tiefling',null]];
 function reincarnateBody(actor,form){
  const R=typeof module==='object'&&module.exports?require('./fh-dnd-races.js'):globalThis.FHDndRaces;
  if(!Number.isSafeInteger(form)||form<0||form>=reincarnationForms.length)fail('DND_REVIVAL_TARGET');
  const [speciesId,subraceId]=reincarnationForms[form],race=copy(R.options(speciesId,subraceId)),previous=actor.features?.race,oldScores=copy(actor.abilities);
  for(const key of S.ABILITIES)actor.abilities[key]=Math.max(1,Math.min(30,actor.abilities[key]-(previous?.bonuses?.[key]||0)+(race.bonuses[key]||0)));
  if(Number.isFinite(actor.level)){const hpChange=((race.hpPerLevel||0)-(previous?.hpPerLevel||0)+Math.floor((actor.abilities.con-10)/2)-Math.floor((oldScores.con-10)/2))*actor.level;actor.maxHp=Math.max(1,actor.maxHp+hpChange);actor.hp=actor.maxHp;}
  actor.speciesId=speciesId;actor.subraceId=subraceId;actor.size=race.size;actor.speedFt=race.speedFt;
  actor.resistances=[...new Set([...(actor.resistances||[]).filter(k=>!previous?.resistances?.includes(k)),...race.resistances])];
  actor.languages=[...new Set([...(actor.languages||[]),...race.languages])];actor.skillProficiencies=[...new Set([...(actor.skillProficiencies||[]).filter(k=>!previous?.skills?.includes(k)),...race.skills])];
  if(actor.spellcasting?.spells)actor.spellcasting.spells=actor.spellcasting.spells.map(g=>{const delta=Math.floor(((actor.abilities[g.ability]??10)-10)/2)-Math.floor(((oldScores[g.ability]??10)-10)/2);return {...g,...(Number.isFinite(g.dc)?{dc:g.dc+delta}:{}),...(Number.isFinite(g.attackBonus)?{attackBonus:g.attackBonus+delta}:{})};});
  actor.features={...actor.features,race};actor.reincarnation={speciesId,subraceId,race:copy(race)};return actor.reincarnation;
 }
 function castSceneRevive(state,request,{world,random}){
  const {actorId,targetId,spellId,now}=request,spell=spellDefinition(spellId,request),rule=spell.revival,caster=actorAt(state,actorId),target=actorAt(state,targetId);
  if(!world||!heldConcentration(caster)||!deadForRevival(target)||targetId===actorId||rule.reincarnate&&(target.creatureType??(target.classId?'humanoid':null))!=='humanoid')fail('DND_REVIVAL_TARGET');
  const complete=now+(spell.automatic_long_cast||0)+(request.ritual?10.1:0),from=scenePoint(state,actorId,world),to=scenePoint(state,targetId,world),reach=spellReach(caster,spellId,request.metamagic),missing=!to||target.spellDefeatState==='disintegrated';
  if(missing&&(!rule.bodyOptional||!summonPointValid(state,actorId,request.point,world,reach))||!missing&&(!from||sceneDistance(world,from,to)>reach+1e-8||world.canAffect(from,to)!==true))fail('DND_REVIVAL_TARGET');
  const initialAge=corpseAge(target,now)??request.deathAgeMinutes;
  if(!Number.isFinite(initialAge)||initialAge<0||initialAge>1e10)fail('DND_REVIVAL_AGE');
  const age=corpseAge(target,complete)??initialAge+(complete-now);
  if(!rule.preserve&&(!soulFree(state,targetId)||age>rule.ageMinutes||request.soulWilling!==true||request.soulFree!==true||request.oldAge===true&&!rule.reincarnate||rule.vitalParts&&request.vitalParts!==true||rule.excludeUndead&&target.creatureType==='undead'))fail('DND_REVIVAL_TARGET');
  if(rule.preserve&&missing)fail('DND_REVIVAL_TARGET');
  if(rule.reincarnate&&(!Number.isSafeInteger(request.raceForm)||request.raceForm<0||request.raceForm>=reincarnationForms.length))fail('DND_REVIVAL_TARGET');
  const n=cast(state,{...request,sceneTargets:true,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{dm:true,scene:true,random});
  if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  const a=actorAt(n,targetId),owner=actorAt(n,actorId);
  if(rule.preserve){a.deathClock={age,at:complete,preservedUntil:complete+14400};}
  else{
   for(const choice of rule.cleanse||[])cleanseCondition(a,choice,spell.level);
   if(a.creatureTraitState)a.creatureTraitState.dead=false;
   if(a.deathSaves)a.deathSaves={successes:0,failures:0};
   a.conditions=(a.conditions||[]).filter(c=>c!=='unconscious');
   delete a.deathClock;delete a.spellDefeatState;delete a.summonDismissed;delete a.raisedUndead;
   a.hp=rule.hp??a.maxHp;a.temporaryHp=0;if(rule.reincarnate)reincarnateBody(a,request.raceForm);
   if(rule.penalty)a.revivalPenalty=rule.penalty;
   if(rule.oldDeathCasterPenalty&&age>rule.oldDeathCasterPenalty)owner.resurrectionExhausted=true;
   if(missing)a.mapParticipant={version:1,instanceId:targetId,position:copy(request.point),relation:target.mapParticipant?.relation??'neutral'};
   if(n.creatureTurns&&targetId!=='player'&&!n.creatureTurns.order.includes(targetId))n.creatureTurns.order.push(targetId);
  }
  n.lastSpell.manual=false;n.lastSpell.scene={kind:'revive',targetId,spellId,preserved:!!rule.preserve,hp:a.hp,age};if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function influenceEntry(state,targetId,spellId,now){
  const a=actorAt(state,targetId),e=a?.warlockEffects?.[spellId],rule=D.spells[spellId]?.influence;
  if(!a?.hp||!e||!rule||Number.isFinite(e.expires)&&e.expires<=now)return null;
  if(e.concentrating){const owner=actorAt(state,e.owner);if(!heldConcentration(owner)||owner.spellcasting?.concentration?.actionId!==e.actionId)return null;}
  return e;
 }
 function castSceneInfluence(state,request,{world,random}){
  const {actorId,spellId,now}=request,spell=spellDefinition(spellId,request),rule=spell.influence,caster=actorAt(state,actorId),ids=request.influenceTargets??[request.targetId];
  if(!world||!heldConcentration(caster)||!Array.isArray(ids)||!ids.length||ids.length>rule.count||new Set(ids).size!==ids.length)fail('DND_INFLUENCE_TARGET');
  const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects,from=scenePoint(state,actorId,world),reach=spellReach(caster,spellId,request.metamagic);
  const command=rule.awaken?null:sceneWords(request.command);
  if(!rule.awaken&&request.safeCommand!==true||rule.awaken&&(typeof request.language!=='string'||!request.language.trim()||request.language.length>60))fail('DND_INFLUENCE_TARGET');
  for(const id of ids){
   const a=actorAt(state,id),to=scenePoint(state,id,world);
   if(!a?.hp||id===actorId||!to||sceneDistance(world,from,to)>reach+1e-8||world.canAffect(from,to)!==true||world.canSee(from,to)!==true||rule.types&&!rule.types.includes(a.creatureType)||rule.maxIntelligence&&a.abilities.int>rule.maxIntelligence||rule.maxSize&&!E.sizeAllowed({...a,size:a.size??D.monsters[a.bestiaryId]?.size},rule.maxSize)||rule.hearing&&(!request.understands?.includes(id)||a.conditions?.includes('deafened')||world.canHear&&world.canHear(from,to)!==true)||rule.binding&&request.inRangeThroughout!==true)fail('DND_INFLUENCE_TARGET');
  }
  const grant=grants(caster).find(g=>g.id===spellId&&g.origin===request.origin);if(!grant)fail('DND_SPELL_UNKNOWN');
  const profile=P.resolve(caster,spellId,{slotLevel:request.slotLevel,metamagic:request.metamagic,ability:grant.ability}),level=profile.slotLevel,complete=now+(spell.automatic_long_cast||0),dc=grant.dc??8+profile.modifier+Math.ceil(caster.level/4)+1;
  const n=cast(state,{...request,sceneTargets:true,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{dm:true,scene:true,random});
  if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  const owner=actorAt(n,actorId),c=owner.spellcasting?.concentration,accepted=[],events=[];
  for(const id of ids){
   const a=actorAt(n,id),blocked=!T.acceptsSpell(a,level)||(rule.condition||rule.charmImmune)&&!rule.awaken&&E.conditionImmune(a,rule.condition??'charmed',owner),saved=!blocked&&rule.save&&B.savingThrow(a,rule.save,dc,{magical:true,random,conditions:rule.condition?[rule.condition]:rule.charmImmune?['charmed']:[]}).success;
   events.push({targetId:id,blocked:!!blocked,saved:!!saved});if(blocked||saved)continue;
   if(rule.awaken){a.abilities.int=10;a.languages=[...new Set([...(a.languages||[]),request.language.trim()])];}
   const condition=rule.condition&&!E.conditionImmune(a,rule.condition,owner)?rule.condition:null;
   const expiry=rule.awaken?complete+43200:profile.duration.permanent?null:complete+profile.duration.minutes;
   removeWarlockEffect(a,spellId);
   const hadCondition=condition&&a.conditions?.includes(condition)===true;
   if(condition)a.conditions=[...new Set([...(a.conditions||[]),condition])];
   (a.warlockEffects||(a.warlockEffects={}))[spellId]={owner:actorId,actionId:request.id,level,expires:expiry,concentrating:profile.duration.concentration,command,...(condition?{condition,hadCondition}:{}),...(rule.endOnSourceDamage?{endOnSourceDamage:true}:{}),...(rule.geas?{lastViolation:null}:{})};
   if(rule.binding&&a.summonedMagic){a.summonedMagic.expires=expiry;a.summonedMagic.concentrating=false;a.summonedMagic.owner=actorId;a.summonedMagic.uncontrolled=false;}
   accepted.push(id);
  }
  if(c?.spellId===spellId){c.targets=accepted;if(!accepted.length)owner.spellcasting.concentration=null;}
  n.lastSpell.manual=false;n.lastSpell.events=events;n.lastSpell.scene={kind:'influence',spellId,targets:accepted};if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function influenceAction(state,{revision,targetId,spellId,now,kind,confirmed=false,actorId='player'},{random=Math.random}={}){
  const e=influenceEntry(state,targetId,spellId,now),rule=D.spells[spellId]?.influence;
  if(!B.validState(state)||revision!==state.revision||!Number.isFinite(now)||confirmed!==true||!e||e.owner!==actorId||kind==='violate'&&!rule.geas||kind==='complete'&&!rule.suggestion||kind==='dismiss'&&!rule.geas||!['violate','complete','dismiss'].includes(kind))fail('DND_INFLUENCE_TARGET');
  const n=copy(state),a=actorAt(n,targetId),entry=a.warlockEffects[spellId];let damage=0;
  if(kind==='violate'){
   if(Number.isFinite(entry.lastViolation)&&now-entry.lastViolation<1440)fail('DND_INFLUENCE_TARGET');
   const source=actorAt(n,actorId),profile=P.resolve(source,spellId,{slotLevel:entry.level}),packets=profile.damage.map(p=>({type:p.type,amount:rollSpec(p,random),rolledDice:true}));
   const r=B.resolveTurnDamage(n,targetId,packets,{sourceActor:source,spell:true,magical:true,now,random});B.copyDamageResult(a,r);damage=r.damage;if(a.warlockEffects?.[spellId])a.warlockEffects[spellId].lastViolation=now;
  }else {removeWarlockEffect(a,spellId);const c=actorAt(n,actorId).spellcasting?.concentration;if(c?.spellId===spellId){c.targets=c.targets.filter(id=>id!==targetId);if(!c.targets.length)actorAt(n,actorId).spellcasting.concentration=null;}if(kind==='dismiss'&&n.creatureTurns){if(!n.creatureTurns.active||n.creatureTurns.order[n.creatureTurns.at]!==actorId||n.creatureTurns.actionsUsed?.includes(actorId))fail('DND_SPELL_UNAVAILABLE');n.creatureTurns.actionsUsed=[...(n.creatureTurns.actionsUsed||[]),actorId];}}
  n.revision++;n.lastInfluence={spellId,targetId,kind,damage};return n;
 }
 function projectionActive(state,e,now){
  const p=e?.projection,owner=actorAt(state,p?.owner);if(p?.concealTarget&&!p.concealTarget.startsWith('prop:')&&actorAt(state,p.concealTarget)?.warlockEffects?.[e.name]?.actionId!==e.id)return false;if(!p||!D.spells[e.name]?.projection||!Number.isFinite(now)||e.expires!==null&&e.expires<=now||p.anchor&&!propAt(state,p.anchor))return false;
  return !p.concentrating||heldConcentration(owner)&&owner.spellcasting?.concentration?.actionId===p.actionId&&owner.spellcasting.concentration.spellId===e.name;
 }
 function projections(state,now,spellId=null){
  return (state.sceneMagic||[]).filter(e=>projectionActive(state,e,now)&&e.projection.starts<=now&&(!spellId||e.name===spellId));
 }
 function projectionPoint(state,e,world){return e.projection.followTarget?scenePoint(state,e.projection.followTarget,world):e.projection.anchor?propAt(state,e.projection.anchor)?.point:e.targetId==='prop'?e.point:scenePoint(state,e.targetId,world);}
 function scryModifier(rule,knowledge,connection){
  if(!Object.hasOwn(rule.knowledge||{},knowledge)||!Object.hasOwn(rule.connections||{},connection))fail('DND_PROJECTION_TARGET');
  return rule.knowledge[knowledge]+rule.connections[connection];
 }
 function projectionObserve(state,e,actorId,now,world){
  const p=e?.projection,rule=D.spells[e?.name]?.projection,from=p&&projectionPoint(state,e,world);
  if(!p||p.owner!==actorId||!rule?.borrow||!p.borrowing||!projectionActive(state,e,now)||p.starts>now||!from||!world)fail('DND_PROJECTION_TARGET');
  const visual=p.sense!=='hearing',audible=p.sense!=='sight',rows=[];
  const Z=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones;
  for(const id of ['player',...Object.keys(state.actors)]){
   const target=actorAt(state,id),to=scenePoint(state,id,world);if(!target?.hp||!to)continue;
   const distance=sceneDistance(world,from,to),seen=visual&&world.canSee(from,to)===true&&!B.invisible(target)&&!Z?.obscures(state,from,to,world,actorAt(state,actorId),now);
   const heard=audible&&(world.canHear?.(from,to)??(distance<=30+1e-8&&world.canAffect(from,to)===true))===true&&!target.conditions?.includes('silenced')&&!Object.values(target.warlockEffects||{}).some(x=>x.silenced);
   if(seen||heard)rows.push({targetId:id,seen:!!seen,heard:!!heard});
  }return rows;
 }
 function projectionCheckPoint(world,from,to,reach,{sight=false,remote=false}={}){
  if(!to||!Number.isFinite(to.x)||!Number.isFinite(to.z)||!Number.isSafeInteger(to.floor)||to.floor<0||!from||sceneDistance(world,from,to)>reach+1e-8||!remote&&world.canAffect(from,to)!==true||sight&&world.canSee(from,to)!==true)fail('DND_PROJECTION_TARGET');
 }
 function lightFormation(world,points,rule){
  if(!Array.isArray(points)||!points.length||points.length>rule.count||points.some((p,i)=>points.some((q,j)=>j!==i&&sceneDistance(world,p,q)<1e-7))||points.length>1&&points.some((p,i)=>!points.some((q,j)=>i!==j&&sceneDistance(world,p,q)<=rule.linkFt+1e-8)))fail('DND_PROJECTION_TARGET');
 }
 function castSceneProjection(state,request,{world,random}){
  const {actorId,spellId,now}=request,spell=spellDefinition(spellId,request),rule=spell.projection,caster=actorAt(state,actorId);
  if(!world||!heldConcentration(caster))fail('DND_PROJECTION_TARGET');
  const grant=grants(caster).find(g=>g.id===spellId&&g.origin===request.origin);if(!grant)fail('DND_SPELL_UNKNOWN');
  const profile=P.resolve(caster,spellId,{slotLevel:request.slotLevel,metamagic:request.metamagic,ability:grant.ability}),reach=profile.range.feet??Infinity,from=scenePoint(state,actorId,world),mode=rule.mode;
  const sense=rule.senses?(request.sense??rule.senses[0]):null;
  if(rule.senses&&!rule.senses.includes(sense)||rule.familiar&&(request.familiar!==true||request.samePlane!==true))fail('DND_PROJECTION_TARGET');
  const description=rule.sensor?null:rule.selfDescription?null:rule.senses?sceneWords(request.description,rule.maxWords):null;
  const trigger=rule.trigger?sceneWords(request.trigger):null;
  const alternate=rule.read?sceneWords(request.alternate):null,readers=request.readers??[];
  if(rule.read&&(!Array.isArray(readers)||new Set(readers).size!==readers.length||readers.some(id=>!actorAt(state,id))))fail('DND_PROJECTION_TARGET');
  if(rule.optionalRepeat&&typeof request.repeat!=='boolean'||mode==='creatures'&&request.bodyFits!==true||rule.sizeFt&&sense!=='sound'&&request.fits!==true)fail('DND_PROJECTION_TARGET');
  let targets=[],points=[],followTarget=null,saveModifier=0;
  const anchored=mode==='aura'||mode==='conceal',subject=anchored?actorAt(state,request.targetId):null,object=anchored?propAt(state,request.targetId):null;
  if(anchored){if(!subject&&!object||subject&&(!subject.hp||request.willingTargets?.includes(request.targetId)!==true&&request.targetId!==actorId))fail('DND_PROJECTION_TARGET');const to=scenePoint(state,request.targetId,world);projectionCheckPoint(world,from,to,reach);if(mode==='aura'&&(!['unchanged','mundane',...rule.auraSchools].includes(request.auraSchool)||request.auraType!==null&&!rule.auraTypes.includes(request.auraType)||request.auraSchool==='unchanged'&&!request.auraType))fail('DND_PROJECTION_TARGET');if(mode==='conceal'&&request.releaseCondition!==undefined&&request.releaseCondition!==null)sceneWords(request.releaseCondition);}
  if(rule.knownLocation&&request.knownLocation!==true)fail('DND_PROJECTION_TARGET');
  if(anchored){points=[scenePoint(state,request.targetId,world)];}
  else if(mode==='self'){points=[from];}
  else if(mode==='scry'){
   if(request.samePlane!==true)fail('DND_PROJECTION_TARGET');
   if(request.scryMode==='creature'){
    const target=actorAt(state,request.targetId);if(!target?.hp||request.targetId===actorId||!scenePoint(state,request.targetId,world)||(target.scryResistance?.[actorId]??0)>now)fail('DND_PROJECTION_TARGET');
    followTarget=request.targetId;saveModifier=scryModifier(rule,request.knowledge,request.connection);points=[scenePoint(state,followTarget,world)];
   }else if(request.scryMode==='location'&&request.knownLocation===true){points=[request.point];projectionCheckPoint(world,from,request.point,Infinity,{remote:true});}
   else fail('DND_PROJECTION_TARGET');
  }else if(mode==='creatures'){
   targets=request.projectionTargets;
   if(!Array.isArray(targets)||!targets.length||targets.length>rule.count||new Set(targets).size!==targets.length)fail('DND_PROJECTION_TARGET');
   for(const id of targets){if(!actorAt(state,id)?.hp)fail('DND_PROJECTION_TARGET');projectionCheckPoint(world,from,scenePoint(state,id,world),reach,{sight:true});}
  }else if(mode==='object'){
   const prop=propAt(state,request.targetId);if(!prop||!prop.mundane)fail('DND_PROJECTION_TARGET');
   projectionCheckPoint(world,from,prop.point,reach);points=[prop.point];
  }else if(mode==='lights'){
   points=request.points;lightFormation(world,points,rule);for(const p of points)projectionCheckPoint(world,from,p,reach);
  }else {points=[request.point];projectionCheckPoint(world,from,request.point,reach,{sight:profile.range.kind==='sight',remote:rule.remote});}
  const n=cast(state,{...request,sceneTargets:true,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{dm:true,scene:true,random});
  if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  const owner=actorAt(n,actorId),c=owner.spellcasting?.concentration,complete=now+(spell.automatic_long_cast||0)+(request.ritual?(spell.automatic_long_cast?10:10.1):0),expires=profile.duration.permanent?null:complete+profile.duration.minutes,dc=grant.dc??8+profile.modifier+Math.ceil(caster.level/4)+1;
  n.sceneMagic=(n.sceneMagic||[]).filter(e=>!e.projection||projectionActive(n,e,now)&&!(rule.single&&e.name===spellId&&e.projection.owner===actorId));
  const created=[],events=[],willing=request.willingTargets??[];
  let auraExpiry=expires;if(mode==='aura'){const holder=actorAt(n,request.targetId)??propAt(n,request.targetId),key=JSON.stringify([request.auraSchool,request.auraType]),prior=holder.auraCastHistory;const day=Math.floor(complete/1440),priorDay=Math.floor((prior?.at??-1440)/1440),same=prior?.key===key,streak=same&&prior.streak>=rule.permanentDays?prior.streak:same&&day===priorDay+1?prior.streak+1:same&&day===priorDay?prior.streak:1;holder.auraCastHistory={key,at:complete,streak};if(streak>=rule.permanentDays)auraExpiry=null;}
  if(anchored)n.sceneMagic=n.sceneMagic.filter(x=>!(x.name===spellId&&(x.projection?.auraTarget===request.targetId||x.projection?.concealTarget===request.targetId)));
  if(mode==='conceal'&&subject)applyStatus(n,request.targetId,spell,{kind:'status',conditions:['invisible','incapacitated'],speedZero:true,divinationProtected:true,untilSave:true,endOnDamage:true},{owner:actorId,actionId:request.id,level:profile.slotLevel,now:complete,dc,duration:profile.duration,random});
  if(followTarget){const subject=actorAt(n,followTarget),protectedTarget=divinationBlocked(n,followTarget,complete,world);const willing=request.willingTargets?.includes(followTarget)===true;const saved=protectedTarget||!willing&&B.savingThrow(subject,rule.save,dc,{magical:true,bonusModifier:saveModifier,random}).success;
   if(saved){(subject.scryResistance||(subject.scryResistance={}))[actorId]=complete+rule.retryMinutes;if(c?.actionId===request.id)owner.spellcasting.concentration=null;n.lastSpell.manual=false;n.lastSpell.events=[{targetId:followTarget,saved:true,blocked:protectedTarget}];n.lastSpell.scene={kind:'projection',spellId,created:[]};return n;}}
  const add=(targetId,point,index)=>{
   if(n.sceneMagic.length>=100)fail('DND_SCENE_MAGIC');
   const id=request.id+(mode==='creatures'?':'+index:''),projection={owner:actorId,actionId:request.id,concentrating:profile.duration.concentration,starts:complete,dc,description,sense,seenThrough:[],reach:Number.isFinite(reach)?reach:null,...(rule.autoBorrow?{borrowing:true}:{}),...(followTarget?{followTarget}:{}),...(rule.trigger?{trigger,playUntil:null,nextTrigger:complete,repeat:rule.optionalRepeat?request.repeat:true}:{}),...(rule.read?{alternate,readers:[...new Set([actorId,...readers])]}:{}),...(mode==='object'||anchored&&object?{anchor:request.targetId}:{}),...(mode==='aura'?{auraTarget:request.targetId,auraSchool:request.auraSchool,auraType:request.auraType}:{}),...(mode==='conceal'?{concealTarget:request.targetId,releaseCondition:request.releaseCondition??null}:{}),...(mode==='lights'?{points:copy(points)}:{})};
   n.sceneMagic.push({id,name:spellId,targetId,school:spell.school,level:profile.slotLevel,expires:mode==='aura'?auraExpiry:expires,...(point?{point:copy(point)}:{}),projection});created.push(id);
  };
  if(mode==='creatures')for(const [i,id] of targets.entries()){
   const a=actorAt(n,id),blocked=!T.acceptsSpell(a,profile.slotLevel),saved=!blocked&&id!==actorId&&!willing.includes(id)&&B.savingThrow(a,rule.save,dc,{magical:true,random}).success;events.push({targetId:id,blocked,saved});if(!blocked&&!saved)add(id,null,i);
  }else if(anchored)add(subject?request.targetId:'prop',object?points[0]:null,0);else add('prop',points[0],0);
  if(c?.actionId===request.id){c.expires=expires;c.targets=[actorId];}
  if(rule.veil)owner.spellVeil={owner:actorId,actionId:request.id};
  n.lastSpell.manual=false;n.lastSpell.events=events;n.lastSpell.scene={kind:'projection',spellId,created};if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function projectionAction(state,request,{world,random=Math.random}={}){
  if(!B.validState(state)||request.revision!==state.revision||!world||!Number.isFinite(request.now)||request.confirmed!==true)fail('DND_PROJECTION_TARGET');
  const {effectId,actorId='player',now,kind}=request,old=projections(state,now).find(e=>e.id===effectId),actor=actorAt(state,actorId);
  if(!old||!heldConcentration(actor)||old.projection.starts>now)fail('DND_PROJECTION_TARGET');
  const n=copy(state),e=n.sceneMagic.find(e=>e.id===effectId),p=e.projection,rule=D.spells[e.name].projection,owner=actorAt(n,p.owner),a=actorAt(n,actorId),point=projectionPoint(n,e,world),from=scenePoint(n,actorId,world),t=n.creatureTurns;
  if(!point||!from)fail('DND_PROJECTION_TARGET');
  const spend=(bonus=false)=>{if(t){if(bonus?!B.bonusActionAvailable(n,actorId):!t.active||t.order[t.at]!==actorId||t.actionsUsed?.includes(actorId))fail('DND_SPELL_UNAVAILABLE');const key=bonus?'bonusActionsUsed':'actionsUsed';t[key]=[...(t[key]||[]),actorId];}else {const last=bonus?p.lastBonusAt:p.lastActionAt;if(Number.isFinite(last)&&now<last+.1-1e-8)fail('DND_SPELL_UNAVAILABLE');p[bonus?'lastBonusAt':'lastActionAt']=now;}};
  let result={kind,effectId};
  if(kind==='move'){
   if(actorId!==p.owner||!rule.move)fail('DND_PROJECTION_TARGET');
   if(rule.mode==='lights'){
    const next=request.points;lightFormation(world,next,rule);if(next.length!==p.points.length)fail('DND_PROJECTION_TARGET');
    for(const [i,to]of next.entries()){projectionCheckPoint(world,p.points[i],to,rule.moveFt);projectionCheckPoint(world,from,to,p.reach);}
    spend(true);p.points=copy(next);e.point=copy(next[0]);
   }else{
    const to=request.point,limit=rule.move==='speed'?B.movementSpeed(a)*rule.moveMultiplier:p.reach;
    if(request.description!==undefined){if(!rule.examine||!['multisensory'].includes(p.sense))fail('DND_PROJECTION_TARGET');p.description=sceneWords(request.description);}
    projectionCheckPoint(world,rule.move==='speed'?point:from,to,Number.isFinite(limit)?limit:60,{remote:rule.remote});spend();e.point=copy(to);
   }
  }else if(kind==='examine'){
   if(!rule.examine&&!rule.trueSight||p.owner===actorId||p.seenThrough.includes(actorId)||rule.trigger&&!(p.playUntil>now)||world.canSee(from,point)!==true&&p.sense!=='sound')fail('DND_PROJECTION_TARGET');
   const distance=sceneDistance(world,from,point),E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
   const native=Number.parseInt(D.monsters[a.bestiaryId]?.senses?.truesight)||0,trueSight=Math.max(native,E.truesightFt(a))>=distance&&Math.max(native,E.truesightFt(a))>0;
   const touch=request.touched===true&&rule.touchReveals&&p.sense!=='sound'&&distance<=5+1e-8;
   if(!touch&&!trueSight&&!rule.examine)fail('DND_PROJECTION_TARGET');
   let check=null;if(!touch&&!trueSight){spend();check=S.valid(a)?S.testD20(a,'skill','investigation',{dc:p.dc,random}):{total:B.rollDie(20,random)+(D.monsters[a.bestiaryId]?.proficiencies?.['skill-investigation']??Math.floor((a.abilities.int-10)/2))};}
   const success=touch||trueSight||check?.success===true||check?.total>=p.dc;
   if(success)p.seenThrough.push(actorId);result={...result,success,dc:p.dc,total:check?.total??null};
  }else if(kind==='trigger'){
   if(!rule.trigger||now<p.nextTrigger||p.playUntil>now||request.triggerMatched!==true||sceneDistance(world,from,point)>rule.triggerFt+1e-8||world.canSee(point,from)!==true&&!(world.canHear?.(point,from)===true))fail('DND_PROJECTION_TARGET');
   const playback=request.durationMinutes??rule.playMinutes;if(!Number.isFinite(playback)||playback<=0||playback>rule.playMinutes)fail('DND_PROJECTION_TARGET');
   p.playUntil=now+playback;p.nextTrigger=p.playUntil+(rule.cooldownMinutes||0);if(!p.repeat)e.expires=p.playUntil;result={...result,description:p.description,playUntil:p.playUntil};
  }else if(kind==='release'){
   if(!p.concealTarget||!p.releaseCondition||request.triggerMatched!==true||sceneDistance(world,from,point)>rule.releaseFt+1e-8)fail('DND_PROJECTION_TARGET');removeSceneMagic(n,e);result.ended=true;
  }else if(kind==='observe'){
   result={...result,rows:projectionObserve(n,e,actorId,now,world)};
  }else if(kind==='read'&&rule.readSky){
   if(world.canSee(from,point)!==true||world.strongWind?.(point)===true)fail('DND_PROJECTION_TARGET');result={...result,description:p.description};
  }else if(kind==='read'){
   if(!rule.read||world.canSee(from,point)!==true||sceneDistance(world,from,point)>5+1e-8)fail('DND_PROJECTION_TARGET');
   const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects,range=Math.max(Number.parseInt(D.monsters[a.bestiaryId]?.senses?.truesight)||0,E.truesightFt(a)),truth=range>0&&sceneDistance(world,from,point)<=range;
   result={...result,description:p.readers.includes(actorId)||truth||request.trueSight===true?p.description:p.alternate};
  }else if(kind==='damage'){
   if(!rule.damageEnds||!Number.isFinite(request.damage)||!(request.damage>0)||request.damage>100000)fail('DND_PROJECTION_TARGET');
   removeSceneMagic(n,e);result.ended=true;
  }else if(kind==='sense'){
   if(!rule.borrow||actorId!==p.owner)fail('DND_PROJECTION_TARGET');if(rule.switchSense){if(!rule.senses.includes(request.sense)||request.sense===p.sense)fail('DND_PROJECTION_TARGET');spend(rule.senseAction!=='action');p.sense=request.sense;}else{if(typeof request.enable!=='boolean')fail('DND_PROJECTION_TARGET');spend(true);p.borrowing=request.enable;}result={...result,borrowing:p.borrowing,point:copy(point)};
  }else fail('DND_PROJECTION_TARGET');
  n.revision++;n.lastProjection=result;return n;
 }
 function utilityActive(state,e,now){
  const u=e?.utilityEffect;if(!u||!Number.isFinite(now)||Number.isFinite(e.expires)&&e.expires<=now||u.anchor&&!propAt(state,u.anchor))return false;
  if(u.concentrating){const a=actorAt(state,u.owner);if(!heldConcentration(a)||a.spellcasting?.concentration?.actionId!==(u.actionId??e.id))return false;}
  if(u.mode==='hand')return state.mageHand?.actionId===e.id&&state.mageHand.expires>now;
  return true;
 }
 function utilityEffects(state,now,spellId=null){
  return (state.sceneMagic||[]).filter(e=>utilityActive(state,e,now)&&e.utilityEffect.starts<=now&&(!spellId||e.name===spellId));
 }
 function utilityObject(state,id,now){
  const e=propAt(state,id);
  return e&&!e.sceneStorage&&!e.object?.destroyed&&(e.object?.plane??'material')===(state.player.scenePlane??'material')&&(e.mundane||(e.utilityEffect?.mode==='supply'||e.utilityEffect?.crafted===true)&&e.utilityEffect.starts<=now||!e.projection&&!e.utilityEffect&&!e.lightOwner)&&(e.expires==null||e.expires>now)?e:null;
 }
 function utilityLock(state,id,now,actorId=null,password=null){
  const prop=utilityObject(state,id,now);if(!prop)return null;
  const e=utilityEffects(state,now,'arcane-lock').find(x=>x.utilityEffect.anchor===id),u=e?.utilityEffect,o=prop.object||{};
  const bypass=!!u&&(u.owner===actorId||u.allowed.includes(actorId)||u.suppressedUntil>now||u.passwordUntil>now);
  return {locked:(o.locks||0)>0||o.jammed===true||!!u&&!bypass,magical:!!u&&!bypass,dcBonus:u&&!bypass?D.spells['arcane-lock'].utility.dcBonus:0,ordinaryLocks:o.locks||0,jammed:o.jammed===true};
 }
 const materialTypes=['plant','wood','earth','mud','stone','crystal','metal','precious','gem','adamantine','mithral','cloth','water','flame','other'];
 function materialState(state,id,now){
  const prop=utilityObject(state,id,now);if(!prop)return null;
  const result={...prop.object};
  for(const effect of utilityEffects(state,now))if(effect.utilityEffect.mode==='material'&&effect.utilityEffect.anchor===id&&(!effect.utilityEffect.applyAt||effect.utilityEffect.applyAt<=now))Object.assign(result,effect.utilityEffect.changes);
  return result;
 }
 function materialPlan(state,request,world,profile){
  const rule=profile.utility,operation=request.operation,op=Object.hasOwn(rule.operations||{},operation)?rule.operations[operation]:null,from=scenePoint(state,request.actorId,world);
  if(!op||!from)fail('DND_UTILITY_TARGET');
  const reach=profile.range.feet,point=request.point,object=utilityObject(state,request.targetId,request.now),meta=object&&materialState(state,request.targetId,request.now);
  const label=()=>{const v=sceneWords(request.description);if(v.length>80)fail('DND_UTILITY_TARGET');return v;};
  if(op.create){
   const minutes=Object.hasOwn(op.lifetimes,request.material)?op.lifetimes[request.material]:null;if(!minutes||!Number.isFinite(request.sizeFt)||request.sizeFt<=0||request.sizeFt>rule.areaFt||request.familiar!==true)fail('DND_UTILITY_TARGET');
   projectionCheckPoint(world,from,point,reach);if(world.canOccupy?.(point)===false)fail('DND_UTILITY_TARGET');
   return {create:true,point,minutes,changes:{material:request.material,sizeFt:request.sizeFt,label:label(),raw:false}};
  }
  if(!object||!meta||op.permanent&&(!object.mundane||object.utilityEffect)||!op.weightLb&&(!Number.isFinite(meta.sizeFt)||meta.sizeFt<=0)||op.weightLb&&(!Number.isFinite(meta.weightLb)||meta.weightLb<0||meta.weightLb>op.weightLb||meta.carried))fail('DND_UTILITY_TARGET');
  projectionCheckPoint(world,from,object.point,reach,{sight:true});
  const max=op.mineralMaxFt&&['stone','crystal','metal','precious','gem','adamantine','mithral'].includes(meta.material)?op.mineralMaxFt:op.maxFt;
  if(max&&meta.sizeFt>max||op.minFt&&meta.sizeFt<op.minFt||op.materials&&!op.materials.includes(meta.material)||op.raw&&meta.raw!==true||op.lit&&meta.lit!==true||op.door&&(!meta.lockable||utilityLock(state,request.targetId,request.now)?.locked)||op.empty&&utilityOccupants(state,world,object.point,meta.sizeFt).length||op.moveFt&&meta.frozen)fail('DND_UTILITY_TARGET');
  if(op.craft&&(object.utilityEffect||!object.mundane||typeof request.complexCraft!=='boolean'||request.complexCraft&&request.craftProficient!==true))fail('DND_UTILITY_TARGET');
  const changes={...op.changes};
  if(op.textKey)changes[op.textKey]=label();
  if(op.craft){changes.label=label();changes.raw=false;}
  if(op.lightFactor){if(!Number.isFinite(object.object.brightFt)||!Number.isFinite(object.object.dimFt))fail('DND_UTILITY_TARGET');changes.brightFt=object.object.brightFt*op.lightFactor;changes.dimFt=object.object.dimFt*op.lightFactor;}
  if(op.moveFt){if(!point||point.floor!==object.point.floor||op.weightLb&&sceneDistance(world,from,point)>reach+1e-8||sceneDistance(world,object.point,point)>op.moveFt+1e-8||world.canAffect(object.point,point)!==true||world.canOccupy?.(point)===false)fail('DND_UTILITY_TARGET');}
  const group=rule.group??profile.spellId,active=utilityEffects(state,request.now).filter(e=>e.utilityEffect.mode==='material'&&!e.utilityEffect.crafted&&e.utilityEffect.owner===request.actorId&&(D.spells[e.name].utility.group??e.name)===group);
  const replacing=active.filter(e=>e.utilityEffect.anchor===request.targetId&&(rule.repeat||e.utilityEffect.operation===operation));
  if(op.minutes&&rule.maxActive&&active.length-replacing.length>=rule.maxActive)fail('DND_UTILITY_TARGET');
  return {targetId:request.targetId,point:op.moveFt?point:object.point,move:!!op.moveFt,changes,minutes:op.minutes??0,permanent:op.permanent===true,delay:op.delay??0,lasting:op.lasting===true,replacing:replacing.map(e=>e.id)};
 }
 function utilityMeta(object){
  if(!object||typeof object!=='object'||Array.isArray(object))fail('DND_UTILITY_TARGET');
  const result={};
  for(const [key,max]of Object.entries({weightLb:100000,water:100000,capacity:100000,food:100000,locks:100,breakFt:1000,sizeFt:100,brightFt:600,dimFt:600,waterLevelFt:20,terrainCost:4})){
   if(object[key]!==undefined){if(!Number.isFinite(object[key])||object[key]<0||object[key]>max||key==='locks'&&!Number.isSafeInteger(object[key]))fail('DND_UTILITY_TARGET');result[key]=object[key];}
  }
  for(const key of ['plantSpecies','trapDanger','label','shape','color','mark','flavor','temperature','waterMode','plane'])if(object[key]!==undefined){if(typeof object[key]!=='string'||object[key].length>(key==='plane'?200:80))fail('DND_UTILITY_TARGET');result[key]=object[key].trim();}
  for(const key of ['open','jammed','contaminated','missingPieces','magicalDamage','lockable','trapArmed','raw','lit','bloomed','dirty','frozen','carried','living'])if(object[key]!==undefined){if(typeof object[key]!=='boolean')fail('DND_UTILITY_TARGET');result[key]=object[key];}
  if(object.animationSize!==undefined){if(!['tiny','small','medium','large','huge'].includes(object.animationSize))fail('DND_UTILITY_TARGET');result.animationSize=object.animationSize;}
  if(object.material!==undefined){if(!materialTypes.includes(object.material))fail('DND_UTILITY_TARGET');result.material=object.material;}
  if(result.water!==undefined&&result.capacity!==undefined&&result.water>result.capacity)fail('DND_UTILITY_TARGET');
  return result;
 }
 function configureUtilityObject(state,{revision,id,object,now,confirmed=false}={}){
  const p=utilityObject(state,id,now);if(!B.validState(state)||revision!==state.revision||confirmed!==true||!p||p.utilityEffect?.mode==='supply')fail('DND_UTILITY_TARGET');
  const n=copy(state),o=propAt(n,id);o.object={...o.object,...utilityMeta(object)};utilityMeta(o.object);n.revision++;return n;
 }
 function utilityInside(world,center,point,size){
  if(!center||!point||center.floor!==point.floor)return false;
  const a=world.point(center),b=world.point(point),half=size*.3048/2;
  return Math.abs(a.x-b.x)<=half+1e-8&&Math.abs(a.y-b.y)<=half+1e-8&&Math.abs(a.z-b.z)<=half+1e-8;
 }
 function utilityOccupants(state,world,point,size){
  return ['player',...Object.keys(state.actors)].filter(id=>actorAt(state,id)?.hp>0&&utilityInside(world,point,scenePoint(state,id,world),size));
 }
 function weatherPlan(rule,current,desired){
  if(!current||!desired||Object.entries(rule.stages).some(([key,max])=>!Number.isSafeInteger(current[key])||!Number.isSafeInteger(desired[key])||current[key]<1||desired[key]<1||current[key]>max||desired[key]>max||Math.abs(current[key]-desired[key])>1)||Object.keys(desired).length!==Object.keys(rule.stages).length||Object.keys(current).length!==Object.keys(rule.stages).length||Object.keys(desired).every(k=>desired[k]===current[k]))fail('DND_UTILITY_TARGET');
  return {current:copy(current),desired:copy(desired)};
 }
 function weatherState(state,now){
  const e=utilityEffects(state,now,'control-weather').find(e=>e.utilityEffect.mode==='weather');if(!e)return null;
  const u=e.utilityEffect;return {stages:copy(now>=u.applyAt?u.desired:u.current),desired:copy(u.desired),applyAt:u.applyAt,point:copy(e.point),radiusFt:D.spells[e.name].utility.radiusFt};
 }
 function castSceneUtility(state,request,{world,random}){
  const {actorId,spellId,now}=request,spell=spellDefinition(spellId,request),caster=actorAt(state,actorId);
  if(!world||!heldConcentration(caster)||!Number.isFinite(now))fail('DND_UTILITY_TARGET');
  const grant=grants(caster).find(g=>g.id===spellId&&g.origin===request.origin);if(!grant)fail('DND_SPELL_UNKNOWN');
  const profile=P.resolve(caster,spellId,{slotLevel:request.slotLevel,metamagic:request.metamagic,ability:grant.ability}),rule=profile.utility,mode=rule.mode,from=scenePoint(state,actorId,world),reach=profile.range.feet;
  const targetId=request.targetId,point=request.point,complete=now+(spell.automatic_long_cast||0)+(request.ritual?(spell.automatic_long_cast?10:10.1):0);
  const object=utilityObject(state,targetId,now),meta=object?.object;
  const checkPoint=to=>projectionCheckPoint(world,from,to,reach);
  const allowed=request.allowed??[],material=mode==='material'?materialPlan(state,request,world,profile):null,weather=mode==='weather'?weatherPlan(rule,request.weatherCurrent,request.weatherDesired):null;
  if(weather&&request.outdoors!==true)fail('DND_UTILITY_TARGET');
  if(['supply','purify','alarm','hand','disk','servant'].includes(mode)){checkPoint(point);if(['disk','servant'].includes(mode)&&world.canOccupy?.(point)===false)fail('DND_UTILITY_TARGET');}
  if(['water','repair','lock','unlock'].includes(mode)){
   if(!object||!meta)fail('DND_UTILITY_TARGET');checkPoint(object.point);
   if(mode==='water'&&(!['create','destroy'].includes(request.operation)||meta.open!==true||!Number.isFinite(meta.capacity)||!Number.isFinite(meta.water)))fail('DND_UTILITY_TARGET');
   if(mode==='repair'&&(!(meta.breakFt>0)||meta.breakFt>rule.maxBreakFt||meta.missingPieces===true))fail('DND_UTILITY_TARGET');
   if(['lock','unlock'].includes(mode)&&meta.lockable!==true)fail('DND_UTILITY_TARGET');
   if(mode==='unlock'&&!utilityLock(state,targetId,now)?.locked)fail('DND_UTILITY_TARGET');
  }
  if(['alarm','lock'].includes(mode)&&(!Array.isArray(allowed)||new Set(allowed).size!==allowed.length||allowed.some(id=>!actorAt(state,id))))fail('DND_UTILITY_TARGET');
  if(mode==='alarm'&&!['mental','audible'].includes(request.signal)||mode==='lock'&&request.password!==undefined&&(typeof request.password!=='string'||request.password.length>80)||mode==='hand'&&actorId!=='player')fail('DND_UTILITY_TARGET');
  const n=cast(state,{...request,sceneTargets:true,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{dm:true,scene:true,random});
  if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  const out={kind:'utility',spellId,mode,created:[],amounts:{},affected:[]};
  n.sceneMagic=n.sceneMagic||[];
  const add=(at,expiry,details,objectData=null,suffix='')=>{
   if(n.sceneMagic.length>=100)fail('DND_SCENE_MAGIC');const id=request.id+suffix;
   const e={id,name:spellId,targetId:'prop',point:copy(at),school:spell.school,level:profile.slotLevel,expires:expiry,utilityEffect:{owner:actorId,starts:complete,mode,...details},...(objectData?{object:{...objectData,...(actorAt(n,actorId).scenePlane&&actorAt(n,actorId).scenePlane!=='material'?{plane:actorAt(n,actorId).scenePlane}:{})}}:{}),...(mode==='supply'?{mundane:true}:{})};n.sceneMagic.push(e);out.created.push(id);return e;
  };
  if(mode==='weather'){const applyAt=complete+B.rollDie(4,random)*10;add(from,complete+profile.duration.minutes,{...weather,applyAt,concentrating:true,actionId:request.id});}
  else if(mode==='material'){
   if(material.create){add(material.point,complete+material.minutes,{crafted:true},utilityMeta(material.changes));}
   else{const prop=propAt(n,material.targetId);if(material.move)prop.point=copy(material.point);if(material.minutes||material.permanent){n.sceneMagic=n.sceneMagic.filter(e=>!material.replacing.includes(e.id));add(material.point,material.permanent?null:complete+Math.min(material.minutes,profile.duration.minutes??material.minutes),{anchor:material.targetId,operation:request.operation,changes:utilityMeta(material.changes),...(profile.duration.concentration?{concentrating:true,actionId:request.id}:{}),...(material.delay?{applyAt:complete+material.delay,lasting:material.lasting}:{}),...(rule.repeat?{lastOperationAt:complete}:{})});}else prop.object={...prop.object,...utilityMeta(material.changes)};out.affected.push(material.targetId);}
  }else if(mode==='supply'){
   for(const [kind,amount]of Object.entries(rule.quantities)){
    const life=kind==='food'?rule.foodLifeMinutes:rule.lifeMinutes,expiry=life?complete+life:null;
    add(point,expiry,{resource:kind,remaining:amount,heal:kind==='berries'?rule.heal:0},{...kind==='water'?{water:amount,capacity:amount,open:true,weightLb:amount*8.34}:kind==='food'?{food:amount,weightLb:amount}:{weightLb:0},contaminated:false},':'+kind);out.amounts[kind]=amount;
   }
  }else if(mode==='water'){
   const o=propAt(n,targetId).object,amount=request.operation==='create'?Math.min(rule.quantities.water,o.capacity-o.water):Math.min(rule.quantities.water,o.water);
   o.water+=request.operation==='create'?amount:-amount;const p=propAt(n,targetId);if(p.utilityEffect?.resource==='water')p.utilityEffect.remaining=o.water;if(Number.isFinite(o.weightLb))o.weightLb=Math.max(0,o.weightLb+(request.operation==='create'?amount:-amount)*8.34);out.amounts.water=amount;
  }else if(mode==='purify'){
   for(const e of n.sceneMagic){if(!utilityObject(n,'prop:'+e.id,complete)||!e.object?.contaminated||!(e.object.food>0||e.object.water>0||e.utilityEffect?.resource==='berries')||sceneDistance(world,point,e.point)>rule.radiusFt+1e-8||world.canAffect(point,e.point)!==true)continue;e.object.contaminated=false;out.affected.push(e.id);}
  }else if(mode==='repair'){propAt(n,targetId).object.breakFt=0;out.affected.push(targetId);}
  else if(mode==='lock'){
   n.sceneMagic=n.sceneMagic.filter(e=>!(e.name===spellId&&e.utilityEffect?.anchor===targetId));
   add(object.point,null,{anchor:targetId,allowed:[...new Set([actorId,...allowed])],password:request.password||'',suppressedUntil:0,passwordUntil:0});
  }else if(mode==='unlock'){
   const lock=utilityEffects(n,now,'arcane-lock').find(e=>e.utilityEffect.anchor===targetId),o=propAt(n,targetId).object;
   if(lock&&utilityLock(n,targetId,now).magical)lock.utilityEffect.suppressedUntil=complete+rule.suppressMinutes;
   else if(o.locks>0)o.locks--;else if(o.jammed)o.jammed=false;
   out.affected.push(targetId);out.noiseFt=rule.noiseFt;out.heard=['player',...Object.keys(n.actors)].filter(id=>actorAt(n,id)?.hp>0&&sceneDistance(world,object.point,scenePoint(n,id,world))<=rule.noiseFt+1e-8);
  }else if(mode==='alarm'){
   add(point,complete+profile.duration.minutes,{allowed:[...allowed],signal:request.signal,inside:utilityOccupants(n,world,point,rule.sizeFt),events:[]});
  }else if(mode==='hand'){
   n.sceneMagic=n.sceneMagic.filter(e=>e.utilityEffect?.mode!=='hand'||e.utilityEffect.owner!==actorId);
   const e=add(point,complete+profile.duration.minutes,{load:null,rangeFt:reach});
   n.mageHand={position:copy(point),expires:e.expires,invisible:false,rangeFt:reach,actionId:e.id};
  }else if(mode==='servant')add(point,complete+profile.duration.minutes,{load:null,rangeFt:reach,hp:rule.hp,armorClass:rule.armorClass});
  else if(mode==='disk')add(point,complete+profile.duration.minutes,{loads:[]});
  n.lastSpell.manual=false;n.lastSpell.scene=out;if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function utilityAction(state,request,{world,random=Math.random}={}){
  const {revision,effectId,actorId='player',targetId,now,kind}=request;
  if(!B.validState(state)||revision!==state.revision||request.confirmed!==true||!world||!Number.isFinite(now)||!heldConcentration(actorAt(state,actorId)))fail('DND_UTILITY_TARGET');
  const old=utilityEffects(state,now).find(e=>e.id===effectId);if(!old)fail('DND_UTILITY_TARGET');
  const n=copy(state),e=n.sceneMagic.find(e=>e.id===effectId),u=e.utilityEffect,rule=D.spells[e.name].utility,actor=actorAt(n,actorId),from=scenePoint(n,actorId,world),t=n.creatureTurns;
  const reachable=(a,b,range)=>sceneDistance(world,a,b)<=range+1e-8&&world.canAffect(a,b)===true;
  const spend=()=>{if(t){const key=rule.bonus?'bonusActionsUsed':'actionsUsed';if(rule.bonus?!B.bonusActionAvailable(n,actorId):!t.active||t.order[t.at]!==actorId||t[key]?.includes(actorId))fail('DND_SPELL_UNAVAILABLE');t[key]=[...(t[key]||[]),actorId];}else {if(Number.isFinite(actor.utilityActionAt)&&now<actor.utilityActionAt+.1-1e-8)fail('DND_SPELL_UNAVAILABLE');actor.utilityActionAt=now;}};
  const result={kind,effectId};
  if(kind==='alter'){
   if(actorId!==u.owner||!u.concentrating||actor.spellcasting?.concentration?.actionId!==u.actionId)fail('DND_UTILITY_TARGET');
   if(u.mode==='weather'){if(now<u.applyAt||request.outdoors!==true)fail('DND_UTILITY_TARGET');const weather=weatherPlan(rule,u.desired,request.weatherDesired);spend();Object.assign(u,weather,{applyAt:now+B.rollDie(4,random)*10});}
   else if(u.mode==='material'&&rule.repeat){if(rule.sameAnchor&&targetId!==u.anchor||now<(u.lastOperationAt??u.starts)+(rule.repeatDelay??.1)-1e-8)fail('DND_UTILITY_TARGET');const profile=P.resolve(actor,e.name,{slotLevel:e.level}),material=materialPlan(n,{...request,spellId:e.name},world,profile);spend();const prop=propAt(n,targetId);if(material.move)prop.point=copy(material.point);n.sceneMagic=n.sceneMagic.filter(x=>x.id===e.id||!material.replacing.includes(x.id));e.point=copy(material.point);Object.assign(u,{anchor:targetId,operation:request.operation,changes:utilityMeta(material.changes),lastOperationAt:now,applyAt:material.delay?now+material.delay:null,lasting:material.lasting,applied:false});}
   else fail('DND_UTILITY_TARGET');
  }else if(kind==='consume'){
   if(u.mode!=='supply'||!(u.remaining>0)||e.object?.contaminated||!reachable(from,e.point,5))fail('DND_UTILITY_TARGET');
   const amount=u.resource==='berries'?1:request.amount;
   if(!Number.isFinite(amount)||amount<=0||amount>u.remaining)fail('DND_UTILITY_TARGET');
   if(u.resource==='berries'){spend();if(T.mayHeal(actor)){const hp=Math.min(actor.maxHp-actor.hp,u.heal);actor.hp+=hp;result.healing=hp;}else result.healing=0;actor.nourishedUntil=Math.max(actor.nourishedUntil||0,now+1440);}
   u.remaining-=amount;if(u.resource==='food'){e.object.food=u.remaining;e.object.weightLb=u.remaining;}if(u.resource==='water'){e.object.water=u.remaining;e.object.weightLb=u.remaining*8.34;}result.remaining=u.remaining;
   if(u.remaining<=0&&u.resource!=='water')removeSceneMagic(n,e);
  }else if(kind==='password'){
   if(u.mode!=='lock'||!u.password||request.password!==u.password||!reachable(from,e.point,5))fail('DND_UTILITY_TARGET');
   u.passwordUntil=now+rule.passwordMinutes;
  }else if(kind==='move'||kind==='load'||kind==='unload'||kind==='use'||kind==='dismiss'){
   if(kind==='dismiss'&&u.mode==='material'&&!u.crafted&&actorId===u.owner){spend();removeSceneMagic(n,e);n.revision++;n.lastUtility=result;return n;}
   if(!['hand','disk','servant'].includes(u.mode)||actorId!==u.owner)fail('DND_UTILITY_TARGET');
   const hand=u.mode!=='disk',ids=hand?(u.load?[u.load]:[]):u.loads,prop=targetId?utilityObject(n,targetId,now):null;
   if(kind==='move'){
    if(!hand||!reachable(e.point,request.point,rule.moveFt)||!reachable(from,request.point,u.rangeFt))fail('DND_UTILITY_TARGET');spend();e.point=copy(request.point);if(u.mode==='hand')n.mageHand.position=copy(e.point);for(const id of ids){const p=propAt(n,id);if(p)p.point=copy(e.point);}
   }else if(kind==='load'){
    if(!prop||prop.id===e.id||prop.utilityEffect?.mode==='disk'||['hand','servant'].includes(prop.utilityEffect?.mode)||!Number.isFinite(prop.object?.weightLb)||!reachable(e.point,prop.point,5)||ids.includes(targetId)||utilityEffects(n,now).some(x=>x.utilityEffect.load===targetId||x.utilityEffect.loads?.includes(targetId)))fail('DND_UTILITY_TARGET');
    const weight=ids.reduce((sum,id)=>sum+(propAt(n,id)?.object?.weightLb||0),0)+prop.object.weightLb;
    if(weight>rule.capacityLb||hand&&ids.length)fail('DND_UTILITY_TARGET');
    if(hand){spend();u.load=targetId;}else {if(!reachable(from,e.point,5))fail('DND_UTILITY_TARGET');u.loads.push(targetId);}prop.point=copy(e.point);result.weightLb=weight;
   }else if(kind==='unload'){
    if(!prop||!ids.includes(targetId)||!hand&&!reachable(from,e.point,5))fail('DND_UTILITY_TARGET');if(hand){spend();u.load=null;}else u.loads=u.loads.filter(id=>id!==targetId);
   }else if(kind==='use'){
    if(!hand)fail('DND_UTILITY_TARGET');spend();
   }else {if(!hand)fail('DND_UTILITY_TARGET');spend();removeSceneMagic(n,e);}
  }else fail('DND_UTILITY_TARGET');
  n.revision++;n.lastUtility=result;return n;
 }
 function utilityCrosses(world,center,route,size){
  if(!route?.from||!route?.to||route.kind==='teleport'||route.from.floor!==center.floor||route.to.floor!==center.floor)return false;
  const c=world.point(center),a=world.point(route.from),b=world.point(route.to),half=size*.3048/2;let low=0,high=1;
  for(const axis of ['x','y','z']){const d=b[axis]-a[axis],offset=a[axis]-c[axis];if(Math.abs(d)<1e-9){if(Math.abs(offset)>half)return false;continue;}const x=(-half-offset)/d,y=(half-offset)/d;low=Math.max(low,Math.min(x,y));high=Math.min(high,Math.max(x,y));if(low>high)return false;}
  return true;
 }
 function syncUtility(state,world,now,route=null,random=Math.random){
  if(!world||!Number.isFinite(now))return {changed:false,alarms:[]};
  let changed=syncSceneTasks(state,world,now,random);const alarms=[];
  for(const e of [...state.sceneMagic||[]]){
   if(e.projection&&D.spells[e.name]?.projection?.windEnds&&world.strongWind?.(e.point)===true){removeSceneMagic(state,e);changed=true;continue;}
   const u=e.utilityEffect;if(!u)continue;
   if(!utilityActive(state,e,now)){removeSceneMagic(state,e);changed=true;continue;}
   if(u.starts>now)continue;
   const rule=D.spells[e.name].utility,owner=scenePoint(state,u.owner,world);
   if(u.mode==='material'&&u.lasting&&!u.applied&&Number.isFinite(u.applyAt)&&now>=u.applyAt){const prop=propAt(state,u.anchor);if(prop){prop.object={...prop.object,...u.changes};u.applied=true;changed=true;}}
   if(u.mode==='lock'){const p=propAt(state,u.anchor);if(p&&JSON.stringify(e.point)!==JSON.stringify(p.point)){e.point=copy(p.point);changed=true;}}
   else if(u.mode==='alarm'){
    const inside=utilityOccupants(state,world,e.point,rule.sizeFt),entered=inside.filter(id=>!u.inside.includes(id)&&!u.allowed.includes(id));if(route?.id&&actorAt(state,route.id)?.hp>0&&!u.inside.includes(route.id)&&!inside.includes(route.id)&&!u.allowed.includes(route.id)&&utilityCrosses(world,e.point,route,rule.sizeFt))entered.push(route.id);
    if(JSON.stringify(inside)!==JSON.stringify(u.inside)){u.inside=inside;changed=true;}
    for(const id of entered){const detected=u.signal==='mental'?sceneDistance(world,owner,e.point)<=rule.mentalFt+1e-8:sceneDistance(world,scenePoint(state,'player',world),e.point)<=rule.audibleFt+1e-8;const event={id,at:now,signal:u.signal,owner:u.owner,detected};u.events=[...u.events,event].slice(-40);alarms.push(event);changed=true;}
   }else if(u.mode==='disk'||u.mode==='hand'||u.mode==='servant'){
    if(u.mode==='hand'&&state.mageHand?.actionId===e.id&&JSON.stringify(e.point)!==JSON.stringify(state.mageHand.position)){e.point=copy(state.mageHand.position);const p=propAt(state,u.load);if(p)p.point=copy(e.point);changed=true;}
    const distance=sceneDistance(world,owner,e.point);
    if(!owner||distance>(u.mode==='disk'?rule.endFt:u.rangeFt)+1e-8){removeSceneMagic(state,e);changed=true;continue;}
    if(u.mode==='disk'&&distance>rule.followFt+1e-8&&owner.floor===e.point.floor){
     const a=world.point(owner),b=world.point(e.point),ratio=(distance-rule.followFt)/distance,to={...e.point,x:e.point.x+(owner.x-e.point.x)*ratio,z:e.point.z+(owner.z-e.point.z)*ratio};
     if(Math.abs(a.y-b.y)<=rule.maxElevationFt*.3048+1e-8&&world.canAffect(e.point,to)===true&&world.canOccupy?.(to)!==false){e.point=to;for(const id of u.loads){const p=propAt(state,id);if(p)p.point=copy(to);}changed=true;}
    }
   }
  }return {changed,alarms};
 }
 const planeOf=(state,id)=>{const prop=propAt(state,id);return prop?prop.object?.plane??'material':actorAt(state,id)?.scenePlane??'material';};
 const planeName=value=>{if(typeof value!=='string'||!value.trim()||value.length>200)fail('DND_TRANSIT_DESTINATION');return value.trim();};
 const transitPosition=(state,id,world)=>{const prop=propAt(state,id),a=actorAt(state,id);if(prop?.sceneStorage||a?.scenePocket)return null;return prop?.point??(id==='player'?world.playerPosition():a?.mapParticipant?.position);};
 const transitPoint=(p,world)=>p&&Number.isSafeInteger(p.floor)&&p.floor>=0&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&(p.y===undefined||Number.isFinite(p.y))&&world.point(p)&&Number.isFinite(world.point(p).y);
 function teleportOccupied(state,point,id,world,{plane=planeOf(state,id),ignore=[],taken=[]}={}){
  return world.canOccupy(point)!==true||taken.some(p=>sceneDistance(world,p,point)<2.5-1e-8)||['player',...Object.keys(state.actors)].some(other=>{const a=actorAt(state,other),p=transitPosition(state,other,world);return other!==id&&!ignore.includes(other)&&a?.hp>0&&p&&planeOf(state,other)===plane&&p.floor===point.floor&&sceneDistance(world,p,point)<2.5-1e-8;});
 }
 function transitLanding(state,point,id,plane,world,ignore=[],taken=[]){
  for(let ring=0;ring<=6;ring++)for(let i=0;i<(ring?ring*8:1);i++){const angle=ring?i*Math.PI*2/(ring*8):0,p={...point,x:point.x+Math.sin(angle)*ring*5*.3048,z:point.z+Math.cos(angle)*ring*5*.3048};if(!teleportOccupied(state,p,id,world,{plane,ignore,taken}))return p;}return null;
 }
 function transitWard(state,id,from,to,world,now,random,toPlane=planeOf(state,id)){
  const Z=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones,target=actorAt(state,id);
  return Z?.teleportChecks(state,id,from,to,world,now,{fromPlane:planeOf(state,id),toPlane}).some(check=>!check.save||!B.savingThrow(target,check.save,check.dc,{magical:true,random}).success)===true;
 }
 function transitMove(state,id,to,plane,world,now,random,{ignore=[],taken=[],ward=true}={}){
  const from=transitPosition(state,id,world),a=actorAt(state,id),prop=propAt(state,id),fromPlane=planeOf(state,id);
  if(a?.arcanaSeal||!from||!transitPoint(to,world))fail('DND_TRANSIT_DESTINATION');
  const destination=transitLanding(state,to,id,plane,world,ignore,taken);if(!destination)return {id,blocked:true,unmapped:true};
  if(a&&ward&&transitWard(state,id,from,destination,world,now,random,plane))return {id,blocked:true};
  if(prop){prop.point=copy(destination);prop.object={...prop.object,plane};}else {a.scenePlane=plane;if(id!=='player')a.mapParticipant.position=copy(destination);delete a.webRestraint;}
  taken.push(destination);return {id,from:copy(from),to:copy(destination),fromPlane,plane,kind:'teleport'};
 }
 function transitCost(state,id,feet){
  if(!Number.isFinite(feet)||feet<0)fail('DND_TRANSIT_DESTINATION');const turn=state.creatureTurns;if(!turn)return;
  const a=actorAt(state,id);if(!turn.active||turn.order[turn.at]!==id||B.movementSpeed(a)<=0)fail('DND_SPELL_UNAVAILABLE');
  if(id==='player'){const motion=typeof module==='object'&&module.exports?require('./fh-dnd-movement-feats.js'):globalThis.FHDndMovementFeats,used=motion?.budget(state).used||0,limit=B.movementSpeed(a)*(1+(turn.dashAction?1:0)+(turn.bonusDashAction?1:0));if(used+feet>limit+1e-8)fail('DND_SPELL_UNAVAILABLE');const m=turn.tacticalMovement||(turn.tacticalMovement={feet:0,roughFeet:0,straight:0});m.feet+=feet;m.straight=0;}else {if((turn.practiceMovedFt||0)+feet>B.movementSpeed(a)+1e-8)fail('DND_SPELL_UNAVAILABLE');turn.practiceMovedFt=(turn.practiceMovedFt||0)+feet;}
 }
 function transitPlant(state,id,now){const p=utilityObject(state,id,now);return p&&p.object?.material==='plant'&&p.object.living!==false&&p.object.sizeFt>=10?p:null;}
 const teleportFamiliarity={circle:[0,0,0],object:[0,0,0],familiar:[5,13,24],casual:[33,43,53],once:[43,53,73],description:[43,53,73],false:[50,100,100]};
 function teleportOutcome(familiarity,roll){const row=Object.hasOwn(teleportFamiliarity,familiarity)?teleportFamiliarity[familiarity]:null;if(!row||!Number.isSafeInteger(roll)||roll<1||roll>100)fail('DND_TRANSIT_DESTINATION');return roll<=row[0]?'mishap':roll<=row[1]?'similar':roll<=row[2]?'off-target':'on-target';}
 function transitGroup(state,request,world,rule){
  const owner=request.actorId,from=transitPosition(state,owner,world),ids=request.transitTargets??[owner];
  if(!Array.isArray(ids)||!ids.length||ids.length>rule.count||new Set(ids).size!==ids.length||!ids.includes(owner))fail('DND_TRANSIT_TARGET');
  for(const id of ids){const a=actorAt(state,id),p=transitPosition(state,id,world);if(!a?.hp||!p||planeOf(state,id)!==planeOf(state,owner)||a.mountedOn||a.heldByPlayer||a.grappleLink||sceneDistance(world,from,p)>rule.rangeFt+1e-8||id!==owner&&(!request.willingTargets?.includes(id)||world.canAffect(from,p)!==true||rule.kind==='teleport'&&(world.canSee(from,p)!==true||B.invisible(a)||actorAt(state,owner).conditions?.includes('blinded'))))fail('DND_TRANSIT_TARGET');}
  return ids;
 }
 function castSceneTransit(state,request,{world,random}){
  const {actorId,spellId,now}=request,spell=spellDefinition(spellId,request),rule=spell.transit,owner=actorAt(state,actorId),from=world&&transitPosition(state,actorId,world),originPlane=planeOf(state,actorId),grant=owner&&grants(owner).find(g=>g.id===spellId&&g.origin===request.origin);
  if(!B.validState(state)||!from||!heldConcentration(owner)||!grant||!transitPoint(from,world))fail('DND_TRANSIT_TARGET');
  const profile=P.resolve(owner,spellId,{slotLevel:request.slotLevel,metamagic:request.metamagic,ability:grant.ability}),dc=grant.dc??8+profile.modifier+Math.ceil(owner.level/4)+1,complete=now+(spell.automatic_long_cast||0),kind=rule.kind,reach=profile.range.feet??rule.rangeFt;
  let destination=request.point,plane=planeName(request.destinationPlane??originPlane),ids=[],points=[],planes=[],room=null,anchors=null;
  const check=(point,range)=>{if(!transitPoint(point,world)||sceneDistance(world,from,point)>range+1e-8||world.canSee(from,point)!==true||world.canAffect(from,point)!==true||world.canOccupy(point)!==true)fail('DND_TRANSIT_DESTINATION');};
  if(kind==='recall'&&request.operation==='dedicate'){if(request.consecrated!==true)fail('DND_TRANSIT_DESTINATION');destination=from;plane=originPlane;}
  else if(kind==='teleport'||kind==='recall'||kind==='shift'){
   if(kind==='teleport'&&request.objectTarget){const prop=utilityObject(state,request.objectTarget,now);if(!prop||!Number.isFinite(prop.object?.sizeFt)||prop.object.sizeFt>10||prop.object.carried&&request.carrierWilling!==true||sceneDistance(world,from,prop.point)>reach+1e-8||planeOf(state,request.objectTarget)!==originPlane||world.canSee(from,prop.point)!==true||world.canAffect(from,prop.point)!==true)fail('DND_TRANSIT_TARGET');ids=[request.objectTarget];}
   else if(kind==='shift'&&request.unwillingTarget){ids=[request.unwillingTarget];taskTarget(state,ids[0],actorId,world,reach,now);}
   else ids=transitGroup(state,request,world,{...rule,rangeFt:reach});
   if(kind==='recall'){const sanctuary=owner.recallSanctuary;if(!sanctuary)fail('DND_TRANSIT_DESTINATION');destination=sanctuary.point;plane=sanctuary.plane;}
   if(!transitPoint(destination,world))fail('DND_TRANSIT_DESTINATION');
   if(kind==='teleport'&&(plane!==originPlane||!Object.hasOwn(teleportFamiliarity,request.familiarity)||request.familiarity==='object'&&request.associatedObjectRecent!==true||request.familiarity==='circle'&&request.sigilKnown!==true))fail('DND_TRANSIT_DESTINATION');
   if(kind==='shift'&&(plane===originPlane||request.tuningForkAttuned!==true||!request.unwillingTarget&&request.linkedHands!==true))fail('DND_TRANSIT_DESTINATION');
  }else if(kind==='stride'){points=[from];planes=[originPlane];}
  else if(kind==='plants'){
   const a=transitPlant(state,request.entryObject,now),b=transitPlant(state,request.exitObject,now);if(!a||!b||a===b||request.familiar!==true||planeOf(state,request.entryObject)!==originPlane||planeOf(state,request.exitObject)!==originPlane||sceneDistance(world,from,a.point)>reach+1e-8||world.canAffect(from,a.point)!==true)fail('DND_TRANSIT_DESTINATION');points=[a.point,b.point];planes=[originPlane,originPlane];anchors=[request.entryObject,request.exitObject];
  }else if(kind==='circle'){
   check(request.entryPoint??from,reach);if(!transitPoint(destination,world)||request.sigilKnown!==true||plane!==originPlane)fail('DND_TRANSIT_DESTINATION');points=[request.entryPoint??from,destination];planes=[originPlane,plane];
  }else if(kind==='arcane'){
   if(!Array.isArray(request.points)||request.points.length!==2)fail('DND_TRANSIT_DESTINATION');check(request.points[0],10);check(request.points[1],reach);if(sceneDistance(world,request.points[0],request.points[1])<10-1e-8||request.groundSurfaces!==true)fail('DND_TRANSIT_DESTINATION');points=request.points;planes=[originPlane,originPlane];
  }else if(kind==='gate'){
   check(request.entryPoint,reach);if(!transitPoint(destination,world)||plane===originPlane||!Number.isFinite(request.diameterFt)||request.diameterFt<5||request.diameterFt>20||typeof request.deityAllows!=='boolean')fail('DND_TRANSIT_DESTINATION');points=[request.entryPoint,destination];planes=[originPlane,plane];
   if(request.summonTarget){const a=actorAt(state,request.summonTarget);if(!a?.hp||planeOf(state,request.summonTarget)!==plane||request.trueNameKnown!==true)fail('DND_TRANSIT_TARGET');}
  }else if(kind==='room'||kind==='mansion'){
   check(request.entryPoint,reach);
   if(kind==='room'&&request.realmId){room=(state.transitRooms||[]).find(r=>r.id===request.realmId);if(!room||request.knownStructure!==true)fail('DND_TRANSIT_DESTINATION');plane=room.id;destination=room.point;}
   else {if((state.transitRooms||[]).length>=100)fail('DND_TRANSIT_DESTINATION');plane='room:'+request.id;destination=copy(request.entryPoint);room={id:plane,owner:actorId,kind,point:copy(destination),...(kind==='room'?{sizeFt:30}:{cubes:50,cubeFt:10}),name:sceneWords(request.roomName??spellId),...(kind==='mansion'?{meals:100,servants:100}:{})};}
   if(kind==='mansion'&&(!Array.isArray(request.invitedTargets??[])||(request.invitedTargets||[]).some(id=>!actorAt(state,id))))fail('DND_TRANSIT_TARGET');points=[request.entryPoint,destination];planes=[originPlane,plane];
  }else fail('DND_TRANSIT_DESTINATION');
  const n=cast(state,{...request,sceneTargets:true,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{dm:true,scene:true,random});if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  const out={kind:'transit',spellId,mode:kind,moves:[],events:[]};
  const add=(pending=false)=>{if((n.sceneMagic||[]).length>=100)fail('DND_SCENE_MAGIC');const e={id:request.id,name:spellId,targetId:'prop',point:copy(points[0]??from),level:profile.slotLevel,school:spell.school,expires:pending?null:complete+profile.duration.minutes,taskEffect:{mode:'transit',kind,owner:actorId,starts:complete,dc,concentrating:!pending&&profile.duration.concentration,points:copy(points),planes:[...planes],open:true,allowed:[...new Set([actorId,...request.invitedTargets||[]])],...(anchors?{anchors}:{}),...(pending?{pending:true,members:[...ids],destination:copy(destination),destinationPlane:plane}:{})}};n.sceneMagic=[...(n.sceneMagic||[]),e];out.effectId=e.id;return e;};
  if(kind==='recall'&&request.operation==='dedicate'){actorAt(n,actorId).recallSanctuary={point:copy(from),plane:originPlane};out.dedicated=true;}
  else if(kind==='teleport'||kind==='recall'||kind==='shift'){
   if(kind==='shift'&&request.unwillingTarget){const target=actorAt(n,ids[0]),roll=B.rollAttack(actorAt(n,actorId),target,{random,ability:grant.ability,attackKind:'spell',ranged:false,distanceFt:sceneDistance(world,from,transitPosition(n,ids[0],world)),attackerSeesTarget:true,sourceSeen:!B.invisible(actorAt(n,actorId))}).roll,hit=roll===20||roll!==1&&roll+(grant.attackBonus??dc-8)>=B.armorClass(target),saved=hit&&B.savingThrow(target,'cha',dc,{random,magical:true}).success,blocked=!T.acceptsSpell(target,profile.slotLevel);out.events.push({targetId:ids[0],roll,hit,saved,blocked});if(!hit||saved||blocked)ids=[];}
   if(kind==='teleport'){
    let outcome='mishap',count=0;while(outcome==='mishap'&&count<32){const roll=B.rollDie(100,random);outcome=teleportOutcome(request.familiarity,roll);out.events.push({roll,outcome});if(outcome==='mishap'){const amount=B.rollDamage(3,10,0,{random});for(const id of ids){const a=actorAt(n,id);if(a){const r=B.resolveTurnDamage(n,id,[{type:'force',amount,rolledDice:true}],{magical:true,spell:true,now,sourceActor:actorAt(n,actorId),random});B.copyDamageResult(a,r);}else {const prop=propAt(n,id);prop.object={...prop.object,magicalDamage:true};}out.events.push({targetId:id,damage:amount});}count++;}}
    out.outcome=outcome;
    if(outcome==='similar'){if(transitPoint(request.similarPoint,world))destination=request.similarPoint;else out.pending=true;}
    if(outcome==='off-target'){const distance=sceneDistance(world,from,destination)*B.rollDie(10,random)*B.rollDie(10,random)/100,angle=(B.rollDie(8,random)-1)*Math.PI/4;destination={...destination,x:destination.x+Math.sin(angle)*distance*.3048,z:destination.z-Math.cos(angle)*distance*.3048};out.offTargetFt=distance;}
    if(outcome==='mishap')out.pending=true;
   }
   if(ids.length&&!out.pending){const taken=[],planned=ids.map(id=>{const p=transitLanding(n,destination,id,plane,world,ids,taken);if(p)taken.push(p);return p;});if(planned.some(p=>!p))out.pending=true;else {taken.length=0;for(let i=0;i<ids.length;i++){const move=transitMove(n,ids[i],planned[i],plane,world,now,random,{ignore:ids,taken});if(!move.blocked)out.moves.push(move);else out.events.push({targetId:ids[i],blocked:true});}}}
   if(out.pending){points=[from,destination];planes=[originPlane,plane];add(true);}
  }else{
   if(kind==='gate'&&!request.deityAllows){out.blocked=true;actorAt(n,actorId).spellcasting.concentration=null;}
   else {const e=add();if(room&&!n.transitRooms?.some(r=>r.id===room.id))n.transitRooms=[...(n.transitRooms||[]),copy(room)];if(kind==='mansion')e.taskEffect.room=plane;if(kind==='room')e.taskEffect.room=plane;
    if(kind==='gate'&&request.summonTarget){const move=transitMove(n,request.summonTarget,points[0],planes[0],world,now,random);if(!move.blocked)out.moves.push(move);else out.events.push({targetId:request.summonTarget,blocked:true});}}
  }
  n.lastSpell.manual=false;n.lastSpell.moves=out.moves;n.lastSpell.events=out.events;n.lastSpell.scene=out;if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function endTransit(state,e,world=null,now=e.expires){
  const t=e.taskEffect,moves=[];
  if(t.kind==='mansion'){
   for(const id of ['player',...Object.keys(state.actors)])if(planeOf(state,id)===t.room){const p=world?transitLanding(state,t.points[0],id,t.planes[0],world,[],moves.map(m=>m.to)):t.points[0];const a=actorAt(state,id);a.scenePlane=t.planes[0];if(p&&id!=='player')a.mapParticipant.position=copy(p);if(!world||!p||id==='player')a.transitReturn={point:copy(p??t.points[0]),plane:t.planes[0],ready:!!world&&!!p};moves.push({id,to:copy(p??t.points[0]),plane:t.planes[0],kind:'teleport'});}
   for(const prop of state.sceneMagic||[])if(prop.object?.plane===t.room){const id='prop:'+prop.id,p=world?transitLanding(state,t.points[0],id,t.planes[0],world,[],moves.map(move=>move.to)):t.points[0];prop.point=copy(p??t.points[0]);prop.object.plane=t.planes[0];moves.push({id,to:copy(prop.point),plane:t.planes[0],kind:'teleport'});}
   state.transitRooms=(state.transitRooms||[]).filter(r=>r.id!==t.room);
  }
  state.sceneMagic=(state.sceneMagic||[]).filter(row=>row.id!==e.id);const a=actorAt(state,t.owner);if(t.concentrating&&a?.spellcasting?.concentration?.actionId===e.id)a.spellcasting.concentration=null;return moves;
 }
 function syncTransit(state,world,now){
  if(!world)return false;let changed=false;
  const pending=['player',...Object.keys(state.actors)].filter(id=>actorAt(state,id).transitReturn&&!actorAt(state,id).transitReturn.ready),taken=[];
  for(const id of pending){const a=actorAt(state,id),r=a.transitReturn,p=transitLanding(state,r.point,id,r.plane,world,pending,taken);if(!p)continue;taken.push(p);a.scenePlane=r.plane;if(id==='player')a.transitReturn={point:copy(p),plane:r.plane,ready:true};else {a.mapParticipant.position=copy(p);delete a.transitReturn;}changed=true;}
  for(const e of [...state.sceneMagic||[]])if(e.taskEffect?.mode==='transit'&&!taskActive(state,e,now)&&now>=e.taskEffect.starts){endTransit(state,e,world,now);changed=true;}return changed;
 }
 function releaseTransitActor(state,id){for(const e of [...state.sceneMagic||[]]){const t=e.taskEffect;if(t?.mode==='arcana'){if(t.owner===id||t.members.includes(id)){endArcana(state,e);}continue;}if(t?.mode!=='advanced')continue;if(t.owner===id||['breath','booming'].includes(t.kind)&&t.members.includes(id)){endTask(state,e);continue;}t.members=t.members.filter(x=>x!==id);if(t.data.records)delete t.data.records[id];for(const p of t.data.pillars||[])p.occupants=p.occupants.filter(x=>x!==id);if(t.data.secondary===id)delete t.data.secondary;}for(const e of [...state.sceneMagic||[]]){const t=e.taskEffect;if(t?.mode!=='transit')continue;if(t.owner===id)endTransit(state,e);else {t.allowed=t.allowed.filter(other=>other!==id);if(t.pending)t.members=t.members.filter(other=>other!==id);}}}
 function transitActions(state,e,id){const t=e.taskEffect;if(t?.mode!=='transit')return null;if(t.pending)return id===t.owner||t.members.includes(id)?['resolve']:[];if(t.kind==='stride')return id===t.owner?['stride','dismiss']:[];return ['cross',...(t.kind==='mansion'&&id===t.owner?['door']:[]),...(t.kind==='mansion'&&planeOf(state,id)===t.room?['meal']:[]),...(t.kind==='arcane'&&id===t.owner?['rotate']:[]),...(t.concentrating&&id===t.owner?['dismiss']:[])];}
 function transitAction(state,request,{world,random=Math.random}={}){
  const {revision,effectId,kind,now,actorId='player'}=request;if(!B.validState(state)||revision!==state.revision||request.confirmed!==true||!world||!Number.isFinite(now)||!heldConcentration(actorAt(state,actorId))&&kind!=='resolve')fail('DND_TRANSIT_TARGET');
  const n=copy(state);syncTransit(n,world,now);const e=taskEffects(n,now).find(e=>e.id===effectId&&e.taskEffect.mode==='transit');if(!e)fail('DND_TRANSIT_TARGET');const t=e.taskEffect,rule=D.spells[e.name].transit,from=transitPosition(n,actorId,world),sourcePlane=planeOf(n,actorId),out={effectId,kind,mode:'transit',moves:[]};if(!transitActions(n,e,actorId).includes(kind)||!from)fail('DND_TRANSIT_TARGET');
  if(kind==='dismiss'){endTransit(n,e,world,now);}
  else if(kind==='door'){const side=t.planes.indexOf(sourcePlane);if(side<0||sceneDistance(world,from,t.points[side])>30+1e-8)fail('DND_TRANSIT_TARGET');t.open=!t.open;out.open=t.open;}
  else if(kind==='rotate'){taskSpend(n,actorId,now,true);t.facing=((t.facing||0)+1)%4;out.facing=t.facing;}
  else if(kind==='meal'){const room=(n.transitRooms||[]).find(r=>r.id===t.room);if(sourcePlane!==t.room||!room||room.meals<=0)fail('DND_TRANSIT_TARGET');room.meals--;actorAt(n,actorId).nourishedUntil=Math.max(actorAt(n,actorId).nourishedUntil||0,now+1440);out.meals=room.meals;}
  else if(kind==='resolve'){
   if(request.equivalentDestination!==true||!transitPoint(request.point,world))fail('DND_TRANSIT_DESTINATION');const taken=[];for(const id of t.members){const move=transitMove(n,id,request.point,t.destinationPlane,world,now,random,{ignore:t.members,taken});if(move.unmapped)fail('DND_TRANSIT_DESTINATION');if(!move.blocked)out.moves.push(move);}endTransit(n,e,world,now);
  }else if(kind==='stride'){
   const a=transitPlant(n,request.entryObject,now),b=transitPlant(n,request.exitObject,now),turn=n.creatureTurns,key=turn?turn.round+':'+turn.at:Math.floor(now*10+1e-7);
   if(!a||!b||a===b||!a.object.plantSpecies||speciesKey(a.object.plantSpecies)!==speciesKey(b.object.plantSpecies)||planeOf(n,request.entryObject)!==sourcePlane||planeOf(n,request.exitObject)!==sourcePlane||sceneDistance(world,from,a.point)>5+1e-8||sceneDistance(world,a.point,b.point)>500+1e-8||t.stepKey===key)fail('DND_TRANSIT_DESTINATION');
   transitCost(n,actorId,5);const move=transitMove(n,actorId,b.point,sourcePlane,world,now,random);if(move.unmapped)fail('DND_TRANSIT_DESTINATION');if(!move.blocked)out.moves.push(move);t.stepKey=key;
  }else if(kind==='cross'){
   let side=t.planes[0]===sourcePlane&&sceneDistance(world,from,t.points[0])<=5+1e-8?0:t.planes[1]===sourcePlane&&sceneDistance(world,from,t.points[1])<=5+1e-8?1:-1;
   if(side<0||rule.oneWay&&side===1||!t.open||t.kind==='mansion'&&side===0&&!t.allowed.includes(actorId)||t.kind==='arcane'&&request.approachFront!==true)fail('DND_TRANSIT_DESTINATION');
   if(t.anchors&&t.anchors.some(id=>!transitPlant(n,id,now)))fail('DND_TRANSIT_DESTINATION');transitCost(n,actorId,rule.travelFt??5);const move=transitMove(n,actorId,t.points[1-side],t.planes[1-side],world,now,random);if(move.unmapped)fail('DND_TRANSIT_DESTINATION');if(!move.blocked)out.moves.push(move);
  }else fail('DND_TRANSIT_TARGET');n.revision++;n.lastTask=out;if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 const journeyRule=e=>D.spells[e?.name]?.journey;
 const journeyMembers=(s,e)=>e.taskEffect.members.filter(id=>actorAt(s,id));
 function removeJourneyStatus(state,e,id){const a=actorAt(state,id);if(a?.warlockEffects?.[e.name]?.actionId===e.id)removeWarlockEffect(a,e.name);}
 function journeyStatus(state,e,id){
  const t=e.taskEffect,rule=journeyRule(e),phase=t.phased.includes(id),cloud=rule.kind==='cloud'&&t.forms[id]!=='body',transition=t.changes[id],expires=e.expires??Number.MAX_SAFE_INTEGER;
  removeWarlockEffect(actorAt(state,id),e.name);
  const status={kind:'status',...(phase?{conditions:['invisible'],speedZero:true,allDamageImmunity:true,cannotAttack:true,cannotCast:true,divinationProtected:true}:{}),...(rule.kind==='flight'||cloud?{flightSpeed:rule.speedFt,flying:cloud||t.altitudes[id]>0}:{}),...(cloud?{cannotAttack:true,cannotCast:true,nonmagicalAttackResistances:['bludgeoning','piercing','slashing']}:{}),...(transition?{conditions:['incapacitated'],speedZero:true}:{}),...(rule.kind==='fall'?{safeFall:true}: {})};
  applyStatus(state,id,D.spells[e.name],status,{owner:t.owner,actionId:e.id,level:e.level,now:t.starts,dc:t.dc,duration:{minutes:Math.max(.001,expires-t.starts),concentration:t.concentrating},random:()=>0});
  if(phase)actorAt(state,id).scenePocket=e.id;else if(actorAt(state,id).scenePocket===e.id)delete actorAt(state,id).scenePocket;
 }
 function castSceneJourney(state,request,{world,random}){
  const {actorId,spellId,now}=request,spell=spellDefinition(spellId,request),rule=spell.journey,owner=actorAt(state,actorId),from=world&&taskPoint(state,actorId,world),grant=grants(owner).find(g=>g.id===spellId&&g.origin===request.origin);
  if(!B.validState(state)||!from||!heldConcentration(owner)||!grant)fail('DND_SCENE_JOURNEY');
  const profile=P.resolve(owner,spellId,{slotLevel:request.slotLevel,metamagic:request.metamagic,ability:grant.ability}),dc=grant.dc??8+profile.modifier+Math.ceil(owner.level/4)+1,complete=now+(spell.automatic_long_cast||0)+(request.ritual?10.1:0);
  let members=request.journeyTargets??[actorId],point=from,area=null;
  if(rule.kind==='gravity'){
   const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial,G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea;
   point=request.point;if(!point||!world.point(point)||sceneDistance(world,from,point)>profile.range.feet+1e-8||world.canAffect(from,point)!==true)fail('DND_SCENE_JOURNEY');area=W.area(spell,from,point,world,profile).spec;
   const volume=G.create(area);members=['player',...Object.keys(state.actors)].filter(id=>{const p=taskPoint(state,id,world);return actorAt(state,id)?.hp>0&&p&&volume.contains(world.point(p));});
  }else{
   const count=rule.count&&typeof rule.count==='object'?P.scalar(rule.count,{slotLevel:profile.slotLevel,baseLevel:spell.level}):rule.count;
   if(!Array.isArray(members)||!members.length||members.length>count||new Set(members).size!==members.length)fail('DND_SCENE_JOURNEY');
   if(rule.kind==='cloud'&&!members.includes(actorId))fail('DND_SCENE_JOURNEY');
   if(['blink','stone','time'].includes(rule.kind)&&(members.length!==1||members[0]!==actorId)||rule.kind==='ethereal'&&profile.slotLevel===7&&(members.length!==1||members[0]!==actorId)||rule.kind==='maze'&&members.includes(actorId))fail('DND_SCENE_JOURNEY');
   for(const id of members){const a=actorAt(state,id),p=taskPoint(state,id,world);if(!a?.hp||!p||sceneDistance(world,from,p)>rule.rangeFt+1e-8||world.canAffect(from,p)!==true||id!==actorId&&['fall','cloud','maze'].includes(rule.kind)&&(world.canSee(from,p)!==true||B.invisible(a)||owner.conditions?.includes('blinded')))fail('DND_SCENE_JOURNEY');if(['flight','cloud','ethereal'].includes(rule.kind)&&id!==actorId&&!request.willingTargets?.includes(id))fail('DND_SCENE_JOURNEY');if(rule.kind==='fall'&&!request.fallingTargets?.includes(id))fail('DND_SCENE_JOURNEY');}
  }
  if(rule.kind==='stone'){const p=utilityObject(state,request.targetId,now);if(p?.object?.material!=='stone'||!(p.object.sizeFt>=5)||sceneDistance(world,from,p.point)>5+1e-8)fail('DND_SCENE_JOURNEY');point=p.point;}
  if(rule.kind==='time'&&(!state.creatureTurns?.active||state.creatureTurns.order[state.creatureTurns.at]!==actorId))fail('DND_SCENE_JOURNEY');
  if(rule.kind==='ethereal'&&request.borderEthereal!==true)fail('DND_SCENE_JOURNEY');
  const n=cast(state,{...request,sceneTargets:true,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{dm:true,scene:true,random});if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  if((n.sceneMagic||[]).length>=100)fail('DND_SCENE_MAGIC');
  const t={mode:'journey',kind:rule.kind,owner:actorId,starts:complete,dc,concentrating:profile.duration.concentration,members:[...members],phased:[],altitudes:{},origins:{},forms:{},changes:{},...(rule.kind==='time'?{remaining:B.rollDie(4,random)+1,started:false,origin:copy(from)}:{}),...(area?{area}:{}),...(rule.kind==='stone'?{anchor:request.targetId}:{})};
  const e={id:request.id,name:spellId,targetId:'prop',point:copy(point),school:spell.school,level:profile.slotLevel,expires:rule.kind==='time'?null:complete+profile.duration.minutes,taskEffect:t};
  n.sceneMagic=[...(n.sceneMagic||[]),e];const blocked=[];
  for(const id of members){
   if(!T.acceptsSpell(actorAt(n,id),profile.slotLevel)||rule.kind==='gravity'&&(Object.values(actorAt(n,id).warlockEffects||{}).some(status=>status.flying)||actorAt(n,id).chainBond?.activeMode==='fly'||[n.player,...Object.values(n.actors)].some(caster=>caster.spellcasting?.concentration?.spellId==='levitate'&&caster.spellcasting.concentration.targets?.includes(id)&&heldConcentration(caster)))){blocked.push(id);continue;}
   t.origins[id]=copy(taskPoint(state,id,world));t.altitudes[id]=rule.kind==='gravity'?100:rule.kind==='fall'?request.heightFt??60:0;t.forms[id]=rule.kind==='cloud'?'cloud':'body';
   if(!Number.isFinite(t.altitudes[id])||t.altitudes[id]<0||t.altitudes[id]>100000)fail('DND_SCENE_JOURNEY');
   if(['ethereal','stone','maze'].includes(rule.kind))t.phased.push(id);
   if(rule.kind==='gravity'&&request.grabTargets?.includes(id)&&B.savingThrow(actorAt(n,id),'dex',dc,{random,magical:true}).success)t.altitudes[id]=0;
   journeyStatus(n,e,id);
  }
  t.members=t.members.filter(id=>!blocked.includes(id));if(t.concentrating)actorAt(n,actorId).spellcasting.concentration.targets=[...new Set([actorId,...t.members])];
  if(rule.kind==='time')t.observed=timeStopSnapshot(n,actorId);
  n.lastSpell.manual=false;n.lastSpell.scene={kind:'journey',effectId:e.id,spellId,members:t.members,blocked,...(rule.kind==='time'?{turns:t.remaining}:{})};if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function timeStopSnapshot(state,owner){return JSON.stringify([['player',state.player],...Object.entries(state.actors)].filter(([id])=>id!==owner).map(([id,a])=>[id,a.hp,a.temporaryHp,a.conditions,a.mapParticipant?.position,a.warlockEffects]));}
 function journeyFall(state,id,feet,now,random){
  const a=actorAt(state,id),safe=Object.values(a.warlockEffects||{}).some(e=>e.safeFall&&(e.expires==null||e.expires>now));
  if(safe||feet<10)return {damage:0,safe};
  const result=B.resolveTurnDamage(state,id,[{type:'bludgeoning',amount:B.rollDamage(Math.min(20,Math.floor(feet/10)),6,0,{random}),rolledDice:true}],{magical:false,now,random});B.copyDamageResult(a,result);if(result.damage>0)a.conditions=[...new Set([...(a.conditions||[]),'prone'])];return {damage:result.damage,safe:false};
 }
 function endJourney(state,e,{now=e.expires??e.taskEffect.starts,random=Math.random,fall=true}={}){
  const t=e.taskEffect;
  state.sceneMagic=(state.sceneMagic||[]).filter(x=>x.id!==e.id);
  for(const id of journeyMembers(state,e)){
   const a=actorAt(state,id);if(a.scenePocket===e.id)delete a.scenePocket;removeJourneyStatus(state,e,id);const replacement=taskEffects(state,now,e.name).filter(other=>other.taskEffect.mode==='journey'&&other.taskEffect.members.includes(id)).at(-1);if(replacement){replacement.taskEffect.altitudes[id]=Math.max(replacement.taskEffect.altitudes[id],t.altitudes[id]);journeyStatus(state,replacement,id);}
   if(t.phased.includes(id)&&id!=='player'&&a.mapParticipant)a.mapParticipant.position=copy(t.origins[id]);
   if(fall&&t.altitudes[id]>0){if(t.kind==='cloud')a.safeDescent={feet:t.altitudes[id],until:now+1};else if(!Object.values(a.warlockEffects||{}).some(status=>status.flying||status.allDamageImmunity))journeyFall(state,id,t.altitudes[id],now,random);}
  }
  const a=actorAt(state,t.owner);if(t.concentrating&&a?.spellcasting?.concentration?.actionId===e.id)a.spellcasting.concentration=null;
 }
 function breakTimeStop(state,targetId=null){let ended=false;for(const e of [...state.sceneMagic||[]])if(e.taskEffect?.mode==='journey'&&e.taskEffect.kind==='time'&&(targetId===null||targetId!==e.taskEffect.owner)){endJourney(state,e);ended=true;}return ended;}
 function syncJourneys(state,world,now,random=Math.random){
  let changed=false;
  for(const e of [...state.sceneMagic||[]]){
   const t=e.taskEffect;if(t?.mode!=='journey'||!Number.isFinite(now)||now<t.starts)continue;
   if(t.kind==='time'&&!actorAt(state,t.owner)?.hp||!taskActive(state,e,now)||t.kind==='time'&&(timeStopSnapshot(state,t.owner)!==t.observed||world&&sceneDistance(world,taskPoint(state,t.owner,world),t.origin)>1000)){endJourney(state,e,{now,random});changed=true;continue;}
   for(const id of journeyMembers(state,e)){
    if(t.changes[id]&&now>=t.changes[id].until){t.forms[id]=t.changes[id].form;delete t.changes[id];journeyStatus(state,e,id);changed=true;}
   }
  }
  for(const a of [state.player,...Object.values(state.actors)])if(a.safeDescent&&now>=a.safeDescent.until){const remaining=Math.max(0,a.safeDescent.feet-600);delete a.safeDescent;if(remaining>0){const id=a===state.player?'player':Object.keys(state.actors).find(id=>state.actors[id]===a);journeyFall(state,id,remaining,now,random);}changed=true;}
  return changed;
 }
 function journeyTurn(state,id,phase,random=Math.random,world=null){
  const events=[];
  for(const e of [...state.sceneMagic||[]]){
   const t=e.taskEffect;if(t?.mode!=='journey')continue;
   if(t.kind==='time'&&t.owner===id&&phase==='end'){
    if(!t.started){t.started=true;}else t.remaining--;
    if(t.remaining>0){state.creatureTurns.at--;state.creatureTurns.zoneEpoch=(state.creatureTurns.zoneEpoch||0)+1;events.push({id:'time-stop',remaining:t.remaining});}else endJourney(state,e,{fall:false});
   }
   if(t.kind==='blink'&&t.members.includes(id)){
    if(phase==='end'&&!t.phased.includes(id)){const current=world?scenePoint(state,id,world):actorAt(state,id)?.mapParticipant?.position;if(current)t.origins[id]=copy(current);delete t.returnUntil;const roll=B.rollDie(20,random);if(roll>=11){t.phased.push(id);journeyStatus(state,e,id);}events.push({id:'blink',roll,phased:t.phased.includes(id)});}
    if(phase==='start'&&t.phased.includes(id)){t.phased=t.phased.filter(x=>x!==id);journeyStatus(state,e,id);t.returnUntil=id;events.push({id:'blink-return',actorId:id});}
   }
   if(t.kind==='fall'&&phase==='end'&&t.members.includes(id)){t.altitudes[id]=Math.max(0,t.altitudes[id]-60);if(!t.altitudes[id]){removeWarlockEffect(actorAt(state,id),e.name);removeJourneyMember(t,id);if(!t.members.length)endJourney(state,e,{fall:false});events.push({id:'feather-fall-land',actorId:id});}}
  }return events;
 }
 function removeJourneyMember(t,id){t.members=t.members.filter(x=>x!==id);t.phased=t.phased.filter(x=>x!==id);for(const key of ['origins','altitudes','forms','changes'])delete t[key][id];if(t.returnUntil===id)delete t.returnUntil;}
 function journeyActions(state,e,id,now){
  const t=e.taskEffect;if(t?.mode!=='journey')return null;
  if(t.kind==='maze')return ['escape'];if(t.kind==='gravity')return ['dismiss'];if(t.kind==='time')return ['dismiss'];
  if(t.kind==='flight')return ['altitude','land','dismiss'];if(t.kind==='fall')return ['land'];
  if(t.kind==='cloud')return [t.forms[id]==='body'?'cloud':'body','altitude','land'];
  if(t.kind==='blink')return [...(t.returnUntil===id?['return']:[]),'dismiss'];if(t.kind==='ethereal')return ['phase-move',...(id===t.owner?['return']:[])];return ['return','dismiss'];
 }
 function journeyAction(state,request,{world,random=Math.random}={}){
  const {revision,effectId,kind,now,actorId='player'}=request;
  if(!B.validState(state)||revision!==state.revision||request.confirmed!==true||!world||!Number.isFinite(now))fail('DND_SCENE_JOURNEY');
  const n=copy(state);syncJourneys(n,world,now,random);const e=taskEffects(n,now).find(e=>e.id===effectId&&e.taskEffect.mode==='journey');if(!e)fail('DND_SCENE_JOURNEY');
  const t=e.taskEffect,rule=journeyRule(e),a=actorAt(n,actorId),out={effectId,kind,mode:'journey'};if(!a?.hp||!journeyActions(n,e,actorId,now).includes(kind)||!t.members.includes(actorId)&&!(kind==='dismiss'&&t.owner===actorId))fail('DND_SCENE_JOURNEY');
  if(kind==='dismiss'){if(actorId!==t.owner)fail('DND_SCENE_JOURNEY');if(!['flight','gravity'].includes(t.kind))taskSpend(n,actorId,now);endJourney(n,e,{now,random});}
  else if(t.kind==='maze'&&kind==='escape'){
   taskSpend(n,actorId,now);const roll=B.rollDie(20,random),total=roll+Math.floor((a.abilities.int-10)/2);out.roll=roll;out.total=total;out.success=a.bestiaryId==='minotaur'||a.bestiaryId==='goristro'||total>=rule.escapeDc;if(out.success)endJourney(n,e,{now,random,fall:false});
  }else if(kind==='altitude'||kind==='land'&&['flight','cloud'].includes(t.kind)){
   const heightFt=kind==='land'?0:request.heightFt;
   if(!Number.isFinite(heightFt)||heightFt<0||heightFt>100000||!['flight','cloud'].includes(t.kind)||t.kind==='cloud'&&t.forms[actorId]!=='cloud'||t.changes[actorId])fail('DND_SCENE_JOURNEY');
   if(B.movementSpeed(a)<=0||Object.values(a.warlockEffects||{}).some(status=>status.grounded))fail('DND_SPELL_UNAVAILABLE');const distance=Math.abs(heightFt-t.altitudes[actorId]);if(!distance)fail('DND_SCENE_JOURNEY');
   if(n.creatureTurns){if(!n.creatureTurns.active||n.creatureTurns.order[n.creatureTurns.at]!==actorId)fail('DND_SPELL_UNAVAILABLE');const motion=typeof module==='object'&&module.exports?require('./fh-dnd-movement-feats.js'):globalThis.FHDndMovementFeats,flyer=copy(a);flyer.warlockEffects[e.name].flying=true;const speed=B.movementSpeed(flyer),limit=actorId==='player'?speed-(motion?.budget(n).used||0):speed-(n.creatureTurns.practiceMovedFt||0);if(distance>limit+1e-8)fail('DND_SPELL_UNAVAILABLE');if(actorId==='player'){const m=n.creatureTurns.tacticalMovement||(n.creatureTurns.tacticalMovement={feet:0,roughFeet:0,straight:0});m.feet+=distance;}else n.creatureTurns.practiceMovedFt=(n.creatureTurns.practiceMovedFt||0)+distance;}
   t.altitudes[actorId]=heightFt;journeyStatus(n,e,actorId);out.heightFt=heightFt;
  }else if(kind==='land'){
   if(t.phased.includes(actorId))fail('DND_SCENE_JOURNEY');const height=t.altitudes[actorId];out.fall=journeyFall(n,actorId,height,now,random);t.altitudes[actorId]=0;if(t.kind==='fall'){removeWarlockEffect(a,e.name);removeJourneyMember(t,actorId);}else journeyStatus(n,e,actorId);
  }else if(kind==='body'||kind==='cloud'){
   if(t.changes[actorId]||t.forms[actorId]===kind)fail('DND_SCENE_JOURNEY');taskSpend(n,actorId,now);t.changes[actorId]={form:kind,until:now+1};journeyStatus(n,e,actorId);out.until=now+1;
  }else if(kind==='phase-move'){
   if(t.kind!=='ethereal'||!t.phased.includes(actorId)||!request.point)fail('DND_SCENE_JOURNEY');const from=t.origins[actorId],to=request.point;if(to.floor!==from.floor||!world.point(to))fail('DND_SCENE_JOURNEY');
   const traveler=copy(a);removeWarlockEffect(traveler,e.name);const speed=B.movementSpeed(traveler),distance=sceneDistance(world,from,to)+Math.abs((world.point(from).y||0)-(world.point(to).y||0))/.3048;
   if(!Number.isFinite(distance)||distance<=0)fail('DND_SCENE_JOURNEY');if(n.creatureTurns){const turn=n.creatureTurns;if(!turn.active||turn.order[turn.at]!==actorId)fail('DND_SPELL_UNAVAILABLE');const motion=typeof module==='object'&&module.exports?require('./fh-dnd-movement-feats.js'):globalThis.FHDndMovementFeats,used=actorId==='player'?motion?.budget(n).used||0:turn.practiceMovedFt||0,limit=speed*(1+(turn.dashAction?1:0)+(turn.bonusDashAction?1:0));if(distance>limit-used+1e-8)fail('DND_SPELL_UNAVAILABLE');if(actorId==='player'){const m=turn.tacticalMovement||(turn.tacticalMovement={feet:0,roughFeet:0,straight:0});m.feet+=distance;}else turn.practiceMovedFt=used+distance;}else {if(distance>speed+1e-8)fail('DND_SPELL_UNAVAILABLE');taskSpend(n,actorId,now);}
   t.origins[actorId]=copy(to);if(actorId!=='player')a.mapParticipant.position=copy(to);out.moves=[{id:actorId,to:copy(to),kind:'phase'}];
  }else if(kind==='return'){
   const origin=t.origins[actorId],to=request.point??origin;if(!to||to.floor!==origin.floor||world.canOccupy(to)!==true||t.kind==='blink'&&(sceneDistance(world,origin,to)>10+1e-8||world.canSee(origin,to)!==true)||t.kind==='stone'&&sceneDistance(world,e.point,to)>5+1e-8||t.kind==='ethereal'&&sceneDistance(world,origin,to)>5+1e-8)fail('DND_SCENE_JOURNEY');
   if(t.kind==='ethereal'){taskSpend(n,actorId,now);out.moves=t.members.map(id=>({id,to:copy(id===actorId?to:t.origins[id]),kind:'teleport'}));t.origins[actorId]=copy(to);endJourney(n,e,{now,random,fall:false});}else if(t.kind==='blink'){delete t.returnUntil;}else {removeJourneyMember(t,actorId);if(a.scenePocket===e.id)delete a.scenePocket;removeWarlockEffect(a,e.name);}
   if(t.kind!=='ethereal'){if(actorId!=='player')a.mapParticipant.position=copy(to);out.moves=[{id:actorId,to:copy(to),kind:'teleport'}];}
  }else fail('DND_SCENE_JOURNEY');
  if(!t.members.length)endJourney(n,e,{now,random,fall:false});n.revision++;n.lastTask=out;if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 // Operaciones persistentes de información, objetos vinculados y espacios de escena.
 function taskActive(state,e,now){
  const t=e?.taskEffect,a=actorAt(state,t?.owner);
  return !!t&&Number.isFinite(now)&&t.starts<=now&&(e.expires===null||e.expires>now)&&(!t.concentrating||heldConcentration(a)&&a.spellcasting?.concentration?.actionId===e.id);
 }
 function taskEffects(state,now,spellId=null){return (state.sceneMagic||[]).filter(e=>taskActive(state,e,now)&&(!spellId||e.name===spellId));}
 function taskPoint(state,id,world){const p=propAt(state,id),a=actorAt(state,id);return p?.sceneStorage||a?.scenePocket?null:scenePoint(state,id,world);}
 function taskTarget(state,id,owner,world,range,now,{sight=true,thoughts=false}={}){
  const a=actorAt(state,id),from=taskPoint(state,owner,world),to=taskPoint(state,id,world);
  if(!a?.hp||id===owner||!from||!to||sceneDistance(world,from,to)>range+1e-8||sight&&(world.canSee(from,to)!==true||B.invisible(a)||actorAt(state,owner)?.conditions?.includes('blinded'))||!thoughts&&world.canAffect(from,to)!==true)fail('DND_SCENE_TASK');
  if(thoughts){
   if(a.abilities.int<=3||Object.values(a.warlockEffects||{}).some(e=>e.mindProtected)||divinationBlocked(state,id,now,world))fail('DND_SCENE_TASK');
   const barriers=world.senseBarriers?.(from,to);
   if(Array.isArray(barriers)?barriers.some(b=>b.material==='lead'&&b.inches>0||b.inches>=({stone:24,metal:2}[b.material]??Infinity)):world.canAffect(from,to)!==true)fail('DND_SCENE_TASK');
  }
  return a;
 }
 function castSceneTask(state,request,{world,random}){
  const {actorId,spellId,targetId,now}=request,spell=spellDefinition(spellId,request),rule=spell.task,mode=rule.mode,caster=actorAt(state,actorId),from=world&&taskPoint(state,actorId,world);
  if(!B.validState(state)||!from||!heldConcentration(caster))fail('DND_SCENE_TASK');
  const grant=grants(caster).find(g=>g.id===spellId&&g.origin===request.origin);if(!grant)fail('DND_SPELL_UNKNOWN');
  const profile=P.resolve(caster,spellId,{slotLevel:request.slotLevel,metamagic:request.metamagic,ability:grant.ability}),complete=now+(spell.automatic_long_cast||0)+(request.ritual?(spell.automatic_long_cast?10:10.1):0),dc=grant.dc??8+profile.modifier+Math.ceil(caster.level/4)+1;
  const t={mode,owner:actorId,starts:complete,concentrating:profile.duration.concentration,dc},target=actorAt(state,targetId),object=propAt(state,targetId);
  let point=from,expires=profile.duration.permanent?null:complete+profile.duration.minutes;
  if(mode==='thoughts'){
   taskTarget(state,targetId,actorId,world,rule.rangeFt,now,{thoughts:true});if(!target.languages?.length&&request.speaksLanguage!==true)fail('DND_SCENE_TASK');Object.assign(t,{targetId,detected:[],speakers:[targetId],probing:false,description:sceneWords(request.description)});
  }else if(mode==='memory'){
   taskTarget(state,targetId,actorId,world,rule.rangeFt,now);
   const ageMax=P.threshold({5:1440,6:10080,7:43200,8:525600,9:1e12},profile.slotLevel);
   if(!Number.isFinite(request.memoryAgeMinutes)||request.memoryAgeMinutes<0||request.memoryAgeMinutes>ageMax||!Number.isFinite(request.memoryLengthMinutes)||request.memoryLengthMinutes<=0||request.memoryLengthMinutes>10||request.understands!==true||target.conditions?.includes('deafened')||world.canHear?.(from,taskPoint(state,targetId,world))===false)fail('DND_SCENE_TASK');
   Object.assign(t,{targetId,description:sceneWords(request.description),completes:complete+1,memoryAgeMinutes:request.memoryAgeMinutes,memoryLengthMinutes:request.memoryLengthMinutes});
  }else if(mode==='dream'){
   if(!target?.hp||targetId===actorId||request.familiar!==true||request.samePlane!==true||request.sleeps!==true)fail('DND_SCENE_TASK');
   const messengerId=request.messengerId??actorId,messenger=actorAt(state,messengerId);
   if(!messenger?.hp||messengerId!==actorId&&(request.messengerWilling!==true||!taskPoint(state,messengerId,world)||sceneDistance(world,from,taskPoint(state,messengerId,world))>5+1e-8))fail('DND_SCENE_TASK');
   Object.assign(t,{targetId,messengerId,nightmare:request.nightmare===true,description:sceneWords(request.description,request.nightmare?rule.maxWords:Infinity),contact:false,materialConnection:request.materialConnection===true});
  }else if(mode==='messenger'){
   taskTarget(state,targetId,actorId,world,rule.rangeFt,now);
   const size=String(target.size??D.monsters[target.bestiaryId]?.size??'').toLowerCase();
   if(target.creatureType!=='beast'||size!=='tiny'||request.foodOffered!==true||request.familiar!==true||!Number.isFinite(request.distanceMiles)||request.distanceMiles<0||request.distanceMiles>10000)fail('DND_SCENE_TASK');
   const flying=Number.parseFloat(D.monsters[target.bestiaryId]?.speed?.fly)>0;
   Object.assign(t,{targetId,message:sceneWords(request.message,rule.maxWords),destination:sceneWords(request.destination),recipient:sceneWords(request.recipient),arrivalAt:complete+request.distanceMiles/(flying?50:25)*1440,delivered:false});
  }else if(mode==='strand'){
   Object.assign(t,{description:sceneWords(request.description)});
  }else if(mode==='path'){
   if(request.familiar!==true||request.samePlane!==true||request.specificLocation!==true||request.destinationObject!==true||!request.point||!world.point(request.point))fail('DND_SCENE_TASK');
   Object.assign(t,{destination:sceneWords(request.destination),destinationPoint:copy(request.point)});
  }else if(mode==='summons'||mode==='chest'){
   if(!object||object.sceneStorage||!utilityObject(state,targetId,now)||sceneDistance(world,from,object.point)>rule.rangeFt+1e-8||world.canAffect(from,object.point)!==true)fail('DND_SCENE_TASK');
   const o=object.object||{};
   if(mode==='summons'&&(!Number.isFinite(o.weightLb)||o.weightLb<0||o.weightLb>10||!Number.isFinite(o.sizeFt)||o.sizeFt<=0||o.sizeFt>6)||mode==='chest'&&(request.replicaPresent!==true||request.nonlivingContents!==true||!Number.isFinite(request.contentsCubicFt)||request.contentsCubicFt<0||request.contentsCubicFt>12))fail('DND_SCENE_TASK');
   if((state.sceneMagic||[]).some(e=>e.taskEffect?.anchor===targetId&&['chest','summons'].includes(e.taskEffect.mode)))fail('DND_SCENE_TASK');
   Object.assign(t,{anchor:targetId,...(mode==='chest'?{hidden:true,daysChecked:0,contentsCubicFt:request.contentsCubicFt}:{gemIntact:true})});expires=null;point=object.point;
  }else if(mode==='passage'){
   if(!object||object.sceneStorage||!['wood','stone','earth'].includes(object.object?.material)||sceneDistance(world,from,object.point)>rule.rangeFt+1e-8||world.canSee(from,object.point)!==true||!Number.isFinite(request.depthFt)||request.depthFt<=0||request.depthFt>20||!Number.isFinite(request.widthFt)||request.widthFt<=0||request.widthFt>5||!Number.isFinite(request.heightFt)||request.heightFt<=0||request.heightFt>8)fail('DND_SCENE_TASK');
   if(!request.point||request.point.floor!==object.point.floor||sceneDistance(world,object.point,request.point)>request.depthFt+1e-8||sceneDistance(world,object.point,request.point)<.1||world.canOccupy(request.point)!==true)fail('DND_SCENE_TASK');Object.assign(t,{anchor:targetId,depthFt:request.depthFt,widthFt:request.widthFt,heightFt:request.heightFt,exitPoint:copy(request.point)});point=object.point;
  }else if(mode==='pocket'){
   if(!object||object.sceneStorage||object.object?.material!=='cloth'||!Number.isFinite(object.object?.sizeFt)||object.object.sizeFt<=0||object.object.sizeFt>60||sceneDistance(world,from,object.point)>5+1e-8||world.canAffect(from,object.point)!==true)fail('DND_SCENE_TASK');
   Object.assign(t,{anchor:targetId,members:[],ropeUp:false});point=object.point;
  }else fail('DND_SCENE_TASK');
  const n=cast(state,{...request,sceneTargets:true,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{dm:true,scene:true,random});if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  if((n.sceneMagic||[]).length>=100)fail('DND_SCENE_MAGIC');
  const e={id:request.id,name:spellId,targetId:'prop',point:copy(point),school:spell.school,level:profile.slotLevel,expires,taskEffect:t};n.sceneMagic=[...(n.sceneMagic||[]),e];
  if(mode==='memory'){
   const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
   const blocked=E.conditionImmune(target,'charmed',caster)||!T.acceptsSpell(target,profile.slotLevel),saved=!blocked&&B.savingThrow(actorAt(n,targetId),'wis',dc,{magical:true,conditions:['charmed'],advantage:request.fighting===true||!!state.creatureTurns&&target.mapParticipant?.relation==='hostile',random}).success;
   if(blocked||saved){n.sceneMagic.pop();actorAt(n,actorId).spellcasting.concentration=null;n.lastSpell.scene={kind:'task',mode,blocked,saved};n.lastSpell.manual=false;return n;}
   applyStatus(n,targetId,spell,{kind:'status',conditions:['charmed','incapacitated'],endOnDamage:true},{owner:actorId,actionId:e.id,level:profile.slotLevel,now:complete,dc,duration:{minutes:1,concentration:true},random});actorAt(n,actorId).spellcasting.concentration.targets=[targetId];
  }
  if(mode==='messenger'&&!applyStatus(n,targetId,spell,{kind:'status',condition:'charmed'},{owner:actorId,actionId:e.id,level:profile.slotLevel,now:complete,dc,duration:profile.duration,random})){n.sceneMagic.pop();n.lastSpell.manual=false;n.lastSpell.scene={kind:'task',mode,blocked:true};return n;}
  if(mode==='chest')propAt(n,targetId).sceneStorage=e.id;
  if(mode==='dream')applyStatus(n,t.messengerId,spell,{kind:'status',speedZero:true,cannotAttack:true,cannotCast:true},{owner:actorId,actionId:e.id,level:profile.slotLevel,now:complete,dc,duration:profile.duration,random});
  n.lastSpell.manual=false;n.lastSpell.scene={kind:'task',spellId,mode,effectId:e.id,...(mode==='thoughts'?{description:t.description}:{})};if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function taskSpend(state,id,now,bonus=false){
  const a=actorAt(state,id),turn=state.creatureTurns;
  if(!a?.hp||!heldConcentration(a))fail('DND_SPELL_UNAVAILABLE');
  if(turn){const key=bonus?'bonusActionsUsed':'actionsUsed';if(!turn.active||turn.order[turn.at]!==id||turn[key]?.includes(id)||!B.turnChoiceAllowed(state,id,bonus?'bonus':'action')||bonus&&!B.bonusActionAvailable(state,id))fail('DND_SPELL_UNAVAILABLE');turn[key]=[...(turn[key]||[]),id];}
  else {if(now<(a.sceneTaskAt??-Infinity)+.1-1e-8)fail('DND_SPELL_UNAVAILABLE');a.sceneTaskAt=now;}
 }
 function endTask(state,e){
  if(e.taskEffect?.mode==='arcana'){endArcana(state,e);return;}
  if(e.taskEffect?.mode==='advanced'){const t=e.taskEffect;for(const a of [state.player,...Object.values(state.actors)])if(a.warlockEffects?.[e.name]?.actionId===e.id)removeWarlockEffect(a,e.name);const owner=actorAt(state,t.owner);if(owner?.spellcasting?.concentration?.actionId===e.id)owner.spellcasting.concentration=null;state.sceneMagic=state.sceneMagic.filter(x=>x.id!==e.id);return;}
  if(e.taskEffect?.mode==='transit'){endTransit(state,e);return;}
  if(e.taskEffect?.mode==='journey'){endJourney(state,e);return;}
  const t=e.taskEffect;
  if(t.mode==='pocket')for(const id of t.members){const a=actorAt(state,id);if(a?.scenePocket===e.id){delete a.scenePocket;removeWarlockEffect(a,e.name);if(id!=='player'&&a.mapParticipant)a.mapParticipant.position=copy(e.point);}}
  if(t.mode==='chest'){const p=propAt(state,t.anchor);if(p?.sceneStorage===e.id)p.sceneStorage=t.hidden?'lost:'+e.id:undefined;}
  if(t.mode==='messenger')removeWarlockEffect(actorAt(state,t.targetId),e.name);
  if(t.mode==='dream')removeWarlockEffect(actorAt(state,t.messengerId),e.name);
  if(t.mode==='memory')removeWarlockEffect(actorAt(state,t.targetId),e.name);
  const owner=actorAt(state,t.owner);if(t.concentrating&&owner?.spellcasting?.concentration?.actionId===e.id)owner.spellcasting.concentration=null;
  state.sceneMagic=state.sceneMagic.filter(x=>x.id!==e.id);
 }
 function syncSceneTasks(state,world,now,random=Math.random){
  let changed=syncArcana(state,world,now,random);changed=syncAdvanced(state,world,now,random)||changed;changed=syncJourneys(state,world,now)||changed;changed=syncTransit(state,world,now)||changed;
  for(const e of [...state.sceneMagic||[]]){
   const t=e.taskEffect;if(!t||['journey','transit','advanced','arcana'].includes(t.mode)||now<t.starts)continue;
   if(t.mode==='memory'){
    const target=actorAt(state,t.targetId),owner=actorAt(state,t.owner),c=owner?.spellcasting?.concentration;
    if(target?.warlockEffects?.[e.name]?.actionId===e.id&&heldConcentration(owner)&&c?.actionId===e.id&&now>=t.completes&&c.expires>=t.completes){target.alteredMemories=[...(target.alteredMemories||[]),{description:t.description,ageMinutes:t.memoryAgeMinutes,lengthMinutes:t.memoryLengthMinutes,owner:t.owner}].slice(-50);endTask(state,e);changed=true;continue;}
    if(!target?.warlockEffects?.[e.name]){endTask(state,e);changed=true;continue;}
   }
   if(!taskActive(state,e,now)){endTask(state,e);changed=true;}
  }return changed;
 }
 function taskAction(state,request,{world,random=Math.random}={}){
  const {revision,effectId,kind,now,actorId='player'}=request;
  if(!B.validState(state)||revision!==state.revision||request.confirmed!==true||!world||!Number.isFinite(now))fail('DND_SCENE_TASK');
  const n=copy(state);syncSceneTasks(n,world,now);const e=taskEffects(n,now).find(e=>e.id===effectId);if(!e)fail('DND_SCENE_TASK');
  const t=e.taskEffect,owner=actorAt(n,t.owner),a=actorAt(n,actorId),out={effectId,mode:t.mode,kind},from=taskPoint(n,actorId,world);
  if(!a?.hp||actorId!==t.owner&&!['escape','read','enter','exit','cross','rope'].includes(kind))fail('DND_SCENE_TASK');
  if(kind==='dismiss'&&actorId===t.owner){if(!['dream','chest','passage'].includes(t.mode))fail('DND_SCENE_TASK');if(t.mode==='chest')propAt(n,t.anchor).sceneStorage='lost:'+e.id;endTask(n,e);}
  else if(t.mode==='thoughts'){
   if(kind==='search'){
    taskSpend(n,actorId,now);const detected=[];for(const id of request.speakingTargets??t.speakers){try{taskTarget(n,id,actorId,world,30,now,{sight:false,thoughts:true});detected.push(id);}catch(err){if(err.message!=='DND_SCENE_TASK')throw err;}}t.detected=detected;t.speakers=[...new Set([...t.speakers,...detected])];out.detected=detected;
   }else if(kind==='focus'||kind==='probe'){
    const id=kind==='focus'?request.targetId:t.targetId;if(!t.speakers.includes(id)&&request.speaksLanguage!==true&&!actorAt(n,id)?.languages?.length)fail('DND_SCENE_TASK');taskTarget(n,id,actorId,world,30,now,{sight:!t.detected.includes(id),thoughts:true});taskSpend(n,actorId,now);
    t.targetId=id;if(!t.speakers.includes(id))t.speakers.push(id);t.probing=kind==='probe';if(kind==='probe'){out.saved=B.savingThrow(actorAt(n,id),'wis',t.dc,{random,magical:true}).success;if(out.saved)endTask(n,e);}if(!out.saved)out.description=sceneWords(request.description);
   }else if(kind==='escape'&&actorId===t.targetId&&t.probing){taskSpend(n,actorId,now);out.success=B.rollDie(20,random)+Math.floor((a.abilities.int-10)/2)>B.rollDie(20,random)+Math.floor((owner.abilities.int-10)/2);if(out.success)endTask(n,e);}
   else fail('DND_SCENE_TASK');
  }else if(t.mode==='dream'&&(kind==='contact'||kind==='wake')){
   if(kind==='contact'){if(request.asleep!==true||t.contact)fail('DND_SCENE_TASK');t.contact=true;out.description=t.description;if(t.nightmare){t.failed=!B.savingThrow(actorAt(n,t.targetId),'wis',t.dc,{magical:true,disadvantage:t.materialConnection,random}).success;out.saved=!t.failed;}}
   else {if(!t.contact)fail('DND_SCENE_TASK');if(t.nightmare&&t.failed){const result=B.resolveTurnDamage(n,t.targetId,[{type:'psychic',amount:B.rollDamage(3,6,0,{random}),rolledDice:true}],{magical:true,spell:true,sourceActor:owner,now,random});B.copyDamageResult(actorAt(n,t.targetId),result);actorAt(n,t.targetId).nightmareRest=true;out.damage=result.damage;}endTask(n,e);}
  }else if(t.mode==='messenger'&&kind==='deliver'){
   if(t.delivered||now<t.arrivalAt||request.recipientMatches!==true||!actorAt(n,t.targetId)?.hp)fail('DND_SCENE_TASK');t.delivered=true;out.description=t.message;endTask(n,e);
  }else if(t.mode==='strand'&&kind==='read'){
   if(!from||sceneDistance(world,from,e.point)>5+1e-8||request.touch!==true||!grants(a).some(g=>g.id==='encode-thoughts'))fail('DND_SCENE_TASK');taskSpend(n,actorId,now);out.description=t.description;
  }else if(t.mode==='path'&&kind==='direction'){
   if(!from)fail('DND_SCENE_TASK');out.distanceFt=sceneDistance(world,from,t.destinationPoint);out.bearing=surveyBearing(from,t.destinationPoint).bearing;
  }else if(t.mode==='summons'&&kind==='recall'){
   if(request.gemPresent!==true||!t.gemIntact)fail('DND_SCENE_TASK');const p=propAt(n,t.anchor);if(!p)fail('DND_SCENE_TASK');taskSpend(n,actorId,now);t.gemIntact=false;
   if(p.object?.carried||p.sceneStorage){out.holder=sceneWords(request.holder);out.location=sceneWords(request.location);}else {p.point=copy(from);out.recalled=true;}endTask(n,e);
  }else if(t.mode==='chest'&&(kind==='recall'||kind==='hide')){
   const p=propAt(n,t.anchor);if(!p||request.replicaPresent!==true||kind==='hide'&&(t.hidden||sceneDistance(world,from,p.point)>5+1e-8)||kind==='recall'&&!t.hidden)fail('DND_SCENE_TASK');taskSpend(n,actorId,now);
   const days=Math.max(0,Math.floor((now-t.starts)/1440)-60);
   if(days>t.daysChecked){for(let day=t.daysChecked+1;day<=Math.min(20,days);day++)if(B.rollDie(100,random)<=day*5){p.sceneStorage='lost:'+e.id;out.lost=true;endTask(n,e);break;}t.daysChecked=days;}
   if(!out.lost){t.hidden=kind==='hide';if(t.hidden)p.sceneStorage=e.id;else {delete p.sceneStorage;p.point=copy(from);}out.hidden=t.hidden;}
  }else if(t.mode==='passage'&&kind==='cross'){
   const entryDistance=sceneDistance(world,from,e.point),exitDistance=sceneDistance(world,from,t.exitPoint),to=entryDistance<=exitDistance?t.exitPoint:e.point;if(!from||Math.min(entryDistance,exitDistance)>5+1e-8||world.canOccupy(to)!==true)fail('DND_SCENE_TASK');if(n.creatureTurns){const turn=n.creatureTurns;if(!turn.active||turn.order[turn.at]!==actorId)fail('DND_SPELL_UNAVAILABLE');if(actorId==='player'){const motion=typeof module==='object'&&module.exports?require('./fh-dnd-movement-feats.js'):globalThis.FHDndMovementFeats;if(!motion||motion.fraction(n,from,to)<1-1e-7)fail('DND_SPELL_UNAVAILABLE');motion.record(n,from,to);}else{const cost=sceneDistance(world,from,to);if(cost>B.movementSpeed(a)-(turn.practiceMovedFt||0)+1e-7)fail('DND_SPELL_UNAVAILABLE');turn.practiceMovedFt=(turn.practiceMovedFt||0)+cost;}}out.moves=[{id:actorId,from:copy(from),to:copy(to),kind:'walk'}];if(actorId!=='player')a.mapParticipant.position=copy(to);
  }else if(t.mode==='pocket'&&['enter','exit','rope'].includes(kind)){
   if(kind==='enter'){if(a.scenePocket||t.ropeUp||t.members.length>=8||!from||sceneDistance(world,from,e.point)>5+1e-8)fail('DND_SCENE_TASK');t.members.push(actorId);a.scenePocket=e.id;applyStatus(n,actorId,D.spells[e.name],{kind:'status',conditions:['invisible'],speedZero:true,allDamageImmunity:true,cannotAttack:true,cannotCast:true,divinationProtected:true},{owner:t.owner,actionId:e.id,level:e.level,now,dc:t.dc,duration:{minutes:e.expires-now,concentration:false},random});}
   else if(kind==='exit'){if(a.scenePocket!==e.id)fail('DND_SCENE_TASK');t.members=t.members.filter(id=>id!==actorId);delete a.scenePocket;removeWarlockEffect(a,e.name);if(actorId!=='player')a.mapParticipant.position=copy(e.point);out.moves=[{id:actorId,to:copy(e.point),kind:'teleport'}];}
   else {if(a.scenePocket!==e.id)fail('DND_SCENE_TASK');t.ropeUp=!t.ropeUp;out.ropeUp=t.ropeUp;}
  }else fail('DND_SCENE_TASK');
  n.revision++;n.lastTask=out;if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 // El duplicado conserva el efecto y sus objetivos; Deseo aporta el lanzamiento y el coste.
 function spellDefinition(id,origin=null){const d=D.spells[id];return d&&(origin==='wish'||origin?._wishCopy)?{...d,casting_time:'1 action',automatic_long_cast:0,automatic_ritual:false,materialGp:0,consumed:false}:d;}
 function prepareWish(state,{revision,actorId='player',spellId,level=D.spells[spellId]?.level,now,confirmed=false}={}){
  const a=actorAt(state,actorId),spell=D.spells[spellId];if(!B.validState(state)||revision!==state.revision||confirmed!==true||!Number.isFinite(now)||!heldConcentration(a)||a.wishLost||!grants(a).some(g=>g.id==='wish'&&g.origin!=='wish')||!spell||spellId==='wish'||!int(level,spell.level,8)||spell.level===0&&level!==0)fail('DND_WISH_SELECTION');
  const n=copy(state);actorAt(n,actorId).pendingWish={spellId,level,at:now};n.revision++;return n;
 }
 function wishStrainDamage(state,id,level,now,random){const a=actorAt(state,id);if(!a?.wishFatigue?.spellDamage||level<=0)return 0;const result=B.resolveTurnDamage(state,id,[{type:'necrotic',amount:B.rollDamage(level,10,0,{random}),unmitigated:true}],{magical:true,spell:true,random,now});B.copyDamageResult(a,result);return result.damage;}
 function wishStress(state,id,actionId,now,random){
  const a=actorAt(state,id),old=a.warlockEffects?.['wish-stress'],until=Math.max(old?.expires??0,now+B.rollDamage(2,4,0,{random})*1440);removeWarlockEffect(a,'wish-stress');const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
  const e={owner:id,actionId,level:9,expires:until,concentrating:false};E.applyAbilityOverrides(a,e,{str:Math.min(3,a.abilities.str)});(a.warlockEffects||(a.warlockEffects={}))['wish-stress']=e;a.wishFatigue={spellDamage:true,until,lastLightDay:now};if(B.rollDie(100,random)<=33)a.wishLost=true;
  return until;
 }
 function executeWishCopy(state,request,options={}){
  const a=actorAt(state,request.actorId),pending=a?.pendingWish;if(!pending||pending.spellId!==request.spellId||pending.level!==(request.slotLevel??D.spells[request.spellId]?.level)||a.wishLost)fail('DND_WISH_SELECTION');
  const wishGrant=grants(a).find(g=>g.id==='wish'&&g.origin!=='wish');if(!wishGrant)fail('DND_SPELL_UNKNOWN');
  let n=cast(state,{...request,id:request.id+':wish',spellId:'wish',origin:wishGrant.origin,slotLevel:9,targets:[request.actorId],sceneTargets:true,manual:true,outcomes:[{targetId:request.actorId}],_wishPay:true},{...options,dm:true,scene:true,world:null,chooseCounterspell:options.chooseCounterspell??options.world?.chooseCounterspell,counterWorld:options.counterWorld??options.world});
  if(n.lastSpell.countered){wishStrainDamage(n,request.actorId,9,request.now,options.random??Math.random);delete actorAt(n,request.actorId).pendingWish;return n;}
  const turns=copy(n.creatureTurns??null),copyRequest={...request,revision:n.revision,_wishCopy:true,_storedRelease:true,castingCompleted:true,triggerConfirmed:true,components:{verbal:true,somatic:true,material:true,materialHand:true,costlyMaterial:true,consumedMaterial:true},metamagic:null};
  // El foco de un efecto persistente pasa a formar parte del objeto creado por el duplicado.
  if(['clone','jar'].includes(D.spells[request.spellId]?.arcana?.kind)&&!copyRequest.anchorId){const id=request.id+':vessel';n.sceneMagic=[...(n.sceneMagic||[]),{id,name:request.spellId,targetId:'prop',point:copy(request.point??options.world?.playerPosition?.()),mundane:true,level:null,school:null,expires:null,object:{material:'other',sizeFt:6}}];copyRequest.anchorId='prop:'+id;copyRequest.fleshConfirmed=copyRequest.vesselConfirmed=copyRequest.containerConfirmed=true;}
  n=D.spells[request.spellId]?.scene_cast?castSceneMagic(n,copyRequest,{...options,dm:true}):cast(n,copyRequest,{...options,dm:true,scene:true});
  if(turns)n.creatureTurns={...n.creatureTurns,...turns};delete actorAt(n,request.actorId).pendingWish;const copied=copy(n.lastSpell);n.lastSpell={...copied,spellId:'wish',duplicatedSpell:request.spellId,castingTime:'1 action',castingMinutes:0,wishCopy:true};n.lastWish={mode:'duplicate',spellId:request.spellId};wishStrainDamage(n,request.actorId,9,request.now,options.random??Math.random);if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function castWish(state,r,{world,random=Math.random,chooseWishReroll}){
  const {actorId,now}=r,a=actorAt(state,actorId),mode=r.wishMode,from=scenePoint(state,actorId,world),types=['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'];
  if(!B.validState(state)||!from||!heldConcentration(a)||a.wishLost||!['object','restore','resistance','immunity','reroll','custom'].includes(mode))fail('DND_WISH_SELECTION');const ids=r.wishTargets??[];
  if(['restore','resistance','immunity'].includes(mode)){if(!Array.isArray(ids)||!ids.length||ids.length>(mode==='restore'?20:10)||new Set(ids).size!==ids.length)fail('DND_WISH_SELECTION');for(const id of ids){const b=actorAt(state,id),p=scenePoint(state,id,world);if(!b||!p||planeOf(state,id)!==planeOf(state,actorId)||world.canSee(from,p)!==true)fail('DND_WISH_SELECTION');}if(mode==='resistance'&&!types.includes(r.damageType)||mode==='immunity'&&(!arcanaText(r.immuneEffect)||r.immuneEffect.length>120))fail('DND_WISH_SELECTION');}
  if(mode==='object'&&(!arcanaText(r.objectName)||!Number.isFinite(r.valueGp)||r.valueGp<0||r.valueGp>25000||!Array.isArray(r.dimensionsFt)||r.dimensionsFt.length!==3||r.dimensionsFt.some(x=>!Number.isFinite(x)||x<=0||x>300)||r.nonmagical!==true||r.groundConfirmed!==true||!advancedPoint(r.point)||world.canSee(from,r.point)!==true||teleportOccupied(state,r.point,'wish-object',world,{plane:planeOf(state,actorId)})))fail('DND_WISH_SELECTION');
  if(mode==='custom'&&(!arcanaText(r.description)||!arcanaText(r.adjudication)||r.dmApproved!==true))fail('DND_WISH_SELECTION');
  if(mode==='reroll'){const e=r.recentRoll;if(!e||!int(e.face,1,20)||!Number.isInteger(e.modifier)||Math.abs(e.modifier)>100||!int(e.dc,1,100)||!['attack','save','check'].includes(e.kind)||!Number.isFinite(e.at)||e.at>now||now-e.at>.1+1e-8||typeof r.useOriginal!=='boolean'&&typeof chooseWishReroll!=='function')fail('DND_WISH_SELECTION');}
  const n=cast(state,{...r,spellId:'wish',slotLevel:9,targets:[actorId],sceneTargets:true,manual:true,outcomes:[{targetId:actorId}],_wishPay:true},{world:null,counterWorld:world,chooseCounterspell:world.chooseCounterspell,dm:true,scene:true,random});if(n.lastSpell.countered){wishStrainDamage(n,actorId,9,now,random);return n;}
  const t={mode:'arcana',kind:'wish',owner:actorId,plane:planeOf(n,actorId),starts:now,concentrating:false,dc:17,members:[actorId],data:{wishMode:mode}},e={id:r.id,name:'wish',targetId:'prop',point:copy(from),school:'conjuration',level:9,expires:null,taskEffect:t},events=[];
  if(mode==='object'){const id=r.id+':object';n.sceneMagic=[...(n.sceneMagic||[]),{id,name:r.objectName.trim(),targetId:'prop',point:copy(r.point),mundane:true,level:null,school:null,expires:null,object:{label:r.objectName.trim(),material:'other',plane:t.plane,sizeFt:Math.max(...r.dimensionsFt),valueGp:r.valueGp,dimensionsFt:copy(r.dimensionsFt),magical:false}}];events.push({objectId:'prop:'+id});}
  if(mode==='restore')for(const id of ids){const b=actorAt(n,id);for(const choice of ['charmed','petrified','curse','ability-reduction','max-hp-reduction','exhaustion'])cleanseCondition(b,choice,9);if(T.mayHeal(b)&&!deadForRevival(b)){b.hp=b.maxHp;if(b.deathSaves)b.deathSaves={successes:0,failures:0};b.conditions=b.conditions.filter(c=>c!=='unconscious');}events.push({targetId:id,hp:b.hp});}
  if(mode==='resistance'||mode==='immunity')for(const id of ids)applyStatus(n,id,D.spells.wish,{kind:'status',...(mode==='resistance'?{untilSave:true,resistances:[r.damageType]}:{spellImmunities:[r.immuneEffect]})},{owner:actorId,actionId:r.id+':gift',level:9,now,dc:17,duration:{minutes:480,concentration:false},random});
  if(mode==='reroll'){const dice=[B.rollDie(20,random)];if(r.advantage!==r.disadvantage)dice.push(B.rollDie(20,random));const reroll=r.disadvantage&&!r.advantage?Math.min(...dice):Math.max(...dice),useOriginal=typeof chooseWishReroll==='function'?chooseWishReroll({original:r.recentRoll.face,reroll,total:reroll+r.recentRoll.modifier})===true:r.useOriginal,face=useOriginal?r.recentRoll.face:reroll,total=face+r.recentRoll.modifier,success=r.recentRoll.kind==='attack'?(face===20||face!==1&&total>=r.recentRoll.dc):total>=r.recentRoll.dc;events.push({face,reroll,dice,total,success,useOriginal});}
  if(mode==='custom')events.push({description:r.description.trim(),adjudication:r.adjudication.trim()});
  wishStrainDamage(n,actorId,9,now,random);e.expires=wishStress(n,actorId,r.id,now,random);n.sceneMagic=(n.sceneMagic||[]).filter(row=>!(row.taskEffect?.kind==='wish'&&row.taskEffect.owner===actorId));n.sceneMagic.push(e);n.lastWish={mode,events};n.lastSpell.scene={kind:'arcana',mode:'wish',effectId:e.id,events};n.lastSpell.manual=false;if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 const jarBodyKeys=[...beastKeys,'size','temporaryHp','conditions','creatureTraitState','scenePlane','hands'];
 function jarSnapshot(a){return Object.fromEntries(jarBodyKeys.map(k=>[k,Object.hasOwn(a,k)?copy(a[k]):null]));}
 function jarRestore(a,saved){for(const key of jarBodyKeys)if(saved[key]===null)delete a[key];else a[key]=copy(saved[key]);}
 function jarDistance(a,b,planeA,planeB){return !a||!b||planeA!==planeB?Infinity:Math.hypot(a.x-b.x,a.z-b.z,(a.floor-b.floor)*4+(a.y||0)-(b.y||0))/.3048;}
 function jarMove(s,e,at){const a=actorAt(s,e.taskEffect.owner);e.taskEffect.data.soulPoint=copy(at);if(e.taskEffect.owner==='player')a.transitReturn={point:copy(at),plane:e.taskEffect.plane,ready:true};else if(a.mapParticipant)a.mapParticipant.position=copy(at);return {id:e.taskEffect.owner,to:copy(at),plane:e.taskEffect.plane,kind:'forced'};}
 function jarContainerStatus(s,e,now){const a=actorAt(s,e.taskEffect.owner);removeWarlockEffect(a,'magic-jar');arcanaStatus(s,e,e.taskEffect.owner,{speedZero:true,cannotAttack:true,cannotCast:true,noReaction:true,allDamageImmunity:true},now);a.jarBound={effectId:e.id,phase:'container'};}
 function jarReleaseHost(s,e,{dead=false}={}){const d=e.taskEffect.data,a=actorAt(s,e.taskEffect.owner),host=actorAt(s,d.hostId);if(!host)return;host.hp=dead?0:a.hp;host.temporaryHp=a.temporaryHp;host.conditions=copy(a.conditions||[]);if(host.mapParticipant)host.mapParticipant.position=copy(d.soulPoint);delete host.jarDormant;removeWarlockEffect(host,'magic-jar');if(dead){if(host.deathSaves)host.deathSaves={successes:0,failures:3};if(host.creatureTraitState)host.creatureTraitState.dead=true;}jarRestore(a,d.body);a.hp=Math.max(1,d.body.hp);delete d.hostId;d.phase='container';e.taskEffect.members=[e.taskEffect.owner];}
 function endJar(s,e,{destroyed=false}={}){const t=e.taskEffect,d=t.data,a=actorAt(s,t.owner),anchor=propAt(s,d.anchor),anchorPoint=anchor?.point??d.anchorPoint;
  if(d.phase==='host'){const host=actorAt(s,d.hostId),alive=a.hp>0&&jarDistance(d.soulPoint,anchorPoint,t.plane,t.plane)<=100;jarReleaseHost(s,e,{dead:!alive});}
  const survives=d.body.hp>0&&jarDistance(d.soulPoint,d.bodyPoint,t.plane,d.bodyPlane)<=100;jarRestore(a,d.body);a.hp=survives?d.body.hp:0;if(!survives){if(a.deathSaves)a.deathSaves={successes:0,failures:3};if(a.creatureTraitState)a.creatureTraitState.dead=true;}removeWarlockEffect(a,'magic-jar');delete a.jarBound;jarMove(s,e,d.bodyPoint);a.scenePlane=d.bodyPlane;if(t.owner==='player')a.transitReturn.plane=d.bodyPlane;if(anchor){anchor.object={...anchor.object,destroyed:true};anchor.sceneStorage='destroyed';}s.sceneMagic=s.sceneMagic.filter(row=>row.id!==e.id);
 }
 function castJar(state,r,{world,random=Math.random}){const a=actorAt(state,r.actorId),anchor=utilityObject(state,r.anchorId,r.now),from=scenePoint(state,r.actorId,world);if(!B.validState(state)||!heldConcentration(a)||!anchor||a.jarBound||r.containerConfirmed!==true)fail('DND_JAR_TARGET');advancedReach(state,r.actorId,anchor.point,world,5);if(arcanaRows(state,'jar').some(e=>e.taskEffect.data.anchor===r.anchorId))fail('DND_JAR_TARGET');
  const n=cast(state,{...r,spellId:'magic-jar',targets:[r.actorId],sceneTargets:true,manual:true,outcomes:[{targetId:r.actorId}]},{scene:true,dm:true,random,counterWorld:world,chooseCounterspell:world.chooseCounterspell});if(n.lastSpell.countered||n.lastSpell.delayed)return n;
  const owner=actorAt(n,r.actorId),grant=grants(owner).find(g=>g.id==='magic-jar'&&g.origin===r.origin),starts=r.now+(r._wishCopy?0:1),t={mode:'arcana',kind:'jar',owner:r.actorId,plane:planeOf(n,r.actorId),starts,concentrating:false,dc:grant?.dc??17,members:[r.actorId],data:{anchor:r.anchorId,phase:'container',body:jarSnapshot(owner),bodyPoint:copy(from),bodyPlane:planeOf(n,r.actorId),anchorPoint:copy(anchor.point),soulPoint:copy(anchor.point),resisted:{}}},e={id:r.id,name:'magic-jar',targetId:'prop',point:copy(anchor.point),school:'necromancy',level:r.slotLevel??6,expires:null,taskEffect:t};n.sceneMagic=[...(n.sceneMagic||[]),e];jarContainerStatus(n,e,starts);const move=jarMove(n,e,anchor.point);n.lastSpell.manual=false;n.lastSpell.scene={kind:'arcana',mode:'jar',effectId:e.id};n.lastSpell.moves=[move];if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function finalSpellAction(n,e,r,world,now,random){const t=e.taskEffect,d=t.data,a=actorAt(n,t.owner),events=[],moves=[];
  if(t.kind==='wish'){if(r.kind!=='light-day'||r.lightActivityCompleted!==true||now-(a.wishFatigue?.lastLightDay??now)<1440-1e-8)fail('DND_WISH_RECOVERY');a.wishFatigue.lastLightDay=now;const weak=a.warlockEffects?.['wish-stress'];if(weak){weak.expires-=2880;a.wishFatigue.until=weak.expires;e.expires=weak.expires;if(now>=weak.expires){removeWarlockEffect(a,'wish-stress');endArcana(n,e);}}return {events,moves};}
  const anchor=propAt(n,d.anchor);if(!anchor)fail('DND_JAR_TARGET');d.anchorPoint=copy(anchor.point);if(d.phase==='host')d.soulPoint=copy(arcanaMemberPoint(n,t.owner,world));
  if(r.kind==='possess'){
   if(d.phase!=='container')fail('DND_JAR_TARGET');const id=r.targetId,b=actorAt(n,id),to=scenePoint(n,id,world),Z=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones;
   if(!b?.hp||id===t.owner||(b.creatureType??'humanoid')!=='humanoid'||b.jarDormant||b.jarBound||b.arcanaSeal||!to||planeOf(n,id)!==t.plane||jarDistance(anchor.point,to,t.plane,planeOf(n,id))>100||world.canSee(anchor.point,to)!==true||d.resisted[id]>now||Object.values(b.warlockEffects||{}).some(e=>e.spellImmunities?.includes('magic-jar'))||b.warlockEffects?.['protection-from-evil-and-good']?.expires>now||Z.possessionBlocked?.(n,id,world,now))fail('DND_JAR_TARGET');
   taskSpend(n,t.owner,now);const saved=B.savingThrow(b,'cha',t.dc,{magical:true,random}).success;events.push({targetId:id,saved});if(saved)d.resisted[id]=now+1440;else{removeWarlockEffect(a,'magic-jar');const form={retainsMind:true};takeBeastForm(a,b.bestiaryId,form,b);a.size=b.size??D.monsters[b.bestiaryId]?.size??'Medium';a.temporaryHp=b.temporaryHp??0;d.phase='host';d.hostId=id;b.jarDormant=e.id;a.jarBound={effectId:e.id,phase:'host'};t.members=[t.owner,id];arcanaStatus(n,e,id,{speedZero:true,cannotAttack:true,cannotCast:true,noReaction:true},now);moves.push(jarMove(n,e,to));}
  }else if(r.kind==='to-container'){
   if(d.phase!=='host'||jarDistance(d.soulPoint,anchor.point,t.plane,t.plane)>100)fail('DND_JAR_TARGET');taskSpend(n,t.owner,now);jarReleaseHost(n,e);jarContainerStatus(n,e,now);moves.push(jarMove(n,e,anchor.point));
  }else if(r.kind==='return-body'){
   if(d.phase!=='container'||d.body.hp<=0||jarDistance(anchor.point,d.bodyPoint,t.plane,d.bodyPlane)>100)fail('DND_JAR_TARGET');taskSpend(n,t.owner,now);endJar(n,e);moves.push({id:t.owner,to:copy(d.bodyPoint),plane:d.bodyPlane,kind:'forced'});
  }else if(r.kind==='break-container'||r.kind==='end-spell'){endJar(n,e);moves.push({id:t.owner,to:copy(d.bodyPoint),plane:d.bodyPlane,kind:'forced'});}
  else if(r.kind==='body-damage'){if(!int(r.damage,1,100000))fail('DND_JAR_TARGET');d.body.hp=Math.max(0,d.body.hp-r.damage);}
  else fail('DND_JAR_TARGET');return {events,moves};
 }
 function syncFinalSpells(state,world,now,random){let changed=false;for(const a of [state.player,...Object.values(state.actors)])if(a.wishFatigue&&now>=a.wishFatigue.until){removeWarlockEffect(a,'wish-stress');delete a.wishFatigue.until;changed=true;}
  for(const e of [...arcanaRows(state,'jar')]){const t=e.taskEffect,d=t.data,a=actorAt(state,t.owner),anchor=propAt(state,d.anchor);if(now<t.starts)continue;if(!anchor||anchor.object?.destroyed){endJar(state,e);changed=true;continue;}d.anchorPoint=copy(anchor.point);if(d.phase==='host'&&world)d.soulPoint=copy(arcanaMemberPoint(state,t.owner,world));if(d.phase==='host'&&a.hp===0){const returned=jarDistance(d.soulPoint,anchor.point,t.plane,t.plane)<=100&&B.savingThrow(a,'cha',t.dc,{magical:true,random}).success;jarReleaseHost(state,e,{dead:true});if(returned){jarContainerStatus(state,e,now);jarMove(state,e,anchor.point);}else{endJar(state,e);a.hp=0;if(a.deathSaves)a.deathSaves={successes:0,failures:3};}changed=true;}}
  return changed;
 }

 // Vínculos arcanos persistentes y reacciones resueltas antes de aplicar su efecto.
 const arcanaKinds={'magic-jar':'jar',wish:'wish',counterspell:'counter','silvery-barbs':'barbs','xge-encarcelar-alma':'cage',clone:'clone',contingency:'contingency','astral-projection':'astral',imprisonment:'prison',simulacrum:'simulacrum','dream-of-the-blue-veil':'veil','prismatic-wall':'prism'};
 const arcanaRows=(s,kind=null)=>(s.sceneMagic||[]).filter(e=>e.taskEffect?.mode==='arcana'&&(!kind||e.taskEffect.kind===kind));
 const arcanaText=v=>typeof v==='string'&&v.trim().length>0&&v.length<=800;
 function arcanaStatus(s,e,id,rule,now=e.taskEffect.starts,minutes=null){const spell=rule.statusKey?{...D.spells[e.name],id:rule.statusKey}:D.spells[e.name];return applyStatus(s,id,spell,{kind:'status',...rule},{owner:e.taskEffect.owner,actionId:e.id,level:e.level,now,dc:e.taskEffect.dc,effectPlane:planeOf(s,id),duration:{minutes:minutes??(e.expires==null?1e12:e.expires-now),concentration:false},random:()=>0});}
 function soulFree(state,id){return !arcanaRows(state).some(e=>e.taskEffect.kind==='cage'&&e.taskEffect.members.includes(id)||e.taskEffect.kind==='jar'&&e.taskEffect.data.hostId===id);}
 function arcanaMemberPoint(s,id,w){const a=actorAt(s,id);return id==='player'?w.playerPosition?.():a?.mapParticipant?.position;}
 function arcanaRestore(s,e,id,{dead=false,world=null,now=e.taskEffect.starts}={}){
  const t=e.taskEffect,a=actorAt(s,id),saved=t.data.bodies?.[id];if(!a||!saved)return null;
  a.scenePlane=saved.plane;for(const key of ['hp','temporaryHp','conditions','warlockEffects','spellEffects','deathSaves','creatureTraitState']){if(saved[key]!==undefined)a[key]=copy(saved[key]);else delete a[key];}if(dead){a.hp=0;if(a.creatureTraitState)a.creatureTraitState.dead=true;if(a.deathSaves)a.deathSaves={successes:0,failures:3};}if(id!=='player'&&a.mapParticipant)a.mapParticipant.position=copy(saved.point);else a.transitReturn={point:copy(saved.point),plane:saved.plane,ready:true};
  t.members=t.members.filter(x=>x!==id);delete t.data.bodies[id];return {id,to:copy(saved.point),plane:saved.plane,kind:'forced'};
 }
 function endArcana(s,e){const t=e.taskEffect;if(t.kind==='jar'){endJar(s,e);return;}if(t.kind==='astral')for(const id of [...t.members])arcanaRestore(s,e,id);for(const id of t.members){const a=actorAt(s,id);if(!a)continue;if(a.arcanaSeal===e.id){delete a.arcanaSeal;delete a.arcanaIsolated;}if(a.warlockEffects?.[e.name]?.actionId===e.id)removeWarlockEffect(a,e.name);}if(t.kind==='simulacrum'){const a=actorAt(s,t.data.copyId);if(a){a.hp=0;a.summonDismissed=true;delete a.mapParticipant;}}
  s.sceneMagic=(s.sceneMagic||[]).filter(x=>x.id!==e.id);
 }
 function silveryInterception(state,subjectId,observed,world,now,random=Math.random,casting=null){
  if(!world||typeof world.chooseSilveryBarbs!=='function'||observed.success!==true||!int(observed.face,1,20)||observed.legendaryUsed)return observed;const pick=world.chooseSilveryBarbs({state,subjectId,observed,casting});if(!pick)return observed;const actorId=pick.actorId??'player';
  const n=castSceneArcana(state,{id:(casting?.id??'roll-'+state.revision)+':barbs:'+subjectId+':'+state.revision,revision:state.revision,actorId,origin:pick.origin??'class',spellId:'silvery-barbs',slotLevel:pick.slotLevel??1,now,targetId:subjectId,observedRoll:observed,beneficiary:pick.beneficiary??actorId,triggerConfirmed:true,targetConfirmed:true,components:pick.components??{verbal:true}},{world:{...world,chooseCounterspell:null},random});
  for(const id of new Set([actorId,pick.beneficiary??actorId])){const a=actorAt(state,id),b=actorAt(n,id);for(const key of ['features','reactionUntil','warlockEffects','spellcasting'])if(b[key]!==undefined)a[key]=copy(b[key]);else delete a[key];}if(n.creatureTurns)state.creatureTurns=copy(n.creatureTurns);state.revision=n.revision;state.actionSequence=n.actionSequence;state.spellActions=n.spellActions;state.lastReaction={spellId:'silvery-barbs',...n.lastSpell.scene};return {...observed,face:n.lastSpell.scene.face,success:n.lastSpell.scene.success};
 }

 function counterInterception(state,request,options){const world=options.counterWorld??options.world,choose=options.chooseCounterspell??world?.chooseCounterspell;if(!world||typeof choose!=='function'||request._interrupted||request.spellId==='counterspell'||!Number.isFinite(request.now))return null;
  const selection=choose({state,request});if(!selection)return null;const id=selection.actorId??'player';if(id===request.actorId)return null;
  const r={id:request.id+':counter',revision:state.revision,actorId:id,origin:selection.origin??'class',spellId:'counterspell',slotLevel:selection.slotLevel??3,now:request.now,targetId:request.actorId,observedLevel:request.slotLevel??D.spells[request.spellId].level,castingVisible:true,triggerConfirmed:true,targetConfirmed:true,components:selection.components??{somatic:true}};
  const n=castSceneArcana(state,r,{world,random:options.random??Math.random});if(!n.lastSpell.scene.success)return {state:n,stopped:false};return {state:n,stopped:true};
 }
 function castSceneArcana(state,request,{world,random=Math.random}){
  const {actorId,spellId,targetId,now}=request,def=spellDefinition(spellId,request),kind=def.arcana.kind,caster=actorAt(state,actorId),grant=caster&&grants(caster).find(g=>g.id===spellId&&g.origin===request.origin);
  if(!B.validState(state)||!world||!grant||!Number.isFinite(now)||!heldConcentration(caster))fail('DND_ARCANA_TARGET');const profile=P.resolve(caster,spellId,{slotLevel:request.slotLevel,ability:grant.ability,metamagic:request.metamagic}),starts=now+(def.automatic_long_cast||0),from=scenePoint(state,actorId,world),t={mode:'arcana',kind,owner:actorId,plane:planeOf(state,actorId),starts,concentrating:false,dc:grant.dc??8+profile.modifier+Math.ceil(caster.level/4)+1,members:[],data:{}},a=actorAt(state,targetId);let point=from,expires=null;
  if(!from)fail('DND_ARCANA_TARGET');
  if(['counter','barbs','cage'].includes(kind)){
   point=scenePoint(state,targetId,world);advancedReach(state,actorId,point,world,60);if(!a||targetId===actorId||request.triggerConfirmed!==true)fail('DND_ARCANA_TRIGGER');
   if(kind==='counter'&&(!a.hp||request.castingVisible!==true||!int(request.observedLevel,0,9)))fail('DND_ARCANA_TRIGGER');
   if(kind==='barbs'){const r=request.observedRoll;if(!a.hp||!r||!int(r.face,1,20)||!Number.isInteger(r.modifier)||Math.abs(r.modifier)>100||!int(r.dc,1,100)||!['attack','check','save'].includes(r.kind)||r.success!==true)fail('DND_ARCANA_TRIGGER');const success=r.kind==='attack'?(r.face===20||r.face!==1&&r.face+r.modifier>r.dc):r.face+r.modifier>=r.dc;if(!success)fail('DND_ARCANA_TRIGGER');const b=actorAt(state,request.beneficiary);if(!b?.hp||request.beneficiary===targetId)fail('DND_ARCANA_TARGET');advancedReach(state,actorId,scenePoint(state,request.beneficiary,world),world,60);}
   if(kind==='cage'){if(a.hp!==0||(a.creatureType??'humanoid')!=='humanoid'||request.deathConfirmed!==true||!soulFree(state,targetId))fail('DND_ARCANA_TRIGGER');t.members=[targetId];Object.assign(t.data,{remaining:6,anchor:request.anchorId});if(!utilityObject(state,request.anchorId,now)||request.cageConfirmed!==true)fail('DND_ARCANA_TARGET');expires=starts+480;}
  }else if(kind==='clone'){
   advancedReach(state,actorId,scenePoint(state,targetId,world),world,5);if(!a?.hp||request.fleshConfirmed!==true||request.vesselConfirmed!==true||request.soulWilling!==true||!utilityObject(state,request.anchorId,now))fail('DND_ARCANA_TARGET');t.members=[targetId];point=copy(propAt(state,request.anchorId).point);Object.assign(t.data,{anchor:request.anchorId,matures:starts+172800,willing:true,younger:request.younger===true});
  }else if(kind==='contingency'){
   const carried=utilityObject(state,request.anchorId,now),g=grants(caster).find(g=>g.id===request.storedSpell&&g.origin===(request.storedOrigin??'class')),spell=D.spells[request.storedSpell],level=request.storedLevel??spell?.level;
   if(!carried||request.statuetteCarried!==true||!g||!spell||spell.level<1||spell.level>5||!int(level,spell.level,5)||spell.casting_time!=='1 action'||spell.scene_cast||spell.area_of_effect||spell.targeting?.excludeSelf||!arcanaText(request.condition))fail('DND_ARCANA_TARGET');
   Object.assign(t.data,{anchor:request.anchorId,spellId:spell.id,origin:g.origin,level,condition:request.condition.trim(),payload:{effectChoice:request.effectChoice??null},triggered:false,carried:true});t.members=[actorId];expires=starts+14400;
  }else if(kind==='astral'||kind==='veil'){
   const ids=request.group??[actorId];if(!Array.isArray(ids)||!ids.includes(actorId)||!ids.length||ids.length>9||new Set(ids).size!==ids.length||request.willing!==true||request.materialPerCreature!==true)fail('DND_ARCANA_TARGET');
   for(const id of ids){const b=actorAt(state,id);advancedReach(state,actorId,scenePoint(state,id,world),world,kind==='astral'?10:20);if(!b?.hp||b.arcanaSeal||kind==='veil'&&request.sleepEligible!==true)fail('DND_ARCANA_TARGET');}t.members=ids;
   if(kind==='astral'){if(t.plane==='astral')fail('DND_ARCANA_TARGET');t.data.bodies={};}
   else {if(request.destinationKnown!==true||request.foreignToken!==true||!advancedPoint(request.point)||!arcanaText(request.destinationWorld))fail('DND_ARCANA_TARGET');Object.assign(t.data,{destination:copy(request.point),destinationPlane:request.destinationWorld,readyAt:starts+360,initialHp:Object.fromEntries(ids.map(id=>[id,actorAt(state,id).hp]))});expires=starts+360;}
  }else if(kind==='prison'){
   advancedReach(state,actorId,scenePoint(state,targetId,world),world,30);const forms=['burial','chains','hedge','gem','slumber'];if(!a?.hp||a.imprisonmentImmunity?.includes(actorId)||!forms.includes(request.prisonForm)||!utilityObject(state,request.anchorId,now)||request.componentValueConfirmed!==true||!int(request.targetHitDice,1,100)||!arcanaText(request.releaseCondition)||request.conditionReasonable!==true)fail('DND_ARCANA_TARGET');
   point=copy(propAt(state,request.anchorId).point);Object.assign(t.data,{form:request.prisonForm,anchor:request.anchorId,condition:request.releaseCondition.trim(),origin:copy(scenePoint(state,targetId,world)),originPlane:planeOf(state,targetId),hitDice:request.targetHitDice});t.members=[targetId];
  }else if(kind==='simulacrum'){
   advancedReach(state,actorId,scenePoint(state,targetId,world),world,5);if(!a?.hp||!['beast','humanoid'].includes(a.creatureType??'humanoid')||request.snowAndBodyPart!==true||request.presentThroughout!==true||!advancedPoint(request.point)||teleportOccupied(state,request.point,'new-simulacrum',world,{plane:t.plane})||sceneDistance(world,from,request.point)>5+1e-8)fail('DND_ARCANA_TARGET');point=request.point;t.members=[targetId];
  }else if(kind==='prism'){
   point=request.point;advancedReach(state,actorId,point,world,60);if(!['wall','sphere'].includes(request.shape)||!advancedPoint(request.direction)||!Number.isFinite(request.sizeFt)||request.sizeFt<=0||request.sizeFt>(request.shape==='wall'?90:30)||!Number.isFinite(request.heightFt)||request.heightFt<=0||request.heightFt>30)fail('DND_ARCANA_TARGET');
   Object.assign(t.data,{shape:request.shape,sizeFt:request.sizeFt,heightFt:request.heightFt,direction:copy(request.direction),layers:[true,true,true,true,true,true,true],damage:[0,0,0,0,0,0,0],allowed:[...new Set([actorId,...request.allowed||[]])],seen:{}});expires=starts+10;
  }
  if(t.data.anchor)advancedReach(state,actorId,propAt(state,t.data.anchor).point,world,5);
  const n=cast(state,{...request,targets:[actorId],manual:true,sceneTargets:true,outcomes:[{targetId:actorId}]},{scene:true,dm:true,random,chooseCounterspell:world?.chooseCounterspell,counterWorld:world});if(n.lastSpell.delayed||n.lastSpell.countered)return n;syncWarlockEffects(n,now);
  const e={id:request.id,name:spellId,targetId:'prop',point:copy(point),school:def.school,level:profile.slotLevel,expires,taskEffect:t};n.sceneMagic=[...(n.sceneMagic||[]),e];let events=[];
  if(kind==='counter'){const roll=profile.slotLevel>=request.observedLevel?null:B.rollDie(20,random),success=roll===null||roll+profile.modifier>=10+request.observedLevel;n.sceneMagic.pop();n.lastSpell.scene={kind:'arcana',mode:kind,success,roll,dc:10+request.observedLevel};return n;}
  if(kind==='barbs'){const r=request.observedRoll,reroll=B.rollDie(20,random),face=Math.min(r.face,reroll),success=r.kind==='attack'?(face===20||face!==1&&face+r.modifier>r.dc):face+r.modifier>=r.dc;n.sceneMagic.pop();arcanaStatus(n,e,request.beneficiary,{nextD20:true},now,1);n.lastSpell.scene={kind:'arcana',mode:kind,face,reroll,total:face+r.modifier,success};return n;}
  if(kind==='contingency'){
   const mainLast=copy(n.lastSpell),reserved=cast(n,{_reserveOnly:true,id:request.id+':stored',revision:n.revision,actorId,spellId:t.data.spellId,origin:t.data.origin,slotLevel:t.data.level,now:starts,targets:[actorId],manual:true,sceneTargets:true,outcomes:[{targetId:actorId}],targetConfirmed:true,components:request.storedComponents??request.components},{dm:true,scene:true,random});Object.assign(n,reserved);n.lastSpell=mainLast;n.lastSpell.id=request.id;n.lastSpell.spellId=spellId;n.lastSpell.castingMinutes=10;n.lastSpell.manual=false;for(const old of arcanaRows(n,'contingency'))if(old.id!==e.id&&old.taskEffect.owner===actorId)endArcana(n,old);
  }
  if(kind==='astral')for(const id of t.members){const b=actorAt(n,id);t.data.bodies[id]={point:copy(arcanaMemberPoint(n,id,world)),plane:planeOf(n,id),hp:b.hp,temporaryHp:b.temporaryHp||0,conditions:copy(b.conditions||[]),...(b.creatureTraitState?{creatureTraitState:copy(b.creatureTraitState)}:{}),...(b.warlockEffects?{warlockEffects:copy(b.warlockEffects)}:{}),...(b.spellEffects?{spellEffects:copy(b.spellEffects)}:{}),...(b.deathSaves?{deathSaves:copy(b.deathSaves)}:{})};b.scenePlane='astral';}
  if(kind==='veil')for(const id of t.members)arcanaStatus(n,e,id,{conditions:['unconscious'],endOnDamage:true,arcanaSleep:true},starts,360);
  if(kind==='prison'){
   const target=actorAt(n,targetId),saved=B.savingThrow(target,'wis',t.dc,{magical:true,random}).success;events.push({targetId,saved});if(saved){target.imprisonmentImmunity=[...new Set([...(target.imprisonmentImmunity||[]),actorId])];n.sceneMagic=n.sceneMagic.filter(x=>x.id!==e.id);}else {for(const old of arcanaRows(n,'prison'))if(old.id!==e.id&&old.taskEffect.data.anchor===t.data.anchor)endArcana(n,old);target.arcanaSeal=e.id;target.arcanaIsolated=!['chains','slumber'].includes(t.data.form);arcanaStatus(n,e,targetId,{untilSave:true,divinationProtected:true,...(t.data.form==='chains'?{condition:'restrained',speedZero:true}:t.data.form==='slumber'?{condition:'unconscious',unwakeable:true}:{allDamageImmunity:true,cannotAttack:true,cannotCast:true,speedZero:true})},starts);}
  }
  if(kind==='simulacrum'){
   for(const old of arcanaRows(n,'simulacrum'))if(old.id!==e.id&&old.taskEffect.owner===actorId)endArcana(n,old);let k=1;while(n.actors['simulacrum-'+k])k++;const id='simulacrum-'+k,b=copy(actorAt(n,targetId));b.hp=b.maxHp=Math.max(1,Math.floor(a.maxHp/2));b.temporaryHp=0;b.creatureType='construct';b.conditions=[];b.warlockEffects={};b.spellEffects=[];b.simulacrum={owner:actorId,actionId:e.id,original:targetId};b.mapParticipant={version:1,instanceId:id,relation:'ally',position:copy(point)};if(b.inventory)b.inventory={...b.inventory,items:[],coins:{cp:0,sp:0,ep:0,gp:0,pp:0}};if(S.valid(b))b.hands=[null,null];if(b.spellcasting)delete b.spellcasting.concentration;delete b.arcanaSeal;delete b.scenePocket;n.actors[id]=b;t.data.copyId=id;t.members=[id];
  }
  if(kind==='prism'){const volume=prismVolume(e,world);if(['player',...Object.keys(n.actors)].some(id=>{const p=advancedPosition(n,id,world,t.plane);return p&&prismTouches(e,world,p,p,volume);}))endArcana(n,e);}
  n.lastSpell.manual=false;n.lastSpell.scene={kind:'arcana',mode:kind,effectId:e.id,events};if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function arcanaActions(s,e,id){const t=e.taskEffect;if(t?.mode!=='arcana')return null;return ({jar:id===t.owner?(t.data.phase==='container'?['possess','return-body','body-damage','break-container']:['to-container','body-damage','break-container']):['break-container'],wish:['light-day'],clone:['transfer','break-anchor'],contingency:id===t.owner?['trigger','drop']:[],cage:id===t.owner?['heal','question','borrow','view','release']:[],astral:id===t.owner?['return-all','return','sever','body-damage','materialize']:t.members.includes(id)?['return','sever','body-damage','materialize']:[],veil:['wake','travel'],prison:['release-condition','dispel'],simulacrum:['repair'],prism:['cross','layer']})[t.kind]||[];}
 function arcanaAction(state,r,{world,random=Math.random}={}){
  const {actorId='player',effectId,kind,now}=r;if(!B.validState(state)||r.revision!==state.revision||!Number.isFinite(now)||!world||r.confirmed!==true)fail('DND_ARCANA_TARGET');const n=copy(state);syncArcana(n,world,now,random);if(kind==='travel'&&r.destinationConfirmed===true&&n.lastArcana?.effectId===effectId){n.revision++;n.lastTask={mode:'arcana',kind,effectId,events:[],moves:n.lastArcana.moves};return n;}const e=arcanaRows(n).find(e=>e.id===effectId),t=e?.taskEffect;if(!t||t.starts>now||!arcanaActions(n,e,actorId).includes(kind))fail('DND_ARCANA_TARGET');const a=actorAt(n,actorId),d=t.data;let events=[],moves=[];
  if(t.kind==='jar'||t.kind==='wish'){const out=finalSpellAction(n,e,r,world,now,random);events=out.events;moves=out.moves;}
  else if(t.kind==='cage'){
   const owner=actorAt(n,t.owner);if(!heldConcentration(owner)||!d.remaining)fail('DND_ARCANA_TARGET');if(kind==='release'){endArcana(n,e);}else {taskSpend(n,actorId,now,true);if(kind==='heal'){if(T.mayHeal(owner))owner.hp=Math.min(owner.maxHp,owner.hp+B.rollDamage(2,8,0,{random}));}else if(kind==='borrow'){arcanaStatus(n,e,actorId,{nextD20:true},now,1);const effect=actorAt(n,actorId).warlockEffects[e.name];if(n.creatureTurns)effect.turnExpiry={actorId,phase:'start',round:n.creatureTurns.round+1};}else if(kind==='question'){if(!arcanaText(r.question)||!arcanaText(r.answer))fail('DND_ARCANA_TARGET');events.push({question:r.question,answer:r.answer});}else if(kind==='view'){if(r.familiarLocation!==true||!advancedPoint(r.point))fail('DND_ARCANA_TARGET');Object.assign(d,{sensor:copy(r.point),sensorUntil:now+1});events.push({sensor:copy(r.point)});}d.remaining--;if(!d.remaining)endArcana(n,e);}
  }else if(t.kind==='clone'){
   if(kind==='break-anchor'){endArcana(n,e);}else {const id=t.members[0],b=actorAt(n,id);if(now<d.matures||!deadForRevival(b)||!soulFree(n,id)||r.soulFree!==true||r.soulWilling!==true)fail('DND_ARCANA_TARGET');b.hp=b.maxHp;b.temporaryHp=0;b.conditions=[];b.warlockEffects={};b.spellEffects=[];if(b.deathSaves)b.deathSaves={successes:0,failures:0};if(b.creatureTraitState)b.creatureTraitState.dead=false;delete b.spellDefeatState;delete b.deathClock;delete b.summonDismissed;if(b.inventory){b.inventory={...b.inventory,items:[],coins:{cp:0,sp:0,ep:0,gp:0,pp:0}};if(S.valid(b))b.hands=[null,null];}if(b.mapParticipant)b.mapParticipant.position=copy(e.point);b.scenePlane=t.plane;if(id==='player')b.transitReturn={point:copy(e.point),plane:t.plane,ready:true};b.cloneRebirth={actionId:e.id,younger:d.younger};moves.push({id,to:copy(e.point),plane:t.plane,kind:'teleport'});endArcana(n,e);}
  }else if(t.kind==='contingency'){
   if(kind==='drop'){endArcana(n,e);}else {if(r.triggerSatisfied!==true)fail('DND_ARCANA_TRIGGER');endArcana(n,e);const b=actorAt(n,t.owner),spell=D.spells[d.spellId],grant=grants(b).find(g=>g.id===d.spellId&&g.origin===d.origin);if(!grant)fail('DND_SPELL_UNKNOWN');const paid=copy(b.features),oldTurns=n.creatureTurns;delete n.creatureTurns;const casted=cast(n,{id:e.id+':trigger',revision:n.revision,actorId:t.owner,origin:d.origin,spellId:d.spellId,slotLevel:d.level,targets:[t.owner],targetConfirmed:true,now,components:{verbal:true,somatic:true,material:true,materialHand:true,costlyMaterial:true,consumedMaterial:true},...d.payload,_storedRelease:true},{random,world});Object.assign(n,casted);actorAt(n,t.owner).features=paid;if(oldTurns)n.creatureTurns=oldTurns;events=n.lastSpell.events;}
  }else if(t.kind==='astral'){
   const ids=kind==='return-all'?[...t.members]:[r.targetId??actorId];if(ids.some(id=>!t.members.includes(id)))fail('DND_ARCANA_TARGET');if(kind==='return-all')taskSpend(n,actorId,now);else if(kind==='return')taskSpend(n,actorId,now);
   for(const id of ids){if(kind==='sever'){if(r.specificCordEffect!==true)fail('DND_ARCANA_TARGET');moves.push(arcanaRestore(n,e,id,{dead:true}));}else if(kind==='body-damage'){if(!int(r.damage,1,100000))fail('DND_ARCANA_TARGET');d.bodies[id].hp=Math.max(0,d.bodies[id].hp-r.damage);if(!d.bodies[id].hp)moves.push(arcanaRestore(n,e,id,{dead:true}));}else if(kind==='materialize'){if(!arcanaText(r.destinationPlane)||r.destinationPlane==='astral'||!advancedPoint(r.point))fail('DND_ARCANA_TARGET');const move=arcanaRestore(n,e,id);actorAt(n,id).scenePlane=r.destinationPlane;if(id==='player')actorAt(n,id).transitReturn={point:copy(r.point),plane:r.destinationPlane,ready:true};else actorAt(n,id).mapParticipant.position=copy(r.point);moves.push({...move,to:copy(r.point),plane:r.destinationPlane});}else moves.push(arcanaRestore(n,e,id));}if(!t.members.length)endArcana(n,e);
  }else if(t.kind==='veil'){
   if(kind==='wake'){const id=r.targetId??actorId;if(!t.members.includes(id))fail('DND_ARCANA_TARGET');removeWarlockEffect(actorAt(n,id),e.name);t.members=t.members.filter(x=>x!==id);if(!t.members.length)endArcana(n,e);}else {if(now<d.readyAt||r.destinationConfirmed!==true)fail('DND_ARCANA_TRIGGER');for(const id of t.members){const b=actorAt(n,id);if(!b.warlockEffects?.[e.name]||b.hp<d.initialHp[id])continue;removeWarlockEffect(b,e.name);b.scenePlane=d.destinationPlane;if(id==='player')b.transitReturn={point:copy(d.destination),plane:d.destinationPlane,ready:true};else if(b.mapParticipant)b.mapParticipant.position=copy(d.destination);moves.push({id,to:copy(d.destination),plane:d.destinationPlane,kind:'teleport'});}endArcana(n,e);}
  }else if(t.kind==='prison'){
   if(kind==='release-condition'&&r.conditionSatisfied!==true||kind==='dispel'&&r.dispelLevel!==9)fail('DND_ARCANA_TRIGGER');endArcana(n,e);
  }else if(t.kind==='simulacrum'){
   const b=actorAt(n,d.copyId);if(actorId!==t.owner||r.laboratory!==true||!int(r.hp,1,b.maxHp-b.hp))fail('DND_ARCANA_TARGET');if(!actorAt(n,t.owner).inventory?.coins)fail('DND_RITUAL_GOLD');const coins=B.spendCoins(actorAt(n,t.owner).inventory.coins,r.hp*10000);if(!coins)fail('DND_RITUAL_GOLD');actorAt(n,t.owner).inventory.coins=coins;b.hp+=r.hp;
  }else if(t.kind==='prism'){
   if(kind==='cross'){if(r.reachesWall!==true)fail('DND_ARCANA_TRIGGER');events=prismPass(n,e,r.targetId??actorId,world,now,random);}else {const index=d.layers.findIndex(Boolean);if(index<0)fail('DND_ARCANA_TARGET');const methods=['cold','wind','force','passwall','fire','daylight','dispel'];if(r.method!==methods[index])fail('DND_ARCANA_TRIGGER');if([0,2,4].includes(index)){if(!Number.isFinite(r.damage)||r.damage<=0||r.damage>100000)fail('DND_ARCANA_TARGET');d.damage[index]+=r.damage;if(d.damage[index]>=[25,0,60,0,25][index])d.layers[index]=false;}else {if([3,5,6].includes(index)&&r.effectLevel<(index===3?5:3))fail('DND_ARCANA_TRIGGER');d.layers[index]=false;}if(!d.layers.some(Boolean))endArcana(n,e);}
  }
  n.revision++;n.lastTask={mode:'arcana',kind,effectId,events,moves};if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function prismDistance(e,world,at){const d=e.taskEffect.data,p=world.point(e.point),q=world.point(at),end=world.point(d.direction);if(d.shape==='sphere')return Math.abs(Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)-d.sizeFt*.3048/2)/.3048;const dx=end.x-p.x,dz=end.z-p.z,length=Math.hypot(dx,dz);if(!length)return Infinity;const along=Math.max(-d.sizeFt*.3048/2,Math.min(d.sizeFt*.3048/2,((q.x-p.x)*dx+(q.z-p.z)*dz)/length)),nearest={x:p.x+dx/length*along,y:Math.max(p.y,Math.min(p.y+d.heightFt*.3048,q.y)),z:p.z+dz/length*along};return Math.hypot(q.x-nearest.x,q.y-nearest.y,q.z-nearest.z)/.3048;}
 function prismNear(s,e,id,world,now,random){const t=e.taskEffect,a=actorAt(s,id),at=advancedPosition(s,id,world,t.plane);if(!at||!a.hp||a.conditions?.includes('blinded')||t.data.allowed.includes(id)||prismDistance(e,world,at)>20+1e-8||world.canSee(at,e.point)!==true)return false;if(!B.savingThrow(a,'con',t.dc,{magical:true,conditions:['blinded'],random}).success)arcanaStatus(s,e,id,{statusKey:'prismatic-wall-glare',condition:'blinded'},now,1);return true;}
 function completeVeil(s,e){const t=e.taskEffect,d=t.data,moves=[];for(const id of t.members){const b=actorAt(s,id);if(!b?.warlockEffects?.[e.name]||b.hp<d.initialHp[id])continue;removeWarlockEffect(b,e.name);b.scenePlane=d.destinationPlane;if(id==='player')b.transitReturn={point:copy(d.destination),plane:d.destinationPlane,ready:true};else if(b.mapParticipant)b.mapParticipant.position=copy(d.destination);moves.push({id,to:copy(d.destination),plane:d.destinationPlane,kind:'teleport'});}endArcana(s,e);s.lastArcana={kind:'travel',effectId:e.id,moves};return moves;}

 function prismVolume(e,world){const d=e.taskEffect.data,G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea,p=world.point(e.point),to=world.point(d.direction),dir={x:to.x-p.x,y:0,z:to.z-p.z},length=Math.hypot(dir.x,dir.z);if(d.shape==='sphere')return G.create({shape:'sphere',origin:p,size:d.sizeFt*.3048/2});if(!length)fail('DND_SPELL_SPATIAL');return G.create({shape:'line',origin:{x:p.x-dir.x/length*d.sizeFt*.3048/2,y:p.y+d.heightFt*.3048/2,z:p.z-dir.z/length*d.sizeFt*.3048/2},direction:dir,size:d.sizeFt*.3048,width:.0254,height:d.heightFt*.3048});}
 function prismTouches(e,world,from,to,volume=prismVolume(e,world)){if(from.floor!==e.point.floor||to.floor!==e.point.floor)return false;const a=world.point(from),b=world.point(to);if(e.taskEffect.data.shape==='sphere')return volume.contains(a)!==volume.contains(b)||Math.abs(Math.hypot(a.x-world.point(e.point).x,a.y-world.point(e.point).y,a.z-world.point(e.point).z)-e.taskEffect.data.sizeFt*.3048/2)<.05;return !!volume.segmentInterval(a,b);}
 function prismPass(s,e,id,world,now,random){const t=e.taskEffect,d=t.data,a=actorAt(s,id);if(!a?.hp||planeOf(s,id)!==t.plane||d.allowed.includes(id))return [];const events=[];
  for(let i=0;i<7&&a.hp>0;i++){if(!d.layers[i])continue;if(i<5)events.push(...advancedDamage(s,e,[id],[{type:['fire','acid','lightning','poison','cold'][i],amount:B.rollDamage(10,6,0,{random})}],world,now,random,{save:'dex'}));else if(!B.savingThrow(a,'dex',t.dc,{magical:true,random}).success){if(i===5)arcanaStatus(s,e,id,{statusKey:'prismatic-wall-indigo',condition:'restrained',untilSave:true,repeatSave:'con',saveProgress:{successes:3,failures:3,condition:'petrified',permanent:true}},now);else {arcanaStatus(s,e,id,{statusKey:'prismatic-wall-violet',condition:'blinded',untilSave:true},now);a.warlockEffects['prismatic-wall-violet'].dc=t.dc;a.warlockEffects['prismatic-wall-violet'].prismViolet={owner:t.owner,round:s.creatureTurns?s.creatureTurns.round+1:null,at:now+.1};}}}return events;
 }
 function prismBlocks(state,from,to,world,now,{spell=false,magical=false}={}){return arcanaRows(state,'prism').some(e=>taskActive(state,e,now)&&e.taskEffect.plane===(state.player.scenePlane??'material')&&prismTouches(e,world,from,to)&&e.taskEffect.data.layers[spell?5:magical?1:0]);}
 function arcanaMove(s,id,from,to,kind,world,now,random=Math.random){if(!world)return false;let changed=false;for(const e of arcanaRows(s,'prism'))if(taskActive(s,e,now)){if(prismDistance(e,world,from)>20&&prismDistance(e,world,to)<=20)changed=prismNear(s,e,id,world,now,random)||changed;if(kind!=='teleport'&&prismTouches(e,world,from,to)){prismPass(s,e,id,world,now,random);changed=true;}}return changed;}
 function arcanaTurn(s,id,phase,world,now,random=Math.random){let changed=false;if(phase==='start'&&world)for(const e of arcanaRows(s,'prism'))if(taskActive(s,e,now))changed=prismNear(s,e,id,world,now,random)||changed;for(const a of [s.player,...Object.values(s.actors)]){const effect=a.warlockEffects?.['prismatic-wall-violet'],v=effect?.prismViolet;if(phase==='start'&&v?.owner===id&&(!s.creatureTurns||s.creatureTurns.round>=v.round)){const saved=B.savingThrow(a,'wis',effect.dc??17,{magical:true,random}).success;removeWarlockEffect(a,'prismatic-wall-violet');if(!saved)a.scenePlane='astral';changed=true;}}return changed;}
 function syncArcana(s,world,now,random=Math.random){if(!Number.isFinite(now))return false;let changed=syncFinalSpells(s,world,now,random);for(const e of [...arcanaRows(s)]){const t=e.taskEffect,d=t.data;if(now<t.starts)continue;
   if(['cage','clone','contingency','prison'].includes(t.kind)&&!propAt(s,d.anchor)){endArcana(s,e);changed=true;continue;}
   if(t.kind==='astral'){for(const id of [...t.members])if(!actorAt(s,id)?.hp){arcanaRestore(s,e,id);changed=true;}if(!t.members.length)endArcana(s,e);}
   if(t.kind==='veil'){for(const id of [...t.members])if(!actorAt(s,id)?.warlockEffects?.[e.name]||actorAt(s,id).hp<d.initialHp[id]){removeWarlockEffect(actorAt(s,id),e.name);t.members=t.members.filter(x=>x!==id);changed=true;}if(!t.members.length){endArcana(s,e);continue;}if(now>=d.readyAt){completeVeil(s,e);changed=true;continue;}}
   if(t.kind==='simulacrum'&&!actorAt(s,d.copyId)?.hp){endArcana(s,e);changed=true;continue;}
   if(e.expires!==null&&now>=e.expires){endArcana(s,e);changed=true;continue;}
  }return changed;
 }

 // Familias de armas, cargas y obras persistentes. Los volúmenes usan el puerto espacial común.
 const advancedKinds={ 'booming-blade':'booming','green-flame-blade':'green','lightning-arrow':'arrow','swift-quiver':'quiver','xge-aliento-de-dragon':'breath','delayed-blast-fireball':'bead','xge-ceremonia':'ceremony','xge-huesos-de-la-tierra':'pillars','xge-fortaleza-imponente':'fortress','antipathy-sympathy':'affinity'};
 const advancedModule=(file,global)=>typeof module==='object'&&module.exports?require('./'+file+'.js'):globalThis[global];
 const advancedPoint=p=>p&&Number.isSafeInteger(p.floor)&&p.floor>=0&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&(p.y===undefined||Number.isFinite(p.y));
 function advancedReach(state,id,to,world,feet,{sight=true}={}){const from=scenePoint(state,id,world);if(!from||!advancedPoint(to)||sceneDistance(world,from,to)>feet+1e-8||sight&&world.canSee(from,to)!==true||world.canAffect(from,to)!==true)fail('DND_SPELL_SPATIAL');return from;}
 function advancedDamage(state,e,ids,parts,world,now,random,{save=null,half=true}={}){
  const t=e.taskEffect,owner=actorAt(state,t.owner),events=[];
  for(const id of [...new Set(ids)]){const a=actorAt(state,id);if(!a?.hp||planeOf(state,id)!==t.plane||!T.acceptsSpell(a,e.level))continue;const saved=save&&B.savingThrow(a,save,t.dc,{magical:true,random}).success;
   const packets=parts.map(p=>({...p,amount:Math.floor(p.amount*(save?T.saveDamage(a,{ability:save,halfOnSuccess:half,success:!!saved,magical:true}):1))}));
   const out=B.resolveTurnDamage(state,id,packets,{sourceActor:owner,effectPlane:t.plane,magical:true,spell:true,now,random});B.copyDamageResult(a,out);events.push({targetId:id,saved:!!saved,damage:out.damage});
  }return events;
 }
 function advancedPosition(state,id,world,plane){const a=actorAt(state,id);if(!a||a.scenePocket||planeOf(state,id)!==plane)return null;return id==='player'?world.playerPosition?.():a.mapParticipant?.position??a.opportunityPractice?.position??null;}
 function advancedVolume(state,e,origin,direction,shape,sizeFt,world){
  const G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea,a=world.point(origin),b=direction&&world.point(direction);
  if(!a||shape==='cone'&&(!b||sceneDistance(world,origin,direction)<1e-8))fail('DND_SPELL_SPATIAL');
  const volume=G.create({shape,origin:a,size:sizeFt*.3048,...(b?{direction:{x:b.x-a.x,y:b.y-a.y,z:b.z-a.z}}:{})});
  return ['player',...Object.keys(state.actors)].filter(id=>{const p=advancedPosition(state,id,world,e.taskEffect.plane);return p&&planeOf(state,id)===e.taskEffect.plane&&volume.contains(world.point(p))&&world.canAffect(origin,p)===true;});
 }
 function advancedWeapon(state,ownerId,weaponId){const a=actorAt(state,ownerId),w=a?.attacks?.find(w=>w.id===(weaponId??a.activeAttackId)),arms=advancedModule('fh-dnd-arms','FHDndArms');if(!w||w.id==='unarmed'||w.natural||w.spellAttack||arms?.canUse(a,w)===false)fail('DND_ATTACK_INVALID');const profile=B.attackProfile({...a,activeAttackId:w.id},{state});if(profile.unavailable)fail('DND_ATTACK_INVALID');return {a,w,profile,arms};}
 function advancedStrike(state,e,targetId,world,now,random,{lightning=false,conjuredAmmo=false}={}){
  const t=e.taskEffect,{a,w,profile,arms}=advancedWeapon(state,t.owner,t.weaponId),to=scenePoint(state,targetId,world),from=advancedReach(state,t.owner,to,world,profile.longRangeFt??profile.rangeFt??5,{sight:false}),target=actorAt(state,targetId),distanceFt=sceneDistance(world,from,to);
  if(!target?.hp||targetId===t.owner||planeOf(state,targetId)!==t.plane||t.kind!=='quiver'&&t.kind!=='arrow'&&(profile.ranged||distanceFt>5+1e-8)||['quiver','arrow'].includes(t.kind)&&!profile.ranged)fail('DND_SPELL_TARGET');
  const E=advancedModule('fh-dnd-spell-effects','FHDndSpellEffects');if(E.charmedBy(a,targetId)||E.statusFlag(a,'cannotAttack'))fail('DND_ACTION_UNAVAILABLE');if(B.sanctuaryTarget(a,targetId,{targetAt:id=>actorAt(state,id),candidates:[],random})===null)return {targetId,hit:false,blocked:true};
  const cover=world.cover?.(from,to)??'none',weaponActor={...a,activeAttackId:w.id},context={...target,attackCover:cover,attackDistance:distanceFt},roll=B.rollAttack(weaponActor,context,{random,ranged:profile.ranged,attackKind:'weapon',ability:profile.ability,unseenAttacker:world.canSee(to,from)===false,attackerSeesTarget:world.canSee(from,to)===true,disadvantage:profile.disadvantage||distanceFt>(profile.rangeFt??5)||world.canSee(from,to)!==true}),face=roll.roll,modifier=E.rollModifier(a,n=>B.rollDie(n,random),'attack'),net=profile.attackBonus+modifier,plan=B.attackDecoy(weaponActor,context,{distanceFt,now}),decoy=plan?B.decoyResult(B.attackDecoy(weaponActor,context,{distanceFt,now,face:B.rollDie(20,random)}),face,net):null;
  if(decoy)B.consumeDecoy(target,decoy);a.spellEffects=weaponActor.spellEffects;a.warlockEffects=weaponActor.warlockEffects;
  const hit=!decoy&&cover!=='full'&&B.attackHits({...profile,attackBonus:net},context,face,weaponActor,t.owner),critical=hit&&B.attackCritical(context,weaponActor,t.owner,face);
  if(!conjuredAmmo){if(arms?.fireAllowed(a,w)===false)fail('DND_CROSSBOW_UNAVAILABLE');arms?.expend(a,w);}
  const spec=P.resolve(a,e.name,{slotLevel:e.level}),packets=[];
  if(lightning){packets.push({type:'lightning',amount:Math.floor(rollSpec(spec.damage[0],random,critical)*(hit?1:.5)),rolledDice:true});}
  else if(hit){packets.push({type:profile.damageType,amount:B.rollDamage(profile.damageCount,profile.damageDie,profile.damageBonus,{random,critical}),magical:!!profile.magical,rolledDice:true});if(['booming','green'].includes(t.kind))for(const p of spec.damage)packets.push({type:p.type,amount:rollSpec(p,random,critical),magical:true,rolledDice:true});}
  const riders=hit?attackRiders(state,t.owner,targetId,{weapon:true,melee:!profile.ranged,weaponId:w.id,weaponType:profile.damageType,distanceFt,critical,now,random}):{packets:[],effects:[]};packets.push(...riders.packets);
  if(packets.length){const out=B.resolveTurnDamage(state,targetId,packets,{sourceActor:a,magical:lightning,spell:lightning,attack:true,now,random});B.copyDamageResult(target,out);}
  if(hit)finishAttackRiders(state,t.owner,targetId,riders,{world,now,random});B.reveal(a);B.breakSpellVeil(a,'attack');return {targetId,hit,critical,face};
 }
 function castSceneAdvanced(state,request,{world,random}){
  const {actorId,spellId,now}=request,spell=spellDefinition(spellId,request),kind=spell.advanced.kind,caster=actorAt(state,actorId),grant=caster&&grants(caster).find(g=>g.id===spellId&&g.origin===request.origin);
  if(!B.validState(state)||!grant||!world||!Number.isFinite(now)||!heldConcentration(caster))fail('DND_SPELL_UNAVAILABLE');
  const profile=P.resolve(caster,spellId,{slotLevel:request.slotLevel,ability:grant.ability,metamagic:request.metamagic}),starts=now+(spell.automatic_long_cast||0)+(request.ritual?10:0),t={mode:'advanced',kind,owner:actorId,plane:planeOf(state,actorId),starts,concentrating:profile.duration.concentration,dc:grant.dc??8+profile.modifier+Math.ceil(caster.level/4)+1,members:[],data:{}},from=scenePoint(state,actorId,world);let point=from,expires=profile.duration.permanent?null:starts+profile.duration.minutes;
  if(!from)fail('DND_SPELL_SPATIAL');
  if(['booming','green','arrow','quiver'].includes(kind)){
   const {w,profile:p}=advancedWeapon(state,actorId,request.weaponId);t.weaponId=w.id;
   if(['booming','green'].includes(kind)&&p.ranged||['arrow','quiver'].includes(kind)&&!p.ranged||['booming','green'].includes(kind)&&request.weaponWorthConfirmed!==true||kind==='quiver'&&request.quiverHasAmmo!==true)fail('DND_ATTACK_INVALID');
   if(['booming','green'].includes(kind)){advancedReach(state,actorId,scenePoint(state,request.targetId,world),world,5);t.members=[request.targetId];if(request.secondaryTarget){const second=scenePoint(state,request.secondaryTarget,world),first=scenePoint(state,request.targetId,world);if(request.secondaryTarget===request.targetId||!second||planeOf(state,request.secondaryTarget)!==t.plane||sceneDistance(world,first,second)>5+1e-8||world.canSee(from,second)!==true||world.canAffect(first,second)!==true)fail('DND_SPELL_TARGET');t.data.secondary=request.secondaryTarget;}}
  }else if(kind==='breath'){const id=request.targetId??actorId;point=scenePoint(state,id,world);advancedReach(state,actorId,point,world,5);if(!actorAt(state,id)?.hp||request.willing!==true||request.hasMouth!==true||!['acid','cold','fire','lightning','poison'].includes(request.damageType))fail('DND_SPELL_TARGET');t.members=[id];t.data.type=request.damageType;}
  else if(kind==='bead'){point=request.point;advancedReach(state,actorId,point,world,profile.range.feet);t.data.dice=12+profile.slotLevel-7;t.data.charges=0;t.data.clock=starts;}
  else if(kind==='pillars'){
   const pillars=request.pillars;if(request.groundConfirmed!==true||!Array.isArray(pillars)||!pillars.length||pillars.length>6+2*(profile.slotLevel-6))fail('DND_SPELL_TARGET');
   t.data.pillars=pillars.map((p,i)=>{advancedReach(state,actorId,p.point,world,120);if(!Number.isFinite(p.heightFt)||p.heightFt<=0||p.heightFt>30||pillars.slice(0,i).some(other=>sceneDistance(world,other.point,p.point)<5-1e-8))fail('DND_SPELL_SPATIAL');return {point:copy(p.point),heightFt:p.heightFt,hp:30,ac:5,rubble:false,pin:p.pin===true,occupants:[]};});point=copy(pillars[0].point);expires=null;
  }else if(kind==='fortress'){point=request.point;advancedReach(state,actorId,point,world,5280);if(request.groundConfirmed!==true||request.spaceConfirmed!==true||world.canOccupy?.(point)===false)fail('DND_SPELL_SPATIAL');expires=starts+10080;Object.assign(t.data,{meals:100,mealDay:0,servants:100,widthFt:120,wallsFt:20,towersFt:30,casts:1,lastCast:starts,firstCast:starts});}
  else if(kind==='affinity'){point=request.point??scenePoint(state,request.targetId,world);advancedReach(state,actorId,point,world,60);if(!['antipathy','sympathy'].includes(request.affinity)||typeof request.creatureKind!=='string'||!request.creatureKind.trim()||request.creatureKind.length>120||!Number.isFinite(request.cubeFt)||request.cubeFt<=0||request.cubeFt>200)fail('DND_SPELL_TARGET');Object.assign(t.data,{affinity:request.affinity,creatureKind:request.creatureKind.trim().toLowerCase(),cubeFt:request.cubeFt,records:{}});if(request.targetId&&actorAt(state,request.targetId)){const size=String(actorAt(state,request.targetId).size??D.monsters[actorAt(state,request.targetId).bestiaryId]?.size??'Medium').toLowerCase();if(size==='gargantuan')fail('DND_SPELL_TARGET');t.members=[request.targetId];}}
  else if(kind==='ceremony'){
   const mode=request.ceremony,ids=request.ceremonyTargets??[request.targetId],choices=['atonement','water','age','dedication','funeral','wedding'];if(mode==='atonement'&&(typeof request.originalAlignment!=='string'||!request.originalAlignment.trim()||request.originalAlignment.length>120))fail('DND_SPELL_TARGET');if(!choices.includes(mode)||!Array.isArray(ids)||!ids.length||ids.length>20||new Set(ids).size!==ids.length||mode!=='wedding'&&ids.length!==1||mode==='wedding'&&ids.length<2||request.eligible!==true||request.willing!==true)fail('DND_SPELL_TARGET');
   for(const id of ids){const a=actorAt(state,id),p=scenePoint(state,id,world);advancedReach(state,actorId,p,world,5);if(mode==='water'){const prop=utilityObject(state,id,now);if(!prop||Math.abs((prop.object?.water??Infinity)-.125)>1e-6)fail('DND_SPELL_TARGET');}else if(!a||mode==='funeral'&&a.hp>0||mode!=='funeral'&&(!a.hp||['age','dedication','wedding'].includes(mode)&&(a.creatureType??'humanoid')!=='humanoid')||['age','dedication'].includes(mode)&&a.ceremonyHistory?.includes(mode))fail('DND_SPELL_TARGET');}
   t.members=mode==='water'?[]:ids;t.data={ceremony:mode,anchor:mode==='water'?ids[0]:null};expires=starts+(['age','dedication'].includes(mode)?1440:['wedding','funeral'].includes(mode)?10080:.000001);
  }
  const n=cast(state,{...request,sceneTargets:true,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{scene:true,dm:true,random});if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  syncWarlockEffects(n,now);const e={id:request.id,name:spellId,targetId:'prop',point:copy(point),school:spell.school,level:profile.slotLevel,expires,taskEffect:t};if(kind==='booming')for(const old of [...n.sceneMagic||[]])if(old.name===spellId&&old.taskEffect?.members?.includes(request.targetId))endTask(n,old);n.sceneMagic=[...(n.sceneMagic||[]),e];const owner=actorAt(n,actorId),c=owner.spellcasting?.concentration;if(c?.actionId===request.id){c.targets=[...new Set([actorId,...t.members])];c.expires=expires;}
  const events=[];
  if(['booming','green'].includes(kind)){
   const hit=advancedStrike(n,e,request.targetId,world,now,random);events.push(hit);
   if(hit.hit&&kind==='green'&&t.data.secondary){const count=[5,11,17].filter(l=>caster.level>=l).length,amount=Math.max(0,profile.modifier+(count?B.rollDamage(count,8,0,{random}):0));events.push(...advancedDamage(n,e,[t.data.secondary],[{type:'fire',amount}],world,now,random));}
   if(!hit.hit||kind==='green')n.sceneMagic=n.sceneMagic.filter(x=>x.id!==e.id);else {t.data.origin=copy(scenePoint(n,request.targetId,world));t.data.feet=0;t.data.dice=1+[5,11,17].filter(l=>caster.level>=l).length;t.data.untilRound=n.creatureTurns?n.creatureTurns.round+(n.creatureTurns.order.indexOf(actorId)<=n.creatureTurns.at?1:0):null;}
  }
  if(kind==='pillars')for(const p of t.data.pillars){for(const id of ['player',...Object.keys(n.actors)]){const a=actorAt(n,id),at=scenePoint(n,id,world),size=String(a.size??D.monsters[a.bestiaryId]?.size??'Medium').toLowerCase();if(!a.hp||!at||planeOf(n,id)!==t.plane||!['tiny','small','medium'].includes(size)||sceneDistance(world,p.point,at)>2.5+1e-8)continue;const saved=!(request.failSaveTargets||[]).includes(id)&&B.savingThrow(a,'dex',t.dc,{magical:true,random}).success;events.push({targetId:id,saved});if(saved)continue;p.occupants.push(id);if(id!=='player'&&a.mapParticipant)a.mapParticipant.position={...at,y:(at.y||0)+p.heightFt*.3048};if(id==='player')n.lastSpell.moves=[...(n.lastSpell.moves||[]),{id,from:copy(at),to:{...at,y:(at.y||0)+p.heightFt*.3048},kind:'forced'}];if(p.pin){events.push(...advancedDamage(n,e,[id],[{type:'bludgeoning',amount:B.rollDamage(6,6,0,{random})}],world,now,random));applyStatus(n,id,spell,{kind:'status',condition:'restrained',untilSave:true},{owner:actorId,actionId:e.id,level:e.level,now,dc:t.dc,duration:{permanent:true,minutes:0,concentration:false},random});}}}
  if(kind==='ceremony'){
   const mode=t.data.ceremony;
   for(const id of t.members){const a=actorAt(n,id);if(['age','dedication'].includes(mode)){a.ceremonyHistory=[...new Set([...(a.ceremonyHistory||[]),mode])];applyStatus(n,id,spell,{kind:'status',rollModifier:{sides:4,sign:1,scopes:[mode==='age'?'check':'save']}},{owner:actorId,actionId:e.id,level:e.level,now:starts,dc:t.dc,duration:{minutes:1440,concentration:false},random});}else if(mode==='funeral')a.corpseWardUntil=expires;else if(mode==='atonement'){const success=S.testD20(actorAt(n,actorId),'skill','insight',{dc:20,random}).success;events.push({targetId:id,success});if(success){a.alignmentRestored=true;if(request.originalAlignment)a.alignment=request.originalAlignment;}}}
   if(mode==='water'){const p=propAt(n,t.data.anchor);p.object.holyWater=true;p.object.purified=true;}
  }
  if(kind==='fortress')for(const old of [...n.sceneMagic]){if(old.id===e.id||old.name!==spellId||old.taskEffect?.owner!==actorId)continue;const d=old.taskEffect.data;if(old.taskEffect.plane===t.plane&&sceneDistance(world,old.point,point)<1&&starts-d.lastCast<=10080+1e-8){t.data.casts=d.casts+1;t.data.firstCast=d.firstCast;if(starts-d.firstCast>=525600)e.expires=null;}endTask(n,old);}
  n.lastSpell.manual=false;n.lastSpell.scene={kind:'advanced',mode:kind,effectId:e.id,events};if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function advancedActions(state,e,id){const t=e.taskEffect;if(t?.mode!=='advanced')return null;return ({breath:id===t.members[0]?['breathe']:[],bead:id===t.owner?['detonate','touch']:['touch'],arrow:id===t.owner?['shoot']:[],quiver:id===t.owner?['volley']:[],pillars:['escape','damage-pillar','clear'],fortress:['meal'],affinity:['save'],ceremony:[],booming:[]})[t.kind]||[];}
 function detonateAdvanced(state,e,world,now,random){const t=e.taskEffect;if(t.data.detonated)return [];t.data.detonated=true;const amount=B.rollDamage(t.data.dice+t.data.charges,6,0,{random}),ids=advancedVolume(state,e,e.point,null,'sphere',20,world);const events=advancedDamage(state,e,ids,[{type:'fire',amount}],world,now,random,{save:'dex'});state.sceneMagic=state.sceneMagic.filter(x=>x.id!==e.id);const a=actorAt(state,t.owner);if(a?.spellcasting?.concentration?.actionId===e.id)a.spellcasting.concentration=null;state.lastAdvanced={spellId:e.name,events};return events;}
 function lightningArrowResult(state,owner,targetId,weapon,result,world,now,random=Math.random){
  const e=taskEffects(state,now,'lightning-arrow').find(e=>e.taskEffect.owner===owner),a=actorAt(state,owner),target=actorAt(state,targetId);if(!e||!target||!world||!weapon||weapon.spellAttack||result.blocked||!S.rangedAttack(weapon))return result;
  const profile=P.resolve(a,e.name,{slotLevel:e.level}),raw=Math.floor(rollSpec(profile.damage[0],random,result.critical)*(result.hit?1:.5)),amount=B.mitigateDamage(target,raw,'lightning',{magical:true,spell:true,attack:true})+(result.hexNecrotic||0)+(result.pactNecrotic||0)+(result.curseNecrotic||0),pools=B.absorbDamage(target,amount),at=scenePoint(state,targetId,world),others=advancedVolume(state,e,at,null,'sphere',10,world).filter(id=>id!==targetId),events=advancedDamage(state,e,others,[{type:'lightning',amount:B.rollDamage(2+e.level-3,8,0,{random})}],world,now,random,{save:'dex'});
  endTask(state,e);state.lastAdvanced={spellId:e.name,events};return {...result,damageType:'lightning',magical:true,damage:Math.min(target.hp+pools.absorbed,amount),damageBeforePool:amount,temporaryHpDamage:pools.absorbed,hpDamage:pools.hpDamage,defeated:target.hp>0&&pools.hp===0,overkill:Math.max(0,amount-(target.temporaryHp||0)-target.hp)};
 }
 function advancedAction(state,request,{world,random=Math.random}={}){
  const {effectId,kind,now,actorId='player'}=request;if(!B.validState(state)||request.revision!==state.revision||request.confirmed!==true||!world||!Number.isFinite(now))fail('DND_SCENE_TASK');const n=copy(state);syncAdvanced(n,world,now,random);const e=taskEffects(n,now).find(e=>e.id===effectId),t=e?.taskEffect;if(t?.mode!=='advanced'||!advancedActions(n,e,actorId).includes(kind)||planeOf(n,actorId)!==t.plane)fail('DND_SCENE_TASK');const a=actorAt(n,actorId);let events=[];const moves=[];
  if(kind==='breathe'){if(request.hasMouth!==true)fail('DND_SPELL_TARGET');taskSpend(n,actorId,now);const point=scenePoint(n,actorId,world),ids=advancedVolume(n,e,point,request.point,'cone',15,world).filter(id=>id!==actorId),spec=P.resolve(actorAt(n,t.owner),e.name,{slotLevel:e.level}).damage[0];events=advancedDamage(n,e,ids,[{type:t.data.type,amount:rollSpec(spec,random)}],world,now,random,{save:'dex'});}
  else if(kind==='volley'||kind==='shoot'){const ids=request.attackTargets??[request.targetId];if(!Array.isArray(ids)||ids.length!==(kind==='volley'?2:1))fail('DND_SPELL_TARGET');if(kind==='volley'&&request.quiverHeld!==true)fail('DND_SPELL_TARGET');const {w}=advancedWeapon(n,t.owner,t.weaponId);if(kind==='volley'&&/crossbow/i.test(w.id)&&!has(actorAt(n,t.owner),'crossbow-expert'))fail('DND_ATTACK_INVALID');taskSpend(n,actorId,now,kind==='volley');for(const id of ids){const hit=advancedStrike(n,e,id,world,now,random,{lightning:kind==='shoot',conjuredAmmo:kind==='volley'});events.push(hit);if(kind==='shoot'&&!hit.blocked){const at=scenePoint(n,id,world),others=advancedVolume(n,e,at,null,'sphere',10,world).filter(x=>x!==id);events.push(...advancedDamage(n,e,others,[{type:'lightning',amount:B.rollDamage(2+e.level-3,8,0,{random})}],world,now,random,{save:'dex'}));endTask(n,e);}else if(kind==='shoot')endTask(n,e);}}
  else if(kind==='detonate'){events=detonateAdvanced(n,e,world,now,random);}
  else if(kind==='touch'){advancedReach(n,actorId,e.point,world,5);const saved=B.savingThrow(a,'dex',t.dc,{magical:true,random}).success;events.push({targetId:actorId,saved});if(!saved)events.push(...detonateAdvanced(n,e,world,now,random));else {advancedReach(n,actorId,request.point,world,40);if(world.canOccupy?.(request.point)===false)fail('DND_SPELL_SPATIAL');e.point=copy(request.point);events.push(...detonateAdvanced(n,e,world,now,random));}}
  else if(kind==='damage-pillar'||kind==='clear'){const p=t.data.pillars[request.pillarIndex];if(!p)fail('DND_SPELL_TARGET');advancedReach(n,actorId,p.point,world,kind==='clear'?5:120);if(kind==='clear'){if(!p.rubble||request.clearingCompleted!==true)fail('DND_SPELL_TARGET');p.cleared=true;}else {if(!int(request.damage,1,100000)||request.damageConfirmed!==true)fail('DND_SPELL_TARGET');p.hp=Math.max(0,p.hp-request.damage);if(!p.hp&&!p.rubble){p.rubble=true;for(const id of p.occupants){removeWarlockEffect(actorAt(n,id),e.name);const target=actorAt(n,id);if(target?.mapParticipant)target.mapParticipant.position={...p.point};if(id==='player')moves.push({id,from:{...p.point,y:(p.point.y||0)+p.heightFt*.3048},to:{...p.point},kind:'forced'});events.push({targetId:id,...journeyFall(n,id,p.heightFt,now,random)});}p.occupants=[];}}}
  else if(kind==='escape'){const p=t.data.pillars.find(p=>p.occupants.includes(actorId));if(!p||!a.warlockEffects?.[e.name]||!['str','dex'].includes(request.ability))fail('DND_SPELL_TARGET');taskSpend(n,actorId,now);const success=B.rollDie(20,random)+Math.floor((a.abilities[request.ability]-10)/2)>=t.dc;if(success){removeWarlockEffect(a,e.name);p.occupants=p.occupants.filter(id=>id!==actorId);if(a.mapParticipant)a.mapParticipant.position=copy(p.point);else if(actorId==='player')moves.push({id:actorId,from:{...p.point,y:(p.point.y||0)+p.heightFt*.3048},to:copy(p.point),kind:'forced'});events.push({targetId:actorId,...journeyFall(n,actorId,p.heightFt,now,random)});}events.push({targetId:actorId,success});}
  else if(kind==='meal'){if(!t.data.meals||sceneDistance(world,scenePoint(n,actorId,world),e.point)>120)fail('DND_SCENE_TASK');t.data.meals--;a.nourishedUntil=Math.max(a.nourishedUntil||0,now+1440);}
  else if(kind==='dismiss'){if(request.confirmed!==true)fail('DND_SCENE_TASK');endTask(n,e);}
  else if(kind==='save'){advancedAffinity(n,e,actorId,world,now,random,true);}
  n.revision++;n.lastTask={mode:'advanced',kind,effectId,events,moves,meals:t.data.meals};if(!B.validState(n))fail('DND_SPELL_INVALID');return n;
 }
 function advancedAuraDistance(world,e,at,anchor){const a=world.point(anchor),b=world.point(at),half=e.taskEffect.data.cubeFt*.3048/2,nearest=Object.fromEntries(['x','y','z'].map(k=>[k,Math.max(a[k]-half,Math.min(a[k]+half,b[k]))]));const G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea;return G.distance(b,nearest)/.3048;}
 function advancedAffinity(state,e,id,world,now,random,repeat=false){const t=e.taskEffect,d=t.data,a=actorAt(state,id),at=advancedPosition(state,id,world,t.plane),anchor=t.members[0]?advancedPosition(state,t.members[0],world,t.plane):e.point;if(!a?.hp||!at||!anchor||planeOf(state,id)!==t.plane||a.abilities.int<3)return false;const label=String(a.bestiaryId??a.creatureType??'humanoid').toLowerCase();if(label!==d.creatureKind&&(a.creatureType??'humanoid')!==d.creatureKind)return false;const near=advancedAuraDistance(world,e,at,anchor)<=60+1e-8,seen=world.canSee(at,anchor)===true,record=d.records[id];if(record?.immuneUntil>now)return false;
  if(!near&&!seen&&!record)return false;if(record&&!repeat&&now<record.nextSave){if(d.affinity==='antipathy'){if(!near&&!seen)removeWarlockEffect(a,e.name);else if(record.affected&&!a.warlockEffects?.[e.name])applyStatus(state,id,D.spells[e.name],{kind:'status',condition:'frightened'},{owner:t.owner,actionId:e.id,level:e.level,now,dc:t.dc,effectPlane:t.plane,duration:{minutes:Math.max(.00001,e.expires-now),concentration:false},random});}return false;}
  if(repeat&&record&&(near||seen)&&now<record.nextSave)return false;
  const saved=B.savingThrow(a,'wis',t.dc,{magical:true,conditions:d.affinity==='antipathy'?['frightened']:[],random}).success;d.records[id]={affected:!saved,immuneUntil:saved?now+1:0,nextSave:now+1440};
  if(saved)removeWarlockEffect(a,e.name);else applyStatus(state,id,D.spells[e.name],{kind:'status',...(d.affinity==='antipathy'?{condition:'frightened'}:{})},{owner:t.owner,actionId:e.id,level:e.level,now,dc:t.dc,effectPlane:t.plane,duration:{minutes:Math.max(.00001,e.expires-now),concentration:false},random});return true;
 }
 function advancedMove(state,id,from,to,kind,world,now,random=Math.random){if(kind!=='walk'||!world||!from||!to)return false;let changed=false;for(const e of [...state.sceneMagic||[]]){const t=e.taskEffect;if(t?.mode!=='advanced'||!taskActive(state,e,now))continue;if(t.kind==='booming'&&t.members.includes(id)){t.data.feet+=sceneDistance(world,from,to);if(t.data.feet>=5-1e-8){advancedDamage(state,e,[id],[{type:'thunder',amount:B.rollDamage(t.data.dice,8,0,{random})}],world,now,random);endTask(state,e);}changed=true;}}return changed;}
 function advancedMoveAllowed(state,id,from,to,world,now){for(const e of state.sceneMagic||[]){const t=e.taskEffect;if(t?.mode!=='advanced'||t.kind!=='affinity'||planeOf(state,id)!==t.plane||!taskActive(state,e,now)||!t.data.records[id]?.affected)continue;const anchor=t.members[0]?scenePoint(state,t.members[0],world):e.point;if(!anchor)continue;if(t.data.affinity==='antipathy'&&!actorAt(state,id)?.warlockEffects?.[e.name])continue;const a=advancedAuraDistance(world,e,from,anchor),b=advancedAuraDistance(world,e,to,anchor);if(t.data.affinity==='antipathy'&&b<a-1e-8||t.data.affinity==='sympathy'&&b>a+1e-8)return false;}return true;}
 function advancedTurn(state,id,phase,world,now,random=Math.random){let changed=false;for(const e of [...state.sceneMagic||[]]){const t=e.taskEffect;if(t?.mode!=='advanced')continue;if(t.kind==='booming'&&phase==='start'&&id===t.owner&&state.creatureTurns?.round>=t.data.untilRound){endTask(state,e);changed=true;}else if(t.kind==='bead'&&phase==='end'&&id===t.owner&&taskActive(state,e,now)){t.data.charges++;t.data.clock=now;changed=true;}else if(t.kind==='affinity'&&phase==='end'&&world)changed=advancedAffinity(state,e,id,world,now,random,true)||changed;}return changed;}
 function syncAdvanced(state,world,now,random=Math.random){if(!Number.isFinite(now))return false;let changed=false;for(const e of [...state.sceneMagic||[]]){const t=e.taskEffect;if(t?.mode!=='advanced'||now<t.starts)continue;
   if(t.kind==='bead'&&!state.creatureTurns){const ticks=Math.max(0,Math.floor((Math.min(now,e.expires)-t.data.clock)*10+1e-7));if(ticks){t.data.charges+=ticks;t.data.clock+=ticks/10;changed=true;}}
   if(t.kind==='pillars'&&world)for(const p of t.data.pillars){const before=p.occupants;p.occupants=before.filter(id=>{const at=advancedPosition(state,id,world,t.plane);return at&&Math.hypot(at.x-p.point.x,at.z-p.point.z)<=2.5*.3048+1e-8&&Math.abs((at.y||0)-(p.point.y||0)-p.heightFt*.3048)<.1;});for(const id of before)if(!p.occupants.includes(id)){removeWarlockEffect(actorAt(state,id),e.name);changed=true;}}
   if(t.kind==='fortress'){const day=Math.floor((now-t.starts)/1440);if(day>t.data.mealDay){t.data.mealDay=day;t.data.meals=100;changed=true;}}
   if(!taskActive(state,e,now)){if(t.kind==='bead'){if(!world)continue;detonateAdvanced(state,e,world,now,random);}else endTask(state,e);changed=true;continue;}
   if(t.kind==='affinity'&&world)for(const id of ['player',...Object.keys(state.actors)])changed=advancedAffinity(state,e,id,world,now,random)||changed;
   if(t.kind==='ceremony'&&t.data.ceremony==='wedding'&&world){for(const id of t.members){const a=actorAt(state,id);if(!a)continue;const near=t.members.some(other=>other!==id&&actorAt(state,other)?.hp&&sceneDistance(world,scenePoint(state,id,world),scenePoint(state,other,world))<=30+1e-8);if(near&&!a.warlockEffects?.[e.name]){applyStatus(state,id,D.spells[e.name],{kind:'status',armorBonus:2},{owner:t.owner,actionId:e.id,level:e.level,now,dc:t.dc,duration:{minutes:e.expires-now,concentration:false},random});changed=true;}else if(!near&&a.warlockEffects?.[e.name]){removeWarlockEffect(a,e.name);changed=true;}}}
  }return changed;}

 function castSceneMagic(state, request, {random=Math.random,dm=false,chooseTemporaryHp,chooseWishReroll,world=null}={}){
  if(request?.origin==='wish'&&!request._wishCopy)return executeWishCopy(state,request,{random,dm,chooseTemporaryHp,world});
  if(request?.spellId==='wish')return castWish(state,request,{world,random,chooseWishReroll});
  if(request?.spellId==='magic-jar')return castJar(state,request,{world,random});
  if(!request||!dm&&request.spellId!=='hex'&&!sceneResource(request.spellId,request.origin)||!sceneSpell(request.spellId,request.origin)||!Number.isFinite(request.now))fail('DND_SCENE_MAGIC');
  const {actorId,spellId,targetId,slotLevel,now,distance,willing,weightLb}=request;
  if(D.spells[spellId]?.scene_cast==='arcana')return castSceneArcana(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='advanced')return castSceneAdvanced(state,request,{world,random});
  if(spellId==='hex')return castHex(state,request,random,world);
  if(D.spells[spellId]?.scene_cast==='transit')return castSceneTransit(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='journey')return castSceneJourney(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='task')return castSceneTask(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='utility')return castSceneUtility(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='projection')return castSceneProjection(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='revive')return castSceneRevive(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='influence')return castSceneInfluence(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='message')return castSceneMessage(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='consult')return castSceneConsult(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='transform')return castSceneTransform(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='summon')return castSceneSummon(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='survey')return castSceneSurvey(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='connection')return castSceneConnection(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='teleport')return castSceneTeleport(state,request,{world,random});
  if(D.spells[spellId]?.scene_cast==='light')return castSceneLight(state,request,random,world);
  if(advancedInvocation(spellId,request.origin))return castWarlockInvocation(state,request,{random,world});
  if(sceneInvocation(spellId,request.origin))return castInvocation(state,request,{random,chooseTemporaryHp,world});
  const caster=actorAt(state,actorId),actualTarget=actorAt(state,targetId),prop=propAt(state,targetId),effects=sceneEffects(state,now);
  const isDetect=spellId==='detect-magic',isLevitate=spellId==='levitate';
  const maxDistance=spellReach(caster,spellId,request.metamagic),duration=P.resolve(caster,spellId,{slotLevel,metamagic:request.metamagic}).duration.minutes,start=now+(request.ritual?10.1:0);
  const matches=!isDetect&&!isLevitate?effects.filter(e=>request.effectId?e.id===request.effectId:(actualTarget||prop)&&e.targetId===targetId):[];
  if(isDetect?targetId!==actorId:!Number.isFinite(distance)||distance<0||distance>maxDistance+1e-8||
     isLevitate&&(!actualTarget&&!prop||request.visible!==true||!Number.isFinite(weightLb)||weightLb<=0||weightLb>500||typeof willing!=='boolean')||
     !isLevitate&&!actualTarget&&!prop&&!matches.length)fail('DND_SCENE_TARGET');
  if(world&&!isDetect&&sceneResource(spellId,request.origin)){const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial,G=typeof module==='object'&&module.exports?require('../../core/fh-spatial-area.js'):globalThis.FHSpatialArea,from=W.position(state,actorId,world),to=matches.find(e=>e.id===request.effectId)?.point??prop?.point??(actualTarget&&W.position(state,targetId,world));if(!from||!to||!G.point(world.point(to))||G.distance(world.point(from),world.point(to))>maxDistance*.3048+1e-7||world.canAffect(from,to)!==true||isLevitate&&world.canSee(from,to)!==true||request.effectId&&matches.some(e=>e.targetId!==targetId))fail('DND_SCENE_TARGET');}
  // Reusar turno, componentes, saldo de dote y protecciones del lanzador.
  const id=actualTarget?targetId:actorId;
  const n=cast(state,{...request,targets:[id],manual:true,outcomes:[{targetId:id}]},{random,dm:true,scene:true});
  if(n.lastSpell.delayed||n.lastSpell.countered)return n;
  const p=actorAt(n,actorId),c=p.spellcasting?.concentration;
  if(isDetect){c.expires=start+duration;n.lastSpell.scene={kind:'detect',duration};}
  else if(isLevitate){
   const grant=grants(caster).find(g=>g.id===spellId&&g.origin===request.origin);
   const dc=grant.dc??8+Math.floor((caster.abilities[grant.ability]-10)/2)+Math.ceil(caster.level/4)+1;
   const save=willing||!actualTarget?null:B.savingThrow(actualTarget,'con',dc,{magical:true,random});
   const feet=request.feet??20;
   if(!Number.isInteger(feet)||feet<1||feet>20)fail('DND_SCENE_TARGET');
   if(save?.success||n.lastSpell.events[0]?.blocked)p.spellcasting.concentration=null;
   else Object.assign(c,{expires:now+duration,feet,targets:[targetId]});
   n.lastSpell.scene={kind:'levitate',lifted:!save?.success&&!n.lastSpell.events[0]?.blocked,save,feet,duration};
  }else{
   const results=[],level=slotLevel??3,ability=grants(caster).find(g=>g.id===spellId&&g.origin===request.origin).ability;
   for(const e of matches.filter(e=>Number.isInteger(e.level))){
    const roll=e.level>level?B.rollDie(20,random):null,total=roll===null?null:roll+Math.floor((caster.abilities[ability]-10)/2);
    const ended=!n.lastSpell.events[0]?.blocked&&!(e.taskEffect?.kind==='prison'&&level<9)&&!(e.taskEffect?.kind==='prism'&&e.taskEffect.data.layers.findIndex(Boolean)!==6)&&(roll===null||total>=10+e.level);
    if(ended)removeSceneMagic(n,e);
    results.push({id:e.id,name:e.name,level:e.level,ended,roll,total,dc:roll===null?null:10+e.level});
   }
   n.lastSpell.scene={kind:'dispel',results};
  }
  if(sceneResource(spellId,request.origin))n.lastSpell.manual=false;
  B.syncSpellVeil(n,now);
  return n;
 }
 function liftInfo(state,id,now){
  for(const e of taskEffects(state,now))if(e.taskEffect.mode==='journey'&&e.taskEffect.members.includes(id)&&e.taskEffect.altitudes[id]>0)return {owner:e.taskEffect.owner,feet:e.taskEffect.altitudes[id],expires:e.expires,journeyEffect:e.id,journeyKind:e.taskEffect.kind};
  for(const [owner,a] of [['player',state.player],...Object.entries(state.actors)]){
   const c=a.spellcasting?.concentration;
   if(c?.spellId==='levitate'&&heldConcentration(a)&&c.expires>now&&c.targets?.includes(id)&&c.feet>=0)return {owner,feet:c.feet,expires:c.expires};
  }
  return null;
 }
 function shiftLift(state,{id,delta,now,confirmed,moveLeft=0}){
  if(!confirmed||!Number.isInteger(delta)||!delta||Math.abs(delta)>20)fail('DND_SCENE_LIFT');
  const lift=liftInfo(state,id,now);
  if(!lift||lift.journeyEffect)fail('DND_SCENE_LIFT');
  const n=copy(state),t=n.creatureTurns;
  if(t&&(!t.active||t.order[t.at]!==lift.owner||lift.owner!==id&&t.actionsUsed?.includes(lift.owner)||t.levitationShift===true))fail('DND_SCENE_LIFT');
  const c=actorAt(n,lift.owner).spellcasting.concentration,newHeight=Math.max(0,c.feet+delta),cost=Math.abs(newHeight-c.feet);
  if(!cost||t&&id===lift.owner&&(!Number.isFinite(moveLeft)||moveLeft+1e-8<cost))fail('DND_SCENE_LIFT');
  c.feet=newHeight;
  if(t){
   t.levitationShift=true;
   if(lift.owner!==id)t.actionsUsed=[...(t.actionsUsed||[]),lift.owner];
   else if(id==='player'){
    const m=t.tacticalMovement||(t.tacticalMovement={feet:0,roughFeet:0,run:0,straight:0});m.climbFeet=(m.climbFeet||0)+cost;m.run=m.straight=0;
   }
  }
  n.revision++;return n;
 }
 // El motor del mapa comprueba el camino y los espacios ocupados.
 function graspDestination(state,index,from){
  const t=state.creatureTurns,e=state.lastSpell?.events?.[index],p=actorAt(state,e?.targetId)?.mapParticipant?.position;
  if(!e?.hadarGrasp||!p||!actorAt(state,e.targetId).hp||!from||p.floor!==from.floor||
   ![p.x,p.z,from.x,from.z].every(Number.isFinite)||t?.graspUsed||state.lastSpell.events.some(x=>x.pulledFt))return null;
  const dx=p.x-from.x,dz=p.z-from.z,d=Math.hypot(dx,dz);
  // Exactamente 10 ft sin colocar la criatura encima del lanzador.
  if(d<3.048+.55)return null;
  return {targetId:e.targetId,from:p,to:{x:p.x-dx*3.048/d,z:p.z-dz*3.048/d,floor:p.floor}};
 }
 function applyGrasp(state,index,from,canMove){
  const plan=graspDestination(state,index,from);
  if(!plan||typeof canMove!=='function'||canMove(plan)!==true)return false;
  actorAt(state,plan.targetId).mapParticipant.position=plan.to;
  state.lastSpell.events[index].pulledFt=10;
  if(state.creatureTurns)state.creatureTurns.graspUsed=true;
  return true;
 }
 function applyLethargy(state,index,confirmed){
  const t=state.creatureTurns,e=state.lastSpell?.events?.[index],a=e&&actorAt(state,e.targetId);
  if(confirmed!==true||!e?.lethargyHit||!a?.hp||!a.mapParticipant||!t?.active||t.order[t.at]!=='player'||t.lanceUsed)return false;
  a.lanceLethargy={untilRound:t.round+1};t.lanceUsed=true;
  e.lethargyUntilRound=t.round+1;return true;
 }
 const transmutable=['acid','cold','fire','lightning','poison','thunder'];
 const metamagicKeys=['feat:metamagic-adept','class:sorcery-points'];
 const twinCandidates=new Set(['cure-wounds','inflict-wounds','healing-word','sacred-flame','poison-spray','ray-of-frost','heal','invisibility','longstrider']);
 function metamagicOptions(actor,id,level=D.spells[id]?.level){
  const spell=D.spells[id],base=actor.features?.class?.choices?.metamagic||[],feat=actor.features?.feats?.find(x=>x.id==='metamagic-adept');
  if(!spell||!feat)return [];
  const remaining=C.balances(actor).filter(r=>metamagicKeys.includes(r.key)).reduce((n,r)=>n+r.remaining,0);
  return [...new Set([...(feat.metamagic||[]),...base])].flatMap(id=>{
   const cost=id==='subtle'||id==='distant'&&Number.isFinite(spellReach(actor,spell.id))||
    id==='transmuted'&&!spell.on_impact?.some(e=>['damage-choice','scale-choice'].includes(e.kind))&&automatic.has(spell.id)&&spell.damage?.some(p=>transmutable.includes(p.type))||
    id==='careful'&&automatic.has(spell.id)&&!!spell.dc||
    id==='extended'&&P.duration(spell,level).minutes>=1?1:
    id==='quickened'&&spell.casting_time==='1 action'?2:id==='heightened'&&automatic.has(spell.id)&&!!spell.dc?3:
    id==='empowered'&&!spell.effect_timing&&automatic.has(spell.id)&&!!(spell.damage?.length||spell.spell_orbs?.action.damage?.length)?1:
    id==='seeking'&&automatic.has(spell.id)&&!!(attackRange(actor,spell.id)||spell.spell_orbs?.ranged)?2:
    id==='twinned'&&twinCandidates.has(spell.id)&&automatic.has(spell.id)&&P.resolve(actor,spell,{slotLevel:level}).targeting.max===1?Math.max(1,level):0;
   return cost?[{id,cost,remaining}]:[];
  });
 }
 function payMetamagic(actor,cost){
  let current=actor,due=cost;
  for(const key of metamagicKeys){
   const can=C.balances(current).find(b=>b.key===key)?.remaining||0,amount=Math.min(can,due);
   if(amount>0){current=C.spend(current,key,amount);due-=amount;}
   if(!due)return current;
  }
  fail('DND_METAMAGIC_POINTS');
 }
 function rememberSpellTiming(t,id,entry){
  if(t?.active&&t.order[t.at]===id)t.spellTimings={...t.spellTimings,[id]:[...(t.spellTimings?.[id]||[]),entry]};
 }
 function cast(state,request,{chooseCounterspell,counterWorld,chooseSanctuary,chooseHealingAllocation,random=Math.random,dm=false,chooseLegendary=null,chooseElven=null,choosePiercer=null,chooseFlamesDie=null,chooseLuck,allyFortune,chooseEmpowered,chooseSeeking,chooseTomb,chooseFamiliarResistance,chooseTalisman,chooseTemporaryHp,chooseStandReaction,playerPosition=null,opportunity=null,scene=false,world=null,arms=(typeof module==="object"&&module.exports?require("./fh-dnd-arms.js"):globalThis.FHDndArms)}={}){
  if(!B.validState(state)||!request||request.revision!==state.revision||typeof request.id!=='string'||!request.id||request.id.length>160||(state.spellActions||[]).includes(request.id))fail('DND_SPELL_STALE');
  if(request.origin==='wish'&&!request._wishCopy)return executeWishCopy(state,request,{chooseCounterspell,counterWorld,chooseSanctuary,chooseHealingAllocation,random,dm,scene,world});
  if(!request._interrupted&&!request._wishCopy){const interception=counterInterception(state,request,{chooseCounterspell,counterWorld,world,random});if(interception){const n=cast(interception.state,{...request,revision:interception.state.revision,_interrupted:true,...(interception.stopped?{countered:true,manual:true,sceneTargets:true,targets:[request.actorId],outcomes:[{targetId:request.actorId}]}:{})},{chooseSanctuary,chooseHealingAllocation,random,dm:interception.stopped||dm,scene:interception.stopped||scene,world:interception.stopped?null:world});if(interception.stopped)n.lastSpell.countered=true;return n;}}
  let spatial=null,orbPlan=null;
  if(world){
   const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial;
   const caster=request.actorId==='player'?state.player:state.actors[request.actorId];
   spatial=D.spells[request.spellId]?.spell_weapon?(()=>{const p=weapons().plan(state,request,world,{initial:true,rangeFt:caster?spellReach(caster,request.spellId,request.metamagic):null});return {targets:[...new Set(p.targets)],contexts:{},weapon:p};})():W.resolve(state,request,world,caster?spellReach(caster,request.spellId,request.metamagic):null);
   for(const id of spatial.targets){const old=request.mapAttacks?.[id]||(request.mapAttack?.id===id?request.mapAttack:{});spatial.contexts[id]={...old,...spatial.contexts[id]};}
   request={...request,targets:spatial.targets,targetConfirmed:true,mapAttacks:spatial.contexts,
    mapAttack:spatial.contexts[spatial.targets[0]]};
  }
  const next=copy(state);if(request.targets?.some(id=>id!==request.actorId))breakTimeStop(next);const actor=request.actorId==='player'?next.player:next.actors[request.actorId];if(!actor||actor.jarDormant||!S.valid(actor)||!request._storedRelease&&(actor.hp===0||actor.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c))))fail('DND_SPELL_UNAVAILABLE');
  const E=typeof module==='object'&&module.exports?require('./fh-dnd-spell-effects.js'):globalThis.FHDndSpellEffects;
  E?.expire(next,{now:request.now});
  if(!request._storedRelease&&(E.statusFlag(actor,'cannotCast')||actor.resurrectionExhausted||actor.shellDefense||next.creatureTurns?.surprised?.includes(request.actorId)||E.formEntry(actor)&&!E.formEntry(actor).allowsSpellcasting))fail('DND_SPELL_UNAVAILABLE');
  const grant=grants(actor).find(s=>s.id===request.spellId&&(!request.origin||s.origin===request.origin));if(!grant)fail('DND_SPELL_UNKNOWN');if(grant.origin==='feat:telepathic'&&grant.id==='detect-thoughts')fail('DND_SPELL_USE_TELEPATHIC');if(request._storedRelease)grant.ignoreComponents=true;const spell=spellDefinition(grant.id,request),level=request.slotLevel??spell.level;
  if(spell.id==='wish'&&actor.wishLost)fail('DND_WISH_LOST');
  const weapon=!!spell.spell_weapon&&!request.manual,ammo=!!spell.spell_orbs&&!request.manual;
  if(ammo){if(!Number.isFinite(request.now)||request.ritual)fail('DND_SPELL_SPATIAL');orbPlan=orbs().plan(state,request,world,{initial:true});}
  if(weapon&&(!world||!Number.isFinite(request.now)||request.ritual))fail('DND_SPELL_SPATIAL');
  if(spell.on_impact?.some(e=>e.kind!=='push')&&!Number.isFinite(request.now))fail('DND_SPELL_TARGET');
  const Z=typeof module==='object'&&module.exports?require('./fh-dnd-spell-zones.js'):globalThis.FHDndSpellZones;
  const zone=Z?.supported(spell.id)===true&&!request.manual;
  if(zone&&(!world||!spatial?.area||!Number.isFinite(request.now)||request.ritual&&!spell.automatic_ritual))fail('DND_SPELL_SPATIAL');
  if(sceneSpell(spell.id,grant.origin)&&!scene)fail('DND_SPELL_USE_SCENE');
  if(!request._wishCopy&&actor.arcaneDeflection&&spell.level>0)fail('DND_SPELL_UNAVAILABLE');
  if(spell.id==='misty-step'&&['feat:fey-touched','feat:fey-teleportation'].includes(grant.origin))fail('DND_SPELL_DESTINATION');
  const metamagic=request.metamagic??null,meta=metamagicOptions(actor,spell.id,level).find(o=>o.id===metamagic),
   subtle=metamagic==='subtle',quickened=metamagic==='quickened',twinned=metamagic==='twinned',extended=metamagic==='extended',castingTime=quickened?'1 bonus action':spell.casting_time;
  const extras=request.metamagicExtras??[];
  if(!Array.isArray(extras)||new Set(extras).size!==extras.length||extras.some(v=>!['empowered','seeking'].includes(v)||metamagic===v||
   !metamagicOptions(actor,spell.id,level).some(o=>o.id===v))|| (metamagic||extras.length)&&(!meta&&metamagic||request.ritual||opportunity))fail('DND_METAMAGIC_OPTION');
  const empower=metamagic==='empowered'||extras.includes('empowered'),seek=metamagic==='seeking'||extras.includes('seeking');
  const reserved=meta&&!['empowered','seeking'].includes(meta.id)?meta.cost:0;
  if(state.creatureTurns&&castingTime==='1 bonus action'&&!B.bonusActionAvailable(state,request.actorId))fail('DND_BONUS_ACTION_UNAVAILABLE');
  // Interfaz de mesa: sólo el impacto del látigo. El DM decide si aplica el arrastre opcional.
  const whipAttack=request.whipAttack===true&&spell.id==='thorn-whip'&&!request.manual&&!request.ritual;
  if(request.whipAttack&&!whipAttack)fail('DND_SPELL_INVALID');
  const transmuted=metamagic==='transmuted',from=request.metamagicFrom,to=request.metamagicType;
  if(transmuted&&(request.manual||!transmutable.includes(from)||!transmutable.includes(to)||from===to||!spell.damage?.some(p=>p.type===from)))fail('DND_METAMAGIC_OPTION');
  const choice=request.effectChoice??request.restore;
  const profile=P.resolve(actor,spell.id,{slotLevel:level,metamagic,ability:grant.ability,effectChoice:choice});
  if(!request.manual&&profile.effects.some(e=>e.choices&&!e.choices.includes(choice)))fail('DND_SPELL_EFFECT_CHOICE');
  const selectedDamage=profile.effects.find(e=>e.kind==='damage-choice');
  const damageParts=profile.damage.map((p,i)=>{const type=selectedDamage&&!request.manual&&(selectedDamage.part===undefined||selectedDamage.part===i)?choice:p.type;return {...p,type:transmuted&&type===from?to:type};});
  const fireSpell=[...damageParts,...(spell.spell_orbs?.action.damage||[])].some(d=>d.type==='fire'),phlegethos=actor.features?.feats?.some(f=>f.id==='flames-phlegethos')===true;
  if(request.ignite===true&&(!fireSpell||!phlegethos||!next.creatureTurns&&!Number.isFinite(request.now)))fail('DND_FLAMES');
  let flamesRerolls=0;
  const onOne=d=>fireSpell&&d.type==='fire'&&phlegethos&&typeof chooseFlamesDie==='function'?info=>{
   if(chooseFlamesDie(info)!==true)return false;
   flamesRerolls++;return true;
  }:null;
  const reacts=opportunity!==null;
  if(reacts&&(!B.reactionAvailable(state,'player')||!has(actor,'war-caster')||request.actorId!=='player'||request.manual||request.ritual||
   state.creatureTurns.order[state.creatureTurns.at]!==opportunity.id||request.targets?.length!==1||request.targets[0]!==opportunity.id||
   next.actors[opportunity.id]?.mapParticipant?.relation!=='hostile'||opportunity.cover==='full'||
   opportunityRange(actor,spell.id)===null||!Number.isFinite(opportunity.distance)||opportunity.distance<0||
   opportunity.distance>opportunityRange(actor,spell.id)+1e-8))fail('DND_SPELL_OPPORTUNITY');
  if(spell.automatic_long_cast&&(state.creatureTurns||request.castingCompleted!==true||!Number.isFinite(request.now)))fail('DND_SPELL_UNAVAILABLE');
  const takesAttackAction=!request._wishCopy&&!reacts&&!request.ritual&&castingTime==='1 action';
  if(takesAttackAction&&state.creatureTurns&&(!state.creatureTurns.active||state.creatureTurns.order[state.creatureTurns.at]!==request.actorId||
   state.creatureTurns.actionsUsed?.includes(request.actorId)||!B.turnChoiceAllowed(state,request.actorId,'action')||B.hasWarlockEffect(actor,'slow')&&state.creatureTurns.bonusActionsUsed?.includes(request.actorId)))fail('DND_SPELL_UNAVAILABLE');
  const identity={kind:'spell',spellId:spell.id,origin:grant.origin,level,innate:request.innate===true,...(metamagic?{metamagic}:{}),...(transmuted?{from,to}:{})};
  const pendingSpell=B.delayedSpell(state,request.actorId);
  const completing=takesAttackAction&&(pendingSpell?.metamagic??null)===metamagic&&B.completingSpell(state,request.actorId,identity);
  if(reserved&&!completing&&meta.remaining<reserved)fail('DND_METAMAGIC_POINTS');
  const t=state.creatureTurns,atOwnTurn=t?.active&&t.order[t.at]===request.actorId,
   timing={bonus:castingTime==='1 bonus action',cantripAction:takesAttackAction&&level===0};
  const previous=atOwnTurn?t.spellTimings?.[request.actorId]||[]:[];
  if(!request._wishCopy&&(timing.bonus&&previous.some(x=>!x.cantripAction)||!timing.cantripAction&&previous.some(x=>x.bonus)))fail('DND_METAMAGIC_TIMING');
  if(!int(level,spell.level,9)||spell.level===0&&level!==0)fail('DND_SPELL_SLOT');
  const confirmation=request.components,focus=confirmation?.artisanTool,weaponFocus=confirmation?.pactFocus===true;
  if(weaponFocus&&!pactFocus(actor,grant,spell))fail('DND_SPELL_FOCUS');
  const fullHands=request.actorId==='player'&&arms?.somaticHandsFull(actor);
  if(focus&&(!confirmation.focusConfirmed||focus!==artisanFocus(actor,grant)||fullHands))fail('DND_SPELL_FOCUS');
  const material=needsMaterial(actor,grant,spell);
  const requiresVoice=!subtle&&spell.components.includes('V'),requiresGesture=!subtle&&spell.components.includes('S');
  if(!grant.ignoreComponents&&requiresVoice&&(actor.conditions?.includes('silenced')||E.statusFlag(actor,'silenced')))fail('DND_SPELL_COMPONENTS');
  if(!grant.ignoreComponents&&(requiresVoice||requiresGesture||material||spell.materialGp>0||spell.consumed)&&
   (!confirmation||requiresVoice&&confirmation.verbal!==true||
   requiresGesture&&(confirmation.somatic!==true||
    fullHands&&!has(actor,'war-caster')&&!(material&&(confirmation.materialHand===true||weaponFocus)))||
   material&&!focus&&!weaponFocus&&confirmation.material!==true||
   spell.materialGp>0&&confirmation.costlyMaterial!==true||spell.consumed&&confirmation.consumedMaterial!==true))fail('DND_SPELL_COMPONENTS');
  if(initiate(grant)&&(request.ritual||!completing&&!initiateMethods(actor,grant).some(m=>m.level===level&&m.id===(level===0?'cantrip':request.innate?'free':'class:slot:'+level))))fail('DND_SPELL_SLOT');
  const tableReaction=!reacts&&/^1 reaction/i.test(spell.casting_time);
  if(tableReaction&&((!request.manual&&!automatic.has(spell.id))||!dm||!B.reactionAvailable(next,request.actorId,{now:request.now,exploration:true})||request.triggerConfirmed!==true))fail('DND_SPELL_UNAVAILABLE');
  if(reacts||tableReaction)B.markReaction(next,request.actorId,request.now);
  if(initiate(grant)&&next.creatureTurns&&!tableReaction&&!['1 action','1 bonus action'].includes(spell.casting_time))fail('DND_SPELL_UNAVAILABLE');
  if(request.ritual&&(!spell.ritual||!['wizard','cleric','druid','bard','artificer'].includes(actor.classId)&&!grant.ritualOnly&&!(actor.classId==='warlock'&&actor.features?.class?.choices?.pact==='chain'&&spell.id==='find-familiar')))fail('DND_SPELL_RITUAL');
  if(grant.ritualOnly&&!request.ritual||request.ritual&&(next.creatureTurns||level!==spell.level))fail('DND_SPELL_RITUAL');
  let resource=null,pactSpend=null;
  if(grant.pactRequired&&!completing){
   const mode=invocationCastMode(actor,grant);
   if(request.ritual||request.innate!==true||!mode?.pact||mode.level!==level||!mode.remaining)fail('DND_INVOCATION_PACT');
   pactSpend=mode.pact;resource=C.balances(actor).find(b=>b.key===grant.resourceKey);
  }
  const atWill=grant.origin!=='class'&&grant.uses===null&&!grant.ritualOnly;
  if(atWill&&!request._wishCopy&&level!==spell.level)fail('DND_SPELL_SLOT');
  if(!completing&&spell.level>0&&!request.ritual&&!atWill&&!pactSpend&&!request._storedRelease){if(request.innate){resource=C.balances(actor).find(b=>b.key===grant.resourceKey&&b.remaining>0);if(!resource||level!==spell.level)fail('DND_SPELL_SLOT');}else{if(grant.slotCasting===false||grant.classSlotsOnly&&actor.classId!==grant.classId)fail('DND_SPELL_SLOT');resource=C.balances(actor).find(b=>b.key==='class:slot:'+level&&b.remaining>0);if(!resource)fail('DND_SPELL_SLOT');}}
  const veil=spell.id==='invisibility'&&!request.manual&&!request.ritual,
   stride=spell.id==='longstrider'&&!request.manual&&!request.ritual,
   trace=spell.id==='pass-without-trace'&&!request.manual&&!request.ritual;
  if((stride||trace)&&!Number.isFinite(request.now))fail('DND_SPELL_TARGET');
  if(veil&&!Number.isFinite(request.now))fail('DND_SPELL_TARGET');
  const ids=request.targets;if(!Array.isArray(ids)||!ids.length&&!spatial?.area&&!weapon||ids.length>50||new Set(ids).size!==ids.length)fail('DND_SPELL_TARGET');
  if(twinned&&(ids.length!==2||request.twinnedCreatures!==true))fail('DND_METAMAGIC_OPTION');
  if(veil&&(!twinned&&ids.length>profile.targeting.max||!ids.every(id=>id===request.actorId||request.touchConfirmed?.includes(id))))fail('DND_SPELL_TARGET');
  if(stride&&(!twinned&&ids.length>profile.targeting.max||!ids.every(id=>id===request.actorId||request.touchConfirmed?.includes(id))))fail('DND_SPELL_TARGET');
  if(trace&&!ids.every(id=>id===request.actorId||request.nearConfirmed?.includes(id)))fail('DND_SPELL_TARGET');
  if(!request.sceneTargets&&(!spell.area_of_effect||profile.targeting.selectInArea)&&ids.length>(weapon?spell.spell_weapon.attacks:profile.targeting.max))fail('DND_SPELL_TARGET');
  if(profile.targeting.excludeSelf&&ids.includes(request.actorId))fail('DND_SPELL_TARGET');
  if(grant.selfOnly&&(ids.length!==1||ids[0]!==request.actorId))fail('DND_SPELL_SELF_ONLY');
  if(spell.id==='friends'&&ids.some(id=>actorAt(next,id)?.mapParticipant?.relation==='hostile'))fail('DND_SPELL_TARGET');
  if(spell.followup&&(!world||!request.spatial?.point||world.canOccupy?.(request.spatial.point)===false))fail('DND_SPELL_SPATIAL');
  const targets=ids.map(id=>id==='player'?next.player:next.actors[id]);if(targets.some(t=>!t||!B.validCombatant(t)&&!S.valid(t)))fail('DND_SPELL_TARGET');
  if(!request.manual&&!request.sceneTargets&&!profile.area&&targets.some((t,i)=>{
   const type=t.creatureType||(S.valid(t)?'humanoid':null),r=profile.targeting;
   return r.maxSize&&!E.sizeAllowed({...t,size:t.size??D.monsters?.[t.bestiaryId]?.size},r.maxSize)||r.kind==='self'&&ids[i]!==request.actorId||r.creatureTypes&&!r.creatureTypes.includes(type)||r.excludedCreatureTypes?.includes(type);
  }))fail('DND_SPELL_TARGET');
  // Position, visibility, target type and costly inventory must be confirmed by the DM,
  // not inferred from absent sprites or unchecked client geometry.
  if(request.targetConfirmed!==true)fail('DND_SPELL_TARGET');
  if(spell.willing_required&&!request.manual&&ids.some(id=>id!==request.actorId&&!request.willingTargets?.includes(id)))fail('DND_SPELL_TARGET');
  if((spell.id==='regenerate'||spell.id==='heroes-feast')&&!request.manual&&targets.some(a=>a.creatureTraitState?.dead||a.deathSaves?.failures>=3||spell.id==='heroes-feast'&&!a.hp))fail('DND_SPELL_TARGET');
  if(armorSpells.has(spell.id)){
   if(!Number.isFinite(request.now)||ids.length!==1)fail('DND_SPELL_TARGET');
   if(spell.id==='shield'&&(ids[0]!==request.actorId||request.triggerConfirmed!==true))fail('DND_SPELL_TARGET');
   if(spell.id==='mage-armor'&&targets.some(a=>a.features?.creation?.input?.armorId&&a.features.creation.input.armorId!=='none'))fail('DND_SPELL_TARGET');
   if(spell.id==='warding-bond'&&ids[0]===request.actorId)fail('DND_SPELL_TARGET');
  }
  if(!weapon&&metamagic==='distant'&&request.mapAttack){
   const {id,distance,cover}=request.mapAttack,range=spellReach(actor,spell.id,'distant');
   if(id!==ids[0]||cover==='full'||!Number.isFinite(distance)||distance<0||distance>range+1e-8)fail('DND_SPELL_TARGET');
  }

  if(request.sceneTargets&&!scene)fail('DND_SPELL_TARGET');
  if(request.manual&&!dm)fail('DND_SPELL_EFFECT_MANUAL');
  if(request.traitDecisions&&!dm)fail('DND_TRAIT_DM_REQUIRED');
  const diseaseCure=spell.id==='lesser-restoration'&&choice==='disease';const manual=request.manual===true||!automatic.has(spell.id)&&!diseaseCure&&!whipAttack||request.ritual&&!spell.automatic_ritual||!spell.automatic_long_cast&&!['1 action','1 bonus action'].includes(spell.casting_time)&&!(tableReaction&&automatic.has(spell.id));if(manual&&(!dm||!Array.isArray(request.outcomes)||request.outcomes.length!==ids.length))fail('DND_SPELL_EFFECT_MANUAL');
  const weaponPreparation=!manual?weaponSpells().plan(next,request,profile,grant):null;
  const durationMinutes=profile.duration.minutes,mod=Math.floor((actor.abilities[grant.ability]-10)/2),dc=grant.dc||8+mod+Math.ceil(actor.level/4)+1,events=[];
  if(!manual&&!profile.area&&ids.some(id=>E.charmedBy(actor,id))&&(profile.damage.length||spell.dc||profile.effects.some(e=>['defeat','reduce-max-hp'].includes(e.kind))))fail('DND_SPELL_TARGET');
  const rays=profile.projectiles.count;
  const shots=request.projectileAllocation===undefined?null:P.allocation(profile,request.projectileAllocation);
  if(shots&&(!profile.projectiles.individual||shots.some(id=>!ids.includes(id))||ids.some(id=>!shots.includes(id))))fail('DND_SPELL_ALLOCATION');
  const protectedIds=metamagic==='careful'?request.metamagicTargets:[];
  if(!Array.isArray(protectedIds)||metamagic==='careful'&&(!protectedIds.length||protectedIds.length>Math.max(1,Math.floor((actor.abilities.cha-10)/2))||
   new Set(protectedIds).size!==protectedIds.length||protectedIds.some(id=>!ids.includes(id)))||
   metamagic==='heightened'&&!ids.includes(request.heightenedTarget)||manual&&['careful','heightened','twinned'].includes(metamagic))fail('DND_METAMAGIC_OPTION');
  if(reserved&&!completing)Object.assign(actor,payMetamagic(actor,reserved));
  let poweredDice=0,seekingUsed=false;
  const availablePoints=()=>C.balances(actor).filter(r=>metamagicKeys.includes(r.key)).reduce((n,r)=>n+r.remaining,0);
  const after=empower&&typeof chooseEmpowered==='function'?(faces,sides)=>{
   const cap=Math.min(faces.length,Math.max(1,Math.floor((actor.abilities.cha-10)/2))-poweredDice);
   if(cap<=0||!poweredDice&&availablePoints()<1)return faces;
   const picks=chooseEmpowered({faces:[...faces],sides,cap});
   if(!Array.isArray(picks)||!picks.length||picks.length>cap||new Set(picks).size!==picks.length||picks.some(i=>!int(i,0,faces.length-1)))return faces;
   if(!poweredDice)Object.assign(actor,payMetamagic(actor,1));
   poweredDice+=picks.length;return faces.map((v,i)=>picks.includes(i)?B.rollDie(sides,random):v);
  }:null;
  if(takesAttackAction&&next.creatureTurns){
   const pending=B.delayedSpell(next,request.actorId);
   if(pending?.round===next.creatureTurns.round)B.clearDelayedSpell(next,request.actorId);
   if(!completing&&B.hasWarlockEffect(actor,'slow')){
    const face=B.rollDie(20,random);
    if(face>=11){
     if(resource)Object.assign(actor,C.spend(actor,resource.key));
     if(pactSpend)Object.assign(actor,C.spend(actor,pactSpend));
     // Empezar y terminar los componentes son dos acciones, pero el coste se paga una vez.
     const delayed=B.delaySpell(next,request.actorId,{...identity,...(pactSpend?{pact:pactSpend}:{})},face);
     next.creatureTurns.actionsUsed=[...(next.creatureTurns.actionsUsed||[]),request.actorId];
     next.revision++;next.actionSequence++;next.spellActions=[...(next.spellActions||[]),request.id].slice(-200);
     next.lastSpell={id:request.id,spellId:spell.id,events:[],castingTime:'1 action',delayed,...(metamagic?{metamagic,metamagicCost:reserved}:{})};
     B.breakSpellVeil(actor);delete actor.warlockShroud;
     if(requiresVoice)B.reveal(actor);
     rememberSpellTiming(next.creatureTurns,request.actorId,timing);
     B.syncSpellVeil(next,request.now);
     if(!B.validState(next))fail('DND_SPELL_INVALID');
     return next;
    }
   }
  }
  const missileRoll=!manual&&profile.projectiles.sharedDamageRoll?rollSpec(profile.damage[0],random,false,1,null,after):null;
  const rollPart=(d,critical=false)=>rollSpec(d,random,critical,actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)?2:1,onOne(d),after);
  const areaRolls=!spell.random_impact&&!zone&&!manual&&!['repeat-save','turn-start','attack-hit'].includes(spell.effect_timing)&&(spell.area_of_effect||profile.targeting.sharedDamageRoll)?damageParts.map(d=>d.variants?.length?new Map():rollPart(d)):null;
  function areaDamage(index,d){
   const shared=areaRolls[index];
   if(!(shared instanceof Map))return shared;
   if(!shared.has(d.formula))shared.set(d.formula,rollPart(d));
   return shared.get(d.formula);
  }
  const exclusions=spell.pool_exclusions||{},poolTargets=!manual&&profile.hpPool?new Set(E.selectHpPool(ids.map((id,i)=>({id,actor:targets[i]})),rollSpec(profile.hpPool,random),(t,id)=>!exclusions.types?.includes(t.creatureType)&&!exclusions.immunities?.some(c=>E.conditionImmune(t,c,actor))&&!exclusions.conditions?.some(c=>t.conditions?.includes(c))&&(!exclusions.magicalSleep||!B.aspectOfMoon(t)&&!t.features?.race?.traits?.some(c=>['fey-ancestry','trance'].includes(c)))&&T.acceptsSpell(t,level,request.traitDecisions?.[id]?.acceptSpell===true))):null;
  const moves=[];
  let sharedHealing=null,healingShares=null;
  if(!manual&&spell.shared_healing_budget&&profile.healing){
   const total=rollSpec(profile.healing,random),eligible=targets.map(t=>T.mayHeal(t)&&T.acceptsSpell(t,level)?t:{hp:0,maxHp:0});
   const shares=request.healingAllocation??chooseHealingAllocation?.({total,targets:eligible.map((t,i)=>({id:ids[i],hp:t.hp,maxHp:t.maxHp}))});
   if(shares===null)fail('DND_SPELL_CANCELLED');healingShares=E.allocateHealing(eligible,total,shares??null);
  }
  const chainQueue=[...ids];
  for(let i=0;i<(zone||weapon||ammo?0:spell.random_impact?.chainFt&&!manual?chainQueue.length:manual||spatial?.area?ids.length:Math.max(ids.length,rays));i++){
   const at=shots?ids.indexOf(shots[i]):i%ids.length,packets=[];let target=targets[at],targetId=ids[at],randomResult=null;if(spell.random_impact?.chainFt&&!manual){targetId=chainQueue[i];target=actorAt(next,targetId);}
   if(!manual&&!profile.area&&target!==actor&&E.statusFlag(target,'sanctuaryWard')&&(damageParts.length||spell.dc)){
    const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial;
    const candidates=world?['player',...Object.keys(next.actors)].filter(id=>{try{W.resolve(next,{...request,targets:[id]},world,spellReach(actor,spell.id,metamagic));return !E.charmedBy(actor,id);}catch{return false;}}):ids;
    const redirected=B.sanctuaryTarget(actor,targetId,{targetAt:id=>actorAt(next,id),candidates,choose:chooseSanctuary,random});
    if(redirected===null){events.push({targetId,blocked:true,damage:0,healing:0});continue;}
    targetId=redirected;target=actorAt(next,targetId);
    if(world&&!Object.hasOwn(spatial.contexts,targetId))spatial.contexts[targetId]=W.resolve(next,{...request,targets:[targetId]},world,spellReach(actor,spell.id,metamagic)).contexts[targetId];
   }
   const decision=request.traitDecisions?.[targetId]||{};if(spell.followup&&(targetId===request.actorId||(request.actorId==='player'?'ally':actor.mapParticipant?.relation)===(targetId==='player'?'ally':target.mapParticipant?.relation)||target.mapParticipant?.relation==='neutral'))continue;if(E.spellImmune(target,spell.id)||poolTargets&&!poolTargets.has(targetId)||profile.targeting.unaffectedCreatureTypes?.includes(target.creatureType)||Number.isFinite(profile.targeting.minIntelligence)&&target.abilities.int<profile.targeting.minIntelligence||Number.isFinite(profile.targeting.maxIntelligence)&&target.abilities.int>profile.targeting.maxIntelligence||!T.acceptsSpell(target,level,decision.acceptSpell===true)||world&&Z?.spellBlocked(next,{spellId:spell.id,casterId:request.actorId,targetPoint:targetId==='player'?world.playerPosition():target.mapParticipant?.position,world,now:request.now})){events.push({targetId,blocked:true,damage:0,healing:0});continue;}let damage=0,healing=0,hit=true,critical=false,saved=false,roll=null,conditions=null,piercerRerolled=false,feintDie=0;
   if(spell.id==='heal'||diseaseCure&&manual)cleanseCondition(target,'disease',level);
   if(spell.id==='heal'&&!manual)cleanseCondition(target,'ability-reduction',level);
   if(profile.projectiles.blockedBy.some(effect=>target.warlockEffects?.[effect])){hit=false;}
   else if(diseaseCure){}
   else if(!manual&&profile.effects.some(e=>e.kind==='damage-alternative'&&e.creatureTypes.includes(target.creatureType))){
    const rule=profile.effects.find(e=>e.kind==='damage-alternative'&&e.creatureTypes.includes(target.creatureType)),amount=Math.floor(rollPart(damageParts[0])*rule.temporaryHpFraction),current=target.temporaryHp||0;
    if(!current||chooseTemporaryHp?.({current,amount})===true){if(target.tombOfLevistus)target.tombOfLevistus.ownsPool=false;delete target.invocationEffects?.['false-life'];target.temporaryHp=amount;}
   }
   else if(!manual&&spell.id==='enlarge-reduce'&&request.willingTargets?.includes(targetId)){saved=false;}
   else if(manual){const o=request.outcomes[at];if(!o||o.targetId!==targetId||!int(o.damage||0,0,100000)||!int(o.healing||0,0,100000)||o.damage&&o.healing||o.damage&&!['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'].includes(o.type))fail('DND_SPELL_INVALID');if(o.damage)packets.push({type:o.type,amount:o.damage});healing=o.healing||0;if(o.conditions){if(!Array.isArray(o.conditions)||!o.conditions.every(c=>['blinded','charmed','deafened','frightened','grappled','incapacitated','invisible','paralyzed','petrified','poisoned','prone','restrained','stunned','unconscious'].includes(c)))fail('DND_SPELL_INVALID');conditions=o.conditions;}}
   else if(profile.healing){if(['undead','construct'].includes(target.creatureType))fail('DND_SPELL_TARGET');const spec=profile.healing;
    healing=healingShares?healingShares[at]:T.mayHeal(target)?(E?.statusFlag(target,'maximizeHealing')||targetId==='player'&&livingGift(next,playerPosition)?spec.max:profile.targeting.sharedHealingRoll?(sharedHealing??=rollSpec(spec,random)):rollSpec(spec,random))+(actor.features?.class?.subclassId==='life'?2+level:0):0;}
   else{
    const attack=attackRange(actor,spell.id,metamagic);
    if(attack){
     const context=spell.random_impact?.chainFt&&i>0?{id:targetId,distance:sceneDistance(world,scenePoint(next,chainQueue[i-1],world),scenePoint(next,targetId,world)),cover:world.cover?.(scenePoint(next,chainQueue[i-1],world),scenePoint(next,targetId,world),targetId)??'none'}:reacts?opportunity:twinned||spatial||shots?request.mapAttacks?.[targetId]??(request.mapAttack?.id===targetId?request.mapAttack:null):request.mapAttack;
     if(context&&(context.id!==targetId||context.cover==='full'||Number.isFinite(attack.feet)&&
      (!Number.isFinite(context.distance)||context.distance<0||context.distance>attack.feet+1e-8)))fail('DND_SPELL_TARGET');
     const metalArmor=['chain-shirt','scale-mail','breastplate','half-plate','ring','chain','splint','plate'].includes(target.features?.creation?.input?.armorId);
     const flags={attackKind:'spell',ranged:attack.ranged,advantage:context?.mountedAdvantage===true&&attack.ranged===false||spell.attack_advantage==='metal-armor'&&metalArmor,distanceFt:context?.distance,sourceSeen:context?.targetSeesCaster===true,unseenAttacker:B.hiddenFrom(actor,targetId),disadvantage:context?.attackCannotSee===true||attack.ranged&&context?.adjacentHostile===true&&!B.ignoresNearRangePenalty(actor)};
     const rolled=B.rollAttack(actor,target,{random,ability:grant.ability,chooseElven,chooseLuck,...flags});
     if(rolled.guided)flags.advantage=true;
     if(rolled.disrupted)flags.disadvantage=true;
     roll=rolled.roll;
     const ac=S.effectiveArmorClass(target)+B.coverBonus(context?.cover,B.ignoresCover(actor,{ranged:attack.ranged,spell:true}));
     let penalty=roll===20||roll===1?null:B.attackPenalty(actor,k=>B.rollDie(k,random));
     const hits=value=>B.attackCritical(target,actor,request.actorId,value)||value!==1&&value+(grant.attackBonus??dc-8)-(penalty??0)>ac;
     hit=hits(roll);
     if(!hit&&seek&&!seekingUsed&&!rolled.lucky&&availablePoints()>=2&&typeof chooseSeeking==='function'){
      const pool=Number.isInteger(rolled.elvenIndex)?[rolled.dice[1-rolled.elvenIndex],rolled.dice[2]]:[...rolled.dice];
      const i=chooseSeeking({faces:[...pool],roll,ac,targetId});
      if(int(i,0,pool.length-1)){
       Object.assign(actor,payMetamagic(actor,2));seekingUsed=true;pool[i]=B.rollDie(20,random);
       roll=pool.length===1?pool[0]:B.attackRollFlags(actor,target,flags).advantage?Math.max(...pool):Math.min(...pool);
       if(roll!==1&&roll!==20&&penalty===null)penalty=B.attackPenalty(actor,k=>B.rollDie(k,random));
       hit=hits(roll);
      }
     }
     const eligible=B.attackDecoy(actor,target,{distanceFt:context?.distance,canSee:context?.attackCannotSee!==true,now:request.now});if(eligible){const decoy=B.decoyResult(B.attackDecoy(actor,target,{distanceFt:context?.distance,canSee:context?.attackCannotSee!==true,now:request.now,face:B.rollDie(20,random)}),roll,(grant.attackBonus??dc-8)-(penalty??0));if(decoy){B.consumeDecoy(target,decoy);hit=false;}}
     if(hit){const changed=silveryInterception(next,request.actorId,{kind:'attack',face:roll,modifier:(grant.attackBonus??dc-8)-(penalty??0),dc:ac,success:true},world,request.now,random,request);roll=changed.face;hit=changed.success;}
     critical=hit&&B.attackCritical(target,actor,request.actorId,roll);
     if(B.paralyzedCritical(target,hit,context?.distance))critical=true;
     if(actor.martialFeint?.targetId===targetId){feintDie=actor.martialFeint.face;delete actor.martialFeint;}

    }
    if(spell.dc){const automaticSave=spell.save_auto_success_conditions?.some(c=>target.conditions?.includes(c))||spell.save_auto_success_immunities?.some(c=>E.conditionImmune(target,c,actor));const save=protectedIds.includes(targetId)||automaticSave?{roll:null,success:true}:B.talismanRoll(next,targetId,'save',B.savingThrow(target,spell.dc.dc_type.index,dc,
     {magical:true,conditions:profile.effects.flatMap(e=>e.conditions??(e.condition?[e.condition]:[])),advantage:spell.save_advantage_if_fighting===true&&!!state.creatureTurns&&(targetId==='player'?request.actorId!=='player'&&actor.mapParticipant?.relation==='hostile':request.actorId==='player'?target.mapParticipant?.relation==='hostile':actor.mapParticipant?.relation!==target.mapParticipant?.relation),bonusModifier:spell.dc.dc_type.index==='dex'?B.coverBonus(spatial?.contexts[targetId]?.cover):0,disadvantage:spell.save_disadvantage_materials?.includes(target.material)||spell.save_disadvantage_monsters?.includes(target.bestiaryId)||spell.save_disadvantage_types?.includes(target.creatureType)||metamagic==='heightened'&&request.heightenedTarget===targetId,legendaryResistance:decision.legendaryResistance===true,chooseLegendary:dm&&chooseLegendary?info=>chooseLegendary({...info,targetId}):null,sunlight:request.environment?.sunlight===true,random,
     chooseLuck:targetId==='player'?chooseLuck:undefined,
     allyFortune:(r,adv)=>allyFortune?.(next,targetId,r,adv,'salvación de aliado')||r}),{choose:chooseTalisman,random});roll=save.roll;saved=save.success;if(saved&&!save.legendaryUsed&&int(roll,1,20)){const changed=silveryInterception(next,targetId,{kind:'save',face:roll,modifier:save.bonus??0,dc,success:true},world,request.now,random,request);roll=changed.face;saved=changed.success;}}
    const pull=!manual&&profile.effects.find(e=>e.kind==='pull');let pullDamageAllowed=true;
    if(pull&&!saved&&hit){if(!world)fail('DND_SPELL_SPATIAL');const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial,origin=W.position(next,request.actorId,world),from=W.position(next,targetId,world);const move=E.push(next,targetId,origin,pull.amount,world,{toward:true,stopWithinFt:pull.stopWithinFt??0});if(move)moves.push(move);const end=move?.to??from,o=world.point(origin),p=world.point(end);pullDamageAllowed=Math.hypot(o.x-p.x,o.y-p.y,o.z-p.z)/.3048<=(pull.damageWithinFt??Infinity)+1e-7;}
    if(spell.random_impact&&hit){randomResult=randomImpact(spell.random_impact,damageParts[0],{random,critical});for(const packet of randomResult.packets){const factor=spell.dc?T.saveDamage(target,{ability:spell.dc.dc_type.index,halfOnSuccess:spell.dc.dc_success==='half',success:saved,magical:true}):1;packets.push({...packet,amount:Math.floor(packet.amount*factor)});}}
    if(!spell.random_impact&&pullDamageAllowed&&!['repeat-save','turn-start','attack-hit'].includes(spell.effect_timing)&&(hit||spell.miss_damage_fraction>0))for(const [j,part]of damageParts.entries()){if(spell.impact_burst?.parts.includes(j))continue;const d=P.damageForTarget(part,target);if(!d.known)fail('DND_SPELL_EFFECT_MANUAL');
     const piercerProfile={damageType:d.type};let raw;
     if(d.type==='piercing'&&spell.attack_type&&d.terms.length===1&&actor.features?.feats?.some(f=>f.id==='piercer')){
      const {count:n,sides}=d.terms[0],flat=d.flat,rolled=Array.from({length:n},()=>B.rollDie(sides,random));
      if(n&&B.piercerCritical(actor,piercerProfile,critical))rolled.push(B.rollDie(sides,random));
      if(B.canRerollPiercer(actor,piercerProfile,next,request.actorId)){
       const at=B.choosePiercerDie(rolled,sides,choosePiercer);
       if(at!==null){rolled[at]=B.rollDie(sides,random);piercerRerolled=true;
        const t=next.creatureTurns;t.piercerUsed=[...(t.piercerUsed||[]),request.actorId];}
      }
       const final=after?.(rolled,sides)||rolled;
      raw=Math.max(0,final.reduce((sum,face)=>sum+face,flat+(critical?n*sides:0)));
     }else raw=spell.max_damage_types?.includes(target.creatureType)?d.max:profile.projectiles.sharedDamageRoll?missileRoll:areaRolls?areaDamage(j,d):rollPart(d,critical);if(!hit)raw=Math.floor(raw*spell.miss_damage_fraction);else if(j===0&&d.terms.length)raw+=B.hexbladeDamage(target,actor,request.actorId);if(spell.dc&&!(saved&&spell.dc.dc_success==='full'))raw=Math.floor(raw*T.saveDamage(target,{ability:spell.dc.dc_type.index,halfOnSuccess:spell.dc.dc_success==='half',success:saved,magical:true}));packets.push({type:d.type,amount:raw,rolledDice:true,ignoreResistance:actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)});}
   }
   if(hit&&!manual&&!saved){
    for(const effect of profile.effects){
     if(['push','pull','status','cleanse','weapon-choice','damage-choice','temporary-hp','defeat-state','condition','defeat','scale-choice','restore-full-hp','stand-reaction','reduce-max-hp','damage-alternative','heal-caster-from-damage','heal-target-from-caster-damage','stabilize'].includes(effect.kind)||effect.creatureTypes&&!effect.creatureTypes.includes(target.creatureType))continue;
     E?.apply(next,targetId,{kind:effect.kind,amount:effect.amount??0,phase:effect.phase??'start',turn:effect.turn??'owner',spellId:spell.id,owner:request.actorId,actionId:request.id,now:request.now});
    }
   }
   if(hit&&spell.id==='eldritch-blast'&&!manual&&knowsInvocation(actor,'agonizing-blast')&&packets.length)
    packets[0].amount=Math.max(0,packets[0].amount+Math.floor((actor.abilities.cha-10)/2));
   if(hit&&!manual&&attackRange(actor,spell.id,metamagic)&&B.hexDamageFrom(target,actor,request.actorId))
    packets.push({type:'necrotic',amount:B.rollDie(6,random)+(critical?6:0),magical:true});
   if(hit&&packets.length&&(!spell.dc||!saved||spell.dc.dc_success!=='none')&&B.curseDamageFrom(target,request.actorId)){const amount=B.rollDie(8,random)+(critical?B.rollDie(8,random):0),factor=spell.dc?T.saveDamage(target,{ability:spell.dc.dc_type.index,halfOnSuccess:spell.dc.dc_success==='half',success:saved,magical:true}):1;packets.push({type:'necrotic',amount:Math.floor(amount*factor)});}
   const riders=hit&&!manual&&!saved&&attackRange(actor,spell.id,metamagic)?attackRiders(next,request.actorId,targetId,{weapon:false,melee:spell.attack_type==='melee',distanceFt:spatial?.contexts?.[targetId]?.distance??request.mapAttack?.distance,critical,now:request.now,random}):null;if(riders)packets.push(...riders.packets);
   if(hit&&feintDie&&packets.length)packets[0].amount+=feintDie+(critical?B.rollDie(6,random):0);
   let absorptionHealing=0,survival=null,damageBreakdown=[],casterDamage=0;if(!manual&&profile.damageRecipient==='caster'&&packets.length){const resolved=B.resolveTurnDamage(next,request.actorId,packets.map(p=>({...p,unmitigated:true})),{sourceActor:actor,magical:true,spell:true,now:request.now,random});B.copyDamageResult(actor,resolved);casterDamage=resolved.damage;packets.length=0;}
   if(packets.length){const resolved=B.resolveTurnDamage(next,targetId,packets,{chooseTomb,chooseFamiliarResistance,sourceActor:actor,critical,magical:true,spell:true,minimumHp:manual?0:spell.minimum_target_hp??0,now:request.now,holyWater:request.holyWater===true,random,chooseLuck:targetId==='player'?chooseLuck:undefined});B.copyDamageResult(target,resolved);damage=resolved.damage;absorptionHealing=resolved.healing;survival=resolved.survival;damageBreakdown=resolved.damageBreakdown;}
   if(riders)finishAttackRiders(next,request.actorId,targetId,riders,{now:request.now,random});
   if(randomResult&&!saved)for(const status of randomResult.statuses)applyStatus(next,targetId,spell,status,{owner:request.actorId,actionId:request.id,level,now:request.now,dc,duration:profile.duration,random});
   if(randomResult?.chain&&spell.random_impact.chainFt&&chainQueue.length<50){const candidate=chainCandidate(next,request.actorId,targetId,chainQueue,spell.random_impact,world);if(candidate)chainQueue.push(candidate);}
   if(hit&&!manual&&!saved){
    for(const effect of profile.effects){
     if(effect.kind==='status'&&(!effect.requiresSight||!world||world.canSee((targetId==='player'?world.playerPosition():target.mapParticipant?.position),spatial?.area?request.spatial.point:(request.actorId==='player'?world.playerPosition():actor.mapParticipant?.position))===true)&&(!effect.conditions?.some(c=>E.conditionImmune(target,c,actor))))applyStatus(next,targetId,spell,effect,{owner:request.actorId,actionId:request.id,level,now:request.now+(request.ritual&&spell.automatic_ritual?10.1:0)+(spell.id==='regenerate'?spell.automatic_long_cast:0)+(spell.completion_minutes?spell.automatic_long_cast+spell.completion_minutes:0),dc,duration:profile.duration,choice,random,maxHpBoost:profile.maxHpDice?rollSpec(profile.maxHpDice,random):profile.maxHpBoost,casterModifier:mod,saveOptions:{legendaryResistance:decision.legendaryResistance===true,chooseLegendary:dm&&chooseLegendary?info=>chooseLegendary({...info,targetId}):null,chooseLuck:targetId==='player'?chooseLuck:undefined}});
     else if(effect.kind==='cleanse')for(const condition of effect.conditions??[effect.condition??choice])cleanseCondition(target,condition,level);
     else if(effect.kind==='reduce-max-hp'&&target.hp&&damage>0&&!E.statusFlag(target,'preventMaxHpReduction')){const previous=target.warlockEffects?.[spell.id]?.maxHpReduction||0,amount=Math.min(target.maxHp+previous-1,Math.max(previous,damage));if(amount>0){target.maxHp+=previous-amount;target.hp=Math.min(target.hp,target.maxHp);(target.warlockEffects||(target.warlockEffects={}))[spell.id]={owner:request.actorId,actionId:request.id,level,concentrating:false,expires:request.now+effect.durationMinutes,maxHpReduction:amount};}}
     else if(effect.kind==='heal-caster-from-damage'&&!effect.evenOnSave&&T.mayHeal(actor)){const amount=Math.floor(damageBreakdown.filter(p=>p.type===effect.damageType).reduce((n,p)=>n+p.applied,0)*effect.fraction);actor.hp=Math.min(actor.maxHp,actor.hp+amount);}
     else if(effect.kind==='heal-target-from-caster-damage'&&T.mayHeal(target))healing=Math.floor(casterDamage*effect.fraction);
     else if(effect.kind==='stabilize'&&target.hp===0&&!target.creatureTraitState?.dead&&target.deathSaves&&target.deathSaves.failures<3){target.deathSaves={successes:3,failures:0};}
     else if(effect.kind==='restore-full-hp'&&T.mayHeal(target)){healing=target.maxHp-target.hp;target.hp=target.maxHp;}
     else if(effect.kind==='stand-reaction'&&target.conditions?.includes('prone')&&B.reactionAvailable(next,targetId,{now:request.now,exploration:true})&&chooseStandReaction?.({targetId})===true){B.markReaction(next,targetId,request.now);target.conditions=target.conditions.filter(c=>c!=='prone');}
     else if(effect.kind==='condition'&&target.hp&&!E.conditionImmune(target,effect.condition,actor)){target.conditions=[...new Set([...(target.conditions||[]),effect.condition])];if(!B.dodgeEligible(target))delete target.dodging;}
     else if(effect.kind==='defeat'&&target.hp>0&&target.hp<=effect.maxTargetHp){if(E.consumeStatusFlag(target,'preventDeath'))continue;target.hp=0;target.temporaryHp=0;target.creatureTraitState={...(target.creatureTraitState||{version:1,used:{},regenerationBlocked:[]}),dead:true};if(target.spellcasting)target.spellcasting.concentration=null;}
     else if(effect.kind==='temporary-hp'&&(!effect.choice||effect.choice===choice)){const amount=rollSpec(profile.temporaryHp,random),current=target.temporaryHp||0;if(!current||chooseTemporaryHp?.({current,amount})===true){if(target.tombOfLevistus)target.tombOfLevistus.ownsPool=false;target.temporaryHp=amount;(target.invocationEffects||(target.invocationEffects={}))[spell.id]={expires:request.now+durationMinutes};}}

    }
   }
   if(hit&&!manual&&T.mayHeal(actor))for(const effect of profile.effects)if(effect.kind==='heal-caster-from-damage'&&effect.evenOnSave){const amount=Math.floor(damageBreakdown.filter(p=>p.type===effect.damageType).reduce((n,p)=>n+p.applied,0)*effect.fraction);actor.hp=Math.min(actor.maxHp,actor.hp+amount);}
   if(!manual&&damage>0&&target.hp===0)for(const effect of profile.effects)if(effect.kind==='defeat-state'&&(!effect.creatureTypes||effect.creatureTypes.includes(target.creatureType||(S.valid(target)?'humanoid':null)))&&!effect.excludedCreatureTypes?.includes(target.creatureType)){target.spellDefeatState=effect.state;if(effect.dead){target.creatureTraitState={...(target.creatureTraitState||{version:1,used:{},regenerationBlocked:[]}),dead:true};}}
   if(healing&&T.mayHeal(target)){target.hp=Math.min(target.maxHp,target.hp+healing);if(spell.id==='regenerate'&&target.hp>0&&target.deathSaves)target.deathSaves={successes:0,failures:0};}else if(!T.mayHeal(target))healing=0;
   if(conditions?.some(c=>E.conditionImmune(target,c,actor)))fail('DND_SPELL_TARGET');if(conditions){target.conditions=[...new Set([...(target.conditions||[]),...conditions])];if(!B.dodgeEligible(target))delete target.dodging;}
   if(!manual&&spell.reaction_retreat&&hit&&!saved&&target.hp>0)moves.push(...reactionRetreat(next,targetId,request.actorId,world,request.now,random));
   events.push({targetId,hit,critical,saved,roll,damage,healing,absorptionHealing,survival,damageBreakdown,...(randomResult?{impactFaces:randomResult.faces}:{}),...(casterDamage?{casterDamage}:{}),...(hit&&!manual&&spell.id==='eldritch-blast'&&knowsInvocation(actor,'repelling-blast')?{repelling:true}:{}),...(piercerRerolled?{piercerRerolled:true}:{}),
    ...(hit&&!manual&&!reacts&&state.creatureTurns?.active&&state.creatureTurns.order[state.creatureTurns.at]==='player'&&
      spell.id==='eldritch-blast'&&request.actorId==='player'&&knowsInvocation(actor,'lance-of-lethargy')?{lethargyHit:true}:{}),
    ...(hit&&!manual&&!reacts&&!state.creatureTurns?.graspUsed&&spell.id==='eldritch-blast'&&request.actorId==='player'&&knowsInvocation(actor,'grasp-of-hadar')?{hadarGrasp:true}:{})});
  }
  if(!manual&&spell.impact_burst){const rule=spell.impact_burst;for(const event of [...events])if(!event.blocked)events.push(...burstDamage(next,request.actorId,event.targetId,rule,damageParts.filter((_,i)=>rule.parts.includes(i)),{world,random,dc,level,now:request.now,roll:rollPart}));}
  if(world&&!manual&&profile.effects.some(effect=>effect.kind==='push')){
   const W=typeof module==='object'&&module.exports?require('./fh-dnd-spell-spatial.js'):globalThis.FHDndSpellSpatial;
   const origin=W.position(next,request.actorId,world);
   for(const effect of profile.effects.filter(e=>e.kind==='push'))for(const e of events)if(e.hit&&!e.saved&&!e.blocked){const target=actorAt(next,e.targetId),size=String(target.size??target.features?.race?.size??D.monsters?.[target.bestiaryId]?.size??'medium').toLowerCase(),sizes=['tiny','small','medium','large','huge','gargantuan'];if(effect.maxSize&&(!sizes.includes(size)||sizes.indexOf(size)>sizes.indexOf(effect.maxSize)))continue;const move=E?.push(next,e.targetId,origin,effect.amount,world);if(move)moves.push(move);}
  }
  if(attackRange(actor,spell.id)||spell.dc||events.some(e=>e.damage>0)||ammo&&orbPlan.points?.length||request.offensive===true&&dm){B.breakFade(actor);E.consumeStatusFlag(actor,'sanctuaryWard');}
  B.breakSpellVeil(actor);delete actor.warlockShroud;
  if(attackRange(actor,spell.id)||requiresVoice||spell.dc)B.reveal(actor);
  if(request.ritual&&actor.spellcasting)actor.spellcasting.concentration=null;
  if(request.ignite===true)B.lightFlames(next,request.actorId,request.now);
  if(resource){const spent=C.spend(actor,resource.key);Object.assign(actor,spent);}if(pactSpend)Object.assign(actor,C.spend(actor,pactSpend));if(profile.duration.concentration&&!request.countered&&!request._reserveOnly){
   actor.spellcasting=actor.spellcasting||{};
   if(!manual&&(spell.concentration_requires_failed_save&&!events.some(e=>e.hit&&!e.saved&&!e.blocked)||!weapon&&spell.attack_type&&!events.some(e=>e.hit&&!e.blocked)))actor.spellcasting.concentration=null;
   else{
   const lifetime=profile.duration.minutes;
   actor.spellcasting.concentration={spellId:spell.id,targets:[...new Set([...ids,...events.map(e=>e.targetId).filter(Boolean)])],duration:spell.duration,slotLevel:level,actionId:request.id,
    ...(spell.id==='friends'?{socialTarget:ids[0]}:{}),
    ...(spell.aura?{aura:true}:{}),
    ...(spell.followup?{dragon:{point:copy(request.spatial.point),type:choice,dc,disbelieved:[]}}:{}),
    ...(Number.isFinite(request.now)&&Number.isFinite(lifetime)?{expires:request.now+lifetime+(request.ritual&&spell.automatic_ritual?10.1:0)}:{})};
   }
  }
  if(ammo){const o=orbs().create(next,request,profile,{...grant,dc,attackBonus:grant.attackBonus??dc-8},world);events.push(...orbs().fire(next,o,orbPlan,{world,now:request.now,random,chooseLuck,chooseTomb,chooseFamiliarResistance,rollSpec:(d,r,c=false)=>rollPart(d,c)}));}
  if(!manual&&weaponPreparation&&events.some(e=>e.hit&&!e.blocked))weaponSpells().apply(next,request,profile,grant,weaponPreparation);
  if(weapon){const w=weapons().create(next,request,profile,{...grant,attackBonus:grant.attackBonus??dc-8},world);events.push(...weapons().strike(next,w,spatial.weapon.targets,{world,now:request.now,random,chooseSanctuary,chooseElven,chooseLuck,chooseTomb,chooseFamiliarResistance,attackRiders,finishAttackRiders,rollSpec:(d,r,c)=>rollPart(d,c),chooseSeeking,canSeek:()=>seek&&!seekingUsed&&availablePoints()>=2,spendSeeking:a=>{seekingUsed=true;return payMetamagic(a,2);}}));}
  if(armorSpells.has(spell.id))for(const [i,target] of targets.entries()){
   if(events[i]?.blocked)continue;
   const effects=target.warlockEffects||(target.warlockEffects={});
   if(effects[spell.id]?.actionId!==request.id)effects[spell.id]={owner:request.actorId,actionId:request.id,level,concentrating:profile.duration.concentration,expires:request.now+durationMinutes};
   if(spell.id==='shield'&&next.creatureTurns)effects.shield.untilTurnStart=true;
  }
  if(veil)for(const [i,target] of targets.entries())if(!events[i]?.blocked)target.spellVeil={owner:request.actorId,actionId:request.id};
  if(stride)for(const [i,target] of targets.entries())if(!events[i]?.blocked)target.longstride={expires:request.now+durationMinutes};
  if(zone){const elapsed=(spell.automatic_long_cast||0)+(request.ritual?(spell.automatic_long_cast?10:10.1):0);if(elapsed&&actor.spellcasting?.concentration?.actionId===request.id)actor.spellcasting.concentration.expires=request.now+elapsed+profile.duration.minutes;events.push(...Z.create(next,{...request,now:request.now+elapsed},spatial.area,world,{dc,modifier:mod,random,chooseTomb,chooseFamiliarResistance,chooseLuck}));}
  Z?.expire(next,request.now);
  B.syncSpellVeil(next,request.now);if(!request.sceneTargets){syncWarlockEffects(next,request.now);if(world)syncAuras(next,world,request.now,{random});}
   if(next.creatureTurns&&takesAttackAction)next.creatureTurns.actionsUsed=[...(next.creatureTurns.actionsUsed||[]),request.actorId];
  if(next.creatureTurns&&castingTime==='1 bonus action')next.creatureTurns.bonusActionsUsed=[...(next.creatureTurns.bonusActionsUsed||[]),request.actorId];
  if(!manual&&profile.effects.some(e=>e.bonusDash)&&request.actorId==='player'&&next.creatureTurns)next.creatureTurns.bonusDashAction=true;
  rememberSpellTiming(next.creatureTurns,request.actorId,timing);
  next.revision++;next.actionSequence++;next.spellActions=[...(next.spellActions||[]),request.id].slice(-200);next.lastSpell={id:request.id,spellId:spell.id,events,manual,...(moves.length?{moves}:{}),...(spatial?.area?{area:spatial.area}:{}),...(ammo&&orbPlan.areas.length?{areas:orbPlan.areas}:{}),ritual:request.ritual===true,...(request.ritual?{ritualMinutes:10+(spell.casting_time==='1 action'?.1:(Number(/^(\d+)/.exec(spell.casting_time)?.[1])||0)*(spell.casting_time.includes('hour')?60:1))}:{}),castingTime:reacts||tableReaction?'reaction':castingTime,...(spell.automatic_long_cast?{castingMinutes:spell.automatic_long_cast+(spell.completion_minutes||0)}:{}),
   ...(initiate(grant)?{origin:grant.origin,castResource:resource?.key||null}:{}),...(focus?{focusTool:focus}:weaponFocus?{pactFocus:true}:{}),...(flamesRerolls?{flamesRerolls}:{}),...(request.ignite===true?{ignited:true}:{}),...(completing?{completedDelay:true}:{}),...(metamagic||poweredDice||seekingUsed?{metamagic,metamagicCost:(completing?0:reserved)+(poweredDice?1:0)+(seekingUsed?2:0),poweredDice,seekingUsed,...(transmuted?{transmuted:{from,to}}:{})}:{})};if(!request._wishCopy&&!request._wishPay&&!request._storedRelease)wishStrainDamage(next,request.actorId,level,request.now,random);if(!B.validState(next))fail('DND_SPELL_INVALID');return next;
 }
 return Object.freeze({reactionMoveCost,reactionRetreat,retreatPath,syncScheduledSpellEffects,spellDefinition,prepareWish,executeWishCopy,wishStrainDamage,counterInterception,silveryInterception,arcanaRows,arcanaActions,arcanaAction,syncArcana,soulFree,arcanaMove,arcanaTurn,prismBlocks,lightningArrowResult,advancedActions,advancedAction,syncAdvanced,advancedMove,advancedMoveAllowed,advancedTurn,releaseTransitActor,planeOf,teleportOutcome,teleportFamiliarity,transitActions,transitAction,syncTransit,reincarnationForms,journeyActions,journeyAction,journeyTurn,syncJourneys,breakTimeStop,taskEffects,taskAction,syncSceneTasks,randomImpact,chainCandidate,classControl,sceneResource,controlCastModes,transformOptions,transformPlan,transformAction:(state,request,options)=>castSceneTransform(state,request,{...options,repeat:true}),summonObjectPlan,summonOptions,summonPointValid,familiarSpellSense,sceneSurvey,surveyResults,projectionObserve,projectionPoint,scryModifier,perceivedMagic,perceivedType,divinationBlocked,connectionActive,connectionAction,communication,beastBondAdvantage,endSeparatedTelepathy,answerScene,corpseAge,deadForRevival,influenceEntry,influenceAction,projections,projectionAction,utilityEffects,utilityObject,materialState,materialPlan,weatherPlan,weatherState,utilityLock,configureUtilityObject,utilityAction,syncUtility,burstDamage,teleportPlan,teleportAction:(state,request,options)=>castSceneTeleport(state,request,{...options,repeat:true}),escapeSpellStatus,dismissElemental,recallWeaponSpell:(state,request)=>weaponSpells().recall(state,request),orbAction,weaponAction,dragonAction,dragonPlan,spellLights,syncAuras,assignTalisman,bondTalisman,rebukeTalisman,protectorsPage,editProtector,scribePage,editScribe,sendScribe,replyScribe,canInvestFamiliar,familiarForms,investFamiliar,commandFamiliar,wakeFamiliarVenom,familiarTravelMode,ghostGazeActive,ghostSight,startGhostGaze,endGhostGaze,registerUndeadBones,undeadSummon,undeadOrder,startHexblade,syncHexblade,hexAnchor,hexInvocation,hexMethods,transferHex,grants,sceneSpell,invocationSpell,sceneInvocation,advancedInvocation,invocationCastMode,controlInvocations,warlockEffect,applyStatus,attackRiders,finishAttackRiders,syncWarlockEffects,expireTurnStatuses,repeatWarlockSave,applyTurnCommands,tickStatusDamage,compelDirection,finishCompelledWalk,communeCorpse,moveArcaneEye,changeAlterForm,knowsInvocation,gazeSubject,borrowSenses,transcribeWriting,pactForms,manifestPactWeapon,restorePactWeapon,bondPactWeapon,pactFocus,bindFamiliar,livingGift,hearFamiliar,oneWithShadows,witchSight,invocationSight,invocationIllusion,examineIllusion,moveIllusion,expireInvocations,sceneEffects,propAt,recordSceneMagic,senseSceneMagic,castSceneMagic,liftInfo,shiftLift,senseBlocked,ritualBook,copyRitual,initiate,initiateMethods,artisanFocus,metamagicOptions,spellReach,transmutable:Object.freeze(transmutable),graspDestination,applyGrasp,applyLethargy,cast,dice,attackRange,opportunityRange,mitigate,automatic:id=>automatic.has(id)});
});
