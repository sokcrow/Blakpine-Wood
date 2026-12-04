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
 a.throws(()=>F.inspire(reloaded,['player'],ask));
 a.equal(reloaded.actors.ally.inspiredByLeader,undefined);
 const accepted=F.inspire(reloaded,['ally'],{...ask,choose:({current,offered})=>{a.equal(current,10);a.equal(offered,8);return 'replace';}});
 a.equal(accepted.state.actors.ally.temporaryHp,8);
 a.throws(()=>F.inspire(accepted.state,['ally'],ask));
 a.doesNotThrow(()=>F.inspire(F.rested(accepted.state,['ally']),['ally'],ask));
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

test('La decisión de cada receptor conserva hasta una reserva menor y sólo bloquea a quien aceptó el discurso',()=>{
 const s=base();s.player.temporaryHp=1;s.actors.ally.temporaryHp=10;
 const r=F.inspire(s,['player','ally'],{confirmed:true,inReach:()=>true,choose:({id})=>id==='player'?'keep':'replace'});
 a.deepEqual(r.results,[{id:'player',accepted:false,temporaryHp:1},{id:'ally',accepted:true,temporaryHp:8}]);
 a.equal(r.state.player.inspiredByLeader,undefined);
 const reoffer=F.inspire(r.state,['player'],{confirmed:true,choose:()=> 'replace'});
 a.equal(reoffer.state.player.temporaryHp,8);a.equal(reoffer.state.player.inspiredByLeader,true);
});
test('El bocado puede conservar, reemplazar incluso por menos, o cancelarse sin gastar uso ni acción',()=>{
 for(const current of [1,5]){
  const s=base();s.player.temporaryHp=current;
  const initial=P.start(F.bake(s,0,{confirmed:true}).state,'start');
  for(const choice of ['keep','replace','cancel']){
   const r=F.eat(initial,'player',60,{choose:({current:n,offered})=>{a.equal(n,current);a.equal(offered,3);return choice;}});
   a.equal(r.state.player.temporaryHp,choice==='replace'?3:current);
   a.equal(F.batches(r.state,60)[0].count,choice==='cancel'?3:2);
   a.equal(B.bonusActionAvailable(r.state,'player'),choice==='cancel');
   if(choice==='cancel')a.equal(r.state,initial);
  }
 }
});
