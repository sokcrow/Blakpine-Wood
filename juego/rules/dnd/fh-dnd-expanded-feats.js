/* Dotes adicionales: reglas 2014, sin DOM ni dependencias circulares de combate. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndExpandedFeats=api;})(globalThis,function(){
 'use strict';
 const copy=v=>JSON.parse(JSON.stringify(v)),mental=['int','wis','cha'],all=['str','dex','con',...mental];
 const f=(source,extra={})=>({source,pdfPage:null,expanded:true,...extra});
 const catalog={
  'gift-of-the-chromatic-dragon':f('fizban'),
  'gift-of-the-gem-dragon':f('fizban',{abilities:mental}),
  'gift-of-the-metallic-dragon':f('fizban',{castingAbility:true}),
  'aberrant-dragonmark':f('eberron',{abilities:['con']}),
  'revenant-blade':f('eberron',{races:['elf'],abilities:['str','dex']}),
  'strixhaven-initiate':f('strixhaven',{castingAbility:true}),
  'strixhaven-mascot':f('strixhaven',{minLevel:4,prior:'strixhaven-initiate'}),
  'divinely-favored':f('dragonlance',{minLevel:4,campaign:'dragonlance',castingAbility:true}),
  'initiate-of-high-sorcery':f('dragonlance',{campaign:'dragonlance',castingAbility:true}),
  'adept-of-the-black-robes':f('dragonlance',{minLevel:4,prior:'initiate-of-high-sorcery',moon:'nuitari'}),
  'adept-of-the-red-robes':f('dragonlance',{minLevel:4,prior:'initiate-of-high-sorcery',moon:'lunitari'}),
  'adept-of-the-white-robes':f('dragonlance',{minLevel:4,prior:'initiate-of-high-sorcery',moon:'solinari'}),
  'squire-of-solamnia':f('dragonlance',{campaign:'dragonlance'}),
  'knight-of-the-crown':f('dragonlance',{minLevel:4,prior:'squire-of-solamnia',abilities:['str','dex','con']}),
  'knight-of-the-rose':f('dragonlance',{minLevel:4,prior:'squire-of-solamnia',abilities:['con','wis','cha']}),
  'knight-of-the-sword':f('dragonlance',{minLevel:4,prior:'squire-of-solamnia',abilities:mental}),
  'strike-of-the-giants':f('bigby'),
  'ember-of-the-fire-giant':f('bigby',{minLevel:4,prior:'strike-of-the-giants',strike:'fire',abilities:['str','con','wis'],resistances:['fire']}),
  'fury-of-the-frost-giant':f('bigby',{minLevel:4,prior:'strike-of-the-giants',strike:'frost',abilities:['str','con','wis'],resistances:['cold']}),
  'guile-of-the-cloud-giant':f('bigby',{minLevel:4,prior:'strike-of-the-giants',strike:'cloud',abilities:['str','con','cha']}),
  'keenness-of-the-stone-giant':f('bigby',{minLevel:4,prior:'strike-of-the-giants',strike:'stone',abilities:['str','con','wis']}),
  'soul-of-the-storm-giant':f('bigby',{minLevel:4,prior:'strike-of-the-giants',strike:'storm',abilities:['str','wis','cha']}),
  'vigor-of-the-hill-giant':f('bigby',{minLevel:4,prior:'strike-of-the-giants',strike:'hill',abilities:['str','con','wis']}),
  'rune-shaper':f('bigby',{castingAbility:true}),
  'scion-of-the-outer-planes':f('planescape',{campaign:'planescape',castingAbility:true}),
  'agent-of-order':f('planescape',{minLevel:4,prior:'scion-of-the-outer-planes',plane:'lawful',abilities:all}),
  'baleful-scion':f('planescape',{minLevel:4,prior:'scion-of-the-outer-planes',plane:'evil',abilities:all}),
  'cohort-of-chaos':f('planescape',{minLevel:4,prior:'scion-of-the-outer-planes',plane:'chaotic',abilities:all}),
  'outlands-envoy':f('planescape',{minLevel:4,prior:'scion-of-the-outer-planes',plane:'outlands',abilities:all}),
  'planar-wanderer':f('planescape',{minLevel:4,prior:'scion-of-the-outer-planes'}),
  'righteous-heritor':f('planescape',{minLevel:4,prior:'scion-of-the-outer-planes',plane:'good',abilities:all}),
  cartomancer:f('many-things',{minLevel:4,requires:'spellcasting'}),
  'svirfneblin-magic':f('elemental-evil',{races:['gnome'],subraces:['deep'],ability:'int'})
 };
 const colleges={
  lorehold:{cantrips:['light','sacred-flame','thaumaturgy'],classes:['cleric','wizard'],mascot:'spirit-statue-mascot'},
  prismari:{cantrips:['fire-bolt','prestidigitation','ray-of-frost'],classes:['bard','sorcerer'],mascot:'art-elemental-mascot'},
  quandrix:{cantrips:['druidcraft','guidance','mage-hand'],classes:['druid','wizard'],mascot:'fractal-mascot'},
  silverquill:{cantrips:['sacred-flame','thaumaturgy','vicious-mockery'],classes:['bard','cleric'],mascot:'inkling-mascot'},
  witherbloom:{cantrips:['chill-touch','druidcraft','spare-the-dying'],classes:['druid','wizard'],mascot:'pest-mascot'}
 };
 const moons={nuitari:['dissonant-whispers','false-life','hex','ray-of-sickness'],lunitari:['color-spray','disguise-self','feather-fall','longstrider'],solinari:['comprehend-languages','detect-evil-and-good','protection-from-evil-and-good','shield']};
 const runes={cloud:'fog-cloud',death:'inflict-wounds',dragon:'chromatic-orb',enemy:'disguise-self',fire:'burning-hands',friend:'speak-with-animals',frost:'armor-of-agathys',hill:'goodberry',journey:'longstrider',king:'command',mountain:'entangle',stone:'sanctuary',storm:'thunderwave'};
 const planes={chaotic:{type:'poison',cantrip:'minor-illusion'},evil:{type:'necrotic',cantrip:'chill-touch'},good:{type:'radiant',cantrip:'sacred-flame'},lawful:{type:'force',cantrip:'guidance'},outlands:{type:'psychic',cantrip:'mage-hand'}};
 const strikes=['cloud','fire','frost','hill','stone','storm'];
 const get=(p,id)=>p?.features?.feats?.find(f=>f.id===id),prior=(ctx,id)=>ctx.priorFeats?.find(f=>f.id===id);
 const fail=(code='DND_FEAT_CHOICES')=>{throw Error(code);};
 const casting=ctx=>ctx.hasSpellcasting===true||['bard','cleric','druid','sorcerer','warlock','wizard','artificer'].includes(ctx.classId)||['paladin','ranger'].includes(ctx.classId)&&ctx.level>=2;
 function eligible(id,ctx,martial=false){
  const d=catalog[id];if(!d)return true;
  if(d.minLevel&&(ctx.level||1)<d.minLevel||d.campaign&&ctx.campaign!==d.campaign)return false;
  const prev=d.prior&&prior(ctx,d.prior);
  if(d.prior&&!prev||d.moon&&prev.choices?.moon!==d.moon||d.strike&&prev.choices?.strike!==d.strike||d.plane&&prev.choices?.plane!==d.plane)return false;
  if(id==='initiate-of-high-sorcery'&&!['sorcerer','wizard'].includes(ctx.classId)&&ctx.backgroundId!=='mage-of-high-sorcery')return false;
  if(id==='squire-of-solamnia'&&!['fighter','paladin'].includes(ctx.classId)&&ctx.backgroundId!=='knight-of-solamnia')return false;
  if(id==='strike-of-the-giants'&&!martial&&ctx.backgroundId!=='giant-foundling')return false;
  if(id==='cartomancer'&&!(casting(ctx)&&ctx.classId!=='warlock'))return false;
  if(id==='rune-shaper'&&!(casting(ctx)&&ctx.classId!=='warlock')&&ctx.backgroundId!=='rune-carver')return false;
  if(id==='aberrant-dragonmark'&&(/mark-of-|dragonmark/.test(ctx.race?.subraceId||'')||ctx.dragonmark||ctx.race?.dragonmark||ctx.race?.traits?.some(t=>/dragonmark|mark-of-/.test(t))))return false;
  return true;
 }
 function spellOptions(id,c,spells){
  const values=Object.values(spells),level=(n,classes,schools)=>values.filter(s=>s.level===n&&(!classes||s.classes?.some(k=>classes.includes(k)))&&(!schools||schools.includes(s.school))).map(s=>s.id);
  if(id==='aberrant-dragonmark')return {cantrips:level(0,['sorcerer']),spells:level(1,['sorcerer'])};
  if(id==='strixhaven-initiate'){const a=colleges[c.college];return {cantrips:a?.cantrips||[],spells:a?level(1,a.classes):[]};}
  if(id==='initiate-of-high-sorcery')return {cantrips:level(0,['wizard']),spells:moons[c.moon]||[]};
  if(id==='divinely-favored')return {cantrips:level(0,['cleric']),spells:level(1,[{good:'cleric',neutral:'druid',evil:'warlock'}[c.alignment]])};
  const schools={'adept-of-the-black-robes':['enchantment','necromancy'],'adept-of-the-red-robes':['illusion','transmutation'],'adept-of-the-white-robes':['abjuration','divination']}[id];
  return schools?{cantrips:[],spells:level(2,null,schools)}:{cantrips:[],spells:[]};
 }
 function resolve(out,selection,ctx,spells){
  const id=selection.id,d=catalog[id];if(!d)return out;
  const c=selection.choices||{},select=(v,options)=>options.includes(v)?v:fail();
  const multi=(v,options,n)=>Array.isArray(v)&&v.length===n&&new Set(v).size===n&&v.every(x=>options.includes(x))?v:fail();
  let ability=d.ability||c.castingAbility;
  if(d.castingAbility)ability=select(c.castingAbility,mental);
  if(d.prior&&['initiate-of-high-sorcery','scion-of-the-outer-planes'].includes(d.prior))ability=prior(ctx,d.prior).castingAbility;
  const add=(spellId,uses=1,extra={})=>{const s=spells[spellId];if(!s)fail();out.spells.push({id:spellId,spellLevel:s.level,ability,uses:s.level?uses:null,recovery:s.level&&uses?'long-rest':null,slotCasting:true,resolution:'mixed',...extra});};
  if(id==='gift-of-the-metallic-dragon')add('cure-wounds');
  if(id==='aberrant-dragonmark'){ability='con';const opts=spellOptions(id,c,spells);add(select(c.cantrip,opts.cantrips),null,{slotCasting:false});add(select(c.spell,opts.spells),1,{recovery:'short-or-long-rest',slotCasting:false});}
  if(id==='strixhaven-initiate'){select(c.college,Object.keys(colleges));const opts=spellOptions(id,c,spells);for(const x of multi(c.cantrips,opts.cantrips,2))add(x);add(select(c.spell,opts.spells));}
  if(id==='strixhaven-mascot'){out.college=prior(ctx,'strixhaven-initiate').choices.college;ability=prior(ctx,'strixhaven-initiate').castingAbility;add('find-familiar',null,{ritualOnly:true,slotCasting:false});}
  if(id==='initiate-of-high-sorcery'){select(c.moon,Object.keys(moons));const opts=spellOptions(id,c,spells);add(select(c.cantrip,opts.cantrips));for(const x of multi(c.spells,opts.spells,2))add(x);}
  if(id==='divinely-favored'){select(c.alignment,['good','neutral','evil']);const opts=spellOptions(id,c,spells);add(select(c.cantrip,opts.cantrips));add(select(c.spell,opts.spells));add('augury');}
  if(id.startsWith('adept-of-the-'))add(select(c.spell,spellOptions(id,c,spells).spells));
  if(id==='scion-of-the-outer-planes'){const p=planes[select(c.plane,Object.keys(planes))];out.resistances=[p.type];add(p.cantrip,null,{ignoreMaterial:true});}
  if(id==='outlands-envoy'){add('misty-step');add('tongues',1,{ignoreMaterial:true});}
  if(id==='strike-of-the-giants'){select(c.strike,strikes);out.saveAbility=select(c.saveAbility,['str','con']);}
  if(id==='rune-shaper'){const n=Math.floor((Math.ceil((ctx.level||1)/4)+1)/2);out.runes=multi(c.runes,Object.keys(runes),n);add('comprehend-languages');}
  if(id==='cartomancer'){ability={wizard:'int',artificer:'int',cleric:'wis',druid:'wis',ranger:'wis',paladin:'cha',bard:'cha',sorcerer:'cha',warlock:'cha'}[ctx.classId]||c.castingAbility;add('prestidigitation');}
  if(id==='svirfneblin-magic'){add('nondetection',null,{slotCasting:false,ignoreMaterial:true,selfOnly:true});for(const x of ['blindness-deafness','blur','disguise-self'])add(x,1,{slotCasting:false});}
  if(ability)out.castingAbility=ability;
  return out;
 }
 function resources(p){
  const pb=Math.ceil(p.level/4)+1,out=[],add=(id,suffix,uses=pb,recovery='long-rest')=>out.push({key:'feat:'+id+':'+suffix,id,uses,recovery});
  for(const d of p.features?.feats||[]){
   const id=d.id;if(!catalog[id])continue;
   if(id==='gift-of-the-chromatic-dragon'){add(id,'infusion',1);add(id,'resistance');}
   if(['gift-of-the-gem-dragon','gift-of-the-metallic-dragon','squire-of-solamnia','knight-of-the-crown','knight-of-the-rose','knight-of-the-sword','strike-of-the-giants','ember-of-the-fire-giant','fury-of-the-frost-giant','guile-of-the-cloud-giant','keenness-of-the-stone-giant','soul-of-the-storm-giant','agent-of-order','baleful-scion','righteous-heritor','adept-of-the-red-robes'].includes(id))add(id,'power');
   if(id==='strixhaven-mascot')add(id,'swap',1);
   if(id==='planar-wanderer')add(id,'sense',1);
   if(id==='rune-shaper')for(const rune of d.runes||[])add(id,rune,1);
  }
  return out;
 }
 const mascots={"art-elemental-mascot":{"id":"art-elemental-mascot","size":"small","type":"elemental","hp":18,"armorClass":11,"abilities":{"str":6,"dex":13,"con":12,"int":8,"wis":11,"cha":15},"speedFt":30,"actions":[{"id":"action-0","originalName":"Joyful Flare","name":"Llamarada alegre","attack_bonus":3,"rangeFt":5,"damage":[{"type":"fire","dice":"2d4+1"}],"ranged":false},{"id":"action-1","originalName":"Melancholic Bolt","name":"Rayo melancólico","attack_bonus":3,"rangeFt":30,"damage":[{"type":"cold","dice":"2d4+1"}],"ranged":true}],"immunities":["poison"],"resistances":["cold","fire"],"conditionImmunities":["poisoned"]},"fractal-mascot":{"id":"fractal-mascot","size":"small","type":"construct","hp":27,"armorClass":12,"abilities":{"str":12,"dex":14,"con":13,"int":7,"wis":10,"cha":5},"speedFt":30,"actions":[{"id":"action-0","originalName":"Quantum Strike","name":"Golpe cuántico","attack_bonus":3,"rangeFt":5,"damage":[{"type":"force","dice":"1d4+1"}],"ranged":false}],"immunities":["poison"],"resistances":[],"conditionImmunities":["poisoned"]},"inkling-mascot":{"id":"inkling-mascot","size":"tiny","type":"ooze","hp":18,"armorClass":13,"abilities":{"str":10,"dex":16,"con":14,"int":6,"wis":7,"cha":11},"speedFt":10,"actions":[{"id":"action-0","originalName":"Blot","name":"Mancha","attack_bonus":5,"rangeFt":5,"damage":[{"type":"psychic","dice":"1d4+3"}],"ranged":false}],"immunities":["psychic"],"resistances":[],"conditionImmunities":["blinded","charmed","deafened","exhaustion","prone"]},"pest-mascot":{"id":"pest-mascot","size":"tiny","type":"monstrosity","hp":22,"armorClass":13,"abilities":{"str":11,"dex":14,"con":17,"int":5,"wis":13,"cha":4},"speedFt":30,"actions":[{"id":"action-0","originalName":"Bite","name":"Mordisco","attack_bonus":4,"rangeFt":5,"damage":[{"type":"piercing","dice":"1d4+2"}],"ranged":false}],"immunities":[],"resistances":[],"conditionImmunities":[]},"spirit-statue-mascot":{"id":"spirit-statue-mascot","size":"medium","type":"construct","hp":26,"armorClass":14,"abilities":{"str":14,"dex":9,"con":15,"int":12,"wis":13,"cha":8},"speedFt":30,"actions":[{"id":"action-0","originalName":"Slam","name":"Golpe","attack_bonus":4,"rangeFt":5,"damage":[{"type":"bludgeoning","dice":"1d6+2"}],"ranged":false}],"immunities":[],"resistances":[],"conditionImmunities":[]}};
 function services(){const node=typeof module==='object'&&module.exports;return {B:node?require('./fh-dnd-combat.js'):globalThis.FHDndCombat,C:node?require('./fh-dnd-capacities.js'):globalThis.FHDndCapacities,R:node?require('./fh-dnd-rules.js'):globalThis.FHDndRules,D:node?require('./fh-dnd-content-2014.js'):globalThis.FHDndContent2014,E:node?require('./fh-dnd-bestiary.js'):globalThis.FHDndBestiary,M:node?require('./fh-dnd-spell-actions.js'):globalThis.FHDndSpellActions,T:node?require('./fh-dnd-creature-traits.js'):globalThis.FHDndCreatureTraits,S:node?require('./fh-dnd-sheet.js'):globalThis.FHDndSheet};}
 const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Number.isInteger(p.floor);
 const distance=(a,b)=>point(a)&&point(b)&&a.floor===b.floor?Math.hypot(a.x-b.x,a.z-b.z)/.3048:Infinity;
 const actor=(s,id)=>id==='player'?s.player:s.actors[id];
 const active=p=>p?.hp>0&&!p.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c));
 const featKey=(id,suffix='power')=>'feat:'+id+':'+suffix;
 function balance(p,id,suffix='power'){return services().C.balances(p).find(r=>r.key===featKey(id,suffix))?.remaining||0;}
 function spend(p,id,suffix='power'){p.features=services().C.spend(p,featKey(id,suffix)).features;}
 const turnToken=(s,now)=>s.creatureTurns?String(s.creatureTurns.startedAtRevision??0)+':'+s.creatureTurns.round+':'+s.creatureTurns.at:'time:'+Math.floor((now||0)*10);
 function once(s,id,now){return s.player.expandedFeats?.used?.[id]!==turnToken(s,now);}
 function used(s,id,now){s.player.expandedFeats??={};s.player.expandedFeats.used={...s.player.expandedFeats.used,[id]:turnToken(s,now)};}
 function transaction(s){if(!services().B.validState(s)||!active(s.player))fail('DND_FEAT_UNAVAILABLE');const n=copy(s);delete n.lastExpandedFeat;n.revision++;return n;}
 function action(s,kind='action'){
  const t=s.creatureTurns;if(!active(s.player))fail('DND_FEAT_UNAVAILABLE');if(!t)return;
  const {B}=services();if(kind==='reaction'){if(!B.reactionAvailable(s,'player'))fail('DND_REACTION_UNAVAILABLE');B.markReaction(s,'player');return;}
  if(!t.active||t.order[t.at]!=='player'||t.surprised?.includes('player'))fail('DND_TURN_INVALID');
  if(kind==='bonus'){if(!B.bonusActionAvailable(s,'player'))fail('DND_BONUS_ACTION_UNAVAILABLE');t.bonusActionsUsed=[...(t.bonusActionsUsed||[]),'player'];return;}
  if(kind==='attack'){
   const count=Math.max(1,s.player.features?.class?.extraAttack||1),used=t.martialAttacks||0;
   if(t.actionsUsed?.includes('player')&&(!t.playerAttacked||used>=count))fail('DND_ACTION_UNAVAILABLE');
   if(!t.actionsUsed?.includes('player'))t.actionsUsed=[...(t.actionsUsed||[]),'player'];t.playerAttacked=true;t.martialAttacks=used+1;return;
  }
  if(t.actionsUsed?.includes('player')||B.hasWarlockEffect(s.player,'slow')&&t.bonusActionsUsed?.includes('player'))fail('DND_ACTION_UNAVAILABLE');
  t.actionsUsed=[...(t.actionsUsed||[]),'player'];
 }
 function dc(p,id){const {R}=services(),f=get(p,id),parent=catalog[id]?.prior;const ability=f?.saveAbility||(parent==='scion-of-the-outer-planes'?f?.castingAbility:f?.choices?.ability)||f?.castingAbility||get(p,parent)?.castingAbility;return 8+R.proficiency(p.level)+R.modifier(p.abilities[ability]||10);}
 function effect(s,id,key,data,until='start',now=0){
  const a=actor(s,id),t=s.creatureTurns,targetBoundary=until.startsWith('target-'),owner=targetBoundary?id:'player',at=t?.order.indexOf(owner)??0;
  if(targetBoundary)until=until.slice(7);
  a.expandedEffects??={};a.expandedEffects[key]={owner,...data,expires:now+.2,until,round:t?t.round+(until==='start'?(at<=t.at?1:0):(at<=t.at?1:0)):null};
  if(data.condition&&!a.conditionImmunities?.includes(data.condition)){a.expandedEffects[key].ownsCondition=!a.conditions?.includes(data.condition);a.conditions=[...new Set([...(a.conditions||[]),data.condition])];}
 }
 function removeEffect(a,key){const e=a.expandedEffects?.[key];if(!e)return;if(e.ownsCondition&&!Object.entries(a.expandedEffects).some(([k,x])=>k!==key&&x.condition===e.condition))a.conditions=(a.conditions||[]).filter(c=>c!==e.condition);delete a.expandedEffects[key];}
 function expire(s,{now,phase,id}={}){
  let changed=false;const t=s.creatureTurns;
  for(const a of [s.player,...Object.values(s.actors)]){
   for(const [key,e]of Object.entries(a.expandedEffects||{}))if((Number.isFinite(e.endsMinute)&&Number.isFinite(now)&&now>=e.endsMinute)||(!t&&Number.isFinite(now)&&now>=e.expires)||(phase&&id===e.owner&&e.until===phase&&t?.round>=e.round)||!active(s.player)&&['storm-aura','chaos'].includes(key)){removeEffect(a,key);changed=true;}
   if(a.expandedFeats?.infusion&&now>=a.expandedFeats.infusion.expires){delete a.expandedFeats.infusion;changed=true;}
   if(a.expandedFeats?.card&&now>=a.expandedFeats.card.expires){delete a.expandedFeats.card;changed=true;}
   if(!t&&a.expandedFeats?.chaos&&now>=a.expandedFeats.chaos.expires){delete a.expandedFeats.chaos;changed=true;}
  }
  return changed;
 }
 function packet(s,id,amount,type,options={}){const {B}=services(),a=actor(s,id),r=B.resolveTurnDamage(s,id,[{type,amount}],{magical:true,sourceActor:s.player,...options});B.copyDamageResult(a,r);return r.damage;}
 function temporary(a,value,replace=false){if(!a.temporaryHp||replace)a.temporaryHp=Math.max(0,value);}
 function moveAway(s,id,feet,env){
  const from=env.position(id),origin=env.position('player'),a=actor(s,id),len=distance(from,origin);if(!Number.isFinite(len)||len===0)return 0;
  for(let ft=feet;ft>=5;ft-=5){const to={floor:from.floor,x:from.x+(from.x-origin.x)*ft/len,z:from.z+(from.z-origin.z)*ft/len};if(env.canOccupy(to,id)&&env.canTraverse(from,to,id)){a.mapParticipant.position=to;onMove(s,id,from,to,env);return ft;}}
  return 0;
 }
 function prepare(s,id,options={}){
  if(!get(s.player,id)||!['squire-of-solamnia','strike-of-the-giants','knight-of-the-sword','agent-of-order','baleful-scion','adept-of-the-black-robes'].includes(id)||!once(s,id,options.now)||id!=='adept-of-the-black-robes'&&!balance(s.player,id))fail('DND_FEAT_UNAVAILABLE');
  const n=transaction(s);n.player.expandedFeats??={};n.player.expandedFeats.prepared={...n.player.expandedFeats.prepared,[id]:true};return n;
 }
 function attackFlags(p,target,{spellAttack=false,attackerSeesTarget=false}={}){const e=p.expandedEffects||{},targetId=target?.mapParticipant?.instanceId;return {advantage:!spellAttack&&p.expandedFeats?.prepared?.['squire-of-solamnia']===true||p.expandedMascot?.college==='quandrix'&&p.expandedMascot.size==='tiny'||e['battle-fury']?.enabled===true||!!e['cloud-strike']&&e['cloud-strike'].targetId===targetId&&!get(target,'alert')&&target?.attackAttackerSeen!==true,disadvantage:!!target?.expandedEffects?.['cloud-strike']&&target.expandedEffects['cloud-strike'].targetId===p.mapParticipant?.instanceId&&!attackerSeesTarget||!!e['storm-strike']||!!e['sword-strike']&&(!e['sword-strike'].condition||e['sword-strike'].sourceVisible===true)||!!target?.expandedEffects?.['storm-aura']};}
 function speed(p,base){if(p.expandedEffects?.['frost-strike']||p.expandedEffects?.['frost-retaliation'])return 0;return p.expandedEffects?.['storm-slow']?Math.floor(base/2):base;}
 function resistances(p){return [...(p.expandedFeats?.adaptation?[p.expandedFeats.adaptation]:[]),...(p.expandedEffects?.['storm-aura']?['lightning','thunder']:[])];}
 function ownedAttack(p,w){return !!w&&w.id!=='unarmed'&&!w.natural&&!w.improvised;}
 function onHit(s,id,result,{now=0,weapon=null,spellLevel=null,failedSave=false,env,random=Math.random}={}){
  const targetId=id,p=s.player,target=actor(s,id);if(!result.hit||!target||!active(p))return [];
  const {B,R}=services(),events=[],prepared=p.expandedFeats?.prepared||{},deal=(n,type)=>packet(s,id,n,type,{random,critical:result.critical});
  const choose=id=>prepared[id]&&get(p,id)&&once(s,id,now)&&balance(p,id);
  const record=(id,data)=>{used(s,id,now);delete prepared[id];events.push({id,...data});};
  const weaponHit=ownedAttack(p,weapon),melee=weaponHit&&(!services().S.rangedAttack(weapon)||result.thrown===true);
  const infusion=p.expandedFeats?.infusion;
  if(weaponHit&&infusion?.weaponId===weapon.id&&infusion.expires>now)events.push({id:'chromatic-infusion',damage:deal(B.rollDamage(1,4,0,{random,critical:result.critical}),infusion.type)});
  if(weaponHit&&choose('squire-of-solamnia')){spend(p,'squire-of-solamnia');record('squire-of-solamnia',{damage:deal(B.rollDamage(1,8,0,{random,critical:result.critical}),result.damageType)});}
  if(melee&&choose('strike-of-the-giants')){
   const id='strike-of-the-giants',strike=get(p,id).choices.strike,[sides,type,saveAbility]=({cloud:[4,'thunder','wis'],fire:[10,'fire',null],frost:[6,'cold','con'],hill:[6,result.damageType,'str'],stone:[6,'force','str'],storm:[6,'lightning','con']})[strike];
   spend(p,id);const damage=deal(B.rollDamage(1,sides,0,{random,critical:result.critical}),type),save=saveAbility?B.savingThrow(target,saveAbility,dc(p,id),{random,magical:true}):null;
   let moved=0;if(save&&!save.success){if(strike==='hill'&&!target.conditionImmunities?.includes('prone'))target.conditions=[...new Set([...(target.conditions||[]),'prone'])];else if(strike==='stone'&&env)moved=moveAway(s,targetId,10,env);else if(strike==='cloud')effect(s,'player','cloud-strike',{targetId},'start',now);else effect(s,targetId,strike+'-strike',{},'start',now);}
   record(id,{damage,save,moved,strike});
  }
  if(weaponHit&&choose('knight-of-the-sword')&&target.hp>0){const id='knight-of-the-sword';spend(p,id);const save=B.savingThrow(target,'wis',dc(p,id),{random,magical:true});effect(s,targetId,'sword-strike',save.success?{}:{condition:'frightened',source:'player'},save.success?'target-end':'end',now);record(id,{save});}
  const seen=env&&env.canSee('player',id)&&distance(env.position('player'),env.position(id))<=60+1e-8;
  for(const key of ['agent-of-order','baleful-scion'])if(result.damage>0&&seen&&choose(key)){
   spend(p,key);const raw=key==='agent-of-order'?B.rollDie(8,random):B.rollDie(6,random)+R.proficiency(p.level),damage=deal(raw,key==='agent-of-order'?'force':'necrotic');
   if(key==='agent-of-order'&&target.hp>0){const save=B.savingThrow(target,'wis',dc(p,key),{random,magical:true});if(!save.success)effect(s,id,key,{condition:'restrained'},'start',now);record(key,{damage,save});}
   else{if(services().T?.mayHeal?.(p)!==false)p.hp=Math.min(p.maxHp,p.hp+damage);record(key,{damage});}
  }
  if(failedSave&&spellLevel>0&&seen&&prepared['adept-of-the-black-robes']&&p.hitDice.available>=spellLevel){const key='adept-of-the-black-robes';p.hitDice.available-=spellLevel;const damage=deal(B.rollDamage(spellLevel,p.hitDice.sides,0,{random}),result.damageType);delete prepared[key];events.push({id:key,damage,hitDice:spellLevel});}
  if(weaponHit&&!result.hit)delete prepared['squire-of-solamnia'];
  return events;
 }
 function clearAttack(p){if(p.expandedFeats?.prepared)delete p.expandedFeats.prepared['squire-of-solamnia'];}
 function run(s,id,options={},env={}){
  const f=get(s.player,id);if(!f)fail('DND_FEAT_UNAVAILABLE');
  const n=transaction(s),p=n.player,{B,R,S,D,C}=services(),now=options.now??0,mode=options.mode;
  const checkTarget=(targetId,feet,visible=true)=>{const a=actor(n,targetId);if(!a?.hp||distance(env.position('player'),env.position(targetId))>feet+1e-8||visible&&targetId!=='player'&&!env.canSee('player',targetId))fail('DND_FEAT_TARGET');return a;};
  const consume=(suffix='power')=>spend(p,id,suffix);
  let events=[];
  if(id==='gift-of-the-chromatic-dragon'){
   if(!['acid','cold','fire','lightning','poison'].includes(options.type))fail();
   const w=p.attacks.find(w=>w.id===options.weaponId);
   if(!ownedAttack(p,w)||!p.inventory?.items.some(i=>i.id===w.id&&i.quantity>0))fail('DND_FEAT_WEAPON');
   action(n,'bonus');consume('infusion');p.expandedFeats??={};p.expandedFeats.infusion={weaponId:w.id,type:options.type,expires:now+1};
  }else if(id==='knight-of-the-rose'){
   const target=checkTarget(options.targetId,30);if(options.hears!==true)fail();action(n,'bonus');consume();
   const amount=Math.max(0,B.rollDie(8,env.random)+R.proficiency(p.level)+R.modifier(p.abilities[f.choices.ability]));temporary(target,amount,options.replace===true);events.push({id,targetId:options.targetId,temporaryHp:target.temporaryHp});
  }else if(id==='knight-of-the-crown'||id==='strixhaven-mascot'&&mode==='attack'){
   const allyId=id==='strixhaven-mascot'?p.expandedFeats?.mascotId:options.allyId,ally=checkTarget(allyId,id==='strixhaven-mascot'?100000:30,false),target=actor(n,options.targetId);
   if(ally.mapParticipant?.relation!=='ally'||!target?.hp||id==='knight-of-the-crown'&&options.hears!==true||!B.reactionAvailable(n,allyId))fail('DND_FEAT_TARGET');
   if(id==='strixhaven-mascot')action(n,'attack');else{action(n,'bonus');consume();}
   B.markReaction(n,allyId);const a=ally.actions?.find(a=>a.id===options.actionId);
   if(!Number.isFinite(a?.attack_bonus)||!a.damage?.length||!env.canSee(allyId,options.targetId))fail('DND_FEAT_TARGET');
   const reach=rangedReach(ally,a),feet=distance(env.position(allyId),env.position(options.targetId));
   if(!Number.isFinite(reach)||feet>reach+1e-8)fail('DND_FEAT_TARGET');
   const range=weaponRange(ally,a),ranged=feet>range.melee;
   const rolled=B.rollAttack(ally,target,{random:env.random,distanceFt:feet,disadvantage:ranged&&feet>range.normal}),hit=rolled.roll===20||rolled.roll!==1&&rolled.roll+a.attack_bonus>B.armorClass(target)+B.coverBonus(target.mapParticipant?.cover);
   let damage=0;if(hit){const M=services().M,critical=rolled.roll===20,packets=a.damage.map(d=>({type:d.type,amount:M.dice(d.dice,0,env.random,critical),rolledDice:true}));
    if(id==='knight-of-the-crown')packets.push({type:packets[0].type,amount:B.rollDamage(1,8,0,{random:env.random,critical})});
    const r=B.resolveTurnDamage(n,options.targetId,packets,{attack:true,sourceActor:ally,sourceId:allyId,expandedEnv:env,random:env.random,now});B.copyDamageResult(target,r);damage=r.damage;
   }events.push({id,targetId:options.targetId,roll:rolled.roll,hit,damage});
  }else if(id==='ember-of-the-fire-giant'){
   if(!once(n,id,now)||!Array.isArray(options.targets)||new Set(options.targets).size!==options.targets.length||!options.targets.length)fail();
   for(const who of options.targets)checkTarget(who,15,false);action(n,'attack');consume();used(n,id,now);
   const raw=B.rollDie(8,env.random)+R.proficiency(p.level);
   for(const who of options.targets){const target=actor(n,who),save=B.savingThrow(target,'dex',dc(p,id),{random:env.random,magical:true}),damage=packet(n,who,save.success?Math.floor(raw/2):raw,'fire',{random:env.random});if(!save.success)effect(n,who,id,{condition:'blinded'},'start',now);events.push({id,targetId:who,damage,save});}
  }else if(id==='keenness-of-the-stone-giant'){
   const target=checkTarget(options.targetId,60);if(!options.rock)fail();action(n,'bonus');consume();
   const ability=f.choices.ability,rolled=B.rollAttack(p,target,{ability,random:env.random,distanceFt:distance(env.position('player'),env.position(options.targetId))}),critical=rolled.roll===20,
    hit=critical||rolled.roll!==1&&rolled.roll+R.proficiency(p.level)+R.modifier(p.abilities[ability])>B.armorClass(target)+B.coverBonus(target.mapParticipant?.cover);
   let damage=0,save=null;if(hit){damage=packet(n,options.targetId,B.rollDamage(1,10,0,{random:env.random,critical}),'force',{random:env.random});save=B.savingThrow(target,'str',dc(p,id),{random:env.random,magical:true});if(!save.success&&!target.conditionImmunities?.includes('prone'))target.conditions=[...new Set([...(target.conditions||[]),'prone'])];}
   events.push({id,targetId:options.targetId,roll:rolled.roll,hit,damage,save});
  }else if(id==='soul-of-the-storm-giant'){
   action(n,'bonus');consume();effect(n,'player','storm-aura',{},'start',now);
  }else if(id==='vigor-of-the-hill-giant'&&mode==='steady'){
   if(options.confirmed!==true||!steady(n,'player',{now},env))fail('DND_REACTION_UNAVAILABLE');events.push({id,prevented:true});
  }else if(id==='planar-wanderer'&&mode==='adaptation'){
   if(!p.expandedFeats?.restWindow?.adaptation||!['acid','cold','fire'].includes(options.type))fail('DND_FEAT_REST');p.expandedFeats.adaptation=options.type;delete p.expandedFeats.restWindow.adaptation;
  }else if(id==='planar-wanderer'&&mode==='sense'){
   action(n);const found=(s.expandedScene?.portals||[]).filter(x=>distance(env.position('player'),x.position)<=30+1e-8&&env.canSeePoint(env.position('player'),x.position));
   if(found.length){consume('sense');p.expandedFeats??={};p.expandedFeats.foundPortals=found.map(x=>x.id);}events.push({id,portals:found.map(x=>x.id)});
  }else if(id==='planar-wanderer'&&['open','close'].includes(mode)){
   const portal=(s.expandedScene?.portals||[]).find(x=>x.id===options.portalId);if(!portal||distance(env.position('player'),portal.position)>5+1e-8||p.expandedFeats?.failedPortals?.includes(portal.id))fail('DND_FEAT_TARGET');
   action(n);const skill=S.bonus(p,'skill','arcana'),rolled=B.rollDie(20,env.random),success=R.d20Success({roll:rolled,modifier:skill,dc:20});
   n.expandedScene??={portals:copy(s.expandedScene?.portals||[])};
   if(success){const q=n.expandedScene.portals.find(x=>x.id===portal.id);q.open=mode==='open';q.lockedUntil=now+60;q.keyDC=20;}
   else{p.expandedFeats??={};p.expandedFeats.failedPortals=[...(p.expandedFeats.failedPortals||[]),portal.id];packet(n,'player',B.rollDamage(3,8,0,{random:env.random}),'psychic',{random:env.random});}
   events.push({id,portalId:portal.id,roll:rolled,total:rolled+skill,success});
  }else if(id==='rune-shaper'){
   if(!p.expandedFeats?.restWindow?.runes||options.objects!==true)fail('DND_FEAT_REST');p.expandedFeats.inscribed=[...f.runes];delete p.expandedFeats.restWindow.runes;
  }else if(id==='cartomancer'){
   const spell=D.spells[options.spellId],slots=Object.keys(p.spellcasting?.slots||{}).map(Number),classes=p.features.class?.subclassId;
   const classId=['eldritch-knight','arcane-trickster'].includes(classes)?'wizard':p.classId;
   if(!p.expandedFeats?.restWindow?.card||!options.cards||!spell||spell.casting_time!=='1 action'||!slots.includes(spell.level)||!spell.classes?.includes(classId))fail('DND_FEAT_REST');
   p.expandedFeats.card={spellId:spell.id,expires:now+480};delete p.expandedFeats.restWindow.card;
  }else if(id==='strixhaven-mascot'&&mode==='swap'){
   const familiarId=p.expandedFeats?.mascotId,other=checkTarget(familiarId,60,false),from=env.position('player'),to=env.position(familiarId);
   action(n);if(balance(p,id,'swap'))consume('swap');else{const key=options.slot;if(!C.balances(p).some(b=>b.key===key&&b.remaining>0&&key.startsWith('class:slot:')&&Number(key.split(':').at(-1))>=2))fail('DND_SPELL_SLOT');p.features=C.spend(p,key).features;}
   if(env.canOccupy(to,'player',['player',familiarId])&&env.canOccupy(from,familiarId,['player',familiarId])){other.mapParticipant.position=copy(from);p.expandedFeats.pendingPosition=copy(to);}else events.push({id,failedSpace:true});
  }else fail('DND_FEAT_UNAVAILABLE');
  n.lastExpandedFeat={id,events,action:!(id==='rune-shaper'||id==='cartomancer'||id==='planar-wanderer'&&mode==='adaptation')};return n;
 }
 function longRest(p){
  if(!p.features?.feats?.some(f=>catalog[f.id]))return;
  const prior=p.expandedFeats||{},keep={};if(prior.mascotId)keep.mascotId=prior.mascotId;
  p.expandedFeats={...keep,restWindow:{adaptation:!!get(p,'planar-wanderer'),runes:!!get(p,'rune-shaper'),card:!!get(p,'cartomancer')}};
 }
 function carry(old,p){
  for(const key of ['expandedEffects','mascotCounsel'])if(old[key])p[key]=copy(old[key]);
  const own=new Set((p.features?.feats||[]).map(f=>f.id));if(![...own].some(id=>catalog[id]))return;
  const data=old.expandedFeats;if(data){
   p.expandedFeats={};
   const gated={infusion:'gift-of-the-chromatic-dragon',adaptation:'planar-wanderer',foundPortals:'planar-wanderer',failedPortals:'planar-wanderer',card:'cartomancer',inscribed:'rune-shaper',mascotId:'strixhaven-mascot',chaos:'cohort-of-chaos',restWindow:null,shortRest:'vigor-of-the-hill-giant',flaw:'aberrant-dragonmark',lastPortal:'planar-wanderer',used:null,prepared:null};
   for(const [key,feat]of Object.entries(gated))if((!feat||own.has(feat))&&data[key]!==undefined)p.expandedFeats[key]=copy(data[key]);
   if(p.expandedFeats.prepared)for(const id of Object.keys(p.expandedFeats.prepared))if(!own.has(id))delete p.expandedFeats.prepared[id];
  }
 }
 function protect(s,targetId,packets,ctx,env){
  const p=s.player,{B,R,C}=services(),a=actor(s,targetId),now=ctx.now||0;
  if(!active(p)||!B.reactionAvailable(s,'player',{now,exploration:true})||!packets.some(x=>services().B.mitigateDamage(a,x.amount,x.type,ctx)>0)&&!ctx.attack)return {packets};
  const feet=distance(env.position('player'),env.position(targetId)),visible=targetId==='player'||env.canSee('player',targetId),ask=env.choose;
  let reduced=0,id=null,resistance=null;
  if(get(p,'righteous-heritor')&&feet<=30&&balance(p,'righteous-heritor')&&ask?.('righteous-heritor',{})===true){id='righteous-heritor';reduced=B.rollDie(10,env.random)+R.proficiency(p.level);spend(p,id);}
  else if(get(p,'adept-of-the-white-robes')&&visible&&feet<=30){
   const slots=C.balances(p).filter(b=>b.remaining&&b.key.startsWith('class:slot:'));
   const key=slots.length?ask?.('adept-of-the-white-robes',{slots}):null;
   const slot=slots.find(b=>b.key===key);if(slot){id='adept-of-the-white-robes';p.features=C.spend(p,key).features;reduced=B.rollDamage(Number(key.split(':').at(-1)),6,R.modifier(p.abilities[get(p,id).castingAbility]),{random:env.random});}
  }
  if(!id&&targetId==='player'&&get(p,'gift-of-the-chromatic-dragon')&&balance(p,'gift-of-the-chromatic-dragon','resistance')){
   const types=[...new Set(packets.filter(x=>services().B.mitigateDamage(a,x.amount,x.type,ctx)>0).map(x=>x.type).filter(t=>['acid','cold','fire','lightning','poison'].includes(t)))];
   if(types.length&&ask?.('gift-of-the-chromatic-dragon',{types})===true){id='gift-of-the-chromatic-dragon';spend(p,id,'resistance');resistance=types;}
  }
  if(!id&&targetId==='player'&&ctx.attack&&get(p,'guile-of-the-cloud-giant')&&balance(p,'guile-of-the-cloud-giant')&&ctx.sourceId&&env.canSee('player',ctx.sourceId)){
   const dest=env.destination?.(30);if(dest&&ask?.('guile-of-the-cloud-giant',{to:dest})===true){id='guile-of-the-cloud-giant';spend(p,id);resistance=[...B.damageTypes||['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder']];p.expandedFeats??={};p.expandedFeats.pendingPosition=copy(dest);}
  }
  if(id){B.markReaction(s,'player',now);let left=Math.max(0,reduced);packets=packets.map(x=>{const remove=Math.min(x.amount,left);left-=remove;return {...x,amount:x.amount-remove};});}
  return {packets,resistance,id,reduced};
 }
 function wings(s,targetId,roll,bonus,ctx,env){
  const p=s.player,{B,R}=services(),a=actor(s,targetId),id='gift-of-the-metallic-dragon';
  if(!get(p,id)||!balance(p,id)||!B.reactionAvailable(s,'player',{now:ctx.now,exploration:true})||!active(p)||distance(env.position('player'),env.position(targetId))>5+1e-8||targetId!=='player'&&!env.canSee('player',targetId)||env.choose?.(id,{targetId})!==true)return null;
  spend(p,id);B.markReaction(s,'player',ctx.now);const acBonus=R.proficiency(p.level);return {id,acBonus,hit:roll===20||roll!==1&&roll+bonus>B.armorClass(a)+B.coverBonus(a.mapParticipant?.cover)+acBonus};
 }
 function retaliate(s,targetId,result,ctx,env){
  if(targetId!=='player'||!result.hit||!(result.damage>0)||!ctx.sourceId||!active(s.player))return [];
  const {B,R}=services(),p=s.player,target=actor(s,ctx.sourceId),feet=distance(env.position('player'),env.position(ctx.sourceId)),events=[],now=ctx.now||0;
  for(const id of ['gift-of-the-gem-dragon','fury-of-the-frost-giant']){
   if(!get(p,id)||!balance(p,id)||!target?.hp||!B.reactionAvailable(s,'player',{now,exploration:true})||feet>(id==='gift-of-the-gem-dragon'?10:30)+1e-8||id==='fury-of-the-frost-giant'&&!env.canSee('player',ctx.sourceId)||env.choose?.(id,{})!==true)continue;
   spend(p,id);B.markReaction(s,'player',now);
   const gem=id==='gift-of-the-gem-dragon',save=B.savingThrow(target,gem?'str':'con',dc(p,id),{random:env.random,magical:true}),raw=gem?B.rollDamage(2,8,0,{random:env.random}):B.rollDie(8,env.random)+R.proficiency(p.level);
   const damage=packet(s,ctx.sourceId,save.success?(gem?Math.floor(raw/2):0):raw,gem?'force':'cold',{random:env.random});let moved=0;
   if(!save.success){if(gem)moved=moveAway(s,ctx.sourceId,env.pushFeet??10,env);else effect(s,ctx.sourceId,'frost-retaliation',{},'target-end',now);}
   events.push({id,save,damage,moved});
  }return events;
 }
 function steady(s,targetId,ctx,env){const id='vigor-of-the-hill-giant';if(targetId!=='player'||!get(s.player,id)||!services().B.reactionAvailable(s,'player',{now:ctx.now,exploration:true})||env.choose?.(id,{})!==true)return false;services().B.markReaction(s,'player',ctx.now);return true;}
 function chaos(s,id,roll,kind,env){
  const p=actor(s,id);if(!get(p,'cohort-of-chaos')||![1,20].includes(roll)||!['attack','save'].includes(kind)||p.expandedFeats?.chaos)return null;
  const {B}=services(),face=B.rollDie(4,env.random);p.expandedFeats??={};p.expandedFeats.chaos={face,untilRound:s.creatureTurns?.round+(s.creatureTurns?.order.indexOf(id)<=s.creatureTurns?.at?1:0),expires:(env.now||0)+.2};
  if(face===1){const targetId=env.chooseChaosTarget?.();if(targetId&&env.canSee(id,targetId))effect(s,targetId,'battle-fury',{enabled:true},'end',env.now||0);}
  return face;
 }
 function startTurn(s,id,env){
  expire(s,{phase:'start',id,now:env.now});const {B}=services(),p=s.player,a=actor(s,id),feet=distance(env.position('player'),env.position(id));
  if(a.expandedMascot?.college==='witherbloom'&&a.hp>0){if(!a.expandedMascot.regenBlocked)a.hp=Math.min(a.maxHp,a.hp+5);delete a.expandedMascot.regenBlocked;}
  if(id!=='player'&&active(p)&&a.hp>0&&p.expandedEffects?.['storm-aura']&&feet<=10+1e-8&&env.canSee('player',id)&&env.choose?.('storm-save',{targetId:id})===true){const save=B.savingThrow(a,'str',dc(p,'soul-of-the-storm-giant'),{random:env.random,magical:true});if(!save.success)effect(s,id,'storm-slow',{},'target-start',env.now||0);}
  const chaos=p.expandedFeats?.chaos;
  if(chaos?.face===2&&feet<=5+1e-8)packet(s,id,B.rollDie(8,env.random),'force',{random:env.random});
  for(const [who,c]of [['player',s.player],...Object.entries(s.actors)])for(const [key,e]of Object.entries(c.expandedEffects||{}))if(e.until==='target-start'&&who===id)removeEffect(c,key);
 }
 function endTurn(s,id,env){
  expire(s,{phase:'end',id,now:env.now});
  const ending=actor(s,id);for(const [key,e]of Object.entries(ending.expandedEffects||{}))if(e.repeatSave&&services().B.savingThrow(ending,e.repeatSave.ability,e.repeatSave.dc,{random:env.random}).success)removeEffect(ending,key);
  for(const [who,c]of [['player',s.player],...Object.entries(s.actors)])for(const [key,e]of Object.entries(c.expandedEffects||{}))if(e.until==='target-end'&&who===id){if(e.condition==='frightened')continue;removeEffect(c,key);}
  const p=actor(s,id),chaos=p.expandedFeats?.chaos;if(chaos&&s.creatureTurns.round>=chaos.untilRound)delete p.expandedFeats.chaos;
 }
 function onMove(s,id,from,to,env){
  const chaos=s.player.expandedFeats?.chaos,center=env.position('player');
  if(id==='player'||chaos?.face!==2||!actor(s,id)?.hp||!point(from)||!point(to)||from.floor!==center?.floor||to.floor!==center.floor||distance(center,from)<=5+1e-8)return;
  const dx=to.x-from.x,dz=to.z-from.z,len=dx*dx+dz*dz,t=len?Math.max(0,Math.min(1,((center.x-from.x)*dx+(center.z-from.z)*dz)/len)):0;
  if(distance(center,{floor:from.floor,x:from.x+dx*t,z:from.z+dz*t})>5+1e-8)return;
  const token=turnToken(s,env.now);chaos.entries??={};if(chaos.entries[id]===token)return;chaos.entries[id]=token;
  packet(s,id,services().B.rollDie(8,env.random),'force',{random:env.random,expandedEnv:env,now:env.now});
 }
 function spatial(s,env){
  const wailing=s.player.expandedFeats?.chaos?.face===4;
  for(const [id,a]of [['player',s.player],...Object.entries(s.actors)]){
   a.expandedWailing=!!wailing&&distance(env.position('player'),env.position(id))<=15+1e-8;
   const fear=a.expandedEffects?.['sword-strike'];if(fear?.condition==='frightened')fear.sourceVisible=env.canSee(id,'player');
  }
 }
 function markSurge(s,{now=0,random=Math.random,env,replace=false}={}){
  const p=s.player,{B}=services();if(!get(p,'aberrant-dragonmark')||!p.hitDice.available)fail('DND_HIT_DIE_UNAVAILABLE');
  p.hitDice.available--;const face=B.rollDie(p.hitDice.sides,random);let targetId=null,damage=0;
  if(face%2===0)temporary(p,face,replace);
  else{const ids=Object.keys(s.actors).filter(id=>s.actors[id].hp>0&&env&&distance(env.position('player'),env.position(id))<=30+1e-8);targetId=ids.length?ids[Math.floor(random()*ids.length)]:'player';damage=packet(s,targetId,face,'force',{random});}
  if(!Number.isInteger(p.expandedFeats?.flaw)){p.expandedFeats??={};p.expandedFeats.flaw=B.rollDie(8,random)-1;}
  s.lastExpandedFeat={id:'aberrant-dragonmark',events:[{face,targetId,damage,temporaryHp:p.temporaryHp}]};
 }
 function shortMeal(s,{food=false,random=Math.random}={}){
  const n=transaction(s),p=n.player,r=p.expandedFeats?.shortRest;
  if(s.creatureTurns||!get(p,'vigor-of-the-hill-giant')||!food||!r?.spent||r.used)fail('DND_FEAT_REST');
  r.used=true;const before=p.hp,amount=Math.max(0,services().R.modifier(p.abilities.con)+services().R.proficiency(p.level));
  if(services().T.mayHeal(p))p.hp=Math.min(p.maxHp,p.hp+amount);n.lastExpandedFeat={id:'vigor-of-the-hill-giant',events:[{healing:p.hp-before}]};return n;
 }
 function registerPortal(s,{name,position,confirmed=false,plane='local'}={},env){
  if(!get(s.player,'planar-wanderer')||confirmed!==true||!point(position)||typeof name!=='string'||!name.trim()||name.length>80||!env.canSeePoint(env.position('player'),position))fail('DND_FEAT_TARGET');
  const n=transaction(s);n.expandedScene??={portals:[]};if(n.expandedScene.portals.length>=100)fail();
  const id='portal-'+n.revision;n.expandedScene.portals.push({id,name:name.trim(),position:copy(position),plane,open:false});return n;
 }
 function portalUse(s,id){
  if(!get(s.player,'planar-wanderer')||!(s.expandedScene?.portals||[]).some(x=>x.id===id))fail();const n=transaction(s);n.player.expandedFeats??={};n.player.expandedFeats.lastPortal=id;return n;
 }
 function portalKey(s,id,{random=Math.random}={}){
  const n=transaction(s),portal=n.expandedScene?.portals?.find(x=>x.id===id);if(!portal)fail();action(n);
  const rolled=services().B.rollDie(20,random),total=rolled+services().S.bonus(n.player,'skill','arcana');
  if(!portal.lockedUntil||total>=20){portal.open=!portal.open;delete portal.lockedUntil;}
  n.lastExpandedFeat={id:'portal-key',events:[{roll:rolled,total,success:!portal.lockedUntil}]};return n;
 }
 function weaponRange(a,action){
  if(Number.isFinite(action.rangeFt))return {melee:action.ranged?0:action.rangeFt,normal:action.rangeFt,long:action.rangeFt};
  const refs=typeof module==='object'&&module.exports?require('./fh-dnd-bestiary-action-strings.js'):globalThis.FH_DND_BESTIARY_ACTION_TEXT;
  const text=refs?.[a.bestiaryId]?.actions?.[action.id]?.[1]||'',reach=text.match(/alcance (\d+(?:,\d+)?) m/),ranges=text.match(/(?:alcance |o )(\d+(?:,\d+)?)\/(\d+(?:,\d+)?) m/),feet=v=>Number(v.replace(',','.'))/.3;
  return {melee:reach?feet(reach[1]):0,normal:ranges?feet(ranges[1]):reach?feet(reach[1]):null,long:ranges?feet(ranges[2]):reach?feet(reach[1]):null};
 }
 function rangedReach(a,action){return weaponRange(a,action).long;}
 function summon(s,{position,components=false}={},env){
  const n=transaction(s),p=n.player,{B}=services(),f=get(p,'strixhaven-mascot');
  if(!f||n.creatureTurns||!components||distance(env.position('player'),position)>10+1e-8||!env.canOccupy(position,'dnd-mascot'))fail('DND_FEAT_TARGET');
  const coins=B.spendCoins(p.inventory?.coins,1000);if(!coins)fail('DND_RITUAL_GOLD');
  installContent(services().D);
  const data=mascots[colleges[f.college]?.mascot];if(!data)fail();
  const a=B.combatant({hp:data.hp,armorClass:data.armorClass,abilities:data.abilities,speedFt:data.speedFt,immunities:data.immunities||[],resistances:data.resistances||[]});
  a.bestiaryId=data.id;a.creatureType=data.type;a.conditions=[];a.conditionImmunities=data.conditionImmunities||[];a.actions=copy(data.actions);a.expandedMascot={owner:'player',college:f.college,size:data.size,uses:{}};
  a.mapParticipant={version:1,position:copy(position),relation:'ally',instanceId:'dnd-mascot'};
  p.expandedFeats??={};p.expandedFeats.mascotId='dnd-mascot';p.inventory.coins=coins;n.actors['dnd-mascot']=a;
  n.lastExpandedFeat={id:'strixhaven-mascot',events:[{summoned:data.id,minutes:70}]};return n;
 }
 function chaosTeleport(s,to,env){
  const n=transaction(s),p=n.player,x=p.expandedFeats?.chaos;if(x?.face!==3||x.teleported||!point(to))fail();
  const feet=distance(env.position('player'),to),budget=services().B.movementSpeed(p)-(n.creatureTurns?.tacticalMovement?.feet||0);
  if(feet<=0||feet>budget+1e-8||!env.canOccupy(to,'player')||!env.canSeePoint(env.position('player'),to))fail('DND_FEAT_TARGET');
  x.teleported=true;p.expandedFeats.pendingPosition=copy(to);if(n.creatureTurns){const m=n.creatureTurns.tacticalMovement??={feet:0,roughFeet:0,straight:0,run:0};m.feet+=feet;}return n;
 }
 function bladeBonus(s,targetId,env){
  const n=transaction(s),p=n.player,{B,S}=services(),w=p.attacks.find(a=>a.id===p.activeAttackId),a=n.actors[targetId];
  if(w?.id!=='doubleBladedScimitar'||!a?.hp||!n.creatureTurns?.playerAttacked||!n.creatureTurns?.expandedBladePrimary||!env.canSee('player',targetId)||distance(env.position('player'),env.position(targetId))>5+1e-8)fail('DND_FEAT_UNAVAILABLE');
  action(n,'bonus');const profile=S.attack(p),rolled=B.rollAttack(p,a,{random:env.random,ability:profile.ability,distanceFt:5}),hit=rolled.roll===20||rolled.roll!==1&&rolled.roll+profile.attackBonus>B.armorClass(a),damage=hit?packet(n,targetId,B.rollDamage(1,4,profile.damageBonus,{random:env.random,critical:rolled.roll===20}),'slashing',{random:env.random}):0;
  const events=onHit(n,targetId,{hit,damage,critical:rolled.roll===20,damageType:'slashing'},{now:env.now,weapon:w,env,random:env.random});clearAttack(p);n.lastExpandedFeat={id:'revenant-blade',action:true,events:[{hit,roll:rolled.roll,damage},...events]};return n;
 }
 function installContent(data,text,refs,kinds){
  const names=typeof module==='object'&&module.exports?require('./fh-dnd-expanded-feat-strings.js'):globalThis.FH_DND_EXPANDED_FEAT_TEXT;
  for(const m of Object.values(mascots)){
   data.monsters[m.id]={id:m.id,source:'strixhaven',size:m.size,type:m.type,armorClass:m.armorClass,hp:m.hp,hitDice:{'art-elemental-mascot':'4d6','fractal-mascot':'6d6','inkling-mascot':'4d4','pest-mascot':'4d4','spirit-statue-mascot':'4d8'}[m.id],abilities:copy(m.abilities),speed:{walk:m.speedFt+' ft.'},cr:m.id==='spirit-statue-mascot'?1/4:m.id==='art-elemental-mascot'||m.id==='fractal-mascot'?1/4:1/4,xp:50,proficiency:2,resistances:m.resistances,immunities:m.immunities,vulnerabilities:[],conditionImmunities:m.conditionImmunities,senses:{passive_perception:10+Math.floor((m.abilities.wis-10)/2)},proficiencies:{},actions:copy(m.actions),traitNames:[]};
   if(text?.names)text.names[m.id]=names?.mascots[m.id]||m.id;
   if(refs&&Object.isExtensible(refs)){refs[m.id]={actions:{}};for(const a of m.actions)refs[m.id].actions[a.id]=[a.name,names?.mascotAttackRule(a),null];}
   if(kinds?.actionKinds&&Object.isExtensible(kinds.actionKinds))kinds.actionKinds[m.id]=Object.fromEntries(m.actions.map(a=>[a.id,a.ranged?'ranged':'melee']));
  }
 }
 function mascotAfterDamage(s,id,env){
  const a=actor(s,id),x=a?.expandedMascot;if(!x||a.hp>0||x.deathBurst)return;
  x.deathBurst=true;if(!['prismari','lorehold'].includes(x.college))return;
  const {B}=services(),at=env.position(id),dc=x.college==='prismari'?11:12;
  for(const [who,target]of [['player',s.player],...Object.entries(s.actors)]){
   if(who===id||!target.hp||distance(at,env.position(who))>5+1e-8)continue;
   const save=B.savingThrow(target,'con',dc,{random:env.random});
   if(!save.success){if(x.college==='lorehold')packet(s,who,B.rollDie(6,env.random),'radiant',{random:env.random});
    else{effect(s,who,'mascot-burst',{condition:'blinded',repeatSave:{ability:'con',dc},endsMinute:(env.now||0)+1},'manual',env.now||0);}}
  }
 }
 function mascotAction(s,{mode,targetId,confirmed=false,dim=false,now=0}={},env){
  const n=transaction(s),p=n.player,id=p.expandedFeats?.mascotId,a=n.actors[id],{B,S,E:Best}=services();
  if(!get(p,'strixhaven-mascot')||!a?.hp||!a.expandedMascot)fail('DND_FEAT_UNAVAILABLE');
  const x=a.expandedMascot,t=n.creatureTurns,bonus=['augment','diminish','hide'].includes(mode);
  if(t){if(bonus?!B.bonusActionAvailable(n,id):!Best.ownActionAvailable(n,id))fail('DND_ACTION_UNAVAILABLE');const key=bonus?'bonusActionsUsed':'actionsUsed';t[key]=[...(t[key]||[]),id];}
  if(['artistry','ink','counsel'].includes(mode)){
   const target=actor(n,targetId),ft=mode==='artistry'?30:mode==='ink'?15:5,cap=mode==='counsel'?2:1;
   if(!target?.hp||distance(env.position(id),env.position(targetId))>ft+1e-8||mode==='artistry'&&!env.canSee(id,targetId))fail('DND_FEAT_TARGET');
   if(!x.uses[mode]||now>=x.uses[mode].expires)x.uses[mode]={used:0,expires:now+1440};
   if(x.uses[mode].used>=cap)fail('DND_CAPACITY_EMPTY');x.uses[mode].used++;
   if(mode==='counsel'&&x.college==='lorehold')target.mascotCounsel={expires:now+10};
   else if(mode==='artistry'&&x.college==='prismari'||mode==='ink'&&x.college==='silverquill'){
    const save=B.savingThrow(target,mode==='artistry'?'cha':'con',12,{random:env.random,magical:true});
    if(!save.success)effect(n,targetId,'mascot-'+mode,{condition:mode==='artistry'?'charmed':'blinded',...(mode==='artistry'?{repeatSave:{ability:'cha',dc:12},endsMinute:now+1}:{})},mode==='artistry'?'manual':'end',now);
    const e=target.expandedEffects?.['mascot-'+mode];if(e){e.owner=id;e.round=(t?.round||0)+(t&&t.order.indexOf(id)<=t.at?1:0);}
   }else fail();
  }else if(['augment','diminish'].includes(mode)&&x.college==='quandrix'){
   const sizes=['tiny','small','medium','large','huge'],at=sizes.indexOf(x.size),next=at+(mode==='augment'?1:-1);if(next<0||next>=sizes.length)fail();x.size=sizes[next];a.actions[0].damage[0].dice=next>=2?'2d4+1':'1d4+1';
  }else if(mode==='hide'&&x.college==='silverquill'&&dim&&confirmed){
   const roll=B.rollDie(20,env.random),score=roll+5;a.hiddenFrom={ids:Object.keys(n.actors).filter(w=>w!==id&&n.actors[w].mapParticipant?.relation==='hostile'),score};
  }else if(mode==='senses'&&confirmed&&distance(env.position('player'),env.position(id))<=100+1e-8){action(n);p.expandedFeats.borrowedMascot={id,expires:now+.1};}
  else fail('DND_FEAT_UNAVAILABLE');
  n.lastExpandedFeat={id:'strixhaven-mascot',events:[{mode,targetId}]};return n;
 }
 function counsel(p,result,{now=0,choose,random=Math.random}={}){
  if(!p.mascotCounsel||p.mascotCounsel.expires<=now||choose?.()!==true)return result;
  delete p.mascotCounsel;const amount=services().B.rollDie(4,random),total=result.total+amount;return {...result,total,modifier:(result.modifier||0)+amount,success:total>=result.dc,counsel:amount};
 }
 return Object.freeze({installContent,onMove,mascotAfterDamage,mascotAction,counsel,spatial,markSurge,shortMeal,registerPortal,portalUse,portalKey,weaponRange,rangedReach,summon,chaosTeleport,bladeBonus,mascots,run,longRest,carry,protect,wings,retaliate,steady,chaos,startTurn,endTurn,catalog,colleges,moons,runes,planes,strikes,eligible,resolve,spellOptions,resources,get,services,point,distance,actor,active,balance,spend,turnToken,once,used,transaction,action,dc,effect,removeEffect,expire,packet,temporary,moveAway,prepare,attackFlags,speed,resistances,ownedAttack,onHit,clearAttack});
});
