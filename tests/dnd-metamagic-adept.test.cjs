'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat'),E=require(d+'fh-dnd-bestiary'),P=require(d+'fh-dnd-participants'),F=require(d+'fh-dnd-creator-model'),T=require(d+'fh-dnd-rules-strings'),S=require(d+'fh-dnd-spell-actions'),C=require(d+'fh-dnd-capacities');
const {input}=require('./dnd-progression.test.cjs');
const dice=(...faces)=>()=>{assert.ok(faces.length,'tirada adicional');return faces.shift();};
function setup(choices=['quickened','subtle'],klass='wizard'){
 const b=input(klass,4);
 if(klass==='wizard'){
  b.progression.choices.cantrips=['ray-of-frost','fire-bolt','mage-hand','chill-touch'];
  const book=b.progression.choices.spellbook;
  for(const [index,id]of [[0,'magic-missile'],[1,'sleep'],[2,'burning-hands'],[8,'invisibility']]){
   const at=book.indexOf(id);if(at>=0)[book[index],book[at]]=[book[at],book[index]];else book[index]=id;
  }
  const count=b.progression.choices.prepared.length;
  b.progression.choices.prepared=[...book.slice(0,count-1),'invisibility'];
 }else{
  b.progression.choices.spells=['magic-missile','burning-hands','sleep','shield','invisibility'];
  b.progression.choices.metamagic=['distant','quickened'];
 }
 b.progression.advancements[4]={kind:'feat',feat:{id:'metamagic-adept',choices:{metamagic:choices}}};
 const state=P.place(B.initialState(F.create(b,T).character),{id:'ogre',species:'ogre',relation:'hostile',position:{x:10,z:10,floor:0}},{canOccupy:()=>true});
 return P.start(state,'turn');
}
const metamagic=(s,spell,mode,opts={})=>S.cast(s,{id:'spell-'+s.revision,revision:s.revision,actorId:'player',spellId:spell,now:1,origin:'class',
 metamagic:mode,targets:['ogre'],targetConfirmed:true,components:{verbal:true,somatic:true,material:true},...opts},{random:dice(.8,0)});
