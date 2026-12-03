'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const S=require('../juego/rules/dnd/fh-dnd-sheet'),B=require('../juego/rules/dnd/fh-dnd-combat'),
 F=require('../juego/rules/dnd/fh-dnd-fey-step'),C=require('../juego/rules/dnd/fh-dnd-capacities');
const from={floor:0,x:5,z:5},to={floor:0,x:6.524,z:5},all={canSee:()=>true,canOccupy:()=>true};
function scene(){
 const p=S.createPilot();p.features.feats=[{id:'fey-teleportation',spells:[{id:'misty-step',uses:1,recovery:'short-or-long-rest'}]}];
 return B.initialState(p);
}
test('Paso brumoso exige destino visible, libre, dentro de 30 ft y en el piso activo',()=>{
 const s=scene();
 assert.ok(F.reason(s,from,{...to,x:20},all));
 assert.ok(F.reason(s,from,{...to,floor:1},all));
 assert.ok(F.reason(s,from,to,{...all,canSee:()=>false}));
 assert.ok(F.reason(s,from,to,{...all,canOccupy:()=>false}));
 assert.equal(F.reason(s,from,{...to,x:from.x+30*.3048},all),null);
 assert.equal(F.balance(s.player).remaining,1);
});
test('Paso brumoso usa una acción adicional y un uso recuperable en descanso corto',()=>{
 const s=scene();s.creatureTurns={active:true,order:['player'],at:0,bonusActionsUsed:[]};
 s.player.webRestraint={sourceId:'web'};
 const plan=F.prepare(s,from,to,all);
 assert.equal(plan.player.webRestraint,undefined);
 assert.deepEqual(plan.turns.bonusActionsUsed,['player']);
 assert.equal(F.balance(plan.player).remaining,0);
 assert.equal(F.balance(s.player).remaining,1);
 assert.equal(F.balance(C.recover(plan.player,'short-rest')).remaining,1);
 assert.ok(F.reason({...s,creatureTurns:{...s.creatureTurns,bonusActionsUsed:['player']}},from,to,all));
 assert.ok(F.reason(s,{...from,inElevator:true},to,all));
});
test('No se resuelve un ataque de garras retraídas',()=>{
 const p=S.createPilot();
 p.attacks.push({id:'dragon-claws',name:'Garras dracónicas',natural:true,ability:'str',damageCount:1,damageDie:4,damageType:'slashing',rangeFt:5,proficient:true});
 p.activeAttackId='dragon-claws';p.features.dragonClawsExtended=false;
 assert.throws(()=>B.attackProfile(p,{}),/DND_ATTACK_INVALID/);
 p.features.dragonClawsExtended=true;
 const profile=B.attackProfile(p,{});assert.equal(profile.damageDie,4);assert.equal(profile.damageType,'slashing');
});
