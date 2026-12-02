'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),r='../juego/rules/dnd/';
const B=require(r+'fh-dnd-combat'),S=require(r+'fh-dnd-sheet'),K=require(r+'fh-dnd-bestiary'),M=require(r+'fh-dnd-spell-actions');
function dice(...samples){
 let n=0;const random=()=>{a.ok(n<samples.length,'no debe gastar tiradas adicionales');return samples[n++];};
 random.count=()=>n;return random;
}
const feat=id=>({id});
const concentrating=(p=S.createPilot(),feats=[])=>{
 p.features={...p.features,feats};p.hp=p.maxHp=60;
 p.spellcasting={...p.spellcasting,concentration:{spellId:'bless',duration:'1 minute',targets:['player'],actionId:'b'}};
 return p;
};
test('Lanzador de guerra (2014): ventaja solo para mantener concentración al recibir daño',()=>{
 const target=concentrating(undefined,[feat('war-caster')]);
 const random=dice(0,.9);
 const n=B.resolveDamage(target,[{type:'fire',amount:7}],{random});
 a.equal(random.count(),2);
 a.equal(n.target.spellcasting.concentration.spellId,'bless');
 a.equal(n.target.hp,53);
 a.equal(target.hp,60);
 const ordinary=B.savingThrow(target,'con',10,{random:dice(0)});
 a.equal(ordinary.success,false);
 a.equal(ordinary.dice.length,1);
});
test('Asesino de magos: desventaja para el objetivo concentrado; ambas dotes se cancelan',()=>{
 const sourceActor={features:{feats:[feat('mage-slayer')]}};
 const p=concentrating(),packets=[{type:'fire',amount:7}];
 let random=dice(.95,0),n=B.resolveDamage(p,packets,{sourceActor,random});
 a.equal(n.target.spellcasting.concentration,null);
 a.equal(random.count(),2);
 random=dice(.95);
 n=B.resolveDamage(concentrating(undefined,[feat('war-caster')]),packets,{sourceActor,random});
 a.equal(n.target.spellcasting.concentration.spellId,'bless');
 a.equal(random.count(),1);
 const off=concentrating();off.immunities=['fire'];
 a.equal(B.resolveDamage(off,packets,{sourceActor,random:dice()}).target.spellcasting.concentration.spellId,'bless');
});
test('Las dotes de concentración se usan al recibir ataques resueltos de criaturas',()=>{
 const s=K.add(B.initialState(concentrating(undefined,[feat('war-caster')])),'goblin','g');
 const attack=s.actors.g.actions.find(a=>Number.isFinite(a.attack_bonus));
 const n=K.strike(s,{id:'strike',actorId:'g',targetId:'player',actionId:attack.id,revision:s.revision},{confirmed:true,random:dice(.99,0,0,.95)});
 a.equal(n.lastEncounterAction.hit,true);
 a.equal(n.player.spellcasting.concentration.spellId,'bless');
});
test('Asesino de magos también llega al resolutor al lanzar un conjuro de ataque',()=>{
 const p=concentrating(undefined,[feat('mage-slayer')]);p.spellcasting.spells=[{id:'fire-bolt',ability:'int',attackBonus:6,dc:13}];
 const s=B.initialState(p);
 s.actors.target=concentrating();
 const n=M.cast(s,{id:'fire',revision:s.revision,actorId:'player',targetConfirmed:true,spellId:'fire-bolt',targets:['target'],components:{verbal:true,somatic:true}},{random:dice(.85,0,.95,0)});
 a.equal(n.lastSpell.events[0].hit,true);
 a.equal(n.actors.target.spellcasting.concentration,null);
});
test('Envenenador ignora resistencia, no inmunidad ni daño fijo; no afecta otros tipos',()=>{
 const sourceActor={features:{feats:[feat('poisoner')]}};
 const packets=[{type:'poison',amount:7,rolledDice:true},{type:'fire',amount:7,rolledDice:true},{type:'poison',amount:3}];
 const p=B.combatant({hp:40,resistances:['poison','fire']});
 const n=B.resolveDamage(p,packets,{sourceActor});
 a.deepEqual(n.damageBreakdown.map(x=>x.applied),[7,3,1]);
 a.deepEqual(B.resolveDamage({...p,immunities:['poison']},packets,{sourceActor}).damageBreakdown.map(x=>x.applied),[0,3,0]);
});
test('Envenenador funciona al resolver Rociada venenosa, no borra la inmunidad',()=>{
 const p=S.createPilot();p.features={...p.features,feats:[feat('poisoner')]};
 p.spellcasting={spells:[{id:'poison-spray',ability:'int',attackBonus:6,dc:13}]};
 const s=B.initialState(p);s.actors.target=B.combatant({hp:40,resistances:['poison']});
 const cast={id:'poison',revision:s.revision,actorId:'player',targetConfirmed:true,spellId:'poison-spray',targets:['target'],components:{verbal:true,somatic:true}};
 let n=M.cast(s,cast,{random:dice(0,.5)});
 a.equal(n.lastSpell.events[0].damage,7);
 s.actors.target.immunities=['poison'];
 n=M.cast(s,cast,{random:dice(0,.5)});
 a.equal(n.lastSpell.events[0].damage,0);
});