test('Acelerar gasta los dos puntos de la dote y un espacio, pero sólo la acción adicional',()=>{
 const s=setup(),n=metamagic(s,'magic-missile','quickened');
 assert.equal(n.lastSpell.metamagicCost,2);
 assert.equal(n.lastSpell.castingTime,'1 bonus action');
 assert.equal(n.player.features.capacityUses['feat:metamagic-adept'],2);
 assert.equal(n.player.features.capacityUses['class:slot:1'],1);
 assert.deepEqual(n.creatureTurns.bonusActionsUsed,['player']);
 assert.equal(n.creatureTurns.actionsUsed,undefined);
 assert.throws(()=>metamagic(n,'magic-missile'),/DND_METAMAGIC_TIMING/);
 const withCantrip=metamagic(n,'fire-bolt');
 assert.equal(withCantrip.lastSpell.castingTime,'1 action');
 const already=metamagic(s,'magic-missile');
 assert.throws(()=>metamagic(already,'magic-missile','quickened'),/DND_METAMAGIC_TIMING/);
 assert.equal(C.balances(C.recover(n.player,'short-rest')).find(x=>x.key==='feat:metamagic-adept').remaining,0);
 assert.equal(C.balances(C.recover(n.player,'long-rest')).find(x=>x.key==='feat:metamagic-adept').remaining,2);
});
test('Sutil quita voz y gestos, pero no materiales ni la acción',()=>{
 const s=setup();
 assert.throws(()=>metamagic(s,'magic-missile',null,{components:{}}),/DND_SPELL_COMPONENTS/);
 const n=metamagic(s,'magic-missile','subtle',{components:{}});
 assert.equal(n.player.features.capacityUses['feat:metamagic-adept'],1);
 assert.deepEqual(n.creatureTurns.actionsUsed,['player']);
 assert.throws(()=>metamagic(s,'sleep','subtle',{components:{}}),/DND_SPELL_COMPONENTS/);
 assert.throws(()=>metamagic(s,'magic-missile','extended'),/DND_METAMAGIC_OPTION/);
});
test('Distante usa el alcance medido y Toque pasa a 30 ft',()=>{
 const s=setup(['distant','transmuted']);
 assert.equal(S.spellReach(s.player,'cure-wounds','distant'),30);
 assert.equal(S.attackRange(s.player,'fire-bolt','distant').feet,240);
 const check=distance=>({mapAttack:{id:'ogre',distance,cover:'none'}});
 assert.throws(()=>metamagic(s,'fire-bolt',null,check(121)),/DND_SPELL_TARGET/);
 const n=metamagic(s,'fire-bolt','distant',check(240));
 assert.equal(n.player.features.capacityUses['feat:metamagic-adept'],1);
 assert.equal(n.lastSpell.events[0].hit,true);
 assert.throws(()=>metamagic(s,'fire-bolt','distant',check(241)),/DND_SPELL_TARGET/);
});
test('Transmutado cambia el daño antes de resistencias y no ofrece fuerza',()=>{
 const s=setup(['distant','transmuted']);
 s.actors.ogre.resistances=['fire'];s.actors.ogre.vulnerabilities=['cold'];
 const fire=metamagic(s,'fire-bolt',null);
 assert.equal(fire.lastSpell.events[0].damage,0);
 const n=metamagic(s,'fire-bolt','transmuted',{metamagicFrom:'fire',metamagicType:'cold'});
 assert.equal(n.lastSpell.events[0].damage,2);
 assert.equal(n.lastSpell.events[0].damageBreakdown[0].type,'cold');
 assert.throws(()=>metamagic(s,'fire-bolt','transmuted',{metamagicFrom:'fire',metamagicType:'force'}),/DND_METAMAGIC_OPTION/);
});
test('Cuidadoso sólo cambia la salvación y todavía aplica el medio daño',()=>{
 const s=setup(['careful','heightened']);
 const n=S.cast(s,{id:'protect',revision:s.revision,actorId:'player',spellId:'burning-hands',targets:['ogre'],metamagic:'careful',
  metamagicTargets:['ogre'],targetConfirmed:true,components:{verbal:true,somatic:true}},{random:dice(0,0,0)});
 assert.equal(n.lastSpell.events[0].roll,null);assert.equal(n.lastSpell.events[0].saved,true);assert.equal(n.lastSpell.events[0].damage,1);
 assert.throws(()=>metamagic(s,'burning-hands','heightened',{heightenedTarget:'ogre'}),/DND_METAMAGIC_POINTS/);
});
test('Elevado usa dos puntos de la dote y uno de clase; perjudica la primera salvación',()=>{
 const s=setup(['heightened','subtle'],'sorcerer');
 const n=S.cast(s,{id:'height',revision:s.revision,actorId:'player',spellId:'burning-hands',targets:['ogre'],metamagic:'heightened',
  heightenedTarget:'ogre',targetConfirmed:true,components:{verbal:true,somatic:true}},{random:dice(0,0,0,.99,0)});
 assert.equal(n.player.features.capacityUses['feat:metamagic-adept'],2);
 assert.equal(n.player.features.capacityUses['class:sorcery-points'],1);
 assert.equal(n.lastSpell.events[0].roll,1);
 assert.equal(n.lastSpell.events[0].damage,3);
});
test('Gemelo afecta exactamente dos criaturas y Prolongado duplica Invisibilidad',()=>{
 const s=setup(['twinned','extended']);
 const common={id:'invis',revision:s.revision,actorId:'player',spellId:'invisibility',slotLevel:2,targets:['ogre'],touchConfirmed:['ogre'],now:77,
  targetConfirmed:true,components:{verbal:true,somatic:true,material:true}};
 const n=S.cast(s,{...common,metamagic:'twinned',targets:['ogre','player'],twinnedCreatures:true});
 assert.ok(n.actors.ogre.spellVeil&&n.player.spellVeil);
 assert.equal(n.player.features.capacityUses['class:slot:2'],1);
 assert.equal(n.player.features.capacityUses['feat:metamagic-adept'],2);
 const long=S.cast(s,{...common,metamagic:'extended'});
 assert.equal(long.player.spellcasting.concentration.expires,197);
 assert.throws(()=>S.cast(s,{...common,metamagic:'twinned',twinnedCreatures:true}),/DND_METAMAGIC_OPTION/);
 assert.ok(!S.metamagicOptions(s.player,'magic-missile').some(x=>x.id==='twinned'));
});
test('Buscador sólo gasta en un fallo aceptado; Potenciado conserva el nuevo dado',()=>{
 const s=setup(['seeking','empowered']);
 const req={id:'bolt',revision:s.revision,actorId:'player',spellId:'fire-bolt',targets:['ogre'],targetConfirmed:true,components:{verbal:true,somatic:true}};
 const seek=S.cast(s,{...req,metamagic:'seeking'},{random:dice(0,.85,0),chooseSeeking:()=>0});
 assert.equal(seek.lastSpell.events[0].hit,true);assert.equal(seek.lastSpell.metamagicCost,2);
 const rejected=S.cast(s,{...req,metamagic:'seeking'},{random:dice(0),chooseSeeking:()=>-1});
 assert.equal(rejected.lastSpell.metamagicCost,0);
 const power=S.cast(s,{...req,metamagic:'empowered'},{random:dice(.85,.65,0),chooseEmpowered:()=>[0]});
 assert.equal(power.lastSpell.poweredDice,1);
 assert.equal(power.lastSpell.events[0].damage,1);
});
test('La mejora de característica posterior permite cambiar una opción de la dote sin volver a cobrar puntos',()=>{
 const s=setup(),P=require(d+'fh-dnd-progression');
 const before=s.player.features.creation.input;
 const next=structuredClone(before);
 const pattern=input('wizard',8);
 next.progression.level=8;next.progression.advancements[8]={kind:'asi',abilities:['str','int']};
 next.progression.choices.spellbook=[...before.progression.choices.spellbook,...pattern.progression.choices.spellbook.filter(id=>!before.progression.choices.spellbook.includes(id)).slice(0,8)];
 next.progression.choices.prepared=next.progression.choices.spellbook.slice(0,P.magic('wizard',8,{int:s.player.abilities.int+1}).prepared);
 next.progression.choices.adeptMetamagic={8:{from:'subtle',to:'transmuted'}};
 const upgraded=P.advance(s.player,next,T);
 const f=upgraded.features.feats.find(x=>x.id==='metamagic-adept');
 assert.deepEqual(f.metamagic,['quickened','transmuted']);
 const invalid=structuredClone(next);invalid.progression.choices.adeptMetamagic={7:{from:'subtle',to:'transmuted'}};
 assert.throws(()=>P.advance(s.player,invalid,T),/DND_FEAT_CHOICES/);
});
