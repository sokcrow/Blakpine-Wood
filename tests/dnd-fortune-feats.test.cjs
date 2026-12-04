'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat'),E=require(d+'fh-dnd-bestiary'),P=require(d+'fh-dnd-participants'),
 C=require(d+'fh-dnd-capacities'),F=require(d+'fh-dnd-creator-model'),T=require(d+'fh-dnd-rules-strings');
const {input}=require('./dnd-progression.test.cjs');
const rng=(...xs)=>()=>{a.ok(xs.length,'tirada inesperada');return xs.shift();};
const choose=pick=>info=>info.phase==='pick'?pick:true;
function make(id){
 const b=input('fighter',4);if(id==='bountiful-luck'){b.speciesId='halfling';b.subraceId='lightfoot';b.raceChoices.languages=[];}
 b.progression.advancements[4]={kind:'feat',feat:{id,choices:{}}};
 return B.initialState(F.create(b,T).character);
}
function place(s,id,relation,feet){return P.place(s,{id,species:'ogre',relation,position:{floor:0,x:feet*.3048,z:2}},{canOccupy:()=>true});}
test('Afortunado puede elegir cualquiera de sus dados, consume uno y vuelve con descanso largo',()=>{
 const p=make('lucky').player,raw={dice:[2,18],roll:2};
 a.equal(B.ownFortune(p,raw,{choose:()=>false,random:rng()}).roll,2);a.equal(B.luckyRemaining(p),3);
 const x=B.ownFortune(p,raw,{choose:choose(1),random:rng(0)});
 a.deepEqual(x.lucky,{extra:1,pick:1,original:2});a.equal(x.roll,18);a.equal(B.luckyRemaining(p),2);
 const j=B.ownFortune(p,raw,{choose:choose(null),random:rng(.95)});
 a.equal(j.roll,2);a.equal(B.luckyRemaining(p),1);
 const save=B.savingThrow(p,'dex',10,{random:rng(0,.95),chooseLuck:choose(1)});
 a.ok(save.success);a.equal(save.roll,20);a.equal(B.luckyRemaining(p),0);
 a.equal(B.luckyRemaining(C.recover(p,'short-rest')),0);a.equal(B.luckyRemaining(C.recover(p,'long-rest')),3);
});
test('Afortunado en defensa no gasta reacción; dos jugadores gastando suerte se cancelan',()=>{
 const p=make('lucky').player;
 const q=B.incomingFortune(p,{dice:[20,19],roll:20},{choose:choose(1),random:rng(0)});
 a.equal(q.roll,1);a.equal(B.luckyRemaining(p),2);
 const r=B.incomingFortune(p,{dice:[3],roll:20,lucky:{original:3}},{choose:choose(1),random:rng(0)});
 a.equal(r.roll,3);a.equal(r.incomingLucky.cancelled,true);a.equal(B.luckyRemaining(p),1);
 const s=place(make('lucky'),'ogre','hostile',5);
 const ordered=P.start(s,'init',{rollInitiative:true,random:rng(0,.95,0),chooseLuck:choose(1)});
 a.equal(ordered.creatureTurns.initiative.find(x=>x.id==='player').roll,20);
 a.equal(B.luckyRemaining(ordered.player),2);
});
test('Suerte abundante distingue bando, alcance confirmado, dado 1, reacción y suspensión racial',()=>{
 let s=place(place(make('bountiful-luck'),'ally','ally',20),'enemy','hostile',10);
 s=P.start(s,'start');
 const raw={dice:[1,14],roll:1},opts={visible:true,choose:()=>true,random:rng(.95),now:120};
 a.equal(B.tryBountiful(s,'enemy',raw,opts),raw);
 a.equal(B.tryBountiful(s,'ally',raw,{...opts,visible:false}),raw);
 a.equal(B.tryBountiful(s,'ally',{dice:[2,14],roll:2},opts).roll,2);
 const q=B.tryBountiful(s,'ally',raw,opts);
 a.deepEqual(q.dice,[20,14]);a.equal(q.roll,14);a.ok(q.bountiful);
 a.deepEqual(s.creatureTurns.reactionsUsed,['player']);a.ok(!B.racialLucky(s.player));
 a.equal(B.tryBountiful(s,'ally',raw,opts),raw);
 a.equal(B.ownFortune(s.player,{dice:[1],roll:1},{choose:()=>true,random:rng()}).roll,1);
 a.equal(B.expireTimed(s.player,{round:1,hasTurns:true}),false);
 a.equal(B.expireTimed(s.player,{round:2,hasTurns:true}),true);
 a.equal(B.ownFortune(s.player,{dice:[1],roll:1},{choose:()=>true,random:rng(.95)}).roll,20);
});
test('salvación real del aliado aplica el nuevo 1 en caso de repetirlo',()=>{
 const s=P.start(place(make('bountiful-luck'),'ally','ally',20),'start');
 const request={id:'save',actorId:'ally',kind:'save',ability:'wis',dc:10,revision:s.revision};
 const r=E.allyTest(s,request,{random:rng(0),allyFortune:(n,id,raw,advantage)=>
  B.tryBountiful(n,id,raw,{advantage,visible:true,choose:()=>true,random:rng(0),now:120})});
 a.equal(r.lastAllyTest.roll,1);a.equal(r.lastAllyTest.success,false);a.ok(r.lastAllyTest.bountiful);
 a.ok(r.creatureTurns.reactionsUsed.includes('player'));
});
test('la salvación de concentración conserva el nuevo dado y guarda el punto gastado',()=>{
 const s=make('lucky'),p=s.player;
 p.spellcasting={concentration:{spellId:'bless'}};
 const r=B.resolveDamage(p,[{type:'bludgeoning',amount:3}],{random:rng(0,.9),chooseLuck:choose(1)});
 a.ok(r.target.spellcasting.concentration);
 a.equal(B.luckyRemaining(p),3);
 B.copyDamageResult(p,r);a.equal(B.luckyRemaining(p),2);
});
