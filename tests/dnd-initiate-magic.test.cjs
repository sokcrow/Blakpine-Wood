'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat'),C=require(d+'fh-dnd-capacities'),M=require(d+'fh-dnd-spell-actions'),F=require(d+'fh-dnd-creator-model'),T=require(d+'fh-dnd-rules-strings'),D=require(d+'fh-dnd-content-2014');
const {input}=require('./dnd-progression.test.cjs');
const arc='feat:artificer-initiate',magic='feat:magic-initiate';
const mi={id:'magic-initiate',choices:{magicClass:'cleric',cantrips:['sacred-flame','thaumaturgy'],spell:'cure-wounds'}};
const art={id:'artificer-initiate',choices:{cantrip:'fire-bolt',spell:'cure-wounds',tool:'cooks'}};
const components={verbal:true,somatic:true,material:true};
function build(b){return B.initialState(F.create(b,T).character);}
function wizard(){
 const b=input('wizard',8),c=b.progression.choices;
 b.progression.advancements[4]={kind:'feat',feat:mi};
 b.progression.advancements[8]={kind:'feat',feat:art};
 if(!c.spellbook.includes('fireball'))c.spellbook[c.spellbook.length-1]='fireball';
 if(c.prepared.includes(c.spellbook.at(-2)))c.prepared=c.prepared.map(x=>x===c.spellbook.at(-2)?'fireball':x);
 else if(!c.prepared.includes('fireball'))c.prepared[c.prepared.length-1]='fireball';
 return b;
}
const grant=(p,origin,id)=>M.grants(p).find(g=>g.origin===origin&&g.id===id);
const cast=(s,origin,spellId,params={},opt={})=>M.cast(s,{revision:s.revision,id:'cast:'+s.revision,actorId:'player',origin,spellId,
 targets:['player'],targetConfirmed:true,components,...params},{random:()=>0,...opt});
test('Las dos dotes enseñan trucos distintos y tienen usos gratuitos independientes para el mismo conjuro',()=>{
 let s=build(wizard()),p=s.player;
 a.ok(M.grants(p).some(g=>g.origin===magic&&g.id==='sacred-flame'&&g.ability==='wis'));
 a.ok(M.grants(p).some(g=>g.origin===magic&&g.id==='thaumaturgy'&&g.ability==='wis'));
 a.ok(M.grants(p).some(g=>g.origin===arc&&g.id==='fire-bolt'&&g.ability==='int'));
 a.ok(p.tools.includes('cooks'));a.ok(!p.inventory.items.some(x=>['cooks','cooks-kit'].includes(x.id)));
 a.equal(M.initiateMethods(p,grant(p,magic,'cure-wounds')).length,1);
 a.throws(()=>cast(s,magic,'cure-wounds'),/DND_SPELL_SLOT/);
 s.player.hp-=14;
 const aa=cast(s,magic,'cure-wounds',{innate:true});
 a.equal(aa.player.features.capacityUses[magic+':cure-wounds'],1);
 a.equal(aa.player.features.capacityUses[arc+':cure-wounds'],undefined);
 a.throws(()=>cast(aa,magic,'cure-wounds',{innate:true}),/DND_SPELL_SLOT/);
 const bb=cast(aa,arc,'cure-wounds',{innate:true});
 a.equal(bb.player.features.capacityUses[arc+':cure-wounds'],1);
 const cc=cast(bb,arc,'cure-wounds',{slotLevel:2});
 a.equal(cc.player.features.capacityUses['class:slot:2'],1);
 a.equal(cc.lastSpell.events[0].healing,2+Math.floor((p.abilities.int-10)/2));
 a.equal(C.recover(cc.player,'short-rest').features.capacityUses[magic+':cure-wounds'],1);
 a.equal(C.recover(cc.player,'long-rest').features.capacityUses[magic+':cure-wounds'],0);
 a.equal(C.recover(cc.player,'long-rest').features.capacityUses[arc+':cure-wounds'],0);
});
test('Iniciado en la magia de hechicero con clase hechicero permite espacios sin gastar el uso gratuito',()=>{
 const b=input('sorcerer',4);
 b.progression.advancements[4]={kind:'feat',feat:{id:'magic-initiate',choices:{magicClass:'sorcerer',cantrips:['fire-bolt','light'],spell:'magic-missile'}}};
 const s=build(b),n=cast(s,magic,'magic-missile',{slotLevel:2});
 a.equal(n.player.features.capacityUses['class:slot:2'],1);a.equal(n.lastSpell.events.length,4);
 a.equal(n.player.features.capacityUses[magic+':magic-missile'],undefined);
 const u=cast(n,magic,'magic-missile',{innate:true});
 a.equal(u.lastSpell.events.length,3);a.equal(u.player.features.capacityUses[magic+':magic-missile'],1);
});
test('El útil elegido es foco de conjuros con INT que necesitan material común, aunque sean de clase',()=>{
 const s=build(wizard()),focus={verbal:true,somatic:true,artisanTool:'cooks',focusConfirmed:true};
 a.equal(M.artisanFocus(s.player,grant(s.player,'class','fireball')),'cooks');
 a.throws(()=>cast(s,'class','fireball',{components:{verbal:true,somatic:true}}),/DND_SPELL_COMPONENTS/);
 a.throws(()=>cast(s,'class','fireball',{components:{...focus,artisanTool:'tinkers'}}),/DND_SPELL_FOCUS/);
 a.throws(()=>cast(s,'class','fireball',{components:{...focus,focusConfirmed:false}}),/DND_SPELL_FOCUS/);
 a.equal(M.artisanFocus(s.player,grant(s.player,magic,'cure-wounds')),null);
 a.equal(M.artisanFocus(s.player,{id:'chromatic-orb',ability:'int',origin:'class'}),null);
 a.equal(M.artisanFocus(s.player,{id:'bless',ability:'wis',origin:'class'}),null);
 const yes=cast(s,'class','fireball',{components:focus});
 a.equal(yes.lastSpell.focusTool,'cooks');a.equal(yes.player.features.capacityUses['class:slot:3'],1);
});
test('El conjuro de utilidad elegido se registra solo (o con el DM); no gasta el uso de nivel 1',()=>{
 const s=build(wizard());
 const auto=cast(s,magic,'thaumaturgy');
 a.equal(auto.lastSpell.manual,false);a.equal(auto.lastSpell.registered,true);a.equal(auto.lastSpell.castResource,null);
 const n=cast(s,magic,'thaumaturgy',{manual:true,outcomes:[{targetId:'player'}]},{dm:true});
 a.equal(n.lastSpell.manual,true);a.equal(n.lastSpell.castResource,null);a.deepEqual(n.player.features.capacityUses??{},{});
});
test('Los dos catálogos de artífice enseñan conjuros que el motor puede identificar, incluidos alias SRD',()=>{
 const b=wizard();
 for(const id of require(d+'fh-dnd-feats').spellLists.artificer){
  b.progression.advancements[8]={kind:'feat',feat:{...art,choices:{...art.choices,spell:id}}};
  const {player}=build(b);
  a.ok(M.grants(player).some(g=>g.origin===arc&&g.spellLevel===1&&D.spells[g.id]),id);
 }
});
