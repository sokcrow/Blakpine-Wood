'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const D='../juego/rules/dnd/',F=require(D+'fh-dnd-feats.js'),A=require(D+'fh-dnd-races.js'),M=require(D+'fh-dnd-creator-model.js'),K=require(D+'fh-dnd-starting-equipment.js'),S=require(D+'fh-dnd-sheet.js'),C=require(D+'fh-dnd-capacities.js'),R=require(D+'fh-dnd-rules.js'),T=require(D+'fh-dnd-rules-strings.js'),FT=require(D+'fh-dnd-feat-strings.js');
function lineage(id='tough',choices={}){
 const p={...M.initial({ancestryRules:'2014',backgroundRules:'2014',startingEquipment:true}),name:'Linaje',classId:'fighter',speciesId:'custom-lineage',backgroundId:'sailor',raceChoices:{abilities:[],languages:['elvish'],skills:[],tools:[],size:'small',plusTwo:'str',variableTrait:'darkvision'},featSelections:[{id,choices}],skills:['acrobatics','history'],armorId:'chain',shield:true,weaponId:'battleaxe'};
 p.equipmentChoices=K.defaults('fighter','sailor');p.equipmentChoices.weapons.picks=['battleaxe'];return p;
}
test('las 30 dotes de suplementos tienen fuente, requisitos, texto y elecciones resolubles',()=>{
 assert.equal(Object.values(F.catalog).filter(d=>d.source==='tasha').length,15);assert.equal(Object.values(F.catalog).filter(d=>d.source==='xanathar').length,15);
 for(const [id,d]of Object.entries(F.catalog).filter(([,d])=>['tasha','xanathar'].includes(d.source))){
  const species=d.races?.[0]||(d.requires==='dwarf-or-small'?'gnome':'human'),base=A.catalog[species],sub=d.subraces?.[0]||Object.keys(base.variants||{})[0]||'';
  const race=A.options(species,sub),skills=['arcana','history'];const c={ability:d.abilities?.[0],skill:'acrobatics',expertise:'history',tool:'cooks',language:'abyssal',cantrip:F.cantripLists[d.cantripList]?.[0],spell:F.spellLists[d.spellList]?.[0],style:'archery',invocation:'eldritch-sight',metamagic:['subtle','twinned']};
  const context={race,classId:d.requires==='martial'?'fighter':'wizard',scores:{str:10,dex:10,con:10,int:10,wis:10,cha:10},skills};
  const result=F.resolve({id,choices:c},context);assert.equal(result.id,id);assert.ok(FT.names[id]);assert.ok(FT.copy[id]);assert.equal(result.source,d.source);
 }
});
test('linaje personalizado concede exactamente una dote y aplica PG y atributos sin mutar el input',()=>{
 const input=lineage(),before=JSON.stringify(input),p=M.create(input,T).character;assert.ok(S.valid(p));assert.equal(p.abilities.str,17);assert.equal(p.hp,13);assert.equal(p.features.race.size,'small');assert.equal(p.senses.darkvisionFt,60);assert.equal(p.inventory.coins.gp,10);assert.equal(JSON.stringify(input),before);
 input.featSelections=[];assert.throws(()=>M.create(input,T),/DND_FEAT_COUNT/);input.featSelections=[{id:'prodigy'}];assert.throws(()=>M.create(input,T),/DND_FEAT_PREREQUISITE/);
 input.featSelections=[{id:'tough'},{id:'tough'}];assert.throws(()=>M.create(input,T),/DND_FEAT_COUNT/);
});
test('rasgo variable concede una habilidad o visión, sin suplantar otro tipo racial',()=>{
 const input=lineage();input.raceChoices.variableTrait='skill';input.raceChoices.skills=['arcana'];const p=M.create(input,T).character;assert.equal(p.senses.darkvisionFt,0);assert.ok(p.skillProficiencies.includes('arcana'));assert.ok(!F.eligible('elven-accuracy',{race:p.features.race,classId:'fighter'}));
 input.raceChoices.variableTrait='';assert.throws(()=>M.create(input,T),/DND_TASHA_VARIABLE_TRAIT/);
});
test('redistribución conserva +2/+2 del enano de montaña y +1 humano, nunca suma al original',()=>{
 const input={speciesId:'dwarf',subraceId:'mountain',raceChoices:{originMode:'tasha',originAbilities:['int','cha'],abilities:[],languages:[],tools:['smiths'],skills:[]}};
 const race=A.resolve(input);assert.deepEqual(race.bonuses,{int:2,cha:2});assert.deepEqual(race.languages,['common','dwarvish']);
 input.raceChoices.originAbilities=['int','int'];assert.throws(()=>A.resolve(input),/DND_TASHA_ABILITY_CHOICES/);
 const h=A.options('human','',{originMode:'tasha'});assert.deepEqual(A.abilityBonuses(h,{originAbilities:R.abilities}),{str:1,dex:1,con:1,int:1,wis:1,cha:1});
});
test('experto en habilidades añade pericia sin borrar las existentes y recalcula CON/PG',()=>{
 const input=lineage('skill-expert',{ability:'con',skill:'arcana',expertise:'arcana'}),p=M.create(input,T).character;assert.equal(p.abilities.con,14);assert.equal(p.hp,12);assert.ok(p.expertise.includes('arcana'));assert.equal(S.bonus(p,'skill','arcana'),R.modifier(p.abilities.int)+4);
 input.featSelections[0].choices.skill='athletics';assert.throws(()=>M.create(input,T),/DND_FEAT_SKILL_DUPLICATE/);
});
test('dotes no aumentan por encima de 20 y rechazan características o razas falsas',()=>{
 const input=lineage('telepathic',{ability:'int'});input.method='custom';input.customNote='Acordado con DM';input.abilities.int=20;assert.throws(()=>M.create(input,T),/DND_FEAT_ABILITY_CAP/);
 assert.ok(!F.eligible('eldritch-adept',{race:A.options('human'),classId:'fighter'}));assert.ok(!F.eligible('fighting-initiate',{race:A.options('human'),classId:'wizard'}));
});
test('toques mágico y telepatía guardan conjuros/CD y recuperaciones independientes',()=>{
 const p=M.create(lineage('fey-touched',{ability:'wis',spell:'bless'}),T).character,sp=p.features.feats[0].spells;assert.equal(p.abilities.wis,11);assert.deepEqual(sp.map(x=>x.id),['misty-step','bless']);assert.ok(sp.every(x=>x.dc===10&&x.slotCasting));
 let used=C.spend(p,'feat:fey-touched:misty-step');assert.equal(C.balances(used)[0].remaining,0);assert.equal(C.balances(used)[1].remaining,1);assert.throws(()=>C.spend(used,'feat:fey-touched:misty-step'),/DND_CAPACITY_EMPTY/);
 assert.equal(C.balances(C.recover(used,'short-rest'))[0].remaining,0);assert.equal(C.balances(C.recover(used,'long-rest'))[0].remaining,1);assert.equal(C.balances(p)[0].remaining,1);assert.ok(S.valid(JSON.parse(JSON.stringify(used))));
});
test('recuperación respeta descanso corto, largo e iniciativa sin regenerar objetos ni PG',()=>{
 const p=M.create(lineage(),T).character;p.features.race.breath={uses:1,recovery:'short-or-long-rest'};p.features.feats.push({id:'second-chance',resource:{uses:1,recovery:'initiative-or-rest'}});
 let used=C.spend(C.spend(p,'race:breath'),'feat:second-chance');const next=C.recover(used,'initiative');assert.equal(C.balances(next).find(x=>x.key==='race:breath').remaining,0);assert.equal(C.balances(next).find(x=>x.key==='feat:second-chance').remaining,1);assert.equal(next.hp,p.hp);assert.deepEqual(next.inventory,p.inventory);
 assert.throws(()=>C.spend(p,'nonexistent'),/DND_CAPACITY_INVALID/);used.features.capacityUses['race:breath']=-1;assert.throws(()=>C.balances(used),/DND_CAPACITY_INVALID/);
});
test('metamagia no admite duplicados y los puntos solo se recuperan al descansar largo',()=>{
 const context={race:A.options('human'),classId:'wizard',scores:{str:10,dex:10,con:10,int:15,wis:10,cha:10}};
 assert.throws(()=>F.resolve({id:'metamagic-adept',choices:{metamagic:['subtle','subtle']}},context),/DND_FEAT_CHOICES/);
 const result=F.resolve({id:'metamagic-adept',choices:{metamagic:['subtle','twinned']}},context);assert.equal(result.resource.uses,2);assert.equal(result.resource.restriction,'metamagic-only');
});

