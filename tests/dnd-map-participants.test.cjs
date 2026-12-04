'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const S=require('../juego/rules/dnd/fh-dnd-sheet'),B=require('../juego/rules/dnd/fh-dnd-combat'),
 E=require('../juego/rules/dnd/fh-dnd-bestiary'),M=require('../juego/rules/dnd/fh-dnd-participants');
const world={canOccupy:()=>true},position={floor:0,x:3,z:3},other={floor:0,x:3,z:4.524};
const dice=(...values)=>()=>{a.ok(values.length);return (values.shift()-.5)/20;};
const scene=(id='grappler',species='goblin')=>{
 const p=S.createPilot();p.features.feats=[{id}];p.abilities.str=16;
 return M.start(M.place(B.initialState(p),{id:'enemy',species,relation:'neutral',position:other},world),'start');
};
test('Criauras del mapa independientes, con PG reales y relación explícita',()=>{
 const p=S.createPilot(),base=B.initialState(p);
 for(const relation of ['ally','neutral','hostile']){
  const s=M.place(base,{id:'one',species:'goblin',relation,position},world);
  a.equal(M.participant(s,'one').hp,7);
  a.equal(M.participant(s,'one').mapParticipant.relation,relation);
  a.throws(()=>M.place(s,{id:'two',species:'goblin',relation,position},world),/DND_PARTICIPANT_PLACEMENT/);
 }
 a.throws(()=>M.place(base,{id:'bad',species:'goblin',position},world),/DND_PARTICIPANT_PLACEMENT/);
});
test('Apresador: ventaja solo contra su criatura agarrada; inmovilizar restringe a ambas',()=>{
 let s=scene();
 a.throws(()=>M.attempt(s,{targetId:'enemy',position,opponentSkill:'acrobatics',random:dice(18,5)}),/DND_GRAPPLE_ATTACK/);
 s=M.attempt(s,{targetId:'enemy',position,freeHand:true,opponentSkill:'acrobatics',random:dice(18,5)});
 a.equal(B.movementSpeed(s.actors.enemy),0);a.equal(B.attackRollFlags(s.player,s.actors.enemy).advantage,true);
 a.equal(B.attackRollFlags(s.player,E.instantiate('goblin')).advantage,false);
 a.equal(M.check(s,'enemy',position,'pin'),false);
 s.creatureTurns.actionsUsed=[];
 s=M.attempt(s,{targetId:'enemy',position,mode:'pin',opponentSkill:'acrobatics',random:dice(18,5)});
 a.equal(S.restrained(s.player),true);a.equal(S.restrained(s.actors.enemy),true);
 s=M.drop(s);a.equal(S.restrained(s.player),false);a.equal(B.movementSpeed(s.actors.enemy),30);
});
test('El agarre respeta tamaño, alcance y empate; se suelta si se sale del alcance',()=>{
 a.equal(M.check(scene('grappler','adult-red-dragon'),'enemy',position,'grab'),false);
 const s=scene(),attempt={targetId:'enemy',position,freeHand:true,opponentSkill:'acrobatics'};
 const tie=M.attempt(s,{...attempt,random:dice(9,12)});
 a.equal(tie.lastMapGrapple.success,false);
 const grabbed=M.attempt(s,{...attempt,random:dice(18,5)});
 a.notEqual(M.checkLink(grabbed,{...position,x:20}),grabbed);
});
test('Taberna concede dado de 4, competencia improvisada y agarre solo tras impacto en turno',()=>{
 const s=scene('tavern-brawler');S.addTavernAttacks(s.player.attacks);
 a.equal(S.attack(s.player,'unarmed').damageDie,4);
 a.equal(S.attack(s.player,'improvised-slashing-thrown').longRangeFt,60);
 a.equal(S.attack(s.player,'improvised-piercing').attackBonus,5);
 a.equal(M.check(s,'enemy',position,'bonus'),false);
 s.creatureTurns.actionsUsed=['player'];s.creatureTurns.tavernTarget='enemy';
 const next=M.attempt(s,{targetId:'enemy',position,mode:'bonus',freeHand:true,opponentSkill:'athletics',random:dice(18,5)});
 a.equal(next.lastMapGrapple.success,true);a.deepEqual(next.creatureTurns.bonusActionsUsed,['player']);
 a.equal(M.check(next,'enemy',position,'bonus'),false);
});
test('Las reacciones de mapa solo ocurren al cruzar alcance con movimiento propio de una hostil visible',()=>{
 const p=S.createPilot(),destination={...other,z:other.z+1.524};
 for(const test of [{relation:'hostile'},{relation:'ally'},{relation:'neutral'},{relation:'hostile',movement:'forced'},
  {relation:'hostile',movement:'teleport'},{relation:'hostile',disengage:true},{relation:'hostile',visible:false}]){
  const {relation,movement='walk',visible=true,disengage=false}=test;
  const placed=M.place(B.initialState(p),{id:'enemy',species:'ogre',relation,position:other},world);
  const starts=M.start(placed,'start');
  const ended=E.turn(starts,{phase:'end',revision:starts.revision,id:'end'});
  const s=E.turn(ended,{phase:'start',revision:ended.revision,id:'foe'});
  let offered=0;
  const moved=E.moveCreature(s,{actorId:'enemy',to:destination,movement,disengage,revision:s.revision,id:'move'},
   {origin:position,canTraverse:()=>true,canSee:()=>visible,choose:()=>{offered++;return true;},random:()=>.85});
  a.equal(offered,+(relation==='hostile'&&movement==='walk'&&!disengage&&visible));
  a.equal(moved.actors.enemy.hp<s.actors.enemy.hp,offered===1);
  a.deepEqual(moved.actors.enemy.mapParticipant.position,destination);
  a.deepEqual(s.actors.enemy.mapParticipant.position,other);
 }
});

