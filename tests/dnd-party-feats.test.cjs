'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const S=require(d+'fh-dnd-sheet'),B=require(d+'fh-dnd-combat'),P=require(d+'fh-dnd-participants'),F=require(d+'fh-dnd-party-feats'),A=require(d+'fh-dnd-save-adapter');
function base(){
 const p=S.createPilot();p.level=5;p.abilities.cha=16;p.hp=8;p.maxHp=50;
 p.features.feats=[{id:'chef'},{id:'inspiring-leader'}];
 const world={canOccupy:()=>true},put=(s,id,relation,x)=>P.place(s,{id,species:'ogre',relation,position:{floor:0,x,z:2}},world);
 let s=put(put(B.initialState(p),'ally','ally',2),'foe','hostile',5);s.actors.ally.hp=20;return s;
}
test('Discurso optativo para hasta seis amistosos a 30 ft, PG no se apilan y cada blanco espera su descanso',()=>{
 const s=base(),ask={confirmed:true,inReach:()=>true};s.actors.ally.temporaryHp=10;
 a.throws(()=>F.inspire(s,['ally'],{...ask,inReach:()=>false}));
 a.throws(()=>F.inspire(s,['foe'],ask));a.throws(()=>F.inspire(s,['player'],{...ask,confirmed:false}));
 const next=F.inspire(s,['player','ally'],ask);
 a.equal(next.bonus,8);a.equal(next.state.player.temporaryHp,8);a.equal(next.state.actors.ally.temporaryHp,10);
 const reloaded=A.migrate(next.state,s.player);a.equal(reloaded.player.inspiredByLeader,true);
 a.throws(()=>F.inspire(reloaded,['player'],ask));a.throws(()=>F.inspire(reloaded,['ally'],ask));
 a.doesNotThrow(()=>F.inspire(F.rested(reloaded,['ally']),['ally'],ask));
 a.throws(()=>F.inspire(P.start(s,'start'),['player'],ask));
});
test('Chef: comida un solo descanso corto y cura extra si gastó DG, alcance no inventado por la dote',()=>{
 const s=base(),good={confirmed:true,window:true,playerSpent:true,random:()=>.999};
 a.throws(()=>F.meal(s,['player'],{...good,already:true}));
 a.throws(()=>F.meal(s,['player'],{...good,window:false}));
 a.throws(()=>F.meal(s,['player'],{...good,playerSpent:false}));
 const next=F.meal(s,['player','ally'],good);
 a.equal(next.state.player.hp,16);a.equal(next.state.actors.ally.hp,28);
 a.deepEqual(next.results.map(x=>x.healed),[8,8]);
});
test('Chef: cocina según competencia, caduca ocho horas después, consume acción adicional y no acumula PG',()=>{
 const s=base(),cook=F.bake(s,400,{confirmed:true});a.equal(cook.count,3);
 a.equal(F.batches(cook.state,939)[0].count,3);
 a.equal(F.batches(cook.state,940).length,0);
 const start=P.start(cook.state,'start'),meal=F.eat(start,'player',680);
 a.equal(meal.state.player.temporaryHp,3);a.deepEqual(meal.state.creatureTurns.bonusActionsUsed,['player']);
 a.equal(F.batches(meal.state,680)[0].count,2);
 a.throws(()=>F.eat(meal.state,'player',680));a.throws(()=>F.eat(meal.state,'ally',680));
 const restored=A.migrate(cook.state,s.player);a.equal(F.batches(restored,900)[0].count,3);
 a.equal(F.bake(s,400,{confirmed:true,mode:'rest'}).state.partySupport.snacks[0].expires,880);
});
