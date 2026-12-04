'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat'),P=require(d+'fh-dnd-participants'),C=require(d+'fh-dnd-capacities'),F=require(d+'fh-dnd-creator-model'),T=require(d+'fh-dnd-rules-strings'),A=require(d+'fh-dnd-arms'),E=require(d+'fh-dnd-bestiary'),Prog=require(d+'fh-dnd-progression');
const {input}=require('./dnd-progression.test.cjs');
const adept='feat:martial-adept',init='feat:fighting-initiate',pos=x=>({floor:0,x:2+x*.3048,z:2});
function model({style='superior-technique',weapon='longsword',shield=false,maneuvers=['precision-attack','menacing-attack'],level=8}={}){
 const b=input('fighter',level,'champion');
 b.equipmentMode=undefined;b.weaponId=weapon;b.shield=shield;b.armorId='chain';
 b.progression.advancements[4]={kind:'feat',feat:{id:'martial-adept',choices:{maneuvers}}};
 if(level>=8)b.progression.advancements[8]={kind:'feat',feat:{id:'fighting-initiate',choices:{style,...(style==='superior-technique'?{maneuver:'trip-attack'}:{})}}};
 return {b,s:B.initialState(F.create(b,T).character)};
}
function placement(s,id,kind,relation,feet){return P.place(s,{id,species:kind,relation,position:pos(feet)},{canOccupy:()=>true});}
function scene(s){return P.start(placement(s,'ogre','ogre','hostile',5),'start');}
function hit(s,die,extra={}){
 const actor=s.player,target=s.actors.ogre,profile=B.attackProfile(actor,{state:s});
 const dice={hit:die,damage:Array(profile.damageCount).fill(1),criticalDamage:[],...extra};
 return B.evaluate({rulesetId:'dnd',action:'attack',actionId:'attack',actor:{kind:'player',id:'player'},target:{kind:'creature',id:'ogre'},dice},{actor,target},s);
}
test('Precisión suma al total sin convertir un 1; las fuentes D6 se gastan y recuperan por separado',()=>{
 const s=scene(model().s);
 a.equal(B.superiority(s.player,'precision-attack').length,2);
 const base=hit(s,4);a.equal(base.total,base.armorClass);a.equal(base.hit,false);
 const p=hit(s,4,{precision:{face:1,key:adept}});a.equal(p.total,base.total+1);a.equal(p.hit,true);
 a.throws(()=>hit(s,1,{precision:{face:6,key:adept}}),/DND_PRECISION/);
 const action=B.spendManeuver(s.player,'precision-attack',{choose:()=>adept,random:()=>0});a.equal(action.face,1);
 a.throws(()=>hit(s,4,{precision:{face:1,key:adept}}),/DND_PRECISION/);
 a.equal(B.superiority(s.player,'trip-attack')[0].key,init);
 const rested=C.recover(s.player,'short-rest');a.equal(B.superiority(rested,'precision-attack').length,2);
});
test('Técnica superior admite Derribo con CD 8 + competencia + atributo elegido; añade daño real',()=>{
 const s=scene(model().s);
 const ordinary=hit(s,18),withDie=hit(s,18,{maneuver:{id:'trip-attack',key:init,face:6,ability:'str'}});
 a.equal(withDie.maneuver.dc,15);a.equal(withDie.damage,ordinary.damage+6);
 a.throws(()=>hit(s,18,{maneuver:{id:'pushing-attack',key:init,face:6,ability:'str'}}),/DND_MANEUVER/);
});
test('Arma a dos manos repite un 1 o 2, no otro dado ni un resultado nuevo por segunda vez',()=>{
 const s=scene(model({style:'great-weapon-fighting',weapon:'greatsword'}).s);
 const rr=hit(s,18,{damage:[1,4],weaponRerolls:[2,null]});a.deepEqual(rr.damageRolls,[2,4]);
 a.throws(()=>hit(s,18,{damage:[1,4],weaponRerolls:[2,6]}),/DND_STYLE_REROLL/);
});
test('Desenfundar al arrojar no gasta la interacción de arma y +2 de daño va sólo al lanzamiento',()=>{
 const s=scene(model({style:'thrown-weapon-fighting',weapon:'dagger'}).s);
 s.player.hands=[null,null];s.player.inventory={version:1,items:[],coins:{gp:0,cp:0,ep:0,sp:0,pp:0}};s.player.inventory.items.push({id:'dagger',quantity:2,sources:['class']});
 const n=A.drawToThrow(s,'dagger');
 a.equal(n.creatureTurns.weaponInteraction,undefined);a.ok(A.held(n.player).includes('dagger'));
 a.equal(B.attackProfile(n.player,{attackMode:'throw-weapon'}).damageBonus,B.attackProfile(n.player).damageBonus+2);
 A.removeThrown(n,n.player.attacks.find(w=>w.id==='dagger'),null);
 a.equal(n.player.inventory.items.find(i=>i.id==='dagger').quantity,1);
});
test('Protección e Intercepción sólo reaccionan con aliado cercano ante atacante visto',()=>{
 for(const style of ['protection','interception']){
  const basis=model({style,shield:style==='protection'}).s;
  const room=placement(placement(basis,'ogre','ogre','hostile',5),'ally','goblin','ally',10);
  const start=P.start(room,'start'),after=E.turn(start,{phase:'end',id:'ended',revision:start.revision}),s=E.turn(after,{phase:'start',id:'enemy',revision:after.revision});
  const req={id:'strike',revision:s.revision,actorId:'ogre',targetId:'ally',actionId:'action-0',context:{distanceFt:5,guardCanSee:true,guardNearAlly:true}};
  const rr=[.9,0,0,0];const n=E.strike(s,req,{random:()=>rr.shift()??0,confirmed:true,chooseGuard:()=>true});
  a.ok(n.creatureTurns.reactionsUsed.includes('player'));
  if(style==='protection'){a.equal(n.lastEncounterAction.fightingGuard,'protection');a.equal(n.lastEncounterAction.hit,false);}
  else a.ok(n.lastEncounterAction.intercepted>0);
 }
});
test('El estilo de Iniciado en combate sólo puede cambiar al alcanzar otra mejora',()=>{
 const {s,b}=model(),before=s.player;
 const without=input('fighter',9,'champion');without.progression={...JSON.parse(JSON.stringify(b.progression)),level:9};
 without.progression.advancements[8].feat.choices={style:'archery'};
 a.throws(()=>Prog.advance(before,without,T),/DND_PROGRESSION_ASI/);
 const withAsi=structuredClone(b);withAsi.progression.level=12;withAsi.progression.advancements[12]={kind:'asi',abilities:['dex','dex']};
 withAsi.progression.advancements[8].feat.choices={style:'archery'};
 if(Prog.asiLevels('fighter',12).includes(6)&&!withAsi.progression.advancements[6])throw Error('Fixture');
 const next=Prog.advance(before,withAsi,T);a.ok(B.hasStyle(next,'archery'));a.ok(!B.hasStyle(next,'superior-technique'));
});
test('Ataque del comandante gasta un ataque, acción adicional y reacción del aliado al que concede un ataque',()=>{
 const basis=model({maneuvers:['commanders-strike','trip-attack']}).s;
 const room=placement(placement(basis,'ogre','ogre','hostile',10),'ally','goblin','ally',5),s=P.start(room,'start');
 const req={id:'command',revision:s.revision,actorId:'ally',targetId:'ogre',actionId:'action-0',context:{distanceFt:5,melee:true}};
 const rng=[.9,.9,0],n=E.commandStrike(s,req,{confirmed:true,random:()=>rng.shift()??0,chooseManeuver:()=>adept});
 a.deepEqual(n.creatureTurns.bonusActionsUsed,['player']);a.deepEqual(n.creatureTurns.reactionsUsed,['ally']);
 a.ok(n.creatureTurns.actionsUsed.includes('player'));a.equal(n.creatureTurns.martialAttacks,1);
 a.equal(n.player.features.capacityUses[adept],1);a.ok(n.actors.ogre.hp<s.actors.ogre.hp);
});
test('Versátil sólo usa dado con dos manos si tienes mano libre; combate sin armas diferencia el agarre',()=>{
 const m=model({style:'great-weapon-fighting',weapon:'longsword'}).s.player;
 a.equal(B.attackProfile(m).damageDie,8);m.twoHandGrip='longsword';a.equal(B.attackProfile(m).damageDie,10);
 m.features.creation.input.shield=true;a.equal(B.attackProfile(m).damageDie,8);
 const u=model({style:'unarmed-fighting'}).s.player;u.activeAttackId='unarmed';
 a.equal(B.attackProfile(u).damageDie,8);u.features.creation.input.shield=true;
 a.equal(B.attackProfile(u).damageDie,6);
});
test('Lucha a ciegas percibe invisibilidad sólo hasta 10 ft',()=>{
 const p=model({style:'blind-fighting'}).s.player,t=B.combatant({hp:8});t.conditions=['invisible'];
 a.equal(B.attackRollFlags(p,t,{distanceFt:10}).disadvantage,false);
 a.equal(B.attackRollFlags(p,t,{distanceFt:10.1}).disadvantage,true);
 a.equal(E.seesInvisible(p,10),true);a.equal(E.seesInvisible(p,11),false);
});
test('Golpe de agarre suma el dado a Atletismo y gasta acción adicional tras impacto cualificado',()=>{
 const s=scene(model({maneuvers:['grappling-strike','trip-attack']}).s);
 s.creatureTurns.martialHitTarget='ogre';
 const rng=[.9,.45,0],next=P.attempt(s,{targetId:'ogre',position:pos(0),mode:'martial-grab',freeHand:true,opponentSkill:'athletics',random:()=>rng.shift()??0,chooseManeuver:()=>adept});
 a.equal(next.lastMapGrapple.superiority,6);a.equal(next.lastMapGrapple.success,true);
 a.deepEqual(next.creatureTurns.bonusActionsUsed,['player']);
});