test('El DM sólo puede elegir ataques cuerpo a cuerpo simples, con alcance extraído del SRD',()=>{
 const rules=require('../juego/rules/dnd/fh-dnd-bestiary-action-strings');
 a.deepEqual(M.simpleMelee(E.instantiate('goblin'),rules),[{id:'action-0',label:'Cimitarra',reach:5}]);
 a.equal(M.simpleMelee(E.instantiate('ogre'),rules).find(x=>x.id==='action-0').reach,5);
 a.equal(M.simpleMelee(E.instantiate('giant-spider'),rules).length,0);
 a.ok(M.simpleMelee(E.instantiate('adult-black-dragon'),rules).every(x=>x.id!=='action-0'));
});
test('Triturador crítico beneficia a otra criatura que ataque al blanco y no al atacante original',()=>{
 const p=S.createPilot();p.features.feats=[{id:'crusher'}];
 let s=M.place(B.initialState(p),{id:'ogre',species:'ogre',relation:'hostile',position:other},world);
 s=M.start(M.place(s,{id:'goblin',species:'goblin',relation:'ally',position:{...other,x:4.524}},world),'start');
 E.applyCrusherCritical(s,s.actors.ogre,{hit:true,critical:true,damageType:'bludgeoning'});
 s.creatureTurns.at=2;
 const rolls=[.05,.85,0];
 const next=E.strike(s,{actorId:'goblin',targetId:'ogre',actionId:'action-0',revision:s.revision,id:'goblin-strike'},{confirmed:true,random:()=>rolls.shift()});
 a.deepEqual(next.lastEncounterAction.dice,[2,18]);a.equal(next.lastEncounterAction.roll,18);
 a.equal(next.actors.ogre.hp,56);a.equal(rolls.length,0);
 const done=E.turn(next,{phase:'end',revision:next.revision,id:'end'});
 const reset=E.turn(done,{phase:'start',revision:done.revision,id:'player'});
 a.equal(reset.actors.ogre.crusherAdvantage,undefined);
});
test('Segunda oportunidad se recupera al iniciar combate del mapa, no al pasar de ronda',()=>{
 const C=require('../juego/rules/dnd/fh-dnd-capacities.js'),key='feat:second-chance';
 const p=S.createPilot();p.features.feats=[{id:'second-chance',resource:{uses:1,recovery:'initiative-or-rest'}}];
 let s=M.place(B.initialState(C.spend(p,key)),{id:'goblin',species:'goblin',relation:'hostile',position:other},world);
 const left=s=>C.balances(s.player).find(b=>b.key===key).remaining;
 a.equal(left(s),0);
 s=M.start(s,'new-combat');a.equal(left(s),1);
 const end=(s,id)=>E.turn(s,{phase:'end',revision:s.revision,id});
 const start=(s,id)=>E.turn(s,{phase:'start',revision:s.revision,id});
 s=start(end(s,'end-player'),'start-goblin');
 const resolved=E.strike(s,{actorId:'goblin',targetId:'player',actionId:'action-0',context:{targetSeesAttacker:true},revision:s.revision,id:'hit'},
  {confirmed:true,random:(()=>{const rolls=[.99,0];return ()=>rolls.shift();})(),chooseReaction:e=>e.id==='second-chance'});
 a.equal(left(resolved),0);
 const rearmed=start(end(resolved,'end-goblin'),'start-player');
 a.equal(left(rearmed),0);a.ok(E.canReact(rearmed,'player'));
 for(const rest of ['short-rest','long-rest'])a.equal(left({player:C.recover(rearmed.player,rest)}),1);
});
test('Centinela: represalia después del ataque, sin frenar al atacante, sólo contra otro blanco a 5 ft',()=>{
 const p=S.createPilot();p.features.feats=[{id:'sentinel'}];
 const enemyAt=other,friendAt={...other,x:4.524};
 const prep=M.place(B.initialState(p),{id:'ogre',species:'ogre',relation:'hostile',position:enemyAt},world);
 const s=M.start(M.place(prep,{id:'goblin',species:'goblin',relation:'ally',position:friendAt},world),'start');
 const ended=E.turn(s,{phase:'end',revision:s.revision,id:'end'});
 const started=E.turn(ended,{phase:'start',revision:ended.revision,id:'start-ogre'});
 const queue=[.85,0,0];
 const base=E.strike(started,{actorId:'ogre',targetId:'goblin',actionId:'action-0',revision:started.revision,id:'attack'},
  {confirmed:true,random:()=>queue.shift()});
 a.equal(base.actors.goblin.hp,1);a.equal(base.actors.ogre.hp,59);
 const options={origin:position,canSee:()=>true,choose:()=>true,random:(()=>{const dice=[.85,0];return ()=>dice.shift();})()};
 for(const variant of [
  {...options,origin:{...position,z:0}},{...options,choose:()=>false},{...options,canSee:()=>false}
 ])a.equal(E.sentinelRetaliation(base,variant),base);
 a.equal(E.sentinelRetaliation({...base,lastEncounterAction:{...base.lastEncounterAction,targetId:'player'}},options).lastEncounterAction.sentinelRetaliation,undefined);
 const protectedTarget={...base,actors:{...base.actors,goblin:{...base.actors.goblin,features:{feats:[{id:'sentinel'}]}}}};
 a.equal(E.sentinelRetaliation(protectedTarget,options),protectedTarget);
 const result=E.sentinelRetaliation(base,options);
 a.equal(result.actors.goblin.hp,1);a.equal(result.actors.ogre.hp,55);
 a.equal(result.lastEncounterAction.sentinelRetaliation.hit,true);
 a.equal(result.creatureTurns.practiceStopped,undefined);
 a.ok(!E.canReact(result,'player'));
 a.equal(E.sentinelRetaliation(result,options),result);
});
