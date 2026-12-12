'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat'),C=require(d+'fh-dnd-capacities'),M=require(d+'fh-dnd-spell-actions'),F=require(d+'fh-dnd-creator-model'),T=require(d+'fh-dnd-rules-strings'),P=require(d+'fh-dnd-participants'),E=require(d+'fh-dnd-bestiary'),G=require(d+'fh-dnd-fey-step'),S=require(d+'fh-dnd-save-adapter');
const {input}=require('./dnd-progression.test.cjs');
const fey='feat:fey-touched',shadow='feat:shadow-touched',here={floor:0,x:0,z:0},there={floor:0,x:1.524,z:0};
const world={canSee:()=>true,canOccupy:()=>true},components={verbal:true,somatic:true,material:true};
const rand=(...r)=>()=>{a.ok(r.length,'Tirada inesperada');return r.shift();};
function build(klass='wizard',level=8){
 const b=input(klass,level);b.progression.advancements[4]={kind:'feat',feat:{id:'fey-touched',choices:{ability:'wis',spell:'command'}}};
 if(level>=8)b.progression.advancements[8]={kind:'feat',feat:{id:'shadow-touched',choices:{ability:'int',spell:'inflict-wounds'}}};
 if(klass==='wizard'&&level>=8){const c=b.progression.choices;c.prepared.push(c.spellbook.find(x=>!c.prepared.includes(x)));}
 return B.initialState(F.create(b,T).character);
}
function cast(s,spellId,origin,params={},opts={}){return M.cast(s,{id:'pc-'+s.revision,revision:s.revision,actorId:'player',spellId,origin,components,targetConfirmed:true,targets:['player'],now:10,...params},opts);}
function place(s,id,relation,feet=5){return P.place(s,{species:'ogre',id,relation,position:{floor:0,x:feet*.3048,z:0}},{canOccupy:()=>true});}
test('Toque feérico: uso gratis y espacio separados, alcance y descanso largo',()=>{
 const s=place(build(),'ogre','hostile');a.equal(s.player.features.feats.find(f=>f.id==='fey-touched').bonuses.wis,1);
 a.ok(G.options(s.player).some(x=>x.key===G.touchedKey));
 a.throws(()=>cast(s,'misty-step',fey,{innate:true}),/DND_SPELL_DESTINATION/);
 a.throws(()=>G.prepare(s,here,{...there,x:9.3},world,G.touchedKey),/30 ft/);
 a.throws(()=>G.prepare(s,here,there,{...world,canOccupy:()=>false},G.touchedKey),/ocupado/);
 const moved=G.prepare(s,here,there,world,G.touchedKey);
 a.equal(moved.player.features.capacityUses[G.touchedKey],1);
 s.player=moved.player;
 const second=cast(s,'command',fey,{innate:true,manual:true,targets:['ogre'],outcomes:[{targetId:'ogre'}]},{dm:true});
 a.equal(second.player.features.capacityUses[fey+':command'],1);
 a.equal(second.player.features.capacityUses[G.touchedKey],1);
 const slotted=G.prepare(second,here,there,world,'class:slot:2');
 a.equal(slotted.player.features.capacityUses['class:slot:2'],1);
 a.equal(C.recover(slotted.player,'short-rest').features.capacityUses[G.touchedKey],1);
 a.equal(C.recover(slotted.player,'long-rest').features.capacityUses[G.touchedKey],0);
});
test('Toque sombrío: Invisibilidad toca, concentra, mejora ataque y se termina por conjuro aunque sea benigno',()=>{
 const s=place(build(),'ogre','hostile');
 a.throws(()=>cast(s,'invisibility',shadow,{innate:true,targets:['ogre']}),/DND_SPELL_TARGET/);
 const n=cast(s,'invisibility',shadow,{innate:true});
 a.equal(n.player.features.capacityUses[shadow+':invisibility'],1);a.equal(n.player.spellcasting.concentration.expires,70);
 a.equal(B.invisible(n.player),true);a.equal(B.invisible(n.actors.ogre),false);
 const r=B.rollAttack(n.player,n.actors.ogre,{random:rand(0,.9),ability:'str',distanceFt:5});a.equal(r.roll,19);
 const x=cast(n,'command',fey,{innate:true,manual:true,targets:['ogre'],outcomes:[{targetId:'ogre'}]},{dm:true});
 a.equal(B.invisible(x.player),false);a.equal(x.player.spellcasting.concentration,null);
});
test('Invisibilidad sube de nivel y termina por blanco, caída de concentración, o al cumplirse una hora',()=>{
 const s=place(build(),'ally','ally');
 a.throws(()=>cast(s,'invisibility',shadow,{innate:true,targets:['player','ally'],touchConfirmed:['ally']}),/DND_SPELL_TARGET/);
 const n=cast(s,'invisibility',shadow,{slotLevel:3,targets:['player','ally'],touchConfirmed:['ally']});
 a.equal(n.player.features.capacityUses['class:slot:3'],1);
 a.equal(n.actors.ally.spellVeil.owner,'player');
 const carried=S.migrate(n,build().player);
 a.equal(B.invisible(carried.player),true);a.equal(B.invisible(carried.actors.ally),true);
 B.breakSpellVeil(n.player);a.ok(B.syncSpellVeil(n,20));
 a.deepEqual(n.player.spellcasting.concentration.targets,['ally']);a.equal(B.invisible(n.actors.ally),true);
 const fail=B.resolveDamage(n.player,[{type:'bludgeoning',amount:1}],{random:rand(0)});
 B.copyDamageResult(n.player,fail);a.equal(n.player.spellcasting.concentration,null);
 a.ok(B.syncSpellVeil(n,20));a.equal(B.invisible(n.actors.ally),false);
 a.equal(B.syncSpellVeil(carried,69.99),false);a.equal(B.invisible(carried.actors.ally),true);
 a.ok(B.syncSpellVeil(carried,70));a.equal(B.invisible(carried.player),false);
});
test('Terminar Invisibilidad mágica no borra Desvanecerse o una condición invisible distinta',()=>{
 const n=cast(build(),'invisibility',shadow,{innate:true});
 n.player.conditions=['invisible'];n.player.fadeAway={until:11,round:null};
 B.breakSpellVeil(n.player);B.syncSpellVeil(n,10);a.equal(B.invisible(n.player),true);a.equal(n.player.spellcasting.concentration,null);
 a.deepEqual(n.player.conditions,['invisible']);a.ok(n.player.fadeAway);
});
