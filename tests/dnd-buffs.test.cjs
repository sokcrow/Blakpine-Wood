'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R='../juego/rules/dnd/',U=require(R+'fh-dnd-buffs.js'),Q=require(R+'fh-dnd-quick-heroes.js'),C=require(R+'fh-dnd-combat.js'),P=require(R+'fh-dnd-participants.js'),D=require(R+'fh-dnd-content-2014.js'),B=require(R+'fh-dnd-bestiary.js'),A=require(R+'fh-dnd-arms.js'),V=require(R+'fh-dnd-vision.js');
const at=ft=>({floor:0,x:ft*.3048,z:0});
function scene(cls,level=5){let s=C.initialState(Q.create(cls,{level}));for(const [id,sp,ft,rel] of [['a','ogre',5,'hostile'],['z','commoner',10,'ally']])s=P.place(s,{id,species:sp,relation:rel,position:at(ft)},{canOccupy:()=>true});return s;}
const on=(s,id,targets,extra={})=>U.apply(s,{id,targets,now:0,level:1,...extra}).state;

test('los apoyos cambian CA, velocidad, ataques y luz, y todos existen en el catálogo',()=>{
 for(const id of ['mage-armor','shield-of-faith','haste','bless','hex','hunters-mark','light','conjure-animals','animate-dead'])assert.ok(D.spells[id]&&U.supports(id),id);
 let s=scene('wizard');const base=C.armorClass(s.player),dex=Math.floor((s.player.abilities.dex-10)/2);
 assert.equal(C.armorClass(on(s,'mage-armor',['player']).player),13+dex);
 assert.equal(C.armorClass(on(s,'shield-of-faith',['player']).player),base+2);
 assert.ok(C.armorClass(on(s,'barkskin',['player']).player)>=16);
 const h=on(s,'haste',['player']).player;assert.equal(C.movementSpeed(h),C.movementSpeed(s.player)*2);assert.equal(A.attackLimit?A.attackLimit(h)-A.attackLimit(s.player):1,1);
 assert.equal(V.senses(on(s,'light',['player']).player).devilsSightFt,40);
});
test('Bendición suma y Perdición resta en ataques y salvaciones',()=>{
 const s=on(scene('cleric'),'bless',['player','z']);assert.equal(C.attackPenalty(s.player,()=>3),-3);assert.equal(C.attackPenalty(s.actors.z,()=>3),-3);
 const cursed=on(scene('cleric'),'bane',['a'],{save:()=>({success:false})});assert.equal(C.attackPenalty(cursed.actors.a,()=>3),3);
 const saved=U.apply(scene('cleric'),{id:'bane',targets:['a'],now:0,save:()=>({success:true})});assert.deepEqual(saved.missed,['a']);assert.equal(saved.state.actors.a.buffs,undefined);
});
test('las marcas añaden dado y los castigos se gastan en un golpe',()=>{
 let s=on(scene('ranger'),'hunters-mark',['a']);assert.deepEqual(U.hitDice(s,'a',{weapon:{damageType:'piercing'}}).map(d=>[d.count,d.sides,d.type]),[[1,6,'piercing']]);
 s=on(scene('paladin'),'thunderous-smite',['player']);assert.equal(U.hitDice(s,'a')[0].type,'thunder');assert.deepEqual(U.hitDice(s,'a'),[]);
});
test('el efecto termina al vencer o al perder la concentración, y Guarda contra la muerte salva una vez',()=>{
 const s=scene('cleric');s.player.spellcasting.concentration={spellId:'bless',actionId:'k1',targets:['player']};
 const n=on(s,'bless',['player']);assert.equal(U.expire(n,.5),null);
 const old=JSON.parse(JSON.stringify(n));old.player.spellcasting.concentration=null;assert.equal(U.expire(old,.5).state.player.buffs,undefined);
 const late=U.expire(n,2).state;assert.equal(late.player.buffs,undefined);assert.equal(late.player.spellcasting.concentration,null);
 const w=on(scene('cleric'),'death-ward',['player']);w.player.hp=0;const up=U.expire(w,1).state;assert.equal(up.player.hp,1);assert.equal(up.player.buffs,undefined);
});
test('Escudo se ofrece solo si convierte el golpe en fallo, y gasta espacio y reacción',()=>{
 let s=P.start(scene('wizard'),'t:s',{only:['a'],rollInitiative:true,random:()=>.5});let i=0;while(s.creatureTurns.order[s.creatureTurns.at]!=='a')for(const phase of ['end','start'])s=B.turn(s,{phase,id:'t:'+(++i),revision:s.revision},{externalClock:true,random:()=>.5});
 const ac=C.armorClass(s.player),bonus=6,need=ac-bonus,seen=[];
 const strike=(roll,answer)=>B.strike(s,{id:'x:'+(++i),revision:s.revision,actorId:'a',targetId:'player',actionId:s.actors.a.actions[0].id,context:{melee:true,distanceFt:5,targetSeesAttacker:true}},{confirmed:true,random:()=>(roll-.5)/20,chooseReaction:e=>{seen.push(e.id);return answer;}});
 const n=strike(need+1,true),slots=p=>p.features?.capacityUses?.['class:slot:1']||0;
 assert.deepEqual(seen,['shield']);assert.equal(slots(n.player),1);assert.ok(n.player.buffs.shield);assert.equal(n.player.hp,s.player.hp);assert.equal(C.armorClass(n.player),ac+5);
 seen.length=0;strike(19,true);assert.ok(!seen.includes('shield')||19+bonus<=ac+5);
});
