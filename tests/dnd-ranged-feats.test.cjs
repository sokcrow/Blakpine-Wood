'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const S=require(d+'fh-dnd-sheet'),B=require(d+'fh-dnd-combat'),K=require(d+'fh-dnd-bestiary'),M=require(d+'fh-dnd-spell-actions');
function armed(feat,id='dart'){
 const p=S.createPilot();p.features.feats=feat?[{id:feat}]:[];
 p.attacks=[{id,name:id,ability:'str',ranged:true,rangeFt:20,damageDie:4,damageCount:1,damageType:'piercing',proficient:true}];
 p.activeAttackId=id;return p;
}
const rolls=(...rs)=>()=>{a.ok(rs.length);return rs.shift();};
test('Tirador sólo ignora largo alcance; no cancela cercanía y no atraviesa cobertura total',()=>{
 const p=armed('sharpshooter'),base=armed(null),t={...B.combatant({hp:30,armorClass:11}),rangedBeyondNormal:true,attackCover:'three-quarters'};
 a.equal(B.attackProfile(p).longRangeFt,60);
 a.equal(B.attackRollFlags(p,t).disadvantage,false);
 a.equal(B.attackRollFlags(base,t).disadvantage,true);
 a.equal(B.attackRollFlags(p,{...t,mapRangedDisadvantage:true}).disadvantage,true);
 a.equal(B.attackHits(B.attackProfile(base),t,10),false);
 a.equal(B.attackHits(B.attackProfile(p,{attackMode:'sharpshooter'}),t,14),true);
 a.equal(B.attackHits(B.attackProfile(p),{...t,attackCover:'full'},20),false);
 const prof=B.attackProfile(p,{attackMode:'sharpshooter'});
 a.equal(prof.attackBonus,B.attackProfile(p).attackBonus-5);
 a.equal(prof.damageBonus,B.attackProfile(p).damageBonus+10);
 const thrown=armed('sharpshooter','javelin');
 a.equal(B.canSharpshoot(thrown),false);
 a.equal(B.attackProfile(thrown).ignoresCover,true);
 const untrained=armed('sharpshooter');untrained.attacks[0].proficient=false;
 a.equal(B.canSharpshoot(untrained),false);
});
test('Francotirador duplica distancia numérica de ataques, no toque; ignora sólo cobertura parcial en ataque a distancia',()=>{
 const p=armed('spell-sniper'),base=armed(null);
 a.equal(M.attackRange(p,'thorn-whip').feet,60);
 a.equal(M.attackRange(base,'thorn-whip').feet,30);
 a.equal(M.attackRange(p,'inflict-wounds').feet,5);
 for(const q of [p,base]){
  q.spellcasting={spells:[{id:'fire-bolt',ability:'int',attackBonus:3},{id:'thorn-whip',ability:'wis',attackBonus:3}]};
  const s=K.add(B.initialState(q),'ogre','foe');
  const run=(spellId,cover,distance,values)=>M.cast(s,{revision:s.revision,id:'spell',actorId:'player',spellId,targets:['foe'],slotLevel:0,whipAttack:spellId==='thorn-whip',
   mapAttack:{id:'foe',cover,distance},targetConfirmed:true,components:{verbal:true,somatic:true,material:true}},{random:rolls(...values)});
  const feat=q===p;
  a.equal(run('fire-bolt','three-quarters',35,[.45,0]).lastSpell.events[0].hit,feat);
  a.throws(()=>run('fire-bolt','full',35,[.99,0]),/DND_SPELL_TARGET/);
  if(feat){
   a.equal(run('thorn-whip','none',35,[.90,0]).lastSpell.events[0].hit,true);
   a.equal(run('thorn-whip','three-quarters',35,[.45,0]).lastSpell.events[0].hit,false);
  }else a.throws(()=>run('thorn-whip','none',35,[.90,0]),/DND_SPELL_TARGET/);
 }
});
