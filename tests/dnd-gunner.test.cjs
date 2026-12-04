'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat'),A=require(d+'fh-dnd-arms'),S=require(d+'fh-dnd-sheet'),F=require(d+'fh-dnd-creator-model'),T=require(d+'fh-dnd-rules-strings'),P=require(d+'fh-dnd-participants');
const {input}=require('./dnd-progression.test.cjs');
const data={name:'Ficha de prueba',damageCount:1,damageDie:6,rangeFt:30,longRangeFt:80,loading:true,twoHanded:false,ammo:2,confirmed:true};
function setup(withFeat){
 const b=input('fighter',5);b.shield=false;
 if(withFeat)b.progression.advancements[4]={kind:'feat',feat:{id:'gunner',choices:{ability:'dex'}}};
 return {state:B.initialState(F.create(b,T).character),b};
}
function use(s){
 let n=A.grantGamePowder(s,data);
 n=A.configure(n,{change:'stow',hand:0,planned:['','']});
 return A.configure(n,{change:'draw',hand:0,planned:[A.gamePowderId,'']});
}
test('El DM entrega la ficha ficticia: Artillero suma DES y competencia pero nunca aparece como equipo inicial',()=>{
 const yes=setup(true),no=setup(false);
 assert.equal(yes.state.player.features.feats.find(f=>f.id==='gunner').bonuses.dex,1);
 assert.equal(yes.state.player.inventory.items.some(x=>x.id===A.gamePowderId),false);
 assert.throws(()=>A.grantGamePowder(yes.state,{...data,confirmed:false}),/DND_FANTASY_GEAR/);
 const p=use(yes.state).player,q=use(no.state).player;
 assert.equal(p.activeAttackId,A.gamePowderId);assert.ok(S.valid(p)&&S.valid(q));
 assert.equal(S.attack(p).attackBonus-S.attack(q).attackBonus, S.proficiency(p.level)+S.modifier(p.abilities.dex)-S.modifier(q.abilities.dex));
});
test('Cargar limita al control; con Artillero sigue gastando munición y no concede ataque adicional',()=>{
 for(const feat of [false,true]){
  let s=use(setup(feat).state);
  s=P.place(s,{id:'ogre',species:'ogre',relation:'hostile',position:{x:4,z:4,floor:0}},{canOccupy:()=>true});
  s=P.start(s,'initiate');
  const p=s.player,t=s.creatureTurns,w=p.attacks.find(A.isGamePowder);
  assert.ok(A.fireAllowed(p,w));A.expend(p,w);A.recordAttack(p,t,w);
  assert.equal(p.inventory.items.find(x=>x.id===A.gameAmmoId).quantity,1);
  assert.equal(A.canAttackMore(p,t,w),feat);
  assert.equal(A.bonusWeapon(p,t,'hand-crossbow-bonus'),null);
  if(feat){A.expend(p,w);A.recordAttack(p,t,w);assert.equal(A.fireAllowed(p,w),false);assert.equal(A.canAttackMore(p,t,w),false);}
 }
});
test('La ficha y munición de partida sobreviven a la restauración sin otorgar competencia a otro personaje',()=>{
 const setupFeat=setup(true),p=use(setupFeat.state).player;
 A.expend(p,p.attacks.find(A.isGamePowder));
 const q=A.carryGamePowder(p,setup(false).state.player);
 assert.equal(q.inventory.items.find(x=>x.id===A.gameAmmoId).quantity,1);
 assert.equal(S.attack(q,A.gamePowderId).attackBonus,S.modifier(q.abilities.dex));
 assert.ok(S.valid(q));
});
