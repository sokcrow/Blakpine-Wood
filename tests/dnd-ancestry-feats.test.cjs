'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const S=require(d+'fh-dnd-sheet'),B=require(d+'fh-dnd-combat'),E=require(d+'fh-dnd-bestiary'),P=require(d+'fh-dnd-participants'),
 C=require(d+'fh-dnd-capacities'),A=require(d+'fh-dnd-ancestry-combat'),M=require(d+'fh-dnd-creator-model'),T=require(d+'fh-dnd-rules-strings');
const {input}=require('./dnd-progression.test.cjs');
const here={floor:0,x:2,z:2};
const roll=(...n)=>()=>{a.ok(n.length,'tirada no esperada');return n.shift();};
function make(id){
 const b=input('fighter',4);b.raceChoices.languages=[];
 b.speciesId=id==='dragon-fear'?'dragonborn':'half-orc';
 if(id==='dragon-fear')b.raceChoices.ancestry='red';
 b.progression.advancements[4]={kind:'feat',feat:{id,choices:{ability:id==='dragon-fear'?'cha':'con'}}};
 return B.initialState(M.create(b,T).character);
}
const place=(s,id='ogro',species='ogre',feet=10)=>P.place(s,{id,species,relation:'hostile',
 position:{...here,x:here.x+feet*.3048}},{canOccupy:()=>true});
test('Miedo dracónico: CD CAR, selección, sentidos, inmunidad, aliento compartido y duración',()=>{
 const s=place(place(place(make('dragon-fear')),'sordo','ogre',15),'armadura','animated-armor',20);
 a.ok(s.actors.armadura.conditionImmunities.includes('frightened'));
 const r=A.release(s,{mode:'fear',from:here,ids:['ogro','sordo','armadura'],aware:['ogro','armadura'],now:100,confirmed:true,random:roll(0)});
 a.equal(r.dc,8+S.proficiency(s.player.level)+S.modifier(s.player.abilities.cha));
 a.deepEqual(r.state.actors.ogro.dragonFear,{dc:r.dc,expires:101});
 a.equal(r.state.actors.sordo.dragonFear,undefined);a.equal(r.state.actors.armadura.dragonFear,undefined);
 const base={mode:'breath',from:here,ids:['ogro'],confirmed:true,now:100,random:roll(0,0,.95)};
 a.throws(()=>A.release(r.state,base),/DND_CAPACITY_EMPTY/);
 const breath=A.release(s,base);
 a.ok(breath.results[0].save.success);a.equal(breath.results[0].damage,1);
 a.equal(C.balances(C.recover(breath.state.player,'short-rest')).find(x=>x.key===A.key).remaining,1);
 a.equal(A.expires(r.state,100.99),r.state);a.equal(A.expires(r.state,101).actors.ogro.dragonFear,undefined);
 a.throws(()=>A.release(place(s,'far','ogre',31),{...base,mode:'fear',ids:['far'],aware:['far']}),/DND_DRACONIC_RANGE/);
});
test('Asustado: no acerca por voluntad, desventaja sólo si ve al origen y repite SAB por daño',()=>{
 const s=P.start(place(make('dragon-fear')),'start'),p=A.release(s,{mode:'fear',from:here,ids:['ogro'],aware:['ogro'],
  now:1,confirmed:true,random:roll(0)}).state;
 a.equal(E.ownActionAvailable(p,'player'),false);
 const options={origin:here,canTraverse:()=>true,canSee:()=>true};
 const turn=(s,phase)=>E.turn(s,{id:'switch-'+phase,phase,revision:s.revision});
 const q=turn(turn(p,'end'),'start'),ogre=q.actors.ogro;
 const moving={id:'m',actorId:'ogro',revision:q.revision,to:{...ogre.mapParticipant.position,x:here.x+5*.3048}};
 a.throws(()=>E.moveCreature(q,{...moving,movement:'walk'},options),/DND_DRAGON_FEAR_MOVE/);
 a.ok(E.moveCreature(q,{...moving,movement:'forced'},options).actors.ogro.dragonFear);
 a.equal(B.rollAttack(ogre,q.player,{fearSourceVisible:true,random:roll(.95,0)}).roll,1);
 a.equal(B.rollAttack(ogre,q.player,{fearSourceVisible:false,random:roll(.95)}).roll,20);
 a.equal(B.resolveDamage(ogre,[{type:'piercing',amount:1}],{random:roll(.95)}).target.dragonFear,undefined);
 a.ok(B.resolveDamage(ogre,[{type:'piercing',amount:1}],{random:roll(0)}).target.dragonFear);
});
test('Aguante incansable elige 1 PG, no se activa en muerte directa ni se recupera con descanso corto',()=>{
 const s=place(make('orcish-fury')),p=s.player;p.hp=4;
 const event=(p,amount,choice=true)=>B.resolveDamage(p,[{type:'bludgeoning',amount}],{chooseEndurance:()=>choice});
 a.equal(event(p,6,false).target.hp,0);
 a.equal(event(p,4+p.maxHp).target.hp,0);
 const used=event(p,6);a.equal(used.target.hp,1);a.equal(used.survival.id,'relentless-endurance');
 a.equal(event(C.recover(used.target,'short-rest'),6).target.hp,0);
 a.equal(event(C.recover(used.target,'long-rest'),6).target.hp,1);
 a.equal(C.balances(C.recover(used.target,'short-rest')).find(x=>x.key==='feat:orcish-fury').remaining,1);
});
test('Furia orca añade un dado de arma sólo tras impacto y permite reaccionar una vez',()=>{
 const s=P.start(place(make('orcish-fury')),'start');
 const w={actor:s.player,target:s.actors.ogro},action={actionId:'x',rulesetId:'dnd',action:'attack',actor:{kind:'player',id:'me'},target:{kind:'creature',id:'ogro'}};
 const dice={hit:19,damage:[1],criticalDamage:[]};
 const base=B.evaluate({...action,dice},w,s);
 const fury=B.evaluate({...action,dice:{...dice,orcFury:4}},w,s);
 a.equal(fury.damage,base.damage+4);a.ok(fury.orcFuryUsed);
 a.throws(()=>B.evaluate({...action,dice:{...dice,hit:1,orcFury:4}},w,s),/DND_DICE_OUT_OF_RANGE/);
 const critical={hit:20,damage:[8],criticalDamage:[1]};
 a.equal(B.evaluate({...action,dice:{...critical,orcFury:4}},w,s).damage,B.evaluate({...action,dice:critical},w,s).damage+12);
 const spent=C.spend(s.player,'feat:orcish-fury');
 a.equal(B.canOrcFury(spent,S.attack(spent)),false);
 a.equal(B.canOrcFury(C.recover(spent,'short-rest'),S.attack(spent)),true);
 a.equal(B.canOrcReply(s),false);
 s.orcishReply=s.revision;a.equal(B.canOrcReply(s),true);
 s.creatureTurns.reactionsUsed=['player'];a.equal(B.canOrcReply(s),false);
});
