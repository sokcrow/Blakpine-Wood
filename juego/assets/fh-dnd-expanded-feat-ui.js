/* Controles de las dotes adicionales; todas las reglas viven en el módulo puro. */
(function(root){
 'use strict';
 function mount({document:doc,host,read,commit,env,now,advance,onAction,pick,chooseDestination}){
  const E=root.FHDndExpandedFeats,T=root.FH_DND_EXPANDED_FEAT_TEXT,C=root.FHDndCapacities,M=root.FHDndSpellActions,D=root.FHDndContent2014;
  if(!E||!T||!read().player.features?.feats?.some(f=>E.catalog[f.id]))return null;
  const L=T.labels,make=(tag,text='')=>{const n=doc.createElement(tag);n.textContent=text;return n;};
  const wrap=make('div');wrap.className='dnd-expanded-feats';host.append(wrap);const updaters=[];
  const title=id=>root.FH_DND_CONTENT_TEXT?.spellNames?.[id]||root.FH_DND_FEAT_TEXT?.spells[id]||T.options[id]||id;
  const field=(host,label,input)=>{const row=make('label',label);row.append(input);host.append(row);input.setAttribute('aria-label',label);return input;};
  const select=(host,label,rows)=>{const n=make('select');field(host,label,n);replace(n,rows);return n;};
  const check=(host,label)=>{const n=make('input');n.type='checkbox';return field(host,label,n);};
  function replace(n,rows){const before=n.value,key=JSON.stringify(rows);if(n.dataset.options===key)return;n.replaceChildren(...rows.map(([id,name])=>{const x=make('option',name);x.value=id;return x;}));n.value=rows.some(([id])=>id===before)?before:rows[0]?.[0]||'';n.dataset.options=key;}
  function group(id){const box=make('details');box.className='dnd-sheet-details dnd-expanded-feat';box.dataset.feat=id;box.append(make('summary',T.names[id]));const balance=make('p'),out=make('p');out.setAttribute('role','status');box.append(balance);wrap.append(box);box.append(out);updaters.push(()=>{const rows=C.balances(read().player).filter(b=>b.key.startsWith('feat:'+id+':'));balance.textContent=rows.map(b=>(T.options[b.key.split(':').at(-1)]||L.resource)+': '+b.remaining+'/'+b.max).join(' · ');balance.hidden=!rows.length;});return {box,out};}
  const targetRows=()=>[["player",L.own],...Object.entries(read().actors).filter(([,a])=>a.hp>0&&a.mapParticipant).map(([id,a])=>[id,root.FH_DND_BESTIARY_TEXT?.names?.[a.bestiaryId]||a.expandedMascot&&T.mascots[a.bestiaryId]||id])];
  const target=(host,label=L.target)=>{const n=select(host,label,targetRows());updaters.push(()=>replace(n,targetRows()));return n;};
  function button(group,label,run){const b=make('button',label);b.type='button';group.box.append(b);b.onclick=()=>{try{const result=run();if(result){commit(result);group.out.textContent=T.result(result.lastExpandedFeat?.events||[]);if(result.lastExpandedFeat?.events?.[0]?.minutes)advance(result.lastExpandedFeat.events[0].minutes);else if(result.lastExpandedFeat?.action)onAction?.();}update();}catch{group.out.textContent=L.unavailable;}};return b;}
  for(const feat of read().player.features.feats){const id=feat.id;if(!E.catalog[id])continue;
   if(['squire-of-solamnia','strike-of-the-giants','knight-of-the-sword','agent-of-order','baleful-scion','adept-of-the-black-robes'].includes(id)){
    const g=group(id),b=button(g,L.ready,()=>{if(read().player.expandedFeats?.prepared?.[id]){const n=E.transaction(read());delete n.player.expandedFeats.prepared[id];return n;}return E.prepare(read(),id,{now:now()});});
    updaters.push(()=>{const prepared=read().player.expandedFeats?.prepared?.[id];b.textContent=prepared?L.cancel:L.ready;b.disabled=!prepared&&(!E.once(read(),id,now())||id!=='adept-of-the-black-robes'&&!E.balance(read().player,id));});
   }else if(id==='gift-of-the-chromatic-dragon'){
    const g=group(id),weapons=select(g.box,L.weapon,[]),types=select(g.box,L.damageType,['acid','cold','fire','lightning','poison'].map(id=>[id,root.FH_DND_TEXT?.damageTypes[id]||title(id)]));
    updaters.push(()=>replace(weapons,read().player.attacks.filter(w=>E.ownedAttack(read().player,w)&&read().player.inventory?.items.some(x=>x.id===w.id&&x.quantity)).map(w=>[w.id,w.name])));
    button(g,L.infuse,()=>E.run(read(),id,{weaponId:weapons.value,type:types.value,now:now()},env()));
   }else if(id==='knight-of-the-rose'){
    const g=group(id),who=target(g.box),hears=check(g.box,L.hears);button(g,L.rose,()=>E.run(read(),id,{targetId:who.value,hears:hears.checked,replace:!!E.actor(read(),who.value)?.temporaryHp&&doc.defaultView.confirm(L.replace),now:now()},env()));
   }else if(id==='knight-of-the-crown'){
    const g=group(id),ally=target(g.box,L.ally),who=target(g.box),hears=check(g.box,L.hears),attack=select(g.box,L.attack,[]);
    updaters.push(()=>replace(attack,(read().actors[ally.value]?.actions||[]).filter(a=>Number.isFinite(a.attack_bonus)&&Number.isFinite(E.rangedReach(read().actors[ally.value],a))).map(a=>[a.id,root.FH_DND_BESTIARY_ACTION_TEXT?.[read().actors[ally.value].bestiaryId]?.actions?.[a.id]?.[0]||a.name||a.originalName])));
    ally.onchange=()=>update();button(g,L.crown,()=>E.run(read(),id,{allyId:ally.value,targetId:who.value,actionId:attack.value,hears:hears.checked,now:now()},env()));
   }else if(id==='ember-of-the-fire-giant'){
    const g=group(id),list=make('div');g.box.append(list);let key='';updaters.push(()=>{const rows=targetRows();if(JSON.stringify(rows)===key)return;key=JSON.stringify(rows);list.replaceChildren();for(const [who,name]of rows){const n=check(list,name);n.value=who;}});
    button(g,L.fire,()=>E.run(read(),id,{targets:[...list.querySelectorAll('input:checked')].map(n=>n.value),now:now()},env()));
   }else if(id==='keenness-of-the-stone-giant'){
    const g=group(id),who=target(g.box),rock=check(g.box,L.rock);button(g,L.stone,()=>E.run(read(),id,{targetId:who.value,rock:rock.checked,now:now()},env()));
   }else if(id==='soul-of-the-storm-giant'){
    const g=group(id);button(g,L.storm,()=>E.run(read(),id,{now:now()},env()));
   }else if(id==='guile-of-the-cloud-giant'){
    const g=group(id);button(g,L.teleport,()=>{pick(to=>{chooseDestination(to);g.out.textContent=L.destinationReady;},30);return null;});
   }else if(id==='vigor-of-the-hill-giant'){
    const g=group(id),food=check(g.box,L.shortMeal),trigger=check(g.box,L.forcedMovement);button(g,L.steady,()=>E.run(read(),id,{mode:'steady',confirmed:trigger.checked,now:now()},env()));const b=button(g,L.shortMeal,()=>E.shortMeal(read(),{food:food.checked}));updaters.push(()=>b.disabled=!read().player.expandedFeats?.shortRest?.spent||read().player.expandedFeats.shortRest.used||!!read().creatureTurns);
   }else if(id==='rune-shaper'){
    const g=group(id),objects=check(g.box,L.objects),b=button(g,L.inscribe,()=>E.run(read(),id,{objects:objects.checked,now:now()},env()));updaters.push(()=>b.disabled=!read().player.expandedFeats?.restWindow?.runes);
   }else if(id==='cartomancer'){
    const g=group(id),cards=check(g.box,L.cards),spells=select(g.box,L.spell,[]),b=button(g,L.card,()=>E.run(read(),id,{cards:cards.checked,spellId:spells.value,now:now()},env()));
    updaters.push(()=>{const p=read().player,levels=Object.keys(p.spellcasting?.slots||{}).map(Number),klass=['eldritch-knight','arcane-trickster'].includes(p.features.class?.subclassId)?'wizard':p.classId;replace(spells,Object.values(D.spells).filter(s=>s.casting_time==='1 action'&&s.classes.includes(klass)&&levels.includes(s.level)).map(s=>[s.id,title(s.id)]));b.disabled=!p.expandedFeats?.restWindow?.card;});
   }else if(id==='planar-wanderer'){
    const g=group(id),type=select(g.box,L.damageType,['acid','cold','fire'].map(id=>[id,root.FH_DND_TEXT?.damageTypes[id]||id]));
    const adapt=button(g,L.adapt,()=>E.run(read(),id,{mode:'adaptation',type:type.value,now:now()},env()));updaters.push(()=>adapt.disabled=!read().player.expandedFeats?.restWindow?.adaptation);
    const portals=select(g.box,L.portal,[]);updaters.push(()=>replace(portals,(read().expandedScene?.portals||[]).map(q=>[q.id,q.name])));
    const confirmed=check(g.box,L.confirm),name=make('input');name.maxLength=80;field(g.box,L.portalName,name);
    button(g,L.registerPortal,()=>{if(!confirmed.checked)throw Error();pick(position=>{try{commit(E.registerPortal(read(),{position,name:name.value,confirmed:true},env()));update();g.out.textContent=L.success;}catch{g.out.textContent=L.unavailable;}},30);return null;});
    button(g,L.portalSense,()=>E.run(read(),id,{mode:'sense',now:now()},env()));
    for(const mode of ['open','close'])button(g,mode==='open'?L.portalOpen:L.portalClose,()=>E.run(read(),id,{mode,portalId:portals.value,now:now()},env()));
    button(g,L.portalUsed,()=>{if(!confirmed.checked)throw Error();return E.portalUse(read(),portals.value);});
    button(g,L.portalKey,()=>E.portalKey(read(),portals.value));
    const direction=make('p');g.box.append(direction);updaters.push(()=>{const q=read().expandedScene?.portals?.find(q=>q.id===read().player.expandedFeats?.lastPortal);direction.textContent=q?T.portalDirection(env().position('player'),q.position,env().yaw):'';});
   }else if(id==='strixhaven-mascot'){
    const g=group(id),components=check(g.box,L.components),who=target(g.box),hears=check(g.box,L.hears),attack=select(g.box,L.attack,[]),slot=select(g.box,L.resource,[]);
    button(g,L.summon,()=>{if(!components.checked)throw Error();pick(position=>{try{const n=E.summon(read(),{position,components:true},env());commit(n);advance(70);update();g.out.textContent=L.success;}catch{g.out.textContent=L.unavailable;}},10);return null;});
    updaters.push(()=>{const p=read().player,a=read().actors[p.expandedFeats?.mascotId];replace(attack,(a?.actions||[]).filter(a=>Number.isFinite(a.attack_bonus)).map(a=>[a.id,a.name]));replace(slot,C.balances(p).filter(b=>b.key.startsWith('class:slot:')&&Number(b.key.split(':').at(-1))>=2&&b.remaining).map(b=>[b.key,root.FH_DND_CONTENT_TEXT.slots(b.key.split(':').at(-1))]));});
    button(g,L.mascotAttack,()=>E.run(read(),id,{mode:'attack',targetId:who.value,actionId:attack.value,hears:hears.checked,now:now()},env()));
    button(g,L.swap,()=>E.run(read(),id,{mode:'swap',slot:slot.value,now:now()},env()));
    const special=select(g.box,L.mascotPower,[['counsel',L.counsel],['artistry',L.artistry],['ink',L.ink],['augment',L.augment],['diminish',L.diminish],['hide',L.hide]]),dim=check(g.box,L.dim);
    updaters.push(()=>{const college=read().actors[read().player.expandedFeats?.mascotId]?.expandedMascot?.college;replace(special,({lorehold:[['counsel',L.counsel]],prismari:[['artistry',L.artistry]],silverquill:[['ink',L.ink],['hide',L.hide]],quandrix:[['augment',L.augment],['diminish',L.diminish]]})[college]||[]);});
    button(g,L.use,()=>E.mascotAction(read(),{mode:special.value,targetId:who.value,confirmed:hears.checked,dim:dim.checked,now:now()},env()));
   }else if(id==='cohort-of-chaos'){
    const g=group(id),status=make('p');g.box.append(status);updaters.push(()=>status.textContent=T.chaos[read().player.expandedFeats?.chaos?.face]||'');
    const b=button(g,L.teleport,()=>{pick(to=>{try{commit(E.chaosTeleport(read(),to,env()));update();g.out.textContent=L.success;}catch{g.out.textContent=L.unavailable;}},root.FHDndCombat.movementSpeed(read().player));return null;});updaters.push(()=>b.disabled=read().player.expandedFeats?.chaos?.face!==3||read().player.expandedFeats.chaos.teleported===true);
   }else if(id==='revenant-blade'){
    const g=group(id),who=target(g.box);button(g,L.bladeBonus,()=>E.bladeBonus(read(),who.value,env()));
   }
  }
  function update(){for(const run of updaters)run();}
  update();return {update};
 }
 root.FHDndExpandedFeatUI=Object.freeze({mount});
})(globalThis);
