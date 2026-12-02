'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const D='../juego/rules/dnd/',F=require(D+'fh-dnd-feats.js'),A=require(D+'fh-dnd-races.js'),M=require(D+'fh-dnd-creator-model.js'),K=require(D+'fh-dnd-starting-equipment.js'),S=require(D+'fh-dnd-sheet.js'),C=require(D+'fh-dnd-capacities.js'),R=require(D+'fh-dnd-rules.js'),T=require(D+'fh-dnd-rules-strings.js'),FT=require(D+'fh-dnd-feat-strings.js');
function lineage(id='tough',choices={}){
 const p={...M.initial({ancestryRules:'2014',backgroundRules:'2014',startingEquipment:true}),name:'Linaje',classId:'fighter',speciesId:'custom-lineage',backgroundId:'sailor',raceChoices:{abilities:[],languages:['elvish'],skills:[],tools:[],size:'small',plusTwo:'str',variableTrait:'darkvision'},featSelections:[{id,choices}],skills:['acrobatics','history'],armorId:'chain',shield:true,weaponId:'battleaxe'};
 p.equipmentChoices=K.defaults('fighter','sailor');p.equipmentChoices.weapons.picks=['battleaxe'];return p;
}
test('las 30 dotes de suplementos tienen fuente, requisitos, texto y elecciones resolubles',()=>{
 assert.equal(Object.values(F.catalog).filter(d=>d.source==='tasha').length,15);assert.equal(Object.values(F.catalog).filter(d=>d.source==='xanathar').length,15);
 for(const [id,d]of Object.entries(F.catalog)){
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
