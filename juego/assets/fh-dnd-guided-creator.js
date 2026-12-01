/* Asistente de ficha base. El reglamento y la persistencia pertenecen a sus módulos. */
(function(root){
 'use strict';
 function open({document:doc=window.document,library,advanced}={}){
  const R=root.FHDndRules,M=root.FHDndCreatorModel,T=root.FH_DND_RULES_TEXT,C=root.FH_DND_CHARACTER_TEXT,A=root.FHDndRaces,U=root.FH_DND_RACE_TEXT;
  if(!R||!M||!T||!A||!U||!library)throw Error('DND_CREATOR_UNAVAILABLE');
  return new Promise(resolve=>{
   let state=M.initial({ancestryRules:'2014'}),step=0,closed=false,selectedProfile=library.current()?.id||library.list()[0]?.id;
   const previous=doc.activeElement,previousOverflow=doc.body.style.overflow,overlay=doc.createElement('div');overlay.id='fh-dnd-guided-creator';doc.body.style.overflow='hidden';
   overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','dnd-creator-title');
   const panel=doc.createElement('section');panel.className='dnd-creator-panel';overlay.append(panel);doc.body.append(overlay);
   const node=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
   const close=(value,finish=true)=>{if(closed)return;closed=true;doc.removeEventListener('keydown',onKey);overlay.remove();doc.body.style.overflow=previousOverflow;previous?.focus?.();if(finish)resolve(value);};
   function onKey(e){if(e.key==='Escape'){e.preventDefault();close(null);}if(e.key==='Tab'){
    const all=Array.from(panel.querySelectorAll('button,select,input,summary')).filter(n=>!n.disabled&&!n.hidden&&n.getClientRects().length),first=all[0],last=all.at(-1);
    if(e.shiftKey&&doc.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&doc.activeElement===last){e.preventDefault();first?.focus();}
   }}
   doc.addEventListener('keydown',onKey);
   const fail=code=>{throw Error(code);};
   function render(focus=false){
    const focusedLabel=doc.activeElement?.getAttribute?.('aria-label');
    panel.replaceChildren();
    const heading=node('h2','',T.title);heading.id='dnd-creator-title';heading.tabIndex=-1;
    const nav=node('ol','dnd-creator-steps');T.steps.forEach((label,i)=>{const li=node('li',i===step?'active':'',label);if(i===step)li.setAttribute('aria-current','step');nav.append(li);});
    const content=node('div','dnd-creator-content'),main=node('section','dnd-creator-main'),aside=node('aside','dnd-creator-aside');
    const error=node('p','dnd-creator-error');error.setAttribute('role','alert');
    const showError=e=>{error.textContent=U.errors[e.message]||T.errors[e.message]||T.invalid;};
    const button=(label,action,cls='')=>{const e=node('button',cls,label);e.type='button';e.onclick=()=>{try{action();}catch(err){showError(err);}};return e;};
    function field(label,e){const wrap=node('label','dnd-creator-field');if(!e.hasAttribute('aria-label'))e.setAttribute('aria-label',label);wrap.append(node('span','',label),e);main.append(wrap);return e;}
    function select(label,options,value,change){const e=node('select');e.setAttribute('aria-label',label);for(const [id,name]of options){const o=node('option','',name);o.value=String(id);e.append(o);}e.value=String(value??'');e.onchange=()=>{change(e.value);render();};field(label,e);return e;}
    const options=map=>[['',T.noSelection],...Object.entries(map)];
    const skillName=id=>C.skillsMap[id]||id;
    const abilityName=id=>C.abilitiesMap[id]||id;
    const checkList=(label,ids,chosen,change,disabled=[],limit=ids.length)=>{
     const set=node('fieldset','dnd-choice-list');set.append(node('legend','',label+' · '+chosen.length+'/'+limit));
     for(const id of ids){const wrap=node('label'),check=node('input');check.type='checkbox';check.value=id;check.setAttribute('aria-label',label+': '+skillName(id));check.checked=chosen.includes(id)||disabled.includes(id);check.disabled=disabled.includes(id)||!chosen.includes(id)&&chosen.length>=limit;
      check.onchange=()=>{change(check.checked?[...chosen,id]:chosen.filter(k=>k!==id));render();};
      const icon=node('img');icon.alt='';icon.width=24;icon.height=24;icon.loading='lazy';icon.src=new URL('./juego/assets/dnd-icons/skills/'+id.replace(/[A-Z]/g,c=>'_'+c.toLowerCase())+'.png',doc.baseURI).href;
      wrap.append(check,icon,node('span','',skillName(id)));set.append(wrap);
     }main.append(set);
    };
    main.append(node('h3','',T.steps[step]),node('p','dnd-creator-hint',step===0?T.intro:T.levelOne));
    if(step===0){
     const records=library.list();
     if(records.length){
      select(T.existing,records.map(p=>[p.id,p.name]),selectedProfile,id=>{selectedProfile=id;});
      main.append(button(T.useExisting,()=>close(library.select(selectedProfile))));
     }
     const grid=node('div','dnd-class-cards');for(const [id,klass]of Object.entries(R.classes)){
      const b=button(C.classes[id],()=>{state={...M.initial({ancestryRules:state.ancestryRules}),name:state.name,classId:id};const priority=[...new Set([...klass.primary,'con','dex',...R.abilities])];[15,14,13,12,10,8].forEach((n,i)=>state.abilities[priority[i]]=n);step=1;render(true);});
      b.append(node('small','',C.classThemes[id]+' · d'+klass.hitDie));grid.append(b);
     }main.append(grid);
     if(advanced)main.append(button(T.advanced,()=>{close(null,false);try{Promise.resolve(advanced()).then(resolve,()=>resolve(null));}catch{resolve(null);}}));
    }else if(step===1){
     const name=node('input');name.type='text';name.maxLength=100;name.value=state.name;name.autocomplete='off';name.oninput=()=>{state.name=name.value;};field(T.name,name);
     select(U.rules,[['2014',U.rules2014],['2024',U.rules2024]],state.ancestryRules,id=>{state={...M.initial({ancestryRules:id}),classId:state.classId,name:state.name};});
     select(state.ancestryRules==='2014'?U.race:T.species,options(state.ancestryRules==='2014'?U.races:T.speciesNames),state.speciesId,id=>{state.speciesId=id;state.subraceId='';state.raceChoices={abilities:[],languages:[],skills:[],tools:[],cantrip:'',ancestry:''};state.raceSkillReplacements=[];state.skills=[];state.expertise=[];state.humanSkill='';});
     if(state.ancestryRules==='2014'&&state.speciesId){
      const base=A.races[state.speciesId];
      if(base.variants)select(U.subrace,[['',T.noSelection],...Object.keys(base.variants).map(id=>[id,U.variants[id]])],state.subraceId,id=>{state.subraceId=id;state.raceChoices={abilities:[],languages:[],skills:[],tools:[],cantrip:'',ancestry:''};state.skills=[];state.raceSkillReplacements=[];state.expertise=[];});
      let race;try{race=A.options(state.speciesId,state.subraceId);}catch{}
      if(race){
       if(state.speciesId==='dragonborn')select(U.ancestry,[['',T.noSelection],...Object.keys(A.dragonAncestries).map(id=>[id,U.dragonNames[id]+' · '+U.damageTypes[A.dragonAncestries[id][0]]])],state.raceChoices.ancestry,id=>state.raceChoices.ancestry=id);
       if(race.toolChoices)select(U.tools,[['',T.noSelection],...['smiths','brewers','masons'].map(id=>[id,U.toolNames[id]])],state.raceChoices.tools[0],id=>state.raceChoices.tools=id?[id]:[]);
       for(let i=0;i<race.extraLanguages;i++)select(U.languages+' '+(i+1),[['',T.noSelection],...A.languages.filter(id=>!race.languages.includes(id)&&!state.raceChoices.languages.some((v,n)=>n!==i&&v===id)).map(id=>[id,U.languageNames[id]])],state.raceChoices.languages[i],id=>state.raceChoices.languages[i]=id);
       main.append(node('p','dnd-creator-hint',U.languages+': '+race.languages.map(id=>U.languageNames[id]).join(', ')));
       if(race.cantripChoice)select(U.cantrip,[['',T.noSelection],...A.cantrips.map(id=>[id,U.spellNames[id]])],state.raceChoices.cantrip,id=>state.raceChoices.cantrip=id);
       if(state.speciesId==='human')main.append(node('p','dnd-creator-hint',U.humanScope));
      }
      main.append(node('p','dnd-creator-hint',U.originScope));
     }
     select(T.background,options(T.backgroundNames),state.backgroundId,id=>{state.backgroundId=id;state.plusTwo=state.plusOne='';state.skills=[];state.expertise=[];state.raceChoices.skills=[];state.raceSkillReplacements=[];});
    }else if(step===2){
     select(T.method,[['standard-array',T.standard],['point-buy',T.pointBuy]],state.method,id=>{state.method=id;state.abilities=id==='point-buy'?Object.fromEntries(R.abilities.map(k=>[k,8])):M.initial().abilities;});
     const grid=node('div','dnd-creator-abilities');main.append(grid);
     for(const id of R.abilities){const wrap=node('label'),label=node('span','',abilityName(id)),e=node('select');e.setAttribute('aria-label',abilityName(id));
      const values=state.method==='standard-array'?[15,14,13,12,10,8]:[8,9,10,11,12,13,14,15];
      for(const n of values){const o=node('option','',n);o.value=n;e.append(o);}e.value=state.abilities[id];e.onchange=()=>{state.abilities[id]=Number(e.value);render();};wrap.append(label,e);grid.append(wrap);
     }
     if(state.method==='point-buy'){try{main.append(node('output','',T.remaining(R.abilityBudget(state.abilities,'point-buy').remaining)));}catch(e){showError(e);}}
     if(state.ancestryRules==='2014'){
      const race=A.options(state.speciesId,state.subraceId);
      main.append(node('p','',U.raceBonuses+': '+Object.entries(race.bonuses).map(([id,n])=>abilityName(id)+' +'+n).join(', ')));
      for(let i=0;i<race.abilityChoices;i++)select(U.abilityChoices+' '+(i+1),[['',T.noSelection],...R.abilities.filter(id=>id!=='cha'&&!state.raceChoices.abilities.some((v,n)=>n!==i&&v===id)).map(id=>[id,abilityName(id)])],state.raceChoices.abilities[i],id=>state.raceChoices.abilities[i]=id);
     }else {
     select(T.increase,[['two-one',T.twoOne],['three-one',T.threeOne]],state.bonusMode,id=>state.bonusMode=id);
     if(state.bonusMode==='two-one'){
      const bonus=[['',T.noSelection],...R.backgrounds[state.backgroundId].abilities.map(k=>[k,abilityName(k)])];
      select(T.plusTwo,bonus,state.plusTwo,id=>state.plusTwo=id);select(T.plusOne,bonus,state.plusOne,id=>state.plusOne=id);
     }
     }
    }else if(step===3){
     const klass=R.classes[state.classId],bg=R.backgrounds[state.backgroundId];
     main.append(node('p','',T.backgroundSkills+': '+bg.skills.map(skillName).join(', ')));
     const context=M.skillContext(state),race=state.ancestryRules==='2014'?A.options(state.speciesId,state.subraceId):null;
     if(race?.skills.length)main.append(node('p','',U.raceSkills+': '+race.skills.map(skillName).join(', ')));
     checkList(T.skills(klass.skillCount),klass.skills,state.skills,values=>{state.skills=values;state.expertise=[];state.humanSkill='';state.raceChoices.skills=[];state.raceSkillReplacements=[];},context.fixed,klass.skillCount);
     const known=[...context.fixed,...state.skills];
     if(race?.skillChoices)checkList(U.skillChoices,R.skillIds.filter(id=>!known.includes(id)),state.raceChoices.skills,values=>{state.raceChoices.skills=values;state.raceSkillReplacements=[];state.expertise=[];},[],race.skillChoices);
     known.push(...(race?state.raceChoices.skills:[]));
     if(race&&context.duplicates)checkList(U.replacements,R.skillIds.filter(id=>!known.includes(id)),state.raceSkillReplacements,values=>{state.raceSkillReplacements=values;state.expertise=[];},[],context.duplicates);
     known.push(...state.raceSkillReplacements);
     if(!race&&state.speciesId==='human')select(T.humanSkill,[['',T.noSelection],...R.skillIds.filter(id=>!known.includes(id)).map(id=>[id,skillName(id)])],state.humanSkill,id=>{state.humanSkill=id;state.expertise=[];});
     if(state.classId==='rogue'&&state.skills.length===klass.skillCount)checkList(T.expertise,[...known,...(state.humanSkill?[state.humanSkill]:[])],state.expertise,values=>state.expertise=values,[],2);
    }else if(step===4){
     const klass=R.classes[state.classId],equipment=M.equipment(state);
     select(T.armor,Object.entries(R.armor).filter(([,a])=>a.type==='none'||equipment.armor.includes(a.type)).map(([id])=>[id,T.armorNames[id]]),state.armorId,id=>{state.armorId=id;state.defenseMode='armor';});
     if(equipment.armor.includes('shield')){const e=node('input');e.type='checkbox';e.checked=state.shield;e.onchange=()=>{state.shield=e.checked;render();};field(T.shield,e);}
     select(T.formula,[['armor',T.armorModes.armor],...(['monk','barbarian'].includes(state.classId)&&state.armorId==='none'?[[state.classId,T.armorModes[state.classId]]]:[])],state.defenseMode,id=>state.defenseMode=id);
     select(T.weapon,Object.keys(M.weapons).filter(id=>M.weaponAllowed(state.classId,id,equipment.race)).map(id=>[id,T.weaponNames[id]]),state.weaponId,id=>state.weaponId=id);
    }
    let result=null;try{result=M.create(state,T);}catch{}
    if(result){
     const summary=node('dl','dnd-creator-summary');
     for(const [name,value]of [[C.classId,C.classes[state.classId]],[T.hp,result.character.hp],[T.ac,result.character.armorClass],[T.pb,'+'+result.proficiency],[T.hd,'1d'+result.hitDice.sides],[T.speed,result.character.speedFt+' '+T.feet]])summary.append(node('dt','',name),node('dd','',value));aside.append(summary);
     if(step===5){
      const stats=node('dl','dnd-creator-summary');for(const [id,n]of Object.entries(result.character.abilities))stats.append(node('dt','',abilityName(id)),node('dd','',n+' ('+(R.modifier(n)>=0?'+':'')+R.modifier(n)+')'));main.append(stats);
      main.append(node('h4','',T.calculation),node('p','',T.ac+': '+result.armor.parts.join(' + ')+' = '+result.armor.value),node('p','',state.ancestryRules==='2014'?U.raceBonuses+': '+Object.entries(result.character.features.race.bonuses).map(([id,n])=>abilityName(id)+' +'+n).join(', '):T.references+': '+T.feats[R.backgrounds[state.backgroundId].feat]));
     }
    }else aside.append(node('p','dnd-creator-hint',T.intro));
    if(state.ancestryRules==='2014'&&state.speciesId){
     let race;try{race=result?.character.features.race||A.options(state.speciesId,state.subraceId);}catch{}
     if(race){
      const traits=node('details','dnd-creator-race');traits.open=step===1||step===5;traits.append(node('summary','',U.title+' · '+U.races[state.speciesId]+(state.subraceId?' · '+U.variants[state.subraceId]:'')));
      traits.append(node('p','',U.size+': '+U.sizes[race.size]),node('p','',U.darkvision+': '+race.darkvisionFt+' '+T.feet));
      for(const id of race.traits){const t=U.traits[id];if(t)traits.append(node('h4','',t[0]),node('p','',t[1]));}
      traits.append(node('p','dnd-creator-hint',U.scope));aside.append(traits);
     }
    }
    const glossary=node('details','dnd-creator-glossary');glossary.append(node('summary','',T.glossary));for(const id of Object.keys(R.terms)){const term=T.terms[id];glossary.append(node('h4','',term.name),node('p','',term.description),node('p','',term.formula));}aside.append(glossary);
    aside.append(node('p','dnd-creator-scope',state.ancestryRules==='2014'?U.scope:T.scope));
    const footer=node('footer');footer.append(button(T.cancel,()=>close(null)));
    if(step>0)footer.append(button(T.back,()=>{step--;render(true);}));
    if(step>0)footer.append(button(step===5?T.save:T.next,()=>{
     if(step===1){if(!state.name.trim())fail('DND_NAME_INVALID');if(state.ancestryRules==='2014'){A.options(state.speciesId,state.subraceId);const c={...state.raceChoices,abilities:state.speciesId==='half-elf'?['str','dex']:[],skills:state.speciesId==='half-elf'?['arcana','history']:[]};A.resolve({...state,raceChoices:c});}else if(!R.species[state.speciesId])fail('DND_SPECIES_UNKNOWN');if(!R.backgrounds[state.backgroundId])fail('DND_BACKGROUND_UNKNOWN');}
     if(step===2){if(R.abilityBudget(state.abilities,state.method).remaining!==0)fail('DND_POINT_BUY_UNSPENT');if(state.ancestryRules==='2014'){A.resolve({...state,raceChoices:{...state.raceChoices,skills:state.speciesId==='half-elf'?['arcana','history']:[]}});}else {const bg=R.backgrounds[state.backgroundId];if(state.bonusMode==='two-one'&&(state.plusTwo===state.plusOne||!bg.abilities.includes(state.plusTwo)||!bg.abilities.includes(state.plusOne)))fail('DND_BACKGROUND_BONUS_INVALID');}}
     if(step>=3){const built=M.create(state,T);if(step===5){try{close(library.upsert({name:built.character.name,character:built.character}));}catch{error.textContent=C.storageError;}return;}}
     step++;render(true);
    },'dnd-creator-primary'));
    content.append(main,aside);panel.append(heading,nav,content,error,footer,node('small','dnd-creator-license',T.attribution+(state.ancestryRules==='2014'?' '+U.attribution:'')));
    if(focus)heading.focus();else if(focusedLabel)Array.from(panel.querySelectorAll('input,select')).find(e=>e.getAttribute('aria-label')===focusedLabel)?.focus();
   }
   render(true);
  });
 }
 root.FHDndGuidedCreator=Object.freeze({open});
})(typeof globalThis!=='undefined'?globalThis:this);
