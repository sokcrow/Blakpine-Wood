'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const S=require('../juego/rules/dnd/fh-dnd-sheet'),B=require('../juego/rules/dnd/fh-dnd-combat'),
 G=require('../juego/rules/dnd/fh-dnd-grapple'),E=require('../juego/rules/dnd/fh-dnd-bestiary');
function scene(feats=[]){
 const p=S.createPilot();p.features.feats=feats.map(id=>({id}));
 return E.turn(B.initialState(p),{id:'start',revision:0,actorId:'player',phase:'start'});
}
const dice=(...rolls)=>()=>{a.ok(rolls.length);return (rolls.shift()-.5)/20;};
test('El agarre quita movimiento y termina Esquivar, pero no sustituye Apresado',()=>{
 let s=scene();s.player.dodging=true;
 s=G.setGrapple(s,true);a.equal(B.movementSpeed(s.player),0);
 a.equal(S.restrained(s.player),false);a.equal(s.player.dodging,undefined);
 a.equal(B.attackRollFlags(s.player,s.player).disadvantage,false);
 s=G.setGrapple(s,false);
 a.equal(B.movementSpeed(s.player),s.player.speedFt);a.equal(s.player.dodging,undefined);
});
test('El escape es enfrentado: empate sigue agarrado, consume acción y no puede repetirse este turno',()=>{
 let s=G.setGrapple(scene(['squat-nimbleness']),true);
 const bonus=S.bonus(s.player,'skill','acrobatics');
 s=G.escape(s,{skill:'acrobatics',opposingTotal:12+bonus,random:dice(2,12)});
 a.deepEqual(s.lastGrappleEscape.dice,[2,12]);a.equal(s.lastGrappleEscape.tie,true);
 a.equal(G.grabbed(s.player),true);a.equal(E.ownActionAvailable(s,'player'),false);
 a.throws(()=>G.escape(s,{skill:'acrobatics',opposingTotal:1,random:dice(20)}),/DND_GRAPPLE_ESCAPE_INVALID/);
 const fresh=G.setGrapple(scene(['squat-nimbleness']),true);
 const escaped=G.escape(fresh,{skill:'acrobatics',opposingTotal:11+bonus,random:dice(2,12)});
 a.equal(escaped.lastGrappleEscape.success,true);a.equal(G.grabbed(escaped.player),false);
});
test('La ventaja de Agilidad no se aplica a tiradas normales ni sin la dote',()=>{
 const p=G.setGrapple(scene(['squat-nimbleness']),true).player;
 a.equal(S.testFlags(p,'skill','athletics',{}).advantage,false);
 a.equal(S.testFlags(p,'skill','athletics',{scene:'escape-grapple'}).advantage,true);
 a.equal(S.testFlags(p,'skill','stealth',{scene:'escape-grapple'}).advantage,false);
 a.equal(S.testFlags(G.setGrapple(scene(),true).player,'skill','athletics',{scene:'escape-grapple'}).advantage,false);
});
test('Fortaleza enana cura al menos 1 PG con CON negativa, no altera el descanso normal',()=>{
 const s=scene(['dwarven-fortitude']);s.player.abilities.con=7;s.player.hp--;
 a.equal(B.spendHitDie(s.player,{random:dice(1)}).healed,0);
 const confirm=E.dodge(s,{id:'dodge',actorId:'player',revision:s.revision},{chooseHitDie:()=>true,random:dice(1)});
 a.equal(confirm.lastDodge.hitDie.healed,1);a.equal(confirm.player.hp,confirm.player.maxHp);
 a.equal(confirm.player.hitDice.available,s.player.hitDice.available-1);
});
test('Agilidad sigue disponible al conocer ambas habilidades, sin duplicar competencia',()=>{
 const F=require('../juego/rules/dnd/fh-dnd-feats');
 const r=F.resolve({id:'squat-nimbleness',choices:{ability:'dex',skill:'athletics'}},{
  race:{speciesId:'halfling',size:'small'},classId:'fighter',scores:{dex:14},skills:['athletics','acrobatics']});
 a.deepEqual(r.skills,[]);a.equal(r.bonuses.dex,1);a.equal(r.speedFt,5);
});
