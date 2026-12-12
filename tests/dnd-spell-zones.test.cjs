'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat.js'),S=require(d+'fh-dnd-sheet.js'),M=require(d+'fh-dnd-spell-actions.js'),Z=require(d+'fh-dnd-spell-zones.js'),K=require(d+'fh-dnd-bestiary.js'),Save=require(d+'fh-dnd-save-adapter.js'),Engine=require(d+'fh-dnd-engine.js'),G=require('../juego/core/fh-spatial-area.js');
const p=(x,z=0,y=0,floor=0)=>({x,z,y,floor}),clone=s=>JSON.parse(JSON.stringify(s));
function setup(){
 const player=S.createCharacter({name:'Maga',classId:'wizard',level:5,abilities:{str:10,dex:10,con:14,int:16,wis:10,cha:10},hp:40,armorClass:12,hitDice:{sides:6,total:5,available:5},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],spellcasting:{slots:{1:4,2:3,3:2},recovery:'long-rest',spells:['cloud-of-daggers','invisibility','fire-bolt'].map(id=>({id,ability:'int',dc:14,attackBonus:6}))}});
 const state=B.initialState(player);for(const [id,pos]of [['foe',p(3)],['ally',p(3.3)],['far',p(10)],['upstairs',p(3,0,0,1)]]){const actor=K.instantiate('ogre');actor.hp=actor.maxHp=100;actor.mapParticipant={version:1,position:pos,relation:id==='ally'?'ally':'hostile',instanceId:id};state.actors[id]=actor;}
 let at=p(0);const world={playerPosition:()=>at,point:q=>q?{x:q.x,y:q.floor*4+(q.y||0),z:q.z}:null,canSee:()=>true,canAffect:(from,to)=>from.floor===to.floor};
 return {state,world,movePlayer:q=>{at=q;}};
}
function cast(s,world,{level=2,now=10,point=p(3),...extra}={}){return M.cast(s,{id:'cloud-'+s.revision,revision:s.revision,actorId:'player',spellId:'cloud-of-daggers',slotLevel:level,targets:['far'],spatial:{point},now,components:{verbal:true,somatic:true,material:true},...extra},{world,random:()=>{throw Error('Sin daño al crear el área');}});}
const sync=(s,world,opts={})=>Z.sync(s,{world,now:10,random:()=>0,...opts});
test('cubo de 5 ft centrado, lanzamiento normal, alcance y creación sin daño ni dados',()=>{
 const {state,world}=setup(),before=JSON.stringify(state),n=cast(state,world);a.equal(JSON.stringify(state),before);a.deepEqual(n.lastSpell.events,[]);a.equal(n.player.features.capacityUses['class:slot:2'],1);a.ok(B.validState(n));
 const volume=G.create(n.spellZones[0].area);a.equal(volume.contains({x:3.762,y:.762,z:.762}),true);a.equal(volume.contains({x:3.763,y:0,z:0}),false);
 a.equal(sync(n,world).events.length,0);a.equal(n.actors.foe.hp,100);a.throws(()=>cast(state,world,{point:p(19)}),/SPATIAL/);a.equal(JSON.stringify(state),before);
});
test('inicio del turno: daño sin salvación, aliados y enemigos, sin afectar otro piso',()=>{
 const {state,world}=setup();let n=cast(state,world);
 n=K.turn(n,{id:'start-foe',revision:n.revision,phase:'start',actorId:'foe'},{initialOrder:['foe','ally','upstairs','player'],externalClock:true});
 let result=sync(n,world);a.equal(result.events.length,1);a.equal(result.events[0].targetId,'foe');a.equal(n.actors.foe.hp,96);a.equal(sync(n,world).events.length,0);
 for(const id of ['foe','ally','upstairs']){if(id!=='foe'){n=K.turn(n,{id:'start-'+id,revision:n.revision,phase:'start',actorId:id},{externalClock:true});sync(n,world);}n=K.turn(n,{id:'end-'+id,revision:n.revision,phase:'end',actorId:id},{externalClock:true});}
 a.equal(n.actors.ally.hp,96);a.equal(n.actors.upstairs.hp,100);
});
test('entrada forzada y reentrada: una entrada por turno; el inicio del turno es otro disparador',()=>{
 const {state,world}=setup();state.actors.foe.mapParticipant.position=p(1);state.creatureTurns={version:1,order:['player','foe'],at:0,active:true,round:1};
 const n=cast(state,world);n.actors.foe.mapParticipant.position=p(3);
 a.equal(sync(n,world,{route:{id:'foe',from:p(1),to:p(3),kind:'forced'}}).events.length,1);
 n.actors.foe.mapParticipant.position=p(1);sync(n,world,{route:{id:'foe',from:p(3),to:p(1),kind:'walk'}});
 n.actors.foe.mapParticipant.position=p(3);a.equal(sync(n,world,{route:{id:'foe',from:p(1),to:p(3),kind:'walk'}}).events.length,0);a.equal(n.actors.foe.hp,96);
 n.creatureTurns.at=1;sync(n,world);a.equal(n.actors.foe.hp,92);
 n.actors.foe.mapParticipant.position=p(1);sync(n,world);n.actors.foe.mapParticipant.position=p(3);sync(n,world);a.equal(n.actors.foe.hp,88);
});
test('atravesar todo el volumen aplica daño; teletransportarse de fuera a fuera no lo aplica',()=>{
 for(const kind of ['walk','forced','teleport']){const {state,world}=setup();state.actors.foe.mapParticipant.position=p(1);const n=cast(state,world);
  n.actors.foe.mapParticipant.position=p(5);sync(n,world,{route:{id:'foe',from:p(1),to:p(5),kind}});a.equal(n.actors.foe.hp,kind==='teleport'?100:96);
 }
 const {state,world}=setup();state.actors.foe.mapParticipant.position=p(1);const n=cast(state,world);n.actors.foe.mapParticipant.position=p(3);sync(n,world,{route:{id:'foe',from:p(1),to:p(3),kind:'teleport'}});a.equal(n.actors.foe.hp,96);
});
test('daño de sobrelanzamiento, resistencias, inmunidad y vulnerabilidad usan el motor de combate',()=>{
 for(const [defenses,hp]of [[{},94],[{resistances:['slashing']},97],[{immunities:['slashing']},100],[{vulnerabilities:['slashing']},88]]){
  const {state,world}=setup();Object.assign(state.actors.foe,defenses);state.actors.foe.mapParticipant.position=p(1);const n=cast(state,world,{level:3});n.actors.foe.mapParticipant.position=p(3);sync(n,world);a.equal(n.actors.foe.hp,hp);
 }
 const {state,world}=setup();state.actors.foe=K.instantiate('werewolf-hybrid');state.actors.foe.mapParticipant={version:1,position:p(1),relation:'hostile'};const n=cast(state,world);const hp=n.actors.foe.hp;n.actors.foe.mapParticipant.position=p(3);sync(n,world);a.equal(n.actors.foe.hp,hp-4);
});
test('paredes y altura impiden daño; perder concentración o incapacitar al lanzador elimina la zona',()=>{
 const {state,world}=setup();const n=cast(state,world);a.equal(sync(n,{...world,canAffect:()=>false},{now:10.1}).events.length,0);
 n.actors.foe.mapParticipant.position=p(3,0,2);a.equal(sync(n,world,{now:10.2}).events.some(e=>e.targetId==='foe'),false);
 n.player.conditions=['stunned'];a.equal(sync(n,world).changed,true);a.equal(n.spellZones,undefined);a.equal(n.player.spellcasting.concentration,null);
});
test('exploración: pulsa con el reloj, no por frame, expira y se retira al cambiar concentración',()=>{
 const {state,world}=setup(),n=cast(state,world);sync(n,world,{now:10.1});a.equal(n.actors.foe.hp,96);sync(n,world,{now:10.1});a.equal(n.actors.foe.hp,96);sync(n,world,{now:10.2});a.equal(n.actors.foe.hp,92);
 sync(n,world,{now:11});a.equal(n.actors.foe.hp,64);a.equal(n.spellZones,undefined);a.equal(n.player.spellcasting.concentration,null);
 const stop=Z.stop(cast(state,world));a.equal(stop.spellZones,undefined);a.equal(state.player.spellcasting.concentration,undefined);
 const replacement=M.cast(cast(state,world),{id:'veil',revision:state.revision+1,actorId:'player',spellId:'invisibility',slotLevel:2,targets:['player'],now:10.2,components:{verbal:true,somatic:true,material:true},targetConfirmed:true},{world,random:()=>0});a.equal(replacement.spellZones,undefined);
});
test('guardar/cargar conserva zona y marcas de entrada; rechaza volumen o temporizadores alterados',()=>{
 const {state,world}=setup();state.actors.foe.mapParticipant.position=p(1);const n=cast(state,world);n.actors.foe.mapParticipant.position=p(3);sync(n,world);
 const loaded=Save.migrate(clone(n),n.player);a.deepEqual(loaded.spellZones,n.spellZones);a.equal(sync(loaded,world).events.length,0);a.equal(loaded.actors.foe.hp,96);
 for(const modify of [s=>s.spellZones[0].area.size=100,s=>s.spellZones[0].expires=NaN,s=>s.spellZones.push(s.spellZones[0])]){const bad=clone(n);modify(bad);a.equal(B.validState(bad),false);}
});
test('sesión real: tick, inicio de turno, entrada al caminar y liberación de recursos visuales',()=>{
 const {state,world,movePlayer}=setup(),game={dnd:cast(state,world)};let now=10;const drawn=[];
 const session=Engine.create({gameState:game,document:null,identity:{characterId:'self',rulesetId:'dnd'},sessionId:'zones',readPlayer:world.playerPosition,readMinute:()=>now,save(){},notice(){},random:()=>0,teleportWorld:{...world,renderSpellZones:list=>drawn.push(list)},targetPort:{read:()=>null,list:()=>[],canAttack:()=>false,receiveHit(){}}});
 session.tick();a.equal(drawn.at(-1).length,1);a.equal(game.dnd.actors.foe.hp,100);
 session.creatureTurn({id:'turn-foe',actorId:'foe',phase:'start'});a.equal(game.dnd.actors.foe.hp,96);session.tick();a.equal(game.dnd.actors.foe.hp,96);
 movePlayer(p(3));session.walkStep(p(0),p(3));a.equal(game.dnd.player.hp,36);session.tick();a.equal(game.dnd.player.hp,36);
 game.dnd.player.spellcasting.concentration=null;session.tick();a.equal(game.dnd.spellZones,undefined);a.equal(drawn.at(-1).length,0);session.close();a.equal(drawn.at(-1).length,0);
});
test('dos nubes solapadas: aplica la de mayor nivel y al terminar queda la otra; mismo resolvedor para un NPC con ficha',()=>{
 const {state,world}=setup(),first=cast(state,world);first.actors.npc={...clone(first.player),features:{},spellcasting:clone(state.player.spellcasting),mapParticipant:{version:1,position:p(5),relation:'hostile',instanceId:'npc'}};
 const n=M.cast(first,{id:'npc-cloud',revision:first.revision,actorId:'npc',spellId:'cloud-of-daggers',slotLevel:3,spatial:{point:p(3)},now:10,components:{verbal:true,somatic:true,material:true}},{world,random:()=>{throw Error('Sin daño inicial');}});
 a.equal(n.spellZones.length,2);a.equal(n.actors.npc.features.capacityUses['class:slot:3'],1);a.ok(B.validState(n));sync(n,world,{now:10.1});a.equal(n.actors.foe.hp,94);
 n.actors.npc.spellcasting.concentration=null;sync(n,world,{now:10.2});a.equal(n.actors.foe.hp,90);a.equal(n.spellZones.length,1);
});
test('daño de la propia nube puede romper concentración y retira su entidad en el mismo evento',()=>{
 const {state,world,movePlayer}=setup(),n=cast(state,world);movePlayer(p(3));sync(n,world,{route:{id:'player',from:p(0),to:p(3),kind:'walk'}});
 a.equal(n.player.hp,36);a.equal(n.player.spellcasting.concentration,null);a.equal(n.spellZones,undefined);
});
test('guardar durante un turno no repite daño al restaurar; entrar y comenzar turno conservan marcas separadas',()=>{
 const {state,world}=setup(),n=cast(state,world);n.creatureTurns={version:1,order:['foe','player'],at:0,round:1,active:true};sync(n,world);a.equal(n.actors.foe.hp,96);
 const loaded=Save.migrate(clone(n),n.player);sync(loaded,world);a.equal(loaded.actors.foe.hp,96);a.deepEqual(loaded.spellZones[0].lastStart,n.spellZones[0].lastStart);
});
test('el punto de Nube de dagas requiere camino libre, sin exigir iluminación o ver una criatura',()=>{
 const {state,world}=setup();const dark={...world,canSee:()=>false};a.ok(cast(state,dark).spellZones);a.throws(()=>cast(state,{...dark,canAffect:()=>false}),/SPATIAL/);
});
test('una copia de un movimiento antiguo no vuelve a atravesar la nube al pasar a otro turno',()=>{
 const {state,world}=setup();state.actors.foe.mapParticipant.position=p(1);const game={dnd:cast(state,world)};game.dnd.creatureTurns={version:1,order:['foe','player'],at:0,round:1,active:true};
 const session=Engine.create({gameState:game,document:null,identity:{characterId:'self',rulesetId:'dnd'},sessionId:'old-move',readPlayer:world.playerPosition,readMinute:()=>10,save(){},notice(){},random:()=>0,teleportWorld:world,targetPort:{read:()=>null,list:()=>[],canAttack:()=>false,receiveHit(){}}});
 game.dnd.actors.foe.mapParticipant.position=p(5);game.dnd.lastOpportunity={targetId:'foe',previous:p(1),position:p(5),movement:'walk'};
 // La posición final ya está fuera. El registro es anterior al cambio de turno.
 session.tick();const hp=game.dnd.actors.foe.hp;session.creatureTurn({actorId:'foe',phase:'end'});session.creatureTurn({actorId:'player',phase:'start'});a.equal(game.dnd.actors.foe.hp,hp);session.close();
});
test('Prolongado, Distante, Sutil y Rápido mantienen duración, alcance, componentes y economía',()=>{
 for(const mode of ['extended','distant','subtle','quickened']){
  const {state,world}=setup();state.player.features.feats=[{id:'metamagic-adept',metamagic:[mode,mode==='subtle'?'extended':'subtle'],resource:{uses:2,recovery:'long-rest'}}];
  if(mode==='quickened')state.creatureTurns={version:1,order:['player','foe'],at:0,round:1,active:true};
  const n=cast(state,world,{metamagic:mode,point:mode==='distant'?p(30):p(3),...(mode==='subtle'?{components:{material:true}}:{})});
  a.equal(n.spellZones[0].expires,mode==='extended'?12:11);a.equal(n.lastSpell.metamagicCost,mode==='quickened'?2:1);
  if(mode==='quickened'){a.deepEqual(n.creatureTurns.bonusActionsUsed,['player']);a.equal(n.creatureTurns.actionsUsed,undefined);}
  if(mode==='extended'){sync(n,world,{now:11.1});a.ok(n.spellZones);sync(n,world,{now:12});a.equal(n.spellZones,undefined);}
 }
});
test('no ofrece Potenciado al lanzar una zona cuyo daño sólo se tira después',()=>{
 const {state}=setup();state.player.features.feats=[{id:'metamagic-adept',metamagic:['empowered','subtle'],resource:{uses:2,recovery:'long-rest'}}];a.equal(M.metamagicOptions(state.player,'cloud-of-daggers').some(m=>m.id==='empowered'),false);
});
