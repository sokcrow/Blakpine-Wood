/* DM trait decisions and turn controls. Rendering contains no duplicate rules. */
(function(root){'use strict';
 let spellDetailSequence=0;
 const abilityNames={str:'Fuerza',dex:'Destreza',con:'Constitución',int:'Inteligencia',wis:'Sabiduría',cha:'Carisma'};
 const castingTimes={
  '1 action':['action','1 acción'],
  '1 bonus action':['bonus','1 acción adicional'],
  '1 reaction':['reaction','1 reacción'],
  '1 minute':['casting','1 minuto'],
  '10 minutes':['casting','10 minutos'],
  '1 hour':['casting','1 hora']
 };
 const additionalSpellSaves={'detect-thoughts':'wis',levitate:'con','power-word-stun':'con',sanctuary:'wis'};
 const spellEntries=actor=>(root.FHDndCreatureTraits?.entries(actor)||[]).filter(t=>t.spellcasting?.spells.length);
 const hasSpells=actor=>spellEntries(actor).length>0;
 const timing=spell=>castingTimes[spell?.casting_time]||['casting',''];
 const sign=n=>(n>=0?'+':'')+n;
 function profile(actor,casting,casterLevel){
  const actorScore=actor.abilities?.[casting.ability],monster=root.FHDndContent2014?.monsters?.[actor.bestiaryId],
   score=Number.isInteger(actorScore)?actorScore:monster?.abilities?.[casting.ability];
  const modifier=Number.isInteger(score)?Math.floor((score-10)/2):null;
  const components=casting.components.map(part=>({V:'verbal',S:'somático',M:'material'}[part])).filter(Boolean);
  const stats=[casterLevel?'Lanzador de nivel '+casterLevel:null,
   abilityNames[casting.ability]?(abilityNames[casting.ability]+(modifier!==null?' ('+sign(modifier)+')':'')):null,
   Number.isFinite(casting.dc)?'CD '+casting.dc:null,
   Number.isFinite(casting.attackBonus)&&casting.attackBonus!==0?sign(casting.attackBonus)+' al ataque de conjuro':null,
   components.length?'componentes '+components.join(', ')+(components.includes('material')?'':' (sin materiales)'):'sin componentes'
  ].filter(Boolean);
  return {modifier,stats};
 }
 function contextualEffect(copy,id,spell,casting){
  const ability=abilityNames[additionalSpellSaves[id]||spell.dc?.dc_type?.index];
  let result=copy;
  if(ability&&Number.isFinite(casting.dc)){
   const dc='CD '+casting.dc;
   switch(id){
    case 'dispel-evil-and-good':
     result+=' Para devolver a una criatura a su plano, primero debe impactarla con un ataque de conjuro cuerpo a cuerpo; aquella puede evitarlo con una salvación de Carisma '+dc+'.';break;
    case 'heat-metal':
     result=result.replace('quien no suelta el objeto tiene desventaja temporal','una criatura que sostenga o lleve el objeto hace una salvación de Constitución '+dc+' tras recibir el daño: si falla, debe soltarlo si puede. Si no lo suelta, tiene desventaja en ataques y pruebas hasta el comienzo del siguiente turno del lanzador');break;
    case 'levitate':
     result=result.replace('puede resistir con Constitución','puede resistir con una salvación de Constitución '+dc);break;
    case 'scrying':
     result=result.replace('una salvación de Sabiduría modificada por el vínculo','una salvación de Sabiduría '+dc+' cuya tirada se modifica según el vínculo');break;
    default:{
     const save=new RegExp('(salvaci[oó](?:n|nes) de '+ability+')','i');
     result=save.test(result)?result.replace(save,'$1 '+dc):result+' Salvación de '+ability+' '+dc+'.';
    }
   }
  }
  if((spell.attack_type||id==='dispel-evil-and-good')&&Number.isFinite(casting.attackBonus)){
   result+=' Ataque de conjuro: '+sign(casting.attackBonus)+'.';
  }
  return result;
 }
 function spellList(doc,section,casting,spells,modifier,timingKind){
  const H=root.FHDndDamageUI,names=root.FH_DND_CONTENT_TEXT?.spellNames||{},effects=root.FHDndCreatureSpellReference||{};
  const add=(node,copy)=>node.append(doc.createTextNode(copy));
  const groups=new Map(),atWill={title:'A voluntad',order:0},cantrips={title:'Trucos (a voluntad)',order:1};
  for(const {grant,definition} of spells){
   const usage=grant.usage,level=grant.level,count=casting.slots[level];let group;
   if(usage?.type==='at will')group=atWill;
   else if(usage?.type==='per day')group={title:usage.times+' '+(usage.times===1?'vez':'veces')+' al día por conjuro',order:20+usage.times};
   else if(level===0)group=cantrips;
   else group={title:'Nivel '+level+(count?' ('+count+' '+(count===1?'espacio':'espacios')+')':''),order:level+2};
   if(!groups.has(group.order))groups.set(group.order,{...group,spells:[]});
   groups.get(group.order).spells.push({grant,definition});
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
  add(label,'Conjuros · ');
  for(const [i,group] of [...groups.values()].sort((a,b)=>a.order-b.order).entries()){
   if(i)add(label,'; ');
   add(label,group.title+': ');
   for(const [j,{grant,definition}] of group.spells.entries()){
    if(j)add(label,', ');
    const name=names[grant.id]||grant.id;
    if(!effects[grant.id])add(label,name);
    else{
     const wrap=doc.createElement('span'),toggle=doc.createElement('button'),term=doc.createElement('span');
     wrap.className='dnd-creature-spell';wrap.dataset.spell=grant.id;
     toggle.type='button';term.textContent=name;H?.underline(term);toggle.append(term);
     toggle.style.cssText='appearance:none;border:0;background:none;color:inherit;font:inherit;cursor:pointer;margin:0;padding:0;min-height:0';
     toggle.setAttribute('aria-controls',detail.id);toggle.setAttribute('aria-expanded','false');
     toggle.onclick=()=>{
      if(activeSpell===toggle){closeSpell();return;}
      activeSpell?.setAttribute('aria-expanded','false');activeSpell=toggle;toggle.setAttribute('aria-expanded','true');
      detail.replaceChildren();detail.hidden=false;
      const copy=contextualEffect(effects[grant.id],grant.id,definition,casting);
      if(H?.appendReference)H.appendReference(detail,copy,{spellModifier:modifier});else detail.textContent=copy;
     };
     toggle.onkeydown=event=>{if(event.key==='Escape'&&activeSpell===toggle)closeSpell();};
     wrap.append(toggle);label.append(wrap);
    }
    if(timingKind==='casting'){
     const [,time]=timing(definition);if(time)add(label,' ('+time+')');
    }
   }
  }
  add(label,'.');
 }
 function addSpells({actor,document:doc,groupFor}){
  const definitions=root.FHDndContent2014?.spells||{};
  for(const {spellcasting:casting} of spellEntries(actor)){
   const groups=new Map();
   for(const grant of casting.spells){
    const definition=definitions[grant.id]||{},[kind]=timing(definition);
    if(!groups.has(kind))groups.set(kind,[]);
    groups.get(kind).push({grant,definition});
   }
   const {modifier}=profile(actor,casting);
   for(const [kind,spells] of groups)spellList(doc,groupFor(kind),casting,spells,modifier,kind);
  }
 }
 function view({host,actor,document:doc=host.ownerDocument}){
  const T=root.FHDndCreatureTraits,X=root.FH_DND_CREATURE_TRAIT_TEXT;if(!T||!X)return;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const entries=T.entries(actor);if(!entries.length)return;const section=el('details');section.append(el('summary',X.title+' · '+entries.length));
  const renderProse=(node,copy)=>{
   if(root.FHDndDamageUI?.appendReference)root.FHDndDamageUI.appendReference(node,copy);else node.textContent=copy;
   return node;
  };
  for(const t of entries){
   const row=el('section'),ref=X.references[actor.bestiaryId]?.[t.id];
   row.append(el('strong',ref?.name||X.names[t.id]));
   if(t.spellcasting?.spells.length){
    // La lista y los usos son datos estructurados; este dato opcional solo se publica si la ficha lo declara.
    const level=ref?.text?.match(/lanzador(?:a)? de conjuros de nivel (\d+)/i)?.[1];
    const {stats}=profile(actor,t.spellcasting,level);
    const slots=Object.entries(t.spellcasting.slots).map(([k,count])=>'nivel '+k+': '+count).join(', ');
    if(slots)stats.push('espacios por nivel: '+slots);
    row.append(el('p',stats.join(' · ') + '.'));
    row.append(el('small','Consultá los conjuros en sus grupos de acciones. Los efectos de referencia se muestran en su nivel base; no se descuentan espacios ni usos automáticamente.'));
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
 root.FHDndCreatureTraitUI=Object.freeze({view,turns,controls,choose,hasSpells,addSpells});
})(globalThis);
