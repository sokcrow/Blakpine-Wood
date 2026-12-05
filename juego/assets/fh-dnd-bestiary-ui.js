/* Fichas de consulta del Bestiario, sin estado ni operaciones de combate. */
(function(root){'use strict';
 const headers={'temp-hp':['PG temporales','PG temp.'],speed:['Marcha','Marcha'],swim:['Natación','Nado'],fly:['Vuelo','Vuelo'],climb:['Trepa','Trepa'],ac:['Clase de armadura','CA'],hp:['Puntos de golpe','PG'],str:['Fuerza','FUE'],dex:['Destreza','DES'],con:['Constitución','CON'],int:['Inteligencia','INT'],wis:['Sabiduría','SAB'],cha:['Carisma','CAR']};
 const abilityIds=['str','dex','con','int','wis','cha'];
 const assetScript=root.document?.currentScript?.src;let actionHelpSequence=0;
 function viewHelpers(doc,{showRuntimeNotes=false}={}){
  const TR=root.FHDndCreatureTraits,X=root.FH_DND_CREATURE_TRAIT_TEXT,UI=root.FHDndCreatureTraitUI;
  const T=root.FH_DND_BESTIARY_TEXT,B=root.FHDndBestiary;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const damageUI=root.FHDndDamageUI;
  function stat(id,value){
   const [name,abbrev]=headers[id],wrap=el('span'),help=['temp-hp','speed','swim','fly','climb'].includes(id)?null:damageUI?.hint;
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
  function movementStats(speed={},walk){
   const ft=v=>{const n=typeof v==='number'?v:parseInt(v,10);return Number.isFinite(n)&&n>=0?n:undefined;};
   const ground=ft(walk??speed?.walk);const pairs=ground===undefined?[]:[['speed',ground+' pies']];
   for(const id of ['swim','fly','climb']){const n=ft(speed?.[id]);if(n>0)pairs.push([id,n+' pies'+(id==='fly'&&/hover/i.test(String(speed[id]))?' (flotar)':'')]);}return pairs;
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
  const clearNumericRecharge=label=>label.replace(/\s*\(\s*recarga\s+[1-6](?:\s*[–-]\s*[1-6])?\s*\)/i,'').trim();
  function actionLine(host,label,reference,automaticAttackBonus,magical=false,usage){
   const line=el('p'),rawName=reference?.[0]||label;
   const chance=B.rechargeProbability?.(usage,rawName)??null;
   const recharge=chance===null?'':' · '+Math.round(chance*100)+' % de probabilidad de recargar';
   const name=chance===null?rawName:clearNumericRecharge(rawName);
   if(chance!==null)label=clearNumericRecharge(label);
   if(!reference){line.textContent=label+recharge;host.append(line);return line;}
   const [,body]=reference,trigger=el('button',label),panel=el('div');
   trigger.type='button';trigger.className='dnd-bestiary-action-help';
   trigger.style.cssText='appearance:none;display:inline;border:0;background:transparent;color:inherit;cursor:pointer;font:inherit;padding:0;margin:0;min-height:0;text-align:inherit;text-decoration:underline;text-underline-offset:.16em';
   panel.hidden=true;panel.id='dnd-bestiary-action-description-'+(++actionHelpSequence);panel.className='dnd-bestiary-action-description';
   panel.setAttribute('aria-label',name);
   trigger.setAttribute('aria-controls',panel.id);trigger.setAttribute('aria-expanded','false');
   trigger.addEventListener('click',()=>{
    if(panel.hidden&&!panel.firstChild){
     const qualifier=name.match(/\(([^()]+)\)$/)?.[1];
     if(qualifier&&name!==label)panel.append(el('p',qualifier[0].toUpperCase()+qualifier.slice(1)+'.'));
     if(chance!==null)panel.append(el('p','Si la acción está gastada, se comprueba al inicio del turno. También se recupera tras un descanso corto o largo.'));
     for(const paragraph of body.split('\n')){
      const prose=el('p');
      if(damageUI?.appendReference)damageUI.appendReference(prose,paragraph,{magical});else prose.textContent=paragraph;
      panel.append(prose);
     }
     const sourceAttack=body.match(/([+−-]\d+) a impactar/);
     if(showRuntimeNotes&&sourceAttack&&Number(sourceAttack[1].replace('−','-'))!==automaticAttackBonus&&Number.isFinite(automaticAttackBonus)){
      const bonus=(automaticAttackBonus<0?'':'+')+automaticAttackBonus;
      panel.append(el('p','En esta versión, el ataque automático usa '+bonus+' a impactar.'));
     }
    }
    panel.hidden=!panel.hidden;trigger.setAttribute('aria-expanded',String(!panel.hidden));
   });
   line.append(trigger);if(recharge)line.append(doc.createTextNode(recharge));host.append(line,panel);return line;
  }
  const timings=[
   ['action','Acciones'],
   ['bonus','Acciones adicionales'],
   ['reaction','Reacciones'],
   ['legendary','Acciones legendarias','Se usan al final del turno de otra criatura, con el coste indicado; se recuperan al inicio del turno propio.'],
   ['casting','Conjuros con otros tiempos']
  ];
  // Estas entradas son pasos adicionales de una acción normal, no alternativas que sustituyen la acción inicial.
  const bonusSteps={
   'clay-golem':{Haste:'Golpe durante Acelerar'},
   'dryad':{'Fey Charm':'Terminar el encanto feérico'},
   'ghost':{Possession:'Terminar la posesión'},
   'giant-octopus':{'Ink Cloud':'Correr después de la nube de tinta'},
   'green-hag':{'Illusory Appearance':'Terminar la apariencia ilusoria'},
   'harpy':{'Luring Song':'Mantener la canción tentadora'},
   'octopus':{'Ink Cloud':'Correr después de la nube de tinta'},
   'sea-hag':{'Illusory Appearance':'Terminar la apariencia ilusoria'},
   'solar':{'Flying Sword':'Dar una orden a la espada voladora'},
   'treant':{'Animate Trees':'Devolver el árbol a su estado inanimado'},
   'vampire-bat':{Charm:'Terminar el hechizo','Children of the Night':'Desconvocar a las bestias'},
   'vampire-vampire':{Charm:'Terminar el hechizo','Children of the Night':'Desconvocar a las bestias'}
  };
  const bonusTraits=new Set(['trampling-charge','rampage','nimble-escape','pounce','ignited-illumination','aggressive','ethereal-jaunt','divine-eminence','shadow-stealth','cunning-action','consume-life','variable-illumination']);
  const multiattack=a=>a?.originalName==='Multiattack';
  const actionName=(actor,action,fallback=T.action)=>T.actionNames[action?.originalName]||actionText?.[actor.bestiaryId]?.actions[action?.id]?.[0]||fallback;
  function strikeGroups(plan){
   const groups=[];
   for(const item of plan){
    const group=groups[groups.length-1];
    if(group?.item.id===item.id)group.count++;
    else groups.push({item,count:1});
   }
   return groups;
  }
  function referenceStrikes(actor,action){
   try{return strikeGroups(B.attackPlan(actor,action.id));}catch{
    // El texto del SRD conserva condiciones/opciones que un plan no modela.
    // Si es una lista fija, se pueden mostrar los golpes explícitos sin deducir las otras opciones.
    if(action.multiattack_type!=='actions'||!action.actions?.length||action.options)return [];
    const declared=action.actions.map(part=>({item:actor.actions.find(item=>item.originalName===part.action_name),count:part.count}));
    if(declared.some(({item,count})=>!item||!Number.isSafeInteger(count)||count<1||count>10))return [];
    return declared.filter(({item})=>Number.isFinite(item.attack_bonus)&&item.damage?.length);
   }
  }
  function strikeLines(host,actor,groups){
   const list=el('div');list.className='dnd-bestiary-multiattack-hits';
   for(const {item,count} of groups){
    const line=el('p',count+' × '+actionName(actor,item));line.className='dnd-bestiary-multiattack-hit';
    rangeLines(line,B.rangeByType(actor,[item],{includeDice:true}));
    if(count>1)line.append(doc.createTextNode(' por impacto'));
    list.append(line);
   }
   if(list.firstChild)host.append(list);
  }
  function simpleActionRanges(line,actor,a){
   const packets=B.damageParts(actor,a),parts=B.rangeByType(actor,[a],{includeDice:true});
   if(parts.length)line.append(doc.createTextNode(' · '+(parts.length>1?'Total ':'')),rangeView(B.damageRange(packets),packets.map(part=>part.dice)));
   rangeLines(line,parts,parts.length>1);
  }
  function creatureActionReference(host,actor){
   const table=actionText?.[actor.bestiaryId],groups=new Map();
   const groupFor=kind=>{
    if(groups.has(kind))return groups.get(kind);
    const timing=timings.find(([key])=>key===kind);
    if(!timing)return host;
    const group=el('div');group.className='dnd-bestiary-action-group';group.dataset.timing=kind;
    group.setAttribute('role','group');group.setAttribute('aria-label',timing[1]);
    groups.set(kind,group);return group;
   };
   for(const [i,a] of (actor.actions||[]).entries()){
    const reference=table?.actions[a.id],label=actionName(actor,a,T.action+' '+(i+1));
    const group=groupFor('action'),line=actionLine(group,label,reference,a.attack_bonus,TR.magicAttack(actor)||a.magical===true,a.usage);
    if(multiattack(a))strikeLines(group,actor,referenceStrikes(actor,a));
    else simpleActionRanges(line,actor,a);
    const bonus=bonusSteps[actor.bestiaryId]?.[a.originalName];
    if(bonus&&reference)actionLine(groupFor('bonus'),bonus,[bonus,reference[1],reference[2]]);
   }
   for(const ref of table?.extra||[])actionLine(groupFor('action'),ref[0],ref);
   for(const [key,kind] of [['reactions','reaction'],['legendary','legendary']]){
    for(const ref of table?.[key]||[])actionLine(groupFor(kind),ref[0],ref);
   }
   const traits=root.FH_DND_CREATURE_TRAIT_TEXT?.references?.[actor.bestiaryId];
   for(const [trait,ref] of Object.entries(traits||{})){
    const kind=bonusTraits.has(trait)?'bonus':trait==='reactive-heads'?'reaction':null;
    if(kind&&ref.text)actionLine(groupFor(kind),ref.name,[ref.name,ref.text,ref.page]);
   }
   UI?.addSpells?.({actor,document:doc,groupFor});
   for(const [kind,title,help] of timings){
    const group=groups.get(kind);
    if(!group||![...group.children].some(child=>!child.hidden&&child.textContent.trim()))continue;
    if(help)group.prepend(el('p',help));
    group.prepend(el('strong',title));
    host.append(group);
   }
  }
  function onOpen(details,fill){
   const show=()=>{if(!details.open)return;details.removeEventListener('toggle',show);fill();};
   details.addEventListener('toggle',show);
  }
  const tags=(ids,prefix='',fallback={})=>{const line=el('p',prefix);if(damageUI)damageUI.appendDefenses(line,ids,fallback);else line.textContent+=ids.map(id=>fallback[id]||id).join(', ');return line;};
  return {statRow,movementStats,typeName,damageLabel,rangeView,rangeLines,actionText,multiattack,actionName,strikeGroups,strikeLines,creatureActionReference,onOpen,tags};
 }
 function mount({host,document:doc=host.ownerDocument}){
  const T=root.FH_DND_BESTIARY_TEXT,B=root.FHDndBestiary,UI=root.FHDndCreatureTraitUI,damageUI=root.FHDndDamageUI;
  if(!T||!B)return;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const field=(label,input)=>{const n=el('label');input.setAttribute('aria-label',label);n.append(el('span',label),input);return n;};
  const select=entries=>{const n=el('select');for(const [id,name]of entries){const o=el('option',name);o.value=id;n.append(o);}return n;};
  const {statRow,movementStats,creatureActionReference,onOpen,tags}=viewHelpers(doc);
  const box=el('div');host.append(box);
  if(damageUI)box.append(damageUI.guide(doc));const book=el('section');const query=el('input');query.type='search';query.setAttribute('aria-label',T.search);query.placeholder=T.search;
    const type=select([['',T.allTypes],...Object.entries(T.types)]),cr=el('input');cr.type='number';cr.min='0';cr.max='30';cr.step='0.125';cr.value='30';const results=el('div');results.className='dnd-bestiary-results';
    const count=el('p');count.setAttribute('role','status');
    const filter=()=>{
     results.replaceChildren();
     const matches=B.search({query:query.value,type:type.value,maxCr:cr.value===''?30:cr.value},T.names);
     count.textContent=matches.length+' '+(matches.length===1?'criatura':'criaturas');
     for(const m of matches){
      const card=el('details');card.append(el('summary',(T.names[m.id]||m.id)+' · VD '+m.cr));
      onOpen(card,()=>{
       const actor={bestiaryId:m.id,actions:m.actions};
       card.append(statRow([['ac',m.armorClass],['hp',m.hp],['type',T.types[m.type]]],'vital'),statRow(movementStats(m.speed),'movement'),statRow(abilityIds.map(id=>[id,m.abilities[id]]),'abilities'),...['resistances','immunities','vulnerabilities'].filter(k=>m[k].length).map(k=>tags(m[k],T[k]+': ',{...T.defenseNames,...root.FH_DND_RACE_TEXT?.damageTypes})));
       creatureActionReference(card,actor);
       UI?.view({host:card,actor,document:doc,catalog:true});
      });
      results.append(card);
     }
    };
    query.oninput=filter;type.onchange=filter;cr.oninput=filter;book.append(query,field('Tipo de criatura',type),field(T.challenge,cr),count,results);filter();box.append(book);
 }
 root.FHDndBestiaryUI=Object.freeze({mount,viewHelpers});
})(globalThis);
