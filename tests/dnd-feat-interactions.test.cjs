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

test('Duelista defensivo suma competencia a la CA ya modificada, no sustituye otras bonificaciones',()=>{
 const s=make(),p=s.player;p.armorClass=12;p.features.feats=[{id:'defensive-duelist'}];
 p.attacks.push({id:'rapier',name:'Estoque',ability:'dex',damageCount:1,damageDie:8,damageType:'piercing',rangeFt:5,proficient:true,finesse:true});p.activeAttackId='rapier';
 let n=P.start(s,'start');n.creatureTurns.at=n.creatureTurns.order.indexOf('foe');
 const action=n.actors.foe.actions.find(x=>Number.isFinite(x.attack_bonus));
 const face=17-action.attack_bonus;let samples=[(face-.5)/20];
 const out=E.strike(n,{id:'attack',actorId:'foe',targetId:'player',actionId:action.id,revision:n.revision,context:{melee:true,evasiveAC:3}},{confirmed:true,random:()=>{a.ok(samples.length);return samples.shift();},chooseReaction:()=>true});
 a.equal(out.lastEncounterAction.hit,false);a.equal(out.player.hp,n.player.hp);
 a.deepEqual(out.creatureTurns.reactionsUsed,['player']);
});
test('La oportunidad puede alcanzar la montura en vez del jinete y gasta la reacción del atacante',()=>{
 const s=make();s.player.mountedOn={id:'ally',mode:'controlled',point:s.actors.ally.mapParticipant.position};
 const n=P.start(s,'start');n.creatureTurns.at=n.creatureTurns.order.indexOf('ally');
 const action=n.actors.foe.actions.find(x=>Number.isFinite(x.attack_bonus));
 const hit=E.departureStrike(n,{id:'mounted-departure',actorId:'foe',targetId:'ally',actionId:action.id,mountedTravel:true,revision:n.revision,context:{melee:true}},{confirmed:true,random:()=>.99});
 a.equal(hit.player.hp,n.player.hp);a.ok(hit.actors.ally.hp<n.actors.ally.hp);
 a.deepEqual(hit.creatureTurns.reactionsUsed,['foe']);
});
test('Maestro de armas de asta y Maestro de armas a dos manos comparten una única acción adicional',()=>{
 const s=make(),p=s.player;p.features.feats=[{id:'polearm-master'},{id:'great-weapon-master'}];
 p.attacks.push({id:'glaive',name:'Guja',ability:'str',damageCount:1,damageDie:10,damageType:'slashing',rangeFt:10,proficient:true,heavy:true,twoHanded:true});p.activeAttackId='glaive';
 const n=P.start(s,'start');n.creatureTurns.actionsUsed=['player'];n.creatureTurns.polearmPrimary='glaive';n.creatureTurns.greatWeaponFollowup=true;
 a.equal(B.canPolearmFollowup(n.player,n),true);a.equal(B.canGreatWeaponFollowup(n.player,n),true);
 n.creatureTurns.bonusActionsUsed=['player'];
 a.equal(B.canPolearmFollowup(n.player,n),false);a.equal(B.canGreatWeaponFollowup(n.player,n),false);
});
test('Precisión élfica y Afortunado resuelven dados en orden y sólo gastan un punto',()=>{
 const p=make().player;p.features.feats=[{id:'elven-accuracy'},{id:'lucky',resource:{uses:3,recovery:'long-rest'}}];
 let faces=[3,18,7],r=B.rollHitDice(3,true,()=>faces.shift(),()=>0);
 a.equal(r.roll,18);
 const next=B.ownFortune(p,r,{advantage:true,random:()=>.95,choose:i=>i.phase==='pick'?2:true});
 a.equal(next.roll,20);a.equal(B.luckyRemaining(p),2);
 a.deepEqual(next.dice,[3,18,7]);
});
test('Adepto marcial e Iniciado en combate consumen sus dados independientes y recuperan ambos al descansar',()=>{
 const p=make().player;p.features.feats=[{id:'martial-adept',maneuvers:['trip-attack','parry'],resource:{uses:1,recovery:'short-or-long-rest'}},{id:'fighting-initiate',style:'superior-technique',maneuver:'precision-attack',resource:{uses:1,recovery:'short-or-long-rest'}}];
 a.equal(B.spendManeuver(p,'trip-attack',{choose:()=> 'feat:martial-adept',random:()=>.5}).face,4);
 a.equal(B.spendManeuver(p,'precision-attack',{choose:()=> 'feat:fighting-initiate',random:()=>.5}).face,4);
 a.equal(B.spendManeuver(p,'parry',{choose:()=> 'feat:martial-adept'}),null);
 a.equal(B.superiority(C.recover(p,'short-rest'),'trip-attack').length,2);
});
test('Conjuros de reacción de clase respetan disparador, capacidad, turno y otras reacciones',()=>{
 const Magic=require(d+'fh-dnd-spell-actions'),s=make();s.player.spellcasting={slots:{1:2},spells:[{id:'shield',ability:'int',dc:12,attackBonus:4}]};
 const n=P.start(s,'start'),cast=(state,params)=>Magic.cast(state,{id:'shield-'+state.revision,revision:state.revision,actorId:'player',spellId:'shield',now:100,targets:['player'],targetConfirmed:true,slotLevel:1,manual:true,components:{verbal:true,somatic:true},outcomes:[{targetId:'player'}],...params},{dm:true});
 a.throws(()=>cast(n,{triggerConfirmed:false}),/DND_SPELL_UNAVAILABLE/);
 const hit=cast(n,{triggerConfirmed:true});
 a.deepEqual(hit.creatureTurns.reactionsUsed,['player']);a.equal(hit.player.features.capacityUses['class:slot:1'],1);
 a.throws(()=>cast(hit,{triggerConfirmed:true}),/DND_SPELL_UNAVAILABLE/);
 a.equal(B.tryFade(hit,'player',2,{now:100,chooseFade:()=>true}),false);
});
test('Concentración de un conjuro de dote expira con su duración real y se conserva hasta entonces',()=>{
 const Magic=require(d+'fh-dnd-spell-actions'),s=make();s.player.spellcasting=null;
 s.player.features.feats=[{id:'fey-touched',spells:[{id:'bless',ability:'wis',dc:12,attackBonus:4,uses:1,recovery:'long-rest'}]}];
 const n=Magic.cast(s,{id:'bless',revision:s.revision,actorId:'player',spellId:'bless',origin:'feat:fey-touched',targets:['player'],targetConfirmed:true,slotLevel:1,innate:true,manual:true,components:{verbal:true,somatic:true,material:true},outcomes:[{targetId:'player'}],now:100},{dm:true});
 a.equal(n.player.spellcasting.concentration.expires,101);
 const saved=A.migrate(n,s.player);a.equal(saved.player.spellcasting.concentration.expires,101);
 Magic.syncWarlockEffects(saved,100.99);a.ok(saved.player.spellcasting.concentration);
 Magic.syncWarlockEffects(saved,101);a.equal(saved.player.spellcasting.concentration,null);
});
test('Adepto elemental aplica su mínimo después de repetir un 1 con Llamas de Phlegethos',()=>{
 const Magic=require(d+'fh-dnd-spell-actions');let samples=[0,0,.5],repeats=0;
 const damage=Magic.dice('2d6',0,()=>samples.shift(),false,2,()=>{repeats++;return true;});
 a.equal(damage,6);a.equal(repeats,1);
});