test('Agilidad de los bajitos incrementa movimiento, atributo y habilidad',()=>{
 const input=lineage('squat-nimbleness',{ability:'dex',skill:'acrobatics'});input.skills=['history','insight'];const p=M.create(input,T).character;assert.equal(p.speedFt,35);assert.equal(p.abilities.dex,15);assert.ok(p.skillProficiencies.includes('acrobatics'));
});
test('los nuevos recursos se cargan antes del creador y el motor en los tres puntos de entrada',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 for(const path of ['index.html','tests/fixtures/dnd-creator-preview.html']){const text=fs.readFileSync(path,'utf8');assert.ok(text.indexOf('fh-dnd-feats.js')<text.indexOf('fh-dnd-creator-model.js'));assert.ok(text.includes('fh-dnd-capacities.js'));}
 const hook=fs.readFileSync('juego/core/fh-multimode-save-hook.js','utf8');assert.ok(hook.indexOf("'rules/dnd/fh-dnd-capacities.js'")<hook.indexOf("'rules/dnd/fh-dnd-engine.js'"));
 const globals={};for(const file of ['fh-dnd-rules.js', 'fh-dnd-content-2014.js', 'fh-dnd-extra-spell-data.js', 'fh-dnd-supplements.js', 'fh-dnd-backgrounds.js', 'fh-dnd-starting-equipment.js', 'fh-dnd-feats.js', 'fh-dnd-origin-culture.js', 'fh-dnd-races.js', 'fh-dnd-ability-methods.js', 'fh-dnd-capacities.js', 'fh-dnd-sheet.js', 'fh-dnd-subclasses.js', 'fh-dnd-progression.js', 'fh-dnd-creator-model.js'])vm.runInNewContext(fs.readFileSync('juego/rules/dnd/'+file,'utf8'),globals);assert.ok(globals.FHDndCreatorModel.create(lineage(),T).character);
});

