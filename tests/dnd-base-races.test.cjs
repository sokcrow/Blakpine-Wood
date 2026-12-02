'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../juego/rules/dnd/fh-dnd-races.js'),M=require('../juego/rules/dnd/fh-dnd-creator-model.js'),R=require('../juego/rules/dnd/fh-dnd-rules.js'),S=require('../juego/rules/dnd/fh-dnd-sheet.js'),C=require('../juego/rules/dnd/fh-dnd-combat.js'),T=require('../juego/rules/dnd/fh-dnd-rules-strings.js'),RT=require('../juego/rules/dnd/fh-dnd-race-strings.js');
function build(speciesId,subraceId='',classId='fighter',backgroundId='sage'){
 const input={...M.initial({ancestryRules:'2014'}),name:'Prueba',speciesId,subraceId,classId,backgroundId};
 const o=A.options(speciesId,subraceId),c=input.raceChoices;
 c.abilities=o.abilityChoices?['dex','con']:[];c.languages=A.languages.filter(id=>!o.languages.includes(id)).slice(0,o.extraLanguages);c.tools=o.toolChoices?['smiths']:[];c.ancestry=speciesId==='dragonborn'?'red':'';c.cantrip=o.cantripChoice?'fire-bolt':'';
 const ctx=M.skillContext(input);input.skills=R.classes[classId].skills.filter(id=>!ctx.fixed.includes(id)).slice(0,R.classes[classId].skillCount);
 const used=[...ctx.fixed,...input.skills];c.skills=R.skillIds.filter(id=>!used.includes(id)).slice(0,o.skillChoices);used.push(...c.skills);
 input.raceSkillReplacements=R.skillIds.filter(id=>!used.includes(id)).slice(0,ctx.duplicates);
 input.expertise=classId==='rogue'?[...used,...input.raceSkillReplacements].slice(0,2):[];
 return input;
}
test('9 razas y 14 orígenes: 12 clases × 4 trasfondos sin mutar catálogo ni elecciones',()=>{
 assert.equal(Object.keys(A.races).length,9);const before=JSON.stringify(A.races);let count=0;
 for(const [id,base]of Object.entries(A.races))for(const sub of base.variants?Object.keys(base.variants):['']){
  count++;assert.ok(RT.races[id]);if(sub)assert.ok(RT.variants[sub]);
  for(const cls of Object.keys(R.classes))for(const bg of Object.keys(R.backgrounds)){
   const input=build(id,sub,cls,bg),saved=JSON.stringify(input),{character:p}=M.create(input,T);
   assert.ok(S.valid(p),id+'/'+sub+'/'+cls+'/'+bg);assert.equal(new Set(p.skillProficiencies).size,p.skillProficiencies.length);
   assert.deepEqual(p.languages,A.resolve(input).languages);assert.equal(p.features.creation.references.backgroundFeat,null);
   for(const trait of p.features.race.traits)assert.ok(RT.traits[trait],trait);
   assert.equal(JSON.stringify(input),saved);assert.equal(p.features.race.edition,'2014');
  }
 }
 assert.equal(count,14);assert.equal(JSON.stringify(A.races),before);
});
test('aumentos raciales no acumulan trasfondo; humano estándar no gana habilidad 2024',()=>{
 const input=build('human');input.plusTwo='str';input.plusOne='con';const p=M.create(input,T).character;
 for(const id of R.abilities)assert.equal(p.abilities[id],input.abilities[id]+1);
 assert.equal(p.skillProficiencies.length,4);assert.equal(p.features.creation.references.raceRules,'2014');assert.deepEqual(p.senses,{darkvisionFt:0});
});
test('enanos: HP, armadura y velocidad sin penalización por FUE de armadura',()=>{
 const hill=M.create(build('dwarf','hill'),T).character,mountain=build('dwarf','mountain','wizard');
 assert.equal(hill.hp,10+S.modifier(hill.abilities.con)+1);assert.equal(hill.speedFt,25);assert.ok(hill.tools.includes('smiths'));
 mountain.armorId='half-plate';assert.equal(M.create(mountain,T).character.armorClass,17);
 const heavy=build('dwarf','mountain');heavy.abilities={str:8,dex:14,con:15,int:13,wis:12,cha:10};heavy.armorId='plate';assert.equal(M.create(heavy,T).character.speedFt,25);
 const human=build('human');human.abilities={str:8,dex:14,con:15,int:13,wis:12,cha:10};human.armorId='plate';assert.equal(M.create(human,T).character.speedFt,20);
});
test('elfos y gnomos: velocidad, sentidos, armas y magia racial',()=>{
 assert.equal(M.create(build('elf','wood'),T).character.speedFt,35);
 const drow=M.create(build('elf','drow'),T).character;assert.equal(drow.senses.darkvisionFt,120);assert.equal(drow.features.race.spells[0].id,'dancing-lights');
 const high=M.create(build('elf','high','wizard'),T).character;assert.ok(high.skillProficiencies.includes('perception'));assert.equal(high.features.race.spells[0].ability,'int');assert.equal(high.features.race.spells[0].dc,8+S.modifier(high.abilities.int)+2);
 const rock=M.create(build('gnome','rock'),T).character;assert.ok(rock.tools.includes('tinkers'));assert.equal(rock.features.race.size,'small');
 const input=build('elf','high','wizard');input.weaponId='longbow';assert.equal(M.create(input,T).character.attacks[0].proficient,true);
});
test('semielfo: aumentos y dos habilidades; semiorco: sustitución de Intimidación repetida',()=>{
 const half=M.create(build('half-elf'),T).character;assert.equal(half.abilities.cha,10);assert.equal(half.abilities.dex,15);assert.equal(half.abilities.con,14);assert.equal(half.skillProficiencies.length,6);
 const input=build('half-orc','','fighter','soldier');assert.equal(input.raceSkillReplacements.length,1);const p=M.create(input,T).character;assert.equal(p.skillProficiencies.length,5);
 input.raceSkillReplacements=[];assert.throws(()=>M.create(input,T),/DND_RACE_REPLACEMENT_INVALID/);
});
test('10 ascendencias: resistencia, área, CD y escala; magia ampliada por nivel',()=>{
 for(const [id,[type,save,shape]]of Object.entries(A.dragonAncestries)){
  const input=build('dragonborn');input.raceChoices.ancestry=id;const p=M.create(input,T).character,r=p.features.race;
  assert.deepEqual(r.resistances,[type]);assert.equal(r.breath.save,save);assert.equal(r.breath.shape,shape);assert.equal(r.breath.dc,8+S.modifier(p.abilities.con)+2);
  for(const [level,dice]of [[1,2],[6,3],[11,4],[16,5]])assert.equal(A.resolve(input,{level}).breath.damageCount,dice);
 }
 const input=build('tiefling');assert.deepEqual(A.resolve(input,{level:1}).spells.map(x=>x.id),['thaumaturgy']);
 const spells=A.resolve(input,{level:5}).spells;assert.equal(spells.length,3);assert.equal(spells.find(x=>x.id==='hellish-rebuke').spellLevel,2);assert.ok(spells.every(s=>s.resolution==='dm'));
});
test('resistencias raciales: ataques reales antes de absorber HP temporal',()=>{
 const victim=M.create(build('tiefling'),T).character;victim.hp=victim.maxHp=40;victim.temporaryHp=3;
 const actor=C.combatant({hp:20,damageType:'fire',damageDie:8}),state=C.initialState(victim);
 const result=C.evaluate({rulesetId:'dnd',action:'attack',actionId:'hit',actor:{kind:'creature',id:'enemy'},target:{kind:'player',id:'p'},dice:{hit:19,damage:[8],criticalDamage:[]}},{actor,target:victim},state);
 assert.equal(result.damage,4);assert.equal(result.temporaryHpDamage,3);assert.equal(result.hpDamage,1);assert.equal(victim.hp,40);
});
test('arma pesada 2014: desventaja por tamaño Pequeño, sin requisito de característica 2024',()=>{
 const small=build('halfling','stout');small.weaponId='greataxe';assert.equal(S.attack(M.create(small,T).character).disadvantage,true);
 const big=build('human');big.weaponId='greataxe';big.abilities={str:8,dex:15,con:14,int:13,wis:12,cha:10};assert.equal(S.attack(M.create(big,T).character).disadvantage,false);
});
test('rechaza subrazas, duplicados, idiomas, trucos y herramientas inválidos',()=>{
 assert.throws(()=>A.options('constructor'),/DND_RACE_UNKNOWN/);assert.throws(()=>A.options('elf','constructor'),/DND_SUBRACE_REQUIRED/);assert.throws(()=>A.options('human','hill'),/DND_SUBRACE_INVALID/);
 let i=build('half-elf');i.raceChoices.abilities=['cha','str'];assert.throws(()=>M.create(i),/DND_RACE_ABILITIES_INVALID/);
 i=build('human');i.raceChoices.languages=['common'];assert.throws(()=>M.create(i),/DND_RACE_LANGUAGES_INVALID/);
 i=build('half-elf');i.raceChoices.skills=[i.skills[0],'survival'];assert.throws(()=>M.create(i),/DND_RACE_SKILLS_INVALID/);
 i=build('elf','high');i.raceChoices.cantrip='wish';assert.throws(()=>M.create(i),/DND_RACE_CANTRIP_INVALID/);
 i=build('dwarf','hill');i.raceChoices.tools=[];assert.throws(()=>M.create(i),/DND_RACE_TOOLS_INVALID/);
 i=build('dragonborn');i.raceChoices.ancestry='constructor';assert.throws(()=>M.create(i),/DND_DRAGON_ANCESTRY_REQUIRED/);
});
test('registro conserva elecciones y no migra fichas anteriores',()=>{
 const manager=require('../juego/assets/fh-dnd-character-manager.js'),data=new Map(),store={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},registry=manager.registry(store);
 const input=build('elf','high'),p=M.create(input,T).character;registry.upsert({name:p.name,character:p});assert.deepEqual(registry.current().sheet,p);assert.deepEqual(registry.current().sheet.features.creation.input,input);
 const old=S.createPilot();old.name='Anterior';registry.upsert({name:old.name,character:old});assert.deepEqual(registry.current().sheet,old);assert.ok(!old.features.race);
});
test('catálogo y etiquetas cargan antes del creador en juego y visualizador',()=>{
 for(const path of ['index.html','tests/fixtures/dnd-creator-preview.html']){
  const html=fs.readFileSync(path,'utf8');assert.ok(html.indexOf('fh-dnd-races.js')<html.indexOf('fh-dnd-creator-model.js'));assert.ok(html.indexOf('fh-dnd-race-strings.js')<html.indexOf('fh-dnd-guided-creator.js'));
 }
 const hook=fs.readFileSync('juego/core/fh-multimode-save-hook.js','utf8');assert.ok(hook.includes('rules/dnd/fh-dnd-races.js'));assert.ok(hook.includes('rules/dnd/fh-dnd-race-strings.js'));
});
