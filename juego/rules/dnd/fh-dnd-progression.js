/* Progresión monoclase 2014: reconstrucción verificable, sin inventario gratuito al subir. */
(function(root,factory){const n=typeof module==='object'&&module.exports;const api=factory(n?require('./fh-dnd-rules.js'):root.FHDndRules,n?require('./fh-dnd-sheet.js'):root.FHDndSheet,n?require('./fh-dnd-races.js'):root.FHDndRaces,n?require('./fh-dnd-feats.js'):root.FHDndFeats,n?require('./fh-dnd-content-2014.js'):root.FHDndContent2014,n?require('./fh-dnd-subclasses.js'):root.FHDndSubclasses,n?require('./fh-dnd-capacities.js'):root.FHDndCapacities);if(n)module.exports=api;else root.FHDndProgression=api;})(globalThis,function(R,S,A,F,D,Sub,C){
 'use strict';const fail=c=>{throw Error(c);},copy=v=>JSON.parse(JSON.stringify(v)),own=(m,k)=>Object.hasOwn(m,k)?m[k]:null;
 const artis=['alchemists','brewers','calligraphers','carpenters','cartographers','cobblers','cooks','glassblowers','jewelers','leatherworkers','masons','painters','potters','smiths','tinkers','weavers','woodcarvers'];
 const instruments=['bagpipes','drum','dulcimer','flute','lute','lyre','horn','pan-flute','shawm','viol'];
 const optionalFeatures={"primal-knowledge":{"classId":"barbarian","level":3,"source":"tasha","pdfPage":26,"replaces":[]},"instinctive-pounce":{"classId":"barbarian","level":7,"source":"tasha","pdfPage":26,"replaces":[]},"magical-inspiration":{"classId":"bard","level":2,"source":"tasha","pdfPage":30,"replaces":[]},"bardic-versatility":{"classId":"bard","level":4,"source":"tasha","pdfPage":30,"replaces":[]},"eldritch-versatility":{"classId":"warlock","level":4,"source":"tasha","pdfPage":33,"replaces":[]},"harness-divine-power-cleric":{"classId":"cleric","level":2,"source":"tasha","pdfPage":38,"replaces":[]},"cantrip-versatility-cleric":{"classId":"cleric","level":4,"source":"tasha","pdfPage":38,"replaces":[]},"blessed-strikes":{"classId":"cleric","level":8,"source":"tasha","pdfPage":38,"replaces":["divine-strike","potent-spellcasting"]},"wild-companion":{"classId":"druid","level":2,"source":"tasha","pdfPage":43,"replaces":[]},"cantrip-versatility-druid":{"classId":"druid","level":4,"source":"tasha","pdfPage":43,"replaces":[]},"deft-explorer":{"classId":"ranger","level":1,"source":"tasha","pdfPage":48,"replaces":["natural-explorer"]},"favored-foe":{"classId":"ranger","level":1,"source":"tasha","pdfPage":48,"replaces":["favored-enemy"]},"ranger-focus":{"classId":"ranger","level":2,"source":"tasha","pdfPage":49,"replaces":[]},"primal-awareness":{"classId":"ranger","level":3,"source":"tasha","pdfPage":49,"replaces":["primeval-awareness"]},"martial-versatility-ranger":{"classId":"ranger","level":4,"source":"tasha","pdfPage":49,"replaces":[]},"natures-veil":{"classId":"ranger","level":10,"source":"tasha","pdfPage":49,"replaces":["hide-in-plain-sight"]},"primal-companion":{"classId":"ranger","level":3,"source":"tasha","pdfPage":52,"replaces":["rangers-companion"]},"martial-versatility-fighter":{"classId":"fighter","level":4,"source":"tasha","pdfPage":55,"replaces":[]},"sorcerous-versatility":{"classId":"sorcerer","level":4,"source":"tasha","pdfPage":62,"replaces":[]},"magical-guidance":{"classId":"sorcerer","level":5,"source":"tasha","pdfPage":62,"replaces":[]},"cantrip-formulas":{"classId":"wizard","level":3,"source":"tasha","pdfPage":66,"replaces":[]},"dedicated-weapon":{"classId":"monk","level":2,"source":"tasha","pdfPage":69,"replaces":[]},"ki-fueled-attack":{"classId":"monk","level":3,"source":"tasha","pdfPage":69,"replaces":[]},"quickened-healing":{"classId":"monk","level":4,"source":"tasha","pdfPage":70,"replaces":[]},"focused-aim":{"classId":"monk","level":5,"source":"tasha","pdfPage":70,"replaces":[]},"harness-divine-power-paladin":{"classId":"paladin","level":3,"source":"tasha","pdfPage":74,"replaces":[]},"martial-versatility-paladin":{"classId":"paladin","level":4,"source":"tasha","pdfPage":74,"replaces":[]},"steady-aim":{"classId":"rogue","level":3,"source":"tasha","pdfPage":77,"replaces":[]}};
 function optionalOptions(classId,l){return Object.entries(optionalFeatures).filter(([,d])=>d.classId===classId&&d.level<=l).map(([id,d])=>({id,...d}));}
 const castAbility={artificer:'int',bard:'cha',cleric:'wis',druid:'wis',paladin:'cha',ranger:'wis',sorcerer:'cha',warlock:'cha',wizard:'int'};
 const aliases={'detect-evil-good':'detect-evil-and-good','detect-poison-disease':'detect-poison-and-disease','protection-evil-good':'protection-from-evil-and-good','purify-food-drink':'purify-food-and-drink','create-destroy-water':'create-or-destroy-water','tashas-hideous-laughter':'hideous-laughter'};
 const canonical=id=>aliases[id]||id;
 function initial(){return {level:1,subclassId:'',hpMethod:'fixed',hpRolls:[],advancements:{},choices:{tools:[],style:'',expertise:[],cantrips:[],spells:[],prepared:[],spellbook:[],arcanum:{},optionalFeatures:[],optionalSkills:[],optionalLanguages:[],optionalExpertise:'',metamagic:[],pact:'',invocations:[],tome:[],secrets:[]}};}
 function level(input){return input.progression?.level||1;}
 function row(classId,l){if(!Number.isSafeInteger(l)||l<1||l>20||!R.classes[classId])fail('DND_PROGRESSION_INVALID');if(classId==='warlock'){
   const base=D.levels.warlock[l],invocations=([0,2,2,2,3,3,4,4,5,5,5,6,6,6,7,7,7,8,8,8])[l-1];
   return {...base,specific:{...base.specific,invocations_known:invocations}};
  }
  if(classId!=='artificer')return D.levels[classId][l];const base=D.levels.wizard[Math.ceil(l/2)];return {level:l,features:['magical-tinkering','artificer-spellcasting',...(l>=2?['infuse-item']:[]),...(l>=7?['flash-of-genius']:[])],casting:{...base.casting,cantrips_known:l>=14?4:l>=10?3:2},specific:{infusions_known:l<2?0:4+2*Math.floor((l-2)/4),infused_items:l<2?0:2+Math.floor((l-2)/4)}};}
 function asiLevels(classId,l){return (classId==='fighter'?[4,6,8,12,14,16,19]:classId==='rogue'?[4,8,10,12,16,19]:[4,8,12,16,19]).filter(n=>n<=l);}
 function subclass(input,validate=false){if(!input.progression)return null;const l=level(input),minimum=Sub.tiers[input.classId]?.[0];const id=input.progression.subclassId;if(!id){if(validate&&l>=minimum)fail('DND_SUBCLASS_REQUIRED');return null;}const sub=own(Sub.catalog,id);if(!sub||sub.classId!==input.classId||sub.minLevel>l){if(validate)fail('DND_SUBCLASS_REQUIRED');return null;}return sub;}
 function toolSlots(classId){return classId==='artificer'?[artis]:classId==='bard'?[instruments,instruments,instruments]:classId==='monk'?[[...artis,...instruments]]:[];}
 function baseTools(input,validate=false){if(!input.progression)return [];const fixed=input.classId==='artificer'?['thieves','tinkers']:input.classId==='rogue'?['thieves']:input.classId==='druid'?['herbalism']:[],selected=input.progression.choices?.tools||[],slots=toolSlots(input.classId);
  if(validate&&(selected.length!==slots.length||new Set(selected).size!==selected.length||!selected.every((id,i)=>slots[i].includes(id)&&!fixed.includes(id))))fail('DND_CLASS_CHOICES');return [...fixed,...selected.filter((id,i)=>slots[i]?.includes(id))];}
 function training(input,at=level(input)){const sub=subclass(input);return sub&&sub.minLevel<=at?sub.armor||[]:[];}
 function kenseiOptions(index){
  const K=typeof module==='object'&&module.exports?require('./fh-dnd-starting-equipment.js'):globalThis.FHDndStartingEquipment;
  return Object.entries(K.weapons).filter(([id,w])=>!w.noDamage&&(!w.heavy||id==='longbow')&&(index>1||((w.range>10||w.ranged===true)===(index===1)))).map(([id])=>id);
 }
 function kenseiCount(at){return at<3?0:2+[6,11,17].filter(n=>at>=n).length;}
 function kenseiWeapons(input,at=level(input),validate=false){
  if(subclass(input)?.id!=='kensei')return [];
  const all=input.progression?.choices?.kenseiWeapons||[],count=kenseiCount(at),list=all.slice(0,count);
  if(validate&&all.length&&(all.length!==count||new Set(list).size!==list.length||list.some((id,i)=>!kenseiOptions(i).includes(id))))fail('DND_CLASS_CHOICES');
  return list.filter((id,i)=>kenseiOptions(i).includes(id));
 }
 function subclassWeapons(input,at=level(input)){
  const sub=subclass(input);if(!sub||sub.minLevel>at)return [];
  const K=typeof module==='object'&&module.exports?require('./fh-dnd-starting-equipment.js'):globalThis.FHDndStartingEquipment;
  return sub.id==='kensei'?kenseiWeapons(input,at):sub.martial||['valor','battle-smith'].includes(sub.id)?K.groups.martial:sub.id==='swords'?['scimitar']:[];
 }
 function featContext(input,race,at=1,{scores={},priorFeats=[],backgroundSpells=[],armor=training(input,at)}={}){
  const sub=subclass(input),active=sub?.minLevel<=at?sub:null,choices=input.progression?.choices||{};
  // Las mecánicas de dotes PHB dicen poder lanzar un conjuro; Adepto sobrenatural y metamagia
  // conservan por separado el requisito de un rasgo de Lanzamiento de Conjuros o Magia del Pacto.
  return {race,classId:input.classId,level:at,scores,armor,priorFeats,backgroundSpells,
   trainedWeapons:subclassWeapons(input,at),hasSpellcasting:['eldritch-knight','arcane-trickster'].includes(active?.id),
   invocationChoices:{...choices,subclassId:active?.id}};
 }
 function previewFeatContext(input,race,at,{scoresAt=()=>input.abilities||{},backgroundSpells=[]}={}){
  const priorFeats=[];
  const project=(selection,n)=>{
   const def=selection&&own(F.catalog,selection.id);
   if(!def||priorFeats.some(f=>f.id===selection.id&&!def.repeatable))return;
   // Sólo se proyectan concesiones validables; el guardado real vuelve a validar toda la ficha.
   if(!F.prereqGrant(def))return;
   try{priorFeats.push(F.resolve(selection,featContext(input,race,n,{scores:scoresAt(n),priorFeats,backgroundSpells})));}catch{/* Selección incompleta. */}
  };
  if(at>1)for(const selection of (input.featSelections||[]).slice(0,race?.featSlots||0))project(selection,1);
  for(const n of asiLevels(input.classId,Math.min(at-1,level(input)))){
   const item=input.progression?.advancements?.[n];if(item?.kind==='feat')project(item.feat,n);
  }
  return featContext(input,race,at,{scores:scoresAt(at),priorFeats,backgroundSpells,
   armor:[...training(input,at),...equipmentGrants(input,race,at-1).armor]});
 }
 // Proyecta solo opciones de equipo; apply verifica de nuevo todas las decisiones de progresión.
 function equipmentGrants(input,race,at=level(input)){
  const armor=[],weapons=[];if(!race)return {armor,weapons};
  const grant=(selection,n)=>{
   const def=selection&&own(F.catalog,selection.id);
   if(!def?.armor&&!def?.weaponCount)return;
   try{
    const f=F.resolve(selection,{race,classId:input.classId,level:n,scores:input.abilities||{},armor:[...training(input,n),...armor]});
    if(f.armor)armor.push(...f.armor);
    if(f.weapons)weapons.push(...f.weapons);
   }catch{/* Una selección incompleta no habilita equipos. */}
  };
  for(const selection of (input.featSelections||[]).slice(0,race.featSlots||0))grant(selection,1);
  for(const n of asiLevels(input.classId,Math.min(at,level(input)))){
   const advancement=input.progression?.advancements?.[n];
   if(advancement?.kind==='feat')grant(advancement.feat,n);
  }
  return {armor:[...new Set(armor)],weapons:[...new Set(weapons)]};
 }
 function spells(classId,maxLevel,sub=null,expanded=[]){return Object.values(D.spells).filter(s=>s.level<=maxLevel&&(s.classes.includes(classId)||(expanded||[]).includes(s.id)||sub?.expandedSpells?.some(e=>canonical(e.id)===s.id)||sub?.id==='divine-soul'&&s.classes.includes('cleric')||['eldritch-knight','arcane-trickster'].includes(sub?.id)&&s.classes.includes('wizard')||classId==='artificer'&&(s.level===0?F.cantripLists.artificer:F.spellLists.artificer).includes(s.id)));}
 function magic(classId,l,scores,sub=null){const table=row(classId,l),third=['eldritch-knight','arcane-trickster'].includes(sub?.id),casting=third?{...D.levels.wizard[Math.ceil(l/3)].casting,cantrips_known:(classId==='rogue'?3:2)+(l>=10?1:0),spells_known:3+[4,7,8,10,11,13,14,16,19,20].filter(n=>l>=n).length}:table.casting;if(!casting||!Object.keys(casting).some(k=>k.startsWith('spell_slots')&&casting[k]>0))return null;const ability=third?'int':castAbility[classId],slots={};for(let n=1;n<=9;n++)if(casting['spell_slots_level_'+n]>0)slots[n]=casting['spell_slots_level_'+n];const maxLevel=Math.max(0,...Object.keys(slots).map(Number)),prepared=['artificer','cleric','druid','paladin','wizard'].includes(classId);return {ability,slots,maxLevel,cantrips:casting.cantrips_known||0,known:casting.spells_known||0,prepared:prepared?Math.max(1,R.modifier(scores[ability])+(classId==='artificer'||classId==='paladin'?Math.floor(l/2):l)):0,book:classId==='wizard'?6+2*(l-1):0,third,pact:classId==='warlock',bonusSpells:(sub?.bonusSpells||[]).filter(s=>s.level<=l)};}
 function validateList(ids,number,allowed){if(!Array.isArray(ids)||ids.length!==number||new Set(ids).size!==ids.length||!ids.every(id=>allowed.includes(id)))fail('DND_CLASS_SPELLS');return ids;}
 function invocations(l,c={}){return Object.entries(D.features).filter(([id,f])=>f.parent==='eldritch-invocations'&&f.prerequisites.every(r=>r.type==='level'?l>=r.level:r.type==='spell'?(c.cantrips||[]).includes(r.spell.split('/').at(-1)):r.type==='feature'?r.feature.endsWith('pact-of-the-'+c.pact):false)).map(([id])=>id.replace('eldritch-invocation-',''));}
 function apply(base,input,text={}){
  const p=copy(base),config=input.progression;if(!config)return p;if(input.ancestryRules!=='2014'||!Number.isSafeInteger(config.level)||config.level<1||config.level>20)fail('DND_PROGRESSION_INVALID');
  const l=config.level,sub=subclass(input,true),choices=config.choices||{},scores={...p.abilities},feats=[...(p.features.feats||[])],expected=asiLevels(p.classId,l),chosen=config.advancements||{};
  if(sub?.id==='kensei')kenseiWeapons(input,l,true);
  if(choices.defenseInfusions!==undefined&&(!Array.isArray(choices.defenseInfusions)||new Set(choices.defenseInfusions).size!==choices.defenseInfusions.length||choices.defenseInfusions.some(id=>p.classId!=='artificer'||!(id==='enhanced-defense'&&l>=2||id==='repulsion-shield'&&l>=6))))fail('DND_CLASS_CHOICES');
  if(Object.keys(chosen).some(n=>!expected.includes(Number(n))))fail('DND_PROGRESSION_ASI');
  const adeptOverride=choices.adeptInvocation;
  const priorFeats=[...feats],backgroundSpells=p.features.background?.spells||[];
  const resolveFeat=(selection,at,activeSkills=p.skillProficiencies)=>F.resolve(selection,{
   ...featContext(input,p.features.race,at,{scores,priorFeats,backgroundSpells}),
   skills:activeSkills,expertise:p.expertise,tools:p.tools,languages:p.languages});
  if(adeptOverride!=null){
   if(typeof adeptOverride!=='string'||l<2||!F.invocationOptions(p.classId,l,{...choices,subclassId:sub?.id}).includes(adeptOverride)||
      !feats.some(f=>f.id==='eldritch-adept')&&!Object.values(chosen).some(c=>c.kind==='feat'&&c.feat?.id==='eldritch-adept'))fail('DND_FEAT_CHOICES');
   const at=feats.findIndex(f=>f.id==='eldritch-adept');
   if(at>=0){
    const old=feats[at];p.skillProficiencies=p.skillProficiencies.filter(id=>!old.skills.includes(id));
    const f=resolveFeat({id:old.id,choices:{invocation:adeptOverride,...(adeptOverride==='book-of-ancient-secrets'?{rituals:choices.adeptRituals}:{})}},l);feats[at]={...f,gainedAt:old.gainedAt??1};p.skillProficiencies.push(...f.skills);
   }
  }
  const classTools=baseTools(input,true);p.tools=[...new Set([...p.tools,...classTools])];
  for(const n of expected){const c=chosen[n];if(!c)fail('DND_PROGRESSION_ASI');if(c.kind==='asi'){if(!Array.isArray(c.abilities)||c.abilities.length!==2||!c.abilities.every(id=>R.abilities.includes(id)))fail('DND_PROGRESSION_ASI');for(const id of c.abilities){if(scores[id]>=20)fail('DND_PROGRESSION_ASI');scores[id]++;}}
   else if(c.kind==='feat'){if(feats.some(f=>f.id===c.feat?.id&&(!F.catalog[f.id]?.repeatable||f.element===c.feat?.choices?.element))||p.features.backgroundFeats?.some(f=>f.id===c.feat?.id))fail('DND_FEAT_DUPLICATE');const original=resolveFeat(c.feat,n);const f=c.feat.id==='eldritch-adept'&&adeptOverride!=null?resolveFeat({id:c.feat.id,choices:{invocation:adeptOverride,...(adeptOverride==='book-of-ancient-secrets'?{rituals:choices.adeptRituals}:{})}},l):original;priorFeats.push(original);feats.push({...f,gainedAt:n});for(const [id,v]of Object.entries(f.bonuses))scores[id]+=v;p.skillProficiencies.push(...f.skills);p.expertise.push(...f.expertise);p.tools.push(...f.tools);p.languages.push(...f.languages);p.saveProficiencies=[...new Set([...p.saveProficiencies,...(f.saves||[])])];p.features.race.armor=[...new Set([...p.features.race.armor,...(f.armor||[])])];p.features.race.weapons=[...new Set([...p.features.race.weapons,...(f.weapons||[])])];if(f.naturalArmor)p.features.race.naturalArmor=copy(f.naturalArmor);if(f.naturalAttack)p.attacks.push({id:f.naturalAttack.id,name:text.weaponNames?.[f.naturalAttack.id]||(f.naturalAttack.id==='dragon-claws'?'Garras dracónicas':text.weaponNames?.unarmed||f.naturalAttack.id),ability:f.naturalAttack.ability,damageDie:f.naturalAttack.die,damageCount:1,damageType:f.naturalAttack.type,rangeFt:5,proficient:true,natural:true});p.features.race.resistances=[...new Set([...p.features.race.resistances,...f.resistances])];}
   else fail('DND_PROGRESSION_ASI');
  }
  const styleChanges=choices.initialFightingStyles??{};
  if(!styleChanges||typeof styleChanges!=='object'||Array.isArray(styleChanges))fail('DND_FEAT_CHOICES');
  const initialStyleIndex=feats.findIndex(f=>f.id==='fighting-initiate'&&!f.gainedAt);
  for(const [tier,change] of Object.entries(styleChanges).sort(([a],[b])=>Number(a)-Number(b))){
   const at=Number(tier),previous=feats[initialStyleIndex];
   if(!previous||String(at)!==tier||!expected.includes(at)||!change||typeof change!=='object'||
    Object.keys(change).some(k=>!['style','maneuver'].includes(k))||!F.styles.includes(change.style)||
    previous.style===change.style||change.style!=='superior-technique'&&Object.hasOwn(change,'maneuver'))fail('DND_FEAT_CHOICES');
   feats[initialStyleIndex]=resolveFeat({id:'fighting-initiate',choices:change},at);
  }
  const metaChanges=choices.adeptMetamagic||{};
  if(typeof metaChanges!=='object'||Array.isArray(metaChanges))fail('DND_FEAT_CHOICES');
  const adept=feats.find(f=>f.id==='metamagic-adept');
  for(const [tier,change]of Object.entries(metaChanges).sort(([a],[b])=>Number(a)-Number(b))){
   const at=Number(tier);
   if(!adept||String(at)!==tier||at<=(adept.gainedAt??1)||!expected.includes(at)||!change||
    !adept.metamagic.includes(change.from)||!F.metamagic.includes(change.to)||adept.metamagic.includes(change.to))fail('DND_FEAT_CHOICES');
   adept.metamagic=adept.metamagic.map(id=>id===change.from?change.to:id);
   adept.choices={...adept.choices,metamagic:[...adept.metamagic]};
  }
  if(p.classId==='barbarian'&&l===20){scores.str=Math.min(24,scores.str+4);scores.con=Math.min(24,scores.con+4);}
  const styleLevel=p.classId==='fighter'?1:['paladin','ranger'].includes(p.classId)?2:99;
  if(l>=styleLevel){const styles=p.classId==='ranger'?['archery','defense','dueling','two-weapon-fighting']:p.classId==='paladin'?['defense','dueling','great-weapon-fighting','protection']:F.styles;if(!styles.includes(choices.style)||feats.some(f=>f.style===choices.style))fail('DND_CLASS_CHOICES');}
  const extraExpertise=p.classId==='rogue'&&l>=6?2:p.classId==='bard'?l>=10?4:l>=3?2:0:0;
  if(extraExpertise){const ids=choices.expertise||[];if(ids.length!==extraExpertise||new Set(ids).size!==ids.length||!ids.every(id=>p.skillProficiencies.includes(id)&&!p.expertise.includes(id)))fail('DND_CLASS_EXPERTISE');p.expertise.push(...ids);}
  const optional=choices.optionalFeatures||[];validateList(optional,optional.length,optionalOptions(p.classId,l).map(f=>f.id));
  if(optional.includes('primal-companion')&&sub?.id!=='beast-master')fail('DND_CLASS_CHOICES');
  if(optional.includes('primal-knowledge')){const count=l>=10?2:1;validateList(choices.optionalSkills||[],count,R.classes.barbarian.skills.filter(id=>!p.skillProficiencies.includes(id)));p.skillProficiencies.push(...choices.optionalSkills);}
  if(optional.includes('deft-explorer')){if(!p.skillProficiencies.includes(choices.optionalExpertise)||p.expertise.includes(choices.optionalExpertise))fail('DND_CLASS_EXPERTISE');p.expertise.push(choices.optionalExpertise);validateList(choices.optionalLanguages||[],2,A.languages.filter(id=>!p.languages.includes(id)));p.languages.push(...choices.optionalLanguages);}
  const table=row(p.classId,l),casting=magic(p.classId,l,scores,sub),knownSpells=[];
  if(casting){const list=spells(p.classId,casting.maxLevel,sub,[...(p.features.background?.expandedSpells||[]),...(p.features.race?.expandedSpells||[])]),cantripIds=list.filter(s=>s.level===0).map(s=>s.id),spellIds=list.filter(s=>s.level>0).map(s=>s.id);validateList(choices.cantrips||[],casting.cantrips,cantripIds);
   const secretTiers=p.classId==='bard'?[...(sub?.id==='lore'&&l>=6?[6,6]:[]),...[10,14,18].filter(n=>l>=n).flatMap(n=>[n,n])]:[];
   const secrets=choices.secrets||[];validateList(secrets,secretTiers.length,Object.values(D.spells).filter(s=>s.level<=casting.maxLevel).map(s=>s.id));
   for(let i=0;i<secrets.length;i++)if(D.spells[secrets[i]].level>magic(p.classId,secretTiers[i],scores,sub).maxLevel)fail('DND_CLASS_SPELLS');
   let selected=casting.known?validateList(choices.spells||[],casting.known-secretTiers.filter(n=>n!==6).length,spellIds):[];
   if(casting.third){const free=1+[8,14,20].filter(n=>l>=n).length,schools=p.classId==='fighter'?['abjuration','evocation']:['enchantment','illusion'];if(selected.filter(id=>!schools.includes(D.spells[id].school)).length>free||p.classId==='rogue'&&!choices.cantrips.includes('mage-hand'))fail('DND_CLASS_SPELLS');}
   if(p.classId==='sorcerer'){const count=l<3?0:2+(l>=10?1:0)+(l>=17?1:0);validateList(choices.metamagic||[],count,F.metamagic);if(feats.some(f=>(f.metamagic||[]).some(id=>(choices.metamagic||[]).includes(id))))fail('DND_CLASS_CHOICES');}
   const extra=[];
   if(p.classId==='warlock'){
    if(l>=3&&!['blade','chain','tome','talisman'].includes(choices.pact))fail('DND_CLASS_CHOICES');
    const options=invocations(l,choices);validateList(choices.invocations||[],table.specific.invocations_known||0,options);
    if(choices.pact==='tome'){validateList(choices.tome||[],3,Object.values(D.spells).filter(s=>!s.level).map(s=>s.id));extra.push(...choices.tome);}
    if(choices.pact==='chain')extra.push('find-familiar');
    for(const n of [6,7,8,9])if(l>=2*n-1){const id=choices.arcanum?.[n];if(!D.spells[id]||D.spells[id].level!==n||!D.spells[id].classes.includes('warlock'))fail('DND_CLASS_SPELLS');extra.push(id);}
   }
   selected=[...selected,...secrets,...extra];
   if(casting.book){validateList(choices.spellbook||[],casting.book,spellIds);for(let i=0;i<choices.spellbook.length;i++){const learnedAt=i<6?1:2+Math.floor((i-6)/2),max=magic(p.classId,learnedAt,scores,sub).maxLevel;if(D.spells[choices.spellbook[i]].level>max)fail('DND_CLASS_SPELLS');}selected=validateList(choices.prepared||[],casting.prepared,choices.spellbook);}
   else if(casting.prepared)selected=validateList(choices.prepared||[],casting.prepared,spellIds);
   for(const id of [...choices.cantrips,...selected,...casting.bonusSpells.map(s=>s.id),...(optional.includes('primal-awareness')?[[3,'speak-with-animals'],[5,'beast-sense'],[9,'speak-with-plants'],[13,'locate-creature'],[17,'commune-with-nature']].filter(([n])=>l>=n).map(([,id])=>id):[])])if(D.spells[canonical(id)])knownSpells.push({id:canonical(id),spellLevel:D.spells[canonical(id)].level,ability:casting.ability,dc:8+R.modifier(scores[casting.ability])+R.proficiency(l),attackBonus:R.modifier(scores[casting.ability])+R.proficiency(l),source:'class'});
   p.spellcasting={version:1,edition:'2014',ability:casting.ability,dc:8+R.modifier(scores[casting.ability])+R.proficiency(l),attackBonus:R.modifier(scores[casting.ability])+R.proficiency(l),slots:casting.slots,recovery:casting.pact?'short-or-long-rest':'long-rest',spells:[...new Map(knownSpells.map(s=>[s.id,s])).values()],spellbook:choices.spellbook||[],concentration:null};
  }else if((choices.cantrips||[]).length||(choices.spells||[]).length||(choices.prepared||[]).length||(choices.spellbook||[]).length)fail('DND_CLASS_SPELLS');
  const hpFeat=feats.reduce((n,f)=>n+(f.hpPerLevel||0),0),extra=(p.features.race.hpPerLevel||0)+(p.features.background?.hpPerLevel||0)+hpFeat+(sub?.hpPerLevel||0);
  const hd=R.playerHitDice({classId:p.classId,level:l,constitution:scores.con,method:config.hpMethod||'fixed',rolls:config.hpRolls||[],attempts:config.hpAttempts,extraPerLevel:extra});
  p.level=l;p.abilities=scores;p.maxHp=hd.hp;p.hp=hd.hp;p.hitDice={sides:hd.sides,total:l,available:l};
  const armor=own(R.armor,input.armorId),trained=[...(R.classes[p.classId]?.armor||[]),...(p.features.race.armor||[]),...training(input,l)];
  if(!armor||armor.type!=='none'&&!trained.includes(armor.type)||input.shield&&!trained.includes('shield'))fail('DND_ARMOR_TRAINING');
  if(feats.some(f=>f.id==='tavern-brawler'))S.addTavernAttacks(p.attacks);
  const featWeapons=new Set([...feats.flatMap(f=>f.weapons||[]),...subclassWeapons(input,l)]);
  for(const attack of p.attacks)if(featWeapons.has(attack.id))attack.proficient=true;
  if(!p.inventory&&p.attacks.find(attack=>attack.id===p.activeAttackId)?.proficient===false)fail('DND_WEAPON_UNKNOWN');

  const initialArmor=R.armor[base.features.creation.input.armorId];
  const insufficient=(item,str)=>item?.strength&&str<item.strength&&!p.features.race.ignoreArmorSpeed?10:0;
  p.speedFt=base.speedFt+insufficient(initialArmor,base.abilities.str)-insufficient(armor,scores.str)+(optional.includes('deft-explorer')&&l>=6?5:0)+(p.classId==='barbarian'&&l>=5&&R.armor[input.armorId].type!=='heavy'?10:0)+(p.classId==='monk'&&input.armorId==='none'&&!input.shield?table.specific.unarmored_movement||0:0)+feats.filter(f=>f.gainedAt).reduce((n,f)=>n+(f.speedFt||0),0);
  const racial=A.resolve({...input,raceChoices:input.raceChoices},{level:l});
  const ac=R.armorClass({mode:input.defenseMode==='draconic'?'mage-armor':input.defenseMode==='racial'?'natural':input.defenseMode,armorId:input.armorId,dexterity:scores.dex,constitution:scores.con,wisdom:scores.wis,shield:input.shield,base:p.features.race.naturalArmor?.base||10});
  if(input.defenseMode==='racial'){const nat=p.features.race.naturalArmor;if(!nat)fail('DND_BUILD_DEFENSE_INVALID');ac.value=nat.base+(nat.ability?R.modifier(scores[nat.ability]):nat.dex?R.modifier(scores.dex):0)+(input.shield?2:0);}if(p.features.race.naturalArmor?.always)ac.value=p.features.race.naturalArmor.base+(input.shield?2:0);
  if(input.defenseMode==='draconic'&&(sub?.id!=='draconic'||input.armorId!=='none'))fail('DND_BUILD_DEFENSE_INVALID');
  if(input.armorId==='none')for(const f of feats)if(f.naturalArmor)ac.value=Math.max(ac.value,f.naturalArmor.base+(f.naturalArmor.dex?R.modifier(scores.dex):0)+(input.shield?2:0));
  if(R.armor[input.armorId].type==='medium'&&feats.some(f=>f.id==='medium-armor-master')&&R.modifier(scores.dex)>2)ac.value++;
  const styles=[...(l>=styleLevel?[choices.style]:[]),...feats.map(f=>f.style).filter(Boolean)];if(styles.includes('defense')&&input.armorId!=='none')ac.value++;p.armorClass=ac.value+(racial.armorBonus||0);
  if(styles.includes('unarmed-fighting')&&!p.attacks.some(x=>x.id==='unarmed'))p.attacks.push({
   id:'unarmed',name:text.weaponNames?.unarmed||'Golpe sin armas',ability:'str',finesse:false,natural:true,heavy:false,light:false,twoHanded:false,
   damageCount:1,damageDie:4,damageType:'bludgeoning',rangeFt:5,ranged:false,proficient:true});
  p.features.feats=feats.map(f=>({...f,spells:(f.spells||[]).map(s=>({...s,dc:8+R.modifier(scores[s.ability])+R.proficiency(l),attackBonus:R.modifier(scores[s.ability])+R.proficiency(l)}))}));
  if(p.features.background?.spells)p.features.background.spells=p.features.background.spells.map(s=>({...s,dc:8+R.modifier(scores[s.ability])+R.proficiency(l),attackBonus:R.modifier(scores[s.ability])+R.proficiency(l)}));
  p.features.race={...p.features.race,size:racial.size,telepathyFt:racial.telepathyFt,amphibious:racial.amphibious,flyFt:racial.flyFt,climbFt:racial.climbFt,swimFt:racial.swimFt,armorBonus:racial.armorBonus,adaptation2:racial.adaptation2,spells:A.spellcasting(racial,scores,l),...(racial.breath?{breath:{...racial.breath,dc:8+R.modifier(scores.con)+R.proficiency(l)}}:{}),...(racial.feyStep?{feyStep:{...racial.feyStep,dc:8+R.modifier(scores.cha)+R.proficiency(l)}}:{})};
  if(p.classId==='monk'&&input.armorId==='none'&&!input.shield){for(const attack of p.attacks)if(attack.id==='unarmed'||!attack.twoHanded&&!attack.heavy&&((attack.rangeFt===5||sub?.id==='kensei'&&kenseiWeapons(input,l).includes(attack.id))&&attack.proficient)){attack.damageDie=attack.id==='unarmed'?table.specific.martial_arts.dice_value:Math.max(attack.damageDie,table.specific.martial_arts.dice_value);attack.finesse=true;}}
  if(p.classId==='monk'&&l>=14)p.saveProficiencies=[...R.abilities];
  p.features.class={edition:'2014',classId:p.classId,subclassId:sub?.id||null,source:p.classId==='artificer'?'tasha':'phb-2014',level:l,styles,specific:copy(table.specific),features:[...new Set(Array.from({length:l},(_,i)=>row(p.classId,i+1).features).flat())].filter(id=>!optional.some(key=>optionalFeatures[key].replaces.some(replaced=>id===replaced||id.startsWith(replaced+'-')))),subclassTiers:(sub?.tiers||[]).filter(n=>n<=l),extraAttack:p.classId==='fighter'?1+(table.specific.extra_attacks||0):(['barbarian','monk','paladin','ranger'].includes(p.classId)&&l>=5||['valor','swords'].includes(sub?.id)&&l>=6||['armorer','battle-smith'].includes(sub?.id)&&l>=5||sub?.id==='bladesinging'&&l>=6)?2:1,tools:classTools,choices:copy(choices)};
  p.features.class.optional=optional.map(id=>({id,...optionalFeatures[id]}));if(optional.includes('deft-explorer')&&l>=6)p.features.class.movement={climb:p.speedFt,swim:p.speedFt};
  if(p.classId==='bard'&&l>=2)p.features.class.jackOfAllTrades=true;
  p.features.progression={version:1,edition:'2014',config:copy(config),base:copy(base)};p.features.creation.input=copy(input);p.features.creation.automation.push('level-progression','class-spell-selection');p.features.creation.pending=['conditional-class-actions','conditional-species-actions','conditional-feat-actions','complex-spell-effects'];
  if(!S.valid(p))fail('DND_PROGRESSION_INVALID');return p;
 }
 function advance(character,input,text={},{allowDefenseChange=false}={}){const prior=character.features?.progression;if(!prior||level(input)<=character.level)fail('DND_PROGRESSION_INVALID');if(character.classId!==input.classId)fail('DND_PROGRESSION_INVALID');for(const [n,choice]of Object.entries(prior.config.advancements||{}))if(Number(n)<=character.level&&JSON.stringify(choice)!==JSON.stringify(input.progression.advancements?.[n])){
  const after=input.progression.advancements?.[n],sameFeat=choice.kind==='feat'&&choice.feat?.id==='fighting-initiate'&&after?.kind==='feat'&&after.feat?.id==='fighting-initiate';
  const allowed=sameFeat&&F.styles.includes(after.feat.choices?.style)&&after.feat.choices.style!==choice.feat.choices?.style&&
   asiLevels(character.classId,level(input)).some(x=>x>character.level)&&
   Object.keys(after.feat.choices||{}).every(k=>['style','maneuver'].includes(k));
  if(!allowed)fail('DND_PROGRESSION_ASI');
 }if(prior.config.hpMethod==='rolled'&&prior.config.hpRolls.some((n,i)=>input.progression.hpRolls?.[i]!==n))fail('DND_LEVEL_ROLLS');
  const priorAttempts=prior.config.hpAttempts||{},nextAttempts=input.progression.hpAttempts;
  for(const [i,entry] of Object.entries(priorAttempts))if(JSON.stringify(entry)!==JSON.stringify(nextAttempts?.[i]))fail('DND_LEVEL_ROLLS');
  if(prior.config.hpMethod==='rolled'&&(prior.config.hpAttempts!=null||nextAttempts!=null)){
   for(let i=character.level-1;i<level(input)-1;i++)if(!nextAttempts?.[i])fail('DND_LEVEL_ROLLS');
  }
  const original=character.features.creation.input;
 const equipment=['armorId','shield','defenseMode'];
 const defenseChanged=equipment.some(k=>input[k]!==original[k]);
 const owns=id=>character.inventory?.items?.some(item=>item.id===id&&item.quantity>0);
 if(defenseChanged&&!allowDefenseChange)fail('DND_PROGRESSION_INVALID');
 if(defenseChanged&&(!S.validInventory(character.inventory)||(input.armorId!=='none'&&!owns(input.armorId))||(input.shield&&!owns('shield')&&!owns('wooden-shield'))||input.weaponId!==original.weaponId||input.shield&&character.attacks.some(a=>a.id===input.weaponId&&a.twoHanded)))fail('DND_KIT_NOT_OWNED');
 // Fichas anteriores pueden omitir la lista opcional vacía que el formulario añade.
 const comparable=(key,value)=>{
  if(key!=='backgroundChoices'||!Array.isArray(value?.toolReplacements)||value.toolReplacements.length)return value;
  const choices={...value};delete choices.toolReplacements;return choices;
 };
 for(const k of Object.keys(original))if(k!=='progression'&&!equipment.includes(k)&&JSON.stringify(comparable(k,original[k]))!==JSON.stringify(comparable(k,input[k])))fail('DND_PROGRESSION_INVALID');
 if(prior.config.subclassId&&prior.config.subclassId!==input.progression.subclassId||prior.config.hpMethod!==input.progression.hpMethod)fail('DND_PROGRESSION_INVALID');
 const before=prior.config.choices||{},after=input.progression.choices||{},opt=after.optionalFeatures||[],asi=asiLevels(character.classId,level(input)).some(n=>n>character.level);
 const same=k=>JSON.stringify(before[k]||[])===JSON.stringify(after[k]||[]);
 if(!same('tools'))fail('DND_CLASS_CHOICES');
 if((before.kenseiWeapons||[]).some((id,i)=>after.kenseiWeapons?.[i]!==id))fail('DND_CLASS_CHOICES');
 for(const k of new Set([...Object.keys(before.adeptMetamagic||{}),...Object.keys(after.adeptMetamagic||{})])){
  if(Number(k)<=character.level&&JSON.stringify(before.adeptMetamagic?.[k]||null)!==JSON.stringify(after.adeptMetamagic?.[k]||null))fail('DND_FEAT_CHOICES');
 }
 for(const k of new Set([...Object.keys(before.initialFightingStyles||{}),...Object.keys(after.initialFightingStyles||{})])){
  if(Number(k)<=character.level&&JSON.stringify(before.initialFightingStyles?.[k]||null)!==JSON.stringify(after.initialFightingStyles?.[k]||null))fail('DND_FEAT_CHOICES');
 }
 if(before.adeptInvocation!==after.adeptInvocation&&!character.features.feats?.some(f=>f.id==='eldritch-adept'))fail('DND_FEAT_CHOICES');
 if(before.style!==after.style&&!(character.level<2&&['paladin','ranger'].includes(character.classId)&&level(input)>=2)&&!(asi&&opt.some(id=>id.startsWith('martial-versatility-'))))fail('DND_CLASS_CHOICES');
 if(before.pact!==after.pact&&character.level>=3&&!(asi&&opt.includes('eldritch-versatility')))fail('DND_CLASS_CHOICES');
 const retained=(key,allowed=0)=>{if((before[key]||[]).filter(id=>!(after[key]||[]).includes(id)).length>allowed)fail('DND_CLASS_CHOICES');};
 const versatileCantrip=character.classId==='wizard'&&opt.includes('cantrip-formulas')||asi&&opt.some(id=>['cantrip-versatility-cleric','cantrip-versatility-druid','sorcerous-versatility','bardic-versatility','eldritch-versatility'].includes(id));
 retained('cantrips',versatileCantrip?1:0);retained('spellbook');retained('secrets');retained('spells',level(input)-character.level);retained('metamagic',asi&&opt.includes('sorcerous-versatility')?1:0);
 for(const [n,id]of Object.entries(before.arcanum||{}))if(after.arcanum?.[n]!==id&&!(asi&&opt.includes('eldritch-versatility')&&level(input)>=16))fail('DND_CLASS_CHOICES');
 let next=apply(prior.base,input,text);if(character.inventory)next.inventory=copy(character.inventory);next.hp=Math.max(0,next.maxHp-(character.maxHp-character.hp));next.temporaryHp=character.temporaryHp;next.conditions=copy(character.conditions);next.exhaustion=character.exhaustion;next.deathSaves=copy(character.deathSaves);next.hitDice.available=Math.min(next.hitDice.total,character.hitDice.available+next.level-character.level);const carried=C.carry(character,next);next.features=carried.features;next.spellcasting=carried.spellcasting;
 const A=typeof module==='object'&&module.exports?require('./fh-dnd-arms.js'):globalThis.FHDndArms;
 if(A)next=A.carryGamePowder(character,next);
 if(!S.valid(next))fail('DND_PROGRESSION_INVALID');return next;}
 return Object.freeze({initial,level,row,asiLevels,subclass,toolSlots,baseTools,training,subclassWeapons,kenseiOptions,kenseiCount,kenseiWeapons,featContext,previewFeatContext,equipmentGrants,spells,magic,apply,advance,canonical,invocations,optionalFeatures,optionalOptions});
});