test('humano variante reemplaza +1 a todo, permite CAR y aplica Prodigio con sus elecciones',()=>{
 const input=lineage('prodigy',{skill:'arcana',expertise:'history',tool:'cooks',language:'draconic'});input.speciesId='human';input.subraceId='variant-human';input.raceChoices={abilities:['str','cha'],languages:['elvish'],skills:['stealth'],tools:[]};const p=M.create(input,T).character;
 assert.equal(p.abilities.str,16);assert.equal(p.abilities.cha,9);assert.equal(p.abilities.dex,14);assert.ok(p.expertise.includes('history'));assert.ok(p.tools.includes('cooks'));assert.ok(p.languages.includes('draconic'));assert.ok(p.skillProficiencies.includes('stealth'));
 input.featSelections=[];assert.throws(()=>M.create(input,T),/DND_FEAT_COUNT/);
});

test('no duplica Dureza concedida por el trasfondo',()=>{
 const input=lineage();input.backgroundId='wildspacer';input.skills=['acrobatics','history'];input.equipmentChoices=K.defaults('fighter','wildspacer');input.equipmentChoices.weapons.picks=['battleaxe'];assert.throws(()=>M.create(input,T),/DND_FEAT_DUPLICATE/);
});

test('el guardado rechaza saldos de capacidad alterados antes de entrar al motor',()=>{
 const p=M.create(lineage('fey-touched',{ability:'wis',spell:'bless'}),T).character;p.features.capacityUses={'feat:fey-touched:misty-step':2};assert.equal(S.valid(p),false);p.features.capacityUses={'feat:fey-touched:misty-step':-1};assert.equal(S.valid(p),false);p.features.capacityUses={'feat:fey-touched:misty-step':1};assert.equal(S.valid(p),true);
});

test('humano variante limita sus aumentos raciales a 20 incluso con Dureza',()=>{
 const input=lineage();input.speciesId='human';input.subraceId='variant-human';input.method='custom';input.customNote='Acordado con DM';input.abilities.str=20;input.raceChoices={abilities:['str','cha'],languages:['elvish'],skills:['stealth'],tools:[]};assert.throws(()=>M.create(input,T),/DND_RACE_MAX_ABILITY/);
});
test('un uso gastado se mantiene al reabrir con la ficha, incluso si cambia de nombre',()=>{
 const Save=require(D+'fh-dnd-save-adapter.js'),Combat=require(D+'fh-dnd-combat.js');
 const input=lineage('fey-touched',{ability:'wis',spell:'bless'}),p=M.create(input,T).character;
 const key='feat:fey-touched:misty-step',balance=c=>C.balances(c).find(b=>b.key===key).remaining;
 const game={dnd:Combat.initialState(C.spend(p,key))};
 const snapshot=JSON.parse(JSON.stringify(Save.capture(game,{})));
 const newSheet=M.create({...input,name:'Otro nombre',featSelections:[{id:'fey-touched',choices:{ability:'wis',spell:'bane'}}]},T).character;
 const reopened=Save.restore(snapshot.world,snapshot.rules.data,{__dndCharacter:{sheet:newSheet}}).dnd.player;
 assert.equal(reopened.name,'Otro nombre');assert.equal(balance(reopened),0);
 assert.equal(balance(C.recover(reopened,'short-rest')),0);assert.equal(balance(C.recover(reopened,'long-rest')),1);
 assert.ok(C.balances(reopened).some(b=>b.id==='bane'&&b.remaining===1));
 assert.ok(!C.balances(reopened).some(b=>b.id==='bless'));
});
test('Duelista aplica al arma empuñada elegible después de cambiarla con escudo',()=>{
 const input=lineage('fighting-initiate',{style:'dueling'});
 input.equipmentChoices.backup={option:'handaxe',picks:[]};
 const p=M.create(input,T).character;
 assert.equal(S.attack(p).damageBonus,5);
 p.activeAttackId='handaxe';assert.equal(S.attack(p).damageBonus,5);
 assert.equal(S.attack(p,'battleaxe').damageBonus,3);
 assert.equal(S.attack(p,'handaxe',{offHand:true}).damageBonus,0);
});
