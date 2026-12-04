'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat'),E=require(d+'fh-dnd-bestiary'),P=require(d+'fh-dnd-participants'),
 C=require(d+'fh-dnd-capacities'),M=require(d+'fh-dnd-spell-actions'),F=require(d+'fh-dnd-creator-model'),T=require(d+'fh-dnd-rules-strings');
const {input}=require('./dnd-progression.test.cjs');
const rng=(...xs)=>()=>{a.ok(xs.length,'tirada no esperada');return xs.shift();};
function make(fire,wizard=fire){
 const b=input(wizard?'wizard':'fighter',4);b.raceChoices.languages=[];b.speciesId=fire?'tiefling':'gnome';
 if(!fire)b.subraceId='forest';
 if(wizard){
  const q=b.progression.choices;if(fire){if(!q.cantrips.includes('fire-bolt'))q.cantrips[0]='fire-bolt';}
  else q.cantrips=['mage-hand','acid-splash','fire-bolt','ray-of-frost'];
  q.prepared.push(q.spellbook.find(x=>!q.prepared.includes(x)));
 }
 b.progression.advancements[4]={kind:'feat',feat:{id:fire?'flames-phlegethos':'fade-away',choices:{ability:fire?'int':'dex'}}};
 const s=B.initialState(F.create(b,T).character);
 return P.place(s,{id:'ogre',species:'ogre',relation:'hostile',position:{floor:0,x:3,z:2}},{canOccupy:()=>true});
}
const step=(s,phase)=>E.turn(s,{id:phase+s.revision,phase,revision:s.revision});
function strike(s,{distance=5,random,chooseFade}={}){
 return E.strike(s,{id:'strike-'+s.revision,actorId:'ogre',targetId:'player',actionId:'action-0',revision:s.revision,
  context:{melee:true,distanceFt:distance,targetSeesAttacker:true}},{confirmed:true,random,chooseFade,now:120});
}
test('repite una cara de fuego una vez, aura opcional y represalia sólo en impacto cuerpo a cuerpo a 5 ft',()=>{
 const s=P.start(make(true),'initial'),args={id:'fire',actorId:'player',spellId:'fire-bolt',targets:['ogre'],
  components:{verbal:true,somatic:true},targetConfirmed:true,now:120,ignite:true,revision:s.revision};
 let asked=0;
 const f=M.cast(s,args,{random:rng(.9,0,.6),chooseFlamesDie:()=>{asked++;return true;}});
 a.equal(f.lastSpell.events[0].damage,7);a.equal(f.lastSpell.flamesRerolls,1);a.equal(asked,1);
 a.deepEqual([30,31,60,60.1].map(ft=>B.lightAt(f.player,ft)),['bright','dim','dim','none']);
 const again=M.cast(s,{...args,ignite:false},{random:rng(.9,0,0),chooseFlamesDie:()=>true});
 a.equal(again.lastSpell.events[0].damage,1);a.equal(again.player.phlegethos,undefined);
 const n=step(step(f,'end'),'start'),before=n.actors.ogre.hp;
 const x=strike(n,{random:rng(.9,0,0,.99)});
 a.equal(x.lastEncounterAction.phlegethos.damage,4);a.equal(x.actors.ogre.hp,before-4);
 a.equal(strike(n,{distance:6,random:rng(.9,0,0)}).lastEncounterAction.phlegethos,undefined);
 a.equal(strike(n,{random:rng(0)}).lastEncounterAction.phlegethos,undefined);
 const own=step(step(x,'end'),'start');a.ok(own.player.phlegethos);
 a.equal(step(own,'end').player.phlegethos,undefined);
});
test('Desvanecerse gasta reacción y uso sólo tras daño, invisibilidad no apilada ni prolongada',()=>{
 const s=P.start(make(false),'initial'),n=step(step(s,'end'),'start');
 a.equal(strike(n,{random:rng(0),chooseFade:()=>{throw Error('un fallo no debe ofrecer reacción');}}).player.fadeAway,undefined);
 const no=strike(n,{random:rng(.9,0,0),chooseFade:()=>false});a.equal(no.player.fadeAway,undefined);
 const x=strike(n,{random:rng(.9,0,0),chooseFade:()=>true});
 a.equal(x.player.fadeAway.round,2);a.ok(x.creatureTurns.reactionsUsed.includes('player'));a.ok(B.invisible(x.player));
 a.equal(C.balances(x.player).find(b=>b.key==='feat:fade-away').remaining,0);
 a.equal(B.rollAttack(x.actors.ogre,x.player,{random:rng(.9,0)}).roll,1);
 a.equal(B.rollAttack(x.player,x.actors.ogre,{random:rng(0,.9)}).roll,19);
 a.equal(B.rollAttack(x.player,x.actors.ogre,{random:rng(0),sourceSeen:true}).roll,1);
 const own=step(step(x,'end'),'start');a.ok(own.player.fadeAway);
 a.equal(step(own,'end').player.fadeAway,undefined);
 own.player.conditions=['invisible'];B.breakFade(own.player);a.equal(B.invisible(own.player),true);
 a.equal(C.balances(C.recover(x.player,'short-rest')).find(b=>b.key==='feat:fade-away').remaining,1);
});

test('la invisibilidad no se rompe por magia de apoyo, sí por forzar una salvación',()=>{
 let s=make(false,true);
 a.ok(B.tryFade(s,'player',1,{now:120,chooseFade:()=>true}));
 const cue={id:'support',actorId:'player',spellId:'mage-hand',revision:s.revision,targets:['player'],
  targetConfirmed:true,components:{verbal:true,somatic:true},manual:true,outcomes:[{targetId:'player'}]};
 s=M.cast(s,cue,{dm:true});a.ok(s.player.fadeAway);
 const target={...cue,id:'save',spellId:'acid-splash',revision:s.revision,manual:false,targets:['ogre'],outcomes:undefined};
 s=M.cast(s,target,{random:rng(.99,0)});
 a.ok(s.lastSpell.events[0].saved);a.equal(s.player.fadeAway,undefined);
});
test('terminar Rondas no deja efectos ligados al número de ronda de otro combate',()=>{
 const s=P.start(make(false),'start');
 a.ok(B.tryFade(s,'player',1,{now:120,chooseFade:()=>true}));
 const before=step(s,'end'),next=E.endEncounter(before,{id:'end',revision:before.revision});
 a.equal(next.player.fadeAway.round,null);a.equal(B.expireTimed(next.player,{now:120.1}),false);
 a.equal(B.expireTimed(next.player,{now:120.2}),true);
});
