'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const base='../juego/rules/dnd/',M=require(base+'fh-dnd-spell-actions.js'),H=require(base+'fh-dnd-spell-orbs.js'),B=require(base+'fh-dnd-combat.js'),S=require(base+'fh-dnd-sheet.js'),K=require(base+'fh-dnd-bestiary.js'),D=require(base+'fh-dnd-content-2014.js'),P=require(base+'fh-dnd-spell-profile.js'),A=require(base+'fh-dnd-save-adapter.js');
const ids=['xge-corona-de-estrellas','xge-meteoritos-diminutos-de-melf'];
function setup(){const s=B.initialState(S.createCharacter({name:'Prueba',classId:'wizard',level:17,abilities:{str:10,dex:10,con:14,int:16,wis:10,cha:10},hp:80,armorClass:12,hitDice:{sides:6,total:17,available:17},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],spellcasting:{slots:{1:4,2:3,3:3,4:3,5:2,6:1,7:1,8:1,9:1},recovery:'long-rest',spells:ids.map(id=>({id,ability:'int',dc:17,attackBonus:9}))}}));for(const [id,x]of [['foe',5],['other',6],['far',16]]){s.actors[id]=K.instantiate('ogre');s.actors[id].hp=s.actors[id].maxHp=1000;s.actors[id].mapParticipant={version:1,instanceId:id,relation:'hostile',position:{x,z:0,floor:0}};}return s;}
function world(extra={}){return {point:p=>p?{x:p.x,y:p.floor*4+(p.y||0),z:p.z}:null,playerPosition:()=>({x:0,z:0,floor:0}),canSee:()=>true,canAffect:()=>true,...extra};}
function cast(s,id,extra={},options={}){return M.cast(s,{id:'cast-'+s.revision,revision:s.revision,actorId:'player',spellId:id,slotLevel:D.spells[id].level,targets:['player'],targetConfirmed:true,now:1,components:{verbal:true,somatic:true,material:true,costlyMaterial:true},...extra},{world:world(),random:()=>.5,...options});}
function follow(s,extra={},options={}){return M.orbAction(s,{id:'orb-'+s.revision,revision:s.revision,actorId:'player',orbId:s.spellOrbs[0].id,now:1.1,...extra},{world:world(),random:()=>.5,...options});}
function rounds(s){s.creatureTurns={version:1,order:['player','foe'],at:0,round:1,active:true};return s;}
const star='xge-corona-de-estrellas',meteors='xge-meteoritos-diminutos-de-melf',point={x:5,z:0,floor:0};
test('creación normal sin daño y reservas por espacio; posteriores no gastan otro espacio',()=>{
 for(const id of ids){const s=cast(setup(),id);a.ok(B.validState(s));a.equal(s.lastSpell.events.length,0);a.equal(s.spellOrbs[0].remaining,id===star?7:6);const n=follow(s,id===star?{orbTargets:['foe']}:{orbPoints:[point]});a.ok(n.lastSpell.events[0].damage>0);a.equal(n.player.features.capacityUses['class:slot:'+D.spells[id].level],1);a.equal(n.spellOrbs[0].remaining,s.spellOrbs[0].remaining-1);}
 for(const id of ids)for(let level=D.spells[id].level;level<=9;level++)a.equal(P.resolve(setup().player,id,{slotLevel:level}).orbs.count,(id===star?7:6)+2*(level-D.spells[id].level));
});
test('Melf permite 0–2 impactos al crear, con un único gasto de acción y de espacio',()=>{
 const s=cast(rounds(setup()),meteors,{orbPoints:[point,point]});a.equal(s.spellOrbs[0].remaining,4);a.equal(s.lastSpell.events.filter(e=>e.targetId==='foe').length,2);a.equal(s.actors.foe.hp,984);a.deepEqual(s.creatureTurns.actionsUsed,['player']);a.equal(s.creatureTurns.bonusActionsUsed,undefined);a.ok(follow(s,{orbPoints:[point]}).lastSpell.followup);
 a.throws(()=>cast(setup(),star,{orbTargets:['foe']}),/DND_SPELL_TARGET/);
});
test('Corona usa ataque a distancia, crítico del proyecto, fallo consume mote y luz 4/3/0',()=>{
 let s=cast(setup(),star);s=follow(s,{orbTargets:['foe']},{random:()=>0});a.equal(s.lastSpell.events[0].hit,false);a.equal(s.spellOrbs[0].remaining,6);a.equal(H.lights(s,world(),1.1)[0].brightFt,30);
 s.spellOrbs[0].remaining=4;s=follow(s,{orbTargets:['foe'],now:1.2});a.equal(H.lights(s,world(),1.2)[0].brightFt,0);a.equal(H.lights(s,world(),1.2)[0].dimFt,30);
 s.spellOrbs[0].remaining=1;const n=follow(s,{orbTargets:['foe'],now:1.3},{random:()=>.999});a.equal(n.lastSpell.events[0].damage,96);a.equal(n.spellOrbs.length,0);a.equal(H.lights(n,world(),1.3).length,0);
});
test('Melf resuelve cada meteorito con salvación y daño propios; solaparse no elimina el segundo',()=>{
 const s=cast(setup(),meteors),n=follow(s,{orbPoints:[point,point]},{random:()=>0});a.equal(n.actors.foe.hp,996);a.equal(n.actors.other.hp,996);a.equal(n.actors.far.hp,1000);a.equal(n.spellOrbs[0].remaining,4);
 const saved=follow(s,{orbPoints:[point]},{random:()=>.999});a.equal(saved.lastSpell.events.find(e=>e.targetId==='foe').damage,6);a.ok(saved.lastSpell.events.find(e=>e.targetId==='foe').saved);
});
test('ambas descargas se validan antes de gastar; distancia, altura, pisos y reserva',()=>{
 const s=cast(setup(),meteors),before=JSON.stringify(s);for(const points of [[point,{x:37,z:0,floor:0}],[point,{...point,floor:1}],[point,{...point,y:37}],[point,point,point],[]]){a.throws(()=>follow(s,{orbPoints:points}),/DND_SPELL_SPATIAL|DND_SPELL_ALLOCATION/);a.equal(JSON.stringify(s),before);}
 s.spellOrbs[0].remaining=1;a.throws(()=>follow(s,{orbPoints:[point,point]}),/DND_SPELL_ALLOCATION/);a.equal(follow(s,{orbPoints:[point]}).spellOrbs.length,0);
 const crown=cast(setup(),star);a.throws(()=>follow(crown,{orbTargets:['foe','other']}),/DND_SPELL_TARGET/);a.throws(()=>follow(crown,{orbTargets:['foe']},{world:world({cover:()=> 'full'})}),/DND_SPELL_TARGET/);
});
test('meteorito detona ante la primera pared y la explosión no atraviesa cobertura total',()=>{
 const w=world({canAffect:(from,to)=>from.x<3&&to.x<3||from.x>=3&&to.x>=3}),s=setup();s.actors.foe.mapParticipant.position.x=2.5;s.actors.other.mapParticipant.position.x=3.5;
 const n=cast(s,meteors,{orbPoints:[{x:7,z:0,floor:0}]},{world:w,random:()=>0});a.equal(n.actors.foe.hp,998);a.equal(n.actors.other.hp,1000);a.equal(n.spellOrbs[0].remaining,5);
});
test('acción adicional, sorpresa, incapacidad, exploración y repetición no duplican proyectiles',()=>{
 const s=cast(rounds(setup()),star),n=follow(s,{orbTargets:['foe']});a.deepEqual(n.creatureTurns.bonusActionsUsed,['player']);a.throws(()=>follow(n,{orbTargets:['foe'],now:1.2}),/DND_BONUS_ACTION/);a.throws(()=>follow(n,{orbTargets:['foe'],id:n.lastSpell.id}),/DND_SPELL_STALE/);
 for(const alter of [n=>n.creatureTurns.at=1,n=>n.creatureTurns.surprised=['player'],n=>n.player.conditions=['stunned']]){const n=structuredClone(s);alter(n);a.throws(()=>follow(n,{orbTargets:['foe']}),/DND_BONUS_ACTION/);}
 a.throws(()=>follow(cast(setup(),star),{orbTargets:['foe'],now:1}),/DND_BONUS_ACTION/);
});
test('concentración y expiración limpian reserva; Corona sigue iluminando sin concentración',()=>{
 for(const id of ids){const s=cast(setup(),id);s.player.spellcasting.concentration=null;M.syncWarlockEffects(s,1.1);a.equal(s.spellOrbs.length,id===star?1:0);}
 for(const id of ids){const s=cast(setup(),id),time=id===star?61:11;M.syncWarlockEffects(s,time);a.equal(s.spellOrbs.length,0);a.equal(s.player.spellcasting.concentration??null,null);}
 const s=cast(setup(),meteors);s.spellOrbs[0].remaining=1;const n=follow(s,{orbPoints:[point]});a.equal(n.player.spellcasting.concentration,null);
});
test('guardado conserva cargas, nivel y autoría y no vuelve a crear reservas',()=>{
 for(const id of ids){const s=cast(setup(),id),n=A.migrate(JSON.parse(JSON.stringify(s)),setup().player);a.deepEqual(n.spellOrbs,s.spellOrbs);a.ok(B.validState(n));for(const change of [o=>o.remaining=99,o=>o.remaining=0,o=>o.slotLevel=0,o=>o.expires=0,o=>o.owner='missing',o=>o.ability='bad']){const bad=structuredClone(s);change(bad.spellOrbs[0]);a.equal(B.validState(bad),false);}}
 const s=cast(setup(),star),n=cast(s,star,{slotLevel:8,now:1.1});a.equal(n.spellOrbs.length,1);a.equal(n.spellOrbs[0].remaining,9);
});
test('luz y órbitas siguen posición y piso, sin convertir los meteoritos en lámparas',()=>{
 const s=cast(setup(),star),w=world({playerPosition:()=>({x:8,z:2,floor:1})});a.equal(H.visuals(s,w,1)[0].point.floor,1);a.equal(M.spellLights(s,w,1)[0].point.x,8);a.equal(M.spellLights(cast(setup(),meteors),w,1).length,0);
});
test('alcance de 120 pies pertenece al efecto y Self no lo multiplica con Francotirador',()=>{
 const s=setup();s.player.features.feats=[{id:'spell-sniper'}];s.player.spellcasting.rangeModifiers=[{operation:'multiply',factor:2}];
 for(const id of ids){a.equal(P.resolve(s.player,id).range.kind,'self');a.equal(P.followup(s.player,id).range.feet,120);}
 const n=cast(s,star);n.actors.foe.mapParticipant.position.x=37;a.throws(()=>follow(n,{orbTargets:['foe']}),/DND_SPELL_TARGET/);
});
test('Santuario redirige estrellas, la explosión no lo comprueba y conserva una sola carga',()=>{
 const s=cast(setup(),star);s.actors.foe.warlockEffects={sanctuary:{owner:'other',actionId:'ward',dc:100,sanctuaryWard:true,expires:5,concentrating:false}};
 const n=follow(s,{orbTargets:['foe']},{random:()=>0,chooseSanctuary:()=> 'other'});a.equal(n.lastSpell.events[0].targetId,'other');a.equal(n.spellOrbs[0].remaining,6);
 const m=cast(setup(),meteors);m.actors.foe.warlockEffects=s.actors.foe.warlockEffects;let called=false;const blast=follow(m,{orbPoints:[point]},{random:()=>0,chooseSanctuary:()=>{called=true;return null;}});a.equal(called,false);a.equal(blast.actors.foe.hp,998);
});
test('metamagia posterior paga puntos sólo al elegir repetir y no gasta espacios nuevos',()=>{
 const s=setup();s.player.abilities.cha=16;s.player.features.feats=[{id:'metamagic-adept',metamagic:['seeking','empowered'],resource:{uses:2,recovery:'long-rest'}}];
 const crown=cast(s,star),faces=[0,.5,.5,.5,.5,.5];const n=follow(crown,{orbTargets:['foe']},{random:()=>faces.shift()??.5,chooseSeeking:()=>0});a.ok(n.lastSpell.events[0].hit);a.equal(n.lastSpell.metamagicCost,2);a.equal(n.player.features.capacityUses['feat:metamagic-adept'],2);
 const m=cast(s,meteors),values=[0,0,.999,.999,0,0];const empowered=follow(m,{orbPoints:[point]},{random:()=>values.shift()??0,chooseEmpowered:()=>[0,1]});a.equal(empowered.lastSpell.metamagicCost,1);a.equal(empowered.lastSpell.events.find(e=>e.targetId==='foe').damage,12);a.equal(empowered.player.features.capacityUses['class:slot:3'],1);
 const declined=follow(m,{orbPoints:[point]},{random:()=>0,chooseEmpowered:()=>null});a.equal(declined.player.features.capacityUses['feat:metamagic-adept']||0,0);
});
