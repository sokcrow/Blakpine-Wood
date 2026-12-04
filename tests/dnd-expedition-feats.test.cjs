'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const dir='../juego/rules/dnd/',B=require(dir+'fh-dnd-combat'),P=require(dir+'fh-dnd-participants'),
 X=require(dir+'fh-dnd-expedition-feats'),S=require(dir+'fh-dnd-sheet'),C=require(dir+'fh-dnd-capacities'),
 M=require(dir+'fh-dnd-creator-model'),T=require(dir+'fh-dnd-rules-strings');
const {input}=require('./dnd-progression.test.cjs');
const random=(...a)=>()=>{assert.ok(a.length,'tirada no esperada');return a.shift();};
const scene=(id,klass='fighter')=>{
 const b=input(klass,4);
 if(id){
  if(klass==='wizard'){const c=b.progression.choices;c.prepared.push(c.spellbook.find(x=>!c.prepared.includes(x)));}
  b.progression.advancements[4]={kind:'feat',feat:{id,choices:id==='telepathic'?{ability:'int'}:{}}};
 }
 return B.initialState(M.create(b,T).character);
};
const put=(state,id,species)=>P.place(state,{id,species,relation:'neutral',position:{floor:0,x:2+Object.keys(state.actors).length,z:0}},{canOccupy:()=>true});
test('puerta vs búsqueda general, ritmo rápido y trampa vs otro peligro',()=>{
 const s=scene('dungeon-delver'),control=scene(null);
 const q={mode:'search',subject:'door',skill:'perception',dc:12,confirmed:true};
 assert.deepEqual(X.explore(s,{...q,random:random(0,.9)}).dice,[1,19]);
 assert.deepEqual(X.explore(s,{...q,subject:'other',random:random(0)}).dice,[1]);
 assert.deepEqual(X.explore(control,{...q,random:random(0)}).dice,[1]);
 assert.equal(X.explore(s,{...q,mode:'passive',fast:true}).total,S.overview(s.player).passivePerception);
 assert.equal(X.explore(control,{...q,mode:'passive',fast:true}).total,S.overview(control.player).passivePerception-5);
 const h={source:'trap',ability:'dex',dc:12,onSuccess:'half',packets:[{type:'piercing',amount:15},{type:'fire',amount:7}],confirmed:true};
 const t=X.hazard(s,{...h,random:random(0,.9)});
 assert.deepEqual(t.save.dice,[1,19]);assert.equal(t.hpDamage,4);assert.deepEqual(t.breakdown.map(x=>x.applied),[3,1]);
 const unrelated=X.hazard(s,{...h,source:'other',random:random(0)});
 assert.equal(unrelated.hpDamage,22);assert.deepEqual(unrelated.save.dice,[1]);
 const prior=structuredClone(s);prior.player.resistances=['fire'];
 assert.equal(X.hazard(prior,{...h,ability:'none'}).damage,10,'la resistencia no se duplica');
 assert.throws(()=>X.hazard(s,{...h,confirmed:false}),/DND_EXPEDITION/);
});
test('telepatía visible usa 60 ft y un idioma compartido, no gasta recursos',()=>{
 const s=scene('telepathic'),p=s.player;
 assert.equal(X.speech(p,{feet:60,seen:true,language:'common',shared:true,message:'  ¡Espera!  '}),'¡Espera!');
 for(const o of [{feet:61},{seen:false},{shared:false},{language:'nonsense'}])
  assert.throws(()=>X.speech(p,{feet:60,seen:true,language:'common',shared:true,message:'Espera',...o}),/DND_TELEPATHY/);
 assert.equal(C.balances(p).find(x=>x.key===X.key).remaining,1);
});
test('Detectar pensamientos: uso gratuito o espacio con componentes, enfoque, sondeo, expulsión y caducidad',()=>{
 let s=put(put(scene('telepathic','wizard'),'ogro','ogre'),'gato','cat');
 const t={id:'ogro',feet:30,seen:true},base={confirmed:true,spoken:true,now:20,target:t};
 assert.throws(()=>X.thoughts(s,{...base,kind:'focus',cast:'free',target:{...t,feet:30.1}}),/DND_THOUGHTS_TARGET/);
 assert.throws(()=>X.thoughts(s,{...base,kind:'focus',cast:'free',target:{...t,id:'gato'}}),/DND_THOUGHTS_TARGET/);
 const cast=X.thoughts(s,{...base,kind:'focus',cast:'free',random:random()});
 assert.equal(X.active(cast.state,20).targets[0],t.id);assert.equal(X.active(cast.state,21),null);
 assert.equal(C.balances(cast.state.player).find(x=>x.key===X.key).remaining,0);
 assert.equal(C.balances(C.recover(cast.state.player,'short-rest')).find(x=>x.key===X.key).remaining,0);
 assert.equal(C.balances(C.recover(cast.state.player,'long-rest')).find(x=>x.key===X.key).remaining,1);
 assert.throws(()=>X.thoughts(cast.state,{...base,kind:'start',cast:'free'}),/DND_CAPACITY_EMPTY/);
 assert.throws(()=>X.thoughts(cast.state,{...base,kind:'start',cast:'slot',slot:2}),/DND_THOUGHTS_COMPONENTS/);
 const slot=X.thoughts(cast.state,{...base,kind:'start',cast:'slot',slot:2,components:true});
 assert.equal(C.balances(slot.state.player).find(x=>x.key==='class:slot:2').used,1);
 assert.throws(()=>X.thoughts(slot.state,{...base,kind:'seek',targets:[t]}),/DND_THOUGHTS_BARRIER/);
 const find=X.thoughts(slot.state,{...base,kind:'seek',clearMaterial:true,targets:[
  {...t,seen:false,spoken:true},{...t,id:'gato',spoken:true}]});
 assert.deepEqual(find.found,['ogro']);
 const focus=X.thoughts(find.state,{...base,kind:'focus',target:{...t,seen:false}});
 const probe=X.thoughts(focus.state,{...base,kind:'probe',random:random(0)});
 assert.equal(probe.save.success,false);assert.ok(X.active(probe.state,20).probed);
 const contest=X.thoughts(probe.state,{...base,kind:'contest',random:random(.99,0)});
 assert.equal(contest.done,true);assert.equal(contest.state.player.spellcasting.concentration,null);
 assert.equal(X.thoughts(focus.state,{...base,kind:'probe',random:random(.99)}).done,true);
 const castInTurn=X.thoughts(P.start(s,'init'),{...base,kind:'focus',cast:'free'});
 assert.deepEqual(castInTurn.state.creatureTurns.actionsUsed,['player']);
 assert.throws(()=>X.thoughts(castInTurn.state,{...base,kind:'probe'}),/DND_THOUGHTS/);
 const damage=B.resolveDamage(cast.state.player,[{type:'piercing',amount:3}],{random:random(0)});
 assert.equal(damage.target.spellcasting.concentration,null);
});
test('un personaje sin clase lanzadora conserva el conjuro al reabrir y termina al descansar',()=>{
 const adapter=require(dir+'fh-dnd-save-adapter');
 const s=put(scene('telepathic'),'ogro','ogre');
 assert.equal(s.player.spellcasting,null);
 const {state}=X.thoughts(s,{kind:'start',cast:'free',confirmed:true,now:20});
 const reopened=adapter.migrate(state,s.player);
 assert.ok(X.active(reopened,20.5));
 assert.equal(C.recover(reopened.player,'short-rest').spellcasting.concentration,null);
 assert.equal(C.recover(reopened.player,'long-rest').spellcasting.concentration,null);
});
