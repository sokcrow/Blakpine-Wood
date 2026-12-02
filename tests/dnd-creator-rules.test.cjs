'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const R=require('../juego/rules/dnd/fh-dnd-rules.js'),M=require('../juego/rules/dnd/fh-dnd-creator-model.js'),S=require('../juego/rules/dnd/fh-dnd-sheet.js'),C=require('../juego/rules/dnd/fh-dnd-combat.js'),T=require('../juego/rules/dnd/fh-dnd-rules-strings.js');
function validInput(classId='fighter',speciesId='dwarf',backgroundId='sage'){
 const input={...M.initial(),name:'Prueba',classId,speciesId,backgroundId};
 input.plusTwo=R.backgrounds[backgroundId].abilities[0];input.plusOne=R.backgrounds[backgroundId].abilities[1];
 input.skills=R.classes[classId].skills.filter(id=>!R.backgrounds[backgroundId].skills.includes(id)).slice(0,R.classes[classId].skillCount);
 if(speciesId==='human')input.humanSkill=R.skillIds.find(id=>!input.skills.includes(id)&&!R.backgrounds[backgroundId].skills.includes(id));
 if(classId==='rogue')input.expertise=[...R.backgrounds[backgroundId].skills,...input.skills].slice(0,2);
 return input;
}
test('13 clases × 9 especies × 4 trasfondos: fichas base válidas y fuente sin mutaciones',()=>{
 assert.equal(Object.keys(R.classes).length,13);assert.equal(Object.keys(R.species).length,9);assert.equal(Object.keys(R.backgrounds).length,4);
 const original=JSON.stringify(R);
 for(const klass of Object.keys(R.classes))for(const species of Object.keys(R.species))for(const bg of Object.keys(R.backgrounds)){
  const input=validInput(klass,species,bg),before=JSON.stringify(input),result=M.create(input,T);
  assert.ok(S.valid(result.character),klass+' '+species+' '+bg);
  assert.equal(result.character.hitDice.sides,R.classes[klass].hitDie);assert.equal(result.character.level,1);
  assert.deepEqual(result.character.saveProficiencies,R.classes[klass].saves);
  assert.equal(result.character.skillProficiencies.length,R.classes[klass].skillCount+2+(species==='human'?1:0));
  assert.equal(JSON.stringify(input),before);
 }assert.equal(JSON.stringify(R),original);
});
test('competencia central: niveles, pericia, media competencia y VD no se suman dos veces',()=>{
 for(const [level,bonus]of [[1,2],[4,2],[5,3],[8,3],[9,4],[13,5],[17,6],[20,6]])assert.equal(S.proficiency(level),bonus);
 assert.equal(R.proficiencyFor({level:5,mode:'expertise'}),6);assert.equal(R.proficiencyFor({level:5,mode:'half'}),1);
 assert.equal(R.proficiencyFor({challengeRating:30}),9);assert.equal(R.proficiencyFor({challengeRating:.125}),2);
 assert.throws(()=>R.proficiencyFor({challengeRating:1.5}),/DND_CR_INVALID/);
 assert.throws(()=>R.proficiency(0),/DND_LEVEL_INVALID/);
});
test('CA: ligera, media con DES negativa, pesada, escudo y fórmulas exclusivas',()=>{
 assert.equal(R.armorClass({armorId:'leather',dexterity:16}).value,14);
 assert.equal(R.armorClass({armorId:'breastplate',dexterity:8}).value,13);
 assert.equal(R.armorClass({armorId:'breastplate',dexterity:18,shield:true}).value,18);
 assert.equal(R.armorClass({armorId:'plate',dexterity:8,shield:true}).value,20);
 assert.equal(R.armorClass({mode:'barbarian',dexterity:14,constitution:16,shield:true}).value,17);
 assert.equal(R.armorClass({mode:'monk',dexterity:16,wisdom:16}).value,16);
 assert.throws(()=>R.armorClass({mode:'monk',shield:true}),/DND_MONK_SHIELD/);
 assert.equal(R.armorClass({mode:'mage-armor',dexterity:14}).value,15);
 assert.equal(R.armorClass({mode:'natural',base:17}).value,17);
});
test('DG de jugador: máximo inicial, PG fijos/tirados, mínimo por nivel y bono del enano',()=>{
 assert.equal(R.playerHitDice({classId:'fighter',level:1,constitution:14}).hp,12);
 assert.equal(R.playerHitDice({classId:'fighter',level:3,constitution:14}).hp,28);
 assert.equal(R.playerHitDice({classId:'wizard',level:3,constitution:1,method:'rolled',rolls:[1,2]}).hp,3);
 assert.equal(R.playerHitDice({classId:'fighter',level:3,constitution:14,extraPerLevel:1}).hp,31);
 assert.throws(()=>R.playerHitDice({classId:'fighter',level:3,constitution:14,method:'rolled',rolls:[9]}),/DND_HP_ROLLS_INVALID/);
});
test('DG de monstruo: tamaño, CON por dado, media/tirada e integración real en combatant',()=>{
 const hitDice={size:'medium',count:2};const abilities={str:10,dex:10,con:12,int:10,wis:10,cha:10};
 const monster=C.combatant({hitDice,abilities});assert.equal(monster.hp,11);assert.equal(monster.hitDice.sides,8);assert.ok(C.validCombatant(monster));
 monster.hp=3;assert.ok(C.validCombatant(monster));
 const saved=JSON.parse(JSON.stringify(monster));assert.ok(C.validCombatant(saved));
 assert.equal(R.monsterHitDice({...hitDice,constitution:12,method:'rolled',rolls:[3,4]}).hp,9);
 assert.throws(()=>C.combatant({hitDice,abilities,hp:20}),/DND_MONSTER_HP_CONFLICT/);
 saved.hitDice.sides=12;assert.equal(C.validCombatant(saved),false);
 assert.equal(C.combatant().hp,8,'NPC antiguos sin DG conservan su comportamiento');
});
test('glosario: alias en ambos idiomas y variantes estables',()=>{
 for(const alias of ['AC','CA','Armor Class','clase de armadura'])assert.equal(R.term(alias).id,'armor-class');
 for(const alias of ['HD','Hit Die','dados de golpe'])assert.equal(R.term(alias).id,'hit-dice');
 assert.equal(R.term('Proficiency Bonus').id,'proficiency');assert.equal(R.term('inexistente'),null);
 for(const id of Object.keys(R.terms))assert.ok(T.terms[id].description&&T.terms[id].formula);
});
test('elecciones inválidas: atributos repetidos, compra excesiva, aumentos, competencias y equipo',()=>{
 const input=validInput();
 assert.throws(()=>M.create({...input,abilities:{...input.abilities,str:14}},T),/DND_STANDARD_ARRAY_INVALID/);
 assert.throws(()=>R.abilityBudget(Object.fromEntries(R.abilities.map(k=>[k,15])),'point-buy'),/DND_POINT_BUY_OVER_BUDGET/);
 assert.throws(()=>M.create({...input,plusOne:input.plusTwo},T),/DND_BACKGROUND_BONUS_INVALID/);
 assert.throws(()=>M.create({...input,skills:[]},T),/DND_CLASS_SKILLS_INVALID/);
 assert.throws(()=>M.create({...validInput('wizard'),armorId:'plate'},T),/DND_ARMOR_TRAINING/);
 assert.throws(()=>M.create({...input,defenseMode:'monk'},T),/DND_BUILD_DEFENSE_INVALID/);
 assert.throws(()=>M.create({...validInput('wizard'),weaponId:'greataxe'},T),/DND_WEAPON_UNKNOWN/);
});
test('pícaro: pericia opera en ficha; monje aplica DES a su arma y DG marcial d6',()=>{
 const rogue=M.create(validInput('rogue'),T).character;
 for(const id of rogue.expertise)assert.equal(S.bonus(rogue,'skill',id),S.modifier(rogue.abilities[S.SKILLS[id]])+4);
 const input=validInput('monk');input.abilities={str:8,dex:15,con:14,int:10,wis:13,cha:12};input.weaponId='unarmed';input.defenseMode='monk';
 const monk=M.create(input,T).character;assert.equal(S.attack(monk).hitDie,20);assert.equal(monk.attacks[0].ability,'dex');assert.equal(S.attack(monk).damageDie,6);
});
test('perfiles nuevos y monstruos con DG conservan el sobre de guardado v1',()=>{
 const adapter=require('../juego/rules/dnd/fh-dnd-save-adapter.js');
 const state={dnd:C.initialState(M.create(validInput(),T).character),clock:{year:2026,month:11,day:29,minutes:480}};
 state.dnd.actors.enemy=C.combatant({hitDice:{size:'large',count:3}});
 const data=JSON.parse(JSON.stringify(adapter.capture(state,{})));
 const result=adapter.restore(data.world,data.rules.data,{});
 assert.deepEqual(result.dnd,state.dnd);assert.deepEqual(result.clock,state.clock);
 assert.equal(data.rules.rulesetVersion,1);
});
test('el asistente rechaza niveles incompatibles, IDs del prototipo y fórmulas de CA combinadas',()=>{
 assert.throws(()=>M.create({...validInput(),level:5},T),/DND_GUIDED_LEVEL_ONE_ONLY/);
 assert.throws(()=>M.create({...validInput(),classId:'__proto__'},T),/DND_CLASS_UNKNOWN/);
 assert.throws(()=>M.create({...validInput(),speciesId:'constructor'},T),/DND_SPECIES_UNKNOWN/);
 assert.throws(()=>M.create({...validInput(),weaponId:'__proto__'},T),/DND_WEAPON_UNKNOWN/);
 assert.throws(()=>R.armorClass({mode:'barbarian',armorId:'plate'}),/DND_AC_FORMULA_CONFLICT/);
});
test('carga real: reglas antes de ficha, modelo antes de interfaz y asistente antes del gestor',()=>{
 const fs=require('node:fs'),html=fs.readFileSync('index.html','utf8');
 assert.ok(html.indexOf('fh-dnd-rules.js?')<html.indexOf('fh-dnd-sheet.js?'));
 assert.ok(html.indexOf('fh-dnd-sheet.js?')<html.indexOf('fh-dnd-creator-model.js?'));
 assert.ok(html.indexOf('fh-dnd-creator-model.js?')<html.indexOf('fh-dnd-guided-creator.js?'));
 assert.ok(html.indexOf('fh-dnd-guided-creator.js?')<html.indexOf('fh-dnd-character-manager.js?'));
 for(const path of ['index.html','tests/fixtures/dnd-creator-preview.html']){const source=fs.readFileSync(path,'utf8');assert.ok(source.indexOf('fh-dnd-creator-strings.js')>=0&&source.indexOf('fh-dnd-creator-strings.js')<source.indexOf('fh-dnd-guided-creator.js'));}
 assert.match(html,/fh-dnd-guided-creator.css\?v=20261202-safe-integration/);
});
test('equipo: dos manos y escudo son incompatibles; armadura pesada aplica el requisito de FUE',()=>{
 assert.throws(()=>M.create({...validInput(),weaponId:'greataxe',shield:true},T),/DND_WEAPON_SHIELD_CONFLICT/);
 const input=validInput();input.abilities={str:8,dex:15,con:14,int:12,wis:13,cha:10};input.armorId='plate';
 const result=M.create(input,T).character;assert.equal(result.armorClass,18);assert.equal(result.speedFt,20);
});
test('los DG tirados de enemigos son independientes de la entrada y rechazan metadatos alterados',()=>{
 const rolls=[3,4],actor=C.combatant({hitDice:{size:'medium',count:2,method:'rolled',rolls}});
 rolls[0]=8;assert.deepEqual(actor.hitDice.rolls,[3,4]);assert.ok(C.validCombatant(actor));
 actor.hitDice.constitutionBonus=30;assert.equal(C.validCombatant(actor),false);
});
test('compra de puntos guiada: acepta 27 exactos y no deja avanzar con puntos sin asignar',()=>{
 assert.ok(S.valid(M.create({...validInput(),method:'point-buy'},T).character));
 assert.throws(()=>M.create({...validInput(),method:'point-buy',abilities:Object.fromEntries(R.abilities.map(k=>[k,8]))},T),/DND_POINT_BUY_UNSPENT/);
});
