/* Acciones mágicas 2014: transacción pura, recursos y resolución explícita del DM. */
(function(root,factory){const n=typeof module==='object'&&module.exports;if(n)require('./fh-dnd-extra-spell-data.js');const api=factory(n?require('./fh-dnd-content-2014.js'):root.FHDndContent2014,n?require('./fh-dnd-capacities.js'):root.FHDndCapacities,n?require('./fh-dnd-combat.js'):root.FHDndCombat,n?require('./fh-dnd-sheet.js'):root.FHDndSheet);if(n)module.exports=api;else root.FHDndSpellActions=api;})(globalThis,function(D,C,B,S){
 'use strict';const copy=v=>JSON.parse(JSON.stringify(v)),fail=c=>{throw Error(c);},int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 const aliases={'detect-evil-good':'detect-evil-and-good','protection-evil-good':'protection-from-evil-and-good','create-destroy-water':'create-or-destroy-water','tashas-hideous-laughter':'hideous-laughter'};
 const automatic=new Set(['fire-bolt','ray-of-frost','chill-touch','shocking-grasp','acid-splash','poison-spray','sacred-flame','thorn-whip','eldritch-blast','burning-hands','thunderwave','fireball','lightning-bolt','inflict-wounds','guiding-bolt','chromatic-orb','ice-knife','cure-wounds','healing-word','mass-healing-word','mass-cure-wounds','heal','scorching-ray','magic-missile','disintegrate']);
 // Spells with secondary effects or choices remain DM adjudicated until each is modelled.
 for(const id of ['chill-touch','shocking-grasp','thorn-whip','guiding-bolt','chromatic-orb','ice-knife','disintegrate','ray-of-frost'])automatic.delete(id);
 function grants(p){const out=[...(p.spellcasting?.spells||[]).map(s=>({...s,origin:'class',...(p.features?.class?.choices?.arcanum?.[s.spellLevel]===s.id?{resourceKey:'class:arcanum-'+s.spellLevel,slotCasting:false,uses:1}:{})}))];for(const [origin,ss]of [['race',p.features?.race?.spells],['background',p.features?.background?.spells],...(p.features?.feats||[]).map(f=>['feat:'+f.id,f.spells])])for(const s of ss||[])out.push({...s,id:aliases[s.id]||s.id,origin,resourceKey:origin+':'+s.id});if(p.classId==='wizard')for(const id of p.spellcasting?.spellbook||[])if(D.spells[id]?.ritual&&!out.some(s=>s.id===id))out.push({id,ability:'int',dc:p.spellcasting.dc,attackBonus:p.spellcasting.attackBonus,origin:'class',ritualOnly:true});
  for(const g of out)if(p.features?.class?.choices?.optionalFeatures?.includes('primal-awareness')&&['speak-with-animals','beast-sense','speak-with-plants','locate-creature','commune-with-nature'].includes(g.id)&&g.origin==='class'){g.resourceKey='class:primal-awareness-'+g.id;g.uses=1;}
  return out.filter(s=>Object.hasOwn(D.spells,s.id));}
 function dice(formula,mod,random,critical=false,minFace=1){const x=String(formula).replace(/\s/g,'').replace(/MOD/g,String(mod)).match(/^(?:(\d+)d(\d+))?([+-]?\d+)?$/);if(!x)fail('DND_SPELL_EFFECT_MANUAL');const n=+(x[1]||0)*(critical?2:1),sides=+x[2],flat=+(x[3]||0);if(n>100||n&&(!int(sides,2,100)))fail('DND_SPELL_INVALID');let sum=flat;for(let i=0;i<n;i++)sum+=Math.max(minFace,B.rollDie(sides,random));return Math.max(0,sum);}
 function formula(table,level){const keys=Object.keys(table||{}).map(Number).filter(n=>n<=level);if(!keys.length)fail('DND_SPELL_EFFECT_MANUAL');return table[Math.max(...keys)];}
 function mitigate(target,raw,type,options={}){return B.mitigateDamage(target,raw,type,{magical:true,spell:true,...options});}
 function cast(state,request,{random=Math.random,dm=false}={}){
  if(!B.validState(state)||!request||request.revision!==state.revision||typeof request.id!=='string'||!request.id||request.id.length>160||(state.spellActions||[]).includes(request.id))fail('DND_SPELL_STALE');
  const next=copy(state),actor=request.actorId==='player'?next.player:next.actors[request.actorId];if(!actor||!S.valid(actor)||actor.hp===0)fail('DND_SPELL_UNAVAILABLE');
  const grant=grants(actor).find(s=>s.id===request.spellId&&(!request.origin||s.origin===request.origin));if(!grant)fail('DND_SPELL_UNKNOWN');const spell=D.spells[grant.id],level=request.slotLevel??spell.level;
  if(!int(level,spell.level,9)||spell.level===0&&level!==0)fail('DND_SPELL_SLOT');
  const confirmation=request.components;if(!grant.ignoreComponents&&(!confirmation||spell.components.includes('V')&&confirmation.verbal!==true||spell.components.includes('S')&&confirmation.somatic!==true||(spell.components.includes('M')||actor.classId==='artificer'&&grant.origin==='class')&&!grant.ignoreMaterial&&confirmation.material!==true))fail('DND_SPELL_COMPONENTS');
  if(!grant.ignoreComponents&&(spell.materialGp>0&&confirmation?.costlyMaterial!==true||spell.consumed&&confirmation?.consumedMaterial!==true))fail('DND_SPELL_COMPONENTS');
  if(request.ritual&&(!spell.ritual||!['wizard','cleric','druid','bard','artificer'].includes(actor.classId)&&!grant.ritualOnly&&!(actor.classId==='warlock'&&actor.features?.class?.choices?.pact==='chain'&&spell.id==='find-familiar')))fail('DND_SPELL_RITUAL');
  if(grant.ritualOnly&&!request.ritual)fail('DND_SPELL_RITUAL');
  let resource=null;const atWill=grant.origin!=='class'&&grant.uses===null&&!grant.ritualOnly;
  if(atWill&&level!==spell.level)fail('DND_SPELL_SLOT');
  if(spell.level>0&&!request.ritual&&!atWill){if(request.innate){resource=C.balances(actor).find(b=>b.key===grant.resourceKey&&b.remaining>0);if(!resource||level!==spell.level)fail('DND_SPELL_SLOT');}else{if(grant.slotCasting===false||grant.classSlotsOnly&&actor.classId!==grant.classId)fail('DND_SPELL_SLOT');resource=C.balances(actor).find(b=>b.key==='class:slot:'+level&&b.remaining>0);if(!resource)fail('DND_SPELL_SLOT');}}
  const ids=request.targets;if(!Array.isArray(ids)||!ids.length||ids.length>50||new Set(ids).size!==ids.length)fail('DND_SPELL_TARGET');
  if(!spell.area_of_effect&&!['mass-healing-word','mass-cure-wounds','magic-missile','eldritch-blast','scorching-ray'].includes(spell.id)&&ids.length!==1)fail('DND_SPELL_TARGET');
  const targets=ids.map(id=>id==='player'?next.player:next.actors[id]);if(targets.some(t=>!t||!B.validCombatant(t)&&!S.valid(t)))fail('DND_SPELL_TARGET');
  // Position, visibility, target type and costly inventory must be confirmed by the DM,
  // not inferred from absent sprites or unchecked client geometry.
  if(request.targetConfirmed!==true)fail('DND_SPELL_TARGET');
  if(request.manual&&!dm)fail('DND_SPELL_EFFECT_MANUAL');
  const manual=request.manual===true||!automatic.has(spell.id)||request.ritual||!['1 action','1 bonus action'].includes(spell.casting_time);if(manual&&(!dm||!Array.isArray(request.outcomes)||request.outcomes.length!==ids.length))fail('DND_SPELL_EFFECT_MANUAL');
  const mod=Math.floor((actor.abilities[grant.ability]-10)/2),dc=grant.dc||8+mod+Math.ceil(actor.level/4)+1,events=[];
  let rays=spell.id==='eldritch-blast'?1+[5,11,17].filter(n=>actor.level>=n).length:spell.id==='scorching-ray'?level+1:spell.id==='magic-missile'?level+2:1;
  if(ids.length>rays&&!spell.area_of_effect&&!spell.heal_at_slot_level)fail('DND_SPELL_TARGET');
  const missileRoll=spell.id==='magic-missile'?dice('1d4+1',mod,random):null;
  const areaRolls=!manual&&spell.area_of_effect?(spell.damage||[]).map(d=>dice(formula(d.damage_at_slot_level||d.damage_at_character_level,d.damage_at_slot_level?level:actor.level),mod,random,false,actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)?2:1)):null;
  for(let i=0;i<Math.max(ids.length,rays);i++){
   const at=i%ids.length,target=targets[at],targetId=ids[at];let damage=0,healing=0,hit=true,critical=false,saved=false,roll=null,conditions=null;
   if(manual){const o=request.outcomes[at];if(!o||o.targetId!==targetId||!int(o.damage||0,0,100000)||!int(o.healing||0,0,100000)||o.damage&&o.healing||o.damage&&!['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'].includes(o.type))fail('DND_SPELL_INVALID');damage=o.damage?mitigate(target,o.damage,o.type):0;healing=o.healing||0;if(o.conditions){if(!Array.isArray(o.conditions)||!o.conditions.every(c=>['blinded','charmed','deafened','frightened','grappled','incapacitated','invisible','paralyzed','petrified','poisoned','prone','restrained','stunned','unconscious'].includes(c)))fail('DND_SPELL_INVALID');conditions=o.conditions;}}
   else if(spell.heal_at_slot_level){if(['undead','construct'].includes(target.creatureType))fail('DND_SPELL_TARGET');healing=dice(formula(spell.heal_at_slot_level,level),mod,random)+(actor.features?.class?.subclassId==='life'?2+level:0);}
   else{
    if(spell.attack_type||spell.id==='scorching-ray'){roll=B.rollDie(20,random);critical=roll===20;hit=roll===20||roll!==1&&roll+(grant.attackBonus??dc-8)>target.armorClass;}
    if(spell.dc){const ability=spell.dc.dc_type.index,bonus=S.valid(target)?S.bonus(target,'save',ability):target.saveBonuses?.[ability]??Math.floor((target.abilities[ability]-10)/2);roll=B.rollDie(20,random);saved=roll+bonus>=dc;}
    if(hit)for(const [j,d]of (spell.damage||[]).entries()){let raw=spell.id==='magic-missile'?missileRoll:areaRolls?areaRolls[j]:dice(formula(d.damage_at_slot_level||d.damage_at_character_level,d.damage_at_slot_level?level:actor.level),mod,random,critical,actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)?2:1);if(saved)raw=spell.dc.dc_success==='half'?Math.floor(raw/2):0;damage+=mitigate(target,raw,d.type,{ignoreResistance:actor.features?.feats?.some(f=>f.id==='elemental-adept'&&f.element===d.type)});}
   }
   if(damage){const pools=B.absorbDamage(target,damage);target.hp=pools.hp;target.temporaryHp=pools.temporaryHp;if(target.spellcasting?.concentration){const concentrationDc=Math.max(10,Math.floor(damage/2)),bonus=S.valid(target)?S.bonus(target,'save','con'):Math.floor((target.abilities.con-10)/2);if(target.hp===0||B.rollDie(20,random)+bonus<concentrationDc)target.spellcasting.concentration=null;}}
   if(healing)target.hp=Math.min(target.maxHp,target.hp+healing);if(conditions?.some(c=>target.conditionImmunities?.includes(c)))fail('DND_SPELL_TARGET');if(conditions)target.conditions=[...new Set([...(target.conditions||[]),...conditions])];
   events.push({targetId,hit,critical,saved,roll,damage,healing});
  }
  if(resource){const spent=C.spend(actor,resource.key);Object.assign(actor,spent);}if(spell.concentration){actor.spellcasting=actor.spellcasting||{};actor.spellcasting.concentration={spellId:spell.id,targets:[...ids],duration:spell.duration,actionId:request.id};}
  next.revision++;next.actionSequence++;next.spellActions=[...(next.spellActions||[]),request.id].slice(-200);next.lastSpell={id:request.id,spellId:spell.id,events,manual,ritual:request.ritual===true,castingTime:spell.casting_time};if(!B.validState(next))fail('DND_SPELL_INVALID');return next;
 }
 return Object.freeze({grants,cast,dice,mitigate,automatic:id=>automatic.has(id)});
});
