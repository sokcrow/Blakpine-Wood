'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const P='../juego/rules/dnd/',D=require(P+'fh-dnd-supplements.js'),A=require(P+'fh-dnd-races.js'),B=require(P+'fh-dnd-backgrounds.js'),M=require(P+'fh-dnd-creator-model.js'),K=require(P+'fh-dnd-starting-equipment.js'),R=require(P+'fh-dnd-rules.js'),S=require(P+'fh-dnd-sheet.js'),T=require(P+'fh-dnd-rules-strings.js'),Save=require(P+'fh-dnd-save-adapter.js');
const leaves=Object.entries(A.catalog).flatMap(([id,r])=>r.variants?[...(r.optionalVariants?[[id,'']]:[]),...Object.keys(r.variants).map(v=>[id,v])]:[[id,'']]);
function inputFor(id,variant='',bg='sailor',klass='fighter'){
 const input={...M.initial({ancestryRules:'2014',backgroundRules:'2014',startingEquipment:true}),name:'Origen',classId:klass,speciesId:id,subraceId:variant,backgroundId:bg};
 let race=A.options(id,variant),c=input.raceChoices;if(race.featSlots)input.featSelections=[{id:'tough',choices:{}}];
 if(id==='custom-lineage'){c.variableTrait='darkvision';input.featSelections=[{id:'tough',choices:{}}];}
 Object.assign(c,{size:race.sizeChoices?.[0]||'',bonusMode:'two-one',plusTwo:'str',plusOne:'dex',spellAbility:'wis',season:'autumn',trainingKind:race.tranceTraining?'weapon':'skill',trainingId:race.tranceTraining?'warhammer':''});
 race=A.options(id,variant,c);c.abilities=race.flexibleAbilities?[]:(race.abilityAllowed||R.abilities.filter(id=>id!=='cha')).slice(0,race.abilityChoices);
 c.languages=(race.languageAllowed||A.languages).filter(id=>!race.languages.includes(id)).slice(0,race.extraLanguages);c.tools=race.toolAllowed.filter(id=>!race.tools.includes(id)).slice(0,race.toolChoices);
 c.cantrip=race.cantripChoices?.[0]||(race.cantripChoice?'mage-hand':'');c.ancestry=Object.keys(A.ancestriesFor(race.breathVariant))[0];
 if(race.weaponChoices)c.weapons=D.trainingWeapons.filter(id=>!['club','dagger','greatclub','handaxe','javelin','lightHammer','mace','quarterstaff','sickle','spear','lightCrossbow','dart','shortbow','sling'].includes(id)).slice(0,race.weaponChoices);
 if(race.heritageChoice){c.heritage=race.heritageChoice==='high'?'cantrip':'speed';if(c.heritage==='cantrip')c.cantrip='mage-hand';}
 if(race.adaptationChoices)c.adaptation='nimble-climber';
 const origin=A.resolve(A.deferred(input,{skills:true})),raw=B.options(bg),choices=input.backgroundChoices;
 if(raw.houseChoice)choices.house=Object.keys(B.houses)[0];
 if(raw.trainingChoice)choices.trainingMode='tool';
 if(raw.featOptions)choices.featSelection={id:raw.featOptions[0],choices:{}};
 if(raw.coverChoice){choices.cover='azorius-functionary';const cover=B.options(choices.cover);choices.coverGear=(cover.gearChoices||[]).map(group=>group[0]);}
 const background=B.configure(raw,choices),known=[...origin.languages];choices.languages=[];
 for(let i=0;i<background.languageCount;i++){
  const allowed=B.languageOptions(background,i,known,A.languages),language=background.requiresExoticLanguage&&i===0?allowed.find(id=>!known.includes(id)&&['abyssal','celestial','draconic','deep-speech','infernal','undercommon','primordial','sylvan'].includes(id)):allowed.find(id=>!known.includes(id));
  choices.languages.push(language);known.push(language);
 }
 const knownTools=[...origin.tools,...require(P+'fh-dnd-progression.js').baseTools(input)];choices.tools=[];
 for(let i=0;i<background.toolSlots.length;i++)choices.tools.push(B.toolOptions(background,i).find(id=>!knownTools.includes(id)&&!background.tools.includes(id)&&!choices.tools.includes(id)&&(!background.distinctToolGroups||!choices.tools.some(tool=>B.toolCategory(tool)===B.toolCategory(id)))));
 choices.toolReplacements=[];
 for(const duplicate of background.tools.filter(id=>knownTools.includes(id)))choices.toolReplacements.push(D.tools.find(id=>!knownTools.includes(id)&&!background.tools.includes(id)&&!choices.tools.includes(id)&&!choices.toolReplacements.includes(id)));
 choices.gear=(background.gearChoices||[]).map(group=>group[0]);
 choices.skills=(background.skillAllowed||[]).slice(0,background.skillChoices||0);choices.spells={cantrips:['guidance','sacred-flame'],spell:'bless'};
 choices.featChoices={ability:'wis'};
 if(background.featMode==='college')Object.assign(choices.featChoices,{cantrips:background.cantripChoices.slice(0,2),spell:Object.values(require(P+'fh-dnd-content-2014.js').spells).find(s=>s.level===1&&s.classes?.some(id=>background.spellClasses.includes(id))).id});
 if(background.featMode==='moon')Object.assign(choices.featChoices,{moon:'lunitari',spells:B.moons.lunitari.slice(0,2),cantrip:'mage-hand'});
 if(background.featMode==='plane')choices.featChoices.plane='good';
 if(background.featMode==='rune')choices.featChoices.rune=B.runes[0];
 if(background.featMode==='giant')choices.featChoices.giant='fire';
 const context=M.skillContext(input);input.skills=R.classes[klass].skills.filter(id=>!context.fixed.includes(id)).slice(0,R.classes[klass].skillCount);
 const allowedSkills=race.skillAllowed||R.skillIds,freeSkills=allowedSkills.filter(id=>!context.fixed.includes(id)&&!input.skills.includes(id));
 c.skills=[...freeSkills,...allowedSkills.filter(id=>!freeSkills.includes(id))].slice(0,race.skillChoices);
 input.raceSkillReplacements=R.skillIds.filter(id=>!context.fixed.includes(id)&&!input.skills.includes(id)&&!c.skills.includes(id)).slice(0,M.skillContext(input).duplicates);
 if(klass==='rogue')input.expertise=[...context.fixed,...input.skills,...c.skills].slice(0,2);
 if(bg==='wildspacer'&&race.featSlots)input.featSelections=[{id:'crusher',choices:{ability:'str'}}];
 const resolved=A.resolve(input),ctx={race:resolved,training:M.equipment(input).armor};input.equipmentChoices=K.defaults(klass,bg,ctx);const kit=K.resolve(input,M.background(input,{validate:true,race:resolved}),ctx);
 input.armorId=resolved.naturalArmor?.always?'none':K.ownedArmor(kit.inventory)[0]||'none';input.weaponId=resolved.naturalAttacks?.[0]?.id||K.ownedWeapons(kit.inventory)[0];input.shield=K.hasShield(kit.inventory)&&!M.weaponCatalog(resolved)[input.weaponId].twoHanded;
 input.defenseMode=resolved.naturalArmor&&(resolved.naturalArmor.always||input.armorId==='none')?'racial':input.armorId==='none'&&['barbarian','monk'].includes(klass)?klass:'armor';return input;
}
test('todos los orígenes × todos los trasfondos × 13 clases crean fichas y kits válidos sin mutaciones',()=>{
 let count=0;const before=JSON.stringify(D);assert.equal(Object.keys(A.races).length,9);assert.equal(Object.keys(B.catalog).length,13);
 for(const [id,v]of leaves)for(const bg of Object.keys(B.all))for(const klass of Object.keys(R.classes)){
  let input,built;try{input=inputFor(id,v,bg,klass);}catch(e){throw Error([id,v,bg,klass,e.message].join(' / '));}const snapshot=JSON.stringify(input);try{built=M.create(input,T);}catch(e){throw Error([id,v,bg,klass,e.message].join(' / '));}
  assert.ok(S.valid(built.character));assert.equal(JSON.stringify(input),snapshot);assert.equal(built.character.features.race.source,A.options(id,v).source);count++;
 }assert.equal(JSON.stringify(D),before);assert.equal(count,leaves.length*Object.keys(B.all).length*Object.keys(R.classes).length);
});
test('tortle: CA 17 sin DES, escudo +2 y garras; autognomo sin armadura 13 + DES',()=>{
 const tortle=inputFor('tortle');let p=M.create(tortle,T).character;assert.equal(p.armorClass,19);assert.equal(p.attacks.find(a=>a.id==='tortle-claws').damageDie,4);
 tortle.shield=false;assert.equal(M.create(tortle,T).character.armorClass,17);
 const auto=inputFor('autognome','','sailor','wizard');p=M.create(auto,T).character;assert.equal(p.armorClass,13+R.modifier(p.abilities.dex));assert.equal(p.features.race.creatureType,'construct');assert.equal(p.tools.length,4);
});
test('dhampiro usa CON para el mordisco y guarda trepar; renacido resiste veneno',()=>{
 const p=M.create(inputFor('dhampir'),T).character;assert.equal(p.attacks.find(a=>a.id==='vampiric-bite').ability,'con');assert.equal(p.features.race.climbFt,35);assert.equal(p.speedFt,35);assert.equal(p.features.race.size,'small');assert.equal(p.features.race.skills.length,2);
 assert.ok(M.create(inputFor('reborn'),T).character.features.race.resistances.includes('poison'));
});
test('aumentos flexibles: modos exclusivos, tres distintos y límite de 20 tras origen',()=>{
 const input=inputFor('plasmoid');input.raceChoices.bonusMode='three-one';input.raceChoices.abilities=['con','int','wis'];assert.doesNotThrow(()=>M.create(input,T));
 input.raceChoices.abilities=['con','con','wis'];assert.throws(()=>M.create(input,T),/DND_RACE_FLEXIBLE_ABILITIES/);
 input.raceChoices.abilities=[];input.raceChoices.bonusMode='two-one';input.raceChoices.plusOne='str';assert.throws(()=>M.create(input,T),/DND_RACE_FLEXIBLE_ABILITIES/);
 input.raceChoices.plusOne='dex';input.method='custom';input.customNote='Valores acordados';input.abilities.str=19;assert.throws(()=>M.create(input,T),/DND_RACE_MAX_ABILITY/);
});
test('Mordenkainen reemplaza legado tiefling; temporadas y psiónica conservan recuperación',()=>{
 const glasya=inputFor('tiefling','glasya'),r=A.resolve(glasya,{level:5});assert.deepEqual(r.bonuses,{cha:2,dex:1});assert.equal(r.spells[0].id,'minor-illusion');assert.ok(!r.traits.includes('infernal-legacy'));assert.equal(r.spells.length,3);
 const mammon=A.resolve(inputFor('tiefling','mammon'),{level:5});assert.equal(mammon.spells[1].recovery,'short-or-long-rest');
 const eladrin=A.resolve(inputFor('elf','eladrin'));assert.equal(eladrin.season,'autumn');assert.equal(eladrin.source,'mtof');
 const gith=inputFor('gith','githyanki');gith.raceChoices.trainingKind='tool';gith.raceChoices.tools=['navigators'];gith.raceChoices.skills=[];assert.doesNotThrow(()=>A.resolve(gith));assert.ok(A.resolve(gith).armor.includes('medium'));
 const zerai=A.resolve(inputFor('gith','githzerai'),{level:5});assert.equal(zerai.spells[1].id,'shield');assert.equal(zerai.spells[1].ability,'wis');
});
test('habilidades de trasfondo elegibles, idioma exótico, paquete y moneda de plata reales',()=>{
 const input=inputFor('tortle','','haunted-one');let p=M.create(input,T).character;assert.equal(p.inventory.coins.sp,1);assert.equal(p.inventory.coins.gp,0);assert.equal(p.inventory.items.find(i=>i.id==='wooden-stake').quantity,3);assert.equal(p.inventory.items.find(i=>i.id==='torch').quantity,13);
 input.backgroundChoices.skills=['arcana','arcana'];assert.throws(()=>M.create(input,T),/DND_BACKGROUND_SKILLS_INVALID/);
 input.backgroundChoices.skills=['arcana','investigation'];input.backgroundChoices.languages=['gith','gnomish'];assert.throws(()=>M.create(input,T),/DND_BACKGROUND_EXOTIC_LANGUAGE/);
});
test('Spelljammer concede Dureza real y registra las elecciones de Iniciado en la magia',()=>{
 const input=inputFor('giff','','wildspacer');const p=M.create(input,T).character;assert.equal(p.maxHp,10+R.modifier(p.abilities.con)+2);assert.equal(p.features.backgroundFeats[0].id,'tough');
 const drifter=inputFor('hexblood','','astral-drifter'),d=M.create(drifter,T).character;assert.equal(d.features.background.spells.length,3);assert.equal(d.features.background.spells[2].id,'bless');assert.equal(d.features.background.spells[2].ability,'wis');
 drifter.backgroundChoices.spells.cantrips=['guidance','guidance'];assert.throws(()=>M.create(drifter,T),/DND_BACKGROUND_SPELLS_INVALID/);
});
test('libro, tamaño, elecciones y monedas persisten al guardar/cargar',()=>{
 const character=M.create(inputFor('thri-kreen','','haunted-one','wizard'),T).character,map={__dndCharacter:{sheet:character}},state=Save.initial(map),saved=Save.capture(state,map),restored=Save.restore(saved.world,saved.rules.data,map);
 assert.deepEqual(restored.dnd.player,character);assert.equal(restored.dnd.player.features.race.creatureType,'monstrosity');assert.equal(restored.dnd.player.inventory.coins.sp,1);
});
test('carga de suplementos antes de catálogos en juego, visualizador y sesión',()=>{
 for(const path of ['index.html','tests/fixtures/dnd-creator-preview.html']){const html=fs.readFileSync(path,'utf8');assert.ok(html.indexOf('fh-dnd-supplements.js')<html.indexOf('fh-dnd-races.js'));assert.ok(html.indexOf('fh-dnd-supplement-strings.js')<html.indexOf('fh-dnd-background-strings.js'));}
 const hook=fs.readFileSync('juego/core/fh-multimode-save-hook.js','utf8');assert.match(hook,/fh-dnd-supplement-strings\.js/);
});
test('herramientas repetidas de autognomo y trasfondo se sustituyen sin perder competencias',()=>{
 const input=inputFor('autognome','','investigator');input.raceChoices.tools=['thieves','disguise'];assert.throws(()=>M.create(input,T),/DND_BACKGROUND_TOOL_REPLACEMENTS/);
 input.backgroundChoices.toolReplacements=['navigators','herbalism'];const p=M.create(input,T).character;assert.deepEqual(new Set(p.tools),new Set(['thieves','disguise','navigators','herbalism']));
});
