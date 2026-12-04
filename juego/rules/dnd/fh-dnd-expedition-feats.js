/* D&D 2014: resolución local de escenas confirmadas por el DM. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=factory(node?require('./fh-dnd-sheet'):root.FHDndSheet,
  node?require('./fh-dnd-combat'):root.FHDndCombat,node?require('./fh-dnd-bestiary'):root.FHDndBestiary,
  node?require('./fh-dnd-capacities'):root.FHDndCapacities);
 if(node)module.exports=api;else root.FHDndExpeditionFeats=api;
})(globalThis,function(S,B,E,C){
 'use strict';
 const feat=(p,id)=>p.features?.feats?.find(f=>f.id===id);
 const key='feat:telepathic:detect-thoughts';
 const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const canAct=p=>!!p?.hp&&!p.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c));
 const canSpend=(s,id)=>canAct(id==='player'?s.player:s.actors[id])&&(!s.creatureTurns||E.ownActionAvailable(s,id));
 function spend(s,id){
  if(s.creatureTurns)s.creatureTurns.actionsUsed=[...(s.creatureTurns.actionsUsed||[]),id];
  s.revision++;s.actionSequence++;
 }
 function test(p,kind,id,advantage,dc,random,chooseLuck){
  const flags=S.testFlags(p,kind,id),adv=flags.advantage||advantage,r=B.ownFortune(p,S.rollD20({...flags,advantage:adv,random}),
   {advantage:adv,choose:chooseLuck,kind:'prueba',random});
  const total=r.roll+S.bonus(p,kind,id);
  return {...r,total,dc,success:total>=dc};
 }
 function explore(s,{mode,subject,skill,dc,fast=false,advantage=false,disadvantage=false,confirmed=false,chooseLuck,random=Math.random}={}){
  const p=s.player,delver=!!feat(p,'dungeon-delver');
  if(!confirmed||!int(dc,1,40)||!canAct(p))throw Error('DND_EXPEDITION');
  if(mode==='passive'){
   const base=S.overview(p).passivePerception,penalty=fast&&!delver?5:0;
   const total=base-penalty+(advantage===disadvantage?0:advantage?5:-5);
   return {total,penalty,dc,success:total>=dc};
  }
  if(mode!=='search'||!['door','other'].includes(subject)||!['perception','investigation'].includes(skill)||!canSpend(s,'player'))throw Error('DND_EXPEDITION');
  const next=copy(s);
  const r=test(next.player,'skill',skill,delver&&subject==='door',dc,random,chooseLuck);
  spend(next,'player');return {...r,state:next};
 }
 function hazard(s,{source,ability,dc,onSuccess,packets,magical=false,confirmed=false,chooseEndurance,chooseFade,chooseLuck,now,chooseTomb,chooseTalisman,random=Math.random}={}){
  if(!B.validState(s)||!s.player.hp||!confirmed||!['trap','other'].includes(source)||
   !['none',...S.ABILITIES].includes(ability)||ability!=='none'&&(!int(dc,1,40)||!['half','none','full'].includes(onSuccess))||
   !Array.isArray(packets)||!packets.length||packets.length>13||
   new Set(packets.map(p=>p.type)).size!==packets.length||!packets.every(p=>int(p.amount,0,1000)))throw Error('DND_EXPEDITION');
  const tf=source==='trap',advantage=tf&&!!feat(s.player,'dungeon-delver');
  const next=copy(s);
  const save=ability==='none'?null:B.talismanRoll(next,'player','save',B.savingThrow(next.player,ability,dc,{advantage,magical,random,chooseLuck}),{choose:chooseTalisman,random});
  const scaled=packets.map(p=>({...p,amount:!save?.success||onSuccess==='full'?p.amount:onSuccess==='half'?Math.floor(p.amount/2):0}));
  const resolved=B.resolveTurnDamage(next,'player',scaled,{trap:tf,magical,random,chooseEndurance,chooseLuck,chooseTomb,now});
  B.copyDamageResult(next.player,resolved);B.tryFade(next,'player',resolved.damage,{chooseFade,now});next.revision++;
  return {state:next,save,damage:resolved.damage,hpDamage:resolved.hpDamage,survival:resolved.survival,breakdown:resolved.damageBreakdown};
 }
 function speech(p,{feet,seen,language,shared,message}={}){
  const text=typeof message==='string'?message.trim():'';
  if(!feat(p,'telepathic')||!canAct(p)||!Number.isFinite(feet)||feet<0||feet>60+1e-8||seen!==true||
   !p.languages?.includes(language)||shared!==true||!text||text.length>250)throw Error('DND_TELEPATHY');
  return text;
 }
 function active(s,now){
  const x=s.player.spellcasting?.concentration;
  return feat(s.player,'telepathic')&&canAct(s.player)&&Number.isFinite(now)&&x?.spellId==='detect-thoughts'&&
   x?.origin==='feat:telepathic'&&Number.isFinite(x.expires)&&x.expires>now&&Array.isArray(x.targets)&&Array.isArray(x.found)?x:null;
 }
 function thoughts(s,{kind,cast,slot,components,now,target,targets=[],spoken=false,clearMaterial=false,confirmed=false,chooseLuck,allyFortune,random=Math.random}={}){
  if(!B.validState(s)||!feat(s.player,'telepathic')||!canAct(s.player)||!Number.isFinite(now)||
   !['start','focus','seek','probe','contest','end'].includes(kind))throw Error('DND_THOUGHTS');
  const p=s.player,prior=active(s,now),starting=cast==='free'||cast==='slot',actorId=kind==='contest'?target?.id:'player';
  if(cast&&!starting||starting&&!['start','focus','seek'].includes(kind)||!starting&&(!prior||kind==='start')||
   kind!=='end'&&(!confirmed||!canSpend(s,actorId)))throw Error('DND_THOUGHTS');
  const grant=feat(p,'telepathic').spells?.find(x=>x.id==='detect-thoughts');
  if(!grant||!S.ABILITIES.includes(grant.ability))throw Error('DND_THOUGHTS');
  let resource;
  if(starting){
   if(cast==='slot'&&(!int(slot,2,9)||components!==true))throw Error('DND_THOUGHTS_COMPONENTS');
   resource=cast==='free'?key:'class:slot:'+slot;
  }
  const n=copy(s);let done=false;
  if(starting){
   const player=n.player=C.spend(n.player,resource);B.breakSpellVeil(player);
   player.spellcasting={...(player.spellcasting||{}),concentration:{spellId:'detect-thoughts',origin:'feat:telepathic',
    expires:now+1,targets:[],probed:false,found:[]}};
  }
  B.syncSpellVeil(n,now);
  const x=n.player.spellcasting.concentration,d=target&&s.actors[target.id];
  const eligible=(ref,speaks)=>ref&&s.actors[ref.id]?.mapParticipant&&s.actors[ref.id].hp>0&&
   s.actors[ref.id].abilities.int>3&&speaks&&Number.isFinite(ref.feet)&&ref.feet>=0&&ref.feet<=30+1e-8;
  let save=null,contest=null,found=[];
  if(kind==='focus'||kind==='probe'){
   if(!eligible(target,spoken)||!(target.seen||x.found.includes(target.id))||kind==='probe'&&x.targets[0]!==target.id)throw Error('DND_THOUGHTS_TARGET');
   if(kind==='focus'){
    if(x.targets[0]!==target.id)x.probed=false;
    x.targets=[target.id];
   }else{
    const dc=8+S.proficiency(p.level)+S.modifier(p.abilities[grant.ability]);
    save=B.savingThrow(n.actors[target.id],'wis',dc,{magical:true,random,allyFortune:(r,adv)=>allyFortune?.(n,target.id,r,adv,'salvación de aliado')||r});x.probed=true;done=save.success;
   }
  }else if(kind==='seek'){
   if(!clearMaterial||!Array.isArray(targets)||targets.length>24)throw Error('DND_THOUGHTS_BARRIER');
   found=[...new Set(targets.filter(ref=>eligible(ref,ref.spoken===true)).map(ref=>ref.id))];
   x.found=[...new Set([...x.found,...found])];
  }else if(kind==='contest'){
   if(!x.probed||x.targets[0]!==target?.id||!eligible(target,spoken))throw Error('DND_THOUGHTS_TARGET');
   const base=S.rollD20({random,disadvantage:S.poisoned(d)}),flags=S.testFlags(p,'ability','int'),
    a=allyFortune?.(n,target.id,base,false,'prueba de aliado')||base,
    b=B.ownFortune(n.player,S.rollD20({...flags,random}),{advantage:flags.advantage,choose:chooseLuck,kind:'prueba',random});
   contest={creature:a.roll+S.modifier(d.abilities.int),caster:b.roll+S.bonus(p,'ability','int')};
   done=contest.creature>contest.caster;
  }else if(kind==='end')done=true;
  if(done)n.player.spellcasting.concentration=null;
  if(kind==='end')n.revision++;else spend(n,actorId);
  return {state:n,done,save,contest,found};
 }
 function mount({document:doc,host,read,now,rows,commit,advance,chooseEndurance,chooseTomb,chooseTalisman,onEndurance,chooseFade,chooseLuck,allyFortune,damageNames={},random=Math.random}){
  const make=(tag,label)=>{const n=doc.createElement(tag);if(label!==undefined)n.textContent=label;return n;};
  const field=(name,el)=>{const l=make('label');l.className='dnd-field';el.setAttribute('aria-label',name);l.append(make('span',name),el);return l;};
  const opts=(el,options)=>{const current=el.value;el.replaceChildren(...options.map(([value,label])=>{
   const n=make('option',label);n.value=value;return n;
  }));if(options.some(([v])=>v===current))el.value=current;};
  const select=options=>{const n=make('select');opts(n,options);return n;};
  const input=(type,value='')=>{const n=make('input');n.type=type;n.value=value;return n;};
  const panel=(name,css)=>{const n=make('details');n.className='dnd-sheet-details '+css;n.append(make('summary',name));host.append(n);return n;};
  const sub=(name)=>{const n=make('details');n.append(make('summary',name));return n;};
  const out=()=>{const n=make('p');n.setAttribute('role','status');return n;};
  const btn=(name,fn)=>{const b=make('button',name);b.type='button';b.onclick=fn;return b;};
  const rollText=r=>r.dice.join('/')+' → '+r.total+' contra CD '+r.dc;
  const commitAction=n=>{commit(n);advance();};
  let update=()=>{};
  const p=read().player;
  if(p.classId==='unassigned')return {update};
  const isDelver=!!feat(p,'dungeon-delver');
  const exp=panel(isDelver?'Explorador de mazmorras · DM':'Exploración y trampas · DM','dnd-expedition');
  const dc=input('number','12'),confirmed=input('checkbox'),a=out(),fast=input('checkbox');
  const subject=select([['door','Puerta secreta'],['other','Otra búsqueda']]);
  const skill=select([['perception','Percepción (SAB)'],['investigation','Investigación (INT)']]);
  const expRun=mode=>{
   try{
    const result=explore(read(),{mode,subject:subject.value,skill:skill.value,dc:Number(dc.value),fast:fast.checked,
     confirmed:confirmed.checked,random,chooseLuck});
    if(result.state)commitAction(result.state);
    a.textContent=(mode==='search'?rollText(result):'Percepción pasiva '+result.total+(result.penalty?' (−5 por ritmo rápido)':'')+' contra CD '+result.dc)+
     (result.success?'. El DM indica qué percibes.':'. No detectas nada con esta prueba.');
   }catch{a.textContent='Confirma la escena y la CD. En Rondas, la búsqueda exige tu acción.';}
  };
  const find=sub('Buscar o notar algo'),traps=sub('Resolver trampa o peligro');
  find.append(make('p','El DM fija el contexto y la CD. Una búsqueda exitosa no abre ni desarma nada.'),
   field('Qué estás buscando',subject),field('Prueba para buscar',skill),field('CD de búsqueda',dc),
   field('Ritmo rápido para Percepción pasiva',fast),
   field('El DM confirma la búsqueda o el tramo de viaje',confirmed),btn('Tirar búsqueda',()=>expRun('search')),
   btn('Comprobar Percepción pasiva',()=>expRun('passive')),a);
  const hazardType=select([['trap','Trampa'],['other','Otro peligro']]);
  const abilities=['FUE','DES','CON','INT','SAB','CAR'];
  const saving=select([['dex','DES'],['none','Sin salvación'],...S.ABILITIES.map((x,i)=>[x,abilities[i]]).filter(([x])=>x!=='dex')]);
  const half=select([['half','Mitad'],['none','Nada'],['full','Completo']]);
  const types=['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'];
  const typeOpts=types.map((id,i)=>[id,damageNames[id]||['Ácido','Contundente','Frío','Fuego','Fuerza','Rayo','Necrótico','Perforante','Veneno','Psíquico','Radiante','Cortante','Trueno'][i]]);
  const damageFields=make('div'),damageRows=[];
  const addDamage=()=>{
   if(damageRows.length>=types.length)return;
   const i=damageRows.length+1,type=select(typeOpts),amount=input('number',i===1?'0':'');
   type.value='piercing';damageRows.push({type,amount});
   damageFields.append(field('Tipo de daño '+i,type),field('Daño antes de salvación y resistencias '+i,amount));
  };addDamage();
  const tdc=input('number','12'),armed=input('checkbox'),magical=input('checkbox'),r=out();
  const resolve=btn('Resolver daño del peligro',()=>{
   try{
    const packets=damageRows.filter(x=>x.amount.value!=='').map(x=>({type:x.type.value,amount:Number(x.amount.value)}));
    const x=hazard(read(),{source:hazardType.value,ability:saving.value,dc:Number(tdc.value),onSuccess:half.value,packets,
     magical:magical.checked,confirmed:armed.checked,random,chooseEndurance,chooseTomb,chooseTalisman,chooseFade,chooseLuck,now:now()});
    commit(x.state);if(x.survival?.id==='relentless-endurance')onEndurance?.();
    r.textContent=(x.save?'Salvación '+rollText({...x.save,total:x.save.roll+x.save.bonus})+(x.save.success?' superada. ':' fallida. '):'')+
     x.breakdown.map(q=>q.applied+' '+typeOpts.find(([id])=>q.type===id)[1].toLowerCase()).join(' + ')+'. Pierdes '+x.hpDamage+' PG.';
    armed.checked=false;
   }catch{r.textContent='Confirma el peligro y revisa la CD y los tipos de daño (no se repiten).';}
  });
  traps.append(make('p','Introduce el daño por tipo. La salvación, resistencias y PG temporales se aplican antes de quitar PG.'),
   field('Origen del daño',hazardType),field('Salvación del peligro',saving),field('CD del peligro',tdc),field('Daño si supera la salvación',half),
   damageFields,btn('Añadir otro tipo de daño',addDamage),field('El peligro es mágico',magical),
   field('El DM confirma que el peligro afecta a mi personaje',armed),resolve,r);
  exp.append(find,traps);
  if(!feat(p,'telepathic'))return {update};
  const tele=panel('Telepático · DM','dnd-telepathic'), target=select([]), lang=select((p.languages||[]).map(id=>[
   id,globalThis.FH_DND_RACE_TEXT?.languageNames?.[id]||id])),
   shared=input('checkbox'),message=make('textarea'),spoken=input('checkbox'),heard=out(),thought=out(),consent=input('checkbox');
  message.maxLength=250;
  const cast=select([]),components=input('checkbox'),material=input('checkbox'),unseen=input('checkbox');
  const candidates=select([]);candidates.multiple=true;candidates.size=3;
  const live=make('p');let uiKey=null,resourcesKey=null;
  const talk=sub('Hablar por telepatía'),magic=sub('Detectar pensamientos');
  const actual=()=>{const row=rows().find(row=>row.id===target.value);return row&&{...row,seen:row.seen&&!unseen.checked};};
  const speak=btn('Transmitir mensaje mental',()=>{
   try{
    const row=actual(),text=speech(read().player,{feet:row?.feet,seen:row?.seen,language:lang.value,
     shared:shared.checked,message:message.value});
    heard.textContent=row.label+' recibe: «'+text+'». La dote no le permite responder por telepatía.';
    message.value='';shared.checked=false;
   }catch{heard.textContent='Necesitas un blanco visible a 60 ft o menos, un idioma compartido y un mensaje.';}
  });
  const run=(kind,starting=false)=>{
   try{
    const selected=new Set(Array.from(candidates.selectedOptions,o=>o.value)),byId=rows();
    if(starting&&!cast.value)throw Error('DND_CAPACITY_EMPTY');
    const choice=cast.value;
    const x=thoughts(read(),{kind,cast:starting?(choice==='free'?'free':'slot'):null,
     slot:Number(choice),components:components.checked,now:now(),target:actual(),
     targets:byId.filter(o=>selected.has(o.id)).map(o=>({...o,spoken:true})),
     spoken:spoken.checked,clearMaterial:material.checked,confirmed:consent.checked,random,chooseLuck,allyFortune});
    if(kind==='end')commit(x.state);else commitAction(x.state);
    if(kind==='focus')thought.textContent='Sin salvación: el DM te cuenta el pensamiento superficial actual.';
    else if(kind==='probe')thought.textContent='Salvación SAB: '+rollText({...x.save,total:x.save.roll+x.save.bonus})+
     (x.done?'. El conjuro termina.':'. El DM revela razonamiento, emoción y preocupación. El blanco puede intentar expulsarte.')+
     ' El blanco sabe que lo sondeaste.';
    else if(kind==='seek')thought.textContent=x.found.length?'Presencias detectadas: '+byId.filter(o=>x.found.includes(o.id)).map(o=>o.label).join(', ')+'.':'No detectas pensamientos en esa búsqueda.';
    else if(kind==='contest')thought.textContent='INT de la criatura '+x.contest.creature+' · tu INT '+x.contest.caster+(x.done?'. El conjuro termina.':'. La concentración sigue.');
    else thought.textContent=x.done?'Terminó la concentración.':'Concentración iniciada.';
   }catch(e){
    thought.textContent={
     DND_THOUGHTS_TARGET:'El blanco debe hablar algún idioma, tener INT mayor que 3 y estar a 30 ft o menos. Para enfocarlo, debes verlo o haberlo detectado antes.',
     DND_THOUGHTS_BARRIER:'El DM debe confirmar que la selección excluye barreras bloqueantes.',
     DND_THOUGHTS_COMPONENTS:'Para usar un espacio debes confirmar los componentes y elegir nivel 2 o mayor.',
     DND_CAPACITY_EMPTY:'Ese uso o espacio está agotado.'
    }[e.message]||'Confirma la intervención del DM y comprueba el turno, la acción y la concentración.';
   }
  };
  const stop=btn('Terminar concentración de Detectar pensamientos',()=>run('end'));
  const startingButtons=[
   btn('Lanzar sin enfocar',()=>run('start',true)),btn('Lanzar y leer superficie',()=>run('focus',true)),
   btn('Lanzar y buscar presencias',()=>run('seek',true))
  ];
  const actions=[
   btn('Leer superficie o cambiar foco',()=>run('focus')),
   btn('Sondear más profundo',()=>run('probe')),
   btn('Buscar presencias',()=>run('seek')),
   btn('La criatura intenta expulsarte (acción suya)',()=>run('contest'))
  ];
  const targetField=field('Criatura de la escena',target);
  tele.append(targetField,field('El DM indica que no veo a la criatura (p. ej., oscuridad)',unseen));
  talk.append(make('p','Una criatura visible hasta 60 ft, en un idioma que ambos entiendan. No requiere una acción ni cambia su actitud.'),
   field('Idioma del mensaje mental',lang),field('El DM confirma que la criatura entiende el idioma',shared),
   field('Mensaje mental ficticio',message),speak,heard);
  magic.append(live,make('p','Concentración hasta 1 minuto. El uso gratuito no requiere componentes; con espacio confirma voz, gestos y una pieza de cobre o foco válido.'),
   field('Recurso para Detectar pensamientos',cast),field('Confirmo componentes del lanzamiento con espacio',components),
   field('El DM confirma que el blanco habla al menos un idioma',spoken),
   field('El DM confirma la intervención de Detectar pensamientos',consent),...startingButtons,...actions,
   make('p','Para buscar presencias, el DM selecciona sólo criaturas que hablan un idioma y no están tras plomo, 2 ft de roca o 2 pulgadas de otro metal. Puede dejar la lista vacía.'),
   field('Candidatas que el DM confirma para la búsqueda',candidates),
   field('El DM confirma que no hay barrera bloqueante hacia las candidatas',material),stop,thought);
  tele.append(talk,magic);
  target.onchange=()=>{shared.checked=false;spoken.checked=false;unseen.checked=false;};
  update=()=>{
   if(!tele.open)return;
   const s=read(),chars=rows(),choices=chars.map(row=>[row.id,row.label]),ck=JSON.stringify(choices);
   if(ck!==uiKey){opts(target,[['','Selecciona criatura'],...choices]);opts(candidates,choices);uiKey=ck;}
   const b=C.balances(s.player),f=b.find(x=>x.key===key);
   const resources=[['','Selecciona recurso'],...(f?.remaining?[['free','Uso gratuito (1 por descanso largo)']]:[]),
    ...b.filter(x=>x.key.startsWith('class:slot:')&&Number(x.key.slice(11))>=2&&x.remaining).map(x=>{
     const level=x.key.slice(11);return [level,'Espacio nivel '+level+' ('+x.remaining+' disponibles)'];
    })];
   const rk=JSON.stringify(resources);
   if(rk!==resourcesKey){opts(cast,resources);resourcesKey=rk;}
   const focus=active(s,now()),name=chars.find(x=>x.id===focus?.targets[0])?.label;
   live.textContent=(f?.remaining?'Uso gratuito disponible. ':'Uso gratuito agotado. ')+
    (focus?'Concentración activa'+(name?': '+name:'')+'.':'Sin concentración en Detectar pensamientos.');
   stop.disabled=!focus;for(const x of actions)x.disabled=!focus;
  };
  tele.addEventListener('toggle',update);update();return {update};
 }
 return Object.freeze({explore,hazard,speech,active,thoughts,key,mount});
});
