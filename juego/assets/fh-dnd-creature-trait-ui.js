/* DM trait decisions and turn controls. Rendering contains no duplicate rules. */
(function(root){'use strict';
 function view({host,actor,document:doc=host.ownerDocument}){
  const T=root.FHDndCreatureTraits,X=root.FH_DND_CREATURE_TRAIT_TEXT,C=root.FH_DND_CONTENT_TEXT,R=root.FH_DND_RACE_TEXT;if(!T||!X)return;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const entries=T.entries(actor);if(!entries.length)return;const section=el('details');section.append(el('summary',X.title+' · '+entries.length));
  for(const t of entries){const row=el('section'),mode=T.status(t.id);row.append(el('strong',X.names[t.id]),el('small',X[mode]),el('p',X.copy[t.id]||X.manualHelp));if(t.rule?.hp)row.append(el('p',X.regeneration(t.rule.hp,t.rule.minimumHp,t.rule.blockedBy.map(id=>X.damageTypes[id]||X.holyWater))));if(t.rule?.threshold)row.append(el('p',X.threshold(t.rule.threshold)));if(t.usage)row.append(el('p',X.remaining+': '+T.remaining(actor,t.id)));
   if(t.spellcasting){const s=t.spellcasting;row.append(el('p',X.dc+' '+s.dc));for(const spell of s.spells)row.append(el('p',(C?.spellNames[spell.id]||X.spellReference)+' · '+X.level+' '+spell.level+(spell.usage?.times?' · '+X.perDay(spell.usage.times):'')));}
   section.append(row);
  }host.append(section);
 }
 function choose(info){const X=root.FH_DND_CREATURE_TRAIT_TEXT,B=root.FH_DND_BESTIARY_TEXT;return root.confirm(X.legendaryPrompt(B.names[info.target?.bestiaryId]||B.names[info.bestiaryId]||X.title,info.total,info.dc,info.remaining));}
 function turns({host,read,commit,document:doc=host.ownerDocument}){
  const X=root.FH_DND_CREATURE_TRAIT_TEXT,B=root.FH_DND_BESTIARY_TEXT,K=root.FHDndBestiary,state=read();if(!Object.keys(state.actors).length&&state.player.classId==='unassigned')return;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;},field=(label,input)=>{const n=el('label');input.setAttribute('aria-label',label);n.append(el('span',label),input);return n;},section=el('section');section.className='dnd-creature-turns';section.append(el('h3',X.turns));const t=state.creatureTurns,id=t?.order[t.at]||Object.keys(state.actors)[0]||'player';section.append(el('p',X.round+' '+(t?.round||1)+' · '+(id==='player'?B.self:B.names[state.actors[id]?.bestiaryId])));
  const sunlight=el('input'),water=el('input');sunlight.type=water.type='checkbox';section.append(field(X.sunlight,sunlight),field(X.runningWater,water));
  const button=el('button',t?.active?X.endTurn:X.startTurn);button.type='button';button.onclick=()=>{try{const s=read();commit(K.turn(s,{id:'turn-'+root.crypto.randomUUID(),revision:s.revision,phase:s.creatureTurns?.active?'end':'start',environment:{sunlight:sunlight.checked,runningWater:water.checked}}));}catch{host.dispatchEvent(new CustomEvent('dnd-trait-error',{bubbles:true}));}};section.append(button);host.append(section);
 }
 function controls({host,id,read,commit,notice,document:doc=host.ownerDocument}){
  const T=root.FHDndCreatureTraits,X=root.FH_DND_CREATURE_TRAIT_TEXT,K=root.FHDndBestiary,actor=read().actors[id];view({host,actor,document:doc});
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;},field=(label,input)=>{const n=el('label');input.setAttribute('aria-label',label);n.append(el('span',label),input);return n;},button=(label,run)=>{const b=el('button',label);b.type='button';b.onclick=()=>{try{run();}catch{notice(X.error);}};return b;};
  const section=el('details');section.append(el('summary',X.savingThrow));const ability=el('select');for(const id of ['str','dex','con','int','wis','cha']){const o=el('option',root.FH_DND_TEXT?.saveName?.(id)||id.toUpperCase());o.value=id;ability.append(o);}const dc=el('input');dc.type='number';dc.min='1';dc.max='100';dc.value='12';const magical=el('input'),sun=el('input');magical.type=sun.type='checkbox';section.append(field(X.ability,ability),field(X.dc,dc),field(X.magical,magical),field(X.sunlight,sun),button(X.rollSave,()=>{const s=read(),n=K.save(s,{id:'save-'+root.crypto.randomUUID(),revision:s.revision,actorId:id,ability:ability.value,dc:Number(dc.value),magical:magical.checked,sunlight:sun.checked},{chooseLegendary:info=>choose({...info,bestiaryId:actor.bestiaryId})});commit(n);notice((n.lastCreatureSave.success?X.success:X.failure)+' · '+n.lastCreatureSave.roll+(n.lastCreatureSave.legendaryUsed?' · '+X.names['legendary-resistance']:''));}));host.append(section);
  if(T.entries(actor).some(t=>t.usage)){const rests=el('details');rests.append(el('summary',X.remaining),el('p',X.restHelp));for(const [kind,label]of [['short-rest',X.shortRest],['long-rest',X.longRest],['new-day',X.newDay]])rests.append(button(label,()=>commit(K.recover(read(),id,kind))));host.append(rests);}
 }
 root.FHDndCreatureTraitUI=Object.freeze({view,turns,controls,choose});
})(globalThis);
