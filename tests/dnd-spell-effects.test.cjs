'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat.js'),S=require(d+'fh-dnd-sheet.js'),M=require(d+'fh-dnd-spell-actions.js'),E=require(d+'fh-dnd-spell-effects.js'),K=require(d+'fh-dnd-bestiary.js'),T=require(d+'fh-dnd-creature-traits.js'),D=require(d+'fh-dnd-content-2014.js'),A=require(d+'fh-dnd-save-adapter.js');
function state(){const s=B.initialState(S.createCharacter({name:'Prueba',classId:'wizard',level:5,abilities:{str:10,dex:10,con:14,int:16,wis:10,cha:10},hp:20,armorClass:12,hitDice:{sides:6,total:5,available:5},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],spellcasting:{slots:{1:4,2:3,3:2},recovery:'long-rest',spells:['ray-of-frost','chill-touch','shocking-grasp','guiding-bolt','cure-wounds','thunderwave','arms-of-hadar','vicious-mockery','frostbite','mind-sliver','sword-burst','primal-savagery'].map(id=>({id,ability:'int',dc:14,attackBonus:6}))}}));s.actors.foe=K.instantiate('ogre');s.actors.foe.hp=s.actors.foe.maxHp=100;return s;}
function cast(s,id,extra={},options={}){return M.cast(s,{id:'cast-'+s.revision,revision:s.revision,actorId:'player',spellId:id,targets:['foe'],now:10,slotLevel:D.spells[id].level,components:{verbal:true,somatic:true,material:true},targetConfirmed:true,...extra},{random:()=>.8,...options});}
test('Rayo de escarcha: impacto reduce velocidad, fallo no y copias no acumulan',()=>{
 const s=state(),n=cast(s,'ray-of-frost');a.equal(B.movementSpeed(n.actors.foe),30);a.equal(B.movementSpeed(s.actors.foe),40);
 const two=cast(n,'ray-of-frost');a.equal(B.movementSpeed(two.actors.foe),30);a.equal(two.actors.foe.spellEffects.length,1);
 const miss=cast(s,'ray-of-frost',{}, {random:()=>0});a.equal(B.movementSpeed(miss.actors.foe),40);
 E.expire(two,{now:10.1});a.equal(B.movementSpeed(two.actors.foe),40);
});
test('Toque helado impide curación, conjuros, absorción y regeneración; termina con el reloj',()=>{
 const n=cast(state(),'chill-touch');a.equal(T.mayHeal(n.actors.foe),false);const hp=n.actors.foe.hp;
 const healed=cast(n,'cure-wounds');a.equal(healed.actors.foe.hp,hp);a.equal(healed.lastSpell.events[0].healing,0);
 E.expire(n,{now:10.1});a.equal(T.mayHeal(n.actors.foe),true);
});
test('Toque helado: los muertos vivientes atacan al lanzador con desventaja',()=>{
 const s=state();s.actors.foe.creatureType='undead';const n=cast(s,'chill-touch');
 a.equal(B.attackRollFlags(n.actors.foe,n.player).disadvantage,true);a.equal(B.attackRollFlags(n.actors.foe,K.instantiate('goblin')).disadvantage,false);
});
test('Agarre electrizante bloquea reacciones hasta el siguiente inicio del lanzador',()=>{
 const n=cast(state(),'shocking-grasp');a.equal(B.reactionAvailable(n,'foe',{now:10,exploration:true}),false);
 E.expire(n,{now:10.1});a.equal(B.reactionAvailable(n,'foe',{now:10.1,exploration:true}),true);
});
test('Rayo guía da ventaja al siguiente ataque, incluso si falla; no dura dos ataques',()=>{
 const n=cast(state(),'guiding-bolt');a.equal(B.attackRollFlags(n.player,n.actors.foe).advantage,true);let calls=0;
 const r=B.rollAttack(n.player,n.actors.foe,{random:()=>{calls++;return 0;}});a.equal(r.roll,1);a.equal(calls,2);a.equal(r.guided,true);a.equal(B.attackRollFlags(n.player,n.actors.foe).advantage,false);
});
test('duración por fase del lanzador y guardado/carga, sin quitar estados ajenos',()=>{
 const s=state();s.creatureTurns={version:1,order:['player','foe'],at:0,round:1,active:true};
 const n=cast(s,'ray-of-frost');n.actors.foe.conditions=['poisoned'];
 a.equal(E.expire(n,{actorId:'foe',phase:'start',round:2}),false);a.equal(E.expire(n,{actorId:'player',phase:'end',round:1}),false);a.equal(E.expire(n,{now:1000}),false);
 const loaded=A.migrate(JSON.parse(JSON.stringify(n)),n.player);a.equal(B.movementSpeed(loaded.actors.foe),30);
 a.equal(E.expire(loaded,{actorId:'player',phase:'start',round:2}),true);a.equal(B.movementSpeed(loaded.actors.foe),40);a.deepEqual(loaded.actors.foe.conditions,['poisoned']);
});
test('efectos del jugador se conservan al reconstruir su ficha y datos malformados se rechazan',()=>{
 const s=state();E.apply(s,'player',{kind:'speed-reduction',amount:10,spellId:'ray-of-frost',owner:'foe',actionId:'a',now:10});
 a.deepEqual(A.migrate(JSON.parse(JSON.stringify(s)),state().player).player.spellEffects,s.player.spellEffects);
 s.player.spellEffects[0].expires=null;a.equal(B.validState(s),false);
});
test('Onda atronadora: empuje cambia posiciones sin atravesar obstáculos ni repetir acción',()=>{
 const s=state();s.actors.foe.mapParticipant={version:1,position:{floor:0,x:3,z:0},relation:'hostile',instanceId:'foe'};
 const world={playerPosition:()=>({floor:0,x:0,z:0}),point:p=>p?{x:p.x,y:0,z:p.z}:null,canSee:()=>true,canAffect:()=>true,canMove:(from,to)=>to.x<=5};
 const n=cast(s,'thunderwave',{spatial:{point:{floor:0,x:10,z:0}}},{world,random:()=>0});a.ok(n.actors.foe.mapParticipant.position.x>3);a.ok(n.actors.foe.mapParticipant.position.x<=5);a.equal(n.lastSpell.moves.length,1);a.equal(s.actors.foe.mapParticipant.position.x,3);
 a.throws(()=>M.cast(n,{id:n.lastSpell.id,revision:n.revision,actorId:'player',spellId:'thunderwave'}),/STALE/);
});
test('inicio de turno real retira la penalización antes de actuar y Rayo guía no dura dos ataques',()=>{
 const s=state();s.creatureTurns={version:1,order:['player','foe'],at:0,round:1,active:true};
 let n=cast(s,'ray-of-frost');
 n=K.turn(n,{id:'end-player',revision:n.revision,phase:'end'});n=K.turn(n,{id:'start-foe',revision:n.revision,phase:'start'});a.equal(B.movementSpeed(n.actors.foe),30);
 n=K.turn(n,{id:'end-foe',revision:n.revision,phase:'end'});n=K.turn(n,{id:'start-player',revision:n.revision,phase:'start'});a.equal(B.movementSpeed(n.actors.foe),40);
});
test('Agarre electrizante reconoce las armaduras metálicas del catálogo y no Cuero',()=>{
 for(const [armor,expected] of [['chain-shirt',2],['half-plate',2],['chain',2],['leather',1]]){
  const s=state();s.actors.foe.features={creation:{input:{armorId:armor}}};let calls=0;
  cast(s,'shocking-grasp',{}, {random:()=>{calls++;return 0;}});a.equal(calls,expected,armor);
 }
});

