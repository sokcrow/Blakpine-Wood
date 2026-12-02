'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const V=require('../juego/rules/dnd/fh-dnd-ability-methods.js'),B=require('../juego/rules/dnd/fh-dnd-backgrounds.js'),A=require('../juego/rules/dnd/fh-dnd-races.js'),M=require('../juego/rules/dnd/fh-dnd-creator-model.js'),R=require('../juego/rules/dnd/fh-dnd-rules.js'),S=require('../juego/rules/dnd/fh-dnd-sheet.js'),T=require('../juego/rules/dnd/fh-dnd-rules-strings.js'),BT=require('../juego/rules/dnd/fh-dnd-background-strings.js');
function inputFor(speciesId='human',subraceId='',backgroundId='sage',classId='fighter'){
 const i={...M.initial({ancestryRules:'2014',backgroundRules:'2014'}),name:'Ficha de prueba',speciesId,subraceId,backgroundId,classId};
 const race=A.options(speciesId,subraceId);i.raceChoices.abilities=race.abilityChoices?['dex','con']:[];i.raceChoices.languages=A.languages.filter(k=>!race.languages.includes(k)).slice(0,race.extraLanguages);i.raceChoices.tools=race.toolChoices?['smiths']:[];i.raceChoices.cantrip=race.cantripChoice?'fire-bolt':'';i.raceChoices.ancestry=speciesId==='dragonborn'?'red':'';
 const resolved=A.resolve({...i,raceChoices:{...i.raceChoices,skills:race.skillChoices?['arcana','history']:[]}}),bg=B.options(backgroundId);i.backgroundChoices.languages=A.languages.filter(k=>!resolved.languages.includes(k)).slice(0,bg.languageCount);i.backgroundChoices.tools=bg.toolSlots.map(group=>B.toolGroups[group].find(k=>!resolved.tools.includes(k)&&!bg.tools.includes(k)));
 const ctx=M.skillContext(i);i.skills=R.classes[classId].skills.filter(k=>!ctx.fixed.includes(k)).slice(0,R.classes[classId].skillCount);
 const used=[...ctx.fixed,...i.skills];i.raceChoices.skills=R.skillIds.filter(k=>!used.includes(k)).slice(0,race.skillChoices);used.push(...i.raceChoices.skills);i.raceSkillReplacements=R.skillIds.filter(k=>!used.includes(k)).slice(0,ctx.duplicates);used.push(...i.raceSkillReplacements);i.expertise=classId==='rogue'?used.slice(0,2):[];return i;
}
test('4 métodos; 4d6 descarta exactamente un mínimo, también con empates',()=>{
 assert.deepEqual(V.methods,['point-buy','rolled-4d6','standard-array','custom']);
 assert.deepEqual(V.result([6,1,5,3]),{dice:[6,1,5,3],discardIndex:1,value:14});
 assert.deepEqual(V.result([2,2,6,6]),{dice:[2,2,6,6],discardIndex:0,value:14});assert.equal(V.result([1,1,1,1]).value,3);assert.equal(V.result([6,6,6,6]).value,18);
 const dice=[6,4,3,1,5,5,5,2,6,6,2,1,4,4,3,2,6,6,6,1,2,2,1,1];let n=0;
 const rolls=V.generate(()=>((dice[n++]-1)+.1)/6);assert.equal(n,24);assert.equal(rolls.length,6);assert.deepEqual(rolls.map(r=>r.value),[13,15,14,11,18,5]);assert.throws(()=>V.generate(()=>1),/DND_RANDOM_INVALID/);
});
test('asignación 4d6 debe conservar resultados y auditoría, incluidos repetidos',()=>{
 const rolls=Array.from({length:6},()=>V.result([4,4,4,4])),scores=Object.fromEntries(R.abilities.map(k=>[k,12]));
 assert.equal(V.validate(scores,'rolled-4d6',{rolls}).remaining,0);scores.str=13;assert.throws(()=>V.validate(scores,'rolled-4d6',{rolls}),/DND_ABILITY_ASSIGNMENT_INVALID/);scores.str=12;rolls[0].value=18;assert.throws(()=>V.validate(scores,'rolled-4d6',{rolls}),/DND_ABILITY_DICE_INVALID/);assert.throws(()=>V.validate(scores,'rolled-4d6'),/DND_ABILITY_ROLLS_REQUIRED/);
});
test('puntos y matriz conservan las reglas; personalizados requieren criterio y rango válido',()=>{
 const standard={str:15,dex:14,con:13,int:12,wis:10,cha:8};assert.equal(V.validate(standard,'standard-array').remaining,0);
 const points={str:15,dex:15,con:15,int:8,wis:8,cha:8};assert.equal(V.validate(points,'point-buy').remaining,0);
 const custom={str:18,dex:18,con:18,int:18,wis:18,cha:18};assert.throws(()=>V.validate(custom,'custom'),/DND_CUSTOM_NOTE_REQUIRED/);assert.equal(V.validate(custom,'custom',{customNote:'Valores indicados por el DM'}).authenticated,false);
 for(const n of [0,31,2.5,NaN])assert.throws(()=>V.validate({...custom,str:n},'custom',{customNote:'DM'}),/DND_CUSTOM_ABILITIES_INVALID/);
});
test('13 trasfondos × 14 orígenes × 13 clases: elecciones, competencias, idioma, equipo y fuente',()=>{
 assert.equal(Object.keys(B.catalog).length,13);const before=JSON.stringify(B.catalog);let count=0;
 for(const [race,base]of Object.entries(A.races))for(const sub of base.variants?Object.keys(base.variants):[''])for(const bg of Object.keys(B.catalog))for(const cls of Object.keys(R.classes)){
  const i=inputFor(race,sub,bg,cls),snapshot=JSON.stringify(i),p=M.create(i,T).character;count++;assert.ok(S.valid(p));assert.equal(p.features.background.edition,'2014');assert.equal(p.features.background.source,'phb-2014');assert.equal(p.features.background.featureResolution,'dm');assert.ok(BT.features[p.features.background.feature]);assert.ok(BT.names[bg]);assert.equal(new Set(p.skillProficiencies).size,p.skillProficiencies.length);assert.equal(new Set(p.languages).size,p.languages.length);assert.equal(new Set(p.tools).size,p.tools.length);assert.ok(p.features.background.equipment.every(id=>typeof id==='string'&&(BT.items[id]||BT.toolNames[id])));assert.equal(JSON.stringify(i),snapshot);
 }
 assert.equal(count,2366);assert.equal(JSON.stringify(B.catalog),before);
});
test('Erudito 2014 tiene dos idiomas, sin herramienta ni dote 2024; Marinero concede Atletismo',()=>{
 const p=M.create(inputFor(),T).character;assert.equal(p.features.background.languages.length,2);assert.deepEqual(p.features.background.tools,[]);assert.ok(!p.tools.includes('calligrapher'));assert.equal(p.features.creation.references.backgroundFeat,null);
 const s=M.create(inputFor('human','','sailor'),T).character;assert.ok(s.tools.includes('navigators'));assert.ok(s.tools.includes('vehicles-water'));assert.ok(s.skillProficiencies.includes('athletics'));assert.ok(!s.features.background.skills.includes('acrobatics'));
});
test('repetición racial/trasfondo se sustituye; no permite repetir idiomas o herramientas raciales',()=>{
 const i=inputFor('elf','wood','sailor');assert.equal(i.raceSkillReplacements.length,1);assert.ok(M.create(i,T));
 const lang=inputFor();lang.backgroundChoices.languages[0]='common';assert.throws(()=>M.create(lang,T),/DND_BACKGROUND_LANGUAGES_INVALID/);
 const tool=inputFor('dwarf','hill','guild-artisan');tool.backgroundChoices.tools=['smiths'];assert.throws(()=>M.create(tool,T),/DND_BACKGROUND_TOOLS_INVALID/);
 assert.throws(()=>B.options('__proto__'),/DND_BACKGROUND_UNKNOWN/);
});
test('4d6 y personalizados se guardan con procedencia; incrementos raciales siguen separados',()=>{
 const manager=require('../juego/assets/fh-dnd-character-manager.js'),data=new Map(),registry=manager.registry({getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)});
 for(const method of ['rolled-4d6','custom']){
  const i=inputFor();i.method=method;i.abilityRolls=V.generate(()=>.5);i.abilities=Object.fromEntries(R.abilities.map(k=>[k,method==='custom'?18:i.abilityRolls[0].value]));i.customNote='Acordado con DM';const p=M.create(i,T).character;registry.upsert({name:p.name,character:p});assert.deepEqual(registry.current().sheet.features.creation.input,i);assert.equal(p.abilities.str,i.abilities.str+1);
 }
 const bad=inputFor();bad.method='custom';bad.customNote='DM';bad.abilities=Object.fromEntries(R.abilities.map(k=>[k,30]));assert.throws(()=>M.create(bad,T),/DND_FINAL_ABILITIES_INVALID/);
});
test('recorrido anterior sigue sin cambios y los nuevos recursos cargan antes del modelo',()=>{
 const old={...M.initial(),name:'Anterior',classId:'fighter',speciesId:'dwarf',backgroundId:'sage',plusTwo:'int',plusOne:'con',skills:['athletics','perception']};assert.ok(S.valid(M.create(old,T).character));assert.ok(!M.create(old,T).character.features.background);
 for(const path of ['index.html','tests/fixtures/dnd-creator-preview.html']){const html=fs.readFileSync(path,'utf8');for(const file of ['fh-dnd-backgrounds.js','fh-dnd-background-strings.js','fh-dnd-ability-methods.js'])assert.ok(html.indexOf(file)>0&&html.indexOf(file)<html.indexOf('fh-dnd-creator-model.js'));}
});
