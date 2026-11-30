'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const Sheet=require('../juego/rules/dnd/fh-dnd-sheet.js'),Focus=require('../juego/rules/dnd/fh-dnd-focus.js'),Combat=require('../juego/rules/dnd/fh-dnd-combat.js'),Engine=require('../juego/rules/dnd/fh-dnd-engine.js');
test('rangos exactos; sutileza cambia al mejorar FUE/DES; secundaria sin bono positivo',()=>{
 const p=Sheet.createPilot();p.abilities.str=10;p.abilities.dex=20;
 p.attacks=[{id:'axe',name:'Hacha',ability:'str',heavy:true,damageCount:1,damageDie:12,damageType:'slashing',rangeFt:5},
 {id:'rapier',name:'Estoque',ability:'str',finesse:true,damageCount:1,damageDie:8,damageType:'piercing',rangeFt:5},
 {id:'shortsword',ability:'str',finesse:true,light:true,damageCount:1,damageDie:6,damageType:'piercing',rangeFt:5}];p.activeAttackId='axe';
 assert.deepEqual(Sheet.attack(p).range,{min:1,max:12,dice:'1D12'});assert.equal(Sheet.attack(p).disadvantage,true);
 assert.equal(Sheet.attack(p,'rapier').range.min,6);assert.equal(Sheet.attack(p,'rapier').range.max,13);assert.equal(Sheet.attack(p,'rapier').ability,'dex');
 assert.deepEqual(Sheet.attack(p,'shortsword').offHand.range,{min:1,max:6,dice:'1D6'});
 p.abilities.str=20;assert.equal(Sheet.attack(p).range.min,6);assert.equal(Sheet.attack(p).range.max,17);assert.equal(Sheet.attack(p).disadvantage,false);
 p.abilities.str=8;p.abilities.dex=8;assert.equal(Sheet.attack(p,'shortsword').offHand.damageBonus,-1);
 assert.deepEqual(Sheet.damageRange({damageCount:2,damageDie:6}),{min:2,max:12,dice:'2D6'});
 assert.deepEqual(Sheet.damageRange({damageCount:8,damageDie:6}),{min:8,max:48,dice:'8D6'});
 assert.deepEqual(Sheet.damageRange({damageCount:1,damageDie:4,damageBonus:-5}),{min:0,max:0,dice:'1D4 − 5'});
});
test('rasgos y hechizos configurados muestran la misma fórmula sin inventar daño desde nombres',()=>{
 const p=Sheet.createPilot();p.features.damage=[{name:'Ataque furtivo',damageCount:2,damageDie:6}];p.spellcasting={spells:[{name:'Bola de fuego',damageCount:8,damageDie:6,damageType:'fire'},{name:'Sin fórmula'}]};
 const entries=Sheet.overview(p).damageEntries;assert.equal(entries.length,2);assert.equal(entries[0].range.max,12);assert.equal(entries[1].range.max,48);
});
test('DM selecciona jugadores; solo recibe cada uno su solicitud, los demás solo booleano',()=>{
 const dm=Focus.create(),received={},events=[];
 for(const id of ['a','b','c'])dm.register(id,{receive:(spec,settle)=>{received[id]={spec,settle};return true;},observe:event=>events.push([id,event])});
 const r=dm.request({players:['a','b'],choices:['athletics','acrobatics'],dc:15});assert.deepEqual(r.accepted,['a','b']);assert.equal(received.c,undefined);
 assert.throws(()=>dm.request({players:['a'],choices:['perception'],dc:12}));
 assert.equal(received.a.settle(true),true);assert.equal(received.a.settle(false),false);assert.equal(events.length,3);
 assert.deepEqual(Object.keys(events[0][1]).sort(),['characterId','requestId','success']);assert.equal(events[0][1].success,true);
 received.b.settle(null);assert.equal(events.length,3);
 assert.throws(()=>dm.request({players:['c'],choices:['constructor'],dc:12}));dm.close();
});
test('rechazo y desconexión liberan solicitudes; resultado tardío no se publica',()=>{
 const dm=Focus.create();let settle,events=0;
 const detach=dm.register('a',{receive:(_s,done)=>{settle=done;return true;},observe:()=>events++});
 dm.request({players:['a'],choices:['perception'],dc:12});detach();assert.equal(settle(true),false);assert.equal(events,0);
 dm.register('a',{receive:()=>false});assert.deepEqual(dm.request({players:['a'],choices:['perception'],dc:12}).accepted,[]);
 assert.deepEqual(dm.request({players:['a'],choices:['perception'],dc:12}).accepted,[]);dm.close();
});
test('Choice Throw calcula habilidad elegida, salvación y ataque no solicitan modal; porcentaje solo con libro',()=>{
 const t={};vm.runInNewContext(fs.readFileSync('juego/rules/dnd/fh-dnd-roll-strings.js','utf8'),t);globalThis.FH_DND_ROLL_TEXT=t.FH_DND_ROLL_TEXT;
 let chosen,prepared,requests=0,draws=0,randomCalls=0;
 globalThis.FHDndRollUI={create:()=>({request:(spec,run)=>{requests++;prepared={spec,run};return true;},choose:(options,run)=>{chosen={options,run};return true;},show(){draws++;},close(){},tick(){}})};
 const dm=Focus.create(),events=[];dm.register('observer',{receive:()=>false,observe:e=>events.push(e)});
 const gameState={dnd:Combat.initialState(Sheet.createPilot())};
 const session=Engine.create({document:{},focusDirector:dm,gameState,identity:{characterId:'a',rulesetId:'dnd'},sessionId:'focus',readPlayer:()=>({}),readMinute:()=>0,save(){},notice(){},random:()=>{randomCalls++;return .5;},targetPort:{read:id=>({id}),list:()=>[{id:'dummy'}],canAttack:()=>true,receiveHit(){}}});
 dm.request({players:['a'],choices:['athletics','acrobatics'],dc:15});assert.equal(requests,0);assert.equal(randomCalls,0);
 chosen.run('acrobatics');assert.equal(prepared.spec.modifier,Sheet.bonus(gameState.dnd.player,'skill','acrobatics'));assert.equal(prepared.spec.outcomeOnly,true);
 const r=prepared.run([14]);assert.equal(r.success,true);assert.equal(events.length,1);assert.equal(randomCalls,0);assert.equal(draws,0);
 assert.equal(session.rollSave('dex',12).success,true);assert.equal(requests,1);assert.equal(draws,1);
 session.attack('dummy');assert.equal(requests,1);assert.equal(draws,2);
 assert.equal(session.targetInfo('dummy').known,false);
 gameState.dnd.bestiary={carried:false,entries:{dummy:{armorClass:10}}};assert.equal(session.targetInfo('dummy').known,false);
 gameState.dnd.bestiary.carried=true;assert.equal(session.targetInfo('dummy').chance,80);
 gameState.dnd.player.abilities.str=20;assert.equal(session.targetInfo('dummy').chance,90);
 session.close();dm.close();delete globalThis.FHDndRollUI;delete globalThis.FH_DND_ROLL_TEXT;
});
test('Pesada usa menor D20; el crítico depende del dado seleccionado, daño se aplica una vez',()=>{
 const coordinator=require('../juego/core/fh-session-coordinator.js').create();const p=Sheet.createPilot();p.activeAttackId='greatsword';p.abilities.str=10;
 const state=Combat.initialState(p);let n=0,applied=0;const rolls=[20,1,3,4];
 const session=coordinator.bindDndCombat({sessionId:'s',playerId:'p',rulesAdapter:Combat,readContext:()=>({sessionId:'s',playerId:'p',rulesetId:'dnd',revision:0,minute:0,state}),readWorld:()=>({actor:p,target:{type:'training_dummy',hp:1,maxHp:1,armorClass:10,resistances:[],immunities:[],vulnerabilities:[]}}),roll:()=>rolls[n++],apply:()=>applied++});
 const r=session.requestAttack({sessionId:'s',rulesetId:'dnd',actionId:'x',revision:0,action:'attack',actor:{kind:'player',id:'p'},target:{kind:'training_dummy',id:'d'}},{authorize:()=>true,execute:()=>null});
 assert.equal(r.roll,1);assert.equal(r.hit,false);assert.equal(r.critical,false);assert.equal(n,4);assert.equal(applied,1);session.close();
});
