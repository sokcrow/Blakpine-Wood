/* Asistente de ficha base. El reglamento y la persistencia pertenecen a sus módulos. */
(function(root){
 'use strict';
 const assetScript=root.document?.currentScript?.src;
 // Índice de búsqueda: únicamente nombres y beneficios, nunca metadatos editoriales.
 const normalizeSearch=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 function editDistance(a,b){
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const next=[i];for(let k=1;k<=b.length;k++)next[k]=Math.min(row[k]+1,next[k-1]+1,row[k-1]+(a[i-1]===b[k-1]?0:1));row=next;}
  return row[b.length];
 }
 function closeWord(a,b){
  if(Math.abs(a.length-b.length)>1)return false;
  if(editDistance(a,b)<=1)return true;
  if(a.length!==b.length)return false;
  const mismatches=[];for(let i=0;i<a.length;i++)if(a[i]!==b[i])mismatches.push(i);
  return mismatches.length===2&&mismatches[1]===mismatches[0]+1&&a[mismatches[0]]===b[mismatches[1]]&&a[mismatches[1]]===b[mismatches[0]];
 }
 function searchScore(query,name,extra=''){
  const q=normalizeSearch(query),n=normalizeSearch(name),x=normalizeSearch(extra);
  if(!q)return 0;
  if(q===n)return 10000;
  if(n.startsWith(q))return 8000-q.length;
  if(n.includes(q))return 7000-q.length;
  const words=n.split(' ').filter(Boolean),tags=x.split(' ').filter(Boolean);
  let total=0;
  for(const token of q.split(' ')){
   let best=0;
   for(const [set,weight]of [[words,400],[tags,150]])for(const word of set){
    if(word===token)best=Math.max(best,weight+100);
    else if(word.startsWith(token))best=Math.max(best,weight+50);
    else if(word.includes(token))best=Math.max(best,weight);
    else if(token.length>=4&&closeWord(word,token))best=Math.max(best,weight-100);
   }
   if(!best)return -1;total+=best;
  }
  return total;
 }
 function rankSearch(entries,query){
  return entries.map((entry,index)=>({entry,index,score:searchScore(query,entry.name,entry.extra)})).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score||a.index-b.index).map(x=>x.entry);
 }
 function diceRange(count,sides,bonus=0){const min=count+bonus,max=count*sides+bonus;return min===max?String(min):min+' – '+max;}
 function rangeCopy(value){return String(value??'').replace(/\b(\d+)[dD](\d+)\b(?:\s*([+−-])\s*(\d+)\b(?![dD\d]))?/g,(all,count,sides,sign,bonus)=>diceRange(Number(count),Number(sides),(sign==='-'||sign==='−'?-1:1)*Number(bonus||0)));}
 function nextCreationLevel(character,target){if(!Number.isInteger(target)||target<1||target>20||!Number.isInteger(character?.level)||character.level<1||character.level>target)throw Error('DND_PROGRESSION_INVALID');return character.level<target?character.level+1:null;}
 function open({document:doc=window.document,library,advanced,draft=null,levelUp=false,localArmorProgression=false,stayOnCompletion=false}={}){
  const R=root.FHDndRules,M=root.FHDndCreatorModel,T=root.FH_DND_RULES_TEXT,C=root.FH_DND_CHARACTER_TEXT,A=root.FHDndRaces,U=root.FH_DND_RACE_TEXT,B=root.FHDndBackgrounds,BT=root.FH_DND_BACKGROUND_TEXT,V=root.FHDndAbilityMethods,X=root.FH_DND_CREATOR_TEXT,K=root.FHDndStartingEquipment,KT=root.FH_DND_KIT_TEXT,SUP=root.FHDndSupplements,ST=root.FH_DND_SUPPLEMENT_TEXT,F=root.FHDndFeats,FT=root.FH_DND_FEAT_TEXT,P=root.FHDndProgression,DATA=root.FHDndContent2014,CT=root.FH_DND_CONTENT_TEXT,SUB=root.FHDndSubclasses,SUBT=root.FH_DND_SUBCLASS_TEXT,CULT=root.FHDndOriginCulture;
  if(!R||!M||!T||!A||!U||!B||!BT||!V||!X||!K||!KT||!SUP||!ST||!F||!FT||!P||!DATA||!CT||!SUB||!SUBT||!library)throw Error('DND_CREATOR_UNAVAILABLE');
  return new Promise(resolve=>{
   let dmReceivedArmor=false,selectedAbility=null,kitKey='',editing=null;const searchQueries=Object.create(null);let confirmRoll=null,confirmHp=null,selectedRoll=null,creationTarget=null,creatingThroughLevels=false,completedProfile=null;
   let state=M.initial({ancestryRules:'2014',backgroundRules:'2014',startingEquipment:true}),step=0,closed=false,selectedProfile=library.current()?.id||library.list()[0]?.id;
   state.progression={...P.initial(),hpMethod:'rolled',hpAttempts:{}};
   if(draft?.sheet?.features?.creation?.input){state=JSON.parse(JSON.stringify(draft.sheet.features.creation.input));editing=draft;}
   function beginLevelUp(profile){completedProfile=null;if(!profile?.sheet.features?.progression||profile.sheet.level>=20)throw Error('DND_PROGRESSION_INVALID');editing=profile;dmReceivedArmor=false;state=JSON.parse(JSON.stringify(profile.sheet.features.creation.input));state.progression.level=profile.sheet.level+1;if(state.progression.hpMethod==='rolled')state.progression.hpAttempts??={};confirmHp=null;kitKey='';step=0;}
   if(levelUp)beginLevelUp(draft||library.current());
   const isLeveling=()=>!!editing&&P.level(state)>editing.sheet.level;
   function levelingInventory(){return localArmorProgression&&editing&&P.level(state)>editing.sheet.level?editing.sheet.inventory:null;}
   function defenseInventory(){
    const existing=levelingInventory();if(!existing)return null;
    const inventory=JSON.parse(JSON.stringify(existing));
    if(dmReceivedArmor){
     const receive=id=>{const item=inventory.items.find(i=>i.id===id);if(item)item.quantity=1;else inventory.items.push({id,quantity:1,sources:[]});};
     if(state.armorId!=='none'&&!K.ownedArmor(inventory).includes(state.armorId))receive(state.armorId);
     if(state.shield&&!K.hasShield(inventory))receive('shield');
    }
    return inventory;
   }
   function build(){
    const ownedDefense=defenseInventory(),result=M.create(state,T,{ownedDefense});
    if(editing&&P.level(state)>editing.sheet.level)result.character=P.advance(ownedDefense?{...editing.sheet,inventory:ownedDefense}:editing.sheet,state,T,{allowDefenseChange:!!ownedDefense});
    return result;
   }
   const previous=doc.activeElement,previousOverflow=doc.body.style.overflow,overlay=doc.createElement('div');overlay.id='fh-dnd-guided-creator';doc.body.style.overflow='hidden';
   overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','dnd-creator-title');
   const panel=doc.createElement('section');panel.className='dnd-creator-panel';overlay.append(panel);doc.body.append(overlay);
   const node=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
   const close=(value,finish=true)=>{if(closed)return;closed=true;doc.removeEventListener('keydown',onKey);overlay.remove();doc.body.style.overflow=previousOverflow;previous?.focus?.();if(finish)resolve(value);};
   function onKey(e){if(e.key==='Escape'){e.preventDefault();close(completedProfile||null);}if(e.key==='Tab'){
    const all=Array.from(panel.querySelectorAll('button,select,input,textarea,summary')).filter(n=>!n.disabled&&!n.hidden&&n.getClientRects().length),first=all[0],last=all.at(-1);
    if(e.shiftKey&&doc.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&doc.activeElement===last){e.preventDefault();first?.focus();}
   }}
   doc.addEventListener('keydown',onKey);
   const fail=code=>{throw Error(code);};
   function portraitURL(value){try{const url=new URL(String(value||'').trim());return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:'';}catch{return '';}}
   function paintPortrait(stage,value){
    const image=stage.querySelector('img.dnd-portrait-image'),url=portraitURL(value);
    stage.classList.remove('has-portrait');image.hidden=true;
    if(!url){image.removeAttribute('src');return;}
    image.onload=()=>{stage.classList.add('has-portrait');image.hidden=false;};
    image.onerror=()=>{stage.classList.remove('has-portrait');image.hidden=true;};
    image.src=url;if(image.complete&&image.naturalWidth){stage.classList.add('has-portrait');image.hidden=false;}
   }
   function kitContext(){try{const {race,armor}=M.equipment(state);return {race,training:armor};}catch{return {race:null,training:[...(R.classes[state.classId]?.armor||[]),...P.training(state)]};}}
   function currentKit(){
    const context=kitContext();let bg={equipment:[],goldGp:0};
    if(state.backgroundId){bg=B.options(state.backgroundId);try{const race=context.race;bg=M.background(state,{validate:true,race:race?{...race,languages:[...race.languages,...state.raceChoices.languages],tools:[...race.tools,...state.raceChoices.tools]}:null});}catch{}}
    return K.resolve(state,bg,context);
   }
   function syncKit(){
    if(completedProfile||isLeveling()||state.equipmentMode!=='class-kit-2014'||!state.classId)return;
    const nextKey=[state.classId,state.backgroundId,state.progression?.subclassId].join('|'),reset=nextKey!==kitKey&&!editing;
    if(reset)state.equipmentChoices=K.defaults(state.classId,state.backgroundId,kitContext());
    let kit;try{kit=currentKit();}catch{state.equipmentChoices=K.defaults(state.classId,state.backgroundId,kitContext());kit=currentKit();}
    const defense=defenseInventory()||kit.inventory;
    const race=kitContext().race,armor=race?.naturalArmor?.always?[]:K.ownedArmor(defense).filter(id=>kitContext().training.includes(R.armor[id].type)),weapons=[...(race?.naturalAttacks||[]).map(a=>a.id),...K.ownedWeapons(kit.inventory)];
    const priorArmor=state.armorId;if(reset||state.armorId!=='none'&&!armor.includes(state.armorId))state.armorId=armor[0]||'none';
    if(reset||!weapons.includes(state.weaponId)&&!(state.classId==='monk'&&state.weaponId==='unarmed'))state.weaponId=weapons[0]||(state.classId==='monk'?'unarmed':'');
    if(reset)state.shield=K.hasShield(kit.inventory)&&!M.weaponCatalog(kitContext().race)[state.weaponId]?.twoHanded;
    if(!K.hasShield(defense)||M.weapons[state.weaponId]?.twoHanded)state.shield=false;
    if(race?.naturalArmor?.always)state.armorId='none';
    if(reset||priorArmor!==state.armorId||state.armorId!=='none')state.defenseMode=state.armorId==='none'&&['monk','barbarian'].includes(state.classId)?state.classId:'armor';
    if(state.armorId==='none'&&race?.naturalArmor&&(reset||race.naturalArmor.always))state.defenseMode='racial';
    kitKey=nextKey;
   }
   function rollMapping(){return state.abilityAssignment||(state.abilityAssignment=Object.fromEntries(R.abilities.map(id=>[id,id])));}
   function syncRollScores(){const mapping=rollMapping();state.abilities=Object.fromEntries(R.abilities.map(id=>{const e=state.abilityAttempts?.[mapping[id]];return [id,e?.rolls[e.selected]?.value??10];}));}
   function render(focus=false){
    syncKit();
    const leveling=!completedProfile&&isLeveling(),steps=completedProfile?[6]:leveling?[0,3,4,6]:[0,1,2,3,4,5,6,7],stepIndex=steps.indexOf(step);
    const focusedLabel=doc.activeElement?.getAttribute?.('aria-label');
    const oldScroll=overlay.scrollTop;
    panel.replaceChildren();panel.dataset.step=String(step);
    const heading=node('h2','',completedProfile?X.characterReady:leveling?CT.levelUp:step===7?X.campaignLevel:X.title);heading.id='dnd-creator-title';heading.tabIndex=-1;
    const nav=node('ol','dnd-creator-steps');steps.forEach((i,index)=>{const label=leveling?X.levelSteps[index]:i===7?X.campaignLevel:X.steps[i],li=node('li',i===step?'active':index<stepIndex?'complete':'');const b=node('button','');b.append(node('span','dnd-step-numeral',String(index+1).padStart(2,'0')),node('span','dnd-step-label',label));b.type='button';b.disabled=index>stepIndex;b.onclick=()=>{step=i;render(true);};li.append(b);if(i===step)b.setAttribute('aria-current','step');nav.append(li);});
    const content=node('div','dnd-creator-content'),main=node('section','dnd-creator-main'),aside=node('aside','dnd-creator-aside');
    const error=node('p','dnd-creator-error');error.setAttribute('role','alert');
    const pending=[];
    function requiredChoice(host,label,missing,focusTarget=host){if(!missing)return;host.classList.add('dnd-choice-pending');pending.push({label,missing,host,focusTarget});}
    function goToChoice(item){for(let e=item.host;e&&e!==main;e=e.parentElement)if(e.tagName==='DETAILS')e.open=true;item.host.scrollIntoView({block:'center',behavior:'auto'});item.focusTarget?.focus({preventScroll:true});}
    const showError=e=>{error.textContent=CT.errors[e.message]||FT.errors[e.message]||ST.errors[e.message]||KT.errors[e.message]||X.errors[e.message]||BT.errors[e.message]||U.errors[e.message]||T.errors[e.message]||T.invalid;error.tabIndex=-1;error.focus();};
    const button=(label,action,cls='')=>{const e=node('button',cls,label);e.type='button';e.onclick=()=>{try{action();}catch(err){showError(err);}};return e;};
    function field(label,e){const wrap=node('label','dnd-creator-field');if(!e.hasAttribute('aria-label'))e.setAttribute('aria-label',label);wrap.append(node('span','',label),e);main.append(wrap);return e;}
    function searchControl(key,label,apply){
     const wrap=node('div','dnd-catalog-search'),input=node('input'),status=node('p','dnd-search-status');
     input.type='search';input.value=searchQueries[key]||'';input.placeholder=label;input.setAttribute('aria-label',label);input.autocomplete='off';
     status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.hidden=true;
     const update=()=>{searchQueries[key]=input.value;const count=apply(input.value);status.hidden=count!==0;status.textContent=count===0?X.noSearchResults:'';};
     input.addEventListener('input',update);wrap.append(input,status);update();return {wrap,input,update};
    }
    function select(label,options,value,change,searchable=false){
     const e=node('select');e.setAttribute('aria-label',label);const current=String(value??'');
     const entries=options.filter(([id])=>String(id)!=='').map(([id,name])=>({id:String(id),name:String(name??id)}));
     const placeholder=options.find(([id])=>String(id)==='');
     function populate(query=''){
      const hits=rankSearch(entries,query),selected=entries.find(item=>item.id===current);
      const shown=selected&&!hits.includes(selected)?[selected,...hits]:hits;
      e.replaceChildren();if(placeholder){const o=node('option','',placeholder[1]);o.value='';e.append(o);}
      for(const item of shown){const o=node('option','',item.name);o.value=item.id;e.append(o);}
      e.value=current;return hits.length;
     }
     if(searchable||entries.length>=18){const search=searchControl('select:'+step+':'+label,X.searchOption(label),populate);main.append(search.wrap);}else populate();
     e.onchange=()=>{change(e.value);render();};field(label,e);
     if(step===4&&placeholder&&!e.value&&!label.includes('Sustituir opción')&&!String(placeholder[1]).startsWith('Conservar'))requiredChoice(e.parentElement,label,1,e);return e;
    }
    const options=map=>[['',T.noSelection],...Object.entries(map)];
    const skillName=id=>C.skillsMap[id]||id;
    const abilityName=id=>C.abilitiesMap[id]||id;
    function statIcon(id){const img=node('img','dnd-stat-icon');img.alt='';img.width=32;img.height=32;img.decoding='async';img.src=assetScript?new URL('dnd-icons/'+id+'.png',assetScript).href:new URL('./juego/assets/dnd-icons/'+id+'.png',doc.baseURI).href;return img;}
    const checkList=(label,ids,chosen,change,disabled=[],limit=ids.length)=>{
     const set=node('fieldset','dnd-choice-list');set.append(node('legend','',label+' · '+chosen.length+'/'+limit));
     for(const id of ids){const wrap=node('label'),check=node('input');check.type='checkbox';check.value=id;check.setAttribute('aria-label',label+': '+skillName(id));check.checked=chosen.includes(id)||disabled.includes(id);check.disabled=disabled.includes(id)||!chosen.includes(id)&&chosen.length>=limit;
      check.onchange=()=>{change(check.checked?[...chosen,id]:chosen.filter(k=>k!==id));render();};
      const icon=node('img');icon.alt='';icon.width=24;icon.height=24;icon.loading='lazy';icon.src=new URL('./juego/assets/dnd-icons/skills/'+id.replace(/[A-Z]/g,c=>'_'+c.toLowerCase())+'.png',doc.baseURI).href;
      wrap.append(check,icon,node('span','',skillName(id)));set.append(wrap);
     }main.append(set);
     if(step===4){const valid=new Set(chosen.filter(id=>ids.includes(id)&&!disabled.includes(id)));requiredChoice(set,label,Math.abs(limit-valid.size),set.querySelector('input:not(:disabled)')||set);}
    };
    const kicker=node('p','dnd-creator-eyebrow',X.eyebrow);
    main.append(node('p','dnd-creator-chapter',String(stepIndex+1).padStart(2,'0')+' / '+String(steps.length).padStart(2,'0')),node('h3','',completedProfile?completedProfile.name:leveling?X.levelSteps[stepIndex]:step===7?X.targetLevel:X.headings[step]));if(!leveling&&!completedProfile&&step!==7)main.append(node('p','dnd-creator-hint',X.hints[step]));
    function cards(label,items,value,change,copy={},kind='dnd-option-cards',search=null){
     const grid=node('div',kind);grid.setAttribute('role','group');grid.setAttribute('aria-label',label);const entries=[];
     for(const [id,title]of items){const b=button('',()=>{if(id===value)return;change(id);render();},'dnd-option-card'+(id===value?' is-selected':''));b.dataset.optionId=id;b.setAttribute('aria-label',title);b.setAttribute('aria-pressed',String(id===value));
      b.append(node('span','dnd-card-mark',id===value?'✓':'◇'),node('strong','',title));if(copy[id])b.append(node('small','',rangeCopy(copy[id])));
      const meta=search?.meta?.(id)||[];for(const line of meta.filter(Boolean))b.append(node('span','dnd-card-meta',line));
      grid.append(b);entries.push({name:title,extra:[copy[id],...meta,search?.tags?.(id)].filter(Boolean).join(' '),element:b});
     }
     if(search){const control=searchControl(search.key,search.label,query=>{const matches=rankSearch(entries,query),visible=new Set(matches);for(const entry of entries)entry.element.hidden=!visible.has(entry);grid.append(...matches.map(entry=>entry.element));return matches.length;});main.append(control.wrap);}
     main.append(grid);return grid;
    }
    function styleSelect(label,items,value,change,retained=null){
     main.append(node('h4','',label));
     const available=items.filter(([id])=>id!==''||retained);
     const copy={...FT.styleCopy,...(retained?{'':FT.styleCopy[retained]}:{})};
     const grid=cards(label,available,value||'',change,copy,'dnd-option-cards dnd-style-cards');
     if(step===4&&!retained&&!available.some(([id])=>id===value))requiredChoice(grid,label,1,grid.querySelector('button')||grid);
     return grid;
    }
    const featName=id=>FT.names[id]||T.feats[id]||BT.backgroundFeatNames?.[id]||id;
    function backgroundMeta(id){
     if(state.backgroundRules!=='2014'){const b=R.backgrounds[id];return b?[b.skills.map(skillName).join(' · '),b.feat?X.backgroundFeat+': '+featName(b.feat):''].filter(Boolean):[];}
     const b=B.options(id),skills=b.skills.map(skillName),tools=b.tools.map(id=>BT.toolNames[id]||KT.name(id));
     if(b.skillChoices)skills.push(X.chooseSkills(b.skillChoices));
     if(b.toolSlots.length)tools.push(X.chooseTools(b.toolSlots.length));
     const feats=b.featOptions|| (b.feat?[b.feat]:[]);
     return [skills.length?X.competencies+': '+skills.join(' · '):'',tools.length?X.tools+': '+tools.join(' · '):'',b.languageCount?X.languagesCount(b.languageCount):'',BT.features[b.feature]?.[0]||'',feats.length?X.backgroundFeat+': '+feats.map(featName).join(' / '):''].filter(Boolean);
    }
    function backgroundTags(id){
     if(state.backgroundRules!=='2014')return '';
     const b=B.options(id);return [...(b.skillAllowed||[]).map(skillName),...b.toolSlots.flatMap((_,i)=>B.toolOptions(b,i)).map(id=>BT.toolNames[id]||KT.name(id)),BT.features[b.feature]?.[1],...(b.expandedSpells||[]).map(id=>CT.spellNames[id]),...(b.featOptions||[]).map(id=>FT.copy[id]),b.feat?FT.copy[b.feat]:''].filter(Boolean).join(' ');
    }
    function raceTags(id){
     const b=A.catalog[id];if(!b)return '';
     const variants=Object.values(b.variants||{}),all=[b,...variants];return [U.aliases?.[id],...Object.keys(b.variants||{}).map(k=>U.variants[k]),...all.flatMap(r=>(r.traits||[]).map(k=>U.traits[k]?.[0])),...all.flatMap(r=>(r.skills||[]).map(skillName)),...all.flatMap(r=>(r.resistances||[]).map(k=>U.damageTypes[k])),...all.flatMap(r=>(r.languages||[]).map(k=>U.languageNames[k])),...all.flatMap(r=>[r.flyFt?U.fly:'',r.swimFt?U.swim:'',r.climbFt?U.climb:'',r.naturalArmor?U.naturalArmorLabel:''])].filter(Boolean).join(' ');
    }
    function raceMeta(id){const b=A.catalog[id];if(!b)return [];const names=(b.traits||[]).map(k=>U.traits[k]?.[0]).filter(Boolean);return [...new Set([b.flyFt?U.fly+' '+b.flyFt+' '+T.feet:'',b.swimFt?U.swim+' '+b.swimFt+' '+T.feet:'',b.darkvisionFt?U.darkvision+' '+b.darkvisionFt+' '+T.feet:'',...names])].filter(Boolean).slice(0,3);}
    const emblem=id=>{
     if(Object.hasOwn(R.classes,id)){
      const img=node('img','dnd-class-emblem dnd-class-icon');img.alt='';img.width=40;img.height=40;img.loading='lazy';img.decoding='async';img.src=new URL('./juego/assets/dnd-icons/classes/'+id+'.png',doc.baseURI).href;return img;
     }
     const paths={artificer:'M4 20 15 9M13 3c-2 4 1 7 5 6l4-4-1 6-4 3-5-1M2 18l4 4',barbarian:'M8 5 20 17M4 9 9 4 12 7 7 12ZM13 4 20 11 17 14 10 7M4 20 14 10',bard:'M10 17V4L20 2v12M10 8 20 6M10 17c0 4-7 5-7 1s7-4 7-1M20 14c0 4-7 5-7 1s7-4 7-1',cleric:'M12 2v20M4 9h16M8 4h8M8 20h8',druid:'M12 22V9M12 17C2 17 1 7 3 3c8 0 16 1 18-1 1 9-2 17-9 15M6 7l6 6 5-6',fighter:'M9 3h6l1 11-4 6-4-6ZM4 13h16M12 20v3',monk:'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M6 22l3-8h6l3 8M4 16l5-2m6 0 5 2',paladin:'M12 2 21 6v8l-9 8-9-8V6ZM12 6v11M7 10h10',ranger:'M7 3c12 2 12 16 0 18L13 12ZM3 12h19M18 8l4 4-4 4',rogue:'M17 2 5 14l5 5L22 7ZM3 14l7 7M6 18l-4 4',sorcerer:'M12 2c1 6 7 7 7 13a7 7 0 0 1-14 0c0-3 2-7 4-9l1 7 3-3',warlock:'M2 12c6-10 14-10 20 0-6 10-14 10-20 0ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2V0M12 22v2',wizard:'M3 21 12 2l9 19ZM5 17h14M11 10h2'};
     const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('dnd-class-emblem');const path=doc.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[id]||paths.wizard);svg.append(path);return svg;
    };
    function raceOptions(){try{return state.ancestryRules==='2014'?A.options(state.speciesId,state.subraceId,state.raceChoices):null;}catch{return null;}}
    function scoresNow(beforeLevel=P.level(state)+1){const scores={...state.abilities},race=raceOptions();if(race){for(const [id,n]of Object.entries(A.abilityBonuses(race,state.raceChoices,false)))scores[id]+=n;}else if(state.ancestryRules==='2024'){try{const bg=M.background(state);if(state.bonusMode==='three-one')bg.abilities.forEach(id=>scores[id]++);else {if(state.plusTwo)scores[state.plusTwo]+=2;if(state.plusOne)scores[state.plusOne]++;}}catch{}}const selected=state.featSelections?.[0],d=F.catalog[selected?.id],id=selected?.choices?.ability;if(beforeLevel>1&&d?.abilities?.includes(id))scores[id]++;for(const [n,a]of Object.entries(state.progression?.advancements||{})){if(Number(n)>=beforeLevel||Number(n)>P.level(state))continue;if(a.kind==='asi')for(const key of a.abilities||[])if(R.abilities.includes(key))scores[key]++;if(a.kind==='feat'&&F.catalog[a.feat?.id]?.abilities?.includes(a.feat.choices?.ability))scores[a.feat.choices.ability]++;}if(state.classId==='barbarian'&&P.level(state)===20&&beforeLevel>20){scores.str+=4;scores.con+=4;}return scores;}
    function prereqs(at,race=raceOptions()){
     let backgroundSpells=[],ancestry=race;
     try{ancestry=A.resolve(A.deferred(state,{skills:true}));}catch{/* La interfaz aún está completando el origen. */}
     try{if(ancestry)backgroundSpells=M.background(state,{validate:true,race:ancestry})?.spells||[];}catch{}
     return P.previewFeatContext(state,ancestry,at,{scoresAt:scoresNow,backgroundSpells});
    }
    function extraHp(){try{return (M.background(state)?.hpPerLevel||0)+(F.catalog[state.featSelections?.[0]?.id]?.hpPerLevel||0)+(P.subclass(state)?.hpPerLevel||0)+Object.values(state.progression?.advancements||{}).reduce((n,a)=>n+(a.kind==='feat'?F.catalog[a.feat?.id]?.hpPerLevel||0:0),0);}catch{return 0;}}
    function previewDefense(scores,race){const ac=race?M.defense(state,scores,race):R.armorClass({mode:state.defenseMode,armorId:state.armorId,dexterity:scores.dex,constitution:scores.con,wisdom:scores.wis,shield:state.shield});const initialStyle=state.featSelections?.find(f=>f.id==='fighting-initiate')?.choices?.style,changes=Object.entries(state.progression?.choices?.initialFightingStyles||{}).filter(([at])=>Number(at)<=P.level(state)).sort(([a],[b])=>Number(a)-Number(b)),effective=changes.at(-1)?.[1]?.style||initialStyle;if(effective==='defense'&&state.armorId!=='none')ac.value++;if(state.progression?.choices?.style==='defense'&&state.armorId!=='none')ac.value++;if(race?.adaptationChoices&&P.level(state)>=5&&state.raceChoices.adaptation2==='carapace'&&R.armor[state.armorId]?.type!=='heavy')ac.value++;if(P.subclass(state)?.id==='forge'&&P.level(state)>=6&&R.armor[state.armorId]?.type==='heavy')ac.value++;return ac;}
    function resetRace(){if(state.equipmentMode!=='class-kit-2014'){state.armorId='none';state.shield=false;state.weaponId=state.classId==='monk'?'unarmed':'quarterstaff';}state.defenseMode=state.armorId==='none'&&['monk','barbarian'].includes(state.classId)?state.classId:'armor';state.backgroundChoices={languages:[],tools:[],skills:[],spells:{cantrips:[],spell:''}};state.raceChoices={abilities:[],languages:[],skills:[],tools:[],cantrip:'',ancestry:'',size:'',spellAbility:'',bonusMode:'two-one',plusTwo:'',plusOne:'',trainingKind:'',trainingId:'',season:''};state.featSelections=[];state.raceSkillReplacements=[];state.skills=[];state.expertise=[];state.humanSkill='';}


    function refreshNumbers(){
     const current=scoresNow(),race=raceOptions();
     for(const [i,id]of R.abilities.entries()){
      const tile=main.querySelector('[data-ability="'+id+'"]'),value=current[id],mod=value>=1&&value<=30?R.modifier(value):'—';
      if(tile){tile.querySelector('.dnd-ability-final').textContent=T.final+' '+value+' · '+(mod>=0?'+':'')+mod;const down=tile.querySelector('button[aria-label="'+X.decrease(abilityName(id))+'"]'),up=tile.querySelector('button[aria-label="'+X.increase(abilityName(id))+'"]');if(down)down.disabled=state.abilities[id]<=(state.method==='point-buy'?8:1);if(up){up.disabled=state.abilities[id]>=(state.method==='point-buy'?15:30);if(state.method==='point-buy'&&!up.disabled)try{M.abilityBudget({...state,abilities:{...state.abilities,[id]:state.abilities[id]+1}});}catch{up.disabled=true;}}}
      const cells=aside.querySelectorAll('.dnd-preview-abilities dd');if(cells[i])cells[i].textContent=value;
     }
     const points=main.querySelector('.dnd-points');if(points)points.textContent=X.remaining(M.abilityBudget(state).remaining);
     const vitals=aside.querySelectorAll('.dnd-preview-vitals strong');try{if(vitals.length){vitals[0].textContent=R.playerHitDice({classId:state.classId,level:P.level(state),constitution:current.con,extraPerLevel:(race?.hpPerLevel??(state.ancestryRules==='2024'?R.species[state.speciesId]?.hpPerLevel:0)??0)+extraHp()}).hp;vitals[1].textContent=previewDefense(current,race).value;}}catch{if(vitals[0])vitals[0].textContent='—';if(vitals[1])vitals[1].textContent='—';}
    }
    if(step===0&&leveling){
     const p=editing.sheet,l=P.level(state),gain=node('div','dnd-level-gain');
     gain.append(emblem(p.classId),node('strong','',p.name),node('p','',C.classes[p.classId]),node('div','dnd-level-transition',X.levelTransition(p.level,l)));
     let projected='—';try{projected=R.playerHitDice({classId:state.classId,level:l,constitution:scoresNow().con,method:state.progression.hpMethod,rolls:state.progression.hpRolls,extraPerLevel:(raceOptions()?.hpPerLevel||0)+extraHp()}).hp;}catch{}
     gain.append(node('p','',X.levelHp(p.maxHp,projected)),node('p','',X.levelProficiency(R.proficiency(p.level),R.proficiency(l))));
     if(creatingThroughLevels)gain.append(node('p','dnd-level-target',X.levelGoal(creationTarget)));
     main.append(gain);
     const subs=SUB.options(state.classId,l);
     if(subs.length&&!p.features.progression.config.subclassId){main.append(node('h4','',CT.subclass));cards(CT.subclass,subs.map(sub=>[sub.id,SUBT[sub.id]]),state.progression.subclassId,id=>state.progression.subclassId=id,{},'dnd-option-cards',{key:'level-subclass',label:X.searchOption(CT.subclass)});}
     if(P.subclass(state)?.id==='kensei'){const c=state.progression.choices,known=c.kenseiWeapons||[],prior=editing?.sheet?.features?.class?.choices?.kenseiWeapons||[];for(let i=0;i<P.kenseiCount(P.level(state));i++){if(prior[i]){main.append(node('p','', (T.weaponNames?.[prior[i]]||prior[i])));continue;}select('Arma Kensei '+(i+1),[['',T.noSelection],...P.kenseiOptions(i).filter(id=>!known.some((w,n)=>n!==i&&w===id)).map(id=>[id,T.weaponNames?.[id]||id])],known[i],id=>{c.kenseiWeapons??=[];c.kenseiWeapons[i]=id;});}}
    }else if(step===0){
     const records=library.list();
     if(records.length){main.append(node('h4','',X.library));cards(X.library,records.map(p=>[p.id,p.name]),selectedProfile,id=>selectedProfile=id,Object.fromEntries(records.map(p=>[p.id,C.classes[p.sheet.classId]+' · '+CT.level+' '+p.sheet.level])),'dnd-option-cards',{key:'saved-character',label:X.searchOption(X.library)});const selected=records.find(p=>p.id===selectedProfile);if(selected){main.append(button(T.useExisting,()=>close(library.select(selectedProfile))));if(selected.sheet.features?.progression&&selected.sheet.level<20)main.append(button(CT.levelUp,()=>{beginLevelUp(selected);render(true);},'dnd-creator-primary'));}}
     const grid=cards(C.classId,Object.entries(C.classes),state.classId,id=>{
      if(id===state.classId)return;const klass=R.classes[id];state.classId=id;state.progression={...P.initial(),hpMethod:'rolled',hpAttempts:{}};
   if(draft?.sheet?.features?.creation?.input){state=JSON.parse(JSON.stringify(draft.sheet.features.creation.input));editing=draft;}editing=null;dmReceivedArmor=false;state.featSelections=[];state.skills=[];state.expertise=[];state.armorId='none';state.shield=false;state.defenseMode='armor';state.weaponId=id==='monk'?'unarmed':'quarterstaff';
      const priority=[...new Set([...klass.primary,'con','dex',...R.abilities])];if(state.method==='standard-array')[15,14,13,12,10,8].forEach((n,i)=>state.abilities[priority[i]]=n);
     },X.classCopy,'dnd-class-cards');
     [...grid.children].forEach((b,i)=>{const id=Object.keys(C.classes)[i];b.prepend(emblem(id));b.append(node('span','dnd-card-meta',X.primary+': '+R.classes[id].primary.map(abilityName).join(' · ')));});
     if(state.progression&&state.classId){

      const subOptions=SUB.options(state.classId,P.level(state));
      if(subOptions.length){select(CT.subclass,[['',T.noSelection],...subOptions.map(sub=>[sub.id,SUBT[sub.id]])],state.progression.subclassId,id=>state.progression.subclassId=id,true);}
      else main.append(node('p','dnd-creator-hint',CT.futureSubclass(SUB.tiers[state.classId][0])));
      if(P.subclass(state)?.id==='kensei'){const c=state.progression.choices,known=c.kenseiWeapons||[],prior=editing?.sheet?.features?.class?.choices?.kenseiWeapons||[];for(let i=0;i<P.kenseiCount(P.level(state));i++){if(prior[i]){main.append(node('p','', (T.weaponNames?.[prior[i]]||prior[i])));continue;}select('Arma Kensei '+(i+1),[['',T.noSelection],...P.kenseiOptions(i).filter(id=>!known.some((w,n)=>n!==i&&w===id)).map(id=>[id,T.weaponNames?.[id]||id])],known[i],id=>{c.kenseiWeapons??=[];c.kenseiWeapons[i]=id;});}}
      for(const [i,ids]of P.toolSlots(state.classId).entries())select(CT.artisan+' '+(i+1),[['',T.noSelection],...ids.filter(id=>!state.progression.choices.tools.some((v,n)=>n!==i&&v===id)&&!(state.classId==='artificer'&&id==='tinkers')).map(id=>[id,BT.toolNames[id]])],state.progression.choices.tools[i],id=>state.progression.choices.tools[i]=id);
      if(state.classId==='fighter'||['paladin','ranger'].includes(state.classId)&&P.level(state)>=2)styleSelect(CT.style,[['',T.noSelection],...(state.classId==='ranger'?['archery','defense','dueling','two-weapon-fighting']:state.classId==='paladin'?['defense','dueling','great-weapon-fighting','protection']:['archery','defense','dueling','great-weapon-fighting','protection','two-weapon-fighting']).map(id=>[id,FT.styles[id]])],state.progression.choices.style,id=>state.progression.choices.style=id);
     }

    }else if(step===1){
     
     const portrait=node('input');portrait.type='url';portrait.maxLength=2048;portrait.value=state.portraitUrl||'';portrait.placeholder='https://';portrait.autocomplete='off';
     portrait.oninput=()=>{state.portraitUrl=portrait.value.trim();};
     portrait.onchange=()=>{const stage=aside.querySelector('.dnd-portrait-stage');if(stage)paintPortrait(stage,state.portraitUrl);};
     field(X.portrait,portrait);
     const raceEntries=state.ancestryRules==='2014'?Object.keys(A.catalog).map(id=>[id,U.races[id]]):Object.entries(T.speciesNames);
     cards(state.ancestryRules==='2014'?U.race:T.species,raceEntries,state.speciesId,id=>{state.speciesId=id;state.subraceId='';resetRace();},{...X.raceCopy,...ST.raceCopy},'dnd-option-cards',{key:'race',label:X.searchRace,tags:raceTags,meta:id=>X.raceCopy[id]||ST.raceCopy[id]?[]:raceMeta(id)});
     if(state.ancestryRules==='2014'&&state.speciesId){
      const base=A.catalog[state.speciesId];
      if(base.variants)cards(U.subrace,[...(base.optionalVariants?[['','Variante base']]:[]),...Object.keys(base.variants).map(id=>[id,U.variants[id]])],state.subraceId,id=>{state.subraceId=id;resetRace();},{},'dnd-option-cards',{key:'subrace:'+state.speciesId,label:X.searchSubrace});
      let race;try{race=A.options(state.speciesId,state.subraceId,state.raceChoices);}catch{}
      if(race){
       select(CT.culture,[['standard',CT.standardCulture],['tasha',CT.tashaCulture]],state.raceChoices.cultureMode||'standard',id=>{state.raceChoices.cultureMode=id;state.raceChoices.proficiencySwaps={};delete state.raceChoices.originLanguages;state.raceChoices.tools=[];state.skills=[];state.expertise=[];state.raceSkillReplacements=[];});
       if(state.raceChoices.cultureMode==='tasha'){
        main.append(node('p','dnd-creator-hint',CT.cultureHelp));
        const original=race.originalLanguages||race.languages;
        for(let i=0;i<original.length;i++)select(CT.replaceLanguage+' '+(i+1),[...new Set([original[i],...CULT.languages])].map(id=>[id,U.languageNames[id]]),(state.raceChoices.originLanguages||original)[i],id=>{state.raceChoices.originLanguages=state.raceChoices.originLanguages||[...original];state.raceChoices.originLanguages[i]=id;state.backgroundChoices.languages=[];});
        for(const slot of race.cultureSlots||[]){const selected=state.raceChoices.proficiencySwaps?.[slot.key],label=slot.kind==='skills'?skillName(slot.id):T.weaponNames[slot.id]||BT.toolNames[slot.id]||T.armorNames[slot.id]||CT.armorKinds[slot.id]||slot.id;select(CT.replaceProficiency+' · '+label,[['',CT.keepProficiency],...CULT.targets(slot.kind,slot.id).map(t=>[t.kind+':'+t.id,t.kind==='skills'?skillName(t.id):T.weaponNames[t.id]||BT.toolNames[t.id]||t.id])],selected?selected.kind+':'+selected.id:'',value=>{state.raceChoices.proficiencySwaps=state.raceChoices.proficiencySwaps||{};if(!value)delete state.raceChoices.proficiencySwaps[slot.key];else{const [kind,id]=value.split(':');state.raceChoices.proficiencySwaps[slot.key]={kind,id};}state.skills=[];state.expertise=[];state.raceSkillReplacements=[];});}
       }
       if(race.weaponChoices){state.raceChoices.weapons=state.raceChoices.weapons||[];for(let i=0;i<race.weaponChoices;i++)select(U.raceWeapon+' '+(i+1),[['',T.noSelection],...K.groups.martial.filter(id=>!state.raceChoices.weapons.some((v,n)=>n!==i&&v===id)).map(id=>[id,T.weaponNames[id]||KT.name(id)])],state.raceChoices.weapons[i],id=>state.raceChoices.weapons[i]=id);}
       if(race.heritageChoice)select(U.heritage,[['',T.noSelection],...Object.entries(U.heritageOptions).filter(([id])=>race.heritageChoice==='high'?['cantrip','weapons'].includes(id):id!=='cantrip')],state.raceChoices.heritage||'',id=>state.raceChoices.heritage=id);
       if(race.feralChoice)select(U.feral,[['normal',U.normalHeritage],['feral',U.feral]],state.raceChoices.feral?'feral':'normal',id=>state.raceChoices.feral=id==='feral');
       if(race.adaptationChoices){select(U.adaptation,[['',T.noSelection],...Object.entries(U.adaptations).slice(0,3)],state.raceChoices.adaptation||'',id=>{state.raceChoices.adaptation=id;if(state.raceChoices.adaptation2===id)state.raceChoices.adaptation2='';});if(P.level(state)>=5)select(U.adaptation+' 2',[['',T.noSelection],...Object.entries(U.adaptations).filter(([id])=>id!==state.raceChoices.adaptation)],state.raceChoices.adaptation2||'',id=>state.raceChoices.adaptation2=id);}
       if(race.customLineage)select(FT.variableTrait,[['',T.noSelection],['darkvision',FT.vision],['skill',FT.skillTrait]],state.raceChoices.variableTrait,id=>{state.raceChoices.variableTrait=id;state.raceChoices.skills=[];});
       if(state.speciesId==='dragonborn'){const ancestry=select(U.ancestry,[['',T.noSelection],...Object.keys(A.ancestriesFor(race.breathVariant)).map(id=>[id,U.dragonNames[id]+' · '+U.damageTypes[A.ancestriesFor(race.breathVariant)[id][0]]])],state.raceChoices.ancestry,id=>state.raceChoices.ancestry=id);root.FHDndDamageUI?.selected(ancestry,id=>[A.ancestriesFor(race.breathVariant)[id]?.[0]],U.damageTypes);}
       if(race.trainingChoice)select(ST.trainingKind,[['',T.noSelection],['skill',ST.skill],['tool',ST.tool]],state.raceChoices.trainingKind,id=>{state.raceChoices.trainingKind=id;state.raceChoices.skills=[];state.raceChoices.tools=[];});
       if(race.tranceTraining){select(ST.trance,[['',T.noSelection],['weapon',ST.weapon],['tool',ST.tool]],state.raceChoices.trainingKind,id=>{state.raceChoices.trainingKind=id;state.raceChoices.trainingId='';});if(state.raceChoices.trainingKind)select(ST.training,[['',T.noSelection],...(state.raceChoices.trainingKind==='weapon'?SUP.trainingWeapons:SUP.tools).map(id=>[id,T.weaponNames[id]||BT.toolNames[id]])],state.raceChoices.trainingId,id=>state.raceChoices.trainingId=id);}
       for(let i=0;i<race.toolChoices;i++)select((state.speciesId==='dwarf'?U.tools:ST.tool)+' '+(i+1),[['',T.noSelection],...race.toolAllowed.filter(id=>!state.raceChoices.tools.some((v,n)=>n!==i&&v===id)).map(id=>[id,id.startsWith('weapon:')?T.weaponNames[id.slice(7)]||KT.name(id.slice(7)):U.toolNames[id]||BT.toolNames[id]])],state.raceChoices.tools[i],id=>state.raceChoices.tools[i]=id);
       if(race.sizeChoices)select(ST.size,[['',T.noSelection],...race.sizeChoices.map(id=>[id,U.sizes[id]])],state.raceChoices.size,id=>state.raceChoices.size=id);
       if(race.seasonChoice)select(ST.season,[['',T.noSelection],...SUP.seasons.map(id=>[id,ST.seasons[id]])],state.raceChoices.season,id=>state.raceChoices.season=id);
       if(race.spellAbilityChoice)select(ST.spellAbility,[['',T.noSelection],...['int','wis','cha'].map(id=>[id,abilityName(id)])],state.raceChoices.spellAbility,id=>state.raceChoices.spellAbility=id);
       if(race.cantripChoices)select(ST.cantrip,[['',T.noSelection],...race.cantripChoices.map(id=>[id,U.spellNames[id]])],state.raceChoices.cantrip,id=>state.raceChoices.cantrip=id);


       for(let i=0;i<race.extraLanguages;i++)select(U.languages+' '+(i+1),[['',T.noSelection],...(race.languageAllowed||A.languages).filter(id=>!race.languages.includes(id)&&!state.raceChoices.languages.some((v,n)=>n!==i&&v===id)).map(id=>[id,U.languageNames[id]])],state.raceChoices.languages[i],id=>state.raceChoices.languages[i]=id);
       main.append(node('p','dnd-creator-hint',U.languages+': '+race.languages.map(id=>U.languageNames[id]).join(', ')));
       if(race.cantripChoice)select(U.cantrip,[['',T.noSelection],...A.cantrips.map(id=>[id,U.spellNames[id]])],state.raceChoices.cantrip,id=>state.raceChoices.cantrip=id);
       
      }

     }
    }else if(step===2){
     const bgEntries=state.backgroundRules==='2014'?Object.keys(B.all).map(id=>[id,BT.names[id]]):Object.entries(T.backgroundNames);
     cards(T.background,bgEntries,state.backgroundId,id=>{state.backgroundId=id;state.backgroundChoices={languages:[],tools:[],skills:[],spells:{cantrips:[],spell:''}};state.plusTwo=state.plusOne='';state.skills=[];state.expertise=[];state.raceChoices.skills=[];state.raceSkillReplacements=[];},{},'dnd-option-cards',{key:'background',label:X.searchBackground,meta:backgroundMeta,tags:backgroundTags});
     if(state.backgroundId){const name=node('input');name.type='text';name.maxLength=100;name.value=state.name;name.autocomplete='off';name.oninput=()=>{state.name=name.value;const title=aside.querySelector('.dnd-preview-name');if(title)title.textContent=state.name.trim()||X.character;};field(T.name,name);}
     if(state.backgroundRules==='2014'&&state.backgroundId){
      const rawBg=B.options(state.backgroundId);if(rawBg.coverChoice){const c=state.backgroundChoices;select('Gremio de cobertura',[['',T.noSelection],...Object.keys(B.all).filter(id=>id!=='dimir-operative'&&B.options(id).source==='ravnica').map(id=>[id,BT.names[id]])],c.cover||'',id=>{c.cover=id;c.coverGear=[];c.coverTool='';});if(c.cover){const cover=B.options(c.cover);if(cover.equipment.some(id=>id==='chosen-instrument'||id==='chosen-artisan-tools'))select('Objeto de cobertura',[['',T.noSelection],...B.toolOptions(cover,0).map(id=>[id,KT.name(id)])],c.coverTool||'',id=>c.coverTool=id);c.coverGear=c.coverGear||[];(cover.gearChoices||[]).forEach((ids,i)=>select('Equipo de cobertura '+(i+1),[['',T.noSelection],...ids.map(id=>[id,KT.name(id)])],c.coverGear[i],id=>c.coverGear[i]=id));}}if(rawBg.featMode){const c=state.backgroundChoices.featChoices||(state.backgroundChoices.featChoices={}),mode=rawBg.featMode,spellName=id=>CT.spellNames[id]||FT.spells[id]||id;const pick=(label,ids,key,labels=id=>id)=>select(label,[['',T.noSelection],...ids.map(id=>[id,labels(id)])],c[key]||'',id=>c[key]=id);
        if(['college','moon','plane','rune'].includes(mode))pick('Atributo de lanzamiento',['int','wis','cha'],'ability',abilityName);
        const multi=(label,ids,key,n)=>{c[key]=c[key]||[];for(let i=0;i<n;i++)select(label+' '+(i+1),[['',T.noSelection],...ids.filter(id=>!c[key].some((v,k)=>k!==i&&v===id)).map(id=>[id,spellName(id)])],c[key][i],id=>c[key][i]=id);};
        if(mode==='college'){multi('Truco',rawBg.cantripChoices,'cantrips',2);pick('Conjuro de nivel 1',Object.values(DATA.spells).filter(s=>s.level===1&&s.classes.some(k=>rawBg.spellClasses.includes(k))).map(s=>s.id),'spell',spellName);}
        if(mode==='moon'){select('Luna',[['',T.noSelection],...Object.keys(B.moons).map(id=>[id,id[0].toUpperCase()+id.slice(1)])],c.moon||'',id=>{c.moon=id;c.spells=[];});pick('Truco',Object.values(DATA.spells).filter(s=>!s.level&&s.classes.includes('wizard')).map(s=>s.id),'cantrip',spellName);if(c.moon)multi('Conjuro',B.moons[c.moon],'spells',2);}
        if(mode==='plane')pick('Plano',Object.keys(B.planes),'plane',id=>({chaotic:'Caótico',evil:'Maligno',good:'Benigno',lawful:'Legal',outlands:'Tierras Exteriores'})[id]);
        if(mode==='giant')pick('Tipo de gigante',['cloud','fire','frost','hill','stone','storm'],'giant',id=>({cloud:'Nube',fire:'Fuego',frost:'Escarcha',hill:'Colina',stone:'Piedra',storm:'Tormenta'})[id]);
        if(mode==='rune')pick('Runa',B.runes,'rune',spellName);
       }if(rawBg.houseChoice)select('Casa',[['',T.noSelection],...Object.keys(B.houses).map(id=>[id,id[0].toUpperCase()+id.slice(1)])],state.backgroundChoices.house||'',id=>{state.backgroundChoices.house=id;state.backgroundChoices.tools=[];state.backgroundChoices.toolReplacements=[];});if(rawBg.featOptions)select('Dote de trasfondo',[['',T.noSelection],...rawBg.featOptions.map(id=>[id,FT.names[id]||id])],state.backgroundChoices.featSelection?.id||'',id=>state.backgroundChoices.featSelection={id,choices:{}});if(rawBg.trainingChoice)select('Competencia comercial',[['',T.noSelection],['tool','Herramienta'],['language','Idioma adicional']],state.backgroundChoices.trainingMode||'',id=>{state.backgroundChoices.trainingMode=id;state.backgroundChoices.tools=[];state.backgroundChoices.languages=[];state.backgroundChoices.toolReplacements=[];});const bg=B.configure(rawBg,state.backgroundChoices);let race=null;try{race=A.options(state.speciesId,state.subraceId,state.raceChoices);}catch{}
      if(bg.requiresExoticLanguage)main.append(node('p','dnd-creator-hint',ST.exoticHelp));
      if(bg.skillChoices)checkList(ST.backgroundSkills,bg.skillAllowed,state.backgroundChoices.skills||[],values=>{state.backgroundChoices.skills=values;state.skills=[];state.expertise=[];state.raceChoices.skills=[];},[],bg.skillChoices);
      if(bg.spellChoice){const spells=state.backgroundChoices.spells||{cantrips:[],spell:''};for(let i=0;i<2;i++)select(ST.backgroundCantrips+' '+(i+1),[['',T.noSelection],...SUP.clericCantrips.filter(id=>!spells.cantrips.some((v,n)=>n!==i&&v===id)).map(id=>[id,U.spellNames[id]])],spells.cantrips[i],id=>{spells.cantrips[i]=id;state.backgroundChoices.spells=spells;});select(ST.backgroundSpell,[['',T.noSelection],...SUP.clericSpells.map(id=>[id,U.spellNames[id]])],spells.spell,id=>{spells.spell=id;state.backgroundChoices.spells=spells;});}

      const knownLanguages=[...(race?.languages||[]),...state.raceChoices.languages],knownTools=[...(race?.tools||[]),...state.raceChoices.tools,...P.baseTools(state)];
      const duplicateTools=bg.tools.filter(id=>knownTools.includes(id)),replacements=(state.backgroundChoices.toolReplacements||[]).slice(0,duplicateTools.length).map(id=>knownTools.includes(id)||bg.tools.includes(id)||state.backgroundChoices.tools.includes(id)?'':id);state.backgroundChoices.toolReplacements=replacements;if(duplicateTools.length){for(let i=0;i<duplicateTools.length;i++)select(ST.replaceTool+' '+(i+1),[['',T.noSelection],...SUP.tools.filter(id=>!knownTools.includes(id)&&!bg.tools.includes(id)&&!state.backgroundChoices.tools.includes(id)&&!replacements.some((v,n)=>n!==i&&v===id)).map(id=>[id,BT.toolNames[id]])],replacements[i],id=>{replacements[i]=id;state.backgroundChoices.toolReplacements=replacements;});}
      for(let i=0;i<bg.toolSlots.length;i++)select(BT.tools+' '+(i+1),[['',T.noSelection],...B.toolOptions(bg,i).filter(id=>!knownTools.includes(id)&&!bg.tools.includes(id)&&!state.backgroundChoices.tools.some((v,n)=>n!==i&&(v===id||bg.distinctToolGroups&&B.toolCategory(v)===B.toolCategory(id)))).map(id=>[id,BT.toolNames[id]])],state.backgroundChoices.tools[i],id=>state.backgroundChoices.tools[i]=id);
      for(let i=0;i<bg.languageCount;i++)select(BT.languages+' '+(i+1),[['',T.noSelection],...B.languageOptions(bg,i,knownLanguages,A.languages).filter(id=>!knownLanguages.includes(id)&&!state.backgroundChoices.languages.some((v,n)=>n!==i&&v===id)).map(id=>[id,U.languageNames[id]])],state.backgroundChoices.languages[i],id=>state.backgroundChoices.languages[i]=id);
      if(bg.gearChoices){state.backgroundChoices.gear=state.backgroundChoices.gear||[];bg.gearChoices.forEach((ids,i)=>select('Equipo de trasfondo '+(i+1),[['',T.noSelection],...ids.map(id=>[id,KT.name(id)])],state.backgroundChoices.gear[i],id=>state.backgroundChoices.gear[i]=id));}
     }
    }else if(step===3&&!leveling){
     cards(T.method,Object.entries(X.methods).map(([id,v])=>[id,v[0]]),state.method,id=>{
      if(id===state.method)return;if(Object.values(state.abilityAttempts||{}).some(e=>e.rolls.length===3))return;state.method=id;selectedAbility=null;selectedRoll=null;confirmRoll=null;
      if(id==='point-buy')state.abilities=Object.fromEntries(R.abilities.map(k=>[k,8]));
      else if(id==='custom')state.abilities=Object.fromEntries(R.abilities.map(k=>[k,10]));
      else if(id==='rolled-4d6'){
        if(!state.abilityRolls)state.abilityAttempts=state.abilityAttempts||{};
        if(state.abilityAttempts)syncRollScores();else state.abilities=Object.fromEntries(R.abilities.map((k,i)=>[k,state.abilityRolls?.[i]?.value??10]));
       }
      else state.abilities=M.initial().abilities;
     },Object.fromEntries(Object.entries(X.methods).map(([id,v])=>[id,v[1]])),'dnd-method-cards');
     const legacyRolls=state.method==='rolled-4d6'&&Array.isArray(state.abilityRolls)&&!state.abilityAttempts;
     const pooledRolls=state.method==='rolled-4d6'&&!legacyRolls;
     if(pooledRolls){
      state.abilityAttempts=state.abilityAttempts||{};
      const mapping=rollMapping(),immutable=!!editing&&P.level(state)>editing.sheet.level;
      if(Object.values(state.abilityAttempts).some(e=>e.rolls.length===3))for(const card of main.querySelectorAll('.dnd-method-cards button'))if(card.getAttribute('aria-pressed')!=='true')card.disabled=true;
      if(!R.abilities.every(id=>state.abilityAttempts[id]?.rolls.length)){
       const all=button(X.rollAll,()=>{for(const id of R.abilities)if(!state.abilityAttempts[id]?.rolls.length)state.abilityAttempts[id]=V.rollAttempt();syncRollScores();render();},'dnd-roll-button');all.disabled=immutable;main.append(all);
      }
      const rollPool=node('div','dnd-creator-abilities dnd-roll-pool');main.append(rollPool);
      R.abilities.forEach((id,i)=>{
       const entry=state.abilityAttempts[id];if(!entry?.rolls.length)return;
       const locked=entry.rolls.length===3,tile=node('section','dnd-ability-tile dnd-roll-slot');tile.dataset.roll=id;
       const owner=R.abilities.find(k=>mapping[k]===id);
       const choose=button(entry.rolls[entry.selected].value,()=>{selectedRoll=selectedRoll===id?null:id;render();},'dnd-ability-value'+(selectedRoll===id?' is-selected':''));choose.setAttribute('aria-label',X.rollSlot(i+1)+' · '+entry.rolls[entry.selected].value);choose.setAttribute('aria-pressed',String(selectedRoll===id));choose.disabled=immutable;
       tile.append(node('h4','',X.rollSlot(i+1)),choose,node('small','dnd-roll-count',locked?X.rollPermanent:X.rollCount(entry.rolls.length)));
       if(owner)tile.append(node('small','dnd-roll-owner',abilityName(owner)));
       const history=node('div','dnd-attribute-attempts');
       entry.rolls.forEach((row,index)=>{
        const pick=button('',()=>{state.abilityAttempts[id]=V.chooseAttempt(entry,index);syncRollScores();render();},'dnd-attempt'+(entry.selected===index?' is-selected':''));
        pick.setAttribute('aria-label',X.rollSlot(i+1)+' · '+X.rollAttempt(index+1,row.value));pick.setAttribute('aria-pressed',String(entry.selected===index));pick.disabled=locked||immutable;
        const dice=node('span','dnd-attempt-dice');row.dice.forEach((n,j)=>dice.append(node(j===row.discardIndex?'del':'span','',n)));pick.append(node('span','',X.rollAttempt(index+1,row.value)),dice);history.append(pick);
       });tile.append(history);
       if(!locked&&!immutable){
        const roll=()=>{state.abilityAttempts[id]=V.rollAttempt(entry);syncRollScores();confirmRoll=null;render();};
        if(confirmRoll===id){const warning=node('div','dnd-roll-warning');warning.append(node('p','',X.rollWarning),button(X.rollConfirm,roll,'dnd-final-roll'),button(T.cancel,()=>{confirmRoll=null;render();}));tile.append(warning);}
        else tile.append(button(entry.rolls.length===2?X.rollThird:X.rollAttribute,()=>{if(entry.rolls.length===2){confirmRoll=id;render();}else roll();},'dnd-attribute-roll'));
       }
       rollPool.append(tile);
      });
      if(selectedRoll)main.append(node('p','dnd-creator-hint',X.selectedValue(state.abilityAttempts[selectedRoll].rolls[state.abilityAttempts[selectedRoll].selected].value)));
     }
     const usesPool=state.method==='standard-array'||legacyRolls,canAssign=true;
     if(usesPool&&canAssign){main.append(node('p','dnd-creator-hint',selectedAbility?X.selectedValue(state.abilities[selectedAbility]):X.chooseValue));const pool=node('div','dnd-value-pool');pool.setAttribute('role','group');pool.setAttribute('aria-label',T.method);
      R.abilities.forEach((id,i)=>{const b=button(state.abilities[id],()=>{selectedAbility=selectedAbility===id?null:id;render();},selectedAbility===id?'is-selected':'');b.setAttribute('aria-label',X.token(state.abilities[id],i));b.setAttribute('aria-pressed',String(selectedAbility===id));pool.append(b);});main.append(pool);}
     if(state.method==='point-buy')main.append(node('output','dnd-points',X.remaining(M.abilityBudget(state).remaining)));
     const grid=node('div','dnd-creator-abilities');main.append(grid);const scores=scoresNow();
     for(const id of R.abilities){const tile=node('section','dnd-ability-tile');tile.dataset.ability=id;tile.append(statIcon(id),node('h4','',X.abilityCopy[id]));
      if(pooledRolls){
       const mapping=rollMapping(),slot=mapping[id],entry=state.abilityAttempts[slot],immutable=!!editing&&P.level(state)>editing.sheet.level;
       const assign=button(entry?.rolls.length?state.abilities[id]:'—',()=>{
        if(!selectedRoll){selectedRoll=slot;render();return;}
        const previous=R.abilities.find(k=>mapping[k]===selectedRoll);mapping[previous]=slot;mapping[id]=selectedRoll;selectedRoll=null;syncRollScores();render();
       },'dnd-ability-value'+(selectedRoll===slot?' is-selected':''));
       assign.disabled=immutable||!R.abilities.every(k=>state.abilityAttempts[k]?.rolls.length);assign.setAttribute('aria-label',X.selectedForSwap(abilityName(id)));tile.append(assign);
       if(entry?.rolls.length)tile.append(node('small','dnd-roll-owner',X.rollSlot(R.abilities.indexOf(slot)+1)));
       }else if(usesPool){const b=button(state.abilities[id],()=>{if(!selectedAbility)selectedAbility=id;else{const n=state.abilities[id];state.abilities[id]=state.abilities[selectedAbility];state.abilities[selectedAbility]=n;selectedAbility=null;}render();},'dnd-ability-value'+(selectedAbility===id?' is-selected':''));b.disabled=!canAssign;b.setAttribute('aria-label',selectedAbility?X.assign(state.abilities[selectedAbility],abilityName(id)):X.selectedForSwap(abilityName(id)));tile.append(b);}
      else{const controls=node('div','dnd-ability-controls'),n=state.abilities[id];
       const adjust=delta=>{const next=state.abilities[id]+delta;if(state.method==='point-buy'){const test={...state,abilities:{...state.abilities,[id]:next}};M.abilityBudget(test);}state.abilities[id]=next;render();};
       const minus=button('−',()=>adjust(-1));minus.setAttribute('aria-label',X.decrease(abilityName(id)));minus.disabled=n<=(state.method==='point-buy'?8:1);
       const plus=button('+',()=>adjust(1));plus.setAttribute('aria-label',X.increase(abilityName(id)));plus.disabled=n>=(state.method==='point-buy'?15:30);
       if(state.method==='point-buy'&&!plus.disabled){try{M.abilityBudget({...state,abilities:{...state.abilities,[id]:n+1}});}catch{plus.disabled=true;}}
       const input=node('input');input.type='number';input.min=state.method==='point-buy'?'8':'1';input.max=state.method==='point-buy'?'15':'30';input.value=n;input.setAttribute('aria-label',abilityName(id));input.oninput=()=>{const value=Number(input.value);if(!input.value.trim()||!Number.isSafeInteger(value)||value<Number(input.min)||value>Number(input.max))return;try{if(state.method==='point-buy')M.abilityBudget({...state,abilities:{...state.abilities,[id]:value}});state.abilities[id]=value;refreshNumbers();}catch{}};input.onchange=()=>{const value=Number(input.value);if(!Number.isSafeInteger(value)||value<Number(input.min)||value>Number(input.max)){input.value=state.abilities[id];return;}try{if(state.method==='point-buy')M.abilityBudget({...state,abilities:{...state.abilities,[id]:value}});state.abilities[id]=value;render();}catch(e){input.value=state.abilities[id];showError(e);}};controls.append(minus,input,plus);tile.append(controls);
      }
      const unrolled=state.method==='rolled-4d6'&&!legacyRolls&&!state.abilityAttempts[rollMapping()[id]]?.rolls.length;const final=scores[id],mod=final>=1&&final<=30?R.modifier(final):'—';tile.append(node('span','dnd-ability-final',unrolled?'—':T.final+' '+final+' · '+(mod>=0?'+':'')+mod),node('small','',final!==state.abilities[id]?X.raceBonus(final-state.abilities[id]):X.base));grid.append(tile);
     }
     if(state.method==='custom'){const note=node('textarea');note.rows=2;note.maxLength=300;note.placeholder=BT.customPlaceholder;note.value=state.customNote;note.oninput=()=>{state.customNote=note.value;};field(BT.customNote,note);}
     if(state.ancestryRules==='2014'){
      const race=A.options(state.speciesId,state.subraceId,state.raceChoices);
      const bonuses=A.abilityBonuses(race,state.raceChoices,false);if(Object.keys(bonuses).length)main.append(node('p','',U.raceBonuses+': '+Object.entries(bonuses).map(([id,n])=>abilityName(id)+' +'+n).join(', ')));
      if(!race.flexibleAbilities&&!race.customLineage)select(FT.originMode,[['standard',FT.standardOrigin],['tasha',FT.tashaOrigin]],state.raceChoices.originMode||'standard',id=>{state.raceChoices.originMode=id;state.raceChoices.originAbilities=[];});
      if(race.customLineage)select(ST.plusTwo,[['',T.noSelection],...R.abilities.map(id=>[id,abilityName(id)])],state.raceChoices.plusTwo,id=>state.raceChoices.plusTwo=id);
      if(race.customizedOrigin){const increases=[...Object.values(race.bonuses),...Array(race.abilityChoices).fill(1)];for(let i=0;i<increases.length;i++)select(FT.originAttribute(increases[i])+' · '+(i+1),[['',T.noSelection],...R.abilities.filter(id=>!state.raceChoices.originAbilities?.some((v,n)=>n!==i&&v===id)).map(id=>[id,abilityName(id)])],state.raceChoices.originAbilities?.[i],id=>{state.raceChoices.originAbilities=state.raceChoices.originAbilities||[];state.raceChoices.originAbilities[i]=id;});}
      if(race.flexibleAbilities){
       select(ST.increases,[['two-one',ST.twoOne],['three-one',ST.threeOne]],state.raceChoices.bonusMode||'two-one',id=>{state.raceChoices.bonusMode=id;state.raceChoices.abilities=[];state.raceChoices.plusTwo='';state.raceChoices.plusOne='';});
       if(state.raceChoices.bonusMode==='three-one'){for(let i=0;i<3;i++)select(ST.oneEach+' '+(i+1),[['',T.noSelection],...R.abilities.filter(id=>!state.raceChoices.abilities.some((v,n)=>n!==i&&v===id)).map(id=>[id,abilityName(id)])],state.raceChoices.abilities[i],id=>state.raceChoices.abilities[i]=id);}
       else {select(ST.plusTwo,[['',T.noSelection],...R.abilities.map(id=>[id,abilityName(id)])],state.raceChoices.plusTwo,id=>state.raceChoices.plusTwo=id);select(ST.plusOne,[['',T.noSelection],...R.abilities.filter(id=>id!==state.raceChoices.plusTwo).map(id=>[id,abilityName(id)])],state.raceChoices.plusOne,id=>state.raceChoices.plusOne=id);}
      }
      for(let i=0;i<(race.customizedOrigin?0:race.abilityChoices);i++)select((race.featSlots?FT.originAttribute(1):U.abilityChoices)+' '+(i+1),[['',T.noSelection],...R.abilities.filter(id=>(race.abilityAllowed||R.abilities.filter(a=>a!=='cha')).includes(id)&&!state.raceChoices.abilities.some((v,n)=>n!==i&&v===id)).map(id=>[id,abilityName(id)])],state.raceChoices.abilities[i],id=>state.raceChoices.abilities[i]=id);
     }else {
     select(T.increase,[['two-one',T.twoOne],['three-one',T.threeOne]],state.bonusMode,id=>state.bonusMode=id);
     if(state.bonusMode==='two-one'){
      const bonus=[['',T.noSelection],...M.background(state).abilities.map(k=>[k,abilityName(k)])];
      select(T.plusTwo,bonus,state.plusTwo,id=>state.plusTwo=id);select(T.plusOne,bonus,state.plusOne,id=>state.plusOne=id);
     }
     }
    }else if(step===4&&!leveling){
     const klass=R.classes[state.classId],bg=M.background(state);
     main.append(node('p','',T.backgroundSkills+': '+bg.skills.map(skillName).join(', ')));
     const context=M.skillContext(state),race=state.ancestryRules==='2014'?A.options(state.speciesId,state.subraceId,state.raceChoices):null;
     if(race?.skills.length)main.append(node('p','',U.raceSkills+': '+race.skills.map(skillName).join(', ')));
     checkList(T.skills(klass.skillCount),klass.skills,state.skills,values=>{state.skills=values;const occupied=[...context.fixed,...values];state.raceChoices.skills=(state.raceChoices.skills||[]).filter(id=>race?.skillAllowed||!occupied.includes(id));occupied.push(...state.raceChoices.skills);state.raceSkillReplacements=state.raceSkillReplacements.filter(id=>!occupied.includes(id));occupied.push(...state.raceSkillReplacements);if(occupied.includes(state.humanSkill))state.humanSkill='';state.expertise=state.expertise.filter(id=>occupied.includes(id)||id===state.humanSkill);if(state.progression)state.progression.choices.expertise=(state.progression.choices.expertise||[]).filter(id=>(occupied.includes(id)||id===state.humanSkill)&&!state.expertise.includes(id));},context.fixed,klass.skillCount);
     const known=[...context.fixed,...state.skills];
     if(race?.skillChoices)checkList(state.speciesId==='half-elf'?U.skillChoices:ST.skillChoices,(race.skillAllowed||R.skillIds).filter(id=>race.skillAllowed||!known.includes(id)),state.raceChoices.skills,values=>{state.raceChoices.skills=values;const occupied=[...context.fixed,...state.skills,...values];state.raceSkillReplacements=state.raceSkillReplacements.filter(id=>!occupied.includes(id));state.expertise=state.expertise.filter(id=>occupied.includes(id)||state.raceSkillReplacements.includes(id));},[],race.skillChoices);
     known.push(...(race?state.raceChoices.skills:[]).filter(id=>!known.includes(id)));
     state.raceSkillReplacements=state.raceSkillReplacements.filter(id=>!known.includes(id)).slice(0,context.duplicates);if(race&&context.duplicates)checkList(U.replacements,R.skillIds.filter(id=>!known.includes(id)),state.raceSkillReplacements,values=>{state.raceSkillReplacements=values;state.expertise=[];},[],context.duplicates);
     known.push(...state.raceSkillReplacements);
     if(!race&&state.speciesId==='human')select(T.humanSkill,[['',T.noSelection],...R.skillIds.filter(id=>!known.includes(id)).map(id=>[id,skillName(id)])],state.humanSkill,id=>{state.humanSkill=id;state.expertise=[];});
     if(state.classId==='rogue'&&state.skills.length===klass.skillCount)checkList(T.expertise,[...known,...(state.humanSkill?[state.humanSkill]:[])],state.expertise,values=>state.expertise=values,[],2);
    }else if(step===5){
     const equipment=M.equipment(state),availableWeapons=M.weaponCatalog(equipment.race),usesKit=state.equipmentMode==='class-kit-2014';let kit=null;
     if(usesKit){kit=currentKit();main.append(node('h4','',KT.title),node('p','dnd-creator-hint',KT.intro));
      for(const slot of K.slots(state.classId,state.backgroundId)){
       const selected=state.equipmentChoices[slot.id],available=slot.options.filter(o=>K.available(o,state.classId,kitContext()));main.append(node('h4','',KT.slots[slot.id]));
       cards(KT.slots[slot.id],available.map(o=>[o.id,KT.quantity(KT.name(o.id),o.group?o.count:o.items.length===1?o.items[0][1]:1)]),selected.option,id=>{const o=available.find(o=>o.id===id);state.equipmentChoices[slot.id]={option:id,picks:o.group?Array(o.count).fill(K.groups[o.group][0]):[]};},{},'dnd-kit-options');
       const choice=available.find(o=>o.id===selected.option);if(choice?.group)for(let i=0;i<choice.count;i++)select(KT.slots[slot.id]+' · '+KT.pick(i+1),K.groups[choice.group].map(id=>[id,KT.name(id)]),selected.picks[i],id=>state.equipmentChoices[slot.id].picks[i]=id);
      }
      main.append(node('h4','',KT.equipped));
     }
     const owned=levelingInventory()||kit?.inventory;
     if(levelingInventory()){
      const confirmed=node('input');confirmed.type='checkbox';confirmed.checked=dmReceivedArmor;
      confirmed.onchange=()=>{dmReceivedArmor=confirmed.checked;render();};
      field('El DM confirmó la entrega de armadura o escudo',confirmed);
      main.append(node('p','dnd-creator-hint','Equipa lo que ya tienes. Si el DM confirmó una entrega, la pieza que elijas se registrará en tu inventario al guardar. La dote no concede equipo.'));
     }
     main.append(node('h4','',T.armor));cards(T.armor,Object.entries(R.armor).filter(([id,a])=>a.type==='none'||!equipment.race?.naturalArmor?.always&&equipment.armor.includes(a.type)&&(!usesKit||dmReceivedArmor||K.ownedArmor(owned).includes(id))).map(([id])=>[id,T.armorNames[id]]),state.armorId,id=>{state.armorId=id;state.defenseMode=id==='none'&&['barbarian','monk'].includes(state.classId)?state.classId:'armor';if(state.defenseMode==='monk')state.shield=false;}, {},'dnd-equipment-cards');
     if(equipment.armor.includes('shield')&&(!usesKit||dmReceivedArmor||K.hasShield(owned))&&!M.weaponCatalog(kitContext().race)[state.weaponId]?.twoHanded&&state.defenseMode!=='monk'){const e=node('input');e.type='checkbox';e.checked=state.shield;e.onchange=()=>{state.shield=e.checked;render();};field(T.shield,e);}
     if(state.armorId==='none'&&(['monk','barbarian'].includes(state.classId)||equipment.race?.naturalArmor||P.subclass(state)?.naturalArmor)&&!equipment.race?.naturalArmor?.always)cards(T.formula,[['armor',T.armorModes.armor],...(['monk','barbarian'].includes(state.classId)?[[state.classId,T.armorModes[state.classId]]]:[]),...(equipment.race?.naturalArmor?[['racial',ST.racialDefense]]:[]),...(P.subclass(state)?.naturalArmor?[['draconic',CT.draconicDefense]]:[])],state.defenseMode,id=>{state.defenseMode=id;if(id==='monk')state.shield=false;},{},'dnd-method-cards');
     main.append(node('h4','',T.weapon));cards(T.weapon,Object.keys(availableWeapons).filter(id=>equipment.race?.naturalAttacks?.some(a=>a.id===id)||(usesKit?(K.ownedWeapons(kit.inventory).includes(id)||state.classId==='monk'&&id==='unarmed'):M.weaponAllowed(state.classId,id,equipment.race))).map(id=>[id,T.weaponNames[id]]),state.weaponId,id=>{state.weaponId=id;if(availableWeapons[id].twoHanded)state.shield=false;},Object.fromEntries(Object.entries(availableWeapons).map(([id,w])=>[id,'Daño base '+diceRange(w.count||1,w.die)+' · '+w.range+' '+T.feet+(usesKit&&id!=='unarmed'&&!w.natural&&!K.proficient(state.classId,id,equipment.race)?' · '+KT.notTrained:'')])),'dnd-equipment-cards');
    }
    function featFields(selection,prefix='',gainedAt=1){
     const definition=F.catalog[selection?.id];if(!definition)return;const choices=selection.choices||(selection.choices={}),origin=raceOptions();

      main.append(node('strong','',FT.names[selection.id]),node('p','',rangeCopy(FT.copy[selection.id])));
      const skills=[...M.skillContext(state).fixed,...state.skills,...state.raceChoices.skills,...state.raceSkillReplacements];
      if(definition.skill){
       const allowed=definition.skillAllowed||R.skillIds,available=allowed.filter(id=>!skills.includes(id));
       const options=selection.id==='squat-nimbleness'&&!available.length?allowed:available;
       select(prefix+FT.skill,[['',T.noSelection],...options.map(id=>[id,skillName(id)])],choices.skill,id=>{choices.skill=id;choices.expertise='';});
      }
      if(definition.expertise)select(prefix+FT.expertise,[['',T.noSelection],...[...skills,...(choices.skill?[choices.skill]:[])].filter(id=>!state.expertise.includes(id)).map(id=>[id,skillName(id)])],choices.expertise,id=>choices.expertise=id);
      const knownTools=[...(origin.tools||[]),...state.raceChoices.tools,...(M.background(state).tools||[]),...state.backgroundChoices.tools,...P.baseTools(state)];
      if(definition.tool)select(prefix+FT.tool,[['',T.noSelection],...SUP.tools.filter(id=>!knownTools.includes(id)&&(selection.id!=='artificer-initiate'||B.toolGroups.artisan.includes(id))).map(id=>[id,BT.toolNames[id]])],choices.tool,id=>choices.tool=id);
      if(definition.language){const known=[...origin.languages,...state.raceChoices.languages,...state.backgroundChoices.languages];select(prefix+FT.language,[['',T.noSelection],...A.languages.filter(id=>!known.includes(id)&&!['aquan','gith'].includes(id)).map(id=>[id,U.languageNames[id]])],choices.language,id=>choices.language=id);}
      const spellName=id=>FT.spells[id]||U.spellNames[id]||id;
      if(definition.cantripList)select(prefix+FT.cantrip,[['',T.noSelection],...F.cantripLists[definition.cantripList].map(id=>[id,spellName(id)])],choices.cantrip,id=>choices.cantrip=id);
      if(definition.spellList)select(prefix+FT.spell,[['',T.noSelection],...F.spellLists[definition.spellList].map(id=>[id,spellName(id)])],choices.spell,id=>choices.spell=id);
      if(definition.style){
       const initialStyle=gainedAt===1&&state.featSelections.includes(selection)&&state.progression;
       const locked=initialStyle&&editing?.sheet.features.creation.input.featSelections?.some(f=>f.id==='fighting-initiate')&&P.level(state)>editing.sheet.level;
       if(locked){
        main.append(node('p','',FT.style+': '+(FT.styles[choices.style]||choices.style)),node('p','',FT.styleCopy[choices.style]));
        if(choices.style==='superior-technique')main.append(node('p','',FT.maneuver+': '+(FT.maneuvers[choices.maneuver]||choices.maneuver)));
       }else{
        styleSelect(prefix+FT.style,[['',T.noSelection],...F.styles.map(id=>[id,FT.styles[id]])],choices.style,id=>{choices.style=id;delete choices.maneuver;});
        if(choices.style==='superior-technique')select(prefix+FT.maneuver,[['',T.noSelection],...Object.entries(FT.maneuvers)],choices.maneuver,id=>choices.maneuver=id);
       }
       if(initialStyle&&choices.style&&step===4){
        const c=state.progression.choices,changes=c.initialFightingStyles||(c.initialFightingStyles={});
        let current=choices.style;
        for(const at of P.asiLevels(state.classId,P.level(state))){
         const change=changes[at],label=FT.names[selection.id]+' · '+CT.level+' '+at+' · ';
         if(!editing||at>editing.sheet.level){
          const classStyle=state.classId==='fighter'||['paladin','ranger'].includes(state.classId)?c.style:null;
          styleSelect(label+FT.style,[['','Conservar '+(FT.styles[current]||current)],...F.styles.filter(id=>id!==current&&id!==classStyle).map(id=>[id,FT.styles[id]])],change?.style||'',id=>{if(id)changes[at]={style:id};else delete changes[at];},current);
          if(change?.style==='superior-technique')select(label+FT.maneuver,[['',T.noSelection],...Object.entries(FT.maneuvers)],change.maneuver,id=>change.maneuver=id);
         }
         if(change?.style)current=change.style;
        }
       }
      }
      if(definition.invocation){
       const list=(at)=>F.invocationOptions(state.classId,at,{...state.progression?.choices,subclassId:state.progression?.subclassId});
       const label=id=>FT.invocations[id]||CT.invocationNames[id]||id;
       let effective=choices.invocation,book=choices;
       if(editing&&P.level(state)>editing.sheet.level&&gainedAt<=editing.sheet.level){
        const options=state.progression.choices,active=editing.sheet.features.feats?.find(f=>f.id==='eldritch-adept')?.invocation||choices.invocation;
        main.append(node('p','dnd-creator-hint','Al subir de nivel puedes conservar o sustituir esta invocación. Los requisitos de las invocaciones restringidas se aplican al brujo.'));
        select(prefix+'Invocación al subir de nivel',list(P.level(state)).map(id=>[id,label(id)]),options.adeptInvocation||active,id=>options.adeptInvocation=id);
        effective=options.adeptInvocation||active;
        if(options.adeptInvocation==='book-of-ancient-secrets'){
         options.adeptRituals=options.adeptRituals||[];book={rituals:options.adeptRituals};
        }
       }else select(prefix+FT.invocation,[['',T.noSelection],...list(gainedAt).map(id=>[id,label(id)])],choices.invocation,id=>choices.invocation=id);
       if(effective==='book-of-ancient-secrets'){
        book.rituals=book.rituals||[];
        const rituals=Object.values(DATA.spells).filter(s=>s.level===1&&s.ritual);
        for(let i=0;i<2;i++)select(prefix+'Ritual del Libro de secretos '+(i+1),[['',T.noSelection],...rituals.filter(r=>!book.rituals.some((id,n)=>n!==i&&id===r.id)).map(r=>[r.id,spellName(r.id)])],book.rituals[i],id=>book.rituals[i]=id);
       }
      }
      if(definition.element){const element=select(prefix+FT.element,[['',T.noSelection],...['acid','cold','fire','lightning','thunder'].map(id=>[id,U.damageTypes[id]])],choices.element,id=>choices.element=id);root.FHDndDamageUI?.selected(element,undefined,U.damageTypes);}
      if(definition.languageCount){choices.languages=choices.languages||[];const known=[...origin.languages,...state.raceChoices.languages,...state.backgroundChoices.languages];for(let i=0;i<definition.languageCount;i++)select(prefix+FT.language+' '+(i+1),[['',T.noSelection],...A.languages.filter(id=>!known.includes(id)&&!['gith','aquan'].includes(id)&&!choices.languages.some((v,n)=>n!==i&&v===id)).map(id=>[id,U.languageNames[id]])],choices.languages[i],id=>choices.languages[i]=id);}
      if(definition.proficiencyCount){choices.proficiencies=choices.proficiencies||[];for(let i=0;i<definition.proficiencyCount;i++){const ids=[...R.skillIds.filter(id=>!skills.includes(id)).map(id=>['skill:'+id,skillName(id)]),...SUP.tools.filter(id=>!knownTools.includes(id)).map(id=>['tool:'+id,BT.toolNames[id]])].filter(([id])=>!choices.proficiencies.some((v,n)=>n!==i&&v===id));select(prefix+FT.proficiency+' '+(i+1),[['',T.noSelection],...ids],choices.proficiencies[i],id=>choices.proficiencies[i]=id);}}
      if(definition.weaponCount){choices.weapons=choices.weapons||[];for(let i=0;i<definition.weaponCount;i++)select(prefix+ST.weapon+' '+(i+1),[['',T.noSelection],...Object.keys(K.weapons).filter(id=>!choices.weapons.some((v,n)=>n!==i&&v===id)).map(id=>[id,T.weaponNames[id]||KT.name(id)])],choices.weapons[i],id=>choices.weapons[i]=id);}
      if(definition.maneuvers){choices.maneuvers=choices.maneuvers||[];for(let i=0;i<definition.maneuvers;i++)select(prefix+FT.maneuver+' '+(i+1),[['',T.noSelection],...F.maneuvers.filter(id=>!choices.maneuvers.some((v,n)=>n!==i&&v===id)).map(id=>[id,FT.maneuvers[id]])],choices.maneuvers[i],id=>choices.maneuvers[i]=id);}
      if(definition.magicInitiate||definition.ritualCaster||definition.attackCantrip){
       select(prefix+FT.magicClass,[['',T.noSelection],...['bard','cleric','druid','sorcerer','warlock','wizard'].map(id=>[id,C.classes[id]])],choices.magicClass,id=>{choices.magicClass=id;choices.cantrips=[];choices.spell='';choices.rituals=[];choices.cantrip='';});
       if(choices.magicClass){const list=Object.values(DATA.spells).filter(s=>s.classes.includes(choices.magicClass)),spellLabel=id=>CT.spellNames[id]||id;
        if(definition.magicInitiate){choices.cantrips=choices.cantrips||[];for(let i=0;i<2;i++)select(prefix+FT.cantrip+' '+(i+1),[['',T.noSelection],...list.filter(s=>!s.level&&!choices.cantrips.some((v,n)=>n!==i&&v===s.id)).map(s=>[s.id,spellLabel(s.id)])],choices.cantrips[i],id=>choices.cantrips[i]=id);select(prefix+FT.spell,[['',T.noSelection],...list.filter(s=>s.level===1).map(s=>[s.id,spellLabel(s.id)])],choices.spell,id=>choices.spell=id);}
        if(definition.ritualCaster){choices.rituals=choices.rituals||[];for(let i=0;i<2;i++)select(prefix+FT.ritual+' '+(i+1),[['',T.noSelection],...list.filter(s=>s.level===1&&s.ritual&&!choices.rituals.some((v,n)=>n!==i&&v===s.id)).map(s=>[s.id,spellLabel(s.id)])],choices.rituals[i],id=>choices.rituals[i]=id);}
        if(definition.attackCantrip)select(prefix+FT.cantrip,[['',T.noSelection],...list.filter(s=>!s.level&&s.attack_type).map(s=>[s.id,spellLabel(s.id)])],choices.cantrip,id=>choices.cantrip=id);
       }
      }
      if(definition.metamagic){choices.metamagic=choices.metamagic||[];for(let i=0;i<2;i++)select(prefix+FT.metamagic+' '+(i+1),[['',T.noSelection],...F.metamagic.filter(id=>!choices.metamagic.some((v,n)=>n!==i&&v===id)).map(id=>[id,FT.metamagics[id]])],choices.metamagic[i],id=>choices.metamagic[i]=id);}
    }
    const origin=raceOptions();
    if(!leveling&&step===4&&state.backgroundChoices.featSelection?.id)featFields(state.backgroundChoices.featSelection,'Dote de trasfondo · ');
    if(origin?.featSlots&&(step===3||step===4)&&(!leveling||step===4&&['fighting-initiate','eldritch-adept'].includes(state.featSelections[0]?.id))){
     main.append(node('h4','',FT.title));
     const requirements=prereqs(1,origin),backgroundFeat=M.background(state)?.feat;
     const eligible=Object.keys(F.catalog).filter(id=>id!==backgroundFeat&&F.eligible(id,requirements));
     const selection=state.featSelections[0],definition=F.catalog[selection?.id],choices=selection?.choices||{};
     if(step===3){
      cards(FT.choose,eligible.map(id=>[id,FT.names[id]]),selection?.id,id=>{state.featSelections=[{id,choices:{}}];},FT.copy,'dnd-option-cards',{key:'origin-feat',label:X.searchFeat});
      if(definition?.abilities)select(FT.ability,[['',T.noSelection],...definition.abilities.map(id=>[id,abilityName(id)])],choices.ability,id=>choices.ability=id);
     }
     if(definition&&(step===4||step===3&&P.level(state)>1&&F.prereqGrant(definition)))featFields(selection);
    }
    if(state.progression&&(step===3||step===4)){
     for(const n of P.asiLevels(state.classId,P.level(state))){
      const chosen=state.progression.advancements[n]||(state.progression.advancements[n]={kind:'asi',abilities:[]});const prefix=CT.level+' '+n+' · ';
      if(leveling&&n<=editing.sheet.level)continue;
      if(step===3){main.append(node('h4','',prefix+CT.advancement));cards(prefix+CT.advancement,[['asi',CT.asi],['feat',CT.feat]],chosen.kind,id=>state.progression.advancements[n]=id==='asi'?{kind:id,abilities:[]}:{kind:id,feat:{id:'',choices:{}}},{asi:X.levelAsi,feat:X.levelFeat},'dnd-method-cards');
       if(chosen.kind==='asi')for(let i=0;i<2;i++){if(leveling){main.append(node('h4','',CT.asiAttribute+' '+(i+1)));cards(prefix+CT.asiAttribute+' '+(i+1),R.abilities.filter(id=>scoresNow(n)[id]+(chosen.abilities[1-i]===id?1:0)<20).map(id=>[id,abilityName(id)]),chosen.abilities[i],id=>chosen.abilities[i]=id,Object.fromEntries(R.abilities.map(id=>[id,String(scoresNow(n)[id])+' → '+String(scoresNow(n)[id]+1+(chosen.abilities[1-i]===id?1:0))])),'dnd-equipment-cards');}else select(prefix+CT.asiAttribute+' '+(i+1),[['',T.noSelection],...R.abilities.map(id=>[id,abilityName(id)])],chosen.abilities[i],id=>chosen.abilities[i]=id);}
       else{const requirements=prereqs(n,origin);const eligible=Object.keys(F.catalog).filter(id=>F.eligible(id,requirements)&&(!leveling||F.catalog[id].repeatable||!(editing.sheet.features.feats||[]).some(f=>f.id===id)&&!(editing.sheet.features.backgroundFeats||[]).some(f=>f.id===id)));if(leveling)cards(prefix+CT.feat,eligible.map(id=>[id,FT.names[id]]),chosen.feat.id,id=>chosen.feat={id,choices:{}},FT.copy,'dnd-option-cards',{key:'level-feat-'+n,label:X.searchFeat});else select(prefix+CT.feat,[['',T.noSelection],...eligible.map(id=>[id,FT.names[id]])],chosen.feat.id,id=>chosen.feat={id,choices:{}},true);const d=F.catalog[chosen.feat.id];if(d?.abilities)select(prefix+FT.ability,[['',T.noSelection],...d.abilities.map(id=>[id,abilityName(id)])],chosen.feat.choices.ability,id=>chosen.feat.choices.ability=id);if(F.prereqGrant(F.catalog[chosen.feat?.id])&&P.asiLevels(state.classId,P.level(state)).some(at=>at>n))featFields(chosen.feat,prefix,n);}
      }else if(chosen.kind==='feat')featFields(chosen.feat,prefix,n);
     }
     if(step===3&&P.level(state)>1){
      const config=state.progression,die=R.classes[state.classId].hitDie,con=R.modifier(scoresNow().con);
      if(!leveling&&!editing&&!Object.keys(config.hpAttempts||{}).length)select(CT.hpMethod,[['fixed',CT.fixedHp],['rolled',CT.rolledHp]],config.hpMethod,id=>{config.hpMethod=id;config.hpRolls=[];if(id==='rolled')config.hpAttempts={};else delete config.hpAttempts;});
      if(config.hpMethod==='rolled'){
       const first=leveling?editing.sheet.level-1:0,last=P.level(state)-1;
       for(let i=first;i<last;i++){
        const tile=node('section','dnd-level-gain'),entry=config.hpAttempts?.[i],n=config.hpRolls[i],locked=!!editing&&i<editing.sheet.level-1||entry?.rolls.length===3||!!n&&!entry;
        tile.append(statIcon('hp'),node('h4','',CT.hpRoll(i+2)));
        if(n){tile.append(node('div','dnd-level-transition',String(n)),node('p','',X.levelRollResult(n,con,Math.max(1,n+con))));}
        if(entry){
         const history=node('div','dnd-attribute-attempts');
         entry.rolls.forEach((value,index)=>{const pick=button(X.rollAttempt(index+1,value),()=>{const next=R.chooseHpAttempt(die,entry,index);config.hpAttempts[i]=next;config.hpRolls[i]=R.hpAttemptValue(next,die);confirmHp=null;render();},'dnd-attempt'+(entry.selected===index?' is-selected':''));pick.setAttribute('aria-pressed',String(entry.selected===index));pick.disabled=locked;history.append(pick);});
         tile.append(history,node('small','dnd-roll-count',locked?X.rollPermanent:X.rollCount(entry.rolls.length)));
        }
        if(!locked){
         const roll=()=>{const next=R.rollHpAttempt(die,config.hpAttempts?.[i]);(config.hpAttempts??={})[i]=next;config.hpRolls[i]=R.hpAttemptValue(next,die);confirmHp=null;render();};
         if(confirmHp===i){const warning=node('div','dnd-roll-warning');warning.append(node('p','',X.rollWarning),button(X.rollConfirm,roll,'dnd-final-roll'),button(T.cancel,()=>{confirmHp=null;render();}));tile.append(warning);}
         else tile.append(button(!entry?X.levelRoll:entry.rolls.length===2?X.rollThird:X.rollAttribute,()=>{if(entry?.rolls.length===2){confirmHp=i;render();}else roll();},'dnd-creator-primary'));
        }
        main.append(tile);
       }
      }else if(leveling)main.append(node('p','',X.levelFixedHp));
     }
     if(step===4){
      const c=state.progression.choices,l=P.level(state);
       if((state.classId==='fighter'||['paladin','ranger'].includes(state.classId)&&l>=2)&&(!leveling||!editing.sheet.features.progression.config.choices.style||P.asiLevels(state.classId,l).includes(l)&&(c.optionalFeatures||[]).some(id=>id.startsWith('martial-versatility-')))){
        const styles=state.classId==='ranger'?['archery','defense','dueling','two-weapon-fighting']:state.classId==='paladin'?['defense','dueling','great-weapon-fighting','protection']:['archery','defense','dueling','great-weapon-fighting','protection','two-weapon-fighting'];
        const featStyles=[...state.featSelections,...Object.values(state.progression.advancements).filter(a=>a.kind==='feat').map(a=>a.feat)].filter(f=>f?.id==='fighting-initiate').map(f=>f.choices?.style);
        styleSelect(CT.style,[['',T.noSelection],...styles.filter(id=>!featStyles.includes(id)).map(id=>[id,FT.styles[id]])],c.style,id=>c.style=id);
       }
       const extra=state.classId==='rogue'&&l>=6?2:state.classId==='bard'?l>=10?4:l>=3?2:0:0;
      if(extra){const known=[...M.skillContext(state).fixed,...state.skills,...state.raceChoices.skills,...state.raceSkillReplacements];checkList(CT.extraExpertise,known.filter(id=>!state.expertise.includes(id)),c.expertise,values=>c.expertise=values,[],extra);}
      const initialMeta=state.featSelections.find(f=>f.id==='metamagic-adept'),acquiredMeta=Object.entries(state.progression.advancements)
       .find(([,a])=>a.kind==='feat'&&a.feat?.id==='metamagic-adept');
      const gainedMeta=initialMeta?1:Number(acquiredMeta?.[0]),metaStart=initialMeta?.choices?.metamagic||acquiredMeta?.[1].feat.choices.metamagic;
      if(metaStart?.length===2){
       c.adeptMetamagic=c.adeptMetamagic||{};
       let known=[...metaStart];
       for(const at of P.asiLevels(state.classId,l).filter(t=>t>gainedMeta)){
        const change=c.adeptMetamagic[at],prefix='Adepto de la metamagia · nivel '+at+' · ';
        if(!editing||at>editing.sheet.level){
         select(prefix+'Sustituir opción',[['','Mantener ambas'],...known.map(id=>[id,FT.metamagics[id]])],change?.from||'',id=>{
          if(id)c.adeptMetamagic[at]={from:id,to:''};else delete c.adeptMetamagic[at];
         });
         if(change?.from)select(prefix+'Opción nueva',[['',T.noSelection],...F.metamagic.filter(id=>!known.includes(id)&&!(c.metamagic||[]).includes(id)).map(id=>[id,FT.metamagics[id]])],
          change.to,id=>{c.adeptMetamagic[at]={...change,to:id};});
        }
        if(change?.to)known=known.map(id=>id===change.from?change.to:id);
       }
      }
      if(state.classId==='sorcerer'&&l>=3){const count=2+(l>=10?1:0)+(l>=17?1:0);for(let i=0;i<count;i++)select(CT.metamagic+' '+(i+1),[['',T.noSelection],...F.metamagic.filter(id=>!(c.metamagic||[]).some((v,n)=>n!==i&&v===id)).map(id=>[id,FT.metamagics[id]])],c.metamagic?.[i],id=>{c.metamagic=c.metamagic||[];c.metamagic[i]=id;});}
      if(state.classId==='warlock'){
       if(l>=3)select(CT.pact,[['',T.noSelection],...Object.entries(CT.pacts)],c.pact,id=>{c.pact=id;c.invocations=[];});
       const allowed=P.invocations(l,c),count=P.row('warlock',l).specific.invocations_known||0;
       if(c.invocations?.length>count)c.invocations=c.invocations.slice(0,count);
       for(let i=0;i<count;i++)select(CT.invocations+' '+(i+1),[['',T.noSelection],...allowed.filter(id=>!(c.invocations||[]).some((v,n)=>n!==i&&v===id)).map(id=>[id,CT.invocationNames[id]||FT.invocations[id]])],c.invocations?.[i],id=>{c.invocations=c.invocations||[];c.invocations[i]=id;});
       for(const n of [6,7,8,9])if(l>=2*n-1)select(CT.arcanum+' · '+CT.level+' '+n,[['',T.noSelection],...P.spells('warlock',n).filter(s=>s.level===n).map(s=>[s.id,CT.spellNames[s.id]])],c.arcanum?.[n],id=>{c.arcanum=c.arcanum||{};c.arcanum[n]=id;});
      }
      if(state.classId==='artificer'&&l>=2){main.append(node('h4','','Infusiones defensivas'));for(const [id,name] of [['enhanced-defense','Defensa Mejorada'],...(l>=6?[['repulsion-shield','Escudo Repulsor']]:[])]){const label=node('label','dnd-creator-field'),check=node('input');check.type='checkbox';check.checked=(c.defenseInfusions||[]).includes(id);check.onchange=()=>{c.defenseInfusions=check.checked?[...(c.defenseInfusions||[]),id]:(c.defenseInfusions||[]).filter(x=>x!==id);render();};label.append(check,node('strong','',name));main.append(label);}}
      const optional=P.optionalOptions(state.classId,l);if(optional.length){const section=node('details','dnd-creator-glossary');section.append(node('summary','',CT.optionalTitle),node('p','',CT.optionalHelp));for(const f of optional){if(f.id==='primal-companion'&&P.subclass(state)?.id!=='beast-master')continue;const label=node('label','dnd-creator-field'),check=node('input');check.type='checkbox';check.checked=(c.optionalFeatures||[]).includes(f.id);check.setAttribute('aria-label',CT.optionalNames[f.id]);check.onchange=()=>{c.optionalFeatures=check.checked?[...(c.optionalFeatures||[]),f.id]:(c.optionalFeatures||[]).filter(id=>id!==f.id);render();};label.append(check,node('strong','',CT.optionalNames[f.id]),node('small','',rangeCopy(CT.optionalCopy[f.id])));section.append(label);}main.append(section);}
      if(c.optionalFeatures?.includes('primal-knowledge'))checkList(CT.optionalSkills,R.classes.barbarian.skills,c.optionalSkills||[],v=>c.optionalSkills=v,[...M.skillContext(state).fixed,...state.skills],l>=10?2:1);
      if(c.optionalFeatures?.includes('deft-explorer')){select(CT.optionalExpertise,[['',T.noSelection],...[...new Set([...M.skillContext(state).fixed,...state.skills,...state.raceChoices.skills])].filter(id=>!state.expertise.includes(id)).map(id=>[id,skillName(id)])],c.optionalExpertise,id=>c.optionalExpertise=id);for(let i=0;i<2;i++)select(CT.optionalLanguages+' '+(i+1),[['',T.noSelection],...A.languages.map(id=>[id,U.languageNames[id]])],c.optionalLanguages?.[i],id=>{c.optionalLanguages=c.optionalLanguages||[];c.optionalLanguages[i]=id;});}
      const magic=P.magic(state.classId,l,scoresNow(),P.subclass(state));
      if(magic){main.append(node('h4','',CT.classMagic));const list=P.spells(state.classId,magic.maxLevel,P.subclass(state),[...(M.background(state)?.expandedSpells||[]),...(raceOptions()?.expandedSpells||[])]),label=id=>CT.spellNames[id]||id;
       const pickSpells=(title,ids,key,count)=>{const values=[...new Set((c[key]||[]).filter(id=>ids.includes(id)))];c[key]=values;const section=node('fieldset','dnd-choice-list');section.append(node('legend','',title+' · '+values.length+'/'+count));
        const grid=node('div','dnd-spell-results'),entries=[];
        for(const id of ids){const wrap=node('label'),check=node('input');check.type='checkbox';check.checked=values.includes(id);check.disabled=!check.checked&&values.length>=count;check.setAttribute('aria-label',title+': '+label(id));check.onchange=()=>{c[key]=check.checked?[...values,id]:values.filter(v=>v!==id);if(key==='spellbook')c.prepared=(c.prepared||[]).filter(v=>c.spellbook.includes(v));render();};wrap.append(check,node('span','',label(id)+' · '+CT.level+' '+DATA.spells[id].level));entries.push({name:label(id),extra:CT.level+' '+DATA.spells[id].level,element:wrap,checked:check.checked});grid.append(wrap);}
        const search=searchControl('spell:'+key,X.searchOption(title),query=>{const matches=rankSearch(entries,query),visible=new Set(matches);for(const entry of entries)entry.element.hidden=!visible.has(entry)&&!entry.checked;grid.append(...matches.map(entry=>entry.element));return matches.length;});section.append(search.wrap,grid);main.append(section);requiredChoice(section,title,Math.abs(count-values.length),search.input);
       };
       if(state.classId==='warlock'&&c.pact==='tome')pickSpells(CT.tome,Object.values(DATA.spells).filter(s=>!s.level).map(s=>s.id),'tome',3);
       const secrets=state.classId==='bard'?(P.subclass(state)?.id==='lore'&&l>=6?2:0)+2*[10,14,18].filter(n=>l>=n).length:0;
       if(secrets)pickSpells(CT.secrets,Object.values(DATA.spells).filter(s=>s.level<=magic.maxLevel).map(s=>s.id),'secrets',secrets);
       if(magic.cantrips)pickSpells(CT.classCantrips,list.filter(s=>!s.level).map(s=>s.id),'cantrips',magic.cantrips);
       if(magic.book){pickSpells(CT.spellbook,list.filter(s=>s.level>0).map(s=>s.id),'spellbook',magic.book);main.append(node('p','dnd-creator-hint',CT.bookHelp));}
       if(magic.prepared)pickSpells(CT.prepared,magic.book?c.spellbook||[]:list.filter(s=>s.level>0).map(s=>s.id),'prepared',magic.prepared);
       else if(magic.known)pickSpells(CT.classSpells,list.filter(s=>s.level>0).map(s=>s.id),'spells',magic.known-(state.classId==='bard'?2*[10,14,18].filter(n=>l>=n).length:0));
      }
     }
    }
    if(step===7){const crest=node('div','dnd-level-gain');crest.append(emblem(state.classId),node('strong','',state.name),node('div','dnd-level-transition',creationTarget===null?X.chooseCampaignLevel:X.levelGoal(creationTarget)));main.append(crest);cards(X.targetLevel,Array.from({length:20},(_,i)=>[String(i+1),String(i+1)]),creationTarget===null?'':String(creationTarget),id=>{creationTarget=Number(id);state.progression.hpMethod='rolled';},{},'dnd-method-cards dnd-target-levels');}
    if(!leveling&&step===6&&state.featSelections.length){main.append(node('h4','',FT.feats));for(const f of state.featSelections)main.append(node('strong','',FT.names[f.id]),node('p','',rangeCopy(FT.copy[f.id])));}
    function belongings(inventory){const wallet=node('p','dnd-kit-coins',KT.balance(inventory.coins));wallet.setAttribute('aria-label',ST.coins+': '+KT.balance(inventory.coins));const bag=node('details','dnd-kit-bag');bag.append(node('summary','',KT.packContents));const list=node('ul');for(const item of inventory.items){const line=node('li');line.append(node('span','',KT.name(item.id)),node('strong','',item.quantity));list.append(line);}bag.append(list);main.append(wallet,bag);}
    if(step===5&&state.equipmentMode==='class-kit-2014'){if(state.shield)main.append(node('p','dnd-creator-hint',KT.shieldHelp));belongings(defenseInventory()||currentKit().inventory);}
    let result=null;if(completedProfile){const p=completedProfile.sheet;result={character:p,hitDice:p.hitDice,proficiency:R.proficiency(p.level)};}else try{result=build();}catch{}
    if(!leveling&&step===6&&result?.character.inventory)belongings(result.character.inventory);
    if(step===6&&leveling&&result?.character){const p=result.character,old=editing.sheet,delta=node('div','dnd-level-gain');delta.append(node('div','dnd-level-transition',X.levelTransition(old.level,p.level)),node('p','',X.levelHp(old.maxHp,p.maxHp)));for(const id of R.abilities)if(old.abilities[id]!==p.abilities[id])delta.append(node('p','',abilityName(id)+' '+old.abilities[id]+' → '+p.abilities[id]));for(const feat of p.features.feats||[])if(!(old.features.feats||[]).some(f=>f.id===feat.id))delta.append(node('h4','',FT.names[feat.id]),node('p','',rangeCopy(FT.copy[feat.id])));main.append(delta);}
    if(step===6&&!leveling&&result?.character){const p=result.character,cls=p.features?.class;if(cls){const detail=node('details','dnd-creator-glossary');detail.open=true;detail.append(node('summary','',CT.classFeatures+(cls.subclassId?' · '+SUBT[cls.subclassId]:'')),node('p','',CT.level+' '+p.level+' · '+CT.attacksPerAction(cls.extraAttack)));if(p.spellcasting){detail.append(node('h4','',CT.classMagic+' · '+CT.spellDc+' '+p.spellcasting.dc));for(const [n,v]of Object.entries(p.spellcasting.slots))detail.append(node('p','',CT.slots(n)+' · '+v));for(const spell of p.spellcasting.spells)detail.append(node('p','',CT.spellNames[spell.id]+' · '+CT.level+' '+spell.spellLevel));}if(cls.choices.pact)detail.append(node('p','',CT.pacts[cls.choices.pact]));for(const id of cls.choices.invocations||[])detail.append(node('p','',CT.invocationNames[id]||FT.invocations[id]));for(const id of cls.choices.metamagic||[])detail.append(node('p','',FT.metamagics[id]));for(const f of cls.optional||[])detail.append(node('strong','',CT.optionalNames[f.id]),node('p','',rangeCopy(CT.optionalCopy[f.id])));main.append(detail);}}

    if(result&&step===6){
     const summary=node('dl','dnd-creator-summary');
     for(const [name,value]of [[T.pb,'+'+result.proficiency],[T.hd+' ('+result.hitDice.available+'/'+result.hitDice.total+')',diceRange(result.hitDice.total,result.hitDice.sides)]])summary.append(node('dt','',name),node('dd','',value));aside.append(summary);
     if(!leveling)main.append(node('h4','',T.weapon),node('p','',T.weaponNames[state.weaponId]+' · '+T.armorNames[state.armorId]+(state.shield?' · '+T.shield:'')),node('h4','',X.steps[4]),node('p','',result.character.skillProficiencies.map(skillName).join(' · ')));
    }
    if(!leveling&&(step===2||step===6)&&state.backgroundId){
     const bg=state.backgroundRules==='2014'?(result?.character.features.background||B.configure(B.options(state.backgroundId),state.backgroundChoices)):M.background(state);
     if(bg){
      const feature=BT.features[bg.feature],info=node('section','dnd-creator-background');
      if(bg.feat){
       const name=featName(bg.feat);
       info.append(node('h4','',X.backgroundFeat),node('strong','dnd-background-feat',name));
       if(FT.copy[bg.feat])info.append(node('p','',rangeCopy(FT.copy[bg.feat])));if(feature&&feature[1]!==FT.copy[bg.feat]&&!bg.featOptions)info.append(node('p','',rangeCopy(feature[1])));
      }else if(feature){info.append(node('h4','',BT.feature),node('strong','',feature[0]),node('p','',rangeCopy(feature[1])));}
      if(step===6)for(const spell of result?.character.features.background?.spells||[])info.append(node('p','',U.spellNames[spell.id]));
      if(info.childNodes.length)main.append(info);
     }
    }
    if(!leveling&&state.ancestryRules==='2014'&&state.speciesId){
     let race;try{race=result?.character.features.race||A.options(state.speciesId,state.subraceId,state.raceChoices);}catch{}
     if(race){
      const traits=node('section','dnd-creator-race');traits.append(node('h4','',U.title));
      traits.append(node('p','',U.size+': '+U.sizes[race.size]),node('p','',U.darkvision+': '+race.darkvisionFt+' '+T.feet));
      if(race.resistances.length)traits.append(node('p','',U.resistances+': '+race.resistances.map(id=>U.damageTypes[id]||id).join(' · ')));if(race.immunities?.length)traits.append(node('p','',U.immune+': '+race.immunities.map(id=>U.damageTypes[id]||id).join(' · ')));
      for(const id of race.traits){const t=U.traits[id];if(t)traits.append(node('h4','',t[0]),node('p','',rangeCopy(t[1])));}
      if(step===1||step===6)main.append(traits);
     }
    }
    const preview=node('section','dnd-character-preview');preview.setAttribute('aria-label',X.preview);preview.append(node('p','dnd-creator-eyebrow',(completedProfile||step===6||step===7?X.finished:X.building).replace('1',String(P.level(state)))));const stage=node('div','dnd-portrait-stage'),portraitImage=node('img','dnd-portrait-image');portraitImage.alt='';portraitImage.referrerPolicy='no-referrer';portraitImage.hidden=true;stage.append(emblem(state.classId),portraitImage);preview.append(stage);paintPortrait(stage,state.portraitUrl);preview.append(node('h3','dnd-preview-name',state.name.trim()||X.character),node('p','dnd-preview-class',C.classes[state.classId]||X.steps[0]),node('p','dnd-preview-origin',(U.races[state.speciesId]||T.speciesNames[state.speciesId]||X.noRace)+(state.subraceId?' · '+U.variants[state.subraceId]:'')),node('p','dnd-preview-background',BT.names[state.backgroundId]||T.backgroundNames[state.backgroundId]||X.noBackground));
    const scores=result?.character.abilities||scoresNow(),race=raceOptions();let hp='—',ac='—',speed=race?.speedFt||(state.ancestryRules==='2024'?R.species[state.speciesId]?.speed:null)||'—';
    try{if(state.classId){hp=R.playerHitDice({classId:state.classId,level:P.level(state),constitution:scores.con,method:state.progression?.hpMethod||'fixed',rolls:state.progression?.hpRolls||[],extraPerLevel:(race?.hpPerLevel??(state.ancestryRules==='2024'?R.species[state.speciesId]?.hpPerLevel:0)??0)+extraHp()}).hp;ac=previewDefense(scores,race).value;const armor=R.armor[state.armorId];if(typeof speed==='number')speed+=F.catalog[state.featSelections?.[0]?.id]?.speedFt||0;if(typeof speed==='number'&&armor.strength&&scores.str<armor.strength&&!race?.ignoreArmorSpeed)speed-=10;}}catch{}
    if(result){hp=result.character.hp;ac=root.FHDndSheet?.effectiveArmorClass(result.character)??result.character.armorClass;speed=result.character.speedFt;}
    const vitals=node('div','dnd-preview-vitals');const movement=result?.character.features?.race||race||{};const temp=result?.character.temporaryHp||editing?.sheet?.temporaryHp||0;
    const stats=[[X.hp,hp,'hp'],[X.ac,ac,'ac'],['Marcha',speed,'speed'],...[[U.swim,movement.swimFt,'swim'],[U.fly,movement.flyFt,'fly'],[U.climb,movement.climbFt,'climb']].filter(([,n])=>Number(n)>0),...(temp>0?[['PG temporales',temp,'temp-hp']]:[])];
    for(const [label,value,id]of stats){const cell=node('div');cell.dataset.stat=id;cell.append(statIcon(id),node('strong','',value),node('span','',label));if(['speed','swim','fly','climb'].includes(id))cell.setAttribute('aria-label',label+': '+value+' '+T.feet);vitals.append(cell);}preview.append(vitals);
    const mini=node('dl','dnd-preview-abilities');for(const id of R.abilities){const item=node('div');const term=node('dt');term.append(statIcon(id),node('span','',abilityName(id)));item.append(term,node('dd','',state.method==='rolled-4d6'&&state.abilityAttempts&&!state.abilityAttempts[rollMapping()[id]]?.rolls.length?'—':scores[id]));if(step===6&&result){const mod=R.modifier(scores[id]);item.append(node('small','dnd-stat-modifier',(mod>=0?'+':'')+mod));}mini.append(item);}preview.append(mini);aside.prepend(preview);
    const footer=node('footer');if(completedProfile){const p=completedProfile;footer.append(button(X.backToCharacters,()=>close(p)));if(p.sheet.features?.progression&&p.sheet.level<20)footer.append(button(CT.levelUp,()=>{creatingThroughLevels=false;creationTarget=null;beginLevelUp(p);render(true);},'dnd-creator-primary'));}else{
    footer.append(button(T.cancel,()=>close(null)));
    if(step===4&&pending.length){
     const missing=node('div','dnd-pending-choices');missing.append(node('strong','','Elecciones pendientes'));
     for(const item of pending)missing.append(button(item.label+' · '+item.missing,()=>goToChoice(item),'dnd-pending-link'));
     main.prepend(missing);
    }
    if(stepIndex>0)footer.append(button(T.back,()=>{step=steps[stepIndex-1];render(true);}));
    const nextLabel=step===7?creationTarget>1?X.nextLevel(2):X.next[6]:step===6&&!leveling?X.campaignLevel:step===6&&creatingThroughLevels&&P.level(state)<creationTarget?X.nextLevel(P.level(state)+1):step===6&&creatingThroughLevels?X.next[6]:leveling?X.levelNext[stepIndex]:X.next[step];
    const primary=button(nextLabel,()=>{
     if(step===0){if(!R.classes[state.classId])fail('DND_CLASS_UNKNOWN');if(state.progression){P.subclass(state,true);P.baseTools(state,true);if(P.subclass(state)?.id==='kensei'&&(state.progression.choices.kenseiWeapons||[]).filter(Boolean).length!==P.kenseiCount(P.level(state)))fail('DND_CLASS_CHOICES');}}
     if(step===1){if(state.portraitUrl&&!portraitURL(state.portraitUrl))fail('DND_PORTRAIT_URL');let race=null;if(state.ancestryRules==='2014'){A.options(state.speciesId,state.subraceId,state.raceChoices);race=A.resolve(A.deferred(state,{abilities:true,skills:true}),{level:P.level(state)});}else if(!R.species[state.speciesId])fail('DND_SPECIES_UNKNOWN');}
     if(step===2){let race=null;if(state.ancestryRules==='2014')race=A.resolve(A.deferred(state,{abilities:true,skills:true}));if(!M.background(state,{validate:true,race}))fail('DND_BACKGROUND_UNKNOWN');if(!state.name.trim())fail('DND_NAME_INVALID');}
     if(step===3&&!leveling&&raceOptions()?.featSlots){const selected=state.featSelections[0],d=F.catalog[selected?.id];if(!d||!F.eligible(selected.id,prereqs(1)))fail('DND_FEAT_PREREQUISITE');if(d.abilities&&!d.abilities.includes(selected.choices.ability))fail('DND_FEAT_CHOICES');}
     if(step===3&&leveling){for(const n of P.asiLevels(state.classId,P.level(state)).filter(n=>n>editing.sheet.level)){const a=state.progression.advancements[n];if(!a||a.kind==='asi'&&a.abilities?.length!==2||a.kind==='feat'&&!a.feat?.id)fail('DND_PROGRESSION_ASI');}if(state.progression.hpMethod==='rolled'&&(!state.progression.hpRolls[editing.sheet.level-1]||!state.progression.hpAttempts?.[editing.sheet.level-1]))fail('DND_LEVEL_ROLLS');}
     if(step===3&&!leveling){if(state.method==='rolled-4d6'&&state.abilityAttempts){const id=R.abilities.find(k=>!state.abilityAttempts[k]?.rolls.length);if(id){const roll=main.querySelector('.dnd-roll-button');roll?.scrollIntoView({block:'center'});roll?.focus({preventScroll:true});return;}}if(M.abilityBudget(state).remaining!==0)fail('DND_POINT_BUY_UNSPENT');if(!R.abilities.every(id=>Number.isSafeInteger(scoresNow()[id])&&scoresNow()[id]>=1&&scoresNow()[id]<=30))fail('DND_FINAL_ABILITIES_INVALID');if(state.ancestryRules==='2014'){A.resolve(A.deferred(state,{skills:true}));const race=raceOptions();if(race.maxAbility&&Object.values(scoresNow()).some(n=>n>race.maxAbility))fail('DND_RACE_MAX_ABILITY');}else {const bg=M.background(state);if(state.bonusMode==='two-one'&&(state.plusTwo===state.plusOne||!bg.abilities.includes(state.plusTwo)||!bg.abilities.includes(state.plusOne)))fail('DND_BACKGROUND_BONUS_INVALID');}}
     if(step===4&&pending.length){goToChoice(pending[0]);return;}
     if(step>=4){let built;try{built=build();}catch(e){
      if(!leveling&&step===4&&['DND_KIT_NOT_OWNED','DND_ARMOR_TRAINING','DND_BUILD_DEFENSE_INVALID','DND_WEAPON_UNKNOWN','DND_WEAPON_SHIELD_CONFLICT'].includes(e.message)){step++;render(true);return;}
      if(step===4&&['DND_PROGRESSION_ASI','DND_LEVEL_ROLLS'].includes(e.message)){step=3;render(true);const alert=panel.querySelector('.dnd-creator-error');alert.textContent=CT.errors[e.message];alert.tabIndex=-1;alert.focus();return;}
      throw e;
     }if(step===7||step===6&&leveling){if(step===7&&creationTarget===null)return;if((step===7||creatingThroughLevels)&&nextCreationLevel(built.character,creationTarget)!==null){creatingThroughLevels=true;beginLevelUp({id:null,name:built.character.name,sheet:built.character});render(true);return;}try{const saved=library.upsert({...(editing?.id?{id:editing.id}:{}),name:built.character.name,character:built.character});if(stayOnCompletion){completedProfile=saved;creatingThroughLevels=false;editing=null;creationTarget=null;state=JSON.parse(JSON.stringify(saved.sheet.features.creation.input));step=6;render(true);}else close(saved);}catch{error.textContent=C.storageError;}return;}}
     step=steps[stepIndex+1];render(true);
    },'dnd-creator-primary');primary.disabled=step===7&&creationTarget===null;footer.append(primary);}
    content.append(main,aside);panel.append(kicker,heading,nav,content,error,footer);
    nav.querySelector('[aria-current="step"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    if(focus){heading.focus();overlay.scrollTop=0;}else{if(focusedLabel)Array.from(panel.querySelectorAll('button,input,select,textarea')).find(e=>e.getAttribute('aria-label')===focusedLabel)?.focus({preventScroll:true});overlay.scrollTop=oldScroll;}
   }
   render(true);
  });
 }
 root.FHDndGuidedCreator=Object.freeze({open,rankSearch,searchScore,diceRange,rangeCopy,nextCreationLevel});
})(typeof globalThis!=='undefined'?globalThis:this);
