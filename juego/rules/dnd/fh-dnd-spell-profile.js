/* Perfil matemático compartido por ejecución, validación y presentación. */
(function(root,factory){const n=typeof module==='object'&&module.exports,api=factory(n?require('./fh-dnd-spell-scaling-data.js'):root.FHDndContent2014);if(n)module.exports=api;else root.FHDndSpellProfile=api;})(globalThis,function(D){
 'use strict';const fail=code=>{throw Error(code);},integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 function threshold(table,value){const keys=Object.keys(table||{}).map(Number).filter(k=>Number.isFinite(k)&&k<=value);return keys.length?table[Math.max(...keys)]:null;}
 function scalar(rule,{slotLevel,characterLevel,baseLevel}){
  if(Number.isFinite(rule))return rule;
  if(!rule)return null;
  const selected=rule.bySlot?threshold(rule.bySlot,slotLevel):rule.byCharacterLevel?threshold(rule.byCharacterLevel,characterLevel):null;
  return selected??(Number.isFinite(rule.base)?rule.base+(rule.perSlot||0)*Math.max(0,slotLevel-(rule.baseLevel??baseLevel)):null);
 }
 function parseDice(expression,modifier=0){
  const source=String(expression).replace(/\s/g,'').replace(/MOD/g,String(modifier)).replace(/\+-/g,'-').replace(/--/g,'+');
  if(!source||!/^[+\-\dd]+$/.test(source))fail('DND_SPELL_DICE');
  const pieces=source.match(/[+-]?[^+-]+/g)||[],terms=[];let flat=0;
  if(pieces.join('')!==source)fail('DND_SPELL_DICE');
  for(const piece of pieces){const die=/^\+?(\d+)d(\d+)$/.exec(piece);if(die){const count=Number(die[1]),sides=Number(die[2]);if(!integer(count,1,100)||!integer(sides,2,100))fail('DND_SPELL_DICE');terms.push({count,sides});}else if(/^[+-]?\d+$/.test(piece))flat+=Number(piece);else fail('DND_SPELL_DICE');}
  if(!Number.isSafeInteger(flat)||Math.abs(flat)>100000||terms.reduce((n,t)=>n+t.count,0)>100)fail('DND_SPELL_DICE');
  return {terms,flat,min:Math.max(0,flat+terms.reduce((n,t)=>n+t.count,0)),max:Math.max(0,flat+terms.reduce((n,t)=>n+t.count*t.sides,0))};
 }
 function scaledFormula(rule,context){
  const base=String(rule.base),step=rule.perSlot?Math.max(0,context.slotLevel-(rule.baseLevel??context.baseLevel)):rule.characterLevels?rule.characterLevels.filter(level=>context.characterLevel>=level).length:0;
  const baseSpec=parseDice(base,context.modifier);
  const increment=rule.perSlot??rule.perCharacterStep;
  if(!increment||!step)return base;
  const extra=parseDice(increment,0),terms=new Map();
  for(const {count,sides}of baseSpec.terms)terms.set(sides,(terms.get(sides)||0)+count);
  for(const {count,sides}of extra.terms)terms.set(sides,(terms.get(sides)||0)+count*step);
  const flat=baseSpec.flat+extra.flat*step;
  const result=[...terms].map(([sides,count])=>count+'d'+sides).join('+');
  return result?(result+(flat>0?'+'+flat:flat<0?String(flat):'')):String(flat);
 }
 function rollDice(spec,rollTerm){
  if(!spec||spec.known===false||!Array.isArray(spec.terms))fail('DND_SPELL_DICE');
  return Math.max(0,spec.flat+spec.terms.reduce((sum,term)=>sum+rollTerm(term),0));
 }
 function damagePart(part,context){
  const formula=part.dice_scaling?scaledFormula(part.dice_scaling,context):part.formula??threshold(part.damage_at_slot_level,context.slotLevel)??threshold(part.damage_at_character_level,context.characterLevel);
  if(formula===null||formula===undefined)return {type:part.type,known:false};
  try{
   const base={type:part.type,known:true,formula,...parseDice(formula,context.modifier)};
   if(part.variants?.length){
    base.variants=part.variants.map(({when,...variant})=>{
     if(!Object.hasOwn(targetPredicates,when))fail('DND_SPELL_DAMAGE_VARIANT');
     const resolved=damagePart({...variant,type:part.type},context);
     if(!resolved.known)fail('DND_SPELL_DAMAGE_VARIANT');
     return {...resolved,when};
    });
   }
   return base;
  }catch{return {type:part.type,known:false,formula};}
 }
 const targetPredicates=Object.freeze({wounded:target=>Number.isFinite(target?.hp)&&Number.isFinite(target?.maxHp)&&target.hp<target.maxHp});
 function damageForTarget(part,target){
  const variant=part.variants?.find(v=>targetPredicates[v.when]?.(target));
  return variant?{...variant,type:part.type}:part;
 }
 function damageBounds(part){
  const alternatives=[part,...(part.variants||[])];
  return {min:Math.min(...alternatives.map(p=>p.min)),max:Math.max(...alternatives.map(p=>p.max))};
 }
 function duration(spell,slotLevel,metamagic=null){
  let minutes=null,permanent=false,concentration=spell.concentration===true;
  const raw=String(spell.duration||'').trim(),m=/^(?:Up to )?(\d+)\s+(round|minute|hour|day|week|year)s?$/i.exec(raw);
  if(m)minutes=Number(m[1])*({round:.1,minute:1,hour:60,day:1440,week:10080,year:525600}[m[2].toLowerCase()]);
  else if(/^instantaneous$/i.test(raw))minutes=0;
  else if(/^(?:Until dispelled|Hasta que sea disipado)$/i.test(raw))permanent=true;
  if(spell.duration_scaling)minutes=spell.duration_scaling.baseMinutes+(spell.duration_scaling.perSlotMinutes||0)*Math.max(0,slotLevel-spell.level);
  const step=threshold(spell.duration_at_slot_level,slotLevel);
  if(step){if(Object.hasOwn(step,'minutes'))minutes=step.minutes;if(Object.hasOwn(step,'concentration'))concentration=step.concentration;if(step.permanent){permanent=true;minutes=null;}}
  if(metamagic==='extended'&&minutes>=1)minutes=Math.max(minutes,Math.min(1440,minutes*2));
  return {minutes,permanent,concentration,kind:permanent?'permanent':minutes===0?'instant':minutes===null?'special':'timed'};
 }
 const invocationIds=actor=>new Set([...(actor.features?.class?.choices?.invocations||[]),...(actor.features?.feats||[]).map(f=>f.invocation).filter(Boolean)]);
 function range(spell,actor,{metamagic,rangeModifiers=[],slotLevel=spell.level}={}){
  const raw=String(spell.range||'').trim(),r=/^(\d+(?:\.\d+)?)\s*(feet?|miles?)$/i.exec(raw);
  const kind=raw==='Self'?'self':raw==='Touch'?'touch':r?'feet':/^Sight$/i.test(raw)?'sight':'special';
  let feet=kind==='self'?0:kind==='touch'?5:r?Number(r[1])*(r[2].toLowerCase().startsWith('mile')?5280:1):null;
  if(spell.range_scaling&&kind==='feet')feet=scalar(spell.range_scaling,{slotLevel,baseLevel:spell.level,characterLevel:actor?.level??1});
  if(kind==='self'||feet===null||spell.fixed_effect_range)return {kind,feet};
  const sources=invocationIds(actor),modifiers=[...(spell.range_features||[]).filter(m=>sources.has(m.source)),...(actor.spellcasting?.rangeModifiers||[]),...rangeModifiers];
  for(const m of modifiers.filter(m=>m.operation==='set')){if(!Number.isFinite(m.feet)||m.feet<0)fail('DND_SPELL_RANGE_MODIFIER');feet=m.feet;}
  for(const m of modifiers.filter(m=>m.operation==='add')){if(!Number.isFinite(m.feet))fail('DND_SPELL_RANGE_MODIFIER');feet+=m.feet;}
  for(const m of modifiers.filter(m=>m.operation==='multiply')){if(!Number.isFinite(m.factor)||m.factor<=0)fail('DND_SPELL_RANGE_MODIFIER');feet*=m.factor;}
  if(kind==='touch'&&metamagic==='distant')feet=30;
  else if(kind!=='touch'){
   if(actor.features?.feats?.some(f=>f.id==='spell-sniper')&&spell.attack_type)feet*=2;
   if(metamagic==='distant')feet*=2;
  }
  if(!Number.isFinite(feet)||feet<0)fail('DND_SPELL_RANGE_MODIFIER');return {kind,feet};
 }
 function resolve(actor,id,{slotLevel,metamagic=null,ability,modifier=null,rangeModifiers=[],areaModifiers=[],effectChoice=null}={}){
  const spell=typeof id==='string'?D.spells[id]:id;if(!spell)fail('DND_SPELL_UNKNOWN');
  const level=slotLevel??spell.level,characterLevel=actor?.level??1;if(!integer(level,spell.level,9)||spell.level===0&&level!==0)fail('DND_SPELL_SLOT');
  const mod=modifier??(ability&&Number.isFinite(actor.abilities?.[ability])?Math.floor((actor.abilities[ability]-10)/2):0),context={slotLevel:level,characterLevel,baseLevel:spell.level,modifier:mod};
  const count=scalar(spell.projectiles?.count??1,context);if(!integer(count,1,100))fail('DND_SPELL_PROJECTILES');
  const rawDamage=spell.projectiles?.damage||spell.damage||[],scaleChoice=effectChoice??rawDamage.find(p=>p.scaleChoice)?.type;
  const damage=rawDamage.map(part=>damagePart(part,part.scaleChoice&&part.type!==scaleChoice?{...context,slotLevel:spell.level}:context));
  const healingFormula=spell.healing_scaling?scaledFormula(spell.healing_scaling,context):threshold(spell.heal_at_slot_level,level);let healing=null;if(healingFormula!==null){try{healing={known:true,formula:healingFormula,...parseDice(healingFormula,mod)};}catch{healing={known:false};}}
  const hpPool=spell.hp_pool_scaling?parseDice(scaledFormula(spell.hp_pool_scaling,context),mod):null;
  const temporaryHp=spell.temporary_hp_scaling&&(!spell.temporary_hp_choice||effectChoice===spell.temporary_hp_choice)?parseDice(scaledFormula(spell.temporary_hp_scaling,context),mod):null;
  const maxHpBoost=spell.max_hp_scaling?scalar(spell.max_hp_scaling,context):null,maxHpDice=spell.max_hp_dice?parseDice(spell.max_hp_dice,mod):null;
  let area=null;
  if(spell.area_of_effect){const def=spell.area_of_effect;area={shape:def.type,sizeFt:scalar(def.size_scaling??def.size,context),widthFt:scalar(def.width??(def.type==='line'?5:def.size),context),heightFt:scalar(def.height??(['line','cube'].includes(def.type)?(def.type==='line'?5:def.size):null),context),anchor:spell.area_anchor??'origin'};
   for(const m of areaModifiers){if(!Number.isFinite(m.feet)||!['sizeFt','widthFt','heightFt'].includes(m.dimension))fail('DND_SPELL_AREA_MODIFIER');area[m.dimension]=(area[m.dimension]||0)+m.feet;}
  }
  const transform=spell.transform?{...spell.transform,count:scalar(spell.transform.count,context)}:null;
  const summon=spell.summoning,summoning=summon?{...summon,groups:summon.groups?.filter(g=>!g.minSlot||g.minSlot<=level).map(g=>({...g,count:scalar(g.count,context)*(scalar(summon.multiplier,context)??1)})),spiritForms:summon.spiritForms?Object.fromEntries(Object.entries(summon.spiritForms).map(([id,f])=>[id,{armorClass:scalar(f.armorClass,context),hp:scalar(f.hp,context),attacks:Math.floor(level/2),attack:{...f.attack,formula:f.attack.dice+'+'+scalar(f.attack.flat,context)}}])):null,count:scalar(summon.count,context),maxCr:scalar(summon.maxCr,context),renew:scalar(summon.renew,context)}:null;
  const zone=spell.zone_charges?{charges:Math.max(spell.zone_charges.min??1,scalar(spell.zone_charges,context)+(spell.zone_charges.addModifier?mod:0))}:null;
  const utility=spell.utility?{...spell.utility,quantities:Object.fromEntries(Object.entries(spell.utility.quantities||{}).map(([key,rule])=>[key,scalar(rule,context)])),...(spell.utility.areaFt?{areaFt:scalar(spell.utility.areaFt,context)}:{})}:null;
  const targeting={kind:spell.targeting?.kind??(area?'area':String(spell.range).trim()==='Self'?'self':'creature'),max:scalar(spell.targeting?.count??(area?501:spell.projectiles?count:1),context),...(spell.targeting||{})};
  delete targeting.count;
  if(metamagic==='twinned')targeting.max=2;
  return {spellId:spell.id,slotLevel:level,characterLevel,modifier:mod,damage,...(summoning?{summoning}:{}),...(transform?{transform}:{}),...(utility?{utility}:{}),...(zone?{zone}:{}),...(spell.spell_orbs?{orbs:{count:scalar(spell.spell_orbs.charges,context)}}:{}),damageRecipient:spell.damage_recipient??'target',hpPool,healing,temporaryHp,maxHpBoost,...(maxHpDice?{maxHpDice}:{}),duration:duration(spell,level,metamagic),range:range(spell,actor,{metamagic,rangeModifiers,slotLevel:level}),area,...(spell.area_selection?{areaSelection:{...spell.area_selection}}:{}),targeting,attackType:spell.attack_type||null,effects:spell.on_impact||[],
   projectiles:{count,individual:!!spell.projectiles,sharedDamageRoll:spell.projectiles?.sharedDamageRoll===true,blockedBy:spell.projectiles?.blockedBy||[]},
   damageTotal:damage.every(p=>p.known)?{min:damage.reduce((n,p)=>n+damageBounds(p).min,0)*count,max:damage.reduce((n,p)=>n+damageBounds(p).max,0)*count}:null};
 }
 function connectionHealing(actor,id,options={}){const spell=D.spells[id],rule=spell?.connection?.heal;if(!rule)fail('DND_SPELL_FOLLOWUP');return resolve(actor,{...spell,healing_scaling:{base:rule.formula}},options).healing;}
 function followup(actor,id,options={}){
  const spell=D.spells[id],action=spell?.followup??spell?.spell_orbs?.action;if(!action)fail('DND_SPELL_FOLLOWUP');
  return resolve(actor,{...spell,...action,range:action.range??'Self',duration:'Instantaneous',concentration:false,on_impact:[]},options);
 }
 function allocation(profile,groups){
  if(!Array.isArray(groups)||!groups.length||groups.length>100)fail('DND_SPELL_ALLOCATION');const shots=[];
  for(const g of groups){if(!g||typeof g.targetId!=='string'||!g.targetId||!integer(g.count,1,profile.projectiles.count))fail('DND_SPELL_ALLOCATION');for(let i=0;i<g.count;i++)shots.push(g.targetId);}
  if(shots.length!==profile.projectiles.count)fail('DND_SPELL_ALLOCATION');return shots;
 }
 function increase(actor,id,options={}){
  const current=resolve(actor,id,options);if(current.slotLevel===0||current.slotLevel===9)return null;
  const next=resolve(actor,id,{...options,slotLevel:current.slotLevel+1});if(!current.damageTotal||!next.damageTotal)return null;
  const min=next.damageTotal.min-current.damageTotal.min,max=next.damageTotal.max-current.damageTotal.max;
  return min>=0&&max>=min&&max>0?{min,max}:null;
 }
 return Object.freeze({followup,connectionHealing,threshold,scalar,parseDice,scaledFormula,rollDice,damageForTarget,damageBounds,range,duration,resolve,allocation,increase});
});
