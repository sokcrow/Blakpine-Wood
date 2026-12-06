'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat'),E=require(d+'fh-dnd-bestiary'),P=require(d+'fh-dnd-participants'),F=require(d+'fh-dnd-creator-model'),T=require(d+'fh-dnd-rules-strings');
const {input}=require('./dnd-progression.test.cjs');
const at=(feet,floor=0)=>({floor,x:5+feet*.3048,z:5}),canOccupy=()=>true;
function setup(id='mounted-combatant',rounds=true){
 const b=input('fighter',4);
 if(id)b.progression.advancements[4]={kind:'feat',feat:{id,choices:{}}};
 let s=B.initialState(F.create(b,T).character);
 for(const [id,species,relation,feet] of [['horse','riding-horse','ally',5],['goblin','goblin','hostile',10],['ogre','ogre','hostile',15]])
  s=P.place(s,{id,species,relation,position:at(feet)},{canOccupy});
 return rounds?P.start(s,'start'):s;
}
const mount=(s,extra={})=>P.mounting(s,{mountId:'horse',mode:'controlled',riderPoint:at(0),remainingFt:30,consent:true,bodyFits:true,trained:true,canOccupy,...extra});
test('Montar exige una criatura dispuesta y más grande, alcance de 5 ft y la mitad de la velocidad',()=>{
 const s=setup(),half=B.movementSpeed(s.player)/2;
 assert.throws(()=>mount(s,{remainingFt:half-.1}),/DND_MOUNT/);
 assert.throws(()=>mount(s,{riderPoint:at(0,1)}),/DND_MOUNT/);
 assert.throws(()=>mount(s,{riderPoint:at(-1)}),/DND_MOUNT/);
 assert.throws(()=>mount(s,{consent:false}),/DND_MOUNT/);
 assert.throws(()=>mount(s,{bodyFits:false}),/DND_MOUNT/);
 assert.throws(()=>mount(s,{trained:false}),/DND_MOUNT/);
 assert.throws(()=>mount(s,{mountId:'goblin',riderPoint:at(5)}),/DND_MOUNT/);
 const n=mount(s);assert.equal(n.cost,half);
 assert.deepEqual(n.to,s.actors.horse.mapParticipant.position);
 assert.equal(n.state.creatureTurns.tacticalMovement.standFeet,half);
 assert.throws(()=>mount(n.state,{mountId:null,riderPoint:at(5),to:at(0)}),/DND_MOUNT/);
 assert.equal(s.player.mountedOn,undefined);
 assert.equal(P.riderMount(mount(setup(null,false),{trained:false,mode:'independent'}).state).mode,'independent');
});
test('Beneficios de Combatiente montado sólo con montura real y jinete capaz',()=>{
 let s=mount(setup(null)).state;
 assert.equal(P.mountedMeleeAdvantage(s,'goblin'),false);
 assert.equal(P.redirectMountAttack(s,'horse',()=>true),'horse');
 s=mount(setup()).state;
 assert.equal(P.mountedMeleeAdvantage(s,'goblin'),true);
 assert.equal(P.mountedMeleeAdvantage(s,'ogre'),false);
 assert.equal(P.redirectMountAttack(s,'horse',()=>false),'horse');
 assert.equal(P.redirectMountAttack(s,'horse',()=>true),'player');
 assert.equal(P.redirectMountAttack(s,'goblin',()=>true),'goblin');
 const effect={ability:'dex',halfOnSuccess:true,total:9};
 assert.equal(P.mountedDamageAfterSave(s,'horse',{...effect,success:true}),0);
 assert.equal(P.mountedDamageAfterSave(s,'horse',{...effect,success:false}),4);
 assert.equal(P.mountedDamageAfterSave(s,'horse',{...effect,ability:'con',success:true}),4);
 assert.equal(P.mountedDamageAfterSave(s,'horse',{...effect,halfOnSuccess:false,success:false}),9);
 s.player.conditions=['incapacitated'];
 assert.equal(P.mountedMeleeAdvantage(s,'goblin'),false);
 assert.equal(P.redirectMountAttack(s,'horse',()=>true),'horse');
 assert.equal(P.mountedDamageAfterSave(s,'horse',{...effect,success:false}),9);
});
function pass(s){
 const n=E.turn(s,{phase:'end',id:'end-'+s.revision,revision:s.revision},{random:()=>0});
 return E.turn(n,{phase:'start',id:'start-'+n.revision,revision:n.revision},{random:()=>0});
}
test('La montura controlada empata iniciativa, tiene turno y acciones propias y no ataca',()=>{
 const r=mount(setup(null,false)),s=P.start(r.state,'mounted-turn',{rollInitiative:true,random:()=>.5});
 const pi=s.creatureTurns.order.indexOf('player');
 assert.equal(s.creatureTurns.order[pi+1],'horse');
 assert.equal(s.creatureTurns.initiative.find(x=>x.id==='horse').total,s.creatureTurns.initiative.find(x=>x.id==='player').total);
 let t=s;
 while(t.creatureTurns.order[t.creatureTurns.at]!=='horse')t=pass(t);
 assert.throws(()=>E.strike(t,{id:'hoof',actorId:'horse',targetId:'goblin',actionId:'action-0',revision:t.revision},{confirmed:true}),/DND_ENCOUNTER_INVALID/);
 const n=P.mountTravel(t,{riderPoint:r.to,to:at(70),action:'dash',confirmed:true,canTraverse:()=>true});
 assert.equal(n.limit,120);assert.ok(Math.abs(n.feet-65)<1e-8);
 assert.equal(n.state.actors.horse.mapParticipant.position.x,n.to.x);
 assert.deepEqual(n.state.creatureTurns.actionsUsed,['horse']);
 assert.throws(()=>P.mountTravel(n.state,{riderPoint:n.to,to:at(80),action:'dodge',confirmed:true,canTraverse:()=>true}),/DND_MOUNT/);
 assert.throws(()=>P.mountTravel(n.state,{riderPoint:n.to,to:at(80),confirmed:true,canTraverse:()=>false}),/DND_MOUNT/);
});
test('La montura hace su propia salvación de área: falla con 4 PG o salva sin daño',()=>{
 const S=require(d+'fh-dnd-spell-actions');
 for(const [feat,passDie,loss] of [['mounted-combatant',0,4],['mounted-combatant',.99,0],[null,0,8],[null,.99,4]]){
  let n=mount(setup(feat,false)).state;
  n=P.place(n,{id:'mage',species:'mage',relation:'hostile',position:at(25)},{canOccupy});
  n=P.start(n,'go');while(n.creatureTurns.order[n.creatureTurns.at]!=='mage')n=pass(n);
  const hp=n.actors.horse.hp;let i=0;
  const out=E.mapSpell(n,{id:'area',revision:n.revision,actorId:'mage',source:'spellcasting',spellId:'fireball',affectsMount:true},{origin:at(5),confirmed:true,dice:S.dice,random:()=>i++===0?passDie:0});
  assert.equal(out.lastMapSpell.mountResult.damage,loss);
  assert.equal(out.actors.horse.hp,hp-loss);
  assert.equal(n.player.hp,out.player.hp);
 }
});
test('Si empujan a la montura, el jinete salva DES CD 10 para seguir o cae en un espacio libre',()=>{
 const s=mount(setup()).state;
 s.actors.horse.mapParticipant.position=at(10);
 const r={cause:'forced',riderPoint:at(5),landing:[at(15,1),{x:8.048,z:6.524,floor:0}],clear:()=>true};
 const yes=P.settleMount(s,{...r,random:()=>.99});
 assert.equal(yes.save.dc,10);assert.equal(yes.stayed,true);assert.deepEqual(yes.to,at(10));
 const no=P.settleMount(s,{...r,random:()=>0});
 assert.equal(no.stayed,false);assert.equal(no.state.player.mountedOn,undefined);
 assert.ok(no.state.player.conditions.includes('prone'));assert.equal(no.to.floor,0);
 s.actors.horse.conditions=['prone'];
 const reaction=P.settleMount(s,{...r,cause:'mount-prone',riderPoint:at(10),chooseReaction:()=>true});
 assert.equal(reaction.prone,false);assert.ok(reaction.state.creatureTurns.reactionsUsed.includes('player'));
});
test('Trayecto montado: el terreno difícil consume sus pies del recorrido, no los del jinete',()=>{
 const a={floor:0,x:.762,z:.762},b={...a,x:3.81};
 const extra=P.mountTerrainCost(a,b,p=>p.x>=1.524&&p.x<3.048);
 assert.ok(Math.abs(extra-5)<1e-8);
 assert.equal(P.mountTerrainCost(a,{...b,floor:1},()=>true),0);
});

test('Salir de lado desde el límite provoca sin inventar una entrada al rozar desde fuera',()=>{
 const origin=at(0),edge=at(5),lateral={...edge,z:edge.z+1.524};
 assert.deepEqual(E.reachCrossings(origin,edge,lateral,5),[{kind:'exit',t:0,position:edge}]);
 assert.deepEqual(E.reachCrossings(origin,{...edge,z:edge.z-1.524},lateral,5),[]);
 assert.deepEqual(E.reachCrossings(origin,origin,edge,5),[]);
 assert.deepEqual(E.reachCrossings(origin,edge,edge,5),[]);
 assert.deepEqual(E.reachCrossings(origin,edge,origin,5),[]);
});
