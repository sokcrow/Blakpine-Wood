/* Acciones y resultados de partida. El Bestiario de consulta se monta aparte. */
(function(root){'use strict';
 function mount({host,document:doc=host.ownerDocument,read,write,notice=()=>{},dm=false,chooseElven=null,choosePiercer=null,canWhip=null,spellAttackContext=null,spellWorld=null,pickSpellArea=null,chooseFlamesDie=null,chooseLuck,allyFortune,chooseTomb,chooseFamiliarResistance,chooseTalisman,readPlayerPosition=()=>null,readMinute=()=>null}){
  const TR=root.FHDndCreatureTraits,X=root.FH_DND_CREATURE_TRAIT_TEXT,UI=root.FHDndCreatureTraitUI;const T=root.FH_DND_BESTIARY_TEXT,D=root.FHDndContent2014,B=root.FHDndBestiary,M=root.FHDndSpellActions,CT=root.FH_DND_CONTENT_TEXT;
  if(!T||!D||!B||!M||!root.FHDndBestiaryUI)return ()=>{};let closed=false;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;},button=(label,run)=>{const n=el('button',label);n.type='button';n.onclick=()=>{try{run();}catch(e){if(e.message==='DND_SPELL_CANCELLED')return;notice(e.message==='DND_METAMAGIC_TIMING'?'Una magia de acción adicional sólo permite otro truco de una acción en ese turno.':e.message==='DND_METAMAGIC_POINTS'?'No quedan puntos de hechicería suficientes.':e.message==='DND_SPELL_EFFECT_MANUAL'?T.manualSpell:e.message==='DND_BONUS_ACTION_UNAVAILABLE'?'No tenés una acción adicional disponible en este turno.':T.error);} };return n;},field=(label,input)=>{const n=el('label');input.setAttribute('aria-label',label);n.append(el('span',label),input);return n;};
  const damageUI=root.FHDndDamageUI;
  const featNames=root.FH_DND_FEAT_TEXT?.names||{};
  const featTitle=grant=>featNames[grant.origin.slice(5)]||({'feat:magic-initiate':'Iniciado en la magia','feat:artificer-initiate':'Iniciado artífice','feat:fey-touched':'Toque feérico','feat:shadow-touched':'Toque sombrío','feat:wood-elf-magic':'Magia de los elfos de los bosques','feat:ritual-caster':'Lanzador ritual'})[grant.origin];
  const {statRow,movementStats,typeName,damageLabel,rangeView,rangeLines,actionText,multiattack,actionName,strikeGroups,strikeLines,creatureActionReference,onOpen}=root.FHDndBestiaryUI.viewHelpers(doc,{showRuntimeNotes:true});
  function attackRangeLabel(actor,action){
   const plan=B.attackPlan(actor,action.id);
   if(multiattack(action))return strikeGroups(plan).map(({item,count})=>count+' × '+actionName(actor,item)).join(', ');
   const parts=B.rangeByType(actor,plan);
   return X.range(B.actionRange(actor,action.id))+(parts.length>1?' total ('+parts.map(p=>typeName(p.type)+' '+X.range(p)).join(' · ')+')':'');
  }
  function showSelectedAttack(select,actor){
   const preview=el('div');preview.className='dnd-bestiary-selected-attack';
   const refresh=()=>{
    preview.replaceChildren();
    const action=actor.actions.find(a=>a.id===select.value);if(!action)return;
    const plan=B.attackPlan(actor,action.id);
    if(multiattack(action))strikeLines(preview,actor,strikeGroups(plan));
    else{
     const parts=B.rangeByType(actor,plan,{includeDice:true}),line=el('p');
     if(damageUI)damageUI.appendTypes(line,parts,X.damageTypes);else line.textContent=parts.map(part=>typeName(part.type)).join(', ');
     preview.append(line);
    }
   };
   refresh();select.addEventListener('change',refresh);return preview;
  }
  function damageResult(action,spell=false){
   const hits=spell?action.events:action.attacks||[action];if(!Array.isArray(hits))return;const visible=hits.filter(hit=>hit&&(dm||hit.targetId==='player'||spell&&read().actors[hit.targetId]?.mapParticipant)&&Array.isArray(hit.damageBreakdown)&&hit.damageBreakdown.length);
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
  const box=el('section');box.className='dnd-encounter';host.append(box);
  function commit(state){if(closed)return;write(state);render();}
  function select(entries){const n=el('select');for(const [id,name]of entries){const o=el('option',name);o.value=id;n.append(o);}return n;}
  function render(){
   box.replaceChildren();const state=read();if(!state)return;
   if(state.lastEncounterAction)damageResult(state.lastEncounterAction);
   if(state.lastSpell)damageResult(state.lastSpell,true);
   const escapeText=root.FH_DND_SPELL_TEXT,turnActor=state.creatureTurns?.active?state.creatureTurns.order[state.creatureTurns.at]:'player';
   if(turnActor&&(!state.creatureTurns||!state.creatureTurns.actionsUsed?.includes(turnActor))){
    const actor=turnActor==='player'?state.player:state.actors[turnActor];
    if(actor?.hp>0)for(const [id,a] of [['player',state.player],...Object.entries(state.actors)])for(const [spellId,e]of Object.entries(a.warlockEffects||{})){
     if(!(e.escapeAbility||e.escapeSkill||e.escapeSave)||e.expires<=readMinute())continue;
     if(e.escapeSelfOnly&&id!==turnActor)continue;
     if(id!==turnActor){const from=turnActor==='player'?spellWorld?.playerPosition():actor.mapParticipant?.position,to=id==='player'?spellWorld?.playerPosition():a.mapParticipant?.position;if(!from||!to||from.floor!==to.floor||Math.hypot(from.x-to.x,from.z-to.z)>1.524+1e-7||spellWorld.canAffect(from,to)!==true)continue;}
     box.append(button(escapeText.escapeSpell+' · '+(id==='player'?T.self:a.name||T.names[a.bestiaryId]||id),()=>{const n=M.escapeSpellStatus(read(),{actorId:turnActor,targetId:id,spellId,now:readMinute(),confirmed:true},{world:spellWorld});commit(n);notice(n.lastSpellEscape.success?escapeText.escapeSpellSuccess:escapeText.escapeSpellFail);}));
    }
   }
   if(dm){
    UI?.turns({host:box,document:doc,read,commit});
    const encounter=el('details');encounter.open=true;encounter.append(el('summary',T.encounter));if(!Object.keys(state.actors).length)encounter.append(el('p',T.empty));
    for(const [id,actor]of Object.entries(state.actors)){const row=el('article');row.append(el('strong',T.names[actor.bestiaryId]||T.self),statRow([['hp',actor.hp+'/'+actor.maxHp],['ac',actor.armorClass],...(actor.temporaryHp>0?[['temp-hp',actor.temporaryHp]]:[])],'vital'),statRow(movementStats(D.monsters[actor.bestiaryId]?.speed,actor.speedFt),'movement'));const dtype=select(Object.entries(X.damageTypes)),magical=el('input'),critical=el('input'),silvered=el('input'),adamantine=el('input');for(const c of [magical,critical,silvered,adamantine])c.type='checkbox';const amount=el('input');amount.type='number';amount.min='0';amount.max='100000';amount.value='1';const adjustment=el('details');adjustment.append(el('summary',X.adjustHp));adjustment.append(field(T.amount,amount),field(X.typedDamage,dtype),field(X.magical,magical),field(X.critical,critical),field(X.silvered,silvered),field(X.adamantine,adamantine),button(T.damage,()=>commit(B.adjust(read(),id,Number(amount.value),false,{type:dtype.value,magical:magical.checked,critical:critical.checked,silvered:silvered.checked,adamantine:adamantine.checked}))),button(T.heal,()=>commit(B.adjust(read(),id,Number(amount.value),true))),button(T.remove,()=>commit(B.remove(read(),id))));const damagePreview=damageUI?.selected(dtype,type=>[{type,magical:magical.checked}],X.damageTypes);magical.addEventListener('change',()=>damagePreview?.refresh());row.append(adjustment);const actions=B.availableActions(actor);
     if(actions.length){const action=select(actions.map(a=>[a.id,actionName(actor,a)+' · '+attackRangeLabel(actor,a)])),target=select([...(state.player.classId==='unassigned'?[]:[['player',T.self]]),...Object.entries(state.actors).filter(([other])=>other!==id).map(([other,a])=>[other,T.names[a.bestiaryId]||other])]),confirmed=el('input'),ally=el('input'),sun=el('input'),melee=el('input'),close=el('input');for(const c of [confirmed,ally,sun,melee,close])c.type='checkbox';melee.checked=TR.actionKind(actor,action.value)==='melee';action.onchange=()=>melee.checked=TR.actionKind(actor,action.value)==='melee';const actionField=field(T.action,action);row.append(actionField,showSelectedAttack(action,actor),field(T.target,target),field(X.ally,ally),field(X.sunlight,sun),field(X.melee,melee),...(Object.values(state.actors).some(a=>TR.get(a,'mucous-cloud'))?[field(damageUI?.referenceUnits?.(X.closeRange)||X.closeRange,close)]:[]),field(X.confirmAction,confirmed),button(T.attack,()=>{const s=read(),next=B.strike(s,{id:'attack-'+root.crypto.randomUUID(),revision:s.revision,actorId:id,actionId:action.value,targetId:target.value,context:{allyWithin5ft:ally.checked,sunlight:sun.checked,melee:melee.checked,...(close.checked?{distanceFt:5}:{})}},{confirmed:confirmed.checked});commit(next);const result=next.lastEncounterAction;
     if(multiattack(actor.actions.find(a=>a.id===result.actionId))){
      const impacts=result.attacks.filter(attack=>attack.hit).length;
      notice(X.attackCount(result.attacks.length)+' · '+impacts+' '+(impacts===1?'impacto':'impactos'));
     }else notice((result.hit?T.hit:T.miss)+' · '+T.damage+' '+result.damage+(result.pendingEffect?' · '+X.pendingEffects[result.pendingEffect]:''));}));}
     if(actionText?.[actor.bestiaryId]||UI?.hasSpells?.(actor)){const reference=el('details');reference.append(el('summary','Referencia de acciones'));onOpen(reference,()=>creatureActionReference(reference,actor));row.append(reference);}
     const submerged=el('input');submerged.type='checkbox';submerged.checked=actor.creatureEnvironment?.underwater===true;submerged.onchange=()=>commit(B.setEnvironment(read(),id,submerged.checked));row.append(field(X.underwater,submerged));if(actor.abolethDisease)row.append(el('p',X.disease),button(X.moisten,()=>commit(B.moistenSkin(read(),id))));UI?.controls({host:row,id,read,commit,notice,document:doc});encounter.append(row);}box.append(encounter);
   }
   const records=Object.values(state.bestiary?.carried===true?state.bestiary.entries||{}:{}).filter(e=>e?.monsterId&&Object.hasOwn(D.monsters,e.monsterId));if(records.length){const journal=el('details');journal.className='dnd-bestiary-journal';journal.append(el('summary',X.journalTitle));for(const entry of records){const page=el('section'),notes=el('textarea');notes.value=entry.notes||'';notes.maxLength=4000;page.append(el('h4',T.names[entry.monsterId]));for(const attack of Object.values(entry.attacks||{})){
    const profile={bestiaryId:entry.monsterId,actions:D.monsters[entry.monsterId].actions};
    const original=profile.actions.find(a=>a.id===attack.actionId),name=actionName(profile,original);
    if(multiattack(original)||(attack.count>1&&!original)){
     const container=el('div');container.className='dnd-bestiary-journal-multiattack';container.append(el('p',name));
     let matched=false;
     if(original)try{
      const plan=B.attackPlan(profile,original.id);
      const range=B.damageRange(plan.flatMap(item=>B.damageParts(profile,item))),live=B.rangeByType(profile,plan);
      const sameTypes=!attack.byType||(attack.byType.length===live.length&&attack.byType.every(part=>live.some(x=>x.type===part.type&&x.magical===part.magical&&x.min===part.min&&x.max===part.max)));
      if(attack.count===plan.length&&attack.min===range.min&&attack.max===range.max&&sameTypes){strikeLines(container,profile,strikeGroups(plan));matched=true;}
     }catch{/* No se atribuyen al encuentro antiguo golpes no confirmados. */}
     if(!matched)container.append(el('p','No hay un desglose por golpe en esta observación.'));
     page.append(container);continue;
    }
    const line=el('p',name+' · '+(attack.byType?.length>1?'Total ':''));
    let totalDice,parts=attack.byType;
    if(original)try{
     const plan=B.attackPlan(profile,original.id);
     const packets=plan.flatMap(item=>B.damageParts(profile,item)),range=B.damageRange(packets),live=B.rangeByType(profile,plan,{includeDice:true});
     if(attack.min===range.min&&attack.max===range.max&&attack.count===plan.length){
      totalDice=packets.map(item=>item.dice);
      parts=parts?.map(part=>({...part,dice:live.find(item=>item.type===part.type&&item.magical===part.magical&&item.min===part.min&&item.max===part.max)?.dice}));
     }
    }catch{/* Un apunte anterior conserva sus números aunque cambie el catálogo. */}
    line.append(rangeView(attack,totalDice));page.append(rangeLines(line,parts,parts?.length>1));
   }page.append(field(X.notes,notes),button(X.saveNotes,()=>{commit(B.recordObservation(read(),entry.monsterId,{notes:notes.value}));notice(X.journalSaved);}));journal.append(page);}box.append(journal);}
   function chooseWardTarget({candidates}){const raw=doc.defaultView?.prompt?.(root.FH_DND_SPELL_TEXT.sanctuaryRedirect+'\n'+candidates.map((id,i)=>(i+1)+' · '+(id==='player'?read().player.name:read().actors[id]?.name||CT.monsterNames?.[read().actors[id]?.bestiaryId]||id)).join('\n'),'');return candidates[Number(raw)-1]??null;}
   if(pickSpellArea&&spellWorld)for(const z of state.spellZones||[]){const rule=D.spells[z.spellId];if(z.owner!=='player'||!rule?.zone_moveFt||z.expires<=readMinute()||!z.charges)continue;const ST=root.FH_DND_SPELL_TEXT,Z=root.FHDndSpellZones,move=button(ST.zoneMove,()=>pickSpellArea({spellId:z.spellId,actorId:'player',zoneId:z.id,zoneMove:true,now:readMinute()},spatial=>{const s=read();commit(Z.move(s,{actorId:'player',zoneId:z.id,point:spatial.point,now:readMinute(),revision:s.revision,confirmed:true},spellWorld));}));move.disabled=!!state.creatureTurns&&!root.FHDndCombat.bonusActionAvailable(state,'player');box.append(el('p',ST.zoneCharges(z.charges)),move);}
   if(pickSpellArea&&spellWorld)for(const w of state.spellWeapons||[]){if(w.owner!=='player'||!root.FHDndSpellWeapons.active(state,w,readMinute()))continue;const direct=button(root.FH_DND_SPELL_TEXT.weaponDirect+' · '+(CT.spellNames[w.spellId]||w.spellId),()=>pickSpellArea({spellId:w.spellId,actorId:'player',weaponId:w.id,weaponMode:'move',now:readMinute()},spatial=>{const s=read();commit(M.weaponAction(s,{id:'weapon-'+root.crypto.randomUUID(),revision:s.revision,actorId:'player',weaponId:w.id,now:readMinute(),destination:spatial.point,weaponTargets:spatial.weaponTargets||[]},{world:spellWorld,chooseElven,chooseLuck,chooseTomb,chooseFamiliarResistance,chooseSanctuary:chooseWardTarget,chooseSeeking:info=>maybeRepeat(info)[0]}));}));direct.disabled=!!state.creatureTurns&&!root.FHDndCombat.bonusActionAvailable(state,'player');box.append(direct);}
   if(spellWorld)for(const o of state.spellOrbs||[]){
    const O=root.FHDndSpellOrbs,ST=root.FH_DND_SPELL_TEXT;if(o.owner!=='player'||!O.active(state,o,readMinute()))continue;const rule=D.spells[o.spellId].spell_orbs,label=(CT.spellNames[o.spellId]||o.spellId)+' · '+ST.orbReserve(o.remaining);
    const aim=rule.ranged?select([['',ST.chooseOrbTarget],...root.FHDndSpellWeapons.targets(state,'player',o.spellId,spellWorld.playerPosition(),spellWorld).map(id=>[id,id==='player'?T.self:state.actors[id].name||T.names[state.actors[id].bestiaryId]||id])]):select(Array.from({length:Math.min(2,o.remaining)},(_,i)=>[String(i+1),String(i+1)]));
    const launch=spatial=>{const s=read();commit(M.orbAction(s,{id:'orb-'+root.crypto.randomUUID(),revision:s.revision,actorId:'player',orbId:o.id,now:readMinute(),...(rule.ranged?{orbTargets:[aim.value]}:{orbPoints:spatial.points})},{world:spellWorld,chooseElven,chooseLuck,chooseTomb,chooseFamiliarResistance,chooseSanctuary:chooseWardTarget,chooseSeeking:info=>maybeRepeat(info)[0],chooseEmpowered:maybeRepeat,chooseFlamesDie}));};
    const send=button(ST.orbLaunch,()=>{if(rule.ranged)launch();else pickSpellArea?.({spellId:o.spellId,actorId:'player',orbId:o.id,orbMode:'volley',pointCount:Number(aim.value),now:readMinute()},launch);});send.disabled=!!state.creatureTurns&&!root.FHDndCombat.bonusActionAvailable(state,'player')||rule.ranged&&!aim.value||!rule.ranged&&!pickSpellArea;aim.onchange=()=>{send.disabled=!!read().creatureTurns&&!root.FHDndCombat.bonusActionAvailable(read(),'player')||rule.ranged&&!aim.value||!rule.ranged&&!pickSpellArea;};box.append(field(label,aim),send);
   }
   const dragon=state.player.spellcasting?.concentration?.dragon,STDragon=root.FH_DND_SPELL_TEXT;
   if(dragon&&pickSpellArea){
    const run=(spatial,direction)=>{const s=read();commit(M.dragonAction(s,{id:'dragon-'+s.revision,revision:s.revision,actorId:'player',now:readMinute(),destination:spatial.point,...(direction?{direction:direction.point}:{})},{world:spellWorld,random:Math.random,chooseLuck,chooseTomb,chooseFamiliarResistance}));};
    const move=button(STDragon.dragonMove,()=>pickSpellArea({spellId:'xge-dragon-ilusorio',actorId:'player',dragonMode:'move'},spatial=>run(spatial)));
    const breath=button(STDragon.dragonBreath,()=>pickSpellArea({spellId:'xge-dragon-ilusorio',actorId:'player',dragonMode:'move'},spatial=>pickSpellArea({spellId:'xge-dragon-ilusorio',actorId:'player',dragonMode:'breath',destination:spatial.point},direction=>run(spatial,direction))));
    move.disabled=breath.disabled=!!state.creatureTurns&&!root.FHDndCombat.bonusActionAvailable(state,'player');box.append(move,breath);
   }
   for(const [owner,source]of [['player',state.player],...Object.entries(state.actors)])if(source.spellcasting?.concentration?.dragon&&spellWorld){
    const entries=[['player',state.player],...(dm?Object.entries(state.actors):[])].filter(([id])=>id!==owner);
    if(entries.length){const examiner=select(entries.map(([id,a])=>[id,a.name||T.names[a.bestiaryId]||id]));examiner.setAttribute('aria-label',STDragon.dragonExamine);box.append(examiner,button(STDragon.dragonExamine,()=>{const s=read();commit(M.dragonAction(s,{id:'examine-dragon-'+s.revision,revision:s.revision,actorId:examiner.value,owner,examine:true,now:readMinute()},{world:spellWorld}));}));}
   }
   if(state.player.spellcasting?.concentration){const line=el('p',T.concentration+': '+CT.spellNames[state.player.spellcasting.concentration.spellId]);line.append(button(T.endConcentration,()=>{if(root.FHDndSpellZones){commit(root.FHDndSpellZones.stop(read()));return;}const next=JSON.parse(JSON.stringify(read()));next.player.spellcasting.concentration=null;next.revision++;commit(next);}));box.append(line);}
   for(const [id,e]of Object.entries(state.player.warlockEffects||{}))if(e.weaponSpell){const line=el('p',(CT.spellNames[id]||id)+(e.charges?' · '+root.FH_DND_SPELL_TEXT.reserve(e.charges):''));if(e.dormant&&['flame-blade','xge-hoja-sombria'].includes(id))line.append(button(root.FH_DND_SPELL_TEXT.recallWeapon,()=>commit(M.recallWeaponSpell(read(),{id:'recall-'+root.crypto.randomUUID(),revision:read().revision,actorId:'player',spellId:id,now:readMinute()}))));box.append(line);}
   const C=root.FHDndCombat,pending=C?.delayedSpell(state,'player');
   const completing=pending?.kind==='spell'&&C.completingSpell(state,'player',{kind:'spell'});
   const grants=M.grants(state.player).filter(s=>!M.sceneSpell(s.id,s.origin)&&(s.origin!=='feat:telepathic'||s.id!=='detect-thoughts')&&!(s.id==='misty-step'&&['feat:fey-touched','feat:fey-teleportation'].includes(s.origin)));if(!grants.length)return;const magic=el('details');magic.append(el('summary',T.spell));const spells=select(grants.map(s=>[s.origin+'|'+s.id,(CT.spellNames[s.id]||s.id)+(s.warlockInvocation==='shroud-of-shadow'?' · Manto de sombras (sin espacio)':M.initiate(s)||s.origin==='feat:ritual-caster'?' · '+featTitle(s):'')])),targets=select([['player',T.self],...Object.entries(state.actors).map(([id,a])=>[id,T.names[a.bestiaryId]||id])]),slot=el('input');slot.type='number';slot.min='0';slot.max='9';const components=el('input'),materialHand=el('input');components.type=materialHand.type='checkbox';const acceptSpell=el('input'),sunlight=el('input');acceptSpell.type=sunlight.type='checkbox';const costly=el('input');costly.type='checkbox';const confirm=el('input');confirm.type='checkbox';const innate=el('input');innate.type='checkbox';const ritual=el('input');ritual.type='checkbox';const restoration=select([['',X.chooseEffect]]);restoration.hidden=true;const whipNote=el('p','Látigo de espinas: se resuelve el impacto perforante. El DM decide el arrastre opcional por separado.');
   const aura=el('input');aura.type='checkbox';
   const auraField=field('Encender Llamas de Phlegethos al lanzar',aura);
   const phlegethos=state.player.features?.feats?.some(f=>f.id==='flames-phlegethos');
   const rangeInfo=el('p','');rangeInfo.className='dnd-spell-attack-range';
   const P=root.FHDndSpellProfile,ST=root.FH_DND_SPELL_TEXT,profileInfo=el('p',''),shotBox=el('fieldset'),shotLegend=el('legend',ST.projectiles),shotRemaining=el('p',''),shotRows=[];
   shotBox.append(shotLegend,shotRemaining);shotBox.hidden=true;
   const areaCount=select(Array.from({length:10},(_,i)=>[String(i+1),String(i+1)])),areaCountField=field(ST.areaCount,areaCount),sparePlants=el('input');sparePlants.type='checkbox';const sparePlantsField=field(ST.sparePlants,sparePlants);areaCountField.hidden=sparePlantsField.hidden=true;
   const orbCastCount=select([['0','0'],['1','1'],['2','2']]),orbCastField=field(ST.initialMeteors,orbCastCount);orbCastField.hidden=true;
   const castProfile=()=>{const g=selectGrant(),mode=M.initiate(g)?M.initiateMethods(state.player,g).find(m=>m.id===casting.value):null;try{return P.resolve(state.player,g.id,{slotLevel:mode?.level??Number(slot.value),metamagic:metaPick.value||null,ability:g.ability,effectChoice:restoration.value||null});}catch{return null;}};
   function updateRemaining(){const p=castProfile();if(!p)return;const used=shotRows.reduce((n,row)=>n+Number(row.input.value||0),0);shotRemaining.textContent=ST.remaining(p.projectiles.count-used);castButton.disabled=M.initiate(selectGrant())&&!M.initiateMethods(state.player,selectGrant()).length&&!isPending()||p.projectiles.individual&&(used!==p.projectiles.count||shotRows.some(row=>!Number.isSafeInteger(Number(row.input.value))||Number(row.input.value)<0||row.input.disabled&&Number(row.input.value)>0));}
   function updateProfile(){
    const p=castProfile();profileInfo.textContent='';rangeInfo.textContent='';
    if(!p){castButton.disabled=true;shotBox.hidden=true;return;}
    castButton.disabled=M.initiate(selectGrant())&&!M.initiateMethods(state.player,selectGrant()).length&&!isPending()||!p.area&&!D.spells[selectGrant().id].spell_weapon&&!D.spells[selectGrant().id].spell_orbs&&!targets.value;
    const parts=[],range=v=>v.min+' – '+v.max;
    const enchantment=root.FHDndWeaponSpells?.preview(state.player,p.spellId,p.slotLevel,selectGrant().ability);if(enchantment){if(enchantment.bonus)parts.push(ST.weaponBonus(enchantment.bonus,enchantment.kind==='bonus'&&!D.spells[p.spellId].weapon_enchantment.element));if(enchantment.charges)parts.push(ST.orbReserve(enchantment.charges));if(enchantment.damage)parts.push(ST.damagePerAttack+': '+range(enchantment.kind==='stones'?{min:Math.max(0,enchantment.damage.min+enchantment.modifier),max:Math.max(0,enchantment.damage.max+enchantment.modifier)}:enchantment.damage));}
    if(p.damage.length&&p.damageTotal){parts.push((D.spells[p.spellId].spell_weapon?ST.damagePerAttack:ST.damage)+': '+range(p.damageTotal));if(p.projectiles.individual)parts.push(ST.perProjectile+': '+range({min:p.damage.reduce((n,d)=>n+d.min,0),max:p.damage.reduce((n,d)=>n+d.max,0)}));}
    if(p.areaSelection)parts.push(ST.areaNumber(p.areaSelection.min,p.areaSelection.max));
    if(p.orbs){const action=P.followup(state.player,p.spellId,{slotLevel:p.slotLevel,ability:selectGrant().ability});parts.push(ST.orbReserve(p.orbs.count),ST.perProjectile+': '+range(action.damageTotal));}
    if(p.hpPool)parts.push(ST.hpPool+': '+range(p.hpPool));
    if(p.healing?.known)parts.push(ST.healing+': '+range(p.healing));
    if(p.temporaryHp)parts.push(ST.temporaryHp+': '+range(p.temporaryHp));
    if(p.maxHpBoost)parts.push(ST.maxHpBoost+': +'+p.maxHpBoost);
    const added=P.increase(state.player,p.spellId,{slotLevel:p.slotLevel,ability:selectGrant().ability,metamagic:metaPick.value||null});if(added)parts.push(ST.increase(added.min,added.max));
    if(p.duration.permanent)parts.push(ST.permanent);else if(p.duration.minutes>0)parts.push(ST.duration(p.duration.minutes));
    if(!p.area&&!p.projectiles.individual&&!D.spells[p.spellId].spell_weapon&&!p.orbs)parts.push(ST.targetLimit(p.targeting.max));
    profileInfo.textContent=parts.join(' · ');rangeInfo.textContent=p.orbs?ST.range(P.followup(state.player,p.spellId,{slotLevel:p.slotLevel}).range.feet):p.range.kind==='self'?ST.selfRange:Number.isFinite(p.range.feet)?ST.range(p.range.feet):'';
    shotBox.hidden=!p.projectiles.individual;
    for(const row of shotRows){row.input.max=p.projectiles.count;row.input.disabled=[...targets.options].find(o=>o.value===row.id)?.disabled===true;row.label.hidden=row.input.disabled;row.input.value=row.id===targets.value&&!row.input.disabled?p.projectiles.count:0;}
    if(p.projectiles.individual)updateRemaining();
   }
   const weaponPick=select([]),weaponField=field(ST.enchantedWeapon,weaponPick),ammoCount=el('input'),ammoField=field(ST.ammoCount,ammoCount),willing=el('input'),willingField=field(ST.willing,willing);willing.type='checkbox';ammoCount.type='number';ammoCount.min='1';ammoCount.step='1';
   function weaponOptions(){const g=selectGrant(),rule=D.spells[g.id].weapon_enchantment,p=castProfile(),a=targets.value==='player'?state.player:state.actors[targets.value];weaponField.hidden=!['bonus','shillelagh','ammo'].includes(rule?.kind);ammoField.hidden=!['stones','ammo'].includes(rule?.kind);willingField.hidden=g.id!=='enlarge-reduce'&&!D.spells[g.id].willing_required;const willingLabel=D.spells[g.id].willing_required?ST.willingMovement:ST.willing;const willingCaption=willingField.firstElementChild||willingField.children?.[0];if(willingCaption)willingCaption.textContent=willingLabel;willing.setAttribute('aria-label',willingLabel);const old=weaponPick.value;weaponPick.replaceChildren(...select((root.FHDndWeaponSpells?.options(a,g.id)||(a?.attacks||[]).filter(w=>!w.spellGenerated&&w.id!=='unarmed')).map(w=>[w.id,w.name])).children);weaponPick.value=[...weaponPick.options].some(w=>w.value===old)?old:[...weaponPick.options].some(w=>w.value===a?.activeAttackId)?a.activeAttackId:weaponPick.options[0]?.value||'';if(!weaponField.hidden&&!weaponPick.value)castButton.disabled=true;const max=rule?.kind==='stones'?3:rule?.kind==='ammo'?P.scalar(rule.charges,{slotLevel:p?.slotLevel??3,baseLevel:3}):1;ammoCount.max=String(max);ammoCount.value=String(Math.min(Number(ammoCount.value)||max,max));}
   const casting=select([]),modeLine=field('Cómo lanzar el conjuro de la dote',casting),modeHelp=el('p','');
   const focusBox=el('input');focusBox.type='checkbox';
   const focusLine=field('El DM confirma que tengo los útiles elegidos en la mano',focusBox);
   const pactBox=el('input');pactBox.type='checkbox';const pactLine=field('Usar el arma del Pacto como foco arcano',pactBox);
   const focusName=el('p','');
   const selectGrant=()=>grants.find(s=>s.origin+'|'+s.id===spells.value);
   const slotField=field(T.slot,slot),innateField=field(T.innate,innate),ritualField=field(T.ritual,ritual);
   const extraVeil=el('fieldset'),additional=Object.keys(state.actors).concat('player').map(id=>{
    const opt=el('input');opt.type='checkbox';opt.value=id;
    return {opt,label:field(id==='player'?'Añadir a tu personaje':'Añadir '+(T.names[state.actors[id].bestiaryId]||id)+' · '+id,opt)};
   });
   const extraLegend=el('legend','');extraVeil.append(extraLegend,...additional.map(x=>x.label));
   function showExtra(){
    const g=selectGrant(),mode=M.initiate(g)?M.initiateMethods(state.player,g).find(m=>m.id===casting.value):null;
    const wantTargets=metaPick.value==='twinned'||['careful','heightened'].includes(metaPick.value)&&!!D.spells[g?.id]?.area_of_effect;
    const p=castProfile(),selectArea=p?.targeting.selectInArea===true,visible=!D.spells[g.id].spell_weapon&&!D.spells[g.id].spell_orbs&&(wantTargets||selectArea||!p?.area&&!p?.projectiles.individual&&p?.targeting.max>1);
    extraLegend.textContent=metaPick.value==='twinned'?'Elige exactamente otro blanco válido':wantTargets?'Añade blancos en el área (el DM confirma cuáles)':
     g?.id==='pass-without-trace'?'Añadir compañeros a Pasar sin rastro':ST.additionalTargets;
    extraVeil.hidden=!visible;extraVeil.style.display=visible?'':'none';refreshTargets();
    for(const {opt,label}of additional){label.hidden=!selectArea&&opt.value===targets.value;label.style.display=label.hidden?'none':'';if(!visible||label.hidden)opt.checked=false;
     if(spellWorld&&p&&!p.area&&opt.value!==targets.value){try{root.FHDndSpellSpatial.resolve(read(),{spellId:g.id,actorId:'player',slotLevel:p.slotLevel,metamagic:metaPick.value||null,targets:[targets.value,opt.value]},spellWorld,M.spellReach(state.player,g.id,metaPick.value||null));opt.disabled=false;}catch{opt.disabled=true;opt.checked=false;}}
    }
    updateProfile();weaponOptions();
   }
   casting.onchange=targets.onchange=slot.oninput=showExtra;
   const metaPick=select([]),metaLine=field('Metamagia del lanzamiento',metaPick),metaTip=el('p','');
   const metaExtra=select([]),metaExtraLine=field('Metamagia adicional (si se dispara)',metaExtra);
   function maybeRepeat({faces,cap=1}){
    const input=doc.defaultView?.prompt?.('Dados: '+faces.map((v,i)=>(i+1)+': '+v).join(' · ')+'; elige '+(cap===1?'uno':'hasta '+cap+' separados por coma')+' para repetir o cancela.','');
    if(!input?.trim())return [];
    return input.split(',').map(n=>/^[1-9][0-9]*$/.test(n.trim())?Number(n)-1:-1);
   }
   const metaFrom=select([]),metaTo=select([]),metaFromLine=field('Daño que cambia',metaFrom),metaToLine=field('Nuevo tipo de daño',metaTo);
   const types=values=>values.map(id=>[id,X.damageTypes[id]||id]);
   metaFrom.onchange=()=>{metaTo.replaceChildren(...select(types(M.transmutable.filter(id=>id!==metaFrom.value))).children);};
   metaPick.onchange=()=>{
    const mode=metaPick.value;
    const opts=M.metamagicOptions(state.player,selectGrant()?.id,Number(slot.value)).filter(o=>o.id!==mode&&['empowered','seeking'].includes(o.id));
    metaExtraLine.hidden=!opts.length||!mode;
    metaExtra.replaceChildren(...select([['','Ninguna'],...opts.map(o=>[o.id,root.FH_DND_FEAT_TEXT?.metamagics[o.id]||o.id])]).children);
    metaFromLine.hidden=metaToLine.hidden=mode!=='transmuted';
    metaFrom.replaceChildren(...select(types([...new Set((D.spells[selectGrant()?.id]?.damage||[]).map(p=>p.type).filter(id=>M.transmutable.includes(id)))] )).children);metaFrom.onchange();
    metaTip.textContent=mode==='distant'?'Cuesta 1 punto. Duplica el alcance o convierte Toque en 30 ft.':mode==='transmuted'?'Cuesta 1 punto. El nuevo tipo se usa antes de aplicar defensas.':
     mode==='careful'?'Cuesta 1 punto. Los blancos que protejas tienen éxito en su salvación normal.':
     mode==='heightened'?'Cuesta 3 puntos. El primer blanco salva con desventaja.':
     mode==='twinned'?'Elige dos criaturas; ambos efectos comparten un único lanzamiento.':
     mode==='extended'?'Cuesta 1 punto. Duplica la duración registrada.':
     mode==='empowered'?'Puedes repetir dados de daño y conservar los nuevos.':
     mode==='seeking'?'Puedes repetir un d20 después de fallar el ataque.':mode==='quickened'?'Cuesta 2 puntos y una acción adicional. Ese turno sólo admite además un truco de una acción.':
     mode==='subtle'?'Cuesta 1 punto. No requiere voz ni gestos; sí conserva los materiales.':'';
    showExtra();
   };
   const delayN=el('p','');
   const isPending=()=>completing&&spells.value===pending.origin+'|'+pending.spellId;
   function castSpell(spatial=null){
    const picked=selectGrant(),{origin,id:spellId}=picked,s=read(),spell=D.spells[spellId],metamagic=metaPick.value||undefined;
    const profile=castProfile();if(profile?.effects.some(e=>e.choices&&!e.choices.includes(restoration.value))){notice(ST.chooseEffect);return;}const groups=profile?.projectiles.individual?shotRows.filter(row=>Number(row.input.value)>0).map(row=>({targetId:row.id,count:Number(row.input.value)})):null;
    if(groups){try{P.allocation(profile,groups);}catch{notice(ST.allocationInvalid);return;}}
    const mapAttack=(spell.area_of_effect||spell.spell_weapon||spell.spell_orbs)&&spellWorld?undefined:spellAttackContext?.(spellId,targets.value,M.initiate(picked),metamagic);
    if(mapAttack===null){notice('El blanco está fuera del alcance, no es visible o tiene cobertura total.');return;}
    if(!spellAttackContext&&spellId==='thorn-whip'&&canWhip&&!canWhip(targets.value)){notice('El Látigo de espinas necesita una criatura visible y en alcance.');return;}
    const isInitiate=M.initiate(picked),finishing=isPending(),choice=isInitiate?(finishing?{id:pending.innate?'free':'class:slot:'+pending.level,level:pending.level}:M.initiateMethods(s.player,picked).find(m=>m.id===casting.value)):null;
    if(isInitiate&&!choice)return;
    const focus=focusBox.checked?M.artisanFocus(s.player,picked):null,spellTarget=targets.value,
     veil=['invisibility','longstrider'].includes(spellId),trace=spellId==='pass-without-trace',ids=spell.spell_orbs?['player']:spell.spell_weapon?[...new Set(spatial?.weaponTargets||[])]:groups?groups.map(g=>g.targetId):spatial&&spellWorld?root.FHDndSpellSpatial.resolve(s,{actorId:'player',spellId,spatial},spellWorld,M.spellReach(s.player,spellId,metamagic)).targets:[spellTarget,...(!extraVeil.hidden?additional.filter(x=>x.opt.checked).map(x=>x.opt.value):[])];
    if((veil||trace)&&ids.some(id=>spellAttackContext?.(spellId,id,true,metamagic)===null)){notice(veil?(metamagic==='distant'?'Todos los blancos deben estar a 30 ft o menos.':'Debes tocar a todos los blancos.'):'Los compañeros deben estar a 30 ft o menos.');return;}
    if(profile?.targeting.selectInArea&&spatial&&spellWorld){const chosen=additional.filter(x=>x.opt.checked).map(x=>x.opt.value);if(chosen.length>profile.targeting.max||chosen.some(id=>!ids.includes(id))){notice(ST.blocked);return;}if(chosen.length)ids.splice(0,ids.length,...chosen);else if(ids.length>profile.targeting.max){notice(ST.targetLimit(profile.targeting.max));return;}}
    const mapAttacks={};let metamagicTargets=[];
    if(metamagic==='twinned'||groups){
     if(metamagic==='twinned'&&ids.length!==2){notice('Elige dos criaturas distintas.');return;}
     for(const id of ids){const info=spellAttackContext?.(spellId,id,true,metamagic);if(info===null){notice('Uno de los blancos queda fuera de alcance.');return;}if(info)mapAttacks[id]=info;}
    }
    if(metamagic==='careful'){
     const limit=Math.max(1,Math.floor((s.player.abilities.cha-10)/2));
     for(const id of ids)if(metamagicTargets.length<limit&&doc.defaultView?.confirm?.('¿Proteger de la salvación a '+(id==='player'?T.self:T.names[s.actors[id]?.bestiaryId]||id)+'?'))metamagicTargets.push(id);
     if(!metamagicTargets.length){notice('No elegiste blancos que proteger; no se gastó el punto.');return;}
    }
    const isRitual=picked.ritualOnly===true||!isInitiate&&ritual.checked;
    const reaction=/^1 reaction/i.test(spell.casting_time);
    const adjudicate=(isInitiate&&!M.automatic(spellId)&&spellId!=='thorn-whip')||isRitual&&!spell.automatic_ritual||reaction&&!M.automatic(spellId);
    if(isRitual&&s.creatureTurns){notice('Sal de Rondas y confirma que puedes concentrarte durante el ritual.');return;}
    if(spell.automatic_long_cast&&(s.creatureTurns||doc.defaultView?.confirm?.(ST.longCastComplete(spell.automatic_long_cast+(spell.completion_minutes||0)))!==true))return;
    if((adjudicate||reaction)&&(!components.checked||!confirm.checked)){notice('Confirma primero los componentes y el objetivo del conjuro.');return;}
    if((adjudicate||reaction)&&doc.defaultView?.confirm?.(isRitual?'¿El DM confirma que se completó el ritual sin interrupciones y adjudica su efecto en mesa?':reaction?
     M.automatic(spellId)?'¿Confirmar el disparador de la reacción?':'El DM confirma que ocurrió el disparador de la reacción y resuelve el efecto en mesa. ¿Registrar el lanzamiento?':
     'El efecto de este conjuro se resuelve en mesa. ¿Registrar el lanzamiento y gastar su recurso si corresponde?')!==true)return;
    const zoneExemptions=spell.zone_exemptions?Object.keys(s.actors).filter(id=>doc.defaultView?.confirm?.(ST.zoneExempt(s.actors[id].name||T.names[s.actors[id].bestiaryId]||id))===true):undefined;
    const result=M.cast(s,{id:'cast-'+root.crypto.randomUUID(),revision:s.revision,actorId:'player',origin,spellId,now:readMinute(),...(zoneExemptions?{zoneExemptions}:{}),...(spell.spare_plants?{sparePlants:sparePlants.checked}:{}),...(spell.spell_orbs?{orbPoints:spatial?.points||[]}:{}),...(spatial?{spatial,...(spell.spell_weapon?{weaponTargets:spatial.weaponTargets||[]}:{} )}:{}),
     ...(spell.weapon_enchantment?{weaponId:weaponPick.value,ammoCount:Number(ammoCount.value)}:{}),...(spellId==='enlarge-reduce'||spell.willing_required?{willingTargets:willing.checked?[...ids]:[]}:{}),
     ...(groups?{projectileAllocation:groups,mapAttacks}:{}),
     ...(profile?.effects.some(e=>e.choices)?{effectChoice:restoration.value}:{}),
     metamagic,metamagicExtras:metaExtra.hidden||metaExtraLine.hidden||!metaExtra.value?[]:[metaExtra.value],...(metamagic==='transmuted'?{metamagicFrom:metaFrom.value,metamagicType:metaTo.value}:{}),
     ...(metamagic==='twinned'?{mapAttacks,twinnedCreatures:true}:metamagic==='careful'?{metamagicTargets}:metamagic==='heightened'?{heightenedTarget:spellTarget}:{}),slotLevel:choice?.level??Number(slot.value),targets:ids,...(veil?{now:readMinute(),touchConfirmed:ids}:trace?{now:readMinute(),nearConfirmed:ids}:{}),innate:isInitiate?choice.id==='free':innate.checked,
     ritual:isRitual,...(spell.automatic_long_cast?{castingCompleted:true}:{}),components:{verbal:components.checked,somatic:components.checked,material:components.checked&&!focus,
      materialHand:materialHand.checked,pactFocus:!pactLine.hidden&&pactBox.checked,costlyMaterial:costly.checked,consumedMaterial:costly.checked,...(focus?{artisanTool:focus,focusConfirmed:true}:{})},
     targetConfirmed:confirm.checked,...(!auraField.hidden&&aura.checked?{ignite:true,now:readMinute()}:{}),...(mapAttack?{mapAttack}:{}),
     ...(spellId==='thorn-whip'?{whipAttack:true}:{}),...(dm?{traitDecisions:{[spellTarget]:{acceptSpell:acceptSpell.checked}},environment:{sunlight:sunlight.checked}}:{}),
     ...(reaction?{triggerConfirmed:true}:{}),...(adjudicate?{manual:true,outcomes:[{targetId:spellTarget}]}:{})},
     {dm:dm||adjudicate||reaction,world:spellWorld,chooseHealingAllocation:({total,targets})=>{let remaining=total;const shares=[];for(const t of targets){const max=Math.min(remaining,t.maxHp-t.hp);if(max===0){shares.push(0);continue;}const actor=t.id==='player'?read().player:read().actors[t.id],raw=doc.defaultView?.prompt?.(ST.healingShare(actor?.name||T.names[actor?.bestiaryId]||t.id,remaining,max),String(max));if(raw===null||raw===undefined)return null;const amount=Number(raw);if(!raw.trim()||!Number.isSafeInteger(amount)||amount<0||amount>max)throw Error('DND_SPELL_ALLOCATION');shares.push(amount);remaining-=amount;}return shares;},chooseSanctuary:chooseWardTarget,chooseStandReaction:()=>doc.defaultView?.confirm?.(ST.standReaction)===true,chooseTemporaryHp:({current,amount})=>doc.defaultView?.confirm?.(ST.replaceTemporaryHp(current,amount))===true,chooseEmpowered:info=>maybeRepeat(info),chooseSeeking:info=>maybeRepeat(info)[0],chooseElven,choosePiercer,chooseFlamesDie,chooseLuck,allyFortune,chooseTomb,chooseFamiliarResistance,chooseTalisman,playerPosition:readPlayerPosition(),chooseLegendary:info=>UI.choose({...info,target:read().actors[info.targetId]})});
    commit(result);
    if(result.lastSpell.delayed){notice('Ralentizar ('+result.lastSpell.delayed.roll+' en el d20): requiere la acción de tu siguiente turno.');return;}
    notice(adjudicate?'Lanzamiento registrado. El DM aplica el efecto de mesa.':T.spellDone);
   }
   const castButton=button(T.cast,()=>{
    const spell=D.spells[selectGrant()?.id];
    if(spell?.area_selection&&pickSpellArea){pickSpellArea({spellId:spell.id,actorId:'player',multiArea:true,pointCount:Number(areaCount.value),slotLevel:castProfile().slotLevel,metamagic:metaPick.value||undefined,sparePlants:spell.spare_plants?sparePlants.checked:undefined},castSpell);}
    else if(spell?.spell_orbs&&!spell.spell_orbs.ranged&&Number(orbCastCount.value)>0&&pickSpellArea){pickSpellArea({spellId:spell.id,actorId:'player',orbMode:'create',slotLevel:castProfile().slotLevel,pointCount:Number(orbCastCount.value),now:readMinute()},castSpell);}
    else if((spell?.area_of_effect||spell?.spell_weapon)&&pickSpellArea){
     pickSpellArea({spellId:spell.id,actorId:'player',...(spell.spell_weapon?{weaponMode:'create'}:{}),metamagic:metaPick.value||undefined},castSpell);
    }else castSpell();
   });
   const targetField=field(root.FH_DND_TEXT?.selectTarget||T.confirm,targets);
   for(const option of targets.options){const input=el('input');input.type='number';input.min='0';input.step='1';input.value='0';const label=field(option.textContent+' · '+ST.shots,input);shotRows.push({id:option.value,input,label});input.oninput=updateRemaining;shotBox.append(label);}
   shotBox.append(button(ST.cancel,()=>{for(const row of shotRows)row.input.value='0';updateRemaining();}));
   function refreshTargets(){
    const g=selectGrant(),spell=D.spells[g.id];
    targetField.hidden=!!spell.spell_weapon||!!spell.spell_orbs||castProfile()?.projectiles.individual===true||!!spellWorld&&!!spell.area_of_effect&&metaPick.value!=='heightened';
    if(spellWorld&&!spell.area_of_effect&&!spell.spell_weapon&&!spell.spell_orbs){
     for(const option of targets.options){
      try{root.FHDndSpellSpatial.resolve(read(),{spellId:g.id,actorId:'player',slotLevel:castProfile()?.slotLevel,metamagic:metaPick.value||null,targets:[option.value]},spellWorld,M.spellReach(state.player,g.id,metaPick.value||null));
       const actor=option.value==='player'?state.player:state.actors[option.value];option.disabled=!!spell.heal_at_slot_level&&['undead','construct'].includes(actor?.creatureType);
      }catch{option.disabled=true;}
     }
     if(targets.selectedOptions[0]?.disabled)targets.value=[...targets.options].find(option=>!option.disabled)?.value||'';
     if(!targets.value)castButton.disabled=true;
    }
   }
   metaPick.addEventListener('change',()=>{
    const g=selectGrant();castButton.disabled=M.initiate(g)&&!M.initiateMethods(read().player,g).length&&!isPending();refreshTargets();
   });
   const sync=()=>{
    const g=selectGrant(),spell=D.spells[g.id],isInitiate=M.initiate(g),focus=M.artisanFocus(state.player,g);
    whipNote.hidden=g.id!=='thorn-whip';const choices=spell.on_impact?.find(e=>e.choices)?.choices||[];restoration.hidden=!choices.length;restoration.replaceChildren(...select([['',ST.chooseEffect],...choices.map(id=>[id,ST.effectChoices[id]])]).children);
    slot.min=String(spell.level);slot.max=spell.level===0?'0':'9';slot.value=spell.level;ammoCount.value='';willing.checked=false;areaCount.value=String(spell.area_selection?.max??1);areaCountField.hidden=!spell.area_selection||spell.area_selection.min===spell.area_selection.max;areaCount.replaceChildren(...select(Array.from({length:spell.area_selection?(spell.area_selection.max-spell.area_selection.min+1):1},(_,i)=>[String((spell.area_selection?.min??1)+i),String((spell.area_selection?.min??1)+i)])).children);areaCount.value=String(spell.area_selection?.max??1);sparePlants.checked=false;sparePlantsField.hidden=!spell.spare_plants;orbCastCount.value='0';orbCastField.hidden=!spell.spell_orbs||spell.spell_orbs.ranged;aura.checked=false;focusBox.checked=false;pactBox.checked=false;innate.checked=false;ritual.checked=false;
    const modes=M.initiateMethods(state.player,g),bars=[[modeLine,!isInitiate],[modeHelp,!isInitiate],[slotField,isInitiate],
     [innateField,isInitiate||g.ritualOnly],[ritualField,isInitiate||g.ritualOnly],[focusLine,!focus],[focusName,!focus],[pactLine,!M.pactFocus(state.player,g,spell)],
     [auraField,!phlegethos||!(spell.damage||spell.spell_orbs?.action.damage||[]).some(d=>d.type==='fire')]];
    for(const [node,hidden]of bars){node.hidden=hidden;node.style.display=hidden?'none':'';}
    const replacement=select(modes.map(m=>[m.id,m.id==='cantrip'?'Truco, sin gasto':m.id==='free'?'Uso gratuito de la dote (1 disponible)':
     'Espacio de nivel '+m.level+' ('+m.remaining+' disponibles)']));
    casting.replaceChildren(...replacement.children);casting.value=modes[0]?.id||'';casting.disabled=!modes.length;
    const finishing=isPending(),meta=M.metamagicOptions(state.player,g.id,finishing?pending.level:Number(slot.value));
    metaLine.hidden=metaTip.hidden=!meta.length;
    const metaNames=root.FH_DND_FEAT_TEXT?.metamagics||{},previousMeta=finishing?pending.metamagic??'':'';
    metaPick.replaceChildren(...select([['','Sin metamagia'],...meta.map(o=>[o.id,(metaNames[o.id]||o.id)+' · '+o.cost+' '+(o.cost===1?'punto':'puntos')+' ('+o.remaining+' disponibles)'])]).children);
    for(const opt of metaPick.options){
     const o=meta.find(x=>x.id===opt.value);
     opt.disabled=!!o&&o.remaining<o.cost&&(!finishing||previousMeta!==o.id);
    }
    metaPick.value=previousMeta;metaPick.onchange();if(previousMeta==='transmuted'){metaFrom.value=pending.from;metaFrom.onchange();metaTo.value=pending.to;}
    if(finishing){slot.value=pending.level;innate.checked=pending.innate;slot.disabled=true;innate.disabled=true;}
    else {slot.disabled=false;innate.disabled=false;}
    castButton.textContent=finishing?'Completar conjuro retrasado':T.cast;
    castButton.disabled=isInitiate&&!modes.length&&!finishing;
    refreshTargets();
    delayN.textContent=pending?.kind==='spell'&&grants.some(s=>s.id===pending.spellId&&s.origin===pending.origin)?
     'Ralentizar: '+(CT.spellNames[pending.spellId]||pending.spellId)+' requiere la acción de tu siguiente turno. Elige el blanco al completar.':'';
    if(finishing)modeHelp.textContent='El espacio o uso ya fue gastado; sólo falta completar el conjuro.';

    if(!finishing)modeHelp.textContent=modes.length?(M.automatic(g.id)||g.id==='thorn-whip'?'':'El DM aplica en mesa los efectos no automatizados.'):
     'Sin lanzamiento disponible. El uso gratuito vuelve con un descanso largo. Iniciado en la magia sólo usa espacios de la clase elegida y sigue las reglas de preparación de esa clase.';
    showExtra();
    focusName.textContent=focus?'Foco de INT: '+(root.FH_DND_BACKGROUND_TEXT?.toolNames?.[focus]||focus)+'. Elige esta opción sólo si puedes empuñar el útil. No sustituye materiales con coste ni consumibles.':'';
   };spells.onchange=sync;if(completing&&grants.some(g=>g.origin===pending.origin&&g.id===pending.spellId))spells.value=pending.origin+'|'+pending.spellId;sync();
   magic.append(delayN,field(T.spell,spells),areaCountField,sparePlantsField,orbCastField,targetField,extraVeil,shotBox,profileInfo,slotField,modeLine,modeHelp,
    restoration,whipNote,rangeInfo,metaLine,metaExtraLine,metaTip,metaFromLine,metaToLine,auraField,...(dm?[field(X.acceptSpell,acceptSpell),field(X.sunlight,sunlight)]:[]),
    weaponField,ammoField,willingField,field(T.components,components),focusName,focusLine,pactLine,field('El material o foco ya está en la mano (o en el escudo)',materialHand),
    field(T.costly,costly),field(T.confirm,confirm),innateField,ritualField,castButton);
   if(dm){const manual=el('details');manual.append(el('summary',T.manual));const damage=el('input'),healing=el('input');for(const n of [damage,healing]){n.type='number';n.min='0';n.max='100000';n.value='0';}const dtype=select(Object.entries(X.damageTypes)),condition=select([['',T.conditions],...Object.entries(T.conditionNames)]);manual.append(field(T.damage,damage),field(T.heal,healing),dtype,condition,button(T.cast,()=>{const [origin,spellId]=spells.value.split('|'),s=read();commit(M.cast(s,{id:'cast-'+root.crypto.randomUUID(),revision:s.revision,actorId:'player',origin,spellId,now:readMinute(),...(spellId==='lesser-restoration'&&restoration.value?{restore:restoration.value}:{}),slotLevel:Number(slot.value),targets:[targets.value],innate:innate.checked,ritual:ritual.checked,components:{verbal:components.checked,somatic:components.checked,material:components.checked,materialHand:materialHand.checked,costlyMaterial:costly.checked,consumedMaterial:costly.checked},targetConfirmed:confirm.checked,traitDecisions:{[targets.value]:{acceptSpell:acceptSpell.checked}},environment:{sunlight:sunlight.checked},manual:true,outcomes:[{targetId:targets.value,damage:Number(damage.value),healing:Number(healing.value),type:dtype.value,...(condition.value?{conditions:[condition.value]}:{})}]},{dm:true}));notice(T.spellDone);}));damageUI?.selected(dtype,undefined,X.damageTypes);magic.append(manual);}damageUI?.selected(spells,value=>(D.spells[value.split('|')[1]]?.damage||[]).map(item=>({type:item.type,magical:item.magical===true})),X.damageTypes);box.append(magic);
  }render();const unmount=()=>{closed=true;box.remove();};unmount.refresh=()=>{if(!closed)render();};return unmount;
 }
 root.FHDndEncounterUI=Object.freeze({mount});
})(globalThis);
