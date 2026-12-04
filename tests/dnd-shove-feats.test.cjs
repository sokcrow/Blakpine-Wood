'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const S=require(d+'fh-dnd-sheet'), B=require(d+'fh-dnd-combat'),E=require(d+'fh-dnd-bestiary'),P=require(d+'fh-dnd-participants');
const dice=(...xs)=>()=>{a.ok(xs.length);return xs.shift();},origin={floor:0,x:2,z:2},near={...origin,x:3.524};
function fixture(id){
 const pc=S.createPilot();pc.features.feats=[{id,spells:id==='telekinetic'?[{id:'mage-hand',ability:'int',ignoreComponents:true}]:[]}];
 pc.features.creation={input:{shield:true}};pc.abilities.dex=14;pc.abilities.str=16;pc.abilities.int=16;pc.hp=pc.maxHp=40;
 return P.place(B.initialState(pc),{species:'ogre',id:'foe',relation:'hostile',position:near},{canOccupy:()=>true});
}
test('Telequinético: CD de la característica elegida, salvación voluntaria y 5 ft sin reacción entrometida',()=>{
 const s=P.start(fixture('telekinetic'),'begin'),base={mode:'telekinetic',choice:'away',from:origin,canSee:()=>true,canMove:()=>true};
 const no=P.maneuver(s,'foe',{...base,random:dice(.99)});a.equal(no.opposing,13);a.equal(no.moved,false);
 const yes=P.maneuver(s,'foe',{...base,willing:true});
 a.equal(yes.moved,true);a.ok(Math.abs(P.distance(origin,yes.state.actors.foe.mapParticipant.position)-10)<1e-8);
 a.equal(B.bonusActionAvailable(yes.state,'player'),false);a.equal(E.canReact(yes.state,'player'),true);
 const blocked=P.maneuver(s,'foe',{...base,willing:true,canMove:()=>false});a.equal(blocked.moved,false);
 a.throws(()=>P.maneuver(s,'foe',{...base,canSee:()=>false}),/DND_SHOVE/);
});
test('Mano de mago: alcance de 30 o 60 si ya se conoce, invisibilidad, caducidad y acciones independientes',()=>{
 const initial=fixture('telekinetic'),far={...origin,x:14.192};
 const req={mode:'cast',from:origin,to:far,now:100,clear:()=>true};
 a.throws(()=>P.handAction(initial,req),/DND_MAGE_HAND/);
 initial.player.spellcasting={spells:[{id:'mage-hand',ability:'int'}]};
 const s=P.start(initial,'begin'),cast=P.handAction(s,req);
 a.equal(cast.mageHand.invisible,true);a.equal(P.activeHand(cast,origin,100.99).expires,101);
 a.equal(P.activeHand(cast,origin,101),null);a.equal(E.ownActionAvailable(cast,'player'),false);
 a.throws(()=>P.handAction(cast,{...req,mode:'use'}),/DND_MAGE_HAND/);
});
test('Escudo: el derribo gasta acción adicional después de Atacar y aplica derribado, con movimiento para levantarse',()=>{
 const s=P.start(fixture('shield-master'),'begin'),base={mode:'shield',choice:'knock',from:origin,canSee:()=>true};
 a.throws(()=>P.maneuver(s,'foe',base),/DND_SHOVE/);
 s.creatureTurns.playerAttacked=true;
 const n=P.maneuver(s,'foe',{...base,random:dice(.95,0)});
 a.equal(n.prone,true);a.ok(B.attackRollFlags(n.state.player,n.state.actors.foe,{distanceFt:5}).advantage);
 a.ok(B.attackRollFlags(n.state.player,n.state.actors.foe,{distanceFt:10}).disadvantage);
 const next=E.turn(n.state,{phase:'end',id:'end',revision:n.state.revision}),creature=E.turn(next,{phase:'start',id:'foe',revision:next.revision});
 const stood=P.stand(creature,'foe');a.equal(stood.creatureTurns.practiceMovedFt,20);
 a.equal(stood.actors.foe.conditions.includes('prone'),false);
});
test('Maestro de escudos: bono sólo si es blanco único; reacción opcional sólo al salvar contra medio daño',()=>{
 const s=P.start(fixture('shield-master'),'begin'),req={dc:14,amount:10,type:'fire',half:true};
 const no=P.shieldCheck(s,{...req,random:dice(.45),chooseReaction:()=>a.fail('No es válida tras un fallo')});
 a.equal(no.extra,0);a.equal(no.damage,10);
 const half=P.shieldCheck(s,{...req,onlyYou:true,random:dice(.45),chooseReaction:()=>false});
 a.equal(half.extra,2);a.equal(half.damage,5);
 const zero=P.shieldCheck(s,{...req,onlyYou:true,random:dice(.45),chooseReaction:()=>true});
 a.equal(zero.damage,0);a.equal(zero.blocked,true);a.equal(E.canReact(zero.state,'player'),false);
 const multi=P.shieldCheck(s,{...req,random:dice(.75),chooseReaction:()=>true});
 a.equal(multi.extra,0);a.equal(multi.blocked,true);
});