test('Brazos de Hadar usa el componente de bloqueo de reacciones en fallo de salvación',()=>{
 const s=state();const n=cast(s,'arms-of-hadar',{}, {random:()=>0});a.equal(n.lastSpell.events[0].saved,false);a.equal(n.lastSpell.events[0].damage,2);
 a.equal(B.reactionAvailable(n,'foe',{now:10,exploration:true}),false);
 const saved=cast(s,'arms-of-hadar',{}, {random:()=>.999});a.equal(saved.lastSpell.events[0].saved,true);a.equal(saved.lastSpell.events[0].damage,6);
 a.equal(B.reactionAvailable(saved,'foe',{now:10,exploration:true}),true);
});

test('penalización compartida: próxima tirada de ataque, incluso un ataque de conjuro, y expiración por turno del blanco',()=>{
 const s=state();s.creatureTurns={version:1,order:['player','foe'],at:0,round:1,active:true};
 const n=cast(s,'vicious-mockery',{}, {random:()=>0});
 a.equal(B.attackRollFlags(n.actors.foe,n.player,{attackKind:'spell'}).disadvantage,true);
 a.equal(E.expire(n,{actorId:'player',phase:'end',round:1}),false);
 a.equal(E.expire(n,{actorId:'foe',phase:'end',round:1}),true);
 const again=cast(state(),'vicious-mockery',{}, {random:()=>0});
 const r=B.rollAttack(again.actors.foe,again.player,{attackKind:'spell',random:()=>0});
 a.equal(r.disrupted,true);a.equal(r.dice.length,2);a.equal(E.attackDisadvantage(again.actors.foe),false);
});
test('Mordisco helado no se consume con un ataque de conjuro',()=>{
 const n=cast(state(),'frostbite',{}, {random:()=>0}),foe=n.actors.foe;
 a.equal(B.attackRollFlags(foe,n.player,{attackKind:'spell'}).disadvantage,false);
 B.rollAttack(foe,n.player,{attackKind:'spell',random:()=>0});
 a.equal(E.attackDisadvantage(foe,'weapon'),true);
 a.equal(B.rollAttack(foe,n.player,{random:()=>0}).disrupted,true);
 a.equal(E.attackDisadvantage(foe),false);
});
test('Fragmento mental resta un dado a la próxima salvación y no a las siguientes',()=>{
 const n=cast(state(),'mind-sliver',{}, {random:()=>0}),foe=n.actors.foe;
 const first=B.savingThrow(foe,'int',12,{random:()=>.99}),second=B.savingThrow(foe,'int',12,{random:()=>.99});
 a.equal(first.spellPenalty,4);a.equal(second.spellPenalty,undefined);a.equal(first.bonus,second.bonus-4);
});
test('Salvajismo primigenio usa ataque cuerpo a cuerpo de cinco pies y no admite al propio lanzador',()=>{
 const s=state();a.equal(M.attackRange(s.player,'primal-savagery').feet,5);
 a.equal(cast(s,'primal-savagery').lastSpell.events[0].hit,true);
 a.throws(()=>cast(s,'primal-savagery',{targets:['player']}),/TARGET/);
});
