/* Acciones mágicas 2014: transacción pura, recursos y resolución explícita del DM. */
(function(root,factory){const n=typeof module==='object'&&module.exports;if(n)require('./fh-dnd-extra-spell-data.js');const api=factory(n?require('./fh-dnd-content-2014.js'):root.FHDndContent2014,n?require('./fh-dnd-capacities.js'):root.FHDndCapacities,n?require('./fh-dnd-combat.js'):root.FHDndCombat,n?require('./fh-dnd-sheet.js'):root.FHDndSheet,n?require('./fh-dnd-creature-traits.js'):root.FHDndCreatureTraits);if(n)module.exports=api;else root.FHDndSpellActions=api;})(globalThis,function(D,C,B,S,T){
 'use strict';const copy=v=>JSON.parse(JSON.stringify(v)),fail=c=>{throw Error(c);},int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 const E=typeof module==='object'&&module.exports?require('./fh-dnd-expanded-feats.js'):globalThis.FHDndExpandedFeats;
 const RS=typeof module==='object'&&module.exports?require('./fh-dnd-spell-rules.js'):globalThis.FHDndSpellRules;
 const isAutomatic=id=>automatic.has(id)||RS?.standard(id)===true;
 const aliases={'purify-food-drink':'purify-food-and-drink','detect-evil-good':'detect-evil-and-good','protection-evil-good':'protection-from-evil-and-good','create-destroy-water':'create-or-destroy-water','tashas-hideous-laughter':'hideous-laughter'};
 const automatic=new Set(['fire-bolt','ray-of-frost','chill-touch','shocking-grasp','acid-splash','poison-spray','sacred-flame','thorn-whip','eldritch-blast','invisibility','longstrider','pass-without-trace','burning-hands','thunderwave','fireball','lightning-bolt','inflict-wounds','guiding-bolt','chromatic-orb','ice-knife','cure-wounds','healing-word','mass-healing-word','mass-cure-wounds','heal','scorching-ray','magic-missile','disintegrate']);
 // Spells with secondary effects or choices remain DM adjudicated until each is modelled.
 for(const id of ['chill-touch','shocking-grasp','thorn-whip','guiding-bolt','chromatic-orb','ice-knife','disintegrate','ray-of-frost'])automatic.delete(id);
 // Los conjuros con regla estándar (FHDndSpellRules) vuelven a resolverse solos: daño, salvación, alcance y estados.
 function spellReach(p,id,metamagic=null){
  const spell=D.spells[id],range=spell?.range;
  if(range==='Touch')return metamagic==='distant'?30:5;
  const attack=spell?.attack_type||(id==='scorching-ray'?'ranged':null);
  const feet=id==='eldritch-blast'&&knowsInvocation(p,'eldritch-spear')?300:Number(String(range).match(/^(\d+) feet?$/i)?.[1]);
  return Number.isFinite(feet)?feet*(metamagic==='distant'?2:1)*(attack&&p.features?.feats?.some(f=>f.id==='spell-sniper')?2:1):null;
 }
 function attackRange(p,id,metamagic=null){
  const spell=D.spells[id],attack=spell?.attack_type||(id==='scorching-ray'?'ranged':null);
  return attack?{ranged:attack==='ranged',feet:spellReach(p,id,metamagic)}:null;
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
  if(E?.get(p,'rune-shaper')){const f=E.get(p,'rune-shaper');for(const rune of p.expandedFeats?.inscribed||[])if(f.runes.includes(rune)){const id=E.runes[rune];out.push({id,ability:f.castingAbility,spellLevel:1,origin:'feat:rune-shaper',resourceKey:'feat:rune-shaper:'+rune,uses:1,slotCasting:true,freeIgnoreMaterial:true,rune});}}
  const card=p.expandedFeats?.card;if(card&&E?.get(p,'cartomancer'))out.push({id:card.spellId,ability:p.spellcasting.ability,spellLevel:D.spells[card.spellId]?.level,origin:'feat:cartomancer:card',slotCasting:true,card:true});
  return out.filter(s=>Object.hasOwn(D.spells,s.id)&&!(s.origin==='feat:strixhaven-mascot'&&s.id==='find-familiar'));}
 function diceSpec(formula,mod){const x=String(formula).replace(/\s/g,'').replace(/MOD/g,String(mod)).match(/^(?:(\d+)d(\d+))?([+-]?\d+)?$/);if(!x)fail('DND_SPELL_EFFECT_MANUAL');const n=+(x[1]||0),sides=+x[2],flat=+(x[3]||0);if(n>100||n&&(!int(sides,2,100)))fail('DND_SPELL_INVALID');return {n,sides,flat};}
 function dice(formula,mod,random,critical=false,minFace=1,one=null,after=null){
  const {n,sides,flat}=diceSpec(formula,mod);
  if(!one&&!after)return B.rollDamage(n,sides,flat,{random,critical,minFace});
  const faces=Array.from({length:n},(_,index)=>{
   const v=B.rollDie(sides,random);return v===1&&one?.({index,sides})===true?B.rollDie(sides,random):v;
  });
  return B.damageTotal(after?.(faces,sides)||faces,sides,flat,{critical,minFace});
 }
 function formula(table,level){const keys=Object.keys(table||{}).map(Number).filter(n=>n<=level);if(!keys.length)fail('DND_SPELL_EFFECT_MANUAL');return table[Math.max(...keys)];}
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
 const initiate=grant=>['feat:magic-initiate','feat:artificer-initiate','feat:fey-touched','feat:shadow-touched','feat:wood-elf-magic'].includes(grant?.origin)||!!E?.catalog[grant?.origin?.slice(5)];
 function initiateMethods(p,grant){
  if(!initiate(grant))return [];
  const level=D.spells[grant.id]?.level,balances=C.balances(p);
  if(level===0)return [{id:'cantrip',level,remaining:null}];
  if(grant.uses===null)return [{id:'at-will',level,remaining:null}];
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
  if(grant&&needsMaterial(p,grant,D.spells[grant.id])&&!(D.spells[grant.id].materialGp>0||D.spells[grant.id].consumed)){if(E?.get(p,'cartomancer'))return 'card-deck';if(E?.get(p,'divinely-favored')?.castingAbility===grant.ability)return 'holy-symbol';}
  const tool=p.features?.feats?.find(f=>f.id==='artificer-initiate')?.choices?.tool,spell=D.spells[grant?.id];
  return tool&&grant?.ability==='int'&&spell&&p.tools?.includes(tool)&&needsMaterial(p,grant,spell)&&!(spell.materialGp>0||spell.consumed)?tool:null;
 }

 function opportunityRange(actor,id){
  const s=D.spells[id];
  if(!s||s.casting_time!=='1 action'||s.area_of_effect||!automatic.has(id)||['acid-splash','mass-cure-wounds'].includes(id))return null;
  const feet=attackRange(actor,id)?.feet??(s.range==='Touch'?5:Number(/^(\d+) feet?$/.exec(s.range)?.[1]));
  return Number.isFinite(feet)&&feet>0?feet:null;
 }
 // Los datos del DM representan efectos de la escena, no nuevos objetos de inventario.
 const sceneSchools=['abjuration','conjuration','divination','enchantment','evocation','illusion','necromancy','transmutation'];
 const sceneOrigins=['feat:drow-high-magic','feat:eldritch-adept'];
 const invocationSpell=(id,origin)=>origin==='feat:eldritch-adept'&&['mage-armor','false-life','speak-with-animals','disguise-self','silent-image'].includes(id);
 const advancedInvocation=(id,origin)=>id==='bestow-curse'&&origin==='invocation:sign-of-ill-omen'||origin==='feat:eldritch-adept'&&['bane','slow','hold-monster','compulsion','confusion','bestow-curse','polymorph','conjure-elemental','jump','speak-with-dead','alter-self','arcane-eye','freedom-of-movement','water-breathing'].includes(id);
 function invocationCastMode(actor,grant,state,actorId='player'){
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
 const sceneSpell=(id,origin)=>id==='hex'||invocationSpell(id,origin)||advancedInvocation(id,origin)||sceneOrigins.includes(origin)&&['detect-magic','levitate','dispel-magic'].includes(id);
 const actorAt=(state,id)=>id==='player'?state.player:Object.hasOwn(state.actors,id)?state.actors[id]:null;
 const heldConcentration=a=>!!a?.hp&&!a.conditions?.some(x=>['incapacitated','unconscious','paralyzed','petrified','stunned'].includes(x));
 function senseBlocked(barriers){
  if(!Array.isArray(barriers)||barriers.some(x=>!x||!['stone','metal','lead','wood','dirt','other'].includes(x.material)||!Number.isFinite(x.inches)||x.inches<0))fail('DND_SCENE_BARRIER');
  return barriers.some(({material,inches})=>material==='lead'&&inches>0||inches>=({stone:12,metal:1,wood:36,dirt:36}[material]??Infinity));
 }
 const propAt=(state,id)=>typeof id==='string'&&id.startsWith('prop:')?(state.sceneMagic||[]).find(x=>x?.targetId==='prop'&&x.id===id.slice(5)):null;
 function sceneEffects(state,now){
  const active=[];
  for(const item of Array.isArray(state.sceneMagic)?state.sceneMagic:[]){
   if(!item||typeof item.id!=='string'||typeof item.name!=='string'||(!actorAt(state,item.targetId)&&item.targetId!=='prop')||item.expires!=null&&item.expires<=now)continue;
   if(!item.mundane)active.push(item.targetId==='prop'?{...item,targetId:'prop:'+item.id}:item);
  }
  for(const [who,a] of [['player',state.player],...Object.entries(state.actors)]){
   const c=a.spellcasting?.concentration,spell=D.spells[c?.spellId];
   if(heldConcentration(a)&&spell&&Array.isArray(c.targets)&&(c.expires==null||c.expires>now))
    for(const id of c.targets){const prop=propAt(state,id);if(actorAt(state,id)||prop)active.push({id:'concentration:'+who+':'+id,name:spell.id,school:spell.school,targetId:id,level:c.slotLevel||spell.level,owner:who,actionId:c.actionId,kind:'concentration',...(prop?{point:prop.point}:c.point?{point:c.point}:{})});}
   for(const [key,e] of Object.entries(a.invocationEffects||{}))if(e.expires>now&&D.spells[key]&&!D.spells[key].concentration)active.push({id:'invocation:'+key+':'+who,name:key,targetId:who,school:D.spells[key].school,level:D.spells[key].level,kind:'invocation'});
   for(const [key,e] of Object.entries(a.warlockEffects||{}))if(e.expires>now&&D.spells[key]&&!e.concentrating)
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
  const n=copy(state);n.sceneMagic=[...(n.sceneMagic||[]),{id,name,targetId,level,school,expires,...(mundane?{mundane:true}:{}),...(targetId==='prop'?{point:copy(point)}:{})}];n.revision++;
  return n;
 }
 function senseSceneMagic(state,{actorId='player',now,aura=false,context}={}){
  const a=actorAt(state,actorId),c=a?.spellcasting?.concentration;
  if(!Number.isFinite(now)||!heldConcentration(a)||c?.spellId!=='detect-magic'||!Number.isFinite(c.expires)||c.expires<=now||typeof context!=='function')fail('DND_SCENE_DETECT');
  const nearby=sceneEffects(state,now).filter(e=>{
   if(e.actionId===c.actionId&&e.owner===actorId)return false;
   const g=context(e);
   return g&&Number.isFinite(g.distance)&&g.distance>=0&&g.distance<=30+1e-8&&!senseBlocked(g.barriers||[])&&(!aura||g.visible===true);
  });
  return aura?nearby.map(({id,name,targetId,school})=>({id,name,targetId,school})):nearby.length>0;
 }
 function removeSceneMagic(state,e){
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
 function castInvocation(state,request,{random,chooseTemporaryHp}){
  const {actorId,spellId,targetId,now,description,point,distance}=request;
  const actor=actorAt(state,actorId),armored=actor?.features?.creation?.input?.armorId,def=D.spells[spellId];
  if(targetId!==actorId||spellId==='mage-armor'&&armored&&armored!=='none')fail('DND_INVOCATION_ARMOR');
  if(['disguise-self','silent-image'].includes(spellId)&&(!description||typeof description!=='string'||description.length>240))fail('DND_INVOCATION_DESCRIPTION');
  if(spellId==='silent-image'&&(!point||!['x','z','floor'].every(k=>Number.isFinite(point[k]))||!Number.isFinite(distance)||distance<0||distance>60+1e-8))fail('DND_SCENE_TARGET');
  const next=cast(state,{...request,targets:[actorId],manual:true,outcomes:[{targetId:actorId}]},{random,dm:true,scene:true});
  if(next.lastSpell.delayed)return next;
  const a=actorAt(next,actorId),flags=a.invocationEffects||(a.invocationEffects={});
  let result={kind:'invocation',spellId};
  if(spellId==='false-life'){
   const current=a.temporaryHp||0,amount=B.rollDie(4,random)+4,replace=!current||chooseTemporaryHp?.({current,amount})===true;
   if(replace){if(a.tombOfLevistus)a.tombOfLevistus.ownsPool=false;a.temporaryHp=amount;flags[spellId]={expires:now+60};}
   result={...result,temporaryHp:a.temporaryHp,replaced:replace};
  }else if(spellId==='silent-image'){
   Object.assign(a.spellcasting.concentration,{expires:now+10,point:copy(point),description,seenThrough:[]});
  }else flags[spellId]={expires:now+(spellId==='mage-armor'?480:spellId==='disguise-self'?60:10),...(description?{description,seenThrough:[]}:{})};
  next.lastSpell.scene=result;return next;
 }
 const knowsInvocation=(actor,id)=>actor?.features?.feats?.some(f=>f.invocation===id)||actor?.features?.class?.choices?.invocations?.includes(id)||false;
 function gazeSubject(state,now){
  const e=state.player.borrowedSenses,t=state.creatureTurns;
  return e&&heldConcentration(state.player)&&heldConcentration(actorAt(state,e.targetId))&&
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
  e.activeMode=enabled?e.medium:'walk';n.revision++;return n;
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
  const dc=grant?.dc??8+Math.floor((state.player.abilities.cha-10)/2)+Math.ceil(state.player.level/4)+1;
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
 function takeBeastForm(a,id,form){
  const E=typeof module==='object'&&module.exports?require('./fh-dnd-bestiary'):globalThis.FHDndBestiary,beast=E.instantiate(id);
  // El guardia o el druida traen su lanza o su bastón sin daño escrito: se completa como hace la IA.
  if(form.kind==='jar'){const full=(typeof module==='object'&&module.exports?require('./fh-dnd-creature-tactics.js'):globalThis.FHDndCreatureTactics)?.complete(beast,globalThis.FH_DND_BESTIARY_ACTION_TEXT||{});if(full)beast.actions=full;}
  const original=Object.fromEntries(beastKeys.map(k=>[k,Object.hasOwn(a,k)?copy(a[k]):null]));
  for(const k of beastKeys)if(Object.hasOwn(beast,k))a[k]=copy(beast[k]);
  if(S.valid({...a,attacks:original.attacks,activeAttackId:original.activeAttackId})&&original.attacks){
   const names=globalThis.FH_DND_BESTIARY_TEXT?.names,said=globalThis.FH_DND_BESTIARY_ACTION_TEXT?.[id]?.actions;
   const attacks=beast.actions.flatMap((x,i)=>{
    if(!Number.isFinite(x.attack_bonus)||!x.damage?.length)return [];
    const r=x.damage[0],m=r.dice?.match(/^(\d+)d(\d+)([+-]\d+)?$/);
    if(!m)return [];
    const reach=globalThis.FHDndCreatureTactics?.reachOf(said?.[x.id]?.[1]||'',x.originalName)||{melee:5};
    return [{id:'beast-form-'+i,name:said?.[x.id]?.[0]?.replace(/\s*\([^)]*\)/g,'')||(names?.[id]||id)+' · Ataque salvaje',ability:'str',natural:true,
     ...(reach.melee?{rangeFt:reach.melee}:{rangeFt:reach.range,ranged:true,longRangeFt:reach.long}),proficient:true,damageCount:+m[1],damageDie:+m[2],damageType:r.type,formAttack:x.attack_bonus,formDamage:+(m[3]||0)}];
   });
   if(!attacks.length)fail('DND_INVOCATION_FORM');
   a.attacks=attacks;a.activeAttackId=attacks[0].id;a.saveProficiencies=[];a.skillProficiencies=[];a.expertise=[];
  }
  form.original=original;form.beast=id;form.overflow=0;
 }
 function revertBeastForm(a,e){
  const original=e.original;if(!original)return;
  for(const k of beastKeys){
   if(original[k]===null)delete a[k];
   else a[k]=copy(original[k]);
  }
  a.hp=Math.max(0,a.hp-(e.kind==='jar'?0:e.overflow||0));delete a.sizeNow;
  if(e.extra!==undefined&&a.features?.class){if(e.extra===null)delete a.features.class.extraAttack;else a.features.class.extraAttack=e.extra;}
 }
 function removeWarlockEffect(actor,id){
  const e=warlockEffect(actor,id);if(!e)return;
  if(e.condition&&!e.hadCondition)actor.conditions=(actor.conditions||[]).filter(x=>x!==e.condition);
  // Conjuros de control (fh-dnd-control.js): devuelve sus condiciones y su bando. El aliado que cae dominado no muere.
  if(e.put?.length)actor.conditions=(actor.conditions||[]).filter(x=>!e.put.includes(x));
  if(e.was&&actor.mapParticipant){if(!(actor.hp>0)&&e.was==='ally')actor.spared=true;actor.mapParticipant.relation=e.was;}
  if(id==='alter-self')alterWeapon(actor,null);
  if(id==='polymorph')revertBeastForm(actor,e);
  delete actor.warlockEffects[id];
 }
 function syncWarlockEffects(state,now){
  let mutated=syncSpellEffects(state,now);
  for(const a of [state.player,...Object.values(state.actors)]){
   const c=a.spellcasting?.concentration;
   if(c&&(!heldConcentration(a)||Number.isFinite(now)&&Number.isFinite(c.expires)&&now+1e-8>=c.expires)){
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
   if(a.raisedUndead?.controlled&&Number.isFinite(now)&&a.raisedUndead.expires<=now){
    a.raisedUndead.controlled=false;delete a.raisedUndead.order;
    a.mapParticipant.relation='neutral';mutated=true;
   }
   const summon=a.summonedMagic,owner=summon&&actorAt(state,summon.owner);
   if(summon&&Number.isFinite(now)&&summon.expires<=now){
    a.hp=0;delete a.summonedMagic;mutated=true;
   }else if(summon&&!summon.uncontrolled&&(!heldConcentration(owner)||owner.spellcasting?.concentration?.actionId!==summon.actionId)){
    summon.uncontrolled=true;a.mapParticipant.relation='hostile';mutated=true;
   }
   for(const [key,e]of Object.entries(a.warlockEffects||{})){
    const owner=actorAt(state,e.owner),c=owner?.spellcasting?.concentration,timed=Number.isFinite(now)&&e.expires<=now+1e-8;
    // Quien es de otro plano no vuelve si el destierro llega a su final.
    if(e.kind==='exile'&&timed&&a.held?.exile&&e.owner!=='dm'&&a.mapParticipant&&['celestial','elemental','fey','fiend'].includes(a.creatureType))a.held.gone=true;
    if((key==='polymorph'||e.kind)&&a.hp===0||timed||(e.tied||e.song)&&(!(owner?.hp>0)||owner.held?.exile)||e.song&&!heldConcentration(owner)||e.concentrating&&(!heldConcentration(owner)||c?.actionId!==e.actionId||!c?.targets?.includes(id))){
     removeWarlockEffect(a,key);mutated=true;
    }
   }
  }
  return mutated;
 }
 function repeatWarlockSave(state,id,random=Math.random){
  const actor=actorAt(state,id);if(!actor||actor.hp===0)return [];
  const events=repeatSpellEffectSaves(state,id,random);
  for(const [spell,e] of Object.entries(actor.warlockEffects||{})){
   if(!controlInvocations[spell]?.repeat)continue;
   const save=B.savingThrow(actor,e.save,e.dc,{magical:true,random});
   if(save.success)removeWarlockEffect(actor,spell);
   events.push({spell,ended:save.success,roll:save.roll,total:save.roll+save.bonus,dc:e.dc});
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
   if((stack?!!corpseId||kind!=='skeleton':a?.hp!==0||a.creatureType!=='humanoid'||!['small','medium'].includes(D.monsters[a.bestiaryId]?.size?.toLowerCase()))||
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
 function castHex(state,request,random){
  const {id,targetId,distance,visible,now,curseAbility}=request;
  if(request.actorId!=='player'||!canHexTarget(state,targetId,distance,visible)||!S.ABILITIES.includes(curseAbility))fail('DND_SCENE_TARGET');
  const p=state.player,g=grants(p).find(x=>x.id==='hex'&&x.origin===request.origin);
  const method=hexMethods(p,g).find(x=>x.id===request.hexMethod);
  if(!method)fail('DND_SPELL_SLOT');
  const n=cast(state,{...request,slotLevel:method.level,innate:method.id==='free',targets:[targetId],manual:true,
   sceneTargets:true,outcomes:[{targetId}]},{random,dm:true,scene:true});
  const c=n.player.spellcasting?.concentration,duration=method.level>=5?1440:method.level>=3?480:60;
  Object.assign(c,{expires:now+duration,ability:curseAbility});syncWarlockEffects(n,now);
  if(!n.lastSpell.events[0]?.blocked){
   const a=actorAt(n,targetId);
   a.warlockEffects={...a.warlockEffects,hex:{owner:'player',actionId:id,expires:c.expires,level:method.level,ability:curseAbility,concentrating:true}};
  }else n.player.spellcasting.concentration=null;
  n.lastSpell.scene={kind:'hex',duration,ability:curseAbility};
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
 function castWarlockInvocation(state,request,{random}){
  const caster=actorAt(state,request.actorId),grant=caster&&grants(caster).find(g=>g.id===request.spellId&&g.origin===request.origin),rule=controlInvocations[request.spellId];
  if(!grant?.warlockInvocation||!rule)fail('DND_SPELL_UNKNOWN');
  const {spellId,actorId,now}=request,mode=invocationCastMode(caster,grant,state,actorId);
  if(!mode||grant.pactRequired&&(!mode.pact||!mode.remaining))fail('DND_INVOCATION_PACT');
  if(grant.uses!=null&&!mode.remaining)fail('DND_SPELL_SLOT');
  const choices=request.affected||[{id:request.targetId,distance:request.distance,visible:request.visible,willing:request.willing}];
  const max=spellId==='water-breathing'?10:spellId==='bane'?2+mode.level:spellId==='slow'?6:['compulsion','confusion'].includes(spellId)?24:1;
  if(!Array.isArray(choices)||!choices.length||choices.length>max||new Set(choices.map(x=>x.id)).size!==choices.length||
    choices.some(x=>!actorAt(state,x.id)||!Number.isFinite(x.distance)||x.distance<0||x.distance>rule.range+1e-8||
      spellId!=='bane'&&x.visible!==true||grant.selfOnly&&x.id!==actorId||spellId==='water-breathing'&&(!actorAt(state,x.id).hp||x.willing!==true)))fail('DND_SCENE_TARGET');
  if(['slow','confusion'].includes(spellId)&&request.areaConfirmed!==true)fail('DND_INVOCATION_AREA');
  if(spellId==='conjure-elemental'&&state.creatureTurns)fail('DND_SPELL_UNAVAILABLE');
  if(spellId==='polymorph'){
   const form=D.monsters[request.beast],target=actorAt(state,choices[0].id),cr=target?.classId?target.level:D.monsters[target?.bestiaryId]?.cr;
   if(!form||form.type!=='beast'||!Number.isFinite(cr)||form.cr>cr||target.hp===0||target.warlockEffects?.polymorph||request.bodyFits!==true)fail('DND_INVOCATION_FORM');
  }
  if(spellId==='conjure-elemental'){
   const monster=D.monsters[request.elemental],allowed=mode.level,point=request.point;
   if(!monster||monster.type!=='elemental'||monster.cr>allowed||!point||!['x','z','floor'].every(k=>Number.isFinite(point[k]))||
    !Number.isFinite(request.pointDistance)||request.pointDistance<0||request.pointDistance>90+1e-8||
    request.elementConfirmed!==true||typeof request.canPlace!=='function'||!request.canPlace(point))fail('DND_INVOCATION_SUMMON');
  }
  if(grant.perTarget&&choices.some(x=>!['celestial','fiend','elemental'].includes(actorAt(state,x.id).creatureType)||caster.invocationTargets?.[grant.warlockInvocation]?.includes(x.id)))fail('DND_INVOCATION_TARGET');
  if(spellId==='bestow-curse'&&(!['ability','attacks','lost-action','damage'].includes(request.curseMode)||request.curseMode==='ability'&&!S.ABILITIES.includes(request.curseAbility)))fail('DND_SCENE_TARGET');
  if(spellId==='speak-with-dead'&&(choices[0].id===actorId||actorAt(state,choices[0].id).hp>0||actorAt(state,choices[0].id).creatureType==='undead'||
    request.canSpeak!==true||actorAt(state,choices[0].id).lastCorpseTalk>now-14400))fail('DND_INVOCATION_CORPSE');
  if(spellId==='alter-self'&&(!['aquatic','appearance','weapons'].includes(request.form)||request.form==='appearance'&&
   (typeof request.appearance!=='string'||!request.appearance.trim()||request.appearance.length>240)))fail('DND_INVOCATION_FORM');
  if(spellId==='arcane-eye'&&(!request.point||!['x','z','floor'].every(k=>Number.isFinite(request.point[k]))||
     !Number.isFinite(request.pointDistance)||request.pointDistance>30+1e-8||request.pointDistance<0))fail('DND_SCENE_TARGET');
  const ids=choices.map(x=>x.id),outcomes=ids.map(targetId=>({targetId}));
  const n=cast(state,{...request,slotLevel:mode.level,innate:grant.uses!=null,manual:true,sceneTargets:true,targets:ids,outcomes},{random,dm:true,scene:true});
  if(n.lastSpell.delayed)return n;
  const owner=actorAt(n,actorId),spell=D.spells[spellId],dc=grant.dc??8+Math.floor((caster.abilities[grant.ability]-10)/2)+Math.ceil(caster.level/4)+1;
  let duration=rule.duration,concentrating=spell.concentration===true;
  if(spellId==='bestow-curse'&&mode.level>=4){duration=mode.level===4?10:480;if(mode.level>=5){concentrating=false;owner.spellcasting.concentration=caster.spellcasting?.concentration||null;}}
  const events=choices.map((x,i)=>{
   const a=actorAt(n,x.id),immune=!!(n.lastSpell.events[i]?.blocked||rule.condition&&(a.conditionImmunities?.includes(rule.condition)||['paralyzed','restrained'].includes(rule.condition)&&B.freedomOfMovement(a))||['compulsion'].includes(spellId)&&a.conditionImmunities?.includes('charmed'));
   const saves=rule.save&&!(spellId==='polymorph'&&x.willing===true)&&!immune;
   const save=saves?B.savingThrow(a,rule.save,dc,{stakes:{spellId},magical:true,random}):null;
   const applied=!immune&&!save?.success;
   if(applied){
    removeWarlockEffect(a,spellId);a.warlockEffects=a.warlockEffects||{};
    const e={owner:actorId,actionId:request.id,save:rule.save||null,dc,level:mode.level,expires:now+duration,concentrating,
     ...(spellId==='speak-with-dead'?{asked:[]}:{...(['arcane-eye','conjure-elemental'].includes(spellId)?{point:copy(request.point)}:{})}),
     ...(spellId==='alter-self'?{form:request.form,appearance:request.appearance??''}:{}),
     ...(spellId==='bestow-curse'?{mode:request.curseMode,ability:request.curseAbility}:{})};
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
  result.lastSpell.scene={kind:'warlock',spellId,slotSpent:mode.pact,events,duration};
  return result;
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
  const n=copy(state),target=actorAt(n,id);const save=B.savingThrow(target,'wis',e.dc,{stakes:{spellId:'compulsion'},magical:true,random});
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
 function castSceneMagic(state, request, {random=Math.random,dm=false,chooseTemporaryHp}={}){
  if(!request||!dm||!sceneSpell(request.spellId,request.origin)||!Number.isFinite(request.now))fail('DND_SCENE_MAGIC');
  const {actorId,spellId,targetId,slotLevel,now,distance,willing,weightLb}=request;
  if(spellId==='hex')return castHex(state,request,random);
  if(advancedInvocation(spellId,request.origin))return castWarlockInvocation(state,request,{random});
  if(invocationSpell(spellId,request.origin))return castInvocation(state,request,{random,chooseTemporaryHp});
  const caster=actorAt(state,actorId),actualTarget=actorAt(state,targetId),prop=propAt(state,targetId),effects=sceneEffects(state,now);
  const isDetect=spellId==='detect-magic',isLevitate=spellId==='levitate';
  const maxDistance=spellReach(caster,spellId,request.metamagic),duration=request.metamagic==='extended'?20:10;
  const matches=!isDetect&&!isLevitate?effects.filter(e=>request.effectId?e.id===request.effectId:(actualTarget||prop)&&e.targetId===targetId):[];
  if(isDetect?targetId!==actorId:!Number.isFinite(distance)||distance<0||distance>maxDistance+1e-8||
     isLevitate&&(!actualTarget&&!prop||request.visible!==true||!Number.isFinite(weightLb)||weightLb<=0||weightLb>500||typeof willing!=='boolean')||
     !isLevitate&&!actualTarget&&!prop&&!matches.length)fail('DND_SCENE_TARGET');
  // Reusar turno, componentes, saldo de dote y protecciones del lanzador.
  const id=actualTarget?targetId:actorId;
  const n=cast(state,{...request,targets:[id],manual:true,outcomes:[{targetId:id}]},{random,dm:true,scene:true});
  if(n.lastSpell.delayed)return n;
  const p=actorAt(n,actorId),c=p.spellcasting?.concentration;
  if(isDetect){c.expires=now+duration;n.lastSpell.scene={kind:'detect',duration};}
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
    const ended=!n.lastSpell.events[0]?.blocked&&(roll===null||total>=10+e.level);
    if(ended)removeSceneMagic(n,e);
    results.push({id:e.id,name:e.name,level:e.level,ended,roll,total,dc:roll===null?null:10+e.level});
   }
   n.lastSpell.scene={kind:'dispel',results};
  }
  B.syncSpellVeil(n,now);
  return n;
 }
 function liftInfo(state,id,now){
  for(const [owner,a] of [['player',state.player],...Object.entries(state.actors)]){
   const c=a.spellcasting?.concentration;
   if(c?.spellId==='levitate'&&heldConcentration(a)&&c.expires>now&&c.targets?.includes(id)&&c.feet>=0)return {owner,feet:c.feet,expires:c.expires};
  }
  return null;
 }
 function shiftLift(state,{id,delta,now,confirmed,moveLeft=0}){
  if(!confirmed||!Number.isInteger(delta)||!delta||Math.abs(delta)>20)fail('DND_SCENE_LIFT');
  const lift=liftInfo(state,id,now);
  if(!lift)fail('DND_SCENE_LIFT');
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
    id==='transmuted'&&isAutomatic(spell.id)&&spell.damage?.some(p=>transmutable.includes(p.type))||
    id==='careful'&&isAutomatic(spell.id)&&!!spell.dc||
    id==='extended'&&['invisibility','longstrider','pass-without-trace','detect-magic','levitate'].includes(spell.id)?1:
    id==='quickened'&&spell.casting_time==='1 action'?2:id==='heightened'&&isAutomatic(spell.id)&&!!spell.dc?3:
    id==='empowered'&&isAutomatic(spell.id)&&!!spell.damage?.length?1:
    id==='seeking'&&isAutomatic(spell.id)&&!!attackRange(actor,spell.id)?2:
    id==='twinned'&&twinCandidates.has(spell.id)&&automatic.has(spell.id)&&!(['invisibility','longstrider'].includes(spell.id)&&level>spell.level)?Math.max(1,level):0;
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

 // ── Efectos de conjuro estándar: estados con origen, duración, concentración y salvaciones repetidas ──
 function effectExpiry(id,now,extended=false){const minutes=RS?.durationMinutes(id);return Number.isFinite(now)&&Number.isFinite(minutes)?now+(extended?Math.min(1440,2*minutes):minutes):null;}
 const blocksHealing=t=>Array.isArray(t?.spellEffects)&&t.spellEffects.some(e=>e.noHealing);
 function addSpellEffect(target,entry){
  const list=(Array.isArray(target.spellEffects)?target.spellEffects:[]).filter(e=>!(e.actionId===entry.actionId&&e.spellId===entry.spellId));
  const conditions=entry.conditions||[],added=conditions.filter(c=>!(target.conditions||[]).includes(c));
  target.conditions=[...new Set([...(target.conditions||[]),...conditions])];
  const e={spellId:entry.spellId,owner:entry.owner,actionId:entry.actionId,conditions:[...conditions],added};
  for(const k of ['save','concentrating','expires','untilTurnOf','rider','noHealing','hpAtApply','maxHpBonus'])if(entry[k]!==undefined&&entry[k]!==null&&entry[k]!==false)e[k]=entry[k];
  target.spellEffects=[...list,e];return e;
 }
 function removeSpellEffect(target,index){
  const e=target.spellEffects[index],rest=target.spellEffects.filter((_,i)=>i!==index);
  for(const c of e.added||[]){const other=rest.find(o=>o.conditions?.includes(c));if(other)other.added=[...new Set([...(other.added||[]),c])];else target.conditions=(target.conditions||[]).filter(x=>x!==c);}
  if(e.maxHpBonus&&S.valid(target)){target.maxHp=Math.max(1,target.maxHp-e.maxHpBonus);target.hp=Math.min(target.hp,target.maxHp);}
  if(rest.length)target.spellEffects=rest;else delete target.spellEffects;
 }
 function applySpellConditions(state,target,targetId,rule,spell,request,level,dc,extended){
  if(!target.hp)return [];
  const conds=(rule.c||[]).filter(c=>!target.conditionImmunities?.includes(c));
  const repeat=rule.r||rule.repeatSave,durable=spell.duration!=='Instantaneous'||rule.turn||repeat,direct=conds.filter(c=>c==='prone'||!durable),tracked=conds.filter(c=>!direct.includes(c));
  if(direct.length)target.conditions=[...new Set([...(target.conditions||[]),...direct])];
  const turns=!!state.creatureTurns,untilTurnOf=(rule.turn||rule.rider&&!spell.concentration&&!tracked.length)&&turns?request.actorId:null;
  const expires=effectExpiry(spell.id,request.now,extended)??((rule.turn||rule.rider&&!tracked.length)&&Number.isFinite(request.now)?request.now+.1:null);
  if((tracked.length||rule.rider)&&(spell.concentration||expires!==null||untilTurnOf||repeat||rule.endOnDamage))
   addSpellEffect(target,{spellId:spell.id,owner:request.actorId,actionId:request.id,conditions:tracked,
    save:repeat?{ability:rule.repeatSave||spell.dc?.dc_type.index||rule.s,dc}:null,concentrating:!!spell.concentration,
    expires,untilTurnOf,rider:rule.rider||null,noHealing:rule.rider==='no-healing',hpAtApply:rule.endOnDamage?target.hp:null});
  if(conds.length&&!B.dodgeEligible(target))delete target.dodging;
  return conds;
 }
 function spellPool(targets,ids,rule,spell,level,random){
  let hp=dice(RS.scaled(rule.pool,rule.u,spell.level)[level],0,random);
  const order=ids.map((id,i)=>({id,t:targets[i]})).filter(x=>x.t.hp>0&&!rule.immuneTypes?.includes(x.t.creatureType)&&
   !rule.c.some(c=>x.t.conditionImmunities?.includes(c)||x.t.conditions?.includes(c))).sort((a,b)=>a.t.hp-b.t.hp);
  const hit=new Set();for(const x of order){if(x.t.hp>hp)break;hp-=x.t.hp;hit.add(x.id);}return hit;
 }
 function syncSpellEffects(state,now){
  let mutated=false;
  for(const [id,a] of [['player',state.player],...Object.entries(state.actors)]){
   if(!Array.isArray(a.spellEffects))continue;
   for(let i=a.spellEffects.length-1;i>=0;i--){
    const e=a.spellEffects[i],owner=actorAt(state,e.owner),c=owner?.spellcasting?.concentration;
    if(Number.isFinite(now)&&Number.isFinite(e.expires)&&now+1e-8>=e.expires||
     e.concentrating&&(!heldConcentration(owner)||c?.actionId!==e.actionId||c?.spellId!==e.spellId)||
     Number.isFinite(e.hpAtApply)&&a.hp<e.hpAtApply){removeSpellEffect(a,i);mutated=true;}
   }
  }
  return mutated;
 }
 function startTurnSpellEffects(state,id){
  let mutated=false;
  for(const a of [state.player,...Object.values(state.actors)]){
   if(!Array.isArray(a.spellEffects))continue;
   for(let i=a.spellEffects.length-1;i>=0;i--)if(a.spellEffects[i].untilTurnOf===id){removeSpellEffect(a,i);mutated=true;}
  }
  return mutated;
 }
 function repeatSpellEffectSaves(state,id,random=Math.random){
  const actor=actorAt(state,id),events=[];if(!actor||actor.hp===0||!Array.isArray(actor.spellEffects))return events;
  for(let i=actor.spellEffects.length-1;i>=0;i--){
   const e=actor.spellEffects[i];if(!e.save)continue;
   const save=B.savingThrow(actor,e.save.ability,e.save.dc,{magical:true,random});
   if(save.success)removeSpellEffect(actor,i);
   events.push({spell:e.spellId,ended:save.success,roll:save.roll,total:save.roll===null?0:save.roll+save.bonus,dc:e.save.dc});
  }
  return events;
 }
 function endSpellEffect(state,{targetId,spellId,actionId}){
  const next=copy(state),a=actorAt(next,targetId),i=a?.spellEffects?.findIndex(e=>e.spellId===spellId&&e.actionId===actionId)??-1;
  if(i<0)fail('DND_SPELL_EFFECT');removeSpellEffect(a,i);next.revision++;return next;
 }
 function carrySpellEffects(old,next){
  if(!Array.isArray(old?.spellEffects))return;
  const ok=old.spellEffects.filter(e=>e&&typeof e.spellId==='string'&&Object.hasOwn(D.spells,e.spellId)&&typeof e.actionId==='string'&&
   (e.owner==='player'||Object.hasOwn(next.actors,e.owner))&&Array.isArray(e.conditions)&&e.conditions.every(c=>RS?.CONDITIONS.includes(c))&&
   Array.isArray(e.added)&&e.added.every(c=>e.conditions.includes(c)&&next.player.conditions.includes(c))).slice(0,32).map(e=>({...copy(e),maxHpBonus:undefined})).map(e=>{delete e.maxHpBonus;return e;});
  if(ok.length)next.player.spellEffects=ok;
 }
 function spellSummary(actor,grant,slotLevel){
  if(!RS||!grant)return null;const spell=D.spells[grant.id];if(!spell)return null;
  const mod=Math.floor((actor.abilities[grant.ability]-10)/2),dc=grant.dc||8+mod+Math.ceil(actor.level/4)+1;
  const reach=spellReach(actor,grant.id);
  return {...RS.summary(grant.id,{casterLevel:actor.level,slotLevel:slotLevel??spell.level,dc,attackBonus:grant.attackBonus??dc-8}),...(Number.isFinite(reach)?{rangeFt:reach}:{}),automatic:isAutomatic(grant.id)};
 }
 function cast(state,request,{random=Math.random,dm=false,chooseLegendary=null,chooseElven=null,choosePiercer=null,chooseFlamesDie=null,chooseLuck,allyFortune,chooseEmpowered,chooseSeeking,chooseTomb,chooseFamiliarResistance,chooseTalisman,playerPosition=null,opportunity=null,scene=false,expandedEnv=null,arms=(typeof module==="object"&&module.exports?require("./fh-dnd-arms.js"):globalThis.FHDndArms)}={}){
  if(!B.validState(state)||!request||request.revision!==state.revision||typeof request.id!=='string'||!request.id||request.id.length>160||(state.spellActions||[]).includes(request.id))fail('DND_SPELL_STALE');
  const next=copy(state),actor=request.actorId==='player'?next.player:next.actors[request.actorId];if(!actor||!S.valid(actor)||actor.hp===0||actor.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c)))fail('DND_SPELL_UNAVAILABLE');
  if(next.creatureTurns?.surprised?.includes(request.actorId)||actor.warlockEffects?.polymorph&&actor.warlockEffects.polymorph.kind!=='jar')fail('DND_SPELL_UNAVAILABLE');
  let grant=grants(actor).find(s=>s.id===request.spellId&&(!request.origin||s.origin===request.origin));if(!grant)fail('DND_SPELL_UNKNOWN');if(grant.origin==='feat:telepathic'&&grant.id==='detect-thoughts')fail('DND_SPELL_USE_TELEPATHIC');if(grant.freeIgnoreMaterial&&request.innate)grant={...grant,ignoreMaterial:true};const spell=D.spells[grant.id],level=request.slotLevel??spell.level;
  if(sceneSpell(spell.id,grant.origin)&&!scene)fail('DND_SPELL_USE_SCENE');
  if(spell.id==='misty-step'&&['feat:fey-touched','feat:fey-teleportation','feat:outlands-envoy'].includes(grant.origin))fail('DND_SPELL_DESTINATION');
  if(grant.card&&(!Number.isFinite(request.now)||actor.expandedFeats.card.expires<=request.now||request.innate))fail('DND_SPELL_SLOT');
  const metamagic=request.metamagic??null,meta=metamagicOptions(actor,spell.id,level).find(o=>o.id===metamagic),
   subtle=metamagic==='subtle',quickened=metamagic==='quickened',twinned=metamagic==='twinned',extended=metamagic==='extended',castingTime=quickened||grant.card?'1 bonus action':spell.casting_time;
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
  const rule=RS?.effect(spell.id)||{},smode=RS?.mode(spell.id)??null,saveDef=rule.noSave?null:spell.dc;
  if(rule.choose&&request.damageType!==undefined&&!rule.choose.includes(request.damageType))fail('DND_SPELL_INVALID');
  const chosenType=rule.choose?request.damageType??spell.damage?.[0]?.type:null;
  const damageParts=(spell.damage||[]).map(p=>chosenType?{...p,type:chosenType}:p).map(p=>transmuted&&p.type===from?{...p,type:to}:p);
  const fireSpell=damageParts.some(d=>d.type==='fire'),phlegethos=actor.features?.feats?.some(f=>f.id==='flames-phlegethos')===true;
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
  const takesAttackAction=!reacts&&!request.ritual&&castingTime==='1 action';
  if(takesAttackAction&&state.creatureTurns&&(!state.creatureTurns.active||state.creatureTurns.order[state.creatureTurns.at]!==request.actorId||
   state.creatureTurns.actionsUsed?.includes(request.actorId)||B.hasWarlockEffect(actor,'slow')&&state.creatureTurns.bonusActionsUsed?.includes(request.actorId)))fail('DND_SPELL_UNAVAILABLE');
  const identity={kind:'spell',spellId:spell.id,origin:grant.origin,level,innate:request.innate===true,...(metamagic?{metamagic}:{}),...(transmuted?{from,to}:{})};
  const pendingSpell=B.delayedSpell(state,request.actorId);
  const completing=takesAttackAction&&(pendingSpell?.metamagic??null)===metamagic&&B.completingSpell(state,request.actorId,identity);
  if(reserved&&!completing&&meta.remaining<reserved)fail('DND_METAMAGIC_POINTS');
  const t=state.creatureTurns,atOwnTurn=t?.active&&t.order[t.at]===request.actorId,
   timing={bonus:castingTime==='1 bonus action',cantripAction:takesAttackAction&&level===0};
  const previous=atOwnTurn?t.spellTimings?.[request.actorId]||[]:[];
  if(timing.bonus&&previous.some(x=>!x.cantripAction)||!timing.cantripAction&&previous.some(x=>x.bonus))fail('DND_METAMAGIC_TIMING');
  if(!int(level,spell.level,9)||spell.level===0&&level!==0)fail('DND_SPELL_SLOT');
  const confirmation=request.components,focus=confirmation?.artisanTool,weaponFocus=confirmation?.pactFocus===true;
  if(weaponFocus&&!pactFocus(actor,grant,spell))fail('DND_SPELL_FOCUS');
  const fullHands=request.actorId==='player'&&arms?.somaticHandsFull(actor);
  if(focus&&(!confirmation.focusConfirmed||focus!==artisanFocus(actor,grant)||fullHands))fail('DND_SPELL_FOCUS');
  const material=needsMaterial(actor,grant,spell);
  const requiresVoice=!subtle&&spell.components.includes('V'),requiresGesture=!subtle&&spell.components.includes('S');
  if(!grant.ignoreComponents&&(requiresVoice||requiresGesture||material||!grant.ignoreMaterial&&(spell.materialGp>0||spell.consumed))&&
   (!confirmation||requiresVoice&&confirmation.verbal!==true||
   requiresGesture&&(confirmation.somatic!==true||
    fullHands&&confirmation.stowed!==true&&!has(actor,'war-caster')&&!(material&&(confirmation.materialHand===true||weaponFocus)))||
   material&&!focus&&!weaponFocus&&confirmation.material!==true||
   !grant.ignoreMaterial&&spell.materialGp>0&&confirmation.costlyMaterial!==true||!grant.ignoreMaterial&&spell.consumed&&confirmation.consumedMaterial!==true))fail('DND_SPELL_COMPONENTS');
  if(initiate(grant)&&(request.ritual||!completing&&!initiateMethods(actor,grant).some(m=>m.level===level&&m.id===(level===0?'cantrip':grant.uses===null?'at-will':request.innate?'free':'class:slot:'+level))))fail('DND_SPELL_SLOT');
  const tableReaction=!reacts&&/^1 reaction/i.test(spell.casting_time);
  if(tableReaction&&(!request.manual||!dm||!B.reactionAvailable(next,request.actorId,{now:request.now,exploration:true})||request.triggerConfirmed!==true))fail('DND_SPELL_UNAVAILABLE');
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
  if(atWill&&level!==spell.level)fail('DND_SPELL_SLOT');
  if(!completing&&spell.level>0&&!request.ritual&&!atWill&&!pactSpend){if(request.innate){resource=C.balances(actor).find(b=>b.key===grant.resourceKey&&b.remaining>0);if(!resource||level!==spell.level)fail('DND_SPELL_SLOT');}else{if(grant.slotCasting===false||grant.classSlotsOnly&&actor.classId!==grant.classId)fail('DND_SPELL_SLOT');resource=C.balances(actor).find(b=>b.key==='class:slot:'+level&&b.remaining>0);if(!resource)fail('DND_SPELL_SLOT');}}
  const veil=spell.id==='invisibility'&&!request.manual&&!request.ritual,
   stride=spell.id==='longstrider'&&!request.manual&&!request.ritual,
   trace=spell.id==='pass-without-trace'&&!request.manual&&!request.ritual;
  if((stride||trace)&&!Number.isFinite(request.now))fail('DND_SPELL_TARGET');
  if(veil&&!Number.isFinite(request.now))fail('DND_SPELL_TARGET');
  const ids=request.targets;if(!Array.isArray(ids)||!ids.length||ids.length>50||new Set(ids).size!==ids.length)fail('DND_SPELL_TARGET');
  if(twinned&&(ids.length!==2||request.twinnedCreatures!==true))fail('DND_METAMAGIC_OPTION');
  if(veil&&(!twinned&&ids.length>level-1||!ids.every(id=>id===request.actorId||request.touchConfirmed?.includes(id))))fail('DND_SPELL_TARGET');
  if(stride&&(!twinned&&ids.length>level||!ids.every(id=>id===request.actorId||request.touchConfirmed?.includes(id))))fail('DND_SPELL_TARGET');
  if(trace&&!ids.every(id=>id===request.actorId||request.nearConfirmed?.includes(id)))fail('DND_SPELL_TARGET');
  const maxTargets=Math.max(1,RS?.maxTargets(spell.id,level)??1);
  if(!twinned&&!veil&&!stride&&!trace&&!request.sceneTargets&&!spell.area_of_effect&&!['mass-healing-word','mass-cure-wounds','magic-missile','eldritch-blast','scorching-ray'].includes(spell.id)&&ids.length>maxTargets)fail('DND_SPELL_TARGET');
  if(grant.selfOnly&&(ids.length!==1||ids[0]!==request.actorId))fail('DND_SPELL_SELF_ONLY');
  const targets=ids.map(id=>id==='player'?next.player:next.actors[id]);if(targets.some(t=>!t||!B.validCombatant(t)&&!S.valid(t)))fail('DND_SPELL_TARGET');
  // Position, visibility, target type and costly inventory must be confirmed by the DM,
  // not inferred from absent sprites or unchecked client geometry.
  if(request.targetConfirmed!==true)fail('DND_SPELL_TARGET');
  if(metamagic==='distant'&&request.mapAttack){
   const {id,distance,cover}=request.mapAttack,range=spellReach(actor,spell.id,'distant');
   if(id!==ids[0]||cover==='full'||!Number.isFinite(distance)||distance<0||distance>range+1e-8)fail('DND_SPELL_TARGET');
  }

  if(request.sceneTargets&&!scene)fail('DND_SPELL_TARGET');
  if(request.manual&&!dm)fail('DND_SPELL_EFFECT_MANUAL');
  if(request.traitDecisions&&!dm)fail('DND_TRAIT_DM_REQUIRED');
  const diseaseCure=spell.id==='lesser-restoration'&&request.restore==='disease';
  // Conjuros de apoyo: se registran solos (recurso, concentración y duración) sin pedir al DM un resultado.
  const register=request.manual!==true&&!request.ritual&&!isAutomatic(spell.id)&&smode==='utility'&&!diseaseCure&&!whipAttack&&!/^1 reaction/i.test(spell.casting_time);
  if(register&&next.creatureTurns&&!['1 action','1 bonus action'].includes(spell.casting_time))fail('DND_SPELL_UNAVAILABLE');
  const manual=register||request.manual===true||!isAutomatic(spell.id)&&!diseaseCure&&!whipAttack||request.ritual||!['1 action','1 bonus action'].includes(spell.casting_time);if(manual&&!register&&(!dm||!Array.isArray(request.outcomes)||request.outcomes.length!==ids.length))fail('DND_SPELL_EFFECT_MANUAL');
  const outcomes=register?ids.map(targetId=>({targetId})):request.outcomes;
  if(!manual&&rule.t)for(const t of targets){const type=t.creatureType||(S.valid(t)?'humanoid':null);if(!rule.t.includes(type))fail('DND_SPELL_TARGET');}
  const pool=!manual&&smode==='pool'?spellPool(targets,ids,rule,spell,level,random):null;
  const durationMinutes=extended?120:60,mod=Math.floor((actor.abilities[grant.ability]-10)/2),dc=grant.dc||8+mod+Math.ceil(actor.level/4)+1,events=[];
  let rays=spell.id==='eldritch-blast'?1+[5,11,17].filter(n=>actor.level>=n).length:spell.id==='scorching-ray'?level+1:spell.id==='magic-missile'?level+2:1;
  if(!twinned&&!veil&&!stride&&!trace&&!request.sceneTargets&&ids.length>Math.max(rays,maxTargets)&&!spell.area_of_effect&&!spell.heal_at_slot_level)fail('DND_SPELL_TARGET');
  const protectedIds=metamagic==='careful'?request.metamagicTargets:[];
  if(!Array.isArray(protectedIds)||metamagic==='careful'&&(!protectedIds.length||protectedIds.length>Math.max(1,Math.floor((actor.abilities.cha-10)/2))||
   new Set(protectedIds).size!==protectedIds.length||protectedIds.some(id=>id===request.actorId||!ids.includes(id)))||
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
  const missileRoll=!manual&&spell.id==='magic-missile'?dice('1d4+1',mod,random,false,1,null,after):null;
  const damageDice=manual?[]:damageParts.map(d=>formula(d.damage_at_slot_level||d.damage_at_character_level,d.damage_at_slot_level?level:actor.level));
  const areaRolls=!manual&&spell.area_of_effect?damageParts.map(d=>dice(formula(d.damage_at_slot_level||d.damage_at_character_level,d.damage_at_slot_level?level:actor.level),mod,random,false,actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)?2:1,onOne(d),after)):null;
  for(let i=0;i<(manual?ids.length:Math.max(ids.length,rays));i++){
   const at=i%ids.length,target=targets[at],targetId=ids[at],packets=[],decision=request.traitDecisions?.[targetId]||{};if(!T.acceptsSpell(target,level,decision.acceptSpell===true)){events.push({targetId,blocked:true,damage:0,healing:0});continue;}let damage=0,healing=0,hit=true,critical=false,saved=false,roll=null,conditions=null,piercerRerolled=false,feintDie=0,tempHp=0,applied=null,maxGain=0;
   if(spell.id==='heal'||diseaseCure){delete target.mucousCloud;if(spell.id==='heal'||!target.abolethDisease?.active||level>=6)delete target.abolethDisease;}
   if(diseaseCure){}
   else if(manual){const o=outcomes[at];if(!o||o.targetId!==targetId||!int(o.damage||0,0,100000)||!int(o.healing||0,0,100000)||o.damage&&o.healing||o.damage&&!['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'].includes(o.type))fail('DND_SPELL_INVALID');if(o.damage)packets.push({type:o.type,amount:o.damage});healing=o.healing||0;if(o.conditions){if(!Array.isArray(o.conditions)||!o.conditions.every(c=>['blinded','charmed','deafened','frightened','grappled','incapacitated','invisible','paralyzed','petrified','poisoned','prone','restrained','stunned','unconscious'].includes(c)))fail('DND_SPELL_INVALID');conditions=o.conditions;}}
   else if(smode==='pool'){hit=pool.has(targetId);if(hit)applied=applySpellConditions(next,target,targetId,rule,spell,request,level,dc,extended);}
   else if(smode==='power-word'){hit=target.hp>0&&target.hp<=rule.threshold;
    if(hit&&rule.kill){packets.push({type:'force',amount:target.hp+(target.temporaryHp||0),ignoreResistance:true,powerWord:true});}
    else if(hit)applied=applySpellConditions(next,target,targetId,rule,spell,request,level,dc,extended);}
   else if(smode==='temp-hp'){
    if(rule.maxHp){const bonus=Number(RS.scaled(rule.maxHp,rule.u,spell.level)[level]);
     if(S.valid(target)){target.maxHp+=bonus;target.hp+=bonus;tempHp=0;addSpellEffect(target,{spellId:spell.id,owner:request.actorId,actionId:request.id,maxHpBonus:bonus,expires:effectExpiry(spell.id,request.now,extended)});applied=[];healing=0;maxGain=bonus;}
     else healing=bonus;}
    else{const formulaText=RS.scaled(rule.temp,rule.u,spell.level)[level],temp=/d/.test(formulaText)?dice(formulaText.replace(/\s/g,''),mod,random):Number(formulaText);
     target.temporaryHp=Math.max(target.temporaryHp||0,temp);healing=0;tempHp=temp;}}
   else if(spell.heal_at_slot_level){if(['undead','construct'].includes(target.creatureType))fail('DND_SPELL_TARGET');const hpFormula=formula(spell.heal_at_slot_level,level),spec=diceSpec(hpFormula,mod);
    healing=T.mayHeal(target)&&!blocksHealing(target)?(targetId==='player'&&livingGift(next,playerPosition)?Math.max(0,spec.n*(spec.sides||0)+spec.flat):dice(hpFormula,mod,random))+(actor.features?.class?.subclassId==='life'?2+level:0):0;}
   else{
    const attack=attackRange(actor,spell.id,metamagic);
    if(attack){
     const context=reacts?opportunity:twinned?request.mapAttacks?.[targetId]:request.mapAttack;
     if(context&&(context.id!==targetId||context.cover==='full'||Number.isFinite(attack.feet)&&
      (!Number.isFinite(context.distance)||context.distance<0||context.distance>attack.feet+1e-8)))fail('DND_SPELL_TARGET');
     const flags={advantage:context?.mountedAdvantage===true&&attack.ranged===false,distanceFt:context?.distance,sourceSeen:context?.targetSeesCaster===true,unseenAttacker:B.hiddenFrom(actor,targetId),disadvantage:context?.attackCannotSee===true||attack.ranged&&context?.adjacentHostile===true&&!B.ignoresNearRangePenalty(actor)};
     const rolled=B.rollAttack(actor,target,{spellAttack:true,random,ability:grant.ability,chooseElven,chooseLuck,...flags});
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
     critical=hit&&B.attackCritical(target,actor,request.actorId,roll);
     if(B.paralyzedCritical(target,hit,context?.distance))critical=true;
     if(actor.martialFeint?.targetId===targetId){feintDie=actor.martialFeint.face;delete actor.martialFeint;}

    }
    if(saveDef){const save=protectedIds.includes(targetId)?{roll:null,success:true}:B.talismanRoll(next,targetId,'save',B.savingThrow(target,saveDef.dc_type.index,dc,
     {stakes:{spellId:spell.id,dice:damageDice},magical:true,disadvantage:metamagic==='heightened'&&request.heightenedTarget===targetId,legendaryResistance:decision.legendaryResistance===true,chooseLegendary:dm&&chooseLegendary?info=>chooseLegendary({...info,targetId}):null,sunlight:request.environment?.sunlight===true,random,
     chooseLuck:targetId==='player'?chooseLuck:undefined,
     allyFortune:(r,adv)=>allyFortune?.(next,targetId,r,adv,'salvación de aliado')||r}),{choose:chooseTalisman,random});roll=save.roll;saved=save.success;}
    if(hit)for(const [j,d]of damageParts.entries()){let expression=formula(d.damage_at_slot_level||d.damage_at_character_level,d.damage_at_slot_level?level:actor.level);
     if(rule.hurt&&target.hp<target.maxHp)expression=expression.replace(/d\d+/,'d'+rule.hurt.split('d')[1]);
     const profile={damageType:d.type};let raw;
     if(d.type==='piercing'&&spell.attack_type&&actor.features?.feats?.some(f=>f.id==='piercer')){
      const {n,sides,flat}=diceSpec(expression,mod),rolled=Array.from({length:n},()=>B.rollDie(sides,random));
      if(n&&B.piercerCritical(actor,profile,critical))rolled.push(B.rollDie(sides,random));
      if(B.canRerollPiercer(actor,profile,next,request.actorId)){
       const at=B.choosePiercerDie(rolled,sides,choosePiercer);
       if(at!==null){rolled[at]=B.rollDie(sides,random);piercerRerolled=true;
        const t=next.creatureTurns;t.piercerUsed=[...(t.piercerUsed||[]),request.actorId];}
      }
       const final=after?.(rolled,sides)||rolled;
      raw=Math.max(0,final.reduce((sum,face)=>sum+face,flat+(critical?n*sides:0)));
     }else raw=spell.id==='magic-missile'?missileRoll:areaRolls?areaRolls[j]:dice(expression,mod,random,critical,actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)?2:1,onOne(d),after);if(j===0&&diceSpec(expression,mod).n)raw+=B.hexbladeDamage(target,actor,request.actorId);if(saveDef)raw=Math.floor(raw*T.saveDamage(target,{ability:saveDef.dc_type.index,halfOnSuccess:saveDef.dc_success==='half',success:saved}));packets.push({type:d.type,amount:raw,rolledDice:true,ignoreResistance:actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)});}
   }
   if(!manual&&!['pool','power-word','temp-hp'].includes(smode)&&!spell.heal_at_slot_level&&(rule.c||rule.rider)){
    let applies=saveDef?hit&&!saved:hit;
    if(rule.cs&&hit){const cs=B.savingThrow(target,rule.cs,dc,{magical:true,random});applies=!cs.success;}
    if(applies){applied=applySpellConditions(next,target,targetId,rule,spell,request,level,dc,extended);if(rule.rider==='no-reactions')B.markReaction(next,targetId,request.now);}
   }
   if(hit&&spell.id==='eldritch-blast'&&!manual&&knowsInvocation(actor,'agonizing-blast')&&packets.length)
    packets[0].amount=Math.max(0,packets[0].amount+Math.floor((actor.abilities.cha-10)/2));
   if(hit&&!manual&&attackRange(actor,spell.id,metamagic)&&B.hexDamageFrom(target,actor,request.actorId))
    packets.push({type:'necrotic',amount:B.rollDie(6,random)+(critical?6:0),magical:true});
   if(hit&&packets.length&&B.curseDamageFrom(target,request.actorId))packets.push({type:'necrotic',amount:B.rollDie(8,random)+(critical?B.rollDie(8,random):0)});
   if(hit&&feintDie&&packets.length)packets[0].amount+=feintDie+(critical?B.rollDie(6,random):0);
   let absorptionHealing=0,survival=null,damageBreakdown=[];if(packets.length){const resolved=B.resolveTurnDamage(next,targetId,packets,{chooseTomb,chooseFamiliarResistance,expandedEnv,sourceId:request.actorId,sourceActor:actor,critical,magical:true,spell:true,now:request.now,holyWater:request.holyWater===true,random,chooseLuck:targetId==='player'?chooseLuck:undefined});B.copyDamageResult(target,resolved);damage=resolved.damage;absorptionHealing=resolved.healing;if(rule.drain&&!manual&&damage>0&&actor.hp>0&&T.mayHeal(actor)&&!blocksHealing(actor))actor.hp=Math.min(actor.maxHp,actor.hp+Math.floor(damage*rule.drain));survival=resolved.survival;damageBreakdown=resolved.damageBreakdown;}
   if(healing&&T.mayHeal(target))target.hp=Math.min(target.maxHp,target.hp+healing);else if(!T.mayHeal(target))healing=0;
   if(conditions?.some(c=>target.conditionImmunities?.includes(c)))fail('DND_SPELL_TARGET');if(conditions){target.conditions=[...new Set([...(target.conditions||[]),...conditions])];if(!B.dodgeEligible(target))delete target.dodging;}
   const expanded=expandedEnv&&request.actorId==='player'?E?.onHit(next,targetId,{hit,critical,damage,damageType:packets[0]?.type},{now:request.now,spellLevel:level,failedSave:!!spell.dc&&!saved,env:expandedEnv,random})||[]:[];
   events.push({targetId,hit,critical,saved,roll,damage,healing,absorptionHealing,survival,damageBreakdown,...(applied?.length?{conditions:applied}:{}),...(tempHp?{temporaryHp:tempHp}:{}),...(maxGain?{maxHpBonus:maxGain}:{}),...(!manual&&rule.rider&&applied?{rider:rule.rider}:{}),...(expanded.length?{expanded}:{}),...(hit&&!manual&&spell.id==='eldritch-blast'&&knowsInvocation(actor,'repelling-blast')?{repelling:true}:{}),...(piercerRerolled?{piercerRerolled:true}:{}),
    ...(hit&&!manual&&!reacts&&state.creatureTurns?.active&&state.creatureTurns.order[state.creatureTurns.at]==='player'&&
      spell.id==='eldritch-blast'&&request.actorId==='player'&&knowsInvocation(actor,'lance-of-lethargy')?{lethargyHit:true}:{}),
    ...(hit&&!manual&&!reacts&&!state.creatureTurns?.graspUsed&&spell.id==='eldritch-blast'&&request.actorId==='player'&&knowsInvocation(actor,'grasp-of-hadar')?{hadarGrasp:true}:{})});
  }
  if(attackRange(actor,spell.id)||spell.dc||events.some(e=>e.damage>0)||request.offensive===true&&dm)B.breakFade(actor);
  B.breakSpellVeil(actor);delete actor.warlockShroud;
  if(attackRange(actor,spell.id)||requiresVoice||spell.dc)B.reveal(actor);
  if(request.ritual&&actor.spellcasting)actor.spellcasting.concentration=null;
  E?.removeEffect(actor,'cloud-strike');
  if(grant.card)delete actor.expandedFeats.card;
  if(grant.origin==='feat:aberrant-dragonmark'&&spell.level===1&&request.innate&&request.markHitDie===true)E?.markSurge(next,{now:request.now,random,env:expandedEnv});
  if(request.ignite===true)B.lightFlames(next,request.actorId,request.now);
  if(resource){const spent=C.spend(actor,resource.key);Object.assign(actor,spent);}if(pactSpend)Object.assign(actor,C.spend(actor,pactSpend));if(spell.concentration){
   actor.spellcasting=actor.spellcasting||{};
   const length=/^(?:Up to )?(\d+) (round|minute|hour|day)s?$/i.exec(spell.duration||'');
   const minutes=length?Number(length[1])*({round:.1,minute:1,hour:60,day:1440}[length[2].toLowerCase()]):null;
   const lifetime=minutes===null?null:extended?Math.min(1440,2*minutes):minutes;
   actor.spellcasting.concentration={spellId:spell.id,targets:[...ids],duration:spell.duration,slotLevel:level,actionId:request.id,
    ...(Number.isFinite(request.now)&&Number.isFinite(lifetime)?{expires:request.now+lifetime}:{})};
  }
  if(veil)for(const [i,target] of targets.entries())if(!events[i]?.blocked)target.spellVeil={owner:request.actorId,actionId:request.id};
  if(stride)for(const [i,target] of targets.entries())if(!events[i]?.blocked)target.longstride={expires:request.now+durationMinutes};
  B.syncSpellVeil(next,request.now);if(!request.sceneTargets)syncWarlockEffects(next,request.now);
   if(next.creatureTurns&&takesAttackAction)next.creatureTurns.actionsUsed=[...(next.creatureTurns.actionsUsed||[]),request.actorId];
  if(next.creatureTurns&&castingTime==='1 bonus action')next.creatureTurns.bonusActionsUsed=[...(next.creatureTurns.bonusActionsUsed||[]),request.actorId];
  rememberSpellTiming(next.creatureTurns,request.actorId,timing);
  next.revision++;next.actionSequence++;next.spellActions=[...(next.spellActions||[]),request.id].slice(-200);next.lastSpell={id:request.id,spellId:spell.id,events,manual:manual&&!register,...(register?{registered:true}:{}),...(smode?{mode:smode}:{}),...(saveDef&&!manual?{dc,save:saveDef.dc_type.index}:{}),ritual:request.ritual===true,...(request.ritual?{ritualMinutes:10+(spell.casting_time==='1 action'?.1:(Number(/^(\d+)/.exec(spell.casting_time)?.[1])||0)*(spell.casting_time.includes('hour')?60:1))}:{}),castingTime:reacts||tableReaction?'reaction':castingTime,
   ...(initiate(grant)?{origin:grant.origin,castResource:resource?.key||null}:{}),...(focus?{focusTool:focus}:weaponFocus?{pactFocus:true}:{}),...(flamesRerolls?{flamesRerolls}:{}),...(request.ignite===true?{ignited:true}:{}),...(completing?{completedDelay:true}:{}),...(metamagic||poweredDice||seekingUsed?{metamagic,metamagicCost:(completing?0:reserved)+(poweredDice?1:0)+(seekingUsed?2:0),poweredDice,seekingUsed,...(transmuted?{transmuted:{from,to}}:{})}:{})};if(!B.validState(next))fail('DND_SPELL_INVALID');return next;
 }
 return Object.freeze({removeWarlockEffect,takeForm:takeBeastForm,revertForm:revertBeastForm,assignTalisman,bondTalisman,rebukeTalisman,protectorsPage,editProtector,scribePage,editScribe,sendScribe,replyScribe,canInvestFamiliar,familiarForms,investFamiliar,commandFamiliar,wakeFamiliarVenom,familiarTravelMode,ghostGazeActive,ghostSight,startGhostGaze,endGhostGaze,registerUndeadBones,undeadSummon,undeadOrder,startHexblade,syncHexblade,hexAnchor,hexInvocation,hexMethods,transferHex,grants,sceneSpell,invocationSpell,advancedInvocation,invocationCastMode,controlInvocations,warlockEffect,syncWarlockEffects,repeatWarlockSave,compelDirection,finishCompelledWalk,communeCorpse,moveArcaneEye,changeAlterForm,knowsInvocation,gazeSubject,borrowSenses,transcribeWriting,pactForms,manifestPactWeapon,restorePactWeapon,bondPactWeapon,pactFocus,bindFamiliar,livingGift,hearFamiliar,oneWithShadows,witchSight,invocationSight,invocationIllusion,examineIllusion,moveIllusion,expireInvocations,sceneEffects,propAt,recordSceneMagic,senseSceneMagic,castSceneMagic,liftInfo,shiftLift,senseBlocked,ritualBook,copyRitual,initiate,initiateMethods,artisanFocus,metamagicOptions,spellReach,transmutable:Object.freeze(transmutable),graspDestination,applyGrasp,applyLethargy,cast,dice,attackRange,opportunityRange,mitigate,automatic:isAutomatic,spellMode:id=>RS?.mode(id)??null,spellSummary,syncSpellEffects,startTurnSpellEffects,repeatSpellEffectSaves,endSpellEffect,carrySpellEffects});
});
