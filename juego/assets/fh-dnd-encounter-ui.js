/* Panel local del DM: catálogo, ejemplares persistentes y acciones mágicas. */
(function(root){'use strict';
 const headers={ac:['Clase de armadura','CA'],hp:['Puntos de golpe','PG'],str:['Fuerza','FUE'],dex:['Destreza','DES'],con:['Constitución','CON'],int:['Inteligencia','INT'],wis:['Sabiduría','SAB'],cha:['Carisma','CAR']};
 const abilityIds=['str','dex','con','int','wis','cha'];
 const assetScript=root.document?.currentScript?.src;let actionHelpSequence=0;
 function mount({host,document:doc=host.ownerDocument,read,write,notice=()=>{},dm=false}){
  const TR=root.FHDndCreatureTraits,X=root.FH_DND_CREATURE_TRAIT_TEXT,UI=root.FHDndCreatureTraitUI;const T=root.FH_DND_BESTIARY_TEXT,D=root.FHDndContent2014,B=root.FHDndBestiary,M=root.FHDndSpellActions,CT=root.FH_DND_CONTENT_TEXT;
  if(!T||!D||!B||!M)return ()=>{};let closed=false;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;},button=(label,run)=>{const n=el('button',label);n.type='button';n.onclick=()=>{try{run();}catch(e){notice(e.message==='DND_SPELL_EFFECT_MANUAL'?T.manualSpell:T.error);} };return n;},field=(label,input)=>{const n=el('label');input.setAttribute('aria-label',label);n.append(el('span',label),input);return n;};
  const damageUI=root.FHDndDamageUI;
  function stat(id,value){
   const [name,abbrev]=headers[id],wrap=el('span'),help=damageUI?.hint;
   const button=el(help?'button':'span');wrap.className='dnd-bestiary-stat';wrap.dataset.stat=id;
   wrap.style.whiteSpace='nowrap';
   button.className='dnd-bestiary-stat-value';button.setAttribute('aria-label',name+': '+value);
   if(help)button.type='button';
   const fallback=el('span',abbrev);fallback.setAttribute('aria-hidden','true');
   if(assetScript){
    const img=el('img');img.src=new URL('dnd-icons/'+id+'.png',assetScript).href;img.alt='';img.width=24;img.height=24;img.loading='lazy';img.decoding='async';img.style.cssText='object-fit:contain;vertical-align:middle';
    fallback.hidden=true;
    img.addEventListener('error',()=>{img.hidden=true;fallback.hidden=false;},{once:true});
    button.append(img);
   }
   const number=el('strong',value);
   if(help)damageUI.underline(number);
   button.append(fallback,doc.createTextNode(' '),number);
   if(help)return help(doc,wrap,button,name+': '+value);
   wrap.append(button);return wrap;
  }
  function statRow(pairs,kind){
   const row=el('p');row.className='dnd-bestiary-stats';row.dataset.stats=kind;
   for(const [key,value]of pairs)if(value!==undefined){
    if(row.firstChild)row.append(doc.createTextNode(' · '));
    row.append(headers[key]?stat(key,value):el('span',value));
   }
   return row;
  }

  const typeName=id=>damageUI?.name(id,X.damageTypes[id])||X.damageTypes[id]||id;
  const damageLabel=(row,id,magical=false)=>{if(damageUI)row.append(damageUI.label(doc,id,typeName(id),{magical}));else row.append(el('span',typeName(id)));};
  const rangeView=(range,dice)=>{const text=range.min===range.max?String(range.min):X.range(range);return damageUI?.rangeLabel?damageUI.rangeLabel(doc,text,dice):doc.createTextNode(text);};
  function rangeLines(line,byType,showEach=true){
   for(const [i,part] of (byType||[]).entries()){
    line.append(doc.createTextNode(i?' + ':' · '));
    const group=el('span');group.className='dnd-damage-range-component';group.style.whiteSpace='nowrap';
    damageLabel(group,part.type,part.magical);
    if(showEach)group.append(doc.createTextNode(' '),rangeView(part,part.dice));
    line.append(group);
   }
   return line;
  }
  const actionText=root.FH_DND_BESTIARY_ACTION_TEXT;
  function actionLine(host,label,reference,automaticAttackBonus,magical=false){
   const line=el('p');
   if(!reference){line.textContent=label;host.append(line);return line;}
   const [name,body]=reference,trigger=el('button',label),panel=el('div');
   trigger.type='button';trigger.className='dnd-bestiary-action-help';
   trigger.style.cssText='appearance:none;display:inline;border:0;background:transparent;color:inherit;cursor:pointer;font:inherit;padding:0;margin:0;min-height:0;text-align:inherit;text-decoration:underline;text-underline-offset:.16em';
   panel.hidden=true;panel.id='dnd-bestiary-action-description-'+(++actionHelpSequence);panel.className='dnd-bestiary-action-description';
   panel.setAttribute('aria-label',name);
   trigger.setAttribute('aria-controls',panel.id);trigger.setAttribute('aria-expanded','false');
   trigger.addEventListener('click',()=>{
    if(panel.hidden&&!panel.firstChild){
     const qualifier=name.match(/\(([^()]+)\)$/)?.[1];
     if(qualifier&&name!==label)panel.append(el('p',qualifier[0].toUpperCase()+qualifier.slice(1)+'.'));
     for(const paragraph of body.split('\n')){
      const prose=el('p');
      if(damageUI?.appendReference)damageUI.appendReference(prose,paragraph,{magical});else prose.textContent=paragraph;
      panel.append(prose);
     }
     const sourceAttack=body.match(/([+−-]\d+) a impactar/);
     if(sourceAttack&&Number(sourceAttack[1].replace('−','-'))!==automaticAttackBonus&&Number.isFinite(automaticAttackBonus)){
      const bonus=(automaticAttackBonus<0?'':'+')+automaticAttackBonus;
      panel.append(el('p','En esta versión, el ataque automático usa '+bonus+' a impactar.'));
     }
    }
    panel.hidden=!panel.hidden;trigger.setAttribute('aria-expanded',String(!panel.hidden));
   });
   line.append(trigger);host.append(line,panel);return line;
  }
  function creatureActionReference(host,actor){
   const table=actionText?.[actor.bestiaryId];
   for(const [i,a] of (actor.actions||[]).entries()){
    const reference=table?.actions[a.id];
    const label=T.actionNames[a.originalName]||reference?.[0]||T.action+' '+(i+1);
    let plan=[a],count='';
    if(a.originalName==='Multiattack'){
     try{plan=B.attackPlan(actor,a.id);count=' · '+X.attackCount(plan.length);}catch{plan=[];}
    }
    const parts=B.rangeByType(actor,plan,{includeDice:true}),packets=plan.flatMap(item=>B.damageParts(actor,item)),overall=B.damageRange(packets);
    const line=actionLine(host,label,reference,a.attack_bonus,TR.magicAttack(actor)||a.magical===true);
    if(parts.length)line.append(doc.createTextNode(count+' · '+(parts.length>1?'Total ':'')),rangeView(overall,packets.map(part=>part.dice)));
    rangeLines(line,parts,parts.length>1);
   }
   for(const ref of table?.extra||[])actionLine(host,ref[0],ref);
   for(const [key,title] of [['reactions','Reacciones'],['legendary','Acciones legendarias']]){
    if(!table?.[key]?.length)continue;
    const group=el('div');group.append(el('strong',title));
    for(const ref of table[key])actionLine(group,ref[0],ref);
    host.append(group);
   }
  }
  function onOpen(details,fill){
   const show=()=>{if(!details.open)return;details.removeEventListener('toggle',show);fill();};
   details.addEventListener('toggle',show);
  }
  function attackRangeLabel(actor,action){
   const plan=B.attackPlan(actor,action.id),parts=B.rangeByType(actor,plan);
   return X.range(B.actionRange(actor,action.id))+(parts.length>1?' total ('+parts.map(p=>typeName(p.type)+' '+X.range(p)).join(' · ')+')':'')+(plan.length>1?' · '+X.attackCount(plan.length):'');
  }
  function damageResult(action,spell=false){
   const hits=spell?action.events:action.attacks||[action];if(!Array.isArray(hits))return;const visible=hits.filter(hit=>hit&&(dm||hit.targetId==='player')&&Array.isArray(hit.damageBreakdown)&&hit.damageBreakdown.length);
   if(!visible.length)return;
   const result=el('section');result.className='dnd-damage-result';result.append(el('strong',spell?'Último conjuro · daño por tipo':'Último ataque · daño por tipo'));
   for(const [i,hit] of visible.entries()){
    if(visible.length>1)result.append(el('strong',spell?'Resultado '+(i+1):'Impacto '+(i+1)));
    const list=el('ul');
    for(const part of hit.damageBreakdown){
     if(!part||typeof part.type!=='string'||![part.rolled,part.applied,part.healing].every(n=>Number.isSafeInteger(n)&&n>=0))continue;
     const line=el('li');damageLabel(line,part.type,part.magical);
     line.append(doc.createTextNode(' · '+part.rolled+(spell?' antes de aplicar defensas':' tirado')+' → '+part.applied+' tras defensas'+(part.healing?' · Recupera '+part.healing+' PG':'')));list.append(line);
    }
    result.append(list,el('p','Total tras defensas: '+hit.damage));
   }
   box.append(result);
  }
  const tags=(ids,prefix='',fallback={})=>{const line=el('p',prefix);if(damageUI)damageUI.appendDefenses(line,ids,fallback);else line.textContent+=ids.map(id=>fallback[id]||id).join(', ');return line;};
  const box=el('section');box.className='dnd-encounter';host.append(box);
  function commit(state){if(closed)return;write(state);render();}
  function select(entries){const n=el('select');for(const [id,name]of entries){const o=el('option',name);o.value=id;n.append(o);}return n;}
  function render(){
   box.replaceChildren();const state=read();if(!state)return;
   if(state.lastEncounterAction)damageResult(state.lastEncounterAction);
   if(state.lastSpell)damageResult(state.lastSpell,true);
   if(dm){if(damageUI)box.append(damageUI.guide(doc));const book=el('details'),summary=el('summary',T.title+' · 334');book.append(summary);const query=el('input');query.type='search';query.setAttribute('aria-label',T.search);query.placeholder=T.search;
    const type=select([['',T.allTypes],...Object.entries(T.types)]),cr=el('input');cr.type='number';cr.min='0';cr.max='30';cr.step='0.125';cr.value='30';const results=el('div');results.className='dnd-bestiary-results';
    const filter=()=>{
     results.replaceChildren();
     for(const m of B.search({query:query.value,type:type.value,maxCr:cr.value},T.names)){
      const card=el('details');card.append(el('summary',T.names[m.id]+' · VD '+m.cr));
      onOpen(card,()=>{
       const actor={bestiaryId:m.id,actions:m.actions};
       card.append(statRow([['ac',m.armorClass],['hp',m.hp],['type',T.types[m.type]]],'vital'),statRow(abilityIds.map(id=>[id,m.abilities[id]]),'abilities'),...['resistances','immunities','vulnerabilities'].filter(k=>m[k].length).map(k=>tags(m[k],T[k]+': ',{...T.defenseNames,...root.FH_DND_RACE_TEXT?.damageTypes})));
       creatureActionReference(card,actor);
       card.append(button(T.add,()=>commit(B.add(read(),m.id,'creature-'+(root.crypto?.randomUUID?.()||Date.now().toString(36))))));
       UI?.view({host:card,actor,document:doc});
      });
      results.append(card);
     }
    };
    query.oninput=filter;type.onchange=filter;cr.oninput=filter;book.append(query,type,field(T.challenge,cr),results);filter();box.append(book);
    UI?.turns({host:box,document:doc,read,commit});
    const encounter=el('details');encounter.open=true;encounter.append(el('summary',T.encounter));if(!Object.keys(state.actors).length)encounter.append(el('p',T.empty));
    for(const [id,actor]of Object.entries(state.actors)){const row=el('article');row.append(el('strong',T.names[actor.bestiaryId]||T.self),statRow([['hp',actor.hp+'/'+actor.maxHp],['ac',actor.armorClass]],'vital'));const dtype=select(Object.entries(X.damageTypes)),magical=el('input'),critical=el('input'),silvered=el('input'),adamantine=el('input');for(const c of [magical,critical,silvered,adamantine])c.type='checkbox';const amount=el('input');amount.type='number';amount.min='0';amount.max='100000';amount.value='1';const adjustment=el('details');adjustment.append(el('summary',X.adjustHp));adjustment.append(field(T.amount,amount),field(X.typedDamage,dtype),field(X.magical,magical),field(X.critical,critical),field(X.silvered,silvered),field(X.adamantine,adamantine),button(T.damage,()=>commit(B.adjust(read(),id,Number(amount.value),false,{type:dtype.value,magical:magical.checked,critical:critical.checked,silvered:silvered.checked,adamantine:adamantine.checked}))),button(T.heal,()=>commit(B.adjust(read(),id,Number(amount.value),true))),button(T.remove,()=>commit(B.remove(read(),id))));const damagePreview=damageUI?.selected(dtype,type=>[{type,magical:magical.checked}],X.damageTypes);magical.addEventListener('change',()=>damagePreview?.refresh());row.append(adjustment);const actions=B.availableActions(actor);
     if(actions.length){const action=select(actions.map(a=>[a.id,(T.actionNames[a.originalName]||T.action)+' · '+attackRangeLabel(actor,a)])),target=select([...(state.player.classId==='unassigned'?[]:[['player',T.self]]),...Object.entries(state.actors).filter(([other])=>other!==id).map(([other,a])=>[other,T.names[a.bestiaryId]||other])]),confirmed=el('input'),ally=el('input'),sun=el('input'),melee=el('input'),close=el('input');for(const c of [confirmed,ally,sun,melee,close])c.type='checkbox';melee.checked=TR.actionKind(actor,action.value)==='melee';action.onchange=()=>melee.checked=TR.actionKind(actor,action.value)==='melee';const actionField=field(T.action,action);damageUI?.selected(action,key=>B.rangeByType(actor,B.attackPlan(actor,key),{includeDice:true}),X.damageTypes);row.append(actionField,field(T.target,target),field(X.ally,ally),field(X.sunlight,sun),field(X.melee,melee),...(Object.values(state.actors).some(a=>TR.get(a,'mucous-cloud'))?[field(X.closeRange,close)]:[]),field(X.confirmAction,confirmed),button(T.attack,()=>{const s=read(),next=B.strike(s,{id:'attack-'+root.crypto.randomUUID(),revision:s.revision,actorId:id,actionId:action.value,targetId:target.value,context:{allyWithin5ft:ally.checked,sunlight:sun.checked,melee:melee.checked,...(close.checked?{distanceFt:5}:{})}},{confirmed:confirmed.checked});commit(next);notice((next.lastEncounterAction.hit?T.hit:T.miss)+' · '+T.damage+' '+next.lastEncounterAction.damage+(next.lastEncounterAction.pendingEffect?' · '+X.pendingEffects[next.lastEncounterAction.pendingEffect]:''));}));}
     if(actionText?.[actor.bestiaryId]){const reference=el('details');reference.append(el('summary','Referencia de acciones'));onOpen(reference,()=>creatureActionReference(reference,actor));row.append(reference);}
     const submerged=el('input');submerged.type='checkbox';submerged.checked=actor.creatureEnvironment?.underwater===true;submerged.onchange=()=>commit(B.setEnvironment(read(),id,submerged.checked));row.append(field(X.underwater,submerged));if(actor.abolethDisease)row.append(el('p',X.disease),button(X.moisten,()=>commit(B.moistenSkin(read(),id))));UI?.controls({host:row,id,read,commit,notice,document:doc});encounter.append(row);}box.append(encounter);
   }
   const records=Object.values(state.bestiary?.carried===true?state.bestiary.entries||{}:{}).filter(e=>e?.monsterId&&Object.hasOwn(D.monsters,e.monsterId));if(records.length){const journal=el('details');journal.className='dnd-bestiary-journal';journal.append(el('summary',X.journalTitle));for(const entry of records){const page=el('section'),notes=el('textarea');notes.value=entry.notes||'';notes.maxLength=4000;page.append(el('h4',T.names[entry.monsterId]));for(const attack of Object.values(entry.attacks||{})){const original=D.monsters[entry.monsterId].actions.find(a=>a.id===attack.actionId);const line=el('p',(T.actionNames[original?.originalName]||T.action)+' · '+(attack.byType?.length>1?'Total ':''));
    let totalDice,parts=attack.byType;
    if(original)try{
     const profile={bestiaryId:entry.monsterId,actions:D.monsters[entry.monsterId].actions},plan=B.attackPlan(profile,original.id);
     const packets=plan.flatMap(item=>B.damageParts(profile,item)),range=B.damageRange(packets),live=B.rangeByType(profile,plan,{includeDice:true});
     if(attack.min===range.min&&attack.max===range.max&&attack.count===plan.length){
      totalDice=packets.map(item=>item.dice);
      parts=parts?.map(part=>({...part,dice:live.find(item=>item.type===part.type&&item.magical===part.magical&&item.min===part.min&&item.max===part.max)?.dice}));
     }
    }catch{/* Un apunte anterior conserva sus números aunque cambie el catálogo. */}
    line.append(rangeView(attack,totalDice));page.append(rangeLines(line,parts,parts?.length>1));}page.append(field(X.notes,notes),button(X.saveNotes,()=>{commit(B.recordObservation(read(),entry.monsterId,{notes:notes.value}));notice(X.journalSaved);}));journal.append(page);}box.append(journal);}
   if(state.player.spellcasting?.concentration){const line=el('p',T.concentration+': '+CT.spellNames[state.player.spellcasting.concentration.spellId]);line.append(button(T.endConcentration,()=>{const next=JSON.parse(JSON.stringify(read()));next.player.spellcasting.concentration=null;next.revision++;commit(next);}));box.append(line);}
   const grants=M.grants(state.player);if(!grants.length)return;const magic=el('details');magic.append(el('summary',T.spell));const spells=select(grants.map(s=>[s.origin+'|'+s.id,CT.spellNames[s.id]||s.id])),targets=select([['player',T.self],...Object.entries(state.actors).map(([id,a])=>[id,T.names[a.bestiaryId]||id])]),slot=el('input');slot.type='number';slot.min='0';slot.max='9';const components=el('input');components.type='checkbox';const acceptSpell=el('input'),sunlight=el('input');acceptSpell.type=sunlight.type='checkbox';const costly=el('input');costly.type='checkbox';const confirm=el('input');confirm.type='checkbox';const innate=el('input');innate.type='checkbox';const ritual=el('input');ritual.type='checkbox';const restoration=select([['',X.chooseEffect],['disease',X.cureDisease]]);restoration.hidden=true;const sync=()=>{restoration.hidden=spells.value.split('|')[1]!=='lesser-restoration';slot.value=D.spells[spells.value.split('|')[1]].level;};spells.onchange=sync;sync();
   magic.append(field(T.spell,spells),field(root.FH_DND_TEXT?.selectTarget||T.confirm,targets),field(T.slot,slot),restoration,...(dm?[field(X.acceptSpell,acceptSpell),field(X.sunlight,sunlight)]:[]),field(T.components,components),field(T.costly,costly),field(T.confirm,confirm),field(T.innate,innate),field(T.ritual,ritual),button(T.cast,()=>{const [origin,spellId]=spells.value.split('|'),s=read();commit(M.cast(s,{id:'cast-'+root.crypto.randomUUID(),revision:s.revision,actorId:'player',origin,spellId,...(spellId==='lesser-restoration'&&restoration.value?{restore:restoration.value}:{}),slotLevel:Number(slot.value),targets:[targets.value],innate:innate.checked,ritual:ritual.checked,components:{verbal:components.checked,somatic:components.checked,material:components.checked,costlyMaterial:costly.checked,consumedMaterial:costly.checked},targetConfirmed:confirm.checked,...(dm?{traitDecisions:{[targets.value]:{acceptSpell:acceptSpell.checked}},environment:{sunlight:sunlight.checked}}:{})},{dm,chooseLegendary:info=>UI.choose({...info,target:read().actors[info.targetId]})}));notice(T.spellDone);}));
   if(dm){const manual=el('details');manual.append(el('summary',T.manual));const damage=el('input'),healing=el('input');for(const n of [damage,healing]){n.type='number';n.min='0';n.max='100000';n.value='0';}const dtype=select(Object.entries(X.damageTypes)),condition=select([['',T.conditions],...Object.entries(T.conditionNames)]);manual.append(field(T.damage,damage),field(T.heal,healing),dtype,condition,button(T.cast,()=>{const [origin,spellId]=spells.value.split('|'),s=read();commit(M.cast(s,{id:'cast-'+root.crypto.randomUUID(),revision:s.revision,actorId:'player',origin,spellId,...(spellId==='lesser-restoration'&&restoration.value?{restore:restoration.value}:{}),slotLevel:Number(slot.value),targets:[targets.value],innate:innate.checked,ritual:ritual.checked,components:{verbal:components.checked,somatic:components.checked,material:components.checked,costlyMaterial:costly.checked,consumedMaterial:costly.checked},targetConfirmed:confirm.checked,traitDecisions:{[targets.value]:{acceptSpell:acceptSpell.checked}},environment:{sunlight:sunlight.checked},manual:true,outcomes:[{targetId:targets.value,damage:Number(damage.value),healing:Number(healing.value),type:dtype.value,...(condition.value?{conditions:[condition.value]}:{})}]},{dm:true}));notice(T.spellDone);}));damageUI?.selected(dtype,undefined,X.damageTypes);magic.append(manual);}damageUI?.selected(spells,value=>(D.spells[value.split('|')[1]]?.damage||[]).map(item=>({type:item.type,magical:item.magical===true})),X.damageTypes);box.append(magic);
  }render();const unmount=()=>{closed=true;box.remove();};unmount.refresh=()=>{if(!closed)render();};return unmount;
 }
 root.FHDndEncounterUI=Object.freeze({mount});
})(globalThis);
