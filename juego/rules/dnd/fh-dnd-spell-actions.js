/* Acciones mágicas 2014: transacción pura, recursos y resolución explícita del DM. */
(function(root,factory){const n=typeof module==='object'&&module.exports;if(n)require('./fh-dnd-extra-spell-data.js');const api=factory(n?require('./fh-dnd-content-2014.js'):root.FHDndContent2014,n?require('./fh-dnd-capacities.js'):root.FHDndCapacities,n?require('./fh-dnd-combat.js'):root.FHDndCombat,n?require('./fh-dnd-sheet.js'):root.FHDndSheet,n?require('./fh-dnd-creature-traits.js'):root.FHDndCreatureTraits);if(n)module.exports=api;else root.FHDndSpellActions=api;})(globalThis,function(D,C,B,S,T){
 'use strict';const copy=v=>JSON.parse(JSON.stringify(v)),fail=c=>{throw Error(c);},int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 const aliases={'purify-food-drink':'purify-food-and-drink','detect-evil-good':'detect-evil-and-good','protection-evil-good':'protection-from-evil-and-good','create-destroy-water':'create-or-destroy-water','tashas-hideous-laughter':'hideous-laughter'};
 const automatic=new Set(['fire-bolt','ray-of-frost','chill-touch','shocking-grasp','acid-splash','poison-spray','sacred-flame','thorn-whip','eldritch-blast','invisibility','longstrider','pass-without-trace','burning-hands','thunderwave','fireball','lightning-bolt','inflict-wounds','guiding-bolt','chromatic-orb','ice-knife','cure-wounds','healing-word','mass-healing-word','mass-cure-wounds','heal','scorching-ray','magic-missile','disintegrate']);
 // Spells with secondary effects or choices remain DM adjudicated until each is modelled.
 for(const id of ['chill-touch','shocking-grasp','thorn-whip','guiding-bolt','chromatic-orb','ice-knife','disintegrate','ray-of-frost'])automatic.delete(id);
 function attackRange(p,id){
  const spell=D.spells[id],attack=spell?.attack_type||(id==='scorching-ray'?'ranged':null);
  if(!attack)return null;
  const range=spell?.range,feet=id==='eldritch-blast'&&knowsInvocation(p,'eldritch-spear')?300:range==='Touch'?5:Number(String(range).match(/^(\d+) feet?$/i)?.[1]);
  return {ranged:attack==='ranged',feet:Number.isFinite(feet)?
   feet*(range!=='Touch'&&p.features?.feats?.some(f=>f.id==='spell-sniper')?2:1):null};
 }
 function grants(p){const out=[...(p.spellcasting?.spells||[]).map(s=>({...s,origin:'class',...(p.features?.class?.choices?.arcanum?.[s.spellLevel]===s.id?{resourceKey:'class:arcanum-'+s.spellLevel,slotCasting:false,uses:1}:{})}))];for(const [origin,ss]of [['race',p.features?.race?.spells],['background',p.features?.background?.spells],...(p.features?.feats||[]).map(f=>['feat:'+f.id,f.spells])])for(const s of ss||[])out.push({...s,id:aliases[s.id]||s.id,origin,resourceKey:origin+':'+s.id});if(p.classId==='wizard')for(const id of p.spellcasting?.spellbook||[])if(D.spells[id]?.ritual&&!out.some(s=>s.id===id))out.push({id,ability:'int',dc:p.spellcasting.dc,attackBonus:p.spellcasting.attackBonus,origin:'class',ritualOnly:true});
  for(const g of out)if(g.origin==='feat:magic-initiate'){
   const klass=p.features.feats.find(f=>f.id==='magic-initiate').choices?.magicClass;
   g.slotCasting=p.classId===klass&&(!['wizard','cleric','druid'].includes(klass)||p.spellcasting?.spells?.some(k=>k.id===g.id));
  }
  for(const g of out)if(p.features?.class?.choices?.optionalFeatures?.includes('primal-awareness')&&['speak-with-animals','beast-sense','speak-with-plants','locate-creature','commune-with-nature'].includes(g.id)&&g.origin==='class'){g.resourceKey='class:primal-awareness-'+g.id;g.uses=1;}
  const book=ritualBook(p);
  if(book)for(const id of book.copied)out.push({id,origin:'feat:ritual-caster',ability:book.ability,spellLevel:D.spells[id].level,ritualOnly:true,slotCasting:false});
  return out.filter(s=>Object.hasOwn(D.spells,s.id));}
 function diceSpec(formula,mod){const x=String(formula).replace(/\s/g,'').replace(/MOD/g,String(mod)).match(/^(?:(\d+)d(\d+))?([+-]?\d+)?$/);if(!x)fail('DND_SPELL_EFFECT_MANUAL');const n=+(x[1]||0),sides=+x[2],flat=+(x[3]||0);if(n>100||n&&(!int(sides,2,100)))fail('DND_SPELL_INVALID');return {n,sides,flat};}
 function dice(formula,mod,random,critical=false,minFace=1,one=null){
  const {n,sides,flat}=diceSpec(formula,mod);
  if(!one)return B.rollDamage(n,sides,flat,{random,critical,minFace});
  const faces=Array.from({length:n},(_,index)=>{
   const v=B.rollDie(sides,random);return v===1&&one({index,sides})===true?B.rollDie(sides,random):v;
  });
  return B.damageTotal(faces,sides,flat,{critical,minFace});
 }
 function formula(table,level){const keys=Object.keys(table||{}).map(Number).filter(n=>n<=level);if(!keys.length)fail('DND_SPELL_EFFECT_MANUAL');return table[Math.max(...keys)];}
 function mitigate(target,raw,type,options={}){return B.mitigateDamage(target,raw,type,{magical:true,spell:true,...options});}
 function ritualBook(p){
  const feat=p.features?.feats?.find(f=>f.id==='ritual-caster'),klass=feat?.choices?.magicClass;
  if(!feat||!['bard','cleric','druid','sorcerer','warlock','wizard'].includes(klass))return null;
  const known=(feat.spells||[]).map(x=>x.id),level=Math.ceil(p.level/2);
  const candidates=Object.values(D.spells).filter(x=>x.ritual&&x.level>0&&x.level<=level&&x.classes.includes(klass));
  const copied=[...new Set(Array.isArray(p.ritualCopies)?p.ritualCopies:[])].filter(id=>!known.includes(id)&&candidates.some(x=>x.id===id));
  return {klass,level,ability:feat.spells?.[0]?.ability,known,copied,options:candidates.filter(x=>!known.includes(x.id)&&!copied.includes(x.id))};
 }
 function copyRitual(state,id,{written=false}={}){
  const book=ritualBook(state.player),spell=book?.options.find(r=>r.id===id);
  if(!B.validState(state)||state.creatureTurns||!state.player.hp||!written||!spell)fail('DND_RITUAL_BOOK');
  const coins=B.spendCoins(state.player.inventory?.coins,spell.level*5000);
  if(!coins)fail('DND_RITUAL_GOLD');
  const next=copy(state);next.player.ritualCopies=[...book.copied,id];next.player.inventory.coins=coins;next.revision++;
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
  if(!s||s.casting_time!=='1 action'||s.area_of_effect||!automatic.has(id)||['acid-splash','mass-cure-wounds'].includes(id))return null;
  const feet=attackRange(actor,id)?.feet??(s.range==='Touch'?5:Number(/^(\d+) feet?$/.exec(s.range)?.[1]));
  return Number.isFinite(feet)&&feet>0?feet:null;
 }
 // Los datos del DM representan efectos de la escena, no nuevos objetos de inventario.
 const sceneSchools=['abjuration','conjuration','divination','enchantment','evocation','illusion','necromancy','transmutation'];
 const sceneOrigins=['feat:drow-high-magic','feat:eldritch-adept'];
 const invocationSpell=(id,origin)=>origin==='feat:eldritch-adept'&&['mage-armor','false-life','speak-with-animals','disguise-self','silent-image'].includes(id);
 const sceneSpell=(id,origin)=>invocationSpell(id,origin)||sceneOrigins.includes(origin)&&['detect-magic','levitate','dispel-magic'].includes(id);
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
  const a=actorAt(next,actorId),flags=a.invocationEffects||(a.invocationEffects={});
  let result={kind:'invocation',spellId};
  if(spellId==='false-life'){
   const current=a.temporaryHp||0,amount=B.rollDie(4,random)+4,replace=!current||chooseTemporaryHp?.({current,amount})===true;
   if(replace){a.temporaryHp=amount;flags[spellId]={expires:now+60};}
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
  if(state.player.borrowedSenses&&!gazeSubject(state,now)){delete state.player.borrowedSenses;changed=true;}
  for(const a of [state.player,...Object.values(state.actors)]){
   for(const [key,e] of Object.entries(a.invocationEffects||{})){
    if(e.expires>now&&(key!=='mage-armor'||!a.features?.creation?.input?.armorId||a.features.creation.input.armorId==='none'))continue;
    delete a.invocationEffects[key];if(key==='false-life')a.temporaryHp=0;changed=true;
   }
   const c=a.spellcasting?.concentration;
   if(['silent-image','detect-magic','levitate'].includes(c?.spellId)&&c.expires<=now){a.spellcasting.concentration=null;changed=true;}
  }
  return changed;
 }
 function castSceneMagic(state, request, {random=Math.random,dm=false,chooseTemporaryHp}={}){
  if(!request||!dm||!sceneSpell(request.spellId,request.origin)||!Number.isFinite(request.now))fail('DND_SCENE_MAGIC');
  const {actorId,spellId,targetId,slotLevel,now,distance,willing,weightLb}=request;
  if(invocationSpell(spellId,request.origin))return castInvocation(state,request,{random,chooseTemporaryHp});
  const caster=actorAt(state,actorId),actualTarget=actorAt(state,targetId),prop=propAt(state,targetId),effects=sceneEffects(state,now);
  const isDetect=spellId==='detect-magic',isLevitate=spellId==='levitate';
  const matches=!isDetect&&!isLevitate?effects.filter(e=>request.effectId?e.id===request.effectId:(actualTarget||prop)&&e.targetId===targetId):[];
  if(isDetect?targetId!==actorId:!Number.isFinite(distance)||distance<0||distance>(isLevitate?60:120)+1e-8||
     isLevitate&&(!actualTarget&&!prop||request.visible!==true||!Number.isFinite(weightLb)||weightLb<=0||weightLb>500||typeof willing!=='boolean')||
     !isLevitate&&!actualTarget&&!prop&&!matches.length)fail('DND_SCENE_TARGET');
  // Reusar turno, componentes, saldo de dote y protecciones del lanzador.
  const id=actualTarget?targetId:actorId;
  const n=cast(state,{...request,targets:[id],manual:true,outcomes:[{targetId:id}]},{random,dm:true,scene:true});
  const p=actorAt(n,actorId),c=p.spellcasting?.concentration;
  if(isDetect){c.expires=now+10;n.lastSpell.scene={kind:'detect'};}
  else if(isLevitate){
   const grant=grants(caster).find(g=>g.id===spellId&&g.origin===request.origin);
   const dc=grant.dc??8+Math.floor((caster.abilities[grant.ability]-10)/2)+Math.ceil(caster.level/4)+1;
   const save=willing||!actualTarget?null:B.savingThrow(actualTarget,'con',dc,{magical:true,random});
   const feet=request.feet??20;
   if(!Number.isInteger(feet)||feet<1||feet>20)fail('DND_SCENE_TARGET');
   if(save?.success||n.lastSpell.events[0]?.blocked)p.spellcasting.concentration=null;
   else Object.assign(c,{expires:now+10,feet,targets:[targetId]});
   n.lastSpell.scene={kind:'levitate',lifted:!save?.success&&!n.lastSpell.events[0]?.blocked,save,feet};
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
 function cast(state,request,{random=Math.random,dm=false,chooseLegendary=null,chooseElven=null,choosePiercer=null,chooseFlamesDie=null,chooseLuck,allyFortune,opportunity=null,scene=false,arms=(typeof module==="object"&&module.exports?require("./fh-dnd-arms.js"):globalThis.FHDndArms)}={}){
  if(!B.validState(state)||!request||request.revision!==state.revision||typeof request.id!=='string'||!request.id||request.id.length>160||(state.spellActions||[]).includes(request.id))fail('DND_SPELL_STALE');
  const next=copy(state),actor=request.actorId==='player'?next.player:next.actors[request.actorId];if(!actor||!S.valid(actor)||actor.hp===0||actor.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c)))fail('DND_SPELL_UNAVAILABLE');
  if(next.creatureTurns?.surprised?.includes(request.actorId))fail('DND_SPELL_UNAVAILABLE');
  const grant=grants(actor).find(s=>s.id===request.spellId&&(!request.origin||s.origin===request.origin));if(!grant)fail('DND_SPELL_UNKNOWN');if(grant.origin==='feat:telepathic'&&grant.id==='detect-thoughts')fail('DND_SPELL_USE_TELEPATHIC');const spell=D.spells[grant.id],level=request.slotLevel??spell.level;
  if(sceneSpell(spell.id,grant.origin)&&!scene)fail('DND_SPELL_USE_SCENE');
  if(spell.id==='misty-step'&&['feat:fey-touched','feat:fey-teleportation'].includes(grant.origin))fail('DND_SPELL_DESTINATION');
  if(state.creatureTurns&&spell.casting_time==='1 bonus action'&&!B.bonusActionAvailable(state,request.actorId))fail('DND_BONUS_ACTION_UNAVAILABLE');
  // Interfaz de mesa: sólo el impacto del látigo. El DM decide si aplica el arrastre opcional.
  const whipAttack=request.whipAttack===true&&spell.id==='thorn-whip'&&!request.manual&&!request.ritual;
  if(request.whipAttack&&!whipAttack)fail('DND_SPELL_INVALID');
  const fireSpell=(spell.damage||[]).some(d=>d.type==='fire'),phlegethos=actor.features?.feats?.some(f=>f.id==='flames-phlegethos')===true;
  if(request.ignite===true&&(!fireSpell||!phlegethos||!next.creatureTurns&&!Number.isFinite(request.now)))fail('DND_FLAMES');
  let flamesRerolls=0;
  const onOne=d=>fireSpell&&d.type==='fire'&&phlegethos&&typeof chooseFlamesDie==='function'?info=>{
   if(chooseFlamesDie(info)!==true)return false;
   flamesRerolls++;return true;
  }:null;
  const reacts=opportunity!==null;
  if(reacts&&(!has(actor,'war-caster')||request.actorId!=='player'||request.manual||request.ritual||
   !state.creatureTurns?.active||!state.creatureTurns.order.includes('player')||state.creatureTurns.reactionsUsed?.includes('player')||
   state.creatureTurns.order[state.creatureTurns.at]!==opportunity.id||request.targets?.length!==1||request.targets[0]!==opportunity.id||
   next.actors[opportunity.id]?.mapParticipant?.relation!=='hostile'||opportunity.cover==='full'||
   opportunityRange(actor,spell.id)===null||!Number.isFinite(opportunity.distance)||opportunity.distance<0||
   opportunity.distance>opportunityRange(actor,spell.id)+1e-8))fail('DND_SPELL_OPPORTUNITY');
  const takesAttackAction=!reacts&&!request.ritual&&spell.casting_time==='1 action';
  if(takesAttackAction&&state.creatureTurns&&(!state.creatureTurns.active||state.creatureTurns.order[state.creatureTurns.at]!==request.actorId||
   state.creatureTurns.actionsUsed?.includes(request.actorId)))fail('DND_SPELL_UNAVAILABLE');
  if(!int(level,spell.level,9)||spell.level===0&&level!==0)fail('DND_SPELL_SLOT');
  const confirmation=request.components,focus=confirmation?.artisanTool;
  const fullHands=request.actorId==='player'&&arms?.somaticHandsFull(actor);
  if(focus&&(!confirmation.focusConfirmed||focus!==artisanFocus(actor,grant)||fullHands))fail('DND_SPELL_FOCUS');
  const material=needsMaterial(actor,grant,spell);
  if(!grant.ignoreComponents&&(!confirmation||spell.components.includes('V')&&confirmation.verbal!==true||
   spell.components.includes('S')&&(confirmation.somatic!==true||
    fullHands&&!has(actor,'war-caster')&&!(material&&confirmation.materialHand===true))||
   material&&!focus&&confirmation.material!==true||
   spell.materialGp>0&&confirmation.costlyMaterial!==true||spell.consumed&&confirmation.consumedMaterial!==true))fail('DND_SPELL_COMPONENTS');
  if(initiate(grant)&&(request.ritual||!initiateMethods(actor,grant).some(m=>m.level===level&&m.id===(level===0?'cantrip':request.innate?'free':'class:slot:'+level))))fail('DND_SPELL_SLOT');
  const tableReaction=initiate(grant)&&request.manual&&dm&&/^1 reaction/i.test(spell.casting_time);
  if(tableReaction&&(!next.creatureTurns?.active||!next.creatureTurns.order.includes(request.actorId)||
   next.creatureTurns.reactionsUsed?.includes(request.actorId)||request.triggerConfirmed!==true))fail('DND_SPELL_UNAVAILABLE');
  if(initiate(grant)&&next.creatureTurns&&!tableReaction&&!['1 action','1 bonus action'].includes(spell.casting_time))fail('DND_SPELL_UNAVAILABLE');
  if(request.ritual&&(!spell.ritual||!['wizard','cleric','druid','bard','artificer'].includes(actor.classId)&&!grant.ritualOnly&&!(actor.classId==='warlock'&&actor.features?.class?.choices?.pact==='chain'&&spell.id==='find-familiar')))fail('DND_SPELL_RITUAL');
  if(grant.ritualOnly&&!request.ritual||request.ritual&&(next.creatureTurns||level!==spell.level))fail('DND_SPELL_RITUAL');
  let resource=null;const atWill=grant.origin!=='class'&&grant.uses===null&&!grant.ritualOnly;
  if(atWill&&level!==spell.level)fail('DND_SPELL_SLOT');
  if(spell.level>0&&!request.ritual&&!atWill){if(request.innate){resource=C.balances(actor).find(b=>b.key===grant.resourceKey&&b.remaining>0);if(!resource||level!==spell.level)fail('DND_SPELL_SLOT');}else{if(grant.slotCasting===false||grant.classSlotsOnly&&actor.classId!==grant.classId)fail('DND_SPELL_SLOT');resource=C.balances(actor).find(b=>b.key==='class:slot:'+level&&b.remaining>0);if(!resource)fail('DND_SPELL_SLOT');}}
  const veil=spell.id==='invisibility'&&!request.manual&&!request.ritual,
   stride=spell.id==='longstrider'&&!request.manual&&!request.ritual,
   trace=spell.id==='pass-without-trace'&&!request.manual&&!request.ritual;
  if((stride||trace)&&!Number.isFinite(request.now))fail('DND_SPELL_TARGET');
  if(veil&&!Number.isFinite(request.now))fail('DND_SPELL_TARGET');
  const ids=request.targets;if(!Array.isArray(ids)||!ids.length||ids.length>50||new Set(ids).size!==ids.length)fail('DND_SPELL_TARGET');
  if(veil&&(ids.length>level-1||!ids.every(id=>id===request.actorId||request.touchConfirmed?.includes(id))))fail('DND_SPELL_TARGET');
  if(stride&&(ids.length>level||!ids.every(id=>id===request.actorId||request.touchConfirmed?.includes(id))))fail('DND_SPELL_TARGET');
  if(trace&&!ids.every(id=>id===request.actorId||request.nearConfirmed?.includes(id)))fail('DND_SPELL_TARGET');
  if(!veil&&!stride&&!trace&&!spell.area_of_effect&&!['mass-healing-word','mass-cure-wounds','magic-missile','eldritch-blast','scorching-ray'].includes(spell.id)&&ids.length!==1)fail('DND_SPELL_TARGET');
  if(grant.selfOnly&&(ids.length!==1||ids[0]!==request.actorId))fail('DND_SPELL_SELF_ONLY');
  const targets=ids.map(id=>id==='player'?next.player:next.actors[id]);if(targets.some(t=>!t||!B.validCombatant(t)&&!S.valid(t)))fail('DND_SPELL_TARGET');
  // Position, visibility, target type and costly inventory must be confirmed by the DM,
  // not inferred from absent sprites or unchecked client geometry.
  if(request.targetConfirmed!==true)fail('DND_SPELL_TARGET');
  if(request.manual&&!dm)fail('DND_SPELL_EFFECT_MANUAL');
  if(request.traitDecisions&&!dm)fail('DND_TRAIT_DM_REQUIRED');
  const diseaseCure=spell.id==='lesser-restoration'&&request.restore==='disease';const manual=request.manual===true||!automatic.has(spell.id)&&!diseaseCure&&!whipAttack||request.ritual||!['1 action','1 bonus action'].includes(spell.casting_time);if(manual&&(!dm||!Array.isArray(request.outcomes)||request.outcomes.length!==ids.length))fail('DND_SPELL_EFFECT_MANUAL');
  const mod=Math.floor((actor.abilities[grant.ability]-10)/2),dc=grant.dc||8+mod+Math.ceil(actor.level/4)+1,events=[];
  let rays=spell.id==='eldritch-blast'?1+[5,11,17].filter(n=>actor.level>=n).length:spell.id==='scorching-ray'?level+1:spell.id==='magic-missile'?level+2:1;
  if(!veil&&!stride&&!trace&&ids.length>rays&&!spell.area_of_effect&&!spell.heal_at_slot_level)fail('DND_SPELL_TARGET');
  const missileRoll=!manual&&spell.id==='magic-missile'?dice('1d4+1',mod,random):null;
  const areaRolls=!manual&&spell.area_of_effect?(spell.damage||[]).map(d=>dice(formula(d.damage_at_slot_level||d.damage_at_character_level,d.damage_at_slot_level?level:actor.level),mod,random,false,actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)?2:1,onOne(d))):null;
  for(let i=0;i<(manual?ids.length:Math.max(ids.length,rays));i++){
   const at=i%ids.length,target=targets[at],targetId=ids[at],packets=[],decision=request.traitDecisions?.[targetId]||{};if(!T.acceptsSpell(target,level,decision.acceptSpell===true)){events.push({targetId,blocked:true,damage:0,healing:0});continue;}let damage=0,healing=0,hit=true,critical=false,saved=false,roll=null,conditions=null,piercerRerolled=false,feintDie=0;
   if(spell.id==='heal'||diseaseCure){delete target.mucousCloud;if(spell.id==='heal'||!target.abolethDisease?.active||level>=6)delete target.abolethDisease;}
   if(diseaseCure){}
   else if(manual){const o=request.outcomes[at];if(!o||o.targetId!==targetId||!int(o.damage||0,0,100000)||!int(o.healing||0,0,100000)||o.damage&&o.healing||o.damage&&!['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'].includes(o.type))fail('DND_SPELL_INVALID');if(o.damage)packets.push({type:o.type,amount:o.damage});healing=o.healing||0;if(o.conditions){if(!Array.isArray(o.conditions)||!o.conditions.every(c=>['blinded','charmed','deafened','frightened','grappled','incapacitated','invisible','paralyzed','petrified','poisoned','prone','restrained','stunned','unconscious'].includes(c)))fail('DND_SPELL_INVALID');conditions=o.conditions;}}
   else if(spell.heal_at_slot_level){if(['undead','construct'].includes(target.creatureType))fail('DND_SPELL_TARGET');healing=T.mayHeal(target)?dice(formula(spell.heal_at_slot_level,level),mod,random)+(actor.features?.class?.subclassId==='life'?2+level:0):0;}
   else{
    const attack=attackRange(actor,spell.id);
    if(attack){
     const context=reacts?opportunity:request.mapAttack;
     if(context&&(context.id!==targetId||context.cover==='full'||Number.isFinite(attack.feet)&&
      (!Number.isFinite(context.distance)||context.distance<0||context.distance>attack.feet+1e-8)))fail('DND_SPELL_TARGET');
     roll=B.rollAttack(actor,target,{random,ability:grant.ability,chooseElven,chooseLuck,distanceFt:context?.distance,sourceSeen:context?.targetSeesCaster===true,unseenAttacker:B.hiddenFrom(actor,targetId),disadvantage:context?.attackCannotSee===true||attack.ranged&&context?.adjacentHostile===true&&!actor.features?.feats?.some(f=>f.id==='crossbow-expert')}).roll;
     critical=roll===20;
     const ac=S.effectiveArmorClass(target)+B.coverBonus(context?.cover,B.ignoresCover(actor,{ranged:attack.ranged,spell:true}));
     hit=roll===20||roll!==1&&roll+(grant.attackBonus??dc-8)>ac;
     if(actor.martialFeint?.targetId===targetId){feintDie=actor.martialFeint.face;delete actor.martialFeint;}

    }
    if(spell.dc){const save=B.savingThrow(target,spell.dc.dc_type.index,dc,{magical:true,legendaryResistance:decision.legendaryResistance===true,chooseLegendary:dm&&chooseLegendary?info=>chooseLegendary({...info,targetId}):null,sunlight:request.environment?.sunlight===true,random,
     chooseLuck:targetId==='player'?chooseLuck:undefined,
     allyFortune:(r,adv)=>allyFortune?.(next,targetId,r,adv,'salvación de aliado')||r});roll=save.roll;saved=save.success;}
    if(hit)for(const [j,d]of (spell.damage||[]).entries()){const expression=formula(d.damage_at_slot_level||d.damage_at_character_level,d.damage_at_slot_level?level:actor.level);
     const profile={damageType:d.type};let raw;
     if(d.type==='piercing'&&spell.attack_type&&actor.features?.feats?.some(f=>f.id==='piercer')){
      const {n,sides,flat}=diceSpec(expression,mod),rolled=Array.from({length:n},()=>B.rollDie(sides,random));
      if(n&&B.piercerCritical(actor,profile,critical))rolled.push(B.rollDie(sides,random));
      if(B.canRerollPiercer(actor,profile,next,request.actorId)){
       const at=B.choosePiercerDie(rolled,sides,choosePiercer);
       if(at!==null){rolled[at]=B.rollDie(sides,random);piercerRerolled=true;
        const t=next.creatureTurns;t.piercerUsed=[...(t.piercerUsed||[]),request.actorId];}
      }
      raw=Math.max(0,rolled.reduce((sum,face)=>sum+face,flat+(critical?n*sides:0)));
     }else raw=spell.id==='magic-missile'?missileRoll:areaRolls?areaRolls[j]:dice(expression,mod,random,critical,actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)?2:1,onOne(d));if(spell.dc)raw=Math.floor(raw*T.saveDamage(target,{ability:spell.dc.dc_type.index,halfOnSuccess:spell.dc.dc_success==='half',success:saved}));packets.push({type:d.type,amount:raw,rolledDice:true,ignoreResistance:actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)});}
   }
   if(hit&&spell.id==='eldritch-blast'&&!manual&&knowsInvocation(actor,'agonizing-blast')&&packets.length)
    packets[0].amount=Math.max(0,packets[0].amount+Math.floor((actor.abilities.cha-10)/2));
   if(hit&&feintDie&&packets.length)packets[0].amount+=feintDie+(critical?B.rollDie(6,random):0);
   let absorptionHealing=0,survival=null,damageBreakdown=[];if(packets.length){const resolved=B.resolveDamage(target,packets,{sourceActor:actor,critical,magical:true,spell:true,holyWater:request.holyWater===true,random,chooseLuck:targetId==='player'?chooseLuck:undefined});B.copyDamageResult(target,resolved);damage=resolved.damage;absorptionHealing=resolved.healing;survival=resolved.survival;damageBreakdown=resolved.damageBreakdown;}
   if(healing&&T.mayHeal(target))target.hp=Math.min(target.maxHp,target.hp+healing);else if(!T.mayHeal(target))healing=0;
   if(conditions?.some(c=>target.conditionImmunities?.includes(c)))fail('DND_SPELL_TARGET');if(conditions){target.conditions=[...new Set([...(target.conditions||[]),...conditions])];if(!B.dodgeEligible(target))delete target.dodging;}
   events.push({targetId,hit,critical,saved,roll,damage,healing,absorptionHealing,survival,damageBreakdown,...(hit&&!manual&&spell.id==='eldritch-blast'&&knowsInvocation(actor,'repelling-blast')?{repelling:true}:{}),...(piercerRerolled?{piercerRerolled:true}:{})});
  }
  if(attackRange(actor,spell.id)||spell.dc||events.some(e=>e.damage>0)||request.offensive===true&&dm)B.breakFade(actor);
  B.breakSpellVeil(actor);
  if(attackRange(actor,spell.id)||spell.components.includes('V')||spell.dc)B.reveal(actor);
  if(request.ritual&&actor.spellcasting)actor.spellcasting.concentration=null;
  if(request.ignite===true)B.lightFlames(next,request.actorId,request.now);
  if(resource){const spent=C.spend(actor,resource.key);Object.assign(actor,spent);}if(spell.concentration){actor.spellcasting=actor.spellcasting||{};actor.spellcasting.concentration={spellId:spell.id,targets:[...ids],duration:spell.duration,slotLevel:level,actionId:request.id,...((veil||trace)?{expires:request.now+60}:{})};}
  if(veil)for(const [i,target] of targets.entries())if(!events[i]?.blocked)target.spellVeil={owner:request.actorId,actionId:request.id};
  if(stride)for(const [i,target] of targets.entries())if(!events[i]?.blocked)target.longstride={expires:request.now+60};
  B.syncSpellVeil(next,request.now);
  if(reacts||tableReaction)next.creatureTurns.reactionsUsed=[...(next.creatureTurns.reactionsUsed||[]),request.actorId];
  if(next.creatureTurns&&takesAttackAction)next.creatureTurns.actionsUsed=[...(next.creatureTurns.actionsUsed||[]),request.actorId];
  if(next.creatureTurns&&spell.casting_time==='1 bonus action')next.creatureTurns.bonusActionsUsed=[...(next.creatureTurns.bonusActionsUsed||[]),request.actorId];
  next.revision++;next.actionSequence++;next.spellActions=[...(next.spellActions||[]),request.id].slice(-200);next.lastSpell={id:request.id,spellId:spell.id,events,manual,ritual:request.ritual===true,...(request.ritual?{ritualMinutes:10+(spell.casting_time==='1 action'?.1:(Number(/^(\d+)/.exec(spell.casting_time)?.[1])||0)*(spell.casting_time.includes('hour')?60:1))}:{}),castingTime:reacts||tableReaction?'reaction':spell.casting_time,
   ...(initiate(grant)?{origin:grant.origin,castResource:resource?.key||null}:{}),...(focus?{focusTool:focus}:{}),...(flamesRerolls?{flamesRerolls}:{}),...(request.ignite===true?{ignited:true}:{})};if(!B.validState(next))fail('DND_SPELL_INVALID');return next;
 }
 return Object.freeze({grants,sceneSpell,invocationSpell,knowsInvocation,gazeSubject,borrowSenses,transcribeWriting,invocationSight,invocationIllusion,examineIllusion,moveIllusion,expireInvocations,sceneEffects,propAt,recordSceneMagic,senseSceneMagic,castSceneMagic,liftInfo,shiftLift,senseBlocked,ritualBook,copyRitual,initiate,initiateMethods,artisanFocus,cast,dice,attackRange,opportunityRange,mitigate,automatic:id=>automatic.has(id)});
});
