'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const S=require(d+'fh-dnd-sheet'),B=require(d+'fh-dnd-combat'),K=require(d+'fh-dnd-bestiary'),coordinator=require('../juego/core/fh-session-coordinator');
function setup({type='piercing',feat=true,tracked=true}={}){
 const actor=S.createPilot();actor.attacks[0].damageType=type;actor.features.feats=feat?[{id:'piercer'}]:[];
 let state=B.initialState(actor);
 if(tracked)state=K.turn(state,{phase:'start',actorId:'player',id:'start',revision:state.revision});
 const target=B.combatant({hp:60}),intent={rulesetId:'dnd',action:'attack',actionId:'a',actor:{kind:'player',id:'hero'},target:{kind:'creature',id:'foe'}};
 const world={actor,target};
 return {intent,world,state,run:dice=>B.evaluate({...intent,dice},world,state)};
}
test('Perforador crítico: un d8 extra tirado, no un segundo máximo; modificador una vez',()=>{
 const t=setup(),d={hit:20,damage:[8],criticalDamage:[1],piercerCritical:6};
 const r=t.run(d);a.equal(r.damage,18);a.deepEqual(r.damageRolls,[8,1,6]);
 a.throws(()=>t.run({...d,piercerCritical:undefined}),/DND_DICE_OUT_OF_RANGE/);
 a.throws(()=>setup({type:'slashing'}).run(d),/DND_DICE_OUT_OF_RANGE/);
 a.throws(()=>setup({feat:false}).run(d),/DND_DICE_OUT_OF_RANGE/);
});
test('Repetición opcional usa el nuevo resultado aunque sea menor, sólo en impacto elegible',()=>{
 const t=setup(),d={hit:15,damage:[7],criticalDamage:[],piercerReroll:{index:0,face:2}};
 const r=t.run(d);a.equal(r.damage,5);a.equal(r.piercerRerolled,true);a.deepEqual(r.damageRolls,[2]);
 a.throws(()=>t.run({...d,hit:1}),/DND_DICE_OUT_OF_RANGE/);
 a.throws(()=>setup({tracked:false}).run(d),/DND_DICE_OUT_OF_RANGE/);
 t.state.creatureTurns.piercerUsed=['player'];a.throws(()=>t.run(d),/DND_DICE_OUT_OF_RANGE/);
 const s=K.turn(t.state,{phase:'end',actorId:'player',id:'end',revision:t.state.revision});
 const next=K.turn(s,{phase:'start',actorId:'player',id:'next',revision:s.revision});
 a.equal(next.creatureTurns.piercerUsed,undefined);
});
test('El coordinador ofrece al impactar, tira el dado extra y aplica una sola vez tras aceptar',()=>{
 const t=setup(),rolls=[20,5,2,1],seq=[];let applied=0;
 const session=coordinator.create().bindDndCombat({sessionId:'s',playerId:'hero',rulesAdapter:B,
  readContext:()=>({sessionId:'s',playerId:'hero',rulesetId:'dnd',revision:t.state.revision,minute:1,state:t.state}),
  readWorld:()=>t.world,apply:()=>{applied++;},roll:sides=>{seq.push(sides);return rolls.shift();}});
 let offered=0;const op={authorize:()=>true,execute:()=>null,choosePiercer:option=>{offered++;a.deepEqual(option.rolled,[5,2]);a.equal(option.value,2);return true;}};
 const request={...t.intent,sessionId:'s',revision:t.state.revision};
 const r=session.requestAttack(request,op);a.equal(r.damage,17);a.deepEqual(r.damageRolls,[8,5,1]);
 a.equal(session.requestAttack(request,op),r);a.equal(offered,1);a.equal(applied,1);
 a.deepEqual(seq,[20,8,8,8]);
});
test('El coordinador respeta rechazar la repetición; no ofrece después de un fallo',()=>{
 for(const hit of [1,18]){
  const t=setup(),rolls=[hit,6];
  const session=coordinator.create().bindDndCombat({sessionId:'s',playerId:'hero',rulesAdapter:B,
   readContext:()=>({sessionId:'s',playerId:'hero',rulesetId:'dnd',revision:t.state.revision,minute:1,state:t.state}),
   readWorld:()=>t.world,apply(){},roll:()=>rolls.shift()});
  let offered=0;const r=session.requestAttack({...t.intent,sessionId:'s',revision:t.state.revision},
   {authorize:()=>true,execute:()=>null,choosePiercer:()=>{offered++;return false;}});
  a.equal(offered,hit===1?0:1);a.equal(rolls.length,0);a.equal(r.piercerRerolled,undefined);
 }
});
test('Se puede elegir otro dado que el menor y cancelar con una selección inválida',()=>{
 a.equal(B.choosePiercerDie([7,2],8,()=>0),0);
 a.equal(B.choosePiercerDie([7,2],8,()=>1),1);
 for(const bad of [-1,2,null,false,'0'])a.equal(B.choosePiercerDie([7,2],8,()=>bad),null);
});
test('Látigo de espinas aplica Perforador al ataque, no al máximo del crítico, y gasta la acción',()=>{
 const M=require(d+'fh-dnd-spell-actions');
 const p=S.createPilot();p.features.feats=[{id:'piercer',spells:[{id:'thorn-whip',ability:'wis',uses:null}]}];
 const P=require(d+'fh-dnd-participants');const s=P.start(P.place(B.initialState(p),{id:'foe',species:'ogre',relation:'hostile',position:{floor:0,x:1,z:1}},{canOccupy:()=>true}),'begin');
 const req={actorId:'player',spellId:'thorn-whip',whipAttack:true,components:{verbal:true,somatic:true,material:true},slotLevel:0,targets:['foe'],targetConfirmed:true,id:'cast',revision:s.revision};
 const rolls=[.99,.75,.25,0];
 const next=M.cast(s,req,{random:()=>rolls.shift(),choosePiercer:({rolled})=>{a.deepEqual(rolled,[5,2]);return 0;}});
 const event=next.lastSpell.events[0];a.equal(event.piercerRerolled,true);a.equal(event.critical,true);a.equal(event.damage,9);
 a.deepEqual(next.creatureTurns.actionsUsed,['player']);
 a.deepEqual(next.creatureTurns.piercerUsed,['player']);
 a.equal(s.actors.foe.hp-next.actors.foe.hp,9);a.equal(rolls.length,0);
 a.throws(()=>M.cast(next,{...req,id:'second',revision:next.revision}),/DND_SPELL_UNAVAILABLE/);
 const miss=M.cast(s,req,{random:()=>0,choosePiercer:()=>a.fail('Fallo no usa Perforador')});
 a.equal(miss.lastSpell.events[0].damage,0);
});
