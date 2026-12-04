'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const S=require(d+'fh-dnd-sheet'), B=require(d+'fh-dnd-combat'),E=require(d+'fh-dnd-bestiary'),P=require(d+'fh-dnd-participants'),A=require(d+'fh-dnd-save-adapter');
const dice=(...xs)=>()=>{a.ok(xs.length);return xs.shift();};
function scene(feat){
 const p=S.createPilot();p.features.feats=feat?[{id:feat}]:[];p.abilities.dex=14;
 p.inventory={version:1,items:[],coins:{pp:1,gp:0,ep:0,sp:0,cp:0}};
 return P.place(B.initialState(p),{species:'ogre',id:'foe',relation:'neutral',position:{floor:0,x:1,z:1}},{canOccupy:()=>true});
}
test('Alerta: +5 puede cambiar el primero; sorpresa sólo se evita si está consciente y en el primer turno',()=>{
 const begin=(f)=>P.start(scene(f),'begin',{rollInitiative:true,surprise:true,random:dice(.45,.75)});
 const yes=begin('alert'),no=begin(null);
 a.deepEqual(yes.creatureTurns.order,['player','foe']);a.equal(yes.creatureTurns.initiative[0].total,17);
 a.equal(E.ownActionAvailable(yes,'player'),true);a.equal(E.canReact(yes,'player'),true);
 a.deepEqual(no.creatureTurns.order,['foe','player']);a.ok(no.creatureTurns.surprised.includes('player'));
 a.equal(E.canReact(no,'player'),false);
 let s=no;for(const phase of ['end','start','end'])s=E.turn(s,{phase,revision:s.revision,id:'turn-'+s.revision});
 a.ok(!s.creatureTurns.surprised.includes('player'));
 const unconscious=scene('alert');unconscious.player.conditions.push('unconscious');
 a.ok(P.start(unconscious,'zzz',{surprise:true}).creatureTurns.surprised.includes('player'));
});
test('Alerta no quita ventaja de otro origen ni altera desventaja normal',()=>{
 const p=scene('alert').player,foe=E.instantiate('ogre');
 a.equal(B.attackRollFlags(foe,p,{unseenAttacker:true}).advantage,false);
 a.equal(B.attackRollFlags(foe,p,{unseenAttacker:true,advantage:true}).advantage,true);
 a.equal(B.attackRollFlags(foe,p,{unseenAttacker:true,disadvantage:true}).disadvantage,true);
 a.equal(B.attackRollFlags(foe,scene(null).player,{unseenAttacker:true}).advantage,true);
});
test('Sanador compra diez usos, sana según los DG del paciente, preserva el límite al reabrir y separa la estabilización',()=>{
 const state=scene('healer'),initial=P.buyKit(state,{approved:true});
 a.equal(P.healerUses(initial),10);a.equal(initial.player.inventory.coins.pp,0);a.equal(initial.player.inventory.coins.gp,5);
 initial.actors.foe.hp=0;initial.actors.foe.conditions=['unconscious'];
 a.throws(()=>P.useKit(initial,'foe','first-aid',{inReach:true}),/DND_HEALER/);
 const first=P.useKit(initial,'foe','first-aid',{inReach:true,aliveAtZero:true});
 a.equal(first.amount,1);a.equal(first.state.actors.foe.hp,1);a.equal(P.healerUses(first.state),9);
 a.equal(first.state.actors.foe.healerTreated,undefined);
 a.throws(()=>P.useKit(first.state,'foe','heal',{inReach:false}),/DND_HEALER/);
 const good={inReach:true,random:dice(0)},healed=P.useKit(first.state,'foe','heal',good);
 a.equal(healed.amount,12);a.equal(healed.hd,7);
 const reloaded=A.migrate(healed.state,state.player);
 a.throws(()=>P.useKit(reloaded,'foe','heal',{inReach:true}),/DND_HEALER/);
 const rearmed=P.start(P.recoverTreatment(reloaded,'foe'),'fight');
 const applied=P.useKit(rearmed,'foe','heal',{inReach:true,random:dice(0)});
 a.equal(P.healerUses(applied.state),7);a.equal(E.ownActionAvailable(applied.state,'player'),false);
});
