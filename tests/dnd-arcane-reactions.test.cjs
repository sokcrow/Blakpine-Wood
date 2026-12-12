'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat'),E=require(d+'fh-dnd-bestiary'),P=require(d+'fh-dnd-participants'),M=require(d+'fh-dnd-spell-actions'),F=require(d+'fh-dnd-creator-model'),T=require(d+'fh-dnd-rules-strings'),A=require(d+'fh-dnd-arms');
const {input}=require('./dnd-progression.test.cjs');
const origin={floor:0,x:2,z:2},position=feet=>({...origin,x:origin.x+feet*.3048}),canReach=()=>true;
const rand=(...rolls)=>()=>{assert.ok(rolls.length,'Tirada inesperada');return rolls.shift();};
function make(id='war-caster',feet=5,species='mage'){
 const b=input('fighter',4,id==='mage-slayer'?'champion':'eldritch-knight');
 if(id!=='mage-slayer'){b.progression.choices.cantrips=['fire-bolt','blade-ward'];b.progression.choices.spells=['magic-missile','burning-hands','shield','chromatic-orb'];}
 if(id)b.progression.advancements[4]={kind:'feat',feat:{id,choices:{}}};
 const s=B.initialState(F.create(b,T).character);
 return P.start(P.place(s,{id:'enemy',species,relation:'hostile',position:position(feet)},{canOccupy:()=>true}),'open',{rollInitiative:false});
}
function pass(s){
 const m=E.turn(s,{phase:'end',id:'end-'+s.revision,revision:s.revision});
 return E.turn(m,{phase:'start',id:'start-'+m.revision,revision:m.revision});
}
const comp={verbal:true,somatic:true,material:true};
const cast=(s,spellId,params={},opts={})=>M.cast(s,{id:'pc-'+s.revision,revision:s.revision,actorId:'player',spellId,now:1,targets:['enemy'],components:comp,targetConfirmed:true,...params},opts);
const npc=(s,spellId,params={},opts={})=>E.mapSpell(s,{id:'npc-'+s.revision,revision:s.revision,actorId:'enemy',source:'spellcasting',spellId,...params},{confirmed:true,origin,canReach,dice:M.dice,...opts});
const move=(s,opts={})=>E.moveCreature(s,{id:'move-'+s.revision,actorId:'enemy',to:position(10),movement:'walk',revision:s.revision},{origin,canSee:canReach,canTraverse:canReach,...opts});
test('Lanzador de guerra libera S con escudo y arma, no sustituye V o M',()=>{
 const plain=make(null),war=make();
 assert.equal(A.somaticHandsFull(war.player),true);assert.equal(A.somaticHandsFull(plain.player),true);
 assert.throws(()=>cast(plain,'fire-bolt'),/DND_SPELL_COMPONENTS/);
 const n=cast(war,'fire-bolt',{},{random:rand(0)});
 assert.deepEqual(n.creatureTurns.actionsUsed,['player']);
 assert.throws(()=>cast(war,'fire-bolt',{components:{somatic:true}}),/DND_SPELL_COMPONENTS/);
 assert.throws(()=>cast(war,'chromatic-orb',{effectChoice:'fire',components:{somatic:true,verbal:true}}),/DND_SPELL_COMPONENTS/);
});
test('Lanzador de guerra: conjuro al salir del alcance, sólo contra quien provoca, un espacio y una reacción',()=>{
 const s=pass(make()),candidate={id:'enemy',distance:5,cover:'none'};
 assert.throws(()=>cast(s,'burning-hands',{},{opportunity:candidate}),/DND_SPELL_OPPORTUNITY/);
 assert.throws(()=>cast(s,'shield',{},{opportunity:candidate}),/DND_SPELL_OPPORTUNITY/);
 assert.throws(()=>cast(s,'magic-missile',{targets:['player']},{opportunity:candidate}),/DND_SPELL_OPPORTUNITY/);
 assert.throws(()=>cast(s,'magic-missile',{},{opportunity:{...candidate,cover:'full'}}),/DND_SPELL_OPPORTUNITY/);
 assert.throws(()=>cast(s,'magic-missile'),/DND_SPELL_UNAVAILABLE/);
 let seen=0;
 const n=move(s,{castOpportunity:(at,id,where)=>{
  seen++;assert.equal(id,'enemy');assert.deepEqual(at.actors.enemy.mapParticipant.position,where);
  assert.ok(Math.abs(where.x-position(5).x)<1e-8);
  return cast(at,'magic-missile',{},{opportunity:candidate,random:rand(0)});
 }});
 assert.equal(seen,1);assert.equal(n.lastOpportunity.attack.damage,6);
 assert.equal(n.player.features.capacityUses['class:slot:1'],1);
 assert.deepEqual(n.creatureTurns.reactionsUsed,['player']);
 assert.equal(n.creatureTurns.actionsUsed,undefined);
 assert.ok(Math.abs(n.actors.enemy.mapParticipant.position.x-position(10).x)<1e-8);
 assert.throws(()=>cast(n,'magic-missile',{},{opportunity:candidate}),/DND_SPELL_OPPORTUNITY/);
 const stopped=E.moveCreature(s,{id:'s',actorId:'enemy',to:position(10),movement:'walk',disengage:true,revision:s.revision},
  {origin,canSee:canReach,canTraverse:canReach,castOpportunity:()=>{throw Error('No debía provocar');}});
 assert.equal(stopped.lastOpportunity.attack,null);
});
test('Asesino de magos: ventaja a 5 ft al salvar contra un conjuro, no a 10 ft',()=>{
 const rolls=[0,.85,...Array(8).fill(0)],s=pass(make('mage-slayer'));
 const n=npc(s,'fireball',{affectsPlayer:true},{random:rand(...rolls)});
 assert.deepEqual(n.lastMapSpell.save.dice,[1,18]);assert.equal(n.lastMapSpell.save.mageSlayer,true);
 assert.equal(n.lastMapSpell.damage,4);
 assert.equal(n.actors.enemy.mapSpellUses['spellcasting:slot:3'],1);
 assert.deepEqual(n.creatureTurns.actionsUsed,['enemy']);
 assert.throws(()=>npc(n,'fireball',{affectsPlayer:true}),/DND_MAP_SPELL_UNAVAILABLE/);
 const distant=npc(pass(make('mage-slayer',10)),'fireball',{affectsPlayer:true},{random:rand(0,...Array(8).fill(0))});
 assert.deepEqual(distant.lastMapSpell.save.dice,[1]);assert.equal(distant.lastMapSpell.damage,8);
 assert.equal(E.mageSlayerReply(distant,'enemy',{origin,canReach,choose:()=>{throw Error('Fuera de alcance');}}),distant);
});
test('Asesino de magos puede romper concentración del conjuro ya lanzado; no gasta reacción al declinar',()=>{
 const s=npc(pass(make('mage-slayer')),'fly');
 assert.equal(s.actors.enemy.spellcasting.concentration.spellId,'fly');
 assert.equal(E.mageSlayerReply(s,'enemy',{origin,canReach,choose:()=>false}),s);
 const n=E.mageSlayerReply(s,'enemy',{origin,canReach,choose:()=>true,random:rand(.91,0,.91,0)});
 assert.equal(n.lastMapSpell.retaliation.hit,true);assert.equal(n.actors.enemy.spellcasting.concentration,null);
 assert.deepEqual(n.creatureTurns.reactionsUsed,['player']);
});
test('Ventaja de Lanzador de guerra sólo para concentración por daño',()=>{
 const p=make().player;p.spellcasting.concentration={spellId:'bless'};
 const damaged=(target,random)=>B.resolveDamage(target,[{amount:3,type:'force'}],{random}).target;
 assert.equal(damaged(p,rand(0,.9)).spellcasting.concentration.spellId,'bless');
 const a=make(null).player;a.spellcasting.concentration=p.spellcasting.concentration;
 assert.equal(damaged(a,rand(0)).spellcasting.concentration,null);
 assert.deepEqual(B.savingThrow(p,'con',10,{random:rand(0)}).dice,[1]);
});
test('Ralentizar en el PJ: 10 se resuelve; 11 difiere, mantiene recurso único y permite elegir otro blanco',()=>{
 const s=make();s.player.warlockEffects={slow:{owner:'enemy',expires:999,save:'wis',dc:99}};
 const target=P.place(B.initialState(s.player),{id:'other',species:'ogre',relation:'ally',position:position(10)},{canOccupy:()=>true}).actors.other;
 s.actors.other=target;
 const now=cast(s,'magic-missile',{},{random:rand(.45,0)});
 assert.equal(now.lastSpell.delayed,undefined);assert.equal(now.lastSpell.events.length,3);
 const waiting=cast(s,'magic-missile',{},{random:rand(.5)});
 assert.equal(waiting.lastSpell.delayed.roll,11);assert.equal(waiting.lastSpell.events.length,0);
 assert.equal(waiting.actors.enemy.hp,s.actors.enemy.hp);
 assert.equal(waiting.player.features.capacityUses['class:slot:1'],1);
 assert.throws(()=>cast(waiting,'magic-missile'),/DND_SPELL_UNAVAILABLE/);
 const turn=pass(pass(waiting));
 const ended=cast(turn,'magic-missile',{targets:['player']},{random:rand(0)});
 assert.equal(ended.lastSpell.completedDelay,true);assert.equal(ended.lastSpell.events[0].targetId,'player');
 assert.equal(ended.player.features.capacityUses['class:slot:1'],1);
 assert.equal(B.delayedSpell(ended,'player'),null);
 const wasted=pass(pass(turn));
 assert.equal(B.delayedSpell(wasted,'player'),null);assert.equal(wasted.player.features.capacityUses['class:slot:1'],1);
});
test('Ralentizar en una criatura: alcanza a gastar su último espacio, y elige los blancos sólo al concluir',()=>{
 const s=pass(make('mage-slayer'));s.actors.enemy.warlockEffects={slow:{owner:'player',expires:999,save:'wis',dc:99}};
 s.actors.enemy.mapSpellUses={'spellcasting:slot:3':2};
 const n=npc(s,'fireball',{},{random:rand(.5)});
 assert.equal(n.lastMapSpell.delayed.roll,11);
 assert.equal(n.player.hp,s.player.hp);assert.equal(n.actors.enemy.mapSpellUses['spellcasting:slot:3'],3);
 assert.equal(E.mageSlayerReply(n,'enemy',{origin,canReach,choose:()=>{throw Error('No debe ofrecer una reacción al conjuro pendiente');}}),n);
 const turn=pass(pass(n)),end=npc(turn,'fireball',{affectsPlayer:true},{random:rand(0,0,...Array(8).fill(0))});
 assert.equal(end.lastMapSpell.damage,8);
 assert.equal(end.actors.enemy.mapSpellUses['spellcasting:slot:3'],3);
 assert.equal(B.delayedSpell(end,'enemy'),null);
});
test('Artillero de D&D quita la desventaja por vecino hostil, no la de ocultación',()=>{
 const s=make(),target={...s.actors.enemy,mapRangedDisadvantage:true};
 assert.equal(B.attackRollFlags(s.player,target).disadvantage,true);
 s.player.features.feats.push({id:'gunner'});
 assert.equal(B.ignoresNearRangePenalty(s.player),true);
 assert.equal(B.attackRollFlags(s.player,target).disadvantage,false);
 assert.equal(B.attackRollFlags(s.player,{...target,conditions:['invisible']},{attackerSeesTarget:false}).disadvantage,true);
});
