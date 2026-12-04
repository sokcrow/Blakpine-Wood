'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const A=require(d+'fh-dnd-arms'),S=require(d+'fh-dnd-sheet'),B=require(d+'fh-dnd-combat'),
 P=require(d+'fh-dnd-participants'),E=require(d+'fh-dnd-bestiary'),M=require(d+'fh-dnd-creator-model'),T=require(d+'fh-dnd-rules-strings');
const {input}=require('./dnd-progression.test.cjs');
function make(feat,w='battleaxe',second='longsword',level=5){
 const b=input('fighter',level);b.equipmentChoices.weapons={option:'two-martial',picks:[w,second]};b.weaponId=w;b.shield=false;
 if(feat)b.progression.advancements[4]={kind:'feat',feat:{id:feat,choices:{}}};
 return B.initialState(M.create(b,T).character);
}
const place=s=>P.place(s,{id:'w',species:'ogre',relation:'hostile',position:{floor:0,x:2,z:2}},{canOccupy:()=>true});
const configure=(s,change,hand,planned=[null,null],spendAction=false)=>A.configure(s,{change,hand,planned,spendAction});
test('dos armas no ligeras, +1 CA vivo, interacción conjunta, sin ataque adicional sin Atacar',()=>{
 let s=P.start(place(make('dual-wielder')),'start');
 a.equal(A.armorBonus(s.player),0);
 a.equal(B.handBonusWeapon(s.player,s,'two-weapon'),null);
 s=configure(s,'draw',1,[null,'longsword']);
 a.equal(A.armorBonus(s.player),1);a.equal(B.armorClass(s.player),s.player.armorClass+1);
 a.throws(()=>configure(s,'stow',2),/DND_HANDS/);
 A.recordAttack(s.player,s.creatureTurns,s.player.attacks.find(w=>w.id==='battleaxe'));
 const bonus=B.handBonusWeapon(s.player,s,'two-weapon');
 a.equal(bonus.id,'longsword');
 a.equal(B.attackProfile(s.player,{attackMode:'two-weapon',state:s}).damageBonus,0);
 const arm=s.player.armorClass;
 s=configure(s,'stow',2,[null,null],true);
 a.ok(!E.ownActionAvailable(s,'player'));
 a.deepEqual(A.held(s.player),[null,null]);a.equal(B.armorClass(s.player),arm);
 a.equal(B.handBonusWeapon(s.player,s,'two-weapon'),null);
 a.equal(A.canUse(s.player,s.player.attacks[0]),false);
 s=configure({...s,creatureTurns:undefined},'draw',2,['battleaxe','longsword']);
 a.deepEqual(A.held(s.player),['battleaxe','longsword']);
 a.equal(S.overview(s.player).armorClass,arm+1);
 const control=configure(make(null),'draw',1,[null,'longsword']);
 a.equal(A.armorBonus(control.player),0);
 a.throws(()=>configure(control,'stow',2),/DND_HANDS/);
});
test('lanzar arma ligera con la mano secundaria gasta y permite recuperar el arma',()=>{
 let s=P.start(place(make('dual-wielder','shortsword','scimitar')),'start');
 const w={...s.player.attacks.find(w=>w.id==='shortsword'),id:'handaxe',name:'Hacha de mano',finesse:false};
 s.player.attacks.push(w);s.player.inventory.items.push({id:w.id,quantity:1,sources:['class']});
 s=configure(s,'draw',1,[null,w.id]);
 A.recordAttack(s.player,s.creatureTurns,s.player.attacks.find(w=>w.id==='shortsword'));
 let p=B.attackProfile(s.player,{attackMode:'throw-offhand',state:s});
 a.equal(p.id,w.id);a.equal(p.rangeFt,20);a.equal(p.longRangeFt,60);
 const pos={floor:0,x:4,z:4};A.removeThrown(s,w,pos);
 a.equal(A.held(s.player)[1],null);a.ok(!s.player.inventory.items.some(x=>x.id===w.id));
 a.equal(B.handBonusWeapon(s.player,s,'throw-offhand'),null);
 s=E.endEncounter({...s,creatureTurns:{...s.creatureTurns,active:false}},{id:'end',revision:s.revision});
 a.throws(()=>A.recover(s,0,{...pos,x:1},()=>true),/DND_HANDS/);
 s=A.recover(s,0,pos,()=>true);
 a.equal(s.player.inventory.items.find(x=>x.id===w.id).quantity,1);a.ok(B.validState(s));
});
test('ballesta: mano libre y virotes, acción adicional, Carga sólo se ignora con competencia',()=>{
 let s=P.start(place(make('crossbow-expert','handCrossbow','longsword')),'start');
 const p=s.player,w=p.attacks.find(a=>a.id==='handCrossbow'),t=s.creatureTurns;
 a.equal(B.handBonusWeapon(p,s,'hand-crossbow-bonus'),null);
 A.recordAttack(p,t,w);A.expend(p,w);
 a.equal(p.inventory.items.find(x=>x.id==='crossbow-bolt').quantity,19);
 a.equal(A.canAttackMore(p,t,w),true);
 a.equal(B.handBonusWeapon(p,s,'hand-crossbow-bonus').id,w.id);
 const invalid=structuredClone(t);invalid.loadingShots=[w.id];
 a.equal(A.canAttackMore(p,invalid,{...w,proficient:false}),false);
 s=configure(s,'draw',1,[null,'longsword']);
 a.equal(A.fireAllowed(s.player,w),false);
 a.equal(B.handBonusWeapon(s.player,s,'hand-crossbow-bonus'),null);
 const unarmed=structuredClone(p);unarmed.inventory.items=unarmed.inventory.items.filter(x=>x.id!=='crossbow-bolt');
 a.equal(A.fireAllowed(unarmed,w),false);
 const defense={mapRangedDisadvantage:true};
 a.equal(B.attackRollFlags(p,defense).disadvantage,false);
 a.equal(B.attackRollFlags(p,{...defense,rangedBeyondNormal:true}).disadvantage,true);
 a.equal(B.attackRollFlags(make(null).player,defense).disadvantage,true);
});
test('Experto en ballestas también quita la desventaja cercana de un conjuro de ataque a distancia',()=>{
 const Magic=require(d+'fh-dnd-spell-actions');
 function cast(expert){
  const b=input('wizard',4),q=b.progression.choices;
  if(!q.cantrips.includes('fire-bolt'))q.cantrips[0]='fire-bolt';
  if(expert){
   b.progression.advancements[4]={kind:'feat',feat:{id:'crossbow-expert',choices:{}}};
  }
  const s=place(B.initialState(M.create(b,T).character));let r=[.9,0];
  return Magic.cast(s,{id:'bolt',revision:s.revision,actorId:'player',spellId:'fire-bolt',slotLevel:0,
   targets:['w'],components:{verbal:true,somatic:true,material:true},targetConfirmed:true,
   mapAttack:{id:'w',distance:5,cover:'none',adjacentHostile:true}},{random:()=>r.shift()}).lastSpell.events[0];
 }
 a.equal(cast(true).roll,19);a.equal(cast(true).hit,true);
 a.equal(cast(false).roll,1);a.equal(cast(false).hit,false);
});
test('la CA de la pareja de armas actúa en el ataque de una criatura real',()=>{
 let s=place(make('dual-wielder'));
 const attack=(s,id)=>{
  const ac=s.player.armorClass,code=ac-s.actors.w.actions[0].attack_bonus;
  return E.strike(s,{id,revision:s.revision,actorId:'w',targetId:'player',actionId:'action-0',
   context:{melee:true,distanceFt:5,targetSeesAttacker:true}},
   {confirmed:true,random:()=>((code-.5)/20)});
 };
 a.equal(attack(s,'before').lastEncounterAction.hit,false,'empate contra CA normal');
 const bonusRoll=(s,id,n)=>E.strike(s,{id,revision:s.revision,actorId:'w',targetId:'player',actionId:'action-0',
  context:{melee:true,distanceFt:5,targetSeesAttacker:true}},{confirmed:true,random:()=>((n-.5)/20)});
 const n=s.player.armorClass-s.actors.w.actions[0].attack_bonus+1;
 a.equal(bonusRoll(s,'one',n).lastEncounterAction.hit,true);
 s=configure(s,'draw',1,[null,'longsword']);
 a.equal(bonusRoll(s,'two',n).lastEncounterAction.hit,false);
});
