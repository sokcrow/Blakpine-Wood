'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const base='../juego/rules/dnd/',M=require(base+'fh-dnd-spell-actions.js'),H=require(base+'fh-dnd-weapon-spells.js'),B=require(base+'fh-dnd-combat.js'),S=require(base+'fh-dnd-sheet.js'),K=require(base+'fh-dnd-bestiary.js'),D=require(base+'fh-dnd-content-2014.js'),A=require(base+'fh-dnd-save-adapter.js'),Arms=require(base+'fh-dnd-arms.js');
const ids=['magic-weapon','elemental-weapon','shillelagh','magic-stone','flame-blade','xge-hoja-sombria','xge-flechas-llameantes','enlarge-reduce'];
function setup(){
 const p=S.createCharacter({name:'Prueba',classId:'wizard',level:17,abilities:{str:10,dex:14,con:14,int:18,wis:10,cha:10},hp:80,armorClass:12,hitDice:{sides:6,total:17,available:17},attacks:[{id:'quarterstaff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5},{id:'club',name:'Garrote',ability:'str',proficient:true,damageDie:4,damageCount:1,damageType:'bludgeoning',rangeFt:5,light:true},{id:'longbow',name:'Arco',ability:'dex',proficient:true,damageDie:8,damageCount:1,damageType:'piercing',rangeFt:150,ranged:true,twoHanded:true}],inventory:{version:1,items:[{id:'quarterstaff',quantity:1,sources:['dm']},{id:'club',quantity:1,sources:['dm']},{id:'longbow',quantity:1,sources:['dm']},{id:'arrow',quantity:30,sources:['dm']}],coins:{cp:0,sp:0,ep:0,gp:0,pp:0}},spellcasting:{slots:{1:4,2:3,3:3,4:3,5:2,6:1,7:1,8:1,9:1},recovery:'long-rest',spells:ids.map(id=>({id,ability:'int',dc:18,attackBonus:10}))}});
 const s=B.initialState(p);s.actors.foe=K.instantiate('ogre');s.actors.foe.hp=s.actors.foe.maxHp=1000;s.actors.foe.mapParticipant={version:1,instanceId:'foe',relation:'hostile',position:{x:1,z:0,floor:0}};return s;
}
const world={point:p=>p?{x:p.x,y:p.floor*4+(p.y||0),z:p.z}:null,playerPosition:()=>({x:0,z:0,floor:0}),canSee:()=>true,canAffect:()=>true};
function cast(s,id,extra={},options={}){return M.cast(s,{id:'cast-'+s.revision,revision:s.revision,actorId:'player',spellId:id,slotLevel:D.spells[id].level,targets:['player'],targetConfirmed:true,now:1,components:{verbal:true,somatic:true,material:true},...extra},{world,random:()=>0,...options});}
function rounds(s){s.creatureTurns={version:1,order:['player','foe'],at:0,round:1,active:true};return s;}
function hit(s,{roll=15,faces,extras,target=s.actors.foe}={}){const p=S.attack(s.player),critical=roll===20;return B.evaluate({rulesetId:'dnd',action:'attack',actionId:'hit',actor:{kind:'player',id:'hero'},target:{kind:'creature',id:'foe'},dice:{hit:roll,damage:Array(p.damageCount).fill(critical?p.damageDie:faces??1),criticalDamage:critical?Array(p.damageCount).fill(1):[],...(extras?{weaponSpells:extras}:{})}}, {actor:s.player,target},s);}
test('ocho lanzamientos normales, automáticos y atómicos; no dañan al empuñador',()=>{
 for(const id of ids){const original=setup();if(id==='xge-flechas-llameantes')original.player.activeAttackId='longbow';const before=JSON.stringify(original),s=cast(original,id,{effectChoice:id==='elemental-weapon'?'fire':id==='enlarge-reduce'?'enlarge':undefined,willingTargets:['player']});a.ok(M.automatic(id));a.ok(B.validState(s),id);a.equal(s.player.hp,80);a.equal(s.lastSpell.manual,false);a.equal(JSON.stringify(original),before);if(D.spells[id].level)a.equal(s.player.features.capacityUses['class:slot:'+D.spells[id].level],1);}
});
test('Arma mágica usa umbrales 2/4/6, sin acumular bonificaciones al cambiar de arma',()=>{
 for(let level=2;level<=9;level++){const s=cast(setup(),'magic-weapon',{slotLevel:level}),p=S.attack(s.player),bonus=level>=6?3:level>=4?2:1;a.equal(p.attackBonus,6+bonus);a.equal(p.damageBonus,bonus);a.ok(p.magical);s.player.activeAttackId='club';a.equal(S.attack(s.player).damageBonus,0);s.player.spellcasting.concentration=null;M.syncWarlockEffects(s,1);a.equal(S.attack(s.player,'quarterstaff').magical,false);}
});
test('Arma elemental usa umbrales 3/5/7 y sólo mejora el ataque; daño elemental separado',()=>{
 for(const [level,bonus]of [[3,1],[4,1],[5,2],[6,2],[7,3],[9,3]]){const s=cast(setup(),'elemental-weapon',{slotLevel:level,effectChoice:'fire'}),p=S.attack(s.player);a.equal(p.attackBonus,6+bonus);a.equal(p.damageBonus,0);a.deepEqual(H.extraDice(s.player,p),[{id:'elemental-weapon',type:'fire',count:bonus,sides:4,sign:1}]);a.equal(hit(s,{extras:[Array(bonus).fill(1)]}).damage,1+bonus);s.actors.foe.immunities=['fire'];a.equal(hit(s,{extras:[Array(bonus).fill(4)]}).damage,1);}
});
test('armas mágicas, naturales, desconocidas y elecciones inválidas se rechazan sin recursos',()=>{
 for(const modify of [s=>s.player.attacks[0].magical=true,s=>s.player.attacks[0].natural=true,s=>s.player.attacks[0].id=s.player.activeAttackId='unarmed']){const s=setup();modify(s);const before=JSON.stringify(s);a.throws(()=>cast(s,'magic-weapon'),/DND_SPELL_WEAPON/);a.equal(JSON.stringify(s),before);}
 a.throws(()=>cast(setup(),'elemental-weapon',{effectChoice:'psychic'}),/DND_SPELL_EFFECT_CHOICE/);a.throws(()=>cast(setup(),'magic-weapon',{weaponId:'missing'}),/DND_SPELL_WEAPON/);
});
test('Shillelagh usa d8 y característica del conjuro; cambiarlo o soltarlo termina el efecto',()=>{
 const s=cast(setup(),'shillelagh');a.equal(S.attack(s.player).damageDie,8);a.equal(S.attack(s.player).attackBonus,10);a.equal(S.attack(s.player).damageBonus,4);s.player.activeAttackId='club';M.syncWarlockEffects(s,1);a.equal(s.player.warlockEffects.shillelagh,undefined);a.equal(S.attack(s.player,'quarterstaff').damageDie,6);
 const wrong=setup();wrong.player.activeAttackId='longbow';a.throws(()=>cast(wrong,'shillelagh'),/DND_SPELL_WEAPON/);
});
test('Piedra mágica no inflige daño al crear, usa modificador del creador y consume acierto/fallo',()=>{
 const s=cast(setup(),'magic-stone'),p=S.attack(s.player);a.equal(p.rangeFt,60);a.equal(p.damageCount,1);a.equal(p.damageDie,6);a.equal(p.damageBonus,4);a.equal(p.spellAttack,true);a.equal(s.player.warlockEffects['magic-stone'].charges,3);
 H.consume(s,'player',p.id,{blocked:true});a.equal(s.player.warlockEffects['magic-stone'].charges,3);for(let i=0;i<3;i++)H.consume(s,'player',p.id);a.equal(s.player.warlockEffects['magic-stone'],undefined);a.equal(s.player.activeAttackId,'quarterstaff');a.equal(s.player.attacks.filter(w=>w.spellGenerated).length,0);a.ok(B.validState(s));
});
test('crear 1–3 piedras y volver a lanzar sustituye la reserva; valores inválidos no gastan',()=>{
 const s=cast(setup(),'magic-stone',{ammoCount:2}),n=cast(s,'magic-stone',{ammoCount:1});a.equal(n.player.warlockEffects['magic-stone'].charges,1);a.equal(n.player.attacks.filter(w=>w.spellGenerated).length,1);for(const ammoCount of [0,4,1.5,NaN])a.throws(()=>cast(setup(),'magic-stone',{ammoCount}),/DND_SPELL_WEAPON/);
});
test('Hoja de llamas escala cada dos espacios, es ataque de conjuro y no suma característica',()=>{
 for(let level=2;level<=9;level++){const s=cast(setup(),'flame-blade',{slotLevel:level}),p=S.attack(s.player);a.equal(p.damageCount,3+Math.floor((level-2)/2));a.equal(p.damageDie,6);a.equal(p.damageBonus,0);a.equal(p.attackBonus,10);a.equal(p.singleAction,true);a.equal(hit(s).damage,p.damageCount);a.equal(M.spellLights(s,world,1)[0].brightFt,10);}
});
test('Hoja sombría conserva destreza/fuerza, sutil, ligera, arrojadiza y umbrales originales',()=>{
 for(const [level,count]of [[2,2],[3,3],[4,3],[5,4],[6,4],[7,5],[9,5]]){const s=cast(setup(),'xge-hoja-sombria',{slotLevel:level}),w=s.player.attacks.find(w=>w.spellGenerated),p=S.attack(s.player);a.equal(p.damageCount,count);a.equal(p.damageDie,8);a.equal(p.damageType,'psychic');a.equal(p.ability,'dex');a.equal(p.damageBonus,2);a.ok(w.light&&w.finesse);a.deepEqual(Arms.throwRange(w),[20,60]);}
});
test('lanzar la hoja permite recuperarla con acción adicional, sin espacio ni duplicados',()=>{
 let s=cast(setup(),'xge-hoja-sombria');const id=s.player.activeAttackId;H.consume(s,'player',id,{thrown:true});a.equal(s.player.warlockEffects['xge-hoja-sombria'].dormant,true);s=rounds(s);const n=M.recallWeaponSpell(s,{id:'recall',revision:s.revision,actorId:'player',spellId:'xge-hoja-sombria',now:1.1});a.equal(n.player.activeAttackId,id);a.deepEqual(n.creatureTurns.bonusActionsUsed,['player']);a.equal(n.player.features.capacityUses['class:slot:2'],1);a.throws(()=>M.recallWeaponSpell(n,{id:'again',revision:n.revision,actorId:'player',spellId:'xge-hoja-sombria',now:1.2}),/DND_SPELL_WEAPON/);
});
test('Flechas llameantes tiene 12+2 por espacio; falla también consume y termina al agotarse',()=>{
 for(const level of [3,4,9]){const s=setup();s.player.activeAttackId='longbow';const n=cast(s,'xge-flechas-llameantes',{slotLevel:level});a.equal(n.player.warlockEffects['xge-flechas-llameantes'].charges,12+2*(level-3));a.equal(S.attack(n.player).magical,false);const p=S.attack(n.player);a.deepEqual(H.extraDice(n.player,p).map(d=>[d.type,d.sides]),[['fire',6]]);for(let i=0;i<12+2*(level-3);i++)H.consume(n,'player',p.id);a.equal(n.player.warlockEffects['xge-flechas-llameantes'],undefined);a.equal(n.player.spellcasting.concentration,null);}
 const s=setup();a.throws(()=>cast(s,'xge-flechas-llameantes'),/DND_SPELL_WEAPON/);s.player.activeAttackId='longbow';s.player.inventory.items.find(i=>i.id==='arrow').quantity=2;a.equal(cast(s,'xge-flechas-llameantes').player.warlockEffects['xge-flechas-llameantes'].charges,2);a.throws(()=>cast(s,'xge-flechas-llameantes',{ammoCount:3}),/DND_SPELL_WEAPON/);
});
test('Agrandar/Reducir acepta consentimiento; salvación exitosa evita tamaño y daño',()=>{
 const s=cast(setup(),'enlarge-reduce',{effectChoice:'enlarge',willingTargets:['player']});a.equal(s.player.size,'large');a.ok(S.testFlags(s.player,'skill','athletics').advantage);a.equal(B.savingThrow(s.player,'str',18,{random:()=>.5}).dice.length,2);a.equal(hit(s,{extras:[[3]]}).damage,4);s.player.spellcasting.concentration=null;M.syncWarlockEffects(s,1);a.equal(s.player.size,undefined);
 const n=cast(setup(),'enlarge-reduce',{targets:['foe'],effectChoice:'reduce'},{random:()=>.999});a.equal(n.actors.foe.warlockEffects?.['enlarge-reduce'],undefined);a.equal(n.actors.foe.size,undefined);
});
test('Reducir impone desventaja de fuerza y resta d4 antes de resistencias, con mínimo 1',()=>{
 const s=cast(setup(),'enlarge-reduce',{effectChoice:'reduce',willingTargets:['player']});a.equal(s.player.size,'small');a.ok(S.testFlags(s.player,'skill','athletics').disadvantage);a.equal(B.savingThrow(s.player,'str',18,{random:()=>.5}).dice.length,2);a.equal(hit(s,{extras:[[4]],faces:2}).damage,1);s.actors.foe.resistances=['bludgeoning'];a.equal(hit(s,{extras:[[4]],faces:2}).damage,0);
});
test('crítico usa máximo base más dados nuevos y resistencia por tipo; fallo no exige dados extra',()=>{
 const s=cast(setup(),'elemental-weapon',{slotLevel:5,effectChoice:'fire'});a.equal(hit(s,{roll:20,extras:[[1,1]]}).damage,7+10);s.actors.foe.resistances=['fire'];a.equal(hit(s,{roll:20,extras:[[1,1]]}).damage,7+5);a.equal(hit(s,{roll:1}).damage,0);a.throws(()=>hit(s),/DND_DICE_OUT_OF_RANGE/);a.throws(()=>hit(s,{extras:[[5,1]]}),/DND_DICE_OUT_OF_RANGE/);
});
test('recargar conserva armas, reservas y efectos, y perder concentración retira sólo los asociados',()=>{
 for(const id of ids){const original=setup();if(id==='xge-flechas-llameantes')original.player.activeAttackId='longbow';const s=cast(original,id,{effectChoice:id==='elemental-weapon'?'fire':id==='enlarge-reduce'?'enlarge':undefined,willingTargets:['player']}),n=A.migrate(JSON.parse(JSON.stringify(s)),original.player);a.ok(B.validState(n),id);a.deepEqual(n.player.warlockEffects?.[id],s.player.warlockEffects?.[id],id);a.equal(n.player.attacks.filter(w=>w.spellGenerated).length,s.player.attacks.filter(w=>w.spellGenerated).length,id);n.player.spellcasting.concentration=null;M.syncWarlockEffects(n,1);if(D.spells[id].concentration){a.equal(n.player.warlockEffects?.[id],undefined,id);a.equal(n.player.attacks.filter(w=>w.spellGenerated).length,0,id);}}
});
test('caducidad elimina ataques temporales y no borra armas originales ni deja selección inválida',()=>{
 for(const id of ['magic-stone','flame-blade','xge-hoja-sombria']){const s=cast(setup(),id);M.syncWarlockEffects(s,100);a.equal(s.player.attacks.filter(w=>w.spellGenerated).length,0);a.equal(s.player.activeAttackId,'quarterstaff');a.ok(B.validState(s));}
});
test('manos ocupadas, falta de componentes, revisión obsoleta y repetición se rechazan',()=>{
 const s=setup();s.player.hands=['quarterstaff','club'];const before=JSON.stringify(s);a.throws(()=>cast(s,'flame-blade'),/DND_SPELL/);a.equal(JSON.stringify(s),before);a.throws(()=>cast(setup(),'magic-stone',{components:{}}),/DND_SPELL_COMPONENTS/);const n=cast(setup(),'flame-blade');a.throws(()=>cast(n,'flame-blade',{id:'cast-0'}),/DND_SPELL_STALE/);a.throws(()=>cast(n,'flame-blade',{revision:0}),/DND_SPELL_STALE/);
});
test('guardados rechazan reservas y encantamientos manipulados',()=>{
 for(const [id,mutate]of [['magic-stone',e=>e.charges=100],['magic-weapon',e=>e.bonus=99],['flame-blade',e=>e.owner='missing'],['xge-hoja-sombria',e=>e.modifier=999]]){const s=cast(setup(),id);mutate(s.player.warlockEffects[id]);a.equal(B.validState(s),false,id);}
});
function engineFor(s,{random=()=>.5}={}){
 const id='opportunity-goblin',scene=K.practiceCreature({...s,actors:{}},id,{floor:0,x:1,z:0});scene.actors[id].hp=scene.actors[id].maxHp=1000;
 const game={dnd:scene},notices=[],engine=require(base+'fh-dnd-engine.js').create({targetPort:{read:()=>null,list:()=>[],canAttack:()=>false,receiveHit:()=>{}},gameState:game,identity:{characterId:'hero',rulesetId:'dnd'},sessionId:'weapon-scene',readPlayer:()=>({floor:0,x:0,z:0}),readMinute:()=>1,save:()=>{},notice:n=>notices.push(n),practiceMap:{canSee:()=>true,render(){}},random,document:null});return {id,game,engine,notices};
}
test('motor y coordinador tiran los dados elementales y aplican sus defensas antes de descontar PG',()=>{
 const s=engineFor(cast(setup(),'elemental-weapon',{effectChoice:'fire',slotLevel:5})),before=s.game.dnd.actors[s.id].hp;
 const result=s.engine.attack(s.id);a.ok(result?.hit,JSON.stringify(s.notices));a.equal(result.damage,4+6);a.equal(s.game.dnd.actors[s.id].hp,before-10);a.equal(s.game.dnd.player.features.capacityUses['class:slot:5'],1);s.engine.close();
});
test('motor consume piedras en un fallo real y retira el ataque al agotar la reserva',()=>{
 const s=engineFor(cast(setup(),'magic-stone'),{random:()=>0});for(let i=0;i<3;i++){const result=s.engine.attack(s.id);a.equal(result?.hit,false,JSON.stringify(s.notices));}a.equal(s.game.dnd.player.warlockEffects['magic-stone'],undefined);a.equal(s.game.dnd.player.activeAttackId,'quarterstaff');a.ok(B.validState(s.game.dnd));s.engine.close();
});
test('Hoja de llamas usa la acción y no habilita Ataque adicional ni ataques con la otra mano',()=>{
 const s=engineFor(cast(setup(),'flame-blade'));s.game.dnd.player.features.class={extraAttack:2};s.game.dnd.creatureTurns={version:1,order:['player',s.id],at:0,round:1,active:true};const first=s.engine.attack(s.id);a.ok(first?.hit,JSON.stringify(s.notices));a.equal(first.damage,12);a.equal(s.engine.attack(s.id),null);s.game.dnd.player.activeAttackId='quarterstaff';a.equal(s.engine.attack(s.id),null);a.equal(s.game.dnd.creatureTurns.playerAttacked,undefined);s.engine.close();
});
test('luz tenue favorece Hoja sombría, luz brillante no; los ataques de conjuro no obtienen esa ventaja',()=>{
 const s=cast(setup(),'xge-hoja-sombria');for(const light of ['dim','darkness'])a.equal(B.attackRollFlags(s.player,{visualLight:light},{attackKind:'weapon'}).advantage,true);a.equal(B.attackRollFlags(s.player,{visualLight:'bright'},{attackKind:'weapon'}).advantage,false);a.equal(B.attackRollFlags(s.player,{visualLight:'dim'},{attackKind:'spell'}).advantage,false);
});
test('una hoja arrojada y guardada dormida permite consultar el HUD y recuperarla tras recargar',()=>{
 const original=setup(),s=cast(original,'xge-hoja-sombria'),id=s.player.activeAttackId;Arms.removeThrown(s,s.player.attacks.find(w=>w.id===id),{floor:0,x:1,z:0});H.consume(s,'player',id,{thrown:true});a.doesNotThrow(()=>S.overview(s.player));a.ok(S.attack(s.player,id).unavailable);const n=A.migrate(JSON.parse(JSON.stringify(s)),original.player);a.ok(n.player.warlockEffects['xge-hoja-sombria'].dormant);a.ok(B.validState(n));a.equal(M.recallWeaponSpell(n,{id:'recall-after-load',revision:n.revision,actorId:'player',spellId:'xge-hoja-sombria',now:1.1}).player.activeAttackId,id);
});
