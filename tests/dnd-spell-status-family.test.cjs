'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const M=require('../juego/rules/dnd/fh-dnd-spell-actions.js'),B=require('../juego/rules/dnd/fh-dnd-combat.js'),S=require('../juego/rules/dnd/fh-dnd-sheet.js'),D=require('../juego/rules/dnd/fh-dnd-content-2014.js'),P=require('../juego/rules/dnd/fh-dnd-spell-profile.js'),E=require('../juego/rules/dnd/fh-dnd-spell-effects.js');
const ids=['thunderclap','xge-palabra-de-resplandor','hold-person','hold-monster','bane','bless','ray-of-sickness','blade-ward','blindness-deafness','lesser-restoration','protection-from-energy','intellect-fortress','magic-missile','scorching-ray','mind-sliver'];
function setup(){
 const s=B.initialState(S.createCharacter({name:'Mago',classId:'wizard',level:9,abilities:{str:10,dex:10,con:14,int:16,wis:10,cha:10},hp:40,armorClass:12,hitDice:{sides:6,total:9,available:9},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],spellcasting:{slots:{1:4,2:3,3:3,4:3,5:1},recovery:'long-rest',spells:ids.map(id=>({id,ability:'int',dc:15,attackBonus:7}))}}));
 for(const [id,x,type]of [['a',1,'humanoid'],['b',1.2,'humanoid'],['c',3,'undead']])s.actors[id]={kind:'dnd-monster-v1',bestiaryId:'ogre',creatureType:type,hp:100,maxHp:100,armorClass:11,speedFt:40,abilities:{str:19,dex:8,con:16,int:5,wis:7,cha:7},attackBonus:6,damageBonus:4,damageDie:8,damageCount:2,damageType:'bludgeoning',resistances:[],immunities:[],vulnerabilities:[],conditionImmunities:[],conditions:[],mapParticipant:{version:1,relation:'hostile',position:{x,z:0,floor:0}}};
 return s;
}
const world={point:p=>({x:p.x,y:p.floor*4+(p.y||0),z:p.z}),playerPosition:()=>({x:0,z:0,floor:0}),canSee:()=>true,canAffect:()=>true,cover:()=> 'none'};
const req=(s,id,extra={})=>({id:'cast-'+s.revision,revision:s.revision,actorId:'player',spellId:id,slotLevel:D.spells[id].level,targets:['a'],targetConfirmed:true,now:1,components:{verbal:true,somatic:true,material:true},...extra});
const cast=(s,id,extra={},random=()=>0)=>M.cast(s,req(s,id,extra),{world,random});
test('familia registrada sin perder perfiles de catálogo',()=>{
 let count=0;for(const s of Object.values(D.spells))for(let i=s.level;i<=(s.level===0?0:9);i++){P.resolve({level:9},s,{slotLevel:i});count++;}
 a.ok(count>0);for(const id of ids.slice(0,12))a.equal(M.automatic(id),true,id);
});
test('Tronada afecta sólo el radio',()=>{
 const s=setup(),n=cast(s,'thunderclap',{spatial:{point:{x:1,z:0,floor:0}}});
 a.deepEqual(n.lastSpell.events.map(e=>e.targetId),['a','b']);a.equal(n.actors.a.hp,98);a.equal(n.actors.b.hp,98);
});
test('Palabra de resplandor sólo afecta los blancos seleccionados',()=>{
 const s=setup(),n=cast(s,'xge-palabra-de-resplandor',{targets:['b']});a.equal(n.actors.a.hp,100);a.equal(n.actors.b.hp,98);
 a.throws(()=>cast(s,'xge-palabra-de-resplandor',{targets:['c']}));a.throws(()=>cast(s,'xge-palabra-de-resplandor',{targets:['player']}));
});
test('Inmovilizar persona: incremento, movimiento, salvación repetida y concentración',()=>{
 const s=setup(),n=cast(s,'hold-person',{slotLevel:3,targets:['a','b']});
 a.ok(n.actors.a.conditions.includes('paralyzed')&&n.actors.b.conditions.includes('paralyzed'));a.equal(B.movementSpeed(n.actors.a),0);
 M.repeatWarlockSave(n,'a',()=>.999);a.ok(!n.actors.a.conditions.includes('paralyzed')&&n.actors.b.conditions.includes('paralyzed'));
 a.throws(()=>cast(s,'hold-person',{targets:['c']}));n.player.spellcasting.concentration=null;M.syncWarlockEffects(n,1);a.ok(!n.actors.b.conditions.includes('paralyzed'));
});
test('Inmovilizar monstruo no afecta muertos vivientes',()=>{
 const s=setup(),n=cast(s,'hold-monster');a.ok(n.actors.a.conditions.includes('paralyzed'));a.throws(()=>cast(s,'hold-monster',{targets:['c']}));
});
test('Perdición resta un dado a ataques y salvaciones',()=>{
 const s=setup(),n=cast(s,'bane');a.equal(B.attackPenalty(n.actors.a,()=>4),4);
 const save=B.savingThrow(n.actors.a,'wis',15,{random:()=>.999});a.equal(save.bane,4);a.equal(save.bonus,-6);
 const passed=cast(s,'bane',{},()=>.999);a.ok(!passed.actors.a.warlockEffects?.bane);
});
test('Bendición suma un dado y termina al perder concentración',()=>{
 const s=setup(),n=cast(s,'bless',{targets:['player','a']});a.equal(B.attackPenalty(n.player,()=>4),-4);a.equal(B.attackPenalty(n.actors.a,()=>4),-4);
 a.equal(B.savingThrow(n.actors.a,'wis',15,{random:()=>.999}).bonus,2);a.equal(S.testD20(n.player,'save','wis',{dc:12,random:()=>.999}).modifier,4);
 n.player.spellcasting.concentration=null;M.syncWarlockEffects(n,1);a.equal(B.attackPenalty(n.player,()=>4),0);
});
test('Rayo de enfermedad: la salvación secundaria sólo evita la condición',()=>{
 const s=setup();let v=[.8,.999,.999,0],n=cast(s,'ray-of-sickness',{},()=>v.shift()??0);a.equal(n.actors.a.hp,84);a.ok(n.actors.a.conditions.includes('poisoned'));
 v=[.8,.999,.999,.999];n=cast(s,'ray-of-sickness',{},()=>v.shift()??0);a.equal(n.actors.a.hp,84);a.ok(!n.actors.a.conditions.includes('poisoned'));
});
test('Protección contra armas reduce sólo daño físico de ataques y expira',()=>{
 const s=setup(),n=cast(s,'blade-ward',{targets:['player']});a.ok(E.has(n.player,'weapon-resistance'));
 a.equal(B.mitigateDamage(n.player,9,'slashing',{attack:true,magical:true}),4);a.equal(B.mitigateDamage(n.player,9,'slashing',{attack:true,spell:true}),9);a.equal(B.mitigateDamage(n.player,9,'fire',{attack:true}),9);
 E.expire(n,{now:1.2});a.ok(!E.has(n.player,'weapon-resistance'));a.throws(()=>cast(s,'blade-ward'));
});
test('Ceguera/sordera exige elegir y permite salvación repetida',()=>{
 const s=setup();a.throws(()=>cast(s,'blindness-deafness'));let n=cast(s,'blindness-deafness',{effectChoice:'blinded'});a.ok(n.actors.a.conditions.includes('blinded'));
 M.repeatWarlockSave(n,'a',()=>.999);a.ok(!n.actors.a.conditions.includes('blinded'));n=cast(s,'blindness-deafness',{effectChoice:'deafened'});a.ok(n.actors.a.conditions.includes('deafened'));
});
test('Restablecimiento menor limpia sólo la condición elegida y su fuente',()=>{
 const s=setup();s.actors.a.conditions=['blinded','poisoned'];s.actors.a.poisonerEffect={turnEnds:2};const n=cast(s,'lesser-restoration',{effectChoice:'poisoned'});
 a.deepEqual(n.actors.a.conditions,['blinded']);a.ok(!n.actors.a.poisonerEffect);a.throws(()=>cast(s,'lesser-restoration',{effectChoice:'unconscious'}));
});
test('Protección contra la energía selecciona un tipo y termina con concentración',()=>{
 const s=setup();a.throws(()=>cast(s,'protection-from-energy',{effectChoice:'psychic'}));
 const n=cast(s,'protection-from-energy',{effectChoice:'fire'});a.equal(B.mitigateDamage(n.actors.a,9,'fire'),4);a.equal(B.mitigateDamage(n.actors.a,9,'cold'),9);
 a.ok(!n.actors.a.conditions.includes('fire'));n.player.spellcasting.concentration=null;M.syncWarlockEffects(n,1);a.equal(B.mitigateDamage(n.actors.a,9,'fire'),9);
});
test('Fortaleza intelectual escala objetivos y concede resistencia y ventaja mental',()=>{
 const s=setup(),n=cast(s,'intellect-fortress',{slotLevel:4,targets:['player','a']});
 a.equal(B.mitigateDamage(n.actors.a,9,'psychic'),4);a.equal(B.mitigateDamage(n.actors.a,9,'fire'),9);
 for(const ability of ['int','wis','cha']){a.equal(B.savingThrow(n.actors.a,ability,15,{random:()=>.5}).dice.length,2);a.equal(S.testFlags(n.player,'save',ability).advantage,true);}
 a.equal(B.savingThrow(n.actors.a,'dex',15,{random:()=>.5}).dice.length,1);a.equal(n.player.features.capacityUses['class:slot:4'],1);
 n.player.spellcasting.concentration=null;M.syncWarlockEffects(n,1);a.equal(B.mitigateDamage(n.actors.a,9,'psychic'),9);a.equal(B.savingThrow(n.actors.a,'wis',15,{random:()=>.5}).dice.length,1);
});
test('regresión del reparto de Misil mágico',()=>{
 const s=setup(),n=cast(s,'magic-missile',{targets:['a','b'],projectileAllocation:[{targetId:'a',count:2},{targetId:'b',count:1}]});a.equal(n.actors.a.hp,96);a.equal(n.actors.b.hp,98);
});
