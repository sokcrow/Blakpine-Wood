'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat'),M=require(d+'fh-dnd-spell-actions'),P=require(d+'fh-dnd-participants'),C=require(d+'fh-dnd-capacities'),F=require(d+'fh-dnd-creator-model'),T=require(d+'fh-dnd-rules-strings'),S=require(d+'fh-dnd-save-adapter');
const {input}=require('./dnd-progression.test.cjs');
const book='feat:ritual-caster',wood='feat:wood-elf-magic',ally='ally';
function build(coins=100){
 const b=input('fighter',8,'champion');
 b.speciesId='elf';b.subraceId='wood';b.shield=false;b.raceChoices.languages=[];b.raceSkillReplacements=['arcana'];
 [b.abilities.wis,b.abilities.con]=[b.abilities.con,b.abilities.wis];
 b.progression.advancements[4]={kind:'feat',feat:{id:'ritual-caster',choices:{magicClass:'wizard',rituals:['alarm','detect-magic']}}};
 b.progression.advancements[8]={kind:'feat',feat:{id:'wood-elf-magic',choices:{cantrip:'poison-spray'}}};
 const p=F.create(b,T).character;p.inventory.coins={cp:0,sp:0,ep:0,gp:coins,pp:0};
 return B.initialState(p);
}
function cast(s,id,origin,opts={},dm=false){return M.cast(s,{id:'pc-'+s.revision,revision:s.revision,actorId:'player',spellId:id,origin,components:{verbal:true,somatic:true,material:true},targetConfirmed:true,targets:['player'],now:5,...opts},{dm,random:()=>0});}
test('Libro ritual: copia de texto, clase, límite, coste, tiempo y persistencia',()=>{
 const s=build();const start=M.ritualBook(s.player);
 a.deepEqual(start.known,['alarm','detect-magic']);a.equal(start.level,4);
 a.throws(()=>M.copyRitual(s,'comprehend-languages',{written:false}),/DND_RITUAL_BOOK/);
 a.throws(()=>M.copyRitual(s,'cure-wounds',{written:true}),/DND_RITUAL_BOOK/);
 a.throws(()=>M.copyRitual(build(49),'comprehend-languages',{written:true}),/DND_RITUAL_GOLD/);
 const n=M.copyRitual(s,'comprehend-languages',{written:true});a.equal(n.minutes,120);a.equal(n.state.player.inventory.coins.gp,50);
 a.throws(()=>M.copyRitual(n.state,'comprehend-languages',{written:true}),/DND_RITUAL_BOOK/);
 a.deepEqual(M.ritualBook(S.migrate(n.state,build().player).player).copied,['comprehend-languages']);
 const req={ritual:true,manual:true,outcomes:[{targetId:'player'}]};
 const r=cast(n.state,'comprehend-languages',book,req,true);
 a.equal(r.lastSpell.ritualMinutes,10.1);a.ok(!r.player.features.capacityUses);
 a.throws(()=>cast(n.state,'comprehend-languages',book),/DND_SPELL_RITUAL/);
});
test('Magia de los elfos: truco SAB, 10 ft sin concentrar, usos separados y área del grupo',()=>{
 const s0=build(),s=P.place(s0,{id:ally,species:'goblin',relation:'ally',position:{floor:0,x:1,z:0}},{canOccupy:()=>true});
 a.equal(M.grants(s.player).find(x=>x.origin===wood&&x.id==='poison-spray').ability,'wis');
 const n=cast(s,'longstrider',wood,{innate:true});
 a.equal(B.movementSpeed(n.player),45);a.equal(n.player.longstride.expires,65);a.ok(!n.player.spellcasting?.concentration);
 a.throws(()=>cast(n,'longstrider',wood,{innate:true}),/DND_SPELL_SLOT/);
 a.throws(()=>cast(n,'pass-without-trace',wood,{innate:true,targets:['player',ally]}),/DND_SPELL_TARGET/);
 const r=cast(n,'pass-without-trace',wood,{innate:true,targets:['player',ally],nearConfirmed:[ally]});
 a.deepEqual(r.player.spellcasting.concentration.targets,['player',ally]);
 a.equal(r.player.spellcasting.concentration.expires,65);a.equal(B.movementSpeed(r.player),45);
 a.equal(C.recover(r.player,'short-rest').features.capacityUses[wood+':longstrider'],1);
 a.equal(C.recover(r.player,'long-rest').features.capacityUses[wood+':pass-without-trace'],0);
});
