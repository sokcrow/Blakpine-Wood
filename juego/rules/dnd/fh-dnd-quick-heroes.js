/* Héroes rápidos: una ficha 2014 completa y válida por clase, a cualquier nivel, sin pasar por
 * los siete pasos del creador. Sólo elige opciones; FHDndCreatorModel valida y calcula la ficha.
 */
(function(root,factory){
 const node=typeof module==='object'&&module.exports,get=(file,name)=>node?require(file):root[name];
 const api=factory({R:get('./fh-dnd-rules.js','FHDndRules'),A:get('./fh-dnd-races.js','FHDndRaces'),K:get('./fh-dnd-starting-equipment.js','FHDndStartingEquipment'),M:get('./fh-dnd-creator-model.js','FHDndCreatorModel'),P:get('./fh-dnd-progression.js','FHDndProgression'),Sub:get('./fh-dnd-subclasses.js','FHDndSubclasses'),D:get('./fh-dnd-content-2014.js','FHDndContent2014'),F:get('./fh-dnd-feats.js','FHDndFeats')});
 if(node)module.exports=api;else root.FHDndQuickHeroes=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(deps){
 'use strict';
 const {R,A,K,M,P,Sub,D,F}=deps;
 // Orden de características, origen, especialización y magia preferida. Lo que no encaje a un nivel se omite.
 const heroes=Object.freeze({
  fighter:{name:'Bruna Escudofirme',race:['dwarf','mountain'],background:'soldier',order:['str','con','dex','wis','cha','int'],skills:['perception','survival'],style:'dueling',subclass:'champion',weapon:'longsword',tools:['smiths']},
  barbarian:{name:'Korgan Rugido',race:['half-orc',''],background:'outlander',order:['str','con','dex','wis','cha','int'],skills:['perception','intimidation','nature'],subclass:'berserker',weapon:'greataxe'},
  paladin:{name:'Sir Aldren',race:['human',''],background:'noble',order:['str','cha','con','wis','dex','int'],skills:['insight','religion'],style:'defense',subclass:'devotion',weapon:'longsword',spells:['bless','cure-wounds','shield-of-faith','divine-favor','aid','lesser-restoration','revivify']},
  ranger:{name:'Lira Hojaviva',race:['elf','wood'],background:'outlander',order:['dex','wis','con','str','int','cha'],skills:['perception','stealth','nature'],style:'archery',subclass:'hunter',weapon:'longbow',spells:['hunters-mark','cure-wounds','goodberry','pass-without-trace','spike-growth']},
  rogue:{name:'Nim Dedosligeros',race:['halfling','lightfoot'],background:'criminal',order:['dex','con','wis','cha','int','str'],skills:['perception','acrobatics','investigation','sleightOfHand'],expertise:['stealth','sleightOfHand'],subclass:'thief',weapon:'rapier'},
  monk:{name:'Maestra Suen',race:['human',''],background:'hermit',order:['dex','wis','con','str','int','cha'],skills:['acrobatics','stealth'],subclass:'open-hand',weapon:'unarmed'},
  cleric:{name:'Hermana Odelia',race:['dwarf','hill'],background:'acolyte',order:['wis','con','str','dex','cha','int'],skills:['medicine','persuasion'],subclass:'life',weapon:'mace',tools:['brewers'],cantrips:['sacred-flame','guidance','light','thaumaturgy','spare-the-dying'],spells:['cure-wounds','bless','healing-word','guiding-bolt','shield-of-faith','spiritual-weapon','aid','zone-of-truth','spirit-guardians','tongues','revivify','prayer-of-healing','calm-emotions','mass-healing-word']},
  druid:{name:'Corteza de Abedul',race:['gnome','forest'],background:'hermit',order:['wis','con','dex','int','str','cha'],skills:['nature','perception'],subclass:'land',weapon:'scimitar',cantrips:['produce-flame','shillelagh','guidance','thorn-whip'],spells:['cure-wounds','entangle','healing-word','thunderwave','faerie-fire','moonbeam','flaming-sphere','call-lightning','barkskin','gust-of-wind']},
  bard:{name:'Zahir el Cuerdas',race:['half-elf',''],background:'entertainer',order:['cha','dex','con','wis','int','str'],skills:['persuasion','perception','insight'],subclass:'lore',weapon:'rapier',cantrips:['vicious-mockery','mage-hand','minor-illusion'],spells:['healing-word','charm-person','comprehend-languages','dissonant-whispers','suggestion','shatter','hypnotic-pattern','faerie-fire','tongues','hideous-laughter','invisibility','hold-person','thunderwave']},
  sorcerer:{name:'Vesna Brasaviva',race:['dragonborn',''],background:'noble',order:['cha','con','dex','wis','int','str'],skills:['arcana','insight'],subclass:'draconic',weapon:'lightCrossbow',cantrips:['fire-bolt','light','mage-hand','ray-of-frost','prestidigitation'],spells:['magic-missile','shield','burning-hands','scorching-ray','misty-step','fireball','haste'],metamagic:['quickened','twinned']},
  warlock:{name:'Ismael Dospactos',race:['tiefling',''],background:'charlatan',order:['cha','con','dex','wis','int','str'],skills:['arcana','intimidation'],subclass:'fiend',weapon:'lightCrossbow',cantrips:['eldritch-blast','mage-hand','minor-illusion'],spells:['hex','hellish-rebuke','charm-person','comprehend-languages','suggestion','misty-step','hold-person','fly','counterspell','tongues'],pact:'blade',invocations:['agonizing-blast','repelling-blast','devils-sight']},
  wizard:{name:'Edda Tintanegra',race:['elf','high'],background:'sage',order:['int','con','dex','wis','cha','str'],skills:['investigation','insight'],subclass:'evocation',weapon:'quarterstaff',cantrips:['fire-bolt','mage-hand','light','ray-of-frost','prestidigitation'],raceCantrip:'minor-illusion',prepared:['fireball','magic-missile','shield','mage-armor','misty-step','web','counterspell','comprehend-languages','scorching-ray','sleep','fly','invisibility','burning-hands','detect-magic'],spells:['magic-missile','shield','mage-armor','sleep','detect-magic','comprehend-languages','burning-hands','misty-step','web','scorching-ray','invisibility','fireball','counterspell','fly']},
  artificer:{name:'Tock Engranajes',race:['gnome','rock'],background:'guild-artisan',order:['int','con','dex','wis','cha','str'],skills:['arcana','investigation'],subclass:'battle-smith',weapon:'lightCrossbow',cantrips:['fire-bolt','mending','light'],spells:['cure-wounds','faerie-fire','catapult','sanctuary','heat-metal','invisibility']}
 });
 // Rellena con preferidos válidos y completa con el resto de la lista permitida.
 // De nivel 4 en adelante, dos conjuros útiles por nivel que la mesa resuelve sola; antes salían los primeros de la lista.
 const HIGH={
  wizard:['ice-storm','polymorph','resilient-sphere','wall-of-fire','telekinesis','cloudkill','cone-of-cold','globe-of-invulnerability','disintegrate','magic-jar','prismatic-spray','reverse-gravity','delayed-blast-fireball','antimagic-field','power-word-stun','sunburst','meteor-swarm','prismatic-wall','shapechange'],
  sorcerer:['polymorph','wall-of-fire','cone-of-cold','telekinesis','dominate-person','disintegrate','chain-lightning','prismatic-spray','reverse-gravity','finger-of-death','earthquake','power-word-stun','meteor-swarm'],
  druid:['polymorph','wall-of-fire','ice-storm','confusion','mass-cure-wounds','wall-of-stone','heal','wall-of-thorns','fire-storm','regenerate','sunburst','shapechange','antilife-shell','reverse-gravity','earthquake','storm-of-vengeance'],
  cleric:['death-ward','banishment','flame-strike','dispel-evil-and-good','mass-cure-wounds','heal','blade-barrier','fire-storm','regenerate','earthquake','mass-heal'],
  bard:['polymorph','confusion','compulsion','dominate-person','geas','mass-cure-wounds','irresistible-dance','eyebite','forcecage','regenerate','power-word-stun','true-polymorph'],
  warlock:['blight','banishment','hold-monster','eyebite','mass-suggestion'],paladin:['death-ward','banishment','destructive-wave'],ranger:['freedom-of-movement','xge-golpe-de-viento-acerado']
 };
 // Van al libro después de los básicos, para no quitarle sitio a Bola de fuego ni a Escudo.
 const LATE={wizard:['wall-of-force','chain-lightning','wall-of-ice','confusion','dominate-person']};
 for(const [id,list]of Object.entries(HIGH)){const h=heroes[id];h.spells=[...list,...h.spells,...(LATE[id]||[])];if(h.prepared)h.prepared=[...list,...h.prepared];}
 const take=(preferred,allowed,count)=>[...new Set([...(preferred||[]).filter(id=>allowed.includes(id)),...allowed])].slice(0,Math.max(0,count));
 const fresh=(list,used)=>list.filter(id=>!used.includes(id));

 function input(classId,level=1,name=''){
  const h=heroes[classId];if(!h)throw Error('DND_CLASS_UNKNOWN');
  if(!Number.isSafeInteger(level)||level<1||level>20)throw Error('DND_LEVEL_INVALID');
  const s=M.initial({ancestryRules:'2014',backgroundRules:'2014',startingEquipment:true});
  Object.assign(s,{name:(name||h.name).trim().slice(0,100),classId,speciesId:h.race[0],subraceId:h.race[1],backgroundId:h.background,progression:P.initial()});
  [15,14,13,12,10,8].forEach((n,i)=>{s.abilities[h.order[i]]=n;});
  const c=s.progression.choices;s.progression.level=level;
  const subs=Sub.options(classId,level);
  s.progression.subclassId=(subs.find(x=>x.id===h.subclass)||subs[0])?.id||'';
  c.tools=P.toolSlots(classId).reduce((out,ids)=>[...out,fresh(ids,['tinkers',...out])[0]],[]);
  c.style=h.style||'defense';

  const ro=A.options(s.speciesId,s.subraceId,s.raceChoices),bg0=M.background(s);
  const rc=s.raceChoices;
  rc.languages=take(['elvish','dwarvish','draconic'],fresh(A.languages,ro.languages),ro.extraLanguages);
  rc.abilities=ro.abilityChoices?take(h.order,ro.abilityAllowed||R.abilities.filter(id=>id!=='cha'),ro.abilityChoices):[];
  if(ro.toolChoices)rc.tools=take(h.tools,fresh(ro.toolAllowed,P.baseTools(s)),ro.toolChoices);
  if(ro.cantripChoice)rc.cantrip=h.raceCantrip||A.cantrips[0];
  if(s.speciesId==='dragonborn')rc.ancestry='red';
  const classSkills=R.classes[classId].skills;
  s.skills=take(h.skills,fresh(classSkills,[...bg0.skills,...ro.skills]),R.classes[classId].skillCount);
  rc.skills=take(['perception','stealth','insight'],fresh(R.skillIds,[...bg0.skills,...ro.skills,...s.skills]),ro.skillChoices);
  const dup=bg0.skills.filter(id=>ro.skills.includes(id)).length;
  s.raceSkillReplacements=take(['perception'],fresh(R.skillIds,[...bg0.skills,...ro.skills,...s.skills,...rc.skills]),dup);
  const race=A.resolve(s);

  const knownTools=[...race.tools,...P.baseTools(s)],bc=s.backgroundChoices;
  bc.tools=bg0.toolSlots.reduce((out,slot)=>{const Bg=toolGroup(slot);return [...out,fresh(Bg,[...knownTools,...bg0.tools,...out])[0]];},[]);
  bc.languages=take(['elvish','dwarvish','draconic'],fresh(A.languages,race.languages),bg0.languageCount);
  const dupTools=bg0.tools.filter(id=>knownTools.includes(id)).length;
  if(dupTools)bc.toolReplacements=fresh(['navigators','herbalism','poisoners','disguise','forgery','cooks','masons'],[...knownTools,...bg0.tools,...bc.tools]).slice(0,dupTools);

  const trained=[...bg0.skills,...race.skills,...s.skills,...s.raceSkillReplacements];
  s.expertise=classId==='rogue'?take(h.expertise,trained,2):[];
  const scores={...s.abilities};for(const [id,n]of Object.entries(race.bonuses))scores[id]+=n;
  // Mejoras de característica: subir de par en par la principal y después la siguiente.
  for(const n of P.asiLevels(classId,level)){
   const abilities=[];
   // Con la principal impar, +1 a ella y +1 a otra impar; si es par, +2 a la misma.
   const main=h.order.find(k=>scores[k]<20),odd=h.order.filter(k=>scores[k]<20&&scores[k]%2);
   for(const id of scores[main]%2?[main,odd.find(k=>k!==main)||h.order.find(k=>k!==main&&scores[k]<20)]:[main,main]){abilities.push(id);scores[id]++;}
   s.progression.advancements[n]={kind:'asi',abilities};
  }
  const extra=classId==='rogue'&&level>=6?2:classId==='bard'?level>=10?4:level>=3?2:0:0;
  c.expertise=take(['persuasion','perception','performance'],fresh([...new Set(trained)],s.expertise),extra);

  const sub=P.subclass(s),magic=P.magic(classId,level,scores,sub);
  if(magic){
   const list=P.spells(classId,magic.maxLevel,sub),leveled=list.filter(x=>x.level),bonus=magic.bonusSpells.map(x=>x.id);
   // Primero los preferidos; luego los de mayor nivel disponible.
   const ranked=[...leveled].sort((a,b)=>b.level-a.level).map(x=>x.id);
   const allowed=list.filter(x=>!x.level).map(x=>x.id);
   c.cantrips=take([...(magic.third&&classId==='rogue'?['mage-hand']:[]),...(h.cantrips||[])],rc.cantrip&&allowed.length>magic.cantrips?fresh(allowed,[rc.cantrip]):allowed,magic.cantrips);
   const secretTiers=classId==='bard'?[...(sub?.id==='lore'&&level>=6?[6,6]:[]),...[10,14,18].filter(n=>level>=n).flatMap(n=>[n,n])]:[];
   const knownCount=magic.known?magic.known-secretTiers.filter(n=>n!==6).length:0;
   if(magic.third){
    const schools=classId==='fighter'?['abjuration','evocation']:['enchantment','illusion'];
    c.spells=take([],leveled.filter(x=>schools.includes(x.school)).map(x=>x.id),knownCount);
   }else c.spells=take(h.spells,fresh(ranked,bonus),knownCount);
   for(const tier of secretTiers){
    const max=P.magic(classId,tier,scores,sub).maxLevel;
    c.secrets.push(Object.values(D.spells).filter(x=>x.level<=max&&x.level&&!c.secrets.includes(x.id)&&!c.spells.includes(x.id)).sort((a,b)=>b.level-a.level)[0].id);
   }
   if(classId==='sorcerer')c.metamagic=take(h.metamagic,[...F.metamagic],level<3?0:2+(level>=10?1:0)+(level>=17?1:0));
   if(classId==='warlock'){
    c.pact=level>=3?h.pact:'';
    c.invocations=take(h.invocations,P.invocations(level,c),P.row(classId,level).specific.invocations_known||0);
    for(const n of [6,7,8,9])if(level>=2*n-1)c.arcanum[n]=P.spells('warlock',n).find(x=>x.level===n).id;
   }
   if(magic.book){
    c.spellbook=take(h.spells,P.spells(classId,1).filter(x=>x.level===1).map(x=>x.id),6);
    for(let at=2;at<=level;at++){
     const max=P.magic(classId,at,scores,P.subclass(s)).maxLevel;
     const pool=P.spells(classId,max).filter(x=>x.level&&!c.spellbook.includes(x.id)).sort((a,b)=>b.level-a.level).map(x=>x.id);
     c.spellbook.push(...take([...h.spells].sort((a,b)=>(D.spells[b]?.level||0)-(D.spells[a]?.level||0)),pool,2));
    }
    c.prepared=take(h.prepared,c.spellbook,magic.prepared);
   }else c.prepared=take(h.spells,fresh(ranked,bonus),magic.prepared);
  }

  const context={race:M.equipment(s).race||race,training:M.equipment(s).armor};
  s.equipmentChoices=K.defaults(classId,s.backgroundId,context);
  preferWeapon(s,h,context);
  const kit=K.resolve(s,M.background(s,{validate:true,race}),context);
  const armor=K.ownedArmor(kit.inventory).filter(id=>context.training.includes(R.armor[id].type)),owned=K.ownedWeapons(kit.inventory);
  s.armorId=armor[0]||'none';
  s.weaponId=h.weapon==='unarmed'?'unarmed':owned.includes(h.weapon)?h.weapon:owned[0]||'unarmed';
  s.shield=K.hasShield(kit.inventory)&&context.training.includes('shield')&&!M.weapons[s.weaponId]?.twoHanded;
  s.defenseMode=s.armorId==='none'&&['monk','barbarian'].includes(classId)?classId:s.armorId==='none'&&P.subclass(s)?.id==='draconic'?'draconic':'armor';
  if(classId==='monk')s.shield=false;
  return s;
 }
 let groups=null;
 function toolGroup(slot){
  groups=groups||(typeof module==='object'&&module.exports?require('./fh-dnd-backgrounds.js'):globalThis.FHDndBackgrounds).toolGroups;
  return groups[slot];
 }
 // Si el arma preferida es opción del equipo inicial, elegirla en lugar de la primera de la lista.
 function preferWeapon(s,h,context){
  for(const slot of K.slots(s.classId,s.backgroundId)){
   const choice=s.equipmentChoices[slot.id];
   const direct=slot.options.find(o=>K.available(o,s.classId,context)&&o.items.some(([id])=>id===h.weapon));
   if(direct){s.equipmentChoices[slot.id]={option:direct.id,picks:direct.group?Array(direct.count).fill(K.groups[direct.group][0]):[]};return;}
   const option=slot.options.find(o=>o.id===choice.option);
   if(option?.group&&K.groups[option.group].includes(h.weapon)){choice.picks[0]=h.weapon;return;}
  }
 }
 /* Subida de nivel: parte de las decisiones que ya tomó el jugador y sólo completa lo nuevo.
  * Devuelve la entrada del creador para el nivel pedido; FHDndProgression.advance la valida. */
 function grow(character,level,{random=Math.random}={}){
  const saved=character?.features?.creation?.input,prior=character?.features?.progression;
  if(!saved||!prior||!Number.isSafeInteger(level)||level<=character.level||level>20)throw Error('DND_LEVEL_INVALID');
  const s=JSON.parse(JSON.stringify(saved)),classId=character.classId,h=heroes[classId]||{order:R.abilities},was=character.level;
  // La principal es la que el jugador ya tiene más alta entre las tres útiles de su clase; lo demás, en el orden de la clase.
  const top=[...h.order.slice(0,3)].sort((a,b)=>(character.abilities[b]||0)-(character.abilities[a]||0)||h.order.indexOf(a)-h.order.indexOf(b))[0],order=[top,...h.order.filter(k=>k!==top)];
  s.progression.level=level;const c=s.progression.choices=s.progression.choices||{};
  if(!s.progression.subclassId){const subs=Sub.options(classId,level);s.progression.subclassId=(subs.find(x=>x.id===h.subclass)||subs[0])?.id||'';}
  if(s.progression.hpMethod==='rolled'){const die=R.classes[classId].hitDie;s.progression.hpRolls=[...(s.progression.hpRolls||[])];while(s.progression.hpRolls.length<level-1)s.progression.hpRolls.push(1+Math.floor(random()*die));}
  if(!c.style)c.style=h.style||'defense';
  const scores={...character.abilities};if(!s.progression.advancements)s.progression.advancements={};
  for(const n of P.asiLevels(classId,level)){
   if(s.progression.advancements[n])continue;
   const abilities=[],main=order.find(k=>scores[k]<20),odd=order.filter(k=>scores[k]<20&&scores[k]%2);
   for(const id of scores[main]%2?[main,odd.find(k=>k!==main)||order.find(k=>k!==main&&scores[k]<20)]:[main,main]){abilities.push(id);scores[id]++;}
   s.progression.advancements[n]={kind:'asi',abilities};
  }
  const extra=classId==='rogue'&&level>=6?2:classId==='bard'?level>=10?4:level>=3?2:0:0,mine=c.expertise||[];
  c.expertise=take([...mine,'persuasion','perception','stealth','performance'],[...mine,...fresh(character.skillProficiencies,character.expertise)],extra);
  const sub=P.subclass(s),magic=P.magic(classId,level,scores,sub);
  if(!magic)return s;
  const list=P.spells(classId,magic.maxLevel,sub),leveled=list.filter(x=>x.level),bonus=magic.bonusSpells.map(x=>x.id),racial=s.raceChoices?.cantrip;
  const ranked=[...leveled].sort((a,b)=>b.level-a.level).map(x=>x.id),allowed=list.filter(x=>!x.level).map(x=>x.id);
  // Lo aprendido se conserva; los huecos nuevos se llenan con lo recomendado y luego con lo de mayor nivel.
  c.cantrips=take([...(c.cantrips||[]),...(magic.third&&classId==='rogue'?['mage-hand']:[]),...(h.cantrips||[])],racial&&allowed.length>magic.cantrips?[...(c.cantrips||[]),...fresh(allowed,[racial])]:allowed,magic.cantrips);
  const tiers=classId==='bard'?[...(sub?.id==='lore'&&level>=6?[6,6]:[]),...[10,14,18].filter(n=>level>=n).flatMap(n=>[n,n])]:[];
  const known=magic.known?magic.known-tiers.filter(n=>n!==6).length:0;
  if(magic.third){
   const schools=classId==='fighter'?['abjuration','evocation']:['enchantment','illusion'];
   c.spells=take(c.spells||[],[...(c.spells||[]),...leveled.filter(x=>schools.includes(x.school)).map(x=>x.id)],known);
  }else c.spells=take([...(c.spells||[]),...(h.spells||[])],[...(c.spells||[]),...fresh(ranked,bonus)],known);
  c.secrets=[...(c.secrets||[])];
  for(const tier of tiers.slice(c.secrets.length)){const max=P.magic(classId,tier,scores,sub).maxLevel;c.secrets.push(Object.values(D.spells).filter(x=>x.level<=max&&x.level&&!c.secrets.includes(x.id)&&!c.spells.includes(x.id)).sort((a,b)=>b.level-a.level)[0].id);}
  if(classId==='sorcerer')c.metamagic=take([...(c.metamagic||[]),...(h.metamagic||[])],[...F.metamagic],level<3?0:2+(level>=10?1:0)+(level>=17?1:0));
  if(classId==='warlock'){
   c.pact=c.pact||(level>=3?h.pact:'');
   if(c.pact==='tome'&&(c.tome||[]).length!==3)c.tome=take(c.tome||[],Object.values(D.spells).filter(x=>!x.level&&!c.cantrips.includes(x.id)).map(x=>x.id),3);
   c.invocations=take([...(c.invocations||[]),...(h.invocations||[])],P.invocations(level,c),P.row(classId,level).specific.invocations_known||0);
   c.arcanum={...(c.arcanum||{})};for(const n of [6,7,8,9])if(level>=2*n-1&&!c.arcanum[n])c.arcanum[n]=P.spells('warlock',n).find(x=>x.level===n).id;
  }
  if(magic.book){
   c.spellbook=[...(c.spellbook||[])];
   for(let at=was+1;at<=level;at++){const max=P.magic(classId,at,scores,sub).maxLevel,pool=P.spells(classId,max).filter(x=>x.level&&!c.spellbook.includes(x.id)).sort((a,b)=>b.level-a.level).map(x=>x.id);
    c.spellbook.push(...take([...(h.spells||[])].sort((a,b)=>(D.spells[b]?.level||0)-(D.spells[a]?.level||0)),pool,2));}
   c.prepared=take([...(c.prepared||[]),...(h.prepared||[])],c.spellbook,magic.prepared);
  }else c.prepared=take([...(c.prepared||[]),...(h.spells||[])],fresh(ranked,bonus),magic.prepared);
  return s;
 }
 function create(classId,{level=1,name='',text={}}={}){return M.create(input(classId,level,name),text).character;}
 return Object.freeze({heroes,classes:Object.freeze(Object.keys(heroes)),input,grow,create});
});
