'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),d='../juego/rules/dnd/';
const S=require(d+'fh-dnd-sheet'),B=require(d+'fh-dnd-combat'),E=require(d+'fh-dnd-bestiary'),P=require(d+'fh-dnd-participants'),M=require(d+'fh-dnd-spell-actions');
function pc(id='poisoner'){
 const p=S.createPilot();p.level=5;p.tools=['poisoners'];p.features.feats=[{id,...(id==='elemental-adept'?{element:'fire'}:{})}];
 p.inventory={version:1,items:[],coins:{pp:2,gp:29,ep:2,sp:0,cp:1}};
 return p;
}
function prep(s){return B.craftPoison(s,{confirmed:true,now:0}).state;}
const sequence=(...nums)=>()=>{a.ok(nums.length);return nums.shift();};
test('50 PO del juego y competencia en útiles, produce 3 dosis con competencia +3',()=>{
 const initial=B.initialState(pc());
 a.throws(()=>B.craftPoison(initial,{confirmed:false,now:0}),/DND_POISON_SUPPLIES/);
 const plan=B.craftPoison(initial,{confirmed:true,now:0});a.equal(plan.count,3);
 a.deepEqual(plan.state.player.inventory.coins,{pp:0,gp:0,ep:0,sp:0,cp:1});
 a.equal(initial.player.inventory.coins.gp,29);a.throws(()=>prep(plan.state),/DND_POISON_GOLD/);
});
test('Una dosis y una acción adicional; dura un minuto y se liga al ataque activo',()=>{
 const initial=prep(B.initialState(pc())),s=E.turn(initial,{phase:'start',actorId:'player',id:'start',revision:initial.revision});
 const w=B.coatPoison(s,70),id=w.player.activeAttackId;
 a.equal(B.poisonBalance(w,70.99).coats[id],71);
 a.equal(B.poisonBalance(w,71).coats[id],undefined);
 a.equal(B.bonusActionAvailable(w,'player'),false);
 a.equal(B.poisonBalance(w,70).doses,2);
 const other=w.player.attacks.find(x=>x.id!==id);w.player.activeAttackId=other.id;
 a.equal(B.consumePoisonHit(w,E.instantiate('ogre'),{now:70.5}),null);
 w.player.activeAttackId=id;
 a.equal(B.consumePoisonHit(w,E.instantiate('ogre'),{now:71}),null);
});
test('Un único impacto: falla CON CD 14, ignora resistencia pero no las inmunidades, y expira al final del siguiente turno propio',()=>{
 for(const species of ['assassin','dretch']){
  const initial=P.place(prep(B.initialState(pc())),{id:'foe',species,relation:'hostile',position:{floor:0,x:1,z:1}},{canOccupy:()=>true});
  let s=B.coatPoison(P.start(initial,'start'),70);
  const foe=s.actors.foe,initialHp=foe.hp,hit=B.consumePoisonHit(s,foe,{now:70.05,random:sequence(0,.99,.99)});
  a.equal(hit.save.success,false);a.equal(hit.damage,species==='dretch'?0:16);a.equal(foe.hp,initialHp-hit.damage);
  a.equal(S.poisoned(foe),species!=='dretch');
  a.equal(B.consumePoisonHit(s,foe,{now:70.06}),null);
  for(const phase of ['end','start','end','start']){
   s=E.turn(s,{phase,revision:s.revision,id:'turn'+s.revision});
   a.equal(S.poisoned(s.actors.foe),species!=='dretch');
  }
  if(species==='assassin'){
   a.equal(B.attackRollFlags(s.actors.foe,s.player).disadvantage,true);
   a.equal(S.testFlags(s.actors.foe,'skill','athletics').disadvantage,true);
   a.equal(S.testFlags(s.actors.foe,'save','con').disadvantage,false);
  }
  s=E.turn(s,{phase:'end',revision:s.revision,id:'final'});
  a.equal(S.poisoned(s.actors.foe),false);
 }
});
test('Envenenador: superar la CD consume la capa sin generar daño o estado',()=>{
 const s=B.coatPoison(prep(B.initialState(pc())),70),foe=E.instantiate('ogre');
 const outcome=B.consumePoisonHit(s,foe,{now:70,random:sequence(.99)});
 a.equal(outcome.save.success,true);a.equal(foe.hp,59);
 a.equal(S.poisoned(foe),false);
 a.deepEqual(B.poisonBalance(s,70).coats,{});
});
test('Adepto elemental sólo cambia el tipo elegido en daño de conjuros; mantiene inmunidades',()=>{
 for(const [species,want] of [['dretch',2],['fire-elemental',0]]){
  for(const chosen of ['fire','cold']){
   const p=pc('elemental-adept');p.features.feats[0].element=chosen;
   p.spellcasting={spells:[{id:'fire-bolt',ability:'int',dc:13,attackBonus:6}]};
   const s=E.add(B.initialState(p),species,'foe'),next=M.cast(s,{id:'cast',revision:s.revision,actorId:'player',spellId:'fire-bolt',
    slotLevel:0,targetConfirmed:true,targets:['foe'],components:{verbal:true,somatic:true}}, {random:sequence(.9,0,0)});
   a.equal(next.lastSpell.events[0].damage,chosen==='fire'?2*want:species==='dretch'?1:0);
  }
 }
});
