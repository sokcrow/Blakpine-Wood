'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat'),D=require(d+'fh-dnd-movement-feats'),E=require(d+'fh-dnd-bestiary'),
 P=require(d+'fh-dnd-participants'),M=require(d+'fh-dnd-creator-model'),T=require(d+'fh-dnd-rules-strings');
const {input}=require('./dnd-progression.test.cjs');
const at=(x,z=12.5)=>({floor:0,x:x*.3048,z:z*.3048});
const roll=(...n)=>()=>{a.ok(n.length);return n.shift();};
function make(id,positions){
 const b=input('fighter',4);b.progression.advancements[4]={kind:'feat',feat:{id,choices:{}}};
 let s=B.initialState(M.create(b,T).character);
 for(const [id,pos]of positions)s=P.place(s,{id,species:'ogre',relation:'hostile',position:pos},{canOccupy:()=>true});
 return P.start(s,'start');
}
test('Móvil aumenta 10 ft, respeta el costo de terreno y lo elimina al Correr durante el mismo turno',()=>{
 let s=make('mobile',[['ogre',at(20)]]);
 a.equal(B.movementSpeed(s.player),40);
 s=D.changeGround(s,at(12),true);
 a.ok(D.rough(s,at(13)));a.ok(!D.rough(s,at(17)));
 D.record(s,at(12),at(14));
 a.equal(Math.round(D.budget(s).used),4);
 s=D.dash(s);a.equal(Math.round(D.budget(s).used),2);a.equal(D.budget(s).limit,80);
 D.record(s,at(14),at(14.5));a.equal(Math.round(D.budget(s).used*2)/2,2.5);
 a.throws(()=>D.dash(s),/DND_DASH/);
 const child=E.turn(s,{id:'end',phase:'end',revision:s.revision});
 a.equal(D.fraction(child,at(14),at(14.5)),0);
});
test('Móvil evita ataque de oportunidad del rival atacado incluso al fallar, no de los demás',()=>{
 const p=at(10,10),s=make('mobile',[['a',at(15,10)],['b',at(10,15)]]);
 const next=at(5,10);
 const built=()=>[{id:'action-0',reach:5}];
 a.equal(D.departures(s,p,next,built,()=>true).length,2);
 D.protect(s,'a',false);a.equal(D.departures(s,p,next,built,()=>true).length,2);
 D.protect(s,'a',true);const list=D.departures(s,p,next,built,()=>true);a.deepEqual(list.map(q=>q.id),['b']);
 const q=E.departureStrike(s,{id:'react',actorId:'b',actionId:'action-0',revision:s.revision,context:{melee:true,distanceFt:5,targetSeesAttacker:true}},
  {confirmed:true,random:roll(.9,0,0)});
 a.ok(q.creatureTurns.reactionsUsed.includes('b'));a.ok(q.player.hp<s.player.hp);
 a.equal(D.departures(q,p,next,built,()=>true).length,0);
});
test('Cargador sólo tras Correr; +5 en tramo recto, normal si giras, empujón de 10 ft sin forzar reacción',()=>{
 const start=make('charger',[['ogre',at(25)]]);
 a.equal(B.chargerReady(start.player,start),false);
 let s=D.dash(start);a.equal(B.chargerReady(s.player,s),true);
 const mild=B.attackProfile(s.player,{attackMode:'charger-hit',state:s});
 D.record(s,at(10),at(15));D.record(s,at(15),at(20));
 a.ok(B.chargeRun(s));a.equal(B.attackProfile(s.player,{attackMode:'charger-hit',state:s}).damageBonus,mild.damageBonus+5);
 const opts={mode:'charger',from:at(20),choice:'away',pushFt:10,canSee:()=>true,canMove:()=>true,random:roll(.99,0)};
 const shove=P.maneuver(s,'ogre',opts);
 a.equal(shove.pushed,10);a.ok(Math.abs(P.distance(shove.state.actors.ogre.mapParticipant.position,at(25))-10)<1e-6);
 a.deepEqual(shove.state.creatureTurns.bonusActionsUsed,['player']);a.ok(!shove.state.creatureTurns.reactionsUsed);
 D.record(s,at(20),at(20,17.5));a.equal(B.chargeRun(s),false);
 a.equal(B.attackProfile(s.player,{attackMode:'charger-hit',state:s}).damageBonus,mild.damageBonus);
 a.throws(()=>P.maneuver(s,'ogre',opts),/DND_SHOVE/);
});
test('Destrabarse no se conserva para el turno siguiente',()=>{
 let s=make('mobile',[['ogre',at(25)]]);
 s.creatureTurns.playerDisengaged=true;
 for(const phase of ['end','start','end','start'])
  s=E.turn(s,{id:'advance-'+s.revision,phase,revision:s.revision});
 a.equal(s.creatureTurns.order[s.creatureTurns.at],'player');
 a.equal(s.creatureTurns.playerDisengaged,undefined);
});
