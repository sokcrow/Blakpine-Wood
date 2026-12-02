/* DM trait decisions and turn controls. Rendering contains no duplicate rules. */
(function(root){'use strict';
 let spellDetailSequence=0;
 const abilityNames={str:'Fuerza',dex:'Destreza',con:'Constitución',int:'Inteligencia',wis:'Sabiduría',cha:'Carisma'};
 const hasSpells=actor=>(root.FHDndCreatureSpellReference?.forCreature(actor).length||0)>0;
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
 const when={
  'probe':'al profundizar',unwilling:'si el objetivo no quiere','held-by-hostile':'si un hostil lleva el objeto',
  dismiss:'al desterrar','creature-target':'contra una criatura','held-or-worn':'si lleva el objeto',
  'incoming-attack':'para el atacante','later-turns':'posterior','enter-or-start':'al entrar o empezar turno'
 };
 const saveLabel=(save,qualify=true)=>'Salvación de '+abilityNames[save.ability]+(save.dc!==null?' CD '+save.dc:'')+
  (qualify&&when[save.trigger]?' ('+when[save.trigger]+')':'');
 const attackLabel=attack=>'Ataque de conjuro'+(attack.bonus!==null?' '+sign(attack.bonus):'');
 function resolutionLabel(r){
  switch(r.kind){
   case 'attack':return attackLabel(r.attack);
   case 'save':return (r.hpMaximum?'Hasta '+r.hpMaximum+' PG · ':'')+saveLabel(r.save);
   case 'attack-save':return attackLabel(r.attack)+' y '+saveLabel(r.save).replace(/^S/,'s');
   case 'healing':return 'Curación';
   case 'revival':return 'Devuelve la vida';
   case 'restoration':return 'Quita afecciones';
   case 'stabilize':return 'Estabiliza sin curar PG';
   case 'contest':return 'Prueba enfrentada: '+abilityNames[r.check.ability]+' contra '+abilityNames[r.check.opposedAbility];
   case 'conditional-check':return 'Prueba de '+abilityNames[r.check.ability]+' si supera el nivel del espacio';
   case 'inspection':return 'Ilusión; Investigación para descubrirla'+(r.check.dc!==null?' (CD '+r.check.dc+')':'');
   case 'hp-pool':return 'Tirada de PG; sin ataque ni salvación';
   case 'hp-threshold':return 'Afecta con '+r.maximum+' PG o menos; sin salvación';
   case 'automatic-damage':return 'Daño sin tirada de ataque ni salvación';
   case 'utility':return 'Sin ataque ni salvación';
   default:return 'Resolución sin clasificar';
  }
 }
 function contextualEffect(copy,row){
  const {id,resolution:{save,attack,check,kind}}=row;
  let result=copy;
  if(save?.dc!==null&&save?.dc!==undefined){
   const dc='CD '+save.dc,ability=abilityNames[save.ability];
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
     const pattern=new RegExp('(salvaci[oó](?:n|nes) de '+ability+')','i');
     result=pattern.test(result)?result.replace(pattern,'$1 '+dc):result+' '+saveLabel(save,false)+'.';
    }
   }
  }
  if(attack&&attack.bonus!==null)result+=' Ataque de conjuro: '+sign(attack.bonus)+'.';
  if(kind==='inspection'&&check.dc!==null)result+=' Una criatura que examina la ilusión puede descubrirla con una prueba de Inteligencia (Investigación) CD '+check.dc+'.';
  if(kind==='conditional-check')result+=' Para esa prueba, la CD es '+check.dcBase+' + el nivel del conjuro objetivo.';
  return result;
 }
 function spellList(doc,section,spells,timingKind){
  const H=root.FHDndDamageUI,names=root.FH_DND_CONTENT_TEXT?.spellNames||{},effects=root.FHDndCreatureSpellReference.effects;
  const el=(tag,content)=>{const n=doc.createElement(tag);if(content!==undefined)n.textContent=content;return n;};
  const levels=new Map(),block=el('div');
  block.className='dnd-creature-spells';block.append(el('p','Conjuros'));section.append(block);
  for(const row of spells){if(!levels.has(row.level))levels.set(row.level,[]);levels.get(row.level).push(row);}
  let active=null;
  const closeSpell=()=>{if(!active)return;active.toggle.setAttribute('aria-expanded','false');active.detail.hidden=true;active=null;};
  for(const [level,rows] of [...levels.entries()].sort((a,b)=>a[0]-b[0])){
   const seq=++spellDetailSequence,group=el('div'),list=el('ul');
   group.className='dnd-creature-spell-level';group.dataset.level=String(level);
   const slots=rows.find(row=>row.usage.type==='slots')?.usage.count;
   const heading=el('strong',level===0?'Trucos':'Nivel '+level+(slots?' ('+slots+' '+(slots===1?'espacio':'espacios')+')':''));
   heading.id='dnd-creature-spell-level-'+seq;list.setAttribute('aria-labelledby',heading.id);
   list.style.cssText='margin:.25em 0 .65em;padding-inline-start:1.25em';
   group.append(heading,list);block.append(group);
   for(const row of rows){
    const uid=++spellDetailSequence,item=el('li'),name=names[row.id]||row.id;
    item.className='dnd-creature-spell';item.dataset.spell=row.id;item.dataset.resolution=row.resolution.kind;
    const parts=[resolutionLabel(row.resolution)];
    if(row.usage.type==='at-will')parts.push('a voluntad');
    if(row.usage.type==='per-day')parts.push(row.usage.times+' '+(row.usage.times===1?'vez':'veces')+' al día');
    if(timingKind==='casting'&&row.timing.amount!==null)parts.push(row.timing.amount+' '+(row.timing.unit==='hour'?'hora':'minuto')+(row.timing.amount===1?'':'s'));
    const meta=el('span',' · '+parts.join(' · '));
    meta.className='dnd-creature-spell-resolution';meta.id='dnd-creature-spell-resolution-'+uid;
    const effect=effects[row.id];
    if(!effect)item.append(el('span',name),meta);
    else{
     const detail=el('p'),toggle=el('button'),term=el('span',name);
     detail.id='dnd-creature-spell-detail-'+uid;detail.className='dnd-creature-spell-detail';detail.hidden=true;
     toggle.type='button';toggle.className='dnd-creature-spell-toggle';H?.underline(term);toggle.append(term);
     toggle.style.cssText='appearance:none;border:0;background:none;color:inherit;font:inherit;cursor:pointer;margin:0;padding:0;min-height:0';
     toggle.setAttribute('aria-controls',detail.id);toggle.setAttribute('aria-describedby',meta.id);toggle.setAttribute('aria-expanded','false');
     toggle.onclick=()=>{
      if(active?.toggle===toggle){closeSpell();return;}
      closeSpell();active={toggle,detail};toggle.setAttribute('aria-expanded','true');
      detail.replaceChildren();detail.hidden=false;
      const copy=contextualEffect(effect,row);
      if(H?.appendReference)H.appendReference(detail,copy,{spellModifier:row.modifier});else detail.textContent=copy;
     };
     toggle.onkeydown=event=>{if(event.key==='Escape'&&active?.toggle===toggle)closeSpell();};
     detail.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&active?.toggle===toggle&&!event.defaultPrevented){closeSpell();toggle.focus();}
     });
     item.append(toggle,meta,detail);
    }
    list.append(item);
   }
  }
 }
 function addSpells({actor,document:doc,groupFor}){
  const groups=new Map();
  for(const row of root.FHDndCreatureSpellReference?.forCreature(actor)||[]){
   const kind=row.timing.kind;
   if(!groups.has(kind))groups.set(kind,[]);
   groups.get(kind).push(row);
  }
  for(const [kind,spells] of groups)spellList(doc,groupFor(kind),spells,kind);
 }
 function view({host,actor,document:doc=host.ownerDocument,catalog=false}){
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
    if(!catalog)row.append(el('small','Consultá los conjuros en sus grupos de acciones. Los efectos de referencia se muestran en su nivel base; no se descuentan espacios ni usos automáticamente.'));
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
   if(t.usage&&!catalog)row.append(el('small',X.remaining+': '+T.remaining(actor,t.id)));
   if(catalog&&t.usage?.type==='per day')row.append(el('small',t.usage.times+(t.usage.times===1?' vez':' veces')+' al día'));
   if(catalog&&t.usage?.type==='recharge after rest')row.append(el('small','Se recupera tras un descanso corto o largo.'));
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
