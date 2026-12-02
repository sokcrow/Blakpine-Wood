/* DM trait decisions and turn controls. Rendering contains no duplicate rules. */
(function(root){'use strict';
 let spellDetailSequence=0;
 const abilityNames={str:'Fuerza',dex:'Destreza',con:'Constitución',int:'Inteligencia',wis:'Sabiduría',cha:'Carisma'};
 function spellList(doc,section,casting,casterLevel){
  const H=root.FHDndDamageUI,names=root.FH_DND_CONTENT_TEXT?.spellNames||{},effects=root.FHDndCreatureSpellReference||{};
  const add=(node,copy)=>node.append(doc.createTextNode(copy));
  const groups=new Map(),atWill={title:'A voluntad',order:0},cantrips={title:'Trucos (a voluntad)',order:1};
  const profile=[casterLevel?'Lanzador de nivel '+casterLevel:null,abilityNames[casting.ability],
   Number.isFinite(casting.dc)?'CD '+casting.dc:null,
   Number.isFinite(casting.attackBonus)&&casting.attackBonus!==0?(casting.attackBonus>0?'+':'')+casting.attackBonus+' al ataque de conjuro':null
  ].filter(Boolean);
  for(const spell of casting.spells){
   const usage=spell.usage,level=spell.level,count=casting.slots[level];let group;
   if(usage?.type==='at will')group=atWill;
   else if(usage?.type==='per day')group={title:usage.times+' '+(usage.times===1?'vez':'veces')+' al día por conjuro',order:20+usage.times};
   else if(level===0)group=cantrips;
   else group={title:'Nivel '+level+(count?' ('+count+' '+(count===1?'espacio':'espacios')+')':''),order:level+2};
   if(!groups.has(group.order))groups.set(group.order,{...group,spells:[]});
   groups.get(group.order).spells.push(spell);
  }
  const label=doc.createElement('p'),detail=doc.createElement('p');
  label.className='dnd-creature-spells';detail.className='dnd-creature-spell-detail';
  detail.id='dnd-creature-spell-detail-'+(++spellDetailSequence);detail.hidden=true;section.append(label,detail);
  let activeSpell=null;
  const closeSpell=()=>{activeSpell?.setAttribute('aria-expanded','false');activeSpell=null;detail.hidden=true;};
  detail.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&activeSpell&&!event.defaultPrevented){
    const previous=activeSpell;closeSpell();previous.focus();
   }
  });
  const components=casting.components.map(part=>({V:'verbal',S:'somático',M:'material'}[part])).filter(Boolean);
  if(components.length)profile.push('componentes '+components.join(', ')+(components.includes('material')?'':' (sin materiales)'));
  else if(casting.components.length===0)profile.push('sin componentes');
  if(profile.length)add(label,profile.join(' · ')+'. ');
  for(const [i,group] of [...groups.values()].sort((a,b)=>a.order-b.order).entries()){
   if(i)add(label,'; ');
   add(label,group.title+': ');
   for(const [j,spell] of group.spells.entries()){
    if(j)add(label,', ');
    const name=names[spell.id]||spell.id;
    if(!effects[spell.id]||!H?.hint){add(label,name);continue;}
    const wrap=doc.createElement('span'),toggle=doc.createElement('button'),term=doc.createElement('span');
    wrap.className='dnd-creature-spell';wrap.dataset.spell=spell.id;
    toggle.type='button';term.textContent=name;H.underline(term);toggle.append(term);
    toggle.style.cssText='appearance:none;border:0;background:none;color:inherit;font:inherit;cursor:pointer;margin:0;padding:0;min-height:0';
    toggle.setAttribute('aria-controls',detail.id);toggle.setAttribute('aria-expanded','false');
    toggle.onclick=()=>{
     if(activeSpell===toggle){closeSpell();return;}
     activeSpell?.setAttribute('aria-expanded','false');activeSpell=toggle;toggle.setAttribute('aria-expanded','true');
     detail.replaceChildren();detail.hidden=false;
     if(H.appendReference)H.appendReference(detail,effects[spell.id]);else detail.textContent=effects[spell.id];
    };
    toggle.onkeydown=event=>{if(event.key==='Escape'&&activeSpell===toggle)closeSpell();};
    wrap.append(toggle);label.append(wrap);
   }
  }
  add(label,'.');
  const note=doc.createElement('small');note.textContent='Consulta del DM. Los efectos se muestran en su nivel base; no se descuentan espacios ni usos automáticamente.';section.append(note);
 }
 function view({host,actor,document:doc=host.ownerDocument}){
  const T=root.FHDndCreatureTraits,X=root.FH_DND_CREATURE_TRAIT_TEXT;if(!T||!X)return;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const entries=T.entries(actor);if(!entries.length)return;const section=el('details');section.append(el('summary',X.title+' · '+entries.length));
  const delayed=[],renderProse=(node,copy)=>{
   if(root.FHDndDamageUI?.appendReference)root.FHDndDamageUI.appendReference(node,copy);else node.textContent=copy;
   return node;
  };
  for(const t of entries){
   const row=el('section'),ref=X.references[actor.bestiaryId]?.[t.id];
   row.append(el('strong',ref?.name||X.names[t.id]));
   if(t.spellcasting?.spells.length){
    // La lista y los usos son datos estructurados; este dato opcional solo se publica si la ficha lo declara.
    const level=ref?.text?.match(/lanzador(?:a)? de conjuros de nivel (\d+)/i)?.[1];
    delayed.push(()=>spellList(doc,row,t.spellcasting,level));
   }
   else{
    const summary=X.combatSummary(t,ref);
    if(summary)row.append(renderProse(el('p'),summary));
    if(ref?.text&&ref.text!==summary){
     const toggle=el('button','Ver detalle'),full=el('p');
     toggle.type='button';toggle.className='dnd-creature-trait-detail';full.hidden=true;
     toggle.style.cssText='appearance:none;vertical-align:baseline;min-height:0;min-width:0;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;text-decoration:underline;text-underline-offset:.16em';
     toggle.setAttribute('aria-expanded','false');
     toggle.onclick=()=>{if(full.hidden&&!full.firstChild)renderProse(full,ref.text);full.hidden=!full.hidden;toggle.textContent=full.hidden?'Ver detalle':'Ocultar detalle';toggle.setAttribute('aria-expanded',String(!full.hidden));};
     row.append(toggle,full);
    }
   }
   if(t.usage)row.append(el('small',X.remaining+': '+T.remaining(actor,t.id)));
   section.append(row);
  }
  if(delayed.length)section.addEventListener('toggle',function populate(){
   if(!section.open)return;
   section.removeEventListener('toggle',populate);
   delayed.forEach(render=>render());
  });
  host.append(section);
 }

 function choose(info){const X=root.FH_DND_CREATURE_TRAIT_TEXT,B=root.FH_DND_BESTIARY_TEXT;return root.confirm(X.legendaryPrompt(B.names[info.target?.bestiaryId]||B.names[info.bestiaryId]||X.title,info.total,info.dc,info.remaining));}
 function turns({host,read,commit,document:doc=host.ownerDocument}){
  const X=root.FH_DND_CREATURE_TRAIT_TEXT,B=root.FH_DND_BESTIARY_TEXT,K=root.FHDndBestiary,state=read();if(!Object.keys(state.actors).length&&state.player.classId==='unassigned')return;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;},field=(label,input)=>{const n=el('label');input.setAttribute('aria-label',label);n.append(el('span',label),input);return n;},section=el('section');section.className='dnd-creature-turns';section.append(el('h3',X.turns));const t=state.creatureTurns,id=t?.order[t.at]||Object.keys(state.actors)[0]||'player';section.append(el('p',X.round+' '+(t?.round||1)+' · '+(id==='player'?B.self:B.names[state.actors[id]?.bestiaryId])));
  const sunlight=el('input'),water=el('input');sunlight.type=water.type='checkbox';section.append(field(X.sunlight,sunlight),field(X.runningWater,water));
  const button=el('button',t?.active?X.endTurn:X.startTurn);button.type='button';button.onclick=()=>{try{const s=read();commit(K.turn(s,{id:'turn-'+root.crypto.randomUUID(),revision:s.revision,phase:s.creatureTurns?.active?'end':'start',environment:{sunlight:sunlight.checked,runningWater:water.checked}}));}catch{host.dispatchEvent(new CustomEvent('dnd-trait-error',{bubbles:true}));}};section.append(button);host.append(section);
  const affected=[['player',state.player],...Object.entries(state.actors)].filter(([,a])=>a.mucousCloud);if(affected.length){for(const [key,a] of affected)section.append(el('p',X.mucusActive(key==='player'?B.self:B.names[a.bestiaryId]||key,a.mucousCloud.remainingSeconds)));const advance=el('button',X.advanceHour);advance.type='button';advance.disabled=!!t?.active;advance.onclick=()=>{try{commit(K.advanceTime(read(),3600));}catch{host.dispatchEvent(new CustomEvent('dnd-trait-error',{bubbles:true}));}};section.append(advance);}
 }
 function controls({host,id,read,commit,notice,document:doc=host.ownerDocument}){
  const T=root.FHDndCreatureTraits,X=root.FH_DND_CREATURE_TRAIT_TEXT,K=root.FHDndBestiary,actor=read().actors[id];view({host,actor,document:doc});
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;},field=(label,input)=>{const n=el('label');input.setAttribute('aria-label',label);n.append(el('span',label),input);return n;},button=(label,run,error=X.error)=>{const b=el('button',label);b.type='button';b.onclick=()=>{try{run();}catch{notice(error);}};return b;};
  if(T.get(actor,'mucous-cloud')){const cloud=el('details'),target=el('select'),trigger=el('select'),underwater=el('input'),distance=el('input'),s=read();underwater.type=distance.type='checkbox';cloud.append(el('summary',X.mucusControls));
   for(const [key,a]of [...(s.player.classId==='unassigned'?[]:[['player',s.player]]),...Object.entries(s.actors)].filter(([key])=>key!==id)){const o=el('option',key==='player'?root.FH_DND_BESTIARY_TEXT.self:root.FH_DND_BESTIARY_TEXT.names[a.bestiaryId]||key);o.value=key;target.append(o);}
   for(const [key,label]of [['touch',X.mucusTouch],['melee-hit',X.mucusMelee]]){const o=el('option',label);o.value=key;trigger.append(o);}cloud.append(field(X.target,target),trigger,field(X.mucusUnderwater,underwater),field(X.mucusDistance,distance),button(X.mucusRoll,()=>{const s=read(),next=K.mucousCloud(s,{id:'mucus-'+root.crypto.randomUUID(),revision:s.revision,actorId:id,targetId:target.value,trigger:trigger.value,underwater:underwater.checked,within5ft:distance.checked},{chooseLegendary:info=>choose({...info,target:target.value==='player'?s.player:s.actors[target.value]})});commit(next);notice(next.lastMucousCloud.success?X.mucusSaved:X.mucusFailed(next.lastMucousCloud.hours));},X.mucusError));host.append(cloud);
  }
  const section=el('details');section.append(el('summary',X.savingThrow));const ability=el('select');for(const id of ['str','dex','con','int','wis','cha']){const o=el('option',root.FH_DND_TEXT?.saveName?.(id)||id.toUpperCase());o.value=id;ability.append(o);}const dc=el('input');dc.type='number';dc.min='1';dc.max='100';dc.value='12';const magical=el('input'),sun=el('input');magical.type=sun.type='checkbox';section.append(field(X.ability,ability),field(X.dc,dc),field(X.magical,magical),field(X.sunlight,sun),button(X.rollSave,()=>{const s=read(),n=K.save(s,{id:'save-'+root.crypto.randomUUID(),revision:s.revision,actorId:id,ability:ability.value,dc:Number(dc.value),magical:magical.checked,sunlight:sun.checked},{chooseLegendary:info=>choose({...info,bestiaryId:actor.bestiaryId})});commit(n);notice((n.lastCreatureSave.success?X.success:X.failure)+' · '+n.lastCreatureSave.roll+(n.lastCreatureSave.legendaryUsed?' · '+X.names['legendary-resistance']:''));}));host.append(section);
  if(T.entries(actor).some(t=>t.usage)){const rests=el('details');rests.append(el('summary',X.remaining),el('p',X.restHelp));for(const [kind,label]of [['short-rest',X.shortRest],['long-rest',X.longRest],['new-day',X.newDay]])rests.append(button(label,()=>commit(K.recover(read(),id,kind))));host.append(rests);}
 }
 root.FHDndCreatureTraitUI=Object.freeze({view,turns,controls,choose});
})(globalThis);
