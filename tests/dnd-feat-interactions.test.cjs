'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat'),E=require(d+'fh-dnd-bestiary'),P=require(d+'fh-dnd-participants'),M=require(d+'fh-dnd-movement-feats'),S=require(d+'fh-dnd-sheet'),C=require(d+'fh-dnd-capacities'),A=require(d+'fh-dnd-save-adapter');
const put=(s,id,relation,x)=>P.place(s,{id,species:'ogre',relation,position:{floor:0,x,z:2}},{canOccupy:()=>true});
const make=()=>{const p=S.createPilot();p.features.feats=[{id:'fade-away',resource:{uses:1,recovery:'short-or-long-rest'}},{id:'bountiful-luck'},{id:'orcish-fury'}];return put(put(B.initialState(p),'ally','ally',2),'foe','hostile',5);};
const raw={dice:[1],roll:1},opt={visible:true,choose:()=>true,random:()=>.95,now:100};
test('Las reacciones de dotes comparten restricciones y el mismo uso en Rondas',()=>{
 for(const effect of ['slow','confusion']){
  const s=P.start(make(),'start');s.player.warlockEffects={[effect]:{expires:200,owner:'foe'}};
  s.orcishReply=s.revision;
  a.equal(E.canReact(s,'player'),false);a.equal(B.canOrcReply(s),false);
  a.equal(B.tryFade(s,'player',2,{now:100,chooseFade:()=>true}),false);
  a.equal(B.tryBountiful(s,'ally',raw,opt),raw);
  a.equal(C.balances(s.player).find(x=>x.key==='feat:fade-away').remaining,1);
 }
 const s=P.start(make(),'start');
 a.equal(B.tryFade(s,'player',2,{now:100,chooseFade:()=>true}),true);
 a.equal(B.tryBountiful(s,'ally',raw,opt),raw);
 a.deepEqual(s.creatureTurns.reactionsUsed,['player']);
});
test('Reacciones de exploración comparten reloj, sobreviven al guardado y no se recuperan al iniciar turno ajeno',()=>{
 const s=make();a.equal(B.tryBountiful(s,'ally',raw,opt).roll,20);
 const saved=A.migrate(s,make().player);
 a.equal(saved.player.reactionUntil,100.1);
 a.equal(B.tryFade(saved,'player',2,{now:100.05,chooseFade:()=>true}),false);
 let samples=[0,.9,.5];const turn=P.start(saved,'start',{now:100.05,rollInitiative:true,random:()=>samples.shift()});
 a.equal(turn.creatureTurns.order[0],'ally');a.equal(E.canReact(turn,'player'),false);
 a.equal(B.tryFade(saved,'player',2,{now:100.11,chooseFade:()=>true}),true);
 a.equal(C.recover(saved.player,'short-rest').reactionUntil,undefined);
});
test('Concentración de dote sin Lanzamiento de Conjuros sobrevive a reconstrucción sin conceder nuevos espacios',()=>{
 const p=S.createPilot();p.features.feats=[{id:'fey-touched',spells:[{id:'bless',uses:1,recovery:'long-rest'}]}];p.spellcasting=null;
 const s=B.initialState(p);s.player.spellcasting={concentration:{spellId:'bless',targets:['player'],actionId:'bless',duration:'1 minute'}};
 const restored=A.migrate(s,p);
 a.deepEqual(restored.player.spellcasting,s.player.spellcasting);
 a.equal(restored.player.spellcasting.slots,undefined);
 const changed=JSON.parse(JSON.stringify(p));changed.features.feats=[];
 a.equal(A.migrate(s,changed).player.spellcasting,null);
});
test('Todo PJ en combate de mapa utiliza presupuesto de movimiento, no sólo quienes poseen dotes',()=>{
 const s=make();s.player.features.feats=[];const n=P.start(s,'start');
 a.equal(M.enabled(n),true);
 const origin={floor:0,x:2,z:2},to={...origin,x:2+(n.player.speedFt+5)*.3048};
 a.ok(M.fraction(n,origin,to)<1);
 const dash=M.dash(n);a.equal(M.budget(dash).limit,n.player.speedFt*2);
 a.equal(E.ownActionAvailable(dash,'player'),false);
});
test('Salir del alcance tras Destrabarse no puede consumir reacción ni atacar por llamada directa',()=>{
 const s=P.start(make(),'start');s.creatureTurns.playerDisengaged=true;
 const action=s.actors.foe.actions.find(x=>Number.isFinite(x.attack_bonus));
 a.throws(()=>E.departureStrike(s,{actorId:'foe',actionId:action.id,id:'departure',revision:s.revision,context:{melee:true}},{confirmed:true,random:()=>.99}),/DND_OPPORTUNITY_UNAVAILABLE/);
 a.equal(E.canReact(s,'foe'),true);
});
