'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),R='../juego/rules/dnd/';
const C=require(R+'fh-dnd-combat'),K=require(R+'fh-dnd-bestiary'),S=require(R+'fh-dnd-sheet'),Save=require(R+'fh-dnd-save-adapter');
function dice(...values){let i=0;return ()=>{a.ok(i<values.length,'tirada inesperada');return values[i++];};}
function start(state,actorId,random=dice()){return K.turn(state,{phase:'start',actorId,id:'s'+state.revision,revision:state.revision},{random});}
function end(state,actorId){return K.turn(state,{phase:'end',actorId,id:'e'+state.revision,revision:state.revision});}
function spend(state,actorId){return K.spendReaction(state,{actorId,id:'r'+state.revision,revision:state.revision});}
function setup(){return K.add(C.initialState(S.createPilot()),'giant-spider','spider');}
function web(s,{random=dice(.99),context={distanceFt:15,visible:true}}={}){
 return K.strike(s,{id:'w'+s.revision,revision:s.revision,actorId:'spider',targetId:'player',actionId:'action-1',context},{confirmed:true,random});
}
function escape(s,roll){
 return K.escapeWeb(s,{id:'f'+s.revision,revision:s.revision,actorId:'player'},{random:dice(roll)});
}
test('Apresado: Telaraña 2014 primero ataca CA; no hace daño ni pide salvación',()=>{
 const s=start(setup(),'spider');
 a.throws(()=>web(s,{context:{distanceFt:15,visible:false},random:dice()}),/DND_WEB_UNAVAILABLE/);
 a.throws(()=>web(s,{context:{distanceFt:61,visible:true},random:dice()}),/DND_WEB_UNAVAILABLE/);
 const miss=web(s,{random:dice(0)});a.equal(miss.lastEncounterAction.hit,false);a.equal(miss.actors.spider.webSpent,true);
 const far=web(s,{random:dice(.99,0),context:{distanceFt:50,visible:true}});
 a.deepEqual(far.lastEncounterAction.dice,[20,1]);a.equal(far.lastEncounterAction.hit,false);
 const hit=web(s);
 a.equal(hit.lastEncounterAction.hit,true);a.equal(hit.lastEncounterAction.damage,0);
 a.equal(hit.lastEncounterAction.web.applied,true);a.equal(C.movementSpeed(hit.player),0);
 a.equal(s.player.webRestraint,undefined);
 a.throws(()=>web(hit,{random:dice()}),/DND_WEB_UNAVAILABLE/);
});
test('Apresado: desventaja en ataques propios y DES, ventaja para quien lo ataca',()=>{
 const p=web(start(setup(),'spider')).player,enemy=C.combatant({hp:30});
 a.equal(C.rollAttack(p,enemy,{random:dice(0,.99)}).roll,1);
 a.equal(C.rollAttack(enemy,p,{random:dice(0,.99)}).roll,20);
 a.equal(C.rollAttack(p,p,{random:dice(.45)}).dice.length,1);
 a.equal(C.savingThrow(p,'dex',12,{random:dice(.99,0)}).success,false);
 a.equal(S.testD20(p,'save','dex',{dc:12,random:dice(.99,0)}).dice.length,2);
 a.equal(C.savingThrow(p,'str',12,{random:dice(.99)}).dice.length,1);
});
test('Fuerza CD 12 al soltarse usa la acción; un fallo no deja volver a tirar',()=>{
 const hit=web(start(setup(),'spider'));
 a.throws(()=>escape(hit,.99),/DND_WEB_ESCAPE_UNAVAILABLE/);
 const player=start(end(hit,'spider'),'player');
 const fail=escape(player,0);a.equal(fail.lastWebEscape.success,false);a.equal(C.movementSpeed(fail.player),0);
 a.throws(()=>escape(fail,.99),/DND_WEB_ESCAPE_UNAVAILABLE/);
 const win=escape(player,.99);a.equal(win.lastWebEscape.success,true);a.equal(C.movementSpeed(win.player),30);
 a.equal(win.lastWebEscape.dc,12);
 const other=structuredClone(player);other.player.conditions=['restrained'];
 a.equal(C.movementSpeed(escape(other,.99).player),0,'no borra otro origen de Apresado');
});
test('Telaraña vuelve sólo con recarga 5–6 al comenzar su turno; no afecta inmunes',()=>{
 const s=start(setup(),'spider');s.player.conditionImmunities=['restrained'];
 const hit=web(s);a.equal(hit.lastEncounterAction.web.immune,true);
 a.equal(hit.player.webRestraint,undefined);
 const done=end(start(end(hit,'spider'),'player'),'player');
 const fail=start(done,'spider',dice(.5));
 a.equal(fail.actors.spider.webSpent,true);
 a.throws(()=>web(fail,{random:dice()}),/DND_WEB_UNAVAILABLE/);
 const ready=start(done,'spider',dice(.67));
 a.equal(ready.actors.spider.webSpent,undefined);
 a.equal(web(ready).lastEncounterAction.hit,true);
});
test('Reacciones: se gasta una y vuelve al comenzar el turno propio, no por cambio de ronda',()=>{
 const s=start(setup(),'spider'),p=spend(s,'player');
 a.equal(K.canReact(p,'player'),false);
 a.throws(()=>spend(p,'player'),/DND_REACTION_UNAVAILABLE/);
 const both=spend(p,'spider'),player=start(end(both,'spider'),'player');
 a.equal(K.canReact(player,'player'),true);
 a.equal(K.canReact(player,'spider'),false);
 const saved=Save.capture({dnd:spend(player,'player')},{});
 a.equal(Save.validateRulesetState(saved.rules.data),true);
 const next=start(end(saved.rules.data,'player'),'spider');
 a.equal(K.canReact(next,'spider'),true);
 a.equal(K.canReact(next,'player'),false);
 next.player.conditions=['incapacitated'];a.equal(K.canReact(next,'player'),false);
});
test('Reabrir con una ficha actualizada conserva la telaraña',()=>{
 const s=web(start(setup(),'spider')),saved=Save.capture({dnd:s},{});
 const p=S.createPilot();p.name='Ficha editada';
 const restored=Save.restore(saved.world,saved.rules.data,{__dndCharacter:{id:'edited',sheet:p}});
 a.equal(restored.dnd.player.name,'Ficha editada');a.equal(C.movementSpeed(restored.dnd.player),0);
});
